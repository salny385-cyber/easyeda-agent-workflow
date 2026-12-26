# easyeda-agent-workflow

> AI Agent + 嘉立创EDA专业版（JLCEDA Pro）官方自动化 API：从自然语言/结构化电路需求，到可编辑、可验收的原理图与 PCB。

![福满新春 · USB-C 福字 LED 灯板 PCB](media/fuzi_led_pcb.jpg)

## 演示视频

B 站（1 分 10 秒）：https://www.bilibili.com/video/BV1n6Sjz9E3a/ （话题：嘉立创EDA AI生态热身赛）

## 项目解决什么问题

用 AI 做硬件原型，常见做法只停留在“生成说明/代码/网表文本”，很难证明结果真的能放进 EDA、真的电气连通、真的能通过 DRC。
这个项目让 Agent **直接操作嘉立创EDA专业版**（桌面端 CLI 或 Web 编辑器），并且每一步都用 EDA 自身的网表、DRC 与自动布线结果做闭环验收。

## 工作流

```mermaid
flowchart LR
  A[自然语言 / JSON 电路需求] --> B[Circuit Spec JSON]
  B --> C[Agent 编排与原理图脚本]
  C --> D[JLCEDA Pro Source API<br/>器件/导线/网络标签/NC]
  D --> E[网表 Netlist + 原理图 DRC]
  E --> F[PCB 导入变更 + 器件布局]
  F --> G[板框 / 丝印 / 自动布线]
  G --> H[PCB DRC + 验收报告]
```

## 已验证的核心能力

- **原理图自动生成**：按位号批量放置官方库器件（Type-C、0603 电阻、0603 LED 等），绘制多段导线与网络标签，自动标记 NC 引脚，写入图纸标题。
- **网表自证**：通过 `sch_Netlist.getNetlist('JLCEDA')` 检查每条支路的真实网络连接，不依赖“看起来连上了”。
- **PCB 自动落地**：`pcb_Document.importChanges()` 从原理图导入变更；`pcb_PrimitiveComponent.modify()` 精确定位；板框、丝印文字/图形、自动布线、DRC 全部由 API 完成。
- **双运行环境**：同一套 `eda.*` 语义既可在离线桌面端 `lceda-pro invoke` 运行，也可通过 Chrome CDP 注入 `pro.lceda.cn` Web 编辑器的 `_EXTAPI_ROOT_` 运行。
- **可运行验收测试**：`tests/verify_fuzi_led.py` 对活动工程执行 64 项断言（网表 + 原理图 DRC + PCB 器件数/网络数 + PCB DRC）。

## 测试案例

| # | 案例 | 验证内容 | 当前结果 |
| --- | --- | --- | --- |
| T1 | USB Type-C 5V → 3.3V 稳压指示板（`examples/usbc_3v3/design.js` + `examples/incremental_mod/layout_pcb.js`） | 桌面端 CLI 建原理图、AMS1117 + 电容 + 双 LED 指示、PCB 布局布线 | 10 器件 / 7 网络全部布通，PCB DRC 0 |
| T2 | 福满新春 · USB-C 福字 LED 灯板（`examples/fuzi_led/design.js`） | Web 端全流程：原理图 → PCB → 丝印 → 自动布线 → DRC | **64/64 断言 PASS，16/16 网络布通，0 DRC 违规** |
| T3 | 增量改版：新增第二路 3.3V 指示 LED2 + R4（`examples/incremental_mod/apply_sch.js`） | 在已有工程上局部增改、保留既有网络、重新布局布线与 DRC | **11/11 断言 PASS，7/7 网络布通，PCB DRC 0** |

### T2 结果证据

- 原理图：J1（TYPE-C-31-M-12）+ R1/R2（5.1kΩ CC 下拉）+ 12 路 `R3–R14 (1kΩ) → LED1–LED12`
- 网表：`VBUS` 14 个引脚、`GND` 20 个引脚、`CC1/CC2` 各 2 个、`LED_1…LED_12` 各 2 个；J1 未用脚全部 NC
- 原理图 DRC：0 违规
- PCB：27 个器件、16 个网络；自动布线 16/16 成功；PCB DRC 0 致命错误 / 0 错误 / 0 警告
- 丝印：中央大“福”字、“福满新春 · 2027”、“新年快乐”、“AI × 嘉立创EDA”

