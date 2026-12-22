/* Takoyama Contact Owner: language system, floating connect menu, smart enquiry,
   leadership and regional connect. Depends on config.js, i18n.js and data.js. */
{
const $ = s => document.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const store = { get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} } };
const sess = { get(k) { try { return sessionStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { sessionStorage.setItem(k, v); } catch (e) {} } };

/* ---------------- language */
let lang = store.get("mc-lang") || "en";
/* A link can open the site in a language, e.g. ?lang=hi from a regional page or a QR poster (not remembered). */
try { const ql = new URLSearchParams(location.search).get("lang"); if (ql && T[ql]) { lang = ql; sess.set("mc-onb", "1"); } } catch (e) {}
if (!T[lang]) lang = "en";
const t = k => (T[lang] && T[lang][k]) || T.en[k] || k;
const langName = id => (LANGS.find(l => l.id === id) || LANGS[0]);
function applyLang() {
  document.documentElement.lang = lang;
  document.documentElement.classList.toggle("rtl", !!langName(lang).rtl);
  document.querySelectorAll("[data-i18n]").forEach(el => { el.textContent = t(el.dataset.i18n); });
  $("#langBtn b").textContent = langName(lang).name;
  document.querySelectorAll("[data-lang]").forEach(b => b.setAttribute("aria-pressed", b.dataset.lang === lang));
  if (C.open) draw();
  window.pageLang?.(lang);
}
function setLang(id, remember) {
  lang = id;
  if (remember || store.get("mc-lang")) store.set("mc-lang", id);
  applyLang();
}
const langGrid = cls => `<div class="lgrid ${cls || ""}">${LANGS.map(l => `<button type="button" data-lang="${l.id}" aria-pressed="${l.id === lang}" lang="${l.id}"><b>${esc(l.name)}</b><small>${esc(l.en)}</small></button>`).join("")}</div>`;
$("#langPop").innerHTML = `<p class="lp-h">Choose your language</p>${langGrid()}<p class="lp-n">Coming next: ${LANGS_NEXT.map(esc).join(" · ")}</p>`;
$("#langBtn").addEventListener("click", e => { e.stopPropagation(); const o = $("#langPop").classList.toggle("on"); $("#langBtn").setAttribute("aria-expanded", o); });
document.addEventListener("click", e => {
  const b = e.target.closest("[data-lang]");
  if (b) { setLang(b.dataset.lang, e.target.closest("#onb") ? $("#onbRem").checked : false); if (e.target.closest("#onb")) closeOnb(); $("#langPop").classList.remove("on"); return; }
  if (!e.target.closest("#langPop")) $("#langPop").classList.remove("on");
});

/* first-visit onboarding: optional, never blocks browsing */
function closeOnb() { $("#onb").classList.remove("on"); sess.set("mc-onb", "1"); }
if (!store.get("mc-lang") && !sess.get("mc-onb")) {
  $("#onb").innerHTML = `<button class="x2" type="button" aria-label="Close" id="onbX">×</button>
    <p class="onb-q" data-i18n="ob.q">${esc(t("ob.q"))}</p>${langGrid("small")}
    <label class="chk"><input type="checkbox" id="onbRem"> <span data-i18n="ob.remember">${esc(t("ob.remember"))}</span></label>
    <button type="button" class="lnk" id="onbSkip" data-i18n="ob.skip">${esc(t("ob.skip"))}</button>`;
  setTimeout(() => $("#onb")?.classList.add("on"), 2600);
  $("#onb").addEventListener("click", e => { if (e.target.id === "onbX" || e.target.id === "onbSkip") closeOnb(); });
}

/* ---------------- data */
const STATES = ["Andhra Pradesh", "Arunachal Pradesh", "Assam", "Bihar", "Chhattisgarh", "Goa", "Gujarat", "Haryana", "Himachal Pradesh", "Jharkhand", "Karnataka", "Kerala", "Madhya Pradesh", "Maharashtra", "Manipur", "Meghalaya", "Mizoram", "Nagaland", "Odisha", "Punjab", "Rajasthan", "Sikkim", "Tamil Nadu", "Telangana", "Tripura", "Uttar Pradesh", "Uttarakhand", "West Bengal", "Andaman and Nicobar Islands", "Chandigarh", "Dadra and Nagar Haveli and Daman and Diu", "Delhi", "Jammu and Kashmir", "Ladakh", "Lakshadweep", "Puducherry"];
/* India Post PIN zones, by first digit */
const ZONES = { 1: "Delhi, Haryana, Punjab, Himachal Pradesh, Jammu & Kashmir, Ladakh, Chandigarh", 2: "Uttar Pradesh, Uttarakhand", 3: "Rajasthan, Gujarat, Daman & Diu, Dadra & Nagar Haveli", 4: "Maharashtra, Madhya Pradesh, Chhattisgarh, Goa", 5: "Andhra Pradesh, Telangana, Karnataka", 6: "Tamil Nadu, Kerala, Puducherry, Lakshadweep", 7: "West Bengal, Odisha, Assam and the North East, Andaman & Nicobar", 8: "Bihar, Jharkhand" };
const crops = [...new Set(V.map(v => v.c))].sort();
const ROLES = [
  { id: "farmer", k: "r.farmer", ic: '<path d="M12 21v-8"/><path d="M12 14c0-5 3-8 8-8 0 5-3 8-8 8zM12 17c0-4-3-7-7-7 0 4 3 7 7 7z"/>', f: ["crop", "variety", "area", "msg"] },
  { id: "dealer", k: "r.dealer", ic: '<path d="M3 9l2-5h14l2 5M4 9v11h16V9M3 9h18"/><path d="M9 20v-6h6v6"/>', f: ["firm", "btype", "network", "variety", "msg"], req: ["firm"] },
  { id: "dist", k: "r.dist", ic: '<rect x="2" y="7" width="13" height="10" rx="1"/><path d="M15 10h4l3 3v4h-7M6 20a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM18 20a2 2 0 1 0 0-4 2 2 0 0 0 0 4z"/>', f: ["firm", "network", "variety", "msg"], req: ["firm"] },
  { id: "inst", k: "r.inst", ic: '<path d="M3 21h18M5 21V10M19 21V10M9 21V10M15 21V10M2 10l10-6 10 6z"/>', f: ["org", "desig", "purpose", "area", "msg"], req: ["org"] },
  { id: "biz", k: "r.biz", ic: '<path d="M8 12l3 3 5-6"/><circle cx="12" cy="12" r="9"/>', f: ["org", "desig", "purpose", "msg"], req: ["org"] },
  { id: "product", k: "r.product", ic: '<circle cx="11" cy="11" r="6"/><path d="M16 16l5 5"/>', f: ["crop", "variety", "msg"], req: ["msg"] },
  { id: "mgmt", k: "r.mgmt", ic: '<path d="M12 3l2.5 5 5.5.8-4 3.9.9 5.5L12 15.6 7.1 18.2l.9-5.5-4-3.9 5.5-.8z"/>', f: ["org", "desig", "purpose", "msg"], req: ["purpose"], meet: true },
  { id: "bulk", k: "r.bulk", ic: '<path d="M3 7l9-4 9 4-9 4z"/><path d="M3 7v10l9 4 9-4V7M12 11v10"/>', f: ["crop", "variety", "qty", "unit", "pack", "timeframe", "use", "msg"], req: ["qty", "unit"] },
  { id: "other", k: "r.other", ic: '<path d="M4 5h16v11H8l-4 4z"/>', f: ["msg"], req: ["msg"] },
];
const SEL = {
  btype: ["Agri input / seed retail shop", "Wholesaler", "Distributor", "Nursery", "Farmer producer organisation", "Other"],
  purpose: ["Business proposal", "Dealership opportunity", "Distributor partnership", "Institutional purchase", "Private label", "Product consultation", "Other"],
  meetCat: ["Meet management", "Discuss dealership opportunities", "Distributor partnership discussion", "Product consultation", "Regional business meeting", "General corporate enquiry"],
  fmt: ["Phone call", "WhatsApp call", "Video meeting", "In-person meeting"],
  unit: ["kg", "g", "Packets", "Boxes", "Cartons", "Bulk lot", "Number of seeds", "Other"],
  pack: ["Trial / sample", "Small pack", "Standard pack", "Bulk pack", "Custom / not sure"],
  timeframe: ["Within 2 weeks", "Within a month", "Next sowing season", "Flexible"],
  use: ["Own cultivation", "Resale (dealer / retailer)", "Distribution", "Institutional / FPO", "Trial plot", "Other"],
};

/* ---------------- connect state */
const C = { open: false, step: 0, role: "", pref: "wa", time: "", d: {}, err: {}, ref: "", saved: null };
const fresh = () => ({ lang: lang, state: "" });
C.d = fresh();
const hot = window.claude?.hot;
hot?.snapshot(() => ({ step: C.step, role: C.role, pref: C.pref, time: C.time, d: C.d, open: C.open }));

function openConnect(o = {}) {
  if (!o.cart) window.TK_CART = null;
  if (!C.open || o.reset) { C.step = 0; C.err = {}; C.ref = ""; C.saved = null; }
  if (o.role) { C.role = o.role; C.step = 1; }
  if (o.pref) C.pref = o.pref;
  ["crop", "variety", "ctx", "state", "pin", "purpose"].forEach(k => { if (o[k]) C.d[k] = o[k]; });
  if (!C.d.langSet) C.d.lang = lang;
  C.open = true;
  $("#cx").classList.add("on");
  document.body.style.overflow = "hidden";
  $("#fabMenu").classList.remove("on");
  draw();
  setTimeout(() => $("#cx .cx-close")?.focus(), 30);
}
function closeConnect() { C.open = false; $("#cx").classList.remove("on"); document.body.style.overflow = ""; }
window.openConnect = openConnect;

const fld = (k, type = "text", extra = "") => {
  const req = (C.role && (ROLES.find(r => r.id === C.role).req || []).includes(k)) || ["name", "mobile", "state"].includes(k);
  const v = esc(C.d[k] || ""), lab = `${esc(t("f." + k))}${req ? " *" : ""}`;
  let input;
  if (k === "state") input = `<select id="c-${k}" data-k="${k}"><option value="">—</option>${STATES.map(s => `<option value="${esc(s)}" ${C.d.state === s ? "selected" : ""}>${esc(s)}</option>`).join("")}</select>`;
  else if (k === "lang") input = `<select id="c-${k}" data-k="${k}">${LANGS.map(l => `<option value="${l.id}" ${C.d.lang === l.id ? "selected" : ""}>${esc(l.name)} · ${esc(l.en)}</option>`).join("")}</select>`;
  else if (k === "crop") input = `<select id="c-${k}" data-k="${k}"><option value="">—</option>${crops.map(c => `<option value="${esc(c)}" ${C.d.crop === c ? "selected" : ""}>${esc(c)}</option>`).join("")}</select>`;
  else if (SEL[k]) input = `<select id="c-${k}" data-k="${k}"><option value="">—</option>${SEL[k].map(c => `<option value="${esc(c)}" ${C.d[k] === c ? "selected" : ""}>${esc(c)}</option>`).join("")}</select>`;
  else if (k === "msg") input = `<textarea id="c-${k}" data-k="${k}" rows="3">${v}</textarea>`;
  else input = `<input id="c-${k}" data-k="${k}" type="${type}" value="${v}" ${extra}>`;
  return `<label class="cf ${k === "msg" ? "full" : ""} ${C.err[k] ? "bad" : ""}"><span>${lab}</span>${input}${C.err[k] ? `<em>${esc(t("req"))}</em>` : ""}</label>`;
};
const bar = () => `<ol class="cx-steps">${["s.who", "s.details", "s.contact", "s.review"].map((k, i) => `<li class="${i < C.step ? "ok" : i === C.step ? "on" : ""}"><i>${i + 1}</i><span>${esc(t(k))}</span></li>`).join("")}</ol>`;

function draw() {
  const r = ROLES.find(x => x.id === C.role);
  let body = "";
  if (C.step === 0) {
    body = `<h2 class="cx-h">${esc(t("q.help"))}</h2>
      <div class="roles2">${ROLES.map(x => `<button type="button" class="role2" data-role2="${x.id}" aria-pressed="${C.role === x.id}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">${x.ic}</svg><span>${esc(t(x.k))}</span></button>`).join("")}</div>`;
  } else if (C.step === 1) {
    body = `<h2 class="cx-h">${esc(t(r.k))}</h2>
      ${C.d.ctx ? `<p class="ctx">${esc(C.d.ctx)}</p>` : ""}
      <div class="cgrid2">
        ${fld("name", "text", 'autocomplete="name"')}${fld("mobile", "tel", 'autocomplete="tel" inputmode="numeric" maxlength="14"')}
        ${fld("wa", "tel", 'inputmode="numeric" maxlength="14"')}${fld("lang")}
        ${fld("state")}${fld("district")}
        ${fld("pin", "text", 'inputmode="numeric" maxlength="6"')}${fld("email", "email", 'autocomplete="email"')}
        ${r.f.map(k => k === "qty" ? fld(k, "number", `min="0" step="any" inputmode="decimal"`) : fld(k)).join("")}
      </div>
      <p class="hint">${esc(t("specs"))}</p>`;
  } else if (C.step === 2) {
    const meet = C.pref === "meet" || r.meet;
    const tmr = new Date(Date.now() + 864e5), iso = `${tmr.getFullYear()}-${String(tmr.getMonth() + 1).padStart(2, "0")}-${String(tmr.getDate()).padStart(2, "0")}`;
    body = `<h2 class="cx-h">${esc(t("p.how"))}</h2>
      <div class="prefs">${[["wa", "p.wa"], ["call", "p.call"], ["email", "p.email"], ["meet", "p.meet"]].map(([id, k]) => `<button type="button" class="pref" data-pref="${id}" aria-pressed="${C.pref === id}">${esc(t(k))}</button>`).join("")}</div>
      <p class="sub">${esc(t("f.time"))}</p>
      <div class="prefs">${[["morning", "t.morning", "9–12"], ["after", "t.after", "12–4"], ["eve", "t.eve", "4–7"]].map(([id, k, h]) => `<button type="button" class="pref" data-time="${id}" aria-pressed="${C.time === id}">${esc(t(k))} <small>${h}</small></button>`).join("")}</div>
      ${meet ? `<div class="meetbox"><p class="sub" style="margin-top:0">${esc(t("p.meet"))}</p><div class="cgrid2">
        <label class="cf"><span>${esc(t("f.purpose"))}</span><select data-k="meetCat" id="c-meetCat"><option value="">—</option>${SEL.meetCat.map(c => `<option ${C.d.meetCat === c ? "selected" : ""}>${esc(c)}</option>`).join("")}</select></label>
        <label class="cf"><span>${esc(t("f.format"))}</span><select data-k="fmt" id="c-fmt"><option value="">—</option>${SEL.fmt.map(c => `<option ${C.d.fmt === c ? "selected" : ""}>${esc(c)}</option>`).join("")}</select></label>
        <label class="cf"><span>${esc(t("f.date"))}</span><input type="date" id="c-date" data-k="date" min="${iso}" value="${esc(C.d.date || "")}"></label>
      </div><p class="hint">This is a request. The team confirms the final date and time with you.</p></div>` : ""}
      <label class="chk ${C.err.consent ? "bad" : ""}"><input type="checkbox" id="c-consent" data-k="consent" ${C.d.consent ? "checked" : ""}> <span>${esc(t("consent"))}</span></label>
      <p class="hint">We use these details only to answer this enquiry. Read how we handle data in the privacy note at the foot of the page.</p>`;
  } else {
    const msg = compose();
    body = `<div class="done">
      <svg viewBox="0 0 48 48" class="seal"><circle cx="24" cy="24" r="22" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M15 24l6 6 12-13" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>
      <h2 class="cx-h">${C.saved === true ? "Thank you for contacting us." : esc(t("done.title"))}</h2>
      <p class="refl">${esc(t("done.ref"))}</p><p class="ref">${esc(C.ref)}</p>
      <p class="hint" style="max-width:46ch;margin-inline:auto">${C.saved === true ? "Your enquiry has been received. Our team will review it and connect with you through your preferred channel. You can also follow up on WhatsApp." : C.saved === false ? "We could not save your enquiry online just now. Please send it on WhatsApp so it reaches the team." : esc(t("done.note"))}</p>
      <pre class="msgp" id="cxMsg">${esc(msg)}</pre>
      <div class="cx-acts"><a class="btn dark" href="${waURL(msg)}" target="_blank" rel="noopener">${esc(t("b.send"))}</a>
      <a class="btn line" href="mailto:${CONFIG.email}?subject=${encodeURIComponent(C.ref + " · " + T.en[r.k])}&body=${encodeURIComponent(msg)}">${esc(t("b.mail"))}</a>
      <button class="btn line" type="button" id="cxCopy">${esc(t("b.copy"))}</button></div></div>`;
  }
  const nav = C.step === 3 ? `<button type="button" class="lnk" id="cxNew">Start a new enquiry</button>` :
    `${C.step > 0 ? `<button type="button" class="btn line" id="cxBack">${esc(t("b.back"))}</button>` : "<span></span>"}
     ${C.step > 0 ? `<button type="button" class="btn dark arrow" id="cxNext">${esc(t(C.step === 2 ? "s.review" : "b.next"))}</button>` : ""}`;
  $("#cxIn").innerHTML = `<div class="cx-top"><span class="cx-brand"><b>${esc(t("cta.connect"))}</b> · Takoyama</span><button type="button" class="cx-close" aria-label="Close">×</button></div>
    ${bar()}<div class="cx-body" dir="${langName(lang).rtl ? "rtl" : "ltr"}">${body}</div><div class="cx-nav">${nav}</div>`;
}

function readFields() { document.querySelectorAll("#cxIn [data-k]").forEach(el => { C.d[el.dataset.k] = el.type === "checkbox" ? el.checked : el.value.trim(); }); }
function validate() {
  C.err = {};
  const r = ROLES.find(x => x.id === C.role);
  if (C.step === 1) {
    ["name", "state", ...(r.req || [])].forEach(k => { if (!C.d[k]) C.err[k] = 1; });
    if (!/^(\+?91)?[6-9]\d{9}$/.test((C.d.mobile || "").replace(/[\s-]/g, ""))) C.err.mobile = 1;
    if (C.d.pin && !/^[1-9]\d{5}$/.test(C.d.pin)) C.err.pin = 1;
    if (C.d.email && !/^\S+@\S+\.\S+$/.test(C.d.email)) C.err.email = 1;
  }
  if (C.step === 2 && !C.d.consent) C.err.consent = 1;
  return !Object.keys(C.err).length;
}
const mkRef = () => "TPS-" + (Date.now().toString(36).slice(-4) + Math.random().toString(36).slice(2, 4)).toUpperCase();
function route() {
  const pin = C.d.pin, st = C.d.state;
  const off = CONFIG.offices.find(o => (pin && (o.pins || []).some(p => pin.startsWith(p))) || (st && (o.states || []).includes(st)));
  return off ? off.name : "Central team, " + CONFIG.hq.name;
}
function compose() {
  const r = ROLES.find(x => x.id === C.role), d = C.d, L = [];
  const add = (k, v) => { if (v) L.push(`${k}: ${v}`); };
  L.push(t("greet"), "", `Enquiry ${C.ref} · ${T.en[r.k]}`);
  add("Name", d.name); add("Mobile", d.mobile); add("WhatsApp", d.wa); add("Preferred language", langName(d.lang).en);
  add("Location", [d.district, d.state, d.pin].filter(Boolean).join(", "));
  add("Email", d.email); add("Firm", d.firm); add("Business type", d.btype); add("Existing network", d.network);
  add("Organisation", d.org); add("Designation", d.desig); add("Purpose", d.purpose);
  add("Crop", d.crop); add("Variety", d.variety); add("Requirement", d.area); add("Context", d.ctx);
  add("Quantity", [d.qty, d.unit].filter(Boolean).join(" ")); add("Pack", d.pack); add("Needed by", d.timeframe); add("Intended use", d.use);
  if (C.role === "bulk") L.push("", "On-demand and bulk requests are subject to availability, commercial feasibility and confirmation by the authorised Takoyama team.");
  add("Contact by", { wa: "WhatsApp", call: "Phone call", email: "Email", meet: "Scheduled appointment" }[C.pref]);
  add("Best time", { morning: "Morning 9–12", after: "Afternoon 12–4", eve: "Evening 4–7" }[C.time]);
  add("Meeting", [d.meetCat, d.fmt, d.date].filter(Boolean).join(" · "));
  const K = window.TK_CART; if (K) { L.push("", `Requirement list ${K.ref}:`, ...K.lines); if (K.offer) L.push(`Preferred Takoyama Select benefit: ${K.offer.name}${K.offer.status === "preview" ? " (proposal)" : ""} — eligibility to be confirmed by the team`); }
  add("Message", d.msg);
  add("Route to", route());
  return L.join("\n");
}
const waURL = text => `https://wa.me/${CONFIG.whatsapp}?text=${encodeURIComponent(text)}`;

/* Campaign tracking: first-touch campaign codes from the link the visitor arrived on (utm_* only).
   Kept for this browser tab only (sessionStorage), sent with the enquiry, never used for profiling. */
const tkCampaign = (() => {
  const clean = (v, n) => { v = String(v || "").toLowerCase().trim().replace(/[^a-z0-9._-]/g, "-").slice(0, n); return v || undefined; };
  try {
    const q = new URLSearchParams(location.search), c = { source: clean(q.get("utm_source"), 40), medium: clean(q.get("utm_medium"), 40), campaign: clean(q.get("utm_campaign"), 60), content: clean(q.get("utm_content"), 60) };
    if (Object.values(c).some(Boolean) && !sessionStorage.getItem("tk-utm")) sessionStorage.setItem("tk-utm", JSON.stringify(c));
    const s = JSON.parse(sessionStorage.getItem("tk-utm") || "null");
    return s && Object.values(s).some(Boolean) ? s : null;
  } catch (_) { return null; }
})();

let tkCampaignOff = false;
async function submit() {
  C.ref = mkRef(); C.saved = null;
  const sb = CONFIG.supabase;
  if (sb.url && sb.anonKey) {
    const d = C.d;
    try {
      const send = body => fetch(`${sb.url}/rest/v1/enquiries`, {
        method: "POST",
        headers: { apikey: sb.anonKey, ...(/^eyJ/.test(sb.anonKey) ? { Authorization: `Bearer ${sb.anonKey}` } : {}), "Content-Type": "application/json", Prefer: "return=minimal" },
        body: JSON.stringify({ ref: C.ref, category: C.role, name: d.name, mobile: d.mobile, whatsapp: d.wa || null, language: d.lang, state: d.state, district: d.district || null, pin: d.pin || null, email: d.email || null,
          details: { cart: window.TK_CART ? { ref: window.TK_CART.ref, items: window.TK_CART.items, who: window.TK_CART.who } : undefined, offer_requested: window.TK_CART?.offer?.id || undefined, qty: d.qty, unit: d.unit, pack: d.pack, timeframe: d.timeframe, use: d.use, firm: d.firm, btype: d.btype, network: d.network, org: d.org, desig: d.desig, purpose: d.purpose, crop: d.crop, variety: d.variety, area: d.area, ctx: d.ctx, msg: d.msg, meetCat: d.meetCat, fmt: d.fmt, date: d.date },
          contact_pref: C.pref, time_window: C.time || null, route: route(), consent: true, ...(tkCampaign && !tkCampaignOff ? { campaign: tkCampaign } : {}), priority: ["mgmt", "dist", "bulk"].includes(C.role) ? "high" : "normal" }),
      });
      let res = await send();
      // If the database does not have the campaign field yet, save the enquiry without it rather than lose it.
      if (!res.ok && tkCampaign) { const keep = tkCampaign; tkCampaignOff = true; res = await send(); tkCampaignOff = false; void keep; }
      C.saved = res.ok;
    } catch (e) { C.saved = false; }
  }
  C.step = 3; draw();
  document.dispatchEvent(new CustomEvent("tk:sent", { detail: { ref: C.ref, saved: C.saved } }));
}

document.addEventListener("click", e => {
  const g = e.target.closest("[data-connect]");
  if (g) { e.preventDefault(); const o = JSON.parse(g.dataset.connect || "{}"); o.reset = true; openConnect(o); return; }
  if (!e.target.closest("#cx")) return;
  if (e.target.closest(".cx-close") || e.target.classList.contains("cx-scrim")) return closeConnect();
  const r = e.target.closest("[data-role2]");
  if (r) { C.role = r.dataset.role2; C.step = 1; C.err = {}; draw(); return; }
  const p = e.target.closest("[data-pref]");
  if (p) { readFields(); C.pref = p.dataset.pref; draw(); return; }
  const tm = e.target.closest("[data-time]");
  if (tm) { readFields(); C.time = C.time === tm.dataset.time ? "" : tm.dataset.time; draw(); return; }
  if (e.target.id === "cxBack") { readFields(); C.step--; C.err = {}; draw(); return; }
  if (e.target.id === "cxNext") {
    readFields();
    if (!validate()) { draw(); $("#cxIn .bad input, #cxIn .bad select, #cxIn .bad textarea")?.focus(); return; }
    if (C.step === 2) { e.target.disabled = true; submit(); } else { C.step++; draw(); }
    $("#cxIn .cx-body").scrollTop = 0; return;
  }
  if (e.target.id === "cxCopy") { navigator.clipboard?.writeText($("#cxMsg").textContent).then(() => e.target.textContent = "Copied", () => e.target.textContent = "Select the text to copy"); return; }
  if (e.target.id === "cxNew") { C.step = 0; C.role = ""; C.d = fresh(); C.ref = ""; C.saved = null; draw(); }
});
document.addEventListener("change", e => { if (e.target.closest("#cxIn") && e.target.dataset.k) { if (e.target.dataset.k === "lang") C.d.langSet = true; readFields(); } });
addEventListener("keydown", e => { if (e.key === "Escape" && C.open) closeConnect(); });

/* ---------------- floating menu */
const MENU = [
  ["m.enquire", '{}', '<path d="M4 5h16v11H8l-4 4z"/>'],
  ["m.wa", null, '<path d="M4 20l1.3-4A8 8 0 1 1 8 18.7z"/><path d="M9 9c0 3 3 6 6 6l1-1.5-2-1-1 1c-1-.5-2-1.5-2.5-2.5l1-1-1-2z"/>'],
  ["m.meet", '{"pref":"meet"}', '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>'],
  ["m.region", "region", '<path d="M12 21s-7-6.2-7-11a7 7 0 0 1 14 0c0 4.8-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/>'],
  ["m.mgmt", '{"role":"mgmt"}', '<path d="M12 3l2.5 5 5.5.8-4 3.9.9 5.5L12 15.6 7.1 18.2l.9-5.5-4-3.9 5.5-.8z"/>'],
];
$("#fabMenu").innerHTML = MENU.map(([k, a, ic]) => {
  const svg = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${ic}</svg>`;
  if (a === null) return `<a class="fm" id="fmWa" href="#" target="_blank" rel="noopener">${svg}<span data-i18n="${k}">${esc(t(k))}</span></a>`;
  if (a === "region") return `<a class="fm" href="#region">${svg}<span data-i18n="${k}">${esc(t(k))}</span></a>`;
  return `<button class="fm" type="button" data-connect='${a}'>${svg}<span data-i18n="${k}">${esc(t(k))}</span></button>`;
}).join("");
$("#fab").addEventListener("click", e => {
  e.stopPropagation();
  const o = $("#fabMenu").classList.toggle("on");
  $("#fab").setAttribute("aria-expanded", o);
  $("#fmWa").href = waURL(`${t("greet")}\n\nI would like to know more about your seeds.`);
});
document.addEventListener("click", e => { if (!e.target.closest(".fabw")) $("#fabMenu").classList.remove("on"); });
$("#fabMenu").addEventListener("click", e => { if (e.target.closest("a")) $("#fabMenu").classList.remove("on"); });

/* ---------------- leadership directory */
if (!CONFIG.showTeamDirectory) $("#dir").hidden = true;
else $("#dir").innerHTML = CONFIG.leaders.map(p => `<div class="dcard ${p.name ? "" : "tba"}"><small>${esc(p.role)}</small><b>${p.name ? esc(p.name) : "To be announced"}</b><span>${esc(p.note || (p.name ? "" : "Name and contact will be added once approved"))}</span>
  ${p.name ? `<button class="lnk" type="button" data-connect='{"role":"mgmt"}'>Request a conversation →</button>` : ""}</div>`).join("");

/* ---------------- communities */
$("#comm").innerHTML = CONFIG.communities.map(c => `<div class="comm"><b>${esc(c.name)}</b><span>${esc(c.line)}</span>
  ${c.link ? `<a class="btn line" href="${esc(c.link)}" target="_blank" rel="noopener">Join on WhatsApp</a>`
           : `<a class="btn line" target="_blank" rel="noopener" href="${waURL(`${T.en.greet}\n\nI would like to join the "${c.name}" WhatsApp community. I agree to be added and understand other members may see my number.`)}">Ask to join</a>`}</div>`).join("");

/* ---------------- regional finder */
$("#rState").innerHTML = `<option value="">Select your state</option>` + STATES.map(s => `<option value="${esc(s)}">${esc(s)}</option>`).join("");
function findRegion() {
  const st = $("#rState").value, pin = $("#rPin").value.trim();
  if (!st && !pin) { $("#rOut").innerHTML = ""; return; }
  if (pin && !/^[1-9]\d{5}$/.test(pin)) { $("#rOut").innerHTML = `<p class="hint">Please enter a 6-digit PIN code.</p>`; return; }
  const off = CONFIG.offices.find(o => (pin && (o.pins || []).some(p => pin.startsWith(p))) || (st && (o.states || []).includes(st)));
  const zone = pin ? ZONES[pin[0]] : "";
  const o = off || CONFIG.hq;
  $("#rOut").innerHTML = `<div class="rcard">
    <small>${off ? "Your regional office" : "Your enquiry is handled by"}</small>
    <b>${esc(off ? off.name : "Central team · " + CONFIG.hq.name)}</b>
    ${zone ? `<span>PIN zone ${esc(pin[0])}: ${esc(zone)}</span>` : ""}
    ${!off ? `<span>${esc(st || "Your region")} does not have a listed regional office yet, so the central team answers directly.</span>` : ""}
    <p>${esc(o.address)}</p>${off && off.contact ? `<p>Contact: ${esc(off.contact)}</p>` : ""}${off && off.hours ? `<p>Hours: ${esc(off.hours)}</p>` : ""}
    <div class="row"><button class="btn dark" type="button" data-connect='${esc(JSON.stringify({ state: st, pin, ctx: "Regional enquiry" }))}'>Enquire for this region</button>
    ${o.map ? `<a class="btn line" href="${esc(o.map)}" target="_blank" rel="noopener">Directions</a>` : ""}</div></div>`;
}
$("#rState").addEventListener("change", findRegion);
$("#rPin").addEventListener("input", () => { if ($("#rPin").value.length === 6 || !$("#rPin").value) findRegion(); });

hot?.ready?.(d => { if (d && d.open) { Object.assign(C, { step: d.step, role: d.role, pref: d.pref, time: d.time, d: d.d || fresh() }); openConnect({}); } });
applyLang();
}
