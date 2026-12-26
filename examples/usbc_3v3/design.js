const args = (typeof __CLI__ !== 'undefined' && __CLI__.args) || {};
const D = args.delay || 0;
const WD = args.wireDelay ?? D;
const LD = args.labelDelay ?? D;
const ND = args.ncDelay ?? D;
const TD = args.textDelay ?? D;
const projectId = (await eda.dmt_Project.getCurrentProjectInfo()).uuid;
const sch = (await eda.dmt_Schematic.getAllSchematicsInfo())[0];
const page = sch.page[0];
const id = { projectId, schematicName: sch.name, pageName: page.name };
const LIB = '0819f05c4eef4c71ace90d822a990e87';
const log = [];
const sleep = ms => new Promise(r => setTimeout(r, ms));
const progress = async msg => { log.push(msg); if (D>0) await sleep(D); };
if (args.startDelay) await sleep(args.startDelay);

const parts = [
  { d:'J1', name:'TYPE-C-31-M-12', x:200, y:330 },
  { d:'R1', name:'RMC06035.1K1%N', x:360, y:355 },
  { d:'R2', name:'RMC06035.1K1%N', x:360, y:295 },
  { d:'C1', name:'TCC0805X7R106K6R3FTM', x:500, y:450 },
  { d:'U1', name:'AMS1117-3.3', x:560, y:330 },
  { d:'C2', name:'TCC0805X7R106K6R3FTM', x:700, y:430 },
  { d:'LED1', name:'LED0603-W', x:760, y:260 },
  { d:'R3', name:'SY0603BD1KP', x:840, y:260 },
];

const prim = {};
for (const p of parts) {
  const res = await eda.sch_SourcePrimitiveComponent.add({ ...id, libraryUuid: LIB, name: p.name, x: p.x, y: p.y, designator: p.d, rotation: 0 });
  if (!res.ok) throw new Error('place '+p.d+': '+JSON.stringify(res.error));
  prim[p.d] = res.value.primitiveId;
  await progress('已放置器件 ' + p.d + ' (' + p.name + ')');
}

const wires = [
  // J1 left side
  { net:'GND',  line:[[165,385],[40,385]] },
  { net:'VBUS', line:[[165,375],[55,375],[55,340],[85,340]] },
  { net:'CC1',  line:[[165,355],[75,355]] },
  { net:'CC2',  line:[[165,295],[75,295]] },
  { net:'VBUS', line:[[165,285],[55,285],[55,310],[85,310]] },
  { net:'GND',  line:[[165,275],[65,275],[65,250],[95,250]] },
  // J1 EH shield -> GND
  { net:'GND',  line:[[235,305],[265,305]] },
  { net:'GND',  line:[[235,295],[265,295]] },
  { net:'GND',  line:[[235,285],[265,285]] },
  { net:'GND',  line:[[235,275],[265,275]] },
  { net:'GND',  line:[[265,275],[265,285]] },
  { net:'GND',  line:[[265,285],[265,295]] },
  { net:'GND',  line:[[265,295],[265,305]] },
  // R1 (CC1 pulldown)
  { net:'CC1',  line:[[340,355],[300,355]] },
  { net:'GND',  line:[[380,355],[420,355]] },
  // R2 (CC2 pulldown)
  { net:'CC2',  line:[[340,295],[300,295]] },
  { net:'GND',  line:[[380,295],[420,295]] },
  // U1 AMS1117-3.3
  { net:'VBUS', line:[[500,320],[465,320]] },
  { net:'GND',  line:[[500,340],[465,340]] },
  { net:'3V3',  line:[[500,330],[415,330]] },
  { net:'3V3',  line:[[610,330],[650,330]] },
  // C1 input cap
  { net:'VBUS', line:[[480,450],[440,450]] },
  { net:'GND',  line:[[520,450],[560,450]] },
  // C2 output cap
  { net:'3V3',  line:[[680,430],[640,430]] },
  { net:'GND',  line:[[720,430],[760,430]] },
  // LED + R3
  { net:'GND',  line:[[740,260],[700,260]] },
  { net:'LED_A',line:[[780,260],[820,260]] },
  { net:'3V3',  line:[[860,260],[900,260]] },
];
const labelPos = [
  { net:'GND',  x:40,  y:385 },
  { net:'VBUS', x:55,  y:340 },
  { net:'CC1',  x:75,  y:355 },
  { net:'CC2',  x:75,  y:295 },
  { net:'VBUS', x:55,  y:310 },
  { net:'GND',  x:65,  y:250 },
  { net:'GND',  x:265, y:305 },
  { net:'CC1',  x:300, y:355 },
  { net:'GND',  x:380, y:355 },
  { net:'CC2',  x:300, y:295 },
  { net:'GND',  x:380, y:295 },
  { net:'VBUS', x:465, y:320 },
  { net:'GND',  x:465, y:340 },
  { net:'3V3',  x:415, y:330 },
  { net:'3V3',  x:610, y:330 },
  { net:'VBUS', x:440, y:450 },
  { net:'GND',  x:520, y:450 },
  { net:'3V3',  x:640, y:430 },
  { net:'GND',  x:720, y:430 },
  { net:'GND',  x:700, y:260 },
  { net:'3V3',  x:860, y:260 },
];
for (const w of wires) {
  const r = await eda.sch_SourcePrimitiveWire.add({ ...id, line: w.line, net: w.net });
  if (!r.ok) throw new Error('wire: '+JSON.stringify(r.error));
  if (WD>0) await sleep(WD);
}
await progress('已绘制全部导线');
for (const l of labelPos) {
  const r = await eda.sch_SourcePrimitiveAttribute.addNetLabel({ ...id, net: l.net, x: l.x, y: l.y, rotation: 0 });
  if (!r.ok) throw new Error('label '+l.net+': '+JSON.stringify(r.error));
  if (LD>0) await sleep(LD);
}
await progress('已添加网络标签');

