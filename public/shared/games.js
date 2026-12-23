// The 15 arena mini-games. The server owns all physics; clients only send a direction and a button.
// The browser imports this file too, but only to predict its own ball between server updates (see OWN).
export const W = 1600, H = 900, R = 26, DT = 1 / 60;
const G = 2300, TAU = Math.PI * 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
export const rng = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

// --- shared physics ---
const press = p => { const n = p.tap; p.tap = 0; return n > 0 && !(p.stun > 0); };
function move(p, dt, acc = 2700, fr = 7) { const s = p.stun > 0 ? 0 : 1; p.stun -= dt; p.cd -= dt; p.vx += p.in.x * acc * s * dt; p.vy += p.in.y * acc * s * dt; const k = Math.exp(-fr * dt); p.vx *= k; p.vy *= k; if (Math.hypot(p.in.x, p.in.y) > .2) p.face = Math.atan2(p.in.y, p.in.x); p.x += p.vx * dt; p.y += p.vy * dt; }
function dash(p, v = 640, cd = 1.5) { if (!press(p) || p.cd > 0) return false; p.vx += Math.cos(p.face) * v; p.vy += Math.sin(p.face) * v; p.cd = cd; p.dashT = .3; return true; }
function walls(p, r = R, b = .4, w = W, h = H) { if (p.x < r) { p.x = r; p.vx = Math.abs(p.vx) * b; } if (p.x > w - r) { p.x = w - r; p.vx = -Math.abs(p.vx) * b; } if (p.y < r) { p.y = r; p.vy = Math.abs(p.vy) * b; } if (p.y > h - r) { p.y = h - r; p.vy = -Math.abs(p.vy) * b; } }
function bump(a, b, ra, rb, rest = .5, ma = 1, mb = 1) { const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || .01, o = ra + rb - d; if (o <= 0) return false; const nx = dx / d, ny = dy / d, s = ma + mb; a.x -= nx * o * mb / s; a.y -= ny * o * mb / s; b.x += nx * o * ma / s; b.y += ny * o * ma / s; const v = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny; if (v < 0) { const j = -(1 + rest) * v / s; a.vx -= j * nx * mb; a.vy -= j * ny * mb; b.vx += j * nx * ma; b.vy += j * ny * ma; } return true; }
// Collisions are solved one by one and the last one wins a shove, so the order flips every step.
const pairs = (ps, f) => { const n = ps.length, back = ps.flip = !ps.flip, at = i => ps[back ? n - 1 - i : i]; for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) f(at(i), at(j)); };
function block(p, [x, y, w, h], r = R) { const cx = clamp(p.x, x, x + w), cy = clamp(p.y, y, y + h); let dx = p.x - cx, dy = p.y - cy, d = Math.hypot(dx, dy); if (d >= r) return null; if (d < .001) { const o = [p.x - x, x + w - p.x, p.y - y, y + h - p.y], k = o.indexOf(Math.min(...o)); dx = [-1, 1, 0, 0][k]; dy = [0, 0, -1, 1][k]; d = 1; p.x += dx * (o[k] + r); p.y += dy * (o[k] + r); } else { dx /= d; dy /= d; p.x += dx * (r - d); p.y += dy * (r - d); } const v = p.vx * dx + p.vy * dy; if (v < 0) { p.vx -= v * dx; p.vy -= v * dy; } return [dx, dy]; }
// Teams start on different sides so nobody spawns inside a rival.
const HOME = [[180, 180], [W - 180, H - 180], [W - 180, 180], [180, H - 180]];
// Corners and grid places are drawn afresh for every match, so no team owns the good one.
const seats = m => m.seat ??= m.teams.map((_, i) => [m.r(), i]).sort((a, b) => a[0] - b[0]).map(q => q[1]);
const spots = m => m.ps.forEach(p => { const [x, y] = HOME[seats(m)[p.team]], a = p.slot * TAU / 4; Object.assign(p, { x: x + Math.cos(a) * 55, y: y + Math.sin(a) * 55, vx: 0, vy: 0, stun: 0 }); });
const foes = (m, p) => m.ps.filter(q => q.team !== p.team && !(q.out > 0));
const near = (p, l) => l.reduce((b, q) => (!b || dist(p, q) < dist(p, b) ? q : b), null);
const steer = (p, x, y, noise = 0, r = Math.random) => { const a = Math.atan2(y - p.y, x - p.x) + (r() - .5) * noise; p.in = { x: Math.cos(a), y: Math.sin(a) }; };
const BLOCKS = [[480, 250, 90, 160], [1030, 490, 90, 160], [740, 120, 120, 70], [740, 710, 120, 70], [420, 620, 160, 60], [1020, 220, 160, 60]];

