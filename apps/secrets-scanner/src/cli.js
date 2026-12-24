#!/usr/bin/env node
// Command line: scan a folder, a git history, or measure the scanner.
//   secrets-scanner [path]          scan files under path (default: .)
//   secrets-scanner --git [path]    scan every commit of the repository at path
//   secrets-scanner --eval          print precision and recall on the labelled sets
// Flags: --json, --sarif, --threshold 0.5, --show-dismissed. Exit code 1 when anything is found, for CI.
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { execFileSync } from "node:child_process";
import { scanFiles } from "./scanner.js";
import { scanHistory } from "./history.js";
import { toSarif } from "./sarif.js";

const args = process.argv.slice(2);
const flag = (f) => args.includes(f);
const val = (f, d) => { const i = args.indexOf(f); return i >= 0 ? args[i + 1] : d; };
const target = args.find((a, i) => !a.startsWith("--") && args[i - 1] !== "--threshold") || ".";
const threshold = Number(val("--threshold", 0.5));

const SKIP_DIR = new Set([".git", "node_modules", "dist", "build", ".venv", "venv", "__pycache__", "vendor"]);
const SKIP_EXT = /\.(?:png|jpe?g|gif|webp|ico|pdf|zip|gz|tgz|woff2?|ttf|mp4|wasm|lock)$/i;
function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name), st = statSync(p);
    if (st.isDirectory()) { if (!SKIP_DIR.has(name)) walk(p, out); }
    else if (!SKIP_EXT.test(name) && st.size < 1_000_000) out.push(p);
  }
  return out;
}

if (flag("--eval")) {
  const { evaluate } = await import("./evaluate.js");
  const { DEV, HOLDOUT } = await import("./dataset.js");
  for (const [n, s] of [["DEV", DEV], ["HOLDOUT", HOLDOUT]]) {
    const r = evaluate(s, { threshold });
    console.log(`${n.padEnd(8)} precision ${r.precision.toFixed(3)}  recall ${r.recall.toFixed(3)}  (TP ${r.tp}, FP ${r.fp}, FN ${r.fn}, TN ${r.tn})`);
    for (const m of r.misses) console.log(`  missed: ${m}`);
    for (const f of r.falseAlarms) console.log(`  false alarm: ${f}`);
  }
  process.exit(0);
}

let findings, dismissed = [];
if (flag("--git")) {
  const log = execFileSync("git", ["-C", target, "log", "-p", "--no-color", "--no-ext-diff", "--all"], { maxBuffer: 256 * 1024 * 1024 }).toString();
  findings = scanHistory(log, { threshold });
} else {
  const files = walk(target).map((p) => ({ path: relative(target, p) || p, text: readFileSync(p, "utf8") }));
  ({ findings, dismissed } = scanFiles(files, { threshold }));
}

if (flag("--sarif")) console.log(JSON.stringify(toSarif(findings), null, 2));
else if (flag("--json")) console.log(JSON.stringify({ findings: findings.map(({ secret, ...f }) => f) }, null, 2));
else {
  for (const f of findings) {
    const where = f.sha ? `${f.file}:${f.line} in ${f.sha}${f.status === "removed" ? ` (removed in ${f.removedIn}, still in history)` : ""}` : `${f.file}:${f.line}`;
    console.log(`${f.severity.toUpperCase().padEnd(8)} ${f.name}  ${where}  score ${f.score}`);
    console.log(`         ${f.masked}`);
    for (const p of f.pro) console.log(`         + ${p}`);
    for (const c of f.con) console.log(`         - ${c}`);
  }
  if (flag("--show-dismissed")) for (const f of dismissed) console.log(`dismissed ${f.name} ${f.file}:${f.line} score ${f.score}: ${f.con.join("; ")}`);
  console.log(`\n${findings.length} finding${findings.length === 1 ? "" : "s"}${dismissed.length ? `, ${dismissed.length} dismissed` : ""}.`);
}
process.exit(findings.length ? 1 : 0);
