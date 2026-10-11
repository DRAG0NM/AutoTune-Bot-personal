# 完整仿真 campaign（13条，没有筛除失败）

搜索10个不同参数点，鲁棒性3条；summary.json 是从原 CSV 全量复算的结果。index.jsonl 含完整 runId、选择理由、parent、配置和 hash。

PowerShell：

```powershell
$env:AUTOTUNE_RUNS_DIR = Join-Path $PWD 'evidence/05_validation/agnes-20261010-a'
node tools/verify-campaign.js --campaign agnes-20261010-a
Remove-Item Env:AUTOTUNE_RUNS_DIR
```

Linux：

```bash
AUTOTUNE_RUNS_DIR=evidence/05_validation/agnes-20261010-a node tools/verify-campaign.js --campaign agnes-20261010-a
```

这些命令只核对数据，不调用 sim 或硬件。如以后修改指标代码，须用 evidence/01_agh/source-v2.3.zip 的字节快照复算该历史批次，不能将新版本算法假冒当时口径。

best 只在 search 可行集内选，robustness 的冲量工况未收敛，不能说整体鲁棒性通过。智能体决策来源见会话 e402e63f-097b-40d9-bc05-867d9ede2dfe 的脱敏导出；selftest 正常样例作为已知先验公开，未声称盲搜发现。
