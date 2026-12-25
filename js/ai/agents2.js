// The animals that only live in the other two places: moose and ptarmigan in Alaska, the crocodile and the snake in Australia.
import { Agent, Deer, near } from './agents.js';
import { clamp, damp, smooth, angDiff, TAU } from '../util.js';

const R = Math.random;

// ---------------------------------------------------------------- moose: mostly leaves; crowded, wounded or in the rut, it does not
export class Moose extends Deer {
  tick(dt) {
    const g = this.g, p = g.player, P = p.p, d = this.dist(), rut = g.season && g.day > 17 && g.day < 44;
    if (this.s === 'warn' || this.s === 'charge') { this.sense(dt); this.t -= dt; this.st = (this.st || 0) + dt; }
    if (this.s === 'warn') { this.lookAt = P; this.stop(dt); this.face(P, dt, 2.2); this.act = this.st < 1.5 ? 'stomp' : 'alert'; if (!this.said) { this.said = true; g.say('Its ears go flat and the hair stands up along its back. Get behind a tree.', 'bad'); this.say('bear_huff', { gain: 0.9, ref: 9, rate: 0.8 }); } if (d > 21) return this.set('alert', 5); if (d < 7.5 || (this.st > 3.6 && d < 13) || (p.running && p.moving && d < 12)) { this.blows = this.cl = 0; this.done = false; this.say('bear_growl', { gain: 1, ref: 9, rate: 0.7 }); return this.set('charge', 6.5); } return; }
    if (this.s === 'charge') { this.lookAt = P; if (g.over || g.shel?.indoor || p.inCanoe || this.t <= 0 || this.blows > (g.diff === 'explorer' ? 0 : 1) || d > 40 || this.stuck > 5) { this.said = false; this.goal = this.away(P, 60); return this.set('flee', 12); } if (d > 2.4 && !(this.cl > 0)) { this.act = 'chase'; this.go(P.x, P.z, this.K.run, dt, 0.1); return; } this.act = 'swipe'; this.v = damp(this.v, 0, 9, dt); this.stop(dt); this.face(P, dt, 4); this.cl += dt; if (this.cl > 0.36 && !this.done) { this.done = true; this.blows++; if (this.dist() < 2.9) { g.hurt(31 * (0.8 + R() * 0.4), 'a moose', 0.3); p.v.x += Math.sin(this.yaw) * 6; p.v.z += Math.cos(this.yaw) * 6; } } if (this.cl > 1.05) { this.cl = 0; this.done = false; } return; }
    if (!g.over && !g.lapse && this.s !== 'flee' && this.aw > 0.35 && d < (rut ? 19 : 12) && !g.shel?.indoor) { this.said = false; return this.set('warn', 20); }
    super.tick(dt);
  }
  menace(d) { return this.s === 'charge' || (this.s === 'warn' && d < 20) ? 'moose' : null; }
  onHurt(from, kind) { this.aw = 1; if (this.dist() < 24 && this.hp > 60 && kind !== 'spray') { this.blows = this.cl = 0; this.done = false; this.set('charge', 7); } else this.flee(from || this.g.player.p); }
}

