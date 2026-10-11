# 04_config —— 关键配置

**对应提交项**：运行证据 →「关键配置」

## 必须放什么

| 文件 | 来源 |
|---|---|
| `profile.local.yaml` 的**脱敏副本** | AGH 工作区配置（**删除任何 Key/凭据**） |
| `bridge.example.json` 副本 | 桥接配置（串口号、波特率、限幅、指标口径、代价权重） |
| `firmware_params.md` | 固件改造后的关键常量：波特率 115200、心跳阈值 500ms、参数限幅表、摔倒阈值 50° |
| `env.md` | Node 版本、AGH 版本（`--help` 输出）、OS、串口驱动版本 |

## 纪律

- **绝不提交**：API Key、`.env`、AGH_HOME 内的会话文件、包含个人路径的配置。
- 提交前跑一遍：`grep -ri "sk-\|api_key\|Bearer " evidence/` 确认无泄漏。
