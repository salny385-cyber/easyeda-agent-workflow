# 模型厂商兼容性验证

> 比赛要求：AI Agent 赛道须接入模型，至少验证一家全球模型厂商；每验证一家如实记录模型名称、版本、输入样例、预期结果、实际输出、运行命令与结果。
> 未实际跑通的组合不会写成“已验证”。

## 已验证厂商

### 阿里云（通义千问） / Qwen2.5-VL-7B-Instruct（Q4_K_M，本地 llama.cpp Vulkan 推理）

- **模型文件**：`/data/llm/models/qwen2.5-vl-7b/Qwen2.5-VL-7B-Instruct-Q4_K_M.gguf`（多模态 Qwen2.5-VL-7B-Instruct）
- **接入方式**：本地 OpenAI-compatible 服务（`/home/salny/vsc/tools/local-vlm/serve.sh`，`http://127.0.0.1:8090`）
- **Agent 中的职责**：把自然语言电路需求解析为结构化 Circuit Spec JSON；后续原理图/PCB 生成与验收由确定性 EDA API 脚本完成。
- **输入样例**：
  > 帮我设计一块 USB Type-C 5V 供电的单路 LED 指示灯板，用 0603 白色 LED，CC1/CC2 各用 5.1k 下拉电阻，LED 串 1k 限流电阻。
- **预期结果**：JSON 包含 `project_name / connector / supply_voltage / led_count / led_color / led_package / cc_pulldown / led_resistor`，且 `connector=TYPE-C-31-M-12`、`led_count=1`、`led_package=0603`、`cc_pulldown=5.1k`、`led_resistor=1k`。
- **实际输出**（原始模型输出经 `json` 提取，保存为 `examples/model_spec/qwen_single_led_spec.json`）：

```json
{
  "project_name": "USB Type-C 5V 单路 LED 指示灯板",
  "connector": "TYPE-C-31-M-12",
  "supply_voltage": "5V",
  "led_count": 1,
  "led_color": "white",
  "led_package": "0603",
  "cc_pulldown": "5.1k",
  "led_resistor": "1k"
}
```

- **运行命令**：

```bash
# 1. 启动本地模型服务
bash /home/salny/vsc/tools/local-vlm/serve.sh &
# 2. 需求解析 + 校验（PASS 后写出 spec）
python agent/model_query.py --base-url http://127.0.0.1:8090 --model qwen2.5-vl-7b \
  --out examples/model_spec/qwen_single_led_spec.json
# 3. 用 spec 驱动嘉立创EDA生成原理图 + PCB 并验收
lceda-pro invoke --session <SID> --code-file examples/model_spec/single_led.js \
  --args "$(python3 - <<'PY'
import json; print(json.dumps({'spec': json.load(open('examples/model_spec/qwen_single_led_spec.json'))}, ensure_ascii=False))
PY
)" --timeout 120000
```

- **模型输出校验**：`agent/model_query.py` → `VALIDATION: PASS`
- **EDA 验收结果**（在全新空白工程中运行 `examples/model_spec/single_led.js`）：

| 检查项 | 结果 |
| --- | --- |
| 原理图 DRC | `[]`（0 违规） |
| 器件 | J1、R1、R2、LED1、R3 共 5 个 |
| 网表 | J1.A4B9/B4A9→VBUS；J1.A1B12/B1A12→GND；J1.A5↔R1.1→CC1；J1.B5↔R2.1→CC2；R3.1↔LED1.2→LED_A；R3.2→VBUS；R1.2/R2.2/LED1.1→GND；J1 未用脚 NC |
| PCB | 5 器件、5 网络；自动布线 5/5 成功；PCB DRC `[]`（0 违规） |

- **验证结论**：该模型可稳定完成“需求→Circuit Spec”解析；与 EDA 脚本配合后得到可验收的原理图与 PCB。

## 待验证 / 计划中

| 厂商 | 模型 / 版本 | 接入方式 | 状态 |
| --- | --- | --- | --- |
| 智谱 AI | GLM-4-Flash 或同系列 | 官方 OpenAI-compatible API | ⏳ 待申请 API Key |
| DeepSeek | deepseek-chat | 官方 API | ⏳ 可选 |

> 说明：同一套 `agent/model_query.py` 只需改 `--base-url` 与 `--model` 即可验证其他 OpenAI-compatible 厂商；验证后在此追加真实输出与命令。
