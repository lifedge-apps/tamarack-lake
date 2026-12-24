// The shade the land throws: for every metre of ground, the height up to which a hill or a cliff keeps the sun away.
// Swept across the height map from the side the light comes from, a few columns a frame, and read by everything that is lit.
import * as THREE from '../../vendor/three.module.js';
import { U, setG } from '../render/globals.js';
import { N, HALF } from './land.js';

const LOW = -60, PER = 40, HALFS = new Uint16Array(12000); for (let i = 0; i < HALFS.length; i++) HALFS[i] = THREE.DataUtils.toHalfFloat(LOW + i / PER); // -60 to 240 m in steps of 2.5 cm
const PARTS = 10;

export class LandSun {
  constructor(land) {
    this.h = land.h; this.px = new Uint16Array(N * N).fill(HALFS[0]); this.tex = new THREE.DataTexture(this.px, N, N, THREE.RedFormat, THREE.HalfFloatType); this.tex.magFilter = this.tex.minFilter = THREE.LinearFilter; this.tex.needsUpdate = true;
    this.run = new Float32Array(N + 2); this.dir = new THREE.Vector3(); this.done = new THREE.Vector3(); this.k = N; U.tLand.value = this.tex; setG('uLand', 1);
  }
  update(d) { // d = where the light comes from
    if (this.k >= N) { const c = this.done.dot(d); if (c > 0.99998) return; this.dir.copy(d); this.k = 0; this.run.fill(-1e3); if (c < 0.9) return this.sweep(N); }
    this.sweep(Math.ceil(N / PARTS));
  }
  sweep(count) { // one line after another, away from the light; each line needs only the one before it
    const { x: dx, y: dy, z: dz } = this.dir, ax = Math.abs(dx) >= Math.abs(dz), a = ax ? dx : dz, b = ax ? dz : dx, q = b / Math.max(1e-6, Math.abs(a)), drop = dy / Math.max(1e-6, Math.hypot(a, b)) * Math.hypot(1, q), m = Math.abs(q), { h, px, run } = this, step = ax ? N : 1, end = Math.min(N, this.k + count);
    for (; this.k < end; this.k++) { const line = a > 0 ? N - 1 - this.k : this.k, base = ax ? line : line * N;
      if (q >= 0) for (let j = 0, o = base; j < N; j++, o += step) { const s = run[j] + (run[j + 1] - run[j]) * m - drop, g = h[o], i = (s - LOW) * PER; px[o] = HALFS[i > 0 ? (i < 11999 ? i | 0 : 11999) : 0]; run[j] = s > g ? s : g; }
      else for (let j = N - 1, o = base + (N - 1) * step; j >= 0; j--, o -= step) { const s = run[j] + ((j ? run[j - 1] : run[0]) - run[j]) * m - drop, g = h[o], i = (s - LOW) * PER; px[o] = HALFS[i > 0 ? (i < 11999 ? i | 0 : 11999) : 0]; run[j] = s > g ? s : g; }
    }
    if (this.k >= N) { this.done.copy(this.dir); this.tex.needsUpdate = true; }
  }
  at(x, y, z) { const i = Math.round(x + HALF), j = Math.round(z + HALF); if (i < 0 || j < 0 || i >= N || j >= N) return 1; const s = y - THREE.DataUtils.fromHalfFloat(this.px[j * N + i]); return s <= -1.4 ? 0 : s >= -0.1 ? 1 : (s + 1.4) / 1.3; } // 1 in the sun, 0 in the shade of the land
  dispose() { this.tex.dispose(); setG('uLand', 0); }
}
