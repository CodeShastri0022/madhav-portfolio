/* Whole-page translator. Loads i18n/<lang>.js on demand and swaps every visible
   English string (and placeholder / aria-label / title) for its translation.
   - Crop names become "<translation> (<English>)" so the company name stays visible.
   - Variety names, numbers and spec-sheet values are never changed.
   - Anything without a translation stays in English; add it to the language file later.
   - Content drawn later (cards, details, forms) is translated as it appears. */
(() => {
  const EN = PG.en, BY = new Map(Object.entries(EN).map(([k, v]) => [v, k]));
  const CROPS = new Set(PG.crops);
  const TYPES = { "F1": "s7", "F1 Hybrid": "s7", "Variety": "s8", "Imported": "s9" };
  const SKIP = "script,style,code,textarea,[data-i18n],[data-notr],#langPop,.lgrid";
  const ATTRS = ["placeholder", "aria-label", "title"];
  const textOrig = new WeakMap(), attrOrig = new WeakMap();
  let cur = "en";
  const fmt = (s, o) => s.replace(/\{(\w+)\}/g, (_, k) => o[k] ?? "");

  function crop(c, d) { const x = d.crops && d.crops[c]; return x ? `${x} (${c})` : c; }
  function tr(s, L) {
    if (L === "en") return s;
    const d = PG[L]; if (!d) return s;
    const id = BY.get(s);
    if (id && d[id]) return d[id];
    if (CROPS.has(s)) return crop(s, d);
    if (d.states && d.states[s]) return d.states[s];
    const p = d.p || {}; let m;
    if ((m = s.match(/^([\d–\-., ]+) days$/)) && p.days) return fmt(p.days, { n: m[1] });
    if ((m = s.match(/^([\d–\-.,]+) q\/ha$/)) && p.qha) return fmt(p.qha, { n: m[1] });
    if ((m = s.match(/^([\d–\-.,]+) quintal per hectare$/)) && p.qha) return fmt(p.qha, { n: m[1] });
    if ((m = s.match(/^(\d+) variet(?:y|ies)$/)) && p.nvar) return fmt(p.nvar, { n: m[1] });
    if ((m = s.match(/^(\d+) variet(?:y|ies) in (.+)$/)) && p.nin) return fmt(p.nin, { n: m[1], f: tr(m[2].replace(/^./, c => c.toUpperCase()), L) });
    if ((m = s.match(/^Show all (\d+) varieties$/)) && p.showall) return fmt(p.showall, { n: m[1] });
    if ((m = s.match(/^(\d+) varieties selected$/)) && p.nsel) return fmt(p.nsel, { n: m[1] });
    if ((m = s.match(/^(\d+) selected, add one more$/)) && p.sel1) return fmt(p.sel1, { n: m[1] });
    if ((m = s.match(/^(\d+) of (\d+)$/)) && p.nof) return fmt(p.nof, { a: m[1], b: m[2] });
    if ((m = s.match(/^by yield in (.+)$/)) && p.byyield) return fmt(p.byyield, { f: tr(m[1].replace(/^./, c => c.toUpperCase()), L) });
    if ((m = s.match(/^(.+) does not have a listed regional office yet, so the central team answers directly\.$/)) && p.nooffice) return fmt(p.nooffice, { s: m[1] });
    // requirement list (cart)
    const cropCI = c => { const k = PG.crops.find(x => x.toLowerCase() === c.toLowerCase()); return k ? crop(k, d) : c; };
    if ((m = s.match(/^Your steps: (\d+) of (\d+) done\.$/)) && p.cstep) return fmt(p.cstep, { a: m[1], n: m[2] });
    if ((m = s.match(/^(.+) added to your requirement list$/)) && p.cadd) return fmt(p.cadd, { v: m[1] });
    if ((m = s.match(/^Why: Another (.+) variety, to compare with (.+)$/)) && p.calt) return fmt(p.calt, { c: cropCI(m[1]), n: m[2] });
    if ((m = s.match(/^Why: Also in (.+), the same crop family as (.+)$/)) && p.cfam) return fmt(p.cfam, { f: tr(m[1].replace(/^./, c => c.toUpperCase()), L), c: cropCI(m[2]) });
    if ((m = s.match(/^Requirement list · (.+)$/)) && p.clist) return fmt(p.clist, { r: m[1] });
    if ((m = s.match(/^Sent as (.+)\. You can track it in “Track your enquiry”\.$/)) && p.csent) return fmt(p.csent, { r: m[1] });
    if ((m = s.match(/^Remove (.+)$/)) && p.crm) return fmt(p.crm, { v: m[1] });
    if ((m = s.match(/^(.+), (F1|F1 Hybrid|Variety|Imported)$/)) && CROPS.has(m[1])) return `${crop(m[1], d)}, ${d[TYPES[m[2]]] || m[2]}`;
    if ((m = s.match(/^(.+) · (.+)$/)) && (BY.has(m[1]) || CROPS.has(m[1])) && (BY.has(m[2]) || CROPS.has(m[2]))) return `${tr(m[1], L)} · ${tr(m[2], L)}`;
    if ((m = s.match(/^Compare (.+)$/)) && p.cmp) return fmt(p.cmp, { v: m[1] });
    return s;
  }
  // Keep leading/trailing spaces, translate the words in between.
  function swap(orig, L) {
    const core = orig.replace(/\s+/g, " ").trim();
    if (!core || !/[A-Za-z]/.test(core)) return orig;
    const t = tr(core, L);
    if (t === core) return orig;
    const lead = orig.match(/^\s*/)[0], trail = orig.match(/\s*$/)[0];
    return lead + t + trail;
  }
  function apply(root) {
    if (!root || root.nodeType === 8) return;
    if (root.nodeType === 3) {
      const el = root.parentElement; if (!el || el.closest(SKIP)) return;
      if (!textOrig.has(root)) textOrig.set(root, root.nodeValue);
      const o = textOrig.get(root), v = cur === "en" ? o : swap(o, cur);
      if (root.nodeValue !== v) root.nodeValue = v;
      return;
    }
    if (root.nodeType !== 1 && root.nodeType !== 9 && root.nodeType !== 11) return;
    if (root.nodeType === 1 && root.closest(SKIP)) return;
    const els = root.nodeType === 1 ? [root, ...root.querySelectorAll("[placeholder],[aria-label],[title]")] : [...root.querySelectorAll("[placeholder],[aria-label],[title]")];
    for (const el of els) {
      if (el.closest(SKIP)) continue;
      let o = attrOrig.get(el); if (!o) { o = {}; attrOrig.set(el, o); }
      for (const a of ATTRS) { if (!el.hasAttribute(a)) continue; if (!(a in o)) o[a] = el.getAttribute(a); const v = cur === "en" ? o[a] : swap(o[a], cur); if (el.getAttribute(a) !== v) el.setAttribute(a, v); }
    }
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    let n; const list = [];
    while ((n = w.nextNode())) list.push(n);
    list.forEach(apply);
  }
  // Translate anything the page draws later.
  const mo = new MutationObserver(ms => { if (cur === "en") return; for (const m of ms) m.addedNodes.forEach(apply); });
  mo.observe(document.body, { childList: true, subtree: true });

  const loading = {};
  function load(L) {
    if (L === "en" || PG[L]) return Promise.resolve();
    if (!loading[L]) loading[L] = new Promise(res => {
      const s = document.createElement("script");
      s.src = (window.I18N_BASE || "i18n/") + L + ".js";
      s.onload = res; s.onerror = res; document.head.appendChild(s);
    });
    return loading[L];
  }
  window.pageLang = async L => { await load(L); cur = PG[L] || L === "en" ? L : "en"; apply(document.body); };
  window.pageT = (s, L) => tr(s, L || cur);
})();
