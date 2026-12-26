// 由 LLM 输出的 Circuit Spec 驱动的单路 USB-C 5V LED 指示灯板
// 运行（桌面 CLI，空白工程）：
//   lceda-pro invoke --session <SID> --code-file single_led.js --args '{"spec":{...}}' --timeout 120000
const args = (typeof __CLI__ !== 'undefined' && __CLI__.args) || {};
const spec = args.spec || {};
if (spec.led_count !== 1) throw new Error('this template expects led_count=1, got ' + spec.led_count);

const info = await eda.dmt_Project.getCurrentProjectInfo();
const projectId = info.uuid;
const sch = (await eda.dmt_Schematic.getAllSchematicsInfo())[0];
const page = sch.page[0];
const id = { projectId, schematicName: sch.name, pageName: page.name };
const tab = await eda.dmt_EditorControl.openDocument(page.uuid);
await eda.dmt_EditorControl.waitForDocumentReady(page.uuid, 30000);
await eda.dmt_EditorControl.activateDocument(tab).catch(() => {});
const LIB = '0819f05c4eef4c71ace90d822a990e87';
const prim = {};
const addPart = async (p) => {
  const res = await eda.sch_SourcePrimitiveComponent.add({ ...id, libraryUuid: LIB, name: p.name, x: p.x, y: p.y, designator: p.d, rotation: p.rotation || 0 });
  if (!res.ok) throw new Error('place ' + p.d + ': ' + JSON.stringify(res.error));
  prim[p.d] = res.value.primitiveId;
};
await addPart({ d: 'J1', name: spec.connector || 'TYPE-C-31-M-12', x: 200, y: 330 });
await addPart({ d: 'R1', name: 'RMC06035.1K1%N', x: 360, y: 355 });
await addPart({ d: 'R2', name: 'RMC06035.1K1%N', x: 360, y: 295 });
await addPart({ d: 'LED1', name: 'LED0603-W', x: 560, y: 120 });
await addPart({ d: 'R3', name: 'SY0603BD1KP', x: 640, y: 120 });

const wires = [
  { net: 'GND', line: [[165, 385], [40, 385]] }, { net: 'VBUS', line: [[165, 375], [55, 375], [55, 340], [85, 340]] },
  { net: 'CC1', line: [[165, 355], [75, 355]] }, { net: 'CC2', line: [[165, 295], [75, 295]] },
  { net: 'VBUS', line: [[165, 285], [55, 285], [55, 310], [85, 310]] }, { net: 'GND', line: [[165, 275], [65, 275], [65, 250], [95, 250]] },
  { net: 'GND', line: [[235, 305], [265, 305]] }, { net: 'GND', line: [[235, 295], [265, 295]] }, { net: 'GND', line: [[235, 285], [265, 285]] }, { net: 'GND', line: [[235, 275], [265, 275]] },
  { net: 'GND', line: [[265, 275], [265, 285]] }, { net: 'GND', line: [[265, 285], [265, 295]] }, { net: 'GND', line: [[265, 295], [265, 305]] },
  { net: 'CC1', line: [[340, 355], [300, 355]] }, { net: 'GND', line: [[380, 355], [420, 355]] },
  { net: 'CC2', line: [[340, 295], [300, 295]] }, { net: 'GND', line: [[380, 295], [420, 295]] },
  { net: 'GND', line: [[540, 120], [500, 120]] }, { net: 'LED_A', line: [[580, 120], [620, 120]] }, { net: 'VBUS', line: [[660, 120], [700, 120]] }
];
const labels = [
  { net: 'GND', x: 40, y: 385 }, { net: 'VBUS', x: 55, y: 340 }, { net: 'CC1', x: 75, y: 355 }, { net: 'CC2', x: 75, y: 295 },
  { net: 'VBUS', x: 55, y: 310 }, { net: 'GND', x: 65, y: 250 }, { net: 'GND', x: 265, y: 305 }, { net: 'CC1', x: 300, y: 355 },
  { net: 'GND', x: 420, y: 355 }, { net: 'CC2', x: 300, y: 295 }, { net: 'GND', x: 420, y: 295 },
  { net: 'GND', x: 500, y: 120 }, { net: 'LED_A', x: 600, y: 120 }, { net: 'VBUS', x: 700, y: 120 }
];
for (const w of wires) {
  const r = await eda.sch_SourcePrimitiveWire.add({ ...id, line: w.line, net: w.net });
  if (!r.ok) throw new Error('wire ' + JSON.stringify(r.error));
}
for (const l of labels) {
  const r = await eda.sch_SourcePrimitiveAttribute.addNetLabel({ ...id, net: l.net, x: l.x, y: l.y, rotation: 0 });
  if (!r.ok) throw new Error('label ' + JSON.stringify(r.error));
}
const j1pins = await eda.sch_SourcePin.getGeometry({ ...id, primitiveId: prim.J1 });
if (j1pins.ok) {
  const nc = ['B8', 'B7', 'A6', 'A7', 'B6', 'A8'];
  for (const p of j1pins.value) {
    if (nc.includes(p.pinNumber)) await eda.sch_SourcePin.setNoConnect({ ...id, primitiveId: prim.J1, pinId: p.pinId, noConnect: true });
  }
}
await eda.sch_SourcePrimitiveText.add({ ...id, text: spec.project_name || 'USB-C 5V LED 指示灯板', x: 100, y: 500, rotation: 0 });
await eda.sch_SourceDocument.waitForPersistReady({ projectId, timeoutMs: 90000 });
await eda.sch_Document.waitForAllDocsConsistent({ timeoutMs: 90000 }).catch(() => null);
await new Promise((r) => setTimeout(r, 1500));
const schDrc = await eda.sch_Drc.check(false, false, true);

