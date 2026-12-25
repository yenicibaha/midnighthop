// Press kit pictures and vertical video, drawn from the same scenes as the covers.
import { Stage } from '/scene.js';
import { Match } from '/shared/games.js';
import { scene, SETS, lit } from '/covers.js';
const Q = new URLSearchParams(location.search), F = '"SF Pro Rounded",ui-rounded,system-ui,sans-serif', out = document.createElement('canvas'), g = out.getContext('2d'), $ = s => document.querySelector(s);
const post = async (url, type, q) => { const d = atob(out.toDataURL(type, q).split(',')[1]), b = new Blob([Uint8Array.from(d, c => c.charCodeAt(0))], { type }); /* toBlob crawls in a hidden tab */ await fetch(url, { method: 'POST', body: b }); return b; };
const size = (w, h) => { const c = document.createElement('canvas'); c.id = 'c'; c.style.cssText = `width:${w}px;height:${h}px`; $('#c').replaceWith(c); out.width = w; out.height = h; };
function lines(text, max, px, weight = 850) { g.font = `${weight} ${px}px ${F}`; const l = []; for (const part of text.split('\n')) { let s = ''; for (const w of part.split(' ')) { const t = s ? s + ' ' + w : w; if (g.measureText(t).width > max && s) { l.push(s); s = w; } else s = t; } l.push(s); } return l; }
function shade(y0, y1, a0, a1) { const k = g.createLinearGradient(0, y0, 0, y1); k.addColorStop(0, `rgba(4,20,26,${a0})`); k.addColorStop(1, `rgba(4,20,26,${a1})`); g.fillStyle = k; g.fillRect(0, Math.min(y0, y1), out.width, Math.abs(y1 - y0)); }
function head(text, x, y, max, px, color = '#ecfff8') { const l = lines(text, max, px); g.fillStyle = color; g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.letterSpacing = px * -.02 + 'px'; l.forEach((s, i) => g.fillText(s, x, y + px * .8 + i * px * 1.06)); g.letterSpacing = '0px'; return y + l.length * px * 1.06; }
function logo(x, y, px) { const k = px / 24; g.save(); g.translate(x, y); g.scale(k, k); g.strokeStyle = '#ffd93b'; g.lineWidth = 3; g.lineCap = 'round'; g.setLineDash([.1, 5]); g.stroke(new Path2D('M3 21C6 4 18 4 21 21C23 11 32 11 35 21')); g.setLineDash([]); g.fillStyle = '#ff6b3d'; g.beginPath(); g.arc(38, 13, 5, 0, 7); g.fill(); g.restore(); g.font = `850 ${px * .92}px ${F}`; g.fillStyle = '#ecfff8'; g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.fillText('23.59 PARTY', x + 50 * k, y + px * .84); g.font = `750 ${px * .5}px ${F}`; g.fillStyle = '#ffd93b'; g.fillText('New Year Cup', x + 50 * k, y + px * 1.44); }
const site = (x, y) => { g.font = `850 72px ${F}`; g.fillStyle = '#ffd93b'; g.fillText('2359.party', x, y); };
const zoom = (st, z, dy = 0, dx = 0) => { const s = st.shot; st.shot = (m, c, a) => { s(m, c, a); c.sub(a).multiplyScalar(z).add(a); const rx = c.z - a.z, rz = a.x - c.x, n = Math.hypot(rx, rz) || 1; for (const v of [c, a]) { v.y += dy; v.x -= rx / n * dx; v.z -= rz / n * dx; } }; };

