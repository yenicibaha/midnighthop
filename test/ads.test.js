// The end-of-game video: off without a tag, no foreign scripts, and the tag stays inside the ad frame.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createApp } from '../server.js';
const boot = async (t, ads) => { const f = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'ads-')), 'a.json'); if (ads) fs.writeFileSync(f, JSON.stringify(ads)); const app = createApp({ dbPath: ':memory:', adsPath: f }); await new Promise(r => app.server.listen(0, '127.0.0.1', r)); t.after(() => { app.close(); fs.rmSync(path.dirname(f), { recursive: true }); }); return `http://127.0.0.1:${app.server.address().port}`; };
test('without a tag there is no video and no player page', async t => { const u = await boot(t); assert.equal((await (await fetch(u + '/api/ads')).json()).video, null); assert.equal((await fetch(u + '/ad/video')).status, 404); });
test('with a tag: escaped, limited to our own script, at least a minute apart, invisible to the API', async t => {
  const u = await boot(t, { video: { vast: 'https://ads.example/v?a=1&b="><script>x</script>', every: 5 }, slots: {} }), a = await (await fetch(u + '/api/ads')).text(); assert.deepEqual(JSON.parse(a).video, { every: 60 }); assert.ok(!a.includes('ads.example'));
  const r = await fetch(u + '/ad/video'), h = await r.text(), csp = r.headers.get('content-security-policy'); assert.equal(h.match(/<script/g).length, 1); assert.match(csp, /default-src 'none'; script-src 'self';/); assert.match(csp, /frame-ancestors 'self'/); assert.ok(!/http:/.test(csp));
  assert.match((await fetch(u + '/')).headers.get('content-security-policy'), /default-src 'self'/);
});
