import { randomInt } from 'node:crypto';
export const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = randomInt(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };

// 3x9 card, five numbers per row, every column used. 0 marks an empty cell.
export function makeCard() {
  let rows;
  do { rows = [0, 1, 2].map(() => new Set(shuffle([...Array(9).keys()]).slice(0, 5))); }
  while (![...Array(9).keys()].every(c => rows.some(r => r.has(c))));
  const card = [0, 1, 2].map(() => Array(9).fill(0));
  for (let c = 0; c < 9; c++) {
    const lo = c === 0 ? 1 : c * 10, hi = c === 8 ? 90 : c * 10 + 9;
    const used = [0, 1, 2].filter(r => rows[r].has(c));
    const nums = shuffle(Array.from({ length: hi - lo + 1 }, (_, i) => lo + i)).slice(0, used.length).sort((a, b) => a - b);
    used.forEach((r, i) => { card[r][c] = nums[i]; });
  }
  return card;
}
export const fullRows = (card, drawn) => card.filter(r => r.every(n => !n || drawn.includes(n))).length;

export class Room {
  constructor(code, host, { messages = ['', '', ''], speed = 5, open = false } = {}) {
    Object.assign(this, { code, host: host.id, hostName: host.nick, cc: host.cc, messages, speed, open, players: new Map(), touched: Date.now() });
    this.reset();
  }
  reset() {
    this.status = 'lobby'; this.bag = shuffle(Array.from({ length: 90 }, (_, i) => i + 1));
    this.drawn = []; this.prizes = [null, null, null]; this.nextAt = 0;
    for (const p of this.players.values()) { p.cards = p.cards.map(makeCard); p.locked = 0; }
  }
  join(u) {
    if (this.players.has(u.id)) return true;
    if (this.players.size >= 60) return false;
    this.players.set(u.id, { id: u.id, nick: u.nick, cc: u.cc, cards: [makeCard()], locked: 0 });
    return true;
  }
  setCards(id, n) {
    const p = this.players.get(id);
    if (!p || this.status !== 'lobby') return false;
    p.cards = Array.from({ length: n }, makeCard); return true;
  }
  start(t) { if (this.status === 'done') this.reset(); this.status = 'playing'; this.nextAt = t + 3000; }
  tick(t) {
    if (this.status !== 'playing' || t < this.nextAt) return null;
    if (!this.bag.length) { this.status = 'done'; return { done: true }; }
    const n = this.bag.pop(); this.drawn.push(n); this.nextAt = t + this.speed * 1000;
    return { n };
  }
  // Everyone who claims before the next draw shares the prize.
  claim(id, t = Date.now()) {
    const p = this.players.get(id), k = this.drawn.length;
    if (!p || !['playing', 'paused'].includes(this.status)) return { error: 'state' };
    if (p.locked > k) return { error: 'locked' };
    const best = Math.max(...p.cards.map(c => fullRows(c, this.drawn))), won = [];
    for (let i = 0; i < best; i++) {
      const z = this.prizes[i];
      if (!z) { this.prizes[i] = { at: k, who: [p.nick], ids: [id] }; won.push(i); }
      else if (z.at === k && !z.ids.includes(id)) { z.who.push(p.nick); z.ids.push(id); won.push(i); }
    }
    if (!won.length) { if (!best) p.locked = k + 3; return { error: best ? 'taken' : 'false' }; }
    // Hold the draw for a moment so ties can still claim, then end the game.
    if (won.includes(2)) { this.nextAt = Math.max(this.nextAt, t + 5000); this.finishing = true; }
    return { won };
  }
  view(id) {
    const me = this.players.get(id);
    return {
      code: this.code, host: this.host === id, hostName: this.hostName, cc: this.cc, status: this.status, speed: this.speed, open: this.open,
      drawn: this.drawn, cards: me?.cards ?? null,
      players: [...this.players.values()].map(({ nick, cc }) => ({ nick, cc })),
      prizes: this.prizes.map((z, i) => z && { who: z.who, msg: this.messages[i] }),
    };
  }
}
