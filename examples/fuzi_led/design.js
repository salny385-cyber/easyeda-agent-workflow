// 福满新春 · USB-C 供电福字 LED 灯板
// 运行环境：嘉立创EDA专业版（桌面 CLI invoke 或 Web 编辑器 _EXTAPI_ROOT_ 桥接）
// 作用：在空白工程中自动生成原理图（Type-C 5V + 5.1k CC + 12 路 LED + 每路 1k 限流）、
//       布局 PCB、绘制丝印、自动布线并运行 DRC 检查。
const info = await eda.dmt_Project.getCurrentProjectInfo();
const projectId = info.uuid;
const sch = (await eda.dmt_Schematic.getAllSchematicsInfo())[0];
const page = sch.page[0];
const id = { projectId, schematicName: sch.name, pageName: page.name };
const LIB = '0819f05c4eef4c71ace90d822a990e87';
const prim = {};
const addPart = async (p) => {
  const res = await eda.sch_SourcePrimitiveComponent.add({
    ...id, libraryUuid: LIB, name: p.name, x: p.x, y: p.y, designator: p.d, rotation: p.rotation || 0
  });
  if (!res.ok) throw new Error('place ' + p.d + ': ' + JSON.stringify(res.error));
  prim[p.d] = res.value.primitiveId;
};

// ---- 1. 原理图：J1 + CC 下拉 + 12 路 LED ----
await addPart({ d: 'J1', name: 'TYPE-C-31-M-12', x: 200, y: 330 });
await addPart({ d: 'R1', name: 'RMC06035.1K1%N', x: 360, y: 355 });
await addPart({ d: 'R2', name: 'RMC06035.1K1%N', x: 360, y: 295 });

const wires = [
  { net: 'GND', line: [[165, 385], [40, 385]] },
  { net: 'VBUS', line: [[165, 375], [55, 375], [55, 340], [85, 340]] },
  { net: 'CC1', line: [[165, 355], [75, 355]] },
  { net: 'CC2', line: [[165, 295], [75, 295]] },
  { net: 'VBUS', line: [[165, 285], [55, 285], [55, 310], [85, 310]] },
  { net: 'GND', line: [[165, 275], [65, 275], [65, 250], [95, 250]] },
  { net: 'GND', line: [[235, 305], [265, 305]] },
  { net: 'GND', line: [[235, 295], [265, 295]] },
  { net: 'GND', line: [[235, 285], [265, 285]] },
  { net: 'GND', line: [[235, 275], [265, 275]] },
  { net: 'GND', line: [[265, 275], [265, 285]] },
  { net: 'GND', line: [[265, 285], [265, 295]] },
  { net: 'GND', line: [[265, 295], [265, 305]] },
  { net: 'CC1', line: [[340, 355], [300, 355]] },
  { net: 'GND', line: [[380, 355], [420, 355]] },
  { net: 'CC2', line: [[340, 295], [300, 295]] },
  { net: 'GND', line: [[380, 295], [420, 295]] }
];
const labels = [
  { net: 'GND', x: 40, y: 385 }, { net: 'VBUS', x: 55, y: 340 }, { net: 'CC1', x: 75, y: 355 }, { net: 'CC2', x: 75, y: 295 },
  { net: 'VBUS', x: 55, y: 310 }, { net: 'GND', x: 65, y: 250 }, { net: 'GND', x: 265, y: 305 }, { net: 'CC1', x: 300, y: 355 },
  { net: 'GND', x: 380, y: 355 }, { net: 'CC2', x: 300, y: 295 }, { net: 'GND', x: 380, y: 295 }
];

