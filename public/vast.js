// Plays one VAST video ad inside its own frame. Only ad data and media are loaded, never ad scripts (no VPAID).
// Tells the page around it: { ad: 'play' }, { ad: 'time', t, d, skip } and { ad: 'end' } (also when there is no ad).
const say = (ad, x) => parent.postMessage({ ad, ...x }, location.origin), web = u => { try { const x = new URL(u.trim()); return x.protocol === 'https:' || (x.protocol === 'http:' && location.protocol === 'http:') ? x.href : null; } catch { return null; } };
const secs = s => { const m = /^(\d+):(\d+):(\d+(?:\.\d+)?)$/.exec(s?.trim() ?? ''); return m ? m[1] * 3600 + m[2] * 60 + +m[3] : null; };
const fill = (u, err) => u.replace(/\[(CACHEBUSTING|CACHEBUSTER|TIMESTAMP|ERRORCODE)\]|%5B(CACHEBUSTING|CACHEBUSTER|TIMESTAMP|ERRORCODE)%5D/gi, (_, a, b) => ((a ?? b).toUpperCase() === 'ERRORCODE' ? err ?? 900 : (a ?? b).toUpperCase() === 'TIMESTAMP' ? encodeURIComponent(new Date().toISOString()) : Math.floor(1e8 * Math.random())));
const hit = (list, err) => { for (const u of list ?? []) { const x = web(fill(u, err)); if (x) fetch(x, { mode: 'no-cors', credentials: 'include', keepalive: true }).catch(() => {}); // keepalive: the last events must outlive this frame
  } };
let over = false; const errors = [], end = err => { if (over) return; over = true; if (err) hit(errors, err); say('end'); };

async function load(url, depth, got) {
  if (depth > 5) throw 302; const u = web(fill(url)); if (!u) throw 300;
  const r = await fetch(u, { credentials: 'include', signal: AbortSignal.timeout(4000) }).catch(() => fetch(u, { signal: AbortSignal.timeout(4000) })); const doc = new DOMParser().parseFromString(await r.text(), 'text/xml'), all = (q, n = doc) => [...n.querySelectorAll(q)].map(e => e.textContent.trim()).filter(Boolean);
  const ad = doc.querySelector('Ad'); if (doc.querySelector('parsererror') || !ad) { errors.push(...all('VAST > Error')); throw 303; }
  errors.push(...all('Error', ad)); got.seen.push(...all('Impression', ad)); for (const e of ad.querySelectorAll('Linear Tracking')) (got.track[e.getAttribute('event')] ??= []).push(e.textContent.trim()); got.click.push(...all('Linear ClickTracking', ad));
  const next = ad.querySelector('Wrapper VASTAdTagURI')?.textContent; if (next) return load(next, depth + 1, got);
  const files = [...ad.querySelectorAll('Linear MediaFile')].filter(f => /^video\/(mp4|webm)$/i.test(f.getAttribute('type') ?? '') && !f.getAttribute('apiFramework') && web(f.textContent)), size = Math.min(1280, innerWidth * (devicePixelRatio || 1)), far = f => Math.abs((+f.getAttribute('width') || 640) - size);
  if (!files.length) throw 403; got.src = files.sort((a, b) => far(a) - far(b)).map(f => web(f.textContent)); got.link = web(ad.querySelector('Linear ClickThrough')?.textContent ?? ''); got.skip = secs(ad.querySelector('Linear')?.getAttribute('skipoffset'));
  return got;
}
(async () => {
  const v = document.querySelector('video'); let ad; try { ad = await load(document.body.dataset.vast, 0, { seen: [], track: {}, click: [] }); } catch (e) { return end(typeof e === 'number' ? e : 301); }
  if (over) return; const once = new Set(), track = k => { if (!once.has(k)) { once.add(k); hit(ad.track[k]); } }; let n = 0; const next = () => (n < ad.src.length ? (v.src = ad.src[n++]) : end(405));
  v.onerror = next; next(); const go = () => v.play().catch(e => { if (e.name === 'NotAllowedError' && !v.muted) { v.muted = true; go(); } });
  v.onplaying = () => { if (once.has('start')) return; hit(ad.seen); track('creativeView'); track('start'); say('play'); };
  v.ontimeupdate = () => { const q = v.currentTime / v.duration; if (!(q >= 0)) return; if (q >= .25) track('firstQuartile'); if (q >= .5) track('midpoint'); if (q >= .75) track('thirdQuartile'); say('time', { t: v.currentTime, d: v.duration, skip: Math.min(ad.skip ?? 30, 30) }); };
  v.onended = () => { track('complete'); end(); }; v.onclick = () => { if (ad.link) { hit(ad.click); open(ad.link, '_blank', 'noopener'); v.pause(); } };
  document.onvisibilitychange = () => { if (!document.hidden && !over) go(); }; addEventListener('focus', () => { if (!over && v.paused) go(); });
  addEventListener('message', e => { if (e.origin === location.origin && e.data === 'skip') { track('skip'); v.pause(); end(); } }); go();
})();
