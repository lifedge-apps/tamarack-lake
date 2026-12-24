// Michigan: a cold brown lake among pines and maples, early October. The land, the trees and everything that belongs only here.
import { clamp, lerp, smooth, noise, fbm, ridged, hash2 } from '../../util.js';
import { ell, smin, segD, gau, CARD as C } from '../shape.js';

const POI = {
  start:   { x: 112, z: 9, name: 'Wreck Beach', note: 'Where the squall put me ashore.' },
  camp:    { x: 141, z: 17, name: 'Birch Terrace', note: 'Level ground above the beach, out of the wet.' },
  cabin:   { x: -208, z: -30, name: "Trapper's Cabin", note: 'Log cabin under the red pines on the west shore.' },
  dam:     { x: 38, z: 97, name: 'Beaver Dam', note: 'Outlet of the lake. Good dry sticks.' },
  spring:  { x: 236, z: -266, name: 'Cold Spring', note: 'Clean water straight out of the hill.' },
  cascade: { x: 176, z: -176, name: 'Step Falls', note: 'The creek drops over a ledge here.' },
  lookout: { x: -96, z: -204, name: 'Survey Rock', rough: 1, note: 'Bald rock above the lake. You can see the whole basin.' },
  point:   { x: -8, z: -42, name: 'Signal Point', note: 'Open on three sides. A fire here shows across the lake.' },
  island:  { x: -50, z: 14, name: 'Loon Island', note: 'A hump of spruce in the middle of the lake.' },
  barrens: { x: 240, z: 160, name: 'Blueberry Barrens', note: 'Open sand plain, red with blueberry bushes. Bear sign.' },
  meadow:  { x: 128, z: 188, name: 'Deer Meadow', note: 'Old beaver meadow. Tracks at dusk and dawn.' },
  bog:     { x: -186, z: 126, name: 'Tamarack Bog', note: 'Gold tamaracks, soft footing, cranberries.' },
  den:     { x: -330, z: -250, name: 'Wolf Ridge', rough: 1, note: 'Scat and big tracks. Not a place to camp.' },
};
const TRAILS = [
  [[116, 12], [128, 15], [141, 17], [150, 4], [146, -22], [142, -52], [142, -84], [158, -114], [172, -140], [193, -172], [217, -206], [240, -244], [243, -262]],
  [[172, -140], [152, -134], [128, -162], [92, -182], [44, -190], [0, -196], [-48, -200], [-96, -204]],
  [[-96, -204], [-132, -176], [-162, -138], [-176, -98], [-190, -62], [-208, -30]],
  [[-208, -30], [-202, 8], [-196, 44], [-178, 74], [-150, 96], [-112, 98], [-70, 92], [-28, 96], [10, 106], [38, 104]],
  [[38, 104], [70, 118], [98, 146], [128, 188], [172, 182], [212, 168], [240, 160]],
  [[240, 160], [226, 118], [196, 76], [168, 42], [141, 17]],
  [[-48, -200], [-42, -160], [-36, -124], [-34, -96], [-20, -62], [-8, -42]],
];
const CREEK = [[236, -268, 24.2], [226, -250, 22.3], [214, -232, 20.2], [208, -214, 18.4], [198, -200, 17], [187, -188, 15.6], [179, -179, 14.6], [173, -172, 9.4], [164, -160, 7.8], [158, -142, 6.2], [146, -126, 4.7], [140, -108, 3.3], [126, -96, 1.9], [114, -84, .8], [102, -70, .05], [92, -60, 0]];
const OUTLET = [[38, 90, 0], [38, 96, 0], [39, 101, -1.7], [46, 128, -2], [36, 172, -2.4], [56, 228, -3], [48, 300, -3.8], [72, 380, -4.7], [64, 470, -5.9], [80, 600, -7.5]];

