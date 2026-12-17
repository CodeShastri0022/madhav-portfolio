// A regular-expression engine built two ways, to compare them:
//   1. Thompson's construction (1968): compile to an NFA and simulate all states at once. Time O(n·m), never exponential.
//   2. A backtracking matcher, the approach most standard libraries use. Simple, but exponential on some patterns.
// Supports: literals, ., [], [^], ranges, \d \w \s \D \W \S, escapes, |, (), (?:), *, +, ?, {n}, {n,}, {n,m}, ^, $.
// No dependencies; runs in browsers and Node 20+.

export class RegexError extends Error {
  constructor(msg, pos) { super(`${msg} at position ${pos}`); this.pos = pos; }
}

// ---------- parser: recursive descent to an AST ----------
//   alt    := concat ('|' concat)*
//   concat := repeat*
//   repeat := atom ('*' | '+' | '?' | '{n}' | '{n,}' | '{n,m}')*
//   atom   := char | '.' | class | '(' alt ')' | '(?:' alt ')' | '^' | '$' | escape
const CLASSES = {
  d: [[48, 57]],
  w: [[48, 57], [65, 90], [95, 95], [97, 122]],
  s: [[9, 13], [32, 32]],
};
const negate = (ranges) => {
  const out = [];
  let lo = 0;
  for (const [a, b] of [...ranges].sort((x, y) => x[0] - y[0])) { if (a > lo) out.push([lo, a - 1]); lo = Math.max(lo, b + 1); }
  if (lo <= 0x10ffff) out.push([lo, 0x10ffff]);
  return out;
};

export function parse(src) {
  let i = 0, groups = 0;
  const peek = () => src[i], eat = (c) => (src[i] === c ? (i++, true) : false);
  const fail = (m) => { throw new RegexError(m, i); };

  function alt() {
    const opts = [concat()];
    while (eat("|")) opts.push(concat());
    return opts.length === 1 ? opts[0] : { type: "alt", opts };
  }
  function concat() {
    const items = [];
    while (i < src.length && peek() !== "|" && peek() !== ")") items.push(repeat());
    return items.length === 1 ? items[0] : { type: "concat", items };
  }
  function repeat() {
    let node = atom();
    for (;;) {
      const at = i;
      let min, max;
      if (eat("*")) [min, max] = [0, Infinity];
      else if (eat("+")) [min, max] = [1, Infinity];
      else if (eat("?")) [min, max] = [0, 1];
      else if (peek() === "{" && /^\{\d+(,\d*)?\}/.test(src.slice(i))) {
        const m = /^\{(\d+)(,(\d*))?\}/.exec(src.slice(i));
        i += m[0].length;
        min = +m[1];
        max = m[2] === undefined ? min : m[3] === "" ? Infinity : +m[3];
        if (max < min) { i = at; fail("quantifier range is out of order"); }
        if (min > 1000 || (max !== Infinity && max > 1000)) { i = at; fail("repeat counts above 1000 are not supported"); }
      } else return node;
      if (node.type === "bol" || node.type === "eol") { i = at; fail("nothing to repeat"); }
      // A second quantifier: `?` makes the first one lazy, which does not change whether a match exists.
      // Anything else (a**, a{2}+) is an error, as in JavaScript.
      if (node.type === "repeat") {
        if (node.lazy || src[at] !== "?") { i = at; fail("nothing to repeat"); }
        node.lazy = true;
        continue;
      }
      node = { type: "repeat", min, max, node };
    }
  }
  function atom() {
    const c = peek();
    if (c === undefined) fail("unexpected end of pattern");
    if (c === "*" || c === "+" || c === "?") fail("nothing to repeat");
    if (eat("(")) {
      const capture = !(src.startsWith("?:", i) && (i += 2));
      const n = capture ? ++groups : 0;
      const inner = i < src.length && peek() !== ")" ? alt() : { type: "empty" };
      if (!eat(")")) fail("missing )");
      return { type: "group", n, node: inner }; // n is 0 for (?:...): kept as a node so a quantifier after it applies to the group
    }
    if (c === ")") fail("unmatched )");
    if (eat("^")) return { type: "bol" };
    if (eat("$")) return { type: "eol" };
    if (eat(".")) return { type: "set", ranges: [[0, 9], [11, 0x10ffff]], label: "." };
    if (eat("[")) return charClass();
    if (eat("\\")) return escape(false);
    i++;
    return { type: "char", code: c.codePointAt(0), label: c };
  }
  function escape(inClass) {
    const c = src[i++];
    if (c === undefined) fail("pattern ends with \\");
    const lower = c.toLowerCase();
    if (CLASSES[lower]) {
      const r = c === lower ? CLASSES[lower] : negate(CLASSES[lower]);
      return inClass ? { ranges: r } : { type: "set", ranges: r, label: "\\" + c };
    }
    const map = { n: 10, t: 9, r: 13, f: 12, v: 11, 0: 0 };
    const code = c in map ? map[c] : c.codePointAt(0);
    if (!(c in map) && /[a-zA-Z0-9]/.test(c)) fail(`unknown escape \\${c}`);
    return inClass ? { code } : { type: "char", code, label: "\\" + c };
  }
  function charClass() {
    const start = i - 1;
    const neg = eat("^");
    const ranges = [];
    let first = true;
    while (peek() !== "]" || first) {
      if (i >= src.length) { i = start; fail("missing ]"); }
      first = false;
      let lo;
      if (eat("\\")) {
        const e = escape(true);
        if (e.ranges) { ranges.push(...e.ranges); continue; }
        lo = e.code;
      } else lo = src.codePointAt(i++);
      if (peek() === "-" && src[i + 1] !== "]" && src[i + 1] !== undefined) {
        i++;
        let hi;
        if (eat("\\")) { const e = escape(true); if (e.ranges) fail("a class like \\d cannot end a range"); hi = e.code; } else hi = src.codePointAt(i++);
        if (hi < lo) fail("character range is out of order");
        ranges.push([lo, hi]);
      } else ranges.push([lo, lo]);
    }
    i++;
    return { type: "set", ranges: neg ? negate(ranges) : ranges, label: src.slice(start, i) };
  }

  const ast = i < src.length ? alt() : { type: "empty" };
  if (i < src.length) fail(src[i] === ")" ? "unmatched )" : "unexpected character");
  return { ast, groups };
}

