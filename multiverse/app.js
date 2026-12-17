// The Multiverse hub: world tree, branch portals, search, keyboard control and motion system.
import { GIT_MAP, LIVE_APPS, MATRIX, QUEUE, SECTIONS } from "./data.js";

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const NS = "http://www.w3.org/2000/svg";
const STATUS_LABEL = { live: "Live", partial: "Partial", planned: "[Planned Lab]" };
const byId = Object.fromEntries(SECTIONS.map((s) => [s.id, s]));

// ---------- motion preference ----------
const mq = matchMedia("(prefers-reduced-motion: reduce)");
let reduce = localStorage.getItem("mv-motion") ? localStorage.getItem("mv-motion") === "reduce" : mq.matches;
function applyMotion() {
  document.body.classList.toggle("reduce", reduce);
  $("motion").textContent = `Motion: ${reduce ? "off" : "on"}`;
  $("motion").setAttribute("aria-pressed", String(reduce));
  sky.setRunning(!reduce);
}
$("motion").addEventListener("click", () => { reduce = !reduce; localStorage.setItem("mv-motion", reduce ? "reduce" : "on"); applyMotion(); });

// ---------- sky: nebula + rising embers on a canvas ----------
const sky = (() => {
  const c = $("sky"), g = c.getContext("2d");
  let w = 0, h = 0, dpr = 1, raf = 0, running = false, neb = null;
  const embers = [];
  const rand = (a, b) => a + Math.random() * (b - a);
  function size() {
    dpr = Math.min(2, devicePixelRatio || 1); w = innerWidth; h = innerHeight;
    c.width = w * dpr; c.height = h * dpr; g.setTransform(dpr, 0, 0, dpr, 0, 0);
    neb = document.createElement("canvas"); neb.width = Math.ceil(w / 2); neb.height = Math.ceil(h / 2);
    const n = neb.getContext("2d");
    for (const [x, y, r, col] of [[0.2, 0.25, 0.55, "rgba(16,185,129,.16)"], [0.8, 0.15, 0.45, "rgba(94,234,212,.10)"], [0.55, 0.75, 0.6, "rgba(16,120,90,.14)"], [0.05, 0.9, 0.4, "rgba(52,211,153,.07)"]]) {
      const gr = n.createRadialGradient(x * neb.width, y * neb.height, 0, x * neb.width, y * neb.height, r * Math.max(neb.width, neb.height));
      gr.addColorStop(0, col); gr.addColorStop(1, "rgba(0,0,0,0)");
      n.fillStyle = gr; n.fillRect(0, 0, neb.width, neb.height);
    }
    while (embers.length < Math.min(110, Math.round((w * h) / 14000))) embers.push(spawn(true));
    draw(0);
  }
  function spawn(anywhere) { return { x: rand(0, w), y: anywhere ? rand(0, h) : h + 10, r: rand(0.6, 2.1), vy: rand(8, 26), vx: rand(-6, 6), ph: rand(0, 6.28), hue: Math.random() < 0.8 ? "110,231,183" : "94,234,212" }; }
  let last = 0;
  function draw(t) {
    const dt = Math.min(0.05, (t - last) / 1000 || 0); last = t;
    g.clearRect(0, 0, w, h);
    g.drawImage(neb, 0, 0, w, h);
    g.globalCompositeOperation = "lighter";
    for (const e of embers) {
      if (running) { e.y -= e.vy * dt; e.x += (e.vx + Math.sin(t / 1300 + e.ph) * 6) * dt; if (e.y < -10) Object.assign(e, spawn(false)); }
      const a = 0.35 + 0.35 * Math.sin(t / 700 + e.ph);
      g.fillStyle = `rgba(${e.hue},${a.toFixed(3)})`;
      g.beginPath(); g.arc(e.x, e.y, e.r, 0, 6.283); g.fill();
    }
    g.globalCompositeOperation = "source-over";
    if (running) raf = requestAnimationFrame(draw);
  }
  addEventListener("resize", () => { cancelAnimationFrame(raf); size(); if (running) raf = requestAnimationFrame(draw); });
  document.addEventListener("visibilitychange", () => { if (document.hidden) cancelAnimationFrame(raf); else if (running) raf = requestAnimationFrame(draw); });
  size();
  return { setRunning(v) { running = v; cancelAnimationFrame(raf); if (v) raf = requestAnimationFrame(draw); else draw(performance.now()); } };
})();

