/* Takoyama smart cart ("requirement list") and Takoyama Select.
   - Several varieties, each with quantity, unit and preferred pack.
   - Saved only on this device (variety ids and quantities, never personal details).
   - Progress shows real steps only: the customer's own steps, then the team's steps,
     which stay "pending" until the team actually does them.
   - Recommendations always say why they are shown and are never added automatically.
   - Offers come from CONFIG.offers. Only "live" offers (owner-approved) are offered as
     benefits; "preview" offers are shown clearly as proposals awaiting approval.
   - No price, stock or delivery promise is shown: the team quotes after review. */
(() => {
  "use strict";
  const $ = s => document.querySelector(s);
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const VV = (() => { try { return Function("return typeof V !== 'undefined' ? V : []")(); } catch (_) { return []; } })();
  const FAMS = (() => { try { return Function("return typeof FAMILIES !== 'undefined' ? FAMILIES : []")(); } catch (_) { return []; } })();
  const byId = id => VV.find(v => v.id === id);
  const famName = id => (FAMS.find(f => f.id === id) || {}).name || "";
  const KEY = "tk-cart";
  const UNITS = ["Packets", "Grams", "Kilograms", "Boxes", "Cartons", "Number of seeds", "Bulk lot"];
  const PACKS = ["Trial / sample", "Small pack", "Standard pack", "Bulk pack", "Custom / not sure"];
  const WHO = [["farmer", "Farmer / Grower"], ["dealer", "Dealer / Retailer"], ["dist", "Distributor"], ["inst", "Institution"]];
  const CFG = (() => { try { return Function("return typeof CONFIG !== 'undefined' ? CONFIG : {}")(); } catch (_) { return {}; } })();
  let OFFERS = CFG.offers || [];
  /* With Supabase connected, offers come from the server (owner-approved "live" only) and
     anonymous first-party counts feed the conversion funnel. Without it, nothing is sent. */
  const SB = CFG.supabase && CFG.supabase.url && CFG.supabase.anonKey ? CFG.supabase : null;
  const rpc = (fn, body) => SB ? fetch(`${SB.url}/rest/v1/rpc/${fn}`, { method: "POST", headers: { apikey: SB.anonKey, ...(/^eyJ/.test(SB.anonKey) ? { Authorization: `Bearer ${SB.anonKey}` } : {}), "Content-Type": "application/json" }, body: JSON.stringify(body) }) : Promise.resolve(null);
  const track = (event, variety) => { rpc("log_conversion", { p_event: event, p_cart_ref: S.ref, p_variety: variety || null, p_who: S.who || null }).catch(() => {}); };
  if (SB) rpc("public_offers", {}).then(r => r && r.ok ? r.json() : null).then(list => {
    if (!Array.isArray(list)) return;
    OFFERS = list.map(o => ({ id: o.code, status: "live", name: o.name, line: o.line, terms: o.terms, who: o.who, ends: o.ends_on }));
    if (isOpen()) draw();
  }).catch(() => {});
  const ADV = CFG.advancePrivileges || { enabled: false, items: [] };
  const PICKS = CFG.panelPicks || [];

  const blank = () => ({ ref: "TPS-C-" + Array.from(crypto.getRandomValues(new Uint8Array(3)), b => b.toString(36).padStart(2, "0")).join("").toUpperCase().slice(0, 6), items: [], who: "", offer: "", sent: "" });
  let S;
  try { S = Object.assign(blank(), JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (_) { S = blank(); }
  S.items = (S.items || []).filter(i => byId(i.id));
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify({ ref: S.ref, items: S.items, who: S.who, offer: S.offer, sent: S.sent })); } catch (_) {} };

  const title = v => `${v.c} ${v.n}`;
  const has = id => S.items.some(i => i.id === id);
  function add(id) {
    if (!byId(id) || has(id)) return;
    if (S.sent) { const keep = S.items; S = blank(); S.items = keep; }
    S.items.push({ id, qty: "", unit: "Packets", pack: "Standard pack" });
    save(); badge(); syncButtons(); if (isOpen()) draw(); track("cart_add", id);
    toast(`${title(byId(id))} added to your requirement list`);
  }
  function remove(id) { S.items = S.items.filter(i => i.id !== id); save(); badge(); syncButtons(); draw(); }

  /* ---- real readiness: customer steps vs team steps */
  function steps() {
    const sel = S.items.length > 0;
    const qty = sel && S.items.every(i => Number(i.qty) > 0 && i.unit);
    return [
      { k: "Product selection", done: sel, who: "you" },
      { k: "Quantity and pack", done: qty, who: "you" },
      { k: "Your details and send", done: !!S.sent, who: "you" },
      { k: "Availability verification", done: false, who: "team" },
      { k: "Commercial quotation", done: false, who: "team" },
      { k: "Payment preference and approval", done: false, who: "team" },
    ];
  }

  /* ---- recommendations: every one carries its reason, none is auto-added */
  function recs() {
    const out = [], seen = new Set(S.items.map(i => i.id));
    const crops = new Set(S.items.map(i => byId(i.id).c));
    const cap = { "Team pick": 2, "Alternative": 2, "Complete your selection": 2 }, n = {};
    const push = (v, why, kind) => { if (v && !seen.has(v.id) && (n[kind] || 0) < cap[kind]) { seen.add(v.id); n[kind] = (n[kind] || 0) + 1; out.push({ v, why, kind }); } };
    PICKS.forEach(p => push(byId(p.id), p.reason || "Selected by the Takoyama product team", "Team pick"));
    S.items.forEach(i => { const v = byId(i.id); VV.filter(o => o.c === v.c).forEach(o => push(o, `Another ${v.c.toLowerCase()} variety, to compare with ${v.n}`, "Alternative")); });
    S.items.forEach(i => { const v = byId(i.id); VV.filter(o => o.f === v.f && !crops.has(o.c) && o.y).sort((a, b) => b.y[1] - a.y[1]).slice(0, 2).forEach(o => push(o, `Also in ${famName(v.f).toLowerCase()}, the same crop family as ${v.c.toLowerCase()}`, "Complete your selection")); });
    return out.slice(0, 6);
  }

  /* ---- offers: filtered by customer category; only live offers are selectable */
  function offers() {
    const today = new Date().toISOString().slice(0, 10);
    return OFFERS.filter(o => (!o.who || !S.who || o.who.includes(S.who)) && (!o.ends || o.ends >= today) && (!o.starts || o.starts <= today) && (o.status === "live" || o.status === "preview"));
  }

  function rdHtml() {
    const st = steps(), mine = st.filter(s => s.who === "you"), doneMine = mine.filter(s => s.done).length;
    return `<ol class="rd">${st.map(s => `<li class="${s.done ? "ok" : ""} ${s.who}"><i>${s.done ? "✓" : ""}</i><span>${s.k}</span><em>${s.who === "team" ? "Takoyama team" : s.done ? "Done" : "Your step"}</em></li>`).join("")}</ol>
      <p class="rd-note"><b>Your steps: ${doneMine} of ${mine.length} done.</b> Team steps start after you send the list. Nothing is confirmed until the team confirms it in writing.</p>`;
  }
  function footHtml() {
    return `${S.items.length ? `<button type="button" class="btn line" data-cart-clear>Clear list</button><button type="button" class="btn gold" data-cart-send ${steps()[1].done ? "" : "disabled"}>${S.sent ? "Send updated list" : "Continue to commercial confirmation"}</button>` : `<button type="button" class="btn gold" data-cart-close>Browse varieties</button>`}
      ${S.items.length && !steps()[1].done ? `<small class="hint">Add a quantity for each variety to continue.</small>` : ""}${S.sent ? `<small class="hint">Sent as ${esc(S.sent)}. You can track it in “Track your enquiry”.</small>` : ""}`;
  }
  // Updates readiness and the footer without rebuilding the inputs, so typing and tapping between fields is never interrupted.
  function refreshStatus() { const r = $("#cartRd"), f = $("#cartFoot"); if (r) r.innerHTML = rdHtml(); if (f) f.innerHTML = footHtml(); }
  function draw() {
    const box = $("#cartIn"); if (!box) return;
    const ae = document.activeElement, keep = ae && box.contains(ae) && ae.dataset.k ? [ae.dataset.id, ae.dataset.k] : null;
    paint(box);
    if (keep) box.querySelector(`[data-id="${keep[0]}"][data-k="${keep[1]}"]`)?.focus();
  }
  function paint(box) {
    const st = steps(), mine = st.filter(s => s.who === "you"), doneMine = mine.filter(s => s.done).length;
    const items = S.items.map(i => {
      const v = byId(i.id);
      return `<li class="ci"><div class="ci-h"><img src="img/p${v.img || 1}.webp" alt="" loading="lazy" ${v.img ? "" : 'style="opacity:.25"'}><div><small>${esc(v.c)} · ${esc(v.t)}</small><b>${esc(v.n)}</b></div>
        <button class="ci-x" data-cx-rm="${v.id}" aria-label="Remove ${esc(title(v))}">×</button></div>
        <div class="ci-f"><label>Quantity<input type="number" min="0" step="any" inputmode="decimal" value="${esc(i.qty)}" data-k="qty" data-id="${v.id}" placeholder="e.g. 50"></label>
        <label>Unit<select data-k="unit" data-id="${v.id}">${UNITS.map(u => `<option value="${u}" ${u === i.unit ? "selected" : ""}>${u}</option>`).join("")}</select></label>
        <label>Preferred pack<select data-k="pack" data-id="${v.id}">${PACKS.map(u => `<option value="${u}" ${u === i.pack ? "selected" : ""}>${u}</option>`).join("")}</select></label></div></li>`;
    }).join("");
    const R = recs(), O = offers();
    box.innerHTML = `
      <div class="ct-top"><div><small>Requirement list · ${esc(S.ref)}</small><h2>Your order overview</h2></div><button class="ct-x" data-cart-close aria-label="Close">×</button></div>
      <div class="cart-body">
      <div id="cartRd">${rdHtml()}</div>
      ${S.items.length ? `<ul class="cl">${items}</ul>` : `<p class="empty">Your list is empty. Add varieties from the catalogue.</p>`}
      ${S.items.length ? `
      <h3>I am buying as</h3><div class="who">${WHO.map(([k, l]) => `<button type="button" data-who="${k}" aria-pressed="${S.who === k}">${l}</button>`).join("")}</div>
      ${R.length ? `<h3>Suggested for your selection</h3><div class="rc">${R.map(r => `<div class="rcc"><span class="rtag">${esc(r.kind)}</span><b>${esc(r.v.c)} ${esc(r.v.n)}</b><small>Why: ${esc(r.why)}</small><div><button type="button" class="btn line sm" data-cart="${r.v.id}">Add</button> <button type="button" class="btn line sm" data-open="${r.v.id}" data-cart-close>View</button></div></div>`).join("")}</div>
      <p class="fine">Suggestions are based only on crop and crop family from the company's catalogue. They are not agronomic advice. Nothing is added unless you choose it.</p>` : ""}
      <h3>Takoyama Select <span class="sel-sub">Curated by the Takoyama product and commercial team</span></h3>
      ${O.length ? `<div class="of">${O.map(o => `<label class="ofc ${o.status}"><input type="radio" name="tkoffer" value="${esc(o.id)}" ${S.offer === o.id ? "checked" : ""}><span><b>${esc(o.name)}</b>${o.status === "preview" ? ` <em class="pv">Proposal · awaiting company approval</em>` : ""}<small>${esc(o.line)}</small>${o.terms ? `<small class="t">${esc(o.terms)}</small>` : ""}</span></label>`).join("")}
        <label class="ofc"><input type="radio" name="tkoffer" value="" ${!S.offer ? "checked" : ""}><span><b>No preference</b><small>Just send my list.</small></span></label></div>
        <p class="fine">Your choice is sent as a preference. Eligibility and any benefit are confirmed by the team under the published offer rules. No offer changes the price automatically.</p>` : `<p class="fine">No offers are running right now.</p>`}
      <div class="adv"><b>Advance commitment privileges</b>${ADV.enabled && ADV.items.length ? `<ul>${ADV.items.map(x => `<li>${esc(x)}</li>`).join("")}</ul><small>${esc(ADV.terms || "For eligible orders where an advance payment has been approved by the company.")}</small>` : `<small>Ask our team about privileges for orders with an approved advance payment. Advance payment is never required automatically.</small>`}</div>
      ` : ""}
      <p class="fine">This list is saved only on this device (varieties and quantities, no personal details). No prices, stock or delivery dates are shown here: the team quotes after checking availability.</p>
      </div>
      <div class="cart-foot" id="cartFoot">${footHtml()}</div>`;
  }

  /* ---- send: hands the list to the Contact Owner flow (saved to the database when connected, else WhatsApp) */
  function send() {
    track("cart_ready");
    const role = { farmer: "farmer", dealer: "dealer", dist: "dist", inst: "inst" }[S.who] || "bulk";
    const lines = S.items.map((i, n) => { const v = byId(i.id); return `${n + 1}. ${title(v)} (${v.t}) · ${i.qty} ${i.unit} · ${i.pack}`; });
    const of = OFFERS.find(o => o.id === S.offer);
    window.TK_CART = { ref: S.ref, items: S.items.map(i => ({ id: i.id, variety: title(byId(i.id)), qty: Number(i.qty), unit: i.unit, pack: i.pack })), offer: of ? { id: of.id, name: of.name, status: of.status } : null, who: S.who, lines };
    closeCart();
    window.openConnect && window.openConnect({ reset: true, cart: true, role, ctx: `Requirement list ${S.ref} · ${S.items.length} ${S.items.length === 1 ? "variety" : "varieties"}` });
  }
  document.addEventListener("tk:sent", e => { if (window.TK_CART && window.TK_CART.ref === S.ref) { S.sent = e.detail.ref; save(); badge(); track("cart_sent"); } });

  /* ---- shell */
  const shell = document.createElement("div");
  shell.innerHTML = `<button class="cartfab" id="cartFab" type="button" aria-label="Requirement list"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M5 7h14l-1.4 10.2a2 2 0 0 1-2 1.8H8.4a2 2 0 0 1-2-1.8z"/><path d="M9 7V5a3 3 0 0 1 6 0v2"/></svg><b id="cartN">0</b></button>
    <div class="cartdlg" id="cartDlg" role="dialog" aria-modal="true" aria-label="Requirement list"><div class="cart-p" id="cartIn"></div></div>`;
  document.body.appendChild(shell);
  const isOpen = () => $("#cartDlg").classList.contains("on");
  function openCart() { draw(); $("#cartDlg").classList.add("on"); document.body.style.overflow = "hidden"; }
  function closeCart() { $("#cartDlg").classList.remove("on"); document.body.style.overflow = ""; }
  function badge() { const n = S.items.length; $("#cartN").textContent = n; $("#cartFab").classList.toggle("has", n > 0); }
  function syncButtons() { document.querySelectorAll("[data-cart]").forEach(b => { const on = has(b.dataset.cart); b.setAttribute("aria-pressed", on); if (b.dataset.lbl) { const t = on ? "In your requirement list" : "Add to requirement list"; if (b.textContent !== t) b.textContent = t; } }); }
  let tt; function toast(m) { let el = $("#cartToast"); if (!el) { el = document.createElement("div"); el.id = "cartToast"; el.setAttribute("role", "status"); document.body.appendChild(el); } el.textContent = m; el.classList.add("on"); clearTimeout(tt); tt = setTimeout(() => el.classList.remove("on"), 2600); }
  window.TKCart = { add, open: openCart, sync: syncButtons };

  document.addEventListener("click", e => {
    const a = e.target.closest("[data-cart]"); if (a) { e.preventDefault(); has(a.dataset.cart) && !isOpen() ? openCart() : add(a.dataset.cart); return; }
    if (e.target.closest("#cartFab, [data-cart-open]")) return openCart();
    if (e.target.closest("[data-cart-close]") || e.target.id === "cartDlg") return closeCart();
    const rm = e.target.closest("[data-cx-rm]"); if (rm) return remove(rm.dataset.cxRm);
    const w = e.target.closest("[data-who]"); if (w) { S.who = w.dataset.who; if (S.offer && !offers().some(o => o.id === S.offer)) S.offer = ""; save(); return draw(); }
    if (e.target.closest("[data-cart-clear]")) { S = blank(); save(); badge(); syncButtons(); return draw(); }
    if (e.target.closest("[data-cart-send]")) return send();
  });
  document.addEventListener("input", e => {
    const f = e.target.closest("#cartIn [data-k]"); if (!f) return;
    const it = S.items.find(i => i.id === f.dataset.id); if (!it) return;
    it[f.dataset.k] = f.value; save(); refreshStatus();
  });
  document.addEventListener("change", e => { const r = e.target.closest("input[name=tkoffer]"); if (r) { S.offer = r.value; save(); } const f = e.target.closest("#cartIn [data-k]"); if (f) { const it = S.items.find(i => i.id === f.dataset.id); if (it) { it[f.dataset.k] = f.value; save(); } refreshStatus(); } });
  document.addEventListener("keydown", e => { if (e.key === "Escape" && isOpen()) closeCart(); });
  badge();
  new MutationObserver(syncButtons).observe(document.body, { childList: true, subtree: true });
})();
