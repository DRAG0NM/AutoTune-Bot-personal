# STM32 firmware

The project firmware is in [`stm32-hc04`](stm32-hc04/README.md). It targets the STM32F103C8 project supplied with the car and uses USART2 for HC-04 Bluetooth SPP. USART1 remains available as a wired serial connection. Both ports use the same framed command protocol.

The firmware source and HEX are present in the working project. It has been built with the matching Keil ARM Compiler 5.06 update 5 toolchain. It has not been flashed to the car or validated on hardware.

The source is based on the course project in the local materials. Check the included source attribution and the terms supplied with those materials before redistributing that source.
