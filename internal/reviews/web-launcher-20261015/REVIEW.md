# PS1一键网页入口

用户要求保留原PS1使用方式，运行WSL安装的AGNES后台与网页，并自动注入项目文件。本次仅改项目入口及辅助脚本，没有改Windows AGH副本，也没有改WSL AGH安装或凭据。

实现：私人development/live-tuning/start-agnes.ps1继续调用公开tools/start-live-agnes.ps1；后者以wsl.exe --exec运行公开launch-agnes-web.mjs，CLI实际路径为/home/drag0nm/agh/packages/cli/dist/local/agnes.mjs。helper启动或复用4177网页服务，serve自行启动或复用同profile后台；正式CLI --mode json适配器通过UTF8 stdin提交agent.md、实车Skill、手册真实全文为新会话首条用户任务上下文，不修改系统提示词。首回合仅确认收到文件和询问预算，不调用工具或实车测试。收到真实sessionId后PS1打开对应网页，之后只用网页交互，不进入交互式CLI。

每次运行脚本创建新会话，继续旧会话使用原网页。文件SHA和初始化文本、CLI结果及原因存state/agnes-web/<UUID>/，该目录已被gitignore覆盖。端口为非AGNES站点、缺失/空文件、初始化失败均不声称成功，不自动重发模型任务，不更改权限。默认profile local-dev、端口4177。网页后台由detached进程持有，无需保持PS1前台，但WSL须继续运行。

验证：

- 最终完整npm test：137/137 PASS、exit0；日志npm-test.txt。
- 入口子集：真实PowerShell执行，外部WSL接口作为受控替身，验证路径正确、helper回传的会话URL被打开、缺文件拒绝。
- helper：真实Node进程/HTTP/UTF8 stdin与外部AGH协议替身，验证完整中文/反引号文件到达、三份散列、同端口只启动一次网页、每次创建新会话、失败不返回ready、其他服务占口拒绝、缺文件不发模型请求。
- 真实WSL Node --check通过；私人PS1 -CheckOnly读取实际三文件和helper、查询实际安装版返回agh 0.0.0 / node24.16.0 / protocol _agnes/v1。
- 私人与公开agent同期副本一致；helper纳入sourceIdentity，旧计划/批准失效，需要新会话，固件没有改变不需重烧。

没有在本次验证调用真实模型、打开真实COM或启动电机；因此真实模型首回合和浏览器端后续行为仍须使用者首次运行检查。测试中的假AGH会话不是真实模型证据，不计实车数据。先前1.1.1烧录事件独立保留。
