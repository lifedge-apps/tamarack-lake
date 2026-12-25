// The shape of a world: heights, water, creeks, trails, ground cover and where every tree stands, grown from the description in ./worlds.
// x = east, z = south, y = up, metres. Lake level is y = 0. Deterministic: the same place every game.
import { clamp, lerp, smooth, noise, catmull, mulberry, hash2 } from '../util.js';

export const HALF = 512, N = 1025;             // one height sample per metre over [-512, 512]
const idx = (i, j) => j * N + i, none = () => 0;

let L = null; // the description in use
export const POI = {}; // named places of the world in use, refilled by useLand()
export let TREES = [], TREE_SIZE = [], CONIFER = [], TRUNK_R = [], TREE_NAME = []; // TRUNK_R = breast-height radius / height
export function useLand(d, trees) { L = d; for (const k in POI) delete POI[k]; for (const k in d.POI) POI[k] = { ...d.POI[k] }; TREES = trees; TREE_SIZE = trees.map((t) => [...t.h, t.cr, t.sp]); CONIFER = trees.map((t) => t.con); TRUNK_R = trees.map((t) => t.r); TREE_NAME = trees.map((t) => t.n); }
export const gives = (t, what) => (TREES[t.t].give ||= new Set((TREES[t.t].gives || '').split(' '))).has(what);
export const lakeSDF = (x, z) => L.sdf(x, z); // negative inside the lake
export const bogMask = (x, z) => (L.bog || none)(x, z), barrenMask = (x, z) => (L.barren || none)(x, z), meadowMask = (x, z) => (L.meadow || none)(x, z), rockMask = (x, z) => (L.rock || none)(x, z);
export function farHeight(x, z) { return Math.max(L.height(x, z, L.sdf(x, z)), -8); } // beyond the playable square
export const farColor = (x, z, y, ny) => L.farColor(x, z, y, ny);

