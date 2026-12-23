// Crews of friends, duels, country matchmaking, reconnecting and match chat, without a network.
import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { Arena } from '../lib/arena.js';
import { NAMES } from '../public/shared/games.js';

const setup = (t, o = {}) => { const saved = [], results = [], A = new Arena({ lobby: 1e9, onChat: (room, u, text) => saved.push([room, u.id, text]), onResult: r => results.push(r), ...o }); clearInterval(A.timer); t.after(() => A.close()); return { A, saved, results }; };
const player = (A, nick, cc, id = randomUUID()) => { const box = [], ws = { send: s => box.push(typeof s === 'string' ? JSON.parse(s) : s), close: () => { ws.shut = true; ws.onclose?.(); }, behind: false }; A.connect(ws, { id, nick, cc }); return { id, nick, cc, ws, box, say: m => ws.onmessage(m), last: k => box.findLast(m => m.t === k), all: k => box.filter(m => m.t === k), get team() { const m = this.last('start'); return m.ps.find(p => p.id === id)?.team; } }; };
const crew = (A, mode, ...p) => { p[0].say({ t: 'join', game: 'chain', priv: true, mode }); const code = p[0].last('lobby').code; for (const x of p.slice(1)) x.say({ t: 'join', code }); return code; };
const end = r => { r.match.over = true; }, room = (A, p) => A.socks.get(p.id).room;

