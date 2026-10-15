# AutoTune-Bot私人开发与归档

2026-10-15：当前项目转为二阶倒立摆仿真PID AI调参助手。实车路线已退休，817个旧文件保存在 archive/vehicle-retired-20261015/（含SHA256清单）；DSH原测试目录保留但不再参与当前流程。

此仓库保存项目开发过程、个人准备材料与历史实现。对外工程版本使用独立的AutoTune-Bot仓库。

| 目录 | 内容 |
|---|---|
| project/ | 2026-10-11整理前的完整项目快照，含原始文档和验证数据 |
| archive/versions/4b060bd/ | 原首次提交的代码和文档，仅归档、不作为当前运行入口 |
| archive/source-snapshots/ | 实验各阶段完整源码ZIP，保持原字节 |
| archive/runtime/ | 历史runs，包括重复冒烟和排障记录 |
| internal/reviews/ | DS讨论、网页导出、内部审查和发布准备材料 |
| personal/planning/ | 报名、赛事研究、个人方案及协作准备 |
| personal/workspace/ | 原工作区导航、结构说明和本机部署报告 |
| development/simulation/ | 当前仿真PID AI助手开发入口；可运行工程为相邻autotune-public |
| submission/20261015/ | 私人报名信息、成员声明、视频与公开内容材料；不进入对外仓库 |
| internal/reviews/release-20261015/ | 收尾检查、ZIP打包工具、解压复现记录、Git同步与当前官网规程记录 |
| .agh/skills/pid-tuning/ | 当前仿真工程导航，指向公开可运行工程 |
| archive/snapshot-manifest.json | 整理前文件的原始SHA-256及归档位置 |

API密钥、登录令牌、本机配置、state及缓存不入库。文本中的凭据字段和个人路径脱敏；原始快照散列与脱敏后的文本散列可能不同。完整源码ZIP没有改写。原Git提交仍保留于仓库历史。

公开版本的实验数据不删失败记录，历史复现提供必要模块。整理报告与发布审查保存在 `internal/publication/`；旧会话误脱敏片段的数据库恢复副本保存在 `internal/reviews/recovered-sessions/`，不覆盖原快照。两仓库的推送以及对外仓库的公开操作均需项目所有者确认。
