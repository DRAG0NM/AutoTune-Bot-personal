# Vehicle Validation Evidence, 2026-10-13

This directory preserves the DSH field-test data and the associated working notes. The `data/` and `docs/` trees were copied from `DSH临时实车验证` without editing the source files. The source directory remains the original field log; this README is the reviewed interpretation for the project.

## Test sequence and scope

The host readback patch report in `.local-review/host-readback-20261013/REPORT.md` describes work done before the DSH field session. Its statement that the patching session did not access a real serial port is accurate for that session. The DSH files record later COM4 / HC-04 / 9600-baud field tests on firmware reported as `AutoTune-HC04 1.0.0`.

The field records cover read-only inspection, parameter write/readback and restoration, rejected malformed/out-of-range frames, the start upright gate, heartbeat loss, K1 stop, running-state write rejection, device tick/telemetry cadence, motor-direction observations, and several ground runs. The 106-test host regression suite is separate offline fake-device evidence; it is not vehicle evidence.

## Reviewed findings

- The raw JSON and JSONL files parse. The 14 CSV files have consistent row structure and strictly increasing time columns; the blank `hostRttMs` cells in `tick-samples.csv` are empty measurements, not malformed records. `data/index.jsonl` has 37 entries. Its references resolve within this package, including the result table and later correction notes.
- The field record reports `fault=1` after heartbeat loss with the vehicle held fixed (about 508 ms), and `fault=6` after K1. The earlier `fault=2` watchdog observation occurred while the vehicle was being held and is explained by the tilt guard triggering first. The K1 interval of 2531 ms includes operator reaction and probe polling; it is not a measurement of the key switch's intrinsic stop latency.
- The running write-rejection check E6 records two running status reads, `E,busy,AngleKp`, and an unchanged parameter readback. E2 is explicitly invalid because tilt had already stopped the controller before the write attempt.
- The correction note says only `B4-10s-run3.csv` was run with the operator's hands released. This operator-state clarification was made after the runs: the original CSV/JSONL does not carry an `operatorState` field or independent video evidence. Treat it as one post-hoc identified hands-free observation, not a repeatable performance result.
- The CSV contains 36 samples from tick 765820 through 769320, a 3500 ms recorded span. There are 19 consecutive samples at or within +/-1.3 degrees from tick 765820 through 767720; the next sample at tick 767820 is -1.33 degrees. The source correction's claim that the angle stayed within +/-1.3 degrees for about 2.7 seconds is inconsistent with its CSV and is not repeated here. The CSV continues past the cited 3-second hands-free interval and ends at -6.69 degrees; it does not contain an explicit stop cause.
- The other ground-run CSVs are classified as hand-held by the post-session correction. They can inform controller behavior under those conditions, but they do not establish autonomous balance. The correction identifies speed-loop target saturation and angle-loop integral accumulation as observed behaviors; those claims remain specific to the recorded runs and settings.
- The result table names the flashed image `AutoTune-HC04-no-whoami-gate.hex` but leaves its SHA-256 and flash time blank. In the project snapshot, `AutoTune-HC04-9600.hex` hashes to `0A44786ED9FA9B4D378577A04BBBD1A2638FDB4070248D26484815F4329D661D`, while `AutoTune-HC04-no-whoami-gate.hex` hashes to `CAE5B31ACE788A46E1053FF81B0C26B5E3A299CD7388BA43CDCF53E2EE153461`. These local file hashes do not establish which exact bytes were flashed. The source-code directory and reported firmware version alone do not establish the exact flashed binary.
- Static attitude values were reported from the OLED by the operator, not captured in serial data. Battery voltage, board marking, and the flashed image hash are absent. Firmware-reported `running` and PWM values are not independent measurements of physical wheel state.

## Evidence files

- `data/index.jsonl` is the event index for the session.
- `data/01-*` through `data/11-*` preserve readback, protocol, timing, field-run, and data-correction evidence.
- `docs/` preserves the contemporaneous procedure, results, findings, and correction notes. Some tables describe earlier checkpoints and are superseded by the later entries in `data/index.jsonl` and the reviewed interpretation above.

The raw files in `data/` are preserved verbatim. The copied working documents in `docs/` retain their content; three relative links in `01-发现与缺陷.md` were adjusted to resolve within this evidence package. The source documents remain unchanged. The package includes the local serial-port label and historical notes; before making this repository public, review/redact local paths and machine-identifying details without changing this evidence copy in place.
