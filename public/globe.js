// Live dotted Earth. WebGL draws the sphere, land and city lights; a 2D canvas on top draws arcs, bursts and the pin.
import { LAND, LAKES } from './land.js';
import { CITIES } from './cities.js';
const R = Math.PI / 180, STEP = 1.45, HOURS = 36e5;
const vec = (lat, lon) => [Math.cos(lat * R) * Math.sin(lon * R), Math.sin(lat * R), Math.cos(lat * R) * Math.cos(lon * R)];
const box = p => { let a = 1e3, b = -1e3, c = 1e3, d = -1e3; for (let i = 0; i < p.length; i += 2) { a = Math.min(a, p[i]); b = Math.max(b, p[i]); c = Math.min(c, p[i + 1]); d = Math.max(d, p[i + 1]); } return { p, a, b, c, d }; };
const inside = ({ p, a, b, c, d }, x, y) => { if (x < a || x > b || y < c || y > d) return false; let r = false; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) if (p[i + 1] > y !== p[j + 1] > y && x < (p[j] - p[i]) * (y - p[i + 1]) / (p[j + 1] - p[i + 1]) + p[i]) r = !r; return r; };
const CV = CITIES.map(c => vec(c[1], c[2]));
const nearest = v => { let b = -2, k = 0; for (let i = 0; i < CV.length; i++) { const d = CV[i][0] * v[0] + CV[i][1] * v[1] + CV[i][2] * v[2]; if (d > b) { b = d; k = i; } } return [k, b]; };
export const place = cc => CITIES.find(c => c[0] === cc && c[4]) ?? CITIES.find(c => c[0] === cc);

let dots; // [x, y, z, utcOffset, kind, seed] per point; kind 1 is a city
function points() {
  if (dots) return dots;
  const land = LAND.map(box), lakes = LAKES.map(box), out = [];
  for (let lat = -84; lat < 84; lat += STEP) {
    const n = Math.round(360 / STEP * Math.cos(lat * R)), odd = Math.round(lat / STEP) % 2 / 2;
    for (let i = 0; i < n; i++) { const lon = -180 + (i + odd) * 360 / n; if (land.some(b => inside(b, lon, lat)) && !lakes.some(b => inside(b, lon, lat))) { const v = vec(lat, lon); out.push(...v, CITIES[nearest(v)[0]][3], 0, Math.random()); } }
  }
  CITIES.forEach((c, i) => out.push(...CV[i], c[3], 1, Math.random()));
  return (dots = new Float32Array(out));
}

const COMMON = 'precision highp float;uniform vec2 res,mid;uniform float rad,hour,t;uniform mat3 rot;uniform vec3 sun;';
const BALL_V = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';
const BALL_F = COMMON + `void main(){
  vec2 q=(gl_FragCoord.xy-mid)/rad;float r=length(q);
  if(r>1.){float g=exp(-(r-1.)*7.)*.42;float side=.45+.55*max(0.,dot(normalize(vec3(q,0.)),rot*sun));gl_FragColor=vec4(vec3(.25,.78,.74)*g*side,0.);return;}
  float z=sqrt(1.-r*r);vec3 n=vec3(q,z),w=n*rot;float day=smoothstep(-.18,.3,dot(w,sun));
  vec3 c=mix(vec3(.012,.055,.075),vec3(.045,.27,.29),day)*(.62+.38*z);
  float lon=atan(w.x,w.z),d=lon+hour*.2617994;d=atan(sin(d),cos(d));float cl=sqrt(max(0.,1.-w.y*w.y));
  c+=vec3(1.,.42,.2)*(exp(-abs(d)*cl*90.)*.85+exp(-abs(d)*cl*9.)*.2)*smoothstep(0.,.25,cl);
  c+=vec3(.25,.78,.74)*pow(1.-z,3.2)*(.25+.55*day);
  float e=smoothstep(1.,1.-2.5/rad,r);gl_FragColor=vec4(c*e,e);}`;
