# 阶段A：只读诊断与抗扰反馈（2026-10-10）

实现范围：独立diagnostics.js/diagnose.js，不改v2.3指标公式、仿真动力学、实车执行层或固件。sim试验JSON新增独立diagnostics和显式disturbanceEvent；验证工具从CSV同时复算指标与诊断。新源码身份包含diagnostics.js，旧campaign原件不追写。

诊断用实际间隔左端保持计算IAE/ISE和时间加权尾窗；输出限幅默认100，积分限幅1000。积分列缺失时工具标available=false。施扰恢复须最后一次越界之后至少300ms带内，且观测间隔不超过100ms；没有恢复、窗口不足或事件在观测之后均不返回有限恢复时间。观测饱和不等于控制周期全部饱和状态；windup须联合输出/误差/积分判断。

campaign新增运行前检查：search/robustness与非空reason、上一轮parent、总预算、源码身份、搜索工况和指标配置、同参数同条件重复点；非sim禁止campaign。通过 --plan configs/campaigns/stage-a.json 机械执行最多6搜索和3固定验证场景，验证候选须来自已测非摔倒搜索点并冻结。verify要求验证场景完整才通过。不同代码或搜索条件必须新建campaign；验证可变条件但不能冒充search。并发试验不在本轮支持范围，Agnes顺序执行。无plan的通用campaign总预算代码上限25。

## 预先固定的阶段A实验

campaign：agnes-stage-a-20261010。开始前selftest通过。搜索最多6个不同点，至少3点，达到要求后可提前结束；无改善或预算结束须给停止原因。只调AngleKp∈[3,8]、AngleKi∈{0,0.02}、AngleKd∈[4,16]。允许使用历史4/0/8作为公开先验；不声称盲搜。

搜索目标是1500ms施加+10deg/s角速度冲量后在3s窗口内恢复，条件target0、x0=3、seed20261008、duration3000固定。先筛metrics.fail=false、converged=true且diagnostics.disturbance.recovered=true，再比较同工况J（原v2.3）与recoveryMs，不用无扰动J排名。Agnes自主决定每轮参数，须逐轮读新增诊断、写简短假设/理由和parent。不能调用网格替代决策。

候选冻结后跑3个预先固定的验证条件：无冲量且seed20261010；x0=-3且冲量-10、seed20261008；x0=3且冲量+10、seed20261011。三个均purpose=robustness，顺序parent串接。无可行候选则明确没有冠军，可以选择一个已测非摔倒诊断候选完成这三项，但不能称验证通过。不因失败替换工况，不把验证结果反馈后的调参仍称独立验证。

禁止serial/ports/set/start/stop/rollback、改源文件/配置/state、读凭据、安装依赖、升级AGH、commit/push；只允许项目读操作、selftest、trial --backend sim、diagnose和verify-campaign。源代码冻结后执行真实Agnes网页会话，完整导出与CSV复算后再交DS复核。B阶段在A的工具和证据链稳定后开展，参数未收敛不等于工具不稳定。

历史13条诊断产物：evidence/05_validation/stage-a-historical-diagnostics.json。它是对既有记录的只读新分析，不是新增试验。12条无扰动事件，唯一冲量记录从旧格式按duration/2推导时刻，工具标明legacy-half-duration来源。该条recovered=true/recoveryMs=1050，但整轮converged=false：恢复时窗与含恢复过程的尾均值判据不同，不能把它写成抗扰达标。
