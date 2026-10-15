# Build report

- Target: STM32F103C8, Keil uVision 5.24.2.0
- Compiler: ARM Compiler 5.06 update 5 build 528
- Build: passed, 0 errors and 0 warnings
- Program image: 29,056 bytes code, 3,544 bytes read-only data, 80 bytes initialized data, 6,872 bytes zero-initialized data
- Intel HEX: 32,680 data bytes across 2,046 records; all records passed checksum validation
- SHA-256: `0A44786ED9FA9B4D378577A04BBBD1A2638FDB4070248D26484815F4329D661D`
- Firmware host stub: parser, range rejection, ownership, upright-start gate, timer wrap, and heartbeat watchdog tests passed with GCC `-Wall -Wextra -Werror`
- Project regression suite: 68 passed, 0 failed

The HEX was produced by a build-only Keil invocation. No programmer, debugger, serial port, or vehicle was connected. Compilation and stub tests do not establish sensor calibration, motor direction, Bluetooth pairing, or balance stability.
