# 02_tool_chain —— 工具/设备调用链

**对应提交项**：运行证据 →「≥1 条工具/设备调用链」

## 必须放什么

一条**完整可追溯**的调用链，从智能体决策到物理执行再到数据回传：

```
AGH 规划文本
  → shell: node bridge/cli.js trial --backend serial --port COM5 --gains "..." --json
    → [slider,AngleKp,4] 等帧经 CH340 下发到 USART2
      → 固件 10ms 控制环 / 20Hz 遥测 T,...
        → bridge 解析 + 写入 runs/run_xxx.csv
          → 返回 metrics JSON 给 AGH
            → AGH 判断 → 下一轮
```

## 建议文件

| 文件 | 内容 |
|---|---|
| `chain_<日期>.md` | 上述链路的文字版，逐跳标注文件/命令/输出片段 |
| `trace_screenshot_*.png` | AGH Trace 视图截图（工具调用卡片 + 审批记录） |
| `serial_capture_*.txt` | 串口助手原始抓包（证明下行帧与上行遥测真实存在） |
| `logs/trial_*.json` | 桥接层留存的单次实验 JSON |

> 提示：串口抓包是最有说服力的"设备接口"证据——评委能看到 `[slider,...]` 真的发出去、
> `T,...` 真的收回来。
