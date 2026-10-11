#!/usr/bin/env node
/**
 * cli.js —— PID-Bridge 命令行接口（AGH 智能体通过 shell 工具调用本程序）
 *
 * 子命令：
 *   params                              查看当前 last-known-good 参数与配置来源
 *   ports                               列出可用串口（硬件模式）
 *   set <key> <value>                   下发单个参数（**会先停机**，写完不自动启动）
 *   start                               启动平衡（[cmd,Start,1]：复位 PID 后启动）
 *   stop                                急停（[cmd,Stop,1]：置 RunFlag=0）
 *   rollback                            回滚到 last-known-good（**会先停机**）
 *   trial --backend sim|replay|serial   执行一次受控实验并返回指标 JSON
 *   selftest                            跑"正常/边界/失败"三类测试样例
 *   runs                                列出历史实验索引
 *
 * 真车实验的时序固定在 backends/serial.js 里：停 → 写参数 → 启动 → 采集 → 停。
 * 所有输出（--json 时）都是稳定 JSON，便于智能体解析与留证。
 */

import { isAbsolute, resolve as presolve } from 'node:path';
import {
  parseGainList, FIRMWARE_DEFAULTS, TUNABLE, ALLOWED_CMDS,
  encodeCmd, encodeSlider, parseTelemetry,
} from './lib/protocol.js';
import { computeMetrics } from './lib/metrics.js';
import { loadConfig, costWeights } from './lib/config.js';
import { writeRunCsv, appendIndex, readIndex, loadLastGood, saveLastGood, paths } from './lib/store.js';
import { runSim, SIM_PRESETS } from './backends/sim.js';
import { runReplay } from './backends/replay.js';
import { elapsedDeviceMs } from './backends/serial.js';

const argv = process.argv.slice(2);
const cmd = argv[0];
const rest = argv.slice(1);
const flags = parseFlags(rest);
const positional = rest.filter((a) => !a.startsWith('--'));

function parseFlags(list) {
  const f = {};
  for (let i = 0; i < list.length; i++) {
    const a = list[i];
    if (!a.startsWith('--')) continue;
    const key = a.slice(2);
    const next = list[i + 1];
    if (next === undefined || next.startsWith('--')) { f[key] = true; }
    else { f[key] = next; i++; }
  }
  return f;
}

const emit = (obj, human) => {
  if (flags.json) console.log(JSON.stringify(obj, null, 2));
  else console.log(human ?? JSON.stringify(obj, null, 2));
};

async function main() {
  if (!cmd || flags.help) return usage();

  switch (cmd) {
    case 'params': return cmdParams();
    case 'ports': return cmdPorts();
    case 'set': return cmdSet();
    case 'start': return cmdStart();
    case 'rollback': return cmdRollback();
    case 'stop': return cmdStop();
    case 'trial': return cmdTrial();
    case 'selftest': return cmdSelftest();
    case 'runs': return cmdRuns();
    default: usage(1);
  }
}

function usage(code = 0) {
  console.log(`PID-Bridge —— 平衡车 PID 自动整定实验台

用法:
  node bridge/cli.js params
  node bridge/cli.js ports
  node bridge/cli.js set AngleKp 5.5 [--port COM5] [--baud 115200]
  node bridge/cli.js start [--port COM5]       # 前台运行并持续发心跳，Ctrl+C 停止
  node bridge/cli.js stop [--port COM5]
  node bridge/cli.js rollback [--port COM5]
  node bridge/cli.js trial --backend sim [--gains "AngleKp=8,AngleKd=7"] [--dur 3000] [--json]
  node bridge/cli.js trial --backend replay --csv testdata/sample_step_response.csv --json
  node bridge/cli.js trial --backend serial --port COM5 --gains "AngleKp=6" --json
  node bridge/cli.js selftest [--json]
  node bridge/cli.js runs

后端说明:
  sim     数字孪生（零依赖，评委无硬件可复现）
  replay  回放已采集的 CSV（只读证据通道）
  serial  真车（需 npm i serialport）

真车安全约定（v2）:
  · set / rollback / trial 都会**先停机再写参数**，写完不自动启动（trial 内部会自己启动）
  · 一次 trial 的时序固定为：停 → 写参数 → 启动 → 采集 → 停
  · 参数只允许改 ${TUNABLE.join(' / ')}（见 lib/protocol.js 的 TUNABLE 白名单）
  · 配置来自 configs/bridge.example.json（可被 bridge.local.json / PID_PORT 覆盖），用 params 查看来源`);
  process.exit(code);
}

