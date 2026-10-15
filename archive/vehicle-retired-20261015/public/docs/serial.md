# 串口执行与设备协议

硬件后端通过串口连接 STM32。蓝牙 SPP 使用 HC-04 的虚拟 COM 口及 USART2；有线备份使用 USART1。当前固件和 HC-04 默认均为 9600、8N1。串口依赖按需安装：`npm install --no-save serialport`。COM5 是配置示例，使用时替换为实际端口；WSL 需要单独配置 USB/串口访问。

## 当前状态

主机执行层以桩设备覆盖传输异常、回执、状态和参数读回。当前接受 `V,AutoTune-HC04,1.0.0`，解析 `S` 状态和 `P` 参数帧；版本未知、读回缺失、故障、控制权变化或参数不一致时拒绝继续。2026-10-13 的后续现场记录覆盖了真实 HC-04 链路、读回/写参、错误帧、启动门槛、看门狗、K1 和运行中拒写；见[实车证据审核](../evidence/07_vehicle/20261013/README.md)。这些记录不构成完整的实车调参验收：仅有一次测试后识别为松手的约 3 秒运行，且现场 HEX 散列缺失，无法确认与仓库构建件相同。

`deviceState=unknown` 与主机执行状态分开。write/drain 完成不能证明电机停机；ACK只能证明协议动作被确认，不能代替物理状态读回。

## 主机流程

```text
参数预检 → 打开串口 → Stop确认 → 版本与停止状态 → 基线参数读回
        → 参数逐项写入及读回 → 三个增益与状态复核
        → Start确认 → 心跳与运行状态读回 → 有限遥测
        → Stop确认与停止状态读回 → 关闭串口
```

缺确认、I/O异常、遥测异常或中断时停止后续动作并尝试清理。不会自动下发回滚参数。未验证默认值、旧状态或损坏状态不可作为回滚目标。

`inspect` 只查询版本、状态和全部十项参数，不写参数、不抢控制权、不启动电机。`start` 先 Stop 建立控制权并读回，再启动并维持心跳。`set` 写入后校验实际参数，正常收尾不启动。`stop` 是独立急停路径，连续发送5帧、不等待身份或回执。

查询结果记录在 `firmwareReadback`，按操作阶段保存 version、baselineParameters、parameters、initialStatus、beforeStart、startStatus、finalStatus。`inspect` 使用顶层 version/status/parameters。运行状态及命令零输出由固件报告，不代表车轮实际停止，`deviceState` 保留 unknown；不得据此自动写入 verified last-good。协议没有请求序号，不能严格关联迟到响应，当前按单请求串行查询和同一会话内的 tick/owner 检查执行。

建立停止状态后，准备阶段收到的异步状态也检查故障、控制权及零输出；异常会阻止下一次写参或启动。运行期间收到停止、故障、控制权变化或 tick 倒退会结束主机操作。收尾仍尝试 Stop 并读回停止状态，串口或解析错误不会被当作成功；即使收尾 Stop 清除车端故障，之前的错误记录也保留。

| 检查 | 默认设置 |
|---|---|
| 打开、写入/排空、关闭 | 每项等待上限2000ms |
| 命令/参数ACK | 500ms |
| Start后首条遥测 | 最多500ms |
| 最大遥测间隔 | 250ms |
| 最低覆盖率 | 80% |
| 最少样本 | 20 |
| 心跳周期 | 100ms；仅Start获确认后维持 |

试验主机期限使用单调时钟；遥测时间使用设备tick差值，支持uint32回绕。重复tick、倒退、断流、字段无效或角度越限结束采集。主机期限受操作系统调度影响，设备侧保护仍须由固件执行。

## 命令示例

以下命令会访问实际设备，仅在现场验收条件满足后运行：

```bash
node bridge/cli.js ports
node bridge/cli.js inspect --port COM5 --baud 9600 --json
node bridge/cli.js trial --backend serial --port COM5 --gains "AngleKp=<本车已验证值>,AngleKi=<本车已验证值>,AngleKd=<本车已验证值>" --json
node bridge/cli.js stop --port COM5
```

固件协议与构建说明见[firmware/README.md](../firmware/README.md)。串口参数、启动姿态门槛和现场首测步骤见[firmware/stm32-hc04/README.md](../firmware/stm32-hc04/README.md)。

首次上车按[连接与验收流程](vehicle-commissioning.md)执行。10Hz 遥测的1s短测通常不足20样本；串级速度环使角度目标变化时，现有恒定目标 J 不适用，保留原始数据并单独分析。
