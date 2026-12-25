// Draw War rules and the per-country firework counter.
import test from 'node:test';
import assert from 'node:assert/strict';
import { inflateSync } from 'node:zlib';
import { openStore } from '../lib/store.js';
import { gzipSync } from 'node:zlib';
import { Canvas, W, H, T, INK } from '../lib/canvas.js';
import { createApp } from '../server.js';
const A = { id: 'a', cc: 'TR' }, B = { id: 'b', cc: 'JP' }, px = (C, x, y) => C.tile(Math.floor(y / T) * W / T + Math.floor(x / T)).c[y % T * T + x % T];
const setup = () => { let t = 1e6; const db = openStore(':memory:'), out = [], C = new Canvas({ db, emit: (_, m) => out.push(m), clock: () => t }); return { db, out, C, go: ms => { t += ms; } }; };
const read = (img, w, x, y) => { const z = img.subarray(img.indexOf('IDAT') + 4, img.indexOf('IEND') - 8), b = inflateSync(z)[y * (w / 2 + 1) + 1 + (x >> 1)]; return x % 2 ? b & 15 : b >> 4; };
const seen = (C, x, y) => read(C.image, W / 5, Math.floor(x / 5), Math.floor(y / 5));
test('a turn is four seconds, once a minute, with an ink cap', () => {
  const { C, go } = setup(); assert.deepEqual(C.me('a'), { left: 0, wait: 0 }); assert.deepEqual(C.draw(A, 5, 14, [100, 100, 200, 150]), { left: 4000, wait: 60000 });
  go(3900); assert.ok(C.draw(A, 6, 14, [1, 1])); go(2000); assert.equal(C.draw(A, 6, 14, [2, 2]), null); assert.ok(C.draw(B, 7, 6, [9, 9]), 'others have their own clock');
  go(54000); assert.equal(C.draw(A, 6, 14, [2, 2]), null); go(200); const far = Math.floor(INK / 60) - 100, p = [0, 0]; for (let l = 0; l < far; l += 1900) p.push(p.at(-2) ? 0 : 1900, 0); assert.ok(C.draw(A, 6, 60, p)); assert.equal(C.draw(A, 6, 60, [0, 0, 1900, 0, 0, 0, 1900, 0]), null);
});
test('lines are solid and round, later ink wins, the eraser clears, edges are safe', () => {
  const { C } = setup(); C.draw(A, 5, 30, [100, 100, 400, 300]); for (let k = 0; k <= 1; k += .01) assert.equal(px(C, Math.round(100 + 300 * k), Math.round(100 + 200 * k)), 5);
  assert.equal(px(C, 100, 86), 5); assert.equal(px(C, 100, 80), 0); const before = C.top()[0].n; C.draw(B, 10, 60, [250, 200]); assert.equal(px(C, 250, 200), 10); assert.ok(C.top().find(r => r.cc === 'TR').n < before);
  C.draw(B, 0, 60, [250, 200]); assert.equal(px(C, 250, 200), 0); assert.ok(!C.top().some(r => r.cc === 'JP')); C.draw(B, 3, 14, [0, 0, W - 1, H - 1]); let n = 0; for (const t of C.tiles.values()) for (const a of t.by) if (a && C.artists[a].cc === 'JP') n++; assert.equal(C.top().find(r => r.cc === 'JP').n, n);
});
test('newcomers get picture plus later strokes; it survives a restart; bans and wipes clear it', async () => {
  const { C, db, out, go } = setup(); C.draw(A, 4, 14, [500, 500]); C.flush(); C.flush(); assert.equal(out.length, 1); assert.deepEqual(out[0].s, [[4, 14, [500, 500]]]); assert.deepEqual(Object.keys(out[0].n), ['TR']);
  assert.equal(C.state().log.length, 1); assert.equal(seen(C, 500, 500), 0); go(3500); C.draw(B, 10, 14, [801, 600]); C.state(); while (C.busy) await new Promise(r => setTimeout(r, 5)); assert.equal(seen(C, 500, 500), 4); assert.equal(seen(C, 801, 600), 10); go(6000); C.trim(); assert.equal(C.state().log.length, 0);
  C.close(); const D = new Canvas({ db }); assert.deepEqual(D.top(), C.top()); assert.equal(px(D, 801, 600), 10); assert.equal(seen(D, 500, 500), 4); D.erase('a'); assert.equal(px(D, 500, 500), 0); assert.equal(px(D, 801, 600), 10); D.wipe(700, 500, 900, 700); assert.deepEqual(D.top(), []);
  D.forget('b'); assert.equal(db.get('SELECT count(*) n FROM artists WHERE uid=?', 'b').n, 0);
});
test('strokes cross tiles, tile pictures match, unused tiles leave memory and come back', async () => {
  const { C, go } = setup(); C.draw(A, 4, 30, [T - 40, T - 40, T + 40, T + 40]); for (const d of [-30, -1, 0, 1, 30]) assert.equal(px(C, T + d, T + d), 4); assert.equal(C.tiles.size, 4); const im = C.picture(12); assert.equal(read(im.png, T, 10, 10), 4); assert.equal(read(im.png, T, 500, 500), 0); assert.equal(C.picture(40), null); assert.equal(C.who(T, T).uid, 'a');
  go(20000); C.flush(); while (C.saving) await new Promise(r => setTimeout(r, 5)); go(1000); for (let i = 20; i < 70; i++) C.tile(i); C.flush(); assert.equal(C.tiles.size, 32); assert.ok(!C.tiles.has(12)); assert.equal(px(C, T + 5, T + 5), 4);
});
test('the first small paper moves to the middle of the big one, once', () => {
  const db = openStore(':memory:'), c = new Uint8Array(2000 * 1250), by = new Uint32Array(2000 * 1250); c[1250 * 1000] = 7; by[1250 * 1000] = 1; c[5] = 9; by[5] = 1; db.run("INSERT INTO artists VALUES(1,'a','CY')"); db.run('INSERT INTO canvas VALUES(1,?)', gzipSync(Buffer.concat([c, new Uint8Array(by.buffer)])));
  for (let k = 0; k < 2; k++) { const C = new Canvas({ db }); assert.deepEqual(C.top(), [{ cc: 'CY', n: 2 }]); assert.equal(px(C, 4505, 2875), 9); assert.equal(px(C, 4500, 2875 + 625), 7); assert.equal(C.who(4505, 2875).uid, 'a'); } assert.equal(db.get('SELECT count(*) n FROM canvas').n, 0);
});
test('over the network: input checks, waiting, bans, sky counts every firework', async t => {
  const app = createApp({ dbPath: ':memory:', adminToken: 'k', paint: { turn: -1400 } }); await new Promise(r => app.server.listen(0, '127.0.0.1', r)); t.after(() => app.close()); const base = `http://127.0.0.1:${app.server.address().port}/api/`;
  const call = async (p, b, h = {}) => { const r = await fetch(base + p, { method: b ? 'POST' : 'GET', headers: { 'content-type': 'application/json', ...h }, body: b && JSON.stringify(b) }); return { s: r.status, ck: r.headers.get('set-cookie')?.split(';')[0], ...(await r.json()) }; };
  assert.equal((await call('draw', { c: 5, w: 14, p: [1, 1] })).s, 401); const j = await call('join', { nick: 'Ayla', cc: 'TR', age: true }), h = { cookie: j.ck };
  for (const b of [{ c: -1 }, { c: 16 }, { w: 7 }, { w: '14' }, { p: [-1, 0] }, { p: [W, 0] }, { p: [0, H] }, { p: ['1', 1] }, { p: [1.5, 1] }, { p: [1] }, { p: [] }, { p: Array(802).fill(1) }, { p: null }]) assert.equal((await call('draw', { c: 5, w: 14, p: [1, 1], ...b }, h)).s, 400, JSON.stringify(b).slice(0, 40));
  assert.equal((await call('draw', { c: 5, w: 14, p: [50, 50, 90, 90] }, h)).s, 200); await new Promise(r => setTimeout(r, 150)); assert.equal((await call('draw', { c: 5, w: 14, p: [3, 3] }, h)).error, 'wait'); assert.equal((await call('draw')).top[0].cc, 'TR');
  const im = await fetch(base + 'draw/image'); assert.equal(im.headers.get('content-type'), 'image/png'); assert.ok((await im.arrayBuffer()).byteLength > 200); const tl = await fetch(base + 'draw/tile/0'); assert.equal(tl.headers.get('content-type'), 'image/png'); assert.ok(tl.headers.get('x-v')); assert.equal((await fetch(base + 'draw/tile/30')).headers.get('content-length'), '0'); assert.equal((await fetch(base + 'draw/tile/77')).status, 404);
  for (let i = 0; i < 3; i++) await call('sky', { x: .5, y: .5, k: 'burst' }, h); assert.deepEqual((await call('sky')).top, [{ cc: 'TR', n: 3 }]);
  const ad = { 'x-admin-token': 'k' }; assert.equal((await call('admin/artist?x=60&y=60', null, h)).s, 403); const w = await call('admin/artist?x=60&y=60', null, ad); assert.equal(w.nick, 'Ayla'); await call('admin/ban', { uid: w.uid }, ad); assert.deepEqual((await call('draw')).top, []);
});
