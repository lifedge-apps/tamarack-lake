// Animator for the snake. The state is the lie of the body itself: 25 points on the ground, in the world. The head crawls like a small vehicle that cannot turn tighter than a snake bends, and every joint behind it slides along the track it leaves.
// Moving, the head weaves about the line ahead of the root; at rest it crawls into a loose coil round the root. Where the body crosses itself the front part lies on top.
// The front third can leave the ground: raised in an S, or thrown forward in a strike.
import { PI, TAU, cl, mix, ss, kd, wrapA, wob, rng, qX, qYXZ, qcmul } from './rmath.js';
import { go, ease, motion, gaze } from './kit.js';

export const SNAKE_ACTIONS = { snake: ['idle', 'lie', 'sleep', 'alert', 'rear', 'strike', 'hurt', 'dead'] };
const K = 24, BASE = 8, M = 360, ONCE = { strike: 0.66, hurt: 0.5 }, Q = new Float64Array(4);
// slope and sideways bend of the eight segments of the front third, from the head backwards
const REAR = [-0.08, 0.02, 0.38, 0.92, 1.42, 1.48, 1.00, 0.45], SIDE = [0, -0.18, -0.40, -0.25, 0.25, 0.55, 0.35, 0], LONG = [-0.04, 0.02, 0.08, 0.15, 0.22, 0.30, 0.34, 0.28], LOW = [0.02, 0.12, 0.30, 0.34, 0.22, 0.08, 0, 0], REST = [0.05, 0.20, 0.05, 0, 0, 0, 0, 0], TURN = [1, 1, 1, 1, 1, 1, 0.74, 0.38]; // TURN: how much of the turn from the lie of the body to the enemy each raised segment has made
const AHEAD = 0.44, LEAD = 0.05, WAVE = 0.46, BEND = 11.5, IN = 0.108, GAP = 0.0084, WIND = 11.2, THROW = 0.40, EX = 0.02; // head ahead of the root; look-ahead of the steering; wavelength; tightest curve (1/m); coil: inner radius, growth per radian, radians; slide of the body in a strike and spacing of its path

