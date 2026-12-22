/* Takoyama dashboard: Catalogue manager.
   The company adds and edits crops and varieties here, without code.
   Every new variety and every edit becomes a new version that a DIFFERENT person approves
   before the website changes. Older versions stay for restore; nothing is deleted.
   All writes go through supabase/catalogue.sql functions, which re-check role and maker-checker. */
(() => {
  const A = window.ADM, { esc, fmtD } = A;
  const $ = s => document.querySelector(s);
  const ST = { draft: "Not yet approved", published: "On website", unavailable: "Shown as unavailable", discontinued: "Discontinued (hidden)", archived: "Archived (hidden)" };
  const TYPES = ["F1 Hybrid", "Variety", "Open pollinated", "Hybrid"];
  const K = { builtIn: 50 };               // img/p1.webp … img/p50.webp ship with the website
  const D = { fam: [], prod: [], ver: [], apr: [], f: { q: "", fam: "", st: "", pending: false }, modal: null, msg: "" };
  const role = () => A.S.me?.role;
  const can = (...r) => r.includes(role());
  const editor = () => can("owner", "ceo", "catalogue");
  const demo = () => A.S.demo;
  const meId = () => demo() ? "demo-me" : A.S.me?.id;
  const src = img => img == null || img === "" ? "" : /^https:\/\//.test(String(img)) ? String(img) : `../img/p${img}.webp`;
  const cur = p => D.ver.find(v => v.product_id === p.id && v.version === p.current_version);
  const pend = p => D.ver.find(v => v.product_id === p.id && v.status === "review");
  const aprFor = v => v && D.apr.find(a => a.kind === "product_publish" && String(a.subject_id) === String(v.id) && ["pending", "more_info"].includes(a.status));
  const famName = id => D.fam.find(f => f.id === id)?.name || id || "";

  /* ---------- data */
  function sample() {
    const Vs = Function("return typeof V !== 'undefined' ? V : []")(), Fs = Function("return typeof FAMILIES !== 'undefined' ? FAMILIES : []")();
    const t = new Date().toISOString();
    D.fam = Fs.map((f, i) => ({ ...f, img: f.img != null ? String(f.img) : null, sort: (i + 1) * 10, visible: true }));
    D.prod = Vs.map((v, i) => ({ id: v.id, name: v.n, crop: v.c, family: v.f, seed_type: v.t, status: "published", current_version: 1, sort: (i + 1) * 10, updated_at: t }));
    let vid = 1;
    D.ver = Vs.map(v => { const { id, ...data } = v; return { id: vid++, product_id: id, version: 1, data, status: "published", author: "imported", note: "Imported from the company specification sheets", created_at: t }; });
    // One sample change from "another editor", so the approval step can be tried in the preview.
    const srq = D.ver.find(v => v.product_id === "beet-srq");
    if (srq) {
      const nv = { id: vid++, product_id: "beet-srq", version: 2, data: { ...srq.data, x: "Sweet and crispy root slices; deep red flesh without white rings." }, status: "review", author: "demo-editor", note: "Sample: clearer wording from the spec sheet", created_at: t };
      D.ver.push(nv);
      D.apr = [{ id: 9001, kind: "product_publish", subject_id: String(nv.id), status: "pending", requested_by: "demo-editor", reason: nv.note, created_at: t }];
    }
  }
  async function load() {
    if (demo()) return sample();
    const [f, p, v, a] = await Promise.all([
      A.sb.from("crop_families").select("*").order("sort"),
      A.sb.from("products").select("*").order("sort").limit(3000),
      A.sb.from("product_versions").select("*").order("version", { ascending: false }).limit(10000),
      A.sb.from("approvals").select("*").eq("kind", "product_publish").order("created_at", { ascending: false }).limit(500)]);
    D.fam = f.data || []; D.prod = p.data || []; D.ver = v.data || []; D.apr = a.data || [];
  }
  async function rpc(fn, args, ok) {
    const { data, error } = await A.sb.rpc(fn, args);
    if (error) { D.msg = "Not done: " + error.message; A.draw(); return null; }
    D.msg = ok; D.modal = null; await load(); A.draw(); return data ?? true;
  }

  /* ---------- list */
  const pill = (t, c = "") => `<span class="pill ${c}">${esc(t)}</span>`;
  const stPill = s => pill(ST[s] || s, s === "published" ? "converted" : s === "unavailable" ? "urgent" : s === "draft" ? "new" : "closed");
  const notice = () => D.msg ? `<div class="banner" style="background:#eef4ec;border-color:#cfe0c9;color:#234a2e">${esc(D.msg)}</div>` : "";
  function view() {
    const f = D.f, waiting = D.prod.filter(p => pend(p));
    const rows = D.prod.filter(p => (!f.fam || p.family === f.fam) && (f.st ? p.status === f.st : !["archived"].includes(p.status)) && (!f.pending || pend(p))
      && (!f.q || [p.name, p.crop, p.id, p.seed_type].join(" ").toLowerCase().includes(f.q.toLowerCase())));
    const k = (n, l, hl) => `<div class="kpi ${hl ? "hl" : ""}"><b>${n}</b><span>${l}</span></div>`;
    return `${notice()}<div class="kpis">${k(D.prod.filter(p => p.status === "published").length, "varieties on the website", 1)}${k(waiting.length, "changes waiting for approval")}${k(D.prod.filter(p => p.status === "unavailable").length, "shown as unavailable")}${k(D.prod.filter(p => ["archived", "discontinued"].includes(p.status)).length, "hidden (history kept)")}${k(D.fam.length, "crop families")}</div>
    <div class="card" style="margin-bottom:12px"><div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center">
      <input id="cq" placeholder="Search crop, variety, code…" value="${esc(f.q)}" style="flex:2 1 200px">
      <select id="cf" style="flex:1 1 160px"><option value="">All crop families</option>${D.fam.map(x => `<option value="${esc(x.id)}" ${f.fam === x.id ? "selected" : ""}>${esc(x.name)}</option>`).join("")}</select>
      <select id="cs" style="flex:1 1 150px"><option value="">All except archived</option>${Object.entries(ST).map(([a, b]) => `<option value="${a}" ${f.st === a ? "selected" : ""}>${b}</option>`).join("")}</select>
      <label style="display:flex;gap:6px;align-items:center;white-space:nowrap"><input type="checkbox" id="cp" ${f.pending ? "checked" : ""} style="width:auto;min-height:0"> Waiting for approval</label>
      ${editor() ? `<button class="btn dark" data-k="new">Add a variety</button><button class="btn" data-k="fams">Crop families</button>` : ""}</div>
      <p style="font-size:0.8125rem;color:var(--mute);margin:10px 0 0">The website changes only after a different team member approves. Write only facts from the company's specification sheets.</p></div>
    <div class="card">${rows.length ? `<div class="scroll"><table><tr><th></th><th>Variety</th><th>Family</th><th>Type</th><th>Status</th><th>Version</th></tr>
      ${rows.map(p => { const c = cur(p) || pend(p), w = pend(p), im = src((c?.data || {}).img); return `<tr data-k="open" data-id="${esc(p.id)}" style="cursor:pointer">
        <td style="width:56px">${im ? `<img src="${esc(im)}" alt="" style="width:44px;height:44px;object-fit:cover;border-radius:8px">` : `<span style="display:block;width:44px;height:44px;border-radius:8px;background:var(--tint)"></span>`}</td>
        <td><b>${esc(p.crop)} · ${esc(p.name)}</b><br><small style="color:var(--mute)">${esc(p.id)}</small></td><td>${esc(famName(p.family))}</td><td>${esc(p.seed_type || "")}</td>
        <td>${stPill(p.status)}${w ? `<br>${pill("change waiting", "high")}` : ""}</td><td>${p.current_version ? "v" + p.current_version : "none yet"}</td></tr>`; }).join("")}</table></div>` : `<p style="color:var(--mute)">Nothing matches.</p>`}</div>`;
  }

  /* ---------- detail */
  const LABEL = { n: "Variety name", c: "Crop", f: "Crop family", t: "Type", img: "Photo", d: "Days to first harvest", y: "Yield (q/ha)", season: "Season", s: "Specifications", x: "Distinctive note" };
  const show = (k, v) => v == null || v === "" ? "<i style='color:var(--mute)'>empty</i>" : k === "y" ? esc(v.join("–")) : k === "s" ? (v || []).map(r => `${esc(r[0])}: ${esc(r[1])}`).join("<br>") : k === "f" ? esc(famName(v)) : k === "img" ? `<img src="${esc(src(v))}" alt="" style="width:72px;height:72px;object-fit:cover;border-radius:8px">` : esc(v);
  function diff(a = {}, b = {}) {
    const keys = [...new Set([...Object.keys(LABEL), ...Object.keys(a), ...Object.keys(b)])].filter(k => JSON.stringify(a[k] ?? null) !== JSON.stringify(b[k] ?? null));
    if (!keys.length) return `<p style="color:var(--mute)">No visible change.</p>`;
    return `<div class="scroll"><table><tr><th>Field</th><th>Now on website</th><th>Proposed</th></tr>${keys.map(k => `<tr><td>${esc(LABEL[k] || k)}</td><td>${show(k, a[k])}</td><td style="background:color-mix(in srgb, var(--accent) 10%, transparent)">${show(k, b[k])}</td></tr>`).join("")}</table></div>`;
  }
  function detail(p) {
    const c = cur(p), w = pend(p), a = aprFor(w), mine = w && w.author === meId();
    const hist = D.ver.filter(v => v.product_id === p.id).sort((x, y) => y.version - x.version);
    const field = (l, v) => `<div style="display:grid;grid-template-columns:150px 1fr;gap:8px;padding:6px 0;border-bottom:1px solid var(--line)"><span style="color:var(--mute)">${l}</span><span>${v}</span></div>`;
    const d = (c || w)?.data || {};
    return `${stPill(p.status)} <small style="color:var(--mute)">code ${esc(p.id)}${p.current_version ? " · live version v" + p.current_version : ""}</small>
      ${w ? `<div class="card" style="margin:14px 0;border-color:var(--gold)"><h3 style="margin:0 0 6px">Change waiting for approval (v${w.version})</h3>
        <p style="margin:0 0 10px;font-size:0.875rem;color:var(--mute)">${esc(w.note || "")} · ${fmtD(w.created_at)}${w.author === "demo-editor" ? " · by the sample catalogue editor" : w.author && !demo() ? " · by " + esc(A.staffName(w.author)) : ""}</p>
        ${diff(c?.data, w.data)}
        ${a && editor() && !mine ? `<label style="margin-top:10px">Check note (what you compared it with)<input id="kan" placeholder="e.g. matches the 2026 spec sheet"></label>
          <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px"><button class="btn dark" data-k="approve" data-a="${a.id}" data-id="${esc(p.id)}">Approve and put on website</button><button class="btn" data-k="changes" data-a="${a.id}" data-id="${esc(p.id)}">Ask for changes</button></div>` : ""}
        ${mine ? `<p style="font-size:0.875rem;color:var(--mute);margin:10px 0 0">A different team member must approve your change.</p><button class="btn" data-k="withdraw" data-id="${esc(p.id)}" style="margin-top:8px">Withdraw my change</button>` : ""}</div>` : ""}
      <div style="margin:14px 0">${Object.keys(LABEL).filter(k => d[k] != null && d[k] !== "").map(k => field(LABEL[k], show(k, d[k]))).join("") || "<p>No approved version yet.</p>"}</div>
      ${editor() ? `<div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:16px">
        ${!w ? `<button class="btn dark" data-k="edit" data-id="${esc(p.id)}">Edit</button>` : ""}
        ${p.current_version && p.status === "published" ? `<button class="btn" data-k="st" data-s="unavailable" data-id="${esc(p.id)}">Mark unavailable</button>` : ""}
        ${p.current_version && p.status === "unavailable" ? `<button class="btn" data-k="st" data-s="published" data-id="${esc(p.id)}">Available again</button>` : ""}
        ${p.current_version && ["published", "unavailable"].includes(p.status) ? `<button class="btn" data-k="st" data-s="discontinued" data-id="${esc(p.id)}">Discontinue</button><button class="btn" data-k="st" data-s="archived" data-id="${esc(p.id)}">Archive</button>` : ""}
        ${["discontinued", "archived"].includes(p.status) && can("owner", "ceo") ? `<button class="btn" data-k="st" data-s="published" data-id="${esc(p.id)}">Bring back to website</button>` : ""}</div>` : ""}
      <h3>Version history</h3>
      <ul style="list-style:none;padding:0;margin:8px 0">${hist.map(v => `<li style="padding:8px 0;border-bottom:1px solid var(--line);display:flex;justify-content:space-between;gap:10px;align-items:center">
        <span><b>v${v.version}</b> · ${esc({ published: "live", archived: "earlier", review: "waiting", draft: "not approved" }[v.status] || v.status)} · ${fmtD(v.created_at)}<br><small style="color:var(--mute)">${esc(v.note || "")}</small></span>
        ${editor() && !w && v.status === "archived" ? `<button class="btn" data-k="restore" data-v="${v.version}" data-id="${esc(p.id)}">Restore this version</button>` : ""}</li>`).join("")}</ul>
      <p style="font-size:0.8125rem;color:var(--mute)">Restoring sends the old text for approval as a new version; nothing is overwritten or deleted.</p>`;
  }

  /* ---------- edit form */
  function form(p) {
    const base = p ? (pend(p) || cur(p))?.data || {} : {};
    const v = k => esc(base[k] ?? "");
    const pics = Array.from({ length: K.builtIn }, (_, i) => String(i + 1));
    return `${p ? "" : `<label>Short code (used in the web address, cannot change later)<input id="kx_id" placeholder="e.g. carrot-orange-king" pattern="[a-z0-9-]+"></label>`}
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:10px">
      <label>Crop<input id="kx_c" value="${v("c")}" placeholder="e.g. Carrot"></label><label>Variety name<input id="kx_n" value="${v("n")}" placeholder="e.g. Orange King"></label>
      <label>Crop family<select id="kx_f">${D.fam.map(f => `<option value="${esc(f.id)}" ${base.f === f.id ? "selected" : ""}>${esc(f.name)}</option>`).join("")}</select></label>
      <label>Type<input id="kx_t" value="${v("t")}" list="ktypes"></label>
      <label>Days to first harvest<input id="kx_d" value="${v("d")}" placeholder="e.g. 85–90"></label><label>Season<input id="kx_season" value="${v("season")}" placeholder="e.g. Rabi, kharif"></label>
      <label>Yield low (q/ha)<input id="kx_y0" type="number" min="0" step="any" value="${base.y ? base.y[0] : ""}"></label><label>Yield high (q/ha)<input id="kx_y1" type="number" min="0" step="any" value="${base.y ? base.y[1] : ""}"></label></div>
      <label>Specifications, one per line as Name: value<textarea id="kx_s" rows="7" placeholder="Root colour: Deep red">${esc((base.s || []).map(r => r[0] + ": " + r[1]).join("\n"))}</textarea></label>
      <label>Distinctive note (from the spec sheet)<textarea id="kx_x" rows="3">${v("x")}</textarea></label>
      <label>Photo</label><div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap"><img id="kx_prev" src="${esc(src(base.img))}" alt="" style="width:72px;height:72px;object-fit:cover;border-radius:8px;background:var(--tint)">
        <select id="kx_img" style="flex:1 1 160px"><option value="">No photo</option>${pics.map(n => `<option value="${n}" ${String(base.img) === n ? "selected" : ""}>Website photo ${n}</option>`).join("")}${/^https:/.test(String(base.img || "")) ? `<option value="${esc(base.img)}" selected>Uploaded photo</option>` : ""}</select>
        ${demo() ? "" : `<label class="btn" style="cursor:pointer">Upload a photo<input type="file" id="kx_file" accept="image/jpeg,image/png,image/webp" hidden></label>`}</div>
      <small style="color:var(--mute)">JPEG, PNG or WebP, up to 2 MB. Use real photos of this variety only.</small>
      <label>What changed and from which document?<input id="kx_note" placeholder="e.g. Updated from the 2026 specification sheet"></label>
      <datalist id="ktypes">${TYPES.map(t => `<option>${t}</option>`).join("")}</datalist>
      <p id="kx_err" style="color:#9b2c2c;font-size:0.875rem"></p>
      <button class="btn dark" data-k="save" data-id="${p ? esc(p.id) : ""}">Send for approval</button>`;
  }
  function read(prev = {}) {
    const g = id => ($("#" + id)?.value || "").trim();
    const d = { ...prev, n: g("kx_n"), c: g("kx_c"), f: g("kx_f") };
    const put = (k, val) => { if (val === "" || val == null) delete d[k]; else d[k] = val; };
    put("t", g("kx_t")); put("d", g("kx_d")); put("season", g("kx_season")); put("x", g("kx_x")); put("img", g("kx_img"));
    const y0 = g("kx_y0"), y1 = g("kx_y1"); put("y", y0 !== "" && y1 !== "" ? [Number(y0), Number(y1)] : null);
    const s = g("kx_s").split("\n").map(l => l.trim()).filter(Boolean).map(l => { const i = l.indexOf(":"); return i > 0 ? [l.slice(0, i).trim(), l.slice(i + 1).trim()] : null; });
    return { d: (put("s", s.length ? s : null), d), bad: s.some(x => !x), id: g("kx_id"), note: g("kx_note") };
  }
  function check(r) {
    const d = r.d;
    if (r.id !== undefined && r.id !== "" && !/^[a-z0-9][a-z0-9-]{2,40}$/.test(r.id)) return "Short code: lowercase letters, numbers and dashes, 3 to 41 characters.";
    if ($("#kx_id") && !r.id) return "Add a short code.";
    if ($("#kx_id") && D.prod.some(p => p.id === r.id)) return "That short code is already used.";
    if (d.c.length < 2) return "Add the crop name."; if (!d.n) return "Add the variety name.";
    if (r.bad) return "Each specification line needs a name, a colon, then the value.";
    if (d.s && d.s.length > 30) return "At most 30 specification lines.";
    if (d.y && (d.y[0] < 0 || d.y[1] < d.y[0])) return "Yield: low first, then high.";
    if ((d.x || "").length > 600) return "Distinctive note: at most 600 characters.";
    if (!r.note) return "Say what changed and from which document.";
    return "";
  }

  /* ---------- crop families */
  function families() {
    return `<p style="color:var(--mute);font-size:0.875rem;margin-top:0">Families group crops on the website. Changes here are saved straight away and logged.</p>
      ${D.fam.map(f => `<div class="card" style="margin-bottom:10px;display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:8px;align-items:end">
        <label>Name<input data-fam="${esc(f.id)}" data-fk="name" value="${esc(f.name)}"></label><label>Line under the name<input data-fam="${esc(f.id)}" data-fk="line" value="${esc(f.line || "")}"></label>
        <label>Photo number<input data-fam="${esc(f.id)}" data-fk="img" value="${esc(f.img || "")}"></label><label>Order<input data-fam="${esc(f.id)}" data-fk="sort" type="number" value="${esc(f.sort ?? 100)}"></label>
        <button class="btn" data-k="famsave" data-id="${esc(f.id)}">Save</button></div>`).join("")}
      <h3>Add a family</h3><div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:8px;align-items:end">
        <label>Code<input id="nf_id" placeholder="e.g. exotic"></label><label>Name<input id="nf_name" placeholder="e.g. Exotic vegetables"></label><label>Line<input id="nf_line"></label>
        <button class="btn dark" data-k="famadd">Add</button></div><p id="nf_err" style="color:#9b2c2c;font-size:0.875rem"></p>`;
  }

  /* ---------- modal + clicks */
  const openM = (title, body) => { D.modal = { title, body }; A.draw(); };
  const modal = () => D.modal ? `<div class="drawer on"><div class="s" data-k="close"></div><div class="p"><div style="display:flex;justify-content:space-between;align-items:center;gap:10px"><h2 style="font-size:1.6rem">${esc(D.modal.title)}</h2><button class="btn" data-k="close">Close</button></div>${D.modal.body()}</div></div>` : "";
  const prodBy = id => D.prod.find(p => p.id === id);
  const demoNewVersion = (p, data, note) => {
    const v = { id: Date.now(), product_id: p.id, version: Math.max(0, ...D.ver.filter(x => x.product_id === p.id).map(x => x.version)) + 1, data, status: "review", author: "demo-me", note, created_at: new Date().toISOString() };
    D.ver.push(v); D.apr.unshift({ id: v.id, kind: "product_publish", subject_id: String(v.id), status: "pending", requested_by: "demo-me", created_at: v.created_at });
  };

  async function click(e) {
    if (e.target.closest("[data-v]")) D.modal = null;
    const b = e.target.closest("[data-k]"); if (!b) return false;
    const c = b.dataset.k, id = b.dataset.id, p = id ? prodBy(id) : null;
    if (c === "close") { D.modal = null; A.draw(); return true; }
    if (c === "open") { openM(`${p.crop} · ${p.name}`, () => detail(prodBy(id))); return true; }
    if (c === "new") { openM("Add a variety", () => form(null)); return true; }
    if (c === "edit") { openM(`Edit ${p.crop} · ${p.name}`, () => form(prodBy(id))); return true; }
    if (c === "fams") { openM("Crop families", families); return true; }
    if (c === "save") {
      const prev = p ? (cur(p) || pend(p))?.data || {} : {};
      const r = read(prev), err = check(r); if (err) { $("#kx_err").textContent = err; return true; }
      if (demo()) {
        if (p) demoNewVersion(p, r.d, r.note);
        else { const np = { id: r.id, name: r.d.n, crop: r.d.c, family: r.d.f, seed_type: r.d.t, status: "draft", current_version: null, sort: 9999 }; D.prod.unshift(np); demoNewVersion(np, r.d, r.note); }
        D.modal = null; D.msg = "Sent for approval (preview only). In the live dashboard a different team member approves it before the website changes."; A.draw(); return true;
      }
      if (p) await rpc("save_product_draft", { p_product_id: p.id, p_data: r.d, p_note: r.note }, "Sent for approval. The website changes after a different team member approves.");
      else await rpc("new_product", { p_id: r.id, p_data: r.d, p_note: r.note }, "New variety sent for approval. It stays hidden until approved.");
      return true;
    }
    if (c === "approve" || c === "changes") {
      const note = ($("#kan")?.value || "").trim(); if (!note) { $("#kan").focus(); $("#kan").placeholder = "Required: what you compared it with"; return true; }
      const dec = c === "approve" ? "approved" : "changes_requested";
      if (demo()) {
        const w = pend(p), a = D.apr.find(x => String(x.id) === b.dataset.a); a.status = dec;
        if (dec === "approved") { D.ver.filter(v => v.product_id === p.id && v.status === "published").forEach(v => v.status = "archived"); w.status = "published"; p.current_version = w.version; if (p.status === "draft") p.status = "published"; Object.assign(p, { name: w.data.n, crop: w.data.c, family: w.data.f, seed_type: w.data.t }); }
        else w.status = "draft";
        D.msg = dec === "approved" ? "Approved (preview). In the live dashboard the website updates now." : "Sent back for changes (preview)."; A.draw(); return true;
      }
      await rpc("decide_approval", { p_id: Number(b.dataset.a), p_decision: dec, p_note: note }, dec === "approved" ? "Approved. The website shows the new version now." : "Sent back for changes.");
      return true;
    }
    if (c === "withdraw") {
      if (demo()) { const w = pend(p); w.status = "draft"; const a = aprFor(w); if (a) a.status = "withdrawn"; D.msg = "Withdrawn (preview)."; A.draw(); return true; }
      await rpc("withdraw_product_draft", { p_product_id: p.id }, "Your change was withdrawn."); return true;
    }
    if (c === "st") {
      const s = b.dataset.s, reason = prompt(`Reason for "${ST[s]}" (kept in the log):`); if (!reason) return true;
      if (demo()) { p.status = s; D.msg = `${ST[s]} (preview).`; A.draw(); return true; }
      await rpc("set_product_status", { p_product_id: p.id, p_status: s, p_reason: reason }, "Saved: " + ST[s] + "."); return true;
    }
    if (c === "restore") {
      const v = D.ver.find(x => x.product_id === p.id && x.version === Number(b.dataset.v));
      if (demo()) { demoNewVersion(p, { ...v.data }, "Restore of version " + v.version); D.msg = "Old version sent for approval (preview)."; A.draw(); return true; }
      await rpc("rollback_product", { p_product_id: p.id, p_version: v.version }, "Old version sent for approval."); return true;
    }
    if (c === "famsave") {
      const g = k => document.querySelector(`[data-fam="${CSS.escape(id)}"][data-fk="${k}"]`).value.trim();
      const rec = { id, name: g("name"), line: g("line"), img: g("img"), sort: Number(g("sort")) || 100, visible: true };
      if (demo()) { Object.assign(D.fam.find(f => f.id === id), rec); D.msg = "Family saved (preview)."; A.draw(); return true; }
      await rpc("save_family", { p: rec }, "Family saved."); return true;
    }
    if (c === "famadd") {
      const rec = { id: $("#nf_id").value.trim(), name: $("#nf_name").value.trim(), line: $("#nf_line").value.trim(), sort: (D.fam.length + 1) * 10, visible: true };
      if (!/^[a-z][a-z0-9-]{1,30}$/.test(rec.id)) { $("#nf_err").textContent = "Code: lowercase letters, numbers and dashes."; return true; }
      if (rec.name.length < 2) { $("#nf_err").textContent = "Add a name."; return true; }
      if (D.fam.some(f => f.id === rec.id)) { $("#nf_err").textContent = "That code is already used."; return true; }
      if (demo()) { D.fam.push(rec); A.draw(); return true; }
      await rpc("save_family", { p: rec }, "Family added."); return true;
    }
    return false;
  }

  async function upload(file) {
    const err = $("#kx_err");
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) { err.textContent = "Only JPEG, PNG or WebP photos."; return; }
    if (file.size > 2 * 1024 * 1024) { err.textContent = "Photo is larger than 2 MB. Please resize it."; return; }
    const ext = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" }[file.type];
    const path = `${(($("#kx_id")?.value || "").trim() || "variety").replace(/[^a-z0-9-]/g, "")}/${Date.now()}.${ext}`;
    err.textContent = "Uploading…";
    const { error } = await A.sb.storage.from("catalogue").upload(path, file, { contentType: file.type, upsert: false });
    if (error) { err.textContent = "Upload failed: " + error.message; return; }
    const url = A.sb.storage.from("catalogue").getPublicUrl(path).data.publicUrl;
    const sel = $("#kx_img"); const o = document.createElement("option"); o.value = url; o.textContent = "Uploaded photo"; sel.appendChild(o); sel.value = url;
    $("#kx_prev").src = url; err.textContent = "Photo uploaded. It shows on the website only after approval.";
  }

  document.addEventListener("input", e => { if (e.target.id === "cq") { D.f.q = e.target.value; const s = e.target.selectionStart; A.draw(); $("#cq").focus(); $("#cq").setSelectionRange(s, s); } });
  document.addEventListener("change", e => {
    const m = { cf: "fam", cs: "st" }[e.target.id]; if (m) { D.f[m] = e.target.value; A.draw(); }
    if (e.target.id === "cp") { D.f.pending = e.target.checked; A.draw(); }
    if (e.target.id === "kx_img") $("#kx_prev").src = src(e.target.value);
    if (e.target.id === "kx_file" && e.target.files[0]) upload(e.target.files[0]);
  });

  // Plug into the dashboard's view registry, before Contacts.
  const C = window.COM; if (!C) return;
  const base = { has: C.has, title: C.title, view: C.view, nav: C.nav, click: C.click, load: C.load, modal: C.modal };
  Object.assign(C, {
    has: v => v === "catalog" || base.has(v),
    title: v => v === "catalog" ? "Catalogue manager" : base.title(v),
    view: v => { if (v !== "catalog") return base.view(v); const h = view(); D.msg = ""; return h; },
    nav: () => { const n = base.nav(); n.splice(0, 0, ["catalog", "Catalogue manager", D.prod.filter(p => pend(p)).length]); return n; },
    click: async e => (await click(e)) || base.click(e),
    load: async () => { await base.load(); await load(); },
    modal: () => modal() || base.modal(),
  });
})();