// --- side-view physics ---
const JUMP = 880, RUN = 430;
export function solids(m, t) { return m.plat.map(q => (q[4] === 1 ? [q[0] + Math.sin(t * q[5] + q[6]) * q[7], q[1] + Math.sin(t * q[5] + q[6]) * q[8], q[2], q[3], 1] : q)); }
function side(m, p, dt, S, S0) {
  p.stun -= dt; p.cd -= dt; const want = p.stun > 0 ? 0 : p.in.x * RUN; p.vx += clamp(want - p.vx, -1, 1) * Math.min(Math.abs(want - p.vx), (p.ground > 0 ? 4200 : 2000) * dt); if (Math.abs(p.in.x) > .2) p.face = p.in.x > 0 ? 0 : Math.PI;
  if (p.tap) { p.want = .13; p.tap = 0; } p.want -= dt; p.ground -= dt; p.rope -= dt;
  if (p.want > 0 && p.stun <= 0) { if (p.ground > 0) { p.vy = -JUMP; p.ground = p.want = 0; } else if (p.rope > 0 && p.cd <= 0) { p.vy = Math.min(p.vy, -780); p.cd = .5; p.want = 0; } }
  p.vy = Math.min(1500, p.vy + G * dt); const oy = p.y; p.x += p.vx * dt; p.y += p.vy * dt;
  S.forEach((q, i) => {
    if (m.oneWay) { if (p.vy < 0 || oy + R > q[1] + 8 || p.y + R < q[1] || p.x < q[0] - 8 || p.x > q[0] + q[2] + 8) return; p.y = q[1] - R; p.vy = 0; p.ground = .09; if (q[4] === 2) p.vy = -1350; return; }
    const n = block(p, q); if (!n || n[1] > -.55) return; p.ground = .09; if (q[4] === 2) { p.vy = -1180; p.ground = 0; } if (q[4] === 1) { p.x += q[0] - S0[i][0]; p.y += q[1] - S0[i][1]; }
  });
}
export const LINK = 165;
function chain(m, team) {
  const l = m.ps.filter(p => p.team === team); 
  for (let it = 0; it < 5; it++) for (let i = 1; i < l.length; i++) {
    const a = l[i - 1], b = l[i], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1; if (d <= LINK) continue;
    const wa = a.ground > 0 ? .3 : 1, wb = b.ground > 0 ? .3 : 1, s = wa + wb, nx = dx / d, ny = dy / d, o = d - LINK, v = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
    a.x += nx * o * wa / s; a.y += ny * o * wa / s; b.x -= nx * o * wb / s; b.y -= ny * o * wb / s; if (v > 0) { a.vx += nx * v * wa / s; a.vy += ny * v * wa / s; b.vx -= nx * v * wb / s; b.vy -= ny * v * wb / s; }
    if (d > LINK + .2) a.rope = b.rope = .25;
  }
}
function course(m) {
  const r = m.r, P = m.plat = [[-200, 640, 900, 400]]; m.flags = [200]; m.balls = []; let x = 700, y = 640;
  const kinds = ['gap', 'steps', 'mover', 'swing', 'spring', 'pillars', 'lift', 'swing', 'wall', 'gap']; for (let i = kinds.length - 1; i; i--) { const j = Math.floor(r() * (i + 1)); [kinds[i], kinds[j]] = [kinds[j], kinds[i]]; }
  const flat = w => { P.push([x, y, w, 400]); x += w; };
  for (const k of kinds) {
    if (k === 'gap') { x += 140 + r() * 40; flat(280); x += 160 + r() * 35; flat(220); }
    if (k === 'steps') { for (let i = 0; i < 3; i++) { x += 90; y -= 80; flat(170); } x += 110; y = 640; }
    if (k === 'mover') { x += 60; P.push([x + 90, y, 190, 34, 1, 1.15, r() * 6, 90, 0]); x += 430; }
    if (k === 'lift') { x += 50; P.push([x, y - 60, 180, 34, 1, 1.2, r() * 6, 0, 85]); x += 230; }
    if (k === 'swing') { m.balls.push([x + 330, 180, 330, 1.7 + r() * .4, r() * 6]); flat(660); }
    if (k === 'spring') { P.push([x, y, 160, 400], [x + 160, y - 14, 90, 414, 2], [x + 250, y, 40, 400]); x += 290 + 60; y -= 210; flat(300); y = 640; x += 120; }
    if (k === 'pillars') { for (let i = 0; i < 4; i++) { x += 115; y = 640 - (i % 2) * 60; flat(135); } x += 110; y = 640; }
    if (k === 'wall') { P.push([x + 200, y - 74, 60, 74], [x + 420, y - 90, 60, 90]); flat(640); }
    m.flags.push(x + 90); flat(230);
  }
  m.goal = x + 60; flat(700);
}
function sideBot(m, p, S) {
  const mates = m.ps.filter(q => q.team === p.team && q !== p), human = mates.filter(q => !q.bot).sort((a, b) => b.x - a.x)[0], back = Math.min(...mates.map(q => q.x), p.x);
  let dir = 1; if (human) { const d = human.x - p.x; dir = d > 45 ? 1 : d < -80 ? -1 : 0; } else if (p.x - back > LINK - 35 && !mates.some(q => q.ground <= 0 && q.y > p.y + 25 && q.x < p.x)) dir = 0;
  p.in = { x: dir, y: 0 };
  if (p.ground <= 0) {
    if (p.vy < -1000) p.aim = S.findIndex(q => q[0] > p.x && q[1] < p.y - 60); const q = S[p.aim];
    if (q) { const x = clamp(p.x, q[0] + Math.min(48, q[2] / 2), q[0] + q[2] - Math.min(48, q[2] / 2)); p.in.x = clamp((x - p.x - p.vx * .06) / 50, -1, 1); }
    if (p.rope > 0 && mates.some(q => q.ground > 0 && q.y < p.y - 20)) { p.tap = 1; p.in.x = 1; } return;
  }
  if (!human && m.r() < .014) p.nap = m.t + .3 + m.r() * .8; if (p.nap > m.t) { p.in.x = 0; return; }
  const on = S.findLastIndex(q => p.x > q[0] - R && p.x < q[0] + q[2] + R && Math.abs(p.y + R - q[1]) < 14), nx = S.findIndex(q => dir >= 0 ? q[0] > p.x + 4 : q[0] + q[2] < p.x - 4), q = S[nx], here = S[on];
  if (q && here && dir) {
    const edge = dir > 0 ? here[0] + here[2] - p.x : p.x - here[0], gap = dir > 0 ? q[0] - p.x : p.x - q[0] - q[2], up = q[1] < here[1] - 16, inside = q[0] >= here[0] && q[0] + q[2] <= here[0] + here[2] + 2;
    if (inside || gap - edge < 6) { if (up && gap < 105) { p.tap = 1; p.aim = nx; } }
    else if (edge < 34) { if (gap < 268 && q[1] > p.y - 130) { p.tap = 1; p.aim = nx; } else p.in.x = 0; }
  }
  for (const [bx, , L, w, f] of m.balls) { if (Math.abs(bx - p.x) > 420) continue; const at = t => bx + Math.sin(Math.sin(t * w + f) * 1.05) * L, X = at(m.t + .18); if (dir > 0 && X > p.x - 20 && X - p.x < 135) p.in.x = X - p.x < 95 ? -1 : 0; }
}

// --- true 3D physics: x and y are the ground plane, h is height ---
const cell = 98, FLOORS = [0, -270, -540], CRACK = .7;
export const FORWARD = ['bridge', 'slope'];
export function boxes(m, t) { return m.box.map(q => (q[6] === 1 ? [q[0] + Math.sin(t * q[7] + q[8]) * q[9], q[1] + Math.sin(t * q[7] + q[8]) * q[10], ...q.slice(2)] : q)); }
function run3(p, dt, max = 400) { p.stun -= dt; p.cd -= dt; p.want -= dt; p.ground -= dt; p.rope -= dt; if (p.tap) { p.want = .13; p.tap = 0; } const a = (p.ground > 0 ? 3600 : 1700) * dt, k = p.stun > 0 ? 0 : max, dx = p.in.x * k - p.vx, dy = p.in.y * k - p.vy, d = Math.hypot(dx, dy) || 1, s = Math.min(d, a); p.vx += dx / d * s; p.vy += dy / d * s; if (Math.hypot(p.in.x, p.in.y) > .2) p.face = Math.atan2(p.in.y, p.in.x); if (p.want > 0 && !(p.stun > 0)) { if (p.ground > 0) { p.vh = 860; p.ground = p.want = 0; } else if (p.rope > 0 && p.cd <= 0) { p.vh = Math.max(p.vh, 800); p.cd = .5; p.want = 0; } } p.vh = Math.max(-1500, p.vh - G * dt); p.x += p.vx * dt; p.y += p.vy * dt; p.h += p.vh * dt; }
function box3(p, q, q0) {
  const x0 = q[0] - q[3] / 2, x1 = q[0] + q[3] / 2, y0 = q[1] - q[4] / 2, y1 = q[1] + q[4] / 2, cx = clamp(p.x, x0, x1), cy = clamp(p.y, y0, y1), ch = clamp(p.h, q[2] - q[5], q[2]); let dx = p.x - cx, dy = p.y - cy, dh = p.h - ch, d = Math.hypot(dx, dy, dh); if (d >= R) return;
  if (d < .001) { dx = dy = 0; dh = 1; d = 1; p.h = q[2] + R; } else { dx /= d; dy /= d; dh /= d; p.x += dx * (R - d); p.y += dy * (R - d); p.h += dh * (R - d); }
  const v = p.vx * dx + p.vy * dy + p.vh * dh; if (v < 0) { p.vx -= v * dx; p.vy -= v * dy; p.vh -= v * dh; } if (dh > .55) { p.ground = .09; if (q[6] === 2) { p.vh = 1180; p.ground = 0; } if (q[6] === 1 && q0) { p.x += q[0] - q0[0]; p.y += q[1] - q0[1]; } }
}
function bump3(a, b, rest = .4) { const dx = b.x - a.x, dy = b.y - a.y, dh = b.h - a.h, d = Math.hypot(dx, dy, dh) || .01, o = 2 * R - d; if (o <= 0) return false; const n = [dx / d, dy / d, dh / d], v = (b.vx - a.vx) * n[0] + (b.vy - a.vy) * n[1] + (b.vh - a.vh) * n[2]; for (const [p, s] of [[a, -1], [b, 1]]) { p.x += n[0] * o / 2 * s; p.y += n[1] * o / 2 * s; p.h += n[2] * o / 2 * s; if (v < 0) { const j = -(1 + rest) * v / 2 * s; p.vx += n[0] * j; p.vy += n[1] * j; p.vh += n[2] * j; } } return true; }
function chain3(l) { for (let it = 0; it < 5; it++) for (let i = 1; i < l.length; i++) { const a = l[i - 1], b = l[i], dx = b.x - a.x, dy = b.y - a.y, dh = b.h - a.h, d = Math.hypot(dx, dy, dh) || 1; if (d <= LINK) continue; const wa = a.ground > 0 ? .3 : 1, wb = b.ground > 0 ? .3 : 1, s = wa + wb, n = [dx / d, dy / d, dh / d], o = d - LINK, v = (b.vx - a.vx) * n[0] + (b.vy - a.vy) * n[1] + (b.vh - a.vh) * n[2]; for (const [p, w, g] of [[a, wa, 1], [b, wb, -1]]) { p.x += n[0] * o * w / s * g; p.y += n[1] * o * w / s * g; p.h += n[2] * o * w / s * g; if (v > 0) { p.vx += n[0] * v * w / s * g; p.vy += n[1] * v * w / s * g; p.vh += n[2] * v * w / s * g; } if (d > LINK + .2) p.rope = .25; } } }
function bridge(m) {
  const r = m.r, B = m.box = [[150, 0, 0, 700, 420, 90]]; m.bars = []; m.hams = []; m.flags = [[60, 0, 0]]; let x = 500, h = 0;
  const pad = (gap, lx, ly, y = 0, ...more) => { x += gap; B.push([x + lx / 2, y, h, lx, ly, 90, ...more]); x += lx; };
  const kinds = ['beam', 'zig', 'mover', 'bar', 'stairs', 'spring', 'hammer', 'bar', 'zig', 'beam', 'hammer']; for (let i = kinds.length - 1; i; i--) { const j = Math.floor(r() * (i + 1)); [kinds[i], kinds[j]] = [kinds[j], kinds[i]]; }
  for (const k of kinds) {
    if (k === 'beam') { pad(0, 420, 95); pad(120, 330, 95); }
    if (k === 'zig') for (let i = 0; i < 4; i++) pad(95, 150, 170, (i % 2 ? 1 : -1) * 75);
    if (k === 'mover') { pad(120, 190, 210, 0, 1, 1.1, r() * 6, 0, 120); pad(125, 190, 210, 0, 1, 1.25, r() * 6, 0, 120); x += 110; }
    if (k === 'bar') { pad(70, 520, 400); m.bars.push([x - 260, 0, h, 215, 1.25 + r() * .35, r() * 6]); x += 70; }
    if (k === 'stairs') { for (let i = 0; i < 3; i++) { h += 70; pad(80, 170, 260); } x += 110; h -= 210; }
    if (k === 'spring') { pad(0, 190, 300); pad(0, 100, 300, 0, 2); h += 200; pad(110, 260, 300); h -= 200; x += 110; }
    if (k === 'hammer') { pad(0, 560, 190); m.hams.push([x - 380, h + 420, 370, 1.7 + r() * .4, r() * 6], [x - 160, h + 420, 370, 1.7 + r() * .4, r() * 6]); }
    pad(0, 250, 320); m.flags.push([x - 170, 0, h]);
  }
  m.goal = x + 80; pad(0, 620, 460);
}
export const ham = (q, t) => { const a = Math.sin(t * q[3] + q[4]) * 1.05; return { x: q[0], y: Math.sin(a) * q[2], h: q[1] - Math.cos(a) * q[2] }; };
export const slopeY = (m, x) => { const k = clamp(x / 900, 0, 1); return (Math.sin(x * .0011 + m.ph[0]) * 430 + Math.sin(x * .0026 + m.ph[1]) * 150 - Math.sin(m.ph[0]) * 430 - Math.sin(m.ph[1]) * 150) * k; };
export const WIDE = 330;
export function slopeH(m, x, y) { const d = (y - slopeY(m, x)) / WIDE, e = Math.abs(d); let h = -x * .3 + Math.sin(x * .0042 + m.ph[2]) * 46 + d * d * 70 + (e > 1 ? (e - 1) * 900 : 0); for (const j of m.jumps) if (x > j - 300 && x < j) { const k = (x - j + 300) / 300; h += k * k * 120; } return h; }
export function melt() { const T = []; for (let q = -6; q <= 6; q++) for (let r = -6; r <= 6; r++) if (Math.abs(q + r) <= 6) T.push([(q + r / 2) * cell, r * cell * .866]); return T; }
const tileAt = (m, p, f) => { let b = -1, bd = 58; for (let i = 0; i < m.tiles.length; i++) { const s = m.st[f * m.tiles.length + i]; if (s && m.t >= s) continue; const d = Math.hypot(p.x - m.tiles[i][0], p.y - m.tiles[i][1]); if (d < bd) { bd = d; b = i; } } return b < 0 ? -1 : f * m.tiles.length + b; };

