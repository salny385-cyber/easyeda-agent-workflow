# easyeda-agent SKILL

> 给 AI Agent 的嘉立创EDA专业版（JLCEDA Pro）操作说明。所有 API 均在 Web 编辑器 `window._EXTAPI_ROOT_`（V4.1.140）与离线桌面端 `lceda-pro invoke` 中同名可用。

## 1. 获取图页标识

```js
const info = await eda.dmt_Project.getCurrentProjectInfo();
const sch = (await eda.dmt_Schematic.getAllSchematicsInfo())[0];
const page = sch.page[0];
const id = { projectId: info.uuid, schematicName: sch.name, pageName: page.name };
```

写/读画布前先激活图页：

```js
const tab = await eda.dmt_EditorControl.openDocument(page.uuid);
await eda.dmt_EditorControl.waitForDocumentReady(page.uuid, 30000);
await eda.dmt_EditorControl.activateDocument(tab).catch(() => {});
```

## 2. 原理图 Source API（推荐，异步落盘）

系统库 UUID：`0819f05c4eef4c71ace90d822a990e87`（官方基础库）。

```js
// 放置器件（返回 primitiveId）
const r = await eda.sch_SourcePrimitiveComponent.add({
  ...id, libraryUuid: LIB, name: 'TYPE-C-31-M-12',
  x: 200, y: 330, designator: 'J1', rotation: 0
});
if (!r.ok) throw new Error(JSON.stringify(r.error));

// 导线
await eda.sch_SourcePrimitiveWire.add({ ...id, line: [[165, 275], [65, 275]], net: 'GND' });
// 网络标签
await eda.sch_SourcePrimitiveAttribute.addNetLabel({ ...id, net: 'GND', x: 40, y: 385, rotation: 0 });
// 文本
await eda.sch_SourcePrimitiveText.add({ ...id, text: '标题', x: 100, y: 560, rotation: 0 });
// NC 引脚
const pins = await eda.sch_SourcePin.getGeometry({ ...id, primitiveId: primId });
await eda.sch_SourcePin.setNoConnect({ ...id, primitiveId: primId, pinId: pin.pinId, noConnect: true });
```

- 坐标单位：原理图 `10 mil`。
- 已验证器件：`TYPE-C-31-M-12`、`RMC06035.1K1%N`（5.1kΩ 0603）、`SY0603BD1KP`（1kΩ 0603）、`LED0603-W`（0603 白色 LED，含封装）、`AMS1117-3.3`、`TCC0805X7R106K6R3FTM`。
- **LED 极性**：`LED0603-W` 旋转 0° 时左 K（1 脚）右 A（2 脚）；`rotation: 180` 后左 A 右 K。务必用网表确认 `LED.x.2(A)` 接限流电阻、`LED.x.1(K)` 接 GND。
- 若 `update()` 只传局部字段可能丢失 Device 绑定（DRC 报 MISSDEVICE）；需要改旋转时建议删除后按 `rotation` 重新 `add`。

## 3. 写后验收（必须）

```js
await eda.sch_SourceDocument.waitForPersistReady({ projectId, timeoutMs: 90000 });
await eda.sch_Document.waitForAllDocsConsistent({ timeoutMs: 90000 });

// 原理图 DRC
const schDrc = await eda.sch_Drc.check(false, false, true);      // [] = 无违规
// 网表（JSON 字符串；需先激活原理图页）
const txt = await eda.sch_Netlist.getNetlist('JLCEDA');
const data = JSON.parse(txt);
// data.components[*].props.Designator / pinInfoMap[*].{number,name,net}
```

## 4. PCB 全流程 API

```js
const pcb = (await eda.dmt_Pcb.getAllPcbsInfo())[0];
const tab = await eda.dmt_EditorControl.openDocument(pcb.uuid);
await eda.dmt_EditorControl.waitForDocumentReady(pcb.uuid, 30000);
await eda.dmt_EditorControl.activateDocument(tab).catch(() => {});

// 从原理图导入变更（force=true 跳过确认、自动全量导入）
await eda.pcb_Document.importChanges(undefined, true);
await new Promise(r => setTimeout(r, 2500));

// 定位器件
const ids = await eda.pcb_PrimitiveComponent.getAllPrimitiveId();
const comps = await eda.pcb_PrimitiveComponent.get(ids);
const c = comps.find(x => x.designator === 'LED1');
await eda.pcb_PrimitiveComponent.modify(c.primitiveId, { x: 800, y: 2450 });

// 板框（layer 11 = Board Outline；polygon 必须同步调用，不要 await createPolygon）
const poly = eda.pcb_MathPolygon.createPolygon([100,100,'L',2900,100,2900,2900,100,2900,100,100]);
await eda.pcb_PrimitivePolyline.create('', 11, poly, 10, false);

// 顶层丝印文字（layer 3 = Top Silkscreen；font='default'，align 5=居中）
await eda.pcb_PrimitiveString.create(3, 1500, 1500, '福', 'default', 1100, 30, 5, 0, false, 0, false, false);

// 自动布线 + DRC
const routing = await eda.pcb_Document.autoRouting(); // {success, successNetsCount, totalNetsCount, failedNets}
await eda.pcb_Document.save?.();
const pcbDrc = await eda.pcb_Drc.check(true, false, true); // [] = 无违规
```

- PCB 坐标单位：`mil`（1mm ≈ 39.37mil）。层 ID：1=顶层铜，2=底层铜，3=顶层丝印，4=底层丝印，11=板框。

## 5. 常见坑

1. `getAllPrimitiveId()` / `getAll()` 不接收 `{projectId,...}`；无参调用即可，否则返回空数组。
2. `pcb_MathPolygon.createPolygon()` 是同步返回对象；若 `await` 会得到 `undefined`。
3. `sch_Primitive*` 的删除/计数依赖当前激活的图页；先 `openDocument` + `activateDocument`。
4. 原理图 DRC 中出现 `MISSDEVICE/MISSFOOTPRINT` 多为器件被局部 `update` 破坏；用 `lib_Device.search()` 确认器件带 footprint，必要时重新 `add`。
5. 同一位号不可重复放置（`DUPLICATE_DESIGNATOR`）；重跑脚本前需要清理原器件或换空白工程。
