/* Draws one Takoyama banner on a canvas. Used by the preview, the size thumbnails and the downloads. */
const SITE = 'takoyamaplantscience.com', WA = '+91 99103 88375';

/* safe = [left, top, right, bottom] margins, in pixels, that the platform may crop or cover. */
const SIZES = [
  { id: 'whatsapp-status', n: 'WhatsApp / Instagram status', w: 1080, h: 1920, safe: [0, 230, 0, 230] },
  { id: 'instagram-post', n: 'Instagram / Facebook post', w: 1080, h: 1350 },
  { id: 'square', n: 'Square post, WhatsApp catalogue', w: 1080, h: 1080 },
  { id: 'link-share', n: 'Facebook / LinkedIn link', w: 1200, h: 628 },
  { id: 'google-business', n: 'Google Business post', w: 1200, h: 900, safe: [130, 0, 130, 0] },
  { id: 'youtube-thumbnail', n: 'YouTube thumbnail', w: 1280, h: 720 },
  { id: 'facebook-cover', n: 'Facebook page cover', w: 1640, h: 624, safe: [180, 20, 180, 20] },
  { id: 'youtube-channel', n: 'YouTube channel banner', w: 2560, h: 1440, safe: [662, 551, 662, 551] },
  { id: 'x-header', n: 'X (Twitter) header', w: 1500, h: 500, safe: [370, 20, 20, 20] },
  { id: 'linkedin-cover', n: 'LinkedIn page cover', w: 1512, h: 256, safe: [300, 0, 20, 0] },
  { id: 'website', n: 'Website top banner', w: 1920, h: 640 },
  { id: 'a4-poster', n: 'A4 poster (print)', w: 2480, h: 3508 },
];

const THEMES = {
  forest: { n: 'Forest green', bg: '#10291d', ink: '#fffefa', soft: '#d5dfd0', gold: '#e4cb92', foot: '#f7f6ef', footInk: '#173d2b', footSoft: '#4c5a4e' },
  cream: { n: 'Cream', bg: '#f7f6ef', ink: '#10291d', soft: '#465348', gold: '#8a5a12', foot: '#173d2b', footInk: '#fffefa', footSoft: '#c6d3c2' },
  leaf: { n: 'Leaf green', bg: '#1f5a37', ink: '#fffefa', soft: '#dcebdc', gold: '#f3dc9c', foot: '#fffefa', footInk: '#173d2b', footSoft: '#4c5a4e' },
};

const CROP_HI = { 'Beet root': 'चुकंदर', Carrot: 'गाजर', Radish: 'मूली', Turnip: 'शलजम', 'Bitter gourd': 'करेला', 'Bottle gourd': 'लौकी', 'Sponge gourd': 'चिकनी तोरई', 'Ridge gourd': 'तोरई', Cucumber: 'खीरा', Kakri: 'ककड़ी', Tinda: 'टिंडा', 'Summer squash': 'छप्पन कद्दू', 'Squash, green round': 'छप्पन कद्दू', Pumpkin: 'सीताफल', 'Musk melon': 'खरबूजा', 'Water melon': 'तरबूज', Tomato: 'टमाटर', Chilli: 'मिर्च', Capsicum: 'शिमला मिर्च', Brinjal: 'बैंगन', Bhindi: 'भिंडी', Cabbage: 'पत्ता गोभी', Broccoli: 'ब्रोकली', 'Knol khol': 'गांठ गोभी', Onion: 'प्याज', Palak: 'पालक', Coriander: 'धनिया', Peas: 'मटर', Beans: 'बीन्स', 'Round gourd': 'टिंडा', Cauliflower: 'फूलगोभी', Spinach: 'पालक', Mustard: 'सरसों', 'Mustard (gobhi sarson)': 'गोभी सरसों', 'Mustard (guchchedar)': 'गुच्छेदार सरसों' };
const cropName = (c, hi) => hi ? CROP_HI[c.c] || c.c : c.c;

const SERIF = '"DM Serif Display","Noto Serif Devanagari",Georgia,serif', SANS = 'Manrope,"Noto Sans Devanagari",system-ui,sans-serif';
const isHi = t => /[\u0900-\u097F]/.test(t);
const serif = (px, t) => `${isHi(t) ? 700 : 400} ${px}px ${SERIF}`;
const sans = (px, w = 500) => `${w} ${px}px ${SANS}`;

function wrap(ctx, text, width) {
  const out = [];
  for (const para of String(text).split('\n')) {
    let line = '';
    for (const word of para.split(/\s+/).filter(Boolean)) {
      const next = line ? line + ' ' + word : word;
      if (line && ctx.measureText(next).width > width) { out.push(line); line = word; } else line = next;
    }
    if (line) out.push(line);
  }
  /* Balance: avoid a single short word alone on the last line. */
  if (out.length > 1 && !String(text).includes('\n')) {
    let lo = width * .5, hi = width;
    const count = w => { let n = 1, l = ''; for (const x of String(text).split(/\s+/).filter(Boolean)) { const t = l ? l + ' ' + x : x; if (l && ctx.measureText(t).width > w) { n++; l = x; } else l = t; } return n; };
    if (count(width) === out.length) {
      for (let i = 0; i < 8; i++) { const m = (lo + hi) / 2; if (count(m) > out.length) lo = m; else hi = m; }
      if (hi < width) { const res = []; let l = ''; for (const x of String(text).split(/\s+/).filter(Boolean)) { const t = l ? l + ' ' + x : x; if (l && ctx.measureText(t).width > hi) { res.push(l); l = x; } else l = t; } res.push(l); return res; }
    }
  }
  return out;
}

function arch(ctx, x, y, w, h) {
  const r = w / 2, b = w * .05;
  ctx.beginPath(); ctx.moveTo(x, y + h - b); ctx.lineTo(x, y + r); ctx.arc(x + r, y + r, r, Math.PI, 0);
  ctx.lineTo(x + w, y + h - b); ctx.arcTo(x + w, y + h, x + w - b, y + h, b); ctx.lineTo(x + b, y + h); ctx.arcTo(x, y + h, x, y + h - b, b); ctx.closePath();
}

/* Fill a box with a picture, cropping but never stretching it. pos: zoom 1..3, x and y 0..1 */
function cover(ctx, img, x, y, w, h, pos = {}) {
  const iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height, k = Math.max(w / iw, h / ih) * (pos.zoom || 1);
  const dw = iw * k, dh = ih * k;
  ctx.drawImage(img, x - (dw - w) * (pos.x ?? .5), y - (dh - h) * (pos.y ?? .5), dw, dh);
}

/* o: {theme, bg:Image|null, bgPos, person:Image|null, personPos, crops:[{img,c,n}], labels, hi, head, sub, stats, links:{site,dealer,wa}, logo} */
function drawBanner(ctx, size, o) {
  const { w: W, h: H } = size, T = THEMES[o.theme] || THEMES.forest, [sl, st, sr, sb] = size.safe || [0, 0, 0, 0];
  const S = { x: sl, y: st, w: W - sl - sr, h: H - st - sb }, ratio = S.w / S.h;
  const mode = ratio < 1.2 ? 'tall' : ratio < 2.2 ? 'wide' : 'strip';
  const u = mode === 'tall' ? Math.min(S.w / 1080, S.h / 1080) : mode === 'wide' ? S.h / 628 : S.h / 400;
  const pad = { tall: 60, wide: 48, strip: size.safe ? 30 : 56 }[mode] * u;
  const visuals = o.crops.length > 0;
  if (o.variety) { const c = o.crops[0]; o = { ...o, links: { ...o.links, dealer: false }, labels: false, sub: mode === 'strip' ? `${cropName(c, o.hi)}, ${typeName(c, o.hi)}` : o.sub }; }

  ctx.fillStyle = T.bg; ctx.fillRect(0, 0, W, H);
  if (o.bg) {
    cover(ctx, o.bg, 0, 0, W, H, o.bgPos);
    const rgb = T.bg.match(/\w\w/g).map(x => parseInt(x, 16)).join(',');
    const g = mode === 'tall' ? ctx.createLinearGradient(0, 0, 0, H) : ctx.createLinearGradient(S.x, 0, S.x + S.w, 0);
    const stops = visuals ? [[0, .9], [1, .8]] : mode === 'tall' ? [[0, .92], [.16, .55], [.36, .12], [.56, .8], [1, .96]] : [[0, .95], [.5, .82], [1, .12]];
    for (const [p, a] of stops) g.addColorStop(p, `rgba(${rgb},${a})`);
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  }
  ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left';
  /* YouTube shows the whole picture only on a TV: rows of crops fill the parts above and below. */
  if (size.id === 'youtube-channel' && o.crops.length > 2) {
    const w = 370, h = w * 643 / 613, g = 44, x = (W - w * 6 - g * 5) / 2;
    for (const y of [(st - h) / 2, H - sb + (sb - h) / 2]) for (let i = 0; i < 6; i++) { const c = o.crops[(i + (y > st ? 3 : 0)) % o.crops.length]; ctx.save(); arch(ctx, x + i * (w + g), y, w, h); ctx.clip(); cover(ctx, c.img, x + i * (w + g), y, w, h); ctx.restore(); }
  }

  /* Links */
  const L = { site: [o.hi ? 'वेबसाइट' : 'Website', SITE], dealer: [o.hi ? 'डीलर पेज' : 'Dealer page', SITE + '/dealer'], wa: ['WhatsApp', WA] };
  let rows = [];
  if (mode === 'tall' && ratio < .9) rows = [['site', 'wa'], ['dealer']]; else rows = [['site', 'dealer', 'wa']];
  rows = rows.map(r => r.filter(k => o.links[k])).filter(r => r.length);
  let bottom = S.y + S.h;
  if (mode !== 'strip' && rows.length && !o.variety) {
    const rowH = (mode === 'tall' ? 84 : 78) * u, fh = rowH * rows.length + (mode === 'tall' ? 34 : 14) * u;
    bottom -= fh; ctx.fillStyle = T.foot; ctx.fillRect(0, bottom, W, sb > 100 ? fh : H - bottom);
    let y = bottom + (mode === 'tall' ? 17 : 7) * u;
    let fs = (mode === 'tall' ? 34 : 26) * u;
    for (const r of rows) { ctx.font = sans(fs, 800); const tw = r.reduce((a, k) => a + ctx.measureText(L[k][1]).width, 0) + (r.length - 1) * 34 * u; if (tw > S.w - 2 * pad) fs *= (S.w - 2 * pad) / tw; }
    for (const r of rows) {
      ctx.font = sans(fs, 800); const ws = r.map(k => ctx.measureText(L[k][1]).width), free = S.w - 2 * pad - ws.reduce((a, b) => a + b, 0), gap = r.length > 1 ? free / (r.length - 1) : 0;
      let x = S.x + pad;
      r.forEach((k, i) => {
        ctx.fillStyle = T.footSoft; ctx.font = sans(fs * .68, 700); ctx.fillText(L[k][0], x, y + rowH * .36);
        ctx.fillStyle = T.footInk; ctx.font = sans(fs, 800); ctx.fillText(L[k][1], x, y + rowH * .82); x += ws[i] + gap;
      });
      y += rowH;
    }
  }

  /* Company name */
  const ls = (mode === 'tall' ? 92 : mode === 'wide' ? 68 : 62) * u, bx = S.x + pad, by = S.y + (mode === 'tall' ? 48 : mode === 'wide' ? 34 : 24) * u;
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.roundRect(bx, by, ls, ls, ls * .2); ctx.fill();
  if (o.theme === 'cream') { ctx.strokeStyle = '#d9d6c6'; ctx.lineWidth = Math.max(1, 1.5 * u); ctx.stroke(); }
  ctx.drawImage(o.logo, bx + ls * .08, by + ls * .08, ls * .84, ls * .84);
  ctx.fillStyle = T.ink; ctx.font = `400 ${ls * .46}px ${SERIF}`; ctx.fillText('Takoyama Plant Science', bx + ls * 1.22, by + ls * .45);
  ctx.fillStyle = T.soft; ctx.font = sans(ls * .27, 500); ctx.fillText('हर दाने पर विश्वास है', bx + ls * 1.22, by + ls * .86);
  const top = by + ls;

  if (o.variety && mode !== 'strip') return drawVariety(ctx, o, T, u, mode, S, pad, top, bottom, ratio);
  if (o.points) return drawKnowledge(ctx, o, T, u, mode, S, pad, top, bottom, ratio);

  /* Boxes for pictures and words */
  let V, X;
  const x0 = S.x + pad, x1 = S.x + S.w - pad;
  if (mode === 'tall') {
    const g = 30 * u, room = bottom - top;
    V = { x: x0, y: top + g, w: x1 - x0, h: 0 };
    X = visuals ? { x: x0, y: 0, w: x1 - x0, h: room * .36 } : { x: x0, y: top + room * (o.bg ? .4 : .1), w: x1 - x0, h: room * (o.bg ? .57 : .8) };
  } else {
    const cut = mode === 'wide' ? .46 : .43, m = (mode === 'wide' ? 24 : 20) * u;
    V = { x: S.x + S.w * cut + 16 * u, y: S.y + m, w: x1 - S.x - S.w * cut - 16 * u, h: bottom - S.y - 2 * m };
    X = { x: x0, y: top + 12 * u, w: (visuals ? S.w * cut : S.w * (o.bg ? .6 : .9)) - pad, h: bottom - top - 28 * u };
  }

  /* Words: start large, shrink until everything fits */
  const items = [];
  if (o.head) items.push({ k: 'head', t: o.head, s: mode === 'tall' ? (!visuals ? 104 : ratio > .9 ? 62 : 80) : 62, c: T.ink });
  if (o.sub) items.push({ k: o.person ? 'person' : 'sub', t: o.sub, s: mode === 'tall' ? 36 : 25, c: T.gold, gap: (mode === 'tall' ? 16 : 10) + (o.person ? 20 : 0) });
  if (o.stats && mode !== 'strip') items.push({ k: 'stats', s: mode === 'tall' ? 92 : 56, gap: mode === 'tall' ? 30 : 16 });
  if (mode === 'strip' && rows.length) items.push({ k: 'links', t: rows[0].map(k => L[k][1]), s: 24, c: T.ink, gap: 16 });
  const stats = o.hi ? [['30+', 'वर्षों का', 'पेशेवर अनुभव'], ['25+', 'वर्षों का', 'खेती-क्षेत्र का ज्ञान']] : [['30+', 'years of professional', 'experience'], ['25+', 'years of agricultural', 'field knowledge']];
  const measure = q => {
    let h = 0, ok = true; const plan = [];
    items.forEach((it, i) => {
      const min = it.k === 'head' ? q : Math.max(q, .8), fs = it.s * u * min, gap = i ? it.gap * u * Math.max(q, .6) : 0; h += gap;
      if (it.k === 'stats') {
        ctx.font = `400 ${fs}px ${SERIF}`; const nw = ctx.measureText('30+').width; ctx.font = sans(fs * .3);
        const ws = stats.map(s => nw + fs * .16 + Math.max(ctx.measureText(s[1]).width, ctx.measureText(s[2]).width));
        if (ws[0] + ws[1] + fs * .4 > X.w) ok = false;
        plan.push({ it, fs, gap, nw, ws, h: fs }); h += fs;
      } else if (it.k === 'person') {
        /* The director's photo stays small, beside the title: the varieties lead. */
        const ph = fs * (mode === 'strip' ? 3 : 4), pw = ph * .8, tx = pw + fs * .7; ctx.font = sans(fs, 700);
        const lines = wrap(ctx, it.t.replace(/,\s*/, '\n'), X.w - tx), lh = fs * 1.35; if (lines.length > 3 || lines.some(l => ctx.measureText(l).width > X.w - tx)) ok = false;
        plan.push({ it, fs, gap, ph, pw, tx, lines, lh, h: ph }); h += ph;
      } else if (it.k === 'links') {
        ctx.font = sans(fs, 700); const sep = fs * 1.1, lines = [[]]; let lw = 0;
        for (const t of it.t) { const tw = ctx.measureText(t).width; if (lw && lw + sep + tw > X.w) { lines.push([]); lw = 0; } lines.at(-1).push([t, lw ? lw + sep : 0]); lw += (lw ? sep : 0) + tw; if (tw > X.w) ok = false; }
        plan.push({ it, fs, gap, lines, h: lines.length * fs * 1.45 }); h += lines.length * fs * 1.45;
      } else {
        ctx.font = it.k === 'head' ? serif(fs, it.t) : sans(fs, 700);
        const lines = wrap(ctx, it.t, X.w), lh = fs * (isHi(it.t) ? 1.32 : it.k === 'head' ? 1.06 : 1.3);
        if (lines.some(l => ctx.measureText(l).width > X.w + 1) || lines.length > (it.k === 'head' ? (mode === 'tall' ? 4 : 3) : 2)) ok = false;
        plan.push({ it, fs, gap, lines, lh, h: lines.length * lh }); h += lines.length * lh;
      }
    });
    return { h, ok, plan };
  };
  let q = 1, m = measure(q);
  while ((!m.ok || m.h > X.h) && q > .16) { q *= .96; m = measure(q); }
  /* On tall banners the words take only what they need; the varieties get all the rest. */
  if (mode === 'tall' && visuals) { X.h = m.h; X.y = bottom - 30 * u - m.h; V.h = X.y - 22 * u - V.y; }
  if (visuals) drawPictures(ctx, V, o, T, u, mode);
  let y = X.y + (X.h - m.h) * (mode === 'tall' && !visuals ? 1 : .5);
  for (const p of m.plan) {
    y += p.gap;
    if (p.it.k === 'stats') {
      let x = X.x; stats.forEach((s, i) => {
        ctx.fillStyle = T.gold; ctx.font = `400 ${p.fs}px ${SERIF}`; ctx.fillText(s[0], x, y + p.fs * .8);
        ctx.fillStyle = T.soft; ctx.font = sans(p.fs * .3); ctx.fillText(s[1], x + p.nw + p.fs * .16, y + p.fs * .4); ctx.fillText(s[2], x + p.nw + p.fs * .16, y + p.fs * .78);
        x += p.ws[i] + p.fs * .4;
      });
    } else if (p.it.k === 'person') {
      ctx.save(); arch(ctx, X.x, y, p.pw, p.ph); ctx.clip(); ctx.fillStyle = '#e9ece4'; ctx.fillRect(X.x, y, p.pw, p.ph); cover(ctx, o.person, X.x, y, p.pw, p.ph, o.personPos); ctx.restore();
      ctx.strokeStyle = T.gold; ctx.lineWidth = 2 * u; arch(ctx, X.x, y, p.pw, p.ph); ctx.stroke();
      ctx.fillStyle = p.it.c; ctx.font = sans(p.fs, 700); const y1 = y + (p.ph - p.lh * p.lines.length) / 2;
      p.lines.forEach((l, i) => ctx.fillText(l, X.x + p.tx, y1 + p.lh * i + p.lh / 2 + p.fs * .33));
    } else if (p.it.k === 'links') {
      ctx.fillStyle = p.it.c; ctx.font = sans(p.fs, 700);
      p.lines.forEach((l, i) => l.forEach(([t, x]) => ctx.fillText(t, X.x + x, y + p.fs * (1.05 + i * 1.45))));
    } else {
      ctx.fillStyle = p.it.c; ctx.font = p.it.k === 'head' ? serif(p.fs, p.it.t) : sans(p.fs, 700);
      p.lines.forEach((l, i) => ctx.fillText(l, X.x, y + p.lh * i + p.lh / 2 + p.fs * (isHi(p.it.t) ? .3 : .35)));
    }
    y += p.h;
  }
  return { fits: m.ok && m.h <= X.h, scale: q };
}

