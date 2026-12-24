// Animator for the wallaby: sits up on its tail, creeps on forepaws, tail and hind feet when slow, and hops on both hind feet above a brisk walk.
// Joint angles are never blended: every hand and foot has a target (planted in the world, or carried with the body) and is solved with IK, so poses flow into each other.
import { PI, cl, mix, ss, kd, frac, bump, wrapA, wob, rng, qX, qYXZ, qmul, qcmul, qnlerp, vrot } from './rmath.js';
import { Limb, go, ease, motion, gaze, gnd, put, newFoot, liftOff, carry, land, footQ } from './kit.js';

export const HOP_ACTIONS = { wallaby: ['idle', 'graze', 'eat', 'drink', 'alert', 'stomp', 'call', 'lie', 'sleep', 'shake', 'hurt', 'dead'] };
// L: hop length = a + b * speed. S: ground covered during one push = a + b * speed, at most c. crawl: length of a creeping stride. hop / back: speeds at which it starts and stops hopping.
const HOPS = { wallaby: { L: [0.42, 0.26], S: [0.26, 0.075, 0.74], crawl: [0.30, 0.22], hop: 1.2, back: 0.95, bias: 0.07, look: [1.35, 0.7], w: 0.105, held: [0.054, 0.412, 0.186], tuck: [0.040, 0.474, 0.166], limp: [0.05, 0.385, 0.15] } };
const HY = 0, HZ = 1, PIT = 2, ROL = 3, YAW = 4, CH = 5, NT = 6, NY = 7, HT = 8, HD = 9, HR = 10, JAW = 11, EB = 12, ET = 13, LK = 14, TUCK = 15, TW = 16, XO = 17, N = 18;
const ONCE = { stomp: 0.62, call: 1.3, hurt: 0.5, shake: 1.3 }, v = [0, 0, 0], Q = new Float64Array(48), G9 = 9.81;

export class HopAnim {
  constructor(R, tp, species, o) {
    this.R = R; this.tp = tp; const c = this.c = HOPS[species] || HOPS.wallaby, J = tp.J, I = (s) => tp.idx[s]; this.can = new Set(HOP_ACTIONS[species] || HOP_ACTIONS.wallaby);
    this.rnd = rng((o.seed ?? Math.floor(Math.random() * 1e6)) + 1); this.sd = this.rnd() * 50;
    this.i = { body: I('body'), belly: I('belly'), ch: I('chest'), n1: I('neck1'), n2: I('neck2'), head: I('head'), jaw: I('jaw'), eL: I('earL'), eR: I('earR') };
    this.b0 = J('body'); this.c0 = J('chest'); this.H = tp.ex.height;
    const hx = tp.ex.hind;
    this.hind = [0, 1].map((k) => { const s = k ? 'R' : 'L', a = J('foot' + s), t = J('toe' + s); return { b: [I('fem' + s), I('tib' + s), I('foot' + s), I('toe' + s)], r: J('fem' + s), of: [a[0] - t[0], a[1], a[2] - t[2]], by: t[1], L: new Limb(J('fem' + s), J('tib' + s), a) }; }); for (const g of this.hind) g.L.mn = Math.max(g.L.mn, 0.40 * g.L.mx); // folded further, the knee would stick out of the back
    this.arm = [0, 1].map((k) => { const s = k ? 'R' : 'L'; return { b: [I('arm' + s), I('fore' + s), I('hand' + s)], r: J('arm' + s), L: new Limb(J('arm' + s), J('fore' + s), J('hand' + s)) }; }); for (const g of this.arm) g.L.soft = 0.10;
    // tail: rest slope below the horizontal and length of every segment
    const te = tp.tailEnd, pt = [1, 2, 3, 4, 5].map((k) => J('tail' + k)); pt.push([0, te[1], te[2]]); this.t = this.rnd() * 60; this.tb = [1, 2, 3, 4, 5].map((k) => I('tail' + k)); this.t1 = pt[0]; this.tr = []; this.tl = []; for (let k = 0; k < 5; k++) { const y = pt[k][1] - pt[k + 1][1], z = pt[k][2] - pt[k + 1][2]; this.tr.push(Math.atan2(y, z)); this.tl.push(Math.hypot(y, z)); } this.t4 = pt[3][1]; this.ta = this.tr.slice(); this.ty = [0, 0, 0, 0, 0]; this.tk = 1;
    this.hf = [hx[0], hx[1]];
    { // forepaws on the ground: the smallest forward tilt at which the arms reach
      const a = this.arm[0], reach = 0.90 * a.L.mx + 0.02, hy = this.b0[1] - 0.01, cb = 0.80; let th = 0.4, y = 9, z = 0; for (; th < 1.7 && y > reach; th += 0.01) { const y1 = this.c0[1] - this.b0[1], z1 = this.c0[2] - this.b0[2], y2 = a.r[1] - this.c0[1], z2 = a.r[2] - this.c0[2], q = th + cb; y = hy + y1 * Math.cos(th) - z1 * Math.sin(th) + y2 * Math.cos(q) - z2 * Math.sin(q); z = this.b0[2] + y1 * Math.sin(th) + z1 * Math.cos(th) + y2 * Math.sin(q) + z2 * Math.cos(q); } this.dn = { th, cb, z }; }
    this.P = new Float64Array(N); this.T = new Float64Array(N);
    this.ft = [0, 1, 2, 3].map((k) => ({ ...newFoot(), w: k < 2 ? 1 : 0 }));
    this.at = 0; this.act = 'idle'; this.ready = false; this.sp = 0; this.mode = 0; this.hw = this.cw = 0; this.phi = 0; this.air = false; this.hs = 0; this.tf = 0.25; this.vx = this.vz = this.om = 0; this.wg = 0; this.lw = 0; this.dd = 0; this.hr = 0; this.hv = 0; this.trim = 0; this.fired = 0; this.cool = 0; this.osc = 0; this.jump = 0; this.bob = this.res = 0;
    this.lkY = this.lkP = this.lvY = this.lvP = 0; this.gl = { y: 0, p: 0, t: 0 }; this.ear = [{ a: 0, t: 1 + this.rnd() * 3, x: 0, y: 0 }, { a: 0, t: 2 + this.rnd() * 3, x: 0, y: 0 }]; this.br = 0; this.ex = 0; this.blink = 3; this.shut = false; this.side = this.rnd() < 0.5 ? 1 : -1; this.mo = tp.ex.mouth; const n1 = J('neck1'); this.nl = Math.hypot(this.mo[1] - n1[1], this.mo[2] - n1[2]);
  }
  reset() { this.ready = false; }

