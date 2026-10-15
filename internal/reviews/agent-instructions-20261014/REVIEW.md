# 项目提示词检查

公开正式来源：`../../../../autotune-public/agent.md`（以 workspace 的公开根文件为准）。

根因：实际 AGH bundle 的 `agents-md` 是尚未实现的预留项，工程此前也没有根级身份文件；旧入口仅以任务文字要求读 Skill。

新入口全文加载 agent.md，缺失/空文件失败关闭，启动显示 SHA256。真实 WSL 替身检查额外发现 `-- node` 的默认 shell 会执行 Markdown 反引号：原文2995字符未被完整保留。改用 `--exec node` 后，`wsl-captured.json` 中参数数量为3，单个 prompt 包含完整原文，无 shell 命令替换。捕获脚本仅写文件，不调用 AGH 或设备。

`npm-test.txt` 是本次最新全套检查：126/126，fail0、exit0，含新增缺失文件/完整多行参数及修改提示词使 sourceIdentity 改变两项。入口 `-CheckOnly` 只查 AGH 版本通过。公开/私人 agent 与 Skill 副本散列分别一致。

提示词是操作者提供的任务上下文，不能声称 AGH 自动系统注入。还未请求真实模型、开启 COM 或实车运行。固件未改。旧 live 计划/批准因 sourceIdentity 更新失效，需重新建立。原始离线验收记录保留原状态。
