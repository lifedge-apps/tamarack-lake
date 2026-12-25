// Wildlife rigs: turns a wild_*.json (glTF) into an animated animal. See createRig at the bottom.
// Every joint has an identity bind rotation, so a bone's local rotation is a pure delta about the model axes (+Z forward, +Y up, +X = the animal's left).
import * as THREE from '../../vendor/three.module.js';
import { vrot } from './rmath.js';
import { QuadAnim, QUAD_ACTIONS } from './quad.js';
import { BirdAnim, BIRD_ACTIONS } from './bird.js';
import { FishAnim, FISH_ACTIONS } from './fish.js';
import { HopAnim, HOP_ACTIONS } from './hop.js';
import { ReptileAnim, REPTILE_ACTIONS } from './reptile.js';
import { SnakeAnim, SNAKE_ACTIONS } from './snake.js';

export const WILD_FILES = {
  deer_buck: 'wild_deer_buck.json', deer_doe: 'wild_deer_doe.json', bear: 'wild_bear.json', wolf: 'wild_wolf.json', fox: 'wild_fox.json', hare: 'wild_hare.json', beaver: 'wild_beaver.json',
  loon: 'wild_loon.json', mallard: 'wild_mallard.json', goose: 'wild_goose.json', raven: 'wild_raven.json', eagle: 'wild_eagle.json',
  perch: 'wild_perch.json', trout: 'wild_trout.json', walleye: 'wild_walleye.json', pike: 'wild_pike.json', bass: 'wild_bass.json',
  // Alaska
  grizzly: 'wild_grizzly.json', moose: 'wild_moose.json', caribou: 'wild_caribou.json', ptarmigan: 'wild_ptarmigan.json', sockeye: 'wild_sockeye.json', laketrout: 'wild_laketrout.json', grayling: 'wild_grayling.json', burbot: 'wild_burbot.json', porcupine: 'wild_porcupine.json',
  // northern Australia
  wallaby: 'wild_wallaby.json', croc: 'wild_croc.json', goanna: 'wild_goanna.json', dingo: 'wild_dingo.json', maggoose: 'wild_maggoose.json', cockatoo: 'wild_cockatoo.json', kookaburra: 'wild_kookaburra.json', wedgetail: 'wild_wedgetail.json', barra: 'wild_barra.json', grunter: 'wild_grunter.json', catfish: 'wild_catfish.json', snake: 'wild_snake.json', pig: 'wild_pig.json',
};
export const WILD_ACTIONS = { ...QUAD_ACTIONS, ...BIRD_ACTIONS, ...FISH_ACTIONS, ...HOP_ACTIONS, ...REPTILE_ACTIONS, ...SNAKE_ACTIONS };
const ANIM = { quad: QuadAnim, bird: BirdAnim, fish: FishAnim, hop: HopAnim, reptile: ReptileAnim, snake: SnakeAnim };
const COAT = { fish: [0.62, 0], bird: [0.88, 0.35], reptile: [0.70, 0], snake: [0.55, 0] }; // roughness and fuzz by body plan; fur is [0.88, 1]

