// Secret detectors. Each rule finds candidates with a regex, then `check` looks closer and returns
// evidence for and against, so every finding can explain itself.
//
// confidence: the rule's starting confidence (0–1) when its pattern matches.
// group: which capture group holds the secret itself (default 0).
import { githubChecksumOk, b64json, entropy } from "./checks.js";

const ev = (pro = [], con = [], adjust = 0) => ({ pro, con, adjust });

export const RULES = [
  {
    id: "private-key", name: "Private key", severity: "critical", confidence: 0.9,
    re: /-----BEGIN ((?:RSA |EC |DSA |OPENSSH |ENCRYPTED |PGP )?PRIVATE KEY(?: BLOCK)?)-----([\s\S]{0,4000}?)-----END \1-----/g,
    check(m) {
      const body = m[2].replace(/[\s\\n"'+,]/g, "");
      if (m[1].startsWith("ENCRYPTED")) return ev(["PEM private key block"], ["The key is encrypted with a passphrase, so it is useless without it"], -0.6);
      if (body.length < 40) return ev(["PEM private key header"], ["The body is too short to be a real key"], -0.6);
      return ev([`PEM ${m[1].toLowerCase()} with a ${body.length}-character body`]);
    },
  },
  {
    id: "aws-access-key", name: "AWS access key ID", severity: "high", confidence: 0.75,
    re: /\b((?:AKIA|ASIA|ABIA|ACCA)[A-Z2-7]{16})\b/g, group: 1,
    check(m, ctx) {
      const pro = [`Starts with ${m[1].slice(0, 4)} (${m[1].startsWith("ASIA") ? "temporary STS key" : "long-term key"}) and uses AWS's base32 alphabet`];
      if (/aws_secret_access_key|secret[_-]?access/i.test(ctx.around)) return ev([...pro, "A secret access key is set nearby"], [], 0.15);
      return ev(pro);
    },
  },
  {
    id: "aws-secret-key", name: "AWS secret access key", severity: "critical", confidence: 0.7,
    re: /(?:aws_secret_access_key|aws_secret_key|secret_access_key)["']?\s*[:=]\s*["']?([A-Za-z0-9/+]{40})(?![A-Za-z0-9/+])/gi, group: 1,
    check(m) { const h = entropy(m[1]); return h > 4.2 ? ev([`40 characters with ${h.toFixed(2)} bits of entropy per character`], [], 0.15) : ev([], [`Low entropy (${h.toFixed(2)})`], -0.4); },
  },
  {
    id: "github-token", name: "GitHub token", severity: "critical", confidence: 0.6,
    re: /\b(gh[pousr]_[A-Za-z0-9]{36})\b/g, group: 1,
    check(m) {
      const kind = { p: "personal access token", o: "OAuth token", u: "user-to-server token", s: "server-to-server token", r: "refresh token" }[m[1][2]];
      return githubChecksumOk(m[1])
        ? ev([`GitHub ${kind}`, "Its CRC-32 checksum is valid, so it has the structure of a really issued token"], [], 0.35)
        : ev([`Looks like a GitHub ${kind}`], ["Its checksum is wrong, so GitHub never issued it: probably a made-up example"], -0.45);
    },
  },
  {
    id: "github-fine-grained", name: "GitHub fine-grained token", severity: "critical", confidence: 0.85,
    re: /\b(github_pat_[A-Za-z0-9]{22}_[A-Za-z0-9]{59})\b/g, group: 1,
    check: () => ev(["Fine-grained personal access token format: github_pat_, 22 characters, an underscore, 59 characters"]),
  },
  {
    id: "slack-token", name: "Slack token", severity: "high", confidence: 0.8,
    re: /\b(xox[abposr]-[0-9]{8,13}-[0-9]{8,13}(?:-[0-9]{8,13})?-[A-Za-z0-9]{24,34})\b/g, group: 1,
    check: (m) => ev([`Slack ${{ b: "bot", p: "user", a: "app", o: "OAuth", s: "session", r: "refresh" }[m[1][3]]} token with numeric team and user IDs`]),
  },
  {
    id: "slack-webhook", name: "Slack webhook URL", severity: "medium", confidence: 0.85,
    re: /(https:\/\/hooks\.slack\.com\/services\/T[A-Z0-9]{8,12}\/B[A-Z0-9]{8,12}\/[A-Za-z0-9]{24})/g, group: 1,
    check: () => ev(["Incoming-webhook URL: anyone with it can post to the channel"]),
  },
  {
    id: "stripe-key", name: "Stripe secret key", severity: "critical", confidence: 0.8,
    re: /\b((?:sk|rk)_(live|test)_[A-Za-z0-9]{24,99})\b/g, group: 1,
    check: (m) => (m[2] === "live" ? ev(["Live-mode Stripe secret key: it can move real money"], [], 0.15) : ev(["Stripe secret key"], ["Test mode: it can't touch real payments, but should still not be public"], -0.3)),
  },
  {
    id: "google-api-key", name: "Google API key", severity: "medium", confidence: 0.75,
    re: /\b(AIza[0-9A-Za-z_-]{35})\b/g, group: 1,
    check: () => ev(["Google API key format: AIza plus 35 characters"], ["Browser keys are meant to be public if they are locked to referrers; check its restrictions"]),
  },
  {
    id: "openai-key", name: "OpenAI API key", severity: "high", confidence: 0.8,
    re: /\b(sk-(?:proj-|svcacct-|admin-)?[A-Za-z0-9_-]{20,}T3BlbkFJ[A-Za-z0-9_-]{20,})\b/g, group: 1,
    check: () => ev(["Contains T3BlbkFJ, the base64 of \"OpenAI\", which OpenAI keys carry in the middle"]),
  },
  {
    id: "anthropic-key", name: "Anthropic API key", severity: "high", confidence: 0.85,
    re: /\b(sk-ant-(?:api|admin)\d{2}-[A-Za-z0-9_-]{80,120})\b/g, group: 1,
    check: () => ev(["Anthropic key prefix sk-ant- with a version number"]),
  },
  {
    id: "sendgrid-key", name: "SendGrid API key", severity: "high", confidence: 0.85,
    re: /\b(SG\.[A-Za-z0-9_-]{22}\.[A-Za-z0-9_-]{43})\b/g, group: 1,
    check: () => ev(["SendGrid format: SG, a 22-character ID and a 43-character secret"]),
  },
  {
    id: "npm-token", name: "npm access token", severity: "high", confidence: 0.75,
    re: /\b(npm_[A-Za-z0-9]{36})\b/g, group: 1,
    check: () => ev(["npm token prefix and length"]),
  },
  {
    id: "jwt", name: "JSON Web Token", severity: "medium", confidence: 0.45,
    re: /\b(eyJ[A-Za-z0-9_-]{8,}\.eyJ[A-Za-z0-9_-]{8,}\.([A-Za-z0-9_-]*))/g, group: 1,
    check(m) {
      const [h, p] = m[1].split(".");
      const head = b64json(h), body = b64json(p);
      if (!head || !body) return ev([], ["Header or payload is not valid base64url JSON"], -0.4);
      const pro = [`Decodes to a ${head.alg || "?"} token`], con = [];
      if (!m[2]) con.push("No signature");
      if (head.alg === "none") con.push("alg is none");
      if (body.exp && body.exp * 1000 < Date.now()) con.push(`Expired on ${new Date(body.exp * 1000).toISOString().slice(0, 10)}`);
      else if (body.exp) pro.push("Not expired yet");
      if (body.sub || body.email) pro.push("Names a subject or email");
      return ev(pro, con, con.length ? -0.15 * con.length : 0.15);
    },
  },
  {
    id: "db-url", name: "Database URL with a password", severity: "high", confidence: 0.7,
    re: /\b((?:postgres(?:ql)?|mysql|mariadb|mongodb(?:\+srv)?|redis|rediss|amqp|mssql):\/\/[^:\s/@'"]+:([^@\s'"]{3,})@([^\s'"/:]+)[^\s'"]*)/gi, group: 1, valueGroup: 2,
    check(m) {
      const pro = [`Connection string with a ${m[2].length}-character password in it`], con = [];
      let adjust = 0;
      if (/^(?:localhost|127\.0\.0\.1|0\.0\.0\.0|\[::1\])$/i.test(m[3])) { con.push("Points at localhost, so it is probably a development database"); adjust -= 0.15; }
      if (/^(?:password|passw0rd|postgres|root|admin|secret|test|example|changeme|pass|1234\d*)$/i.test(m[2])) { con.push(`"${m[2]}" is a default password`); adjust -= 0.25; }
      return ev(pro, con, adjust);
    },
  },
  {
    id: "assignment", name: "Hard-coded password or secret", severity: "medium", confidence: 0.35,
    re: /\b([A-Za-z0-9_.-]*(?:password|passwd|pwd|secret|token|api[_-]?key|apikey|auth[_-]?key|private[_-]?key|access[_-]?key|client[_-]?secret)[A-Za-z0-9_.-]*)["']?\s*(?::=|=>|[:=])\s*(["'`])([^"'`\s]{6,})\2/gi, group: 3,
    check(m) {
      const v = m[3], h = entropy(v), pro = [`Assigned to "${m[1]}"`], con = [];
      if (h >= 3.5) pro.push(`High entropy for its length (${h.toFixed(2)} bits per character)`); else con.push(`Low entropy (${h.toFixed(2)} bits per character)`);
      if (v.length >= 16) pro.push(`${v.length} characters long`);
      return ev(pro, con, (h >= 3.5 ? 0.25 : -0.05) + (v.length >= 16 ? 0.1 : 0));
    },
  },
];
