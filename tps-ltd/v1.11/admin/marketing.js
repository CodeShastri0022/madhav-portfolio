/* Takoyama dashboard: Marketing.
   Campaign budgets need the owner's or director's approval (never the proposer's) before any spend is recorded.
   Spend entries are never edited; mistakes are fixed with a correcting entry.
   Results count only real records: enquiries that arrived through a campaign link, and orders whose payment the server verified.
   Creator links go active only after the paid post is confirmed as disclosed ("Paid partnership" / #ad).
   All writes go through supabase/marketing.sql functions, which re-check role and approvals. */
(() => {
  const A = window.ADM, { esc, fmtD } = A;
  const $ = s => document.querySelector(s);
  const role = () => A.S.me?.role;
  const can = (...r) => r.includes(role());
  const demo = () => A.S.demo;
  const meId = () => demo() ? "demo-me" : A.S.me?.id;
  const iso = d => d.toISOString().slice(0, 10);
  const D = { from: iso(new Date(Date.now() - 90 * 864e5)), to: iso(new Date()), camp: [], spend: [], links: [], creators: [], rep: null, modal: null, msg: "" };
  const CH = { meta: "Facebook / Instagram ads", google: "Google ads", youtube: "YouTube ads", instagram_creator: "Instagram creator", whatsapp: "WhatsApp broadcast", print: "Print / posters", kisan_mela: "Kisan mela", radio: "Radio", dealer_meet: "Dealer meet", other: "Other" };
  const SRC = { meta: ["facebook", "paid"], google: ["google", "cpc"], youtube: ["youtube", "paid"], instagram_creator: ["instagram", "creator"], whatsapp: ["whatsapp", "broadcast"], print: ["qr", "print"], kisan_mela: ["qr", "event"], radio: ["radio", "offline"], dealer_meet: ["qr", "dealer"], other: ["other", "other"] };
  const ST = { proposed: "Waiting for approval", approved: "Approved", rejected: "Rejected", paused: "Paused", closed: "Closed" };
  const inr = n => "₹" + Number(n || 0).toLocaleString("en-IN", { maximumFractionDigits: 0 });
  const pill = (t, c = "") => `<span class="pill ${c}">${esc(t)}</span>`;
  const k = (n, l, hl) => `<div class="kpi ${hl ? "hl" : ""}"><b>${n}</b><span>${l}</span></div>`;
  const notice = () => D.msg ? `<div class="banner" style="background:#eef4ec;border-color:#cfe0c9;color:#234a2e">${esc(D.msg)}</div>` : "";
  const site = () => new URL("../", location.href).href;
  const link = (camp, src, med, content) => { const u = new URL(site()); u.searchParams.set("utm_source", src); u.searchParams.set("utm_medium", med); u.searchParams.set("utm_campaign", camp); if (content) u.searchParams.set("utm_content", content); return u.href; };
  const cpq = (s, q) => q ? inr(s / q) : "–";
  const seeAll = () => can("owner", "ceo", "crm", "finance", "accounts", "auditor");

  /* ---------- data */
  function sample() {
    const t = new Date().toISOString();
    D.camp = [
      { code: "sample-rabi-creators", name: "Sample: Rabi creator reels", channel: "instagram_creator", states: ["Punjab"], crops: ["Carrot"], budget: 20000, status: "approved", proposed_by: "demo-editor", decided_by: "demo-owner", created_at: t },
      { code: "sample-mela-qr", name: "Sample: kisan mela QR posters", channel: "kisan_mela", states: ["Haryana"], crops: [], budget: 5000, status: "proposed", proposed_by: "demo-editor", created_at: t },
    ];
    D.spend = [{ id: 1, campaign: "sample-rabi-creators", spent_on: D.to, amount: 12000, state: "Punjab", crop: "Carrot", reference: "INV-sample", note: "Sample entry", entered_at: t }];
    D.creators = [{ id: 1, name: "Sample creator (not real)", status: "verified" }];
    D.links = [{ id: 1, contact_id: 1, campaign: "sample-rabi-creators", code: "sample-creator", paid: true, fee: 12000, disclosure_confirmed: true, status: "active" }];
    // Preview numbers only, to show the layout. The live view counts real enquiries and verified orders.
    D.rep = { by_campaign: [{ campaign: "sample-rabi-creators", spend: 12000, enquiries: 9, qualified: 4, verified_orders: 1 }, { campaign: "sample-mela-qr", spend: 0, enquiries: 0, qualified: 0, verified_orders: 0 }],
      by_state_crop: [{ state: "Punjab", crop: "Carrot", campaign: "sample-rabi-creators", enquiries: 9, qualified: 4 }, { state: "Haryana", crop: "(not given)", campaign: "(direct)", enquiries: 3, qualified: 1 }],
      spend_by_state_crop: [{ state: "Punjab", crop: "Carrot", campaign: "sample-rabi-creators", spend: 12000 }], direct: 3 };
  }
  async function load() {
    if (demo()) return sample();
    if (!seeAll()) { D.camp = []; return; }
    const [c, s, l, cr, r] = await Promise.all([
      A.sb.from("campaigns").select("*").order("created_at", { ascending: false }),
      A.sb.from("marketing_spend").select("*").order("spent_on", { ascending: false }).limit(5000),
      A.sb.from("creator_links").select("*").order("created_at", { ascending: false }),
      A.sb.from("directory").select("id,name,status,url").eq("kind", "creator").neq("status", "archived").order("name"),
      A.sb.rpc("marketing_report", { p_from: D.from, p_to: D.to })]);
    D.camp = c.data || []; D.spend = s.data || []; D.links = l.data || []; D.creators = cr.data || []; D.rep = r.data || null;
  }
  async function rpc(fn, args, ok) {
    const { data, error } = await A.sb.rpc(fn, args);
    if (error) { D.msg = "Not done: " + error.message; A.draw(); return null; }
    D.msg = ok; D.modal = null; await load(); A.draw(); return data ?? true;
  }
  const openM = (title, body) => { D.modal = { title, body }; A.draw(); };
  const modal = () => D.modal ? `<div class="drawer on"><div class="s" data-g="close"></div><div class="p"><div style="display:flex;justify-content:space-between;align-items:center;gap:10px"><h2 style="font-size:1.6rem">${esc(D.modal.title)}</h2><button class="btn" data-g="close">Close</button></div>${D.modal.body()}</div></div>` : "";

  /* ---------- view */
  function view() {
    if (!seeAll() && !demo()) return `<div class="card"><p>Marketing is visible to the owner, director, CRM, finance, accounts and auditor roles.</p></div>`;
    const R = D.rep || { by_campaign: [], by_state_crop: [], spend_by_state_crop: [], direct: 0 };
    const row = c => R.by_campaign.find(x => x.campaign === c.code) || { spend: 0, enquiries: 0, qualified: 0, verified_orders: 0 };
    const tot = R.by_campaign.reduce((a, x) => ({ s: a.s + Number(x.spend), e: a.e + x.enquiries, q: a.q + x.qualified, o: a.o + x.verified_orders }), { s: 0, e: 0, q: 0, o: 0 });
    const waiting = D.camp.filter(c => c.status === "proposed");
    const spendFor = (st, cr, cp) => R.spend_by_state_crop.filter(x => x.campaign === cp && (x.state === st || x.state === "(all)") && (x.crop === cr || x.crop === "(all)")).reduce((a, x) => a + Number(x.spend), 0);
    return `${notice()}${demo() ? `<div class="banner">Preview with sample numbers. The live view counts only real enquiries and server-verified orders.</div>` : ""}
    <div class="card" style="margin-bottom:12px;display:flex;gap:10px;flex-wrap:wrap;align-items:center">
      <label style="display:flex;gap:6px;align-items:center">From <input type="date" id="gx_from" value="${D.from}"></label><label style="display:flex;gap:6px;align-items:center">To <input type="date" id="gx_to" value="${D.to}"></label>
      ${can("owner", "ceo", "crm") ? `<button class="btn dark" data-g="cnew">Propose a campaign</button>` : ""}
      ${can("owner", "ceo", "crm", "finance", "accounts") ? `<button class="btn" data-g="snew">Record spend</button>` : ""}
      <button class="btn" data-g="builder">Make a tracking link</button></div>
    <div class="kpis">${k(inr(tot.s), "spent in this period", 1)}${k(tot.e, "enquiries from campaign links")}${k(tot.q, "qualified enquiries")}${k(cpq(tot.s, tot.q), "cost per qualified enquiry")}${k(tot.o, "orders with verified payment")}</div>
    ${waiting.length ? `<div class="banner">${waiting.length} campaign budget${waiting.length > 1 ? "s" : ""} waiting for approval. No money may be spent until the owner or director approves.</div>` : ""}
    <div class="card" style="margin-bottom:12px"><h3>Campaigns</h3>${D.camp.length ? `<div class="scroll"><table><tr><th>Campaign</th><th>Channel</th><th>Budget</th><th>Spent</th><th>Enquiries</th><th>Qualified</th><th>Cost / qualified</th><th>Verified orders</th><th>Status</th></tr>
      ${D.camp.map(c => { const r = row(c), all = D.spend.filter(s => s.campaign === c.code).reduce((a, s) => a + Number(s.amount), 0); return `<tr data-g="copen" data-id="${esc(c.code)}" style="cursor:pointer">
        <td><b>${esc(c.name)}</b><br><small style="color:var(--mute)">${esc(c.code)}${c.states?.length ? " · " + esc(c.states.join(", ")) : ""}${c.crops?.length ? " · " + esc(c.crops.join(", ")) : ""}</small></td>
        <td>${esc(CH[c.channel])}</td><td>${inr(c.budget)}</td><td>${inr(r.spend)}<br><small style="color:var(--mute)">${Math.round(all / Math.max(1, c.budget) * 100)}% of budget overall</small></td>
        <td>${r.enquiries}</td><td>${r.qualified}</td><td>${cpq(r.spend, r.qualified)}</td><td>${r.verified_orders}</td>
        <td>${pill(ST[c.status], c.status === "approved" ? "converted" : c.status === "proposed" ? "high" : "closed")}</td></tr>`; }).join("")}</table></div>` : `<p style="color:var(--mute)">No campaigns yet. Propose one; the owner or director approves the budget before any money is spent.</p>`}
      <p style="font-size:0.8125rem;color:var(--mute);margin:8px 0 0">Enquiries without a campaign link in this period: ${R.direct}. "Qualified" means the team reached the person and the enquiry moved forward (contacted, follow-up, meeting, discussion or converted).</p></div>
    <div class="card" style="margin-bottom:12px"><h3>By state and crop</h3>${R.by_state_crop.length ? `<div class="scroll"><table><tr><th>State</th><th>Crop</th><th>Campaign</th><th>Enquiries</th><th>Qualified</th><th>Spend recorded for this state and crop</th><th>Cost / qualified</th></tr>
      ${R.by_state_crop.sort((a, b) => b.enquiries - a.enquiries).map(x => { const s = x.campaign === "(direct)" ? 0 : spendFor(x.state, x.crop, x.campaign); return `<tr><td>${esc(x.state)}</td><td>${esc(x.crop)}</td><td>${esc(x.campaign)}</td><td>${x.enquiries}</td><td>${x.qualified}</td><td>${s ? inr(s) : "–"}</td><td>${s ? cpq(s, x.qualified) : "–"}</td></tr>`; }).join("")}</table></div>
      <p style="font-size:0.8125rem;color:var(--mute);margin:8px 0 0">Spend shows here only when it was recorded with a state and crop.</p>` : `<p style="color:var(--mute)">No enquiries in this period.</p>`}</div>
    <div class="card"><div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap"><h3>Creator tie-ups</h3>${can("owner", "ceo", "crm") ? `<button class="btn" data-g="lnew">Add a creator link</button>` : ""}</div>
      ${D.links.length ? `<div class="scroll"><table><tr><th>Creator</th><th>Campaign</th><th>Tracking link</th><th>Paid</th><th>Disclosed</th><th>Status</th></tr>
      ${D.links.map(l => { const c = D.camp.find(x => x.code === l.campaign), u = link(l.campaign, "instagram", "creator", l.code); return `<tr><td>${esc(D.creators.find(x => x.id === l.contact_id)?.name || "#" + l.contact_id)}</td><td>${esc(c?.name || l.campaign)}</td>
        <td><code style="font-size:0.75rem;word-break:break-all">${esc(u)}</code><br><button class="btn" data-g="copy" data-u="${esc(u)}">Copy link</button></td>
        <td>${l.paid ? inr(l.fee) : "No"}</td><td>${l.paid ? (l.disclosure_confirmed ? pill("Yes", "converted") : pill("Not yet", "urgent")) : "Not needed"}</td><td>${esc(l.status)}</td></tr>`; }).join("")}</table></div>` : `<p style="color:var(--mute)">No creator links yet. First add the creator in Contacts &amp; resources (type: Creator) and get them verified.</p>`}
      <p style="font-size:0.8125rem;color:var(--mute);margin:8px 0 0">Every paid post must clearly say "Paid partnership with Takoyama" or #ad. Never pay for fake followers, fake reviews or invented farmer stories.</p></div>`;
  }

  const opts = (o, sel) => Object.entries(o).map(([a, b]) => `<option value="${a}" ${sel === a ? "selected" : ""}>${esc(b)}</option>`).join("");
  const campOpts = (filter, sel) => D.camp.filter(filter).map(c => `<option value="${esc(c.code)}" ${sel === c.code ? "selected" : ""}>${esc(c.name)} (${esc(c.code)})</option>`).join("");
  function cForm() {
    return `<div style="display:grid;gap:10px;margin-top:12px">
      <label>Name<input id="gx_n" maxlength="120" placeholder="Rabi carrots, Punjab creators"></label>
      <label>Code for links (lowercase, numbers, dashes)<input id="gx_c" maxlength="60" placeholder="rabi-punjab-carrot-26"></label>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px"><label>Channel<select id="gx_ch">${opts(CH, "meta")}</select></label><label>Budget (₹)<input id="gx_b" type="number" min="0" step="100"></label>
      <label>Starts<input id="gx_s" type="date"></label><label>Ends<input id="gx_e" type="date"></label></div>
      <label>States (comma separated)<input id="gx_st" placeholder="Punjab, Haryana"></label><label>Crops (comma separated)<input id="gx_cr" placeholder="Carrot"></label>
      <label>Plan (what, who, how long)<textarea id="gx_p" rows="3" maxlength="1000"></textarea></label>
      <p style="font-size:0.8125rem;color:var(--mute);margin:0">The owner or director approves the budget. You cannot approve your own proposal.</p>
      <p id="gx_err" style="color:#9b3a22;font-size:0.875rem;margin:0"></p><button class="btn dark" data-g="csave">Send for approval</button></div>`;
  }
  function sForm() {
    const open = D.camp.filter(c => ["approved", "paused", "closed"].includes(c.status));
    if (!open.length) return `<p style="margin-top:12px">No approved campaign yet. Spend can only be recorded against an approved budget.</p>`;
    return `<div style="display:grid;gap:10px;margin-top:12px"><label>Campaign<select id="sx_c">${campOpts(c => open.includes(c))}</select></label>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px"><label>Date<input id="sx_d" type="date" value="${D.to}"></label><label>Amount (₹, negative to correct)<input id="sx_a" type="number" step="1"></label>
      <label>State (optional)<input id="sx_s" maxlength="60"></label><label>Crop (optional)<input id="sx_cr" maxlength="60"></label></div>
      <label>Invoice or receipt number<input id="sx_r" maxlength="80"></label><label>Note (required)<input id="sx_n" maxlength="300"></label>
      <p style="font-size:0.8125rem;color:var(--mute);margin:0">Entries cannot be edited or deleted. If something is wrong, add a correcting entry with a minus amount.</p>
      <p id="sx_err" style="color:#9b3a22;font-size:0.875rem;margin:0"></p><button class="btn dark" data-g="ssave">Record</button></div>`;
  }
  function lForm() {
    const open = D.camp.filter(c => ["approved", "paused"].includes(c.status)), ver = D.creators.filter(c => c.status === "verified");
    if (!open.length || !ver.length) return `<p style="margin-top:12px">${!ver.length ? "Add the creator in Contacts &amp; resources (type: Creator) and get the entry verified first. " : ""}${!open.length ? "An approved campaign is needed first." : ""}</p>`;
    return `<div style="display:grid;gap:10px;margin-top:12px"><label>Creator<select id="lx_ct">${ver.map(c => `<option value="${c.id}">${esc(c.name)}</option>`).join("")}</select></label>
      <label>Campaign<select id="lx_c">${campOpts(c => open.includes(c))}</select></label><label>Short code for the link<input id="lx_k" maxlength="40" placeholder="kisan-raj"></label>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px"><label style="display:flex;gap:6px;align-items:center"><input type="checkbox" id="lx_paid" checked style="width:auto;min-height:0"> Paid post</label><label>Fee (₹)<input id="lx_f" type="number" min="0"></label></div>
      <label>Post link (after it is live)<input id="lx_u" placeholder="https://www.instagram.com/p/..."></label>
      <label style="display:flex;gap:8px;align-items:flex-start"><input type="checkbox" id="lx_disc" style="width:auto;min-height:0;margin-top:4px"><span>I checked the post: it clearly says "Paid partnership with Takoyama" or #ad.</span></label>
      <label>Status<select id="lx_s">${opts({ draft: "Draft", active: "Active", ended: "Ended" }, "draft")}</select></label>
      <p id="lx_err" style="color:#9b3a22;font-size:0.875rem;margin:0"></p><button class="btn dark" data-g="lsave">Save</button></div>`;
  }
  function builder() {
    return `<div style="display:grid;gap:10px;margin-top:12px"><label>Campaign<select id="bx_c">${campOpts(c => c.status !== "rejected")}<option value="">(type a code below)</option></select></label>
      <label>Or a code<input id="bx_k" placeholder="whatsapp-rabi-26"></label>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px"><label>Source<input id="bx_s" value="whatsapp"></label><label>Medium<input id="bx_m" value="broadcast"></label></div>
      <label>Content (optional, e.g. poster-a, creator code)<input id="bx_x"></label>
      <button class="btn dark" data-g="bmake">Make link</button><div id="bx_out"></div>
      <p style="font-size:0.8125rem;color:var(--mute);margin:0">Use one link per place (each poster, each WhatsApp group message, each creator), so the dashboard can tell which one brought enquiries. For posters and kisan melas, turn the link into a QR code.</p></div>`;
  }
  function cDetail(c) {
    const own = c.proposed_by === meId(), sp = D.spend.filter(s => s.campaign === c.code);
    return `<dl><dt>Channel</dt><dd>${esc(CH[c.channel])}</dd><dt>Budget</dt><dd>${inr(c.budget)}</dd><dt>Dates</dt><dd>${esc([c.starts_on, c.ends_on].filter(Boolean).join(" → "))}</dd>
      <dt>States · crops</dt><dd>${esc([(c.states || []).join(", "), (c.crops || []).join(", ")].filter(Boolean).join(" · "))}</dd><dt>Plan</dt><dd>${esc(c.plan || "")}</dd><dt>Status</dt><dd>${esc(ST[c.status])}${c.decision_note ? " · " + esc(c.decision_note) : ""}</dd></dl>
      ${c.status === "proposed" && can("owner", "ceo") && !own ? `<label>Decision note (required)<input id="cx_n" placeholder="e.g. Within this season's plan"></label><div style="display:flex;gap:8px;margin-top:8px"><button class="btn dark" data-g="capprove" data-id="${esc(c.code)}">Approve budget</button><button class="btn" data-g="creject" data-id="${esc(c.code)}">Reject</button></div>` : ""}
      ${c.status === "proposed" && own ? `<p style="font-size:0.8125rem;color:var(--mute)">You proposed this, so the owner or director (not you) must approve it.</p>` : ""}
      ${["approved", "paused"].includes(c.status) && can("owner", "ceo", "crm") ? `<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:10px">${c.status === "approved" ? `<button class="btn" data-g="cst" data-s="paused" data-id="${esc(c.code)}">Pause</button>` : can("owner", "ceo") ? `<button class="btn" data-g="cst" data-s="approved" data-id="${esc(c.code)}">Resume</button>` : ""}<button class="btn" data-g="cst" data-s="closed" data-id="${esc(c.code)}">Close</button></div>` : ""}
      <h3 style="margin-top:14px">Links for this campaign</h3>${Object.entries({ whatsapp: ["whatsapp", "broadcast"], instagram: ["instagram", "social"], facebook: ["facebook", "paid"], qr: ["qr", "print"] }).map(([n, [s, m]]) => { const u = link(c.code, s, m); return `<p style="font-size:0.8125rem;margin:6px 0"><b>${n}</b> <code style="word-break:break-all">${esc(u)}</code> <button class="btn" data-g="copy" data-u="${esc(u)}">Copy</button></p>`; }).join("")}
      <h3 style="margin-top:14px">Spend entries</h3>${sp.length ? `<div class="scroll"><table><tr><th>Date</th><th>Amount</th><th>State · crop</th><th>Receipt</th><th>Note</th></tr>${sp.map(s => `<tr><td>${esc(s.spent_on)}</td><td>${inr(s.amount)}</td><td>${esc([s.state, s.crop].filter(Boolean).join(" · "))}</td><td>${esc(s.reference || "")}</td><td>${esc(s.note)}</td></tr>`).join("")}</table></div>` : `<p style="color:var(--mute)">None yet.</p>`}`;
  }

  /* ---------- clicks */
  async function click(e) {
    if (e.target.closest("[data-v]") && !e.target.closest("[data-g]")) D.modal = null;
    const b = e.target.closest("[data-g]"); if (!b) return false;
    const c = b.dataset.g, id = b.dataset.id, camp = D.camp.find(x => x.code === id);
    const g = x => ($("#" + x)?.value || "").trim(), list = x => g(x).split(",").map(s => s.trim()).filter(Boolean);
    switch (c) {
      case "close": D.modal = null; A.draw(); return true;
      case "cnew": openM("Propose a campaign", cForm); return true;
      case "snew": openM("Record spend", sForm); return true;
      case "lnew": openM("Add a creator link", lForm); return true;
      case "builder": openM("Make a tracking link", builder); return true;
      case "copen": openM(camp.name, () => cDetail(D.camp.find(x => x.code === id))); return true;
      case "copy": try { await navigator.clipboard.writeText(b.dataset.u); b.textContent = "Copied"; } catch (_) { prompt("Copy this link:", b.dataset.u); } return true;
      case "bmake": {
        const code = (g("bx_k") || g("bx_c")).toLowerCase().replace(/[^a-z0-9._-]/g, "-"), s = g("bx_s").toLowerCase().replace(/[^a-z0-9._-]/g, "-"), m = g("bx_m").toLowerCase().replace(/[^a-z0-9._-]/g, "-");
        if (!code || !s || !m) { $("#bx_out").textContent = "Choose a campaign and fill source and medium."; return true; }
        const u = link(code, s, m, g("bx_x").toLowerCase().replace(/[^a-z0-9._-]/g, "-"));
        $("#bx_out").innerHTML = `<code style="word-break:break-all">${esc(u)}</code> <button class="btn" data-g="copy" data-u="${esc(u)}">Copy</button>`; return true;
      }
      case "csave": {
        const p = { name: g("gx_n"), code: g("gx_c").toLowerCase(), channel: g("gx_ch"), budget: Number(g("gx_b")), starts_on: g("gx_s"), ends_on: g("gx_e"), states: list("gx_st"), crops: list("gx_cr"), plan: g("gx_p") };
        const err = p.name.length < 3 ? "Add a name." : !/^[a-z0-9][a-z0-9._-]{2,59}$/.test(p.code) ? "Code: 3 to 60 lowercase letters, numbers or dashes." : D.camp.some(x => x.code === p.code) ? "That code is already used." : !(p.budget >= 0) || g("gx_b") === "" ? "Enter the budget." : p.starts_on && p.ends_on && p.ends_on < p.starts_on ? "End date is before the start." : "";
        if (err) { $("#gx_err").textContent = err; return true; }
        if (demo()) { D.camp.unshift({ ...p, status: "proposed", proposed_by: meId(), created_at: new Date().toISOString() }); D.modal = null; D.msg = "Sent for approval (preview)."; A.draw(); return true; }
        await rpc("propose_campaign", { p }, "Sent for approval. No money may be spent until the owner or director approves."); return true;
      }
      case "capprove": case "creject": {
        const note = g("cx_n"); if (note.length < 3) { $("#cx_n").focus(); $("#cx_n").placeholder = "Required"; return true; }
        const dec = c === "capprove" ? "approved" : "rejected";
        if (demo()) { Object.assign(camp, { status: dec, decision_note: note }); D.modal = null; D.msg = `Budget ${dec} (preview).`; A.draw(); return true; }
        await rpc("decide_campaign", { p_code: id, p_decision: dec, p_note: note }, dec === "approved" ? "Budget approved." : "Rejected."); return true;
      }
      case "cst": {
        const r = prompt("Reason (kept in the log):"); if (!r || r.trim().length < 3) return true;
        if (demo()) { camp.status = b.dataset.s; D.modal = null; D.msg = "Saved (preview)."; A.draw(); return true; }
        await rpc("set_campaign_status", { p_code: id, p_status: b.dataset.s, p_note: r.trim() }, "Saved."); return true;
      }
      case "ssave": {
        const p = { campaign: g("sx_c"), spent_on: g("sx_d"), amount: Number(g("sx_a")), state: g("sx_s"), crop: g("sx_cr"), reference: g("sx_r"), note: g("sx_n") };
        const cc = D.camp.find(x => x.code === p.campaign), used = D.spend.filter(s => s.campaign === p.campaign).reduce((a, s) => a + Number(s.amount), 0);
        const err = !p.amount ? "Enter an amount." : !p.spent_on ? "Choose the date." : p.note.length < 3 ? "Write a note." : p.amount > 0 && used + p.amount > cc.budget ? `This goes over the approved budget (${inr(used + p.amount)} of ${inr(cc.budget)}). Ask the owner to approve more first.` : used + p.amount < 0 ? "Correction is larger than the spend recorded." : "";
        if (err) { $("#sx_err").textContent = err; return true; }
        if (demo()) { D.spend.unshift({ id: Date.now(), ...p, entered_at: new Date().toISOString() }); D.modal = null; D.msg = "Recorded (preview)."; A.draw(); return true; }
        await rpc("record_spend", { p }, "Spend recorded."); return true;
      }
      case "lsave": {
        const p = { contact_id: Number(g("lx_ct")), campaign: g("lx_c"), code: g("lx_k").toLowerCase(), paid: $("#lx_paid").checked, fee: g("lx_f"), post_url: g("lx_u"), disclosure_confirmed: $("#lx_disc").checked, status: g("lx_s") };
        const err = !/^[a-z0-9][a-z0-9-]{2,40}$/.test(p.code) ? "Code: 3 to 40 lowercase letters, numbers or dashes." : p.post_url && !/^https:\/\//.test(p.post_url) ? "Post link must start with https://" : p.status === "active" && p.paid && !p.disclosure_confirmed ? "A paid post must say \"Paid partnership\" or #ad before the link goes active." : "";
        if (err) { $("#lx_err").textContent = err; return true; }
        if (demo()) { D.links.unshift({ id: Date.now(), ...p, fee: Number(p.fee) || null }); D.modal = null; D.msg = "Saved (preview)."; A.draw(); return true; }
        await rpc("save_creator_link", { p }, "Creator link saved."); return true;
      }
    }
    return false;
  }
  document.addEventListener("change", async e => {
    if (e.target.id === "gx_from" || e.target.id === "gx_to") { D[e.target.id === "gx_from" ? "from" : "to"] = e.target.value; if (!demo()) await load(); A.draw(); }
    if (e.target.id === "bx_c" && e.target.value) { const cc = D.camp.find(x => x.code === e.target.value); const [s, m] = SRC[cc?.channel] || ["other", "other"]; $("#bx_s").value = s; $("#bx_m").value = m; }
  });

  const C = window.COM; if (!C) return;
  const base = { has: C.has, title: C.title, view: C.view, nav: C.nav, click: C.click, load: C.load, modal: C.modal };
  Object.assign(C, {
    has: v => v === "marketing" || base.has(v),
    title: v => v === "marketing" ? "Marketing" : base.title(v),
    view: v => { if (v !== "marketing") return base.view(v); const h = view(); D.msg = ""; return h; },
    nav: () => { const n = base.nav(), i = n.findIndex(x => x[0] === "funnel"); n.splice(i >= 0 ? i + 1 : n.length, 0, ["marketing", "Marketing", D.camp.filter(c => c.status === "proposed").length]); return n; },
    click: async e => (await click(e)) || base.click(e),
    load: async () => { await base.load(); try { await load(); } catch (_) { D.camp = []; } },
    modal: () => modal() || base.modal(),
  });
})();
