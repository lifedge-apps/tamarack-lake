// Redwall Gorge, northern Australia: a long waterhole under a red sandstone wall, at the end of the dry. The land, the trees and everything that belongs only here.
import { clamp, lerp, smooth, noise, fbm, hash2 } from '../../util.js';
import { ell, segD, pathD, CARD as C } from '../shape.js';

const POI = {
  start:    { x: 58, z: 92, name: 'Sand Landing', note: 'Open sand at the end of the waterhole. This is where the helicopter put me down.' },
  camp:     { x: 94, z: 34, name: 'Paperbark Bank', note: 'High bank under big paperbarks. Shade, and well above the water.' },
  spring:   { x: -66, z: -187, name: 'Fern Spring', note: 'Clean water out of the foot of the rock, all day, every day.' },
  falls:    { x: -98, z: -193, name: 'Shade Falls', note: 'The creek comes over a ledge into a deep pool. The one cool place here.' },
  deep:     { x: -30, z: -26, name: 'Dark Water', rough: 1, note: 'The deep end, right under the wall. Slide marks on the mud. Stay out.' },
  bar:      { x: 52, z: -148, name: 'Stone Bar', note: 'River stones and big gums where the old river comes in. Dry now.' },
  river:    { x: 47, z: 172, name: 'Sand River', note: 'The river has gone under the sand. Dig, and it comes up clean.' },
  gap:      { x: -20, z: 170, name: 'The Break', note: 'The one easy way up through the wall.' },
  overhang: { x: -150, z: 92, name: 'Long Overhang', note: 'A roof of rock with dry sand under it. Shade from noon on.' },
  lookout:  { x: -60, z: -32, name: 'Red Rim', rough: 1, note: 'Edge of the wall. The whole waterhole lies below.' },
  domes:    { x: -262, z: 238, name: 'The Stacks', rough: 1, note: 'Round red hills in bands, one behind the other, with sand between them.' },
  lagoon:   { x: 158, z: 140, name: 'Lily Lagoon', note: 'Shallow and warm, half covered with lilies. Geese.' },
  boab:     { x: 270, z: 64, name: 'The Old Boab', note: 'One fat gray tree standing by itself. You can see it from a long way off.' },
  burnt:    { x: 186, z: 2, name: 'Burnt Ground', note: 'Fire went through not long ago. Green shoots already, and wallabies eating them.' },
  plain:    { x: 262, z: -176, name: 'Anthill Plain', note: 'Red dirt, spinifex, and termite mounds taller than I am.' },
};
const TRAILS = [
  [[60, 84], [70, 62], [82, 46], [94, 34], [98, 8], [86, -22], [74, -58], [70, -96], [62, -128], [50, -146], [28, -152], [2, -150], [-26, -155], [-50, -166], [-66, -176], [-80, -182]],
  [[66, 100], [58, 124], [40, 152], [18, 167], [-6, 170], [-36, 165], [-64, 152], [-92, 142], [-118, 134], [-128, 121], [-136, 108], [-140, 94]],
  [[-122, 128], [-117, 112], [-114, 96], [-111, 80], [-108, 48], [-94, 10], [-76, -30], [-88, -62], [-95, -72], [-94, -88], [-80, -98], [-58, -110], [-40, -128], [-29, -145], [-26, -155]],
  [[94, 34], [124, 24], [152, 12], [186, 2], [226, 30], [262, 56], [246, 96], [212, 116], [170, 122], [136, 96], [110, 60], [94, 34]],
  [[186, 2], [214, -40], [236, -96], [250, -140], [262, -176], [204, -176], [140, -168], [92, -156], [50, -146]],
  [[-118, 134], [-160, 152], [-206, 186], [-246, 222], [-262, 238]],
  [[-76, -30], [-70, -31], [-63, -32]],
];

// ---- lines the land is built on ----
const table = (P) => { // a smooth line through [z, value] pairs, one value for every metre from north to south
  const T = new Float32Array(2049), n = P.length, m = P.map((p, i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(n - 1, i + 1)]; return (b[1] - a[1]) / (b[0] - a[0]); });
  for (let i = 0, k = 0; i < 2049; i++) { const z = clamp(i - 1024, P[0][0], P[n - 1][0]); while (k < n - 2 && z > P[k + 1][0]) k++; const [z0, v0] = P[k], [z1, v1] = P[k + 1], w = z1 - z0, t = (z - z0) / w, t2 = t * t, t3 = t2 * t; T[i] = (2 * t3 - 3 * t2 + 1) * v0 + (t3 - 2 * t2 + t) * w * m[k] + (3 * t2 - 2 * t3) * v1 + (t3 - t2) * w * m[k + 1]; } return T; };
const val = (T, z) => { const u = clamp(z + 1024, 0, 2047.9), i = u | 0; return T[i] + (T[i + 1] - T[i]) * (u - i); };
const along = (V, t) => { const u = clamp(t) * (V.length - 1), i = Math.min(V.length - 2, u | 0); return lerp(V[i], V[i + 1], u - i); };
const FOOT = table([[-1024, -330], [-700, -210], [-512, -130], [-400, -76], [-310, -22], [-235, 4], [-185, 4], [-150, -2], [-118, -8], [-90, -24], [-60, -38], [-22, -44], [20, -41], [58, -27], [92, -8], [122, 6], [150, 4], [180, -10], [235, -46], [300, -98], [380, -146], [470, -190], [620, -250], [1024, -380]]); // the foot of the red wall
const LEAN = FOOT.map((v, i) => { const s = (FOOT[Math.min(2048, i + 3)] - FOOT[Math.max(0, i - 3)]) / 6; return 1 / Math.sqrt(1 + s * s); });
const POOL = [[44, 116], [24, 96], [2, 62], [-13, 22], [-17, -22], [-8, -66], [12, -102], [33, -128]], POOLW = [8, 17, 24, 27, 28, 24, 17, 7]; // the waterhole: its middle line and half its width
const MIDX = table([[-128, 33], [-102, 12], [-66, -8], [-22, -17], [22, -13], [62, 2], [96, 24], [116, 44]]);
const GORGE = [[36, -152], [4, -150], [-26, -154], [-52, -166], [-74, -180], [-96, -190]], GORGEW = [24, 16, 11, 10, 12, 15];
const BREAK = [[24, 166, 2.2], [-6, 170, 2.2], [-36, 165, 10.5], [-64, 152, 18.6], [-92, 142, 26.8], [-118, 134, 34.6], [-128, 121, 35], [-136, 108, 34.7], [-140, 96, 34.4]]; // ways up through the rock: x, z, height
const RISE = [[-122, 128, 34.9], [-118, 114, 34.5], [-115, 104, 34.4]], WEST = [[-118, 134, 34.6], [-134, 141, 37.2], [-150, 148, 39.6], [-166, 156, 41.4]], STAIR = [[-24, -160, 2.4], [-29, -145, 2.4], [-40, -128, 8.2], [-58, -110, 17.5], [-80, -98, 27.4], [-94, -88, 34.2], [-95, -72, 41.3]];
for (const P of [BREAK, RISE, WEST, STAIR]) P.y = P.map((p) => p[2]);
const DOWN = [[42, 106], [51, 134], [45, 172], [52, 212], [84, 262], [96, 322], [72, 386], [66, 452], [92, 545], [60, 760], [120, 1024]], UP = [[31, -120], [44, -150], [68, -188], [76, -236], [60, -294], [72, -354], [106, -422], [98, -522], [140, -720], [60, -1024]]; // the river, now sand
const CREEK = [[-246, -330, 28.4], [-226, -310, 26.4], [-206, -292, 24], [-184, -270, 21.2], [-164, -250, 18.6], [-146, -230, 16], [-130, -214, 13.6], [-119, -204, 11.8], [-115.6, -201.2, 11.2], [-115.2, -200.9, 10.5], [-114.8, -200.6, 9.6], [-114.4, -200.3, 8.7], [-114, -200, 7.8], [-113.6, -199.7, 6.9], [-113.2, -199.4, 6], [-112.8, -199.1, 5.1], [-112.4, -198.8, 4.2], [-112, -198.5, 3.3], [-111.6, -198.2, 2.4], [-111.2, -197.9, 1.5], [-110.8, -197.6, .7], [-109.6, -196.8, .06], [-104, -194, 0]];
const TRICKLE = [[49, 130, .5], [50, 146, .5], [42, 166, .49], [47, 188, .48], [50, 212, .47], [66, 240, .46], [88, 268, .45], [92, 298, .44], [98, 326, .43], [84, 356, .42], [70, 390, .41], [70, 424, .4], [64, 452, .39], [76, 500, .38], [94, 548, .37]];
const RILL = [[-65, -196, 2.6], [-66, -191, 1.5], [-69, -188, .95], [-75, -187, .5], [-82, -188, .22], [-88, -189, .06], [-92, -190, 0]]; // from the spring to the pool below the falls

