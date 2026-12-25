// Dares: small challenges with the best result kept. Each game keeps its own in the journal; the best of all of them,
// from every save on the shelf and from games long gone, is what the start screen shows.
import { pagesOf } from './guide.js';
import { Saves } from './save.js';

const count = (w, m, f) => pagesOf(w, m).filter(f).length, FIGS = ['dipper', 'cassiopeia', 'orion', 'pleiades', 'crux'], CABIN = { ninety: ['logshelter', 'bark_hut'], story: ['leanto', 'tarp_shelter'] };
const isAnimal = (p) => p.sec === 'wild' && p.on.some((t) => t.startsWith('seen:')), long = (m) => m === 'ninety';
const hours = (h) => (h < 48 ? `${Math.floor(h)} ${Math.floor(h) === 1 ? 'hour' : 'hours'}` : `${Math.floor(h / 24)} days${h % 24 >= 1 ? ` and ${Math.floor(h % 24)} h` : ''}`), some = (one, many) => (v) => `${v} ${v === 1 ? one : many}`;
export const DARES = [ // goal can depend on the world (w) and on how long you stay (m); say: a result in words
  { id: 'fire', ic: 'fire', t: 'Can you keep one fire alive for three days?', d: 'Glowing embers count. Feed it before you sleep, and bank it when you leave.', goal: () => 72, say: hours },
  { id: 'fish', ic: 'fish', t: 'Can you catch every kind of fish there is?', d: 'Shallow and deep, moving water and still, dawn and dark. They do not all bite in the same place.', goal: (w, m) => count(w, m, (p) => p.sec === 'fish'), say: some('kind', 'kinds') },
  { id: 'big', ic: 'fish', t: 'Can you land a fish over {2.3 kilos|five pounds}?', d: 'Fish deeper water, and let it run when it pulls.', goal: () => 2.268, say: (v, u) => u.weight(v) },
  { id: 'cabin', ic: 'tent', t: (m) => (long(m) ? 'Can you finish a cabin with your own hands?' : 'Can you sleep under a roof you built yourself?'), d: (m) => (long(m) ? 'It takes days of cutting, carrying and stacking. Then it is yours.' : 'A lean-to or a tarp, out of the wind, with a bed inside.'), goal: () => 1, yes: 1, say: (v) => (v ? 'Done' : '') },
  { id: 'nights', ic: 'moon', t: (m) => (long(m) ? 'Can you get through ten nights?' : 'Can you get through five nights?'), d: 'Warm, dry and fed before you lie down. A night counts from six hours of sleep.', goal: (w, m) => (long(m) ? 10 : 5), say: some('night', 'nights') },
  { id: 'days', ic: 'cal', only: 'ninety', t: 'Can you last all ninety days?', d: 'One day at a time. Nobody does it in one go.', goal: () => 90, say: some('day', 'days') },
  { id: 'week', ic: 'cal', only: 'story', t: 'Can you last until the plane comes?', d: 'Seven days. He lands on the morning of the eighth.', goal: () => 7, say: some('day', 'days') },
  { id: 'skips', ic: 'skip', t: 'Can you make a stone skip ten times?', d: 'A flat stone, quiet water, and a low throw. Let go in the light band.', goal: () => 10, say: some('skip', 'skips') },
  { id: 'names', ic: 'help', t: (m) => `Can you name ${long(m) ? 25 : 15} things out here?`, d: 'Trees, tracks, fish and voices. A right guess counts, and so does a second try later.', goal: (w, m) => (long(m) ? 25 : 15), say: some('name', 'names') },
  { id: 'pages', ic: 'book', t: 'Can you fill fifty pages of your field guide?', d: 'A page opens the first time you meet something.', goal: () => 50, say: some('page', 'pages') },
  { id: 'animals', ic: 'paw', t: 'Can you meet every animal that lives here?', d: 'Go slowly, stop often, and keep the wind in your face.', goal: (w, m) => count(w, m, isAnimal), say: some('animal', 'animals') },
  { id: 'stars', ic: 'star', t: 'Can you find three star pictures?', d: 'A clear night, away from the trees. Look up, and stand still until they show.', goal: () => 3, say: some('picture', 'pictures') },
  { id: 'ear', ic: 'sound', t: (m, w) => (w === 'australia' ? 'Can you tell two birds by ear?' : 'Can you tell five animals by ear?'), d: 'Stand still when something calls, and take a guess.', goal: (w) => (w === 'australia' ? 2 : 5), say: some('voice', 'voices') },
  { id: 'walk', ic: 'me', t: 'Can you walk a marathon out here?', d: 'That is {42 kilometers|26 miles}, and you have all day.', goal: () => 42195, say: (v, u) => u.dist(v) },
];
const by = new Map(DARES.map((d) => [d.id, d])), text = (v, m, w) => (typeof v === 'function' ? v(m, w) : v);
export const share = (id, v, w, m) => { const d = by.get(id); return d ? v / d.goal(w || 'michigan', m || 'ninety') : 0; };
export function dareText(d, m, w) { return { t: text(d.t, m, w), d: text(d.d, m, w), goal: d.goal(w || 'michigan', m || 'ninety') }; }

