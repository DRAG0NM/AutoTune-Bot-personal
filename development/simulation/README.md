# 当前开发：仿真 PID AI 调参助手

2026-10-15起，当前可运行工程为相邻 `autotune-public`，使用既有二阶单倒立摆和离散PID，AGNES自主选择并执行仿真候选，自动生成CSV、SVG与HTML。

```powershell
& 'D:\Stranger_things\hacksong\autotune-personal\development\simulation\start-agnes.ps1'
```

该入口转发到公开工程的网页启动器，读取公开工程当前agent/Skill/手册，避免副本过时。这里的agent.md是开发审阅镜像。旧 `development/live-tuning` 已进入 `archive/vehicle-retired-20261015/private/`；不再是启动入口。

迁移记录：`internal/reviews/simulation-migration-20261015/REVIEW.md`。原实车数据、固件、旧脚本保存在私人归档及原DSH目录，当前助手不使用。