function sdf(x, z) { // negative inside the lake
  let d = ell(x, z, -5, 5, 118, 58, -0.17);
  d = smin(d, ell(x, z, -112, 38, 46, 36, 0.3), 24);
  d = smin(d, ell(x, z, 82, -48, 40, 28, 0.45), 18);
  d = smin(d, ell(x, z, 36, 62, 40, 29, 0), 18);
  const p = segD(x, z, -34, -100, -8, -38) - lerp(16, 8, segD.t);
  d = -smin(-d, p, 9);
  return d + noise(x * 0.021, z * 0.021 + 7) * 7 + noise(x * 0.072 + 31, z * 0.072) * 2.3 + noise(x * 0.23, z * 0.23 + 3) * 0.7;
}
const bog = (x, z) => { const q = Math.sqrt((x + 188) * (x + 188) * 0.81 + (z - 126) * (z - 126)); return q > 118 ? 0 : smooth(92, 50, q + noise(x * 0.03, z * 0.03 + 90) * 18); };
const barren = (x, z) => { const q = Math.sqrt((x - 240) * (x - 240) + (z - 160) * (z - 160) * 1.32); return q > 86 ? 0 : smooth(66, 38, q + noise(x * 0.035 + 12, z * 0.035) * 14); };
const meadow = (x, z) => { const q = Math.sqrt((x - 128) * (x - 128) + (z - 188) * (z - 188)); return q > 73 ? 0 : smooth(56, 34, q + noise(x * 0.04, z * 0.04 + 44) * 12); };
const rock = (x, z) => { const r = segD(x, z, -215, -172, 60, -224); return r > 162 ? 0 : smooth(120, 60, r + noise(x * 0.02, z * 0.02 + 150) * 30); };


function height(x, z, d) {
  const r = Math.sqrt(x * x + z * z);
  let hill = 0;
  { const q = segD(x, z, -215, -188, 60, -232), side = lerp(64, 135, smooth(34, -34, z - lerp(-188, -232, segD.t))); if (q < 400) hill += 47 * Math.exp(-(q * q) / (side * side)); }
  hill += 35 * gau(x, z, 350, 40, 150, 200) + 15 * gau(x, z, 262, -120, 90, 95) + 13 * gau(x, z, 240, 165, 105, 90) + 20 * gau(x, z, 236, -285, 85, 70);
  { const q = segD(x, z, -350, -140, -345, 170); hill += 35 * Math.exp(-((q / 96) ** 2)); }
  hill += 15 * gau(x, z, -120, 370, 130, 100) + 23 * gau(x, z, 215, 370, 130, 110);
  const far = smooth(330, 900, r); if (far > 0) hill += far * (22 + 58 * (fbm(x * 0.0021 + 5, z * 0.0021, 4) + 0.35));
  const A = smooth(4, 75, d);
  let h = 1.15 * (1 - Math.exp(-Math.max(d, 0) / 9)) + 0.022 * Math.min(Math.max(d, 0), 160) + hill * smooth(6, 100, d);
  h += A * (fbm(x * 0.0078, z * 0.0078 + 3, 4) * 8.5 + fbm(x * 0.041 + 9, z * 0.041, 3) * 1.7) + smooth(1, 16, d) * (noise(x * 0.16, z * 0.16) * 0.3 + noise(x * 0.43, z * 0.43) * 0.085);
  const rk = rock(x, z) * smooth(8, 40, d);
  if (rk > 0.01) { const step = 8.5, g = (h + noise(x * 0.03, z * 0.03) * 5 + noise(x * 0.011 + 8, z * 0.011) * 9) / step, f = g - Math.floor(g); h += rk * smooth(-0.25, 0.3, noise(x * 0.017, z * 0.017 + 210)) * 0.86 * (smooth(0.36, 0.64, f) - f) * step + rk * (ridged(x * 0.06, z * 0.06, 3) - 0.6) * 2.2; }
  return h;
}
function bed(x, z, d) {
  const steep = lerp(1, 0.42, smooth(70, 105, x) * smooth(-45, -20, z)) * lerp(1, 1.9, smooth(-30, -60, z) * smooth(60, 20, x));
  const s = -d * steep;
  return -(0.075 * Math.min(s, 6) + 11 * (1 - Math.exp(-Math.max(s - 3, 0) / 26)) ** 1.5) + noise(x * 0.09, z * 0.09) * 0.35 * smooth(6, 30, -d);
}

