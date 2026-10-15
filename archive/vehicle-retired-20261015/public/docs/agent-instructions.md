# 项目提示词加载与检查

2026-10-15入口更新：PS1现在启动网页端，默认调用WSL `/home/drag0nm/agh/packages/cli/dist/local/agnes.mjs`；提交agent.md、实车Skill、手册全文到新持久会话后打开其网页。一次性JSON提交适配器只负责初始化，不开交互式CLI；首次模型回合只问预算，不执行工具。启动及全文散列/初始结果记录在state/agnes-web，后续在网页继续；`-CheckOnly`仍无模型请求。下文“单个argv传全文”等属于旧CLI入口的历史检查，新入口用UTF8 stdin，不经shell解释文本。

同日实用修正：初版将sessionId误限为UUID，实际AGH可能返回`agnes:local:...`，导致模型已成功回复却误报失败。现按协议接受并编码会话ID；同时从后台公开daemon status发现本地socket，按SDK同形的ACP initialize/workspace.add/session.new流程创建唯一sessionKey，元数据命名空间为`ai.agnes.harness`，核对返回ID确实等于所请求key后才用CLI --resume向指定新会话初始化，避免默认CLI按工作目录复用旧会话。本地OS身份认证，不读取凭据、不更改权限。已真实在WSL完成初始化并打开独立会话d49fc922-37bb-4f2e-883d-9b02ab9b432d，AGNES确认收到文件并仅询问预算；私人审查web-launcher-fix-20261015保留证据。旧137项记录为此前离线状态，不能代替这次真实集成检查。

下文记录首次加载器验收。当前已按实测修订agent/Skill及入口，运行中只收一次本段释放报告、继续自主工具循环、结束后认证全程；默认8秒基线/120秒调参。现行验收见 [实测后修复](live-agent-hardening.md)，散列以启动时输出为准。本次还扩展了MCU期限，需要新1.1.1固件；下文“纯提示词修改无需重烧”只适用于当时那次修改。

2026-10-14。根目录 [agent.md](../agent.md) 规定 AGNES 角色、数据存放、入口选择、真实用户授权、分析顺序和证据收口。私人开发目录保留同期副本，正式来源是本工程根文件。

查阅本机 AGH 的源码和实际 WSL bundle，`agents-md` 提示词段为尚未实现的预留项。因此文件不会仅因放在根目录就自动注入。新 [启动入口](../tools/start-live-agnes.ps1) 在调用 AGH 前读取完整文件，显示 SHA256，将其作为首条用户任务上下文传入；文件不存在或为空则拒绝启动。它不修改模型系统提示词，不伪装系统消息，也不改变工具权限。

WSL 必须以 `--exec node ...` 直接执行。离线实际传参检查发现，旧的 `-- node ...` 会经过 Linux shell，Markdown 反引号内容被当作命令替换，收到的文本与原文不一致；改用 `--exec` 后替身 Node 接收到一个完整多行提示词参数，包含与文件逐字一致的正文。

检查结果：

- 回归反例先观察到“缺少 agent.md 仍启动”的失败，再修复；新增入口和源码身份测试 2/2 通过。
- 最新完整 Node 回归 126/126，exit 0，包含原 124 项；测试不操作真实小车。
- 真实 WSL → 替身 Node 捕获，argc=3（`--cwd`、目录、单个完整提示词），全文一致；没有调用模型或串口。
- 私人启动入口 `-CheckOnly` 通过，返回 `agh 0.0.0 node 24.16.0 protocol _agnes/v1`；只查询版本，不能据此声称模型已经遵守提示词。
- 公开 `agent.md` 与私人同期副本 SHA256 一致：`D0CA0B8215646CF39A3D6EDD248BC7D9B1E0DD710C2593E728CD4FD0E97EBE82`。

原始回归日志和 WSL 捕获在私人 `internal/reviews/agent-instructions-20261014/`。固件未改变，不需重烧；`agent.md` 和入口纳入 live sourceIdentity，旧计划与批准需重新建立。

使用私人 `development/live-tuning/start-agnes.ps1` 启动一个新交互会话。已有会话不会自动刷新；直接在普通 AGH 或网页中工作时，先明确要求读取当前工作区 `agent.md` 和适用 Skill。检查首条任务是否含文件全文及散列，并以 AGH 会话导出验证实际模型读取和工具行为。这个离线检查没有完成上述真实模型验证。

以上散列和126项结果对应首次提示词加载检查的同期版本。后续 COM4 打开故障修复补充了 `agent.md` 的主动只读排错规则；现行文件散列以入口实时输出为准，旧检查记录不冒充现行版本，详见私人 `internal/reviews/com4-open-20261014/`。
