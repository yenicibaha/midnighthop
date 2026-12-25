// Single-player and link-sharing games. Each view: { html, mount(root) -> cleanup? }
import { t, tr } from './i18n.js';
import { adBreak } from './adbreak.js';
import { $, html, put, api, needMe, share, toast, oops, S, ad } from './core.js';
const best = (k, v, better) => { try { const o = localStorage['best_' + k]; if (v != null && (o == null || better(v, +o))) localStorage['best_' + k] = v; return localStorage['best_' + k]; } catch { return v; } };
let ac; const bell = (f = 660, len = 1.1) => { try { ac ??= new AudioContext(); ac.resume(); for (const [m, g] of [[1, .22], [2.4, .07]]) { const o = ac.createOscillator(), a = ac.createGain(); o.frequency.value = f * m; a.gain.setValueAtTime(g, ac.currentTime); a.gain.exponentialRampToValueAtTime(.0001, ac.currentTime + len); o.connect(a).connect(ac.destination); o.start(); o.stop(ac.currentTime + len); } } catch {} };
const frame = (k, how, body) => html`<div class="stack"><h1>${t('g_' + k, { y: S.world.year })}</h1><p class="dim">${how}</p>${body}${ad('game')}</div>`;

export const grapes = () => ({ html: frame('grapes', t('grapeHow'), html`<div class="stage"></div>`), mount(root) {
  const el = $('.stage', root); let timers = [];
  const idle = extra => { put(el, html`${extra}<button class="tap" data-go>${extra ? t('again') : t('start')}</button>`); $('[data-go]', el).onclick = async () => { if (extra) await adBreak(); if (el.isConnected) play(); }; };
  function play() {
    const gap = 1000, t0 = performance.now() + 1500, hit = Array(12).fill(false);
    put(el, html`<div class="huge" data-n>🔔</div><div class="recent" data-g>${hit.map(() => html`<span>·</span>`)}</div><button class="tap" data-eat>${t('eat')} 🍇</button>`);
    for (let i = 0; i < 12; i++) timers.push(setTimeout(() => { bell(); $('[data-n]', el).textContent = i + 1; }, t0 + i * gap - performance.now()));
    $('[data-eat]', el).onpointerdown = () => { const i = Math.round((performance.now() - t0) / gap); if (i < 0 || i > 11 || hit[i]) return; if (Math.abs(performance.now() - t0 - i * gap) < 190) { hit[i] = true; $('[data-g]', el).children[i].textContent = '🍇'; } else $('[data-g]', el).children[i].textContent = '×'; };
    $('[data-eat]', el).onkeydown = e => { if ([' ', 'Enter'].includes(e.key) && !e.repeat) { e.preventDefault(); e.currentTarget.onpointerdown(); } };
    timers.push(setTimeout(() => { const n = hit.filter(Boolean).length; idle(html`<div class="huge">${n}/12</div><p>${t('best', { n: best('grapes', n, (a, b) => a > b) })}</p><button class="sun" data-sh>${t('share')}</button>`); $('[data-sh]', el).onclick = () => share(t('sGrape', { n }), '/play/grapes'); }, 1500 + 12 * gap));
  }
  idle(''); return () => timers.forEach(clearTimeout);
} });

export const stop = () => ({ html: frame('stop', t('stopHow'), html`<div class="stage"></div>`), mount(root) {
  const el = $('.stage', root); let raf;
  const idle = extra => { put(el, html`${extra}<button class="tap" data-go>${extra ? t('again') : t('start')}</button>`); $('[data-go]', el).onclick = async () => { if (extra) await adBreak(); if (el.isConnected) play(); }; };
  function play() {
    const end = performance.now() + 7000; put(el, html`<div class="huge" data-n></div><button class="tap" data-s>${t('stop')}</button>`);
    const n = $('[data-n]', el), tick = () => { const s = (end - performance.now()) / 1000; n.textContent = s > 3 ? s.toFixed(2) : '?.??'; if (s < -8) return fin(); raf = requestAnimationFrame(tick); }; tick();
    const fin = () => { cancelAnimationFrame(raf); const d = Math.abs(end - performance.now()) / 1000, v = d.toFixed(2); bell(d < .1 ? 880 : 440); idle(html`<div class="huge">${v}</div><p>${t('off', { n: v })}. ${t('best', { n: best('stop', v, (a, b) => +a < b) })}</p><button class="sun" data-sh>${t('share')}</button>`); $('[data-sh]', el).onclick = () => share(t('sStop', { n: v }), '/play/stop'); };
    $('[data-s]', el).onpointerdown = fin; $('[data-s]', el).onkeydown = e => { if ([' ', 'Enter'].includes(e.key)) { e.preventDefault(); fin(); } };
  }
  idle(''); return () => cancelAnimationFrame(raf);
} });

