// The ninety days worked out slot by slot: what a morning's fishing brings, what a night costs, and what a month of it does to a person.
// Nothing here draws anything, so whole seasons can be played through in a script to check that they are fair.
import { ITEMS, FISH, name } from './items.js';
import { clamp, lerp, smooth } from '../util.js';

export const LAST = 90;
export const pickup = (cl) => LAST * 24 + Math.max(7.8, (cl?.sun(LAST + 1).rise ?? 0) + 0.7); // the helicopter flies as soon as there is light to land by
export const TUNE = { fish: 0.8, net: 0.72, snare: 0.72, small: 0.78, big: 1, forage: 0.74 }; // found by playing hundreds of seasons in a script: a careful player makes it a little more often than not
export const SLOTS = [{ k: 'morning', n: 'Morning', a: 7, b: 11 }, { k: 'midday', n: 'Midday', a: 11, b: 14.5 }, { k: 'afternoon', n: 'Afternoon', a: 14.5, b: 18 }, { k: 'evening', n: 'Evening', a: 18, b: 21.5 }];
export const TASKS = {
  fish: { n: 'Fish', kcal: 300, d: 'Work the water nearest to camp.' }, hunt: { n: 'Hunt and check snares', kcal: 480, d: 'Walk the snare line, looking for anything bigger.' }, forage: { n: 'Forage', kcal: 420, d: 'Plants, roots, bark and cord.' },
  wood: { n: 'Cut firewood', kcal: 560, d: 'The night burns more than you think.' }, build: { n: 'Build and mend', kcal: 520, d: 'Carry on with whatever stands half done.' }, water: { n: 'Haul and boil water', kcal: 170, d: 'Six {liters|quarts} back to camp.' }, rest: { n: 'Rest', kcal: 230, d: 'Heal, mend gear, keep your head straight.' },
};
export const RATIONS = [{ n: 'Lean', kcal: 1200, d: 'Make it last.' }, { n: 'Normal', kcal: 2000, d: 'Enough to work on.' }, { n: 'Full', kcal: 3300, d: 'Put weight back on.' }];
export const RESERVE = { explorer: 18, woodsman: 13, voyageur: 12 }; // kilograms you can lose before they fly you out

export const pois = (l, r) => { if (l <= 0) return 0; const L = Math.exp(-l); let k = 0, p = 1; do { k++; p *= r(); } while (p > L && k < 60); return k - 1; };
const wpick = (o, r) => { let t = 0; for (const k in o) t += Math.max(0, o[k]); let x = r() * t; for (const k in o) { x -= Math.max(0, o[k]); if (x <= 0) return k; } return Object.keys(o)[0]; };
export const NUM = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
export const num = (n) => NUM[n] || String(n), cap = (s) => s[0].toUpperCase() + s.slice(1);
const MANY = { perch: 'perch', trout: 'trout', walleye: 'walleye', bass: 'bass', pike: 'pike', sockeye: 'sockeye', laketrout: 'lake trout', grayling: 'grayling', burbot: 'burbot', barra: 'barramundi', grunter: 'grunter', catfish: 'catfish', hare: 'hares', ptarmigan: 'ptarmigan', mallard: 'mallards', wallaby: 'wallabies', goanna: 'goannas', maggoose: 'magpie geese' }, ONE = { hare: 'a hare', ptarmigan: 'a ptarmigan', mallard: 'a mallard', wallaby: 'a wallaby', goanna: 'a goanna', maggoose: 'a magpie goose' };
export const listing = (o) => { const p = Object.entries(o).filter(([, n]) => n > 0).map(([k, n]) => (n === 1 ? ONE[k] || (/^[aeiou]/i.test(MANY[k] || FISH[k]?.n || name(k)) ? 'an ' : 'a ') + (MANY[k] || (FISH[k]?.n || name(k)).toLowerCase()) : num(n) + ' ' + (MANY[k] || (FISH[k]?.n || name(k)).toLowerCase()))); return p.length > 1 ? p.slice(0, -1).join(', ') + ' and ' + p[p.length - 1] : p[0] || ''; };

