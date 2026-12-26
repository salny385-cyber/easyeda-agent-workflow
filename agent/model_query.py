#!/usr/bin/env python3
"""Ask an OpenAI-compatible model to parse a circuit requirement into a JSON spec.

Verified with local Qwen2.5-VL-7B-Instruct (llama.cpp Vulkan server, port 8090).
"""
from __future__ import annotations

import argparse
import json
import re
import sys
import urllib.request

PROMPT = """你是硬件电路设计 Agent 的需求解析器。请只输出严格 JSON（无 Markdown、无解释），从下面的自然语言需求中提取参数：
"{requirement}"
JSON 字段：
{{"project_name": "字符串", "connector": "TYPE-C-31-M-12", "supply_voltage": "5V", "led_count": 整数, "led_color": "white", "led_package": "0603", "cc_pulldown": "5.1k", "led_resistor": "1k"}}"""

REQUIRED = ["project_name", "connector", "supply_voltage", "led_count", "led_color", "led_package", "cc_pulldown", "led_resistor"]
EXPECTED = {
    "connector": "TYPE-C-31-M-12",
    "supply_voltage": "5V",
    "led_count": 1,
    "led_color": "white",
    "led_package": "0603",
    "cc_pulldown": "5.1k",
    "led_resistor": "1k",
}


def query(base_url: str, model: str, prompt: str, timeout: int = 180) -> str:
    payload = {"model": model, "messages": [{"role": "user", "content": prompt}], "temperature": 0.1, "max_tokens": 300}
    req = urllib.request.Request(base_url.rstrip("/") + "/v1/chat/completions", data=json.dumps(payload).encode(), headers={"Content-Type": "application/json"})
    data = json.load(urllib.request.urlopen(req, timeout=timeout))
    return data["choices"][0]["message"]["content"]


def parse_and_validate(text: str) -> tuple[dict | None, list[str]]:
    m = re.search(r"\{[\s\S]*\}", text)
    if not m:
        return None, ["no JSON object found"]
    try:
        spec = json.loads(m.group(0))
    except Exception as e:
        return None, [f"invalid JSON: {e}"]
    errs = [f"missing field {k}" for k in REQUIRED if k not in spec]
    for k, v in EXPECTED.items():
        if k in spec and spec[k] != v:
            errs.append(f"{k}={spec[k]!r}, expected {v!r}")
    return spec, errs


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--base-url", default="http://127.0.0.1:8090")
    ap.add_argument("--model", default="qwen2.5-vl-7b")
    ap.add_argument("--requirement", default="帮我设计一块 USB Type-C 5V 供电的单路 LED 指示灯板，用 0603 白色 LED，CC1/CC2 各用 5.1k 下拉电阻，LED 串 1k 限流电阻。")
    ap.add_argument("--out", default="")
    args = ap.parse_args()
    text = query(args.base_url, args.model, PROMPT.format(requirement=args.requirement))
    print("RAW OUTPUT:\n" + text)
    spec, errs = parse_and_validate(text)
    if spec is not None and args.out:
        open(args.out, "w", encoding="utf-8").write(json.dumps(spec, ensure_ascii=False, indent=2))
    print("SPEC:", json.dumps(spec, ensure_ascii=False))
    print("VALIDATION:", "PASS" if not errs else "FAIL " + "; ".join(errs))
    return 0 if not errs else 1


if __name__ == "__main__":
    raise SystemExit(main())
