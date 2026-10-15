# 1.1.1 ST-LINK烧录记录

2026-10-15 07:34:30（Asia/Shanghai），操作者明确要求ST连接后执行烧录，使用现有Keil项目/ST-LINK配置完成下载。

- 目标固件：AutoTune-HC04-live111.hex，Version 1.1.1。
- HEX SHA256：FF8E313233BE77487CB1F7AB405A80A37E01C06C02CDB82A1D20A1516D7336E8。
- 实际下载Objects/Project.axf，SHA256：6CC0B65489CACA861EE3F260E89DA03FAF560F9DB72275153C4784662D0E3AFD。
- 下载前重新用FromELF转换AXF，所得HEX与指定固件散列完全一致。
- Keil退出码0，原始输出：`Erase Done.Programming Done.Verify OK.Flash Load finished at 07:34:30`。
- 下载后项目uvprojx/uvoptx散列与下载前备份一致，没有修改下载/自动运行设置。没有调用串口Start或电机控制工具；未主动复位运行、未进行实车测试。

校验是Keil下载器Flash校验，未另行读取完整Flash镜像。尚未读取重启后的Version或运行状态；操作者重启后由新会话核对版本1.1.1，按现场流程分别确认启动。烧录成功不等于分钟级稳定或AGNES实际调参已验证。

私人原始日志、下载前配置和AXF转换件：autotune-personal/internal/reviews/live111-flash-20261015/。此前1.1.0烧录记录保持历史原样。
