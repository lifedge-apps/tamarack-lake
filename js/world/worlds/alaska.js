// Alaska: a long glacial lake between steep valley walls, the first of September. The land, the trees and everything that belongs only here.
import { clamp, lerp, smooth, noise, fbm, ridged, catmull } from '../../util.js';
import { smin, segD, gau, CARD as C } from '../shape.js';

const POI = {
  start:   { x: -64, z: 153, name: 'Gravel Landing', note: 'Where the helicopter set me down. The lake runs north from here to the mountains.' },
  camp:    { x: -130, z: 110, name: 'Birch Bench', note: 'Level ground above the beach, with spruce between it and the wind.' },
  point:   { x: -28, z: 60, name: 'Long Spit', note: 'Gravel with water on three sides. A fire here shows up and down the lake.' },
  riffle:  { x: 6, z: 262, name: 'The Riffle', note: 'The lake runs out here, knee deep over cobbles. Salmon in September, and bears after them.' },
  spring:  { x: -108, z: 34, name: 'Cold Spring', note: 'Clean water straight out of the foot of the hill.' },
  lookout: { x: -262, z: 22, name: 'Bald Spur', note: 'Bare rock high on the west wall. You can see from the glacier to the outlet.' },
  falls:   { x: -250, z: -268, name: 'Hanging Falls', note: 'The creek comes over the edge of a side valley and drops straight down.' },
  delta:   { x: -26, z: -330, name: 'Braided Flats', note: 'Gravel bars and willows where the river comes in. Moose country, and a cold wind.' },
  cache:   { x: 100, z: -160, name: 'Old Cache', note: 'What is left of a trapper’s cache, in the spruces above the shore.' },
  burn:    { x: 172, z: -28, name: 'The Burn', note: 'Dead spruce, gray and dry, still standing. The best firewood on the lake.' },
  bog:     { x: 138, z: 118, name: 'Cottongrass Muskeg', note: 'Black spruce and pools. Lingonberries, and moose at the edges.' },
  bench:   { x: 384, z: 34, name: 'Caribou Bench', note: 'Open tundra above the trees, red with blueberry leaves. Caribou trails cross it.' },
  den:     { x: 330, z: -262, name: 'Bear Slope', rough: 1, note: 'Dug earth and big tracks under the rocks. Not a place to linger.' },
  island:  { x: 34, z: -48, name: 'Spruce Island', note: 'A hump of rock with a few spruces. A gravel bar runs out to it from the east shore.' },
};
const UP = [[-138, 104], [-150, 92], [-157, 78], [-157, 60], [-165, 44], [-182, 33], [-196, 40], [-206, 46], [-216, 46], [-228, 56], [-244, 62], [-258, 62], [-268, 54], [-268, 40], [-262, 28]]; // to the bald spur
const OVER = [[172, -28], [196, -10], [216, 0], [232, 22], [246, 42], [262, 58], [280, 72], [293, 88], [306, 104], [322, 118], [336, 114], [343, 98], [344, 80], [349, 62], [362, 48], [384, 36]]; // to the tundra bench
const TRAILS = [
  [[-76, 156], [-90, 146], [-106, 132], [-130, 112], [-136, 86], [-126, 60], [-114, 42], [-102, 26], [-94, 2], [-88, -30], [-80, -66], [-88, -112], [-98, -150], [-116, -186], [-142, -212], [-170, -226], [-194, -235], [-208, -236], [-222, -234], [-234, -239], [-241, -250], [-249, -265]],
  UP,
  [[-70, 164], [-62, 182], [-50, 208], [-24, 238], [-4, 252], [6, 260], [26, 258], [44, 262], [70, 216], [99, 165], [118, 148], [138, 122], [139, 104], [130, 70], [132, 30], [150, -4], [172, -28], [152, -78], [120, -120], [101, -158], [100, -182], [88, -224]],
  OVER,
];
/* small bends between the points of a stream, none in the falls */
const wander = (P, amp) => { const out = []; P.forEach((p, i) => { out.push(p); const q = P[i + 1]; if (!q) return; const l = Math.hypot(q[0] - p[0], q[1] - p[1]), n = Math.floor(l / 6), nx = (p[1] - q[1]) / l, nz = (q[0] - p[0]) / l; for (let k = 1; k < n; k++) { const t = k / n, o = noise(out.length * 0.7, 40) * amp * Math.sin(t * Math.PI); out.push([lerp(p[0], q[0], t) + nx * o, lerp(p[1], q[1], t) + nz * o, lerp(p[2], q[2], t)]); } }); return out; };
/* the falls run exactly along x, one point on every metre of the grid, and bulge a little: so the water lies on the rock at every level of detail. Heights at x = -292 ... -284 */
const FALL = [0, 1, 2, 3, 4, 5, 6, 7, 8].map((u) => 53.8 - 27.1 * (0.09 * u + 0.004375 * u * u));
const CREEK = [[-430, -338, 81], [-400, -328, 74.8], [-370, -318, 68.3], [-340, -306, 56.9], [-318, -300, 55.7], [-302, -293.6, 54.5], [-297, -292.3, 54.2], [-294, -292, 54], [-293, -292, 53.95], ...FALL.map((h, i) => [-292 + i, -292, h]), [-283, -292, 26.4], [-280, -291, 25.8], [-272, -287, 24], [-258, -283, 22.3], [-240, -276, 20.2], [-222, -269, 14.9], [-206, -264, 10], [-192, -260, 6.4], [-178, -257.5, 3.3], [-164, -256, 1.3], [-140, -254, .78], [-112, -250, .5], [-90, -244, .32], [-74, -237, .2], [-64, -231, .1], [-54, -224, .03], [-50, -222, 0]];
const OUTLET = [[12, 230, 0], [14, 240, 0], [17, 247, -.36], [22, 262, -.62], [30, 290, -1.2], [38, 320, -1.9], [30, 360, -2.7], [36, 410, -3.6], [48, 470, -4.7], [55, 530, -5.6], [60, 610, -6.6]];
const RIVER = [[58, -560, 1.5], [28, -500, 1.05], [54, -452, .66], [8, -404, .34], [26, -364, .14], [-3, -330, .05], [12, -298, .02], [2, -272, .01], [4, -250, 0]];
const BROOK = [[-110, 30, 5.6], [-104, 27, 4.7], [-97, 22, 3.85], [-88, 18, 3.5], [-79, 15, 2.65], [-69, 13, 2.05], [-60, 11, 1.4], [-52, 9.5, .75], [-45, 9, .08], [-38, 8.6, .02], [-32, 8.3, 0], [-25, 8, 0]];

