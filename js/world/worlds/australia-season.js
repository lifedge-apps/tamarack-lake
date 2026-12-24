// Ninety days in Redwall Gorge: 1 October to 29 December. The end of the dry, weeks of heat that build and build, and then the rain.
import { lerp, smooth } from '../../util.js';

export default {
  id: 'australia', hot: true, size: 1, bear: null, wolves: false, bitter: -99,
  climate: { hot: true, doy: 274, lat: -14.5, noon: 12.75, normals: [[1, 37, 21], [30, 39, 24], [60, 38, 26], [90, 35, 25]], wet: [[1, 0.02], [22, 0.08], [42, 0.24], [62, 0.5], [90, 0.68]], storm: [[1, 0.9], [45, 0.8], [90, 0.55]], vary: 1.25, lakeT: 28, tau: 20 },
  fish: (d, q) => ({ rate: lerp(1.02, 0.82, smooth(55, 72, d)), sp: { barra: 0.22, grunter: 0.46, catfish: 0.32 } }),
  game: (d, q) => ({ small: [{ sp: 'goanna', rate: 0.25 * smooth(80, 55, d) + 0.04, meat: 2 }, { sp: 'maggoose', rate: 0.13 + 0.12 * smooth(50, 70, d), meat: 3 }, { sp: 'wallaby', rate: 0.1, meat: 5, hide: 1 }], big: [{ sp: 'wallaroo', rate: 0.02 }] }),
  forage: (d, q) => [{ id: 'nuts', n: 1.35 }, { id: 'berries', n: 2.2 * smooth(30, 55, d) + 0.6 }, { id: 'roots', n: 1.5 }, { id: 'hips', n: 2.2 * smooth(70, 50, d) }, { id: 'cranberries', n: 1.1 }, { id: 'mussel', n: 1.6 * smooth(75, 60, d) }, { id: 'honey', n: 0.16 }, { id: 'grubs', n: 1.4, mat: 1 }, { id: 'cordage', n: 2.0, mat: 1 }, { id: 'bark_roll', n: 1.6, mat: 1 }, { id: 'fungus', n: 0.4, mat: 1 }],
  growth: (d) => lerp(1, 0.8, smooth(10, 45, d)) + 0.35 * smooth(58, 80, d),
  net: (d) => 1.35 * lerp(1, 0.7, smooth(55, 72, d)), trap: () => 0.7, snare: { sp: 'goanna', rate: 0.03, meat: 2 },
  thief: (e) => (e.r() < 0.5 ? 'Dingo tracks, neat as a drawing, straight to the food and straight out again.' : 'A goanna as long as your leg, by the drag of its tail. It came in the middle of the day while you were asleep.'), netTear: 'A crocodile went through it without noticing it was there.',
  visitors: [['Cockatoos', 'Two hundred of them, white against the red wall, all shouting at once. Then, for no reason, all silent.'], ['A kookaburra', 'It laughs at you every morning at the same minute. You have started to laugh back.'], ['An old hand', 'High on the rock, out of the rain and older than anything you have ever touched, there is painting. You look for a while and leave it alone.'], ['The first cloud', 'One cloud, the size of a fist, over the plateau. You watch it all afternoon like a film.'], ['Rain on dust', 'A few fat drops, and the smell comes up out of the ground. You stand in it with your mouth open.']],
};