// ---- rock ----
const WALL = table([[-1024, 30], [-512, 31], [-300, 27], [-160, 26.5], [-112, 32], [-66, 38.6], [-20, 40], [28, 38], [78, 33], [128, 30], [210, 30], [330, 34], [512, 31], [1024, 30]]); // how high it stands, from north to south
let qx = NaN, qz = NaN, qe = 0, qm = 0;
function rockE(x, z) { // metres into the rock from the foot of the nearest wall; negative out on the flats
  if (x === qx && z === qz) return qe; qx = x; qz = z; let e = (val(FOOT, z) - x) * val(LEAN, z); qm = e;
  if (e > -40 && e < 70) { e += noise(x * 0.019 + 5, z * 0.019) * 13 + noise(x * 0.06, z * 0.06 + 9) * 4.4 + noise(x * 0.21, z * 0.21) * 0.8;
    if (e > -8 && e < 34) { const c = 21, j = Math.round(z / c); for (let i = j - 1; i <= j + 1; i++) { const s = hash2(i, 71); if (s < 0.42) continue; const at = (i + 0.7 * (hash2(i, 72) - 0.5)) * c + e * (hash2(i, 74) - 0.5) * 0.9, w = 1.3 + 3.4 * hash2(i, 73), D = 3 + 17 * (s - 0.42), q = Math.abs(z - at); if (q < w + 2) e -= D * smooth(w + 2, w * 0.35, q) * smooth(-6, 1, e) * (1 - smooth(D, D + 9, e)); } } /* clefts, some deep, some hardly begun */ }
  if (x > -300 && x < 60 && z > -360 && z < 20) { const g = pathD(x, z, GORGE) - along(GORGEW, pathD.t) + noise(x * 0.05, z * 0.05 + 30) * 4 + noise(x * 0.13, z * 0.13 + 4) * 1.6; if (g < e) e = g; }
  return (qe = e);
}
let topE = 0;
function cliff(e, x, z) { // walls with ledges between them; the ledges come and go along the face, the beds of rock stay level
  const H = val(WALL, z), k = x < -20 && z < -135 ? 0.4 : 1; let y = 0, p = 0, low = 0;
  for (let i = 1; i < 6 && low < H; i++) { const top = i * 9.9 > H - 4.5 ? H : i * 9.9, q = e + noise(x * 0.14 + i * 9, z * 0.14) * 1.1; y += (top - low) * smooth(p, p + 2.2, q); p += 2.2; low = top; let l = (3.6 + 17 * noise(z * 0.019 + i * 13.7, x * 0.007 + i)) * k; if (l > 2.6 * k && low < H) { y += 0.8 * smooth(p, p + l, e); p += l; } if (e < p - 3) break; }
  topE = p; return y + 2.6 * smooth(p - 1, p + 44, e);
}
const JO = [[Math.cos(0.32), Math.sin(0.32), 45], [Math.cos(1.77), Math.sin(1.77), 63]];
function joint(x, z) { // cracks across the top of the rock, a metre deep and full of sand, running in two directions; 0..1
  let g = 0; const b = noise(x * 0.016, z * 0.016 + 140) * 14; for (let k = 0; k < 2; k++) { const [c, s, sp] = JO[k], u = (x * c + z * s + b) / sp, v = z * c - x * s, i0 = Math.floor(u); for (let i = i0; i < i0 + 2; i++) { const d = Math.abs(u - i - 0.44 * (hash2(i, 80 + k) - 0.5)) * sp, w = 1.4 + 2.4 * hash2(i, 90 + k); if (d > w + 1.6) continue; const on = smooth(-0.08, 0.14, noise(v * 0.011 + i * 9.1, k * 31 + i * 3.3)); g = Math.max(g, on * smooth(w + 1.6, w * 0.3, d)); } } return g;
}
const TOP = [[-166, 156], [-150, 148], [-118, 134], [-117, 112], [-114, 96], [-111, 80], [-108, 48], [-94, 10], [-76, -30], [-88, -62], [-95, -72], [-94, -88]];
function tableland(x, z) { // on top: bare slabs, sandy cracks, low blocks and a second step further in
  let h = fbm(x * 0.0095 + 40, z * 0.0095, 3) * 4.2 + noise(x * 0.07, z * 0.07) * 0.5; const way = x > -180 && z < 170 && z > -120 ? smooth(3, 13, pathD(x, z, TOP)) : 1;
  h += (1.7 * smooth(0.13, 0.24, noise(x * 0.034, z * 0.034 + 77)) + 1.3 * smooth(0.2, 0.3, noise(x * 0.052 + 9, z * 0.052 + 177)) - 1.15 * joint(x, z)) * way; const e2 = qm - 104 + noise(x * 0.017, z * 0.017 + 50) * 34 + noise(x * 0.07, z * 0.07) * 4; if (e2 > 0) h += 6.4 * smooth(0, 2.4, e2) + 2.4 * smooth(2, 40, e2);
  return h;
}
const stackR = 124, SX = -334, SZ = 266;
function stacks(x, z) { // round banded hills with sand between them
  const q = Math.hypot(x - SX, (z - SZ) * 0.9); if (q > stackR + 44) return -1; let best = 0;
  for (let k = 0; k < 2; k++) { const c = k ? 33 : 57, X = x + (k ? 0.36 : 0.2) * z, Z = z - 0.27 * x, ci = Math.floor(X / c), cj = Math.floor(Z / c); for (let j = cj - 1; j <= cj + 1; j++) for (let i = ci - 1; i <= ci + 1; i++) { const u = k * 40, a = hash2(i + u, j), b = hash2(i + 50 + u, j - 9); if (hash2(i + u, j + 77) < (k ? 0.42 : 0.12)) continue; const X0 = (i + a) * c, Z0 = (j + b) * c, m = 1 + (k ? 0.36 : 0.2) * 0.27, cx = (X0 - (k ? 0.36 : 0.2) * Z0) / m, cz = Z0 + 0.27 * cx, far = Math.hypot(cx - SX, (cz - SZ) * 0.9); if (far > stackR) continue;
      const s = hash2(i + u, j + 31), R = k ? 8 + 7 * s : 17 + 13 * s, H = (k ? 6 + 9 * s : 15 + 17 * s) * smooth(stackR + 26, stackR - 60, far), an = hash2(i, j + 5 + u) * 3, dx = x - cx, dz = z - cz, ex = dx * Math.cos(an) + dz * Math.sin(an), ez = (dz * Math.cos(an) - dx * Math.sin(an)) * 1.28, t = Math.sqrt(ex * ex + ez * ez) / R + noise(x * 0.11, z * 0.11) * 0.09; if (t < 1) best = Math.max(best, H * Math.pow(1 - Math.pow(t, 2.6), 0.62)); } }
  if (best > 0) { const st = 2.7, g = (best + noise(x * 0.05, z * 0.05) * 1.2) / st, f = g - Math.floor(g); best += 0.7 * (smooth(0.38, 0.6, f) - f) * st * smooth(0, 3, best); } return best;
}

