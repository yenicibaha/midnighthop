import test from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../server.js';

test('public visit counter shows sums only', async () => {
  const app = createApp({ dbPath: ':memory:', adsPath: '/none' }); await new Promise(r => app.server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${app.server.address().port}`;
  try {
    for (const src of ['tt-chained', undefined, 'tt-chained']) await fetch(base + '/api/visit', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ src }) });
    const r = await fetch(base + '/visits.json'), d = await r.json();
    assert.equal(d.visits, 3); assert.equal(d.players, 0); assert.deepEqual(Object.keys(d).sort(), ['players', 'since', 'visits']);
    assert.equal(r.headers.get('access-control-allow-origin'), '*');
    const s = await fetch(base + '/visits.svg'); assert.match(s.headers.get('content-type'), /svg/); assert.match(await s.text(), /aria-label="visits: 3"/);
    assert.equal((await fetch(base + '/api/admin/stats')).status, 403);
  } finally { app.close(); }
});
