/* Takoyama dashboard: Contacts & resources.
   One place for dealers, distributors, FPOs, large farmers, retailers, institutions,
   creators, agencies, vendors, offices and documents. Records are added by the team,
   checked ("scrutinised") by a DIFFERENT team member, and every call, visit or note is kept.
   All writes go through supabase/directory.sql functions, which re-check role and
   maker-checker on the server. */
(() => {
  const A = window.ADM, { esc, fmtD } = A;
  const $ = s => document.querySelector(s);
  const KIND = { dealer: "Dealer", distributor: "Distributor", fpo: "FPO", large_farmer: "Large farmer", retailer: "Retailer", institution: "Institution",
    creator: "Creator / influencer", agency: "Agency", vendor: "Vendor / supplier", office: "Office", resource: "Document / resource" };
  const ST = { new: "New", verifying: "Awaiting check", verified: "Verified", rejected: "Rejected", archived: "Archived" };
  const ACT = { call: "Call", visit: "Visit", whatsapp: "WhatsApp", email: "Email", meeting: "Meeting", note: "Note" };
  const D = { rows: [], log: [], f: { q: "", kind: "", st: "", state: "", due: false }, modal: null, msg: "", open: null };
  const role = () => A.S.me?.role;
  const can = (...r) => r.includes(role());
  const demo = () => A.S.demo;
  const today = () => new Date().toISOString().slice(0, 10);
  const digits = s => String(s || "").replace(/\D/g, "").slice(-10);

  function sample() {
    const d = n => new Date(Date.now() - n * 864e5).toISOString();
    const R = (id, kind, name, org, state, district, crops, status, extra = {}) => ({ id, kind, name, org, state, district, crops, tags: [], status,
      phone: "98XXXXXX" + (10 + id), consent_marketing: id % 2 === 0, created_by: "demo-sales", created_at: d(id * 3), updated_at: d(id), source: "Sample record", ...extra });
    D.rows = [
      R(1, "dealer", "Sample: Karnal Agro Inputs", "Sample shop", "Haryana", "Karnal", ["Carrot", "Tomato"], "verified", { verify_note: "Called, shop seen", next_action: "Share rabi price list", next_action_on: today() }),
      R(2, "large_farmer", "Sample: progressive grower", "", "Punjab", "Ludhiana", ["Cauliflower"], "verifying"),
      R(3, "fpo", "Sample: district FPO", "Farmer producer organisation", "Uttar Pradesh", "Bareilly", ["Onion", "Peas"], "new", { next_action: "Field demo proposal", next_action_on: d(-3).slice(0, 10) }),
      R(4, "distributor", "Sample: Saurashtra distributor", "Sample traders", "Gujarat", "Rajkot", ["Water melon", "Musk melon"], "verifying"),
      R(5, "creator", "Sample: Hindi farming channel", "", "Uttar Pradesh", "", ["Tomato"], "new", { url: "https://example.com", phone: null, tags: ["Instagram", "YouTube"] }),
      R(6, "agency", "Sample: performance ads agency", "", "Karnataka", "Bengaluru", [], "new", { phone: null }),
      R(7, "office", "Head office", "Takoyama Plant Science Japan Pvt. Ltd.", "Delhi", "North West Delhi", [], "verified", { pin: "110033", public_office: true, phone: null, verify_note: "Company letterhead" }),
      R(8, "dealer", "Sample: duplicate entry", "", "Haryana", "Karnal", [], "new", { phone: "98XXXXXX11" }),
    ];
    D.log = [{ contact_id: 1, at: d(1), action: "call", note: "Interested in carrot and tomato for rabi" }, { contact_id: 1, at: d(2), action: "verified", note: "Called, shop seen" }];
  }
  async function load() {
    if (demo()) return sample();
    const [r, l] = await Promise.all([A.sb.from("directory").select("*").order("updated_at", { ascending: false }).limit(2000),
      A.sb.from("directory_log").select("*").order("at", { ascending: false }).limit(3000)]);
    D.rows = r.data || []; D.log = l.data || [];
  }
  async function rpc(fn, args, ok = "Done.") {
    if (demo()) { D.msg = "Preview only: in the live dashboard this runs the secured server function " + fn + "()."; A.draw(); return null; }
    const { data, error } = await A.sb.rpc(fn, args);
    if (error) { D.msg = "Not done: " + error.message; A.draw(); return null; }
    D.msg = ok; await load(); A.draw(); return data ?? true;
  }

  const pill = (t, c = "") => `<span class="pill ${c}">${esc(t)}</span>`;
  const stPill = s => pill(ST[s] || s, s === "verified" ? "converted" : s === "rejected" ? "high" : s === "verifying" ? "urgent" : "");
  const dupes = () => {
    const m = new Map();
    D.rows.filter(r => r.status !== "archived").forEach(r => [String(r.phone || "").replace(/[\s+-]/g, "").slice(-10), (r.email || "").toLowerCase()].filter(k => k && k.length >= 6).forEach(k => m.set(k, (m.get(k) || []).concat(r.id))));
    const s = new Set(); m.forEach(ids => { if (ids.length > 1) ids.forEach(i => s.add(i)); }); return s;
  };
  const notice = () => D.msg ? `<div class="banner" style="background:#eef4ec;border-color:#cfe0c9;color:#234a2e">${esc(D.msg)}</div>` : "";

  function view() {
    const f = D.f, dup = dupes(), t = today();
    const act = D.rows.filter(r => r.status !== "archived");
    const rows = D.rows.filter(r => (!f.kind || r.kind === f.kind) && (f.st ? r.status === f.st : r.status !== "archived") && (!f.state || r.state === f.state)
      && (!f.due || (r.next_action_on && r.next_action_on <= t))
      && (!f.q || [r.name, r.org, r.district, r.state, (r.crops || []).join(" "), (r.tags || []).join(" "), r.phone, r.email].join(" ").toLowerCase().includes(f.q.toLowerCase())));
    const states = [...new Set(D.rows.map(r => r.state).filter(Boolean))].sort();
    const k = (n, l, hl) => `<div class="kpi ${hl ? "hl" : ""}"><b>${n}</b><span>${l}</span></div>`;
    const byKind = Object.keys(KIND).map(x => [x, act.filter(r => r.kind === x).length]).filter(x => x[1]);
    return `${notice()}<div class="kpis">${k(act.length, "active contacts and resources", 1)}${k(act.filter(r => r.status === "verified").length, "verified")}${k(act.filter(r => r.status === "verifying").length, "awaiting a second check")}${k(act.filter(r => r.next_action_on && r.next_action_on <= t).length, "follow-ups due")}${k(dup.size, "possible duplicates")}</div>
    <div class="card" style="margin-bottom:12px"><div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center">
      <input id="dq" placeholder="Search name, crop, district, phone…" value="${esc(f.q)}" style="flex:2 1 220px">
      <select id="dk" style="flex:1 1 150px"><option value="">All types</option>${Object.entries(KIND).map(([a, b]) => `<option value="${a}" ${f.kind === a ? "selected" : ""}>${b}</option>`).join("")}</select>
      <select id="ds" style="flex:1 1 140px"><option value="">Active (not archived)</option>${Object.entries(ST).map(([a, b]) => `<option value="${a}" ${f.st === a ? "selected" : ""}>${b}</option>`).join("")}</select>
      <select id="dst" style="flex:1 1 140px"><option value="">All states</option>${states.map(s => `<option ${f.state === s ? "selected" : ""}>${esc(s)}</option>`).join("")}</select>
      <label style="display:flex;gap:6px;align-items:center;white-space:nowrap"><input type="checkbox" id="ddue" ${f.due ? "checked" : ""} style="width:auto;min-height:0"> Follow-ups due</label>
      ${can("owner", "ceo", "sales", "regional", "crm", "catalogue") ? `<button class="btn dark" data-d="new">Add contact or resource</button>` : ""}
      ${can("owner", "ceo", "sales") ? `<button class="btn" data-d="csv">Export CSV</button>` : ""}</div>
      <p style="font-size:0.8125rem;color:var(--mute);margin:10px 0 0">${byKind.map(([x, n]) => `${esc(KIND[x])} ${n}`).join(" · ") || "No records yet."} · A record counts as verified only after a different team member checks it.</p></div>
    <div class="card">${rows.length ? `<div class="scroll"><table><tr><th>Name</th><th>Type</th><th>Place</th><th>Crops / tags</th><th>Status</th><th>Next action</th></tr>
      ${rows.map(r => `<tr data-d="open" data-id="${r.id}" style="cursor:pointer"><td><b>${esc(r.name)}</b>${r.org ? `<br><small style="color:var(--mute)">${esc(r.org)}</small>` : ""}${dup.has(r.id) ? `<br>${pill("possible duplicate", "high")}` : ""}</td>
        <td>${esc(KIND[r.kind])}</td><td>${esc([r.district, r.state].filter(Boolean).join(", "))}</td><td>${esc([...(r.crops || []), ...(r.tags || [])].join(", "))}</td><td>${stPill(r.status)}</td>
        <td>${r.next_action ? `${esc(r.next_action)}<br><small style="color:${r.next_action_on && r.next_action_on <= t ? "#9b2c2c" : "var(--mute)"}">${esc(r.next_action_on || "")}</small>` : ""}</td></tr>`).join("")}</table></div>` : `<p style="color:var(--mute)">Nothing matches.</p>`}</div>`;
  }

  function detail(r) {
    const mine = demo() ? r.created_by === "demo-owner" : r.created_by === A.S.me?.id;
    const log = D.log.filter(l => l.contact_id === r.id);
    const wa = digits(r.whatsapp || r.phone);
    const field = (l, v) => v ? `<div style="display:grid;grid-template-columns:140px 1fr;gap:8px;padding:6px 0;border-bottom:1px solid var(--line)"><span style="color:var(--mute)">${l}</span><span>${v}</span></div>` : "";
    return `${stPill(r.status)} ${r.public_office ? pill("shown on website", "converted") : ""}
      <div style="margin:14px 0">${field("Type", esc(KIND[r.kind]))}${field("Organisation", esc(r.org))}${field("Phone", esc(r.phone))}${field("WhatsApp", esc(r.whatsapp))}${field("Email", esc(r.email))}
      ${field("Link", r.url ? `<a href="${esc(r.url)}" target="_blank" rel="noopener">${esc(r.url)}</a>` : "")}${field("Place", esc([r.district, r.state, r.pin].filter(Boolean).join(", ")))}
      ${field("Crops", esc((r.crops || []).join(", ")))}${field("Tags", esc((r.tags || []).join(", ")))}${field("Source", esc(r.source))}
      ${field("Promotional messages", r.consent_marketing ? "Consent recorded" + (r.consent_note ? " · " + esc(r.consent_note) : "") : "No consent: business replies only")}
      ${field("Assigned to", r.assigned_to ? esc(A.staffName(r.assigned_to)) : "")}${field("Next action", esc([r.next_action, r.next_action_on].filter(Boolean).join(" · ")))}
      ${field("Check", r.verify_note ? esc(r.verify_note) + (r.verified_at ? " · " + fmtD(r.verified_at) : "") : "")}${field("Notes", esc(r.notes))}</div>
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:14px">
        ${can("owner", "ceo", "sales", "regional", "crm", "catalogue") ? `<button class="btn" data-d="edit" data-id="${r.id}">Edit</button>` : ""}
        ${["new", "rejected"].includes(r.status) && can("owner", "ceo", "sales", "regional", "crm", "catalogue") ? `<button class="btn dark" data-d="submit" data-id="${r.id}">Send for a second check</button>` : ""}
        ${r.status === "verifying" && can("owner", "ceo", "sales", "crm") && !mine ? `<button class="btn dark" data-d="verify" data-id="${r.id}">Verify</button><button class="btn" data-d="reject" data-id="${r.id}">Reject</button>` : ""}
        ${r.status === "verifying" && mine ? `<small style="color:var(--mute);align-self:center">A different team member must check this record.</small>` : ""}
        ${wa.length === 10 ? `<a class="btn" href="https://wa.me/91${wa}" target="_blank" rel="noopener">Open WhatsApp</a>` : ""}
        ${r.status !== "archived" && can("owner", "ceo", "sales", "crm") ? `<button class="btn" data-d="archive" data-id="${r.id}">Archive</button>` : ""}</div>
      ${r.status === "verifying" && !mine ? `<label>How did you check it?<input id="dvn" placeholder="e.g. called and confirmed, shop visited, GST certificate seen"></label>` : ""}
      <h3 style="margin-top:18px">Activity</h3>
      <div style="display:flex;gap:8px;flex-wrap:wrap"><select id="dla" style="flex:0 0 140px">${Object.entries(ACT).map(([a, b]) => `<option value="${a}">${b}</option>`).join("")}</select><input id="dln" placeholder="What happened? Next step?" style="flex:1 1 200px"><button class="btn dark" data-d="log" data-id="${r.id}">Add</button></div>
      <ul style="list-style:none;padding:0;margin:12px 0">${log.map(l => `<li style="padding:8px 0;border-bottom:1px solid var(--line)"><small style="color:var(--mute)">${fmtD(l.at)} · ${esc(ACT[l.action] || l.action)}${l.by ? " · " + esc(A.staffName(l.by)) : ""}</small><br>${esc(l.note || "")}</li>`).join("") || `<li style="color:var(--mute)">No activity yet.</li>`}</ul>
      <p style="font-size:0.8125rem;color:var(--mute)">Send promotional messages only to contacts with recorded consent. Business replies to someone who contacted you are fine. History cannot be deleted.</p>`;
  }

  function form(r = {}) {
    const v = x => esc(r[x] ?? "");
    const staff = A.S.staff || [];
    return `<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:10px">
      <label>Type<select id="dx_fk">${Object.entries(KIND).map(([a, b]) => `<option value="${a}" ${r.kind === a ? "selected" : ""}>${b}</option>`).join("")}</select></label>
      <label>Name<input id="dx_fn" value="${v("name")}" required></label><label>Organisation / firm<input id="dx_fo" value="${v("org")}"></label>
      <label>Phone<input id="dx_fp" value="${v("phone")}" inputmode="tel" placeholder="10-digit mobile"></label><label>WhatsApp (if different)<input id="dx_fw" value="${v("whatsapp")}" inputmode="tel"></label>
      <label>Email<input id="dx_fe" value="${v("email")}" type="email"></label><label>Link (https://)<input id="dx_fu" value="${v("url")}" placeholder="Instagram, YouTube, website, document"></label>
      <label>State<input id="dx_fs" value="${v("state")}" list="dstates"></label><label>District<input id="dx_fd" value="${v("district")}"></label><label>PIN code<input id="dx_fpin" value="${v("pin")}" inputmode="numeric" maxlength="6"></label>
      <label>Crops (comma separated)<input id="dx_fc" value="${esc((r.crops || []).join(", "))}"></label><label>Tags (comma separated)<input id="dx_ft" value="${esc((r.tags || []).join(", "))}" placeholder="e.g. Instagram, kisan mela 2027"></label>
      <label>Source<input id="dx_fsrc" value="${v("source")}" placeholder="How did we get this contact?"></label>
      <label>Assigned to<select id="dx_fa"><option value="">Unassigned</option>${staff.map(s => `<option value="${s.id}" ${r.assigned_to === s.id ? "selected" : ""}>${esc(s.name)}</option>`).join("")}</select></label>
      <label>Next action<input id="dx_fna" value="${v("next_action")}"></label><label>By date<input id="dx_fnd" type="date" value="${v("next_action_on")}"></label></div>
      <label style="display:flex;gap:8px;align-items:center;margin-top:10px"><input type="checkbox" id="dx_fcm" ${r.consent_marketing ? "checked" : ""} style="width:auto;min-height:0"> They agreed to receive promotional messages</label>
      <label>How consent was given<input id="dx_fcn" value="${v("consent_note")}" placeholder="e.g. ticked the form, said yes at the stall on 12 Jan"></label>
      <label style="display:flex;gap:8px;align-items:center;margin-top:10px"><input type="checkbox" id="dx_fpo" ${r.public_office ? "checked" : ""} style="width:auto;min-height:0"> Office: show on the website once verified</label>
      <label>Notes<textarea id="dx_fno" rows="3">${v("notes")}</textarea></label>
      <datalist id="dstates">${["Delhi", "Haryana", "Punjab", "Uttar Pradesh", "Rajasthan", "Uttarakhand", "Himachal Pradesh", "Gujarat", "Maharashtra", "Karnataka", "Assam", "Meghalaya", "Manipur", "Tripura", "Nagaland", "Mizoram", "Arunachal Pradesh", "Sikkim", "Madhya Pradesh", "Bihar", "West Bengal", "Tamil Nadu", "Andhra Pradesh", "Telangana", "Kerala", "Odisha"].map(s => `<option>${s}</option>`).join("")}</datalist>
      <p id="dx_ferr" style="color:#9b2c2c;font-size:0.875rem"></p>
      <button class="btn dark" data-d="save" data-id="${r.id || ""}">Save</button>
      ${r.status === "verified" ? `<p style="font-size:0.8125rem;color:var(--mute)">Changing the name, type, phone or email sends this record back for a second check.</p>` : ""}`;
  }
  function read(id) {
    const g = x => ($(x)?.value || "").trim(), list = x => g(x).split(",").map(s => s.trim()).filter(Boolean);
    return { id: id || "", kind: g("#dx_fk"), name: g("#dx_fn"), org: g("#dx_fo"), phone: g("#dx_fp"), whatsapp: g("#dx_fw"), email: g("#dx_fe"), url: g("#dx_fu"), state: g("#dx_fs"), district: g("#dx_fd"), pin: g("#dx_fpin"),
      crops: list("#dx_fc"), tags: list("#dx_ft"), source: g("#dx_fsrc"), assigned_to: g("#dx_fa"), next_action: g("#dx_fna"), next_action_on: g("#dx_fnd"),
      consent_marketing: $("#dx_fcm").checked, consent_note: g("#dx_fcn"), public_office: $("#dx_fpo").checked, notes: g("#dx_fno") };
  }
  function check(p) {
    if (p.name.length < 2) return "Add a name.";
    if (p.phone && !/^\+?[0-9 ]{10,16}$/.test(p.phone)) return "Phone: 10 digits (with optional +91).";
    if (p.whatsapp && !/^\+?[0-9 ]{10,16}$/.test(p.whatsapp)) return "WhatsApp: 10 digits (with optional +91).";
    if (p.email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(p.email)) return "Check the email address.";
    if (p.url && !/^https:\/\//.test(p.url)) return "Links must start with https://";
    if (p.pin && !/^[1-9]\d{5}$/.test(p.pin)) return "PIN code: 6 digits.";
    if (p.public_office && p.kind !== "office") return "Only an office can be shown on the website.";
    if (p.consent_marketing && !p.consent_note) return "Write how promotional consent was given.";
    return "";
  }
  const csv = rows => {
    const h = ["kind", "name", "org", "phone", "whatsapp", "email", "url", "state", "district", "pin", "crops", "tags", "source", "status", "consent_marketing", "next_action", "next_action_on"];
    const cell = v => { let s = Array.isArray(v) ? v.join("; ") : String(v ?? ""); if (/^[=+\-@]/.test(s)) s = "'" + s; return '"' + s.replace(/"/g, '""') + '"'; };
    return [h.join(","), ...rows.map(r => h.map(k => cell(r[k])).join(","))].join("\n");
  };

  function modal() {
    const m = D.modal; if (!m) return "";
    return `<div class="drawer on"><div class="s" data-d="close"></div><div class="p"><div style="display:flex;justify-content:space-between;align-items:center;gap:10px"><h2 style="font-size:1.6rem">${esc(m.title)}</h2><button class="btn" data-d="close">Close</button></div>${m.body()}</div></div>`;
  }
  const openM = (title, body) => { D.modal = { title, body }; A.draw(); };
  const row = id => D.rows.find(r => String(r.id) === String(id));

  async function click(e) {
    if (e.target.closest("[data-v]")) D.modal = null;
    const b = e.target.closest("[data-d]"); if (!b) return false;
    const c = b.dataset.d, id = b.dataset.id;
    if (c === "close") { D.modal = null; A.draw(); return true; }
    if (c === "new") { openM("Add contact or resource", () => form()); return true; }
    if (c === "open") { openM(row(id).name, () => detail(row(id))); return true; }
    if (c === "edit") { openM("Edit: " + row(id).name, () => form(row(id))); return true; }
    if (c === "save") {
      const p = read(id), err = check(p); if (err) { $("#dx_ferr").textContent = err; return true; }
      if (demo()) {
        const r = row(id), key = r && (r.name !== p.name || r.phone !== p.phone || r.email !== p.email || r.kind !== p.kind);
        const rec = { ...r, ...p, id: r?.id || Date.now(), status: r ? (key && r.status === "verified" ? "verifying" : r.status) : "new", created_by: r?.created_by || "demo-owner", updated_at: new Date().toISOString() };
        if (r) Object.assign(r, rec); else D.rows.unshift(rec);
        D.modal = null; D.msg = "Saved (preview only)." + (key && r?.status === "verified" ? " Key details changed, so it needs a second check again." : ""); A.draw(); return true;
      }
      D.modal = null; await rpc("save_contact", { p }, "Saved."); return true;
    }
    if (c === "submit") { if (demo()) { row(id).status = "verifying"; row(id).created_by = "demo-owner"; D.modal = null; D.msg = "Sent for a second check (preview)."; A.draw(); return true; } D.modal = null; await rpc("submit_contact", { p_id: Number(id) }, "Sent for a second check."); return true; }
    if (c === "verify" || c === "reject") {
      const note = ($("#dvn")?.value || "").trim(); if (!note) { $("#dvn").focus(); $("#dvn").placeholder = "Required: how did you check it?"; return true; }
      const dec = c === "verify" ? "verified" : "rejected";
      if (demo()) { Object.assign(row(id), { status: dec, verify_note: note, verified_at: new Date().toISOString() }); D.log.unshift({ contact_id: row(id).id, at: new Date().toISOString(), action: dec, note }); D.modal = null; D.msg = "Recorded (preview)."; A.draw(); return true; }
      D.modal = null; await rpc("verify_contact", { p_id: Number(id), p_decision: dec, p_note: note }, dec === "verified" ? "Verified." : "Rejected."); return true;
    }
    if (c === "log") {
      const note = ($("#dln")?.value || "").trim(), a = $("#dla").value; if (!note) { $("#dln").focus(); return true; }
      if (demo()) { D.log.unshift({ contact_id: row(id).id, at: new Date().toISOString(), action: a, note }); A.draw(); return true; }
      await rpc("log_contact", { p_id: Number(id), p_action: a, p_note: note }, "Added."); return true;
    }
    if (c === "archive") { if (demo()) { row(id).status = "archived"; D.modal = null; D.msg = "Archived (preview)."; A.draw(); return true; } D.modal = null; await rpc("archive_contact", { p_id: Number(id), p_reason: "Archived from dashboard" }, "Archived."); return true; }
    if (c === "csv") { const blob = new Blob([csv(D.rows.filter(r => r.status !== "archived"))], { type: "text/csv" }); const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "takoyama-contacts.csv"; a.click(); return true; }
    return false;
  }
  document.addEventListener("input", e => { if (e.target.id === "dq") { D.f.q = e.target.value; const p = e.target.selectionStart; A.draw(); $("#dq").focus(); $("#dq").setSelectionRange(p, p); } });
  document.addEventListener("change", e => { const m = { dk: "kind", ds: "st", dst: "state" }[e.target.id]; if (m) { D.f[m] = e.target.value; A.draw(); } if (e.target.id === "ddue") { D.f.due = e.target.checked; A.draw(); } });

  // Plug into the commerce module's view registry.
  const C = window.COM; if (!C) return;
  const base = { has: C.has, title: C.title, view: C.view, nav: C.nav, click: C.click, load: C.load, modal: C.modal };
  Object.assign(C, {
    has: v => v === "directory" || base.has(v),
    title: v => v === "directory" ? "Contacts & resources" : base.title(v),
    view: v => { if (v !== "directory") return base.view(v); const h = view(); D.msg = ""; return h; },
    nav: () => { const n = base.nav(), due = D.rows.filter(r => r.status === "verifying").length; n.splice(0, 0, ["directory", "Contacts & resources", due]); return n; },
    click: async e => (await click(e)) || base.click(e),
    load: async () => { await base.load(); await load(); },
    modal: () => modal() || base.modal(),
  });
})();
