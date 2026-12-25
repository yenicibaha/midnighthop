// Light canvas previews for the party games that have no 3D match: tombala, shared sky and Draw War.
import { t as say } from './i18n.js';
import { Fireworks, KINDS } from './sky.js';
import { flag } from './core.js';
const D = '#241a12', TAU = Math.PI * 2, ease = k => 1 - (1 - Math.min(1, Math.max(0, k))) ** 3;
const board = (cv, frame) => { let raf; const g = cv.getContext('2d'), t0 = performance.now(), tick = ts => { raf = requestAnimationFrame(tick); const d = Math.min(2, devicePixelRatio || 1), W = cv.clientWidth, H = cv.clientHeight; if (!W) return; if (cv.width !== Math.round(W * d) || cv.height !== Math.round(H * d)) { cv.width = Math.round(W * d); cv.height = Math.round(H * d); } g.setTransform(d, 0, 0, d, 0, 0); frame(g, W, H, (ts - t0) / 1000); }; raf = requestAnimationFrame(tick); return () => cancelAnimationFrame(raf); };
const ROWS = [[4, 0, 23, 0, 41, 0, 67, 78, 0], [0, 12, 0, 35, 0, 56, 62, 0, 88], [9, 0, 27, 0, 49, 58, 0, 71, 0]], CALL = [23, 56, 4, 90, 67, 31, 41, 88, 78], COL = ['#59d8ff', '#ffb347', '#8fe388', '#ff8fc0', '#ffd93b'];
export const FLAT = {
  tombala: cv => board(cv, (g, W, H, T) => {
    const step = .85, loop = CALL.length * step + 2.2, u = T % loop, k = Math.floor(u / step), n = Math.min(k, CALL.length - 1), row = ROWS[0].every(x => !x || CALL.slice(0, k + 1).includes(x)) && u > (CALL.length - 1) * step + .5, R = Math.min(H * .16, W * .11);
    g.fillStyle = '#a81c29'; g.fillRect(0, 0, W, H); g.fillStyle = '#c5202e'; g.beginPath(); g.ellipse(W / 2, H * .3, W * .7, H * .4, 0, 0, TAU); g.fill(); g.textAlign = 'center'; g.textBaseline = 'middle';
    for (let i = Math.max(0, n - 4); i <= n; i++) { const e = ease((u - i * step) / .5), slot = n - i + (i === n ? 0 : ease((u - n * step) / .5) - 1), x = i === n ? W * .5 + (1 - e) * W * .6 : W * .5 - slot * R * 2.25, y = H * .19, a = i === n ? (1 - e) * 5 : 0; g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = COL[CALL[i] % 5]; g.beginPath(); g.arc(0, 0, R, 0, TAU); g.fill(); g.fillStyle = '#fffdf6'; g.beginPath(); g.arc(0, 0, R * .64, 0, TAU); g.fill(); g.fillStyle = D; g.font = `800 ${R * .74}px system-ui`; g.fillText(CALL[i], 0, R * .05); g.restore(); }
    const w = Math.min(W * .88, H * 1.12), c = w / 9.4, x0 = (W - c * 9) / 2, y0 = H * .38; g.fillStyle = '#fffdf6'; g.beginPath(); g.roundRect(x0 - c * .2, y0 - c * .2, c * 9.4, c * 3.4, c * .2); g.fill();
    ROWS.forEach((r, j) => r.forEach((v, i) => { const x = x0 + i * c, y = y0 + j * c; g.fillStyle = v ? '#f1e2c4' : '#c5202e'; g.fillRect(x + 1, y + 1, c - 2, c - 2); if (!v) return; g.fillStyle = D; g.font = `800 ${c * .48}px system-ui`; g.fillText(v, x + c / 2, y + c * .54); const at = CALL.indexOf(v); if (at >= 0 && u > at * step + .5) { const e = ease((u - at * step - .5) / .2); g.fillStyle = '#ffd93bd9'; g.beginPath(); g.arc(x + c / 2, y + c / 2, c * .42 * (1.6 - .6 * e), 0, TAU); g.fill(); g.fillStyle = D; g.fillText(v, x + c / 2, y + c * .54); } }));
    if (row) { const e = ease((u - (CALL.length - 1) * step - .5) / .3); g.save(); g.translate(W / 2, y0 + c * .5); g.rotate(-.05); g.scale(e, e); g.fillStyle = '#ffd93b'; g.beginPath(); g.roundRect(-W * .24, -c * .75, W * .48, c * 1.5, c * .4); g.fill(); g.fillStyle = D; g.font = `900 ${c}px system-ui`; g.fillText(say('pvLine'), 0, c * .06); g.restore(); }
  }),
  sky: cv => { cv.style.background = 'linear-gradient(#020b1c,#0a2140 62%,#3a2a4e 88%,#7a3f45)'; const f = new Fireworks(cv, { skyline: true, quiet: true }), CC = ['TR', 'JP', 'BR', 'DE', 'FR', 'KR', 'IT', 'MX']; let i = 0; const shot = () => { f.launch(.15 + Math.random() * .7, .16 + Math.random() * .34, KINDS[i % KINDS.length], undefined, flag(CC[i++ % CC.length])); }; shot(); shot(); const iv = setInterval(shot, 430); return () => { clearInterval(iv); f.off(); }; },
  draw: cv => { const L = lines(); return board(cv, (g, W, H, T) => {
    const total = L.reduce((a, l) => a + l.s, 0), u = T % (total + 1.6); let left = u, pen = null; const k = Math.max(W / 160, H / 100), ox = (W - 160 * k) / 2, oy = (H - 100 * k) / 2 - 14 * k; g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); g.save(); g.translate(ox, oy); g.scale(k, k); g.lineCap = g.lineJoin = 'round';
    for (const l of L) { if (left <= 0) break; const n = Math.max(1, Math.ceil(l.p.length * Math.min(1, left / l.s))); g.strokeStyle = l.c; g.lineWidth = l.w; g.beginPath(); l.p.slice(0, n).forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](...p)); g.stroke(); if (left < l.s) pen = [...l.p[n - 1], l.c]; left -= l.s; }
    if (pen) { g.translate(pen[0], pen[1]); g.rotate(.6); g.fillStyle = pen[2]; g.beginPath(); g.moveTo(0, 0); g.lineTo(-3, -7); g.lineTo(3, -7); g.fill(); g.fillStyle = '#ffb347'; g.fillRect(-3, -26, 6, 19); g.fillStyle = '#10181c'; g.fillRect(-3, -30, 6, 4); } g.restore();
  }); },
};
// The same doodle, line by line: a flag, a heart, a firework and a tangle.
function lines() {
  const curve = (n, f) => Array.from({ length: n + 1 }, (_, i) => f(i / n)), out = [], add = (c, w, s, p) => out.push({ c, w, s, p });
  add('#c5202e', 9, .8, curve(60, k => [38 + (Math.floor(k * 10) % 2 ? 1 - k * 10 % 1 : k * 10 % 1) * 34, 34 + k * 20])); add('#ffffff', 2.600, .35, curve(24, k => [51 + Math.cos(.7 + k * 4.9) * 6, 44 + Math.sin(.7 + k * 4.9) * 6])); add('#ffffff', 1.500, .25, curve(5, k => [61 + Math.cos(k * 5 * 2.5133 - 2.8) * 4, 44 + Math.sin(k * 5 * 2.5133 - 2.8) * 4])); add('#5b666b', 2.500, .25, [[34, 28], [34, 80]]);
  add('#ff8fc0', 4, .6, curve(40, k => { const a = k * TAU; return [100 + 13 * Math.sin(a) ** 3, 42 - (10.500 * Math.cos(a) - 4 * Math.cos(2 * a) - 1.600 * Math.cos(3 * a) - .8 * Math.cos(4 * a))]; }));
  for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; add(i % 2 ? '#ffb347' : '#1f5fd0', 2.600, .09, [[122 + Math.cos(a) * 4, 66 + Math.sin(a) * 4], [122 + Math.cos(a) * 12, 66 + Math.sin(a) * 12]]); }
  add('#2f9e58', 4, .7, curve(70, k => [46 + k * 56 + Math.cos(k * 26) * 5, 76 + Math.sin(k * 26) * 6])); return out;
}
