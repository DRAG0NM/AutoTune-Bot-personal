# AGNES Live Tuning Implementation Plan

> 执行：Codex 亲自实现固件/协议/主机闭环，DSH 辅助独立验证；用户已明确授权按此分工实施。遵循 executing-plans 与 test-driven-development。无其他子代理。

**Goal:** 两次启动均由 AGNES 自主分析和决策，第二次在一次授权范围内连续在线微调。
**Architecture:** 增量扩展 AutoTune 状态机；独立有时限串口 worker + 原子文件 IPC；复用现有协议解析/串口函数，保留现有仿真和历史数据。
**Tech Stack:** STM32F103/Keil ARMCC5、C99 host tests、Node24 ESM、AGH skill。
**Spec:** ../../live-tuning-design.md

## Global Constraints

- 正式代码只改 autotune-public；私人仓库新增开发记录，保留 project/、archive/快照；保存已有未提交改动的快照，不 reset、不自动提交或推送。
- 不打开真实COM、不烧录、不调用AGNES模型；用户现场逐次确认Start。MCU lease≤60000ms、updates≤6；基线8秒、调参默认30秒。
- Kp/Kd 4.8..5.2，单步≤0.1，Ki0，已测十参基线；运行中普通slider仍busy。
- DSH不写产品固件/配置，只写自己的独立测试与报告。

## Tasks

- [x] 1. 保存源码/现有dirty状态快照、跑现有 Node/C 基线。新增固件失败测试：legacy busy、lease回绕/不可续期、owner、十参门、queued→applied tick、重放/乱序、突变/危险速度/故障撤销。
- [x] 2. 实现 AutoTune.h/c live 状态、命令和控制步应用；main.c在PID前调用；扩展状态解析fault范围，旧串口版本支持1.1.0；运行C全套，再Keil编译独立命名HEX与散列。
- [x] 3. 新增 live-policy/live-metrics 的失败测试：预算、两阶段批准/不可复用、前阶段失败、空观察、碰撞、31帧窗口、缺帧/切换归属。实现纯函数和持久state，不增加依赖。
- [x] 4. 新增 openLiveTransport、live-worker、live-cli 及假串口失败测试：先批准后open、独占、单次Start、版本/读回、deadline从Start-send、pending→applied确认、未知结果停机、模型延迟不延时、IPC序号与路径。最小实现并跑完整链。
- [x] 5. 更新AGNES正式Skill和live-manual，以大白话询问预算，两阶段都由模型调用/分析，操作说明给出WSL→Windows路径；私人仓库新增与公开入口同步的正式Skill副本/本次过程，标明旧project快照不作为新入口。
- [x] 6. DSH独立审查与重复离线回归，Codex复核修正；现有npm test/selftest、C全套、Keil构建均通过；记录源/HEX hash与未实测范围，交付后STOP。

## Review Focus

会话批准缺失/过期/错phase在加载串口前拒绝；模型回复迟于硬期限不可续期；ACK与实际参数生效区分；停机/断连后的命令不重放；window不能跨更新/支撑/缺帧；未知自停不当正常；两次流程不冒充独立改善验证。

## Progress

初始化：保留原目录原改动，用户指定在这两个项目目录实施，采用现场源码快照保护；不创建丢失已有实车未提交代码的新checkout。任务1→2→3→4有共享协议接口；按设计doc固定协议后再开始主机。

完成：Node基线106项→最终124/124，DSH独立26例由Codex重新执行全绿，selftest9样例allPass；C5组及Keil零错误零警告；HEX SHA56B31655…6754B8。红→绿覆盖新的lease/读回及停止准备时中止，明确拒绝候选与未知结果分别处理。双侧/輪端保护、active单写者与人工陈旧锁处理已落实。模型实际推理和新固件实车均未执行。验收与证据见 ../../live-tuning-acceptance.md。代码停止修改，不自动硬件。
