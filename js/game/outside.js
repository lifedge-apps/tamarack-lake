// Seeing him from outside: asleep under his roof, sitting by the fire, tending it, waiting on a line, holding up what he caught, or walking along if you ask for it.
// The game itself always looks out of his own eyes (game.cam); only the picture (game.view) is taken from somewhere else.
import * as THREE from '../../vendor/three.module.js';
import { clamp, damp, lerp, smooth, angDiff } from '../util.js';
import { Person } from './person.js';
import { daylightNow, setG } from '../render/globals.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), CUT = { sleep: 1, rest: 1 }, ease = (u) => { const q = 1 - u; return 1 - q * q * (0.35 + 0.65 * q); };
const FOV = { sleep: 44, rest: 48, fire: 44, fish: 54, walk: 60, canoe: 58 }, SHUT = { leanto: [1.15, 0.50], tarp_shelter: [1.15, 0.50], bark_hut: [0.62, 0.36], shade: [3.2, 0.42] }; // how far round from the open side, and how steeply, you can still see in
const _m = new THREE.Matrix4(), _u = V(0, 1, 0), _a = V(), _b = V(), _c = V(), _q = new THREE.Quaternion();

export class Outside {
  constructor(game) {
    const g = this.g = game, W = g.world; this.kind = null; this.next = undefined; this.black = 0; this.dip = 0; this.u = 1; this.T = 1; this.t = 0; this.shown = false; this.mute = null; this.follow = !!g.set.follow; this.oa = this.oe = 0; this.bed = null; this.dist = 3;
    this.pos = V(); this.quat = new THREE.Quaternion(); this.fov = 60; this.p0 = V(); this.q0 = new THREE.Quaternion(); this.f0 = 60; this.aimAt = V(); this.at = V(); this.boat = V();
    this.man = new Person({ A: W.assets, models: g.raw, link: W.link, scene: W.P.scene, ground: (x, z) => W.col.floor(x, z, (g.player.p.y || 0) + 0.5, 0.1), water: (x, z) => W.land.waterLevel(x, z) }); this.man.show(false);
    this.s = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, vx: 0, vz: 0, phase: 0, run: false, crouch: 0, air: false, swim: false, depth: 0, pose: 'stand', cover: null, r: null, l: null, act: null, draw: 0, work: null, fish: null, fire: null, cold: 0, tired: 0, hurt: 0, wet: 0 }; this._act = { name: '', t: 0 }; this._fish = { s: '', k: 0, bend: 0 };
  }
  get on() { return this.shown; }
  get walking() { return this.kind === 'walk' || this.kind === 'canoe'; }
  // ---- when to step outside ----
  want() {
    const g = this.g, F = g.fishing, sl = g.sleeping, see = g.set.outside !== false; if (g.over || g.end || g.lapse) return null; let k = null;
    if (sl) k = see ? (sl.rest ? 'rest' : 'sleep') : null; else if (see && this.tending()) k = 'fire'; else if (F.s === 'land' && this.kind === 'fish') k = 'fish'; else if (['wait', 'bite', 'fight'].includes(F.s)) k = see && (F.s !== 'wait' || F.t > 0.7 || this.kind === 'fish') ? 'fish' : this.kind; else if (this.follow && !['charge', 'windup', 'fly', 'land'].includes(F.s) && !g.bow?.drawn && !(g.hands.pull > 0.02) && !g.player.under) k = g.player.inCanoe ? 'canoe' : 'walk';
    if (this.mute && this.mute !== k) this.mute = null; return this.mute ? null : k;
  }
  tending() { // the fire he is busy with: lighting it, looking after it, or glad for a moment that it burns
    const g = this.g, w = g.working; if (w) return w.o.how === 'fire' ? w.o.fire : null; const h = this.glow; if (h) { if (g.playSec < h.t && !g.player.moving && g.fires.list.includes(h.f)) return h.f; this.glow = null; } const f = g.ui.cur?.fire; return f && g.fires.list.includes(f) && !g.player.inCanoe ? f : null;
  }
  lingers(f, sec, then) { const g = this.g; if (this.kind !== 'fire' || !this.shown) return then(); this.glow = { f, t: g.playSec + sec }; g.later(sec - 0.05, () => { if (this.glow?.f === f && !g.player.moving && !g.working && !g.ui.cur) then(); }); } // stay with him a little before the panel opens again
  felt(n) { const J = { fish: 7, lit: 5, built: 6, shot: 6, cooked: 3, finish: 8, crate: 5, afloat: 4, snared: 5, passed: 5 }[n]; if (J) this.joy = Math.max(this.joy || 0, J); } // something went well
  toggle() { // V: step out of his head, or back in
    const g = this.g, k = this.next !== undefined ? this.next : this.kind; if (k && !(k === 'walk' || k === 'canoe')) { this.mute = k; return; } if (this.mute) { this.mute = null; return; } if (g.sleeping || g.over || g.end || g.lapse) return; this.follow = !this.follow; g.set.follow = this.follow; g.set.save?.(); g.audio?.ui('hover');
  }
  look(dx, dy) { if (this.kind !== 'fish' || this.u < 0.4) return false; this.oa -= dx; this.oe = clamp(this.oe + dy * 0.8, -0.35, 0.75); return true; }
  // ---- where to stand for each picture ----
  open(x, y, z, a, e, d) { // how far you can back away in that direction before something is in the way
    const c = Math.cos(e), dx = Math.sin(a) * c, dy = Math.sin(e), dz = Math.cos(a) * c, s = 0.3, W = this.g.world, h = W.col.ray(x + dx * s, y + dy * s, z + dz * s, dx, dy, dz, d - s + 0.2, 0); return Math.min(d, h.t + s - 0.2);
  }
  put(x, y, z, a, e, d, o = this.pos) { const c = Math.cos(e), W = this.g.world; o.set(x + Math.sin(a) * c * d, y + Math.sin(e) * d, z + Math.cos(a) * c * d); const wl = W.land.waterLevel(o.x, o.z); o.y = Math.max(o.y, W.land.height(o.x, o.z) + 0.28, wl > -900 ? wl + 0.35 : -1e9); return o; }
  boughs(x, z) { let k = 0; this.g.world.col.each(x, z, 1.7, (o) => { if (o.tree) k = Math.max(k, 1 - Math.hypot(o.x - x, o.z - z) / 1.7); }); return k; } // too near a tree there are branches across the lens
  best(x, y, z, front, side, wide, steep, list, fire, extra = 0) { // try a fan of places and keep the clearest
    let b = null, bs = -1e9; for (const d0 of list) for (let i = -8; i <= 8; i++) for (const e of [0.16, 0.30, 0.44]) { const a = side + i * 0.24, off = Math.abs(angDiff(front, a)); if (off > wide || e > steep) continue; const d = this.open(x, y, z, a, e, d0); if (d < 1.15) continue; const c = this.put(x, y, z, a, e, d, _a); let s = -1.6 * Math.abs(i * 0.24) - 3.0 * (d0 - d) / d0 - 1.4 * Math.abs(e - 0.30) - 0.35 * Math.abs(d - list[0]) - 2.2 * this.boughs(c.x, c.z) - extra * off;
      if (fire) { const fx = fire.x - c.x, fz = fire.z - c.z, fd = Math.hypot(fx, fz), t = Math.abs(angDiff(Math.atan2(x - c.x, z - c.z), Math.atan2(fx, fz))); if (fd < 0.95) s -= 4; else if (fd < d + 1.5) s += 0.9 * smooth(0.08, 0.25, t) * smooth(0.75, 0.45, t); if (fd < d && t < 0.10) s -= 0.7; } if (s > bs) { bs = s; b = { a, e, d }; } }
    return b || { a: side, e: 0.3, d: Math.max(1.2, this.open(x, y, z, side, 0.3, list[0])) };
  }
  lie() { // the bed he is in, the way his head points, and the side that is open
    const g = this.g, P = g.player.p, B = g.builds, land = g.world.land, sh = B.shelterAt(P.x, P.z), done = (b) => b.prog >= 1, f = g.fires.nearest(P, 5); let at = null, ax = 0, out = null, b = null;
    const by = B.list.find((q) => q.id === 'bough_bed' && done(q) && Math.hypot(q.x - P.x, q.z - P.z) < 1.9); if (by) { at = B.anchor(by, 'bed'); ax = by.yaw + Math.PI / 2; b = by; }
    if (sh.b) { const a = B.anchor(sh.b, 'bed'), fr = B.anchor(sh.b, sh.kind === 'logshelter' ? 'hearth' : 'front'); if (a && !(by && Math.hypot(by.x - a.x, by.z - a.z) < 1)) { at = a; ax = sh.b.yaw + (sh.kind === 'logshelter' ? 0 : Math.PI / 2); } if (fr) out = Math.atan2(fr.x - at.x, fr.z - at.z); if (sh.kind !== 'logshelter' && fr) out = sh.b.yaw; b = sh.b; }
    else if (sh.kind === 'cabin') { const k = g.places.bunk; if (k && Math.hypot(k.x - P.x, k.z - P.z) < 3) { at = V(k.x, k.y - 0.02, k.z); ax = g.places.cy; const c = g.places.at('stove'); out = Math.atan2(c.x - k.x, c.z - k.z); } }
    if (!at) { at = V(P.x, g.world.col.floor(P.x, P.z, P.y + 0.3, 0.15) + 0.02, P.z); if (f) { const d = Math.hypot(P.x - f.x, P.z - f.z) || 1; if (d < 1.25) { at.x = f.x + (P.x - f.x) / d * 1.25; at.z = f.z + (P.z - f.z) / d * 1.25; at.y = land.height(at.x, at.z) + 0.02; } ax = Math.atan2(f.x - at.x, f.z - at.z) + Math.PI / 2; } else ax = g.player.yaw + Math.PI / 2; }
    if (out === null) out = f ? Math.atan2(f.x - at.x, f.z - at.z) : g.player.yaw + Math.PI; const h = [ax, ax + Math.PI].map((a) => ({ a, s: Math.sin(out) * -Math.cos(a) + Math.cos(out) * Math.sin(a) })).sort((p, q) => q.s - p.s)[0].a; /* lying on his left side he looks out of the open side */
    return { x: at.x, y: at.y, z: at.z, yaw: h + Math.PI, head: h, out, kind: sh.kind, b, fire: f };
  }
  stage(k) { // choose the angle once, when the picture changes
    const g = this.g, p = g.player, P = p.p; this.t = 0; this.oa = this.oe = 0;
    if (k === 'sleep') { const b = this.bed = this.lie(), [w, s] = SHUT[b.kind] || [2.3, 0.5], foot = b.head + Math.PI, mid = b.out + clamp(angDiff(b.out, foot), -0.75, 0.75); const x = b.x + Math.sin(b.head) * 0.18, z = b.z + Math.cos(b.head) * 0.18; this.c = { x, y: b.y + 0.22, z, ...this.best(x, b.y + 0.42, z, b.out, mid, w, s, b.kind === 'logshelter' || b.kind === 'cabin' ? [2.1, 1.7] : b.kind === 'bark_hut' ? [2.9, 2.4] : [2.5, 3.2], b.fire) }; }
    if (k === 'rest') { const f = g.sleeping?.fire || g.fires.nearest(P, 5), sh = g.builds.shelterAt(P.x, P.z), [w, s] = SHUT[sh.kind] || [3.2, 0.5], face = f ? Math.atan2(f.x - P.x, f.z - P.z) : p.yaw + Math.PI; this.seat = { x: P.x, y: p.sy ?? P.y, z: P.z, yaw: face + Math.PI, fire: f }; const front = SHUT[sh.kind] ? sh.b.yaw : face, y = this.seat.y; this.c = { x: P.x, y: y + 0.62, z: P.z, ...this.best(P.x, y + 0.72, P.z, front, face + 0.62, w, s, sh.indoor ? [2.1, 1.7] : [2.7, 3.3], f, 0.5) }; if (f) { const q = 0.22; this.c.x = lerp(P.x, f.x, q); this.c.z = lerp(P.z, f.z, q); } }
    if (k === 'fire') { const f = this.tf = this.tending() || g.fires.nearest(P, 5), a = Math.atan2(P.x - f.x, P.z - f.z), d = f.kind === 'stove' ? 1.06 : f.kind === 'signal' ? 1.5 : 0.80, x = f.x + Math.sin(a) * d, z = f.z + Math.cos(a) * d, y = g.world.col.floor(x, z, P.y + 0.4, 0.1), face = a + Math.PI, sh = g.builds.shelterAt(P.x, P.z); this.seat = { x, y, z, yaw: a, fire: f }; this.fed = 0; this.fuel = f.fuel; const m = 0.42, cx = lerp(x, f.x, m), cz = lerp(z, f.z, m); this.c = { x: cx, y: y + 0.40, z: cz, ...this.best(cx, y + 0.62, cz, face, face + 1.05, sh.indoor ? 3.2 : 2.6, 0.5, sh.indoor ? [2.1, 1.7] : [2.7, 2.3], null, 0.25) }; }
    if (k === 'fish') { const b = g.fishing.b, w = Math.atan2(b.x - P.x, b.z - P.z); this.c = this.best(P.x, P.y + 1.3, P.z, w + Math.PI, w + Math.PI - 0.52, 1.5, 0.5, [2.9, 2.4], null, 0.3); this.off = angDiff(w, this.c.a); }
    if (k === 'walk' || k === 'canoe') this.dist = 0.6;
  }
  frame(k, dt) { // where the camera is this instant, in this.pos and this.quat
    const g = this.g, p = g.player, P = p.p, y0 = p.sy ?? P.y, c = this.c; this.t += dt; const slow = Math.sin(this.t * 0.17);
    if (k === 'sleep' || k === 'rest') { this.put(c.x, c.y + 0.2, c.z, c.a + 0.09 * slow, c.e + 0.02 * Math.sin(this.t * 0.11), c.d + 0.12 * Math.sin(this.t * 0.13)); this.aimAt.set(c.x, c.y - (k === 'sleep' ? 0.13 : 0.09) * c.d, c.z); } /* he lies in the upper half, the words are at the foot */
    else if (k === 'fire') { const wide = g.view.aspect > 1.2 && g.ui.cur?.fire ? 1 : 0; this.side = damp(this.side ?? wide, wide, 3, dt); this.put(c.x, c.y + 0.2, c.z, c.a + 0.07 * slow, c.e + 0.02 * Math.sin(this.t * 0.13), c.d - 0.10 * Math.min(1, this.t * 0.15)); const rx = Math.cos(c.a), rz = -Math.sin(c.a), q = this.side * 0.40 * c.d; this.aimAt.set(c.x + rx * q, c.y + 0.20, c.z + rz * q); }
    else if (k === 'fish' && g.fishing.s === 'land') { const w = this.w0 ?? p.yaw + Math.PI, q = angDiff(w + this.off + this.oa, w + 0.42 * Math.sign(-this.off || 1)); this.oa += q * (1 - Math.exp(-dt * 2.6)); const a = w + this.off + this.oa, y = y0 + 1.34, free = this.open(P.x, y, P.z, a, 0.02, 2.05); this.dist = damp(this.dist, Math.max(1.1, free), 4, dt); this.put(P.x, y, P.z, a, 0.02, this.dist); this.aimAt.lerp(_b.set(P.x, y0 + 1.24, P.z), 1 - Math.exp(-dt * 5)); }
    else if (k === 'fish') { const F = g.fishing, b = F.b, dx = b.x - P.x, dz = b.z - P.z, D = Math.hypot(dx, dz) || 1, w = this.w0 = Math.atan2(dx, dz), a = w + this.off + this.oa, e = clamp(c.e * 0.7 + this.oe, -0.12, 1.1), y = y0 + 1.25; const free = this.open(P.x, y, P.z, a, e, 2.9 + 0.25 * Math.abs(this.oa) / Math.PI); this.dist = damp(this.dist, Math.max(0.9, free), free < this.dist ? 14 : 2.5, dt); this.put(P.x, y, P.z, a, e, this.dist); const f = Math.cos(this.oa) > 0 ? clamp(D * 0.3, 0, 3.2) * Math.cos(this.oa) * Math.min(1, g.view.aspect * 0.7) : 0; /* an upright phone is narrow: keep him in the middle */ this.aimAt.set(P.x + dx / D * f, y0 + 1.02 - 0.07 * f, P.z + dz / D * f); if (!p.moving) { p.yaw -= angDiff(w + Math.PI, p.yaw) * (1 - Math.exp(-dt * 3)); p.pitch = damp(p.pitch, -0.10, 2, dt); } }
    else { const boat = k === 'canoe', a = p.yaw, e = clamp(-p.pitch * 0.85 + 0.10, -0.55, 1.25), y = y0 + (boat ? 1.35 : lerp(1.52, 1.0, p.crouch)), far = boat ? 4.3 : p.running ? 3.4 : 3.0, sd = boat ? 0 : g.view.aspect < 1 ? 0.36 : 0.68, rx = Math.cos(a), rz = -Math.sin(a), x = P.x + rx * sd, z = P.z + rz * sd; const free = this.open(x, y, z, a, e, far); this.dist = damp(this.dist, Math.max(0.35, free), free < this.dist ? 16 : 3, dt); this.put(x, y, z, a, e, this.dist); const f = p.pitch, cf = Math.cos(f); this.aimAt.set(this.pos.x - Math.sin(a) * cf * 6, y + Math.sin(f) * 6 + 0.1, this.pos.z - Math.cos(a) * cf * 6); }
    this.quat.setFromRotationMatrix(_m.lookAt(this.pos, this.aimAt, _u)); this.fov = FOV[k] * (g.view.aspect < 1 ? 1.22 : 1);
  }
  ray(d, o) { // what lies along a line through the outside picture, as a direction from his own eyes
    const g = this.g, c = g.view.position, e = g.cam.position, t0 = Math.max(0.2, (e.x - c.x) * d.x + (e.y - c.y) * d.y + (e.z - c.z) * d.z), x = c.x + d.x * t0, y = c.y + d.y * t0, z = c.z + d.z * t0, h = g.world.col.ray(x, y, z, d.x, d.y, d.z, 7, 0); return o.set(x + d.x * h.t - e.x, y + d.y * h.t - e.y, z + d.z * h.t - e.z).normalize();
  }
  aim() { if (!this.shown || !this.walking) return; const d = _a.set(0, 0, -1).applyQuaternion(this.g.view.quaternion); this.g.player.fwd.copy(this.ray(d, _b)); } // walking along behind him, he uses what the middle of the picture is on
  // ---- one frame, after everything that looks out of his eyes ----
  update(dt) {
    const g = this.g, eye = g.cam, view = g.view, fx = g.world.P.fx, w = this.want(), cur = this.next !== undefined ? this.next : this.kind;
    if (w !== cur) { if (CUT[w] || CUT[this.kind]) { this.next = w; } else { this.next = undefined; this.p0.copy(view.position); this.q0.copy(view.quaternion); this.f0 = this.fovNow ?? g.set.fov; const was = this.kind; this.kind = w; this.u = 0; this.T = w ? (was ? 0.7 : 1.15) : 0.6; if (w) { this.stage(w); this.tell(w); } } }
    if (this.next !== undefined) { this.black = Math.min(1, this.black + dt / 0.42); if (this.black >= 1) { this.kind = this.next; this.next = undefined; this.u = 1; if (this.kind) this.stage(this.kind); this.man.ready = false; /* after the dark he is simply there, not on his way there */ g.world.P.metered = 0; g.world.P.farDirty = true; g.world.P.force = true; } } else this.black = Math.max(0, this.black - dt / 0.9);
    const k = this.kind; this.u = Math.min(1, this.u + dt / this.T); const e = ease(this.u);
    if (k) this.frame(k, dt); else { this.pos.copy(eye.position); this.quat.copy(eye.quaternion); this.fov = null; }
    if (this.u >= 1) { view.position.copy(this.pos); view.quaternion.copy(this.quat); } else { view.position.lerpVectors(this.p0, this.pos, e); view.quaternion.copy(this.q0).slerp(this.quat, e); } view.updateMatrixWorld();
    const away = view.position.distanceTo(eye.position), shown = !g.over && !g.end && (k !== null || this.u < 1) && (CUT[k] ? true : away > 0.55); if (shown !== this.shown) { this.shown = shown; this.man.show(shown); g.ui.hud.root.classList.toggle('outside', shown && !this.walking); } if (g.hands.away !== shown) { g.hands.away = shown; g.hands.g.visible = !shown && !g.hands.hideAll; }
    const night = g.sleeping && !g.sleeping.rest && k !== 'sleep' && this.next === undefined ? 0.93 : 0, f = Math.max(smooth(0, 1, this.black), night * clamp((g.sleeping?.t || 0) / 1.4)); if (f > 0 || this.faded) { fx.fade = f; this.faded = f > 0; }
    this.dtw = dt; if (shown) { this.man.update(dt, this.state()); const n = g.world.sky.night || 0; if (n > 0.02 && (k === 'sleep' || k === 'rest' || k === 'fire')) this.fill(n); if (k === 'fish' && g.fishing.s === 'land') this.bounce(); }
    if (shown && this.man.at('chest', _c)) setG('uSee', _c.x, _c.y, _c.z, smooth(0.6, 1.3, away)); else setG('uSee', 0, 0, 0, 0);
  }
  fill(n) { // a little light from the side the picture is taken from, so that he is not lost in the dark: a glow where there is a fire, moonlight where there is none
    const g = this.g, c = this.c, v = this.pos, f = g.fires.nearest(c, 5, true), x = lerp(c.x, v.x, 0.55), y = Math.max(c.y, v.y) + 0.45, z = lerp(c.z, v.z, 0.55), d = (x - c.x) ** 2 + (y - c.y) ** 2 + (z - c.z) ** 2 + 0.12, q = n * d * (f ? 0.05 : 0.0075);
    if (f) g.world.light(x, y, z, 5, q, q * 0.58, q * 0.32); else g.world.light(x, y, z, 6, q * 0.62, q * 0.8, q * 1.12);
  }
  bounce() { // holding up his catch: the light the water and the open sky throw back into his face, also under a hat
    const g = this.g, p = g.player.p, v = this.pos, x = lerp(p.x, v.x, 0.86), z = lerp(p.z, v.z, 0.86), y = v.y - 0.12, d = (x - p.x) ** 2 + (z - p.z) ** 2 + 0.2, q = 0.34 * daylightNow() * d; g.world.light(x, y, z, 5, q, q * 0.94, q * 0.86);
  }
  lens(f) { const t = this.fov ?? f, w = this.u >= 1 ? t : lerp(this.f0, t, ease(this.u)); return (this.fovNow = w); }
  tell(k) { const g = this.g; if (k !== 'fish' || g.set.toldView) return; g.set.toldView = true; g.set.save?.(); g.later(1.6, () => g.say(g.ui.touch?.on ? 'Tap the eye to look through his eyes instead.' : 'Press V to look through his eyes instead.')); }
  // ---- what he is doing ----
  state() {
    const g = this.g, p = g.player, H = g.hands, F = g.fishing, b = g.body, s = this.s, k = this.kind, wk = g.working; s.x = p.p.x; s.y = p.sy ?? p.p.y; s.z = p.p.z; s.yaw = p.yaw; s.pitch = p.pitch; s.vx = p.v.x; s.vz = p.v.z; s.phase = p.bob * Math.PI + (p.step ? Math.PI : 0); s.run = !!(p.running && p.moving); s.crouch = p.crouch; s.air = !p.ground && !p.swim && !p.inCanoe; s.swim = p.swim; s.depth = p.depth; s.pose = 'stand'; s.cover = null; s.fire = null; s.face = 0; s.r = H.r; s.l = H.l; s.draw = H.pull || 0;
    s.act = H.act ? ((this._act.name = H.act.name), (this._act.t = clamp(H.act.t)), this._act) : null; s.work = wk ? wk.o.how || 'ground' : null; if (F.s !== 'idle' && H.r === 'rod') { const f = this._fish; f.s = F.s; f.k = F.s === 'fight' ? clamp(F.tension) : F.power; f.bend = H.bend || 0; s.fish = f; } else s.fish = null;
    if (p.inCanoe) { const a = g.canoe.seat(this.boat); s.pose = 'canoe'; s.x = a.x; s.y = a.y - 0.24; s.z = a.z; s.vx = s.vz = 0; s.side = g.canoe.side || 1; }
    if (k === 'sleep') { const q = this.bed; s.pose = 'sleep'; s.x = q.x; s.y = q.y; s.z = q.z; s.yaw = q.yaw; s.pitch = 0; s.vx = s.vz = 0; s.cover = g.inv.has('sleepbag') ? 'bag' : g.inv.has('blanket') ? 'blanket' : null; s.r = s.l = null; }
    s.tend = null; s.tendT = undefined; if (k === 'fire') { const q = this.seat, f = q.fire, dt = this.dtw || 0; s.x = q.x; s.y = q.y; s.z = q.z; s.yaw = q.yaw; s.pitch = 0; s.vx = s.vz = 0; s.crouch = 0; s.work = 'fire'; s.fire = f; s.act = s.fish = s.r = s.l = null; if (f.fuel > this.fuel + 1) this.fed = Math.max(this.fed, 0.01); this.fuel = f.fuel; if (wk) { s.tend = wk.t < (wk.o.src === 'ferro' ? 0.56 : 0.24) * wk.T ? 'strike' : 'blow'; } else if (this.fed > 0) { s.tend = 'feed'; s.tendT = this.fed; this.fed += dt; if (this.fed > 3.0) this.fed = 0; } else if (f.lit || f.ember > 0.3) s.tend = 'warm'; else { s.tend = 'feed'; s.tendT = 2.95; } }
    else if (wk?.o.how === 'fire') { s.fire = wk.o.fire; s.tend = wk.t < 0.5 * wk.T ? 'strike' : 'blow'; }
    if (k === 'rest') { const q = this.seat; s.pose = 'sit'; s.x = q.x; s.y = q.y; s.z = q.z; s.yaw = q.yaw; s.vx = s.vz = 0; s.fire = q.fire; s.r = s.l = null; }
    if (k === 'walk' && s.pose === 'stand') this.square(s, this.dtw || 0); this.heart(s, k); s.puff = s.pose === 'stand' ? smooth(70, 12, b.stam / (b.maxStam / 100 || 1)) : 0; s.cold = clamp(b.shivering || 0); s.tired = smooth(38, 6, b.rest); s.hurt = Math.max(smooth(55, 15, b.hp), b.sprain || 0); s.wet = clamp((b.wet || 0) / 100); return s;
  }
  toward(t, id) { this.tr = { x: t.x, z: t.z, r: t.r || 0.12, id, t: this.g.playSec }; } // the tree he is working on: he steps up to where the blade meets the wood
  square(s, dt) {
    const T = this.tr, g = this.g, on = T && g.playSec - T.t < 2.2 && !g.player.moving; this.trK = damp(this.trK || 0, on ? 1 : 0, on ? 7 : 4, dt); if (!T || this.trK < 0.005) return; const lx = T.id === 'axe' ? 0.34 + 0.85 * T.r : T.id === 'saw' ? -0.06 : 0.07, lz = T.id === 'axe' ? 1.04 + 0.30 * T.r : (T.id === 'saw' ? 0.72 : 0.80) + T.r, a = Math.atan2(T.x - s.x, T.z - s.z), al = Math.atan2(lx, lz), d = Math.hypot(lx, lz), k = this.trK; s.x += (T.x - Math.sin(a) * d - s.x) * k; s.z += (T.z - Math.cos(a) * d - s.z) * k; s.y = g.world.col.floor(s.x, s.z, s.y + 0.5, 0.1); s.yaw += angDiff(s.yaw, a - al - Math.PI) * k; s.pitch *= 1 - 0.6 * k; s.face = k > 0.3 ? 1 : 0;
  }
  // what goes on inside him: fear with something after him, joy over a fish, low by the fire on a bad evening, content with a good day out here
  heart(s, k) {
    const g = this.g, p = g.player, b = g.body, dt = this.dtw || 0, F = g.fishing; let ch = null, cd = 60; if (s.pose === 'stand' && !g.working) for (const a of g.animals.list) { if (a.dead || a.gone || !a.menace) continue; const d = a.dist(); if (d < cd && a.menace(d)) { ch = a; cd = d; } }
    this.fr = damp(this.fr || 0, ch ? smooth(46, 12, cd) : 0, ch ? 5 : 0.7, dt); s.fear = this.fr; let back = 0; if (ch) { const rel = angDiff(p.yaw + Math.PI, Math.atan2(ch.x - p.p.x, ch.z - p.p.z)); this.bk = (this.bk || 0) + dt; if (s.run && Math.abs(rel) > 1.5) { const u = this.bk % 2.7; back = u > 0.5 && u < 1.35 ? Math.sign(rel) : 0; } else if (Math.abs(rel) > 0.5) back = clamp(rel / 1.98, -1, 1); } else this.bk = 0; s.back = back;
    this.joy = Math.max(0, (this.joy || 0) - dt); const L = this.moods ||= [['joy', 0], ['glad', 0], ['low', 0], ['think', 0]], want = [0, 0, 0, 0]; if (!s.fear || s.fear < 0.1) { const S = g.season?.st?.spirit ?? 60, need = Math.max(smooth(38, 10, b.foodPct), smooth(35, 10, b.waterPct), smooth(96.6, 95, b.core), smooth(26, 6, S), smooth(50, 20, b.hp)), day = 1 - (g.world.sky.night || 0); if (this.joy > 0 && s.pose !== 'sleep') { want[0] = 0.85 * smooth(0, 1.2, this.joy); want[1] = 0.3; } else if (k === 'rest') { want[2] = 0.25 + 0.65 * need; want[3] = 0.4; want[1] = 0.30 * (1 - need) * smooth(40, 80, S); } else if (k === 'fire') { want[1] = this.tf?.lit ? 0.45 * (1 - need) : 0; want[2] = 0.35 * need; } else if (k === 'walk' || k === 'canoe') { want[1] = 0.42 * (1 - need) * (0.35 + 0.65 * day); want[2] = 0.55 * need; want[3] = 0.25; } }
    for (let i = 0; i < 4; i++) L[i][1] = damp(L[i][1], want[i], 1.6, dt); s.feel = L;
  }
  warm(on) { const g = this.g; this.man.show(on || this.shown); if (!on) return; const s = this.state(), f = g.player.fwd; s.pose = 'stand'; s.x += f.x * 3; s.z += f.z * 3; s.y = g.world.land.height(s.x, s.z); this.man.update(0.016, s); if (!this.man.qv && this.man.models?.has?.('quiver')) this.man.makeQuiver(); } // drawn once behind the dark screen, so the first glimpse of him does not stutter
  tip(out) { return this.shown && this.man.at('tip', out) ? out : null; }
  held(out) { return this.shown && this.kind === 'fish' && this.man.at('handL', out) ? out : null; } // where the hand is that holds the catch up
  dispose() { setG('uSee', 0, 0, 0, 0); this.g.hands.away = false; this.g.ui.hud.root.classList.remove('outside'); this.man.dispose(); }
}
