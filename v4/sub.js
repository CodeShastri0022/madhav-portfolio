// Portfolio 4.0 inner pages: the project index (projects.html) and case studies (work.html?id=…).
// Same data, same theme and motion settings as the home page.
import { PILLARS, WORK, CODEX, EXPERIENCE, SOURCES, APP_TERMS, PILLAR_EXPERIENCE, PILLAR_SHORT, PROFILE } from "./data.js";
import { cursor, clock } from "./more.js";

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const KEYS = Object.keys(CODEX);
const findTerm = (t) => KEYS.find((k) => k.toLowerCase() === t.toLowerCase());
const rich = (text) => esc(text).replace(/\[\[([^\]]+)\]\]/g, (_, t) => { const k = findTerm(t); return k ? `<button class="term" type="button" data-term="${esc(k)}">${t}</button>` : t; });
const plain = (t) => String(t || "").replace(/\[\[([^\]]+)\]\]/g, "$1");
const tag = (src) => `<span class="tag ${src}">${esc(SOURCES[src])}</span>`;
const pad2 = (n) => String(n).padStart(2, "0");
const pillar = Object.fromEntries(PILLARS.map((p) => [p.id, p]));
const caseHref = (id) => `work.html?id=${encodeURIComponent(id)}`;
const cover = (w) => (w.src === "site" ? `covers/${w.id}.webp` : null);
const store = { get(k) { try { return localStorage.getItem(k); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch { /* blocked */ } } };

/* ---------- shared chrome: theme, motion, header, term sheet ---------- */
const reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
let motion = store.get("v4-motion") ? store.get("v4-motion") === "on" : !reduce;
let theme = store.get("v4-theme") || "dark";
const applyMotion = () => { document.body.classList.toggle("still", !motion); const b = $("#motion"); if (b) { b.setAttribute("aria-pressed", String(motion)); b.textContent = motion ? "Motion" : "Still"; } };
const applyTheme = () => { document.documentElement.dataset.theme = theme; $('meta[name="theme-color"]').content = theme === "light" ? "#f1f1ec" : "#030706"; };
let lastFocus = null;
function openTerm(k) {
  const c = CODEX[k]; if (!c) return;
  lastFocus = document.activeElement;
  $("#sheetT").textContent = k; $("#sheetKid").textContent = c.kid; $("#sheetPro").textContent = c.pro;
  $("#sheet").hidden = false; document.documentElement.style.overflow = "hidden"; $("#sheet .x").focus();
}
function closeSheet() { if ($("#sheet").hidden) return; $("#sheet").hidden = true; document.documentElement.style.overflow = ""; lastFocus?.focus?.(); }
function chrome() {
  applyTheme(); applyMotion();
  $("#motion")?.addEventListener("click", () => { motion = !motion; store.set("v4-motion", motion ? "on" : "off"); applyMotion(); });
  $("#theme").addEventListener("click", () => { theme = theme === "light" ? "dark" : "light"; store.set("v4-theme", theme); applyTheme(); });
  document.addEventListener("click", (e) => {
    const t = e.target.closest(".term, [data-term-open]"); if (t) { e.preventDefault(); openTerm(t.dataset.term || t.dataset.termOpen); return; }
    if (e.target.closest("[data-close]")) closeSheet();
  });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeSheet(); });
  const top = $("#top"); addEventListener("scroll", () => top.classList.toggle("solid", scrollY > 30), { passive: true });
  $$(".ghLink").forEach((a) => (a.href = PROFILE.github));
  cursor(); clock();
}

/* ---------- project index ---------- */
function index() {
  const params = new URLSearchParams(location.search);
  const state = { p: params.get("skill") || "all", s: params.get("status") || "all", q: params.get("q") || "" };
  const P = [["all", "All"], ...Object.entries(PILLAR_SHORT)];
  const S = [["all", "Any status"], ["site", "Live"], ["resume", "From resume"], ["planned", "Planned"]];
  const seg = (id, opts, cur) => { $(id).innerHTML = opts.map(([v, l]) => `<button type="button" role="radio" data-v="${v}" aria-checked="${v === cur}">${l}</button>`).join(""); };
  seg("#fP", P, state.p); seg("#fS", S, state.s); $("#fQ").value = state.q;
  $("#total").textContent = WORK.length;
  const draw = () => {
    const q = state.q.trim().toLowerCase();
    const list = WORK.filter((w) => (state.p === "all" || w.pillar === state.p) && (state.s === "all" || w.src === state.s)
      && (!q || `${w.name} ${plain(w.body)} ${(APP_TERMS[w.id] || []).join(" ")}`.toLowerCase().includes(q)));
    $("#shown").textContent = list.length;
    $("#grid").innerHTML = list.map((w, i) => {
      const c = cover(w);
      return `<li style="--d:${Math.min(i, 12) * 40}ms"><a class="pcard ${w.src}" href="${caseHref(w.id)}" data-cursor="Open ↗">
        <div class="pc-img">${c ? `<img src="${c}" alt="" width="720" height="450" loading="lazy">` : `<span class="ph">${esc(w.src === "planned" ? w.id : "Resume")}</span>`}</div>
        <div class="pc-b"><span class="num">${pad2(i + 1)} · ${esc(PILLAR_SHORT[w.pillar])}</span><h2>${esc(w.name)}</h2><p>${esc(plain(w.body))}</p>${tag(w.src)}</div></a></li>`;
    }).join("");
    $("#empty").hidden = list.length > 0;
    $$("#grid img").forEach((im) => im.addEventListener("error", () => { im.style.visibility = "hidden"; }));
    const u = new URLSearchParams(); if (state.p !== "all") u.set("skill", state.p); if (state.s !== "all") u.set("status", state.s); if (state.q) u.set("q", state.q);
    history.replaceState(null, "", location.pathname + (u.toString() ? "?" + u : ""));
  };
  const bind = (id, key) => $(id).addEventListener("click", (e) => { const b = e.target.closest("button"); if (!b) return; state[key] = b.dataset.v; $$("button", $(id)).forEach((x) => x.setAttribute("aria-checked", String(x === b))); draw(); });
  bind("#fP", "p"); bind("#fS", "s");
  $("#fQ").addEventListener("input", (e) => { state.q = e.target.value; draw(); });
  $("#reset").addEventListener("click", () => { Object.assign(state, { p: "all", s: "all", q: "" }); seg("#fP", P, "all"); seg("#fS", S, "all"); $("#fQ").value = ""; draw(); });
  draw();
}

