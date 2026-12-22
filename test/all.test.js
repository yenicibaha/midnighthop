import test from 'node:test';
import assert from 'node:assert/strict';
import { midnight, targetYear, isCountry } from '../lib/geo.js';
import { makeCard, fullRows, Room } from '../lib/tombala.js';
import { makeQuestions, QUESTION_MS } from '../lib/questions.js';
import { Cup, ROUNDS } from '../lib/cup.js';
import { clean } from '../lib/moderation.js';
import { createApp } from '../server.js';
import { Match, NAMES, GAMES } from '../public/shared/games.js';
import { makeTeams } from '../lib/arena.js';

test('midnights match known UTC offsets', () => {
  const at = (cc, iso) => assert.equal(new Date(midnight(cc, 2027)).toISOString(), iso + ':00.000Z', cc);
  at('TR', '2026-12-31T21:00'); at('KI', '2026-12-31T10:00'); at('NZ', '2026-12-31T11:00'); at('US', '2027-01-01T05:00'); at('IN', '2026-12-31T18:30'); at('AU', '2026-12-31T13:00');
  assert.equal(targetYear(Date.UTC(2026, 11, 22)), 2027); assert.equal(targetYear(Date.UTC(2027, 0, 2)), 2027);
  assert.ok(!isCountry('__proto__') && !isCountry('XX'));
});
test('tombala cards are always valid', () => {
  for (let i = 0; i < 500; i++) {
    const c = makeCard(), all = c.flat().filter(Boolean);
    assert.ok(c.every(r => r.filter(Boolean).length === 5)); assert.equal(new Set(all).size, 15);
    for (let k = 0; k < 9; k++) { const col = c.map(r => r[k]).filter(Boolean); assert.ok(col.length); assert.deepEqual(col, [...col].sort((a, b) => a - b)); assert.ok(col.every(n => (n === 90 ? 8 : Math.floor(n / 10)) === k)); }
  }
});
test('claims: false claim locks, ties share, late claims lose', () => {
  const r = new Room('AAAAA', { id: 'a', nick: 'A', cc: 'TR' }, { messages: ['dishes', '', ''] });
  for (const id of ['a', 'b', 'c']) r.join({ id, nick: id, cc: 'TR' });
  r.start(0); assert.equal(r.claim('a').error, 'false'); assert.equal(r.claim('a').error, 'locked');
  const p = r.players; p.get('b').cards = p.get('c').cards = p.get('a').cards; r.drawn = p.get('a').cards[0][0].filter(Boolean);
  assert.equal(fullRows(p.get('a').cards[0], r.drawn), 1);
  assert.deepEqual(r.claim('a').won, [0]); assert.deepEqual(r.claim('b').won, [0]); assert.equal(r.claim('a').error, 'taken');
  r.drawn.push(0); assert.equal(r.claim('c').error, 'taken'); assert.equal(r.view('c').prizes[0].msg, 'dishes');
});
test('questions have four distinct options', () => {
  for (const q of makeQuestions(200)) { assert.equal(q.options.length, 4); assert.equal(new Set(q.options.map(o => o[1])).size, 4); assert.ok(q.answer >= 0 && q.answer < 4); }
});
test('moderation', () => {
  for (const s of ['visit spam.com', 'call +90 532 111 22 33', 'a@b.co', 'S1KT1R git', '']) assert.throws(() => clean(s), undefined, s);
  for (const s of ['Mutlu yıllar 2027!', 'grape harvest', 'Scunthorpe', 'therapist', '10 9 8 7 6']) assert.equal(clean(s), s);
});
test('cup: starters first, equal sides, substitute replaces an absent player', () => {
  const sq = { TR: Array.from({ length: 7 }, (_, i) => ({ id: 't' + i, nick: 't' + i })), JP: Array.from({ length: 5 }, (_, i) => ({ id: 'j' + i, nick: 'j' + i })) };
  const results = [], cup = new Cup({ interval: 60000, squad: c => sq[c] ?? [], emit() {}, onResult: (...a) => results.push(a), t: 0 });
  assert.equal(cup.checkin({ id: 'zz', cc: 'TR' }), false);
  for (const cc in sq) for (const p of [...sq[cc]].reverse()) cup.checkin({ ...p, cc });
  cup.tick(60000); const m = [...cup.matches.values()][0], tr = m.sides.find(s => s.cc === 'TR');
  assert.deepEqual(tr.lineup.map(p => p.id), ['t0', 't1', 't2', 't3', 't4']); assert.equal(tr.bench.length, 2);
  let t = 60000;
  for (let i = 0; i < ROUNDS; i++) {
    t = m.until; cup.tick(t); assert.equal(m.phase, 'question'); assert.equal(cup.view(m).answer, null);
    for (const p of tr.lineup) if (p.id !== 't0') assert.ok(cup.answer(m.id, p.id, i, m.qs[i].answer, t + 1000));
    assert.equal(cup.answer(m.id, 't1', i, 0, t + 1001), false); assert.equal(cup.answer(m.id, 'stranger', i, 0, t), false);
    t = m.until; cup.tick(t); if (i === 1) assert.equal(tr.lineup[0].id, 't5');
  }
  cup.tick(m.until); assert.equal(m.phase, 'done'); assert.equal(results.length, 1); assert.ok(tr.score > 0);
});