// ---- water ----
const pool = (x, z) => { const q = pathD(x, z, POOL); return q - along(POOLW, pathD.t); };
const lagoon = (x, z) => ell(x, z, 208, 158, 45, 25, 0.42) + noise(x * 0.05, z * 0.05 + 21) * 5 + noise(x * 0.17, z * 0.17) * 1.4;
const plunge = (x, z) => ell(x, z, -99, -192, 13.5, 9.5, 0.5) + noise(x * 0.2, z * 0.2 + 8) * 1.2;
const river = (x, z) => { const a = pathD(x, z, DOWN) - 9.6, b = pathD(x, z, UP) - 7.6; return Math.min(a, b) + noise(x * 0.045, z * 0.045 + 15) * 2.4 + noise(x * 0.16, z * 0.16) * 0.8; }; // negative on the river sand
function sdf(x, z) { // negative inside the water
  const e = rockE(x, z); let d = pool(x, z); if (d < 60) d += noise(x * 0.024, z * 0.024 + 7) * 5 + noise(x * 0.075 + 31, z * 0.075) * 1.9 + noise(x * 0.23, z * 0.23 + 3) * 0.6; d = Math.max(d, e);
  if (x < -40 && z < -120) d = Math.min(d, Math.max(plunge(x, z), e)); if (x > 60) d = Math.min(d, lagoon(x, z)); return d;
}
const wet = (x, z) => (x < 110 ? 0 : smooth(20, 6, lagoon(x, z))); // soft ground round the lagoon
const plain = (x, z) => { const q = Math.sqrt((x - 284) ** 2 * 0.72 + (z + 196) ** 2); return q > 210 ? 0 : smooth(168, 110, q + noise(x * 0.018 + 12, z * 0.018) * 40); };
const burnt = (x, z) => { const q = Math.sqrt((x - 190) ** 2 + (z - 4) ** 2 * 1.3); return q > 80 ? 0 : smooth(50, 40, q + noise(x * 0.05, z * 0.05 + 44) * 16); };
const KOPJES = [[272, -38, 30, 12, 0.6], [352, -268, 27, 11, 0.2], [402, 92, 36, 17, 1.1], [146, -272, 30, 13, 0.4], [252, 304, 40, 18, 0.9], [360, 226, 22, 8, 0.3], [176, 402, 32, 13, 0.1], [440, -110, 34, 15, 0.8]]; // heaps of red rock standing on the plain: x, z, size, height, which way they lie
const heap = (x, z) => { let b = -1; for (const [cx, cz, r, , a] of KOPJES) { const dx = x - cx, dz = z - cz; if (dx * dx + dz * dz > 3200) continue; const u = dx * Math.cos(a) + dz * Math.sin(a), v = (dz * Math.cos(a) - dx * Math.sin(a)) * 1.55, q = 1 - Math.sqrt(u * u + v * v) / r + noise(x * 0.055, z * 0.055 + cx) * 0.42 + noise(x * 0.16, z * 0.16 + cz) * 0.12; if (q > b) { b = q; heap.H = KOPJES.find((k) => k[0] === cx)[3]; } } return b; };
const rock = (x, z) => { const a = smooth(-5, 3, rockE(x, z)); return a > 0 || x < 90 ? a : smooth(-0.12, 0.06, heap(x, z)); };

