// Portfolio 5.0 features on the home page: connections map, journey, command palette,
// cursor, project rail and the Delhi clock. Everything is built from data.js.
import { PILLARS, WORK, CODEX, EXPERIENCE, TIMELINE, APP_TERMS, PILLAR_EXPERIENCE, PILLAR_SHORT } from "./data.js";

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const plain = (t) => String(t || "").replace(/\[\[([^\]]+)\]\]/g, "$1");
const pillar = Object.fromEntries(PILLARS.map((p) => [p.id, p]));
export const caseHref = (id) => `work.html?id=${encodeURIComponent(id)}`;

/* ---------- 1. How it connects: skills -> projects -> ideas ---------- */
const SK = ["offense", "defense", "software", "cloud-data"];
export function connections(openTerm) {
  const box = $("#graph");
  const work = WORK.filter((w) => w.src !== "planned");
  const terms = [...new Set(work.flatMap((w) => APP_TERMS[w.id] || []))].sort((a, b) => a.localeCompare(b));
  const node = (kind, id, label, extra = "") => `<button type="button" class="gn ${kind}" data-kind="${kind}" data-id="${esc(id)}" ${extra}>${esc(label)}</button>`;
  box.innerHTML = `
    <svg class="glines" aria-hidden="true"></svg>
    <div class="gcol" aria-label="Skills"><p class="lbl">Skills</p>${SK.map((id) => node("sk", id, PILLAR_SHORT[id], `style="--h:${pillar[id].hue}"`)).join("")}</div>
    <div class="gcol" aria-label="Projects"><p class="lbl">Projects</p>${work.map((w) => node("pr", w.id, w.name, w.src === "resume" ? 'data-resume="1"' : "")).join("")}</div>
    <div class="gcol ideas" aria-label="Ideas"><p class="lbl">Ideas</p>${terms.map((t) => node("id", t, t)).join("")}</div>`;
  // edges
  const edges = [];
  work.forEach((w) => { edges.push(["sk:" + w.pillar, "pr:" + w.id]); (APP_TERMS[w.id] || []).forEach((t) => edges.push(["pr:" + w.id, "id:" + t])); });
  const keyOf = (b) => b.dataset.kind + ":" + b.dataset.id;
  const btn = Object.fromEntries($$(".gn", box).map((b) => [keyOf(b), b]));
  const svg = $(".glines", box);
  let active = null;

  const linked = (k) => {
    if (!k) return new Set();
    const s = new Set([k]);
    const [kind] = k.split(":");
    // walk one step each way, plus skill -> idea through projects
    edges.forEach(([a, b]) => { if (a === k) s.add(b); if (b === k) s.add(a); });
    if (kind === "sk") edges.forEach(([a, b]) => { if (s.has(a) && a.startsWith("pr:")) s.add(b); });
    if (kind === "id") edges.forEach(([a, b]) => { if (s.has(b) && b.startsWith("pr:")) s.add(a); });
    return s;
  };
  const draw = () => {
    const r0 = box.getBoundingClientRect();
    svg.setAttribute("viewBox", `0 0 ${r0.width} ${r0.height}`);
    svg.setAttribute("width", r0.width); svg.setAttribute("height", r0.height);
    const on = linked(active);
    svg.innerHTML = edges.map(([a, b]) => {
      const A = btn[a], B = btn[b]; if (!A || !B || !A.offsetParent || !B.offsetParent) return "";
      const ra = A.getBoundingClientRect(), rb = B.getBoundingClientRect();
      const x1 = ra.right - r0.left, y1 = ra.top + ra.height / 2 - r0.top, x2 = rb.left - r0.left, y2 = rb.top + rb.height / 2 - r0.top;
      const mx = (x1 + x2) / 2, hot = active && on.has(a) && on.has(b);
      return `<path class="${hot ? "hot" : ""}" d="M${x1.toFixed(1)},${y1.toFixed(1)} C${mx.toFixed(1)},${y1.toFixed(1)} ${mx.toFixed(1)},${y2.toFixed(1)} ${x2.toFixed(1)},${y2.toFixed(1)}"/>`;
    }).join("");
  };
  const panel = (k) => {
    const p = $("#gpanel");
    if (!k) { p.innerHTML = `<p class="dim">Tap any skill, project or idea to light up what it connects to.</p>`; return; }
    const [kind, id] = [k.slice(0, 2), k.slice(3)];
    const on = linked(k);
    const list = (pre) => [...on].filter((x) => x.startsWith(pre) && x !== k).map((x) => x.slice(3));
    if (kind === "sk") {
      const P = pillar[id];
      const exp = (PILLAR_EXPERIENCE[id] || []).map((i) => EXPERIENCE[i]).filter(Boolean);
      p.innerHTML = `<p class="lbl">Skill</p><h3>${esc(P.name)}</h3><p>${esc(P.line)}</p>
        ${exp.length ? `<p class="lbl">Backed by</p><ul class="plain">${exp.map((e) => `<li><b>${esc(plain(e.role))}</b> · ${esc(e.org)}</li>`).join("")}</ul>` : ""}
        <p class="lbl">Projects</p><div class="chips">${list("pr").map((w) => `<a class="chip" href="${caseHref(w)}">${esc(WORK.find((x) => x.id === w).name)}</a>`).join("")}</div>`;
    } else if (kind === "pr") {
      const w = WORK.find((x) => x.id === id);
      p.innerHTML = `<p class="lbl">Project · ${esc(PILLAR_SHORT[w.pillar])}</p><h3>${esc(w.name)}</h3><p>${esc(plain(w.body))}</p>
        <div class="chips">${list("id").map((t) => `<button type="button" class="chip" data-term-open="${esc(t)}">${esc(t)}</button>`).join("")}</div>
        <p><a class="pill-btn" href="${caseHref(id)}"><span>Read the case study</span></a></p>`;
    } else {
      p.innerHTML = `<p class="lbl">Idea</p><h3>${esc(id)}</h3><p>${esc(CODEX[id]?.kid || "")}</p>
        <p class="lbl">Used in</p><div class="chips">${list("pr").map((w) => `<a class="chip" href="${caseHref(w)}">${esc(WORK.find((x) => x.id === w).name)}</a>`).join("")}</div>
        <p><button type="button" class="linkish" data-term-open="${esc(id)}">Engineer's definition →</button></p>`;
    }
  };
  const select = (k) => {
    active = active === k ? null : k;
    const on = linked(active);
    box.classList.toggle("focus", !!active);
    $$(".gn", box).forEach((b) => { const kk = keyOf(b); b.classList.toggle("on", on.has(kk)); b.setAttribute("aria-pressed", String(kk === active)); });
    panel(active); draw();
  };
  box.addEventListener("click", (e) => {
    const b = e.target.closest(".gn"); if (!b) return;
    select(keyOf(b));
    // on phones the panel sits under the map: bring it into view so the tap visibly does something
    if (active && innerWidth < 1000) $("#gpanel").scrollIntoView({ behavior: document.body.classList.contains("still") ? "auto" : "smooth", block: "nearest" });
  });
  $("#gpanel").addEventListener("click", (e) => { const t = e.target.closest("[data-term-open]"); if (t) openTerm(t.dataset.termOpen); });
  panel(null);
  if ("ResizeObserver" in window) new ResizeObserver(() => requestAnimationFrame(draw)).observe(box); else addEventListener("resize", draw);
  draw();
  // start with something lit so the idea is obvious
  select("sk:defense");
}

