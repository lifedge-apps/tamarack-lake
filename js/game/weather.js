// Eight days of October weather: a front, a night of thunder, a hard frost, gales, then snow. Seeded, so each game differs.
import { mulberry, lerp, clamp, smooth, damp } from '../util.js';
import { setG } from '../render/globals.js';

const d = (n, h) => (n - 1) * 24 + h;
//        time        cover rain  snow  wind  haze  mist  thund auror cirr
const KEYS = [
  [d(1, 0),   0.34, 0,    0,    0.24, 0.30, 0.00, 0,    0,    0.4],
  [d(1, 15),  0.30, 0,    0,    0.24, 0.30, 0.02, 0,    0,    0.4],
  [d(1, 19),  0.14, 0,    0,    0.10, 0.35, 0.10, 0,    0,    0.3],
  [d(2, 2),   0.10, 0,    0,    0.05, 0.45, 0.40, 0,    0,    0.2],
  [d(2, 6.5), 0.35, 0,    0,    0.03, 0.80, 1.00, 0,    0,    0.3],
  [d(2, 9.5), 0.40, 0,    0,    0.12, 0.60, 0.45, 0,    0,    0.4],
  [d(2, 12),  0.45, 0,    0,    0.34, 0.35, 0.05, 0,    0,    0.6],
  [d(2, 17),  0.55, 0,    0,    0.42, 0.30, 0.02, 0,    0,    0.7],
  [d(2, 23),  0.62, 0,    0,    0.26, 0.35, 0.10, 0,    0,    0.6],
  [d(3, 6),   0.86, 0,    0,    0.30, 0.55, 0.25, 0,    0,    0.3],
  [d(3, 9.5), 0.95, 0.30, 0,    0.34, 0.70, 0.20, 0,    0,    0],
  [d(3, 14),  0.95, 0.50, 0,    0.42, 0.75, 0.15, 0,    0,    0],
  [d(3, 17.5),0.88, 0.14, 0,    0.30, 0.65, 0.25, 0,    0,    0],
  [d(3, 20.5),1.00, 0.72, 0,    0.70, 0.60, 0.05, 0.65, 0,    0],
  [d(3, 23.5),1.00, 1.00, 0,    0.92, 0.60, 0.05, 1.00, 0,    0],
  [d(4, 2.5), 1.00, 0.65, 0,    0.62, 0.65, 0.10, 0.45, 0,    0],
  [d(4, 5.5), 0.92, 0.16, 0,    0.22, 0.75, 0.45, 0.05, 0,    0],
  [d(4, 9),   0.78, 0,    0,    0.16, 0.65, 0.40, 0,    0,    0.2],
  [d(4, 14),  0.52, 0,    0,    0.26, 0.40, 0.06, 0,    0,    0.4],
  [d(4, 20),  0.30, 0,    0,    0.12, 0.35, 0.15, 0,    0,    0.4],
  [d(5, 2),   0.06, 0,    0,    0.06, 0.30, 0.45, 0,    0,    0.1],
  [d(5, 7),   0.05, 0,    0,    0.03, 0.35, 0.85, 0,    0,    0.2],
  [d(5, 11),  0.06, 0,    0,    0.12, 0.18, 0.05, 0,    0,    0.3],
  [d(5, 18),  0.05, 0,    0,    0.10, 0.16, 0.02, 0,    0,    0.3],
  [d(5, 21.5),0.02, 0,    0,    0.06, 0.15, 0.10, 0,    1.00, 0],
  [d(6, 2),   0.05, 0,    0,    0.12, 0.18, 0.15, 0,    0.85, 0],
  [d(6, 6),   0.45, 0,    0,    0.45, 0.30, 0.02, 0,    0.1,  0.5],
  [d(6, 10),  0.85, 0.05, 0,    0.78, 0.45, 0,    0,    0,    0.2],
  [d(6, 15),  0.95, 0.22, 0,    0.98, 0.50, 0,    0,    0,    0],
  [d(6, 20),  0.95, 0.30, 0,    0.72, 0.55, 0.03, 0,    0,    0],
  [d(6, 23),  1.00, 0.10, 0.25, 0.48, 0.65, 0.05, 0,    0,    0],
  [d(7, 3),   1.00, 0,    0.72, 0.34, 0.80, 0.08, 0,    0,    0],
  [d(7, 10),  1.00, 0,    0.92, 0.30, 0.90, 0.06, 0,    0,    0],
  [d(7, 16),  0.96, 0,    0.50, 0.22, 0.75, 0.06, 0,    0,    0],
  [d(7, 21),  0.70, 0,    0.12, 0.12, 0.45, 0.10, 0,    0,    0.2],
  [d(8, 3),   0.14, 0,    0,    0.06, 0.25, 0.26, 0,    0.6,  0.1],
  [d(8, 7),   0.10, 0,    0,    0.04, 0.30, 0.26, 0,    0,    0.3],
  [d(8, 8.2), 0.10, 0,    0,    0.06, 0.24, 0.10, 0,    0,    0.3],
  [d(8, 10),  0.10, 0,    0,    0.10, 0.20, 0.03, 0,    0,    0.3],
  [d(9, 12),  0.40, 0,    0,    0.25, 0.30, 0.02, 0,    0,    0.4],
];
const HILO = [[14, 5], [13, 4], [10, 6], [9, 3], [8, -4], [6, 1], [1, -4], [3, -6], [8, 0]]; // °C, afternoon high and dawn low per day
const NAMES = ['cover', 'rain', 'snow', 'wind', 'haze', 'mist', 'thunder', 'aurora', 'cirrus'];

