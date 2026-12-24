// Builds the whole place once: loads files, grows the land, wires every pass.
import * as THREE from '../../vendor/three.module.js';
import { Land, POI, TRUNK_R } from './land.js';
import { W as WORLD } from './worlds/index.js';
import { Terrain, landTextures } from './terrain.js';
import { Sky } from './sky.js';
import { Water, lakeMaskTexture } from './water.js';
import { Forest } from './forest.js';
import { Cover } from './cover.js';
import { Scatter } from './scatter.js';
import { LandSun } from './landsun.js';
import { noiseTexture } from './noise-tex.js';
import { Assets } from '../render/assets.js';
import { U, setG } from '../render/globals.js';
import { Linker } from '../render/link.js';
import { Precip, Puffs } from '../render/particles.js';
import { Colliders, Bodies } from '../game/physics.js';
import { Weather } from '../game/weather.js';
import { damp, nextFrame, smooth } from '../util.js';

export const FILES = {
  tex: [['ground_c', 'tex/ground_c.webp', { srgb: true, mips: false }], ['ground_n', 'tex/ground_n.jpg', { mips: false }], ['ground_h', 'tex/ground_h.jpg', { mips: false }], ['bark_c', 'tex/bark_c.webp', { srgb: true, mips: false }], ['bark_n', 'tex/bark_n.jpg', { mips: false }], ],
  cards: (n) => [['cards_c', `tex/${n}_c.webp`, { srgb: true, wrap: THREE.ClampToEdgeWrapping }], ['cards_n', `tex/${n}_n.jpg`, { wrap: THREE.ClampToEdgeWrapping }]],
  gltf: ['ferns', 'weeds', 'rocks_a', 'rocks_b', 'log_a', 'log_b', 'stump_a', 'stump_b', 'branches'],
};
export class World {
  constructor(P, assets) { this.room = 0; this.P = P; this.assets = assets || new Assets(); this.poi = POI; this.id = WORLD.id; }
  async load(report) { // report(fraction, label)
    const A = this.assets, tick = async (f, l) => { report(f, l); await nextFrame(); };
    const P = this.P, scenes = [P.scene, P.shadowScene, P.reflScene, P.farShadowScene], before = new Set(scenes.flatMap((s) => s.children)), sheet = WORLD.look.cards, cards = A.sheet === sheet ? [] : FILES.cards(sheet); if (cards.length) { A.sheet = sheet; A.tex.cards_c?.dispose(); A.tex.cards_n?.dispose(); }
    const jobs = [...FILES.tex.filter((t) => !A.tex[t[0]]), ...cards].map((t) => A.texture(...t)); jobs.push(...FILES.gltf.filter((n) => !A.gltf[n]).map((n) => A.model(n, `models/${n}.json`)), ...(this.extra || []).map((f) => f(A))); let failed = null; const all = Promise.all(jobs).catch((e) => { failed = e; });
    const land = this.land = new Land(); let last = performance.now(); for (const [l, f] of land.generate()) { if (performance.now() - last > 60) { await tick(f * 0.4, l); last = performance.now(); } }
    report(0.42, 'Carrying in gear'); await all; if (failed) throw failed; await tick(0.55, 'Laying the ground'); U.tNoise.value = Assets.noise ||= noiseTexture(); const T = this.T = landTextures(land); U.tMapN.value = T.N; this.terrain = new Terrain(P.r, A, land, T); this.sky = new Sky(P.r); this.shade = WORLD.look.shade ? new LandSun(land) : null; this.water = new Water(land, T); P.water = this.water; this.mask = P.pVol.u.tLake.value = lakeMaskTexture(land); P.resize(P.w, P.h, true);
    const { terrain, sky, water } = this; P.scene.add(terrain.main.mesh, terrain.far, water.mesh, water.flows, sky.dome); const rf = new THREE.Mesh(terrain.far.geometry, terrain.far.material), rd = new THREE.Mesh(sky.dome.geometry, sky.dome.material); rf.frustumCulled = rd.frustumCulled = false; rd.renderOrder = 50; P.reflScene.add(terrain.refl.mesh, rf, rd);
    await tick(0.66, 'Growing the trees'); this.forest = new Forest(P, A, land); P.forest = this.forest; await tick(0.8, 'Scattering stone and windfall'); this.col = new Colliders(land); for (const t of land.trees) t.col = this.col.cyl(t.x, t.z, Math.max(0.07, TRUNK_R[t.t] * t.ht * 0.9), t.y - 1, t.y + t.ht * 0.9, t, { tree: true });
    this.scatter = new Scatter(P, A, land, this.col); this.cover = new Cover(P, A, land, T); this.air = new Precip(P, T); this.puffs = new Puffs(P, T); this.link = new Linker(P); this.bodies = new Bodies(land, this.col, water); WORLD.life.props?.(this); await tick(0.88, 'Reading the sky');
    P.onShadow = (x, z, R, c) => { this.forest.updateShadow(x, z, R, c); }; this.fr = new THREE.Frustum(); this.pm = new THREE.Matrix4(); this.lights = []; for (const k of ['ground_c', 'ground_n', 'ground_h', 'bark_c', 'bark_n']) A.tex[k].dispose(); // the packed copies are what gets drawn
    this.own = scenes.flatMap((s) => s.children).filter((o) => !before.has(o)); return this;
  }
  dispose() { // give back everything this place put on the graphics card, before another one is built
    const { P, forest, terrain, T } = this, seen = new Set(), drop = (o) => { o.removeFromParent(); o.traverse((m) => { if (!m.geometry) return; for (const q of [m.geometry, ...[m.material].flat()]) if (q && !seen.has(q)) { seen.add(q); q.dispose(); } }); };
    this.cover.dispose(); this.shade?.dispose(); for (const o of this.own) drop(o); forest.dispose(); for (const t of [forest.tIC, forest.tIN, forest.BC, forest.BN, terrain.GC, terrain.GN, T.H, T.N, T.A, T.B, T.C, this.sky.rt, this.water.u.tWave.value, this.mask]) (t.packed || t).dispose(); this.own = []; P.forest = P.water = null; P.onShadow = null;
  }
  setWeather(seed, saved, climate) { this.weather = new Weather(seed, saved, climate); this.water.setIce(0, 0); this.col.ice = 0; }
  light(x, y, z, r, cr, cg, cb) { this.lights.push({ x, y, z, r, c: [cr, cg, cb] }); } // call every frame for each lamp or fire
  look(cam) { // redo only what depends on where the camera points, for a paused picture
    cam.updateMatrixWorld(); this.pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); this.fr.setFromProjectionMatrix(this.pm); this.forest.update(cam, this.fr, true); this.cover.update(cam); this.scatter.update(cam);
  }
  update(dt, t, hps, cam, onThunder) { // t = hours since midnight of day 1
    const { sky, forest, cover, terrain, water, scatter, weather, air, puffs, P } = this; const day = Math.floor(t / 24) + 1, hour = t - (day - 1) * 24; this.room = damp(this.room, this.roomTo || 0, 2.5, dt); sky.place(hour, day); sky.exposure = P.exposure; const w = weather.update(dt, t, hps, sky, onThunder); sky.update(dt, w); this.shade?.update(sky.light); weather.apply(w); this.w = w; if (w.ice !== undefined) { water.setIce(w.ice, smooth(0.5, 6, w.deep)); this.col.ice = w.ice; } P.grade.sat = 1.3 - 0.2 * smooth(0.24, 0.04, Math.abs(sky.sun.y)); P.evBias = (1.2 * w.snowLie * (1 - this.room) + 0.25 * w.cover + 0.75 * this.room + 0.22) * (1 - sky.night);
    cam.updateMatrixWorld(); this.pm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); this.fr.setFromProjectionMatrix(this.pm); forest.update(cam, this.fr); cover.update(cam); scatter.update(cam); terrain.update(terrain.main, cam.position.x, cam.position.z, this.fr); terrain.update(terrain.refl, cam.position.x, cam.position.z, null, 0.5); water.update(dt); air.update(dt, w); puffs.wind.x = w.windX * w.wind * 3; puffs.wind.z = w.windZ * w.wind * 3; puffs.update(dt, cam); this.bodies.update(dt);
    const c = cam.position, L = this.lights.sort((a, b) => ((a.x - c.x) ** 2 + (a.y - c.y) ** 2 + (a.z - c.z) ** 2) / (a.r * a.r) - ((b.x - c.x) ** 2 + (b.y - c.y) ** 2 + (b.z - c.z) ** 2) / (b.r * b.r)).slice(0, 4); L.forEach((l, i) => { setG4('uLP', i, l.x, l.y, l.z, l.r); setG4('uLC', i, ...l.c, 0); }); setG('uLocalN', L.length); this.lights.length = 0;
    P.scene.updateMatrixWorld(); this.link.sync();
  }
}
import { setGv } from '../render/globals.js';
const setG4 = (n, i, x, y, z, w) => setGv(n, { x, y, z }, i, w);
