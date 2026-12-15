// JWT decoding, verification and security audit.
//
// Pure ES module with no dependencies. Cryptography uses the Web Crypto API
// (globalThis.crypto.subtle), available in modern browsers and Node 20+.
// References: RFC 7515 (JWS), RFC 7518 (JWA), RFC 7519 (JWT), RFC 8725 (JWT BCP).

const enc = new TextEncoder();
const dec = new TextDecoder("utf-8", { fatal: true });

export class JwtError extends Error {}

export function b64urlToBytes(s) {
  if (!/^[A-Za-z0-9_-]*$/.test(s)) throw new JwtError("segment is not base64url");
  const pad = s.length % 4;
  if (pad === 1) throw new JwtError("segment has an impossible base64url length");
  const b64 = s.replace(/-/g, "+").replace(/_/g, "/") + "===".slice(0, (4 - pad) % 4);
  const bin = atob(b64);
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}

export function bytesToB64url(bytes) {
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function jsonSegment(seg, name) {
  let text;
  try {
    text = dec.decode(b64urlToBytes(seg));
  } catch (e) {
    throw new JwtError(`${name} is not valid base64url UTF-8 (${e.message})`);
  }
  let value;
  try {
    value = JSON.parse(text);
  } catch {
    throw new JwtError(`${name} is not valid JSON`);
  }
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    throw new JwtError(`${name} must be a JSON object`);
  }
  return { value, text };
}

/** Splits and decodes a compact JWS. Does not verify anything. */
export function decode(token) {
  const t = String(token).trim().replace(/^Bearer\s+/i, "");
  const parts = t.split(".");
  if (parts.length === 5) throw new JwtError("this is a JWE (encrypted token, 5 parts); only signed JWS tokens are supported");
  if (parts.length !== 3) throw new JwtError(`expected 3 dot-separated parts, found ${parts.length}`);
  const header = jsonSegment(parts[0], "header");
  const payload = jsonSegment(parts[1], "payload");
  const signature = parts[2] ? b64urlToBytes(parts[2]) : new Uint8Array();
  return {
    header: header.value,
    payload: payload.value,
    headerText: header.text,
    payloadText: payload.text,
    signature,
    signingInput: `${parts[0]}.${parts[1]}`,
    parts,
  };
}

const HASH = { 256: "SHA-256", 384: "SHA-384", 512: "SHA-512" };
const CURVE = { ES256: "P-256", ES384: "P-384", ES512: "P-521" };
export const SUPPORTED_ALGS = ["HS256", "HS384", "HS512", "RS256", "RS384", "RS512", "PS256", "PS384", "PS512", "ES256", "ES384", "ES512"];

function pemToDer(pem) {
  const m = /-----BEGIN ([A-Z ]+)-----([\s\S]+?)-----END \1-----/.exec(pem);
  if (!m) throw new JwtError("key is not PEM");
  if (m[1] !== "PUBLIC KEY") throw new JwtError(`expected a "PUBLIC KEY" (SPKI) PEM, got "${m[1]}"`);
  return Uint8Array.from(atob(m[2].replace(/\s+/g, "")), (c) => c.charCodeAt(0));
}

function looksLikePublicKey(text) {
  return /-----BEGIN (RSA )?PUBLIC KEY-----|-----BEGIN CERTIFICATE-----/.test(text) || /"kty"\s*:\s*"(RSA|EC)"/.test(text);
}

async function importVerifyKey(alg, keyText) {
  const family = alg.slice(0, 2);
  const bits = alg.slice(2);
  const subtle = globalThis.crypto.subtle;
  if (family === "HS") {
    return subtle.importKey("raw", enc.encode(keyText), { name: "HMAC", hash: HASH[bits] }, false, ["verify"]);
  }
  const params =
    family === "RS"
      ? { name: "RSASSA-PKCS1-v1_5", hash: HASH[bits] }
      : family === "PS"
        ? { name: "RSA-PSS", hash: HASH[bits] }
        : { name: "ECDSA", namedCurve: CURVE[alg] };
  const trimmed = keyText.trim();
  if (trimmed.startsWith("{")) {
    let jwk;
    try {
      jwk = JSON.parse(trimmed);
    } catch {
      throw new JwtError("key looks like JSON but is not a valid JWK");
    }
    if (jwk.keys) throw new JwtError("this is a JWK Set; paste one key from its \"keys\" array");
    const pub = { ...jwk };
    for (const k of ["d", "p", "q", "dp", "dq", "qi"]) delete pub[k];
    delete pub.key_ops;
    delete pub.alg;
    return subtle.importKey("jwk", pub, params, false, ["verify"]);
  }
  return subtle.importKey("spki", pemToDer(trimmed), params, false, ["verify"]);
}

/**
 * Verifies the signature with `keyText`: a shared secret for HS*, or a PEM
 * (SPKI) or JWK public key for RS*, PS* and ES*. The algorithm is taken from
 * `expectedAlg` when given, never trusted from the header alone (RFC 8725 3.1).
 */
