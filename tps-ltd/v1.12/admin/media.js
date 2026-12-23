/* Takoyama dashboard: Video manager and Document centre.
   Videos: add a YouTube link or upload a short file, a DIFFERENT person reviews it, then it shows on the website.
   Documents: each file is a new version; the server checks the real file bytes; a different person approves;
   who can open a document follows its audience (public, staff, management, finance). Nothing is deleted.
   All writes go through supabase/media.sql functions, which re-check role and maker-checker. */
(() => {
  const A = window.ADM, { esc, fmtD } = A;
  const $ = s => document.querySelector(s);
  const role = () => A.S.me?.role;
  const can = (...r) => r.includes(role());
  const demo = () => A.S.demo;
  const meId = () => demo() ? "demo-me" : A.S.me?.id;
  const D = { vid: [], doc: [], ver: [], fv: { q: "", st: "" }, fd: { q: "", cat: "", aud: "" }, modal: null, msg: "" };

  const TOPIC = { company: "Company", crop: "Crop and variety", field: "Field and farmers", howto: "How-to", event: "Events" };
  const AT = { home: "Home page", library: "Video library", variety: "Variety page" };
  const VST = { draft: "Not yet approved", published: "On website", hidden: "Hidden", archived: "Archived" };
  const CAT = { licence: "Licence", registration: "Registration", certificate: "Certificate", test_report: "Test report", brochure: "Brochure", price_list: "Price list", policy: "Policy", agreement: "Agreement", sop: "Procedure (SOP)", finance: "Finance", other: "Other" };
  const AUD = { public: "Public (website)", staff: "All staff", management: "Management only", finance: "Finance only" };
  const EXT = ["pdf", "png", "jpg", "jpeg", "webp", "docx", "xlsx"];
  // Same rules as supabase/media.sql, so buttons match what the database allows.
  const vEditor = () => can("owner", "ceo", "catalogue", "crm");
  const vReviewer = () => can("owner", "ceo", "catalogue");
  const canWrite = a => ({ public: ["owner", "ceo", "catalogue", "crm", "tech"], staff: ["owner", "ceo", "catalogue", "crm", "tech", "sales", "regional", "finance", "accounts"], management: ["owner", "ceo"], finance: ["owner", "ceo", "finance", "accounts"] }[a] || []).includes(role());
  const canApprove = a => (a === "finance" ? ["owner", "ceo", "finance"] : ["owner", "ceo"]).includes(role());
  const canRead = a => ({ management: ["owner", "ceo", "auditor"], finance: ["owner", "ceo", "finance", "accounts", "auditor"] }[a] || null)?.includes(role()) ?? true;

  const ytId = s => { s = String(s || "").trim(); const m = s.match(/(?:youtu\.be\/|v=|\/shorts\/|\/embed\/|\/live\/)([A-Za-z0-9_-]{11})/); return m ? m[1] : /^[A-Za-z0-9_-]{11}$/.test(s) ? s : ""; };
  const thumb = d => !d ? "" : d.poster ? (/^https:\/\//.test(d.poster) ? d.poster : `../img/p${d.poster}.webp`) : d.src === "youtube" && d.yt ? `https://i.ytimg.com/vi/${d.yt}/mqdefault.jpg` : "";
  const days = d => d ? Math.ceil((new Date(d + "T00:00:00") - new Date(new Date().toDateString())) / 864e5) : null;
  const size = n => n > 1048576 ? (n / 1048576).toFixed(1) + " MB" : Math.max(1, Math.round(n / 1024)) + " KB";
  const pill = (t, c = "") => `<span class="pill ${c}">${esc(t)}</span>`;
  const notice = () => D.msg ? `<div class="banner" style="background:#eef4ec;border-color:#cfe0c9;color:#234a2e">${esc(D.msg)}</div>` : "";
  const k = (n, l, hl) => `<div class="kpi ${hl ? "hl" : ""}"><b>${n}</b><span>${l}</span></div>`;
  const products = () => Function("return typeof V !== 'undefined' ? V : []")();
  const families = () => Function("return typeof FAMILIES !== 'undefined' ? FAMILIES : []")();

  /* ---------- data */
  function sample() {
    const t = new Date().toISOString();
    // Preview only. These are clearly marked samples, not company records.
    D.vid = [
      { id: 1, status: "published", live: { t: "Sample: company introduction", s: "Example entry to show how the library works.", src: "youtube", yt: "aqz-KE-bpKQ", topic: "company", at: ["home", "library"], poster: "12", consent: true }, pending: null, sort: 10, updated_at: t },
      { id: 2, status: "draft", live: null, pending: { t: "Sample: Super Ruby Queen field walk", s: "Example of a video waiting for review.", src: "youtube", yt: "aqz-KE-bpKQ", topic: "crop", prod: "beet-srq", at: ["library", "variety"], poster: "3", consent: false }, pending_by: "demo-editor", pending_note: "Sample: new field video", sort: 20, updated_at: t },
    ];
    D.doc = [
      { id: 1, title: "Sample: seed licence (example only)", category: "licence", audience: "public", reference: "[as printed]", expires_on: new Date(Date.now() + 40 * 864e5).toISOString().slice(0, 10), status: "approved", current_version: 1, updated_at: t },
      { id: 2, title: "Sample: dispatch procedure", category: "sop", audience: "staff", reference: "", expires_on: null, status: "draft", current_version: null, updated_at: t },
    ];
    D.ver = [
      { id: 1, doc_id: 1, version: 1, file_name: "licence-scan.pdf", size_bytes: 284000, file_check: "passed", file_check_detail: "Checked PDF (sample)", review: "approved", uploaded_by: "demo-editor", uploaded_at: t, note: "Sample", reviewed_at: t },
      { id: 2, doc_id: 2, version: 1, file_name: "dispatch-sop.docx", size_bytes: 41000, file_check: "passed", file_check_detail: "Checked DOCX (sample)", review: "pending", uploaded_by: "demo-editor", uploaded_at: t, note: "Sample: first draft" },
    ];
  }
  async function load() {
    if (demo()) return sample();
    const [v, d, r] = await Promise.all([
      A.sb.from("videos").select("*").order("sort").limit(2000),
      A.sb.from("documents").select("*").order("updated_at", { ascending: false }).limit(5000),
      A.sb.from("document_versions").select("*").order("version", { ascending: false }).limit(20000)]);
    D.vid = v.data || []; D.doc = d.data || []; D.ver = r.data || [];
  }
  async function rpc(fn, args, ok) {
    const { data, error } = await A.sb.rpc(fn, args);
    if (error) { D.msg = "Not done: " + error.message; A.draw(); return null; }
    D.msg = ok; D.modal = null; await load(); A.draw(); return data ?? true;
  }
  const openM = (title, body) => { D.modal = { title, body }; A.draw(); };
  const modal = () => D.modal ? `<div class="drawer on"><div class="s" data-m="close"></div><div class="p"><div style="display:flex;justify-content:space-between;align-items:center;gap:10px"><h2 style="font-size:1.6rem">${esc(D.modal.title)}</h2><button class="btn" data-m="close">Close</button></div>${D.modal.body()}</div></div>` : "";

  /* ================= VIDEOS ================= */
  const vData = v => v.pending || v.live || {};
  function videos() {
    const f = D.fv, w = D.vid.filter(v => v.pending);
    const rows = D.vid.filter(v => (f.st ? v.status === f.st : v.status !== "archived") && (!f.q || JSON.stringify(vData(v)).toLowerCase().includes(f.q.toLowerCase())));
    return `${notice()}<div class="kpis">${k(D.vid.filter(v => v.status === "published").length, "videos on the website", 1)}${k(w.length, "waiting for review")}${k(D.vid.filter(v => v.status === "hidden").length, "hidden")}${k(D.vid.filter(v => v.status === "archived").length, "archived")}${k(D.vid.filter(v => v.live?.src === "youtube").length, "free YouTube links")}</div>
    <div class="card" style="margin-bottom:12px"><div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center">
      <input id="mx_q" placeholder="Search title, crop…" value="${esc(f.q)}" style="flex:2 1 200px">
      <select id="mx_st" style="flex:1 1 150px"><option value="">All except archived</option>${Object.entries(VST).map(([a, b]) => `<option value="${a}" ${f.st === a ? "selected" : ""}>${b}</option>`).join("")}</select>
      ${vEditor() ? `<button class="btn dark" data-m="vnew">Add a video</button>` : ""}</div>
      <p style="font-size:0.8125rem;color:var(--mute);margin:10px 0 0">Tip: upload videos to the company YouTube channel and paste the link here. That costs nothing and plays well on slow mobile networks. A different team member must review each video before it shows.</p></div>
    <div class="card">${rows.length ? `<div class="scroll"><table><tr><th></th><th>Video</th><th>Topic</th><th>Shown on</th><th>Status</th></tr>
      ${rows.map(v => { const d = vData(v), im = thumb(d); return `<tr data-m="vopen" data-id="${v.id}" style="cursor:pointer">
        <td style="width:92px">${im ? `<img src="${esc(im)}" alt="" style="width:80px;height:45px;object-fit:cover;border-radius:6px">` : `<span style="display:block;width:80px;height:45px;border-radius:6px;background:var(--tint)"></span>`}</td>
        <td><b>${esc(d.t || "")}</b><br><small style="color:var(--mute)">${d.src === "youtube" ? "YouTube" : "Uploaded file"}${d.dur ? " · " + esc(d.dur) : ""}</small></td>
        <td>${esc(TOPIC[d.topic] || "")}</td><td>${(d.at || []).map(a => esc(AT[a])).join(", ")}</td>
        <td>${pill(VST[v.status], v.status === "published" ? "converted" : v.status === "draft" ? "new" : "closed")}${v.pending ? `<br>${pill(v.feedback ? "changes asked" : "review waiting", "high")}` : ""}</td></tr>`; }).join("")}</table></div>` : `<p style="color:var(--mute)">No videos yet. Add the first one with “Add a video”.</p>`}</div>`;
  }
  const player = d => d.src === "youtube" && d.yt
    ? `<div style="position:relative;aspect-ratio:16/9;border-radius:12px;overflow:hidden;background:#000;margin:12px 0"><iframe src="https://www.youtube-nocookie.com/embed/${esc(d.yt)}?rel=0" title="${esc(d.t)}" allow="encrypted-media; picture-in-picture" allowfullscreen loading="lazy" style="position:absolute;inset:0;width:100%;height:100%;border:0"></iframe></div>`
    : d.src === "file" && d.file && A.sb ? `<video controls preload="metadata" style="width:100%;border-radius:12px;margin:12px 0" src="${esc(A.sb.storage.from("videos").getPublicUrl(d.file).data.publicUrl)}"></video>` : "";
  const vFields = d => `<dl><dt>Title</dt><dd>${esc(d.t || "")}</dd><dt>Summary</dt><dd>${esc(d.s || "")}</dd><dt>Topic</dt><dd>${esc(TOPIC[d.topic] || "")}</dd>
    <dt>Variety</dt><dd>${esc(products().find(p => p.id === d.prod)?.n || d.prod || "")}</dd><dt>Crop family</dt><dd>${esc(families().find(f => f.id === d.fam)?.name || d.fam || "")}</dd>
    <dt>Shown on</dt><dd>${(d.at || []).map(a => esc(AT[a])).join(", ")}</dd><dt>Duration · language</dt><dd>${esc([d.dur, d.lang].filter(Boolean).join(" · "))}</dd>
    <dt>Permission</dt><dd>${d.consent ? "Confirmed: company may use it, people shown agreed" : "Not confirmed yet"}</dd></dl>`;
  function vDetail(v) {
    const own = v.pending && v.pending_by === meId();
    return `${v.live ? `<h3 style="margin-top:14px">Now on the website</h3>${player(v.live)}${vFields(v.live)}` : `<p style="color:var(--mute)">Not on the website yet.</p>`}
    ${v.pending ? `<div class="card" style="background:#fff8ec;border-color:#f0dcb4"><h3>Change waiting for review</h3><p style="font-size:0.875rem">Note: ${esc(v.pending_note || "")}</p>${v.feedback ? `<p style="font-size:0.875rem;color:#9b3a22">Reviewer asked: ${esc(v.feedback)}</p>` : ""}${player(v.pending)}${vFields(v.pending)}
      ${vReviewer() && !own ? `<label style="font-size:0.8125rem">Check note (required)</label><input id="mx_an" placeholder="e.g. Watched in full, permission letter on file">
        <p style="font-size:0.8125rem;color:var(--mute)">Approve only after watching the whole video and confirming the company may use it.</p>
        <div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn dark" data-m="vapprove" data-id="${v.id}">Approve</button><button class="btn" data-m="vchanges" data-id="${v.id}">Ask for changes</button></div>` : ""}
      ${own ? `<p style="font-size:0.8125rem;color:var(--mute)">You made this change, so a different team member must review it.</p>` : ""}
      ${own || can("owner", "ceo") ? `<button class="btn" data-m="vwithdraw" data-id="${v.id}" style="margin-top:8px">Withdraw change</button>` : ""}</div>` : ""}
    <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:14px">
      ${vEditor() && v.status !== "archived" ? `<button class="btn dark" data-m="vedit" data-id="${v.id}">${v.pending && own ? "Edit my change" : "Edit"}</button>` : ""}
      ${vReviewer() && v.live ? ["published", "hidden", "archived"].filter(s => s !== v.status && (v.status !== "archived" || can("owner", "ceo"))).map(s => `<button class="btn" data-m="vst" data-s="${s}" data-id="${v.id}">${{ published: "Show on website", hidden: "Hide", archived: "Archive" }[s]}</button>`).join("") : ""}
      ${vReviewer() ? `<label style="display:flex;gap:6px;align-items:center;font-size:0.8125rem">Order <input id="mx_sort" type="number" value="${v.sort}" style="width:80px"></label><button class="btn" data-m="vsort" data-id="${v.id}">Save order</button>` : ""}</div>`;
  }
  function vForm(v) {
    const d = v ? { ...vData(v) } : { src: "youtube", topic: "crop", at: ["library"] };
    const opt = (o, sel) => Object.entries(o).map(([a, b]) => `<option value="${a}" ${sel === a ? "selected" : ""}>${esc(b)}</option>`).join("");
    return `<div style="display:grid;gap:10px;margin-top:12px">
      <label>Title<input id="mx_t" maxlength="100" value="${esc(d.t || "")}"></label>
      <label>Short summary<textarea id="mx_s" maxlength="400" rows="2">${esc(d.s || "")}</textarea></label>
      <label>Source<select id="mx_src">${opt({ youtube: "YouTube link (recommended, free)", file: "Upload a file (MP4 or WebM, up to 50 MB)" }, d.src)}</select></label>
      <label id="mx_ytw" ${d.src === "file" ? "hidden" : ""}>YouTube link<input id="mx_yt" placeholder="https://www.youtube.com/watch?v=…" value="${esc(d.yt ? "https://youtu.be/" + d.yt : "")}"></label>
      <div id="mx_fw" ${d.src === "file" ? "" : "hidden"}><input type="file" id="mx_file" accept="video/mp4,video/webm" ${demo() ? "disabled" : ""}><input type="hidden" id="mx_path" value="${esc(d.file || "")}"><small id="mx_fs" style="color:var(--mute)">${d.file ? "File uploaded." : demo() ? "Uploads work once the database is connected." : ""}</small></div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">
        <label>Topic<select id="mx_topic">${opt(TOPIC, d.topic)}</select></label>
        <label>Variety (optional)<select id="mx_prod"><option value="">None</option>${products().map(p => `<option value="${esc(p.id)}" ${d.prod === p.id ? "selected" : ""}>${esc(p.c + " · " + p.n)}</option>`).join("")}</select></label>
        <label>Crop family (optional)<select id="mx_fam"><option value="">None</option>${families().map(f => `<option value="${esc(f.id)}" ${d.fam === f.id ? "selected" : ""}>${esc(f.name)}</option>`).join("")}</select></label>
        <label>Poster photo number or https link (optional)<input id="mx_poster" value="${esc(d.poster || "")}" placeholder="e.g. 12"></label>
        <label>Duration (optional)<input id="mx_dur" maxlength="12" value="${esc(d.dur || "")}" placeholder="3:20"></label>
        <label>Language (optional)<input id="mx_lang" maxlength="30" value="${esc(d.lang || "")}" placeholder="Hindi"></label></div>
      <fieldset style="border:1px solid var(--line);border-radius:12px;padding:10px"><legend style="font-size:0.8125rem">Show on</legend>${Object.entries(AT).map(([a, b]) => `<label style="display:inline-flex;gap:6px;align-items:center;margin-right:14px"><input type="checkbox" class="mx_at" value="${a}" ${(d.at || []).includes(a) ? "checked" : ""} style="width:auto;min-height:0">${b}</label>`).join("")}</fieldset>
      <label style="display:flex;gap:8px;align-items:flex-start"><input type="checkbox" id="mx_consent" ${d.consent ? "checked" : ""} style="width:auto;min-height:0;margin-top:4px"><span>The company owns this video or has written permission to use it, and every farmer or person who can be recognised agreed to appear.</span></label>
      <label>What changed (required, kept in the log)<input id="mx_note" maxlength="300"></label>
      <p id="mx_err" style="color:#9b3a22;font-size:0.875rem;margin:0"></p>
      <button class="btn dark" data-m="vsave" ${v ? `data-id="${v.id}"` : ""}>Send for review</button></div>`;
  }
  function vRead() {
    const g = id => ($("#" + id)?.value || "").trim(), src = g("mx_src");
    const d = { t: g("mx_t"), s: g("mx_s"), src, topic: g("mx_topic"), at: [...document.querySelectorAll(".mx_at:checked")].map(x => x.value), consent: $("#mx_consent").checked };
    if (src === "youtube") d.yt = ytId(g("mx_yt")); else d.file = g("mx_path");
    for (const [key, id] of [["prod", "mx_prod"], ["fam", "mx_fam"], ["poster", "mx_poster"], ["dur", "mx_dur"], ["lang", "mx_lang"]]) if (g(id)) d[key] = g(id);
    let err = "";
    if (d.t.length < 3) err = "Add a title (3 to 100 characters).";
    else if (src === "youtube" && !d.yt) err = "Paste a valid YouTube link.";
    else if (src === "file" && !d.file) err = "Upload the video file first.";
    else if (d.poster && !/^([0-9]{1,3}|https:\/\/[^\s"<>]{8,250})$/.test(d.poster)) err = "Poster must be a photo number or an https link.";
    else if (!d.at.length) err = "Choose where it should show.";
    else if (g("mx_note").length < 3) err = "Write what changed.";
    return { d, note: g("mx_note"), err };
  }
  async function vUpload(file) {
    const s = $("#mx_fs");
    if (!["video/mp4", "video/webm"].includes(file.type)) { s.textContent = "Only MP4 or WebM files."; return; }
    if (file.size > 50 * 1024 * 1024) { s.textContent = "File is larger than 50 MB. Use a YouTube link instead."; return; }
    const head = new Uint8Array(await file.slice(0, 12).arrayBuffer());
    const isMp4 = String.fromCharCode(...head.slice(4, 8)) === "ftyp", isWebm = head[0] === 0x1a && head[1] === 0x45 && head[2] === 0xdf && head[3] === 0xa3;
    if (!(isMp4 || isWebm)) { s.textContent = "This file is not a real MP4 or WebM video."; return; }
    const path = `${(($("#mx_topic")?.value) || "video")}/${Date.now()}.${isMp4 ? "mp4" : "webm"}`;
    s.textContent = "Uploading…";
    const { error } = await A.sb.storage.from("videos").upload(path, file, { contentType: isMp4 ? "video/mp4" : "video/webm", upsert: false });
    if (error) { s.textContent = "Upload failed: " + error.message; return; }
    $("#mx_path").value = path; s.textContent = "Uploaded. It shows on the website only after review.";
  }

  /* ================= DOCUMENTS ================= */
  const dVers = d => D.ver.filter(v => v.doc_id === d.id).sort((a, b) => b.version - a.version);
  const dPend = d => D.ver.find(v => v.doc_id === d.id && v.review === "pending");
  const expiry = d => { const n = days(d.expires_on); return n == null ? "" : n < 0 ? pill("expired", "urgent") : n <= 60 ? pill(`expires in ${n} days`, "high") : ""; };
  function docs() {
    const f = D.fd, vis = D.doc.filter(d => canRead(d.audience));
    const rows = vis.filter(d => (!f.cat || d.category === f.cat) && (!f.aud || d.audience === f.aud) && (f.cat === "" && !f.q ? d.status !== "archived" : true)
      && (!f.q || [d.title, d.reference, CAT[d.category]].join(" ").toLowerCase().includes(f.q.toLowerCase())));
    const soon = vis.filter(d => d.status !== "archived" && days(d.expires_on) != null && days(d.expires_on) <= 60);
    const writable = Object.keys(AUD).some(canWrite);
    return `${notice()}<div class="kpis">${k(vis.filter(d => d.status === "approved").length, "approved documents", 1)}${k(vis.filter(d => dPend(d)).length, "files waiting for review")}${k(soon.length, "expired or expiring in 60 days")}${k(vis.filter(d => d.audience === "public" && d.status === "approved").length, "on the website")}${k(vis.filter(d => d.status === "archived").length, "archived")}</div>
    ${soon.length ? `<div class="banner">Renew soon: ${soon.map(d => `${esc(d.title)} (${days(d.expires_on) < 0 ? "expired" : days(d.expires_on) + " days"})`).join(", ")}</div>` : ""}
    <div class="card" style="margin-bottom:12px"><div style="display:flex;gap:10px;flex-wrap:wrap;align-items:center">
      <input id="dc_q" placeholder="Search title or number…" value="${esc(f.q)}" style="flex:2 1 200px">
      <select id="dc_cat" style="flex:1 1 140px"><option value="">All types</option>${Object.entries(CAT).map(([a, b]) => `<option value="${a}" ${f.cat === a ? "selected" : ""}>${b}</option>`).join("")}</select>
      <select id="dc_aud" style="flex:1 1 140px"><option value="">Everyone I can see</option>${Object.entries(AUD).filter(([a]) => canRead(a)).map(([a, b]) => `<option value="${a}" ${f.aud === a ? "selected" : ""}>${b}</option>`).join("")}</select>
      ${writable ? `<button class="btn dark" data-m="dnew">Add a document</button>` : ""}</div>
      <p style="font-size:0.8125rem;color:var(--mute);margin:10px 0 0">Files: PDF, JPEG, PNG, WebP, Word (.docx) or Excel (.xlsx), up to 10 MB. Each upload becomes a new version; older versions are kept. The server checks every file, and a different person approves it.</p></div>
    <div class="card">${rows.length ? `<div class="scroll"><table><tr><th>Document</th><th>Type</th><th>Who can see</th><th>Version</th><th>Status</th></tr>
      ${rows.map(d => `<tr data-m="dopen" data-id="${d.id}" style="cursor:pointer"><td><b>${esc(d.title)}</b>${d.reference ? `<br><small style="color:var(--mute)">${esc(d.reference)}</small>` : ""}</td>
        <td>${esc(CAT[d.category])}</td><td>${esc(AUD[d.audience])}</td><td>${d.current_version ? "v" + d.current_version : "none yet"}</td>
        <td>${pill(d.status === "approved" ? "Approved" : d.status === "archived" ? "Archived" : "No approved file yet", d.status === "approved" ? "converted" : d.status === "archived" ? "closed" : "new")} ${expiry(d)}${dPend(d) ? `<br>${pill("file waiting", "high")}` : ""}</td></tr>`).join("")}</table></div>` : `<p style="color:var(--mute)">No documents yet.</p>`}</div>`;
  }
  const checkPill = v => v.file_check === "passed" ? pill("file check passed", "converted") : v.file_check === "failed" ? pill("file check failed", "urgent") : pill("file check running", "new");
  function dDetail(d) {
    const p = dPend(d), w = canWrite(d.audience);
    return `<dl><dt>Type</dt><dd>${esc(CAT[d.category])}</dd><dt>Who can see</dt><dd>${esc(AUD[d.audience])}</dd><dt>Number</dt><dd>${esc(d.reference || "")}</dd>
      <dt>Issued · expires</dt><dd>${esc([d.issued_on, d.expires_on].filter(Boolean).join(" → "))} ${expiry(d)}</dd><dt>Notes</dt><dd>${esc(d.notes || "")}</dd></dl>
    ${p ? `<div class="card" style="background:#fff8ec;border-color:#f0dcb4"><h3>Version ${p.version} waiting for review</h3>
      <p style="font-size:0.875rem">${esc(p.file_name)} · ${size(p.size_bytes)} · ${checkPill(p)}<br><small style="color:var(--mute)">${esc(p.file_check_detail || "")}</small><br>Note: ${esc(p.note || "")}</p>
      <button class="btn" data-m="dview" data-id="${d.id}" data-v="${p.version}">Open file</button>
      ${canApprove(d.audience) && p.uploaded_by !== meId() ? `<label style="display:block;font-size:0.8125rem;margin-top:10px">Check note (required)<input id="dc_an" placeholder="e.g. Matches the original, number checked"></label>
        <div style="display:flex;gap:8px;margin-top:8px"><button class="btn dark" data-m="dapprove" data-vid="${p.id}" ${p.file_check !== "passed" ? "disabled title='Waits for the file check'" : ""}>Approve</button><button class="btn" data-m="dchanges" data-vid="${p.id}">Ask for changes</button></div>` : ""}
      ${p.uploaded_by === meId() ? `<p style="font-size:0.8125rem;color:var(--mute)">You uploaded this file, so a different person must approve it.</p>` : ""}
      ${p.uploaded_by === meId() || can("owner", "ceo") ? `<button class="btn" data-m="dwithdraw" data-vid="${p.id}" style="margin-top:8px">Withdraw</button>` : ""}</div>` : ""}
    ${w && !p && d.status !== "archived" ? `<div class="card"><h3>Upload ${d.current_version ? "a new version" : "the file"}</h3><input type="file" id="dc_file" data-id="${d.id}" accept=".pdf,.png,.jpg,.jpeg,.webp,.docx,.xlsx">
      <label style="display:block;margin-top:8px">Note (required)<input id="dc_note" maxlength="300" placeholder="e.g. Renewed licence, scan of original"></label><p id="dc_err" style="color:#9b3a22;font-size:0.875rem;margin:6px 0 0"></p>
      <button class="btn dark" data-m="dup" data-id="${d.id}" style="margin-top:8px">Upload for review</button></div>` : ""}
    <h3 style="margin-top:16px">Versions</h3>${dVers(d).length ? `<div class="scroll"><table><tr><th>Version</th><th>File</th><th>Status</th><th></th></tr>${dVers(d).map(v => `<tr><td>v${v.version}</td><td>${esc(v.file_name)}<br><small style="color:var(--mute)">${size(v.size_bytes)} · ${fmtD(v.uploaded_at)}</small></td>
      <td>${pill({ approved: "current", superseded: "older version", pending: "waiting", changes_requested: "changes asked", withdrawn: "withdrawn" }[v.review], v.review === "approved" ? "converted" : v.review === "pending" ? "high" : "closed")}${v.review_note ? `<br><small>${esc(v.review_note)}</small>` : ""}</td>
      <td><button class="btn" data-m="dview" data-id="${d.id}" data-v="${v.version}">Open</button></td></tr>`).join("")}</table></div>` : `<p style="color:var(--mute)">No file yet.</p>`}
    <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:14px">${w && d.status !== "archived" ? `<button class="btn" data-m="dedit" data-id="${d.id}">Edit details</button>` : ""}
      ${can("owner", "ceo") ? `<button class="btn" data-m="darch" data-id="${d.id}" data-a="${d.status === "archived" ? "0" : "1"}">${d.status === "archived" ? "Restore" : "Archive"}</button>` : ""}</div>`;
  }
  function dForm(d) {
    const x = d || { category: "licence", audience: "staff" };
    const auds = Object.entries(AUD).filter(([a]) => canWrite(a) && (!d || a === d.audience || can("owner", "ceo")));
    return `<div style="display:grid;gap:10px;margin-top:12px">
      <label>Title<input id="dc_t" maxlength="120" value="${esc(x.title || "")}"></label>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">
      <label>Type<select id="dc_c">${Object.entries(CAT).map(([a, b]) => `<option value="${a}" ${x.category === a ? "selected" : ""}>${b}</option>`).join("")}</select></label>
      <label>Who can see<select id="dc_a">${auds.map(([a, b]) => `<option value="${a}" ${x.audience === a ? "selected" : ""}>${b}</option>`).join("")}</select></label>
      <label>Number as printed (optional)<input id="dc_r" maxlength="60" value="${esc(x.reference || "")}"></label><span></span>
      <label>Issued on (optional)<input id="dc_i" type="date" value="${esc(x.issued_on || "")}"></label>
      <label>Expires on (optional)<input id="dc_e" type="date" value="${esc(x.expires_on || "")}"></label></div>
      <label>Notes (optional)<textarea id="dc_n" maxlength="500" rows="2">${esc(x.notes || "")}</textarea></label>
      ${d ? `<label>Reason for the change (required)<input id="dc_why" maxlength="200"></label>` : ""}
      <p style="font-size:0.8125rem;color:var(--mute);margin:0">“Public” documents appear in the website's Downloads section after approval. Only the owner or director can change who can see a document.</p>
      <p id="dc_ferr" style="color:#9b3a22;font-size:0.875rem;margin:0"></p>
      <button class="btn dark" data-m="dsave" ${d ? `data-id="${d.id}"` : ""}>${d ? "Save details" : "Create, then upload the file"}</button></div>`;
  }
  // Reads the file's first bytes: the browser's file name and type are not trusted (the server checks again).
  async function sniff(file) {
    const ext = (file.name.split(".").pop() || "").toLowerCase();
    if (!EXT.includes(ext)) return { err: "Only PDF, JPEG, PNG, WebP, .docx or .xlsx files." };
    if (file.size > 10 * 1024 * 1024) return { err: "File is larger than 10 MB." };
    if (!file.size) return { err: "File is empty." };
    const b = new Uint8Array(await file.slice(0, 16).arrayBuffer()), st = s => s.every((x, i) => b[i] === x);
    const ok = { pdf: st([0x25, 0x50, 0x44, 0x46]), png: st([0x89, 0x50, 0x4e, 0x47]), jpg: st([0xff, 0xd8, 0xff]), jpeg: st([0xff, 0xd8, 0xff]), webp: st([0x52, 0x49, 0x46, 0x46]) && b[8] === 0x57, docx: st([0x50, 0x4b, 0x03, 0x04]), xlsx: st([0x50, 0x4b, 0x03, 0x04]) }[ext];
    if (!ok) return { err: `This file is not a real .${ext} file.` };
    const sha = Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", await file.arrayBuffer())), x => x.toString(16).padStart(2, "0")).join("");
    return { ext, sha };
  }
  async function dUpload(d) {
    const f = $("#dc_file")?.files?.[0], note = ($("#dc_note")?.value || "").trim(), err = $("#dc_err");
    if (!f) { err.textContent = "Choose a file."; return; }
    if (note.length < 3) { err.textContent = "Write a short note."; return; }
    const s = await sniff(f); if (s.err) { err.textContent = s.err; return; }
    if (demo()) {
      const n = Math.max(0, ...dVers(d).map(v => v.version)) + 1;
      D.ver.push({ id: Date.now(), doc_id: d.id, version: n, file_name: f.name, size_bytes: f.size, sha256: s.sha, file_check: "passed", file_check_detail: "Preview: in the live dashboard the server checks the file", review: "pending", uploaded_by: meId(), uploaded_at: new Date().toISOString(), note });
      D.msg = "Uploaded for review (preview only, the file was not stored)."; A.draw(); return;
    }
    err.textContent = "Uploading…";
    const path = `${d.id}/${Date.now()}.${s.ext}`;
    const mime = { pdf: "application/pdf", png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", webp: "image/webp", docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }[s.ext];
    const up = await A.sb.storage.from("documents").upload(path, f, { contentType: mime, upsert: false });
    if (up.error) { err.textContent = "Upload failed: " + up.error.message; return; }
    const { error } = await A.sb.rpc("add_document_version", { p_doc: d.id, p_path: path, p_file_name: f.name, p_size: f.size, p_sha256: s.sha, p_note: note });
    if (error) { err.textContent = "Not saved: " + error.message; return; }
    await load();
    const v = D.ver.find(x => x.path === path);
    err.textContent = "Uploaded. Checking the file on the server…";
    const chk = v ? await A.sb.functions.invoke("check-document", { body: { version_id: v.id } }) : { error: { message: "version not found" } };
    D.msg = chk.error ? "Uploaded. The file check could not run yet; open the document again later or ask tech to check the check-document function." : chk.data?.result === "passed" ? "Uploaded and checked. A different person can now approve it." : "The file check failed: " + (chk.data?.detail || "") + ". Withdraw it and upload a correct file.";
    await load(); openM(d.title, () => dDetail(D.doc.find(x => x.id === d.id)));
  }
  async function dView(d, ver) {
    if (demo()) { D.msg = "Preview: files open once the database is connected."; A.draw(); return; }
    const { data: path, error } = await A.sb.rpc("open_document", { p_id: d.id, p_version: ver });
    if (error) { D.msg = "Not allowed: " + error.message; A.draw(); return; }
    const s = await A.sb.storage.from("documents").createSignedUrl(path, 120);   // link works for 2 minutes only
    if (s.error) { D.msg = "Could not open: " + s.error.message; A.draw(); return; }
    window.open(s.data.signedUrl, "_blank", "noopener");
  }

  /* ---------- clicks */
  async function click(e) {
    if (e.target.closest("[data-v]") && !e.target.closest("[data-m]")) D.modal = null;
    const b = e.target.closest("[data-m]"); if (!b) return false;
    const c = b.dataset.m, id = Number(b.dataset.id), v = D.vid.find(x => x.id === id), d = D.doc.find(x => x.id === id);
    const reason = t => { const r = prompt(t); return r && r.trim().length >= 3 ? r.trim() : null; };
    switch (c) {
      case "close": D.modal = null; A.draw(); return true;
      case "vnew": openM("Add a video", () => vForm(null)); return true;
      case "vopen": openM(vData(v).t || "Video", () => vDetail(D.vid.find(x => x.id === id))); return true;
      case "vedit": openM("Edit video", () => vForm(v)); return true;
      case "vsave": {
        const r = vRead(); if (r.err) { $("#mx_err").textContent = r.err; return true; }
        if (demo()) {
          if (v) Object.assign(v, { pending: r.d, pending_by: meId(), pending_note: r.note, feedback: null });
          else D.vid.unshift({ id: Date.now(), status: "draft", live: null, pending: r.d, pending_by: meId(), pending_note: r.note, sort: 100 });
          D.modal = null; D.msg = "Sent for review (preview). A different team member approves it before it shows."; A.draw(); return true;
        }
        await rpc("save_video", { p_id: v ? v.id : null, p_data: r.d, p_note: r.note }, "Sent for review. It shows on the website after a different team member approves."); return true;
      }
      case "vapprove": case "vchanges": {
        const note = ($("#mx_an")?.value || "").trim(); if (note.length < 3) { $("#mx_an").focus(); $("#mx_an").placeholder = "Required: what you checked"; return true; }
        const dec = c === "vapprove" ? "approved" : "changes_requested";
        if (demo()) {
          if (dec === "approved") { if (!v.pending.consent) { D.msg = "Not done: confirm the company may use this video and the people in it agreed."; A.draw(); return true; } Object.assign(v, { live: v.pending, pending: null, pending_by: null, feedback: null, status: v.status === "draft" ? "published" : v.status }); }
          else v.feedback = note;
          D.msg = dec === "approved" ? "Approved (preview). In the live dashboard the website shows it now." : "Sent back for changes (preview)."; A.draw(); return true;
        }
        await rpc("review_video", { p_id: id, p_decision: dec, p_note: note }, dec === "approved" ? "Approved. The website shows it now." : "Sent back for changes."); return true;
      }
      case "vwithdraw":
        if (demo()) { Object.assign(v, { pending: null, pending_by: null, feedback: null }); if (!v.live) D.vid = D.vid.filter(x => x !== v); D.modal = null; D.msg = "Withdrawn (preview)."; A.draw(); return true; }
        await rpc("withdraw_video_change", { p_id: id }, "Change withdrawn."); return true;
      case "vst": {
        const s = b.dataset.s, r = reason(`Reason (kept in the log):`); if (!r) return true;
        if (demo()) { v.status = s; D.msg = `${VST[s]} (preview).`; A.draw(); return true; }
        await rpc("set_video_status", { p_id: id, p_status: s, p_reason: r }, "Saved: " + VST[s] + "."); return true;
      }
      case "vsort": {
        const n = Number($("#mx_sort").value) || 0;
        if (demo()) { v.sort = n; D.vid.sort((a, b2) => a.sort - b2.sort); D.msg = "Order saved (preview)."; A.draw(); return true; }
        await rpc("set_video_order", { p_id: id, p_sort: n }, "Order saved."); return true;
      }
      case "dnew": openM("Add a document", () => dForm(null)); return true;
      case "dopen": openM(d.title, () => dDetail(D.doc.find(x => x.id === id))); return true;
      case "dedit": openM("Edit details", () => dForm(d)); return true;
      case "dsave": {
        const g = x => ($("#" + x)?.value || "").trim();
        const rec = { title: g("dc_t"), category: g("dc_c"), audience: g("dc_a"), reference: g("dc_r"), issued_on: g("dc_i"), expires_on: g("dc_e"), notes: g("dc_n") };
        const err = rec.title.length < 3 ? "Add a title (3 to 120 characters)." : rec.issued_on && rec.expires_on && rec.expires_on < rec.issued_on ? "Expiry is before the issue date." : d && g("dc_why").length < 3 ? "Write a reason for the change." : "";
        if (err) { $("#dc_ferr").textContent = err; return true; }
        if (demo()) {
          if (d) Object.assign(d, rec); else { const nd = { id: Date.now(), ...rec, status: "draft", current_version: null }; D.doc.unshift(nd); D.msg = "Created (preview). Now upload the file."; openM(nd.title, () => dDetail(nd)); return true; }
          D.modal = null; D.msg = "Saved (preview)."; A.draw(); return true;
        }
        if (d) { await rpc("update_document", { p_id: d.id, p: rec, p_reason: g("dc_why") }, "Details saved."); return true; }
        const nid = await rpc("new_document", { p: rec }, "Created. Now upload the file.");
        if (nid) { const nd = D.doc.find(x => x.id === nid); if (nd) openM(nd.title, () => dDetail(D.doc.find(x => x.id === nid))); }
        return true;
      }
      case "dup": await dUpload(d); return true;
      case "dview": await dView(d, Number(b.dataset.v)); return true;
      case "dapprove": case "dchanges": {
        const note = ($("#dc_an")?.value || "").trim(); if (note.length < 3) { $("#dc_an").focus(); $("#dc_an").placeholder = "Required: what you checked"; return true; }
        const vid = Number(b.dataset.vid), ver = D.ver.find(x => x.id === vid), dec = c === "dapprove" ? "approved" : "changes_requested";
        if (demo()) {
          const doc = D.doc.find(x => x.id === ver.doc_id);
          if (dec === "approved") { D.ver.filter(x => x.doc_id === doc.id && x.review === "approved").forEach(x => x.review = "superseded"); doc.current_version = ver.version; if (doc.status !== "archived") doc.status = "approved"; }
          Object.assign(ver, { review: dec, review_note: note, reviewed_at: new Date().toISOString() });
          D.msg = dec === "approved" ? "Approved (preview)." : "Sent back for changes (preview)."; openM(doc.title, () => dDetail(doc)); return true;
        }
        await rpc("review_document_version", { p_version_id: vid, p_decision: dec, p_note: note }, dec === "approved" ? "Approved. This is now the current version." : "Sent back for changes."); return true;
      }
      case "dwithdraw": {
        const vid = Number(b.dataset.vid), ver = D.ver.find(x => x.id === vid);
        if (demo()) { ver.review = "withdrawn"; D.msg = "Withdrawn (preview)."; A.draw(); return true; }
        await rpc("withdraw_document_version", { p_version_id: vid }, "Withdrawn."); return true;
      }
      case "darch": {
        const arch = b.dataset.a === "1", r = reason(arch ? "Reason for archiving (kept in the log):" : "Reason for restoring:"); if (!r) return true;
        if (demo()) { d.status = arch ? "archived" : d.current_version ? "approved" : "draft"; D.modal = null; D.msg = (arch ? "Archived" : "Restored") + " (preview)."; A.draw(); return true; }
        await rpc("set_document_archived", { p_id: id, p_archived: arch, p_reason: r }, arch ? "Archived. History is kept." : "Restored."); return true;
      }
    }
    return false;
  }

  document.addEventListener("input", e => {
    const m = { mx_q: ["fv", "q"], dc_q: ["fd", "q"] }[e.target.id]; if (!m) return;
    D[m[0]][m[1]] = e.target.value; const s = e.target.selectionStart, idn = e.target.id; A.draw(); const el = $("#" + idn); if (el) { el.focus(); el.setSelectionRange(s, s); }
  });
  document.addEventListener("change", e => {
    const m = { mx_st: ["fv", "st"], dc_cat: ["fd", "cat"], dc_aud: ["fd", "aud"] }[e.target.id]; if (m) { D[m[0]][m[1]] = e.target.value; A.draw(); return; }
    if (e.target.id === "mx_src") { $("#mx_ytw").hidden = e.target.value !== "youtube"; $("#mx_fw").hidden = e.target.value !== "file"; }
    if (e.target.id === "mx_file" && e.target.files[0]) vUpload(e.target.files[0]);
  });

  // Plug into the dashboard's view registry, after the Catalogue manager.
  const C = window.COM; if (!C) return;
  const base = { has: C.has, title: C.title, view: C.view, nav: C.nav, click: C.click, load: C.load, modal: C.modal };
  const T = { videos: "Video manager", docs: "Document centre" };
  Object.assign(C, {
    has: v => v in T || base.has(v),
    title: v => T[v] || base.title(v),
    view: v => { if (!(v in T)) return base.view(v); const h = v === "videos" ? videos() : docs(); D.msg = ""; return h; },
    nav: () => { const n = base.nav(), i = n.findIndex(x => x[0] === "catalog") + 1;
      n.splice(i, 0, ["videos", "Video manager", D.vid.filter(v => v.pending && !v.feedback).length], ["docs", "Document centre", D.doc.filter(d => canRead(d.audience) && dPend(d)).length]); return n; },
    click: async e => (await click(e)) || base.click(e),
    load: async () => { await base.load(); try { await load(); } catch (_) { D.vid = []; D.doc = []; D.ver = []; } },
    modal: () => modal() || base.modal(),
  });
})();
