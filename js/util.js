// Small maths, noise and random helpers shared by every module.
export const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
export const lerp = (a, b, t) => a + (b - a) * t;
export const invLerp = (a, b, x) => clamp((x - a) / (b - a));
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const damp = (cur, target, rate, dt) => cur + (target - cur) * (1 - Math.exp(-rate * dt));
export const TAU = Math.PI * 2;
export const angDiff = (a, b) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };
export const dampAngle = (cur, target, rate, dt) => cur + angDiff(cur, target) * (1 - Math.exp(-rate * dt));
export const hypot2 = (x, z) => Math.sqrt(x * x + z * z);

export function mulberry(seed) {
  let a = seed >>> 0;
  const f = () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  f.range = (lo, hi) => lo + (hi - lo) * f();
  f.int = (lo, hi) => Math.floor(lo + (hi - lo + 1) * f());
  f.pick = (arr) => arr[Math.floor(f() * arr.length)];
  f.sign = () => (f() < 0.5 ? -1 : 1);
  f.gauss = () => (f() + f() + f() + f() - 2) * 0.866;
  f.state = () => a; f.setState = (s) => { a = s | 0; };
  return f;
}
export const hash2 = (x, y) => { let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

// Gradient noise with a fixed permutation, deterministic on every machine.
const P = new Uint8Array(512), GX = new Float32Array(256), GY = new Float32Array(256);
{ const r = mulberry(74123); const p = Array.from({ length: 256 }, (_, i) => i);
  for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [p[i], p[j]] = [p[j], p[i]]; }
  for (let i = 0; i < 512; i++) P[i] = p[i & 255];
  for (let i = 0; i < 256; i++) { const a = (i / 256) * TAU; GX[i] = Math.cos(a); GY[i] = Math.sin(a); } }
export function noise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, X = xi & 255, Y = yi & 255;
  const u = fx * fx * fx * (fx * (fx * 6 - 15) + 10), v = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
  const a = P[P[X] + Y], b = P[P[X + 1] + Y], c = P[P[X] + Y + 1], d = P[P[X + 1] + Y + 1];
  const n0 = GX[a] * fx + GY[a] * fy, n1 = GX[b] * (fx - 1) + GY[b] * fy;
  const n2 = GX[c] * fx + GY[c] * (fy - 1), n3 = GX[d] * (fx - 1) + GY[d] * (fy - 1);
  const p = n0 + (n1 - n0) * u, q = n2 + (n3 - n2) * u;
  return (p + (q - p) * v) * 1.414;
}
export function fbm(x, y, oct = 4, lac = 2.03, gain = 0.5) { let s = 0, a = 1, n = 0; for (let i = 0; i < oct; i++) { s += a * noise(x, y); n += a; a *= gain; x = x * lac + 17.3; y = y * lac - 9.1; } return s / n; }
export function ridged(x, y, oct = 4) { let s = 0, a = 1, n = 0; for (let i = 0; i < oct; i++) { s += a * (1 - Math.abs(noise(x, y))); n += a; a *= 0.5; x = x * 2.07 + 11.7; y = y * 2.07 + 5.3; } return s / n; }

export function catmull(pts, step) { // pts: [[x,z,...extra]] -> evenly sampled polyline carrying the extra channels
  const out = [], n = pts.length, dim = pts[0].length;
  for (let i = 0; i < n - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(n - 1, i + 2)];
    const len = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]), k = Math.max(1, Math.ceil(len / step));
    for (let j = 0; j < k; j++) { const t = j / k, t2 = t * t, t3 = t2 * t, q = new Array(dim);
      for (let c = 0; c < dim; c++) q[c] = c < 2 ? 0.5 * (2 * p1[c] + (p2[c] - p0[c]) * t + (2 * p0[c] - 5 * p1[c] + 4 * p2[c] - p3[c]) * t2 + (3 * p1[c] - p0[c] - 3 * p2[c] + p3[c]) * t3) : lerp(p1[c], p2[c], t);
      out.push(q); }
  }
  out.push(pts[n - 1].slice()); return out;
}

export class SpatialHash { // static or dynamic points with radius, 2D
  constructor(cell = 8) { this.cell = cell; this.map = new Map(); }
  key(ix, iz) { return (ix + 4096) * 8192 + (iz + 4096); }
  add(o) { const k = this.key(Math.floor(o.x / this.cell), Math.floor(o.z / this.cell)); let a = this.map.get(k); if (!a) this.map.set(k, a = []); a.push(o); o._hk = k; return o; }
  remove(o) { const a = this.map.get(o._hk); if (a) { const i = a.indexOf(o); if (i >= 0) a.splice(i, 1); } }
  move(o) { const k = this.key(Math.floor(o.x / this.cell), Math.floor(o.z / this.cell)); if (k !== o._hk) { this.remove(o); let a = this.map.get(k); if (!a) this.map.set(k, a = []); a.push(o); o._hk = k; } }
  query(x, z, r, fn) { const c = this.cell, x0 = Math.floor((x - r) / c), x1 = Math.floor((x + r) / c), z0 = Math.floor((z - r) / c), z1 = Math.floor((z + r) / c);
    for (let i = x0; i <= x1; i++) for (let j = z0; j <= z1; j++) { const a = this.map.get(this.key(i, j)); if (a) for (let k = 0; k < a.length; k++) { const o = a[k], dx = o.x - x, dz = o.z - z; const rr = r + (o.r || 0); if (dx * dx + dz * dz <= rr * rr) if (fn(o, dx, dz) === false) return; } } }
}
export const nextFrame = () => new Promise((r) => { let done = false; const f = () => { if (!done) { done = true; r(); } }; requestAnimationFrame(f); setTimeout(f, 60); });
export class Emitter { constructor() { this.h = {}; } on(e, f) { (this.h[e] ||= []).push(f); return this; } emit(e, ...a) { (this.h[e] || []).forEach((f) => f(...a)); } }
