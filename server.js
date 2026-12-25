import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { randomBytes, randomUUID, randomInt, createHash, timingSafeEqual } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { ZONES, now, world, isCountry, midnight, hasEntered, targetYear } from './lib/geo.js';
import { clean, nickname, limit, Rejected } from './lib/moderation.js';
import { Room } from './lib/tombala.js';
import { Cup, SQUAD, TEAM } from './lib/cup.js';
import { makeQuestions, publicQ, points, QUESTION_MS } from './lib/questions.js';
import { openStore } from './lib/store.js';
import { Canvas, W, H, T, SIZES, PALETTE, MAX } from './lib/canvas.js';
import { Arena } from './lib/arena.js';
import { accept } from './lib/ws.js';

const ROOT = path.dirname(fileURLToPath(import.meta.url)), PUB = path.join(ROOT, 'public');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.json': 'application/json', '.webmanifest': 'application/manifest+json' };
const CSP = "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; frame-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'; object-src 'none'";
const HOUR = 36e5, zipped = new Map();
const sha = s => createHash('sha256').update(s).digest();
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
class Http extends Error { constructor(status, code) { super(code); this.status = status; } }
const fail = (status, code) => { throw new Http(status, code); };

const AD_SRC = process.env.AD_TEST ? 'https: http://127.0.0.1:*' : 'https:';
export function createApp({ dbPath = path.join(ROOT, 'var/midnighthop.db'), interval = Number(process.env.CUP_INTERVAL_MIN || 10) * 60000, adminToken = process.env.ADMIN_TOKEN, adsPath = path.join(ROOT, 'ads.json'), paint = {} } = {}) {
  const BOOT = Date.now().toString(36);
  if (dbPath !== ':memory:') fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  const db = openStore(dbPath), rooms = new Map(), quals = new Map(), streams = new Map(), reporters = new Map(), perIp = new Map();
  // Open connections per address: generous for a shared network, too few to exhaust the server.
  const take = (k, max) => { const n = perIp.get(k) ?? 0; if (n >= max) return false; perIp.set(k, n + 1); return true; }, give = k => { const n = perIp.get(k) - 1; n > 0 ? perIp.set(k, n) : perIp.delete(k); };
  const ads = fs.existsSync(adsPath) ? JSON.parse(fs.readFileSync(adsPath, 'utf8')) : { slots: {} };

  // --- live events (Server-Sent Events) ---
  const emit = (ch, data) => { const line = `data: ${JSON.stringify({ ch, ...data })}\n\n`; for (const s of streams.get(ch) ?? []) s.res.writableLength > 262144 ? s.res.destroy() : s.res.write(line); };
  const online = new Map();
  const count = m => m.size;
  const pushRoom = r => emit('room:' + r.code, { type: 'sync' });

  const squad = cc => db.all('SELECT q.uid id,u.nick,q.best FROM quals q JOIN users u ON u.id=q.uid WHERE q.cc=? AND u.banned=0 ORDER BY q.best DESC,q.t LIMIT ?', cc, SQUAD);
  const cup = new Cup({
    interval, squad, emit, t: now(), isOnline: id => online.has(id),
    onResult(a, b, sa, sb) {
      for (const [cc, x, y] of [[a, sa, sb], [b, sb, sa]]) {
        const w = +(x > y), d = +(x === y);
        db.run('INSERT INTO standings(cc,w,d,l,pts,scored) VALUES(?1,?2,?3,?4,?5,?6) ON CONFLICT(cc) DO UPDATE SET w=w+?2,d=d+?3,l=l+?4,pts=pts+?5,scored=scored+?6', cc, w, d, 1 - w - d, w * 3 + d, x);
      }
    },
  });
  const arena = new Arena({
    // Match messages are kept a week so reports can be checked. Nobody outside the match can read them.
    onChat: (room, u, text) => Number(db.run('INSERT INTO chat(room,uid,nick,cc,text,t) VALUES(?,?,?,?,?,?)', room, u.id, u.nick, u.cc, text, now()).lastInsertRowid),
    onResult(rows) { for (const r of rows) db.run('INSERT INTO arena(cc,pts,gold,played) VALUES(?1,?2,?3,1) ON CONFLICT(cc) DO UPDATE SET pts=pts+?2,gold=gold+?3,played=played+1', r.cc, r.pts, +(r.place === 1)); emit('arena', { type: 'result' }); },
  });
  // Public totals for a portfolio or README. Only sums leave the server: no days, sources or people.
  let totals, totalsAt = 0; const visits = () => { if (!totals || now() - totalsAt > 60000) { totalsAt = now(); totals = { ...db.get('SELECT coalesce(sum(visits),0) visits,min(day) since FROM sources'), players: db.get('SELECT count(*) n FROM users WHERE banned=0').n }; } return totals; };
  const badge = n => { const v = n.toLocaleString('en-US'), w = 24 + v.length * 9, W = 58 + w; return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="28" role="img" aria-label="visits: ${v}"><rect width="${W}" height="28" rx="6" fill="#15112b"/><path d="M58 0h${w - 6}a6 6 0 0 1 6 6v16a6 6 0 0 1-6 6H58z" fill="#ff6b3d"/><g font-family="Verdana,Geneva,sans-serif" font-size="12" text-anchor="middle"><text x="29" y="18" fill="#fff">visits</text><text x="${58 + w / 2}" y="18" fill="#15112b" font-weight="bold">${v}</text></g></svg>`; };
  const canvas = new Canvas({ db, emit, ...paint });
  let skyBudget = 30, skyBeat = 0; const skyNew = {}; // busy moments drop fireworks, never counts
  const skyTick = setInterval(() => { skyBudget = Math.min(30, skyBudget + 6); canvas.flush(); if (++skyBeat % 4 === 0 && Object.keys(skyNew).length) { emit('sky', { type: 'n', n: skyNew }); for (const k in skyNew) delete skyNew[k]; } }, 250);
  const timer = setInterval(() => {
    const t = now(); cup.tick(t);
    for (const r of rooms.values()) {
      const e = r.finishing && t >= r.nextAt ? (r.finishing = false, r.status = 'done', { done: true }) : r.tick(t);
      if (e?.n) { r.touched = Date.now(); emit('room:' + r.code, { type: 'draw', n: e.n, k: r.drawn.length }); } else if (e?.done) pushRoom(r);
      if (Date.now() - r.touched > 3 * HOUR) rooms.delete(r.code);
    }
  }, 250);
  let swept = 0;
  const beat = setInterval(() => {
    if (Date.now() - swept > HOUR) { swept = Date.now(); db.run("DELETE FROM chat WHERE room LIKE 'M:%' AND t<?", now() - 7 * 24 * HOUR); }
    for (const set of streams.values()) for (const s of set) if (s.main === set) s.res.write(': beat\n\n');
    for (const [k, q] of quals) if (now() - q.asked > 10 * 60000) quals.delete(k);
  }, 20000);

  // --- helpers ---
  const code = (n, taken) => { const A = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; let c; do { c = Array.from({ length: n }, () => A[randomInt(A.length)]).join(''); } while (taken(c)); return c; };
  const need = r => rooms.get(String(r).toUpperCase()) ?? fail(404, 'room');
  const hostOf = (r, u) => (r.host === u.id ? r : fail(403, 'host'));
  const chatRoom = (r, u) => {
    if (typeof r !== 'string') fail(400, 'room');
    if (r === 'GLOBAL' || isCountry(r)) return r;
    if (r.startsWith('T:')) { const room = need(r.slice(2)); if (!room.players.has(u.id)) fail(403, 'room'); return 'T:' + room.code; }
    return fail(400, 'room');
  };
  const slow = (key, n, ms) => limit(key, n, ms) || fail(429, 'slow');
  const int = (v, lo, hi) => (Number.isInteger(v) && v >= lo && v <= hi ? v : fail(400, 'range'));
  const table = { chat: 'chat', greeting: 'greetings', post: 'posts' };
  const tally = (raw, col) => { const src = typeof raw === 'string' && /^[a-z0-9-]{1,24}$/.test(raw) ? raw : 'direct', day = new Date().toISOString().slice(0, 10); if (!db.get('SELECT 1 FROM sources WHERE day=? AND src=?', day, src) && db.get('SELECT count(*) n FROM sources WHERE day=?', day).n > 200) return; db.run(`INSERT INTO sources(day,src,${col}) VALUES(?,?,1) ON CONFLICT(day,src) DO UPDATE SET ${col}=${col}+1`, day, src); };
  const isAdmin = (req, ip) => adminToken && limit('adm' + ip, 60, 60000) && timingSafeEqual(sha(req.headers['x-admin-token'] ?? ''), sha(adminToken));
  const hide = (kind, id) => { db.run(`UPDATE ${table[kind]} SET hidden=1 WHERE id=?`, id); if (kind === 'chat') { const m = db.get('SELECT room FROM chat WHERE id=?', id); if (m?.room.startsWith('M:')) arena.hide(id); else if (m) emit('chat:' + m.room, { type: 'hide', id }); } };

  // --- API: [needs user, handler] ---
  const api = {
    'GET world': [0, () => ({ ...world(), online: online.size })],
    'GET guess': [0, b => ({ cc: Object.keys(ZONES).find(c => ZONES[c].includes(b.tz)) ?? null })],
    'GET me': [0, (_, u) => ({ me: u && { id: u.id, nick: u.nick, cc: u.cc } })],
    // Which link brought people here: daily totals per campaign word, never tied to a person.
    'POST visit': [0, (b, _, x) => { if (limit('vis' + x.ip, 60, HOUR)) tally(b.src, 'visits'); return {}; }],
    'GET admin/stats': [0, (b, _, x) => { if (!isAdmin(x.req, x.ip)) fail(403, 'admin'); return { sources: db.all('SELECT * FROM sources ORDER BY day DESC, visits DESC LIMIT 500'), players: db.get('SELECT count(*) n FROM users').n }; }],
    'POST join': [0, (b, u, x) => {
      const nick = nickname(b.nick); if (!isCountry(b.cc)) fail(400, 'country');
      if (b.age !== true) fail(400, 'age');
      if (u) {
        // The team is fixed after a first qualifier, so nobody can hop between countries for easier squads.
        if (b.cc !== u.cc && db.get('SELECT 1 FROM quals WHERE uid=?', u.id)) fail(409, 'locked');
        db.run('UPDATE users SET nick=?,cc=? WHERE id=?', nick, b.cc, u.id);
        return { me: { id: u.id, nick, cc: b.cc } };
      }
      slow('join:' + x.ip, 600, HOUR);
      const id = randomUUID(), token = randomBytes(24).toString('base64url');
      db.run('INSERT INTO users(id,token,nick,cc,created) VALUES(?,?,?,?,?)', id, sha(token).toString('hex'), nick, b.cc, Date.now()); tally(b.src, 'joins');
      x.res.setHeader('Set-Cookie', `mh=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=7776000${x.secure ? '; Secure' : ''}`);
      return { me: { id, nick, cc: b.cc } };
    }],
    'POST forget': [1, (_, u, x) => {
      for (const t of ['chat', 'greetings', 'posts', 'likes', 'quals', 'links', 'results', 'reports']) db.run(`DELETE FROM ${t} WHERE uid=?`, u.id);
      canvas.forget(u.id);
      db.run('DELETE FROM users WHERE id=?', u.id); x.res.setHeader('Set-Cookie', 'mh=; Path=/; Max-Age=0'); return {};
    }],

    'GET chat': [0, (b, u) => {
      const r = b.room?.startsWith('T:') ? chatRoom(b.room, u ?? fail(401, 'join')) : chatRoom(b.room, u);
      return { messages: db.all('SELECT id,uid,nick,cc,text,t FROM chat WHERE room=? AND hidden=0 ORDER BY id DESC LIMIT 60', r).reverse(), here: count(streams.get('chat:' + r) ?? new Set()) };
    }],
    'POST chat': [1, (b, u) => {
      const room = chatRoom(b.room, u), text = clean(b.text); slow('c1:' + u.id, 2, 2500); slow('c2:' + u.id, 20, 60000);
      const t = now(), id = Number(db.run('INSERT INTO chat(room,uid,nick,cc,text,t) VALUES(?,?,?,?,?,?)', room, u.id, u.nick, u.cc, text, t).lastInsertRowid);
      emit('chat:' + room, { type: 'chat', m: { id, uid: u.id, nick: u.nick, cc: u.cc, text, t } }); return { id };
    }],
    'POST report': [1, (b, u, x) => {
      if (!Object.hasOwn(table, b.kind)) fail(400, 'kind'); int(b.id, 1, 2 ** 40); slow('rep:' + u.id, 20, HOUR);
      if (!db.get(`SELECT 1 FROM ${table[b.kind]} WHERE id=?`, b.id)) fail(404, 'item');
      db.run('INSERT OR IGNORE INTO reports VALUES(?,?,?)', b.kind, b.id, u.id);
      // One person with three accounts must not be able to silence others: reports need three networks, or eight accounts.
      const k = b.kind + b.id, from = reporters.get(k) ?? new Set(); from.add(sha(x.ip).toString('hex').slice(0, 12)); reporters.set(k, from); if (reporters.size > 5000) reporters.delete(reporters.keys().next().value);
      const n = db.get('SELECT count(*) n FROM reports WHERE kind=? AND item=?', b.kind, b.id).n; if ((n >= 3 && from.size >= 3) || n >= 8) hide(b.kind, b.id);
      return {};
    }],

    'GET greetings': [1, (_, u) => ({
      open: db.all('SELECT id,uid,nick,src,text,future,opens FROM greetings WHERE dst=? AND opens<=? AND hidden=0 ORDER BY opens DESC,id DESC LIMIT 60', u.cc, now()),
      sealed: db.get('SELECT count(*) n FROM greetings WHERE dst=? AND opens>? AND hidden=0', u.cc, now()).n,
      sent: db.all('SELECT id,dst,text,opens FROM greetings WHERE uid=? ORDER BY id DESC LIMIT 10', u.id),
    })],
    'GET sky': [0, () => ({ top: db.all('SELECT cc,n FROM sky ORDER BY n DESC') })],
    'GET draw': [0, (_, u) => ({ ...canvas.state(), me: u && canvas.me(u.id) })],
    'POST draw': [1, (b, u, x) => {
      int(b.c, 0, PALETTE.length - 1); if (!SIZES.includes(b.w) || !Array.isArray(b.p) || b.p.length < 2 || b.p.length % 2 || b.p.length > MAX * 2) fail(400, 'range'); b.p.forEach((v, i) => int(v, 0, (i % 2 ? H : W) - 1));
      slow('dr' + u.id, 120, 10000); return canvas.draw(u, b.c, b.w, b.p, () => limit('drt' + x.ip, 40, 60000)) ?? fail(429, 'wait');
    }],
    // Moderation: who drew at a point, and wiping a rectangle. A ban removes everything that player drew.
    'GET admin/artist': [0, (b, _, x) => { if (!isAdmin(x.req, x.ip)) fail(403, 'admin'); const a = canvas.who(int(Number(b.x), 0, W - 1), int(Number(b.y), 0, H - 1)); return a ? { ...a, nick: db.get('SELECT nick FROM users WHERE id=?', a.uid)?.nick } : {}; }],
    'POST admin/wipe': [0, (b, _, x) => { if (!isAdmin(x.req, x.ip)) fail(403, 'admin'); canvas.wipe(int(b.x0, 0, W - 1), int(b.y0, 0, H - 1), int(b.x1, 0, W - 1), int(b.y1, 0, H - 1)); return {}; }],
    'POST sky': [1, (b, u) => {
      if (![b.x, b.y].every(v => Number.isFinite(v) && v >= 0 && v <= 1) || !['burst', 'ring', 'willow', 'heart', 'star', 'palm'].includes(b.k)) fail(400, 'input');
      if (!limit('sky' + u.id, 24, 10000)) fail(429, 'slow');
      const { n } = db.get('INSERT INTO sky(cc,n) VALUES(?,1) ON CONFLICT(cc) DO UPDATE SET n=n+1 RETURNING n', u.cc); skyNew[u.cc] = n;
      // On a crowded night only a sample is broadcast, so phones keep up.
      if (skyBudget > 0) { skyBudget--; emit('sky', { type: 'fw', uid: u.id, cc: u.cc, x: b.x, y: b.y, k: b.k, n }); } return {};
    }],
    'GET arena': [0, () => ({ table: db.all('SELECT cc,pts,gold,played FROM arena ORDER BY pts DESC,gold DESC LIMIT 20'), ...arena.summary() })],
    'POST greetings': [1, (b, u) => {
      if (!isCountry(b.to) || b.to === u.cc) fail(400, 'country'); const text = clean(b.text, 200); slow('g:' + u.id, 15, HOUR);
      // People already in the new year write "from the future": delivered at once. Everyone else's note stays sealed until midnight there.
      const future = hasEntered(u.cc) && !hasEntered(b.to), opens = future ? now() : Math.max(now(), midnight(b.to));
      db.run('INSERT INTO greetings(uid,nick,src,dst,text,future,opens) VALUES(?,?,?,?,?,?,?)', u.id, u.nick, u.cc, b.to, text, +future, opens);
      emit('sky', { type: 'arc', a: u.cc, b: b.to });
      if (opens <= now()) emit('cc:' + b.to, { type: 'greeting', from: u.cc, nick: u.nick, text, future });
      return { opens, future };
    }],

    'GET posts': [0, (b, u) => ({
      posts: db.all(`SELECT p.id,p.kind,p.uid,p.nick,p.cc,p.text,p.t,(SELECT count(*) FROM likes WHERE post=p.id) likes,EXISTS(SELECT 1 FROM likes WHERE post=p.id AND uid=?1) liked
        FROM posts p WHERE hidden=0 AND (?2='' OR cc=?2) ORDER BY ${b.sort === 'top' ? 'likes DESC,' : ''} p.id DESC LIMIT 60`, u?.id ?? '', isCountry(b.cc) ? b.cc : ''),
    })],
    'POST posts': [1, (b, u) => {
      if (!['tradition', 'event'].includes(b.kind)) fail(400, 'kind'); const text = clean(b.text, 280, 10); slow('p:' + u.id, 6, HOUR);
      return { id: Number(db.run('INSERT INTO posts(kind,uid,nick,cc,text,t) VALUES(?,?,?,?,?,?)', b.kind, u.id, u.nick, u.cc, text, now()).lastInsertRowid) };
    }],
    'POST like': [1, (b, u) => {
      int(b.id, 1, 2 ** 40); if (!db.get('SELECT 1 FROM posts WHERE id=? AND hidden=0', b.id)) fail(404, 'post');
      if (!db.run('INSERT OR IGNORE INTO likes VALUES(?,?)', b.id, u.id).changes) db.run('DELETE FROM likes WHERE post=? AND uid=?', b.id, u.id);
      return {};
    }],

    'GET rooms': [0, () => ({ rooms: [...rooms.values()].filter(r => r.open && r.status !== 'done').slice(-40).map(r => ({ code: r.code, host: r.hostName, cc: r.cc, n: r.players.size, status: r.status })) })],
    'POST room/create': [1, (b, u, x) => {
      slow('rc:' + u.id, 10, HOUR); slow('rci:' + x.ip, 120, HOUR); if (rooms.size >= 2000) fail(503, 'full');
      const messages = [0, 1, 2].map(i => (b.messages?.[i] ? clean(b.messages[i], 120) : ''));
      const r = new Room(code(5, c => rooms.has(c)), u, { messages, speed: int(b.speed ?? 5, 3, 12), open: b.open === true });
      if (b.play !== false) r.join(u); rooms.set(r.code, r); return { code: r.code };
    }],
    'GET room': [1, (b, u) => need(b.code).view(u.id)],
    'POST room/join': [1, (b, u) => { const r = need(b.code); if (r.status !== 'lobby' && !r.players.has(u.id)) fail(409, 'started'); if (!r.join(u)) fail(409, 'full'); r.touched = Date.now(); pushRoom(r); return r.view(u.id); }],
    'POST room/cards': [1, (b, u) => { const r = need(b.code); if (!r.setCards(u.id, int(b.n, 1, 3))) fail(409, 'started'); return r.view(u.id); }],
    'POST room/control': [1, (b, u) => {
      const r = hostOf(need(b.code), u); r.touched = Date.now();
      if (b.do === 'start' && ['lobby', 'paused'].includes(r.status)) r.start(now());
      else if (b.do === 'pause' && r.status === 'playing') r.status = 'paused';
      else if (b.do === 'reset') { r.finishing = false; r.reset(); } else fail(409, 'state');
      pushRoom(r); return r.view(u.id);
    }],
    'POST room/claim': [1, (b, u) => { const r = need(b.code), c = r.claim(u.id, now()); if (c.won) emit('room:' + r.code, { type: 'win', who: u.nick, won: c.won, msgs: c.won.map(i => r.messages[i]) }); return c; }],

    'GET cup': [0, (_, u) => ({
      kickoff: cup.kickoff, table: db.all(`SELECT s.*,(SELECT count(*) FROM likes l JOIN posts p ON p.id=l.post WHERE p.cc=s.cc AND p.hidden=0) culture FROM standings s ORDER BY pts DESC,scored DESC LIMIT 50`),
      matches: [...cup.matches.values()].map(m => ({ id: m.id, phase: m.phase, sides: m.sides.map(s => ({ cc: s.cc, score: s.score })) })),
      waiting: [...new Set(cup.checked.values())], team: TEAM,
      squad: u ? squad(u.cc).map(p => ({ nick: p.nick, best: p.best, me: p.id === u.id, ready: cup.checked.has(p.id) })) : [],
      best: u ? db.get('SELECT best FROM quals WHERE uid=?', u.id)?.best ?? null : null,
    })],
    'POST cup/checkin': [1, (_, u) => { if (!cup.checkin(u)) fail(403, 'squad'); emit('cup', { type: 'checkin' }); return {}; }],
    'GET match': [0, b => cup.view(cup.matches.get(b.id) ?? fail(404, 'match'))],
    'POST match/answer': [1, (b, u) => ({ ok: cup.answer(b.id, u.id, b.i, b.choice, now()) })],
    'POST qualify/start': [1, (_, u) => {
      slow('q:' + u.id, 15, 24 * HOUR);
      const q = { uid: u.id, qs: makeQuestions(10), i: 0, score: 0, asked: now() }, id = randomUUID(); quals.set(id, q);
      return { id, i: 0, total: 10, ms: QUESTION_MS, q: publicQ(q.qs[0]) };
    }],
    'POST qualify/answer': [1, (b, u) => {
      const s = quals.get(b.id); if (!s || s.uid !== u.id || b.i !== s.i) fail(409, 'state');
      const ms = now() - s.asked, q = s.qs[s.i], ok = b.choice === q.answer && ms <= QUESTION_MS + 1500, got = ok ? points(ms) : 0;
      s.score += got; s.i++; s.asked = now() + 900;
      const out = { answer: q.answer, got, score: s.score, i: s.i };
      if (s.i < 10) return { ...out, q: publicQ(s.qs[s.i]) };
      quals.delete(b.id);
      db.run('INSERT INTO quals VALUES(?1,?2,?3,?4) ON CONFLICT(uid) DO UPDATE SET t=CASE WHEN ?3>best THEN ?4 ELSE t END,best=max(best,?3)', u.id, u.cc, s.score, now());
      const rank = db.get('SELECT count(*) n FROM quals WHERE cc=? AND best>(SELECT best FROM quals WHERE uid=?)', u.cc, u.id).n + 1;
      return { ...out, done: true, rank };
    }],

    // Shareable links: gift boxes and "know me" quizzes.
    'POST link': [1, (b, u) => {
      slow('l:' + u.id, 20, HOUR); let body;
      if (b.kind === 'gift') body = { from: u.nick, to: clean(b.to, 30), text: clean(b.text, 240) };
      else if (b.kind === 'knowme') {
        if (!Array.isArray(b.answers) || b.answers.length !== 6) fail(400, 'answers');
        body = { from: u.nick, answers: b.answers.map(a => int(a, 0, 3)) };
      } else fail(400, 'kind');
      const id = code(7, c => db.get('SELECT 1 FROM links WHERE id=?', c)); db.run('INSERT INTO links VALUES(?,?,?,?,?)', id, b.kind, u.id, JSON.stringify(body), now()); return { id };
    }],
    'GET link': [0, (b, u) => {
      const l = db.get('SELECT * FROM links WHERE id=?', b.id ?? '') ?? fail(404, 'link'), body = JSON.parse(l.body); delete body.answers;
      return { kind: l.kind, mine: u?.id === l.uid, ...body, results: db.all('SELECT nick,score FROM results WHERE link=? ORDER BY score DESC LIMIT 50', l.id) };
    }],
    'POST link/answer': [1, (b, u) => {
      const l = db.get("SELECT * FROM links WHERE id=? AND kind='knowme'", b.id ?? '') ?? fail(404, 'link'); if (l.uid === u.id) fail(409, 'own');
      const right = JSON.parse(l.body).answers; if (!Array.isArray(b.answers) || b.answers.length !== right.length) fail(400, 'answers');
      const score = right.filter((a, i) => a === b.answers[i]).length;
      db.run('INSERT OR IGNORE INTO results VALUES(?,?,?,?)', l.id, u.id, u.nick, score);
      return { score, right };
    }],

    'GET ads': [0, () => ({ video: ads.video?.vast ? { every: Math.max(60, Number(ads.video.every) || 150) } : null, slots: Object.fromEntries(Object.entries(ads.slots).map(([k, s]) => [k, s.html ? { network: true, w: s.width, h: s.height } : { sponsor: s.sponsor, url: s.url, text: s.text }])) })],
    'POST admin/hide': [0, (b, _, x) => { if (!isAdmin(x.req, x.ip) || !Object.hasOwn(table, b.kind)) fail(403, 'admin'); hide(b.kind, int(b.id, 1, 2 ** 40)); return {}; }],
    'POST admin/ban': [0, (b, _, x) => { if (!isAdmin(x.req, x.ip)) fail(403, 'admin'); db.run('UPDATE users SET banned=1 WHERE id=?', String(b.uid)); arena.kick(String(b.uid)); canvas.erase(String(b.uid)); for (const s of streams.get('beat') ?? []) if (s.uid === String(b.uid)) s.res.end(); for (const k in table) for (const m of db.all(`SELECT id FROM ${table[k]} WHERE uid=?`, String(b.uid))) hide(k, m.id); return {}; }],
  };

  const readBody = req => new Promise((ok, no) => {
    let s = ''; req.setEncoding('utf8');
    req.on('data', d => { s += d; if (s.length > 8192) { no(new Http(413, 'big')); s = ''; req.removeAllListeners('data'); req.resume(); } });
    req.on('end', () => { try { const v = JSON.parse(s || '{}'); ok(v && typeof v === 'object' ? v : {}); } catch { no(new Http(400, 'json')); } }); req.on('error', no);
  });
  const userOf = req => {
    const c = /(?:^|;\s*)mh=([\w-]+)/.exec(req.headers.cookie ?? '')?.[1];
    return c ? db.get('SELECT * FROM users WHERE token=?', sha(c).toString('hex')) ?? null : null;
  };

  function stream(req, res, u, ip, chs) {
    const mine = 'u' + (u?.id ?? ip), net = 's' + ip; if (!take(net, 400)) fail(429, 'slow'); if (!take(mine, u ? 12 : 150)) { give(net); fail(429, 'slow'); }
    const allowed = chs.filter(c => {
      if (/^(chat:GLOBAL|cup|sky|draw|arena|match:[\w-]{1,20})$/.test(c)) return true;
      const m = /^(chat|cc):([A-Z]{2})$/.exec(c); if (m) return isCountry(m[2]);
      if (/^room:[A-Z0-9]{5}$/.test(c)) return !!u && rooms.has(c.slice(5));
      if (/^chat:T:[A-Z0-9]{5}$/.test(c)) return !!u && rooms.get(c.slice(7))?.players.has(u.id);
      return false;
    }).slice(0, 8);
    allowed.push('beat');
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache, no-transform', 'X-Accel-Buffering': 'no' });
    res.write('retry: 2000\n\n');
    const s = { res, uid: u?.id };
    for (const c of allowed) { if (!streams.has(c)) streams.set(c, new Set()); streams.get(c).add(s); }
    s.main = streams.get('beat');
    const who = u?.id ?? 'ip:' + ip; online.set(who, (online.get(who) ?? 0) + 1);
    req.on('close', () => {
      give(net); give(mine); for (const c of allowed) { const set = streams.get(c); set?.delete(s); if (!set?.size) streams.delete(c); }
      const n = online.get(who) - 1; n > 0 ? online.set(who, n) : online.delete(who);
    });
  }

  // Link previews in WhatsApp and similar apps need the title in the HTML itself.
  function page(req, res, p) {
    let title = `23.59 PARTY | New Year Cup ${targetYear()}`, desc = 'New Year Cup: the countries are competing! Count down with the whole world, play tombala and win for your country.';
    const [, k, id] = p.split('/');
    if (['t', 'tv'].includes(k)) { const r = rooms.get(id); if (r) { title = `${r.hostName} saved you a tombala card 🎱`; desc = `Table ${r.code} at 23.59 PARTY. Free, no install.`; } }
    if (k === 'sky') { title = 'One sky for the whole world 🎆'; desc = 'Launch a firework. Everyone on Earth sees it, live.'; }
    if (k === 'draw') { title = '🎨 Draw War: draw for your country'; desc = 'One drawing for the whole world. You get the pen for 4 seconds every minute.'; }
    if (k === 'arena') { title = id === 'chain' ? '⛓️ Your country is chained together. Can you make it?' : '🌍 Country balls, 15 mini-games, one winner'; desc = 'Play for your country or team up with friends. Free, in the browser, no install.'; const r = id === 'r' && arena.rooms.get(p.split('/')[3]), h = r?.priv && r.members.get(r.host)?.user.nick; if (h) title = r.mode === 'crew' ? `⛓️ ${h} wants you on the team` : `⚔️ ${h} challenges you`; }
    if (['gift', 'knowme'].includes(k) && id) {
      const l = db.get('SELECT body FROM links WHERE id=? AND kind=?', id, k), b = l && JSON.parse(l.body);
      if (b) title = k === 'gift' ? `🎁 ${b.to}, ${b.from} left you a gift` : `How well do you know ${b.from}?`;
    }
    const proto = req.headers['x-forwarded-proto'] === 'https' ? 'https' : 'http', host = /^[\w.:-]+$/.test(req.headers.host ?? '') ? req.headers.host : 'localhost';
    const html = fs.readFileSync(path.join(PUB, 'index.html'), 'utf8').replaceAll('{{title}}', () => esc(title)).replaceAll('{{desc}}', () => esc(desc)).replaceAll('{{origin}}', () => esc(process.env.ORIGIN ?? `${proto}://${host}`)).replace('/style.css"', `/style.css?v=${BOOT}"`).replace('/app.js"', `/app.js?v=${BOOT}"`);
    res.writeHead(200, { 'Content-Type': MIME['.html'], 'Cache-Control': 'no-cache', 'Content-Security-Policy': CSP }); res.end(html);
  }

  const server = http.createServer(async (req, res) => {
    const send = (status, o) => { res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(o)); };
    try {
      res.setHeader('X-Content-Type-Options', 'nosniff'); res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin'); res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=(), payment=()'); res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
      if (!['GET', 'HEAD', 'POST'].includes(req.method)) fail(405, 'method');
      const url = new URL(req.url, 'http://x'), p = decodeURIComponent(url.pathname);
      const trust = process.env.TRUST_PROXY === '1', ip = (trust && req.headers['x-forwarded-for']?.split(',').at(-1).trim()) || req.socket.remoteAddress;
      if (process.env.TRUST_PROXY === '1' && req.headers['x-forwarded-proto'] === 'https') res.setHeader('Strict-Transport-Security', 'max-age=15552000');
      if (p.startsWith('/api/')) {
        if (!limit('api' + ip, 6000, 60000)) fail(429, 'slow');
        const u = userOf(req); if (u?.banned) fail(403, 'banned');
        if (p === '/api/stream') return stream(req, res, u, ip, (url.searchParams.get('ch') ?? '').split(','));
        if (p === '/api/draw/image') { res.writeHead(200, { 'Content-Type': 'image/png', 'Cache-Control': 'no-store', 'Content-Length': canvas.image.length }); return res.end(req.method === 'HEAD' ? undefined : canvas.image); }
        const tile = /^\/api\/draw\/tile\/(\d{1,3})$/.exec(p)?.[1];
        if (tile) { if (+tile >= W * H / T / T) fail(404, 'route'); const im = canvas.picture(+tile); res.writeHead(200, { 'Content-Type': im ? 'image/png' : 'text/plain', 'Cache-Control': 'no-store', 'X-V': im?.v ?? canvas.v, 'Content-Length': im?.png.length ?? 0 }); return res.end(req.method === 'HEAD' ? undefined : im?.png); }
        const key = `${req.method} ${p.slice(5)}`; if (!Object.hasOwn(api, key)) fail(404, 'route');
        const [auth, fn] = api[key]; if (auth && !u) fail(401, 'join');
        if (req.method === 'POST' && !req.headers['content-type']?.startsWith('application/json')) fail(415, 'json');
        const body = req.method === 'POST' ? await readBody(req) : Object.fromEntries(url.searchParams);
        for (const v of Object.values(body)) if (v && typeof v === 'object' && !Array.isArray(v)) fail(400, 'input');
        return send(200, fn(body, u, { req, res, ip, secure: trust && req.headers['x-forwarded-proto'] === 'https' }));
      }
      if (p === '/ad/video' && ads.video?.vast) {
        // Our own player: it may fetch ad data and media from anywhere, but runs no script except /vast.js.
        res.writeHead(200, { 'Content-Type': MIME['.html'], 'Cache-Control': 'no-store', 'Content-Security-Policy': `default-src 'none'; script-src 'self'; style-src 'unsafe-inline'; connect-src ${AD_SRC}; media-src ${AD_SRC}; img-src ${AD_SRC}; base-uri 'none'; form-action 'none'; frame-ancestors 'self'` });
        return res.end(`<!doctype html><meta charset="utf-8"><style>html,body{margin:0;height:100%;background:#000}video{width:100%;height:100%;object-fit:contain;cursor:pointer}</style><body data-vast="${String(ads.video.vast).replace(/[&"<>]/g, c => `&#${c.charCodeAt(0)};`)}"><video playsinline></video><script src="/vast.js"></script>`);
      }
      if (p.startsWith('/ad/')) {
        const s = Object.hasOwn(ads.slots, p.slice(4)) ? ads.slots[p.slice(4)] : null; if (!s?.html) { res.writeHead(404); return res.end(); }
        // Third-party ad code runs in an opaque origin: it cannot read this site's cookies or page.
        res.writeHead(200, { 'Content-Type': MIME['.html'], 'Content-Security-Policy': "sandbox allow-scripts allow-popups allow-popups-to-escape-sandbox; frame-ancestors 'self'" });
        return res.end(`<!doctype html><meta charset="utf-8"><style>body{margin:0;display:grid;place-items:center}</style>${s.html}`);
      }
      if (p === '/visits.json' || p === '/visits.svg') {
        const svg = p.endsWith('svg'); res.writeHead(200, { 'Content-Type': svg ? 'image/svg+xml' : 'application/json', 'Cache-Control': 'public, max-age=300', 'Access-Control-Allow-Origin': '*' });
        return res.end(req.method === 'HEAD' ? undefined : svg ? badge(visits().visits) : JSON.stringify(visits()));
      }
      if (p === '/ads.txt') { res.writeHead(ads.adsTxt ? 200 : 404, { 'Content-Type': 'text/plain' }); return res.end(ads.adsTxt ?? ''); }
      const f = path.join(PUB, path.normalize(p));
      if (f.startsWith(PUB + path.sep) && path.extname(f) && path.extname(f) !== '.html') {
        if (!fs.existsSync(f)) { res.writeHead(404); return res.end(); }
        const st = fs.statSync(f), tag = `"${st.size.toString(36)}-${Math.floor(st.mtimeMs).toString(36)}"`, imm = f.endsWith('.webp') || f.endsWith('three.js'), h = { 'Content-Type': MIME[path.extname(f)] ?? 'application/octet-stream', 'Cache-Control': imm ? 'public, max-age=86400' : 'no-cache, no-store, must-revalidate', ...(imm ? {} : { 'CDN-Cache-Control': 'no-store' }), ETag: tag, Vary: 'Accept-Encoding' };
        if (req.headers['if-none-match'] === tag) { res.writeHead(304, h); return res.end(); }
        const text = /\.(js|css|svg)$/.test(f) && /\bgzip\b/.test(req.headers['accept-encoding'] ?? ''); if (!text) { res.writeHead(200, h); return fs.createReadStream(f).pipe(res); }
        if (zipped.get(f)?.tag !== tag) zipped.set(f, { tag, body: gzipSync(fs.readFileSync(f)) }); res.writeHead(200, { ...h, 'Content-Encoding': 'gzip' }); return res.end(zipped.get(f).body);
      }
      page(req, res, p);
    } catch (e) {
      if (res.headersSent) return res.end();
      if (e instanceof Http) return send(e.status, { error: e.message });
      if (e instanceof Rejected) return send(422, { error: 'mod_' + e.message });
      if (e.code === 'ERR_INVALID_ARG_TYPE' || e.code === 'ERR_INVALID_URL') return send(400, { error: 'input' });
      if (e instanceof URIError) return send(400, { error: 'url' });
      console.error(e); send(500, { error: 'server' });
    }
  });
  server.headersTimeout = 15000; server.requestTimeout = 20000; server.maxHeadersCount = 60;
  server.on('upgrade', (req, socket, head) => {
    socket.on('error', () => {}); const ip = (process.env.TRUST_PROXY === '1' && req.headers['x-forwarded-for']?.split(',').at(-1).trim()) || req.socket.remoteAddress;
    let u; try { u = req.url === '/api/arena' ? userOf(req) : null; } catch {}
    if (!u || u.banned || !limit('ws' + u.id, 30, 60000) || !take('w' + ip, 200)) return socket.end('HTTP/1.1 401 Unauthorized\r\nConnection: close\r\n\r\n');
    socket.on('close', () => give('w' + ip)); accept(req, socket, head, ws => arena.connect(ws, { id: u.id, nick: u.nick, cc: u.cc }));
  });
  return { server, db, rooms, cup, arena, close() { arena.close(); clearInterval(skyTick); canvas.close(); clearInterval(timer); clearInterval(beat); server.closeAllConnections(); server.close(); db.close(); } };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.PORT || 4027);
  const app = createApp(); app.server.listen(port, () => console.log(`23.59 PARTY on http://localhost:${port}`));
  for (const sig of ['SIGTERM', 'SIGINT']) process.once(sig, () => { app.close(); process.exit(0); });
}