/* Knowledge banner: a heading, crop pictures, rows of "label | detail", and the source of the advice. */
function drawKnowledge(ctx, o, T, u, mode, S, pad, top, bottom, ratio) {
  const x0 = S.x + pad, w0 = S.w - 2 * pad, tall = mode === 'tall', squat = tall && ratio > .9;
  const L = tall ? { x: x0, w: squat && o.crops.length ? w0 * .72 : w0 } : { x: x0, w: S.w * .4 - pad };
  const R = tall ? { x: x0, w: w0, y: 0, b: bottom - 18 * u } : { x: S.x + S.w * .4 + 30 * u, w: S.w * .6 - pad - 30 * u, y: top + 6 * u, b: bottom - 18 * u };
  const y0 = top + (tall ? 26 : 20) * u;
  const block = (text, font, fs, w, lh) => { ctx.font = font(fs); const l = wrap(ctx, text, w); return { l, fs, font, lh: fs * lh, h: l.length * fs * lh, ok: l.every(t => ctx.measureText(t).width <= w + 1) }; };
  const paint = (b, x, y, c) => { ctx.fillStyle = c; ctx.font = b.font(b.fs); b.l.forEach((t, i) => ctx.fillText(t, x, y + b.lh * i + b.lh / 2 + b.fs * (isHi(t) ? .3 : .34))); };
  const head = q => block(o.head, f => serif(f, o.head), (tall ? (squat ? 66 : 80) : 56) * u * q, L.w, isHi(o.head) ? 1.3 : 1.08);
  const src = block(o.sub, f => sans(f, 500), (tall ? 23 : 17) * u, R.w, 1.4);
  const rows = q => {
    const fs = (tall ? 40 : 29) * u * q, f1 = f => sans(f, 800), f2 = f => sans(f, 500);
    ctx.font = f1(fs); const lw = Math.min(R.w * .4, Math.max(0, ...o.points.map(p => p[1] ? ctx.measureText(p[0]).width : 0))) + fs * .8;
    const list = o.points.map(p => p[1] ? { a: block(p[0], f1, fs, lw - fs * .7, 1.28), b: block(p[1], f2, fs, R.w - lw, 1.28) } : { a: block(p[0], f2, fs, R.w, 1.28) });
    const gap = fs * .62; return { list, lw, gap, fs, h: list.reduce((n, p) => n + Math.max(p.a.h, p.b ? p.b.h : 0) + gap, 0), ok: list.every(p => p.a.ok && (!p.b || p.b.ok)) };
  };
  const strip = tall && !squat && o.crops.length > 0, minPic = strip ? (bottom - y0) * .2 : 0;
  let hq = 1, h = head(1); while ((!h.ok || h.l.length > (tall ? 2 : 4) || (!tall && h.h > (bottom - y0) * .62)) && hq > .4) h = head(hq *= .96);
  const room = tall ? R.b - src.h - 14 * u - (y0 + h.h + 24 * u) - (strip ? minPic + 24 * u : 0) : R.b - R.y - src.h - 14 * u;
  let q = 1, k = rows(1); while ((!k.ok || k.h > room) && q > .3) k = rows(q *= .96);
  paint(h, L.x, y0, T.ink);
  let y;
  if (tall) {
    y = R.b - src.h - 14 * u - k.h;
    if (strip) { const vy = y0 + h.h + 22 * u, vh = Math.min(y - vy - 26 * u, w0 / o.crops.length * 1.1); drawPictures(ctx, { x: x0, y: vy + (y - 26 * u - vy - vh) / 2, w: w0, h: vh }, { ...o, labels: false }, T, u, mode, true); }
    else if (squat && o.crops.length) { const vw = w0 * .24; drawPictures(ctx, { x: x0 + w0 - vw, y: S.y + 40 * u, w: vw, h: y - S.y - 66 * u }, { ...o, labels: false, crops: o.crops.slice(0, 1) }, T, u, mode); y -= Math.max(0, (y - (y0 + h.h + 24 * u)) * .5); }
  } else {
    y = R.y + (room - k.h) / 2;
    const vy = y0 + h.h + 20 * u, vh = bottom - 22 * u - vy;
    if (o.crops.length && vh > 60 * u) drawPictures(ctx, { x: L.x, y: vy, w: L.w, h: vh }, { ...o, labels: false }, T, u, mode);
  }
  for (const p of k.list) {
    const rh = Math.max(p.a.h, p.b ? p.b.h : 0) + k.gap;
    ctx.fillStyle = T.gold; ctx.globalAlpha = .45; ctx.fillRect(R.x, y, R.w, Math.max(1, 1.5 * u)); ctx.globalAlpha = 1;
    paint(p.a, R.x, y + k.gap / 2, p.b ? T.gold : T.ink); if (p.b) paint(p.b, R.x + k.lw, y + k.gap / 2, T.ink);
    y += rh;
  }
  paint(src, R.x, R.b - src.h, T.soft);
  return { fits: h.ok && k.ok && k.h <= room + 1, scale: q };
}

function drawPictures(ctx, V, o, T, u, mode, oneRow) {
  const R = 643 / 613, gap = 18 * u;
  const pic = (c, x, y, w) => {
    ctx.save(); arch(ctx, x, y, w, w * R); ctx.clip(); cover(ctx, c.img, x, y, w, w * R); ctx.restore();
  };
  const n = o.crops.length, lab = o.labels && !(mode === 'strip' && u < .8);
  let best = { w: 0 };
  for (let c = oneRow ? n : 1; c <= n; c++) {
    const r = Math.ceil(n / c), lh = lab ? 1 : 0, w = Math.min((V.w - gap * (c - 1)) / c, (V.h - gap * (r - 1)) / r / (R + lh * .27));
    if (w > best.w) best = { w, c, r };
  }
  const { w, c, r } = best, ch = w * (R + (lab ? .27 : 0)), y0 = V.y + (V.h - ch * r - gap * (r - 1)) / 2;
  o.crops.forEach((k, i) => {
    const row = Math.floor(i / c), inRow = row === r - 1 ? n - c * (r - 1) : c, rw = inRow * w + (inRow - 1) * gap;
    const x = V.x + (V.w - rw) / 2 + (i % c) * (w + gap), y = y0 + row * (ch + gap);
    pic(k, x, y, w);
    if (lab) {
      ctx.textAlign = 'center'; let fs = w * .1; ctx.font = sans(fs, 800); const tw = ctx.measureText(k.n).width; if (tw > w) fs *= w / tw;
      ctx.fillStyle = T.ink; ctx.font = sans(fs, 800); ctx.fillText(k.n, x + w / 2, y + w * (R + .12));
      ctx.fillStyle = T.soft; ctx.font = sans(w * .08, 500); ctx.fillText(cropName(k, o.hi), x + w / 2, y + w * (R + .225)); ctx.textAlign = 'left';
    }
  });
}

