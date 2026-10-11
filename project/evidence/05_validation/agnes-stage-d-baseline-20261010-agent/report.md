# D 控制器对照：baseline

完整6条正式 sim 记录，verified=True、planComplete=True、validationPassed=False、best=null。不是自主参数搜索，不是实车记录。

| 用途 / 场景 | runId | J | 收敛 | 恢复ms | 饱和 / 抑制步数 |
|---|---|---|---|---|---|
| search-lag | ee2aa044-c731-4a07-9e56-1bdfe407d414 | 0.5918 | False | 1050 | 0 / 0 |
| dead-zone | 2bb52381-0df6-4081-b59a-24a79d894634 | 0.565 | False | 未恢复 | 0 / 0 |
| delay | e4032ae5-5f6d-4bd8-a547-53c6dab28f24 | 0.625 | False | 1000 | 0 / 0 |
| noise | 3d2ca49f-2545-4f8a-8da6-b7fe42f8fda4 | 0.5623 | False | 1200 | 0 / 0 |
| uncertainty | e57b2102-9497-40d7-ae55-bd4165c30406 | 0.6016 | False | 未恢复 | 0 / 0 |
| combined | 449d5c97-ff49-4498-a29a-37084ff652a1 | 0.7219 | False | 未恢复 | 0 / 0 |

固定 gains=6/0.02/16；三秒窗口、seed20261008、x0=3、+10deg/s角速度冲量@1500ms。评价v2.3，模型sim-pressure-3，控制器身份sim-controller-1。三个控制器仅在相同场景内配对比较，不跨profile混排J。

所有记录未收敛、未摔倒；条件积分在本批未激活，效果不可评估。滤波器J略低不能证明控制改善。out为执行器之前命令、energy为命令平方积分代理；模型假设未辨识，有限仿真不能外推实车。

逐轮调用证据见evidence/01_agh/agnes-stage-d-20261010.jsonl及审计；该完整会话也含历史C轮，D审计范围为seq658起。旧baseline ID本机探索误记未进入本目录。源码身份及字节快照见source-stage-d-manifest.json和source-stage-d.zip。