export class SnakeAnim {
  constructor(R, tp, species, o) {
    this.R = R; this.tp = tp; const I = (s) => tp.idx[s], F = (n) => new Float64Array(n); this.can = new Set(SNAKE_ACTIONS[species] || SNAKE_ACTIONS.snake); this.rnd = rng((o.seed ?? Math.floor(Math.random() * 1e6)) + 1); this.sd = this.rnd() * 50; this.side = this.rnd() < 0.5 ? 1 : -1; this.b = Array.from({ length: K }, (_, k) => I('s' + k)); this.hd_ = I('head'); this.jw = I('jaw'); this.tn = I('tongue');
    this.l = tp.J('s0')[2] - tp.J('s1')[2]; for (let k = 1; k < K; k++) { const i = this.b[k] * 3; R.lp[i] = R.lp[i + 1] = 0; R.lp[i + 2] = -this.l; } this.rad = tp.ex.rad || new Array(K + 1).fill(0.018);
    this.X = F(K + 1); this.Z = F(K + 1); this.gx = F(K + 1); this.gz = F(K + 1); this.Y = F(K + 1); this.G = F(K + 1); this.L = F(K + 1); this.ux = F(K + 1).fill(1e9); this.uz = F(K + 1); // where the body lies; what is shown; heights, ground under them, lift over other coils; places G was read at
    this.el = F(BASE); this.yw = F(BASE); this.dy = F(BASE); this.TX = F(M); this.TZ = F(M); this.o1 = this.rnd() * TAU; this.o2 = this.rnd() * TAU; this.bq = 0; this.tn_ = 0;
    this.t = this.rnd() * 60; this.act = 'idle'; this.at = 0; this.fired = 0; this.ready = false; this.sp = 0; this.v = 0; this.psi = 0; this.mv = false; this.ph_ = 2; this.wait = 0; this.wound = 0; this.run = 0; this.cs = 1; this.cx = this.cz = 0; this.S = this.rnd() * 3; this.am = 0.05; this.fw = this.x = this.x0 = 0; this.dd = 0; this.vx = this.vz = this.om = 0; this.jaw = 0; this.hy = this.hp = 0; this.o = F(4).fill(1e9); this.busy = 2;
    this.lkY = this.lkP = this.lvY = this.lvP = 0; this.gl = { y: 0, p: 0, t: 0 }; this.tg = { t: this.rnd() * 2, s: -1 }; this.shut = false;
  }
  reset() { this.ready = false; }
  mark(x, z) { if (this.tn_ === M) { const h = M >> 1; this.TX.copyWithin(0, h); this.TZ.copyWithin(0, h); this.tn_ = M - h; } this.TX[this.tn_] = x; this.TZ[this.tn_++] = z; }
  retrace(k0) { this.tn_ = 0; for (let k = K; k >= k0; k--) this.mark(this.X[k], this.Z[k]); }
  // lay joints k0 + 1 … K along the track, each one segment behind the one in front
  follow(k0, X, Z) {
    const l = this.l, { TX, TZ } = this; let i = this.tn_ - 1, ax = X[k0], az = Z[k0];
    for (let k = k0 + 1; k <= K; k++) {
      const cx = X[k - 1], cz = Z[k - 1]; let bx = ax, bz = az, ok = false; while (i >= 0) { bx = TX[i]; bz = TZ[i]; const dx = bx - cx, dz = bz - cz; if (dx * dx + dz * dz >= l * l) { ok = true; break; } ax = bx; az = bz; i--; }
      if (!ok) { const dx = X[k] - cx, dz = Z[k] - cz, q = l / (Math.sqrt(dx * dx + dz * dz) || 1e-6); X[k] = cx + dx * q; Z[k] = cz + dz * q; continue; }
      const dx = bx - ax, dz = bz - az, px = ax - cx, pz = az - cz, A = dx * dx + dz * dz || 1e-12, B = px * dx + pz * dz, q = cl((-B + Math.sqrt(Math.max(0, B * B - A * (px * px + pz * pz - l * l)))) / A, 0, 1); ax += dx * q; az += dz * q; X[k] = ax; Z[k] = az;
    }
  }
  oval(f) { return 1 + 0.15 * Math.cos(2 * (f - this.o1)) + 0.05 * Math.cos(3 * (f - this.o2)); }
  // one bit of the head's way, h long, turning towards heading a
  step(h, a) { const { X, Z } = this, m = h * BEND, p = this.psi += cl(wrapA(a - this.psi), -m, m); X[0] += Math.sin(p) * h; Z[0] += Math.cos(p) * h; const n = this.tn_ - 1, ex = X[0] - this.TX[n], ez = Z[0] - this.TZ[n]; if (ex * ex + ez * ez > 1.4e-4) this.mark(X[0], Z[0]); }
  setOff() { const { X, Z } = this; this.retrace(0); this.psi = Math.atan2(X[0] - X[1], Z[0] - Z[1]); }
  coiled(rx, rz) { this.tn_ = 0; const s = this.cs = this.side, a0 = this.hd - s * PI / 2, u = [0, 0]; const at = (q) => { const th = (-IN + Math.sqrt(IN * IN + 2 * GAP * q)) / GAP, a = a0 - s * th, r = (IN + GAP * th) * this.oval(a) + 0.10 * ss(WIND - 1.9, WIND + 0.4, th); u[0] = rx + r * Math.sin(a); u[1] = rz + r * Math.cos(a); }; for (let q = this.l * K + 0.03; q > 0; q -= 0.0125) { at(q); this.mark(u[0], u[1]); } at(0); this.X[0] = u[0]; this.Z[0] = u[1]; this.follow(0, this.X, this.Z); this.cx = rx; this.cz = rz; this.ph_ = 2; }
  // how high the body has to climb where its front part crosses the part behind
  cross(gx, gz) {
    const { L, rad } = this; L.fill(0);
    for (let k = K - 5; k >= 0; k--) for (let j = k + 4; j < K; j++) {
      const ax = gx[k], az = gz[k], cx = gx[j] - ax, cz = gz[j] - az; if (cx > 0.15 || cx < -0.15 || cz > 0.15 || cz < -0.15) continue; const ux = gx[k + 1] - ax, uz = gz[k + 1] - az, vx = gx[j + 1] - gx[j], vz = gz[j + 1] - gz[j], D = ux * vz - uz * vx; let t = 2, w = 2; if (D > 1e-7 || D < -1e-7) { t = (cx * vz - cz * vx) / D; w = (cx * uz - cz * ux) / D; }
      let d = 0; if (t < 0 || t > 1 || w < 0 || w > 1) { d = 1e9; for (let e = 0; e < 4; e++) { let T, W; if (e < 2) { W = e; const px = cx + vx * e, pz = cz + vz * e; T = cl((px * ux + pz * uz) / (ux * ux + uz * uz), 0, 1); } else { T = e - 2; const px = ux * T - cx, pz = uz * T - cz; W = cl((px * vx + pz * vz) / (vx * vx + vz * vz), 0, 1); } const qx = ux * T - cx - vx * W, qz = uz * T - cz - vz * W, q = qx * qx + qz * qz; if (q < d) { d = q; t = T; w = W; } } d = Math.sqrt(d); }
      const r = rad[k] + rad[j], s = ss(1.06 * r, 0.42 * r, d); if (s <= 0) continue; const h = s * (mix(L[j], L[j + 1], w) + 1.86 * mix(rad[j], rad[j + 1], w)), p = k + t; for (let i = Math.max(0, Math.ceil(p - 2.3)); i <= p + 2.3 && i <= K; i++) { const f = h * (1 - ss(1, 2.3, Math.abs(i - p))); if (f > L[i]) L[i] = f; }
    }
  }