const ICON = ['', '❄️', '🧦', '🔔', '🍪', '🕯️', '⭐', '🎁', '🎄', '🎆', '🍾', '👑'];
export const slide = line => { const v = line.filter(Boolean), out = []; let got = 0; for (let i = 0; i < v.length; i++) if (v[i] === v[i + 1]) { out.push(v[i] + 1); got += 2 ** (v[i] + 1); i++; } else out.push(v[i]); while (out.length < 4) out.push(0); return [out, got]; };
export const merge = gift => ({ html: frame('merge', gift ? t('giftHow', { t: ICON[6], n: gift.from }) : t('mergeHow'), html`<div class="row between"><b data-s></b><button class="alt" data-new>${t('again')}</button></div><div class="grid4" tabindex="0" aria-label="${t('g_merge')}"></div><p class="dim small">${ICON.slice(1).join(' → ')}</p><div data-end></div>
  ${gift ? '' : html`<form class="panel stack" data-gift><h2>${t('giftMake')}</h2><label>${t('to')}<input name="to" maxlength="30" required></label><label>${t('msg')}<textarea name="text" maxlength="240" required></textarea></label><div><button>${t('makeLink')}</button></div></form>`}`), mount(root) {
  const g = $('.grid4', root), end = $('[data-end]', root); let b, score, opened;
  const spawn = () => { const e = b.map((v, i) => (v ? -1 : i)).filter(i => i >= 0); if (e.length) b[e[Math.floor(Math.random() * e.length)]] = Math.random() < .9 ? 1 : 2; };
  const draw = () => { put(g, html`${b.map(v => html`<div>${ICON[v]}${v ? html`<small>${2 ** v}</small>` : ''}</div>`)}`); $('[data-s]', root).textContent = `${t('score')}: ${score}`; };
  const idx = (d, i) => [0, 1, 2, 3].map(j => (d === 'L' ? i * 4 + j : d === 'R' ? i * 4 + 3 - j : d === 'U' ? j * 4 + i : (3 - j) * 4 + i));
  const step = (bd, d) => { const o = [...bd]; let got = 0; for (let i = 0; i < 4; i++) { const ix = idx(d, i), [l, s] = slide(ix.map(k => bd[k])); got += s; ix.forEach((k, j) => { o[k] = l[j]; }); } return [o, got]; };
  const move = d => {
    const [o, got] = step(b, d); if (o.join() === b.join()) return; b = o; score += got; spawn(); draw();
    if (gift && !opened && Math.max(...b) >= 6) { opened = true; bell(880); put(end, html`<div class="panel stack pop"><h2>🎁 ${gift.to}</h2><p style="font-size:1.3rem">${gift.text}</p><p class="dim">${t('giftFrom', { n: gift.from })}</p><div><a class="btn sun" href="/play/merge">${t('makeOwn')}</a></div></div>`); end.scrollIntoView({ behavior: 'smooth', block: 'center' }); }
    if ('LRUD'.split('').every(x => step(b, x)[0].join() === b.join())) toast(`${t('noMoves')}. ${t('best', { n: best('merge', score, (a, c) => a > c) })}`);
  };
  const fresh = () => { b = Array(16).fill(0); score = 0; spawn(); spawn(); draw(); }; fresh();
  $('[data-new]', root).onclick = async () => { await adBreak(); if (root.isConnected) fresh(); };
  const key = e => { const d = { ArrowLeft: 'L', ArrowRight: 'R', ArrowUp: 'U', ArrowDown: 'D' }[e.key]; if (d && !e.target.closest?.('input,textarea,dialog')) { e.preventDefault(); move(d); } }; addEventListener('keydown', key);
  let p; g.onpointerdown = e => { p = [e.clientX, e.clientY]; g.setPointerCapture(e.pointerId); };
  g.onpointerup = e => { if (!p) return; const x = e.clientX - p[0], y = e.clientY - p[1]; p = null; if (Math.max(Math.abs(x), Math.abs(y)) > 24) move(Math.abs(x) > Math.abs(y) ? (x > 0 ? 'R' : 'L') : y > 0 ? 'D' : 'U'); };
  const f = $('[data-gift]', root); if (f) f.onsubmit = async e => { e.preventDefault(); const v = Object.fromEntries(new FormData(f)); if (!(await needMe())) return; try { const { id } = await api('link', { kind: 'gift', ...v }); await share(t('sGift'), '/gift/' + id); } catch (x) { oops(x); } };
  return () => removeEventListener('keydown', key);
} });

