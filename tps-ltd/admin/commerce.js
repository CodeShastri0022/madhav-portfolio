/* Takoyama secure commerce: approval centre, quotations and orders, payment control
   centre, catalogue quality review, security and access.
   Every money action calls a database function (supabase/commerce.sql) that re-checks
   role, maker-checker and MFA on the server. The buttons here are only a convenience. */
(() => {
  const A = window.ADM, { esc, fmtD } = A;
  const $ = s => document.querySelector(s);
  const inr = n => n == null ? "" : "₹" + Number(n).toLocaleString("en-IN", { maximumFractionDigits: 2 });
  const C = { quotes: [], approvals: [], orders: [], prs: [], txs: [], refunds: [], gateways: [], matrix: [], audit: [], aal: "aal1", factors: [], modal: null, msg: "", txf: { q: "", gw: "", st: "" } };
  const KIND = { quotation: "Quotation", advance: "Advance payment", refund: "Refund", order_confirm: "Order confirmation", gateway_change: "Gateway change", product_publish: "Catalogue update" };
  const ORD = { under_review: "Under commercial review", awaiting_team: "Awaiting team confirmation", awaiting_management: "Awaiting management approval", quotation_issued: "Quotation issued", advance_requested: "Advance payment requested", payment_pending_verification: "Payment verification pending", payment_verified: "Payment verified", confirmed: "Order confirmed", processing: "Processing", dispatched: "Dispatched", completed: "Completed", on_hold: "On hold", cancelled: "Cancelled" };
  const NEXT = { confirmed: "processing", processing: "dispatched", dispatched: "completed" };
  const role = () => A.S.me?.role;
  const can = (...r) => r.includes(role());
  const demo = () => A.S.demo;
  // data.js declares a top-level const, which is not a window property.
  const V = (() => { try { return Function("return typeof V !== \"undefined\" ? V : []")(); } catch (_) { return []; } })();

  /* ------------------------------------------------ sample data (preview only) */
  function sample() {
    const d = h => new Date(Date.now() - h * 36e5).toISOString();
    const me = "demo-sales", own = "demo-owner";
    C.quotes = [
      { id: 1, ref: "QT-7F3A21C9", customer: { name: "Patel Agro Centre", state: "Gujarat" }, items: [{ product_id: "wm-1", name: "Water melon (sample line)", qty: 50, unit: "kg", unit_price: 0 }], total: null, status: "approved", valid_until: "2027-01-02", created_at: d(30), prepared_by: me, revision: 1, payment_terms: "To be agreed" },
      { id: 2, ref: "QT-91B0E4D2", customer: { name: "Eastern Seeds Supply", state: "West Bengal" }, items: [{ product_id: "x", name: "Cabbage (sample line)", qty: 20, unit: "kg", unit_price: 0 }], total: null, status: "submitted", valid_until: "2027-01-05", created_at: d(5), prepared_by: me, revision: 1 },
    ];
    C.approvals = [
      { id: 11, kind: "quotation", subject_id: "2", amount: null, reason: "Quotation QT-91B0E4D2", requested_by: me, status: "pending", created_at: d(5), payload: { ref: "QT-91B0E4D2" } },
      { id: 12, kind: "advance", subject_id: "21", amount: null, reason: "Custom bulk lot needs procurement", requested_by: me, status: "pending", created_at: d(2), payload: { payment_ref: "PR-4C2D9A10", order_ref: "OR-5E61B7A3", percentage: 50, customer: { name: "Patel Agro Centre" } } },
    ];
    C.orders = [{ id: 31, ref: "OR-5E61B7A3", quotation_id: 1, status: "awaiting_management", advance_required: true, created_at: d(20) }];
    C.prs = [{ id: 21, ref: "PR-4C2D9A10", order_id: 31, amount: null, percentage: 50, status: "awaiting_approval", methods: ["bank_transfer"], due_date: "2026-12-28" }];
    C.txs = []; C.refunds = [];
    C.gateways = [
      { provider: "razorpay", display_name: "Razorpay", enabled: false, environment: "sandbox", integration_status: "not_connected", methods: ["upi", "card", "netbanking", "wallet"], public_key_id: null },
      { provider: "cashfree", display_name: "Cashfree Payments", enabled: false, environment: "sandbox", integration_status: "not_connected", methods: ["upi", "card", "netbanking", "wallet"], public_key_id: null },
      { provider: "payu", display_name: "PayU", enabled: false, environment: "sandbox", integration_status: "not_connected", methods: [] },
      { provider: "ccavenue", display_name: "CCAvenue", enabled: false, environment: "sandbox", integration_status: "not_connected", methods: [] },
      { provider: "bank_transfer", display_name: "Bank transfer (NEFT / RTGS / IMPS)", enabled: false, environment: "production", integration_status: "not_connected", methods: ["neft", "rtgs", "imps"] },
    ];
    C.matrix = [
      { kind: "quotation", min_amount: 0, max_amount: null, approver_roles: ["owner", "ceo", "sales"], approvers_required: 1, needs_mfa: false },
      { kind: "advance", min_amount: 0, max_amount: null, approver_roles: ["owner", "ceo"], approvers_required: 1, needs_mfa: true },
      { kind: "refund", min_amount: 0, max_amount: null, approver_roles: ["owner", "finance"], approvers_required: 1, needs_mfa: true },
      { kind: "order_confirm", min_amount: 0, max_amount: null, approver_roles: ["owner", "ceo", "sales"], approvers_required: 1, needs_mfa: false },
      { kind: "gateway_change", min_amount: 0, max_amount: null, approver_roles: ["owner"], approvers_required: 1, needs_mfa: true },
      { kind: "product_publish", min_amount: 0, max_amount: null, approver_roles: ["owner", "ceo", "catalogue"], approvers_required: 1, needs_mfa: false },
    ];
    C.audit = [
      { at: d(2), actor_role: "sales", entity: "approval", entity_id: "12", action: "requested" },
      { at: d(5), actor_role: "sales", entity: "quotation", entity_id: "2", action: "submitted" },
      { at: d(20), actor_role: "sales", entity: "order", entity_id: "31", action: "created" },
    ];
    C.me = own;
  }

  async function load() {
    if (demo()) return sample();
    const sb = A.sb, q = (t, o = "created_at") => sb.from(t).select("*").order(o, { ascending: false }).limit(500);
    const [qs, ap, od, pr, tx, rf, gw, mx, au, aal, fac] = await Promise.all([q("quotations"), q("approvals"), q("orders"), q("payment_requests"), q("transactions"), q("refunds"),
      sb.from("gateways").select("*"), sb.from("approval_matrix").select("*"), q("commerce_audit", "at"),
      sb.auth.mfa.getAuthenticatorAssuranceLevel(), sb.auth.mfa.listFactors()]);
    Object.assign(C, { quotes: qs.data || [], approvals: ap.data || [], orders: od.data || [], prs: pr.data || [], txs: tx.data || [], refunds: rf.data || [], gateways: gw.data || [], matrix: mx.data || [], audit: au.data || [] });
    C.aal = aal.data?.currentLevel || "aal1"; C.factors = fac.data?.totp || [];
    const { data: { user } } = await sb.auth.getUser(); C.me = user?.id;
  }

  /* ------------------------------------------------ helpers */
  const pill = (t, cls = "") => `<span class="pill ${cls}">${esc(t)}</span>`;
  const empty = t => `<p style="color:var(--mute)">${esc(t)}</p>`;
  const mfaBadge = () => demo() ? "" : C.aal === "aal2" ? pill("Two-step verified", "converted") : `<button class="btn" data-c="mfa">Verify with authenticator</button>`;
  const notice = () => C.msg ? `<div class="banner" style="background:#eef4ec;border-color:#cfe0c9;color:#234a2e">${esc(C.msg)}</div>` : "";
  async function rpc(fn, args) {
    if (demo()) { C.msg = "Preview only: in the live dashboard this runs the secured server function " + fn + "()."; A.draw(); return null; }
    const { data, error } = await A.sb.rpc(fn, args);
    if (error) { C.msg = "Not done: " + error.message; A.draw(); return null; }
    C.msg = "Done."; await load(); A.draw(); return data;
  }
  async function edge(fn, body) {
    if (demo()) { C.msg = "Preview only: this calls the " + fn + " server function."; A.draw(); return; }
    const { data, error } = await A.sb.functions.invoke(fn, { body });
    C.msg = error ? "Not done: " + (data?.error || error.message) : (data?.ok ? "Done." : (data?.error || "Done.")); await load(); A.draw();
  }
  const csv = rows => {
    const h = ["internal_ref", "gateway", "gateway_payment_id", "amount", "currency", "method", "status", "verified", "verified_via", "settlement_status", "reconciliation_status", "created_at"];
    const cell = v => { let s = String(v ?? ""); if (/^[=+\-@]/.test(s)) s = "'" + s; return '"' + s.replace(/"/g, '""') + '"'; }; // blocks spreadsheet formula injection
    return [h.join(","), ...rows.map(r => h.map(k => cell(r[k])).join(","))].join("\n");
  };

  /* ------------------------------------------------ views */
  function approvals() {
    const open = C.approvals.filter(a => ["pending", "more_info"].includes(a.status)), done = C.approvals.filter(a => !["pending", "more_info"].includes(a.status));
    const row = a => { const mine = a.requested_by === C.me && !demo(); const rule = C.matrix.find(m => m.kind === a.kind); const allowed = rule?.approver_roles.includes(role());
      return `<tr><td><b>${esc(KIND[a.kind])}</b><br><small style="color:var(--mute)">${esc(a.payload?.ref || a.payload?.payment_ref || a.subject_id)}${a.payload?.order_ref ? " · " + esc(a.payload.order_ref) : ""}</small></td>
      <td>${a.amount != null ? inr(a.amount) : "—"}${a.payload?.percentage ? `<br><small>${a.payload.percentage}% of quotation</small>` : ""}</td><td>${esc(a.reason || "")}</td><td>${fmtD(a.created_at)}</td>
      <td>${rule?.needs_mfa ? pill("MFA", "high") : ""} ${esc((rule?.approver_roles || []).map(r => A.ROLE[r]).join(", "))}</td>
      <td>${mine ? `<small>Your request. Another approver must decide.</small>` : allowed ? `<div style="display:flex;gap:6px;flex-wrap:wrap"><button class="btn dark" data-c="dec" data-id="${a.id}" data-d="approved">Approve</button><button class="btn" data-c="dec" data-id="${a.id}" data-d="changes_requested">Ask changes</button><button class="btn" data-c="dec" data-id="${a.id}" data-d="rejected">Reject</button></div>` : `<small>Not your approval</small>`}</td></tr>`; };
    return `${notice()}<div class="card" style="margin-bottom:12px;display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;align-items:center"><p style="margin:0;max-width:70ch">Every quotation, advance payment, refund and catalogue change waits here. Nobody can approve their own request, and money decisions need two-step verification. Each decision is saved with your name and time.</p>${mfaBadge()}</div>
      <h3 style="font-family:var(--serif);font-size:1.375rem;margin:8px 0">Waiting for a decision (${open.length})</h3>
      ${open.length ? `<div class="scroll"><table><tr><th>Request</th><th>Amount</th><th>Reason</th><th>Raised</th><th>Who can approve</th><th></th></tr>${open.map(row).join("")}</table></div>` : empty("Nothing is waiting.")}
      <h3 style="font-family:var(--serif);font-size:1.375rem;margin:20px 0 8px">Decided</h3>
      ${done.length ? `<div class="scroll"><table><tr><th>Request</th><th>Amount</th><th>Decision</th><th>When</th><th>Note</th></tr>${done.slice(0, 50).map(a => `<tr><td>${esc(KIND[a.kind])} · ${esc(a.payload?.ref || a.payload?.payment_ref || a.subject_id)}</td><td>${a.amount != null ? inr(a.amount) : "—"}</td><td>${pill(a.status, a.status === "approved" ? "converted" : a.status === "rejected" ? "high" : "")}</td><td>${a.decided_at ? fmtD(a.decided_at) : ""}</td><td>${esc(a.decision_note || "")}</td></tr>`).join("")}</table></div>` : empty("No decisions yet.")}`;
  }

  function commercial() {
    const qOf = id => C.quotes.find(q => q.id === id);
    const prOf = id => C.prs.filter(p => p.order_id === id);
    return `${notice()}<div class="top" style="margin:0 0 12px"><p style="margin:0;color:var(--mute);max-width:70ch">Pack sizes, MOQ and prices stay private. A quotation is valid only after approval. An order is confirmed only after any approved advance is verified.</p>
      ${can("owner", "ceo", "sales", "regional") ? `<button class="btn gold" data-c="newq">New quotation</button>` : ""}</div>
      <div class="card" style="margin-bottom:14px"><h3>Quotations</h3>${C.quotes.length ? `<div class="scroll"><table><tr><th>Reference</th><th>Customer</th><th>Items</th><th>Total</th><th>Valid until</th><th>Status</th><th></th></tr>
      ${C.quotes.map(q => `<tr><td><b>${esc(q.ref)}</b>${q.revision > 1 ? ` <small>rev ${q.revision}</small>` : ""}</td><td>${esc(q.customer?.name)}<br><small style="color:var(--mute)">${esc(q.customer?.state || "")}</small></td><td>${(q.items || []).map(i => `${esc(i.name || i.product_id)} · ${esc(i.qty)} ${esc(i.unit)}`).join("<br>")}</td><td>${q.total != null ? inr(q.total) : "<small>set by team</small>"}</td><td>${esc(q.valid_until)}</td><td>${pill(q.status, q.status === "approved" || q.status === "issued" ? "converted" : "")}</td>
      <td style="white-space:nowrap"><button class="btn" data-c="printq" data-id="${q.id}">${["approved", "issued"].includes(q.status) ? "Quotation PDF" : "Draft view"}</button> ${q.status === "approved" && can("owner", "ceo", "sales") ? `<button class="btn dark" data-c="order" data-id="${q.id}">Create order</button>` : ""}</td></tr>`).join("")}</table></div>` : empty("No quotations yet.")}</div>
      <div class="card"><h3>Orders</h3>${C.orders.length ? `<div class="scroll"><table><tr><th>Order</th><th>Quotation</th><th>Status</th><th>Payments</th><th></th></tr>
      ${C.orders.map(o => { const prs = prOf(o.id); return `<tr><td><b>${esc(o.ref)}</b><br><small>${fmtD(o.created_at)}</small></td><td>${esc(qOf(o.quotation_id)?.ref || "")}</td><td>${pill(ORD[o.status] || o.status, o.status === "confirmed" ? "converted" : "")}</td>
        <td>${prs.map(p => `${esc(p.ref)} · ${p.amount != null ? inr(p.amount) : p.percentage + "%"} · ${pill(p.status)}${p.pay_token && p.status === "link_issued" ? ` <button class="btn" data-c="copylink" data-t="${esc(p.pay_token)}">Copy pay link</button>` : ""}`).join("<br>") || "—"}</td>
        <td style="white-space:nowrap">${can("owner", "ceo", "sales", "finance") && !["confirmed", "processing", "dispatched", "completed", "cancelled"].includes(o.status) && !prs.some(p => ["awaiting_approval", "link_issued", "paid_pending_verification"].includes(p.status)) ? `<button class="btn" data-c="adv" data-id="${o.id}">Recommend advance</button> ` : ""}
        ${can("owner", "ceo", "sales") && !["confirmed", "processing", "dispatched", "completed", "cancelled"].includes(o.status) ? `<button class="btn dark" data-c="confirm" data-id="${o.id}">Confirm order</button> ` : ""}
        ${NEXT[o.status] && can("owner", "ceo", "sales") ? `<button class="btn" data-c="next" data-id="${o.id}" data-s="${NEXT[o.status]}">Mark ${esc(ORD[NEXT[o.status]].toLowerCase())}</button>` : ""}</td></tr>`; }).join("")}</table></div>` : empty("No orders yet.")}</div>`;
  }

  function payments() {
    const T = C.txs, f = C.txf;
    const rows = T.filter(t => (!f.gw || t.gateway === f.gw) && (!f.st || t.status === f.st) && (!f.q || [t.internal_ref, t.gateway_payment_id, t.gateway_order_id].join(" ").toLowerCase().includes(f.q.toLowerCase())));
    const k = (n, l, hl) => `<div class="kpi ${hl ? "hl" : ""}"><b>${n}</b><span>${l}</span></div>`;
    const received = T.filter(t => t.verified && t.status === "captured").reduce((s, t) => s + Number(t.amount), 0);
    return `${notice()}<div class="kpis">${k(C.prs.length, "payment requests", 1)}${k(C.prs.filter(p => p.status === "awaiting_approval").length, "awaiting owner approval")}${k(C.prs.filter(p => p.status === "paid_pending_verification").length, "payments to verify")}${k(inr(received) || "₹0", "verified receipts")}${k(C.refunds.filter(r => ["requested", "approved"].includes(r.status)).length, "refunds open")}</div>
    <div class="card" style="margin-bottom:14px"><div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap"><h3 style="margin:0">Payment gateways</h3>${mfaBadge()}</div>
      <p style="font-size:0.875rem;color:var(--mute)">Secret keys never appear here. They are stored as Supabase secrets on the server. A gateway can be switched on only after its connection test passes; moving to production resets the test.</p>
      <div class="scroll"><table><tr><th>Gateway</th><th>Status</th><th>Mode</th><th>Methods</th><th>Key id</th><th></th></tr>
      ${C.gateways.map(g => `<tr><td><b>${esc(g.display_name)}</b>${g.is_default ? " " + pill("Default", "converted") : ""}</td><td>${g.enabled ? pill("On", "converted") : pill("Off")} ${pill({ not_connected: "Not connected", sandbox_tested: "Sandbox tested", production_ready: "Production ready" }[g.integration_status] || g.integration_status)}</td>
        <td>${esc(g.environment)}</td><td>${esc((g.methods || []).join(", ").toUpperCase() || "—")}</td><td><code>${esc(g.public_key_id || "not set")}</code></td>
        <td style="white-space:nowrap">${can("owner") && ["razorpay", "cashfree"].includes(g.provider) ? `<button class="btn" data-c="gwkey" data-p="${g.provider}">Key id</button> <button class="btn" data-c="gwtest" data-p="${g.provider}">Test connection</button> <button class="btn" data-c="gwenv" data-p="${g.provider}" data-e="${g.environment === "sandbox" ? "production" : "sandbox"}">Use ${g.environment === "sandbox" ? "production" : "sandbox"}</button> ` : ""}
        ${can("owner") ? `<button class="btn ${g.enabled ? "" : "dark"}" data-c="gwon" data-p="${g.provider}" data-on="${!g.enabled}">${g.enabled ? "Turn off" : "Turn on"}</button>` : ""}</td></tr>`).join("")}</table></div>
      <p style="font-size:0.8125rem;color:var(--mute);margin-bottom:0">PayU and CCAvenue are listed so they can be added later through the same server pattern; they are not integrated yet.</p></div>
    <div class="card" style="margin-bottom:14px"><h3>Awaiting payment or verification</h3>${C.prs.filter(p => ["link_issued", "paid_pending_verification"].includes(p.status)).map(p => `<div class="note" style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;align-items:center"><span><b>${esc(p.ref)}</b> · ${inr(p.amount)} · ${pill(p.status)}</span><span>${can("accounts", "finance", "owner") && p.status === "link_issued" ? `<button class="btn" data-c="bank" data-id="${p.id}">Record bank transfer (UTR)</button>` : ""}</span></div>`).join("") || empty("Nothing waiting.")}
      ${T.filter(t => t.gateway === "bank_transfer" && t.status === "pending").map(t => `<div class="note" style="display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;align-items:center"><span>Bank transfer <b>${esc(t.gateway_payment_id)}</b> · ${inr(t.amount)} · recorded ${fmtD(t.created_at)}</span><span>${can("accounts", "finance", "owner") ? (t.recorded_by === C.me ? "<small>Recorded by you. A colleague must verify it.</small>" : `<button class="btn dark" data-c="vbank" data-id="${t.id}" data-ok="1">Matches bank statement</button> <button class="btn" data-c="vbank" data-id="${t.id}" data-ok="">Not received</button>`) : ""}</span></div>`).join("")}</div>
    <div class="card" style="margin-bottom:14px"><div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap"><h3 style="margin:0">Transaction ledger</h3>${can("owner", "finance", "accounts", "auditor") ? `<button class="btn" data-c="csv">Download CSV</button>` : ""}</div>
      <div class="filters" style="margin-top:12px"><input id="txq" placeholder="Search reference or gateway id" value="${esc(f.q)}"><select id="txg"><option value="">All gateways</option>${C.gateways.map(g => `<option value="${g.provider}" ${f.gw === g.provider ? "selected" : ""}>${esc(g.display_name)}</option>`).join("")}</select>
      <select id="txs"><option value="">All statuses</option>${["created", "pending", "captured", "failed", "refunded", "partially_refunded"].map(s => `<option ${f.st === s ? "selected" : ""}>${s}</option>`).join("")}</select><span></span></div>
      ${rows.length ? `<div class="scroll"><table><tr><th>Ref</th><th>Gateway</th><th>Amount</th><th>Status</th><th>Verified</th><th>Reconciliation</th><th>When</th><th></th></tr>${rows.map(t => `<tr><td><b>${esc(t.internal_ref)}</b><br><small>${esc(t.gateway_payment_id || t.gateway_order_id || "")}</small></td><td>${esc(t.gateway)}</td><td>${inr(t.amount)}</td><td>${pill(t.status)}</td><td>${t.verified ? pill("Yes · " + t.verified_via, "converted") : pill("No")}</td><td>${pill(t.reconciliation_status, t.reconciliation_status === "exception" ? "high" : "")}</td><td>${fmtD(t.created_at)}</td><td>${t.verified && can("owner", "ceo", "finance", "accounts", "sales") ? `<button class="btn" data-c="refund" data-id="${t.id}">Request refund</button>` : ""}</td></tr>`).join("")}</table></div>` : empty("No transactions yet. Payments appear here only after a gateway or the accounts team records them.")}</div>
    <div class="card"><h3>Refunds</h3>${C.refunds.length ? C.refunds.map(r => `<div class="note"><b>${inr(r.amount)}</b> · ${pill(r.status)} · ${esc(r.reason)} ${r.status === "approved" && can("owner", "finance") ? `<button class="btn dark" data-c="sendrefund" data-id="${r.id}">Send to gateway</button>` : ""}</div>`).join("") : empty("No refunds.")}<p style="font-size:0.8125rem;color:var(--mute)">Cancelling never refunds automatically. A refund needs approval, then a finance or owner user sends it to the gateway.</p></div>`;
  }

  // Catalogue quality: scored only from what the catalogue actually contains.
  function quality() {
    const scored = V.map(v => {
      const miss = [];
      if (!v.img) miss.push("photo"); if (!v.s || v.s.length < 4) miss.push("full specification sheet"); if (!v.y) miss.push("yield figure"); if (!v.d) miss.push("days to first harvest"); if (!v.x) miss.push("distinctive note");
      const score = Math.round(100 * (5 - miss.length) / 5);
      return { v, miss, score };
    }).sort((a, b) => a.score - b.score);
    const avg = Math.round(scored.reduce((s, x) => s + x.score, 0) / Math.max(1, scored.length));
    const weak = scored.filter(x => x.score < 60);
    return `${notice()}<div class="kpis"><div class="kpi hl"><b>${V.length}</b><span>varieties in catalogue</span></div><div class="kpi"><b>${avg}%</b><span>average completeness</span></div><div class="kpi"><b>${weak.length}</b><span>need better information</span></div><div class="kpi"><b>${V.filter(v => !v.img).length}</b><span>without a photo</span></div><div class="kpi"><b>${V.filter(v => v.s && v.s.length >= 4).length}</b><span>with full spec sheet</span></div></div>
    <div class="card" style="margin-bottom:12px"><p style="margin:0">A weak listing is never hidden or called useless. This review shows what information is missing so the team can add it from real product documents. Proposed text uses only facts already in the spec sheet, and is published only after approval.</p></div>
    <div class="scroll"><table><tr><th>Variety</th><th>Completeness</th><th>Missing</th><th></th></tr>${scored.slice(0, 40).map(({ v, miss, score }) => `<tr><td><b>${esc(v.c)} ${esc(v.n)}</b><br><small>${esc(v.t || "")}</small></td><td><div class="bar" style="grid-template-columns:120px 40px"><span class="t"><i style="width:${score}%"></i></span><b>${score}%</b></div></td><td>${esc(miss.join(", ") || "Complete")}</td><td>${miss.length && can("owner", "ceo", "catalogue") ? `<button class="btn" data-c="draft" data-id="${esc(v.id)}">Propose improved text</button>` : ""}</td></tr>`).join("")}</table></div>`;
  }

  function security() {
    const perms = [["See all enquiries", "owner ceo finance accounts auditor"], ["Prepare quotations", "owner ceo sales regional"], ["Approve quotations", "owner ceo sales"], ["Recommend advance", "owner ceo sales finance"], ["Approve advance (MFA)", "owner ceo"], ["Record bank transfer", "owner finance accounts"], ["Verify bank transfer (MFA, different person)", "owner finance accounts"], ["Approve refund (MFA)", "owner finance"], ["Send refund to gateway (MFA)", "owner finance"], ["Change gateways and limits (MFA)", "owner"], ["Edit catalogue drafts", "owner ceo catalogue"], ["Read audit trail", "owner ceo finance auditor"]];
    const roles = Object.keys(A.ROLE);
    return `${notice()}<div class="row2"><div class="card"><h3>Your sign-in</h3><p>${esc(A.S.me?.name)} · ${esc(A.ROLE[role()] || role())}</p>
      ${demo() ? "<p>Preview mode.</p>" : C.factors.some(f => f.status === "verified") ? `<p>Two-step verification is on. Current session: <b>${C.aal === "aal2" ? "verified" : "not yet verified"}</b>.</p>${C.aal === "aal2" ? "" : `<button class="btn dark" data-c="mfa">Verify now</button>`}` : `<p>Two-step verification is <b>off</b>. Owner, finance and accounts users must turn it on before approving money.</p><button class="btn dark" data-c="enroll">Turn on two-step verification</button>`}
      <div id="mfabox"></div></div>
      <div class="card"><h3>Approval limits</h3><div class="scroll"><table><tr><th>Decision</th><th>From</th><th>Up to</th><th>Approvers</th><th>MFA</th></tr>${C.matrix.map(m => `<tr><td>${esc(KIND[m.kind])}</td><td>${inr(m.min_amount)}</td><td>${m.max_amount == null ? "No limit" : inr(m.max_amount)}</td><td>${esc(m.approver_roles.map(r => A.ROLE[r]).join(", "))} · ${m.approvers_required} needed</td><td>${m.needs_mfa ? "Yes" : "No"}</td></tr>`).join("")}</table></div>
      <p style="font-size:0.8125rem;color:var(--mute)">These starting limits are not business rules. The owner should set real thresholds (for example, two approvers above an amount) with <code>set_approval_rule</code>.</p></div></div>
      <div class="card" style="margin-bottom:14px"><h3>Who can do what</h3><div class="scroll"><table><tr><th>Action</th>${roles.map(r => `<th>${esc(A.ROLE[r])}</th>`).join("")}</tr>${perms.map(([a, r]) => `<tr><td>${esc(a)}</td>${roles.map(x => `<td style="text-align:center">${r.split(" ").includes(x) ? "✓" : ""}</td>`).join("")}</tr>`).join("")}</table></div></div>
      <div class="card"><h3>Audit trail</h3><p style="font-size:0.8125rem;color:var(--mute)">Append-only. Nobody, including the owner, can edit or delete these records.</p>${C.audit.length ? `<div class="scroll"><table><tr><th>When</th><th>Who</th><th>What</th><th>Record</th></tr>${C.audit.slice(0, 100).map(a => `<tr><td>${fmtD(a.at)}</td><td>${esc(a.actor ? A.staffName(a.actor) : "")} <small>${esc(A.ROLE[a.actor_role] || a.actor_role || "")}</small></td><td>${esc(a.action)}</td><td>${esc(a.entity)} ${esc(a.entity_id)}</td></tr>`).join("")}</table></div>` : empty("No records yet.")}</div>`;
  }

  /* ------------------------------------------------ modal forms */
  function modal() {
    if (!C.modal) return "";
    return `<div class="drawer on"><div class="s" data-c="close"></div><div class="p"><div style="display:flex;justify-content:space-between;align-items:center"><h2 style="font-size:1.75rem">${esc(C.modal.title)}</h2><button class="btn" data-c="close">Close</button></div>${C.modal.body}</div></div>`;
  }
  const open = (title, body) => { C.modal = { title, body }; A.draw(); };
  const opts = () => V.map(v => `<option value="${esc(v.id)}">${esc(v.c)} · ${esc(v.n)}</option>`).join("");
  const itemRow = () => `<div class="g2 qi" style="grid-template-columns:2fr 1fr 1fr 1fr;margin-top:8px"><select class="qp">${opts()}</select><input class="qq" type="number" min="0" step="any" placeholder="Qty"><select class="qu">${["kg", "g", "seeds", "packet", "box", "carton", "bulk_lot", "custom"].map(u => `<option>${u}</option>`).join("")}</select><input class="qr" type="number" min="0" step="any" placeholder="Rate ₹"></div>`;

  function quotePrint(q) {
    const valid = ["approved", "issued"].includes(q.status);
    const w = window.open("", "_blank", "noopener");
    if (!w) return;
    const items = (q.items || []).map((i, n) => `<tr><td>${n + 1}</td><td>${esc(i.name || i.product_id)}</td><td>${esc(i.qty)} ${esc(i.unit)}</td><td>${inr(i.unit_price)}</td><td>${inr(Number(i.qty) * Number(i.unit_price))}</td></tr>`).join("");
    w.document.write(`<!DOCTYPE html><title>${esc(q.ref)}</title><style>body{font:0.875rem/1.5 system-ui;margin:40px;color:#222}h1{font-family:Georgia;font-weight:400;color:#173d2b;margin:0}table{width:100%;border-collapse:collapse;margin:16px 0}td,th{border-bottom:1px solid #ddd;padding:8px;text-align:left}.wm{position:fixed;top:40%;left:10%;font-size:5rem;color:rgba(180,40,30,.15);transform:rotate(-25deg)}</style>
      ${valid ? "" : `<div class="wm">DRAFT · NOT VALID</div>`}<h1>Takoyama Plant Science Japan Pvt. Ltd.</h1><p>H. No. 255, near Meetha Kua, Gas Godown, Bhalswa Jahangir Village, Jahangirpuri, Delhi 110033</p><hr>
      <p><b>Quotation ${esc(q.ref)}</b>${q.revision > 1 ? ` (revision ${q.revision})` : ""}<br>Issued: ${new Date(q.approved_at || q.created_at).toLocaleDateString("en-IN")} · Valid until: ${esc(q.valid_until)}<br>Approval: ${valid ? "Approved" : "Pending approval"}</p>
      <p><b>To:</b> ${esc(q.customer?.name)}${q.customer?.firm ? ", " + esc(q.customer.firm) : ""}, ${esc(q.customer?.state || "")}</p>
      <table><tr><th>#</th><th>Product</th><th>Quantity</th><th>Rate</th><th>Amount</th></tr>${items}</table>
      <p>Subtotal: ${inr(q.subtotal)} · Taxes: ${inr(q.tax)} · Logistics: ${inr(q.logistics)} · Discount: ${inr(q.discount)}<br><b>Total: ${inr(q.total)}</b></p>
      <p><b>Payment terms:</b> ${esc(q.payment_terms || "As agreed")}<br><b>Delivery:</b> ${esc(q.delivery_note || "To be confirmed")}<br>${q.special_terms ? "<b>Special terms:</b> " + esc(q.special_terms) : ""}</p>
      <p style="font-size:0.75rem;color:#666">Supply is subject to availability and confirmation by the authorised Takoyama team. This quotation is not an order confirmation.</p>`);
    w.document.close();
  }

  async function mfaVerify() {
    const f = C.factors.find(x => x.status === "verified"); if (!f) return open("Two-step verification", `<p>Turn it on first in Security &amp; access.</p>`);
    open("Enter your 6-digit code", `<p>Open your authenticator app and enter the current code.</p><input id="mfac" inputmode="numeric" maxlength="6" autocomplete="one-time-code"><button class="btn dark" data-c="mfago" data-f="${esc(f.id)}" style="margin-top:10px">Verify</button><p class="err" id="mfae"></p>`);
  }

  /* ------------------------------------------------ actions */
  async function click(e) {
    const b = e.target.closest("[data-c]"); if (!b) return false;
    const c = b.dataset.c, id = b.dataset.id;
    if (c === "close") { C.modal = null; A.draw(); return true; }
    if (c === "dec") {
      const note = b.dataset.d === "approved" ? "" : prompt("Add a short note for the team") || "";
      await rpc("decide_approval", { p_id: +id, p_decision: b.dataset.d, p_note: note }); return true;
    }
    if (c === "newq") {
      open("New quotation", `<p style="color:var(--mute);font-size:0.875rem">Totals are calculated by the server. The quotation goes to the approval centre before it can be shared.</p>
        <label>Enquiry reference (optional)<select id="qe"><option value="">None</option>${A.S.leads.map(l => `<option value="${l.id}">${esc(l.ref)} · ${esc(l.name)}</option>`).join("")}</select></label>
        <div class="g2" style="margin-top:8px"><label>Customer name<input id="qn"></label><label>State<input id="qs"></label></div>
        <h3 style="font-size:1.125rem;margin-top:14px">Items</h3><div id="qitems">${itemRow()}</div><button class="btn" data-c="qadd" style="margin-top:8px">Add item</button>
        <div class="g2" style="margin-top:12px"><label>Taxes ₹<input id="qt" type="number" min="0" value="0"></label><label>Logistics ₹<input id="ql" type="number" min="0" value="0"></label><label>Discount ₹ (authorised only)<input id="qd" type="number" min="0" value="0"></label><label>Valid for (days)<input id="qv" type="number" min="1" max="90" value="15"></label></div>
        <label style="display:block;margin-top:8px">Payment terms<input id="qpt" placeholder="e.g. As agreed"></label><label style="display:block;margin-top:8px">Delivery expectation<input id="qdn"></label><label style="display:block;margin-top:8px">Special terms<textarea id="qst" rows="2"></textarea></label>
        <button class="btn gold" data-c="qsave" style="margin-top:12px">Send for approval</button>`); return true;
    }
    if (c === "qadd") { $("#qitems").insertAdjacentHTML("beforeend", itemRow()); return true; }
    if (c === "qsave") {
      const items = [...document.querySelectorAll(".qi")].map(r => ({ product_id: r.querySelector(".qp").value, name: (V.find(v => v.id === r.querySelector(".qp").value) || {}).n, qty: +r.querySelector(".qq").value, unit: r.querySelector(".qu").value, unit_price: +r.querySelector(".qr").value })).filter(i => i.qty > 0);
      if (!items.length || !$("#qn").value.trim()) { alert("Add the customer name and at least one item with a quantity."); return true; }
      C.modal = null;
      await rpc("submit_quotation", { p_enquiry_id: $("#qe")?.value ? +$("#qe").value : null, p_customer: { name: $("#qn").value.trim(), state: $("#qs").value.trim() }, p_items: items, p_tax: +$("#qt").value || 0, p_logistics: +$("#ql").value || 0, p_discount: +$("#qd").value || 0, p_valid_days: +$("#qv").value || 15, p_payment_terms: $("#qpt").value, p_special_terms: $("#qst").value, p_delivery_note: $("#qdn").value, p_replaces: null });
      return true;
    }
    if (c === "printq") { quotePrint(C.quotes.find(q => q.id == id)); return true; }
    if (c === "order") { await rpc("create_order", { p_quotation_id: +id }); return true; }
    if (c === "adv") {
      open("Recommend an advance payment", `<p style="color:var(--mute);font-size:0.875rem">This is a recommendation. Nothing is sent to the customer until the owner or authorised management approves it.</p>
        <label>Amount ₹<input id="aa" type="number" min="1"></label><label style="display:block;margin-top:8px">Reason<textarea id="ar" rows="2" placeholder="Why is an advance needed for this order?"></textarea></label>
        <label style="display:block;margin-top:8px">Pay by<input id="ad" type="date"></label>
        <fieldset style="margin-top:8px;border:1px solid var(--line);border-radius:10px"><legend>Allowed methods</legend>${C.gateways.map(g => `<label style="display:block"><input type="checkbox" class="am" value="${g.provider}" ${g.provider === "bank_transfer" ? "checked" : ""}> ${esc(g.display_name)}${g.enabled ? "" : " <small>(currently off)</small>"}</label>`).join("")}</fieldset>
        <button class="btn gold" data-c="advgo" data-id="${id}" style="margin-top:12px">Send for owner approval</button>`); return true;
    }
    if (c === "advgo") {
      const amt = +$("#aa").value, r = $("#ar").value.trim(); if (!amt || !r) { alert("Enter the amount and the reason."); return true; }
      const methods = [...document.querySelectorAll(".am:checked")].map(x => x.value); C.modal = null;
      await rpc("request_advance", { p_order_id: +id, p_amount: amt, p_reason: r, p_due: $("#ad").value || null, p_methods: methods, p_kind: "advance" }); return true;
    }
    if (c === "confirm") { if (confirm("Confirm this order? The server checks the quotation and payment first.")) await rpc("confirm_order", { p_order_id: +id }); return true; }
    if (c === "next") { await rpc("set_order_status", { p_order_id: +id, p_status: b.dataset.s, p_note: null }); return true; }
    if (c === "copylink") { const u = location.href.replace(/admin\/.*$/, "pay/?t=" + b.dataset.t); await navigator.clipboard?.writeText(u); C.msg = "Payment link copied. Share it only with this customer."; A.draw(); return true; }
    if (c === "bank") {
      open("Record a bank transfer", `<p style="color:var(--mute);font-size:0.875rem">Enter what the bank statement shows. A different colleague must then verify it before the payment counts.</p><label>Amount received ₹<input id="ba" type="number" min="1"></label><label style="display:block;margin-top:8px">UTR / reference number<input id="bu" maxlength="22"></label><label style="display:block;margin-top:8px">Method<select id="bm"><option value="neft">NEFT</option><option value="rtgs">RTGS</option><option value="imps">IMPS</option><option value="upi_bank">UPI to bank account</option></select></label><button class="btn gold" data-c="bankgo" data-id="${id}" style="margin-top:12px">Record for verification</button>`); return true;
    }
    if (c === "bankgo") { const a = +$("#ba").value, u = $("#bu").value.trim(); if (!a || !u) { alert("Enter amount and UTR."); return true; } C.modal = null; await rpc("record_bank_transfer", { p_payment_request_id: +id, p_amount: a, p_utr: u, p_method: $("#bm").value }); return true; }
    if (c === "vbank") { const note = prompt(b.dataset.ok ? "Note (e.g. statement date and line)" : "Why is it not matching?") || ""; await rpc("verify_bank_transfer", { p_tx_id: +id, p_ok: !!b.dataset.ok, p_note: note }); return true; }
    if (c === "refund") { const amt = +prompt("Refund amount ₹"); const r = amt ? prompt("Reason for the refund") : ""; if (amt && r) await rpc("request_refund", { p_tx_id: +id, p_amount: amt, p_reason: r }); return true; }
    if (c === "sendrefund") { if (confirm("Send this approved refund to the payment gateway?")) await edge("initiate-refund", { refund_id: +id }); return true; }
    if (c === "gwon") { await rpc("update_gateway", { p_provider: b.dataset.p, p_patch: { enabled: b.dataset.on === "true" } }); return true; }
    if (c === "gwenv") { if (confirm("Switch mode? The connection test must be run again before it can be turned on.")) await rpc("update_gateway", { p_provider: b.dataset.p, p_patch: { environment: b.dataset.e } }); return true; }
    if (c === "gwkey") { const k = prompt("Public key id / app id only (never the secret key)"); if (k) { if (/secret|^sk_|rzp_.*_secret/i.test(k)) { alert("That looks like a secret. Put secrets in Supabase secrets, not here."); return true; } await rpc("update_gateway", { p_provider: b.dataset.p, p_patch: { public_key_id: k.trim() } }); } return true; }
    if (c === "gwtest") { await edge("gateway-test", { provider: b.dataset.p }); return true; }
    if (c === "csv") { const blob = new Blob([csv(C.txs)], { type: "text/csv" }); const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "takoyama-transactions.csv"; a.click(); return true; }
    if (c === "draft") {
      const v = V.find(x => x.id === id); const specs = (v.s || []).map(([k, val]) => `${k}: ${val}`).join("; ");
      const text = `${v.c} ${v.n}${v.t ? " (" + v.t + ")" : ""}.` + (v.d ? ` First harvest in ${v.d} days.` : "") + (v.y ? ` Recorded yield ${v.y[0]}${v.y[1] !== v.y[0] ? "–" + v.y[1] : ""} q/ha.` : "") + (specs ? ` Specifications: ${specs}.` : "");
      open("Proposed listing text", `<p style="color:var(--mute);font-size:0.875rem">Built only from the existing spec sheet. Edit it, then send it for approval. Do not add yield, disease or region claims without documents.</p><textarea id="dt" rows="6">${esc(text)}</textarea><button class="btn gold" data-c="draftgo" data-id="${esc(id)}" style="margin-top:12px">Send for approval</button>`); return true;
    }
    if (c === "draftgo") { const t = $("#dt").value; C.modal = null; await rpc("save_product_draft", { p_product_id: id, p_data: { description: t }, p_note: "Listing text update" }); return true; }
    if (c === "mfa") { await mfaVerify(); return true; }
    if (c === "mfago") {
      const { data: ch, error: e1 } = await A.sb.auth.mfa.challenge({ factorId: b.dataset.f });
      const { error } = e1 ? { error: e1 } : await A.sb.auth.mfa.verify({ factorId: b.dataset.f, challengeId: ch.id, code: $("#mfac").value.trim() });
      if (error) { $("#mfae").textContent = "That code did not work. Try the next one."; return true; }
      C.modal = null; C.msg = "Verified. Financial actions are unlocked for this session."; await load(); A.draw(); return true;
    }
    if (c === "enroll") {
      if (demo()) { C.msg = "Preview only."; A.draw(); return true; }
      const { data, error } = await A.sb.auth.mfa.enroll({ factorType: "totp", friendlyName: "Takoyama dashboard" });
      if (error) { C.msg = "Could not start: " + error.message; A.draw(); return true; }
      open("Turn on two-step verification", `<p>Scan this with Google Authenticator, Microsoft Authenticator or a similar app, then enter the 6-digit code.</p><img src="${data.totp.qr_code}" alt="QR code" width="200" height="200" style="background:#fff;border-radius:12px"><p style="font-size:0.8125rem">Or enter this key: <code>${esc(data.totp.secret)}</code></p><input id="mfac" inputmode="numeric" maxlength="6"><button class="btn dark" data-c="mfago" data-f="${esc(data.id)}" style="margin-top:10px">Verify and turn on</button><p class="err" id="mfae"></p>`);
      C.factors = [{ id: data.id, status: "verified" }]; return true;
    }
    return false;
  }
  document.addEventListener("input", e => { if (e.target.id === "txq") { C.txf.q = e.target.value; const p = e.target.selectionStart; A.draw(); $("#txq").focus(); $("#txq").setSelectionRange(p, p); } });
  document.addEventListener("change", e => { const m = { txg: "gw", txs: "st" }[e.target.id]; if (m) { C.txf[m] = e.target.value; A.draw(); } });

  const VIEWS = { approvals: ["Approval centre", approvals], commercial: ["Quotations & orders", commercial], payments: ["Payment control centre", payments], quality: ["Catalogue quality", quality], security: ["Security & access", security] };
  window.COM = {
    has: v => v in VIEWS, title: v => VIEWS[v]?.[0], view: v => { const html = VIEWS[v][1](); C.msg = ""; return html; }, modal, click, load,
    nav: () => [["approvals", "Approvals", C.approvals.filter(a => a.status === "pending").length], ["commercial", "Quotations & orders"], ["payments", "Payments"], ["quality", "Catalogue quality"], ["security", "Security & access"]],
  };
})();
