const info = await eda.dmt_Project.getCurrentProjectInfo();
const projectId = info.uuid;
const sch = (await eda.dmt_Schematic.getAllSchematicsInfo())[0];
const page = sch.page[0];
const id = { projectId, schematicName: sch.name, pageName: page.name };
const tab = await eda.dmt_EditorControl.openDocument(page.uuid);
await eda.dmt_EditorControl.waitForDocumentReady(page.uuid, 30000);
await eda.dmt_EditorControl.activateDocument(tab).catch(() => {});
const LIB = '0819f05c4eef4c71ace90d822a990e87';
// 增量改版：新增第二路 3.3V 电源指示灯（LED2 + R4 1k）
const r1 = await eda.sch_SourcePrimitiveComponent.add({ ...id, libraryUuid: LIB, name: 'LED0603-W', x: 760, y: 160, designator: 'LED2', rotation: 0 });
if (!r1.ok) throw new Error('LED2 ' + JSON.stringify(r1.error));
const r2 = await eda.sch_SourcePrimitiveComponent.add({ ...id, libraryUuid: LIB, name: 'SY0603BD1KP', x: 840, y: 160, designator: 'R4', rotation: 0 });
if (!r2.ok) throw new Error('R4 ' + JSON.stringify(r2.error));
const wires = [
  { net: 'GND', line: [[740, 160], [700, 160]] },
  { net: 'LED_A2', line: [[780, 160], [820, 160]] },
  { net: '3V3', line: [[860, 160], [900, 160]] }
];
for (const w of wires) {
  const r = await eda.sch_SourcePrimitiveWire.add({ ...id, line: w.line, net: w.net });
  if (!r.ok) throw new Error('wire ' + JSON.stringify(r.error));
}
for (const l of [{ net: 'GND', x: 700, y: 160 }, { net: '3V3', x: 860, y: 160 }]) {
  const r = await eda.sch_SourcePrimitiveAttribute.addNetLabel({ ...id, net: l.net, x: l.x, y: l.y, rotation: 0 });
  if (!r.ok) throw new Error('label ' + JSON.stringify(r.error));
}
await eda.sch_SourceDocument.waitForPersistReady({ projectId, timeoutMs: 90000 });
await eda.sch_Document.waitForAllDocsConsistent({ timeoutMs: 90000 }).catch(() => null);
await new Promise((r) => setTimeout(r, 1500));
const drc = await eda.sch_Drc.check(false, false, true);
const data = JSON.parse(await eda.sch_Netlist.getNetlist('JLCEDA'));
const pins = {};
for (const [k, c] of Object.entries(data.components || {})) {
  const d = c.props?.Designator || k;
  pins[d] = {};
  for (const [pn, pi] of Object.entries(c.pinInfoMap || {})) pins[d][pn] = pi.net || '(NC)';
}
return { drc, compCount: Object.keys(pins).length, LED2: pins.LED2, R4: pins.R4, LED1: pins.LED1, R3: pins.R3 };