const DOT_V = COMMON + `attribute vec3 p;attribute vec3 a;uniform float px;varying vec4 col;
void main(){vec3 v=rot*p;vec2 s=(mid+v.xy*rad)/res*2.-1.;gl_Position=vec4(s,0.,1.);
  float day=smoothstep(-.18,.3,dot(p,sun)),age=hour-24.+a.x,inn=smoothstep(0.,.12,age),fresh=inn*exp(-max(0.,age)*1.1),tw=.75+.25*sin(t*2.+a.z*40.);
  vec3 c=mix(vec3(.13,.36,.38),vec3(.62,.93,.85),day);c=mix(c,vec3(1.,.8,.23)*mix(.8,1.,tw),inn);c=mix(c,vec3(1.,.97,.86),fresh);
  float al=mix(.75,1.,max(day,inn)),sz=1.;
  if(a.y>.5){c=mix(vec3(1.,.72,.38)*tw,c,max(day,inn));al=mix(1.,.0,day*(1.-inn));sz=.95+fresh;}
  float f=smoothstep(-.02,.22,v.z);al*=f;col=vec4(c*al,al);
  gl_PointSize=v.z<-.02?0.:rad*px*(.45+.55*v.z)*sz*(1.+fresh*.9+inn*.12);}`;
const DOT_F = 'precision mediump float;varying vec4 col;void main(){float d=length(gl_PointCoord-.5);float m=smoothstep(.5,.3,d);if(m<=0.)discard;gl_FragColor=col*m;}';