// ---------------------------------------------------------------- ptarmigan: sits until you nearly step on it, then the whole covey goes up
export class Grouse extends Agent {
  tick(dt) {
    const d = this.dist(), P = this.g.player.p; this.sense(dt); this.t -= dt; this.st = (this.st || 0) + dt;
    if (this.s === 'fly') { const e = Math.hypot(this.goal.x - this.x, this.goal.z - this.z), q = angDiff(this.yaw, Math.atan2(this.goal.x - this.x, this.goal.z - this.z)); this.turn = clamp(q * 2, -1.7, 1.7); this.yaw += this.turn * dt; this.rol = damp(this.rol, -this.turn * 0.5, 3, dt); this.v = damp(this.v, e < 8 ? 4.5 : 13, 2, dt); this.x += Math.sin(this.yaw) * this.v * dt; this.z += Math.cos(this.yaw) * this.v * dt; const a = this.alt; this.alt = damp(this.alt, e > 16 ? 3 + (this.k % 4) * 0.35 : e * 0.17, 1.8, dt); this.pit = clamp((this.alt - a) / Math.max(dt, 1e-3) / 12, -0.4, 0.5); this.act = this.st < 0.5 ? 'takeoff' : e < 9 ? 'land' : this.st % 1.5 < 0.85 ? 'fly' : 'glide'; if ((e < 2.2 && this.alt < 0.8) || this.st > 13) { this.alt = this.rol = this.pit = 0; this.v = 0.6; this.home = { x: this.x, z: this.z, r: 10 }; this.set('freeze', 5 + R() * 7); } return; }
    if (d < 4 || (this.aw > 0.8 && d < 8 && R() < dt * 1.2)) return this.flush(P);
    if (this.s === 'freeze' || (this.aw > 0.42 && d < 15)) { this.stop(dt); this.act = 'alert'; if (this.t <= 0 && this.aw < 0.3) this.set('eat', 3); return; }
    if (this.s === 'walk') { this.act = 'walk'; if (!this.goal || this.go(this.goal.x, this.goal.z, this.K.walk, dt) || this.t <= 0 || this.stuck > 6) this.set('eat', 4 + R() * 7); return; }
    this.stop(dt); this.act = this.s === 'sit' ? 'sleep' : 'eat'; if (this.t <= 0) { if (R() < 0.2) this.set('sit', 8 + R() * 14); else { this.goal = this.spotNear(this.home, 9); this.set('walk', 14); } }
  }
  flush(from, told) { if (this.s === 'fly' || this.dead) return; this.goal = this.away(from, 34 + R() * 26); if (told) { this.goal.x = told.x + (R() - 0.5) * 12; this.goal.z = told.z + (R() - 0.5) * 12; } this.v = 3; this.act = 'takeoff'; this.set('fly', 20); this.say('wing_flap', { gain: 1, ref: 5, rate: 1.25 }); if (!told) for (const o of this.H.small) if (o !== this && o.cov === this.cov && !o.dead && near(o, this) < 22) o.flush(from, this.goal); }
  onHurt(f) { this.flush(f || this.g.player.p); }
}

