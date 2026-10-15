# 1.1.1 build and offline checks

2026-10-14, built locally with Keil ARM Compiler 5.06 update 5 build 528. Target 1: **0 errors, 0 warnings**. Code=31616, RO-data=3544, RW-data=80, ZI-data=6896 bytes. Build only; **not flashed**.

Artifact: `AutoTune-HC04-live111.hex`.

```
Version 1.1.1
HEX SHA256 FF8E313233BE77487CB1F7AB405A80A37E01C06C02CDB82A1D20A1516D7336E8
AXF SHA256 6CC0B65489CACA861EE3F260E89DA03FAF560F9DB72275153C4784662D0E3AFD
```

FromELF conversion matches Keil Project.hex exactly. Independent Intel HEX check: 2206 records, valid checksums/lengths/EOF, 35240 unique bytes within 0x08000000..0x0800FFFF; MSP=0x20001B40, Thumb reset vector=0x08000235. Programmed image contains version 1.1.1.

Changes to MCU behavior: AT_VERSION and nonrenewable AT_LIVE_MAX_MS (60000→300000). Existing gains, calibration −1.08, guard thresholds, heartbeat, control-step application and rejection behavior stay as compiled in the prior live implementation. C tests passed under ASan/UBSan: protocol/watchdogs, live lease/application/rejection, UART queue/isolation/errors, sensor/NACK/vector. New live checks exercise exactly 300000ms, rejecting 300001ms and in-run Arm, then stopping at expiry.

This does not prove minute-scale vehicle/Bluetooth reliability or AGNES model behavior. Flash/reboot/version readback and a new approved field session remain required. [Current workflow](../../docs/live-manual.md), [repair acceptance](../../docs/live-agent-hardening.md). Raw build log and independent checker are in private `internal/reviews/live-agent-hardening-20261014/`.
