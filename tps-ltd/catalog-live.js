/* Takoyama: live catalogue.
   When the company's database is connected (config.js), the website shows the varieties the team
   approved in the dashboard's Catalogue manager. Until then, or if the database does not answer
   within 4 seconds, the built-in list in data.js is used, so the site never shows an empty catalogue. */
(() => {
  const cfg = (() => { try { return Function("return typeof CONFIG !== 'undefined' ? CONFIG : null")(); } catch (_) { return null; } })();
  const sb = cfg && cfg.supabase;
  if (!sb || !sb.url || !sb.anonKey) return;
  const V0 = Function("return V")(), F0 = Function("return FAMILIES")();
  const ctl = new AbortController(); const timer = setTimeout(() => ctl.abort(), 4000);
  fetch(sb.url.replace(/\/$/, "") + "/rest/v1/rpc/public_catalogue", {
    method: "POST", signal: ctl.signal,
    headers: { apikey: sb.anonKey, ...(/^eyJ/.test(sb.anonKey) ? { authorization: "Bearer " + sb.anonKey } : {}), "content-type": "application/json" }, body: "{}"
  }).then(r => r.ok ? r.json() : null).then(d => {
    clearTimeout(timer);
    if (!d || !Array.isArray(d.varieties) || !d.varieties.length || !Array.isArray(d.families) || !d.families.length) return;
    const fam = d.families.map(f => ({ id: f.id, name: f.name, line: f.line || "", img: f.img }));
    const ids = new Set(fam.map(f => f.id));
    const vars = d.varieties.filter(v => v && v.id && v.n && v.c && ids.has(v.f)).map(v => {
      const o = { ...v }; if (o.img != null && /^\d+$/.test(String(o.img))) o.img = Number(o.img); return o;
    });
    if (!vars.length) return;
    F0.splice(0, F0.length, ...fam.filter(f => vars.some(v => v.f === f.id)));
    V0.splice(0, V0.length, ...vars);
    if (window.tkCatalogRefresh) window.tkCatalogRefresh(); else window.tkCatalogPending = true;
  }).catch(() => clearTimeout(timer));
})();
