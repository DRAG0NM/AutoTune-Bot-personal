# 配置与排错

## Node与工作区

运行 `node --version` 确认版本至少24.10。Agnes 的非交互shell也必须能找到同一Node。WSL源码及依赖建议放在Linux文件系统；串口在Windows可见不代表WSL可以直接访问。

## 参数和配置

`node bridge/cli.js params --json` 显示有效配置、参数状态及来源。覆盖文件为 `configs/bridge.local.json`，默认不入库。`PID_PORT` 可覆盖端口；`AUTOTUNE_RUNS_DIR`、`AUTOTUNE_STATE_DIR` 可隔离运行产物。白名单外参数、非法数字及范围冲突会被拒绝。

## 结果解释

`allPass` 是测试断言结果；`converged` 是单次响应判据；`validationPassed` 是整批预定验证结果，三者不同。未收敛但J有限的点不能成为可行最优候选。没有可行点时报告该事实，保留数据。

回放时 gains 不改变曲线。CSV须包含ms、angle、target、out，数值有限且时间严格递增；读取时不插值。历史数据核验使用冻结评价器，当前源码改动不应追写到旧记录。

## 串口状态未知

先按[首次连接流程](vehicle-commissioning.md)用 `inspect` 检查版本、状态和全部参数。当前主机接受 AutoTune-HC04 1.0.0，默认9600、8N1；未知版本、缺失回执或读回、故障、控制权变化、参数不一致均会拒绝继续，不能通过忽略校验或改写deviceState绕过。即使主机读回正常，现场仍须确认车轮、接线和断电保护。

参数掉电后恢复源码初值；`Zero` 不校准传感器。fault=4 表示计时异常，需要复位并排查原因。另一串口的 Stop 会转移控制权，测试时只保留一个控制端。串级速度环导致 T.target 变化时，恒定目标 J 不适用，应保留原始数据并按实车评价口径分析。

## 证据核验失败

CSV散列失败时检查文件是否被编辑或换行转换。版本模块散列失败时检查是否改动了历史模块；恢复原发布文件后再核验。修改当前代码时创建新campaign，旧数据保持原身份。
