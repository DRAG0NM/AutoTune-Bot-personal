# 网页入口实际兼容性修正

2026-10-15，用户报告启动脚本在提交文件后误报失败。此次以实际WSL运行日志定位，没有将环境问题推回用户，也没有重启用户daemon或更改其AGH安装/配置。

## 根因与修复

1. 原启动38ea5299-53b1-4f4a-819c-8aded71494d7的JSON结果exitCode=0、reason=completed，AGNES已确认收到三文件。sessionId实际为agnes:local:local-dev:cli:workspace:3372cde4f5acb8ca；helper和PowerShell都错误要求UUID，漏掉了有效会话。现在校验协议允许的非空有界字符并URL编码，PS1核对URL与sessionId完全对应。
2. 独立会话不能依赖无resume的CLI：该安装版会按工作目录构造共享key。现在先执行实际安装的daemon status获取本地socket，用SDK协议同形的本地ACP请求initialize、workspace.add、session/new创建随机sessionKey，再将初始化文本通过正式CLI --resume指定这个新ID。
3. 第一次真实验证发现元数据必须使用协议常量ai.agnes.harness；以agnes为命名空间时服务端忽略sessionKey、退回共享会话。已修正，并强制返回ID等于请求key，否则不提交初始化prompt。该次验证确实再次初始化了原workspace会话，保留真实轨迹，不将它计作独立新会话或实车数据。

仅使用本地OS身份边界，不读取token/密钥，不授权任何工具权限，不修改AGH本体。会话创建连接对服务端请求一律不执行/不批准工具。首次模型指令仅询问预算，未申请Start。

## 真实验证

修后完整运行私人start-agnes.ps1，退出码0；真实新sessionKey与sessionId均为d49fc922-37bb-4f2e-883d-9b02ab9b432d，state=ready、reason=completed。PS1成功调用浏览器打开http://127.0.0.1:4177/?session=d49fc922-37bb-4f2e-883d-9b02ab9b432d。原始启动记录复制到本目录real-launch.json/real-initial-result.jsonl。

AGNES真实回复确认三文件完整可读，说明初始化不调用工具/不开串口/不碰电机，只询问总预算、第二段时长和最多次数。它不是PID实车或改善证据；实际模型回复位于原始结果中，不能拿假设备输出冒充。检查时无live worker或live-owner.lock，没有运行实车控制命令。

## 回归

测试改用实际namespaced会话ID触发原PS1错误，反例先红后绿；增加本地socket协议fixture，验证正确元数据、每次创建不同会话、CLI仅resume指定新会话，服务端退回旧workspace ID时拒绝发prompt。完整Node结果见npm-test.txt，验证汇总见verification.json。前次137项离线结果单独保留，真实错误正说明替身测试不能替代安装版集成验证。