/* a smooth line through [position, value] pairs, read from a table */
const curve = (P, a, b, st) => { const n = Math.ceil((b - a) / st) + 1, T = new Float32Array(n + 1); for (let i = 0; i <= n; i++) { const q = a + i * st; let k = 0; while (k < P.length - 2 && P[k + 1][0] < q) k++; const p1 = P[k], p2 = P[k + 1], p0 = P[Math.max(0, k - 1)], p3 = P[Math.min(P.length - 1, k + 2)], h = p2[0] - p1[0], u = clamp((q - p1[0]) / h); let m1 = k > 0 ? (p2[1] - p0[1]) / (p2[0] - p0[0]) : (p2[1] - p1[1]) / h, m2 = k < P.length - 2 ? (p3[1] - p1[1]) / (p3[0] - p1[0]) : (p2[1] - p1[1]) / h; const s = (p2[1] - p1[1]) / h; if (s === 0) m1 = m2 = 0; else { m1 = clamp(m1 / s, 0, 3) * s; m2 = clamp(m2 / s, 0, 3) * s; } const u2 = u * u, u3 = u2 * u; T[i] = (2 * u3 - 3 * u2 + 1) * p1[1] + (u3 - 2 * u2 + u) * h * m1 + (3 * u2 - 2 * u3) * p2[1] + (u3 - u2) * h * m2; } return (q) => { const v = clamp((q - a) / st, 0, n - 0.001), i = v | 0; return T[i] + (T[i + 1] - T[i]) * (v - i); }; };
/* where the valley floor ends and the walls begin (x of the wall foot for every z), and the profile of a wall: distance from its foot, height */
const WEST = curve([[-3400, -900], [-1600, -560], [-900, -350], [-512, -232], [-400, -205], [-300, -178], [-230, -150], [-150, -116], [-60, -98], [20, -94], [60, -116], [100, -152], [160, -170], [240, -152], [330, -124], [420, -120], [512, -138], [800, -180], [1600, -300], [3400, -600]], -3400, 3400, 4);
const EAST = curve([[-3400, 1200], [-1600, 640], [-900, 440], [-512, 270], [-400, 232], [-300, 204], [-230, 178], [-150, 152], [-60, 196], [20, 208], [100, 217], [150, 216], [200, 200], [260, 166], [330, 142], [420, 150], [512, 190], [800, 260], [1600, 420], [3400, 800]], -3400, 3400, 4);
const WALL = curve([[-80, 0], [0, 0.8], [25, 6], [60, 21], [100, 44], [140, 67], [175, 86], [210, 99], [260, 107], [320, 118], [400, 134], [520, 160], [700, 200], [900, 240], [1200, 285], [1800, 340], [3000, 420]], -80, 3000, 1);

const SPINE = [[12, 226, 15], [4, 190, 45], [-6, 130, 55], [6, 62, 54], [22, -10, 50], [24, -82, 52], [8, -152, 54], [-6, -206, 50], [0, -240, 34]]; // the lake: x, z, half width
function sdf(x, z) { // negative inside the lake
  let d = 1e9; for (let i = 1; i < SPINE.length; i++) { const a = SPINE[i - 1], b = SPINE[i], q = segD(x, z, a[0], a[1], b[0], b[1]) - lerp(a[2], b[2], segD.t); d = i > 1 ? smin(d, q, 26) : q; }
  if (x < 0 && z > 20 && z < 200) { d = smin(d, Math.hypot(x + 64, (z - 112) * 0.86) - 17, 14); /* the bay below the camp */ d = -smin(-d, segD(x, z, -90, 70, -22, 58) - lerp(15, 4.5, segD.t), 8); d = -smin(-d, Math.hypot(x + 66, z - 153) - 19, 9); } /* the spit, and the gravel point where the helicopter lands */
  const calm = 1 - 0.8 * gau(x, z, -58, 150, 34, 28);
  d += (noise(x * 0.0105 + 3, z * 0.0105 + 17) * 8 + noise(x * 0.02, z * 0.02 + 7) * 6 + noise(x * 0.068 + 31, z * 0.068) * 2) * calm + noise(x * 0.22, z * 0.22 + 3) * 0.5;
  if (z < -205) d += smooth(-205, -245, z) * (noise(x * 0.047 + 5, z * 0.022) * 9 + noise(x * 0.11, z * 0.05 + 60) * 4); /* fingers of the river mouth */
  return d;
}

/* one look-up of the valley at a spot, kept for the masks that ask for the same spot again */
const F = { x: NaN, z: NaN, t: 0, s: 0, g: 0, chute: 0 };
function at(x, z) {
  if (F.x === x && F.z === z) return F; F.x = x; F.z = z;
  const tw = WEST(z) - x, te = x - EAST(z), west = tw > te, t = west ? tw : te, u = z + (west ? 0.22 : -0.18) * x, o = west ? 0 : 71; F.s = west ? -1 : 1; F.raw = t;
  if (t > 8) { const a = smooth(8, 95, t), far = smooth(700, 250, t); const cut = smooth(0.5, 0.04, Math.abs(noise(u * 0.0105 + o, t * 0.0021 + 5) + 0.06)); F.chute = cut * smooth(24, 80, t) * smooth(330, 210, t); F.t = t + a * (noise(u * 0.0072 + o + 9, t * 0.0026) * 34 + noise(u * 0.026 + o, t * 0.008) * 9 * far - 16 * cut * far); } else { F.t = t; F.chute = 0; }
  return F;
}
const mus = (x, z) => { const q = Math.sqrt((x - 150) * (x - 150) + (z - 128) * (z - 128) * 0.86); return q > 92 ? 0 : smooth(70, 46, q + noise(x * 0.032, z * 0.032 + 90) * 15); };
const del = (x, z) => (z > -224 ? 0 : smooth(-224, -266, z + noise(x * 0.03, 9) * 10 + 58 * smooth(0.0, 0.5, noise(x * 0.0125 + 5, z * 0.004 + 9)) * smooth(26, 90, Math.abs(x - 8))) * smooth(14, -16, at(x, z).raw)); /* the woods reach out into the gravel here and there */
const braid = (x, z) => Math.abs(noise(x * 0.034 + noise(x * 0.012, z * 0.011) * 1.7 + 11, z * 0.0085 + 40)); // 0 in the old channels of the river plain
const bog = (x, z) => Math.max(mus(x, z), del(x, z) > 0.3 ? 0.32 : 0);
const barren = (x, z) => { const f = at(x, z); return f.t < 90 ? 0 : smooth(122, 158, f.t + noise(x * 0.022, z * 0.022 + 60) * 20); };
const meadow = (x, z) => { const a = del(x, z); return a <= 0 ? 0 : a * smooth(0.17, 0.30, braid(x, z)) * smooth(-0.15, 0.2, noise(x * 0.021 + 80, z * 0.017)); };
const rock = (x, z) => { const f = at(x, z); let r = f.t < 60 ? 0 : smooth(70, 150, f.t) * smooth(0.02, 0.3, noise(x * 0.0125 + 33, z * 0.0095) + 0.16 * smooth(120, 260, f.t)) * (1 - 0.8 * f.chute); if (x < -230 && z < -210) r = Math.max(r, smooth(60, 34, Math.hypot(x + 278, (z + 288) * 0.62))); if (x > 10 && x < 58 && z > -74 && z < -22) r = Math.max(r, smooth(17, 9, Math.hypot(x - 34, z + 48) + noise(x * 0.14, z * 0.14) * 4) * 0.8); return Math.max(r, smooth(26, 12, Math.hypot(x + 258, z - 22))); };

