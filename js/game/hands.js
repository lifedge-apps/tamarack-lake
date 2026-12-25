// First-person arms: worn deerskin gloves posed joint by joint, the sleeves of a wool jacket, and whatever they are holding. In warm country they are his own bare arms.
import * as THREE from '../../vendor/three.module.js';
import { propMat, fromGltf, vmProj, bakeGeo } from '../render/props.js';
import { clamp, damp, lerp, smooth, TAU } from '../util.js';
import { W as Here } from '../world/worlds/index.js';

const D = Math.PI / 180, V = (x, y, z) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion();
const FING = ['index-finger', 'middle-finger', 'ring-finger', 'pinky-finger'];
// curls in degrees: four fingers x [knuckle, middle, tip], then thumb [across, bend, tip]
export const POSE = {
  rest:  { f: [[24, 30, 18], [28, 34, 20], [32, 38, 22], [36, 40, 22]], t: [10, 12, 14] },
  grip:  { f: [[70, 82, 38], [74, 86, 42], [76, 88, 44], [78, 86, 44]], t: [38, 30, 34] },
  fat:   { f: [[50, 62, 30], [54, 66, 32], [56, 68, 34], [56, 66, 34]], t: [30, 22, 26] },
  wide:  { f: [[26, 44, 26], [30, 46, 28], [32, 46, 28], [30, 44, 28]], t: [14, 14, 16] },
  bail:  { f: [[82, 92, 50], [84, 94, 50], [84, 94, 50], [84, 92, 50]], t: [44, 36, 30] },
  open:  { f: [[8, 14, 8], [6, 12, 8], [10, 14, 8], [14, 18, 10]], t: [0, 4, 6] },
  hook:  { f: [[18, 96, 44], [16, 98, 46], [18, 98, 46], [32, 92, 48]], t: [16, 34, 40] },
  pinch: { f: [[52, 46, 22], [58, 52, 26], [40, 44, 22], [36, 40, 20]], t: [40, 18, 18] },
};
// where a held thing sits in the hand: [x, y, z] from the palm centre, turn (deg), pose, and where the hand rests in view
const RP = [-1, -0.1, 0.25], RF = [0.42, -0.46, 0.78];
export const HOLD = { // arm = where the fist sits; thumb = which way the thumb side points; palm = which way the palm faces; fore = towards the elbow; skew = handle lying across the palm
  hatchet:    { src: 'gltf', pose: 'grip', y0: 0.005, tilt: [0, 180, 0], arm: [0.18, -0.175, -0.42], thumb: [-0.15, 0.95, 0.16], palm: RP, fore: RF, skew: 36 },
  axe:        { src: 'gltf', pose: 'grip', y0: 0.02, tilt: [0, 180, 0], arm: [0.17, -0.19, -0.47], thumb: [-0.42, 0.86, 0.02], palm: RP, fore: RF, skew: 30, two: -0.225 },
  saw:        { src: 'model', pose: 'grip', y0: -0.010, arm: [0.18, -0.165, -0.43], thumb: [-0.38, 0.62, -0.55], palm: RP, fore: RF, skew: 38 },
  bow:        { src: 'model', pose: 'grip', y0: 0, arm: [-0.12, -0.2, -0.6], thumb: [0, 1, 0], palm: [1, 0, 0], fore: [-0.4, -0.45, 0.8], skew: 10, left: true, other: true },
  knife:      { src: 'gltf', pose: 'grip', y0: -0.055, tilt: [0, 90, 0], arm: [0.17, -0.150, -0.40], thumb: [-0.42, 0.72, -0.38], palm: RP, fore: RF, skew: 30 },
  spear:      { src: 'model', pose: 'grip', y0: 0, arm: [0.21, -0.165, -0.34], thumb: [-0.12, 0.75, -0.50], palm: RP, fore: RF, skew: 46 },
  torch:      { src: 'model', pose: 'grip', y0: 0, arm: [0.24, -0.175, -0.46], thumb: [-0.10, 0.98, 0.10], palm: RP, fore: RF, skew: 16 },
  rod:        { src: 'model', pose: 'grip', pair: -0.165, y0: 0, arm: [0.16, -0.175, -0.40], thumb: [-0.08, 0.92, -0.10], palm: RP, fore: RF, skew: 42 },
  paddle:     { src: 'model', pose: 'grip', y0: -0.06, arm: [0.215, -0.205, -0.47], thumb: [-1, 0.03, 0], palm: [0.05, -0.75, -0.6], fore: [0.30, -0.62, 0.72], skew: 14, two: 0.43, flip: true, lpalm: [0, -0.75, -0.6], lfore: [-0.30, -0.62, 0.72] },
  stone:      { src: 'model', pose: 'fat', p: [-0.030, -0.020, 0.0], y0: 0.030, tilt: [0, 90, 70], arm: [0.185, -0.165, -0.44], thumb: [-0.45, 0.85, 0.05], palm: [-0.75, 0.35, -0.55], fore: RF, skew: 0 },
  bearspray:  { src: 'model', pose: 'fat', p: [-0.016, 0, 0], y0: 0.09, arm: [0.17, -0.155, -0.42], thumb: [-0.02, 0.99, 0.05], palm: RP, fore: RF, skew: 8 },
  bottle:     { src: 'gltf', pose: 'wide', p: [-0.046, -0.012, 0], y0: 0.13, tilt: [0, 200, 0], arm: [0.23, -0.20, -0.48], thumb: [-0.04, 0.99, 0.05], palm: RP, fore: RF, skew: 6 },
  flashlight: { src: 'gltf', pose: 'fat', p: [-0.014, 0, 0], y0: 0, along: '-z', arm: [-0.19, -0.165, -0.38], thumb: [0.05, 0.05, -1], palm: [-0.51, 0.86, 0], fore: [-0.62, -0.62, 0.48], left: true },
  lantern:    { src: 'gltf', pose: 'bail', hang: 0.285, arm: [-0.25, 0.0, -0.54], thumb: [0.92, 0.05, 0.38], palm: [0.1, -1, 0.1], fore: [-0.42, -0.52, 0.74], left: true },
};
const EMPTY = { arm: [0.20, -0.21, -0.38], thumb: [-0.55, 0.70, 0.10], palm: [-0.8, -0.5, 0.2], fore: RF };
const WRIST = [0.037, 0.0558, 0.010], PHAL = ['-phalanx-proximal', '-phalanx-intermediate', '-phalanx-distal', '-tip'], THUMB = ['thumb-metacarpal', 'thumb-phalanx-proximal', 'thumb-phalanx-distal', 'thumb-tip'], ONE = V(1, 1, 1);
// the left hand is the right one in a mirror; from the wrist on, the gauntlet of the glove goes with the forearm
function shape(src, side, fore, wy = WRIST[1], soft = 0) {
  const A = src.attributes, n = A.position.count, P = new Float32Array(n * 3), N = new Float32Array(n * 3), U = new Float32Array(n * 2), g = new THREE.BufferGeometry(); for (let i = 0; i < n; i++) { P[i * 3] = A.position.getX(i) * side; P[i * 3 + 1] = A.position.getY(i); P[i * 3 + 2] = A.position.getZ(i); N[i * 3] = A.normal.getX(i) * side; N[i * 3 + 1] = A.normal.getY(i); N[i * 3 + 2] = A.normal.getZ(i); U[i * 2] = A.uv.getX(i); U[i * 2 + 1] = A.uv.getY(i); } g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.BufferAttribute(U, 2));
  const I = Uint16Array.from(src.index.array); if (side < 0) for (let i = 0; i < I.length; i += 3) { const q = I[i + 1]; I[i + 1] = I[i + 2]; I[i + 2] = q; } g.setIndex(new THREE.BufferAttribute(I, 1)); if (fore === undefined) return g;
  const J = new Uint8Array(n * 4), K = new Float32Array(n * 4); for (let i = 0; i < n; i++) { let sum = 0, m = 1; for (let c = 0; c < 4; c++) { J[i * 4 + c] = A.skinIndex.getComponent(i, c); sum += K[i * 4 + c] = A.skinWeight.getComponent(i, c); if (c > 1 && K[i * 4 + c] < K[i * 4 + m]) m = c; } const w = smooth(wy - 0.016 - soft, wy + 0.018 + soft, P[i * 3 + 1]); if (w > 0) { sum -= K[i * 4 + m]; for (let c = 0; c < 4; c++) K[i * 4 + c] *= (1 - w) / sum; J[i * 4 + m] = fore; K[i * 4 + m] = w; } else for (let c = 0; c < 4; c++) K[i * 4 + c] /= sum; } g.setAttribute('skinIndex', new THREE.BufferAttribute(J, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(K, 4)); return g;
}

