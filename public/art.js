// Small original scenes for the game tiles, all built from the same dots and balls.
import { html } from './core.js';
const O = '#ff6b3d', C = '#59d8ff', P = '#ff8fc0', Y = '#ffd93b', I = '#ecfff8', D = '#04181c', M = '#7ff0d8';
const b = (x, y, r, c, l = 1) => html`<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>${[-1, 1].map(s => html`<ellipse cx="${x + s * r * .34 + l * r * .16}" cy="${y - r * .12}" rx="${r * .25}" ry="${r * .32}" fill="#fff"/><circle cx="${x + s * r * .34 + l * r * .28}" cy="${y - r * .1}" r="${r * .13}" fill="${D}"/>`)}`;
const line = (d, c, w = 3, dash = '') => html`<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" stroke-dasharray="${dash}"/>`;
const dots = (d, c, w = 4, g = 8) => line(d, c, w, `.1 ${g}`), sh = (d, c) => html`<path d="${d}" fill="${c}"/>`, r = (x, y, w, h, c, q = 4) => html`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${q}" fill="${c}"/>`;
const spark = (x, y, R, c, n = 10) => html`${Array.from({ length: n }, (_, i) => { const a = i / n * 6.283; return dots(`M${x + Math.cos(a) * R * .3} ${y + Math.sin(a) * R * .3}L${x + Math.cos(a) * R} ${y + Math.sin(a) * R}`, c, R / 9, R / 4.2); })}`;
const A = {
  chain: () => html`${r(0, 86, 74, 34, '#17605f')}${r(128, 86, 72, 34, '#17605f')}${line('M44 66Q72 60 92 38T140 40', '#c9d6d8', 4, '1 7')}${b(40, 68, 17, O)}${b(92, 36, 17, O)}${b(146, 50, 17, O)}`,
  bridge: () => html`${sh('M60 118L88 40H112L140 118z', '#17605f')}${sh('M60 118L88 40H92L70 118zM140 118L112 40H108L130 118z', I)}${line('M34 74H166', O, 8)}${line('M84 92Q100 108 116 88', '#c9d6d8', 4, '1 7')}${b(82, 86, 15, O)}${b(118, 82, 15, O)}${b(100, 46, 9, C)}`,
  slope: () => html`${sh('M0 40L200 104V120H0z', '#d5f3f1')}${sh('M150 60l12 26h-24zM176 72l12 26h-24z', '#1f7a63')}${dots('M20 26L66 42M34 14L74 28', M, 4, 9)}${b(92, 50, 19, O)}${b(132, 40, 12, C)}`,
  melt: () => html`${[[60, 84], [92, 84], [124, 84], [76, 66], [108, 66], [140, 66]].map(([x, y], i) => sh(`M${x - 15} ${y}l7-8h16l7 8-7 8h-16z`, i === 4 ? '#ff7a55' : i === 2 ? '#ff7a55' : '#c8f6fb'))}${sh('M44 104l7-8h16l7 8-7 8h-16z', '#ff7a55')}${b(78, 46, 16, P)}${b(140, 44, 16, C, -1)}`,
  sled: () => html`${line('M10 98C60 20 120 130 190 30', '#17605f', 40)}${dots('M10 98C60 20 120 130 190 30', M, 3, 12)}${b(72, 64, 14, O)}${b(118, 84, 14, C)}${b(158, 66, 14, P)}`,
  climb: () => html`${r(20, 98, 160, 10, '#17605f')}${r(26, 68, 62, 9, '#2f7f80')}${r(108, 44, 62, 9, '#2f7f80')}${b(60, 52, 15, C)}${b(140, 28, 15, O, -1)}${dots('M86 48Q104 20 120 26', Y, 3, 7)}`,
  snow: () => html`${r(88, 40, 24, 52, '#2f7f80')}${b(42, 72, 20, O)}${b(160, 58, 20, C, -1)}${html`<circle cx="120" cy="28" r="9" fill="#fff"/>`}${dots('M58 56Q86 18 112 26', I, 3, 7)}`,
  gifts: () => html`${b(58, 74, 22, P)}${r(96, 56, 36, 34, O)}${r(110, 56, 8, 34, Y, 0)}${r(92, 48, 44, 11, O)}${line('M114 48C100 30 96 46 114 48C132 30 134 46 114 48', Y, 4)}${r(146, 70, 24, 22, C)}${r(155, 70, 6, 22, I, 0)}`,
  paint: () => html`${[0, 1, 2, 3, 4, 5, 6].map(x => [0, 1, 2, 3].map(y => r(20 + x * 23, 16 + y * 23, 20, 20, x + y < 4 ? O : x + y > 6 ? C : '#17605f')))}${b(88, 50, 15, O)}${b(146, 74, 15, C, -1)}`,
  sumo: () => html`<ellipse cx="100" cy="88" rx="84" ry="22" fill="#bff3f2"/><ellipse cx="100" cy="84" rx="84" ry="22" fill="${I}"/>${b(76, 58, 24, O)}${b(126, 58, 24, C, -1)}${spark(101, 30, 15, Y, 7)}`,
  zone: () => html`<circle cx="100" cy="64" r="46" fill="#17605f"/>${dots('M100 18a46 46 0 1 1-.1 0', Y, 5, 10)}${b(84, 58, 17, O)}${b(114, 76, 17, O)}${b(166, 50, 15, C, -1)}`,
  hockey: () => html`${r(16, 18, 168, 88, '#d9fbf8', 26)}${line('M100 18V106', O, 3)}${r(10, 44, 10, 36, O)}${r(180, 44, 10, 36, C)}${b(66, 66, 18, O)}${b(146, 52, 18, C, -1)}<ellipse cx="104" cy="74" rx="11" ry="8" fill="${D}"/>`,
  fuse: () => html`${b(64, 72, 24, O)}${b(150, 74, 20, C)}${r(86, 34, 14, 30, '#c5202e')}${line('M93 34Q96 20 108 20', I, 3)}${spark(110, 18, 14, Y, 8)}`,
  dodge: () => html`<circle cx="118" cy="84" r="27" fill="#c5202e" opacity=".55"/>${dots('M118 57a27 27 0 1 1-.1 0', O, 3, 7)}${sh('M126 50l-9-9 10-26 11 3 2 11z', I)}${dots('M140 14L156 0', Y, 5, 8)}${b(56, 78, 20, C, -1)}`,
  tug: () => html`${line('M10 74H190', '#c98a3c', 6)}${b(36, 70, 17, O)}${b(70, 70, 17, O)}${b(134, 70, 17, C, -1)}${b(168, 70, 17, C, -1)}${sh('M96 74h8l-1 24-6-5z', '#c5202e')}`,
  sky: () => html`${spark(62, 46, 36, Y, 14)}${spark(140, 38, 28, P, 12)}${spark(108, 76, 18, M, 9)}${sh('M0 120V100h18V90h16v12h22V84h18v20h26l3-22h4l3 22h24V92h20v12h18V96h28v24z', D)}`,
  tombala: () => html`${r(18, 34, 104, 62, '#fffdf6', 7)}${[0, 1, 2, 3, 4].map(x => [0, 1, 2].map(y => r(25 + x * 19, 41 + y * 17, 16, 14, (x + y) % 3 ? '#f1e2c4' : '#c5202e', 3)))}<circle cx="150" cy="58" r="30" fill="${O}"/><circle cx="150" cy="58" r="18" fill="#fffdf6"/><text x="150" y="66" text-anchor="middle" font-size="22" font-weight="800" fill="${D}">27</text>`,
  cup: () => html`${sh('M66 20h68c0 40-10 58-34 58S66 60 66 20z', D)}${line('M66 30H46c0 24 10 30 24 32M134 30h20c0 24-10 30-24 32', D, 7)}${r(93, 76, 14, 18, D, 0)}${r(74, 94, 52, 11, D)}${b(100, 46, 17, Y, 0)}`,
  grapes: () => html`${[[72, 42], [98, 42], [124, 42], [85, 64], [111, 64], [98, 86]].map(([x, y]) => html`<circle cx="${x}" cy="${y}" r="14" fill="#8e6bd8"/><circle cx="${x - 4}" cy="${y - 5}" r="3.500" fill="#d9c9ff"/>`)}${line('M98 28Q98 12 112 8', '#6fb56a', 5)}${sh('M98 22c-18-16-34-4-34-4s12 16 34 4z', '#6fb56a')}`,
  stop: () => html`<circle cx="100" cy="64" r="46" fill="${I}"/>${dots('M100 25a39 39 0 1 1-.1 0', D, 5, 20.4)}${line('M100 64V34M100 64L95 40', O, 5)}<circle cx="100" cy="64" r="5" fill="${D}"/>`,
  merge: () => html`${r(38, 44, 52, 52, O, 9)}${r(59, 44, 10, 52, Y, 0)}${r(110, 44, 52, 52, O, 9)}${r(131, 44, 10, 52, Y, 0)}${dots('M92 70H108', I, 5, 7)}${spark(100, 26, 16, Y, 8)}`,
  wheel: () => html`${[O, Y, M, P, '#c5202e', C].map((c, i) => { const p = k => `${100 + Math.cos(k * 1.0472) * 46} ${66 + Math.sin(k * 1.0472) * 46}`; return sh(`M100 66L${p(i)}A46 46 0 0 1 ${p(i + 1)}z`, c); })}<circle cx="100" cy="66" r="9" fill="${D}"/>${sh('M90 8h20l-10 20z', I)}`,
  knowme: () => html`${sh('M22 24h84a10 10 0 0 1 10 10v32a10 10 0 0 1-10 10H54L36 92V76H22a10 10 0 0 1-10-10V34a10 10 0 0 1 10-10z', I)}${dots('M34 50H96', D, 9, 20)}${b(150, 78, 26, P, -1)}`,
  fortune: () => html`<g transform="rotate(-14 66 70)">${r(44, 34, 44, 66, C, 7)}</g><g transform="rotate(14 134 70)">${r(112, 34, 44, 66, P, 7)}</g>${r(77, 24, 46, 72, I, 7)}${spark(100, 60, 19, O, 9)}`,
};
export const art = k => html`<svg class="art" viewBox="0 0 200 120" aria-hidden="true">${A[k]()}</svg>`;
// Covers are rendered from the real 3D scenes by tools/covers.mjs.
// Browsers keep covers for a day: raise V whenever the pictures are rendered again.
const V = 2;
export const cover = (k, eager) => html`<img class="cov" src="/covers/${k}.webp?v=${V}" width="960" height="600" alt="" ${eager ? '' : 'loading=lazy'}>`;
export const poster = k => html`<img class="cov" src="/covers/p-${k}.webp?v=${V}" width="720" height="1000" alt="">`;
