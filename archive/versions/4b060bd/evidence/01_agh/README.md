# 01_agh —— AGH 执行记录

**对应提交项**：运行证据 →「AGH 执行记录」

## 必须放什么

| 文件 | 生成方式 |
|---|---|
| `round<N>_<日期>.html` | `node packages/cli/dist/local/agnes.mjs export SESSION_ID --html -o evidence/01_agh/round1.html` |
| `round<N>_<日期>.jsonl` | 同上，`--format agnes -o ...jsonl`（用于人工核查事件序列） |
| `sessions_list.json` | `node ... agnes.mjs sessions --json` |
| `daemon_status.txt` | `node ... agnes.mjs daemon status` |
| `doctor.json` | `node ... agnes.mjs doctor --json` |

## 要求

- **当场导出，不要事后回补**：文件时间戳本身就是可信度。
- 每次关键闭环（搜索阶段、对照实验）各导出一份。
- 单个会话里应能看到 **≥3 个连续步骤**：规划 → 工具调用 → 反馈 → 验证/回滚。
- 导出的记录里应同时出现：`bridge/cli.js trial ...` 的工具调用卡片、返回的 metrics JSON、
  以及智能体对该结果的判断文本。
