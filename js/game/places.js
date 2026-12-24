// The named places around the lake: what stands there, what can be found, and what it is good for.
import * as THREE from '../../vendor/three.module.js';
import { POI } from '../world/land.js';
import { W as Here } from '../world/worlds/index.js';
import { Inventory, ITEMS, name } from './items.js';
import { clamp, damp, hash2, lerp } from '../util.js';
import { setG } from '../render/globals.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const S = (id, n = 1, x = {}) => ({ id, n, ...x });
const CRATES = {
  camp:    { name: 'Outfitter’s crate', items: [S('beans', 1), S('cordage', 2), S('bandage', 1), S('matches', 3)] },
  cabin:   { name: 'Trapper’s crate', items: [S('wire', 3), S('batteries', 1), S('bandage', 2), S('hook', 1)] },
  lookout: { name: 'Survey cache', items: [S('ferro', 1, { cond: 1 }), S('medkit', 1, { uses: 3 }), S('granola', 2)] },
  island:  { name: 'Tackle box', items: [S('hook', 3), S('lure', 2), S('cordage', 1)] },
};

export class Places {
  constructor(game, saved) {
    this.g = game; this.spots = []; this.taken = new Set(saved?.taken || []); this.found = new Set(saved?.found || []); this.box = {}; this.door = { open: saved?.door ? 1 : 0, want: saved?.door ? 1 : 0 }; this.wood = saved?.wood ?? 5; this.t = 0;
    for (const k in CRATES) this.box[k] = new Inventory({ s: (saved?.box?.[k] || CRATES[k].items).map((q) => ({ ...q })) });
    this.fresh = !saved; this.clears = []; for (const k of Here.life.places[game.mode] || []) typeof k === 'function' ? k(this, game, V) : this[k](); if (!this.cab) { setG('uCab', 9999, 9999, 1, 0); setG('uCabO', -999, 0, 0, 0); }
  }
  save() { return { taken: [...this.taken], found: [...this.found], box: Object.fromEntries(Object.entries(this.box).map(([k, b]) => [k, b.s])), door: this.door.want, wood: this.wood }; }
  // ---- helpers ----
  put(id, x, y, z, yaw = 0, o = {}) { const g = this.g, m = g.show(id, o); m.position.set(x, y, z); m.rotation.set(o.rx || 0, yaw, o.rz || 0, 'YXZ'); m.updateMatrixWorld(true); return m; }
  ground(x, z) { return this.g.world.land.height(x, z); }
  spot(o) { const s = { r: 0.32, reach: 2.6, ...o }; this.spots.push(s); return s; }
  item(key, id, n, p, yaw, o = {}) { // a single thing lying in plain sight
    if (this.taken.has(key)) return; const g = this.g, m = this.put(id, p.x, p.y, p.z, yaw, o); const s = this.spot({ p: p.clone().add(V(0, o.dy ?? 0.08, 0)), r: o.r || 0.3, name: name(id) + (n > 1 ? ` ×${n}` : ''), opts: () => [{ label: 'Take', act: () => { this.taken.add(key); g.unshow(m); this.spots.splice(this.spots.indexOf(s), 1); g.gain(id, n, o.x || {}); g.audio?.play(o.snd || 'pick_metal', { gain: 0.7 }); g.event('loot', { id }); o.then?.(); } }] }); return s;
  }
  crate(k, id, x, z, yaw, h, o = {}) { const g = this.g, y = o.y ?? this.ground(x, z), m = this.put(id, x, y, z, yaw, o); if (!o.free) g.world.col.cyl(x, z, o.cr || 0.26, y - 0.5, y + h, m, { walk: true }); this.spot({ p: V(x, y + h * 0.7, z), r: 0.36, name: CRATES[k].name, opts: () => [{ label: this.box[k].s.length ? 'Search' : 'Open (empty)', act: () => { g.audio?.play('crate_open', { gain: 0.8 }); g.ui.openLoot(this.box[k], CRATES[k].name); g.event('crate', { k }); } }] }); return m; }
  note(k, x, y, z, yaw) { const g = this.g; this.put('note', x, y, z, yaw); this.spot({ p: V(x, y + 0.03, z), r: 0.22, name: 'Handwritten note', opts: () => [{ label: 'Read', act: () => { g.audio?.play('page'); g.journal.addNote(k); g.ui.openNote(k); } }] }); }
  // ---- the outfitter's campsite ----
  camp() {
    const g = this.g, P = POI.camp, W = g.world, at = (dx, dz) => [P.x + dx, P.z + dz]; let [x, z] = at(1.5, 1.2); this.fireAt = V(x, this.ground(x, z), z); this.put('firepit', x, this.fireAt.y - 0.02, z, 0.6); if (!g.fires.list.some((f) => f.home === -1)) g.fires.add({ kind: 'ring', x, y: this.fireAt.y + 0.03, z, yaw: 0.6, home: -1 }); this.clears.push([x, z, 1.5]);
    [x, z] = at(3.6, 2.4); this.put('stool', x, this.ground(x, z), z, 2.1); W.col.cyl(x, z, 0.2, this.ground(x, z) - 0.3, this.ground(x, z) + 0.42, 'stool', { walk: true }); [x, z] = at(-2.6, 3.4); this.crate('camp', 'crate', x, z, 0.5, 0.42, { cr: 0.34 });
    [x, z] = at(4.4, -1.8); const y = this.ground(x, z); this.pile = this.put('woodpile', x, y, z, 1.9); W.col.addLocal(this.pile.userData.colliders || [], this.pile.position, 1.9, this.pile); this.spot({ p: V(x, y + 0.45, z), r: 0.6, name: 'Woodpile', opts: () => (this.wood > 0 ? [{ label: `Take firewood (${this.wood} left)`, act: () => { this.wood--; g.gain('firewood', 1); g.audio?.play('pick_wood'); } }] : [{ label: 'Only bark and splinters left', act: () => g.say('Nothing left worth burning.') }]) });
    [x, z] = at(5.2, 0.9); const st = W.scatter.put('stumpa', x, z, 0.85, 0.4, { tilt: 0.2, tint: 0.5, extra: { type: 'stump' } }); const top = st.y + 0.36; W.col.cyl(x, z, 0.3, st.y - 1, top, st, { walk: true }); this.item('hatchet', 'hatchet', 1, V(x + 0.02, top + 0.13, z), 0.7, { rx: 0.35, rz: 2.55, r: 0.4, snd: 'chop', x: { cond: 1 } });
  }
  // ---- the cabin ----
  cabin() {
    const g = this.g, P = POI.cabin, W = g.world, land = W.land; const s = land.nearestShore(P.x, P.z, {}), yaw = Math.atan2(s.x - P.x, s.z - P.z), y = P.y - 0.02, m = (this.cab = g.models.make('cabin')); m.position.set(P.x, y, P.z); m.rotation.y = yaw; W.P.scene.add(m); m.updateMatrixWorld(true); W.link.add(m, { refl: false }); W.col.addLocal(m.userData.colliders, m.position, yaw, 'cabin'); this.cy = yaw; setG('uCab', P.x, P.z, Math.cos(yaw), Math.sin(yaw));
    const F = m.userData.floor, D = m.userData.doorway; this.F = F; W.col.addLocal([{ t: 'box', x: 0, y: F.y - 0.5, z: 0, hx: F.hx + 0.25, hy: 0.5, hz: F.hz + 0.1, walk: true }, { t: 'box', x: F.step.x, y: F.step.y - 0.3, z: F.step.z, hx: F.step.hx, hy: 0.3, hz: F.step.hz, walk: true }], m.position, yaw, 'cabin'); const dc = (D.x0 + D.x1) / 2; this.doorCol = W.col.addLocal([{ t: 'box', x: dc, y: F.y + 0.95, z: D.z, hx: (D.x1 - D.x0) / 2, hy: 0.95, hz: 0.05 }], m.position, yaw, 'door')[0];
    const A = m.userData.anchors, w = (v) => v.clone().applyMatrix4(m.matrixWorld), at = (k, dx = 0, dy = 0, dz = 0) => w(A[k].clone().add(V(dx, dy, dz))); this.at = at; this.setDoor(this.door.open, true); this.spot({ p: w(V(dc, F.y + 1.0, D.z)), r: 0.5, reach: 2.5, name: 'Cabin door', opts: () => [{ label: this.door.want ? 'Close the door' : 'Open the door', act: () => { this.door.want = this.door.want ? 0 : 1; g.audio?.play('door_creak', { pos: w(V(dc, 1.3, D.z)) }); } }] });
    const st = at('stove'); const sm = this.put('stove', st.x, st.y, st.z, yaw + Math.PI * 0.0); sm.name = 'stove'; W.col.cyl(st.x, st.z, 0.3, st.y - 0.3, st.y + 0.86, 'stove'); let f = g.fires.list.find((q) => q.kind === 'stove'); if (!f) f = g.fires.add({ kind: 'stove', x: st.x, y: st.y, z: st.z, yaw, home: -3, fuel: 0 }); f.chimney = { x: st.x, y: y + 4.75, z: st.z }; this.stove = f;
    this.bunk = at('bunk'); this.spot({ p: this.bunk.clone(), r: 0.6, reach: 2.6, name: 'Bunk', opts: () => [{ label: 'Sleep', act: () => g.ui.openSleep('bunk') }, { label: 'Sit and rest', act: () => g.ui.openSleep('rest') }] });
    this.crate('cabin', 'milcrate', ...this.xz(w(V(-1.5, 0, 1.55))), yaw + 0.2, 0.3, { y: y + F.y, cr: 0.24 });
    const rot = yaw; this.item('lantern', 'lantern', 1, at('table', -0.28, 0, 0), rot, { dy: 0.15, x: { cond: 0.55 } }); this.item('pot', 'pot', 1, at('table', 0.22, 0, -0.08), rot + 1, { dy: 0.1 }); this.note('cabin', ...at('table', 0.0, 0.005, 0.16).toArray(), rot + 0.3); this.item('cbeans', 'beans', 2, at('shelf', 0, 0, -0.38), rot, { dy: 0.06, r: 0.18 }); this.item('cmatches', 'matches', 6, at('shelf', 0, 0, -0.12), rot + 1.5, { dy: 0.03, r: 0.14 }); this.item('bearspray', 'bearspray', 1, at('shelf', 0, 0, 0.18), rot, { dy: 0.1, r: 0.17 }); this.item('oil', 'oil', 1, at('shelf', 0, 0, 0.45), rot + 0.6, { dy: 0.1, r: 0.18 }); this.item('blanket', 'blanket', 1, this.bunk.clone().add(V(0, 0.02, 0)), rot, { dy: 0.12, r: 0.34, snd: 'cloth' });
    const ax = w(V(-F.hx + 0.10, F.y + 0.02, 0.62)); this.item('axe', 'axe', 1, ax.add(V(0, 0.45, 0)), rot + Math.PI / 2, { rz: 0.12, dy: 0.2, r: 0.42, snd: 'pick_wood', x: { cond: 0.9 } }); this.clears.push([P.x, P.z, 3.4]);
  }
  xz(v) { return [v.x, v.z]; }
  setDoor(k) { const p = this.cab.userData.parts.door; if (p) p.rotation.y = (this.cab.userData.doorway.swing || 1.9) * k; this.doorCol.off = k > 0.25; setG('uCabO', this.cab.position.y + this.F.y, k, 1, 0); }
  inCabin(x, z) { if (!this.cab) return false; const dx = x - this.cab.position.x, dz = z - this.cab.position.z, c = Math.cos(this.cy), s = Math.sin(this.cy); return Math.abs(dx * c - dz * s) < this.F.hx && Math.abs(dx * s + dz * c) < this.F.hz; }
  dryZones() { const p = this.cab?.position, o = Here.life.overhang, l = p ? [[p.x, p.z, 3.0, p.y + 3.1]] : []; if (o) l.push([o.x, o.z, 4.4, o.y + 2.6]); return l; }
  // ---- survey rock, the island, the dam ----
  lookout() { const P = POI.lookout, [x, z] = [P.x + 2.2, P.z - 1.4]; this.crate('lookout', 'milcrate', x, z, 0.9, 0.3); const y = this.ground(x - 0.75, z + 0.4); this.item('radio', 'radio', 1, V(x - 0.75, y, z + 0.4), 2.2, { dy: 0.1, r: 0.28 }); this.note('lookout', x + 0.75, this.ground(x + 0.75, z + 0.35) + 0.01, z + 0.35, 1.1); }
  island() { const g = this.g, P = POI.island, x = P.x + 1.5, z = P.z + 0.5, y = this.ground(x, z); const m = this.put('fire_ring', x, y, z, 0.3); m.userData.stages?.flat().forEach((q) => { q.visible = true; }); if (!g.fires.list.some((f) => f.home === -2)) g.fires.add({ kind: 'ring', x, y: y + 0.02, z, yaw: 0.3, home: -2 }); this.crate('island', 'tacklebox', x - 1.7, z + 0.9, 0.7, 0.2, { cr: 0.2 }); this.clears.push([x, z, 1.4]); }
  dam() {
    const g = this.g, W = g.world, land = W.land, path = land.outletPath; let i = 0, bd = 1e9; path.forEach((p, k) => { const d = Math.hypot(p[0] - POI.dam.x, p[1] - POI.dam.z); if (d < bd) { bd = d; i = k; } }); const a = path[Math.max(0, i - 2)], b = path[Math.min(path.length - 1, i + 2)], yaw = Math.atan2(b[0] - a[0], b[1] - a[1]); const x = path[i][0], z = path[i][1]; let wl = land.waterLevel(x, z); if (wl < -900) wl = 0; const m = g.models.make('dam'); m.position.set(x, wl, z); m.rotation.y = yaw; W.P.scene.add(m); W.link.add(m, { refl: true }); (g.extras ||= []).push(m); W.col.addLocal(m.userData.colliders || [], m.position, yaw, m); this.damAt = V(x, wl, z);
    let L = null; for (let r = 14; r < 40 && !L; r += 2) for (let q = 0; q < 6.28; q += 0.3) { const lx = x + Math.cos(q) * r, lz = z + Math.sin(q) * r, d = land.depth(lx, lz), sd = land.shoreDist(lx, lz); if (sd < -5 && d > 0.7 && d < 1.7) { L = V(lx, land.waterLevel(lx, lz), lz); break; } } if (L) { const l = g.models.make('lodge'); l.position.copy(L); l.rotation.y = 1.1; W.P.scene.add(l); W.link.add(l, { refl: true }); g.extras.push(l); W.col.addLocal(l.userData.colliders || [], l.position, 1.1, l); this.lodge = L; }
    this.spot({ p: V(x, wl + 0.5, z), r: 1.6, reach: 3, name: 'Beaver dam', opts: () => { const n = this.sticks ?? 4; return n > 0 ? [{ label: 'Pull dry sticks', act: () => g.gather('stick', 4, () => { this.sticks = n - 1; }, 'branch_snap', 'wood', 2, 3) }] : [{ label: 'Leave the rest to the beavers', act: () => g.say('Take any more and the lake goes with it.') }]; } });
  }
  // ---- each frame ----
  update(dt) {
    const g = this.g, p = g.player.p; if (this.door.open !== this.door.want) { this.door.open = Math.abs(this.door.open - this.door.want) < 0.01 ? this.door.want : damp(this.door.open, this.door.want, 5, dt); this.setDoor(this.door.open); }
    this.t -= dt; if (this.t > 0) return; this.t = 0.5; for (const k in POI) { if (this.found.has(k) || g.season && Here.life.ninety?.hide?.includes(k)) continue; const P = POI[k], R = Here.life.radii[k] || 20; if (Math.hypot(P.x - p.x, P.z - p.z) < R && Math.abs(P.y - p.y) < 14) { this.found.add(k); g.discover(k, P); } }
  }
}