export class Land {
  constructor(done) { // done = what a helper has already worked out, see grow()
    this.spec = L; if (done) Object.assign(this, done); else { this.h = new Float32Array(N * N); this.sdf = new Float32Array(N * N); this.water = new Float32Array(N * N).fill(-999);
    this.trail = new Float32Array(N * N).fill(99); this.creekD = new Float32Array(N * N).fill(99);
    this.norm = new Uint8Array(N * N * 4); this.splatA = new Uint8Array(N * N * 4); this.splatB = new Uint8Array(N * N * 4); this.cover = new Uint8Array(N * N * 4);
    this.canC = new Float32Array(513 * 513); this.canH = new Float32Array(513 * 513); this.trees = null; }
    this.streams = L.streams.map((s, n) => { const p = catmull(s.path, 1.5), k = (s.wiggle ?? 1) * 1.8; for (let i = 1; i < p.length - 1; i++) { const w = smooth(0, 8, i) * smooth(p.length, p.length - 8, i) * k; p[i][0] += noise(i * 0.13, [3, 60, 90, 120][n] ?? 30 * n) * w; p[i][1] += noise(i * 0.13, 40) * w; } return { ...s, path: p }; });
    this.creekPath = this.streams[0].path; this.outletPath = this.streams[1].path; this.trailPaths = L.trails.map((t) => catmull(t, 2));
  }
  // ---- generation, sliced so the loading bar can move -------------------------------------------------
  *generate() {
    const { h, sdf, water } = this;
    for (let j = 0; j < N; j++) { const z = j - HALF;
      for (let i = 0; i < N; i++) { const x = i - HALF, k = idx(i, j), d = L.sdf(x, z); sdf[k] = d; h[k] = L.shape(x, z, d, d > 0 ? L.height(x, z, d) : L.bed(x, z, d)); }
      if (j % 64 === 0) yield ['Raising the land', 0.32 * (j / N)];
    }
    // running water: carve a valley around each path, keep the surface height so it can be drawn and drunk from
    const carve = (path, w0, w1, R, bank) => { const best = new Map(); path.forEach((p, n) => { const t = n / (path.length - 1), w = lerp(w0, w1, t), ci = Math.round(p[0]) + HALF, cj = Math.round(p[1]) + HALF;
        for (let j = Math.max(0, cj - R); j <= Math.min(N - 1, cj + R); j++) for (let i = Math.max(0, ci - R); i <= Math.min(N - 1, ci + R); i++) { const dd = Math.hypot(i - HALF - p[0], j - HALF - p[1]); if (dd > R) continue; const k = idx(i, j), o = best.get(k); if (!o || dd - w < o[0] - o[2]) best.set(k, [dd, p[2], w]); } });
      for (const [k, [dd, s, w]] of best) { if (sdf[k] < -2) continue; const e = Math.max(0, dd - w); const prof = dd < w ? s - 0.38 * (1 - (dd / w) ** 2) - 0.1 : s - 0.1 + bank * e ** 1.35; const tt = smooth(w + 1.5, R, dd); h[k] = lerp(prof, h[k], tt); if (dd < w + 1.2 && (s < -0.3 || s > 0.04)) water[k] = s; this.creekD[k] = Math.min(this.creekD[k], dd - w); } };
    for (const [n, s] of this.streams.entries()) { carve(s.path, s.w[0], s.w[1], s.R, s.bank); yield ['Cutting the creek', 0.35 + 0.03 * n]; }
    for (const path of this.trailPaths) for (const p of path) { const ci = Math.round(p[0]) + HALF, cj = Math.round(p[1]) + HALF; for (let j = cj - 6; j <= cj + 6; j++) for (let i = ci - 6; i <= ci + 6; i++) { if (i < 0 || j < 0 || i >= N || j >= N) continue; const k = idx(i, j), dd = Math.hypot(i - HALF - p[0], j - HALF - p[1]); if (dd < this.trail[k]) this.trail[k] = dd; } }
    // pads: level ground where people would camp or build
    const pad = (x, z, r, y) => { if (y === undefined) { let s = 0, n = 0; for (let a = 0; a < 16; a++) { s += this.height(x + Math.cos(a) * r * 0.5, z + Math.sin(a) * r * 0.5); n++; } y = s / n; } for (let j = Math.floor(z - r * 2); j <= z + r * 2; j++) for (let i = Math.floor(x - r * 2); i <= x + r * 2; i++) { const k = idx(i + HALF, j + HALF), dd = Math.hypot(i - x, j - z); h[k] = lerp(h[k], y + noise(i * 0.2, j * 0.2) * 0.05, smooth(r * 1.9, r * 0.8, dd) * 0.94); } return y; };
    for (const [id, r, y] of L.pads) pad(POI[id].x, POI[id].z, r, y);
    // lake + bog pools
    for (let k = 0; k < N * N; k++) if (h[k] < 0.02 && water[k] < -900) { const i = k % N, j = (k / N) | 0; if (sdf[k] < 8 || bogMask(i - HALF, j - HALF) > 0.3) water[k] = 0; }
    yield ['Filling the lake', 0.42];
    yield* this.placeTrees();
    yield* this.paint();
    this.settle();
  }
  settle() { for (const k in POI) POI[k].y = this.height(POI[k].x, POI[k].z); return this; }
  // ---- sampling ---------------------------------------------------------------------------------------
  height(x, z) { // identical triangulation to the terrain mesh
    let u = x + HALF, v = z + HALF; if (u < 0 || v < 0 || u >= N - 1 || v >= N - 1) return farHeight(x, z);
    const i = u | 0, j = v | 0; u -= i; v -= j; const k = j * N + i, h = this.h, b = h[k + 1], c = h[k + N];
    if (u + v <= 1) { const a = h[k]; return a + u * (b - a) + v * (c - a); }
    const d = h[k + N + 1]; return d + (1 - u) * (c - d) + (1 - v) * (b - d);
  }
  normal(x, z, out, e = 0.7) { const a = this.height(x - e, z), b = this.height(x + e, z), c = this.height(x, z - e), d = this.height(x, z + e); const nx = a - b, nz = c - d, ny = 2 * e, l = 1 / Math.hypot(nx, ny, nz); out.x = nx * l; out.y = ny * l; out.z = nz * l; return out; }
  at(arr, x, z) { const i = clamp(Math.round(x) + HALF, 0, N - 1), j = clamp(Math.round(z) + HALF, 0, N - 1); return arr[idx(i, j)]; }
  bil(arr, x, z) { const u = clamp(x + HALF, 0, N - 1.001), v = clamp(z + HALF, 0, N - 1.001), i = u | 0, j = v | 0, fu = u - i, fv = v - j, k = idx(i, j); return lerp(lerp(arr[k], arr[k + 1], fu), lerp(arr[k + N], arr[k + N + 1], fu), fv); }
  waterLevel(x, z) { const w = this.at(this.water, x, z); return w; }      // -999 where there is no water
  depth(x, z) { const w = this.at(this.water, x, z); return w < -900 ? 0 : Math.max(0, w - this.height(x, z)); }
  shoreDist(x, z) { return Math.abs(x) < HALF && Math.abs(z) < HALF ? this.bil(this.sdf, x, z) : lakeSDF(x, z); }
  nearestShore(x, z, out) { let px = x, pz = z; for (let n = 0; n < 4; n++) { const d = this.shoreDist(px, pz); const gx = this.shoreDist(px + 2, pz) - this.shoreDist(px - 2, pz), gz = this.shoreDist(px, pz + 2) - this.shoreDist(px, pz - 2), l = Math.hypot(gx, gz) || 1; px -= (gx / l) * d; pz -= (gz / l) * d; } out.x = px; out.z = pz; out.d = Math.hypot(px - x, pz - z); return out; }
  can(arr, x, z) { const u = clamp((x + HALF) / 2, 0, 511.99), v = clamp((z + HALF) / 2, 0, 511.99), i = u | 0, j = v | 0, fu = u - i, fv = v - j, k = j * 513 + i; return lerp(lerp(arr[k], arr[k + 1], fu), lerp(arr[k + 513], arr[k + 514], fu), fv); }
  canopy(x, z) { return clamp(this.can(this.canC, x, z) + this.can(this.canH, x, z)); }
  conifer(x, z) { const c = this.can(this.canC, x, z), h = this.can(this.canH, x, z); return c / (c + h + 0.05); }
  surface(x, z) { // what is underfoot, for footsteps, tracks and forage
    const i = clamp(Math.round(x) + HALF, 0, N - 1), j = clamp(Math.round(z) + HALF, 0, N - 1), k = idx(i, j) * 4, A = this.splatA, B = this.splatB; let best = 0, bi = 0;
    for (let c = 0; c < 4; c++) { if (A[k + c] > best) { best = A[k + c]; bi = c; } if (B[k + c] > best) { best = B[k + c]; bi = c + 4; } } return ['needles', 'leaves', 'moss', 'mud', 'sand', 'gravel', 'rock', 'grass'][bi]; }
  coverAt(x, z, c) { const i = clamp(Math.round(x) + HALF, 0, N - 1), j = clamp(Math.round(z) + HALF, 0, N - 1); return this.cover[idx(i, j) * 4 + c] / 255; }
  slope(x, z) { const n = this.normal(x, z, { x: 0, y: 1, z: 0 }, 1); return 1 - n.y; }

