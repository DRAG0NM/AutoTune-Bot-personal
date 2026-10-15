# public工程审核优化与启动入口调整

2026-10-15。范围：审核已有仿真工程的执行流程、配置、报告与入口文档；将公开工程tools/start-agnes.ps1移动到根目录，改名启动调参助手.ps1。未修改仿真方程或离散PID算式。

## 已修复问题

| 问题 | 修改 |
|---|---|
| 启动脚本原来以自身父目录推算项目根，直接移动会指向错误目录 | 新根目录脚本使用PSScriptRoot，保留WSL --exec、文件散列与独立网页会话校验；旧tools入口移除 |
| CLI允许未收敛或非最优搜索参数进入验证，报告阶段才拒绝 | 在运行前要求验证参数等于已测可行最优；拒绝时不创建CSV或修改index |
| 评价门槛只在search期间冻结，robustness可以改变fallLimit等条件 | 验证阶段同样校验指标门槛与权重，保持搜索和验证评价一致 |
| 报告与独立核验脚本漏核对部分指标，如J分项和主项；还可插入正常结果原本不存在的reason | 逐字段复算并拒绝额外指标字段；兼容仅缺少新增jContributions/dominantCostTerm的旧记录 |
| agents=0或agents=[]等配置结构可被接受，预算字段变为undefined | 按默认配置结构递归校验对象和数值类型，合法局部覆盖保持可用 |
| SVG先过滤未知点后连线，使缺失有效输入的中间区间被画成连续曲线 | 按缺失点切分曲线段；CSV保持原样 |

README、使用手册、公开Skill、启动入口测试及私人开发包装入口同步更新；公开README把用户启动步骤与开发自检分开，并说明PowerShell7和WSL已安装AGH的要求。历史归档中的旧路径保持原样，不改写历史记录。

## 验证

- 修改前新增测试分别复现了验证候选/评价变更/指标漏查/配置结构/图表缺失数据问题。
- npm test：47/47通过，0失败，详见npm-test.txt。
- selftest：9/9，allPass=true。
- verify-history、verify-evidence：110轮历史数据复核通过。
- verify-campaign：原agnes-sim-acceptance-20261015的7轮复核通过，未改写其原始CSV/index/报告。
- 新根目录启动器及私人development/simulation包装入口实际CheckOnly成功，WSL已安装AGH版本读取成功。
- Windows入口测试覆盖中文、空格、单引号路径及从项目外的工作目录启动，并校验实际传递给WSL的完整项目路径。
- 隔离目录中运行固定demo：6轮、3组不同搜索参数、3项验证及CSV/SVG/HTML完整产出，见demo-result.json。其validationPassed=false如实保留，这是工具演示，不算本轮真实AI调参证据。
- git diff --check通过；当前文档、测试、脚本及私人包装入口无tools/start-agnes.ps1旧引用。

当前公开入口：D:/Stranger_things/hacksong/autotune-public/启动调参助手.ps1。

本轮没有调用模型启动新调参试验，没有修改AGH运行时或全局权限，没有提交或推送Git变更。工作区保留上一轮迁移的未提交改动。代码身份已变化，旧campaign原记录可只读核验；新实验使用新的campaign。墙钟预算仍由助手与框架管理，不具备模型推理阶段的硬截止器，不对模型不再出错作保证。