// One ball's own movement, shared by the server and by client-side prediction.
const top = (acc, fr, v, cd, blocks) => (m, p, dt) => { move(p, dt, acc, fr); if (v) dash(p, v, cd); walls(p); if (blocks) for (const b of BLOCKS) block(p, b); };
export const OWN = {
  snow: top(2700, 7, 0, 0, true), paint: top(2700, 7, 640, 1.5), zone: top(2700, 7, 640, 1.5, true), dodge: top(2700, 7, 600, 1.4), hockey: top(1900, 4, 520, 1.3),
  gifts: (m, p, dt) => { move(p, dt, 2700 - (p.load ?? 0) * 330); walls(p); dash(p); }, fuse: (m, p, dt) => { move(p, dt, p.load ? 3050 : 2650); dash(p, 520, 1.8); walls(p); for (const b of BLOCKS) block(p, b); }, sumo: (m, p, dt) => { move(p, dt, 1250, 1.7); dash(p, 560, 1.3); },
  side: (m, p, dt) => side(m, p, dt, m.S, m.S0 ?? m.S),
  sled(m, p, dt) {
    const n = TRACK.length;
    p.cd -= dt; p.stun -= dt; if (press(p) && p.cd <= 0) { p.boost = .9; p.cd = 4; } p.boost -= dt; if (Math.hypot(p.in.x, p.in.y) > .2 && !(p.stun > 0)) { const d = Math.atan2(p.in.y, p.in.x) - p.face; p.face += clamp(Math.atan2(Math.sin(d), Math.cos(d)), -3.4 * dt, 3.4 * dt); }
    let off = 1e9; for (let i = 0; i < n; i++) { const a = TRACK[i], b = TRACK[(i + 1) % n], dx = b[0] - a[0], dy = b[1] - a[1], k = clamp(((p.x - a[0]) * dx + (p.y - a[1]) * dy) / (dx * dx + dy * dy), 0, 1); off = Math.min(off, Math.hypot(p.x - a[0] - dx * k, p.y - a[1] - dy * k)); }
    p.off = off > 118; const go = Math.hypot(p.in.x, p.in.y) > .2 ? 1 : 0, max = (p.off ? 190 : 520) * (p.boost > 0 ? 1.45 : 1); p.sp += clamp(max * go - p.sp, -900 * dt, (p.boost > 0 ? 1500 : 430) * dt); const g = 1 - Math.exp(-5.5 * dt); p.vx += (Math.cos(p.face) * p.sp - p.vx) * g; p.vy += (Math.sin(p.face) * p.sp - p.vy) * g; p.x += p.vx * dt; p.y += p.vy * dt; walls(p, R, .3, 2400, 1500);
  },
  bridge(m, p, dt) { run3(p, dt); m.B.forEach((q, i) => { if (Math.abs(q[0] - p.x) < q[3] / 2 + 60) box3(p, q, m.B0?.[i]); }); },
  slope(m, p, dt) {
    p.stun -= dt; p.cd -= dt; p.ground -= dt; p.boost -= dt; const e = 6, h0 = slopeH(m, p.x, p.y), gx = (slopeH(m, p.x + e, p.y) - h0) / e, gy = (slopeH(m, p.x, p.y + e) - h0) / e, on = p.ground > 0, s = p.stun > 0 ? .2 : 1;
    if (on) { p.vx += -gx * 1150 * dt; p.vy += -gy * 1150 * dt; } p.vx += p.in.x * (p.in.x > 0 ? 330 : 700) * s * dt; p.vy += p.in.y * (on ? 1500 : 600) * s * dt; const k = Math.exp(-(on ? .55 : .1) * dt); p.vx *= k; p.vy *= Math.exp(-(on ? 1.9 : .3) * dt); const v = Math.hypot(p.vx, p.vy), mx = p.boost > 0 ? 1350 : 980; if (v > mx) { const q = 1 - Math.min(1, dt * 3) * (1 - mx / v); p.vx *= q; p.vy *= q; } if (v > 30) p.face = Math.atan2(p.vy, p.vx);
    if (p.tap) { p.tap = 0; if (on && p.cd <= 0) { p.vh = Math.max(p.vh, 0) + 640; p.ground = 0; p.cd = .5; p.h += 6; } } p.x = Math.max(0, p.x + p.vx * dt); p.y += p.vy * dt; p.vh -= G * .75 * dt; p.h += p.vh * dt; const g = slopeH(m, p.x, p.y) + R; if (p.h <= g) { p.h = g; p.vh = Math.max(p.vh, Math.min(700, gx * p.vx + gy * p.vy)); p.ground = .1; }
    for (const [x, y, r] of m.rocks) { const dx = p.x - x, dy = p.y - y, d = Math.hypot(dx, dy); if (d < r + R && p.h < slopeH(m, x, y) + r * 1.5 + R) { const nx = dx / (d || 1), ny = dy / (d || 1), v = p.vx * nx + p.vy * ny; p.x = x + nx * (r + R); p.y = y + ny * (r + R); if (v < 0) { p.vx -= 1.5 * v * nx; p.vy -= 1.5 * v * ny; if (v < -420) p.stun = .35; } } }
    for (const [x, y] of m.pads) if (p.ground > 0 && Math.abs(p.x - x) < 60 && Math.abs(p.y - y) < 62 && !(p.boost > .6)) { p.boost = .9; p.vx += 420; }
  },
  melt(m, p, dt) { const o = p.h; run3(p, dt, 360); FLOORS.forEach((f, i) => { if (p.vh > 0 || o - R < f - 10 || p.h - R > f) return; if (tileAt(m, p, i) >= 0) { p.h = f + R; p.vh = 0; p.ground = .09; } }); },
};
OWN.chain = OWN.side; OWN.climb = (m, p, dt) => { OWN.side(m, p, dt); p.x = clamp(p.x, R, 1000 - R); };

