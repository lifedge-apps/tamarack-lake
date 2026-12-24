// A season of weather, drawn up in advance from the seed: warm spells, fronts, first snow, freeze-up. Every day is a row; every three hours is a key.
import { clamp, lerp, mulberry, smooth } from '../util.js';

export const along = (T, d) => { if (d <= T[0][0]) return T[0].slice(1); for (let i = 1; i < T.length; i++) if (d <= T[i][0]) { const a = T[i - 1], b = T[i], u = (d - a[0]) / (b[0] - a[0]); return a.slice(1).map((v, k) => lerp(v, b[k + 1], u)); } return T[T.length - 1].slice(1); }; // straight lines through a table of [day, value, value...]
const MON = [['January', 31], ['February', 28], ['March', 31], ['April', 30], ['May', 31], ['June', 30], ['July', 31], ['August', 31], ['September', 30], ['October', 31], ['November', 30], ['December', 31]];
export const dateOf = (doy) => { let d = ((Math.floor(doy) - 1) % 365 + 365) % 365 + 1; for (const [n, k] of MON) { if (d <= k) return { d, m: n, s: `{${d} ${n}|${n} ${d}}` }; d -= k; } return { d: 1, m: 'January', s: '{1 January|January 1}' }; };
export function sunTimes(lat, doy, noon) { const f = lat * Math.PI / 180, dec = 0.4093 * Math.sin(2 * Math.PI * (doy - 81) / 365), c = (-0.0145 - Math.sin(f) * Math.sin(dec)) / (Math.cos(f) * Math.cos(dec)), h = c >= 1 ? 0 : c <= -1 ? 12 : Math.acos(c) * 12 / Math.PI; return { rise: noon - h, set: noon + h, hours: h * 2 }; }

