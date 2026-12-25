// Procedural animation for the four-legged animals: damped pose channels on top of a phase-locked gait clock whose feet are planted in world space and solved with analytic IK.
import { PI, TAU, cl, mix, ss, kd, frac, cyc, bump, wrapA, wob, rng, qX, qYX, qYXZ, qXZX, qmul, qcmul, qnlerp, vrot, virot } from './rmath.js';
import { QUADS, QUAD_ACTIONS } from './quad-data.js';
export { QUAD_ACTIONS };

// Pose channels. Angles are rotations about the model axes, so + about X tips the nose down.
const YF = 0, YH = 1, ZO = 2, XO = 3, PIT = 4, ROL = 5, YAW = 6, FLX = 7, BND = 8, NT = 9, NY = 10, HT = 11, HY = 12, HR = 13, JAW = 14, EB = 15, ET = 16, TU = 17, TY = 18, CH = 19, LK = 20, DN = 21, WD = 22, GL = 23, N = 24;
const LF = 0, RF = 1, LH = 2, RH = 3, G9 = 9.81;
const ang = (a, b) => Math.atan2(b[2] - a[2], a[1] - b[1]); // sagittal direction a -> b, measured from straight down, + forward
const go = (x, to, d) => (x < to ? Math.min(to, x + d) : Math.max(to, x - d));
const ease = (x) => x * x * (3 - 2 * x);
const NW = [[0.40, 0.32, 0.28], [0.56, 0.24, 0.20]]; // how a neck bend is shared by its three joints: head up, head down
const v = [0, 0, 0], TQ = new Float64Array(32);

// seconds a one-shot needs to finish once it has been asked for
const ONCE = { stomp: 0.62, call: 1.5, bite: 0.72, swipe: 0.95, hurt: 0.5, shake: 1.35, tailslap: 1.0 };
export class QuadAnim {
  constructor(R, tp, species, o) {
    this.R = R; this.tp = tp; const c = this.c = QUADS[species] || QUADS.wolf; this.sp_ = species; this.can = new Set(QUAD_ACTIONS[species]);
    this.rnd = rng((o.seed ?? Math.floor(Math.random() * 1e6)) + 1); this.sd = this.rnd() * 50; const J = tp.J, I = (s) => tp.idx[s];
    this.i = { body: I('body'), belly: I('belly'), pel: I('pelvis'), ch: I('chest'), n1: I('neck1'), n2: I('neck2'), n3: I('neck3'), head: I('head'), jaw: I('jaw'), eL: I('earL'), eR: I('earR'), t1: I('tail1'), t2: I('tail2'), t3: I('tail3') };
    this.leg = [0, 1, 2, 3].map((k) => { const s = k & 1 ? 'R' : 'L', fr = k < 2; return fr ? [I('scap' + s), I('hum' + s), I('rad' + s), I('can' + s), I('fhoof' + s)] : [-1, I('fem' + s), I('tib' + s), I('met' + s), I('hhoof' + s)]; });
    const j = this.j = { sc: J('scapL'), hu: J('humL'), ra: J('radL'), ca: J('canL'), fh: J('fhoofL'), fe: J('femL'), ti: J('tibL'), me: J('metL'), hh: J('hhoofL'), ch: J('chest'), pel: J('pelvis'), body: J('body') };
    const f = tp.ex.front, h = tp.ex.hind; this.rf = [f[0], f[1]]; this.rh = [h[0], h[1]]; const cf = [f[0], 0, f[1]], chn = [h[0], 0, h[1]];
    const seg = (a, b) => [b[1] - a[1], b[2] - a[2]], len = (s) => Math.hypot(s[0], s[1]);
    this.F = { aH: ang(j.hu, j.ra), aR: ang(j.ra, j.ca), aC: ang(j.ca, j.fh), aP: ang(j.fh, cf), L1: len(seg(j.hu, j.ra)), r: seg(j.ra, j.ca), c: seg(j.ca, j.fh), lr: len(seg(j.ra, j.ca)), lc: len(seg(j.ca, j.fh)), dx: j.fh[0] - j.hu[0], of: [j.fh[0] - cf[0], j.fh[1], j.fh[2] - cf[2]] };
    const ank = c.plant ? j.me : j.hh;
    this.H = { aF: ang(j.fe, j.ti), aT: ang(j.ti, j.me), aM: ang(j.me, j.hh), aP: ang(j.hh, chn), f: seg(j.fe, j.ti), t: seg(j.ti, j.me), m: seg(j.me, j.hh), lf: len(seg(j.fe, j.ti)), lt: len(seg(j.ti, j.me)), lm: len(seg(j.me, j.hh)), dx: ank[0] - j.fe[0], of: [ank[0] - chn[0], ank[1], ank[2] - chn[2]] };
    this.WB = j.hu[2] - j.fe[2]; this.HH = tp.ex.height; this.LG = j.hu[1];
    const cb = Math.min(tp.clear.body ?? 9, tp.clear.belly ?? 9, tp.clear.pelvis ?? 9); this.dropF = (tp.clear.chest ?? cb) * 0.97; this.dropH = cb * 0.94;
    this.mo = tp.ex.mouth; this.nl = Math.hypot(this.mo[1] - J('neck1')[1], this.mo[2] - J('neck1')[2]); this.droop = c.rack ? 0.20 : cl(Math.asin(cl((c.dead.w - (tp.wide.head || 0.1)) / (0.62 * this.nl), 0, 0.7)), 0.10, 0.6); // lying on its side, the head sinks to the ground
    this.P = new Float64Array(N); this.T = new Float64Array(N); this.G = new Float64Array(N); this.gw = c.gaits.map((_, k) => (k ? 0 : 1));
    this.ft = [0, 1, 2, 3].map((k) => ({ x: 0, y: 0, z: 0, sx: 0, sy: 0, sz: 0, sw: false, gait: false, s: 0, T: 0.3, psi: 0, d0: 0.6, lift: 0.1, nx: 0, ny: 1, nz: 0, yaw: 0, sya: 0, p: 0, p0: 0, w: 0, sr: 0, fk: [0, 0, 0, 0, 0], ft: [0, 0, 0, 0, 0], q: k, hold: 0 }));
    this.t = this.rnd() * 60; this.at = 0; this.act = 'idle'; this.ready = false; this.fl = this.hl = this.rr = this.sw = this.dd = 0; this.phi = 0; this.g = 0; this.sp = 0; this.mv = 0; this.vx = this.vz = this.om = 0; this.wF = this.wH = this.wR = 0; this.rdF = this.rdH = 0; this.trim = 0; this.cool = 0;
    this.lkY = this.lkP = this.lvY = this.lvP = 0; this.gl = { y: 0, p: 0, t: 0 }; this.ear = [{ a: 0, t: 1 + this.rnd() * 3, x: 0, y: 0 }, { a: 0, t: 2 + this.rnd() * 3, x: 0, y: 0 }]; this.tl = [0, 0, 0, 0, 0, 0]; this.ex = 0; this.br = 0; this.stride = 0; this.fired = 0; this.side = this.rnd() < 0.5 ? 1 : -1; this.blink = 3; this.shut = false; this.hv = 0; this.hr = 0;
    this.du = [0.5, 0.5]; this.fo = this.fr_ = this.cr_ = 0; { const w = TAU * (c.jf || 3.1 / Math.sqrt(Math.max(0.12, this.HH))); this.mk = w * w; this.mc = 0.72 * w; this.ms = new Float64Array(9); } R.furLag = [0, 0, 0]; // loose weight: springs that hang from the shoulders, the hips and the direction of travel
    // ts: tail segments as [rest angle below level, length, half thickness at the far end]
    this.nb = [this.i.n2, this.i.n3, this.i.head]; this.tP = 0; this.tG = 0; { const e = tp.tailEnd, pt = ['tail1', 'tail2', 'tail3'].filter((s) => tp.idx[s] != null).map(J), n = pt.length; pt.push(e); this.ts = []; for (let k = 0; k < n; k++) { const y = pt[k][1] - pt[k + 1][1], z = pt[k][2] - pt[k + 1][2]; this.ts.push([Math.atan2(y, z), Math.max(Math.hypot(y, z), 1e-3), k === n - 1 ? e[3] : this.sp_ === 'beaver' ? e[3] : 0.7 * (tp.wide['tail' + (k + 2)] || 0.012)]); } const tl = this.ts.reduce((a, b) => a + b[1], 0); if (tl < 0.19 || tl > 3) this.ts = []; /* stubs of bears and moose vanish in the fur */ } if (!tp.down) tp.down = this.solveDown(); this.down = tp.down;
  }
  // Head-down pose: the smallest crouch of the forequarters from which the neck can put the mouth on flat ground.
  solveDown() {
    const d = this.c.down, J = this.tp.J, c = J('chest'), n1 = J('neck1'), n2 = J('neck2'), n3 = J('neck3'), hd = J('head'), m = this.mo, fe = this.j.fe, LG = this.LG;
    let y, z; const go_ = (p, o, a, k) => { const u = (p[1] - o[1]) * k, w = (p[2] - o[2]) * k, S = Math.sin(a), C = Math.cos(a); y += u * C - w * S; z += u * S + w * C; };
    const mouthY = (yd, nd) => { const pit = Math.asin(cl(yd / this.WB, -0.9, 0.9)), tc = pit + d.cd, tn = nd - 0.85 * tc, K = 1 + d.st; let a = tc + tn * NW[1][0]; y = fe[1]; z = fe[2]; go_(c, fe, pit, 1); go_(n1, c, tc, 1); go_(n2, n1, a, K); a += tn * NW[1][1]; go_(n3, n2, a, K); a += tn * NW[1][2]; go_(hd, n3, a, K); go_(m, hd, d.hd, 1); return y; };
    for (let h = d.y; h < 0.42; h += 0.01) for (let n = 0.1; n <= d.max; n += 0.02) if (mouthY(h * LG, n) <= this.HH * 0.015) return { yd: h * LG, nd: n, z };
    return { yd: 0.4 * LG, nd: d.max, z };
  }
  reset() { this.surf = null; this.ready = false; }
  gnd(lx, lz) { // terrain height below a root-space point, in root space
    const R = this.R, p = R.root.position, s = R.scale; return (R.ground(p.x + (lx * this.ch + lz * this.sh) * s, p.z + (lz * this.ch - lx * this.sh) * s) - p.y) / s;
  }
  home(k, out) { // rest position of foot k in root space for the current pose
    const fr = k < 2, r = fr ? this.rf : this.rh, sg = k & 1 ? -1 : 1, P = this.P, sp = P[GL] * this.LG;
    out[0] = r[0] * sg * (1 + P[WD]) + P[XO] * 0.0; out[1] = 0; out[2] = r[1] - (fr ? 0 : (this.c.back || 0) * this.LG) + (fr ? (k === LF ? 0.13 : -0.07) : (k === LH ? -0.05 : 0.04)) * sp; return out;
  }
  land(f, k, ev) {
    const R = this.R, e = 0.06 * R.scale * Math.max(0.5, this.HH), y = R.ground(f.x, f.z), a = (y - R.ground(f.x + e, f.z)) / e, b = (y - R.ground(f.x, f.z + e)) / e, l = 1 / Math.sqrt(1 + a * a + b * b);
    f.y = y; f.nx = cl(a * l, -0.6, 0.6); f.ny = l; f.nz = cl(b * l, -0.6, 0.6); f.sw = false; f.s = 0; f.p = 0; if (ev) R.emit(ev, k);
  }
  plantAll() {
    const h = [0, 0, 0], R = this.R, p = R.root.position, s = R.scale;
    for (let k = 0; k < 4; k++) { const f = this.ft[k]; this.home(k, h); f.x = p.x + (h[0] * this.ch + h[2] * this.sh) * s; f.z = p.z + (h[2] * this.ch - h[0] * this.sh) * s; f.yaw = this.hd; this.land(f, k, null); }
  }
  lift(f, k, gait, T, lift) { f.sw = true; f.gait = gait; f.s = 0; f.T = T; f.lift = lift; f.sx = f.x; f.sy = f.y; f.sz = f.z; f.p0 = f.p; f.sya = f.yaw; f.d0 = f.psi; }

