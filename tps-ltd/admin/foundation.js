/* Takoyama dashboard: shared foundation screens (Release 1).
   Packs & prices, Stock & parcels, People & territories. Every write goes through a server
   function that checks the role again; packs, prices and stock corrections wait for a second person.
   The screens stay hidden until the foundation migration is installed in the database. */
(() => {
  const A = window.ADM, { esc, fmtD } = A, C = window.COM;
  if (!C) return;
  const $ = s => document.querySelector(s);
  const role = () => A.S.me?.role, demo = () => A.S.demo, can = (...r) => r.includes(role());
  const D = { ok: false, packs: [], books: [], prices: [], batches: [], locs: [], stock: [], parcels: [], held: [], lines: [], people: [], terr: [], assign: [], msg: "", modal: null };
  window.FND = D;
  const VIEWS = { packs: "Packs & prices", stock: "Stock & parcels", people: "People & territories" };
  const inr = n => "₹" + Number(n).toLocaleString("en-IN", { minimumFractionDigits: Number.isInteger(Number(n)) ? 0 : 2, maximumFractionDigits: 2 });
  const round2 = n => Math.round((n + Number.EPSILON) * 100) / 100;
  const carton = p => Number(p?.order_multiple) > 1 ? Number(p.order_multiple) : 0;      // packs in one carton
  // Price per kg for weight packs, per 1,000 seeds for counted packs.
  const perBase = (p, amount) => { const q = Number(p.qty); if (!(q > 0)) return "";
    return p.unit === "g" ? inr(amount / q * 1000) + " per kg" : p.unit === "kg" ? inr(amount / q) + " per kg" : p.unit === "seeds" ? inr(amount / q * 1000) + " per 1,000 seeds" : ""; };
  const today = () => new Date(Date.now() + 198e5).toISOString().slice(0, 10);   // India date
  const pill = (t, c = "") => `<span class="pill ${c}">${esc(t)}</span>`;
  const by = (list, id) => list.find(x => String(x.id) === String(id));
  const prod = id => { const v = (typeof V !== "undefined" ? V : []).find(x => x.id === id); return v ? v.c + " · " + v.n : id; };
  const packName = p => p ? `${prod(p.product_id)}, ${p.label}` : "";
  const mute = t => `<p style="color:var(--mute);margin:8px 0 0;font-size:0.8125rem">${t}</p>`;
  const table = (heads, rows, none) => rows.length ? `<div class="scroll"><table><tr>${heads.map(h => `<th>${h}</th>`).join("")}</tr>${rows.join("")}</table></div>` : `<p style="color:var(--mute)">${none}</p>`;
  const head = (t, btn) => `<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:10px"><h3 style="margin:0">${t}</h3><span style="display:flex;gap:8px;flex-wrap:wrap">${btn || ""}</span></div>`;
  const btn = (f, label, id = "", dark = 0) => `<button class="btn ${dark ? "dark" : ""}" data-w="${f}" data-id="${id}">${label}</button>`;
  const card = h => `<div class="card" style="margin-bottom:14px">${h}</div>`;
  const notice = () => D.msg ? `<div class="banner" style="background:#eef4ec;border-color:#cfe0c9;color:#234a2e" role="status">${esc(D.msg)}</div>` : "";
  const keeps = loc => can("owner", "ceo") || D.assign.some(a => a.staff_id === A.S.me?.id && String(a.location_id) === String(loc) && a.starts_on <= today() && (!a.ends_on || a.ends_on >= today()));
  const myLocs = () => D.locs.filter(l => l.active && keeps(l.id));

  function sample() {
    Object.assign(D, { ok: true,
      packs: [{ id: 1, product_id: "beet-srq", label: "Sample pack", qty: 100, unit: "g", sku_code: "SAMPLE-100G", gst_rate: 0, order_multiple: 20, active: true }, { id: 2, product_id: "beet-srq", label: "Sample large pack", qty: 500, unit: "g", sku_code: "SAMPLE-500G", active: false }],
      books: [{ id: 1, code: "mrp", name: "MRP" }, { id: 2, code: "dealer", name: "Dealer price" }],
      prices: [{ id: 1, book_id: 1, pack_id: 1, amount: 100, status: "approved", effective_from: today() }, { id: 2, book_id: 2, pack_id: 1, amount: 80, status: "pending", effective_from: today() }],
      batches: [{ id: 1, pack_id: 1, lot_no: "SAMPLE-LOT-1", valid_until: "2027-06-30", status: "released", created_by: "x" }, { id: 2, pack_id: 1, lot_no: "SAMPLE-LOT-2", valid_until: "2027-09-30", status: "hold", created_by: "x" }],
      locs: [{ id: 1, name: "Sample warehouse", kind: "warehouse", active: true }],
      stock: [{ location_id: 1, location: "Sample warehouse", pack_id: 1, sku_code: "SAMPLE-100G", batch_id: 1, lot_no: "SAMPLE-LOT-1", valid_until: "2027-06-30", batch_status: "released", on_hand: 40, reserved: 5, available: 35 }],
      parcels: [{ id: 1, ref: "FF-SAMPLE", order_id: 0, location_id: 1, status: "reserved", expires_at: new Date(Date.now() + 864e5).toISOString() }], held: [], lines: [],
      people: [{ id: 1, name: "Sample farmer", phone: "98XXXXXX10", state: "Haryana", district: "Karnal", needs_review: true, people_roles: [{ role: "farmer" }] }],
      terr: [{ id: 1, kind: "country", name: "India" }, { id: 2, parent_id: 1, kind: "state", name: "Haryana" }, { id: 3, parent_id: 2, kind: "district", name: "Karnal" }],
      assign: [{ id: 1, staff_id: "demo-2", duty: "territory_manager", territory_id: 3, starts_on: today() }] });
  }
  async function load() {
    if (demo()) return sample();
    const q = (t, o = "id", n = 1000) => A.sb.from(t).select(t === "people" ? "*, people_roles(role,verified)" : "*").order(o, { ascending: false }).limit(n);
    const probe = await A.sb.from("price_books").select("*").order("id");
    if (probe.error) { D.ok = false; return; }        // migration not installed yet
    const get = [["packs", q("pack_configs")], ["prices", q("prices")], ["batches", q("batches")], ["locs", q("stock_locations")], ["stock", q("stock_available", "valid_until", 2000)],
      ["parcels", q("fulfilments", "id", 300)], ["held", q("stock_reservations", "id", 2000)], ["lines", q("order_lines", "id", 2000)], ["people", q("people", "updated_at", 500)], ["terr", q("territories")], ["assign", q("staff_assignments")]];
    const res = await Promise.all(get.map(x => x[1]));
    D.books = probe.data; get.forEach(([k], i) => { D[k] = res[i].data || []; }); D.stock.reverse(); D.ok = true;
    const bad = res.find(r => r.error); if (bad) D.msg = "Some records could not be loaded: " + bad.error.message;
  }
  async function rpc(fn, args, ok) {
    if (demo()) { D.modal = null; D.msg = "Preview only: nothing was changed."; A.draw(); return; }
    const { error } = await A.sb.rpc(fn, args);
    if (error) { const box = $("#fx_err"); if (box) { box.textContent = error.message; return; } D.msg = "Not done: " + error.message; A.draw(); return; }
    D.modal = null; await C.load(); D.msg = ok; A.draw();
  }

  const priceNow = (packId, code) => { const b = D.books.find(x => x.code === code), now = today();
    return D.prices.filter(p => p.book_id === b?.id && p.pack_id === packId && p.status === "approved" && p.effective_from <= now)
      .sort((a, c) => c.effective_from.localeCompare(a.effective_from) || c.id - a.id)[0]; };

  /* Rate sheet: a calculator only. It never changes a price, an order or a payment. */
  const PAY = { fee: 2, tax: 18 };      // Razorpay standard fee and the GST on that fee; both can be changed on the sheet
  function sheetRows(p, v) {
    const pr = priceNow(p.id, v.book); if (!pr || !(v.qty > 0)) return `<p style="color:var(--mute)">Choose a price list that has an approved price, and at least one pack.</p>`;
    const goods = round2(pr.amount * v.qty), noGst = !pr.tax_included && p.gst_rate == null;
    const gst = pr.tax_included ? 0 : round2(goods * Number(p.gst_rate || 0) / 100);
    const total = round2(goods + gst + v.packing + v.delivery), cut = v.fee / 100 * (1 + PAY.tax / 100);
    const kept = round2(total - round2(total * cut)), cover = round2(total / (1 - cut));
    const row = (a, b, strong) => `<tr><td>${strong ? `<b>${a}</b>` : a}</td><td style="text-align:right;white-space:nowrap">${strong ? `<b>${b}</b>` : b}</td></tr>`;
    return `<table style="margin-top:12px">${row(`${v.qty} × ${esc(p.label)} at ${inr(pr.amount)}`, inr(goods))}
      ${row(`GST${p.gst_rate == null ? "" : ` ${Number(p.gst_rate)}%`}`, pr.tax_included ? "Included in price" : noGst ? "Rate not set" : inr(gst))}
      ${row("Packing", v.packing ? inr(v.packing) : "Not added")}${row("Delivery", v.delivery ? inr(v.delivery) : "Not added")}
      ${row(noGst ? "Total before GST" : "Total", inr(total), 1)}
      ${row(`Razorpay fee (${v.fee}% + ${PAY.tax}% GST on the fee)`, "− " + inr(round2(total * cut)))}${row("Company receives", inr(kept), 1)}
      ${row("Total that would cover the fee", inr(cover), 1)}</table>`;
  }
  const sheetVals = () => ({ book: g("sbook"), qty: Math.floor(Number(g("sqty"))) || 0, packing: Math.max(0, Number(g("spack")) || 0), delivery: Math.max(0, Number(g("sdel")) || 0), fee: Math.min(20, Math.max(0, Number(g("sfee")) || 0)) });
  // "Price is for a carton" is only a way of typing: the database always keeps the price of one pack.
  const onePack = p => { const n = g("per") === "carton" ? carton(p) || 1 : 1, a = Number(g("amount")); return a > 0 ? { n, each: round2(a / n), exact: Math.abs(round2(a / n) * n - a) < 0.005 } : null; };
  document.addEventListener("input", e => {
    if (e.target.id === "fx_find") { D.find = e.target.value; const q = D.find.trim().toLowerCase(); document.querySelectorAll("[data-find]").forEach(r => { r.hidden = !r.dataset.find.includes(q); }); return; }
    const box = e.target.closest?.("[data-calc]"); if (!box) return;
    const p = by(D.packs, box.dataset.id), out = $("#fx_out"); if (!p || !out) return;
    if (e.target.id === "fx_book") { $("#fx_amount").value = priceNow(p.id, g("book"))?.amount ?? ""; if ($("#fx_per")) $("#fx_per").value = "pack"; }
    if (box.dataset.calc === "sheet") out.innerHTML = sheetRows(p, sheetVals());
    else { const x = onePack(p); out.textContent = x ? `${inr(x.each)} per pack${carton(p) ? `, ${inr(x.each * carton(p))} per carton of ${carton(p)}` : ""}${perBase(p, x.each) ? ", " + perBase(p, x.each) : ""}` : ""; }
  });

  /* ------------------------------------------------ views */
  function packs() {
    const now = today();
    const price = (pack, code) => { const b = D.books.find(x => x.code === code), n = carton(pack);
      const cur = priceNow(pack.id, code), wait = D.prices.find(p => p.book_id === b?.id && p.pack_id === pack.id && p.status === "pending");
      const more = cur ? [n ? `${inr(cur.amount * n)} for ${n}` : "", perBase(pack, cur.amount)].filter(Boolean) : [];
      return (cur ? `<span style="white-space:nowrap"><b>${inr(cur.amount)}</b> <small>per pack</small></span>${more.map(t => `<br><small style="white-space:nowrap">${t}</small>`).join("")}` : `<span style="color:var(--mute)">Not set</span>`) + (wait ? `<br><small>${inr(wait.amount)} waiting</small>` : ""); };
    // Price lists named market_... are reference rates from other sellers, shown together in one column.
    const lists = D.books.filter(b => !b.code.startsWith("market_")), market = D.books.filter(b => b.code.startsWith("market_"));
    const ref = p => market.map(b => { const x = priceNow(p.id, b.code); return x ? `<span style="white-space:nowrap"><small>${esc(b.name)}</small> <b>${inr(x.amount)}</b></span><br><small style="white-space:nowrap">${perBase(p, x.amount)}</small>` : ""; }).filter(Boolean).join("<br>") || `<span style="color:var(--mute)">None found</span>`;
    const q = (D.find || "").trim().toLowerCase(), key = p => [prod(p.product_id), p.label, p.sku_code].join(" ").toLowerCase();
    return notice() + card(head("Packs", can("owner", "ceo", "catalogue", "finance") ? btn("pack", "Add a pack", "", 1) : "") + (D.packs.length > 8 ? `<label style="display:block;margin:0 0 10px;max-width:340px">Find a pack<input id="fx_find" type="search" placeholder="crop, variety or code" value="${esc(D.find || "")}"></label>` : "")
      + table(["Pack", "Size", ...lists.map(b => esc(b.name)), ...(market.length ? ["Market rate"] : []), "Status", ""],
      D.packs.map(p => `<tr data-find="${esc(key(p))}" ${key(p).includes(q) ? "" : "hidden"}><td><b>${esc(prod(p.product_id))}</b><br><small>${esc(p.label)}<br>${esc(p.sku_code || "")}</small></td><td style="white-space:nowrap">${esc(p.qty ?? "")} ${esc(p.unit)}${carton(p) ? `<br><small>${carton(p)} in a carton</small>` : ""}</td>${lists.map(b => `<td>${price(p, b.code)}</td>`).join("")}${market.length ? `<td>${ref(p)}</td>` : ""}
        <td>${p.active ? pill("Can be sold", "green") : pill("Not approved", "high")}</td><td><div style="display:flex;flex-wrap:wrap;gap:6px;min-width:120px">${can("owner") ? btn("price", D.prices.some(x => x.pack_id === p.id) ? "Edit price" : "Set price", p.id) : ""} ${can("owner", "ceo", "catalogue", "finance") ? btn("pack", "Edit pack", p.id) : ""} ${D.books.some(b => priceNow(p.id, b.code)) ? btn("sheet", "Rate sheet", p.id) : ""}</div></td></tr>`), "No packs yet. Add only pack sizes the company really sells.")
      + mute("Only the owner can set or edit a price. A new pack or price works only after a different person approves it in the Approval centre." + (market.length ? " Market rate: what other sellers list for similar seed, for comparison only." : "")))
    + card(head("Batches (lots)", can("owner", "ceo", "catalogue") ? btn("batch", "Add a batch", "", 1) : "") + table(["Lot", "Pack", "Valid until", "Status", ""],
      D.batches.map(b => `<tr><td><b>${esc(b.lot_no)}</b></td><td>${esc(packName(by(D.packs, b.pack_id)))}</td><td>${esc(b.valid_until)} ${b.valid_until < now ? pill("Expired", "red") : ""}</td><td>${pill({ hold: "On hold", released: "Released", recalled: "Recalled" }[b.status], b.status === "released" ? "green" : "red")}</td>
        <td>${b.status !== "recalled" && can("owner", "ceo", "catalogue") ? btn("bstatus", "Change status", b.id) : ""}</td></tr>`), "No batches yet.")
      + mute("Copy lot number and dates from the printed label. A batch can be sold only after another person releases it, and never after its validity date."));
  }

  function stock() {
    const orders = (C.data?.orders || []).filter(o => ["confirmed", "processing"].includes(o.status));
    const live = f => !["cancelled", "returned", "expired"].includes(f.status) && !(f.status === "reserved" && f.expires_at <= new Date().toISOString());
    const left = l => l.qty - D.held.filter(h => h.order_line_id === l.id && D.parcels.some(f => f.id === h.fulfilment_id && live(f))).reduce((s, h) => s + h.qty, 0);
    const todo = orders.map(o => ({ o, lines: D.lines.filter(l => l.order_id === o.id && l.pack_id && left(l) > 0).map(l => ({ ...l, left: left(l) })) })).filter(x => x.lines.length);
    D.todo = todo;
    const next = { reserved: ["packed", "Mark packed"], packed: ["dispatched", "Mark dispatched"], dispatched: ["delivered", "Mark delivered"] };
    const mine = myLocs().length;
    return notice() + (todo.length ? card(head("Orders waiting for stock") + table(["Order", "Still to send", ""], todo.map(x => `<tr><td><b>${esc(x.o.ref)}</b></td><td>${x.lines.map(l => `${l.left} × ${esc(packName(by(D.packs, l.pack_id)))}`).join("<br>")}</td><td>${can("owner", "ceo", "sales") ? btn("reserve", "Reserve stock", x.o.id, 1) : ""}</td></tr>`), "")) : "")
    + card(head("Stock", `${mine && D.batches.length ? btn("receive", "Receive stock", "", 1) : ""}${mine && D.stock.length ? btn("adjust", "Report damage or correction") : ""}${can("owner", "ceo") ? btn("loc", "Add a location") : ""}`)
      + table(["Location", "Pack", "Lot", "Valid until", "In stock", "Reserved", "Available"], D.stock.map(s => `<tr><td>${esc(s.location)}</td><td><b>${esc(s.sku_code)}</b></td><td>${esc(s.lot_no)}</td><td>${esc(s.valid_until)}</td><td>${s.on_hand}</td><td>${s.reserved}</td><td><b>${s.available}</b>${s.available === 0 && s.batch_status !== "released" ? " " + pill("not released", "red") : s.valid_until < today() ? " " + pill("expired", "red") : ""}</td></tr>`),
        D.locs.length ? "No stock recorded yet." : "Add a stock location first.") + mute("Stock is counted from receipts, dispatches and approved corrections. Nobody can type a total."))
    + card(head("Parcels") + table(["Parcel", "Order", "From", "Contents", "Status", ""], D.parcels.map(f => { const late = f.status === "reserved" && f.expires_at <= new Date().toISOString(), n = next[f.status], ok = keeps(f.location_id);
        return `<tr><td><b>${esc(f.ref)}</b></td><td>${esc((C.data?.orders || []).find(o => o.id === f.order_id)?.ref || "")}</td><td>${esc(by(D.locs, f.location_id)?.name || "")}</td><td>${D.held.filter(h => h.fulfilment_id === f.id).map(h => `${h.qty} × ${esc(by(D.batches, h.batch_id)?.lot_no || "")}`).join("<br>")}</td>
          <td>${pill(late ? "expired" : f.status, f.status === "delivered" ? "green" : late || ["returned", "cancelled", "expired"].includes(f.status) ? "red" : "")}${f.status === "reserved" && !late ? `<br><small>held until ${fmtD(f.expires_at)}</small>` : ""}</td>
          <td style="white-space:nowrap">${n && !late && (ok || (f.status === "dispatched" && can("sales"))) ? btn("move:" + n[0], n[1], f.id, 1) : ""} ${["reserved", "packed"].includes(f.status) && !late && (ok || can("sales")) ? btn("move:cancelled", "Cancel", f.id) : ""} ${f.status === "dispatched" && ok ? btn("returned", "Came back", f.id) : ""}</td></tr>`; }), "No parcels yet."));
  }

  const terrName = id => { const t = by(D.terr, id); if (!t) return ""; const p = by(D.terr, t.parent_id); return t.name + (p && p.kind !== "country" ? ", " + p.name : ""); };
  function people() {
    const kids = D.terr.filter(t => ["district", "cluster"].includes(t.kind));
    const DUTY = { territory_manager: "Territory manager", field: "Field employee", stock_keeper: "Stock keeper" };
    const now = today();
    return notice() + card(head("People and firms") + table(["Name", "Type", "Place", "Phone", ""], D.people.filter(p => p.status !== "merged").sort((a, b) => b.needs_review - a.needs_review).slice(0, 200).map(p => `<tr><td><b>${esc(p.name)}</b></td><td>${esc((p.people_roles || []).map(r => r.role).join(", "))}</td><td>${esc([p.district, p.state].filter(Boolean).join(", "))}</td><td>${esc(p.phone || "")}</td>
        <td>${p.needs_review ? pill("Two names, one number", "high") + " " + (can("owner", "ceo", "sales", "crm") ? btn("same", "Check", p.id) : "") : ""}</td></tr>`), "No people yet.")
      + mute("One record per mobile number, linked from enquiries, contacts, quotations and orders."))
    + card(head("Who looks after what", can("owner") ? btn("assign", "Assign a person", "", 1) : "") + table(["Person", "Duty", "Territory or location", "From", ""], D.assign.filter(a => !a.ends_on || a.ends_on >= now).map(a => `<tr><td><b>${esc(A.staffName(a.staff_id))}</b></td><td>${DUTY[a.duty]}</td><td>${esc(a.territory_id ? terrName(a.territory_id) : by(D.locs, a.location_id)?.name || "")}</td><td>${esc(a.starts_on)}</td><td>${can("owner") ? btn("unassign", "End", a.id) : ""}</td></tr>`), "Nobody is assigned yet. Regional managers keep their one-state view until you assign a territory.")
      + mute("Once assigned, a regional manager sees only that territory. Only the owner can change this."))
    + card(head("Territories", can("owner", "ceo") ? btn("terr", "Add district or cluster", "", 1) + btn("pins", "Add PIN codes") : "") + table(["Name", "Type"], kids.map(t => `<tr><td><b>${esc(terrName(t.id))}</b></td><td>${esc(t.kind)}</td></tr>`), "All 36 states and union territories are ready. Add districts where the team works."));
  }

  /* ------------------------------------------------ forms */
  const inp = (id, label, attr = "") => `<label style="display:block;margin-top:8px">${label}<input id="fx_${id}" ${attr}></label>`;
  const sel = (id, label, list, cur = "") => `<label style="display:block;margin-top:8px">${label}<select id="fx_${id}">${list.map(([v, t]) => `<option value="${esc(v)}" ${String(v) === String(cur) ? "selected" : ""}>${esc(t)}</option>`).join("")}</select></label>`;
  const go = (f, label, id = "") => `<p id="fx_err" class="err" role="alert"></p>${btn(f, label, id, 1)}`;
  const g = id => ($("#fx_" + id)?.value || "").trim();
  const need = t => { const b = $("#fx_err"); if (b) b.textContent = t; return true; };
  const open = (title, body) => { D.modal = { title, body }; A.draw(); };
  const modal = () => D.modal ? `<div class="drawer on"><div class="s" data-w="close"></div><div class="p" role="dialog" aria-modal="true"><div style="display:flex;justify-content:space-between;align-items:center;gap:10px"><h2 style="font-size:1.6rem">${esc(D.modal.title)}</h2>${btn("close", "Close")}</div>${D.modal.body}</div></div>` : "";
  const packOpts = () => D.packs.map(p => [p.id, `${p.sku_code} (${packName(p)})`]);
  const batchOpts = () => D.batches.filter(b => b.status !== "recalled").map(b => [b.id, `${b.lot_no} · ${by(D.packs, b.pack_id)?.sku_code || ""} · valid to ${b.valid_until}`]);
  const terrOpts = kinds => D.terr.filter(t => kinds.includes(t.kind)).map(t => [t.id, terrName(t.id)]).sort((a, b) => a[1].localeCompare(b[1]));

  async function click(e) {
    const to = e.target.closest("[data-v]")?.dataset.v;
    if (to) D.modal = null;
    // Opening one of these screens fetches fresh records, because an order may have been confirmed on another screen.
    if (to in VIEWS && !demo()) load().then(() => { if (!D.modal && A.S.view === to) A.draw(); });
    const b = e.target.closest("[data-w]"); if (!b) return false;
    const [f, arg] = b.dataset.w.split(":"), id = b.dataset.id;
    switch (f) {
      case "close": D.modal = null; A.draw(); return true;
      case "pack": { const p = by(D.packs, id) || {}; const v = k => `value="${esc(p[k] ?? "")}"`;
        open(p.id ? "Edit pack" : "Add a pack", sel("product", "Variety", V.map(x => [x.id, x.c + " · " + x.n]), p.product_id) + inp("label", "Pack name", `${v("label")} placeholder="as printed on the pack"`) + `<div class="g2">${inp("qty", "Size", `type="number" min="0" step="any" ${v("qty")}`)}${sel("unit", "Unit", ["g", "kg", "seeds"].map(u => [u, u]), p.unit)}</div>`
          + inp("sku", "Pack code (SKU)", `${v("sku_code")} placeholder="letters, numbers and dashes"`) + `<div class="g2">${inp("hsn", "HSN code (from your CA)", v("hsn_code"))}${inp("gst", "GST % (from your CA)", `type="number" min="0" max="40" step="any" ${v("gst_rate")}`)}</div>` + `<div class="g2">${inp("carton", "Packs in one carton (optional)", `type="number" min="1" step="1" ${v("order_multiple")}`)}${inp("bar", "Barcode (optional)", v("barcode"))}</div>` + go("packgo", "Save and send for approval", p.id)); return true; }
      case "packgo": if (!g("label") || !(Number(g("qty")) > 0) || !/^[A-Za-z0-9][A-Za-z0-9-]{2,29}$/.test(g("sku"))) return need("Enter a pack name, a size above zero and a code of 3 to 30 letters, numbers or dashes.");
        if (g("carton") && !(Number.isInteger(Number(g("carton"))) && Number(g("carton")) > 0)) return need("Packs in one carton must be a whole number.");
        { const p = by(D.packs, id) || {}; await rpc("save_pack", { p: { id, product_id: g("product"), label: g("label"), qty: g("qty"), unit: g("unit"), sku_code: g("sku"), hsn_code: g("hsn"), gst_rate: g("gst"), barcode: g("bar"), moq: p.moq ?? "", order_multiple: g("carton"), lead_time_days: p.lead_time_days ?? "" } }, "Saved. Name, size, code or tax changes wait for approval."); } return true;
      case "price": { const p = by(D.packs, id), n = carton(p);
        const cur = priceNow(p.id, D.books[0]?.code);
        open(cur ? "Edit price" : "Set a price", `<div data-calc="price" data-id="${p.id}"><p>${esc(packName(p))}</p>` + sel("book", "Price list", D.books.map(x => [x.code, x.name])) + (n ? sel("per", "This price is for", [["pack", "One pack"], ["carton", `One carton (${n} packs)`]]) : "") + inp("amount", n ? "Price (₹)" : "Price for one pack (₹)", `type="number" min="0" step="0.01" value="${cur?.amount ?? ""}"`) + `<p id="fx_out" role="status" style="margin:6px 0 0"></p></div>` + sel("tax", "Tax", [["1", "Included in this price"], ["0", "Added on top"]]) + inp("from", "Starts on", `type="date" value="${today()}" min="${today()}"`) + inp("reason", "Reason") + go("pricego", "Send for approval", id)); return true; }
      case "pricego": { if (!(Number(g("amount")) > 0) || !g("reason")) return need("Enter a price and a reason.");
        const x = onePack(by(D.packs, id));
        if (!x.exact) return need(`This carton price does not divide evenly into ${x.n} packs. Use ${inr(x.each * x.n)}, which is ${inr(x.each)} per pack.`);
        await rpc("propose_price", { p_book: g("book"), p_pack: Number(id), p_amount: x.each, p_tax_included: g("tax") === "1", p_from: g("from"), p_reason: g("reason") }, `Sent for approval: ${inr(x.each)} per pack.`); return true; }
      case "sheet": { const p = by(D.packs, id), eg = /^SAMPLE-/.test(p.sku_code || ""), lists = D.books.filter(b => priceNow(p.id, b.code));
        const v = { book: (lists.find(b => b.code === "dealer") || lists[0]).code, qty: carton(p) || 1, packing: eg ? 50 : 0, delivery: eg ? 150 : 0, fee: PAY.fee };
        open("Rate sheet", `<div data-calc="sheet" data-id="${p.id}"><p>${esc(packName(p))}</p>` + (eg ? `<div class="banner">SAMPLE: the packing and delivery amounts are dummy figures.</div>` : "")
          + `<div class="g2">${sel("sbook", "Price list", lists.map(b => [b.code, b.name]), v.book)}${inp("sqty", "Number of packs", `type="number" min="1" step="1" value="${v.qty}"`)}</div><div class="g2">${inp("spack", "Packing (₹)", `type="number" min="0" step="0.01" value="${v.packing || ""}"`)}${inp("sdel", "Delivery (₹)", `type="number" min="0" step="0.01" value="${v.delivery || ""}"`)}</div>${inp("sfee", "Razorpay fee % (check your own plan)", `type="number" min="0" max="20" step="0.01" value="${v.fee}"`)}<div id="fx_out">${sheetRows(p, v)}</div></div>`
          + mute("This is only a calculation. It does not change any price or payment. Do not add the Razorpay fee as a separate charge on UPI or debit card payments. If the company wants to recover it, set one rate that already covers it. Ask your CA about GST on packing and delivery.")); return true; }
      case "batch": open("Add a batch", sel("pack", "Pack", packOpts()) + inp("lot", "Lot number") + `<div class="g2">${inp("packed", "Packed on", `type="date"`)}${inp("tested", "Tested on", `type="date"`)}</div>` + inp("valid", "Valid until", `type="date"`) + `<div class="g2">${inp("germ", "Germination % (from label)", `type="number" min="0" max="100" step="any"`)}${inp("pure", "Purity % (from label)", `type="number" min="0" max="100" step="any"`)}</div>` + go("batchgo", "Save on hold")); return true;
      case "batchgo": if (!g("pack") || !g("lot") || !g("valid")) return need("Choose a pack and enter the lot number and validity date.");
        await rpc("save_batch", { p: { pack_id: g("pack"), lot_no: g("lot"), packed_on: g("packed"), tested_on: g("tested"), valid_until: g("valid"), germination_pct: g("germ"), purity_pct: g("pure") } }, "Saved on hold. Another person must release it."); return true;
      case "bstatus": { const x = by(D.batches, id); open("Batch " + x.lot_no, sel("st", "New status", [["released", "Release for sale"], ["hold", "Put on hold"], ["recalled", "Recall (permanent)"]].filter(o => o[0] !== x.status)) + inp("reason", "Reason") + go("bstatusgo", "Save", id)); return true; }
      case "bstatusgo": if (g("reason").length < 3) return need("Write a short reason."); await rpc("set_batch_status", { p_id: Number(id), p_status: g("st"), p_reason: g("reason") }, "Batch updated."); return true;
      case "loc": open("Add a stock location", inp("name", "Name") + sel("kind", "Type", [["warehouse", "Company warehouse"], ["shop", "Shop"]]) + inp("pin", "PIN code", `inputmode="numeric" maxlength="6"`) + sel("person", "Firm that owns the shop", [["", "None (company warehouse)"], ...D.people.filter(p => p.kind === "firm" && p.status === "active").map(p => [p.id, p.name])]) + go("locgo", "Add")); return true;
      case "locgo": if (g("name").length < 2) return need("Enter a name."); if (g("kind") === "shop" && !g("person")) return need("Choose the firm that owns the shop. Add it in Contacts first.");
        await rpc("save_location", { p_name: g("name"), p_kind: g("kind"), p_pin: g("pin"), p_person: g("kind") === "shop" ? Number(g("person")) : null }, "Location added."); return true;
      case "receive": open("Receive stock", sel("loc", "Location", myLocs().map(l => [l.id, l.name])) + sel("batch", "Batch", batchOpts()) + inp("qty", "Number of packs", `type="number" min="1" step="1"`) + inp("doc", "Challan or invoice number") + go("receivego", "Add to stock")); return true;
      case "receivego": if (!Number.isInteger(Number(g("qty"))) || Number(g("qty")) < 1 || g("doc").length < 2) return need("Enter whole packs and the challan or invoice number.");
        await rpc("receive_stock", { p_location: Number(g("loc")), p_batch: Number(g("batch")), p_qty: Number(g("qty")), p_document: g("doc") }, "Stock added."); return true;
      case "adjust": open("Damage or correction", sel("item", "Stock", D.stock.filter(s => keeps(s.location_id)).map(s => [s.location_id + ":" + s.batch_id, `${s.location} · ${s.sku_code} · ${s.lot_no} (${s.on_hand} in stock)`])) + sel("kind", "What happened", [["damaged", "Damaged or lost"], ["correction", "Counting mistake"]]) + inp("qty", "Change in packs (use minus to reduce)", `type="number" step="1"`) + inp("reason", "Reason") + go("adjustgo", "Send for approval")); return true;
      case "adjustgo": { const n = Number(g("qty")); if (!Number.isInteger(n) || !n || g("reason").length < 3) return need("Enter whole packs (not zero) and a reason."); if (g("kind") === "damaged" && n > 0) return need("Use a minus number for damaged packs.");
        const [l, t] = g("item").split(":").map(Number); await rpc("request_stock_adjustment", { p_location: l, p_batch: t, p_qty: n, p_kind: g("kind"), p_reason: g("reason") }, "Sent for approval. Stock changes only after that."); return true; }
      case "reserve": { const x = D.todo.find(y => String(y.o.id) === id); open("Reserve stock for " + x.o.ref, sel("loc", "Send from", D.locs.filter(l => l.active).map(l => [l.id, l.name])) + x.lines.map(l => `<label style="display:block;margin-top:8px">${esc(packName(by(D.packs, l.pack_id)))} (${l.left} to send)<input class="fx_line" data-line="${l.id}" type="number" min="0" max="${l.left}" step="1" value="${l.left}"></label>`).join("") + inp("hours", "Hold for how many hours", `type="number" min="1" max="168" value="48"`) + go("reservego", "Reserve", id)); return true; }
      case "reservego": { const lines = [...document.querySelectorAll(".fx_line")].map(i => ({ line_id: Number(i.dataset.line), qty: Number(i.value) })).filter(l => l.qty > 0); if (!lines.length || lines.some(l => !Number.isInteger(l.qty))) return need("Enter whole packs for at least one line.");
        await rpc("create_fulfilment", { p_order_id: Number(id), p_location: Number(g("loc")), p_lines: lines, p_hold_hours: Number(g("hours")) || 48 }, "Reserved. The location can pack it now."); return true; }
      case "move": await rpc("move_fulfilment", { p_id: Number(id), p_status: arg }, "Parcel updated."); return true;
      case "returned": open("Parcel came back", `<p>The packs go back into stock. If any are damaged, report that separately.</p>` + inp("reason", "Why did it come back?") + go("returnedgo", "Put back in stock", id)); return true;
      case "returnedgo": if (g("reason").length < 3) return need("Write a short reason."); await rpc("move_fulfilment", { p_id: Number(id), p_status: "returned", p_note: g("reason") }, "Stock put back."); return true;
      case "terr": open("Add district or cluster", sel("kind", "Type", [["district", "District (inside a state)"], ["cluster", "Cluster (inside a district)"]]) + sel("parent", "Inside", terrOpts(["state", "district"])) + inp("name", "Name") + go("terrgo", "Add")); return true;
      case "terrgo": if (g("name").length < 2) return need("Enter a name."); await rpc("save_territory", { p_parent: Number(g("parent")), p_kind: g("kind"), p_name: g("name") }, "Territory added."); return true;
      case "pins": open("Add PIN codes", sel("terr", "Territory", terrOpts(["district", "cluster", "state"])) + `<label style="display:block;margin-top:8px">PIN codes<textarea id="fx_pins" rows="4" placeholder="separate with spaces or commas"></textarea></label>` + go("pinsgo", "Save")); return true;
      case "pinsgo": { const pins = g("pins").split(/[\s,]+/).filter(Boolean); if (!pins.length || pins.some(p => !/^[1-9]\d{5}$/.test(p))) return need("Every PIN code needs 6 digits."); await rpc("save_pins", { p_territory: Number(g("terr")), p_pins: pins }, "PIN codes saved."); return true; }
      case "assign": open("Assign a person", sel("staff", "Person", A.S.staff.filter(s => s.active).map(s => [s.id, `${s.name} (${A.ROLE[s.role]})`])) + sel("what", "Duty", [...terrOpts(["state", "district", "cluster"]).flatMap(t => [["territory_manager:" + t[0], "Territory manager: " + t[1]], ["field:" + t[0], "Field employee: " + t[1]]]), ...D.locs.map(l => ["stock_keeper:" + l.id, "Stock keeper: " + l.name])]) + mute("Needs your authenticator code for this session.") + go("assigngo", "Assign")); return true;
      case "assigngo": { const [duty, ref] = g("what").split(":"); await rpc("assign_staff", { p_staff: g("staff"), p_duty: duty, p_territory: duty === "stock_keeper" ? null : Number(ref), p_location: duty === "stock_keeper" ? Number(ref) : null }, "Assigned."); return true; }
      case "unassign": open("End this assignment", `<p>It stops at once. Past work stays recorded.</p>` + inp("reason", "Reason") + go("unassigngo", "End assignment", id)); return true;
      case "unassigngo": if (g("reason").length < 3) return need("Write a short reason."); await rpc("end_assignment", { p_id: Number(id), p_reason: g("reason") }, "Assignment ended."); return true;
      case "same": { const names = A.S.leads.filter(l => l.person_id === Number(id)); open("Same person?", `<p>These enquiries came from one mobile number.</p>${names.map(l => `<div class="note" style="display:flex;justify-content:space-between;gap:8px;align-items:center;flex-wrap:wrap"><span><b>${esc(l.name)}</b><small>${esc(l.ref)} · ${esc(l.state || "")}</small></span>${btn("split", "Different person", l.id)}</div>`).join("")}` + inp("reason", "How did you check?", `placeholder="e.g. called the number"`) + go("samego", "All the same person", id)); return true; }
      case "samego": if (g("reason").length < 3) return need("Write how you checked it."); await rpc("clear_person_review", { p_id: Number(id), p_note: g("reason") }, "Marked as one person."); return true;
      case "split": if (g("reason").length < 3) return need("Write how you checked it."); await rpc("split_person", { p_enquiry_id: Number(id), p_reason: g("reason") }, "Moved to a separate person."); return true;
    }
    return false;
  }

  const base = { has: C.has, title: C.title, view: C.view, nav: C.nav, click: C.click, load: C.load, modal: C.modal };
  const waiting = () => D.people.filter(p => p.needs_review && p.status !== "merged").length;
  Object.assign(C, {
    has: v => (v in VIEWS && D.ok) || base.has(v),
    title: v => VIEWS[v] || base.title(v),
    view: v => { if (!(v in VIEWS)) return base.view(v); const h = (demo() ? `<div class="banner">Preview with sample records. Nothing here is real or saved.</div>` : "") + { packs, stock, people }[v](); D.msg = ""; return h; },
    nav: () => { const n = base.nav(); if (D.ok) n.push(["packs", VIEWS.packs], ["stock", VIEWS.stock, D.parcels.filter(p => p.status === "reserved" && p.expires_at > new Date().toISOString()).length], ["people", VIEWS.people, waiting()]); return n; },
    click: async e => (await click(e)) || base.click(e),
    load: async () => { await base.load(); try { await load(); } catch (_) { D.ok = false; } },
    modal: () => modal() || base.modal(),
  });
})();
