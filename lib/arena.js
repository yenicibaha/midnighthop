// Arena rooms: matchmaking by nationality, live matches and results.
import { randomInt } from 'node:crypto';
import { Match, GAMES, NAMES, DT } from '../public/shared/games.js';
import { limit } from './moderation.js';
export const TEAM = 4;
const LOBBY = 10000, POOL = ['TR', 'BR', 'JP', 'DE', 'US', 'KR', 'FR', 'MX', 'IT', 'ES', 'GB', 'AR', 'PL', 'IN', 'NG', 'SE', 'GR', 'EG'];
const ALPHA = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', pick = a => a[randomInt(a.length)];

// Teams come from nationality. Empty seats and missing rivals are bots, always labelled as such.
export function makeTeams(users, max, priv) {
  const by = new Map(); for (const u of users) by.set(u.cc, [...(by.get(u.cc) ?? []), u]);
  let teams = [...by].map(([cc, l]) => ({ cc, players: l }));
  if (priv && teams.length === 1 && users.length > 1) { const l = teams[0].players; teams = [0, 1].map(k => ({ cc: teams[0].cc, tag: 'AB'[k], players: l.filter((_, i) => i % 2 === k) })); }
  const size = Math.max(2, ...teams.map(t => t.players.length)), want = Math.max(teams.length, teams[0].tag ? 2 : Math.min(max, 3));
  const spare = POOL.filter(cc => !by.has(cc)); while (teams.length < want) teams.push({ cc: spare.splice(randomInt(spare.length), 1)[0], bots: true, players: [] });
  for (const t of teams) { t.players = t.players.map(u => ({ id: u.id, nick: u.nick, bot: false })); for (let i = 1; t.players.length < size; i++) t.players.push({ id: `bot:${t.cc}${t.tag ?? ''}${i}`, nick: `Bot ${i}`, bot: true }); }
  return teams;
}

