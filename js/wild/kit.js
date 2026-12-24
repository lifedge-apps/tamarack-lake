// Parts shared by the hopping, sprawling and legless animators: a two-bone limb that bends in any plane, measured root motion, eased gaze and foot frames.
import { cl, mix, kd, wrapA, qYX, qmul } from './rmath.js';

export const go = (x, to, d) => (x < to ? Math.min(to, x + d) : Math.max(to, x - d));
export const ease = (x) => x * x * (3 - 2 * x);

// rotation whose -Y axis is u and whose X axis is n (both unit, at right angles)
export function frameQ(o, i, ux, uy, uz, nx, ny, nz) {
  i *= 4; const zx = uy * nz - uz * ny, zy = uz * nx - ux * nz, zz = ux * ny - uy * nx, a = nx, e = -uy, k = zz, t = a + e + k; let s;
  if (t > 0) { s = 0.5 / Math.sqrt(t + 1); o[i + 3] = 0.25 / s; o[i] = (-uz - zy) * s; o[i + 1] = (zx - nz) * s; o[i + 2] = (ny + ux) * s; }
  else if (a > e && a > k) { s = 2 * Math.sqrt(1 + a - e - k); o[i + 3] = (-uz - zy) / s; o[i] = 0.25 * s; o[i + 1] = (-ux + ny) / s; o[i + 2] = (zx + nz) / s; }
  else if (e > k) { s = 2 * Math.sqrt(1 + e - a - k); o[i + 3] = (zx - nz) / s; o[i] = (-ux + ny) / s; o[i + 1] = 0.25 * s; o[i + 2] = (zy - uz) / s; }
  else { s = 2 * Math.sqrt(1 + k - a - e); o[i + 3] = (ny + ux) / s; o[i] = (zx + nz) / s; o[i + 1] = (zy - uz) / s; o[i + 2] = 0.25 * s; }
}
const F = new Float64Array(8);
export class Limb {
  // a, b, c: rest positions of the root, middle and end joint; pole: used when the rest limb is straight
  constructor(a, b, c, pole) {
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], w = [c[0] - b[0], c[1] - b[1], c[2] - b[2]], l1 = this.l1 = Math.hypot(...u), l2 = this.l2 = Math.hypot(...w); for (let k = 0; k < 3; k++) { u[k] /= l1; w[k] /= l2; }
    let n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = Math.hypot(...n); if (l < 0.02 && pole) { n = [-(u[1] * pole[2] - u[2] * pole[1]), -(u[2] * pole[0] - u[0] * pole[2]), -(u[0] * pole[1] - u[1] * pole[0])]; l = Math.hypot(...n); } n = n.map((q) => q / l);
    const f = new Float64Array(8), m = (k, v) => { const d = v[0] * n[0] + v[1] * n[1] + v[2] * n[2], x = [n[0] - v[0] * d, n[1] - v[1] * d, n[2] - v[2] * d], L = Math.hypot(...x); frameQ(f, k, v[0], v[1], v[2], x[0] / L, x[1] / L, x[2] / L); }; m(0, u); m(1, w); this.r = f; for (const k of [0, 1, 2, 4, 5, 6]) f[k] = -f[k]; // conjugates of the rest frames
    this.mx = (l1 + l2) * 0.9985; this.mn = Math.abs(l1 - l2) + 0.004 * (l1 + l2); this.e = [0, 0, 0]; this.soft = 0; // share of the reach over which the limb straightens gently instead of snapping straight
  }
  // from root joint s to target t with the middle joint pushed towards p: writes the two global rotations to Q[0], Q[1], returns how far t is out of reach. this.e is where the end joint really is.
  solve(Q, sx, sy, sz, tx, ty, tz, px, py, pz) {
    let dx = tx - sx, dy = ty - sy, dz = tz - sz; const D0 = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6, l1 = this.l1, l2 = this.l2, k0 = this.mx * this.soft; let D = cl(D0, this.mn, this.mx); if (k0 > 0 && D0 > this.mx - k0) D = this.mx - k0 * Math.exp(-(D0 - this.mx + k0) / k0); dx /= D0; dy /= D0; dz /= D0;
    let q = px * dx + py * dy + pz * dz; px -= dx * q; py -= dy * q; pz -= dz * q; q = Math.sqrt(px * px + py * py + pz * pz) || 1e-6; px /= q; py /= q; pz /= q;
    const ca = cl((l1 * l1 + D * D - l2 * l2) / (2 * l1 * D), -1, 1), sa = Math.sqrt(1 - ca * ca), ax = dx * ca + px * sa, ay = dy * ca + py * sa, az = dz * ca + pz * sa; const bx = (dx * D - ax * l1) / l2, by = (dy * D - ay * l1) / l2, bz = (dz * D - az * l1) / l2;
    const nx = dz * py - dy * pz, ny = dx * pz - dz * px, nz = dy * px - dx * py; frameQ(F, 0, ax, ay, az, nx, ny, nz); frameQ(F, 1, bx, by, bz, nx, ny, nz); qmul(Q, 0, F, 0, this.r, 0); qmul(Q, 1, F, 1, this.r, 1);
    const e = this.e; e[0] = sx + dx * D; e[1] = sy + dy * D; e[2] = sz + dz * D; return D0 - this.mx;
  }
}
// heading and velocity of the root in model units, with teleports detected (A.ready goes false)
export function motion(A, dt) {
  const R = A.R, root = R.root, s = R.scale, px = root.position.x, pz = root.position.z; A.hd = root.rotation.y; A.ch = Math.cos(A.hd); A.sh = Math.sin(A.hd);
  if (A.ready) { const dx = px - A.px, dz = pz - A.pz, dh = wrapA(A.hd - A.ph); if (dx * dx + dz * dz > (3 * s) ** 2 || Math.abs(dh) > 2.6) A.ready = false; else if (dt > 1e-4) { const k = kd(16, dt); A.vx += (dx / dt / s - A.vx) * k; A.vz += (dz / dt / s - A.vz) * k; A.om += (dh / dt - A.om) * k; } }
  A.px = px; A.pz = pz; A.ph = A.hd;
}
export const gnd = (A, lx, lz) => { const R = A.R, p = R.root.position, s = R.scale; return (R.ground(p.x + (lx * A.ch + lz * A.sh) * s, p.z + (lz * A.ch - lx * A.sh) * s) - p.y) / s; };
// eased gaze: a critically damped spring towards drive.look or a wandering glance; lim = [yaw, pitch]
export function gaze(A, dt, u, lim, calm = 1) {
  const R = A.R, d = R.drive, i = R.hi, p = R.root.position, s = R.scale; let ty, tp, k = 26 + 40 * u;
  if (d.look) { const dx = (d.look.x - p.x) / s, dz = (d.look.z - p.z) / s, x = dx * A.ch - dz * A.sh - R.gp[i * 3], z = dx * A.sh + dz * A.ch - R.gp[i * 3 + 2], y = (d.look.y - p.y) / s - R.gp[i * 3 + 1], hz = Math.sqrt(x * x + z * z); ty = Math.atan2(x, z); if (Math.abs(ty) > 2.7 && ty * A.lkY < 0) ty = -ty; ty = cl(ty, -lim[0], lim[0]); tp = cl(-Math.atan2(y, Math.max(0.2, hz)), -lim[1], lim[1]); }
  else { const g = A.gl; g.t -= dt; if (g.t <= 0) { g.t = (1.4 + A.rnd() * 5) * calm; const r = A.rnd() - 0.5; g.y = r * r * r * 8 * lim[0] * 0.7; g.p = (A.rnd() - 0.45) * 0.3; } ty = g.y; tp = g.p; k = 14 / calm; }
  const dm = 2 * Math.sqrt(k), h = Math.min(dt, 0.04); A.lvY += ((ty - A.lkY) * k - A.lvY * dm) * h; A.lvP += ((tp - A.lkP) * k - A.lvP * dm) * h; A.lkY += A.lvY * dt; A.lkP += A.lvP * dt; A.tyaw = ty;
}
// put a foot down at its x, z: height and slope of the ground there
export function land(R, f, size) {
  const e = 0.06 * R.scale * Math.max(0.4, size), y = R.ground(f.x, f.z), a = (y - R.ground(f.x + e, f.z)) / e, b = (y - R.ground(f.x, f.z + e)) / e, l = 1 / Math.sqrt(1 + a * a + b * b); f.y = y; f.nx = cl(a * l, -0.6, 0.6); f.ny = l; f.nz = cl(b * l, -0.6, 0.6); f.sw = false; f.s = 0;
}
export const put = (A, f, lx, lz) => { const R = A.R, p = R.root.position, s = R.scale; f.x = p.x + (lx * A.ch + lz * A.sh) * s; f.z = p.z + (lz * A.ch - lx * A.sh) * s; f.yaw = A.hd; };
export const newFoot = () => ({ x: 0, y: 0, z: 0, sx: 0, sy: 0, sz: 0, sw: false, s: 0, T: 0.25, lift: 0.05, nx: 0, ny: 1, nz: 0, yaw: 0, sya: 0, p: 0, p0: 0, w: 0, zo: 0 });
export function liftOff(f, T, lift) { f.sw = true; f.s = 0; f.T = T; f.lift = lift; f.sx = f.x; f.sy = f.y; f.sz = f.z; f.p0 = f.p; f.sya = f.yaw; }
// carry a foot from where it left the ground towards root-space point lx, lz, where it is expected Tr seconds from now; e: progress 0..1, up: height as a share of f.lift
export function carry(A, f, lx, lz, Tr, e, up) {
  const R = A.R, p = R.root.position, s = R.scale, h1 = A.hd + A.om * Math.min(Tr, 0.5), c = Math.cos(h1), n = Math.sin(h1), tx = p.x + (A.vx * Tr + lx * c + lz * n) * s, tz = p.z + (A.vz * Tr + lz * c - lx * n) * s;
  f.x = mix(f.sx, tx, e); f.z = mix(f.sz, tz, e); f.yaw = f.sya + wrapA(h1 - f.sya) * e; f.y = Math.max(mix(f.sy, R.ground(tx, tz), e), R.ground(f.x, f.z)) + f.lift * up * s; f.nx *= 0.9; f.nz *= 0.9;
}
// orientation of a foot in root space: slope of the ground times heading. Uses Q[i] and Q[i + 1], result in Q[i + 2].
export function footQ(A, f, Q, i) { const nx = f.nx * A.ch - f.nz * A.sh, nz = f.nx * A.sh + f.nz * A.ch, m = 1 / Math.sqrt(nz * nz + nx * nx + (1 + f.ny) ** 2), a = i * 4; Q[a] = nz * m; Q[a + 1] = 0; Q[a + 2] = -nx * m; Q[a + 3] = (1 + f.ny) * m; qYX(Q, i + 1, cl(wrapA(f.yaw - A.hd), -0.9, 0.9), 0); qmul(Q, i + 2, Q, i, Q, i + 1); }
