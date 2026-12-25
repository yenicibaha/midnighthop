// Attacks against a throwaway local copy of the server.
import test from 'node:test';
import assert from 'node:assert/strict';
import net from 'node:net';
import { randomBytes } from 'node:crypto';
import { clean, nickname } from '../lib/moderation.js';
import { createApp } from '../server.js';
process.env.TRUST_PROXY = '1';

const boot = async t => { const app = createApp({ dbPath: ':memory:', adminToken: 'secret-admin', adsPath: '/none' }); await new Promise(r => app.server.listen(0, '127.0.0.1', r)); t.after(() => app.close()); return { app, port: app.server.address().port, base: `http://127.0.0.1:${app.server.address().port}` }; };
const client = (base, ip = '10.1.1.1') => { const c = async (route, body, headers = {}) => { const r = await fetch(`${base}/api/${route}`, { method: body === undefined ? 'GET' : 'POST', headers: { cookie: c.ck, 'x-forwarded-for': ip, 'content-type': 'application/json', ...headers }, body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body) }); c.set = r.headers.get('set-cookie') ?? c.set; c.ck = r.headers.get('set-cookie')?.split(';')[0] ?? c.ck; return { s: r.status, ...(await r.json().catch(() => ({}))) }; }; c.ck = ''; return c; };
const join = async (base, nick, cc, ip) => { const c = client(base, ip); const r = await c('join', { nick, cc, age: true }); c.id = r.me.id; return c; };
const raw = (port, text) => new Promise(ok => { const s = net.connect(port, '127.0.0.1', () => s.write(text)); let d = ''; s.on('data', x => { d += x; }); s.on('close', () => ok(d)); s.on('error', () => ok(d)); setTimeout(() => { s.destroy(); }, 1500); });
const wsHead = (port, ck, origin = `http://127.0.0.1:${port}`) => `GET /api/arena HTTP/1.1\r\nHost: 127.0.0.1:${port}\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Key: ${randomBytes(16).toString('base64')}\r\nSec-WebSocket-Version: 13\r\nOrigin: ${origin}\r\nCookie: ${ck}\r\n\r\n`;
const frame = (o, op = 1) => { const b = Buffer.isBuffer(o) ? o : Buffer.from(typeof o === 'string' ? o : JSON.stringify(o)), h = b.length < 126 ? Buffer.from([0x80 | op, 0x80 | b.length]) : Buffer.from([0x80 | op, 0x80 | 126, b.length >> 8, b.length & 255]); return Buffer.concat([h, Buffer.alloc(4), b]); };

