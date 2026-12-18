// MadhavOS: the portfolio as a small operating system.
// Desktop: draggable windows, a dock and widgets. Phone: a home screen where apps open full screen.
// Everything comes from data.js, the same file the scroll version uses.
import { PROFILE, FLOATS, PILLARS, WORK, CODEX, EXPERIENCE, TIMELINE, STACK, APP_TERMS, PILLAR_SHORT, SOURCES } from "./data.js";
import { STUDY, STUDY_BRANCH } from "./study-data.js";

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const KEYS = Object.keys(CODEX);
const findTerm = (t) => KEYS.find((k) => k.toLowerCase() === String(t).toLowerCase());
const rich = (text) => esc(text).replace(/\[\[([^\]]+)\]\]/g, (_, t) => { const k = findTerm(t); return k ? `<button class="term" type="button" data-term="${esc(k)}">${t}</button>` : t; });
const plain = (t) => String(t || "").replace(/\[\[([^\]]+)\]\]/g, "$1");
const caseHref = (id) => `work.html?id=${encodeURIComponent(id)}`;
const pillar = Object.fromEntries(PILLARS.map((p) => [p.id, p]));
const store = { get(k) { try { return localStorage.getItem(k); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch { /* blocked */ } } };
const phone = () => matchMedia("(max-width: 759px)").matches;
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
const LIVE = WORK.filter((w) => w.src === "site");

/* ---------- icons (simple line drawings) ---------- */
const I = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
const ICON = {
  about: I('<circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/>'),
  projects: I('<rect x="3" y="4" width="18" height="15" rx="2"/><path d="M3 9h18M8 4v5"/>'),
  skills: I('<path d="M12 3l2.6 5.6 6 .7-4.5 4.1 1.2 6L12 16.4 6.7 19.4l1.2-6L3.4 9.3l6-.7z"/>'),
  journey: I('<path d="M5 3v18M5 7h10l-2 3 2 3H5"/>'),
  terminal: I('<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 9l3 3-3 3M12 15h5"/>'),
  firewall: I('<path d="M12 3l8 3v6c0 4.5-3.4 8-8 9-4.6-1-8-4.5-8-9V6z"/><path d="M9 12l2 2 4-4"/>'),
  codex: I('<path d="M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3z"/><path d="M5 17a3 3 0 0 1 3-3h11"/>'),
  contact: I('<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>'),
};

const APPS = [
  { id: "about", name: "About", w: 560, h: 560, dock: true },
  { id: "projects", name: "Projects", w: 760, h: 600, dock: true },
  { id: "skills", name: "Skills", w: 600, h: 560 },
  { id: "journey", name: "Journey", w: 520, h: 600 },
  { id: "terminal", name: "Terminal", w: 680, h: 460, dock: true },
  { id: "firewall", name: "Firewall", w: 560, h: 600, dock: true },
  { id: "codex", name: "Codex", w: 600, h: 560 },
  { id: "contact", name: "Contact", w: 440, h: 380 },
];
const APP = Object.fromEntries(APPS.map((a) => [a.id, a]));

/* ---------- theme ---------- */
let theme = store.get("v4-theme") || "dark";
const applyTheme = () => { document.documentElement.dataset.theme = theme; $('meta[name="theme-color"]').content = theme === "light" ? "#ecece6" : "#030706"; };

/* ---------- toast ---------- */
let toastT = 0;
function toast(msg) { const t = $("#toast"); t.textContent = msg; t.classList.add("on"); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove("on"), 2400); }

