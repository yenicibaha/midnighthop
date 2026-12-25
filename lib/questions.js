import { randomInt } from 'node:crypto';
import { TRADITIONS } from '../data/traditions.js';
import { ZONES, midnight } from './geo.js';
import { shuffle } from './tombala.js';
const pick = a => a[randomInt(a.length)];
const known = Object.keys(TRADITIONS);
const mix = (right, wrong) => { const o = shuffle([right, ...wrong]); return { options: o, answer: o.indexOf(right) }; };

// Questions travel as a text key plus country codes, so every visitor reads them in their own language.
const makers = [
  function tradition() {
    const cc = pick(known), it = pick(TRADITIONS[cc].items);
    const wrong = shuffle(known.filter(c => c !== cc && !TRADITIONS[c].items.some(x => x.tag === it.tag))).slice(0, 3);
    return { text: { k: 'qTrad', n: it.n }, ...mix(cc, wrong) };
  },
  function first() {
    const seen = new Set(), four = [];
    for (const c of shuffle([...known])) { const m = midnight(c); if (!seen.has(m)) { seen.add(m); four.push(c); } if (four.length === 4) break; }
    four.sort((a, b) => midnight(a) - midnight(b));
    return { text: { k: 'qFirst' }, ...mix(four[0], four.slice(1)) };
  },
  function hours() {
    let a, b, d;
    do { a = pick(known); b = pick(known); d = (midnight(b) - midnight(a)) / 36e5; } while (d < 1 || d % 1);
    const wrong = shuffle([d - 2, d - 1, d + 1, d + 2, d + 3].filter(x => x > 0)).slice(0, 3);
    return { text: { k: 'qHours', a, b }, ...mix(String(d), wrong.map(String)) };
  },
  function greeting() {
    const cc = pick(known), hi = TRADITIONS[cc].hi;
    const wrong = shuffle(known.filter(c => TRADITIONS[c].hi !== hi)).slice(0, 3);
    return { text: { k: 'qHi', x: hi }, ...mix(cc, wrong) };
  },
];
export function makeQuestions(n) {
  const out = [], seen = new Set();
  while (out.length < n) { const q = makers[out.length % makers.length](); const k = JSON.stringify(q.text) + q.options.join(); if (!seen.has(k)) { seen.add(k); out.push(q); } }
  return shuffle(out);
}
export const publicQ = q => ({ text: q.text, options: q.options });
export const QUESTION_MS = 12000;
export const points = ms => 100 + Math.round(100 * Math.max(0, 1 - ms / QUESTION_MS));
