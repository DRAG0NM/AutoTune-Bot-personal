# D 控制器对照：conditional-integral

完整6条正式 sim 记录，verified=True、planComplete=True、validationPassed=False、best=null。不是自主参数搜索，不是实车记录。

| 用途 / 场景 | runId | J | 收敛 | 恢复ms | 饱和 / 抑制步数 |
|---|---|---|---|---|---|
| search-lag | eca76dd9-1c3c-434c-acb4-e437a13130b0 | 0.5918 | False | 1050 | 0 / 0 |
| dead-zone | 68a73c34-20ab-46c7-af57-bea374382063 | 0.565 | False | 未恢复 | 0 / 0 |
| delay | d0eafa0a-f48d-48d5-8d1c-4cb3d5f33564 | 0.625 | False | 1000 | 0 / 0 |
| noise | fe8aae3c-db11-40d4-af71-97e733705d2c | 0.5623 | False | 1200 | 0 / 0 |
| uncertainty | 1e64b488-f2c6-4843-80bf-d2737ce1d86b | 0.6016 | False | 未恢复 | 0 / 0 |
| combined | 96477704-acd1-42bc-ae71-834421129965 | 0.7219 | False | 未恢复 | 0 / 0 |

固定 gains=6/0.02/16；三秒窗口、seed20261008、x0=3、+10deg/s角速度冲量@1500ms。评价v2.3，模型sim-pressure-3，控制器身份sim-controller-1。三个控制器仅在相同场景内配对比较，不跨profile混排J。

所有记录未收敛、未摔倒；条件积分在本批未激活，效果不可评估。滤波器J略低不能证明控制改善。out为执行器之前命令、energy为命令平方积分代理；模型假设未辨识，有限仿真不能外推实车。

逐轮调用证据见evidence/01_agh/agnes-stage-d-20261010.jsonl及审计；该完整会话也含历史C轮，D审计范围为seq658起。旧baseline ID本机探索误记未进入本目录。源码身份及字节快照见source-stage-d-manifest.json和source-stage-d.zip。
