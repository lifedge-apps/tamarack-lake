// Small tools for describing a world: soft shapes for lakes and hills, and the order of the leaf and bark pictures.
import { clamp, lerp } from '../util.js';

export const ell = (x, z, cx, cz, rx, rz, a) => { const ca = Math.cos(a), sa = Math.sin(a), dx = x - cx, dz = z - cz, px = dx * ca + dz * sa, pz = -dx * sa + dz * ca;
  const kx = px / rx, kz = pz / rz, k0 = Math.sqrt(kx * kx + kz * kz), q = Math.sqrt((kx / rx) ** 2 + (kz / rz) ** 2); return q < 1e-6 ? -Math.min(rx, rz) : (k0 * (k0 - 1)) / q; };
export const smin = (a, b, k) => { const h = clamp(0.5 + (0.5 * (b - a)) / k); return lerp(b, a, h) - k * h * (1 - h); };
export const segD = (x, z, ax, az, bx, bz) => { const vx = bx - ax, vz = bz - az, t = clamp(((x - ax) * vx + (z - az) * vz) / (vx * vx + vz * vz)); const dx = x - ax - vx * t, dz = z - az - vz * t; segD.t = t; return Math.sqrt(dx * dx + dz * dz); };
export const gau = (x, z, cx, cz, sx, sz) => { const a = (x - cx) / sx, b = (z - cz) / sz; return Math.exp(-(a * a + b * b)); };
export const pathD = (x, z, P) => { let b = 1e9; for (let i = 0; i + 1 < P.length; i++) { const d = segD(x, z, P[i][0], P[i][1], P[i + 1][0], P[i + 1][1]); if (d < b) { b = d; pathD.t = (i + segD.t) / (P.length - 1); } } return b; };

// cells of the leaf sheet (8 across, 2 down) and layers of the bark sheet; every world draws its own pictures into the same places
export const CARD = { firA: 0, firB: 1, spruce: 2, pineA: 3, pineB: 4, tamarack: 5, dead: 6, bare: 7, mapleO: 8, mapleY: 9, mapleR: 10, birchA: 11, birchB: 12, aspen: 13, shrub: 14, sedge: 15 };
export const BARK = { pine: 0, fir: 1, maple: 2, birch: 3, aspen: 4, cedar: 5 };
