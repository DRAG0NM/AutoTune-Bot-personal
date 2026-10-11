# AGH 本机部署报告

- 部署日期：2026-10-08
- 结论：WSL2 版本 AGH 已完成源码、依赖、Linux 原生模块和本地 CLI 构建；Windows 备用版本保留未动。

## 已完成

1. 确认 WSL2 发行版为 Ubuntu 24.04，源码放在 Linux 文件系统：
   - `<user-home>/agh`
   - 没有在 `/mnt/d` 上执行 pnpm 安装或 AGH 构建。
2. WSL 默认 Node 环境已固定：
   - Node.js `v24.16.0`
   - npm `11.13.0`
   - pnpm `10.34.5`
3. 修复 nvm 非交互 shell 问题：
   - 在 `<user-home>/.profile` 加载 nvm；
   - 为 `/usr/local/bin/node`、`npm`、`npx`、`corepack`、`pnpm`、`pnpx` 建立指向 Node 24.16.0 的系统入口。
4. 重启 WSL 后复测成功：
   - `wsl.exe -d Ubuntu-24.04 -- bash -lc 'node --version'` → `v24.16.0`
   - `wsl.exe -d Ubuntu-24.04 -- bash -c 'node --version'` → `v24.16.0`
   - `wsl.exe -d Ubuntu-24.04 -- node --version` → `v24.16.0`
   - `pnpm --version` → `10.34.5`
5. 确认 WSL user namespace：
   - `unshare --user true` 在 WSL 重启后仍通过。
   - `/proc/sys/kernel/apparmor_restrict_unprivileged_userns` 在当前 WSL 内核中未暴露，因此没有写入无效的 sysctl 键。
   - `bwrap` 已存在，版本 `0.9.0`。
6. 安装 Linux 原生构建工具：
   - Ubuntu `build-essential`，包含 gcc、g++、make 等。
   - 清理了 apt 包索引缓存。
7. 在 `<user-home>/agh` 执行：
   - `pnpm install --frozen-lockfile`
   - `pnpm --filter @agnes/cli build:local`
8. 构建产物：
   - `<user-home>/agh/packages/cli/dist/local/agnes.mjs`
   - 构建目录约 67 MB。
9. 验证：
   - `node packages/cli/dist/local/agnes.mjs --help` 成功。
   - `node packages/cli/dist/local/agnes.mjs --version` 成功，输出 `agh 0.0.0 node 24.16.0 protocol _agnes/v1`。
   - `agh doctor platform --json` 可执行；报告 Linux 环境的 sandbox.l1/network 为 unavailable，这是当前 AGH 平台能力提示，不是构建失败。

## 保留的备用版本

Windows 侧备用源码和依赖保留在：

`<local-projects>\agnes-harness-2`

该目录没有被修改、删除或迁移。它仍可能因为缺少 Visual Studio C++ Build Tools 而无法完成 Windows 原生构建，但可作为后续 Windows 路线的备用。

## 清理动作

- 删除了第一次失败产生的空目录：`<local-projects>\agnes-harness`。
- 清理了 WSL `/tmp` 下本次 AGH 构建产生的临时目录。
- 执行了 pnpm store prune，删除未被当前依赖引用的 pnpm 缓存包。
- 清理了 apt 包索引列表。
- 没有删除用户其他工具的缓存（例如 OpenCode 缓存），避免误伤无关环境。

## 当前尚未完成

1. 尚未配置 Agnes 官方 API Key；密钥没有写入文件，也没有写入参赛项目。
2. 尚未启动长期运行的 AGH Web 服务。
3. 尚未把 AGH 与 Windows COM5 串口桥接起来。

## 启动方式

在 WSL 终端中执行：

```bash
cd ~/agh
export AGH_HOME="$HOME/.agh"
export AGNES_PROFILE=local-dev
node packages/cli/dist/local/agnes.mjs serve
```

默认本地地址通常为 `http://127.0.0.1:4177`，以终端实际输出为准。首次打开 Web 后，在 Provider 设置中填入官方 Agnes API Key，并通过测试连接选择模型。不要把 Key 写入 Git、项目目录、README 或截图。

## 与 Windows 串口桥的后续架构

AGH 在 WSL2 中运行；COM5 由 Windows 侧 Node 串口桥负责。AGH 后续通过 `wsl.exe` 调用 Windows 桥接命令，或调用仅监听本机的桥接服务。不要假设 WSL2 直接能看到 COM5。

Windows 项目目录：

`<workspace>`

建议统一从 Windows 侧以 `bash -lc` 调用 WSL，避免 `bash -ic` 的提示符和作业控制输出污染 JSON。

## 下一步

1. 配置 Agnes 官方 Key，并运行一个只读 AGH 任务。
2. 让 AGH 调用 `node bridge/cli.js selftest` 和一次 `trial --backend sim --json`。
3. 保存 AGH session/export 证据。
4. 修复并验证 Windows 串口桥和固件安全补丁后，再接 COM5 做架空测试。