/* ---------- window manager ---------- */
const open = new Map(); // id -> element
let z = 10, cascade = 0;
function setBar(name) { $("#barApp").textContent = name; }
function syncDock() {
  $$("[data-app]").forEach((b) => {
    const w = open.get(b.dataset.app);
    b.classList.toggle("running", !!w);
    b.setAttribute("aria-pressed", String(!!w && !w.classList.contains("min")));
  });
}
function focusWin(w) {
  $$(".win").forEach((x) => x.classList.remove("front"));
  w.classList.add("front"); w.style.zIndex = ++z;
  setBar(APP[w.dataset.id].name);
}
function openApp(id, arg) {
  const a = APP[id]; if (!a) return;
  let w = open.get(id);
  if (w) {
    w.classList.remove("min"); focusWin(w); syncDock();
    if (arg && RENDER[id].arg) RENDER[id].arg(w, arg);
    return w;
  }
  w = document.createElement("section");
  w.className = "win"; w.dataset.id = id; w.setAttribute("role", "dialog"); w.setAttribute("aria-label", a.name);
  w.innerHTML = `<header class="tbar">
      <span class="lights">
        <button type="button" class="l close" data-act="close" aria-label="Close ${esc(a.name)}"><span>×</span></button>
        <button type="button" class="l mini" data-act="min" aria-label="Minimise ${esc(a.name)}"><span>−</span></button>
        <button type="button" class="l maxi" data-act="max" aria-label="Full screen ${esc(a.name)}"><span>+</span></button>
      </span>
      <span class="ttl">${ICON[id]}${esc(a.name)}</span>
      <button type="button" class="back" data-act="close" aria-label="Back to home">‹ Home</button>
    </header><div class="wbody"></div>`;
  const desk = $("#desk").getBoundingClientRect();
  const W = Math.min(a.w, desk.width - 40), H = Math.min(a.h, desk.height - 120);
  const off = (cascade++ % 6) * 28;
  w.style.width = W + "px"; w.style.height = H + "px";
  w.style.left = Math.max(12, Math.round((desk.width - W) / 2 - 120 + off + Math.min(160, desk.width * 0.08))) + "px";
  w.style.top = Math.max(44, Math.round(56 + off)) + "px";
  $("#wins").append(w);
  open.set(id, w);
  RENDER[id].draw($(".wbody", w), arg);
  focusWin(w); syncDock();
  if (!reduce) w.animate([{ opacity: 0, transform: "scale(.96) translateY(10px)" }, { opacity: 1, transform: "none" }], { duration: 320, easing: "cubic-bezier(.22,1,.36,1)" });
  const first = $(".wbody input", w) || $(".wbody button, .wbody a", w);
  if (first && !phone()) first.focus({ preventScroll: true }); else $(".l.close", w).focus({ preventScroll: true });
  history.replaceState(null, "", `?app=${id}`);
  return w;
}
function closeWin(w) {
  const id = w.dataset.id; RENDER[id].stop?.();
  open.delete(id);
  const done = () => { w.remove(); syncDock(); const top = [...open.values()].filter((x) => !x.classList.contains("min")).sort((a, b) => b.style.zIndex - a.style.zIndex)[0]; if (top) focusWin(top); else { setBar("Desktop"); history.replaceState(null, "", location.pathname); } };
  if (reduce) done(); else w.animate([{ opacity: 1 }, { opacity: 0, transform: "scale(.96)" }], { duration: 180 }).onfinish = done;
}
function wmEvents() {
  const wins = $("#wins");
  wins.addEventListener("pointerdown", (e) => { const w = e.target.closest(".win"); if (w) focusWin(w); });
  wins.addEventListener("click", (e) => {
    const b = e.target.closest("[data-act]"); if (!b) return;
    const w = b.closest(".win");
    if (b.dataset.act === "close") closeWin(w);
    else if (b.dataset.act === "min") { w.classList.add("min"); RENDER[w.dataset.id].pause?.(); syncDock(); setBar("Desktop"); }
    else if (b.dataset.act === "max") w.classList.toggle("max");
  });
  wins.addEventListener("dblclick", (e) => { const t = e.target.closest(".tbar"); if (t && !e.target.closest("button")) t.closest(".win").classList.toggle("max"); });
  // drag by the title bar (desktop only)
  let drag = null;
  wins.addEventListener("pointerdown", (e) => {
    const t = e.target.closest(".tbar"); if (!t || e.target.closest("button") || phone()) return;
    const w = t.closest(".win"); if (w.classList.contains("max")) return;
    drag = { w, x: e.clientX - w.offsetLeft, y: e.clientY - w.offsetTop }; t.setPointerCapture(e.pointerId); w.classList.add("dragging");
  });
  wins.addEventListener("pointermove", (e) => {
    if (!drag) return;
    const d = $("#desk").getBoundingClientRect(), w = drag.w;
    const x = Math.min(Math.max(e.clientX - drag.x, -w.offsetWidth + 120), d.width - 120);
    const y = Math.min(Math.max(e.clientY - drag.y, 36), d.height - 60);
    w.style.left = x + "px"; w.style.top = y + "px";
  });
  const end = () => { if (drag) { drag.w.classList.remove("dragging"); drag = null; } };
  wins.addEventListener("pointerup", end); wins.addEventListener("pointercancel", end);
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape" || !$("#sheet").hidden) return;
    const w = $(".win.front"); if (w && !w.classList.contains("min") && !e.target.closest(".term-in")) closeWin(w);
  });
}

/* ---------- dock and home screen ---------- */
function launchers() {
  $("#dock").innerHTML = APPS.map((a) => `<button type="button" class="dk ${a.dock ? "core" : ""}" data-app="${a.id}" aria-label="${esc(a.name)}" title="${esc(a.name)}">${ICON[a.id]}<span class="tip">${esc(a.name)}</span></button>`).join("");
  $("#home").innerHTML = APPS.map((a) => `<button type="button" class="hi" data-app="${a.id}">${ICON[a.id]}<span>${esc(a.name)}</span></button>`).join("");
  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-app]"); if (!b) return;
    const w = open.get(b.dataset.app);
    if (w && !w.classList.contains("min") && w.classList.contains("front") && b.closest("#dock")) { w.classList.add("min"); RENDER[w.dataset.id].pause?.(); syncDock(); setBar("Desktop"); return; }
    openApp(b.dataset.app, b.dataset.arg);
  });
}

