# 01_agh —— AGH 执行记录

本轮附件：agnes-20261010-a.jsonl 与 .html 为实际会话的默认隐私导出，再替换本机用户名；-audit.json 核对两轮完成、13个runId均出现在工具返回、未调用硬件命令。source-v2.3.zip 保存当时9个代码/配置文件的字节与 manifest（用于核对 sourceHash，避免 Git 跨平台换行影响）。

会话包含未采纳的初稿原因推断与随后纠正，以 evidence/05_validation/report.md 为结论依据。执行迹证是证明逐轮模型决策的重要部分；结构化CSV/指标则用于复算，两者均保留。不是实车记录。

A/B/C另有对应完整会话和审计，D完整会话agnes-stage-d-20261010.jsonl/html包含此前C轮；D审计只覆盖seq658–1225：568事件、18/18运行ID覆盖、62/62 effect结算、唯一D轮completed、无禁止调用。D是固定参数的控制器结构对照，不是自主PID搜索。source-stage-d.zip按manifest保存代码与补充证据文件，包含独立controller身份；历史批次请用各自源码快照复算。控制器对照数据未达收敛门槛也全量保留。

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
- 同批保存 AGH `--version`、源码 commit/dirty 状态、doctor JSON 与退出码；`0.0.0` 不能代替 commit。会话 `session/start` 中的模型、preset 和 resolved preset/profile hash 用于标识实际运行配置。
- 审计 JSONL 时按 `effectId` 核对 `effect/intent` / `effect/settled` 配对，检查 `durationMs` 为非负整数；未结算的 effect 或无效时长必须作为执行异常报告，不能把该轮记作正常完成。
- 每次关键闭环（搜索阶段、对照实验）各导出一份。
- 单个会话里应能看到 **≥3 个连续步骤**：规划 → 工具调用 → 反馈 → 验证/回滚。
- 导出的记录里应同时出现：`bridge/cli.js trial ...` 的工具调用卡片、返回的 metrics JSON、
  以及智能体对该结果的判断文本。
