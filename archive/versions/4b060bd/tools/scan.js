#!/usr/bin/env node
/**
 * tools/scan.js —— 网格搜索基线（对照方法 B2）
 *
 * 用途：在 (AngleKp, AngleKd) 平面上做穷举扫描，得到
 *   1) 代价函数 J 的地形图（答辩时"为什么需要智能搜索"的直观证据）；
 *   2) 一个"最优点"作为对照基线 —— 用来回答评委最尖锐的问题：
 *      「这点收益，到底是 AGH 带来的，还是随便扫一遍就能拿到？」
 *
 * 注意：这是**离线网格搜索**，它不使用任何模型，属于经典方法对照，
 *       与 AGH 智能体搜索（A 组）严格区分统计。
 *
 * 用法：
 *   node tools/scan.js --kps 2,4,6,8,10,12 --kds 0,4,8,12,16,20 --dur 3000 [--json] [--out evidence/05_validation/grid.json]
 */

import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve, isAbsolute } from 'node:path';
import { fileURLToPath } from 'node:url';
import { runSim } from '../bridge/backends/sim.js';
import { computeMetrics } from '../bridge/lib/metrics.js';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const argv = process.argv.slice(2);
const flag = (n, d) => { const i = argv.indexOf(`--${n}`); return i >= 0 ? argv[i + 1] ?? true : d; };
const has = (n) => argv.includes(`--${n}`);
const nums = (s, d) => (s ? String(s).split(',').map(Number).filter(Number.isFinite) : d);

const kps = nums(flag('kps'), [2, 4, 6, 8, 10, 12]);
const kds = nums(flag('kds'), [0, 4, 8, 12, 16, 20]);
const ki = Number(flag('ki', 0.1));
const dur = Number(flag('dur', 3000));
const x0 = Number(flag('x0', 3));

const rows = [];
for (const kp of kps) {
  for (const kd of kds) {
    const gains = { AngleKp: kp, AngleKi: ki, AngleKd: kd };
    const m = computeMetrics(runSim({ gains, durationMs: dur, x0 }));
    rows.push({ kp, kd, fail: m.fail, overshoot: m.overshoot, settlingMs: m.settlingMs, osc: m.osc, ssErr: m.ssErr, energy: m.energy, j: m.j });
  }
}

const feasible = rows.filter((r) => !r.fail && Number.isFinite(r.settlingMs));
const best = (feasible.length ? feasible : rows).reduce((a, b) => (b.j < a.j ? b : a));

// J 地形图（行=Kp，列=Kd；∞ 表示摔倒）
const heat = kps.map((kp) => kds.map((kd) => {
  const r = rows.find((x) => x.kp === kp && x.kd === kd);
  return r.fail ? ' ∞   ' : r.j.toFixed(2).padStart(5);
}));

const pad = (s, n) => String(s).padEnd(n);
const out = [
  `网格搜索基线  Kp×Kd=${kps.length}×${kds.length}  Ki=${ki}  时长=${dur}ms  初始角=${x0}°`,
  '',
  `J 地形（行=Kp: ${kps.join('/')}   列=Kd: ${kds.join('/')}）`,
  `        ${kds.map((k) => pad(k, 6)).join('')}`,
  ...kps.map((kp, i) => `${pad(kp, 6)}  ${heat[i].map((c) => pad(c, 6)).join('')}`),
  '',
  `最优（J 最小）: Kp=${best.kp} Kd=${best.kd}  J=${best.j}  超调=${best.overshoot}  调节=${best.settlingMs}ms  振荡=${best.osc}`,
  `出厂默认对照  : Kp=5 Kd=5  ` + (() => {
    const d = rows.find((r) => r.kp === 5 && r.kd === 5) ?? computeMetrics(runSim({ gains: { AngleKp: 5, AngleKi: ki, AngleKd: 5 }, durationMs: dur, x0 }));
    return `超调=${d.overshoot}  调节=${d.settlingMs}ms  振荡=${d.osc}  J=${d.j}`;
  })(),
  `不可行点（摔倒）: ${rows.filter((r) => r.fail).length} / ${rows.length}`,
].join('\n');

if (flag('out')) {
  const p = isAbsolute(flag('out')) ? flag('out') : resolve(ROOT, flag('out'));
  mkdirSync(dirname(p), { recursive: true });
  writeFileSync(p, JSON.stringify({ ts: new Date().toISOString(), ki, dur, x0, kps, kds, best, rows }, null, 2), 'utf8');
}

if (has('json')) console.log(JSON.stringify({ best, rows }, null, 2));
else console.log(out);
