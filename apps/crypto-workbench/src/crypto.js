// SHA-256, HMAC, AES and AES-GCM written from the standards, with traces of their internals.
//   SHA-256: FIPS 180-4.  HMAC: RFC 2104.  AES: FIPS 197.  GCM: NIST SP 800-38D.
// No dependencies; runs in browsers and Node 20+. For learning: use Web Crypto for real work,
// because this code is not constant-time.

// ---------- bytes ----------
export const hex = (b) => Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
export function fromHex(s) {
  const t = s.replace(/\s+/g, "");
  if (t.length % 2 || /[^0-9a-f]/i.test(t)) throw new Error("hex must be an even number of 0-9 and a-f characters");
  return Uint8Array.from(t.match(/../g) || [], (x) => parseInt(x, 16));
}
export const utf8 = (s) => new TextEncoder().encode(s);
export const xor = (a, b) => Uint8Array.from(a.slice(0, Math.min(a.length, b.length)), (x, i) => x ^ b[i]);
const concat = (...parts) => {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let o = 0;
  for (const p of parts) { out.set(p, o); o += p.length; }
  return out;
};

// ---------- SHA-256 (FIPS 180-4 §6.2) ----------
const K256 = new Uint32Array([
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3,
  0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967, 0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13,
  0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208,
  0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
]);
const H0 = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
const rotr = (x, n) => (x >>> n) | (x << (32 - n));

/** Pads a message: 0x80, zeros, then the bit length as a 64-bit big-endian number. */
export function sha256Pad(msg) {
  const len = msg.length, total = Math.ceil((len + 9) / 64) * 64;
  const out = new Uint8Array(total);
  out.set(msg);
  out[len] = 0x80;
  const bits = BigInt(len) * 8n;
  for (let i = 0; i < 8; i++) out[total - 1 - i] = Number((bits >> BigInt(8 * i)) & 0xffn);
  return out;
}

/**
 * SHA-256. With {trace: true} also returns, for each 64-byte block, the message schedule W[0..63]
 * and the working variables a..h after every round.
 */
export function sha256(msg, { trace = false } = {}) {
  const p = sha256Pad(msg);
  const H = H0.slice();
  const W = new Uint32Array(64);
  const blocks = [];
  for (let off = 0; off < p.length; off += 64) {
    for (let t = 0; t < 16; t++) W[t] = (p[off + 4 * t] << 24) | (p[off + 4 * t + 1] << 16) | (p[off + 4 * t + 2] << 8) | p[off + 4 * t + 3];
    for (let t = 16; t < 64; t++) {
      const s0 = rotr(W[t - 15], 7) ^ rotr(W[t - 15], 18) ^ (W[t - 15] >>> 3);
      const s1 = rotr(W[t - 2], 17) ^ rotr(W[t - 2], 19) ^ (W[t - 2] >>> 10);
      W[t] = (W[t - 16] + s0 + W[t - 7] + s1) >>> 0;
    }
    let [a, b, c, d, e, f, g, h] = H;
    const rounds = [];
    for (let t = 0; t < 64; t++) {
      const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const T1 = (h + S1 + ch + K256[t] + W[t]) >>> 0;
      const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const T2 = (S0 + maj) >>> 0;
      h = g; g = f; f = e; e = (d + T1) >>> 0; d = c; c = b; b = a; a = (T1 + T2) >>> 0;
      if (trace) rounds.push([a, b, c, d, e, f, g, h]);
    }
    const before = H.slice();
    H[0] = (H[0] + a) >>> 0; H[1] = (H[1] + b) >>> 0; H[2] = (H[2] + c) >>> 0; H[3] = (H[3] + d) >>> 0;
    H[4] = (H[4] + e) >>> 0; H[5] = (H[5] + f) >>> 0; H[6] = (H[6] + g) >>> 0; H[7] = (H[7] + h) >>> 0;
    if (trace) blocks.push({ W: Array.from(W), rounds, before, after: H.slice() });
  }
  const digest = new Uint8Array(32);
  H.forEach((w, i) => { digest[4 * i] = w >>> 24; digest[4 * i + 1] = (w >>> 16) & 255; digest[4 * i + 2] = (w >>> 8) & 255; digest[4 * i + 3] = w & 255; });
  return trace ? { digest, padded: p, blocks } : digest;
}

/** HMAC-SHA-256 (RFC 2104): H((K ^ opad) || H((K ^ ipad) || m)). Returns {mac, inner, key0}. */
export function hmacSha256(key, msg) {
  let k = key.length > 64 ? sha256(key) : key;
  const key0 = new Uint8Array(64);
  key0.set(k);
  const ipad = key0.map((x) => x ^ 0x36), opad = key0.map((x) => x ^ 0x5c);
  const inner = sha256(concat(ipad, msg));
  return { mac: sha256(concat(opad, inner)), inner, key0 };
}

/** Compares two byte arrays in time that depends only on their length. */
export function equalBytes(a, b) {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a[i] ^ b[i];
  return d === 0;
}

