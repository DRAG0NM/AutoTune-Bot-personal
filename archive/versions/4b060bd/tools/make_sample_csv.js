#!/usr/bin/env node
/**
 * tools/make_sample_csv.js —— 生成 testdata/sample_step_response.csv
 *
 * ⚠️ 重要声明：本脚本生成的是**仿真合成数据**，用于让评委在没有硬件时验证
 *    replay 通道可用；它不是真实实验数据，不得作为实验结论提交。
 *    真实实验数据由 bridge/cli.js trial --backend serial 采集后写入 runs/。
 *
 *  真车与仿真的差异是公开的：仿真没有地面摩擦变化、电池电压衰减、机械间隙。
 *  提交时把这个差异写进"误差与结果边界"即可 —— 这属于加分项。
 */

import { writeFileSync, mkdirSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { runSim } from '../bridge/backends/sim.js';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = resolve(ROOT, 'testdata', 'sample_step_response.csv');

// 模拟一次"真车实验"：出厂默认参数 + 中途手推扰动 + 传感器噪声
const samples = runSim({
  gains: { AngleKp: 5, AngleKi: 0.1, AngleKd: 5 },
  target: 0,
  x0: 3,
  durationMs: 3000,
  noise: 0.05,
  seed: 20261008,
});

// 真车遥测的 ms 从设备上电计时，这里加一个非零起点，测试回放的重采样逻辑
const base = 10240;
const header = 'ms,angle,target,out,spdL,spdR,errInt';
const body = samples.map((s) => [s.ms + base, s.angle, s.target, s.out, s.spdL, s.spdR, s.errInt].join(',')).join('\n');

mkdirSync(dirname(OUT), { recursive: true });
writeFileSync(OUT, `${header}\n${body}\n`, 'utf8');
console.log(`已生成 ${OUT}（${samples.length} 行，合成数据）`);
