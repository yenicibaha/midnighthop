// Draw War: one shared drawing with a normal pen. Press and draw; the four seconds start on the first touch.
import { t, LOC } from './i18n.js';
import { $, html, put, S, api, needMe, share, oops, toast, strip } from './core.js';
const CW = 11000, CH = 7000, T = 1000, Z = 5, COLS = CW / T, SIZES = [6, 14, 30, 60];
export const PAL = ['#ffffff', '#10181c', '#5b666b', '#b9c3c7', '#c5202e', '#ff6b3d', '#ffb347', '#ffd93b', '#2f9e58', '#8fe388', '#1f5fd0', '#59d8ff', '#7a4fd0', '#ff8fc0', '#8a5a34', '#f3c9a5'];
const pts100 = n => new Intl.NumberFormat(LOC(), n >= 1e7 ? { notation: 'compact', maximumFractionDigits: 1 } : {}).format(Math.max(1, Math.round(n / 100)));
const HAND = 'M8 12V6.500a1.500 1.500 0 0 1 3 0V11V4.500a1.500 1.500 0 0 1 3 0V11V6a1.500 1.500 0 0 1 3 0v8c0 4-2 6.500-5.500 6.500-3 0-4.500-1.500-6-4L3.800 13.500c-.8-1.500 1-2.800 2.200-1.500z', RUB = 'M4 15l9-9a2 2 0 0 1 3 0l4 4a2 2 0 0 1 0 3l-7 7H8zM9 10l7 7M8 20h12';

