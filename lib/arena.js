// Arena rooms: crews of friends, duels, country matchmaking, live matches, chat and results.
import { randomInt } from 'node:crypto';
import { Match, GAMES, NAMES, DT } from '../public/shared/games.js';
import { clean, limit, Rejected } from './moderation.js';
export const TEAM = 4, MODES = ['crew', 'vs', 'land'], QUICK = 8;
const LOBBY = 10000, POOL = ['TR', 'BR', 'JP', 'DE', 'US', 'KR', 'FR', 'MX', 'IT', 'ES', 'GB', 'AR', 'PL', 'IN', 'NG', 'SE', 'GR', 'EG'];
const ALPHA = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', pick = a => a[randomInt(a.length)];

// Country teams. In a private room where everyone is from one country, they split into A and B.
const lands = (users, priv) => {
  const by = new Map(); for (const u of users) by.set(u.cc, [...(by.get(u.cc) ?? []), u]);
  if (priv && by.size === 1 && users.length > 1) return [0, 1].map(k => ({ cc: users[0].cc, tag: 'AB'[k], users: users.filter((_, i) => i % 2 === k) }));
  return [...by].map(([cc, l]) => ({ cc, users: l }));
};
// Empty seats and missing rivals are bots, always labelled as such. Every ball wears its own player's flag.
function fill(groups, max) {
  const teams = groups.map(g => ({ cc: g.cc, tag: g.tag, crew: g.crew, bots: !g.users.length || undefined, players: g.users.map(u => ({ id: u.id, nick: u.nick, cc: u.cc, bot: false })) }));
  const size = Math.max(2, ...teams.map(t => t.players.length)), want = Math.max(teams.length, teams[0].tag ? 2 : Math.min(max, 3));
  // Nobody faces bots from their own country just because they play in a friend's team.
  const spare = POOL.filter(cc => !teams.some(t => t.cc === cc || t.players.some(p => p.cc === cc))); while (teams.length < want) teams.push({ cc: spare.splice(randomInt(spare.length), 1)[0], bots: true, players: [] });
  teams.forEach((t, k) => { for (let i = 1; t.players.length < size; i++) t.players.push({ id: `bot:${k}:${i}`, nick: `Bot ${i}`, cc: t.cc, bot: true }); });
  return teams;
}
export const makeTeams = (users, max, priv) => fill(lands(users, priv), max);

