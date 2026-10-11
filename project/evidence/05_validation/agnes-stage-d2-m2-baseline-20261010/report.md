# D2-M2 Baseline

固定参数 `AngleKp=6, AngleKi=0.02, AngleKd=16`；sim-pressure-3；3 s；lag 10 ms；无扰动。计划包含1个search和3个validation，初态/seed依次为`+20/20261008`、`-20/20261008`、`+20/20261009`、`-20/20261009`。

本批有4条记录，`verified=true`、`planComplete=true`、`validationPassed=false`。四条均`fail=false`但`converged=false`，J为0.5983、0.5978、0.5979、0.5981；未收敛由过冲0.3518–0.3523及`abs(ssErr)` 0.4224–0.4254超过各自门槛造成，`settlingMs` 2650–2700ms本身符合要求。这表示控制性能未通过，不是仿真执行失败。另每条300个控制步中12步输出触及限幅、积分抑制0步；仅凭这些统计不能断言windup。

配对比较采用四条均值，包含1条search和3条validation：baseline为0.598025。只看三条validation时均值为0.597933；比较时需与另一批采用相同口径。

该批是D2-M2条件积分机制对照的baseline一侧。±20°为高角度仿真假设，不是实车起始角度或参数建议。逐条原始数据见本目录`index.jsonl`和CSV；不得与首批缺少`--plan`的M试运行记录混并。
