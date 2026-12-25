// Draw War: one drawing for the whole site. A player draws freely for a few seconds, then waits for the next minute.
// The server keeps the picture itself (colour and artist per pixel) in tiles, plus a small overview of the whole paper,
// so its size never grows with the number of strokes. Only tiles in use stay in memory.
import { deflate, deflateSync, crc32, gzip, gzipSync, gunzipSync } from 'node:zlib';
export const W = 11000, H = 7000, T = 1000, Z = 5, SIZES = [6, 14, 30, 60], TURN = 4000, WAIT = 60000, INK = 220000, MAX = 400, POINTS = 5000, GRACE = 1500;
const COLS = W / T, OW = W / Z, OH = H / Z, MID = Z >> 1, KEEP = 32;
export const PALETTE = ['ffffff', '10181c', '5b666b', 'b9c3c7', 'c5202e', 'ff6b3d', 'ffb347', 'ffd93b', '2f9e58', '8fe388', '1f5fd0', '59d8ff', '7a4fd0', 'ff8fc0', '8a5a34', 'f3c9a5']; // 0 is blank paper
const discs = Object.fromEntries(SIZES.map(s => { const r = s / 2; return [s, Array.from({ length: s + 1 }, (_, i) => [Math.round(i - r), Math.floor(Math.sqrt(Math.max(0, r * r - (i - r) ** 2)))])]; }));
const chunk = (type, data) => { const b = Buffer.alloc(data.length + 12); b.writeUInt32BE(data.length); b.write(type, 4, 'latin1'); data.copy(b, 8); b.writeUInt32BE(crc32(b.subarray(4, data.length + 8)), data.length + 8); return b; };
const png = (w, h, z) => { const b = Buffer.alloc(13); b.writeUInt32BE(w); b.writeUInt32BE(h, 4); b[8] = 4; b[9] = 3; return Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), chunk('IHDR', b), chunk('PLTE', Buffer.from(PALETTE.join(''), 'hex')), chunk('IDAT', z), chunk('IEND', Buffer.alloc(0))]); };
const pack = (c, w, h) => { const row = w / 2 + 1, b = Buffer.alloc(row * h); for (let y = 0, i = 0; y < h; y++) for (let o = y * row + 1, e = o + w / 2; o < e; o++, i += 2) b[o] = c[i] << 4 | c[i + 1]; return b; };
const zip = b => new Promise((ok, no) => gzip(b, { level: 1 }, (e, z) => (e ? no(e) : ok(z)))), FAST = { level: 3 };
const bytes = t => Buffer.concat([t.c, new Uint8Array(t.by.buffer)]);

