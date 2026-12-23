import fs from 'node:fs';
// Starter list. Extend without a code change: one word per line in var/blocklist.txt.
const words = ['fuck', 'nigger', 'nigga', 'faggot', 'cunt', 'whore', 'rape', 'orospu', 'siktir', 'sikerim', 'amk', 'piç', 'yarrak', 'ibne', 'kahpe', 'puta', 'hurensohn'];
try { words.push(...fs.readFileSync(new URL('../var/blocklist.txt', import.meta.url), 'utf8').split('\n').map(s => s.trim()).filter(Boolean)); } catch {}

const fold = s => s.toLowerCase().normalize('NFKD').replace(/\p{M}/gu, '').replace(/ı/g, 'i')
  .replace(/[0134579@$]/g, c => ({ 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't', 9: 'g', '@': 'a', $: 's' })[c]);
const bad = new Set(words.map(fold));
const LINK = /(https?:|www\.|\b[a-z0-9-]+\s?(\.|\(dot\)|\[dot\])\s?(com|net|org|io|me|gg|ru|xyz|info|co|tr|link|app|site|shop|top|ly|gl|cc|tv|online|live|club|pro|vip|bet|casino|store|click|win|de|uk|fr|es|br|jp|cn|in|eu|biz|page|dev|ai)\b)/iu;
const HOMO = { а: 'a', в: 'b', е: 'e', ё: 'e', і: 'i', ї: 'i', к: 'k', м: 'm', н: 'h', о: 'o', р: 'p', с: 'c', т: 't', у: 'y', х: 'x', ѕ: 's', ј: 'j', α: 'a', ε: 'e', ι: 'i', κ: 'k', ο: 'o', ρ: 'p', τ: 't', υ: 'u', ν: 'v' };
const STAFF = /^(admin|administrator|moderator|mod|system|support|official|newyearcup\w*|2esg\w*|midnighthop\w*|yonetici|destek|bot\d*)$/;
const CONTACT = /(\S+@\S+\.\S+|(?:\+?\d[\s().-]?){9,})/;

export class Rejected extends Error {}
export function clean(input, max = 240, min = 1) {
  if (typeof input !== 'string') throw new Rejected('text');
  const s = input.slice(0, 2000).normalize('NFC').replace(/[\u00AD\u180E\u200B\u200C\u200E\u200F\u2060-\u2064\uFEFF\u3164\u115F\u1160\uFFA0]/g, '').replace(/[\p{Cc}\u202A-\u202E\u2066-\u2069]/gu, ' ').replace(/(\p{M}{2})\p{M}+/gu, '$1').replace(/\s+/g, ' ').trim();
  if (s.length < min) throw new Rejected('short');
  if (s.length > max) throw new Rejected('long');
  // Checks see through full-width letters, look-alike alphabets and invisible characters.
  const plain = s.normalize('NFKC').replace(/\p{Cf}/gu, '');
  if (LINK.test(plain) || CONTACT.test(plain)) throw new Rejected('contact');
  // Whole-word match, plus common suffixes on longer words, to avoid blocking innocent words.
  const f = fold(plain.toLowerCase().replace(/[\p{sc=Cyrl}\p{sc=Grek}]/gu, c => HOMO[c] ?? c)), spelled = f.match(/(?<!\p{L})(?:\p{L}[\s._*-]+){2,}\p{L}(?!\p{L})/gu)?.map(x => x.replace(/[^\p{L}]/gu, '')) ?? [];
  for (const w of [...f.split(/[^\p{L}]+/u), ...spelled]) for (const b of bad) if (w === b || (b.length > 4 && w.startsWith(b))) throw new Rejected('language');
  return s;
}

export function nickname(input) { const n = clean(input, 18, 2); if (STAFF.test(fold(n).replace(/[^\p{L}\d]/gu, ''))) throw new Rejected('nick'); return n; }

const hits = new Map();
export function limit(key, max, windowMs) {
  const t = Date.now(), h = hits.get(key);
  if (!h || h.end < t) { hits.set(key, { n: 1, end: t + windowMs }); return true; }
  return ++h.n <= max;
}
setInterval(() => { const t = Date.now(); for (const [k, h] of hits) if (h.end < t) hits.delete(k); }, 60000).unref();
