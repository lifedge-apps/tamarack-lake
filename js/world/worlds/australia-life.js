// Who and what lives at Redwall Gorge: animals, fish, things to pick, places, weather and words.
import { POI, barrenMask, meadowMask, rockMask } from '../land.js';
import { smooth } from '../../util.js';
import props, { MOUNDS, OVERHANG, dry } from './australia-props.js';

const inside = (t, m = 430) => Math.max(Math.abs(t.x), Math.abs(t.z)) < m;

export default {
  wild: ['wallaby', 'croc', 'dingo', 'goanna', 'maggoose', 'cockatoo', 'kookaburra', 'wedgetail', 'snake', 'barra', 'grunter', 'catfish'], also: ['wallaroo'],
  hot: true, lakeC: 28, birds: 0, spring: 'spring', falls: 'falls', springName: 'Fern Spring',
  names: {
    boughs: { n: 'Leafy boughs', d: 'Long gum leaves on thin branches. Roofing, bedding and shade, and smoke by the armful.' },
    bark_roll: { n: 'Paperbark', d: 'Soft sheets, many layers thick. Keeps the rain out and lights from a match.' },
    moss: { n: 'Soft inner bark', m: 'bark_roll', d: 'The thin clean layers from inside a sheet of paperbark. Soft as cloth, and right for a wound.' },
    cordage: { n: 'Pandanus cord', d: 'Split root and leaf, twisted together. Ties, lashes and sews.' },
    pitch: { n: 'Spinifex resin', d: 'Gray lumps from the foot of old spinifex. Soft when hot, hard when cold. Feeds a torch.' },
    fungus: { n: 'Bracket fungus', d: 'A cork-dry shelf off an old river gum. Takes a spark and holds it.' },
    leaves: { n: 'Dry gum leaves', d: 'Full of oil. They go up with a crackle.' },
    nuts: { n: 'Pandanus nuts', m: 'pandan', d: 'Small rich seeds inside hard wooden keys. Slow work with a stone, and worth it.' },
    berries: { n: 'Bush plums', m: 'plum', d: 'Small, green and sour. There are few now and many after the first storms.' },
    cranberries: { n: 'Green ants', m: 'ants', d: 'A nest of leaves sewn together with the ants still in it. Sharp, like lime.' },
    hips: { n: 'Boab fruit', m: 'boab', d: 'A furry pod full of dry white pith. Sour, filling, and it keeps.' },
    roots: { n: 'Long yam', m: 'yam', d: 'Grows deep and breaks easily. Roast it. Raw, it burns the tongue.' },
    roots_c: { n: 'Roasted yam', m: 'yam', d: 'Floury and a little sweet.' },
    grubs: { n: 'Wood grubs', d: 'White and fat, out of the roots of a wattle. Fish love them. You might get used to them.' },
    hide: { n: 'Wallaby skin', w: 0.3, d: 'Short, close fur. Scrape it and dry it in the shade.' },
    fish: { n: 'Whole fish', d: 'Fresh from the waterhole. Clean it with a knife to get fillets.' },
    rod: { n: 'Fishing pole', d: 'Wattle pole, hand line, carved bobber. Hold and release to cast.' },
    lure: { n: 'Spinner', d: 'Flashes on the retrieve. A barramundi cannot leave it alone.' },
    torch: { n: 'Resin torch', d: 'Burns bright for two hours. Animals keep their distance.' },
    axe: { n: 'Felling axe', d: 'Heavy, but it bites deep. The wood here is hard.' },
    hatchet: { n: 'Hatchet', d: 'Light, and enough for this country. Fells small trees and splits wood.' },
    map: { n: 'Topo sheet', d: 'Redwall Gorge, 1:50 000. Press M.' },
    sleepbag: { n: 'Sleeping bag', d: 'Far too warm for these nights. It makes a good mattress.' },
    blanket: { n: 'Wool blanket', d: 'Red and black wool. Something soft between you and the ground.' },
    headnet: { n: 'Mosquito net', d: 'Keeps the mosquitoes off at night and the flies off by day.' },
  },
  made: {
    cordage: { d: 'Cut paperbark into strips and twist them.' },
    rod: { d: 'A wattle pole, a hand line and a carved bobber.' },
    torch: { d: 'Resin-soaked bark on a green stick. Light it at a fire or with a match.' },
    bandage: { d: 'Soft inner bark, bound flat.' },
    arrow: { d: 'Straight shoots, bone points and twisted cord to bind them.' },
    leanto: { d: 'Poles and layered boughs. Shade by day, and it turns most of the rain.' },
    bough_bed: { d: 'A hand’s depth of leafy boughs, clear of the hard ground and the ants.' },
    snare: { n: 'Snare', d: 'A noose where a goanna has left its track. Set it, then leave it alone.' },
    rain_catcher: { d: 'Paperbark trough and basin. Rain is safe to drink, once there is any.' },
  },
  water: ['Waterhole', 'River water'],
  verbs: { boughs: 'Cutting boughs', bark_roll: 'Peeling paperbark', fungus: 'Prying off fungus', cordage: 'Splitting roots for fiber', stick: 'Breaking off sticks' },
  where: { stick: 'Dry sticks lie under the gums and along the sand river.', boughs: 'Cut boughs from any gum tree.', cordage: 'Dig at the foot of a pandanus or a boab, or cut paperbark into strips.', bark_roll: 'Peel it from the paperbarks near the water.', firewood: 'Fell a small tree with a hatchet and cut it up. Wattle is the easiest.', stone: 'Stones lie at Stone Bar, along the sand river and under the red wall.', moss: 'Soft inner bark lies at the foot of the big paperbarks.', hook: 'Carve one from bone when the hooks run out.' },
  eats: 'Look for pandanus nuts, yams and bush plums as you walk, or fish the waterhole.',
  edge: 'Nothing that way but red rock and dry grass. The water is behind you.',
  soak: (x, z, land) => land.spec.river(x, z) < -1 && land.waterLevel(x, z) < -900 && land.shoreDist(x, z) > 6, // may one dig for water here: the sand of the dry river, clear of the waterhole
  props, mounds: MOUNDS, // the rock roof over the Long Overhang and the termite mounds; mounds: x, z, size (1 = as tall as a man)
  overhang: { x: OVERHANG.x, y: OVERHANG.y, z: OVERHANG.z, yaw: OVERHANG.yaw, w: 9, d: 6.4, h: 2.3 }, dry, // the floor under the roof: its middle, which way it is open (as for a model that faces +Z), width, depth, clear height; dry(x, y, z): is this point out of the rain and the noon sun
  // ---- what stands at the named places, and how close you have to come to have found one ----
  places: { ninety: [] },
  radii: { start: 30, camp: 14, spring: 12, falls: 22, deep: 46, bar: 26, river: 18, gap: 18, overhang: 14, lookout: 11, domes: 42, lagoon: 36, boab: 34, burnt: 40, plain: 46 },
  start: { x: 60, z: 96, yaw: 0.48 },
  menu: { x: 38, z: 82, yaw: 0.35, pitch: 0.05, t: 7.2 },
  map: { title: 'Redwall Gorge', at: [-170, -170], base: 390, dry: 16, wood: [0.07, 0.16], labels: { start: ['Sand Landing', 'dot'], camp: ['Paperbark Bank', 'tent'], spring: ['Fern Spring', 'spring', 1], falls: ['Shade Falls', 'falls'], deep: ['Dark Water', 'none'], bar: ['Stone Bar', 'none'], river: ['Sand River', 'none'], gap: ['The Break', 'none'], overhang: ['Long Overhang', 'dot', 1], lookout: ['Red Rim', 'peak'], domes: ['The Stacks', 'none'], lagoon: ['Lily Lagoon', 'none'], boab: ['The Old Boab', 'dot', 1], burnt: ['Burnt Ground', 'none', 1], plain: ['Anthill Plain', 'none'] } },
  intro: [
    'The helicopter goes out over the red wall, and you can hear it for a long time after you stop seeing it.',
    'It is the first of October. No rain has fallen here since April, and the hottest weeks are still to come.',
    'There is water, there is shade, and there are fish. There is also a crocodile.',
    'They will come back in ninety days, after the storms.',
  ],
  goals: [
    { id: 'camp', t: 'Find a place for camp', d: 'High ground with shade, and at least forty {meters|yards} from the water. There is a good bank to the north-east.', at: 'camp' },
    { id: 'fire', t: 'Light a fire', d: 'Five stones, dry sticks and a sheet of paperbark. Clear the grass around it first.', at: 'camp' },
    { id: 'water', t: 'Find clean water', d: 'A spring comes out of the rock in the side gorge at the north end. The sand river has water under it too.', at: 'spring' },
    { id: 'shade', t: 'Build a bough shade', d: 'Four posts and a leafy roof. By noon you will want it.' },
    { id: 'fish', t: 'Catch a fish', d: 'Early and late are best. Stand back from the edge, and never clean a fish at the water.', at: 'start' },
    { id: 'rim', t: 'Climb to the rim', d: 'The easy way up through the wall starts at the Break, across the sand river.', at: 'gap' },
    { id: 'hut', t: 'Build a bark hut', d: 'Bent poles and sheets of paperbark. It should stand before the storms come in November.', at: 'camp' },
    { id: 'store', t: 'Put food by', d: 'Dry or smoke what you cannot eat today. Nothing keeps in this heat.' },
  ],
  notes: {
    start: 'Open sand at the south end of the waterhole. The helicopter came in here and will come in here again. No shade at all after nine in the morning.',
    camp: 'A bank of good hard ground under paperbarks, {four meters above the water and more than seventy from it|twelve feet above the water and more than seventy yards from it}. Dry sticks everywhere. This will do.',
    spring: 'Water comes out of a crack at the foot of the rock, cold and clean, and runs down through ferns to the pool. No need to boil it.',
    falls: 'A thin white fall into a round pool, with figs hanging over it. It must be ten degrees cooler in here.',
    deep: 'Black water right under the wall. There is a slide in the mud on the far side as wide as a door. I will fetch water somewhere else.',
    bar: 'The old river came in here. All stones now, round and warm, and big gums on both banks. Good for a fire ring.',
    river: 'A river with no water in it. Dig down an arm’s length and it seeps in clean. After the first big storm this will be the wrong place to stand.',
    gap: 'The wall is broken here and a ramp of rubble goes up through it. The only easy way to the top.',
    overhang: 'A long roof of rock with a dry floor. Out of the sun from noon, out of the rain altogether, and a long way from the water.',
    lookout: 'The edge. The whole waterhole lies below, green at the sides and black in the middle, with my landing at the south end.',
    domes: 'Round red hills in dark and light bands, packed together like loaves. The sand between them has tracks in it and none of them are mine.',
    lagoon: 'Warm and shallow, half covered with lilies. The geese get up all at once and come down again behind me.',
    boab: 'One fat gray tree by itself on the flat. There are pods under it.',
    burnt: 'Fire went through a few weeks ago. The ground is black, the shoots are bright green, and the wallabies come in the evening.',
    plain: 'Red ground, spinifex, and termite mounds as high as my head. No water and no shade. A place to cross early.',
  },
  // ---- things to pick up ----
  forage({ land, r, W, sc, rnd, near, by, add, dry }) {
    const river = land.spec.river, L = {}; for (const t of land.trees) if (inside(t)) (L[t.t] ||= []).push(t); const kind = (...k) => k.flatMap((n) => L[n] || []);
    /* stones: the bar, the river bed, the foot of the wall, and enough for a fire near the landing and the camp */
    sc(34, 2000, () => { const [x, z] = near(POI.bar, 24); if (!dry(x, z) || river(x, z) > 1) return false; add('stone', 1, x, z, { s: r.range(0.85, 1.25), xp: 0 }); return true; }); sc(46, 9000, () => { const [x, z] = rnd(430); if (!dry(x, z) || river(x, z) > 0) return false; add('stone', 1, x, z, { s: r.range(0.8, 1.2), xp: 0 }); return true; });
    sc(60, 12000, () => { const [x, z] = rnd(420); if (rockMask(x, z) > 0.3 || rockMask(x, z) < 0.01 || !dry(x, z) || land.slope(x, z) > 0.2) return false; add('stone', 1, x, z, { s: r.range(0.85, 1.25), xp: 0 }); return true; }); for (const p of [POI.start, POI.camp, POI.overhang, POI.gap]) sc(9, 300, () => { const [x, z] = near(p, 16); if (!dry(x, z) || Math.hypot(x - p.x, z - p.z) < 5) return false; add('stone', 1, x, z, { xp: 0 }); return true; });
    /* food */
    by(kind(11, 12), 'nuts', 52, 0.7, 3); sc(48, 12000, () => { const [x, z] = rnd(400), c = land.canopy(x, z); if (c < 0.12 || c > 0.6 || !dry(x, z) || rockMask(x, z) > 0.2 || river(x, z) < 2) return false; add('berries', r.int(1, 3), x, z, { s: 1.15 }); return true; });
    for (const t of kind(15).filter((q) => q.ht > 3.1)) if (r() < 0.09) { const a = r() * 6.283, R = t.cr * 0.42; add('cranberries', r.int(1, 2), t.x + Math.cos(a) * R, t.z + Math.sin(a) * R, { y: t.y + t.ht * 0.44, s: 1.1 }); } /* green ants nest in the leaves, at about head height */
    sc(30, 9000, () => { const [x, z] = rnd(420), q = river(x, z); if (q < 2 || q > 14 || !dry(x, z) || land.slope(x, z) > 0.12) return false; add('roots', r.int(1, 2), x, z, { s: 1.1 }); return true; }); sc(16, 3000, () => { const [x, z] = near(POI.spring, 46); if (!dry(x, z) || land.slope(x, z) > 0.12) return false; add('roots', r.int(1, 2), x, z, { s: 1.1 }); return true; }); sc(14, 3000, () => { const [x, z] = near(POI.lagoon, 90), d = land.shoreDist(x, z); if (d < 6 || d > 24 || !dry(x, z)) return false; add('roots', 1, x, z, { s: 1.1 }); return true; });
    const old = kind(13).sort((a, b) => b.ht - a.ht).slice(0, 1); by(old, 'hips', 9, 1.2, 2); by(kind(13, 14), 'hips', 34, 0.7, 2); sc(44, 12000, () => { const x = r.range(-30, 70), z = r.range(-135, 122), d = land.shoreDist(x, z); if (d < -0.7 || d > 0.5 || land.slope(x, z) > 0.05) return false; add('mussel', r.int(1, 3), x, z, { s: 1.1 }); return true; });
    by(kind(0, 3, 9).filter((t) => t.ht > 14.5), 'honey', 9, 0.12); by(kind(15, 17), 'grubs', 46, 0.14, 3);
    /* things to work with */
    by(kind(6, 7, 8), 'moss', 34, 0.3, 2); by(kind(6, 7, 8), 'bark_roll', 26, 0.5, 2); sc(26, 5000, () => { const [x, z] = near(POI.plain, 130); if (barrenMask(x, z) < 0.5 || land.coverAt(x, z, 2) < 0.3) return false; add('pitch', r.int(1, 2), x, z, { s: 1.1 }); return true; }); sc(52, 9000, () => { const [x, z] = rnd(420); if (land.canopy(x, z) < 0.34 || !dry(x, z) || river(x, z) < 1) return false; add('leaves', r.int(3, 5), x, z, { xp: 0 }); return true; });
    for (const p of [POI.burnt, POI.plain, POI.domes, POI.bar]) sc(3, 300, () => { const [x, z] = near(p, 34); if (!dry(x, z) || land.slope(x, z) > 0.15) return false; add('bone', r.int(1, 2), x, z, { s: 1.2 }); return true; }); /* old bones, bleached */
  },
  // ---- who lives here ----
  fauna() {
    const B = POI.burnt, feed = { x: B.x + 4, z: B.z + 2, r: 24 }, shade = { x: 232, z: 34, r: 15 }, wild = (x, z) => Math.hypot(x - POI.camp.x, z - POI.camp.z) > 48 && Math.hypot(x - POI.start.x, z - POI.start.z) > 45;
    return {
      herds: [{ id: 'wallaby', of: ['wallaby', 'wallaby', 'wallaby', 'wallaby'], at: (h) => (h > 9 && h < 16 ? shade : h >= 5 && h < 21 ? feed : { x: 168, z: 96, r: 26 }) }, { id: 'wallaroo', of: ['wallaroo', 'wallaroo'], at: (h) => (h > 8.5 && h < 17 ? { x: 282, z: -66, r: 13 } : { x: 238, z: -128, r: 30 }) }],
      small: [{ C: 'Snake', sp: 'snake', n: 3, seed: 21, X: 240, Z: 230, shore: 9, apart: 110, r: 26, ok: (x, z) => x > 20 && rockMask(x, z) < 0.2 && wild(x, z) }],
      raiders: [{ id: 'dingo0', sp: 'dingo', at: { x: 210, z: -70 }, home: { x: 130, z: -40, r: 150 } }, { id: 'dingo1', sp: 'dingo', at: { x: 250, z: 210 }, home: { x: 190, z: 180, r: 130 } }, { id: 'goanna0', sp: 'goanna', at: { x: 130, z: 60 }, home: { x: 118, z: 56, r: 60 } }, { id: 'goanna1', sp: 'goanna', at: { x: 40, z: -165 }, home: { x: 30, z: -160, r: 60 } }, { id: 'goanna2', sp: 'goanna', at: { x: 80, z: 190 }, home: { x: 76, z: 180, r: 60 } }],
      croc: { at: { x: -14, z: -34 } }, ducks: { sp: 'maggoose', n: 5, home: { x: 207, z: 158 }, near: { x: 207, z: 158, r: 36 } },
      flyers: [...[0, 1, 2, 3, 4, 5].map((k) => ({ id: 'cockatoo' + k, sp: 'cockatoo', k, at: { x: 64 + k * 4, z: -60 - k * 5 }, alt: 44, flock: 'white' })), { id: 'kooka0', sp: 'kookaburra', at: { x: 90, z: 60 }, alt: 9 }, { id: 'kooka1', sp: 'kookaburra', k: 1, at: { x: 34, z: -150 }, alt: 9 }, { id: 'eagle0', sp: 'wedgetail', at: { x: 40, z: 20 }, alt: 90 }],
      geese: { sp: 'maggoose', until: 91, dir: 0.7 }, over: 1, /* over: birds should keep above the plateau, see the note on Flyer.leave */
      school: (dp) => (dp < 1.2 ? ['grunter', 'grunter', 'barra'] : ['barra', 'grunter', 'grunter', 'catfish']),
    };
  },
  // ---- fish: how likely each one is where the line went in ----
  odds({ d, sun, night, dawn, dusk, w, L, G, near }) {
    const wall = near(POI.deep, 80), bar = near({ x: 34, z: -120 }, 46);
    return { barra: smooth(0.7, 1.9, d) * (0.24 + 1.25 * dusk + 1.05 * dawn + 0.5 * night + 0.35 * (w.cover || 0)) * (1 + 0.5 * wall + 0.4 * bar) * (L ? 2 : 0.8), grunter: 1.15 * smooth(0.35, 0.9, d) * smooth(8.5, 4.5, d) * (0.4 + 0.6 * sun) * (G ? 1.5 : 0.85) * (L ? 0.7 : 1), catfish: smooth(0.9, 2.4, d) * (0.32 + 0.95 * night + 0.4 * dusk) * (G ? 1.3 : 1) * (L ? 0.3 : 1) };
  },
};
