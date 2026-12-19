#!/usr/bin/env bash
# Runs the database rules on a throwaway local Postgres 16 (no Supabase account needed).
# Usage: bash tps-ltd/supabase/tests/run.sh   (needs initdb/pg_ctl/psql on PATH; do not run as root)
set -euo pipefail
here="$(cd "$(dirname "$0")/.." && pwd)"
tmp="$(mktemp -d)"; port=55439
trap 'pg_ctl -D "$tmp/data" stop -m immediate >/dev/null 2>&1 || true; rm -rf "$tmp"' EXIT
initdb -D "$tmp/data" -U postgres -A trust >/dev/null
pg_ctl -D "$tmp/data" -o "-p $port -k $tmp -c listen_addresses=''" -l "$tmp/log" start >/dev/null
createdb -h "$tmp" -p $port -U postgres tk
P="psql -h $tmp -p $port -U postgres -d tk -q -v ON_ERROR_STOP=1"
for f in tests/shim.sql schema.sql commerce.sql select.sql directory.sql; do $P -f "$here/$f" >/dev/null 2>&1 || { echo "FAILED loading $f"; $P -f "$here/$f"; exit 1; }; done
psql -h "$tmp" -p $port -U postgres -d tk -q -f "$here/tests/flow.sql" > "$tmp/flow.out" 2>&1 || true
psql -h "$tmp" -p $port -U postgres -d tk -q -f "$here/tests/panel.sql" > "$tmp/panel.out" 2>&1 || true
cat "$tmp/flow.out" "$tmp/panel.out" | grep -v '^CONTEXT\|^SQL statement\|^PL/pgSQL\|^    \|^DETAIL'
# Every "(expect error)" line must be followed by an ERROR, and nothing else may error.
python3 - "$tmp/flow.out" "$tmp/panel.out" <<'PY'
import sys
bad = 0
for path in sys.argv[1:]:
    lines = [l for l in open(path).read().splitlines() if l.strip() and not l.startswith(("CONTEXT", "SQL statement", "PL/pgSQL", "    ", "DETAIL"))]
    for i, l in enumerate(lines):
        expect = "expect error" in l
        nxt = lines[i + 1] if i + 1 < len(lines) else ""
        if expect and "ERROR" not in nxt: print("NOT REFUSED:", l); bad += 1
        if "ERROR" in l and "expect error" not in (lines[i - 1] if i else ""): print("UNEXPECTED:", l); bad += 1
print("ALL CHECKS PASSED" if not bad else f"{bad} PROBLEM(S)")
sys.exit(1 if bad else 0)
PY