export class Canvas {
  constructor({ db, emit = () => {}, clock = Date.now, turn = TURN, wait = WAIT }) {
    Object.assign(this, { db, emit, clock, turn, wait }); this.v = 0; this.turns = new Map(); this.out = []; this.log = []; this.changed = new Set(); this.artists = [null]; this.ids = new Map(); this.tiles = new Map(); this.dirty = false; this.saved = 0;
    for (const r of db.all('SELECT n,uid,cc FROM artists ORDER BY n')) { this.artists[r.n] = { uid: r.uid, cc: r.cc }; if (r.uid) this.ids.set(r.uid + r.cc, r.n); }
    const kv = k => db.get('SELECT v FROM kv WHERE k=?', k)?.v, view = kv('overview'), info = JSON.parse(kv('canvas') ?? '{}'); this.n = new Map(info.n); this.at = info.at ?? [W / 2, H / 2]; this.view = new Uint8Array(OW * OH); if (view) this.view.set(gunzipSync(view));
    this.grow(); this.image = png(OW, OH, deflateSync(pack(this.view, OW, OH), FAST)); this.pv = 0; this.shot = clock();
  }
  // The first paper was one 2000x1250 sheet: it moves to the middle of the big one.
  grow() {
    const old = this.db.get('SELECT data FROM canvas WHERE id=1'); if (!old) return; const w = 2000, h = 1250, raw = gunzipSync(old.data), by = new Uint32Array(new Uint8Array(raw.subarray(w * h)).buffer), dx = (W - w) / 2, dy = (H - h) / 2;
    for (let i = 0; i < w * h; i++) if (raw[i]) this.dot(dx + i % w, dy + Math.floor(i / w), raw[i], by[i]);
    this.write([...this.tiles].filter(x => x[1].dirty).map(([i, t]) => { t.dirty = false; return [i, gzipSync(bytes(t), { level: 1 })]; }), gzipSync(this.view, { level: 1 }), this.info(), true); this.dirty = false; this.changed.clear();
  }
  tile(i) { let t = this.tiles.get(i); if (!t) { const z = this.db.get('SELECT data FROM tiles WHERE i=?', i), raw = z && gunzipSync(z.data); t = { c: new Uint8Array(T * T), by: new Uint32Array(T * T), dirty: false, blank: !raw, v: 0 }; if (raw) { t.c.set(raw.subarray(0, T * T)); new Uint8Array(t.by.buffer).set(raw.subarray(T * T)); } this.tiles.set(i, t); } t.used = this.clock(); return t; }
  add(a, k) { const cc = this.artists[a]?.cc; if (cc) { this.n.set(cc, (this.n.get(cc) ?? 0) + k); this.changed.add(cc); } }
  artist(u) { const k = u.id + u.cc; let a = this.ids.get(k); if (!a) { a = this.artists.length; this.artists.push({ uid: u.id, cc: u.cc }); this.ids.set(k, a); this.db.run('INSERT INTO artists(n,uid,cc) VALUES(?,?,?)', a, u.id, u.cc); } return a; }
  // Paints x0..x1 of one row, tile by tile.
  span(x0, x1, y, c, a) {
    const ty = Math.floor(y / T), row = (y % T) * T;
    for (let x = x0; x <= x1;) { const tx = Math.floor(x / T), e = Math.min(x1, tx * T + T - 1), t = this.tile(ty * COLS + tx); t.dirty = true; t.blank = false; t.v++; for (let i = row + x - tx * T, z = row + e - tx * T; i <= z; i++) { const b = t.by[i]; if (b !== a) { this.add(b, -1); this.add(a, 1); t.by[i] = a; } t.c[i] = c; } x = e + 1; }
    if (y % Z === MID) for (let i = Math.ceil((x0 - MID) / Z), z = Math.floor((x1 - MID) / Z), o = Math.floor(y / Z) * OW; i <= z; i++) this.view[o + i] = c; this.dirty = true;
  }
  dot(x, y, c, a) { this.span(x, x, y, c, a); }
  stamp(x, y, w, c, a) { for (const [dy, h] of discs[w]) { const Y = y + dy; if (Y >= 0 && Y < H) this.span(Math.max(0, x - h), Math.min(W - 1, x + h), Y, c, a); } }
  who(x, y) { return this.artists[this.tile(Math.floor(y / T) * COLS + Math.floor(x / T)).by[(y % T) * T + x % T]]; }
  // What is left of the running turn, and the time until the next one.
  me(uid) { const t = this.turns.get(uid), d = t ? this.clock() - t.at : Infinity; return { left: Math.max(0, this.turn - d) || 0, wait: Math.max(0, this.wait - d) || 0 }; }
  // p is x,y,x,y… Returns null when the player has to wait. `fresh` may refuse a new turn (network limit).
  draw(u, c, w, p, fresh = () => true) {
    let t = this.turns.get(u.id), ink = 0; const now = this.clock(); for (let i = 2; i < p.length; i += 2) ink += Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1]) * w;
    const next = !t || now - t.at >= this.wait; if (next) t = { at: now, ink: 0, n: 0 };
    if (now - t.at > this.turn + GRACE || t.ink + ink > INK * 1.1 || t.n + p.length / 2 > POINTS || (next && !fresh())) return null;
    if (next) this.turns.set(u.id, t); t.ink += ink; t.n += p.length / 2; const a = c ? this.artist(u) : 0; this.stamp(p[0], p[1], w, c, a);
    for (let i = 2; i < p.length; i += 2) { const dx = p[i] - p[i - 2], dy = p[i + 1] - p[i - 1], k = Math.ceil(Math.hypot(dx, dy) / Math.max(1, w / 6)); for (let j = 1; j <= k; j++) this.stamp(Math.round(p[i - 2] + dx * j / k), Math.round(p[i - 1] + dy * j / k), w, c, a); }
    this.out.push([c, w, p]); this.at = [p[0], p[1]]; return this.me(u.id);
  }
  // Moderation. Everyone reloads the picture afterwards.
  wipe(x0, y0, x1, y1) { for (let y = y0; y <= y1; y++) this.span(x0, x1, y, 0, 0); this.redo(); }
  erase(uid) {
    const bad = new Set(this.artists.flatMap((a, i) => (a?.uid === uid ? [i] : []))); if (!bad.size) return;
    for (const i of new Set([...this.tiles.keys(), ...this.db.all('SELECT i FROM tiles').map(r => r.i)])) { const had = this.tiles.has(i), t = this.tile(i), x = i % COLS * T, y = Math.floor(i / COLS) * T; for (let k = 0; k < t.by.length; k++) if (bad.has(t.by[k])) this.dot(x + k % T, y + Math.floor(k / T), 0, 0); if (!had && !t.dirty) this.tiles.delete(i); }
    this.redo();
  }
  forget(uid) { for (const a of this.artists) if (a?.uid === uid) { this.ids.delete(uid + a.cc); a.uid = null; } this.db.run('UPDATE artists SET uid=NULL WHERE uid=?', uid); this.turns.delete(uid); }
  redo() { this.out = []; this.log = []; this.pv = ++this.v; this.image = png(OW, OH, deflateSync(pack(this.view, OW, OH), FAST)); this.shot = this.clock(); this.changed.clear(); for (const t of this.tiles.values()) t.png = null; this.emit('draw', { type: 'reload', v: this.v }); }
  top() { return [...this.n].filter(x => x[1] > 0).map(([cc, n]) => ({ cc, n })).sort((a, b) => b.n - a.n); }
  state() { this.flush(); if (this.log.at(-1)?.v > this.pv && this.clock() - this.shot > 3000) this.shoot(); return { v: this.v, pv: this.pv, turn: this.turn, wait: this.wait, ink: INK, at: this.at, log: this.log.map(l => [l.v, l.s]), top: this.top() }; }
  // One tile as a picture, at most two seconds old, with the version it was taken at. Null means blank paper.
  picture(i) { const t = this.tile(i); if (t.blank) return null; if (!t.png || (t.pngv !== t.v && this.clock() - t.shot > 2000)) { t.png = png(T, T, deflateSync(pack(t.c, T, T), FAST)); t.pngv = t.v; t.shot = this.clock(); t.at = this.v; } return { png: t.png, v: t.at }; }
  // Newcomers get a recent overview plus the strokes drawn since. Compression runs off the main thread.
  shoot() { if (this.busy) return; this.busy = true; this.shot = this.clock(); const v = this.v; deflate(pack(this.view, OW, OH), FAST, (e, z) => { this.busy = false; if (e || v < this.pv) return; this.image = png(OW, OH, z); this.pv = v; this.trim(); }); }
  trim() { const old = this.clock() - 5000; this.log = this.log.filter(l => l.v > this.pv || l.t > old); }
  // A few times a second: send everything drawn since the last call as one message.
  flush() {
    if (this.out.length) { const s = this.out; this.out = []; this.log.push({ v: ++this.v, s, t: this.clock() }); this.emit('draw', { type: 'ink', v: this.v, s, n: Object.fromEntries([...this.changed].map(cc => [cc, this.n.get(cc)])) }); this.changed.clear(); if (this.log.length > 400) { this.trim(); this.shoot(); } }
    if (this.dirty && !this.saving && this.clock() - this.saved > 10000) this.save().catch(e => console.error('canvas save:', e));
    if (this.tiles.size > KEEP && !this.saving) for (const [i, t] of [...this.tiles].filter(x => !x[1].dirty).sort((a, b) => a[1].used - b[1].used).slice(0, this.tiles.size - KEEP)) this.tiles.delete(i);
    if (this.turns.size > 5000) for (const [k, t] of this.turns) if (this.clock() - t.at > this.wait) this.turns.delete(k);
  }
  info() { return JSON.stringify({ n: [...this.n], at: this.at }); }
  async save() {
    this.saving = true; this.dirty = false; this.saved = this.clock(); const hot = [...this.tiles].filter(x => x[1].dirty), info = this.info(), jobs = [zip(Buffer.from(this.view)), ...hot.map(([, t]) => { t.dirty = false; return zip(bytes(t)); })];
    try { const [view, ...z] = await Promise.all(jobs); if (!this.closed) this.write(hot.map((x, i) => [x[0], z[i]]), view, info); } catch (e) { for (const x of hot) x[1].dirty = true; this.dirty = true; throw e; } finally { this.saving = false; }
  }
  // Tiles, overview and scores always change together.
  write(tiles, view, info, first) { const d = this.db; d.run('BEGIN'); try { for (const [i, z] of tiles) d.run('INSERT INTO tiles(i,data) VALUES(?1,?2) ON CONFLICT(i) DO UPDATE SET data=?2', i, z); for (const [k, v] of [['overview', view], ['canvas', info]]) d.run('INSERT INTO kv(k,v) VALUES(?1,?2) ON CONFLICT(k) DO UPDATE SET v=?2', k, v); if (first) d.run('DELETE FROM canvas'); d.run('COMMIT'); } catch (e) { d.run('ROLLBACK'); throw e; } }
  close() { if (this.closed) return; this.closed = true; if (this.dirty || this.saving) this.write([...this.tiles].filter(x => x[1].dirty || this.saving).map(([i, t]) => [i, gzipSync(bytes(t), { level: 1 })]), gzipSync(this.view, { level: 1 }), this.info()); }
}
