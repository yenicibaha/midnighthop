// Original music for the short ads, written as code, so the videos carry no third-party sound. node tools/music.mjs <out dir>
import fs from 'node:fs'; import path from 'node:path';
const SR = 44100, BPM = 120, B = 60 / BPM, out = process.argv[2] ?? '.'; fs.mkdirSync(out, { recursive: true });
const hz = n => 440 * 2 ** ((n - 69) / 12); let seed = 7; const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647 * 2 - 1;
function song({ secs, cuts, root, scale, chords, count, lead = 1, drop = 0, hush = 0, hits = [], bursts = [] }) {
  const N = Math.round(secs * SR), L = new Float32Array(N), R = new Float32Array(N);
  const add = (t, len, f, pan = 0) => { const a = Math.round(t * SR), n = Math.min(Math.round(len * SR), N - a), l = Math.cos((pan + 1) * Math.PI / 4), r = Math.sin((pan + 1) * Math.PI / 4); for (let i = 0; i < n; i++) if (a + i >= 0) { const v = f(i / SR); L[a + i] += v * l; R[a + i] += v * r; } };
  const kick = (t, g = .8) => add(t, .28, x => Math.sin(2 * Math.PI * (48 * x + 9 * (1 - Math.exp(-x * 34)) / 3.4)) * Math.exp(-x * 13) * g);
  const clap = (t, g = .26) => { let y = 0; add(t, .2, x => { const n = rnd(); y += (n - y) * .55; return (n - y) * Math.exp(-x * 24) * g * 1.6; }, .1); };
  const hat = (t, g = .07) => { let y = 0; add(t, .06, x => { const n = rnd(); y += (n - y) * .8; return (n - y) * Math.exp(-x * 80) * g * 4; }, -.3); };
  const bass = (t, n, len) => add(t, len, x => { const p = hz(n) * x * 2 * Math.PI; return (Math.sin(p) + .35 * Math.sin(2 * p) + .16 * Math.sin(3 * p)) * .3 * Math.min(1, x * 200) * Math.exp(-x * 4.5); });
  const bell = (t, n, g = .15, pan = 0, len = .9) => add(t, len, x => { const p = hz(n) * x * 2 * Math.PI; return (Math.sin(p) + .4 * Math.sin(2.76 * p) * Math.exp(-x * 9) + .25 * Math.sin(5.4 * p) * Math.exp(-x * 18)) * Math.exp(-x * 5) * g * Math.min(1, x * 500); }, pan);
  const pad = (t, n, len, g = .035) => add(t, len, x => { let v = 0; for (let k = 1; k < 6; k++) v += (Math.sin(2 * Math.PI * hz(n) * k * 1.002 * x) + Math.sin(2 * Math.PI * hz(n) * k * .998 * x)) / k ** 1.6; return v * g * Math.min(1, x * 6) * Math.min(1, (len - x) * 6); });
  const swoosh = t => { let y = 0; add(Math.max(0, t - .3), .4, x => { const k = Math.min(1, x / .3); y += (rnd() - y) * (.05 + k * .4); return y * k * k * .32 * (x > .3 ? Math.exp(-(x - .3) * 30) : 1); }); };
  const boom = t => { let y = 0; add(t, 2.2, x => { y += (rnd() - y) * (.02 + .3 * Math.exp(-x * 7)); return (y * 1.3 + Math.sin(2 * Math.PI * 42 * x) * .6) * Math.exp(-x * 2.4); }); };
  const beats = Math.round(secs / B), endBeat = beats - 2;
  for (let b = 0; b < beats; b++) {
    const t = b * B, ch = chords[Math.floor(b / 4) % chords.length], quiet = b * B < Math.max(drop, hush);
    if (!quiet && b < endBeat) { kick(t); if (b % 2) clap(t); hat(t + B / 2); hat(t + B / 4, .035); hat(t + B * .75, .035); bass(t, root + ch - 24, B * .5); bass(t + B / 2, root + ch - 12, B * .4); }
    if (b % 4 === 0 && b < endBeat) for (const k of [0, 2, 4]) pad(t, root + ch + scale[k] - 12, Math.min(4 * B, secs - t), quiet ? .05 : .03);
    if (lead && !quiet && b < endBeat) for (const [q, k] of [[0, 0], [.5, 2], [.75, 4], [1.25, 5], [1.5, 4]]) if (b % 2 === 0) bell(t + q * B, root + ch + scale[k] + 12, .12, q - .7);
  }
  for (let b = 0; b * B < hush && b < endBeat; b++) { const ch = chords[Math.floor(b / 4) % chords.length]; bell(b * B, root + ch + scale[[0, 2, 4, 2][b % 4]] + 12, .13, b % 2 ? .4 : -.4, 1.4); if (b % 2) bell((b + .5) * B, root + ch + scale[4], .07, 0, 1.2); }
  hits.forEach((t, k) => { kick(t, .7); bell(t, root + 12 + (k === 2 ? 7 : 0), .3, 0, .9); });
  for (const t of bursts) { boom(t); for (let k = 0; k < 8; k++) bell(t + k * .1, root + 12 + scale[k % 5] + (k > 4 ? 12 : 0), .13, k / 4 - 1, 1.5); }
  if (count) for (let k = 0; k < 5; k++) { kick(count + k, .7); bell(count + k, root + 12, .3, 0, .8); bell(count + k + .5, root, .1, 0, .3); }
  if (drop) { boom(drop); for (let k = 0; k < 8; k++) bell(drop + k * .11, root + 12 + scale[k % 5] + (k > 4 ? 12 : 0), .16, k / 4 - 1, 1.6); }
  cuts.forEach(swoosh); const e = endBeat * B; kick(e, .9); for (const k of [0, 2, 4]) { bell(e, root + scale[k] + 12, .17, k / 3 - .6, 1.1); pad(e, root + scale[k] - 12, 2 * B, .05); }
  let pk = 0; for (let i = 0; i < N; i++) { const f = Math.min(1, (N - i) / (SR * .25)); L[i] = Math.tanh(L[i] * 1.15) * f; R[i] = Math.tanh(R[i] * 1.15) * f; pk = Math.max(pk, Math.abs(L[i]), Math.abs(R[i])); }
  const buf = Buffer.alloc(44 + N * 4); buf.write('RIFF'); buf.writeUInt32LE(36 + N * 4, 4); buf.write('WAVEfmt ', 8); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22); buf.writeUInt32LE(SR, 24); buf.writeUInt32LE(SR * 4, 28); buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34); buf.write('data', 36); buf.writeUInt32LE(N * 4, 40);
  for (let i = 0; i < N; i++) { buf.writeInt16LE(Math.round(L[i] / pk * 29000), 44 + i * 4); buf.writeInt16LE(Math.round(R[i] / pk * 29000), 46 + i * 4); } return buf;
}
const MIN = [0, 3, 5, 7, 10, 12], MAJ = [0, 4, 5, 7, 9, 12];
const SONGS = {
  chain: { secs: 11.5, cuts: [3, 6, 9], root: 57, scale: MIN, chords: [0, -4, 3, -2] }, melt: { secs: 11, cuts: [3, 6, 8.5], root: 55, scale: MIN, chords: [0, 0, -4, -2] }, tombala: { secs: 11.5, cuts: [2.5, 4.5, 6.5, 9], root: 60, scale: MAJ, chords: [0, 5, 7, 0] },
  midnight: { secs: 13, cuts: [2, 10.5], root: 60, scale: MAJ, chords: [0, 5, -3, 7], count: 2, drop: 7 }, games: { secs: 12.5, cuts: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], root: 59, scale: MIN, chords: [0, 3, -2, 5] }, versus: { secs: 10, cuts: [2.5, 5, 7.5], root: 52, scale: MIN, chords: [0, 1, 0, -2] }, main: { secs: 20.2, cuts: [3.4, 6.6, 9.6, 12.4, 15.2], root: 60, scale: MAJ, chords: [0, 7, -3, 5] },
};
// Voiced stories: node tools/music.mjs <out dir> <frames dir> scores each rendered plan.json.
const STORY = { draw: { root: 62, scale: MAJ, chords: [0, 5, 7, 5] }, race: { root: 57, scale: MIN, chords: [0, -4, 3, -2] }, match: { root: 60, scale: MAJ, chords: [0, 7, -3, 5] }, langs: { root: 59, scale: MAJ, chords: [0, 5, -3, 7] }, apart: { root: 60, scale: MAJ, chords: [0, -3, 5, 7], hush: 'burst' }, chained: { root: 57, scale: MIN, chords: [0, -4, 3, -2] }, secret: { root: 62, scale: MAJ, chords: [0, 5, -3, 7] }, note: { root: 60, scale: MAJ, chords: [0, -3, 5, 7], hush: 'burst' }, night: { root: 59, scale: MAJ, chords: [0, 7, -3, 5] } };
if (process.argv[3]) { let n = 0; for (const d of fs.readdirSync(process.argv[3])) { const m = /^story-([a-z]+-[a-z]+)$/.exec(d); if (!m) continue; const p = JSON.parse(fs.readFileSync(path.join(process.argv[3], d, 'plan.json'))), k = m[1].split('-')[0], s = STORY[k] ?? { root: SONGS[k].root, scale: SONGS[k].scale, chords: SONGS[k].chords }; fs.writeFileSync(path.join(out, m[1] + '.wav'), song({ ...s, hush: s.hush ? p.bursts[0] : 0, secs: p.secs, cuts: p.cuts, hits: p.count, bursts: p.bursts })); n++; } console.log('scored', n); process.exit(); }
for (const [k, s] of Object.entries(SONGS)) fs.writeFileSync(path.join(out, k + '.wav'), song(s)); console.log('wrote', Object.keys(SONGS).length, 'songs');
