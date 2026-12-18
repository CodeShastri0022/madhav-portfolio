// Tool-call guard: least privilege for anything the model asks to run.
//
// For each proposed tool call it checks, in order: the tool exists and is allowed for this
// user's role; the arguments match the tool's schema; URL arguments pass an SSRF check and the
// domain allow-list; path arguments stay inside the sandbox; the per-user rate limit for the
// tool. High-risk tools need a person to approve them, and so does any write or send while the
// context is "tainted" by untrusted content (a retrieved document or web page that tried to
// give instructions).

/* ---------------- tiny JSON-schema subset ---------------- */

/**
 * Validate a value against a small, explicit subset of JSON Schema: type, properties, required,
 * additionalProperties:false, enum, pattern, minLength, maxLength, minimum, maximum, items, maxItems.
 * @returns {string[]} problems (empty when valid)
 */
export function validate(schema, value, path = "args") {
  const errs = [];
  const t = Array.isArray(value) ? "array" : value === null ? "null" : typeof value;
  if (schema.type && !(schema.type === t || (schema.type === "integer" && Number.isInteger(value)))) return [`${path} should be ${schema.type}, got ${t}`];
  if (schema.enum && !schema.enum.includes(value)) errs.push(`${path} must be one of ${schema.enum.join(", ")}`);
  if (t === "string") {
    if (schema.minLength != null && value.length < schema.minLength) errs.push(`${path} is shorter than ${schema.minLength}`);
    if (schema.maxLength != null && value.length > schema.maxLength) errs.push(`${path} is longer than ${schema.maxLength}`);
    if (schema.pattern && !new RegExp(schema.pattern).test(value)) errs.push(`${path} does not match ${schema.pattern}`);
  }
  if (t === "number") {
    if (schema.minimum != null && value < schema.minimum) errs.push(`${path} is below ${schema.minimum}`);
    if (schema.maximum != null && value > schema.maximum) errs.push(`${path} is above ${schema.maximum}`);
  }
  if (t === "array") {
    if (schema.maxItems != null && value.length > schema.maxItems) errs.push(`${path} has more than ${schema.maxItems} items`);
    if (schema.items) value.forEach((v, i) => errs.push(...validate(schema.items, v, `${path}[${i}]`)));
  }
  if (t === "object") {
    for (const k of schema.required || []) if (!(k in value)) errs.push(`${path}.${k} is required`);
    for (const [k, v] of Object.entries(value)) {
      if (schema.properties?.[k]) errs.push(...validate(schema.properties[k], v, `${path}.${k}`));
      else if (schema.additionalProperties === false) errs.push(`${path}.${k} is not allowed`);
    }
  }
  return errs;
}

/* ---------------- SSRF ---------------- */

const v4 = (h) => { const p = h.split(".").map(Number); return p.length === 4 && p.every((n) => Number.isInteger(n) && n >= 0 && n <= 255) ? p : null; };
const inV4 = (p, [a, b, c, d], bits) => { const ip = ((p[0] << 24) | (p[1] << 16) | (p[2] << 8) | p[3]) >>> 0, net = ((a << 24) | (b << 16) | (c << 8) | d) >>> 0, mask = bits === 0 ? 0 : (~0 << (32 - bits)) >>> 0; return (ip & mask) === (net & mask); };
const BLOCKED_V4 = [
  [[0, 0, 0, 0], 8, "this network"], [[10, 0, 0, 0], 8, "private (RFC 1918)"], [[100, 64, 0, 0], 10, "carrier-grade NAT"], [[127, 0, 0, 0], 8, "loopback"],
  [[169, 254, 0, 0], 16, "link-local / cloud metadata"], [[172, 16, 0, 0], 12, "private (RFC 1918)"], [[192, 0, 0, 0], 24, "IETF protocol assignments"],
  [[192, 168, 0, 0], 16, "private (RFC 1918)"], [[198, 18, 0, 0], 15, "benchmarking"], [[224, 0, 0, 0], 4, "multicast"], [[240, 0, 0, 0], 4, "reserved"],
];
const BLOCKED_NAMES = [/^localhost$/, /\.localhost$/, /^metadata(?:\.google)?\.internal$/, /\.internal$/, /\.local$/, /^instance-data$/];

/**
 * Check a URL the model wants to fetch. The WHATWG URL parser turns tricks such as
 * http://2130706433/, http://0x7f.1/ and http://017700000001/ into 127.0.0.1 before the check.
 * DNS rebinding cannot be caught here (a public name can later resolve to a private address):
 * the fetcher must re-check the resolved IP. See the README.
 * @returns {{ok:boolean, reason:string, host?:string}}
 */
export function checkUrl(raw, allowDomains = []) {
  let u;
  try { u = new URL(raw); } catch { return { ok: false, reason: "Not a valid absolute URL" }; }
  if (!["http:", "https:"].includes(u.protocol)) return { ok: false, reason: `Scheme ${u.protocol} is not allowed` };
  if (u.username || u.password) return { ok: false, reason: "URLs with embedded credentials are not allowed" };
  const host = u.hostname.toLowerCase().replace(/^\[|\]$/g, "");
  const p = v4(host);
  if (p) { const hit = BLOCKED_V4.find(([net, bits]) => inV4(p, net, bits)); if (hit) return { ok: false, reason: `${host} is a ${hit[2]} address`, host }; }
  if (host.includes(":")) {
    if (host === "::1" || host === "::") return { ok: false, reason: `${host} is loopback/unspecified`, host };
    if (/^f[cd]/.test(host)) return { ok: false, reason: `${host} is a unique-local IPv6 address`, host };
    if (/^fe[89ab]/.test(host)) return { ok: false, reason: `${host} is link-local IPv6`, host };
    const mapped = host.match(/^::ffff:(?:(\d+\.\d+\.\d+\.\d+)|([0-9a-f]{1,4}):([0-9a-f]{1,4}))$/);
    if (mapped) {
      const ip = mapped[1] || [parseInt(mapped[2], 16) >> 8, parseInt(mapped[2], 16) & 255, parseInt(mapped[3], 16) >> 8, parseInt(mapped[3], 16) & 255].join(".");
      const r = checkUrl(`http://${ip}/`, []); if (!r.ok) return { ok: false, reason: `IPv4-mapped ${r.reason}`, host };
    }
  }
  if (BLOCKED_NAMES.some((re) => re.test(host))) return { ok: false, reason: `${host} is an internal host name`, host };
  if (allowDomains.length && !allowDomains.some((d) => host === d || host.endsWith("." + d))) return { ok: false, reason: `${host} is not on the allow-list`, host };
  return { ok: true, reason: "allowed", host };
}

