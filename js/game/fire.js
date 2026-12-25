// Campfires, the cabin stove and the signal fire: fuel, wind, rain, cooking, boiling and the light they throw.
import * as THREE from '../../vendor/three.module.js';
import { Flame } from '../render/particles.js';
import { propMat } from '../render/props.js';
import { clamp, damp, lerp, smooth } from '../util.js';
import { ITEMS, name } from './items.js';

export const FUELS = ['firewood', 'stick', 'boughs', 'bark_roll', 'pitch', 'leaves'];
export const TINDERS = ['fungus', 'bark_roll', 'leaves'];
const KINDS = {
  ring:   { max: 600, y: 0.09, h: 0.95, w: 0.34, range: 26, watts: 380, slots: 3, light: 0.05 },
  stove:  { max: 900, y: 0.42, h: 0, w: 0, range: 9, watts: 260, slots: 2, light: 0.012, inside: true },
  hearth: { max: 600, y: 0.09, h: 0.62, w: 0.28, range: 13, watts: 330, slots: 3, light: 0.026, inside: true },
  signal: { max: 300, y: 0.35, h: 2.4, w: 0.85, range: 46, watts: 900, slots: 0, light: 0.16 },
};
const r1 = () => Math.random() * 2 - 1;

export class Fire {
  constructor(game, o) {
    Object.assign(this, { id: 1, kind: 'ring', x: 0, y: 0, z: 0, yaw: 0, lit: false, fuel: 0, k: 0, ember: 0, wet: 0, green: 0, char: 0, slots: [null, null, null], pot: null }, o);
    this.g = game; this.K = KINDS[this.kind]; this.t = Math.random() * 50; this.smokeT = 0; this.sparkT = 0; this.meshes = []; this.potMesh = null; this.logs = [];
    this.flame = this.K.h ? new Flame(game.world.P, this.kind === 'signal' ? 24 : 13, this.id % 97 + 1) : null; this.flame?.set(this.x, this.y + this.K.y, this.z, 0, 0.3, 0.6);
    if (this.kind === 'ring' || this.kind === 'hearth') this.layUp();
    for (let i = 0; i < 3; i++) if (this.slots[i]) this.showSlot(i);
    if (this.pot) this.showPot();
  }
  // the wood itself: every fire has its own materials, because each one chars and glows in its own time
  layUp() {
    const m = this.lay = this.g.show('fire_lay'); m.position.set(this.x, this.y, this.z); m.rotation.y = this.yaw; this.wood = []; const coals = m.userData.parts.coals; this.coals = coals;
    m.traverse((q) => { if (!q.isMesh) return; const o = q.material.userData.o, coal = q.parent === coals, ash = m.userData.stages[0].includes(q); if (ash) return; const k = propMat({ ...o, glow: coal ? 'coal' : 'log', name: 'burning' }); k.userData.base = k.uniforms.uColor.value.clone(); k.userData.coal = coal; q.material = k; this.wood.push(k); }); this.layLook(true);
  }
  layLook() {
    const S = this.lay.userData.stages, f = this.fuel, on = (i, v) => { for (const q of S[i]) q.visible = v; }; on(0, this.char > 1 || this.lit); on(1, f > 0.5); on(2, f >= 62); on(3, f >= 150); on(4, f >= 290); this.coals.visible = this.char > 1 || this.lit;
    const heat = Math.max(this.k, this.ember * 0.55), burnt = clamp(this.char / 45), E = this.g.world.P.exposure || 1, day = clamp(0.05 / E, 0.25, 3); for (const m of this.wood) { const c = m.userData.coal; m.uniforms.uColor.value.copy(m.userData.base).multiplyScalar(c ? 1 : lerp(1, 0.16, burnt)); const g = (c ? 1.0 : 0.42 * burnt) * heat * (0.88 + 0.12 * Math.sin(this.t * 2.3 + (c ? 0 : 1.7))) / E * (c ? 5.2 : 3.2) * lerp(1, 0.75, day / 3); m.uniforms.uEmis.value.set(g, g * 0.17, g * 0.022); }
  }
  save() { const { id, kind, x, y, z, yaw, lit, fuel, k, ember, wet, green, char, slots, pot, home } = this; return { id, kind, x, y, z, yaw, lit, fuel, k, ember, wet, green, char, slots, pot, home }; }
  get hours() { return this.fuel / 60; }
  get label() { return this.kind === 'stove' ? 'Wood stove' : this.kind === 'hearth' ? 'Hearth' : this.kind === 'signal' ? 'Signal fire' : 'Campfire'; }
  get state() { return this.lit ? (this.k > 0.75 ? 'Burning hot' : this.k > 0.4 ? 'Burning steadily' : 'Burning low') : this.ember > 0.12 ? 'Glowing embers' : this.fuel > 0 ? (this.wet > 0.45 ? 'Laid, but wet' : 'Laid, unlit') : 'Cold'; }
  // how much of the weather reaches it
  exposure() { if (this.K.inside) return { rain: 0, wind: 0 }; const s = this.g.builds.shelterAt(this.x, this.z), can = this.g.world.land.canopy(this.x, this.z); return { rain: (1 - s.rain * 0.85) * (1 - can * 0.45), wind: (1 - s.wind * 0.5) * (1 - can * 0.45) }; }
  canTake(id) { return !!ITEMS[id]?.fuel && this.fuel < this.K.max - 5; }
  add(id, n = 1) {
    const g = this.g; let used = 0; for (let i = 0; i < n && this.canTake(id) && g.inv.take(id, 1); i++) { this.fuel = Math.min(this.K.max, this.fuel + ITEMS[id].fuel * (1 + 0.04 * (g.body.lvl('fire') - 1))); if (ITEMS[id].smoke) this.green = Math.min(3, this.green + 1); used++; }
    if (used) { g.audio?.play('pick_wood', { pos: this, gain: 0.7 }); if (this.lit) this.puff(5, 0.5); if (!this.lit && this.ember > 0.25) this.rekindle(); } return used;
  }
  rekindle() { this.lit = true; this.k = 0.12; this.g.audio?.play('ignite', { pos: this, gain: 0.5 }); this.g.say('The embers catch again.'); }
  // odds of a spark taking, 0..1
  chance(src, tinder) {
    const g = this.g, w = g.world.w || {}, e = this.exposure(), T = tinder ? ITEMS[tinder].tinder : 0; if (src === 'oil') return 0.99; if (src === 'flame') return 0.96;
    let p = src === 'match' ? 0.42 + 0.56 * T : (T >= 0.8 ? 0.34 + 0.34 * T : 0.10 * T); p += (g.body.lvl('fire') - 1) * (src === 'match' ? 0.05 : 0.09); p *= 1 - (src === 'match' ? 0.62 : 0.2) * clamp((w.wind || 0) * e.wind); p *= 1 - 0.78 * clamp((w.rain || 0) * 1.3) * e.rain; p *= 1 - 0.55 * this.wet; if (g.body.stage >= 2) p *= 0.8; return clamp(p, 0.02, 0.98);
  }
  light() { this.lit = true; this.k = 0.16; this.wet *= 0.4; this.g.audio?.play('ignite', { pos: this, gain: 0.9 }); this.puff(10, 0.8); }
  kindle(src, t, T) { // while he kneels at it: sparks with every stroke, then a thread of smoke where he breathes on it
    const g = this.g, end = (src === 'ferro' ? 0.56 : 0.24) * T, n = src === 'ferro' ? Math.floor(Math.min(t, end - 0.2) * 1.55 + 0.76) : t > 0.15 ? 1 : 0; if (t < (this.kt ?? 0)) this.kn = 0; this.kt = t; const p = g.player.p, d = Math.hypot(p.x - this.x, p.z - this.z) || 1, ux = (p.x - this.x) / d, uz = (p.z - this.z) / d, x = this.x + ux * 0.16, z = this.z + uz * 0.16, y = this.y + this.K.y + 0.10;
    if (n > (this.kn || 0)) { this.kn = n; g.audio?.play(src === 'ferro' ? 'ferro_strike' : 'match_strike', { pos: this, gain: 0.8, rate: 0.95 + Math.random() * 0.1 }); if (src === 'ferro') { this.flash = 1; g.world.puffs.burst('spark', 34, () => { const a = r1() * 1.1, v = 0.5 + Math.random() * 1.9; return { x: x + ux * 0.05 + r1() * 0.012, y: y + 0.12, z: z + uz * 0.05 + r1() * 0.012, vx: v * (-ux * Math.cos(a) + uz * Math.sin(a)), vy: r1() * 1.1 - 0.4, vz: v * (-uz * Math.cos(a) - ux * Math.sin(a)), life: 0.15 + Math.random() * 0.5, s0: 0.0075, s1: 0.002, c: [1, 0.6, 0.22], a: 1, em: 1, g: 5.5, drag: 1.1, floor: this.y + 0.02 }; }); } }
    if (t > end) { const k = (t - end) / Math.max(0.1, T - end); this.breath = k; if (Math.random() < 0.35 * k) g.world.puffs.emit('steam', { x: x + r1() * 0.03, y, z: z + r1() * 0.03, vx: r1() * 0.05, vy: 0.35, vz: r1() * 0.05, life: 1.6, s0: 0.03, s1: 0.26, c: [0.62, 0.62, 0.64], a: 0.16 * k, drag: 0.8, wind: 0.7 }); }
  }
  douse() { if (this.lit || this.ember > 0.1) { this.g.audio?.play('extinguish_hiss', { pos: this }); this.g.world.puffs.burst('steam', 14, () => ({ x: this.x + r1() * 0.25, y: this.y + 0.2, z: this.z + r1() * 0.25, vx: r1() * 0.4, vy: 1.2, vz: r1() * 0.4, life: 2.2, s0: 0.2, s1: 1.1, c: [0.8, 0.8, 0.8], a: 0.3 })); } const c = this.lit ? Math.min(4, Math.floor(this.char / 40)) : 0; this.lit = false; this.k = 0; this.ember = 0; this.wet = 0.5; this.char = 0; return c; }
  puff(n, s) { this.g.world.puffs.burst('spark', n, () => ({ x: this.x + r1() * 0.15, y: this.y + this.K.y + 0.2, z: this.z + r1() * 0.15, vx: r1() * 0.7 * s, vy: 1.6 + Math.random() * 1.6, vz: r1() * 0.7 * s, life: 0.8 + Math.random() * 1.3, s0: 0.012, s1: 0.004, c: [1, 0.45, 0.12], a: 1, em: 1, g: -0.4, drag: 0.8, wind: 1 })); }
  heat(px, py, pz) { // watts reaching a person at this point
    if (this.k < 0.02 && this.ember < 0.1) return 0; const d2 = (px - this.x) ** 2 + (pz - this.z) ** 2 + ((py - this.y) * 0.6) ** 2, I = Math.max(this.k * (0.55 + 0.45 * clamp(this.fuel / 90)), this.ember * 0.3); let W = this.K.watts * I / (d2 + 0.6); const rf = this.g.builds.reflectorBoost(this, px, pz); W *= 1 + rf; return Math.min(this.kind === 'signal' ? 420 : 340, W);
  }
  // ---- cooking ----
  cookable(id) { return !!ITEMS[id]?.food?.cook; }
  put(id) { const i = this.slots.findIndex((s, n) => !s && n < this.K.slots); if (i < 0 || !this.cookable(id) || !this.g.inv.take(id, 1)) return false; this.slots[i] = { id, t: 0, T: ITEMS[id].food.time }; this.showSlot(i); this.g.audio?.play('drop_soft', { pos: this, gain: 0.5 }); return true; }
  slotState(s) { const win = 2.1 + 0.25 * (this.g.body.lvl('cook') - 1), u = s.t / s.T; return u < 1 ? { u, s: 'cooking' } : u < win ? { u: 1, s: 'done', burn: (u - 1) / (win - 1) } : { u: 1, s: 'burnt' }; }
  takeSlot(i) { const s = this.slots[i]; if (!s) return null; const st = this.slotState(s), g = this.g; let id = s.id; if (st.s === 'done') { id = ITEMS[s.id].food.cook; const l = g.body.lvl('cook'); let n = 1; if (Math.random() < 0.07 * (l - 1)) n++; g.inv.add(id, n); g.body.gain('cook', 5); g.stats.cooked++; g.event('cooked', { id }); } else if (st.s === 'burnt') { id = 'charcoal'; g.inv.add('charcoal', 1); g.say(name(s.id) + ' burnt to charcoal.'); } else g.inv.add(id, 1); this.slots[i] = null; this.showSlot(i); g.audio?.play('pick_plant', { gain: 0.6 }); return id; }
  showSlot(i) { const g = this.g; if (this.meshes[i]) { g.unshow(this.meshes[i]); this.meshes[i] = null; } const s = this.slots[i]; if (!s) return; const st = this.slotState(s).s, id = st === 'cooking' ? s.id : st === 'done' ? ITEMS[s.id].food.cook : 'charcoal'; const m = g.show(id), a = this.yaw + 0.7 + i * 2.09, R = this.kind === 'stove' ? 0.21 : 0.44; m.position.set(this.x + Math.cos(a) * R, this.y + (this.kind === 'stove' ? 0.89 : 0.17), this.z + Math.sin(a) * R); m.rotation.y = -a; m.scale.setScalar(0.9); this.meshes[i] = m; s.shown = st; }
  // ---- water ----
  setPot(q, kind) { const g = this.g; if (this.pot) return false; const T = (3 + q.water * 7) * (kind === 'tea' ? 1.15 : 1); if (kind === 'tea') { if (!g.inv.take('needles', 2)) return false; } this.pot = { id: q.id, water: q.water, clean: q.clean, kind, t: 0, T, cups: kind === 'tea' ? 3 : 0 }; g.inv.drop(q, 1); this.showPot(); g.audio?.play('pick_metal', { pos: this, gain: 0.7 }); return true; }
  takePot() { const p = this.pot, g = this.g; if (!p) return; if (!g.inv.has('tin') || p.id !== 'tin') g.inv.add(p.id, 1, { water: p.water, clean: p.clean }); else g.inv.add('tin', 1, { water: p.water, clean: p.clean }); this.pot = null; this.showPot(); g.audio?.play('pick_metal', { gain: 0.7 }); }
  drinkTea() { const p = this.pot; if (!p || p.kind !== 'tea' || p.t < p.T || p.cups < 1) return false; p.cups--; p.water = Math.max(0, p.water - 0.3); const b = this.g.body; b.drink(0.3); b.warmDrink = Math.max(b.warmDrink, 1.4); b.sick = Math.max(0, b.sick - 0.12); this.g.audio?.play('drink', { gain: 0.7 }); this.g.event('tea'); if (p.cups < 1) p.kind = 'boil'; return true; }
  showPot() { const g = this.g; if (this.potMesh) { g.unshow(this.potMesh); this.potMesh = null; } if (!this.pot) return; const m = g.show(this.pot.id), a = this.yaw + 2.8; if (this.kind === 'stove') m.position.set(this.x + Math.cos(a) * 0.2, this.y + 0.877, this.z + Math.sin(a) * 0.2); else m.position.set(this.x + Math.cos(a) * 0.3, this.y + 0.13, this.z + Math.sin(a) * 0.3); this.potMesh = m; }
  tell(text, tone) { const g = this.g, s = g.sleeping; if (s?.rest && g.near(this, 5)) g.wake(text, tone, s.fire === this ? this : null); else g.say(text, tone); } // resting beside it, you notice and get up
  // ---- each frame ----
  update(dt, dh) {
    const g = this.g, w = g.world.w || {}, P = g.world.puffs, min = dh * 60; this.t += dt; const e = this._e = (this._et = (this._et || 0) - dt) <= 0 || !this._e ? (this._et = 0.5, this.exposure()) : this._e; const rain = (w.rain || 0) * e.rain, wind = (w.wind || 0) * e.wind;
    if (this.lit) {
      const goal = clamp(0.28 + this.fuel / 110) * (1 - 0.45 * clamp(rain * 1.2)); this.k = damp(this.k, goal, this.k < goal ? 0.22 : 0.6, Math.max(dt, min * 0.12)); this.fuel -= min * (0.72 + 0.4 * this.k) * (1 + 0.45 * wind + 1.3 * rain); this.char += min * 0.4; this.ember = Math.min(1, this.ember + min * 0.03); this.green = Math.max(0, this.green - min * 0.06); this.wet = Math.max(0, this.wet - min * 0.1);
      if (this.fuel <= 0) { this.fuel = 0; this.lit = false; if (this.kind !== 'signal') g.near(this, 40) && this.tell(this.ember > 0.25 ? 'The fire has burned down to embers.' : 'The fire has gone out.'); } else if (rain > 0.55 && this.fuel < 45 && Math.random() < min * 0.02) { this.lit = false; this.ember *= 0.3; g.audio?.play('extinguish_hiss', { pos: this }); g.near(this, 60) && this.tell('The rain has put the fire out.', 'bad'); }
    } else { this.k = damp(this.k, 0, 0.8, Math.max(dt, min * 0.2)); this.ember = Math.max(0, this.ember - min * (0.0055 + 0.03 * rain + 0.004 * wind)); this.wet = clamp(this.wet + dh * (rain * 2.2 - 0.12 * (1 - (w.wet || 0)))); if (this.ember > 0.3 && this.fuel > 20 && this.wet < 0.3 && Math.random() < min * 0.02) this.rekindle(); }
    const hot = this.k * clamp(0.5 + this.fuel / 160); if (hot > 0.12 || this.ember > 0.3) { const sp = Math.max(hot, this.ember * 0.35); for (let i = 0; i < 3; i++) { const s = this.slots[i]; if (!s) continue; s.t += min * lerp(0.35, 1.25, clamp(sp)); const q = this.slotState(s); if (q.s !== s.shown) { this.showSlot(i); if (q.s === 'done' && g.near(this, 12)) { g.audio?.ui('craft'); this.tell(name(ITEMS[s.id].food.cook) + ' is ready.'); } } else if (q.burn > 0.7 && !s.warned) { s.warned = 1; if (g.near(this, 12)) this.tell(name(ITEMS[s.id].food.cook) + ' is starting to burn.', 'bad'); } } if (this.pot) { const p = this.pot, was = p.t >= p.T; p.t += min * lerp(0.4, 1.3, clamp(sp)); if (!was && p.t >= p.T) { p.clean = 1; if (g.near(this, 12)) { this.tell(p.kind === 'tea' ? 'The tea is ready.' : 'The water has boiled. It is safe to drink.'); } g.event('boiled'); } } }
    // what you see and hear
    if (this.lay && Math.hypot(g.cam.position.x - this.x, g.cam.position.z - this.z) < 70) this.layLook();
    const n = Math.sin(this.t * 9.1) * 0.05 + Math.sin(this.t * 23.7 + 1.3) * 0.05 + Math.sin(this.t * 3.7) * 0.07 + (Math.random() - 0.5) * 0.05, k = this.k; const far = Math.hypot(g.cam.position.x - this.x, g.cam.position.z - this.z);
    this.flame?.set(this.x, this.y + this.K.y, this.z, clamp(k * 1.1) * (1 + n * 0.5), this.K.w * lerp(0.7, 1.05, k), this.K.h * lerp(0.42, 1, k) * (1 + n * 0.7));
    if (this.flash > 0.03 || this.breath > 0) { const q = this.flash || 0, w = (this.breath || 0) * 0.12 * (0.7 + 0.3 * Math.sin(this.t * 5)); g.world.light(this.x, this.y + this.K.y + 0.16, this.z, 7, 0.030 * q + 0.020 * w, 0.017 * q + 0.007 * w, 0.008 * q + 0.002 * w); this.flash = q * Math.exp(-dt * 20); this.breath = Math.max(0, (this.breath || 0) - dt * 1.5); }
    const L = this.K.light * (k * (1 + n * 1.6) + this.ember * 0.05); if (L > 0.0006) g.world.light(this.x + n * 0.05, this.y + (this.kind === 'stove' ? 0.42 : this.kind === 'signal' ? 1.5 : 0.55), this.z + (this.kind === 'stove' ? 0 : n * 0.05), this.K.range, L, L * (this.kind === 'stove' ? 0.56 : 0.47), L * (this.kind === 'stove' ? 0.25 : 0.15));
    if (far < 260 && k > 0.05) { this.smokeT += dt * (this.kind === 'signal' ? 9 : 3.4 + 7 * clamp(this.green)); while (this.smokeT > 1) { this.smokeT -= 1; const big = this.kind === 'signal', st = this.kind === 'stove' || this.kind === 'hearth' && this.chimney, G = clamp(this.green) + (big ? 1 : 0), top = st ? this.chimney : null; P.emit('smoke', { x: (top ? top.x : this.x) + r1() * 0.12, y: (top ? top.y : this.y + this.K.y + (big ? 1.5 : 0.62)), z: (top ? top.z : this.z) + r1() * 0.12, vx: r1() * 0.12, vy: (big ? 2.2 : 0.95) + Math.random() * 0.4, vz: r1() * 0.12, life: big ? 15 : 6.5 + 3 * G, s0: big ? 0.7 : 0.16, s1: big ? 7 : 1.7 + 1.7 * G, c: big || G > 0.4 ? [0.78, 0.78, 0.77] : [0.46, 0.45, 0.44], a: (big ? 0.42 : 0.1 + 0.2 * G) * clamp(k * 1.6), g: -0.12, drag: 0.35, wind: 1, spin: r1() * 0.4 }); } if (this.flame && far < 40) { this.sparkT += dt * (1.5 + 5 * k) * (this.kind === 'signal' ? 4 : 1); while (this.sparkT > 1) { this.sparkT -= 1; this.puff(1, 0.6); } } }
    const A = g.audio; if (A) { const on = k > 0.08 && far < 60; if (on && !this.snd) this.snd = A.loop(k > 0.45 || this.kind === 'signal' ? 'fire_loop' : 'fire_small_loop', { pos: this, gain: 0.01, ref: this.kind === 'signal' ? 6 : 2.4 }); if (this.snd) { if (!on) { this.snd.stop(0.6); this.snd = null; } else this.snd.set({ gain: clamp(0.25 + k * 0.75) * (this.kind === 'signal' ? 1.3 : 0.9) }); } const cook = on && this.slots.some((s) => s && s.t < s.T * 1.6), boil = on && this.pot && this.pot.t > this.pot.T * 0.6; if (cook && !this.siz) this.siz = A.loop('sizzle_loop', { pos: this, gain: 0.35, ref: 1.6 }); else if (!cook && this.siz) { this.siz.stop(0.4); this.siz = null; } if (boil && !this.boil) this.boil = A.loop('boil_loop', { pos: this, gain: 0.4, ref: 1.6 }); else if (!boil && this.boil) { this.boil.stop(0.5); this.boil = null; } if (on && Math.random() < dt * 0.35 * k) A.play('ember_pop', { pos: this, gain: 0.35 + Math.random() * 0.4, rate: 0.85 + Math.random() * 0.4 }); }
    if (this.K.h && k > 0.25 && this.pot && this.pot.t > this.pot.T * 0.75 && Math.random() < dt * 5) P.emit('steam', { x: this.potMesh.position.x, y: this.potMesh.position.y + 0.25, z: this.potMesh.position.z, vy: 0.5, life: 1.2, s0: 0.05, s1: 0.3, c: [0.85, 0.85, 0.85], a: 0.18, wind: 0.5 });
    const p = g.player.p; if (k > 0.2 && this.kind !== 'stove' && Math.hypot(p.x - this.x, p.z - this.z) < (this.kind === 'signal' ? 0.95 : 0.36) && Math.abs(p.y - this.y) < 0.7) g.burn(dt);
  }
  dispose() { if (this.lay) { this.g.unshow(this.lay); for (const m of this.wood) m.dispose(); } this.flame?.dispose(); this.snd?.stop(0.2); this.siz?.stop(0.1); this.boil?.stop(0.1); for (const m of this.meshes) if (m) this.g.unshow(m); if (this.potMesh) this.g.unshow(this.potMesh); }
}

