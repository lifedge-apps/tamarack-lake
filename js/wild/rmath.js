// Flat-array quaternion and easing helpers for the wildlife animators. Quaternion arrays are indexed in quaternions, not floats.
export const PI = Math.PI, TAU = PI * 2;
export const cl = (x, a, b) => (x < a ? a : x > b ? b : x);
export const mix = (a, b, t) => a + (b - a) * t;
export const ss = (a, b, x) => { let t = (x - a) / (b - a); t = t < 0 ? 0 : t > 1 ? 1 : t; return t * t * (3 - 2 * t); };
export const kd = (rate, dt) => 1 - Math.exp(-rate * dt);
export const frac = (x) => x - Math.floor(x);
export const cyc = (d) => d - Math.round(d);
export const bump = (s) => (s <= 0 || s >= 1 ? 0 : Math.sin(PI * s));
export const wrapA = (a) => { a %= TAU; return a > PI ? a - TAU : a < -PI ? a + TAU : a; };
export const wob = (t, s) => (Math.sin(t * 0.83 + s * 7.1) + Math.sin(t * 1.37 + s * 13.7) * 0.7 + Math.sin(t * 2.21 + s * 3.3) * 0.4) * 0.48;
export function rng(seed) { let a = (seed * 2654435761) >>> 0 || 1; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

export function qX(q, i, a) { i *= 4; a *= 0.5; q[i] = Math.sin(a); q[i + 1] = 0; q[i + 2] = 0; q[i + 3] = Math.cos(a); }
export function qYX(q, i, y, x) { i *= 4; const sy = Math.sin(y * 0.5), cy = Math.cos(y * 0.5), sx = Math.sin(x * 0.5), cx = Math.cos(x * 0.5); q[i] = cy * sx; q[i + 1] = sy * cx; q[i + 2] = -sy * sx; q[i + 3] = cy * cx; }
export function qYXZ(q, i, y, x, z) { // Ry * Rx * Rz
  i *= 4; const sy = Math.sin(y * 0.5), cy = Math.cos(y * 0.5), sx = Math.sin(x * 0.5), cx = Math.cos(x * 0.5), sz = Math.sin(z * 0.5), cz = Math.cos(z * 0.5);
  const X = cy * sx, Y = sy * cx, Z = -sy * sx, W = cy * cx; q[i] = X * cz + Y * sz; q[i + 1] = Y * cz - X * sz; q[i + 2] = W * sz + Z * cz; q[i + 3] = W * cz - Z * sz;
}
export function qXZX(q, i, a, b, c) { // Rx(a) * Rz(b) * Rx(c): the hip and shoulder joint
  i *= 4; const sa = Math.sin(a * 0.5), ca = Math.cos(a * 0.5), sb = Math.sin(b * 0.5), cb = Math.cos(b * 0.5), sc = Math.sin(c * 0.5), cc = Math.cos(c * 0.5);
  const x = cb * sc, y = sb * sc, z = sb * cc, w = cb * cc; q[i] = ca * x + sa * w; q[i + 1] = ca * y - sa * z; q[i + 2] = ca * z + sa * y; q[i + 3] = ca * w - sa * x;
}
export function qmul(o, oi, a, ai, b, bi) {
  oi *= 4; ai *= 4; bi *= 4; const ax = a[ai], ay = a[ai + 1], az = a[ai + 2], aw = a[ai + 3], bx = b[bi], by = b[bi + 1], bz = b[bi + 2], bw = b[bi + 3];
  o[oi] = aw * bx + ax * bw + ay * bz - az * by; o[oi + 1] = aw * by - ax * bz + ay * bw + az * bx; o[oi + 2] = aw * bz + ax * by - ay * bx + az * bw; o[oi + 3] = aw * bw - ax * bx - ay * by - az * bz;
}
export function qcmul(o, oi, a, ai, b, bi) { // conj(a) * b
  oi *= 4; ai *= 4; bi *= 4; const ax = -a[ai], ay = -a[ai + 1], az = -a[ai + 2], aw = a[ai + 3], bx = b[bi], by = b[bi + 1], bz = b[bi + 2], bw = b[bi + 3];
  o[oi] = aw * bx + ax * bw + ay * bz - az * by; o[oi + 1] = aw * by - ax * bz + ay * bw + az * bx; o[oi + 2] = aw * bz + ax * by - ay * bx + az * bw; o[oi + 3] = aw * bw - ax * bx - ay * by - az * bz;
}
export function qnlerp(q, i, a, ai, t) { // q[i] -> towards a[ai]
  i *= 4; ai *= 4; const d = q[i] * a[ai] + q[i + 1] * a[ai + 1] + q[i + 2] * a[ai + 2] + q[i + 3] * a[ai + 3], s = d < 0 ? -t : t, u = 1 - t;
  let x = q[i] * u + a[ai] * s, y = q[i + 1] * u + a[ai + 1] * s, z = q[i + 2] * u + a[ai + 2] * s, w = q[i + 3] * u + a[ai + 3] * s; const l = 1 / Math.sqrt(x * x + y * y + z * z + w * w || 1); q[i] = x * l; q[i + 1] = y * l; q[i + 2] = z * l; q[i + 3] = w * l;
}
export function vrot(o, q, i, x, y, z) { // o = q * v
  i *= 4; const a = q[i], b = q[i + 1], c = q[i + 2], w = q[i + 3]; const tx = 2 * (b * z - c * y), ty = 2 * (c * x - a * z), tz = 2 * (a * y - b * x);
  o[0] = x + w * tx + b * tz - c * ty; o[1] = y + w * ty + c * tx - a * tz; o[2] = z + w * tz + a * ty - b * tx; return o;
}
export function virot(o, q, i, x, y, z) { // o = conj(q) * v
  i *= 4; const a = -q[i], b = -q[i + 1], c = -q[i + 2], w = q[i + 3]; const tx = 2 * (b * z - c * y), ty = 2 * (c * x - a * z), tz = 2 * (a * y - b * x);
  o[0] = x + w * tx + b * tz - c * ty; o[1] = y + w * ty + c * tx - a * tz; o[2] = z + w * tz + a * ty - b * tx; return o;
}
