"""Glue between the browser page and the signalpost package.

Every scenario runs the package's own code unchanged: Store, Relay, sign,
verify, ReplayGuard and check_destination. Only two things are simulated,
because a browser tab cannot open raw sockets: the network (a transport
function that hands the request to an in-page receiver) and DNS (a fixed
table of answers). The clock is simulated so a 3-hour retry schedule plays
out instantly.
"""

from __future__ import annotations

import json
import random

from signalpost import __version__
from signalpost.relay import Relay, RelayConfig
from signalpost.signing import ReplayGuard, SignatureError, verify
from signalpost.store import Store
from signalpost.urlguard import UnsafeDestinationError, check_destination

SECRET = b"demo-secret-for-the-browser-page-only-0001"
T0 = 1_797_000_000.0

DNS = {
    "hooks.madhav.example": ["93.184.216.34"],
    "metadata.attacker.example": ["169.254.169.254"],
    "localhost": ["127.0.0.1", "::1"],
    "intranet.attacker.example": ["10.0.0.12"],
    "cgnat.attacker.example": ["100.64.3.7"],
    "mapped.attacker.example": ["::ffff:127.0.0.1"],
    "mixed.attacker.example": ["93.184.216.34", "192.168.1.1"],
}


def resolver(host: str, port: int) -> list[str]:
    if host not in DNS:
        raise OSError("NXDOMAIN")
    return DNS[host]


class Clock:
    def __init__(self) -> None:
        self.t = T0

    def __call__(self) -> float:
        return self.t


class Receiver:
    """Plays the receiving server. Verifies like examples/receiver.py."""

    def __init__(self, clock: Clock, outage: int = 0, tamper: bool = False) -> None:
        self.clock, self.outage, self.tamper = clock, outage, tamper
        self.guard = ReplayGuard()
        self.log: list[dict] = []
        self.captured: tuple[bytes, dict[str, str]] | None = None

    def handle(self, body: bytes, headers: dict[str, str]) -> int:
        now = int(self.clock())
        if self.outage > 0:
            self.outage -= 1
            self.log.append(
                {"t": now, "who": "receiver", "kind": "err", "text": "503 Service Unavailable (server down)"}
            )
            return 503
        try:
            msg_id = verify([SECRET], headers, body, now=now)
        except SignatureError as exc:
            self.log.append({"t": now, "who": "receiver", "kind": "err", "text": f"401 rejected: {exc}"})
            return 401
        if not self.guard.check_and_remember(msg_id, now=now):
            self.log.append(
                {"t": now, "who": "receiver", "kind": "warn", "text": f"200 duplicate {msg_id[:12]}… ignored"}
            )
            return 200
        self.log.append({"t": now, "who": "receiver", "kind": "ok", "text": f"200 accepted: {body.decode()}"})
        return 200


def _transport(receiver: Receiver, events: list[dict], clock: Clock):
    def send(url: str, body: bytes, headers: dict[str, str], timeout: float) -> int:
        headers = dict(headers)
        receiver.captured = (body, dict(headers))
        events.append(
            {
                "t": int(clock()),
                "who": "wire",
                "kind": "wire",
                "text": f"POST {url}",
                "headers": {k: v for k, v in headers.items() if k.startswith("webhook-")},
                "body": body.decode(),
            }
        )
        if receiver.tamper:
            body = body.replace(b"30 min", b"3 min").replace(b'"text":"', b'"text":"[MITM] ')
            events.append(
                {
                    "t": int(clock()),
                    "who": "attacker",
                    "kind": "err",
                    "text": f"attacker rewrote the body in transit: {body.decode()}",
                }
            )
        n = len(receiver.log)
        status = receiver.handle(body, headers)
        events.extend(receiver.log[n:])
        return status

    return send


def _relay(store: Store, clock: Clock, transport, **cfg) -> Relay:
    return Relay(
        store,
        RelayConfig(secret=SECRET, **cfg),
        transport=transport,
        resolver=resolver,
        clock=clock,
        rng=random.Random(42),  # noqa: S311 (retry jitter, not crypto)
    )


