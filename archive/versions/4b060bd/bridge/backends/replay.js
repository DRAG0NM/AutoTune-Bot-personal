/**
 * backends/replay.js —— 回放后端
 *
 * 读取真实采集的 CSV（ms,angle,target,out,spdL,spdR,errInt），按与实时同一套指标函数处理。
 * 用途：
 *   1) 评委无硬件时复现"当时真车发生了什么"；
 *   2) 你调参策略时反复回放，不必每次都上车；
 *   3) 把现场实验变成可分享的数据集（提交物里的 testdata/）。
 */

import { readFileSync } from 'node:fs';

const NUM = (v) => {
  const n = Number(String(v).trim());
  return Number.isFinite(n) ? n : 0;
};

export function loadCsv(file) {
  const text = readFileSync(file, 'utf8').replace(/^\uFEFF/, '');
  const lines = text.split(/\r?\n/).filter((l) => l.trim() && !l.trim().startsWith('#'));
  if (!lines.length) throw new Error(`CSV 为空: ${file}`);

  const header = lines[0].split(',').map((s) => s.trim().toLowerCase());
  const need = ['ms', 'angle', 'target', 'out'];
  const idx = Object.fromEntries(need.map((k) => [k, header.indexOf(k)]));
  const missing = need.filter((k) => idx[k] < 0);
  if (missing.length) throw new Error(`CSV 缺少列: ${missing.join(', ')}（表头应含 ms,angle,target,out,spdL,spdR,errInt）`);

  const rows = lines.slice(1).map((l) => l.split(','));
  const samples = rows.map((r) => ({
    ms: NUM(r[0]),
    angle: NUM(r[idx.angle]),
    target: NUM(r[idx.target]),
    out: NUM(r[idx.out]),
    spdL: NUM(r[header.indexOf('spdl')] ?? 0),
    spdR: NUM(r[header.indexOf('spdr')] ?? 0),
    errInt: NUM(r[header.indexOf('errint')] ?? 0),
  }));
  return resample(samples);
}

/** 统一重采样到 50ms 网格，保证不同来源的数据用同一套指标口径可比 */
function resample(samples, gridMs = 50) {
  if (samples.length < 2) return samples;
  const t0 = samples[0].ms;
  const tEnd = samples[samples.length - 1].ms;
  const out = [];
  let j = 0;
  for (let t = t0; t <= tEnd; t += gridMs) {
    while (j < samples.length - 2 && samples[j + 1].ms < t) j++;
    const a = samples[j];
    const b = samples[Math.min(j + 1, samples.length - 1)];
    const span = b.ms - a.ms;
    const k = span > 0 ? (t - a.ms) / span : 0;
    const lerp = (x, y) => Number((x + (y - x) * k).toFixed(3));
    out.push({
      ms: t - t0,
      angle: lerp(a.angle, b.angle),
      target: b.target,
      out: lerp(a.out, b.out),
      spdL: lerp(a.spdL, b.spdL),
      spdR: lerp(a.spdR, b.spdR),
      errInt: lerp(a.errInt, b.errInt),
    });
  }
  return out;
}

/** 回放后端永远不允许"写入"——它是只读的证据通道，防止误以为在控制真车 */
export function runReplay({ file, gains }) {
  if (gains) {
    // 回放的是历史数据，改参数不会改变曲线；显式警告，避免产生"幻觉结论"
    process.stderr.write('[replay] 注意：回放后端为只读，传入的 gains 不会改变回放曲线。\n');
  }
  return loadCsv(file);
}