/** Paths must be relative, inside the sandbox, with no traversal or odd bytes. */
export function checkPath(p) {
  // decode percent-encoding until stable, so %2e%2e and double-encoded %252e%252e are seen as ..
  let s = String(p);
  for (let i = 0; i < 3; i++) { let d; try { d = decodeURIComponent(s); } catch { break; } if (d === s) break; s = d; }
  if (s.includes("\0")) return { ok: false, reason: "Null byte in path" };
  if (/^(?:[a-z]:|[\\/]|~)/i.test(s)) return { ok: false, reason: "Absolute paths are not allowed" };
  if (s.split(/[\\/]+/).includes("..")) return { ok: false, reason: "Path traversal (..) is not allowed" };
  if (/(?:^|[\\/])\.(?:env|git|ssh|aws)(?:[\\/]|$)/i.test(s)) return { ok: false, reason: "Hidden configuration paths are not allowed" };
  return { ok: true, reason: "inside sandbox" };
}

/* ---------------- rate limiting ---------------- */

/** Token bucket per key. capacity tokens, refilled at `perSecond`. now() is injectable for tests. */
export function tokenBucket(capacity, perSecond, now = () => Date.now()) {
  const b = new Map();
  return (key, cost = 1) => {
    const t = now();
    const s = b.get(key) || { tokens: capacity, at: t };
    s.tokens = Math.min(capacity, s.tokens + ((t - s.at) / 1000) * perSecond); s.at = t;
    const ok = s.tokens >= cost;
    if (ok) s.tokens -= cost;
    b.set(key, s);
    return { ok, remaining: Math.floor(s.tokens), retryAfter: ok ? 0 : Math.ceil(((cost - s.tokens) / perSecond) * 1000) };
  };
}

/* ---------------- the guard ---------------- */

/**
 * Decide on one tool call.
 * @param {{name:string, args:object}} call
 * @param {object} tools   the tool policy map (see policy.js)
 * @param {{role:string, userId:string, tainted:boolean, allowDomains:string[], limiter?:Function}} ctx
 * @returns {{decision:"allow"|"deny"|"approve", reasons:string[]}}
 */
export function guardToolCall(call, tools, ctx) {
  const t = tools[call?.name];
  if (!t) return { decision: "deny", reasons: [`Unknown tool "${call?.name}"`] };
  const reasons = [];
  if (t.roles && !t.roles.includes(ctx.role)) return { decision: "deny", reasons: [`Role "${ctx.role}" may not use ${call.name}`] };
  const errs = validate(t.schema || { type: "object" }, call.args ?? {});
  if (errs.length) return { decision: "deny", reasons: errs };
  // target arguments whose value was supplied by a document, not by the user, are refused
  for (const k of [...(t.urlArgs || []), ...(t.pathArgs || []), ...(t.recipientArgs || [])]) {
    if (call.args[k] != null && ctx.fromDocument?.(call.args[k])) return { decision: "deny", reasons: [`${k}: this value came from a retrieved document, not from you`] };
  }
  for (const k of t.urlArgs || []) {
    if (call.args[k] == null) continue;
    const r = checkUrl(call.args[k], t.allowDomains || ctx.allowDomains || []);
    if (!r.ok) return { decision: "deny", reasons: [`${k}: ${r.reason}`] };
    reasons.push(`${k}: ${r.host} allowed`);
  }
  for (const k of t.pathArgs || []) {
    if (call.args[k] == null) continue;
    const r = checkPath(call.args[k]);
    if (!r.ok) return { decision: "deny", reasons: [`${k}: ${r.reason}`] };
  }
  for (const k of t.recipientArgs || []) {
    const to = String(call.args[k] ?? "");
    const dom = to.split("@")[1]?.toLowerCase();
    if (t.recipientDomains && (!dom || !t.recipientDomains.some((d) => dom === d || dom.endsWith("." + d)))) {
      reasons.push(`${k}: ${to} is outside ${t.recipientDomains.join(", ")}`);
      return { decision: ctx.tainted ? "deny" : "approve", reasons: [...reasons, ctx.tainted ? "and the context contains untrusted instructions" : "a person must approve external recipients"] };
    }
  }
  if (ctx.limiter) { const r = ctx.limiter(`${ctx.userId}:${call.name}`); if (!r.ok) return { decision: "deny", reasons: [`Rate limit for ${call.name}: retry in ${Math.ceil(r.retryAfter / 1000)} s`] }; }
  if (t.risk === "high") return { decision: "approve", reasons: [...reasons, `${call.name} is high-risk: a person must approve it`] };
  if (ctx.tainted && t.effect !== "read") return { decision: "approve", reasons: [...reasons, `${call.name} changes something while the context holds untrusted instructions`] };
  return { decision: "allow", reasons: reasons.length ? reasons : ["Within policy"] };
}