// PCB
const pcb = (await eda.dmt_Pcb.getAllPcbsInfo())[0];
const ptab = await eda.dmt_EditorControl.openDocument(pcb.uuid);
await eda.dmt_EditorControl.waitForDocumentReady(pcb.uuid, 30000);
await eda.dmt_EditorControl.activateDocument(ptab).catch(() => {});
await eda.pcb_Document.importChanges(undefined, true);
await new Promise((r) => setTimeout(r, 2500));
const ids = await eda.pcb_PrimitiveComponent.getAllPrimitiveId();
const comps = await eda.pcb_PrimitiveComponent.get(ids);
const byDes = {};
for (const c of comps || []) byDes[c.designator] = c;
const pos = { J1: [500, 900], R1: [850, 1050], R2: [850, 750], LED1: [1350, 950], R3: [1600, 950] };
for (const [des, [x, y]] of Object.entries(pos)) {
  const c = byDes[des];
  if (!c) throw new Error('missing ' + des);
  await eda.pcb_PrimitiveComponent.modify(c.primitiveId, { x, y });
}
const poly = eda.pcb_MathPolygon.createPolygon([100, 100, 'L', 2100, 100, 2100, 1400, 100, 1400, 100, 100]);
await eda.pcb_PrimitivePolyline.create('', 11, poly, 10, false);
await eda.pcb_PrimitiveString.create(3, 1100, 1250, spec.project_name || 'USB-C 5V LED 指示灯板', 'default', 70, 7, 5, 0, false, 0, false, false);
await new Promise((r) => setTimeout(r, 1200));
const routing = await eda.pcb_Document.autoRouting();
await new Promise((r) => setTimeout(r, 2000));
await eda.pcb_Document.save?.();
const pcbDrc = await eda.pcb_Drc.check(true, false, true);
const nets = await eda.pcb_Net.getAllNetsName();
// 激活原理图读网表
await eda.dmt_EditorControl.activateDocument(tab).catch(() => {});
await new Promise((r) => setTimeout(r, 800));
const data = JSON.parse(await eda.sch_Netlist.getNetlist('JLCEDA'));
const pins = {};
for (const c of Object.values(data.components || {})) {
  const d = c.props?.Designator;
  if (!d) continue;
  pins[d] = {};
  for (const p of Object.values(c.pinInfoMap || {})) pins[d][String(p.number)] = p.net || null;
}
return { spec, schDrc, pins, pcb: { comps: (comps || []).length, routing, drc: pcbDrc, nets } };