function cmdParams() {
  const { config: cfg, source } = loadConfig();
  const good = loadLastGood();
  const rows = TUNABLE.map((k) => ({ 参数: k, 固件默认: FIRMWARE_DEFAULTS[k], 'last-known-good': good[k] }));
  emit(
    { lastGood: good, firmwareDefaults: FIRMWARE_DEFAULTS, tunable: TUNABLE, configSource: source, config: cfg },
    `${table(rows)}\n\n可调参数白名单 : ${TUNABLE.join(', ')}\n配置来源       : ${source}\n实验时长默认   : ${cfg.trial.durationMs} ms\n代价权重       : ${JSON.stringify(cfg.cost)}`
  );
}

async function cmdPorts() {
  const { listPorts } = await import('./backends/serial.js');
  try {
    const ports = await listPorts();
    emit({ ports }, ports.length ? ports.map((p) => `${p.path}\t${p.manufacturer}`).join('\n') : '未发现串口（检查 CH340 驱动/接线）');
  } catch (e) {
    emit({ error: e.message }, `错误：${e.message}`);
  }
}

async function cmdSet() {
  const [key, value] = positional;
  if (!key || value === undefined) usage(1);
  const { config: cfg } = loadConfig();
  const { sendParams } = await import('./backends/serial.js');
  const gains = { [key]: Number(value) };
  try {
    // sendParams 会先发 [cmd,Stop,1]，写完不自动启动
    await sendParams({ port: flags.port ?? cfg.serial.port, baud: Number(flags.baud ?? cfg.serial.baud), gains });
    emit(
      { ok: true, set: gains, stopped: true },
      `已下发 ${key}=${value}\n注意：下发前已自动停机，车现在处于停止状态。需要重新跑车请执行 start。`
    );
  } catch (e) {
    emit({ ok: false, error: e.message }, `失败：${e.message}`);
    process.exitCode = 1;
  }
}

async function cmdStart() {
  const { config: cfg } = loadConfig();
  const { startBalance, waitForSerialStop } = await import('./backends/serial.js');
  try {
    const session = await startBalance({
      port: flags.port ?? cfg.serial.port,
      baud: Number(flags.baud ?? cfg.serial.baud),
      heartbeatMs: cfg.safety.heartbeatMs,
    });
    emit({ ok: true, running: true }, '已启动平衡 [cmd,Start,1]（PID 已复位），正在持续发送心跳。按 Ctrl+C 停止。');
    const signal = await waitForSerialStop(session);
    process.exitCode = signal === 'SIGTERM' ? 143 : 130;
  } catch (e) {
    emit({ ok: false, error: e.message }, `失败：${e.message}`);
    process.exitCode = 1;
  }
}

async function cmdRollback() {
  const { config: cfg } = loadConfig();
  const good = loadLastGood();
  const { sendParams } = await import('./backends/serial.js');
  try {
    await sendParams({ port: flags.port ?? cfg.serial.port, baud: Number(flags.baud ?? cfg.serial.baud), gains: good });
    emit(
      { ok: true, rolledBackTo: good, stopped: true },
      `已回滚到 last-known-good: ${JSON.stringify(good)}\n注意：回滚前已自动停机，车现在处于停止状态。`
    );
  } catch (e) {
    emit({ ok: false, error: e.message }, `失败：${e.message}`);
    process.exitCode = 1;
  }
}

async function cmdStop() {
  const { config: cfg } = loadConfig();
  const { emergencyStop } = await import('./backends/serial.js');
  try {
    await emergencyStop({ port: flags.port ?? cfg.serial.port, baud: Number(flags.baud ?? cfg.serial.baud) });
    emit({ ok: true, stopped: true }, '已发送急停 [cmd,Stop,1]（连续 5 帧防丢包）');
  } catch (e) {
    emit({ ok: false, error: e.message }, `失败：${e.message}`);
    process.exitCode = 1;
  }
}

