// Someone at your shoulder who has done this before: warnings while there is still time, a list before dark, and now and then one question to think about.
import { BUILDS, ITEMS, RECIPES, fits, name, cup } from './items.js';
import { foods, mealText, nextDrink, nextMeal } from './meal.js';
import { POI } from '../world/land.js';
import { Saves } from './save.js';
import { W as Here } from '../world/worlds/index.js';

const ROOFS = ['logshelter', 'bark_hut', 'leanto', 'tarp_shelter', 'shade'], BEDDED = new Set(['cabin', 'logshelter', 'bark_hut']);
const CAN = ['tarp_shelter', 'leanto', 'bough_bed', 'rod', 'fire_ring', 'rack', 'torch', 'snare', 'signal_fire']; // worth a word the first time you hold everything for it
const WHERE = { stick: 'Dry sticks lie under the trees.', boughs: 'Cut boughs from firs and spruces.', cordage: 'Dig roots at the foot of a spruce, or cut birch bark into strips.', bark_roll: 'Peel bark from the birches.', firewood: 'Fell a small tree with a hatchet and cut it up.', stone: 'Stones lie along the shore.', moss: 'Moss grows in wet ground and under old firs.', hook: 'Look in the tackle box, or carve one from bone.' };
const EATS = 'Look for berries, nuts and mushrooms as you walk, or fish the lake.';
const away = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), cap = (s) => s[0].toUpperCase() + s.slice(1), many = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const words = (l) => (l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' and ' + l[l.length - 1]);
const soon = (q) => (q < 0.8 ? 'within the hour' : q < 1.6 ? 'in about an hour' : `in about ${Math.round(q)} hours`);
const where = (id) => Here.life.where?.[id] || WHERE[id] || '';

const THREAT = {
  bear: ['A bear, close by', (g) => `Do not run. Face it and back away slowly.${g.inv.has('bearspray') ? ` Bear spray reaches about ${g.ui.dist(7)}.` : ' If you carry raw fish or meat, drop it.'}`],
  wolf: ['Wolves', () => 'Do not run. Get beside a fire or light a torch. They will not come near a flame.'],
  moose: ['An angry moose', () => 'Back off and put a thick tree between you. It loses interest quickly.'],
  croc: ['Crocodile', () => 'Get away from the water’s edge, now. Ten steps is enough.'],
  snake: ['A snake, right by your feet', () => 'Stand still, then step back slowly. It only strikes at what comes close.'],
};
const SKY = { // what is on its way, and what to do about it while it is still dry
  storm: ['storm', 'A thunderstorm', (S, hot) => (S.home ? 'Get back under your roof before it breaks, with dry wood beside you. Rain puts out an open fire.' : `You have no roof yet. Even a tarp keeps the worst of it off.${hot ? ' Stay out of the dry riverbed.' : ' Stay off the water.'}`)],
  snowing: ['snowing', 'Snow', () => 'Cut and stack firewood now. Afterwards it will be wet and hard to find.'],
  wind: ['wind', 'A gale', () => 'Stay off the lake and out from under dead trees. A fire burns through its wood much faster in the wind.'],
  rain: ['rain', 'Rain', (S, hot) => (hot ? 'Rain is safe to drink, so set something out to catch it, and get your firewood under cover.' : S.home ? 'Get wood and tinder under your roof, and keep your clothes dry.' : 'Wet clothes lose half their warmth. Find a roof, or build one.')],
};

