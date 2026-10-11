# 验证报告（离线阶段结果，2026-10-10；实车未验收）

评估代码 v2.3。Windows 与 Ubuntu-24.04 Node v24.16.0 均通过 13 项回归；selftest 9 个样例符合各自预期，allPass=true。自检中指标 ok=true 7 个、收敛 3 个、硬失败 2 个，不能把 PASS/ok/converged 混称。

## 已执行对照

| 方法 | 参数 | J | 收敛 | 来源 |
|---|---|---|---|---|
| B0 出厂值（sim） | 5 / 0.1 / 5 | 0.7241 | 否 | selftest-v2.3.json |
| B2 网格（sim，Ki=0，36 点） | 4 / 0 / 8 | 0.1491 | 是 | grid-v2.3-ki0.json |
| A Agnes 自主搜索（10 点） | 4 / 0 / 8 | 0.1491 | 是 | agnes-20261010-a/summary.json + 实际会话 |
| B1 人工整定 | 未执行 | 未测 | 未测 | 不能由 AI 代做 |
| 实车 | 未执行 | 未测 | 未测 | 固件与硬件验收待完成 |

B0/B2 的 sim 工况 target=0、x0=3、duration=3000ms、seed=20261008，默认代价权重。36 个网格候选与一次出厂对照共 37 次模型评价；网格源结果包含所有点，失败 Infinity 显式保存。网格基线未逐点生成 trial CSV，用参数、种子、条件和当前代码可重算，不能冒充智能体轨迹。

## 原始记录与筛选规则

原 runs/ 保留，不删冒烟、重复、失败或旧指标。本轮提交证据只按新 campaign 标识全量导出；不得按 J 筛走失败和无改善点。v2.3 导出用 tools/verify-campaign.js 逐条验证 CSV hash、复算指标、检查 parent/条件/评估版本/源码身份。不同条件的 robustness 不纳入 search 排名。历史无 campaign/hash 记录只作排障参考。

自主搜索证据须同时具备真实 Agnes 会话中的规划、调用、反馈及下一组决策；JSON 字段本身不能证明由模型决策。本轮实际完成情况如下。

## Agnes 真实闭环（本机 08:45–08:57）

会话 e402e63f-097b-40d9-bc05-867d9ede2dfe，模型 agnes-3.0-flash。已实际加载新版 pid-tuning Skill，selftest 后顺序执行 10 个不同搜索点、3 个鲁棒性试验，并调用验证程序成功。公开会话导出见 evidence/01_agh/。代理逐轮提出参数，执行方仅检查与批准具体命令，没有替它指定下一组 gains。一次拼错 --gains、一次 parent 中有空格均被拒绝且没有生成 run；代理自行修正，另一次审批超时没有执行，随后重新提出。原始会话保留这些失败请求。

| 轮 | Kp / Ki / Kd | J | 收敛 | 硬失败 |
|---|---|---|---|---|
| 1 | 4 / 0 / 8 | 0.1491 | 是 | 否 |
| 2 | 4 / 0.02 / 12 | 0.7296 | 否 | 否 |
| 3 | 6 / 0 / 10 | 0.3626 | 是 | 否 |
| 4 | 4 / 0 / 12 | 0.1669 | 是 | 否 |
| 5 | 3 / 0 / 10 | 0.5308 | 否 | 否 |
| 6 | 3 / 0 / 6 | Infinity | 否 | 是 |
| 7 | 5 / 0 / 10 | 0.2578 | 是 | 否 |
| 8 | 4 / 0 / 6 | 0.2084 | 是 | 否 |
| 9 | 4 / 0 / 4 | 0.2573 | 是 | 否 |
| 10 | 4 / 0 / 9 | 0.1516 | 是 | 否 |

已测最优仍是 selftest 公开的先验，9 个新点没有更优。证明了反馈闭环执行，不能称发现新冠军、优于网格或节省 26 次试验（搜索与网格空间不相同且先验泄露）。出厂对照 Ki=.1，网格 Ki=0，两者参数不同是对照对象本身不同；工况/指标相同，不表示所有参数也相同。

