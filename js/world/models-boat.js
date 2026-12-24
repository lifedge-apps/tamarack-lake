// The canoe and paddle.
import { V, hex, cv, fill, mott, lines, dots, normalOf, dataTex, pf } from './models-kit.js';
import * as THREE from '../../vendor/three.module.js';
import { clamp, lerp, smooth, mulberry, TAU } from '../util.js';

export function defineBoat(K) {
  K.def('hull', () => { const W = 1024, H = 512, C = cv(W, H), B = cv(W, H), c = C.getContext('2d', { willReadFrequently: true }), b = B.getContext('2d', { willReadFrequently: true }), r = mulberry(31); fill(c, W, H, '#2f4a35'); fill(b, W, H, '#808080'); mott(c, W, H, r, '#1b2e20', 0.55, 1.6); mott(c, W, H, r, '#5d7a5e', 0.28, 0.9);
    for (const s of [0, 1]) { c.save(); if (s) { c.translate(0, H); c.scale(1, -1); } c.globalAlpha = 0.28; c.fillStyle = '#9a9a7c'; c.fillRect(0, 118, W, 5); c.globalAlpha = 0.12; c.fillRect(0, 123, W, 60); c.restore(); } // old waterline
    lines(c, W, H, r, 130, ['#8fa08c', '#c5c4ae', '#1a261c'], 0.5, 0.5, 1.6, false, 12, 0.16); c.save(); c.beginPath(); c.rect(0, H * 0.34, W, H * 0.32); c.clip(); lines(c, W, H, r, 260, ['#a8ad98', '#d4cfb6', '#6f7d6b'], 0.65, 0.6, 2.4, false, 16, 0.12); dots(c, W, H, r, 90, ['#b9b39a', '#d8d2ba'], 0.6, 1, 5, 0.5); c.restore(); lines(b, W, H, r, 200, '#303030', 0.5, 0.8, 2, false, 12, 0.14);
    dots(c, W, H, r, 60, '#c9c2a8', 0.5, 0.8, 2.6); const n = b.getImageData(0, 0, W, H).data, h = new Float32Array(W * H); for (let i = 0; i < W * H; i++) h[i] = n[i * 4] / 255 + pf((i % W) / W, Math.floor(i / W) / H, 40, 20, 2, 4) * 0.10; const d = c.getImageData(0, 0, W, H).data; return { map: dataTex(new Uint8Array(d.buffer), W, H, true), normalMap: dataTex(normalOf(h, W, H, 1.4), W, H, false) }; });
  K.X['hull:o'] = { rough: 0.42, nscale: 0.7 };
}

const L2 = 2.45, OUT = (p) => V(p.x * 3, -0.25, 0), INN = (p) => V(-p.x * 3, 0.25, 0), UP = V(0, 1, 0);
const TS = [-1, -0.985, -0.955, -0.91, -0.85, -0.78, -0.7, -0.61, -0.51, -0.4, -0.28, -0.15, 0, 0.13, 0.25, 0.36, 0.46, 0.515, 0.57, 0.625, 0.68, 0.75, 0.82, 0.88, 0.925, 0.96, 0.985, 1];
const SS = [0, 0.09, 0.19, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1];
const sheer = (a) => 0.205 + 0.05 * a * a + 0.16 * Math.pow(a, 6), keel = (a) => -0.115 + 0.055 * a * a * a;
function hull(t, s, off = 0) { // t bow(+1)..stern(-1), s signed keel(0)..gunwale(1); off = inward metres
  const a = Math.min(1, Math.abs(t)), q = Math.abs(s), ph = q * Math.PI / 2, ze = 1.98 + 0.47 * Math.pow(Math.max(q, 0.0), 0.42), e1 = lerp(0.80, 1.5, a * a), e2 = lerp(1.35, 1.05, a), B = Math.max(0, 0.458 * Math.pow(Math.max(0, 1 - Math.pow(a, 2.3)), 0.88) - off * 1.02);
  const x = B * Math.pow(Math.sin(ph), e1) * (1 - 0.045 * smooth(0.72, 1, q)), y = lerp(keel(a) + off * 1.15, sheer(a), 1 - Math.pow(Math.max(0, Math.cos(ph)), e2)); return V(Math.sign(s) * x, y, t * (ze - off));
}
export const hullAt = hull, STATIONS = TS;
const HOLE = { t0: 0.57, t1: 0.68, s0: 0.4, s1: 0.7 }; // -X side, bow quarter, around the waterline