// ---------- AES (FIPS 197) ----------
const SBOX = new Uint8Array(256), INV = new Uint8Array(256);
(() => {
  // Build the S-box from its definition: multiplicative inverse in GF(2^8), then the affine map (§5.1.1).
  const mul = (a, b) => { let p = 0; while (b) { if (b & 1) p ^= a; a = (a << 1) ^ (a & 0x80 ? 0x11b : 0); b >>= 1; } return p & 255; };
  for (let x = 0; x < 256; x++) {
    let inv = 0;
    if (x) for (let y = 1; y < 256; y++) if (mul(x, y) === 1) { inv = y; break; }
    let s = inv;
    for (let i = 1; i <= 4; i++) s ^= ((inv << i) | (inv >> (8 - i))) & 255;
    SBOX[x] = s ^ 0x63;
    INV[SBOX[x]] = x;
  }
})();
export const sbox = SBOX;
const xtime = (a) => ((a << 1) ^ (a & 0x80 ? 0x1b : 0)) & 255;

/** Key expansion (§5.2). Returns the round keys as an array of 16-byte arrays. */
export function expandKey(key) {
  const Nk = key.length / 4;
  if (![4, 6, 8].includes(Nk)) throw new Error("AES keys are 16, 24 or 32 bytes");
  const Nr = Nk + 6;
  const w = [];
  for (let i = 0; i < Nk; i++) w.push(Array.from(key.slice(4 * i, 4 * i + 4)));
  let rcon = 1;
  for (let i = Nk; i < 4 * (Nr + 1); i++) {
    let t = w[i - 1].slice();
    if (i % Nk === 0) {
      t = [SBOX[t[1]] ^ rcon, SBOX[t[2]], SBOX[t[3]], SBOX[t[0]]];
      rcon = xtime(rcon);
    } else if (Nk > 6 && i % Nk === 4) t = t.map((x) => SBOX[x]);
    w.push(w[i - Nk].map((x, j) => x ^ t[j]));
  }
  const keys = [];
  for (let r = 0; r <= Nr; r++) keys.push(Uint8Array.from(w.slice(4 * r, 4 * r + 4).flat()));
  return keys;
}

/** Encrypts one 16-byte block. With trace, records the state after each step of each round. */
export function aesEncryptBlock(keys, block, { trace = false } = {}) {
  const s = Uint8Array.from(block);
  const steps = [];
  const rec = (round, step) => trace && steps.push({ round, step, state: hex(s) });
  const addKey = (k) => { for (let i = 0; i < 16; i++) s[i] ^= k[i]; };
  const Nr = keys.length - 1;
  rec(0, "input");
  addKey(keys[0]);
  rec(0, "AddRoundKey");
  for (let r = 1; r <= Nr; r++) {
    for (let i = 0; i < 16; i++) s[i] = SBOX[s[i]];
    rec(r, "SubBytes");
    // ShiftRows: the state is column-major, so row i is bytes i, i+4, i+8, i+12.
    const t = s.slice();
    for (let c = 0; c < 4; c++) for (let row = 0; row < 4; row++) s[4 * c + row] = t[4 * ((c + row) % 4) + row];
    rec(r, "ShiftRows");
    if (r !== Nr) {
      for (let c = 0; c < 4; c++) {
        const [a0, a1, a2, a3] = s.slice(4 * c, 4 * c + 4);
        const all = a0 ^ a1 ^ a2 ^ a3;
        s[4 * c] ^= all ^ xtime(a0 ^ a1);
        s[4 * c + 1] ^= all ^ xtime(a1 ^ a2);
        s[4 * c + 2] ^= all ^ xtime(a2 ^ a3);
        s[4 * c + 3] ^= all ^ xtime(a3 ^ a0);
      }
      rec(r, "MixColumns");
    }
    addKey(keys[r]);
    rec(r, "AddRoundKey");
  }
  return trace ? { out: s, steps } : s;
}

// ---------- GCM (SP 800-38D) ----------
/** Multiplication in GF(2^128) with GCM's bit order (§6.3, Algorithm 1). */
export function gfMul(X, Y) {
  let Z = new Uint8Array(16);
  let V = Uint8Array.from(Y);
  for (let i = 0; i < 128; i++) {
    if ((X[i >> 3] >> (7 - (i & 7))) & 1) Z = xor(Z, V);
    const lsb = V[15] & 1;
    for (let j = 15; j > 0; j--) V[j] = (V[j] >>> 1) | ((V[j - 1] & 1) << 7);
    V[0] >>>= 1;
    if (lsb) V[0] ^= 0xe1;
  }
  return Z;
}
/** GHASH_H over AAD and ciphertext, each zero-padded to 16 bytes, then their bit lengths. */
export function ghash(H, aad, ct) {
  const pad = (b) => concat(b, new Uint8Array((16 - (b.length % 16)) % 16));
  const len = new Uint8Array(16);
  const put = (n, o) => { let v = BigInt(n) * 8n; for (let i = 7; i >= 0; i--) { len[o + i] = Number(v & 0xffn); v >>= 8n; } };
  put(aad.length, 0); put(ct.length, 8);
  const data = concat(pad(aad), pad(ct), len);
  let Y = new Uint8Array(16);
  for (let i = 0; i < data.length; i += 16) Y = gfMul(xor(Y, data.slice(i, i + 16)), H);
  return Y;
}
const inc32 = (block) => {
  const b = Uint8Array.from(block);
  for (let i = 15; i >= 12; i--) { b[i] = (b[i] + 1) & 255; if (b[i]) break; }
  return b;
};

