# v2 修订变更清单（供复核）

> 触发：2026-10-09 的独立代码审查（Codex）给出 5/10 评估，指出五类问题。
> 本清单列出**每一处改动**，便于逐条复核。设计理由见 [design_decisions.md](design_decisions.md) 的 DD-10 ~ DD-15。
> 复核重点：**先看第 1 节（安全关键），再看第 4 节（仍未完成项）**。

---

## 1. 安全关键修复（⚠️ 复核优先级最高）

### 1.1 `firmware/PATCHES.md` —— 重写遥测时钟、看门狗、急停、参数门控

| 项 | v1（错） | v2（改） |
|---|---|---|
| 心跳时间基准 | 上位机 `Date.now()` epoch 与设备计数器 `NowMs()` 相减 | **设备侧唯一时钟 `TickMs`**（1 ms 中断自增），上位机时间戳直接丢弃 |
| 超时判据 | `NowMs() - HostMs > 500` —— 两数不同基准，按 2³² 取模后**恒大于 500** | `(uint32_t)(TickMs - LastHbTick) > 500` —— 差值形式，天然处理回绕 |
| 超时动作 | `Motor_SetPWM(1,0)` —— 10 ms 后 PID 又写回去，**实际无效** | `RunFlag = 0` —— 中断走停止分支，唯一能真正停住的地方 |
| 急停命令 | 同上，只清 PWM 一次 | `[cmd,Stop,1]` → `RunFlag = 0; HbSeen = 0;` |
| 启动命令 | 无 | **新增** `[cmd,Start,1]` → 先 `RunFlag=0` → `PID_Init` 三环 → `RunFlag=1` |
| 参数写入 | 任何时刻都接受 | **仅在 `RunFlag==0` 时接受**；运行中返回 `E,busy,<name>` |
| 遥测时间戳 | `HostMs`（上位机时间，且只在收心跳时更新） | `TickMs`（设备侧，连续递增） |

**v1 的实际后果**：收到第一次心跳就看门狗误判超时 → 之后每 100 ms 清零一次 PWM → 车根本立不起来。
这不是"不可靠"，是"必然失效"。

回归测试清单从 8 条扩到 12 条，其中 **7/8/9 三条是 v2 专属验收项**（v1 设计在这三条上必挂）。

### 1.2 `bridge/lib/protocol.js` —— `parseGainList` 加白名单

- v1：`{...FIRMWARE_DEFAULTS, ...base}` → 每次 trial 连带下发 **10 个参数**（含 Speed/Turn/Offset）
- v2：只允许 `TUNABLE`（角度环三个），超出白名单**直接抛错**

验证：
```bash
node bridge/cli.js trial --backend sim --gains "AngleKp=6,SpeedKp=9"
# 期望：报错退出，提示只允许 AngleKp / AngleKi / AngleKd
```

### 1.3 `bridge/backends/serial.js` —— 重排实验时序 + 修计时

- v1：开串口 → 写参数 → **此刻开始计时** → 采集
- v2：开串口 → `[cmd,Stop,1]` → 写参数 → `[cmd,Start,1]` → **此刻开始计时** → 采集 → `[cmd,Stop,1]`

同时：
- 写参数前先停机（避免运行中参数跳变掀翻车）
- `settleMs`（默认 250 ms）替代原来的 120 ms 硬编码
- 遥测 `ms` 归一到本段采集的 0 点
- 固件的 `E,...` / `OK,...` 回帧输出到 stderr 留痕（便于排查"参数到底写进去没有"）
- `sendParams` 也改为**先停机**，且写完不自动启动
- **新增** `startBalance()` 对应 `[cmd,Start,1]`
- `emergencyStop` 连发 5 帧（防丢包）

---

## 2. 口径统一（评审复算可信度）

### 2.1 `bridge/lib/config.js` —— **新增**

配置此前是"装饰品"：`configs/bridge.example.json` 写得很全，但没有一处代码读它。
现在加载顺序为 `内置默认值 → bridge.example.json → bridge.local.json`，以 `_` 开头的键视为注释。

**并强制一致性校验**：配置里的 `safety.paramLimits` 与代码里的 `PARAM_LIMITS` 必须逐值相同，
不一致**直接启动报错**（宁可失败，也不要两个事实源）。

### 2.2 `bridge/lib/metrics.js` —— 代价函数可配置 + 自我描述

- 权重抽成 `COST_WEIGHTS`，归一化常数抽成 `COST_NORM`（均可被配置覆盖）
- 返回值新增 `jWeights` / `jNorm` / `tol` —— **每次 trial 都带上"这一轮用的哪套口径"**，外部可复算

### 2.3 `.agh/skills/pid-tuning/SKILL.md` —— 与代码对齐

- 代价函数写成**与 `metrics.js` 逐项一致的完整形式**（含归一化与截断），不再是简化版
- 明确"复算要取返回值里的 `jWeights` / `jNorm`，不要凭记忆"
- **显式标注步长来自仿真、未在真车校准**
- 补充 v2 的时序说明与"前 3 轮必须架空"的安全要求

---

## 3. 其它

| 文件 | 改动 |
|---|---|
| `bridge/cli.js` | 新增 `start` 命令；`set`/`rollback` 输出提示"已自动停机"；trial 走配置；selftest 也走配置；usage 增加 v2 安全约定 |
| `configs/bridge.example.json` | `paramLimits` 补齐全部 10 个参数（原来只有 3 个，会触发一致性校验失败）；标注哪些字段真正生效 |
| `docs/design_decisions.md` | 新增 DD-10 ~ DD-15，并记录开发期 AI 工具使用（含 Codex 审查这一行） |
| `README.md` | 硬件章节更新 v2 时序与安全表；顶部加 v2 修订警示 |

---

## 4. 仍未完成（需要真机 / 需要 Key / 需要时间）

| 项 | 阻塞原因 |
|---|---|
| 固件按 v2 实现并通过回归测试 1–12 | 需要 Keil + ST-Link + CH340 |
| 真车遥测/对照实验数据 | 同上 |
| AGH + Agnes 闭环运行证据 | **阻塞于 Agnes API Key（尚未发放）** |
| `tolFloor` / `converged` 阈值的真车复校 | 需要真车数据（见 DD-15） |
| `SKILL.md` 步长真车重标 | 同上 |
| Git 仓库初始化与首推 | 归 Codex 负责（原计划由 Codex 建仓并推送） |

---

## 5. 复核方式（建议顺序）

```bash
cd autotune
node bridge/cli.js params        # 应显示配置来源 configs/bridge.example.json
node bridge/cli.js selftest      # 应 8/8 PASS
node bridge/cli.js trial --backend sim --gains "AngleKp=6,SpeedKp=9"   # 应报错拒绝
node bridge/cli.js trial --backend sim --gains "AngleKp=4,AngleKi=0,AngleKd=8" --json
node tools/scan.js --ki 0 --dur 3000
```

代码审查重点：
1. `bridge/backends/serial.js` 的 `runSerial` 时序 —— 是否真的做到了"停→写参→启动→采集→停"
2. `bridge/lib/config.js` 的 `checkParamLimits` —— 一致性校验是否足够严格
3. `firmware/PATCHES.md` 第 3.4 节的看门狗 —— 是否还有回绕/竞态问题
