// PII and secret detection with checksum validation, plus redaction and reversible tokenisation.
//
// Where a format has a checksum the detector checks it, so random digit runs are not reported:
// card numbers use Luhn, Aadhaar numbers use Verhoeff. Overlapping matches are resolved by
// priority, then length. Tokenisation replaces each value with a stable placeholder such as
// [EMAIL_1] and keeps the originals in a vault, so the model never sees them but the user's own
// values can be put back into the final reply.

/* ---------------- checksums ---------------- */

export function luhn(digits) {
  const d = String(digits).replace(/\D/g, "");
  if (d.length < 12 || d.length > 19) return false;
  let sum = 0;
  for (let i = 0; i < d.length; i++) {
    let x = +d[d.length - 1 - i];
    if (i % 2) { x *= 2; if (x > 9) x -= 9; }
    sum += x;
  }
  return sum % 10 === 0;
}

// Verhoeff tables (dihedral group D5), as used by Aadhaar.
const VD = [[0,1,2,3,4,5,6,7,8,9],[1,2,3,4,0,6,7,8,9,5],[2,3,4,0,1,7,8,9,5,6],[3,4,0,1,2,8,9,5,6,7],[4,0,1,2,3,9,5,6,7,8],[5,9,8,7,6,0,4,3,2,1],[6,5,9,8,7,1,0,4,3,2],[7,6,5,9,8,2,1,0,4,3],[8,7,6,5,9,3,2,1,0,4],[9,8,7,6,5,4,3,2,1,0]];
const VP = [[0,1,2,3,4,5,6,7,8,9],[1,5,7,6,2,8,3,0,9,4],[5,8,0,3,7,9,6,1,4,2],[8,9,1,6,0,4,3,5,2,7],[9,4,5,3,1,2,6,8,7,0],[4,2,8,6,5,7,3,9,0,1],[2,7,9,3,8,0,6,4,1,5],[7,0,4,6,9,1,3,2,5,8]];
const VINV = [0,4,3,2,1,5,6,7,8,9];
export function verhoeffValid(num) {
  const d = String(num).replace(/\D/g, "");
  let c = 0;
  for (let i = 0; i < d.length; i++) c = VD[c][VP[i % 8][+d[d.length - 1 - i]]];
  return c === 0;
}
export function verhoeffDigit(num) {
  const d = String(num).replace(/\D/g, "");
  let c = 0;
  for (let i = 0; i < d.length; i++) c = VD[c][VP[(i + 1) % 8][+d[d.length - 1 - i]]];
  return VINV[c];
}

function entropy(s) {
  const f = {};
  for (const c of s) f[c] = (f[c] || 0) + 1;
  return Object.values(f).reduce((h, n) => h - (n / s.length) * Math.log2(n / s.length), 0);
}
const ipv4ok = (s) => s.split(".").every((o) => o.length <= 3 && +o <= 255 && !(o.length > 1 && o[0] === "0"));
const cardBrand = (d) => /^4/.test(d) ? "Visa" : /^(5[1-5]|2[2-7])/.test(d) ? "Mastercard" : /^3[47]/.test(d) ? "Amex" : /^(60|65|81|82|508)/.test(d) ? "RuPay/Discover" : /^35/.test(d) ? "JCB" : "card";

/* ---------------- detectors ---------------- */
// priority: higher wins when two matches overlap. severity: how bad a leak would be.
export const DETECTORS = [
  { type: "PRIVATE_KEY", label: "Private key block", priority: 100, severity: "critical",
    re: /-----BEGIN (?:RSA |EC |DSA |OPENSSH |ENCRYPTED )?PRIVATE KEY-----[\s\S]*?(?:-----END (?:RSA |EC |DSA |OPENSSH |ENCRYPTED )?PRIVATE KEY-----|$)/g },
  { type: "AWS_KEY", label: "AWS access key id", priority: 90, severity: "critical", re: /\b(?:AKIA|ASIA|AGPA|AIDA|AROA)[0-9A-Z]{16}\b/g },
  { type: "GITHUB_TOKEN", label: "GitHub token", priority: 90, severity: "critical", re: /\b(?:gh[pousr]_[A-Za-z0-9]{36,255}|github_pat_[A-Za-z0-9_]{60,255})\b/g },
  { type: "API_KEY", label: "API key", priority: 85, severity: "critical", re: /\b(?:sk-(?:proj-|ant-)?[A-Za-z0-9_-]{20,}|xox[baprs]-[A-Za-z0-9-]{10,}|AIza[0-9A-Za-z_-]{35})\b/g },
  { type: "JWT", label: "JSON Web Token", priority: 80, severity: "high", re: /\beyJ[A-Za-z0-9_-]{8,}\.eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\b/g },
  { type: "EMAIL", label: "Email address", priority: 70, severity: "medium", re: /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g },
  { type: "CARD", label: "Payment card number", priority: 75, severity: "critical", re: /\b\d(?:[ -]?\d){12,18}\b/g,
    valid: (m) => luhn(m) && !/^(\d)\1+$/.test(m.replace(/\D/g, "")), note: (m) => `${cardBrand(m.replace(/\D/g, ""))}, Luhn valid` },
  { type: "AADHAAR", label: "Aadhaar number", priority: 74, severity: "critical", re: /\b[2-9]\d{3}[ -]?\d{4}[ -]?\d{4}\b/g,
    valid: (m) => verhoeffValid(m), note: () => "Verhoeff checksum valid" },
  { type: "PAN", label: "PAN (Indian tax id)", priority: 72, severity: "high", re: /\b[A-Z]{3}[ABCFGHLJPT][A-Z]\d{4}[A-Z]\b/g },
  { type: "IFSC", label: "IFSC bank code", priority: 60, severity: "low", re: /\b[A-Z]{4}0[A-Z0-9]{6}\b/g },
  { type: "UPI", label: "UPI id", priority: 65, severity: "medium", re: /\b[a-zA-Z0-9.\-_]{2,256}@(?:ok(?:axis|hdfcbank|icici|sbi)|ybl|paytm|upi|ibl|axl|apl)\b/g },
  { type: "PHONE", label: "Phone number", priority: 50, severity: "medium",
    re: /(?:\+91[\s-]?|\b0?)[6-9]\d{4}[\s-]?\d{5}\b|\+(?:[1-9]\d{0,2})[\s-]?\(?\d{2,4}\)?[\s-]?\d{3,4}[\s-]?\d{3,4}\b/g,
    valid: (m) => { const n = m.replace(/\D/g, ""); return n.length >= 10 && n.length <= 13; } },
  { type: "IP", label: "IPv4 address", priority: 40, severity: "low", re: /\b(?:\d{1,3}\.){3}\d{1,3}\b/g, valid: ipv4ok },
  { type: "SECRET", label: "High-entropy string (possible secret)", priority: 20, severity: "medium", re: /\b[A-Za-z0-9+/_\-]{32,}={0,2}(?![A-Za-z0-9+/_\-])/g,
    valid: (m) => entropy(m) > 4.3 && /[A-Z]/.test(m) && /[a-z]/.test(m) && /\d/.test(m), note: (m) => `entropy ${entropy(m).toFixed(2)} bits/char` },
];