export class Arena {
  constructor({ onResult, onChat, lobby = LOBBY } = {}) { this.rooms = new Map(); this.socks = new Map(); this.onResult = onResult; this.onChat = onChat; this.lobby = lobby; this.last = performance.now(); this.acc = 0; this.timer = setInterval(() => this.tick(), 1000 / 30); }
  close() { clearInterval(this.timer); for (const s of this.socks.values()) s.ws.close(); }
  summary() { const live = {}; for (const r of this.rooms.values()) if (!r.priv) live[r.game] = (live[r.game] ?? 0) + r.members.size; return { live, players: this.socks.size }; }
  kick(id) { this.socks.get(id)?.ws.close(); }
  hide(id) { for (const c of this.socks.values()) if (c.room) c.ws.send({ t: 'ch', id }); }
  connect(ws, user) {
    const old = this.socks.get(user.id); if (old) { old.ws.send({ t: 'err', e: 'tab' }); old.ws.close(); } const c = { ws, user, room: null, party: null }; this.socks.set(user.id, c);
    ws.onmessage = m => { if (!limit('wm' + user.id, 80, 1000)) return; try { this.on(c, m); } catch (e) { console.error(e); } };
    ws.onclose = () => { this.leave(c); if (this.socks.get(user.id) === c) this.socks.delete(user.id); };
  }
  on(c, m) {
    const r = c.room;
    if (m.t === 'i') { const p = r?.match?.ps.find(p => p.id === c.user.id); if (!p) return; const x = Number(m.x) || 0, y = Number(m.y) || 0, l = Math.max(1, Math.hypot(x, y)); if (!Number.isFinite(l)) return; p.in = { x: x / l, y: y / l }; if (m.a) p.tap = Math.min(3, p.tap + 1); return; }
    if (m.t === 'p') return c.ws.send({ t: 'p', n: Number(m.n) || 0 });
    if (m.t === 'join') { if (r) this.leave(c); if (!limit('aj' + c.user.id, 20, 60000)) return c.ws.send({ t: 'err', e: 'slow' }); return m.rand && !m.code ? this.meet(c, m) : this.join(c, m); }
    if (m.t === 'leave') return this.leave(c);
    if (m.t === 'c') return this.chat(c, m);
    if (m.t === 'back') { if (c.party?.host === c.user.id && r.phase === 'lobby') this.recall(c.party); return; }
    if (!r?.priv || r.phase !== 'lobby') return;
    if (m.t === 'side' && r.mode === 'vs' && (m.s === 0 || m.s === 1)) { if (this.side(r, m.s).filter(x => x !== c).length < TEAM) c.side = m.s; return this.lobbyMsg(r); }
    if (r.host !== c.user.id) return;
    if (m.t === 'game' && NAMES.includes(m.g)) { r.game = m.g; this.lobbyMsg(r); }
    if (m.t === 'mode' && MODES.includes(m.m)) { if (m.m === 'crew' && r.members.size > TEAM) return c.ws.send({ t: 'no', e: 'crew' }); r.mode = m.m; this.lobbyMsg(r); }
    if (m.t === 'go') this.start(r);
    if (m.t === 'find' && r.mode === 'crew') this.find(r);
  }
  side(r, s) { return [...r.members.values()].filter(x => x.side === s); }
  // Whom a player belongs with: their crew, their side, or their country.
  key(r, c) { return c.party ? '#' + c.party.code : !r.priv ? c.user.cc : r.mode === 'crew' ? '#' + r.code : r.mode === 'vs' ? 'AB'[c.side] : c.user.cc; }
  // Only whole groups join a public match: a country adds players one by one, a crew takes a team of its own.
  fits(r, key, n) { const by = new Map(); for (const x of r.members.values()) { const k = this.key(r, x); by.set(k, (by.get(k) ?? 0) + 1); } return r.members.size + n <= 16 && (by.has(key) ? by.get(key) + n <= TEAM : by.size < GAMES[r.game].teams); }
  open(o) { let code; do { code = Array.from({ length: 5 }, () => pick(ALPHA)).join(''); } while (this.rooms.has(code)); const r = { code, phase: 'lobby', members: new Map(), parties: new Set(), at: o.priv ? null : performance.now() + this.lobby, ...o }; this.rooms.set(code, r); return r; }
  seek(game, key, n) { return [...this.rooms.values()].find(x => !x.priv && x.game === game && x.phase === 'lobby' && this.fits(x, key, n)); }
  join(c, m) {
    const no = e => c.ws.send({ t: 'err', e }); let r;
    // Back from a phone call or a lost connection: take your own ball over again.
    if (m.back) { r = [...this.rooms.values()].find(x => x.match?.ps.some(p => p.id === c.user.id)); if (r && !m.code) return this.enter(r, c); r = null; }
    if (m.code) {
      r = this.rooms.get(String(m.code).toUpperCase()); if (!r?.priv) return no('room'); if (r.members.size >= (r.mode === 'crew' ? TEAM : 8)) return no('full');
      if (r.away?.match?.ps.some(p => p.id === c.user.id)) { r.members.set(c.user.id, c); c.party = r; return this.enter(r.away, c); }
      const n = [0, 1].map(s => this.side(r, s).length); c.side = n[1] < n[0] ? 1 : 0;
    } else {
      const game = NAMES.includes(m.game) ? m.game : pick(NAMES); if (!m.priv) r = this.seek(game, c.user.cc, 1);
      if (!r) { if (this.rooms.size > 400) return no('full'); r = this.open({ game, priv: !!m.priv, mode: MODES.includes(m.mode) ? m.mode : 'crew', host: c.user.id }); c.side = 0; }
    }
    this.enter(r, c);
  }
  // No friend around? People come first: someone waiting for this game, then someone waiting for any game,
  // then a bot's seat beside someone who already plays. Bots fill in only when nobody else is there.
  meet(c, m) {
    c.not = new Set((Array.isArray(m.not) ? m.not : []).slice(0, 200).map(String)); const game = NAMES.includes(m.game) ? m.game : null, now = performance.now();
    const l = [...this.rooms.values()].filter(r => r.rand && r.mode === 'crew' && r.members.size && r.members.size < TEAM && [...r.members.values()].every(x => !c.not.has(x.user.id) && !x.not?.has(c.user.id))).sort((a, b) => (b.game === game) - (a.game === game));
    let r = l.find(r => r.open && r.phase === 'lobby'); if (r) { if (r.members.size === 1) r.at = now + this.lobby / 2; return this.enter(r, c); }
    for (r of l) { const p = this.seat(r); if (!p) continue; Object.assign(p, { id: c.user.id, nick: c.user.nick, cc: c.user.cc, bot: false, in: { x: 0, y: 0 }, tap: 0 }); c.ws.send({ t: 'crew', code: r.code, host: r.host }); this.enter(r, c); for (const x of r.members.values()) if (x !== c) { this.state(r, x); x.ws.send({ t: 'in', nick: c.user.nick, cc: c.user.cc }); } return; }
    if (this.rooms.size > 400) return c.ws.send({ t: 'err', e: 'full' }); this.enter(this.open({ game: game ?? pick(NAMES), priv: true, rand: true, open: true, mode: 'crew', host: c.user.id, at: now + this.lobby * 1.2 }), c);
  }
  // A bot on the player's own team, while enough of the match is left to be worth joining.
  seat(r) { return r.phase === 'play' && !r.match.over && r.match.t < GAMES[r.game].secs * .45 ? r.match.ps.find(p => p.team === 0 && String(p.id).startsWith('bot:') && !(p.out > 0)) : null; }
  // Time is up: a pair looks for human rivals, and so does a single player if some are waiting. Otherwise the bots start at once.
  due(r) { if (!r.rand || r.mode !== 'crew') return this.start(r); const n = r.members.size; r.at = null; r.open = false; if (n > 1 || this.seek(r.game, '#' + r.code, n)) this.find(r); else this.start(r); }
  state(r, c) { c.ws.send({ t: 'start', me: c.user.id, ...r.match.world(), c: r.match.t, wait: Math.max(0, r.wait), ranked: r.ranked, grid: r.match.grid && [...r.match.grid] }); }
  enter(r, c) {
    r.members.set(c.user.id, c); c.room = r;
    if (r.phase === 'play') { const p = r.match.ps.find(p => p.id === c.user.id); if (p) p.bot = false; this.state(r, c); } else this.lobbyMsg(r);
  }
  // A crew goes looking for rivals: all of them move into a public match and come home afterwards.
  find(p) {
    const n = p.members.size, key = '#' + p.code; if (!limit('af' + p.code, 12, 60000)) return this.socks.get(p.host)?.ws.send({ t: 'no', e: 'slow' });
    const r = this.seek(p.game, key, n) ?? this.open({ game: p.game, priv: false, host: p.host }); p.away = r; p.phase = 'away'; p.at = null; p.open = false; r.parties.add(p);
    for (const c of p.members.values()) { c.party = p; c.room = r; r.members.set(c.user.id, c); } this.lobbyMsg(r);
  }
  recall(p) {
    const r = p.away; p.away = null; p.phase = 'lobby'; if (r) { r.parties.delete(p); for (const c of p.members.values()) if (c.room === r) { r.members.delete(c.user.id); c.room = p; c.party = null; } if (this.rooms.has(r.code)) r.members.size ? r.phase === 'lobby' && this.lobbyMsg(r) : this.shut(r); }
    if (!p.members.size) return void this.rooms.delete(p.code); if (!p.members.has(p.host)) p.host = p.members.keys().next().value; this.lobbyMsg(p);
  }
  shut(r) { this.rooms.delete(r.code); for (const p of [...r.parties]) if (p.away === r) this.recall(p); }
  leave(c) {
    const r = c.room, p = c.party; c.room = c.party = null; if (p) this.drop(p, c); if (r) this.drop(r, c);
  }
  drop(r, c) {
    if (r.members.get(c.user.id) !== c) return; r.members.delete(c.user.id);
    const p = r.match?.ps.find(p => p.id === c.user.id); if (p) { p.bot = true; p.in = { x: 0, y: 0 }; } // a bot takes over so the team is not stuck
    if (!r.members.size) return void (r.away || this.shut(r)); if (r.host === c.user.id) r.host = r.members.keys().next().value; if (r.open && r.members.size === 1) r.at = performance.now() + this.lobby * 1.2; if (r.phase !== 'play') this.lobbyMsg(r);
  }
  // Everyone gets the same snapshot; each player also gets the full state of their own ball.
  snaps(r) { const s = JSON.stringify(r.match.snap()).slice(0, -1); for (const c of r.members.values()) { if (c.ws.behind) continue; const p = r.match.ps.find(p => p.id === c.user.id); c.ws.send(p ? `${s},"m":${JSON.stringify(r.match.mine(p))}}` : s + '}'); } }
  // While a crew is away, only the friends still waiting in its own room are listed as its audience.
  cast(r, o) { const s = JSON.stringify(o); for (const c of r.members.values()) if (c.room === r) c.ws.send(s); }
  lobbyMsg(r) {
    const all = [...r.members.values()], ps = all.map(c => ({ id: c.user.id, nick: c.user.nick, cc: c.user.cc, k: this.key(r, c), side: r.mode === 'vs' ? c.side : undefined })), crews = Object.fromEntries([...r.parties].map(p => ['#' + p.code, p.members.get(p.host)?.user.nick]));
    this.cast(r, { t: 'lobby', game: r.game, mode: r.priv ? r.mode : 'open', rand: !!r.rand, open: !!r.open, crews, away: r.phase === 'away', host: r.host, left: r.at && Math.max(0, r.at - performance.now()), ps, code: r.priv ? r.code : null });
    // Crew members in a public lobby also learn their own room, so they can invite and return.
    for (const p of r.parties) for (const c of p.members.values()) if (c.room === r) c.ws.send({ t: 'crew', code: p.code, host: p.host });
  }
  groups(r) {
    const all = [...r.members.values()];
    if (r.priv && r.mode === 'crew') { const h = r.members.get(r.host).user; return [{ cc: h.cc, crew: h.nick, users: all.slice(0, TEAM).map(c => c.user) }]; }
    if (r.priv && r.mode === 'vs') return [0, 1].map(s => { const l = this.side(r, s).slice(0, TEAM).map(c => c.user); return { cc: l[0]?.cc ?? all[0].user.cc, tag: 'AB'[s], users: l }; });
    if (r.priv) { // more countries or team-mates than a game allows: the rest watch this round
      const max = GAMES[r.game].teams, many = new Set(all.map(c => c.user.cc)).size > 1, seen = new Map();
      return lands(all.map(c => c.user).filter(u => { const n = seen.get(u.cc) ?? 0; if ((!n && seen.size >= max) || (n >= TEAM && many)) return false; seen.set(u.cc, n + 1); return true; }), true);
    }
    const by = new Map(); for (const c of all) { const k = this.key(r, c); by.set(k, [...(by.get(k) ?? []), c]); }
    return [...by.values()].map(l => { const h = l[0].party && (l[0].party.members.get(l[0].party.host) ?? l[0]).user; return { cc: h ? h.cc : l[0].user.cc, crew: h?.nick, users: l.map(c => c.user) }; });
  }
  start(r) {
    if (r.priv) { r.at = null; r.open = false; } const g = this.groups(r); r.match = new Match(r.game, fill(g, GAMES[r.game].teams)); r.phase = 'play'; r.wait = 3; r.ranked = !r.priv && g.filter(x => !x.crew).length > 1;
    const w = r.match.world(); for (const c of r.members.values()) c.ws.send({ t: 'start', me: c.user.id, ...w, wait: 3, ranked: r.ranked });
  }
  finish(r) {
    const m = r.match, rank = m.ranking().map(x => { const q = m.teams[x.k]; return { cc: q.cc, tag: q.tag, crew: q.crew, k: x.k, score: x.s, place: x.place, bots: !!q.bots, pts: r.ranked && !q.bots && !q.crew ? Math.max(0, 4 - x.place) : 0 }; });
    // Points count only when at least two countries had real players. Crews of friends play for fun.
    if (r.ranked) this.onResult?.(rank.filter(x => !x.bots && !x.crew)); r.match = null;
    for (const c of r.members.values()) c.ws.send({ t: 'end', rank, ranked: r.ranked, priv: r.priv || !!c.party });
    if (r.priv) { r.phase = 'lobby'; this.lobbyMsg(r); } else { for (const c of r.members.values()) if (!c.party) c.room = null; this.shut(r); }
  }
  // Team and match chat. The text passes the same filter and speed limits as the public rooms.
  chat(c, m) {
    const r = c.room; if (!r) return; const no = e => c.ws.send({ t: 'no', e }), team = m.to === 'team', q = Number.isInteger(m.q) && m.q >= 0 && m.q < QUICK ? m.q : null; let text;
    if (q == null) { try { text = clean(m.text, 160); } catch (e) { if (e instanceof Rejected) return no('mod_' + e.message); throw e; } }
    if (!limit('c1:' + c.user.id, 3, 3000) || !limit('c2:' + c.user.id, 24, 60000)) return no('slow');
    const ps = r.match?.ps, mine = ps?.find(p => p.id === c.user.id)?.team, crew = c.party ?? (r.priv && r.mode === 'crew' ? r : null), key = this.key(r, c);
    const to = !team ? [...r.members.values()] : crew ? [...crew.members.values()] : [...r.members.values()].filter(x => (ps ? ps.find(p => p.id === x.user.id)?.team === mine : this.key(r, x) === key));
    const u = c.user, id = q == null ? this.onChat?.(`M:${r.code}${team ? ':' + key : ''}`, u, text) ?? null : null, s = JSON.stringify({ t: 'c', to: team ? 'team' : 'all', m: { id, uid: u.id, nick: u.nick, cc: u.cc, text, q } }); for (const x of to) x.ws.send(s);
  }
  tick() {
    const t = performance.now(), dt = Math.min(.1, (t - this.last) / 1000); this.last = t; this.acc += dt; const n = Math.floor(this.acc / DT); this.acc -= n * DT;
    for (const r of [...this.rooms.values()]) {
      if (r.phase !== 'play') { if (r.phase === 'lobby' && r.at && t >= r.at) this.due(r); continue; }
      if (r.wait > 0) { r.wait -= dt; if (!r.sent) { r.sent = 1; this.snaps(r); } continue; } r.sent = 0;
      for (let i = 0; i < n && !r.match.over; i++) r.match.step(); this.snaps(r); if (r.match.over) this.finish(r);
    }
  }
}
