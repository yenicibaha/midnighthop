// Live 3D bot-match preview on hover over Arena game cards (one WebGL context at a time).
import { t } from './i18n.js';
import { FLAT } from './preview2d.js';

const canHover = () => matchMedia('(hover:hover)').matches;
const TEAMS = ['TR', 'JP', 'BR'];
let mods = null;
const load = () => (mods ??= Promise.all([import('./scene.js'), import('./shared/games.js')]));

export function mountPreviews(root) {
  if (!canHover() || !root) return () => {};
  let active = null, timer = 0, seq = 0;

  const stop = () => {
    clearTimeout(timer); timer = 0; seq++;
    if (!active) return;
    cancelAnimationFrame(active.raf);
    try { active.st?.off(); } catch {}
    active.cv?.remove();
    active.badge?.remove();
    active.el?.classList.remove('previewing');
    active = null;
  };

  const start = async (el, game) => {
    const id = ++seq;
    if (FLAT[game]) {
      const host = el.querySelector('.pic') ?? el, cv = document.createElement('canvas'), badge = document.createElement('span');
      cv.className = 'prev'; badge.className = 'pbadge'; badge.textContent = t('prevLive'); host.append(cv, badge); el.classList.add('previewing');
      active = { el, cv, badge, raf: 0, st: { off: FLAT[game](cv) } }; requestAnimationFrame(() => cv.classList.add('on')); return;
    }
    let Stage, Match, GAMES;
    try {
      const [sc, gm] = await load();
      Stage = sc.Stage; Match = gm.Match; GAMES = gm.GAMES;
    } catch (e) { console.warn('preview load:', e); return; }
    if (id !== seq || !el.isConnected || !GAMES?.[game]) return;

    const host = el.querySelector('.pic') ?? el;
    if (!host.clientWidth || !host.clientHeight) return;

    const cv = document.createElement('canvas');
    cv.className = 'prev';
    const badge = document.createElement('span');
    badge.className = 'pbadge';
    badge.textContent = t('prevLive');
    host.append(cv, badge);
    el.classList.add('previewing');

    const makeMatch = () => {
      const n = ['tug', 'hockey'].includes(game) ? 2 : 3;
      const teams = TEAMS.slice(0, n).map((cc, k) => ({
        cc,
        players: [0, 1].map(i => ({ id: `p:${k}:${i}`, nick: '', cc, bot: true })),
      }));
      const m = new Match(game, teams, Math.floor(Math.random() * 9) + 1);
      const w = m.world();
      for (let i = 0; i < 110; i++) m.step();
      return { m, w };
    };

    const makeStage = cur => {
      const st = new Stage(cv, cur.w, true);
      st.pr = 1;
      st.r.shadowMap.enabled = false;
      st.s.traverse(o => { if (o.material) [o.material].flat().forEach(m => { if (m) m.needsUpdate = true; }); });
      return st;
    };

    let cur = makeMatch(), st;
    try { st = makeStage(cur); } catch (e) {
      console.warn('preview stage:', e);
      cv.remove(); badge.remove(); el.classList.remove('previewing');
      return;
    }

    const state = { el, cv, badge, st, raf: 0 };
    active = state;
    let last = performance.now(), acc = 0, shown = false;

    const tick = ts => {
      if (active !== state) return;
      state.raf = requestAnimationFrame(tick);
      if (!cv.clientWidth || !cv.clientHeight) return;
      const dt = Math.min(.05, (ts - last) / 1000); last = ts;
      acc += dt;
      let steps = 0;
      while (acc >= 1 / 60 && steps < 3) { cur.m.step(); acc -= 1 / 60; steps++; }
      if (cur.m.over) {
        try { state.st.off(); } catch {}
        cur = makeMatch();
        try { state.st = makeStage(cur); } catch { return stop(); }
      }
      const s = cur.m.snap();
      if (s.d && cur.w.st) s.d.forEach(k => { cur.w.st[k] = s.c + .7; });
      if (cur.m.grid) state.st.grid = cur.m.grid;
      const f = { c: s.c, o: s.o, x: s.x, p: s.p.map(q => [q[0], q[1], q[2] / 100, q[3], q[4], 0, 0, q[5] ?? 0]) };
      try { state.st.render(f, ts, dt, 0); } catch (e) { console.warn('preview render:', e); return stop(); }
      if (!shown) { shown = true; cv.classList.add('on'); }
    };
    state.raf = requestAnimationFrame(tick);
  };

  const els = [...root.querySelectorAll('[data-prev]')];
  const offs = els.map(el => {
    const enter = () => {
      if (active?.el === el) return;
      stop();
      timer = setTimeout(() => start(el, el.dataset.prev), 100);
    };
    const leave = () => { if (active?.el === el || timer) stop(); };
    el.addEventListener('mouseenter', enter);
    el.addEventListener('mouseleave', leave);
    return () => { el.removeEventListener('mouseenter', enter); el.removeEventListener('mouseleave', leave); };
  });
  root.addEventListener('click', stop);
  return () => {
    stop();
    offs.forEach(f => f());
    root.removeEventListener('click', stop);
  };
}