// the two places things can be: on you, and in the store at camp
export class Pool {
  constructor(e) { this.e = e; }
  count(id) { return this.e.inv.own(id) + this.e.store.own(id); } has(id, n = 1) { return this.count(id) >= n; }
  take(id, n = 1) { const s = this.e.store, i = this.e.inv, a = Math.min(n, s.own(id)); if (this.count(id) < n) return false; if (a) s.takeOwn(id, a); if (n - a) i.takeOwn(id, n - a); return true; }
  add(id, n, x) { if (n > 0) this.e.store.add(id, n, x); }
  find(id) { return this.e.inv.find(id) || this.e.store.find(id); }
}
const cookedKcal = (id) => { const F = ITEMS[id].food; return F.cook ? ITEMS[F.cook].food.kcal : F.kcal || 0; };
export function larder(e) { // everything worth eating, soonest to spoil first
  const o = []; for (const I of [e.store, e.inv]) for (const q of I.s) { const F = ITEMS[q.id].food; if (!F || q.id === 'fish' || q.id === 'grubs' || q.id === 'haunch' || F.poison || q.id === 'angel' || q.id === 'galerina') continue; const f = I.fresh(q); if (f < 0.12) continue; o.push({ I, q, id: q.id, n: q.n, kcal: cookedKcal(q.id) * lerp(0.65, 1, smooth(0.1, 0.4, f)), left: F.spoil ? f * F.spoil : 1e6, raw: !!F.cook }); } return o.sort((a, b) => a.left - b.left || a.kcal - b.kcal);
}
export const energy = (e) => { let k = larder(e).reduce((s, o) => s + o.kcal * o.n, 0); for (const I of [e.store, e.inv]) for (const q of I.s) { if (q.id === 'haunch') k += 15 * 390 * q.n; if (q.id === 'fish') k += 430 * (q.kg || 1); } return k; };
export function eat(e, want, fire) {
  let got = 0; const ate = {}; for (const o of larder(e)) { if (o.raw && !fire) continue; const soon = o.left < 22, lim = soon ? want + 700 : want; while (o.n > 0 && got < lim - 60) { if (!o.I.takeStack(o.q)) break; o.n--; got += o.kcal; ate[o.raw ? ITEMS[o.id].food.cook : o.id] = (ate[o.raw ? ITEMS[o.id].food.cook : o.id] || 0) + 1; } if (got >= want + 700) break; } return { kcal: got, ate };
}
export const cutUp = (e) => { // whole fish are cleaned, and haunches become meat as fast as it can be eaten, hung or salted
  let n = 0; const P = new Pool(e); for (const I of [e.store, e.inv]) for (const q of I.s.filter((q) => q.id === 'fish')) { const F = FISH[q.sp], mid = (F.kg[0] + F.kg[1]) / 2; I.drop(q, 1); P.add('fillet_raw', Math.max(1, Math.round(F.fil * lerp(0.6, 1.45, clamp(q.kg / (mid * 2))))), { age: q.age || 0 }); } while (P.count('meat_raw') < 10 && P.take('haunch', 1)) { P.add('meat_raw', 15, { age: 2 }); n++; if (n > 3) break; } return n; };

