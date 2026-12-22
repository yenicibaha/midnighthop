// Every arena game under rough play, plus fairness between seats and full tombala nights.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Match, NAMES, GAMES } from '../public/shared/games.js';
import { Room, fullRows } from '../lib/tombala.js';
const side = (n, size, bot) => ['TR', 'JP', 'BR', 'US'].slice(0, n).map(cc => ({ cc, players: Array.from({ length: size }, (_, i) => ({ id: cc + i, nick: 'p', bot })) }));
let r = 1; const rnd = () => (r = (r * 48271) % 2147483647) / 2147483647;
for (const g of NAMES) test(`${g}: idle, frantic and hostile players never break it`, () => {
  for (const mode of ['idle', 'frantic', 'corner']) for (const size of [1, 4]) {
    const m = new Match(g, side(GAMES[g].teams, size, false), 11); let steps = 0;
    while (!m.over && steps < 60 * 200) { for (const p of m.ps) { if (mode === 'frantic') { const a = rnd() * 7; p.in = { x: Math.cos(a), y: Math.sin(a) }; if (rnd() < .3) p.tap = 3; } if (mode === 'corner') { p.in = { x: -.7, y: -.7 }; p.tap = 1; } } m.step(); steps++; if (steps % 30 === 0) { const s = JSON.stringify(m.snap()); assert.ok(!s.includes('null,null') && !/NaN|Infinity/.test(s)); assert.ok(m.ps.every(p => Number.isFinite(p.x + p.y + p.vx + p.vy) && Math.abs(p.x) < 60000 && Math.abs(p.y) < 60000), `${mode} ${size}`); } }
    assert.ok(m.over, `${mode} ${size} ends`); assert.ok(m.t <= GAMES[g].secs + 1); const k = m.ranking(); assert.equal(k.length, m.teams.length); assert.equal(k[0].place, 1); assert.ok(m.score.every(s => Number.isFinite(s) && s >= 0));
  }
});
test('no seat is favoured: each team wins its share over many bot matches', async () => {
  // Four workers share the games, so this heavy check stays short.
  const { Worker } = await import('node:worker_threads'), queue = [...NAMES].sort((a, b) => (b === 'chain') - (a === 'chain') || (b === 'bridge') - (a === 'bridge')), out = [], N = 80;
  const code = `const { parentPort, workerData: { list, N, url } } = require('node:worker_threads'); import(url).then(({ Match, GAMES }) => { const out = []; for (const g of list) { const n = GAMES[g].teams, w = Array(n).fill(0); for (let s = 1; s <= N; s++) { const m = new Match(g, ['TR', 'JP', 'BR', 'US'].slice(0, n).map(cc => ({ cc, players: [0, 1].map(i => ({ id: cc + i, nick: 'p', bot: true })) })), s * 7 + 1); while (!m.over) m.step(); const f = m.ranking().filter(x => x.place === 1); f.forEach(x => { w[x.k] += 1 / f.length; }); } out.push([g, w.map(x => Math.round(x / N * 100))]); } parentPort.postMessage(out); });`;
  const run = list => new Promise((ok, no) => new Worker(code, { eval: true, workerData: { list, N, url: new URL('../public/shared/games.js', import.meta.url).href } }).on('message', ok).on('error', no));
  await Promise.all([0, 1, 2, 3].map(async () => { while (queue.length) out.push(...await run([queue.shift()])); }));
  if (process.env.SHOW) console.log(out.map(x => x.join(': ')).join('\n'));
  for (const [g, w] of out) { const fair = 100 / w.length; assert.ok(w.every(v => Math.abs(v - fair) <= 20), `${g}: ${w}`); }
});
test('tombala: 200 full nights always finish with three prizes', () => {
  for (let i = 0; i < 200; i++) { const m = new Room('AAAAA', { id: '0', nick: 'h', cc: 'TR' }, { messages: ['a', 'b', 'c'], speed: 3 }); for (let k = 0; k < 8; k++) m.join({ id: String(k), nick: 'n' + k, cc: 'TR' }); m.start(0); let t = 3000;
    while (m.status === 'playing' && !m.finishing) { const e = m.tick(t); t += 3000; if (e?.done) break; for (const p of m.players.values()) { const b = Math.max(...p.cards.map(c => fullRows(c, m.drawn))); if (b && !m.prizes[b - 1]) assert.ok(m.claim(p.id, t).won); } }
    assert.ok(m.prizes.every(Boolean)); assert.equal(new Set(m.drawn).size, m.drawn.length); }
});