/* ---------- case study ---------- */
function study() {
  const id = new URLSearchParams(location.search).get("id");
  const i = WORK.findIndex((w) => w.id === id);
  if (i < 0) {
    $("#cs").innerHTML = `<section class="sec cs-missing"><p class="lbl">Not found</p><h1 class="cs-h">No project called “${esc(id || "")}”.</h1><p class="dim">It may have been renamed. Every project is listed in the index.</p><p><a class="pill-btn" href="projects.html"><span>All projects</span></a></p></section>`;
    document.title = "Project not found · Madhav Sharma"; return;
  }
  const w = WORK[i], P = pillar[w.pillar];
  document.title = `${w.name} · Madhav Sharma`;
  const terms = APP_TERMS[w.id] || [];
  const exp = (PILLAR_EXPERIENCE[w.pillar] || []).map((n) => EXPERIENCE[n]).filter(Boolean);
  const related = WORK.filter((x) => x.pillar === w.pillar && x.id !== w.id && x.src !== "planned").slice(0, 4);
  const shared = WORK.filter((x) => x.id !== w.id && (APP_TERMS[x.id] || []).some((t) => terms.includes(t)) && !related.includes(x)).slice(0, 3);
  const prev = WORK[(i - 1 + WORK.length) % WORK.length], next = WORK[(i + 1) % WORK.length];
  const c = cover(w);
  const status = w.src === "site"
    ? `<a class="pill-btn big" href="${esc(w.href)}"><span>Open the live app ↗</span></a>`
    : w.src === "resume"
      ? `<p class="dim">A project from my resume. No public demo yet.</p>`
      : `<p class="dim">Planned, not built yet. It turns live here when it ships.</p>`;
  $("#cs").innerHTML = `
    <section class="cs-hero">
      <p class="lbl">( ${esc(P.n)} ) · ${esc(P.name)} ${tag(w.src)}</p>
      <h1 class="cs-h">${esc(w.name)}</h1>
      <div class="cs-meta">
        <div><span class="lbl">Area</span><b>${esc(PILLAR_SHORT[w.pillar])}</b></div>
        <div><span class="lbl">Status</span><b>${esc(SOURCES[w.src])}</b></div>
        <div><span class="lbl">Runs on</span><b>${w.src === "site" ? "Your browser, synthetic data" : "Not specified"}</b></div>
      </div>
      ${c ? `<figure class="cs-cover"><img src="${c}" alt="Screenshot of ${esc(w.name)}" width="720" height="450"></figure>` : ""}
    </section>
    <section class="sec cs-body">
      <div class="cs-grid">
        <div>
          <p class="lbl">( What it does )</p>
          <p class="cs-lead">${rich(w.body)}</p>
          <div class="cs-cta">${status}</div>
        </div>
        <aside class="cs-side">
          ${terms.length ? `<p class="lbl">Ideas inside</p><div class="chips">${terms.map((t) => `<button type="button" class="chip" data-term-open="${esc(t)}">${esc(t)}</button>`).join("")}</div>` : ""}
          <p class="lbl">Skill it shows</p><p><b>${esc(P.name)}.</b> ${esc(P.line)}</p>
          ${exp.length ? `<p class="lbl">Where I used it</p><ul class="plain">${exp.map((e) => `<li><b>${esc(plain(e.role))}</b><br><span>${esc(e.org)}</span></li>`).join("")}</ul>` : ""}
        </aside>
      </div>
      ${related.length || shared.length ? `<p class="lbl" style="margin-top:40px">( Connected projects )</p>
        <ul class="cs-rel">${[...related, ...shared].map((x) => `<li><a href="${caseHref(x.id)}" data-cursor="Open ↗"><span class="num">${esc(PILLAR_SHORT[x.pillar])}${shared.includes(x) ? " · shares an idea" : ""}</span><b>${esc(x.name)}</b><span class="ar" aria-hidden="true">→</span></a></li>`).join("")}</ul>` : ""}
    </section>
    <nav class="cs-nav" aria-label="More projects">
      <a href="${caseHref(prev.id)}"><span class="lbl">← Previous</span><b>${esc(prev.name)}</b></a>
      <a href="${caseHref(next.id)}" class="nx"><span class="lbl">Next →</span><b>${esc(next.name)}</b></a>
    </nav>`;
  $$("#cs img").forEach((im) => im.addEventListener("error", () => { im.closest("figure")?.remove(); }));
}

try {
  chrome();
  if (document.body.dataset.page === "index") index(); else study();
} catch (err) {
  console.error(err);
  const m = $("main"); if (m) m.insertAdjacentHTML("afterbegin", `<p class="sec">Something went wrong loading this page. <a href="./">Back to the portfolio</a>.</p>`);
}