// --- game table: teams = max teams, secs = length, view tells the client how to draw it ---
export const TRACK = [[420, 330], [900, 240], [1450, 300], [1950, 230], [2220, 480], [2080, 800], [1640, 780], [1380, 960], [1560, 1240], [1200, 1390], [760, 1260], [820, 960], [560, 800], [260, 1060], [180, 640]];
export const GAMES = {
  chain: { view: 'side', teams: 4, secs: 100,
    init(m) { course(m); m.cp = m.teams.map(() => 0); m.done = m.teams.map(() => 0); m.ps.forEach(p => Object.assign(p, { x: 90 + p.slot * 70, y: 600 })); },
    step(m, dt) {
      const S0 = m.S0 = m.S ?? solids(m, m.t), S = m.S = solids(m, m.t);
      m.teams.forEach((_, k) => {
        const l = m.ps.filter(p => p.team === k); for (const p of l) { OWN.side(m, p, dt); for (const [bx, by, L, w, f] of m.balls) { const a = Math.sin(m.t * w + f) * 1.05, b = { x: bx + Math.sin(a) * L, y: by + Math.cos(a) * L, vx: 0, vy: 0 }; if (bump(p, b, R, 44, .2, 1, 1e6)) { p.vx = Math.sign(p.x - b.x) * 620; p.vy = -330; p.stun = .3; } } }
        pairs(l, (a, b) => bump(a, b, R * .9, R * .9, .1)); chain(m, k); for (const p of l) for (const q of S) block(p, q);
        const min = Math.min(...l.map(p => p.x)); while (m.flags[m.cp[k] + 1] < min) m.cp[k]++;
        if (l.some(p => p.y > 1080)) { const f = m.flags[m.cp[k]]; l.forEach(p => Object.assign(p, { x: f - 60 + p.slot * 40, y: 560 - p.slot * 12, vx: 0, vy: 0, stun: .4 })); m.ev('fall', k); }
        if (!m.done[k]) { m.score[k] = Math.floor(clamp(min / m.goal, 0, .999) * 100); if (min > m.goal) { m.done[k] = m.t; m.score[k] = 100 + Math.max(1, Math.ceil(this.secs - m.t)); m.ev('finish', k); } }
      });
      if (m.done.every(Boolean)) m.over = true;
    }, bot: (m, p) => sideBot(m, p, m.S ?? solids(m, m.t)) },
  sled: { view: 'track', teams: 4, secs: 90, laps: 4,
    init(m) { m.place = 0; m.ps.forEach((p, i) => { const T = m.teams.length, g = m.ps.length - 1 - (p.slot * T + (p.slot % 2 ? T - 1 - seats(m)[p.team] : seats(m)[p.team])); p.line = (m.r() - .5) * 90; Object.assign(p, { x: 300 - (g >> 1) * 0 + (g % 4) * 46 - 40, y: 420 + (g >> 2) * 62 - (g % 4) * 20, face: -.9, sp: 0, wp: 0, fin: 0 }); }); },
    step(m, dt) {
      const n = TRACK.length; for (const p of m.ps) {
        OWN.sled(m, p, dt);
        const w = TRACK[p.wp % n]; if (Math.hypot(p.x - w[0], p.y - w[1]) < 190) { p.wp++; if (!p.fin && p.wp > n * this.laps) { p.fin = ++m.place; m.score[p.team] += m.ps.length + 1 - p.fin; m.ev('finish', p.team, p.i); } }
      }
      pairs(m.ps, (a, b) => bump(a, b, R, R, .5)); if (m.place >= m.ps.length || (m.place && m.ps.some(p => !p.bot) && m.ps.every(p => p.bot || p.fin)) || m.t >= this.secs) { m.over = true; m.ps.filter(p => !p.fin).sort((a, b) => b.wp - a.wp).forEach(p => { m.score[p.team] += Math.max(1, m.ps.length - m.place++); }); }
    },
    bot(m, p) { const n = TRACK.length, a = TRACK[p.wp % n], b = TRACK[(p.wp + 1) % n], k = clamp(1 - Math.hypot(p.x - a[0], p.y - a[1]) / 420, 0, .55), o = p.line ?? 0; steer(p, a[0] + (b[0] - a[0]) * k + o, a[1] + (b[1] - a[1]) * k + o, .35, m.r); const s = .84 + p.skill * .15; if (m.r() > s) p.in = { x: 0, y: 0 }; if (m.r() < .01) p.tap = 1; } },
  climb: { view: 'tower', teams: 4, secs: 75,
    init(m) { m.oneWay = 1; m.balls = []; const P = m.plat = [[-100, 860, 1200, 200]]; let x = 500; for (let i = 1; i <= 34; i++) { x = clamp(x + (m.r() < .5 ? -1 : 1) * (150 + m.r() * 130), 130, 870); const w = 230 - i * 2.6, y = 860 - i * 122; if (i % 7 === 5) P.push([x - 55, y, 110, 22, 2]); else if (i % 5 === 3) P.push([x - w / 2, y, w, 22, 1, 1, m.r() * 6, 80, 0]); else P.push([x - w / 2, y, w, 22]); } m.top = 860 - 34 * 122; m.ps.forEach(p => Object.assign(p, { x: 200 + p.i * 600 / m.ps.length, y: 820, best: 0 })); },
    step(m, dt) { const S0 = m.S0 = m.S ?? solids(m, m.t), S = m.S = solids(m, m.t); for (const p of m.ps) { OWN.climb(m, p, dt); if (p.ground > 0) p.best = Math.max(p.best, Math.round((860 - p.y - R) / 12.2)); if (p.y + R <= m.top + 4 && !p.fin && p.ground > 0) { p.fin = m.t; p.best = 340 + Math.ceil(this.secs - m.t) * 2; m.ev('finish', p.team, p.i); } } m.teams.forEach((_, k) => { const l = m.ps.filter(p => p.team === k); m.score[k] = Math.round(l.reduce((s, p) => s + p.best, 0) / l.length); }); if (m.ps.every(p => p.fin)) m.over = true; },
    bot(m, p) { const S = m.S ?? solids(m, m.t); if (p.vy < -1000) p.aim = S.findLastIndex(q => q[1] > p.y - 330); else if (p.ground > 0) p.aim = S.findIndex(q => q[1] < p.y + R - 20); const up = S[p.aim]; if (!up || p.fin) return void (p.in = { x: 0, y: 0 }); const c = up[0] + up[2] / 2, d = c - p.x; p.in = { x: Math.abs(d) < 26 ? 0 : clamp(d / 70, -1, 1), y: 0 }; if (p.ground > 0 && Math.abs(d) < 265 && m.r() < .32) p.tap = 1; } },
  snow: { view: 'top', teams: 4, secs: 60, blocks: BLOCKS,
    init(m) { spots(m); m.shots = []; },
    step(m, dt) { for (const p of m.ps) { OWN.snow(m, p, dt); if (p.cd <= 0 && press(p)) { p.cd = .45; m.shots.push({ x: p.x + Math.cos(p.face) * 36, y: p.y + Math.sin(p.face) * 36, vx: Math.cos(p.face) * 880, vy: Math.sin(p.face) * 880, by: p, l: 1.1 }); } } pairs(m.ps, (a, b) => bump(a, b, R, R)); m.shots = m.shots.filter(s => { s.x += s.vx * dt; s.y += s.vy * dt; if ((s.l -= dt) < 0 || BLOCKS.some(b => s.x > b[0] && s.x < b[0] + b[2] && s.y > b[1] && s.y < b[1] + b[3])) return false; const q = m.ps.find(q => q.team !== s.by.team && !(q.safe > m.t) && dist(q, s) < R + 11); if (!q) return true; q.stun = .7; q.safe = m.t + 1.5; q.vx += s.vx * .6; q.vy += s.vy * .6; m.score[s.by.team]++; m.ev('hit', s.by.team, q.i); return false; }); },
    bot(m, p) { const q = near(p, foes(m, p)); if (!q) return; const d = dist(p, q); if (d < 480 && m.r() < .3) { steer(p, q.x + q.vx * d / 900, q.y + q.vy * d / 900, .35, m.r); p.tap = 1; } else if (m.r() < .25) steer(p, d > 420 ? q.x : W / 2, d > 420 ? q.y : m.r() * H, 2.2, m.r); }, objs: m => m.shots.map(s => [s.x, s.y, 0]) },
  gifts: { view: 'top', teams: 4, secs: 60,
    init(m) { spots(m); m.gifts = []; m.homes = seats(m).map(i => HOME[i]); },
    step(m, dt) {
      while (m.gifts.length < 13) m.gifts.push({ x: 330 + m.r() * 940, y: 100 + m.r() * 700, v: m.r() < .12 ? 3 : 1 });
      for (const p of m.ps) { p.bag ??= []; p.load = p.bag.length; OWN.gifts(m, p, dt); const g = p.bag.length < 3 && !(p.stun > 0) && m.gifts.find(g => dist(g, p) < R + 22); if (g) { m.gifts.splice(m.gifts.indexOf(g), 1); p.bag.push(g.v); } const h = HOME[p.team]; if (p.bag.length && Math.hypot(p.x - h[0], p.y - h[1]) < 120) { const s = p.bag.reduce((a, b) => a + b, 0); m.score[p.team] += s; p.bag = []; m.ev('score', p.team, p.i, s); } }
      pairs(m.ps, (a, b) => { if (!bump(a, b, R, R, .8)) return; for (const [x, y] of [[a, b], [b, a]]) if (x.dashT > 0 && x.team !== y.team && y.bag.length) { y.stun = .6; for (const v of y.bag) m.gifts.push({ x: clamp(y.x + (m.r() - .5) * 170, 40, W - 40), y: clamp(y.y + (m.r() - .5) * 170, 40, H - 40), v }); y.bag = []; m.ev('hit', x.team, y.i); } });
    },
    bot(m, p) { const h = HOME[p.team]; if (p.bag?.length >= 2 || (p.bag?.length && m.t > 52)) return steer(p, ...h, .3, m.r); const f = near(p, foes(m, p).filter(q => q.bag?.length)); if (f && dist(f, p) < 150 && m.r() < .2) { steer(p, f.x, f.y); p.tap = 1; return; } const l = m.gifts.filter((_, i) => i % 3 === p.i % 3), g = near(p, l.length ? l : m.gifts); if (g) steer(p, g.x, g.y, .3, m.r); }, objs: m => m.gifts.map(g => [g.x, g.y, g.v]), tag: p => p.bag?.length ?? 0 },
  paint: { view: 'top', teams: 4, secs: 50,
    init(m) { spots(m); m.grid = new Int8Array(32 * 18).fill(-1); m.diff = []; },
    step(m, dt) { for (const p of m.ps) { OWN.paint(m, p, dt); for (const [a, b] of [[0, 0], [18, 0], [-18, 0], [0, 18], [0, -18]]) { const x = Math.floor((p.x + a) / 50), y = Math.floor((p.y + b) / 50), k = y * 32 + x; if (x >= 0 && x < 32 && y >= 0 && y < 18 && m.grid[k] !== p.team) { m.grid[k] = p.team; m.diff.push(k, p.team); } } } pairs(m.ps, (a, b) => bump(a, b, R, R, .8)); m.score.fill(0); for (const v of m.grid) if (v >= 0) m.score[v]++; },
    bot(m, p) { if (m.r() > .22 && p.aim && dist(p, p.aim) > 40) return steer(p, p.aim.x, p.aim.y, .3, m.r); let b, bd = 1e9; for (let i = 0; i < 26; i++) { const k = Math.floor(m.r() * 576), q = { x: k % 32 * 50 + 25, y: Math.floor(k / 32) * 50 + 25 }; const d = dist(p, q) + (m.grid[k] === p.team ? 900 : 0); if (d < bd) { bd = d; b = q; } } p.aim = b; steer(p, b.x, b.y); if (m.r() < .1) p.tap = 1; } },
  sumo: { view: 'top', teams: 4, secs: 60, ice: 1,
    init(m) { m.rad = 430; m.ps.forEach(p => this.put(m, p)); },
    put(m, p) { const a = p.i / m.ps.length * TAU + m.t, r = m.rad * .6; Object.assign(p, { x: W / 2 + Math.cos(a) * r, y: H / 2 + Math.sin(a) * r, vx: 0, vy: 0, out: 0, by: null, safe: m.t + 1 }); return true; },
    step(m, dt) { m.rad = 430 - 210 * Math.min(1, m.t / 50); for (const p of m.ps) { if (p.out > 0) { if ((p.out -= dt) <= 0) this.put(m, p); continue; } OWN.sumo(m, p, dt); if (Math.hypot(p.x - W / 2, p.y - H / 2) > m.rad + 6) { p.out = 2.2; const t = p.by && m.t - p.byT < 4 ? p.by.team : -1; if (t >= 0) { m.score[t] += 2; m.ev('hit', t, p.i); } else m.score[p.team] = Math.max(0, m.score[p.team] - 1); } } pairs(m.ps.filter(p => !(p.out > 0)), (a, b) => { if (bump(a, b, R, R, 1.25) && a.team !== b.team) { a.by = b; b.by = a; a.byT = b.byT = m.t; } }); },
    bot(m, p) { const c = Math.hypot(p.x - W / 2, p.y - H / 2), v = Math.hypot(p.vx, p.vy); if (c > m.rad * .68 || (v > 330 && c > m.rad * .4)) return steer(p, W / 2, H / 2); const q = near(p, foes(m, p)); if (q) { steer(p, q.x, q.y, .5, m.r); if (dist(p, q) < 170 && m.r() < .14) p.tap = 1; } else steer(p, W / 2, H / 2); }, extra: m => Math.round(m.rad) },
  zone: { view: 'top', teams: 4, secs: 60, blocks: BLOCKS,
    init(m) { spots(m); m.z = { x: W / 2, y: H / 2 }; m.zt = 0; m.acc = m.teams.map(() => 0); },
    step(m, dt) { if ((m.zt += dt) > 12) { m.zt = 0; m.z = { x: 280 + m.r() * 1040, y: 220 + m.r() * 460 }; } for (const p of m.ps) OWN.zone(m, p, dt); pairs(m.ps, (a, b) => bump(a, b, R, R, 1.1)); const n = m.teams.map((_, k) => m.ps.filter(p => p.team === k && dist(p, m.z) < 150).length), hi = Math.max(...n), w = n.filter(v => v === hi).length === 1 && hi ? n.indexOf(hi) : -1; m.own = w; n.forEach((v, k) => { m.acc[k] += dt * v / m.size * (k === w ? 2 : 1); m.score[k] = Math.floor(m.acc[k]); }); },
    bot(m, p) { const q = near(p, foes(m, p)); if (dist(p, m.z) < 110) { if (q && dist(p, q) < 130) { steer(p, q.x, q.y, .4, m.r); if (m.r() < .15) p.tap = 1; } else p.in = { x: 0, y: 0 }; } else steer(p, m.z.x, m.z.y, .9, m.r); }, objs: m => [[m.z.x, m.z.y, m.own + 1]] },
  hockey: { view: 'top', teams: 2, secs: 75, ice: 1,
    init(m) { m.puck = {}; this.face(m); }, face(m) { m.puck = { x: W / 2, y: H / 2, vx: 0, vy: (m.r() - .5) * 200 }; m.hold = .8; m.ps.forEach(p => Object.assign(p, { x: p.team ? W - 420 : 420, y: H / 2 + (p.slot - (m.size - 1) / 2) * 150, vx: 0, vy: 0 })); },
    step(m, dt) { if ((m.hold -= dt) > 0) return; const b = m.puck; for (const p of m.ps) { OWN.hockey(m, p, dt); if (bump(p, b, R, 21, 1.5, 3, 1)) m.last = p; } pairs(m.ps, (a, c) => bump(a, c, R, R, .8)); const k = Math.exp(-.45 * dt), v = Math.hypot(b.vx, b.vy); b.vx *= k; b.vy *= k; if (v > 1150) { b.vx *= 1150 / v; b.vy *= 1150 / v; } b.x += b.vx * dt; b.y += b.vy * dt; const goal = Math.abs(b.y - H / 2) < 155; if (goal && (b.x < 8 || b.x > W - 8)) { const t = b.x < 8 ? 1 : 0; m.score[t]++; m.ev('goal', t, m.last?.i ?? 0); return this.face(m); } if (!goal || (b.x > 21 && b.x < W - 21)) walls(b, 21, .85); },
    bot(m, p) { const b = m.puck, s = p.team ? -1 : 1, own = p.team ? W : 0; if (p.slot === 0 && m.size > 1 && Math.abs(b.x - own) > 520) return steer(p, own + s * 170, H / 2 + (b.y - H / 2) * .5, .1); const behind = (b.x - p.x) * s > 12; if (behind) { steer(p, b.x + b.vx * .12, b.y + b.vy * .12 + (p.slot - 1) * 14, .25, m.r); if (dist(p, b) < 110 && m.r() < .12) p.tap = 1; } else steer(p, b.x - s * 110, b.y + (p.y < b.y ? -75 : 75)); }, extra: m => +(m.hold > 0), objs: m => [[m.puck.x, m.puck.y, 0]] },
  fuse: { view: 'top', teams: 4, secs: 60, blocks: BLOCKS,
    init(m) { spots(m); this.arm(m); }, arm(m) { m.hot = m.ps[Math.floor(m.r() * m.ps.length)]; m.fuse = m.full = 7 + m.r() * 4; m.hot.got = m.t; },
    step(m, dt) { for (const p of m.ps) { p.load = p === m.hot ? 1 : 0; OWN.fuse(m, p, dt); } let to; pairs(m.ps, (a, b) => { if (bump(a, b, R, R, .9) && a.team !== b.team && !to) to = a === m.hot ? b : b === m.hot ? a : null; }); if (to && m.t - m.hot.got > .55) { m.hot = to; to.got = m.t; m.ev('pass', to.team, to.i); } if ((m.fuse -= dt) <= 0) { const h = m.hot; m.ev('boom', h.team, h.i); m.teams.forEach((_, k) => { if (k !== h.team) m.score[k]++; }); h.stun = 1.2; for (const p of m.ps) if (p !== h) { const d = dist(p, h); if (d < 260) { p.vx += (p.x - h.x) / d * 700; p.vy += (p.y - h.y) / d * 700; } } this.arm(m); } },
    bot(m, p) { if (p === m.hot) { const q = near(p, foes(m, p)); if (q) { steer(p, q.x + q.vx * .15, q.y + q.vy * .15, .3, m.r); if (dist(p, q) < 200 && m.r() < .15) p.tap = 1; } } else if (m.hot.team !== p.team && dist(p, m.hot) < 420) { steer(p, p.x * 2 - m.hot.x + (W / 2 - p.x) * .7, p.y * 2 - m.hot.y + (H / 2 - p.y) * .7, .5, m.r); if (dist(p, m.hot) < 140 && m.r() < .1) p.tap = 1; } else if (m.r() < .12) steer(p, m.r() * W, m.r() * H); }, objs: m => [[m.hot.i, Math.round(m.fuse / m.full * 100), 0]] },
  dodge: { view: 'top', teams: 4, secs: 55,
    init(m) { spots(m); m.rk = []; m.nx = 1; m.acc = m.teams.map(() => 0); },
    step(m, dt) { if ((m.nx -= dt) < 0) { m.nx = Math.max(.09, .62 - m.t * .011); const q = m.r() < .4 ? m.ps[Math.floor(m.r() * m.ps.length)] : null; m.rk.push({ x: q ? q.x + q.vx * .4 : 60 + m.r() * (W - 120), y: q ? q.y + q.vy * .4 : 60 + m.r() * (H - 120), r: 85 + m.r() * 60, t: 1.15 }); } for (const p of m.ps) { if (p.out > 0) { if ((p.out -= dt) <= 0) p.safe = m.t + 1; continue; } OWN.dodge(m, p, dt); m.acc[p.team] += dt / m.size; } pairs(m.ps.filter(p => !(p.out > 0)), (a, b) => bump(a, b, R, R)); m.rk = m.rk.filter(k => { if ((k.t -= dt) > 0) return true; for (const p of m.ps) if (!(p.out > 0) && !(p.safe > m.t) && dist(p, k) < k.r + 6) { p.out = 4; m.ev('hit', p.team, p.i); } m.ev('land', -1, Math.round(k.x), Math.round(k.y)); return false; }); m.score = m.acc.map(v => Math.floor(v * 10)); },
    bot(m, p) { const k = m.rk.filter(k => dist(p, k) < k.r + 60).sort((a, b) => a.t - b.t)[0]; if (k) { steer(p, p.x * 2 - k.x + .1, p.y * 2 - k.y, .8, m.r); if (m.r() < .35) p.in = { x: 0, y: 0 }; if (k.t < .3 && m.r() < .2) p.tap = 1; } else if (m.r() < .1) steer(p, W / 2 + (m.r() - .5) * 900, H / 2 + (m.r() - .5) * 500); else if (m.r() < .1) p.in = { x: 0, y: 0 }; }, objs: m => m.rk.map(k => [k.x, k.y, Math.round(k.r) + Math.round(clamp(k.t / 1.15, 0, .99) * 100) / 100]) },
  tug: { view: 'tug', teams: 2, secs: 45,
    init(m) { m.pos = 0; m.ps.forEach(p => Object.assign(p, { e: 0, y: 520, x: W / 2 + (p.team ? 1 : -1) * (230 + p.slot * 95) })); },
    // Each tap adds effort. Past the limit you slip, so steady beats frantic.
    step(m, dt) { for (const p of m.ps) { p.stun -= dt; if (p.tap) { if (!(p.stun > 0)) { p.e += .17; if (p.e > 1) { p.e = .15; p.stun = 1; m.ev('slip', p.team, p.i); } } p.tap = 0; } p.e *= Math.exp(-1.05 * dt); } const f = k => { const l = m.ps.filter(p => p.team === k); return l.reduce((s, p) => s + (p.stun > 0 ? 0 : p.e), 0) / l.length; }; m.v = ((m.v ?? 0) + (f(1) - f(0)) * 520 * dt) * Math.exp(-1.4 * dt); m.pos += m.v * dt; if (Math.abs(m.pos) > 210) { const k = m.pos < 0 ? 0 : 1; m.score[k]++; m.ev('goal', k); m.pos = m.v = 0; m.ps.forEach(p => { p.e = 0; }); } for (const p of m.ps) p.x = W / 2 + (p.team ? 1 : -1) * (230 + p.slot * 95) + m.pos; },
    bot(m, p) { if (p.e < .55 + p.skill * .25 && m.r() < .55) p.tap = 1; }, tag: p => Math.round(p.e * 100), extra: m => Math.round(m.pos) },
  bridge: { view: '3d', teams: 4, secs: 110,
    init(m) { bridge(m); m.cp = m.teams.map(() => 0); m.done = m.teams.map(() => 0); m.ps.forEach(p => Object.assign(p, { x: 40 + p.slot * 60, y: (p.team - (m.teams.length - 1) / 2) * 75, h: R, vh: 0 })); },
    step(m, dt) {
      m.B0 = m.B ?? boxes(m, m.t); m.B = boxes(m, m.t); const hs = m.hams.map(q => ham(q, m.t));
      m.teams.forEach((_, k) => {
        const l = m.ps.filter(p => p.team === k); for (const p of l) {
          OWN.bridge(m, p, dt); if (p.stun > 0) continue; for (const b of hs) if (Math.hypot(p.x - b.x, p.y - b.y, p.h - b.h) < R + 50) { p.vy = Math.sign(p.y - b.y || 1) * 520; p.vh = 330; p.stun = .35; m.ev('hit', -1, p.i); }
          for (const [x, y, h, L, w, f] of m.bars) { const a = m.t * w + f, dx = p.x - x, dy = p.y - y, u = dx * Math.cos(a) + dy * Math.sin(a), v = -dx * Math.sin(a) + dy * Math.cos(a); if (Math.abs(u) < L && Math.abs(v) < R + 13 && p.h < h + R + 34 && p.h > h) { const g = Math.sign(v) || 1; p.vx = -Math.sin(a) * g * 470; p.vy = Math.cos(a) * g * 470; p.vh = 260; p.stun = .3; m.ev('hit', -1, p.i); } }
        }
        pairs(l, (a, b) => bump3(a, b, .1)); chain3(l); for (const p of l) for (const q of m.B) if (Math.abs(q[0] - p.x) < q[3] / 2 + 60) box3(p, q);
        const min = Math.min(...l.map(p => p.x)); while (m.flags[m.cp[k] + 1]?.[0] < min) m.cp[k]++;
        if (l.some(p => p.h < m.flags[m.cp[k]][2] - 620)) { const f = m.flags[m.cp[k]]; l.forEach(p => Object.assign(p, { x: f[0] - 20 + p.slot * 45, y: (p.slot % 2 - .5) * 40, h: f[2] + 70 + p.slot * 20, vx: 0, vy: 0, vh: 0, stun: .4 })); m.ev('fall', k); }
        if (!m.done[k]) { m.score[k] = Math.floor(clamp(min / m.goal, 0, .999) * 100); if (min > m.goal) { m.done[k] = m.t; m.score[k] = 100 + Math.max(1, Math.ceil(this.secs - m.t)); m.ev('finish', k); } }
      }); if (m.done.every(Boolean)) m.over = true;
    },
    bot(m, p) {
      const B = m.B ?? boxes(m, m.t), mates = m.ps.filter(q => q.team === p.team && q !== p), human = mates.filter(q => !q.bot).sort((a, b) => b.x - a.x)[0], back = Math.min(p.x, ...mates.map(q => q.x)); let dir = 1; if (human) { const d = human.x - p.x; dir = d > 45 ? 1 : d < -80 ? -1 : 0; } else if (p.x - back > LINK - 40 && !mates.some(q => q.ground <= 0 && q.h < p.h - 25)) dir = 0;
      if (p.ground <= 0) { const q = B[p.aim]; if (p.rope > 0 && mates.some(q => q.ground > 0 && q.h > p.h + 20)) { const u = mates.find(q => q.ground > 0); p.tap = 1; p.in = { x: Math.sign(u.x - p.x) || 1, y: clamp((u.y - p.y) / 60, -1, 1) }; return; } if (p.vh > 1000) p.aim = B.findIndex(b => b[0] > p.x + 60 && b[6] !== 2); if (q) p.in = { x: clamp((clamp(p.x, q[0] - q[3] / 2 + 45, q[0] + q[3] / 2 - 45) - p.x - p.vx * .05) / 40, -1, 1), y: clamp((q[1] - p.y) / 60, -1, 1) }; return; }
      if (!human && m.r() < .012) p.nap = m.t + .3 + m.r() * .6; const on = B.findLastIndex(q => Math.abs(p.x - q[0]) < q[3] / 2 + R * .7 && Math.abs(p.y - q[1]) < q[4] / 2 + R && Math.abs(p.h - R - q[2]) < 16), here = B[on], q = B[on + (dir < 0 ? -1 : 1)]; if (!here) return; if (p.nap > m.t) { p.in = { x: 0, y: 0 }; return; }
      const lane = Math.min(here[4], q?.[4] ?? 1e3) > 180 ? (p.slot - (m.size - 1) / 2) * 24 : 0, edge = dir < 0 ? p.x - here[0] + here[3] / 2 : here[0] + here[3] / 2 - p.x, near = q && edge < 240, ty = (near ? clamp(q[1], here[1] - here[4] / 2 + 30, here[1] + here[4] / 2 - 30) : here[1]) + lane; p.in = { x: dir, y: clamp((ty - p.y) / 45, -1, 1) };
      if (q && dir) { const gap = dir < 0 ? p.x - q[0] - q[3] / 2 : q[0] - q[3] / 2 - p.x, up = q[2] > here[2] + 12; if (gap - edge > 6 || up) { if (edge < (up && gap - edge < 6 ? 60 : 36)) { if (gap < 250 && Math.abs(q[1] - p.y) < q[4] / 2 + 55) { p.tap = 1; p.aim = on + (dir < 0 ? -1 : 1); } else p.in.x = 0; } } }
      for (const b of m.bars) { const dx = p.x - b[0], dy = p.y - b[1], d = Math.hypot(dx, dy); if (d > b[3] + 30) continue; let a = Math.atan2(dy, dx) - (m.t * b[4] + b[5]); a = ((a % Math.PI) + Math.PI) % Math.PI; if (a * d < 70 + b[4] * d * .16) p.tap = 1; }
      for (const b of m.hams) { const X = b[0] - p.x; if (X < R + 30 || X > 150) continue; const a = ham(b, m.t + .12), c = ham(b, m.t + .4); if (Math.min(Math.abs(a.y - p.y), Math.abs(c.y - p.y)) < 115 || a.y * c.y < 0) p.in.x = X < 100 ? -.6 : 0; }
    }, objs: () => null },
  slope: { view: '3d', teams: 4, secs: 80,
    init(m) {
      m.ph = [m.r() * 6, m.r() * 6, m.r() * 6]; m.goal = 24000; m.jumps = []; m.rocks = []; m.pads = []; for (let x = 2600; x < m.goal - 2500; x += 2700 + m.r() * 900) m.jumps.push(x);
      for (let x = 1500; x < m.goal - 600; x += 230 + m.r() * 240) { if (m.jumps.some(j => x > j - 420 && x < j + 750)) continue; const y = slopeY(m, x) + (m.r() - .5) * WIDE * 1.7; if (m.r() < .22) m.pads.push([Math.round(x), Math.round(y)]); else m.rocks.push([Math.round(x), Math.round(y), Math.round(30 + m.r() * 26)]); } for (const j of m.jumps) m.pads.push([j - 480, Math.round(slopeY(m, j - 480))]);
      m.place = 0; m.ps.forEach(p => { const x = 60 + (p.i >> 2) * 80, y = slopeY(m, x) + (p.i % 4 - 1.5) * 90; Object.assign(p, { x, y, h: slopeH(m, x, y) + R, vh: 0, fin: 0 }); });
    },
    step(m, dt) {
      for (const p of m.ps) { if (p.fin) p.in = { x: -.6, y: 0 }; OWN.slope(m, p, dt); if (!p.fin && p.x > m.goal) { p.fin = ++m.place; m.score[p.team] += m.ps.length + 1 - p.fin; m.ev('finish', p.team, p.i); } }
      pairs(m.ps, (a, b) => { if (bump3(a, b, .7)) m.ev('hit', a.team, a.i); }); if (m.place >= m.ps.length || (m.place && m.ps.some(p => !p.bot) && m.ps.every(p => p.bot || p.fin)) || m.t >= this.secs) { m.over = true; m.ps.filter(p => !p.fin).sort((a, b) => b.x - a.x).forEach(p => { m.score[p.team] += Math.max(1, m.ps.length - m.place++); }); }
    },
    bot(m, p) { const X = p.x + 330 + p.vx * .25; let y = slopeY(m, X) + (p.skill - .5) * 300; for (const [a, b, r] of m.rocks) if (a > p.x + 20 && a < p.x + 620 && Math.abs(b - (p.y + (y - p.y) * (a - p.x) / (X - p.x))) < r + 60) { y = b + (p.y > b ? 1 : -1) * (r + 105); break; } p.in = { x: m.r() < .8 + p.skill * .2 ? 1 : 0, y: clamp((y - p.y) / 110, -1, 1) }; if (m.r() < .006) p.tap = 1; }, tag: p => p.fin || 0 },
  melt: { view: '3d', teams: 4, secs: 90,
    init(m) { m.tiles = melt(); m.st = new Float64Array(m.tiles.length * 3); m.diff = []; m.acc = m.teams.map(() => 0); m.ps.forEach(p => { const a = p.i / m.ps.length * TAU; Object.assign(p, { x: Math.cos(a) * 300, y: Math.sin(a) * 300, h: 200, vh: 0 }); }); },
    step(m, dt) {
      for (const p of m.ps) { if (p.out > 0) continue; OWN.melt(m, p, dt); if (p.ground > 0) { const f = FLOORS.findIndex(f => Math.abs(p.h - R - f) < 4), k = f < 0 ? -1 : tileAt(m, p, f); if (k >= 0 && !m.st[k] && m.t > 1.5) { m.st[k] = m.t + CRACK; m.diff.push(k); } } if (p.h < -1000) { p.out = 1e9; m.ev('out', p.team, p.i); } else m.acc[p.team] += dt / m.size; }
      pairs(m.ps.filter(p => !(p.out > 0)), (a, b) => bump3(a, b, .9)); const live = m.teams.filter((_, k) => m.ps.some(p => p.team === k && !(p.out > 0))).length; m.score = m.acc.map(v => Math.floor(v * 10)); if (live <= 1) { m.teams.forEach((_, k) => { if (m.ps.some(p => p.team === k && !(p.out > 0))) m.score[k] += 100; }); m.over = true; }
    },
    bot(m, p) { if (p.out > 0) return; const f = Math.max(0, FLOORS.findIndex(f => p.h - R > f - 20)), n = m.tiles.length, ok = i => !m.st[f * n + i]; let b = -1, bs = -1e9; for (let i = 0; i < n; i++) { if (!ok(i)) continue; const [x, y] = m.tiles[i], d = Math.hypot(p.x - x, p.y - y); if (d < 45 || d > 260) continue; let c = 0; for (let j = 0; j < n; j++) if (ok(j) && Math.hypot(m.tiles[j][0] - x, m.tiles[j][1] - y) < cell * 1.1) c++; const v = c * 14 - d * .35 + m.r() * (60 - p.skill * 45) - Math.hypot(x, y) * .03; if (v > bs) { bs = v; b = i; } } if (b < 0) { p.in = { x: 0, y: 0 }; return; } const [x, y] = m.tiles[b], d = Math.hypot(x - p.x, y - p.y), mid = m.st[f * n + m.tiles.findIndex(t => Math.hypot(t[0] - (p.x + x) / 2, t[1] - (p.y + y) / 2) < 58)]; p.in = { x: (x - p.x) / d, y: (y - p.y) / d }; if (p.ground > 0 && (d > 125 || (mid && m.r() < .5))) p.tap = 1; } },
};
export const NAMES = Object.keys(GAMES);