function gcmCore(key, iv, aad) {
  const keys = expandKey(key);
  const H = aesEncryptBlock(keys, new Uint8Array(16));
  // A 96-bit IV is used directly with a counter of 1; any other length is hashed (§7.1).
  const J0 = iv.length === 12 ? concat(iv, Uint8Array.of(0, 0, 0, 1)) : ghash(H, new Uint8Array(0), iv);
  return { keys, H, J0, aad: aad || new Uint8Array(0) };
}
function ctr(keys, J0, data) {
  const out = new Uint8Array(data.length);
  let cb = inc32(J0);
  for (let i = 0; i < data.length; i += 16) {
    const ks = aesEncryptBlock(keys, cb);
    for (let j = 0; j < 16 && i + j < data.length; j++) out[i + j] = data[i + j] ^ ks[j];
    cb = inc32(cb);
  }
  return out;
}

/** AES-GCM encryption. Returns {ciphertext, tag, H, J0}. */
export function gcmEncrypt(key, iv, plaintext, aad) {
  const g = gcmCore(key, iv, aad);
  const ciphertext = ctr(g.keys, g.J0, plaintext);
  const S = ghash(g.H, g.aad, ciphertext);
  const tag = xor(aesEncryptBlock(g.keys, g.J0), S);
  return { ciphertext, tag, H: g.H, J0: g.J0 };
}
/** AES-GCM decryption. Throws if the tag does not match; never returns unauthenticated plaintext. */
export function gcmDecrypt(key, iv, ciphertext, tag, aad) {
  const g = gcmCore(key, iv, aad);
  const expect = xor(aesEncryptBlock(g.keys, g.J0), ghash(g.H, g.aad, ciphertext)).slice(0, tag.length);
  if (tag.length < 12 || !equalBytes(expect, tag)) throw new Error("authentication failed: the tag does not match");
  return ctr(g.keys, g.J0, ciphertext);
}

// ---------- nonce reuse ----------
/**
 * What an attacker learns when two messages are encrypted with the same key and nonce.
 * GCM is a stream cipher underneath, so c1 ^ c2 = p1 ^ p2: knowing (or guessing) one plaintext reveals the other.
 */
export function nonceReuseLeak(c1, c2, knownP1) {
  const p1xorp2 = xor(c1, c2);
  return { p1xorp2, recoveredP2: knownP1 ? xor(p1xorp2, knownP1) : null };
}

/**
 * The "forbidden attack" (Joux, 2006). With two messages under one nonce and no AAD, each single-block message gives
 * T = C*H^2 ^ L*H ^ E(J0). Adding the two equations cancels E(J0): (C1^C2)*H^2 ^ (L1^L2)*H ^ (T1^T2) = 0.
 * When both messages are one block long, L1 = L2 and the equation is a*H^2 = b, so H = sqrt(b / a), and in
 * GF(2^128) the square root is unique: x^(2^127). With H recovered, the attacker can forge a valid tag for
 * any one-block ciphertext under that nonce. Returns {H, forge(ct) -> tag}.
 */
export function forbiddenAttack(m1, m2) {
  if (m1.ciphertext.length !== 16 || m2.ciphertext.length !== 16) throw new Error("this demonstration needs two one-block (16-byte) messages");
  const a = xor(m1.ciphertext, m2.ciphertext), b = xor(m1.tag, m2.tag);
  if (a.every((x) => x === 0)) throw new Error("the two ciphertexts are identical, so they reveal nothing");
  const H2 = gfMul(b, gfInv(a));
  const H = gfSqrt(H2);
  // E(J0) = T1 ^ GHASH_H(C1): the tag mask for this nonce.
  const mask = xor(m1.tag, ghash(H, new Uint8Array(0), m1.ciphertext));
  return { H, forge: (ct) => xor(mask, ghash(H, new Uint8Array(0), ct)) };
}
function gfPow(x, e) {
  let r = new Uint8Array(16); r[0] = 0x80; // the multiplicative identity in GCM's bit order
  let b = Uint8Array.from(x);
  while (e > 0n) { if (e & 1n) r = gfMul(r, b); b = gfMul(b, b); e >>= 1n; }
  return r;
}
const gfInv = (x) => gfPow(x, (1n << 128n) - 2n);
const gfSqrt = (x) => gfPow(x, 1n << 127n);
