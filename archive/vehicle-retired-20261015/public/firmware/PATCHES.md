# Firmware interface

The implementation is in [`stm32-hc04`](stm32-hc04/README.md). This file is retained as the short interface reference for the host bridge.

| Direction | Frame | Response |
|---|---|---|
| Host to device | `[cmd,Stop,1]` | `OK,Stop` |
| Host to device | `[slider,AngleKp,4]` | `OK,AngleKp` |
| Host to device | `[cmd,Start,1]` | `OK,Start` |
| Host to device | `[hb,<host-ms>]` | No response; host time is ignored |
| Host to device | `[cmd,Zero,1]` | `OK,Zero` |
| Host to device | `[read,Version]` | `V,AutoTune-HC04,1.0.0` |
| Host to device | `[read,Status]` | `S,<tick>,<running>,<owner>,<fault>,<leftPWM>,<rightPWM>,<ready>` |
| Host to device | `[read,AngleKp]` | `P,AngleKp,<value>` |
| Device to host | Periodic sample | `T,<tick>,<angle>,<target>,<out>,<spdL>,<spdR>,<errInt>` |
| Device to host | Rejected request | `E,<reason>,<name>` |

Commands use the existing square-bracket framing and have no line ending. Responses end in LF. Parameter writes are accepted only while stopped, only by the port that most recently claimed control with Stop, and only when finite and within the host limits. Stop is accepted from either port and transfers ownership. The first heartbeat timeout is measured from Start, so failure to send even the first heartbeat stops the controller.

The host consumes exact `OK`/`E` acknowledgements, telemetry and `V`/`P`/`S` readback. It verifies version 1.0.0, the stopped/running state reported by firmware, ownership, faults and parameter values. Missing or inconsistent responses stop continuation. These responses do not measure physical motor state. Details and bench checks are in [`stm32-hc04/README.md`](stm32-hc04/README.md) and [`vehicle commissioning`](../docs/vehicle-commissioning.md).