// ---- heights ----
function flats(x, z, d) { // valley floor, old river banks and the plain
  let t = 3.9 + 2.4 * smooth(70, 340, x) + fbm(x * 0.006 + 3, z * 0.006, 3) * 2.4 + fbm(x * 0.03, z * 0.03 + 8, 3) * 0.6 + noise(x * 0.19, z * 0.19) * 0.09;
  if (x > 90) { const q = heap(x, z); if (q > 0) { const H = heap.H; let y = H * (1 - (1 - Math.min(1, q)) ** 2.3); const st = 3.1, g = (y + noise(x * 0.05, z * 0.05) * 2.2) / st, f = g - Math.floor(g); y += 0.8 * (smooth(0.36, 0.6, f) - f) * st * smooth(0, 1.5, y); t += Math.max(0, y); } }
  if (x > 90) { const l = lagoon(x, z); if (l < 90) { t = lerp(Math.min(t, 0.12 + 0.034 * Math.max(l, 0)), t, smooth(16, 78, l)); } const s = Math.min(segD(x, z, 176, 172, 148, 208), segD(x, z, 148, 208, 98, 258)); if (s < 40) t = lerp(Math.min(t, 1.5), t, smooth(8, 34, s)); }
  const beach = smooth(-34, -14, z) * smooth(122, 104, z), a = 0.045 * d, b = 0.1 * Math.min(d, 9); let h = d < 60 ? lerp(lerp(b, a, beach), t, smooth(lerp(5, 23, beach), lerp(19, 40, beach), d)) : t;
  const q = river(x, z); if (q < 16) { const bed = (0.63 + noise(x * 0.31, z * 0.31) * 0.05 + noise(x * 0.06, z * 0.06) * 0.1) * smooth(-1, 11, d); h = lerp(Math.min(bed, h), h, smooth(-1, 9 + 5 * noise(x * 0.02, z * 0.02 + 3), q)); }
  return h;
}
const ramp = (h, x, z, P, w) => { const q = pathD(x, z, P); if (q > 34) return h; const f = along(P.y, pathD.t), s = Math.max(0, q - w + noise(x * 0.12, z * 0.12) * 1.8); return Math.min(h, f + s * 2.1 + noise(x * 0.3, z * 0.3) * 0.12); };
function height(x, z, d) {
  const e = rockE(x, z), r = Math.sqrt(x * x + z * z); let h = flats(x, z, d);
  if (e > -11) { const tal = 2.8 * smooth(-10, 1, e) * smooth(-0.05, 0.3, noise(x * 0.06, z * 0.06 + 33)) * smooth(0, 6, d); h += tal * (1 - smooth(0, 3, e)); }
  if (e > 0) { let y = cliff(e, x, z); if (e > topE) y += tableland(x, z) * smooth(topE, topE + 26, e); if (x < -170 && z > 100) { const s = stacks(x, z); if (s >= 0) { const q = Math.hypot(x - SX, (z - SZ) * 0.9); y = lerp(33, y, smooth(stackR - 10, stackR + 30, q)) + s; } }
    if (x < -84 && x > -340 && z < -150 && z > -420) { const q = pathD(x, z, CREEKLINE), f = along(CREEKY, pathD.t) + 0.35; y = Math.min(y, f + Math.max(0, q - 3.4 + noise(x * 0.09, z * 0.09) * 2) * 0.62); }
    h = Math.max(h, y); }
  if (x < 30 && x > -200 && z > 60 && z < 210) { h = ramp(h, x, z, BREAK, 4.6); if (x < -80) h = ramp(ramp(h, x, z, RISE, 2.6), x, z, WEST, 3); } if (x < -10 && x > -130 && z < -50 && z > -176) h = ramp(h, x, z, STAIR, 3.2);
  if (r > 600) { const m = fbm(x * 0.00082 + 2.1, z * 0.00082 - 4, 4) + 0.05 * smooth(200, -900, x), k = smooth(660, 1300, r), H = 120 + 130 * noise(x * 0.0007 + 3, z * 0.0007 + 9); h += k * (H * 0.5 * smooth(-0.07, 0.085, m) + H * 0.5 * smooth(0.082, 0.112, m) + 10 * noise(x * 0.004, z * 0.004)); } /* flat-topped ranges a long way off */
  return h;
}
const HEAD = [[-296, -372, 40], [-270, -350, 33], ...CREEK.slice(0, 9)], CREEKLINE = HEAD.map((p) => [p[0], p[1]]), CREEKY = HEAD.map((p) => p[2]); // the little valley the creek runs in, up to where it comes out of the rock
function bed(x, z, d) {
  const s = -d; if (x > 110) return -1.35 * (1 - Math.exp(-s / 7)) + noise(x * 0.12, z * 0.12) * 0.16 * smooth(2, 8, s); if (x < -70 && z < -150) return -3 * (1 - Math.exp(-s / 2.6));
  const wall = smooth(4, -13, x - val(MIDX, z)), long = lerp(0.42, 1, smooth(104, 30, z) * smooth(-122, -84, z)); return -lerp(0.05 * Math.min(s, 8) + 5.2 * (1 - Math.exp(-Math.max(s - 7, 0) / 10)), 8.6 * (1 - Math.exp(-s / 5.5)), wall) * long + noise(x * 0.09, z * 0.09) * 0.3 * smooth(6, 20, s);
}
const OV = { x: -150, z: 92, a: -0.12, y: 34.4 }; // the overhang: middle of its floor, the way it faces (0 = east, turning south), floor height
function shape(x, z, d, y) {
  const dx = x - OV.x, dz = z - OV.z; if (dx * dx + dz * dz < 900) { const ca = Math.cos(OV.a), sa = Math.sin(OV.a), out = dx * ca + dz * sa, side = -dx * sa + dz * ca, m = smooth(27, 17, Math.sqrt(dx * dx * 1.1 + dz * dz * 0.8)); if (m > 0) { /* out = towards the open side */
      const w = noise(side * 0.2 + 3, out * 0.2) * 0.8, back = -out - 2.9 + w * 0.5, edge = Math.abs(side) - 5 + w; let t = OV.y + noise(x * 0.4, z * 0.4) * 0.04; const wall = Math.max(back, edge + Math.max(0, out - 2.4) * 0.0); if (out < 3.4 + w) { if (wall > 0) t += 3 * smooth(0, 1.3, wall); } else t -= 0.05 * (out - 3.4); if (back > 5) t += 3.4 * smooth(5, 8, back + w); y = lerp(y, t, m); } }
  return y;
}
// trees that must stand exactly where they stand: the cell of the planting grid (row * 1000 + column), kind, height
const KEY = new Map([
  [140190, [13, 12.6]], /* the old boab */
  [131145, [6, 16.5]], [134145, [6, 14.5]], [135147, [7, 11]], [135149, [6, 15.5]], [131149, [6, 13.5]], [130146, [7, 10.5]], [133150, [7, 9.5]], [133143, [6, 13]], /* round the camp */
  [118110, [2, 6.4]], [114110, [1, 8.5]], /* on the rim */
  [75102, [19, 10.5]], [81101, [19, 9]], [77104, [6, 13]], [80104, [7, 8]], [74103, [19, 7.5]], /* at the falls */
  [158163, [8, 6.5]], [161164, [11, 5.2]], [160163, [12, 3]], /* at the lagoon */
]), KEYS = [];
const cellOf = (x, z) => Math.floor((z + 512) / 4.1) * 1000 + Math.floor((x + 512) / 4.1); for (const k of KEY.keys()) KEYS.push([-512 + (k % 1000 + 0.5) * 4.1, -512 + (Math.floor(k / 1000) + 0.5) * 4.1]);
// how thickly trees stand at a spot, 0 to 1. c = {x, z, d: distance to the lake, h, bog, bar, mea, rk, sl: slope}
const pd = (c, p, a, b) => smooth(a, b, Math.hypot(c.x - p.x, c.z - p.z));
const gorge = (x, z) => (x > 6 || x < -140 || z > -128 || z < -250 ? 0 : smooth(9, -3, pathD(x, z, GORGE) - along(GORGEW, pathD.t)));
const onTop = (x, z, h) => (h > 15 && rockE(x, z) > 10 ? 1 : 0);
function density(c) {
  const { x, z, d, h } = c; if (KEY.has(cellOf(x, z))) return 1; for (const [a, b] of KEYS) if (Math.abs(x - a) < 6 && Math.abs(z - b) < 6) return 0;
  const q = river(x, z), big = noise(x * 0.012, z * 0.012 + 20), few = noise(x * 0.045, z * 0.045 + 90); let den = 0.4 + 0.75 * big + 0.34 * few; // open woodland with gaps
  if (c.rk > 0.3) { den = onTop(x, z, h) ? 0.035 + 0.3 * joint(x, z) + 0.07 * smooth(0, 0.3, big) : 0.035 + 0.1 * smooth(0.3, 0.05, c.sl); if (x < -200 && z > 130 && Math.hypot(x - SX, (z - SZ) * 0.9) < stackR + 30) den = h > 39 ? 0.004 : 0.09; }
  else { const bank = smooth(30, 6, q) * smooth(-1.5, 2.5, q); den = lerp(den, 0.5 + 0.5 * few, bank); den = lerp(den, 0.5 + 0.6 * few, smooth(34, 12, d) * (d > 90 ? 0 : 1) * (x > 110 ? 0.75 : 1)); den *= 1 - 0.9 * c.bar; den *= 1 - 0.55 * c.mea; if (q < -1) den = 0.012; }
  const g = gorge(x, z); if (g > 0) den = lerp(den, c.rk > 0.6 && c.sl > 0.3 ? 0.08 : 0.42, g);
  const beach = smooth(-30, -8, z) * smooth(128, 116, z) * smooth(13, 9, d) * (x < 90 ? 1 : 0); den *= 1 - 0.94 * beach;
  den *= smooth(1, 3.5, d + noise(x * 0.1, z * 0.1) * 3) * smooth(0.5, 0.3, c.sl) * pd(c, POI.start, 22, 31) * pd(c, POI.camp, 9, 15) * pd(c, POI.lookout, 5, 12) * pd(c, POI.overhang, 7, 13) * pd(c, POI.plain, 8, 20) * pd(c, POI.boab, 26, 60) * pd(c, POI.gap, 3, 7);
  return Math.max(0, den);
}
function mix(w, c) { // which trees: a weight for each of the twenty kinds
  const { x, z, d, h, bog, bar, mea, rk } = c, own = KEY.get(cellOf(x, z)); if (own) { w[own[0]] = 1; return; }
  const q = river(x, z), a = noise(x * 0.011 + 70, z * 0.011), b = noise(x * 0.016, z * 0.016 + 300);
  if (rk > 0.3) { const g = gorge(x, z); if (g > 0.3) { w[19] = 1.6; w[6] = 1; w[7] = 0.8; w[9] = 0.4; w[12] = 0.3; w[2] = 0.2; return; } if (onTop(x, z, h)) { w[2] = 2.2; w[1] = 0.7; w[5] = 0.5; w[15] = 0.9; w[16] = 0.7; w[14] = 0.05; w[17] = 0.25; w[3] = 0.35; } else { w[2] = 1.5; w[15] = 0.6; w[19] = 0.35; } return; }
  w[0] = 0.55 + smooth(-0.05, 0.3, a) * 1.6; w[1] = 0.6 + smooth(-0.05, 0.3, a) * 0.8; w[2] = 0.12; w[3] = 1.0 + smooth(0, 0.3, b) * 1.5; w[4] = 1.1 + smooth(0, -0.3, b) * 1.1; w[5] = 0.9 + smooth(0, -0.3, a) * 1.1; w[15] = 0.55; w[16] = 0.5; w[17] = 0.3; w[18] = 0.25; w[13] = 0.012; w[14] = 0.03;
  if (bar > 0) { for (let n = 0; n < 20; n++) w[n] *= 1 - 0.8 * bar; w[0] += 0.8 * bar; w[1] += 1.4 * bar; w[2] += 0.6 * bar; w[15] += 0.8 * bar; w[16] += 0.5 * bar; w[17] += 0.35 * bar; w[14] += 0.05 * bar; }
  if (mea > 0) { for (let n = 0; n < 20; n++) w[n] *= 1 - 0.7 * mea; w[18] += 2.6 * mea; w[17] += 0.5 * mea; w[1] += 0.3 * mea; w[5] += 0.3 * mea; }
  const river1 = smooth(26, 4, q); if (river1 > 0) { for (let n = 0; n < 20; n++) w[n] *= 1 - 0.85 * river1; w[9] += 1.8 * river1; w[10] += 1.7 * river1; w[7] += 0.7 * river1; w[11] += 0.45 * river1; w[16] += 0.25 * river1; }
  const near = smooth(32, 12, d); if (near > 0 && x < 110) { for (let n = 0; n < 20; n++) w[n] *= 1 - 0.9 * near; w[6] += 2 * near; w[7] += 1.7 * near; w[8] += 1.2 * smooth(14, 5, d); w[11] += 1.1 * smooth(22, 8, d); w[12] += 0.9 * smooth(20, 8, d); w[9] += 0.5 * near; }
  if (near > 0 && x >= 110) { for (let n = 0; n < 20; n++) w[n] *= 1 - 0.9 * near; w[11] += 1.7 * near; w[12] += 1.5 * near; w[7] += 1.1 * near; w[8] += 0.5 * near; w[10] += 0.25 * near; }
  const g = gorge(x, z); if (g > 0) { for (let n = 0; n < 20; n++) w[n] *= 1 - 0.95 * g; w[19] += 1.5 * g; w[6] += 1.4 * g; w[7] += 0.9 * g; w[9] += 0.6 * g; w[12] += 0.35 * g; }
}
const grow = (c, t, ht) => KEY.get(cellOf(c.x, c.z))?.[1] ?? ht * (c.bar > 0.5 && t < 3 ? 0.86 : 1) * (c.rk > 0.5 && t !== 19 ? 0.74 : 1);
const leans = (t, d) => t >= 6 && t <= 8;
function farTree(r, x, z, y) { // trees beyond the edge of the map: thin woodland, almost none on the ranges
  const u = r(), v = r(); if (y > 26 || u < 0.42) return -1; return v < 0.24 ? 0 : v < 0.36 ? 1 : v < 0.62 ? 3 : v < 0.8 ? 4 : v < 0.95 ? 5 : 9; }

