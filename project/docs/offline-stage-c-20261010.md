# 阶段C：可选仿真压力模型

B已完成真实7次trial及DS限定静态证据审查。C只改sim实验模型，默认恒等配置逐字节复现B全部7份CSV。模型恒等时保留sim-timing-2，压力非恒等时为sim-pressure-3；源码hash仍标识实际实现，不能用标签替代字节快照。

`trial --backend sim --sim-profile configs/sim/lag.json`读取严格JSON；拒绝未知键、非数字、越界、非控制栅格测量延迟。serial/replay拒绝此选项。有效值固定键序写入meta.sim.simProfile，控制/采样周期从runSim有效实参回填。plan和搜索一致性按有效值比较，不用文件名作为身份。压力范围只是实验假设，未经车辆辨识。

| 选项 | 单位/范围 | 恒等值 | 语义 |
|---|---|---|---|
| actuatorLagMs | ms，[0,200] | 0 | 初始实际执行器输出0，精确指数一步响应系数1-exp(-dt/tau) |
| deadZoneOutput | 输出代理，[0,20] | 0 | sign(u)*max(abs(u)-deadZone,0)，先死区后滞后 |
| measurementDelayMs | ms，[0,200]且10ms倍数 | 0 | 真实角度历史队列，历史不足重复初态；随后加当前测量噪声 |
| noise | 度，[0,2] | .05 | 保留B近似噪声生成器及固定seed，幅度为有限峰值范围 |
| controlScale/dampingScale | 比例，[.5,1.5] | 1/1 | 分别乘控制权限/阻尼 |

CSV angle是真实状态，out仍为控制命令代理，不是死区/滞后之后的实际输出。energy仍是命令平方时间积分，不能比较实测功率；轮速仍是命令派生代理，不能作为漂移反馈。终点不再改变控制器/执行器状态。死区和滞后不是固件实际参数。

测试覆盖B7CSV恒等复现、独立一步动力学/执行器oracle、延迟历史、对象比例、噪声复现、非法配置无证据写入、非sim拒绝、campaign条件变更拒绝。评价公式2.3及收敛判据不改变。

真实Agnes任务：configs/campaigns/stage-c.json固定搜索只加10ms滞后，最多4个不同点，至少3个；每轮完整反馈后自选，公开先验6/0/16允许重算。冻结已测非摔倒候选，按plan顺序5项验证：死区.15、延迟10ms、噪声.15、控制权限/阻尼.85/.85、全部组合；每项x0=3/seed20261008/+10deg/s冲量/3000ms固定。各单项先独立，组合最后。失败留存，不更换压力以求通过；跨profile不混排J。若无可行冠军明确报告，验证仅是候选评估。

DS静态审查通过后才启动真实会话；结束全CSV/hash/metrics/diagnostics/parent/plan复算、官方会话审计，再由DS复核。软件稳定不等于全部压力场景收敛。禁止硬件、安装、源码/state写入、网格和git。
