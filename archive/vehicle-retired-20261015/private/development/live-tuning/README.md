# 2026-10-14 两次启动在线调参开发记录

2026-10-15：`start-agnes.ps1`已改为一键网页启动，运行WSL里的`/home/drag0nm/agh/packages/cli/dist/local/agnes.mjs`，自动启动/复用后台和4177网页，向新会话注入公开agent/实车Skill/手册全文并打开该会话。初始化请求只让模型询问预算，不开串口/电机；每次运行建立新会话，继续旧对话直接用网页。`-CheckOnly`仍仅做文件/版本检查。1.1.1已完成烧录，记录见公开`firmware/stm32-hc04/LIVE111-FLASH-REPORT.md`；以下“尚未烧录”等为前次开发时间线。

当前已按1.1.0实测的问题完成1.1.1与主机/Skill/agent修复。默认8秒基线、120秒调参（允许30..300秒）；第二段释放报告后直接进入自主工具循环，结束后认证全程观察。新HEX是firmware/AutoTune-HC04-live111.hex，尚未烧录；live1.hex与下文首次验收属于历史。当前报告见公开docs/live-agent-hardening.md，私人核验见internal/reviews/live-agent-hardening-20261014/；模板/Skill/agent同步当前公开工程。以下保留前次工作的时间线。

用户要求复杂实现由Codex亲自负责，DSH只做简单独立验证。正式工程位于 `../../../autotune-public/`，本目录保存同步的正式AGNES配置、设计/验收记录；私人 `project/` 与 `archive/` 保持历史快照原样。

AGNES先问总时间、候选次数及现场条件，两次分别由操作者确认；第一次自主校验已测基线和偏差线索，第二次自主在线微调。MCU仍执行100Hz姿态控制，模型不进入实时电机控制步。运行中普通slider不放开，新增live有时限/顺序/窄范围/确认生效通道。

`AGNES-SKILL.md` 与公开正式Skill逐字同步，`live.example.json` 与公开模板逐字同步，`.agh/skills/pid-live-tuning/SKILL.md` 将私人工作区引导到公开运行入口。本轮没有烧录、COM或模型推理。真实AGH运行后的原始会话与实车数据需要另行生成。

原有未提交源码备份及红→绿、全量测试/Keil结果保存在 `../../internal/reviews/live-tuning-20261014/`。DSH的独立测试产物仍在工作区临时数据区，不成为正式产品源码。交付报告将列实际通过结果、HEX身份及未验证范围。

后续补齐项目级约束：公开根目录 `agent.md` 是正式来源，本目录 [agent.md](agent.md) 是同期逐字副本。`start-agnes.ps1` 调用的公开入口会将全文传入新会话并显示 SHA256；当前 AGH 没有自动 AGENTS.md 加载。WSL 使用 `--exec`，防止 Markdown 反引号被 shell 执行。已有会话需显式读取或重新启动，不会自动刷新。提示词/入口变化须新建 live 会话和批准，无须重新烧录固件。补充检查记录位于 `../../internal/reviews/agent-instructions-20261014/`；没有发起模型推理或实车操作。
