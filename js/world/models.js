// Hand-built models: vehicles, buildings, camp structures and every item the player can carry.
import * as THREE from '../../vendor/three.module.js';
import { Kit, Build } from './models-kit.js';
import { defineBoat, canoe, paddle } from './models-boat.js';
import { definePlane, plane } from './models-plane.js';
import { cabin } from './models-cabin.js';
import { lodge, dam, fire_ring, leanto, bough_bed, tarp_shelter, reflector, rack, snare, rain_catcher, signal_fire, woodpile, fire_lay } from './models-camp.js';
import * as items from './models-items.js';
import { defineSeason } from './models-season-tex.js';
import * as season from './models-season.js';
import * as gear from './models-season-items.js';
import * as food from './models-season-food.js';
import { defineHeli, helicopter } from './models-heli.js';
const REG = { canoe, paddle, plane, cabin, lodge, dam, fire_ring, leanto, bough_bed, tarp_shelter, reflector, rack, snare, rain_catcher, signal_fire, woodpile, fire_lay };
for (const k in items) REG[k === 'stoneItem' ? 'stone' : k] = items[k];
for (const q of [season, gear, food, { helicopter }]) for (const k in q) REG[k] = q[k]; // camp, gear, food and the machine of the long seasons
const DEFS = [defineBoat, definePlane, defineSeason, defineHeli];
export const MODEL_TEX = [['planks_c', 'tex/planks_c.jpg', { srgb: true }], ['planks_n', 'tex/planks_n.jpg', {}], ['wool_c', 'tex/wool_c.jpg', { srgb: true }], ['wool_n', 'tex/wool_n.jpg', {}]]; // plus bark_c/n, ground_c/n and cards_c/n, which the world already loads
export const MODEL_NAMES = Object.keys(REG);
export class Models {
  constructor(assets) { this.K = new Kit(assets); this.spec = {}; for (const d of DEFS) d(this.K); }
  has(name) { return !!REG[name]; }
  forget() { for (const k in this.K.M) if (k.startsWith('cards')) { this.K.M[k].dispose(); delete this.K.M[k]; } } // the leaves of the last world
  build(name) { if (this.spec[name]) return this.spec[name]; const f = REG[name]; if (!f) throw new Error('No model named ' + name); let seed = 5; for (const c of name) seed = (seed * 31 + c.charCodeAt(0)) >>> 0; return (this.spec[name] = f(new Build(this.K, seed), this.K)); }
  make(name) {
    const s = this.build(name), g = new THREE.Group(), parts = {}, stages = []; g.name = name;
    for (const m of s.meshes) { let host = g; if (m.part !== 'main') { host = parts[m.part]; if (!host) { host = parts[m.part] = new THREE.Group(); host.name = m.part; host.position.copy(s.piv[m.part]); g.add(host); } } const mat = this.K.mat(m.mat), q = new THREE.Mesh(m.g, mat); q.name = name + '_' + m.mat; if (mat.userData.glass) q.renderOrder = 60; if (mat.userData.mask) q.renderOrder = 40; q.userData.noShadow = !!mat.userData.noShadow; host.add(q); if (m.stage >= 0) (stages[m.stage] ||= []).push(q); }
    g.userData.anchors = Object.fromEntries(Object.entries(s.anchors).map(([k, v]) => [k, v.clone()])); g.userData.parts = parts; g.userData.colliders = s.colliders.map((c) => ({ ...c })); if (stages.length) g.userData.stages = stages.map((a) => a || []); s.setup?.(g); return g;
  }
  tris(name) { return this.build(name).meshes.reduce((n, m) => n + m.tris, 0); }
}
