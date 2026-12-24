// What there is to eat and drink right now, and the next sensible thing to do about it. Two keys and two buttons on the screen hang on this.
import { ITEMS, FISH, name } from './items.js';
import { POI } from '../world/land.js';
import { W as Here } from '../world/worlds/index.js';

const SKIP = new Set(['grubs', 'haunch']), GONE = 0.2; // below this freshness it is no longer food
const boxes = (g) => [g.inv, g.inv.link].filter(Boolean); // the pack, and at camp the store as well
const nearFire = (g) => g.fires.nearest(g.player.p, 2.9, true);
export const safe = (id) => { const F = ITEMS[id]?.food; return !!F?.kcal && !F.cook && !F.poison && !SKIP.has(id); }; // fit to eat as it is

export function foods(g) { // everything that could go in your mouth: ready to eat, or raw
  const ready = [], raw = []; for (const I of boxes(g)) for (const q of I.s) { const F = ITEMS[q.id].food; if (!F || F.poison || SKIP.has(q.id)) continue; const f = I.fresh(q); if (f < GONE) continue; const o = { q, id: q.id, n: q.n, left: F.spoil ? f * F.spoil : 1e5, kcal: F.kcal || 0 }; if (q.id === 'fish') raw.push({ ...o, kcal: 215 * Math.max(1, FISH[q.sp]?.fil || 1) }); else if (F.cook) { if (!ITEMS[F.cook].food.poison) raw.push({ ...o, kcal: ITEMS[F.cook].food.kcal }); } else if (F.kcal) ready.push(o); } return { ready, raw };
}
export function nextMeal(g) { // → { k: 'eat' | 'hot' | 'cook' | 'clean' | 'raw' | 'none', id, n, … }
  const { ready, raw } = foods(g), room = 2650 - g.body.food, f = nearFire(g);
  if (f) for (let i = 0; i < f.K.slots; i++) { const s = f.slots[i]; if (s && f.slotState(s).s === 'done' && !ITEMS[ITEMS[s.id].food.cook].food.poison) return { k: 'hot', id: ITEMS[s.id].food.cook, f, i, n: 1, t: 'Eat' }; }
  if (ready.length) { const kF = g.body.d.food; ready.sort((a, b) => (a.left < 15 || b.left < 15 ? a.left - b.left : Math.abs(room - a.kcal * kF) - Math.abs(room - b.kcal * kF) || a.left - b.left)); const m = ready[0]; return { k: 'eat', id: m.id, q: m.q, n: ready.filter((r) => r.id === m.id).reduce((s, r) => s + r.n, 0), t: 'Eat' }; }
  raw.sort((a, b) => a.left - b.left); const r = raw.find((o) => o.id !== 'fish'), w = raw.find((o) => o.id === 'fish'); if (r && f && f.slots.slice(0, f.K.slots).includes(null)) return { k: 'cook', id: r.id, q: r.q, f, n: r.n, t: 'Cook' };
  if (w && !r) return { k: 'clean', id: 'fish', sp: w.q.sp, q: w.q, n: raw.filter((o) => o.id === 'fish').length, t: 'Clean' }; if (r) return { k: 'raw', id: r.id, q: r.q, n: r.n, t: 'Cook it' }; return { k: 'none', id: null, n: 0, t: 'Eat' };
}
export function waterBy(g) { // open water you can reach by bending down, and whether it is clean
  const p = g.player.p, L = g.world.land, f = g.player.fwd; if (g.player.inCanoe) return { clean: false }; for (const r of [0, 0.7, 1.4, 2.1]) for (const a of r ? [0, 0.6, -0.6, 1.4, -1.4, 3.1] : [0]) { const y = Math.atan2(f.x, f.z) + a, x = p.x + Math.sin(y) * r, z = p.z + Math.cos(y) * r, wl = L.waterLevel(x, z); if (wl < -900 || L.height(x, z) > wl - 0.03 || Math.abs(wl - p.y) > 1.3) continue; if (g.world.col.ice > 0.012 && Math.abs(wl) < 0.3) return null; const Q = POI[Here.life.spring]; return { clean: !!Q && Math.hypot(x - Q.x, z - Q.z) < 9 }; } return null;
}
export function nextDrink(g) { // → { k: 'drink' | 'boil' | 'risk' | 'fill' | 'lap' | 'empty' | 'none', … }
  const V = ['bottle', 'pot', 'tin'].map((id) => g.inv.find(id)).filter(Boolean), wet = V.filter((q) => q.water > 0.03), good = wet.find((q) => q.clean), by = waterBy(g), f = nearFire(g); if (f?.pot && f.pot.t >= f.pot.T && !good) return { k: 'pot', id: f.pot.id, f, left: 1, t: f.pot.kind === 'tea' && f.pot.cups > 0 ? 'Tea' : 'Take' };
  if (good) return { k: 'drink', id: good.id, q: good, left: good.water / ITEMS[good.id].water, t: 'Drink' }; const v = V.find((q) => !(q.water > 0.03)) || null; if (by?.clean) return v ? { k: 'fill', id: v.id, q: v, clean: true, left: 0, t: 'Fill' } : { k: 'lap', id: null, clean: true, left: 1, t: 'Drink' };
  if (wet.length) return f && !f.pot && f.kind !== 'signal' ? { k: 'boil', id: wet[0].id, q: wet[0], f, left: wet[0].water / ITEMS[wet[0].id].water, t: 'Boil' } : { k: 'risk', id: wet[0].id, q: wet[0], left: wet[0].water / ITEMS[wet[0].id].water, t: 'Boil it' };
  if (by) return v ? { k: 'fill', id: v.id, q: v, clean: false, left: 0, t: 'Fill' } : { k: 'lap', id: null, clean: false, left: 1, t: 'Drink' }; return v ? { k: 'empty', id: v.id, q: v, left: 0, t: 'Empty' } : { k: 'none', id: null, left: 0, t: 'Drink' };
}
export const mealText = (m) => (m.sp ? FISH[m.sp].n : m.id ? name(m.id) : '');