export class Match {
  constructor(game, teams, seed = Math.floor(Math.random() * 2 ** 31)) {
    this.game = game; this.g = GAMES[game]; this.teams = teams; this.r = rng(seed); this.t = 0; this.over = false; this.events = []; this.score = teams.map(() => 0); this.size = teams[0].players.length;
    this.ps = teams.flatMap((T, team) => T.players.map((q, slot) => ({ ...q, team, slot, x: 0, y: 0, vx: 0, vy: 0, face: 0, in: { x: 0, y: 0 }, h: 0, vh: 0, sp: 0, boost: 0, load: 0, tap: 0, skill: this.r(), stun: 0, cd: 0, ground: 0, want: 0, rope: 0, out: 0, dashT: 0 }))); this.ps.forEach((p, i) => { p.i = i; }); this.g.init(this); this.think = 0;
  }
  ev(...e) { if (this.events.length < 30) this.events.push(e); }
  step(dt = DT) {
    if (this.over) return; this.t += dt; if ((this.think -= dt) <= 0) { this.think = .08; for (const p of this.ps) if (p.bot) this.g.bot(this, p); } for (const p of this.ps) p.dashT -= dt;
    this.g.step(this, dt); if (this.t >= this.g.secs) this.over = true;
  }
  world() { return { game: this.game, view: this.g.view, secs: this.g.secs, ice: this.g.ice, blocks: this.g.blocks, plat: this.plat, balls: this.balls, flags: this.flags, goal: this.goal, top: this.top, homes: this.homes, track: this.game === 'sled' ? TRACK : undefined, box: this.box, bars: this.bars, hams: this.hams, ph: this.ph, jumps: this.jumps, rocks: this.rocks, pads: this.pads, tiles: this.tiles, st: this.st && [...this.st], oneWay: this.oneWay, laps: this.g.laps, link: ['chain', 'bridge'].includes(this.game) ? LINK : undefined, teams: this.teams.map(t => ({ cc: t.cc, tag: t.tag, crew: t.crew })), ps: this.ps.map(p => ({ id: p.id, nick: p.nick, cc: p.cc, bot: p.bot, team: p.team })) }; }
  // Per player: x, y, facing in hundredths, state bits (1 stunned, 2 out, 4 dashing, 8 safe), small number.
  snap() { const s = { t: 's', c: Math.round(this.t * 1000) / 1000, s: this.score, p: this.ps.map(p => [Math.round(p.x * 10) / 10, Math.round(p.y * 10) / 10, Math.round(p.face * 100), (p.stun > 0) | (p.out > 0) << 1 | (p.dashT > 0 || p.boost > 0) << 2 | (p.safe > this.t) << 3, this.g.tag?.(p) ?? (this.game === 'sled' ? Math.min(this.g.laps, Math.floor(Math.max(0, p.wp - 1) / TRACK.length) + 1) : 0), ...(this.g.view === '3d' ? [Math.round(p.h * 10) / 10] : [])]) }; const ob = this.g.objs?.(this); if (ob) s.o = ob.map(o => o.map(v => Math.round(v * 100) / 100)); if (this.g.extra) s.x = this.g.extra(this); if (this.diff?.length) { s.d = this.diff; this.diff = []; } if (this.events.length) { s.e = this.events; this.events = []; } return s; }
  // Full state of one ball, sent only to its owner as the base for prediction.
  mine(p) { return KEYS.map(k => Math.round((p[k] || 0) * 1000) / 1000); }
  ranking() { const o = this.score.map((s, k) => ({ k, s })).sort((a, b) => b.s - a.s); return o.map(x => ({ ...x, place: o.findIndex(y => y.s === x.s) + 1 })); }
}

