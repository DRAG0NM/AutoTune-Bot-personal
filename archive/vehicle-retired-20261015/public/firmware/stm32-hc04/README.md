# STM32F103C8 firmware with HC-04 serial tuning

Current source is **1.1.1**: the nonrenewable live lease now supports up to 300000ms. See [workflow](../../docs/live-manual.md), [current build](LIVE111-BUILD-REPORT.md) and [field-driven fixes](../../docs/live-agent-hardening.md). Current artifact `AutoTune-HC04-live111.hex` has not been flashed by this task. The prior 1.1.0 artifact/build/flash records remain historical. Legacy sliders still reject running writes; live ACK and actual applied tick remain distinct. Known rejection preserves the prior controller; unknown results stop. AngleCalibration remains **-1.08**; the older +0.5 description below is historical.

This Keil project is based on the local course project `09-遥控器控制平衡车+数据回传`. The original source folder was not modified. `upstream-sha256.json` records hashes of the copied C, header, startup assembly, and project files before the local changes.

## Build

Open `Project.uvprojx` with Keil uVision 5 and build `Target 1`, or run:

```powershell
& 'D:\Keil5\UV4\UV4.exe' -b '.\Project.uvprojx' -o '.\build.log'
```

The project uses ARM Compiler 5.06 update 5 build 528 and the STM32F1 device pack. Current build output is `Objects\Project.hex`; named current artifact is `AutoTune-HC04-live111.hex`. Building does not download/debug. Older named HEX files are historical and must not substitute for the current live artifact.

Build and HEX validation details are recorded in [`BUILD-REPORT.md`](BUILD-REPORT.md).

## Serial links

- HC-04 Bluetooth SPP: STM32 USART2, PA2 TX and PA3 RX, 9600 baud, 8 data bits, no parity, 1 stop bit.
- Wired backup: STM32 USART1, PA9 TX and PA10 RX, same serial settings.
- Connect the module's UART TX to the MCU RX, UART RX to MCU TX, and share ground. Check the HC-04 carrier board's supply and UART logic-level requirements against its own markings/manual before wiring.
- Pair the Windows Bluetooth device and select its outgoing SPP COM port in the serial tool. Disable text line endings when sending commands. The square brackets are part of every command.
- The firmware does not issue HC-04 AT commands or change the module baud rate. If the module is not at 9600, configure it separately while disconnected from Bluetooth according to its manual, then reconnect and verify.
- This build accepts the text protocol below. It does not include NRF24L01 joystick control or the course phone app's joystick UI; use a terminal or host application that sends these frames.

The two serial ports share one control owner. A Stop command from either port stops output and assigns control to that port. A second port may always issue Stop; the active port's heartbeat then no longer renews, so the watchdog also stops the controller. Parameters are writable only while stopped and by the current owner.

## Commands

Send one ASCII frame with no CR/LF suffix:

```text
[read,Version]
[read,Status]
[read,AngleKp]
[cmd,Stop,1]
[slider,AngleKp,4]
[slider,AngleKi,0]
[slider,AngleKd,8]
[cmd,Start,1]
[hb,123456789]
[cmd,Stop,1]
```

Successful control and slider commands return an exact `OK,<name>` line. Invalid frames return `E,<reason>,<name>`. The heartbeat value is ignored; the MCU uses its own 1 ms timer. The controller stops after 500 ms without a heartbeat, including when no heartbeat ever arrives after Start.

Telemetry is sent at 10 Hz while a serial owner is selected:

```text
T,<tick_ms>,<angle>,<target>,<output>,<left_speed>,<right_speed>,<angle_integral>
```

`[read,Status]` returns `S,tick,running,owner,fault,leftPWM,rightPWM,ready`. `[read,<parameter>]` returns `P,<parameter>,<value>`. The host bridge consumes telemetry, acknowledgements and version/status/parameter readback. Its read-only `inspect` command can check the first connection. Firmware-reported state does not measure physical motor state. Follow the [commissioning workflow](../../docs/vehicle-commissioning.md).

On the course V2.0 board, J3 provides 3.3V at pin 2, GND at pin 3, RXD at pin 4 and TXD at pin 5. Check the actual board orientation and module carrier; the HC-04 bare module uses 3.0–3.6V power and 3.3V UART levels. Use the Windows outgoing SPP COM port, not a BLE GATT service.

The supported parameter limits match `bridge/lib/protocol.js`: Angle Kp/Kd 0-20, Angle Ki 0-5, Speed Kp/Kd 0-20, Speed Ki 0-5, Turn Kp/Kd 0-20, Turn Ki 0-10, Offset 0-30. Values are rejected when malformed or outside those ranges; they are not silently clamped.

## Start and stop behavior

- Outputs are initialized to zero and the controller does not start automatically.
- Start is accepted only after the MPU6050 is detected, at least 20 consecutive 10 ms angle samples fall within +/-10 degrees, and the last sensor sample is fresh.
- The attitude loop runs at 100 Hz and the speed/turn loops at 20 Hz, matching the source project cadence.
- Tilt beyond +/-50 degrees, stale sensor data, a timer overrun, or heartbeat loss stops the motors. A timing fault requires reset. Other stop faults can be cleared with Stop before a later Start.
- K1 is a stop-only action. The course NRF24L01 joystick start path is not enabled in this tuning build, so it cannot bypass the serial start checks.

The source course calibration values remain `GY -= 16` and angle offset `+0.5`. They have not been measured for this vehicle. Review and validate them before any powered test. Simulated gains are not assumed to be safe vehicle gains.

Boot defaults are angle PID 5/0.1/5, speed PID 2/0.05/0, turn PID 4/3/0 and Offset=3. Parameters are RAM-only and reset on reboot. Zero resets controller state; it does not calibrate the IMU. The speed loop changes the angle target, so the host's constant-target J cannot score a run with changing T.target. Preserve the samples and use a separately validated hardware evaluation method.

## Bench checks before a free run

The firmware has passed host-side parser/watchdog stub tests and Keil compilation. Later DSH field records report protocol and protection tests on a vehicle identifying as `AutoTune-HC04 1.0.0`, plus one short hands-free run followed by loss of balance. The flashed image hash was not recorded, so those observations cannot be tied to the HEX artifact in this directory. See the [reviewed field evidence](../../evidence/07_vehicle/20261013/README.md). Before running the motors freely:

1. Verify the board and MCU marking, power source, motor driver, battery condition, and HC-04 wiring.
2. Keep the wheels clear of the ground and have a reachable battery disconnect.
3. Pair HC-04, open its outgoing COM port at 9600 8N1, and read Version and Status.
4. Send Stop, change one parameter, and confirm the exact acknowledgement plus parameter readback.
5. Confirm Start is rejected before the upright-sample condition; then test Start with continuous 100 ms heartbeats and confirm loss of heartbeat stops output.
6. Check telemetry timing and sensor sign while restrained before a short, supervised balance test.

No real-device stability, motor response, or Bluetooth range claim is made by the compile and stub tests.
