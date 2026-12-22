// 5x7 dot digits shared by the countdown and the firework lettering.
const F = ['01110100011001110101110011000101110', '00100011000010000100001000010001110', '01110100010000100010001000100011111', '11111000100010000010000011000101110', '00010001100101010010111110001000010', '11111100001111000001000011000101110', '00110010001000011110100011000101110', '11111000010001000100010000100001000', '01110100011000101110100011000101110', '01110100011000101111000010001001100'];
export const lit = (d, i) => F[d][i] === '1';
export const layout = s => { const out = [], W = s.length * 6 - 1; [...s].forEach((d, k) => { for (let i = 0; i < 35; i++) if (lit(d, i)) out.push([(k * 6 + i % 5 - (W - 1) / 2) / 7, (Math.floor(i / 5) - 3) / 7]); }); return out; };
export function dotClock(el, labels) {
  const NS = 'http://www.w3.org/2000/svg', groups = labels.map(l => {
    const d = document.createElement('div'), s = document.createElementNS(NS, 'svg'), b = document.createElement('span'), cs = []; s.setAttribute('viewBox', '0 0 11 7'); s.setAttribute('aria-hidden', 'true'); b.textContent = l;
    for (let k = 0; k < 2; k++) for (let i = 0; i < 35; i++) { const c = document.createElementNS(NS, 'circle'); c.setAttribute('cx', k * 6 + i % 5 + .5); c.setAttribute('cy', Math.floor(i / 5) + .5); c.setAttribute('r', .44); c.style.transitionDelay = (i % 5 + Math.floor(i / 5)) * 14 + 'ms'; s.append(c); cs.push(c); }
    d.append(s, b); el.append(d); return { d, cs, v: null };
  });
  return vals => vals.forEach((v, k) => { const g = groups[k]; if (g.v === v) return; g.v = v; g.d.hidden = v == null; if (v == null) return; const s = String(v).padStart(2, '0').slice(-2); g.cs.forEach((c, i) => c.classList.toggle('on', lit(s[Math.floor(i / 35)], i % 35))); });
}