// ---------------------------------------------------------------- crocodile: learns where you come down to the water
export class Croc extends Agent {
  tick(dt) {
    const g = this.g, H = this.H, land = g.world.land, p = g.player, P = p.p, d = this.dist(), sd = land.shoreDist(P.x, P.z), swim = p.depth > 0.5 && land.waterLevel(P.x, P.z) === 0, edge = swim || sd < 4.5, calm = g.diff === 'explorer', wary = (H.wary.croc || 0) > g.t; this.aw = damp(this.aw, edge ? 1 : 0, 0.6, dt); this.t -= dt; this.st = (this.st || 0) + dt; const used = H.habitAt(P.x, P.z);
    const under = (k, r = 1.6) => { this.dive = damp(this.dive ?? 1, k, r, dt); };
    if (this.s === 'bask') { this.swims = false; this.dive = 0; this.stop(dt); this.act = 'lie'; if (d < 26 || g.hour > 18 || g.hour < 7 || this.t <= 0) { this.goal = H.wet(this.bank, 26, -7) || this.home; if (d < 40) { this.say('splash_big', { gain: 0.9, ref: 14 }); g.world.water.ripple(this.bank.x, this.bank.z, 2.6); if (d < 34) g.say('A long shape slides off the bank and the water closes over it.', 'bad'); } this.swims = true; this.x += Math.sin(this.yaw) * 2; this.z += Math.cos(this.yaw) * 2; return this.set('sub', 30); } return; }
    this.swims = true;
    if (this.s === 'lunge') { // out of the water, one try
      this.act = 'lunge'; this.dive = damp(this.dive || 0, 0, 14, dt); this.face(P, dt, 7); const go = this.st < 0.75 && d > 1.3 ? 7 : 0; this.v = damp(this.v, go, 9, dt); const nx = this.x + Math.sin(this.yaw) * this.v * dt, nz = this.z + Math.cos(this.yaw) * this.v * dt; if (land.shoreDist(nx, nz) < 2.7) { this.x = nx; this.z = nz; } if (land.shoreDist(this.x, this.z) > 0) this.swims = false; if (!this.bit && this.st > 0.22 && this.dist() < 2.3) { this.bit = true; g.world.puffs.burst('drop', 40, () => ({ x: this.x + (R() - 0.5), y: this.y + 0.3, z: this.z + (R() - 0.5), vx: (R() - 0.5) * 5, vy: 2 + R() * 4, vz: (R() - 0.5) * 5, g: 9.8, life: 1.2, s0: 0.03, s1: 0.02, c: [0.8, 0.86, 0.9], a: 0.8 })); if (!calm || swim) { g.hurt((swim ? 52 : 40) * (0.85 + R() * 0.3), 'a crocodile', 0.9); const s = land.nearestShore(P.x, P.z, {}), q = Math.hypot(this.home.x - P.x, this.home.z - P.z) || 1; p.v.x += (this.home.x - P.x) / q * 4; p.v.z += (this.home.z - P.z) / q * 4; } else g.say('Teeth close on the air where your leg was.', 'bad'); this.say('knife_cut', { gain: 1, rate: 0.6 }); } if (this.st > 1.5) { H.wary.croc = g.t + (this.bit ? 26 : 9); this.goal = H.wet(this.home, 40, -9) || this.home; return this.set('sub', 40); } return; }
    if (this.s === 'lurk') { // lying off the bank, waiting for you to be careless
      under(0.86); this.act = 'swim'; this.face(P, dt, 1.4); this.v = damp(this.v, 0.1, 3, dt); if (!edge || g.over || p.inCanoe || g.lapse) return this.set('drift', 20); if (R() < dt * 0.35) g.world.water.ripple(this.x + (R() - 0.5), this.z + (R() - 0.5), 0.5); if (!this.hint && this.st > 1.2) { this.hint = true; g.say(used > 0.4 ? 'The frogs have stopped. You have stood here too often.' : 'A line of small bubbles, close in.', 'bad'); } if (d > 7 && this.st > 1) return this.approach(P); const k = swim ? 0.9 : (0.05 + 0.5 * used) * (calm ? 0.4 : g.diff === 'voyageur' ? 1.5 : 1); if (this.st > (swim ? 0.8 : 2.6) && d < 5.2 && R() < dt * k) { this.bit = false; this.hint = false; this.say('splash_big', { gain: 1, ref: 12 }); g.world.water.ripple(this.x, this.z, 3.4); return this.set('lunge', 3); } if (this.st > 40) { H.wary.croc = g.t + 1.5; this.hint = false; return this.set('drift', 30); } return; }
    if (this.s === 'stalk' || this.s === 'sub') { under(1); this.act = 'swim'; const goal = this.goal || this.home; if (this.s === 'stalk' && (!edge || g.over)) return this.set('drift', 12); if (this.go(goal.x, goal.z, this.s === 'stalk' ? (swim ? 2.6 : 1.5) : 1.2, dt, 1) || this.t <= 0 || this.stuck > 10) return this.set(this.s === 'stalk' ? 'lurk' : 'drift', 20 + R() * 40); if (this.s === 'stalk') { this.rt = (this.rt || 0) - dt; if (this.rt <= 0) { this.rt = 2; this.approach(P); } } return; }
    under(0.12, 0.8); this.act = 'swim'; if (edge && !wary && !p.inCanoe && !g.over && !g.lapse && d < (swim ? 140 : 90) && (swim || R() < dt * (0.02 + 0.3 * used) * (calm ? 0.5 : 1))) return this.approach(P);
    if (d < 30 && R() < dt * 0.2) this.dive = 1; if (!this.goal || this.go(this.goal.x, this.goal.z, 0.35, dt) || this.t <= 0 || this.stuck > 8) { if (g.hour > 7.5 && g.hour < 10.5 && d > 60 && R() < 0.5) { const s = this.bankSpot(); if (s) { this.bank = s; this.x = s.x; this.z = s.z; this.yaw = s.yaw; return this.set('bask', 400); } } this.goal = H.wet(this.home, 60, -5) || this.home; this.set('drift', 60); } if (R() < dt * 0.25 && this.dive < 0.5) g.world.water.ripple(this.x, this.z, 0.5);
  }
  approach(P) { const land = this.g.world.land, s = land.nearestShore(P.x, P.z, {}), sd = land.shoreDist(P.x, P.z); if (sd < -2) this.goal = { x: P.x, z: P.z }; else { const a = Math.atan2(this.home.x - s.x, this.home.z - s.z); let g = null; for (const o of [0, 0.5, -0.5, 1, -1, 1.5, -1.5]) for (const r of [2.6, 3.6, 4.8]) { const x = s.x + Math.sin(a + o) * r, z = s.z + Math.cos(a + o) * r; if (!g && land.depth(x, z) > 0.55) g = { x, z }; } if (!g) { this.H.wary.croc = this.g.t + 0.4; return this.set('drift', 15); } this.goal = g; } if (this.s !== 'stalk') this.set('stalk', 60); }
  bankSpot() { const land = this.g.world.land; for (let i = 0; i < 40; i++) { const a = R() * TAU, r = 30 + R() * 90, s = land.nearestShore(this.home.x + Math.cos(a) * r, this.home.z + Math.sin(a) * r, {}); const nx = s.x + (s.x - this.home.x) * 0, w = this.H.wet(s, 7, -3); if (!w) continue; const q = Math.atan2(w.x - s.x, w.z - s.z), x = s.x - Math.sin(q) * 1.6, z = s.z - Math.cos(q) * 1.6; if (land.slope(x, z) < 0.12 && land.shoreDist(x, z) > 0.8 && Math.hypot(x - this.g.player.p.x, z - this.g.player.p.z) > 50) return { x, z, yaw: q }; } return null; }
  menace(d) { return this.s === 'lunge' || (this.s === 'lurk' && d < 7) ? 'croc' : null; }
  onHurt() { this.H.wary.croc = this.g.t + 30; this.goal = this.H.wet(this.home, 40, -9) || this.home; this.swims = true; this.set('sub', 40); }
}

