// The worlds you can be dropped in. Each file describes one place; this picks the one in use.
import { useLand } from '../land.js';
import michigan from './michigan.js';
import michiganLife from './michigan-life.js';
import michiganSeason from './michigan-season.js';
import alaska from './alaska.js';
import alaskaLife from './alaska-life.js';
import alaskaSeason from './alaska-season.js';
import alaskaTopo from './alaska-topo.js';
import australia from './australia.js';
import australiaLife from './australia-life.js';
import australiaSeason from './australia-season.js';
import australiaTopo from './australia-topo.js';

const put = (place, life, season, card, topo) => { place.topo = topo; life.season = season; place.life = life; place.card = card; return place; };
export const WORLDS = { // card: how the place introduces itself when you choose where to go
  michigan: put(michigan, michiganLife, michiganSeason, { t: 'Michigan', s: 'Tamarack Lake', at: 'on Tamarack Lake', sub: 'Upper Michigan', d: 'Maples and a cold deep lake. A soft autumn, then snow. Black bears by day, wolves after dark.' }),
  alaska: put(alaska, alaskaLife, alaskaSeason, { t: 'Alaska', s: 'Grayling Lake', at: 'on Grayling Lake', sub: 'South-central Alaska', d: 'Salmon for two weeks, then a winter that does not let go. Grizzlies, moose and wolves.' }, alaskaTopo),
  australia: put(australia, australiaLife, australiaSeason, { t: 'Australia', s: 'Redwall Gorge', at: 'in Redwall Gorge', sub: 'Northern Australia', d: 'Red rock and fierce heat, until the storms break. A crocodile in the waterhole and snakes in the grass.' }, australiaTopo),
};
export let W = null; // the world in use
export function useWorld(id) { W = WORLDS[id] || michigan; useLand(W.land, W.trees); return W; }
useWorld('michigan');