// ---------- tree geometry ----------
const NEXUS = [500, 395], BASE = [500, 700];
const GEO = {
  "far-left": { end: [150, 175], c1: [470, 300], c2: [250, 300] },
  "near-left": { end: [365, 92], c1: [490, 300], c2: [380, 210] },
  "near-right": { end: [635, 92], c1: [510, 300], c2: [620, 210] },
  "far-right": { end: [850, 175], c1: [530, 300], c2: [750, 300] },
  "root-left": { start: [500, 650], end: [250, 712], c1: [450, 690], c2: [330, 690] },
  "root-right": { start: [500, 650], end: [750, 712], c1: [550, 690], c2: [670, 690] },
  crown: { start: BASE, end: NEXUS, c1: [492, 600], c2: [508, 480] },
};
const bez = (p0, p1, p2, p3, t) => { const u = 1 - t; return [0, 1].map((i) => u * u * u * p0[i] + 3 * u * u * t * p1[i] + 3 * u * t * t * p2[i] + t * t * t * p3[i]); };
const tangent = (p0, p1, p2, p3, t) => { const u = 1 - t; return [0, 1].map((i) => 3 * u * u * (p1[i] - p0[i]) + 6 * u * t * (p2[i] - p1[i]) + 3 * t * t * (p3[i] - p2[i])); };
const el = (tag, attrs = {}, parent) => { const e = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v); if (parent) parent.append(e); return e; };

function counts(s) {
  const items = s.items, c = { live: 0, partial: 0, planned: 0 };
  for (const i of items) c[i.status]++;
  const queued = items.reduce((n, i) => n + (i.queue?.length ?? 0), 0);
  const apps = new Set(items.flatMap((i) => (i.links ?? []).map((l) => l.href)));
  return { ...c, total: items.length, queued, apps: apps.size };
}