// [file, width, height, scene, zoom, vertical shift, [English, Turkish] headline, [English, Turkish] second line]
const STILLS = [
  ['story-1-chain', 1080, 1920, 'chain', 1.6, .15, ['Your country is chained together.', 'Ülken birbirine zincirlendi.'], ['One falls, everyone goes back.', 'Biri düşerse herkes geri döner.']],
  ['story-2-tombala', 1080, 1920, 'tombala', 1.75, 1.6, ['Tombala night, with secret messages.', 'Çinko yapana gizli mesajın çıksın.'], ['Open a table, send the link.', 'Masa aç, linki aileye at.']],
  ['story-3-sky', 1080, 1920, 'sky', 1.3, -.7, ['One sky for the whole world.', 'Bütün dünyaya tek gökyüzü.'], ['Your firework bursts on every open screen.', 'Attığın fişek açık olan her ekranda patlar.']],
  ['post-1-chain', 1080, 1080, 'chain', 1.25, -.1, ['Your country is chained together.', 'Ülken birbirine zincirlendi.']],
  ['post-2-bridge', 1080, 1080, 'bridge', 1.2, 1.1, ['Don’t be the one who falls.', 'Düşen sen olma.']],
  ['post-3-paint', 1080, 1080, 'paint', 1.15, 1.6, ['Cover the square in your team’s lights.', 'Meydanı takımının ışığıyla kapla.']],
  ['post-4-tombala', 1080, 1080, 'tombala', 1.25, 1.1, ['Tombala night, with secret messages.', 'Çinko yapana gizli mesajın çıksın.']],
  ['post-5-cup', 1080, 1080, 'cup', 1.2, .9, ['Which country takes it?', 'Kupayı hangi ülke alacak?']],
  ['wide-1', 1920, 1080, 'bridge', 1.1, .3, ['Welcome 2027 with the whole world.', '2027’ye bütün dünyayla gir.'], ['Live games between countries, in your browser.', 'Ülkeler arası canlı oyunlar, tarayıcında.']],
];
const PLAIN = ['chain', 'bridge', 'slope', 'melt', 'sled', 'paint', 'tombala', 'sky'];
function draw(st, f, w, h, z, dy, dx) { lit(st); if (z) zoom(st, z, dy, dx); st.pr = 1; for (let i = 0; i < 4; i++) st.render(f, 3000 + i * 16, .016, -1); g.drawImage($('#c'), 0, 0, w, h); }
const show = b => { const i = new Image(); i.src = URL.createObjectURL(b); i.style.cssText = 'height:300px;width:auto'; $('#o').append(i); };
async function stills() {
  const only = Q.get('only')?.split(',');
  for (const [name, w, h, k, z, dy, hd, sub] of STILLS) { if (only && !only.includes(name)) continue; for (const [i, lang] of ['en', 'tr'].entries()) {
    size(w, h); const [st, f] = SETS[k] ? SETS[k]() : scene(k, i ? ['TR', 'JP', 'BR'] : ['BR', 'JP', 'GB']); draw(st, f, w, h, z, dy, w > h ? 1.5 : 0); const wide = w > h, m = Math.round(w * (wide ? .05 : .075)), px = wide ? 108 : h > w ? 112 : 92;
    if (wide) { const k = g.createLinearGradient(0, 0, w * .68, 0); k.addColorStop(0, 'rgba(4,20,26,1)'); k.addColorStop(.55, 'rgba(4,20,26,.97)'); k.addColorStop(1, 'rgba(4,20,26,0)'); g.fillStyle = k; g.fillRect(0, 0, w, h); const y = head(hd[i], m, h * .27, w * .47, px); g.font = `650 42px ${F}`; g.fillStyle = '#a9d3cb'; lines(sub[i], w * .42, 42, 650).forEach((s, j) => g.fillText(s, m, y + 58 + j * 54)); logo(m, h - m - 40, 56); }
    else { const tall = h > w, y0 = tall ? h * .125 : m; shade(0, h * (tall ? .5 : .56), .93, 0); shade(h, h * .74, .85, 0); const y = head(hd[i], m, y0, w - 2 * m, px); if (sub) { g.fillStyle = '#ffd93b'; lines(sub[i], w - 2 * m, 50, 700).forEach((s, j) => g.fillText(s, m, y + 62 + j * 62)); } logo(m, tall ? h * .8 : h - m - 44, tall ? 74 : 56); }
    show(await post(`/images/${lang}/${name}.png`, 'image/png')); st.off();
  } }
  // Portrait posters for the phone home page.
  if (!only || only.includes('posters')) for (const [k, z, dy] of [['chain', 1.62, -.4], ['tombala', 1.45, .2], ['bridge', 1.15, -.1], ['sky', 1.1, .5], ['melt', .8, -.4]]) { size(720, 1000); const [st, f] = SETS[k] ? SETS[k]() : scene(k); draw(st, f, 720, 1000, z, dy); show(await post(`/save/p-${k}`, 'image/webp', .84)); st.off(); }
  if (!only) for (const k of PLAIN) { size(1920, 1080); const [st, f] = SETS[k] ? SETS[k]() : scene(k); draw(st, f, 1920, 1080); show(await post(`/images/press/${k}.jpg`, 'image/jpeg', .92)); st.off(); }
}