  // ---- trees ------------------------------------------------------------------------------------------
  *placeTrees() {
    const r = mulberry(L.seed ?? 90210), cell = L.cell ?? 4.1, g = Math.floor(1024 / cell), T = [], grid = new Map(), w = new Float32Array(20), last = TREES.length - 1;
    const add = (o) => { const k = (Math.floor((o.x + 512) / 6) << 10) | Math.floor((o.z + 512) / 6); let a = grid.get(k); if (!a) grid.set(k, a = []); a.push(o); T.push(o); };
    const clash = (x, z, rad) => { const ci = Math.floor((x + 512) / 6), cj = Math.floor((z + 512) / 6); for (let i = ci - 1; i <= ci + 1; i++) for (let j = cj - 1; j <= cj + 1; j++) { const a = grid.get((i << 10) | j); if (a) for (const o of a) if (Math.hypot(o.x - x, o.z - z) < rad + o.sp) return true; } return false; };
    for (let gj = 0; gj < g; gj++) { if (gj % 32 === 0) yield ['Growing the forest', 0.42 + 0.14 * (gj / g)]; for (let gi = 0; gi < g; gi++) {
      const x = -512 + (gi + r()) * cell, z = -512 + (gj + r()) * cell, u = r(), v = r(), q = r();
      const d = this.shoreDist(x, z), h = this.height(x, z); if (Math.abs(x) > 509 || Math.abs(z) > 509) continue;
      if (h < (L.low ?? 0.28) || this.at(this.water, x, z) > -900 || this.at(this.creekD, x, z) < 1.3 || this.at(this.trail, x, z) < 1.7) continue;
      const c = { x, z, d, h, bog: bogMask(x, z), bar: barrenMask(x, z), mea: meadowMask(x, z), rk: rockMask(x, z), sl: this.slope(x, z), ck: this.at(this.creekD, x, z) };
      if (u > L.density(c)) continue;
      w.fill(0); L.mix(w, c);
      let s = 0; for (let n = 0; n <= last; n++) s += w[n]; let p = v * s, t = 0; for (; t < last; t++) { p -= w[t]; if (p <= 0) break; }
      const [h0, h1, cr, sp] = TREE_SIZE[t]; const ht = L.grow(c, t, lerp(h0, h1, clamp(0.5 + 0.35 * noise(x * 0.03, z * 0.03 + 11) + (q - 0.5) * 0.9)));
      const rad = sp * (TREES[t].small ? 0.6 : 1); if (clash(x, z, rad)) continue;
      let lean = 0, la = 0; if (L.leans(t, d)) { if (d < 12) { lean = 0.05 + 0.16 * hash2(gi, gj); const e = 2, gx = this.shoreDist(x + e, z) - this.shoreDist(x - e, z), gz = this.shoreDist(x, z + e) - this.shoreDist(x, z - e); la = Math.atan2(-gx, -gz); } }
      add({ x, y: h - 0.06, z, t, ht, rot: q * 6.283, cr: ht * cr, sp: rad, lean, la, id: gj * g + gi, r: TRUNK_R[t] * ht });
    } }
    this.trees = T;
    for (const o of T) { const arr = CONIFER[o.t] ? this.canC : this.canH, R = o.cr * 1.15 + 0.6, k = TREES[o.t].can; const i0 = Math.max(0, Math.floor((o.x - R + 512) / 2)), i1 = Math.min(512, Math.ceil((o.x + R + 512) / 2)), j0 = Math.max(0, Math.floor((o.z - R + 512) / 2)), j1 = Math.min(512, Math.ceil((o.z + R + 512) / 2));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const dd = Math.hypot(i * 2 - 512 - o.x, j * 2 - 512 - o.z); if (dd < R) arr[j * 513 + i] = Math.min(1, arr[j * 513 + i] + k * smooth(R, R * 0.35, dd)); } }
    const blur = (src) => { let a = src, b = new Float32Array(513 * 513); const R = 4; for (let pass = 0; pass < 2; pass++) { const st = pass ? 513 : 1, os = pass ? 1 : 513; const o = new Float32Array(513 * 513); for (let l = 0; l < 513; l++) { let s = 0; for (let q = -R; q <= R; q++) s += a[l * os + clamp(q, 0, 512) * st]; for (let q = 0; q < 513; q++) { o[l * os + q * st] = s / (2 * R + 1); s += a[l * os + Math.min(512, q + R + 1) * st] - a[l * os + Math.max(0, q - R) * st]; } } a = o; } return a; };
    this.blurC = blur(this.canC); this.blurH = blur(this.canH);
  }
  farTrees() { // a thinner belt outside the playable square so the horizon stays wooded
    const r = mulberry(5150), out = []; for (let n = 0; n < (L.farCount ?? 9500); n++) { const a = r() * 6.283, R = lerp(505, 1050, Math.pow(r(), 0.75)), x = Math.cos(a) * R * 1.1, z = Math.sin(a) * R * 1.1; if (Math.abs(x) < 512 && Math.abs(z) < 512) continue; const y = farHeight(x, z); if (y < -4) continue; const t = L.farTree(r, x, z, y); if (t < 0) continue; const [h0, h1, cr] = TREE_SIZE[t]; const ht = lerp(h0, h1, r()) * lerp(1.05, 1.35, r()); out.push({ x, y: y - 0.5, z, t, ht, rot: r() * 6.283, cr: ht * cr }); } return out;
  }
  // ---- ground painting --------------------------------------------------------------------------------
  *paint() {
    const { h, sdf, water, norm, splatA, splatB, cover } = this, w = new Float32Array(8), open = L.open.map((k) => POI[k]);
    const c = { x: 0, z: 0, y: 0, d: 0, sl: 0, n1: 0, n2: 0, n3: 0, cC: 0, cH: 0, bC: 0, bH: 0, can: 0, bl: 0, under: 0, hw: 0, tr: 0, ck: 0, bog: 0, bar: 0, mea: 0, rk: 0, wet: 0, beach: 0, land: 0, clr: 0, pads: 0 };
    for (let j = 0; j < N; j++) { const z = j - HALF, jm = Math.max(0, j - 1), jp = Math.min(N - 1, j + 1);
      for (let i = 0; i < N; i++) { const x = i - HALF, k = idx(i, j), k4 = k * 4, y = h[k];
        let nx = h[idx(Math.max(0, i - 1), j)] - h[idx(Math.min(N - 1, i + 1), j)], nz = h[idx(i, jm)] - h[idx(i, jp)], l = 1 / Math.sqrt(nx * nx + nz * nz + 4); const ny = 2 * l; nx *= l; nz *= l;
        const cC = this.can(this.canC, x, z), cH = this.can(this.canH, x, z), can = Math.min(1, cC + cH), d = sdf[k], tr = this.trail[k], ck = this.creekD[k], wl = water[k];
        const bC = this.can(this.blurC, x, z), bH = this.can(this.blurH, x, z), n2 = noise(x * 0.19 + 40, z * 0.19), n3 = noise(x * 0.5, z * 0.5 + 77);
        const under = wl > -900 ? wl - y : -1, hw = wl > -900 ? y - wl : Math.min(d > -5 && d < 40 ? y : 9, ck < 6 ? 0.1 + ck * 0.3 : 9);
        c.x = x; c.z = z; c.y = y; c.d = d; c.sl = 1 - ny; c.n1 = noise(x * 0.055, z * 0.055 + 13); c.n2 = n2; c.n3 = n3; c.cC = cC; c.cH = cH; c.can = can; c.bC = bC; c.bH = bH; c.bl = Math.min(1, bC + bH); c.under = under; c.hw = hw; c.tr = tr; c.ck = ck; c.bog = bogMask(x, z); c.bar = barrenMask(x, z); c.mea = meadowMask(x, z); c.rk = rockMask(x, z); c.wet = smooth(1.6, 0.2, hw); c.beach = 0;
        L.paint(w, c);
        let near = 1e9; for (const p of open) { const q = (x - p.x) ** 2 + (z - p.z) ** 2; if (q < near) near = q; }
        const path = smooth(1.35, 0.35, tr + n3 * 0.35) * smooth(9, 100, near); if (path > 0) { w[7] *= 1 - 0.92 * path; w[2] *= 1 - 0.85 * path; w[1] *= 1 - 0.35 * path; w[0] = w[0] * (1 - 0.25 * path) + 0.35 * path; w[3] += 0.85 * path; }
        if (w[4] + w[5] > 0.6) { const f = 1 - 0.7 * smooth(0.6, 1.6, w[4] + w[5]); w[0] *= f; w[1] *= f; w[2] *= f; w[7] *= f; }
        if (w[6] > 0.5) { const f = 1 - 0.75 * smooth(0.5, 1.4, w[6]); w[0] *= f; w[1] *= f; w[7] *= f; }
        let s = 1e-4; for (let q = 0; q < 8; q++) { if (w[q] < 0) w[q] = 0; w[q] *= Math.sqrt(w[q]); s += w[q]; }
        for (let q = 0; q < 4; q++) { splatA[k4 + q] = (w[q] / s) * 255; splatB[k4 + q] = (w[q + 4] / s) * 255; }
        norm[k4] = nx * 127 + 128; norm[k4 + 1] = nz * 127 + 128; norm[k4 + 2] = can * 255; norm[k4 + 3] = clamp(under > 0 ? 1 : smooth(0.42, 0.02, hw)) * 255;
        c.land = under > 0 ? 0 : 1; c.clr = smooth(0.7, 1.8, tr) * c.land * (1 - smooth(0.3, 0.8, w[6] / s)) * smooth(0.2, 1.1, ck); c.pads = smooth(9, 64, near); L.cover(cover, k4, c); }
      if (j % 48 === 0) yield ['Laying down needles and leaves', 0.56 + 0.44 * (j / N)];
    }
  }
}
