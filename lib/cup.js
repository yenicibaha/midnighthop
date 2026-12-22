import { randomUUID } from 'node:crypto';
import { makeQuestions, publicQ, points, QUESTION_MS } from './questions.js';
import { shuffle } from './tombala.js';
export const TEAM = 5, SQUAD = 10, ROUNDS = 8, REVEAL_MS = 4000;

// Country Cup: the top 5 qualifiers are starters, 6-10 are substitutes.
export class Cup {
  constructor({ interval, squad, onResult, emit, isOnline = () => true, t }) {
    Object.assign(this, { interval, squad, onResult, emit, isOnline, checked: new Map(), matches: new Map() });
    this.kickoff = this.next(t);
  }
  next(t) { return (Math.floor(t / this.interval) + 1) * this.interval; }
  checkin(u) {
    if (!this.squad(u.cc).some(p => p.id === u.id)) return false;
    this.checked.set(u.id, u.cc); return true;
  }
  tick(t) {
    for (const m of this.matches.values()) if (t >= m.until) this.advance(m, t);
    if (t >= this.kickoff) { this.kickoff = this.next(t); this.pair(t); }
  }
  pair(t) {
    const teams = new Map();
    for (const [id, cc] of this.checked) if (!this.isOnline(id)) this.checked.delete(id); else if (!teams.has(cc)) teams.set(cc, []);
    const busy = new Set([...this.matches.values()].filter(m => m.phase !== 'done').flatMap(m => m.sides.map(s => s.cc)));
    for (const [cc, list] of teams) {
      // Squad order is qualifier rank, so starters come first and substitutes fill empty seats.
      list.push(...this.squad(cc).filter(p => this.checked.get(p.id) === cc));
      if (!list.length || busy.has(cc)) teams.delete(cc);
    }
    const order = shuffle([...teams.keys()]);
    while (order.length >= 2) {
      const pairCc = [order.pop(), order.pop()];
      const n = Math.min(TEAM, ...pairCc.map(c => teams.get(c).length));
      const m = { id: randomUUID().slice(0, 8), qs: makeQuestions(ROUNDS), i: -1, phase: 'intro', until: t + 6000, answers: new Map(),
        sides: pairCc.map(cc => ({ cc, score: 0, lineup: teams.get(cc).slice(0, n).map(p => ({ id: p.id, nick: p.nick, pts: 0, miss: 0 })), bench: teams.get(cc).slice(n).map(p => ({ id: p.id, nick: p.nick, pts: 0, miss: 0 })) })) };
      for (const s of m.sides) for (const p of [...s.lineup, ...s.bench]) this.checked.delete(p.id);
      this.matches.set(m.id, m); this.emit('cup', { type: 'match', id: m.id, cc: pairCc }); this.push(m);
    }
  }
  advance(m, t) {
    if (m.phase === 'done') { this.matches.delete(m.id); return; }
    if (m.phase === 'question') {
      for (const s of m.sides) s.lineup.forEach((p, k) => {
        const a = m.answers.get(p.id);
        p.last = a ? a.pts : null; p.miss = a ? 0 : p.miss + 1;
        if (a) { p.pts += a.pts; s.score += a.pts; }
        if (p.miss >= 2 && s.bench.length) { const sub = s.bench.shift(); s.lineup[k] = sub; s.subbed = [p.nick, sub.nick]; }
      });
      m.phase = 'reveal'; m.until = t + REVEAL_MS;
    } else if (m.i + 1 >= ROUNDS) {
      m.phase = 'done'; m.until = t + 60000;
      const [a, b] = m.sides; this.onResult(a.cc, b.cc, a.score, b.score); this.emit('cup', { type: 'result' });
    } else { m.i++; m.answers = new Map(); m.phase = 'question'; m.asked = t; m.until = t + QUESTION_MS; for (const s of m.sides) s.subbed = null; }
    this.push(m);
  }
  answer(id, uid, i, choice, t) {
    const m = this.matches.get(id);
    if (!m || m.phase !== 'question' || i !== m.i || m.answers.has(uid) || t > m.until) return false;
    if (!m.sides.some(s => s.lineup.some(p => p.id === uid))) return false;
    m.answers.set(uid, { pts: choice === m.qs[i].answer ? points(t - m.asked) : 0 });
    return true;
  }
  view(m) {
    const q = m.qs[m.i];
    return { id: m.id, phase: m.phase, i: m.i, total: ROUNDS, until: m.until, q: q && m.phase !== 'done' ? publicQ(q) : null,
      answer: m.phase === 'reveal' ? q.answer : null,
      sides: m.sides.map(s => ({ cc: s.cc, score: s.score, subbed: s.subbed ?? null, lineup: s.lineup.map(({ nick, pts, last }) => ({ nick, pts, last })), bench: s.bench.map(p => p.nick) })) };
  }
  push(m) { this.emit('match:' + m.id, { type: 'state', match: this.view(m) }); }
}