test('HTTP API end to end', async t => {
  process.env.TRUST_PROXY = '1';
  const app = createApp({ dbPath: ':memory:', adminToken: 'x', adsPath: '/none' }); await new Promise(r => app.server.listen(0, r)); t.after(() => app.close());
  const base = `http://localhost:${app.server.address().port}`;
  const client = () => { let ck = ''; return async (route, body, headers = {}) => {
    const r = await fetch(`${base}/api/${route}`, { method: body ? 'POST' : 'GET', headers: { cookie: ck, 'content-type': 'application/json', ...headers }, body: body && JSON.stringify(body) });
    ck = r.headers.get('set-cookie')?.split(';')[0] ?? ck; return { s: r.status, ...(await r.json()) }; }; };
  const a = client(), b = client(), c = client(), d = client();
  assert.equal((await a('chat', { room: 'GLOBAL', text: 'x' })).s, 401);
  assert.equal((await a('join', { nick: 'Ayşe', cc: 'TR' })).error, 'age');
  await a('join', { nick: 'Ayşe', cc: 'TR', age: true }); await b('join', { nick: 'Ken', cc: 'JP', age: true }); await c('join', { nick: 'Cem', cc: 'TR', age: true }); await d('join', { nick: 'Dan', cc: 'US', age: true });
  const { id } = await a('chat', { room: 'TR', text: 'selam' }); assert.equal((await b('chat?room=TR')).messages.length, 1);
  for (const [x, ip] of [[b, 1], [b, 1], [c, 2], [d, 2]]) await x('report', { kind: 'chat', id }, { 'x-forwarded-for': '10.0.0.' + ip }); assert.equal((await b('chat?room=TR')).messages.length, 1);
  await d('report', { kind: 'chat', id }, { 'x-forwarded-for': '10.0.0.3' }); assert.equal((await b('chat?room=TR')).messages.length, 0);
  const g = await a('greetings', { to: 'JP', text: 'Hello Japan' }); assert.equal(g.s, 200); assert.equal((await b('greetings')).sealed + (await b('greetings')).open.length, 1);
  const { code } = await a('room/create', { messages: ['Bulaşıklar sende'], speed: 3 });
  assert.equal((await b('chat?room=T:' + code)).s, 403); assert.equal((await b('room/join', { code })).cards.length, 1); assert.equal((await b('room/control', { code, do: 'start' })).s, 403);
  assert.equal((await b('room?code=' + code)).prizes[0], null); assert.equal((await a('room/control', { code, do: 'start' })).status, 'playing');
  let q = await a('qualify/start', {}); const qid = q.id; for (let i = 0; i < 10; i++) q = await a('qualify/answer', { id: qid, i, choice: 0 }); assert.ok(q.done); assert.equal(q.rank, 1);
  assert.equal((await a('join', { nick: 'Ayşe', cc: 'US', age: true })).error, 'locked');
  assert.equal((await a('cup/checkin', {})).s, 200); assert.equal((await b('cup/checkin', {})).s, 403);
  const k = await a('link', { kind: 'knowme', answers: [0, 1, 2, 3, 0, 1] }); assert.equal((await b('link?id=' + k.id)).answers, undefined); assert.equal((await b('link/answer', { id: k.id, answers: [0, 1, 2, 3, 0, 0] })).score, 5);
  const post = await a('posts', { kind: 'tradition', text: 'We smash a pomegranate' }); await b('like', { id: post.id }); assert.equal((await b('posts?sort=top')).posts[0].likes, 1);
  assert.equal((await a('admin/hide', { kind: 'post', id: post.id })).s, 403); assert.equal((await a('admin/hide', { kind: 'post', id: post.id }, { 'x-admin-token': 'x' })).s, 200);
  await a('link', { kind: 'gift', to: '<img src=x>', text: 'hi there' }).then(async l => { const h = await (await fetch(`${base}/gift/${l.id}`)).text(); assert.ok(!h.includes('<img src=x>')); });
  for (const p of ['/..%2fserver.js', '/%2e%2e/package.json']) assert.ok(!(await (await fetch(base + p)).text()).includes('createServer'));
  assert.equal((await a('forget', {})).s, 200); assert.equal((await a('me')).me, null);
});

