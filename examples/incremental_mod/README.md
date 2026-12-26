# T3 增量改版：为 USB-C 3.3V 稳压板新增第二路指示灯

1. `apply_sch.js`：在已有原理图中增量添加 LED2 + R4（1kΩ），新增 `LED_A2` 导线与 `GND`/`3V3` 网络标签，不改动既有器件。
2. `layout_pcb.js`：导入原理图变更到 PCB，摆放 10 个器件（J1、R1、R2、C1、U1、C2、LED1、R3、LED2、R4），绘制板框与丝印，运行自动布线。

运行（桌面端离线会话）：

```bash
lceda-pro invoke --session <SESSION_ID> --code-file apply_sch.js --timeout 60000
lceda-pro invoke --session <SESSION_ID> --code-file layout_pcb.js --timeout 120000
python tests/verify_incremental_mod.py --session <SESSION_ID>
```

实测结果：原理图 10 器件、0 error（1 条既有 warning）；PCB 10 器件 / 7 网络，自动布线 7/7，PCB DRC 0；`verify_incremental_mod.py` 输出 `PASS 11 checks, FAIL 0`。