export async function drawView() {
  let d = await api('draw'), col = 4, w = 14, hand = false, dead = false, busy = false, wait = [], end = 0, next = 0, asking = false; const counts = new Map();
  const clock = () => performance.now(), sync = m => { next = clock() + m.wait; if (m.left <= 0) end = 0; };
  // `buf` is the whole paper at a fifth of its size; sharp tiles are loaded only for the part on screen.
  const buf = document.createElement('canvas'), tiles = new Map(); buf.width = CW / Z; buf.height = CH / Z; const bg = buf.getContext('2d'); bg.fillStyle = PAL[0]; bg.fillRect(0, 0, buf.width, buf.height);
  let hist = [];
  const stroke = (g, c, s, p) => { g.lineCap = g.lineJoin = 'round'; g.strokeStyle = PAL[c]; g.lineWidth = s; g.beginPath(); g.moveTo(p[0], p[1]); if (p.length === 2) g.lineTo(p[0] + .01, p[1]); for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.stroke(); };
  const onTile = (i, x, [c, s, p]) => { const X = i % COLS * T, Y = Math.floor(i / COLS) * T; let a = 1e9, b = 1e9, e = -1, f = -1; for (let k = 0; k < p.length; k += 2) { a = Math.min(a, p[k]); e = Math.max(e, p[k]); b = Math.min(b, p[k + 1]); f = Math.max(f, p[k + 1]); } if (e + s < X || a - s > X + T || f + s < Y || b - s > Y + T) return; x.g.setTransform(1, 0, 0, 1, -X, -Y); stroke(x.g, c, s, p); };
  const ink = q => { bg.setTransform(1 / Z, 0, 0, 1 / Z, 0, 0); stroke(bg, q[0], Math.max(Z, q[1]), q[2]); for (const [i, x] of tiles) if (x.ok) onTile(i, x, q); };
  const note = (v, s) => { const T0 = clock(); hist = hist.filter(h => T0 - h.t < 30000 && h.v !== v); hist.push({ v, s, t: T0 }); };
  async function sharp(i) {
    const x = { ok: false, used: 0 }; tiles.set(i, x);
    try { const r = await fetch('/api/draw/tile/' + i); if (!r.ok) throw 0; const b = await r.blob(), im = b.size ? await createImageBitmap(b) : null; if (dead || tiles.get(i) !== x) return; x.cv = document.createElement('canvas'); x.cv.width = x.cv.height = T; x.g = x.cv.getContext('2d'); x.g.fillStyle = PAL[0]; x.g.fillRect(0, 0, T, T); if (im) x.g.drawImage(im, 0, 0); const v = +r.headers.get('x-v'); x.ok = true; for (const h of hist) if (h.v > v) h.s.forEach(q => onTile(i, x, q)); paint(); } catch { setTimeout(() => { if (tiles.get(i) === x) tiles.delete(i); paint(); }, 2000); }
  }
  let paint = () => {}; const rank = () => put($('[data-rank]'), strip(counts, t('drFirst'), pts100));
  const live = e => { if (e.v <= d.v) return; if (e.type === 'reload' || e.v !== d.v + 1) return load(); d.v = e.v; note(e.v, e.s); e.s.forEach(ink); for (const cc in e.n) counts.set(cc, e.n[cc]); rank(); paint(); };
  // The picture, then the strokes made since it was taken, then whatever arrived meanwhile.
  async function load(first) {
    if (busy) return; busy = true; wait = [];
    try { const s = first ?? await api('draw'), im = new Image(); im.src = '/api/draw/image?v=' + s.pv; await im.decode(); if (dead) return; bg.setTransform(1, 0, 0, 1, 0, 0); bg.drawImage(im, 0, 0); tiles.clear(); hist = []; for (const [v, q] of s.log) { note(v, q); q.forEach(ink); } d = s; counts.clear(); for (const r of s.top) counts.set(r.cc, r.n); if (s.me) { sync(s.me); if (s.me.left > 0 && !end) end = clock() + s.me.left; } rank(); paint(); } catch (e) { if (!dead) console.warn('canvas:', e); } finally { busy = false; }
    const q = wait; wait = []; q.forEach(e => (busy ? wait.push(e) : live(e)));
  }
  const press = (sel, b) => document.querySelectorAll(sel).forEach(x => x.setAttribute('aria-pressed', x === b)), tool = () => { hand = false; $('[data-act=hand]').setAttribute('aria-pressed', false); };
  return {
    ch: ['draw'], resync: () => load(), on: e => { if (e.ch === 'draw') busy ? wait.push(e) : live(e); },
    html: html`<div class="skybox drbox"><canvas aria-label="${t('g_draw')}"></canvas><ol class="crank" data-rank></ol><div class="skyhead"><h1>${t('g_draw')}</h1><p>${t(matchMedia('(pointer:coarse)').matches ? 'drHintT' : 'drHint')}</p></div>
      <canvas class="drmap" width="330" height="210" aria-label="${t('drMap')}" title="${t('drMap')}"></canvas><div class="drzoom"><button class="alt" data-act="zin" aria-label="${t('drIn')}">+</button><button class="alt" data-act="zout" aria-label="${t('drOut')}">−</button><button class="alt" data-act="shr" aria-label="${t('invite')}">↗</button></div>
      <div class="drbar"><div class="pal" role="group" aria-label="${t('drCol')}">${PAL.slice(1).map((c, i) => html`<button data-act="col" data-c="${i + 1}" style="background:${c}" aria-pressed="${i + 1 === col}" aria-label="${t('drCol')} ${i + 1}"></button>`)}</div>
      <div class="pens" role="group" aria-label="${t('drSize')}">${SIZES.map(s => html`<button data-act="size" data-w="${s}" aria-pressed="${s === w}" aria-label="${t('drSize')} ${s}"><i style="width:${4 + s * .36}px;height:${4 + s * .36}px"></i></button>`)}<button data-act="col" data-c="0" aria-pressed="false" aria-label="${t('drRub')}" title="${t('drRub')}"><svg viewBox="0 0 24 24"><path d="${RUB}"/></svg></button><button data-act="hand" aria-pressed="false" aria-label="${t('drHand')}" title="${t('drHand')}"><svg viewBox="0 0 24 24"><path d="${HAND}"/></svg></button></div>
      <div class="drgo" role="status"><i></i><span></span></div></div></div>`,
    act: {
      col: b => { col = +b.dataset.c; press('[data-act=col]', b); tool(); }, size: b => { w = +b.dataset.w; press('[data-act=size]', b); tool(); paint(); }, hand: b => { hand = !hand; b.setAttribute('aria-pressed', hand); paint(); },
      shr: () => share(t('sDraw'), '/draw'), zin: () => paint.zoom?.(1.6), zout: () => paint.zoom?.(1 / 1.6),
    },
    mount: root => {
      const cv = $('canvas', root), g = cv.getContext('2d'), go = $('.drgo', root); let W, H, dpr, s = 0, ox = 0, oy = 0, raf = 0, mapped = 0, used = 0, count = 0, line = null, start = null, hover = null, q = null, chain = Promise.resolve(); const pts = new Map(), map = $('.drmap', root), mg = map.getContext('2d');
      const fit = () => Math.min(W / CW, (H - (W < 760 ? 330 : 200)) / CH), clamp = () => { s = Math.max(fit(), Math.min(5, s)); const m = 90; ox = Math.max(m - CW * s, Math.min(W - m, ox)); oy = Math.max(m - CH * s, Math.min(H - m, oy)); };
      const show = () => { raf = 0; g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H); g.imageSmoothingQuality = 'high'; g.drawImage(buf, ox, oy, CW * s, CH * s);
        const lo = (o, n, S) => Math.max(0, Math.min(n - 1, Math.floor((S - o) / s / T))), x0 = lo(ox, COLS, 0), x1 = lo(ox, COLS, W), y0 = lo(oy, CH / T, 0), y1 = lo(oy, CH / T, H), R = v => Math.round(v * dpr) / dpr, near = (x1 - x0 + 1) * (y1 - y0 + 1) <= 20;
        if (near) for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const i = y * COLS + x, q = tiles.get(i); if (!q) sharp(i); else { q.used = clock(); if (q.ok) { const X = R(ox + x * T * s), Y = R(oy + y * T * s); g.drawImage(q.cv, X, Y, R(ox + (x + 1) * T * s) - X, R(oy + (y + 1) * T * s) - Y); } } }
        if (tiles.size > 28) for (const [i] of [...tiles].filter(q => q[1].ok).sort((a, b) => a[1].used - b[1].used).slice(0, tiles.size - 28)) tiles.delete(i);
        if (clock() - mapped > 250) mini(); else later ||= setTimeout(() => { later = 0; if (!dead) mini(); }, 260); if (hover && ready() && !hand) { g.beginPath(); g.arc(...hover, Math.max(2, w * s / 2), 0, 7); g.lineWidth = 3; g.strokeStyle = '#fff'; g.stroke(); g.lineWidth = 1.2; g.strokeStyle = '#10181c'; g.stroke(); } };
      let later = 0; const mini = () => { mapped = clock(); const k = map.width / CW; mg.imageSmoothingQuality = 'high'; mg.drawImage(buf, 0, 0, map.width, map.height); mg.strokeStyle = '#ff6b3d'; mg.lineWidth = 4; const X = Math.max(2, -ox / s * k), Y = Math.max(2, -oy / s * k); mg.strokeRect(X, Y, Math.min(map.width - 2, (W - ox) / s * k) - X, Math.min(map.height - 2, (H - oy) / s * k) - Y); };
      const jump = e => { const b = map.getBoundingClientRect(); if (s < .2) s = .42; ox = W / 2 - (e.clientX - b.left) / b.width * CW * s; oy = H / 2 - (e.clientY - b.top) / b.height * CH * s; clamp(); mapped = 0; paint(); }; map.onpointerdown = e => { map.setPointerCapture(e.pointerId); jump(e); }; map.onpointermove = e => { if (e.buttons) jump(e); };
      paint = () => { raf ||= requestAnimationFrame(show); };
      const zoomAt = (x, y, k) => { const o = s; s = Math.max(fit(), Math.min(5, s * k)); ox = x - (x - ox) * s / o; oy = y - (y - oy) * s / o; clamp(); paint(); }; paint.zoom = k => zoomAt(W / 2, H / 2, k);
      const size = () => { const first = !W; W = cv.clientWidth; H = cv.clientHeight; dpr = Math.min(2, devicePixelRatio || 1); cv.width = W * dpr; cv.height = H * dpr; if (first) { s = W < 760 ? .36 : .42; ox = W / 2 - d.at[0] * s; oy = H * .42 - d.at[1] * s; } clamp(); paint(); };
      const ro = new ResizeObserver(size); ro.observe(cv); size(); rank(); if (d.me) sync(d.me); load(d);
      const ready = () => end > clock() || next <= clock();
      const flush = () => { if (!q || q.sent === q[2].length) return; const p = q[2].slice(Math.max(0, q.sent - 2)), [c, z] = q; q.sent = q[2].length; for (let i = 0; i < p.length; i += 798) { const part = p.slice(Math.max(0, i - 2), i + 798); chain = chain.then(() => api('draw', { c, w: z, p: part })).then(sync).catch(async e => { if (dead) return; end = 0; line = null; if (e.code === 'wait') toast(t('e_wait')); else oops(e); await load(); }); } };
      const point = (x, y) => { x = Math.max(0, Math.min(CW - 1, Math.round(x))); y = Math.max(0, Math.min(CH - 1, Math.round(y))); const p = q[2], n = p.length; if (n && p[n - 2] === x && p[n - 1] === y) return; if (n) used += Math.hypot(x - p[n - 2], y - p[n - 1]) * q[1]; if (used > d.ink || ++count > 4800) { end = 0; line = null; pts.clear(); return; } p.push(x, y); ink([q[0], q[1], n ? [p[n - 2], p[n - 1], x, y] : [x, y]]); };
      // Curves run through the midpoints of the pointer samples, so quick strokes stay round.
      const move = (x, y) => { const [a, b, mx, my] = line, nx = (a + x) / 2, ny = (b + y) / 2, k = Math.max(1, Math.min(8, Math.ceil(Math.hypot(nx - mx, ny - my) / 12))); for (let i = 1; i <= k && line; i++) { const u = i / k, v = 1 - u; point(v * v * mx + 2 * u * v * a + u * u * nx, v * v * my + 2 * u * v * b + u * u * ny); } if (line) line = [x, y, nx, ny]; paint(); };
      const pos = e => { const b = cv.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; }, at = p => [(p[0] - ox) / s, (p[1] - oy) / s];
      const begin = p => { const [x, y] = at(p); if (x < 0 || y < 0 || x >= CW || y >= CH) return false; if (!S.me) { if (!asking) { asking = true; needMe().then(m => m && load()).finally(() => { asking = false; }); } pts.clear(); return false; } if (end <= clock()) { if (next > clock()) return false; end = clock() + d.turn; next = clock() + d.wait; used = count = 0; } flush(); q = [col, w, []]; q.sent = 0; line = [x, y, x, y]; point(x, y); paint(); return true; };
      const finish = () => { if (line) { point(line[0], line[1]); line = null; } flush(); };
      cv.oncontextmenu = e => e.preventDefault();
      cv.onpointerdown = e => { const p = pos(e); try { cv.setPointerCapture(e.pointerId); } catch {} pts.set(e.pointerId, p); if (pts.size > 1) { start = null; finish(); return; } if (hand || e.button || !ready()) return; if (e.pointerType === 'touch') start = p; else begin(p); };
      cv.onpointermove = e => { const p = pos(e), o = pts.get(e.pointerId); if (e.pointerType !== 'touch') { hover = p; paint(); } if (!o) return;
        if (pts.size === 2) { const z = [...pts].find(([k]) => k !== e.pointerId)[1], l0 = Math.hypot(o[0] - z[0], o[1] - z[1]), l1 = Math.hypot(p[0] - z[0], p[1] - z[1]); ox += (p[0] - o[0]) / 2; oy += (p[1] - o[1]) / 2; zoomAt((p[0] + z[0]) / 2, (p[1] + z[1]) / 2, l0 > 10 ? l1 / l0 : 1); }
        else if (start) { if (Math.hypot(p[0] - start[0], p[1] - start[1]) > 4) { const f = start; start = null; if (begin(f)) move(...at(p)); } return pts.has(e.pointerId) && pts.set(e.pointerId, p); }
        else if (line) { if (clock() >= end) return; { const all = e.getCoalescedEvents?.() ?? []; for (const c of all.length ? all : [e]) { if (!line) break; move(...at(pos(c))); } } }
        else if (hand || e.buttons & 6 || next > clock() && end <= clock()) { ox += p[0] - o[0]; oy += p[1] - o[1]; clamp(); paint(); } pts.set(e.pointerId, p); };
      const up = e => { const had = pts.delete(e.pointerId); if (had && start && e.type === 'pointerup') { const p = start; start = null; begin(p); } start = null; finish(); }; cv.onpointerup = cv.onpointercancel = up; cv.onpointerleave = () => { hover = null; paint(); };
      const wheel = e => { e.preventDefault(); zoomAt(...pos(e), Math.exp(-e.deltaY * .0022)); }; cv.addEventListener('wheel', wheel, { passive: false });
      const tick = setInterval(() => {
        flush(); const T = clock(); if (end && T >= end) { end = 0; finish(); pts.clear(); paint(); }
        const on = end > T, hold = !on && next > T; go.dataset.s = on ? 'on' : hold ? 'wait' : ''; cv.style.cursor = hand || hold ? 'grab' : 'crosshair';
        const x = on ? t('drLeft', { n: ((end - T) / 1000).toFixed(1) }) : hold ? t('drWait', { n: Math.ceil((next - T) / 1000) }) : t('drGo'); if (go.lastElementChild.textContent !== x) go.lastElementChild.textContent = x;
        go.firstElementChild.style.transform = `scaleX(${on ? (end - T) / d.turn : hold ? 1 - (next - T) / d.wait : 0})`;
      }, 100);
      return () => { finish(); dead = true; clearInterval(tick); ro.disconnect(); cancelAnimationFrame(raf); };
    },
  };
}