export async function verify(token, keyText, expectedAlg) {
  const d = typeof token === "string" ? decode(token) : token;
  const alg = expectedAlg || d.header.alg;
  if (alg === "none") return { valid: false, alg, reason: "alg \"none\" has no signature; it must always be rejected" };
  if (!SUPPORTED_ALGS.includes(alg)) return { valid: false, alg, reason: `unsupported algorithm ${JSON.stringify(alg)}` };
  if (expectedAlg && d.header.alg !== expectedAlg) {
    return { valid: false, alg, reason: `header says ${d.header.alg} but ${expectedAlg} was expected` };
  }
  if (!keyText) return { valid: false, alg, reason: "no key given" };
  const key = await importVerifyKey(alg, keyText);
  const family = alg.slice(0, 2);
  const params =
    family === "HS"
      ? { name: "HMAC" }
      : family === "RS"
        ? { name: "RSASSA-PKCS1-v1_5" }
        : family === "PS"
          ? { name: "RSA-PSS", saltLength: Number(alg.slice(2)) / 8 }
          : { name: "ECDSA", hash: HASH[alg.slice(2)] };
  const ok = await globalThis.crypto.subtle.verify(params, key, d.signature, enc.encode(d.signingInput));
  const confusion = family === "HS" && looksLikePublicKey(keyText);
  return {
    valid: ok,
    alg,
    confusion,
    reason: ok
      ? confusion
        ? "signature matches using a PUBLIC key as the HMAC secret: algorithm confusion, anyone with the public key can forge tokens"
        : "signature matches"
      : "signature does not match this key",
  };
}

/** Signs a payload with an HMAC secret, or produces an unsigned alg:none token. For building test tokens. */
export async function signHmac(header, payload, secret) {
  const h = bytesToB64url(enc.encode(JSON.stringify(header)));
  const p = bytesToB64url(enc.encode(JSON.stringify(payload)));
  if (header.alg === "none") return `${h}.${p}.`;
  const bits = String(header.alg).slice(2);
  if (!String(header.alg).startsWith("HS") || !HASH[bits]) throw new JwtError("signHmac only signs HS256, HS384, HS512 or none");
  const key = await globalThis.crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: HASH[bits] }, false, ["sign"]);
  const sig = new Uint8Array(await globalThis.crypto.subtle.sign("HMAC", key, enc.encode(`${h}.${p}`)));
  return `${h}.${p}.${bytesToB64url(sig)}`;
}

// Secrets that appear in tutorials, framework defaults and leaked configs.
export const COMMON_SECRETS = [
  "secret", "Secret", "SECRET", "password", "Password", "123456", "12345678", "1234567890", "qwerty", "changeme",
  "admin", "test", "testing", "dev", "development", "default", "key", "jwt", "jwtsecret", "jwt_secret", "jwt-secret",
  "JWT_SECRET", "secretkey", "secret_key", "secret-key", "mysecret", "my_secret", "mysecretkey", "my-secret-key",
  "your-256-bit-secret", "your-384-bit-secret", "your-512-bit-secret", "your_jwt_secret", "supersecret",
  "super-secret", "topsecret", "s3cr3t", "secret123", "password123", "letmein", "welcome", "hello", "abc123",
  "token", "auth", "authsecret", "app_secret", "appsecret", "shhhhh", "keyboard cat", "node", "express",
  "django-insecure", "laravel", "rails", "flask", "spring", "hs256", "HS256", "none", "null", "", "1234",
];

/** Tries each candidate secret against an HS* token. Returns the secret that verifies, or null. */
export async function crackHmac(token, candidates = COMMON_SECRETS) {
  const d = typeof token === "string" ? decode(token) : token;
  if (!/^HS(256|384|512)$/.test(d.header.alg)) return null;
  for (const s of candidates) {
    const r = await verify(d, s, d.header.alg).catch(() => null);
    if (r?.valid) return s;
  }
  return null;
}

const DAY = 86400;

/**
 * Audits the header and claims against RFC 8725 and common attack patterns.
 * `now` is seconds since the epoch. Returns findings sorted by severity.
 */
