# 两次启动在线调参：现场入口

此功能完成离线实现后仍需新固件的受限实车验收。两次是正常流程目标，第一次不通过就结束；不保证现场改善或准确测出物理平衡点。

AGNES 工作区设为 `autotune-public`，读取 `.agh/skills/pid-live-tuning/SKILL.md`。它先用大白话确认时间、最多几组参数和现场条件，分别取得两次启动确认；中间微调不重复询问。DSH可辅助操作和转录确认，运行阶段的选参/分析由AGNES自己完成。

项目级身份、目录和分析约束在根目录 [agent.md](../agent.md)。当前本机 AGH 的 `AGENTS.md` 自动注入尚未实现；本项目启动脚本读取 `agent.md` 全文并作为首条用户任务上下文传入，启动时显示 SHA256，缺失/空文件拒绝启动。这不是系统提示词修改。直接用普通 AGH 或网页新建会话时，须明确要求它先读取本项目 `agent.md`；已有会话不会因磁盘新增文件自动获得内容。本文件及入口变化会使旧 live plan/批准失效，应另建会话，无须因此重烧固件。

Windows执行 `tools/start-live-agnes.ps1` 即启动网页助手（默认WSL Ubuntu-24.04中的 `/home/drag0nm/agh/packages/cli/dist/local/agnes.mjs`），不运行Windows上的AGH源码副本。入口启动或复用4177网页服务，由其启动/复用后台；通过正式CLI的一次性JSON适配器将agent/Skill/本手册全文经UTF8 stdin提交到独立新会话，首次模型只接收指令并询问预算，收到sessionId后自动打开 `http://127.0.0.1:4177/?session=...`。它不会进入交互式CLI，也不授予工具权限或代表启动电机批准。可用 `-AghCli`指定其他真实WSL安装路径、`-Port`换端口；私人 `development/live-tuning/start-agnes.ps1` 同样调用该入口。`-CheckOnly` 仅本地校验文件及WSL版本，不开网页、不请求模型。

每次正常运行脚本建立新会话；继续旧会话直接打开原网页。首次模型请求需等待，失败时保留已有会话/原因，不自动重复提交；启动记录与三份文件散列位于 `state/agnes-web/<启动ID>/`，不计作实车轮次。程序不读取/输出凭据、不更改权限、不发送Start。单独直接执行AGH serve仍不会自动注入文件。

## 准备

1. 当前流程需要 `firmware/stm32-hc04/AutoTune-HC04-live111.hex`，Version=1.1.1；核对构建报告/SHA并在烧录、重启后验版本。先前[烧录记录](../firmware/stm32-hc04/LIVE-FLASH-REPORT.md)属于1.1.0，不能当作1.1.1已烧录的证明。新主机拒绝旧版本，不能只改plan中的版本绕过。
2. 记录实际COM口、固定初始角和准备方式。车完全离开支架才进入自由运行；之后移走空支架不算松手。不同角度/准备条件另建基线。
3. 先明确活动空间、目视中止线、安全可触达的急停及接车分工。持续前跑或接近中止线就结束，不能等角度超限；不能追车去按不可触达的板上按钮。此前约1米场地完成过30秒，但这不证明分钟级可用，仍需持续监护和提前中止。轮速门不等于距离保护，没有录像时口述是条件性证据。
4. `configs/live.example.json` 中的 SHA、false 确认字段与边界原话必须按本次实际条件填写。保留 `mode=real`。总任务时间与连续运行时间分开：first 6..10秒（默认8秒），second 30..300秒（默认120秒），最多1..6次微调（默认3次）。30秒不保证模型来得及选参，通常建议2分钟；新上限不是实测安全保证，不续租、不追加第三次自动启动。8秒验收基线与平均姿态线索，不证明准确物理平衡点。

## 命令示例

