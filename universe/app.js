// Universe portfolio: renders everything from data.js. No libraries, no network calls.
import { PROFILE, FLOATS, PROOF, PILLARS, TIMELINE, WORK, CODEX, SOURCES } from "./data.js";

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const CODEX_KEYS = Object.keys(CODEX);
const findTerm = (t) => CODEX_KEYS.find((k) => k.toLowerCase() === t.toLowerCase());
const pillarById = Object.fromEntries(PILLARS.map((p) => [p.id, p]));

/** Escapes text and turns [[term]] into a tappable Codex button. */
function rich(text) {
  return esc(text).replace(/\[\[([^\]]+)\]\]/g, (_, t) => {
    const k = findTerm(t);
    return k ? `<button class="term" type="button" data-term="${esc(k)}">${t}</button>` : t;
  });
}
const plain = (text) => String(text).replace(/\[\[([^\]]+)\]\]/g, "$1");
const tag = (src) => `<span class="tag ${src}">${esc(SOURCES[src])}</span>`;

/* ---------- motion preference ---------- */
const reduceQuery = window.matchMedia ? matchMedia("(prefers-reduced-motion: reduce)") : { matches: false };
let motionOn = (() => {
  try { const v = localStorage.getItem("u-motion"); if (v) return v === "on"; } catch { /* storage blocked */ }
  return !reduceQuery.matches;
})();
function applyMotion() {
  document.body.classList.toggle("still", !motionOn);
  $("#motion").setAttribute("aria-pressed", String(motionOn));
  $("#motion").textContent = motionOn ? "Motion" : "Still";
}

/* ---------- hero ---------- */
let heroGen = 0;
function hero() {
  $("#summary").innerHTML = rich(PROFILE.summary);
  $("#floats").innerHTML = FLOATS.map((f, i) => `<li class="float f${i + 1}"><span>${esc(f.k)}</span><b>${esc(f.v)}</b></li>`).join("");
  const img = $("#portrait img");
  const noPhoto = () => $("#portrait").classList.add("nophoto");
  img.addEventListener("error", noPhoto);
  if (img.complete && !img.naturalWidth) noPhoto();
  $("#proof").innerHTML = PROOF.map((p) => `<li><b>${esc(p.value)}</b><span>${esc(p.label)}</span>${tag(p.src)}</li>`).join("");
  const el = $("#roles");
  if (!motionOn) { el.textContent = PROFILE.roles.join(" · "); return; }
  const gen = ++heroGen;
  let i = 0, n = 0, del = false;
  const tick = () => {
    if (gen !== heroGen) return;
    if (!motionOn) { el.textContent = PROFILE.roles.join(" · "); return; }
    const word = PROFILE.roles[i];
    n += del ? -1 : 1;
    el.innerHTML = `${esc(word.slice(0, n))}<span class="caret" aria-hidden="true"></span>`;
    let wait = del ? 28 : 55;
    if (!del && n === word.length) { del = true; wait = 1700; }
    else if (del && n === 0) { del = false; i = (i + 1) % PROFILE.roles.length; wait = 350; }
    setTimeout(tick, wait);
  };
  el.setAttribute("aria-label", PROFILE.roles.join(", "));
  tick();
}

/* ---------- 01 pillars ---------- */
const chev = `<svg class="chev" viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>`;
function appPills(keys) {
  return keys.map((k) => WORK.find((w) => w.id === k)).filter(Boolean)
    .map((w) => `<a class="pill" href="${esc(w.href)}">${esc(w.name)}</a>`).join("");
}
function pillars() {
  $("#pillarList").innerHTML = PILLARS.map((p, i) => `
    <li class="pillar" id="p-${p.id}" style="--h:${p.hue}" data-open="${i === 0}">
      <button type="button" aria-expanded="${i === 0}" aria-controls="pb-${p.id}">
        <span class="pn">${p.n}</span><span class="pt">${esc(p.name)}<span class="pl">${esc(p.line)}</span></span>${chev}
      </button>
      <div class="pb" id="pb-${p.id}"><div>
        <ul>${p.points.map((x) => `<li>${rich(x)}</li>`).join("")}</ul>
        <div class="papps">${appPills(p.apps)}${tag(p.src)}</div>
      </div></div>
    </li>`).join("");
  $$(".pillar > button").forEach((b) => b.addEventListener("click", () => {
    const li = b.parentElement, open = li.dataset.open !== "true";
    li.dataset.open = String(open); b.setAttribute("aria-expanded", String(open));
  }));
}
function openPillar(id) {
  const li = $(`#p-${id}`); if (!li) return;
  li.dataset.open = "true"; $("button", li).setAttribute("aria-expanded", "true");
  li.scrollIntoView({ behavior: motionOn ? "smooth" : "auto", block: "start" });
}

