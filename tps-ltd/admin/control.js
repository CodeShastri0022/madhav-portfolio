/* Takoyama dashboard: Team & controls.
   Owner only (verified with MFA): add a person, change their role, lock or unlock their access, with a reason that is kept in the log.
   Nobody can change their own access, and the last active owner cannot be removed.
   Emergency switches: the owner or director can pause online payments or online enquiries at once; only the owner can switch them back on.
   Every change is written to the permanent activity log, shown at the bottom. All rules are enforced again by supabase/control.sql. */
(() => {
  const A = window.ADM, { esc, fmtD } = A;
  const $ = s => document.querySelector(s);
  const role = () => A.S.me?.role, demo = () => A.S.demo;
  const D = { sw: { payments_paused: false, enquiries_paused: false, notice: "" }, log: [], msg: "", modal: null };
  const ROLES = Object.entries(A.ROLE);
  const pill = (t, c = "") => `<span class="pill ${c}">${esc(t)}</span>`;
  const notice = () => D.msg ? `<div class="banner" style="background:#eef4ec;border-color:#cfe0c9;color:#234a2e">${esc(D.msg)}</div>` : "";
  const g = id => ($("#" + id)?.value || "").trim();

  async function load() {
    if (demo()) {
      A.S.staff = A.S.staff.length ? A.S.staff : [{ id: "demo-me", name: "Sample owner", role: "owner", active: true }, { id: "demo-2", name: "Sample director", role: "ceo", active: true }, { id: "demo-3", name: "Sample sales person (left)", role: "sales", active: false }];
      D.log = [{ at: new Date().toISOString(), actor_role: "owner", entity: "staff", entity_id: "demo-3", action: "locked", detail: { reason: "Sample: left the company" } }];
      return;
    }
    if (!["owner", "ceo", "auditor", "finance"].includes(role())) return;
    const [s, l, st] = await Promise.all([A.sb.rpc("public_switches"), A.sb.from("commerce_audit").select("*").in("entity", ["staff", "setting", "gateway"]).order("at", { ascending: false }).limit(60), A.sb.from("staff").select("id,name,role,region,active")]);
    if (s.data) D.sw = s.data; D.log = l.data || []; if (st.data) A.S.staff = st.data;
  }
  async function rpc(fn, args, ok) {
    if (demo()) { D.msg = "Preview only: nothing was changed."; D.modal = null; A.draw(); return; }
    const { error } = await A.sb.rpc(fn, args);
    D.msg = error ? "Not done: " + error.message : ok; if (!error) D.modal = null; await load(); A.draw();
  }
  const openM = (title, body) => { D.modal = { title, body }; A.draw(); };
  const modal = () => D.modal ? `<div class="drawer on"><div class="s" data-t="close"></div><div class="p"><div style="display:flex;justify-content:space-between;align-items:center;gap:10px"><h2 style="font-size:1.6rem">${esc(D.modal.title)}</h2><button class="btn" data-t="close">Close</button></div>${D.modal.body}<p id="tx_err" style="color:#a33;margin-top:8px"></p></div></div>` : "";

  function view() {
    if (!["owner", "ceo", "auditor", "finance"].includes(role()) && !demo()) return `<div class="card"><p>Team & controls is for the owner, director, finance and auditor roles.</p></div>`;
    const own = role() === "owner", sw = D.sw, me = demo() ? "demo-me" : A.S.me?.id;
    const paused = sw.payments_paused || sw.enquiries_paused;
    return `${notice()}${demo() ? `<div class="banner">Preview with sample people. Changes here are not saved.</div>` : ""}
    <div class="card" style="margin-bottom:12px;${paused ? "border-color:#e2b4a8;background:#fff6f3" : ""}"><h3>Emergency switches</h3>
      <p style="color:var(--mute);margin:4px 0 10px">Use these if something looks wrong, for example a suspicious payment or a flood of fake enquiries. The owner or director can pause; only the owner can switch back on. MFA is needed.</p>
      <div class="scroll"><table><tr><th>What</th><th>Now</th><th></th></tr>
        <tr><td>Online payments (pay links)</td><td>${sw.payments_paused ? pill("Paused", "red") : pill("On", "green")}</td><td>${sw.payments_paused ? (own ? `<button class="btn" data-t="sw" data-k="payments_paused" data-v="0">Switch on</button>` : "") : (["owner", "ceo"].includes(role()) || demo() ? `<button class="btn" data-t="sw" data-k="payments_paused" data-v="1">Pause</button>` : "")}</td></tr>
        <tr><td>Online enquiry forms (WhatsApp keeps working)</td><td>${sw.enquiries_paused ? pill("Paused", "red") : pill("On", "green")}</td><td>${sw.enquiries_paused ? (own ? `<button class="btn" data-t="sw" data-k="enquiries_paused" data-v="0">Switch on</button>` : "") : (["owner", "ceo"].includes(role()) || demo() ? `<button class="btn" data-t="sw" data-k="enquiries_paused" data-v="1">Pause</button>` : "")}</td></tr>
      </table></div>
      ${sw.notice ? `<p style="margin-top:8px">Notice shown to customers: <b>${esc(sw.notice)}</b></p>` : ""}
      ${["owner", "ceo"].includes(role()) || demo() ? `<button class="btn" style="margin-top:8px" data-t="notice">${sw.notice ? "Change" : "Add a"} customer notice</button>` : ""}</div>
    <div class="card" style="margin-bottom:12px"><div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap"><h3>Team access</h3>${own || demo() ? `<button class="btn dark" data-t="add">Add a person</button>` : ""}</div>
      <div class="scroll"><table><tr><th>Name</th><th>Role</th><th>Access</th><th></th></tr>
      ${A.S.staff.map(s => `<tr><td><b>${esc(s.name)}</b>${s.id === me ? " <small>(you)</small>" : ""}${s.region ? `<br><small style="color:var(--mute)">${esc(s.region)}</small>` : ""}</td><td>${esc(A.ROLE[s.role] || s.role)}</td><td>${s.active ? pill("Active", "green") : pill("Locked", "red")}</td>
        <td>${(own || demo()) && s.id !== me ? `<button class="btn" data-t="edit" data-id="${esc(s.id)}">Change</button>` : ""}</td></tr>`).join("")}</table></div>
      <p style="color:var(--mute);margin-top:8px">Locking someone stops their access on their next click. Nothing they did is deleted. You cannot change your own access, and the last owner cannot be removed.</p></div>
    <div class="card"><h3>Activity log (staff, settings, payment gateways)</h3>${D.log.length ? `<div class="scroll"><table><tr><th>When</th><th>Who</th><th>What</th><th>Detail</th></tr>
      ${D.log.map(l => `<tr><td>${fmtD(l.at)}</td><td>${esc(A.staffName(l.actor) !== "Unassigned" ? A.staffName(l.actor) : (A.ROLE[l.actor_role] || l.actor_role || "System"))}</td><td>${esc(l.entity)} · ${esc(l.action)}</td><td><small>${esc(l.detail?.reason || l.detail?.note || "")}</small></td></tr>`).join("")}</table></div>` : `<p style="color:var(--mute)">No changes yet.</p>`}
      <p style="color:var(--mute);margin-top:8px">This log cannot be edited or deleted by anyone, including the owner.</p></div>`;
  }

  async function click(e) {
    const b = e.target.closest("[data-t]"); if (!b) return false;
    const t = b.dataset.t, reason = `<label style="display:block;margin-top:10px">Reason (kept in the log)<input id="tx_r" maxlength="200" style="width:100%"></label>`;
    switch (t) {
      case "close": D.modal = null; A.draw(); return true;
      case "sw": { const on = b.dataset.v === "1"; openM(on ? "Pause now" : "Switch back on", `<p>${b.dataset.k === "payments_paused" ? "Online payments" : "Online enquiry forms"} will be <b>${on ? "paused" : "switched back on"}</b> straight away.</p>${reason}<button class="btn dark" style="margin-top:10px" data-t="swgo" data-k="${b.dataset.k}" data-v="${b.dataset.v}">Confirm</button>`); return true; }
      case "swgo": { if (g("tx_r").length < 3) { $("#tx_err").textContent = "Write a short reason."; return true; } await rpc("set_switches", { p: { [b.dataset.k]: b.dataset.v === "1" }, p_reason: g("tx_r") }, "Done. The change is live."); return true; }
      case "notice": openM("Customer notice", `<p>A short line shown on the pay page and enquiry form, for example "Office closed for Holi, replies on 15 March". Leave empty to remove it.</p><input id="tx_n" maxlength="200" style="width:100%" value="${esc(D.sw.notice || "")}">${reason}<button class="btn dark" style="margin-top:10px" data-t="ngo">Save</button>`); return true;
      case "ngo": { if (g("tx_r").length < 3) { $("#tx_err").textContent = "Write a short reason."; return true; } await rpc("set_switches", { p: { notice: g("tx_n") }, p_reason: g("tx_r") }, "Notice saved."); return true; }
      case "add": openM("Add a person", `<ol style="margin:0 0 10px 18px;color:var(--mute)"><li>In Supabase, open Authentication → Users → <b>Invite user</b> and enter their email.</li><li>Then fill this in. They must set up two-step verification on first sign-in.</li></ol>
        <label style="display:block">Email<input id="tx_e" type="email" style="width:100%"></label><label style="display:block;margin-top:8px">Name<input id="tx_nm" style="width:100%"></label>
        <label style="display:block;margin-top:8px">Role<select id="tx_ro" style="width:100%">${ROLES.filter(([k]) => k !== "owner").map(([k, v]) => `<option value="${k}">${esc(v)}</option>`).join("")}<option value="owner">Owner / Super admin (full control)</option></select></label>
        <label style="display:block;margin-top:8px">Region (optional)<input id="tx_rg" style="width:100%"></label><button class="btn dark" style="margin-top:10px" data-t="addgo">Add</button>`); return true;
      case "addgo": { if (!/^\S+@\S+\.\S+$/.test(g("tx_e")) || g("tx_nm").length < 2) { $("#tx_err").textContent = "Enter a valid email and name."; return true; } await rpc("add_staff", { p_email: g("tx_e"), p_name: g("tx_nm"), p_role: g("tx_ro"), p_region: g("tx_rg") }, "Added. They can sign in now."); return true; }
      case "edit": { const s = A.S.staff.find(x => x.id === b.dataset.id); if (!s) return true;
        openM("Change " + s.name, `<label style="display:block">Role<select id="tx_ro" style="width:100%">${ROLES.map(([k, v]) => `<option value="${k}" ${k === s.role ? "selected" : ""}>${esc(v)}</option>`).join("")}</select></label>
          <label style="display:flex;gap:8px;align-items:center;margin-top:10px"><input type="checkbox" id="tx_ac" ${s.active ? "checked" : ""}> Access active (untick to lock)</label>${reason}
          <button class="btn dark" style="margin-top:10px" data-t="editgo" data-id="${esc(s.id)}">Save</button>`); return true; }
      case "editgo": { if (g("tx_r").length < 3) { $("#tx_err").textContent = "Write a short reason."; return true; } await rpc("set_staff", { p_id: b.dataset.id, p_role: g("tx_ro"), p_active: $("#tx_ac").checked, p_reason: g("tx_r") }, "Saved."); return true; }
    }
    return false;
  }

  const C = window.COM; if (!C) return;
  const base = { has: C.has, title: C.title, view: C.view, nav: C.nav, click: C.click, load: C.load, modal: C.modal };
  Object.assign(C, {
    has: v => v === "control" || base.has(v),
    title: v => v === "control" ? "Team & controls" : base.title(v),
    view: v => { if (v !== "control") return base.view(v); const h = view(); D.msg = ""; return h; },
    nav: () => { const n = base.nav(); n.push(["control", "Team & controls", D.sw.payments_paused || D.sw.enquiries_paused ? "!" : 0]); return n; },
    click: async e => (await click(e)) || base.click(e),
    load: async () => { await base.load(); try { await load(); } catch (_) {} },
    modal: () => modal() || base.modal(),
  });
})();