// ---- ground ----
const flat = (x, z, n1) => (x < 20 || x > 100 || z < 50 || z > 130 ? 0 : smooth(28, 18, Math.hypot(x - POI.start.x, z - POI.start.z) + n1 * 9)); // the bare sand of the landing
function paint(w, c) { // red soil and its litter, gum leaves, ash, red earth, sand, river stones, rock, dry grass
  const { x, z, y, d, sl, n1, n2, n3, can, bl, under, bog, bar, mea, rk } = c; for (let k = 0; k < 8; k++) w[k] = 0;
  const q = x > -10 ? river(x, z) : 99, face = smooth(0.17, 0.34, sl), sandy = smooth(1.6, -1.2, q + n3);
  if (under > 0) { const e = x < 110 ? smooth(0.7, 3.2, under) : 0.5; w[4] = 1.1 * (1 - e); w[2] = 0.5 * e; w[5] = 0.5 * e; w[6] = rk; return; }
  if (rk < 0.98) { const s = 1 - rk;
    w[0] = (0.85 + 0.5 * n1 + 0.6 * n2) * s; w[1] = s * (0.95 * smooth(0.15, 0.6, can) + 0.45 * bl * smooth(-0.2, 0.3, n2)); w[3] = s * (0.35 + 0.9 * smooth(0, 0.35, n1) + 0.5 * n2); w[7] = s * (0.55 + 0.7 * smooth(-0.1, 0.3, noise(x * 0.031 + 5, z * 0.031)) + 0.6 * n3) * smooth(0.6, 0.2, can);
    if (bar > 0) { w[0] *= 1 - 0.7 * bar; w[1] *= 1 - 0.5 * bar; w[7] *= 1 - 0.82 * bar; w[3] += 1.1 * bar; w[5] += bar * 0.75 * smooth(0.08, 0.3, noise(x * 0.04 + 60, z * 0.04) + 0.3 * n2); }
    if (mea > 0) { const p = mea * smooth(-0.28, 0.1, n1 + 0.6 * n2); w[2] += 1.5 * p; w[7] *= 1 - 0.9 * mea; w[0] *= 1 - 0.55 * mea; w[1] *= 1 - 0.75 * mea; w[3] += 0.3 * mea; }
    if (bog > 0) { w[7] += 1.1 * bog; w[0] *= 1 - 0.6 * bog; w[3] *= 1 - 0.8 * bog; w[2] += 0.5 * bog * smooth(6, 1, d); }
    const beach = smooth(-40, -18, z) * smooth(140, 124, z) * (x < 100 ? 1 : 0), b = Math.max(sandy, smooth(lerp(3, 17, beach), lerp(1, 10, beach), d + n1 * 5 + n3) * (x < 110 ? 1 : 0.35), flat(x, z, n1)); if (b > 0) { for (const k of [0, 1, 2, 3, 7]) w[k] *= 1 - 0.95 * b; w[1] += 0.35 * b * smooth(0.3, 0.8, can); w[4] += 1.5 * b; const st = Math.max(smooth(34, 12, Math.hypot(x - 52, (z + 160) * 0.7)), 0.75 * smooth(0.12, 0.3, noise(x * 0.05 + 8, z * 0.03))) * sandy; w[5] += 2 * st * smooth(-0.3, 0.2, n2 + 0.5 * n3); w[4] *= 1 - 0.75 * st; } }
  if (rk > 0) { const top = onTop(x, z, y), g = gorge(x, z), s = noise(z * 0.33 + 7, x * 0.05), v = noise(z * 0.12 + x * 0.03, 33); let hol = top ? Math.max(joint(x, z), smooth(0.08, 0.26, noise(x * 0.05 + 3, z * 0.05 + 111) + 0.25 * n2)) : smooth(0.1, 0.3, n1 + 0.3) * 0.7; hol *= smooth(0.12, 0.05, sl);
    w[6] += rk * (1.9 * face + (1 - face) * lerp(1.5, 0.25, hol)); w[0] += rk * hol * 0.9; w[3] += rk * hol * (0.5 + n2); w[7] += rk * hol * 0.35 * smooth(0, 0.3, n2); w[1] += rk * smooth(0.2, 0.6, can) * 0.7 * (1 - face);
    const f = rk * face; if (f > 0) { for (let k = 0; k < 8; k++) if (k !== 6) w[k] *= 1 - 0.97 * f; w[6] = Math.max(w[6], 1.9 * f); } /* the wall is all rock: its beds, rain stains and flood line come from look.strata */ if (g > 0) w[2] += g * 0.35 * rk * (1 - 0.6 * f); }
}
function cover(o, k4, c) { // grass, ferns, spinifex, fallen leaves and small plants; 0 to 255 each
  const { x, z, d, sl, n1, n2, n3, can, bl, land, clr, pads, bog, bar, mea, rk } = c, q = x > -10 ? river(x, z) : 99, ok = land * clr * smooth(0.3, 0.16, sl), sand = Math.max(smooth(2.2, 0, q), x < 100 ? smooth(15, 9, d + n1 * 5) * smooth(-40, -18, z) * smooth(140, 124, z) : 0, flat(x, z, n1)), pat = noise(x * 0.031 + 5, z * 0.031);
  const g = gorge(x, z), top = rk > 0.5 ? 1 : 0, hol = top ? Math.max(joint(x, z), smooth(0.08, 0.26, noise(x * 0.05 + 3, z * 0.05 + 111) + 0.25 * n2)) : 1;
  let grass = (0.26 + 0.95 * smooth(-0.12, 0.28, pat) + 0.65 * n2) * lerp(1, 0.55, smooth(0.4, 0.8, can)) * (1 - 0.88 * bar) * (1 - 0.93 * mea) * (1 - 0.97 * sand); if (top) grass = 0.4 * hol * smooth(-0.1, 0.3, n2); if (bog > 0) grass = lerp(grass, 0.95, bog); grass *= 1 - 0.6 * g;
  let fern = g * smooth(0.02, 0.3, 0.2 + n2 + 0.4 * smooth(26, 8, Math.hypot(x + 92, z + 190))) * 0.95; let spin = (0.85 * bar * smooth(-0.3, 0.15, n1 + 0.5 * n3) + top * (1 - g) * (0.16 + 0.55 * hol * smooth(-0.2, 0.2, n1)) + (1 - bar) * (1 - top) * 0.14 * smooth(0.05, 0.3, n1)) * (1 - 0.9 * mea) * (1 - sand) * (1 - bog) * (1 - g);
  let small = 0.34 * smooth(0.1, 0.5, bl) + 0.25 * smooth(0, 0.3, n2) + 1.3 * mea * smooth(-0.35, 0.1, n2) + 0.5 * g + 0.5 * bog;
  o[k4] = 235 * clamp(grass) * ok * lerp(0.3, 1, pads); o[k4 + 1] = 250 * clamp(fern) * ok; o[k4 + 2] = 250 * clamp(spin) * ok * pads; o[k4 + 3] = 255 * clamp(small) * ok * (1 - 0.8 * sand);
}
const farColor = (x, z, y, ny) => { const v = 0.5 + noise(x * 0.004, z * 0.004); if (ny < 0.82) { const k = smooth(0.82, 0.6, ny); return [lerp(0.20, 0.36, k), lerp(0.125, 0.135, k), lerp(0.05, 0.066, k)]; } return y > 60 ? [0.24, 0.15, 0.065] : [lerp(0.15, 0.24, v), lerp(0.125, 0.17, v), lerp(0.045, 0.07, v)]; };

