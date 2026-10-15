# C验证工具输出记录

本文件转录本次工具实际返回的完整标准输出，非第二次运行，原调用exit_code=0。命令：

```
wsl.exe -d Ubuntu-24.04 --exec bash /mnt/d/Stranger_things/hacksong/autotune-public/firmware/stm32-hc04/tests/run.sh
```

```
AutoTune protocol and watchdog tests: PASS
live lease and legacy-busy PASS
live bounds, sequential queue/apply, no replay, preserved PID state, jump guard, wheel guard and uint32 wrap PASS
UART queue, wrap, port isolation and error tests: PASS
MPU6050 NACK, burst decode and invalid-vector tests: PASS
```

run.sh用gcc、-Wall/-Wextra/-Werror及ASan/UBSan。live组已包含新增300000ms期限、300001ms拒绝、运行中Arm拒绝和期限结束断输出断言。两条live PASS属于同一个测试程序；总计5条PASS输出，不冒充5个独立实车轮次。本次固件源码在该调用后未再修改。
