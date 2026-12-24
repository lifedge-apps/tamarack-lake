// Everything that can be carried, what it weighs and what it is good for. Weights in kg, energy in kcal, times in game minutes.
export const ITEMS = {
  // --- tools ---
  knife:      { n: 'Fillet knife', w: 0.15, c: 'tool', hold: 'knife', d: 'Thin and sharp. Cleans fish, peels bark, carves wood.' },
  hatchet:    { n: 'Hatchet', w: 0.8, c: 'tool', hold: 'hatchet', cond: 1, chop: 1, d: 'Left at the outfitter’s campsite. Fells small trees and splits wood.' },
  axe:        { n: 'Felling axe', w: 2.1, c: 'tool', hold: 'axe', cond: 1, chop: 1.9, d: 'The trapper’s axe. Heavy, but it bites deep.' },
  flashlight: { n: 'Flashlight', w: 0.25, c: 'tool', hold: 'flashlight', cond: 1, d: 'Press F to switch it on. The batteries last about nine hours.' },
  lantern:    { n: 'Oil lantern', w: 1.1, c: 'tool', hold: 'lantern', cond: 1, d: 'Lights a wide circle and shrugs off wind. Burns lamp oil.' },
  torch:      { n: 'Pitch torch', w: 0.5, c: 'tool', hold: 'torch', cond: 1, d: 'Burns bright for two hours. Animals keep their distance.' },
  spear:      { n: 'Carved spear', w: 0.9, c: 'tool', hold: 'spear', cond: 1, d: 'A hardened point on a straight pole. For defense, and for fish in the shallows.' },
  rod:        { n: 'Fishing pole', w: 0.6, c: 'tool', hold: 'rod', cond: 1, d: 'Spruce pole, hand line, carved bobber. Hold and release to cast.' },
  bottle:     { n: 'Steel bottle', w: 0.35, c: 'tool', hold: 'bottle', water: 1, d: 'Holds one {liter|quart}. Steel, so it can go straight on the coals.' },
  pot:        { n: 'Brass pot', w: 0.7, c: 'tool', water: 2, d: 'Boils two {liters|quarts} at a time and makes tea.' },
  matches:    { n: 'Matches', w: 0.01, s: 40, c: 'tool', m: 'matches', d: 'Strike-anywhere matches. Every one counts.' },
  ferro:      { n: 'Ferro rod', w: 0.05, c: 'tool', cond: 1, d: 'Throws sparks in any weather. Takes a dry tinder and some practice.' },
  bearspray:  { n: 'Bear spray', w: 0.35, c: 'tool', hold: 'bearspray', cond: 1, d: 'Three bursts, good to about {seven meters|twenty feet}. Mind the wind.' },
  map:        { n: 'Topo sheet', w: 0.05, c: 'misc', d: 'Tamarack Lake quadrangle, 7.5-minute series. Press M.' },
  radio:      { n: 'Marine radio', w: 0.3, c: 'misc', d: 'Dead. Takes two batteries. It would need high ground to reach anyone.' },
  paddle:     { n: 'Canoe paddle', w: 0.9, c: 'tool', d: 'Beavertail blade. Needed to go anywhere by canoe.' },
  pack:       { n: 'Portage pack', w: 1.2, c: 'misc', d: 'Canvas pack with a tumpline. Lets you carry far more.' },
  tacklebox:  { n: 'Tackle box', w: 0.4, c: 'misc', d: 'Hooks, line and a spinner that still turns.' },
  // --- the ninety-day kit ---
  saw:        { n: 'Folding saw', w: 0.3, c: 'tool', hold: 'saw', cond: 1, chop: 1.5, d: 'Goes through a wrist-thick trunk in a dozen strokes, and does it quietly.' },
  bow:        { n: 'Wooden bow', w: 0.9, c: 'tool', hold: 'bow', cond: 1, d: 'Hold to draw, let go to shoot. Good to about thirty {meters|yards}.' },
  arrow:      { n: 'Arrows', w: 0.04, s: 12, c: 'tool', d: 'Wood shafts and steel heads. Walk out and look for the ones that miss.' },
  shovel:     { n: 'Folding shovel', w: 0.9, c: 'tool', d: 'Roots, fire pits and shelter floors in half the time.' },
  sleepbag:   { n: 'Sleeping bag', w: 2.1, c: 'tool', warm: 15, d: 'Rated well below freezing. The difference between a cold night and a bad one.' },
  net:        { n: 'Gill net', w: 1.2, s: 2, c: 'tool', d: '{Nine meters|Thirty feet} of mesh. Set it from the shore and it fishes all night.' },
  salt:       { n: 'Sack of salt', w: 0.9, c: 'mat', uses: 40, d: 'Rub it into meat or fish and it keeps without a rack.' },
  photo:      { n: 'Photo from home', w: 0.01, c: 'misc', d: 'Two people and a dog by a lake. You look at it more than you would admit.' },
  headnet:    { n: 'Mosquito net', w: 0.1, c: 'misc', d: 'Keeps the bugs off your face at night.' },
  satradio:   { n: 'Satellite radio', w: 0.4, c: 'misc', d: 'One button calls the helicopter. Press it and the ninety days are over.' },
  pemmican:   { n: 'Pemmican', w: 0.13, s: 12, c: 'food', food: { kcal: 650 }, d: 'Dried meat, fat and berries pressed into a bar. Never spoils.' },
  fat:        { n: 'Rendered fat', w: 0.1, s: 40, c: 'food', food: { kcal: 780, spoil: 900, smell: 0.3 }, d: 'White and solid. Worth more than its weight in anything else.' },
  mussel:     { n: 'Freshwater mussels', w: 0.12, s: 24, c: 'food', food: { kcal: 35, raw: 0.3, cook: 'mussel_c', time: 8, spoil: 18, smell: 0.4 }, d: 'From the mud at the edge of the water. Cook them until they open.' },
  mussel_c:   { n: 'Cooked mussels', w: 0.08, s: 24, c: 'food', m: 'mussel', food: { kcal: 85, spoil: 24 }, d: 'Chewy, and a little muddy.' },
  honey:      { n: 'Wild honey', w: 0.15, s: 12, c: 'food', food: { kcal: 340 }, d: 'From a hollow tree. Bees without a sting, and the best thing for miles.' },
  // --- worn ---
  blanket:    { n: 'Wool blanket', w: 1.8, c: 'wear', wear: 1.05, d: 'Red and black wool. Warm even when damp. Wear it or sleep in it.' },
  lifejacket: { n: 'Life jacket', w: 0.6, c: 'wear', wear: 0.15, d: 'Keeps your head up in cold water and saves your strength.' },
  hide:       { n: 'Hare pelt', w: 0.15, s: 20, c: 'mat', d: 'Soft winter fur. Three will line your mitts and hood.' },
  furs:       { n: 'Fur-lined hood', w: 0.5, c: 'wear', wear: 0.4, m: 'hide', d: 'Hare fur stitched into your hood and mitts.' },
  // --- food ---
  granola:    { n: 'Granola bar', w: 0.05, s: 10, c: 'food', food: { kcal: 210 }, d: 'Oats and honey. Survived the swim.' },
  beans:      { n: 'Tin of beans', w: 0.45, s: 6, c: 'food', food: { kcal: 380, water: 8, left: 'tin' }, d: 'Still good. The empty tin will boil water.' },
  berries:    { n: 'Blueberries', w: 0.1, s: 30, c: 'food', food: { kcal: 45, water: 3, spoil: 70 }, d: 'The last of the season, half dried on the bush.' },
  cranberries:{ n: 'Bog cranberries', w: 0.1, s: 30, c: 'food', food: { kcal: 40, water: 3, spoil: 200 }, d: 'Sour and crisp. They keep for days.' },
  hips:       { n: 'Rose hips', w: 0.08, s: 30, c: 'food', food: { kcal: 60, spoil: 200 }, d: 'Best after a frost. Full of vitamin C.' },
  nuts:       { n: 'Hazelnuts', w: 0.1, s: 30, c: 'food', food: { kcal: 190 }, d: 'Small, rich and worth the shelling.' },
  roots:      { n: 'Cattail roots', w: 0.25, s: 12, c: 'food', food: { kcal: 110, raw: 0.12, cook: 'roots_c', time: 25, spoil: 120 }, d: 'Starchy. Roast them in the coals.' },
  roots_c:    { n: 'Roasted cattail', w: 0.2, s: 12, c: 'food', m: 'roots', food: { kcal: 190, spoil: 90 }, d: 'Peels like a potato and tastes a little of corn.' },
  hen:        { n: 'Hen of the woods', w: 0.35, s: 8, c: 'food', m: 'mushroom_hen', food: { kcal: 60, raw: 0.15, cook: 'mush_c', time: 14, spoil: 60 }, d: 'Gray, frilled layers at the foot of a hardwood. A safe one.' },
  oyster:     { n: 'Oyster mushroom', w: 0.2, s: 12, c: 'food', m: 'mushroom_oyster', food: { kcal: 45, raw: 0.1, cook: 'mush_c', time: 12, spoil: 48 }, d: 'Pale shelves on dead wood, gills running down the stem.' },
  angel:      { n: 'White mushroom', w: 0.1, s: 12, c: 'food', m: 'mushroom_angel', food: { kcal: 20, poison: 1, cook: 'mush_bad', time: 12, spoil: 48 }, d: 'Pure white cap, a ring, and a cup at the base.' },
  galerina:   { n: 'Little brown mushroom', w: 0.05, s: 20, c: 'food', m: 'mushroom_galerina', food: { kcal: 10, poison: 0.8, cook: 'mush_bad', time: 10, spoil: 48 }, d: 'Small, brown, ringed stem. Grows on rotten logs.' },
  mush_c:     { n: 'Fried mushrooms', w: 0.18, s: 12, c: 'food', m: 'mushroom_oyster', food: { kcal: 90, spoil: 40 }, d: 'Browned at the edges.' },
  mush_bad:   { n: 'Fried mushrooms', w: 0.1, s: 12, c: 'food', m: 'mushroom_oyster', food: { kcal: 40, poison: 1, spoil: 40 }, d: 'Browned at the edges. You are not certain about these.' },
  fillet_raw: { n: 'Raw fish fillet', w: 0.2, s: 20, c: 'food', food: { kcal: 90, raw: 0.3, cook: 'fillet_cooked', dry: 'fish_dried', time: 16, spoil: 20, smell: 1 }, d: 'Cook it soon, or hang it to dry.' },
  fillet_cooked: { n: 'Cooked fillet', w: 0.17, s: 20, c: 'food', food: { kcal: 215, spoil: 34, smell: 0.7 }, d: 'Flaky and hot off the coals.' },
  fish_dried: { n: 'Dried fish', w: 0.07, s: 30, c: 'food', food: { kcal: 190, smell: 0.2 }, d: 'Leathery, salty and light. Keeps all week.' },
  meat_raw:   { n: 'Raw meat', w: 0.35, s: 16, c: 'food', food: { kcal: 160, raw: 0.4, cook: 'meat_cooked', dry: 'jerky', time: 26, spoil: 26, smell: 1.4 }, d: 'Lean and dark. The smell carries.' },
  haunch:     { n: 'Haunch', w: 5.6, s: 4, c: 'food', m: 'meat_big', food: { spoil: 60, smell: 5 }, d: 'A quarter of a big animal. Cut it up to cook or dry it, and keep it out of reach.' },
  meat_cooked:{ n: 'Roast meat', w: 0.28, s: 16, c: 'food', food: { kcal: 390, spoil: 40, smell: 1 }, d: 'The best thing you have eaten all week.' },
  jerky:      { n: 'Jerky', w: 0.1, s: 30, c: 'food', food: { kcal: 300, smell: 0.2 }, d: 'Thin strips dried over smoke.' },
  fish:       { n: 'Whole fish', w: 0, c: 'food', m: 'fillet_raw', food: { spoil: 18, smell: 1.3 }, d: 'Fresh from the lake. Clean it with a knife to get fillets.' },
  // --- materials ---
  stick:      { n: 'Dry sticks', w: 0.18, s: 60, c: 'mat', m: 'sticks', fuel: 14, d: 'Kindling, stakes and a hundred other uses.' },
  firewood:   { n: 'Firewood', w: 1.3, s: 20, c: 'mat', fuel: 75, d: 'Split lengths. Each burns for over an hour.' },
  boughs:     { n: 'Fir boughs', w: 0.4, s: 40, c: 'mat', fuel: 8, smoke: 1, d: 'Springy and thick. Roofing, bedding, and smoke by the armful.' },
  bark_roll:  { n: 'Birch bark', w: 0.08, s: 30, c: 'mat', fuel: 5, tinder: 0.85, d: 'Lights even when damp. Also waterproof.' },
  fungus:     { n: 'Tinder fungus', w: 0.1, s: 12, c: 'mat', fuel: 10, tinder: 1, d: 'Black clinker from an old birch. Catches a spark and holds it.' },
  leaves:     { n: 'Dry leaves', w: 0.05, s: 40, c: 'mat', fuel: 2, tinder: 0.45, d: 'Poor tinder, fine padding. Stuff a jacket with them.' },
  cordage:    { n: 'Root cordage', w: 0.06, s: 30, c: 'mat', d: 'Split spruce root. Ties, lashes and sews.' },
  pitch:      { n: 'Spruce pitch', w: 0.08, s: 20, c: 'mat', fuel: 12, d: 'Sticky resin. Seals a canoe and feeds a torch.' },
  moss:       { n: 'Sphagnum moss', w: 0.05, s: 30, c: 'mat', d: 'Soaks up twenty times its weight and keeps wounds clean.' },
  stone:      { n: 'Stone', w: 0.7, s: 16, c: 'mat', hold: 'stone', d: 'Fist-sized. Good for a fire ring. Good for throwing.' },
  wire:       { n: 'Snare wire', w: 0.03, s: 12, c: 'mat', d: 'Soft brass wire, enough for one noose.' },
  hook:       { n: 'Hook and line', w: 0.01, s: 12, c: 'mat', d: 'A steel hook on {ten meters|thirty feet} of line.' },
  lure:       { n: 'Spinner', w: 0.02, s: 6, c: 'mat', d: 'Flashes on the retrieve. Pike and trout cannot leave it alone.' },
  grubs:      { n: 'Grubs', w: 0.02, s: 20, c: 'mat', food: { kcal: 35, raw: 0.05 }, d: 'From under rotten bark. Fish love them. You might get used to them.' },
  bone:       { n: 'Bone', w: 0.1, s: 12, c: 'mat', d: 'Carves into a serviceable hook.' },
  tin:        { n: 'Empty tin', w: 0.05, s: 6, c: 'mat', m: 'beans', water: 0.4, d: 'Boils a cup of water. The lid could make a spinner.' },
  tarp:       { n: 'Canvas tarp', w: 1.6, c: 'mat', d: 'Olive canvas, {three meters by three|ten feet by ten}. A dry night in one bundle.' },
  batteries:  { n: 'Batteries', w: 0.05, s: 8, c: 'mat', d: 'A fresh pair of AAs.' },
  oil:        { n: 'Lamp oil', w: 0.6, s: 4, c: 'mat', m: 'oilcan', d: 'Fills the lantern once. Will also start a wet fire.' },
  needles:    { n: 'White pine needles', w: 0.03, s: 20, c: 'mat', d: 'Steep them for tea.' },
  // --- medical ---
  bandage:    { n: 'Bandage', w: 0.03, s: 12, c: 'med', d: 'Stops bleeding.' },
  medkit:     { n: 'First aid kit', w: 0.5, c: 'med', uses: 3, d: 'Dressings, splint, antiseptic. Three good treatments.' },
  charcoal:   { n: 'Charcoal', w: 0.05, s: 12, c: 'med', m: 'pitch', d: 'From a dead fire. Settles a poisoned stomach.' },
};
export const FISH = {
  perch:   { n: 'Yellow perch', kg: [0.12, 0.4], fight: 0.35, fil: 1 },
  trout:   { n: 'Brook trout', kg: [0.25, 1.1], fight: 0.65, fil: 2 },
  bass:    { n: 'Smallmouth bass', kg: [0.4, 1.9], fight: 0.85, fil: 2 },
  walleye: { n: 'Walleye', kg: [0.6, 2.8], fight: 0.7, fil: 3 },
  pike:    { n: 'Northern pike', kg: [1.2, 5.5], fight: 1.0, fil: 5 },
};
Object.assign(FISH, {
  sockeye:   { n: 'Sockeye salmon', kg: [1.8, 3.6], fight: 1.0, fil: 6 },
  laketrout: { n: 'Lake trout', kg: [0.9, 5.2], fight: 0.9, fil: 5 },
  grayling:  { n: 'Arctic grayling', kg: [0.3, 1.0], fight: 0.55, fil: 2 },
  burbot:    { n: 'Burbot', kg: [0.8, 3.2], fight: 0.45, fil: 4 },
  barra:     { n: 'Barramundi', kg: [1.2, 7.0], fight: 1.05, fil: 7 },
  grunter:   { n: 'Sooty grunter', kg: [0.4, 1.8], fight: 0.85, fil: 2 },
  catfish:   { n: 'Fork-tailed catfish', kg: [0.6, 2.8], fight: 0.6, fil: 3 },
});
for (const k in ITEMS) { const I = ITEMS[k]; I.id = k; I.s ||= 1; I.m ||= k; }