/* ---- Variety banner: the Takoyama standard ----
   Every variety gets its own fine-line seal and pattern, worked out from its website id, a printed reference, and a QR code to its own page.
   This makes a copy easier to spot. It does not prevent copying, and the reference is a label: the website does not check it. */
const typeName = (c, hi) => ({ 'F1 Hybrid': ['F1 Hybrid', 'F1 हाइब्रिड'], Variety: ['Variety', 'चुनिंदा किस्म'], Imported: ['Imported seed', 'आयातित बीज'] }[c.t] || [c.t, c.t])[+!!hi];
const varietyUrl = (c, hi) => `https://${SITE}/?lang=${hi ? 'hi' : 'en'}#v-${c.v}`;
const hash = s => { let h = 2166136261; for (const x of 'takoyama:' + s) h = Math.imul(h ^ x.charCodeAt(0), 16777619); h ^= h >>> 15; h = Math.imul(h, 2246822519); return (h ^ h >>> 13) >>> 0; };
const refCode = c => { const h = hash(c.v), A = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ'; let r = ''; for (let i = 0; i < 6; i++) r += A[(h >>> i * 5) & 31]; return 'TPS-' + r; };
const varietyWords = (c, hi) => [c.n, hi ? `${c.n} को और क़रीब से जानिए` : `Meet ${c.n} up close`];
function rosette(ctx, x, y, r, id, color, alpha, lw, inner = .55) {
  const h = hash(id), n = 7 + h % 9, m = 3 + (h >>> 5) % 5, k = 8 + (h >>> 9) % 5, mid = (1 + inner) / 2, amp = (1 - inner) / 2;
  ctx.save(); ctx.strokeStyle = color; ctx.globalAlpha = alpha; ctx.lineWidth = lw;
  for (let j = 0; j < k; j++) {
    const p = j / k * Math.PI * 2; ctx.beginPath();
    for (let i = 0; i <= 720; i++) { const a = i / 720 * Math.PI * 2, q = r * (mid + amp * (.72 * Math.sin(n * a + p) + .28 * Math.sin(m * n * a - p))); ctx.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); }
    ctx.closePath(); ctx.stroke();
  }
  ctx.restore();
}
function drawQR(ctx, text, x, y, s) {
  const q = qrcode(0, 'M'); q.addData(text); q.make(); const n = q.getModuleCount(), m = Math.floor(s / (n + 8)), d = m * n, ox = Math.round(x + (s - d) / 2), oy = Math.round(y + (s - d) / 2);
  ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.roundRect(x, y, s, s, s * .05); ctx.fill(); ctx.fillStyle = '#10291d';
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) ctx.fillRect(ox + c * m, oy + r * m, m, m);
}
/* Crop family outlines, the same ones the website shows where a photograph is still to come. */
const ICONS = {'leaf': ['M32 58V22', 'M32 44C16 44 9 32 10 16c14 0 22 10 22 28z', 'M32 38c0-14 8-24 22-26 1 15-7 26-22 26z'], 'pod': ['M44 14c4 12-2 32-24 42 2-14 6-34 16-42z', 'M36 14c2-3 6-3 8 0', 'M40 12c0-3 1-5 4-7'], 'roots': ['M32 26c9 0 15 7 15 15S40 58 32 60c-8-2-15-11-15-19s6-15 15-15z', 'M32 26c-2-7-8-12-14-13M32 26c0-8 3-14 9-17M32 26c3-5 9-8 15-8', 'M32 60v4'], 'gourds': ['M27 10c4-2 9 0 10 5 1 4-1 7 2 14s5 17 1 25-14 9-18 2-2-15 1-22 0-11 1-16c.4-3 1-6 3-8z', 'M32 10V5l4-2'], 'melons': ['M32 14c-8 6-8 38 0 44M32 14c8 6 8 38 0 44M18 19c-6 10-6 24 0 34M46 19c6 10 6 24 0 34', 'M32 14v-5l5-3', 'M10 36a22 22 0 1 0 44 0a22 22 0 1 0 -44 0'], 'fruiting': ['M32 19l-6-6M32 19l6-6M32 19l-9 1M32 19l9 1M32 19v-8', 'M13 38a19 19 0 1 0 38 0a19 19 0 1 0 -38 0'], 'cole': ['M32 54c-10-6-12-26 0-34 12 8 10 28 0 34z', 'M14 30c6 2 10 8 12 18M50 30c-6 2-10 8-12 18', 'M12 34a20 20 0 1 0 40 0a20 20 0 1 0 -40 0'], 'bulbs': ['M32 12c2 10 18 16 18 30 0 10-8 16-18 16s-18-6-18-16c0-14 16-20 18-30z', 'M32 12V4M28 58l-2 4M32 58v5M36 58l2 4'], 'pulses': ['M12 48C18 24 38 12 54 14c-4 20-22 36-42 34z', 'M22 38a4 4 0 1 0 8 0a4 4 0 1 0 -8 0', 'M30 31a4 4 0 1 0 8 0a4 4 0 1 0 -8 0', 'M38 24a4 4 0 1 0 8 0a4 4 0 1 0 -8 0']};
function outline(ctx, c, x, y, s, color) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s / 64, s / 64); ctx.strokeStyle = color; ctx.lineWidth = 1.3; ctx.lineCap = ctx.lineJoin = 'round';
  for (const d of ICONS[{ Spinach: 'leaf', Coriander: 'leaf', Chilli: 'pod', Bhindi: 'pod', 'Round gourd': 'melons' }[c.c] || c.fam] || []) ctx.stroke(new Path2D(d)); ctx.restore();
}
/* Stands in for a missing photograph, so another variety's picture is never passed off as this one. */
function noPhoto(c, hi) {
  const cv = document.createElement('canvas'); cv.width = 1226; cv.height = 1286; const x = cv.getContext('2d');
  x.fillStyle = '#e6eadd'; x.fillRect(0, 0, 1226, 1286); rosette(x, 613, 600, 560, c.v, '#1f5a37', .3, 1.6, .5); outline(x, c, 393, 370, 440, '#1f5a37');
  x.fillStyle = '#3d5344'; x.textAlign = 'center'; x.font = sans(44, 700); x.fillText(hi ? 'फ़ोटो जल्द आएगी' : 'Photograph to follow', 613, 1222); return cv;
}
function drawVariety(ctx, o, T, u, mode, S, pad, top, bottom, ratio) {
  const c = o.crops[0], hi = o.hi, tall = mode === 'tall', x0 = S.x + pad, x1 = S.x + S.w - pad, ref = refCode(c), qr = o.links.site;
  let ok = true;
  const line = (t, font, fs, w, min = .45) => { ctx.font = font(fs); const k = Math.min(1, w / ctx.measureText(t).width); if (k < min) ok = false; ctx.font = font(fs * k); return fs * k; };
  const say = (t, x, y, col, font, fs, w) => { const s = line(t, font, fs, w); ctx.fillStyle = col; ctx.fillText(t, x, y); return s; };
  const para = (t, font, fs, w, max) => { let k = 1, l; for (;;) { ctx.font = font(fs * k); l = wrap(ctx, t, w); if ((l.length <= max && l.every(z => ctx.measureText(z).width <= w + 1)) || k < .4) break; k *= .95; } if (k < .4) ok = false; return { l, fs: fs * k }; };
  const facts = [[hi ? 'फ़सल' : 'Crop', cropName(c, hi)], [hi ? 'प्रकार' : 'Type', typeName(c, hi)], ...(c.f || []).map(f => hi ? [f[2], f[3]] : [f[0], f[1]])];

  /* Panel that leads to the website */
  const ph = (tall ? (ratio < .7 ? 330 : ratio > .9 ? 230 : 290) : 214) * u, py = bottom - ph, pw = tall ? null : S.w * .54;
  const panel = tall ? { x: 0, w: ctx.canvas ? S.x * 2 + S.w : S.w } : { x: 0, w: S.x + pw };
  /* pattern on the ground */
  ctx.save(); ctx.beginPath(); ctx.rect(0, 0, S.x * 2 + S.w, py); ctx.clip();
  rosette(ctx, tall ? x1 : S.x + S.w * .3, tall ? py - 120 * u : py * .62, (tall ? 620 : 400) * u, c.v, T.gold, .2, 1.1 * u, .3); ctx.restore();

  /* Photo in the arch */
  const seal = (tall ? (ratio > .9 ? 74 : 92) : 62) * u;
  let A;
  const nameFs = (tall ? (ratio > .9 ? 104 : 150) : 84) * u, nameRoom = tall ? nameFs * 1.28 : 0;
  if (tall) { const y = top + 30 * u, h = py - nameRoom - y - 14 * u, w = Math.min(h / 1.05, S.w * .6); A = { x: x0, w, h: Math.min(h, w * 1.35), y }; A.y += (h - A.h) / 2; }
  else { const y = S.y + 30 * u, h = S.h - 60 * u, w = Math.min(h / 1.02, S.w * .46 - pad - 26 * u); A = { x: x1 - w, y: y + (h - Math.min(h, w * 1.25)) / 2, w, h: Math.min(h, w * 1.25) }; }
  ctx.save(); arch(ctx, A.x, A.y, A.w, A.h); ctx.clip(); cover(ctx, c.img, A.x, A.y, A.w, A.h); ctx.restore();
  ctx.strokeStyle = T.gold; ctx.lineWidth = 2.5 * u; arch(ctx, A.x - 9 * u, A.y - 9 * u, A.w + 18 * u, A.h + 18 * u); ctx.stroke();

  /* Facts from the catalogue */
  const F = tall ? { x: A.x + A.w + 44 * u, y: A.y + A.w * .12, w: x1 - A.x - A.w - 44 * u, h: A.h - A.w * .12 } : { x: x0, y: 0, w: S.w * .54 - pad - 24 * u, h: 0 };
  if (tall) {
    const list = facts.slice(0, ratio > .9 ? 4 : 5), rh = Math.min(F.h / list.length, 128 * u); let y = F.y + Math.max(0, (F.h - rh * list.length) / 2);
    for (const [k, v] of list) { ctx.fillStyle = T.gold; ctx.globalAlpha = .5; ctx.fillRect(F.x, y, F.w, 1.5 * u); ctx.globalAlpha = 1; say(k, F.x, y + rh * .33, T.gold, f => sans(f, 700), rh * .21, F.w); const p = para(v, f => sans(f, 800), rh * .32, F.w, 1); ctx.fillStyle = T.ink; ctx.fillText(p.l.join(' '), F.x, y + rh * .74); y += rh; }
  }
  /* Name */
  const nameFont = f => serif(f, o.head);
  if (tall) say(o.head, x0, py - nameRoom * .3, T.ink, nameFont, nameFs, x1 - x0 - 190 * u);
  else {
    const y = top, room = py - top; say(o.head, x0, y + room * .42, T.ink, nameFont, Math.min(nameFs, room * .42), F.w);
    say(`${facts[0][1]}, ${facts[1][1]}`, x0, y + room * .58, T.gold, f => sans(f, 700), 25 * u, F.w - 120 * u);
    const list = facts.slice(2, 5), cw = F.w / Math.max(3, list.length);
    list.forEach(([k, v], i) => { const fx = x0 + i * cw; say(k, fx, y + room * .75, T.soft, f => sans(f, 500), 17 * u, cw - 14 * u); say(v, fx, y + room * .89, T.ink, f => sans(f, 800), 24 * u, cw - 14 * u); });
  }

  /* The panel itself, its microprint edge, QR and words */
  ctx.fillStyle = T.foot; const pb = tall ? ph + (S.y ? 0 : 1) : S.y + S.h - py; ctx.fillRect(panel.x, py, panel.w, pb);
  ctx.save(); ctx.beginPath(); ctx.rect(panel.x, py, panel.w, pb); ctx.clip();
  rosette(ctx, qr ? x0 + ph * .4 : x1, py + ph * .5, ph * .95, c.v, T.footInk, .16, u, .35);
  const micro = `TAKOYAMA PLANT SCIENCE  ${c.n.toUpperCase()}  ${ref}  `, mf = (tall ? 11 : 9) * u; ctx.font = sans(mf, 700); ctx.fillStyle = T.footSoft; const mw = ctx.measureText(micro).width; for (let x = panel.x; x < panel.x + panel.w; x += mw) ctx.fillText(micro, x, py + mf * 1.5); ctx.restore();
  const qs = qr ? ph - 62 * u : 0, qy = py + 34 * u; if (qr) drawQR(ctx, varietyUrl(c, hi), x0, qy, qs);
  const tx = x0 + (qr ? qs + 34 * u : 0), tw = (tall ? x1 : S.x + pw - 22 * u) - tx, b = tall ? ph / 290 : ph / 290 * 1.04;
  const usable = qs || ph - 62 * u; let q = b, cta, lh, foot, hs, total;
  for (;;) {
    cta = para(o.sub, f => serif(f, o.sub), 50 * q, tw, 2); lh = cta.fs * (isHi(o.sub) ? 1.25 : 1.08); foot = [];
    if (qr) foot.push([hi ? 'QR स्कैन करें, पूरी जानकारी वेबसाइट पर देखें' : 'Scan to see its full details on our website', 25 * q, 600, T.footSoft], [SITE, 33 * q, 800, T.footInk]);
    if (o.links.wa) foot.push([`WhatsApp ${WA}`, 25 * q, 700, T.footInk]);
    hs = foot.map(f => f[1] * 1.42); total = cta.l.length * lh + hs.reduce((a, z) => a + z, 0) + 8 * q;
    if (total <= usable || q < b * .4) break; q *= .96;
  }
  if (total > usable) ok = false; let y = qy + Math.max(0, (usable - total) / 2);
  ctx.fillStyle = T.footInk; ctx.font = serif(cta.fs, o.sub); cta.l.forEach((t, i) => ctx.fillText(t, tx, y + lh * i + lh * .74)); y += cta.l.length * lh + 8 * q;
  foot.forEach((f, i) => { say(f[0], tx, y + hs[i] * .72, f[3], z => sans(z, f[2]), f[1], tw); y += hs[i]; });

  /* Seal, unique to this variety, over the edge of the photo */
  const sx = tall ? A.x + A.w - seal * .85 : A.x + seal * .55, sy = A.y + A.h - seal * .8;
  ctx.fillStyle = '#f7f6ef'; ctx.beginPath(); ctx.arc(sx, sy, seal, 0, 7); ctx.fill(); ctx.strokeStyle = T.gold; ctx.lineWidth = 2.5 * u; ctx.stroke();
  rosette(ctx, sx, sy, seal * .94, c.v, '#1f5a37', .9, .9 * u, .56); ctx.drawImage(o.logo, sx - seal * .36, sy - seal * .36, seal * .72, seal * .72);
  ctx.textAlign = 'right'; ctx.fillStyle = T.soft; ctx.font = sans((tall ? 22 : 16) * u, 600); ctx.fillText(ref, tall ? x1 : x0 + F.w, tall ? py - nameRoom * .3 : top + (py - top) * .58); ctx.textAlign = 'left';
  return { fits: ok, scale: 1 };
}