const DARES = [['Dance for 20 seconds', '20 saniye dans et'], ['Call someone and sing “Happy New Year”', 'Birini ara, yılbaşı şarkısı söyle'], ['Everyone else drinks water', 'Senden başka herkes su içsin'], ['Tell your funniest memory of the year', 'Yılın en komik anını anlat'], ['Imitate someone in the room', 'Odadaki birini taklit et'], ['Do the dishes tonight', 'Bu gece bulaşıklar sende'], ['Make a promise for the new year', 'Yeni yıl için söz ver'], ['Pick the next song', 'Sıradaki şarkıyı seç'], ['Compliment everyone in the room', 'Odadaki herkese iltifat et'], ['Skip: pass it to someone', 'Pas: görevi birine devret']];
export const wheel = () => ({ html: frame('wheel', t('d_wheel'), html`<div class="stage"><div class="pin"></div><div class="wheel"></div><h2 data-r aria-live="polite">&nbsp;</h2><button class="tap" data-sp>${t('spin')}</button></div><form class="row" data-add><input name="d" maxlength="80" required aria-label="${t('addDare')}" placeholder="${t('addDare')}" style="flex:1"><button class="alt">${t('add')}</button></form><ol class="dim" data-l></ol>`), mount(root) {
  const list = DARES.map((d, i) => tr('dares', i, d)), w = $('.wheel', root), col = ['#ff6b3d', '#ffd93b', '#17605f', '#ffa9cb', '#c5202e']; let a = 0, tm;
  const paint = () => { const s = 360 / list.length; w.style.background = `conic-gradient(${list.map((_, i) => `${col[i % 5 + (i === list.length - 1 && i % 5 === 0 ? 1 : 0)]} ${i * s}deg ${(i + 1) * s}deg`)})`; put($('[data-l]', root), html`${list.map(x => html`<li>${x}</li>`)}`); }; paint();
  $('[data-sp]', root).onclick = e => { const b = e.currentTarget; b.disabled = true; a += 1440 + Math.random() * 360; w.style.transform = `rotate(${a}deg)`; $('[data-r]', root).textContent = '…'; tm = setTimeout(() => { $('[data-r]', root).textContent = list[Math.floor((360 - a % 360) % 360 / (360 / list.length))]; b.disabled = false; bell(); }, 4100); };
  $('[data-add]', root).onsubmit = e => { e.preventDefault(); list.push(e.target.elements.d.value); e.target.reset(); paint(); };
  return () => clearTimeout(tm);
} });