| 鲁棒性条件（固定 4/0/8） | J | 收敛 | 边界 |
|---|---|---|---|
| seed=20261010 | 0.156 | 是 | 单次换种子，不构成统计保证 |
| x0=-3 | 0.153 | 是 | 单次反向初态 |
| 1500ms 施加 +10deg/s 角速度冲量 | 0.3261 | 否 | 3s 窗口；ssErr=.1747，settling=2550ms |

Agnes 初稿把不收敛称“积分饱和”、把 disturb 写成 10°、把 PD 写成纯 P，以及推断永久残差。这些解释不受数据支持：第二轮 maxAbsErrInt=93.3，限幅1000，未饱和；扰动是确定性的角速度冲量；末30%均值包含恢复过程，不代表无限时稳态。已要求 Agnes 输出纠正版，原稿与纠正均保留。无需据此改固件或加积分。

完整13条CSV/hash/指标、父链和搜索条件经 verify-campaign.js 复核，verified=true。导出包含全部失败、无改善与鲁棒性记录，没有删选。源码字节快照 source-v2.3.zip 保留当时 sourceHash（跨平台 Git 换行可能改变代码字节 hash，故保留原件）。

DS 最终复核接受上述有限结论和拟发布主体，审查仍限静态阅读及本机执行证据；同意发布内容不等于用户授权推送。按用户“整体稳定后推送”的门槛，推送继续暂停，硬件执行层专项修改先申请授权。另明确：本版 overshoot 是回零方向的反向峰值，不能当作施扰后峰值；抗扰评估若需峰值必须从CSV按1500ms之后另算，不能复用该字段。

## 适用范围

仅验证代理模型和软件闭环；不证明实车安全、全局最优、比人工更快或跨工况稳定。模型未辨识，单轮最长 4s，20Hz 遥测可能漏掉高频运动；上述初轮使用旧模拟器，其时序近似在 B 阶段修正，旧证据保持原样、按各自快照复算。最低带内观察时长仍只是有限时窗判据。

## 后续 A/B/C 阶段

A 增加独立 diagnostics 与声明式 campaign 计划；B 修正仿真时序为状态在 t、输出保持于 [t,t+dt)，不在终点额外积分；C 增加可选压力模型。A/B/C 各自完整批次与报告保留在同名证据目录；DS 分别给 STAGE_A_EVIDENCE_PASS、STAGE_B_EVIDENCE_PASS、STAGE_C_EVIDENCE_PASS，均限静态抽样审查并采信本机全量复算，不是 DS 独立执行测试。

C 固定候选 6/0/16 的五项压力验证全部收敛、恢复，validationPassed=true；这是同一有限仿真模型、单个种子和单一冲量条件下的结果，不外推实车。不同模型和不同 profile 的 J 不混排；D 改为 6/0.02/16，不能拿 C 的 Ki=0 与 D 的 Ki=0.02 直接判断控制器优劣。

## D 阶段：固定参数的控制器结构对照

gains 固定 6/0.02/16，seed=20261008、x0=3、target=0、3 秒窗口、+10deg/s 角速度冲量于 1500ms；评价仍为 v2.3、模型 sim-pressure-3。baseline、conditional-integral、20ms derivative-filter 各一个独立 campaign、1 个 search + 5 个固定压力 validation，共18条正式运行。该阶段是结构对照，不是自主参数搜索；所有失败与未收敛记录全量保留。

| 控制器 | Search J | 验证 J（死区 / 延迟 / 噪声 / 不确定性 / 组合） | verified / planComplete | validationPassed / best |
|---|---|---|---|---|
| Baseline | 0.5918 | 0.565 / 0.625 / 0.5623 / 0.6016 / 0.7219 | true / true | false / null |
| Conditional integral | 0.5918 | 0.565 / 0.625 / 0.5623 / 0.6016 / 0.7219 | true / true | false / null |
| Derivative filter 20ms | 0.5808 | 0.554 / 0.6172 / 0.5498 / 0.5907 / 0.7141 | true / true | false / null |