const PEAKS = [[300, -2300, 960, 1080, 0.4], [-440, -2060, 640, 780, 1.3], [-1000, -1720, 580, 760, 2.2], [900, -2180, 690, 800, 0.9], [1320, -1500, 620, 760, 1.9], [-60, -2560, 740, 660, 2.6], [650, -2560, 760, 640, 0.2], [1130, -640, 470, 620, 1.1], [1230, 200, 450, 660, 2.8], [1080, 900, 390, 640, 0.5], [-1010, -860, 500, 620, 1.6], [-1130, -60, 460, 620, 2.4], [-1030, 700, 410, 620, 0.7], [-420, 1800, 330, 760, 1.2], [520, 1980, 360, 800, 2], [1150, 1560, 360, 700, 0.1], [-1090, 1480, 350, 700, 1.7]]; // x, z, height, reach, turn of the ridges
const MT = { rib: 0, e: 0 };
function mount(x, z) { // the ranges round the valley: horns with three ridges each, and ribs and gullies that run straight down from the top
  const wx = x + noise(x * 0.0021, z * 0.0021 + 4) * 110 + noise(x * 0.0058, z * 0.0058 + 20) * 30, wz = z + noise(x * 0.0021 + 50, z * 0.0021) * 110 + noise(x * 0.0058 + 31, z * 0.0058) * 30; let e = 0, rib = 0.5;
  for (const [px, pz, H, R, k] of PEAKS) { const dx = wx - px, dz = wz - pz, r = Math.sqrt(dx * dx + dz * dz), q = r / R; if (q > 1.2) continue; const cs = dx / (r + 1), sn = dz / (r + 1), a = Math.abs(Math.sin(Math.atan2(dz, dx) * 1.5 + k)), g = 1 - Math.abs(noise(cs * 2.7 + k * 9, sn * 2.7 + q * 1.3)) * 2.2, g2 = 1 - Math.abs(noise(cs * 6.1 + q * 1.5, sn * 6.1 + k * 7)) * 2.2, rb = g * 0.6 + g2 * 0.4, v = H * Math.pow(Math.max(0, 1 - q / (1.2 - 0.52 * Math.sqrt(a))), 1.12) + H * 0.17 * (rb - 0.62) * smooth(0.0, 0.22, q) * smooth(0.95, 0.4, q);
    if (v > e) { rib = rb; e = v + (e * e) / (v + 60) * 0.1; } else if (v > 0) e += (v * v) / (e + 60) * 0.1; }
  MT.rib = rib; MT.e = e; return e <= 0 ? 0 : e * (0.80 + 0.30 * ridged(x * 0.0024 + 3, z * 0.0024, 3)) + smooth(20, 200, e) * (ridged(x * 0.0066, z * 0.0066 + 9, 2) - 0.55) * 26;
}
const GLAC = [[40, -1330], [96, -1640], [190, -2060]]; // the glacier: from its snout to the foot of the big peak
const ice = (x, z) => { if (z > -1200 || z < -2300) return null; let q = 1e9, s = 0; for (let i = 0; i < 2; i++) { const d = segD(x, z, GLAC[i][0], GLAC[i][1], GLAC[i + 1][0], GLAC[i + 1][1]); if (d < q) { q = d; s = (i + segD.t) / 2; } } return [q / lerp(135, 190, s), s]; };
function step(x, z, h) { // the edge of the side valley: a wall of rock 27 m high, bent back in the middle where the creek drops over it
  const u = x + 292, v = z + 292, av = Math.abs(v), k = smooth(80, 44, av) * smooth(78, 40, Math.abs(u - 4)); if (k <= 0) return h;
  const side = smooth(2.4, 9, av), c = (noise(v * 0.05, 3.5) * 8 + noise(v * 0.125, 40) * 4.5) * smooth(4, 15, av) + Math.max(0, av - 2.4) * 0.16 + noise(v * 0.31, 9) * 1.1 * side; /* buttresses, and bays between them */
  const top = 54.3 + Math.max(0, -u) * 0.07 + Math.pow(av / 14, 1.5) * 2.2 + side * (noise(v * 0.085, u * 0.05 + 70) * 4 + noise(v * 0.27, u * 0.12) * 1.3), low = 27.2 - Math.max(u, 0) * 0.12 + av * av * 0.0032, w = 8 + side * (4.5 + 3 * noise(v * 0.06, 30)), f = clamp((u - c) / w);
  const n = 3.3 + noise(v * 0.021, 11), q = f * n + noise(v * 0.06, 50) * 0.55 + 2, fr = q - Math.floor(q), led = (Math.floor(q) + smooth(0.10, 0.60, fr) - q) / n * smooth(0, 0.14, f) * smooth(1, 0.86, f) * side; /* ledges */
  return lerp(h, lerp(top, low, clamp(f + led)) + 4 * f * (1 - f) * side * (ridged(v * 0.15, u * 0.05, 2) - 0.5) * 4.5, k);
}
function base(x, z, d) {
  const f = at(x, z), t = f.t, D = Math.max(d, 0); let h = 1.05 * (1 - Math.exp(-D / 7)) + 0.018 * Math.min(D, 150), rough = smooth(4, 60, d);
  const north = z < -222 ? smooth(-222, -264, z) : 0, south = z > 250 ? smooth(250, 300, z) : 0;
  const plain = 0.24 + 0.0035 * Math.max(0, -256 - z) + 0.005 * Math.max(0, -512 - z); if (north > 0) h = lerp(h, plain, north); /* hardly higher than the lake, so that the old channels stand full */
  if (south > 0) h = lerp(h, Math.max(1.1 - 0.0205 * (z - 262), -6.2), south);
  const lap = smooth(20, -14, f.raw); /* 1 on the valley floor */
  if (north < 1) { h += lap * rough * (1 - north) * (fbm(x * 0.0135, z * 0.0135 + 3, 3) * 4.6 + 1.1); }
  { const k = gau(x, z, -140, 108, 62, 78); if (k > 0.01) h += smooth(18, 46, d) * 5.6 * k; } /* the camp bench: gravel the ice left against the wall */
  if (z > 252 && z < 440) { const c = 318 + noise(x * 0.012, 4) * 22, m = Math.exp(-(((z - c) / 34) ** 2)); h += 12.5 * m * (0.75 + 0.6 * noise(x * 0.027, z * 0.027 + 7)) * smooth(9, 46, Math.abs(x - 34)); } /* end moraine, cut by the outlet */
  if (t > -80) { let w = WALL(t); if (t > 230) w *= lerp(1, lerp(0.62, 1.12, smooth(-900, -260, z)) + 0.2 * noise(z * 0.0021 + f.s * 7, t * 0.0009), smooth(230, 420, t)); h += w; }
  if (x < -262) { const q = segD(x, z, -276, -288, -520, -356), s = segD.t; if (q < 130) { const v = 55 + 40 * s + (x < -520 ? (-520 - x) * 0.17 : 0) + Math.pow(q / 30, 1.7) * 11; h = smin(h, v, 9); } } /* the side valley above the falls */
  { const k = Math.hypot((x - 402) / (x < 402 ? 62 : 90), (z - 34) / 96) + noise(x * 0.02, z * 0.02 + 14) * 0.16; if (k < 1.5) h = lerp(h, 82 + (x - 384) * 0.06 + noise(x * 0.03, z * 0.03) * 2.2 + noise(x * 0.011, z * 0.011 + 70) * 3, smooth(1.46, 0.72, k)); } /* tundra bench */
  h += 8 * gau(x, z, -262, 22, 34, 26); /* bald spur */
  const rk = rock(x, z); if (rk > 0.02 && t > 40) { const st = 23, g = (h + noise(x * 0.012, z * 0.012) * 7 + noise(x * 0.037, z * 0.037) * 2.4) / st, fr = g - Math.floor(g); h += rk * 0.6 * (smooth(0.33, 0.67, fr) - fr) * st + rk * (ridged(x * 0.055, z * 0.055, 3) - 0.55) * 2.6; }
  const m = Math.max(Math.abs(x), Math.abs(z)); if (t > 260) h += smooth(260, 520, t) * (ridged(x * 0.0036, z * 0.0036 + 30, 4) - 0.62) * 120;
  if (m > 500) { const q = mount(x, z); if (q > 0) h = h > q ? h + q * q / (h + 90) * 0.1 * smooth(500, 640, m) : lerp(h, q + h * h / (q + 90) * 0.1, smooth(500, 640, m)); }
  if (z < -1200) { const g = ice(x, z); if (g && g[0] < 1.35) h = lerp(h, Math.max(h * 0.4, 26 + 250 * Math.pow(g[1], 1.35) + 30 * (1 - g[0] * g[0]) + ridged(x * 0.012, z * 0.012, 2) * 9), smooth(1.35, 0.85, g[0])); }
  if (x < -205 && x > -380 && z < -205 && z > -380) h = step(x, z, h);
  const fine = smooth(1, 14, d) * smooth(512, 478, m) * (1 - 0.7 * north); if (fine > 0) h += fine * (noise(x * 0.16, z * 0.16) * 0.3 + noise(x * 0.43, z * 0.43) * 0.085 + smooth(10, 60, t) * (noise(x * 0.07, z * 0.07 + 5) * 1.3));
  if (north > 0 && m < 1600) { const b = braid(x, z), k = north * lap; h += k * (0.22 * smooth(0.16, 0.30, b) + noise(x * 0.09, z * 0.05) * 0.08); const c = k * smooth(0.175, 0.085, b) * smooth(700, 480, m); if (c > 0) h = lerp(h, lerp(-0.21, plain - 0.6, smooth(-392, -450, z)) + noise(x * 0.11 + 7, z * 0.07) * 0.08, c); }
  return h;
}
const height = base;
function bed(x, z, d) { // a shelf of gravel, then a steep drop into deep water; shallow where the river comes in and where it leaves
  const s = -d, north = smooth(-150, -232, z), south = smooth(168, 226, z), k = lerp(lerp(1, 0.2, north), 0.32, south) * lerp(1, 0.6, gau(x, z, -50, 146, 30, 30));
  const y = -(0.085 * Math.min(s, 5) + 14 * Math.pow(1 - Math.exp(-Math.max(s - 2.5, 0) * k / 20), 1.4)) + noise(x * 0.09, z * 0.09) * 0.3 * smooth(6, 30, s) * (1 - north);
  if (north <= 0) return y; const bar = noise(x * 0.05 + 3, z * 0.028 + 20) + 0.5 * noise(x * 0.12, z * 0.08); return y + north * smooth(34, 6, s) * smooth(0.12, 0.6, bar) * 0.75;
}
let CUT = null; // the two climbing paths are cut into the hill: a level step wide enough to walk on, kept by squares of 8 m
function cuts() { CUT = new Map(); for (const P of [UP, OVER]) { const q = catmull(P, 1.5), n = q.length, h = q.map(([x, z]) => base(x, z, sdf(x, z))); for (let k = 0; k < 40; k++) for (let i = 1; i < n - 1; i++) h[i] = (h[i - 1] + h[i + 1] + h[i] * 2) / 4; const g = 0.62; for (let k = 0; k < 200; k++) for (let i = 1; i < n; i++) { const e = Math.abs(h[i] - h[i - 1]) - g; if (e > 0) { const v = (h[i] > h[i - 1] ? e : -e) * 0.5; h[i] -= v; h[i - 1] += v; } }
  q.forEach(([x, z], i) => { const a = Math.floor((x + 512) / 8), b = Math.floor((z + 512) / 8); for (let u = a - 1; u <= a + 1; u++) for (let v = b - 1; v <= b + 1; v++) { const k = u * 128 + v; let l = CUT.get(k); if (!l) CUT.set(k, l = []); l.push([x, z, h[i], Math.min(1, i / 5, (n - 1 - i) / 5)]); } }); } }