// id, how many game hours until it may be said again, how urgent (0 a thought, 1 a warning, 2 danger), and when
const RULES = [
  { id: 'threat', every: 2.5, now: 1, hot: 2, if: (A, g) => { const q = THREAT[g.animals.threat()]; return q && { ic: 'paw', t: q[0], b: q[1](g) }; } },
  { id: 'bitten', every: 3, now: 1, hot: 2, if: (A, g) => g.body.venom > 0.02 && !g.body.bound && { ic: 'venom', t: 'You have been bitten', b: 'Bind the leg tight, then lie still until it passes. Walking spreads it.', k: A.key('U', 'to bind it', 'Tap the red label to bind it') } },
  { id: 'bleed', every: 2, now: 1, hot: 2, if: (A, g) => g.body.bleed > 0.04 && { ic: 'bleed', t: 'You are bleeding', ...A.wound() } },
  { id: 'cold', every: 1.4, hot: 1, if: (A, g) => (g.body.stage > 0 && g.body.net < -12 ? { hot: g.body.stage > 1 ? 2 : 1, ic: 'cold', t: g.body.stage > 1 ? 'You are dangerously cold' : 'You are getting cold', ...A.warm() } : null) },
  { id: 'heat', every: 2, hot: 1, if: (A, g) => g.body.heat > 0.4 && { hot: g.body.heat > 0.8 ? 2 : 1, ic: 'heat', t: 'You are overheating', b: 'Get into shade or into the water, and drink. Heavy work can wait until the sun is lower.' } },
  { id: 'thirst', every: 1.6, hot: 1, if: (A, g) => (g.body.waterPct < 12 || (g.body.waterPct < 36 && A.due('thirst', 4.5))) && { hot: g.body.waterPct < 8 ? 2 : 1, ic: 'water', t: g.body.waterPct < 12 ? 'You need water now' : 'You are getting thirsty', ...A.drink() } },
  { id: 'hunger', every: 2.5, hot: 1, if: (A, g) => (g.body.foodPct < 10 || (g.body.foodPct < 36 && A.due('hunger', 6))) && { hot: g.body.foodPct < 4 ? 2 : 1, ic: 'food', t: g.body.foodPct < 10 ? 'You are starving' : 'You are getting hungry', ...A.meal() } },
  { id: 'turn', every: 1e9, hot: 0, if: (A, g) => A.tch && g.playSec > 9 && innerHeight > innerWidth * 1.25 && { ic: 'phone', sec: 9, t: 'Try turning it sideways', b: 'You see far more of the country that way. Holding it upright works too.' } },
  { id: 'eat1', every: 1e9, hot: 0, if: (A, g) => g.playSec > 34 && foods(g).ready.length > 0 && { ic: 'food', sec: 14, t: 'How to eat and drink', b: `The ${A.tch ? 'Eat and Drink buttons at the top left' : 'Eat and Drink boxes beside your tools'} always show the best thing you have, and light up when you need them.`, k: A.tch ? null : [['9', 'to eat'], ['0', 'to drink']] } },
  { id: 'wx', every: 0.3, hot: 1, if: (A, g, S) => { for (const c of S.wx) if (A.due('wx_' + c.k, 13)) { const [ic, t, b] = SKY[c.k]; return { id: 'wx_' + c.k, ic, t: `${t} ${soon(c.q)}`, b: b(S, g.hot), k: !S.home && c.k !== 'wind' ? A.key('B', 'to build', 'Open the pack, then Build') : null }; } return null; } },
  { id: 'dusk', every: 12, hot: 1, if: (A, g, S) => (S.toDark > 0.25 && S.toDark < 2.6 ? A.dusk(S) : null) },
  { id: 'far', every: 12, hot: 1, if: (A, g, S) => S.home && S.toDark > 0 && S.away > 140 && S.toDark < 0.5 + S.away / 900 && { ic: 'tent', t: 'Time to head back', b: `Your shelter is ${g.ui.dist(S.away)} away and it is dark in ${g.ui.dur(S.toDark)}.` } },
  { id: 'lowfire', every: 1, hot: 1, if: (A, g, S) => { const f = g.fires.nearest(g.player.p, 12, true); if (!f || f.kind === 'signal' || f.hours > 0.42 || !(S.dark || f.pot || f.slots.some(Boolean) || g.body.core < 97.4 || (g.world.w?.tempC ?? 10) < 4)) return null; const has = ['firewood', 'stick', 'boughs'].some((i) => g.inv.has(i)); return { ic: 'fire', t: 'The fire is nearly out', b: has ? 'Put more wood on before it dies. Lighting a new one costs a match.' : 'You are out of wood. ' + where('stick'), k: has ? A.key('E', 'at the fire to feed it', 'Tap the fire to feed it') : null }; } },
  { id: 'done', every: 0.6, hot: 1, if: (A, g) => g.fires.list.some((f) => { const d = away(f, g.player.p); return d > 11 && d < 70 && f.slots.some((s) => s && f.slotState(s).s === 'done'); }) && { ic: 'food', t: 'Your food is done', b: 'It is still on the fire, and it burns if you leave it there.' } },
  { id: 'soaked', every: 5, hot: 1, if: (A, g) => !g.hot && g.playSec > 300 && g.body.wet > 68 && g.player.depth < 0.2 && (g.world.w?.tempC ?? 10) < 13 && { ic: 'wet', t: 'Your clothes are soaked', b: 'Wet clothes lose half their warmth. Stand close to a fire until they are dry, before the sun goes down.' } },
  { id: 'spoil', every: 9, hot: 1, if: (A, g) => { const F = foods(g), o = [...F.raw, ...F.ready].filter((q) => q.left < 5 && q.left > 0.3).sort((a, b) => b.kcal * b.n - a.kcal * a.n)[0]; if (!o) return null; const f = ITEMS[o.id].food, n = name(o.id).toLowerCase(); return { ic: 'food', t: 'Some of your food is about to go off', b: o.id === 'fish' ? 'Clean the fish today, then cook the fillets or hang them on a drying rack.' : f.dry ? `Cook the ${n} today, or hang it on a drying rack. Dried, it keeps for weeks.` : f.cook ? `Cook the ${n} today.` : `Eat the ${n} today.` }; } },
  { id: 'lamp', every: 22, hot: 1, if: (A, g, S) => { const q = g.inv.find('flashlight'); return S.toDark > 0 && S.toDark < 4 && q && q.cond < 0.2 && !g.inv.has('lantern') && { ic: 'lamp', t: 'The flashlight is nearly flat', b: g.inv.has('batteries') ? 'Put the fresh batteries in before dark.' : 'Make a torch before dark, or stay by the fire tonight.', k: A.key('K', 'to craft', 'Open the pack, then Craft') }; } },
  { id: 'smell', every: 20, hot: 1, if: (A, g, S) => S.toDark < 1.6 && S.toDark > -3 && g.inv.smell() > 4 && { ic: 'paw', t: 'Your pack smells of food', b: `Animals follow that smell after dark. ${g.season ? 'Put the meat and fish in the camp stores.' : 'Cook it or dry it, or leave it well away from where you sleep.'}` } },
  { id: 'plane', every: 23, hot: 1, if: (A, g) => !g.season && g.day >= 5 && g.day < 9 && g.hour > 8 && g.hour < 18 && !g.builds.list.some((b) => b.id === 'signal_fire' && b.prog >= 1) && { ic: 'flag', t: g.day < 8 ? `The plane comes in ${many(8 - g.day, 'day')}` : 'The plane comes this morning', b: 'The pilot looks for smoke. Build a signal fire on open shore, and light it when you hear the engine.', k: A.key('B', 'to build', 'Open the pack, then Build') } },
  { id: 'spirit', every: 44, hot: 1, if: (A, g) => { const T = g.season?.st; return T && T.spirit < 32 && g.day < 90 && { hot: T.spirit < 14 ? 2 : 1, ic: 'moon', sec: 15, t: T.spirit < 14 ? 'You are close to giving up' : 'Your spirit is low', b: `${T.blue ? cap(T.blue) + '. ' : ''}A full supper, one shift of rest and a warm, dry night all lift it. So does a bit of fun: skip a stone, or look up at the stars. At the very bottom you will press the button on the radio.`, k: A.key('N', 'to plan the day', 'Tap the calendar') }; } },
  { id: 'thin', every: 60, hot: 1, if: (A, g) => { const b = g.body, d = b.mass - b.line; return g.season && d < 4.2 && g.day < 90 && { hot: d < 1.6 ? 2 : 1, ic: 'food', sec: 15, t: `${g.ui.weight(Math.max(0, d))} above the line`, b: `They pull you out at ${g.ui.weight(b.line)}. Eat what you have, do less heavy work, and put every shift into fish and meat.`, k: A.key('N', 'to plan the day', 'Tap the calendar') }; } },
  { id: 'plan', every: 46, hot: 0, if: (A, g, S) => g.season && g.day < 89 && !S.dark && !g.season.why() && g.season.left().length > 1 && { ic: 'cal', sec: 14, t: g.journal.done.plan ? 'Nothing much on today?' : 'You can plan whole days now', b: 'Choose what to do with each part of the day and how much to eat, then let it go by in a few seconds. It stops when something needs you.', k: A.key('N', 'to plan the day', 'Tap the calendar') } },
  { id: 'keep', every: 11, hot: 0, if: (A, g) => g.playSec > 200 && !Saves.keeps() && { ic: 'disk', sec: 16, t: 'This browser will forget your game', b: 'Saved games are gone once you close it. Before you stop, open the menu, choose Save game and copy the save code.', k: A.key('Esc', 'for the menu', 'Tap the pause button for the menu') } },
  { id: 'can', every: 0.7, soft: 1, hot: 0, if: (A, g, S) => A.able(S) },
  { id: 'next', every: 2.5, soft: 1, hot: 0, if: (A, g, S) => { if (A.idle < 210) return null; const o = A.todo(S).find((q) => q.q && A.due('q_' + q.id, 10) && !(q.id === 'drink' && !A.due('thirst', 5)) && !(q.id === 'eat' && !A.due('hunger', 6))); return o && { id: 'q_' + o.id, ic: o.ic, t: o.q, b: o.b, k: o.k }; } },
];