export function mountGlobe(el, { clock, year, home, onPick, onHud }) {
  const reduce = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const cv = document.createElement('canvas'), top = document.createElement('canvas'); el.append(cv, top);
  const gl = cv.getContext('webgl', { alpha: true, antialias: true, premultipliedAlpha: true }); if (!gl) { el.remove(); return null; }
  const g = top.getContext('2d'), wall = Date.UTC(year, 0, 1);
  const prog = (v, f) => { const p = gl.createProgram(); for (const [k, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]]) { const o = gl.createShader(k); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(o)); gl.attachShader(p, o); } gl.linkProgram(p); const u = {}; for (const n of ['res', 'mid', 'rad', 'hour', 't', 'rot', 'sun', 'px']) u[n] = gl.getUniformLocation(p, n); return { p, u }; };
  const ball = prog(BALL_V, BALL_F), dot = prog(DOT_V, DOT_F), pts = points();
  const buf = d => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW); return b; };
  const quad = buf(new Float32Array([-1, -1, 3, -1, -1, 3])), pb = buf(pts);
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

  const start = place(home) ?? CITIES[0];
  let yaw = start[2] - 18, pitch = Math.max(-30, Math.min(38, start[1] * .55)), vy = 0, W, H, dpr, rad, cx, cy, raf, seen = true, drag, last = 0, tour, prevT, idleAt = 0, sel = null, dead = false;
  const arcs = [], bursts = [];
  const size = () => { dpr = Math.min(2, devicePixelRatio || 1); W = el.clientWidth; H = el.clientHeight; for (const c of [cv, top]) { c.width = W * dpr; c.height = H * dpr; } const cs = getComputedStyle(el), n = k => parseFloat(cs.getPropertyValue(k)); rad = Math.min(W * n('--gw'), H * n('--gh')); cx = W * n('--gx'); cy = H * n('--gy'); };
  const ro = new ResizeObserver(size); ro.observe(el); size();
  const M = () => { const a = yaw * R, b = pitch * R, ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b); return [[ca, 0, -sa], [-sb * sa, cb, -sb * ca], [cb * sa, sb, cb * ca]]; };
  let m = M();
  const proj = (v, h = 1) => { const q = m.map(r => (r[0] * v[0] + r[1] * v[1] + r[2] * v[2]) * h); return [cx + q[0] * rad, cy - q[1] * rad, q[2]]; };
  const burst = (v, big = 1, hue) => { if (reduce) return; if (bursts.length > 70) bursts.shift(); bursts.push({ v, t0: performance.now(), big, hue: hue ?? ['#ffd93b', '#ff6b3d', '#ffa9cb', '#ecfff8'][bursts.length % 4], n: 9 + Math.round(big * 5), a: Math.random() * 6 }); };
  const slerp = (a, b, t) => { const d = Math.acos(Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2]))) || 1e-6, s = Math.sin(d) || 1e-6; return a.map((x, i) => (x * Math.sin((1 - t) * d) + b[i] * Math.sin(t * d)) / s); };

  function overlay(ts, T) {
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H); g.lineCap = 'round';
    for (let i = arcs.length - 1; i >= 0; i--) {
      const a = arcs[i], k = (ts - a.t0) / 2600; if (k > 1.25) { arcs.splice(i, 1); burst(a.b, .7); continue; } if (k < 0) continue;
      const lo = Math.max(0, k - .3), hi = Math.min(1, k);
      for (let j = 0; j < 22; j++) { const s = lo + (hi - lo) * j / 21, p = proj(slerp(a.a, a.b, s), 1 + Math.sin(s * Math.PI) * a.h); if (p[2] < 0 && Math.hypot(p[0] - cx, p[1] - cy) < rad) continue; g.globalAlpha = j / 21; g.fillStyle = '#ffd93b'; g.beginPath(); g.arc(p[0], p[1], .8 + j / 21 * 2, 0, 7); g.fill(); }
    }
    for (let i = bursts.length - 1; i >= 0; i--) {
      const b = bursts[i], k = (ts - b.t0) / 1100; if (k > 1) { bursts.splice(i, 1); continue; } const p = proj(b.v, 1.01); if (p[2] < .05) continue;
      const e = 1 - (1 - k) ** 3, L = (10 + 16 * b.big) * e; g.globalAlpha = (1 - k) * Math.min(1, p[2] * 3); g.strokeStyle = b.hue; g.lineWidth = 1.7; g.beginPath();
      for (let j = 0; j < b.n; j++) { const a = b.a + j * 6.2832 / b.n; g.moveTo(p[0] + Math.cos(a) * L * .55, p[1] + Math.sin(a) * L * .55 + k * k * 6); g.lineTo(p[0] + Math.cos(a) * L, p[1] + Math.sin(a) * L + k * k * 9); } g.stroke();
    }
    g.globalAlpha = 1;
    for (const [cc, c, big] of [[home, '#ff6b3d', 1], [sel, '#ecfff8', 0]]) { const z = cc && place(cc); if (!z) continue; const p = proj(vec(z[1], z[2])); if (p[2] < .05) continue; const w = reduce ? .5 : ts / 1600 % 1; g.strokeStyle = g.fillStyle = c; g.beginPath(); g.arc(p[0], p[1], big ? 4.5 : 3.5, 0, 7); g.fill(); g.globalAlpha = 1 - w; g.lineWidth = 2; g.beginPath(); g.arc(p[0], p[1], 5 + w * 16, 0, 7); g.stroke(); g.globalAlpha = 1; }
  }
  function frame(ts) {
    raf = 0; if (dead) return; const dt = Math.min(.05, (ts - last) / 1000 || 0); last = ts; let T = clock();
    if (tour) {
      const k = (ts - tour.t0) / tour.ms, h = 9.4 + 27 * k; T = wall - 24 * HOURS + h * HOURS;
      const want = -15 * h + 6; yaw += (((want - yaw) % 360 + 540) % 360 - 180) * Math.min(1, dt * 3); pitch += (14 - pitch) * dt;
      if (k >= 1) { tour = null; prevT = null; back = ts; onHud?.(null); }
    } else if (back) { const k = Math.min(1, dt * 2.4); yaw += (((start[2] - 18 - yaw) % 360 + 540) % 360 - 180) * k; pitch += (Math.max(-30, Math.min(38, start[1] * .55)) - pitch) * k; if (ts - back > 2600) back = 0; } else if (!drag) { yaw += vy * dt; vy *= Math.exp(-dt * 2.5); if (!reduce && ts - idleAt > 2500) yaw += dt * 1.6; }
    if (prevT != null && T > prevT) for (let i = 0; i < CITIES.length; i++) { const at = wall - CITIES[i][3] * HOURS; if (prevT < at && at <= T && (CITIES[i][4] || Math.random() < .5)) burst(CV[i], tour ? 1 : 1.5); }
    prevT = T; if (tour && onHud) onHud(T);
    m = M(); const hour = (T - wall) / HOURS + 24, lonS = 180 - 15 * hour, sun = vec(-23, lonS), rot = new Float32Array([m[0][0], m[1][0], m[2][0], m[0][1], m[1][1], m[2][1], m[0][2], m[1][2], m[2][2]]);
    gl.viewport(0, 0, cv.width, cv.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    const use = q => { gl.useProgram(q.p); gl.uniform2f(q.u.res, cv.width, cv.height); gl.uniform2f(q.u.mid, cx * dpr, (H - cy) * dpr); gl.uniform1f(q.u.rad, rad * dpr); gl.uniform1f(q.u.hour, Math.max(-1e4, hour)); gl.uniform1f(q.u.t, reduce ? 0 : ts / 1000 % 1000); gl.uniformMatrix3fv(q.u.rot, false, rot); gl.uniform3fv(q.u.sun, sun); };
    use(ball); gl.bindBuffer(gl.ARRAY_BUFFER, quad); let l = gl.getAttribLocation(ball.p, 'p'); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 2, gl.FLOAT, false, 0, 0); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.disableVertexAttribArray(l);
    use(dot); gl.uniform1f(dot.u.px, .0205); gl.bindBuffer(gl.ARRAY_BUFFER, pb); l = gl.getAttribLocation(dot.p, 'p'); const a = gl.getAttribLocation(dot.p, 'a'); gl.enableVertexAttribArray(l); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(l, 3, gl.FLOAT, false, 24, 0); gl.vertexAttribPointer(a, 3, gl.FLOAT, false, 24, 12); gl.drawArrays(gl.POINTS, 0, pts.length / 6); gl.disableVertexAttribArray(l); gl.disableVertexAttribArray(a);
    overlay(ts, T); wake();
  }
  let back = 0;
  const wake = () => { if (!raf && seen && !dead) raf = requestAnimationFrame(frame); };
  const io = new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen) { last = performance.now(); wake(); } }); io.observe(el); wake();

  top.style.touchAction = 'pan-y';
  top.onpointerdown = e => { drag = { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t: performance.now() }; back = 0; vy = 0; top.setPointerCapture(e.pointerId); };
  top.onpointermove = e => { if (!drag || tour) return; const k = 57 / rad, dx = (e.clientX - drag.x) * k; yaw -= dx; pitch = Math.max(-70, Math.min(70, pitch + (e.clientY - drag.y) * k)); const n = performance.now(); vy = -dx / Math.max(.008, (n - drag.t) / 1000); drag.x = e.clientX; drag.y = e.clientY; drag.t = n; };
  top.onpointercancel = () => { drag = null; };
  top.onpointerup = e => {
    if (!drag) return; const moved = Math.hypot(e.clientX - drag.x0, e.clientY - drag.y0); drag = null; idleAt = performance.now(); vy = Math.max(-160, Math.min(160, vy)); if (moved > 6) return;
    vy = 0; const b = top.getBoundingClientRect(), x = (e.clientX - b.left - cx) / rad, y = (cy - e.clientY + b.top) / rad, r = x * x + y * y; if (r > 1) return;
    const n = [x, y, Math.sqrt(1 - r)], w = [0, 1, 2].map(i => m[0][i] * n[0] + m[1][i] * n[1] + m[2][i] * n[2]), [k, d] = nearest(w); if (d < Math.cos(14 * R)) return;
    sel = CITIES[k][0]; idleAt = performance.now() + 6000; burst(CV[k], .8); onPick?.(sel);
  };
  return {
    arc(a, b) { const p = place(a), q = place(b); if (!p || !q || arcs.length > 40) return; const v = vec(p[1], p[2]), w = vec(q[1], q[2]), d = Math.acos(Math.max(-1, Math.min(1, v[0] * w[0] + v[1] * w[1] + v[2] * w[2]))); arcs.push({ a: v, b: w, h: .08 + d * .16, t0: performance.now() }); },
    burst(cc) { const p = place(cc); if (p) burst(vec(p[1] + Math.random() * 3 - 1.5, p[2] + Math.random() * 3 - 1.5), 1.1); },
    tour(ms = 24000) { sel = null; tour = { t0: performance.now(), ms }; prevT = null; back = 0; }, get touring() { return !!tour; }, stopTour() { if (tour) tour.t0 = -1e9; },
    off() { dead = true; cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); gl.getExtension('WEBGL_lose_context')?.loseContext(); },
  };
}
