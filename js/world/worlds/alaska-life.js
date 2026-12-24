// Who and what lives on Grayling Lake: animals, fish, things to pick, places, weather and words.
import { POI, barrenMask, bogMask, meadowMask } from '../land.js';
import { lerp, smooth } from '../../util.js';
import season from './alaska-season.js';

const LAKE = { x0: -125, x1: 115, z0: -275, z1: 245 }; // a box round the water
const MOUTHS = [[4, -246, 62], [-48, -220, 44], [-36, 9, 26]]; // where the river, the creek and the brook run in, and how far out the fish feel it

export default {
  wild: ['grizzly', 'moose', 'caribou', 'wolf', 'fox', 'hare', 'ptarmigan', 'beaver', 'loon', 'mallard', 'goose', 'raven', 'eagle', 'sockeye', 'laketrout', 'grayling', 'burbot'],
  hot: false, lakeC: 7, birds: 0.35, spring: 'spring', falls: 'falls', springName: 'Cold spring',
  // ---- the same things under other names ----
  names: {
    berries: { n: 'Blueberries', d: 'Small bog blueberries, soft and sweet after a frost.' },
    cranberries: { n: 'Lingonberries', d: 'Dark red and sour, low in the moss. They stay good under the snow.' },
    hips: { n: 'Rose hips', d: 'Bright red and full of seeds. Best after a frost, and full of vitamin C.' },
    roots: { n: 'Sweetvetch roots', d: 'Long, pale roots out of the river gravel. Bears dig them too. Roast them in the coals.' },
    roots_c: { n: 'Roasted sweetvetch', d: 'Soft and a little sweet, like an old carrot.' },
    hen: { n: 'Hawk’s wing', d: 'A broad brown mushroom with dark scales, under old spruces. A safe one.' },
    boughs: { n: 'Spruce boughs', d: 'Stiff and thick. Roofing, bedding, and smoke by the armful.' },
    needles: { n: 'Spruce tips', d: 'Steep them for tea.' },
    leaves: { n: 'Dry leaves', d: 'Birch and aspen. Poor tinder, fine padding. Stuff a jacket with them.' },
    moss: { n: 'Sphagnum moss', d: 'Soaks up twenty times its weight, keeps wounds clean, and fills the gaps in a log wall.' },
    hatchet: { n: 'Hatchet', d: 'Fells small trees and splits wood.' },
    axe: { n: 'Felling axe', d: 'Heavy, but it bites deep.' },
    lure: { n: 'Spinner', d: 'Flashes on the retrieve. Lake trout will follow it a long way.' },
    fish: { n: 'Whole fish', d: 'Fresh out of the water. Clean it with a knife to get fillets.' },
    map: { n: 'Topo sheet', d: 'Grayling Lake and the valley round it. Press M.' },
  },
  tea: ['Spruce tip tea', '2 spruce tips'],
  verbs: { boughs: 'Cutting spruce boughs', needles: 'Picking spruce tips' },
  where: {
    stick: 'Dry sticks lie under the trees, and the dead spruces have limbs to break off.', boughs: 'Cut boughs from the white spruces.', cordage: 'Dig the thin roots of a spruce, or cut birch bark into strips.', bark_roll: 'Peel it from the white birches above the beach.',
    firewood: 'The dead spruces in the Burn are the driest. Anywhere else, fell a small tree and cut it up.', stone: 'Stones lie all along the shore.', moss: 'Moss grows in the muskeg and under the old spruces.', hook: 'Carve one from bone. Old caribou bones lie on Caribou Bench.',
  },
  eats: 'Look for berries on the open ground and under the spruces, or fish where a stream runs into the lake.',
  edge: 'The country goes on like this for a hundred miles. The lake is behind you.',
  // ---- what stands at the named places, for each way of playing, and how close you have to come to have found one ----
  places: { ninety: [] },
  radii: { start: 30, camp: 24, point: 20, riffle: 26, spring: 13, lookout: 14, falls: 30, delta: 46, cache: 18, burn: 38, bog: 42, bench: 46, den: 34, island: 16 },
  start: { x: -64, z: 153, yaw: -0.13 },
  menu: { x: -26, z: 61, yaw: -0.19, pitch: 0.02, t: 19 },
  map: {
    title: 'Grayling Lake', at: [15, -118], base: 2480, step: 20, wood: [0.06, 0.15],
    labels: { start: ['Gravel Landing', 'dot'], camp: ['Birch Bench', 'tent'], point: ['Long Spit', 'dot'], riffle: ['The Riffle', 'none'], spring: ['Cold Spring', 'spring', 1], lookout: ['Bald Spur', 'peak'], falls: ['Hanging Falls', 'falls'], delta: ['Braided Flats', 'none'], cache: ['Old cache', 'cabin', 1], burn: ['The Burn', 'none'], bog: ['Cottongrass Muskeg', 'none'], bench: ['Caribou Bench', 'none'], den: ['Bear Slope', 'none'], island: ['Spruce Island', 'none'] },
  },
  // ---- words ----
  intro: [
    'The helicopter sets you down on a gravel beach at the south end of Grayling Lake. Two minutes later you cannot hear it any more.',
    'It is the first of September. The birches are yellow, the tundra is red, and there is new snow on the mountains.',
    'The salmon come up the outlet within the week. The snow comes after them, and it stays.',
    'The helicopter will be back on the morning of the ninety-first day.',
  ],
  goals: [
    { id: 'camp', t: 'Find a place for camp', d: 'Birch Bench is level and out of the wind, a short walk up from the landing.', at: 'camp' },
    { id: 'fire', t: 'Get a fire going', d: 'Birch bark first, then three or four dry sticks, then a match.' },
    { id: 'water', t: 'Drink clean water', d: 'The spring at the foot of the west wall is safe as it is. Water from the lake has to be boiled.', at: 'spring' },
    { id: 'shelter', t: 'Put a roof over your bed', d: 'A tarp or a lean-to will do for September. A log shelter should stand before the snow stays.' },
    { id: 'fish', t: 'Fish the salmon run', d: 'Sockeye crowd the outlet for most of September. A bear fishes there too, morning and evening.', at: 'riffle' },
    { id: 'stock', t: 'Put food by for the winter', d: 'Fresh fish lasts a day. Dried, smoked or salted, it lasts for weeks.' },
    { id: 'burn', t: 'Cut firewood in the Burn', d: 'The dead spruces across the lake are dry right through. Stack more than you think you need.', at: 'burn' },
    { id: 'rock', t: 'Climb Bald Spur', d: 'From up there you see the whole valley, and what is moving in it.', at: 'lookout' },
  ],
  notes: {
    start: 'Down on the gravel at the south end, with everything I own in one pack. The lake runs north from here to a glacier and a mountain that has no name on my map.',
    camp: 'A level shelf above the beach, birch and white spruce, dry underfoot. The wind off the lake goes over the top of it. This will do.',
    point: 'A long spit of gravel with water on three sides. Nowhere to hide from the wind, but a fire here could be seen from one end of the lake to the other.',
    riffle: 'The lake runs out here, knee deep over stones the size of loaves. When the salmon come, they come through here. The bear tracks on the bank say I am not the only one waiting.',
    spring: 'Water comes out of the foot of the hill, so cold that it hurts the teeth. It needs no boiling. I think it will still be running when the lake is shut.',
    lookout: 'I can see the glacier, the whole of the lake, and the river going away south. No road, no roof, no smoke.',
    falls: 'The creek comes out of a high side valley and falls straight down the rock. You feel it on your face before you see it.',
    delta: 'Flat gravel from wall to wall, cut by channels that move every spring. The wind comes straight off the ice. Moose tracks, and long pale roots where a bear has been digging.',
    cache: 'Somebody trapped here once, and kept his food up on legs, out of reach. He knew what walks about at night.',
    burn: 'Fire went through here some years ago. The spruces are dead and gray and still standing, dry right through. This is the wood for November.',
    bog: 'Thin, crooked black spruce, moss over the ankles, and pools in between. Red berries on every hummock. Something heavy has been standing at the edge of the water.',
    bench: 'Above the last trees the ground levels out, dark red as far as the next ridge. Blueberries underfoot, old bones in the moss, and caribou trails worn a hand deep.',
    den: 'Fresh digging under the rocks, and tracks longer than my boot. I did not stay to look.',
    island: 'A hump of rock with a few spruces on it. A bar of gravel runs out to it from the east shore, and I waded across.',
  },
  // ---- things to pick up ----
  forage({ land, r, W, sc, rnd, near, by, add, dry, logs }) {
    const shore = () => [r.range(LAKE.x0, LAKE.x1), r.range(LAKE.z0, LAKE.z1)], flat = (x, z, s = 0.12) => Math.abs(x) < 434 && Math.abs(z) < 434 && land.slope(x, z) < s;
    sc(150, 12000, () => { const [x, z] = shore(), d = land.shoreDist(x, z); if (d < 0.2 || d > 3.6) return false; add('stone', 1, x, z, { s: r.range(0.85, 1.2), xp: 0 }); return true; }); for (const p of [POI.start, POI.camp, POI.point, POI.riffle, POI.cache]) sc(9, 200, () => { const [x, z] = near(p, 15); if (!dry(x, z) || land.shoreDist(x, z) < 0.4) return false; add('stone', 1, x, z, { xp: 0 }); return true; });
    for (const s of [land.streams[0], land.streams[2]]) for (const p of s?.path || []) if (p[0] > -250 && Math.abs(p[1]) < 430 && r() < 0.35) add('stone', 1, p[0] + r.range(-4, 4), p[1] + r.range(-4, 4), { xp: 0 });
    /* blueberries: the bench, the shoulder of the spur, and a few in the open woods by the lake */
    sc(76, 6000, () => { const [x, z] = near(POI.bench, 96); if (barrenMask(x, z) < 0.4 || !flat(x, z)) return false; add('berries', r.int(1, 3), x, z, { s: 1.5 }); return true; }); sc(22, 5000, () => { const [x, z] = near(POI.lookout, 74); if (barrenMask(x, z) < 0.3 || !flat(x, z, 0.2)) return false; add('berries', r.int(1, 3), x, z, { s: 1.5 }); return true; });
    sc(30, 9000, () => { const [x, z] = rnd(300); if (land.coverAt(x, z, 2) < 0.35 || land.canopy(x, z) > 0.5 || land.height(x, z) > 45 || !flat(x, z) || !dry(x, z)) return false; add('berries', 1, x, z, { s: 1.4 }); return true; });
    /* lingonberries: hummocks in the muskeg, and mossy ground under thin spruce */
    sc(56, 5000, () => { const [x, z] = near(POI.bog, 80); if (bogMask(x, z) < 0.35 || !dry(x, z)) return false; add('cranberries', r.int(1, 3), x, z, { s: 1.4 }); return true; }); sc(44, 14000, () => { const [x, z] = rnd(340), c = land.canopy(x, z); if (land.conifer(x, z) < 0.5 || c < 0.15 || c > 0.75 || land.height(x, z) > 60 || !flat(x, z) || !dry(x, z)) return false; add('cranberries', r.int(1, 2), x, z, { s: 1.4 }); return true; });
    /* rose hips along the shore and round the clearings */
    sc(30, 12000, () => { const [x, z] = shore(), d = land.shoreDist(x, z); if (d < 2.5 || d > 13 || land.canopy(x, z) > 0.4 || !dry(x, z)) return false; add('hips', r.int(1, 3), x, z, { s: 1.3 }); return true; }); for (const [p, n] of [[POI.camp, 5], [POI.cache, 4], [POI.burn, 8]]) sc(n, 400, () => { const [x, z] = near(p, 40); if (land.canopy(x, z) > 0.35 || !flat(x, z) || !dry(x, z) || Math.hypot(x - p.x, z - p.z) < 9) return false; add('hips', r.int(1, 3), x, z, { s: 1.3 }); return true; });
    /* sweetvetch in the river gravel, most of it at the far end */
    sc(46, 9000, () => { const [x, z] = near(POI.delta, 105); if (z > -262 || !dry(x, z) || !flat(x, z, 0.05) || land.surface(x, z) !== 'gravel') return false; add('roots', r.int(1, 2), x, z, { s: 1.2 }); return true; }); sc(12, 6000, () => { const [x, z] = shore(), d = land.shoreDist(x, z); if (d < 1.5 || d > 8 || land.slope(x, z) > 0.04 || !dry(x, z)) return false; add('roots', 1, x, z, { s: 1.2 }); return true; });
    sc(30, 3000, () => { const [x, z] = near(POI.bog, 85); if (bogMask(x, z) < 0.3 || !dry(x, z)) return false; add('moss', 2, x, z); return true; }); sc(40, 14000, () => { const [x, z] = rnd(380); if (land.conifer(x, z) < 0.6 || land.canopy(x, z) < 0.45 || land.surface(x, z) !== 'moss' || !flat(x, z, 0.2)) return false; add('moss', 1, x, z); return true; });
    sc(60, 14000, () => { const [x, z] = rnd(380); if (land.conifer(x, z) > 0.4 || land.canopy(x, z) < 0.4 || !flat(x, z, 0.2) || !dry(x, z)) return false; add('leaves', r.int(3, 5), x, z, { xp: 0 }); return true; });
    /* hawk's wing under the big spruces; bones where the caribou pass and where the bear feeds */
    by(land.trees.filter((t) => t.t < 3 && t.ht > 11.5 && t.y < 40 && Math.max(Math.abs(t.x), Math.abs(t.z)) < 380 && flat(t.x, t.z)), 'hen', 40, 0.7);
    for (const [p, R, n] of [[POI.bench, 80, 12], [POI.den, 30, 4], [POI.riffle, 24, 3]]) sc(n, 900, () => { const [x, z] = near(p, R); if (!flat(x, z) || !dry(x, z) || land.canopy(x, z) > 0.3) return false; add('bone', 1, x, z, { xp: 1 }); return true; });
  },
  // ---- who lives here ----
  fauna(g) {
    const B = POI.bench, D = POI.den, F = POI.riffle, S = POI.bog;
    const flats = (h) => (h > 5 && h < 10 ? { x: -58, z: -322, r: 22 } : h >= 10 && h < 16 ? { x: -96, z: -306, r: 14 } : h < 21 && h >= 16 ? { x: -44, z: -346, r: 24 } : { x: -92, z: -326, r: 16 });
    const pond = (h) => (h > 5 && h < 10.5 ? { x: S.x + 2, z: S.z + 26, r: 16 } : h >= 10.5 && h < 16.5 ? { x: S.x - 26, z: S.z - 34, r: 14 } : h < 21.5 && h >= 16.5 ? { x: S.x - 4, z: S.z + 2, r: 20 } : { x: S.x - 40, z: S.z - 14, r: 14 });
    const pass = (h) => { const k = smooth(5, 11, h) - smooth(14, 20.5, h); return { x: B.x + 24 + 6 * Math.sin(h), z: lerp(B.z - 88, B.z + 78, k), r: 20 }; }; // north to south over the bench, and back in the evening
    /* the bear: berries first, then the salmon from the fifth to the twenty-seventh day, morning and evening, then berries again, and in the end only the den */
    const bear = (h, day) => (day >= 5 && day <= 27 ? ((h > 5.5 && h < 11.5) || (h > 16 && h < 20.5) ? { x: F.x - 1, z: F.z + 3, r: 14 } : { x: F.x - 42, z: F.z + 84, r: 16 }) : day < 46 && h > 7 && h < 18.5 ? { x: B.x + 22, z: B.z - 62, r: 34 } : { x: D.x, z: D.z, r: day < 46 ? 26 : 16 });
    return {
      herds: [{ id: 'moose', C: 'Moose', of: ['moose'], at: flats }, { id: 'moosepond', C: 'Moose', of: ['moose'], at: pond }, { id: 'caribou', of: ['caribou', 'caribou', 'caribou', 'caribou', 'caribou'], at: pass }],
      small: [
        { C: 'Hare', sp: 'hare', n: 8, seed: 32, X: 240, Z: 330, shore: 14, cover: 0.25, apart: 55, ok: (x, z) => land(g).height(x, z) < 50 && land(g).slope(x, z) < 0.12 },
        { C: 'Grouse', sp: 'ptarmigan', n: 3, group: 5, seed: 312, X: 420, Z: 400, shore: 16, cover: 0, apart: 190, ok: (x, z) => land(g).slope(x, z) < 0.06 && land(g).depth(x, z) === 0 && (barrenMask(x, z) > 0.6 || meadowMask(x, z) > 0.5) },
      ],
      raiders: [{ id: 'fox0', sp: 'fox', at: { x: -72, z: 214 }, home: { x: -84, z: 168, r: 90 } }],
      bear: { sp: 'grizzly', at: bear(g.hour, g.day), home: bear }, pack: { den: { x: -104, z: 424 }, n: 3 }, beavers: { n: 2, at: g.places?.lodge || { x: -62, z: 104 } }, loons: { n: 2, at: { x: 8, z: 8 }, home: { x: 10, z: -10 } }, ducks: { sp: 'mallard', n: 4, home: { x: -36, z: -196 }, near: { x: 0, z: -14, r: 235 } },
      flyers: [...[0, 1, 2].map((k) => ({ id: 'raven' + k, sp: 'raven', k, at: { x: -30 + k * 30, z: 120 - k * 60 }, alt: 44 })), { id: 'eagle0', sp: 'eagle', at: { x: 10, z: 236 }, alt: 60 }], geese: { sp: 'goose', until: 26, dir: 0 },
      /* what swims past your boots: salmon at the outlet while they run, grayling where water runs in, the rest further out */
      school: (dp, x, z) => { const k = season.run(g.day), out = Math.hypot(x - F.x - 12, z - F.z + 22), mouth = MOUTHS.some(([a, b, R]) => Math.hypot(x - a, z - b) < R); if (out < 62) return k > 0.15 ? ['sockeye', 'sockeye', 'sockeye', 'grayling'] : ['grayling']; if (mouth) return dp > 2.2 ? ['grayling', 'laketrout'] : ['grayling']; return dp < 1.3 ? ['grayling'] : dp < 2.6 ? ['grayling', 'laketrout', 'burbot'] : ['laketrout', 'laketrout', 'burbot']; },
      shoal: { sockeye: 4, grayling: 2 }, streams: (p) => season.run(g.day) > 0.15 && Math.hypot(p.x - F.x - 16, p.z - F.z) < 60, crowd: (p) => (season.run(g.day) > 0.15 && Math.hypot(p.x - F.x - 12, p.z - F.z + 12) < 62 ? 16 : 7),
      leave: { loon: 36, mallard: (d, ice) => d > 40 || ice > 0.004, eagle: 46, grizzly: 58, beaver: (d, ice) => ice > 0.03 },
    };
  },
  // ---- fish: how likely each one is where the line went in ----
  odds({ d, x, z, sun, night, dawn, dusk, cold, L, G, near, day }) {
    const n = day + 1, run = season.run(n), out = near({ x: POI.riffle.x + 8, z: POI.riffle.z - 24 }, 84), mouth = Math.max(...MOUTHS.map(([a, b, R]) => near({ x: a, z: b }, R)), 0.7 * out), winter = smooth(44, 62, n), spawn = smooth(8, 18, n) * smooth(44, 32, n); /* lake trout come in over the gravel to spawn in the autumn, and go back down */
    return {
      grayling: 0.02 + (0.22 + 2.1 * mouth) * smooth(0.3, 0.8, d) * smooth(9, 4, d) * (0.35 + 0.5 * sun + 0.5 * dusk) * (1 - 0.75 * winter) * (G ? 1.4 : L ? 0.7 : 1),
      sockeye: run * (0.10 + 5.5 * out) * smooth(0.25, 0.55, d) * (0.7 + 0.5 * dawn + 0.5 * dusk) * (L ? 1.5 : 0.8),
      laketrout: lerp(smooth(2.4, 5.5, d), smooth(0.9, 2.6, d), spawn) * (0.45 + 0.6 * dawn + 0.5 * dusk + 0.3 * cold) * (L ? 1.9 : 0.8),
      burbot: smooth(1.4, 3.6, d) * (0.10 + 1.0 * night + 0.35 * dusk + 0.7 * winter) * (G ? 1.5 : L ? 0.3 : 1),
    };
  },
};
const land = (g) => g.world.land;