/* Ready designs. The company lines come from takoyamaplantscience.com.
   Knowledge designs (know: true) name the public source of every figure in their last line; do not change a figure without its source. */
const DESIGNS = {
  range: { n: 'Crop range', bg: '', crops: ['5', '50', '32', '11', '26', '37'], labels: true, hi: ['हाइब्रिड और चुनिंदा सब्ज़ी बीज', 'भारतीय किसानों और डीलरों के लिए'], en: ['Hybrid and select vegetable seed', 'For Indian growers and dealers'] },
  brand: { n: 'Field', bg: 'sowing', crops: ['50', '14', '44', '24', '21', '31'], labels: true, hi: ['हर फ़सल की शुरुआत होती है बेहतर बीज से।', 'उच्च गुणवत्ता वाले हाइब्रिड सब्ज़ी बीज'], en: ['Every harvest begins with a better seed.', 'High quality hybrid vegetable seed'] },
  variety: { n: 'Every variety', bg: '', crops: ['26'], hi: null, en: null },
  dealer: { n: 'Dealer invite', bg: '', crops: ['32', '47', '8', '45', '35', '49'], labels: true, hi: ['भरोसेमंद किस्मों के साथ अपना व्यापार बढ़ाएँ।', 'डीलरशिप और वितरण की पूछताछ'], en: ['Grow your business with a trusted range.', 'Dealership and distribution enquiries'] },
};
const PAU = { hi: 'स्रोत: PAU लुधियाना, Package of Practices (Vegetables) 2021. पंजाब के लिए; अपने क्षेत्र की सलाह KVK से लें।', en: 'Source: PAU Ludhiana, Package of Practices for Vegetables 2021. For Punjab; ask your KVK about your area.' };
Object.assign(DESIGNS, {
  calendar: { know: true, n: 'February to March sowing', theme: 'cream', crops: ['8', '19', '26', '41', '1'],
    hi: ['फ़रवरी–मार्च में क्या बोएँ', PAU.hi, 'लौकी | फ़रवरी–मार्च\nकरेला | फ़रवरी–मार्च\nखीरा | फ़रवरी–मार्च, खुले खेत में\nटिंडा | फ़रवरी–मार्च\nककड़ी | फ़रवरी–मार्च\nचिकनी तोरई | मध्य फ़रवरी से मार्च'],
    en: ['What to sow in February and March', PAU.en, 'Bottle gourd | February to March\nBitter gourd | February to March\nCucumber | February to March, open field\nTinda | February to March\nLong melon | February to March\nSponge gourd | Mid February to March'] },
  packet: { know: true, n: 'Check the packet', theme: 'cream', crops: ['32', '50', '26', '5'],
    hi: ['बीज खरीदने से पहले पैकेट पर यह देखें', 'स्रोत: TNAU Agritech Portal, Seed Certification. बीज लाइसेंस वाली दुकान से ही खरीदें।', 'नाम | फ़सल और किस्म\nलॉट नंबर | साफ़ छपा हो\nतारीख़ | जाँच की तारीख़ और वैधता\nगुणवत्ता | अंकुरण और शुद्धता का प्रतिशत\nबीज उपचार | कौन सी दवा लगी है\nउत्पादक | नाम, पता और शुद्ध वज़न'],
    en: ['Check these on the packet before you buy seed', 'Source: TNAU Agritech Portal, Seed Certification. Buy seed only from a licensed shop.', 'Name | Crop and variety\nLot number | Clearly printed\nDates | Date of test and validity\nQuality | Germination and purity percentage\nTreatment | Chemical used on the seed\nProducer | Name, address and net weight'] },
  germination: { know: true, n: 'Germination test', theme: 'cream', crops: ['49', '22', '32'],
    hi: ['बुवाई से पहले घर पर अंकुरण जाँचें', 'स्रोत: ICAR, Seed Research (अख़बार विधि); TNAU Agritech Portal (गिनती के दिन)। यह लैब जाँच की जगह नहीं लेती।', '1 | 100 बीज गिनकर लें\n2 | गीले अख़बार में लपेटें\n3 | छाया में रखें, नमी बनाए रखें\n4 | गिनती: मटर 8 दिन, मूली 10 दिन, टमाटर 14 दिन बाद\n5 | जितने स्वस्थ अंकुर, उतने प्रतिशत अंकुरण'],
    en: ['Test germination at home before sowing', 'Sources: ICAR, Seed Research (newspaper method); TNAU Agritech Portal (counting days). This does not replace a laboratory test.', '1 | Count out 100 seeds\n2 | Wrap them in moist newspaper\n3 | Keep in shade and keep moist\n4 | Count after: pea 8 days, radish 10 days, tomato 14 days\n5 | Healthy seedlings out of 100 = germination percentage'] },
  tomato: { know: true, n: 'Tomato', theme: 'cream', crops: ['32', '14'],
    hi: ['टमाटर: सर्दी की फ़सल', PAU.hi, 'नर्सरी | अक्टूबर में बुवाई\nरोपाई | नवंबर–दिसंबर\nबीज | नर्सरी के लिए 100 ग्राम प्रति एकड़\nदूरी | बौनी किस्में 75 × 30 सेमी\nपाला | सर्दी में पौधों को ढककर बचाएँ'],
    en: ['Tomato: the winter crop', PAU.en, 'Nursery | Sow in October\nTransplant | November to December\nSeed | 100 g per acre, sown in the nursery\nSpacing | Dwarf varieties 75 × 30 cm\nFrost | Cover the plants in winter'] },
  carrot: { know: true, n: 'Carrot', theme: 'cream', crops: ['50', '30'],
    hi: ['गाजर: बुवाई से खुदाई तक', PAU.hi, 'देसी किस्में | अगस्त–सितंबर में बोएँ\nयूरोपीय किस्में | अक्टूबर–नवंबर में बोएँ\nदूरी | मेड़ 45 सेमी, पौधे 7.5 सेमी\nछँटाई | असली पत्तियाँ आने पर घने पौधे निकालें\nखुदाई | बुवाई के लगभग 90–100 दिन बाद'],
    en: ['Carrot: from sowing to harvest', PAU.en, 'Desi types | Sow in August to September\nEuropean types | Sow in October to November\nSpacing | Ridges 45 cm, plants 7.5 cm\nThinning | Thin when true leaves form\nHarvest | About 90 to 100 days after sowing'] },
});
/* Reading matter needs room: very wide covers are left out. */
const sizesFor = design => SIZES.filter(s => !DESIGNS[design].know || !['facebook-cover', 'youtube-channel', 'x-header', 'linkedin-cover', 'website'].includes(s.id));
const parsePoints = t => String(t).split('\n').map(l => l.split('|').map(x => x.trim())).filter(p => p[0] || p[1]).map(p => p[0] ? [p[0], p.slice(1).join(' | ')] : [p[1], '']);
const FONT_LOADS = [['400 40px "DM Serif Display"', 'Aa'], ['500 40px Manrope', 'Aa'], ['700 40px Manrope', 'Aa'], ['800 40px Manrope', 'Aa'], ['700 40px "Noto Serif Devanagari"', 'हिंदी'], ['500 40px "Noto Sans Devanagari"', 'हिंदी'], ['700 40px "Noto Sans Devanagari"', 'हिंदी'], ['800 40px "Noto Sans Devanagari"', 'हिंदी']];
const loadFonts = () => Promise.race([Promise.allSettled(FONT_LOADS.map(([f, t]) => document.fonts.load(f, t))), new Promise(r => setTimeout(r, 6000))]);
const loadImage = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });

/* QR code maker: qrcode-generator 1.4.4, Copyright (c) 2009 Kazuhiko Arase, MIT licence, https://github.com/kazuhikoarase/qrcode-generator */
//---------------------------------------------------------------------