/* ---------- 2. Journey: the resume timeline, filterable by track ---------- */
const TRACKS = [["all", "Everything"], ["offense", "Offense"], ["software", "Systems"], ["cloud-data", "Cloud & data"], ["lead", "Leadership"], ["creative", "Creative"]];
export function journey(rich) {
  const bar = $("#jbar"), list = $("#jlist");
  bar.innerHTML = TRACKS.map(([id, l], i) => `<button type="button" role="radio" aria-checked="${i === 0}" data-t="${id}">${l}</button>`).join("");
  const draw = (t) => {
    const items = TIMELINE.filter((x) => t === "all" || x.track === t);
    list.innerHTML = items.map((x) => `<li class="${x.future ? "future" : ""}" style="--h:${pillar[x.track]?.hue || "var(--acc)"}"><time>${esc(x.when)}</time><div><h3>${esc(x.title)}</h3><p>${rich(x.body)}</p></div></li>`).join("");
  };
  bar.addEventListener("click", (e) => {
    const b = e.target.closest("button"); if (!b) return;
    $$("button", bar).forEach((x) => x.setAttribute("aria-checked", String(x === b))); draw(b.dataset.t);
  });
  draw("all");
}

/* ---------- 3. Command palette: Ctrl/Cmd+K or the search button ---------- */
export function palette(openTerm) {
  const dlg = $("#pal"), q = $("#palQ"), out = $("#palList");
  const SECTIONS = [["Skills", "#skills"], ["Experience", "#experience"], ["Journey", "#journey"], ["Projects", "#work"], ["How it connects", "#connects"], ["Codex", "#codex"], ["Stack", "#stack"], ["About", "#about"], ["Contact", "#contact"]];
  const items = [
    ...SECTIONS.map(([n, h]) => ({ g: "Go to", n, h })),
    { g: "Go to", n: "All projects", h: "projects.html" },
    { g: "Go to", n: "MadhavOS (desktop mode)", s: "Windows, a terminal and a firewall game", h: "os.html" },
    ...WORK.filter((w) => w.src !== "planned").map((w) => ({ g: "Projects", n: w.name, s: plain(w.body), h: caseHref(w.id) })),
    ...WORK.filter((w) => w.src === "site").map((w) => ({ g: "Open app", n: w.name, h: w.href })),
    ...Object.keys(CODEX).map((k) => ({ g: "Codex", n: k, s: CODEX[k].kid, term: k })),
    ...WORK.filter((w) => w.src === "planned").map((w) => ({ g: "Planned", n: w.name, s: w.body, h: caseHref(w.id) })),
  ];
  let shown = [], idx = 0, last = null;
  const score = (it, s) => { const n = it.n.toLowerCase(); if (n.startsWith(s)) return 3; if (n.includes(s)) return 2; return (it.s || "").toLowerCase().includes(s) ? 1 : 0; };
  const render = () => {
    const s = q.value.trim().toLowerCase();
    shown = s ? items.map((it) => [score(it, s), it]).filter(([v]) => v).sort((a, b) => b[0] - a[0]).map(([, it]) => it).slice(0, 40) : items.filter((it) => it.g === "Go to");
    idx = 0;
    let g = "";
    out.innerHTML = shown.length ? shown.map((it, i) => {
      const head = it.g !== g ? `<li class="pg" role="presentation">${esc((g = it.g))}</li>` : "";
      return `${head}<li role="option" id="po${i}" aria-selected="${i === 0}" data-i="${i}"><b>${esc(it.n)}</b>${it.s ? `<small>${esc(it.s)}</small>` : ""}</li>`;
    }).join("") : `<li class="pg" role="presentation">Nothing matches “${esc(q.value)}”. Try “TLS”, “IAM” or “STPI”.</li>`;
    q.setAttribute("aria-activedescendant", shown.length ? "po0" : "");
  };
  const move = (d) => {
    if (!shown.length) return;
    idx = (idx + d + shown.length) % shown.length;
    $$("[role=option]", out).forEach((li) => li.setAttribute("aria-selected", String(+li.dataset.i === idx)));
    const cur = $(`#po${idx}`); cur?.scrollIntoView({ block: "nearest" }); q.setAttribute("aria-activedescendant", `po${idx}`);
  };
  const go = (it) => {
    if (!it) return; close();
    if (it.term) { openTerm(it.term); return; }
    if (it.h.startsWith("#")) { document.querySelector(it.h)?.scrollIntoView({ behavior: document.body.classList.contains("still") ? "auto" : "smooth" }); history.replaceState(null, "", it.h); }
    else location.href = it.h;
  };
  const open = () => { last = document.activeElement; dlg.hidden = false; document.documentElement.style.overflow = "hidden"; q.value = ""; render(); q.focus(); };
  const close = () => { if (dlg.hidden) return; dlg.hidden = true; document.documentElement.style.overflow = ""; last?.focus?.(); };
  $$("[data-pal]").forEach((b) => b.addEventListener("click", open));
  dlg.addEventListener("click", (e) => { if (e.target.closest("[data-pal-close]")) close(); const li = e.target.closest("[role=option]"); if (li) go(shown[+li.dataset.i]); });
  q.addEventListener("input", render);
  q.addEventListener("keydown", (e) => {
    if (e.key === "ArrowDown") { e.preventDefault(); move(1); }
    else if (e.key === "ArrowUp") { e.preventDefault(); move(-1); }
    else if (e.key === "Enter") { e.preventDefault(); go(shown[idx]); }
  });
  document.addEventListener("keydown", (e) => {
    if ((e.key === "k" || e.key === "K") && (e.metaKey || e.ctrlKey)) { e.preventDefault(); dlg.hidden ? open() : close(); }
    else if (e.key === "/" && dlg.hidden && !/input|textarea/i.test(document.activeElement?.tagName || "")) { e.preventDefault(); open(); }
    else if (e.key === "Escape") close();
  });
}

