import { t, LOC, has } from './i18n.js';
export const $ = (s, el = document) => el.querySelector(s);
class Raw { constructor(s) { this.s = s; } toString() { return this.s; } }
const esc = v => (v instanceof Raw ? v.s : Array.isArray(v) ? v.map(esc).join('') : v == null || v === false ? '' : String(v).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`));
// Every interpolation is escaped unless it is itself an html`` result.
export const html = (s, ...v) => new Raw(s.reduce((a, x, i) => a + esc(v[i - 1]) + x));
export const put = (el, h) => { if (el) el.innerHTML = String(h); };

export const S = { me: null, world: null, skew: 0, ready: false };
export const now = () => Date.now() + S.skew;
const names = {};
export const cname = cc => (names[LOC()] ??= new Intl.DisplayNames([LOC()], { type: 'region' })).of(cc);
export const flag = cc => String.fromCodePoint(...[...cc].map(c => 127397 + c.charCodeAt(0)));
export const at = cc => S.world.countries.find(c => c.cc === cc)?.at;
export const entered = cc => now() >= at(cc);

let tt; export const toast = m => { const e = $('#toast'); e.textContent = m; e.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => e.classList.remove('on'), 3800); };
export async function api(route, body) {
  const r = await fetch('/api/' + route, body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {});
  const j = await r.json(); if (!r.ok) throw Object.assign(new Error(j.error), { code: j.error }); return j;
}
export const oops = e => { if (!e.code) console.error(e); toast(t(has('e_' + e.code) ? 'e_' + e.code : 'e_x')); };

const dlg = () => $('#dlg');
export function dialog(h, onSubmit) {
  const d = dlg(); put(d, h); if (!d.open) d.showModal();
  return new Promise(ok => {
    d.onclose = () => ok(null);
    $('[data-x]', d)?.addEventListener('click', () => d.close());
    $('form', d).onsubmit = async e => { e.preventDefault(); try { const r = await onSubmit(Object.fromEntries(new FormData(e.target)), e.submitter); d.onclose = null; d.close(); ok(r ?? true); } catch (x) { oops(x); } };
  });
}
export async function profile() {
  let cc = S.me?.cc;
  if (!cc) { cc = S.here ?? navigator.language.split('-')[1]?.toUpperCase(); }
  const all = S.world.countries.map(c => [c.cc, cname(c.cc)]).sort((a, b) => a[1].localeCompare(b[1], LOC()));
  return dialog(html`<form class="stack"><h2>${t('joinT')}</h2><p class="dim small">${t('joinP')}</p>
    <label>${t('nick')}<input name="nick" required minlength="2" maxlength="18" value="${S.me?.nick ?? ''}" autocomplete="nickname"></label>
    <label>${t('country')}<select name="cc" required>${all.map(([c, n]) => html`<option value="${c}" ${c === cc ? 'selected' : ''}>${flag(c)} ${n}</option>`)}</select></label>
    <label class="check"><input type="checkbox" name="age" required ${S.me ? 'checked' : ''}><span>${t('age')}</span></label>
    <div class="row"><button>${t('save')}</button><button type="button" class="ghost" data-x>${t('cancel')}</button></div></form>`,
  async f => { S.me = (await api('join', { nick: f.nick, cc: f.cc, age: f.age === 'on', src: source() })).me; dispatchEvent(new Event('me')); return S.me; });
}
export const needMe = async () => S.me ?? profile();

// Campaign word from ?k=, kept for this tab only and sent as a daily count.
export const source = () => { try { const k = new URLSearchParams(location.search).get('k'); if (k) sessionStorage.k = k; return sessionStorage.k; } catch {} };
export async function share(text, path) {
  const url = location.origin + path + '?k=share';
  if (navigator.share && matchMedia('(pointer:coarse)').matches) { try { await navigator.share({ text, url }); } catch {} return; }
  await dialog(html`<form class="stack"><h2>${t('share')}</h2><p>${text}</p><input readonly value="${url}" aria-label="link"><div class="row"><a class="btn sun" target="_blank" rel="noopener" href="https://wa.me/?text=${encodeURIComponent(text + ' ' + url)}">WhatsApp</a><button>${t('copied').split(' ')[0]} ⧉</button><button type="button" class="ghost" data-x>${t('cancel')}</button></div></form>`,
    async () => { await navigator.clipboard.writeText(text + ' ' + url); toast(t('copied')); });
}
export const span = ms => { const s = Math.max(0, Math.floor(ms / 1000)), p = n => String(n).padStart(2, '0'); const d = Math.floor(s / 86400); return (d ? new Intl.NumberFormat(LOC(), { style: 'unit', unit: 'day', unitDisplay: 'narrow' }).format(d) + ' ' : '') + `${p(Math.floor(s / 3600) % 24)}:${p(Math.floor(s / 60) % 60)}:${p(s % 60)}`; };

// Ads: network code loads only after consent; sponsors and the house promo need none.
let adCfg, video;
const adLoad = async () => { if (!adCfg) { const r = await api('ads'); video = r.video; adCfg = r.slots; } };
export const adVideo = async () => { await adLoad(); return consent() === 'yes' ? video : null; };
const consent = () => { try { return localStorage.ads; } catch {} };
export const ad = slot => html`<aside class="ad" data-slot="${slot}"></aside>`;
export async function fillAds(ask = false) {
  await adLoad();
  if ((video || Object.values(adCfg).some(s => s.network)) && (ask || !consent())) {
    if (ask || !dlg().open) await dialog(html`<form class="stack"><p>${t('adQ')}</p><div class="row"><button value="yes">${t('allow')}</button><button class="alt" value="no">${t('deny')}</button></div></form>`, (_, b) => { try { localStorage.ads = b?.value ?? 'no'; } catch {} });
  }
  for (const el of document.querySelectorAll('.ad')) {
    const s = adCfg[el.dataset.slot];
    if (s?.network && consent() === 'yes') put(el, html`${t('adL')}<iframe src="/ad/${el.dataset.slot}" width="${s.w}" height="${s.h}" loading="lazy" title="${t('adL')}" sandbox="allow-scripts allow-popups allow-popups-to-escape-sandbox"></iframe>`);
    else if (s?.sponsor && /^https:\/\//.test(s.url)) put(el, html`${t('adL')}<a href="${s.url}" target="_blank" rel="sponsored noopener">${s.sponsor}: ${s.text}</a>`);
    else put(el, html`<a href="#" data-act="inviteSite">${t('house')}</a>`);
  }
}

// Flags with live counts along the top of the shared sky and canvas. Your own country is always listed.
export const strip = (counts, empty, show) => {
  const all = [...counts].filter(x => x[1] > 0).sort((a, b) => b[1] - a[1]), rows = all.slice(0, 8).map((r, i) => [i, ...r]), m = all.findIndex(r => r[0] === S.me?.cc), num = show ?? new Intl.NumberFormat(LOC()).format; if (m > 7) rows.push([m, ...all[m]]);
  return rows.length ? html`${rows.map(([i, cc, n]) => html`<li class="${i ? '' : 'first'} ${cc === S.me?.cc ? 'mine' : ''}" title="${cname(cc)}" aria-label="${i + 1}. ${cname(cc)}: ${num(n)}"><i>${i ? i + 1 : '👑'}</i><span class="flag">${flag(cc)}</span><b class="num">${num(n)}</b></li>`)}` : html`<li>${empty}</li>`;
};

// Reusable chat panel.
export const blockedSet = () => { try { return new Set(JSON.parse(localStorage.blocked ?? '[]')); } catch { return new Set(); } };
export const chatLine = m => (blockedSet().has(m.uid) ? '' : html`<li data-id="${m.id ?? ''}" class="${m.uid === S.me?.id ? 'me' : ''}">${flag(m.cc)} <b>${m.nick}</b> ${m.q == null ? m.text : t('q' + m.q)} ${m.uid !== S.me?.id && html`${m.id && html`<button class="mini" data-rep="${m.id}" title="${t('report')}" aria-label="${t('report')}">⚑</button>`}<button class="mini" data-blk="${m.uid}" title="${t('block')}" aria-label="${t('block')}">⊘</button>`}</li>`);
export async function chatTools(e, onBlock) {
  const b = e.target.closest('button'); if (!b) return;
  try {
    if (b.dataset.rep) { if (!(await needMe())) return; await api('report', { kind: 'chat', id: +b.dataset.rep }); b.closest('li').remove(); toast(t('reported')); }
    else if (b.dataset.blk) { const s = blockedSet(); s.add(b.dataset.blk); try { localStorage.blocked = JSON.stringify([...s]); } catch {} toast(t('blocked')); onBlock(); }
  } catch (x) { oops(x); }
}
export const chatBox = (side = '') => html`<section class="chat ${side}"><ol aria-live="polite"></ol><form><input name="text" maxlength="240" autocomplete="off" placeholder="${t('say')}" aria-label="${t('say')}" required><button>${t('send')}</button></form></section>`;
export async function mountChat(el, room) {
  const ol = $('ol', el), form = $('form', el);
  const { messages } = await api('chat?room=' + room);
  put(ol, messages.length ? html`${messages.map(chatLine)}` : html`<li class="empty">${t('quiet')}</li>`); ol.scrollTop = ol.scrollHeight;
  form.onsubmit = async e => { e.preventDefault(); const i = form.elements.text, text = i.value; if (!text.trim() || !(await needMe())) return; try { await api('chat', { room, text }); i.value = ''; i.focus(); } catch (x) { oops(x); } };
  ol.onclick = e => chatTools(e, () => mountChat(el, room));
  return ev => {
    if (ev.ch !== 'chat:' + room) return;
    if (ev.type === 'hide') return $(`[data-id="${ev.id}"]`, ol)?.remove();
    const stick = ol.scrollHeight - ol.scrollTop - ol.clientHeight < 80; $('.empty', ol)?.remove();
    ol.insertAdjacentHTML('beforeend', String(chatLine(ev.m))); while (ol.children.length > 150) ol.firstChild.remove();
    if (stick) ol.scrollTop = ol.scrollHeight;
  };
}
