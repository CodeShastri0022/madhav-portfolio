/* Takoyama dashboard: language choice for the director.
   Only the director role (ceo) gets the switch; every other role sees the dashboard as before. This is a display choice, not a permission.
   Screens are still built in English. After each redraw, known English phrases in the page are replaced from lang/<id>.js.
   Anything not in the list stays as it was: names, notes, codes, amounts and variety names are never sent anywhere or machine-translated.
   What is typed, saved, exported or printed for customers does not change. The choice is remembered in this browser only. */
(() => {
  const A = window.ADM, base = document.currentScript.src;
  const LANGS = [["en", "English"], ["hi", "हिन्दी"], ["pa", "ਪੰਜਾਬੀ"], ["mr", "मराठी"], ["gu", "ગુજરાતી"], ["bn", "বাংলা"], ["ta", "தமிழ்"], ["te", "తెలుగు"], ["kn", "ಕನ್ನಡ"], ["ml", "മലയാളം"], ["or", "ଓଡ଼ିଆ"], ["as", "অসমীয়া"], ["ur", "اردو"]];
  const FULL = ["en", "hi"];
  // Decisions that cannot be taken back keep the English word next to the translation, so a wording mistake cannot mislead.
  const BOTH = new Set(["Approve", "Reject", "Ask changes", "Approve budget", "Approve and put on website", "Send to gateway", "Matches bank statement", "Not received", "Recall (permanent)", "Pause now", "Switch back on"]);
  const dicts = {}, key = () => "tps_admin_lang_" + (A.S.me?.id || "");
  let lang = "en", shownFor = null;

  const director = () => A.S.me?.role === "ceo" && !A.S.demo && !!document.querySelector(".app");
  const norm = s => s.replace(/\s+/g, " ").trim();
  window.DASH_LANG = { add(id, words) {
    const exact = new Map(), rules = [];
    for (const [en, tr] of Object.entries(words)) {
      if (!/\{n?\}/.test(en)) { exact.set(en, tr); continue; }
      const re = en.split(/(\{n?\})/).map(p => p === "{n}" ? "([\\d.,]+)" : p === "{}" ? "(.+?)" : p.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("");
      rules.push([new RegExp("^" + re + "$"), tr]);
    }
    dicts[id] = { exact, rules };
  } };

  function say(text) {
    const d = dicts[lang], t = norm(text);
    if (!d || !/[A-Za-z]/.test(t)) return null;
    const one = d.exact.get(t);
    if (one != null) return BOTH.has(t) ? `${one} (${t})` : one;
    for (const [re, tr] of d.rules) {
      const m = t.match(re);
      if (m) { let i = 0; return tr.replace(/\{(\d?)\}/g, (_, n) => { const v = m[n || ++i]; return d.exact.get(v) ?? v; }); }
    }
    // Lists made of known words, such as "Owner / Super admin, Director / Management" or "Quotation · 120".
    for (const sep of [" · ", ", "]) if (t.includes(sep)) {
      const parts = t.split(sep), out = parts.map(p => d.exact.get(p) ?? (sep === " · " && p.includes(", ") ? say(p) : null));
      if (sep === " · " ? out.some(x => x != null) : out.every(x => x != null)) return parts.map((p, i) => out[i] ?? p).join(sep);
    }
    return null;
  }
  const keepSpace = (raw, tr) => raw.match(/^\s*/)[0] + tr + raw.match(/\s*$/)[0];

  function translate(root) {
    const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let n = walk.nextNode(); n; n = walk.nextNode()) {
      const p = n.parentElement;
      if (!p || p.closest("script,style,textarea,code,[data-nolang]")) continue;
      const tr = say(n.data);
      if (tr == null) continue;
      // An option without a value sends its text to the server, so pin the English value first.
      if (p.tagName === "OPTION" && !p.hasAttribute("value")) p.setAttribute("value", norm(n.data));
      n.data = keepSpace(n.data, tr);
    }
    const attrs = root.querySelectorAll("[placeholder],[title],[aria-label]");
    for (const e of attrs) for (const a of ["placeholder", "title", "aria-label"]) { const v = e.getAttribute(a), tr = v && say(v); if (tr != null && tr !== v) e.setAttribute(a, tr); }
  }

  function addSwitch() {
    const top = document.querySelector("main .top");
    if (!top || document.getElementById("dash_lang")) return;
    const box = document.createElement("label");
    box.dataset.nolang = ""; box.style.cssText = "display:flex;align-items:center;gap:8px;margin-left:auto;font-size:.875rem;font-weight:600;white-space:nowrap";
    box.innerHTML = `भाषा / Language <select id="dash_lang" style="width:auto">${LANGS.map(([id, name]) => `<option value="${id}" ${id === lang ? "selected" : ""}>${name}${FULL.includes(id) ? "" : " (menu)"}</option>`).join("")}</select>`;
    top.insertBefore(box, top.children[1] || null);
    box.firstElementChild.onchange = e => choose(e.target.value);
  }

  const load = id => dicts[id] || id === "en" ? Promise.resolve() : new Promise((ok, no) => {
    const s = document.createElement("script");
    s.src = new URL(`lang/${id}.js` + new URL(base).search, base); s.onload = ok; s.onerror = no; document.head.appendChild(s);
  });
  async function choose(id, saved) {
    if (!LANGS.some(l => l[0] === id)) id = "en";
    try { await load(id); } catch { id = "en"; if (!saved) alert("This language could not be loaded. Check the internet connection and try again."); }
    lang = id; if (!saved) try { localStorage.setItem(key(), id); } catch { /* private window: the choice lasts until the page closes */ }
    A.draw();
  }

  function apply() {
    const on = director(), html = document.documentElement, use = on ? lang : "en";
    if (html.lang !== use) html.lang = use; // Urdu keeps the left-to-right page: most of it is English, codes and amounts
    if (!on) return;
    if (shownFor !== A.S.me.id) {
      shownFor = A.S.me.id; lang = "en";
      let was = null; try { was = localStorage.getItem(key()); } catch { /* storage blocked */ }
      if (was && was !== "en") choose(was, true);
    }
    addSwitch();
    if (lang !== "en") translate(document.getElementById("root"));
  }
  // Runs before the browser paints, so English does not flash. Our own edits are dropped from the queue to avoid a loop.
  const watch = new MutationObserver(() => { apply(); watch.takeRecords(); });
  watch.observe(document.getElementById("root"), { childList: true, subtree: true, characterData: true });
  for (const box of ["alert", "confirm", "prompt"]) {
    const native = window[box].bind(window);
    window[box] = (msg, ...rest) => native(director() && lang !== "en" ? say(String(msg)) ?? msg : msg, ...rest);
  }

  const css = document.createElement("style");
  css.textContent = `html:not([lang=en]) :is(h1,h2,h3,.kpi b){line-height:1.35}`;
  document.head.appendChild(css);
})();
