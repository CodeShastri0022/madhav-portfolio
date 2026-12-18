// Portfolio 4.0: renders every section from data.js. No libraries, no network calls.
import { PROFILE, FLOATS, PROOF, PILLARS, WORK, CODEX, EXPERIENCE, STACK, FEATURED, SOURCES } from "./data.js";
import { connections, journey, palette, cursor, rail, clock, caseHref } from "./more.js";
import { LOGOS } from "./logos.js";
import { STUDY, STUDY_BRANCH } from "./study-data.js";

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const KEYS = Object.keys(CODEX);
const findTerm = (t) => KEYS.find((k) => k.toLowerCase() === t.toLowerCase());
const rich = (text) => esc(text).replace(/\[\[([^\]]+)\]\]/g, (_, t) => {
  const k = findTerm(t);
  return k ? `<button class="term" type="button" data-term="${esc(k)}">${t}</button>` : t;
});
const plain = (t) => String(t || "").replace(/\[\[([^\]]+)\]\]/g, "$1");
const tag = (src) => `<span class="tag ${src}">${esc(SOURCES[src])}</span>`;
const pad2 = (n) => String(n).padStart(2, "0");
const pillar = Object.fromEntries(PILLARS.map((p) => [p.id, p]));
const store = { get(k) { try { return localStorage.getItem(k); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch { /* blocked */ } } };

/* ---------- preferences: motion and theme ---------- */
const reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
let motion = store.get("v4-motion") ? store.get("v4-motion") === "on" : !reduce;
function applyMotion() {
  document.body.classList.toggle("still", !motion);
  $("#motion").setAttribute("aria-pressed", String(motion));
  $("#motion").textContent = motion ? "Motion" : "Still";
}
let theme = store.get("v4-theme") || "dark"; // dark is the signature look; light is one tap away
function applyTheme() {
  document.documentElement.dataset.theme = theme;
  $('meta[name="theme-color"]').content = theme === "light" ? "#f1f1ec" : "#030706";
}

/* ---------- loader: short, once per visit, skipped when still ---------- */
function loader() {
  const el = $("#loader");
  let seen = false; try { seen = sessionStorage.getItem("v4-seen") === "1"; sessionStorage.setItem("v4-seen", "1"); } catch { /* ignore */ }
  const finish = () => { el.classList.add("done"); document.body.classList.remove("pre-in"); setTimeout(() => el.remove(), 900); };
  if (!motion || seen) { el.remove(); return; }
  document.body.classList.add("pre-in");
  const t0 = performance.now(), D = 1100;
  const step = (t) => {
    const k = Math.min(1, (t - t0) / D);
    $("#ldPct").textContent = Math.round(k * 100) + "%";
    if (k < 1) requestAnimationFrame(step); else finish();
  };
  requestAnimationFrame(step);
}

/* ---------- headings: split into letters that rise in when seen ---------- */
function splitText(el) {
  let i = 0;
  el.innerHTML = el.textContent.split(" ").map((w) =>
    `<span class="w">${[...w].map((c) => `<span class="ch" style="--i:${i++}">${esc(c)}</span>`).join("")}</span>`).join(" ");
}
function headings() {
  $$("h2.split").forEach((h) => { h.setAttribute("aria-label", h.textContent); splitText(h); $$(".w", h).forEach((w) => w.setAttribute("aria-hidden", "true")); });
  const wm = $(".wm"); let i = 0;
  wm.innerHTML = [...wm.textContent].map((c) => `<span class="ch" style="--i:${i++}">${c}</span>`).join("");
  if (!motion || !("IntersectionObserver" in window)) return;
  const io = new IntersectionObserver((es) => es.forEach((e) => {
    if (e.isIntersecting) { e.target.classList.remove("pending"); io.unobserve(e.target); }
  }), { rootMargin: "0px 0px -12% 0px" });
  $$("h2.split").forEach((h) => { h.classList.add("pending"); io.observe(h); });
}

/* ---------- hero ---------- */
function hero() {
  $("#introText").innerHTML = rich(PROFILE.summary);
  $("#badges").innerHTML = FLOATS.map((f, i) => `<li class="badge b${i + 1}"><span>${esc(f.k)}</span><b>${esc(f.v)}</b></li>`).join("");
  const words = ["Security Analyst", "VAPT", "Software Engineer", "NCC Cadet", "Photographer", "Network Analysis", "Python", "Team Lead"];
  const run = words.map((w) => `<span>${esc(w)}</span>`).join("");
  $("#mq").innerHTML = run + run;
  // gentle parallax on the photo; off when still
  const img = $("#cutImg");
  let ticking = false;
  addEventListener("scroll", () => {
    if (!motion || ticking) return; ticking = true;
    requestAnimationFrame(() => { const y = Math.min(scrollY, 900); img.style.transform = `translateY(${(y * 0.08).toFixed(1)}px)`; ticking = false; });
  }, { passive: true });
}

/* ---------- skills ---------- */
const SKILL_IDS = ["offense", "defense", "software", "cloud-data"];
function skills() {
  $("#skillList").innerHTML = SKILL_IDS.map((id, i) => {
    const p = pillar[id];
    const apps = p.apps.map((k) => WORK.find((w) => w.id === k)).filter(Boolean);
    return `<li class="skill" data-open="${i === 0}">
      <button type="button" aria-expanded="${i === 0}" aria-controls="sk-${id}"><span class="n">( ${pad2(i + 1)} )</span><h3>${esc(p.name)}</h3><span class="pm" aria-hidden="true">+</span></button>
      <div class="body" id="sk-${id}"><div>
        <p class="lead">${esc(p.line)}</p>
        <ol>${p.points.map((x, j) => `<li><i>${pad2(j + 1)}</i><span>${rich(x)}</span></li>`).join("")}</ol>
        <div class="chips">${apps.map((w) => `<a class="chip" href="${caseHref(w.id)}">${esc(w.name)} →</a>`).join("")}${tag(p.src)}</div>
      </div></div></li>`;
  }).join("");
  $$(".skill > button").forEach((b) => b.addEventListener("click", () => {
    const li = b.parentElement, open = li.dataset.open !== "true";
    li.dataset.open = String(open); b.setAttribute("aria-expanded", String(open));
  }));
}

/* ---------- experience and proof ---------- */
function experience() {
  $("#expList").innerHTML = EXPERIENCE.map((e) => `<li><time>${esc(e.when)}</time><h3>${rich(e.role)}</h3><p class="org">${esc(e.org)}</p><p class="d">${rich(e.body)}</p></li>`).join("");
  $("#proof").innerHTML = PROOF.map((p) => `<li><b>${esc(p.value)}</b><span>${esc(p.label)}</span>${tag(p.src)}</li>`).join("");
}

/* ---------- projects ---------- */
const cover = (id) => `covers/${id}.webp`;
function projects() {
  const live = WORK.filter((w) => w.src === "site");
  const feat = FEATURED.map((k) => live.find((w) => w.id === k)).filter(Boolean);
  $("#featList").innerHTML = feat.map((w, i) => `
    <a class="fcard" href="${caseHref(w.id)}" style="--i:${i}" data-cursor="Case study ↗">
      <img src="${cover(w.id)}" alt="Screenshot of ${esc(w.name)}" width="720" height="450" loading="lazy">
      <div class="fb"><span class="num">( ${pad2(i + 1)} ) · ${esc(pillar[w.pillar].name)}</span><h3>${esc(w.name)}</h3><p>${esc(plain(w.body))}</p>
        <p>${tag("site")}</p><span class="go">Read the case study →</span></div>
    </a>`).join("");
  const rest = live.filter((w) => !FEATURED.includes(w.id));
  $("#appList").innerHTML = rest.map((w, i) => `<li><a href="${caseHref(w.id)}" data-cursor="View ↗"><i>${pad2(i + 1)}</i>
      <img src="${cover(w.id)}" alt="" width="120" height="75" loading="lazy">
      <span><b>${esc(w.name)}</b><small>${esc(plain(w.body))}</small></span><span class="ar" aria-hidden="true">↗</span></a></li>`).join("");
  const resume = WORK.filter((w) => w.src === "resume"), planned = WORK.filter((w) => w.src === "planned");
  $("#resumeList").innerHTML = resume.map((w) => `<li><a href="${caseHref(w.id)}"><b>${esc(w.name)}</b></a><span>${rich(w.body)}</span></li>`).join("");
  $("#plannedList").innerHTML = planned.map((w) => `<li><b>${esc(w.id)} · ${esc(w.name)}</b><span>${esc(w.body)}</span></li>`).join("");
  $("#moreResume .cnt").textContent = resume.length;
  $("#projCount").textContent = WORK.length;
  $("#morePlanned .cnt").textContent = planned.length;
  $$("#work img, #apps img").forEach((im) => im.addEventListener("error", () => { im.style.visibility = "hidden"; }));
}

/* ---------- codex ---------- */
let level = "pro";
function codex() {
  const draw = () => {
    const q = $("#codexQ").value.trim().toLowerCase();
    const keys = KEYS.filter((k) => !q || `${k} ${CODEX[k].kid} ${CODEX[k].pro}`.toLowerCase().includes(q)).sort((a, b) => a.localeCompare(b, "en", { sensitivity: "base" }));
    $("#codexList").innerHTML = keys.map((k) => `<div><dt>${esc(k)}</dt><dd>${esc(CODEX[k][level])}</dd></div>`).join("");
    $("#codexEmpty").hidden = keys.length > 0;
  };
  $(".seg").addEventListener("click", (e) => {
    const b = e.target.closest("button"); if (!b) return;
    level = b.dataset.level; $$(".seg button").forEach((x) => x.setAttribute("aria-checked", String(x === b))); draw();
  });
  $("#codexQ").addEventListener("input", draw);
  $("#codexReset").addEventListener("click", () => { $("#codexQ").value = ""; draw(); });
  draw();
}

/* ---------- stack and about ---------- */
function stackAbout() {
  const mark = (x) => {
    const l = LOGOS[x];
    if (!l) return `<span class="mono" aria-hidden="true">${esc(x.replace(/[^A-Za-z0-9+]/g, "").slice(0, 2))}</span>`;
    const lum = parseInt(l.hex.slice(0, 2), 16) * .3 + parseInt(l.hex.slice(2, 4), 16) * .59 + parseInt(l.hex.slice(4, 6), 16) * .11;
    return l ? `<svg viewBox="0 0 24 24" aria-hidden="true" style="--b:${lum < 60 ? "var(--ink)" : "#" + l.hex}"><path d="${l.path}"/></svg>` : `<span class="mono" aria-hidden="true">${esc(x.replace(/[^A-Za-z0-9+]/g, "").slice(0, 2))}</span>`;
  };
  $("#stackList").innerHTML = STACK.map((g) => `<div><h3>${esc(g.group)}</h3><ul>${g.items.map((x) => `<li>${mark(x)}<span>${esc(x)}</span></li>`).join("")}</ul></div>`).join("");
  const withLogo = STACK.flatMap((g) => g.items).filter((x) => LOGOS[x]);
  const row = withLogo.map((x) => `<span class="mq-item">${mark(x)}${esc(x)}</span>`).join("");
  $("#logoTrack").innerHTML = row + row; // drawn twice so the loop is seamless
  $("#aboutText").innerHTML = rich(PROFILE.summary);
  const lead = pillar.lead, cre = pillar.creative;
  $("#facts").innerHTML = [...lead.points, ...cre.points].map((x) => `<li>${rich(x)}</li>`).join("") + `<li>${esc(PROFILE.degree)}. CGPA 7.81. ${tag("resume")}</li>`;
  ["#gh", "#ghMenu", "#ghFoot"].forEach((s) => ($(s).href = PROFILE.github));
}

/* ---------- study log: the study branch, drawn like git log --graph ---------- */
const APP_NAMES = Object.fromEntries(WORK.filter((w) => w.src === "site").map((w) => [w.id, w]));
function study() {
  const repo = PROFILE.github.replace(/\/$/, "") + "/madhav-portfolio";
  $("#studyBranch").href = `${repo}/commits/${STUDY_BRANCH}`;
  if (!STUDY.length) { $("#studyEmpty").hidden = false; return; }
  const d = (iso) => new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
  $("#studyLog").innerHTML = [...STUDY].reverse().map((s, i) => {
    const app = APP_NAMES[s.app];
    return `<li class="gc">
      <button class="gc-hd" type="button" aria-expanded="${i === 0}" aria-controls="gc-${s.hash.slice(0, 7)}">
        <span class="dot" aria-hidden="true"></span>
        <code class="sha">${s.hash.slice(0, 7)}</code>
        <span class="gc-t">${esc(s.title)}</span>
        <span class="gc-m">${esc(s.app || "")} · ${d(s.date)}</span>
      </button>
      <div class="gc-body" id="gc-${s.hash.slice(0, 7)}" ${i === 0 ? "" : "hidden"}>
        <p class="gc-q">${esc(s.question)}</p>
        <ul>${s.ideas.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>
        <p class="gc-r"><b>Read</b> ${s.reads.map(esc).join(" · ")}</p>
        <p class="gc-l">${app ? `<a href="${esc(caseHref(app.id))}">Applied in ${esc(app.name)} →</a>` : ""}<a href="${repo}/commit/${s.hash}" target="_blank" rel="noopener">Commit ${s.hash.slice(0, 7)} ↗</a></p>
      </div>
    </li>`;
  }).join("");
  $("#studyLog").addEventListener("click", (e) => {
    const b = e.target.closest(".gc-hd"); if (!b) return;
    const open = b.getAttribute("aria-expanded") !== "true";
    b.setAttribute("aria-expanded", String(open));
    document.getElementById(b.getAttribute("aria-controls")).hidden = !open;
  });
}

/* ---------- term sheet ---------- */
let lastFocus = null;
function openTerm(k) {
  const c = CODEX[k]; if (!c) return;
  lastFocus = document.activeElement;
  $("#sheetT").textContent = k; $("#sheetKid").textContent = c.kid; $("#sheetPro").textContent = c.pro;
  $("#sheet").hidden = false; document.documentElement.style.overflow = "hidden"; $("#sheet .x").focus();
}
function closeSheet() { if ($("#sheet").hidden) return; $("#sheet").hidden = true; document.documentElement.style.overflow = ""; lastFocus?.focus?.(); }
document.addEventListener("click", (e) => {
  const t = e.target.closest(".term"); if (t) { e.preventDefault(); openTerm(t.dataset.term); return; }
  if (e.target.closest("[data-close]")) closeSheet();
});

/* ---------- header: solid after the hero, hides on scroll down, menu on phones ---------- */
function header() {
  const top = $("#top"), menu = $("#menu"), btn = $("#menuBtn");
  let lastY = 0;
  addEventListener("scroll", () => {
    const y = scrollY;
    top.classList.toggle("solid", y > 40);
    top.classList.toggle("hide", y > lastY && y > 400 && menu.hidden);
    lastY = y;
  }, { passive: true });
  const setMenu = (open) => {
    menu.hidden = !open; btn.setAttribute("aria-expanded", String(open)); btn.textContent = open ? "Close" : "Menu";
    document.documentElement.style.overflow = open ? "hidden" : "";
    if (open) $("a", menu).focus();
  };
  btn.addEventListener("click", () => setMenu(menu.hidden));
  menu.addEventListener("click", (e) => { if (e.target.closest("a, [data-pal]")) setMenu(false); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") { closeSheet(); if (!menu.hidden) { setMenu(false); btn.focus(); } } });
  if ("IntersectionObserver" in window) {
    const links = $$(".nav a");
    const io = new IntersectionObserver((es) => es.forEach((en) => {
      if (en.isIntersecting) links.forEach((a) => a.classList.toggle("on", a.getAttribute("href") === "#" + en.target.id));
    }), { rootMargin: "-45% 0px -50% 0px" });
    $$("main > section[id]").forEach((s) => io.observe(s));
  }
}

/* ---------- boot ---------- */
try {
  applyTheme(); applyMotion();
  headings(); loader(); hero(); skills(); experience(); journey(rich); projects(); codex(); study(); stackAbout(); header();
  connections(openTerm); palette(openTerm); cursor(); rail(); clock();
  $("#motion").addEventListener("click", () => { motion = !motion; store.set("v4-motion", motion ? "on" : "off"); applyMotion(); if (!motion) $$(".split.pending").forEach((h) => h.classList.remove("pending")); });
  $("#theme").addEventListener("click", () => { theme = theme === "light" ? "dark" : "light"; store.set("v4-theme", theme); applyTheme(); });
} catch (err) {
  console.error(err);
  $("#loader")?.remove();
  document.body.classList.remove("pre-in");
  $$(".split.pending").forEach((h) => h.classList.remove("pending"));
}
