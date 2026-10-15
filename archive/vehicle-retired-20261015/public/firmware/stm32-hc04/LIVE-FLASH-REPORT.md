# 1.1.0 live 固件烧录记录

2026-10-14 21:44（Asia/Shanghai），按操作者明确要求，通过本机 Keil µVision / ST-LINK 完成下载。

- 项目目标：STM32F103C8，使用项目已配置的 ST-LINK 调试驱动和 Flash 算法；本次未单独读取芯片型号寄存器。
- 固件：`AutoTune-HC04-live1.hex`，SHA-256 `56B31655440E31301874ADA8569DC6E06213D9D414EBC58F9348730C566754B8`。
- 实际下载文件：`Objects/Project.axf`。下载前用 `fromelf --i32combined` 转出 HEX，其 SHA-256 与上述验收固件完全一致。
- Keil 下载进程退出码：`0`。输出依次为 `Erase Done`、`Programming Done`、`Verify OK`，完成时间 `21:44:18`。校验为 Keil 下载器的 Flash 校验，本次没有另行导出 Flash 回读文件。
- 沿用原有下载配置，没有修改项目设置、选项字节或读保护，没有调用串口控制、AGNES 或电机 Start。

当前下载设置未开启自动复位运行。本次没有确认重启后的运行状态；操作者需重启小车进入新固件待机。源码初始化 `running=0`，启动电机仍须走新流程的单次人工确认。

烧录成功不代表新固件动态验收通过。下一步按 [现场手册](../../docs/live-manual.md)执行受限首轮；首轮不通过时不得进入第二次连续调参。此前离线验收记录保留原状态，本记录补充后续烧录事件。

下载方式依据 [Keil 官方命令行下载文档](https://www.keil.com/support/man/docs/uv4cl/uv4cl_cl_programflash.htm)。原始日志与下载前配置备份保存在私人项目 `internal/reviews/live-flash-20261014/`。