function drawTree() {
  const svg = $("tree");
  svg.innerHTML = "";
  const defs = el("defs", {}, svg);
  const bark = el("linearGradient", { id: "bark", x1: 0, y1: 1, x2: 0, y2: 0 }, defs);
  el("stop", { offset: "0", "stop-color": "#0a3a2b" }, bark); el("stop", { offset: ".6", "stop-color": "#10b981" }, bark); el("stop", { offset: "1", "stop-color": "#6ee7b7" }, bark);
  const glow = el("filter", { id: "glow", x: "-50%", y: "-50%", width: "200%", height: "200%" }, defs);
  el("feGaussianBlur", { stdDeviation: "4", result: "b" }, glow);
  const m = el("feMerge", {}, glow); el("feMergeNode", { in: "b" }, m); el("feMergeNode", { in: "SourceGraphic" }, m);

  // trunk (always drawn, part of the overview branch below)
  const order = ["root-left", "root-right", "far-left", "near-left", "near-right", "far-right", "crown"];
  for (const key of order) {
    const s = SECTIONS.find((x) => x.branch === key), g0 = GEO[key];
    const p0 = g0.start ?? NEXUS, p3 = g0.end, d = `M${p0} C${g0.c1} ${g0.c2} ${p3}`;
    const g = el("g", { class: "branch", tabindex: "0", role: "link", "data-id": s.id, "aria-label": `${s.n}. ${s.title}: ${counts(s).total} sections. Open` }, svg);
    const width = key === "crown" ? 16 : key.startsWith("root") ? 6 : 7;
    el("path", { d, class: "filament", "stroke-width": width }, g);
    el("path", { d, class: "energy", "stroke-width": 2.2, filter: "url(#glow)" }, g);
    // twigs: one per index item, placed along the curve
    s.items.forEach((it, i) => {
      const t = key === "crown" ? 0.18 + (i / Math.max(1, s.items.length - 1)) * 0.55 : 0.3 + (i / Math.max(1, s.items.length - 1)) * 0.55;
      const pt = bez(p0, g0.c1, g0.c2, p3, t), tg = tangent(p0, g0.c1, g0.c2, p3, t), len = Math.hypot(...tg);
      const side = i % 2 ? 1 : -1, off = 24 + (it.n.split(".").length - 2) * 10;
      const q = [pt[0] + (-tg[1] / len) * off * side, pt[1] + (tg[0] / len) * off * side];
      el("path", { d: `M${pt} Q${(pt[0] + q[0]) / 2 + 6 * side},${(pt[1] + q[1]) / 2} ${q}`, fill: "none", stroke: "#1c6b52", "stroke-width": 1.3 }, g);
      const tw = el("circle", { cx: q[0], cy: q[1], r: it.status === "live" ? 4.6 : 4, class: `twig ${it.status}` }, g);
      el("title", {}, tw).textContent = `${it.n} ${it.title} (${STATUS_LABEL[it.status]})`;
    });
    // node
    const [nx, ny] = key === "crown" ? NEXUS : p3;
    const node = el("g", { class: "node" }, g);
    el("circle", { cx: nx, cy: ny, r: key === "crown" ? 34 : 24, class: "ring pulse" }, node);
    el("circle", { cx: nx, cy: ny, r: key === "crown" ? 30 : 20, class: "node-glow" }, node);
    el("circle", { cx: nx, cy: ny, r: key === "crown" ? 17 : 11, class: "node-core", filter: "url(#glow)" }, node);
    el("text", { x: nx, y: ny + 4, "text-anchor": "middle", class: "sub", style: "fill:#d1fae5" }, node).textContent = s.n;
    const ly = key.startsWith("root") ? ny + 38 : key === "crown" ? ny - 46 : ny - 34;
    el("text", { x: nx, y: ly, "text-anchor": "middle", class: "label" }, g).textContent = s.short;
    const c = counts(s);
    el("text", { x: nx, y: ly + 16, "text-anchor": "middle", class: "sub" }, g).textContent = `${c.live + c.partial}/${c.total} lit · ${c.queued} queued`;
    g.addEventListener("click", () => go(s.id));
    g.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); go(s.id); } });
    g.addEventListener("pointerenter", () => preview(s.id));
    g.addEventListener("focus", () => preview(s.id));
    g.addEventListener("pointerleave", () => preview(null));
    g.addEventListener("blur", () => preview(null));
  }
}

// ---------- HUD preview ----------
function preview(id) {
  const hud = $("hud");
  document.querySelectorAll("#tree .branch").forEach((b) => b.classList.toggle("active", b.dataset.id === id));
  if (!id) { hud.classList.remove("show"); return; }
  const s = byId[id], c = counts(s), key = s.branch, g0 = GEO[key];
  const [nx, ny] = key === "crown" ? NEXUS : g0.end;
  const box = $("tree").getBoundingClientRect(), wrap = $("tree").parentElement.getBoundingClientRect(), k = box.width / 1000;
  hud.innerHTML = `<p class="eyebrow">Branch ${esc(s.n)} · ${esc(s.short)}</p><h3>${esc(s.title)}</h3><p>${esc(s.blurb)}</p>
    <div class="meter" aria-hidden="true"><i class="l" style="width:${(c.live / c.total) * 100}%"></i><i class="p" style="width:${(c.partial / c.total) * 100}%"></i></div>
    <div class="counts">${c.live} live · ${c.partial} partial · ${c.planned} planned · ${c.queued} apps queued</div>`;
  hud.hidden = false;
  let x = (nx * k) + (box.left - wrap.left) + 24, y = (ny * k) + (box.top - wrap.top) - 20;
  if (x + 310 > wrap.width) x = nx * k + (box.left - wrap.left) - 324;
  y = Math.max(0, Math.min(wrap.height - 190, y));
  hud.style.left = `${x}px`; hud.style.top = `${y}px`;
  requestAnimationFrame(() => hud.classList.add("show"));
}

