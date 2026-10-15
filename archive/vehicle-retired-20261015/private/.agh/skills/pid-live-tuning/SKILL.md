---
name: pid-live-tuning
description: 本私人仓库的实车在线调参入口；读取同步的AGNES正式配置，执行公开工程的两次启动闭环。
---

# 当前正式入口

本仓库是私人开发记录；`project/`、`archive/` 是历史快照，不能在那里执行新实车在线调参。当前正式运行工程是相邻的 `../autotune-public/`。

用户要求两次启动或连续在线调参时：

1. 先读 `../autotune-public/agent.md`（正式约束）、`development/live-tuning/AGNES-SKILL.md`（同步副本）和 `../autotune-public/docs/live-manual.md`、`../autotune-public/docs/live-tuning-design.md`。当前1.1.1流程默认8秒基线/120秒调参，调参允许30..300秒；在线current与最终final观察分开，adjust返回实际回读与新窗口，updates=0不能算闭环。
2. 使用 `../autotune-public/bridge/live-cli.js`，工作目录切到公开工程。实际运行状态/源码身份由公开工程生成，不执行私人历史bridge。
3. 从 `development/live-tuning/live.example.json` 同步模板准备本次实际配置。主动用大白话问时间/候选数及必要现场条件；操作者分别确认两次启动，范围内更新由AGNES自主分析和调用工具。
4. 离线开发不自动连接实车/烧录/启动，不写false为true。正式现场按公开Skill和本次真实用户确认执行，受批准的Start与范围内自主更新使用公开工具；无锁时的只读排错按公开agent规则，不把它当作启动授权。

私人目录保存过程、审查和同期配置，公开工程是正式可运行源码。两者不混排历史仿真或实车结果。
