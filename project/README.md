# AutoTune-Bot —— AGH 驱动的平衡车 PID 自主整定管线

> 2026 年江苏省高校 AI+科学与工程创新实践黑客松（高校组）参赛作品
> 统一命题：用 AI 完成一项可执行、可验证的科学、工程或设计任务

把平衡车当作**可编程实验设备**：AGH（Agnes Harness）智能体自主设计实验、下发 PID 参数、
采集响应曲线、判定指标、根据反馈迭代参数。目标是对比人工与经典方法的成本和性能，
并保留每一步可人工核查的执行记录。

---

## 1. 30 秒跑通（不需要硬件、不需要网络、零依赖）

要求：**Node.js ≥ 24.10**（与 AGH 运行时要求一致）

```bash
cd autotune
node bridge/cli.js selftest
```

预期输出：8 个仿真样例 + 1 个合成数据回放样例全部 `PASS`，覆盖正常、边界、失败路径。PASS 表示符合预期，不表示全部收敛。`npm test` 运行独立回归测试。

```bash
# 用出厂默认参数跑一次实验
node bridge/cli.js trial --backend sim --gains "AngleKp=5,AngleKi=0.1,AngleKd=5"

# 用已知收敛参数做冒烟验证（不能当作自主搜索）
node bridge/cli.js trial --backend sim --gains "AngleKp=4,AngleKi=0,AngleKd=8"

# 回放合成示例（只读，非实车证据）
node bridge/cli.js trial --backend replay --csv testdata/sample_step_response.csv --json

# 网格搜索基线（经典方法对照）
node tools/scan.js --ki 0 --dur 3000 --out evidence/05_validation/grid_ki0.json
```

这些命令验证工具和指标接口。Agnes 自主搜索必须另保留逐轮选择理由、工具调用和完整轨迹；固定参数冒烟不证明智能体发现参数。执行方法见 `.agh/skills/pid-tuning/SKILL.md`。

当前仿真对象是未用实车数据辨识的倒立摆替身。实车固件尚待编译、烧录和验收；本轮仿真通过不能证明真实车辆安全或参数可直接迁移。待修项目见 `docs/optimization-review-20261010.md`。

---

## 2. 目录结构

```
autotune/
├── bridge/                  ← 实验台核心（Node 24，ESM，零必需依赖）
│   ├── cli.js               命令行入口（AGH 通过 shell 工具调用）
│   ├── lib/
│   │   ├── protocol.js      串口协议与参数硬限幅（与固件一一对应）
│   │   ├── metrics.js       性能指标与代价函数 J（含设计依据注释）
│   │   └── store.js         实验落盘 / last-known-good 参数
│   └── backends/
│       ├── sim.js           数字孪生（无硬件可复现）
│       ├── replay.js        真车数据回放（只读证据通道）
│       └── serial.js        真车（CH340 → USART2 @115200）
├── firmware/                固件改造说明与补丁
├── .agh/skills/pid-tuning/  AGH Skill：调参方法论
├── configs/                 配置样例
├── testdata/                数据集（含合成示例，标注清楚）
├── tools/                   scan.js 网格搜索基线 / make_sample_csv.js
├── runs/                    实验原始数据（CSV + index.jsonl）
├── state/                   last-known-good 参数
├── docs/                    设计决策 / 实验方案 / 排错
└── evidence/                提交材料（按官方七项必填组织）
```

---

## 3. 系统架构

```
AGH（智能体运行底座，Agnes 模型）
  规划 → 调用 → 反馈 → 验证
        │ shell 工具（受审批）
        ▼
PID-Bridge（bridge/cli.js）
  set / trial / rollback / stop / selftest
        │
   ┌────┴─────────────────────┬──────────────────────┐
   ▼                          ▼                      ▼
sim 后端                  replay 后端             serial 后端
（数字孪生）              （历史数据）            （真车 USART2）
零依赖可跑                只读证据通道            CH340 @115200
```

**双/三后端设计的关键理由**：评委桌上没有平衡车。`sim` 与 `replay` 让作品在任何一台装了
Node 的电脑上都能跑出曲线与指标——这是"可运行作品 / 可复现运行说明"的唯一可靠兑现方式。

---

## 4. 指标定义

| 指标 | 定义 |
|---|---|
| 超调 `overshoot` | 调节问题（回零）用**反向峰值** / 阶跃幅值；跟踪问题用正向峰值 / 阶跃幅值 |
| 调节时间 `settlingMs` | 在本次有限观测窗口剩余部分持续留在容差带内，至少观察 300ms（±2%，地板 0.1°） |
| 稳态误差 `ssErr` | 末段 30% 均值 − 目标值 |
| 振荡次数 `osc` | 首次穿越目标线之后的穿越次数 |
| 控制能量 `energy` | Σ PWM² · Δt |
| 代价 `J` | `0.4·超调 + 0.3·调节时间 + 0.2·稳态误差 + 0.1·能量`（各项归一化后加权） |
| 硬失败 `fail` | 摔倒（\|angle\| > 50°，与固件判据一致）/ 样本不足 / 数值非法 → J = ∞ |

指标实现全部在 [metrics.js](bridge/lib/metrics.js)，设计依据写在注释里，可逐行复核。

---

## 5. 硬件模式