export function canoe(b) {
  const r = b.r, SA = [...SS.slice(1).reverse().map((s) => -s), ...SS], nu = TS.length - 1, nv = SA.length - 1; const inHole = (i, j) => TS[i] >= HOLE.t0 - 1e-6 && TS[i + 1] <= HOLE.t1 + 1e-6 && -SA[j] <= HOLE.s1 + 1e-6 && -SA[j + 1] >= HOLE.s0 - 1e-6;
  const huv = (t, s) => [(1 - t) / 2, 0.5 + s * 0.5];
  b.use('hull', 1); b.grid(nu, nv, (u, v, i, j) => hull(TS[i], SA[j]), { face: OUT, uv: (u, v, p, i, j) => huv(TS[i], SA[j]), skip: inHole });
  // planking and ribs inside
  const TI = TS.map((t) => t * 0.975); b.use('cedarv', '#ffffff'); b.grid(nu, nv, (u, v, i, j) => hull(TI[i], SA[j], 0.012), { face: INN, uv: (u, v, p, i, j) => [SA[j] * 1.05, TI[i] * 1.6], skip: inHole });
  b.use('varnish', [1.0, 0.92, 0.8]); for (let k = 0; k < 33; k++) { const t = -0.86 + k * 1.72 / 32; if (t > HOLE.t0 && t < HOLE.t1 && k % 2) continue; const n = 14, hw = 0.027 / L2, sec = [[-1, 0.0125], [-0.86, 0.021], [0.86, 0.021], [1, 0.0125]], tone = r.range(0.72, 1); b.grid(3, n, (u, v, i, j) => { const s = lerp(-0.985, 0.985, j / n); return hull(t + sec[i][0] * hw, s === 0 ? 1e-4 : s, sec[i][1]); }, { face: INN, uv: (u, v, p) => [u * 0.3 + k * 0.17, v * 2.2], col: () => tone }); }
  // rails, decks, keel, stem bands
  const rail = (s, off, dy) => TS.map((t) => { const p = hull(t * 0.992, s, off); p.y += dy; return p; }), ash = '#e6c690'; for (const s of [-1, 1]) { b.use('varnish', ash); b.bar(rail(s, -0.012, -0.004), 0.021, 0.026, { vs: 1.1, ru: 0.25 }); b.bar(TS.slice(2, -2).map((t) => { const p = hull(t, s, 0.021); p.y -= 0.004; return p; }), 0.017, 0.026, { vs: 1.1, ru: 0.25, v0: 0.4 }); }
  for (const e of [1, -1]) { b.use('varnish', [0.72, 0.42, 0.26]); const g = (u, v, k) => { const t = e * lerp(0.80 + 0.085 * (1 - Math.pow(Math.abs(u * 2 - 1), 1.6)) * -1 + 0.045, 0.985, v), p = hull(Math.sign(t) * Math.min(0.985, Math.abs(t)), 1, -0.007); return V(p.x * (u * 2 - 1), p.y + 0.012 + 0.012 * (1 - Math.pow(u * 2 - 1, 2)) - k, p.z); }; b.grid(8, 5, (u, v) => g(u, v, 0), { face: UP, uv: (u, v, p) => [p.x * 2.4, p.z * 1.4] }); b.use('varnish', ash); b.bar(Array.from({ length: 9 }, (_, i) => g(i / 8, 0, 0.007)), 0.016, 0.026, { vs: 0.8, ru: 0.2 }); }
  b.use('hull', [0.8, 0.8, 0.8]); b.bar(TS.slice(4, -4).map((t) => { const p = hull(t, 0); p.y -= 0.008; return p; }), 0.022, 0.02, { uv: (u, v) => [v, 0.47 + u * 0.06] });
  for (const e of [1, -1]) { b.a('brass'); const P = []; for (let k = 0; k <= 3; k++) { const p = hull(e * lerp(0.86, 0.99, k / 3), 0); p.y -= 0.004; P.push(p); } for (let k = 1; k <= 9; k++) { const p = hull(e, k / 9 * 0.99); p.z += e * 0.004; P.push(p); } b.tube(P, 0.0075, 6, { up: V(1, 0, 0), sx: 1.15, sy: 0.7, cap: 'both' }); }
  // seats, thwart
  const across = (z) => { let t = z / L2, w = 0; for (let k = 0; k < 6; k++) { const p = hull(t, 1, 0.012); t += (z - p.z) / L2; } const p = hull(t, 1, 0.012); return [Math.abs(p.x), p.y]; };
  const cross = (z, dy, w, h, m) => { const [x, y] = across(z); b.use('varnish', m || ash); b.save().T(0, y + dy, z).box(2 * x - 0.002, h, w, 0.005, { ts: 0.5, tv: 1.1 }).load(); return [x, y + dy]; };
  for (const [z, d, dy] of [[-1.52, 0.23, -0.062], [1.12, 0.25, -0.062]]) { const A = cross(z - d / 2, dy, 0.028, 0.02), C = cross(z + d / 2, dy, 0.028, 0.02), hw = Math.min(A[0], C[0]) * 0.62, y = (A[1] + C[1]) / 2; b.use('varnish', ash); for (const s of [-1, 1]) b.save().T(s * hw, y, z).box(0.028, 0.02, d, 0.005, { ts: 0.5 }).load(); b.use('atlasCut', [1, 0.95, 0.85], 'cane'); b.save().T(0, y + 0.0105, z); b.grid(2, 2, (u, v) => V((u - 0.5) * 2 * hw, -0.006 * Math.sin(u * Math.PI) * Math.sin(v * Math.PI), (v - 0.5) * d), { face: UP }); b.load(); b.a('steel', 0.7); for (const q of [[z - d / 2, A], [z + d / 2, C]]) for (const s of [-1, 1]) b.tube([V(s * (q[1][0] - 0.02), q[1][1] - 0.02, q[0]), V(s * (q[1][0] - 0.02), q[1][1] + 0.066, q[0])], 0.0035, 5, { cap: 'both' }); b.anchor(z < 0 ? 'seat' : 'seat2', 0, y + 0.02, z); }
  { const z = -0.22, [x, y] = across(z); b.use('varnish', ash); b.tube(Array.from({ length: 9 }, (_, i) => V(lerp(-x, x, i / 8), y - 0.012, z)), (t) => 0.013 + 0.012 * Math.pow(Math.abs(t * 2 - 1), 1.5), 8, { up: V(0, 0, 1), sx: 1.5, sy: 0.75, vs: 0.9, ru: 0.3, cap: 'both' }); }
  // painter coiled on the bow deck
  { const z = 2.17, y = hull(0.886, 1).y + 0.032; b.use('rope', '#fff2dc'); const P = []; for (let k = 0; k <= 44; k++) { const a = k / 44 * TAU * 2.6, q = 0.05 + 0.012 * Math.sin(k * 1.7); P.push(V(Math.cos(a) * q * 0.8, y + 0.012 * (k / 44) + 0.004 * Math.sin(k * 2.3), z + Math.sin(a) * q)); } P.push(V(0.012, y + 0.012, z + 0.09), V(0, y + 0.03, z + 0.15), V(0, y + 0.03, z + 0.19)); b.tube(P, 0.0065, 5, { vs: 0.05, ru: 1, cap: 'both' }); b.a('brass').tube(Array.from({ length: 11 }, (_, i) => V(0, y + 0.012 + Math.sin(i / 10 * TAU) * 0.016, z + 0.20 + Math.cos(i / 10 * TAU) * 0.016)), 0.003, 5); }
  // the gash: torn canvas, broken planking, see-through
  const H = HOLE, tc = (H.t0 + H.t1) / 2, sc = (H.s0 + H.s1) / 2, ht = (H.t1 - H.t0) / 2, hs = (H.s1 - H.s0) / 2, N = 40, jag = [], edge = []; for (let k = 0; k < N; k++) { const a = k / N * TAU, c = Math.cos(a), s = Math.sin(a), m = Math.max(Math.abs(c), Math.abs(s)); edge.push([tc + c / m * ht, sc + s / m * hs]); const q = (k % 2 ? r.range(0.42, 0.62) : r.range(0.66, 0.92)) * (0.85 + 0.15 * Math.cos(2 * a)); jag.push([tc + c / m * ht * q * 1.05, sc + s / m * hs * q]); }
  const at = (A, k) => A[((k % N) + N) % N], hp = (q, off) => hull(q[0], -q[1], off); b.part('hole'); b.use('hull', 1); b.grid(N, 2, (u, v, i, j) => hp(j === 2 ? at(jag, i) : j === 1 ? at(edge, i).map((e, k) => lerp(e, at(jag, i)[k], 0.6)) : at(edge, i), j === 2 ? 0.012 : 0), { wrap: true, face: OUT, uv: (u, v, p, i, j) => { const q = j === 2 ? at(jag, i) : at(edge, i); return huv(q[0], -q[1]); }, col: (u, v) => 1 - v * 0.45 });
  b.a('woodL', [0.95, 0.78, 0.58]); b.grid(N, 1, (u, v, i, j) => hp(at(jag, i), j ? 0.03 : 0.011), { wrap: true, flip: false, uv: (u, v) => [u * 0.9, v * 0.2] }); b.use('cedarv', [0.9, 0.82, 0.75]); b.grid(N, 1, (u, v, i, j) => hp(j ? at(jag, i).map((e, k) => e + (k ? 0.012 : 0.004) * Math.sin(i * 2.1)) : at(edge, i), j ? 0.028 : 0.012), { wrap: true, face: INN, uv: (u, v, p, i, j) => { const q = j ? at(jag, i) : at(edge, i); return [-q[1] * 1.05, q[0] * 1.6]; } });
  b.a('woodL', [1.1, 0.9, 0.66]); for (let k = 0; k < 17; k++) { const i = r.int(0, N - 1), p = hp(at(edge, i).map((e, q) => lerp(e, at(jag, i)[q], 0.8)), r.range(0.004, 0.02)), c = hp([tc + r.range(-0.02, 0.02), sc + r.range(-0.05, 0.05)], r.range(-0.01, 0.07)), d = c.sub(p).multiplyScalar(r.range(0.4, 0.85)); b.tube([p.clone().addScaledVector(d, -0.25), p, p.clone().addScaledVector(d, 0.6), p.clone().add(d)], [0.004, 0.0055, 0.004, 0.0006], 4, { sx: 0.45, sy: 1.5 }); }
  b.part('main');
  // birch-bark patch sewn with root and sealed with pitch
  const PR = (a, q) => [tc + Math.cos(a) * ht * 1.62 * q * (1 + 0.05 * Math.sin(a * 5)), sc + 0.01 + Math.sin(a) * hs * 1.55 * q * (1 + 0.04 * Math.sin(a * 3 + 1))]; b.part('patch'); b.a('birch', [1, 0.97, 0.92]); b.grid(28, 5, (u, v) => hp(PR(u * TAU, v), -0.010 + 0.006 * v * v), { wrap: true, face: OUT, uv: (u, v) => [0.5 + Math.cos(u * TAU) * v * 0.48, 0.5 + Math.sin(u * TAU) * v * 0.48] });
  b.a('birchIn', 0.8); b.grid(24, 2, (u, v) => hp(PR(u * TAU, v * 0.92), 0.024), { wrap: true, face: INN, uv: (u, v) => [0.5 + Math.cos(u * TAU) * v * 0.48, 0.5 + Math.sin(u * TAU) * v * 0.48] });
  b.a('pitch', 0.62); { const n = 44; b.tube(Array.from({ length: n + 1 }, (_, i) => hp(PR(i / n * TAU, 1.0), -0.003)), (t, k) => 0.0085 + 0.0045 * Math.sin(k * 1.9) * Math.sin(k * 0.73), 6, {}); for (let i = 0; i < 4; i++) { const q = PR(-0.6 - i * 0.6, 1), p = hp(q, -0.004), e = hp([q[0], q[1] - r.range(0.05, 0.1)], -0.003); b.tube([p, p.clone().lerp(e, 0.6), e], [0.006, 0.004, 0.006], 5, { round: true }); } }
  b.a('root', 0.75); for (let i = 0; i < 20; i++) { const a = (i + 0.5) / 20 * TAU; b.tube([hp(PR(a, 0.80), -0.007), hp(PR(a, 0.92), -0.013), hp(PR(a + 0.05, 1.06), -0.003)], 0.0024, 4, { cap: 'both' }); }
  b.part('main');
  b.part('mask'); b.use('mask', 0); b.grid(nu, 1, (u, v, i, j) => { const p = hull(TI[i], j ? 1 : -1, 0.014); p.y -= 0.014; return p; }, { face: UP }); b.part('main');
  const g = across(0); b.anchor('bow', 0, sheer(0.95), 2.35).anchor('stern', 0, sheer(0.95), -2.35).anchor('gunwaleL', g[0], g[1], 0).anchor('gunwaleR', -g[0], g[1], 0);
  b.colliders.push({ t: 'box', x: 0, y: 0.05, z: 0, hx: 0.42, hy: 0.2, hz: 1.5, ry: 0 }, { t: 'box', x: 0, y: 0.1, z: 1.85, hx: 0.2, hy: 0.24, hz: 0.5, ry: 0 }, { t: 'box', x: 0, y: 0.1, z: -1.85, hx: 0.2, hy: 0.24, hz: 0.5, ry: 0 });
  return b.finish({ ao: { res: 96, rad: 0.34, ground: false, k: 1.0, min: 0.3 } });
}

