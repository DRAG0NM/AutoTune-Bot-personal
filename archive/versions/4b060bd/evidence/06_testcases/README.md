# 06_testcases —— 测试样例（正常 / 边界 / 失败）

**对应提交项**：官方必填 →「测试样例（正常、边界、失败三类）」

## 一键生成

```bash
node bridge/cli.js selftest --out evidence/06_testcases/selftest.json
```

## 三类样例清单

| 类别 | 用例 | 期望 | 说明 |
|---|---|---|---|
| 正常 | `normal-tuned`（Kp=4, Ki=0, Kd=8） | 收敛 | 整定后参数 |
| 正常 | `normal-conservative`（Kd=16） | 收敛 | 偏保守解 |
| 边界 | `boundary-high-kd`（Kd=20，贴限幅） | 不摔倒 | 参数边界行为 |
| 边界 | `boundary-zero-ki`（Ki=0） | 不摔倒 | 无积分工况 |
| 失败 | `fail-no-control`（Kp=Ki=Kd=0） | **摔倒被识别** | 硬失败路径 |
| 失败 | `fail-underdamped`（Kp=12, Kd=0） | 持续振荡被识别 | 欠阻尼 |
| 失败 | `fail-windup`（出厂默认值） | 低频摆动判为不收敛 | **积分饱和——本项目最有价值的失败案例** |

## 还应补充（真车）

- 真车失败案例的串口原始数据（`runs/` 里的失败 run）与当时的现象描述；
- **回滚验证**：故意下发一组会失败的数据，确认 `rollback` 把参数恢复到 last-known-good
  （截图或终端输出逐条留存）。
