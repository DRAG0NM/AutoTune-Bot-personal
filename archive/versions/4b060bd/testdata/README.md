# testdata/ —— 数据集

## 文件说明

| 文件 | 来源 | 说明 |
|---|---|---|
| `sample_step_response.csv` | **合成数据**（由 `tools/make_sample_csv.js` 用 `bridge/backends/sim.js` 生成） | 仅用于让评委在没有硬件时验证 replay 通道可用 |

> ⚠️ **重要**：`sample_step_response.csv` **不是真实实验数据**，不得作为实验结论提交。
> 真实数据由 `node bridge/cli.js trial --backend serial --port COMx` 采集后写入 `runs/`。

## CSV 格式（与固件遥测一一对应）

```
ms,angle,target,out,spdL,spdR,errInt
0,3.000,0,15.22,9.1,9.1,0.00
50,2.987,0,14.80,8.9,8.9,-0.15
...
```

| 列 | 含义 | 来源（固件变量） |
|---|---|---|
| `ms` | 设备侧时间戳 | `HostMs` |
| `angle` | 互补滤波后的俯仰角（度） | `Angle` |
| `target` | 角度环目标值（度） | `AnglePID.Target` |
| `out` | 实际作用到电机的 PWM | `-AnglePID.Out` |
| `spdL` / `spdR` | 左右轮速（编码器） | `LeftSpeed` / `RightSpeed` |
| `errInt` | 角度环误差积分（用于诊断积分饱和） | `AnglePID.ErrorInt` |

## 采集建议

1. 每次实验一个文件，`runs/` 下自动命名 `run_<ISO时间戳>_<tag>.csv`；
2. 同一工况至少重复 2 次（评估重复性）；
3. 记录环境信息（电池电压、地面、是否架空）到实验日志——这些是"误差与结果边界"的证据。

## 重采样约定

`replay` 后端会把任意采样率的数据重采样到 **50 ms 网格**（线性插值），
保证不同来源的数据用同一套指标口径可比。见 `bridge/backends/replay.js`。