// ---------- nexus extras ----------
function drawBranchList() {
  $("branchlist").innerHTML = SECTIONS.map((s) => { const c = counts(s); return `<li><a href="#${s.id}"><b><span class="n">${s.n}</span>${esc(s.short)}</b><span>${c.live + c.partial}/${c.total} lit · ${c.queued} queued</span></a></li>`; }).join("");
}

function drawStats() {
  const all = SECTIONS.flatMap((s) => s.items);
  const lit = all.filter((i) => i.status !== "planned").length;
  $("stats").innerHTML = `<div><b>${Object.keys(LIVE_APPS).length}</b><span>apps live now</span></div><div><b>${lit}/${all.length}</b><span>index sections lit</span></div><div><b>${QUEUE.length}</b><span>apps in the build queue</span></div>`;
}

function drawQueue() {
  const list = $("queueList");
  const where = (sec) => { const s = SECTIONS.find((x) => x.items.some((i) => i.n === sec)); return s ? s : null; };
  list.innerHTML = QUEUE.map((q) => { const s = where(q.sec); return `<li data-sec="${s?.id ?? ""}" data-n="${q.sec}" tabindex="0"><span class="where">§${esc(q.sec)} ${esc(s?.short ?? "")}</span><span class="id">${q.id} · [Planned Lab]</span><b>${esc(q.name)}</b><p>${esc(q.desc)}</p></li>`; }).join("");
  const reveal = (li, i) => setTimeout(() => li.classList.add("in"), reduce ? 0 : i * 45);
  if ("IntersectionObserver" in window) {
    const io = new IntersectionObserver((entries) => entries.forEach((en) => { if (en.isIntersecting) { reveal(en.target, [...list.children].indexOf(en.target) % 6); io.unobserve(en.target); } }), { threshold: 0.1 });
    [...list.children].forEach((li) => io.observe(li));
  } else [...list.children].forEach(reveal);
  list.addEventListener("click", (e) => { const li = e.target.closest("li"); if (li?.dataset.sec) go(li.dataset.sec, li.dataset.n); });
  list.addEventListener("keydown", (e) => { const li = e.target.closest("li"); if (e.key === "Enter" && li?.dataset.sec) go(li.dataset.sec, li.dataset.n); });
}

// ---------- portal ----------
function itemHTML(it, i) {
  const depth = it.n.split(".").length;
  let body = it.text ? `<p>${esc(it.text)}</p>` : "";
  if (it.matrix) body += `<table class="matrix">${MATRIX.map(([d, rows]) => `<tr><th>${esc(d)}</th><td><ul>${rows.map(([what, k]) => `<li>${esc(what)}: <a href="${LIVE_APPS[k].href}">${esc(LIVE_APPS[k].name)}</a></li>`).join("")}</ul></td></tr>`).join("")}</table>`;
  if (it.code) body += `<pre><code>${esc(it.code)}</code></pre>`;
  if (it.refs) body += `<ul class="refs">${it.refs.map(([t, u]) => `<li><a href="${u}" rel="noopener" target="_blank">${esc(t)}</a></li>`).join("")}</ul>`;
  if (it.links?.length) body += `<div class="links">${it.links.map((l) => `<a href="${l.href}">${esc(l.label)}</a>`).join("")}</div>`;
  if (it.queue?.length) body += `<ul class="qlist">${it.queue.map((q) => `<li><b>${q.id} ${esc(q.name)}</b> [Planned Lab]: ${esc(q.desc)}</li>`).join("")}</ul>`;
  if (!body) body = `<p>Nothing here yet.</p>`;
  return `<li class="item${depth >= 3 ? " depth3" : ""}" id="item-${it.n.replace(/\./g, "-")}" style="animation-delay:${reduce ? 0 : 80 + i * 70}ms">
    <div class="item-head"><h3><span class="n">${esc(it.n)}</span>${esc(it.title)}</h3><span class="chip ${it.status}">${STATUS_LABEL[it.status]}</span></div>${body}</li>`;
}