/* ---------- clock ---------- */
function clock() {
  $(".ticks").innerHTML = Array.from({ length: 12 }, (_, i) => `<line x1="50" y1="7" x2="50" y2="${i % 3 ? 11 : 14}" transform="rotate(${i * 30} 50 50)"/>`).join("");
  const parts = (d) => Object.fromEntries(new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Kolkata", hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false }).formatToParts(d).map((p) => [p.type, p.value]));
  const dfmt = new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", weekday: "short", day: "numeric", month: "short" });
  const bfmt = new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", weekday: "short", day: "numeric", month: "short", hour: "numeric", minute: "2-digit", hour12: true });
  const tick = () => {
    const now = new Date(), p = parts(now), h = +p.hour % 12, m = +p.minute, s = +p.second;
    $("#hH").setAttribute("transform", `rotate(${h * 30 + m / 2} 50 50)`);
    $("#hM").setAttribute("transform", `rotate(${m * 6 + s / 10} 50 50)`);
    $("#hS").setAttribute("transform", `rotate(${s * 6} 50 50)`);
    const hh = +p.hour % 12 || 12;
    $("#digi").innerHTML = `${hh}:${p.minute}<small>:${p.second}</small> <i>${+p.hour < 12 ? "AM" : "PM"}</i>`;
    $("#date").textContent = dfmt.format(now);
    $("#barTime").textContent = bfmt.format(now);
  };
  tick(); setInterval(tick, 1000);
}

/* ---------- term sheet ---------- */
let lastFocus = null;
function openTerm(k) {
  const c = CODEX[k]; if (!c) return;
  lastFocus = document.activeElement;
  $("#sheetT").textContent = k; $("#sheetKid").textContent = c.kid; $("#sheetPro").textContent = c.pro;
  $("#sheet").hidden = false; $("#sheet .x").focus();
}
function closeSheet() { if ($("#sheet").hidden) return; $("#sheet").hidden = true; lastFocus?.focus?.(); }

/* ================= apps ================= */
const RENDER = {};

RENDER.about = { draw(el) {
  el.innerHTML = `<div class="pad about">
    <div class="ab-top">
      <picture class="ab-ph"><source type="image/webp" srcset="img/madhav-headshot.webp"><img src="img/madhav-headshot.jpg" alt="Madhav Sharma in a suit and tie" width="600" height="600"></picture>
      <div><h2>Hey, I'm Madhav.</h2><p class="role">${esc(PROFILE.roles.join(" · "))}</p><p class="dim">${esc(PROFILE.degree)} · ${esc(PROFILE.place)}</p></div>
    </div>
    <p>${rich(PROFILE.summary)}</p>
    <ul class="pills">${FLOATS.map((f) => `<li><span>${esc(f.k)}</span>${esc(f.v)}</li>`).join("")}</ul>
    <h3>Experience</h3>
    <ol class="mini-exp">${EXPERIENCE.map((e) => `<li><time>${esc(e.when)}</time><b>${rich(e.role)}</b><span>${esc(e.org)}</span></li>`).join("")}</ol>
    <div class="row">
      <button type="button" class="btn" data-app="projects">See my projects</button>
      <button type="button" class="btn ghost" data-app="terminal">Open the terminal</button>
      <a class="btn ghost" href="${esc(PROFILE.github)}" target="_blank" rel="noopener">GitHub ↗</a>
    </div>
    <p class="fine">Every fact here is from my resume. Phone and email are kept off the site; my resume is available on request.</p>
  </div>`;
} };

RENDER.projects = {
  draw(el) {
    const tabs = [["all", "All"], ...Object.entries(PILLAR_SHORT)];
    el.innerHTML = `<div class="pad"><div class="tabs" role="radiogroup" aria-label="Skill">${tabs.map(([v, l], i) => `<button type="button" role="radio" aria-checked="${i === 0}" data-f="${v}">${l}</button>`).join("")}</div><ul class="pgrid"></ul>
      <p class="fine">${LIVE.length} live apps run in your browser on synthetic data. <a href="projects.html">Full project index →</a></p></div>`;
    const draw = (f) => {
      $(".pgrid", el).innerHTML = LIVE.filter((w) => f === "all" || w.pillar === f).map((w) => `<li class="pc">
        <img src="covers/${w.id}.webp" alt="" width="720" height="450" loading="lazy">
        <div><span class="k">${esc(PILLAR_SHORT[w.pillar])}</span><b>${esc(w.name)}</b><p>${esc(plain(w.body))}</p>
        <span class="row"><a class="btn sm" href="${esc(w.href)}">Open app ↗</a><a class="btn sm ghost" href="${caseHref(w.id)}">Case study</a></span></div></li>`).join("");
      $$(".pgrid img", el).forEach((im) => im.addEventListener("error", () => { im.style.visibility = "hidden"; }));
    };
    $(".tabs", el).addEventListener("click", (e) => { const b = e.target.closest("button"); if (!b) return; $$(".tabs button", el).forEach((x) => x.setAttribute("aria-checked", String(x === b))); draw(b.dataset.f); });
    draw("all");
  },
};

RENDER.skills = { draw(el) {
  el.innerHTML = `<div class="pad">${PILLARS.map((p) => `<details class="sk" ${p.n === "01" ? "open" : ""} style="--h:${p.hue}">
    <summary><span class="n">${esc(p.n)}</span>${esc(p.name)}</summary>
    <p class="lead">${esc(p.line)}</p><ul>${p.points.map((x) => `<li>${rich(x)}</li>`).join("")}</ul>
    ${p.apps.length ? `<p class="row">${p.apps.map((k) => WORK.find((w) => w.id === k)).filter(Boolean).map((w) => `<a class="btn sm ghost" href="${caseHref(w.id)}">${esc(w.name)}</a>`).join("")}</p>` : ""}
  </details>`).join("")}
  <h3>Stack</h3>${STACK.map((g) => `<p class="stk"><b>${esc(g.group)}</b> ${g.items.map(esc).join(" · ")}</p>`).join("")}</div>`;
} };

RENDER.journey = { draw(el) {
  el.innerHTML = `<div class="pad"><ol class="jr">${TIMELINE.map((x) => `<li class="${x.future ? "future" : ""}" style="--h:${pillar[x.track]?.hue || "var(--acc)"}"><time>${esc(x.when)}</time><b>${esc(x.title)}</b><span>${rich(x.body)}</span></li>`).join("")}</ol></div>`;
} };

RENDER.codex = {
  draw(el, arg) {
    el.innerHTML = `<div class="pad"><label class="search"><span class="sr">Find a term</span><input type="search" placeholder="Find a term, e.g. TLS" autocomplete="off"></label><dl class="cdx"></dl></div>`;
    const inp = $("input", el);
    const draw = () => {
      const q = inp.value.trim().toLowerCase();
      const ks = KEYS.filter((k) => !q || `${k} ${CODEX[k].kid} ${CODEX[k].pro}`.toLowerCase().includes(q)).sort((a, b) => a.localeCompare(b));
      $(".cdx", el).innerHTML = ks.length ? ks.map((k) => `<div><dt>${esc(k)}</dt><dd>${esc(CODEX[k].kid)}</dd><dd class="dim">${esc(CODEX[k].pro)}</dd></div>`).join("") : `<p class="dim">No term matches “${esc(inp.value)}”.</p>`;
    };
    inp.addEventListener("input", draw);
    if (arg) inp.value = arg;
    draw();
  },
  arg(w, q) { const i = $("input", w); i.value = q; i.dispatchEvent(new Event("input")); },
};

RENDER.contact = { draw(el) {
  el.innerHTML = `<div class="pad contact"><h2>Let's connect.</h2>
    <p>Open to Graduate Engineer Trainee, Associate Analyst and Security Analyst roles from 2027.</p>
    <p class="row"><a class="btn" href="${esc(PROFILE.github)}" target="_blank" rel="noopener">GitHub · CodeShastri0022 ↗</a></p>
    <p class="fine">My phone number and email are not published here. Message me on GitHub and I'll share my resume.</p></div>`;
} };

/* ---------- terminal ---------- */
RENDER.terminal = (() => {
  let out, inp, hist = [], hi = 0;
  const CMDS = {
    help: "List commands", whoami: "Who is this?", about: "About me (-f for more)", exp: "Where I have worked", skills: "What I do",
    projects: "My projects (-f for details)", open: "open <project> launches an app", codex: "codex <term> explains a term", journey: "My timeline",
    stack: "Tools and languages", contact: "How to reach me", resume: "How to get my resume", ls: "List files", cat: "cat <file>",
    git: "git log study: what I read for each project",
    firewall: "Play the firewall game", nmap: "Scan this portfolio (simulated)", theme: "Switch light or dark", zen: "Hide the desktop clutter",
    date: "Current time in Delhi", history: "Commands you ran", clear: "Clear the screen (Ctrl+L)", exit: "Close the terminal",
  };
  const line = (h, cls = "") => { out.insertAdjacentHTML("beforeend", `<div class="ln ${cls}">${h}</div>`); };
  const table = (rows) => line(`<div class="tbl">${rows.map(([a, b]) => `<span class="k">${a}</span><span>${b}</span>`).join("")}</div>`);
  const find = (q) => { q = q.toLowerCase(); return WORK.find((w) => w.id.toLowerCase() === q) || WORK.find((w) => w.name.toLowerCase().includes(q)); };
  const run = (raw) => {
    const [cmd, ...rest] = raw.trim().split(/\s+/); const arg = rest.join(" "); const full = rest.includes("-f");
    line(`<span class="pr">madhav@os</span>:<span class="pa">~</span>$ ${esc(raw)}`);
    if (!cmd) return;
    switch (cmd.toLowerCase()) {
      case "help": table(Object.entries(CMDS).map(([k, v]) => [k, esc(v)])); break;
      case "whoami": line(`${esc(PROFILE.name)}. ${esc(PROFILE.roles.join(", "))}.`); break;
      case "about": line(rich(PROFILE.summary)); if (full) { line(esc(PROFILE.degree) + ". CGPA 7.81 (SGPA 6.96 → 8.77)."); FLOATS.forEach((f) => line(`• ${esc(f.k)}: ${esc(f.v)}`)); } else line(`<span class="dim">Tip: about -f</span>`); break;
      case "exp": EXPERIENCE.forEach((e) => line(`<span class="ok">${esc(e.when)}</span>  <b>${rich(e.role)}</b>, ${esc(e.org)}`)); break;
      case "skills": PILLARS.forEach((p) => line(`<span class="ok">${esc(p.n)}</span> <b>${esc(p.name)}</b>: ${esc(p.line)}`)); break;
      case "stack": STACK.forEach((g) => line(`<span class="ok">${esc(g.group)}</span>: ${g.items.map(esc).join(", ")}`)); break;
      case "journey": TIMELINE.forEach((t) => line(`<span class="ok">${esc(t.when)}</span>  ${esc(t.title)}`)); break;
      case "projects":
        LIVE.forEach((w) => line(`<button class="lnk" type="button" data-run="open ${esc(w.id)}">${esc(w.id.padEnd(10, " "))}</button> ${esc(w.name)}${full ? `<br><span class="dim">${esc(plain(w.body))}</span>` : ""}`));
        line(`<span class="dim">open &lt;id&gt; to launch one${full ? "" : ", projects -f for details"}.</span>`); break;
      case "open": {
        const w = arg && find(arg);
        if (!w) { line(`open: no project “${esc(arg)}”. Try <b>projects</b>.`, "err"); break; }
        if (w.src === "site") { line(`Launching ${esc(w.name)}… <a href="${esc(w.href)}">${esc(w.href)}</a>`, "ok"); setTimeout(() => { location.href = w.href; }, 500); }
        else line(`${esc(w.name)} is ${esc(SOURCES[w.src].toLowerCase())}. <a href="${caseHref(w.id)}">Read about it</a>.`);
        break;
      }
      case "codex": {
        if (!arg) { line(KEYS.map((k) => `<button class="lnk" type="button" data-run="codex ${esc(k)}">${esc(k)}</button>`).join(" · ")); break; }
        const k = findTerm(arg) || KEYS.find((x) => x.toLowerCase().includes(arg.toLowerCase()));
        if (!k) { line(`codex: no entry for “${esc(arg)}”.`, "err"); break; }
        line(`<b>${esc(k)}</b>`); line(`Simply: ${esc(CODEX[k].kid)}`); line(`<span class="dim">Engineer: ${esc(CODEX[k].pro)}</span>`); break;
      }
      case "contact": line(`GitHub: <a href="${esc(PROFILE.github)}" target="_blank" rel="noopener">${esc(PROFILE.github)}</a>`); line(`<span class="dim">Phone and email are not published on this site.</span>`); break;
      case "resume": line("My resume is shared on request. Message me on GitHub and I'll send it."); break;
      case "ls": line(`<span class="ok">about.txt</span>  <span class="ok">skills.txt</span>  <span class="ok">experience.txt</span>  <span class="pa">projects/</span>  <span class="dim">resume.pdf (on request)</span>`); break;
      case "cat": {
        const f = arg.replace(/^\.\//, "");
        if (f === "about.txt") run("about -f");
        else if (f === "skills.txt") run("skills");
        else if (f === "experience.txt") run("exp");
        else if (f === "resume.pdf") line("cat: resume.pdf: available on request", "err");
        else line(`cat: ${esc(f || "")}: no such file`, "err");
        break;
      }
      case "git": {
        const repo = `${PROFILE.github.replace(/\/$/, "")}/madhav-portfolio`;
        if (rest[0] === "branch") { line(`  main`); line(`* <span class="ok">${esc(STUDY_BRANCH)}</span>`); break; }
        if (rest[0] === "show" && rest[1]) {
          const s = STUDY.find((x) => x.hash.startsWith(rest[1]));
          if (!s) { line(`fatal: bad revision '${esc(rest[1])}'`, "err"); break; }
          line(`<span class="warn">commit ${s.hash}</span>`); line(`<b>${esc(s.title)}</b>`); line(`<span class="dim">${esc(s.question)}</span>`);
          s.ideas.forEach((x) => line(`  • ${esc(x)}`)); line(`<span class="dim">Read: ${s.reads.map(esc).join(" · ")}</span>`);
          line(`<a href="${repo}/commit/${s.hash}" target="_blank" rel="noopener">View on GitHub ↗</a>`); break;
        }
        if (rest[0] !== "log") { line("usage: git log | git show &lt;sha&gt; | git branch", "err"); break; }
        [...STUDY].reverse().forEach((s) => line(`<span class="ok">*</span> <button class="lnk" type="button" data-run="git show ${s.hash.slice(0, 7)}"><span class="warn">${s.hash.slice(0, 7)}</span></button> ${esc(s.subject)}`));
        line(`<span class="dim">${STUDY.length} commits on ${esc(STUDY_BRANCH)}. git show &lt;sha&gt; to read one.</span>`); break;
      }
      case "firewall": case "play": line("Starting the firewall game…", "ok"); openApp("firewall"); break;
      case "nmap": {
        line(`<span class="dim">Simulated scan of this portfolio. Nothing leaves your browser.</span>`);
        line("PORT      STATE  SERVICE");
        [["22/tcp", "open", "skills (offense, defense, systems, cloud)"], ["80/tcp", "open", `projects (${LIVE.length} live apps)`], ["443/tcp", "open", "experience (STPI, Takoyama)"], ["3306/tcp", "open", `codex (${KEYS.length} terms)`], ["8080/tcp", "filtered", "resume (on request)"]]
          .forEach(([p, s, v]) => line(`${p.padEnd(9, " ")} <span class="${s === "open" ? "ok" : "warn"}">${s.padEnd(6, " ")}</span> ${esc(v)}`));
        line("Nmap done: 1 host up. Verdict: worth an interview."); break;
      }
      case "sudo": line("madhav is not in the sudoers file. This incident will be reported.", "err"); break;
      case "theme": theme = theme === "light" ? "dark" : "light"; store.set("v4-theme", theme); applyTheme(); line(`Theme: ${theme}.`, "ok"); break;
      case "zen": document.body.classList.toggle("zen"); line(document.body.classList.contains("zen") ? "Zen on. Type zen again to bring the desktop back." : "Zen off.", "ok"); break;
      case "date": line(new Date().toLocaleString("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "full", timeStyle: "short" }) + " IST"); break;
      case "history": hist.forEach((h, i) => line(`${String(i + 1).padStart(3, " ")}  ${esc(h)}`)); break;
      case "clear": out.innerHTML = ""; break;
      case "exit": closeWin(open.get("terminal")); return;
      default: line(`${esc(cmd)}: command not found. Type <b>help</b>.`, "err");
    }
  };
  return {
    draw(el) {
      el.innerHTML = `<div class="tty" tabindex="-1"><pre class="banner" aria-hidden="true">
 __  __           _ _
|  \\/  | __ _  __| | |__   __ ___   __
| |\\/| |/ _\` |/ _\` | '_ \\ / _\` \\ \\ / /
| |  | | (_| | (_| | | | | (_| |\\ V /
|_|  |_|\\__,_|\\__,_|_| |_|\\__,_| \\_/</pre>
        <p class="dim">MadhavOS terminal. Type <b>help</b>, or tap a command below.</p>
        <p class="quick">${["help", "whoami", "projects", "exp", "nmap", "firewall"].map((c) => `<button class="lnk chipc" type="button" data-run="${c}">${c}</button>`).join("")}</p>
        <div class="out" aria-live="polite"></div>
        <label class="term-in"><span class="pr">madhav@os</span>:<span class="pa">~</span>$ <input type="text" autocomplete="off" autocapitalize="off" spellcheck="false" aria-label="Terminal command"></label></div>`;
      out = $(".out", el); inp = $("input", el);
      const term = $(".tty", el);
      el.addEventListener("click", (e) => {
        const b = e.target.closest("[data-run]"); if (b) { hist.push(b.dataset.run); run(b.dataset.run); term.scrollTop = term.scrollHeight; return; }
        if (!e.target.closest("a,button") && !getSelection().toString()) inp.focus({ preventScroll: true });
      });
      inp.addEventListener("keydown", (e) => {
        if (e.key === "Enter") { const v = inp.value; inp.value = ""; if (v.trim()) { hist.push(v); hi = hist.length; } run(v); term.scrollTop = term.scrollHeight; }
        else if (e.key === "ArrowUp") { e.preventDefault(); if (hi > 0) inp.value = hist[--hi] || ""; }
        else if (e.key === "ArrowDown") { e.preventDefault(); hi = Math.min(hist.length, hi + 1); inp.value = hist[hi] || ""; }
        else if (e.key === "Tab") { e.preventDefault(); const m = Object.keys(CMDS).filter((c) => c.startsWith(inp.value.trim())); if (m.length === 1) inp.value = m[0] + " "; else if (m.length) line(m.join("  "), "dim"); }
        else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "l") { e.preventDefault(); out.innerHTML = ""; }
        else if (e.key === "Escape") { inp.blur(); }
      });
    },
  };
})();

/* ---------- firewall game: an original packet-filtering game ---------- */
RENDER.firewall = (() => {
  // Rules unlock level by level. Addresses use documentation and private ranges only.
  const RULES = [
    { lvl: 1, text: "Block Telnet (port 23)", test: (p) => p.port === 23, why: "Telnet sends passwords in clear text." },
    { lvl: 2, text: "Block anything from 10.66.6.0/24", test: (p) => p.src.startsWith("10.66.6."), why: "That range is on the threat list as a command-and-control source." },
    { lvl: 3, text: "SSH (22) only from 192.168.1.0/24", test: (p) => p.port === 22 && !p.src.startsWith("192.168.1."), why: "SSH is only allowed from the admin network." },
    { lvl: 4, text: "Block DNS (53) bigger than 200 bytes", test: (p) => p.port === 53 && p.size > 200, why: "Oversized DNS is a classic sign of DNS tunnelling." },
  ];
  const r = (a) => a[Math.floor(Math.random() * a.length)];
  const n = (lo, hi) => lo + Math.floor(Math.random() * (hi - lo + 1));
  const benignSrc = () => r([`203.0.113.${n(2, 250)}`, `198.51.100.${n(2, 250)}`, `172.16.${n(0, 9)}.${n(2, 250)}`]);
  let S, el, timer = 0, raf = 0;
  const active = () => RULES.filter((x) => x.lvl <= S.level);
  const make = () => {
    const rules = active(), bad = Math.random() < 0.5;
    let p;
    if (bad) {
      const rule = r(rules);
      if (rule.lvl === 1) p = { src: benignSrc(), port: 23, proto: "TCP", size: n(60, 120) };
      if (rule.lvl === 2) p = { src: `10.66.6.${n(2, 250)}`, port: r([443, 80, 53]), proto: "TCP", size: n(60, 180) };
      if (rule.lvl === 3) p = { src: benignSrc(), port: 22, proto: "TCP", size: n(60, 140) };
      if (rule.lvl === 4) p = { src: benignSrc(), port: 53, proto: "UDP", size: n(240, 480) };
    } else {
      p = r([
        { src: benignSrc(), port: 443, proto: "TCP", size: n(60, 1400) },
        { src: benignSrc(), port: 80, proto: "TCP", size: n(60, 900) },
        { src: benignSrc(), port: 53, proto: "UDP", size: n(40, 120) },
        ...(S.level >= 3 ? [{ src: `192.168.1.${n(2, 60)}`, port: 22, proto: "TCP", size: n(60, 140) }] : []),
      ]);
    }
    const hit = rules.find((x) => x.test(p));
    return { ...p, block: !!hit, why: hit ? hit.why : "No rule matches, so it is allowed through." };
  };
  const time = () => Math.max(2400, 6500 - (S.level - 1) * 900 - S.streak * 40);
  const paint = () => {
    $(".fw-stats", el).innerHTML = `<span>Level <b>${S.level}</b></span><span>Score <b>${S.score}</b></span><span>Streak <b>${S.streak}</b></span><span>Lives <b>${"♥".repeat(S.lives)}${"♡".repeat(3 - S.lives)}</b></span><span>Best <b>${S.best}</b></span>`;
    $(".fw-rules", el).innerHTML = RULES.map((x) => `<li class="${x.lvl <= S.level ? "" : "locked"}">${x.lvl <= S.level ? "" : "🔒 "}${esc(x.text)}</li>`).join("") + `<li class="dflt">Anything else: allow</li>`;
  };
  const show = () => {
    S.pkt = make(); S.t0 = performance.now(); S.dur = time();
    const p = S.pkt;
    $(".fw-pkt", el).innerHTML = `<span class="k">Incoming packet #${S.count + 1}</span><b>${p.src}</b><span>→ port <b>${p.port}</b> · ${p.proto} · ${p.size} bytes</span>`;
    $(".fw-pkt", el).classList.remove("good", "bad");
    cancelAnimationFrame(raf);
    const bar = $(".fw-time i", el);
    const step = () => {
      const k = Math.min(1, (performance.now() - S.t0) / S.dur);
      bar.style.transform = `scaleX(${1 - k})`;
      if (k >= 1) { answer(null); return; }
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
  };
  const answer = (block) => {
    if (!S || S.over || !S.pkt || S.wait) return;
    cancelAnimationFrame(raf);
    const p = S.pkt, ok = block === p.block;
    S.count++;
    const card = $(".fw-pkt", el);
    if (ok) { S.score += 10 * S.level + S.streak; S.streak++; S.right++; card.classList.add("good"); $(".fw-msg", el).innerHTML = `<b class="ok">Correct.</b> ${esc(p.why)}`; }
    else { S.lives--; S.streak = 0; card.classList.add("bad"); $(".fw-msg", el).innerHTML = `<b class="err">${block === null ? "Too slow." : "Wrong call."}</b> This packet should be <b>${p.block ? "blocked" : "allowed"}</b>. ${esc(p.why)}`; }
    if (S.right && S.right % 6 === 0 && ok && S.level < RULES.length) { S.level++; $(".fw-msg", el).insertAdjacentHTML("beforeend", ` <b class="ok">Level ${S.level}: new rule added.</b>`); }
    if (S.score > S.best) { S.best = S.score; store.set("v4-fw-best", String(S.best)); }
    paint();
    if (S.lives <= 0) { over(); return; }
    S.wait = true; timer = setTimeout(() => { S.wait = false; show(); }, 1100);
  };
  const over = () => {
    S.over = true;
    $(".fw-pkt", el).innerHTML = `<span class="k">Game over</span><b>${S.score} points</b><span>${S.right} of ${S.count} packets judged correctly · best ${S.best}</span>`;
    $(".fw-start", el).hidden = false; $(".fw-start", el).textContent = "Play again";
  };
  const start = () => {
    clearTimeout(timer);
    S = { level: 1, score: 0, streak: 0, lives: 3, count: 0, right: 0, best: +(store.get("v4-fw-best") || 0), over: false, wait: false };
    $(".fw-start", el).hidden = true; $(".fw-msg", el).textContent = "Read the rules, then judge each packet before the bar runs out.";
    paint(); show();
  };
  const key = (e) => {
    if (!el || !el.isConnected || el.closest(".win.min") || !el.closest(".win.front")) return;
    if (e.target.closest("input")) return;
    if (["a", "A", "ArrowLeft"].includes(e.key)) { e.preventDefault(); answer(false); }
    if (["b", "B", "ArrowRight"].includes(e.key)) { e.preventDefault(); answer(true); }
  };
  return {
    draw(root) {
      el = root;
      el.innerHTML = `<div class="pad fw">
        <p class="fw-intro"><b>Firewall.</b> You are the packet filter. Allow or block each packet using the rule list. New rules unlock as you level up.</p>
        <ul class="fw-rules"></ul>
        <div class="fw-stats"></div>
        <div class="fw-pkt"><span class="k">Ready</span><b>Press Start</b><span>Keys: A or ← to allow, B or → to block.</span></div>
        <div class="fw-time" aria-hidden="true"><i></i></div>
        <div class="fw-btns"><button type="button" class="btn allow" data-fw="allow">Allow <kbd>A</kbd></button><button type="button" class="btn block" data-fw="block">Block <kbd>B</kbd></button></div>
        <p class="fw-msg" aria-live="polite"></p>
        <p><button type="button" class="btn ghost fw-start">Start</button></p>
        <p class="fine">An original training game. Addresses come from private and documentation ranges.</p>
      </div>`;
      S = { level: 1, score: 0, streak: 0, lives: 3, count: 0, right: 0, best: +(store.get("v4-fw-best") || 0), over: true };
      paint();
      el.addEventListener("click", (e) => {
        if (e.target.closest(".fw-start")) start();
        const b = e.target.closest("[data-fw]"); if (b) answer(b.dataset.fw === "block");
      });
      document.addEventListener("keydown", key);
    },
    pause() { if (S && !S.over) { cancelAnimationFrame(raf); clearTimeout(timer); S.over = true; $(".fw-start", el).hidden = false; $(".fw-start", el).textContent = "Resume as a new game"; } },
    stop() { cancelAnimationFrame(raf); clearTimeout(timer); document.removeEventListener("keydown", key); el = null; },
  };
})();

/* ---------- power-on self test: once per visit, any key or tap skips it ---------- */
function post() {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let seen = false; try { seen = sessionStorage.getItem("v4-post") === "1"; sessionStorage.setItem("v4-post", "1"); } catch { /* blocked */ }
  if (seen || reduce || new URLSearchParams(location.search).has("app")) return;
  const live = WORK.filter((w) => w.src === "site").length;
  const rows = [
    `MadhavOS BIOS v4.0  ·  ${esc(PROFILE.place)}`,
    "CPU: curiosity, single core, overclocked ......... OK",
    `Memory test: ${STACK.reduce((n, g) => n + g.items.length, 0)} tools and languages .............. OK`,
    ...PILLARS.filter((p) => /^\d/.test(p.n)).slice(0, 4).map((p) => `Detecting ${esc(p.name).padEnd(24, ".")} OK`),
    `Mounting /apps ........ ${live} live apps`,
    `Fetching branch '${esc(STUDY_BRANCH)}' ... ${STUDY.length} commits`,
    `Loading codex ......... ${KEYS.length} terms`,
    "Starting desktop ...",
  ];
  const el = document.createElement("div");
  el.className = "post"; el.setAttribute("role", "status"); el.setAttribute("aria-label", "MadhavOS is starting. Press any key to skip.");
  el.innerHTML = `<pre></pre><p class="post-skip">Press any key or tap to skip</p><div class="post-bar"><i></i></div>`;
  document.body.append(el);
  const pre = el.querySelector("pre"), bar = el.querySelector(".post-bar i");
  let i = 0, t;
  const done = () => { clearTimeout(t); el.classList.add("off"); setTimeout(() => el.remove(), 450); removeEventListener("keydown", done); el.removeEventListener("click", done); };
  const step = () => { if (i >= rows.length) { t = setTimeout(done, 380); return; } pre.innerHTML += rows[i] + "\n"; i++; bar.style.transform = `scaleX(${i / rows.length})`; t = setTimeout(step, 150); };
  addEventListener("keydown", done); el.addEventListener("click", done);
  step();
}

/* ---------- boot ---------- */
try {
  post();
  applyTheme(); clock(); launchers(); wmEvents();
  $("#theme").addEventListener("click", () => { theme = theme === "light" ? "dark" : "light"; store.set("v4-theme", theme); applyTheme(); });
  document.addEventListener("click", (e) => {
    const t = e.target.closest(".term"); if (t && t.tagName === "BUTTON") { e.preventDefault(); openTerm(t.dataset.term); return; }
    if (e.target.closest("[data-close]")) closeSheet();
  });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeSheet(); });
  const want = new URLSearchParams(location.search).get("app");
  if (want && APP[want]) openApp(want);
  else if (!phone()) { openApp("about"); }
  else toast("Tap an app to open it.");
} catch (err) {
  console.error(err);
  document.body.insertAdjacentHTML("beforeend", `<p class="nojs">Something went wrong. <a href="./">Open the scroll version</a>.</p>`);
}