/* ---------- 02 orbit map ---------- */
const SHORT = { offense: "Offense", defense: "Defence", software: "Software", "cloud-data": "Cloud · ML", lead: "Leadership", creative: "Creative" };
function orbit() {
  const svg = $("#orbit"), R = 318, NS = "http://www.w3.org/2000/svg";
  let html = `<defs><radialGradient id="coreg"><stop offset="0" stop-color="#a7f3d0"/><stop offset=".6" stop-color="#10b981"/><stop offset="1" stop-color="#065f46"/></radialGradient></defs>
    <circle class="ring" r="${R}"/><circle class="ring" r="${R - 150}"/>
    <g class="planet coreg" data-core="1" tabindex="0" role="button" aria-label="About Madhav">
      <circle class="body core" r="78"/><text class="coret">MS</text></g>`;
  PILLARS.forEach((p, i) => {
    const a = (-90 + i * 60) * Math.PI / 180, x = Math.cos(a) * R, y = Math.sin(a) * R;
    html += `<line class="tether" x1="0" y1="0" x2="${x.toFixed(1)}" y2="${y.toFixed(1)}"/>`;
    const moons = p.apps.map((k, j) => {
      const w = WORK.find((x) => x.id === k); if (!w) return "";
      const b = (j / p.apps.length) * Math.PI * 2, mr = 78;
      return `<g class="moon" tabindex="0" role="button" data-app="${k}" aria-label="${esc(w.name)}" transform="translate(${(Math.cos(b) * mr).toFixed(1)} ${(Math.sin(b) * mr).toFixed(1)})">
        <circle class="hit" r="26"/><circle class="m" r="11" style="fill:${p.hue}"/></g>`;
    }).join("");
    const labelY = p.apps.length ? (y > 0 ? 136 : -118) : (y > 0 ? 82 : -60);
    html += `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)})">
      <g class="spin" style="--dur:${40 + i * 9}s">${moons}</g>
      <g class="planet" tabindex="0" role="button" data-pillar="${p.id}" aria-label="${p.n} ${esc(p.name)}">
        <circle class="hit" r="62"/><circle class="body" r="40" style="fill:${p.hue};filter:drop-shadow(0 0 14px ${p.hue})"/>
        <text class="pnum">${p.n}</text><text y="${labelY}" style="font-size:34px">${esc(SHORT[p.id])}</text></g></g>`;
  });
  svg.innerHTML = html;
  void NS;
  const select = (g) => { $$("#orbit .sel").forEach((x) => x.classList.remove("sel")); g.classList.add("sel"); };
  const show = (g) => {
    select(g);
    const box = $("#inspect");
    if (g.dataset.core) {
      box.innerHTML = `<p class="sheet-k">Core</p><h3>${esc(PROFILE.name)}</h3><p>${esc(PROFILE.degree)}. ${esc(PROFILE.place)}.</p><p>${rich(PROFILE.summary)}</p>${tag("resume")}`;
    } else if (g.dataset.pillar) {
      const p = pillarById[g.dataset.pillar];
      box.innerHTML = `<p class="sheet-k" style="color:${p.hue}">Pillar ${p.n}</p><h3>${esc(p.name)}</h3><p>${esc(p.line)}</p>
        <p>${rich(p.points[0])}</p><div class="papps">${appPills(p.apps)}</div>
        <p><button class="linkish" data-goto="${p.id}">Read all of pillar ${p.n} →</button></p>`;
    } else {
      const w = WORK.find((x) => x.id === g.dataset.app), p = pillarById[w.pillar];
      box.innerHTML = `<p class="sheet-k" style="color:${p.hue}">Moon of ${esc(p.name)}</p><h3>${esc(w.name)}</h3>${tag("site")}
        <p>${esc(w.body || "")}</p><p class="dim small">Runs in your browser on synthetic data.</p><p><a class="btn pri" href="${esc(w.href)}">Open the app</a></p>`;
    }
  };
  svg.addEventListener("click", (e) => { const g = e.target.closest(".planet, .moon"); if (g) show(g); });
  svg.addEventListener("keydown", (e) => {
    const g = e.target.closest(".planet, .moon");
    if (g && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); show(g); }
  });
  $("#inspect").addEventListener("click", (e) => { const b = e.target.closest("[data-goto]"); if (b) openPillar(b.dataset.goto); });
  show($("#orbit .planet[data-core]"));
}

