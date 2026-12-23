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
.tksnow{position:absolute!important;inset:0!important;width:100%!important;height:100%!important;pointer-events:none;z-index:0}
.hero .wrap,.hero .facts{z-index:2}.hero #grass{z-index:1}.fest .wrap{z-index:2}
.snowbtn{position:fixed;left:16px;bottom:16px;z-index:61;display:flex;align-items:center;gap:8px;min-height:44px;padding:0 16px;border-radius:999px;border:1px solid rgba(196,165,106,.6);background:rgba(23,61,43,.9);color:#f7f6ef;font:600 .875rem/1 inherit;cursor:pointer;box-shadow:0 12px 30px -12px rgba(0,0,0,.5);backdrop-filter:blur(8px)}
.snowbtn[aria-pressed="false"]{opacity:.75}
.fest{position:relative;overflow:hidden;background:radial-gradient(70% 60% at 50% 115%,rgba(232,176,92,.28) 0%,rgba(232,176,92,0) 70%),radial-gradient(120% 140% at 0% 0%,#1f4a34 0%,#123323 45%,#0a2017 100%);color:#f4f1e6;padding:clamp(70px,8vw,110px) 0 clamp(48px,6vw,80px);border-top:1px solid rgba(240,217,168,.25);border-bottom:1px solid rgba(240,217,168,.25)}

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
.fest .lights{position:absolute;left:0;top:0;width:100%;height:70px;z-index:1;pointer-events:none}
.fest .bulb{animation:glow 2.6s ease-in-out infinite alternate}
@keyframes glow{from{opacity:.45}to{opacity:1}}
.fest .wreath{position:absolute;right:clamp(-60px,-3vw,-20px);bottom:-70px;width:clamp(220px,26vw,340px);opacity:.22;z-index:1;pointer-events:none}
.fest h2{font-family:var(--serif,Georgia,serif);font-weight:400;letter-spacing:-.01em}
.fest .ben li{background:linear-gradient(180deg,rgba(255,255,255,.07),rgba(255,255,255,.02));border:1px solid rgba(240,217,168,.22);backdrop-filter:blur(2px)}
.fest .ben svg{flex:0 0 22px;width:22px;height:22px;color:#e6c98a;margin-top:1px}
.fest .rule{display:flex;align-items:center;gap:12px;color:#e6c98a;font-size:.8rem;letter-spacing:.24em;text-transform:uppercase;margin:0 0 14px}
.fest .rule::after{content:"";flex:1;height:1px;background:linear-gradient(90deg,rgba(230,201,138,.6),transparent)}
@media (max-width:820px){.fest .wrap{grid-template-columns:1fr}}
@media (prefers-reduced-motion:reduce){.fest .bulb,.fest .ftag,.fest .ben li{animation:none}}`;
  document.head.appendChild(css);

  /* ---- banner */
  const sec = document.createElement("section");
  sec.className = "fest"; sec.id = "festive"; sec.setAttribute("aria-labelledby", "fest-h");
  const LIGHTS = (() => { const n = innerWidth < 640 ? 11 : 22, cols = ["#ffd98a", "#fff1c9", "#f6b85a"], Y = t => 30 + Math.sin(t * Math.PI * 4) * 12; let b = "", pts = "";
    for (let k = 0; k <= 100; k++) pts += `${k * 10},${Y(k / 100).toFixed(1)} `;
    for (let k = 0; k < n; k++) { const t = (k + .5) / n, y = Y(t) + 6;
      b += `<g class="bulb" style="animation-delay:${(k % 5) * .4}s"><circle cx="${t * 100}%" cy="${y.toFixed(1)}" r="10" fill="${cols[k % 3]}" opacity=".16"/><circle cx="${t * 100}%" cy="${y.toFixed(1)}" r="3.8" fill="${cols[k % 3]}"/></g>`; }
    return `<svg class="lights" viewBox="0 0 1000 70" preserveAspectRatio="none" aria-hidden="true"><polyline points="${pts}" stroke="rgba(240,217,168,.4)" stroke-width="1.2" fill="none" vector-effect="non-scaling-stroke"/></svg><svg class="lights" aria-hidden="true">${b}</svg>`; })();
  const WREATH = `<svg class="wreath" viewBox="0 0 200 200" fill="none" stroke="#f0d9a8" stroke-width="1.6" aria-hidden="true"><circle cx="100" cy="100" r="62"/>${Array.from({ length: 28 }, (_, k) => { const a = k / 28 * 6.283, x = 100 + Math.cos(a) * 62, y = 100 + Math.sin(a) * 62, a2 = a + .5; return `<path d="M${x.toFixed(1)} ${y.toFixed(1)} q ${(Math.cos(a2) * 14).toFixed(1)} ${(Math.sin(a2) * 14).toFixed(1)} ${(Math.cos(a + 1) * 22).toFixed(1)} ${(Math.sin(a + 1) * 6).toFixed(1)}"/>`; }).join("")}<circle cx="72" cy="150" r="5" fill="#d9534f" stroke="none"/><circle cx="82" cy="156" r="4" fill="#d9534f" stroke="none"/><path d="M92 158c8 10 22 10 30 0M107 158v18"/></svg>`;
  sec.innerHTML = `${LIGHTS}
  <div class="wrap"><div>
    <span class="ftag">✦ <span>Festive season</span></span>
    <span class="greet">Season's Greetings</span><h2 id="fest-h" style="margin-top:4px">Plan next season early</h2>
    <p class="lead">Book your next-season seed list now. Our team checks availability and sends one quotation.</p>
    <div class="ctas" style="margin-top:20px"><button class="btn gold arrow" type="button" data-connect='{"role":"farmer","ctx":"Next-season booking (festive season)"}'>Plan my next-season order</button></div>
    <div id="fest-offers"></div>
  </div><div>
    <p class="rule">Benefits for early planners</p>
    <ul class="ben">
      <li><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4"><path d="M5 19c8 0 14-6 14-14C11 5 5 11 5 19Z"/><path d="M5 19 14 10"/></svg><span>One consolidated quotation for your whole list</span></li>
      <li><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4"><path d="M5 19c8 0 14-6 14-14C11 5 5 11 5 19Z"/><path d="M5 19 14 10"/></svg><span>Specification sheets for every documented variety</span></li>
      <li><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4"><path d="M5 19c8 0 14-6 14-14C11 5 5 11 5 19Z"/><path d="M5 19 14 10"/></svg><span>Advice on WhatsApp</span></li>
      <li><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4"><path d="M5 19c8 0 14-6 14-14C11 5 5 11 5 19Z"/><path d="M5 19 14 10"/></svg><span>Pay only through approved, secure links</span></li>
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

  /* ---- snow: a soft background layer BEHIND the text (hero and festive banner only).
     Three depths: far (tiny, slow, faint), mid, near (larger, softly blurred) for a calm winter feel. */
  const btn = document.createElement("button");
  btn.className = "snowbtn"; btn.type = "button";
  const label = () => { btn.setAttribute("aria-pressed", String(on)); btn.innerHTML = `❄ <span>${on ? "Snow on" : "Snow off"}</span>`; };
  label(); document.body.appendChild(btn);
  const hosts = [document.querySelector(".hero"), sec].filter(Boolean).map(el => ({ el, cv: null, ctx: null, flakes: [], w: 0, h: 0, vis: true }));
  let raf = 0;
  const mk = (H, any) => { const z = Math.random(); // 0 far .. 1 near
    return { x: Math.random() * H.w, y: any ? Math.random() * H.h : -12, z, r: .6 + z * z * 3.4, s: .15 + z * .9, d: Math.random() * 6.28, o: .25 + z * .55 }; };
  function size(H) { const dpr = Math.min(1.5, devicePixelRatio || 1); H.w = H.el.clientWidth; H.h = H.el.clientHeight;
    H.cv.width = H.w * dpr; H.cv.height = H.h * dpr; H.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const n = Math.round(Math.min(H.w < 640 ? 34 : 80, H.w / 14) * (H.el === sec ? .6 : 1));
    while (H.flakes.length < n) H.flakes.push(mk(H, true)); H.flakes.length = n; H.flakes.sort((a, b) => a.z - b.z); }
  function draw(H) { const c = H.ctx; c.clearRect(0, 0, H.w, H.h);
    for (const f of H.flakes) { f.y += f.s; f.d += .006 + f.z * .006; f.x += Math.sin(f.d) * (.15 + f.z * .35);
      if (f.y > H.h + 8) Object.assign(f, mk(H, false)); if (f.x > H.w + 8) f.x = -8; if (f.x < -8) f.x = H.w + 8;
      const g = c.createRadialGradient(f.x, f.y, 0, f.x, f.y, f.r * (f.z > .7 ? 2.2 : 1.4));
      g.addColorStop(0, `rgba(255,255,255,${f.o})`); g.addColorStop(1, "rgba(255,255,255,0)");
      c.fillStyle = g; c.beginPath(); c.arc(f.x, f.y, f.r * (f.z > .7 ? 2.2 : 1.4), 0, 6.283); c.fill(); } }
  function frame() { for (const H of hosts) if (H.vis && H.cv) draw(H); raf = requestAnimationFrame(frame); }
  const anyVis = () => hosts.some(H => H.vis);
  function start() {
    for (const H of hosts) { if (!H.cv) { H.cv = document.createElement("canvas"); H.cv.className = "tksnow"; H.cv.setAttribute("aria-hidden", "true"); H.el.prepend(H.cv); H.ctx = H.cv.getContext("2d");
        new IntersectionObserver(([e]) => { H.vis = e.isIntersecting; }).observe(H.el); }
      H.cv.style.display = ""; size(H); }
    cancelAnimationFrame(raf); raf = requestAnimationFrame(frame); }
  function stop() { cancelAnimationFrame(raf); raf = 0; hosts.forEach(H => H.cv && (H.cv.style.display = "none")); }
  addEventListener("resize", () => { if (on) hosts.forEach(H => H.cv && size(H)); });
  document.addEventListener("visibilitychange", () => { if (!on) return; cancelAnimationFrame(raf); if (!document.hidden && anyVis()) raf = requestAnimationFrame(frame); });
  btn.onclick = () => { on = !on; try { localStorage.setItem(KEY, on ? "1" : "0"); } catch (_) {} label(); on ? start() : stop(); };
  if (on) start();
})();