所有命令传 `--dir` 绝对路径。为每次条件/代码/固件变化建立新目录，旧目录不覆盖。下面 `SESSION` 和文件名由AGNES按本次实际填写，不要原样执行占位符。

```powershell
node bridge/live-cli.js plan --file D:/path/session-config.json --dir D:/path/SESSION
node bridge/live-cli.js status --dir D:/path/SESSION

# 每阶段实际用户确认后转录一次；message-ref引用本次实际确认消息
node bridge/live-cli.js approve --dir D:/path/SESSION --phase baseline --quote "本次实际确认原话" --message-ref "AGH当前用户消息引用"
node bridge/live-cli.js start --dir D:/path/SESSION --phase baseline
# baseline实际结束后填写本段final观察，再分析
node bridge/live-cli.js observe --dir D:/path/SESSION --file D:/path/observation-baseline.json
node bridge/live-cli.js analyze --dir D:/path/SESSION --phase baseline --wait-ms 6000

node bridge/live-cli.js approve --dir D:/path/SESSION --phase tune --quote "第二次实际确认原话，含范围和时限" --message-ref "本次第二次确认消息引用"
node bridge/live-cli.js start --dir D:/path/SESSION --phase tune
# 用户本段实际释放报告后，简短记录截至当前事实；不需要先填写全程观察文件
node bridge/live-cli.js release --dir D:/path/SESSION --within-2s true --quote "用户本段实际释放原话" --message-ref "本次释放消息引用"
node bridge/live-cli.js analyze --dir D:/path/SESSION --phase tune --wait-ms 6000
node bridge/live-cli.js adjust --dir D:/path/SESSION --name AngleKp --value 5.1 --analysis "本段返回的analysisId" --reason "AGNES本次自己的依据；此数仅为命令示例"
# adjust默认自动等待新窗并返回nextAnalysis/verificationComplete，不重发Gain
# 若新窗不完整才另行analyze；次数/时限为上限
node bridge/live-cli.js stop --dir D:/path/SESSION --reason freeze-complete
# 确认worker实际结束后，追加本段全程final观察
node bridge/live-cli.js observe --dir D:/path/SESSION --file D:/path/observation-tune-final.json
node bridge/live-cli.js analyze --dir D:/path/SESSION --phase tune
node bridge/live-cli.js export --dir D:/path/SESSION
```

`start` 启动独立后台worker，短CLI退出不等于车停下。查询status；不要重复Start。达到硬期限、丢帧或保护条件时worker/MCU独立停机。操作者软件中止用 `stop --reason operator-abort`，现场物理急停优先于等待工具；不能把Ctrl+C短CLI当成已经停机。

串口打开采用独立的4000ms连接时限，运行中的写入/排空仍为800ms，ACK为500ms，无帧停机门仍为300ms；连接等待不延长电机lease。COM打不开时保留失败记录，先核对Windows枚举与本次日志，可做不发送Start/Stop/写参的只读版本/状态检查；不能以枚举状态OK推断设备已连接。确认修复后新建会话并重新取得本轮Start确认，不能复用已消耗批准或改冻结plan。2026-10-14首次COM4只读连接含驱动加载耗时941ms；随后将驱动加载单独计时，打开耗时1276ms，使用修后默认时限读回1.1.0、待机/PWM0；这支持修正旧800ms连接门，不证明蓝牙运行链路已稳定。

观察文件必须来自本次实际口述，例：

```json
{
  "phase": "baseline",
  "coverage": "final",
  "messageRef": "本次本阶段操作者实际观察消息引用",
  "quote": "本次操作者实际原话，说明何时脱离、是否碰撞或接触",
  "releasedWithin2s": true,
  "midwayTouch": false,
  "obstacleContact": false,
  "recontactBeforeStop": false,
  "operatorAbort": false
}
```

