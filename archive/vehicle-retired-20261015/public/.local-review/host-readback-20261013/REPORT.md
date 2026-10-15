# 实车工作流与主机读回修补报告

日期：2026-10-13。项目：`D:\Stranger_things\hacksong\autotune-public`。基础 commit：`3b09838a81a803407725440b64cd369e664d213f`；本轮改动未提交或推送。

## 修改范围

本轮补足主机与 AutoTune-HC04 1.0.0 的协议衔接和首次上车流程。使用 Karpathy 的最小改动原则，结合 Superpowers 的故障复现、先失败后通过测试、独立代码复核及流程指令测试。没有访问实串口、烧录、启动电机、修改课程原始工程或升级 AGH。

### 主机执行层

- 新增 `bridge/lib/device-readback.js`，严格解析 V 版本、S 状态、P 参数帧。校验字段数量、数值范围及已知参数名，拒绝包括 Object 原型属性在内的未知名字。
- 新增只读 `inspect`，只查询版本、状态和十项参数，不发送 Stop、Start、心跳或参数写入。
- `serial trial` 按 Stop ACK、版本/停止状态/全部基线参数、逐项写参及读回、三个角度环增益复核、Start ACK/心跳/运行状态、有限采集、Stop ACK/停止状态和关闭串口执行。
- `set`、`rollback` 校验参数读回；独立 `start` 先 Stop 建立控制权，读回状态及参数，再启动并维持心跳。
- 建立停止状态后，准备阶段及运行阶段的异步 S 帧检查故障、控制权、tick、运行标志及 PWM。异常阻止后续写参或启动，并执行收尾。Stop 过渡允许运行状态变化，Stop ACK 后恢复停止状态检查。
- 修复准备阶段故障被忽略、收尾串口/解析错误误报成功、Start 非零 PWM 被误判、收尾合法但矛盾状态被漏检四类问题。错误会保留，即使收尾 Stop 清除车端故障也不改报成功。
- CLI 输出保存 `firmwareReadback`。源码身份增加读回解析模块；源码变化后须新建 campaign，历史数据不改写。

`deviceState` 保留 `unknown`。固件报告的 running/PWM 与现场物理状态分别确认，不自动提升 verified last-good。独立急停仍连续发送五帧 Stop，不等待身份或回执。

### 操作流程与文档

新增 `docs/vehicle-commissioning.md`，补充接口、HC-04 SPP、Windows COM、默认参数、RAM 参数复位、姿态门槛、故障及保护验收步骤。流程为：操作者烧录 → 只读连接 → 静态姿态/参数核对 → 受限启停与保护验收 → 本车基线采集 → 单变量调参 → 重复及长时验证。

同步 `.agh/skills/pid-tuning/SKILL.md`、README、架构、串口、排错、实验协议及固件说明。只读连接不要求已经存在实车基线，也不扩大为 Stop/写参/启动授权；基线由首次受限验收建立。

## 验证结果

| 检查 | 结果 |
|---|---|
| `npm test` | 106/106，通过；无跳过、取消或失败 |
| `node bridge/cli.js selftest --json` | allPass=true；8个仿真样例、1个回放样例，6项协议断言通过 |
| JS 语法检查 | serial.js、device-readback.js、cli.js 通过 |
| `git diff --check` | 通过 |
| 独立代码复核 | 两轮发现的问题均补充失败复现并修复；最后复核无新阻塞问题 |
| 流程指令测试 | 新版能给出 COM7 只读命令；不自动运行；不把变化目标的 CSV 评为 J 冠军；不把 Ctrl+C 视作看门狗验收；不自动升级 last-good |
| HEX 核对 | 与原交付件哈希一致，本轮未改固件或重编译 |

旧版实车指令在相同离线场景中保持了保守行为，但未提供足够信息确定只读入口、首次无基线步骤与专项保护验收细节。新版提供了对应执行入口和边界；流程测试同时发现“只读连接”节中的后续 Stop 及初始基线措辞歧义，已澄清。这是离线指令测试，没有实际与 Agnes 网页或实车完成运行。

原始测试输出：[`regression.txt`](regression.txt)、[`selftest.json`](selftest.json)。本目录由 `.gitignore` 排除，用于本地审核。

HEX：`firmware/stm32-hc04/AutoTune-HC04-9600.hex`

SHA-256：`0A44786ED9FA9B4D378577A04BBBD1A2638FDB4070248D26484815F4329D661D`

## 首次连接入口与待完成事项

操作者完成断电检查、烧录和配对后，先在 Windows 原生 Node 的本项目根目录执行：

```powershell
node bridge/cli.js inspect --port COM7 --baud 9600 --json
```

COM7 替换为实际 SPP 传出端口；保存 JSON、HEX 哈希和车轮静止的现场观察。现场确认后再按首次连接文档推进。

实车的电机/编码器方向、IMU 校准、蓝牙延迟与失联保护、供电、可用基线及长时稳定性均待现场验证。当前车端速度环会改变 T.target，现有恒定目标 J 不适用于这类记录；先采集完整角度、轮速、输出轨迹和停止原因，正式自主性能搜索前须固定并验证实车评价口径。本轮没有改写指标计算或控制器，也没有修改采样或目标来生成可比较的 J。

协议没有请求序号，不能严格关联迟到响应；当前使用顺序查询与同会话 tick/owner 校验。固件默认值和仿真最佳参数均不作为已验证实车参数。

本轮修改在 Windows 的 `autotune-public` 工作区。使用其他副本或 WSL 工作区时，须先核对该副本包含本轮代码和 Skill；本轮没有跨副本覆盖或修改 AGH 工作区设置。
