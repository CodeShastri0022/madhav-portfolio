/* Festive season layer (snow + next-season booking banner).
   - Runs only between CONFIG.festive.from and .to, or when ?festive=1 is in the address (for previews).
   - Visitors can switch the snow off; the choice is remembered on this device only. Off by default for reduced-motion users.
   - The banner never shows a price or discount of its own. A "festive offer" appears only if the company has
     approved and published it in the dashboard (Takoyama Select offers → public_offers). */
(() => {
  const F = (typeof CONFIG !== "undefined" ? CONFIG : {}).festive || {};
  const q = new URLSearchParams(location.search);
  const today = new Date().toISOString().slice(0, 10);
  if (!(q.get("festive") === "1" || (F.enabled && today >= (F.from || "9999") && today <= (F.to || "0000")))) return;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const KEY = "tk-snow";
  let on = (() => { try { const v = localStorage.getItem(KEY); return v === null ? !reduce && F.snow !== false : v === "1"; } catch (_) { return !reduce; } })();
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  const css = document.createElement("style");
  css.textContent = `
#tksnow{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:1}
.snowbtn{position:fixed;left:16px;bottom:16px;z-index:61;display:flex;align-items:center;gap:8px;min-height:44px;padding:0 16px;border-radius:999px;border:1px solid rgba(196,165,106,.6);background:rgba(23,61,43,.9);color:#f7f6ef;font:600 .875rem/1 inherit;cursor:pointer;box-shadow:0 12px 30px -12px rgba(0,0,0,.5);backdrop-filter:blur(8px)}
.snowbtn[aria-pressed="false"]{opacity:.75}
.fest{position:relative;overflow:hidden;background:radial-gradient(120% 140% at 10% 0%,#24563c 0%,#173d2b 45%,#0f2a1e 100%);color:#f4f1e6;padding:clamp(40px,6vw,72px) 0}
.fest::before{content:"";position:absolute;inset:0;background:radial-gradient(2px 2px at 12% 30%,#fff8 50%,transparent 51%),radial-gradient(1.5px 1.5px at 70% 20%,#fff9 50%,transparent 51%),radial-gradient(2px 2px at 40% 80%,#fff6 50%,transparent 51%),radial-gradient(1.5px 1.5px at 88% 65%,#fff8 50%,transparent 51%),radial-gradient(1px 1px at 25% 60%,#fffa 50%,transparent 51%);animation:twinkle 4s ease-in-out infinite alternate;pointer-events:none}
@keyframes twinkle{from{opacity:.35}to{opacity:1}}
.fest .wrap{position:relative;display:grid;grid-template-columns:1.1fr .9fr;gap:clamp(24px,4vw,56px);align-items:center}
.fest .ftag{display:inline-flex;align-items:center;gap:8px;padding:6px 14px;border-radius:999px;font-weight:700;font-size:.8rem;letter-spacing:.08em;text-transform:uppercase;color:#1b2a1f;background:linear-gradient(100deg,#c4a56a 0%,#f3e2b5 45%,#c4a56a 60%,#e9d39c 100%);background-size:220% 100%;animation:shine 3.5s linear infinite}
@keyframes shine{to{background-position:-220% 0}}
.fest h2{font-size:clamp(2rem,4.4vw,3.2rem);margin:14px 0 10px;color:#fff}
.fest p.lead{color:#d9e3d6;max-width:46ch}
.fest .ben{list-style:none;padding:0;margin:0;display:grid;gap:10px}
.fest .ben li{display:flex;gap:12px;align-items:flex-start;padding:14px 16px;border-radius:16px;background:rgba(255,255,255,.06);border:1px solid rgba(196,165,106,.28);animation:rise .6s both}
.fest .ben li:nth-child(2){animation-delay:.08s}.fest .ben li:nth-child(3){animation-delay:.16s}.fest .ben li:nth-child(4){animation-delay:.24s}
.fest .ben b{color:#f0d9a8;font-size:1.1rem;line-height:1}
.fest .offer{margin-top:14px;padding:14px 16px;border-radius:16px;background:linear-gradient(135deg,rgba(196,165,106,.25),rgba(196,165,106,.08));border:1px solid rgba(240,217,168,.55)}
.fest .offer small{display:block;color:#f0d9a8;font-weight:700;letter-spacing:.06em;text-transform:uppercase;font-size:.72rem}
.fest .offer .oname{display:block;font-family:var(--serif,Georgia,serif);font-size:1.35rem;color:#fff;margin:4px 0}
.fest .giftcard{position:relative;margin-top:22px;padding:22px 22px 18px;border-radius:22px;background:linear-gradient(135deg,#f6e7bf 0%,#d9b978 38%,#b8924d 62%,#efd9a2 100%);color:#1d2a20;border:0;box-shadow:0 30px 60px -24px rgba(0,0,0,.6),inset 0 1px 0 rgba(255,255,255,.6);overflow:hidden}
.fest .giftcard::after{content:"";position:absolute;inset:0;background:linear-gradient(110deg,transparent 30%,rgba(255,255,255,.22) 46%,transparent 56%);background-size:250% 100%;animation:shine 4.5s linear infinite;pointer-events:none}
.fest .giftcard small{color:#5b4216}.fest .giftcard .oname{color:#132219}.fest .giftcard .fine{color:#3f3523}
.fest .omin{margin-top:10px;display:inline-flex;gap:6px;align-items:baseline;padding:6px 12px;border-radius:999px;background:rgba(19,34,25,.1)}
.fest .omin b{font-size:1.2rem}
.fest .ovs{margin-top:12px;display:flex;flex-wrap:wrap;gap:6px;align-items:center}
.fest .ovs small{width:100%}
.fest .ovs a{font-size:.8rem;padding:4px 10px;border-radius:999px;background:rgba(19,34,25,.85);color:#f5ecd2;text-decoration:none}
.fest .oend{display:block;margin-top:10px;text-transform:none!important;letter-spacing:0!important}
.fest .greet{display:block;font-family:var(--serif,Georgia,serif);font-style:italic;color:#f0d9a8;font-size:clamp(1.1rem,2vw,1.4rem);margin-top:16px}
.fest .fine{font-size:.8rem;color:#b9c8b6;margin-top:14px}
.fest .gift{position:absolute;right:-30px;top:-30px;width:180px;height:180px;opacity:.12;pointer-events:none}
@media (max-width:820px){.fest .wrap{grid-template-columns:1fr}}
@media (prefers-reduced-motion:reduce){.fest::before,.fest .ftag,.fest .ben li{animation:none}}`;
  document.head.appendChild(css);

  /* ---- banner */
  const sec = document.createElement("section");
  sec.className = "fest"; sec.id = "festive"; sec.setAttribute("aria-labelledby", "fest-h");
  sec.innerHTML = `<svg class="gift" viewBox="0 0 64 64" fill="none" stroke="#f0d9a8" stroke-width="2"><rect x="10" y="26" width="44" height="30" rx="3"/><rect x="6" y="18" width="52" height="10" rx="2"/><path d="M32 18v38M32 18c-6-10-18-8-14 0M32 18c6-10 18-8 14 0"/></svg>
  <div class="wrap"><div>
    <span class="ftag">✦ <span>Festive season</span></span>
    <span class="greet">Season's Greetings</span><h2 id="fest-h" style="margin-top:4px">Plan next season early</h2>
    <p class="lead">Book your next-season seed list now. Our team checks availability and sends one quotation.</p>
    <div class="ctas" style="margin-top:20px"><button class="btn gold arrow" type="button" data-connect='{"role":"farmer","ctx":"Next-season booking (festive season)"}'>Plan my next-season order</button></div>
    <div id="fest-offers"></div>
  </div><div>
    <h3 style="color:#fff;margin:0 0 12px;font-size:1.15rem">Benefits for early planners</h3>
    <ul class="ben">
      <li><b>✦</b><span>One consolidated quotation for your whole list</span></li>
      <li><b>✦</b><span>Specification sheets for every documented variety</span></li>
      <li><b>✦</b><span>Advice on WhatsApp</span></li>
      <li><b>✦</b><span>Pay only through approved, secure links</span></li>
    </ul>
    <p class="fine">Prices, quantities and any festive offer are confirmed only in the company's written quotation.</p>
  </div></div>`;
  const hero = document.querySelector(".hero");
  (hero && hero.parentNode ? hero.parentNode.insertBefore(sec, hero.nextSibling) : document.body.prepend(sec));

  /* approved offers only */
  const SB = (typeof CONFIG !== "undefined" ? CONFIG : {}).supabase || {};
  if (SB.url && SB.anonKey) {
    fetch(`${SB.url}/rest/v1/rpc/public_offers`, { method: "POST", headers: { apikey: SB.anonKey, ...(/^eyJ/.test(SB.anonKey) ? { Authorization: `Bearer ${SB.anonKey}` } : {}), "Content-Type": "application/json" }, body: "{}" })
      .then(r => r.ok ? r.json() : []).then(list => {
        if (!Array.isArray(list) || !list.length) return;
        const VV = typeof V !== "undefined" ? V : [];
        list.sort((a, b) => (b.type === "sample") - (a.type === "sample"));
        document.getElementById("fest-offers").innerHTML = list.slice(0, 2).map(o => {
          const vs = (o.products || []).map(id => VV.find(v => v.id === id)).filter(Boolean);
          return `<div class="offer ${o.type === "sample" ? "giftcard" : ""}"><small>Festive offer</small><b class="oname">${esc(o.name)}</b><span>${esc(o.line || "")}</span>
          ${o.min_qty_kg ? `<div class="omin"><span>Minimum</span> <b>${esc(o.min_qty_kg)} kg</b> <span>per variety</span></div>` : ""}
          ${vs.length ? `<div class="ovs"><small>Eligible varieties</small>${vs.slice(0, 12).map(v => `<a href="#v-${esc(v.id)}">${esc(v.c)} · ${esc(v.n)}</a>`).join("")}${vs.length > 12 ? `<em>+${vs.length - 12}</em>` : ""}</div>` : ""}
          ${o.ends_on ? `<small class="oend">Until ${esc(new Date(o.ends_on).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }))}</small>` : ""}${o.terms ? `<div class="fine" style="margin-top:6px">${esc(o.terms)}</div>` : ""}</div>`; }).join("");
      }).catch(() => {});
  }

  /* ---- snow */
  const btn = document.createElement("button");
  btn.className = "snowbtn"; btn.type = "button";
  const label = () => { btn.setAttribute("aria-pressed", String(on)); btn.innerHTML = `❄ <span>${on ? "Snow on" : "Snow off"}</span>`; };
  label(); document.body.appendChild(btn);
  let cv, ctx, flakes = [], raf = 0, w = 0, h = 0, dpr = 1;
  const host = document.querySelector(".hero") || document.body;
  let visible = true;
  function size() { dpr = Math.min(1.5, devicePixelRatio || 1); w = host.clientWidth; h = host.clientHeight; cv.width = w * dpr; cv.height = h * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const n = Math.round(Math.min(w < 640 ? 30 : 70, w / 16)); while (flakes.length < n) flakes.push(mk(true)); flakes.length = n; }
  const mk = any => ({ x: Math.random() * w, y: any ? Math.random() * h : -10, r: 1 + Math.random() * 2.6, s: .4 + Math.random() * 1.1, d: Math.random() * 6.28, o: .5 + Math.random() * .5 });
  function frame() {
    ctx.clearRect(0, 0, w, h);
    for (const f of flakes) { f.y += f.s; f.d += .01; f.x += Math.sin(f.d) * .4; if (f.y > h + 5) Object.assign(f, mk(false)); if (f.x > w + 5) f.x = -5; if (f.x < -5) f.x = w + 5;
      ctx.globalAlpha = f.o; ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, 6.283); ctx.fill(); }
    raf = requestAnimationFrame(frame);
  }
  function start() { if (!cv) { cv = document.createElement("canvas"); cv.id = "tksnow"; cv.setAttribute("aria-hidden", "true"); host.appendChild(cv); ctx = cv.getContext("2d"); addEventListener("resize", () => cv && size());
      // Snow falls only over the green grass hero; it pauses when that part is scrolled out of view.
      new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (!on) return; cancelAnimationFrame(raf); if (visible && !document.hidden) raf = requestAnimationFrame(frame); }).observe(host); }
    cv.style.display = ""; size(); ctx.fillStyle = "#fff"; cancelAnimationFrame(raf); raf = requestAnimationFrame(frame); }
  function stop() { cancelAnimationFrame(raf); raf = 0; if (cv) cv.style.display = "none"; }
  document.addEventListener("visibilitychange", () => { if (!on) return; cancelAnimationFrame(raf); if (!document.hidden && visible) raf = requestAnimationFrame(frame); });
  btn.onclick = () => { on = !on; try { localStorage.setItem(KEY, on ? "1" : "0"); } catch (_) {} label(); on ? start() : stop(); };
  if (on) start();
})();