function shape(x, z, d, y) { // muskeg and its pools, the island and the bar that leads to it, the footpaths
  if (!CUT) cuts(); const cu = CUT.get(Math.floor((x + 512) / 8) * 128 + Math.floor((z + 512) / 8)); if (cu) { let s = 0, hs = 0, m = 1e9, e = 0; for (const c of cu) { const q = (c[0] - x) ** 2 + (c[1] - z) ** 2, k = 1 / (q * q + 0.3); s += k; hs += c[2] * k; e += c[3] * k; if (q < m) m = q; } y = lerp(y, hs / s, smooth(6.8, 1.3, Math.sqrt(m)) * (e / s)); }
  const b = mus(x, z); if (b > 0 && d > 0) { let q = 0.42 + noise(x * 0.09, z * 0.09) * 0.3 + noise(x * 0.31, z * 0.31) * 0.12; const pool = Math.max(smooth(0.24, 0.38, noise(x * 0.043 + 50, z * 0.043)), smooth(21, 13, Math.hypot((x - 168) * 0.72, z - 140) + noise(x * 0.09, z * 0.09) * 4)); q = lerp(q, -0.7, pool * smooth(0.6, 0.95, b)); y = lerp(y, q, b); }
  const isl = Math.hypot((x - 34) * 1.05, (z + 48) * 0.8) + noise(x * 0.11, z * 0.11) * 3.4; if (isl < 34) y = lerp(y, 4.4 * smooth(15, 3, isl) + 0.35 - smooth(11, 26, isl) * 3.4 + smooth(17, 8, isl) * noise(x * 0.17, z * 0.17 + 5) * 0.7, smooth(34, 14, isl));
  if (d < 3 && z < -196 && z > -290) { const c = segD(x, z, -60, -229, -47, -220); if (d < -1 && c < 24) y = lerp(y, Math.max(y, 1.25 * smooth(-11, -1.5, d) - 0.25), smooth(2.5, 6, c) * smooth(24, 13, c)); y = Math.min(y, lerp(-0.55, y, smooth(3.5, 10, segD(x, z, 1, -280, 4, -252))), lerp(-0.45, y, smooth(1.6, 5.5, c))); } /* open mouths for the river and the creek, and gravel banks that slope into the lake */
  if (d < 6 && x > 34 && z < -20 && z > -76) { const q = segD(x, z, 40, -46, 86, -38) + noise(x * 0.13, z * 0.13) * 1.2; if (q < 12) y = Math.max(y, lerp(-0.3, -3.2, smooth(2.2, 12, q))); }
  return y;
}
const pd = (c, p, a, b) => smooth(a, b, Math.hypot(c.x - p.x, c.z - p.z));
const burnt = (x, z) => smooth(74, 54, Math.hypot((x - 172) * 0.95, z + 28) + noise(x * 0.04, z * 0.04 + 44) * 15);
// how thickly trees stand at a spot, 0 to 1. c = {x, z, d: distance to the lake, h, bog, bar, mea, rk, sl: slope}
function density(c) {
  const { x, z, d, h } = c; if (d < -8) return h > 1.5 && Math.hypot(x - POI.island.x - 2, z - POI.island.z) > 4.5 ? 0.75 : 0; /* the island */
  const f = at(x, z), up = h + noise(x * 0.021, z * 0.021 + 20) * 13; if (up > 84) return 0;
  let den = 0.86 + 0.42 * noise(x * 0.017, z * 0.017 + 20) + 0.2 * noise(x * 0.07, z * 0.07);
  den *= smooth(82, 44, up) * smooth(2, 8, d + noise(x * 0.1, z * 0.1) * 4) * smooth(0.54, 0.34, c.sl) * (1 - 0.75 * c.rk);
  const m = mus(x, z); if (m > 0) den *= lerp(1, 0.55 + 0.5 * noise(x * 0.05, z * 0.05 + 8), m);
  const a = del(x, z); if (a > 0) den = lerp(den, 0.95 * c.mea * smooth(0.0, 0.3, noise(x * 0.045, z * 0.03 + 30) + 0.12), a);
  den *= pd(c, POI.camp, 9, 17) * pd(c, POI.start, 12, 24) * pd(c, POI.spring, 3, 8) * pd(c, POI.lookout, 16, 34) * pd(c, POI.point, 8, 22) * pd(c, POI.cache, 6, 11) * pd(c, POI.riffle, 7, 16) * pd(c, POI.den, 7, 14) * (x < -230 && z < -240 ? smooth(4, 13, segD(x, z, POI.falls.x, POI.falls.z, -286, -291)) : 1);
  return den * (1 - 0.25 * f.chute);
}
function mix(w, c) { // which trees: a weight for each of the twenty kinds
  const { x, z, d, h } = c, f = at(x, z), m = mus(x, z), a = del(x, z), b = burnt(x, z), pt = noise(x * 0.0135 + 70, z * 0.0135), pt2 = noise(x * 0.019, z * 0.019 + 300), hi = smooth(38, 66, h), side = smooth(-10, 30, f.t);
  const base = (1 - m) * (1 - a) * (1 - b) * (1 - 0.95 * f.chute);
  w[0] += base * (1.5 - hi); w[1] += base * 1.5; w[2] += base * (0.8 + 0.6 * hi); w[15] += base * 0.45;
  { const g = smooth(0.02, 0.3, pt) * base * (1 - 0.8 * hi); w[7] += g * 1.6; w[8] += g * 2.2; w[9] += g * 1.0; w[10] += g * 1.2; w[13] += g * 0.35; w[16] += g * 0.5; } /* birch groves */
  { const g = smooth(0.08, 0.32, pt2) * base * side * (1 - 0.7 * hi); for (let n = 0; n < 3; n++) w[n] *= 1 - 0.8 * smooth(0.12, 0.36, pt2) * side; w[6] += g * 3; w[7] += g * 2.4; w[18] += g * 0.7; } /* aspen on the dry slopes */
  w[8] += base * 0.16; w[10] += base * 0.12; w[14] += base * 0.05;
  if (hi > 0) { w[19] += base * 3.2 * smooth(0.3, 1, hi); w[11] += base * 0.7 * hi; w[12] += base * 0.8 * hi; }
  if (f.chute > 0) { w[12] += 2.6 * f.chute; w[11] += 1.4 * f.chute; w[16] += 0.7 * f.chute; }
  if (d < -8) { w[1] += 4; w[2] += 5; w[15] += 3; w[8] += 0.7; return; }
  if (d < 26 && m < 0.2 && a < 0.3) { const s = smooth(26, 8, d); w[17] += 0.9 * s; w[12] += 1.5 * s; w[11] += 1.3 * s; w[5] += 0.5 * s; w[10] += 0.5 * s; }
  if (m > 0) { w[3] += 2.6 * m; w[4] += 2.8 * m; w[11] += 0.45 * m; w[14] += 0.12 * m; w[13] += 0.1 * m; }
  if (a > 0) { w[11] += 3.6 * a; w[12] += 0.5 * a; w[5] += a * 1.5 * smooth(-0.1, 0.3, noise(x * 0.02 + 9, z * 0.02)); w[15] += 0.35 * a; w[1] += 0.3 * a; }
  if (b > 0) { w[14] += 5 * b; w[16] += 0.9 * b; w[15] += 0.5 * b; w[11] += 0.4 * b; w[9] += 0.15 * b; }
}
const grow = (c, t, ht) => { const k = smooth(28, 76, c.h); if (t < 3 || (t > 4 && t < 11) || t === 13 || t === 18) ht *= lerp(1, 0.4, k); if (t === 11 && c.bog > 0.25) ht *= 0.8; if ((t === 3 || t === 4) && c.bog > 0.5) ht *= 0.82; return ht; };
const leans = (t, d) => t === 17 || (t === 10 && d < 9);
function farTree(r, x, z, y) { if (y > 66 || y < -7.6) return -1; const p = noise(x * 0.006 + 70, z * 0.006), q = r(); if (z < -520 && x > WEST(z) - 10 && x < EAST(z) + 10) return q < 0.35 ? 11 : q < 0.42 ? 5 : -1; if (y > 48 && q < 0.45) return -1; return q < 0.32 ? 0 : q < 0.62 ? 1 : p > 0.05 ? r.pick([6, 8, 9]) : r.pick([2, 1, 8]); }
// what the ground is made of: w = needles (here also red heath), leaves, moss (here also reindeer lichen), mud, sand, gravel, rock, grass
const landing = (x, z) => gau(x, z, -62, 152, 25, 22), yard = (x, z) => gau(x, z, POI.camp.x, POI.camp.z, 21, 21); // the beach where the helicopter lands; the clearing on the birch bench, deep in fallen leaves
function paint(w, c) {
  const { x, z, y, d, sl, n1, n2, n3, cC, cH, bC, bH, can, bl, under, hw, tr, ck, rk } = c, f = at(x, z), m = mus(x, z), a = del(x, z), dry = under > 0 ? 0 : 1, b = burnt(x, z), ld = landing(x, z), yd = yard(x, z);
  const tun = smooth(52, 74, y + n1 * 9) * dry, open = smooth(0.7, 0.15, can), low = (1 - a) * (1 - tun) * (1 - m), shore = Math.max(smooth(1.15, 0.4, y + n2 * 0.25) * smooth(20, 7, d), smooth(0.28, 0.7, ld + n2 * 0.12)) * (1 - m); c.beach = shore; c.tun = tun; c.low = low;
  const lich = smooth(-0.12, 0.32, n1 + n2 * 0.25), sedge = smooth(0.02, -0.34, n1 + n2 * 0.3);
  w[6] = smooth(0.17, 0.33, sl + n2 * 0.045) * (0.35 + 0.9 * rk + 0.35 * tun) * 1.7 + rk * tun * smooth(0.05, 0.4, n1 + n2 * 0.4) * 0.9 + (x < -230 && y > 60 ? smooth(17, 7, Math.hypot(x - POI.lookout.x, z - POI.lookout.z)) * smooth(-0.3, 0.05, n1 * 0.4 + n2 * 0.7) * 1.7 : 0);
  let wetRock = 0, streak = 0; if (x < -232 && z < -226 && sl > 0.25) { const v = z + 292, q = smooth(0.25, 0.42, sl); wetRock = q * smooth(6.5, 1.5, Math.abs(v + noise(y * 0.16, 5) * 1.6)); streak = q * smooth(0.0, 0.3, noise(v * 0.24, y * 0.02 + 7) + 0.4 * noise(v * 0.7, y * 0.05)) * smooth(26, 40, y + n2 * 8); }
  w[5] = shore * 1.9 + smooth(1.6, -0.3, ck) * 1.7 * (y > 8 ? 0.7 : 1) + a * dry * (0.55 + 1.0 * smooth(0.27, 0.12, braid(x, z)) + 0.5 * n1) * (1 - 0.85 * c.mea) + tun * smooth(0.10, 0.2, sl + n2 * 0.03) * smooth(0.34, 0.22, sl) * 0.75 + (under > 0 ? smooth(4.5, 0.6, under) * 1.6 * (1 - m) : 0);
  w[4] = low * (1 - 0.8 * yd) * dry * smooth(0.05, 0.38, n1 * 0.7 - n2 * 0.5 + 0.08) * (0.25 + 0.75 * open) * 0.5 + a * dry * smooth(0.0, 0.35, n1 * 0.6 - n2 * 0.5) * (1 - 0.7 * c.mea) * 1.2 + shore * smooth(0.0, 0.4, n2 + n1 * 0.5) * 0.7 + tun * smooth(0.10, 0.36, n1 * 0.55 - n2 * 0.75) * 0.5 + (under > 0 ? (0.5 + smooth(1, 4, under)) * (1 - m) : 0); /* pale lichen on the tundra */
  w[3] = wetRock * 1.5 + streak * 0.35 + (under > 0 ? m * 2 : 0) + m * smooth(0.25, 0.6, n2 + 0.2) * 0.6 + b * smooth(0.0, 0.4, n1 - n2 * 0.4) * 0.6 * dry + smooth(1.1, 0.2, tr) * smooth(0.5, 0, hw) * 0.8;
  w[2] = streak * 0.9 + (low * (0.16 + 0.60 * lich - 0.34 * n2) * (1 - 0.5 * b) * (1 - 0.55 * yd) + 0.75 * m * smooth(-0.1, 0.3, n1 + n2 * 0.4) + tun * smooth(0.02, 0.34, n2 * 0.7 + n1 * 0.6) * 0.95) * dry;
  w[0] = (low * (0.46 + 0.40 * n2 + 0.22 * n3 + 0.30 * bC + 0.2 * cC) + tun * 0.98 + 0.45 * m + a * c.mea * 0.4) * dry * (0.85 + 0.4 * n2);
  w[1] = (0.85 * cH + 1.75 * bH + 0.03 + yd * 0.75 * smooth(-0.35, 0.3, n2 + n3 * 0.5) + tun * smooth(0.0, 0.4, n3 * 0.6 - n2 * 0.4) * 0.4) * dry * (0.85 + 0.5 * n1) * (1 - 0.6 * a);
  w[7] = (low * open * sedge * 0.85 + 0.6 * m + a * c.mea * 1.1 + b * 0.35 + tun * smooth(0.0, 0.34, -n1 + n2 * 0.4) * 0.85) * dry * (1 - 0.8 * rk);
}
function cover(o, k4, c) { // o = grass and sedge, fern, shrub, fallen leaves; c.clr = 0 on paths, rock and water, c.pads = 0 on trodden ground
  const { x, z, y, d, n1, n2, n3, cC, cH, can, bl, rk, clr, pads, beach, tun, low, sl } = c, open = smooth(0.7, 0.15, can), m = mus(x, z), a = del(x, z), b = burnt(x, z), sedge = smooth(0.02, -0.34, n1 + n2 * 0.3), tuft = smooth(0.24, 0.5, n2 * 0.6 - n1 * 0.5 + n3 * 0.2);
  o[k4] = smooth(0.12, 0.6, (low * open * smooth(0.68, 0.9, sedge) * 0.9 * (1 - yard(x, z)) + m * 0.85 * smooth(0.45, -0.15, n2 - n1 * 0.3) + a * 0.9 * c.mea * smooth(-0.05, 0.3, n2) + b * 0.7 * smooth(-0.1, 0.25, n1) + tun * 0.75 * tuft) * (1 - 0.95 * beach) * (1 - 0.6 * rk) * clr) * 0.92 * lerp(0.35, 1, pads) * 255;
  o[k4 + 1] = 0;
  o[k4 + 2] = clamp((tun * (0.5 + 0.9 * smooth(-0.3, 0.25, n1 + n2 * 0.4)) + m * 0.6 * smooth(-0.05, 0.3, n2) + low * smooth(0.0, 0.3, n2 * 0.8 + n1 * 0.4) * (0.35 + 0.6 * open) + a * c.mea * 0.4) * (1 - beach) * clr) * lerp(0.2, 1, pads) * 255;
  o[k4 + 3] = clamp(cH * 0.95 + 0.06 * cC + 0.45 * yard(x, z)) * c.land * (1 - 0.5 * beach) * 255;
}
const mixc = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
function farColor(x, z, y, ny) {
  const p = noise(x * 0.006 + 70, z * 0.006), p2 = noise(x * 0.019, z * 0.019 + 40), p3 = noise(x * 0.0031 + 9, z * 0.0031), plain = z < -500 && x > WEST(z) - 6 && x < EAST(z) + 6;
  const g = z < -1200 ? ice(x, z) : null; if (g && g[0] < 1.06) { const e = g[0], dirt = Math.max(smooth(0.82, 0.98, e), smooth(0.10, 0.03, Math.abs(e - 0.42)) * smooth(0.95, 0.5, g[1]), smooth(0.14, 0.0, g[1])); return mixc(mixc([0.46, 0.56, 0.61], [0.78, 0.83, 0.88], smooth(0.3, 0.8, g[1] + p * 0.2)), [0.20, 0.19, 0.175], dirt * 0.85); }
  if (plain && y < 40) { const b = braid(x, z), c = mixc([0.20, 0.187, 0.16], [0.25, 0.17, 0.05], smooth(0.12, 0.3, b) * smooth(-0.1, 0.25, p2) * 0.8 * smooth(-1300, -900, z)); return mixc(c, [0.24, 0.30, 0.31], smooth(0.07, 0.02, b) * 0.8); }
  let c = mixc([0.036, 0.047, 0.026], [0.30, 0.185, 0.022], smooth(0.0, 0.34, p + p2 * 0.5) * 0.8);
  const tun = mixc(mixc([0.150, 0.066, 0.030], [0.105, 0.036, 0.024], smooth(-0.2, 0.3, p)), [0.185, 0.130, 0.052], smooth(0, 0.35, p2)); c = mixc(c, tun, smooth(46, 74, y + p * 16));
  mount(x, z); const R = Math.sqrt(x * x + z * z), rib = MT.rib, on = smooth(60, 200, MT.e);
  c = mixc(c, mixc([0.122, 0.117, 0.108], [0.165, 0.155, 0.138], smooth(-0.2, 0.3, p2)), Math.max(smooth(0.86, 0.70, ny + p2 * 0.06), smooth(170, 280, y + p * 70 + p2 * 30)) * smooth(40, 90, y));
  const line = lerp(440, 300, smooth(900, 1900, R)) + p3 * 70 + on * (rib - 0.55) * 190, bare = on * smooth(0.60, 0.95, rib + p2 * 0.12) * smooth(0.80, 0.58, ny) * 0.85;
  return mixc(c, [0.94, 0.98, 1.04], smooth(-40, 55, y - line) * (1 - bare));
}