// mark NC pins on J1
const j1pins = await eda.sch_SourcePin.getGeometry({ ...id, primitiveId: prim.J1 });
if (!j1pins.ok) throw new Error('j1 pins');
const nc = ['B8','B7','A6','A7','B6','A8'];
for (const p of j1pins.value) {
  if (nc.includes(p.pinNumber)) {
    const r = await eda.sch_SourcePin.setNoConnect({ ...id, primitiveId: prim.J1, pinId: p.pinId, noConnect: true });
    if (!r.ok) throw new Error('nc '+p.pinNumber+': '+JSON.stringify(r.error));
    if (ND>0) await sleep(ND);
  }
}
await progress('已标记未使用引脚 No-Connect');

// title text
const t = await eda.sch_SourcePrimitiveText.add({ ...id, text: 'AI 设计：USB Type-C 5V → 3.3V 稳压指示板', x: 100, y: 540, rotation: 0 });
if (TD>0) await sleep(TD);
const t2 = await eda.sch_SourcePrimitiveText.add({ ...id, text: 'AI Agent 驱动嘉立创EDA专业版 · easyeda-cli-skill / Source API', x: 100, y: 515, rotation: 0 });
if (TD>0) await sleep(TD);
await progress('已添加图纸标题');

const persisted = await eda.sch_SourceDocument.waitForPersistReady({ projectId, timeoutMs: 60000 });
await eda.sch_Document.waitForAllDocsConsistent({ timeoutMs: 60000 }).catch(()=>null);
await sleep(1200);

// DRC
let drc = null;
try { drc = await eda.sch_Drc.check(false, false, true); } catch(e) { drc = 'ERR '+e.message; }

// netlist summary
const nlText = await eda.sch_Netlist.getNetlist('JLCEDA');
let nets = {};
try {
  const data = JSON.parse(nlText);
  for (const [k, c] of Object.entries(data.components || {})) {
    const d = c.props?.Designator || k;
    for (const [pn, pi] of Object.entries(c.pinInfoMap || {})) {
      const n = pi.net || '(NC)';
      if (!nets[n]) nets[n] = [];
      nets[n].push(d + '.' + pn + '(' + (pi.name||'') + ')');
    }
  }
} catch(e) { nets = { parseError: String(e) }; }

const tabId = page.uuid + '@' + projectId;
const zoom = await eda.dmt_EditorControl.zoomToAllPrimitives(tabId).catch(e=>String(e));
await sleep(500);
return { prim, persisted, log, drc, nets, zoom };