三批全部18条 converged=false、fail=false，全部饱和步数和条件积分抑制步数为0。未收敛表示没有同时满足带内保持、overshoot≤0.3、abs(ssErr)≤tol三个条件，不等于摔倒或发散。9条已经保持带内且恢复，全部18条末窗均值超限，16条过冲超限，另9条没有带内保持。baseline 死区场景末窗均值约 -0.1907°；该窗口包含恢复过程，不能当作长期残差。baseline 与 conditional-integral 的6组对应 CSV 逐字节相同：本批工况未激活条件积分，收益不可评估；不能笼统称为控制器已验证等价。滤波器六组同工况 J 略低，但全部未收敛，不能据此宣称改善或推荐实车。逐项恢复结果见 docs/offline-stage-d-20261010.md。

正式证据为 evidence/05_validation/agnes-stage-d-{baseline,conditional-integral,derivative-filter}-20261010-agent/，各包含6份 CSV、index.jsonl 和 summary.json。旧 baseline ID 下 runId 前缀33eed403为本机探索误记，原 runs 保留，未导入正式证据；不得冒充 Agnes 产物或合并到新 campaign。

D 源码身份为 63935653e1912c24b49de1ac0dedbda8d027099ade1833b7b2a795e2ca77e0f7，字节快照及 manifest 位于 evidence/01_agh/source-stage-d.zip 与 source-stage-d-manifest.json；ZIP SHA256 为 7E9246E4B3E4D3EA807E189F8AFA16A9AEF968048EC499652D73334F797E357C。历史 A/B/C 按各自冻结快照复算；哈希隔离不代表旧数据损坏。DS 最终只读复核给出 STAGE_D_EVIDENCE_PASS，依据是有限结论与证据结构一致；DS 没有独立运行验收器、测试或 hash。

发布证据身份映射：最早历史记录为 legacy-1（A campaign 也沿用该身份）；B 为 sim-timing-2；C 与 D 的压力模型为 sim-pressure-3；D 的控制器身份另记 sim-controller-1。各阶段分别使用 source-v2.3.zip、source-stage-a.zip、source-stage-b.zip、source-stage-c.zip、source-stage-d.zip 及其 manifest。当前源码哈希不能验证旧批次；复算必须用对应字节快照。不同模型或 profile 的 J 不混排，控制器仅在相同场景下配对讨论。

原始 runs/ 还包含 legacy-1 时代、缺少 sourceHash 或使用旧指标口径的历史记录，不属于 A–D 任一正式证据链，只作排障参考。本机误记 runId 33eed403（J=0.5918）保留原件但未进入正式 baseline campaign 导出；该数字与 Agnes 正式 search 恰好相同，发布说明应明确来源差异。

A→D 的有限结论保持原样：A 未优于公开先验；B 修正时序并重算，不据跨模型变化宣称改善；C 在公开候选的限定压力场景下通过，但不是新的全局最优发现；D 三个控制器 campaign 均 validationPassed=false、best=null。不能把“阶段工作完成”写成“全部控制器/压力工况通过”。

实车 ACK/读回、准备阶段中断、回滚验证状态、单调超时、遥测完整性及现场固件/设备验收仍未完成；整个项目尚不满足实车演示放行。未 commit、未 push，最终发布由用户决定。

## D2复测：方法优化后的结果（2026-10-10）

D2保留全部旧D结果，并新增D2-T自主搜索/鲁棒性验证和D2-M2固定参数机制对照。所有正式结果均按冻结源码`fb45a48708fc6b340ae3771e572e1a138ac914f8f030b2c4ab8fe092202b510e`及对应plan验证；162条本机探索不计入Agnes trial。旧D中三控制器在x0=3加冲量条件下均未收敛的结论不被覆盖。

D2-T中，baseline、conditional-integral、20ms derivative-filter分别完成6、10、12个自主搜索点及6个固定验证点。三个搜索都把`6/0/16`作为最佳可行候选，搜索J依次为0.4633、0.4633、0.4573；验证分别为6/6、6/6、5/6收敛，因此第三批`validationPassed=false`。已知Ki=0是公开PD先验；Ki>0的最佳可行点为`6/0.002/16`、J=0.4786。不同控制器的候选和筛选结果不构成严格同参数控制器比较；实际搜索次数不同，12只是预算上限。

