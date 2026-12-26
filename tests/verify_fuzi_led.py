#!/usr/bin/env python3
"""Runnable acceptance test for the 福满新春 USB-C 福字 LED 灯板 example.

It drives a live JLCEDA Pro web editor (Chrome CDP) through agent/eda_bridge.py and
checks the schematic netlist, schematic DRC, PCB component count/net list and PCB DRC.

Usage:
  python tests/verify_fuzi_led.py --cdp http://127.0.0.1:9224
  python tests/verify_fuzi_led.py --cdp http://127.0.0.1:9224 --run-design
"""
from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from agent.eda_bridge import WebEdaBridge  # noqa: E402

ACTIVATE_SCH = r"""
(async()=>{
  const eda=window._EXTAPI_ROOT_;
  const sch=(await eda.dmt_Schematic.getAllSchematicsInfo())[0];
  const page=sch.page[0];
  const tab=await eda.dmt_EditorControl.openDocument(page.uuid);
  await eda.dmt_EditorControl.waitForDocumentReady(page.uuid,30000);
  await eda.dmt_EditorControl.activateDocument(tab).catch(()=>{});
  await eda.sch_Document.waitForAllDocsConsistent({timeoutMs:60000}).catch(()=>{});
  await new Promise(r=>setTimeout(r,1500));
  const txt=await eda.sch_Netlist.getNetlist('JLCEDA');
  const drc=await eda.sch_Drc.check(false,false,true);
  return {netlist: txt, drc};
})()
"""

ACTIVATE_PCB = r"""
(async()=>{
  const eda=window._EXTAPI_ROOT_;
  const pcb=(await eda.dmt_Pcb.getAllPcbsInfo())[0];
  const tab=await eda.dmt_EditorControl.openDocument(pcb.uuid);
  await eda.dmt_EditorControl.waitForDocumentReady(pcb.uuid,30000);
  await eda.dmt_EditorControl.activateDocument(tab).catch(()=>{});
  await new Promise(r=>setTimeout(r,1500));
  const ids=await eda.pcb_PrimitiveComponent.getAllPrimitiveId();
  const nets=await eda.pcb_Net.getAllNetsName();
  const drc=await eda.pcb_Drc.check(true,false,true);
  return {componentCount: (ids||[]).length, nets: nets||[], drc};
})()
"""


def build_pin_map(netlist: dict) -> dict[str, dict[str, dict]]:
    out: dict[str, dict[str, dict]] = {}
    for comp in (netlist.get("components") or {}).values():
        props = comp.get("props") or {}
        des = props.get("Designator")
        if not des:
            continue
        out[des] = {str(pin.get("number")): pin for pin in (comp.get("pinInfoMap") or {}).values()}
    return out


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--cdp", default="http://127.0.0.1:9224")
    ap.add_argument("--run-design", action="store_true", help="run examples/fuzi_led/design.js first (use on an empty project)")
    args = ap.parse_args()

    bridge = WebEdaBridge(args.cdp)
    failures: list[str] = []
    checks: list[str] = []

    def check(cond: bool, label: str) -> None:
        if cond:
            checks.append(label)
        else:
            failures.append(label)

    try:
        if args.run_design:
            res = bridge.run_script(ROOT / "examples/fuzi_led/design.js")
            print("design script result:", json.dumps(res, ensure_ascii=False)[:300])

        sch = bridge.evaluate(ACTIVATE_SCH)
        drc = sch.get("drc")
        check(isinstance(drc, list) and len(drc) == 0, "schematic DRC has 0 violations")
        netlist = json.loads(sch["netlist"])
        pins = build_pin_map(netlist)

        for i in range(1, 13):
            r = pins.get(f"R{i + 2}", {})
            led = pins.get(f"LED{i}", {})
            check(r.get("1", {}).get("net") == "VBUS", f"R{i + 2}.1 is on VBUS")
            check(r.get("2", {}).get("net") == f"LED_{i}", f"R{i + 2}.2 is on LED_{i}")
            check(led.get("2", {}).get("net") == f"LED_{i}", f"LED{i}.2(A) is on LED_{i}")
            check(led.get("1", {}).get("net") == "GND", f"LED{i}.1(K) is on GND")

        j1 = pins.get("J1", {})
        check(j1.get("A4B9", {}).get("net") == "VBUS" and j1.get("B4A9", {}).get("net") == "VBUS", "J1 VBUS pins")
        check(j1.get("A1B12", {}).get("net") == "GND" and j1.get("B1A12", {}).get("net") == "GND", "J1 GND pins")
        check(j1.get("A5", {}).get("net") == "CC1", "J1 CC1 pin")
        check(j1.get("B5", {}).get("net") == "CC2", "J1 CC2 pin")
        for nc in ["B8", "B7", "A6", "A7", "B6", "A8"]:
            check(not j1.get(nc, {}).get("net"), f"J1.{nc} is No-Connect")
        check(pins.get("R1", {}).get("1", {}).get("net") == "CC1" and pins.get("R1", {}).get("2", {}).get("net") == "GND", "R1 is 5.1k CC1 pulldown")
        check(pins.get("R2", {}).get("1", {}).get("net") == "CC2" and pins.get("R2", {}).get("2", {}).get("net") == "GND", "R2 is 5.1k CC2 pulldown")

        pcb = bridge.evaluate(ACTIVATE_PCB)
        check(pcb.get("componentCount") == 27, "PCB has 27 components (J1, R1-R14, LED1-LED12)")
        check(len(set(pcb.get("nets") or [])) == 16, "PCB has 16 routed nets")
        check(isinstance(pcb.get("drc"), list) and len(pcb["drc"]) == 0, "PCB DRC has 0 violations")
    finally:
        bridge.close()

    print(f"PASS {len(checks)} checks, FAIL {len(failures)}")
    for f in failures:
        print("  FAIL:", f)
    return 1 if failures else 0


if __name__ == "__main__":
    raise SystemExit(main())