const KM = [
  [['At midnight I’ll be…', 'Gece yarısı ben…'], [['dancing', 'dans ederim'], ['eating', 'yemek yerim'], ['asleep', 'uyurum'], ['on my phone', 'telefondayım']]],
  [['My ideal new year is…', 'Hayalimdeki yılbaşı…'], [['a huge party', 'büyük parti'], ['home with family', 'evde aileyle'], ['a mountain cabin', 'dağ evinde'], ['a warm beach', 'sıcak bir sahilde']]],
  [['I’d spend a surprise bonus on…', 'Beklenmedik parayı neye harcarım?'], [['travel', 'seyahat'], ['gadgets', 'teknoloji'], ['food', 'yemek'], ['savings', 'birikim']]],
  [['The resolution I’ll break first', 'İlk bozacağım yeni yıl kararı'], [['sport', 'spor'], ['diet', 'diyet'], ['early mornings', 'erken kalkmak'], ['less screen time', 'az ekran']]],
  [['My party role', 'Partideki rolüm'], [['DJ', 'DJ'], ['chef', 'aşçı'], ['comedian', 'komedyen'], ['first to leave', 'ilk giden']]],
  [['What annoys me most?', 'Beni en çok ne kızdırır?'], [['lateness', 'geç kalınması'], ['loud chewing', 'ağız şapırtısı'], ['being ignored', 'mesaja dönülmemesi'], ['losing a game', 'oyun kaybetmek']]],
];
export const knowme = (id, link) => ({ html: frame('knowme', id ? t('kmTake', { n: link.from }) : t('kmMake'), html`<div data-b></div>`), mount(root) {
  const el = $('[data-b]', root), ans = [];
  const table = r => html`<h2>${t('friends')}</h2>${r.length ? html`<ul class="list">${r.map((x, i) => html`<li><span class="num">${i + 1}</span><span>${x.nick}</span><b>${x.score}/6</b></li>`)}</ul>` : html`<p class="dim">${t('none')}</p>`}`;
  if (link?.mine) { put(el, html`<div class="stack"><div><button data-sh>${t('share')}</button></div>${table(link.results)}</div>`); $('[data-sh]', el).onclick = () => share(t('sKnow'), '/knowme/' + id); return; }
  const ask = () => { const n = ans.length, q = KM[n], say = (i, x) => tr('km', n * 5 + i, x); put(el, html`<div class="panel stack"><p class="dim small">${ans.length + 1}/6</p><h2>${say(0, q[0])}</h2><div class="opts">${q[1].map((o, i) => html`<button data-o="${i}">${say(i + 1, o)}</button>`)}</div></div>`); el.onclick = async e => { const b = e.target.closest('[data-o]'); if (!b) return; ans.push(+b.dataset.o); if (ans.length < 6) return ask(); el.onclick = null; await done(); }; };
  const done = async () => {
    if (!(await needMe())) { ans.pop(); return ask(); }
    try {
      if (!id) { const l = await api('link', { kind: 'knowme', answers: ans }); history.replaceState(null, '', '/knowme/' + l.id); put(el, html`<button data-sh>${t('share')}</button>`); $('[data-sh]', el).onclick = () => share(t('sKnow'), '/knowme/' + l.id); return share(t('sKnow'), '/knowme/' + l.id); }
      const r = await api('link/answer', { id, answers: ans }), l = await api('link?id=' + id);
      put(el, html`<div class="stack"><div class="stage"><div class="huge">${r.score}/6</div><p>${t('kmRes', { n: r.score })}</p><a class="btn" href="/play/knowme">${t('makeOwn')}</a></div>${table(l.results)}</div>`);
    } catch (x) { oops(x); }
  };
  ask();
} });

const FORT = [['✈️', 'an unplanned trip', 'plansız bir yolculuk'], ['💌', 'a message you’ve waited for', 'beklediğin bir mesaj'], ['🍀', 'ridiculous luck in small things', 'küçük şeylerde büyük şans'], ['🎤', 'a stage, ready or not', 'hazır ol ya da olma, bir sahne'], ['🐈', 'a new animal friend', 'yeni bir hayvan dost'], ['🍲', 'the best meal of your life', 'hayatının en güzel yemeği'], ['📚', 'a skill you’ll brag about', 'övüneceğin bir beceri'], ['🛋️', 'guilt-free laziness', 'suçluluk duymadan tembellik'], ['🔑', 'a new door, a new key', 'yeni bir kapı, yeni bir anahtar'], ['🤝', 'an old friend returns', 'eski bir dost geri döner'], ['💸', 'money found in an old coat', 'eski montta unutulmuş para'], ['🌱', 'something small that grows', 'büyüyen küçük bir şey'], ['😂', 'a laugh that hurts', 'karnını ağrıtan bir kahkaha'], ['🏆', 'a win nobody expected', 'kimsenin beklemediği bir zafer']];
export const fortune = () => ({ html: frame('fortune', t('d_fortune'), html`<div class="stage"><button class="tap" data-d>${t('draw')}</button></div>`), mount(root) {
  const el = $('.stage', root);
  const go = () => { const c = FORT.map((x, i) => [x[0], tr('fort', i, x.slice(1))]).map(x => [Math.random(), x]).sort((a, b) => a[0] - b[0]).slice(0, 3).map(x => x[1]); bell(520); put(el, html`<ul class="list" style="text-align:start">${c.map(x => html`<li><span style="font-size:2.4rem">${x[0]}</span><h2>${x[1]}</h2></li>`)}</ul><div class="row"><button class="sun" data-sh>${t('share')}</button><button data-d>${t('again')}</button></div>`); $('[data-sh]', el).onclick = () => share(t('sFort', { y: S.world.year, f: c.map(x => x[0] + ' ' + x[1]).join(', ') }), '/play/fortune'); $('[data-d]', el).onclick = go; };
  $('[data-d]', el).onclick = go;
} });
export { bell };
