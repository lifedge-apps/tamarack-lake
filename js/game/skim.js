// Skipping stones. With a stone in the hand and flat water ahead, a hold starts the swing and letting go in the light band
// sends it out low and spinning. A quick press works too: once to start, once to let go. The count is what you remember.
import { clamp, lerp, smooth } from '../util.js';

const G = 9.81, SWING = 1.75, BAND = 0.085, TAP = 0.24, MOST = 20;
const COUNT = ['Plop.', 'One skip.', 'Two skips.', 'Three skips.', 'Four skips.', 'Five skips.', 'Six skips.', 'Seven skips.', 'Eight skips.', 'Nine skips.', 'Ten skips!'];
export class Skim {
  constructor(g, guide) { this.g = g; this.guide = guide; this.s = null; this.t = 0; this.ahead = null; this.lookT = 0; this.zone = 0.74; this.v = 0; this.n = 0; this.fly = null; this.showT = 0; this.today = 0; }
  get holding() { return this.g.hands?.want.r === 'stone'; }
  get busy() { return !!(this.s || this.fly || this.showT > 0); }
  get best() { return this.g.stats.skips || 0; }
  water(any) { // flat water in front of him, near enough and long enough to be worth a throw
    const g = this.g, p = g.player, f = p.fwd, L = Math.hypot(f.x, f.z); if ((!any && !this.holding) || p.inCanoe || p.swim || p.depth > 0.9 || L < 0.6 || f.y > 0.42 || (g.world.water.ice || 0) > 0.02) return null; const land = g.world.land, x = f.x / L, z = f.z / L, wet = (d) => { const X = p.p.x + x * d, Z = p.p.z + z * d, w = land.waterLevel(X, Z); return w > -900 && land.height(X, Z) < w - 0.04 ? w : null; };
    let a = 0, wl = null; for (let d = 1.2; d < 15; d += 0.6) { wl = wet(d); if (wl !== null) { a = d; break; } } if (wl === null || p.p.y - wl > 3.6) return null; let b = a; while (b < 70) { const w = wet(b + 1.5); if (w === null || Math.abs(w - wl) > 0.12) break; b += 1.5; } return b - a < 7 ? null : { a, b, wl, x, z };
  }
  press(down) { // true: this press was about the stone and the water
    if (this.s === 'swing') { if (down || this.t > TAP) this.let(); return true; } if (this.s === 'throw') return true; if (!down) return this.used ? ((this.used = false), true) : false; const g = this.g; if (!this.holding || g.working || g.builds.ghost) return false; this.ahead = this.water(); if (!this.ahead) return false; if (g.hands.busy || this.fly) return (this.used = true);
    this.s = 'swing'; this.t = 0; this.v = 0; this.n = 0; this.showT = 0; this.zone = 0.62 + Math.random() * 0.26; return true;
  }
  let() { // how well it left the hand: the moment, a low arm, and what the water is doing
    const g = this.g, w = g.world.w || {}, A = this.ahead, q = 1 - clamp(Math.max(0, Math.abs(this.v - this.zone) - BAND * 0.35) / 0.4), e = Math.asin(clamp(g.player.fwd.y, -1, 1)), low = e > 0.03 ? Math.max(0.3, 1 - (e - 0.03) * 3) : e < -0.3 ? Math.max(0.25, 1 - (-0.3 - e) * 2.4) : 1, calm = 1 - clamp((w.wind || 0) - 0.3, 0, 0.55) * 1.1 - (w.rain || 0) * 0.25, k = q ** 2.1 * low * calm * lerp(0.9, 1.08, Math.random()) * (1 + 0.06 * (g.player.crouch || 0));
    this.why = low < 0.75 ? (e > 0 ? 'Aim lower, just above the water.' : 'Do not throw it down. Look out across the water.') : calm < 0.8 ? 'Too much chop today. Calm water is better.' : q < 0.72 ? (this.v < this.zone ? 'A little later.' : 'A little sooner.') : ''; this.s = 'throw'; this.t = 0; const n = Math.min(MOST, Math.floor(k * 16.5 + 0.35)); g.body.stam = Math.max(5, g.body.stam - 2); if (!g.hands.play('skip', () => this.launch(n, A))) this.launch(n, A);
  }
  launch(n, A) { // a path of hops, each a little shorter and lower than the last
    const g = this.g, c = g.cam.position, rx = Math.cos(g.player.yaw), rz = -Math.sin(g.player.yaw), m = g.show('stone'); m.scale.set(0.62, 0.26, 0.55); g.audio?.play('cast_whoosh', { gain: 0.45, rate: 1.5 }); this.s = null; const d0 = clamp(A.a + 3 + n * 0.12, 5.2, 14), P = { x: c.x + A.x * 0.6 + rx * 0.38, y: Math.max(A.wl + 0.35, c.y - 0.72), z: c.z + A.z * 0.6 + rz * 0.38 }, r = n > 8 ? 0.875 : 0.84, L0 = 3.4 + n * 0.17;
    this.fly = { m, n, A, i: 0, t: 0, a: P, T: d0 / 15, b: { x: c.x + A.x * d0, z: c.z + A.z * d0 }, h: 0.05, v: 14, L: L0, r, spin: 0, bend: (Math.random() - 0.5) * 0.05 }; this.n = 0; g.animals?.noise(g.player.p, 0.25);
  }
  touch(F) { // one kiss of the water
    const g = this.g, x = F.b.x, z = F.b.z, wl = F.A.wl, k = 1 - F.i / (F.n + 2); this.n = F.i; g.world.water.ripple(x, z, 0.75 + 0.75 * k); g.audio?.play('stone_skip', { pos: { x, y: wl, z }, gain: 0.45 + 0.5 * k, rate: 0.94 + 0.018 * F.i }); g.world.puffs?.burst('drop', Math.round(3 + 6 * k), () => ({ x, y: wl + 0.01, z, vx: F.A.x * (1.5 + 2 * Math.random()) + (Math.random() - 0.5) * 1.2, vy: 0.7 + Math.random() * 1.3 * k, vz: F.A.z * (1.5 + 2 * Math.random()) + (Math.random() - 0.5) * 1.2, g: 9.8, life: 0.6, s0: 0.014, s1: 0.008, c: [0.8, 0.86, 0.92], a: 0.75, floor: wl }));
  }
  step(dt) {
    const F = this.fly, g = this.g, land = g.world.land; F.t += dt; F.spin += dt * 34; let u = F.t / F.T;
    while (u >= 1) { // it has come down
      if (F.end) return this.done(); F.i++; const over = F.i > F.n, X = F.b.x, Z = F.b.z, w = land.waterLevel(X, Z), dry = !(w > -900) || land.height(X, Z) > w; if (dry) { this.n = F.i - 1; g.audio?.play('pick_stone', { pos: { x: X, y: F.A.wl, z: Z }, gain: 0.5 }); return this.done(true); }
      if (over) { this.n = F.n; g.world.water.ripple(X, Z, F.n ? 0.9 : 2); g.audio?.play(F.n ? 'splash_small' : 'splash_big', { pos: { x: X, y: F.A.wl, z: Z }, gain: F.n ? 0.4 : 0.5, rate: F.n ? 1.3 : 1.5 }); F.end = true; F.a = { x: X, y: F.A.wl, z: Z }; F.b = { x: X + F.A.x * 0.5, z: Z + F.A.z * 0.5 }; F.t = 0; F.T = 0.5; F.h = -0.4; u = 0; break; }
      this.touch(F); const left = F.t - F.T, L = F.L; F.L *= F.r; F.v *= 0.955; F.a = { x: X, y: F.A.wl + 0.012, z: Z }; const c = Math.cos(F.bend * F.i * 0.35), s = Math.sin(F.bend * F.i * 0.35), dx = F.A.x * c - F.A.z * s, dz = F.A.x * s + F.A.z * c; F.b = { x: X + dx * L, z: Z + dz * L }; F.T = Math.max(0.07, L / F.v); F.h = G * F.T * F.T / 8; F.t = left; u = F.t / F.T;
    }
    const x = lerp(F.a.x, F.b.x, u), z = lerp(F.a.z, F.b.z, u), y = F.end ? F.a.y - 0.4 * u : lerp(F.a.y, F.A.wl + 0.012, F.i ? u : u * u * 0.6 + u * 0.4) + F.h * 4 * u * (1 - u); F.m.position.set(x, y, z); F.m.rotation.set(0.1, F.spin, 0.06); F.m.visible = !F.end || u < 0.4;
  }
  done(shore) {
    const g = this.g, n = this.n, was = this.best, F = this.fly; g.unshow(F.m); this.fly = null; this.showT = 3.4; const rec = n > was; if (rec) g.stats.skips = n; if (this.dayN !== g.day) { this.dayN = g.day; this.today = 0; } this.today++; g.dirty = true;
    this.word = `${COUNT[n] || n + ' skips!'}${shore && n > 1 ? ' All the way across.' : ''}`; this.sub = rec && n > 1 ? (was ? `Your best yet. It was ${was}.` : 'That is the number to beat.') : n < 4 && this.why ? this.why : was ? `Your best is ${was}.` : 'Low and flat, and let go in the light band.'; if (rec && n >= 3) { g.audio?.ui('objective'); this.guide.lift(2); } else if (n >= 6 && this.today < 3) this.guide.lift(1); this.guide.hit('do:skip', true); if (rec) this.guide.dares.watch();
  }
  update(dt) {
    const g = this.g; if (this.fly) this.step(Math.min(dt, 0.05)); if (this.showT > 0) this.showT -= dt; if (this.s === 'swing') { this.t += dt; this.v = 0.5 - 0.5 * Math.cos(this.t / SWING * Math.PI * 2); if (!this.holding || g.working || g.sleeping || g.over || g.ui.cur || this.t > 14) this.s = null; return; } if (this.s === 'throw' && (this.t += dt) > 2) this.s = null; if ((this.lookT -= dt) > 0) return; this.lookT = 0.2; this.ahead = !this.busy && !g.working && !g.sleeping && !g.over && !g.ui.cur && this.holding ? this.water() : null;
  }
  stop() { if (this.fly) { this.g.unshow(this.fly.m); this.fly = null; } this.s = null; this.ahead = null; this.showT = 0; }
  look(tch) { // what the bar in the middle of the screen says
    if (this.s === 'swing') return { k: 'swing', v: this.v, z: this.zone, b: BAND, t: this.t > TAP || !tch ? 'Let go in the light band' : 'Now, in the light band' }; if (this.fly) return { k: 'fly', n: this.n, t: '' }; if (this.showT > 0) return { k: 'done', n: this.n, word: this.word, t: this.sub }; if (this.ahead) return { k: 'ready', z: 0.74, b: BAND, t: tch ? 'Hold Skip, and let go in the light band' : 'Hold the left button, and let go in the light band' }; return null;
  }
}
