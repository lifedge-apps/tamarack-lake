// Animator for the crocodile and the goanna: sprawling legs on planted feet, a spine that swings from side to side with the diagonal steps, a tail that lies on the ground, and swimming with the tail.
// All angles of the spine are absolute (root space), so the body can be tipped, rolled over or stood on end and the tail, chin and feet still find the ground.
import { PI, TAU, cl, mix, ss, kd, frac, bump, wrapA, wob, rng, qX, qYXZ, qmul, qcmul, qnlerp, vrot } from './rmath.js';
import { Limb, go, ease, motion, gaze, gnd, put, newFoot, liftOff, carry, land, footQ } from './kit.js';

export const REPTILE_ACTIONS = {
  croc: ['idle', 'lie', 'sleep', 'alert', 'eat', 'swim', 'lunge', 'roll', 'call', 'hurt', 'dead'],
  goanna: ['idle', 'sniff', 'eat', 'drink', 'alert', 'rear', 'lie', 'sleep', 'swim', 'hurt', 'dead'],
};
// S: ground covered by a hind foot in one stance = a + b * speed, at most c (fs: share of it for the fore feet). D: duty factor, slow and fast, and the speeds between. A, TA: swing of the girdles and of the tail = a + b * speed, at most c.
// r: half width, upper and lower radius of the trunk. fl: height of the trunk's axis above the water when afloat; wl: depth of water that carries it. chin: clearance under the head joint; nose: length and clearance of the snout.
const KIND = {
  croc: { S: [0.34, 0.10, 0.50], fs: 0.80, D: [0.68, 0.36, 0.4, 4.5], lift: [0.050, 0.010, 0.09], A: [0.09, 0.03, 0.17], TA: [0.10, 0.05, 0.28], toe: [0.055, 0.105], heel: 0.58, r: [0.235, 0.165, 0.178], fl: -0.105, wl: 0.30, chin: 0.100, side: 0.142, nose: [0.47, 0.060], y: [-0.086, -0.014, -0.045], look: [0.55, 0.30], thr: 0.12, step: 0.44, swim: [0.45, 0.60, 2.3], wide: [0.05, 0.06], turn: 0.22 },
  goanna: { S: [0.125, 0.045, 0.215], fs: 0.78, D: [0.66, 0.26, 0.3, 5.0], lift: [0.017, 0.002, 0.03], A: [0.20, 0.035, 0.36], TA: [0.26, 0.05, 0.55], toe: [0.018, 0.032], heel: 0.75, r: [0.046, 0.031, 0.037], fl: -0.016, wl: 0.062, chin: 0.026, side: 0.020, nose: [0.076, 0.020], y: [-0.013, 0.001, 0.005], look: [1.2, 0.55], thr: 0.036, step: 0.20, swim: [1.1, 1.0, 4], wide: [0.012, 0.014], turn: 0.16 },
};
const OFF = [0.42, 0.92, 0, 0.5]; // touchdown of each foot in the stride: left fore, right fore, left hind, right hind
const HY = 0, HZ = 1, PIT = 2, PP = 3, PC = 4, ROL = 5, YAW = 6, NT = 7, HT = 8, HD = 9, HR = 10, JAW = 11, LK = 12, TC = 13, TU = 14, TW = 15, FL = 16, N = 17;
const ONCE = { lunge: 1.05, call: 2.6, hurt: 0.55 }, FREE = { swim: 0, rear: 1, limp: 2, reach: 3 };
const v = [0, 0, 0], w3 = [0, 0, 0], Q = new Float64Array(64), QL = new Float64Array(8), O = new Float64Array(7);

