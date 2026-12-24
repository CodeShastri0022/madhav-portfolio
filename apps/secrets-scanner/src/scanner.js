// The scanner: runs every rule, then weighs context so each finding says why it is, or is not, a real secret.
//
// Score = rule confidence + the rule's own adjustment + context adjustments, clamped to 0–1.
// A finding is reported when its score reaches the threshold (default 0.5); lower ones are kept as
// "dismissed" with their reasons, so you can see what the scanner chose to ignore and why.
import { RULES } from "./rules.js";
import { entropy, patterned } from "./checks.js";

// Values that are obviously not real: documentation placeholders and template variables.
const PLACEHOLDER = [
  [/^(?:x+|\*+|\.{3,}|-+|_+|0+|#+)$/i, "Only filler characters"],
  [/(?:your|my|the)[_-]?(?:api[_-]?)?(?:key|token|secret|password)|<[^>]+>|\[[^\]]+\]/i, "A fill-in-the-blank placeholder"],
  [/\b(?:example|sample|dummy|fake|placeholder|changeme|change[_-]?me|redacted|replace[_-]?me|todo|xxx+|insert|lorem)\b|EXAMPLE/i, "Marked as an example or placeholder"],
  [/\$\{[^}]+\}|#\{[^}]+\}/, "Contains a ${…} expression, so the real value is filled in when the code runs"],
  [/^\$\{?[A-Z0-9_]+\}?$|^\{\{.*\}\}$|^%\(?[a-z_]+\)?s?$|process\.env|os\.environ|getenv|ENV\[/i, "A reference to an environment variable or template, not a value"],
];

// Lines that say the value is deliberately fake or allowed.
const INLINE_ALLOW = /(?:secrets-scanner|gitleaks|pragma):\s*allow|nosec|noqa:\s*secret/i;

// Paths where matches are usually test fixtures or docs. Lowers confidence; never hides critical findings.
const LOW_RISK_PATH = /(?:^|\/)(?:tests?|__tests__|spec|fixtures?|mocks?|examples?|docs?|samples?)(?:\/|$)|\.(?:md|rst|txt)$|(?:_test|\.test|\.spec)\.[a-z]+$/i;
const EXAMPLE_FILE = /\.(?:example|sample|template|dist|tpl)$|(?:^|\/)examples?\//i;
const NEVER_COMMIT = /(?:^|\/)(?:\.env(?:\.(?:local|prod|production|dev|development|staging|test))?|id_rsa|id_ed25519|.*\.pem|.*\.p12|.*\.pfx|credentials(?:\.json)?|\.npmrc|\.pypirc|\.netrc)$/i;

export const DEFAULTS = { threshold: 0.5, contextLines: 1 };

/**
 * Scan one text. Returns { findings, dismissed } where each item is
 * { rule, name, severity, file, line, col, secret, masked, score, pro, con, snippet }.
 */
export function scanText(text, { file = "input", threshold = DEFAULTS.threshold, rules = RULES, allowlist = [] } = {}) {
  const lines = text.split("\n");
  const starts = [0];
  for (let i = 0; i < text.length; i++) if (text[i] === "\n") starts.push(i + 1);
  const lineOf = (idx) => { let lo = 0, hi = starts.length - 1; while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (starts[mid] <= idx) lo = mid; else hi = mid - 1; } return lo; };

  const seen = new Set(), findings = [], dismissed = [];
  for (const rule of rules) {
    rule.re.lastIndex = 0;
    for (const m of text.matchAll(rule.re)) {
      const secret = m[rule.group || 0];
      const at = m.index + m[0].indexOf(secret);
      const ln = lineOf(at);
      const key = `${at}:${secret.length}`;
      if (seen.has(key)) continue; // a more specific rule already claimed this exact span
      const around = lines.slice(Math.max(0, ln - 2), ln + 3).join("\n");
      const r = rule.check(m, { around, file });
      let score = rule.confidence + (r.adjust || 0);
      const pro = [...r.pro], con = [...r.con];

      // Placeholder and pattern checks look at the secret-bearing part only (for a URL, its password).
      const value = rule.valueGroup ? m[rule.valueGroup] : secret;
      for (const [re, why] of PLACEHOLDER) if (re.test(value)) { con.push(why); score -= 0.5; break; }
      const bare = value.replace(/^[a-z]+(?:_[a-z]+)?[_-]/i, "");
      if (patterned(bare)) { con.push("A repeated or sequential pattern, like abcd or 1111"); score -= 0.5; }
      else if (bare.length >= 8 && entropy(bare) < 1.5) { con.push("Almost no randomness"); score -= 0.4; }
      if (INLINE_ALLOW.test(lines[ln])) { con.push("The line has an allow comment"); score -= 0.6; }
      if (allowlist.some((a) => secret === a || secret.includes(a))) { con.push("On your allowlist"); score -= 1; }
      if (EXAMPLE_FILE.test(file)) { con.push("In an example or template file"); score -= 0.2; }
      else if (NEVER_COMMIT.test(file)) { pro.push(`Found in ${file}, a file that should never be committed`); score += 0.15; }
      else if (LOW_RISK_PATH.test(file) && rule.severity !== "critical") { con.push("In a test, docs or example file"); score -= 0.15; }
      else if (LOW_RISK_PATH.test(file)) { con.push("In a test, docs or example file, but critical keys are reported anyway"); score -= 0.05; }

      score = Math.max(0, Math.min(1, score));
      const item = {
        rule: rule.id, name: rule.name, severity: rule.severity, file,
        line: ln + 1, col: at - starts[ln] + 1, secret, masked: mask(secret),
        entropy: +entropy(secret).toFixed(2), score: +score.toFixed(2), pro, con,
        snippet: redactLine(lines[ln], secret),
      };
      seen.add(key);
      (score >= threshold ? findings : dismissed).push(item);
    }
  }
  const order = { critical: 0, high: 1, medium: 2, low: 3 };
  const sort = (a, b) => order[a.severity] - order[b.severity] || b.score - a.score || a.line - b.line;
  return { findings: findings.sort(sort), dismissed: dismissed.sort(sort) };
}

/** Show the first 4 and last 2 characters so a person can recognise a key without the page leaking it. */
export function mask(s) {
  if (s.includes("\n") || s.length > 80) return s.slice(0, 12) + "…" + `(${s.length} chars)`;
  if (s.length <= 8) return s[0] + "•".repeat(s.length - 1);
  return s.slice(0, 4) + "•".repeat(Math.min(24, s.length - 6)) + s.slice(-2);
}

function redactLine(line = "", secret) {
  const first = secret.split("\n")[0];
  const out = line.includes(first) ? line.replace(first, mask(first)) : line;
  return out.length > 160 ? out.slice(0, 157) + "…" : out;
}

/** Scan several files: [{ path, text }]. */
export function scanFiles(files, opts = {}) {
  const findings = [], dismissed = [];
  for (const f of files) {
    const r = scanText(f.text, { ...opts, file: f.path });
    findings.push(...r.findings); dismissed.push(...r.dismissed);
  }
  return { findings, dismissed };
}
