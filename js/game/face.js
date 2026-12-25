// His face: thirty small shapes taken from a real one, mixed on the processor into whatever he feels, and only while somebody can see it.
import * as THREE from '../../vendor/three.module.js';
import { PI, cl, mix, ss, kd, rng } from '../wild/rmath.js';

const bytes = (s) => { const t = atob(s), a = new Uint8Array(t.length); for (let i = 0; i < t.length; i++) a[i] = t.charCodeAt(i); return a.buffer; };
const WIDER = { smileL: 1.45, smileR: 1.45, cheekL: 1.25, cheekR: 1.25, squintL: 1.15, squintR: 1.15 }; // a beard hides the corners of the mouth: what he feels has to reach a little further to be seen
// what each feeling is made of
export const MOODS = {
  calm: { browUpL: 0.04, smileL: 0.08, smileR: 0.06, press: 0.10 },
  glad: { smileL: 0.58, smileR: 0.50, press: 0.08, cheekL: 0.42, cheekR: 0.38, squintL: 0.20, squintR: 0.20, dimple: 0.25, browUpL: 0.12, browUpR: 0.10 }, // out here, and happy about it
  joy: { smileL: 1.0, smileR: 0.95, cheekL: 1.0, cheekR: 0.96, squintL: 0.85, squintR: 0.85, jaw: 0.22, upper: 0.50, dimple: 0.35, browUpL: 0.10, browUpR: 0.08, lower: 0.10 },
  low: { browIn: 0.85, frown: 0.55, browDnL: 0.10, browDnR: 0.10, press: 0.20, shrug: 0.24, lids: 0.26 },
  think: { browDnL: 0.42, browDnR: 0.24, browUpR: 0.16, press: 0.36, squintL: 0.22, squintR: 0.18, jawL: 0.14, frown: 0.16 },
  effort: { browDnL: 0.95, browDnR: 0.90, squintL: 0.75, squintR: 0.72, cheekL: 0.55, cheekR: 0.52, sneer: 0.62, upper: 0.42, stretch: 0.70, lower: 0.55, jaw: 0.08 },
  spent: { browIn: 0.70, browUpL: 0.10, squintL: 0.18, squintR: 0.18, jaw: 0.42, funnel: 0.12, frown: 0.18, stretch: 0.18, lids: 0.34 },
  fear: { wide: 1.0, browIn: 0.95, browUpL: 0.62, browUpR: 0.60, jaw: 0.40, stretch: 0.60, lower: 0.30 },
  grit: { browDnL: 0.70, browDnR: 0.66, press: 0.52, squintL: 0.34, squintR: 0.32, cheekL: 0.15, cheekR: 0.15, sneer: 0.12 },
  cold: { browIn: 0.42, browDnL: 0.30, browDnR: 0.28, squintL: 0.42, squintR: 0.40, press: 0.36, roll: 0.30, stretch: 0.14 },
  pain: { browDnL: 0.85, browDnR: 0.80, browIn: 0.40, squintL: 0.90, squintR: 0.85, stretch: 0.70, upper: 0.45, lower: 0.35, sneer: 0.40, jaw: 0.14 },
  awe: { wide: 0.42, browUpL: 0.62, browUpR: 0.60, browIn: 0.36, jaw: 0.20, smileL: 0.24, smileR: 0.22 },
  sleep: { close: 0.0 },
};
export class Face {
  constructor(src, m) {
    const g = this.geo = new THREE.BufferGeometry(), P = src.attributes.position, N = src.attributes.normal, n = P.count; this.P0 = new Float32Array(P.array); this.N0 = new Float32Array(n * 3); for (let i = 0; i < n; i++) { this.N0[i * 3] = N.getX(i); this.N0[i * 3 + 1] = N.getY(i); this.N0[i * 3 + 2] = N.getZ(i); }
    for (const k in src.attributes) if (k !== 'position' && k !== 'normal') g.setAttribute(k, src.attributes[k]); g.setIndex(src.index); const dyn = (a) => { const b = new THREE.BufferAttribute(Float32Array.from(a), 3); b.setUsage(THREE.DynamicDrawUsage); return b; }; this.p = dyn(this.P0); this.n = dyn(this.N0); g.setAttribute('position', this.p); g.setAttribute('normal', this.n);
    this.at = new Uint16Array(bytes(m.at)); this.dp = new Int8Array(bytes(m.pos)); this.dn = new Int8Array(bytes(m.nor)); this.names = m.names; this.ix = Object.fromEntries(m.names.map((k, i) => [k, i])); this.scale = m.scale.map((v, i) => v * (WIDER[m.names[i]] || 1)); this.w = new Float64Array(m.names.length); this.was = new Float64Array(m.names.length).fill(-1); this.feel = {}; for (const k in MOODS) this.feel[k] = 0; this.want = {}; this.t = 0; this.rnd = rng(41); this.tw = { l: 0, r: 0, b: 0, tl: 0, tr: 0, tb: 0, c: 1 }; this.shut = 0; this.free = {};
  }
  dispose() { this.geo.dispose(); }
  // which feelings are at work now (a list of [name, strength]); they come and go gently
  mood(list, dt, rate = 4) { const W = this.want; for (const k in this.feel) W[k] = 0; let sum = 0; for (const [k, v] of list) { W[k] = Math.max(W[k], v); sum += v; } const q = sum > 1.25 ? 1.25 / sum : 1; for (const k in this.feel) this.feel[k] += (W[k] * q - this.feel[k]) * kd(rate, dt); }
  // the lids, where he looks, and then everything into the mesh
  see(man, shut, ey, ep) {
    const { w, ix, feel, free, tw } = this, dt = man.dt || 0; this.t += dt; w.fill(0); const add = (k, v) => { const i = ix[k]; if (i !== undefined) w[i] += v; }; let lids = 0; for (const k in feel) { const f = feel[k]; if (f < 0.004) continue; const M = MOODS[k]; for (const s in M) if (s === 'lids') lids += M[s] * f; else add(s, M[s] * f); }
    // no face is ever still: brows and the corners of the mouth wander a little
    tw.c -= dt; if (tw.c < 0) { const R = this.rnd; tw.tl = (R() - 0.35) * 0.16; tw.tr = tw.tl + (R() - 0.5) * 0.10; tw.tb = (R() - 0.4) * 0.22; tw.c = 0.5 + 2.2 * R(); } const q = kd(3, dt); tw.l += (tw.tl - tw.l) * q; tw.r += (tw.tr - tw.r) * q; tw.b += (tw.tb - tw.b) * q; const live = 1 - shut; add(tw.l > 0 ? 'smileL' : 'frown', Math.abs(tw.l) * live); if (tw.r > 0) add('smileR', tw.r * live); if (tw.b > 0) { add('browUpL', tw.b * live); add('browUpR', tw.b * 0.8 * live); } else { add('browDnL', -tw.b * live); add('browDnR', -tw.b * live); }
    for (const k in free) add(k, free[k]); // jaw while he chews, breathes hard or shivers
    const s = cl(shut + lids * (1 - shut), 0, 1), dn = cl(-ep * 0.9, 0, 0.35) * (1 - s), b = cl(s + dn, 0, 1); add('blinkL', b); add('blinkR', b); if (s > 0.6) { const i = ix.wide; w[i] *= 1 - s; }
    for (let i = 0; i < w.length; i++) w[i] = cl(w[i], 0, 1); this.apply();
  }
  apply() {
    const { w, was } = this; let ch = 0; for (let i = 0; i < w.length; i++) ch = Math.max(ch, Math.abs(w[i] - was[i])); if (ch < 0.004) return; was.set(w); const { at, dp, dn, P0, N0, scale } = this, P = this.p.array, N = this.n.array, c = at.length; for (let j = 0; j < c; j++) { const i = at[j] * 3; P[i] = P0[i]; P[i + 1] = P0[i + 1]; P[i + 2] = P0[i + 2]; N[i] = N0[i]; N[i + 1] = N0[i + 1]; N[i + 2] = N0[i + 2]; }
    for (let s = 0; s < w.length; s++) { const v = w[s]; if (v < 0.004) continue; const a = v * scale[s] / 127, b = v / 63.5; let o = s * c * 3; for (let j = 0; j < c; j++, o += 3) { const i = at[j] * 3; P[i] += dp[o] * a; P[i + 1] += dp[o + 1] * a; P[i + 2] += dp[o + 2] * a; N[i] += dn[o] * b; N[i + 1] += dn[o + 1] * b; N[i + 2] += dn[o + 2] * b; } }
    this.p.needsUpdate = true; this.n.needsUpdate = true;
  }
}