const TPL = new WeakMap();
// One template per parsed gltf: rest skeleton, metre-space geometry and one material per makeMaterial function. All rigs of a species share it.
function template(gltf) {
  let t = TPL.get(gltf); if (t) return t;
  let ex = null; const src = []; gltf.scene.updateMatrixWorld(true);
  gltf.scene.traverse((o) => { if (o.userData && o.userData.kind) ex = o.userData; if (o.isSkinnedMesh) src.push(o); });
  if (!src.length) throw new Error('wildlife model has no skinned mesh');
  const sb = src[0].skeleton.bones, n = sb.length, names = sb.map((b) => b.name), idx = {}, parent = new Int16Array(n), rest = new Float64Array(n * 3), off = new Float64Array(n * 3), inv = [];
  names.forEach((s, i) => { idx[s] = i; }); const loc = sb.map((b) => b.position.toArray());
  for (let i = 0; i < n; i++) { const p = sb.indexOf(sb[i].parent); parent[i] = p; for (let k = 0; k < 3; k++) { off[i * 3 + k] = loc[i][k]; rest[i * 3 + k] = loc[i][k] + (p >= 0 ? rest[p * 3 + k] : 0); } inv.push(new THREE.Matrix4().makeTranslation(-rest[i * 3], -rest[i * 3 + 1], -rest[i * 3 + 2])); }
  const parts = src.map((m) => {
    const g = m.geometry, a = g.attributes.position, u = m.userData.qs ? m.userData : g.userData, s = u.qs || 1, o = u.qo || [0, 0, 0], c = a.count, p = new Float32Array(c * 3);
    for (let i = 0; i < c; i++) { p[i * 3] = a.getX(i) * s + o[0]; p[i * 3 + 1] = a.getY(i) * s + o[1]; p[i * 3 + 2] = a.getZ(i) * s + o[2]; }
    const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.BufferAttribute(p, 3)); for (const k of ['normal', 'uv', 'skinIndex', 'skinWeight', '_fur', '_scl']) if (g.attributes[k]) q.setAttribute(k, g.attributes[k]); q.setIndex(g.index); q.computeBoundingSphere(); q.computeBoundingBox();
    return { geo: q, name: m.name, lod: m.userData.lod || 0, eye: m.userData.part === 'eye', map: m.material.map, normalMap: m.material.normalMap, rough: m.material.roughness };
  });
  // body clearances and half width, read off the skinned mesh so lying and dead poses rest on the ground
  const co = parts.find((p) => !p.lod && !p.eye), P = co.geo.attributes.position, SI = co.geo.attributes.skinIndex, SW = co.geo.attributes.skinWeight, clear = {}, wide = {}; let te = [0, 0, 1e9, 0], tl = -1; const t1 = ex && ex.kind === 'quad' && idx.tail1 != null ? idx.tail1 * 3 : -1; // a hanging tail ends where it is farthest from its root, any other at its rearmost point
  for (let i = 0; i < P.count; i++) { let b = 0, w = 0; for (let k = 0; k < 4; k++) { const v = SW.getComponent(i, k); if (v > w) { w = v; b = SI.getComponent(i, k); } } const nm = names[b]; if (w < 0.45) continue; const y = P.getY(i), x = Math.abs(P.getX(i)); clear[nm] = Math.min(clear[nm] ?? 1e9, y); wide[nm] = Math.max(wide[nm] || 0, x); if (!nm.startsWith('tail')) continue; if (t1 >= 0) { const e = Math.hypot(y - rest[t1 + 1], P.getZ(i) - rest[t1 + 2]); if (e > tl) { tl = e; te = [0, y, P.getZ(i), 0.012]; } } else if (P.getZ(i) < te[2]) te = [0, y, P.getZ(i), 0.012]; }
  t = { names, idx, parent, rest, off, inv, parts, ex: ex || {}, clear, wide, tailEnd: te, n, mats: new Map(), J: (s) => { const i = idx[s] * 3; return [rest[i], rest[i + 1], rest[i + 2]]; } };
  TPL.set(gltf, t); return t;
}
const GLOSS = '#include <roughnessmap_fragment>\n roughnessFactor = mix(0.12, roughnessFactor, clamp((diffuseColor.a - 0.4) / 0.6, 0.0, 1.0));';
function defaultMaterial(o) {
  const m = new THREE.MeshStandardMaterial({ map: o.map, normalMap: o.normalMap, roughness: o.roughness, metalness: 0 });
  if (o.fuzz) { m.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <roughnessmap_fragment>', GLOSS); }; m.customProgramCacheKey = () => 'wildcoat'; }
  return m;
}
const _v = [0, 0, 0];

class Rig {
  constructor(tp, species, o) {
    this.species = species; this.kind = tp.ex.kind; this.tp = tp; this.scale = o.scale || 1; this.event = null; this.stepFoot = -1; this._ev = []; this.lod = 0;
    this.drive = { speed: 0, turn: 0, pitch: 0, roll: 0, action: 'idle', look: null, urgency: 0, wet: 0, waterY: null };
    const root = this.root = new THREE.Group(); root.name = 'wild_' + species; root.scale.setScalar(this.scale);
    const n = tp.n, bones = this.bones = tp.names.map((s) => { const b = new THREE.Bone(); b.name = s; b.matrixAutoUpdate = false; return b; });
    for (let i = 0; i < n; i++) (tp.parent[i] >= 0 ? bones[tp.parent[i]] : root).add(bones[i]);
    this.skeleton = new THREE.Skeleton(bones, tp.inv);
    this.q = new Float64Array(n * 4); this.lp = Float64Array.from(tp.off); this.sc = new Float64Array(n).fill(1); this.gq = new Float64Array(n * 4); this.gp = new Float64Array(n * 3);
    for (let i = 0; i < n; i++) this.q[i * 4 + 3] = this.gq[i * 4 + 3] = 1;
    const mk = o.makeMaterial || defaultMaterial; let ms = tp.mats.get(mk);
    if (!ms) { const c = tp.parts.find((p) => !p.eye); const base = { map: c.map, normalMap: c.normalMap, color: 0xffffff, vertexColors: false, species, fur: tp.ex.fur || null, skin: c.geo.attributes._scl ? tp.ex.skin || {} : null }; ms = { coat: mk({ ...base, roughness: (COAT[tp.ex.kind] || [0.88, 1])[0], fuzz: (COAT[tp.ex.kind] || [0.88, 1])[1], part: 'coat' }), eye: mk({ ...base, normalMap: null, roughness: 0.1, fuzz: 0, part: 'eye' }) }; if (mk.fur && tp.ex.fur && c.geo.attributes._fur) ms.fur = mk.fur({ ...base }, tp.ex); tp.mats.set(mk, ms); }
    this.meshes = []; this.lod1 = []; const H = tp.ex.height || 0.3, L = tp.ex.length || 1, rad = Math.max(L, H) * (this.kind === 'bird' ? 1.7 : this.kind === 'reptile' ? 0.75 : 1.15);
    for (const p of tp.parts) {
      const m = new THREE.SkinnedMesh(p.geo, p.eye ? ms.eye : ms.coat); m.name = p.name; m.castShadow = !p.eye; m.receiveShadow = true; m.bind(this.skeleton, new THREE.Matrix4()); m.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, this.kind === 'quad' ? H * 0.6 : tp.ex.cy || 0, 0), rad);
      m.userData.part = p.eye ? 'eye' : 'coat'; m.userData.wet = 0; m.visible = !p.lod; root.add(m); (p.lod ? this.lod1 : this.meshes).push(m);
    }
    if (ms.fur) { const c = tp.parts.find((p) => !p.eye && !p.lod), m = this.furMesh = mk.furMesh(c.geo, ms.fur, this); m.bind(this.skeleton, new THREE.Matrix4()); m.boundingSphere = this.meshes[0].boundingSphere; root.add(m); }
    this.bounds = { radius: rad * this.scale, height: (tp.ex.headTop || H) * this.scale, length: L * this.scale };
    this.ground = o.ground || (() => 0); this.eye = tp.ex.eyes ? tp.ex.eyes[0] : [0, H, 0.3 * L]; this.mouthRest = tp.ex.mouth || [0, H, 0.4 * L];
    this.hi = tp.idx.head; this.canMove = true; this.anim = new (ANIM[this.kind] || FishAnim)(this, tp, species, o); this.actions = WILD_ACTIONS[species] || ['idle'];
    this.update(1e-3);
  }
  emit(name, foot = -1) { if (this._ev.length < 8) this._ev.push(name, foot); }
  // global (root space) transform of bone i from its parent's
  fk(i) {
    const p = this.tp.parent[i], q = this.q, gq = this.gq, gp = this.gp, lp = this.lp, a = i * 4, b = i * 3;
    if (p < 0) { gq[a] = q[a]; gq[a + 1] = q[a + 1]; gq[a + 2] = q[a + 2]; gq[a + 3] = q[a + 3]; gp[b] = lp[b]; gp[b + 1] = lp[b + 1]; gp[b + 2] = lp[b + 2]; return; }
    const c = p * 4, ax = gq[c], ay = gq[c + 1], az = gq[c + 2], aw = gq[c + 3], bx = q[a], by = q[a + 1], bz = q[a + 2], bw = q[a + 3];
    gq[a] = aw * bx + ax * bw + ay * bz - az * by; gq[a + 1] = aw * by - ax * bz + ay * bw + az * bx; gq[a + 2] = aw * bz + ax * by - ay * bx + az * bw; gq[a + 3] = aw * bw - ax * bx - ay * by - az * bz;
    vrot(_v, gq, p, lp[b], lp[b + 1], lp[b + 2]); gp[b] = gp[p * 3] + _v[0]; gp[b + 1] = gp[p * 3 + 1] + _v[1]; gp[b + 2] = gp[p * 3 + 2] + _v[2];
  }
  write() { // local matrices straight into the bones (skips Euler syncing and compose)
    const { q, lp, sc, bones } = this;
    for (let i = 0, n = bones.length; i < n; i++) {
      const a = i * 4, b = i * 3, x = q[a], y = q[a + 1], z = q[a + 2], w = q[a + 3], s = sc[i], e = bones[i].matrix.elements, x2 = x + x, y2 = y + y, z2 = z + z, xx = x * x2, xy = x * y2, xz = x * z2, yy = y * y2, yz = y * z2, zz = z * z2, wx = w * x2, wy = w * y2, wz = w * z2;
      e[0] = (1 - yy - zz) * s; e[1] = (xy + wz) * s; e[2] = (xz - wy) * s; e[4] = (xy - wz) * s; e[5] = (1 - xx - zz) * s; e[6] = (yz + wx) * s; e[8] = (xz + wy) * s; e[9] = (yz - wx) * s; e[10] = (1 - xx - yy) * s; e[12] = lp[b]; e[13] = lp[b + 1]; e[14] = lp[b + 2];
    }
    bones[0].matrixWorldNeedsUpdate = true;
  }
  update(dt) {
    dt = dt > 0 ? (dt > 0.12 ? 0.12 : dt) : 0; this.anim.update(dt); this.write();
    if (this._ev.length) { this.event = this._ev.shift(); this.stepFoot = this._ev.shift(); } else { this.event = null; this.stepFoot = -1; }
    const sh = !!this.anim.shut; if (sh !== this._sh) { this._sh = sh; for (const m of this.meshes) if (m.userData.part === 'eye') m.visible = !this.lod && !sh; } // blink and sleep: hiding the eyeball leaves the closed lid
    const w = this.drive.wet || 0; if (w !== this._wet) { this._wet = w; for (const m of this.meshes) m.userData.wet = w; for (const m of this.lod1) m.userData.wet = w; }
  }
  _pt(o, x, y, z) { // a point given in head bone rest space -> world
    const i = this.hi, r = this.tp.rest; vrot(_v, this.gq, i, x - r[i * 3], y - r[i * 3 + 1], z - r[i * 3 + 2]); const g = this.gp, s = this.scale, X = (_v[0] + g[i * 3]) * s, Y = (_v[1] + g[i * 3 + 1]) * s, Z = (_v[2] + g[i * 3 + 2]) * s, p = this.root.position;
    if (this.root.rotation.x || this.root.rotation.z) return o.set(X, Y, Z).applyQuaternion(this.root.quaternion).add(p);
    const h = this.root.rotation.y, c = Math.cos(h), n = Math.sin(h); return o.set(p.x + X * c + Z * n, p.y + Y, p.z - X * n + Z * c);
  }
  headWorld(o) { return this._pt(o, 0, this.eye[1], this.eye[2]); }
  mouthWorld(o) { return this._pt(o, this.mouthRest[0], this.mouthRest[1], this.mouthRest[2]); }
  setLOD(l) { l = l ? 1 : 0; if (l && !this.lod1.length) l = 0; if (l === this.lod) return; this.lod = l; for (const m of this.meshes) m.visible = !l && !(this._sh && m.userData.part === 'eye'); for (const m of this.lod1) m.visible = !!l; if (this.furMesh) this.furMesh.visible = !l; }
  reset() { this.anim.reset?.(); } // call after a teleport if you do not want a step into place
  dispose() { this.root.removeFromParent(); this.skeleton.dispose(); } // geometry, textures and materials are shared by the species and stay alive
}

/** gltf: result of GLTFLoader (may be reused for any number of rigs). species: a key of WILD_FILES. opts: { makeMaterial, ground:(x,z)=>y, scale, seed } */
export function createRig(gltf, species, opts = {}) { return new Rig(template(gltf), species, opts); }
