// Ninety days on Grayling Lake: 1 September to 29 November. Two rich weeks of salmon, then the winter arrives and does not leave.
import { lerp, smooth } from '../../util.js';

const run = (d) => smooth(5, 9, d) * smooth(29, 22, d); // the sockeye
export default {
  id: 'alaska', hot: false, size: 1.3, bear: 'grizzly', den: 58, wolves: true, bitter: -23, run,
  climate: { doy: 244, lat: 62.5, noon: 13.3, normals: [[1, 15, 5], [15, 12, 2], [30, 6, -3], [45, -1, -9], [60, -6, -15], [75, -10, -20], [90, -13, -23]], wet: [[1, 0.38], [45, 0.36], [90, 0.28]], storm: [[1, 0.12], [45, 0.25], [90, 0.2]], vary: 3.2, lakeT: 9, tau: 14, aurora: 0.4, shed: [[1, 0.05], [10, 0.25], [24, 0.85], [34, 0.98]] },
  fish: (d, q) => { const k = run(d), i = q.ice > 0.1; return { rate: (i ? 0.46 : lerp(0.8, 0.58, smooth(25, 45, d))) + 0.62 * k, sp: { sockeye: 1.1 * k, laketrout: 0.36, grayling: i ? 0.05 : 0.4 * smooth(50, 35, d) + 0.05, burbot: i ? 0.42 : 0.14 } }; },
  game: (d, q) => ({ small: [{ sp: 'ptarmigan', rate: 0.36, meat: 1 }, { sp: 'hare', rate: 0.13, meat: 2, hide: 1 }], big: [{ sp: 'moose', rate: 0.006 * (d > 17 && d < 42 ? 2 : 1) }, { sp: 'caribou', rate: 0.009 * (d > 18 && d < 55 ? 1.6 : 0.7) }] }),
  forage: (d, q) => { const s = smooth(10, 2, q.snow); return [{ id: 'berries', n: 4.6 * smooth(36, 18, d) * s }, { id: 'cranberries', n: 3.4 * smooth(16, 3, q.snow) }, { id: 'hips', n: 1.7 * smooth(26, 8, q.snow) }, { id: 'roots', n: 0.7 * (q.lo < -9 ? 0.05 : 1) * s }, { id: 'hen', n: 0.3 * smooth(30, 15, d) * s }, { id: 'grubs', n: 0.5 * s, mat: 1 }, { id: 'cordage', n: 0.4 + 1.3 * s, mat: 1 }, { id: 'bark_roll', n: 1.1, mat: 1 }, { id: 'fungus', n: 0.3, mat: 1 }]; },
  growth: (d) => lerp(1, 0.25, smooth(12, 45, d)),
  net: (d, q) => (1.2 + 1.2 * run(d)) * smooth(0.03, 0.01, q.ice), trap: (d, q) => 0.6 * smooth(0.03, 0.01, q.ice), snare: { sp: 'hare', rate: 0.07, meat: 2, hide: 1 },
  thief: (e) => (e.r() < 0.5 ? 'Wolverine tracks, as wide as your hand. It took what it liked and spoiled some of the rest.' : 'A fox, and by the tracks not alone.'), netTear: 'A seal? No. A bear, wading for the easy ones.',
  visitors: [['Swans', 'Tundra swans, thirty or more, going over so low that you hear the air in their wings.'], ['A ptarmigan', 'It walks through the middle of camp, half white already, as though you were a kind of rock.'], ['The mountains come out', 'The cloud lifts for the first time in days and they are simply there, enormous and pink. You say something out loud. You do not remember what.'], ['A gray jay', 'It has worked out what you are. It sits {a meter|three feet} away and waits for you to be careless with your food.'], ['Wolves, far off', 'One long note from across the lake, then five more under it. Not hunting. Just saying where they are.']],
};
