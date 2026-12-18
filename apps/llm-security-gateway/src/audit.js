// Tamper-evident audit log. Each entry stores the SHA-256 of the previous entry, so editing,
// deleting or reordering any entry breaks every hash after it. Entries hold redacted text only.

const enc = new TextEncoder();
async function sha256hex(s) {
  const d = await globalThis.crypto.subtle.digest("SHA-256", enc.encode(s));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
// Stable JSON: keys sorted, so the same entry always hashes the same way.
export function canonical(v) {
  if (v === null || typeof v !== "object") return JSON.stringify(v);
  if (Array.isArray(v)) return `[${v.map(canonical).join(",")}]`;
  return `{${Object.keys(v).sort().map((k) => `${JSON.stringify(k)}:${canonical(v[k])}`).join(",")}}`;
}

export const GENESIS = "0".repeat(64);

export function createAuditLog() {
  const entries = [];
  return {
    entries,
    async append(data, at = new Date().toISOString()) {
      const prev = entries.length ? entries[entries.length - 1].hash : GENESIS;
      const body = { seq: entries.length, at, prev, data };
      const hash = await sha256hex(canonical(body));
      const e = { ...body, hash };
      entries.push(e);
      return e;
    },
  };
}

/** Recompute the chain. Returns the first broken sequence number, or -1 when intact. */
export async function verifyChain(entries) {
  let prev = GENESIS;
  for (let i = 0; i < entries.length; i++) {
    const { hash, ...body } = entries[i];
    if (body.seq !== i || body.prev !== prev) return i;
    if ((await sha256hex(canonical(body))) !== hash) return i;
    prev = hash;
  }
  return -1;
}
