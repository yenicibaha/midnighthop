// Renders pictures from the real 3D scenes. Run it, open the printed address, wait for "done".
//   /        game covers -> public/covers
//   /story?v=apart&lang=tr   voiced couple videos -> $FRAMES/story-<name>-<lang>, word timings from $WORDS
//   /promo   press kit pictures -> pr/images     /promo?video=tr|en   video frames -> $FRAMES/<lang>
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const root = path.dirname(path.dirname(fileURLToPath(import.meta.url))), pub = path.join(root, 'public'), out = path.join(pub, 'covers'); fs.mkdirSync(out, { recursive: true });
http.createServer((q, r) => {
  const u = new URL(q.url, 'http://x'), name = path.basename(u.pathname);
  if (q.method === 'POST' && /^[a-z-]+$/.test(name)) { const b = []; q.on('data', d => b.push(d)).on('end', () => { fs.writeFileSync(path.join(out, name + '.webp'), Buffer.concat(b)); r.end('ok'); }); return; }
  const m = /^\/(images|frames)\/([a-z0-9/-]+)\.(png|jpg|json)$/.exec(u.pathname);
  if (q.method === 'POST' && m) { const f = path.join(m[1] === 'images' ? path.join(root, 'pr/images') : process.env.FRAMES ?? '/tmp/frames', m[2] + '.' + m[3]), b = []; q.on('data', d => b.push(d)).on('end', () => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, Buffer.concat(b)); r.end('ok'); }); return; }
  if (['/', '/promo', '/story'].includes(u.pathname)) { const job = u.pathname.slice(1) || 'covers'; r.setHeader('Content-Type', 'text/html'); return r.end('<!doctype html><meta charset=utf-8><style>body{margin:0;background:#111;color:#fff;font:14px sans-serif}#c{width:960px;height:600px}img{width:300px;margin:4px}</style><body data-job=' + job + '><p id=s>working</p><canvas id=c></canvas><div id=o></div><script type=module src=/' + job + '.js></script>'); }
  if (u.pathname === '/words.json') { r.setHeader('Content-Type', 'application/json'); return fs.createReadStream(process.env.WORDS).pipe(r); }
  const f = ['/covers.js', '/promo.js', '/story.js', '/story-text.js'].includes(u.pathname) ? path.join(root, 'tools', u.pathname) : path.join(pub, path.normalize(u.pathname)); if (!f.startsWith(root) || !fs.existsSync(f)) { r.statusCode = 404; return r.end(); }
  r.setHeader('Content-Type', f.endsWith('.js') ? 'text/javascript' : 'image/webp'); r.setHeader('Cache-Control', 'no-store'); fs.createReadStream(f).pipe(r);
}).listen(+(process.env.PORT ?? 4029), '127.0.0.1', function () { console.log('open http://127.0.0.1:' + this.address().port); });