function shape(x, z, d, y) { // bog, old beaver meadow, island
  const b = bog(x, z); if (b > 0) { let q = 0.34 + noise(x * 0.09, z * 0.09) * 0.34 + noise(x * 0.31, z * 0.31) * 0.12; const pool = smooth(0.26, 0.4, noise(x * 0.047 + 50, z * 0.047)); q = lerp(q, -0.55, pool * smooth(0.6, 0.95, b)); if (d > 0) y = lerp(y, q, b); }
  const m = meadow(x, z); if (m > 0 && d > 0) y = lerp(y, 3 + noise(x * 0.05, z * 0.05) * 0.5, m * 0.92);
  const isl = Math.hypot((x + 50) * 0.92, z - 14) + noise(x * 0.12, z * 0.12) * 3; if (isl < 34) y = lerp(y, 2.6 * smooth(13, 3, isl) + 0.35 - smooth(9, 24, isl) * 3.2, smooth(32, 12, isl));
  return y;
}
// how thickly trees stand at a spot, 0 to 1. c = {x, z, d: distance to the lake, h, bog, bar, mea, rk, sl: slope}
const pd = (c, p, a, b) => smooth(a, b, Math.hypot(c.x - p.x, c.z - p.z));
function density(c) {
  const { x, z, d } = c; let den = 0.6 + 0.3 * noise(x * 0.02, z * 0.02 + 20) + 0.12 * noise(x * 0.07, z * 0.07);
  den = (den + 0.25 * smooth(34, 10, d) * (1 - c.bog)) * smooth(1.5, 6, d + noise(x * 0.1, z * 0.1) * 4) * (1 - 0.96 * c.mea) * (1 - 0.9 * c.bar) * lerp(1, 0.86, c.bog) * smooth(0.52, 0.34, c.sl);
  den *= pd(c, POI.camp, 9, 17) * pd(c, POI.cabin, 9, 17) * pd(c, POI.start, 8, 18) * pd(c, POI.spring, 3, 8) * pd(c, POI.lookout, 10, 26) * pd(c, POI.point, 7, 16) * pd(c, POI.den, 7, 14);
  if (c.rk > 0.5 && c.h > 38) den *= 0.45; return den;
}
function mix(w, c) { // which trees: a weight for each of the twenty kinds
  const { x, z, d, h, bog, bar } = c;
  const west = smooth(-140, -230, x) * smooth(150, 60, z), north = smooth(-100, -150, z), east = smooth(150, 215, x) * smooth(-230, -150, z), south = smooth(110, 170, z), pt = noise(x * 0.013 + 70, z * 0.013), pt2 = noise(x * 0.018, z * 0.018 + 300);
  const base = (1 - bog) * (1 - bar);
  w[2] += base * 1; w[3] += base * 0.6; w[4] += base * 0.8; w[11] += base * 0.6; w[12] += base * 0.35; w[13] += base * (0.35 + smooth(0, 0.4, pt2)); w[14] += base * 0.3; w[8] += base * smooth(0, 0.35, pt) * 1.4; w[10] += base * smooth(-0.05, -0.35, pt) * 1.2; w[9] += base * 0.35; w[0] += base * 0.22; w[15] += 0.09; w[16] += base * 0.5; w[17] += base * 0.35; w[19] += base * 0.1;
  if (west > 0) { for (let n = 0; n < 20; n++) w[n] *= 1 - 0.85 * west; w[1] += 2.8 * west; w[0] += 1.4 * west; w[12] += 0.3 * west; w[16] += 0.35 * west; }
  if (north > 0) { const top = smooth(20, 40, h); w[0] += north * (0.6 + 1.2 * top); w[1] += north * 1.3 * top; w[4] += north * 1.2; w[2] += north * 0.6; for (const n of [8, 9, 10, 13]) w[n] *= 1 - 0.65 * north; }
  if (east > 0) { for (let n = 0; n < 20; n++) w[n] *= 1 - 0.72 * east; w[8] += 2.1 * east * smooth(-0.3, 0.3, pt); w[9] += 1.5 * east; w[10] += 1.2 * east * smooth(0.2, -0.3, pt); w[11] += 0.6 * east; w[19] += 0.35 * east; w[17] += 0.8 * east; w[0] += 0.12 * east; }
  if (south > 0) { w[13] += 1.3 * south * base; w[14] += 0.8 * south * base; w[11] += 0.5 * south * base; }
  if (d < 26 && bog < 0.2) { const s = smooth(26, 8, d); w[18] += 2.4 * s; w[11] += 1.1 * s; w[10] += 0.9 * s; w[2] += 0.5 * s; w[1] *= 1 - 0.6 * s; }
  { const sw = smooth(-30, -100, x) * smooth(28, 66, z) * smooth(70, 14, d) * (1 - bog); if (sw > 0) { w[6] += 2.8 * sw; w[7] += 1.2 * sw; } }
  if (bog > 0) { w[6] += 2.6 * bog; w[7] += 2.4 * bog; w[5] += 1.8 * bog; w[15] += 0.45 * bog; }
  if (bar > 0) { w[1] += 1.2 * bar; w[12] += 0.6 * bar; w[16] += 0.6 * bar; }
}
const grow = (c, t, ht) => { if (c.bog > 0.4 && t !== 15) ht *= 0.72; if (c.bar > 0.4) ht *= 0.5; if (c.rk > 0.6 && c.h > 34) ht *= 0.7; return ht; };
const leans = (t, d) => t === 18 || (t === 11 && d < 10);
function farTree(r, x, z) { const p = noise(x * 0.006 + 70, z * 0.006), q = r(); let t = q < 0.2 ? 0 : q < 0.42 ? 2 : q < 0.62 ? 4 : p > 0.05 ? r.pick([8, 9, 13]) : r.pick([10, 11, 13]); if (z < -500 && q < 0.75) t = r.pick([0, 1, 4]); return t; }
// what the ground is made of: w = needles, leaves, moss, mud, sand, gravel, rock, grass
function paint(w, c) {
  const { x, z, y, d, sl, n1, n2, cC, cH, bC, bH, can, bl, under, hw, tr, ck, bog, bar, mea, rk } = c;
  const beach = c.beach = smooth(70, 100, x) * smooth(-34, -14, z) * smooth(58, 34, z) + 0.6 * smooth(0.1, 0.4, noise(x * 0.012 + 200, z * 0.012));
  const shoreBand = smooth(1.2, 0.35, y + n2 * 0.3) * smooth(24, 8, d);
  w[6] = smooth(0.2, 0.36, sl + n2 * 0.05) * (0.45 + rk) * 1.6 + rk * smooth(0.12, 0.42, n1 + (y > 34 ? 0.34 : 0)) * 1.4;
  w[4] = beach * shoreBand * 2.2 + bar * (0.5 + n2) * 0.8 + (under > 0 ? beach * smooth(3.4, 1.2, under) * 2 : 0);
  w[5] = smooth(0.42, 0.1, Math.abs(y - 0.03 + n2 * 0.12)) * smooth(12, 3, Math.abs(d)) * (1 - bog) * (0.7 + 1.5 * smooth(-0.1, 0.4, n1)) + smooth(1.4, -0.3, ck) * 1.7 + (under > 0 ? smooth(2.5, 0.4, under) * (1 - beach) * 0.9 : 0);
  w[3] = (under > 0 ? smooth(1.2, 3.6, under) * 1.6 + bog : 0) + bog * smooth(0.15, 0.55, n2 + 0.2) * 0.8 + smooth(1.1, 0.2, tr) * smooth(0.5, 0, hw) * 0.8;
  w[2] = (0.35 * cC * smooth(-0.05, 0.35, n1) + 0.9 * bog + 0.5 * c.wet * can + rk * 0.35 * smooth(0, 0.3, n2)) * (under > 0 ? 0 : 1);
  w[0] = (0.75 * cC + 0.95 * bC + 0.06 + bar * 0.4) * (under > 0 ? 0 : 1) * (0.75 + 0.5 * n2);
  w[1] = (0.75 * cH + 1.15 * bH + 0.05) * (under > 0 ? 0 : 1) * (0.85 + 0.5 * n1);
  w[7] = (smooth(0.4, 0.1, bl) * smooth(0.75, 0.1, can) * (0.7 + 0.7 * n1) + mea * 2.2 + smooth(0.4, 1.4, y) * smooth(22, 8, d) * 0.4) * (under > 0 ? 0 : 1) * (1 - 0.8 * rk) * (1 - 0.7 * bar);
}
function cover(o, k4, c) { // o = grass and sedge, fern, shrub, fallen leaves; c.clr = 0 on paths, rock and water, c.pads = 0 on trodden ground
  const { y, d, n1, n2, cC, cH, can, bl, bog, bar, mea, rk, clr, pads, beach } = c, open = 1 - can;
  o[k4] = clamp((0.1 + 0.42 * smooth(0.5, 0.12, bl) * smooth(0.65, 0.15, can) * (0.7 + n1) + mea * 0.95 + bog * 0.62 + smooth(0.15, 0.7, y) * smooth(1.7, 0.9, y) * smooth(20, 6, d) * 0.65 * (1 - beach * 0.6)) * (1 - 0.65 * bar) * clr * smooth(0.02, 0.12, y + (d > 30 ? 9 : 0))) * lerp(0.35, 1, pads) * 255;
  o[k4 + 1] = clamp((smooth(0.02, 0.36, n1 + n2 * 0.3) * smooth(0.15, 0.5, can) * 0.9 + c.wet * can * 0.4) * (1 - bar) * (1 - bog * 0.8) * (1 - mea) * (1 - rk * 0.7) * clr * (1 - beach * smooth(16, 6, d))) * pads * 255;
  o[k4 + 2] = clamp((bar * (0.55 + 0.9 * n2 + 0.2) + bog * 0.34 * smooth(-0.1, 0.3, n2) + rk * open * 0.5 * smooth(0, 0.3, n1) + 0.16 * smooth(0.2, 0.4, n2) * open) * clr * (1 - beach * smooth(16, 6, d))) * pads * 255;
  o[k4 + 3] = clamp(cH * 0.95 + 0.12 * cC) * c.land * 255;
}
function farColor(x, z) { const p = noise(x * 0.006 + 70, z * 0.006), p2 = noise(x * 0.02, z * 0.02 + 40), con = smooth(-0.15, 0.25, p2 + (z < -300 ? 0.25 : 0)); const h = p > 0.05 ? [0.30, 0.17, 0.045] : [0.27, 0.10, 0.04], cc = [0.045, 0.062, 0.034]; return h.map((v, i) => v * (1 - con) + cc[i] * con); }