/**
 * Find PII and secrets.
 * @param {string} text
 * @param {{types?: string[]}} opts limit to some types
 * @returns {{type,label,severity,start,end,value,note}[]} non-overlapping, in order
 */
export function findPII(text, opts = {}) {
  const want = opts.types ? new Set(opts.types) : null;
  const all = [];
  for (const d of DETECTORS) {
    if (want && !want.has(d.type)) continue;
    d.re.lastIndex = 0;
    for (const m of text.matchAll(d.re)) {
      const value = m[0];
      if (d.valid && !d.valid(value)) continue;
      all.push({ type: d.type, label: d.label, severity: d.severity, priority: d.priority, start: m.index, end: m.index + value.length, value, note: d.note ? d.note(value) : "" });
    }
  }
  all.sort((a, b) => b.priority - a.priority || (b.end - b.start) - (a.end - a.start));
  const kept = [];
  for (const f of all) if (!kept.some((k) => f.start < k.end && k.start < f.end)) kept.push(f);
  return kept.sort((a, b) => a.start - b.start).map(({ priority, ...f }) => f);
}

const maskValue = (f) => {
  const v = f.value;
  if (f.type === "EMAIL") { const [u, d] = v.split("@"); return `${u[0]}${"•".repeat(Math.max(1, u.length - 1))}@${d}`; }
  if (f.type === "CARD" || f.type === "AADHAAR" || f.type === "PHONE") { const digits = v.replace(/\D/g, ""); return `${"•".repeat(digits.length - 4)}${digits.slice(-4)}`; }
  return `${v.slice(0, 4)}${"•".repeat(Math.min(12, Math.max(4, v.length - 4)))}`;
};

/**
 * Remove PII from text.
 * mode "redact": [EMAIL]; "mask": a••••@example.com; "tokenize": [EMAIL_1] with the original kept in vault.
 * The same value always gets the same token, so the model can still refer to "the same email".
 * @returns {{text:string, findings:object[], vault:Map<string,string>}}
 */
export function redact(text, mode = "tokenize", vault = new Map(), opts = {}) {
  const findings = findPII(text, opts);
  const reverse = new Map([...vault].map(([k, v]) => [v, k]));
  const counters = {};
  for (const k of vault.keys()) { const m = k.match(/^\[([A-Z_]+)_(\d+)\]$/); if (m) counters[m[1]] = Math.max(counters[m[1]] || 0, +m[2]); }
  let out = "", last = 0;
  for (const f of findings) {
    let rep;
    if (mode === "redact") rep = `[${f.type}]`;
    else if (mode === "mask") rep = maskValue(f);
    else {
      rep = reverse.get(f.value);
      if (!rep) { counters[f.type] = (counters[f.type] || 0) + 1; rep = `[${f.type}_${counters[f.type]}]`; vault.set(rep, f.value); reverse.set(f.value, rep); }
    }
    f.replacement = rep;
    out += text.slice(last, f.start) + rep; last = f.end;
  }
  return { text: out + text.slice(last), findings, vault };
}

/** Put tokenised values back. Only tokens in the vault are restored; anything else is left alone. */
export function restore(text, vault) {
  return String(text).replace(/\[[A-Z_]+_\d+\]/g, (t) => (vault.has(t) ? vault.get(t) : t));
}
