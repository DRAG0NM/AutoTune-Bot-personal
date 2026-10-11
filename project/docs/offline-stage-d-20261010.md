# D 阶段：仿真控制器变体

本阶段只扩展离线 `sim` 后端，保留固件调参白名单和 serial/replay 行为不变。控制器身份独立记录为 `simController`，因此不同控制器不能混入同一 campaign，也不会被误解为实车参数。历史 A/B/C campaign 的复算必须使用各自冻结的源码快照；当前源码哈希包含 D 控制器模块，不能拿它校验旧 campaign。

固定参数为 `AngleKp=6, AngleKi=0.02, AngleKd=16`，模型和五个压力工况沿用 C 阶段。分别定义 `baseline`、`conditional-integral` 和 `derivative-filter`（20ms）三个独立 campaign。baseline 的默认递推通过字节级样本回归；条件积分 oracle 覆盖恰好不触发、触发和解饱和，滤波器 oracle 覆盖 20ms 一阶递推。

每次仿真记录输出饱和步数/比例、条件积分抑制步数/比例、最大积分状态及控制器版本。正式批次前只有一条本机探索 search（J=0.5918、未收敛、饱和步数和条件积分抑制步数均为 0），当时尚未运行固定验证场景，不能据此评价控制器。正式三批结果见下文；抑制统计持续为 0，只能写“本批工况未激活，效果不可评估”，不能写“条件积分无效果”。这些结果属于压力模型下的仿真观察，不构成实车结论。

本阶段不修改 `metrics.js` 或评价版本 `2.3`，不调用 serial/ports/set/start/stop/rollback，不安装依赖，不执行车辆或固件操作。DS 只读审查通过后，在源码、配置和评价口径冻结期间完成了三个 Agnes campaign。

DS 只读静态复核结论为 `SIM_D_REVIEW_PASS`，允许限定预算的 sim-only 控制器对照；实车仍不放行。此前有一条本机探索记录误写入初始 baseline campaign ID（J=0.5918，未收敛，非 Agnes 产物）。原始 runs 记录保留且不进入正式证据导出；三个正式 campaign 使用带 `-agent` 后缀的新 ID，避免混入或重用该记录。D 代码更新了 sourceHash 输入，因此历史 A/B/C campaign 复算必须切回各自冻结的源码快照；这是预期的身份隔离，不代表旧证据损坏。

## Agnes D 结果

固定 gains `6/0.02/16`、seed `20261008`、`x0=3`、3 秒窗口和 `+10 deg/s @ 1500ms` 冲量；三个 campaign 各 1 个 search 和 5 个 validation，18 条 CSV 均由 verifier 独立复算。三个 verifier 都是 `verified=true`、`planComplete=true`、`total=6`、`validationCount=5`，但 `validationPassed=false` 且 `best=null`。三类控制器全部 18 个场景 `converged=false`，均未摔倒；每条记录 `saturatedSteps=0`、`integralSuppressedSteps=0`。

| 场景 | Baseline J / 恢复 | Conditional integral J / 恢复 | 20ms derivative filter J / 恢复 |
|---|---|---|---|
| Search（actuator lag 10ms） | 0.5918 / 是（1050ms） | 0.5918 / 是（1050ms） | 0.5808 / 是（1000ms） |
| Dead zone 0.15 | 0.565 / 否 | 0.565 / 否 | 0.554 / 否 |
| Measurement delay 10ms | 0.625 / 是（1000ms） | 0.625 / 是（1000ms） | 0.6172 / 是（950ms） |
| Noise 0.15 | 0.5623 / 是（1200ms） | 0.5623 / 是（1200ms） | 0.5498 / 是（1200ms） |
| Control/damping scale 0.85 | 0.6016 / 否 | 0.6016 / 否 | 0.5907 / 否 |
| Combined | 0.7219 / 否 | 0.7219 / 否 | 0.7141 / 否 |

条件积分与 baseline 的 6 组 CSV 逐字节一致，抑制统计均为 0，因此只能说它在这批工况下未激活、收益不可评估。微分滤波器的 J 在这六组固定条件中略低，但收敛判定全部失败；单个参数点、单个种子、一个模型和有限窗口不足以证明滤波器改善控制，也不能推荐用于实车。`overshoot` 仍是 v2.3 回零方向反向峰值口径，施扰后的峰值以 diagnostics 单独记录，不把整轮 J 当作抗扰峰值指标。

这里的 `converged=false` 表示没有同时满足 v2.3 的三个条件：至少300ms持续带内观察、整轮反向过冲不超过0.3、末30%样本平均误差绝对值不超过tol（本批0.1°）。18条中9条已满足带内保持并恢复，但仍因过冲或末窗均值不合格而未收敛；不能全部归因于窗口不足。全部18条末窗均值超限，16条过冲超限，9条还没有带内保持。`fail=false` 表示没有仿真摔倒，不能将未收敛改述为发散或硬失败。死区场景 baseline 的尾窗均值约 -0.1907°；末窗含恢复过程，不等于长期残差。

原始 Agnes run 与复算摘要分别保存在 `evidence/05_validation/agnes-stage-d-*-20261010-agent/`；包含 sourceHash 输入的字节快照为 `evidence/01_agh/source-stage-d.zip`，manifest 为 `evidence/01_agh/source-stage-d-manifest.json`。本机探索记录仍在原始索引中，但没有进入正式 D 导出或结论。最终 DS 静态证据复核结论为 `STAGE_D_EVIDENCE_PASS`；DS 未运行命令或独立复算全部CSV，本机运行与校验结果另行注明。