这些true/false不是默认答案。final仅在阶段结束后写入；不确定释放时限写false，接触/中止任何true永久保留。第二段release只记录current范围的释放事实，不预测之后是否碰撞，不沿用baseline消息。运行中的`decisionEligible=true`仅授权受监护的条件性探索，`eligible=false`表示尚无全程认证；最终必须本段final明确字段才能排名。需要记录实时异常可observe写coverage=current及实际为true的字段；碰撞/支撑时当场急停，不能等模型分析。停机后自然倾倒不否定此前平衡，需按运行/停止窗口分开解释。

## WSL → Windows

```bash
P='/mnt/d/Stranger_things/hacksong/autotune-public'
W='/mnt/c/Program Files/nodejs/node.exe'
D='D:/path/SESSION'
cd "$P" && "$W" bridge/live-cli.js status --dir "$D"
```

将上述入口换为 plan/analyze/adjust 等；Windows Node 的 --dir/--file 必须是 D:/ 绝对路径，不能传 /mnt/d。现有AGH工作区与工具权限沿用已授权配置；不在此工具内读密钥或修改权限。

## 结果和异常

raw.jsonl保存原始TX/RX，telemetry.jsonl保存原始遥测和host时刻；run.json保存十参、Start/Stop及每次appliedTick；analysis-UUID.json保存每段分析；events.jsonl、observations.jsonl只追加。export的散列清单与AGH导出按phase、analysisId、sequence核对。离线测试只能标fixture，真实模型参与以AGH证据为准。

运行中分析使用当前参数段最新的完整3000ms窗口供下一步决策；停止后的固定报告使用该段释放/生效保守界后的首个完整3000ms窗口。windowSelection区分两者，不挑好看的窗口充当预注册对比。--wait-ms最多6000，仅等数据，不延长电机时限。后台debug日志不纳入export散列（worker结束回报可能追加），原始raw/telemetry/状态/分析包含在清单中。

`status`返回sampledAt/queriedAt/ageMs和扣除快照年龄的remainingMs；过期超过1000ms或准备中不声称正在运行。运行中analyze带当前增益、sequence、remainingMs与candidateLimit。adjust引用最多30秒内的在线分析，TX前主机强制再取最新完整窗，RMS偏离超过max(0.1°,25%)、峰值偏离>0.5°或平均轮速偏离>0.1rps则拒绝尚未下发的候选，要求重新决策；这些是保守的操作门，不是统计改善阈值。固件仍会独立核对即时改参工作点与输出跳变。

adjust只有sequence/updates递增、无pending且参数读回吻合才返回confirmed=true；默认再等最多6秒返回nextAnalysis和verificationComplete。若生效已确认但窗口/IPC后续失败，仍明确返回“已生效待验证”，不把它解释成未改参并重发。最终analyze检查每个段的固定首窗、不跨下次切换；export列出实际生效数及最终验证数，updates=0时toolLoopComplete=false。至少完整基线和一次已验证更新才有工具链闭环；模型参与和改善效果仍须另核验。

数据不足/起始角不符/基线失败：停，不绕过门。原基线含历史成功也含新支架失败，不能认为必定站住。MCU故障7是独立期限停机，8是在线保护；未知故障或读回按异常处理。停止后参数保留最终RAM值，不自动恢复；新的已授权会话会在停机后明确设置并核对基线十参，Zero只清控制状态。异常会话不自动第三次启动。

状态/结果不明、停止或关闭未确认时保留 `state/live-owner.lock`，禁止自动删除或继续。操作者先核实车辆断电/停止、旧worker退出，再人工处理锁并开新会话；没有自动resume或重放改参。固件与主机更新后旧批准失效。

改参仅被明确拒绝时，工具核对Live序号未变、无pending、原增益未变以及running/owner/fault正常，才返回rejected并保持原控制。本次会话随后禁止继续改参，可观察原参数并正常冻结结束；不会自动重试。候选超时、ACK缺失、参数已变但生效证据不全等均属于结果未知，仍停机。不能将“未收到回执”当作“没有改参”。
