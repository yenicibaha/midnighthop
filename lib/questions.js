import { randomInt } from 'node:crypto';
import { TRADITIONS } from '../data/traditions.js';
import { ZONES, countryName, midnight } from './geo.js';
import { shuffle } from './tombala.js';
const pick = a => a[randomInt(a.length)];
const known = Object.keys(TRADITIONS);
const mix = (right, wrong) => { const o = shuffle([right, ...wrong]); return { options: o.map(x => (Array.isArray(x) ? x : [x, x])), answer: o.indexOf(right) }; };

const makers = [
  function tradition() {
    const cc = pick(known), it = pick(TRADITIONS[cc].items);
    const wrong = shuffle(known.filter(c => c !== cc && !TRADITIONS[c].items.some(x => x.tag === it.tag))).slice(0, 3);
    return { text: [`Where is this a New Year tradition? “${it.text[0]}”`, `Bu yılbaşı geleneği hangi ülkede? “${it.text[1]}”`], ...mix(countryName(cc), wrong.map(countryName)) };
  },
  function first() {
    const seen = new Set(), four = [];
    for (const c of shuffle([...known])) { const m = midnight(c); if (!seen.has(m)) { seen.add(m); four.push(c); } if (four.length === 4) break; }
    four.sort((a, b) => midnight(a) - midnight(b));
    return { text: ['Which country reaches midnight first?', 'Hangi ülke yeni yıla ilk girer?'], ...mix(countryName(four[0]), four.slice(1).map(countryName)) };
  },
  function hours() {
    let a, b, d;
    do { a = pick(known); b = pick(known); d = (midnight(b) - midnight(a)) / 36e5; } while (d < 1 || d % 1);
    const wrong = shuffle([d - 2, d - 1, d + 1, d + 2, d + 3].filter(x => x > 0)).slice(0, 3);
    const [A, B] = [countryName(a), countryName(b)];
    return { text: [`${A[0]} enters the new year. How many hours until ${B[0]} does?`, `${A[1]} yeni yıla girdi. ${B[1]} kaç saat sonra girer?`], ...mix(String(d), wrong.map(String)) };
  },
  function greeting() {
    const cc = pick(known), hi = TRADITIONS[cc].hi;
    const wrong = shuffle(known.filter(c => TRADITIONS[c].hi !== hi)).slice(0, 3);
    return { text: [`Where would you hear “${hi}”?`, `“${hi}” sözünü nerede duyarsın?`], ...mix(countryName(cc), wrong.map(countryName)) };
  },
];
export function makeQuestions(n) {
  const out = [], seen = new Set();
  while (out.length < n) { const q = makers[out.length % makers.length](); const k = q.text[0] + q.options.join(); if (!seen.has(k)) { seen.add(k); out.push(q); } }
  return shuffle(out);
}
export const publicQ = q => ({ text: q.text, options: q.options });
export const QUESTION_MS = 12000;
export const points = ms => 100 + Math.round(100 * Math.max(0, 1 - ms / QUESTION_MS));
