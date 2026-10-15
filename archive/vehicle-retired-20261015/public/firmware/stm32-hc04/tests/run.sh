#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
test_dir=$(mktemp -d)
trap 'rm -rf -- "$test_dir"' EXIT
cc=${CC:-gcc}
flags=(-std=c99 -O2 -Wall -Wextra -Werror -fsanitize=address,undefined)
"$cc" "${flags[@]}" -I User tests/test_autotune.c User/AutoTune.c User/PID.c -o "$test_dir/protocol"
"$test_dir/protocol"
"$cc" "${flags[@]}" -I User tests/test_live.c User/AutoTune.c User/PID.c -o "$test_dir/live"
"$test_dir/live"
"$cc" "${flags[@]}" -I tests/stubs -I User -I Hardware tests/test_uart.c Hardware/UartLink.c -o "$test_dir/uart"
"$test_dir/uart"
"$cc" "${flags[@]}" -I tests/stubs -I Hardware tests/test_sensor.c Hardware/MPU6050.c -o "$test_dir/sensor"
"$test_dir/sensor"