export class Dares {
  constructor(guide) { this.G = guide; this.g = guide.g; }
  list() { return DARES.filter((d) => !d.only || d.only === this.g.mode); }
  built(id) { if ((CABIN[this.g.mode] || CABIN.story).includes(id)) this.G.best.cabin = 1; }
  tally() { // what this game has come to
    const G = this.G, g = this.g, S = g.stats, B = G.best, up = (k, v) => { if (v > (B[k] || 0)) B[k] = v; }; up('fish', G.list('fish').filter((p) => G.has(p.id)).length); up('big', Math.round((S.bigFish || 0) * 100) / 100); up('nights', G.n.nights); up(g.mode === 'ninety' ? 'days' : 'week', Math.min(g.mode === 'ninety' ? 90 : 7, Math.max(0, g.day - 1))); up('skips', S.skips || 0); up('names', Object.keys(G.known).length); up('pages', Object.keys(G.open).length); up('animals', G.pages.filter((p) => isAnimal(p) && G.has(p.id)).length); up('stars', FIGS.filter((k) => G.has(k)).length); up('ear', Object.keys(G.ear).length); up('walk', Math.round(S.walked || 0));
    if (g.builds?.list.some((b) => b.prog >= 1 && (CABIN[g.mode] || CABIN.story).includes(b.id))) B.cabin = 1; Shelf.keep(B, g.wid, g.mode); return B;
  }
  watch() { // the moment a dare is met
    this.k = ((this.k || 0) + 1) % 4; if (this.k !== 1) return; const G = this.G, g = this.g, B = this.tally(); for (const d of this.list()) if (!G.won[d.id] && B[d.id] >= d.goal(g.wid, g.mode) - 1e-6) { G.won[d.id] = Math.round(g.t * 100) / 100; if (this.warm) g.ui.dareMet(d); g.dirty = true; } this.warm = true;
  }
}

// ---- the best of every game there has been on this device, and of every save that came along ----
const OLD = (d) => { const S = d.stats || {}, L = long(d.mode), days = Math.max(0, Math.floor((d.t || 0) / 24)); return { big: S.bigFish || 0, walk: Math.round(S.walked || 0), skips: S.skips || 0, nights: Math.floor((S.slept || 0) / 7.5), [L ? 'days' : 'week']: Math.min(L ? 90 : 7, days), cabin: (d.builds?.list || d.builds || []).some?.((b) => (CABIN[d.mode] || CABIN.story).includes(b.id) && !(b.prog < 1)) ? 1 : 0 }; };
export const Shelf = {
  read() { try { const r = JSON.parse(Saves.raw.get('dares')); return r && typeof r === 'object' && !Array.isArray(r) ? r : {}; } catch { return {}; } },
  merge(R, B, w, m) { let k = false; for (const id in B || {}) { const v = B[id]; if (!by.has(id) || !(v > 0) || !Number.isFinite(v)) continue; const o = R[id]; if (!o || share(id, v, w, m) > share(id, o.v, o.w, o.m) + 1e-6) { R[id] = { v, w, m }; k = true; } } return k; },
  keep(B, w, m) { const R = this.read(); if (this.merge(R, B, w, m)) Saves.raw.put('dares', JSON.stringify(R)); },
  best() { // for the start screen
    const R = this.read(); for (const { data: d } of [...Saves.list(), ...Saves.earlier()]) if (d) { const w = d.world || 'michigan', m = d.mode || 'story'; try { this.merge(R, OLD(d), w, m); this.merge(R, d.journal?.guide?.b, w, m); } catch { /* a save that cannot be read says nothing */ } } return R; },
};
