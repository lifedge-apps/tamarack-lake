// Recorded movement: how a real person strolls, runs, chops and waits. A pose is one turn for each of 22 joints and the place of the pelvis; here poses are read between two frames and mixed.
import { TAU, cl, mix, ss, kd } from '../wild/rmath.js';

const typed = (s, T) => { const t = atob(s), a = new Uint8Array(t.length); for (let i = 0; i < t.length; i++) a[i] = t.charCodeAt(i); return new T(a.buffer); };
export const NJ = 22, JP = 0, JS = 1, JN = 4, JH = 5, JA = [6, 10], JL = [14, 18]; // where the pelvis, the back, the neck, the head, the arms and the legs begin
// a smooth curve through rows of [time, values…]
export function spline(K, x, o) { let i = 0; const n = K.length; while (i < n - 2 && x > K[i + 1][0]) i++; const a = K[i], b = K[i + 1], h = b[0] - a[0], t = cl((x - a[0]) / h, 0, 1), p = K[i - 1], q = K[i + 2], t2 = t * t, t3 = t2 * t, c0 = 2 * t3 - 3 * t2 + 1, c1 = t3 - 2 * t2 + t, c2 = 3 * t2 - 2 * t3, c3 = t3 - t2; for (let k = 1; k < a.length; k++) { const m0 = p ? (b[k] - p[k]) / (b[0] - p[0]) * h : b[k] - a[k], m1 = q ? (q[k] - a[k]) / (q[0] - a[0]) * h : b[k] - a[k]; o[k - 1] = c0 * a[k] + c1 * m0 + c2 * b[k] + c3 * m1; } return o; }
export const pose = () => ({ q: new Float64Array(NJ * 4).fill(0).map((_, i) => (i % 4 === 3 ? 1 : 0)), p: new Float64Array(3), h: new Float64Array(6) });
export class Moves {
  constructor(j) { this.J = j.J; this.c = j.clips; for (const k in this.c) { const c = this.c[k]; c.name = k; c.dur = c.fps ? (c.n - 1) / c.fps : 1; } }
  get(name) { const c = this.c[name]; if (typeof c.q === 'string') { c.q = typed(c.q, Int16Array); c.p = typed(c.p, Int16Array); if (c.hands) c.hands = typed(c.hands, Int16Array); } return c; }
  // frame x (with a fraction) of a clip into o; w is its share against what o already holds
  read(o, name, x, w = 1, loop = false) {
    if (w <= 0) return; const c = this.get(name), n = c.n; let a, b, f; if (loop) { x = ((x % n) + n) % n; a = Math.floor(x); f = x - a; b = (a + 1) % n; } else { x = cl(x, 0, n - 1); a = Math.min(n - 2, Math.floor(x)); f = x - a; b = a + 1; } const q = c.q, O = o.q; a *= NJ * 4; b *= NJ * 4; const g = 1 - f, k = 1 / 32767;
    for (let i = 0; i < NJ * 4; i += 4) { let x0 = q[a + i] * k, y0 = q[a + i + 1] * k, z0 = q[a + i + 2] * k, w0 = q[a + i + 3] * k, x1 = q[b + i] * k, y1 = q[b + i + 1] * k, z1 = q[b + i + 2] * k, w1 = q[b + i + 3] * k; const s = x0 * x1 + y0 * y1 + z0 * z1 + w0 * w1 < 0 ? -f : f; x0 = x0 * g + x1 * s; y0 = y0 * g + y1 * s; z0 = z0 * g + z1 * s; w0 = w0 * g + w1 * s; if (w < 1) { const t = O[i] * x0 + O[i + 1] * y0 + O[i + 2] * z0 + O[i + 3] * w0 < 0 ? -w : w, r = 1 - w; x0 = O[i] * r + x0 * t; y0 = O[i + 1] * r + y0 * t; z0 = O[i + 2] * r + z0 * t; w0 = O[i + 3] * r + w0 * t; } const l = 1 / Math.sqrt(x0 * x0 + y0 * y0 + z0 * z0 + w0 * w0); O[i] = x0 * l; O[i + 1] = y0 * l; O[i + 2] = z0 * l; O[i + 3] = w0 * l; }
    const p = c.p, i0 = a / NJ / 4 * 3, i1 = b / NJ / 4 * 3; for (let i = 0; i < 3; i++) { const v = (p[i0 + i] * g + p[i1 + i] * f) * 1e-4; o.p[i] = w < 1 ? mix(o.p[i], v, w) : v; } if (c.hands) for (let i = 0; i < 6; i++) { const v = (c.hands[i0 * 2 + i] * g + c.hands[i1 * 2 + i] * f) * 1e-4; o.h[i] = w < 1 ? mix(o.h[i], v, w) : v; }
  }
}
// ---- strides: which two gaits belong to a speed, and how long a step is
const WALK = [['stroll', 0.69, 1.09], ['walk', 1.40, 1.50], ['brisk', 1.75, 1.72]], RUN = [['jog', 2.41, 1.85], ['run', 3.07, 2.36], ['sprint', 5.6, 3.42]];
const pick = (T, v, out) => { let i = 0; while (i < T.length - 2 && v > T[i + 1][1]) i++; const a = T[i], b = T[i + 1], f = cl((v - a[1]) / (b[1] - a[1]), 0, 1); out.a = a[0]; out.b = b[0]; out.f = f; out.L = mix(a[2], b[2], f); return out; };
export const RUNS = 2.05; // from here on both feet leave the ground
// length of one step (heel to heel of the other foot) at a speed: the game's footsteps, the sway of the view and his legs all follow it
export function step(v) { const o = {}; const w = v < RUNS ? pick(WALK, v, o).L * (v < 0.69 ? Math.sqrt(Math.max(v, 0.1) / 0.69) : v > 1.75 ? 1 + (v - 1.75) * 0.42 : 1) : pick(RUN, v, o).L * (v < 2.41 ? 0.93 + (v - RUNS) * 0.19 : v > 5.6 ? 1 + (v - 5.6) * 0.1 : 1); return Math.max(0.25, w / 2); }
export class Stride { // how he covers ground right now: walking and running are two families, and he changes from one to the other in a step
  constructor(m) { this.m = m; this.fam = 0; this.W = {}; this.R = {}; this.L = 1.5; this.duty = [0.5, 0.5]; this.tmp = pose(); }
  read(o, u, v, dt, first, limp = 0) {
    const t = v > RUNS + (this.fam > 0.5 ? -0.14 : 0.10) ? 1 : 0; this.fam = first ? t : cl(this.fam + cl(t - this.fam, -dt * 3.6, dt * 3.6), 0, 1); const r = ss(0, 1, this.fam), n = this.m.c.run.n, x = u * n, M = this.m, W = pick(WALK, v, this.W), R = pick(RUN, v, this.R); const put = (P, G) => { M.read(P, G.a, x, 1, true); M.read(P, G.b, x, G.f, true); const a = M.c[G.a].duty, b = M.c[G.b].duty; return [mix(a[0], b[0], G.f), mix(a[1], b[1], G.f)]; };
    let d; if (r < 1) d = put(o, W); if (r > 0) { if (r >= 1) d = put(o, R); else { const e = put(this.tmp, R), O = o.q, T = this.tmp.q; for (let i = 0; i < NJ * 4; i += 4) { const s = O[i] * T[i] + O[i + 1] * T[i + 1] + O[i + 2] * T[i + 2] + O[i + 3] * T[i + 3] < 0 ? -r : r; let l = 0; for (let k = 0; k < 4; k++) { O[i + k] = O[i + k] * (1 - r) + T[i + k] * s; l += O[i + k] ** 2; } l = 1 / Math.sqrt(l); for (let k = 0; k < 4; k++) O[i + k] *= l; } for (let k = 0; k < 3; k++) o.p[k] = mix(o.p[k], this.tmp.p[k], r); d = [mix(d[0], e[0], r), mix(d[1], e[1], r)]; } }
    this.L = mix(W.L, R.L, r); if (limp > 0.02) { M.read(o, 'limp', x, limp * 0.6, true); this.L = mix(this.L, 2.3, limp * 0.6); } this.duty = d;
  }
}
// ---- standing about: a breath that never quite repeats, and now and then something people do while they wait
const LITTLE = ['look1', 'look2', 'shake', 'leg', 'neck', 'beard', 'look1', 'stretch'], TIRED = ['brow', 'neck', 'shake', 'brow'], COLD = ['shake', 'look1'];
export class Idle {
  constructor(m, rnd) { this.m = m; this.rnd = rnd; this.t = 0; this.next = 5; this.cur = null; this.ct = 0; this.b = rnd() * 9; }
  play(name) { if (this.cur === name) return; this.cur = name; this.ct = 0; this.next = 3; }
  read(o, dt, { busy = 0, tired = 0, cold = 0, moving = 0 } = {}) {
    const M = this.m; this.b += dt * (1 + 0.9 * tired); M.read(o, 'stand', this.b * 12 * 0.8, 1, true); M.read(o, 'breathe', this.b * 15, 0.35 + 0.4 * tired, true); if (busy || moving > 0.3) { this.cur = null; this.next = Math.max(this.next, 3.5); return; }
    this.next -= dt; if (!this.cur && this.next < 0) { const T = tired > 0.55 ? TIRED : cold > 0.5 ? COLD : LITTLE; this.cur = T[Math.floor(this.rnd() * T.length)]; this.ct = 0; }
    if (this.cur) { const c = M.get(this.cur), d = c.dur; this.ct += dt; const w = ss(0, 0.5, this.ct) * (1 - ss(d - 0.6, d, this.ct)); M.read(o, this.cur, this.ct * c.fps, w); if (this.ct >= d) { this.cur = null; this.next = 6 + 9 * this.rnd(); } }
  }
}