const at = (e, h) => e.cl.rows[clamp((e.day - 1) * 8 + Math.round(h / 3), 0, e.cl.rows.length - 1)];
export function lightIn(e, i) { const s = e.cl.sun(e.day), q = SLOTS[i], a = Math.max(q.a, s.rise - 0.5), b = Math.min(q.b, s.set + 0.5); return clamp((b - a) / (q.b - q.a)); }
export function vigour(e, task) { const b = e.body, S = e.st; return lerp(0.6, 1, smooth(3, 34, S.spirit)) * lerp(0.6, 1, smooth(15, 65, b.hp)) * (b.sprain > 0.1 && ['hunt', 'forage', 'wood'].includes(task) ? 0.5 : 1) * lerp(0.7, 1, smooth(b.line - 1, b.line + 4, b.mass)) * (b.sick > 0.4 ? 0.7 : 1); }
const skill = (e, k) => 1 + 0.11 * (e.body.lvl(k) - 1);
export const gear = {
  fish: (P) => (P.has('rod') ? 1 : P.has('hook') ? 0.72 : P.has('spear') ? 0.28 : 0), wood: (P) => { const a = P.has('axe'), s = P.has('saw'); return a && s ? 29 : a ? 24 : s ? 21 : P.has('hatchet') ? 15 : 8; }, hunt: (P) => (P.has('bow') && P.has('arrow') ? 1 : P.has('spear') ? 0.42 : 0.2),
};
export function landFish(e, sp, kg, age = 2) { const P = new Pool(e), F = FISH[sp], mid = (F.kg[0] + F.kg[1]) / 2, n = Math.max(1, Math.round(F.fil * lerp(0.6, 1.45, clamp(kg / (mid * 2))))); P.add('fillet_raw', n, { age }); if (e.r() < 0.3) P.add('bone', 1); if (F.fat && kg > 1.5) P.add('fat', 1); e.st.tot.fish++; e.st.tot.fishKg += kg; if (kg > (e.st.tot.best?.kg || 0)) e.st.tot.best = { sp, kg: +kg.toFixed(1), day: e.day }; e.st.stock.fish = Math.max(0.12, e.st.stock.fish - 0.012 / (e.life.size || 1)); return n; }
export const fishKg = (sp, r) => { const F = FISH[sp]; return lerp(F.kg[0], F.kg[1], Math.pow(r(), 1.9)); };

