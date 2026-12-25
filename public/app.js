import { t, tr, lang, LANGS, LOC, voice, setLang, PRIVACY } from './i18n.js';
import { $, html, put, S, now, cname, flag, at, entered, api, oops, toast, dialog, profile, needMe, share, span, source, ad, fillAds, chatBox, mountChat } from './core.js';
import * as solo from './solo.js';
import { adBreak, adStop } from './adbreak.js';
import { cover, poster } from './art.js';
import { mountGlobe } from './globe.js';
import { dotClock } from './dots.js';
import { skyView, celebrate } from './sky.js';
import { drawView } from './draw.js';
import { arenaView, ARENA, mosaic, shelf, card, mtag } from './arena.js';
import { mountPreviews } from './preview.js';

const SOLO = ['grapes', 'stop', 'merge', 'wheel', 'knowme', 'fortune'];
const ICON = { grapes: '🍇', stop: '⏱️', merge: '🎁', wheel: '🎡', knowme: '💬', fortune: '🔮', tombala: '🎱', cup: '🏆' };
const PARTY = ['tombala', 'draw', 'sky', 'cup', 'wheel', 'merge', 'grapes', 'stop', 'knowme', 'fortune'];
const path = k => (k === 'tombala' || k === 'cup' || k === 'sky' || k === 'draw' ? '/' + k : '/play/' + k);
const Y = () => S.world.year;
const fmt = (ms, o) => new Intl.DateTimeFormat(LOC(), o).format(ms);
const sorted = () => [...S.world.countries].sort((a, b) => a.at - b.at || cname(a.cc).localeCompare(cname(b.cc)));

// --- router + one shared event stream ---
let cur = {}, es, seq = 0, ready = false;
const every = (ms, fn) => { fn(); const i = setInterval(fn, ms); return () => clearInterval(i); };
export function go(p, replace) { history[replace ? 'replaceState' : 'pushState'](null, '', p); render(); scrollTo(0, 0); }
function listen(chs = []) {
  es?.close(); const all = new Set([...chs, 'cup']); if (S.me) all.add('cc:' + S.me.cc);
  es = new EventSource('/api/stream?ch=' + encodeURIComponent([...all].join(',')));
  let first = true; es.onopen = () => { if (!first) cur.resync?.(); first = false; };
  es.onmessage = m => {
    const e = JSON.parse(m.data);
    if (e.type === 'greeting') toast(`${flag(e.from)} ${e.nick}${e.future ? ` (${t('future')})` : ''}: ${e.text}`);
    if (e.type === 'match' && ready && S.me && e.cc.includes(S.me.cc)) { ready = false; return go('/cup/' + e.id); }
    cur.on?.(e);
  };
}
async function render() {
  const n = ++seq; adStop(); cur.off?.forEach(f => f?.()); cur = {};
  const [, a = '', b = '', c] = location.pathname.split('/');
  chrome(a);
  let v;
  try { v = await (VIEWS[a] ?? VIEWS.lost)(b, c); } catch (e) { if (n !== seq) return; if (e.code !== 'join') oops(e); v = VIEWS.lost(); }
  if (n !== seq || !v) return;
  const root = $('#view'); put(root, v.html); cur = { off: [], on: v.on, resync: v.resync, act: v.act }; listen(v.ch);
  document.title = [$('h1', root)?.textContent ?? { cup: t('cupH'), t: t('g_tombala'), tv: t('g_tombala') }[location.pathname.split('/')[1]], '23.59 PARTY'].filter(Boolean).join(' · ');
  try { const f = await v.mount?.(root); if (n !== seq) return f?.(); cur.off.push(f); } catch (e) { oops(e); }
  cur.off.push(mountPreviews(root));
  fillAds();
}
const ICONS = {
  '': 'M4 11l8-7 8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z', arena: 'M8 4h8v5a4 4 0 0 1-8 0zM8 6H5c0 3 1 4 3 4M16 6h3c0 3-1 4-3 4M12 13v4M8.500 20h7M10 20c0-2 .5-3 2-3s2 1 2 3',
  games: 'M8 8h8a5 5 0 0 1 5 5c0 5-3 6-5 3H8c-2 3-5 2-5-3a5 5 0 0 1 5-5zM8 11v3M6.500 12.500h3M15.500 11.500v.01M17.500 13.500v.01', world: 'M12 3.500a8.500 8.500 0 1 0 0 17 8.500 8.500 0 0 0 0-17zM3.500 12h17M12 3.500c-5 5-5 12 0 17M12 3.500c5 5 5 12 0 17',
  chat: 'M5 5h14a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1h-7l-5 4v-4H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z', sky: 'M12 4v4M12 14v6M5 11h4M15 11h4M7 6l2.500 2.500M17 6l-2.500 2.500M7 16l2.500-2.500M17 16l-2.500-2.500',
};
// The mascot sits in the middle of the phone menu.
const BALL = html`<svg class="ballnav" viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="22" fill="#ff6b3d"/><path d="M5 15a22 22 0 0 1 38 0q-19 9-38 0z" fill="#ffd93b"/><g fill="#fff"><circle cx="17" cy="25" r="6.500"/><circle cx="31" cy="25" r="6.500"/></g><g fill="#04181c"><circle cx="18.500" cy="25.500" r="3"/><circle cx="32.500" cy="25.500" r="3"/></g><path d="M19 36q5 4 10 0" fill="none" stroke="#04181c" stroke-width="2.200" stroke-linecap="round"/></svg>`;
const small = () => matchMedia('(max-width:760px)').matches;
function chrome(a) {
  const on = k => k === a || (k === 'arena' && a === 'cup') || (k === 'games' && ['play', 'draw', 'tombala', 't', 'gift', 'knowme'].includes(a));
  put($('#nav'), html`${[['', 'home'], ['arena', 'arenaNav'], ['games', 'games'], ['world', 'world'], ['chat', 'chat'], ['sky', 'skyNav']].map(([p, k]) => html`<a href="/${p}" class="n-${p || 'home'}" ${on(p) ? 'aria-current=page' : ''}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ICONS[p]}"/></svg>${p === 'arena' ? BALL : ''}<span>${t(k)}</span></a>`)}`);
  $('#find').placeholder = t('findG'); $('#find').setAttribute('aria-label', t('findG')); $('#left').hidden = a === ''; $('#seek').setAttribute('aria-label', t('findG')); document.body.dataset.v = a || 'home'; document.body.classList.remove('seeking');
  $('#lang').textContent = lang.toUpperCase(); $('#lang').setAttribute('aria-label', t('langT') + ': ' + LANGS[lang]);
  put($('#who'), S.me ? html`${flag(S.me.cc)} <span>${S.me.nick}</span>` : t('signin')); $('#who').className = S.me ? 'alt' : '';
  put($('#foot'), html`<b>2359.party</b><span>${t('fun')}</span><a href="/privacy">${t('privacy')}</a><button data-act="adPref">${t('adPref')}</button><button data-act="lang" class="flang">🌐 ${LANGS[lang]}</button>`);
}
document.addEventListener('click', e => {
  const a = e.target.closest('a[href^="/"]');
  if (a && !e.metaKey && !e.ctrlKey && !a.target) { e.preventDefault(); return go(a.getAttribute('href')); }
  const b = e.target.closest('[data-act]'); if (!b) return;
  if (b.tagName === 'A') e.preventDefault();
  const f = cur.act?.[b.dataset.act] ?? ACTS[b.dataset.act]; if (f) Promise.resolve(f(b)).catch(oops);
});
const ACTS = {
  shelf: b => { const l = b.closest('.shelf').querySelector('.track'); l.scrollBy({ left: b.dataset.d * l.clientWidth * .8, behavior: 'smooth' }); },
  inviteSite: () => share(t('inviteSite'), '/'), lang: () => $('#lang').click(), adPref: () => fillAds(true),
  async forget() { if (await dialog(html`<form class="stack"><p>${t('forgetQ')}</p><div class="row"><button>${t('forget')}</button><button type="button" class="alt" data-x>${t('cancel')}</button></div></form>`, () => api('forget', {}))) { S.me = null; toast(t('deleted')); go('/'); } },
};
addEventListener('popstate', render);
addEventListener('me', () => { chrome(location.pathname.split('/')[1]); });
$('#seek').onclick = () => { if (document.body.classList.toggle('seeking')) $('#find').focus(); };
$('#lang').onclick = () => dialog(html`<form class="stack"><h2>${t('langT')}</h2><div class="langs">${Object.entries(LANGS).map(([l, n]) => html`<button name="l" value="${l}" lang="${l}" dir="auto" class="${l === lang ? '' : 'alt'}" ${l === lang ? 'aria-current=true' : ''}>${n}</button>`)}</div><button type="button" class="alt" data-x>${t('cancel')}</button></form>`, async (_, b) => { if (b?.value && b.value !== lang) { await setLang(b.value, true); render(); } });
$('#who').onclick = async () => { if (await profile()) render(); };