function renderPortal(id, focusN) {
  const s = byId[id], gm = GIT_MAP[id];
  $("portalEyebrow").textContent = `Branch ${s.n} · ${s.short}`;
  $("portalTitle").textContent = s.title;
  $("portalBlurb").textContent = s.blurb;
  $("items").innerHTML = s.items.map(itemHTML).join("");
  $("gitmap").innerHTML = `<p>Served from the <code>main</code> branch of <code>madhav-portfolio</code> by GitHub Pages. Each branch of the tree is a route, and each app is a folder, so one branch stays the single source of truth.</p>
    <h3>Route</h3><ul><li>${esc(gm.route)}</li></ul>
    <h3>Folders</h3><ul>${gm.folders.map((f) => `<li>${esc(f)}</li>`).join("")}</ul>
    <h3>Ship a new app here</h3>
    <pre><code>git switch main
git pull
# add apps/&lt;new-app&gt;/ and its entry in multiverse/data.js
git add apps/&lt;new-app&gt; multiverse/data.js
git commit -m "feat(${esc(id)}): add &lt;new-app&gt;"
git push origin main</code></pre>
    <p>Pages redeploys in about a minute. Source and tests for each app live in their own repository.</p>`;
  $("portalNav").innerHTML = SECTIONS.map((x) => `<a href="#${x.id}" ${x.id === id ? 'aria-current="page"' : ""}>${esc(x.n)} ${esc(x.short)}</a>`).join("");
  document.title = `${s.short} · The Multiverse`;
  if (focusN) {
    const target = $(`item-${focusN.replace(/\./g, "-")}`);
    if (target) setTimeout(() => { target.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "center" }); target.classList.add("flash"); setTimeout(() => target.classList.remove("flash"), 1800); }, reduce ? 0 : 350);
  } else scrollTo({ top: 0 });
}

// ---------- routing ----------
let pendingFocus = null;
function go(id, n) { pendingFocus = n ?? null; if (location.hash === `#${id}`) route(); else location.hash = id; }
function route() {
  const id = decodeURIComponent(location.hash.slice(1));
  const swap = () => {
    if (byId[id]) {
      $("nexus").hidden = true; $("portal").hidden = false;
      renderPortal(id, pendingFocus);
      $("portal").classList.remove("portal-in"); void $("portal").offsetWidth; $("portal").classList.add("portal-in");
      if (!pendingFocus) $("portal").focus({ preventScroll: true });
    } else {
      $("portal").hidden = true; $("nexus").hidden = false; document.title = "The Multiverse · Madhav Sharma, security engineering";
      preview(null);
    }
    pendingFocus = null;
  };
  if (document.startViewTransition && !reduce) document.startViewTransition(swap); else swap();
}
addEventListener("hashchange", route);
$("back").addEventListener("click", () => { location.hash = ""; });
document.querySelector("[data-home]").addEventListener("click", (e) => { e.preventDefault(); location.hash = ""; });

// ---------- search ----------
const INDEX = [
  ...SECTIONS.flatMap((s) => s.items.map((it) => ({ n: it.n, title: it.title, sec: s, status: it.status, hay: [it.n, it.title, it.text, ...(it.links ?? []).map((l) => l.label), ...(it.queue ?? []).map((q) => q.name + " " + q.desc)].join(" ").toLowerCase() }))),
  ...QUEUE.map((q) => { const s = SECTIONS.find((x) => x.items.some((i) => i.n === q.sec)); return { n: q.id, title: q.name, sec: s, status: "planned", focus: q.sec, hay: `${q.id} ${q.name} ${q.desc}`.toLowerCase() }; }),
];
let sel = -1, hits = [];
function search() {
  const q = $("q").value.trim().toLowerCase(), box = $("results");
  if (!q) { box.hidden = true; $("q").setAttribute("aria-expanded", "false"); return; }
  const terms = q.split(/\s+/);
  hits = INDEX.filter((x) => terms.every((t) => x.hay.includes(t))).slice(0, 12);
  sel = hits.length ? 0 : -1;
  box.innerHTML = hits.length ? hits.map((h, i) => `<li role="option" id="r${i}" aria-selected="${i === sel}"><span class="num">${esc(h.n)}</span><span>${esc(h.title)}</span><span class="sec">${esc(h.sec.short)} · ${STATUS_LABEL[h.status]}</span></li>`).join("") : `<li class="empty">No matches. Try "jwt", "cloudtrail", "ATT&CK" or "planned".</li>`;
  box.hidden = false; $("q").setAttribute("aria-expanded", "true");
}
function pick(i) { const h = hits[i]; if (!h) return; $("q").value = ""; search(); $("q").blur(); go(h.sec.id, h.focus ?? h.n); }
$("q").addEventListener("input", search);
$("q").addEventListener("keydown", (e) => {
  if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); if (!hits.length) return; sel = (sel + (e.key === "ArrowDown" ? 1 : hits.length - 1)) % hits.length; [...$("results").children].forEach((li, i) => li.setAttribute("aria-selected", String(i === sel))); $("q").setAttribute("aria-activedescendant", `r${sel}`); }
  else if (e.key === "Enter") { e.preventDefault(); pick(sel); }
  else if (e.key === "Escape") { $("q").value = ""; search(); $("q").blur(); e.stopPropagation(); }
});
$("results").addEventListener("mousedown", (e) => { const li = e.target.closest("li[role=option]"); if (li) { e.preventDefault(); pick(+li.id.slice(1)); } });
$("q").addEventListener("blur", () => setTimeout(() => { $("results").hidden = true; }, 120));

