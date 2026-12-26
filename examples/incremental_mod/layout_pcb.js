const pcb = (await eda.dmt_Pcb.getAllPcbsInfo())[0];
const tab = await eda.dmt_EditorControl.openDocument(pcb.uuid);
await eda.dmt_EditorControl.waitForDocumentReady(pcb.uuid, 30000);
await eda.dmt_EditorControl.activateDocument(tab).catch(() => {});
let ids = await eda.pcb_PrimitiveComponent.getAllPrimitiveId();
let comps = await eda.pcb_PrimitiveComponent.get(ids);
if (!comps || !comps.length) {
  await eda.pcb_Document.importChanges(undefined, true);
  await new Promise((r) => setTimeout(r, 2500));
  ids = await eda.pcb_PrimitiveComponent.getAllPrimitiveId();
  comps = await eda.pcb_PrimitiveComponent.get(ids);
}
const byDes = {};
for (const c of comps || []) byDes[c.designator] = c;
const pos = {
  J1: [500, 1000], R1: [800, 1150], R2: [800, 850],
  C1: [1150, 1400], U1: [1550, 1000], C2: [1950, 1300],
  R3: [1950, 850], LED1: [2250, 850], R4: [1950, 550], LED2: [2250, 550]
};
const missing = [];
for (const [des, [x, y]] of Object.entries(pos)) {
  const c = byDes[des];
  if (!c) { missing.push(des); continue; }
  await eda.pcb_PrimitiveComponent.modify(c.primitiveId, { x, y });
}
// board outline 100..2700 x 100..1900 (mil)
const poly = eda.pcb_MathPolygon.createPolygon([100, 100, 'L', 2700, 100, 2700, 1900, 100, 1900, 100, 100]);
await eda.pcb_PrimitivePolyline.create('', 11, poly, 10, false);
await eda.pcb_PrimitiveString.create(3, 1400, 1780, 'USB-C 5V → 3.3V 稳压指示板 · T3 增量改版', 'default', 80, 8, 5, 0, false, 0, false, false);
await new Promise((r) => setTimeout(r, 1200));
const routing = await eda.pcb_Document.autoRouting();
await new Promise((r) => setTimeout(r, 2000));
await eda.pcb_Document.save?.();
const drc = await eda.pcb_Drc.check(true, false, true);
const nets = await eda.pcb_Net.getAllNetsName();
return { comps: Object.keys(byDes).length, missing, routing, drcCount: drc.length, drc: drc.slice(0, 5), nets };