async function cmdTrial() {
  const { config: cfg, source: cfgSource } = loadConfig();
  const backend = flags.backend ?? 'sim';
  const durationMs = Number(flags.dur ?? cfg.trial.durationMs);
  const target = Number(flags.target ?? 0);
  const good = loadLastGood();
  const gains = parseGainList(flags.gains, good);   // v2：只返回白名单内的参数
  const started = Date.now();

  let samples = [];
  let meta = { backend, durationMs, target, configSource: cfgSource };

  if (backend === 'sim') {
    samples = runSim({
      gains, target, durationMs,
      x0: Number(flags.x0 ?? 3),
      disturbance: flags.disturb
        ? { atMs: Math.floor(durationMs * 0.5), impulseDegPerSec: Number(flags.disturb) }
        : null,
    });
  } else if (backend === 'replay') {
    if (!flags.csv) throw new Error('replay 后端需要 --csv <文件>');
    const file = isAbsolute(flags.csv) ? flags.csv : presolve(paths.root, flags.csv);
    samples = runReplay({ file, gains });
    meta.csv = file;
  } else if (backend === 'serial') {
    const serialPort = flags.port ?? cfg.serial.port;
    if (!serialPort) throw new Error('serial 后端没有可用串口：请配置 serial.port 或传 --port COMx');
    if (flags['dry-run']) {
      samples = [];
      meta.dryRun = true;
      meta.port = serialPort;
    } else {
      const { runSerial, sendParams } = await import('./backends/serial.js');
      const r = await runSerial({
        port: serialPort,
        baud: Number(flags.baud ?? cfg.serial.baud),
        gains,
        durationMs,
        heartbeatMs: cfg.safety.heartbeatMs,
        settleMs: cfg.safety.settleMs,
      });
      samples = r.samples;
      meta.timedOut = r.timedOut;
      meta.port = serialPort;
      meta.interrupted = r.interrupted;
      if (r.interrupted) process.exitCode = r.signal === 'SIGTERM' ? 143 : 130;
      if (r.timedOut || samples.length === 0) {
        // 采集失败 → 回到已知可用参数，避免车停在未知状态
        await sendParams({ port: serialPort, baud: Number(flags.baud ?? cfg.serial.baud), gains: good })
          .catch(() => {});
        meta.rolledBack = true;
      }
    }
  } else {
    throw new Error(`未知后端: ${backend}`);
  }

  const metrics = computeMetrics(samples, {
    ...cfg.metrics,
    fallLimitDeg: Number(flags.fallLimit ?? cfg.metrics.fallLimitDeg),
    weights: costWeights(cfg),
  });

  // ⚠️ 安全语义：只有**真车验证过**的收敛参数才允许提升为 last-known-good。
  //    仿真/回放里"跑得好"不等于真车安全 —— 绝不能把仿真参数当成真车的回滚目标。
  const hardwareVerified = backend === 'serial' && !meta.dryRun;
  const promoted = metrics.ok && metrics.converged && hardwareVerified;
  if (promoted) saveLastGood(gains);

  const csvName = samples.length ? writeRunCsv(flags.tag ?? backend, samples) : null;
  const record = {
    ts: new Date().toISOString(),
    backend, gains, target, durationMs, csv: csvName,
    meta,
    wallMs: Date.now() - started,
    metrics: sampleSafe(metrics),
  };
  appendIndex(record);

  const verdict = metrics.fail ? '失败' : metrics.converged ? '收敛' : '未收敛';
  const human = [
    `后端      : ${backend}${meta.csv ? ' (' + meta.csv + ')' : ''}${meta.port ? '  串口: ' + meta.port : ''}   配置来源: ${cfgSource}`,
    `参数      : ${JSON.stringify(gains)}  (来源: ${flags.gains ? '命令行' : 'last-known-good'})`,
    `判定      : ${verdict}`,
    `超调      : ${fmt(metrics.overshoot)}  调节时间: ${fmt(metrics.settlingMs)} ms  稳态误差: ${fmt(metrics.ssErr)}`,
    `振荡次数  : ${fmt(metrics.osc)}   控制能量: ${fmt(metrics.energy)}   J: ${fmt(metrics.j)}`,
    `参数提升  : ${promoted ? '已写入 last-known-good（真车验证）' : hardwareVerified ? '否（未收敛，保留原值）' : '否（非真车后端，不提升为回滚目标）'}`,
    `原始数据  : runs/${csvName ?? '(无)'}`,
  ].join('\n');

  emit({ ...record, verdict: metrics.converged ? 'converged' : metrics.fail ? 'failed' : 'not_converged' }, human);
}

