// The ninety days as they are lived: the camp and its stores, whole days passed at a stretch, and what each morning brings.
import { ITEMS, Inventory } from './items.js';
import { LAST, pickup, SLOTS, TASKS, RESERVE, WARM, Pool, pois, passive, doSlot, doNight, turnDay, energy, warmth, woodNeed, landFish, fishKg, cap, num, listing, rivals, mood, smell } from './season-core.js';
import { EVENTS, roll, medical } from './season-events.js';
import { spec } from './build.js';
import { setG } from '../render/globals.js';
import { clamp, damp, lerp, smooth, TAU } from '../util.js';

export { LAST };
const START = () => ({ stock: { fish: 1, game: 1, big: 1, forage: 1, wood: 1 }, spirit: 70, joy: 0, sweat: 0, water: 0, rested: 0, embers: false, hides: 0, lack: 0, mass0: 82, cool: {}, tot: { fish: 0, fishKg: 0, best: null, small: 0, big: [], cold: 99, heat: -99 } });
const HAUL = { firewood: 12, stick: 1.5, boughs: 2.5, moss: 2, cordage: 5, bark_roll: 4, stone: 4 }; // minutes to find, cut and carry one of each
const PER = 4; // pieces to a hook on the racks: ninety days are hung four at a time
const near = (a, b, r) => Math.hypot(a.x - b.x, a.z - b.z) < r;