export class Advisor {
  constructor(game, saved) { this.g = game; this.seen = { ...(saved?.seen || {}) }; this.t = 3; this.gap = 6; this.idle = 0; }
  save() { return { seen: this.seen }; }
  get tch() { return !!this.g.ui.touch?.on; }
  key(k, word, tap) { return this.tch ? [[null, tap]] : [[k, word]]; }
  due(id, hours) { const s = this.seen[id]; return s === undefined || this.g.t - s >= hours; }

  // ---- the whole situation at a glance ----
  home() { const g = this.g; if (g.season) { const b = g.season.home(); return b ? { x: b.x, z: b.z, id: b.id } : null; } let o = null, bd = 1e9; const p = g.player.p, look = (x, z, id) => { const d = Math.hypot(x - p.x, z - p.z); if (d < bd) { bd = d; o = { x, z, id }; } }; for (const b of g.builds.list) if (b.prog >= 1 && ROOFS.includes(b.id)) look(b.x, b.z, b.id); if (POI.cabin && g.places.found.has('cabin')) look(POI.cabin.x, POI.cabin.z, 'cabin'); return o; }
  look(coming) { // coming: count from the evening ahead, even if the sun is not up yet
    const g = this.g, p = g.player.p, wt = g.world.weather, h = g.hour, T0 = g.t - h, sun = g.world.sky.daylight(g.day), next = g.world.sky.daylight(g.day + 1).rise + 24, early = !coming && h < sun.rise, from = early ? h : Math.max(h, sun.set), to = early ? sun.rise : next, q = {}, S = { h, dark: early || h > sun.set, toDark: early ? sun.set - h : sun.set - h, toLight: to - h, lo: 99, rain: 0, snow: 0, wind: 0, thunder: 0 };
    for (let t = from; t <= to; t += 0.75) { wt.sample(T0 + t, q); S.lo = Math.min(S.lo, wt.temp(T0 + t)); for (const k of ['rain', 'snow', 'wind', 'thunder']) S[k] = Math.max(S[k], q[k]); }
    const I = g.inv, link = I.link; if (g.season && !link) I.link = g.season.store; /* what waits at camp counts, wherever you are standing */ const f = foods(g), H = (S.home = this.home()), fire = (S.fire = (H && g.fires.nearest(H, 7, false)) || g.fires.nearest(p, 14, false)); S.wood = (I.count('stick') * ITEMS.stick.fuel + I.count('firewood') * ITEMS.firewood.fuel) / 60 + (fire?.hours || 0); I.link = link;
    S.need = g.hot ? 2 : Math.min(7, Math.max(3, (to - from) * 0.55)); S.kcal = [...f.ready, ...f.raw].reduce((s, o) => s + o.kcal * o.n, 0); S.days = S.kcal / (g.season ? 2000 : 1700); S.clean = I.s.reduce((s, o) => s + (o.water > 0 && o.clean ? o.water : 0), 0); S.away = H ? away(H, p) : 0;
    S.bed = !!H && (BEDDED.has(H.id) || g.builds.list.some((b) => b.id === 'bough_bed' && b.prog >= 1 && away(b, H) < 3.6)) || I.has('sleepbag'); S.wx = this.coming(7); return S;
  }
  coming(span) { // changes in the weather that are on their way, the worst first
    const g = this.g, w = g.world.weather, is = { storm: (s) => s.thunder > 0.35, snowing: (s) => s.snow > 0.22, wind: (s) => s.wind > 0.74, rain: (s) => s.rain > 0.22 }, now = w.sample(g.t, {}), q = {}, at = {}; for (let d = 0.5; d <= span; d += 0.5) { w.sample(g.t + d, q); for (const k in is) if (at[k] === undefined && is[k](q)) at[k] = d; } return Object.keys(is).filter((k) => at[k] !== undefined && !is[k](now) && !(k === 'rain' && (is.storm(now) || at.storm - at.rain < 2)) && !(k === 'wind' && at.storm !== undefined)).map((k) => ({ k, q: at[k] }));
  }
  short(cost) { const l = Object.entries(cost).map(([k, n]) => [k, n - this.g.inv.count(k)]).filter((q) => q[1] > 0).sort((a, b) => b[1] - a[1]); return { n: l.reduce((s, q) => s + q[1], 0), text: words(l.map(([k, n]) => `${n} ${name(k).toLowerCase()}`)), where: l.length ? where(l[0][0]) : '' }; } // what is still missing, and where the most of it comes from
  stock(S, dusk) { // the same five things every evening, ticked or not
    const u = this.g.ui, l = [], add = (ok, t) => l.push({ ok, t }); if (dusk) { add(!!S.home && S.away < 160, !S.home ? 'No shelter yet' : S.away < 160 ? 'A roof' : `A roof, but it is ${u.dist(S.away)} away`); add(S.bed, S.bed ? 'A bed off the ground' : 'No bed, and the ground is cold'); }
    add(S.wood >= S.need, S.wood < 0.2 ? 'No firewood' : `Firewood for ${u.dur(S.wood)}${S.wood >= S.need ? '' : `, and you want ${Math.round(S.need)} h`}`); add(S.clean >= 0.35, S.clean >= 0.05 ? `${u.vol(S.clean)} of clean water` : 'No clean water with you'); add(S.days >= (dusk ? 0.3 : 1), S.days < 0.1 ? 'Nothing to eat' : S.days < 1 ? 'Food for part of a day' : `Food for about ${many(Math.round(S.days), 'day')}`); return l;
  }
  dusk(S) { const u = this.g.ui, l = this.stock(S, true), miss = l.some((q) => !q.ok); return { ic: 'moon', sec: 17, hot: miss ? 1 : 0, t: miss ? `Dark in ${u.dur(S.toDark)}` : 'You are ready for the night', b: `Down to ${u.temp(S.lo)}${S.thunder > 0.35 ? ', with thunder' : S.snow > 0.2 ? ', with snow' : S.rain > 0.2 ? ', with rain' : S.wind > 0.72 ? ', and a hard wind' : ''}.`, list: l, k: miss ? this.key('H', 'for what to do first', 'Tap ? for what to do first') : null }; }
  sky(S) { const g = this.g, u = g.ui; return `${S.dark ? `Light in ${u.dur(S.toLight)}` : `Dark in ${u.dur(S.toDark)}`}, down to ${u.temp(S.lo)} tonight. ${g.world.weather.forecast(g.t)}`; }