test('filter: disguised links, contacts, insults and staff names are caught', () => {
  for (const s of ['si\u200Bktir', 's i k t i r', 'fu\u00ADck', 'ｓｐａｍ．ｃｏｍ', 'spam (dot) com', 'free bit.ly/abc', 'сunt', 't.me/abc', 'HTTPS://x.y', '+90\u200B532 111 22 33', '\u200B\u200B']) assert.throws(() => clean(s), undefined, JSON.stringify(s));
  for (const s of ['Admin', 'ADM1N', 'Moderatör'.replace('ö', 'o'), 'NewYearCup Team', '23.59 Party', '2359party', 'MidnightHop Team', 'b o t']) assert.throws(() => nickname(s), undefined, s);
  for (const s of ['👨‍👩‍👧 mutlu yıllar', 'Привет из Москвы', 'Καλή χρονιά', 'あけましておめでとう', 'a b c d', 'I am in love', 'Saat 12.30 gibi', 'Bence de. Tabii']) assert.doesNotThrow(() => clean(s), s);
  assert.ok(clean('a' + '\u0301'.repeat(80)).length < 6);
});
test('stored text can never become markup in link previews', async t => {
  const { base } = await boot(t), a = await join(base, 'A"><script>', 'TR');
  const l = await a('link', { kind: 'gift', to: '</title><script>alert(1)</script>'.slice(0, 30), text: 'hi there' }); const r = await fetch(`${base}/gift/${l.id}`), h = await r.text();
  assert.ok(!h.includes('<script>alert')); assert.ok(!/content="[^"]*"><script/.test(h)); const csp = r.headers.get('content-security-policy'); assert.match(csp, /default-src 'self'/); assert.ok(!/script-src[^;]*unsafe/.test(csp)); assert.match(csp, /frame-ancestors 'none'/);
});
test('session cookie: HttpOnly, SameSite, Secure behind HTTPS; forged and injected tokens fail', async t => {
  const { base } = await boot(t), a = client(base); await a('join', { nick: 'Ayla', cc: 'TR', age: true }, { 'x-forwarded-proto': 'https' }); assert.match(a.set, /HttpOnly/); assert.match(a.set, /SameSite=Lax/); assert.match(a.set, /Secure/);
  for (const ck of ['mh=x', "mh=' OR 1=1--", 'mh=../../x', 'mh=' + 'a'.repeat(3000)]) { const b = client(base); b.ck = ck; assert.equal((await b('me')).me, null); }
});
test('injection and odd types never reach SQL or crash the server', async t => {
  const { base } = await boot(t), a = await join(base, 'Ayla', 'TR'), odd = [null, {}, [], 1e99, -1, 'x\0y', "'; DROP TABLE users;--", '__proto__', true, { toString: 'x' }];
  const posts = ['chat', 'report', 'sky', 'draw', 'admin/wipe', 'greetings', 'posts', 'like', 'room/create', 'room/join', 'room/cards', 'room/control', 'room/claim', 'cup/checkin', 'match/answer', 'qualify/answer', 'link', 'link/answer', 'admin/hide', 'admin/ban', 'join'], keys = ['room', 'text', 'kind', 'id', 'x', 'y', 'k', 'c', 'w', 'p', 'x0', 'to', 'messages', 'speed', 'code', 'n', 'do', 'i', 'choice', 'answers', 'uid', 'nick', 'cc', 'age'];
  const jobs = []; for (const p of posts) for (const v of odd) jobs.push(a(p, Object.fromEntries(keys.map(k => [k, v]))).then(r => [p, v, r.s]));
  for (const p of ['chat', 'room', 'match', 'link', 'posts', 'guess']) for (const v of ["' OR 1=1--", '%00', '__proto__', '[]']) jobs.push(a(`${p}?id=${encodeURIComponent(v)}&room=${encodeURIComponent(v)}&code=${encodeURIComponent(v)}&cc=${encodeURIComponent(v)}&sort=${encodeURIComponent(v)}`).then(r => [p, v, r.s]));
  for (const b of ['{', '[]', 'null', '"x"', '1']) jobs.push(a('chat', b).then(r => ['raw', b, r.s]));
  const bad = (await Promise.all(jobs)).filter(x => x[2] >= 500); assert.deepEqual(bad, []); assert.equal((await a('me')).me.nick, 'Ayla');
});
test('one player cannot act for another', async t => {
  const { base } = await boot(t), a = await join(base, 'Ayla', 'TR', '10.0.0.1'), b = await join(base, 'Ken', 'JP', '10.0.0.2'), { code } = await a('room/create', { messages: ['gizli mesaj'], speed: 3 });
  for (const what of ['start', 'pause', 'reset']) assert.equal((await b('room/control', { code, do: what })).s, 403);
  assert.equal((await b('chat?room=T:' + code)).s, 403); assert.equal((await b('chat', { room: 'T:' + code, text: 'selam' })).s, 403); const v = await b('room?code=' + code); assert.ok(!JSON.stringify(v).includes('gizli')); assert.equal(v.cards, null);
  const q = await a('qualify/start', {}); assert.equal(q.q.answer, undefined); assert.equal((await b('qualify/answer', { id: q.id, i: 0, choice: 0 })).s, 409);
  const k = await a('link', { kind: 'knowme', answers: [0, 1, 2, 3, 0, 1] }), pub = await b('link?id=' + k.id); assert.equal(pub.answers, undefined);
  for (const h of [{}, { 'x-admin-token': '' }, { 'x-admin-token': 'secret-admi' }]) { assert.equal((await b('admin/ban', { uid: a.id }, h)).s, 403); assert.equal((await b('admin/hide', { kind: 'chat', id: 1 }, h)).s, 403); }
});
test('three accounts on one network cannot silence someone', async t => {
  const { base } = await boot(t), a = await join(base, 'Ayla', 'TR', '10.0.0.1'), { id } = await a('chat', { room: 'GLOBAL', text: 'merhaba' });
  for (let i = 0; i < 5; i++) await (await join(base, 'Troll' + i, 'JP', '6.6.6.6'))('report', { kind: 'chat', id }); assert.equal((await a('chat?room=GLOBAL')).messages.length, 1);
  for (const ip of ['7.0.0.1', '7.0.0.2']) await (await join(base, 'Okur', 'JP', ip))('report', { kind: 'chat', id }); assert.equal((await a('chat?room=GLOBAL')).messages.length, 0); assert.equal((await a('report', { kind: 'chat', id: 9999 })).s, 404);
});
test('floods are throttled: chat, accounts, streams, admin guesses', async t => {
  const { base } = await boot(t), a = await join(base, 'Ayla', 'TR');
  const c = await Promise.all(Array.from({ length: 12 }, (_, i) => a('chat', { room: 'GLOBAL', text: 'm' + i }))); assert.ok(c.filter(r => r.s === 429).length >= 10);
  const j = []; for (let i = 0; i < 13; i++) j.push(...await Promise.all(Array.from({ length: 50 }, () => client(base, '8.8.8.8')('join', { nick: 'Seli', cc: 'TR', age: true })))); assert.equal(j.filter(r => r.s === 429).length, 50);
  const ac = new AbortController(), keep = []; for (let i = 0; i < 15; i++) keep.push(await fetch(base + '/api/stream?ch=sky', { headers: { cookie: a.ck }, signal: ac.signal })); const st = keep.map(r => r.status); assert.equal(st.filter(s => s === 429).length, 3); ac.abort(); await new Promise(r => setTimeout(r, 100)); const again = new AbortController(); assert.equal((await fetch(base + '/api/stream?ch=sky', { headers: { cookie: a.ck }, signal: again.signal })).status, 200); again.abort();
  for (let i = 0; i < 70; i++) await a('admin/hide', { kind: 'chat', id: 1 }, { 'x-admin-token': 'g' + i }); assert.equal((await a('admin/hide', { kind: 'chat', id: 1 }, { 'x-admin-token': 'secret-admin' })).s, 403);
});
test('files outside public stay private; methods, sizes and content types are enforced', async t => {
  const { base, port } = await boot(t), a = await join(base, 'Ayla', 'TR');
  for (const p of ['/../server.js', '/..%2fserver.js', '/%2e%2e/%2e%2e/etc/passwd.txt', '/..%5cserver.js', '/shared/../../package.json', '//etc/passwd.js', '/%00.js', '/var/midnighthop.db', '/.env', '/ads.json', '/lib/arena.js']) { const r = await raw(port, `GET ${p} HTTP/1.1\r\nHost: x\r\nConnection: close\r\n\r\n`); assert.ok(!/createServer|"scripts"|root:|SQLite format|export class Arena/.test(r), p); }
  assert.equal((await a('chat', JSON.stringify({ room: 'GLOBAL', text: 'x'.repeat(20000) }))).s, 413); assert.equal((await a('chat', '{}', { 'content-type': 'text/plain' })).s, 415);
  for (const m of ['PUT', 'DELETE', 'TRACE', 'OPTIONS']) assert.match(await raw(port, `${m} /api/me HTTP/1.1\r\nHost: x\r\nConnection: close\r\n\r\n`), /^HTTP\/1.1 (405|404)/);
  const h = await raw(port, 'GET / HTTP/1.1\r\nHost: evil"><script>\r\nConnection: close\r\n\r\n'); assert.ok(!h.includes('evil"><script>'));
  assert.equal((await fetch(base + '/api/toString')).status, 404); assert.equal((await fetch(base + '/%E0%A4%A')).status, 400);
});
test('game socket: foreign sites, strangers, junk and huge frames are dropped; the server survives', async t => {
  const { app, base, port } = await boot(t), a = await join(base, 'Ayla', 'TR');
  assert.match(await raw(port, wsHead(port, a.ck, 'https://evil.example')), /^HTTP\/1.1 400/); assert.match(await raw(port, wsHead(port, 'mh=x')), /^HTTP\/1.1 401/);
  const open = who => new Promise(ok => { const s = net.connect(port, '127.0.0.1', () => s.write(wsHead(port, who.ck))); s.data = ''; s.on('error', () => {}); s.once('data', () => ok(s)); s.on('data', d => { s.data += d; }); s.gone = new Promise(r => s.on('close', r)); });
  for (const junk of [Buffer.from([0x81, 0xff, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0]), frame('x'.repeat(4000)), frame('{oops'), Buffer.from([0x01, 0x80, 0, 0, 0, 0]), randomBytes(300)]) { const u = await join(base, 'Test', 'JP'), s = await open(u); s.write(junk); assert.ok(await Promise.race([s.gone.then(() => true), new Promise(r => setTimeout(r, 1200, s.destroyed || 'open'))])); s.destroy(); }
  const s = await open(a); for (const m of [{ t: '__proto__' }, { t: 'join', code: {} }, { t: 'i', x: 'NaN', y: {} }, { t: 'game', g: 'x' }, { t: 'go' }, [], { t: 'join', game: 'constructor', priv: 1 }, { t: 'game', g: '__proto__' }, { t: 'go' }, { t: 'i', x: 1e308, y: -1e308, a: 9 }]) s.write(frame(m)); for (let i = 0; i < 3000; i++) s.write(frame({ t: 'i', x: 1, y: 0, a: 1 }));
  await new Promise(r => setTimeout(r, 600)); assert.equal((await a('me')).me.nick, 'Ayla'); for (const r of app.arena.rooms.values()) assert.ok(!r.match || r.match.ps.every(p => Number.isFinite(p.x + p.y)));
  assert.equal((await a('admin/ban', { uid: a.id }, { 'x-admin-token': 'secret-admin', 'x-forwarded-for': '10.9.9.9' })).s, 200); assert.ok(await Promise.race([s.gone.then(() => true), new Promise(r => setTimeout(r, 1500, false))]), 'banned player is disconnected'); assert.equal((await a('chat', { room: 'GLOBAL', text: 'hi' })).s, 403);
});
test('forget removes every trace of the account', async t => {
  const { app, base } = await boot(t), a = await join(base, 'Silinecek', 'TR'); await a('chat', { room: 'TR', text: 'selam' }); await a('greetings', { to: 'JP', text: 'selam' }); await a('posts', { kind: 'event', text: 'meydanda konser' }); await a('link', { kind: 'gift', to: 'Ali', text: 'selam' }); await a('forget', {});
  for (const tb of ['users', 'chat', 'greetings', 'posts', 'links']) assert.ok(!JSON.stringify(app.db.all(`SELECT * FROM ${tb}`)).includes('Silinecek'), tb);
});
test('campaign counts: only totals, bounded, admin only', async t => {
  const { app, base } = await boot(t), a = client(base, '10.7.7.7'); await a('visit', { src: 'tt-chain' }); await a('visit', { src: '<script>' }); await a('join', { nick: 'Ayla', cc: 'TR', age: true, src: 'tt-chain' });
  assert.equal((await a('admin/stats')).s, 403); const { sources } = await a('admin/stats', undefined, { 'x-admin-token': 'secret-admin' }), r = sources.find(x => x.src === 'tt-chain'); assert.equal(r.visits, 1); assert.equal(r.joins, 1); assert.ok(sources.every(x => /^[a-z0-9-]+$/.test(x.src)));
  for (let i = 0; i < 260; i++) await client(base, '3.3.3.' + i % 250)('visit', { src: 'x' + i }); assert.ok(app.db.get('SELECT count(*) n FROM sources').n <= 202);
});
test('match chat is not readable or writable from outside', async t => {
  const { app, base } = await boot(t), a = await join(base, 'Ayla', 'TR'); app.db.run('INSERT INTO chat(room,uid,nick,cc,text,t) VALUES(?,?,?,?,?,?)', 'M:ABCDE:TR', 'x', 'Ken', 'JP', 'takim sirri', Date.now());
  for (const r of ['M:ABCDE:TR', 'M:ABCDE', 'm:abcde:tr']) { const g = await a('chat?room=' + encodeURIComponent(r)); assert.ok(g.s >= 400, r); assert.ok(!JSON.stringify(g).includes('sirri')); assert.ok((await a('chat', { room: r, text: 'selam' })).s >= 400); assert.ok(!(await (await fetch(base + '/api/stream?ch=' + encodeURIComponent('chat:' + r), { headers: { cookie: a.ck }, signal: AbortSignal.timeout(400) })).text().catch(() => '')).includes('sirri')); }
});
