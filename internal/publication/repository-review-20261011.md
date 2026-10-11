# AutoTune-Bot 双仓库整理报告

日期：2026-10-11。状态：整理与本机验证完成，DS发布草案审查通过；未执行commit、push或公开操作。

## 仓库与入口

| 用途 | 本机目录 | GitHub |
|---|---|---|
| 对外工程版本 | `D:\Stranger_things\hacksong\autotune-public` | `DRAG0NM/AutoTune-Bot` |
| 私人开发归档 | `D:\Stranger_things\hacksong\autotune-personal` | `DRAG0NM/AutoTune-Bot-personal` |
| 既有工作区 | `D:\Stranger_things\hacksong\autotune` | 保持原运行入口，未切换Agnes工作区 |

GitHub读取确认两仓库均为private，默认分支main。已补充description和topics，对外仓库禁用wiki。整理不自动改变可见性；公开前由项目所有者确认。

对外目录约7.5 MB，304个待入库文件。私人归档约20 MB，文件数会随本报告及审查附件增加。最终逐文件清单与SHA256保存在私人仓库的 `internal/publication/autotune-public-manifest.json` 和 `autotune-personal-manifest.json`。清单自身不纳入自身散列。

## 对外内容

- 当前CLI、仿真/回放/串口后端、配置、测试、合成样例和pid-tuning Skill。
- 工程README、架构、指标定义、实验协议、串口协议、排错与贡献说明。
- 固件接口改造说明；不分发第三方完整固件工程。
- 12批正式实验的110条CSV及索引，保留失败和未收敛记录。
- 36点历史网格、9例历史selftest、162条已标明来源的本机方法探索。
- 15组不同内容的图表，各提供SVG和PNG，共30个图文件。
- 10份脱敏会话导出、范围审计及误脱敏恢复记录。
- 六套必要历史复现模块、来源与版本散列映射。
- Apache-2.0许可证、GitHub Actions、issue模板、格式和忽略规则。

对外文件不包含个人答辩/讲解话术、评分准备、排障讨论、完整旧源码ZIP、本机部署配置、凭据、状态数据或缓存。保留一句赛事背景，README以工程用途为主。

## 私人分类

| 目录 | 内容 |
|---|---|
| `project/` | 整理前项目快照，供追溯 |
| `archive/versions/4b060bd/` | 原首次提交的完整代码与文档，仅留档 |
| `archive/source-snapshots/` | 七份完整历史源码ZIP，保持原字节 |
| `archive/runtime/` | 重复冒烟、早期运行和排障记录 |
| `internal/reviews/` | DS审查、历史会话及内部复核材料 |
| `internal/reviews/recovered-sessions/` | 从数据库恢复误脱敏片段的独立副本与恢复清单 |
| `internal/publication/` | 本报告、DS最终意见/截图、验证日志、文件清单 |
| `personal/planning/`、`personal/workspace/` | 个人准备、工作区导航和本机部署说明 |

保留私人仓库原提交 `4b060bdc98348fcef857e0744dddf206e40a59ed` 的历史，不重写历史。已归档旧导出不覆盖；其误脱敏问题通过独立恢复副本留档。私人仓库同样排除API密钥、登录令牌和缓存。

## 文案与代码范围

重写工程文档，去除评分表括注、答辩话术和强调作者价值的大段注释。代码注释解释协议约束、算法和边界条件。会话中当时读到的旧文档正文保留为历史快照，并在会话README说明，不改写模型当时的回复。

本轮没有重构控制代码、升级AGH、连接实车、编译或烧录：

- 当前11个bridge模块核验通过；除CLI的usage帮助文案外，执行token不变，CLI其余AST一致。
- 22个历史模块只整理注释，执行token与原源码ZIP一致。
- 固件说明的11个C代码块逐字一致。
- 110份正式CSV、15组SVG/PNG均与原工作区逐字节一致。

新增历史模块加载、完整历史复算及会话审计工具，调整图表数值核验器使用对应冻结评价器。公开manifest分别记录original、published、token及完整ZIP散列；旧sourceHash标识当时源码，不冒充整理后目录的身份。

## 会话证据恢复

DS发现旧脱敏规则把数字串误认为手机号/身份证，破坏了toolUseId、effectId、请求摘要及部分指标正文。原工作区与旧私人归档已有这些替换，并非本次账号/路径脱敏新增。

从WSL Agnes SQLite事件数据库以只读事务查询，按已有event id、seq、type精确匹配。十份文件共5277条事件全部匹配，恢复78处片段；没有新增或删除事件，也没有猜填值。核对时间戳、13693个数值/布尔/null字段及5442个受保护标识与原数据库一致。公开 `evidence/01_agh/recovery-audit.json` 列恢复位置、片段散列与十份发布文件SHA256。

