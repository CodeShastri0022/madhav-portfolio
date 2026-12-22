/* Takoyama: videos and downloads from the company's database.
   Only videos and public documents that a team member approved in the dashboard appear here.
   Until the database is connected (config.js), or if it does not answer, both sections stay hidden:
   no sample or placeholder videos are ever shown to visitors.
   YouTube videos load only when the visitor presses play (youtube-nocookie.com), so the page stays fast. */
(() => {
  const cfg = (() => { try { return Function("return typeof CONFIG !== 'undefined' ? CONFIG : null")(); } catch (_) { return null; } })();
  const sb = cfg && cfg.supabase;
  if (!sb || !sb.url || !sb.anonKey) return;
  const base = sb.url.replace(/\/$/, ""), H = { apikey: sb.anonKey, ...(/^eyJ/.test(sb.anonKey) ? { authorization: "Bearer " + sb.anonKey } : {}), "content-type": "application/json" };
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const call = fn => { const c = new AbortController(), t = setTimeout(() => c.abort(), 5000);
    return fetch(`${base}/rest/v1/rpc/${fn}`, { method: "POST", headers: H, body: "{}", signal: c.signal }).then(r => r.ok ? r.json() : null).catch(() => null).finally(() => clearTimeout(t)); };
  const poster = v => v.poster ? (/^https:\/\//.test(v.poster) ? v.poster : `img/p${v.poster}.webp`) : v.src === "youtube" ? `https://i.ytimg.com/vi/${v.yt}/hqdefault.jpg` : "";
  const fileUrl = p => `${base}/storage/v1/object/public/videos/${p.split("/").map(encodeURIComponent).join("/")}`;
  const size = n => n > 1048576 ? (n / 1048576).toFixed(1) + " MB" : Math.max(1, Math.round(n / 1024)) + " KB";

  call("public_videos").then(list => {
    if (!Array.isArray(list)) return;
    const vids = list.filter(v => v && v.t && (v.src === "youtube" ? /^[A-Za-z0-9_-]{11}$/.test(v.yt) : /^[a-z0-9-]{1,40}\/[0-9]{10,16}\.(mp4|webm)$/.test(v.file || ""))
      && (v.at || []).some(a => a === "home" || a === "library" || a === "variety")).slice(0, 12);
    if (!vids.length) return;
    document.getElementById("vgrid").innerHTML = vids.map((v, i) => `<figure class="vcard"><div class="vf" data-vi="${i}">
      ${poster(v) ? `<img src="${esc(poster(v))}" alt="" loading="lazy">` : ""}<button class="vp" type="button" aria-label="${esc(v.t)}"><span>▶ <span>Play video</span></span></button></div>
      <figcaption><b>${esc(v.t)}</b>${v.s ? `<small>${esc(v.s)}</small>` : ""}${v.dur || v.lang ? `<small>${esc([v.dur, v.lang].filter(Boolean).join(" · "))}</small>` : ""}</figcaption></figure>`).join("");
    document.getElementById("vgrid").addEventListener("click", e => {
      const f = e.target.closest(".vf"); if (!f || !e.target.closest(".vp")) return;
      const v = vids[Number(f.dataset.vi)];
      f.innerHTML = v.src === "youtube"
        ? `<iframe src="https://www.youtube-nocookie.com/embed/${v.yt}?autoplay=1&rel=0" title="${esc(v.t)}" allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen></iframe>`
        : `<video src="${esc(fileUrl(v.file))}" controls autoplay playsinline></video>`;
    });
    document.getElementById("videos").hidden = false;
  });

  call("public_documents").then(list => {
    if (!Array.isArray(list)) return;
    const docs = list.filter(d => d && d.title && d.path && /^[0-9]{1,12}\/[0-9]{10,16}\.[a-z]{3,4}$/.test(d.path));
    if (!docs.length) return;
    const ul = document.getElementById("dlist");
    ul.innerHTML = docs.map((d, i) => `<li><div><b>${esc(d.title)}</b><small>${esc([d.reference, (d.path.split(".").pop() || "").toUpperCase(), d.size ? size(d.size) : ""].filter(Boolean).join(" · "))}</small></div>
      <button class="btn line" type="button" data-di="${i}">Download</button></li>`).join("");
    ul.addEventListener("click", async e => {
      const b = e.target.closest("[data-di]"); if (!b) return;
      const d = docs[Number(b.dataset.di)]; b.disabled = true;
      // A short-lived link from storage; the bucket itself is private.
      const r = await fetch(`${base}/storage/v1/object/sign/documents/${d.path}`, { method: "POST", headers: H, body: JSON.stringify({ expiresIn: 300 }) }).then(x => x.ok ? x.json() : null).catch(() => null);
      b.disabled = false;
      if (r && r.signedURL) window.open(base + "/storage/v1" + r.signedURL, "_blank", "noopener");
    });
    document.getElementById("downloads").hidden = false;
  });
})();