export default {
  id: 'alaska', name: 'Alaska', lake: 'Grayling Lake',
  sky: { lat: 62.5, doy: 244, noon: 14, moon: 0.13 },
  look: {
    ground: [[1.42, 0.78, 0.46, 0.55, 0.92], [1.5, 1.0, 0.30, 0.35, 1.05], [0.78, 0.90, 0.42, 0.65, 0.54], null, [1.02, 1.0, 0.95, 0.75, 1.0], [1.0, 1.0, 0.97, 0.75, 1.05], [1.02, 1.0, 0.96, 0.8, 1.05], [1.2, 0.95, 0.40, 0.4, 0.8]],
    bark: null, cards: 'cards', leafA: [1.0, 0.80, 0.5], leafB: [1.2, 1.06, 0.72], grass: [1.08, 0.94, 0.66], rock: [1.0, 1.0, 1.0], moss: 0.5,
    water: { absorb: [0.95, 0.62, 0.64], scatter: [0.052, 0.116, 0.122] }, far: { around: 440, steps: [1.022, 1.022], slope: 1, grain: 0.35, bump: 1.2 },
    cover: { shrub: [0.66, 1.7, 2.3], dry: [[0.33, 0.28, 0.13], [0.27, 0.185, 0.075]], green: [[0.20, 0.19, 0.06], [0.26, 0.23, 0.08]], greens: [0.55, 0.04], sedgeSize: [0.56, 0.46, 0.98, 0], litter: [[0.62, 0.38, 0.04], [0.56, 0.30, 0.03], [0.60, 0.42, 0.06], [0.26, 0.13, 0.045]], leaf: [0.75, 0.62], fern: 0, weed: [1.2, 0.9, 0.7], shrubSize: [0.42, 0.52] },
  },
  land: {
    POI, trails: TRAILS, streams: [{ path: wander(CREEK, 3), w: [1.0, 2.4], R: 20, bank: 0.13, draw: [1.3, 2.7, 3], wiggle: 0 }, { path: OUTLET, w: [5, 6.5], R: 30, bank: 0.04, draw: [5.3, 6.8, 0] }, { path: RIVER, w: [4.5, 6.5], R: 13, bank: 0.05, draw: [4.8, 6.8, 3] }, { path: BROOK, w: [0.5, 1.0], R: 9, bank: 0.2, draw: [0.8, 1.3, 3], wiggle: 0.5 }],
    pads: [['start', 12.5], ['camp', 11], ['lookout', 7], ['cache', 5], ['point', 4], ['delta', 5, 0.78]], open: ['start', 'camp', 'lookout', 'point'], sticks: [['camp', 14, 16], ['burn', 40, 40], ['start', 8, 20], ['riffle', 12, 20], ['cache', 10, 14], ['point', 8, 12], ['delta', 12, 30]],
    farCount: 13000, litter: { box: [-140, 130, -290, 262] }, /* where the lake lies, for shore stones and driftwood */ low: -7.8, sdf, bog, barren, meadow, rock, height, bed, shape, density, mix, grow, leans, farTree, paint, cover, farColor,
  },
  trees: [
  { n: 'White spruce', h: [12, 19], cr: 0.105, sp: 1.2, r: 0.0085, con: 1, can: 0.62, perch: 1, gives: 'bough needles pitch roots', f: 'conifer', o: { seed: 41, H: 16, R: 0.0085, bark: 'fir', base: 0.07, gap: 0.42, nb: 6, cr: 0.108, el0: -0.42, el1: 0.45, droop: 0.05, wide: 1.4, cards: [C.spruce], dead: 0.2, prof: (t) => Math.pow(1 - t, 0.62) * 0.95 + 0.04 } },
  { n: 'White spruce', h: [10, 16], cr: 0.12, sp: 1.15, r: 0.0088, con: 1, can: 0.62, perch: 1, gives: 'bough needles pitch roots', f: 'conifer', o: { seed: 57, H: 13, R: 0.0088, bark: 'fir', base: 0.05, gap: 0.38, nb: 6, cr: 0.125, el0: -0.38, el1: 0.5, droop: 0.05, wide: 1.38, cards: [C.spruce], prof: (t) => Math.pow(1 - t, 0.72) * 0.97 + 0.03, gapP: 0.1 } },
  { n: 'White spruce', h: [9, 14], cr: 0.135, sp: 1.15, r: 0.009, con: 1, can: 0.62, gives: 'bough needles pitch roots', f: 'conifer', o: { seed: 63, H: 11, R: 0.009, bark: 'fir', base: 0.03, gap: 0.35, nb: 6, cr: 0.15, el0: -0.3, el1: 0.55, droop: 0.06, wide: 1.35, cards: [C.spruce, C.spruce, C.firB] } },
  { n: 'Black spruce', h: [4.5, 8], cr: 0.1, sp: 0.8, r: 0.009, con: 1, can: 0.62, gives: 'bough roots', f: 'conifer', o: { seed: 43, H: 6.5, R: 0.009, bark: 'fir', base: 0.12, gap: 0.26, nb: 5, cr: 0.105, el0: -0.45, el1: 0.35, droop: 0.05, wide: 1.45, cards: [C.spruce], prof: (t) => (t > 0.76 ? 0.72 : 0.58 + 0.22 * Math.sin(t * 11)) * Math.pow(1 - t, 0.32) + 0.08, gapP: 0.2, bend: 0.012 } },
  { n: 'Black spruce', h: [3, 6], cr: 0.12, sp: 0.7, r: 0.0095, con: 1, can: 0.62, gives: 'bough roots', f: 'conifer', o: { seed: 47, H: 4.4, R: 0.0095, bark: 'fir', base: 0.08, gap: 0.21, nb: 5, cr: 0.125, el0: -0.4, el1: 0.4, droop: 0.05, wide: 1.45, cards: [C.spruce], prof: (t) => (t > 0.7 ? 0.8 : 0.55 + 0.2 * Math.sin(t * 13)) * Math.pow(1 - t, 0.36) + 0.08, gapP: 0.24, bend: 0.03 } },
  { n: 'Balsam poplar', h: [12, 19], cr: 0.19, sp: 1.6, r: 0.0098, con: 0, can: 0.55, leafy: 1, perch: 1, host: 'hard', f: 'hardwood', o: { seed: 61, H: 15.5, R: 0.0098, bark: 'maple', fork: 0.32, limbs: 13, subs: 3, el0: 0.65, el1: 1.15, up: 0.2, cr: 0.19, ch: 0.36, cy: 0.63, cards0: 170, cards1: 96, leaf: 1.95, droop: 0.35, wob: 0.06, cards: [C.aspen, C.birchA, C.mapleY] } },
  { n: 'Aspen', h: [10, 16], cr: 0.17, sp: 1.35, r: 0.0086, con: 0, can: 0.55, leafy: 1, f: 'hardwood', o: { seed: 83, H: 13.5, R: 0.0086, bark: 'aspen', bs: 0.8, fork: 0.42, limbs: 12, subs: 3, el0: 0.6, el1: 1.1, cr: 0.175, ch: 0.31, cy: 0.69, cards0: 140, cards1: 82, leaf: 1.65, droop: 0.4, wob: 0.06, cards: [C.aspen] } },
  { n: 'Aspen', h: [7, 12], cr: 0.18, sp: 1.15, r: 0.0084, con: 0, can: 0.55, leafy: 1, f: 'hardwood', o: { seed: 89, H: 9.8, R: 0.0084, bark: 'aspen', bs: 0.7, fork: 0.38, limbs: 11, subs: 3, el0: 0.6, el1: 1.15, cr: 0.185, ch: 0.33, cy: 0.67, cards0: 120, cards1: 70, leaf: 1.35, droop: 0.4, wob: 0.08, cards: [C.aspen, C.aspen, C.birchA] } },
  { n: 'Paper birch', h: [9, 14], cr: 0.19, sp: 1.35, r: 0.0088, con: 0, can: 0.55, leafy: 1, gives: 'bark fungus', host: 'birch', f: 'hardwood', o: { seed: 73, H: 12, R: 0.0088, bark: 'birch', bs: 0.7, stems: 2, fork: 0.32, limbs: 14, subs: 3, el0: 0.75, el1: 1.1, up: 0.1, cr: 0.2, ch: 0.36, cy: 0.64, cards0: 165, cards1: 95, leaf: 1.6, hang: 0.25, droop: 0.6, wob: 0.07, cards: [C.birchA, C.birchB, C.birchA] } },
  { n: 'Paper birch', h: [8, 13], cr: 0.2, sp: 1.3, r: 0.0088, con: 0, can: 0.3, leafy: 1, gives: 'bark fungus', host: 'birch', f: 'hardwood', o: { seed: 79, H: 10.5, R: 0.0088, bark: 'birch', bs: 0.6, stems: 1, fork: 0.3, limbs: 13, subs: 3, el0: 0.7, el1: 1.1, up: 0.1, cr: 0.205, ch: 0.36, cy: 0.62, cards0: 110, cards1: 64, leaf: 1.6, hang: 0.22, droop: 0.6, wob: 0.1, cards: [C.birchB, C.bare, C.birchA, C.bare] } },
  { n: 'Paper birch', h: [6, 11], cr: 0.21, sp: 1.2, r: 0.0086, con: 0, can: 0.55, leafy: 1, gives: 'bark fungus', host: 'birch', f: 'hardwood', o: { seed: 77, H: 8.5, R: 0.0086, bark: 'birch', bs: 0.55, stems: 3, fork: 0.28, limbs: 14, subs: 2, el0: 0.7, el1: 1.1, up: 0.1, cr: 0.22, ch: 0.37, cy: 0.61, cards0: 130, cards1: 76, leaf: 1.25, hang: 0.22, droop: 0.6, wob: 0.14, cards: [C.birchB, C.birchA] } },
  { n: 'Willow', h: [1.6, 4], cr: 0.42, sp: 0.8, r: 0.007, con: 0, can: 0.4, leafy: 1, small: 1, f: 'hardwood', o: { seed: 105, H: 2.8, R: 0.007, bark: 'maple', stems: 5, fork: 0.16, limbs: 12, subs: 1, el0: 0.65, el1: 1.2, cr: 0.42, ch: 0.44, cy: 0.56, cards0: 62, cards1: 38, leaf: 0.72, droop: 0.25, wob: 0.16, cards: [C.birchB, C.aspen, C.birchB] } },
  { n: 'Alder', h: [1.8, 3.8], cr: 0.46, sp: 0.85, r: 0.008, con: 0, can: 0.5, leafy: 1, small: 1, f: 'hardwood', o: { seed: 107, H: 2.8, R: 0.008, bark: 'fir', stems: 5, fork: 0.16, limbs: 12, subs: 1, el0: 0.45, el1: 1.05, cr: 0.46, ch: 0.42, cy: 0.55, cards0: 60, cards1: 36, leaf: 0.8, droop: 0.3, wob: 0.2, cards: [C.mapleY, C.aspen, C.bare] } },
  { n: 'Paper birch', h: [8, 13], cr: 0.18, sp: 1.3, r: 0.0088, con: 0, can: 0.14, leafy: 1, gives: 'bark fungus', host: 'birch', f: 'hardwood', o: { seed: 109, H: 10.5, R: 0.0088, bark: 'birch', bs: 0.6, stems: 2, fork: 0.3, limbs: 14, subs: 4, el0: 0.7, el1: 1.1, up: 0.1, cr: 0.2, ch: 0.37, cy: 0.62, cards0: 96, cards1: 54, leaf: 2.0, hang: 0.1, wob: 0.08, cards: [C.bare, C.bare, C.bare, C.bare, C.birchB] } },
  { n: 'Standing dead spruce', h: [7, 14], cr: 0.07, sp: 0.9, r: 0.0098, con: 0, can: 0.14, perch: 1, gives: 'limbs', host: 'dead', f: 'snag', o: { seed: 97, H: 11, R: 0.0098 } },
  { n: 'Young spruce', h: [1.2, 3.8], cr: 0.2, sp: 0.6, r: 0.01, con: 1, can: 0.62, small: 1, gives: 'bough needles', f: 'conifer', o: { seed: 101, H: 2.6, R: 0.01, bark: 'fir', base: 0.02, gap: 0.18, nb: 5, cr: 0.21, el0: -0.05, el1: 0.7, droop: 0.08, wide: 1.35, cards: [C.spruce, C.firB] } },
  { n: 'Young birch', h: [1.5, 4.2], cr: 0.26, sp: 0.6, r: 0.007, con: 0, can: 0.5, leafy: 1, small: 1, f: 'hardwood', o: { seed: 103, H: 3, R: 0.007, bark: 'birch', stems: 2, fork: 0.25, limbs: 8, subs: 1, el0: 0.7, el1: 1.15, cr: 0.27, ch: 0.42, cy: 0.62, cards0: 38, cards1: 27, leaf: 0.75, cards: [C.birchA, C.birchB, C.aspen] } },
  { n: 'White spruce', h: [8, 13], cr: 0.12, sp: 1.1, r: 0.0092, con: 1, can: 0.62, gives: 'bough needles pitch roots', f: 'conifer', o: { seed: 113, H: 10.5, R: 0.0092, bark: 'fir', base: 0.12, gap: 0.38, nb: 5, cr: 0.13, el0: -0.4, el1: 0.45, droop: 0.06, wide: 1.4, cards: [C.spruce], gapP: 0.22, bend: 0.02, prof: (t) => Math.pow(1 - t, 0.66) * 0.95 + 0.04, dead: 0.3 } },
  { n: 'Aspen', h: [8, 14], cr: 0.17, sp: 1.3, r: 0.0086, con: 0, can: 0.24, leafy: 1, f: 'hardwood', o: { seed: 127, H: 11.5, R: 0.0086, bark: 'aspen', bs: 0.75, fork: 0.4, limbs: 12, subs: 3, el0: 0.6, el1: 1.12, cr: 0.175, ch: 0.31, cy: 0.69, cards0: 90, cards1: 52, leaf: 1.6, droop: 0.4, wob: 0.07, cards: [C.aspen, C.bare, C.bare] } },
  { n: 'Dwarf spruce', h: [1.2, 3], cr: 0.26, sp: 0.8, r: 0.014, con: 1, can: 0.6, small: 1, gives: 'bough needles', f: 'conifer', o: { seed: 131, H: 2, R: 0.014, bark: 'fir', base: 0.02, gap: 0.14, nb: 6, cr: 0.27, el0: -0.1, el1: 0.6, droop: 0.05, wide: 1.4, cards: [C.spruce], prof: (t) => (t < 0.35 ? 1 : 0.52) * Math.pow(1 - t, 0.6) + 0.06, bend: 0.03, gapP: 0.2 } },
  ],
};
