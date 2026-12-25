// Field notes: what to do next, what has been found, what the weather is up to.
import { ITEMS } from './items.js';
import { POI } from '../world/land.js';
import { Guide } from './guide.js';

const KEEP = ['fish_dried', 'jerky', 'nuts', 'beans', 'granola', 'cranberries', 'hips'];
export const OBJECTIVES = [
  { id: 'pack', t: 'Get your gear off the beach', d: 'The pack and paddle washed up near the canoe.', at: 'start', on: { pickup: (g, e) => e.id === 'pack' } },
  { id: 'camp', t: 'Follow the trail to Birch Terrace', d: 'Level ground just uphill to the east. The outfitter keeps a campsite there.', at: 'camp', on: { discover: (g, e) => e.k === 'camp' } },
  { id: 'fire', t: 'Get a fire going', d: 'Tinder first, then three or four dry sticks, then a match. Birch bark lights even when damp.', on: { lit: () => true } },
  { id: 'dry', t: 'Dry your clothes', d: 'Wet wool loses half its warmth. Stand close to the fire until it is dry.', on: { tick: (g) => g.body.wet < 12 && g.stats.lit > 0 } },
  { id: 'water', t: 'Boil water and drink', d: 'Fill the bottle at the lake and set it in the coals. The spring in the northeast needs no boiling.', on: { drank: (g, e) => e.clean } },
  { id: 'shelter', t: 'Raise a shelter, or find one', d: 'A lean-to takes 12 sticks, 14 fir boughs and 2 root cordage. Press B.', on: { built: (g, e) => e.id === 'leanto' || e.id === 'tarp_shelter', discover: (g, e) => e.k === 'cabin' } },
  { id: 'night', t: 'Sleep through a night', d: 'Bed down out of the wind with a well-fed fire in front of you.', on: { slept: (g, e) => e.hours >= 4 } },
  { id: 'fish', t: 'Catch a fish', d: 'A pole takes 2 sticks, 1 cordage and a hook. Look for grubs under rotten logs. Dawn and dusk are best.', on: { fish: () => true } },
  { id: 'cook', t: 'Cook a meal', d: 'Raw fish and meat will make you sick more often than not.', on: { cooked: () => true } },
  { id: 'cabin', t: 'Find the trapper’s cabin', d: 'The outfitter mentioned one on the west shore, under the red pines.', at: 'cabin', on: { discover: (g, e) => e.k === 'cabin' } },
  { id: 'rock', t: 'Climb Survey Rock', d: 'The bald knob northwest of the lake. You could see the whole basin from there.', at: 'lookout', on: { discover: (g, e) => e.k === 'lookout' } },
  { id: 'canoe', t: 'Make the canoe float', d: '2 birch bark, 3 spruce pitch and 1 cordage will close the gash.', at: 'start', on: { patched: () => true } },
  { id: 'island', t: 'Cross to Loon Island', d: 'An easy paddle on a calm morning. The water is too cold to swim it safely.', at: 'island', on: { discover: (g, e) => e.k === 'island' } },
  { id: 'stock', t: 'Put food by for the cold', d: 'Eight portions that keep: dried fish, jerky, nuts, rose hips. Snow is likely by the seventh day.', day: 3, on: { tick: (g) => KEEP.reduce((n, k) => n + g.inv.count(k), 0) >= 8 && g.day >= 3 } },
  { id: 'signal', t: 'Build a signal fire', d: 'Open ground by the water. 6 firewood, 8 sticks and 10 green boughs. Do not light it early.', at: 'point', day: 5, on: { built: (g, e) => e.id === 'signal_fire' } },
  { id: 'home', t: 'Meet the plane', d: 'Morning of the eighth day, some time after 8:30. Smoke or open shore will bring it to you.', day: 7, on: { finish: () => true } },
];
export const DAYS = [
  '', 'The squall came out of the northwest with no warning at all. The canoe is holed, most of the outfit is on the bottom, and I am soaked to the skin. The float plane is due on the morning of the eighth day. Seven days. Fire first.',
  'Fog on the lake at first light, thick enough that I heard the loons before I saw the water. The breeze is backing to the southeast. That usually means something.',
  'Low cloud and a wet wind. The gulls have gone inland. If the shelter leaks I will find out tonight.',
  'It thundered until past two. Everything drips. Good day to dry wood and dig worms, and the fish should be feeding.',
  'Hard frost. Every needle is furred white and the sky has no lid on it. It will be colder again tonight, and clear enough for the lights.',
  'The wind got up before dawn and has not let go. Whitecaps down the whole length of the lake. No day for a canoe.',
  'Snow. It came in the night without a sound. Whatever I have cut and dried and stacked is what I have.',
  'Clear, still and bitterly cold. The plane should be along after half past eight. Water, smoke, open shore. Be seen.',
  'Another day. He will try again in the morning.',
];
export const NOTES = {
  plan: { t: 'Trip plan', b: 'Tamarack Lake, seven nights. Drop-off and pick-up by float plane.\n\nCampsite at Birch Terrace, above the east landing. Firewood stacked there by the outfitter, and a hatchet in the stump.\n\nPick-up is the morning of the eighth day, after 8:30, weather allowing. If you are not at the landing, make smoke. The pilot will look for you, but he will not wait past early afternoon.' },
  cabin: { t: 'Left on the cabin table', b: 'To whoever finds this place dry and warm: use the stove, leave kindling, latch the door.\n\nMarten have been into the shelves, so hang your food. The old sow bear works the barrens on the far side for blueberries. She is no trouble until she smells fish.\n\nWolves come down off the ridge in the northwest after dark. A torch will turn them. Running will not.\n\nBrook trout lie under the falls. Use a grub.' },
  lookout: { t: 'Survey party, 1953', b: 'Elevation taken from the brass on the rock. The basin drains south over the beaver dam.\n\nThe set only reaches the coast from up here, and only with a fresh pair of cells in it. Below the trees it hears nothing.\n\nCold spring at the head of the northeast creek runs clean all year.' },
};
// the ninety days: the same first steps everywhere, then what the place itself has to offer
const ROOFS = ['leanto', 'tarp_shelter', 'logshelter', 'bark_hut'];
const OWN = { shade: { built: (g, e) => e.id === 'shade' } }, SAME = ['fire', 'fish', 'hut', 'house', 'store']; // goals a country sets that are not simply a place to find
const season = (g) => { const hot = g.hot, L = g.life, own = (L.goals || []).filter((o) => !SAME.includes(o.id) && (OWN[o.id] || o.at)).map((o) => ({ ...o, id: 'w_' + o.id, on: OWN[o.id] || { discover: (g, e) => e.k === o.at } })); return [
  ...own.filter((o) => o.at === 'camp'),
  { id: 'fire', t: 'Get a fire going', d: hot ? 'Dry grass, a few sticks, then a spark. You need it for clean water, for cooking and for the evenings.' : 'Tinder first, then three or four dry sticks, then a match or a spark. Birch bark lights even when damp.', on: { lit: () => true } },
  { id: 'water', t: 'Drink clean water', d: hot ? 'Boil what comes out of the river, or find a spring. Do not stand at the edge for long.' : 'Fill something at the lake, set it in the coals and let it boil.', on: { drank: (g, e) => e.clean } },
  { id: 'roof', t: 'Put a roof over your head', d: 'A tarp is up in a quarter of an hour. A lean-to takes sticks, boughs and cord. Press B.', on: { built: (g, e) => ROOFS.includes(e.id) } },
  { id: 'camp', t: 'Put a campfire beside it', d: 'A shelter with a fire makes a camp. From a camp you can plan whole days and let them go by.', on: { tick: (g) => !!g.season.camp().fire } },
  { id: 'plan', t: 'Plan a whole day', d: 'Open the Plan page. Choose what to do with each part of the day, then let it pass. Press N.', on: { passed: () => true } },
  { id: 'meal', t: 'Catch your first meal', d: 'Fish at dawn and dusk. Set a snare in thick cover. Or go after something bigger.', on: { fish: () => true, snared: () => true, kill: () => true } },
  { id: 'night', t: 'Set something that works while you sleep', d: 'A gill net, a fish trap or a line of snares feeds you all night long.', on: { built: (g, e) => ['gillnet', 'fishtrap', 'snare'].includes(e.id) } },
  { id: 'house', t: hot ? 'Build a bark hut before the storms' : 'Build a log shelter before the deep cold', d: hot ? 'Bent poles and sheets of paperbark. It keeps the rain out and the heat off.' : 'Days of work, and worth every one. Start early and give it a shift whenever you can.', on: { built: (g, e) => e.id === (g.hot ? 'bark_hut' : 'logshelter') } },
  { id: 'safe', t: 'Lock the food away', d: 'A storage box stops small thieves. A raised cache stops everything on four legs.', on: { built: (g, e) => e.id === 'stash' || e.id === 'cache' } },
  { id: 'store', t: 'Put ten days of food in store', d: 'Dry it or smoke it and it keeps. Fresh meat and fish do not.', on: { tick: (g) => g.day > 3 && g.season.outlook().foodDays >= 10 } },
  ...own.filter((o) => o.at !== 'camp'),
  { id: 'half', t: 'Make it halfway', d: 'Day 45. Most people have gone home by then.', day: 25, on: { tick: (g) => g.day >= 45 } },
  { id: 'last', t: 'Meet the helicopter', d: 'On the morning after day 90 it comes back to where it left you. Be there.', at: 'start', day: 84, on: { finish: () => true } },
]; };