export function paddle(b) { // blade toward -Y, grip at the top
  const S = [[0.75, 0.0, 0.0], [0.748, 0.022, 0.010], [0.735, 0.040, 0.0135], [0.71, 0.043, 0.014], [0.68, 0.028, 0.0145], [0.645, 0.0165, 0.0145], [0.6, 0.0148, 0.0148], [0.3, 0.0148, 0.0148], [0, 0.0148, 0.0146], [-0.13, 0.0155, 0.0135], [-0.2, 0.024, 0.0115], [-0.27, 0.044, 0.0092], [-0.35, 0.063, 0.0078], [-0.45, 0.076, 0.0066], [-0.55, 0.081, 0.0058], [-0.63, 0.077, 0.0052], [-0.69, 0.063, 0.0047], [-0.73, 0.040, 0.0042], [-0.747, 0.018, 0.0038], [-0.75, 0.0, 0.0]];
  b.use('varnish', [1.15, 0.98, 0.78]); b.grid(14, S.length - 1, (u, v, i, k) => { const a = u * TAU, [y, w, d] = S[k], c = Math.cos(a), s = Math.sin(a), bl = smooth(-0.15, -0.3, y), spine = bl * 0.0055 * Math.exp(-Math.pow(c * 3.2, 2)) * smooth(-0.75, -0.35, y); return V(Math.sign(c) * Math.pow(Math.abs(c), lerp(1, 0.8, bl)) * w, y, Math.sign(s) * (Math.pow(Math.abs(s), lerp(1, 0.9, bl)) * d + spine)); }, { wrap: true, auto: true, uv: (u, v, p) => [p.x * 3 + 0.5 + (p.z > 0 ? 0.3 : 0), p.y * 0.9], col: (u, v, p) => { const w = 1 - 0.35 * smooth(-0.70, -0.75, p.y); return p.y < -0.66 ? [w * 0.8, w * 0.72, w * 0.6] : p.y > 0.05 && p.y < 0.32 ? 0.82 : 1; } });
  b.a('red', 0.9); for (const y of [-0.235]) b.tube([V(0, y + 0.012, 0), V(0, y - 0.012, 0)], 1, 14, { up: V(1, 0, 0), sec: (a) => { const c = Math.cos(a), s = Math.sin(a), w = 0.0355, d = 0.0165; return 1 / Math.hypot(c / w, s / d); }, col: 1 });
  return b.finish({ ao: { ground: false, res: 80, rad: 0.06, k: 0.6 } });
}