export default {
  id: 'michigan', name: 'Michigan', lake: 'Tamarack Lake',
  sky: { lat: 46.7, doy: 274.5, noon: 13.5, moon: 0.13 }, // the seven-day story starts on the first of October
  look: {
    ground: null, bark: null, cards: 'cards', leafA: [0.88, 0.62, 0.42], leafB: [1.12, 1.0, 0.72], grass: [1.12, 0.98, 0.66], rock: [1.2, 1.12, 1.02], moss: 1,
    water: { absorb: [0.62, 0.60, 1.05], scatter: [0.030, 0.034, 0.017] },
    cover: { dry: [[0.42, 0.30, 0.13], [0.30, 0.19, 0.08]], green: [[0.13, 0.17, 0.045], [0.20, 0.21, 0.06]], greens: [0.72, 0], litter: [[0.42, 0.055, 0.018], [0.55, 0.20, 0.028], [0.58, 0.36, 0.05], [0.23, 0.115, 0.045]], leaf: [0.42, 0.62], fern: [1.85, 1.06, 0.52], weed: [1.15, 1.0, 0.7] },
  },
  land: {
    POI, trails: TRAILS, streams: [{ path: CREEK, w: [0.7, 2.4], R: 22, bank: 0.13, draw: [0.95, 2.7, 3] }, { path: OUTLET, w: [2.6, 3.4], R: 34, bank: 0.075, draw: [2.9, 3.7, 0] }],
    pads: [['camp', 11, 2.7], ['cabin', 11, 5.2], ['lookout', 8], ['point', 6, 1.5], ['barrens', 14], ['den', 12]], open: ['cabin', 'camp', 'point', 'lookout'], sticks: [['dam', 34, 15], ['camp', 14, 16], ['start', 10, 18], ['point', 12, 14], ['island', 8, 11], ['cabin', 10, 20]],
    sdf, bog, barren, meadow, rock, height, bed, shape, density, mix, grow, leans, farTree, paint, cover, farColor,
  },
  trees: [
  { n: 'White pine', h: [23, 32], cr: 0.17, sp: 1.9, r: 0.0105, con: 1, can: 0.62, perch: 1, gives: 'needles pitch', f: 'pine', o: { seed: 11, H: 27, R: 0.0105, base: 0.36, whorls: 15, nb: 5, cr: 0.2, el0: -0.08, el1: 0.55, curl: 0.35, pl: 5, wide: 1.25, bend: 0.006, snags: 9, cards: [C.pineA, C.pineA, C.pineB], prof: (t) => Math.pow(1 - t, 0.62) * (0.72 + 0.28 * Math.sin(t * 21)) + 0.12 } },
  { n: 'Red pine', h: [19, 27], cr: 0.14, sp: 1.8, r: 0.0098, con: 1, can: 0.62, perch: 1, gives: 'needles pitch', f: 'pine', o: { seed: 23, H: 23, R: 0.0098, base: 0.52, whorls: 12, nb: 5, cr: 0.165, el0: 0.0, el1: 0.7, curl: 0.5, pl: 5, wide: 1.35, bend: 0.004, snags: 7, cards: [C.pineB, C.pineB, C.pineA], prof: (t) => Math.sqrt(Math.max(0, 1 - (t * 1.15 - 0.22) ** 2)) * 0.92 + 0.08 } },
  { n: 'Balsam fir', h: [10, 17], cr: 0.17, sp: 1.3, r: 0.0092, con: 1, can: 0.62, gives: 'bough', f: 'conifer', o: { seed: 31, H: 14, R: 0.0092, bark: 'fir', base: 0.07, gap: 0.4, nb: 6, cr: 0.185, el0: -0.22, el1: 0.62, droop: 0.16, wide: 1.22, cards: [C.firA, C.firB], dead: 0.25 } },
  { n: 'Balsam fir', h: [8, 14], cr: 0.15, sp: 1.1, r: 0.0092, con: 1, can: 0.62, gives: 'bough', f: 'conifer', o: { seed: 37, H: 11, R: 0.0092, bark: 'fir', base: 0.04, gap: 0.36, nb: 6, cr: 0.165, el0: -0.12, el1: 0.6, droop: 0.12, wide: 1.25, cards: [C.firB, C.firA] } },
  { n: 'White spruce', h: [13, 21], cr: 0.14, sp: 1.3, r: 0.0088, con: 1, can: 0.62, gives: 'bough pitch roots', f: 'conifer', o: { seed: 41, H: 17, R: 0.0088, bark: 'fir', base: 0.1, gap: 0.46, nb: 6, cr: 0.15, el0: -0.36, el1: 0.5, droop: 0.06, wide: 1.25, cards: [C.spruce], dead: 0.3 } },
  { n: 'Black spruce', h: [7, 13], cr: 0.1, sp: 0.9, r: 0.008, con: 1, can: 0.62, gives: 'bough pitch roots', f: 'conifer', o: { seed: 43, H: 10, R: 0.008, bark: 'fir', base: 0.14, gap: 0.33, nb: 5, cr: 0.095, el0: -0.4, el1: 0.35, droop: 0.05, wide: 1.4, cards: [C.spruce], prof: (t) => (0.65 + 0.35 * Math.sin(t * 9)) * Math.pow(1 - t, 0.5) + 0.12, gapP: 0.16 } },
  { n: 'Tamarack', h: [11, 18], cr: 0.16, sp: 1.2, r: 0.0088, con: 1, can: 0.62, f: 'conifer', o: { seed: 47, H: 14.5, R: 0.0088, bark: 'fir', base: 0.12, gap: 0.42, nb: 5, cr: 0.175, el0: -0.1, el1: 0.6, droop: 0.2, wide: 1.2, cards: [C.tamarack], gapP: 0.18, bend: 0.01 } },
  { n: 'Tamarack', h: [8, 13], cr: 0.16, sp: 1, r: 0.0088, con: 1, can: 0.62, f: 'conifer', o: { seed: 53, H: 10.5, R: 0.0088, bark: 'fir', base: 0.1, gap: 0.38, nb: 4, cr: 0.18, el0: -0.05, el1: 0.55, droop: 0.22, wide: 1.2, cards: [C.tamarack], gapP: 0.25, bend: 0.014 } },
  { n: 'Sugar maple', h: [13, 20], cr: 0.29, sp: 2.1, r: 0.0112, con: 0, can: 0.55, leafy: 1, host: 'hard', f: 'hardwood', o: { seed: 61, H: 16.5, R: 0.0112, bark: 'maple', fork: 0.27, limbs: 11, subs: 4, el0: 0.5, el1: 1.05, cr: 0.3, ch: 0.38, cy: 0.62, cards0: 190, cards1: 105, leaf: 2.5, cards: [C.mapleO, C.mapleO, C.mapleO, C.mapleY] } },
  { n: 'Sugar maple', h: [14, 21], cr: 0.28, sp: 2.1, r: 0.0108, con: 0, can: 0.55, leafy: 1, host: 'hard', f: 'hardwood', o: { seed: 67, H: 17.5, R: 0.0108, bark: 'maple', fork: 0.32, limbs: 11, subs: 4, el0: 0.55, el1: 1.1, cr: 0.285, ch: 0.36, cy: 0.64, cards0: 190, cards1: 105, leaf: 2.55, cards: [C.mapleY, C.mapleY, C.mapleO] } },
  { n: 'Red maple', h: [11, 18], cr: 0.27, sp: 1.9, r: 0.0104, con: 0, can: 0.55, leafy: 1, host: 'hard', f: 'hardwood', o: { seed: 71, H: 14.5, R: 0.0104, bark: 'maple', fork: 0.26, limbs: 10, subs: 4, el0: 0.6, el1: 1.1, cr: 0.28, ch: 0.36, cy: 0.62, cards0: 170, cards1: 95, leaf: 2.25, cards: [C.mapleR, C.mapleR, C.mapleR, C.mapleO] } },
  { n: 'Paper birch', h: [12, 18], cr: 0.2, sp: 1.5, r: 0.0088, con: 0, can: 0.55, leafy: 1, gives: 'bark fungus', host: 'birch', f: 'hardwood', o: { seed: 73, H: 15, R: 0.0088, bark: 'birch', bs: 0.7, stems: 2, fork: 0.34, limbs: 14, subs: 3, el0: 0.75, el1: 1.1, up: 0.1, cr: 0.21, ch: 0.36, cy: 0.64, cards0: 170, cards1: 98, leaf: 1.9, hang: 0.25, droop: 0.6, wob: 0.06, cards: [C.birchA, C.birchB, C.birchA] } },
  { n: 'Paper birch', h: [10, 15], cr: 0.21, sp: 1.4, r: 0.0088, con: 0, can: 0.55, leafy: 1, gives: 'bark fungus', host: 'birch', f: 'hardwood', o: { seed: 79, H: 12.5, R: 0.0088, bark: 'birch', bs: 0.6, stems: 1, fork: 0.3, limbs: 12, subs: 3, el0: 0.7, el1: 1.1, up: 0.1, cr: 0.215, ch: 0.36, cy: 0.62, cards0: 135, cards1: 81, leaf: 1.75, hang: 0.22, droop: 0.6, wob: 0.1, cards: [C.birchB, C.birchA] } },
  { n: 'Aspen', h: [14, 21], cr: 0.18, sp: 1.5, r: 0.0086, con: 0, can: 0.55, leafy: 1, f: 'hardwood', o: { seed: 83, H: 17.5, R: 0.0086, bark: 'aspen', bs: 0.8, fork: 0.48, limbs: 12, subs: 3, el0: 0.6, el1: 1.1, cr: 0.185, ch: 0.29, cy: 0.72, cards0: 140, cards1: 85, leaf: 1.95, droop: 0.4, wob: 0.05, cards: [C.aspen] } },
  { n: 'Aspen', h: [10, 16], cr: 0.18, sp: 1.3, r: 0.0084, con: 0, can: 0.55, leafy: 1, f: 'hardwood', o: { seed: 89, H: 13, R: 0.0084, bark: 'aspen', bs: 0.7, fork: 0.42, limbs: 11, subs: 3, el0: 0.6, el1: 1.15, cr: 0.185, ch: 0.31, cy: 0.69, cards0: 120, cards1: 71, leaf: 1.65, droop: 0.4, wob: 0.07, cards: [C.aspen] } },
  { n: 'Standing dead pine', h: [8, 17], cr: 0.08, sp: 0.9, r: 0.011, con: 0, can: 0.16, perch: 1, gives: 'limbs', host: 'dead', f: 'snag', o: { seed: 97, H: 12.5, R: 0.011 } },
  { n: 'Young fir', h: [1.4, 4.2], cr: 0.24, sp: 0.6, r: 0.01, con: 1, can: 0.62, small: 1, gives: 'bough', f: 'conifer', o: { seed: 101, H: 2.8, R: 0.01, bark: 'fir', base: 0.02, gap: 0.2, nb: 5, cr: 0.26, el0: 0.05, el1: 0.7, droop: 0.1, wide: 1.35, cards: [C.firA, C.firB] } },
  { n: 'Young maple', h: [1.5, 4.5], cr: 0.3, sp: 0.6, r: 0.007, con: 0, can: 0.55, leafy: 1, small: 1, f: 'hardwood', o: { seed: 103, H: 3, R: 0.007, bark: 'maple', stems: 2, fork: 0.25, limbs: 8, subs: 1, el0: 0.6, el1: 1.1, cr: 0.32, ch: 0.42, cy: 0.62, cards0: 34, cards1: 25, leaf: 0.85, cards: [C.mapleO, C.mapleY, C.mapleR] } },
  { n: 'White cedar', h: [8, 13], cr: 0.16, sp: 1.1, r: 0.0125, con: 1, can: 0.62, gives: 'bough', f: 'conifer', o: { seed: 107, H: 10.5, R: 0.0125, bark: 'cedar', bs: 0.7, base: 0.08, gap: 0.36, nb: 7, cr: 0.185, el0: 0.12, el1: 0.85, droop: 0.3, wide: 1.35, cards: [C.firB], prof: (t) => Math.pow(1 - t, 0.6) * 0.95 + 0.06, bend: 0.012 } },
  { n: 'Sugar maple', h: [12, 19], cr: 0.24, sp: 1.8, r: 0.0105, con: 0, can: 0.16, leafy: 1, f: 'hardwood', o: { seed: 109, H: 15.5, R: 0.0105, bark: 'maple', fork: 0.28, limbs: 12, subs: 4, el0: 0.55, el1: 1.1, cr: 0.27, ch: 0.38, cy: 0.62, cards0: 100, cards1: 57, leaf: 2.7, cards: [C.bare, C.bare, C.bare, C.bare, C.mapleO] } },
  ],
};