const bots = (n, size) => ['TR', 'JP', 'BR', 'US'].slice(0, n).map(cc => ({ cc, players: Array.from({ length: size }, (_, i) => ({ id: cc + i, nick: 'b', bot: true })) }));
test('arena: every game ends on time with finite positions and a winner table', () => {
  assert.equal(NAMES.length, 15);
  for (const g of NAMES) { const m = new Match(g, bots(GAMES[g].teams, 2), 7); while (!m.over) { m.step(); assert.ok(m.t <= GAMES[g].secs + 1); } assert.ok(m.ps.every(p => Number.isFinite(p.x + p.y + p.vx + p.vy)), g); assert.ok(m.score.some(s => s > 0) || g === 'hockey', g); assert.equal(m.ranking()[0].place, 1); }
});
test('arena: chained courses can be finished by 1, 2 and 4 balls', () => {
  for (const size of [1, 2, 4]) for (const seed of [1, 2, 3]) { for (const g of ['chain', 'bridge']) { const m = new Match(g, bots(1, size), seed); while (!m.over) m.step(); assert.ok(m.score[0] > 100, `${g} size ${size} seed ${seed}: ${m.score[0]}`); } }
});
test('arena: teams follow nationality, sides are equal, bots are labelled', () => {
  const u = (id, cc) => ({ id, nick: id, cc }), T = makeTeams([u('a', 'TR'), u('b', 'TR'), u('c', 'TR'), u('d', 'JP')], 4, false);
  assert.deepEqual(T.slice(0, 2).map(t => t.cc), ['TR', 'JP']); assert.ok(T.every(t => t.players.length === 3)); assert.ok(T.flatMap(t => t.players).every(p => p.bot === p.id.startsWith('bot:')));
  const D = makeTeams([u('a', 'TR'), u('b', 'TR'), u('c', 'TR')], 4, true); assert.deepEqual(D.map(t => t.cc + t.tag), ['TRA', 'TRB']); assert.equal(D[0].players.length, D[1].players.length);
});

test('client prediction lands where the server does', async () => {
  const { Match, predict } = await import('../public/shared/games.js');
  for (const g of ['slope', 'gifts', 'climb', 'sled', 'melt']) {
    const m = new Match(g, [{ cc: 'TR', players: [{ id: 1, bot: false }] }], 5), p = m.ps[0], N = 8, log = [], st = []; p.bot = false; let worst = 0;
    for (let i = 0; i < 240 && !m.over; i++) {
      const inp = { x: Math.cos(i / 40), y: Math.sin(i / 55), a: i % 70 === 30 ? 1 : 0 }, l = Math.max(1, Math.hypot(inp.x, inp.y)); inp.x /= l; inp.y /= l; log.push(inp);
      if (i >= N && !(p.out > 0)) { const s = st[i - N], q = predict({ ...m.world(), st: m.st }, s.k, log.slice(i - N, i), s.t); worst = Math.max(worst, Math.hypot(q.x - p.x, q.y - p.y, q.h - p.h)); }
      p.in = { x: inp.x, y: inp.y }; if (inp.a) p.tap = 1; st[i] = { k: m.mine(p), t: m.t }; m.step();
    }
    assert.ok(worst < 12, `${g}: off by ${worst.toFixed(1)}`);
  }
});
