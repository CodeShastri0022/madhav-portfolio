/* Takoyama company panel: contacts directory, scrutiny queue, resource library and
   the pan-India reach plan.
   Every change calls a database function (supabase/directory.sql) that re-checks the
   role and the maker-checker rule on the server. The buttons here are a convenience.
   Without Supabase the panel runs on clearly labelled sample data and saves nothing. */
(() => {
  const A = window.ADM, { esc, fmtD } = A;
  const $ = s => document.querySelector(s);
  const CF = (() => { try { return Function("return typeof CONFIG !== \"undefined\" ? CONFIG : {}")(); } catch (_) { return {}; } })();
  const G = CF.growth || { stages: [], templates: [], costs: [] };
  const D = { contacts: [], resources: [], f: { q: "", kind: "", zone: "", status: "" }, modal: null, msg: "", tpl: 0, pr: { set: "pr", ch: "whatsapp", lang: "en", i: 0 } };
  const SETS = { pr: ["PR messages from Mr. Sharma", CF.prMessages || []], client: ["Client messages", CF.clientMessages || []] };
  const CH = { whatsapp: "WhatsApp", facebook: "Facebook", instagram: "Instagram" };
  const role = () => A.S.me?.role;
  const can = (...r) => r.includes(role());
  const demo = () => A.S.demo;
  const me = () => demo() ? "demo-crm" : D.uid;

  const KIND = { farmer: "Farmer / grower", dealer: "Dealer / retailer", dist: "Distributor", inst: "Institution / FPO", supplier: "Supplier", partner: "Business partner", logistics: "Logistics", media: "Media / influencer", govt: "Government / research", other: "Other" };
  const ZONE = { north: "North India", central_west: "Gujarat & Saurashtra / West", south: "South (incl. Bengaluru belt)", east: "East", north_east: "North East", other: "Other / not set" };
  const STAT = { under_review: "Under review", verified: "Verified", rejected: "Rejected", inactive: "Inactive" };
  const SRC = { enquiry: "Website enquiry", event: "Event / mela", referral: "Referral", dealer: "Through a dealer", field_visit: "Field visit", social: "Instagram / social", campaign: "Sponsored campaign", import: "Imported list", other: "Other" };
  const RKIND = { spec_sheet: "Specification sheet", brochure: "Brochure", price_list: "Price list", training: "Training material", photo: "Photo", video: "Video / reel", link: "Link", legal: "Legal / policy", other: "Other" };
  const RSTAT = { in_review: "In review", approved: "Approved", rejected: "Rejected", archived: "Archived" };
  const AUD = { public: "Public website", dealers: "Dealers only", internal: "Internal team" };
  const STATES = ["Andhra Pradesh", "Arunachal Pradesh", "Assam", "Bihar", "Chhattisgarh", "Goa", "Gujarat", "Haryana", "Himachal Pradesh", "Jharkhand", "Karnataka", "Kerala", "Madhya Pradesh", "Maharashtra", "Manipur", "Meghalaya", "Mizoram", "Nagaland", "Odisha", "Punjab", "Rajasthan", "Sikkim", "Tamil Nadu", "Telangana", "Tripura", "Uttar Pradesh", "Uttarakhand", "West Bengal", "Andaman and Nicobar Islands", "Chandigarh", "Dadra and Nagar Haveli and Daman and Diu", "Delhi", "Jammu and Kashmir", "Ladakh", "Lakshadweep", "Puducherry"];
  const ZONE_OF = s => ({ Punjab: "north", Haryana: "north", Delhi: "north", "Himachal Pradesh": "north", "Jammu and Kashmir": "north", Ladakh: "north", Chandigarh: "north", "Uttar Pradesh": "north", Uttarakhand: "north", Rajasthan: "north",
    Gujarat: "central_west", Maharashtra: "central_west", "Madhya Pradesh": "central_west", Goa: "central_west", Chhattisgarh: "central_west", "Dadra and Nagar Haveli and Daman and Diu": "central_west",
    Karnataka: "south", "Tamil Nadu": "south", Kerala: "south", "Andhra Pradesh": "south", Telangana: "south", Puducherry: "south", Lakshadweep: "south",
    "West Bengal": "east", Odisha: "east", Bihar: "east", Jharkhand: "east", "Andaman and Nicobar Islands": "east",
    Assam: "north_east", "Arunachal Pradesh": "north_east", Manipur: "north_east", Meghalaya: "north_east", Mizoram: "north_east", Nagaland: "north_east", Sikkim: "north_east", Tripura: "north_east" }[s] || "");
  const BIG = Number(G.largeFarmerAcres || 0);

  /* ------------------------------------------------ sample data (preview only) */
  function sample() {
    const d = h => new Date(Date.now() - h * 36e5).toISOString();
    D.contacts = [
      { id: 1, kind: "farmer", name: "Sample grower, Ludhiana", mobile: "98XXXXXX01", state: "Punjab", district: "Ludhiana", zone: "north", crops: ["Carrot", "Onion"], farm_acres: 40, source: "field_visit", consent: true, consent_note: "Agreed at field visit", status: "under_review", created_by: "demo-sales", created_at: d(5), tags: ["large farm"] },
      { id: 2, kind: "dealer", name: "Sample agro centre", org: "Sample Agro Centre", mobile: "98XXXXXX02", state: "Gujarat", district: "Rajkot", zone: "central_west", crops: ["Water melon"], source: "dealer", consent: true, status: "verified", verified_by: "demo-owner", created_by: "demo-crm", created_at: d(40), last_contacted_on: new Date(Date.now() - 9 * 864e5).toISOString().slice(0, 10), next_action_on: new Date(Date.now() + 2 * 864e5).toISOString().slice(0, 10), next_action: "Share dealer assortment list", tags: [] },
      { id: 3, kind: "farmer", name: "Sample grower, Kolar", mobile: "98XXXXXX03", state: "Karnataka", district: "Kolar", zone: "south", crops: ["Tomato", "Cabbage"], farm_acres: 18, source: "social", consent: true, status: "verified", created_by: "demo-crm", created_at: d(80), tags: [] },
      { id: 4, kind: "inst", name: "Sample FPO, Kamrup", org: "Farmer producer organisation", mobile: "98XXXXXX04", state: "Assam", district: "Kamrup", zone: "north_east", crops: ["Cabbage", "Radish"], source: "event", consent: true, status: "under_review", created_by: "demo-crm", created_at: d(2), tags: ["trial cluster"] },
      { id: 5, kind: "dist", name: "Sample seed distributor", org: "Sample Seeds Supply", mobile: "98XXXXXX05", state: "Uttar Pradesh", district: "Meerut", zone: "north", source: "referral", consent: true, status: "rejected", review_note: "Number not reachable, duplicate of an older entry", created_by: "demo-sales", created_at: d(120), tags: [] },
    ];
    const site = (CF.site && CF.site.publicUrl) || "https://codeshastri0022.github.io/madhav-portfolio/tps-ltd/";
    D.resources = [
      { id: 1, kind: "link", title: "Seed catalogue (live website)", url: site + "#seeds", audience: "public", status: "approved", version: 1, language: "en", author: "demo-catalogue", created_at: d(30), varieties: [] },
      { id: 2, kind: "legal", title: "Payment terms (draft, needs legal review)", url: site + "legal/payment-terms.html", audience: "internal", status: "in_review", version: 1, language: "en", author: "demo-catalogue", created_at: d(3), varieties: [] },
      { id: 3, kind: "legal", title: "Privacy notice (draft)", url: site + "legal/privacy.html", audience: "internal", status: "in_review", version: 1, language: "en", author: "demo-crm", created_at: d(3), varieties: [] },
    ];
  }

  async function load() {
    if (demo()) return sample();
    const sb = A.sb;
    const [c, r, u] = await Promise.all([sb.from("contacts").select("*").order("created_at", { ascending: false }).limit(2000),
      sb.from("resources").select("*").order("updated_at", { ascending: false }).limit(500), sb.auth.getUser()]);
    D.contacts = c.data || []; D.resources = r.data || []; D.uid = u.data?.user?.id;
    if (c.error && /relation .*contacts/.test(c.error.message)) D.msg = "The contacts tables are not set up yet. Run supabase/directory.sql in the Supabase SQL editor.";
  }

  async function rpc(fn, args) {
    if (demo()) { D.msg = "Preview only: in the live dashboard this runs the secured server function " + fn + "()."; A.draw(); return null; }
    const { data, error } = await A.sb.rpc(fn, args);
    if (error) { D.msg = "Not done: " + error.message; A.draw(); return null; }
    D.msg = "Done."; await load(); A.draw(); return data;
  }

  /* ------------------------------------------------ helpers */
  const pill = (t, cls = "") => `<span class="pill ${cls}">${esc(t)}</span>`;
  const empty = t => `<p style="color:var(--mute)">${esc(t)}</p>`;
  const notice = () => D.msg ? `<div class="banner" style="background:#eef4ec;border-color:#cfe0c9;color:#234a2e">${esc(D.msg)}</div>` : "";
  const k = (n, l, hl) => `<div class="kpi ${hl ? "hl" : ""}"><b>${n}</b><span>${l}</span></div>`;
  const sel = (id, map, cur, first) => `<select id="${id}">${first ? `<option value="">${esc(first)}</option>` : ""}${Object.entries(map).map(([v, l]) => `<option value="${v}" ${cur === v ? "selected" : ""}>${esc(l)}</option>`).join("")}</select>`;
  const statCls = s => ({ verified: "converted", approved: "converted", rejected: "high", under_review: "new", in_review: "new", inactive: "closed", archived: "closed" }[s] || "");
  const wa = n => { const x = String(n || "").replace(/\D/g, "").replace(/^(?!91)(\d{10})$/, "91$1"); return /^\d{12}$/.test(x) && !/X/i.test(n) ? x : ""; };
  const safeUrl = u => /^https:\/\//.test(u || "") ? u : "#";
  const today = () => new Date().toISOString().slice(0, 10);
  const due = c => c.next_action_on && c.next_action_on <= today() && c.status !== "rejected";
  const cell = v => { let s = Array.isArray(v) ? v.join("; ") : String(v ?? ""); if (/^[=+\-@]/.test(s)) s = "'" + s; return '"' + s.replace(/"/g, '""') + '"'; };
  const contactsCsv = rows => {
    const h = ["id", "kind", "name", "org", "title", "mobile", "whatsapp", "email", "state", "district", "zone", "crops", "farm_acres", "source", "status", "tags", "last_contacted_on", "next_action_on", "next_action", "created_at"];
    return [h.join(","), ...rows.map(r => h.map(x => cell(r[x])).join(","))].join("\n");
  };
  const download = (name, text) => { const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([text], { type: "text/csv" })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); };
  const filtered = () => D.contacts.filter(c => (!D.f.kind || c.kind === D.f.kind) && (!D.f.zone || c.zone === D.f.zone) && (!D.f.status || c.status === D.f.status) &&
    (!D.f.q || [c.name, c.org, c.mobile, c.email, c.state, c.district, (c.crops || []).join(" "), (c.tags || []).join(" ")].join(" ").toLowerCase().includes(D.f.q.toLowerCase())));

  /* ------------------------------------------------ contacts */
  function contacts() {
    const C = D.contacts, rows = filtered();
    const big = BIG ? C.filter(c => c.kind === "farmer" && Number(c.farm_acres) >= BIG && c.status === "verified").length : null;
    const row = c => `<tr><td><b>${esc(c.name)}</b>${c.org ? `<br><small style="color:var(--mute)">${esc(c.org)}</small>` : ""}${(c.tags || []).map(t => " " + pill(t)).join("")}</td>
      <td>${esc(KIND[c.kind] || c.kind)}</td><td>${esc([c.district, c.state].filter(Boolean).join(", "))}<br><small style="color:var(--mute)">${esc(ZONE[c.zone] || "")}</small></td>
      <td>${esc((c.crops || []).join(", "))}${c.farm_acres ? `<br><small>${esc(c.farm_acres)} acres</small>` : ""}</td>
      <td>${pill(STAT[c.status] || c.status, statCls(c.status))}${c.review_note ? `<br><small style="color:var(--mute)">${esc(c.review_note)}</small>` : ""}</td>
      <td>${c.next_action_on ? `${due(c) ? pill("Due", "urgent") + " " : ""}${esc(c.next_action_on)}<br><small>${esc(c.next_action || "")}</small>` : "—"}</td>
      <td style="white-space:nowrap">${actions(c)}</td></tr>`;
    return `${notice()}<div class="kpis">${k(C.length, "contacts", 1)}${k(C.filter(c => c.status === "under_review").length, "waiting for review")}${k(C.filter(c => c.status === "verified").length, "verified")}
      ${k(C.filter(due).length, "follow-ups due")}${big == null ? k(new Set(C.map(c => c.state).filter(Boolean)).size, "states covered") : k(big, `verified farmers with ${BIG}+ acres`)}</div>
    <div class="card" style="margin-bottom:12px;display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;align-items:center"><p style="margin:0;max-width:70ch;font-size:0.875rem">Every contact needs the person's consent to be contacted. New and edited contacts wait for a <b>different</b> team member to verify them. Only the owner can erase a person's details, for example when they ask.</p>
      <div style="display:flex;gap:8px;flex-wrap:wrap">${can("owner", "ceo", "sales", "regional", "crm") ? `<button class="btn dark" data-dc="cnew">Add contact</button>` : ""}<button class="btn" data-dc="ccsv">Export CSV</button></div></div>
    <div class="filters"><input id="dq" placeholder="Search name, firm, mobile, crop, tag" value="${esc(D.f.q)}">${sel("dk", KIND, D.f.kind, "All types")}${sel("dz", ZONE, D.f.zone, "All zones")}${sel("ds2", STAT, D.f.status, "Any status")}</div>
    ${rows.length ? `<div class="scroll"><table><tr><th>Contact</th><th>Type</th><th>Where</th><th>Crops / farm</th><th>Status</th><th>Next step</th><th></th></tr>${rows.map(row).join("")}</table></div>` : empty("No contacts match.")}`;
  }
  function actions(c) {
    const mine = c.created_by === me(), n = wa(c.whatsapp || c.mobile), b = [];
    if (n) b.push(`<a class="btn" target="_blank" rel="noopener" href="https://wa.me/${n}">WhatsApp</a>`);
    if (c.status !== "rejected" && can("owner", "ceo", "sales", "regional", "crm")) b.push(`<button class="btn" data-dc="cedit" data-id="${c.id}">Edit</button>`, `<button class="btn" data-dc="ctouch" data-id="${c.id}">Contacted</button>`);
    if (c.status === "under_review" && !mine && can("owner", "ceo", "sales", "regional", "crm")) b.push(`<button class="btn dark" data-dc="cver" data-id="${c.id}">Verify</button>`, `<button class="btn" data-dc="crej" data-id="${c.id}">Reject</button>`);
    if (c.status === "under_review" && mine) b.push(`<small style="color:var(--mute)">Added by you: another member verifies</small>`);
    if (can("owner")) b.push(`<button class="btn" data-dc="cerase" data-id="${c.id}" title="Erase this person's details">Erase</button>`);
    return b.join(" ");
  }
  function contactForm(c = {}) {
    const ta = (id, v) => `<input id="${id}" value="${esc((v || []).join(", "))}" placeholder="comma separated">`;
    return `<div class="g2"><label>Type${sel("cf_kind", KIND, c.kind || "farmer")}</label><label>Source${sel("cf_src", SRC, c.source || "other")}</label></div>
      <label>Name<input id="cf_name" value="${esc(c.name || "")}" required></label>
      <div class="g2"><label>Firm / organisation<input id="cf_org" value="${esc(c.org || "")}"></label><label>Designation<input id="cf_title" value="${esc(c.title || "")}"></label></div>
      <div class="g2"><label>Mobile<input id="cf_mob" inputmode="tel" value="${esc(c.mobile || "")}"></label><label>WhatsApp (if different)<input id="cf_wa" inputmode="tel" value="${esc(c.whatsapp || "")}"></label></div>
      <label>Email<input id="cf_mail" type="email" value="${esc(c.email || "")}"></label>
      <div class="g2"><label>State<select id="cf_state"><option value="">—</option>${STATES.map(s => `<option ${c.state === s ? "selected" : ""}>${esc(s)}</option>`).join("")}</select></label><label>District<input id="cf_dist" value="${esc(c.district || "")}"></label></div>
      <div class="g2"><label>Zone${sel("cf_zone", ZONE, c.zone || "", "Set from state")}</label><label>Farm size (acres)<input id="cf_acres" type="number" min="0" step="any" value="${esc(c.farm_acres ?? "")}"></label></div>
      <label>Crops${ta("cf_crops", c.crops)}</label><label>Tags${ta("cf_tags", c.tags)}</label>
      <div class="g2"><label>Next step on<input id="cf_non" type="date" value="${esc(c.next_action_on || "")}"></label><label>Next step<input id="cf_next" value="${esc(c.next_action || "")}"></label></div>
      ${c.id ? "" : `<label style="display:flex;gap:8px;align-items:flex-start;margin-top:8px"><input type="checkbox" id="cf_ok" style="width:auto;min-height:0;margin-top:4px"> The person agreed to be contacted by Takoyama about seeds and orders.</label>`}
      <label>How consent was given<input id="cf_cn" value="${esc(c.consent_note || "")}" placeholder="e.g. agreed on call, filled website form, met at mela"></label>
      <p id="cf_err" style="color:#9b2c2c;font-size:0.875rem"></p><p id="cf_dup" style="color:#7a5b12;font-size:0.875rem"></p>
      <button class="btn dark" data-dc="csave" data-id="${c.id || ""}">${c.id ? "Save changes" : "Add for review"}</button>`;
  }
  function readContact(id) {
    const g = x => ($(x)?.value || "").trim(), list = x => g(x).split(",").map(s => s.trim()).filter(Boolean);
    const p = { id: id || "", kind: g("#cf_kind"), source: g("#cf_src"), name: g("#cf_name"), org: g("#cf_org"), title: g("#cf_title"), mobile: g("#cf_mob"), whatsapp: g("#cf_wa"), email: g("#cf_mail"),
      state: g("#cf_state"), district: g("#cf_dist"), zone: g("#cf_zone"), farm_acres: g("#cf_acres"), crops: list("#cf_crops"), tags: list("#cf_tags"),
      next_action_on: g("#cf_non"), next_action: g("#cf_next"), consent_note: g("#cf_cn"), consent: id ? true : !!$("#cf_ok")?.checked };
    if (!p.zone && p.state) p.zone = ZONE_OF(p.state) || "other";
    return p;
  }
  function checkContact(p) {
    if (p.name.length < 2) return "Add the name.";
    if (!p.mobile && !p.email && !p.whatsapp) return "Add a mobile, WhatsApp or email.";
    if (p.mobile && !/^\+?[0-9 ]{10,16}$/.test(p.mobile)) return "Mobile: 10 to 16 digits.";
    if (p.whatsapp && !/^\+?[0-9 ]{10,16}$/.test(p.whatsapp)) return "WhatsApp: 10 to 16 digits.";
    if (p.email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(p.email)) return "Check the email address.";
    if (!p.consent) return "Tick consent: only store people who agreed to be contacted.";
    return "";
  }
  const dupes = p => { const n = String(p.mobile || "").replace(/\D/g, "").slice(-10); return n.length === 10 ? D.contacts.filter(c => String(c.id) !== String(p.id) && String(c.mobile || "").replace(/\D/g, "").slice(-10) === n) : []; };

  /* ------------------------------------------------ scrutiny queue */
  function review() {
    const cs = D.contacts.filter(c => c.status === "under_review"), rs = D.resources.filter(r => r.status === "in_review");
    const crow = c => `<tr><td><b>${esc(c.name)}</b><br><small style="color:var(--mute)">${esc(KIND[c.kind] || c.kind)} · ${esc(SRC[c.source] || c.source)}</small></td><td>${esc([c.district, c.state].filter(Boolean).join(", "))}</td>
      <td>${esc(c.mobile || c.email || "")}${dupes(c).length ? "<br>" + pill(dupes(c).length + " possible duplicate", "high") : ""}</td><td>${c.consent ? pill("Consent recorded", "converted") : pill("No consent", "high")}<br><small>${esc(c.consent_note || "")}</small></td>
      <td>${fmtD(c.created_at)}</td><td style="white-space:nowrap">${actions(c)}</td></tr>`;
    const rrow = r => `<tr><td><b>${esc(r.title)}</b><br><small style="color:var(--mute)">${esc(RKIND[r.kind] || r.kind)} · v${r.version}</small></td><td>${esc(AUD[r.audience])}</td>
      <td><a href="${esc(safeUrl(r.url))}" target="_blank" rel="noopener noreferrer">Open</a></td><td>${fmtD(r.created_at)}</td><td style="white-space:nowrap">${ractions(r)}</td></tr>`;
    return `${notice()}<div class="kpis">${k(cs.length + rs.length, "items to review", 1)}${k(cs.length, "contacts")}${k(rs.length, "resources")}</div>
    <div class="card" style="margin-bottom:12px"><h3>What to check</h3><ul style="margin:0;padding-left:18px;font-size:0.875rem"><li>Call or message the number once. Is it the right person and firm?</li><li>Was consent really given, and how?</li><li>Is it a duplicate of an existing contact?</li><li>For resources: is every figure taken from an approved specification sheet? No yield or income promises.</li></ul></div>
    <div class="card" style="margin-bottom:12px"><h3>Contacts</h3>${cs.length ? `<div class="scroll"><table><tr><th>Contact</th><th>Where</th><th>Number</th><th>Consent</th><th>Added</th><th></th></tr>${cs.map(crow).join("")}</table></div>` : empty("Nothing waiting.")}</div>
    <div class="card"><h3>Resources</h3>${rs.length ? `<div class="scroll"><table><tr><th>Resource</th><th>Audience</th><th>Link</th><th>Added</th><th></th></tr>${rs.map(rrow).join("")}</table></div>` : empty("Nothing waiting.")}</div>`;
  }

  /* ------------------------------------------------ resources */
  function ractions(r) {
    const mine = r.author === (demo() ? "demo-crm" : D.uid), b = [`<a class="btn" href="${esc(safeUrl(r.url))}" target="_blank" rel="noopener noreferrer">Open</a>`];
    if (r.status !== "archived" && can("owner", "ceo", "catalogue", "sales", "crm", "tech")) b.push(`<button class="btn" data-dc="redit" data-id="${r.id}">Edit</button>`);
    if (r.status === "in_review" && can("owner", "ceo", "catalogue")) b.push(mine ? `<small style="color:var(--mute)">Added by you: another reviewer approves</small>` : `<button class="btn dark" data-dc="rok" data-id="${r.id}">Approve</button> <button class="btn" data-dc="rno" data-id="${r.id}">Reject</button>`);
    if (r.status === "approved" && can("owner", "ceo", "catalogue")) b.push(`<button class="btn" data-dc="rarc" data-id="${r.id}">Archive</button>`);
    return b.join(" ");
  }
  function resources() {
    const R = D.resources, exp = r => r.expires_on && r.expires_on < today();
    const row = r => `<tr><td><b>${esc(r.title)}</b>${r.description ? `<br><small style="color:var(--mute)">${esc(r.description)}</small>` : ""}</td><td>${esc(RKIND[r.kind] || r.kind)}</td><td>${esc(AUD[r.audience])}<br><small>${esc((r.language || "en").toUpperCase())}</small></td>
      <td>${pill(RSTAT[r.status] || r.status, statCls(r.status))} ${exp(r) ? pill("Expired", "high") : ""}<br><small>v${r.version}</small></td><td>${esc(r.expires_on || "No expiry")}</td><td style="white-space:nowrap">${ractions(r)}</td></tr>`;
    return `${notice()}<div class="kpis">${k(R.filter(r => r.status === "approved" && !exp(r)).length, "approved and current", 1)}${k(R.filter(r => r.status === "in_review").length, "in review")}${k(R.filter(r => r.audience === "public" && r.status === "approved").length, "on the public website")}${k(R.filter(exp).length, "expired")}</div>
    <div class="card" style="margin-bottom:12px;display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;align-items:center"><p style="margin:0;max-width:70ch;font-size:0.875rem">Keep files in the company's own Google Drive, OneDrive or GitHub and add the <b>https</b> link here. Every edit goes back to review. Public material needs the owner or a director.</p>
      ${can("owner", "ceo", "catalogue", "sales", "crm", "tech") ? `<button class="btn dark" data-dc="rnew">Add resource</button>` : ""}</div>
    <div class="card">${R.length ? `<div class="scroll"><table><tr><th>Resource</th><th>Kind</th><th>Audience</th><th>Status</th><th>Expires</th><th></th></tr>${R.map(row).join("")}</table></div>` : empty("No resources yet.")}</div>`;
  }
  function resourceForm(r = {}) {
    return `<label>Title<input id="rf_title" value="${esc(r.title || "")}"></label>
      <div class="g2"><label>Kind${sel("rf_kind", RKIND, r.kind || "spec_sheet")}</label><label>Audience${sel("rf_aud", AUD, r.audience || "internal")}</label></div>
      <label>Link (https)<input id="rf_url" type="url" value="${esc(r.url || "")}" placeholder="https://"></label>
      <label>Description<textarea id="rf_desc" rows="3">${esc(r.description || "")}</textarea></label>
      <div class="g2"><label>Language code<input id="rf_lang" maxlength="2" value="${esc(r.language || "en")}"></label><label>Expires on<input id="rf_exp" type="date" value="${esc(r.expires_on || "")}"></label></div>
      <label>Variety ids (optional)<input id="rf_var" value="${esc((r.varieties || []).join(", "))}" placeholder="from data.js, comma separated"></label>
      <p id="rf_err" style="color:#9b2c2c;font-size:0.875rem"></p>
      <button class="btn dark" data-dc="rsave" data-id="${r.id || ""}">${r.id ? "Save and send to review" : "Add for review"}</button>`;
  }
  function readResource(id) {
    const g = x => ($(x)?.value || "").trim();
    return { id: id || "", title: g("#rf_title"), kind: g("#rf_kind"), audience: g("#rf_aud"), url: g("#rf_url"), description: g("#rf_desc"), language: g("#rf_lang").toLowerCase() || "en", expires_on: g("#rf_exp"),
      varieties: g("#rf_var").split(",").map(s => s.trim()).filter(Boolean) };
  }

  /* ------------------------------------------------ pan-India reach plan */
  const inr = n => "₹" + Number(n).toLocaleString("en-IN");
  const range = (a, b) => a === b ? inr(a) : `${inr(a)} – ${inr(b)}`;
  function fill(t, src) {
    let site = (CF.site && (CF.site.customDomain ? "https://" + CF.site.customDomain + "/" : CF.site.publicUrl)) || "";
    if (src && site) site += "?src=" + src;
    return String(t).replace(/\{brand\}/g, CF.brand || "Takoyama Plant Science").replace(/\{site\}/g, site).replace(/\{whatsapp\}/g, CF.whatsapp ? "+" + CF.whatsapp : "")
      .replace(/\{email\}/g, CF.email || "").replace(/\{instagram\}/g, CF.instagram ? "instagram.com/" + CF.instagram : "our Instagram page");
  }
  function growth() {
    const C = D.contacts.filter(c => c.status !== "rejected");
    const zoneCount = z => C.filter(c => c.zone === z).length, zoneVer = z => C.filter(c => c.zone === z && c.status === "verified").length;
    const src = A.S.leads.reduce((o, l) => { const s = l.details?.src || "direct"; o[s] = (o[s] || 0) + 1; return o; }, {});
    const stages = (G.stages || []).map((s, i) => `<div class="card" style="margin-bottom:10px"><div style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;align-items:baseline"><h3 style="margin:0">Stage ${i}: ${esc(s.name)}</h3><span>${pill(s.when || "")} ${pill("Estimate " + range(s.budget[0], s.budget[1]) + (s.per ? " " + s.per : ""), "new")}</span></div>
      <p style="margin:8px 0;font-size:0.875rem">${esc(s.goal || "")}</p>${(s.zones || []).length ? `<p style="margin:0 0 6px;font-size:0.8125rem;color:var(--mute)">Zones: ${s.zones.map(z => `${esc(ZONE[z] || z)} (${zoneVer(z)} verified / ${zoneCount(z)} contacts)`).join(" · ")}</p>` : ""}
      <ul style="margin:0;padding-left:18px;font-size:0.875rem">${(s.steps || []).map(x => `<li>${esc(x)}</li>`).join("")}</ul>${s.gate ? `<p style="margin:8px 0 0;font-size:0.8125rem"><b>Move on when:</b> ${esc(s.gate)}</p>` : ""}</div>`).join("");
    const costs = (G.costs || []).map(c => `<tr><td>${esc(c.item)}</td><td>${esc(c.rate)}</td><td><small>${esc(c.source || "")}</small></td></tr>`).join("");
    const T = G.templates || [], t = T[D.tpl] || null;
    return `${notice()}<div class="banner"><b>Planning estimates, not quotes.</b> Every amount here is a range to plan with. Check the provider's own price page on the day you spend, and start each stage small. Edit stages and amounts in <code>config.js</code> under <code>growth</code>. Overall status: <a href="../progress/">build progress page</a>.</div>
    <div class="kpis">${k(C.length, "contacts in the directory", 1)}${Object.entries(ZONE).filter(([z]) => z !== "other").map(([z, l]) => k(zoneCount(z), l)).join("")}</div>
    ${stages || empty("No stages set in config.js.")}
    <div class="row2"><div class="card"><h3>Cost references</h3>${costs ? `<div class="scroll"><table><tr><th>Item</th><th>Rate</th><th>Checked</th></tr>${costs}</table></div>` : empty("None set.")}</div>
      <div class="card"><h3>Enquiries by source</h3><p style="font-size:0.8125rem;color:var(--mute);margin-top:0">From links that carry <code>?src=</code>, for example <code>?src=instagram</code> in the Instagram bio.</p>${Object.keys(src).length ? `<div class="bars">${Object.entries(src).sort((a, b) => b[1] - a[1]).map(([s, n]) => `<div class="bar"><span>${esc(s)}</span><span class="t"><i style="width:${n / Math.max(...Object.values(src)) * 100}%"></i></span><b>${n}</b></div>`).join("")}</div>` : empty("No enquiries yet.")}</div></div>
    <div class="card"><h3>Messages for the team</h3><p style="font-size:0.875rem;margin-top:0">Ready-made WhatsApp messages to connect with people across India and to explain payment. Send only to people who agreed to hear from Takoyama. A payment link is sent only after the owner approves it in the Approval centre.</p>
      <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px">${T.map((x, i) => `<button class="btn ${i === D.tpl ? "dark" : ""}" data-dc="tpl" data-id="${i}">${esc(x.name)}</button>`).join("")}</div>
      ${t ? `<textarea id="tpltext" rows="9" readonly>${esc(fill(t.text))}</textarea><div style="display:flex;gap:8px;margin-top:8px;flex-wrap:wrap"><button class="btn gold" data-dc="tplcopy">Copy message</button><small style="color:var(--mute);align-self:center">${esc(t.note || "")}</small></div>` : empty("No templates in config.js.")}</div>
    ${prCard()}`;
  }
  /* PR messages in the Director's name, by channel and language (config.js prMessages). */
  function prCard() {
    const PR = SETS[D.pr.set][1];
    if (!SETS.pr[1].length && !SETS.client[1].length) return "";
    const list = PR.filter(m => m.channel === D.pr.ch), m = list[D.pr.i] || list[0];
    const txt = m ? fill(m[D.pr.lang] || m.en, m.channel) : "";
    return `<div class="card" style="margin-top:12px"><h3>Ready messages for WhatsApp, Facebook and Instagram</h3>
      <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:8px">${Object.entries(SETS).map(([k, [l, arr]]) => `<button class="btn ${D.pr.set === k ? "dark" : ""}" data-dc="prset" data-id="${k}">${esc(l)} (${arr.length})</button>`).join("")}</div>
      <p style="font-size:0.875rem;margin-top:0">${D.pr.set === "pr" ? "Professional messages in the Director's name for the PR team" : "Friendly messages for growers, dealers and distributors"}, in English and Hindi. Fill in or delete anything in [square brackets] before sending. Post or send only from the company's own accounts, to people who agreed to hear from Takoyama; mark paid posts as paid partnerships.</p>
      <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:8px">${Object.entries(CH).map(([k, l]) => `<button class="btn ${D.pr.ch === k ? "dark" : ""}" data-dc="prch" data-id="${k}">${l} (${PR.filter(x => x.channel === k).length})</button>`).join("")}
        <span style="flex:1"></span><button class="btn ${D.pr.lang === "en" ? "gold" : ""}" data-dc="prlang" data-id="en">English</button><button class="btn ${D.pr.lang === "hi" ? "gold" : ""}" data-dc="prlang" data-id="hi" lang="hi">हिन्दी</button></div>
      <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px">${list.map((x, i) => `<button class="btn ${x === m ? "dark" : ""}" data-dc="prmsg" data-id="${i}">${esc(x.name)}</button>`).join("")}</div>
      ${m ? `<textarea id="prtext" rows="12" readonly lang="${D.pr.lang}">${esc(txt)}</textarea><div style="display:flex;gap:8px;margin-top:8px;flex-wrap:wrap"><button class="btn gold" data-dc="prcopy">Copy message</button><small style="color:var(--mute);align-self:center">${esc(m.note || "")}</small></div>` : empty("No messages for this channel.")}</div>`;
  }

  /* ------------------------------------------------ modal and clicks */
  function modal() {
    if (!D.modal) return "";
    return `<div class="drawer on"><div class="s" data-dc="close"></div><div class="p"><div style="display:flex;justify-content:space-between;align-items:center"><h2 style="font-size:1.75rem">${esc(D.modal.title)}</h2><button class="btn" data-dc="close">Close</button></div>${D.modal.body}</div></div>`;
  }
  const open = (title, body) => { D.modal = { title, body }; A.draw(); };
  const byId = (list, id) => list.find(x => String(x.id) === String(id));

  async function click(e) {
    const b = e.target.closest("[data-dc]"); if (!b) return false;
    const c = b.dataset.dc, id = b.dataset.id;
    if (c === "close") { D.modal = null; A.draw(); return true; }
    if (c === "cnew") { open("Add contact", contactForm()); return true; }
    if (c === "cedit") { open("Edit contact", contactForm(byId(D.contacts, id))); return true; }
    if (c === "ccsv") { download(`takoyama-contacts-${today()}.csv`, contactsCsv(filtered())); return true; }
    if (c === "csave") {
      const p = readContact(id), err = checkContact(p);
      if (err) { $("#cf_err").textContent = err; return true; }
      const dup = dupes(p);
      if (dup.length && !b.dataset.ok) { $("#cf_dup").textContent = `Possible duplicate: ${dup.map(x => x.name).join(", ")}. Press the button again to save anyway.`; b.dataset.ok = "1"; return true; }
      D.modal = null;
      if (demo()) {
        const o = id ? byId(D.contacts, id) : null;
        if (o) Object.assign(o, p, { status: o.status === "verified" && (p.mobile !== o.mobile || p.name !== o.name) ? "under_review" : o.status });
        else D.contacts.unshift({ ...p, id: Date.now(), status: "under_review", created_by: me(), created_at: new Date().toISOString() });
        D.msg = "Saved in this preview only. It now waits for another team member to verify it."; A.draw(); return true;
      }
      await rpc("save_contact", { p }); return true;
    }
    if (c === "cver" || c === "crej") {
      const note = c === "crej" ? prompt("Why is this contact rejected?") : prompt("Optional note (how you verified)") ?? "";
      if (c === "crej" && !note) return true;
      if (demo()) { const o = byId(D.contacts, id); o.status = c === "cver" ? "verified" : "rejected"; o.review_note = note; D.msg = "Updated (preview)."; A.draw(); return true; }
      await rpc("review_contact", { p_id: +id, p_decision: c === "cver" ? "verified" : "rejected", p_note: note }); return true;
    }
    if (c === "ctouch") {
      const next = prompt("Next step (leave empty if none)") ?? null; if (next === null) return true;
      const on = next ? (prompt("Next step on (YYYY-MM-DD)", new Date(Date.now() + 7 * 864e5).toISOString().slice(0, 10)) || null) : null;
      if (on && !/^\d{4}-\d{2}-\d{2}$/.test(on)) { D.msg = "Use the date format YYYY-MM-DD."; A.draw(); return true; }
      if (demo()) { Object.assign(byId(D.contacts, id), { last_contacted_on: today(), next_action: next || null, next_action_on: on }); D.msg = "Logged (preview)."; A.draw(); return true; }
      await rpc("log_contact_touch", { p_id: +id, p_next_on: on, p_next: next }); return true;
    }
    if (c === "cerase") {
      const o = byId(D.contacts, id); if (!o) return true;
      const reason = prompt(`Erase all details of ${o.name}? This cannot be undone. Type the reason (for example: the person asked).`);
      if (!reason) return true;
      if (demo()) { D.contacts = D.contacts.filter(x => x !== o); D.msg = "Erased (preview)."; A.draw(); return true; }
      await rpc("erase_contact", { p_id: +id, p_reason: reason }); return true;
    }
    if (c === "rnew") { open("Add resource", resourceForm()); return true; }
    if (c === "redit") { open("Edit resource", resourceForm(byId(D.resources, id))); return true; }
    if (c === "rsave") {
      const p = readResource(id);
      if (p.title.length < 3) { $("#rf_err").textContent = "Add a title."; return true; }
      if (!/^https:\/\/\S+$/.test(p.url)) { $("#rf_err").textContent = "Use an https:// link."; return true; }
      if (!/^[a-z]{2}$/.test(p.language)) { $("#rf_err").textContent = "Language: two letters, for example en or hi."; return true; }
      D.modal = null;
      if (demo()) { const o = id ? byId(D.resources, id) : null; if (o) Object.assign(o, p, { status: "in_review", version: o.version + 1, author: "demo-crm" }); else D.resources.unshift({ ...p, id: Date.now(), status: "in_review", version: 1, author: "demo-crm", created_at: new Date().toISOString() }); D.msg = "Saved in this preview only. It waits for a reviewer."; A.draw(); return true; }
      await rpc("save_resource", { p }); return true;
    }
    if (c === "rok" || c === "rno" || c === "rarc") {
      const dec = { rok: "approved", rno: "rejected", rarc: "archived" }[c], note = c === "rno" ? prompt("Why is it rejected?") : "";
      if (c === "rno" && !note) return true;
      if (demo()) { byId(D.resources, id).status = dec; D.msg = "Updated (preview)."; A.draw(); return true; }
      await rpc("review_resource", { p_id: +id, p_decision: dec, p_note: note }); return true;
    }
    if (c === "tpl") { D.tpl = +id; A.draw(); return true; }
    if (c === "prset") { D.pr.set = id; D.pr.i = 0; A.draw(); return true; }
    if (c === "prch") { D.pr.ch = id; D.pr.i = 0; A.draw(); return true; }
    if (c === "prlang") { D.pr.lang = id; A.draw(); return true; }
    if (c === "prmsg") { D.pr.i = +id; A.draw(); return true; }
    if (c === "prcopy") { const t = $("#prtext"); try { await navigator.clipboard.writeText(t.value); D.msg = "Copied. Check the details and fill any [brackets] before posting or sending."; } catch (_) { t.select(); D.msg = "Select all and copy the message."; } A.draw(); return true; }
    if (c === "tplcopy") { const t = $("#tpltext"); try { await navigator.clipboard.writeText(t.value); D.msg = "Copied. Paste it in WhatsApp and check the details before sending."; } catch (_) { t.select(); D.msg = "Select all and copy the message."; } A.draw(); return true; }
    return false;
  }

  document.addEventListener("input", e => { if (e.target.id === "dq") { D.f.q = e.target.value; const p = e.target.selectionStart; A.draw(); $("#dq").focus(); $("#dq").setSelectionRange(p, p); } });
  document.addEventListener("change", e => {
    const m = { dk: "kind", dz: "zone", ds2: "status" }[e.target.id]; if (m) { D.f[m] = e.target.value; A.draw(); }
    if (e.target.id === "cf_state" && !$("#cf_zone").value) $("#cf_zone").value = ZONE_OF(e.target.value) || "other";
  });

  const VIEWS = { contacts: ["Contacts directory", contacts], review: ["Review queue", review], resources: ["Resource library", resources], growth: ["Pan-India reach plan", growth] };
  window.DIR = {
    has: v => v in VIEWS, title: v => VIEWS[v]?.[0], view: v => { const html = VIEWS[v][1](); D.msg = ""; return html; }, modal, click, load,
    nav: () => [["contacts", "Contacts"], ["review", "Review queue", D.contacts.filter(c => c.status === "under_review").length + D.resources.filter(r => r.status === "in_review").length], ["resources", "Resources"], ["growth", "Reach plan"]],
  };
})();