  // ---- how to do the thing, right here and now ----
  wound() { const g = this.g, R = RECIPES.find((r) => r.id === 'bandage'); if (g.inv.has('bandage') || g.inv.has('medkit')) return { b: 'It will not stop by itself. Bind it before you do anything else.', k: this.key('U', 'to bandage it', 'Tap the red label to bandage it') }; const m = this.short(R.in); return { b: m.n ? `You have nothing to bind it with. A bandage still needs ${m.text}.` : 'You have what it takes to make a bandage.', k: this.key('K', 'to craft one', 'Open the pack, then Craft') }; }
  warm() { const g = this.g, f = g.fires.nearest(g.player.p, 14, false), lit = f?.lit; return { b: g.player.depth > 0.3 ? 'Get out of the water first, then get to a fire.' : g.body.wet > 45 ? `Your clothes are wet and the wind goes straight through them. ${lit ? 'Stay close to the fire until they are dry.' : 'Get a fire going and dry them.'}` : lit ? 'Move closer to the fire and feed it.' : 'Get out of the wind and light a fire. Walking hard helps for a while.', k: lit ? null : f ? this.key('E', 'at the fire to light it', 'Tap the fire to light it') : this.key('B', 'to build a campfire', 'Open the pack, then Build') }; }
  drink() {
    const d = nextDrink(this.g), n = d.id ? cup(d.id) : '', K = (w, tap) => this.key('0', w, 'Tap ' + tap); switch (d.k) {
      case 'pot': return { b: d.t === 'Tea' ? 'The tea on the fire is ready.' : 'The water on the fire has boiled.', k: K('to have it', d.t) }; case 'drink': return { b: `There is clean water in your ${n}.`, k: K('to drink', 'Drink') };
      case 'boil': return { b: `The water in your ${n} has not been boiled, and you are standing at a fire.`, k: K('to set it on the coals', 'Boil') }; case 'risk': return { b: `The water in your ${n} has not been boiled yet. Take it to a lit fire.`, k: this.key('0', 'at the fire to boil it', 'At the fire, tap Boil') };
      case 'fill': return { b: d.clean ? `This water is clean. Fill your ${n}.` : `Fill your ${n} here, then boil it on a fire.`, k: K('to fill it', 'Fill') }; case 'lap': return { b: d.clean ? 'This water is clean. Drink from your hands.' : 'You can drink here from your hands, but water that has not been boiled can make you sick.', k: K('to drink', 'Drink') };
      case 'empty': return { b: `Your ${n} is empty. Fill it at the water, then boil it on a fire.`, k: this.key('0', 'at the water to fill it', 'At the water, tap Fill') }; default: return { b: 'You have nothing to carry water in. Go to the water’s edge and drink there.', k: null };
    }
  }
  meal() {
    const m = nextMeal(this.g), n = mealText(m).toLowerCase(), have = `In your pack: ${n}${m.n > 1 ? ' ×' + m.n : ''}.`, K = (w, tap) => this.key('9', w, 'Tap ' + tap); switch (m.k) {
      case 'hot': return { b: `The ${n} on the fire is done.`, k: K('to eat it', 'Eat') }; case 'eat': return { b: have, k: K('to eat', 'Eat') }; case 'cook': return { b: have + ' The fire is right here.', k: K('to put it on the coals', 'Cook') };
      case 'raw': return { b: have + ' Cook it at a lit fire first.', k: this.key('9', 'at the fire to cook it', 'At the fire, tap Cook') }; case 'clean': return { b: have + ' Clean it, then cook the fillets.', k: K('to clean it', 'Clean') }; default: return { b: 'You have nothing to eat. ' + this.eats(), k: null };
    }
  }
  eats() { const I = this.g.inv, rod = I.has('rod'); return (Here.life.eats || EATS) + (rod ? ' Fish bite best at dawn and dusk.' : I.has('hook') ? ` Your hook, ${words(Object.entries(RECIPES.find((r) => r.id === 'rod').in).filter(([k]) => k !== 'hook').map(([k, n]) => `${n} ${name(k).toLowerCase()}`))} make a fishing pole.` : ''); }
  roof() {
    const g = this.g, un = g.builds.list.find((q) => q.prog < 1 && ROOFS.includes(q.id)); if (un) return { b: `The ${g.ui.buildName(un.id).toLowerCase()} you started is not finished yet.` }; let best = null; for (const o of BUILDS) { if (!ROOFS.includes(o.id) || o.id === 'logshelter' || !fits(o, g.mode, g.hot) || (o.cost.tarp && !g.inv.has('tarp'))) continue; const m = this.short(o.cost); if (!best || m.n < best.m.n) best = { o, m }; }
    if (!best) return { b: 'Look for somewhere out of the wind.' }; const n = best.o.n.toLowerCase(); return { b: best.m.n ? `A ${n} still needs ${best.m.text}. ${best.m.where}` : `You have everything for a ${n}.`, k: this.key('B', best.m.n ? 'to see what it takes' : 'to build it', 'Open the pack, then Build') };
  }
  able(S) { // the moment you hold everything for something useful
    const g = this.g, I = g.inv; for (const id of CAN) {
      if (!this.due('can_' + id, 1e9)) continue; const R = BUILDS.find((o) => o.id === id) || RECIPES.find((o) => o.id === id); if (!R || !fits(R, g.mode, g.hot) || !I.can(R.cost || R.in) || (R.tool && !(R.tool === 'chop' ? g.chopper() : I.has(R.tool)))) continue; const have = R.cost ? g.builds.list.some((b) => b.id === id) : I.has(id); if (have || (id === 'fire_ring' && g.fires.nearest(g.player.p, 70, false)) || (id === 'rack' && I.smell() < 1) || (id === 'signal_fire' && g.day < 5) || (id === 'bough_bed' && !S.home) || (id === 'torch' && S.toDark > 3)) continue;
      const n = R.cost ? R.n.toLowerCase() : name(R.out).toLowerCase(); return { id: 'can_' + id, ic: R.cost ? 'hammer' : 'craft', t: `You can make a ${n} now`, b: R.d, k: R.cost ? this.key('B', 'to build', 'Open the pack, then Build') : this.key('K', 'to craft', 'Open the pack, then Craft') };
    } return null;
  }