test('crew: friends from any country are one team, rivals are bots', t => {
  const { A } = setup(t), p = ['TR', 'DE', 'JP'].map((cc, i) => player(A, 'P' + i, cc)); crew(A, 'crew', ...p); p[1].say({ t: 'go' }); assert.equal(p[1].last('start'), undefined, 'only the host starts');
  p[0].say({ t: 'go' }); const m = p[0].last('start'); assert.deepEqual(p.map(x => x.team), [0, 0, 0]); assert.ok(m.ps.filter(q => q.team > 0).every(q => q.bot)); assert.deepEqual(m.ps.filter(q => !q.bot).map(q => q.cc), ['TR', 'DE', 'JP']); assert.equal(m.teams[0].crew, 'P0'); assert.ok(m.teams.length > 1); assert.equal(m.ranked, false);
});
test('crew: bot rivals never carry the flag of anyone in the crew', t => {
  const { A } = setup(t), ccs = ['BR', 'TR', 'JP', 'DE'], p = ccs.map((cc, i) => player(A, 'P' + i, cc)); crew(A, 'crew', ...p);
  for (let i = 0; i < 60; i++) { p[0].say({ t: 'go' }); const m = p[0].last('start'); assert.ok(m.teams.length > 1); assert.ok(m.ps.filter(q => q.team > 0).every(q => q.cc && !ccs.includes(q.cc))); A.finish(room(A, p[0])); }
});
test('crew: a full team is four, the fifth is told so, and every game seats a crew together', t => {
  const { A } = setup(t), p = Array.from({ length: 5 }, (_, i) => player(A, 'P' + i, 'TR')); crew(A, 'crew', ...p); assert.equal(p[4].last('err').e, 'full');
  for (const g of NAMES) { p[0].say({ t: 'game', g }); p[0].say({ t: 'go' }); assert.deepEqual(p.slice(0, 4).map(x => x.team), [0, 0, 0, 0], g); const r = room(A, p[0]); A.finish(r); assert.equal(r.phase, 'lobby'); }
});
test('versus: players choose sides, a full side stays full, an empty side is bots', t => {
  const { A } = setup(t), a = player(A, 'A', 'TR'), b = player(A, 'B', 'TR'); crew(A, 'vs', a, b); a.say({ t: 'go' }); assert.notEqual(a.team, b.team); A.finish(room(A, a));
  b.say({ t: 'side', s: 0 }); a.say({ t: 'go' }); assert.equal(a.team, b.team); assert.ok(a.last('start').ps.filter(q => q.team !== a.team).every(q => q.bot)); A.finish(room(A, a));
  for (const s of [9, -1, '0', null, {}]) b.say({ t: 'side', s }); assert.equal(b.last('lobby').ps[1].side, 0);
});
test('countries: strangers from one country share a team; points only for real country matches', t => {
  const { A, results } = setup(t), p = [['Ayla', 'TR'], ['Can', 'TR'], ['Ken', 'JP']].map(x => player(A, ...x)); for (const x of p) x.say({ t: 'join', game: 'sumo' });
  const r = room(A, p[0]); assert.ok(p.every(x => room(A, x) === r)); A.start(r); assert.equal(p[0].team, p[1].team); assert.notEqual(p[0].team, p[2].team); assert.equal(p[0].last('start').ranked, true); A.finish(r); assert.deepEqual(results[0].map(x => x.cc).sort(), ['JP', 'TR']); assert.equal(A.rooms.size, 0);
});
test('crew finds rivals: it stays one team beside its own country, earns no points and comes home', t => {
  const { A, results } = setup(t), s = [['Ali', 'TR'], ['Ken', 'JP']].map(x => player(A, ...x)); for (const x of s) x.say({ t: 'join', game: 'chain' });
  const c = [['Ece', 'TR'], ['Mia', 'DE']].map(x => player(A, ...x)), code = crew(A, 'crew', ...c), home = room(A, c[0]); c[1].say({ t: 'find' }); assert.equal(room(A, c[0]), home); c[0].say({ t: 'find' });
  const r = room(A, s[0]); assert.ok(c.every(x => room(A, x) === r)); assert.equal(c[1].last('crew').code, code); assert.ok(!JSON.stringify(s.map(x => x.box)).includes(code.length ? `"code":"${code}"` : ''), 'strangers never see the room code');
  A.start(r); assert.equal(c[0].team, c[1].team); assert.equal(new Set([c[0], ...s].map(x => x.team)).size, 3); assert.equal(c[0].last('start').ranked, true); A.finish(r); assert.ok(results[0].every(x => !x.crew)); assert.equal(results[0].length, 2);
  assert.ok(c.every(x => room(A, x) === home)); assert.equal(c[1].last('lobby').code, code); assert.equal(home.phase, 'lobby'); assert.equal(A.rooms.size, 1);
  c[0].say({ t: 'find' }); assert.notEqual(room(A, c[0]), home); c[0].say({ t: 'back' }); assert.equal(room(A, c[1]), home); assert.equal(A.rooms.size, 1);
});
test('a late friend waits in the crew room, and rooms never leak', t => {
  const { A } = setup(t), c = [['Ece', 'TR'], ['Mia', 'DE'], ['Leo', 'IT']].map(x => player(A, ...x)), code = crew(A, 'crew', c[0], c[1]); c[0].say({ t: 'find' }); const r = room(A, c[0]); A.start(r);
  c[2].say({ t: 'join', code }); assert.equal(c[2].last('lobby').away, true); assert.equal(c[2].last('start'), undefined); A.finish(r); assert.equal(c[2].last('lobby').ps.length, 3); assert.equal(c[2].last('lobby').away, false);
  c[0].ws.close(); assert.notEqual(c[1].last('lobby').host, c[0].id); c[1].say({ t: 'find' }); c[2].ws.close(); c[1].ws.close(); assert.equal(A.rooms.size, 0); assert.equal(A.socks.size, 0);
});
test('a dropped player gets the same ball back', t => {
  const { A } = setup(t), a = player(A, 'A', 'TR'), b = player(A, 'B', 'DE'), code = crew(A, 'crew', a, b); a.say({ t: 'go' }); const r = room(A, a), ball = r.match.ps.find(q => q.id === b.id); b.ws.close(); assert.equal(ball.bot, true);
  const b2 = player(A, 'B', 'DE', b.id); b2.say({ t: 'join', code, back: 1 }); assert.equal(b2.team, 0); assert.equal(ball.bot, false); assert.equal(r.members.size, 2);
  A.finish(r); a.say({ t: 'find' }); const q = room(A, a); A.start(q); b2.ws.close(); const b3 = player(A, 'B', 'DE', b.id); b3.say({ t: 'join', code, back: 1 }); assert.equal(room(A, b3), q); assert.equal(b3.team, a.team); A.finish(q); assert.equal(room(A, b3), room(A, a)); assert.equal(b3.last('lobby').code, code);
});
test('chat: team words stay in the team, match words reach the match', t => {
  const { A, saved } = setup(t), p = [['Ayla', 'TR'], ['Can', 'TR'], ['Ken', 'JP'], ['Out', 'TR']].map(x => player(A, ...x)); for (const x of p.slice(0, 3)) x.say({ t: 'join', game: 'sumo' }); p[3].say({ t: 'join', game: 'tug' });
  p[0].say({ t: 'c', to: 'team', text: 'sola gel' }); assert.deepEqual(p.map(x => x.all('c').length), [1, 1, 0, 0], 'already in the lobby'); A.start(room(A, p[0]));
  p[1].say({ t: 'c', to: 'team', text: 'geldim' }); assert.deepEqual(p.map(x => x.all('c').length), [2, 2, 0, 0]); p[2].say({ t: 'c', to: 'all', text: 'good luck' }); assert.deepEqual(p.map(x => x.all('c').length), [3, 3, 1, 0]);
  assert.ok(saved.every(([r]) => r.startsWith('M:'))); p[0].say({ t: 'c', to: 'team', q: 0 }); assert.equal(p[1].last('c').m.q, 0); assert.equal(saved.length, 3, 'phrases are not stored'); p[2].say({ t: 'c', to: 'nonsense', q: 99, text: '' }); assert.equal(p[0].all('c').length, 4);
  const w = player(A, 'Yok', 'TR'); w.say({ t: 'c', to: 'all', text: 'hello' }); assert.equal(w.all('c').length, 0);
});
test('chat: crew words stay in the crew even in a public match', t => {
  const { A } = setup(t), s = player(A, 'Ali', 'TR'); s.say({ t: 'join', game: 'chain' }); const c = [['Ece', 'TR'], ['Mia', 'DE']].map(x => player(A, ...x)); crew(A, 'crew', ...c); c[0].say({ t: 'find' }); assert.equal(room(A, s), room(A, c[0])); A.start(room(A, s));
  c[0].say({ t: 'c', to: 'team', text: 'atla' }); assert.equal(c[1].all('c').length, 1); assert.equal(s.all('c').length, 0); s.say({ t: 'c', to: 'team', text: 'kimse yok mu' }); assert.equal(c[0].all('c').length, 1);
});
test('chat: the filter, the speed limit and hidden messages apply inside a match', t => {
  const { A, saved } = setup(t), a = player(A, 'A', 'TR'), b = player(A, 'B', 'DE'); crew(A, 'crew', a, b);
  for (const text of ['t.me/abc', '0532 111 22 33', 's i k t i r', '', 'x'.repeat(400), null, {}, 7]) a.say({ t: 'c', to: 'team', text }); assert.equal(b.all('c').length, saved.length); assert.ok(!JSON.stringify(b.box).includes('t.me')); assert.match(a.last('no').e, /^mod_/);
  const n = b.all('c').length; for (let i = 0; i < 12; i++) a.say({ t: 'c', to: 'team', text: 'mesaj ' + i }); assert.ok(b.all('c').length - n <= 3); assert.equal(a.last('no').e, 'slow'); A.hide(1); assert.equal(b.last('ch').id, 1);
});

