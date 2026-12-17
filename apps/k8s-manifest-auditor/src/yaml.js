// A YAML parser and emitter for Kubernetes manifests. No dependencies.
//
// Supported: block mappings and sequences (including "- key: value" items), flow collections
// ([a, b], {k: v}, across lines), plain, single- and double-quoted scalars, literal (|) and folded (>)
// block scalars with chomping and indentation indicators, comments, and multi-document streams.
// Scalars resolve with the YAML 1.2 core schema: null, booleans, integers (decimal, 0x, 0o), floats.
// Not supported, and reported as errors rather than misread: anchors and aliases, tags, complex keys,
// and plain scalars that continue over several lines.

export class YAMLError extends Error {
  constructor(message, line) {
    super(line ? `line ${line}: ${message}` : message);
    this.line = line;
  }
}

// ---------- scalars ----------

const INT = /^[-+]?[0-9]+$/, HEX = /^0x[0-9a-fA-F]+$/, OCT = /^0o[0-7]+$/;
const FLOAT = /^[-+]?(\.[0-9]+|[0-9]+(\.[0-9]*)?)([eE][-+]?[0-9]+)?$/;

/** Resolves a plain (unquoted) scalar with the YAML 1.2 core schema. */
export function resolvePlain(s) {
  if (s === "" || s === "~" || s === "null" || s === "Null" || s === "NULL") return null;
  if (s === "true" || s === "True" || s === "TRUE") return true;
  if (s === "false" || s === "False" || s === "FALSE") return false;
  if (INT.test(s)) return parseInt(s, 10);
  if (HEX.test(s)) return parseInt(s.slice(2), 16);
  if (OCT.test(s)) return parseInt(s.slice(2), 8);
  if (FLOAT.test(s)) return parseFloat(s);
  if (/^[-+]?\.(inf|Inf|INF)$/.test(s)) return s[0] === "-" ? -Infinity : Infinity;
  if (/^\.(nan|NaN|NAN)$/.test(s)) return NaN;
  return s;
}

const ESC = { 0: "\0", a: "\x07", b: "\b", t: "\t", "\t": "\t", n: "\n", v: "\v", f: "\f", r: "\r", e: "\x1b", " ": " ", '"': '"', "/": "/", "\\": "\\", N: "\x85", _: "\xa0", L: "\u2028", P: "\u2029" };

function unescapeDouble(body, line) {
  let out = "";
  for (let i = 0; i < body.length; i++) {
    const ch = body[i];
    if (ch !== "\\") { out += ch; continue; }
    const e = body[++i];
    if (e in ESC) { out += ESC[e]; continue; }
    const len = { x: 2, u: 4, U: 8 }[e];
    if (!len) throw new YAMLError(`unknown escape \\${e}`, line);
    const hex = body.slice(i + 1, i + 1 + len);
    if (!/^[0-9a-fA-F]+$/.test(hex) || hex.length !== len) throw new YAMLError(`bad \\${e} escape`, line);
    out += String.fromCodePoint(parseInt(hex, 16));
    i += len;
  }
  return out;
}

/** Folds the line breaks inside a quoted scalar that spans lines: one break becomes a space, n+1 breaks become n newlines. */
function foldQuoted(s) {
  return s.replace(/[ \t]*\n[ \t]*((?:\n[ \t]*)*)/g, (_, extra) => (extra ? "\n".repeat(extra.split("\n").length - 1) : " "));
}

/** Reads one quoted scalar starting at src[i]; returns [value, nextIndex]. */
function readQuoted(src, i, line) {
  const q = src[i];
  let j = i + 1, body = "";
  if (q === "'") {
    for (;;) {
      if (j >= src.length) throw new YAMLError("unterminated single-quoted string", line);
      if (src[j] === "'") { if (src[j + 1] === "'") { body += "'"; j += 2; continue; } break; }
      body += src[j++];
    }
    return [foldQuoted(body), j + 1];
  }
  for (;;) {
    if (j >= src.length) throw new YAMLError("unterminated double-quoted string", line);
    if (src[j] === "\\") { body += src[j] + src[j + 1]; j += 2; continue; }
    if (src[j] === '"') break;
    body += src[j++];
  }
  // A backslash at the end of a line joins it to the next without a space.
  return [unescapeDouble(foldQuoted(body.replace(/\\\n[ \t]*/g, "")), line), j + 1];
}

