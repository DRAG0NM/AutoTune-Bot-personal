# 1.1.0 下载核验

2026-10-14 21:44:18（Asia/Shanghai）。操作者授权：`st串口已连接，帮我烧录吧`。

Windows 枚举到 `STM32 STLink`，`USB\VID_0483&PID_3748\6&2999A751&0&1`，状态 OK。实际使用 SWD 下载驱动，不是 COM 串口。项目指定 STM32F103C8；没有另行查询目标芯片 ID，不将项目配置等同于独立型号识别。

执行命令：

```text
D:/Keil5/UV4/UV4.exe -f D:/Stranger_things/hacksong/autotune-public/firmware/stm32-hc04/Project.uvprojx -o D:/Stranger_things/hacksong/autotune-personal/internal/reviews/live-flash-20261014/flash-keil.log -j0
```

进程退出码 0；[原始日志](flash-keil.log)显示 `Erase Done.Programming Done.Verify OK.Flash Load finished at 21:44:18`。使用现有目标算法，未修改选项字节、读保护或项目设置。

下载 `Objects/Project.axf` SHA-256：`D66D74058F4666C942011D106FF9F74A22E4B1EB0139CEC218847BC93C1A5319`。下载前 `fromelf --i32combined` 生成 [axf-check.hex](axf-check.hex)，与 `AutoTune-HC04-live1.hex` 及 `Objects/Project.hex` 的 SHA-256 均为：

```text
56B31655440E31301874ADA8569DC6E06213D9D414EBC58F9348730C566754B8
```

`Project.uvoptx` 下载前后 SHA-256 均为 `54E7AA62F607D0A4BA7E9EE4561B16BF0860D0CF048E5130CD178AD1A67379E4`。备份为 `Project.uvoptx.before` 与 `Project.uvprojx.before`。

未调用 COM、Start、AGNES 推理或实车测试。下载配置未开启自动复位运行，没有证据确认重启后状态；请操作者重启小车进入待机。没有另行导出 Flash 回读文件，成功依据是下载器 Verify OK。离线验收及历史固件记录未覆盖。
