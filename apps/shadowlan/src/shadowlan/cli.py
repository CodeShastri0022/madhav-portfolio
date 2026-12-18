"""Command-line interface.

shadowlan run ssl-strip
shadowlan run ssl-strip --defend hsts
shadowlan run dns-poison --defend port-randomisation --json
shadowlan matrix        # every attack against every single defence
"""

from __future__ import annotations

import argparse
import json

from .lab import SCENARIOS, Defences, run

DEFENCES = {
    "dai": "dai",
    "source-guard": "source_guard",
    "static-arp": "static_arp",
    "hsts": "hsts",
    "port-randomisation": "port_randomisation",
}


def _print(report) -> None:  # noqa: ANN001
    for e in report.events:
        print(f"t={e['t']:>5}  {e['who']:<9} {e['kind']:<6} {e['text']}")
    print()
    print(f"{report.level.upper()}: {report.outcome}")
    print(f"alerts raised: {report.alerts}")


def main(argv: list[str] | None = None) -> int:
    p = argparse.ArgumentParser(prog="shadowlan", description="Simulated LAN attack and defence lab.")
    sub = p.add_subparsers(dest="cmd", required=True)
    r = sub.add_parser("run", help="run one attack")
    r.add_argument("scenario", choices=SCENARIOS)
    r.add_argument("--defend", action="append", default=[], choices=sorted(DEFENCES))
    r.add_argument("--seed", type=int, default=7)
    r.add_argument("--json", action="store_true")
    sub.add_parser("matrix", help="every attack against each defence (stolen / exposed / safe)")
    args = p.parse_args(argv)

    if args.cmd == "run":
        d = Defences(**{DEFENCES[x]: True for x in args.defend})
        report = run(args.scenario, d, seed=args.seed)
        if args.json:
            print(json.dumps(report.to_dict(), indent=2))
        else:
            _print(report)
        return 0

    names = ["none", *sorted(DEFENCES)]
    print(f"{'attack':<11}" + "".join(f"{n:>20}" for n in names))
    for sc in SCENARIOS:
        row = []
        for n in names:
            d = Defences(**({DEFENCES[n]: True} if n != "none" else {}))
            row.append(run(sc, d).level)
        print(f"{sc:<11}" + "".join(f"{c:>20}" for c in row))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