// ---------- flow collections ----------

function parseFlow(src, line) {
  let i = 0;
  const ws = () => { while (i < src.length && /[\s]/.test(src[i])) i++; };
  const node = () => {
    ws();
    const ch = src[i];
    if (ch === "[") {
      i++; const arr = [];
      for (;;) {
        ws();
        if (src[i] === "]") { i++; return arr; }
        arr.push(node()); ws();
        if (src[i] === ",") { i++; continue; }
        if (src[i] === "]") { i++; return arr; }
        throw new YAMLError("expected , or ] in flow sequence", line);
      }
    }
    if (ch === "{") {
      i++; const obj = {};
      for (;;) {
        ws();
        if (src[i] === "}") { i++; return obj; }
        const k = node(); ws();
        let v = null;
        if (src[i] === ":") { i++; v = node(); ws(); }
        const key = keyString(k, line);
        if (Object.hasOwn(obj, key)) throw new YAMLError(`duplicate key "${key}"`, line);
        obj[key] = v;
        if (src[i] === ",") { i++; continue; }
        if (src[i] === "}") { i++; return obj; }
        throw new YAMLError("expected , or } in flow mapping", line);
      }
    }
    if (ch === '"' || ch === "'") { const [v, j] = readQuoted(src, i, line); i = j; return v; }
    if (ch === "&" || ch === "*" || ch === "!") throw new YAMLError("anchors, aliases and tags are not supported", line);
    const start = i;
    while (i < src.length && !",[]{}".includes(src[i]) && !(src[i] === ":" && (i + 1 >= src.length || /[\s,\]}]/.test(src[i + 1])))) i++;
    return resolvePlain(src.slice(start, i).trim().replace(/\s+/g, " "));
  };
  const v = node(); ws();
  if (i !== src.length) throw new YAMLError(`unexpected text after flow collection: "${src.slice(i, i + 20)}"`, line);
  return v;
}

const keyString = (k, line) => {
  if (k !== null && typeof k === "object") throw new YAMLError("complex keys are not supported", line);
  return k === null ? "null" : String(k);
};

// ---------- lines ----------