D2-M2在固定`6/0.02/16`、相同sim-pressure-3、3秒、lag10ms、无冲量计划下配对运行。baseline四条均未收敛（J=0.5978–0.5983，归一化过冲35.18%–35.24%、abs尾偏置0.4224–0.4254超限；settlingMs 2650–2700符合要求），conditional-integral四条均收敛（J=0.4771–0.4851，归一化过冲26.18%–26.24%、abs尾偏置0.1549–0.1576、settlingMs 1700–1750）。每批四条均值包含1条search与3条validation：0.598025对0.483000，差约19.23%；只看validation为0.597933对0.482300，差约19.34%。J变化与收敛状态变化不可分开解释，并非独立于收敛结果的纯结构效应。baseline每条为12/300控制步输出饱和、积分抑制0；conditional-integral为10–11/300步输出饱和、积分抑制11步，限幅后maxAbsIntegral约214（baseline约416）。抑制证明机制触发，不证明它导致性能差异，也没有消除输出饱和；需核查饱和窗口内的`errInt`与输出方向。verifier分别为`verified=true`、`planComplete=true`，性能验证分别失败和通过。该结果仅支持所测模型、参数和高角度仿真条件内的比较，不证明一般工况、全局最优或实车收益；±20°是仿真假设，不是车上起始角度。

正式M2证据见`evidence/05_validation/agnes-stage-d2-m2-{baseline,conditional-integral}-20261010/`。未带plan的首批M基线作为试运行完整保留，不并入正式批次。条件积分Agnes网页Trace显示完整执行，但现有本机JSONL导出只有57个事件且不完整；CSV/index/verifier支持所测数值结论，不能替代完整交互审计。补齐JSONL及审计前，不把该批作为“Agnes自主闭环已完整审计”的证据。旧D证据、失败点和冒烟记录均未删除。D2仍只证明离线代理模型内的有限结果；实车尚未测试，AGH未升级，未commit/push。

### D2图表

以下图表仅使用`verified=true`且plan完整的D2正式campaign，由`npm run plot:evidence`从campaign的`index.jsonl`、`summary.json`和CSV重建。响应图是50ms遥测采样，不展示10ms控制环的每一步；所有结果来自仿真，不代表实车性能。

**固定参数控制器对照的配对响应**：四个相同初态/seed条件下的角度绝对误差，虚线为对应收敛容差。

![D2-M2四组配对角度响应](figures/d2-m2-response-traces.svg)

**固定参数控制器对照的关键指标**：每条线配对相同场景；过冲和尾误差虚线为判定边界。J同时包含多个指标，因此图中差异不能单独证明条件积分机制的因果贡献。

![D2-M2配对控制器指标](figures/d2-m2-paired-metrics.svg)

**Agnes自主搜索轨迹**：各控制器分面展示搜索顺序，不含后续validation点；粗环标记该campaign最佳可行候选，标题旁列出独立验证收敛数。不同控制器的搜索过程不是同参数控制器性能对照。

![D2-T自主搜索轨迹与验证结果](figures/d2-t-search-trajectories.svg)

### 其他测试数据图表

这批图覆盖 v2.3 参数网格、selftest、早期 Agnes 搜索、A–D2 固定验证、原 D 收敛判据拆解，以及 D2 的本机方法探索。它们回答的问题不同，所以分面呈现；不同模型、objective 或验证判据不合并成一个 J 排名。

**固定网格与 selftest**：网格图显示 v2.3、Ki=0 的36个参数组合；selftest 图区分收敛、正确识别的未收敛与硬失败。`allPass=true`表示每个样例都符合预期，不表示每个控制参数都应收敛。

![v2.3 Ki=0 网格搜索热图](figures/grid-v23-ki0-heatmap.svg)

![v2.3 selftest 行为样例](figures/selftest-v23-outcomes.svg)

**先期搜索与 A–C**：各面板只表示该 campaign 内的参数搜索轨迹；模型/目标随阶段变化，不作横向排名。

![早期 Agnes 搜索轨迹](figures/early-search-trajectories.svg)

**固定验证收敛情况**：显示先期及后续 campaign 中逐项 `robustness` 的收敛数；每行的条件和门槛属于该 campaign。Stage D 和 D2-T 不通过的条目没有删去。