  update(dt) {
    const R = this.R, d = R.drive, s = R.scale, { X, Z, Y, G, L, gx, gz, l, el, yw, dy } = this, u = cl(d.urgency || 0, 0, 1); motion(this, dt); this.t += dt; const t = this.t, sd = this.sd, rx = R.root.position.x / s, rz = R.root.position.z / s, py = R.root.position.y / s, fx = this.sh, fz = this.ch;
    let a = d.action || 'idle'; { const o = ONCE[this.act]; if (o && a !== this.act && this.at + dt < o && !ONCE[a] && a !== 'dead') a = this.act; } if (!this.can.has(a)) a = a === 'bite' || a === 'attack' || a === 'lunge' ? 'strike' : a === 'bluff' || a === 'growl' || a === 'hiss' ? 'rear' : 'idle'; if (a !== this.act) { this.act = a; this.at = 0; this.fired = 0; } else this.at += dt; const at = this.at, dead = a === 'dead', up = a === 'rear' || a === 'strike', half = a === 'alert';
    const want = dead || up ? 0 : Math.abs(d.speed || 0) / s; this.sp += (want - this.sp) * kd(8, dt); const V = this.sp; R.canMove = !dead && a !== 'strike';
    if (!this.ready) { this.coiled(rx, rz); el.fill(0); this.mv = false; this.wait = this.v = this.fw = this.x = 0; this.vx = this.vz = this.om = 0; this.ready = true; this.busy = 2; }
    // --- where the body lies
    const was = this.mv; this.mv = want > 0.02 || (was && V > 0.05 && !up && !dead); let moved = false;
    if (this.mv) {
      if (!was) this.setOff(); this.ph_ = 0; this.wait = 0; moved = true; this.S += V * dt; this.am += ((0.052 + 0.024 * ss(0.3, 1.6, V)) - this.am) * kd(2, dt);
      const w = this.am * Math.sin((this.S + LEAD) * TAU / WAVE), tx = rx + fx * (AHEAD + LEAD) + fz * w, tz = rz + fz * (AHEAD + LEAD) - fx * w, dx = tx - X[0], dz = tz - Z[0], D = Math.sqrt(dx * dx + dz * dz), past = D < 0.16 && dx * Math.sin(this.psi) + dz * Math.cos(this.psi) < 0;
      const v = past ? V * 0.35 : V * 1.1 + cl(3 * (D - LEAD), -0.7 * V, 0.9); this.v += (v - this.v) * kd(12, dt); const n = Math.max(1, Math.min(9, Math.ceil(this.v * dt / 0.018))), h = this.v * dt / n; for (let i = 0; i < n; i++) this.step(h, past ? this.hd : Math.atan2(tx - X[0], tz - Z[0])); this.follow(0, X, Z);
    } else if (up || half || dead || a === 'hurt') { this.wait = 0; this.v = 0; if (this.ph_ === 1) this.ph_ = 0; }
    else {
      if (this.ph_ === 2 && Math.abs(rx - this.cx) + Math.abs(rz - this.cz) > 0.5) { this.ph_ = 0; this.wait = 0; }
      if (this.ph_ === 0 && this.fw <= 0) { this.wait += dt; if (this.wait > (a === 'idle' ? 1.3 : 0.4)) { this.setOff(); this.ph_ = 1; this.wound = this.run = this.v = 0; const f = Math.atan2(X[0] - rx, Z[0] - rz); this.cs = Math.abs(wrapA(f + 2.4 - this.psi)) < Math.abs(wrapA(f - 2.4 - this.psi)) ? 1 : -1; } }
      if (this.ph_ === 1) { // crawl round the root, a little closer in with every turn
        moved = true; this.cx = rx; this.cz = rz; this.v += (0.36 * ss(WIND, WIND - 1.6, this.wound) + 0.02 - this.v) * kd(2.5, dt); const n = Math.max(1, Math.min(9, Math.ceil(this.v * dt / 0.018))), h = this.v * dt / n, c = this.cs;
        for (let i = 0; i < n; i++) { const ex = X[0] - rx, ez = Z[0] - rz, r = Math.sqrt(ex * ex + ez * ez), f = Math.atan2(ex, ez), to = (IN + GAP * (WIND - this.wound)) * this.oval(f); this.step(h, f + c * (PI / 2 + cl((r - to) / 0.05, -1, 1))); if (r < to + 0.05) this.wound += Math.max(0, c * wrapA(Math.atan2(X[0] - rx, Z[0] - rz) - f)); } this.run += this.v * dt; this.follow(0, X, Z); if (this.wound >= WIND || this.run > 5) this.ph_ = 2;
      }
    }
    // --- the front third
    const ext = a === 'strike' ? ss(0.02, 0.15, at) * (1 - ss(0.24, 0.60, at)) : 0; if (this.x <= 0 && ext > 0) { this.retrace(BASE); let p = Math.atan2(X[BASE] - X[BASE + 1], Z[BASE] - Z[BASE + 1]), qx = X[BASE], qz = Z[BASE]; for (let i = 0; i <= THROW / EX + 1; i++) { p += cl(wrapA(this.hd - p), -EX * 13, EX * 13); qx += Math.sin(p) * EX; qz += Math.cos(p) * EX; this.mark(qx, qz); } } this.x = ext > this.x ? ext : Math.max(ext, this.x - dt / 0.36); if (this.mv) this.x = 0; const x = this.x; const f0 = this.fw; this.fw = go(this.fw, up ? 1 : 0, dt / (a === 'strike' ? 0.10 : up ? 0.45 : 0.6)); const f = ease(this.fw), er = a === 'strike' ? 38 : up ? 6.5 : dead ? 7 : 5; gaze(this, dt, u, [half || up ? 0.5 : 0.8, 0.3], 1.3);
    for (let k = BASE; k <= K; k++) { gx[k] = X[k]; gz[k] = Z[k]; } if (x > 0) { const e = THROW * x / EX, i = Math.floor(e), n = K - BASE + i, q = e - i; gx[BASE] = mix(this.TX[n], this.TX[n + 1], q); gz[BASE] = mix(this.TZ[n], this.TZ[n + 1], q); this.tn_ = n + 1; this.follow(BASE, gx, gz); }
    const p8 = Math.atan2(gx[BASE] - gx[BASE + 1], gz[BASE] - gz[BASE + 1]); let turn = wrapA(this.hd - p8); if (up && f0 > 0) turn += TAU * Math.round((this.bq - turn) / TAU); this.bq = turn;
    for (let j = BASE - 1; j >= 0; j--) {
      const g = Math.atan2(X[j] - X[j + 1], Z[j] - Z[j + 1]), e = up ? mix(REAR[j], LONG[j], x) + 0.03 * wob(t * 0.9, sd + j) * (1 - x) : half ? LOW[j] : dead || a === 'sleep' ? 0 : REST[j]; el[j] += (e - el[j]) * kd(er, dt); let y = g;
      if (this.fw > 0) { if (up) { const to = p8 + turn * TURN[j] + (SIDE[j] * this.side + 0.05 * wob(t * 0.6, sd + 20)) * (1 - x) + this.lkY * 0.3 * (1 - j / BASE); if (f0 <= 0) yw[j] = to; else yw[j] += wrapA(to - yw[j]) * kd(a === 'strike' ? 34 : 9, dt); } let q = wrapA(yw[j] - g); if (f0 > 0) q += TAU * Math.round((dy[j] - q) / TAU); dy[j] = q; y = g + q * f; }
      const c = l * Math.cos(el[j]); gx[j] = gx[j + 1] + c * Math.sin(y); gz[j] = gz[j + 1] + c * Math.cos(y);
    }
    // --- writhing when hurt or dying
    this.dd = dead ? Math.min(1, this.dd + dt / 1.1) : go(this.dd, 0, dt * 2); const wr = a === 'hurt' ? 0.045 * Math.exp(-at * 4) * Math.min(1, at * 20) : dead ? 0.040 * Math.exp(-at * 1.5) * Math.min(1, at * 12) : 0; if (a === 'hurt' && !this.fired) { this.fired = 1; R.emit('hurt'); } if (dead && !this.fired && at > 0.5) { this.fired = 1; R.emit('fall'); }
    if (wr > 2e-4) for (let k = K; k >= 0; k--) { const n = Math.min(K - 1, k), nx = Z[n] - Z[n + 1], nz = X[n + 1] - X[n], q = wr / l * Math.sin(at * 21 - k * 0.75) * (0.4 + 0.6 * Math.abs(k - BASE) / 16); gx[k] += nx * q; gz[k] += nz * q; }
    // --- heights: ground, water, the coils below; the raised part on top of that. When nothing but the front third moves, the rest is left alone.
    const o = this.o, wl = d.waterY != null ? d.waterY / s : -1e9; if (moved || x > 0 || this.x0 > 0 || wr > 2e-4 || (this.dd > 0 && this.dd < 1) || o[0] !== rx || o[1] !== rz || o[2] !== this.hd || o[3] !== py || wl > -1e8) this.busy = 3; o[0] = rx; o[1] = rz; o[2] = this.hd; o[3] = py; this.x0 = x; const all = this.busy > 0; if (all) { this.busy--; this.cross(gx, gz); }
    for (let k = all ? K : BASE - 1; k >= 0; k--) {
      const px = gx[k], pz = gz[k], qx = px - this.ux[k], qz = pz - this.uz[k]; if (qx * qx + qz * qz > 1e-6) { G[k] = R.ground(px * s, pz * s) / s + this.rad[k]; this.ux[k] = px; this.uz[k] = pz; } const g = Math.max(G[k], wl - this.rad[k] * 0.2) + L[k] * (k < BASE ? 1 - f : 1); this.hq = k < BASE ? Math.max(g, Y[k + 1] + (g - this.h1) * (1 - f) + l * Math.sin(el[k])) : g; if (k === BASE || k < BASE) this.h1 = g; Y[k] = this.hq; if (k === BASE) this.h8 = g; if (!all && k === BASE - 1) Y[k] = Math.max(g, Y[BASE] + (g - this.h8) * (1 - f) + l * Math.sin(el[k]));
    }
    // --- bones: each points from its hind joint to its front one, belly down; its length takes up the slope
    const { q, lp, gq } = R, b0 = this.b[0], dx = gx[0] - rx, dz = gz[0] - rz; lp[b0 * 3] = dx * this.ch - dz * this.sh; lp[b0 * 3 + 1] = Y[0] - py; lp[b0 * 3 + 2] = dx * this.sh + dz * this.ch; let y0 = 0, p0 = 0;
    for (let k = 0, n = all ? K - 1 : BASE; k <= n; k++) { const ax = gx[k] - gx[k + 1], ay = Y[k] - Y[k + 1], az = gz[k] - gz[k + 1], h = Math.sqrt(ax * ax + az * az), yaw = h > 1e-4 ? Math.atan2(ax, az) - this.hd : y0, pit = -Math.atan2(ay, h), r = this.dd > 0 ? this.side * 2.7 * ease(this.dd) * ss(-1, 5, k) * ss(17, 9, k) : 0, i = this.b[k]; qYXZ(Q, 0, yaw, pit, r); if (k) qcmul(q, i, gq, this.b[k - 1], Q, 0); else { for (let j = 0; j < 4; j++) q[i * 4 + j] = Q[j]; y0 = yaw; p0 = pit; } if (k < K - 1) lp[this.b[k + 1] * 3 + 2] = -Math.sqrt(h * h + ay * ay); R.fk(i); }
    // --- head, jaw, tongue
    const base = wrapA(y0), lk = dead || a === 'sleep' ? 0 : up ? 1 - 0.4 * x : this.mv ? 0.25 : this.ph_ === 1 ? 0.2 : 0.8, to = cl(wrapA(this.lkY - base), -0.9, 0.9) * lk, op = a === 'strike' ? ss(0.03, 0.12, at) * (1 - ss(0.165, 0.20, at)) : 0; if (a === 'strike' && at > 0.165 && !this.fired) { this.fired = 1; R.emit('bite'); }
    this.hy += (to - this.hy) * kd(up ? 10 : 5, dt); const hp = up ? 0.04 + this.lkP * 0.5 : p0 * 0.4 + (this.mv || dead ? 0 : this.lkP * 0.3); this.hp += (hp - 0.42 * op - this.hp) * kd(a === 'strike' ? 40 : 9, dt); this.jaw += ((dead ? 0.10 : 0) + 1.0 * op - this.jaw) * kd(a === 'strike' ? 60 : 10, dt); qYXZ(Q, 0, base + this.hy, this.hp, this.dd > 0 ? this.side * 0.5 * ease(this.dd) : 0); qcmul(q, this.hd_, gq, b0, Q, 0); R.fk(this.hd_); qX(q, this.jw, this.jaw);
    const g = this.tg, often = dead || a === 'sleep' || a === 'strike' ? 0 : up || half ? 2.6 : 1; if (g.s >= 0) { g.s += dt / 0.42; if (g.s >= 1) { g.s = -1; g.t = (0.5 + this.rnd() * 2.4) / Math.max(often, 0.2); } } else if (often) { g.t -= dt; if (g.t <= 0) g.s = 0; } const e = g.s < 0 ? 0 : Math.pow(Math.sin(PI * g.s), 0.6), off = this.tp.off, i = this.tn; lp[i * 3 + 1] = off[i * 3 + 1]; lp[i * 3 + 2] = off[i * 3 + 2] + 0.031 * e; qX(q, i, e * 0.38 * Math.sin(g.s * 19));
  }
}
