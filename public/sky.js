// Fireworks engine, the shared World Sky page and the full-screen midnight show.
import { t } from './i18n.js';
import { $, html, put, S, now, api, flag, needMe, share, oops, ad, strip } from './core.js';
import { layout } from './dots.js';
export const KINDS = ['burst', 'ring', 'willow', 'heart', 'star', 'palm'];
const HUES = ['#ffd93b', '#ff6b3d', '#ffa9cb', '#7ff0d8', '#ecfff8', '#ff4f64', '#9fd0ff'], TAU = Math.PI * 2, rnd = (a, b) => a + Math.random() * (b - a);
let ac, noise; export const audio = { on: true };
const ctx = () => { try { ac ??= new AudioContext(); if (ac.state === 'suspended') ac.resume(); return ac.state === 'closed' ? null : ac; } catch { return null; } };
export function boom(vol = .5, pan = 0) {
  if (!audio.on || !navigator.userActivation?.hasBeenActive) return; const a = ctx(); if (!a) return;
  if (!noise) { noise = a.createBuffer(1, a.sampleRate * 1.5, a.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  const s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain(), p = a.createStereoPanner(), T = a.currentTime; s.buffer = noise; s.playbackRate.value = rnd(.6, 1); f.type = 'lowpass'; f.frequency.setValueAtTime(rnd(900, 1800), T); f.frequency.exponentialRampToValueAtTime(70, T + .9); g.gain.setValueAtTime(vol * .5, T); g.gain.exponentialRampToValueAtTime(.0001, T + 1.2); p.pan.value = pan; s.connect(f).connect(g).connect(p).connect(a.destination); s.start(T, Math.random() * .2, 1.25);
}
export function chime(freq = 523, len = 1.6, vol = .16) { if (!audio.on || !navigator.userActivation?.hasBeenActive) return; const a = ctx(); if (!a) return; for (const [m, v] of [[1, 1], [2.01, .5], [2.98, .28], [4.2, .12]]) { const o = a.createOscillator(), g = a.createGain(), T = a.currentTime; o.frequency.value = freq * m; g.gain.setValueAtTime(vol * v, T); g.gain.exponentialRampToValueAtTime(.0001, T + len / m ** .4); o.connect(g).connect(a.destination); o.start(); o.stop(T + len); } }

export class Fireworks {
  constructor(cv, { skyline = false, quiet = false } = {}) { this.quiet = quiet; this.cv = cv; this.g = cv.getContext('2d'); this.shells = []; this.b = []; this.flash = 0; this.sky = skyline; this.count = 0; this.ro = new ResizeObserver(() => this.size()); this.ro.observe(cv); this.size(); this.last = performance.now(); this.loop = this.loop.bind(this); this.raf = requestAnimationFrame(this.loop); }
  size() { const d = this.d = Math.min(2, devicePixelRatio || 1); this.W = this.cv.clientWidth || innerWidth; this.H = this.cv.clientHeight || innerHeight; this.cv.width = this.W * d; this.cv.height = this.H * d; if (this.sky) this.town(); }
  // x and y are fractions of the canvas; y is where the shell bursts.
  launch(x, y, kind = 'burst', hue, label) { if (this.shells.length > 40) return; this.shells.push({ x: x * this.W, x0: (x + rnd(-.04, .04)) * this.W, y1: y * this.H, y0: this.H * (this.sky ? .93 : 1), t: 0, ms: rnd(.7, .95), kind, hue: hue ?? HUES[Math.floor(Math.random() * HUES.length)], label }); }
  explode(x, y, kind, hue, label, k = 1) {
    if (this.count > 5200) return; const ps = [], sc = Math.min(this.W, this.H * 1.2) * .34 * k, add = (vx, vy, life = 1, h) => ps.push({ x, y, px: x, py: y, vx: vx * sc, vy: vy * sc, life: life * rnd(.85, 1.15), h });
    if (kind === 'ring') for (let i = 0; i < 64; i++) { const a = i / 64 * TAU; add(Math.cos(a) * 1.5, Math.sin(a) * 1.5 * .55 + Math.cos(a) * .3, 1); if (i % 2) { const r = rnd(.1, .5), q = rnd(0, TAU); add(Math.cos(q) * r, Math.sin(q) * r, .8, '#ecfff8'); } }
    else if (kind === 'heart') for (let i = 0; i < 90; i++) { const a = i / 90 * TAU; add(16 * Math.sin(a) ** 3 / 11, -(13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) / 11, 1.25); }
    else if (kind === 'star') for (let i = 0; i < 100; i++) { const s = i / 10, n = Math.floor(s), f = s - n, p = q => { const r = q % 2 ? .62 : 1.6, a = q * Math.PI / 5 - Math.PI / 2; return [Math.cos(a) * r, Math.sin(a) * r]; }, A = p(n), B = p(n + 1); add(A[0] + (B[0] - A[0]) * f, A[1] + (B[1] - A[1]) * f, 1.2); }
    else if (kind === 'palm') for (let i = 0; i < 11; i++) { const a = i / 11 * TAU + .2; for (let j = 0; j < 9; j++) { const r = 1.1 + j * .07; add(Math.cos(a) * r, Math.sin(a) * r - .25, 1.3); } }
    else { const n = kind === 'willow' ? 110 : 130; for (let i = 0; i < n; i++) { const u = rnd(-1, 1), a = rnd(0, TAU), r = Math.sqrt(1 - u * u) * (kind === 'willow' ? 1.25 : 1.75) * (i % 4 ? 1 : .55); add(Math.cos(a) * r, Math.sin(a) * r, kind === 'willow' ? 2 : 1.05, i % 4 ? null : '#ecfff8'); } }
    this.b.push({ ps, hue: kind === 'willow' ? '#ffcf6b' : hue, t: 0, drag: kind === 'willow' ? 1.5 : 2.1, grav: kind === 'willow' ? .34 : .2, label, x, y }); this.flash = Math.min(1, this.flash + .5 * k); this.fx = x; this.fy = y; this.fh = hue; if (!this.quiet) boom(.5 * k, x / this.W * 2 - 1);
  }
  // Sparks fly from one point into the digits, hold, then rain down.
  write(text, cy = .4) { const q = layout(text), s = Math.min(this.W * .86 / (text.length * 6 / 7), this.H * .42), x = this.W / 2, y = this.H * cy, ps = []; for (const [a, b] of q) for (let i = 0; i < 3; i++) ps.push({ x, y, px: x, py: y, tx: x + a * s + rnd(-1.5, 1.5), ty: y + b * s + rnd(-1.5, 1.5), vx: rnd(-14, 14), vy: rnd(-20, 10), life: rnd(7.2, 8.6), h: i ? null : '#ecfff8' }); this.b.push({ ps, hue: '#ffd93b', t: 0, text: true, dot: s / 7 * .17 }); this.flash = 1; this.fx = x; this.fy = y; this.fh = '#ffd93b'; boom(1); }
  town() {
    const c = this.tc = document.createElement('canvas'); c.width = this.cv.width; c.height = this.cv.height; const g = c.getContext('2d'); g.scale(this.d, this.d); const { W, H } = this, u = Math.min(H * .24, 190), base = H; let r = 7; const q = () => (r = r * 16807 % 2147483647) / 2147483647; g.fillStyle = '#020c10';
    const win = (x, y, w, h) => { for (let a = x + 4; a < x + w - 4; a += 7) for (let b = y + 6; b < H - 4; b += 9) if (q() < .3) { g.fillStyle = q() < .5 ? '#ffcf6b' : '#c98a3c'; g.globalAlpha = .35 + q() * .5; g.fillRect(a, b, 2.4, 3.4); } g.globalAlpha = 1; g.fillStyle = '#020c10'; };
    const poly = p => { g.beginPath(); p.forEach(([a, b], i) => g[i ? 'lineTo' : 'moveTo'](a, b)); g.fill(); };
    const marks = [x => { poly([[x - u * .24, base], [x - u * .07, base - u * .5], [x - u * .015, base - u * 1.05], [x + u * .015, base - u * 1.05], [x + u * .07, base - u * .5], [x + u * .24, base]]); }, // tower
      x => { for (const k of [-.42, .42]) poly([[x + u * k - 3.5, base], [x + u * k - 3.5, base - u * .8], [x + u * k, base - u * .98], [x + u * k + 3.5, base - u * .8], [x + u * k + 3.5, base]]); g.beginPath(); g.arc(x, base - u * .36, u * .24, Math.PI, 0); g.fill(); g.fillRect(x - u * .33, base - u * .37, u * .66, u * .4); g.fillRect(x - 1.2, base - u * .7, 2.4, u * .14); }, // dome and minarets
      x => { for (let i = 0; i < 5; i++) { const y = base - u * (.16 + i * .17), w = u * (.32 - i * .045); poly([[x - w, y], [x - w * .7, y - u * .08], [x + w * .7, y - u * .08], [x + w, y]]); g.fillRect(x - w * .58, y - 1, w * 1.16, u * .2); } g.fillRect(x - 1.2, base - u * 1.08, 2.4, u * .2); }, // pagoda
      x => poly([[x - u * .55, base], [x, base - u * .56], [x + u * .55, base]]), // pyramid
      x => { poly([[x - u * .1, base], [x - u * .08, base - u * .9], [x, base - u * 1.06], [x + u * .08, base - u * .9], [x + u * .1, base]]); }]; // obelisk clock
    for (let x = -10; x < W;) { const w = 22 + q() * 34, h = u * (.18 + q() * .42); g.fillRect(x, base - h, w, h); win(x, base - h, w, h); x += w + (q() < .3 ? 5 : 0); }
    const n = Math.max(3, Math.min(9, Math.round(W / 190))); for (let i = 0; i < n; i++) marks[i % marks.length]((i + .5) / n * W + (q() - .5) * 40);
  }
  loop(ts) {
    const { g, W, H } = this, dt = Math.min(.04, (ts - this.last) / 1000); this.last = ts; this.raf = requestAnimationFrame(this.loop); if (document.hidden) return;
    g.setTransform(this.d, 0, 0, this.d, 0, 0); g.clearRect(0, 0, W, H); this.flash *= Math.exp(-dt * 3.2);
    if (this.flash > .02) { const r = g.createRadialGradient(this.fx, this.fy, 0, this.fx, this.fy, Math.max(W, H) * .6); r.addColorStop(0, this.fh); r.addColorStop(1, 'transparent'); g.globalAlpha = this.flash * .22; g.fillStyle = r; g.fillRect(0, 0, W, H); }
    g.globalCompositeOperation = 'lighter'; g.lineCap = 'round';
    for (let i = this.shells.length - 1; i >= 0; i--) { const s = this.shells[i]; s.t += dt / s.ms; const e = k => 1 - (1 - Math.min(1, k)) ** 2, P = k => [s.x0 + (s.x - s.x0) * k, s.y0 + (s.y1 - s.y0) * e(k)]; g.strokeStyle = '#ffdf9a'; for (let j = 0; j < 6; j++) { const a = P(Math.max(0, s.t - j * .03)), b = P(Math.max(0, s.t - (j + 1) * .03)); g.globalAlpha = .8 * (1 - j / 6); g.lineWidth = 2.6 - j * .3; g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.stroke(); } if (s.t >= 1) { this.shells.splice(i, 1); this.explode(s.x, s.y1, s.kind, s.hue, s.label); } }
    this.count = 0;
    for (let i = this.b.length - 1; i >= 0; i--) {
      const b = this.b[i]; b.t += dt; let live = 0; const groups = new Map();
      for (const p of b.ps) {
        const k = b.t / p.life / (b.text ? 1 : 1.5); if (k >= 1) continue; live++; const ox = p.x, oy = p.y;
        if (b.text && b.t < p.life - 1.8) { const e = Math.min(1, dt * 5.5); p.x += (p.tx - p.x) * e; p.y += (p.ty - p.y) * e; } else { const f = Math.exp(-(b.text ? .4 : b.drag) * dt); p.vx *= f; p.vy = p.vy * f + (b.text ? 60 : H * b.grav) * dt; p.x += p.vx * dt; p.y += p.vy * dt; }
        p.px += (ox - p.px) * Math.min(1, dt * 14); p.py += (oy - p.py) * Math.min(1, dt * 14);
        let al = b.text ? Math.min(1, (p.life - b.t) / 1.4) : (1 - k) ** .8; if (!b.text && k > .5 && Math.random() < .4) al *= .25; const key = (p.h ?? b.hue) + Math.ceil(al * 6); if (!groups.has(key)) groups.set(key, [p.h ?? b.hue, Math.ceil(al * 6) / 6, []]); groups.get(key)[2].push(p);
      }
      if (!live) { this.b.splice(i, 1); continue; } this.count += live;
      for (const [h, al, ps] of groups.values()) { g.beginPath(); for (const p of ps) { g.moveTo(p.px, p.py); g.lineTo(p.x + .01, p.y); } g.strokeStyle = h; g.globalAlpha = al * .2; g.lineWidth = b.text ? b.dot * 5.6 : 6; g.stroke(); g.globalAlpha = al; g.lineWidth = b.text ? b.dot * 3.1 : 2; g.stroke(); }
      if (b.label && b.t < 2) { g.globalCompositeOperation = 'source-over'; g.globalAlpha = Math.min(1, 2 - b.t); g.font = '26px sans-serif'; g.textAlign = 'center'; g.fillText(b.label, b.x, b.y + 9); g.globalCompositeOperation = 'lighter'; }
    }
    g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; if (this.tc) g.drawImage(this.tc, 0, 0, W, H);
  }
  off() { cancelAnimationFrame(this.raf); this.ro.disconnect(); }
}
// Short celebration above any page.
export function celebrate(n = 5, text) {
  if (matchMedia('(prefers-reduced-motion:reduce)').matches) return; $('.party')?.remove(); const c = document.createElement('canvas'); c.className = 'party'; document.body.append(c); const f = new Fireworks(c);
  if (text) f.write(text, .35); for (let i = 0; i < n; i++) setTimeout(() => c.isConnected && f.explode(rnd(.15, .85) * f.W, rnd(.15, .5) * f.H, KINDS[i % KINDS.length], HUES[i % HUES.length], null, .75), i * 260); setTimeout(() => { f.off(); c.remove(); }, (text ? 8800 : 3200) + n * 260);
}

export async function skyView(localMidnight) {
  const d = await api('sky'); let kind = 'burst', fw, timers = [], shown = null, end = null; const Y = String(S.world.year);
  const counts = new Map(d.top.map(r => [r.cc, r.n])), rank = () => put($('[data-rank]'), strip(counts, t('skyFirst'))), up = (cc, n) => { if (n > (counts.get(cc) ?? 0)) counts.set(cc, n); };
  const glyph = { burst: 'M12 2v5M12 17v5M2 12h5M17 12h5M5 5l3.5 3.5M15.5 15.5L19 19M19 5l-3.5 3.5M8.5 15.5L5 19', ring: 'M12 4a8 8 0 1 0 .1 0M12 11.9v.2', willow: 'M12 4v16M12 4C7 5 5 10 4 18M12 4c5 1 7 6 8 14M12 4C9 7 8.500 12 8 20M12 4c3 3 3.500 8 4 16', heart: 'M12 20C5 15 3 11 3 8a4.500 4.500 0 0 1 9-1 4.500 4.500 0 0 1 9 1c0 3-2 7-9 12z', star: 'M12 3l2.700 5.900 6.300.700-4.700 4.300 1.300 6.300L12 17l-5.600 3.200 1.300-6.300L3 9.600l6.300-.700z', palm: 'M12 11C9 6 5 6 3 9M12 11c3-5 7-5 9-2M12 11c-4-1-7 2-7 6M12 11c4-1 7 2 7 6M12 11v10' };
  const finale = () => { const T = (ms, f) => timers.push(setTimeout(f, ms)); $('[data-big]').textContent = ''; fw.write(Y, .36); [523, 659, 784, 1046].forEach((f, i) => T(i * 170, () => chime(f, 2.4))); for (let i = 0; i < 46; i++) T(700 + i * 210 + rnd(0, 120), () => fw.launch(rnd(.06, .94), rnd(.12, .55), KINDS[Math.floor(Math.random() * KINDS.length)])); T(8600, () => { const h = $('[data-hint]'); if (h) h.textContent = t('skyHint'); }); };
  const local = localMidnight();
  return {
    ch: ['sky'],
    resync: async () => { for (const r of (await api('sky')).top) up(r.cc, r.n); rank(); },
    on: e => { if (e.ch !== 'sky') return; if (e.type === 'n') { for (const cc in e.n) up(cc, e.n[cc]); return rank(); } if (e.type !== 'fw') return; up(e.cc, e.n); rank(); if (e.uid !== S.me?.id) fw?.launch(e.x, e.y, e.k, undefined, flag(e.cc)); },
    html: html`<div class="skybox"><canvas></canvas><div class="skyhead"><h1>${t('g_sky')}</h1><p data-hint>${t('skyHint')}</p></div><ol class="crank" data-rank></ol><div class="big" data-big role="timer" aria-live="assertive"></div>
      <div class="skybar"><div class="kinds" role="group" aria-label="${t('skyKind')}">${KINDS.map(k => html`<button data-act="kind" data-k="${k}" aria-pressed="${k === kind}" aria-label="${t('k_' + k)}" title="${t('k_' + k)}"><svg viewBox="0 0 24 24"><path d="${glyph[k]}"/></svg></button>`)}</div><button class="sun" data-act="reh">${t('skyReh')}</button><button class="alt" data-act="snd" aria-pressed="${audio.on}">${t(audio.on ? 'sndOn' : 'sndOff')}</button><button class="alt" data-act="shr">${t('invite')}</button></div></div>${ad('game')}`,
    act: {
      kind: b => { kind = b.dataset.k; document.querySelectorAll('[data-act=kind]').forEach(x => x.setAttribute('aria-pressed', x === b)); }, reh: () => { if (end) return; end = now() + 10400; shown = null; $('[data-hint]').textContent = t('skyRehOn'); },
      snd: b => { audio.on = !audio.on; b.setAttribute('aria-pressed', audio.on); b.textContent = t(audio.on ? 'sndOn' : 'sndOff'); }, shr: () => share(t('sSky'), '/sky'),
    },
    mount: root => {
      const cv = $('canvas', root); fw = new Fireworks(cv, { skyline: true }); rank(); if (!end && local - now() > 0 && local - now() < 60000) end = local;
      let asked = false;
      const fire = async (x, y) => { y = Math.max(.06, Math.min(.68, y)); fw.launch(x, y, kind, undefined, S.me ? flag(S.me.cc) : null); if (!S.me) { if (asked) return; asked = true; timers.push(setTimeout(async () => { if (cv.isConnected) await needMe(); }, 2600)); return; } try { await api('sky', { x, y, k: kind }); } catch (e) { if (e.code !== 'slow') oops(e); } };
      cv.onpointerdown = e => { const b = cv.getBoundingClientRect(); fire((e.clientX - b.left) / b.width, (e.clientY - b.top) / b.height); };
      const key = e => { if (e.key === ' ' && !e.target.closest('button,input,a,select,dialog')) { e.preventDefault(); fire(rnd(.1, .9), rnd(.15, .5)); } }; addEventListener('keydown', key);
      for (let i = 0; i < 4; i++) timers.push(setTimeout(() => fw.launch(rnd(.2, .8), rnd(.18, .45), KINDS[i]), 300 + i * 420));
      const tick = setInterval(() => { if (!end) { if (local - now() > 0 && local - now() < 60000) end = local; return; } const s = Math.ceil((end - now()) / 1000), el = $('[data-big]', root); if (s <= 0) { end = null; return finale(); } if (s !== shown) { shown = s; el.textContent = s; el.classList.remove('hit'); void el.offsetWidth; el.classList.add('hit'); if (s <= 10) chime(s <= 3 ? 392 : 294, 1.3, .2); } }, 80);
      return () => { fw.off(); timers.forEach(clearTimeout); clearInterval(tick); removeEventListener('keydown', key); };
    },
  };
}