  update(dt) {
    const R = this.R, d = R.drive, c = this.c, P = this.P, T = this.T, root = R.root, s = R.scale, px = root.position.x, py = root.position.y, pz = root.position.z, u = cl(d.urgency || 0, 0, 1);
    this.hd = root.rotation.y; this.ch = Math.cos(this.hd); this.sh = Math.sin(this.hd); this.t += dt; const t = this.t, sd = this.sd;
    // --- measured root motion (model units), with teleports detected
    if (this.ready) { const dx = px - this.px, dz = pz - this.pz, dh = wrapA(this.hd - this.ph); if (dx * dx + dz * dz > (3 * s) ** 2 || Math.abs(dh) > 2.6) this.ready = false; else if (dt > 1e-4) { const k = kd(16, dt); this.vx += (dx / dt / s - this.vx) * k; this.vz += (dz / dt / s - this.vz) * k; this.om += (dh / dt - this.om) * k; } }
    this.px = px; this.pz = pz; this.ph = this.hd;
    // --- action bookkeeping
    let a = d.action || 'idle'; const wy = d.waterY, dep = wy == null ? -1 : wy - R.ground(px, pz);
    { const o = ONCE[this.act]; if (o && a !== this.act && this.at + dt < o && !ONCE[a] && a !== 'dead' && a !== 'howl' && a !== 'bluff' && a !== 'rear') a = this.act; } // short actions play through even if they were asked for on a single frame
    if (a !== 'dead' && a !== 'tailslap' && a !== 'swim' && dep > c.wl * s * (this.act === 'swim' ? 0.94 : 0.98)) a = 'swim';
    if (a === 'swim' || a === 'tailslap') { // is the root on the lake bed (then float up to the water) or already at the surface? this.surf is the world height the body floats at, kept while it climbs out
      if (this.act !== 'swim' && this.act !== 'tailslap') this.bed = wy != null && dep - (wy - py) < 0.5 * dep; this.surf = this.bed && wy != null ? wy : py; } const wat = this.surf == null ? 0 : (this.surf - py) / s;
    this.hot = a === 'chase'; if (this.hot) a = 'idle'; // after somebody at full speed
    if (!this.can.has(a)) a = a === 'walk' || a === 'run' ? 'idle' : a === 'attack' ? 'bite' : a === 'swim' ? a : a === 'howl' || a === 'growl' ? 'alert' : 'idle';
    if (a !== this.act) { this.was = this.act; this.act = a; this.at = 0; this.fired = 0; if (a === 'dead') { this.hr = 0; this.hv = 0; } if (a === 'swipe') this.paw = 1 - (this.paw || 0); } else this.at += dt;
    const at = this.at, dead = a === 'dead', lieA = a === 'lie' || a === 'sleep', sitA = a === 'sit';
    // --- posture progress: which end goes down or up first depends on the animal
    let tf = lieA ? 1 : 0, th = lieA || sitA ? 1 : 0, quick = 1 + u * 1.1;
    if (dead) { const a0 = at > 0.09 ? 1 : 0, f1 = c.first === 'fore'; tf = f1 ? 1 : Math.max(this.fl, a0); th = f1 ? Math.max(this.hl, a0) : 1; quick = c.lt / (this.HH > 0.6 ? 0.46 : 0.28); } else if (c.first === 'fore') { if (lieA && this.fl < 0.6) th = Math.min(this.hl, 1); if (!lieA && this.hl > 0.35) tf = this.fl; } else { if (lieA && this.hl < 0.62) tf = this.fl; if (!lieA && !sitA && this.fl > 0.45) th = this.hl; }
    this.fl = go(this.fl, tf, dt * quick / c.lt); this.hl = go(this.hl, th, dt * quick / c.lt); this.rr = go(this.rr, a === 'rear' ? 1 : 0, dt / (this.HH > 0.6 ? 1.15 : 0.45)); this.sw += ((a === 'swim' || a === 'tailslap' ? 1 : 0) - this.sw) * kd(4.5, dt); this.dd = dead ? Math.min(1, this.dd + dt / 0.85) : go(this.dd, 0, dt * 1.2);
    const fl = ease(this.fl), hl = ease(this.hl), rr = ease(this.rr), sw = this.sw; R.canMove = this.fl < 0.15 && this.hl < 0.15 && this.rr < 0.12 && !dead;
    // --- speed and gait choice
    const want = R.canMove ? Math.abs(d.speed || 0) / s : 0; this.sp += (want - this.sp) * kd(want > this.sp ? 9 : 11, dt); if (want === 0 && this.sp < 0.02) this.sp = 0; const V = this.sp, dir = (d.speed || 0) < 0 ? -1 : 1, GT = c.gaits; let g = this.g;
    const lim = (k) => GT[k].to * (1 - (GT[k].hur || 0) * u); while (g < GT.length - 1 && V > lim(g) * 1.05) g++; while (g > 0 && V < lim(g - 1) * 0.88) g--; this.g = g; const cur = GT[g], moving = V > 0.05 * (0.4 + this.HH) && sw < 0.5; for (let k = 0; k < GT.length; k++) this.gw[k] += ((k === g ? 1 : 0) - this.gw[k]) * kd(6, dt);
    const L = cur.L[0] + cur.L[1] * V, f = V / L; this.du[0] = this.duty(cur, V, 0); this.du[1] = this.duty(cur, V, 1); this.mv += ((moving ? 1 : 0) - this.mv) * kd(moving ? 7 : 5, dt); const mv = this.mv;
    if (moving && !this.wasMv) { this.phi = cl(this.duty(cur, V, 1), 0, 1) - 0.01; for (let k = 0; k < 4; k++) { const q = this.ft[k], du = this.duty(cur, V, k < 2 ? 0 : 1); if (!q.sw) { q.psi = frac(this.phi - cur.off[k]); if (q.psi >= du && k !== LH) q.psi = 0.03; } else { q.gait = false; } } } this.wasMv = moving;
    const ph0 = this.phi; this.phi = frac(this.phi + f * dt); if (this.phi < ph0) this.stride++; const phi = this.phi;
    this.ex += ((V > GT[0].to ? cl(V / 9, 0.3, 1) : 0) - this.ex) * kd(V > GT[0].to ? 0.12 : 0.05, dt); // exertion drives breathing
    // --- where to look
    this.look(dt, a, u);
    // --- action targets
    T.fill(0); T[LK] = 0.75; T[CH] = 0; let rate = 6.5, jawK = 14; const H = this.HH, LG = this.LG, w1 = wob(t * 0.55, sd), w2 = wob(t * 0.8, sd + 9), still = 1 - mv;
    T[XO] = 0.012 * H * w1 * still; T[ROL] = 0.012 * w1 * still; T[YH] = -0.004 * H * (1 + w2) * still; T[TY] = 0.10 * wob(t * 1.1, sd + 3); T[NT] = -0.03 * w2 * still; T[EB] = 0.05; T[NY] = 0.0; this.legFK = 0; let downT = 0;
    switch (a) {
      case 'graze': { downT = 1; T[GL] = still; T[LK] = 0; T[NY] = 0.30 * wob(t * 0.42, sd + 1) + 0.05 * Math.sin(t * 3.1); T[NT] = 0.05 * Math.max(0, Math.sin(t * 5.2)) * bump(frac(t * 0.33)); T[JAW] = 0.13 * (0.5 + 0.5 * Math.sin(t * 9.5)); T[EB] = 0.12; T[TY] += 0.25 * bump(frac(t * 0.21 + sd)) * Math.sin(t * 15); rate = 3.6; break; }
      case 'eat': { const tug = bump(frac(t * 0.55)); downT = 1; T[LK] = 0; T[WD] = 0.12; T[NY] = 0.22 * wob(t * 0.6, sd); T[NT] = -0.16 * tug * tug; T[HR] = 0.16 * Math.sin(t * 6.5) * tug; T[HY] = 0.18 * Math.sin(t * 7.1) * tug; T[ZO] = -0.02 * H * tug; T[JAW] = 0.10 + 0.16 * Math.max(0, Math.sin(t * 8)); T[EB] = 0.25; rate = 5; break; }
      case 'drink': { downT = 1; T[LK] = 0; T[GL] = 0.7 * still; T[JAW] = 0.06 + 0.07 * Math.max(0, Math.sin(t * 17)); T[HT] = 0.03 * Math.sin(t * 17 * 0.5); T[EB] = 0.1; rate = 3.4; break; }
      case 'alert': { T[NT] = c.hop ? -0.35 : -0.24; T[YF] = 0.012 * H; T[YH] = 0.006 * H; T[HT] = 0; T[LK] = 1; T[EB] = -0.12; T[ET] = -0.35; T[XO] = 0; T[ROL] = 0; T[TU] = c.fold === 'tuck' ? ss(0.45, 0.8, u) : 0.22; if (c.hop) { T[YF] = 0.03; T[CH] = -0.2; } rate = 9; break; }
      case 'stomp': { T[NT] = -0.26; T[LK] = 1; T[EB] = -0.12; T[ET] = -0.35; T[TU] = c.fold === 'tuck' ? 0.35 : 0; T[HT] = 0.05 * Math.sin(at * 5); rate = 9; if (this.fired < Math.floor(at / 1.5 + 0.94)) { this.fired++; this.stk = 1 - (this.stk || 0); const k = this.stk, q = this.ft[k]; if (!q.sw) { this.lift(q, k, false, 0.36, 0.2 * LG); q.hold = 1; } } break; }
      case 'sniff': { if (c.fold === 'sphinx' && !c.plant) { downT = 0.93; T[LK] = 0; T[NY] = 0.42 * Math.sin(t * 1.9) + 0.12 * wob(t * 2, sd); T[NT] = 0.03 * Math.sin(t * 9); T[EB] = 0; T[ET] = -0.2; T[TU] = 0.35; rate = 5; } else { T[NT] = -0.2 + 0.05 * Math.sin(t * 1.3); T[HT] = -0.30 + 0.05 * Math.sin(t * 5.5); T[NY] = 0.35 * wob(t * 0.7, sd); T[LK] = 0.25; T[EB] = -0.05; } break; }
      case 'stalk': { T[YF] = -0.13 * LG; T[YH] = -0.10 * LG; T[NT] = 0.42; T[HT] = -0.02; T[LK] = 1; T[EB] = -0.1; T[ET] = -0.4; T[TU] = 0.25; T[XO] = 0; T[ROL] = 0; break; }
      case 'howl': { const q = frac(at / 5.6) * 5.6, up = ss(0.1, 1.0, q) * (1 - ss(4.3, 5.2, q)); T[LK] = 0.1; T[NT] = -0.50 * up; T[HT] = -1.22 * up - 0.03 * Math.sin(t * 2.1) * up; T[CH] = -0.10 * up; T[JAW] = up * (0.20 + 0.05 * Math.sin(t * 2.6)) * ss(0.7, 1.0, q); T[EB] = 0.75 * up; T[TU] = 0.12; T[YH] = -0.03 * H * up; rate = 5; const n = Math.floor(at / 5.6); if (q > 0.95 && this.fired <= n) { this.fired = n + 1; R.emit('call'); } break; }
      case 'call': { const q = frac(at / 2.4) * 2.4, up = ss(0, 0.25, q) * (1 - ss(1.0, 1.5, q)); T[NT] = -0.18 * up; T[HT] = -0.2 * up; T[JAW] = 0.34 * up; T[LK] = 0.6; T[EB] = 0.35 * up; T[YF] = 0.0; rate = 10; const n = Math.floor(at / 2.4); if (q > 0.15 && this.fired <= n) { this.fired = n + 1; R.emit('call'); } break; }
      case 'growl': { const tr = Math.sin(t * 31) * 0.012; T[YF] = -0.07 * LG; T[YH] = -0.015 * LG; T[NT] = 0.40; T[HT] = -0.04 + tr; T[HR] = tr; T[LK] = 1; T[EB] = 0.95; T[JAW] = 0.17 + 0.05 * Math.sin(t * 2.3) + tr; T[WD] = 0.22; T[TU] = 0.62; T[TY] = 0; T[XO] = 0; rate = 7; const n = Math.floor(at / 2.6); if (at > 0.3 && this.fired <= n) { this.fired = n + 1; R.emit('growl'); } break; }
      case 'bluff': { const q = frac(at / 1.7) * 1.7, up = ss(0, 0.26, q) * (1 - ss(0.30, 0.44, q)), hit = ss(0.40, 0.46, q) * (1 - ss(0.5, 1.0, q)); T[YF] = 0.20 * LG * up - 0.12 * LG * hit; T[ZO] = 0.05 * H * up + 0.10 * H * hit; T[NT] = -0.1 * up + 0.42 * hit + 0.22; T[HT] = 0.12 * hit; T[JAW] = 0.36 * hit + 0.08; T[EB] = 0.85; T[LK] = 0.9; T[WD] = 0.15; rate = 17; if (q > 0.05 && q < 0.2) for (let k = 0; k < 2; k++) { const e = this.ft[k]; if (!e.sw && still > 0.5) { this.lift(e, k, false, 0.36, 0.24 * LG); e.hold = 2; } } const n = Math.floor(at / 1.7); if (q > 0.44 && this.fired <= n) { this.fired = n + 1; R.emit('bluff'); } break; }
      case 'swipe': if (c.hook) { // a boar hooks upwards and sideways with the tusks
        const q = frac(at / 1.15) * 1.15, n = Math.floor(at / 1.15), sg = (n & 1 ? -1 : 1) * this.side, wu = ss(0, 0.27, q) * (1 - ss(0.29, 0.38, q)), st = ss(0.29, 0.41, q) * (1 - ss(0.50, 0.95, q)); T[NT] = 0.34 * wu - 0.36 * st; T[HT] = 0.24 * wu - 0.50 * st; T[NY] = (-0.12 * wu + 0.24 * st) * sg; T[HY] = (-0.18 * wu + 0.42 * st) * sg; T[HR] = -0.40 * st * sg; T[ZO] = -0.05 * H * wu + 0.20 * H * st; T[YF] = -0.12 * LG * wu + 0.05 * LG * st; T[YH] = -0.05 * LG * st; T[JAW] = 0.10 * (wu + st); T[EB] = 0.85; T[LK] = 0.5; rate = 19; if (q > 0.38 && this.fired <= n) { this.fired = n + 1; R.emit('swipe'); } break; }
        { const q = frac(at / 1.15) * 1.15, wu = ss(0, 0.28, q) * (1 - ss(0.30, 0.40, q)), st = ss(0.30, 0.42, q) * (1 - ss(0.50, 0.95, q)), k = (Math.floor(at / 1.15) + (this.paw || 0)) & 1, sg = k ? -1 : 1; T[ROL] = (0.12 * wu - 0.10 * st) * sg * (1 - rr); T[YAW] = (-0.14 * wu + 0.22 * st) * -sg; T[BND] = T[YAW] * 0.8; T[ZO] = 0.12 * H * st; T[YF] = -0.03 * LG * st; T[NT] = 0.1; T[JAW] = 0.24 * (wu + st); T[EB] = 0.9; T[LK] = 0.7; rate = 19; this.swp = [k, wu, st]; const n = Math.floor(at / 1.15); if (q > 0.38 && this.fired <= n) { this.fired = n + 1; R.emit('swipe'); } break; }
      case 'bite': { const q = frac(at / 0.95) * 0.95, open = ss(0, 0.16, q) * (1 - ss(0.26, 0.31, q)), go_ = ss(0.10, 0.28, q) * (1 - ss(0.36, 0.72, q)); T[ZO] = 0.26 * LG * go_; T[YF] = -0.06 * LG * go_; T[YH] = -0.06 * LG * (1 - go_) * ss(0, 0.1, q); T[NT] = 0.22 * go_ - 0.08 * open; T[HT] = -0.18 * open; T[JAW] = 0.62 * open; T[EB] = 0.95; T[LK] = 0.9; T[HR] = 0.2 * this.side * go_; rate = 22; jawK = 40; const n = Math.floor(at / 0.95); if (q > 0.28 && this.fired <= n) { this.fired = n + 1; R.emit('bite'); } break; }
      case 'hurt': { const e = Math.exp(-at * 5) * Math.min(1, at * 22), l = ss(0.2, 0.8, at); T[YF] = -LG * (0.10 * e + 0.05 * l); T[YH] = -LG * (0.13 * e + 0.05 * l); T[ROL] = 0.16 * this.side * e; T[BND] = -0.25 * this.side * e; T[YAW] = 0.12 * this.side * e; T[FLX] = 0.25 * e + 0.12 * l; T[NT] = -0.35 * e + 0.22 * l; T[HT] = -0.3 * e + 0.12 * l; T[JAW] = 0.42 * e; T[EB] = 0.8; T[TU] = -0.15; rate = at < 0.4 ? 24 : 6; if (!this.fired) { this.fired = 1; R.emit('hurt'); } break; }
      case 'shake': { const q = frac(at / 1.9) * 1.9, e = ss(0, 0.15, q) * (1 - ss(1.0, 1.35, q)), o = Math.sin(q * TAU * (H > 0.6 ? 4.2 : 6)); T[ROL] = 0.24 * e * o; T[HR] = -0.55 * e * Math.sin(q * TAU * (H > 0.6 ? 4.2 : 6) + 1.1); T[NT] = 0.2 * e; T[WD] = 0.25 * e; T[TY] = 0.5 * e * o; T[EB] = 0.3 * e + 0.5 * e * Math.max(0, o); T[LK] = 0; rate = 40; const n = Math.floor(at / 1.9); if (q > 0.1 && this.fired <= n) { this.fired = n + 1; R.emit('shake'); } break; }
      case 'sit': { T[NT] = -0.10; T[LK] = 0.9; T[YF] = (c.sit.yf || 0) * LG; break; }
      case 'lie': { T[NT] = c.fold === 'tuck' ? -0.12 : -0.05; T[LK] = 0.9; T[JAW] = c.fold === 'tuck' ? 0.05 * (0.5 + 0.5 * Math.sin(t * 7.4)) * ss(0.2, 0.6, wob(t * 0.13, sd) + 0.5) : 0; break; }
      case 'sleep': { const k = ss(0.7, 1, this.fl); T[LK] = 0; T[EB] = c.hop ? 0.3 + 0.7 * k : 0.35; T[XO] = 0; if (c.rack) { T[NT] = c.rack[0] * k; T[HT] = c.rack[1] * k; T[NY] = 0.35 * this.side * k; T[BND] = 0.14 * this.side * k; } else if (c.fold === 'tuck') { T[NT] = 1.05 * k; T[NY] = 2.0 * this.side * k; T[HY] = 0.45 * this.side * k; T[HT] = 0.25 * k; T[BND] = 0.30 * this.side * k; } else { T[NT] = c.sl[0] * k; T[HT] = c.sl[1] * k; T[NY] = 0.22 * this.side * k; T[HR] = 0.10 * this.side * k; T[TY] = -0.9 * this.side * k; T[BND] = 0.16 * this.side * k; } rate = 2.4; break; }
      case 'rear': { T[LK] = 0.9; T[NT] = -0.02; T[EB] = -0.05; T[JAW] = 0.04; T[ROL] = 0.02 * w1; break; }
      case 'swim': case 'tailslap': { T[NT] = c.tail3 ? 0 : -0.12; T[HT] = this.sp_ === 'beaver' ? -0.12 : -0.05; if (this.sp_ === 'beaver') T[NT] = -0.24; T[LK] = 0.5; T[EB] = 0.25; T[PIT] = this.sp_ === 'beaver' ? -0.13 : -0.10; T[TU] = 0.25; if (a === 'tailslap') { const up = ss(0, 0.17, at) * (1 - ss(0.22, 0.28, at)), dn = ss(0.22, 0.28, at) * (1 - ss(0.7, 1.2, at)), dive = ss(0.3, 0.75, at) * (1 - ss(1.3, 2.0, at)); T[TU] = 1.6 * up - 0.35 * dn; T[PIT] = -0.12 * up + 0.75 * dive; T[YF] = -0.20 * dive; T[YH] = 0.08 * up - 0.06 * dive; T[HT] = 0.5 * dive; rate = 24; if (at > 0.26 && !this.fired) { this.fired = 1; R.emit('tailslap'); } } break; }
      case 'dead': { T[LK] = 0; T[EB] = 0.55; T[JAW] = 0.10 * this.dd; T[TU] = -0.2; rate = 7; break; }
      default: { T[TU] = 0; T[JAW] = 0; if (this.hot) { T[EB] = c.hotEar ?? 0.92; T[ET] = 0; T[LK] = 0.85; T[NT] += 0.05; if (c.fold !== 'tuck') { T[JAW] = 0.24 + 0.09 * Math.cos(TAU * (phi - 0.3)); jawK = 20; } } } // ears flat (half back on wolves and their kin, who hunt with their ears), mouth open, one breath to every stride
    }
    const rest = a === 'sleep' && (c.fold !== 'tuck' || !!c.rack) && this.fl > 0.96; if (a !== 'graze' && a !== 'eat' && a !== 'drink' && a !== 'sniff' && !rest) this.trim -= this.trim * kd(3, dt);
    T[DN] = downT; if (u > 0 && (a === 'idle' || a === 'graze')) { T[EB] -= 0.1 * u; T[ET] -= 0.2 * u; }
    for (let k = 0; k < N; k++) P[k] += (T[k] - P[k]) * kd(k === JAW ? jawK : k === EB || k === ET ? Math.max(rate, 9) : k === DN ? Math.min(rate, 3.2 + 2 * u) : k === TU ? Math.max(rate, 7) : rate, dt);
    this.gait(phi, V, u); const G = this.G;
    // --- vertical placement of the two axles
    if (!this.ready || dt > 0) { const kg = this.ready ? kd(13, dt) : 1, gf = this.gnd(0, this.rf[1]) * s + py, gh = this.gnd(0, this.rh[1]) * s + py, gl = this.gnd(this.rf[0] * 1.6, 0), gr = this.gnd(-this.rf[0] * 1.6, 0); this.wF += (gf - this.wF) * kg; this.wH += (gh - this.wH) * kg; this.wR += (Math.atan((gl - gr) / (this.rf[0] * 3.2)) - this.wR) * kg; }
    if (!this.ready) { this.plantAll(); this.ready = true; this.vx = this.vz = this.om = 0; }
    this.feet(dt, V, f, cur, moving, dir, dead);
    const fb = dead && wy != null ? (wy - py) / s - c.dead.w * 1.2 : -1e9, gF = mix(Math.max(fb, (this.wF - py) / s), 0, sw), gH = mix(Math.max(fb, (this.wH - py) / s), 0, sw), dn = P[DN], dw = this.down; const j0 = this.j, sitk = hl * (1 - fl) * (dead ? 0 : 1); const hipDrop = mix(c.sit.dh, this.dropH, fl);
    let yf = P[YF] + G[YF] - this.rdF - dn * dw.yd - fl * this.dropF, yh = P[YH] + G[YH] - this.rdH - hl * hipDrop, zo = P[ZO] + G[ZO] + sitk * c.sit.zo, roll = P[ROL] + G[ROL] + this.wR * 0.4 * (1 - sw), pit = P[PIT] - (d.pitch || 0), yaw = P[YAW] + G[YAW], xo = P[XO] + G[XO];
    roll += d.roll || 0; const calm = 1 - this.dd; { const wl = c.wl - wat, b = Math.sin(t * 2.1 + sd) * 0.012 * H; yf = mix(yf, -wl + b, sw); yh = mix(yh, -wl + b * 0.6 - 0.02 * H, sw); }
    if (rr > 0) { const up = this.HH > 0.6 ? 1.33 : 0.95; pit -= up * rr; yh += rr * (c.hop ? 0.02 : 0.055) * (H > 0.5 ? 1 : 0.4); zo += rr * (this.rh[1] - this.j.fe[2]) * 0.8; yf = mix(yf, yh, rr); }
    if (this.dd > 0) { // collapse: the legs fold, then the body topples onto its flank and settles
      const w = c.dead.w; if (dead) { if (Math.max(this.fl, this.hl) > 0.4) this.hv += (cl(G9 / (0.62 * H), 10, 60) * Math.sin(this.hr) + 3.2) * dt; this.hr += this.hv * dt; if (this.hr > 1.54) { if (this.hv > 0.8 && !this.fired) { this.fired = 1; R.emit('fall'); } this.hr = 1.54; this.hv *= -0.14; } } else { this.hr = go(this.hr, 0, dt * 2.6); this.hv = 0; }
      const r = this.hr, cr = Math.cos(r), sr = Math.sin(r); yf = Math.sqrt(((j0.hu[1] + yf) * cr) ** 2 + (w * sr) ** 2) - j0.hu[1]; yh = Math.sqrt(((j0.fe[1] + yh) * cr) ** 2 + (w * sr) ** 2) - j0.fe[1]; roll = roll * (1 - this.dd) + r * this.side; pit *= 1 - this.dd; }
    this.loose(dt, yf, yh); const oF = this.oF, oH = this.oH; pit += this.oV * 0.9 * calm;
    const th0 = -Math.asin(cl((gF + yf - gH - yh) / this.WB, -0.95, 0.95)) + pit, flx = P[FLX] + G[FLX], bend = P[BND] + G[BND], lean = -0.42 * Math.tanh(V * this.om / G9 * 1.7) * mv; roll += lean;
    // --- body, pelvis, chest
    const { q, lp, gq, gp, sc } = R, I = this.i, j = this.j, b = I.body, hipY = j.fe[1] + gH + yh, hipZ = j.fe[2] + zo;
    qYXZ(q, b, yaw, th0, roll); vrot(v, q, b, 0, j.body[1] - j.fe[1], j.body[2] - j.fe[2]); lp[b * 3] = xo + v[0]; lp[b * 3 + 1] = hipY + v[1]; lp[b * 3 + 2] = hipZ + v[2]; R.fk(b);
    qYXZ(q, I.pel, -bend * 0.55, -flx * 0.5, this.fr_); R.fk(I.pel); const chx = P[CH] + dn * c.down.cd; qYXZ(q, I.ch, bend * 0.55, flx * 0.5 + chx, this.cr_); R.fk(I.ch); const thC = th0 + flx * 0.5 + chx, thP = th0 - flx * 0.5;
    const brr = 1.5 + 3.2 * this.ex; this.br += dt * brr * (a === 'sleep' ? 0.55 : 1) * (H < 0.5 ? 1.7 : 1); if (I.belly >= 0) { const up = rr * (c.sag || 0) * H; sc[I.belly] = dead ? 1 : 1 + (0.012 + 0.022 * this.ex) * Math.sin(this.br) + 0.13 * rr * (c.sag || 0); const jg = (c.jig || 0.5) * calm; lp[I.belly * 3 + 1] = this.tp.off[I.belly * 3 + 1] + (oF + oH) * 0.5 * jg - 0.055 * up; lp[I.belly * 3 + 2] = this.tp.off[I.belly * 3 + 2] + this.oV * 0.10 * jg - 0.085 * up; /* upright, the belly sinks towards the hips */ }
    // --- legs
    const fkF = Math.max(ss(0.2, 0.95, this.fl), sw), fkH = Math.max(ss(0.22, 0.95, this.hl), sw); this.shF = this.shH = 0;
    for (let k = 0; k < 4; k++) this.legs(k, dt, k < 2 ? fkF : fkH, thC, thP, gF, gH, hipY, a, rr, sw);
    this.rdF += (Math.min(0.16 * LG, this.rdF + this.shF) * (this.shF > 0 ? 1 : 0) - this.rdF) * kd(this.shF > 0 ? 25 : 2.5, dt); this.rdH += (Math.min(0.16 * LG, this.rdH + this.shH) * (this.shH > 0 ? 1 : 0) - this.rdH) * kd(this.shH > 0 ? 25 : 2.5, dt);
    // --- neck and head: world-steady, so they absorb what the body does
    const lk = P[LK] * calm * (1 - 0.0 * dn), ly = this.lkY * lk, lpit = this.lkP * lk, nd = P[NT] + G[NT] + dn * dw.nd + this.trim + lpit * 0.35; const fo = this.fo * (1 - dn); let nk = cl(nd - 0.85 * thC * calm * (1 - fo) - oF * (c.sag || 0.55) / this.nl * calm * (1 - dn), -1.45, 2.7), ny = P[NY] + ly * 0.62 + G[NY]; if (this.dd > 0) { ny += -this.droop * this.side * this.dd * ss(0.6, 1.4, this.hr); nk += 0.10 * this.dd; }
    const nw = NW[0], nx_ = NW[1], h1 = nk * mix(nw[0], nx_[0], dn), h2 = nk * mix(nw[1], nx_[1], dn), h3 = nk - h1 - h2, st = 1 + c.down.st * dn, of = this.tp.off; for (const b_ of this.nb) { lp[b_ * 3 + 1] = of[b_ * 3 + 1] * st; lp[b_ * 3 + 2] = of[b_ * 3 + 2] * st; } qYX(q, I.n1, ny * 0.30, h1); qYX(q, I.n2, ny * 0.35, h2); qYX(q, I.n3, ny * 0.35, h3); R.fk(I.n1); R.fk(I.n2); R.fk(I.n3);
    const ht = P[HT] + G[HT] + dn * c.down.hd + lpit * 0.65 + lpit * 0.35, hl_ = cl(ht * calm + (thC + nk - nd) * Math.min(1, fo * 2) * calm - (thC + nk) * mix(1, 0.25, this.dd), -1.7, 1.5); qYXZ(q, I.head, P[HY] + ly * 0.38, hl_, P[HR] - roll * 0.7 * calm + ly * 0.06); R.fk(I.head);
    if (I.jaw >= 0) qX(q, I.jaw, Math.max(0, P[JAW] * (c.jw || 1) + (c.pant || 0) * this.ex * calm * (1 - sw) * (1 - dn) * (0.75 + 0.25 * Math.sin(t * (7 + 13 * this.ex)))));
    // keep the mouth on the ground (or the water) while the head is down
    if ((rest || (downT > 0 && dn > 0.6)) && dt > 0) { const e = I.head, r = this.tp.rest; vrot(v, gq, e, this.mo[0] - r[e * 3], this.mo[1] - r[e * 3 + 1], this.mo[2] - r[e * 3 + 2]); const mx = gp[e * 3] + v[0], my = gp[e * 3 + 1] + v[1], mz = gp[e * 3 + 2] + v[2]; const gy = d.waterY != null && a === 'drink' ? (d.waterY - py) / s - 0.004 : this.gnd(mx, mz); this.trim = cl(this.trim + cl((my - gy - H * (a === 'sniff' ? 0.05 : rest ? 0.035 : 0.012)) / this.nl, -0.5, 0.5) * 7 * dt * (rest ? 0.4 : ss(0.6, 0.95, dn)), -0.8, 0.45); }
    this.blink -= dt; if (this.blink < 0) this.blink = 2 + this.rnd() * 6; this.shut = a === 'sleep' ? this.fl > 0.8 : !dead && this.blink < 0.11;
    this.tP = thP; this.tG = gH; this.extras(dt, a, u, V, mv, P, G, sw); { const f = R.furLag, k = (c.fl || 9) / H, w = cl(V / 14, 0, 0.5) * (1 - sw); f[0] += (cl(this.om * 0.06, -0.18, 0.18) - f[0]) * kd(8, dt); f[1] = cl((oF + oH) * 0.5 * k, -0.16, 0.16); f[2] = cl(-w * 0.45 - this.oV, -0.28, 0.2); }
  }
  duty(g, V, ax) { const S = g.S[ax], L = g.L[0] + g.L[1] * V; return cl(Math.min(S[0] + S[1] * V, S[2]) / L, 0.07, 0.78); }
  gait(phi, V, u) {
    const G = this.G, c = this.c, mv = this.mv; G.fill(0); this.fo = this.fr_ = this.cr_ = 0; if (mv < 0.004) return; const am = mv * cl(V / (0.3 * c.gaits[0].to), 0.15, 1);
    for (let k = 0; k < c.gaits.length; k++) {
      const w = this.gw[k]; if (w < 0.01) continue; const g = c.gaits[k], q = w * am, a = phi * TAU, a2 = a * 2, b2 = g.b2, b1 = g.b1;
      G[YF] += q * (-g.drop + b2[0] * Math.cos(a2 - b2[1] * 2 * TAU) + b1[0] * Math.cos(a - b1[1] * TAU)); G[YH] += q * (-g.drop + b2[2] * Math.cos(a2 - b2[3] * 2 * TAU) + b1[2] * Math.cos(a - b1[3] * TAU));
      if (g.fly[0] || g.fly[1]) { const df = this.duty(g, V, 0), dh = this.duty(g, V, 1), e1 = Math.max(g.off[2], g.off[3]) + dh, t1 = Math.min(g.off[0], g.off[1]), e2 = Math.max(g.off[0], g.off[1]) + df; let y = 0; if (phi > e1 && phi < t1) y += g.fly[0] * Math.sin(PI * (phi - e1) / (t1 - e1)) ** 2 * (c.fold === 'tuck' ? 0.45 + 1.1 * u + (this.stride % 3 === 1 ? 0.5 * u : 0) : 1); if (phi > e2 && phi < 1) y += g.fly[1] * Math.sin(PI * (phi - e2) / (1 - e2)) ** 2; G[YF] += q * y; G[YH] += q * y; }
      G[FLX] += q * (g.flx[0] * Math.cos(a - g.flx[1] * TAU) + (g.flx[2] || 0)); G[ROL] += q * g.rol[0] * Math.sin(a - g.rol[1] * TAU); const yw = g.yaw[0] * Math.cos(a - g.yaw[1] * TAU); G[YAW] += q * yw * 0.35; G[BND] += q * yw; G[NY] -= q * yw * 0.8; G[NT] += q * (g.nt * (1 - this.P[DN]) + g.nb[0] * Math.cos(a2 - g.nb[1] * 2 * TAU)); G[HT] += q * g.ht; G[EB] += q * g.eb; G[TU] += q * g.tu * (c.fold === 'tuck' && k === 1 ? ss(0.2, 0.7, u) : 1);
      if (g.swy) G[XO] += q * g.swy[0] * Math.sin(a - g.swy[1] * TAU); if (g.hip) { this.fr_ += q * g.hip[0] * Math.sin(a - g.hip[1] * TAU); this.cr_ += q * g.hip[2] * Math.sin(a - g.hip[3] * TAU); } if (g.srg) G[ZO] += q * g.srg[0] * Math.cos(a - g.srg[1] * TAU);
      if (g.n1) G[NT] += q * g.n1[0] * Math.cos(a - g.n1[1] * TAU); if (g.h1) G[HT] += q * g.h1[0] * Math.cos(a - g.h1[1] * TAU); this.fo += q * (g.fo || 0);
    }
    G[BND] += cl(this.om * 0.30, -0.4, 0.4) * mv; G[NY] += cl(this.om * 0.42, -0.6, 0.6);
  }
  // Foot state machine: feet are planted in world space; swings are triggered by the gait clock, or one at a time when standing off balance.
  feet(dt, V, f, g, moving, dir, dead) {
    const R = this.R, s = R.scale, p = R.root.position, ft = this.ft, c = this.c, hm = v; let air = 0; for (let k = 0; k < 4; k++) if (ft[k].sw) air++; this.cool -= dt; let worst = -1, we = 0;
    for (let k = 0; k < 4; k++) {
      const q = ft[k], fr = k < 2 ? 0 : 1; this.home(k, hm); let hx = hm[0], hz = hm[2]; const S = g.S[fr], St = Math.min(S[0] + S[1] * V, S[2]), L = g.L[0] + g.L[1] * V, du = cl(St / L, 0.07, 0.78);
      if (q.w > 0.85) { q.sw = false; const X = p.x + (hx * this.ch + hz * this.sh) * s, Z = p.z + (hz * this.ch - hx * this.sh) * s; q.x = X; q.z = Z; q.y = R.ground(X, Z); q.yaw = this.hd; q.psi = 0.3; continue; }
      let Tr = 0; const corr = moving ? cl(3.2 * cyc(this.phi - g.off[k] - q.psi), -0.45, 0.8) : 0;
      if (q.sw) {
        if (q.gait && moving) { const dp = Math.max(f * dt * (1 + corr), dt * (1 - q.d0) / (c.stepT * 2.4)); q.psi += dp; q.s = (q.psi - q.d0) / Math.max(0.05, 1 - q.d0); Tr = (1 - q.psi) / Math.max(f * (1 + corr), (1 - q.d0) / (c.stepT * 2.4)); } else { q.s += dt / q.T; Tr = Math.max(0, 1 - q.s) * q.T; }
        const trk = moving ? mix(1, g.trk.length ? g.trk[fr] : g.trk, this.mv) : 1, zz = hz + (moving ? dir * St * 0.5 + g.bias[fr] : 0); hx *= trk; if (q.hold) { hx = hm[0]; }
        const h1 = this.hd + this.om * Math.min(Tr, 0.6), ch = Math.cos(h1), sh = Math.sin(h1), vk = moving ? 1 : 0.8, tx = p.x + (this.vx * Tr * vk + hx * ch + zz * sh) * s, tz = p.z + (this.vz * Tr * vk + zz * ch - hx * sh) * s;
        if (q.s >= 1) { q.x = tx; q.z = tz; q.yaw = h1; const st = q.hold; q.hold = 0; this.land(q, k, st === 1 ? 'stomp' : 'step'); q.psi = 0; continue; }
        const e0 = q.s, sm = e0 * e0 * (3 - 2 * e0), M = q.gait ? cl(1.45 - 1.35 * (1 - q.d0), 0.25, 0.9) : 1, e = mix(e0, sm, M); q.x = mix(q.sx, tx, e); q.z = mix(q.sz, tz, e); q.yaw = q.sya + wrapA(h1 - q.sya) * sm; const gy = R.ground(q.x, q.z), base = mix(q.sy, R.ground(tx, tz), e), up = q.hold ? ss(0, 0.6, e0) * (1 - ss(0.72, 1, e0)) : Math.sin(PI * Math.pow(e0, 0.85)); q.y = Math.max(base, gy) + q.lift * up * s; q.nx *= 1 - kd(10, dt); q.nz *= 1 - kd(10, dt);
        const big = q.gait ? 1 : 0.55; q.p = mix(q.p0, (c.plant && fr ? 0.75 : 1.15) * big, ss(0, 0.32, e0)) * (1 - ss(0.36, 0.9, e0)) - 0.10 * bump(ss(0.66, 1, e0)) * big;
      } else if (moving) {
        q.psi += f * dt * (1 + corr); const st = q.psi / du; q.p = 0.62 * ss(0.70, 1.05, st) * (V > 0.3 * this.LG ? 1 : 0.5); if (q.psi >= du) { q.psi = Math.min(q.psi, 0.97); this.lift(q, k, true, 0, g.lift[fr] * (0.6 + 0.4 * cl(V / g.to * 1.6, 0, 1)) * (this.act === 'stalk' ? 1.2 : 1)); air++; }
      } else {
        q.p += (0 - q.p) * kd(8, dt); const dx = (q.x - p.x) / s, dz = (q.z - p.z) / s, lx = dx * this.ch - dz * this.sh, lz = dx * this.sh + dz * this.ch, ex = lx - hx, ez = lz - hz, e = Math.sqrt(ex * ex + ez * ez) + Math.abs(wrapA(q.yaw - this.hd)) * 0.12 * this.LG; if (e > we && !dead && this.sw < 0.3) { we = e; worst = k; }
      }
    }
    if (!moving && worst >= 0 && we > c.thr && (air === 0 || (we > c.thr * 2.4 && air < 2 && !ft[3 - worst].sw && !ft[worst ^ 1].sw)) && this.cool <= 0) { const q = ft[worst], T = c.stepT * cl(1.25 - we / c.thr * 0.12, 0.6, 1.1); q.psi = 0.6; this.lift(q, worst, false, T, cl(we * 0.35, 0.035, 0.12) * this.LG * 1.4); this.cool = T * 0.55; }
  }
  legs(k, dt, wPost, thC, thP, gF, gH, hipY, a, rr, sw) {
    const R = this.R, s = R.scale, f = this.ft[k], fr = k < 2, sg = k & 1 ? -1 : 1, c = this.c, L = this.leg[k], { q, gq, gp, lp } = R, p = R.root.position, I = this.i, j = this.j, D = fr ? this.F : this.H;
    // desired hoof orientation in root space: ground tilt * heading * heel lift
    const nx = f.nx * this.ch - f.nz * this.sh, nz = f.nx * this.sh + f.nz * this.ch, yr = cl(wrapA(f.yaw - this.hd), -0.9, 0.9) - (fr ? (c.tin || 0) * sg : 0); let m = 1 / Math.sqrt(nz * nz + nx * nx + (1 + f.ny) ** 2); TQ[0] = nz * m; TQ[1] = 0; TQ[2] = -nx * m; TQ[3] = (1 + f.ny) * m; qYX(TQ, 1, yr, 0); qmul(TQ, 2, TQ, 0, TQ, 1); const toe = c.toe[fr ? 0 : 1];
    const pp = f.p, cp = Math.cos(pp), sp = Math.sin(pp), oy = D.of[1], oz = D.of[2] - toe; vrot(v, TQ, 2, D.of[0] * sg, oy * cp - oz * sp, toe + oy * sp + oz * cp);
    const wx = (f.x - p.x) / s, wz = (f.z - p.z) / s; let ax = wx * this.ch - wz * this.sh + v[0], ay = (f.y - p.y) / s + v[1], az = wx * this.sh + wz * this.ch + v[2];
    const par = fr ? I.ch : I.pel, pr = fr ? j.ch : j.pel; virot(v, gq, par, ax - gp[par * 3], ay - gp[par * 3 + 1], az - gp[par * 3 + 2]); ax = (v[0] + pr[0]) * sg; ay = v[1] + pr[1]; az = v[2] + pr[2]; // into the bind frame of the chest / pelvis, mirrored to the left
    let sx, sy, sz, sig = 0; const inSw = f.sw, want = f.w; if (fr) f.sr += (this.mv * (c.sb || 0.012) * this.HH * (inSw ? -0.55 * bump(f.s) : Math.sin(PI * cl(f.psi / this.du[0], 0, 1))) - f.sr) * kd(24, dt);
    if (fr) { sig = -cl((c.sg || 0.44) * (az - this.rf[1]) / this.LG, -0.26 - 0.14 * this.ex, 0.30 + 0.14 * this.ex) * (1 - want); const y = j.hu[1] - j.sc[1], z = j.hu[2] - j.sc[2], cs = Math.cos(sig), sn = Math.sin(sig); sx = j.hu[0]; sy = j.sc[1] + y * cs - z * sn + f.sr; sz = j.sc[2] + y * sn + z * cs; lp[L[0] * 3 + 1] = j.sc[1] - j.ch[1] + f.sr; } else { sx = j.fe[0]; sy = j.fe[1]; sz = j.fe[2]; }
    const vx = ax - sx, vz = az - sz, vy = Math.min(ay - sy, 0.5 * Math.abs(vz) - 0.2 * this.LG), r2 = vy * vy + vz * vz, DD = Math.sqrt(Math.max(1e-6, r2 + vx * vx - D.dx * D.dx)), aim = Math.atan2(vz, -vy); let be = cl(Math.atan2(vx, Math.sqrt(r2)) - Math.atan2(D.dx, DD), -0.8, 0.8), sw_ = aim; let t1, t2, t3; const g = c.gaits[this.g], sb = inSw ? bump(f.s) : 0; // sw_: swing plane first, then abduction inside it, so a horizontal leg stays regular
    if (fr) {
      const kp = (f.gait ? g.kf : 0.7) * Math.sin(PI * Math.pow(f.s, 0.75)) * (inSw ? 1 : 0), ck = Math.cos(kp), sk = Math.sin(kp), cy = D.r[0] + D.c[0] * ck - D.c[1] * sk, cz = D.r[1] + D.c[0] * sk + D.c[1] * ck, L2 = Math.sqrt(cy * cy + cz * cz), aC = Math.atan2(cz, -cy), L1 = D.L1, mx = (L1 + L2) * 0.9992, dc = cl(DD, Math.abs(L1 - L2) + 1e-3, mx); if (!inSw && want < 0.1) this.shF = Math.max(this.shF, DD - mx);
      const A = Math.acos(cl((L1 * L1 + dc * dc - L2 * L2) / (2 * L1 * dc), -1, 1)), a1 = aim - A, a2 = a1 + PI - Math.acos(cl((L1 * L1 + L2 * L2 - dc * dc) / (2 * L1 * L2), -1, 1)); t1 = D.aH - a1; t2 = aC - a2; t3 = t2 + kp;
      const lo = c.hb || 1.35, x = -a1 - (lo - 0.3); if (x > 0 && want < 0.5) { // no elbow rises over its shoulder: past that point forearm and wrist fold instead
        const h = -(lo - 0.3 + 0.3 * Math.tanh(x / 0.3)), ey = L1 * Math.cos(h) - dc * Math.cos(aim), ez = dc * Math.sin(aim) - L1 * Math.sin(h), d2 = cl(Math.sqrt(ey * ey + ez * ez), Math.abs(D.lr - D.lc) + 0.02 * this.LG, (D.lr + D.lc) * 0.999), di = Math.atan2(ez, -ey), rA = di + Math.acos(cl((D.lr * D.lr + d2 * d2 - D.lc * D.lc) / (2 * D.lr * d2), -1, 1)), cA = rA - PI + Math.acos(cl((D.lr * D.lr + D.lc * D.lc - d2 * d2) / (2 * D.lr * D.lc), -1, 1)), k = 1 - want * 2; t1 = mix(t1, D.aH - h, k); t2 = mix(t2, D.aR - rA, k); t3 = mix(t3, D.aC - cA, k); }
    } else {
      const et = c.plant ? 0 : (f.gait ? g.eh : 0.15) * sb, ce = Math.cos(et), se = Math.sin(et), vy0 = c.plant ? D.f[0] : D.f[0] + D.m[0] * ce - D.m[1] * se, vz0 = c.plant ? D.f[1] : D.f[1] + D.m[0] * se + D.m[1] * ce, L1 = Math.sqrt(vy0 * vy0 + vz0 * vz0), aV = Math.atan2(vz0, -vy0), L2 = D.lt, mx = (L1 + L2) * 0.9992, dc = cl(DD, Math.abs(L1 - L2) + 1e-3, mx); if (!inSw && want < 0.1) this.shH = Math.max(this.shH, DD - mx);
      const A = Math.acos(cl((L1 * L1 + dc * dc - L2 * L2) / (2 * L1 * dc), -1, 1)), a1 = aim + A, a2 = a1 - PI + Math.acos(cl((L1 * L1 + L2 * L2 - dc * dc) / (2 * L1 * L2), -1, 1)); t1 = aV - a1; t2 = D.aT - a2; t3 = t1 + et;
      const hi = c.fb || 1.32, x = D.aF - t1 - (hi - 0.3); if (x > 0 && want < 0.5) { // nor does the thigh swing past level: shank and hock do the rest
        const h = hi - 0.3 + 0.3 * Math.tanh(x / 0.3), ky = D.lf * Math.cos(h) - dc * Math.cos(aim), kz = dc * Math.sin(aim) - D.lf * Math.sin(h), d2 = cl(Math.sqrt(ky * ky + kz * kz), Math.abs(D.lt - D.lm) + 0.02 * this.LG, (D.lt + D.lm) * 0.999), di = Math.atan2(kz, -ky), k = 1 - want * 2; t1 = mix(t1, D.aF - h, k);
        if (c.plant) t2 = mix(t2, D.aT - di, k); else { const tA = di - Math.acos(cl((D.lt * D.lt + d2 * d2 - D.lm * D.lm) / (2 * D.lt * d2), -1, 1)), mA = tA + PI - Math.acos(cl((D.lt * D.lt + D.lm * D.lm - d2 * d2) / (2 * D.lt * D.lm), -1, 1)); t2 = mix(t2, D.aT - tA, k); t3 = mix(t3, D.aM - mA, k); } }
    }
    // authored poses for folded, paddling, hanging and limp legs, blended over the IK by f.w
    let wT = wPost, th4 = 0; const T = f.ft; const set = (a1, a2, a3, a4, b, tp) => { T[0] = (fr ? D.aH : D.aF) - a1 - tp; T[1] = (fr ? D.aR : D.aT) - a2 - tp; T[2] = (fr ? D.aC : D.aM) - a3 - tp; T[3] = a4; T[4] = b; }; let fast = 11;
    if (sw > 0.02 && sw >= wPost * 0.9) { // paddle
      const w = this.t * TAU * (this.HH > 0.6 ? 1.15 : this.sp_ === 'beaver' ? 0.9 : 1.8) + (k === RF || k === LH ? PI : 0) + (fr ? 0 : 0.6), s1 = Math.sin(w), c1 = Math.cos(w); if (this.sp_ === 'beaver' && fr) set(-1.2, 0.2, -0.9, 0.4, -0.05, thC); else if (fr) set(-0.55 + 0.50 * s1, 0.75 + 0.55 * s1 + 0.35 * c1, -0.10 + 0.65 * s1 - 0.45 * Math.max(0, c1), 0.35, 0.04, thC); else set(0.35 + 0.42 * s1, -0.75 + 0.40 * s1, (c.plant ? 0.2 : 0.05) + 0.7 * s1, 0.3, 0.05, thP);
    } else if (rr > 0.03 && fr) { wT = Math.max(wT, ss(0.12, 0.5, rr)); const n = 0.05 * Math.sin(this.t * 1.3 + k); set(-0.15 + n, 0.75 + n, 0.35, 0.55, 0.05, thC); fast = 7; } else if (wPost > 0) { fast = 40;
      if (fr) { const S = this.j.hu[1] + gF - this.fl * 0, gy = gp[I.ch * 3 + 1] + (j.hu[1] - j.ch[1]) - (j.hu[2] - j.ch[2]) * Math.sin(thC) - gF; void S; const h0 = Math.max(0.01, gy), rc = j.fh[1] * (c.fold === 'tuck' ? 0.36 : 1) + (c.fold === 'tuck' ? 0 : 0.14 * D.lc); if (c.fold === 'tuck') { const a1 = -1.18, ey = h0 - D.L1 * Math.cos(a1), a2 = Math.acos(cl((ey - rc) / D.lr, -0.2, 1)); set(a1, a2, -1.52, 1.25, 0.03, thC); } else { const a1 = -Math.acos(cl((h0 - rc * 1.25) / D.L1, 0.15, 1)), a2 = Math.acos(cl((h0 - D.L1 * Math.cos(a1) - rc) / D.lr, 0.0, 1)); set(a1, a2, 1.45, -0.10 + (this.F.aC - this.F.aP) * 0, 0.02, thC); T[3] = -(T[2] - 0) - thC + 0.0; } } else {
        const h0 = Math.max(0.01, hipY - gH), rh = c.plant ? j.me[1] * 0.75 : j.hh[1] * 0.55, a1 = mix(1.05, 1.42, this.fl), a2 = -Math.acos(cl((h0 - D.lf * Math.cos(a1) - rh) / D.lt, 0.0, 1)); if (c.plant) { set(a1, a2, D.aM, 0, 0.12, thP); T[2] = -thP; T[3] = 0; } else { set(a1, a2, 1.50, -0.15, 0.10, thP); T[3] = -T[2] - thP + 0.0; } T[4] = mix(0.05, c.fold === 'tuck' ? 0.10 : 0.14, this.fl); }
    }
    if (this.hr > 0.03) { // limp on its side: legs swing out and come to rest on the ground
      const n = Math.sin(this.sd + k * 2.3) * 0.14, low = this.side * sg < 0, r = ss(0.35, 1.35, this.hr), x = fr ? j.hu[0] : j.fe[0], len = this.LG, L_ = low ? Math.asin(cl((c.dead.w - x - 0.045 * len) / len, -0.3, 0.6)) : -Math.asin(cl((c.dead.w + x - 0.07 * len) / len, -0.3, 0.7)); wT = 1; fast = 8;
      if (fr) { T[0] = mix(T[0], 0.10 + n, r); T[1] = mix(T[1], -0.25 + n, r); T[2] = mix(T[2], 0.22 + n * 2, r); T[3] = mix(T[3], 0.45, r); } else { T[0] = mix(T[0], -0.10 + n, r); T[1] = mix(T[1], 0.22 + n, r); T[2] = mix(T[2], 0.05 + n, r); T[3] = mix(T[3], c.plant ? 0.5 : 0.4, r); } T[4] = mix(T[4], L_, r);
    }
    if (a === 'swipe' && this.swp && fr && k === this.swp[0]) { const [, wu, st] = this.swp, act = cl(wu + st, 0, 1); if (act > 0.02) { wT = Math.max(wT, ss(0, 0.5, act)); set(0.25 * wu + 0.75 * st, 0.95 * wu + 1.05 * st, 0.5 * wu + 0.95 * st, 0.35 * wu - 0.2 * st, 0.55 * wu - 0.50 * st, thC); fast = 26; } }
    f.w += (wT - f.w) * kd(wT > f.w ? Math.max(9, fast) : 6.5, dt); if (f.w < 0.002) f.w = 0; const kf = f.w < 0.03 ? 1 : kd(fast, dt); for (let i = 0; i < 5; i++) f.fk[i] += (T[i] - f.fk[i]) * kf; const w = f.w;
    let i4 = 0; if (w > 0) { t1 = mix(t1, f.fk[0], w); t2 = mix(t2, f.fk[1], w); t3 = mix(t3, f.fk[2], w); be = mix(be, f.fk[4], w); sw_ *= 1 - w; i4 = f.fk[3]; }
    const kc = ss(0, 0.12, w) * (1 - ss(0, 0.2, sw)) * (1 - ss(0, 0.25, rr)) * (1 - ss(0.05, 0.5, this.hr)); if (kc > 0) { // a half-blended leg must not push through the ground: open the middle joint until it clears
      const th = fr ? thC : thP, y0 = fr ? gp[I.ch * 3 + 1] + (j.hu[1] - j.ch[1]) * Math.cos(thC) - (j.hu[2] - j.ch[2]) * Math.sin(thC) - gF : hipY - gH, h = fr ? y0 - D.L1 * Math.cos(D.aH - t1 - th) - D.lc * Math.cos(D.aC - t3 - th) - j.fh[1] * 0.92 : y0 - D.lf * Math.cos(D.aF - t1 - th) - (c.plant ? j.me[1] * 0.85 : D.lm * Math.cos(D.aM - t3 - th) + j.hh[1] * 0.8), l = fr ? D.lr : D.lt, a2 = (fr ? D.aR : D.aT) - t2 - th;
      if (h - l * Math.cos(a2) < 0) t2 += kc * ((fr ? D.aR : D.aT) - th - (fr ? 1 : -1) * Math.acos(cl(h / l, -0.4, 1)) - t2);
    }
    const b = be * sg; if (fr) { qX(q, L[0], sig); qXZX(q, L[1], -sig - sw_, b, t1 + sw_); } else qXZX(q, L[1], -sw_, b, t1 + sw_);
    qX(q, L[2], t2 - t1);
    if (c.plant && !fr) { // flat foot: the metatarsus carries the orientation, the toes stay down when the heel lifts
      qXZX(TQ, 3, -sw_, b, t2 + sw_); qmul(TQ, 4, gq, par, TQ, 3); qX(TQ, 5, pp); qmul(TQ, 6, TQ, 2, TQ, 5); qcmul(q, L[3], TQ, 4, TQ, 6); qX(q, L[4], -Math.max(0, pp) * 0.85 * (inSw ? 0.35 : 1)); if (w > 0) { qX(TQ, 7, t3 - t2); qnlerp(q, L[3], TQ, 7, w); qX(TQ, 7, i4); qnlerp(q, L[4], TQ, 7, w); }
    } else { qX(q, L[3], t3 - t2); qXZX(TQ, 3, -sw_, b, t3 + sw_); qmul(TQ, 4, gq, par, TQ, 3); qX(TQ, 5, pp); qmul(TQ, 6, TQ, 2, TQ, 5); qcmul(q, L[4], TQ, 4, TQ, 6); if (w > 0) { qX(TQ, 7, i4); qnlerp(q, L[4], TQ, 7, w); } }
    void th4; void az;
  }
  look(dt, a, u) { // eased gaze: a critically damped spring towards the target or a wandering glance
    const d = this.R.drive, c = this.c, R = this.R, i = R.hi, p = R.root.position, s = R.scale; let ty, tp, k = 26 + 40 * u;
    if (d.look) { const dx = (d.look.x - p.x) / s, dz = (d.look.z - p.z) / s, x = dx * this.ch - dz * this.sh - R.gp[i * 3], z = dx * this.sh + dz * this.ch - R.gp[i * 3 + 2], y = (d.look.y - p.y) / s - R.gp[i * 3 + 1], hz = Math.sqrt(x * x + z * z); ty = Math.atan2(x, z); if (Math.abs(ty) > 2.7 && ty * this.lkY < 0) ty = -ty; ty = cl(ty, -c.look[0], c.look[0]); tp = cl(-Math.atan2(y, Math.max(0.2, hz)), -c.look[1], c.look[1]); } else { const g = this.gl; g.t -= dt; if (g.t <= 0) { g.t = 1.4 + this.rnd() * 5; const r = this.rnd() - 0.5; g.y = r * r * r * 8 * c.look[0] * 0.7; g.p = (this.rnd() - 0.45) * 0.3; } ty = g.y; tp = g.p; k = 14; }
    const dm = 2 * Math.sqrt(k); this.lvY += ((ty - this.lkY) * k - this.lvY * dm) * Math.min(dt, 0.04); this.lvP += ((tp - this.lkP) * k - this.lvP * dm) * Math.min(dt, 0.04); this.lkY += this.lvY * dt; this.lkP += this.lvP * dt; this.tyaw = ty; void a;
  }
  loose(dt, yF, yH) { // what is not bone arrives late: offsets of three damped springs (metres, + = the loose part is still above / ahead of the body)
    const m = this.ms, h = Math.min(dt, 0.05), k = this.mk, c = this.mc, lim = 0.075 * this.HH; if (!this.lsOk || dt <= 0 || dt > 0.09) { if (dt > 0 || !this.lsOk) { m[0] = m[2] = yF; m[3] = m[5] = yH; m[1] = m[4] = m[6] = m[7] = 0; m[8] = this.vx * this.sh + this.vz * this.ch; this.oF = this.oH = this.oV = 0; } this.lsOk = true; return; }
    const vF = (yF - m[2]) / h, vH = (yH - m[5]) / h, vf = this.vx * this.sh + this.vz * this.ch, af = cl((vf - m[8]) / h, -14, 14); m[2] = yF; m[5] = yH; m[8] = vf;
    m[1] += (k * (yF - m[0]) + c * (vF - m[1])) * h; m[0] += m[1] * h; m[4] += (k * (yH - m[3]) + c * (vH - m[4])) * h; m[3] += m[4] * h; m[7] += (-60 * m[6] - 11 * m[7] - af) * h; m[6] += m[7] * h;
    this.oF = cl(m[0] - yF, -lim, lim); this.oH = cl(m[3] - yH, -lim, lim); this.oV = cl(m[6], -0.11, 0.11);
  }
  extras(dt, a, u, V, mv, P, G, sw) { // ears and tail: small independent life plus follow-through
    const R = this.R, q = R.q, I = this.i, c = this.c, t = this.t, dead = a === 'dead';
    if (I.eL >= 0) for (let k = 0; k < 2; k++) {
      const e = this.ear[k], sg = k ? -1 : 1; e.t -= dt; if (e.t < 0) { e.a = dead || a === 'sleep' ? 0 : 1; e.t = 0.8 + this.rnd() * (a === 'graze' || a === 'lie' ? 3 : 5.5); e.d = this.rnd() < 0.4 ? 1 : 0; e.h = (this.rnd() - 0.35) * 0.7; } e.a -= e.a * kd(e.d ? 15 : 4, dt); const flick = e.d ? Math.sin(Math.min(1, e.a) * PI) * 0.55 : 0;
      let turn = P[ET] + (e.d ? 0 : 0.0) + (e.h || 0) * (1 - mv) * (a === 'alert' || a === 'stomp' ? 0.15 : 0.8); if (R.drive.look && P[LK] > 0.5) { const o = cl((this.tyaw - this.lkY) * sg, -0.6, 0.9); turn += o; } const back = cl(P[EB] + G[EB] * mv + flick * 0.6 - cl(this.oF * (c.earL || 7) / this.HH, -0.45, 0.35), -0.4, 1.3); const kk = kd(16, dt); e.x += (back - e.x) * kk; e.y += (turn + flick * 0.7 - e.y) * kk; qYXZ(q, k ? I.eR : I.eL, (e.y + 0.55 * cl(e.x, 0, 1)) * sg, -e.x, -0.22 * cl(e.x, 0, 1) * sg);
    }
    if (I.t1 >= 0) {
      const T = this.tl, deer = c.fold === 'tuck', tu = P[TU] + G[TU], up = deer ? cl(tu, 0, 1) * c.tail[0] : tu * c.tail[0]; const flag = deer ? cl(tu, 0, 1) * mv * ss(4, 7, V) : 0; const y0 = P[TY] * (deer ? 0.7 : 1) + (deer ? flag * 0.55 * Math.sin(this.phi * TAU) : 0) - cl(this.om * c.tw, -0.7, 0.7) + (deer || c.plant ? 0 : 0.10 * mv * Math.sin(this.phi * TAU + 0.6)) + (sw > 0.5 ? 0.35 * sw * Math.sin(t * (this.sp_ === 'beaver' ? 2.2 : 5)) * (this.sp_ === 'beaver' ? 0.5 : 0.6) : 0);
      const ups = up, i1 = I.t1 * 3; const qk = this.act === 'tailslap' ? 3.5 : 1; const dr = (deer ? 0 : 1) * cl(this.oH * 9 / this.HH, -0.5, 0.5); T[0] += (ups + dr * 0.5 - T[0]) * kd((deer ? 14 : 10) * qk, dt); T[1] += (ups + dr * 0.9 - T[1]) * kd((deer ? 6 : 8) * qk, dt); T[2] += (ups + dr * 1.3 - T[2]) * kd((deer ? 4 : 6) * qk, dt); T[3] += (y0 - T[3]) * kd(10, dt); T[4] += (y0 - T[4]) * kd(6, dt); T[5] += (y0 - T[5]) * kd(4, dt);
      const ps = this.tps || (this.tps = [0, 0, 0]); ps[0] = T[0]; ps[1] = c.tail[1] * (T[1] / (c.tail[0] || 1)) + (T[1] - T[0]) * 0.7; ps[2] = c.tail[1] * 0.6 * (T[2] / (c.tail[0] || 1)) + (T[2] - T[1]) * 0.7;
      // joint by joint the tail comes to rest on the ground instead of passing through it
      const on = (1 - this.sw) * Math.cos(this.hr); let h = R.gp[I.pel * 3 + 1] + (this.tp.rest[i1 + 1] - this.j.pel[1]) * Math.cos(this.tP) - (this.tp.rest[i1 + 2] - this.j.pel[2]) * Math.sin(this.tP) - this.tG, ac = -this.tP; if (on > 0.02) for (let k = 0; k < this.ts.length; k++) { const [r0, l, w] = this.ts[k]; let al = r0 + ac - ps[k]; const lim = Math.asin(cl((h - w) / l, -0.45, 1)); if (al > lim && al < PI - 0.2) { ps[k] += (al - lim) * on; al = mix(al, lim, on); } ac -= ps[k]; h -= l * Math.sin(al); }
      qYX(q, I.t1, T[3] * 0.6, ps[0]); qYX(q, I.t2, T[4] * 0.8, ps[1]); if (I.t3 >= 0) qYX(q, I.t3, T[5] * 0.9, ps[2]);
    }
  }
}
