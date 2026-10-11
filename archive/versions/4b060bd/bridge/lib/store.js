/**
 * store.js —— 运行数据落盘：实验记录、last-known-good 参数
 *
 * 目录约定（相对 autotune/）：
 *   runs/run_<ts>.csv      单次实验原始遥测（提交证据，评委可复算）
 *   runs/index.jsonl       追加式实验索引（参数/指标/判断，一行一次实验）
 *   state/last_good.json   已知可用参数（失败时自动回滚的目标）
 */

import { readFileSync, writeFileSync, appendFileSync, mkdirSync, existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { FIRMWARE_DEFAULTS, TUNABLE } from './protocol.js';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');

export const paths = {
  root: ROOT,
  runs: resolve(ROOT, 'runs'),
  state: resolve(ROOT, 'state'),
};

function ensure(dir) {
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
}

const CSV_HEADER = 'ms,angle,target,out,spdL,spdR,errInt';

export function writeRunCsv(tag, samples) {
  ensure(paths.runs);
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const name = `run_${stamp}${tag ? '_' + tag : ''}.csv`;
  const body = samples.map((s) => [s.ms, s.angle, s.target, s.out, s.spdL, s.spdR, s.errInt].join(',')).join('\n');
  writeFileSync(resolve(paths.runs, name), `${CSV_HEADER}\n${body}\n`, 'utf8');
  return name;
}

export function appendIndex(record) {
  ensure(paths.runs);
  appendFileSync(resolve(paths.runs, 'index.jsonl'), `${JSON.stringify(record)}\n`, 'utf8');
}

export function readIndex() {
  const p = resolve(paths.runs, 'index.jsonl');
  if (!existsSync(p)) return [];
  return readFileSync(p, 'utf8')
    .split('\n')
    .filter(Boolean)
    .map((l) => { try { return JSON.parse(l); } catch { return null; } })
    .filter(Boolean);
}

const initialGood = () => Object.fromEntries(TUNABLE.map((k) => [k, FIRMWARE_DEFAULTS[k]]));

export function loadLastGood() {
  const p = resolve(paths.state, 'last_good.json');
  if (!existsSync(p)) return initialGood();
  try {
    return { ...initialGood(), ...JSON.parse(readFileSync(p, 'utf8')) };
  } catch {
    return initialGood();
  }
}

export function saveLastGood(gains) {
  ensure(paths.state);
  const keep = {};
  for (const k of TUNABLE) if (gains[k] !== undefined) keep[k] = gains[k];
  writeFileSync(resolve(paths.state, 'last_good.json'), JSON.stringify(keep, null, 2), 'utf8');
  return keep;
}