// ---------- Thompson construction ----------
// States: {type: "char"|"set"|"split"|"eps"|"bol"|"eol"|"match", out, out1, ...}. Each fragment has a start and a list of dangling exits.
export function compile(src) {
  const { ast, groups } = parse(src);
  const states = [];
  const st = (s) => { s.id = states.length; states.push(s); return s; };
  const patch = (outs, target) => { for (const [s, k] of outs) s[k] = target; };

  function build(n) {
    switch (n.type) {
      case "empty": { const s = st({ type: "eps" }); return { start: s, outs: [[s, "out"]] }; }
      case "char": case "set": case "bol": case "eol": { const s = st({ ...n }); return { start: s, outs: [[s, "out"]] }; }
      case "group": return build(n.node);
      case "concat": {
        let f = build(n.items[0]);
        for (const it of n.items.slice(1)) { const g = build(it); patch(f.outs, g.start); f = { start: f.start, outs: g.outs }; }
        return f;
      }
      case "alt": {
        let f = build(n.opts[0]);
        for (const o of n.opts.slice(1)) { const g = build(o); const s = st({ type: "split", out: f.start, out1: g.start }); f = { start: s, outs: [...f.outs, ...g.outs] }; }
        return f;
      }
      case "repeat": {
        // Expand {min,max}: min required copies, then (max - min) optional copies or a star.
        const parts = [];
        for (let k = 0; k < n.min; k++) parts.push(build(n.node));
        if (n.max === Infinity) {
          const g = build(n.node);
          const s = st({ type: "split", out: g.start });
          patch(g.outs, s);
          parts.push({ start: s, outs: [[s, "out1"]] });
        } else {
          for (let k = n.min; k < n.max; k++) {
            const g = build(n.node);
            const s = st({ type: "split", out: g.start });
            parts.push({ start: s, outs: [...g.outs, [s, "out1"]] });
          }
        }
        if (!parts.length) { const s = st({ type: "eps" }); return { start: s, outs: [[s, "out"]] }; }
        let f = parts[0];
        for (const g of parts.slice(1)) { patch(f.outs, g.start); f = { start: f.start, outs: g.outs }; }
        return f;
      }
    }
    throw new Error("unknown node " + n.type);
  }
  const f = build(ast);
  const match = st({ type: "match" });
  patch(f.outs, match);
  if (states.length > 20000) throw new RegexError("pattern expands to too many states", 0);
  return { src, ast, groups, start: f.start, states, match };
}

