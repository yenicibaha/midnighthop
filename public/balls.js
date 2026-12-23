// Country balls: a flag wrapped on a ball, with eyes that follow the direction of travel.
// Türkiye's flag is never wrapped or rolled: it flies upright from a pole on top of a plain red ball.
import { flag } from './core.js';
export const TEAM = ['#ff6b3d', '#59d8ff', '#ff8fc0', '#ffd93b'];
const cache = new Map();
export const MAST = new Set(['TR']), RED = '#e30a17';
// Turkish flag by its official proportions, drawn here so it looks the same on every device.
export const trFlag = (() => { let c; return () => { if (c) return c; c = document.createElement('canvas'); const G = 256, g = c.getContext('2d'); c.width = G * 1.5; c.height = G; const disc = (x, r, f) => { g.fillStyle = f; g.beginPath(); g.arc(x * G, G / 2, r * G, 0, 7); g.fill(); }; g.fillStyle = RED; g.fillRect(0, 0, c.width, G); disc(.5, .25, '#fff'); disc(.5625, .2, RED); g.fillStyle = '#fff'; g.beginPath(); for (let i = 0; i < 10; i++) { const a = Math.PI + i * Math.PI / 5, r = G * .125 * (i % 2 ? .382 : 1); g.lineTo(G * .8208 + Math.cos(a) * r, G / 2 + Math.sin(a) * r); } g.fill(); return c; }; })();
function mast(g, r, t) {
  const h = r * 1.15, w = h * 1.5, y = -r * 2.95, n = 10, f = trFlag(); g.lineCap = 'round'; g.strokeStyle = '#04181c'; g.lineWidth = r * .16; g.beginPath(); g.moveTo(0, -r * .96); g.lineTo(0, y); g.stroke(); g.strokeStyle = '#eef6f6'; g.lineWidth = r * .09; g.stroke();
  for (let i = 0; i < n; i++) { const k = i / n, dy = Math.sin(t * 5 - k * 5) * h * .07 * k; g.drawImage(f, f.width * k, 0, f.width / n, f.height, w * k, y + r * .06 + dy, w / n + .6, h); } g.fillStyle = '#ffd93b'; g.beginPath(); g.arc(0, y, r * .1, 0, 7); g.fill();
}
export const emojiFlags = (() => { const c = document.createElement('canvas').getContext('2d', { willReadFrequently: true }); c.canvas.width = c.canvas.height = 40; c.font = '28px sans-serif'; c.textBaseline = 'middle'; c.fillText('🇯🇵', 2, 20); const d = c.getImageData(0, 0, 40, 40).data; for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 200 && d[i] > 150 && d[i + 1] < 80) return true; return false; })();
function sprite(cc, team) {
  const k = cc + team; if (cache.has(k)) return cache.get(k); const S = 144, c = document.createElement('canvas'), g = c.getContext('2d'); c.width = c.height = S; g.translate(S / 2, S / 2); g.save(); g.beginPath(); g.arc(0, 0, 62, 0, 7); g.clip(); g.fillStyle = TEAM[team]; g.fillRect(-80, -80, 160, 160);
  g.textAlign = 'center'; g.textBaseline = 'middle'; if (MAST.has(cc)) { g.fillStyle = RED; g.fillRect(-80, -80, 160, 160); } else if (emojiFlags) { g.font = '188px sans-serif'; g.fillText(flag(cc), 0, 12); } else { g.fillStyle = '#04181c'; g.font = '800 58px sans-serif'; g.fillText(cc, 0, 30); }
  let r = g.createRadialGradient(-22, -30, 6, 0, 0, 68); r.addColorStop(0, 'rgba(255,255,255,.5)'); r.addColorStop(.35, 'rgba(255,255,255,0)'); r.addColorStop(.72, 'rgba(0,20,30,.06)'); r.addColorStop(1, 'rgba(0,20,30,.55)'); g.fillStyle = r; g.fillRect(-80, -80, 160, 160); g.restore();
  g.lineWidth = 7; g.strokeStyle = TEAM[team]; g.beginPath(); g.arc(0, 0, 65, 0, 7); g.stroke(); cache.set(k, c); return c;
}
export function drawBall(g, cc, team, x, y, r, { face = 0, tilt = 0, stun, squash = 0, t = 0, seed = 0 } = {}) {
  g.save(); g.translate(x, y); g.scale(1 + squash, 1 - squash); if (MAST.has(cc)) mast(g, r, t + seed); g.save(); g.rotate(tilt); g.drawImage(sprite(cc, team), -r * 1.1, -r * 1.1, r * 2.2, r * 2.2); g.restore();
  const lx = Math.cos(face) * r * .2, ly = Math.sin(face) * r * .16, blink = (t + seed * 1.7) % 3.4 < .12;
  for (const s of [-1, 1]) { const ex = lx + s * r * .33, ey = -r * .12 + ly; if (stun) { g.strokeStyle = '#04181c'; g.lineWidth = r * .13; g.lineCap = 'round'; g.beginPath(); for (const q of [-1, 1]) { g.moveTo(ex - r * .15, ey - q * r * .15); g.lineTo(ex + r * .15, ey + q * r * .15); } g.stroke(); continue; } g.fillStyle = '#fff'; g.strokeStyle = 'rgba(4,24,28,.85)'; g.lineWidth = r * .06; g.beginPath(); g.ellipse(ex, ey, r * .23, blink ? r * .04 : r * .29, 0, 0, 7); g.fill(); g.stroke(); if (!blink) { g.fillStyle = '#04181c'; g.beginPath(); g.arc(ex + Math.cos(face) * r * .1, ey + Math.sin(face) * r * .12, r * .115, 0, 7); g.fill(); } }
  g.restore();
}
export function drawChain(g, a, b, link, s = 1) {
  const d = Math.hypot(b[0] - a[0], b[1] - a[1]), sag = Math.max(0, link - d) * .42, n = 11; g.lineWidth = 3.4 * s;
  for (let i = 0; i <= n; i++) { const k = i / n, x = a[0] + (b[0] - a[0]) * k, y = a[1] + (b[1] - a[1]) * k + Math.sin(k * Math.PI) * sag, an = Math.atan2(b[1] - a[1] + Math.cos(k * Math.PI) * sag * 3, b[0] - a[0]); g.save(); g.translate(x, y); g.rotate(an); g.strokeStyle = i % 2 ? '#c9d6d8' : '#8fa6aa'; g.beginPath(); g.ellipse(0, 0, 8.5 * s, (i % 2 ? 5 : 2) * s, 0, 0, 7); g.stroke(); g.restore(); }
}
// Looping scene for the home and arena headers.
export function attract(cv, ccs) {
  const g = cv.getContext('2d'); let raf, seen = true; const still = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const io = new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen && !raf) raf = requestAnimationFrame(draw); }); io.observe(cv);
  function draw(ts) {
    raf = 0; const t = still ? 1.3 : ts / 1000, d = Math.min(2, devicePixelRatio || 1), W = cv.clientWidth, H = cv.clientHeight; if (cv.width !== Math.round(W * d) || cv.height !== Math.round(H * d)) { cv.width = Math.round(W * d); cv.height = Math.round(H * d); } g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, W, H);
    const k = Math.max(.62, Math.min(1.15, W / 760)), hill = x => H * .84 + Math.sin(x * .008) * H * .055 + Math.sin(x * .021) * 6, sc = t * 150, fl = [];
    for (let x = -(sc % 15) - 15; x < W + 15; x += 15) for (let j = 0; j < 7; j++) { g.globalAlpha = .75 - j * .1; g.fillStyle = j ? '#2f7f80' : '#7ff0d8'; g.beginPath(); g.arc(x + (j % 2) * 7.5, hill(x + sc) + 5 + j * 14, 2.6 - j * .15, 0, 7); g.fill(); } g.globalAlpha = 1;
    ccs.slice(0, W < 560 ? 1 : 2).forEach((row, z) => { const R = (z ? 30 : 38) * k, link = R * 3.6, x0 = W * (z ? .6 : .13) + Math.sin(t * .6 + z * 2) * 22, ps = row.map((cc, i) => { const x = x0 + i * R * 2.75, ph = t * 2.5 - i * .75 + z, h = Math.max(0, Math.sin(ph)); return [x, hill(x + sc) - R - h * h * R * 2.3, cc, h]; }); for (let i = 1; i < ps.length; i++) drawChain(g, ps[i - 1], ps[i], link, k); ps.forEach(([x, y, cc, h], i) => drawBall(g, cc, z ? 1 : 0, x, y, R, { face: h > .3 ? -.5 : .1, tilt: Math.sin(t * 2.5 - i) * .16, squash: h < .05 ? .035 : -.02, t, seed: i + z * 3 })); });
    if (!still && seen) raf = requestAnimationFrame(draw);
  }
  raf = requestAnimationFrame(draw); return () => { cancelAnimationFrame(raf); io.disconnect(); seen = false; };
}
