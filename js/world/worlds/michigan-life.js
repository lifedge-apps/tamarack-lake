// Who and what lives on Tamarack Lake: animals, fish, things to pick, places, weather and words.
import { POI, barrenMask, bogMask, meadowMask } from '../land.js';
import { smooth } from '../../util.js';

export default {
  wild: ['deer_buck', 'deer_doe', 'bear', 'wolf', 'fox', 'hare', 'beaver', 'loon', 'mallard', 'goose', 'raven', 'eagle', 'perch', 'trout', 'walleye', 'pike', 'bass'],
  hot: false, lakeC: 8, spring: 'spring', falls: 'cascade', names: {},
  menu: { x: -4.5, z: -40, yaw: -0.78, pitch: -0.02, t: 32.15 },
  map: { title: 'Tamarack Lake', at: [-10, -62], base: 1500, labels: { start: ['Wreck Beach', 'dot'], camp: ['Birch Terrace', 'tent'], cabin: ['Cabin', 'cabin', 1], dam: ['Beaver dam', 'dam', 1], spring: ['Cold Spring', 'spring', 1], cascade: ['Step Falls', 'falls'], lookout: ['Survey Rock', 'peak'], point: ['Signal Point', 'dot'], island: ['Loon Island', 'none'], barrens: ['The Barrens', 'none'], meadow: ['Old Meadow', 'none'], bog: ['Tamarack Bog', 'none'], den: ['Wolf Ridge', 'none'] } },
  // ---- the ninety days here: no canoe, no cabin, and the beach has another name ----
  ninety: { hide: ['cabin'], names: { start: ['Landing Beach', 'Where the helicopter put me down, and where it will look for me.'], camp: ['Birch Terrace', 'Level ground above the beach, out of the wet. A good place for a shelter.'], point: ['Bare Point', 'Open on three sides. All the wind there is, and no mosquitoes.'], island: ['Loon Island', 'A hump of spruce in the middle of the lake.'] } },
  intro: [
    'The helicopter follows the shore of Tamarack Lake once, slowly, so that you can see all of it. Then it sets you down on the east beach.',
    'You have ten things that you chose, the clothes you stand in, and a radio with one button on it. Nine other people are being put down beside nine other lakes today.',
    'It is the twentieth of September. In ninety days there will be ice on this water and snow to your knees.',
    'If you are still here then, they come and get you. If you press the button, they come sooner.',
  ],
  first: 'The helicopter went back over the ridge and took the noise with it. Ninety days. I have what I carried off, and what I can find.',
  goals: [
    { id: 'terrace', t: 'Look for a place to camp', d: 'The map shows level ground just uphill from the beach, to the east.', at: 'camp' },
    { id: 'meadow', t: 'Find the deer', d: 'There is an old beaver meadow to the south. They come out at dusk and at dawn.', at: 'meadow' },
    { id: 'spring', t: 'Find the cold spring', d: 'It comes out of the hill in the north-east. Clean water without a fire.', at: 'spring' },
    { id: 'rock', t: 'Climb Survey Rock', d: 'The bald knob north-west of the lake. You could see the whole basin from there.', at: 'lookout' },
  ],
  // ---- what stands at the named places, for each way of playing, and how close you have to come to have found one ----
  places: { story: ['camp', 'cabin', 'lookout', 'island', 'dam'], ninety: ['dam'] },
  radii: { start: 30, barrens: 40, meadow: 34, bog: 40, island: 17, lookout: 15, den: 30 },
  // ---- things to pick up ----
  forage({ land, r, W, sc, rnd, near, by, add, dry, logs }) {
    sc(130, 9000, () => { const [x, z] = rnd(230), d = land.shoreDist(x, z); if (d < 0.2 || d > 3.6) return false; add('stone', 1, x, z, { s: r.range(0.85, 1.2), xp: 0 }); return true; }); for (const p of [POI.start, POI.camp, POI.point, POI.cabin, POI.dam]) sc(9, 200, () => { const [x, z] = near(p, 15); if (!dry(x, z) || land.shoreDist(x, z) < 0.4) return false; add('stone', 1, x, z, { xp: 0 }); return true; });
    for (const p of land.creekPath) if (p[2] > 0.3 && r() < 0.35) add('stone', 1, p[0] + r.range(-3, 3), p[1] + r.range(-3, 3), { xp: 0 });
    sc(64, 4000, () => { const [x, z] = near(POI.barrens, 74); if (barrenMask(x, z) < 0.35) return false; add('berries', r.int(1, 3), x, z, { s: 1.5 }); return true; }); sc(26, 5000, () => { const [x, z] = rnd(330); if (land.coverAt(x, z, 2) < 0.35 || barrenMask(x, z) > 0.2) return false; add('berries', 1, x, z, { s: 1.4 }); return true; });
    sc(52, 4000, () => { const [x, z] = near(POI.bog, 80); if (bogMask(x, z) < 0.35 || !dry(x, z)) return false; add('cranberries', r.int(1, 3), x, z, { s: 1.4 }); return true; }); sc(30, 3000, () => { const [x, z] = near(POI.bog, 85); if (bogMask(x, z) < 0.3 || !dry(x, z)) return false; add('moss', 2, x, z); return true; }); sc(34, 9000, () => { const [x, z] = rnd(420); if (land.conifer(x, z) < 0.7 || land.canopy(x, z) < 0.55 || land.surface(x, z) !== 'moss') return false; add('moss', 1, x, z); return true; });
    sc(20, 3000, () => { const [x, z] = near(POI.meadow, 62), m = meadowMask(x, z); if (m < 0.1 || m > 0.75 || !dry(x, z)) return false; add('hips', r.int(1, 3), x, z, { s: 1.3 }); return true; }); sc(24, 9000, () => { const [x, z] = rnd(260), d = land.shoreDist(x, z); if (d < 2 || d > 9 || land.canopy(x, z) > 0.4) return false; add('hips', r.int(1, 2), x, z, { s: 1.3 }); return true; });
    sc(46, 9000, () => { const [x, z] = rnd(420); if (land.conifer(x, z) > 0.35 || land.canopy(x, z) < 0.4 || !dry(x, z)) return false; add('nuts', r.int(1, 3), x, z, { s: 1.3 }); return true; }); sc(60, 9000, () => { const [x, z] = rnd(420); if (land.conifer(x, z) > 0.35 || land.canopy(x, z) < 0.5 || !dry(x, z)) return false; add('leaves', r.int(3, 5), x, z, { xp: 0 }); return true; });
    const hard = land.trees.filter((t) => (t.t === 8 || t.t === 9 || t.t === 10) && t.ht > 11 && Math.max(Math.abs(t.x), Math.abs(t.z)) < 430), snag = land.trees.filter((t) => t.t === 15 && Math.max(Math.abs(t.x), Math.abs(t.z)) < 430), bir = land.trees.filter((t) => (t.t === 11 || t.t === 12) && t.ht > 8 && Math.max(Math.abs(t.x), Math.abs(t.z)) < 430);
    by(hard, 'hen', 38, 0.12); by(snag, 'oyster', 26, 0.1, 2); by(bir, 'angel', 26, 0.9, 2); by(hard, 'angel', 10, 1.2, 1); for (let k = 0; k < 46; k++) { const l = r.pick(logs), s = r.sign(), c = Math.cos(l.yaw), sn = Math.sin(l.yaw), u = r.range(-1, 1) * l.s; add(k % 2 ? 'galerina' : 'oyster', r.int(1, 2), l.x + c * u + sn * 0.24 * l.s * s, l.z - sn * u + c * 0.24 * l.s * s); }
    sc(56, 9000, () => { const [x, z] = rnd(250), d = land.shoreDist(x, z); if (d < 0.05 || d > 1.7 || land.slope(x, z) > 0.03) return false; add('roots', r.int(1, 2), x, z, { s: 1.2 }); return true; });
  },
  // ---- who lives here ----
  fauna(g) {
    const M = POI.meadow, long = !!g.season, day = (h) => (h > 5.5 && h < 9.5 ? { x: M.x, z: M.z, r: 24 } : h < 16 && h >= 9.5 ? { x: 92, z: 222, r: 12 } : h < 20 ? { x: M.x - 8, z: M.z + 6, r: 26 } : { x: 158, z: 226, r: 14 });
    return {
      herds: [{ id: 'deer', of: ['deer_buck', 'deer_doe', 'deer_doe'], at: day }], small: [{ C: 'Hare', sp: 'hare', n: 9, seed: 77, X: 330, Z: 300, shore: 6, cover: 0.28, apart: 55 }], raiders: [{ id: 'fox0', sp: 'fox', at: { x: 60, z: 210 }, home: { x: 40, z: 150, r: 120 } }],
      bear: { sp: 'bear', at: { x: POI.barrens.x + 12, z: POI.barrens.z - 8 }, home: (h) => (h > 10 && h < 16 ? { x: POI.barrens.x, z: POI.barrens.z, r: 42 } : h >= 16 && h < 20 ? { x: 175, z: 60, r: 45 } : h > 5 && h < 10 ? { x: POI.cascade.x + 6, z: POI.cascade.z + 22, r: 26 } : { x: 262, z: 120, r: 24 }) },
      pack: { den: POI.den, n: 3 }, beavers: { n: 2, at: g.places.lodge || { x: POI.dam.x, z: POI.dam.z - 14 } }, loons: { n: 2, at: { x: 40, z: -20 }, home: { x: 20, z: -20 } }, ducks: { sp: 'mallard', n: 4, home: { x: POI.bog.x + 40, z: POI.bog.z - 20 } },
      flyers: [...[0, 1, 2].map((k) => ({ id: 'raven' + k, sp: 'raven', k, at: { x: 70 + k * 30, z: -40 - k * 30 }, alt: 40 })), { id: 'eagle0', sp: 'eagle', at: { x: -60, z: 40 }, alt: 60 }], geese: { sp: 'goose', until: long ? 48 : 7 },
      school: (dp) => (dp < 1.1 ? ['perch', 'perch', 'trout', 'bass'] : ['perch', 'bass', 'walleye', 'pike', 'trout']), leave: { loon: 44, mallard: (d, ice) => d > 52 || ice > 0.004, bear: 66, eagle: 70, beaver: (d, ice) => ice > 0.03 },
    };
  },
  // ---- fish: how likely each one is where the line went in ----
  odds({ d, sun, night, dawn, dusk, cold, w, L, G, near }) {
    const creek = Math.max(near(POI.dam, 46), near(POI.cascade, 40)), weed = near(POI.bog, 95) + near(POI.dam, 60) * 0.6;
    return { perch: 1.25 * smooth(0.5, 1.2, d) * smooth(9, 5, d) * (0.35 + sun * 0.65) * (G ? 1.5 : 0.8), trout: (0.3 + 2.0 * creek) * (0.4 + dawn + 0.7 * dusk + 0.4 * cold) * smooth(0.35, 0.8, d) * (L ? 1.4 : 1), bass: 0.8 * smooth(0.7, 1.6, d) * smooth(7, 3.5, d) * (0.5 + dusk + 0.4 * dawn) * (1 - 0.75 * cold), walleye: smooth(1.3, 2.6, d) * (0.12 + 1.5 * dusk + 1.0 * night + 0.6 * dawn + 0.5 * (w.cover || 0)), pike: 0.42 * smooth(0.6, 1.1, d) * smooth(6, 3, d) * (0.6 + weed) * (L ? 3 : 0.7) };
  },
};