/* ---------- 4. A "View" cursor over projects (mouse only, motion on) ---------- */
export function cursor() {
  if (!matchMedia("(hover: hover) and (pointer: fine)").matches) return;
  const c = document.createElement("div"); c.className = "cur"; c.setAttribute("aria-hidden", "true"); c.innerHTML = "<span>View ↗</span>";
  document.body.append(c); document.body.classList.add("has-cur");
  let x = 0, y = 0, tx = 0, ty = 0, raf = 0;
  const loop = () => { x += (tx - x) * 0.2; y += (ty - y) * 0.2; c.style.transform = `translate(${x}px, ${y}px)`; raf = Math.abs(tx - x) + Math.abs(ty - y) > 0.3 ? requestAnimationFrame(loop) : 0; };
  addEventListener("pointermove", (e) => {
    tx = e.clientX; ty = e.clientY;
    const t = e.target.closest?.("[data-cursor]");
    const on = !!t && !document.body.classList.contains("still");
    c.classList.toggle("on", on);
    if (on) c.querySelector("span").textContent = t.dataset.cursor;
    if (!raf) raf = requestAnimationFrame(loop);
  }, { passive: true });
  document.addEventListener("pointerleave", () => c.classList.remove("on"));
}

/* ---------- 5. Numbered rail beside the featured projects ---------- */
export function rail() {
  const cards = $$(".fcard"), r = $("#rail");
  if (!cards.length || !r) return;
  r.innerHTML = cards.map((_, i) => `<li>${String(i + 1).padStart(2, "0")}</li>`).join("");
  const lis = $$("li", r);
  if (!("IntersectionObserver" in window)) return;
  const sec = $("#work");
  new IntersectionObserver(([e]) => r.classList.toggle("show", e.isIntersecting), { rootMargin: "-30% 0px -30% 0px" }).observe(sec);
  const io = new IntersectionObserver((es) => es.forEach((e) => {
    if (e.isIntersecting) lis.forEach((li, i) => li.classList.toggle("on", i === cards.indexOf(e.target)));
  }), { rootMargin: "-45% 0px -45% 0px" });
  cards.forEach((c) => io.observe(c));
}

/* ---------- 6. Delhi clock in the footer ---------- */
export function clock() {
  const el = $("#clock"); if (!el) return;
  const fmt = new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", hour: "2-digit", minute: "2-digit", hour12: true });
  const tick = () => { el.textContent = fmt.format(new Date()).toUpperCase() + " IST"; };
  tick(); setInterval(tick, 20000);
}
