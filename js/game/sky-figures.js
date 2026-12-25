// Star pictures: real stars (J2000: right ascension in hours, declination in degrees, brightness), the lines people draw between them, and what is worth pointing out.
const s = (h, m, d, g, n) => ({ ra: h + m / 60, dec: d, g, n });
export const FIGURES = [
  { id: 'dipper', w: 'ma', n: 'The Big Dipper', stars: [s(11, 3.7, 61.75, 1.8, 'Dubhe'), s(11, 1.8, 56.38, 2.4), s(11, 53.8, 53.69, 2.4), s(12, 15.4, 57.03, 3.3), s(12, 54.0, 55.96, 1.8), s(13, 23.9, 54.93, 2.2), s(13, 47.5, 49.31, 1.9), s(2, 31.8, 89.26, 2.0, 'North Star')], lines: [[0, 1, 2, 3, 0], [3, 4, 5, 6]], hint: [[1, 0, 7]], at: [0, 3, 4, 6] },
  { id: 'cassiopeia', w: 'ma', n: 'Cassiopeia', stars: [s(0, 9.2, 59.15, 2.3), s(0, 40.5, 56.54, 2.2), s(0, 56.7, 60.72, 2.4), s(1, 25.8, 60.24, 2.7), s(1, 54.4, 63.67, 3.4)], lines: [[0, 1, 2, 3, 4]], at: [0, 2, 4] },
  { id: 'orion', w: 'mau', n: 'Orion', stars: [s(5, 55.2, 7.41, 0.5, 'Betelgeuse'), s(5, 25.1, 6.35, 1.6), s(5, 32.0, -0.30, 2.2), s(5, 36.2, -1.20, 1.7), s(5, 40.8, -1.94, 1.8), s(5, 47.8, -9.67, 2.1), s(5, 14.5, -8.20, 0.1, 'Rigel'), s(6, 45.1, -16.72, -1.4, 'Sirius')], lines: [[0, 1, 2, 6, 5, 4, 0], [2, 3, 4]], hint: [[2, 4, 7]], at: [0, 1, 3, 5, 6] },
  { id: 'pleiades', w: 'mau', n: 'The Seven Sisters', small: 1, stars: [s(3, 47.5, 24.11, 2.9), s(3, 49.2, 24.05, 3.6), s(3, 44.9, 24.11, 3.7), s(3, 45.8, 24.37, 3.9), s(3, 46.3, 23.95, 4.2), s(3, 45.2, 24.47, 4.3), s(3, 49.2, 24.14, 5.0)], lines: [[1, 0, 3, 2, 4, 0]], at: [0, 2, 3] },
  { id: 'crux', w: 'u', n: 'The Southern Cross', stars: [s(12, 26.6, -63.10, 0.8), s(12, 47.7, -59.69, 1.3), s(12, 31.2, -57.11, 1.6), s(12, 15.1, -58.75, 2.8), s(12, 21.4, -60.40, 3.6), s(14, 39.6, -60.83, -0.3, 'The Pointers'), s(14, 3.8, -60.37, 0.6)], lines: [[2, 0], [1, 3]], hint: [[5, 6]], at: [0, 1, 2, 3] },
];
// where a star stands: hour angle from the time of day and the day of the year, then up from the horizon. x east, y up, z south.
export function starDir(st, sky, day, hour, out) {
  const { lat, doy, noon } = sky.at, r = Math.PI / 180; const lst = hour - noon + 24 * (doy + day - 1 + hour / 24 - 80) / 365.24, H = (lst - st.ra) * 15 * r, d = st.dec * r, f = lat * r;
  const e = -Math.cos(d) * Math.sin(H), y = Math.sin(f) * Math.sin(d) + Math.cos(f) * Math.cos(d) * Math.cos(H), n = Math.cos(f) * Math.sin(d) - Math.sin(f) * Math.cos(d) * Math.cos(H); return out.set(e, y, -n);
}
// a flat chart of a figure, north up (or down), for the page of the book
export function chart(f, flip = 1, w = 200, h = 140, pad = 20) {
  const r = Math.PI / 180, c = f.at.map((i) => f.stars[i]); let x = 0, y = 0, z = 0; for (const s of f.stars) { const a = s.ra * 15 * r, d = s.dec * r; x += Math.cos(d) * Math.cos(a); y += Math.cos(d) * Math.sin(a); z += Math.sin(d); } const L = Math.hypot(x, y, z), a0 = Math.atan2(y, x), d0 = Math.asin(z / L); void c;
  const p = f.stars.map((s) => { const a = s.ra * 15 * r - a0, d = s.dec * r, k = Math.sin(d0) * Math.sin(d) + Math.cos(d0) * Math.cos(d) * Math.cos(a); return [-Math.cos(d) * Math.sin(a) / k * flip, -(Math.cos(d0) * Math.sin(d) - Math.sin(d0) * Math.cos(d) * Math.cos(a)) / k * flip]; });
  const xs = p.map((q) => q[0]), ys = p.map((q) => q[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), k = Math.min((w - pad * 2) / (x1 - x0 || 1), (h - pad * 2) / (y1 - y0 || 1)); return p.map(([a, b]) => [w / 2 + (a - (x0 + x1) / 2) * k, h / 2 + (b - (y0 + y1) / 2) * k]);
}
