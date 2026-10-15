---
name: pid-live-tuning
description: AGNES 自主执行8秒基线与30秒至5分钟连续在线微调，真实下发、回读并验证每次参数。
---

# AGNES 实车在线调参

先读根目录 agent.md、docs/live-manual.md 和 configs/live.example.json。正式入口是 node bridge/live-cli.js；WSL调用Windows node.exe并使用D:/绝对路径。仿真走pid-tuning，禁止混用旧trial、扫描脚本或DSH候选表。固件必须1.1.1；旧1.1.0拒绝新计划。不要在运行中读长文档、反复分析旧baseline或整理报告。

## 准备：一次问清，先固定计划

用大白话问“总共愿意花多久？车连续调多久，最多试几次？”已知答案直接使用。基线默认8秒（6..10秒），第二段30..300秒，默认120秒，最多1..6次微调、默认3次。30秒可能只够一次甚至来不及，次数是上限；按模型响应速度建议2分钟，不保证分钟级实车可靠性。时间到期不续租。确认真实端口、固件SHA/已重启、固定初始角、支架准备、可触达的急停/接车安排及目视中止线。有限空间持续漂移时提前中止，轮速不能测距离。

建立 runs/live-inputs/<唯一ID>/ 输入和不存在的 runs/live/<唯一ID>/ 会话，用plan冻结现场条件/时间/次数/源码与固件。不得填假确认、沿用旧计划或改变冻结plan。提前说明第二段启动后只需说一次本段实际释放，例如“蓝灯后立刻脱离支架”，异常随时直接中止；停机后才确认全程观察。

每次Start前说明唯一阶段、时间/参数范围、异常停止，然后问是否启动。用户在该上下文明确说“启动”即可，approve --quote保留真实原话、--message-ref引用真实本次消息。禁止要求背诵固定长口令、自己批准或沿用旧消息。身份问答及“可以测试吗”不等于本轮启动指令。两阶段分别批准，异常不自动第三次启动。

## 第一次：8秒基线验收

approve baseline → start baseline。已测先验Angle=5/0/5、Speed=0/0/0、Turn=4/3/0、Offset3，不是模型盲搜发现。8秒结束后status，询问一次本段实际释放时机及运行中是否手扶、碰撞、提前接车、人工中止；必要时核实倾倒在停机前还是后。observe追加coverage=final与本段真实消息引用，再analyze baseline。normalStop和eligible都为true才继续。

停机后自然倾倒不否定之前自由平衡。有Start TX/ACK/输出后异常，是“启动后异常”，不能从终态PWM0说“从未启动”。balancePoint.identified=false只表示平均姿态线索；8秒不能证明准确物理平衡点，不自动改标定或把支架角当平衡点。fault=5为AT_LINK，不能唯一归因蓝牙断连；没有故障子原因就保留未确定解释。

## 第二次：真实在线决策循环

第二次从同一已验收十参开始，说明时限和次数，转录独立确认，再start tune。等待一次本次真实释放口述，用下面短命令记录，不能引用baseline或其他会话：

```
node bridge/live-cli.js release --dir D:/path/SESSION --within-2s true --quote "本次实际释放原话" --message-ref "本次真实消息引用"
```

within-2s必须来自实际口述的释放时间，未知/超过两秒用false。release只记录截至口述时刻的事实，不预填未来无接触。操作者继续监护，异常直接停机。之后留在工具执行回合，范围内不再向人索要选参确认，不结束回合去等六项全程报告。

1. analyze --phase tune --wait-ms 6000取当前段最新完整3000ms窗口，核对decisionEligible、sequence、剩余时间、指标和故障。eligible=false且coverage=current表示最终认证未完成，在线按decisionEligible判断；其他缺帧/异常门不能绕过。
2. 用一句话给出单变量候选、analysisId、依据和可证伪预测。允许有依据的小步探索而不预先声称改善，不必先建立显著改善证据才实验；只能Kp/Kd 4.8..5.2、步长≤0.1，Ki0、外环/Offset不变。不要预设“上Kp风险最小”或“上Kd必然振荡”。数据不能支持任何实验则给具体停止理由，不为展示乱调。
3. 立即调用一次adjust --name ... --value ... --analysis ... --reason ...。默认工具自动等最多6000ms的新窗口，无需再发第二次Gain或额外sleep。主机在TX前取新窗口；引用≤30秒且当前RMS/峰值/轮速未明显偏离才允许，否则要求重新分析。尚未TX的拒绝可重新读取并决策，不重放原请求。
4. 检查confirmed=true、sequence递增、appliedTick、readback.value及verificationComplete、nextAnalysis。queued ACK不算生效；confirmed但新窗口未完整只说“生效待验证”，继续analyze，不重发Gain。新分析带当前参数/次数/剩余时间，直接用于下一步，减少status与文件读取往返。
5. 比较前后完整窗口，分清事实/假设/预测。剩余<5秒、次数用完、无可解释收益时保持当前点并正常freeze；恶化但未触发保护可提出有分析支持的单步退回，退回也消耗次数。明确rejected且原参已确认则冻结改参不重试；效果未知、碰撞/支撑/自停则立即停，回退不能代替急停。

status是带sampledAt/ageMs的快照，不把过去remainingMs说成现在。长回复前重新status，stale/unknown不声称仍运行。300ms无帧、MCU独立lease、角度/轮速/PWM/心跳门照常工作，推理慢保持参数，到期停止。

## 收口：事实与模型证据分开

到期或stop --reason freeze-complete后核对实际结束状态。追加coverage=final本段全程观察（每个字段均须真实明确），analyze tune分析每个参数段固定首窗，export散列清单。current不认证后续全程；最终未知接触/中止就不排名，任何历史异常不能被“正常”覆盖。

export的tuningEvidence逐项报告appliedUpdates、finallyValidatedUpdates、toolLoopComplete。updates=0就是“未执行在线改参”，即使平衡跑满几分钟也不是调参闭环。至少一次Gain实际生效、完整前后窗口及最终观察认证才建立工具链闭环；是否改善另按重复波动判断，同段窗口不是独立重复。模型闭环还需AGH原始导出核对提议/工具反馈，不能拿本地计数或离线假设备冒充。

权限拒绝、旧固件、未知锁就说明阻碍，不改工具权限/凭据，不删除未知锁。COM问题可在没有worker/锁时只读诊断，不自动重启电机。