/* ---------- 03 timeline ---------- */
let tlFilter = "all";
function timeline() {
  const counts = TIMELINE.reduce((m, e) => ((m[e.track] = (m[e.track] || 0) + 1), m), {});
  const chips = [["all", "All", TIMELINE.length], ...PILLARS.filter((p) => counts[p.id]).map((p) => [p.id, p.name, counts[p.id]])];
  $("#tlChips").innerHTML = chips.map(([id, n, c]) => `<button class="chip" role="tab" data-f="${id}" aria-selected="${id === tlFilter}">${esc(n)}<i>${c}</i></button>`).join("");
  $("#tlChips").addEventListener("click", (e) => {
    const b = e.target.closest(".chip"); if (!b) return;
    tlFilter = b.dataset.f; $$("#tlChips .chip").forEach((x) => x.setAttribute("aria-selected", String(x === b))); drawSpine();
  });
  drawSpine();
}
let spineObs;
function drawSpine() {
  const list = TIMELINE.filter((e) => tlFilter === "all" || e.track === tlFilter);
  $("#spine").innerHTML = list.map((e) => {
    const p = pillarById[e.track];
    return `<li class="ev ${e.future ? "future" : ""} ${motionOn ? "enter" : ""}" style="--h:${p.hue}">
      <time>${esc(e.when)}</time><h3>${esc(e.title)}</h3><p>${rich(e.body)}</p>${tag(e.future ? "planned" : "resume")}</li>`;
  }).join("");
  if (!motionOn || !("IntersectionObserver" in window)) { $$(".ev").forEach((x) => x.classList.remove("enter")); return; }
  spineObs?.disconnect();
  spineObs = new IntersectionObserver((ents) => ents.forEach((en) => {
    if (en.isIntersecting) { en.target.classList.add("shown"); en.target.classList.remove("enter"); spineObs.unobserve(en.target); }
  }), { rootMargin: "0px 0px -8% 0px" });
  $$(".ev.enter").forEach((x) => spineObs.observe(x));
}

/* ---------- 04 work ---------- */
let workF = "all";
function work() {
  const n = (s) => WORK.filter((w) => w.src === s).length;
  const chips = [["all", "All", WORK.length], ["site", "Live apps", n("site")], ["resume", "From resume", n("resume")], ["planned", "Planned", n("planned")]];
  $("#workChips").innerHTML = chips.map(([id, t, c]) => `<button class="chip" role="tab" data-f="${id}" aria-selected="${id === workF}">${t}<i>${c}</i></button>`).join("");
  $("#workChips").addEventListener("click", (e) => {
    const b = e.target.closest(".chip"); if (!b) return;
    workF = b.dataset.f; $$("#workChips .chip").forEach((x) => x.setAttribute("aria-selected", String(x === b))); drawWork();
  });
  $("#workQ").addEventListener("input", drawWork);
  $("#workReset").addEventListener("click", () => { $("#workQ").value = ""; workF = "all"; $$("#workChips .chip").forEach((x) => x.setAttribute("aria-selected", String(x.dataset.f === "all"))); drawWork(); });
  drawWork();
}
function drawWork() {
  const q = $("#workQ").value.trim().toLowerCase();
  const list = WORK.filter((w) => (workF === "all" || w.src === workF) &&
    (!q || `${w.name} ${plain(w.body || "")} ${pillarById[w.pillar].name}`.toLowerCase().includes(q)));
  $("#workList").innerHTML = list.map((w) => {
    const p = pillarById[w.pillar];
    const inner = `<h3>${esc(w.name)}</h3>${w.body ? `<p>${w.src === "site" ? esc(plain(w.body)) : rich(w.body)}</p>` : `<p>Runs in your browser. Open it and try it.</p>`}
      <div class="meta">${tag(w.src)}<span style="color:${p.hue}">● ${esc(p.name)}</span>${w.src === "planned" ? `<span>${esc(w.id)}</span>` : ""}</div>`;
    return w.href
      ? `<li><a class="card is-site" href="${esc(w.href)}">${inner}<span class="go" aria-hidden="true">↗</span></a></li>`
      : `<li><div class="card is-${w.src}">${inner}</div></li>`;
  }).join("");
  $("#workCount").textContent = `${list.length} of ${WORK.length} shown`;
  $("#workEmpty").hidden = list.length > 0;
}