const WORDS = { clear: 'Clear', fair: 'Fair', cloud: 'Overcast', wind: 'Strong wind', fog: 'Fog', rain: 'Rain', storm: 'Storm', snow: 'Snow', blizzard: 'Blizzard', heat: 'Very hot' };
export class Climate {
  // C: { doy, lat, noon, hot, normals:[[day,high,low]…], wet:[[day,chance]…], storm:[[day,share of wet days]…], vary, lakeT, tau, aurora, shed:[[day,0..1]…] }
  constructor(C, seed, n = 94) {
    this.C = C; const r = mulberry(seed * 13 + 5), D = (this.days = []); let an = 0, wet = false, lake = C.lakeT ?? 14, depth = 0, fdd = 0, ice = 0, since = 9, hotRun = 0;
    for (let d = 1; d <= n; d++) {
      an = an * 0.74 + r.gauss() * (C.vary ?? 3.0); const [H, L] = along(C.normals, d), p = along(C.wet, d)[0], st = along(C.storm, d)[0]; wet = d <= 1 || d === 91 ? false : r() < (wet ? Math.min(0.85, p + 0.24) : p * 0.8); let hi = H + an, lo = L + an * 0.85, kind; const x = r(), mean = (hi + lo) / 2;
      if (wet) { const big = r() < st; kind = !C.hot && mean < 0.6 ? (big ? 'blizzard' : 'snow') : big ? 'storm' : 'rain'; hi -= kind === 'rain' ? 2 : kind === 'storm' ? (C.hot ? 1 : 2.5) : 0.5; } else if (C.hot) { hotRun = an > 1.6 ? hotRun + 1 : 0; kind = an > 1.6 ? 'heat' : x < 0.55 ? 'clear' : x < 0.85 ? 'fair' : x < 0.93 ? 'wind' : 'cloud'; if (kind === 'heat') hi += 1.6; } else { kind = x < 0.3 ? 'clear' : x < 0.58 ? 'fair' : x < 0.8 ? 'cloud' : x < 0.92 ? 'wind' : lake > 2 && lo < lake - 3 ? 'fog' : 'cloud'; if (kind === 'clear') { hi += 1; lo -= 3; } if (kind === 'cloud') { hi -= 0.8; lo += 1.6; } }
      if ((d < 3 || d === 91) && ['wind', 'cloud', 'fog', 'heat'].includes(kind)) kind = d !== 2 ? 'fair' : kind === 'wind' ? 'cloud' : kind; // the first day is kind to you, and so is the morning they come for you
      const m = (hi + lo) / 2, q = { d, hi, lo, kind, wind: { clear: 0.12, fair: 0.24, cloud: 0.3, wind: 0.82, fog: 0.05, rain: 0.36, storm: C.hot ? 0.7 : 0.88, snow: 0.26, blizzard: 0.92, heat: 0.14 }[kind] * r.range(0.8, 1.2), at: C.hot ? r.range(14.2, 17) : r.range(1, 14), len: C.hot && kind === 'storm' ? r.range(2.5, 5) : r.range(6, 15), pow: r.range(0.75, 1.15), aurora: 0 }; since = wet ? 0 : since + 1; q.dry = since;
      if (kind === 'snow') q.fell = r.range(2, 7); else if (kind === 'blizzard') q.fell = r.range(8, 18); else q.fell = 0; if (kind === 'rain') q.mm = r.range(4, 16); else if (kind === 'storm') q.mm = r.range(18, C.hot ? 75 : 40); else q.mm = 0;
      depth = Math.max(0, depth * 0.965 + q.fell - Math.max(0, m - 0.3) * 2.4 - (q.mm > 0 ? q.mm * 0.35 : 0)); q.snow = depth; lake += (m - lake) / (C.tau ?? 17); if (!C.hot) { if (lake < 1.4) { if (m < 0) fdd += -m; else fdd = Math.max(0, fdd - m * 5); } if (lake < 0.1) lake = 0.1; ice = 0.021 * Math.sqrt(fdd) * (1 - 0.2 * smooth(4, 20, depth)); } q.lake = lake; q.ice = ice; if (C.aurora && ['clear', 'fair'].includes(kind) && r() < C.aurora) q.aurora = r.range(0.6, 1); D.push(q);
    }
    this.keys(r);
  }
  keys(r) { // rows for the sky: [hour, cover, rain, snow, wind, haze, mist, thunder, aurora, cirrus]
    const K = (this.rows = []), C = this.C; for (const q of this.days) for (let i = 0; i < 8; i++) {
      const h = i * 3, k = q.kind, u = q.mm || q.fell ? smooth(q.at - 1.5, q.at + 1, h + 0.7) * smooth(q.at + q.len + 1.5, q.at + q.len - 1, h + 0.7) : 0; let cover = { clear: 0.08, fair: 0.32, cloud: 0.86, wind: 0.6, fog: 0.35, rain: 0.9, storm: 0.9, snow: 0.94, blizzard: 1, heat: 0.12 }[k] + r.range(-0.07, 0.07); if (C.hot && k === 'storm') cover = lerp(0.2, 1, smooth(10.5, q.at, h) * smooth(q.at + q.len + 5, q.at + q.len, h) + 0.0); else if (u) cover = lerp(cover, 1, u); const calm = h < 8 || h > 20 ? 0.55 : 1, wind = k === 'storm' && C.hot ? lerp(0.12, q.wind, u) : k === 'blizzard' || k === 'storm' ? lerp(0.4, q.wind, Math.max(0.4, u)) : q.wind * calm;
      const cool = !C.hot && q.lake - q.lo, mist = k === 'fog' ? smooth(12, 7, h) : (h >= 3 && h <= 8 && wind < 0.2 && cool > 4 ? smooth(4, 11, cool) * (h === 6 ? 1 : 0.6) : 0.03) * (q.ice > 0.03 ? 0.15 : 1); const warm = (q.hi + q.lo) / 2 > 6;
      K.push([(q.d - 1) * 24 + h, clamp(cover), q.mm ? clamp(u * (k === 'storm' ? 0.95 : 0.42) * q.pow) : 0, q.fell ? clamp(u * (k === 'blizzard' ? 1 : 0.58) * q.pow) : 0, clamp(wind), clamp((C.hot ? 0.3 + 0.2 * (q.dry > 6 ? 1 : 0) : 0.3) + (k === 'fog' ? 0.5 * smooth(13, 6, h) : 0) + (u ? 0.35 * u : 0) + (k === 'cloud' ? 0.12 : 0)), clamp(mist), k === 'storm' && warm ? clamp(u * 0.95 * q.pow) : 0, h >= 21 || h <= 3 ? (h >= 21 ? q.aurora : this.days[q.d - 2]?.aurora || 0) : 0, clamp(r.range(0.1, 0.5) * (k === 'fair' || k === 'clear' ? 1 : 0.3))]);
    }
    this.hilo = this.days.map((q) => [q.hi, q.lo]);
  }
  day(d) { return this.days[clamp(Math.floor(d) - 1, 0, this.days.length - 1)]; }
  between(k, t) { const u = t / 24, i = Math.floor(u), a = i > 0 ? this.day(i)[k] : k === 'lake' ? this.days[0].lake : 0; return lerp(a, this.day(i + 1)[k], u - i); } // values that build through the day
  snow(t) { return this.between('snow', t); } ice(t) { return this.between('ice', t); } lake(t) { return this.between('lake', t); }
  shed(t) { return this.C.shed ? along(this.C.shed, t / 24 + 1)[0] : 0; }
  sun(d) { return sunTimes(this.C.lat, this.C.doy + d - 1, this.C.noon); }
  date(d) { return dateOf(this.C.doy + d - 1); }
  words(d) { return WORDS[this.day(d).kind]; }
  // what the sky says about today and tomorrow
  read(d, deg) { const a = this.day(d), b = this.day(d + 1), T = (v) => deg(v), n = { clear: 'clear', fair: 'fair', cloud: 'overcast', wind: 'a hard wind', fog: 'fog first thing', rain: 'rain', storm: this.C.hot ? 'a late storm' : 'a storm', snow: 'snow', blizzard: 'a blizzard', heat: 'fierce heat' }; return { now: `${WORDS[a.kind]}. High ${T(a.hi)}, low ${T(a.lo)}.`, next: `Tomorrow looks like ${n[b.kind]}.`, warn: b.kind === 'blizzard' || b.kind === 'storm' || (b.lo < -18 && a.lo > -15) || (b.kind === 'heat' && a.kind !== 'heat') }; }
}
