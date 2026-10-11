# 阶段A实际仿真与复核

诊断及campaign守卫实现后，Windows/WSL各19/19回归通过、selftest allPass=true。Agnes真实网页会话自主逐轮选择6点，再冻结6/0/16完成3个预声明验证场景；所有CSV指标及诊断全量复算一致。原始失败/不收敛/无改善记录均保留。

|阶段|runId|Kp/Ki/Kd|J|converged|恢复ms|选择依据|
|---|---|---|---|---|---|---|
|search|ad09d4ab-c524-4c82-a6e7-7200a90dd3f1|4/0/8|0.3261|False|1050|公开先验4/0/8（selftest已证明无扰动下J=0.1491收敛），作为抗扰搜索基准点测量施扰后恢复能力|
|search|ec1dd903-2a29-4845-990a-072a2a942018|4/0.02/8|0.7259|False|None|上轮4/0/8施扰后recovered=true但整轮converged=false（ssErr=0.1747>0.1，settlingMs=2550），假设加入Ki=0.02积分项消除扰后残余误差，Kp/Kd不变以单变量归因|
|search|ad4c314f-21cb-4e3e-9078-92c57c93e8ca|6/0/8|0.5327|True|800|4/0/8扰后残差0.175且Ki=0.02反而反向漂移（ss=-0.366，假设积分放大扰动后低频摆动，暂不选Ki）；单变量升Kp 4→6增强对扰后余差的比例修正，观察ssErr能否降到0.1内|
|search|a5cc667c-5cad-48ab-bba9-eb312111a0cc|6/0/16|0.4385|True|700|6/0/8首点fail=false且converged=true、recovered=true、recoveryMs=800（优于4/0/8的1050），但settlingMs=2300偏长、osc=6；假设加Kd 8→16抑制扰后残余摆动并缩短settling，Kp不变单变量归因|
|search|e722358c-3b05-4ab6-b107-02cdf2e47bb9|8/0/16|0.5614|False|600|6/0/16改善J(0.4385 vs 0.5327)且recoveryMs=700（最优），但settlingMs=2200仍长；假设Kp 6→8进一步压缩扰后余差（selftest无扰动先验示Kp=8振荡上升，需实测确认施扰工况下是否仍可行）|
|search|5579653c-d7da-4b44-9c7a-29ce676bb723|7/0/16|0.5049|True|650|8/0/16的recoveryMs=600为最优但converged=false（settlingMs=2100仍在带外），6/0/16收敛且J=0.4385；假设Kp 8→7介于两者之间，保留recovery=600量级同时让settling提前回带内（单变量Kp）|
|robustness|fd5fdce0-8112-4295-974f-8aa6ec7ac7bc|6/0/16|0.2467|True|无扰动|冻结候选6/0/16，按plan验证场景1：无扰动(seed20261010)，检查基本收敛是否保持|
|robustness|761334cc-7e5b-471d-9c53-8d0befd35d2f|6/0/16|0.4344|True|700|冻结候选6/0/16，按plan验证场景2：负初态x0=-3、反向冲量-10deg/s(seed20261008)，检查对称工况下收敛与抗扰恢复|
|robustness|afb17d1a-b107-4e76-ae9a-ddb143ef8a4e|6/0/16|0.4339|True|700|冻结候选6/0/16，按plan验证场景3：同搜索条件仅换seed=20261011的正向冲量，检查噪声/随机初态偏移下的抗扰鲁棒性|

已测可行冠军：6/0/16，抗扰搜索J=.4385，恢复700ms。基线4/0/8在相同抗扰条件下虽J=.3261更低但converged=false，不可选；不能和无扰动历史J=.1491混排。3个冻结验证场景均converged=true；两条冲量验证recovered=true、700ms。

搜索预算6/6用完；仅对已测点及有限3s代理模型作结论，不是全局最优/实车验证。Agnes文字中的“第4轮冻结候选”理解为记录暂优：真实trial在第6轮后才开始robustness并机械冻结。噪声种子变化不等于随机初态变化，本模型x0始终显式固定。

证据：summary.json、全部9 CSV/index，../../01_agh/agnes-stage-a-20261010.jsonl和-audit.json、source-stage-a.zip。真实会话276事件、一轮completed、9个runId均在工具返回，effect配对完整；只有一条session级shell许可。

DS复核状态在根目录总报告记录。