export default {
  id: 'australia', name: 'Australia', lake: 'Redwall Waterhole',
  sky: { lat: -14.5, doy: 274, noon: 12.75, moon: 0.13 },
  look: {
    shade: true, cards: 'cards_au', moss: 0, leafA: [1.15, 0.98, 0.78], leafB: [1.3, 1.14, 0.95], grass: [1.08, 0.98, 0.82], rock: [3.3, 1.75, 1.35], strata: [1.9, 1, 0.8, 2.2], /* steep rock lies in beds: thickness in metres, strength of the tones, rain stains, height of the flood line */ log: [2.6, 2.7, 3.1],
    /* red soil with litter, gum leaves, ash, red earth, pale sand, river stones, red sandstone, straw */
    ground: [[2.05, 0.82, 0.33, 0.86, 1.12], [1.42, 1.02, 0.66, 0.7, 1.1], [1.05, 0.97, 0.9, 0.95, 0.17], [2.0, 0.74, 0.3, 0.9, 5.4], [1.22, 1.0, 0.72, 0.6, 2.3], [1.42, 0.92, 0.66, 0.4, 1.12], [2.2, 0.86, 0.4, 0.94, 1.12], [1.42, 1.0, 0.44, 0.65, 1.5]],
    /* bloodwood, dead grey wood and boab, river gum, paperbark, ghost gum, stringybark */
    bark: [[1.25, 0.92, 0.72, 0.8, 0.95], [1.12, 0.98, 0.9, 0.8, 2.3], [1.12, 1.0, 0.84, 0.8, 3.3], [1.16, 1.0, 0.8, 0.7, 0.82], [1.06, 1.0, 0.93, 0.85, 1.75], [1.3, 0.96, 0.72, 0.8, 2.1]],
    water: { absorb: [0.95, 0.46, 0.85], scatter: [0.014, 0.030, 0.014] }, far: { around: 360, steps: [1.03, 1.05], slope: 1, grain: 0.4, bump: 1.4 },
    cover: { dry: [[0.63, 0.52, 0.30], [0.51, 0.41, 0.22]], green: [[0.27, 0.30, 0.09], [0.36, 0.35, 0.12]], greens: [0.55, -0.04], grassSize: [0.74, 1.3, 1, 0], sedgeSize: [0.82, 0.8, 0.95, 0], shrubSize: [0.62, 0.62], litter: [[0.46, 0.30, 0.15], [0.55, 0.42, 0.26], [0.40, 0.20, 0.09], [0.30, 0.24, 0.17]], leaf: [0.36, 0.6], fern: [0.9, 1.05, 0.7], weed: [1.5, 1.75, 0.8] },
  },
  land: { POI, trails: TRAILS, streams: [{ path: CREEK, w: [0.7, 1.5], R: 9, bank: 0.13, draw: [1.0, 2.2, 0], wiggle: 0, rocks: 0 }, { path: TRICKLE, w: [0.8, 1.1], R: 6, bank: 0.12, draw: [0.5, 2, 0, 16], rocks: 0 }, { path: RILL, w: [0.45, 0.7], R: 4, bank: 0.2, draw: [0.6, 1.0, 0], wiggle: 0.3, rocks: 0 }, { path: CREEK.slice(0, 7), w: [0.7, 1.0], R: 9, bank: 0.13, wiggle: 0 }], pads: [['start', 14, 1.5], ['camp', 11, 4.4], ['lookout', 5], ['plain', 8], ['burnt', 6]], open: ['camp', 'start', 'lookout'], sticks: [['camp', 14, 16], ['start', 8, 18]], sdf, bog: wet, barren: plain, meadow: burnt, rock, height, bed, shape, density, mix, grow, leans, farTree, paint, cover, farColor, river },
  trees: [ // twenty kinds; the leaf numbers are cells of the sheet: 0-2 gum, 3 paperbark, 4 bloodwood, 5 pandanus, 6 dead, 7 bare, 8 boab, 9 wattle, 10 fig, 11 frond, 12 young shoots
    { n: 'Ghost gum', h: [12, 18], cr: 0.29, sp: 2.6, r: 0.0125, con: 0, can: 0.42, leafy: 1, perch: 1, gives: 'bough', host: 'hard', f: 'hardwood', o: { seed: 61, H: 15, R: 0.0135, bark: 'aspen', bs: 0.9, fork: 0.36, limbs: 9, subs: 4, el0: 0.45, el1: 0.95, up: 0, cr: 0.3, ch: 0.29, cy: 0.72, cards0: 176, cards1: 92, leaf: 1.6, hang: 0.7, droop: 0.9, wob: 0.17, wide: 1.15, cards: [0, 0, 2] } },
    { n: 'Ghost gum', h: [8, 13], cr: 0.34, sp: 2.4, r: 0.0125, con: 0, can: 0.4, leafy: 1, gives: 'bough', host: 'hard', f: 'hardwood', o: { seed: 67, H: 11, R: 0.0145, bark: 'aspen', bs: 0.9, stems: 2, fork: 0.34, limbs: 10, subs: 4, el0: 0.35, el1: 0.9, up: 0, cr: 0.34, ch: 0.29, cy: 0.71, cards0: 146, cards1: 78, leaf: 1.4, hang: 0.75, droop: 0.9, wob: 0.2, wide: 1.15, cards: [0, 2, 0] } },
    { n: 'Snappy gum', h: [4.5, 8], cr: 0.42, sp: 2, r: 0.016, con: 0, can: 0.36, leafy: 1, gives: 'bough', host: 'hard', f: 'hardwood', o: { seed: 71, H: 6.5, R: 0.018, bark: 'aspen', bs: 0.8, stems: 2, fork: 0.24, limbs: 9, subs: 3, el0: 0.3, el1: 0.85, up: 0.05, cr: 0.42, ch: 0.31, cy: 0.67, cards0: 88, cards1: 50, leaf: 1.12, hang: 0.6, droop: 0.8, wob: 0.34, wide: 1.2, cards: [0, 2, 0] } },
    { n: 'Stringybark', h: [12, 18], cr: 0.21, sp: 2, r: 0.0115, con: 0, can: 0.45, leafy: 1, perch: 1, gives: 'bough bark', host: 'hard', f: 'hardwood', o: { seed: 79, H: 15.5, R: 0.013, bark: 'cedar', bs: 0.75, fork: 0.42, limbs: 13, subs: 3, el0: 0.55, el1: 1.0, up: 0, cr: 0.21, ch: 0.3, cy: 0.7, cards0: 170, cards1: 90, leaf: 1.6, hang: 0.65, droop: 0.85, wob: 0.1, wide: 1.2, cards: [1, 1, 2] } },
    { n: 'Woollybutt', h: [10, 16], cr: 0.25, sp: 2.2, r: 0.0125, con: 0, can: 0.46, leafy: 1, gives: 'bough', host: 'hard', f: 'hardwood', o: { seed: 83, H: 13, R: 0.014, bark: 'cedar', bs: 0.75, fork: 0.32, limbs: 11, subs: 3, el0: 0.4, el1: 0.95, up: 0, cr: 0.25, ch: 0.31, cy: 0.68, cards0: 176, cards1: 92, leaf: 1.55, hang: 0.55, droop: 0.8, wob: 0.17, wide: 1.2, cards: [2, 1, 2] } },
    { n: 'Bloodwood', h: [7, 13], cr: 0.28, sp: 2.2, r: 0.013, con: 0, can: 0.5, leafy: 1, gives: 'bough', host: 'hard', f: 'hardwood', o: { seed: 89, H: 10.5, R: 0.0155, bark: 'pine', bs: 1.1, fork: 0.34, limbs: 11, subs: 3, el0: 0.35, el1: 0.9, up: 0.05, cr: 0.28, ch: 0.29, cy: 0.69, cards0: 164, cards1: 88, leaf: 1.4, hang: 0.35, droop: 0.7, wob: 0.22, wide: 1.25, cards: [4] } },
    { n: 'Paperbark', h: [10, 16], cr: 0.2, sp: 1.8, r: 0.015, con: 0, can: 0.6, leafy: 1, perch: 1, gives: 'bough bark fungus', host: 'birch', f: 'hardwood', o: { seed: 97, H: 13, R: 0.0185, bark: 'birch', bs: 1.1, fork: 0.3, limbs: 13, subs: 3, el0: 0.6, el1: 1.05, up: 0, cr: 0.21, ch: 0.34, cy: 0.66, cards0: 200, cards1: 104, leaf: 1.5, hang: 0.55, droop: 0.9, wob: 0.15, wide: 1.2, cards: [3] } },
    { n: 'Paperbark', h: [6, 11], cr: 0.27, sp: 1.8, r: 0.014, con: 0, can: 0.58, leafy: 1, gives: 'bough bark fungus', host: 'birch', f: 'hardwood', o: { seed: 101, H: 9, R: 0.017, bark: 'birch', bs: 1, stems: 3, fork: 0.28, limbs: 13, subs: 3, el0: 0.55, el1: 1.0, up: 0, cr: 0.27, ch: 0.35, cy: 0.65, cards0: 176, cards1: 94, leaf: 1.28, hang: 0.6, droop: 0.9, wob: 0.18, wide: 1.2, cards: [3] } },
    { n: 'Weeping paperbark', h: [5, 9], cr: 0.33, sp: 1.8, r: 0.017, con: 0, can: 0.55, leafy: 1, gives: 'bough bark', host: 'birch', f: 'hardwood', o: { seed: 103, H: 7, R: 0.021, bark: 'birch', bs: 0.9, stems: 2, fork: 0.3, limbs: 11, subs: 3, el0: 0.4, el1: 1.0, up: -0.2, cr: 0.33, ch: 0.37, cy: 0.62, cards0: 136, cards1: 74, leaf: 1.3, hang: 1.0, droop: 1.1, wob: 0.24, wide: 1.1, cards: [3] } },
    { n: 'River gum', h: [15, 23], cr: 0.31, sp: 3.6, r: 0.02, con: 0, can: 0.52, leafy: 1, perch: 1, gives: 'bough fungus', host: 'hard', f: 'hardwood', o: { seed: 107, H: 19, R: 0.024, bark: 'maple', bs: 1.5, fork: 0.24, limbs: 12, subs: 4, el0: 0.4, el1: 0.95, up: 0, cr: 0.32, ch: 0.32, cy: 0.67, cards0: 270, cards1: 130, leaf: 1.9, hang: 0.7, droop: 0.9, wob: 0.2, wide: 1.2, cards: [2, 0, 2] } },
    { n: 'River gum', h: [10, 16], cr: 0.3, sp: 2.8, r: 0.017, con: 0, can: 0.5, leafy: 1, gives: 'bough fungus', host: 'hard', f: 'hardwood', o: { seed: 109, H: 13.5, R: 0.02, bark: 'maple', bs: 1.3, stems: 2, fork: 0.28, limbs: 12, subs: 3, el0: 0.4, el1: 0.92, up: 0, cr: 0.31, ch: 0.32, cy: 0.67, cards0: 196, cards1: 100, leaf: 1.62, hang: 0.75, droop: 0.95, wob: 0.2, wide: 1.2, cards: [2, 0] } },
    { n: 'Pandanus', h: [3.6, 6.2], cr: 0.33, sp: 1.6, r: 0.022, con: 0, can: 0.4, gives: 'roots', f: 'conifer', o: { seed: 113, H: 4.8, R: 0.026, bark: 'fir', bs: 0.32, bend: 0.045, base: 0.8, gap: 0.12, nb: 8, cr: 0.36, el0: -0.75, el1: 1.25, droop: 0.95, wide: 0.8, prof: (t) => 1 - 0.22 * t, gapP: 0.05, cards: [5] } },
    { n: 'Pandanus', h: [2, 3.4], cr: 0.52, sp: 1.6, r: 0.03, con: 0, can: 0.36, gives: 'roots', f: 'conifer', o: { seed: 127, H: 2.7, R: 0.04, bark: 'fir', bs: 0.32, bend: 0.06, base: 0.52, gap: 0.13, nb: 8, cr: 0.6, el0: -0.55, el1: 1.3, droop: 0.9, wide: 0.8, prof: (t) => 1 - 0.2 * t, gapP: 0.05, cards: [5] } },
    { n: 'Boab', h: [9, 12], cr: 0.44, sp: 5, r: 0.12, con: 0, can: 0.3, leafy: 1, perch: 1, gives: 'roots', f: 'hardwood', o: { seed: 131, H: 10.5, R: 0.118, bark: 'fir', bs: 2.2, trunk: 0.6, fork: 0.42, limbs: 12, subs: 4, el0: 0.25, el1: 0.95, up: 0.1, cr: 0.46, ch: 0.27, cy: 0.74, cards0: 92, cards1: 54, leaf: 1.15, hang: 0.1, droop: 0.4, wob: 0.06, wide: 1.2, cards: [8, 8, 7], prof: (t) => 0.3 + 1.0 * smooth(1.02, 0.52, t) + 0.1 * Math.sin(Math.PI * clamp(t / 0.6)) } },
    { n: 'Young boab', h: [4.5, 7.5], cr: 0.34, sp: 2.6, r: 0.07, con: 0, can: 0.2, leafy: 1, gives: 'roots', f: 'hardwood', o: { seed: 137, H: 6, R: 0.066, bark: 'fir', bs: 1.6, trunk: 0.7, fork: 0.56, limbs: 9, subs: 3, el0: 0.35, el1: 1.0, up: 0.1, cr: 0.32, ch: 0.24, cy: 0.78, cards0: 46, cards1: 30, leaf: 0.9, hang: 0.1, droop: 0.4, wob: 0.07, wide: 1.2, cards: [8, 7, 8], prof: (t) => 0.26 + 1.0 * smooth(1.05, 0.45, t) + 0.14 * Math.sin(Math.PI * clamp(t / 0.6)) } },
    { n: 'Wattle', h: [2.8, 5], cr: 0.4, sp: 1.6, r: 0.011, con: 0, can: 0.34, leafy: 1, small: 1, gives: 'bough', host: 'hard', f: 'hardwood', o: { seed: 139, H: 4, R: 0.013, bark: 'cedar', bs: 0.6, stems: 3, fork: 0.2, limbs: 9, subs: 3, el0: 0.5, el1: 0.95, up: 0, cr: 0.4, ch: 0.38, cy: 0.62, cards0: 84, cards1: 48, leaf: 0.95, hang: 0.25, droop: 0.6, wob: 0.24, wide: 1.2, cards: [9] } },
    { n: 'Cycad', h: [1.3, 2.7], cr: 0.52, sp: 1.3, r: 0.045, con: 0, can: 0.2, small: 1, f: 'conifer', o: { seed: 149, H: 2.1, R: 0.052, bark: 'cedar', bs: 0.3, bend: 0.03, base: 0.6, gap: 0.075, nb: 8, cr: 0.62, el0: -0.1, el1: 1.2, droop: 0.95, wide: 0.86, prof: (t) => 1 - 0.18 * t, gapP: 0.03, cards: [11] } },
    { n: 'Dead gum', h: [7, 14], cr: 0.12, sp: 1.6, r: 0.013, con: 0, can: 0.12, perch: 1, gives: 'limbs', host: 'dead', f: 'snag', o: { seed: 151, H: 11, R: 0.0145 } },
    { n: 'Burnt sapling', h: [2.2, 4.4], cr: 0.24, sp: 1.3, r: 0.011, con: 0, can: 0.12, small: 1, gives: 'limbs', host: 'dead', f: 'hardwood', o: { seed: 157, H: 3.4, R: 0.014, bark: 'cedar', bs: 0.5, stems: 2, fork: 0.3, limbs: 7, subs: 2, el0: 0.6, el1: 1.1, up: 0.2, cr: 0.22, ch: 0.36, cy: 0.62, cards0: 22, cards1: 14, leaf: 0.85, hang: 0, droop: 0.2, wob: 0.24, wide: 1.1, cards: [12, 7, 7] } },
    { n: 'Rock fig', h: [7, 12], cr: 0.46, sp: 2.8, r: 0.028, con: 0, can: 0.82, leafy: 1, gives: 'bough roots fungus', host: 'hard', f: 'hardwood', o: { seed: 163, H: 9.5, R: 0.032, bark: 'fir', bs: 1.2, stems: 3, fork: 0.2, limbs: 14, subs: 3, el0: 0.25, el1: 0.95, up: 0, cr: 0.47, ch: 0.38, cy: 0.6, cards0: 250, cards1: 130, leaf: 1.6, hang: 0.2, droop: 0.5, wob: 0.24, wide: 1.25, cards: [10] } },
  ],
};
