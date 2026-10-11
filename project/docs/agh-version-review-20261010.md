# Agnes Harness 版本评估（2026-10-10）

## 结论

建议在下一次正式 Agnes 自主搜索前，将本机 Agnes Harness 更新到已核对的上游 `main`（`57d0c34b33527294042b7ab8a60d7c7c934e932e`），并在更新后重建、跑测试和复核 Web/CLI。理由是近期更新同时改善了运行故障诊断、凭据存储诊断和会话配置溯源；这些会减少本项目复现实验与排错的盲区。当前不应直接覆盖或拉取：`~/agh` 有未提交的 effect 时钟补丁，AGH serve/daemon 也在运行。

本次只获取了上游 Git 元数据，没有切换分支、改写 AGH 源码、构建、重启服务或触碰凭据。AutoTune-Bot 侧只吸收流程和证据设计，不依赖 AGH 私有 API。

## 本机与上游

| 项目 | 检查结果 |
|---|---|
| AGH checkout | `<user-home>/agh`，分支 `main` |
| checkout HEAD | `cde816b88c737b9fd04e7ef55b899e7b4cd55eb7` |
| 已获取的上游 HEAD | `57d0c34b33527294042b7ab8a60d7c7c934e932e` |
| 上游提交 | checkout 之后 26 个提交；最近提交为 `57d0c34`，2026-10-10 |
| 工作区改动 | `packages/core/src/effects/effect.ts`、`packages/core/test/effect.test.ts` 未提交 |
| 正在运行的服务 | `packages/cli/dist/local/agnes.mjs serve`，工作区指向 AutoTune-Bot，端口 4177 |
| 当前 CLI 版本标识 | `agh 0.0.0 node 24.16.0 protocol _agnes/v1`；`0.0.0` 不能区分源码版本 |
| 运行构建 | 服务运行自 `packages/cli/dist/local/agnes.mjs`；未核实该 bundle 是否包含未提交的 effect 修复，不能把源码补丁当作已生效 |

## 与项目相关的上游改动

| 上游改动 | 对 AutoTune-Bot 的意义 | 处理 |
|---|---|---|
| [#444 doctor 诊断增强](https://github.com/AgnesAI-Labs/agnes-harness/pull/444)：新增 `doctor credentials`，并改善 setup/startup/存储错误原因 | 对凭据存储、配置和启动失败的排查直接有用；可在跑仿真前识别宿主环境问题 | Skill 增加 doctor 预检；版本不支持 credentials 分项时跳过该分项，不阻断 sim |
| [#427 记录解析后的 preset hash](https://github.com/AgnesAI-Labs/agnes-harness/pull/427) | 让执行记录能标识实际解析出的 preset，补足只记模型名无法复现实验的缺口 | 证据要求保存 `session/start` 中可用的 preset/profile 指纹；旧版本缺字段时明确记为 unavailable |
| [#430 平台能力诊断说明](https://github.com/AgnesAI-Labs/agnes-harness/pull/430)、[#429 provider/setup 状态说明](https://github.com/AgnesAI-Labs/agnes-harness/pull/429) | 能区分仿真工具故障与 AGH 主机配置/能力缺失 | 预检记录 doctor 原始 JSON 和退出码；只把影响本次工具执行的 fail 视为阻塞 |
| upstream effect clock 修复，合并于 `23bc3df` | 墙钟倒退时把 `durationMs` 截成 0，避免负数导致事件校验失败；但该值不再代表真实耗时 | 继续保留本机单调时钟补丁，更新时人工整合，不以 clamp 取代；重建后测试时钟回拨与 effect 成对结算 |
| [#446 Agnes MHS](https://github.com/AgnesAI-Labs/agnes-harness/pull/446) | 引入设备协议、Hub 插件和示例世界，是较大设备接入体系 | 当前 PID-Bridge 已有明确的 CLI、固件协议和证据链；无直接收益，不迁移、不重构 |

## 更新策略

1. 下一次 Agnes 正式搜索前安排更新；不要在正在运行的 4177 会话中替换 dist。
2. 更新时保留并整合本机两个 effect 文件的改动，优先单调时钟实现；先检查上游是否已有不同实现。
3. 更新后运行 AGH 自身 fast tests、typecheck 和构建，再检查 `doctor`、会话创建、Skill 读取、shell 工具、导出及 `session/start` 指纹字段。
4. 使用新构建前先确认旧 serve/daemon 已正常停止，再启动并核对实际进程路径、版本/commit、端口和 doctor 状态。
5. 若升级或本机补丁整合失败，恢复旧构建运行；不要把“源代码更新”写成“运行服务已升级”。

这次 Git 元数据核对没有执行上述更新步骤。是否执行更新与重启仍应作为独立操作，避免打断现有 Agnes 会话。
