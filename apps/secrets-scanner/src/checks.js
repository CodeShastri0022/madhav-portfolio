// Small, dependency-free checks the rules use: CRC32, base62, Shannon entropy, Luhn-free helpers.

const TABLE = (() => {
  const t = new Uint32Array(256);
  for (let i = 0; i < 256; i++) { let c = i; for (let j = 0; j < 8; j++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[i] = c >>> 0; }
  return t;
})();

/** Standard CRC-32 (IEEE 802.3), the same one zlib uses. */
export function crc32(str) {
  let c = 0xFFFFFFFF;
  for (const b of new TextEncoder().encode(str)) c = TABLE[(c ^ b) & 0xFF] ^ (c >>> 8);
  return (c ^ 0xFFFFFFFF) >>> 0;
}

export const B62 = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz";
/** Base62-encode an unsigned 32-bit integer, left-padded with "0" to `width`. */
export function base62(n, width = 6) {
  let s = "";
  do { s = B62[n % 62] + s; n = Math.floor(n / 62); } while (n > 0);
  return s.padStart(width, "0");
}

/**
 * GitHub's 2021 token format (ghp_, gho_, ghu_, ghs_, ghr_): a prefix, 30 random base62 characters,
 * then a 6-character base62 CRC-32 of those 30 characters. A token whose checksum doesn't match was
 * never issued by GitHub, so it is almost certainly a made-up example.
 */
export function githubChecksumOk(token) {
  const m = /^gh[pousr]_([A-Za-z0-9]{30})([A-Za-z0-9]{6})$/.exec(token);
  return !!m && base62(crc32(m[1]), 6) === m[2];
}

/** Shannon entropy in bits per character. */
export function entropy(s) {
  if (!s) return 0;
  const f = new Map();
  for (const ch of s) f.set(ch, (f.get(ch) || 0) + 1);
  let h = 0;
  for (const n of f.values()) { const p = n / s.length; h -= p * Math.log2(p); }
  return h;
}

/** Which character classes a string uses: lower, upper, digit, symbol. */
export function classes(s) {
  return { lower: /[a-z]/.test(s), upper: /[A-Z]/.test(s), digit: /\d/.test(s), symbol: /[^A-Za-z0-9]/.test(s) };
}

/** True for strings built from a repeated or sequential pattern: aaaa, abcd, 1234, abab. */
export function patterned(s) {
  if (s.length < 6) return false;
  if (/^(.)\1+$/.test(s)) return true;
  if (/^(.{1,4})\1{2,}$/.test(s)) return true;
  let up = 0, down = 0;
  for (let i = 1; i < s.length; i++) { const d = s.charCodeAt(i) - s.charCodeAt(i - 1); if (d === 1) up++; if (d === -1) down++; }
  return up >= s.length - 2 || down >= s.length - 2;
}

/** Decode a base64url JSON segment, or null. */
export function b64json(seg) {
  try {
    const pad = seg.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(seg.length / 4) * 4, "=");
    const txt = typeof atob === "function" ? atob(pad) : Buffer.from(pad, "base64").toString("binary");
    const v = JSON.parse(txt);
    return v && typeof v === "object" ? v : null;
  } catch { return null; }
}
