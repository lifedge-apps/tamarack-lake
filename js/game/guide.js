// The field guide. A page opens the first time he really meets something: caught, cut, seen, heard or done. What he has met,
// what he can name and the best he has done are kept inside the journal, so they travel with every save.
import fish from './guide-fish.js';
import { TREES_OF, PLANTS } from './guide-green.js';
import wild from './guide-wild.js';
import { SKILLS, FUN } from './guide-skills.js';
import { KIND } from '../ai/agents.js';
import { W as Here } from '../world/worlds/index.js';
import { Skim } from './skim.js';
import { StarPictures } from './stars.js';
import { Dares } from './dares.js';
import { clamp } from '../util.js';

const LETTER = { michigan: 'm', alaska: 'a', australia: 'u' };
export const SECTIONS = [['fish', 'Fish', 'fish', fish], ['green', 'Trees and plants', 'leaf', [...TREES_OF, ...PLANTS]], ['wild', 'Animals and signs', 'paw', wild], ['how', 'How to survive', 'fire', SKILLS], ['fun', 'Fun in the wild', 'star', FUN]];
const NOWEEK = new Set(['ice']); // a week in October ends before the lake freezes
const WORDS = ['n', 'clue', 'know', 'tell', 'here', 'out', 'art', 'art2', 'eat', 'call', 'rate'];
const cache = {};
export function pagesOf(wid, mode) { // every page there is in one world, with the words that belong there
  const w = LETTER[wid] || 'm', week = mode !== 'ninety', key = w + week; if (cache[key]) return cache[key]; const of = (v) => (v && typeof v === 'object' ? (week && v.s !== undefined ? v.s : v[w]) : v);
  return (cache[key] = SECTIONS.flatMap(([sec, , , l]) => l.filter((e) => e.w.includes(w) && !(week && NOWEEK.has(e.id))).map((e) => { const p = { ...e, sec }; for (const k of WORDS) p[k] = of(e[k]); return p; })));
}
const shuffle = (l) => { for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l; };
const AT_ONCE = new Set(['fish', 'kill', 'snared', 'cooked', 'lit', 'boiled', 'radio', 'afloat', 'bound', 'tea', 'hung', 'dried']);
const obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});