export class Journal {
  constructor(game, saved) { this.g = game; this.goals = game.season ? season(game) : OBJECTIVES; this.papers = game.season ? game.life.papers || {} : NOTES; this.done = saved?.done || {}; this.notes = saved?.notes || []; this.log = saved?.log || [game.season ? { d: 1, h: 10, t: game.life.first || 'The helicopter went back over the ridge and took the noise with it. Ninety days. I have what I carried off, and what I can find.' } : { d: 1, h: 13.5, t: DAYS[1] }]; this.last = saved?.last || 1; this.t = 0; this.guide = new Guide(game, saved?.guide, !!saved && !saved.guide); }
  save() { return { done: this.done, notes: this.notes, log: this.log, last: this.last, guide: this.guide.save() }; }
  active(n = 3) { if (this.g.season && this.g.day > 90) return this.goals.filter((o) => o.id === 'last' && !this.done.last); return this.goals.filter((o) => !this.done[o.id] && (!o.day || this.g.day >= o.day)).slice(0, n); }
  at(o) { return (o.id === 'last' && this.g.plane?.pad) || POI[o.at]; } // where a goal is to be found
  quiet(l) { for (const id of l) if (id && !this.done[id]) this.done[id] = this.g.t; }
  addNote(k) { if (!this.notes.includes(k)) this.notes.push(k); }
  write(text, day) { if (text) this.log.push({ d: day || this.g.day, h: day ? 21.5 : this.g.hour, t: text }); if (this.log.length > (this.g.season ? 130 : 60)) this.log.splice(1, 1); }
  turn() { this.last = Math.max(this.last, this.g.day); } // a day that was handed over has already been written up
  on(ev, e = {}) { if (ev !== 'tick') this.guide.on(ev, e); for (const o of this.goals) if (!this.done[o.id] && o.on[ev]?.(this.g, e)) { this.done[o.id] = this.g.t; this.g.objective(o); } }
  update(dt) { this.guide.update(dt); this.t -= dt; if (this.t > 0) return; this.t = 1; this.on('tick'); const g = this.g; if (g.day > this.last && g.hour > 6.2) { this.last = g.day; if (!g.season) this.write(DAYS[Math.min(g.day, DAYS.length - 1)]); else { const cl = g.season.cl; this.write(`${cl.date(g.day).s}. ${cl.words(g.day)}.`); } g.newDay(); } }
  progress() { return { done: Object.keys(this.done).length, all: this.goals.length }; }
}