export function doSlot(e, task, i) {
  const S = e.st, L = e.life, b = e.body, q = e.cl.day(e.day), P = new Pool(e), r = e.r, sl = SLOTS[i], w = at(e, (sl.a + sl.b) / 2), light = lightIn(e, i), rain = w[2], snow = w[3], gale = smooth(0.62, 1, w[4]), v = vigour(e, task), out = { task, i, kcal: TASKS[task].kcal, text: '', good: 0 };
  if (task !== 'rest' && task !== 'water') { out.kcal *= 1 + 0.16 * smooth(15, 70, q.snow) + 0.15 * gale; if (rain > 0.2 && !L.hot) out.kcal += 50; }
  if (L.hot && i === 1 && task !== 'rest') { out.kcal += 60; S.sweat = (S.sweat || 0) + 1.3 + (q.kind === 'heat' ? 0.9 : 0); } if (task !== 'rest') S.sweat = (S.sweat || 0) + (L.hot ? 0.55 : 0);
  if (task === 'fish') {
    const F = L.fish(e.day, q), g = gear.fish(P); if (!g) { out.text = 'Nothing to fish with. You need a hook and some line, or at least a spear.'; return out; } let k = 1; if (q.ice > 0.015 && q.ice < 0.1) { k = 0.1; out.note = 'The ice is too thin to stand on and too thick to cast through.'; } else if (q.ice >= 0.1) k = P.has('axe') || P.has('hatchet') || P.has('shovel') || P.has('saw') ? 0.85 : 0.3;
    const l = TUNE.fish * F.rate * g * k * S.stock.fish * skill(e, 'fish') * (1 - 0.6 * gale) * (1 - 0.25 * rain) * lerp(0.35, 1, light) * [1.15, 0.8, 0.92, 1.15][i] * v, n = pois(l, r), got = {}; let big = 0; for (let j = 0; j < n; j++) { const sp = wpick(F.sp, r), kg = fishKg(sp, r); got[sp] = (got[sp] || 0) + 1; big = Math.max(big, kg); landFish(e, sp, kg); b.gain('fish', 5); }
    out.good = n; out.got = got; out.text = n ? cap(listing(got)) + (big > 3 ? ', the biggest ' + big.toFixed(1) + ' kilos.' : '.') : out.note || ['Not a touch.', 'Nothing but the wind on the line.', 'One take, and it threw the hook.', 'Hours of nothing.'][Math.floor(r() * 4)]; if (big > 3) S.joy = (S.joy || 0) + 2; b.gain('fish', 2); return out;
  }
  if (task === 'hunt') {
    const H = L.game(e.day, q), g = gear.hunt(P), bow = P.has('bow') && P.has('arrow'), got = {}; for (const s of H.small) { const n = pois(TUNE.small * s.rate * g * S.stock.game * skill(e, 'track') * lerp(0.2, 1, light) * (1 - 0.5 * gale) * v, r); if (n) { got[s.sp] = (got[s.sp] || 0) + n; P.add('meat_raw', s.meat * n, { age: 2 }); if (s.hide) P.add('hide', n); S.stock.game = Math.max(0.15, S.stock.game - 0.022 * n); S.tot.small += n; } } if (bow && r() < 0.16) P.take('arrow', 1);
    const sn = e.collect('snares'); for (const k in sn) got[k] = (got[k] || 0) + sn[k]; const n = Object.values(got).reduce((a, c) => a + c, 0); b.gain('track', 4 + 4 * n); out.good = n; out.got = got; out.text = n ? cap(listing(got)) + '.' : ['Tracks, all of them old.', 'A long walk for nothing.', 'You saw it before it saw you. Then it saw you.', 'The snares are empty.'][Math.floor(r() * (e.camp().snares ? 4 : 3))];
    for (const B of H.big) if (r() < TUNE.big * B.rate * S.stock.big * (bow ? 1 : P.has('spear') ? 0.3 : 0) * lerp(0.1, 1, light) * (1 - 0.5 * gale) * v) { out.big = B.sp; break; } return out;
  }
  if (task === 'forage') {
    const got = {}; let kc = 0; const f = S.stock.forage * lerp(0.25, 1, light) * (1 - 0.4 * gale) * v * skill(e, 'forage'); for (const p of L.forage(e.day, q)) { const n = pois(p.n * (p.mat ? lerp(0.4, 1, light) * v : f * TUNE.forage), r); if (!n) continue; P.add(p.id, n); if (!p.mat) { got[p.id] = n; kc += cookedKcal(p.id) * n; } } S.stock.forage = Math.max(0.08, S.stock.forage - 0.05); b.gain('forage', 5); out.good = kc > 120 ? 1 : 0; const nm = Object.keys(got).sort((a, c) => cookedKcal(c) * got[c] - cookedKcal(a) * got[a]).slice(0, 3).map((k) => name(k).toLowerCase()); out.text = nm.length ? cap(nm.length > 1 ? nm.slice(0, -1).join(', ') + ' and ' + nm[nm.length - 1] : nm[0]) + `, about ${Math.round(kc / 10) * 10} calories of it.` : q.snow > 12 ? 'Bark and cord. Everything else is under the snow.' : 'Bark and cord, and little to eat.'; return out;
  }
  if (task === 'wood') { const n = Math.round(gear.wood(P) * lerp(0.45, 1, light) * (1 - 0.25 * smooth(15, 70, q.snow)) * (1 - 0.3 * gale) * S.stock.wood * v * (1 + 0.06 * (b.lvl('wood') - 1)) * (0.88 + 0.24 * r())); P.add('firewood', n); P.add('stick', Math.round(n * 0.35)); S.stock.wood = Math.max(0.55, S.stock.wood - 0.003); b.gain('wood', 5); out.good = 1; out.wood = n; out.text = `${cap(num(n))} lengths, cut, carried and stacked.`; return out; }
  if (task === 'build') {
    const m = 175 * lerp(0.55, 1, light) * (1 - 0.35 * gale) * (1 - 0.3 * rain) * v * (1 + 0.09 * (b.lvl('wood') - 1)) * (P.has('axe') || P.has('saw') ? 1.12 : P.has('hatchet') ? 1 : 0.75), B = e.build(m); b.gain('wood', 6); if (B) { out.good = 1; out.text = B.done ? `The ${B.n} is finished.` : `The ${B.n} is ${Math.round(B.pct * 100)} percent done.`; if (B.done) S.joy = (S.joy || 0) + (B.big ? 9 : 4); else S.joy = (S.joy || 0) + 0.8; return out; } const fx = e.fix(); out.text = fx || 'Nothing left half built. You split kindling and tidy camp.'; if (!fx) P.add('stick', 8); return out;
  }
  if (task === 'water') { S.water = Math.min(9, (S.water || 0) + 6); out.good = 1; out.text = P.has('pot') || P.has('bottle') || P.has('tin') ? 'Six {liters|quarts}, boiled and set in the shade.' : 'Hauled in bark. It has not been boiled.'; return out; }
  S.rested = (S.rested || 0) + 1; b.sprain *= 0.62; b.sick *= 0.6; b.hp = Math.min(100, b.hp + 7 * v); out.good = 1; const fx = S.rested === 1 ? e.fix() : null; out.text = fx || ['You lie still and let your hands stop aching.', 'You mend a seam and watch the water.', 'Sleep, on and off.', 'You carve a spoon you do not need.'][Math.floor(r() * 4)]; return out;
}