// --- search ---
{
  const q = $('#find'), box = $('#found'); let hits = [], sel = 0; const low = x => x.toLocaleLowerCase(LOC()), close = () => { box.hidden = true; q.setAttribute('aria-expanded', 'false'); };
  const draw = () => {
    const v = low(q.value.trim()); if (!v) return close();
    const g = [...ARENA.map(k => [k, t('a_' + k), '/arena/' + k]), ...PARTY.map(k => [k, t('g_' + k, { y: Y() }), path(k)])].filter(x => low(x[1]).includes(v)), c = sorted().filter(c => low(cname(c.cc)).includes(v)).map(c => [null, cname(c.cc), '/world/' + c.cc, c.cc]);
    hits = [...g, ...c].slice(0, 7); sel = Math.min(sel, Math.max(0, hits.length - 1)); box.hidden = false; q.setAttribute('aria-expanded', 'true');
    put(box, hits.length ? html`${hits.map(([k, n, h, cc], i) => html`<a href="${h}" role="option" aria-selected="${i === sel}">${k ? cover(k) : html`<span class="flag">${flag(cc)}</span>`}<b>${n}</b></a>`)}` : html`<p class="dim">${t('nofind')}</p>`);
  };
  q.oninput = () => { sel = 0; draw(); }; q.onfocus = draw; q.onkeydown = e => { if (box.hidden) return; if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); sel = (sel + (e.key === 'ArrowDown' ? 1 : hits.length - 1)) % (hits.length || 1); draw(); } if (e.key === 'Enter' && hits[sel]) { const h = hits[sel][2]; q.value = ''; q.blur(); close(); go(h); } if (e.key === 'Escape') { q.value = ''; close(); } };
  document.addEventListener('click', e => { if (e.target.closest('#found a')) q.value = ''; if (!e.target.closest('.find') || e.target.closest('#found a')) close(); });
}

