// Species tables for the four-legged animals. Lengths are metres in model space, angles radians, gait phases fractions of a stride (0 = left hind touches down).
// Gait: to = top speed; off = touch-down phase [LF, RF, LH, RH]; L = stride length a + b*v; S = ground covered in stance [a, b, max] per axle; lift = foot clearance [fore, hind];
// kf / eh = extra knee / hock fold in swing; trk = how far the feet close in on the midline; b2 / b1 = body bob twice / once per stride [fore amp, peak phase, hind amp, peak phase];
// fly = extra height in the two airborne windows; flx, rol, yaw = [amp, phase]; nt, ht = neck, head tilt; eb = ears back; tu = tail raise.
// Weight and suppleness (all optional): flx[2] = lasting arch of the back; swy = side-to-side shift [m, phase]; hip = roll of pelvis and chest against each other [amp, phase, amp, phase]; srg = fore-and-aft surge [m, phase];
// n1, h1 = neck and head nod once per stride [amp, phase of the lowest point]; fo = 0..1 how far neck and head ride with the trunk instead of staying level; hur = share by which alarm lowers the top speed of a gait.
// Per species: sb = rise of the loaded shoulder blade and jig, sag, earL, fl = how loosely belly, neck, ears and coat follow; sg = swing of the shoulder blade; tin = turned-in forepaws; jw = how far the jaw opens against a wolf's; back = how far the hind feet stand behind their place in the model (share of leg length); pant = open mouth when out of breath.
const deer = {
  fold: 'tuck', first: 'fore', lt: 0.95, toe: [0.03, 0.03], look: [1.9, 0.75], thr: 0.13, stepT: 0.34, sb: 0.014, sg: 0.48, sag: 0.45, earL: 6, jw: 0.5, back: 0.07,
  gaits: [
    { to: 2.0, off: [0.25, 0.75, 0, 0.5], L: [0.65, 0.33], S: [[0.5, 0.14, 0.76], [0.5, 0.14, 0.76]], lift: [0.12, 0.10], kf: 1.2, eh: 0.25, trk: 0.68, drop: 0.012, b2: [0.009, 0.07, 0.009, 0.32], b1: [0, 0, 0, 0], fly: [0, 0], flx: [0, 0], rol: [0.018, 0.32], yaw: [0.03, 0.05], nt: 0.14, nb: [0.055, 0.1], ht: 0.0, eb: 0.1, tu: 0, bias: [0, 0], swy: [0.010, 0.15], hip: [0.035, 0.03, 0.025, 0.28], fo: 0.15 },
    { to: 5.4, off: [0.5, 0.02, 0, 0.52], L: [0.82, 0.28], S: [[0.46, 0.07, 0.78], [0.46, 0.07, 0.78]], lift: [0.22, 0.18], kf: 1.6, eh: 0.65, trk: 0.55, drop: 0.028, b2: [0.027, 0.44, 0.027, 0.44], b1: [0, 0, 0, 0], fly: [0, 0], flx: [0, 0], rol: [0.012, 0.2], yaw: [0.02, 0.05], nt: -0.02, nb: [0.025, 0.4], ht: -0.04, eb: 0.2, tu: 0.5, bias: [0.0, 0.04], hip: [0.025, 0.03, 0.015, 0.53], fo: 0.12 },
    { to: 99, off: [0.63, 0.55, 0, 0.06], L: [1.3, 0.31], S: [[0.72, 0.012, 0.88], [0.74, 0.014, 0.92]], lift: [0.32, 0.36], kf: 1.9, eh: 0.95, trk: [0.45, 0.75], drop: 0.035, b2: [0, 0, 0, 0], b1: [0.075, 0.36, 0.078, 0.68], fly: [0.13, 0.03], flx: [0.32, 0.93, 0.08], rol: [0.02, 0.2], yaw: [0, 0], nt: 0.14, nb: [0, 0], ht: -0.02, eb: 0.75, tu: 1, bias: [0.04, 0.08], n1: [0.20, 0.38], h1: [0.05, 0.64], srg: [0.015, 0.48], fo: 0.22 },
  ],
  down: { cd: 0.12, y: 0.15, hd: 0.70, max: 1.98, st: 0.11 }, wl: 0.94, sit: { dh: 0.42, zo: 0.12, yf: 0.07 }, dead: { w: 0.162 }, tail: [2.05, 0.5], tw: 0.5,
};
const wolf = { hotEar: 0.16,
  fold: 'sphinx', first: 'hind', lt: 0.75, toe: [0.045, 0.045], look: [1.75, 0.8], thr: 0.12, stepT: 0.3, sb: 0.027, sg: 0.56, jig: 0.6, sag: 0.6, earL: 7, pant: 0.17,
  gaits: [
    { to: 1.8, off: [0.25, 0.75, 0, 0.5], L: [0.56, 0.36], S: [[0.42, 0.14, 0.62], [0.42, 0.14, 0.62]], lift: [0.080, 0.065], kf: 1.05, eh: 0.18, trk: 0.42, drop: 0.018, b2: [0.008, 0.07, 0.008, 0.32], b1: [0, 0, 0, 0], fly: [0, 0], flx: [0, 0], rol: [0.022, 0.32], yaw: [0.055, 0.05], nt: 0.40, nb: [0.045, 0.1], ht: 0.0, eb: 0.05, tu: 0.05, bias: [0, 0], swy: [0.014, 0.15], hip: [0.055, 0.03, 0.035, 0.28], fo: 0.2 },
    { to: 4.6, off: [0.5, 0.03, 0, 0.53], L: [0.70, 0.27], S: [[0.42, 0.06, 0.64], [0.42, 0.06, 0.64]], lift: [0.11, 0.10], kf: 1.35, eh: 0.6, trk: 0.22, drop: 0.030, b2: [0.019, 0.44, 0.019, 0.44], b1: [0, 0, 0, 0], fly: [0, 0], flx: [0, 0], rol: [0.012, 0.2], yaw: [0.035, 0.05], nt: 0.46, nb: [0.028, 0.4], ht: 0.02, eb: 0.2, tu: 0.30, bias: [0, 0.04], hip: [0.035, 0.03, 0.020, 0.53], fo: 0.15 },
    { to: 99, off: [0.60, 0.47, 0, 0.13], L: [0.95, 0.24], S: [[0.55, 0.010, 0.66], [0.60, 0.014, 0.78]], lift: [0.20, 0.19], kf: 1.75, eh: 1.0, trk: [0.28, 0.62], drop: 0.030, b2: [0.026, 0.42, 0.024, 0.43], b1: [0.035, 0.35, 0.036, 0.68], fly: [0, 0], flx: [0.42, 0.93, 0.15], rol: [0.03, 0.2], yaw: [0.02, 0], nt: 0.60, nb: [0, 0], ht: 0.0, eb: 0.6, tu: 0.85, bias: [0.03, 0.09], n1: [0.24, 0.37], h1: [0.07, 0.64], srg: [0.018, 0.48], fo: 0.3 },
  ],
  down: { cd: 0.22, y: 0.16, hd: 0.80, max: 1.92, st: 0.09 }, sl: [1.0, 0.05], wl: 0.72, sit: { dh: 0.455, zo: 0.15, yf: 0.095 }, dead: { w: 0.135 }, tail: [1.15, 0.35], tw: 0.35,
};
const more = (g, k) => ({ ...(g.swy ? { swy: [g.swy[0] * k, g.swy[1]] } : {}), ...(g.srg ? { srg: [g.srg[0] * k, g.srg[1]] } : {}) }); // the lengths among the optional fields
const half = (g) => { const k = 0.5, r = Math.SQRT1_2; return { ...g, to: g.to > 90 ? 99 : g.to * r, L: [g.L[0] * k, g.L[1] * r], S: g.S.map((a) => [a[0] * k, a[1] * r, a[2] * k]), lift: g.lift.map((v) => v * k * 1.1), drop: g.drop * k, b2: [g.b2[0] * k, g.b2[1], g.b2[2] * k, g.b2[3]], b1: [g.b1[0] * k, g.b1[1], g.b1[2] * k, g.b1[3]], fly: g.fly.map((v) => v * k * 1.2), bias: g.bias.map((v) => v * k), ...more(g, k) }; };
const fox = { ...wolf, lt: 0.6, toe: [0.022, 0.022], thr: 0.062, stepT: 0.24, gaits: wolf.gaits.map((g, i) => ({ ...half(g), tu: [0.55, 0.85, 1.15][i], nt: [0.22, 0.26, 0.36][i] })), down: { cd: 0.22, y: 0.16, hd: 0.80, max: 1.92, st: 0.09 }, sl: [1.0, 0.05], wl: 0.36, sit: { dh: 0.222, zo: 0.075, yf: 0.095 }, dead: { w: 0.064 }, tail: [0.75, 0.2], tw: 0.35, sb: 0.020 };
const bear = {
  plant: true, fold: 'sphinx', first: 'hind', lt: 1.15, toe: [0.06, 0.07], look: [1.35, 0.6], thr: 0.14, stepT: 0.46, sb: 0.048, sg: 0.55, tin: 0.16, jig: 1.3, sag: 0.8, earL: 4, jf: 2.7, fl: 10, pant: 0.12, jw: 0.82,
  gaits: [
    { to: 1.9, off: [0.15, 0.65, 0, 0.5], L: [0.74, 0.36], S: [[0.52, 0.12, 0.72], [0.52, 0.12, 0.74]], lift: [0.095, 0.080], kf: 1.35, eh: 0, trk: [0.55, 0.66], drop: 0.025, b2: [0.012, 0.55, 0.012, 0.35], b1: [0, 0, 0, 0], fly: [0, 0], flx: [0, 0], rol: [0.045, 0.24], yaw: [0.065, 0.05], nt: 0.30, nb: [0.05, 0.1], ht: 0.03, eb: 0.05, tu: 0, bias: [0, 0.02], swy: [0.034, 0.12], hip: [0.075, 0.03, 0.045, 0.20], fo: 0.25 },
    { to: 3.8, off: [0.10, 0.60, 0, 0.5], L: [0.86, 0.32], S: [[0.5, 0.08, 0.76], [0.5, 0.08, 0.78]], lift: [0.14, 0.12], kf: 1.6, eh: 0, trk: [0.5, 0.62], drop: 0.040, b2: [0.026, 0.52, 0.026, 0.42], b1: [0, 0, 0, 0], fly: [0, 0], flx: [0, 0], rol: [0.045, 0.22], yaw: [0.055, 0.05], nt: 0.34, nb: [0.05, 0.4], ht: 0.0, eb: 0.2, tu: 0, bias: [0, 0.05], swy: [0.026, 0.10], hip: [0.060, 0.03, 0.040, 0.14], fo: 0.25 },
    { to: 99, off: [0.47, 0.61, 0, 0.13], L: [1.10, 0.255], S: [[0.60, 0.010, 0.70], [0.68, 0.014, 0.84]], lift: [0.18, 0.22], kf: 1.9, eh: 0, trk: [0.5, 0.85], drop: 0.030, b2: [0, 0, 0, 0], b1: [0.066, 0.33, 0.074, 0.69], fly: [0.0, 0.10], flx: [0.46, 0.93, 0.10], rol: [0.045, 0.2], yaw: [0.03, 0], nt: 0.46, nb: [0, 0], ht: 0.0, eb: 0.5, tu: 0, bias: [0.05, 0.10], n1: [0.26, 0.38], h1: [0.10, 0.62], srg: [0.030, 0.48], fo: 0.3 },
  ],
  down: { cd: 0.22, y: 0.13, hd: 0.72, max: 1.75, st: 0.05 }, sl: [0.5, 0.22], wl: 0.80, sit: { dh: 0.36, zo: 0.16, yf: 0.075 }, dead: { w: 0.24 }, tail: [0.2, 0.1], tw: 0.2,
};
const hare = {
  plant: true, fold: 'sphinx', first: 'hind', lt: 0.4, toe: [0.018, 0.05], look: [1.5, 0.6], thr: 0.035, stepT: 0.16, hop: true,
  gaits: [
    { to: 1.6, off: [0.52, 0.58, 0, 0.02], L: [0.22, 0.30], S: [[0.12, 0.03, 0.17], [0.16, 0.05, 0.24]], lift: [0.035, 0.045], kf: 0.7, eh: 0, trk: 0.8, drop: 0.0, b2: [0, 0, 0, 0], b1: [0.018, 0.30, 0.030, 0.72], fly: [0.02, 0.02], flx: [0.35, 0.95], rol: [0, 0], yaw: [0, 0], nt: 0.05, nb: [0, 0], ht: 0.0, eb: 0.1, tu: 0.1, bias: [0.01, 0.03] },
    { to: 99, off: [0.55, 0.66, 0, 0.03], L: [0.42, 0.25], S: [[0.16, 0.012, 0.24], [0.22, 0.016, 0.34]], lift: [0.10, 0.13], kf: 1.3, eh: 0, trk: 0.8, drop: 0.006, b2: [0, 0, 0, 0], b1: [0.035, 0.32, 0.045, 0.68], fly: [0.075, 0.02], flx: [0.75, 0.94], rol: [0.02, 0.2], yaw: [0, 0], nt: 0.12, nb: [0, 0], ht: -0.08, eb: 0.75, tu: 0.4, bias: [0.03, 0.07] },
  ],
  down: { cd: 0.12, y: 0.05, hd: 0.85, max: 1.6, st: 0.05 }, sl: [0.35, 0.1], wl: 0.17, sit: { dh: 0.012, zo: 0 }, dead: { w: 0.068 }, tail: [0.4, 0.2], tw: 0.2,
};
const beaver = {
  plant: true, fold: 'sphinx', first: 'hind', lt: 0.7, toe: [0.02, 0.06], look: [1.2, 0.5], thr: 0.06, stepT: 0.3,
  gaits: [
    { to: 99, off: [0.25, 0.75, 0, 0.5], L: [0.20, 0.28], S: [[0.13, 0.05, 0.22], [0.14, 0.05, 0.24]], lift: [0.035, 0.04], kf: 0.55, eh: 0, trk: 0.95, drop: 0.0, b2: [0.005, 0.07, 0.006, 0.32], b1: [0, 0, 0, 0], fly: [0, 0], flx: [0, 0], rol: [0.085, 0.34], yaw: [0.09, 0.05], nt: 0.05, nb: [0.02, 0.1], ht: 0.0, eb: 0.1, tu: 0, bias: [0, 0.01] },
  ],
  down: { cd: 0.12, y: 0.10, hd: 0.25, max: 1.1, st: 0.05 }, sl: [0.7, 0.05], wl: 0.245, sit: { dh: 0.02, zo: 0 }, dead: { w: 0.15 }, tail: [0.9, 0.3], tw: 0.25,
};
// The animals of Alaska and northern Australia borrow the table of the nearest relative, rescaled: lengths by k, speeds by the square root of k (equal Froude number).
const sized = (c, k, o = {}) => { const r = Math.sqrt(k), g1 = (g, i) => ({ ...g, to: g.to > 90 ? 99 : g.to * r, L: [g.L[0] * k, g.L[1] * r], S: g.S.map((a) => [a[0] * k, a[1] * r, a[2] * k]), lift: g.lift.map((v) => v * k), drop: g.drop * k, b2: [g.b2[0] * k, g.b2[1], g.b2[2] * k, g.b2[3]], b1: [g.b1[0] * k, g.b1[1], g.b1[2] * k, g.b1[3]], fly: g.fly.map((v) => v * k), bias: g.bias.map((v) => v * k), ...more(g, k), ...(o.g?.[i] || {}) }); const { g, ...rest } = o; void g; return { ...c, lt: c.lt * Math.sqrt(r), toe: c.toe.map((v) => v * k), thr: c.thr * k, stepT: c.stepT * Math.sqrt(r), wl: c.wl * k, sit: { ...c.sit, dh: c.sit.dh * k, zo: c.sit.zo * k }, dead: { w: c.dead.w * k }, gaits: c.gaits.map(g1), down: { ...c.down }, ...rest }; };
const grizzly = sized(bear, 1.14, { dead: { w: 0.285 }, wl: 0.88, sb: 0.052 });
const moose = sized(deer, 1.95, { rack: [0.62, 0.42], look: [1.7, 0.6], dead: { w: 0.33 }, wl: 1.62, tail: [0.35, 0.15], sb: 0.022, sag: 0.35, g: [{ nt: 0.18, nb: [0.05, 0.1], lift: [0.26, 0.20] }, { to: 9.0, hur: 0.17, L: [1.45, 0.30], S: [[0.85, 0.055, 1.15], [0.85, 0.055, 1.15]], nt: 0.04, nb: [0.012, 0.4], lift: [0.47, 0.40], kf: 1.85, eh: 0.85, b2: [0.036, 0.44, 0.036, 0.44], fo: 0.06 }, { L: [2.0, 0.32], fly: [0.06, 0.04], nt: 0.16, flx: [0.20, 0.93, 0.05], lift: [0.46, 0.46], b1: [0.10, 0.36, 0.11, 0.70] }] });
const caribou = sized(deer, 1.2, { rack: [0.62, 0.42], look: [1.8, 0.7], dead: { w: 0.23 }, wl: 0.98, tail: [1.5, 0.4], sb: 0.018, g: [{ nt: 0.34, nb: [0.05, 0.1] }, { L: [0.98, 0.30], nt: 0.14, tu: 0.3, lift: [0.29, 0.23], kf: 1.7 }, { fly: [0.05, 0.03], nt: 0.24, flx: [0.27, 0.93, 0.06] }] });
const dingo = sized(wolf, 0.7, { dead: { w: 0.088 }, wl: 0.50, thr: 0.085, tail: [1.05, 0.30], g: [{ tu: 0.28, nt: 0.30 }, { tu: 0.45, nt: 0.34 }, { nt: 0.40 }] });
const porcupine = sized(beaver, 0.95, { look: [1.0, 0.45], dead: { w: 0.135 }, wl: 0.22, tail: [0.35, 0.10], g: [{ rol: [0.11, 0.34], yaw: [0.10, 0.05], lift: [0.040, 0.036] }] });
const pig = sized(deer, 0.67, { hook: true, rack: [0.24, 0.02], look: [0.95, 0.40], dead: { w: 0.148 }, wl: 0.60, tail: [0.9, 0.35], tw: 0.8, down: { cd: 0.10, y: 0.05, hd: 0.55, max: 1.3, st: 0.05 }, g: [{ nt: 0.05, nb: [0.035, 0.1], tu: 0 }, { nt: 0.02, tu: 0.25 }, { nt: 0.10, tu: 0.5, flx: [0.18, 0.93], fly: [0.05, 0.02] }] });
export const QUADS = { deer_buck: { ...deer, down: { ...deer.down } }, deer_doe: deer, wolf, fox, bear, hare, beaver, grizzly, moose, caribou, dingo, porcupine, pig };
const base = ['idle', 'graze', 'eat', 'drink', 'alert', 'sniff', 'sit', 'lie', 'sleep', 'hurt', 'dead', 'swim', 'shake', 'stalk'];
export const QUAD_ACTIONS = {
  deer_buck: [...base, 'stomp', 'call'], deer_doe: [...base, 'stomp', 'call'], bear: [...base, 'growl', 'bluff', 'rear', 'swipe', 'bite', 'call'], wolf: [...base, 'howl', 'growl', 'bluff', 'bite', 'swipe', 'call'], fox: [...base, 'growl', 'bite', 'call'], hare: [...base, 'rear', 'stomp', 'call'], beaver: [...base, 'rear', 'tailslap', 'bite', 'call'],
  grizzly: [...base, 'growl', 'bluff', 'rear', 'swipe', 'bite', 'call'], moose: [...base, 'stomp', 'bluff', 'swipe', 'call'], caribou: [...base, 'stomp', 'call'], dingo: [...base, 'howl', 'growl', 'bluff', 'bite', 'swipe', 'call'], porcupine: [...base, 'rear', 'bite', 'call'], pig: [...base, 'stomp', 'growl', 'bluff', 'swipe', 'bite', 'call'],
};