// a sleeve goes on up the arm to the shoulder: when he lets an arrow go the camera sees past the elbow
function upper(g, more = 0.42) {
  const P = g.attributes.position.array, N = g.attributes.normal.array, U = g.attributes.uv.array, I = g.index.array, key = (i) => `${Math.round(P[i * 3] * 5e3)},${Math.round(P[i * 3 + 1] * 5e3)},${Math.round(P[i * 3 + 2] * 5e3)}`, E = new Map(); let top = -9; for (let i = 1; i < P.length; i += 3) top = Math.max(top, P[i]);
  for (let t = 0; t < I.length; t += 3) for (let c = 0; c < 3; c++) { const a = I[t + c], b = I[t + (c + 1) % 3], k = [key(a), key(b)].sort().join('|'); E.set(k, E.has(k) ? null : [a, b]); } const open = [...E.values()].filter((e) => e && P[e[0] * 3 + 1] > top - 0.09 && P[e[1] * 3 + 1] > top - 0.09); if (!open.length) return g;
  const p = [...P], n = [...N], u = [...U], ix = [...I], mk = (i, q) => { const o = p.length / 3; p.push(P[i * 3] * (1 + 0.10 * q), top + more * q, P[i * 3 + 2] * (1 + 0.10 * q)); const l = Math.hypot(N[i * 3], N[i * 3 + 2]) || 1; n.push(N[i * 3] / l, 0, N[i * 3 + 2] / l); u.push(U[i * 2], U[i * 2 + 1] + (U[i * 2 + 1] > 0.5 ? -1 : 1) * 0.42 * q); return o; };
  for (const [a, b] of open) { const a1 = mk(a, 0.5), b1 = mk(b, 0.5), a2 = mk(a, 1), b2 = mk(b, 1); ix.push(b, a, a1, b, a1, b1, b1, a1, a2, b1, a2, b2); } const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); o.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); o.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); o.setIndex(ix); return o;
}

