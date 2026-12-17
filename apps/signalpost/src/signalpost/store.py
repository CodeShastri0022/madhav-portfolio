"""SQLite outbox and a tamper-evident audit log.

The outbox is the transactional-outbox pattern: a message is durable once
``enqueue`` returns, and the worker delivers it at least once. The caller's
idempotency key is a UNIQUE column, so submitting the same reminder twice
(a retried API call, a double click) stores it once.

The audit log is hash-chained: each row stores SHA-256(previous hash + row).
Editing or deleting a past row breaks every hash after it, which
``verify_audit`` detects. This is tamper-evidence, not tamper-proofing: someone
with write access can rebuild the whole chain, so in production the latest
hash should also be copied somewhere the relay cannot write.
"""

from __future__ import annotations

import hashlib
import json
import sqlite3
import uuid
from dataclasses import dataclass

SCHEMA = """
CREATE TABLE IF NOT EXISTS messages (
    id              TEXT PRIMARY KEY,
    idempotency_key TEXT NOT NULL UNIQUE,
    destination     TEXT NOT NULL,
    body            BLOB NOT NULL,
    status          TEXT NOT NULL CHECK (status IN ('pending', 'delivered', 'dead')),
    attempts        INTEGER NOT NULL DEFAULT 0,
    next_attempt_at REAL NOT NULL,
    last_error      TEXT
);
CREATE INDEX IF NOT EXISTS messages_due ON messages (status, next_attempt_at);
CREATE TABLE IF NOT EXISTS audit (
    seq   INTEGER PRIMARY KEY AUTOINCREMENT,
    at    REAL NOT NULL,
    event TEXT NOT NULL,
    data  TEXT NOT NULL,
    prev  TEXT NOT NULL,
    hash  TEXT NOT NULL
);
"""

GENESIS = "0" * 64


@dataclass(frozen=True)
class Message:
    id: str
    idempotency_key: str
    destination: str
    body: bytes
    status: str
    attempts: int
    next_attempt_at: float
    last_error: str | None


def _row_hash(prev: str, at: float, event: str, data: str) -> str:
    payload = json.dumps([prev, repr(at), event, data], separators=(",", ":"))
    return hashlib.sha256(payload.encode()).hexdigest()


class Store:
    def __init__(self, path: str = ":memory:") -> None:
        self.db = sqlite3.connect(path, isolation_level=None)
        self.db.executescript(SCHEMA)

    def close(self) -> None:
        self.db.close()

    # --- audit -----------------------------------------------------------
    def audit(self, at: float, event: str, **data: object) -> None:
        text = json.dumps(data, sort_keys=True, separators=(",", ":"))
        row = self.db.execute("SELECT hash FROM audit ORDER BY seq DESC LIMIT 1").fetchone()
        prev = row[0] if row else GENESIS
        self.db.execute(
            "INSERT INTO audit (at, event, data, prev, hash) VALUES (?, ?, ?, ?, ?)",
            (at, event, text, prev, _row_hash(prev, at, event, text)),
        )

    def verify_audit(self) -> int | None:
        """Return the first broken sequence number, or None if the chain holds."""
        prev = GENESIS
        for seq, at, event, data, stored_prev, stored_hash in self.db.execute(
            "SELECT seq, at, event, data, prev, hash FROM audit ORDER BY seq"
        ):
            if stored_prev != prev or _row_hash(prev, at, event, data) != stored_hash:
                return seq
            prev = stored_hash
        return None

    def audit_rows(self) -> list[tuple[int, str, dict]]:
        return [
            (seq, event, json.loads(data))
            for seq, event, data in self.db.execute("SELECT seq, event, data FROM audit ORDER BY seq")
        ]

    # --- outbox ----------------------------------------------------------
    def enqueue(self, destination: str, body: bytes, idempotency_key: str, now: float) -> tuple[str, bool]:
        """Store a message. Returns (message id, True if newly created)."""
        msg_id = "msg_" + uuid.uuid4().hex
        self.db.execute("BEGIN IMMEDIATE")
        try:
            cur = self.db.execute(
                "INSERT OR IGNORE INTO messages (id, idempotency_key, destination, body, status, next_attempt_at)"
                " VALUES (?, ?, ?, ?, 'pending', ?)",
                (msg_id, idempotency_key, destination, body, now),
            )
            if cur.rowcount == 0:
                existing = self.db.execute(
                    "SELECT id FROM messages WHERE idempotency_key = ?", (idempotency_key,)
                ).fetchone()[0]
                self.db.execute("COMMIT")
                return existing, False
            self.audit(now, "enqueued", id=msg_id, destination=destination, key=idempotency_key)
            self.db.execute("COMMIT")
        except BaseException:
            self.db.execute("ROLLBACK")
            raise
        return msg_id, True

    def due(self, now: float, limit: int = 50) -> list[Message]:
        rows = self.db.execute(
            "SELECT id, idempotency_key, destination, body, status, attempts, next_attempt_at, last_error"
            " FROM messages WHERE status = 'pending' AND next_attempt_at <= ?"
            " ORDER BY next_attempt_at LIMIT ?",
            (now, limit),
        ).fetchall()
        return [Message(*r) for r in rows]

    def get(self, msg_id: str) -> Message:
        row = self.db.execute(
            "SELECT id, idempotency_key, destination, body, status, attempts, next_attempt_at, last_error"
            " FROM messages WHERE id = ?",
            (msg_id,),
        ).fetchone()
        if row is None:
            raise KeyError(msg_id)
        return Message(*row)

    def mark_delivered(self, msg_id: str, now: float, http_status: int) -> None:
        self.db.execute(
            "UPDATE messages SET status = 'delivered', attempts = attempts + 1, last_error = NULL WHERE id = ?",
            (msg_id,),
        )
        self.audit(now, "delivered", id=msg_id, status=http_status)

    def mark_failed(self, msg_id: str, now: float, error: str, retry_at: float | None) -> None:
        if retry_at is None:
            self.db.execute(
                "UPDATE messages SET status = 'dead', attempts = attempts + 1, last_error = ? WHERE id = ?",
                (error, msg_id),
            )
            self.audit(now, "dead_lettered", id=msg_id, error=error)
        else:
            self.db.execute(
                "UPDATE messages SET attempts = attempts + 1, last_error = ?, next_attempt_at = ? WHERE id = ?",
                (error, retry_at, msg_id),
            )
            self.audit(now, "retry_scheduled", id=msg_id, error=error, retry_at=round(retry_at, 3))

    def requeue(self, msg_id: str, now: float) -> None:
        """Send a dead-lettered message again, for example after fixing the receiver."""
        cur = self.db.execute(
            "UPDATE messages SET status = 'pending', attempts = 0, next_attempt_at = ?"
            " WHERE id = ? AND status = 'dead'",
            (now, msg_id),
        )
        if cur.rowcount != 1:
            raise ValueError(f"{msg_id} is not dead-lettered")
        self.audit(now, "requeued", id=msg_id)
