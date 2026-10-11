# stage-b：完整真实仿真证据



campaign `agnes-stage-b-20261010`，模型 `sim-timing-2`，评价2.3。源码字节快照哈希已重算一致。

全部7 CSV的hash、指标、诊断、精确parent链和计划已复算；verified=True，planComplete=True，validationPassed=True。流程完整与参数达标分别披露。


| 用途 | runId | Kp/Ki/Kd | J | 收敛 | 恢复ms | 决策依据 |
|---|---|---|---|---|---|---|
| search | b61d175f | 6/0/16 | 0.4356 | True | 700 | A阶段公开先验6/0/16，在sim-timing-2与新冲量条件重算基准 |
| search | 64b3d008 | 6/0.02/16 | 0.5592 | False | 1100 | 同Kp/Kd下加入Ki=0.02，检验积分对尾部误差和冲量恢复的影响 |
| search | e7afedc8 | 8/0/16 | 0.5527 | False | 600 | 上一组Ki增加导致未收敛，回到Ki=0并提高Kp至8，检验更强比例/阻尼能否缩短settling |
| search | e5e513da | 6/0/12 | 0.4772 | True | 800 | Kp=8未收敛，保持Kp=6、Ki=0，单独降Kd至12，减少振荡并检验冲量恢复是否仍达标 |
| robustness | 26faa133 | 6/0/16 | 0.2445 | True | 无事件 | 冻结候选6/0/16；plan第1验证：x0=3、seed20261010、不传disturb，检查无冲量回零收敛 |
| robustness | 25ffd022 | 6/0/16 | 0.4325 | True | 750 | 冻结候选6/0/16；plan第2验证：x0=-3、seed20261008、disturb=-10，检查反向初态与反向冲量恢复 |
| robustness | 7e4e8610 | 6/0/16 | 0.4308 | True | 700 | 冻结候选6/0/16；plan第3验证：x0=3、seed20261011、disturb=10，检查另一随机种子下正向冲量恢复 |

已测最优可行点：`{"runId": "b61d175f-77dd-4f6c-8dea-0a19b6ba5b91", "gains": {"AngleKp": 6, "AngleKi": 0, "AngleKd": 16}, "j": 0.4356, "converged": true}`。不是全局最优。验证阶段候选不因结果更换；全部失败/未收敛/无改善记录保留。
公开selftest与前阶段候选可作先验，模型/压力/控制器身份改变需重算，不能称盲搜发现。不同模型和不同工况J不混排。随机seed只改变噪声，不改变显式x0。
输出out为控制命令代理，能量为命令平方时间积分，不是实测电功率；angle为仿真真实状态，测量噪声只影响控制。50ms遥测不能证明10ms控制步内没有饱和。积分未达限幅不能单独排除windup。
只支持本批有限时间和有限工况；未打开串口、烧录或上车，不将sim候选提升为实车last-known-good。
真实自主决策另见evidence/01_agh对应会话JSONL、HTML和审计。原稿概括与因果解释须以实际数据及纠正版为准。

![搜索轨迹](search-traces.png)

会话审计：386事件、7个runId全部覆盖、effect结算平衡。第一轮TRANSPORT失败保留，第二轮completed；共4个不同搜索点（含A公开先验重算）及3条固定验证。