![Campaign 验证收敛情况](figures/campaign-validation-scorecard.svg)

**原 D 失败诊断**：三个控制器的18条正式结果均未收敛；图拆出归一化反向过冲、末窗误差及施扰后恢复时间。未恢复记录以叉号表示，完整判定仍以保存的评价结果为准。

![原 D 收敛判据拆解](figures/stage-d-criterion-breakdown.svg)

**D2 方法探索**：162条本机纯仿真设计探索，与真实 Agnes campaign 分开标识；用于解释为什么采用 D2-T 与 D2-M2 设计，不作为自主搜索成绩或独立统计样本。

![D2 本机方法探索](figures/d2-method-exploration.svg)

没有把原始`runs/`中缺少完整campaign/source身份的历史试跑汇总进这些图，以免重复点和不同版本被误读为同一批正式数据。图表可用`npm run plot:evidence`从正式输入重建；[图表索引](figures/README.md)列出每张图的数据来源与展示用途。

### 软件与执行层验收表

这类测试验证断言、故障处理与拒绝行为，用验收表展示。数量不表示控制性能或实车可靠性；串口桩用例已包含在68项总测试内，不能相加成102项。

| 数据来源 | 结果 | 能说明什么 |
|---|---|---|
| `selftest-v2.3.json` | `allPass=true`，9个样例 | 初期正常、边界、失败及回放行为符合预期 |
| `selftest-stage-b.json` | `allPass=true`，9个样例 | 仿真时序修正后的预期行为回归通过 |
| `selftest-stage-c.json` | `allPass=true`，9个样例 | 压力模型加入后的预期行为回归通过 |
| `stage-d2-20261010/selftest.json` | `allPass=true`，9个样例 | D2版本的预期行为回归通过 |
| `offline-serial-20261010/selftest.json` | `allPass=true`，9个样例 | 主机执行层加固后仿真/回放行为回归通过 |
| `stage-d2-20261010/npm-test.txt` 与 `wsl-npm-test.txt` | Windows与WSL各68/68通过 | 两种环境中的软件断言通过，不是136个独立用例 |
| `offline-serial-20261010/npm-test.txt` | 总测试68/68通过，含34项串口专项桩用例 | 未确认命令、中断、断流、tick异常、I/O故障等受保护；无法确认车端状态时仍报未知 |

表中路径相对于`evidence/06_testcases/`。串口保护的具体行为、未覆盖的车端读回与现场条件见[离线串口加固报告](../../docs/offline-serial-hardening-20261010.md)。这些历史selftest是不同版本的回归记录，不能合并成重复独立试验或用跨版本J变化证明性能改善。


### 图表二次复核与覆盖补充（2026-10-11）

按原始CSV和冻结版评价实现复算12批共110条记录，核验97条原有诊断及13条先期后补诊断；72条控制环统计与162条本机方法探索用冻结D2仿真实现重现。36个初期网格点及8个仿真selftest样例亦用冻结v2.3仿真代码重现，第9个回放样例由原始CSV复算。核验结果均一致，未改变原始测试数据。

修正原D与M2指标图的过冲单位：`overshoot`在这些回零工况中是反向峰值除以初始偏差的比例，门槛为30%，不是0.30°。M2两组四条结果的归一化过冲范围分别为35.18%–35.24%、26.18%–26.24%，上文已补入首条search记录；角度误差和容差仍使用度。原D判据图补入施扰后恢复时间，未恢复记录以叉号保留。

新增三张图：先期与A–C验证的恢复/峰值/IAE/ISE/控制代价，D2-T六类压力验证的连续指标，以及M2积分峰值/饱和/抑制步数和调节代价；A/B/C原有搜索遥测PNG也统一从新SVG重建。现有12张总览和3张阶段遥测图均有SVG及PNG，共15组图表。详见[复核与覆盖报告](figure-review-20261011.md)及[图表索引](figures/README.md)。

![先期与A–C验证诊断](figures/abc-validation-diagnostics.svg)

![D2-T压力验证连续指标](figures/d2-t-pressure-diagnostics.svg)

![D2-M2积分与饱和统计](figures/d2-m2-integral-saturation.svg)