let n = 0;
const rows = [100, 220, 340, 460];
const cols = [520, 700, 880];
for (const y of rows) {
  for (const xr of cols) {
    n++;
    const xl = xr + 70;
    await addPart({ d: 'R' + (n + 2), name: 'SY0603BD1KP', x: xr, y: y });
    await addPart({ d: 'LED' + n, name: 'LED0603-W', x: xl, y: y, rotation: 180 });
    wires.push({ net: 'LED_' + n, line: [[xr + 20, y], [xl - 20, y]] });
    wires.push({ net: 'VBUS', line: [[xr - 40, y], [xr - 20, y]] });
    wires.push({ net: 'GND', line: [[xl + 20, y], [xl + 40, y]] });
    labels.push({ net: 'VBUS', x: xr - 40, y: y });
    labels.push({ net: 'GND', x: xl + 40, y: y });
  }
}
for (const w of wires) {
  const r = await eda.sch_SourcePrimitiveWire.add({ ...id, line: w.line, net: w.net });
  if (!r.ok) throw new Error('wire ' + JSON.stringify(w) + ': ' + JSON.stringify(r.error));
}
for (const l of labels) {
  const r = await eda.sch_SourcePrimitiveAttribute.addNetLabel({ ...id, net: l.net, x: l.x, y: l.y, rotation: 0 });
  if (!r.ok) throw new Error('label ' + JSON.stringify(l) + ': ' + JSON.stringify(r.error));
}
const j1pins = await eda.sch_SourcePin.getGeometry({ ...id, primitiveId: prim.J1 });
if (j1pins.ok) {
  const nc = ['B8', 'B7', 'A6', 'A7', 'B6', 'A8'];
  for (const p of j1pins.value) {
    if (nc.includes(p.pinNumber)) {
      await eda.sch_SourcePin.setNoConnect({ ...id, primitiveId: prim.J1, pinId: p.pinId, noConnect: true });
    }
  }
}
await eda.sch_SourcePrimitiveText.add({ ...id, text: '福满新春 · USB-C 供电福字 LED 灯板', x: 100, y: 560, rotation: 0 });
await eda.sch_SourcePrimitiveText.add({ ...id, text: 'Type-C 5V → 12 路白色 LED（每路独立 1kΩ 限流）· 嘉立创EDA 专业版', x: 100, y: 535, rotation: 0 });
await eda.sch_SourceDocument.waitForPersistReady({ projectId, timeoutMs: 90000 });
await eda.sch_Document.waitForAllDocsConsistent({ timeoutMs: 90000 }).catch(() => null);

// ---- 2. PCB：从原理图导入、布局、板框、丝印、自动布线 ----
const pcb = (await eda.dmt_Pcb.getAllPcbsInfo())[0];
const tab = await eda.dmt_EditorControl.openDocument(pcb.uuid);
await eda.dmt_EditorControl.waitForDocumentReady(pcb.uuid, 30000);
await eda.dmt_EditorControl.activateDocument(tab).catch(() => {});
await eda.pcb_Document.importChanges(undefined, true);
await new Promise((r) => setTimeout(r, 2500));

const ids = await eda.pcb_PrimitiveComponent.getAllPrimitiveId();
const comps = await eda.pcb_PrimitiveComponent.get(ids);
const byDes = {};
for (const c of comps || []) byDes[c.designator] = c;
const pos = {
  J1: [1500, 430], R1: [1150, 820], R2: [1850, 820],
  LED1: [800, 2450], LED2: [1500, 2450], LED3: [2200, 2450],
  LED4: [2500, 1950], LED5: [2500, 1500], LED6: [2500, 1050],
  LED7: [2200, 700], LED8: [1500, 650], LED9: [800, 700],
  LED10: [500, 1050], LED11: [500, 1500], LED12: [500, 1950],
  R3: [800, 2230], R4: [1500, 2230], R5: [2200, 2230],
  R6: [2280, 1950], R7: [2280, 1500], R8: [2280, 1050],
  R9: [1980, 700], R10: [1280, 650], R11: [580, 700],
  R12: [720, 1050], R13: [720, 1500], R14: [720, 1950]
};
for (const [des, [x, y]] of Object.entries(pos)) {
  const c = byDes[des];
  if (!c) throw new Error('missing component ' + des);
  await eda.pcb_PrimitiveComponent.modify(c.primitiveId, { x, y });
}
const outline = eda.pcb_MathPolygon.createPolygon([100, 100, 'L', 2900, 100, 2900, 2900, 100, 2900, 100, 100]);
await eda.pcb_PrimitivePolyline.create('', 11, outline, 10, false);
const texts = [
  [1500, 1500, '福', 1100, 30, 5],
  [1500, 2750, '福满新春 · 2027', 180, 18, 5],
  [450, 300, 'AI × 嘉立创EDA', 90, 10, 2],
  [2550, 300, '新年快乐', 100, 10, 8]
];
for (const [x, y, txt, size, lw, align] of texts) {
  await eda.pcb_PrimitiveString.create(3, x, y, txt, 'default', size, lw, align, 0, false, 0, false, false);
}
const routing = await eda.pcb_Document.autoRouting();
await new Promise((r) => setTimeout(r, 2000));
await eda.pcb_Document.save?.();
return { project: info.friendlyName, schematicPrims: Object.keys(prim).length, routing, drc: await eda.pcb_Drc.check(true, false, true) };