export class Arena {
  constructor({ onResult, lobby = LOBBY } = {}) { this.rooms = new Map(); this.socks = new Map(); this.onResult = onResult; this.lobby = lobby; this.last = performance.now(); this.acc = 0; this.timer = setInterval(() => this.tick(), 1000 / 30); }
  close() { clearInterval(this.timer); for (const s of this.socks.values()) s.ws.close(); }
  summary() { const live = {}; for (const r of this.rooms.values()) if (!r.priv) live[r.game] = (live[r.game] ?? 0) + r.members.size; return { live, players: this.socks.size }; }
  kick(id) { this.socks.get(id)?.ws.close(); }
  connect(ws, user) {
    const old = this.socks.get(user.id); if (old) { old.ws.send({ t: 'err', e: 'tab' }); old.ws.close(); } const c = { ws, user, room: null }; this.socks.set(user.id, c);
    ws.onmessage = m => { if (!limit('wm' + user.id, 80, 1000)) return; try { this.on(c, m); } catch (e) { console.error(e); } };
    ws.onclose = () => { this.leave(c); if (this.socks.get(user.id) === c) this.socks.delete(user.id); };
  }
  on(c, m) {
    const r = c.room;
    if (m.t === 'i') { const p = r?.match?.ps.find(p => p.id === c.user.id); if (!p) return; const x = Number(m.x) || 0, y = Number(m.y) || 0, l = Math.max(1, Math.hypot(x, y)); if (!Number.isFinite(l)) return; p.in = { x: x / l, y: y / l }; if (m.a) p.tap = Math.min(3, p.tap + 1); return; }
    if (m.t === 'p') return c.ws.send({ t: 'p', n: Number(m.n) || 0 });
    if (m.t === 'join') { if (r) this.leave(c); if (!limit('aj' + c.user.id, 20, 60000)) return c.ws.send({ t: 'err', e: 'slow' }); return this.join(c, m); }
    if (m.t === 'leave') return this.leave(c);
    if (r?.priv && r.host === c.user.id && r.phase === 'lobby') { if (m.t === 'game' && NAMES.includes(m.g)) { r.game = m.g; this.lobbyMsg(r); } if (m.t === 'go') this.start(r); }
  }
  fits(r, cc) { const n = new Map(); for (const x of r.members.values()) n.set(x.user.cc, (n.get(x.user.cc) ?? 0) + 1); return r.members.size < 16 && (n.has(cc) ? n.get(cc) < TEAM : n.size < GAMES[r.game].teams); }
  join(c, m) {
    let r;
    if (m.code) { r = this.rooms.get(String(m.code).toUpperCase()); if (!r?.priv) return c.ws.send({ t: 'err', e: 'room' }); if (r.members.size >= 8) return c.ws.send({ t: 'err', e: 'full' }); }
    else {
      const game = NAMES.includes(m.game) ? m.game : pick(NAMES);
      if (!m.priv) r = [...this.rooms.values()].find(x => !x.priv && x.game === game && x.phase === 'lobby' && this.fits(x, c.user.cc));
      if (!r) { if (this.rooms.size > 400) return c.ws.send({ t: 'err', e: 'full' }); let code; do { code = Array.from({ length: 5 }, () => pick(ALPHA)).join(''); } while (this.rooms.has(code)); r = { code, game, priv: !!m.priv, host: c.user.id, phase: 'lobby', members: new Map(), at: m.priv ? null : performance.now() + this.lobby }; this.rooms.set(code, r); }
    }
    r.members.set(c.user.id, c); c.room = r;
    if (r.phase === 'play') { const p = r.match.ps.find(p => p.id === c.user.id); if (p) p.bot = false; c.ws.send({ t: 'start', me: c.user.id, ...r.match.world(), c: r.match.t, grid: r.match.grid && [...r.match.grid] }); } else this.lobbyMsg(r);
  }
  leave(c) {
    const r = c.room; if (!r) return; c.room = null; if (r.members.get(c.user.id) === c) r.members.delete(c.user.id);
    const p = r.match?.ps.find(p => p.id === c.user.id); if (p) p.bot = true; // a bot takes over so the team is not stuck
    if (!r.members.size) return void this.rooms.delete(r.code); if (r.host === c.user.id) r.host = r.members.keys().next().value; if (r.phase === 'lobby') this.lobbyMsg(r);
  }
  // Everyone gets the same snapshot; each player also gets the full state of their own ball.
  snaps(r) { const s = JSON.stringify(r.match.snap()).slice(0, -1); for (const c of r.members.values()) { if (c.ws.behind) continue; const p = r.match.ps.find(p => p.id === c.user.id); c.ws.send(p ? `${s},"m":${JSON.stringify(r.match.mine(p))}}` : s + '}'); } }
  cast(r, o) { const s = JSON.stringify(o); for (const c of r.members.values()) if (o.t !== 's' || !c.ws.behind) c.ws.send(s); }
  lobbyMsg(r) { this.cast(r, { t: 'lobby', game: r.game, code: r.priv ? r.code : null, host: r.host, left: r.at && Math.max(0, r.at - performance.now()), ps: [...r.members.values()].map(c => ({ id: c.user.id, nick: c.user.nick, cc: c.user.cc })) }); }
  start(r) {
    const max = GAMES[r.game].teams; let users = [...r.members.values()].map(c => c.user);
    // A private room can hold more countries or team-mates than a game allows: the rest watch this round.
    const seen = new Map(); users = users.filter(u => { const n = seen.get(u.cc) ?? 0; if ((!n && seen.size >= max) || (n >= TEAM && new Set(users.map(x => x.cc)).size > 1)) return false; seen.set(u.cc, n + 1); return true; });
    r.match = new Match(r.game, makeTeams(users, max, r.priv)); r.phase = 'play'; r.wait = 3; r.ranked = !r.priv && seen.size > 1; const w = r.match.world(); for (const c of r.members.values()) c.ws.send({ t: 'start', me: c.user.id, ...w, wait: 3, ranked: r.ranked });
  }
  finish(r) {
    const m = r.match, rank = m.ranking().map(x => ({ cc: m.teams[x.k].cc, tag: m.teams[x.k].tag, k: x.k, score: x.s, place: x.place, bots: !!m.teams[x.k].bots, pts: r.ranked && !m.teams[x.k].bots ? Math.max(0, 4 - x.place) : 0 }));
    // Points count only when at least two countries had real players.
    if (r.ranked) this.onResult?.(rank.filter(x => !x.bots)); this.cast(r, { t: 'end', rank, ranked: r.ranked, priv: r.priv }); r.match = null;
    if (r.priv) { r.phase = 'lobby'; this.lobbyMsg(r); } else { for (const c of r.members.values()) c.room = null; this.rooms.delete(r.code); }
  }
  tick() {
    const t = performance.now(), dt = Math.min(.1, (t - this.last) / 1000); this.last = t; this.acc += dt; const n = Math.floor(this.acc / DT); this.acc -= n * DT;
    for (const r of [...this.rooms.values()]) {
      if (r.phase === 'lobby') { if (r.at && t >= r.at) this.start(r); continue; }
      if (r.wait > 0) { r.wait -= dt; if (!r.sent) { r.sent = 1; this.snaps(r); } continue; } r.sent = 0;
      for (let i = 0; i < n && !r.match.over; i++) r.match.step(); this.snaps(r); if (r.match.over) this.finish(r);
    }
  }
}