class Hand {
  constructor(kit, side, mats, parent) {
    const WR = kit.wr || WRIST; this.curl = kit.curl || [1, 1, 1]; /* bare fingers are shorter than gloved ones and close differently */
    this.side = side; this.root = new THREE.Group(); parent.add(this.root); this.bones = []; const B = this.bind = {}, tab = [...kit.bones, ['forearm', ...WR]]; tab.forEach(([k, x, y, z], i) => { const p = V(x * side, y, z), b = new THREE.Bone(); b.name = k; b.matrixAutoUpdate = false; b.matrix.makeTranslation(p); this.root.add(b); this.bones.push(b); B[k] = { i, p }; });
    const digit = (names, pal) => { const J = names.map((k) => B[k]), d = J[3].p.clone().sub(J[0].p).normalize(); return { J, ax: V(0, 0, 0).crossVectors(d, pal).normalize(), step: J.map((j, k) => (J[k + 1] ? J[k + 1].p.clone().sub(j.p) : null)) }; }; this.fing = FING.map((f) => digit(PHAL.map((k) => f + k), V(-side, 0, 0))); this.thumb = digit(THUMB, V(-side * 0.75, -0.25, 0.6)); this.across = V(0, side, 0);
    this.fore = new THREE.Group(); this.fore.position.set(WR[0] * side, WR[1], WR[2]); this.root.add(this.fore); this.cur = JSON.parse(JSON.stringify(kit.rest)); this.walk(); const inv = this.bones.map((b) => b.matrix.clone().invert()); // the glove was sculpted half closed
    this.mesh = new THREE.SkinnedMesh(shape(kit.glove, side, tab.length - 1, WR[1], kit.soft), mats.hand); this.mesh.bind(new THREE.Skeleton(this.bones, inv), new THREE.Matrix4()); const s = new THREE.Mesh(upper(shape(kit.sleeve, side)), mats.sleeve); this.root.add(this.mesh); this.fore.add(s); for (const m of [this.mesh, s]) { m.frustumCulled = false; m.renderOrder = -20; }
    this.palm = new THREE.Group(); this.palm.position.set(-0.004 * side, -0.030, 0.012); this.root.add(this.palm); this.pose = POSE.rest;
  }
  walk() { // from the palm outwards, joint by joint
    const q = this._q ||= Q(), t = this._t ||= Q(), v = this._v ||= V(0, 0, 0), p = this._p ||= V(0, 0, 0), go = (g, c, first) => { q.identity(); p.copy(g.J[0].p); for (let k = 0; k < 4; k++) { if (k < 3) q.multiply(t.setFromAxisAngle(k ? g.ax : first || g.ax, c[k] * D)); this.bones[g.J[k].i].matrix.compose(p, q, ONE); if (k < 3) p.add(v.copy(g.step[k]).applyQuaternion(q)); } };
    for (let f = 0; f < 4; f++) go(this.fing[f], this.cur.f[f]); go(this.thumb, this.cur.t, this.across); const w = this.bind.forearm; this.bones[w.i].matrix.compose(w.p, this.fore.quaternion, ONE);
  }
  update(dt, rate = 12) { const c = this.cur, t = this.pose; for (let f = 0; f < 4; f++) for (let k = 0; k < 3; k++) c.f[f][k] = damp(c.f[f][k], t.f[f][k] * this.curl[k], rate, dt); for (let k = 0; k < 3; k++) c.t[k] = damp(c.t[k], t.t[k], rate, dt); this.walk(); }
}

