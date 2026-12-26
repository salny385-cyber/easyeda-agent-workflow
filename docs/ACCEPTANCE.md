# 目标验收表与证据

> 对照「嘉立创EDA AI 驱动硬件开发工具生态热身赛」官方交付要求，持续更新。

## 官方要求

| 要求 | 状态 | 证据 / 说明 |
| --- | --- | --- |
| GitHub 公开仓库 | ✅ | https://github.com/salny385-cyber/easyeda-agent-workflow |
| 中文 README | ✅ | `README.md`、`SKILL.md` |
| 目标验收表 | ✅ | 本文件 |
| 连续 Commit 记录 | 🔄 | 按功能分批提交，持续更新 |
| ≥3 个可运行测试案例 | ✅ | T1、T2、T3 均已跑通 |
| 验收报告（网表/DRC/布线） | ✅ T1/T2/T3 | 见下；T2 `verify_fuzi_led.py` 64 PASS / 0 FAIL；T3 `verify_incremental_mod.py` 11 PASS / 0 FAIL |
| 至少 1～2 家模型厂商验证并记录 | ✅ 1 家 | 阿里云通义千问 Qwen2.5-VL-7B-Instruct（本地），见 `docs/MODEL_COMPAT.md`；输出→EDA→DRC 全通过 |
| ≥60 秒演示视频 + B站话题 | ✅ | B站 1:10：https://www.bilibili.com/video/BV1n6Sjz9E3a/ （标签/话题：嘉立创EDA AI生态热身赛；声明：含AI生成内容） |
| 开源作品发布（oshwhub） | ✅ | 福满新春 · USB-C 供电福字 LED 灯板（MIT，已提交发布） |

## T2 福满新春 · USB-C 福字 LED 灯板

**验收命令**

```bash
python tests/verify_fuzi_led.py --cdp http://127.0.0.1:9224
# PASS 64 checks, FAIL 0
```

**原理图验收（EDA 自身网表 / DRC）**

| 检查项 | 结果 |
| --- | --- |
| 原理图 DRC | 0 违规 |
| VBUS | 14 个引脚：J1.A4B9 / J1.B4A9 + R3–R14 的 1 脚 |
| GND | 20 个引脚：J1 的 4×EH + A1B12 + B1A12 + R1/R2 2 脚 + LED1–LED12 的 1 脚（K） |
| CC1 / CC2 | 各 2 个：J1.A5↔R1.1，J1.B5↔R2.1（R1/R2 为 5.1kΩ 下拉） |
| LED_1…LED_12 | 每条支路 2 个引脚：`R(i+2).2 ↔ LEDi.2(A)`；`LEDi.1(K) ↔ GND` |
| J1 未用脚 | B8/B7/A6/A7/B6/A8 全部 No-Connect |

**PCB 验收**

| 检查项 | 结果 |
| --- | --- |
| 器件数量 | 27（J1、R1–R14、LED1–LED12） |
| 网络数量 | 16（VBUS、GND、CC1、CC2、LED_1…LED_12） |
| 自动布线 | 16/16 网络布通，failedNets=[] |
| PCB DRC | 0 致命错误 / 0 错误 / 0 警告 |
| 板框 | 100..2900 mil 方形板框（约 71.1mm × 71.1mm） |
| 丝印 | 大“福”字、福满新春 · 2027、新年快乐、AI × 嘉立创EDA |
| 截图 | `media/fuzi_led_pcb.jpg`、`media/fuzi_led_schematic.png` |

## T1 USB-C 5V → 3.3V 稳压指示板

- 脚本：`examples/usbc_3v3/design.js`（原理图，桌面端 `lceda-pro invoke` 运行）；PCB 布局布线见 `examples/incremental_mod/layout_pcb.js`。
- 内容：TYPE-C-31-M-12 + R1/R2 5.1k CC + AMS1117-3.3 + 输入/输出 10µF + 两路电源指示 LED（LED1/R3、LED2/R4 1k 限流）；J1 未用脚 NC。
- PCB：方形板框 100..2700 × 100..1900 mil；10 器件 / 7 网络（GND、VBUS、3V3、CC1、CC2、LED_A、LED_A2）；自动布线 7/7 成功；PCB DRC 0。

## T3 增量改版：新增第二路 3.3V 指示 LED

**验收命令**

```bash
python tests/verify_incremental_mod.py --session <lceda-pro SESSION_ID>
# PASS 11 checks, FAIL 0
```

| 检查项 | 结果 |
| --- | --- |
| 增量内容 | 在原 USB-C 3.3V 稳压板原理图上新增 LED2 + R4（1kΩ），导线 `LED_A2` 与网络标签 `GND` / `3V3` |
| 既有支路保持 | LED1.1(K)=GND、LED1.2(A)=LED_A、R3.1=LED_A、R3.2=3V3 |
| 新增支路 | LED2.1(K)=GND、LED2.2(A)=LED_A2、R4.1=LED_A2、R4.2=3V3 |
| 原理图 DRC | 0 error（保留 1 条既有 ATTRMATCHCODE warning） |
| PCB | 10 器件、7 网络；自动布线 7/7 成功；PCB DRC 0 |

## 待补充

- [x] 模型兼容性验证（Qwen2.5-VL-7B-Instruct 已通过；GLM/DeepSeek 可选追加）
- [x] 演示视频（1:10）：https://www.bilibili.com/video/BV1n6Sjz9E3a/