export class Fires {
  constructor(game) { this.g = game; this.list = []; this.next = 1; }
  add(o) { const f = new Fire(this.g, { ...o, id: o.id || this.next++ }); this.next = Math.max(this.next, f.id + 1); this.list.push(f); return f; }
  remove(f) { const i = this.list.indexOf(f); if (i >= 0) { this.list.splice(i, 1); f.dispose(); } }
  update(dt, dh) { for (const f of this.list) f.update(dt, dh); }
  heat(p, y = 0.7) { let w = 0; for (const f of this.list) w += f.heat(p.x, p.y + y, p.z); return Math.min(420, w); }
  nearest(p, r, lit) { let b = null, bd = r; for (const f of this.list) { if (lit && !f.lit) continue; const d = Math.hypot(f.x - p.x, f.z - p.z); if (d < bd) { bd = d; b = f; } } return b; }
  brightness(p) { let b = 0; for (const f of this.list) if (f.k > 0.1) { const d = Math.hypot(f.x - p.x, f.z - p.z); b = Math.max(b, f.k * smooth(f.kind === 'signal' ? 40 : 20, 5, d)); } return b; } // animals read this
  save() { return this.list.map((f) => f.save()); }
  clear() { for (const f of this.list) f.dispose(); this.list = []; }
}
