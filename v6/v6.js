// Portfolio 6.0: floating B.Tech referral edition. No libraries, no network calls.
import { ME, CONTACT, ORBIT, WHY, BTECH, CONTRIB, PICKS, PICK_TEXT, PICK_TAG, WORKED, BEYOND, STACK, REFER, LOGOS, STUDY } from "./data.js";

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const store = { get(k) { try { return localStorage.getItem(k); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch { /* blocked */ } } };
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
const fine = matchMedia("(hover: hover) and (pointer: fine)").matches;

const logo = (name) => {
  const l = LOGOS[name];
  if (!l) return `<span class="mono" aria-hidden="true">${esc(name.replace(/[^A-Za-z0-9+]/g, "").slice(0, 2))}</span>`;
  const lum = parseInt(l.hex.slice(0, 2), 16) * .3 + parseInt(l.hex.slice(2, 4), 16) * .59 + parseInt(l.hex.slice(4, 6), 16) * .11;
  return `<svg viewBox="0 0 24 24" aria-hidden="true" style="--b:${lum < 60 ? "var(--ink)" : "#" + l.hex}"><path d="${l.path}"/></svg>`;
};

/* ---------- theme ---------- */
let theme = store.get("v6-theme") || "light";
const applyTheme = () => { document.documentElement.dataset.theme = theme; $('meta[name="theme-color"]').content = theme === "dark" ? "#06100c" : "#eef6f1"; };
$("#theme").addEventListener("click", () => { theme = theme === "dark" ? "light" : "dark"; store.set("v6-theme", theme); applyTheme(); });

/* ---------- render ---------- */
function render() {
  $("#line").textContent = `${ME.line} · ${ME.place}`;
  $("#intro").textContent = ME.intro;
  $("#roles").innerHTML = ME.roles.map((r) => `<span class="pill">${esc(r)}</span>`).join("");
  $("#orbit").innerHTML = ORBIT.map((o, i) => `<span class="moon m${i}" data-depth="${3 + (i % 3)}">${esc(o)}</span>`).join("");

  $("#whyGrid").innerHTML = WHY.map((w, i) => `
    <article class="fcard t-${w.tone}" data-depth="${1 + (i % 3)}" style="--i:${i}">
      <p class="big">${esc(w.big)}<small>${esc(w.unit)}</small></p>
      <p>${esc(w.text)}</p>
      <p class="proof">✓ ${esc(w.proof)}</p>
    </article>`).join("");

  const [a, b] = BTECH.sgpa;
  const pct = (v) => `${(v / 10) * 100}%`;
  $("#bento").innerHTML = `
    <article class="fcard wide" data-depth="1">
      <p class="lbl">Degree</p><h3>B.Tech, Computer Science and Engineering</h3><p>${esc(BTECH.college)}</p><p class="proof">${esc(BTECH.span)}</p>
    </article>
    <article class="fcard climb" data-depth="2" aria-label="SGPA rose from ${a.v} in ${a.s} to ${b.v} in ${b.s}; CGPA ${BTECH.cgpa}">
      <p class="lbl">The climb</p>
      <div class="bars">
        <div><span class="bar" style="--h:${pct(a.v)}"></span><b>${a.v}</b><small>${esc(a.s)}</small></div>
        <div><span class="bar hi" style="--h:${pct(b.v)}"></span><b>${b.v}</b><small>${esc(b.s)}</small></div>
      </div>
      <p class="proof">SGPA out of 10 · CGPA ${BTECH.cgpa} after six semesters</p>
    </article>
    <article class="fcard" data-depth="3">
      <p class="lbl">Core subjects</p><div class="tags">${BTECH.core.map((c) => `<span class="pill">${esc(c)}</span>`).join("")}</div>
    </article>
    ${BTECH.extra.map((e, i) => `<article class="fcard small" data-depth="${1 + i}"><p class="lbl">Beyond the syllabus</p><h3>${esc(e.t)}</h3><p>${esc(e.d)}</p></article>`).join("")}`;

  $("#contribList").innerHTML = CONTRIB.map((c, i) => `
    <li class="fcard" data-depth="${1 + (i % 2)}" style="--i:${i}">
      <span class="n">${String(i + 1).padStart(2, "0")}</span>
      <div><h3>${esc(c.t)}</h3><p>${esc(c.d)}</p>${c.link ? `<a class="go" href="${esc(c.link)}"${/^https/.test(c.link) ? ' target="_blank" rel="noopener"' : ""}>${esc(c.cta)} →</a>` : ""}</div>
    </li>`).join("");

  $("#jobs").innerHTML = WORKED.map((j, i) => `
    <article class="fcard job" data-depth="${1 + i}">
      <p class="lbl">${esc(j.when)}</p><h3>${esc(j.role)}</h3><p class="org">${esc(j.org)}</p>
      <ul>${j.pts.map((p) => `<li>${esc(p)}</li>`).join("")}</ul>
    </article>`).join("");
  $("#picks").innerHTML = PICKS.map((p, i) => `
    <a class="fcard pick" href="${esc(p.href)}" data-depth="${1 + (i % 3)}" style="--i:${i}">
      <span class="cover"><img src="../v5/covers/${esc(p.id)}.webp" alt="" width="720" height="450" loading="lazy"></span>
      <span class="ptag">${esc(PICK_TAG[p.id])}</span><h3>${esc(p.name)}</h3><p>${esc(PICK_TEXT[p.id])}</p><span class="go">Open the app →</span>
    </a>`).join("");

  const repo = `${ME.github}/madhav-portfolio`;
  $("#studyCloud").innerHTML = STUDY.map((s, i) => `<a class="bubble" data-depth="${1 + (i % 4)}" style="--i:${i}" href="${repo}/commit/${s.hash}" target="_blank" rel="noopener" title="${esc(s.question)}">${esc(s.title)}</a>`).join("");

  $("#logos").innerHTML = STACK.map((s, i) => `<span class="lg" data-depth="${1 + (i % 3)}" style="--i:${i}">${logo(s)}<span>${esc(s)}</span></span>`).join("");
  $("#beyond").innerHTML = BEYOND.map((b, i) => `<article class="fcard small" data-depth="${1 + (i % 2)}"><h3>${esc(b.t)}</h3><p>${esc(b.d)}</p></article>`).join("");

  const url = location.href.split("#")[0];
  $("#referFor").innerHTML = REFER.for.map((r) => `<span class="pill">${esc(r)}</span>`).join("");
  $("#note").value = REFER.note(url);
  $("#gh").href = ME.github;
  $("#li").href = CONTACT.linkedin;
  $("#showMail").addEventListener("click", () => {
    const addr = CONTACT.email.join("@");
    $("#mailOut").innerHTML = `<a class="mail" href="mailto:${esc(addr)}">${esc(addr)}</a>`;
    const b = $("#showMail"); b.textContent = "Copy email";
    b.onclick = async () => { try { await navigator.clipboard.writeText(addr); b.textContent = "Copied"; } catch { b.textContent = "Select and copy"; } };
  }, { once: true });
  $("#copy").addEventListener("click", async () => {
    try { await navigator.clipboard.writeText($("#note").value); $("#copied").textContent = "Copied. Thank you!"; }
    catch { $("#note").select(); $("#copied").textContent = "Select all and copy with Ctrl C."; }
  });
}

/* ---------- motion: float in on scroll, drift with the pointer ---------- */
function motion() {
  const items = $$("[data-f], .fcard, .bubble, .lg, .moon");
  if (reduce || !("IntersectionObserver" in window)) { items.forEach((e) => e.classList.add("in")); return; }
  const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }), { threshold: 0.12, rootMargin: "0px 0px -6% 0px" });
  items.forEach((e) => io.observe(e));
  if (!fine) return;
  let raf = 0, x = 0, y = 0;
  addEventListener("pointermove", (e) => {
    x = e.clientX / innerWidth - 0.5; y = e.clientY / innerHeight - 0.5;
    if (!raf) raf = requestAnimationFrame(() => { document.documentElement.style.setProperty("--mx", x.toFixed(3)); document.documentElement.style.setProperty("--my", y.toFixed(3)); raf = 0; });
  }, { passive: true });
}

try { applyTheme(); render(); motion(); }
catch (err) { console.error(err); document.body.insertAdjacentHTML("beforeend", `<p class="oops">Something went wrong. <a href="../v5/">Open Portfolio 5.0</a>.</p>`); }