  update(dt) {
    const R = this.R, d = R.drive, c = this.c, P = this.P, T = this.T, s = R.scale, u = cl(d.urgency || 0, 0, 1), H = this.H, ft = this.ft, sd = this.sd; motion(this, dt); this.t += dt; const t = this.t, py = R.root.position.y;
    let a = d.action || 'idle'; { const o = ONCE[this.act]; if (o && a !== this.act && this.at + dt < o && !ONCE[a] && a !== 'dead') a = this.act; } if (!this.can.has(a)) a = a === 'howl' || a === 'growl' || a === 'rear' || a === 'bluff' ? 'alert' : a === 'sniff' ? 'graze' : 'idle';
    if (a !== this.act) { this.act = a; this.at = 0; this.fired = 0; if (a === 'dead') { this.hr = this.hv = 0; } } else this.at += dt; const at = this.at, dead = a === 'dead', low = a === 'lie' || a === 'sleep', down = a === 'graze' || a === 'eat' || a === 'drink';
    this.lw = go(this.lw, low ? 1 : 0, dt / 0.9); this.dd = dead ? Math.min(1, this.dd + dt / 0.55) : go(this.dd, 0, dt * 1.2); R.canMove = !dead && this.lw < 0.25 && this.dd < 0.1;
    // --- speed, and which way of moving
    const want = R.canMove ? Math.abs(d.speed || 0) / s : 0, dir = (d.speed || 0) < 0 ? -1 : 1; this.sp += (want - this.sp) * kd(want > this.sp ? 9 : 11, dt); if (want === 0 && this.sp < 0.02) this.sp = 0; const V = this.sp, m0 = this.mode; let m = m0; const hsw = ft[0].sw || ft[1].sw, psw = ft[2].sw || ft[3].sw;
    const St = Math.min(c.S[0] + c.S[1] * V, c.S[2]), L = c.L[0] + c.L[1] * V, b = this.b0[2] + c.bias;
    if (m === 2) { if (!this.air && V < c.back) { m = V > 0.05 ? 1 : 0; this.phi = 0.43; } }
    else if (!hsw && (V > c.hop || (a === 'stomp' && at > 0.08 && !this.fired && V < 0.05))) { m = 2; this.air = false; this.jump = V > c.hop ? 0 : 1; const f = ft[0], dx = (f.x - R.root.position.x) / s, dz = (f.z - R.root.position.z) / s; this.hs = this.jump ? 0.35 : cl(0.5 - (dx * this.sh + dz * this.ch - b) / St, 0.05, 0.6); }
    else if (m === 1 && V < 0.04 && !hsw && !psw) m = 0; else if (m === 0 && V > 0.05 && !hsw) { m = 1; this.phi = 0.43; }
    this.mode = m; this.hw += ((m === 2 ? 1 : 0) - this.hw) * kd(m === 2 ? 11 : 7, dt); this.cw += ((m === 1 ? 1 : 0) - this.cw) * kd(6, dt); const hw = this.hw, cw = this.cw; this.ex += ((m === 2 ? cl(V / 8, 0.3, 1) : 0) - this.ex) * kd(m === 2 ? 0.12 : 0.06, dt);
    gaze(this, dt, u, c.look, a === 'alert' ? 0.7 : 1);
    // --- pose
    T.fill(0); const w1 = wob(t * 0.5, sd), w2 = wob(t * 0.8, sd + 9), still = 1 - Math.max(hw, cw), D = this.dn; let rate = 6, jawK = 14, paws = m === 1 ? 1 : 0, dn = 0;
    T[LK] = 0.85; T[EB] = 0.04; T[XO] = 0.006 * w1 * still; T[ROL] = 0.012 * w1 * still; T[PIT] = 0.02 * w2 * still; T[TW] = 0.10 * wob(t * 0.6, sd + 3) * still;
    if (m === 1) { T[PIT] = D.th * 0.97; T[CH] = D.cb; T[HY] = -0.01; T[HZ] = 0; T[NT] = 1.05; T[HT] = 0.16; rate = 5.5; }
    if (m === 2 && !this.jump) { T[PIT] = Math.min(0.30 + 0.036 * V, 0.66); T[HY] = 0.022 + 0.004 * V * 0.5; T[NT] = 0.26 + 0.02 * V; T[HT] = 0.04; T[EB] = 0.10 + 0.035 * V; T[TUCK] = 1; rate = 7; }
    switch (a) {
      case 'graze': case 'eat': case 'drink': { if (m === 2) break; dn = 1; paws = 1; T[PIT] = D.th; T[CH] = D.cb; T[HY] = -0.01; T[HZ] = 0; T[NT] = 2.0; T[HT] = a === 'drink' ? 0.80 : 0.98; T[LK] = 0; T[HD] = (a === 'drink' ? 0 : 0.26) * wob(t * 0.45, sd + 1); T[HT] += a === 'drink' ? 0 : 0.05 * Math.sin(t * 5.4) * bump(frac(t * 0.31)); T[JAW] = a === 'drink' ? 0.05 + 0.08 * Math.max(0, Math.sin(t * 19)) : 0.11 * (0.5 + 0.5 * Math.sin(t * 13)); T[EB] = 0.08; rate = 3.6; break; }
      case 'alert': { if (m) break; T[PIT] = -0.20; T[HY] = 0.045; T[HZ] = 0.012; T[NT] = -0.10; T[HT] = -0.04; T[LK] = 1; T[EB] = -0.12; T[ET] = -0.3; T[XO] = T[ROL] = 0; T[TUCK] = 0.35; rate = 8; break; }
      case 'stomp': { if (m === 1) break; T[PIT] = -0.05; T[HY] = m === 2 && !this.air ? -0.035 : 0.02; T[LK] = 1; T[EB] = -0.1; T[ET] = -0.3; rate = 14; break; }
      case 'call': { const q = frac(at / 1.9) * 1.9, up = ss(0, 0.2, q) * (1 - ss(0.75, 1.15, q)); T[NT] = -0.12 * up; T[HT] = -0.30 * up; T[JAW] = 0.42 * up; T[EB] = 0.25 * up; T[LK] = 0.6; T[PIT] -= 0.06 * up; rate = 11; const n = Math.floor(at / 1.9); if (q > 0.14 && this.fired <= n) { this.fired = n + 1; R.emit('call'); } break; }
      case 'lie': { T[PIT] = 0.62; T[CH] = 0.10; T[HY] = -0.155; T[HZ] = 0.075; T[NT] = 0.42; T[HT] = 0.02; T[LK] = 0.9; T[TUCK] = 0.5; paws = this.lw > 0.35 ? 1 : 0; rate = 3.6; T[JAW] = 0.045 * (0.5 + 0.5 * Math.sin(t * 9)) * ss(0.2, 0.6, wob(t * 0.13, sd) + 0.4); break; }
      case 'sleep': { T[PIT] = 0.66; T[CH] = 0.24; T[HY] = -0.160; T[HZ] = 0.075; T[NT] = 1.75; T[HT] = 0.42; T[HD] = 0.35 * this.side; T[NY] = 0.4 * this.side; T[LK] = 0; T[EB] = 0.75; T[TUCK] = 0.5; paws = this.lw > 0.35 ? 1 : 0; rate = 2.6; break; }
      case 'shake': { const q = frac(at / 1.8) * 1.8, e = ss(0, 0.12, q) * (1 - ss(0.9, 1.25, q)), o = Math.sin(q * 34); T[ROL] = 0.16 * e * o; T[HR] = -0.5 * e * Math.sin(q * 34 + 1.1); T[EB] = 0.4 * e; T[TUCK] = 0.6 * e; T[LK] = 0; T[TW] = 0.3 * e * o; rate = 34; const n = Math.floor(at / 1.8); if (q > 0.1 && this.fired <= n) { this.fired = n + 1; R.emit('shake'); } break; }
      case 'hurt': { const e = Math.exp(-at * 5) * Math.min(1, at * 22), l = ss(0.2, 0.8, at) * (m ? 0 : 1); T[HY] -= 0.07 * e + 0.03 * l; T[ROL] = 0.20 * this.side * e; T[YAW] = 0.18 * this.side * e; T[PIT] += 0.22 * e + 0.16 * l; T[NT] += -0.30 * e + 0.15 * l; T[HT] = -0.35 * e + 0.10 * l; T[JAW] = 0.5 * e; T[EB] = 0.7; T[TUCK] = 0.6; rate = at < 0.4 ? 22 : 6; if (!this.fired) { this.fired = 1; R.emit('hurt'); } break; }
      case 'dead': { T[HY] = -0.13; T[PIT] = 0.35; T[NT] = 0.62; T[HT] = 0.42; T[LK] = 0; T[EB] = 0.45; T[JAW] = 0.09; T[TUCK] = 0; rate = 5; break; }
      default:
    }
    if (u > 0 && a === 'idle' && !m) { T[EB] -= 0.1 * u; T[ET] -= 0.2 * u; T[PIT] -= 0.08 * u; T[HY] += 0.02 * u; }
    if (!dn && !(a === 'sleep' && this.lw > 0.8)) this.trim -= this.trim * kd(3.5, dt);
    for (let k = 0; k < N; k++) { let e = (T[k] - P[k]) * kd(k === JAW ? jawK : k === EB || k === ET ? Math.max(rate, 9) : k === LK ? 5 : SLEW[k] ? Math.min(rate, 12) : rate, dt); if (SLEW[k]) e = cl(e, -SLEW[k] * dt, SLEW[k] * dt); P[k] += e; }
    // --- ground under the hips
    { const g = gnd(this, 0, 0.03) * s + py; if (!this.ready) { this.wg = g; for (let k = 0; k < 4; k++) { const f = ft[k], n = k & 1 ? -1 : 1; put(this, f, k < 2 ? this.hf[0] * n : 0.05 * n, k < 2 ? this.hf[1] : D.z + 0.02); land(R, f, H); f.p = 0; f.w = k < 2 ? 1 : paws; } this.mode = m = 0; this.air = false; this.vx = this.vz = this.om = 0; this.ready = true; } else this.wg += (g - this.wg) * kd(14, dt); }
    const gH = (this.wg - py) / s; let bob = 0, osc = 0, rk = 0;
    // --- feet
    this.cool -= dt;
    if (m === 2) {
      const g = G9 / s; if (!this.air) { // push
        const tc = St / Math.max(V, 0.6); this.hs += dt / (this.jump ? 0.16 : tc); const q = Math.min(1, this.hs), tf = this.jump ? 0.17 : cl((L - St) / Math.max(V, 0.6), 0.15, 0.33), A = Math.min(0.078, g * tf * 0.5 * (this.jump ? 0.1 : tc) / PI); bob = -A * Math.sin(PI * q); osc = Math.cos(PI * q); const off = this.jump ? 0.35 : 1.08; for (let k = 0; k < 2; k++) ft[k].p = 0.05 + (off - 0.05) * Math.pow(ss(0.28, 1.04, q), 1.15); if (this.hs >= 1) { this.air = true; this.hs = 0; this.tf = tf; for (let k = 0; k < 2; k++) liftOff(ft[k], tf, this.jump ? 0.05 : 0.10 + 0.010 * V); } }
      else { this.hs += dt / this.tf; const q = Math.min(1, this.hs), Tr = (1 - q) * this.tf, h = g * this.tf * this.tf / 8; bob = 4 * h * q * (1 - q); osc = -Math.cos(PI * q); const e = this.jump ? q : mix(q, q * q * (3 - 2 * q), 0.55), up = Math.pow(Math.sin(PI * Math.pow(q, 0.82)), 0.9);
        for (let k = 0; k < 2; k++) { const f = ft[k], n = k ? -1 : 1; carry(this, f, this.hf[0] * n * 0.82, this.jump ? this.hf[1] : (V > 0.3 ? dir * St * 0.5 : 0) + b + (k ? -0.018 : 0.018), Tr, e, up * (1 + 2.6 * h)); f.p = this.jump ? 0.35 * (1 - q) : mix(mix(f.p0, 0.98, ss(0, 0.2, q)), 0.03, ss(0.30, 0.95, q)); }
        if (this.hs >= 1) { this.air = false; this.hs = 0; for (let k = 0; k < 2; k++) { land(R, ft[k], H); ft[k].p = 0.03; } R.emit(this.jump ? 'stomp' : 'step', 0); if (this.jump) { this.fired = 1; this.mode = m = 0; this.jump = 0; } else R.emit('step', 1); } }
    } else {
      let err = 0; if (m === 1) { const Lc = c.crawl[0] + c.crawl[1] * V, f0 = Math.max(V / Lc, hsw || psw ? 1.1 : 0); this.phi = frac(this.phi + f0 * dt);
        for (let k = 0; k < 4; k++) { const f = ft[k], n = k & 1 ? -1 : 1, psi = frac(this.phi - (k < 2 ? 0 : 0.5) + (k & 1 ? 0.045 : 0)); if (!f.sw && psi < 0.12) { if (k > 1 && f.w < 0.05) { put(this, f, 0.05 * n, D.z + 0.02); f.y = R.ground(f.x, f.z); } liftOff(f, 0.4, k < 2 ? 0.03 : 0.045); } if (f.sw) { const q = Math.min(1, Math.max(f.s, psi < 0.75 ? psi / 0.40 : 1)); f.s = q; const e = q * q * (3 - 2 * q); carry(this, f, (k < 2 ? this.hf[0] : 0.052) * n, (k < 2 ? this.hf[1] - 0.01 : D.z + 0.03) + dir * 0.3 * Lc, (1 - q) * 0.4 / Math.max(f0, 0.5), e, Math.sin(PI * Math.pow(q, 0.85))); f.p = k < 2 ? mix(f.p0, 0.42, ss(0, 0.25, q)) * (1 - ss(0.35, 0.95, q)) : bump(q); if (q >= 1) { land(R, f, H); f.p = 0; R.emit('step', k); } } else f.p += cl((k < 2 ? 0.45 : 0.25) * ss(0.78, 1.0, psi) - f.p, -9 * dt, 9 * dt); }
        const q = this.phi; rk = Math.sin(PI * cl(q / 0.42, 0, 1)); osc = -Math.sin(PI * cl((q - 0.48) / 0.44, 0, 1)); }
      else for (let k = 0; k < 4; k++) { // standing: shuffle back under the body in one small hop, forepaws one at a time
        const f = ft[k], n = k & 1 ? -1 : 1, hx = (k < 2 ? this.hf[0] : 0.05) * n, hz = k < 2 ? this.hf[1] : D.z + 0.02; if (f.sw) { f.s = Math.min(1, f.s + dt / f.T); const q = f.s; carry(this, f, hx, hz, (1 - q) * f.T, ease(q), Math.sin(PI * q)); f.p = f.p0 * (1 - q) + 0.45 * bump(q); if (q >= 1) { land(R, f, H); f.p = 0; R.emit('step', k); } continue; }
        f.p += (0 - f.p) * kd(9, dt); if (k > 1 && f.w < 0.02) { put(this, f, hx, hz); f.y = R.ground(f.x, f.z); continue; } const dx = (f.x - R.root.position.x) / s, dz = (f.z - R.root.position.z) / s, ex = dx * this.ch - dz * this.sh - hx, ez = dx * this.sh + dz * this.ch - hz, e = Math.sqrt(ex * ex + ez * ez) + Math.abs(wrapA(f.yaw - this.hd)) * 0.09; if (k < 2) err = Math.max(err, e); else if (e > 0.055 && !dead && !ft[5 - k].sw && !hsw && this.cool <= 0) { liftOff(f, 0.24, 0.03); this.cool = 0.16; } }
      if (m === 0 && err > 0.05 && !hsw && !psw && this.cool <= 0 && !dead && this.lw < 0.6) { const T_ = 0.24, l = cl(0.02 + err * 0.25, 0.03, 0.08); liftOff(ft[0], T_, l); liftOff(ft[1], T_ * 1.06, l); this.cool = 0.34; }
      if (m === 0 && ft[0].sw) bob = 0.035 * Math.sin(PI * ft[0].s) * (1 - this.lw);
    }
    for (let k = 2; k < 4; k++) { const f = ft[k], n = k & 1 ? -1 : 1, to = paws && !(m === 2) && this.dd < 0.2 ? 1 : 0; if (to && f.w < 0.02 && !f.sw) { put(this, f, 0.05 * n, D.z + 0.02); land(R, f, H); f.p = 0; } f.w += (to - f.w) * kd(to ? 6.5 : 9, dt); if (m !== 1 && !to) f.sw = false; }
    if (m0 !== this.mode) this.res += this.bob - bob; this.bob = bob; this.res -= this.res * kd(11, dt); bob += this.res; // no jump in height when the way of moving changes
    // --- body
    const { q, lp, gq, gp, sc } = R, I = this.i, B = I.body, b0 = this.b0, c0 = this.c0; this.osc += (osc - this.osc) * kd(30, dt); const am = 0.075 + 0.004 * V; let hy = b0[1] + P[HY] + gH + bob + (cw > 0.01 ? cw * 0.034 * rk : 0), th = P[PIT] - (d.pitch || 0) + hw * am * this.osc * (this.jump ? 0.2 : 1) + (m === 1 ? 0.07 * osc : 0);
    if (paws) { const gf = gnd(this, 0, D.z); this.sl = (this.sl || 0) + (cl((gH - gf) / 0.42, -0.5, 0.5) - (this.sl || 0)) * kd(8, dt); } else this.sl = (this.sl || 0) * (1 - kd(8, dt)); th += this.sl;
    const lean = -Math.atan(V * this.om / G9) * 0.7 * Math.max(hw, cw), roll = P[ROL] + (d.roll || 0) + lean, yaw = P[YAW] + (m === 1 ? 0.05 * Math.sin(this.phi * 6.283) : 0), xo = P[XO], zo = P[HZ];
    qYXZ(q, B, yaw, th, roll); lp[B * 3] = xo; lp[B * 3 + 1] = hy; lp[B * 3 + 2] = b0[2] + zo; R.fk(B); const ddn = this.dd * this.side, thC = th + P[CH] + hw * 0.05 * this.osc; qX(q, I.ch, thC - th); if (this.dd > 0) { qYXZ(q, I.ch, 0, thC - th, 0.20 * ddn); } R.fk(I.ch);
    this.br += dt * (1.9 + 4.2 * this.ex) * (a === 'sleep' ? 0.55 : 1); if (I.belly >= 0) sc[I.belly] = dead ? 1 : 1 + (0.014 + 0.024 * this.ex) * Math.sin(this.br);
    // --- hind legs
    const pl = ss(0, 1, this.dd);
    for (let k = 0; k < 2; k++) {
      const f = ft[k], g = this.hind[k], n = k ? -1 : 1; footQ(this, f, Q, 0); qX(Q, 3, f.p); qmul(Q, 4, Q, 2, Q, 3); vrot(v, Q, 4, g.of[0], g.of[1] - g.by, g.of[2]); const wx = (f.x - R.root.position.x) / s, wz = (f.z - R.root.position.z) / s; let tx = wx * this.ch - wz * this.sh + v[0], ty = (f.y - py) / s + g.by + v[1], tz = wx * this.sh + wz * this.ch + v[2];
      if (pl > 0) { const lowS = n === -this.side, x = -this.side * (lowS ? 0.080 : 0.030); vrot(v, gq, B, x, -0.265 + 0.02 * k, 0.10 + 0.05 * k); tx = mix(tx, gp[B * 3] + v[0], pl); ty = mix(ty, gp[B * 3 + 1] + v[1], pl); tz = mix(tz, gp[B * 3 + 2] + v[2], pl); qX(Q, 5, 0.75); qmul(Q, 6, gq, B, Q, 5); qnlerp(Q, 4, Q, 6, pl); }
      vrot(v, gq, B, g.r[0] - b0[0], g.r[1] - b0[1], g.r[2] - b0[2]); const sx = gp[B * 3] + v[0], sy = gp[B * 3 + 1] + v[1], sz = gp[B * 3 + 2] + v[2]; g.L.solve(QL, sx, sy, sz, tx, ty, tz, 0.22 * n, 0, 1); const [i0, i1, i2, i3] = g.b; qcmul(q, i0, gq, B, QL, 0); qcmul(q, i1, QL, 0, QL, 1); qcmul(q, i2, QL, 1, Q, 4); f.zo = f.sw ? f.zo + (0.35 - f.zo) * kd(16, dt) : 1; qX(q, i3, -f.zo * Math.max(0, f.p) * (1 - pl) - 0.25 * pl); // toes stay flat until the foot leaves the ground
    }
    // --- arms
    for (let k = 0; k < 2; k++) {
      const f = ft[k + 2], g = this.arm[k], n = k ? -1 : 1, w = ease(cl(f.w, 0, 1)), tk = cl(P[TUCK], 0, 1), C = I.ch, h = c.held, tu = c.tuck, li = c.limp; const lx = mix(mix(h[0], tu[0], tk), li[0] * 0.6, pl) * n - (pl > 0 ? this.side * 0.03 * pl : 0), ly = mix(mix(h[1], tu[1], tk), li[1], pl) + 0.006 * wob(t * 0.9, sd + k * 4) * still - hw * 0.012 * this.osc, lz = mix(mix(h[2], tu[2], tk), li[2], pl) + 0.006 * wob(t * 0.7, sd + 2 + k * 4) * still;
      vrot(v, gq, C, lx - c0[0], ly - c0[1], lz - c0[2]); let tx = gp[C * 3] + v[0], ty = gp[C * 3 + 1] + v[1], tz = gp[C * 3 + 2] + v[2];
      vrot(v, gq, C, 0.30 * n, -0.4, -0.9); let px = v[0], pz = v[2], pY = v[1];
      if (w > 0) { const wx = (f.x - R.root.position.x) / s, wz = (f.z - R.root.position.z) / s; tx = mix(tx, wx * this.ch - wz * this.sh, w); ty = mix(ty, (f.y - py) / s + 0.021 + 0.02 * f.p, w); tz = mix(tz, wx * this.sh + wz * this.ch - 0.010, w); px = mix(px, 0.28 * n, w); pY = mix(pY, 0.15, w); pz = mix(pz, -1, w); }
      vrot(v, gq, C, g.r[0] - c0[0], g.r[1] - c0[1], g.r[2] - c0[2]); g.L.solve(QL, gp[C * 3] + v[0], gp[C * 3 + 1] + v[1], gp[C * 3 + 2] + v[2], tx, ty, tz, px, pY, pz); const [i0, i1, i2] = g.b; qcmul(q, i0, gq, C, QL, 0); qcmul(q, i1, QL, 0, QL, 1); qX(q, i2, 0.55 * tk + 0.25 * pl); if (w > 0) { footQ(this, f, Q, 0); qX(Q, 3, -0.74 + 0.95 * f.p); qmul(Q, 4, Q, 2, Q, 3); qcmul(Q, 5, QL, 1, Q, 4); qnlerp(q, i2, Q, 5, w); }
    }
    // --- neck and head: absolute angles, so the gaze stays level whatever the body does
    const lk = P[LK] * (1 - this.dd), ny = P[NY] + this.lkY * lk + cl(this.om * 0.30, -0.45, 0.45) * Math.max(hw, cw), nt = P[NT] + this.trim + this.lkP * lk * 0.3 + hw * 0.05 * this.osc, bl = this.side * this.dd;
    qYXZ(Q, 0, ny * 0.30, mix(thC, nt, 0.50), 0.26 * bl); qcmul(q, I.n1, gq, I.ch, Q, 0); R.fk(I.n1); qYXZ(Q, 0, ny * 0.62, nt, 0.30 * bl); qcmul(q, I.n2, gq, I.n1, Q, 0); R.fk(I.n2); qYXZ(Q, 0, ny + P[HD], P[HT] + this.lkP * lk, P[HR] + 0.12 * bl); qcmul(q, I.head, gq, I.n2, Q, 0); R.fk(I.head); qX(q, I.jaw, Math.max(0, P[JAW]));
    if ((dn || (a === 'sleep' && this.lw > 0.8)) && dt > 0 && P[NT] > 1.2) { const e = I.head, r = this.tp.rest; vrot(v, gq, e, this.mo[0] - r[e * 3], this.mo[1] - r[e * 3 + 1], this.mo[2] - r[e * 3 + 2]); const my = gp[e * 3 + 1] + v[1], gy = d.waterY != null && a === 'drink' ? (d.waterY - py) / s - 0.003 : gnd(this, gp[e * 3] + v[0], gp[e * 3 + 2] + v[2]); this.trim = cl(this.trim + cl((my - gy - (dn ? 0.010 : 0.030)) / this.nl, -0.5, 0.5) * 7 * dt, -0.9, 0.7); }
    this.tailPose(dt, th, hy, zo, gH, V, a, pl);
    // --- toppling over: the finished pose is turned about its long axis and laid on its flank
    if (this.dd > 0) {
      if (dead) { if (this.dd > 0.35) this.hv += (cl(G9 / (0.55 * H), 10, 60) * Math.sin(this.hr) + 3.4) * dt; this.hr += this.hv * dt; if (this.hr > 1.54) { if (this.hv > 0.8 && !this.fired) { this.fired = 1; R.emit('fall'); } this.hr = 1.54; this.hv *= -0.13; } } else { this.hr = go(this.hr, 0, dt * 2.6); this.hv = 0; }
      const r = this.hr, h = hy - gH; qYXZ(Q, 0, 0, 0, r * this.side); qmul(Q, 1, Q, 0, q, B); for (let k = 0; k < 4; k++) q[B * 4 + k] = Q[4 + k]; lp[B * 3 + 1] = gH + Math.sqrt((h * Math.cos(r)) ** 2 + (c.w * Math.sin(r)) ** 2); for (const k of [B, I.ch, I.n1, I.n2, I.head]) R.fk(k);
    }
    this.blink -= dt; if (this.blink < 0) this.blink = 2 + this.rnd() * 6; this.shut = a === 'sleep' ? this.lw > 0.9 : !dead && this.blink < 0.11; this.ears(dt, a, u);
  }
  // Tail: lies on the ground behind a sitting or creeping animal (its slope is solved from the height of its root) and swings against the legs in a hop.
  tailPose(dt, th, hy, zo, gH, V, a, pl) {
    const R = this.R, q = R.q, b0 = this.b0, t1 = this.t1, l = this.tl, r = this.tr, A = this.ta, hw = this.hw * (this.jump ? 0.15 : 1), y1 = t1[1] - b0[1], z1 = t1[2] - b0[2], yb = hy - gH + y1 * Math.cos(th) - z1 * Math.sin(th), need = yb - this.t4; let k = this.tk;
    for (let i = 0; i < 3; i++) { let S = -need, D = 0; for (let j = 0; j < 3; j++) { const x = k < 1 ? r[j] * k : mix(r[j], TS[j], k - 1); S += l[j] * Math.sin(x); D += l[j] * (k < 1 ? r[j] : TS[j] - r[j]) * Math.cos(x); } k = cl(k - S / Math.max(0.03, D), -0.5, 2.1); } this.tk = k; // k: 0 level, 1 as modelled, 2 hanging from a raised rump
    const amp = 0.22 + 0.012 * V, o = this.osc, lag = 0.5; let tip = yb; const fr = TF; for (let j = 0; j < 5; j++) { const c_ = mix(k < 1 ? r[j] * k : mix(r[j], TS[j], k - 1), TR[j] - o * amp * (1 + 0.16 * j), hw), f = kd(j === 0 ? 40 : mix(30, 16 - 2 * j, hw), dt); void lag; A[j] += (c_ - A[j]) * f; fr[j] = A[j]; tip -= l[j] * Math.sin(A[j]); }
    if (tip < 0.012) { const e = (0.012 - tip) / 0.75; for (let j = 0; j < 5; j++) fr[j] -= e * (0.6 + 0.2 * j) * hw; }
    const yw = R.anim ? this.P[TW] : 0, tn = -this.om * 0.10; let p = this.i.body; for (let j = 0; j < 5; j++) { const to = yw * (0.3 + 0.35 * j) + tn * (0.5 + j * 0.6), e = pl * this.side * (j < 2 ? -0.24 : j === 2 ? -0.16 : j === 3 ? -0.04 : 0); this.ty[j] += (to - this.ty[j]) * kd(9 - j, dt); qYXZ(Q, 0, this.ty[j] * (1 - pl) + this.P[YAW] - e, r[j] - mix(fr[j], TD[j], pl), 0); qcmul(q, this.tb[j], R.gq, p, Q, 0); p = this.tb[j]; R.fk(p); }
  }
  ears(dt, a, u) {
    const R = this.R, P = this.P, I = this.i, dead = a === 'dead'; for (let k = 0; k < 2; k++) {
      const e = this.ear[k], n = k ? -1 : 1; e.t -= dt; if (e.t < 0) { e.a = dead || a === 'sleep' ? 0 : 1; e.t = 0.7 + this.rnd() * 3.6; e.d = this.rnd() < 0.35 ? 1 : 0; e.h = (this.rnd() - 0.35) * 0.9; } e.a -= e.a * kd(e.d ? 15 : 4, dt); const fl = e.d ? Math.sin(Math.min(1, e.a) * PI) * 0.5 : 0; let turn = P[ET] + (e.h || 0) * (1 - this.hw) * (a === 'alert' ? 0.2 : 0.8); if (R.drive.look && P[LK] > 0.5) turn += cl((this.tyaw - this.lkY) * n, -0.6, 0.9);
      const back = cl(P[EB] + fl * 0.5, -0.25, 1.2) + this.hw * 0.05 * this.osc, kk = kd(16, dt); e.x += (back - e.x) * kk; e.y += (turn + fl * 0.7 - e.y) * kk; qYXZ(R.q, k ? I.eR : I.eL, (e.y + 0.5 * cl(e.x, 0, 1)) * n, -e.x, -0.2 * cl(e.x, 0, 1) * n); } void u;
  }
}
const SLEW = [1.3, 0.8, 5.5, 0, 0, 5, 7.5, 0, 6, 0, 0, 0, 0, 0, 0, 5, 0, 0]; // fastest change per second of the big posture channels
const QL = new Float64Array(8), TF = [0, 0, 0, 0, 0], TS = [0.88, 1.15, 0.72, 0.16, 0.02], TR = [-0.06, 0.03, 0.12, 0.18, 0.20], TD = [0.55, 0.28, 0.02, -0.10, -0.18]; // tail slopes: carried in a hop, limp