主机执行层已完成离线桩测试，见 [离线串口加固报告](docs/offline-serial-hardening-20261010.md)。本轮没有接车、编译或烧录。当前固件说明没有 Stop/Start 回执：`trial/set/rollback` 在 Stop 未获确认时拒绝继续写参；Start 未获确认时拒绝继续采集或持续心跳，返回“状态未知”。桩设备的命令回执仅用于测试主机分支，不证明实际固件支持。实车协议与设备状态读回须接车后单独验收，不能把桩测试通过当作实车放行。

```bash
npm i serialport            # 仅硬件模式需要
node bridge/cli.js ports                       # 查看串口
node bridge/cli.js trial --backend serial --port COM5 --gains "AngleKp=<本车已验证>,AngleKi=<本车已验证>,AngleKd=<本车已验证>" --json
node bridge/cli.js start --port COM5            # 只有 Start 获确认才维持心跳；Ctrl+C 尝试 Stop，状态仍未知
node bridge/cli.js stop --port COM5            # 非 start 前台会话时急停
```

接线：PC → CH340 → 平衡车左侧串口（USART2 / PA2-TX、PA3-RX / 115200 8N1）。
固件改造见 [firmware/PATCHES.md](firmware/PATCHES.md)。

**一次 trial 的固定时序**（由 `bridge/backends/serial.js` 保证，不需要手动分步）：

```
打开串口 → Stop 获确认 → 参数逐项获回执 → Start 获确认 → 有限采集 → 尝试 Stop → 关闭串口
             缺确认即拒绝继续；清理 Stop 排空只证明主机发送完成，设备状态未知
```

采集时间从第一条 Start 后的设备 `TickMs` 遥测归零；主机期限使用单调时钟。独立 `start` 只有收到命令回执才维持心跳；Ctrl+C/SIGTERM 或串口故障结束主机心跳、尝试 Stop 和关串口。打开/写入/排空/关闭均有 2 秒的主机等待超时，不能据此确认设备已停机。

**安全设计**（对应评分表"验证严谨性与异常处理"）

| 层级 | 措施 |
|---|---|
| 固件 | 参数硬限幅、**设备侧时钟**心跳看门狗（>500 ms → `RunFlag=0`）、`[cmd,Stop/Start,1]`、\|Angle\|>50° 保护 |
| 固件 | **参数只在停机状态下接受**——运行中改 Kp 会让输出突跳，是掀翻车的高危动作 |
| 桥接 | 三个角度环参数显式提供、越界拒绝；缺命令/参数回执拒绝继续；遥测断流/tick 异常/角度越限结束采集；中断尝试 Stop 并关闭，不宣称设备已停 |
| 语义 | 不自动发送回滚参数；默认值与旧状态标为未验证，拒绝用于回滚。当前设备状态始终未知，不提升为 last-known-good；sim/replay 不用于实车提升 |
| 实验 | 首次真车整定前 3 轮必须架空/手持，只验证"参数能改、遥测能读、能停"，不追求收敛 |

> ⚠️ **v2 修订（2026-10-09）**：上一版固件补丁的看门狗用了上位机 epoch 时间戳与设备计数器相减，
> 会**恒判超时**（车根本立不起来）；急停只清零 PWM 也会被 10 ms 后的 PID 写回去。
> 两处均已修正，详见 `firmware/PATCHES.md` 的《修订记录》与 `docs/design_decisions.md` 的 DD-10 ~ DD-15。
> **固件必须按 v2 重新实现并通过回归测试 7/8/9 条后，才能接真车运行。**

---

## 6. 声明

### 6.1 第三方素材来源

| 素材 | 来源 | 使用方式 |
|---|---|---|
| 平衡车固件课程源码 | 江协科技 https://jiangxiekeji.com （资料包内《程序说明》声明"完全免费公开，可任意查看、使用和修改"） | 作为基础工程；本人改造点见 `firmware/PATCHES.md` |
| Agnes Harness (AGH) | https://github.com/AgnesAI-Labs/agnes-harness | 作为运行底座；本机有 effect 计时修补，已反馈上游，不包含在本仓库 |
| 数据集 | 本项目自行采集（`runs/`）+ `testdata/` 合成示例 | 真车数据由 `trial --backend serial` 采集 |

### 6.2 AI 工具使用声明

作品运行时的智能决策 **100% 由 AGH + Agnes 模型完成**。开发期使用的其他 AI 工具
（代码助手等）仅用于编码、审查与文档，不参与作品运行，明细见 [docs/design_decisions.md](docs/design_decisions.md)。

### 6.3 独立完成声明

本作品由本人负责，开发期使用 AI 辅助编码与审查，按记录披露。已执行的软件验证见报告；固件编译、烧录、实车测试尚未完成，不将这些步骤声明为已验证。

---

## 7. 复现清单

1. `node bridge/cli.js selftest` → 三类测试样例全 PASS
2. `node tools/scan.js --ki 0` → 网格搜索基线与 J 地形
3. `node bridge/cli.js trial --backend sim --gains "AngleKp=4,AngleKi=0,AngleKd=8" --json` → 收敛指标
4. `node bridge/cli.js runs` → 实验索引
5. 证据材料见 `evidence/`，AGH 执行记录见 `evidence/01_agh/`

本轮真实 Agnes 搜索见 `evidence/05_validation/report.md`：10 个不同搜索点和3个鲁棒性检查，最优仍为公开先验；单一冲量工况未收敛。会话附件包含未采纳的初稿推断及纠正，以验证报告为准。实车尚未验收。
