# D 控制器对照：derivative-filter

完整6条正式 sim 记录，verified=True、planComplete=True、validationPassed=False、best=null。不是自主参数搜索，不是实车记录。

| 用途 / 场景 | runId | J | 收敛 | 恢复ms | 饱和 / 抑制步数 |
|---|---|---|---|---|---|
| search-lag | 437a7444-774c-410d-8c03-1c2340e24363 | 0.5808 | False | 1000 | 0 / 0 |
| dead-zone | eb5f6998-1f6b-424f-b17e-f04df245d569 | 0.554 | False | 未恢复 | 0 / 0 |
| delay | 72c82950-0eb9-49d9-9baa-ee2ceaa573e5 | 0.6172 | False | 950 | 0 / 0 |
| noise | db1491f1-4edf-4e75-8733-8ea33fcf33df | 0.5498 | False | 1200 | 0 / 0 |
| uncertainty | fab6c7a8-1d49-4138-84c7-6985ca9f5d3a | 0.5907 | False | 未恢复 | 0 / 0 |
| combined | e417cf4e-b904-46c5-a540-d7a43366c707 | 0.7141 | False | 未恢复 | 0 / 0 |

固定 gains=6/0.02/16；三秒窗口、seed20261008、x0=3、+10deg/s角速度冲量@1500ms。评价v2.3，模型sim-pressure-3，控制器身份sim-controller-1。三个控制器仅在相同场景内配对比较，不跨profile混排J。

所有记录未收敛、未摔倒；条件积分在本批未激活，效果不可评估。滤波器J略低不能证明控制改善。out为执行器之前命令、energy为命令平方积分代理；模型假设未辨识，有限仿真不能外推实车。

逐轮调用证据见evidence/01_agh/agnes-stage-d-20261010.jsonl及审计；该完整会话也含历史C轮，D审计范围为seq658起。旧baseline ID本机探索误记未进入本目录。源码身份及字节快照见source-stage-d-manifest.json和source-stage-d.zip。
