// SARIF 2.1.0 output, so GitHub code scanning can show findings inline on pull requests.
import { RULES } from "./rules.js";

const LEVEL = { critical: "error", high: "error", medium: "warning", low: "note" };

export function toSarif(findings) {
  return {
    $schema: "https://json.schemastore.org/sarif-2.1.0.json",
    version: "2.1.0",
    runs: [{
      tool: { driver: { name: "secrets-scanner", informationUri: "https://github.com/CodeShastri0022/engineering-apps", rules: RULES.map((r) => ({ id: r.id, name: r.name, defaultConfiguration: { level: LEVEL[r.severity] } })) } },
      results: findings.map((f) => ({
        ruleId: f.rule,
        level: LEVEL[f.severity],
        message: { text: `${f.name} (${f.masked}), score ${f.score}. ${f.pro.join(". ")}${f.con.length ? `. Against: ${f.con.join(". ")}` : ""}` },
        locations: [{ physicalLocation: { artifactLocation: { uri: f.file }, region: { startLine: f.line, startColumn: f.col } } }],
        partialFingerprints: { secretHash: hash(f.rule + f.secret) },
      })),
    }],
  };
}

// FNV-1a: a stable fingerprint that doesn't put the secret itself in the report.
function hash(s) { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; } return h.toString(16).padStart(8, "0"); }
