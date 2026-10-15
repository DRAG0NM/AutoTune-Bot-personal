# 仿真主题迁移与AGNES闭环验收

2026-10-15。操作者要求停止实车项目、清理当前工程，并以已有仿真为基础构建二阶倒立摆PID AI助手，自动生成CSV与指标图表；已明确“根据项目已有的仿真测试来”。

## 当前可运行工程

- `autotune-public`：保留非线性二阶单摆θ/ω与原离散PID数值，不改成双摆；只有sim/replay后端。移出设备驱动、固件、实车CLI/worker、协议命令、现场配置/Skill/测试。
- `autotune-personal/development/simulation`：当前开发导航、agent镜像与网页启动包装脚本；旧development/live-tuning进入归档。
- 原DSH临时目录与私人project/历史快照保持原样，不作为当前运行入口。
- 私人 `archive/vehicle-retired-20261015/manifest.json`：817个原文件，逐一复核SHA256，0不符。必要的纯仿真源码和历史数值证据从副本恢复到当前公开工程。
- 旧网页serve持有归档日志时，只向核验过命令行的旧serve PID1611发送SIGTERM；共享daemon和旧会话未删。新serve由当前启动器拉起。

当前入口：

```powershell
& 'D:\Stranger_things\hacksong\autotune-public\tools\start-agnes.ps1'
# 或私人导航入口
& 'D:\Stranger_things\hacksong\autotune-personal\development\simulation\start-agnes.ps1'
```

调用WSL已安装AGH，读取并校验agent.md、pid-tuning Skill、simulation-manual三个全文，用UTF8 stdin注入独立新会话。不是系统提示词自动注入。实际初始化成功，回执在公开工程state/agnes-web/79f28df8-23a0-44d4-8f2b-445f53dd395c/。

## 新增产物与工具约束

每轮自动CSV、JSON、响应/控制/相轨迹SVG、离线HTML；CSV记录实际角速度与实际有效控制输入，旧合成轮速列已移出当前模拟器。回放未知物理状态和积分留空。

每批report自动输出全量metrics.csv、summary.json、J/参数变化图、HTML，校验CSV散列、复算指标和诊断、检查parent链和固定搜索工况，单列验证完成/通过、不同参数组数以及是否实际改参。无可行点仍产出失败报告。验证不参与冠军排序。

单轮模拟支持1–60秒，默认3秒保留历史可比性；时间步10ms、采样50ms不变。搜索计划和轮数是工具约束。墙钟预算目前依赖助手及框架执行，没有实现模型推理阶段的硬截止器；不可宣称精确保证几分钟内完成。

## 真实AGNES验收（监督执行）

会话：`cedae5af-2686-4e75-bddb-f9079834f642`，平台模型agnes-3.0-flash。先尝试一次性JSON CLI执行，因无法交互审批而被框架自动拒绝自检；之后从网页续接。网页首次在自检后出现TRANSPORT错误，重试一次后继续。由Codex逐项核准本次具体工具调用；未授予会话全部shell权限，未改全局权限。

campaign `agnes-sim-acceptance-20261015`，冻结4搜索+3验证。实际参数选择和命令由AGNES给出，Codex没有预排参数列表、代写候选或运行demo替代；固定tool-demo另有独立campaign。

| 搜索参数Kp/Ki/Kd | J | 收敛 |
|---|---:|---|
| 5/0.1/5 | 0.7235 | 否 |
| 4/0/8 | 0.1490 | 是 |
| 3.5/0/8 | 0.3251 | 否 |
| 4/0/12 | 0.1669 | 是 |

4/0/8来自已公开的历史先验，本次实际复测而非新发现。没有找到优于该先验的参数。冻结该组后验证：不同seed通过、负初始角通过、10°/s冲击的整轮收敛门未过；冲击恢复1050ms为true，但末段均值误差0.1824°超0.1°，不能据恢复成功声称验证全过。`validationPassed=false`已反映在报告。

AGNES真实调用report生成：公开工程 `runs/reports/agnes-sim-acceptance-20261015/`。7轮CSV原样保留，无篡改原始结论。

## 审核发现及随后修正

1. AGNES把原始能量41误称为J最大项。实际能量项约0.0002，调节900ms项为0.135。当前metrics增加精确加权 `jContributions`、`dominantCostTerm`，原J算式和数值不变；新增独立数值测试。agent/Skill要求直接引用分项，不能混比能量、角度、毫秒数值。
2. AGNES猜测总耗时4.5分钟并称5分钟预算内。真实完整验收turn为00:30:51.923Z–00:37:27.212Z，即395289ms（6分35.289秒），包含推理和审批等待。新agent要求真实时间戳相减，不把各trial的wallMs相加冒充会话耗时，不掌握数据则写未核算。没有把原会话文字改成正确结论。
3. 多参数同时改变后，AGNES对积分/残差作了过强的因果归因。新指令要求将机理判断写为假设；扰动恢复与整轮收敛分别解释；收到成功返回后才称已执行。
4. AGNES试图写一份带账户路由和推测完成时间的state摘要。Codex拒绝这一个不必要动作，文件未落盘；这不是自动审批系统拒绝任务，也没有阻断已完成的数据和报告。新agent规定启动回执交启动器管理，不另写账户路由或猜测时间。

上述指令/分项修正发生在7轮验收完成后；验收源码快照在acceptance-source/，组合SHA256为 `d6d0e3bc222d8c44ba07001a21cac8c376d9594a8250e564a80275da7ca9ce69`，与7轮记录逐一一致。原始index、CSV、验收HTML未改写。当前修正通过离线测试；不能把这次旧指令验收包装为“新指令已保证模型不再犯错”。后续使用启动器创建新会话加载最新三份文件。

## 证据和验证

- `npm-test-final.txt`：42/42通过，exit0；包括设备入口拒绝、60秒控制时序、未知回放状态、自动产物、失败报告、篡改拒绝、代价分项以及网页注入/独立会话测试。
- `selftest-final.json`：9/9，allPass=true。
- `history-final.json`：110轮历史CSV轨迹和指标复现，另36网格点、9自检用例。
- `evidence-final.json`：110记录、97诊断核对通过，冻结历史模块保持原字节。
- `campaign-audit.json`：当前验收7轮复算通过，4个不同搜索点，验证完成但未全通过。
- `agh-session.jsonl`：官方export命令成功导出373个连续事件，seq1–373；17工具调用/17返回、34effect intent/34结算，7/7正式runId覆盖，最终turn completed。`audit-acceptance.mjs`可复跑，输出agent-evidence-audit.json。
- `agnes-acceptance.png`：网页完成截图，属于可视证据；完整模型参与证据采用JSONL。
- `chart-preview.png`、`response-preview.png`：用本机Sharp渲染SVG进行视觉核对，不改变原SVG或CSV。
- 两个PowerShell入口CheckOnly成功，文件SHA核对完成；git diff --check通过。

历史AGH会话审计仍如原记录：两份D2-M2导出不完整，`historical-session-audit.json`的allSessionsComplete=false；不能把当前42项测试通过说成所有历史会话完整。

没有烧录、连接设备或启动电机，没有提交或推送Git变更。当前新功能只涉及数值仿真、报告和AGNES工作流。