// the same thing goes by another name, and sometimes looks different, in another country
const HOME = {}, MADE = new Map(); export function dressItems(names = {}, made = {}) { for (const k in HOME) { ITEMS[k] = HOME[k]; delete HOME[k]; } for (const k in names) if (ITEMS[k]) { HOME[k] = ITEMS[k]; ITEMS[k] = { ...ITEMS[k], ...names[k] }; }
  for (const [o, was] of MADE) Object.assign(o, was); MADE.clear(); for (const o of [...RECIPES, ...BUILDS]) if (made[o.id]) { MADE.set(o, { n: o.n, d: o.d }); Object.assign(o, made[o.id]); } } /* what you craft and build, too: made = { id: { n, d } } */

export const RECIPES = [
  { id: 'cordage', out: 'cordage', n: 1, in: { bark_roll: 1 }, tool: 'knife', min: 8, d: 'Cut birch bark into strips and twist them.' },
  { id: 'kindling', out: 'stick', n: 5, in: { firewood: 1 }, tool: 'chop', min: 4, d: 'Split a length of firewood down to kindling.' },
  { id: 'rod', out: 'rod', n: 1, in: { stick: 2, cordage: 1, hook: 1 }, tool: 'knife', min: 16, d: 'A spruce pole, a hand line and a carved bobber.' },
  { id: 'spear', out: 'spear', n: 1, in: { stick: 3, cordage: 1 }, tool: 'knife', min: 16, d: 'Sharpen a straight pole and bind the grip.' },
  { id: 'torch', out: 'torch', n: 1, in: { stick: 1, bark_roll: 1, pitch: 1 }, min: 6, d: 'Pitch-soaked bark on a green stick. Light it at a fire or with a match.' },
  { id: 'bandage', out: 'bandage', n: 1, in: { moss: 2, cordage: 1 }, min: 5, d: 'Clean sphagnum bound flat.' },
  { id: 'hook', out: 'hook', n: 1, in: { bone: 1, cordage: 1 }, tool: 'knife', min: 14, d: 'Carve a gorge hook and tie on twisted line.' },
  { id: 'lure', out: 'lure', n: 1, in: { tin: 1, hook: 1 }, tool: 'knife', min: 12, d: 'Cut a blade from a tin lid. It spins, mostly.' },
  { id: 'arrow', out: 'arrow', n: 2, in: { stick: 2, bone: 1, cordage: 1 }, tool: 'knife', min: 40, mode: 'ninety', d: 'Straight shoots, bone points and split-root binding.' },
  { id: 'net', out: 'net', n: 1, in: { cordage: 26 }, min: 300, mode: 'ninety', d: 'Knot a gill net by hand. It takes most of a day.' },
  { id: 'wire', out: 'wire', n: 1, in: { cordage: 2 }, tool: 'knife', min: 10, mode: 'ninety', d: 'A noose of twisted cord. Not as good as wire, but it holds.' },
  { id: 'paddle', mode: 'story', out: 'paddle', n: 1, in: { firewood: 2 }, tool: 'chop', min: 30, d: 'Hew a rough paddle from split cedar.' },
  { id: 'furs', cold: 1, out: 'furs', n: 1, in: { hide: 3, cordage: 1 }, tool: 'knife', min: 30, d: 'Stitch pelts into your hood and mitts.' },
  { id: 'stuff', cold: 1, out: null, in: { leaves: 8 }, min: 7, name: 'Stuffed jacket', icon: 'leaves', fx: 'stuff', d: 'Pack dry leaves between your layers. Warm until it gets soaked.' },
  { id: 'recharge', out: null, in: { batteries: 1 }, need: 'flashlight', min: 1, name: 'Change flashlight batteries', icon: 'flashlight', fx: 'recharge', d: 'A fresh pair for the flashlight.' },
  { id: 'refill', out: null, in: { oil: 1 }, need: 'lantern', min: 2, name: 'Fill the lantern', icon: 'lantern', fx: 'refill', d: 'One can fills it to the brim.' },
  { id: 'radiofix', out: null, in: { batteries: 1 }, need: 'radio', min: 2, name: 'Power the radio', icon: 'radio', fx: 'radio', d: 'Spend a pair of batteries on the radio instead of the flashlight.' },
];
export const BUILDS = [
  { id: 'fire_ring', n: 'Campfire', cost: { stone: 5 }, stages: 2, min: 8, r: 0.75, d: 'A ring of stones. Lay tinder and sticks in it, then strike a light.' },
  { id: 'leanto', n: 'Lean-to', cost: { stick: 12, boughs: 14, cordage: 2 }, stages: 5, min: 60, r: 1.7, d: 'Poles and layered boughs. Turns wind and most rain, and throws back a fire’s heat.' },
  { id: 'bough_bed', n: 'Bough bed', cost: { boughs: 8 }, stages: 3, min: 16, r: 0.9, d: 'A hand’s depth of boughs between you and the cold ground.' },
  { id: 'tarp_shelter', n: 'Tarp shelter', cost: { tarp: 1, cordage: 3, stick: 5 }, stages: 3, min: 14, r: 1.6, d: 'Quick to pitch and fully dry. Lets more wind through than a lean-to.' },
  { id: 'reflector', n: 'Fire reflector', cold: 1, cost: { firewood: 5, stick: 4 }, stages: 4, min: 20, r: 0.9, d: 'A wall of green logs behind the fire sends its heat your way.' },
  { id: 'rack', n: 'Drying rack', cost: { stick: 8, cordage: 2 }, stages: 3, min: 16, r: 0.8, d: 'Hang fillets and meat to dry by the fire. Half a day and they keep.' },
  { id: 'snare', n: 'Hare snare', cost: { wire: 1, stick: 2 }, stages: 1, min: 6, r: 0.5, d: 'Set it on a hare run in thick cover, then leave it alone.' },
  { id: 'rain_catcher', n: 'Rain catcher', cost: { bark_roll: 4, stick: 4 }, stages: 2, min: 10, r: 0.7, d: 'Birch-bark trough and basin. Rain is safe to drink.' },
  { id: 'logshelter', n: 'Log shelter', mode: 'ninety', cold: 1, big: 1, cost: { firewood: 26, stick: 14, boughs: 22, moss: 6, cordage: 4 }, stages: 6, min: 840, r: 2.7, d: 'Low log walls, a bough and moss roof, a hearth inside. Days of work, and worth every one of them in the cold.' },
  { id: 'bark_hut', n: 'Bark hut', mode: 'ninety', hot: 1, big: 1, cost: { stick: 16, bark_roll: 14, cordage: 4 }, stages: 4, min: 170, r: 1.9, d: 'Bent poles and overlapping sheets of paperbark. Sheds the storms and stays cool.' },
  { id: 'shade', n: 'Bough shade', mode: 'ninety', hot: 1, cost: { stick: 14, boughs: 12, cordage: 3 }, stages: 3, min: 90, r: 2.0, d: 'Four forked posts and a leafy roof. Somewhere to sit out the middle of the day.' },
  { id: 'smoker', n: 'Smoke rack', mode: 'ninety', cost: { stick: 16, bark_roll: 6, boughs: 8, cordage: 3 }, stages: 4, min: 130, r: 1.15, d: 'Hangs twelve pieces over a small smoky fire, out of the rain. Smoked food keeps for weeks.' },
  { id: 'woodstack', n: 'Woodpile', mode: 'ninety', cost: { stick: 6 }, stages: 1, min: 12, r: 1.0, d: 'Stakes and rails to stack firewood on. Dry wood, and you can see at a glance how many nights are left.' },
  { id: 'stash', n: 'Storage box', mode: 'ninety', cost: { firewood: 8, bark_roll: 2, stone: 1 }, stages: 2, min: 90, r: 0.85, d: 'A log box with a bark lid and a stone on top. Keeps small thieves out of the food.' },
  { id: 'cache', n: 'Raised cache', mode: 'ninety', big: 1, cost: { firewood: 14, stick: 14, bark_roll: 6, cordage: 6 }, stages: 5, min: 230, r: 1.5, d: 'A little box on four tall legs, with a ladder you take away. Nothing on four feet gets into it.' },
  { id: 'gillnet', n: 'Gill net', mode: 'ninety', water: 'shore', cost: { net: 1, stick: 1 }, stages: 1, min: 20, r: 0.7, d: 'Staked to the bank and run out into the water. Look at it every morning.' },
  { id: 'fishtrap', n: 'Fish trap', mode: 'ninety', water: 'shallow', cost: { stick: 14, cordage: 4 }, stages: 1, min: 120, r: 0.7, d: 'A woven funnel. Fish find the way in and not the way out.' },
  { id: 'icehole', n: 'Ice hole', mode: 'ninety', cold: 1, water: 'ice', cost: {}, stages: 1, min: 35, r: 0.5, d: 'Chop through the ice and fish straight down. It skins over every night.' },
  { id: 'soak', n: 'Soak', mode: 'ninety', hot: 1, where: 'sand', cost: {}, stages: 1, min: 70, r: 0.8, d: 'Dig in the bed of the dry river. The sand filters the water clean.' },
  { id: 'signal_fire', n: 'Signal fire', mode: 'story', cost: { firewood: 6, stick: 8, boughs: 10 }, stages: 4, min: 30, r: 1.2, d: 'Dry crib, green top. Light it when you hear the plane.' },
];
export const fits = (o, mode, hot) => (!o.mode || o.mode === mode) && (!o.hot || hot) && (!o.cold || !hot); // does this belong to the way you are playing, and to the climate?
export const cup = (id) => (id === 'tin' ? 'tin' : name(id).toLowerCase()); /* an empty tin is just a tin once you drink from it */
export const name = (id) => ITEMS[id]?.n || id;
export const label = (q) => (q.sp ? FISH[q.sp].n : name(q.id)); // a particular thing in the pack

