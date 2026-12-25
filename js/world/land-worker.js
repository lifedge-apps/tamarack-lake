// Grows the land on a second processor core, while the main program is busy with everything that does not need it yet.
import { Land, useLand } from './land.js';
import michigan from './worlds/michigan.js';
import alaska from './worlds/alaska.js';
import australia from './worlds/australia.js';
const PLACES = { michigan, alaska, australia };
self.onmessage = (e) => {
  const place = PLACES[e.data]; useLand(place.land, place.trees); const land = new Land(), done = { trees: null }, give = []; for (const [label, part] of land.generate()) self.postMessage({ label, part });
  for (const k in land) if (ArrayBuffer.isView(land[k])) { done[k] = land[k]; give.push(land[k].buffer); } done.trees = land.trees; self.postMessage({ done }, give);
};
