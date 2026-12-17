"""Command-line interface.

    signalpost enqueue --db relay.db --to https://example.com/hook --key r-42 --json '{"text": "hi"}'
    signalpost run --db relay.db [--once]
    signalpost audit --db relay.db
    signalpost requeue --db relay.db msg_...

The signing secret is read from the SIGNALPOST_SECRET environment variable,
never from a flag, so it does not end up in shell history or `ps` output.
"""

from __future__ import annotations

import argparse
import json
import os
import sys
import time

from .relay import Relay, RelayConfig
from .store import Store


def _secret() -> bytes:
    value = os.environ.get("SIGNALPOST_SECRET", "")
    if len(value) < 32:
        sys.exit("SIGNALPOST_SECRET must be set to at least 32 characters")
    return value.encode()


def main(argv: list[str] | None = None) -> int:
    p = argparse.ArgumentParser(prog="signalpost", description=__doc__.splitlines()[0])
    sub = p.add_subparsers(dest="cmd", required=True)

    e = sub.add_parser("enqueue", help="store a message for delivery")
    e.add_argument("--db", required=True)
    e.add_argument("--to", required=True, help="https destination URL")
    e.add_argument("--key", required=True, help="idempotency key (same key = same message)")
    e.add_argument("--json", required=True, help="JSON body")

    r = sub.add_parser("run", help="deliver due messages")
    r.add_argument("--db", required=True)
    r.add_argument("--once", action="store_true", help="one pass, then exit")
    r.add_argument("--interval", type=float, default=2.0)
    r.add_argument("--allow-http", action="store_true", help="testing only")
    r.add_argument("--allow-private", action="store_true", help="testing only: permits SSRF targets")

    a = sub.add_parser("audit", help="verify the audit log hash chain")
    a.add_argument("--db", required=True)

    q = sub.add_parser("requeue", help="retry a dead-lettered message")
    q.add_argument("--db", required=True)
    q.add_argument("id")

    args = p.parse_args(argv)
    store = Store(args.db)
    try:
        if args.cmd == "enqueue":
            body = json.dumps(json.loads(args.json), separators=(",", ":")).encode()
            msg_id, created = store.enqueue(args.to, body, args.key, time.time())
            print(f"{msg_id} {'queued' if created else 'already queued (same key)'}")
        elif args.cmd == "run":
            cfg = RelayConfig(secret=_secret(), allow_http=args.allow_http, allow_private=args.allow_private)
            relay = Relay(store, cfg)
            while True:
                counts = relay.run_once()
                if any(counts.values()):
                    print(" ".join(f"{k}={v}" for k, v in counts.items()), flush=True)
                if args.once:
                    break
                time.sleep(args.interval)
        elif args.cmd == "audit":
            broken = store.verify_audit()
            rows = len(store.audit_rows())
            if broken is None:
                print(f"audit chain intact ({rows} entries)")
            else:
                print(f"audit chain BROKEN at entry {broken}")
                return 1
        elif args.cmd == "requeue":
            store.requeue(args.id, time.time())
            print(f"{args.id} requeued")
    finally:
        store.close()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