// ---------------------------------------------------------------- snake: wants nothing to do with you, unless you step on it
export class Snake extends Agent {
  tick(dt) {
    const g = this.g, p = g.player, P = p.p, d = this.dist(); this.t -= dt; this.st = (this.st || 0) + dt; const step = p.moving && !p.crouch ? 1 : p.moving ? 0.35 : 0; const cold = (g.world.w?.tempC ?? 30) < 21;
    if (this.s === 'strike') { this.act = 'strike'; this.v = 0; this.face(P, dt, 6); if (!this.bit && this.st > 0.16) { this.bit = true; if (this.dist() < 1.15) { g.hurt(5, 'a snakebite'); g.body.venom = 1; g.body.bound = 0; g.say('It has bitten you. Bind the leg tight and sit still.', 'bad'); g.event('snakebite'); } } if (this.st > 0.7) { this.goal = this.away(P, 14); this.set('go', 9); } return; }
    if (this.s === 'rear') { this.act = 'rear'; this.v = damp(this.v, 0, 6, dt); this.face(P, dt, 4); if (d < 0.75 + 0.35 * step && !g.over) { this.bit = false; return this.set('strike', 1); } if (d > 3.6 || (!p.moving && this.st > 3.4)) { this.goal = this.away(P, 16); this.set('go', 10); if (d < 3.6) g.say('It lowers its head and pours itself away.'); } return; }
    if (!g.over && !g.lapse && d < 2.5 && (step || d < 1.2)) { if (d < 0.8) { this.bit = false; return this.set('strike', 1); } if (this.s !== 'go' || d < 1.3) { this.said = true; this.say('extinguish_hiss', { gain: 0.35, ref: 2, rate: 1.7 }); g.say('A snake, right there. Stand still.', 'bad'); return this.set('rear', 30); } }
    if (this.s === 'go') { this.act = 'idle'; if (!this.goal || this.go(this.goal.x, this.goal.z, d < 8 ? 1.6 : 0.5, dt) || this.t <= 0 || this.stuck > 6) this.set('lie', 20 + R() * 60); return; }
    this.stop(dt); this.act = 'idle'; if (this.t <= 0) { if (cold || R() < 0.4) this.set('lie', 40); else { this.goal = this.spotNear(this.home, this.home.r || 25); this.set('go', 40); } }
  }
  menace(d) { return this.s === 'rear' && d < 3 ? 'snake' : null; }
  onHurt() { this.bit = false; this.set(this.dist() < 1.5 ? 'strike' : 'go', 8); this.goal = this.away(this.g.player.p, 16); }
}