// how warm a night you can expect; below zero is trouble
export const WARM = { logshelter: 10, bark_hut: 6, leanto: 5, tarp_shelter: 3, shade: 1 };
export const passive = (e) => { const L = e.life, q = e.cl.day(e.day), s = e.st.stock; return { net: TUNE.net * L.net(e.day, q) * s.fish, trap: TUNE.net * L.trap(e.day, q) * s.fish, snare: TUNE.snare * L.snare.rate * s.game }; }; // what a net, a trap and a snare bring in a day
export function warmth(e, c = e.camp(), fireK = 1) { const P = new Pool(e), q = e.cl.day(e.day); let w = q.lo - 13 + (WARM[c.kind] || 0) * (c.hurt ? 0.4 : 1) + (P.has('sleepbag') ? 15 : 0) + (P.has('blanket') ? 6 : 0) + (e.body.hood || P.has('furs') ? 3 : 0) + (c.bed ? 4 : 0) + (c.fire ? (c.hearth ? 11 : 8 * (q.kind === 'storm' || q.kind === 'blizzard' ? 0.6 : 1)) * fireK : 0) + Math.min(4, 0.5 * (e.st.hides || 0)); return w; }
export function woodNeed(e, c = e.camp()) { const q = e.cl.day(e.day); return e.life.hot ? 4 : clamp(Math.round((7 + Math.max(0, 4 - q.lo) * 0.52) * (c.hearth ? 0.74 : 1)), 5, 20); }
export const WATER = 3; // litres a day that ordinary chores bring in
export function mood(e, o, c = e.camp()) { // what the last day and night did to your head: food, cold, weather, company
  const S = e.st, b = e.body, D = b.d, q = e.cl.day(o.day || e.day), P = new Pool(e); let ds = -0.3 - 0.013 * e.day - 0.05 * S.spirit; const W = [], sad = (v, t) => { if (v > 0.35) W.push([v, t]); return v; }; sad(0.013 * e.day - 0.5, 'missing home'); ds += o.in >= 2600 ? 3 : o.in >= 1700 ? 1.7 : o.in >= 1000 ? 0.2 : -sad(o.in >= 500 ? 1.8 : 3.6, 'too little to eat'); if (o.kinds >= 3) ds += 0.5; ds -= sad(Math.min(6, o.lack * 0.42), 'cold nights') + sad(o.dry > 1 ? 1.5 : 0, 'thirst') + sad(o.soaked ? 2 : 0, 'a night in the rain'); ds += { storm: -1.1, blizzard: -1.4, clear: 0.5, heat: -0.8 }[q.kind] || 0; sad({ storm: 1.1, blizzard: 1.4, heat: 0.8 }[q.kind] || 0, q.kind === 'heat' ? 'the heat' : 'the storm'); if (q.aurora) ds += 2.4; if (P.has('photo')) ds += 0.9; if (!P.has('headnet') && q.lo > 7 && (e.life.hot || e.day < 24)) ds -= sad(0.5, 'mosquitoes'); ds += S.rested === 1 ? 1.2 : S.rested === 2 ? 0.7 : S.rested > 2 ? -sad(1, 'too much time to think') : 0; ds += c.kind === 'logshelter' ? 0.6 : c.kind === 'bark_hut' ? 0.4 : c.kind ? 0 : -sad(1.6, 'no roof of your own'); if (b.hp < 40) ds -= sad(2, 'pain'); if (o.fire !== undefined && o.fire < 0.2) ds -= sad(0.8, 'no fire in the evening'); ds += S.joy || 0; ds *= ds < 0 ? lerp(1, D.drain, 0.5) : 1; S.spirit = clamp(S.spirit + ds, 0, 100); S.joy = 0; S.rested = 0; S.sweat = 0; S.lack = o.lack; W.sort((x, y) => y[0] - x[0]); S.blue = ds < -0.6 && W.length ? W.slice(0, 2).map((w) => w[1]).join(' and ') : ''; return ds;
}

