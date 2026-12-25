// Every language must be complete: same keys, same placeholders, same number of longer texts.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { TRADITIONS } from '../data/traditions.js';
globalThis.document = { documentElement: {} };
const src = f => fs.readFileSync(new URL('../public/' + f, import.meta.url), 'utf8');
const load = code => import('data:text/javascript,' + encodeURIComponent(code));
const { S, PRIVACY, LANGS } = await load(src('i18n.js').replace(/^const S = /m, 'export const S = ').replace(/^try \{ await setLang.*$/m, ''));
const solo = src('solo.js'), list = n => new RegExp(`^const ${n} = (\\[[\\s\\S]*?\\]);\\n`, 'm').exec(solo)[1];
const { D, K, F } = await load(`export const D=${list('DARES')},K=${list('KM')},F=${list('FORT')};`);
const holes = s => [...s.matchAll(/\{\w+\}/g)].map(x => x[0]).sort().join();
test('English and Turkish sit side by side', () => { for (const [k, v] of Object.entries(S)) { assert.equal(v.length, 2, k); assert.equal(holes(v[0]), holes(v[1]), k); } });
for (const l of Object.keys(LANGS).filter(l => !['en', 'tr'].includes(l))) test(`${LANGS[l]} is complete`, async () => {
  const x = (await import(`../public/lang/${l}.js`)).default; assert.deepEqual(Object.keys(x.t).sort(), Object.keys(S).sort());
  for (const k in S) { assert.ok(x.t[k].trim(), k); assert.equal(holes(x.t[k]), holes(S[k][0]), k); }
  assert.equal(x.priv.length, PRIVACY.length); assert.equal(x.dares.length, D.length); assert.equal(x.km.length, K.length * 5); assert.equal(x.fort.length, F.length); assert.equal(x.trad.length, Object.values(TRADITIONS).flatMap(c => c.items).length);
  for (const p of ['priv', 'dares', 'km', 'fort', 'trad']) for (const s of x[p]) assert.ok(s.trim());
});
