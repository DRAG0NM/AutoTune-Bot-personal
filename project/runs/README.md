# runs/ —— 原始试验记录

trial 将 CSV 和 index.jsonl 追加到这里。文件名含时间、随机后缀和标签；新记录含 runId、campaign、选择理由、父 runId、用途、工况、评估版本、源码及 CSV SHA-256。

保留历史冒烟、失败和重复记录，不删除或改写历史指标。历史 sim 重复只证明复现，不能冒充搜索新点；没有 CSV 的串口 dry-run 不是真车证据。

提交时按明确 campaign 导出整批证据，包含失败、未收敛和无改善试验。导出程序先逐条用 CSV 复算，再复制整批并生成摘要；原目录保留。记录筛选规则与会话出处，见 evidence/05_validation/report.md。

```bash
node tools/verify-campaign.js --campaign <标识> --out evidence/05_validation/<标识>
```

旧日志缺少 campaign、sourceHash 和 csvHash，只作历史排障参考。sim/replay 不能称实车数据。发布 AGH 会话之前检查凭据、私密对话和绝对路径，使用脱敏副本并保留本机原件。