const ease = (t) => t * t * (3 - 2 * t), bump = (t, a, b, c) => (t < a ? 0 : t < b ? ease((t - a) / (b - a)) : t < c ? 1 - ease((t - b) / (c - b)) : 0);
const keys = (u, K) => { let i = 0; while (i < K.length - 2 && u > K[i + 1][0]) i++; const a = K[i], b = K[i + 1], q = clamp((u - a[0]) / (b[0] - a[0])), k = b[7] === 1 ? q * q : ease(q); return [1, 2, 3, 4, 5, 6].map((j) => lerp(a[j], b[j], k)); }; // a 1 at the end of a row: it arrives there at full speed
// an axe is swung with the whole back: up over the right shoulder, down through the cut, stuck, worked loose, and lifted again
const CHOP = [[0, 0, 0, 0, 0, 0, 0], [0.09, 0.01, -0.025, 0.01, -8, 0, 0], [0.34, 0.03, 0.20, 0.15, 84, -14, -18], [0.41, 0.03, 0.215, 0.17, 92, -15, -20], [0.50, 0.015, 0.080, -0.20, -26, 34, 15, 1], [0.54, 0.015, 0.070, -0.195, -23, 34, 15], [0.62, 0.015, 0.077, -0.19, -24, 34, 14], [0.68, 0.015, 0.095, -0.11, -10, 22, 8], [0.80, 0.0, 0.015, 0.0, -2, 5, 2], [1, 0, 0, 0, 0, 0, 0]];
// the pole: back over the shoulder with both hands, whipped forward, followed through. seconds since he let go
const CASTB = [-0.045, 0.215, 0.02, 66, 0, -12], CASTF = [[0, ...CASTB], [0.11, -0.05, 0.225, -0.01, 54, 0, -10], [0.27, -0.06, 0.200, -0.16, 0, 0, -4, 1], [0.40, -0.06, 0.110, -0.21, -34, 0, 0], [0.62, -0.055, 0.085, -0.19, -27, 0, 0], [1.35, -0.02, 0.05, -0.04, 0, 0, 0]];
const STROKE = [[0, 0, 0, 0, 0, 0, 0], [0.24, 0.05, 0.10, -0.25, 34, 0, -40], [0.34, 0.06, 0.02, -0.23, 26, 0, -47], [0.70, 0.09, -0.02, 0.01, -20, 0, -52], [0.84, 0.05, 0.05, 0.02, -8, 0, -26], [1, 0, 0, 0, 0, 0, 0]]; // reach, dip, pull, lift
// each act returns [dx, dy, dz, rx, ry, rz] offsets for the right arm at time u (0..1); hit = when it lands
const ACT = {
  swing:  { T: 0.78, hit: 0.44, f: (u) => { const w = bump(u, 0, 0.26, 0.42), s = bump(u, 0.30, 0.46, 1); return [0.05 * w - 0.15 * s, 0.13 * w - 0.06 * s, 0.10 * w - 0.17 * s, 58 * w - 62 * s, -14 * w + 26 * s, -10 * w + 24 * s]; } },
  heavy:  { T: 1.45, hit: 0.5, f: (u) => keys(u, CHOP) },
  jab:    { T: 0.55, hit: 0.36, f: (u) => { const w = bump(u, 0, 0.2, 0.34), s = bump(u, 0.22, 0.38, 1); return [-0.05 * s, 0.03 * s, 0.10 * w - 0.34 * s, 5 * w - 6 * s, 6 * s, 0]; } },
  cast:   { T: 1.35, hit: 0.2, f: (u) => keys(u * 1.35, CASTF) },
  use:    { T: 0.6, hit: 0.45, f: (u) => { const s = bump(u, 0, 0.45, 1); return [-0.09 * s, 0.05 * s, -0.13 * s, -16 * s, 10 * s, 0]; } },
  drink:  { T: 1.9, hit: 0.5, f: (u) => { const s = bump(u, 0, 0.3, 0.72) + (u > 0.3 && u < 0.6 ? 0 : 0); const h = u < 0.3 ? ease(u / 0.3) : u < 0.72 ? 1 : 1 - ease((u - 0.72) / 0.28); return [-0.10 * h, 0.16 * h, 0.13 * h, 62 * h + 4 * Math.sin(u * 40) * h, 0, 12 * h]; } },
  throw:  { T: 0.6, hit: 0.42, f: (u) => { const w = bump(u, 0, 0.28, 0.44), s = bump(u, 0.3, 0.46, 1); return [0.04 * w - 0.1 * s, 0.12 * w + 0.02 * s, 0.14 * w - 0.22 * s, 40 * w - 50 * s, 0, 0]; } },
  skip:   { T: 0.95, hit: 0.5, f: (u) => { const w = bump(u, 0, 0.32, 0.5), s = bump(u, 0.36, 0.56, 1); return [0.17 * w - 0.30 * s, -0.10 * w - 0.06 * s, 0.16 * w - 0.24 * s, 6 * w - 10 * s, -34 * w + 52 * s, -46 * w - 30 * s]; } },
  reach:  { T: 0.62, hit: 0.42, f: (u) => { const s = bump(u, 0, 0.44, 1); return [-0.12 * s, 0.02 * s, -0.20 * s, -34 * s, 14 * s, -20 * s]; } },
  paddle: { T: 0.95, hit: 0.3, f: (u) => keys(u, STROKE) },
  saw:    { T: 1.25, hit: 0.5, f: (u) => { const k = bump(u, 0, 0.16, 1.7) * (1 - ease(clamp((u - 0.84) / 0.16))), s = Math.sin(u * TAU * 2.5); return [-0.075 * k, (0.012 + 0.010 * s) * k, (-0.085 + 0.075 * s) * k, -24 * k, 10 * k, (-46 - 3 * s) * k]; } },
  loose:  { T: 1.15, hit: 0.1, f: () => [0, 0, 0, 0, 0, 0] },
  strike: { T: 0.5, hit: 0.5, f: (u) => { const s = bump(u, 0, 0.5, 1); return [-0.13 * s, 0.03 * s, -0.06 * s, -20 * s, 34 * s, -18 * s]; } },
};
// the sleeves are cut from the cloth he wears in each country, and it is not deerskin everywhere
const CLOTH = { michigan: ['mi', 0.6, [1, 1, 1]], alaska: ['ak', 0.18, [0.62, 0.52, 0.44]] }, cloth = () => CLOTH[Here.id] || CLOTH.michigan, bare = () => Here.id === 'australia';
export const sleeves = (A) => (bare() ? A.model('hand_au', 'models/hand_au.json') : A.texture('sleeve_' + cloth()[0], `tex/sleeve_${cloth()[0]}.webp`, { srgb: true }));
export class Hands {
  constructor({ P, scene }) { this.P = P; this.scene = scene; this.g = new THREE.Group(); scene.add(this.g); this.tools = {}; this.r = null; this.l = null; this.act = null; this.raise = { r: 0, l: 0 }; this.want = { r: null, l: null }; this.sway = V(0, 0, 0); this.t = 0; this.aim = 0; this.idleR = 0; this.lampOn = false; this.torchLit = false; this.hideAll = false; this.hold = 0; }
  // a pair of arms: gloves and wool sleeves, or bare skin and the short sleeves of a blue work shirt
  pair(name) {
    const kit = {}, mats = {}; this.A.gltf[name].scene.traverse((o) => { if (!o.isMesh) return; kit[o.name] = o.geometry; const e = o.userData, m = o.material, hand = o.name === 'glove'; if (e.bones) { kit.bones = e.bones; kit.rest = e.rest; for (const k of ['wr', 'curl', 'soft']) kit[k] = e[k]; } for (const t of [m.map, m.normalMap]) if (t) t.anisotropy = 8;
      mats[hand ? 'hand' : 'sleeve'] = propMat({ name: o.name, viewmodel: true, skinned: hand, map: m.map, normalMap: m.normalMap, ...(name === 'hand' ? { rough: hand ? 0.70 : 0.95, fuzz: hand ? 0.18 : 0.7 } : hand ? { nro: 1, rough: 1, rmin: 0.44, fuzz: 0.05, skin: 1, snow: 0, color: [0.70, 0.70, 0.71] } : { nro: 1, rough: 1, rmin: 0.72, fuzz: 0.2 }) }); });
    return { kit, mats, R: new Hand(kit, 1, mats, this.g), L: new Hand(kit, -1, mats, this.g) };
  }
  // new country, new shirt
  dress() {
    const kind = bare() && this.A.gltf.hand_au ? 'hand_au' : 'hand', K = (this.pairs ||= {}); if (this.kind !== kind) { const S = (K[kind] ||= this.pair(kind)); for (const k in K) K[k].R.root.visible = K[k].L.root.visible = false; for (const s of ['r', 'l']) { const T = this.tools[this[s]]; T?.parent?.remove(T); this[s] = this.want[s] = null; } this.kind = kind; this.mats = S.mats; this.R = S.R; this.L = S.L; } if (kind === 'hand_au') return;
    const c = cloth(), t = this.A.tex['sleeve_' + c[0]], m = this.mats; if (!m || this.worn === c[0]) return; if (t) { t.anisotropy = 8; m.sleeve.uniforms.tMap.value = t; if (m.sleeve.userData.o) m.sleeve.userData.o.map = t; m.sleeve.uniforms.uR.value.x = c[1]; this.worn = c[0]; } m.hand.uniforms.uColor.value.set(...c[2]); }
  async load(A, models) {
    this.models = models; const need = ['hand', 'hatchet', 'axe', 'knife', 'flashlight', 'lantern', 'bottle'].filter((n) => !A.gltf[n]); await Promise.all(need.map((n) => A.model(n, `models/${n}.json`))); 
    this.A = A; this.dress(); for (const id in HOLD) { const h = HOLD[id]; const G = this.tool(id, h); if (G) this.tools[id] = G; } this.shaft = this.lend('arrow'); if (this.shaft) { this.shaft.visible = false; this.g.add(this.shaft); }
  }
  lend(id) { const src = this.models.make(id); src?.traverse((m) => { if (m.isMesh) { const o = m.material.userData.o || {}; m.material = propMat({ ...o, viewmodel: true, indoor: false, bend: id === 'rod' ? [0.2, 1.86, 0, 0] : undefined }); if (id === 'rod') (this.rodM ||= []).push(m.material); m.renderOrder = -20; m.frustumCulled = false; } }); return src; }
  tool(id, h) {
    const out = new THREE.Group(), inner = new THREE.Group(); let src; if (h.src === 'gltf') { src = new THREE.Group(); const gl = this.A.gltf[id]; gl.scene.updateMatrixWorld(true); gl.scene.traverse((m) => { if (!m.isMesh || /_LOD/.test(m.name)) return; const glass = m.material.transparent, mat = propMat({ ...fromGltf(m.material), viewmodel: true, name: 'held-' + id, ...(glass ? { color: [0.5, 0.5, 0.45], rough: 0.05 } : {}) }); if (glass) { mat.transparent = true; mat.depthWrite = false; mat.blending = THREE.AdditiveBlending; } const q = new THREE.Mesh(bakeGeo(m), mat); q.name = m.name; q.renderOrder = glass ? -18 : -20; q.frustumCulled = false; src.add(q); }); }
    else { if (!this.models) return null; src = this.lend(id); if (!src) return null; }
    inner.add(src); if (h.along === 'x') src.rotation.z = -Math.PI / 2; if (h.along === '-z') src.rotation.x = -Math.PI / 2; if (h.tilt) inner.rotation.set(...h.tilt.map((a) => a * D)); src.position.y -= h.y0 || 0; if (h.hang) src.position.y = -h.hang; if (h.along === 'x') { src.position.set(0, -(h.y0 || 0), 0); } const fix = new THREE.Group(); fix.rotation.x = -Math.PI / 2; fix.add(inner); fix.position.set(...(h.p || [0, 0, 0]).map((v, i) => (i === 0 && h.left ? -v : v))); const sk = new THREE.Group(); sk.rotation.x = -(h.skew || 0) * D; sk.add(fix); out.add(sk); out.userData = { src, h, fix, anchors: src.userData?.anchors || {}, parts: src.userData?.parts || {} }; if (id === 'flashlight') { const m = new THREE.Mesh(new THREE.CircleGeometry(0.019, 20), propMat({ viewmodel: true, color: [0.4, 0.4, 0.4], emissive: [0, 0, 0], rough: 0.1 })); m.position.set(0, 0, 0.1115); m.frustumCulled = false; m.renderOrder = -19; src.add(m); out.userData.lens = m; } return out;
  }
  set(r, l, now) { this.want.r = r; this.want.l = l; if (now) { this.swap('r'); this.swap('l'); this.raise.r = this.raise.l = 1; } }
  swap(s) { const H = s === 'r' ? this.R : this.L, id = this.want[s]; const old = this[s]; if (old && this.tools[old]) this.tools[old].parent?.remove(this.tools[old]); this[s] = id; const T = this.tools[id]; if (T?.userData.h.other) { this.L.palm.add(T); this.L.pose = POSE[id] || POSE.grip; H.pose = POSE.hook; } else if (T) { H.palm.add(T); H.pose = POSE[id] || POSE[T.userData.h.pose]; } else H.pose = POSE.rest; }
  drawBow(k, arrow) { this.nocks = arrow; const m = this.tools.bow?.userData.src.userData; if (!m || Math.abs(k - (this.pull || 0)) < 1e-4) return; this.pull = k; m.draw?.(k * 0.88); /* his own eyes sit right behind the string: a full draw would leave the picture */ }
  play(name, onHit, speed = 1) { if (this.act) return false; const a = ACT[name]; if (!a) return false; this.act = { a, t: 0, onHit, sp: speed, hit: false, name }; return true; }
  get busy() { return !!this.act; }
  tip(name, out) { const T = this.tools[this.r]; if (!T) return null; const a = T.userData.anchors[name]; if (!a) return null; out.copy(a); if (this.r === 'rod') { const b = this.flex || 0; out.z -= b; out.y -= Math.abs(b) * 0.32; } return out.applyMatrix4(T.userData.src.matrixWorld); }
  second(T, dt, two = T.userData.h.two, k = 1) { // the other hand goes wherever the shaft is
    const H = this.L, h = T.userData.h, D1 = h.flip ? -1 : 1; H.root.visible = true; H.pose = POSE[this.r + '2'] || POSE.grip; this.g.updateMatrixWorld(true); const M = (this._gi ||= new THREE.Matrix4()).copy(this.g.matrixWorld).invert().multiply(T.userData.src.matrixWorld); const p = V(0, (h.y0 || 0) + two, 0).applyMatrix4(M), z = V(0, 1, 0).transformDirection(M).multiplyScalar(-D1), n = V(...(h.lpalm || [1, -0.10, 0.32])); n.addScaledVector(z, -n.dot(z)).normalize(); const bm = this._bm ||= new THREE.Matrix4(); bm.makeBasis(n, V(0, 0, 0).crossVectors(z, n), z); H.root.quaternion.setFromRotationMatrix(bm).multiply(Q().setFromAxisAngle(V(1, 0, 0), (h.lskew ?? h.skew ?? 0) * D)); H.root.position.copy(p).sub(H.palm.position.clone().applyQuaternion(H.root.quaternion)); if (k < 1) { H.root.position.x -= 0.10 * (1 - k); H.root.position.y -= 0.32 * (1 - k); H.pose = k > 0.8 ? H.pose : POSE.open; } const el = V(-0.36, -0.38, 0.02).sub(H.root.position); H.fore.quaternion.setFromUnitVectors(V(0, 1, 0), el.normalize().applyQuaternion(H.root.quaternion.clone().invert())); H.update(dt); // the sleeve always runs back to the elbow, out of sight
  }
  // bow in the left hand, two fingers and a thumb of the right one on the string: low and canted at rest, upright on the line of sight when drawn
  archer(dt, bx, by, run) {
    const T = this.tools.bow, u = T.userData, L = this.L, R = this.R, k = this.pull || 0, act = this.act?.name === 'loose' ? clamp(this.act.t) : -1, dn = 1 - ease(this.raise.r), m1 = this._m1 ||= new THREE.Matrix4(), m2 = this._m2 ||= new THREE.Matrix4(), e = this._e ||= new THREE.Euler(0, 0, 0, 'YXZ'), q = this._bq ||= Q(), p = this._bp ||= V(0, 0, 0);
    this.lift = damp(this.lift || 0, k > 0.02 || (act >= 0 && act < 0.25) ? 1 : 0, 9, dt); const a = this.lift, br = Math.sin(this.t * 1.35) * 0.002; L.root.visible = R.root.visible = true; p.set(lerp(-0.075, -0.030, a) + bx - this.sway.x * 0.5, lerp(-0.265, -0.105, a) + by + br - dn * 0.45 - run * 0.10 + this.sway.y * 0.5, lerp(-0.62, -0.78, a)); e.set(lerp(-0.10, 0.015, a) + this.sway.y - dn * 0.4, lerp(0.34, 0.02, a) + this.sway.x, lerp(-0.98, -0.20, a) - run * 0.25); q.setFromEuler(e);
    if (!u.rel) { L.root.updateWorldMatrix(true, true); u.rel = L.root.matrixWorld.clone().invert().multiply(u.src.matrixWorld).invert(); } m1.compose(p, q, ONE).multiply(u.rel).decompose(L.root.position, L.root.quaternion, m2._s ||= V(1, 1, 1)); const bend = (H, x, y, z) => H.fore.quaternion.setFromUnitVectors(V(0, 1, 0), V(x, y, z).normalize().applyQuaternion(H.root.quaternion.clone().invert())); bend(L, lerp(-0.30, -0.34, a), lerp(-0.55, -0.30, a), 0.80); L.update(dt);
    const nock = V(0, 0, 0).copy(u.anchors.nock).applyQuaternion(q).add(p), rest = V(0, 0, 0).copy(u.anchors.rest).applyQuaternion(q).add(p); if (act < 0 || act > 0.5) this.last = null; else this.last ||= nock.clone().add(V(0.012, 0, 0.05 + 0.40 * (this.pulled || 0))); if (act < 0) this.pulled = k;
    this.gone = act < 0 ? damp(this.gone ?? 1, this.nocks ? 0 : 1, 8, dt) : act < 0.22 ? 0 : act < 0.5 ? ease((act - 0.22) / 0.28) : this.nocks ? 1 - ease(clamp((act - 0.56) / 0.44)) : 1; const on = this.last || nock, rq = this._rq ||= Q(); rq.setFromEuler(e.set(0.10, -0.16, 0.10)).premultiply(q); R.root.quaternion.copy(rq).multiply(this._hq ||= Q().setFromRotationMatrix(m2.makeBasis(V(1, 0, 0), V(0, 0, 1), V(0, -1, 0)))); R.root.position.copy(on).sub(V(0.002, -0.066, -0.001).applyQuaternion(R.root.quaternion)); R.root.position.x += 0.10 * this.gone; R.root.position.y -= 0.46 * this.gone; R.root.position.z += 0.06 * this.gone; bend(R, lerp(0.50, 0.62, a), lerp(-0.62, -0.30, a), 0.70); R.pose = act >= 0 && act < 0.45 ? POSE.rest : POSE.hook; R.update(dt, act >= 0 ? 26 : 12);
    const S = this.shaft; if (S) { S.visible = !!this.nocks && (act < 0 || act > 0.56) && this.gone < 0.98; if (S.visible) { const at = nock.clone(); at.x += 0.10 * this.gone; at.y -= 0.46 * this.gone; at.z += 0.06 * this.gone; S.position.copy(at); S.quaternion.setFromUnitVectors(V(0, 1, 0), rest.sub(nock).normalize()); } }
  }
  // the viewmodel has a narrower lens; map a point on it to where it appears in the world camera
  toWorld(p, cam) { const v = p.clone().applyMatrix4(cam.matrixWorldInverse), k = (this.vf || 1); v.x *= k; v.y *= k; return v.applyMatrix4(cam.matrixWorld); }
  update(dt, cam, s) {
    this.t += dt; const vfov = 52, tan = Math.tan(vfov * D / 2), a = cam.aspect; const n = 0.02, f = 12; vmProj.value.set(1 / (tan * a), 0, 0, 0, 0, 1 / tan, 0, 0, 0, 0, -(f + n) / (f - n), -2 * f * n / (f - n), 0, 0, -1, 0); this.vf = Math.tan(cam.fov * D / 2) / tan; this.g.position.copy(cam.position); this.g.quaternion.copy(cam.quaternion); this.g.visible = !this.hideAll && !this.away;
    const lk = s.look || [0, 0]; this.sway.x = damp(this.sway.x, clamp(lk[0] * 1.2, -0.05, 0.05), 9, dt); this.sway.y = damp(this.sway.y, clamp(lk[1] * 1.2, -0.05, 0.05), 9, dt); const m = clamp((s.speed || 0) / 2.75, 0, 1.7), ph = (s.bob || 0); const bx = Math.sin(ph) * 0.009 * m, by = -Math.abs(Math.sin(ph)) * 0.011 * m; const pf = s.puff || 0; this.bt = (this.bt || 0) + dt * (1.35 + 3.0 * pf); const br = Math.sin(this.bt) * (0.0022 + 0.0105 * pf), run = clamp((m - 1.15) / 0.4);
    for (const k of ['r', 'l']) { const same = this.want[k] === this[k]; this.raise[k] = clamp(this.raise[k] + dt * (same ? 4.2 : -5.5)); if (!same && this.raise[k] <= 0) this.swap(k); }
    let o = [0, 0, 0, 0, 0, 0]; if (this.act) { const A = this.act; A.t += dt * A.sp / A.a.T; if (!A.hit && A.t >= A.a.hit) { A.hit = true; A.onHit?.(); } o = A.a.f(Math.min(1, A.t)); if (A.t >= 1) this.act = null; }
    const F = this.r === 'rod' ? this.fish : null, fs = F ? F.s : 'idle', chg = fs === 'charge'; this.bk = damp(this.bk || 0, chg ? 1 : 0, chg ? 5.5 : 60, dt); if (chg) o = CASTB.map((v) => v * this.bk * (0.86 + 0.14 * (F.power || 0))); this.pairK = clamp((this.pairK || 0) + dt * (F && fs !== 'idle' && fs !== 'land' && !this.l ? 5 : -3.2));
    const arm = (H, k, side, off) => { const id = this[k], T = this.tools[id], h = T?.userData.h; const vis = !!h || (k === 'r' && this.act) || false; H.root.visible = !!vis; if (!vis) return; const hh = h || EMPTY, mir = h ? 1 : side, p = hh.arm, dn = 1 - ease(this.raise[k]); H.root.position.set(p[0] * mir + bx + off[0] - this.sway.x * 0.5, p[1] + by + br + off[1] - dn * 0.30 - run * 0.035 + this.sway.y * 0.5 - (s.crouch || 0) * 0.01, p[2] + off[2] + run * 0.03); const Zv = V(-hh.thumb[0] * mir, -hh.thumb[1], -hh.thumb[2]).normalize(), Xv = V(-hh.palm[0] * mir * side, -hh.palm[1] * side, -hh.palm[2] * side); Xv.addScaledVector(Zv, -Xv.dot(Zv)).normalize(); const Yv = V(0, 0, 0).crossVectors(Zv, Xv), bm = this._bm ||= new THREE.Matrix4(); bm.makeBasis(Xv, Yv, Zv); const e = this._e ||= new THREE.Euler(0, 0, 0, 'YXZ'); e.set((off[3] - dn * 30) * D + this.sway.y * 1.2, (off[4] + run * 14 * side) * D + this.sway.x * 1.2, off[5] * D); H.root.quaternion.setFromRotationMatrix(bm); const fd = V(hh.fore[0] * mir, hh.fore[1], hh.fore[2]).normalize().applyQuaternion(this._qi ||= Q()); fd.applyQuaternion(H.root.quaternion.clone().invert()); H.fore.quaternion.setFromUnitVectors(V(0, 1, 0), fd); H.root.quaternion.premultiply(Q().setFromEuler(e)); H.update(dt); if (id === 'lantern' && T) { T.userData.h && T.userData.fix.rotation.set(0, 0, 0); const w = this._w ||= Q(); H.root.updateMatrixWorld(true); H.palm.getWorldQuaternion(w); T.quaternion.copy(w.invert()).multiply(this._yq ||= Q()); this.pend = damp(this.pend || 0, clamp(-(s.speed || 0) * 0.05 * Math.sin(ph) - lk[0] * 3, -0.4, 0.4), 5, dt); this._yq.setFromEuler(new THREE.Euler(0.03 + this.pend * 0.4, s.yaw || 0, this.pend)); } };
    this.flex = damp(this.flex || 0, clamp(this.bend || 0, -0.5, 1) * 0.78, 14, dt); for (const q of this.rodM || []) q.uniforms.uBend.value.z = this.flex; if (this.r === 'paddle' && !(this.act?.name === 'paddle' && this.act.t > 0.02)) this.g.scale.x = this.side || 1; else if (this.r !== 'paddle') this.g.scale.x = 1;
    const bow = this.r === 'bow' && this.tools.bow; if (this.shaft && !bow) this.shaft.visible = false; if (this.l && this.tools[this.l]) this.tools[this.l].visible = !bow; if (!bow) arm(this.R, 'r', 1, o); const T2 = this.tools[this.r]; if (bow) this.archer(dt, bx, by, run); else if (T2?.userData.h.two && !this.l) this.second(T2, dt); else if (T2?.userData.h.pair && !this.l && this.pairK > 0.01) this.second(T2, dt, T2.userData.h.pair, ease(this.pairK)); else { if (!this.l) this.L.pose = POSE.rest; arm(this.L, 'l', -1, [0, 0, 0, 0, 0, 0]); } const fl = this.tools.flashlight?.userData.lens; if (fl) fl.material.uniforms.uEmis.value.setScalar(this.lampOn ? 26 / Math.max(0.05, this.P.exposure) : 0);
  }
}