/* ---------- 05 codex ---------- */
let level = "pro";
function setLevel(l) {
  level = l;
  document.body.classList.toggle("kid", l === "kid");
  $("#kidMode").setAttribute("aria-pressed", String(l === "kid"));
  $$(".seg button").forEach((b) => b.setAttribute("aria-checked", String(b.dataset.level === l)));
  drawCodex();
}
function codex() {
  $(".seg").addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) setLevel(b.dataset.level); });
  $("#kidMode").addEventListener("click", () => setLevel(level === "kid" ? "pro" : "kid"));
  $("#codexQ").addEventListener("input", drawCodex);
  drawCodex();
}
function drawCodex() {
  const q = $("#codexQ").value.trim().toLowerCase();
  const keys = CODEX_KEYS.filter((k) => !q || (k + " " + CODEX[k].kid + " " + CODEX[k].pro).toLowerCase().includes(q))
    .sort((a, b) => a.localeCompare(b, "en", { sensitivity: "base" }));
  $("#codexList").innerHTML = keys.map((k) => `<div><dt>${esc(k)}</dt><dd>${esc(CODEX[k][level])}</dd></div>`).join("");
  $("#codexEmpty").hidden = keys.length > 0;
}

/* ---------- sheets: term and search ---------- */
let lastFocus = null;
function openSheet(el, focusSel) {
  lastFocus = document.activeElement; el.hidden = false; document.documentElement.style.overflow = "hidden";
  (focusSel ? $(focusSel, el) : $(".x", el))?.focus();
}
function closeSheets() {
  $$(".sheet").forEach((s) => (s.hidden = true)); document.documentElement.style.overflow = "";
  lastFocus?.focus?.();
}
function openTerm(k) {
  const c = CODEX[k]; if (!c) return;
  $("#sheetT").textContent = k; $("#sheetKid").textContent = c.kid; $("#sheetPro").textContent = c.pro;
  openSheet($("#sheet"));
}
document.addEventListener("click", (e) => {
  const t = e.target.closest(".term"); if (t) { e.preventDefault(); openTerm(t.dataset.term); return; }
  if (e.target.closest("[data-close]")) closeSheets();
});

function searchIndex() {
  return [
    ...PILLARS.map((p) => ({ k: `Pillar ${p.n}`, t: p.name, s: p.line + " " + plain(p.points.join(" ")), go: () => openPillar(p.id) })),
    ...WORK.map((w) => ({ k: SOURCES[w.src], t: w.name, s: plain(w.body || ""), href: w.href, go: () => { location.hash = "#work"; } })),
    ...CODEX_KEYS.map((k) => ({ k: "Codex", t: k, s: CODEX[k].kid + " " + CODEX[k].pro, go: () => openTerm(k) })),
    ...TIMELINE.map((e) => ({ k: `Timeline · ${e.when}`, t: e.title, s: plain(e.body), go: () => { location.hash = "#timeline"; } })),
  ];
}
let IDX = [], sel = 0, hits = [];
function drawSearch() {
  const q = $("#q").value.trim().toLowerCase();
  hits = !q ? IDX.filter((x) => x.k.startsWith("Pillar")) : IDX
    .map((x) => ({ x, sc: x.t.toLowerCase().startsWith(q) ? 3 : x.t.toLowerCase().includes(q) ? 2 : x.s.toLowerCase().includes(q) ? 1 : 0 }))
    .filter((r) => r.sc).sort((a, b) => b.sc - a.sc).slice(0, 12).map((r) => r.x);
  sel = 0;
  $("#qres").innerHTML = hits.length ? hits.map((h, i) => h.href
    ? `<li><a role="option" href="${esc(h.href)}" aria-selected="${i === sel}"><span class="k">${esc(h.k)}</span>${esc(h.t)}</a></li>`
    : `<li><button role="option" data-i="${i}" aria-selected="${i === sel}"><span class="k">${esc(h.k)}</span>${esc(h.t)}</button></li>`).join("")
    : `<li class="dim">Nothing matches “${esc(q)}”. Try jwt, cvss, ncc or cloud.</li>`;
}
function search() {
  IDX = searchIndex();
  $("#openSearch").addEventListener("click", () => { $("#q").value = ""; drawSearch(); openSheet($("#search"), "#q"); });
  $("#q").addEventListener("input", drawSearch);
  $("#qres").addEventListener("click", (e) => { const b = e.target.closest("button[data-i]"); if (b) { const h = hits[+b.dataset.i]; closeSheets(); h.go(); } });
  $("#q").addEventListener("keydown", (e) => {
    const opts = $$("#qres [role=option]"); if (!opts.length) return;
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault(); sel = (sel + (e.key === "ArrowDown" ? 1 : -1) + opts.length) % opts.length;
      opts.forEach((o, i) => o.setAttribute("aria-selected", String(i === sel))); opts[sel].scrollIntoView({ block: "nearest" });
    } else if (e.key === "Enter") { e.preventDefault(); opts[sel].click(); }
  });
}
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") { closeSheets(); return; }
  const typing = /INPUT|TEXTAREA/.test(document.activeElement?.tagName || "");
  if (e.key === "/" && !typing) { e.preventDefault(); $("#openSearch").click(); }
});