const FROM_CAMP = new Set(['matches', 'arrow', 'net']);
export class Inventory {
  constructor(saved) { this.s = saved?.s?.filter((q) => ITEMS[q.id]) || []; this.quick = saved?.quick || Array(8).fill(null); this.packed = saved?.packed || false; this.big = saved?.big || 0; this.on = null; }
  save() { return { s: this.s, quick: this.quick, packed: this.packed, big: this.big }; }
  get cap() { return this.big || (this.packed ? 24 : 9); } // big: the store at camp holds whatever you bring to it
  get weight() { let w = 0; for (const q of this.s) w += ITEMS[q.id].w * q.n + (q.water || 0) + (q.kg || 0); return w; }
  get load() { return this.weight / this.cap; }
  own(id) { let n = 0; for (const q of this.s) if (q.id === id) n += q.n; return n; }
  far(id) { const I = ITEMS[id]; return this.link && I && (I.c !== 'tool' || FROM_CAMP.has(id)) && !I.wear ? this.link.own(id) : 0; } // at camp, what lies in the store counts as being to hand
  count(id) { return this.own(id) + this.far(id); }
  has(id, n = 1) { return this.count(id) >= n; }
  find(id) { return this.s.find((q) => q.id === id); }
  best(ids) { for (const i of ids) { const q = this.find(i); if (q && (q.cond ?? 1) > 0) return q; } return null; }
  add(id, n = 1, x = {}) { const I = ITEMS[id]; if (!I) return null; let last = null; while (n > 0) { let q = I.s > 1 ? this.s.find((a) => a.id === id && a.n < I.s) : null; if (q) { const k = Math.min(n, I.s - q.n); if (I.food?.spoil) q.age = ((q.age || 0) * q.n + (x.age || 0) * k) / (q.n + k); q.n += k; n -= k; } else { const k = Math.min(n, I.s); q = { id, n: k, ...(I.cond ? { cond: 1 } : {}), ...(I.water ? { water: 0, clean: 1 } : {}), ...(I.uses ? { uses: I.uses } : {}), ...(I.food?.spoil ? { age: 0 } : {}), ...x }; this.s.push(q); n -= k; } last = q; } if (I.hold && !this.big && id !== 'stone' && !this.quick.includes(id)) { const i = this.quick.indexOf(null); if (i >= 0) this.quick[i] = id; } this.on?.(); return last; }
  take(id, n = 1) { if (this.count(id) < n) return false; const a = Math.min(n, this.own(id)); if (n > a) this.link.takeOwn(id, n - a); return a ? this.takeOwn(id, a) : (this.on?.(), true); }
  takeStack(q) { if (!(q.n > 0)) return false; this.drop(q, 1); return true; }
  takeOwn(id, n = 1) { if (this.own(id) < n) return false; for (let i = this.s.length - 1; i >= 0 && n > 0; i--) { const q = this.s[i]; if (q.id !== id) continue; const k = Math.min(n, q.n); q.n -= k; n -= k; if (q.n <= 0) this.s.splice(i, 1); } this.clean(id); this.on?.(); return true; }
  drop(q, n = q.n) { q.n -= n; if (q.n <= 0) this.s.splice(this.s.indexOf(q), 1); this.clean(q.id); this.on?.(); }
  clean(id) { if (!this.own(id)) this.quick = this.quick.map((a) => (a === id ? null : a)); }
  can(cost) { return Object.entries(cost).every(([k, n]) => this.has(k, n)); }
  pay(cost) { if (!this.can(cost)) return false; for (const k in cost) this.take(k, cost[k]); return true; }
  age(hours, tempC) { const k = this.keep?.(tempC) ?? (tempC < 2 ? 0.25 : tempC < 8 ? 0.6 : 1); for (const q of this.s) if (ITEMS[q.id].food?.spoil) q.age = (q.age || 0) + hours * k; }
  fresh(q) { const s = ITEMS[q.id].food?.spoil; return s ? Math.max(0, 1 - (q.age || 0) / s) : 1; }
  smell() { let s = 0; for (const q of this.s) s += (ITEMS[q.id].food?.smell || 0) * q.n; return s; }
}