/** Removes a comment: '#' at the start or after whitespace, outside quotes. */
function stripComment(s) {
  let q = null;
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (q) {
      if (q === '"' && ch === "\\") { i++; continue; }
      if (ch === q) { if (q === "'" && s[i + 1] === "'") { i++; continue; } q = null; }
      continue;
    }
    if ((ch === '"' || ch === "'") && (i === 0 || /[\s\[{,:-]/.test(s[i - 1]))) { q = ch; continue; }
    if (ch === "#" && (i === 0 || /\s/.test(s[i - 1]))) return s.slice(0, i).trimEnd();
  }
  return s.trimEnd();
}

/** Finds the ": " (or final ":") that separates a mapping key from its value, outside quotes and brackets. */
function findColon(s) {
  let q = null, depth = 0;
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (q) { if (q === '"' && ch === "\\") { i++; continue; } if (ch === q) q = null; continue; }
    if ((ch === '"' || ch === "'") && (i === 0 || /[\s\[{,]/.test(s[i - 1]))) { q = ch; continue; }
    if (ch === "[" || ch === "{") depth++;
    else if (ch === "]" || ch === "}") depth--;
    else if (ch === ":" && depth === 0 && (i === s.length - 1 || s[i + 1] === " " || s[i + 1] === "\t")) return i;
  }
  return -1;
}

// ---------- block parser ----------

class Parser {
  constructor(raw) {
    this.raw = raw; // all physical lines of one document
    this.lines = [];
    raw.forEach((text, n) => {
      if (/^\t/.test(text) && text.trim()) throw new YAMLError("tabs cannot be used for indentation", n + 1);
      const body = stripComment(text);
      if (!body.trim()) return;
      this.lines.push({ indent: body.length - body.trimStart().length, text: body.trim(), n });
    });
    this.i = 0;
  }
  peek() { return this.lines[this.i]; }
  err(msg, l = this.peek()) { return new YAMLError(msg, l ? l.n + 1 : undefined); }

  parseDocument() {
    if (!this.lines.length) return null;
    const v = this.node(this.peek().indent);
    if (this.i < this.lines.length) throw this.err("unexpected content (check the indentation)");
    return v;
  }

  node(indent) {
    const l = this.peek();
    if (!l || l.indent < indent) return null;
    if (l.text === "-" || l.text.startsWith("- ")) return this.seq(l.indent);
    if (findColon(l.text) >= 0 && !/^[\[{]/.test(l.text)) return this.map(l.indent);
    // a scalar or flow collection on its own line(s)
    this.i++;
    if (/^[|>]/.test(l.text)) return this.blockScalar(l.text, l.indent - 1, l);
    return this.inlineValue(l.text, l, l.indent);
  }

  seq(indent) {
    const out = [];
    for (let l = this.peek(); l && l.indent === indent && (l.text === "-" || l.text.startsWith("- ")); l = this.peek()) {
      const rest = l.text === "-" ? "" : l.text.slice(2);
      if (!rest.trim()) { this.i++; out.push(this.childOf(indent, true)); continue; }
      // Re-read the rest of the line as if it started on its own line, at its own column.
      const offset = l.text.length - rest.trimStart().length;
      this.lines[this.i] = { indent: indent + offset, text: rest.trim(), n: l.n };
      out.push(this.node(indent + offset));
    }
    const l = this.peek();
    if (l && l.indent > indent) throw this.err("bad indentation in sequence");
    return out;
  }

  map(indent) {
    const out = {};
    for (let l = this.peek(); l && l.indent === indent; l = this.peek()) {
      if (l.text === "-" || l.text.startsWith("- ")) break;
      const c = findColon(l.text);
      if (c < 0) throw this.err("expected a mapping key (key: value)");
      const rawKey = l.text.slice(0, c).trim(), rest = l.text.slice(c + 1).trim();
      if (rawKey === "<<") throw this.err("merge keys are not supported");
      if (/^[&*!?]/.test(rawKey)) throw this.err("anchors, aliases, tags and complex keys are not supported");
      const key = /^["']/.test(rawKey) ? readQuoted(rawKey, 0, l.n + 1)[0] : keyString(resolvePlain(rawKey), l.n + 1);
      if (Object.hasOwn(out, key)) throw this.err(`duplicate key "${key}"`);
      this.i++;
      if (!rest) out[key] = this.childOf(indent, false);
      else if (/^[|>]/.test(rest)) out[key] = this.blockScalar(rest, indent, l);
      else out[key] = this.inlineValue(rest, l, indent);
    }
    const l = this.peek();
    if (l && l.indent > indent) throw this.err("bad indentation in mapping");
    return out;
  }

  /** The value below a "key:" or "-" with nothing after it. */
  childOf(indent, inSeq) {
    const next = this.peek();
    if (!next) return null;
    if (next.indent > indent) return this.node(next.indent);
    // Kubernetes style: a sequence may sit at the same indentation as its mapping key.
    if (!inSeq && next.indent === indent && (next.text === "-" || next.text.startsWith("- "))) return this.seq(indent);
    return null;
  }

  inlineValue(text, l, indent) {
    if (/^[&*!]/.test(text)) throw this.err("anchors, aliases and tags are not supported", l);
    if (text[0] === "[" || text[0] === "{") {
      let src = text;
      while (!balanced(src)) {
        const next = this.peek();
        if (!next) throw this.err("unterminated flow collection", l);
        src += "\n" + next.text; this.i++;
      }
      return parseFlow(src, l.n + 1);
    }
    if (text[0] === '"' || text[0] === "'") {
      // A quoted scalar may continue over the following physical lines, so read from the raw text.
      let src = this.raw[l.n].slice(l.indent + l.text.length - text.length);
      let [, end] = tryQuoted(src);
      let k = l.n;
      while (end < 0) {
        k++;
        if (k >= this.raw.length) throw this.err("unterminated quoted string", l);
        src += "\n" + this.raw[k];
        [, end] = tryQuoted(src);
      }
      while (this.peek() && this.peek().n <= k) this.i++;
      const tail = stripComment(src.slice(end)).trim();
      if (tail) throw this.err(`unexpected text after quoted string: "${tail}"`, l);
      return readQuoted(src.slice(0, end), 0, l.n + 1)[0];
    }
    const next = this.peek();
    if (next && next.indent > indent && findColon(next.text) < 0 && !next.text.startsWith("- ")) throw this.err("plain scalars over several lines are not supported; quote the value or use | or >", next);
    if (findColon(text) >= 0) throw this.err("a mapping cannot start on the same line as its key", l);
    return resolvePlain(text);
  }

  blockScalar(header, indent, l) {
    const m = /^([|>])([+-]?)([1-9]?)([+-]?)$/.exec(header);
    if (!m) throw this.err(`bad block scalar header "${header}"`, l);
    const literal = m[1] === "|", chomp = m[2] || m[4], explicit = m[3] ? indent + +m[3] : 0;
    // Consume raw physical lines (comments inside are content), from the line after the header.
    const body = [];
    let k = l.n + 1, contentIndent = explicit;
    for (; k < this.raw.length; k++) {
      const t = this.raw[k], ind = t.length - t.trimStart().length;
      if (!t.trim()) { body.push(""); continue; }
      if (!contentIndent) { if (ind <= indent) break; contentIndent = ind; }
      if (ind < contentIndent) break;
      body.push(t.slice(contentIndent));
    }
    while (this.peek() && this.peek().n < k) this.i++;
    // trailing empty lines belong to chomping
    let trail = 0;
    while (body.length && body.at(-1) === "") { body.pop(); trail++; }
    let text;
    if (literal) text = body.join("\n");
    else {
      text = "";
      body.forEach((ln, j) => {
        if (j === 0) { text = ln; return; }
        const prev = body[j - 1];
        const moreIndented = /^\s/.test(ln) || /^\s/.test(prev);
        if (ln === "") text += "\n";
        else if (prev === "" || moreIndented) text += (prev === "" && !moreIndented ? "" : "\n") + ln;
        else text += " " + ln;
      });
    }
    if (!body.length) return chomp === "+" ? "\n".repeat(trail) : "";
    if (chomp === "-") return text;
    if (chomp === "+") return text + "\n" + "\n".repeat(trail);
    return text + "\n";
  }
}

function tryQuoted(src) {
  try { const [v, end] = readQuoted(src, 0, 0); return [v, end]; } catch { return [null, -1]; }
}

function balanced(s) {
  let d = 0, q = null;
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (q) { if (q === '"' && ch === "\\") { i++; continue; } if (ch === q) q = null; continue; }
    if (ch === '"' || ch === "'") q = ch;
    else if (ch === "[" || ch === "{") d++;
    else if (ch === "]" || ch === "}") d--;
  }
  return d <= 0 && !q;
}

/** Parses a YAML stream into an array of documents. Each document records its first line for error reporting. */
export function parseAll(text) {
  const all = text.replace(/\r\n?/g, "\n").replace(/^\uFEFF/, "").split("\n");
  const docs = [];
  let cur = [], start = 0, explicit = false;
  const flush = () => {
    const d = cur.findIndex((t) => /^%/.test(t));
    if (d >= 0) throw new YAMLError("directives (%YAML, %TAG) are not supported", start + d + 1);
    const blank = cur.map((t) => stripComment(t).trim()).every((t) => !t);
    if (!blank || explicit) {
      const lines = new Array(start).fill("").concat(cur);
      docs.push({ value: blank ? null : new Parser(lines).parseDocument(), line: start + 1 });
    }
    cur = [];
  };
  all.forEach((t, n) => {
    if (/^---(\s|$)/.test(t)) {
      flush(); explicit = true; start = n + 1;
      const rest = stripComment(t.slice(3)).trim();
      if (rest) throw new YAMLError("content on a --- line is not supported", n + 1);
      return;
    }
    if (/^\.\.\.(\s|$)/.test(t)) { flush(); explicit = false; start = n + 1; return; }
    cur.push(t);
  });
  flush();
  return docs;
}

export const parse = (text) => {
  const d = parseAll(text);
  if (d.length > 1) throw new YAMLError("expected one document, found " + d.length);
  return d.length ? d[0].value : null;
};

// ---------- emitter ----------

/** True when a string must be quoted to read back as the same string. */
function needsQuotes(s) {
  if (s === "") return true;
  if (resolvePlain(s) !== s) return true;
  // Also quote what a YAML 1.1 reader (PyYAML, older Kubernetes tooling) would not read as a string.
  if (/^(y|Y|yes|Yes|YES|n|N|no|No|NO|on|On|ON|off|Off|OFF)$/.test(s)) return true;
  if (/^[-+]?(0[0-7_]+|0b[01_]+|[0-9][0-9_]*(:[0-5]?[0-9])+(\.[0-9_]*)?|[0-9][0-9_]*(\.[0-9_]*)?|\.[0-9_]+)$/.test(s.replace(/[eE][-+]?[0-9]+$/, ""))) return true;
  if (/^\d{4}-\d\d?-\d\d?([Tt ].*)?$/.test(s)) return true;
  if (s === "=" || s === "<<") return true;
  if (/^[\s]|[\s]$/.test(s)) return true;
  if (/^[-?:,\[\]{}#&*!|>'"%@`]/.test(s)) return true;
  if (/: |:$| #|[\n\t\r]|[\x00-\x1f\x7f\u0085\u2028\u2029]/.test(s)) return true;
  return false;
}

const scalar = (v) => {
  if (v === null || v === undefined) return "null";
  if (typeof v === "boolean") return String(v);
  if (typeof v === "number") return Number.isNaN(v) ? ".nan" : v === Infinity ? ".inf" : v === -Infinity ? "-.inf" : String(v);
  return needsQuotes(v) ? JSON.stringify(v) : v;
};

/** Emits block-style YAML with two-space indentation; sequences are indented under their key. */
export function dump(value, indent = 0) {
  const pad = " ".repeat(indent);
  if (Array.isArray(value)) {
    if (!value.length) return "[]";
    return value.map((v) => {
      if (v !== null && typeof v === "object" && Object.keys(v).length && !Array.isArray(v)) {
        const inner = dump(v, indent + 2);
        return `${pad}- ${inner.slice(indent + 2)}`;
      }
      if (Array.isArray(v) && v.length) return `${pad}-\n${dump(v, indent + 2)}`;
      return `${pad}- ${Array.isArray(v) ? "[]" : v !== null && typeof v === "object" ? "{}" : scalar(v)}`;
    }).join("\n");
  }
  if (value !== null && typeof value === "object") {
    const keys = Object.keys(value);
    if (!keys.length) return "{}";
    return keys.map((k) => {
      const v = value[k], key = scalar(k);
      if (Array.isArray(v) && v.length) return `${pad}${key}:\n${dump(v, indent + 2)}`;
      if (v !== null && typeof v === "object" && !Array.isArray(v) && Object.keys(v).length) return `${pad}${key}:\n${dump(v, indent + 2)}`;
      return `${pad}${key}: ${Array.isArray(v) ? "[]" : v !== null && typeof v === "object" ? "{}" : scalar(v)}`;
    }).join("\n");
  }
  return pad + scalar(value);
}

export const dumpAll = (docs) => docs.map((d) => dump(d)).join("\n---\n") + "\n";