export class Guide {
  constructor(game, saved, old) {
    const s = obj(saved); this.g = game; this.pages = pagesOf(game.wid, game.mode); this.by = new Map(this.pages.map((p) => [p.id, p])); this.trig = {}; for (const p of this.pages) for (const t of p.on) (this.trig[t] ||= []).push(p.id);
    const keep = (o) => Object.fromEntries(Object.entries(obj(o)).filter(([k, v]) => this.by.has(k) && Number.isFinite(v))); this.open = keep(s.o); this.known = keep(s.k); this.ear = keep(s.e); this.asked = keep(s.q); this.fresh = (Array.isArray(s.f) ? s.f : []).filter((id) => this.open[id] !== undefined);
    this.best = Object.fromEntries(Object.entries(obj(s.b)).filter(([, v]) => Number.isFinite(v))); this.won = { ...obj(s.w) }; this.n = { nights: 0, right: 0, asked: 0, day: 0, lifts: 0, ...obj(s.n) }; this.fire = { ...obj(s.fire) }; this.glow = {};
    this.old = !!old; this.queue = []; this.cardT = 0; this.askT = 200 + Math.random() * 80; this.lookT = 0; this.at = null; this.dwell = 0; this.sT = 1; this.stand = 0; this.last = null; this.wx = null; this.spots = {};
    this.calls = {}; for (const p of this.pages) for (const t of p.on) if (t.startsWith('heard:')) this.calls[t.slice(6)] = p.id;
    this.sights = {}; for (const p of this.pages) for (const t of p.on) if (t.startsWith('seen:')) { const K = KIND[t.slice(5)]; if (K) this.sights[K.n] = p.id; } if (KIND.deer_doe) this.sights[KIND.deer_doe.n] = this.sights[KIND.deer_buck.n];
    this.dares = new Dares(this); game.skim = this.skim = new Skim(game, this); game.stars = this.stars = new StarPictures(game, this); if (game.audio) game.audio.heard = (n, pos, delay, d) => { if (game.audio.heardBy === this) this.heard(n, pos, delay, d); }; if (game.audio) game.audio.heardBy = this;
  }
  stop() { const A = this.g.audio; this.skim.stop(); this.stars.stop(); if (A?.heardBy === this) A.heard = A.heardBy = null; }
  save() { const r = Math.round; this.dares.tally(); return { o: this.open, f: this.fresh, k: this.known, e: this.ear, q: this.asked, b: this.best, w: this.won, n: this.n, fire: Object.fromEntries(Object.entries(this.fire).map(([k, v]) => [k, r(v * 100) / 100])) }; }
  // ---- what is in it ----
  list(sec) { return this.pages.filter((p) => p.sec === sec); }
  has(id) { return this.open[id] !== undefined; }
  count(sec) { const l = sec ? this.list(sec) : this.pages; return [l.filter((p) => this.has(p.id)).length, l.length]; }
  read(id) { const i = this.fresh.indexOf(id); if (i < 0) return; this.fresh.splice(i, 1); this.g.ui.hud.gk = ''; }
  newIn(sec) { return this.fresh.filter((id) => this.by.get(id).sec === sec).length; }
  // ---- meeting things ----
  meet(id, o = {}) { // the first real encounter opens the page
    if (!this.by.has(id) || this.has(id)) return false; this.open[id] = Math.round(this.g.t * 100) / 100; this.fresh.push(id); this.g.dirty = true; this.g.ui.hud.gk = ''; if (!o.quiet) this.queue.push({ id, soon: !!o.soon }); return true;
  }
  hit(t, soon) { let k = false; for (const id of this.trig[t] || []) k = this.meet(id, { soon }) || k; return k; }
  sighted(n) { const id = this.sights[n]; if (!id) return false; this.meet(id); return true; } // the name of an animal he has watched for a moment
  on(ev, e) {
    this.hit('ev:' + ev, AT_ONCE.has(ev));
    if (ev === 'fish') this.hit('fish:' + e.sp, true); else if (ev === 'gather' || ev === 'pickup') this.hit('item:' + e.id, true); else if (ev === 'felled') this.hit('tree:' + e.n); else if (ev === 'discover') this.hit('found:' + e.k); else if (ev === 'craft') this.hit('craft:' + e.id, true);
    else if (ev === 'built') { this.hit('built:' + e.id, true); this.dares.built(e.id); } else if (ev === 'seenAnimal' || ev === 'kill') this.hit('seen:' + (e.sp === 'deer_doe' ? 'deer_buck' : e.sp)); else if (ev === 'drank' && e.clean) this.hit('do:clean'); else if (ev === 'slept') { if (e.hours > 2) this.hit('do:slept'); if (e.hours >= 6) this.n.nights++; } else if (ev === 'robbed') this.hit('do:robbed');
  }
  day(rep) { // a day that was handed over: he met things then, too
    const g = this.g, H = (t) => { for (const id of this.trig[t] || []) this.meet(id); }; for (const s of rep.slots) { for (const k in s.got || {}) { H('fish:' + k); H('item:' + k); H('seen:' + k); if (s.task === 'hunt') H('ev:kill'); } if (s.task === 'fish' && s.good) H('ev:hooked'); if (s.task === 'wood') H('ev:felled'); }
    const n = rep.night; this.n.nights++; if (n?.hung) H('ev:hung'); if (n?.in > 900) H('ev:cooked'); H('do:slept'); const r = g.season.camp().ring; if (r) { if (n?.fire > 0.85) this.fire[r.id] ??= (rep.day - 1) * 24 + 17; else delete this.fire[r.id]; }
  }
  catchUp() { // a game from before there was a guide: what he already knows is on the page from the start
    this.old = false; const g = this.g, S = g.stats, q = { quiet: true }, H = (t) => { for (const id of this.trig[t] || []) this.meet(id, q); }; for (const k of g.animals?.seen || []) H('seen:' + k); for (const b of g.builds.list) if (b.prog >= 1) H('built:' + b.id); for (const k of g.places?.found || []) H('found:' + k);
    if (S.lit) H('ev:lit'); if (S.cooked) H('ev:cooked'); if (S.fish) H('ev:hooked'); if (S.trees) H('ev:felled'); if (S.kills) H('ev:kill'); if (S.slept > 2) H('do:slept'); if (g.day > 1) { H('do:map'); H('do:clean'); } if (g.day > 3) H('do:day3'); this.n.nights = Math.max(this.n.nights, Math.floor((S.slept || 0) / 7.5)); this.dares.tally();
    const n = this.fresh.length; this.queue.push({ intro: n });
  }
  // ---- every frame ----
  update(dt) {
    const g = this.g, P = g.player; if (this.old && g.animals) this.catchUp(); const busy = g.ui.busy || g.lapse || g.over; this.stand = P.speed < 0.3 && !g.working && !g.sleeping ? this.stand + dt : 0; this.skim.update(dt); this.stars.update(dt);
    if (!busy && !g.working && !g.sleeping) { this.look(dt); this.hark(); } if ((this.sT -= dt) <= 0) { this.sT = 1; this.second(); } this.cardT -= dt; if (!busy) this.cards(); if (!busy) this.quiz(dt);
  }
  look(dt) { // something he stands in front of and really looks at
    if ((this.lookT -= dt) > 0) return; this.lookT = 0.15; const g = this.g, c = g.cam.position, f = g.player.fwd, T = g.target?.key; let k = null, need = 1.2;
    if (T && T.id && T.i !== undefined && g.pick.all[T.i] === T) { k = 'item:' + T.id; need = 0.9; } else { for (const [x, z, s] of Here.life.mounds || []) { const dx = x - c.x, dz = z - c.z, d = Math.hypot(dx, dz); if (d < 5 + s * 2 && (dx * f.x + dz * f.z) / (d * (Math.hypot(f.x, f.z) || 1)) > 0.9) { k = 'look:mound'; break; } } if (!k) { const h = g.world.col.ray(c.x, c.y, c.z, f.x, f.y, f.z, 5.5, 0); if (h.o?.tree && h.o.owner) k = 'tree:' + g.trees.name(h.o.owner); } }
    if (k !== this.at) { this.at = k; this.dwell = 0; return; } if (!k || g.player.speed > 0.8 || g.animals?.threat()) return; this.dwell += 0.15; if (this.dwell >= need) { this.dwell = -1e9; this.hit(k); }
  }
  second() { // once a second: the slow things
    const g = this.g, b = g.body, w = g.world.w || {}, sky = g.world.sky, s = g.sleeping, live = new Set();
    if (!g.lapse) for (const f of g.fires.list) { if (f.kind === 'signal') continue; if (!(f.lit || f.ember > 0.12)) { delete this.glow[f.id]; continue; } live.add(String(f.id)); this.fire[f.id] ??= g.t; const h = g.t - this.fire[f.id]; if (h > (this.best.fire || 0)) this.best.fire = Math.round(h * 100) / 100; if (h >= 12) this.hit('do:fire12'); if (!f.lit) this.glow[f.id] = 1; else if (this.glow[f.id]) { delete this.glow[f.id]; this.hit('do:rekindled', true); } }
    if (!g.lapse) for (const k in this.fire) if (!live.has(k)) delete this.fire[k];
    if (g.ui.cur?.tab === 'map') this.hit('do:map'); if (b.stage >= 1) this.hit('do:cold'); if (b.heat > 0.3) this.hit('do:hot'); if (g.player.swim && !g.player.inCanoe) this.hit('do:swim'); if ((g.world.water.ice || 0) > 0.02 && Math.abs(g.world.land.shoreDist(g.player.p.x, g.player.p.z)) < 9) this.hit('do:ice'); if (g.season ? g.season.st.spirit < 38 : g.day > 4) this.hit('do:low'); for (const d of [3, 10, 30]) if (g.day > d) this.hit('do:day' + d);
    if (!g.season && g.hour > 18.5 && (g.inv.has('meat_raw') || g.inv.has('fillet_raw') || g.inv.has('fish') || g.inv.has('fillet_cooked') || g.inv.has('meat_cooked'))) this.hit('do:robbed'); // in a week there is no storehouse to rob, but there is a pack that smells of fish
    const turn = (w.rain || 0) > 0.12 || (w.snow || 0) > 0.12 ? 2 : (w.cover || 0) > 0.72 ? 1 : 0; if (this.wx !== null && turn > this.wx && !g.lapse) this.hit('do:weather'); this.wx = turn;
    if (s?.rest && g.t - s.from > 0.4) { if (sky.sun.y > 0.05) this.hit('do:still'); else if (sky.night > 0.7 && g.fires.nearest(g.player.p, 4.5, true)) this.hit('do:story'); }
    if (!s && !g.lapse && sky.night > 0.55 && (w.cover || 0) < 0.62) { const c = g.player.fwd, m = sky.moon; if (m.y > 0.08 && c.x * m.x + c.y * m.y + c.z * m.z > 0.985) { if (++this.spots.moon > 1) this.hit('do:moon'); } else this.spots.moon = 0; if ((w.aurora || 0) > 0.28 && sky.sun.y < -0.14 && c.y > 0.02) { if (++this.spots.aurora > 3) this.hit('do:aurora', true); } else this.spots.aurora = 0; }
    this.dares.watch(); this.nudge();
  }
  nudge() { // two small invitations, each made once, when there is time for them
    const g = this.g, T = (this.n.tips ||= {}), w = g.world.w || {}, sky = g.world.sky, tch = !!g.ui.touch?.on; if (g.lapse || g.sleeping || g.ui.busy || g.playSec < 200 || this.queue.length || this.stand < 3 || (w.rain || 0) > 0.1) return;
    if (!T.skip && !this.has('skip') && sky.sun.y > 0.06 && (w.wind || 0) < 0.4 && this.skim.water(true)) { T.skip = 1; this.queue.push({ tip: { over: 'Only if you like', t: 'Flat water', b: g.hot ? 'Want to skip a stone? Stay well back from the edge and throw from here. Low and flat goes farthest.' : 'Want to skip a stone? There is a flat one right by your foot. Low and flat goes farthest.', ic: 'star', k: [[tch ? '' : 'L', tch ? 'Tap to pick up a stone' : 'Pick up a stone']], act: () => { if (!g.inv.has('stone')) g.gain('stone', 1); g.equip('stone', true); } } }); } else if (!T.sky && sky.night > 0.75 && (w.cover || 0) < 0.4 && !this.stars.f.some((f) => this.has(f.id)) && this.stars.f.some((f) => f.open >= 0.6 && f.c.y > 0.12)) { T.sky = 1; this.queue.push({ tip: { over: 'Only if you like', t: 'The stars are out', b: 'Look up and stand still. The pictures that sailors and hunters found their way by come out one after another, each with its name.', ic: 'star' } }); }
  }
  // ---- listening ----
  heard(name, pos, delay = 0, far) { // the sound engine says what is calling, and how far off the lightning was
    const g = this.g; if (g.over || g.lapse || g.ui.cur) return; if (name === 'thunder') { this.bolt(delay, far); return; } const id = this.calls[name], L = this.last; if (!id || (L && g.playSec - L.t < 3 && (this.has(id) || !this.has(L.id)))) return; this.last = { id, name, t: g.playSec + delay }; // a chatty duck does not talk over the rest
  }
  hark() { // standing still when something calls
    const L = this.last, g = this.g; if (!L) return; const a = g.playSec - L.t; if (a > 5) { this.last = null; return; } if (a < 0.7 || this.stand < 2.2 || g.animals?.threat() || g.fishing.out) return; this.last = null; if (this.has(L.id) && this.ear[L.id]) return; if ((this.earT ?? -1e9) > g.playSec - 80) return; this.earT = g.playSec; this.hit('do:listen'); const p = this.by.get(L.id);
    if (!this.ear[L.id] && this.asks && p.call && this.cardT <= 0 && g.playSec > 240 && this.voices().length > 2 && (this.voiceT ?? -1e9) < g.playSec - 120) { this.voiceT = g.playSec; this.queue.unshift({ voice: L.id, soon: true }); } else this.meet(L.id);
  }
  bolt(t, d) { // a flash: count until it can be heard
    const g = this.g; if (g.sleeping || g.ui.busy || t < 1.2 || t > 24 || (this.boltT ?? -1e9) > g.playSec - 45) return; this.boltT = g.playSec; g.say('A flash. Count until you hear it.'); g.later(t + 0.7, () => { const s = Math.round(t); if (g.over || g.lapse) return; g.say(`${s === 1 ? 'One second' : s + ' seconds'}. It struck about ${g.ui.dist(d)} away.`, 'good'); this.hit('do:thunder'); });
  }
  // ---- cards: one at a time, never in a tight spot ----
  get calm() { const g = this.g, H = g.ui.hud; return !g.working && !g.sleeping && !g.animals?.threat() && !(H.toastT > 0) && !H.toasts.length && !(H.gap > 0) && !['bite', 'fight', 'charge'].includes(g.fishing.s) && !this.skim.busy && !this.skim.ahead && g.body.hp > 25 && !g.builds.ghost; }
  cards() {
    const g = this.g, Q = this.queue; if (!Q.length || !this.calm || this.stars.look) return; const soon = Q[0].soon || Q.some((q) => q.soon); if (this.cardT > (soon ? 26 : 0) || (!soon && g.playSec < 25)) return; const i = soon ? Q.findIndex((q) => q.soon) : 0;
    if (Q.length > 3 && Q.every((q) => q.id)) { const l = Q.splice(0).map((q) => q.id).filter((id) => this.fresh.includes(id)); this.cardT = 32; if (l.length) g.ui.guideCard({ many: l }); return; } const [q] = Q.splice(i, 1); if (q.id && !this.fresh.includes(q.id)) return; this.cardT = 30; g.ui.guideCard(q);
  }
  // ---- can you name it? ----
  get asks() { return this.g.set.quiz !== false; }
  voices() { return this.pages.filter((p) => p.call); }
  quiz(dt) { // now and then, when there is nothing else going on
    if (!this.asks || (this.askT -= dt) > 0) return; const g = this.g; if (!this.calm || this.queue.length || this.cardT > 0 || g.fishing.out || g.player.moving && g.player.running || g.body.stage > 1 || g.body.hp < 45 || g.player.depth > 0.4) { this.askT = 4; return; } const q = this.pick(); this.askT = q ? 300 + Math.random() * 150 : 60; if (q) g.ui.guideCard({ ask: q });
  }
  pick(any) { // a page he has met, best of all one he cannot name yet
    const now = this.g.playSec, l = this.pages.filter((p) => this.has(p.id) && p.ask?.length); let c = l.filter((p) => !this.known[p.id] && (any || now - (this.asked[p.id] ?? -1e9) > 600)); if (!c.length) c = l.filter((p) => any || now - (this.asked[p.id] ?? -1e9) > 1800); if (!c.length) return null; c.sort((a, b) => (this.asked[a.id] ?? -1) - (this.asked[b.id] ?? -1)); return this.question(c[Math.floor(Math.random() * Math.min(c.length, 4))]);
  }
  question(p) { const q = p.ask[Math.floor(Math.random() * p.ask.length)], l = q.a ? q.a.map((t, i) => ({ t, ok: !i })) : [{ t: p.n, ok: true }, ...shuffle(q.no.map((id) => this.by.get(id)).filter(Boolean)).slice(0, 2).map((x) => ({ t: x.n, ok: false }))]; return { p, q: q.q, art: (typeof q.art === 'object' ? q.art[LETTER[this.g.wid]] : q.art) || p.art, why: q.why, opts: shuffle(l) }; }
  voice(id) { const p = this.by.get(id), o = shuffle(this.voices().filter((x) => x.id !== id)).slice(0, 2); return { p, voice: true, q: 'Whose voice was that?', art: p.art?.startsWith('call:') ? p.art : p.art2?.startsWith('call:') ? p.art2 : null, call: p.call, rate: p.rate, why: p.know, opts: shuffle([{ t: p.n, ok: true }, ...o.map((x) => ({ t: x.n, ok: false }))]) }; }
  answer(Q, ok) { // right or wrong, he knows it now
    const id = Q.p.id, g = this.g; this.asked[id] = Math.round(g.playSec); this.n.asked++; if (Q.voice) { this.meet(id, { quiet: true }); this.hit('do:listen'); if (ok) this.ear[id] = 1; } if (!ok) return 0; this.n.right++; const first = !this.known[id]; this.known[id] = 1; this.dares.watch(); return this.lift(first ? 2 : 1);
  }
  lift(n) { // a small thing that does him good, a few times a day
    const g = this.g, N = this.n; if (!g.season) return 0; if (N.day !== g.day) { N.day = g.day; N.lifts = 0; } if (N.lifts >= 4) return 0; N.lifts++; const S = g.season.st, a = S.spirit; S.spirit = clamp(a + n, 0, 100); return S.spirit - a;
  }
}