// --- shared pieces ---
const PTAG = { tombala: 'tagLive', draw: 'tagWorld', sky: 'tagParty', cup: 'tagCup' };
const partyCards = () => PARTY.map(k => card(k, path(k), t('g_' + k, { y: Y() }), t('d_' + k), mtag(PTAG[k] ?? 'tagSolo'), ['tombala', 'draw', 'sky'].includes(k)));
// Local midnight comes from the device clock's own time zone, so travellers see the right countdown.
const deviceZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
const localMidnight = () => new Date(Y(), 0, 1).getTime();
function hopLine() {
  const stops = []; for (const c of sorted()) { const s = stops.at(-1); if (s?.at === c.at) { s.all.push(c); } else stops.push({ at: c.at, all: [c] }); }
  for (const s of stops) s.c = s.all.find(c => c.cc === S.me?.cc) ?? s.all.find(c => c.items) ?? s.all[0];
  const W = 92, x = i => 46 + i * W, last = stops.findLastIndex(s => now() >= s.at), bx = x(Math.max(0, last));
  return html`<div class="hop" tabindex="0" role="region" aria-label="${t('hopTitle')}"><svg width="${stops.length * W}" height="170" viewBox="0 0 ${stops.length * W} 170">
    ${stops.slice(1).map((_, i) => html`<path class="${i < last ? 'on' : ''}" d="M${x(i)} 100Q${x(i) + W / 2} 10 ${x(i + 1)} 100"/>`)}
    ${stops.map((s, i) => html`<g data-act="hop" data-cc="${s.c.cc}"><rect x="${x(i) - 44}" y="96" width="88" height="70" fill="transparent"/><text class="f" x="${x(i)}" y="128">${flag(s.c.cc)}</text><text x="${x(i)}" y="146">${cname(s.c.cc).length > 13 ? cname(s.c.cc).slice(0, 12) + '…' : cname(s.c.cc)}</text><text x="${x(i)}" y="162">${s.at <= now() ? '✓ ' + Y() : fmt(s.at, { hour: '2-digit', minute: '2-digit' })}</text></g>`)}
    <circle class="ball" cx="${bx}" cy="90" r="12"/></svg></div>`;
}
const greetList = g => html`${g.sealed ? html`<p><span class="tag">${t('sealed', { n: g.sealed })}</span></p>` : ''}${g.open.length ? html`<ul class="list">${g.open.map(m => html`<li><a class="flag" href="/world/${m.src}">${flag(m.src)}</a><span><b>${m.nick}</b> ${m.future ? html`<span class="tag">${t('future')}</span>` : ''}<br>${m.text}</span><button class="mini" data-act="rep" data-kind="greeting" data-id="${m.id}" aria-label="${t('report')}">⚑</button></li>`)}</ul>` : html`<p class="dim">${t('noNotes')}</p>`}`;
async function rep(b) { if (!(await needMe())) return; await api('report', { kind: b.dataset.kind, id: +b.dataset.id }); b.closest('li').remove(); toast(t('reported')); }
const postList = ps => (ps.length ? html`<ul class="list">${ps.map(p => html`<li><a class="flag" href="/world/${p.cc}">${flag(p.cc)}</a><span><b>${p.nick}</b> <span class="tag q">${t(p.kind === 'event' ? 'kindE' : 'kindT')}</span><br>${p.text}</span><button class="mini" data-act="like" data-id="${p.id}" aria-pressed="${!!p.liked}" aria-label="♥ ${p.likes}">${p.liked ? '♥' : '♡'} ${p.likes}</button><button class="mini" data-act="rep" data-kind="post" data-id="${p.id}" aria-label="${t('report')}">⚑</button></li>`)}</ul>` : html`<p class="dim">${t('noPosts')}</p>`);
const postForm = () => html`<form class="panel stack" data-post>${S.me ? html`<h3>${t('shareTrad', { c: cname(S.me.cc) })}</h3>` : ''}<select name="kind" aria-label="${t('exchange')}"><option value="tradition">${t('kindT')}</option><option value="event">${t('kindE')}</option></select><textarea name="text" minlength="10" maxlength="280" required placeholder="${t('tradPh')}" aria-label="${t('tradPh')}"></textarea><div><button>${t('post')}</button></div></form>`;
function posts(root, q) {
  const el = $('[data-posts]', root), load = async () => put(el, postList((await api('posts?' + new URLSearchParams(q))).posts));
  const f = $('[data-post]', root); if (f) f.onsubmit = async e => { e.preventDefault(); const v = Object.fromEntries(new FormData(f)); if (!(await needMe())) return; try { await api('posts', v); f.reset(); load(); } catch (x) { oops(x); } };
  return { load, like: async b => { if (!(await needMe())) return; await api('like', { id: +b.dataset.id }); load(); }, sort: b => { q.sort = b.dataset.s; load(); } };
}
const trad = i => tr('trad', i.n, i.text);
const ask = q => t(q.k, { x: q.n == null ? q.x : trad(S.world.countries.flatMap(c => c.items ?? []).find(i => i.n === q.n)), a: q.a && cname(q.a), b: q.b && cname(q.b) });
const quiz = (q, end, ms, picked, answer) => html`<div class="bar"><i data-end="${end}" data-ms="${ms}"></i></div><h2>${ask(q.text)}</h2><div class="opts">${q.options.map((o, i) => html`<button data-o="${i}" ${picked != null || answer != null ? 'disabled' : ''} class="${answer === i ? 'right' : picked === i ? (answer == null ? 'pick' : 'wrong') : ''}">${/^[A-Z]{2}$/.test(o) ? cname(o) : o}</button>`)}</div>`;
const barTimer = root => every(100, () => { const b = $('.bar i', root); if (b) b.style.transform = `scaleX(${Math.max(0, Math.min(1, (b.dataset.end - now()) / b.dataset.ms))})`; });

