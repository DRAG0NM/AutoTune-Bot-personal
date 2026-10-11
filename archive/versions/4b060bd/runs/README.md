# runs/ —— 实验原始数据

本目录是**提交证据**的一部分，不是临时目录。

| 文件 | 生成者 | 说明 |
|---|---|---|
| `run_<ISO时间戳>_<tag>.csv` | `bridge/cli.js trial` | 单次实验的原始遥测（评委可据此复算指标） |
| `index.jsonl` | 同上（追加写） | 实验索引：时间、后端、参数、指标、耗时 |

## 纪律

- **每个提交的实验都必须保留 CSV**，否则"结果可复算"无从谈起；
- 提交前删除冒烟测试产物（`--backend sim/replay` 的探索性运行），
  只保留用于报告结论的那批数据，并在 `evidence/05_validation/report.md` 里说明筛选标准；
- 不要把仿真/回放数据混进"真车实验数据"里——命名里的 `backend` 字段会区分，但报告里也要写清楚。

## 清理命令

```bash
# 只保留 10-15 之后采集的真车数据（按需调整）
node -e "const fs=require('fs');for(const f of fs.readdirSync('runs'))if(/^run_.*_(sim|replay)\\.csv$/.test(f))fs.unlinkSync('runs/'+f)"
```