export const KEYS = ['x', 'y', 'vx', 'vy', 'h', 'vh', 'face', 'stun', 'cd', 'ground', 'rope', 'want', 'sp', 'boost', 'load'];
// Client side: replay the inputs the server has not seen yet on top of its last known state.
export function predict(m, state, inputs, t0, mates) {
  const p = { dashT: 0, tap: 0, in: { x: 0, y: 0 } }; KEYS.forEach((k, i) => { p[k] = state[i]; }); let t = t0;
  for (const i of inputs) {
    m.t = t; p.in = i; if (i.a) p.tap = 1; if (m.plat) { m.S0 = solids(m, t - DT); m.S = solids(m, t); } if (m.box) { m.B0 = boxes(m, t - DT); m.B = boxes(m, t); }
    OWN[m.game](m, p, DT);
    for (const q of mates ?? []) {
      q.x += (q.vx ?? 0) * DT; q.y += (q.vy ?? 0) * DT; q.h = (q.h ?? 0) + (q.vh ?? 0) * DT; const dx = q.x - p.x, dy = q.y - p.y, dh = q.h - p.h, d = Math.hypot(dx, dy, dh), o = d - LINK; if (o <= 0) continue;
      const w = p.ground > 0 ? .3 : .6, n = [dx / d, dy / d, dh / d], v = ((q.vx ?? 0) - p.vx) * n[0] + ((q.vy ?? 0) - p.vy) * n[1] + ((q.vh ?? 0) - p.vh) * n[2]; p.x += n[0] * o * w; p.y += n[1] * o * w; p.h += n[2] * o * w; if (v > 0) { p.vx += n[0] * v * w; p.vy += n[1] * v * w; p.vh += n[2] * v * w; } p.rope = .25;
    }
    if (mates && m.S) for (const q of m.S) block(p, q); if (mates && m.B) for (const q of m.B) if (Math.abs(q[0] - p.x) < q[3] / 2 + 60) box3(p, q);
    t += DT;
  }
  return p;
}