const inSet = (ranges, c) => ranges.some(([a, b]) => c >= a && c <= b);
const consumes = (s, c) => (s.type === "char" ? s.code === c : s.type === "set" ? inSet(s.ranges, c) : false);

/**
 * Simulates the NFA over the input, tracking the set of live states. Finds a match starting at any position
 * (like RegExp.test). With trace, records the live states before each character.
 * Returns {matched, steps, trace}. `steps` counts state visits, a measure of work done.
 */
export function nfaTest(nfa, input, { trace = false } = {}) {
  const chars = Array.from(input, (c) => c.codePointAt(0));
  let steps = 0;
  const log = [];
  let listId = 0;
  const mark = new Int32Array(nfa.states.length).fill(-1);
  const add = (list, s, pos) => {
    if (!s || mark[s.id] === listId) return;
    mark[s.id] = listId;
    steps++;
    if (s.type === "split") { add(list, s.out, pos); add(list, s.out1, pos); return; }
    if (s.type === "eps") { add(list, s.out, pos); return; }
    if (s.type === "bol") { if (pos === 0) add(list, s.out, pos); return; }
    if (s.type === "eol") { if (pos === chars.length) add(list, s.out, pos); return; }
    list.push(s);
  };
  let cur = [];
  listId++;
  add(cur, nfa.start, 0);
  for (let pos = 0; ; pos++) {
    if (trace) log.push({ pos, states: cur.map((s) => s.id) });
    if (cur.includes(nfa.match)) return { matched: true, steps, trace: log, end: pos };
    if (pos === chars.length) break;
    const next = [];
    listId++;
    for (const s of cur) if (consumes(s, chars[pos])) add(next, s.out, pos + 1);
    add(next, nfa.start, pos + 1); // unanchored search: a match may start at any position
    cur = next;
  }
  return { matched: false, steps, trace: log };
}

/**
 * A backtracking matcher over the same AST, the way most standard libraries work. Gives up after
 * `limit` steps and reports how many it took, so that exponential blow-up can be measured safely.
 */
export function backtrackTest(src, input, { limit = 5e6 } = {}) {
  const { ast } = parse(src);
  const chars = Array.from(input, (c) => c.codePointAt(0));
  let steps = 0;
  const STOP = {};
  // m(node, pos, k): match node at pos, then call continuation k with the new position.
  function m(n, pos, k) {
    if (++steps > limit) throw STOP;
    switch (n.type) {
      case "empty": return k(pos);
      case "char": case "set": return pos < chars.length && consumes(n, chars[pos]) && k(pos + 1);
      case "bol": return pos === 0 && k(pos);
      case "eol": return pos === chars.length && k(pos);
      case "group": return m(n.node, pos, k);
      case "concat": { const go = (j, p) => (j === n.items.length ? k(p) : m(n.items[j], p, (q) => go(j + 1, q))); return go(0, pos); }
      case "alt": return n.opts.some((o) => m(o, pos, k));
      case "repeat": {
        const rep = (count, p) => {
          if (count < n.max && m(n.node, p, (q) => (q === p && count >= n.min ? false : rep(count + 1, q)))) return true; // greedy: try one more first
          return count >= n.min && k(p);
        };
        return rep(0, pos);
      }
    }
    return false;
  }
  try {
    for (let s = 0; s <= chars.length; s++) if (m(ast, s, () => true)) return { matched: true, steps, gaveUp: false };
    return { matched: false, steps, gaveUp: false };
  } catch (e) {
    if (e === STOP) return { matched: null, steps, gaveUp: true };
    throw e;
  }
}

/** Describes a state for display. */
export function label(s) {
  return { char: () => JSON.stringify(String.fromCodePoint(s.code)), set: () => s.label, split: () => "split", eps: () => "ε", bol: () => "^", eol: () => "$", match: () => "match" }[s.type]();
}