  // ---- what matters most, worst first: the page behind the H key, the morning word and the quiet questions all read from here ----
  todo(S = this.look()) {
    const g = this.g, b = g.body, u = g.ui, out = [], add = (id, s, ic, t, q, o) => out.push({ id, s, ic, t, q, ...o }), late = S.toDark > 0 && S.toDark < 4 ? 28 : S.dark ? 20 : 0, wp = b.waterPct, fp = b.foodPct;
    if (b.bleed > 0.04) add('bleed', 100, 'bleed', 'Stop the bleeding', null, this.wound()); if (b.stage > 0) add('warm', 96, 'cold', 'Get warm', null, this.warm()); else if (!g.hot && b.wet > 50) add('dry', 58, 'wet', 'Dry your clothes', 'How will you get dry before tonight?', { b: 'Wet clothes lose half their warmth. Stand close to a lit fire until they are dry.' }); if (b.heat > 0.35) add('cool', 94, 'heat', 'Cool down', null, { b: 'Sit in the shade or stand in the water, and drink.' });
    if (wp < 60) add('drink', 38 + (60 - wp) * 1.2, 'water', 'Drink', 'When did you last drink?', this.drink()); if (fp < 55) add('eat', 36 + (55 - fp) * 1.2, 'food', 'Eat', 'What will you eat next?', this.meal());
    if (!S.home) add('roof', 42 + late + (S.wx.length ? 8 : 0), 'tent', 'Get a roof over your head', 'Where will you sleep tonight?', this.roof()); else if (S.away > 140 && S.toDark < 1.8) add('back', 66, 'tent', 'Head back to your shelter', 'Can you be back before dark?', { b: `It is ${u.dist(S.away)} away.` });
    if (g.season) { const y = g.season.why(); if (y === 'last') { const P = g.plane.pad, st = g.plane.st; add('heli', 92, 'flag', st === 'wait' ? 'Climb aboard' : 'Go to the landing place', null, { b: st === 'wait' ? 'It is down, and it is waiting for you.' : `The helicopter comes at about ${u.clock(Math.round((g.plane.next % 24) * 2) / 2)}. The place is ${P ? u.dist(Math.hypot(P.x - g.player.p.x, P.z - g.player.p.z)) + ' away and ' : ''}marked on your map.`, k: this.key('M', 'for the map', 'Tap the map') }); } if (y === 'fire') add('ring', 46, 'fire', 'Put a campfire beside your shelter', 'What will keep you warm in there?', { b: 'A shelter with a fire within a few steps is a camp. From a camp you can plan whole days and let them go by.', k: this.key('B', 'to build', 'Open the pack, then Build') }); else if (!y && !S.dark) add('hand', 31, 'cal', g.season.left().length > 3 ? 'Plan the day' : 'Plan the rest of the day', 'Is there anything today that you have to do yourself?', { b: 'Pick a job for each part of it and let it go by in a few seconds. It stops when something needs you.', k: this.key('N', 'to plan', 'Tap the calendar') }); }
    if (S.home && !S.bed) { const R = BUILDS.find((o) => o.id === 'bough_bed'), m = this.short(R.cost); add('bed', 33 + late, 'rest', 'Make a bed off the ground', g.hot ? 'What will lie between you and the ants?' : 'What will lie between you and the cold ground?', { b: m.n ? `A ${R.n.toLowerCase()} still needs ${m.text}. ${m.where}` : `You have everything for a ${R.n.toLowerCase()}. Put it under your roof.`, k: this.key('B', 'to build', 'Open the pack, then Build') }); }
    if (S.wood < S.need) add('wood', 30 + late + 10 * (1 - S.wood / S.need), 'fire', 'Gather firewood', 'What will you burn tonight?', { b: `${S.wood < 0.2 ? 'You have none' : `You have enough for ${u.dur(S.wood)}`}, and a night like this wants about ${Math.round(S.need)} hours. ${where(g.chopper() ? 'firewood' : 'stick')}` });
    if (S.clean < 0.35 && wp >= 60) add('boil', 27 + late / 2, 'water', 'Boil some water to carry', 'Where will your next drink come from?', this.drink()); if (S.days < 1.2 && fp >= 55) add('food', 26 + (1.2 - S.days) * 8, 'food', 'Find more food', 'What will you eat tomorrow?', { b: (S.days < 0.2 ? 'You have almost nothing left. ' : 'You have enough for part of a day. ') + this.eats() });
    if (S.dark && b.rest < 60) add('sleep', 62 - b.rest * 0.4, 'rest', 'Get some sleep', 'Is it time to lie down?', { b: S.home ? 'Feed the fire first, then lie down under your roof.' : 'Feed the fire first. A poor night’s sleep is better than none.', k: this.key('T', 'to rest or sleep', 'Tap the moon button') });
    g.journal.active(3).forEach((o, i) => add('goal_' + o.id, 25 - i * 2, 'flag', o.t, null, { b: this.tch ? o.d.replace(/ Press \w+\.$/, '') : o.d })); return out.sort((x, y) => y.s - x.s);
  }
  morning() { // the first thing you think about when you open your eyes
    const g = this.g, u = g.ui; if (g.set.advice === 'off' || (g.season && g.day > 90) || g.hour > 18) return; const S = this.look(true), wt = g.world.weather, T0 = g.t - g.hour, q = {}; let hi = -99, w = null; for (let t = g.hour; t < 20; t += 0.5) { hi = Math.max(hi, wt.temp(T0 + t)); wt.sample(T0 + t, q); w ||= q.thunder > 0.35 ? ['Thunder', t] : q.snow > 0.2 ? ['Snow', t] : q.rain > 0.2 ? ['Rain', t] : null; }
    const top = this.todo(S).find((o) => o.q); this.show({ ic: 'sun', sec: 16, t: 'This morning', b: `Up to ${u.temp(hi)} today and down to ${u.temp(S.lo)} tonight. ${w ? (w[1] - g.hour < 0.6 ? `${w[0]} already.` : `${w[0]} from about ${u.clock(Math.round(w[1]))}.`) : 'No rain in sight.'}`, list: this.stock(S), ask: top?.q || 'What will you do with a day in hand?' });
  }

  // ---- when to speak ----
  show(c) { this.gap = c.hot > 1 ? 9 : 26; this.idle = 0; this.g.ui.advice({ hot: 0, ...c }); }
  update(dt) {
    const g = this.g, u = g.ui, mode = g.set.advice || 'full'; if (mode === 'off' || g.over || g.lapse || g.sleeping) return; this.t -= dt; this.gap -= dt; if (!g.working && !u.busy) this.idle += dt; if (this.t > 0) return; this.t = 1.3; if (g.working || u.busy || u.hud.toasts.length || g.playSec < 9) return;
    const th = g.animals.threat(), busy = ['bite', 'fight', 'land'].includes(g.fishing.s) || !!g.builds.ghost; let S = null; for (const r of RULES) {
      if ((r.soft && mode !== 'full') || (th && !r.now) || !this.due(r.id, r.every)) continue; S ||= this.look(); const c = r.if(this, g, S); if (!c) continue; const hot = c.hot ?? r.hot; if (hot < 2 && (this.gap > 0 || busy)) continue; this.seen[r.id] = g.t; if (c.id) this.seen[c.id] = g.t; return this.show({ ...c, hot });
    }
  }
}
export { cap };
