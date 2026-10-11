# 离线串口执行层加固与桩设备测试报告

日期：2026-10-10。工作目录：`<workspace>`。验证环境：Windows、Node.js v24.16.0。

## 结论与范围

主机执行层与离线桩测试已完成。最终 `npm test` 为 **68/68 通过**，`selftest` 的 `allPass=true`，9 个用例符合各自预期。此结论仅覆盖主机软件和模拟串口，不是实车验收。

执行了用户授权的主机保护与故障测试，没有打开系统串口、连接车辆、安装串口驱动/依赖、修改 `firmware/PATCHES.md` 或固件工程、编译、烧录，也没有升级/重启 AGH、提交或推送 Git。保留了原有未提交代码和仿真记录。

## 行为变更

| 路径 | 加固后的行为 |
|---|---|
| trial/set/rollback | 先尝试 Stop；未收到匹配命令确认就报“状态未知”，不继续写参数或启动 |
| trial | 参数须显式包含三个角度环参数，逐项等待现有 `OK,<参数名>`；缺失/拒绝回执不继续 Start |
| trial/start | Start 未获确认，不继续采集流程或持续心跳；清理仍尝试 Stop 和关串口 |
| 参数输入 | 后端打开端口前校验白名单、有限数值和范围；越界拒绝，不静默截断后宣称原值已设置 |
| 串口 I/O | open、write/drain、close 默认 2000ms 等待超时；处理同步异常、异步错误与意外断开。超时不证明底层驱动已经取消操作 |
| 计时 | 主机期限用 `performance.now()`；遥测时间用设备 tick 差值，支持 uint32 回绕。试验期限从发送 Start 时算起 |
| 运行期遥测 | 首样本迟到、断流、设备 tick 重复/倒退、大间隔、无效 T 帧或角度越限时结束采集，并尝试清理 |
| 数据完整性 | 检查最少样本数、首样本延迟、时间递增、最大间隔和覆盖率；不完整记录保留问题与原始样本 |
| 中断/心跳 | trial、参数下发和 Start 准备阶段中断后不继续危险动作；持续心跳串口故障唤醒 CLI 等待、清理并报错；Stop 幂等 |
| last-good | 默认值与旧平铺状态标为未验证；损坏/越界状态无效；回滚拒绝使用未验证默认值；失败不自动再下发回滚参数 |
| 输出/索引 | `hostStatus` 与 `deviceState` 分开；`decisionEligible` 在追加索引前生成，输出和索引一致；CLI 报错携带 `deviceState=unknown` |
| 参数提升 | 当前无设备状态/实际参数读回，因此串口记录不成为可用候选，不自动提升 last-good；sim/replay 也不提升实车参数 |

现有默认阈值：参数/命令 ACK 等待 500ms、首样本最多延迟 500ms、最大遥测间隔 250ms、覆盖率至少 80%、至少 20 个样本。trial 使用有效配置及其角度越限阈值；这些阈值仍需要现场核验。

## 当前固件的明确限制

已知固件说明只定义参数 `OK,<参数名>`，没有 Stop/Start 回执或实际参数/运行状态读回。因此 **当前固件的 trial/set/rollback 会在 Stop 确认门槛处拒绝继续**；单独 Start 未获确认也不会维持心跳。不要把这种拒绝当成串口连接成功或故障已被解决。

桩设备中的 `OK,Stop`、`OK,Start` 只是用于验证主机确认/缺确认分支的预期输入，未声称实车已支持，也未修改固件协议说明。命令收到回执和滑杆收到参数名回执，都不能证明电机物理状态或实际参数值；`deviceState` 始终保守为 `unknown`。正式确认协议、读回和上车条件等用户连接车辆后再讨论、测试。

Stop/清理允许尽力发送，因为其目的为降低风险；串口排空只能确认主机传输步骤完成，不能声称车端已停机。若串口断开或关闭超时，清理错误会记录/报出，不宣称已成功。

## 修改文件

- `bridge/backends/serial.js`：回执门槛、参数预检、单调期限、遥测检查、中断/心跳及 I/O 清理。
- `bridge/cli.js`：未知状态/错误输出、显式参数、回滚/提升限制和索引资格字段。
- `bridge/lib/store.js`：last-good 验证状态及临时状态目录支持。
- `bridge/lib/config.js`、`configs/bridge.example.json`：串口确认/遥测质量阈值。
- `test/serial-backend.test.js`、`test/store-last-good.test.js`、`test/cli-index.test.js`：桩故障、状态存储与 CLI 落盘回归。
- `README.md`：更新主机确认门槛、未知状态和当前固件阻断说明。

这份清单包含本轮继承的离线加固改动；同一工作区原有的仿真模型、控制器、campaign 等其它未提交改动不属于本报告的新增实现。

## 验证证据

| 验证 | 结果 |
|---|---|
| `npm test` | 68 tests、68 pass、0 fail/cancelled/skipped |
| 串口专项桩测试 | 34 tests 全部通过，均注入 `FakeSerialPort`，未加载真实串口 |
| `node bridge/cli.js selftest --json` | 退出码 0、`allPass=true`、9 个用例 |
| CLI 隔离测试 | sim 索引资格落盘一致；serial dry-run 不提升状态；无已验证状态的 rollback 在加载串口前拒绝 |
| 语法、`git diff --check` | 通过；Git 的 LF/CRLF 提示属于行尾配置提示 |

原始结果保存在 [npm-test.txt](../evidence/06_testcases/offline-serial-20261010/npm-test.txt) 与 [selftest.json](../evidence/06_testcases/offline-serial-20261010/selftest.json)。测试产生的临时 CSV/索引/last-good 使用临时目录，结束后清理；没有将它们混入历史 `runs/`。

桩故障覆盖：open/write/drain 失败、同步抛异常、四种 I/O 回调永久不返回、Stop/Start/参数回执缺失、写入挂起时 ACK 超时、准备阶段 SIGINT/SIGTERM、首样本超时、断流、tick 异常、角度越限、采集中断开、关闭失败、持续心跳失败，以及 last-good 缺失/旧格式/损坏/越界状态。

## 后续仍需现场验证

连接车辆后再确认实际固件、串口通道与驱动、Stop/Start 及参数回执语义、实际参数/运行状态读回、看门狗与物理急停效果、遥测时序/丢帧、可靠本车基线。主机时间期限受操作系统调度影响，不能代替固件实时保护。

本轮没有建立“可安全上车”的结论，也没有对 AGH 发起实车试验。运行代码的 sourceHash 已随本次修复变化；后续重新搜索须新建 campaign，旧证据保留原有身份，不追写成新版本结果。Git 推送仍由用户审核决定。
