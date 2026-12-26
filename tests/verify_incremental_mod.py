#!/usr/bin/env python3
"""Runnable acceptance test for the T3 incremental modification example.

Drives an offline JLCEDA Pro desktop session through `lceda-pro invoke` and checks:
  * schematic: 10 components, LED2/R4 新增支路连接正确, 无 DRC error（允许既有 attribute warning）
  * PCB: 10 components, 7 nets, DRC 0 violations

Usage:
  python tests/verify_incremental_mod.py --session <SESSION_ID>
  (可选 --cli 指定 lceda-pro 可执行文件路径)
"""
from __future__ import annotations

import argparse
import json
import subprocess
import sys
from pathlib import Path

DEFAULT_CLI = "/tmp/kilo/task/lceda/app/lceda-pro/lceda-pro"

CHECK_JS = r"""
  const sch=(await eda.dmt_Schematic.getAllSchematicsInfo())[0];
  const page=sch.page[0];
  const tab=await eda.dmt_EditorControl.openDocument(page.uuid);
  await eda.dmt_EditorControl.waitForDocumentReady(page.uuid,30000);
  await eda.dmt_EditorControl.activateDocument(tab).catch(()=>{});
  await eda.sch_Document.waitForAllDocsConsistent({timeoutMs:60000}).catch(()=>{});
  await new Promise(r=>setTimeout(r,1200));
  const schDrc=await eda.sch_Drc.check(false,false,true);
  const data=JSON.parse(await eda.sch_Netlist.getNetlist('JLCEDA'));
  const pins={};
  for(const c of Object.values(data.components||{})){
    const d=c.props?.Designator; if(!d) continue; pins[d]={};
    for(const p of Object.values(c.pinInfoMap||{})) pins[d][String(p.number)]=p.net||null;
  }
  const pcb=(await eda.dmt_Pcb.getAllPcbsInfo())[0];
  const ptab=await eda.dmt_EditorControl.openDocument(pcb.uuid);
  await eda.dmt_EditorControl.waitForDocumentReady(pcb.uuid,30000);
  await eda.dmt_EditorControl.activateDocument(ptab).catch(()=>{});
  await new Promise(r=>setTimeout(r,1200));
  const ids=await eda.pcb_PrimitiveComponent.getAllPrimitiveId();
  const nets=await eda.pcb_Net.getAllNetsName();
  const pcbDrc=await eda.pcb_Drc.check(true,false,true);
  return {schDrc, pins, pcb:{comps:(ids||[]).length,nets:nets||[],drc:pcbDrc}};
"""


def invoke(cli: str, session: str, code: str, timeout: int = 90000):
    result = subprocess.run(
        [cli, "invoke", "--session", session, "--code", code, "--timeout", str(timeout)],
        capture_output=True, text=True, timeout=timeout / 1000 + 20,
        env={"PATH": "/usr/bin:/bin", "HOME": "/home/salny", "ELECTRON_RUN_AS_NODE": "", "DISPLAY": ":97"},
    )
    text = result.stdout.strip()
    start = text.find("{")
    if start < 0:
        raise RuntimeError(f"no json from lceda-pro: stdout={result.stdout[:200]!r} stderr={result.stderr[:200]!r}")
    data = json.loads(text[start:])
    if not data.get("ok"):
        raise RuntimeError(json.dumps(data)[:500])
    return data.get("value")


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--session", required=True)
    ap.add_argument("--cli", default=DEFAULT_CLI)
    args = ap.parse_args()
    res = invoke(args.cli, args.session, CHECK_JS)
    failures: list[str] = []
    checks: list[str] = []

    def check(cond: bool, label: str) -> None:
        (checks if cond else failures).append(label)

    sch_drc = res.get("schDrc") or []
    errors = [e for e in sch_drc if isinstance(e, dict) and e.get("type") in ("error", "fatalError")]
    check(len(errors) == 0, "schematic DRC has 0 errors (warnings allowed)")
    pins = res.get("pins") or {}
    check(len(pins) == 10, "schematic has 10 components (8 original + LED2 + R4)")
    check(pins.get("LED2", {}).get("1") == "GND", "LED2.1(K) is on GND")
    check(pins.get("LED2", {}).get("2") == "LED_A2", "LED2.2(A) is on LED_A2")
    check(pins.get("R4", {}).get("1") == "LED_A2", "R4.1 is on LED_A2")
    check(pins.get("R4", {}).get("2") == "3V3", "R4.2 is on 3V3")
    check(pins.get("LED1", {}).get("1") == "GND" and pins.get("LED1", {}).get("2") == "LED_A", "existing LED1 branch preserved")
    check(pins.get("R3", {}).get("1") == "LED_A" and pins.get("R3", {}).get("2") == "3V3", "existing R3 branch preserved")

    pcb = res.get("pcb") or {}
    check(pcb.get("comps") == 10, "PCB has 10 components")
    check(len(set(pcb.get("nets") or [])) == 7, "PCB has 7 nets")
    check(pcb.get("drc") == [], "PCB DRC has 0 violations")

    print(f"PASS {len(checks)} checks, FAIL {len(failures)}")
    for f in failures:
        print("  FAIL:", f)
    return 1 if failures else 0


if __name__ == "__main__":
    raise SystemExit(main())
