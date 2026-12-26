#!/usr/bin/env python3
"""Minimal bridge for driving JLCEDA Pro with an AI Agent.

Two back-ends are supported:
  * web    - the pro.lceda.cn web editor opened in Chrome with remote debugging
  * cli    - the offline desktop client (`lceda-pro invoke --session ... --code-file ...`)

Both expose the same `eda.*` automation API (Source primitives, netlist, DRC,
PCB layout/auto-routing).  See SKILL.md for the full list of verified APIs.
"""
from __future__ import annotations

import json
import subprocess
from pathlib import Path
from typing import Any


class WebEdaBridge:
    def __init__(self, cdp_url: str = "http://127.0.0.1:9224", url_part: str = "pro.lceda.cn"):
        from playwright.sync_api import sync_playwright

        self._pw = sync_playwright().start()
        self._browser = self._pw.chromium.connect_over_cdp(cdp_url)
        self.page = None
        for ctx in self._browser.contexts:
            for pg in ctx.pages:
                if url_part in pg.url:
                    self.page = pg
        if self.page is None:
            raise RuntimeError(f"no page containing {url_part!r} found at {cdp_url}")

    def evaluate(self, expression: str) -> Any:
        return self.page.evaluate(expression)

    def run_script(self, script_path: str | Path) -> Any:
        """Run a design script (top-level await, `eda` injected) in the web editor."""
        code = Path(script_path).read_text(encoding="utf-8")
        wrapped = "(async()=>{const eda=window._EXTAPI_ROOT_;if(!eda)throw new Error('JLCEDA Pro web editor API not found');\n" + code + "\n})()"
        return self.page.evaluate(wrapped)

    def close(self) -> None:
        try:
            self._pw.stop()
        except Exception:
            pass


class CliEdaBridge:
    def __init__(self, session_id: str, cli_path: str = "/tmp/kilo/task/lceda/app/lceda-pro/lceda-pro"):
        self.session_id = session_id
        self.cli_path = cli_path

    def run_script(self, script_path: str | Path, timeout: int = 120000) -> Any:
        out = subprocess.run(
            [self.cli_path, "invoke", "--session", self.session_id, "--code-file", str(script_path), "--timeout", str(timeout)],
            capture_output=True,
            text=True,
            timeout=timeout / 1000 + 15,
            env={**__import__("os").environ, "ELECTRON_RUN_AS_NODE": "", "DISPLAY": ":97"},
        )
        # The CLI prints a JSON object; tolerate noise before the first '{'
        text = out.stdout.strip()
        start = text.find("{")
        if start < 0:
            raise RuntimeError(f"lceda-pro returned no JSON: {out.stdout[:300]} {out.stderr[:300]}")
        data = json.loads(text[start:])
        if not data.get("ok"):
            raise RuntimeError(json.dumps(data)[:500])
        return data.get("value")
