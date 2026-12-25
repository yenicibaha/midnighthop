// A full-screen video between games: only with consent, at most one per `every` seconds, and never a reason to wait when no ad comes.
import { t } from './i18n.js';
import { html, put, adVideo } from './core.js';
const WAIT = 5000, LONGEST = 75000; let stop = null, last = 0;
const seen = () => { try { return Math.max(last, +localStorage.adAt || 0); } catch { return last; } };
export const adStop = () => stop?.();
export async function adBreak() {
  const c = await adVideo().catch(() => null); if (stop || !c || Date.now() - seen() < c.every * 1000) return;
  return new Promise(ok => {
    const box = document.createElement('div'), back = document.activeElement; box.className = 'adbrk'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', t('adL')); box.tabIndex = -1;
    put(box, html`<b>${t('adL')}</b><iframe src="/ad/video" title="${t('adL')}" allow="autoplay"></iframe><button class="alt" disabled></button>`); document.body.append(box); box.focus();
    const f = box.querySelector('iframe'), b = box.querySelector('button'); let tm = setTimeout(() => stop?.(), WAIT);
    const on = e => {
      if (e.source !== f.contentWindow || e.origin !== location.origin) return; const m = e.data;
      if (m.ad === 'play') { clearTimeout(tm); tm = setTimeout(() => stop?.(), LONGEST); box.classList.add('on'); last = Date.now(); try { localStorage.adAt = last; } catch {} }
      if (m.ad === 'time') { const n = Math.ceil(m.skip - m.t); b.disabled = n > 0; b.textContent = n > 0 ? t(m.skip < m.d ? 'adIn' : 'adEnds', { n: m.skip < m.d ? n : Math.ceil(m.d - m.t) }) : t('adSkip'); }
      if (m.ad === 'end') stop?.();
    };
    b.onclick = () => { f.contentWindow.postMessage('skip', location.origin); setTimeout(() => stop?.(), 300); };
    stop = () => { stop = null; clearTimeout(tm); removeEventListener('message', on); box.remove(); back?.isConnected && back.focus?.(); ok(); }; addEventListener('message', on);
  });
}