// ---------- keyboard ----------
const ORDER = SECTIONS.map((s) => s.id);
let cursor = -1;
document.addEventListener("keydown", (e) => {
  const typing = /input|textarea/i.test(document.activeElement?.tagName);
  if (document.body.classList.contains("intro-on")) { if (e.key === "Escape" || e.key === "Enter") { e.preventDefault(); endIntro(); } return; }
  if (e.key === "/" && !typing) { e.preventDefault(); $("q").focus(); return; }
  if (typing) return;
  if (e.key === "Escape" && !$("portal").hidden) { location.hash = ""; return; }
  if (!$("nexus").hidden && (e.key === "ArrowRight" || e.key === "ArrowLeft")) {
    e.preventDefault();
    cursor = (cursor + (e.key === "ArrowRight" ? 1 : ORDER.length - 1) + (cursor < 0 && e.key === "ArrowLeft" ? 1 : 0)) % ORDER.length;
    document.querySelector(`#tree .branch[data-id="${ORDER[cursor]}"]`)?.focus();
  }
});

// ---------- intro ----------
let introTimer = 0, countTimer = 0;
function endIntro() {
  if (!document.body.classList.contains("intro-on")) return;
  clearTimeout(introTimer); clearInterval(countTimer);
  sessionStorage.setItem("mv-intro", "seen");
  const intro = $("intro");
  const done = () => { document.body.classList.remove("intro-on"); intro.hidden = true; document.querySelector("#tree .branch")?.focus({ preventScroll: true }); };
  if (reduce) return done();
  intro.classList.add("out"); setTimeout(done, 900);
}
function startIntro() {
  if (reduce || sessionStorage.getItem("mv-intro") || location.hash.length > 1) { document.body.classList.remove("intro-on"); $("intro").hidden = true; return; }
  let n = 3;
  countTimer = setInterval(() => { n = Math.max(0, n - 1); $("introCount").textContent = `T−0${n}`; if (!n) { clearInterval(countTimer); $("introCount").textContent = "CONVERGENCE"; } }, 1000);
  introTimer = setTimeout(endIntro, 7500);
  $("enter").focus({ preventScroll: true });
}
$("enter").addEventListener("click", endIntro);
$("skipIntro").addEventListener("click", endIntro);

// ---------- boot ----------
try {
  drawTree(); drawBranchList(); drawStats(); drawQueue(); applyMotion(); startIntro(); route();
} catch (err) {
  console.error(err);
  document.body.classList.remove("intro-on");
  $("main").insertAdjacentHTML("afterbegin", `<p class="noscript">The tree failed to load (${esc(err.message)}). The <a href="../apps/">apps list</a> still works.</p>`);
}
mq.addEventListener?.("change", (e) => { if (!localStorage.getItem("mv-motion")) { reduce = e.matches; applyMotion(); } });
