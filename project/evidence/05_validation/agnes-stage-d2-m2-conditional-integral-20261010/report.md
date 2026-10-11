# D2-M2 Conditional Integral

固定参数 `AngleKp=6, AngleKi=0.02, AngleKd=16`；sim-pressure-3；3 s；lag 10 ms；无扰动。计划包含1个search和3个validation，初态/seed依次为`+20/20261008`、`-20/20261008`、`+20/20261009`、`-20/20261009`。与baseline批次条件匹配，仅控制器不同。

本批有4条记录，`verified=true`、`planComplete=true`、`validationPassed=true`。四条均`fail=false`且`converged=true`，J为0.4851、0.4771、0.4848、0.4850。每条控制器均记录11步积分抑制；输出饱和为10、10、10、11步，限幅后`maxAbsIntegral`约214，低于积分状态限幅1000。机制激活不等于无输出饱和；正负初态的误差/积分方向镜像。

四条记录的均值包含1条search和3条validation：与匹配baseline相比，平均J为0.598025对0.483000，conditional-integral低约19.23%。只看3条validation时，均值为0.597933对0.482300，低约19.34%。这是对称口径；J本身包含过冲、调节时间和尾偏置，因此差异同时反映控制器结构与收敛状态变化，不是独立于收敛结果的“纯结构效应”。baseline四条的`settlingMs`符合要求，但过冲与尾偏置超限；conditional-integral对应指标均较低并满足收敛门槛。结果只支持所测模型、参数和高角度工况内的观察，不证明一般性能、全局最优或实车收益。±20°是仿真假设，不是车上起始角度或参数建议。

本机Agnes网页Trace显示完整执行与结果；目前`.local-review/d2-m2-conditional-session.jsonl`仅有57个事件，属于不完整导出。指标结论可由本目录CSV、index和`summary.json`复算，但这些数值文件不能证明完整的工具调用顺序、无遗漏失败调用或模型自主决策；完整原始会话JSONL及审计仍待补齐。因此当前可归档所测数值结果，不把本批作为“Agnes自主闭环已完整审计”的证据。CSV遥测间隔为50ms，控制步为10ms；聚合饱和/抑制计数能说明机制触发和输出仍有饱和，但不能单独闭合抑制积分导致性能变化的因果链，需核查饱和窗口内`errInt`与输出方向。