export class ReptileAnim {
  constructor(R, tp, species, o) {
    this.R = R; this.tp = tp; const c = this.c = KIND[species] || KIND.goanna, J = tp.J, I = (s) => tp.idx[s], ex = tp.ex; this.croc = species === 'croc'; this.can = new Set(REPTILE_ACTIONS[species] || REPTILE_ACTIONS.goanna); this.rnd = rng((o.seed ?? Math.floor(Math.random() * 1e6)) + 1); this.sd = this.rnd() * 50;
    this.i = { body: I('body'), ch: I('chest'), n1: I('neck1'), n2: I('neck2'), head: I('head'), jaw: I('jaw'), tg: I('tongue'), pel: I('pelvis') }; this.b0 = J('body'); this.c0 = J('chest'); this.p0 = J('pelvis'); const n1 = J('neck1'), n2 = J('neck2'), hd = J('head'); this.nl = [n2[2] - n1[2], hd[2] - n2[2]];
    const mk = (k) => { const s = k & 1 ? 'R' : 'L', n = k & 1 ? -1 : 1, b = k < 2 ? ['arm', 'fore', 'hand'] : ['fem', 'tib', 'foot'], [A, B, C] = b.map((x) => J(x + s)), f = k < 2 ? ex.front : ex.hind, d = [C[0] - A[0], C[1] - A[1], C[2] - A[2]], e = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], t = (d[0] * e[0] + d[1] * e[1] + d[2] * e[2]) / (d[0] ** 2 + d[1] ** 2 + d[2] ** 2), L = new Limb(A, B, C); L.soft = 0.08; return { b: b.map((x) => I(x + s)), n, r: A, f: [f[0] * n, f[1]], of: [C[0] - f[0] * n, C[1], C[2] - f[1]], po: [e[0] - d[0] * t, e[1] - d[1] * t, e[2] - d[2] * t], L, T: L.l1 + L.l2 }; };
    this.leg = [0, 1, 2, 3].map(mk); this.h0 = [0, (this.leg[2].r[1] + this.p0[1]) / 2, this.leg[2].r[2]]; this.sz = this.leg[0].r[2];
    const te = tp.tailEnd, pt = [1, 2, 3, 4, 5, 6].map((k) => J('tail' + k)); pt.push([0, te[1], te[2]]); this.tb = [1, 2, 3, 4, 5, 6].map((k) => I('tail' + k)); this.tr = []; this.tl = []; this.th = pt.map((p) => p[1]); for (let k = 0; k < 6; k++) { const y = pt[k][1] - pt[k + 1][1], z = pt[k][2] - pt[k + 1][2]; this.tr.push(Math.atan2(y, z)); this.tl.push(Math.hypot(y, z)); } this.rad = ex.tail || pt.map(() => [0.02, 0.02, 0.02]); this.ta = this.tr.slice(); this.ty = [0, 0, 0, 0, 0, 0]; this.jr = ex.gape || 0;
    this.P = new Float64Array(N); this.T = new Float64Array(N); this.ft = [0, 1, 2, 3].map(() => ({ ...newFoot(), w: 1 })); this.t = this.rnd() * 60; this.at = 0; this.act = 'idle'; this.ready = false; this.sp = 0; this.phi = this.rnd(); this.go = false; this.wk = 0; this.vx = this.vz = this.om = 0; this.wb = this.wf = this.wm = this.wr = 0; this.sw = 0; this.fo = 0; this.sph = this.rnd() * 6; this.lw = 0; this.dd = 0; this.rr = 0; this.rl = 0; this.rv = 0; this.dr = 0; this.dv = 0; this.fired = 0; this.cool = 0; this.bd = 0; this.sa = 0; this.fr = 0; this.fm = 0; this.free = this.was = FREE.swim; this.fb = 1;
    this.lkY = this.lkP = this.lvY = this.lvP = 0; this.gl = { y: 0, p: 0, t: 0 }; this.br = this.rnd() * 6; this.blink = 2 + this.rnd() * 4; this.shut = false; this.side = this.rnd() < 0.5 ? 1 : -1; this.tg = { t: 1 + this.rnd() * 2, s: -1 }; this.gp = { t: 4 + this.rnd() * 10, on: this.rnd() < 0.5 ? 1 : 0 };
  }
  reset() { this.ready = false; }
  sup(r) { const c = this.c.r, s = Math.sin(r) * c[0], k = Math.cos(r); return Math.sqrt(s * s + (k * (k > 0 ? c[2] : c[1])) ** 2); } // height of the trunk's axis when it rests on the ground, rolled by r

  update(dt) {
    const R = this.R, d = R.drive, c = this.c, P = this.P, T = this.T, s = R.scale, u = cl(d.urgency || 0, 0, 1), ft = this.ft, sd = this.sd, croc = this.croc; motion(this, dt); this.t += dt; const t = this.t, px = R.root.position.x, py = R.root.position.y, pz = R.root.position.z;
    let a = d.action || 'idle'; { const o = ONCE[this.act]; if (o && a !== this.act && this.at + dt < o && !ONCE[a] && a !== 'dead') a = this.act; } if (!this.can.has(a)) a = a === 'growl' || a === 'howl' || a === 'bluff' || a === 'call' || a === 'rear' || a === 'stomp' ? (croc && a === 'growl' ? 'call' : 'alert') : a === 'bite' || a === 'attack' || a === 'swipe' ? (croc ? 'lunge' : 'alert') : a === 'graze' ? 'eat' : a === 'dive' || a === 'float' ? 'swim' : 'idle';
    if (a !== this.act) { this.act = a; this.at = 0; this.fired = 0; if (a === 'dead') { this.dv = 0; this.side = this.rnd() < 0.5 ? 1 : -1; } } else this.at += dt; const at = this.at, dead = a === 'dead', low = a === 'lie' || a === 'sleep';
    // --- water: a swimmer's root is at the surface (or below it when diving); a root that stands on the bed under deep water floats up
    const wy = d.waterY, g0 = R.ground(px, pz), dep = wy == null ? -1 : (wy - g0) / s, surf = wy != null && Math.abs(py - g0) < 0.02 * s ? (wy - py) / s : 0; const aw = wy == null ? (a === 'swim' ? 1 : 0) : a === 'swim' ? ss(0.35 * c.wl, c.wl, dep) : dep > c.wl * (this.sw > 0.5 ? 0.8 : 1) ? 1 : 0; this.sw += (aw - this.sw) * kd(5, dt); if (this.sw < 0.001) this.sw = 0; const sw = this.sw, wet = sw > 0.5; this.fo += (surf - this.fo) * kd(6, dt);
    this.lw = go(this.lw, low ? 1 : 0, dt / (croc ? 1.1 : 0.6)); this.dd = dead ? Math.min(1, this.dd + dt / 0.6) : go(this.dd, 0, dt * 1.1); this.rr = go(this.rr, a === 'rear' ? 1 : 0, dt / 0.75); const roll = a === 'roll'; R.canMove = !dead && this.lw < 0.3 && this.dd < 0.1 && this.rr < 0.15 && !(roll && !wet);
    // --- speed and stride
    const want = dead || this.lw > 0.6 ? 0 : Math.abs(d.speed || 0) / s, dir = (d.speed || 0) < 0 ? -1 : 1; this.sp += (want - this.sp) * kd(want > this.sp ? 9 : 10, dt); if (want === 0 && this.sp < 0.015) this.sp = 0; const V = this.sp, slow = 0.03 + 0.02 * c.S[2]; if (this.go ? V < slow * 0.7 : V > slow) this.go = !this.go; const step = this.go && !wet && this.fr < 0.5; this.wk += ((step ? 1 : 0) - this.wk) * kd(6, dt); const wk = this.wk;
    const D = mix(c.D[0], c.D[1], ss(c.D[2], c.D[3], V)), St = Math.min(c.S[0] + c.S[1] * V, c.S[2]), Ve = V + 0.8 * Math.abs(this.om) * this.sz, f0 = Math.max(Ve * D / St, ft.some((f) => f.sw) ? (croc ? 0.55 : 1.4) : 0); if (step) this.phi = frac(this.phi + f0 * dt); const ph = this.phi * TAU, Af = Math.min(c.A[0] + c.A[1] * V, c.A[2]) * wk, At = Math.min(c.TA[0] + c.TA[1] * V, c.TA[2]) * wk;
    const f1 = Math.min(c.swim[0] + c.swim[1] * V, c.swim[2]); this.sph += TAU * f1 * dt * (dead ? 0 : 1); if (this.sph > 1e4) this.sph -= TAU * 1500; this.sa += ((dead ? 0 : 0.16 + 0.84 * ss(0.05, croc ? 1.1 : 0.5, V)) * sw - this.sa) * kd(4, dt); const sa = this.sa, sph = this.sph;
    this.bd += (cl(this.om * c.turn, -0.55, 0.55) * (1 - this.dd) - this.bd) * kd(7, dt); const bd = this.bd; gaze(this, dt, u, c.look, croc ? 1.6 : a === 'alert' ? 0.6 : 0.9);
    // --- posture
    T.fill(0); let rate = 5, jr = 12, free = wet ? FREE.swim : FREE.limp, fF = wet ? 1 : 0, fH = wet ? 1 : 0, plane = null; const w1 = wob(t * 0.4, sd), w2 = wob(t * 0.7, sd + 9), mv = ss(0, 1, wk);
    T[HY] = mix(c.y[0], mix(c.y[1], c.y[2], ss(croc ? 1.5 : 1, 4, V)), mv); T[TC] = mix(0, croc ? 0.85 : 0.75 + 0.9 * ss(0.8, 3, V), mv); T[LK] = 0.8; T[TW] = (croc ? 0.05 : 0.10) * w2 * (1 - mv);
    if (croc) { T[NT] = mix(-0.10, -0.05, mv); T[HT] = 0.02; } else { T[NT] = mix(-0.42 - 0.08 * w1, -0.16 - 0.08 * ss(1, 4, V), mv); T[HT] = mix(0.10, 0.06, mv); T[PC] = mix(-0.07, 0, mv); }
    if (sw > 0) { T[NT] = mix(T[NT], croc ? -0.17 : -0.36, sw); T[HT] = mix(T[HT], croc ? -0.085 : 0.02, sw); T[PC] *= 1 - sw; T[TW] *= 1 - sw; T[LK] = mix(T[LK], croc ? 0.45 : 0.7, sw); T[FL] = ss(0.10, croc ? 0.9 : 0.35, V); if (a === 'swim') rate = 4; }
    let gape = 0, flick = croc ? 0 : 1; const g = this.gp;
    switch (a) {
      case 'alert': if (wet) break; T[HY] = croc ? -0.01 : 0.010; T[NT] = croc ? -0.24 : -0.72; T[HT] = croc ? -0.03 : 0.04; T[PC] = croc ? 0 : -0.16; T[LK] = 1; rate = 6; break;
      case 'lie': T[HY] = -1; T[NT] = 1.2; T[HT] = 0.6; T[LK] = croc ? 0.10 : 0.35; T[TW] *= 0.4; rate = 2.6; flick = 0.4; if (croc) { g.t -= dt; if (g.t < 0) { g.on = 1 - g.on; g.t = g.on ? 9 + this.rnd() * 16 : 5 + this.rnd() * 9; } if (g.on && this.lw > 0.95) { gape = 0.46 + 0.03 * w1; jr = 1.3; } else jr = 2.2; } else if (this.lw > 0.9 && wob(t * 0.11, sd + 2) > 0.1) { T[NT] = -0.45; T[HT] = 0.05; T[LK] = 0.9; } break;
      case 'sleep': T[HY] = -1; T[NT] = 1.2; T[HT] = 0.6; T[LK] = 0; T[TW] = 0; T[HD] = 0.12 * this.side; rate = 2; flick = 0; break;
      case 'sniff': if (wet) break; T[HY] = -0.004; T[NT] = 0.42; T[HT] = 0.5; T[HD] = 0.42 * wob(t * 0.8, sd + 1); T[PC] = 0.05; T[LK] = 0; flick = 3; rate = 5; break;
      case 'drink': if (wet) break; T[HY] = -0.012; T[NT] = 0.8; T[HT] = 0.75; T[LK] = 0; T[JAW] = 0.05 + 0.10 * Math.max(0, Math.sin(t * 10)); flick = 0; plane = wy; rate = 4; break;
      case 'eat': { const q = frac(at / (croc ? 3.2 : 2.4)), up = ss(0.55, 0.68, q) * (1 - ss(0.88, 1, q)), sh = ss(0.05, 0.12, q) * (1 - ss(0.40, 0.52, q)); T[LK] = 0; flick = 0; T[NT] = mix(croc ? 0.30 : 0.75, croc ? -0.42 : -0.66, up); T[HT] = mix(croc ? 0.12 : 0.45, croc ? -0.40 : -0.42, up); T[HD] = (croc ? 0.26 : 0.34) * sh * Math.sin(at * (croc ? 13 : 17)); T[HR] = (croc ? 0.22 : 0.15) * sh * Math.sin(at * (croc ? 13 : 17) + 0.9); T[JAW] = Math.max(0.30 * (1 - ss(0, 0.05, q)), up * (0.20 + 0.20 * Math.sin(at * 11))); if (!wet) T[HY] = croc ? -0.07 : -0.006; T[PC] = -0.10 * up; rate = 11; jr = 24; break; }
      case 'rear': { if (wet) break; const e = ease(this.rr); T[HY] = 0.022; T[HZ] = -0.012; T[PP] = -0.62; T[PIT] = -0.98; T[PC] = -0.14; T[NT] = -0.78; T[HT] = -0.02; T[LK] = 0.9; T[ROL] = 0.03 * w1; T[TW] *= 0.3; rate = 5; if (e > 0.12) { fF = 1; free = FREE.rear; } break; }
      case 'call': { const q = frac(at / 3.4) * 3.4, up = ss(0, 0.45, q) * (1 - ss(2.2, 2.9, q)); T[NT] = -0.40 * up; T[HT] = -0.34 * up; T[PC] = -0.05 * up; T[TU] = 0.50 * up; T[LK] = 0.2; T[JAW] = 0.13 * ss(0.4, 0.6, q) * (1 - ss(1.9, 2.3, q)); T[HY] = (wet ? 0 : c.y[0]) + 0.006 * up * Math.sin(t * 46) * ss(0.45, 0.6, q) * (1 - ss(1.9, 2.2, q)); rate = q > 0.4 && q < 2.2 ? 22 : 5; const n = Math.floor(at / 3.4); if (q > 0.42 && this.fired <= n) { this.fired = n + 1; R.emit('call'); } break; }
      case 'lunge': { const q = at, out = ss(0.03, 0.25, q) * (1 - ss(0.42, 1.0, q)), op = ss(0, 0.13, q) * (1 - ss(0.285, 0.325, q)), sh = ss(0.36, 0.44, q) * (1 - ss(0.75, 1.0, q)); T[HZ] = 0.62 * out; T[PP] = -0.10 * out; T[PIT] = -0.36 * out; T[PC] = -0.10 * out; T[NT] = -0.50 * out - 0.05; T[HT] = mix(-0.05, mix(-0.05, -0.62, op), out); T[JAW] = 0.80 * op; T[HY] = (wet ? 0.05 : 0.02) * out + (wet ? 0 : c.y[0] * (1 - out)); T[HD] = 0.30 * sh * Math.sin(q * 17); T[HR] = 0.35 * sh * Math.sin(q * 17 + 1); T[TU] = 0.10 * out; T[TW] = 0.4 * sh * Math.sin(q * 9); T[LK] = 0.6 * (1 - sh); rate = q < 1.05 ? 26 : 6; jr = q > 0.27 && q < 0.5 ? 75 : 34; if (q < 0.7) { fF = 1; free = FREE.reach; } if (q > 0.325 && !this.fired) { this.fired = 1; R.emit('bite'); } break; }
      case 'roll': { T[HY] = wet ? -0.02 : -1; T[NT] = 0; T[HT] = 0; T[LK] = 0; T[JAW] = 0.02; T[FL] = 1; T[YAW] = 0.07 * Math.sin(this.rl); T[TW] = 0.35 * Math.sin(this.rl * 0.5 + 1); fF = fH = 1; free = FREE.swim; rate = 9; break; }
      case 'hurt': { const e = Math.exp(-at * 5) * Math.min(1, at * 24); T[YAW] = 0.16 * this.side * e; T[HD] = 0.65 * this.side * e; T[HR] = 0.3 * this.side * e; T[JAW] = 0.55 * e; T[NT] += -0.25 * e; T[TW] = -0.7 * this.side * e; T[HY] += (wet ? 0 : 0.03 * c.r[2] * 5) * e; T[LK] = 0.3; rate = at < 0.4 ? 22 : 6; jr = 26; if (!this.fired) { this.fired = 1; R.emit('hurt'); } break; }
      case 'dead': T[HY] = -1; T[NT] = 0.7; T[HT] = 0.5; T[LK] = 0; T[JAW] = 0.20; T[TW] = 0.22 * this.side; T[HD] = 0.16 * this.side; rate = 6; flick = 0; fF = fH = 1; free = FREE.limp; if (wet) { T[NT] = 0.16; T[HT] = 0.10; } break;
      default:
    }
    if (u > 0 && !croc && a === 'idle' && !step) { T[HY] += 0.008 * u; T[NT] -= 0.15 * u; }
    if (this.rl > 0 && !roll) { fF = fH = 1; free = FREE.swim; } else if (this.dr > 0.3 && !dead) { fF = fH = 1; free = FREE.limp; }
    if (wet && T[HY] < -0.03 && !roll) T[HY] = dead ? 0.02 : 0; T[JAW] = Math.max(T[JAW], gape); const lowest = this.sup(this.rl + this.dr) - this.b0[1];
    if (T[HY] < lowest) T[HY] = lowest; for (let k = 0; k < N; k++) P[k] += (T[k] - P[k]) * kd(k === JAW ? jr : k === LK ? 4 : k === TC || k === TU ? Math.min(rate, 6) : rate, dt); if (P[HY] < lowest) P[HY] = lowest; // the belly stops on the ground
    // --- rolling over: spinning with a victim in the jaws, or dying
    if (roll) this.rv += (7.4 - this.rv) * kd(4, dt); else if (this.rl > 0) this.rv = Math.max(this.rv * (1 - kd(1.2, dt)), 2.6); if (this.rl > 0 || roll) { this.rl += this.rv * dt; if (this.rl >= TAU) this.rl = roll ? this.rl - TAU : 0; } if (!roll && this.rl === 0) this.rv = 0;
    if (dead) { if (this.dd > 0.55) this.dv += (3.2 * Math.sin(Math.min(this.dr, PI * 0.5) + 0.35) - this.dv * 0.6) * dt * (croc ? 2.2 : 5); this.dr += this.dv * dt; if (this.dr > 2.62) { if (this.dv > 0.4 && !this.fired) { this.fired = 1; R.emit('fall'); } this.dr = 2.62; this.dv *= -0.12; } } else if (this.dr > 0) this.dr = go(this.dr, 0, dt * 3); const rt = this.rl + this.dr * this.side;
    // --- ground under hips, shoulders and belly
    const h0 = this.h0, zs = this.sz, gB = gnd(this, 0, h0[2]), gF = gnd(this, 0, zs), gM = gnd(this, 0, (h0[2] + zs) / 2), wx = c.r[0], gS = (gnd(this, wx, 0.1 * zs) - gnd(this, -wx, 0.1 * zs)) / (2 * wx); if (!this.ready) { this.wb = gB * s + py; this.wf = gF * s + py; this.wm = 0; this.wr = gS; this.fo = surf; for (let k = 0; k < 4; k++) { put(this, ft[k], this.leg[k].f[0], this.leg[k].f[1]); land(R, ft[k], c.r[2]); ft[k].p = 0; ft[k].w = 1; } this.vx = this.vz = this.om = 0; this.ready = true; }
    { const k = kd(14, dt); this.wb += (gB * s + py - this.wb) * k; this.wf += (gF * s + py - this.wf) * k; this.wm += (Math.max(0, gM - (gB + gF) / 2) - this.wm) * k; this.wr += (cl(gS, -0.5, 0.5) - this.wr) * k; } const hb = (this.wb - py) / s, hf = (this.wf - py) / s, sl = Math.atan((hf - hb) / (zs - h0[2])) * (1 - sw);
    // --- feet
    this.cool -= dt; const sF = this.fr, sH = this.fm; this.fr += (fF - this.fr) * kd(fF ? 9 : 6, dt); this.fm += (fH - this.fm) * kd(fH ? 7 : 6, dt); if ((fF || fH) && free !== this.free) { if (Math.max(sF, sH) < 0.05) this.fb = 1; else { this.was = this.free; this.fb = 0; } this.free = free; } this.fb = Math.min(1, this.fb + dt / 0.35);
    const wd = ease(this.lw), lz = St * 0.5 * dir * V / Math.max(Ve, 0.01);
    for (let k = 0; k < 4; k++) {
      const f = ft[k], g = this.leg[k], fore = k < 2, fw = fore ? this.fr : this.fm, hx = g.f[0] + g.n * c.wide[0] * wd, hz = g.f[1] - (fore ? 0.4 : 1) * c.wide[1] * wd + P[HZ] * 0.9; f.w = 1 - fw;
      if (f.on ? fw > 0.6 : fw > 0.97) { f.on = true; put(this, f, hx, hz); land(R, f, c.r[2]); f.p = 0; continue; } f.on = false; if (fore ? fF : fH) { const e = ss(0, 0.3, fw); f.x += this.vx * s * e * dt; f.z += this.vz * s * e * dt; f.y = Math.max(f.y, R.ground(f.x, f.z)); f.sw = false; continue; } // carried with the body: its place on the ground follows, ready to be put down
      if (step) {
        const du = fore ? D * c.fs : D, off = OFF[k] + (fore ? 0.06 * ss(1, 3, V) + (D - du) * 0.5 : 0), psi = frac(this.phi - off); if (!f.sw && psi > du && psi < du + 0.25 * (1 - du)) liftOff(f, 0.3, Math.min(c.lift[0] + c.lift[1] * V, c.lift[2]) * (fore ? 0.85 : 1));
        if (f.sw) { const q = Math.min(1, Math.max(f.s, psi > du * 0.5 ? (psi - du) / (1 - du) : 1)); f.s = q; carry(this, f, hx, hz + lz * (fore ? c.fs : 1), (1 - q) * (1 - du) / Math.max(f0, 0.3), q * q * (3 - 2 * q), Math.sin(PI * Math.pow(q, 0.8))); f.p = mix(f.p0, -0.18, ss(0, 0.55, q)) * (1 - ss(0.75, 1, q)); if (q >= 1) { land(R, f, c.r[2]); f.p = 0; R.emit('step', k); } } else f.p += cl(c.heel * ss(0.55, 1, psi / du) * (psi < du ? 1 : 0.7) - f.p, -7 * dt, 7 * dt);
      } else {
        if (f.sw) { f.s = Math.min(1, f.s + dt / f.T); const q = f.s; carry(this, f, hx, hz, (1 - q) * f.T, ease(q), Math.sin(PI * q)); f.p = f.p0 * (1 - q) + 0.35 * bump(q) * (1 - q); if (q >= 1) { land(R, f, c.r[2]); f.p = 0; R.emit('step', k); } continue; }
        f.p += (0 - f.p) * kd(8, dt); const dx = (f.x - px) / s, dz = (f.z - pz) / s, ex = dx * this.ch - dz * this.sh - hx, ez = dx * this.sh + dz * this.ch - hz, e = Math.sqrt(ex * ex + ez * ez); if (e > 3.5 * g.T) { put(this, f, hx, hz); land(R, f, c.r[2]); } else if (!dead && this.cool <= 0 && !ft[k ^ 1].sw && !ft[k ^ 2].sw && e + Math.abs(wrapA(f.yaw - this.hd)) * c.thr * 0.9 > c.thr * (e > 2.2 * c.thr ? 0.5 : 1)) { liftOff(f, c.step * (e > 2 * c.thr ? 0.6 : 1), c.lift[0]); this.cool = c.step * 0.35; }
      }
    }
    // --- trunk, held by the hips
    const { q, lp, gq, gp } = R, I = this.i, B = I.body, b0 = this.b0, c0 = this.c0, p0 = this.p0; this.br += dt * (a === 'sleep' ? 1.1 : 1.6 + 2 * u + 1.5 * wk); const breath = dead ? 0 : 0.010 * c.r[2] * Math.sin(this.br) * (1 - wk), cs = Math.cos(ph), sn = Math.sin(ph), sS = (l) => Math.sin(sph - l);
    const land_ = hb + this.wm + h0[1] + P[HY] + breath + wk * 0.014 * c.r[2] * 5 * Math.cos(2 * ph + 0.6), flo = Math.max(this.fo + c.fl + (h0[1] - b0[1]) + P[HY] * (P[HY] < 0 && !roll ? 0 : 1) + c.r[2] * 0.03 * Math.sin(t * 1.3 + sd), Math.min(hb, hf) + this.wm + lowest + h0[1]), hy = mix(land_, flo, sw), hz = h0[2] + P[HZ];
    const th = -sl + P[PIT] - (d.pitch || 0) + sw * 0.012 * Math.sin(t * 0.9 + sd), rolB = P[ROL] + (d.roll || 0) + this.wr * mix(0.35, 0.9, wd) * (1 - sw) * (1 - this.dd) + wk * 0.035 * sn + rt + sw * 0.02 * Math.sin(t * 1.05 + sd), yB = P[YAW] + sa * (croc ? -0.05 : -0.10) * sS(-0.8), yP = P[YAW] * 0.6 - Af * cs - 0.42 * bd + sa * (croc ? 0.05 : 0.17) * sS(-0.2) + P[TW] * 0.10, yC = P[YAW] + Af * Math.cos(ph - 0.25) * 0.85 + 0.42 * bd - sa * (croc ? 0.03 : 0.13) * sS(-1.5), tP = -sl * 0.8 + P[PP] - (d.pitch || 0), tC = th + P[PC];
    qYXZ(Q, 0, yB, th, rolB); qYXZ(Q, 1, yP, tP, rolB - wk * 0.05 * sn); vrot(v, Q, 1, 0, h0[1] - p0[1], h0[2] - p0[2]); vrot(w3, Q, 0, p0[0] - b0[0], p0[1] - b0[1], p0[2] - b0[2]); for (let k = 0; k < 4; k++) q[B * 4 + k] = Q[k]; lp[B * 3] = -(v[0] + w3[0]) * 0.6; lp[B * 3 + 1] = hy - v[1] - w3[1]; lp[B * 3 + 2] = hz - v[2] - w3[2]; R.fk(B);
    qcmul(q, I.pel, gq, B, Q, 1); R.fk(I.pel); qYXZ(Q, 1, yC, tC, rolB + wk * 0.03 * sn); qcmul(q, I.ch, gq, B, Q, 1); R.fk(I.ch);
    // --- neck and head: wanted angles, stopped by the ground under chin and snout
    const lk = P[LK] * (1 - this.dd), hyw = P[YAW] + P[HD] + this.lkY * lk + bd * 0.75 + yC * 0.15, rN = rolB * (1 - 0.06 * this.dd); let nt = P[NT] + this.lkP * lk * 0.35 - (d.pitch || 0) * 0.5, ht = P[HT] + this.lkP * lk * 0.8 - (d.pitch || 0) * 0.5; const [l1, l2] = this.nl, i1 = I.n1 * 3, sr = Math.sin(rt), chin = Math.sqrt((c.side * sr) ** 2 + (c.chin * Math.cos(rt)) ** 2), open = Math.max(0, P[JAW]);
    const deep = plane != null ? (plane - py) / s : null, gn = (x, z) => deep ?? (wet && !croc ? -9 : gnd(this, x, z)), gh = gn(gp[i1] + (l1 + l2) * Math.sin(hyw * 0.6), gp[i1 + 2] + l1 + l2); { const lim = (gp[i1 + 1] - gh - chin - l1 * 0.5 * tC) / (0.5 * l1 + l2); nt = Math.min(nt, lim > 0.9 ? lim : Math.asin(cl(lim, -1, 1))); }
    qYXZ(Q, 0, mix(yC, hyw, 0.35), mix(tC, nt, 0.5), rN); qcmul(q, I.n1, gq, I.ch, Q, 0); R.fk(I.n1); qYXZ(Q, 0, mix(yC, hyw, 0.72), nt, rN); qcmul(q, I.n2, gq, I.n1, Q, 0); R.fk(I.n2); R.fk(I.head);
    { const i = I.head * 3, g1 = gn(gp[i] + c.nose[0] * Math.sin(hyw), gp[i + 2] + c.nose[0] * Math.cos(hyw)), lim = Math.asin(cl((gp[i + 1] - g1 - c.nose[1]) / c.nose[0], -0.9, 0.95)) - open * (croc ? 0.95 : 0.8) * Math.cos(rt); ht = Math.min(ht, lim); } qYXZ(Q, 0, hyw, ht, rN + P[HR]); qcmul(q, I.head, gq, I.n2, Q, 0); R.fk(I.head); qX(q, I.jaw, open - this.jr);
    if (I.tg != null) this.tongue(dt, flick * (sw > 0.5 ? 0.3 : 1), a);
    this.tail(dt, { hb, sw, sa, sph, ph, At, bd, yP, tP, rt, croc, wk, py, s });
    this.legs(P, sw, pz, px, py, s, t, th);
    this.blink -= dt; if (this.blink < 0) this.blink = (croc ? 5 : 2) + this.rnd() * 9; this.shut = a === 'sleep' ? this.lw > 0.9 : !dead && this.blink < 0.13;
  }
  tongue(dt, often, a) { // in and out in a third of a second, waving
    const R = this.R, g = this.tg, i = this.i.tg; if (g.s >= 0) { g.s += dt / 0.36; if (g.s >= 1) { g.s = -1; g.t = (0.35 + this.rnd() * 1.6) * 2.2 / Math.max(often, 0.1); } } else if (often > 0 && a !== 'dead') { g.t -= dt; if (g.t <= 0) g.s = 0; }
    const e = g.s < 0 ? 0 : Math.pow(Math.sin(PI * g.s), 0.6), o = this.tp.off; R.lp[i * 3] = o[i * 3]; R.lp[i * 3 + 1] = o[i * 3 + 1]; R.lp[i * 3 + 2] = o[i * 3 + 2] + 0.046 * e; qX(R.q, i, e * 0.40 * Math.sin(g.s * 15));
  }
  // Tail: every segment has an absolute heading (a wave that runs backwards), a slope that brings its end down to the ground (or holds it in the water) and a roll (a dead crocodile's tail falls on its side).
  tail(dt, o) {
    const R = this.R, { q, gq, gp } = R, P = this.P, l = this.tl, r = this.tr, A = this.ta, Y = this.ty, dd = this.dd, side = this.side; let p = this.i.pel, x = 0, z = 0, y = 0; const tw = P[TW];
    for (let j = 0; j < 6; j++) {
      const b = this.tb[j]; R.fk(b); if (!j) { x = gp[b * 3]; y = gp[b * 3 + 1]; z = gp[b * 3 + 2]; }
      const wave = -o.At * (1 + 0.14 * j) * Math.cos(o.ph - 0.5 * (j + 0.5)) - o.bd * (0.45 + 0.16 * j) + o.sa * (o.croc ? [0.12, 0.24, 0.36, 0.47, 0.56, 0.62][j] : [0.26, 0.36, 0.44, 0.50, 0.55, 0.58][j]) * Math.sin(o.sph - 0.62 * (j + 1)) + tw * (0.25 + 0.30 * j) + dd * side * 0.05 * j; Y[j] += (wave - Y[j]) * kd(20 - 1.5 * j, dt);
      const yw = Y[j], x1 = x - l[j] * Math.sin(yw), z1 = z - l[j] * Math.cos(yw), rd = this.rad[j + 1], lie = cl(j / 2, 0, 1), rho = o.rt + (side * PI * 0.5 - o.rt) * lie * dd * (this.dr > 1 ? 1 : 0) * ss(1, 2.2, this.dr), cr = Math.cos(rho), sr = Math.sin(rho), rad = Math.sqrt((rd[2] * sr) ** 2 + (cr * (cr > 0 ? rd[0] : rd[1])) ** 2);
      const gy = gnd(this, x1, z1) + rad, carry_ = Math.max(0, this.th[j + 1] + P[HY] * 0.4 - rd[0]) * P[TC] * (1 - dd); let to = Math.asin(cl((y - gy - carry_) / l[j], -0.75, 0.9)); if (P[TU] > 0) to -= P[TU] * (0.55 + 0.16 * j); if (o.sw > 0) { const fl = Math.min(o.croc ? 0.05 : 0.04, to); to = mix(to, fl - P[TU] * 0.5, o.sw); }
      A[j] += (to - A[j]) * kd(16, dt); const sl = A[j]; y -= l[j] * Math.sin(sl); x = x - l[j] * Math.sin(yw) * Math.cos(sl); z = z - l[j] * Math.cos(yw) * Math.cos(sl);
      qYXZ(Q, 0, yw, r[j] - sl, 0); if (rho) { const h = rho * 0.5, k = Math.sin(h); Q[4] = 0; Q[5] = Math.sin(r[j]) * k; Q[6] = Math.cos(r[j]) * k; Q[7] = Math.cos(h); qmul(Q, 2, Q, 0, Q, 1); qcmul(q, b, gq, p, Q, 2); } else qcmul(q, b, gq, p, Q, 0); R.fk(b); p = b;
    }
  }
  // folded back or dangling in the water, hanging from a reared chest, thrown forward in a lunge, or limp on the ground
  carried(type, k, sx, sy, sz, ox, oy, oz, fd, rt, t) {
    const R = this.R, g = this.leg[k], n = g.n, fore = k < 2, C = fore ? this.i.ch : this.i.pel, T = g.T, wv = wob(t * 0.9, this.sd + k * 5); O[4] = ox; O[5] = oy; O[6] = oz;
    if (type === FREE.limp) { const m = ss(0.5, 1.5, this.dr); O[0] = sx + n * Math.cos(rt) * 0.66 * T; O[2] = sz + (fore ? -0.34 : -0.42) * T; O[1] = Math.max(gnd(this, O[0], O[2]) + 0.13 * T, sy - 0.86 * T); O[3] = -0.4 * ss(1, 2.4, this.dr); O[4] = mix(ox, 0, m); O[5] = mix(oy, 0.1 * T, m); O[6] = mix(oz, 0, m); return; }
    let X, Y, Z; if (type === FREE.swim) { X = mix(fore ? 0.47 : 0.45, 0.13, fd); Y = mix(-0.42, fore ? -0.12 : -0.05, fd) + 0.05 * wv * (1 - fd); Z = mix(fore ? 0.05 : -0.22, fore ? -0.85 : -0.88, fd) + 0.06 * wob(t * 0.7, k * 3) * (1 - fd); O[3] = mix(0.55, 2.35, fd); } else if (type === FREE.rear) { X = 0.30; Y = -0.34 + 0.03 * wv; Z = -0.62; O[3] = 1.9; } else { X = 0.62; Y = -0.30; Z = 0.42; O[3] = 0.35; }
    vrot(v, R.gq, C, X * T * n, Y * T, Z * T); O[0] = sx + v[0]; O[1] = sy + v[1]; O[2] = sz + v[2];
  }
  legs(P, sw, pz, px, py, s, t) {
    const R = this.R, { q, gq, gp } = R, c = this.c, I = this.i, fd = cl(P[FL], 0, 1), rt = this.rl + this.dr * this.side;
    for (let k = 0; k < 4; k++) {
      const f = this.ft[k], g = this.leg[k], n = g.n, fore = k < 2, C = fore ? I.ch : I.pel, o0 = fore ? this.c0 : this.p0, T = g.T, w = 1 - ease(cl(fore ? this.fr : this.fm, 0, 1)); vrot(v, gq, C, g.r[0] - o0[0], g.r[1] - o0[1], g.r[2] - o0[2]); const sx = gp[C * 3] + v[0], sy = gp[C * 3 + 1] + v[1], sz = gp[C * 3 + 2] + v[2];
      vrot(v, gq, C, g.po[0], g.po[1], g.po[2]); let ox = v[0], oy = v[1], oz = v[2], tx = 0, ty = 0, tz = 0;
      if (w < 1) { // limb carried by the body; O receives its end point, foot angle and the direction its middle joint is pushed in
        this.carried(this.free, k, sx, sy, sz, ox, oy, oz, fd, rt, t); if (this.fb < 1) { const e = ease(this.fb), a0 = O[0], a1 = O[1], a2 = O[2], a3 = O[3], a4 = O[4], a5 = O[5], a6 = O[6]; this.carried(this.was, k, sx, sy, sz, ox, oy, oz, fd, rt, t); O[0] = mix(O[0], a0, e); O[1] = mix(O[1], a1, e); O[2] = mix(O[2], a2, e); O[3] = mix(O[3], a3, e); O[4] = mix(O[4], a4, e); O[5] = mix(O[5], a5, e); O[6] = mix(O[6], a6, e); }
        tx = O[0]; ty = O[1]; tz = O[2]; ox = O[4]; oy = O[5]; oz = O[6]; qYXZ(Q, 6, 0.25 * n, O[3], 0); qmul(Q, 5, gq, C, Q, 6);
      }
      if (w > 0) { // on the ground: the foot turns about its toes as the heel comes up
        footQ(this, f, Q, 0); qX(Q, 3, f.p); qmul(Q, 4, Q, 2, Q, 3); const tl = c.toe[fore ? 0 : 1], gx = (f.x - px) / s, gz = (f.z - pz) / s; vrot(v, Q, 3, g.of[0], g.of[1], g.of[2] - tl); vrot(v, Q, 2, v[0], v[1], v[2] + tl); const ax = gx * this.ch - gz * this.sh + v[0], ay = (f.y - py) / s + v[1], az = gx * this.sh + gz * this.ch + v[2]; if (w >= 1) { tx = ax; ty = ay; tz = az; } else { tx = mix(tx, ax, w); ty = mix(ty, ay, w); tz = mix(tz, az, w); qnlerp(Q, 5, Q, 4, w); }
      }
      g.L.solve(QL, sx, sy, sz, tx, ty, tz, ox, oy, oz); const [i0, i1, i2] = g.b; qcmul(q, i0, gq, C, QL, 0); qcmul(q, i1, QL, 0, QL, 1); qcmul(q, i2, QL, 1, Q, w >= 1 ? 4 : 5);
    }
  }
}
