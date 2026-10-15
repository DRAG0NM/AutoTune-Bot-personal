# 1.1.0 live firmware build

2026-10-14. Built locally with Keil ARM Compiler 5.06 update 5 build 528. Target 1: **0 errors / 0 warnings**. Code=31620, RO-data=3548, RW-data=80, ZI-data=6896 bytes. No download/debug operation was performed.

Artifact: `AutoTune-HC04-live1.hex` (copied from the successful `Objects/Project.hex`).

```text
SHA256 56B31655440E31301874ADA8569DC6E06213D9D414EBC58F9348730C566754B8
Version 1.1.0
```

Independent Intel HEX check: all 2206 records have valid lengths/checksums, EOF present, 35248 unique programmed bytes within 0x08000000..0x0800FFFF; MSP=0x20001B40 and Thumb reset vector=0x08000235. Host C tests pass with address/undefined-behavior sanitizers. MCU calibration remains -1.08.

The new live protocol arms a bounded lease separately; ordinary sliders remain stopped-only. Updates are applied at the angle-control step and identified by sequence/tick. A known candidate rejection preserves prior control and disables further changes in that session; unconfirmed application results cause host shutdown. Device lease/online guard faults are 7/8.

This is a build and offline-check result, **not** a physical stability, Bluetooth or safety certification. Operator flashing/reboot and controlled dynamic verification remain pending. See [acceptance](../../docs/live-tuning-acceptance.md) and [operator workflow](../../docs/live-manual.md).