export function doNight(e, plan, burnt) { // chores, supper, sleep; returns the day's account
  const S = e.st, L = e.life, b = e.body, q = e.cl.day(e.day), P = new Pool(e), r = e.r, c = e.camp(), D = b.d, o = { lines: [], hi: q.hi, lo: q.lo };
  const net = e.collect('nets'), n = Object.values(net).reduce((a, k) => a + k, 0); if (n) o.lines.push(cap(listing(net)) + ' in the net.'); const sn = e.collect('snares'), m = Object.values(sn).reduce((a, k) => a + k, 0); if (m) o.lines.push(cap(listing(sn)) + ' in the snares.');
  const need = woodNeed(e, c), have = Math.min(need, P.count('firewood')), stk = Math.min((need - have) * 5, P.count('stick')); if (have) P.take('firewood', have); if (stk) P.take('stick', stk); const canFire = c.fire && (P.has('matches') || P.has('ferro') || S.embers); let k = canFire ? clamp((have + stk / 5) / need) : 0; if (canFire && k > 0.2) { if (!S.embers && !P.has('ferro') && r() < 0.6) P.take('matches', 1); S.embers = k > 0.85; } else S.embers = false; o.fire = k; if (need && k < 0.6) o.lines.push(!c.fire ? 'No fire tonight.' : k < 0.05 ? 'The fire was out by dark.' : 'The wood ran out before morning.');
  cutUp(e); const part = plan.part ?? 1, F = eat(e, RATIONS[plan.ration].kcal * part, k > 0.1); o.in = Math.round(F.kcal); o.ate = F.ate; o.hung = e.hang(k > 0.1);
  const w = L.hot ? 6 : warmth(e, c, k), lack = Math.max(0, -w), chores = 300, rest = 640 + clamp(lack * 42, 0, 850); o.lack = lack; o.out = Math.round((burnt + (chores + rest) * part) * (0.45 + 0.55 * b.mass / 82) * lerp(1, D.drain, 0.32)); const left = clamp(F.kcal * 0.6, 60, 1900), d = F.kcal * lerp(1, D.food, 0.26) - o.out + (b.food - left); /* what is still in your stomach is not lost, only moved */ b.mass += d < 0 ? d / 7700 : Math.min(d, 1600) * 0.85 / 7700; b.food = left;
  if (L.hot) { const want = 3.4 + (S.sweat || 0) + (q.kind === 'heat' ? 0.8 : 0), hv = WATER + (S.water || 0) + (c.soak ? 3 : 0) + (q.mm > 8 && c.catcher ? 3 : 0), sh = Math.max(0, want - hv); S.water = clamp((S.water || 0) - Math.max(0, want - WATER - (c.soak ? 3 : 0) - (q.mm > 8 && c.catcher ? 3 : 0)), 0, 9); o.dry = sh; b.water = clamp(2.7 - sh * 0.7, 0.3, 2.8); if (sh > 0.7) o.lines.push(sh > 2 ? 'Not nearly enough water. Your head pounds.' : 'You went to bed thirsty.'); if (sh > 1.5) b.hp -= (sh - 1) * 5 * D.hurt; } else b.water = 2.4;
  if (!P.has('pot') && !P.has('bottle') && !P.has('tin') && !c.soak && r() < 0.09) { b.sick = Math.min(1, b.sick + 0.6); o.lines.push('Cramps in the night. Unboiled water does that sooner or later.'); }
  const roof = c.kind && c.kind !== 'shade'; if (!roof && (q.mm > 8 || q.fell > 5)) { b.sick = Math.min(1, b.sick + 0.15); o.lines.push('Rain on you all night.'); o.soaked = 1; } if (lack > 3) o.lines.push(lack > 14 ? 'A dangerous night. You could not feel your feet by dawn.' : lack > 7 ? 'A bitter night. You hardly slept.' : 'Cold enough to keep waking you.'); if (lack > 9) b.hp -= (lack - 9) * 2.2 * D.cold; b.core = clamp(98.2 - lack * 0.12, 95.2, 98.4); b.wet = 4; b.rest = clamp(96 - lack * 4 - (o.soaked ? 25 : 0) - (S.spirit < 20 ? 12 : 0), 30, 100);
  if (b.mass < b.line - 0.5) b.hp -= 2; if (b.hp > 0) b.hp = clamp(b.hp + (o.in > 900 && lack < 6 && !(o.dry > 1.5) ? 7 : 1.5) * (1 - b.sick * 0.7), 1, 100); b.sick = Math.max(0, b.sick - 0.18); b.sprain = Math.max(0, b.sprain - 0.12); if (b.bleed) b.bleed = 0;
  if (q.aurora) o.lines.push('The lights were out, green from one ridge to the other.'); o.kinds = Object.keys(F.ate).length; o.ds = mood(e, { ...o, in: o.in / Math.max(0.4, part) }, c); if (o.ds < -2.4 && S.blue) o.lines.push(`Your spirit is sinking: ${S.blue}.`); return o;
}
export function turnDay(e) { // the country slowly recovers from you
  const s = e.st.stock, L = e.life; s.fish += (1 - s.fish) * 0.12; s.game += (1 - s.game) * 0.045; s.big += (1 - s.big) * 0.06; s.forage += (L.growth(e.day, e.cl.day(e.day)) - s.forage) * 0.07; s.wood += (1 - s.wood) * 0.004; for (const k in s) s[k] = clamp(s[k], 0, 1.3);
}
export const smell = (e) => { const c = e.camp(); let s = 0; for (const q of e.store.s) s += (ITEMS[q.id].food?.smell || 0) * q.n * (q.id === 'haunch' ? 3 : 1); return { box: s, out: c.racked || 0, k: (s * [1, 0.45, 0.06][c.box] + (c.racked || 0) * 0.5) }; }; // what the wind carries out of camp