公开导出保留本机路径、用户名、凭据字段、账号路由、上游请求追踪标识的占位替换；不再用全文手机号/身份证正则处理实验内容。

会话审计新增toolUseId调用/返回双向配对、重复及非法ID检查。十份工具调用均有对应返回。八份达到当前审计条件，两份M2仍为部分导出：

| 导出 | 事件数 | effect intent/settled | 正式run返回覆盖 | 结尾 |
|---|---:|---:|---:|---|
| M2 baseline | 372 | 43/42 | 4/4 | 缺一项结算及turn/end |
| M2 conditional-integral | 57 | 6/5 | 0/4 | 缺一项结算及turn/end |

两批数值可完整复算，会话导出仍不能支撑完整自主交互审计。报告分别披露，没有为通过补造事件。

十份文件实际共5277事件；D文件含此前C轮，D审计限定seq658–1225，共568条。因此各审计范围合计4620条，差额657是D文件中排除的此前C段，不是本轮丢失数据。

## 验证结果

| 检查 | 结果 |
|---|---|
| Windows与WSL Linux干净副本 `npm test` | 各68/68通过，含34项串口桩测试 |
| selftest | 两环境allPass=true，9样例 |
| `verify:history` | 110条完整遥测/metrics、36网格点、9例selftest复现通过 |
| `verify:evidence` | 110指标、97原诊断+13历史补算、72控制器统计、162方法探索核验通过 |
| 制图 | 两环境SVG生成通过；15组既有SVG/PNG字节保留 |
| `audit:sessions` | 八份检查完整、两份M2部分导出；全部toolUseId配对 |
| 当前代码/固件/数据保留检查 | token/AST/C代码块/CSV/图文件检查通过 |
| 隐私模式扫描 | 两目录文本及历史ZIP文本未发现所查凭据模式 |
| 对外Markdown本地链接 | 无断链 |
| 当前文件diff空白检查 | 通过 |
| GitHub CI | 已配置Windows/Ubuntu、Node24.16.0；未推送，远端尚未运行 |

临时Git index用于审查待入库内容，未修改真实暂存区。完整归档diff仍有历史模块与旧归档原有空白告警，保持冻结内容不为消除告警改写。扫描结果是所查模式的结果，不替代所有形式的人工隐私审查。

WSL既有 `.wslconfig` 不识别选项警告不影响本轮验证，本轮未改系统配置。所有串口测试使用桩设备，不打开实际串口。

## DS复核

DS先提出账号/追踪标识残留和旧脱敏误伤；均已处理，再复核给出 `REPOSITORY_DRAFT_REVIEW_PASS`。最终确认文件总量5277与范围审计4620的区别，接受修复与双仓库范围。

DS仅做文件静态读取、定向检索和抽查，未独立执行测试、散列或全量复算。本机执行结果与DS静态结论分开记录。最终文本及截图见私人 `internal/publication/ds-review-20261011.txt`、`ds-review-pass-20261011.png`。

## 待所有者决定

本轮准备完成，两个真实暂存区未加入本轮文件，没有新增提交、推送、force push、删除远端分支或公开操作。建议审核对外README、实验报告和私人分类清单后，再分别决定两仓库提交与推送。

拟提交范围：对外目录的工程及复现材料；私人目录的分类快照、历史实现和内部准备资料。可用提交标题：对外 `Prepare reproducible PID experiment toolkit`，私人 `Archive development records and historical snapshots`。不通过推送自动公开仓库。

实车固件的Stop/Start回执和参数读回仍待现场验收；现有主机对无法确认的动作报状态未知并拒绝继续。此次整理、仿真通过与DS审查均不改变这一运行条件。

## GitHub图表展示补充

按所有者后续请求调整README，嵌入自主搜索、配对角度响应及全部验证结果三张PNG，点击可打开SVG。增加匹配工况的结果表、数据入口和复算入口。图表索引新增15个可展开预览，便于在GitHub直接查看。图片、数据和运行代码未改。本地链接及结果表与原索引核对通过；尚未推送，GitHub线上页面尚未更新。

## 推送授权补充

上述状态是整理完成时的记录。所有者随后授权提交、推送及修改仓库；README已补充调参流程的痛点与用途，仓库简介相应更新。推送保持两仓库private，不包含公开授权。实际提交、远端验证和CI结果另记 `internal/publication/push-record-20261011.md`。

推送已完成：对外工程提交 `3b09838a81a803407725440b64cd369e664d213f`，私人归档提交 `e938917aad8c9fcd82b49697d2428df7faa0f329`，之后追加推送记录。GitHub API确认两个远端提交匹配、仍private。对外CI运行38148276306总体success，Windows与Ubuntu全部步骤成功。私人最终提交号以包含推送记录的Git历史为准。
