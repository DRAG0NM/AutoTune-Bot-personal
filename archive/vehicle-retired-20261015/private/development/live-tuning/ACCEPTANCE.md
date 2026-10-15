# 当前在线调参离线验收

2026-10-14。正式验收通过，停止在烧录和实车之前。Codex负责复杂设计及固件/主机实现，DSH辅助独立验证。

- 最终完整Node回归124/124；原自检9样例allPass；独立检查26/26；C5组通过；Keil0错误0警告。
- HEX SHA256：56B31655440E31301874ADA8569DC6E06213D9D414EBC58F9348730C566754B8，Version1.1.0；未烧录、未实车测试、未启动新的AGNES推理。
- 两次启动由AGNES主导，操作者分别确认；首次数据不合格不进入第二次。精确物理平衡点、新支架基线、运行链路和独立PID改善仍未建立。

[公开正式验收报告](../../../autotune-public/docs/live-tuning-acceptance.md)包含完整边界及证据；[正式现场手册](../../../autotune-public/docs/live-manual.md)说明操作。私人历史project/archive保持原样，本目录配置与公开工程同步。

复杂实现已落在公开工程；本仓库保存[同步AGNES Skill](AGNES-SKILL.md)、[本机启动脚本](start-agnes.ps1)、[固件副本](firmware/AutoTune-HC04-live1.hex)与原始开发记录。用户自行烧录/重启后，按手册进行有限动态验收。不能自动恢复旧批次或第三次启动。
