// Scan git history from the text of `git log -p` (or `git format-patch`).
//
// Deleting a secret in a later commit doesn't remove it: every clone still has the old commit. So this
// scans every added line in every commit, then follows each secret forward to say whether it is still
// in the code today or was "removed" but still sits in history (which means: rotate it).
import { scanText } from "./scanner.js";

/** Parse `git log -p` output into [{ sha, author, date, subject, files: [{ path, added: [{line, text}], removed: [text] }] }]. */
export function parseLog(text) {
  const commits = [];
  let c = null, f = null, newLine = 0, inMsg = false, inHunk = false;
  for (const raw of text.split("\n")) {
    const m = /^commit ([0-9a-f]{7,40})/.exec(raw);
    if (m) { c = { sha: m[1], author: "", date: "", subject: "", files: [] }; commits.push(c); f = null; inMsg = false; continue; }
    if (!c) continue;
    if (!f) {
      if (raw.startsWith("Author:")) { c.author = raw.slice(7).trim().replace(/\s*<[^>]*>/, ""); continue; }
      if (raw.startsWith("Date:")) { c.date = raw.slice(5).trim(); inMsg = true; continue; }
      if (inMsg && raw.startsWith("    ") && !c.subject) { c.subject = raw.trim(); continue; }
    }
    const d = /^diff --git a\/(.+?) b\/(.+)$/.exec(raw);
    if (d) { f = { path: d[2], added: [], removed: [] }; c.files.push(f); inMsg = false; inHunk = false; continue; }
    if (!f) continue;
    const h = /^@@ -\d+(?:,\d+)? \+(\d+)(?:,\d+)? @@/.exec(raw);
    if (h) { newLine = +h[1]; inHunk = true; continue; }
    // "--- a/x" and "+++ b/x" are file headers only before the first hunk. Inside a hunk, a removed
    // line can itself start with dashes (a PEM "-----BEGIN" line becomes "------BEGIN").
    if (!inHunk) continue;
    if (raw.startsWith("+")) { f.added.push({ line: newLine, text: raw.slice(1) }); newLine++; }
    else if (raw.startsWith("-")) f.removed.push(raw.slice(1));
    else if (raw.startsWith(" ")) newLine++;
  }
  return commits;
}

/**
 * Scan a parsed history, oldest commit first. Returns findings with
 * { ...finding, sha, subject, author, date, status: "present" | "removed", removedIn }.
 */
export function scanHistory(logText, opts = {}) {
  const commits = parseLog(logText).reverse(); // git log prints newest first
  const live = new Map(); // secret -> finding still present in the working tree
  const all = [];
  for (const c of commits) {
    for (const f of c.files) {
      // Removals first: a line that changed shows as "-old" then "+new".
      for (const gone of f.removed) {
        for (const [secret, fd] of live) {
          if (fd.file === f.path && gone.includes(secret.split("\n")[0])) { fd.status = "removed"; fd.removedIn = c.sha.slice(0, 7); live.delete(secret); }
        }
      }
      if (!f.added.length) continue;
      const text = f.added.map((a) => a.text).join("\n");
      const { findings } = scanText(text, { ...opts, file: f.path });
      for (const fd of findings) {
        const hit = { ...fd, line: f.added[fd.line - 1]?.line ?? fd.line, sha: c.sha.slice(0, 7), subject: c.subject, author: c.author, date: c.date, status: "present", removedIn: null };
        if (live.has(fd.secret)) continue; // the same secret re-added: keep the first sighting
        live.set(fd.secret, hit);
        all.push(hit);
      }
    }
  }
  return all;
}