// --- no friend around: real people first ---
const seek = (p, game, not) => p.say({ t: 'join', rand: 1, game, not }), due = (A, p) => { const r = room(A, p); A.due(r); return room(A, p); };
test('random: two strangers waiting for a game become one team, from any country', t => {
  const { A } = setup(t), a = player(A, 'Ada', 'TR'), b = player(A, 'Ken', 'JP'); seek(a, 'chain'); assert.equal(a.last('lobby').open, true); assert.ok(a.last('lobby').left > 0); seek(b, 'chain');
  assert.equal(room(A, a), room(A, b)); assert.equal(a.last('lobby').ps.length, 2); const pub = due(A, a); assert.equal(pub.priv, false, 'a pair looks for human rivals'); A.start(pub); assert.equal(a.team, b.team); A.finish(pub);
  assert.equal(room(A, a), room(A, b)); assert.equal(a.last('lobby').open, false, 'the pair keeps its room'); const c = player(A, 'New', 'DE'); seek(c, 'chain'); assert.notEqual(room(A, c), room(A, a));
});
test('random: the chosen game first, then anyone who waits in another game', t => {
  const { A } = setup(t), a = player(A, 'A', 'TR'), b = player(A, 'B', 'BR'), c = player(A, 'C', 'JP'), d = player(A, 'D', 'DE'); seek(a, 'tug'); seek(b, 'sumo', [a.id]); assert.notEqual(room(A, a), room(A, b));
  seek(c, 'sumo'); assert.equal(room(A, c), room(A, b), 'same game wins'); seek(d, 'zone', [b.id]); assert.equal(room(A, d), room(A, a), 'people beat the chosen game'); assert.equal(d.last('lobby').game, 'tug');
});
test('random: nobody there means bots, and a late human takes the bot’s place', t => {
  const { A } = setup(t), a = player(A, 'A', 'TR'); seek(a, 'chain'); const r = due(A, a); assert.equal(r.phase, 'play'); assert.equal(a.last('start').ps.filter(q => !q.bot).length, 1); const n = r.match.ps.length;
  const b = player(A, 'Mia', 'DE'); seek(b, 'sumo'); assert.equal(room(A, b), r); assert.equal(b.team, 0); assert.equal(r.match.ps.length, n); assert.equal(a.last('in').nick, 'Mia'); assert.equal(a.last('start').ps.filter(q => !q.bot).length, 2); assert.equal(a.last('start').ps.find(q => q.id === b.id).cc, 'DE'); assert.equal(b.last('crew').code, r.code);
  b.say({ t: 'i', x: 1, y: 0, a: 1 }); assert.equal(r.match.ps.find(q => q.id === b.id).in.x, 1); const c = player(A, 'C', 'JP'); seek(c, 'chain'); assert.notEqual(room(A, c), r, 'no bot left on that team'); A.finish(r); assert.equal(b.last('lobby').ps.length, 2);
});
test('random: a match near its end is not joined, and one player joins waiting humans', t => {
  const { A } = setup(t), a = player(A, 'A', 'TR'); seek(a, 'chain'); const r = due(A, a); r.match.t = 90; const b = player(A, 'B', 'JP'); seek(b, 'chain'); assert.notEqual(room(A, b), r);
  const s = player(A, 'S', 'BR'); s.say({ t: 'join', game: 'chain' }); assert.equal(due(A, b), room(A, s), 'human rivals before bots');
});
test('random: blocked people never meet, in either direction, and friends’ rooms stay closed', t => {
  const { A } = setup(t), a = player(A, 'A', 'TR'), b = player(A, 'B', 'JP'); seek(a, 'chain', [b.id]); seek(b, 'chain'); assert.notEqual(room(A, a), room(A, b)); a.say({ t: 'leave' }); a.say({ t: 'join', game: 'chain', priv: true, mode: 'crew' }); const c = player(A, 'C', 'DE'); seek(c, 'chain', [b.id]); assert.notEqual(room(A, c), room(A, a));
  for (const not of [null, 'x', 5, {}, [{}], Array(5000).fill('z')]) { c.say({ t: 'leave' }); seek(c, 'chain', not); assert.ok(room(A, c)); } for (const p of [a, b, c]) p.ws.close(); assert.equal(A.rooms.size, 0);
});
test('random: when the partner leaves the wait starts again, and one timer starts one match', t => {
  const { A } = setup(t, { lobby: 50 }), a = player(A, 'A', 'TR'), b = player(A, 'B', 'JP'); seek(a, 'sumo'); seek(b, 'sumo'); const r = room(A, a), at = r.at; b.ws.close(); assert.ok(r.at > at); assert.equal(a.last('lobby').ps.length, 1);
  r.at = 1; A.tick(); assert.equal(r.phase, 'play'); A.finish(r); assert.equal(r.at, null); const n = a.all('start').length; A.tick(); A.tick(); assert.equal(a.all('start').length, n); assert.equal(r.phase, 'lobby');
});