export function audit(d, { now = Math.floor(Date.now() / 1000), maxLifetime = DAY } = {}) {
  const f = [];
  const add = (severity, id, title, detail) => f.push({ severity, id, title, detail });
  const h = d.header;
  const p = d.payload;

  if (typeof h.alg !== "string") add("high", "alg-missing", "No alg header", "A token without alg cannot be verified safely.");
  else if (h.alg === "none") {
    add("critical", "alg-none", "Unsigned token (alg: none)", "Anyone can forge this token. Servers must reject alg none (RFC 8725 section 3.1).");
    if (d.signature.length) add("medium", "none-with-sig", "alg none but a signature is present", "Inconsistent token, often a sign of tampering.");
  } else if (/^none$/i.test(h.alg)) {
    add("critical", "alg-none-case", "alg none in unusual case", `"${h.alg}" targets libraries that compare alg case-sensitively.`);
  } else if (!SUPPORTED_ALGS.includes(h.alg)) add("medium", "alg-unknown", "Unrecognised algorithm", `${h.alg} is not a registered JWS algorithm.`);
  if (/^HS/.test(h.alg || "")) {
    add("info", "symmetric", "Shared-secret signature", "Every service that verifies this token can also mint one. If the server also accepts RS or ES tokens, check for algorithm confusion (CVE-2015-9235 class).");
  }
  if (d.signature.length === 0 && h.alg && h.alg.toLowerCase() !== "none") {
    add("high", "empty-sig", "Signature segment is empty", "A verifier that skips empty signatures accepts forged tokens.");
  }
  for (const k of ["jku", "x5u"]) {
    if (h[k]) add("high", `hdr-${k}`, `${k} header points to a remote key`, `${h[k]} : a verifier that fetches keys from this URL lets an attacker supply their own key. Allow-list the URL.`);
  }
  if (h.jwk) add("high", "hdr-jwk", "Embedded jwk header", "The token carries its own key. Never verify with a key taken from the token itself (CVE-2018-0114 class).");
  if (h.kid !== undefined) {
    const kid = String(h.kid);
    if (/\.\.|\/|\\/.test(kid)) add("high", "kid-path", "kid contains path characters", `kid "${kid}" may reach a file path lookup (path traversal).`);
    else if (/['";]|--|\bunion\b|\bselect\b/i.test(kid)) add("high", "kid-sqli", "kid contains SQL metacharacters", `kid "${kid}" may reach a database lookup (SQL injection).`);
    else add("info", "kid", "Key id present", `kid "${kid}" selects the verification key; it must only index a fixed key set.`);
  }
  if (Array.isArray(h.crit)) add("medium", "crit", "Critical header parameters", `crit lists ${h.crit.join(", ")}; verifiers must reject tokens with crit parameters they do not understand.`);
  if (h.typ && !/^(JWT|at\+jwt|application\/(at\+)?jwt)$/i.test(h.typ)) add("low", "typ", "Unusual typ", `typ "${h.typ}"; explicit typing prevents token cross-use (RFC 8725 section 3.11).`);

  const num = (k) => (typeof p[k] === "number" ? p[k] : undefined);
  const exp = num("exp");
  const nbf = num("nbf");
  const iat = num("iat");
  for (const k of ["exp", "nbf", "iat"]) {
    if (p[k] !== undefined && typeof p[k] !== "number") add("medium", `${k}-type`, `${k} is not a number`, `RFC 7519 requires NumericDate; got ${JSON.stringify(p[k])}.`);
  }
  if (exp === undefined) add("medium", "no-exp", "No expiry (exp)", "This token never expires. A stolen copy works forever.");
  else if (exp < now) add("high", "expired", "Token has expired", `Expired ${fmtAgo(now - exp)} ago.`);
  if (nbf !== undefined && nbf > now) add("medium", "nbf-future", "Not valid yet (nbf)", `Becomes valid in ${fmtAgo(nbf - now)}.`);
  if (iat !== undefined && iat > now + 60) add("medium", "iat-future", "Issued in the future (iat)", "Clock skew or a forged token.");
  if (exp !== undefined && iat !== undefined && exp - iat > maxLifetime) {
    add("low", "long-lived", "Long lifetime", `Valid for ${fmtAgo(exp - iat)}; access tokens are usually minutes to hours.`);
  }
  if (p.iss === undefined) add("low", "no-iss", "No issuer (iss)", "Without iss, a token from another issuer sharing the key could be accepted.");
  if (p.aud === undefined) add("low", "no-aud", "No audience (aud)", "Without aud, a token meant for one service can be replayed to another (RFC 8725 section 3.9).");
  const sensitive = Object.keys(p).filter((k) => /pass(word)?|secret|ssn|card|cvv|api[_-]?key|private/i.test(k));
  if (sensitive.length) add("high", "sensitive", "Sensitive-looking claims", `${sensitive.join(", ")}: JWT payloads are only encoded, not encrypted. Anyone holding the token can read them.`);
  if (p.admin === true || p.role === "admin" || (Array.isArray(p.roles) && p.roles.includes("admin"))) {
    add("info", "privileged", "Privileged claims", "This token grants admin rights; a forgery would too.");
  }
  const rank = { critical: 0, high: 1, medium: 2, low: 3, info: 4 };
  return f.sort((a, b) => rank[a.severity] - rank[b.severity]);
}

export function fmtAgo(sec) {
  const s = Math.abs(sec);
  if (s < 120) return `${Math.round(s)} s`;
  if (s < 7200) return `${Math.round(s / 60)} min`;
  if (s < 172800) return `${Math.round(s / 3600)} h`;
  return `${Math.round(s / 86400)} days`;
}

export { looksLikePublicKey };