def _audit(store: Store) -> list[dict]:
    return [{"seq": s, "event": e, "data": d} for s, e, d in store.audit_rows()]


def run(scenario: str, text: str = "Standup in 30 min", host: str = "hooks.madhav.example") -> str:
    clock, events, store = Clock(), [], Store()
    text = (text or "Standup in 30 min")[:200]
    body = json.dumps({"text": text}, separators=(",", ":"), ensure_ascii=False).encode()
    url = f"https://{host}/hook"

    def note(kind: str, msg: str, who: str = "relay") -> None:
        events.append({"t": int(clock()), "who": who, "kind": kind, "text": msg})

    if scenario == "ssrf":
        for h in DNS:
            try:
                addrs = check_destination(f"https://{h}/hook", resolver=resolver)
                note("ok", f"{h} → {', '.join(addrs)}: allowed")
            except UnsafeDestinationError as exc:
                note("err", f"{h}: blocked ({exc})")
        for u in ["http://hooks.madhav.example/", "https://user:pw@hooks.madhav.example/", "file:///etc/passwd"]:
            try:
                check_destination(u, resolver=resolver)
                note("ok", f"{u}: allowed")
            except UnsafeDestinationError as exc:
                note("err", f"{u}: blocked ({exc})")
        return json.dumps({"version": __version__, "events": events, "audit": []})

    outage = 3 if scenario == "outage" else 0
    receiver = Receiver(clock, outage=outage, tamper=scenario == "tamper")
    relay = _relay(store, clock, _transport(receiver, events, clock), max_attempts=6)

    mid, _ = store.enqueue(url, body, "reminder-standup-0900", clock())
    note("info", f"enqueued {mid[:12]}… with idempotency key reminder-standup-0900")
    again, created = store.enqueue(url, body, "reminder-standup-0900", clock())
    note("info", "same key submitted again (double click): stored once" if not created else "duplicate stored!")

    for _ in range(8):
        msg = store.get(mid)
        if msg.status != "pending":
            break
        clock.t = max(clock.t, msg.next_attempt_at)
        counts = relay.run_once()
        msg = store.get(mid)
        if counts["retry"]:
            wait = msg.next_attempt_at - clock.t
            note("warn", f"attempt {msg.attempts} failed ({msg.last_error}); retry in {wait:.1f} s (jittered backoff)")
        elif counts["dead"]:
            note("err", f"dead-lettered after {msg.attempts} attempt(s): {msg.last_error}")
        elif counts["delivered"]:
            note("ok", f"delivered on attempt {msg.attempts}")

    if scenario == "replay" and receiver.captured:
        cap_body, cap_headers = receiver.captured
        clock.t += 60
        note("warn", "attacker replays the captured request 60 s later", "attacker")
        receiver.handle(cap_body, cap_headers)
        events.append(receiver.log[-1])
        clock.t += 360
        note("warn", "attacker replays it again 7 min after sending", "attacker")
        receiver.handle(cap_body, cap_headers)
        events.append(receiver.log[-1])
        forged = dict(cap_headers, **{"webhook-timestamp": str(int(clock.t))})
        note("warn", "attacker sets a fresh timestamp to get inside the window", "attacker")
        receiver.handle(cap_body, forged)
        events.append(receiver.log[-1])

    audit_before = store.verify_audit()
    result = {"version": __version__, "events": events, "audit": _audit(store), "audit_ok": audit_before is None}
    if scenario == "audit":
        store.db.execute(
            'UPDATE audit SET data = \'{"destination":"https://hooks.madhav.example/hook",'
            '"id":"msg_forged","key":"reminder-standup-0900"}\' WHERE seq = 1'
        )
        broken = store.verify_audit()
        note("err", "someone edits audit entry 1 directly in the database", "attacker")
        note(
            "err" if broken else "ok", f"signalpost audit: chain BROKEN at entry {broken}" if broken else "chain intact"
        )
        result["audit"] = _audit(store)
        result["broken"] = broken
    store.close()
    return json.dumps(result)