原理图截图：`media/fuzi_led_schematic.png`；PCB 截图/封面：`media/fuzi_led_pcb.jpg`。

## 快速开始

### 1. 准备环境

- Python 3.10+，`playwright`（`pip install playwright`）
- 一个已登录嘉立创EDA账号的 Chrome，开启远程调试并打开 `pro.lceda.cn` 编辑器，例如：

```bash
chrome --remote-debugging-port=9224 --user-data-dir=/path/to/profile https://pro.lceda.cn/editor
```

- 或者在桌面端运行官方 CLI：`lceda-pro open --path <工程.eprj3> --no-headless`（使用返回的 `sessionId`）。

### 2. 运行验收测试（对已打开的福字灯板工程）

```bash
python tests/verify_fuzi_led.py --cdp http://127.0.0.1:9224
# PASS 64 checks, FAIL 0
```

### 3. 在空白工程中从零生成（T2）

```bash
python tests/verify_fuzi_led.py --cdp http://127.0.0.1:9224 --run-design
```

> 注意：`design.js` 假设工程为空白（没有同名位号）；若要重复运行，请先新建空白工程或清理原器件/导线/网络标签。

### 4. 桌面端运行 T1（USB-C 5V→3.3V 稳压板）

```bash
run(){ env -u ELECTRON_RUN_AS_NODE ./lceda-pro "$@" 2>/dev/null; }
run invoke --session <SESSION_ID> --code-file examples/usbc_3v3/design.js --timeout 60000
```

## 目录结构

```
agent/eda_bridge.py              # Web CDP / 桌面 CLI 统一桥接
examples/fuzi_led/design.js      # T2：福字 LED 灯板全流程生成脚本
examples/usbc_3v3/design.js      # T1：USB-C 5V→3.3V 稳压板原理图脚本
examples/incremental_mod/        # T3：增量改版（原理图增改 + PCB 布局布线）
examples/model_spec/             # 模型解析 Circuit Spec → 单路 LED 指示灯板（Qwen 验证）
agent/model_query.py             # OpenAI-compatible 模型需求解析与校验
tests/verify_fuzi_led.py         # T2 可运行验收测试（64 项断言）
tests/verify_incremental_mod.py  # T3 可运行验收测试（11 项断言，CLI 会话）
docs/ACCEPTANCE.md               # 目标验收表与证据
docs/MODEL_COMPAT.md             # 模型厂商兼容性验证记录
SKILL.md                         # 给 AI Agent 的 EDA 操作技能说明
media/                           # 截图与封面
```

## 当前进度 / Roadmap

- [x] T2 福字 LED 灯板全流程自动化（原理图/PCB/丝印/自动布线/DRC）
- [x] T2 可运行验收测试 64/64 PASS
- [x] 发布开源工程（立创开源硬件平台：`福满新春 · USB-C 供电福字 LED 灯板`）
- [x] T1 PCB 布局布线与 DRC（10 器件 / 7 网络布通 / 0 违规）
- [x] T3 增量改版测试案例（`tests/verify_incremental_mod.py`，11/11 PASS）
- [x] 模型厂商接入验证：阿里云通义千问 Qwen2.5-VL-7B-Instruct（本地）已完成，见 docs/MODEL_COMPAT.md
- [ ] 追加第二家模型厂商验证（智谱 GLM / DeepSeek，可选加强）
- [x] 60s+ 演示视频（B 站 1:10，带 #嘉立创EDA AI生态热身赛 话题）：https://www.bilibili.com/video/BV1n6Sjz9E3a/

## 参与活动

- 嘉立创EDA AI 驱动硬件开发工具生态热身赛 · AI Agent 赛道
- 福满新春 · USB-C 供电福字 LED 灯板（立创开源硬件平台，MIT License）

## License

MIT