// ---- the others: nine people dropped somewhere else on the same day ----
const WHO = [['Dana', 'Montana'], ['Ruben', 'New Mexico'], ['Priya', 'Vermont'], ['Colt', 'Kentucky'], ['Mareike', 'Lower Saxony'], ['Tomasz', 'the Carpathians'], ['Ife', 'Georgia'], ['Wren', 'Nova Scotia'], ['Hollis', 'Arkansas'], ['Saoirse', 'Donegal'], ['Ken', 'Hokkaido'], ['Marguerite', 'Quebec'], ['Dell', 'Idaho'], ['Anahera', 'the Waikato'], ['Yusuf', 'Anatolia'], ['Britt', 'Dalarna']];
const ENDS = [[8, ['missed home', 'never got a fire to hold', 'bad water', 'a bear on the second night']], [25, ['missed home', 'a cut hand', 'lost the ferro rod', 'could not stay dry', 'a fishhook in the thumb']], [50, ['lost too much weight', 'missed home', 'a cracked tooth', 'chest infection', 'a turned knee']], [90, ['pulled at the medical check', 'frostbite', 'hunger', 'missed home', 'nothing left to burn']]];
export function rivals(r, hot) { const w = WHO.slice(); const o = []; for (let i = 0; i < 9; i++) { const [n, p] = w.splice(Math.floor(r() * w.length), 1)[0]; const u = r(), d = Math.max(1, Math.round(i === 8 ? 58 + 31 * r() : 2 + 72 * Math.pow(u, 1.25))); const E = ENDS.find((q) => d <= q[0])[1], why = E[Math.floor(r() * E.length)]; o.push({ n, p, d, why: hot && /frost|burn/.test(why) ? 'the heat' : why }); } return o.sort((a, b) => b.d - a.d); }
