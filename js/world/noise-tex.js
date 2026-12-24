import * as THREE from '../../vendor/three.module.js';
import { mulberry, TAU } from '../util.js';
// Tiling RGBA noise: R soft billows, G finer billows, B value detail, A white.
export function noiseTexture(n = 512) {
  const r = mulberry(4242), GR = 256, gx = new Float32Array(GR * GR), gy = new Float32Array(GR * GR); for (let i = 0; i < GR * GR; i++) { const a = r() * TAU; gx[i] = Math.cos(a); gy[i] = Math.sin(a); }
  const per = (x, y, p, o) => { const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, x0 = ((xi % p) + p) % p, x1 = (x0 + 1) % p, y0 = ((yi % p) + p) % p, y1 = (y0 + 1) % p, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy); const g = (a, b, dx, dy) => { const k = ((b + o) & 255) * GR + ((a + o * 7) & 255); return gx[k] * dx + gy[k] * dy; }; const a = g(x0, y0, fx, fy), b = g(x1, y0, fx - 1, fy), c = g(x0, y1, fx, fy - 1), d = g(x1, y1, fx - 1, fy - 1); return (a + (b - a) * u) * (1 - v) + (c + (d - c) * u) * v; };
  const f1 = new Float32Array(n * n), f2 = new Float32Array(n * n), f3 = new Float32Array(n * n); const lay = (f, p0, oct, off) => { let mn = 1e9, mx = -1e9; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { let s = 0, a = 1, p = p0; for (let o = 0; o < oct; o++) { s += per((i / n) * p, (j / n) * p, p, off + o * 13) * a; p *= 2; a *= 0.52; } f[j * n + i] = s; if (s < mn) mn = s; if (s > mx) mx = s; } const m = 0.88 * Math.max(-mn, mx); for (let i = 0; i < n * n; i++) f[i] = Math.min(1, Math.max(0, 0.5 + 0.5 * f[i] / m)); };
  lay(f1, 4, 5, 1); lay(f2, 8, 5, 77); lay(f3, 32, 3, 150);
  const d = new Uint8Array(n * n * 4); for (let i = 0; i < n * n; i++) { d[i * 4] = f1[i] * 255; d[i * 4 + 1] = f2[i] * 255; d[i * 4 + 2] = f3[i] * 255; d[i * 4 + 3] = r() * 255; }
  const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 2; t.needsUpdate = true; return t;
}
