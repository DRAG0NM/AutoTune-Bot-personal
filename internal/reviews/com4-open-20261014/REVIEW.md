# COM4 连接门修复

现场失败会话 `autotune-public/runs/live/live-20261014-1/` 保持原记录。worker在串口打开阶段失败，没有发起Start；错误为打开串口超时，原live连接把800ms写入/排空预算同时用于打开串口。此前DSH探针打开预算为4000ms。

Windows枚举COM4对应HC-04设备地址，COM5是另一条蓝牙串行映射；没有发现残留live worker或控制锁。枚举状态本身不证明已连接。

只读检查：

- `read-only.json`：COM4连接含驱动加载耗时941ms，查询Version/Status成功，然后关闭。实际TX只有两条read。
- `default-check.json`：驱动加载26ms单列，随后打开1276ms；使用修后默认4000ms打开、800ms操作、500ms ACK。固件1.1.0，running=false、fault=0、ready=true，两路PWM0；查询后关闭。

据此将openLiveTransport新增独立openTimeoutMs，默认4000；其他通信预算和300ms无帧保护未延长，MCU lease和候选边界未改。测试先观察到慢连接被操作预算误中止，再验证慢连接可打开而慢drain仍被短时限中止。源码和agent约束变化使旧live plan/批准失效，须新建会话和本轮确认，不自动重试Start。

补充agent.md：连接故障时应主动读日志和端口映射；硬件任务内可做只读版本/状态诊断，不发Start/Stop/写参、不抢其他worker。私人同期副本同步。原始测试日志在 `npm-test.txt`。

最终完整Node回归127/127、fail0、exit0；包括慢打开与短写入预算分离的新反例测试。无真实设备的自动化检查与上述实际只读诊断分开计数。

本次两次只读连接没有电机启动或写参，没有修订失败会话的plan/nonce/原始数据，没有修改固件或重烧。这证明本次连接及状态查询可用，不证明运行中蓝牙丢帧、车辆稳定性或AGNES闭环效果已通过。
