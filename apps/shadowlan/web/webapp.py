"""Glue between the browser page and the shadowlan package (its code runs unchanged)."""

from __future__ import annotations

import json

from shadowlan import __version__
from shadowlan.lab import SCENARIOS, Defences
from shadowlan.lab import run as run_lab

FIELDS = ("dai", "source_guard", "static_arp", "hsts", "port_randomisation")


def run(scenario: str, defences_json: str, seed: int = 7) -> str:
    on = json.loads(defences_json or "{}")
    d = Defences(**{k: bool(on.get(k)) for k in FIELDS})
    report = run_lab(scenario, d, seed=int(seed)).to_dict()
    report["version"] = __version__
    return json.dumps(report)


def matrix() -> str:
    cols = ["none", *FIELDS]
    rows = {}
    for s in SCENARIOS:
        rows[s] = {c: run_lab(s, Defences(**({c: True} if c != "none" else {}))).level for c in cols}
    return json.dumps({"cols": cols, "rows": rows})