async function cmdSelftest() {
  // v2：自检也走配置文件，保证"自检通过的值"与"真跑时的值"是同一套口径
  const { config: cfg, source: cfgSource } = loadConfig();
  const metricOpts = { ...cfg.metrics, weights: costWeights(cfg) };

  const cases = [];
  const protocolChecks = {};
  try {
    for (const action of ALLOWED_CMDS) {
      protocolChecks[`cmd:${action}`] = encodeCmd(action) === `[cmd,${action},1]`;
    }
    protocolChecks['slider:clamp'] = encodeSlider('AngleKp', 999).frame === '[slider,AngleKp,20]';
    protocolChecks['telemetry:parse'] = parseTelemetry('T,123,1.2,0,3,4,5,6')?.ms === 123;
    protocolChecks['device-tick:wrap'] = elapsedDeviceMs(2, 0xFFFFFFFE) === 4;
  } catch {
    for (const action of ALLOWED_CMDS) protocolChecks[`cmd:${action}`] = false;
    protocolChecks['slider:clamp'] = false;
    protocolChecks['telemetry:parse'] = false;
    protocolChecks['device-tick:wrap'] = false;
  }
  const protocolPass = Object.values(protocolChecks).every(Boolean);
  for (const [key, preset] of Object.entries(SIM_PRESETS)) {
    const samples = runSim({ gains: preset.gains, durationMs: cfg.trial.durationMs });
    const m = computeMetrics(samples, metricOpts);
    cases.push({ key, label: preset.label, gains: preset.gains, metrics: sampleSafe(m) });
  }

  // 回放样例（若存在示例 CSV）
  try {
    const samples = runReplay({ file: presolve(paths.root, 'testdata/sample_step_response.csv') });
    cases.push({
      key: 'replay-sample',
      label: '回放：示例数据集（合成数据，非真实实验）',
      gains: null,
      metrics: sampleSafe(computeMetrics(samples, metricOpts)),
    });
  } catch (e) {
    cases.push({ key: 'replay-sample', label: `回放跳过：${e.message}`, metrics: null });
  }

  const expect = {
    // 正常类：应当收敛
    'normal-tuned': (m) => m && !m.fail && m.converged,
    'normal-conservative': (m) => m && !m.fail && m.converged,
    // 边界类：不摔倒、指标可计算即可（允许性能一般）
    'boundary-high-kd': (m) => m && !m.fail,
    'boundary-zero-ki': (m) => m && !m.fail,
    // 失败类：应当被正确识别为失败/不收敛
    'fail-no-control': (m) => m && m.fail,
    'fail-underdamped': (m) => m && (m.fail || m.osc >= 2),
    'fail-windup': (m) => m && !m.converged,
    'replay-sample': (m) => m && m.ok,
  };

  const rows = cases.map((c) => {
    const pass = expect[c.key] ? expect[c.key](c.metrics) : true;
    return {
      样例: c.key,
      说明: c.label,
      判定: pass ? 'PASS' : 'FAIL',
      收敛: c.metrics ? (c.metrics.fail ? '摔倒/失败' : c.metrics.converged ? '是' : '否') : '-',
      超调: fmt(c.metrics?.overshoot),
      调节ms: fmt(c.metrics?.settlingMs),
      振荡: fmt(c.metrics?.osc),
      J: fmt(c.metrics?.j),
    };
  });

  const allPass = protocolPass && rows.every((r) => r.判定 === 'PASS');
  await Promise.resolve(); // 保持 async 形状
  if (flags.out) {
    const { writeFileSync, mkdirSync } = await import('node:fs');
    const { dirname } = await import('node:path');
    mkdirSync(dirname(flags.out), { recursive: true });
    writeFileSync(flags.out, JSON.stringify({ ts: new Date().toISOString(), allPass, protocol: protocolChecks, cases }, null, 2), 'utf8');
  }
  emit(
    { allPass, protocol: protocolChecks, cases },
    `${table(rows)}\n\n协议自检: ${protocolPass ? 'PASS' : 'FAIL'} (${Object.entries(protocolChecks).map(([k, v]) => `${k}=${v ? 'PASS' : 'FAIL'}`).join(', ')})\n总体: ${allPass ? 'PASS —— 协议与正常/边界/失败样例均符合预期' : 'FAIL —— 存在不符合预期的样例'}`
  );
  if (!allPass) process.exitCode = 1;
}

function cmdRuns() {
  const idx = readIndex();
  const rows = idx.slice(-20).map((r) => ({
    时间: r.ts.slice(11, 19),
    后端: r.backend,
    参数: JSON.stringify(r.gains),
    判定: r.metrics?.fail ? '失败' : r.metrics?.converged ? '收敛' : '未收敛',
    J: fmt(r.metrics?.j),
  }));
  emit({ total: idx.length, runsRoot: paths.runs, last: idx.slice(-20) }, `${table(rows)}\n\n实验总数: ${idx.length}  数据目录: ${paths.runs}`);
}

// ---------- 小工具 ----------
const fmt = (v) => (v === Infinity ? '∞' : Number.isFinite(v) ? String(v) : '-');

function sampleSafe(m) {
  if (!m) return null;
  const o = {};
  for (const [k, v] of Object.entries(m)) o[k] = v === Infinity ? 'Infinity' : v;
  return o;
}

function table(rows) {
  if (!rows.length) return '(空)';
  const cols = Object.keys(rows[0]);
  const cells = rows.map((r) => cols.map((c) => String(r[c] ?? '')));
  const w = cols.map((c, i) => Math.max(visualWidth(c), ...cells.map((r) => visualWidth(r[i]))));
  const line = (arr) => arr.map((s, i) => s + ' '.repeat(Math.max(0, w[i] - visualWidth(s)))).join('  ');
  return [line(cols), w.map((n) => '-'.repeat(n)).join('  '), ...cells.map(line)].join('\n');
}
// 中文列名按 2 格宽计算，保证终端对齐
const visualWidth = (s) => [...String(s)].reduce((n, ch) => n + (/[\u4e00-\u9fa5\uff00-\uffef]/.test(ch) ? 2 : 1), 0);

main().catch((e) => {
  console.error(JSON.stringify({ ok: false, error: e.message }));
  process.exit(1);
});