// --- views ---
const VIEWS = {
  async ''() {
    const [greet, D] = await Promise.all([S.me ? api('greetings') : null, api('arena').catch(() => null)]), mine = S.me?.cc, lm = localMidnight(), home = mine ?? S.here ?? 'TR';
    const first = sorted(), next = first.find(c => c.at > now()), n = first.filter(c => c.at <= now()).length; let G, picked;
    const was = now() >= lm, where = mine && mine === S.here ? cname(mine) : deviceZone.split('/').pop().replace(/_/g, ' ');
    const hud = T => { const el = $('[data-gh]'); if (!el) return; const b = $('[data-act=tour]'); if (T == null) { el.hidden = true; b.textContent = t('tour'); return; } const inn = first.filter(c => c.at <= T), l = inn.at(-1); el.hidden = false; b.textContent = t('tourStop'); put(el, html`<span class="tag">${t('tourSim')}</span> <b class="num">${fmt(T, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</b><span>${t('tourN', { n: inn.length, y: Y() })}</span>${l ? html`<span>${flag(l.cc)} ${cname(l.cc)}</span>` : ''}`); };
    return {
      ch: ['sky'], on: e => { if (e.ch !== 'sky') return; if (e.type === 'arc') G?.arc(e.a, e.b); else if (e.type === 'fw') G?.burst(e.cc); },
      html: html`<div class="lead"><section class="hero"><div class="globe" role="img" aria-label="${t('globeA')}"></div><div class="heroin"><p class="slogan"><b>New Year Cup</b> ${t('slogan')}</p><h1 data-h></h1><div class="dotclock" role="timer"></div><div data-arr></div>
        <div class="row"><a class="btn" href="/arena/random/match">${t('quickPlay')}</a><a class="btn alt" href="/arena/random">${t('countryPlay')}</a><a class="btn alt" href="/arena/chain/private">${t('friendsPlay')}</a></div></div>
        <div class="herofoot"><button class="link" data-act="tour">${t('tour')}</button><span class="ghud" data-gh hidden></span><span class="ghud" data-gp hidden></span></div></section>
        <a class="tile xl" href="/tombala" data-prev="tombala">${cover('tombala', 1)}${mtag('tagLive')}<span class="nm">${t('g_tombala')}<span class="sub">${t('d_tombala')}</span></span></a><a class="tile xl" href="/draw" data-prev="draw">${cover('draw', 1)}${mtag('tagWorld')}<span class="nm">${t('g_draw')}<span class="sub">${t('d_draw')}</span></span></a><a class="tile xl" href="/sky" data-prev="sky">${cover('sky', 1)}${mtag('tagParty')}<span class="nm">${t('g_sky')}<span class="sub">${t('d_sky')}</span></span></a></div>
        <section class="posters" aria-label="${t('picks')}"><h2>${t('picks')}</h2><div class="reel">${[['chain', '/arena/chain', 'a_chain', 'ad_chain'], ['draw', '/draw', 'g_draw', 'd_draw'], ['tombala', '/tombala', 'g_tombala', 'd_tombala'], ['bridge', '/arena/bridge', 'a_bridge', 'ad_bridge'], ['sky', '/sky', 'g_sky', 'd_sky'], ['melt', '/arena/melt', 'a_melt', 'ad_melt']].map(([k, h, n, d]) => html`<a class="poster" href="${h}" data-prev="${k}">${poster(k)}<span class="ptx"><b>${t(n)}</b><span>${t(d)}</span><i class="btn">${t('playS')}</i></span></a>`)}</div></section>
        <section class="gap stack"><div class="row between"><h2>${t('arena')}</h2><a class="more" href="/arena">${t('allG')}</a></div>${mosaic(D)}</section>
        <div class="gap">${shelf(t('catParty'), partyCards())}</div>
        <section class="gap"><h2>${t('hopTitle')}</h2><p class="dim">${!next ? t('hopDone', { y: Y() }) : n ? t('hopNow', { n, y: Y(), c: cname(next.cc) }) : t('hopNote', { c: cname(first[0].cc) })}</p>${hopLine()}</section>
        ${greet ? html`<section class="gap stack"><h2>${t('inbox', { c: cname(mine) })}</h2>${greetList(greet)}</section>` : ''}${ad('home')}`,
      act: { hop: b => go('/world/' + b.dataset.cc), rep, tour: () => { if (!G) return; if (G.touring) G.stopTour(); else { $('[data-gp]').hidden = true; G.tour(); } } },
      mount: root => {
        const hop = $('.hop', root); hop.scrollLeft = Math.max(0, +$('.ball', hop).getAttribute('cx') - hop.clientWidth / 3);
        const chip = () => { const el = $('[data-gp]', root), c = picked && first.find(x => x.cc === picked); if (!c || !el) return; el.hidden = false; const h = html`<span class="flag">${flag(c.cc)}</span><b>${cname(c.cc)}</b><span class="num">${c.at <= now() ? t('inYear', { y: Y() }) : span(c.at - now())}</span><a href="/world/${c.cc}">${t('visit')}</a>`; if (!el.matches(':hover,:focus-within')) put(el, h); };
        G = mountGlobe($('.globe', root), { clock: now, year: Y(), home, onHud: hud, onPick: cc => { picked = cc; $('[data-gp]', root).dataset.c = cc; put($('[data-gp]', root), ''); chip(); } });
        const clock = $('.dotclock', root), set = was ? null : dotClock(clock, ['days', 'hours', 'mins', 'secs'].map(k => t(k))); $('[data-h]', root).textContent = t(was ? 'arrived' : 'until', { y: Y(), c: where }); if (was) put($('[data-arr]', root), html`<p>${t('arrived2')} <a href="/world">${t('world')}</a></p>`);
        let first1 = true;
        const off = every(1000, () => { chip(); if (was) return; const d = lm - now(), s = Math.max(0, Math.ceil(d / 1000)); if (d < 14000 && d > 0) return go('/sky'); if (d <= 0) return render(); const v = [Math.floor(s / 86400), Math.floor(s / 3600) % 24, Math.floor(s / 60) % 60, s % 60]; if (!v[0]) v[0] = null; set(v); if (first1 || !v[3]) clock.setAttribute('aria-label', span(s * 1000)); first1 = false; });
        return () => { off(); G?.off(); };
      },
    };
  },
  arena: (a, b) => arenaView(a, b),
  sky: () => skyView(localMidnight),
  draw: () => drawView(),
  pixels: () => { go('/draw', true); },
  games: () => ({ html: html`<div class="stack wide"><h1>${t('games')}</h1><div class="grid">${partyCards()}</div><section class="gap stack"><div class="row between"><h2>${t('arena')}</h2><a class="more" href="/arena">${t('allG')}</a></div>${mosaic()}</section>${ad('home')}</div>` }),
  play: k => (SOLO.includes(k) ? solo[k]() : VIEWS.lost()),
  async gift(id) { return solo.merge(await api('link?id=' + encodeURIComponent(id))); },
  async knowme(id) { return solo.knowme(id, await api('link?id=' + encodeURIComponent(id))); },
  lost: () => ({ html: html`<div class="stack"><h1>${t('lost')}</h1><div><a class="btn" href="/">${t('home')}</a></div></div>` }),
  privacy: () => ({ html: html`<div class="stack"><h1>${t('privacy')}</h1>${PRIVACY.map((p, i) => html`<p>${tr('priv', i, p)}</p>`)}${S.me ? html`<div><button class="alt" data-act="forget">${t('forget')}</button></div>` : ''}</div>` }),

  async world(cc) {
    if (cc) return country(cc);
    let P;
    return {
      html: html`<div class="two"><section class="stack"><h1>${t('world')}</h1><p class="dim">${t('order')}</p><input type="search" data-q placeholder="${t('search')}" aria-label="${t('search')}"><ul class="list" data-l></ul></section>
        <section class="stack"><h2>${t('exchange')}</h2>${postForm()}<div class="tabs"><button class="alt" data-act="sort" data-s="new">${t('newest')}</button><button class="alt" data-act="sort" data-s="top">${t('top')}</button></div><div data-posts></div></section></div>${ad('world')}`,
      act: { rep, like: b => P.like(b), sort: b => P.sort(b) },
      mount: root => {
        P = posts(root, { sort: 'new' }); P.load();
        const q = $('[data-q]', root), draw = () => { const f = q.value.toLocaleLowerCase(LOC()); put($('[data-l]', root), html`${sorted().filter(c => cname(c.cc).toLocaleLowerCase(LOC()).includes(f)).map(c => html`<li><span class="flag">${flag(c.cc)}</span><a href="/world/${c.cc}">${cname(c.cc)}</a>${entered(c.cc) ? html`<span class="tag">${Y()}</span>` : html`<span class="num dim small">${t('inT', { t: span(c.at - now()) })}</span>`}</li>`)}`); };
        q.oninput = draw; draw();
      },
    };
  },

  async chat(r) {
    const room = /^[A-Z]{2}$/.test(r) && at(r) ? r : 'GLOBAL'; let recv;
    const pop = sorted().filter(c => c.items && c.cc !== S.me?.cc);
    return {
      ch: ['chat:' + room], on: e => recv?.(e), resync: () => mountChat($('.chat'), room),
      html: html`<div class="stack chatpage"><h1>${room === 'GLOBAL' ? t('global') : `${flag(room)} ${cname(room)}`}</h1><p class="dim small">${t('chatNote')}</p>
        <div class="tabs"><a class="btn ${room === 'GLOBAL' ? 'sun' : 'alt'}" href="/chat">${t('global')}</a>${S.me ? html`<a class="btn ${room === S.me.cc ? 'sun' : 'alt'}" href="/chat/${S.me.cc}">${flag(S.me.cc)} ${cname(S.me.cc)}</a>` : ''}${pop.map(c => html`<a class="btn ${room === c.cc ? 'sun' : 'alt'}" href="/chat/${c.cc}">${flag(c.cc)} ${cname(c.cc)}</a>`)}</div>
        ${chatBox()}<label class="rooms">${t('otherRooms')}<select data-r aria-label="${t('otherRooms')}"><option value="">${t('otherRooms')}</option>${sorted().map(c => [cname(c.cc), c.cc]).sort((a, b) => a[0].localeCompare(b[0], LOC())).map(([n, c]) => html`<option value="${c}">${flag(c)} ${n}</option>`)}</select></label></div>`,
      mount: async root => { const on = $('.tabs .sun', root), tb = $('.tabs', root); if (on) tb.scrollLeft = on.offsetLeft - tb.offsetLeft - 40; $('[data-r]', root).onchange = e => e.target.value && go('/chat/' + e.target.value); recv = await mountChat($('.chat', root), room); },
    };
  },

  async tombala() {
    const { rooms } = await api('rooms');
    return {
      html: html`<section class="banner slim">${cover('tombala', 1)}<div><h1>${t('g_tombala')}</h1><p>${t('d_tombala')}</p></div></section><div class="two gap tset"><section class="stack"><form class="panel stack" data-new>
        ${[1, 2, 3].map(i => html`<label>${t('m' + i)}<input name="m${i}" maxlength="120" placeholder="${t('ph' + i)}"></label>`)}
        <label>${t('speed')}<select name="speed">${[3, 4, 5, 7, 10].map(n => html`<option ${n === 5 ? 'selected' : ''}>${n}</option>`)}</select></label>
        <label class="check"><input type="checkbox" name="open"><span>${t('public')}</span></label><label class="check"><input type="checkbox" name="caller"><span>${t('callOnly')}</span></label><div><button>${t('create')}</button></div></form></section>
        <section class="stack"><h2>${t('joinCode')}</h2><form class="row" data-code><input name="code" maxlength="5" minlength="5" required aria-label="${t('code')}" placeholder="ABCDE" style="flex:1;text-transform:uppercase"><button class="sun">${t('join')}</button></form>
        <h2>${t('openTables')}</h2>${rooms.length ? html`<ul class="list">${rooms.map(r => html`<li><span class="flag">${flag(r.cc)}</span><a href="/t/${r.code}">${r.host}</a><span class="dim small">${t('players', { n: r.n })}</span></li>`)}</ul>` : html`<p class="dim">${t('noTables')}</p>`}</section></div>${ad('tombala')}`,
      mount: root => {
        $('[data-code]', root).onsubmit = e => { e.preventDefault(); go('/t/' + e.target.elements.code.value.toUpperCase()); };
        $('[data-new]', root).onsubmit = async e => { e.preventDefault(); const f = Object.fromEntries(new FormData(e.target)); if (!(await needMe())) return; try { const { code } = await api('room/create', { messages: [f.m1, f.m2, f.m3], speed: +f.speed, open: f.open === 'on', play: f.caller !== 'on' }); go((f.caller ? '/tv/' : '/t/') + code); } catch (x) { oops(x); } };
      },
    };
  },
  t: code => table(code, false),
  tv: code => table(code, true),

  async cup(id) {
    if (id === 'qualify') return qualifier();
    if (id) return match(id);
    let d; const load = async () => { d = await api('cup'); draw(); };
    const people = (l, from) => html`<ul class="list">${l.map((p, i) => html`<li><span class="num dim">${from + i}</span><span>${p.me ? html`<b>${p.nick}</b>` : p.nick}</span>${p.ready ? html`<span class="tag">✓</span>` : ''}<span class="num">${p.best}</span></li>`)}</ul>`;
    const draw = () => {
      const me = d.squad.find(p => p.me); if (!me?.ready) ready = false; else ready = true;
      put($('[data-c]'), html`<section class="banner slim">${cover('cup', 1)}<div><h1>${t('cupH')}</h1><p>${t('cupP')}</p></div></section><div class="two gap"><section class="stack"><div class="row"><a class="btn" href="/cup/qualify">${d.best == null ? t('qualify') : t('improve', { n: d.best })}</a>${me ? (me.ready ? html`<b>✓ ${t('isReady')}</b>` : html`<button class="sun" data-act="ready">${t('ready')}</button>`) : ''}</div>
        <div class="panel"><span class="dim small">${t('kick')}</span><div class="code num" data-k></div><p class="small dim">${d.waiting.length ? html`${t('waiting')}: ${d.waiting.map(flag).join(' ')}. ` : ''}${t('needTwo')}</p></div>
        ${d.matches.length ? html`<h2>${t('live')}</h2><ul class="list">${d.matches.map(m => html`<li><span class="tag">${m.phase === 'done' ? t('final') : '●'}</span><a href="/cup/${m.id}">${flag(m.sides[0].cc)} ${cname(m.sides[0].cc)} ${m.sides[0].score} : ${m.sides[1].score} ${cname(m.sides[1].cc)} ${flag(m.sides[1].cc)}</a></li>`)}</ul>` : ''}
        <h2>${t('standings')}</h2>${d.table.length ? html`<div class="scroll"><table><thead><tr><th>#</th><th>${t('country')}</th><th>${t('W')}</th><th>${t('D')}</th><th>${t('L')}</th><th>${t('P')}</th><th>${t('culture')}</th></tr></thead><tbody>${d.table.map((r, i) => html`<tr><td>${i + 1}</td><td>${flag(r.cc)} ${cname(r.cc)}</td><td>${r.w}</td><td>${r.d}</td><td>${r.l}</td><td><b>${r.pts}</b></td><td>${r.culture}</td></tr>`)}</tbody></table></div>` : html`<p class="dim">${t('noTable')}</p>`}</section>
        <section class="panel stack"><h2>${S.me ? `${flag(S.me.cc)} ${cname(S.me.cc)}` : t('starters')}</h2>${d.squad.length ? html`<h3>${t('starters')}</h3>${people(d.squad.slice(0, d.team), 1)}${d.squad.length > d.team ? html`<h3>${t('subs')}</h3>${people(d.squad.slice(d.team), d.team + 1)}` : ''}` : html`<p class="dim">${t('noSquad')}</p>`}</section></div>`);
    };
    return { html: html`<div data-c></div>${ad('cup')}`, on: e => e.ch === 'cup' && load().catch(oops), resync: () => load().catch(oops), act: { ready: async () => { await api('cup/checkin', {}); await load(); } },
      mount: async () => { await load(); return every(500, () => { const k = $('[data-k]'); if (!k) return; const left = d.kickoff - now(); k.textContent = span(left); if (left < -1500) { d.kickoff += 1e9; load().catch(oops); } }); } };
  },
};

async function country(cc) {
  const c = S.world.countries.find(x => x.cc === cc); if (!c) return VIEWS.lost();
  const own = S.me?.cc === cc, g = c.game ?? 'tombala'; let P;
  const evs = [[-3 * 36e5, t('ev1', { g: t('g_' + g, { y: Y() }) }), path(g)], [-15 * 6e4, t('ev2'), '/chat/' + cc], [0, t('ev3'), '/']];
  const hhmm = ms => fmt(ms, { weekday: 'short', hour: '2-digit', minute: '2-digit' });
  return {
    html: html`<div class="two"><section class="stack"><div class="chead"><span class="bigflag" aria-hidden="true">${flag(cc)}</span><h1>${cname(cc)}</h1>${c.hi ? html`<p class="hi">${c.hi}</p>` : ''}<p class="code num" data-k></p></div>
      <h2>${t('traditions')}</h2>${c.items ? html`<ul class="list">${c.items.map(i => html`<li><span>✦</span><span>${trad(i)}</span></li>`)}</ul>` : html`<p class="dim">${t('noTrad')}</p>`}
      <h2>${t('tonight')}</h2><ul class="list plan">${evs.map(([d, x, p]) => html`<li><b class="num">${d ? (d === -9e5 ? '23:45' : '21:00') : '00:00'}</b><a href="${p}">${x}</a><span class="dim small">${t('yourTime', { t: hhmm(c.at + d) })}</span></li>`)}</ul>
      <div class="row"><a class="btn alt" href="/chat/${cc}">${t('chat')}</a><a class="btn alt" href="${path(g)}">${ICON[g]} ${t('g_' + g, { y: Y() })}</a></div></section>
      <section class="stack">${own ? html`<p class="dim">${t('ownC')}</p>` : html`<form class="panel stack" data-greet><h2>${t('noteTo', { c: cname(cc) })}</h2><textarea name="text" maxlength="200" required placeholder="${t('notePh')}" aria-label="${t('msg')}"></textarea><p class="small dim">${entered(cc) ? t('noteEntered', { y: Y() }) : S.me && entered(S.me.cc) ? t('noteFuture', { y: Y() }) : t('noteSealed')}</p><div><button>${t('send')}</button></div></form>`}
      <h2>${t('exchange')}</h2><div data-posts></div>${own || !S.me ? postForm() : ''}</section></div>${ad('world')}`,
    act: { rep, like: b => P.like(b) },
    mount: root => {
      P = posts(root, { cc, sort: 'top' }); P.load();
      const f = $('[data-greet]', root); if (f) f.onsubmit = async e => { e.preventDefault(); const text = f.elements.text.value; if (!(await needMe())) return; if (S.me.cc === cc) return render(); try { await api('greetings', { to: cc, text }); f.reset(); toast(t('sent')); } catch (x) { oops(x); } };
      return every(1000, () => { $('[data-k]', root).textContent = entered(cc) ? t('inYear', { y: Y() }) : span(c.at - now()); });
    },
  };
}

async function table(code, tv) {
  if (!(await needMe())) return VIEWS.lost();
  let r = await api('room?code=' + encodeURIComponent(code)); code = r.code;
  if (!tv && !r.cards) r = await api('room/join', { code });
  const inRoom = !!r.cards, marks = new Set(); let brk, auto = false, sound = tv, recv, quietUntil = 0;
  const ls = k => { try { return localStorage[k]; } catch {} }; auto = ls('auto') === '1';
  const el = s => $(`[data-${s}]`);
  const say = n => { if (!sound || !('speechSynthesis' in window)) return; const u = new SpeechSynthesisUtterance(String(n)); u.lang = voice(); speechSynthesis.cancel(); speechSynthesis.speak(u); };
  const ball = pop => { const n = r.drawn.at(-1); put(el('now'), html`<div class="bigball d${Math.floor((n ?? 0) / 10) % 5} ${pop ? 'pop' : ''}" aria-live="polite"><span>${n ?? '–'}</span></div><div class="stack"><b>${r.status === 'done' ? t('over') : r.status === 'lobby' ? (r.host ? t('players', { n: r.players.length }) : t('waitHost', { n: r.hostName })) : t('left', { n: 90 - r.drawn.length })}</b><div class="recent">${r.drawn.slice(-7, -1).reverse().map(x => html`<span>${x}</span>`)}</div></div>`); };
  const cards = () => { if (!el('cards')) return; if (auto) r.drawn.forEach(n => marks.add(n)); put(el('cards'), html`${(r.cards ?? []).map(c => html`<div class="card ${r.status === 'playing' && c.some(row => row.filter(n => n && !marks.has(n)).length === 1) ? 'hot' : ''}" data-one="${t('oneAway')}">${c.map(row => html`<div>${row.map(n => (n ? html`<button data-act="mark" data-n="${n}" class="${marks.has(n) ? 'm' : ''}" aria-pressed="${marks.has(n)}">${n}</button>` : html`<s></s>`))}</div>`)}</div>`)}`); };
  const board = () => el('board') && put(el('board'), html`${Array.from({ length: 90 }, (_, i) => html`<span class="${r.drawn.includes(i + 1) ? 'on' : ''}">${i + 1}</span>`)}`);
  const rest = () => {
    put(el('prizes'), html`${r.prizes.map((z, i) => html`<li><span>${z ? '🏅' : '○'}</span><span><b>${t('p' + i)}</b>${z ? html` ${z.who.join(', ')}${z.msg ? html`<br>“${z.msg}”` : ''}` : ''}</span></li>`)}`);
    put(el('people'), html`${r.players.map(p => html`<span>${flag(p.cc)} ${p.nick}</span>`)}`);
    put(el('ctl'), html`${r.host ? (r.status === 'playing' ? html`<button class="alt" data-act="ctl" data-do="pause">${t('pause')}</button>` : r.status === 'done' ? html`<button data-act="ctl" data-do="reset">${t('again')}</button>` : html`<button data-act="ctl" data-do="start">${t('start')}</button>`) : ''}${inRoom && !tv && ['playing', 'paused'].includes(r.status) ? html`<button class="sun" data-act="claim">${t('claim')}</button>` : ''}${inRoom && !tv && r.status === 'lobby' ? [1, 2, 3].map(n => html`<button class="alt" data-act="cards" data-n="${n}">${t('cards', { n })}</button>`) : ''}`);
  };
  const all = () => { ball(); cards(); board(); rest(); };
  const sync = async () => { const prev = r.status; r = await api('room?code=' + code); if (r.status === 'lobby' && prev !== 'lobby') marks.clear(); all(); clearTimeout(brk); if (r.status !== 'done') adStop(); else if (prev !== 'done' && !tv) brk = setTimeout(adBreak, 9000); };
  return {
    ch: ['room:' + code, ...(inRoom ? ['chat:T:' + code] : [])], resync: () => sync().catch(oops),
    on: e => {
      recv?.(e); if (e.ch !== 'room:' + code) return;
      if (e.type === 'sync') sync().catch(oops);
      if (e.type === 'draw') { if (e.k !== r.drawn.length + 1) return sync().catch(oops); r.drawn.push(e.n); ball(true); if (auto) cards(); board(); if (now() > quietUntil) say(e.n); }
      if (e.type === 'win') { const m = e.msgs.filter(Boolean).at(-1), p = t('p' + e.won.at(-1)); toast(`🏅 ${t('won', { n: e.who, p })}${m ? ` “${m}”` : ''}`); solo.bell(880, 2); celebrate(e.won.includes(2) ? 9 : 4); quietUntil = now() + 2500; say(`${e.who}! ${p}! ${m ?? ''}`); sync().catch(oops); }
    },
    html: tv ? html`<div class="stack tv"><div class="row between"><div><span class="dim small">${location.host} · ${t('code')}</span><div class="code">${code}</div></div><div class="row" data-ctl></div></div><div class="two"><div class="stack"><div class="now" data-now></div><ul class="list" data-prizes></ul></div><div class="board" data-board></div></div><div class="row dim" data-people></div><div class="row"><button class="alt" data-act="inv">${t('invite')}</button><label class="check"><input type="checkbox" data-snd checked><span>${t('sound')}</span></label></div></div>`
      : html`<div class="two"><section class="stack"><div class="now" data-now></div><div class="row" data-ctl></div><div class="stack" data-cards></div><div class="row"><label class="check"><input type="checkbox" data-auto ${auto ? 'checked' : ''}><span>${t('auto')}</span></label><label class="check"><input type="checkbox" data-snd><span>${t('sound')}</span></label></div></section>
        <section class="stack"><div class="row between"><div><span class="dim small">${t('code')}</span><div class="code">${code}</div></div><div class="row"><button data-act="inv">${t('invite')}</button><a class="btn alt" href="/tv/${code}">${t('tv')}</a></div></div><ul class="list" data-prizes></ul><div class="row dim small" data-people></div>${inRoom ? chatBox('side') : ''}</section></div>${ad('tombala')}`,
    act: {
      inv: () => share(t('shareTable'), '/t/' + code),
      mark: b => { const n = +b.dataset.n; marks.has(n) ? marks.delete(n) : marks.add(n); cards(); },
      ctl: async b => { r = await api('room/control', { code, do: b.dataset.do }); if (b.dataset.do === 'reset') marks.clear(); all(); },
      cards: async b => { r = await api('room/cards', { code, n: +b.dataset.n }); marks.clear(); all(); },
      claim: async () => { const c = await api('room/claim', { code }); if (c.error) toast(t({ false: 'falseC', taken: 'taken' }[c.error] ?? 'locked')); },
    },
    mount: async root => {
      all(); $('[data-snd]', root).onchange = e => { sound = e.target.checked; };
      const a = $('[data-auto]', root); if (a) a.onchange = () => { auto = a.checked; try { localStorage.auto = auto ? '1' : '0'; } catch {} cards(); };
      if (inRoom && !tv) recv = await mountChat($('.chat', root), 'T:' + code);
      return () => { clearTimeout(brk); window.speechSynthesis?.cancel(); };
    },
  };
}

async function qualifier() {
  if (!(await needMe())) return VIEWS.cup();
  return { html: html`<div class="stack"><h1>${t('qualify')}</h1><div class="panel stack" data-q></div></div>`, mount: async root => {
    const el = $('[data-q]', root), s = await api('qualify/start', {}); let q = s.q, i = 0, score = 0, tm, live = true;
    const ask = () => {
      const end = now() + s.ms; let sent = false;
      const show = (p, a) => put(el, html`<p class="dim small">${i + 1}/${s.total} · ${t('score')} ${score}</p>${quiz(q, end, s.ms, p, a)}`); show();
      const answer = async c => {
        if (sent || !live) return; sent = true; clearTimeout(tm); show(c);
        try { const r = await api('qualify/answer', { id: s.id, i, choice: c }); if (!live) return; score = r.score; show(c, r.answer); tm = setTimeout(() => { i = r.i; if (r.done) return fin(r); q = r.q; ask(); }, 900); } catch (x) { oops(x); }
      };
      el.onclick = e => { const b = e.target.closest('[data-o]'); if (b) answer(+b.dataset.o); };
      tm = setTimeout(() => answer(-1), s.ms);
    };
    const fin = r => put(el, html`<div class="stage"><div class="huge">${r.score}</div><h2>${t('rank', { n: r.rank, c: cname(S.me.cc) })}</h2><p>${t(r.rank <= 5 ? 'inTeam' : r.rank <= 10 ? 'inSub' : 'notIn')}</p><div class="row"><a class="btn" href="/cup">${t('toCup')}</a><button class="alt" data-act="re">${t('again')}</button></div></div>`);
    ask(); const off = barTimer(root); return () => { live = false; clearTimeout(tm); off(); };
  }, act: { re: render } };
}

async function match(id) {
  let m = await api('match?id=' + encodeURIComponent(id)), pick = null;
  const playing = () => S.me && m.sides.some(s => s.cc === S.me.cc && s.lineup.some(p => p.nick === S.me.nick));
  const side = s => html`<div><span class="flag">${flag(s.cc)}</span> <b>${cname(s.cc)}</b><div class="score">${s.score}</div><ul>${s.lineup.map(p => html`<li>${p.nick} <span class="dim">${p.pts}${m.phase === 'reveal' && p.last ? ` +${p.last}` : ''}</span></li>`)}</ul>${s.bench.length ? html`<p class="dim small">${t('bench')}: ${s.bench.join(', ')}</p>` : ''}${s.subbed ? html`<p class="small"><span class="tag">⇄</span> ${t('subIn', { a: s.subbed[0], b: s.subbed[1] })}</p>` : ''}</div>`;
  const draw = () => put($('[data-m]'), html`<div class="panel vs">${side(m.sides[0])}<b class="dim">${m.i + 1 > 0 ? `${m.i + 1}/${m.total}` : 'vs'}</b>${side(m.sides[1])}</div>${m.q ? html`<div class="panel stack">${playing() ? '' : html`<span class="tag q">${t('watch')}</span>`}${quiz(m.q, m.phase === 'question' ? m.until : 0, 12000, playing() || m.phase !== 'question' ? pick : -1, m.answer)}</div>` : html`<div class="stage"><h2>${t(m.phase === 'done' ? 'final' : 'intro')}</h2>${m.phase === 'done' ? html`<a class="btn" href="/cup">${t('toCup')}</a>` : ''}</div>`}`);
  return { ch: ['match:' + id], html: html`<div class="stack" data-m></div>${ad('cup')}`, resync: async () => { try { m = await api('match?id=' + id); draw(); } catch (e) { oops(e); } },
    on: e => { if (e.type !== 'state' || e.match.id !== id) return; if (e.match.i !== m.i) pick = null; m = e.match; draw(); },
    mount: root => { draw(); $('[data-m]', root).onclick = async e => { const b = e.target.closest('[data-o]'); if (!b || pick != null) return; pick = +b.dataset.o; draw(); try { await api('match/answer', { id, i: m.i, choice: pick }); } catch (x) { oops(x); } }; return barTimer(root); } };
}

// --- start ---
const w = await api('world'); S.world = w; S.skew = w.now - Date.now(); [S.me, S.here] = [(await api('me')).me, (await api('guess?tz=' + encodeURIComponent(deviceZone))).cc];
render(); try { if (!sessionStorage.seen) { sessionStorage.seen = 1; api('visit', { src: source() }).catch(() => {}); } else source(); } catch {}
every(1000, () => { const d = S.world && localMidnight() - now(), el = $('#left'); if (!el.hidden) el.textContent = d == null ? '' : d > 0 ? span(d) : String(Y()); });
