// Ninety days on Tamarack Lake: 20 September to 18 December. A soft autumn, a long wet slide, then the freeze.
import { lerp, smooth } from '../../util.js';

export default {
  id: 'michigan', hot: false, size: 1.1, bear: 'bear', den: 66, wolves: true, bitter: -14,
  climate: { doy: 263, lat: 46.7, noon: 13.5, normals: [[1, 19, 8], [15, 16, 5], [30, 12, 3], [45, 8, -1], [60, 3, -5], [75, -1, -9], [90, -4, -13]], wet: [[1, 0.34], [45, 0.4], [90, 0.42]], storm: [[1, 0.2], [45, 0.3], [90, 0.3]], vary: 2.6, lakeT: 16, tau: 16, aurora: 0.08, shed: [[1, 0.02], [12, 0.1], [25, 0.5], [38, 0.85], [52, 0.97]] },
  fish: (d, q) => ({ rate: q.ice > 0.1 ? 0.74 : lerp(1.02, 0.78, smooth(30, 65, d)), sp: { perch: 0.34, trout: 0.18, bass: 0.2 * smooth(48, 26, d), walleye: 0.18, pike: 0.12 } }),
  game: (d, q) => ({ small: [{ sp: 'hare', rate: 0.17, meat: 2, hide: 1 }, { sp: 'mallard', rate: q.ice > 0.02 ? 0 : 0.17, meat: 1 }], big: [{ sp: 'deer_buck', rate: 0.017 * (d > 42 && d < 62 ? 1.8 : 1) }] }),
  forage: (d, q) => { const s = smooth(11, 2, q.snow); return [{ id: 'nuts', n: 1.35 * smooth(50, 30, d) * s }, { id: 'roots', n: 1.25 * (q.ice > 0.05 ? 0.08 : 1) }, { id: 'berries', n: 2.4 * smooth(28, 10, d) * s }, { id: 'cranberries', n: 1.7 * s }, { id: 'hips', n: 1.4 * smooth(26, 8, q.snow) }, { id: 'hen', n: 0.35 * smooth(38, 22, d) * s }, { id: 'oyster', n: 0.35 * s }, { id: 'grubs', n: 1.2 * s, mat: 1 }, { id: 'cordage', n: 0.5 + 1.4 * s, mat: 1 }, { id: 'bark_roll', n: 1.1, mat: 1 }, { id: 'fungus', n: 0.35, mat: 1 }]; },
  growth: (d) => lerp(1, 0.4, smooth(18, 60, d)),
  net: (d, q) => 1.8 * smooth(0.03, 0.01, q.ice) * lerp(1, 0.75, smooth(25, 65, d)), trap: (d, q) => 0.8 * smooth(0.03, 0.01, q.ice), snare: { sp: 'hare', rate: 0.075, meat: 2, hide: 1 },
  thief: (e) => (e.r() < 0.5 ? 'A marten, from the tracks, and not a shy one.' : 'Fox prints all around the camp, and a strip of dried fish dropped on the way out.'), netTear: 'An otter, or a very large pike.',
  visitors: [['Company', 'A chickadee lands on your boot, looks you over, and stays for most of breakfast. You find you are telling it your plans.'], ['Loons', 'Two loons call to each other across the dark for an hour. You have never heard anything so lonely or so glad.'], ['Geese', 'A long ragged line of them, very high, talking the whole way over. You watch until your neck hurts.'], ['A still morning', 'The lake is so flat that the far shore hangs upside down in it. You forget to be hungry for ten whole minutes.'], ['Otters', 'A family of otters works the shore, crunching crayfish, taking no notice of you at all.']],
};