// Real matches played by bots, filmed with the in-game camera. [game, start second, length, seed, [English, Turkish]]
const CLIPS = [
  ['chain', 24, 3.4, 8, ['Your country is chained together', 'Ülken birbirine zincirlendi']], ['bridge', 9, 3.2, 5, ['One falls, everyone goes back', 'Biri düşerse herkes geri döner']], ['slope', 4, 3, 8, ['Race other countries downhill', 'Diğer ülkelerle bayır aşağı yarış']],
  ['melt', 2, 2.8, 2, ['The floor breaks under you', 'Bastığın buz kırılıyor']], ['paint', 6, 2.8, 6, ['Take over the square', 'Meydanı ele geçir']],
];
async function video(lang) {
  const i = lang === 'tr' ? 1 : 0, W = 1080, H = 1920, teams = i ? ['TR', 'JP', 'BR'] : ['US', 'BR', 'JP']; let n = 0; const put = () => post(`/frames/${lang}/${String(n++).padStart(4, '0')}.jpg`, 'image/jpeg', .93), busy = [];
  const caption = (text, k) => { const e = 1 - (1 - Math.min(1, k / 8)) ** 3; shade(0, H * .42, .88, 0); g.save(); g.globalAlpha = e; head(text, 80, H * .13 + (1 - e) * 40, W - 200, 108); g.restore(); };
  for (const [k, from, len, seed, text] of CLIPS) {
    if (Q.get('tail')) { n += Math.round(len * 30); continue; } // only the closing card changed
    size(W, H); const m = new Match(k, teams.map((cc, t) => ({ cc, players: Array.from({ length: 3 }, (_, j) => ({ id: t * 9 + j, nick: '', bot: true })) })), seed), st = new Stage($('#c'), m.world(), false); if (k === 'chain') st.shot = (m, c, a) => { c.sub(a).multiplyScalar(.6).add(a); }; lit(st); st.pr = 1; st.grid = m.grid ? [...m.grid] : null; const st0 = m.st && (st.st = [...m.st]);
    const N = Math.round(len * 30), warm = 20; for (let j = 0; j < from * 60 - warm * 2; j++) { m.step(); m.events = []; }
    for (let j = -warm; j < N; j++) { m.step(); m.step(); const s = m.snap(); if (st0) st.st = [...m.st]; if (m.grid) st.grid = m.grid; const f = { c: s.c, o: s.o, x: s.x, p: s.p.map(q => [q[0], q[1], q[2] / 100, q[3] & 7, q[4], 0, 0, q[5] ?? 0]) }; st.slow = 0; st.pr = 1; st.render(f, m.t * 1000, 1 / 30, 0); if (j < 0) continue; g.drawImage($('#c'), 0, 0); caption(text[i], j); await put(); }
    st.off(); $('#s').textContent = `${lang} ${n}`;
  }
  size(W, H); const [st, f] = SETS.sky(); lit(st); const s = st.shot; let t = 0; st.shot = (m, c, a) => { s(m, c, a); a.y += 1.2; c.sub(a).multiplyScalar(1.5 - t * .3).add(a); }; st.pr = 1;
  for (let j = 0; j < 150; j++) { t = j / 150; st.slow = 0; st.pr = 1; st.render(f, 3000 + j * 33, 1 / 30, -1); g.drawImage($('#c'), 0, 0); if (j < 66) caption(['Then enter 2027 together', 'Sonra 2027’ye birlikte girin'][i], j); else { const e = Math.min(1, (j - 66) / 10); g.fillStyle = `rgba(4,20,26,${.86 * e})`; g.fillRect(0, 0, W, H); g.save(); g.globalAlpha = e; logo(80, H * .33 - 70, 112); const y = head(['Pick your country. Play.', 'Ülkeni seç. Oyna.'][i], 80, H * .33 + 210, W - 200, 116, '#ffd93b'); g.font = `650 54px ${F}`; g.fillStyle = '#ecfff8'; [['Free, in your browser.', 'Ücretsiz, tarayıcında.'], ['No download.', 'İndirme yok.']].forEach((q, r) => g.fillText(q[i], 80, y + 90 + r * 74)); site(80, y + 270); g.restore(); } await put(); }
  st.off();
}
// Short vertical ads. Cuts sit on a 120 bpm grid so tools/music.mjs can score them. Text keeps clear of the app buttons (right edge, bottom fifth).
const TAG = [['Pick your country. Play.', 'Ülkeni seç. Oyna.'], ['Free, in your browser.', 'Ücretsiz, tarayıcında.'], ['No download.', 'İndirme yok.']];
export const ADS = {
  chain: [{ g: 'chain', from: 24, len: 3, seed: 8, z: .6, text: ['Who would you chain yourself to?', 'Kimi kendine zincirlerdin?'] }, { g: 'chain', from: 33, len: 3, seed: 8, z: .75, text: ['One falls, everyone hangs.', 'Biri düşerse herkes asılı kalır.'] }, { g: 'bridge', from: 9, len: 3, seed: 5, text: ['Tag the one who falls first.', 'İlk düşecek kişiyi etiketle.'] }, { end: 2.5 }],
  melt: [{ g: 'melt', from: 1, len: 3, seed: 2, text: ['Stand still and you sink.', 'Durursan batarsın.'] }, { g: 'melt', from: 7, len: 3, seed: 2, text: ['The ice breaks behind you.', 'Bastığın buz arkandan kırılır.'] }, { g: 'melt', from: 13, len: 2.5, seed: 4, text: ['Last country standing wins.', 'Son kalan ülke kazanır.'] }, { end: 2.5 }],
  tombala: [{ s: 'tombala', len: 2.5, z: 1.5, text: ['Tombala, but with secret messages', 'Tombala ama gizli mesajlı'] }, { s: 'tombala', len: 2, z: 1.3, note: [['First row: Emma', 'The dishes are yours.'], ['1. çinko: Ayşe', 'Bulaşıklar sende.']] }, { s: 'tombala', len: 2, z: 1.15, note: [['Second row: Tom', 'You control the music.'], ['2. çinko: Mehmet', 'Kumanda artık senin.']] }, { s: 'tombala', len: 2.5, z: 1, note: [['Tombala: Grandma', 'First slice of cake is yours.'], ['Tombala: Babaanne', 'Pastanın ilk dilimi senin.']] }, { end: 2.5, text: [['Open a table. Send the link.'], ['Masa aç. Linki aileye at.']] }],
  midnight: [{ s: 'sky', len: 2, z: 1.5, calm: 1, text: ['Where will you be at this second?', 'Bu saniyede nerede olacaksın?'] }, { s: 'sky', len: 5, z: 1.4, calm: 1, count: 5 }, { s: 'sky', len: 3.5, z: 1.25, year: 1 }, { end: 2.5, text: [['One sky for', 'the whole world.'], ['Bütün dünyaya', 'tek gökyüzü.']] }],
  games: [['chain', 24, 8, 'Chained Balls', 'Zincirli Toplar', .6], ['slope', 4, 8, 'Snow Slope', 'Karlı Yokuş'], ['snow', 8, 3, 'Snowball Fight', 'Kartopu Savaşı'], ['sled', 5, 4, 'Sled Race', 'Kızak Yarışı'], ['sumo', 4, 5, 'Ice Sumo', 'Buz Sumosu'], ['paint', 9, 6, 'Light Painters', 'Işık Boya'], ['hockey', 5, 2, 'Ice Hockey', 'Buz Hokeyi'], ['bridge', 9, 5, 'Chained Bridge', 'Zincirli Köprü'], ['fuse', 6, 3, 'Fuse', 'Fitil'], ['melt', 8, 2, 'Melting Ice', 'Buz Çatlıyor']].map(([g, from, seed, en, tr, z], n) => ({ g, from, seed, len: 1, z, text: [en, tr], no: n + 1 })).concat({ end: 2.5, text: [['15 live games.', 'Which one first?'], ['15 canlı oyun.', 'İlk hangisi?']] }),
  versus: [{ g: 'paint', from: 5, len: 2.5, seed: 6, vs: 1, text: ['Can your country take the square?', 'Ülken meydanı alabilir mi?'] }, { g: 'sumo', from: 4, len: 2.5, seed: 5, vs: 1, text: ['Push them off the ice.', 'Buzun dışına it.'] }, { g: 'sled', from: 5, len: 2.5, seed: 4, vs: 1, text: ['Leave them in the snow.', 'Karda geride bırak.'] }, { end: 2.5, text: [['Your country', 'is short one player.'], ['Ülkenin bir', 'oyuncusu eksik.']] }],
  // Closing cards and a clean clip for the screen-recorded videos.
  draw: [{ end: 3, text: [['Four seconds.', 'What do you draw?'], ['4 saniyen var.', 'Ne çizerdin?']] }], race: [{ end: 3, text: [['Fire one for', 'your country.'], ['Ülken için', 'bir fişek at.']] }], match: [{ end: 3, text: [['Come alone.', 'Play as a team.'], ['Tek başına gel.', 'Takımla oyna.']] }], langs: [{ end: 3, text: [['Same game.', 'Your language.'], ['Aynı oyun.', 'Kendi dilin.']] }], sumo: [{ g: 'sumo', from: 4, len: 3, seed: 5 }],
};
async function ad(name, lang) {
  const i = lang === 'tr' ? 1 : 0, W = 1080, H = 1920, teams = i ? ['TR', 'JP', 'BR', 'DE'] : ['US', 'BR', 'JP', 'GB']; let n = 0, clip = 0; const put = () => post(`/frames/${name}-${lang}/${String(n++).padStart(4, '0')}.jpg`, 'image/jpeg', .93), ease = k => 1 - (1 - Math.min(1, Math.max(0, k))) ** 3;
  const pop = (k, cx, cy, f) => { const e = k < 0 ? 0 : 1 + Math.exp(-k * .35) * Math.cos(k * .62) * -1; g.save(); g.translate(cx, cy); g.scale(e, e); f(); g.restore(); };
  const say = (c, j) => { if (!c.text || c.end) return; const e = clip === 0 ? 1 : ease(j / 6); shade(0, H * .42, .9, 0); g.save(); g.globalAlpha = e; let y = H * .115; if (c.no) { g.font = `850 60px ${F}`; g.fillStyle = '#ffd93b'; g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.fillText(`${c.no}/15`, 80, y + 20); y += 50; } head(c.text[i], 80, y + (1 - e) * 40, W - 250, c.no ? 124 : 112); g.restore(); };
  for (const c of ADS[name]) {
    size(W, H); const N = Math.round((c.len ?? c.end) * 30); if (Q.get('tail') && !c.end) { n += N; clip++; continue; }
    if (c.g) {
      const m = new Match(c.g, teams.map((cc, t) => ({ cc, players: Array.from({ length: 3 }, (_, j) => ({ id: t * 9 + j, nick: '', bot: true })) })), c.seed), st = new Stage($('#c'), m.world(), false); if (c.z) st.shot = (m, k, a) => { k.sub(a).multiplyScalar(c.z).add(a); }; lit(st); st.pr = 1; st.grid = m.grid ? [...m.grid] : null; const st0 = m.st && (st.st = [...m.st]), warm = 20;
      for (let j = 0; j < c.from * 60 - warm * 2; j++) { m.step(); m.events = []; }
      for (let j = -warm; j < N; j++) { m.step(); m.step(); const s = m.snap(); if (st0) st.st = [...m.st]; if (m.grid) st.grid = m.grid; const f = { c: s.c, o: s.o, x: s.x, p: s.p.map(q => [q[0], q[1], q[2] / 100, q[3] & 7, q[4], 0, 0, q[5] ?? 0]) }; st.slow = 0; st.pr = 1; st.render(f, m.t * 1000, 1 / 30, 0); if (j < 0) continue; g.drawImage($('#c'), 0, 0); say(c, j); await put(); }
      st.off();
    } else {
      const [st, f] = SETS[c.end ? 'sky' : c.s](); lit(st); const s = st.shot, z0 = c.z ?? 1.3; let t = 0; st.shot = (m, k, a) => { s(m, k, a); a.y += c.end || c.s === 'sky' ? 1.2 : .9; k.sub(a).multiplyScalar(z0 - t * .12).add(a); };
      for (let j = 0; j < N; j++) {
        t = j / N; st.slow = 0; st.pr = 1; st.render(f, 3000 + (n + j) * 33, 1 / 30, -1); g.drawImage($('#c'), 0, 0); if (c.calm) { g.fillStyle = 'rgba(4,20,26,.72)'; g.fillRect(0, 0, W, H); } say(c, j);
        if (c.note) { const [who, msg] = c.note[i]; pop(j, W / 2 - 40, H * .27, () => { g.font = `850 92px ${F}`; const l = lines(msg, 720, 92), h = 210 + l.length * 100; g.fillStyle = '#fff6e2'; g.beginPath(); g.roundRect(-430, -h / 2, 860, h, 44); g.fill(); g.fillStyle = '#c5202e'; g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.font = `800 52px ${F}`; g.fillText(who, -370, -h / 2 + 100); g.fillStyle = '#241a12'; g.font = `850 92px ${F}`; l.forEach((q, r) => g.fillText(q, -370, -h / 2 + 210 + r * 100)); }); }
        const big = (txt, k, px, col) => pop(k, W / 2, H * .4, () => { g.font = `900 ${px}px ${F}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = px * .08; g.lineJoin = 'round'; g.strokeStyle = '#04141a'; g.strokeText(txt, 0, 0); g.fillStyle = col; g.fillText(txt, 0, 0); });
        if (c.count) big(String(c.count - Math.floor(j / 30)), j % 30 + 3, 760, '#ecfff8'); if (c.year) { big('2027', j + 2, 350, '#ffd93b'); for (let q = 0; q < 150; q++) { const a = q * 2.399, v = 300 + q * 37 % 900, s = j / 30, x = W / 2 + Math.cos(a) * v * (1 - Math.exp(-s * 2.2)), y = H * .4 + Math.sin(a) * v * (1 - Math.exp(-s * 2.2)) + 260 * s * s; g.save(); g.translate(x, y); g.rotate(a + s * (3 + q % 5)); g.fillStyle = ['#ff6b3d', '#ffd93b', '#59d8ff', '#ff8fc0', '#ecfff8'][q % 5]; g.fillRect(-13, -7 * Math.abs(Math.cos(s * 6 + q)), 26, 14 * Math.abs(Math.cos(s * 6 + q)) + 2); g.restore(); } if (j < 5) { g.fillStyle = `rgba(255,255,255,${.9 - j * .18})`; g.fillRect(0, 0, W, H); } }
        if (c.end) { const e = ease(j / 6), T = c.text?.[i] ?? [TAG[0][i]]; g.fillStyle = `rgba(4,20,26,${.86 * e})`; g.fillRect(0, 0, W, H); g.save(); g.globalAlpha = e; logo(80, H * .3 - 70, 112); const y = head(T.join('\n'), 80, H * .3 + 210, W - 190, 112, '#ffd93b'); g.font = `650 54px ${F}`; g.fillStyle = '#ecfff8'; (c.text ? [TAG[0], TAG[1]] : TAG.slice(1)).forEach((q, r) => g.fillText(q[i], 80, y + 90 + r * 74)); site(80, y + 270); g.restore(); }
        await put();
      }
      st.off();
    }
    clip++; $('#s').textContent = `${name} ${lang} ${n}`;
  }
}
// Portrait feed cards (4:5) that carry the slogans.
const CARDS = [
  ['card-1-short', 'chain', 1.35, 0, ['Your country is short one player.', 'Ülkenin bir oyuncusu eksik.']], ['card-2-link', 'bridge', 1.2, .9, ['Don’t send “Happy New Year”. Send a rematch.', '“Mutlu yıllar” yazma. Rövanş gönder.']], ['card-3-dishes', 'tombala', 1.4, 1.3, ['2027’s first dishwasher gets picked tonight.', '2027’nin ilk bulaşıkçısı bu gece belli oluyor.']],
  ['card-4-sky', 'sky', 1.25, -.2, ['The whole world. One midnight. One sky.', 'Bütün dünya. Tek gece. Tek gökyüzü.']], ['card-5-ice', 'melt', 1, 1, ['Leave 2026 behind. The ice won’t wait.', '2026’yı geride bırak. Buz beklemez.']], ['card-6-cup', 'cup', 1.3, 1.1, ['Start the year in the national team.', 'Yeni yıla milli takımda gir.']],
];
async function cards() { for (const [name, k, z, dy, hd] of CARDS) for (const [i, lang] of ['en', 'tr'].entries()) { const w = 1080, h = 1350; size(w, h); const [st, f] = SETS[k] ? SETS[k]() : scene(k, i ? ['TR', 'JP', 'BR'] : ['BR', 'JP', 'GB']); draw(st, f, w, h, z, dy, 0); shade(0, h * .56, .95, 0); shade(h, h * .74, .85, 0); head(hd[i], 80, 80, w - 160, 100); logo(80, h - 130, 60); show(await post(`/images/${lang}/${name}.png`, 'image/png')); st.off(); } }
export { post, size, lines, shade, head, logo, out, g, F };
if (document.body.dataset.job === 'promo') try { if (Q.get('cards')) await cards(); else if (Q.get('ads')) for (const k of Q.get('ads') === 'all' ? Object.keys(ADS) : Q.get('ads').split(',')) await ad(k, Q.get('lang')); else Q.get('video') ? await video(Q.get('video')) : await stills(); $('#s').textContent = 'done'; } catch (e) { $('#s').textContent = 'failed ' + e.stack; }