var qrcode = function() {

  /**
   * qrcode
   * @param typeNumber 1 to 40
   * @param errorCorrectionLevel 'L','M','Q','H'
   */
  var qrcode = function(typeNumber, errorCorrectionLevel) {

    var PAD0 = 0xEC;
    var PAD1 = 0x11;

    var _typeNumber = typeNumber;
    var _errorCorrectionLevel = QRErrorCorrectionLevel[errorCorrectionLevel];
    var _modules = null;
    var _moduleCount = 0;
    var _dataCache = null;
    var _dataList = [];

    var _this = {};

    var makeImpl = function(test, maskPattern) {

      _moduleCount = _typeNumber * 4 + 17;
      _modules = function(moduleCount) {
        var modules = new Array(moduleCount);
        for (var row = 0; row < moduleCount; row += 1) {
          modules[row] = new Array(moduleCount);
          for (var col = 0; col < moduleCount; col += 1) {
            modules[row][col] = null;
          }
        }
        return modules;
      }(_moduleCount);

      setupPositionProbePattern(0, 0);
      setupPositionProbePattern(_moduleCount - 7, 0);
      setupPositionProbePattern(0, _moduleCount - 7);
      setupPositionAdjustPattern();
      setupTimingPattern();
      setupTypeInfo(test, maskPattern);

      if (_typeNumber >= 7) {
        setupTypeNumber(test);
      }

      if (_dataCache == null) {
        _dataCache = createData(_typeNumber, _errorCorrectionLevel, _dataList);
      }

      mapData(_dataCache, maskPattern);
    };

    var setupPositionProbePattern = function(row, col) {

      for (var r = -1; r <= 7; r += 1) {

        if (row + r <= -1 || _moduleCount <= row + r) continue;

        for (var c = -1; c <= 7; c += 1) {

          if (col + c <= -1 || _moduleCount <= col + c) continue;

          if ( (0 <= r && r <= 6 && (c == 0 || c == 6) )
              || (0 <= c && c <= 6 && (r == 0 || r == 6) )
              || (2 <= r && r <= 4 && 2 <= c && c <= 4) ) {
            _modules[row + r][col + c] = true;
          } else {
            _modules[row + r][col + c] = false;
          }
        }
      }
    };

    var getBestMaskPattern = function() {

      var minLostPoint = 0;
      var pattern = 0;

      for (var i = 0; i < 8; i += 1) {

        makeImpl(true, i);

        var lostPoint = QRUtil.getLostPoint(_this);

        if (i == 0 || minLostPoint > lostPoint) {
          minLostPoint = lostPoint;
          pattern = i;
        }
      }

      return pattern;
    };

    var setupTimingPattern = function() {

      for (var r = 8; r < _moduleCount - 8; r += 1) {
        if (_modules[r][6] != null) {
          continue;
        }
        _modules[r][6] = (r % 2 == 0);
      }

      for (var c = 8; c < _moduleCount - 8; c += 1) {
        if (_modules[6][c] != null) {
          continue;
        }
        _modules[6][c] = (c % 2 == 0);
      }
    };

    var setupPositionAdjustPattern = function() {

      var pos = QRUtil.getPatternPosition(_typeNumber);

      for (var i = 0; i < pos.length; i += 1) {

        for (var j = 0; j < pos.length; j += 1) {

          var row = pos[i];
          var col = pos[j];

          if (_modules[row][col] != null) {
            continue;
          }

          for (var r = -2; r <= 2; r += 1) {

            for (var c = -2; c <= 2; c += 1) {

              if (r == -2 || r == 2 || c == -2 || c == 2
                  || (r == 0 && c == 0) ) {
                _modules[row + r][col + c] = true;
              } else {
                _modules[row + r][col + c] = false;
              }
            }
          }
        }
      }
    };

    var setupTypeNumber = function(test) {

      var bits = QRUtil.getBCHTypeNumber(_typeNumber);

      for (var i = 0; i < 18; i += 1) {
        var mod = (!test && ( (bits >> i) & 1) == 1);
        _modules[Math.floor(i / 3)][i % 3 + _moduleCount - 8 - 3] = mod;
      }

      for (var i = 0; i < 18; i += 1) {
        var mod = (!test && ( (bits >> i) & 1) == 1);
        _modules[i % 3 + _moduleCount - 8 - 3][Math.floor(i / 3)] = mod;
      }
    };

    var setupTypeInfo = function(test, maskPattern) {

      var data = (_errorCorrectionLevel << 3) | maskPattern;
      var bits = QRUtil.getBCHTypeInfo(data);
      for (var i = 0; i < 15; i += 1) {

        var mod = (!test && ( (bits >> i) & 1) == 1);

        if (i < 6) {
          _modules[i][8] = mod;
        } else if (i < 8) {
          _modules[i + 1][8] = mod;
        } else {
          _modules[_moduleCount - 15 + i][8] = mod;
        }
      }
      for (var i = 0; i < 15; i += 1) {

        var mod = (!test && ( (bits >> i) & 1) == 1);

        if (i < 8) {
          _modules[8][_moduleCount - i - 1] = mod;
        } else if (i < 9) {
          _modules[8][15 - i - 1 + 1] = mod;
        } else {
          _modules[8][15 - i - 1] = mod;
        }
      }
      _modules[_moduleCount - 8][8] = (!test);
    };

    var mapData = function(data, maskPattern) {

      var inc = -1;
      var row = _moduleCount - 1;
      var bitIndex = 7;
      var byteIndex = 0;
      var maskFunc = QRUtil.getMaskFunction(maskPattern);

      for (var col = _moduleCount - 1; col > 0; col -= 2) {

        if (col == 6) col -= 1;

        while (true) {

          for (var c = 0; c < 2; c += 1) {

            if (_modules[row][col - c] == null) {

              var dark = false;

              if (byteIndex < data.length) {
                dark = ( ( (data[byteIndex] >>> bitIndex) & 1) == 1);
              }

              var mask = maskFunc(row, col - c);

              if (mask) {
                dark = !dark;
              }

              _modules[row][col - c] = dark;
              bitIndex -= 1;

              if (bitIndex == -1) {
                byteIndex += 1;
                bitIndex = 7;
              }
            }
          }

          row += inc;

          if (row < 0 || _moduleCount <= row) {
            row -= inc;
            inc = -inc;
            break;
          }
        }
      }
    };

    var createBytes = function(buffer, rsBlocks) {

      var offset = 0;

      var maxDcCount = 0;
      var maxEcCount = 0;

      var dcdata = new Array(rsBlocks.length);
      var ecdata = new Array(rsBlocks.length);

      for (var r = 0; r < rsBlocks.length; r += 1) {

        var dcCount = rsBlocks[r].dataCount;
        var ecCount = rsBlocks[r].totalCount - dcCount;

        maxDcCount = Math.max(maxDcCount, dcCount);
        maxEcCount = Math.max(maxEcCount, ecCount);

        dcdata[r] = new Array(dcCount);

        for (var i = 0; i < dcdata[r].length; i += 1) {
          dcdata[r][i] = 0xff & buffer.getBuffer()[i + offset];
        }
        offset += dcCount;

        var rsPoly = QRUtil.getErrorCorrectPolynomial(ecCount);
        var rawPoly = qrPolynomial(dcdata[r], rsPoly.getLength() - 1);

        var modPoly = rawPoly.mod(rsPoly);
        ecdata[r] = new Array(rsPoly.getLength() - 1);
        for (var i = 0; i < ecdata[r].length; i += 1) {
          var modIndex = i + modPoly.getLength() - ecdata[r].length;
          ecdata[r][i] = (modIndex >= 0)? modPoly.getAt(modIndex) : 0;
        }
      }

      var totalCodeCount = 0;
      for (var i = 0; i < rsBlocks.length; i += 1) {
        totalCodeCount += rsBlocks[i].totalCount;
      }

      var data = new Array(totalCodeCount);
      var index = 0;

      for (var i = 0; i < maxDcCount; i += 1) {
        for (var r = 0; r < rsBlocks.length; r += 1) {
          if (i < dcdata[r].length) {
            data[index] = dcdata[r][i];
            index += 1;
          }
        }
      }

      for (var i = 0; i < maxEcCount; i += 1) {
        for (var r = 0; r < rsBlocks.length; r += 1) {
          if (i < ecdata[r].length) {
            data[index] = ecdata[r][i];
            index += 1;
          }
        }
      }

      return data;
    };

    var createData = function(typeNumber, errorCorrectionLevel, dataList) {

      var rsBlocks = QRRSBlock.getRSBlocks(typeNumber, errorCorrectionLevel);

      var buffer = qrBitBuffer();

      for (var i = 0; i < dataList.length; i += 1) {
        var data = dataList[i];
        buffer.put(data.getMode(), 4);
        buffer.put(data.getLength(), QRUtil.getLengthInBits(data.getMode(), typeNumber) );
        data.write(buffer);
      }
      var totalDataCount = 0;
      for (var i = 0; i < rsBlocks.length; i += 1) {
        totalDataCount += rsBlocks[i].dataCount;
      }

      if (buffer.getLengthInBits() > totalDataCount * 8) {
        throw 'code length overflow. ('
          + buffer.getLengthInBits()
          + '>'
          + totalDataCount * 8
          + ')';
      }
      if (buffer.getLengthInBits() + 4 <= totalDataCount * 8) {
        buffer.put(0, 4);
      }
      while (buffer.getLengthInBits() % 8 != 0) {
        buffer.putBit(false);
      }
      while (true) {

        if (buffer.getLengthInBits() >= totalDataCount * 8) {
          break;
        }
        buffer.put(PAD0, 8);

        if (buffer.getLengthInBits() >= totalDataCount * 8) {
          break;
        }
        buffer.put(PAD1, 8);
      }

      return createBytes(buffer, rsBlocks);
    };

    _this.addData = function(data, mode) {

      mode = mode || 'Byte';

      var newData = null;

      switch(mode) {
      case 'Numeric' :
        newData = qrNumber(data);
        break;
      case 'Alphanumeric' :
        newData = qrAlphaNum(data);
        break;
      case 'Byte' :
        newData = qr8BitByte(data);
        break;
      case 'Kanji' :
        newData = qrKanji(data);
        break;
      default :
        throw 'mode:' + mode;
      }

      _dataList.push(newData);
      _dataCache = null;
    };

    _this.isDark = function(row, col) {
      if (row < 0 || _moduleCount <= row || col < 0 || _moduleCount <= col) {
        throw row + ',' + col;
      }
      return _modules[row][col];
    };

    _this.getModuleCount = function() {
      return _moduleCount;
    };

    _this.make = function() {
      if (_typeNumber < 1) {
        var typeNumber = 1;

        for (; typeNumber < 40; typeNumber++) {
          var rsBlocks = QRRSBlock.getRSBlocks(typeNumber, _errorCorrectionLevel);
          var buffer = qrBitBuffer();

          for (var i = 0; i < _dataList.length; i++) {
            var data = _dataList[i];
            buffer.put(data.getMode(), 4);
            buffer.put(data.getLength(), QRUtil.getLengthInBits(data.getMode(), typeNumber) );
            data.write(buffer);
          }

          var totalDataCount = 0;
          for (var i = 0; i < rsBlocks.length; i++) {
            totalDataCount += rsBlocks[i].dataCount;
          }

          if (buffer.getLengthInBits() <= totalDataCount * 8) {
            break;
          }
        }

        _typeNumber = typeNumber;
      }

      makeImpl(false, getBestMaskPattern() );
    };

    _this.createTableTag = function(cellSize, margin) {

      cellSize = cellSize || 2;
      margin = (typeof margin == 'undefined')? cellSize * 4 : margin;

      var qrHtml = '';

      qrHtml += '<table style="';
      qrHtml += ' border-width: 0px; border-style: none;';
      qrHtml += ' border-collapse: collapse;';
      qrHtml += ' padding: 0px; margin: ' + margin + 'px;';
      qrHtml += '">';
      qrHtml += '<tbody>';

      for (var r = 0; r < _this.getModuleCount(); r += 1) {

        qrHtml += '<tr>';

        for (var c = 0; c < _this.getModuleCount(); c += 1) {
          qrHtml += '<td style="';
          qrHtml += ' border-width: 0px; border-style: none;';
          qrHtml += ' border-collapse: collapse;';
          qrHtml += ' padding: 0px; margin: 0px;';
          qrHtml += ' width: ' + cellSize + 'px;';
          qrHtml += ' height: ' + cellSize + 'px;';
          qrHtml += ' background-color: ';
          qrHtml += _this.isDark(r, c)? '#000000' : '#ffffff';
          qrHtml += ';';
          qrHtml += '"/>';
        }

        qrHtml += '</tr>';
      }

      qrHtml += '</tbody>';
      qrHtml += '</table>';

      return qrHtml;
    };

    _this.createSvgTag = function(cellSize, margin, alt, title) {

      var opts = {};
      if (typeof arguments[0] == 'object') {
        opts = arguments[0];
        cellSize = opts.cellSize;
        margin = opts.margin;
        alt = opts.alt;
        title = opts.title;
      }

      cellSize = cellSize || 2;
      margin = (typeof margin == 'undefined')? cellSize * 4 : margin;
      alt = (typeof alt === 'string') ? {text: alt} : alt || {};
      alt.text = alt.text || null;
      alt.id = (alt.text) ? alt.id || 'qrcode-description' : null;
      title = (typeof title === 'string') ? {text: title} : title || {};
      title.text = title.text || null;
      title.id = (title.text) ? title.id || 'qrcode-title' : null;

      var size = _this.getModuleCount() * cellSize + margin * 2;
      var c, mc, r, mr, qrSvg='', rect;

      rect = 'l' + cellSize + ',0 0,' + cellSize +
        ' -' + cellSize + ',0 0,-' + cellSize + 'z ';

      qrSvg += '<svg version="1.1" xmlns="http://www.w3.org/2000/svg"';
      qrSvg += !opts.scalable ? ' width="' + size + 'px" height="' + size + 'px"' : '';
      qrSvg += ' viewBox="0 0 ' + size + ' ' + size + '" ';
      qrSvg += ' preserveAspectRatio="xMinYMin meet"';
      qrSvg += (title.text || alt.text) ? ' role="img" aria-labelledby="' +
          escapeXml([title.id, alt.id].join(' ').trim() ) + '"' : '';
      qrSvg += '>';
      qrSvg += (title.text) ? '<title id="' + escapeXml(title.id) + '">' +
          escapeXml(title.text) + '</title>' : '';
      qrSvg += (alt.text) ? '<description id="' + escapeXml(alt.id) + '">' +
          escapeXml(alt.text) + '</description>' : '';
      qrSvg += '<rect width="100%" height="100%" fill="white" cx="0" cy="0"/>';
      qrSvg += '<path d="';

      for (r = 0; r < _this.getModuleCount(); r += 1) {
        mr = r * cellSize + margin;
        for (c = 0; c < _this.getModuleCount(); c += 1) {
          if (_this.isDark(r, c) ) {
            mc = c*cellSize+margin;
            qrSvg += 'M' + mc + ',' + mr + rect;
          }
        }
      }

      qrSvg += '" stroke="transparent" fill="black"/>';
      qrSvg += '</svg>';

      return qrSvg;
    };

    _this.createDataURL = function(cellSize, margin) {

      cellSize = cellSize || 2;
      margin = (typeof margin == 'undefined')? cellSize * 4 : margin;

      var size = _this.getModuleCount() * cellSize + margin * 2;
      var min = margin;
      var max = size - margin;

      return createDataURL(size, size, function(x, y) {
        if (min <= x && x < max && min <= y && y < max) {
          var c = Math.floor( (x - min) / cellSize);
          var r = Math.floor( (y - min) / cellSize);
          return _this.isDark(r, c)? 0 : 1;
        } else {
          return 1;
        }
      } );
    };

    _this.createImgTag = function(cellSize, margin, alt) {

      cellSize = cellSize || 2;
      margin = (typeof margin == 'undefined')? cellSize * 4 : margin;

      var size = _this.getModuleCount() * cellSize + margin * 2;

      var img = '';
      img += '<img';
      img += '\u0020src="';
      img += _this.createDataURL(cellSize, margin);
      img += '"';
      img += '\u0020width="';
      img += size;
      img += '"';
      img += '\u0020height="';
      img += size;
      img += '"';
      if (alt) {
        img += '\u0020alt="';
        img += escapeXml(alt);
        img += '"';
      }
      img += '/>';

      return img;
    };

    var escapeXml = function(s) {
      var escaped = '';
      for (var i = 0; i < s.length; i += 1) {
        var c = s.charAt(i);
        switch(c) {
        case '<': escaped += '&lt;'; break;
        case '>': escaped += '&gt;'; break;
        case '&': escaped += '&amp;'; break;
        case '"': escaped += '&quot;'; break;
        default : escaped += c; break;
        }
      }
      return escaped;
    };

    var _createHalfASCII = function(margin) {
      var cellSize = 1;
      margin = (typeof margin == 'undefined')? cellSize * 2 : margin;

      var size = _this.getModuleCount() * cellSize + margin * 2;
      var min = margin;
      var max = size - margin;

      var y, x, r1, r2, p;

      var blocks = {
        '██': '█',
        '█ ': '▀',
        ' █': '▄',
        '  ': ' '
      };

      var blocksLastLineNoMargin = {
        '██': '▀',
        '█ ': '▀',
        ' █': ' ',
        '  ': ' '
      };

      var ascii = '';
      for (y = 0; y < size; y += 2) {
        r1 = Math.floor((y - min) / cellSize);
        r2 = Math.floor((y + 1 - min) / cellSize);
        for (x = 0; x < size; x += 1) {
          p = '█';

          if (min <= x && x < max && min <= y && y < max && _this.isDark(r1, Math.floor((x - min) / cellSize))) {
            p = ' ';
          }

          if (min <= x && x < max && min <= y+1 && y+1 < max && _this.isDark(r2, Math.floor((x - min) / cellSize))) {
            p += ' ';
          }
          else {
            p += '█';
          }
          ascii += (margin < 1 && y+1 >= max) ? blocksLastLineNoMargin[p] : blocks[p];
        }

        ascii += '\n';
      }

      if (size % 2 && margin > 0) {
        return ascii.substring(0, ascii.length - size - 1) + Array(size+1).join('▀');
      }

      return ascii.substring(0, ascii.length-1);
    };

    _this.createASCII = function(cellSize, margin) {
      cellSize = cellSize || 1;

      if (cellSize < 2) {
        return _createHalfASCII(margin);
      }

      cellSize -= 1;
      margin = (typeof margin == 'undefined')? cellSize * 2 : margin;

      var size = _this.getModuleCount() * cellSize + margin * 2;
      var min = margin;
      var max = size - margin;

      var y, x, r, p;

      var white = Array(cellSize+1).join('██');
      var black = Array(cellSize+1).join('  ');

      var ascii = '';
      var line = '';
      for (y = 0; y < size; y += 1) {
        r = Math.floor( (y - min) / cellSize);
        line = '';
        for (x = 0; x < size; x += 1) {
          p = 1;

          if (min <= x && x < max && min <= y && y < max && _this.isDark(r, Math.floor((x - min) / cellSize))) {
            p = 0;
          }
          line += p ? white : black;
        }

        for (r = 0; r < cellSize; r += 1) {
          ascii += line + '\n';
        }
      }

      return ascii.substring(0, ascii.length-1);
    };

    _this.renderTo2dContext = function(context, cellSize) {
      cellSize = cellSize || 2;
      var length = _this.getModuleCount();
      for (var row = 0; row < length; row++) {
        for (var col = 0; col < length; col++) {
          context.fillStyle = _this.isDark(row, col) ? 'black' : 'white';
          context.fillRect(row * cellSize, col * cellSize, cellSize, cellSize);
        }
      }
    }

    return _this;
  };

  qrcode.stringToBytesFuncs = {
    'default' : function(s) {
      var bytes = [];
      for (var i = 0; i < s.length; i += 1) {
        var c = s.charCodeAt(i);
        bytes.push(c & 0xff);
      }
      return bytes;
    }
  };

  qrcode.stringToBytes = qrcode.stringToBytesFuncs['default'];

  /**
   * @param unicodeData base64 string of byte array.
   * [16bit Unicode],[16bit Bytes], ...
   * @param numChars
   */
  qrcode.createStringToBytes = function(unicodeData, numChars) {

    var unicodeMap = function() {

      var bin = base64DecodeInputStream(unicodeData);
      var read = function() {
        var b = bin.read();
        if (b == -1) throw 'eof';
        return b;
      };

      var count = 0;
      var unicodeMap = {};
      while (true) {
        var b0 = bin.read();
        if (b0 == -1) break;
        var b1 = read();
        var b2 = read();
        var b3 = read();
        var k = String.fromCharCode( (b0 << 8) | b1);
        var v = (b2 << 8) | b3;
        unicodeMap[k] = v;
        count += 1;
      }
      if (count != numChars) {
        throw count + ' != ' + numChars;
      }

      return unicodeMap;
    }();

    var unknownChar = '?'.charCodeAt(0);

    return function(s) {
      var bytes = [];
      for (var i = 0; i < s.length; i += 1) {
        var c = s.charCodeAt(i);
        if (c < 128) {
          bytes.push(c);
        } else {
          var b = unicodeMap[s.charAt(i)];
          if (typeof b == 'number') {
            if ( (b & 0xff) == b) {
              bytes.push(b);
            } else {
              bytes.push(b >>> 8);
              bytes.push(b & 0xff);
            }
          } else {
            bytes.push(unknownChar);
          }
        }
      }
      return bytes;
    };
  };

  var QRMode = {
    MODE_NUMBER :    1 << 0,
    MODE_ALPHA_NUM : 1 << 1,
    MODE_8BIT_BYTE : 1 << 2,
    MODE_KANJI :     1 << 3
  };

  var QRErrorCorrectionLevel = {
    L : 1,
    M : 0,
    Q : 3,
    H : 2
  };

  var QRMaskPattern = {
    PATTERN000 : 0,
    PATTERN001 : 1,
    PATTERN010 : 2,
    PATTERN011 : 3,
    PATTERN100 : 4,
    PATTERN101 : 5,
    PATTERN110 : 6,
    PATTERN111 : 7
  };

  var QRUtil = function() {

    var PATTERN_POSITION_TABLE = [
      [],
      [6, 18],
      [6, 22],
      [6, 26],
      [6, 30],
      [6, 34],
      [6, 22, 38],
      [6, 24, 42],
      [6, 26, 46],
      [6, 28, 50],
      [6, 30, 54],
      [6, 32, 58],
      [6, 34, 62],
      [6, 26, 46, 66],
      [6, 26, 48, 70],
      [6, 26, 50, 74],
      [6, 30, 54, 78],
      [6, 30, 56, 82],
      [6, 30, 58, 86],
      [6, 34, 62, 90],
      [6, 28, 50, 72, 94],
      [6, 26, 50, 74, 98],
      [6, 30, 54, 78, 102],
      [6, 28, 54, 80, 106],
      [6, 32, 58, 84, 110],
      [6, 30, 58, 86, 114],
      [6, 34, 62, 90, 118],
      [6, 26, 50, 74, 98, 122],
      [6, 30, 54, 78, 102, 126],
      [6, 26, 52, 78, 104, 130],
      [6, 30, 56, 82, 108, 134],
      [6, 34, 60, 86, 112, 138],
      [6, 30, 58, 86, 114, 142],
      [6, 34, 62, 90, 118, 146],
      [6, 30, 54, 78, 102, 126, 150],
      [6, 24, 50, 76, 102, 128, 154],
      [6, 28, 54, 80, 106, 132, 158],
      [6, 32, 58, 84, 110, 136, 162],
      [6, 26, 54, 82, 110, 138, 166],
      [6, 30, 58, 86, 114, 142, 170]
    ];
    var G15 = (1 << 10) | (1 << 8) | (1 << 5) | (1 << 4) | (1 << 2) | (1 << 1) | (1 << 0);
    var G18 = (1 << 12) | (1 << 11) | (1 << 10) | (1 << 9) | (1 << 8) | (1 << 5) | (1 << 2) | (1 << 0);
    var G15_MASK = (1 << 14) | (1 << 12) | (1 << 10) | (1 << 4) | (1 << 1);

    var _this = {};

    var getBCHDigit = function(data) {
      var digit = 0;
      while (data != 0) {
        digit += 1;
        data >>>= 1;
      }
      return digit;
    };

    _this.getBCHTypeInfo = function(data) {
      var d = data << 10;
      while (getBCHDigit(d) - getBCHDigit(G15) >= 0) {
        d ^= (G15 << (getBCHDigit(d) - getBCHDigit(G15) ) );
      }
      return ( (data << 10) | d) ^ G15_MASK;
    };

    _this.getBCHTypeNumber = function(data) {
      var d = data << 12;
      while (getBCHDigit(d) - getBCHDigit(G18) >= 0) {
        d ^= (G18 << (getBCHDigit(d) - getBCHDigit(G18) ) );
      }
      return (data << 12) | d;
    };

    _this.getPatternPosition = function(typeNumber) {
      return PATTERN_POSITION_TABLE[typeNumber - 1];
    };

    _this.getMaskFunction = function(maskPattern) {

      switch (maskPattern) {

      case QRMaskPattern.PATTERN000 :
        return function(i, j) { return (i + j) % 2 == 0; };
      case QRMaskPattern.PATTERN001 :
        return function(i, j) { return i % 2 == 0; };
      case QRMaskPattern.PATTERN010 :
        return function(i, j) { return j % 3 == 0; };
      case QRMaskPattern.PATTERN011 :
        return function(i, j) { return (i + j) % 3 == 0; };
      case QRMaskPattern.PATTERN100 :
        return function(i, j) { return (Math.floor(i / 2) + Math.floor(j / 3) ) % 2 == 0; };
      case QRMaskPattern.PATTERN101 :
        return function(i, j) { return (i * j) % 2 + (i * j) % 3 == 0; };
      case QRMaskPattern.PATTERN110 :
        return function(i, j) { return ( (i * j) % 2 + (i * j) % 3) % 2 == 0; };
      case QRMaskPattern.PATTERN111 :
        return function(i, j) { return ( (i * j) % 3 + (i + j) % 2) % 2 == 0; };

      default :
        throw 'bad maskPattern:' + maskPattern;
      }
    };

    _this.getErrorCorrectPolynomial = function(errorCorrectLength) {
      var a = qrPolynomial([1], 0);
      for (var i = 0; i < errorCorrectLength; i += 1) {
        a = a.multiply(qrPolynomial([1, QRMath.gexp(i)], 0) );
      }
      return a;
    };

    _this.getLengthInBits = function(mode, type) {

      if (1 <= type && type < 10) {

        switch(mode) {
        case QRMode.MODE_NUMBER    : return 10;
        case QRMode.MODE_ALPHA_NUM : return 9;
        case QRMode.MODE_8BIT_BYTE : return 8;
        case QRMode.MODE_KANJI     : return 8;
        default :
          throw 'mode:' + mode;
        }

      } else if (type < 27) {

        switch(mode) {
        case QRMode.MODE_NUMBER    : return 12;
        case QRMode.MODE_ALPHA_NUM : return 11;
        case QRMode.MODE_8BIT_BYTE : return 16;
        case QRMode.MODE_KANJI     : return 10;
        default :
          throw 'mode:' + mode;
        }

      } else if (type < 41) {

        switch(mode) {
        case QRMode.MODE_NUMBER    : return 14;
        case QRMode.MODE_ALPHA_NUM : return 13;
        case QRMode.MODE_8BIT_BYTE : return 16;
        case QRMode.MODE_KANJI     : return 12;
        default :
          throw 'mode:' + mode;
        }

      } else {
        throw 'type:' + type;
      }
    };

    _this.getLostPoint = function(qrcode) {

      var moduleCount = qrcode.getModuleCount();

      var lostPoint = 0;

      for (var row = 0; row < moduleCount; row += 1) {
        for (var col = 0; col < moduleCount; col += 1) {

          var sameCount = 0;
          var dark = qrcode.isDark(row, col);

          for (var r = -1; r <= 1; r += 1) {

            if (row + r < 0 || moduleCount <= row + r) {
              continue;
            }

            for (var c = -1; c <= 1; c += 1) {

              if (col + c < 0 || moduleCount <= col + c) {
                continue;
              }

              if (r == 0 && c == 0) {
                continue;
              }

              if (dark == qrcode.isDark(row + r, col + c) ) {
                sameCount += 1;
              }
            }
          }

          if (sameCount > 5) {
            lostPoint += (3 + sameCount - 5);
          }
        }
      };

      for (var row = 0; row < moduleCount - 1; row += 1) {
        for (var col = 0; col < moduleCount - 1; col += 1) {
          var count = 0;
          if (qrcode.isDark(row, col) ) count += 1;
          if (qrcode.isDark(row + 1, col) ) count += 1;
          if (qrcode.isDark(row, col + 1) ) count += 1;
          if (qrcode.isDark(row + 1, col + 1) ) count += 1;
          if (count == 0 || count == 4) {
            lostPoint += 3;
          }
        }
      }

      for (var row = 0; row < moduleCount; row += 1) {
        for (var col = 0; col < moduleCount - 6; col += 1) {
          if (qrcode.isDark(row, col)
              && !qrcode.isDark(row, col + 1)
              &&  qrcode.isDark(row, col + 2)
              &&  qrcode.isDark(row, col + 3)
              &&  qrcode.isDark(row, col + 4)
              && !qrcode.isDark(row, col + 5)
              &&  qrcode.isDark(row, col + 6) ) {
            lostPoint += 40;
          }
        }
      }

      for (var col = 0; col < moduleCount; col += 1) {
        for (var row = 0; row < moduleCount - 6; row += 1) {
          if (qrcode.isDark(row, col)
              && !qrcode.isDark(row + 1, col)
              &&  qrcode.isDark(row + 2, col)
              &&  qrcode.isDark(row + 3, col)
              &&  qrcode.isDark(row + 4, col)
              && !qrcode.isDark(row + 5, col)
              &&  qrcode.isDark(row + 6, col) ) {
            lostPoint += 40;
          }
        }
      }

      var darkCount = 0;

      for (var col = 0; col < moduleCount; col += 1) {
        for (var row = 0; row < moduleCount; row += 1) {
          if (qrcode.isDark(row, col) ) {
            darkCount += 1;
          }
        }
      }

      var ratio = Math.abs(100 * darkCount / moduleCount / moduleCount - 50) / 5;
      lostPoint += ratio * 10;

      return lostPoint;
    };

    return _this;
  }();

  var QRMath = function() {

    var EXP_TABLE = new Array(256);
    var LOG_TABLE = new Array(256);
    for (var i = 0; i < 8; i += 1) {
      EXP_TABLE[i] = 1 << i;
    }
    for (var i = 8; i < 256; i += 1) {
      EXP_TABLE[i] = EXP_TABLE[i - 4]
        ^ EXP_TABLE[i - 5]
        ^ EXP_TABLE[i - 6]
        ^ EXP_TABLE[i - 8];
    }
    for (var i = 0; i < 255; i += 1) {
      LOG_TABLE[EXP_TABLE[i] ] = i;
    }

    var _this = {};

    _this.glog = function(n) {

      if (n < 1) {
        throw 'glog(' + n + ')';
      }

      return LOG_TABLE[n];
    };

    _this.gexp = function(n) {

      while (n < 0) {
        n += 255;
      }

      while (n >= 256) {
        n -= 255;
      }

      return EXP_TABLE[n];
    };

    return _this;
  }();

  function qrPolynomial(num, shift) {

    if (typeof num.length == 'undefined') {
      throw num.length + '/' + shift;
    }

    var _num = function() {
      var offset = 0;
      while (offset < num.length && num[offset] == 0) {
        offset += 1;
      }
      var _num = new Array(num.length - offset + shift);
      for (var i = 0; i < num.length - offset; i += 1) {
        _num[i] = num[i + offset];
      }
      return _num;
    }();

    var _this = {};

    _this.getAt = function(index) {
      return _num[index];
    };

    _this.getLength = function() {
      return _num.length;
    };

    _this.multiply = function(e) {

      var num = new Array(_this.getLength() + e.getLength() - 1);

      for (var i = 0; i < _this.getLength(); i += 1) {
        for (var j = 0; j < e.getLength(); j += 1) {
          num[i + j] ^= QRMath.gexp(QRMath.glog(_this.getAt(i) ) + QRMath.glog(e.getAt(j) ) );
        }
      }

      return qrPolynomial(num, 0);
    };

    _this.mod = function(e) {

      if (_this.getLength() - e.getLength() < 0) {
        return _this;
      }

      var ratio = QRMath.glog(_this.getAt(0) ) - QRMath.glog(e.getAt(0) );

      var num = new Array(_this.getLength() );
      for (var i = 0; i < _this.getLength(); i += 1) {
        num[i] = _this.getAt(i);
      }

      for (var i = 0; i < e.getLength(); i += 1) {
        num[i] ^= QRMath.gexp(QRMath.glog(e.getAt(i) ) + ratio);
      }
      return qrPolynomial(num, 0).mod(e);
    };

    return _this;
  };

  var QRRSBlock = function() {

    var RS_BLOCK_TABLE = [
      [1, 26, 19],
      [1, 26, 16],
      [1, 26, 13],
      [1, 26, 9],
      [1, 44, 34],
      [1, 44, 28],
      [1, 44, 22],
      [1, 44, 16],
      [1, 70, 55],
      [1, 70, 44],
      [2, 35, 17],
      [2, 35, 13],
      [1, 100, 80],
      [2, 50, 32],
      [2, 50, 24],
      [4, 25, 9],
      [1, 134, 108],
      [2, 67, 43],
      [2, 33, 15, 2, 34, 16],
      [2, 33, 11, 2, 34, 12],
      [2, 86, 68],
      [4, 43, 27],
      [4, 43, 19],
      [4, 43, 15],
      [2, 98, 78],
      [4, 49, 31],
      [2, 32, 14, 4, 33, 15],
      [4, 39, 13, 1, 40, 14],
      [2, 121, 97],
      [2, 60, 38, 2, 61, 39],
      [4, 40, 18, 2, 41, 19],
      [4, 40, 14, 2, 41, 15],
      [2, 146, 116],
      [3, 58, 36, 2, 59, 37],
      [4, 36, 16, 4, 37, 17],
      [4, 36, 12, 4, 37, 13],
      [2, 86, 68, 2, 87, 69],
      [4, 69, 43, 1, 70, 44],
      [6, 43, 19, 2, 44, 20],
      [6, 43, 15, 2, 44, 16],
      [4, 101, 81],
      [1, 80, 50, 4, 81, 51],
      [4, 50, 22, 4, 51, 23],
      [3, 36, 12, 8, 37, 13],
      [2, 116, 92, 2, 117, 93],
      [6, 58, 36, 2, 59, 37],
      [4, 46, 20, 6, 47, 21],
      [7, 42, 14, 4, 43, 15],
      [4, 133, 107],
      [8, 59, 37, 1, 60, 38],
      [8, 44, 20, 4, 45, 21],
      [12, 33, 11, 4, 34, 12],
      [3, 145, 115, 1, 146, 116],
      [4, 64, 40, 5, 65, 41],
      [11, 36, 16, 5, 37, 17],
      [11, 36, 12, 5, 37, 13],
      [5, 109, 87, 1, 110, 88],
      [5, 65, 41, 5, 66, 42],
      [5, 54, 24, 7, 55, 25],
      [11, 36, 12, 7, 37, 13],
      [5, 122, 98, 1, 123, 99],
      [7, 73, 45, 3, 74, 46],
      [15, 43, 19, 2, 44, 20],
      [3, 45, 15, 13, 46, 16],
      [1, 135, 107, 5, 136, 108],
      [10, 74, 46, 1, 75, 47],
      [1, 50, 22, 15, 51, 23],
      [2, 42, 14, 17, 43, 15],
      [5, 150, 120, 1, 151, 121],
      [9, 69, 43, 4, 70, 44],
      [17, 50, 22, 1, 51, 23],
      [2, 42, 14, 19, 43, 15],
      [3, 141, 113, 4, 142, 114],
      [3, 70, 44, 11, 71, 45],
      [17, 47, 21, 4, 48, 22],
      [9, 39, 13, 16, 40, 14],
      [3, 135, 107, 5, 136, 108],
      [3, 67, 41, 13, 68, 42],
      [15, 54, 24, 5, 55, 25],
      [15, 43, 15, 10, 44, 16],
      [4, 144, 116, 4, 145, 117],
      [17, 68, 42],
      [17, 50, 22, 6, 51, 23],
      [19, 46, 16, 6, 47, 17],
      [2, 139, 111, 7, 140, 112],
      [17, 74, 46],
      [7, 54, 24, 16, 55, 25],
      [34, 37, 13],
      [4, 151, 121, 5, 152, 122],
      [4, 75, 47, 14, 76, 48],
      [11, 54, 24, 14, 55, 25],
      [16, 45, 15, 14, 46, 16],
      [6, 147, 117, 4, 148, 118],
      [6, 73, 45, 14, 74, 46],
      [11, 54, 24, 16, 55, 25],
      [30, 46, 16, 2, 47, 17],
      [8, 132, 106, 4, 133, 107],
      [8, 75, 47, 13, 76, 48],
      [7, 54, 24, 22, 55, 25],
      [22, 45, 15, 13, 46, 16],
      [10, 142, 114, 2, 143, 115],
      [19, 74, 46, 4, 75, 47],
      [28, 50, 22, 6, 51, 23],
      [33, 46, 16, 4, 47, 17],
      [8, 152, 122, 4, 153, 123],
      [22, 73, 45, 3, 74, 46],
      [8, 53, 23, 26, 54, 24],
      [12, 45, 15, 28, 46, 16],
      [3, 147, 117, 10, 148, 118],
      [3, 73, 45, 23, 74, 46],
      [4, 54, 24, 31, 55, 25],
      [11, 45, 15, 31, 46, 16],
      [7, 146, 116, 7, 147, 117],
      [21, 73, 45, 7, 74, 46],
      [1, 53, 23, 37, 54, 24],
      [19, 45, 15, 26, 46, 16],
      [5, 145, 115, 10, 146, 116],
      [19, 75, 47, 10, 76, 48],
      [15, 54, 24, 25, 55, 25],
      [23, 45, 15, 25, 46, 16],
      [13, 145, 115, 3, 146, 116],
      [2, 74, 46, 29, 75, 47],
      [42, 54, 24, 1, 55, 25],
      [23, 45, 15, 28, 46, 16],
      [17, 145, 115],
      [10, 74, 46, 23, 75, 47],
      [10, 54, 24, 35, 55, 25],
      [19, 45, 15, 35, 46, 16],
      [17, 145, 115, 1, 146, 116],
      [14, 74, 46, 21, 75, 47],
      [29, 54, 24, 19, 55, 25],
      [11, 45, 15, 46, 46, 16],
      [13, 145, 115, 6, 146, 116],
      [14, 74, 46, 23, 75, 47],
      [44, 54, 24, 7, 55, 25],
      [59, 46, 16, 1, 47, 17],
      [12, 151, 121, 7, 152, 122],
      [12, 75, 47, 26, 76, 48],
      [39, 54, 24, 14, 55, 25],
      [22, 45, 15, 41, 46, 16],
      [6, 151, 121, 14, 152, 122],
      [6, 75, 47, 34, 76, 48],
      [46, 54, 24, 10, 55, 25],
      [2, 45, 15, 64, 46, 16],
      [17, 152, 122, 4, 153, 123],
      [29, 74, 46, 14, 75, 47],
      [49, 54, 24, 10, 55, 25],
      [24, 45, 15, 46, 46, 16],
      [4, 152, 122, 18, 153, 123],
      [13, 74, 46, 32, 75, 47],
      [48, 54, 24, 14, 55, 25],
      [42, 45, 15, 32, 46, 16],
      [20, 147, 117, 4, 148, 118],
      [40, 75, 47, 7, 76, 48],
      [43, 54, 24, 22, 55, 25],
      [10, 45, 15, 67, 46, 16],
      [19, 148, 118, 6, 149, 119],
      [18, 75, 47, 31, 76, 48],
      [34, 54, 24, 34, 55, 25],
      [20, 45, 15, 61, 46, 16]
    ];

    var qrRSBlock = function(totalCount, dataCount) {
      var _this = {};
      _this.totalCount = totalCount;
      _this.dataCount = dataCount;
      return _this;
    };

    var _this = {};

    var getRsBlockTable = function(typeNumber, errorCorrectionLevel) {

      switch(errorCorrectionLevel) {
      case QRErrorCorrectionLevel.L :
        return RS_BLOCK_TABLE[(typeNumber - 1) * 4 + 0];
      case QRErrorCorrectionLevel.M :
        return RS_BLOCK_TABLE[(typeNumber - 1) * 4 + 1];
      case QRErrorCorrectionLevel.Q :
        return RS_BLOCK_TABLE[(typeNumber - 1) * 4 + 2];
      case QRErrorCorrectionLevel.H :
        return RS_BLOCK_TABLE[(typeNumber - 1) * 4 + 3];
      default :
        return undefined;
      }
    };

    _this.getRSBlocks = function(typeNumber, errorCorrectionLevel) {

      var rsBlock = getRsBlockTable(typeNumber, errorCorrectionLevel);

      if (typeof rsBlock == 'undefined') {
        throw 'bad rs block @ typeNumber:' + typeNumber +
            '/errorCorrectionLevel:' + errorCorrectionLevel;
      }

      var length = rsBlock.length / 3;

      var list = [];

      for (var i = 0; i < length; i += 1) {

        var count = rsBlock[i * 3 + 0];
        var totalCount = rsBlock[i * 3 + 1];
        var dataCount = rsBlock[i * 3 + 2];

        for (var j = 0; j < count; j += 1) {
          list.push(qrRSBlock(totalCount, dataCount) );
        }
      }

      return list;
    };

    return _this;
  }();

  var qrBitBuffer = function() {

    var _buffer = [];
    var _length = 0;

    var _this = {};

    _this.getBuffer = function() {
      return _buffer;
    };

    _this.getAt = function(index) {
      var bufIndex = Math.floor(index / 8);
      return ( (_buffer[bufIndex] >>> (7 - index % 8) ) & 1) == 1;
    };

    _this.put = function(num, length) {
      for (var i = 0; i < length; i += 1) {
        _this.putBit( ( (num >>> (length - i - 1) ) & 1) == 1);
      }
    };

    _this.getLengthInBits = function() {
      return _length;
    };

    _this.putBit = function(bit) {

      var bufIndex = Math.floor(_length / 8);
      if (_buffer.length <= bufIndex) {
        _buffer.push(0);
      }

      if (bit) {
        _buffer[bufIndex] |= (0x80 >>> (_length % 8) );
      }

      _length += 1;
    };

    return _this;
  };

  var qrNumber = function(data) {

    var _mode = QRMode.MODE_NUMBER;
    var _data = data;

    var _this = {};

    _this.getMode = function() {
      return _mode;
    };

    _this.getLength = function(buffer) {
      return _data.length;
    };

    _this.write = function(buffer) {

      var data = _data;

      var i = 0;

      while (i + 2 < data.length) {
        buffer.put(strToNum(data.substring(i, i + 3) ), 10);
        i += 3;
      }

      if (i < data.length) {
        if (data.length - i == 1) {
          buffer.put(strToNum(data.substring(i, i + 1) ), 4);
        } else if (data.length - i == 2) {
          buffer.put(strToNum(data.substring(i, i + 2) ), 7);
        }
      }
    };

    var strToNum = function(s) {
      var num = 0;
      for (var i = 0; i < s.length; i += 1) {
        num = num * 10 + chatToNum(s.charAt(i) );
      }
      return num;
    };

    var chatToNum = function(c) {
      if ('0' <= c && c <= '9') {
        return c.charCodeAt(0) - '0'.charCodeAt(0);
      }
      throw 'illegal char :' + c;
    };

    return _this;
  };

  var qrAlphaNum = function(data) {

    var _mode = QRMode.MODE_ALPHA_NUM;
    var _data = data;

    var _this = {};

    _this.getMode = function() {
      return _mode;
    };

    _this.getLength = function(buffer) {
      return _data.length;
    };

    _this.write = function(buffer) {

      var s = _data;

      var i = 0;

      while (i + 1 < s.length) {
        buffer.put(
          getCode(s.charAt(i) ) * 45 +
          getCode(s.charAt(i + 1) ), 11);
        i += 2;
      }

      if (i < s.length) {
        buffer.put(getCode(s.charAt(i) ), 6);
      }
    };

    var getCode = function(c) {

      if ('0' <= c && c <= '9') {
        return c.charCodeAt(0) - '0'.charCodeAt(0);
      } else if ('A' <= c && c <= 'Z') {
        return c.charCodeAt(0) - 'A'.charCodeAt(0) + 10;
      } else {
        switch (c) {
        case ' ' : return 36;
        case '$' : return 37;
        case '%' : return 38;
        case '*' : return 39;
        case '+' : return 40;
        case '-' : return 41;
        case '.' : return 42;
        case '/' : return 43;
        case ':' : return 44;
        default :
          throw 'illegal char :' + c;
        }
      }
    };

    return _this;
  };

  var qr8BitByte = function(data) {

    var _mode = QRMode.MODE_8BIT_BYTE;
    var _data = data;
    var _bytes = qrcode.stringToBytes(data);

    var _this = {};

    _this.getMode = function() {
      return _mode;
    };

    _this.getLength = function(buffer) {
      return _bytes.length;
    };

    _this.write = function(buffer) {
      for (var i = 0; i < _bytes.length; i += 1) {
        buffer.put(_bytes[i], 8);
      }
    };

    return _this;
  };

  var qrKanji = function(data) {

    var _mode = QRMode.MODE_KANJI;
    var _data = data;

    var stringToBytes = qrcode.stringToBytesFuncs['SJIS'];
    if (!stringToBytes) {
      throw 'sjis not supported.';
    }
    !function(c, code) {
      var test = stringToBytes(c);
      if (test.length != 2 || ( (test[0] << 8) | test[1]) != code) {
        throw 'sjis not supported.';
      }
    }('\u53cb', 0x9746);

    var _bytes = stringToBytes(data);

    var _this = {};

    _this.getMode = function() {
      return _mode;
    };

    _this.getLength = function(buffer) {
      return ~~(_bytes.length / 2);
    };

    _this.write = function(buffer) {

      var data = _bytes;

      var i = 0;

      while (i + 1 < data.length) {

        var c = ( (0xff & data[i]) << 8) | (0xff & data[i + 1]);

        if (0x8140 <= c && c <= 0x9FFC) {
          c -= 0x8140;
        } else if (0xE040 <= c && c <= 0xEBBF) {
          c -= 0xC140;
        } else {
          throw 'illegal char at ' + (i + 1) + '/' + c;
        }

        c = ( (c >>> 8) & 0xff) * 0xC0 + (c & 0xff);

        buffer.put(c, 13);

        i += 2;
      }

      if (i < data.length) {
        throw 'illegal char at ' + (i + 1);
      }
    };

    return _this;
  };

  var byteArrayOutputStream = function() {

    var _bytes = [];

    var _this = {};

    _this.writeByte = function(b) {
      _bytes.push(b & 0xff);
    };

    _this.writeShort = function(i) {
      _this.writeByte(i);
      _this.writeByte(i >>> 8);
    };

    _this.writeBytes = function(b, off, len) {
      off = off || 0;
      len = len || b.length;
      for (var i = 0; i < len; i += 1) {
        _this.writeByte(b[i + off]);
      }
    };

    _this.writeString = function(s) {
      for (var i = 0; i < s.length; i += 1) {
        _this.writeByte(s.charCodeAt(i) );
      }
    };

    _this.toByteArray = function() {
      return _bytes;
    };

    _this.toString = function() {
      var s = '';
      s += '[';
      for (var i = 0; i < _bytes.length; i += 1) {
        if (i > 0) {
          s += ',';
        }
        s += _bytes[i];
      }
      s += ']';
      return s;
    };

    return _this;
  };

  var base64EncodeOutputStream = function() {

    var _buffer = 0;
    var _buflen = 0;
    var _length = 0;
    var _base64 = '';

    var _this = {};

    var writeEncoded = function(b) {
      _base64 += String.fromCharCode(encode(b & 0x3f) );
    };

    var encode = function(n) {
      if (n < 0) {
      } else if (n < 26) {
        return 0x41 + n;
      } else if (n < 52) {
        return 0x61 + (n - 26);
      } else if (n < 62) {
        return 0x30 + (n - 52);
      } else if (n == 62) {
        return 0x2b;
      } else if (n == 63) {
        return 0x2f;
      }
      throw 'n:' + n;
    };

    _this.writeByte = function(n) {

      _buffer = (_buffer << 8) | (n & 0xff);
      _buflen += 8;
      _length += 1;

      while (_buflen >= 6) {
        writeEncoded(_buffer >>> (_buflen - 6) );
        _buflen -= 6;
      }
    };

    _this.flush = function() {

      if (_buflen > 0) {
        writeEncoded(_buffer << (6 - _buflen) );
        _buffer = 0;
        _buflen = 0;
      }

      if (_length % 3 != 0) {
        var padlen = 3 - _length % 3;
        for (var i = 0; i < padlen; i += 1) {
          _base64 += '=';
        }
      }
    };

    _this.toString = function() {
      return _base64;
    };

    return _this;
  };

  var base64DecodeInputStream = function(str) {

    var _str = str;
    var _pos = 0;
    var _buffer = 0;
    var _buflen = 0;

    var _this = {};

    _this.read = function() {

      while (_buflen < 8) {

        if (_pos >= _str.length) {
          if (_buflen == 0) {
            return -1;
          }
          throw 'unexpected end of file./' + _buflen;
        }

        var c = _str.charAt(_pos);
        _pos += 1;

        if (c == '=') {
          _buflen = 0;
          return -1;
        } else if (c.match(/^\s$/) ) {
          continue;
        }

        _buffer = (_buffer << 6) | decode(c.charCodeAt(0) );
        _buflen += 6;
      }

      var n = (_buffer >>> (_buflen - 8) ) & 0xff;
      _buflen -= 8;
      return n;
    };

    var decode = function(c) {
      if (0x41 <= c && c <= 0x5a) {
        return c - 0x41;
      } else if (0x61 <= c && c <= 0x7a) {
        return c - 0x61 + 26;
      } else if (0x30 <= c && c <= 0x39) {
        return c - 0x30 + 52;
      } else if (c == 0x2b) {
        return 62;
      } else if (c == 0x2f) {
        return 63;
      } else {
        throw 'c:' + c;
      }
    };

    return _this;
  };

  var gifImage = function(width, height) {

    var _width = width;
    var _height = height;
    var _data = new Array(width * height);

    var _this = {};

    _this.setPixel = function(x, y, pixel) {
      _data[y * _width + x] = pixel;
    };

    _this.write = function(out) {

      out.writeString('GIF87a');

      out.writeShort(_width);
      out.writeShort(_height);

      out.writeByte(0x80); // 2bit
      out.writeByte(0);
      out.writeByte(0);
      out.writeByte(0x00);
      out.writeByte(0x00);
      out.writeByte(0x00);
      out.writeByte(0xff);
      out.writeByte(0xff);
      out.writeByte(0xff);

      out.writeString(',');
      out.writeShort(0);
      out.writeShort(0);
      out.writeShort(_width);
      out.writeShort(_height);
      out.writeByte(0);

      var lzwMinCodeSize = 2;
      var raster = getLZWRaster(lzwMinCodeSize);

      out.writeByte(lzwMinCodeSize);

      var offset = 0;

      while (raster.length - offset > 255) {
        out.writeByte(255);
        out.writeBytes(raster, offset, 255);
        offset += 255;
      }

      out.writeByte(raster.length - offset);
      out.writeBytes(raster, offset, raster.length - offset);
      out.writeByte(0x00);
      out.writeString(';');
    };

    var bitOutputStream = function(out) {

      var _out = out;
      var _bitLength = 0;
      var _bitBuffer = 0;

      var _this = {};

      _this.write = function(data, length) {

        if ( (data >>> length) != 0) {
          throw 'length over';
        }

        while (_bitLength + length >= 8) {
          _out.writeByte(0xff & ( (data << _bitLength) | _bitBuffer) );
          length -= (8 - _bitLength);
          data >>>= (8 - _bitLength);
          _bitBuffer = 0;
          _bitLength = 0;
        }

        _bitBuffer = (data << _bitLength) | _bitBuffer;
        _bitLength = _bitLength + length;
      };

      _this.flush = function() {
        if (_bitLength > 0) {
          _out.writeByte(_bitBuffer);
        }
      };

      return _this;
    };

    var getLZWRaster = function(lzwMinCodeSize) {

      var clearCode = 1 << lzwMinCodeSize;
      var endCode = (1 << lzwMinCodeSize) + 1;
      var bitLength = lzwMinCodeSize + 1;
      var table = lzwTable();

      for (var i = 0; i < clearCode; i += 1) {
        table.add(String.fromCharCode(i) );
      }
      table.add(String.fromCharCode(clearCode) );
      table.add(String.fromCharCode(endCode) );

      var byteOut = byteArrayOutputStream();
      var bitOut = bitOutputStream(byteOut);
      bitOut.write(clearCode, bitLength);

      var dataIndex = 0;

      var s = String.fromCharCode(_data[dataIndex]);
      dataIndex += 1;

      while (dataIndex < _data.length) {

        var c = String.fromCharCode(_data[dataIndex]);
        dataIndex += 1;

        if (table.contains(s + c) ) {

          s = s + c;

        } else {

          bitOut.write(table.indexOf(s), bitLength);

          if (table.size() < 0xfff) {

            if (table.size() == (1 << bitLength) ) {
              bitLength += 1;
            }

            table.add(s + c);
          }

          s = c;
        }
      }

      bitOut.write(table.indexOf(s), bitLength);
      bitOut.write(endCode, bitLength);

      bitOut.flush();

      return byteOut.toByteArray();
    };

    var lzwTable = function() {

      var _map = {};
      var _size = 0;

      var _this = {};

      _this.add = function(key) {
        if (_this.contains(key) ) {
          throw 'dup key:' + key;
        }
        _map[key] = _size;
        _size += 1;
      };

      _this.size = function() {
        return _size;
      };

      _this.indexOf = function(key) {
        return _map[key];
      };

      _this.contains = function(key) {
        return typeof _map[key] != 'undefined';
      };

      return _this;
    };

    return _this;
  };

  var createDataURL = function(width, height, getPixel) {
    var gif = gifImage(width, height);
    for (var y = 0; y < height; y += 1) {
      for (var x = 0; x < width; x += 1) {
        gif.setPixel(x, y, getPixel(x, y) );
      }
    }

    var b = byteArrayOutputStream();
    gif.write(b);

    var base64 = base64EncodeOutputStream();
    var bytes = b.toByteArray();
    for (var i = 0; i < bytes.length; i += 1) {
      base64.writeByte(bytes[i]);
    }
    base64.flush();

    return 'data:image/gif;base64,' + base64;
  };

  return qrcode;
}();
!function() {

  qrcode.stringToBytesFuncs['UTF-8'] = function(s) {
    function toUTF8Array(str) {
      var utf8 = [];
      for (var i=0; i < str.length; i++) {
        var charcode = str.charCodeAt(i);
        if (charcode < 0x80) utf8.push(charcode);
        else if (charcode < 0x800) {
          utf8.push(0xc0 | (charcode >> 6),
              0x80 | (charcode & 0x3f));
        }
        else if (charcode < 0xd800 || charcode >= 0xe000) {
          utf8.push(0xe0 | (charcode >> 12),
              0x80 | ((charcode>>6) & 0x3f),
              0x80 | (charcode & 0x3f));
        }
        else {
          i++;
          charcode = 0x10000 + (((charcode & 0x3ff)<<10)
            | (str.charCodeAt(i) & 0x3ff));
          utf8.push(0xf0 | (charcode >>18),
              0x80 | ((charcode>>12) & 0x3f),
              0x80 | ((charcode>>6) & 0x3f),
              0x80 | (charcode & 0x3f));
        }
      }
      return utf8;
    }
    return toUTF8Array(s);
  };

}();

(function (factory) {
  if (typeof define === 'function' && define.amd) {
      define([], factory);
  } else if (typeof exports === 'object') {
      module.exports = factory();
  }
}(function () {
    return qrcode;
}));
