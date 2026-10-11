# state/ —— last-known-good 参数

`last_good.json` 保存**已知可用**的 PID 参数，是失败时自动回滚的目标。

## 关键安全语义（不要改）

> **只有真车（`--backend serial`）验证收敛的实验才会提升为 last-known-good。**

原因：仿真里"跑得好"不等于真车安全。若把仿真参数当成真车的回滚目标，
一旦真车发散，`rollback` 会把你送回一组**从未在硬件上验证过**的参数——
这比不回滚更危险。桥接层在 `bridge/cli.js` 里用 `hardwareVerified` 强制了这条规则。

## 文件内容示例

```json
{
  "AngleKp": 5,
  "AngleKi": 0.1,
  "AngleKd": 5
}
```

初始值 = 固件出厂默认值（`bridge/lib/protocol.js` 的 `FIRMWARE_DEFAULTS`）。
文件不存在时自动回落到默认值。

## 手工操作

```bash
node bridge/cli.js params     # 查看当前 last-known-good
node bridge/cli.js rollback   # 把 last-known-good 下发给真车
```

> ⚠️ 若你在真车上通过其他方式（比如遥控器滑杆）确认了一组更好的参数，
> 可以手工写入本文件——但请把这次"人工验证"的日期、现象、串口数据记到
> `evidence/05_validation/baseline_manual.md` 里。