/* ---------- dock and top nav: highlight the section in view ---------- */
function navSpy() {
  if (!("IntersectionObserver" in window)) return;
  const links = $$(".dock a, .topnav a");
  const obs = new IntersectionObserver((ents) => ents.forEach((en) => {
    if (!en.isIntersecting) return;
    const id = en.target.id === "pillars" ? "home" : en.target.id === "contact" ? "codex" : en.target.id;
    links.forEach((a) => a.classList.toggle("on", a.getAttribute("href") === "#" + id || a.getAttribute("href") === "#" + en.target.id));
  }), { rootMargin: "-45% 0px -50% 0px" });
  $$("main > section").forEach((s) => obs.observe(s));
}

/* ---------- star field: fewer stars on phones, paused when still or hidden ---------- */
function stars() {
  const cv = $("#stars"), ctx = cv.getContext && cv.getContext("2d"); if (!ctx) return;
  let W, H, pts = [], raf = 0;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const size = () => {
    W = innerWidth; H = innerHeight; cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const n = W < 768 ? 45 : 120;
    pts = Array.from({ length: n }, () => ({ x: Math.random() * W, y: Math.random() * H, r: Math.random() * 1.4 + .3, v: Math.random() * .25 + .05, p: Math.random() * 6.28 }));
    draw(0);
  };
  const draw = (t) => {
    ctx.clearRect(0, 0, W, H);
    for (const s of pts) {
      if (motionOn) { s.y -= s.v; if (s.y < -4) { s.y = H + 4; s.x = Math.random() * W; } }
      ctx.globalAlpha = .35 + .35 * Math.sin(t / 900 + s.p);
      ctx.fillStyle = s.r > 1.2 ? "#6ee7b7" : "#cdeee0";
      ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, 6.283); ctx.fill();
    }
  };
  const loop = (t) => { draw(t); raf = requestAnimationFrame(loop); };
  const run = () => { cancelAnimationFrame(raf); if (motionOn && !document.hidden) raf = requestAnimationFrame(loop); else draw(0); };
  let rt; addEventListener("resize", () => { clearTimeout(rt); rt = setTimeout(size, 150); });
  document.addEventListener("visibilitychange", run);
  size(); run();
  return run;
}

/* ---------- boot ---------- */
try {
  applyMotion();
  hero(); pillars(); orbit(); timeline(); work(); codex(); search(); navSpy();
  $("#gh").href = PROFILE.github;
  $("#legend").innerHTML = Object.keys(SOURCES).filter((k) => k !== "missing").map((k) => `<li>${tag(k)}</li>`).join("") +
    `<li>${tag("missing")} <span class="dim">LinkedIn address: the resume names it but gives no link.</span></li>`;
  const restar = stars();
  $("#motion").addEventListener("click", () => {
    motionOn = !motionOn; try { localStorage.setItem("u-motion", motionOn ? "on" : "off"); } catch { /* ignore */ }
    applyMotion(); restar?.(); drawSpine(); if (motionOn) hero();
  });
  $("#boot").remove();
} catch (err) {
  console.error(err);
  $("#boot")?.remove();
  $("#fail").hidden = false;
}