export class Weather {
  constructor(seed, saved, climate) { // climate: a whole season drawn up in advance, for the ninety days
    const r = mulberry(seed * 7 + 11); this.cl = climate || null; this.at = 0; this.keys = climate ? climate.rows : KEYS.map((k, i) => { const q = k.slice(); if (i > 1 && i < KEYS.length - 4) q[0] += r.range(-1.1, 1.1); for (const c of [1, 4, 6]) q[c] = clamp(q[c] * r.range(0.86, 1.14)); for (const c of [2, 3]) q[c] = clamp(q[c] * r.range(0.85, 1.12)); return q; }).sort((a, b) => a[0] - b[0]);
    this.hilo = climate ? climate.hilo : HILO.map(([a, b]) => [a + r.range(-1, 1), b + r.range(-1, 1)]); this.lastDay = this.hilo.length - 1; this.windA0 = r.range(-0.3, 0.3); this.w = { windX: 0.8, windZ: 0.6 }; this.wet = saved?.wet ?? 0.12; this.snowLie = saved?.snowLie ?? 0; this.frost = saved?.frost ?? 0; this.dist = 0; this.next = 6; this.events = []; this.flash = 0; this.gust = 0; this.force = null; this.leafLeft = 1;
  }
  save() { return { wet: this.wet, snowLie: this.snowLie, frost: this.frost }; }
  sample(t, out = {}) { const K = this.keys; let i = K[this.at][0] <= t ? this.at : 0; while (i < K.length - 2 && K[i + 1][0] <= t) i++; this.at = i; const a = K[i], b = K[i + 1], u = smooth(0, 1, clamp((t - a[0]) / (b[0] - a[0]))); NAMES.forEach((n, j) => { out[n] = lerp(a[j + 1], b[j + 1], u); }); return out; }
  temp(t) { const day = Math.floor(t / 24), h = t - day * 24, at = (n) => this.hilo[clamp(n, 0, this.lastDay)]; const lo = at(day)[1], hi = at(day)[0], nlo = at(day + 1)[1], phi = at(day - 1)[0]; return h < 7 ? lerp(phi, lo, smooth(-9, 7, h)) : h < 15 ? lerp(lo, hi, smooth(7, 15, h)) : lerp(hi, nlo, smooth(15, 31, h)); }
  update(dt, t, hoursPerSec, sky, cb) {
    const w = this.sample(t, this.w); if (this.force) Object.assign(w, this.force); const dh = dt * hoursPerSec, h = ((t % 24) + 24) % 24;
    const a = this.windA0 + 0.65 + 0.5 * Math.sin(t * 0.11) + 0.25 * Math.sin(t * 0.37 + 2); w.windX = Math.cos(a); w.windZ = Math.sin(a); this.gust = damp(this.gust, Math.max(0, Math.sin(this.dist * 0.041) * Math.sin(this.dist * 0.023 + 1.3)), 0.7, dt); w.wind = clamp(w.wind * (0.86 + 0.4 * this.gust)); this.dist += dt * (0.6 + 9 * w.wind); w.cloudDensity = lerp(0.35, 1, smooth(0.3, 1, w.cover)); w.tempC = this.temp(t) - w.rain * 1.5;
    const target = w.rain > 0.02 ? clamp(0.45 + w.rain) : w.mist > 0.5 ? 0.3 : 0.08; this.wet += clamp(target - this.wet, -dh * (0.10 + 0.25 * w.wind + (sky?.sunE || 0) * 0.06), dh * (0.3 + 2.4 * w.rain)); // soaks in minutes, dries over hours
    if (this.cl); else if (w.snow > 0.02 && w.tempC < 2) this.snowLie = Math.min(1, this.snowLie + dh * w.snow * 0.13); else if (w.tempC > 1.5) this.snowLie = Math.max(0, this.snowLie - dh * 0.05 * (w.tempC - 1)); const fr = w.tempC < 0.5 && w.cover < 0.5 ? 1 : 0; this.frost += clamp(fr - this.frost, -dh * (0.22 + (sky?.sunE || 0) * 0.35), dh * 0.22);
    const C = this.cl; if (C) { w.shed = C.shed(t); w.ice = C.ice(t); w.deep = C.snow(t); this.snowLie = smooth(0, 9, w.deep); } w.leafFall = clamp(0.05 + w.wind * 0.75 * (w.wind > 0.2 ? 1 : 0.4)) * (C ? (C.C.hot ? 0.06 : clamp((C.shed(t + 48) - C.shed(t - 24)) * 9, 0.04, 1)) : t > d(6, 20) ? 0.35 : 1); if (!C) w.shed = 0.03 + 0.17 * smooth(d(3, 18), d(4, 4), t) + 0.46 * smooth(d(6, 7), d(6, 23), t) + 0.12 * smooth(d(7, 0), d(8, 0), t); w.wet = this.wet; w.snowLie = this.snowLie; w.frost = this.frost;
    this.flash = Math.max(0, this.flash - dt * 3.4); if (w.thunder > 0.03) { this.next -= dt * w.thunder; if (this.next <= 0) { this.next = 3.5 + Math.random() * 13; const near = Math.random() < 0.18 * w.thunder, dist = near ? 180 + Math.random() * 500 : 900 + Math.random() * 5200, az = Math.random() * 6.283, el = 0.10 + Math.random() * 0.22; const p = clamp(1500 / (dist + 500), 0.12, 1.25); sky?.strike({ x: Math.cos(az) * Math.cos(el), y: Math.sin(el), z: Math.sin(az) * Math.cos(el), copy: null }, p); this.flash = Math.max(this.flash, p); cb?.(dist, az, p); } }
    w.flash = this.flash > 0 ? this.flash * (0.55 + 0.45 * Math.sin(this.flash * 43)) : 0; return w;
  }
  apply(w) { setG('uWind', w.windX, w.windZ, w.wind, this.dist); setG('uFog', 0.00028 + 0.0011 * w.haze * w.haze + w.rain * 0.0016 + w.snow * 0.0055, 0.012, 0, w.mist); setG('uWet', w.wet); setG('uRain', w.rain); setG('uSnow', w.snowLie); setG('uFrost', w.frost); setG('uLeafFall', w.shed); }
  forecast(t) { // what a woodsman would read in the sky about the next half day
    const now = this.sample(t, {}), a = this.sample(t + 5, {}), b = this.sample(t + 10, {}), tl = this.temp(t + 10); if (now.thunder > 0.3) return 'Thunder overhead. Stay off the water and away from tall trees.'; if (a.thunder > 0.3 || b.thunder > 0.3) return 'Sky going slate-dark in the west. A storm is coming tonight.'; if (now.snow > 0.3) return 'Snow is settling. Tracks show plainly.'; if (a.snow > 0.3 || b.snow > 0.3) return 'Raw wind and a yellow-gray sky. Smells like snow.'; if (now.rain > 0.15) return a.rain < 0.1 ? 'The rain looks to be thinning out.' : 'Rain set in for a while yet.'; if (a.rain > 0.2 || b.rain > 0.25) return 'High cloud thickening. Rain before long.'; if (a.wind > 0.7 || b.wind > 0.7) return 'Mare’s tails and a rising wind. It will blow hard.'; if (tl < -1) return 'Clear and still. It will freeze tonight.'; if (b.mist > 0.6) return 'Calm air and cool water. Fog on the water by morning.'; return 'Fair weather for now.'; }
}