export class Season {
  constructor(game, saved) {
    this.g = game; this.life = game.life.season; this.cl = game.world.weather.cl; this.r = Math.random; this.store = new Inventory(saved?.store || { big: 400 }); this.st = saved?.st || START(); this.did = saved?.did || []; this.last = saved?.last || 1; this.ration = saved?.ration ?? 1; this.plan = saved?.plan || (this.life.hot ? ['fish', 'rest', 'forage', 'build'] : ['fish', 'build', 'wood', 'forage']); this.others = saved?.others || rivals(Math.random, this.life.hot); this.log = saved?.log || []; this.tr = saved?.tr || this.fresh(); this.lapse = null; this.t = 0; this.busy = false;
    const b = game.body; if (!b.mass) { b.mass = 82; b.line = 82 - RESERVE[game.diff]; }
  }
  fresh() { return { min: 99, soaked: 0, dry: 0, in: 0, kinds: [] }; } // what is kept of a day you live through yourself
  save() { const { st, last, plan, ration, others, log, tr, did } = this; return { st, last, plan, ration, others, log, tr, did, store: this.store.save() }; }
  first(d) { return clamp(this.cl.sun(d).rise - 0.4, 6, 8.9); } // when there is light enough to get up by
  get day() { return this.g.day; } get body() { return this.g.body; } get inv() { return this.g.inv; } get pool() { return new Pool(this); }
  kg(v) { return this.g.ui.weight(v); }
  // ---- the camp ----
  home() { let b = null, s = -1; for (const q of this.g.builds.list) if (q.prog >= 1 && q.id in WARM && WARM[q.id] - (q.hurt ? 2.5 : 0) > s) { s = WARM[q.id] - (q.hurt ? 2.5 : 0); b = q; } return b; } // the warmest roof you have finished
  atCamp(r = 26) { const h = this.home(); return !!h && near(this.g.player.p, h, r); }
  camp() {
    const g = this.g, h = this.home(), o = { kind: h?.id || null, hurt: h?.hurt ? 1 : 0, bed: 0, fire: 0, hearth: h?.id === 'logshelter' ? 1 : 0, box: 0, racked: 0, snares: 0, nets: 0, traps: 0, soak: 0, catcher: 0, b: h }; if (o.hearth || h?.id === 'bark_hut') o.bed = 1; if (h) { o.ring = g.fires.list.find((f) => f.kind === 'hearth' && f.home === h.n) || g.fires.list.find((f) => f.kind === 'ring' && near(f, h, 9)); o.fire = o.ring ? 1 : 0; }
    for (const q of g.builds.list) { if (q.prog < 1) continue; const by = h && near(q, h, 45); if (q.id === 'snare') o.snares++; else if (q.id === 'gillnet' && !q.hurt) o.nets++; else if (q.id === 'fishtrap') o.traps++; else if (q.id === 'soak') o.soak = 1; else if (by) { if (q.id === 'bough_bed' && near(q, h, 3.4)) o.bed = 1; else if (q.id === 'cache') o.box = 2; else if (q.id === 'stash') o.box = Math.max(1, o.box); else if (q.id === 'rain_catcher') o.catcher = 1; else if (q.slots) for (const s of q.slots) if (s) o.racked += (s.n || 1) * (s.t >= 1 ? 0.2 : 0.8); } } return o;
  }
  outlook() { // the numbers on the planning page
    const c = this.camp(), b = this.body, q = this.cl.day(this.day), k = energy(this), need = woodNeed(this, c), P = this.pool; return { c, kg: b.mass, line: b.line, lost: this.st.mass0 - b.mass, food: k, foodDays: k / 1900, wood: P.count('firewood'), need, nights: need ? P.count('firewood') / need : 9, warm: this.life.hot ? 9 : warmth(this, c, P.count('firewood') >= need * 0.6 ? 1 : 0.3), spirit: this.st.spirit, blue: this.st.blue, job: this.job(), q, spark: P.has('ferro') ? 'ferro' : P.count('matches') };
  }
  // ---- what the rules ask for ----
  collect(k) { // bring in what the snares or the nets have caught
    const o = {}, S = this.st, P = this.pool, g = this.g; for (const b of g.builds.list) { if (b.prog < 1) continue; if (k === 'snares' && b.id === 'snare' && b.sprung) { if (b.caught) { const s = this.life.snare; o[s.sp] = (o[s.sp] || 0) + 1; P.add('meat_raw', s.meat, { age: 6 }); if (s.hide) P.add('hide', 1); this.took(1); } g.builds.reset(b); } if (k === 'nets' && b.fish?.length) { for (const f of b.fish) { landFish(this, f.sp, f.kg, Math.min(20, g.t - f.t)); o[f.sp] = (o[f.sp] || 0) + 1; } b.fish = []; g.builds.parts(b); } } return o; }
  took(n) { const S = this.st; S.stock.game = Math.max(0.15, S.stock.game - 0.015 * n); S.tot.small += n; } // small game thins out where you hunt it
  hang() { // take down what is dry, then fill the poles again
    const g = this.g, P = this.pool, B = g.builds; let n = 0; for (const b of B.list) { if (b.prog < 1 || !b.slots) continue; b.slots.forEach((s, i) => { if (s?.t >= 1) { P.add(ITEMS[s.id].food.dry, s.n || 1); b.slots[i] = null; } }); for (const id of ['fillet_raw', 'meat_raw']) for (let i = 0; i < b.slots.length; i++) if (!b.slots[i]) { const k = Math.min(PER, P.count(id)); if (!k) break; P.take(id, k); b.slots[i] = { id, n: k, t: 0 }; n += k; } B.parts(b); } return n; }
  job() { const h = this.home(), l = this.g.builds.list.filter((b) => b.prog < 1 && (!h || b.n === this.st.job || near(b, h, spec(b.id).water ? 200 : 60))); return l.find((b) => b.n === this.st.job) || l[0] || null; }
  build(min) { // a stretch of work on whatever stands half done: first the hauling, then the raising
    const B = this.g.builds, b = this.job(); if (!b) return null; const S = spec(b.id), P = this.pool; let m = min; if (S.big) { const miss = B.missing(b); for (const k in miss) while (miss[k] > 0 && m > 0) { if (k !== 'firewood' && k !== 'stick' && P.count(k)) P.take(k, 1); else m -= HAUL[k] ?? 4; miss[k]--; b.got[k] = (b.got[k] || 0) + 1; } } if (m > 0) b.prog = Math.min(1, b.prog + m / B.minutes(b.id)); B.stage(b); const done = b.prog >= 1; if (done) B.finish(b); return { n: S.n.toLowerCase(), done, big: !!S.big, pct: this.share(b) };
  }
  share(b) { const S = spec(b.id), w = this.g.builds.minutes(b.id); if (!S.big) return b.prog; const all = this.g.builds.cost(b.id), miss = this.g.builds.missing(b); let h = 0, l = 0; for (const k in all) { h += all[k] * (HAUL[k] ?? 4); l += (miss[k] || 0) * (HAUL[k] ?? 4); } return clamp((h - l + b.prog * w) / (h + w)); }
  fix() { // the first thing that needs mending
    const g = this.g, P = this.pool, h = this.home(); if (h?.hurt) { h.hurt = 0; g.builds.stage(h); return 'You mend the roof.'; } const t = g.builds.list.find((b) => b.id === 'gillnet' && b.hurt); if (t && P.take('cordage', 3)) { t.hurt = 0; return 'You knot the net back together.'; } for (const id of ['axe', 'hatchet', 'saw', 'bow']) { const q = P.find(id); if (q && q.cond < 0.6) { q.cond = Math.min(1, q.cond + 0.45); return id === 'bow' ? 'You reglue and rebind the bow.' : `You put a new edge on the ${id}.`; } } return null; }
  harm(k) { const g = this.g; if (k === 'shelter') { const h = this.home(); if (h) { h.hurt = 1; g.builds.stage(h); } } else for (const b of g.builds.list) if (b.id === 'gillnet') b.hurt = 1; }
  pull() { for (const b of this.g.builds.list.filter((q) => q.id === 'gillnet')) { this.store.add('net', 1); this.g.builds.remove(b); } }
  lose() { for (const b of this.g.builds.list.filter((q) => q.id === 'gillnet')) this.g.builds.remove(b); }
  loseWater() { for (const b of this.g.builds.list.filter((q) => ['gillnet', 'fishtrap', 'soak'].includes(q.id))) this.g.builds.remove(b); }
  raidRacks(share) { let n = 0; for (const b of this.g.builds.list) { if (!b.slots || b.prog < 1) continue; b.slots.forEach((s, i) => { if (s && this.r() < share * 0.7) { n += s.n || 1; b.slots[i] = null; } }); this.g.builds.parts(b); } return n; }
  // ---- things that happen while you play by hand ----
  ate(id, kcal) { const T = this.tr; T.in += kcal; if (!T.kinds.includes(id)) T.kinds.push(id); }
  caught(sp, kg) { const T = this.st.tot, k = this.st.stock; T.fish++; T.fishKg += kg; if (kg > (T.best?.kg || 0)) T.best = { sp, kg: +kg.toFixed(1), day: this.day }; k.fish = Math.max(0.12, k.fish - 0.012 / (this.life.size || 1)); if (kg > 3) this.st.joy += 2; }
  killed(a) { const big = a.K?.big || a.K?.buck || a.sp === this.life.bear; if (big) { this.st.tot.big.push({ sp: a.sp, day: this.day }); this.st.stock.big = Math.max(0.1, this.st.stock.big - 0.6); this.st.joy += 14; } else this.took(1); }
  lure() { const h = this.home(); if (!h) return null; const s = smell(this).k; return s > 0.3 ? { s: Math.min(4, s * 0.6), x: h.x, z: h.z } : null; } // how strongly the camp smells of food, for noses in the woods
  raided(word) { const c = this.camp(), share = [0.3, 0.12, 0][c.box]; let n = 0; for (const q of this.store.s.slice()) if ((ITEMS[q.id].food?.smell || 0) > 0.1) { const k = Math.round(q.n * share * (0.6 + 0.8 * this.r())); if (k > 0) { this.store.drop(q, Math.min(k, q.n)); n += k; } } if (n) this.g.event('robbed'); if (n) this.g.say(`${cap(word)} has been in the camp stores. ${cap(num(n))} ${n === 1 ? 'piece' : 'pieces'} gone.`, 'bad'); return n; }
  get rates() { const g = this.g, k = g.day * 100 + Math.round(this.st.stock.fish * 20) + this.st.stock.game; if (k !== this.rk) { this.rk = k; this.rp = passive(this); } return this.rp; } // what nets, traps and snares bring in a day, just now
  oneFish() { const F = this.life.fish(this.day, this.cl.day(this.day)).sp; let t = 0; for (const k in F) t += F[k]; let x = this.r() * t, sp = Object.keys(F)[0]; for (const k in F) { x -= F[k]; if (x <= 0) { sp = k; break; } } return { sp, kg: +fishKg(sp, this.r).toFixed(2) }; }
  fishing() { const q = this.cl.day(this.day); return clamp(this.life.fish(this.day, q).rate / 0.95, 0.35, 1.7) * clamp(this.st.stock.fish, 0.12, 1.2); } // how well the water is fishing today
  // ---- every frame you are in your own shoes ----
  update(dt, dh) {
    const g = this.g, b = g.body, T = this.tr, w = g.world.w || {}; this.store.age(dh, w.tempC ?? 10); if (dh > 0) { T.min = Math.min(T.min, b.core); if (b.wet > 70) T.soaked += dh; if (b.waterPct < 12) T.dry += dh; } this.t -= dt; if (this.t > 0) return; this.t = 0.5; const link = this.atCamp() ? this.store : null; if (link !== (g.inv.link || null)) { g.inv.link = link; g.dirty = true; }
    if (g.over || this.busy || g.working || g.sleeping || g.ui.busy || g.animals.threat()) return; if (g.day > this.last && g.hour > 6.2) this.morning(); else if (b.mass < b.line - 0.6) this.weak();
  }
  async morning() { // the night just gone was yours, so count it
    const T = this.tr, d = this.last, q = this.cl.day(d); this.last = this.g.day; this.busy = true; mood(this, { day: d, in: T.in, kinds: T.kinds.length, lack: clamp((97 - T.min) * 3.2, 0, 14), dry: T.dry > 3 ? 2 : 0, soaked: T.soaked > 5 ? 1 : 0 }); this.note(q); this.tr = this.fresh(); this.did = []; try { await this.dawn(true); } finally { this.busy = false; } this.g.wantSave = true;
  }
  async weak() { this.busy = true; const a = await this.card(medical(this)); this.busy = false; if (a?.out) this.leave(a.out); }
  note(q) { const T = this.st.tot; T.cold = Math.min(T.cold, q.lo); T.heat = Math.max(T.heat, q.hi); }
  plants(still) { // what the season has finished with, and what has grown back
    const g = this.g, P = g.pick, q = this.cl.day(g.day), have = {}; for (const p of this.life.forage(g.day, q)) have[p.id] = p.n; const grow = this.life.growth(g.day, q); P.off.clear(); for (const id of (this.kinds ||= new Set(P.all.map((i) => i.id)))) { const k = { angel: 'hen', galerina: 'oyster' }[id] || id; if (ITEMS[id].c === 'food' && !(have[k] > 0.12)) P.off.add(id); } if (!still) for (const i of [...P.taken]) if (this.r() < (ITEMS[P.all[i].id].c === 'food' ? 0.022 * grow : 0.012)) P.back(P.all[i]); P.lx = 1e9;
  }
  // the page turns: the country recovers a little, then whatever the morning brings. True when it stopped you
  async dawn(person) {
    const g = this.g, b = this.body, S = this.st; turnDay(this); this.plants(); this.person = !!person; if (g.day > LAST) { await this.done(); return true; } if (b.hp <= 1.5) { this.leave('your body gave out'); return true; } let stop = false;
    if (g.day > 1 && (g.day - 1) % 10 === 0) { stop = true; const a = await this.card(medical(this)); if (this.gone()) return true; if (a?.out) { this.leave(a.out); return true; } }
    if (S.spirit <= 1 && this.r() < 0.25) { await this.card({ t: 'You press the button', b: 'You do not remember deciding to. The radio is in your hand, the light on it is green, and a voice is asking you to stay where you are.', c: [{ l: 'Wait for them', act: () => null }] }); if (!this.gone()) this.leave('you missed home'); return true; }
    const ev = roll(this); if (ev) { stop = true; g.audio?.play('page', { gain: 0.6 }); const a = await this.card(ev); if (this.gone()) return true; if (a?.out) { this.leave(a.out); return true; } if (a?.play) { this.hand(a); return true; } } return stop;
  }
  async done() { // the ninety-first morning
    const g = this.g; g.plane.clear(); if (g.plane.st !== 'away') return; g.plane.next = Math.max(g.t + 0.3, pickup(this.cl)); g.audio?.play('page', { gain: 0.6 }); const h = this.st.spirit > 45; await this.card({ t: 'The last morning', b: `You wake before the light, as you have for weeks, and lie there a while before it comes to you what day it is. Ninety are behind you. The helicopter lands where it left you, at about ${g.ui.clock(Math.round((g.plane.next % 24) * 2) / 2)}. ${h ? 'You find that you are in no hurry.' : 'All that is left is to walk down there.'}`, c: [{ l: 'Get up', act: () => null }] }); }
  scare() { // something at the edge of camp: see it off, or give it room
    const g = this.g, A = g.animals, k = A.threat(), P = g.player, pot = g.inv.has('pot') || this.pool.has('pot'), loud = k === 'bear' || k === 'wolf'; if (!k) return;
    const back = (k === 'croc' || k === 'snake') && this.home(), f = { x: P.p.x, z: P.p.z }, to = back && { x: back.x + (P.p.x - back.x) * 0.25 + 1.6, z: back.z + (P.p.z - back.z) * 0.25 + 1.6 };
    g.work(loud ? (pot ? 'Shouting and banging the pot' : 'Shouting and knocking wood together') : k === 'moose' ? 'Keeping still behind the shelter' : 'Stepping back', loud ? 4 : 10, () => {
      const l = A.list.filter((a) => !a.dead && !a.gone && a.menace?.(a.dist())); if (!l.length) return; if (loud && Math.random() > { explorer: 1, woodsman: 0.8, voyageur: 0.6 }[g.diff]) return g.say(k === 'bear' ? 'It looks straight at you and stays where it is.' : 'They step back, but they do not go.', 'bad');
      for (const a of l) { a.goal = a.away(P.p, 80); a.said = a.smell = false; a.set(k === 'croc' ? 'drift' : k === 'snake' ? 'go' : 'flee', 14); } A.wary[k === 'wolf' ? 'bear' : k] = Math.max(A.wary[k === 'wolf' ? 'bear' : k] || 0, g.t + 5); if (k === 'wolf') { A.pack.nerve = 0; A.pack.until = g.t + 60; }
      g.say({ bear: 'It lifts its head, turns, and goes back into the trees.', wolf: 'They melt back into the trees.', moose: 'It blows once, loses interest and walks off.', croc: 'It slides under without a sound. Stay off that bank for a while.', snake: 'It lowers its head and pours itself away.' }[k], 'good');
    }, { sound: loud ? [pot ? 'hammer' : 'branch_snap'] : null, tick: to ? (u) => { P.p.x = f.x + (to.x - f.x) * u; P.p.z = f.z + (to.z - f.z) * u; P.p.y = g.world.land.height(P.p.x, P.p.z) + 0.02; } : null });
  }
  wait() { const g = this.g; if (g.plane.st === 'away') g.sleep(Math.max(0.1, g.plane.next - g.t + 0.05), true); } // sit until you hear it
  gone() { return !!this.g.over || this.g.dead; }
  card(c) { return new Promise((ok) => this.g.ui.event(c, ok)); }
  hand(a) { // back in your own shoes, with something to deal with
    const g = this.g; if (this.lapse) this.end(); const bear = a.play === 'bear', A = g.animals.meet(a.sp, bear ? 15 : 70), d = A ? Math.hypot(A.x - g.player.p.x, A.z - g.player.p.z) : 0; if (d && !bear) g.say('It is out there, about ' + g.ui.dist(d) + ' away. Stay low, stay slow, and keep the wind in your face.', 'good'); if (bear) { const f = this.camp().ring; if (f && this.pool.has('firewood')) { f.fuel = Math.max(f.fuel, 60); f.light(); } } }
  // ---- handing whole days over ----
  why() { const g = this.g, c = this.camp(); return g.day > LAST ? 'last' : !c.kind ? 'shelter' : !c.fire ? 'fire' : !this.atCamp(28) || g.player.depth > 0.05 ? 'far' : g.animals.threat() ? 'threat' : null; } // what stands in the way, if anything
  left() { const h = this.g.hour; return [0, 1, 2, 3].filter((i) => h < SLOTS[i].b - 1.25); }
  async pass(plan, ration, days = 1) {
    const g = this.g; if (this.lapse || this.busy || this.why()) return false; this.plan = plan.slice(); this.ration = ration; this.busy = true; this.begin(); const out = []; let stop = null; try { for (let k = 0; k < days && !stop; k++) stop = await this.oneDay(out); } finally { this.busy = false; } if (this.gone()) return true; const play = stop === 'play'; if (this.lapse) this.end(); g.saveTo('auto'); g.event('passed'); if (!play && g.day <= LAST) g.ui.planned(out); else g.ui.host.grab(); return true;
  }
  async oneDay(out) {
    const g = this.g, b = g.body, L = this.lapse, S = this.st, day = g.day, t0 = (day - 1) * 24, h0 = g.hour, left = this.left(), rep = { day, slots: [], kg: b.mass, spirit: S.spirit, food: energy(this), wood: this.pool.count('firewood') }; let burnt = 0; out.push(rep); this.did = left.map((i) => this.plan[i]); L.fire = this.pool.count('firewood') + this.pool.count('stick') / 5 > 1; g.ui.lapseDay(rep, left.map((i) => ({ i, k: this.plan[i] })));
    for (const i of left) { g.ui.lapseNow(i); await this.until(t0 + SLOTS[i].b); if (this.gone()) return 'over'; const q = doSlot(this, this.plan[i], i); burnt += q.kcal; rep.slots.push(q); g.ui.lapseSlot(q); if (q.big) { const a = await this.card(EVENTS.big.make(this, { sp: q.big })); if (this.gone()) return 'over'; if (a?.text) q.text = a.text; if (a?.play) { this.hand(a); return 'play'; } } }
    g.ui.lapseNow(4); await this.until(t0 + 21.8); if (this.gone()) return 'over'; const n = (rep.night = doNight(this, { ration: this.ration, part: clamp(1 - Math.max(0, h0 - this.first(day) - 0.2) / 24, 0.35, 1) }, burnt)); this.note(this.cl.day(day)); L.fire = n.fire > 0.1; L.out = n.fire > 0.9 ? 99 : lerp(22, 29, n.fire); g.stats.slept += 8; g.ui.lapseNight(n);
    await this.until(day >= LAST ? pickup(this.cl) - 0.4 : t0 + 24 + this.first(day + 1)); if (this.gone()) return 'over'; this.last = g.day; this.tr = this.fresh(); rep.kg1 = b.mass; rep.spirit1 = S.spirit; rep.food1 = energy(this); rep.wood1 = this.pool.count('firewood'); this.log.push([day, +b.mass.toFixed(2), Math.round(S.spirit), n.in, Math.round(n.lo)]); this.write(rep); g.journal.turn?.(); this.tick(rep); return (await this.dawn(false)) ? (this.gone() ? 'over' : this.lapse ? 'event' : 'play') : null;
  }
  tick(rep) { // a day handed over settles the first goals as well as one you live through
    this.g.journal.guide.day(rep);
    const J = this.g.journal, n = rep.night, did = (k) => rep.slots.some((s) => s.task === k && Object.keys(s.got || {}).length); J.quiet([n.fire > 0.1 && 'fire', !(n.dry > 0.5) && 'water', this.camp().fire && 'camp', (did('fish') || did('hunt')) && 'meal', 'plan']); }
  write(rep) { // the line the journal keeps
    const got = {}; for (const s of rep.slots) for (const k in s.got || {}) if (s.task !== 'forage') got[k] = (got[k] || 0) + s.got[k]; const n = rep.night, T = rep.slots.map((s) => ({ fish: 'fished', hunt: 'hunted', forage: 'foraged', wood: 'cut wood', build: 'built', water: 'hauled water', rest: 'rested' })[s.task]).filter((v, i, a) => a.indexOf(v) === i); const l = listing(got); this.g.journal.write(`${T.length ? cap(T.length > 1 ? T.slice(0, -1).join(', ') + ' and ' + T[T.length - 1] : T[0]) + '. ' : ''}${l ? cap(l) + '. ' : ''}${n.lines.slice(0, 2).join(' ')}`.trim(), rep.day); }
  until(t) { return new Promise((ok) => { this.lapse.to = t; this.lapse.ok = ok; }); }
  begin() { const g = this.g; g.plane.clear(); g.fishing.reset(); g.builds.cancel(); g.setLampQuiet(false); g.douseTorch(true); g.hands.hideAll = true; g.target = null; this.lapse = g.lapse = { t: 0, to: g.t, ok: null, fire: true, out: 99, v: this.view() }; g.world.P.metered = 0; g.world.P.farDirty = true; g.ui.lapseOn(this); }
  end() { const g = this.g, f = this.lapse?.ring, S = this.st; g.world.P.fx.fade = 0; this.lapse = g.lapse = null; g.ui.lapseOff(); g.hands.hideAll = false; g.hands.set(g.inHand(), null, true); if (f) { f.lit = false; f.k = 0; f.fuel = 0; f.ember = S.embers ? 0.8 : 0; f.char = 60; } g.body.stam = g.body.maxStam; g.player.lie = 0; g.world.P.metered = 0; g.world.P.farDirty = true; g.world.roomTo = 0; g.envT = 0; g.timers = []; }
  skip() { // straight to the end of what is being waited for
    const g = this.g, L = this.lapse; if (!L?.ok) return; while (g.t < L.to - 1e-6) { const dh = Math.min(0.5, L.to - g.t); g.t += dh; this.age(0.016, dh); } g.world.P.metered = 0; g.world.P.farDirty = true; }
  age(dt, dh) { const g = this.g, T = g.world.w?.tempC ?? 10; this.hearth(); g.fires.update(dt, dh); g.builds.update(dt, dh); this.store.age(dh, T); g.inv.age(dh, T); }
  hearth() { // the fire you see from outside follows the woodpile
    const L = this.lapse, f = (L.ring ||= this.camp().ring), g = this.g, h = g.hour; if (!f) return; const u = h < 12 ? h + 24 : h, on = L.fire && (this.life.hot ? u > 18 && u < 28 : u > 16.8) && u < L.out && u < 31.2; if (on) { if (!f.lit) { f.light(); f.k = 0.3; } f.fuel = Math.max(f.fuel, 110); f.wet = 0; } else if (f.lit && f.fuel > 14) f.fuel = 14; }
  view() { // the best place to watch the camp from: out in front, nothing in the way
    const g = this.g, h = this.home(), land = g.world.land, col = g.world.col, f = this.camp().ring, aim = [[h.x, h.y + 1.1, h.z], ...(f ? [[f.x, f.y + 0.5, f.z]] : [])], cx = f ? lerp(h.x, f.x, 0.4) : h.x, cz = f ? lerp(h.z, f.z, 0.4) : h.z; let best = null, bs = -1e9;
    for (let i = 0; i < 60; i++) { const a = i / 30 * TAU, d = i < 30 ? 13 : 9.5, x = cx + Math.sin(a) * d, z = cz + Math.cos(a) * d, gy = Math.max(land.height(x, z), land.waterLevel(x, z)), y = Math.max(gy + 1.7, h.y + 2.3 + (i % 2) * 1.1); let s = 1.7 * Math.cos(a - h.yaw) - 1.5 * land.canopy(x, z) - 0.12 * Math.abs(gy - h.y) - (i < 30 ? 0 : 0.5); for (const [tx, ty, tz] of aim) { const dx = tx - x, dy = ty - y, dz = tz - z, D = Math.hypot(dx, dy, dz), q = col.ray(x, y, z, dx / D, dy / D, dz / D, D - 1.9, 0); s += q.o || q.ground ? -3.2 * (1 - q.t / D) - 0.8 : 1; } col.each(x, z, 1.1, () => { s -= 3; }); if (s > bs) { bs = s; best = { a, d, y }; } }
    return { ...best, cx, cz, ty: h.y + 1.15, t: 0 };
  }
  look(dt) { const v = this.lapse.v, c = this.g.view, a = v.a + 0.13 * Math.sin((v.t += dt) * 0.09); c.position.set(v.cx + Math.sin(a) * v.d, v.y + 0.25 * Math.sin(v.t * 0.05), v.cz + Math.cos(a) * v.d); c.up.set(0, 1, 0); c.lookAt(v.cx, v.ty, v.cz); c.updateMatrixWorld(); c.getWorldDirection(this.g.player.fwd); }
  frame(dt) { // the days going by, seen from outside
    const g = this.g, L = this.lapse, W = g.world, P = W.P, night = g.hour > 21.8 || g.hour < 6; g.playSec += dt; L.t += dt; const dh = L.ok ? Math.min(dt * (night ? 6.4 : 4.2) * smooth(0, 1.4, L.t), Math.max(0, L.to - g.t)) : 0; g.hps = dh / Math.max(dt, 1e-3); g.t += dh; this.age(dt, dh); g.trees.update(dt); g.drops.update(); g.animals.update(dt, dh); g.pick.update(g.view); this.look(dt); W.roomTo = 0; setG('uSpotOn', 0); g.spot = { on: false, pos: g.view.position, dir: g.player.fwd }; W.update(dt, g.t, g.hps, g.view, (d, az) => g.audio?.thunder(d, az)); for (const k of ['frost', 'hurt', 'desat', 'warmth', 'under']) P.fx[k] = 0; { const up = W.sky.daylight(g.day).rise, h = g.hour; if (L.dip === undefined) L.dip = L.slept = h < up + 1 ? 1 : 0; if (h > 21 || h < up - 1.4) L.slept = 1; L.dip = damp(L.dip, L.ok && L.slept && h > up - 1.4 && h < up + 1.4 ? 1 : 0, 9, dt); P.fx.fade = L.dip; } /* each morning opens out of black, so that sunrise never flashes */ g.sound(dt); if (L.ok && g.t >= L.to - 1e-5) { const f = L.ok; L.ok = null; f(); }
  }
  // ---- going home ----
  leave(why, won) { // taken out, or picked up at the end
    const g = this.g; if (g.over) return; if (this.lapse) this.end(); const days = Math.min(LAST, g.day); g.over = { out: why, won: !!won, day: g.day, t: g.t, days, place: 1 + this.others.filter((o) => o.d >= days).length }; g.sleeping = null; g.working = null; g.fishing.reset(); g.builds.cancel(); g.setLampQuiet(false); g.hands.hideAll = true; if (!won) { g.ui.closePanels(true); g.audio?.music('loss'); g.ui.results(g, 1.2); } }
}
export { SLOTS, TASKS, HAUL, PER, pois, passive };
