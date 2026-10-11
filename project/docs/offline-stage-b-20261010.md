# 阶段B：仿真时序修正

A阶段9条完整试验已获DS STAGE_A_EVIDENCE_PASS。其历史原件/源码字节快照保留，当前模型单独标识sim-timing-2，评价公式仍2.3。只改sim；不改serial、固件或AGH。

旧模型先推进10ms，再写ms=t的状态，且终点多推进一次。新模型：t=0角度严格x0；t时刻控制用该时刻测量，out作用于[t,t+dt)；推进后状态属于t+dt。终点仅观测真实状态，保留上一周期out/errInt，不再累计积分或推进。冲量恰在声明控制时刻加入角速度，下一状态才反映角度变化；非控制栅格扰动拒绝。时长/sample周期均要求控制周期整数倍。控制dt=10ms、遥测50ms分别记入meta。CSV angle为真实角度代理，不是噪声测量值；噪声只进入控制。

新旧数值不混排：默认4/0/8仍收敛，J由.1491变.149；3/0/2摔倒物理状态仍50.112°，正确时刻从2560变2570ms。新增独立无控制动力学迭代oracle、初始态/终态/积分步数/冲量时刻/非法栅格测试。selftest兼容用例fail-windup文字改为积分参与后未收敛，不作为windup证据。

plan结构现要求objective白名单与完整gainRanges；verify额外要求精确parent链、单一modelVersion，summary分别披露planComplete（流程完整）与validationPassed（各场景达标），每场景含独立恢复诊断。无冲量恢复为null，不伪装recovered。

阶段B任务按configs/campaigns/stage-b.json：最多4、至少3自主搜索，固定同A冲量条件与范围；冻结已测候选后3项固定验证。可使用A公开先验6/0/16，但不是盲搜。逐轮反馈、禁止网格/硬件/源码写入。DS审查通过后Agnes真实会话，完整CSV复算、会话审计、DS结果复核。
