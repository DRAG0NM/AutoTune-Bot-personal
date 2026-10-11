# stage-c：完整真实仿真证据



campaign `agnes-stage-c-20261010`，模型 `sim-pressure-3`，评价2.3。源码字节快照哈希已重算一致。

全部9 CSV的hash、指标、诊断、精确parent链和计划已复算；verified=True，planComplete=True，validationPassed=True。流程完整与参数达标分别披露。


| 用途 | runId | Kp/Ki/Kd | J | 收敛 | 恢复ms | 决策依据 |
|---|---|---|---|---|---|---|
| search | fc33e7ee | 6/0/16 | 0.4633 | True | 750 | 公开先验6/0/16（selftest B已测可行先验），+10ms执行器滞后；先测该基准点在滞后下的收敛与J |
| search | 192bb837 | 6/0/10 | 0.5373 | True | 800 | 第2点：滞后10ms下高Kd=16使settling拉到2250ms、过冲0.20，振荡5次；假设降Kd到10可减小滞后相位损耗下的振荡与过冲，代价是Kd阻尼稍弱 |
| search | b1bd181b | 8/0/16 | 0.5945 | False | 600 | 第3点：Kd10已测更差（过冲0.29/osc6/energy55，J0.5373），说明降Kd方向错误；改提高Kp至范围上限8，假设高Kp增强刚度可压低过冲与振荡、改善抗扰恢复 |
| search | 5c1f374d | 8/0/12 | 0.6452 | False | 600 | 第4点：Kp8/Kd16未收敛且振荡7（J0.5945）；Kp6/Kd10过冲大（0.29，J0.5373）。假设Kp=8+Kd=12在两者之间，Kd12提供适中阻尼且Kp8提升抗扰刚度 |
| robustness | 5c202a96 | 6/0/16 | 0.437 | True | 500 | 冻结已测且可行的搜索候选6/0/16；plan验证第1项死区0.15 |
| robustness | 0faed84c | 6/0/16 | 0.4967 | True | 800 | 冻结候选6/0/16；plan验证第2项测量延迟10ms：检查延迟历史队列下恢复 |
| robustness | 02e6d5df | 6/0/16 | 0.4311 | True | 450 | 冻结候选6/0/16；plan验证第3项噪声0.15：检查3倍噪声幅度下的收敛与恢复 |
| robustness | 5e1ff036 | 6/0/16 | 0.4223 | True | 900 | 冻结候选6/0/16；plan验证第4项控制权限/阻尼scale 0.85/0.85：检查对象参数不确定度下的收敛与恢复 |
| robustness | 521c3bc3 | 6/0/16 | 0.5202 | True | 1050 | 冻结候选6/0/16；plan验证第5项全部组合压力：actuatorLag10ms+死区0.15+延迟10ms+噪声0.15+控制/阻尼scale0.85 |

已测最优可行点：`{"runId": "fc33e7ee-6276-419d-be11-d3bd444eb56e", "gains": {"AngleKp": 6, "AngleKi": 0, "AngleKd": 16}, "j": 0.4633, "converged": true}`。不是全局最优。验证阶段候选不因结果更换；全部失败/未收敛/无改善记录保留。
公开selftest与前阶段候选可作先验，模型/压力/控制器身份改变需重算，不能称盲搜发现。不同模型和不同工况J不混排。随机seed只改变噪声，不改变显式x0。
输出out为控制命令代理，能量为命令平方时间积分，不是实测电功率；angle为仿真真实状态，测量噪声只影响控制。50ms遥测不能证明10ms控制步内没有饱和。积分未达限幅不能单独排除windup。
只支持本批有限时间和有限工况；未打开串口、烧录或上车，不将sim候选提升为实车last-known-good。
真实自主决策另见evidence/01_agh对应会话JSONL、HTML和审计。原稿概括与因果解释须以实际数据及纠正版为准。

![搜索轨迹](search-traces.png)

## C pressure conditions

Search used sim-pressure-3 with actuatorLagMs=10ms. Four gains points were tested; the only feasible search candidate was 6/0/16, J=0.4633, recovered=true at 750ms. This is a previously measured B candidate under the C model, not a new discovery.

| Validation profile | J | Converged | Disturbance recovery |
|---|---:|:---:|---|
| dead-zone | 0.437 | true | peak=0.736 deg; recovered=true, 500 ms |
| delay | 0.4967 | true | peak=0.77 deg; recovered=true, 800 ms |
| noise | 0.4311 | true | peak=0.702 deg; recovered=true, 450 ms |
| uncertainty | 0.4223 | true | peak=0.849 deg; recovered=true, 900 ms |
| combined | 0.5202 | true | peak=0.984 deg; recovered=true, 1050 ms |

All five fixed validations passed for this one candidate and one declared disturbance setup. C results are model-specific and cannot be ranked against B or one another across profiles. The CSV `out` is the pre-actuator command proxy, so the actuator dead-zone/lag response is not directly logged; inferred pressure effects are limited to controlled profile identity and resulting trajectory/metrics. Noise is fixed-seed deterministic. No physical-system inference is made.

The Agnes session audit retains two `aborted` turns (manual cancellation to stop repeated invalid validation calls) and one `completed` turn. Two guard-rejected attempts to validate an unsearched 6/0/12 created no run records. All four search points and five fixed validations are covered by completed tool results; no prohibited hardware, install, or Git calls were found. Agnes created the export folder once; a later independent `--out` retry was rejected because the destination already existed, then a read-only verifier rerun passed.
