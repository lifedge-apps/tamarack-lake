// Species tables for the four-legged animals. Lengths are metres in model space, angles radians, gait phases fractions of a stride (0 = left hind touches down).
// Gait: to = top speed; off = touch-down phase [LF, RF, LH, RH]; L = stride length a + b*v; S = ground covered in stance [a, b, max] per axle; lift = foot clearance [fore, hind];
// kf / eh = extra knee / hock fold in swing; trk = how far the feet close in on the midline; b2 / b1 = body bob twice / once per stride [fore amp, peak phase, hind amp, peak phase];
// fly = extra height in the two airborne windows; flx, rol, yaw = [amp, phase]; nt, ht = neck, head tilt; eb = ears back; tu = tail raise.
const deer = {
  fold: 'tuck', first: 'fore', lt: 0.95, toe: [0.03, 0.03], look: [1.9, 0.75], thr: 0.13, stepT: 0.34,
  gaits: [
    { to: 2.0, off: [0.25, 0.75, 0, 0.5], L: [0.65, 0.33], S: [[0.5, 0.14, 0.76], [0.5, 0.14, 0.76]], lift: [0.11, 0.10], kf: 1.15, eh: 0.22, trk: 0.72, drop: 0.012, b2: [0.009, 0.07, 0.009, 0.32], b1: [0, 0, 0, 0], fly: [0, 0], flx: [0, 0], rol: [0.022, 0.32], yaw: [0.03, 0.05], nt: 0.12, nb: [0.045, 0.1], ht: 0.0, eb: 0.1, tu: 0, bias: [0, 0] },
    { to: 5.4, off: [0.5, 0.02, 0, 0.52], L: [0.95, 0.34], S: [[0.5, 0.07, 0.82], [0.5, 0.07, 0.82]], lift: [0.20, 0.17], kf: 1.55, eh: 0.35, trk: 0.6, drop: 0.03, b2: [0.022, 0.44, 0.022, 0.44], b1: [0, 0, 0, 0], fly: [0, 0], flx: [0, 0], rol: [0.012, 0.2], yaw: [0.02, 0.05], nt: -0.05, nb: [0.02, 0.4], ht: -0.05, eb: 0.2, tu: 0.5, bias: [0.0, 0.04] },
    { to: 99, off: [0.56, 0.64, 0, 0.06], L: [1.3, 0.31], S: [[0.72, 0.012, 0.88], [0.74, 0.014, 0.92]], lift: [0.34, 0.36], kf: 1.9, eh: 0.55, trk: 0.55, drop: 0.07, b2: [0, 0, 0, 0], b1: [0.075, 0.33, 0.085, 0.62], fly: [0.13, 0.02], flx: [0.30, 0.93], rol: [0.02, 0.2], yaw: [0, 0], nt: 0.16, nb: [0, 0], ht: -0.02, eb: 0.75, tu: 1, bias: [0.05, 0.16] },
  ],
  down: { cd: 0.12, y: 0.15, hd: 0.70, max: 1.98, st: 0.11 }, wl: 0.94, sit: { dh: 0.42, zo: 0.12 }, dead: { w: 0.165 }, tail: [2.05, 0.5], tw: 0.5,
};
const wolf = {
  fold: 'sphinx', first: 'hind', lt: 0.75, toe: [0.045, 0.045], look: [1.75, 0.8], thr: 0.12, stepT: 0.3,
  gaits: [
    { to: 1.8, off: [0.25, 0.75, 0, 0.5], L: [0.56, 0.36], S: [[0.42, 0.14, 0.62], [0.42, 0.14, 0.62]], lift: [0.075, 0.065], kf: 0.95, eh: 0.15, trk: 0.6, drop: 0.012, b2: [0.007, 0.07, 0.007, 0.32], b1: [0, 0, 0, 0], fly: [0, 0], flx: [0, 0], rol: [0.03, 0.32], yaw: [0.045, 0.05], nt: 0.30, nb: [0.03, 0.1], ht: 0.0, eb: 0.05, tu: 0.05, bias: [0, 0] },
    { to: 4.6, off: [0.5, 0.03, 0, 0.53], L: [0.74, 0.28], S: [[0.42, 0.06, 0.64], [0.42, 0.06, 0.64]], lift: [0.11, 0.10], kf: 1.25, eh: 0.3, trk: 0.3, drop: 0.025, b2: [0.014, 0.44, 0.014, 0.44], b1: [0, 0, 0, 0], fly: [0, 0], flx: [0, 0], rol: [0.015, 0.2], yaw: [0.03, 0.05], nt: 0.34, nb: [0.012, 0.4], ht: 0.02, eb: 0.2, tu: 0.42, bias: [0, 0.03] },
    { to: 99, off: [0.47, 0.60, 0, 0.13], L: [0.95, 0.24], S: [[0.55, 0.010, 0.66], [0.60, 0.014, 0.78]], lift: [0.19, 0.2], kf: 1.6, eh: 0.5, trk: 0.35, drop: 0.065, b2: [0, 0, 0, 0], b1: [0.045, 0.30, 0.05, 0.62], fly: [0.02, 0.05], flx: [0.40, 0.93], rol: [0.03, 0.2], yaw: [0.02, 0], nt: 0.42, nb: [0, 0], ht: 0.0, eb: 0.55, tu: 0.95, bias: [0.05, 0.12] },
  ],
  down: { cd: 0.22, y: 0.16, hd: 0.80, max: 1.92, st: 0.09 }, sl: [1.0, 0.05], wl: 0.72, sit: { dh: 0.455, zo: 0.15 }, dead: { w: 0.12 }, tail: [1.15, 0.35], tw: 0.35,
};
const half = (g) => { const k = 0.5, r = Math.SQRT1_2; return { ...g, to: g.to > 90 ? 99 : g.to * r, L: [g.L[0] * k, g.L[1] * r], S: g.S.map((a) => [a[0] * k, a[1] * r, a[2] * k]), lift: g.lift.map((v) => v * k * 1.1), drop: g.drop * k, b2: [g.b2[0] * k, g.b2[1], g.b2[2] * k, g.b2[3]], b1: [g.b1[0] * k, g.b1[1], g.b1[2] * k, g.b1[3]], fly: g.fly.map((v) => v * k * 1.2), bias: g.bias.map((v) => v * k) }; };
const fox = { ...wolf, lt: 0.6, toe: [0.022, 0.022], thr: 0.062, stepT: 0.24, gaits: wolf.gaits.map((g, i) => ({ ...half(g), tu: [0.55, 0.85, 1.15][i], nt: [0.22, 0.26, 0.36][i] })), down: { cd: 0.22, y: 0.16, hd: 0.80, max: 1.92, st: 0.09 }, sl: [1.0, 0.05], wl: 0.36, sit: { dh: 0.222, zo: 0.075 }, dead: { w: 0.06 }, tail: [0.75, 0.2], tw: 0.35 };
const bear = {
  plant: true, fold: 'sphinx', first: 'hind', lt: 1.15, toe: [0.06, 0.07], look: [1.35, 0.6], thr: 0.14, stepT: 0.46,
  gaits: [
    { to: 1.9, off: [0.15, 0.65, 0, 0.5], L: [0.74, 0.36], S: [[0.52, 0.12, 0.72], [0.52, 0.12, 0.74]], lift: [0.10, 0.075], kf: 0.95, eh: 0, trk: 0.62, drop: 0.02, b2: [0.010, 0.55, 0.010, 0.35], b1: [0, 0, 0, 0], fly: [0, 0], flx: [0, 0], rol: [0.05, 0.36], yaw: [0.05, 0.05], nt: 0.26, nb: [0.035, 0.1], ht: 0.02, eb: 0.05, tu: 0, bias: [0, 0.02] },
    { to: 3.8, off: [0.10, 0.60, 0, 0.5], L: [0.86, 0.32], S: [[0.5, 0.08, 0.76], [0.5, 0.08, 0.78]], lift: [0.15, 0.12], kf: 1.25, eh: 0, trk: 0.55, drop: 0.035, b2: [0.022, 0.52, 0.022, 0.42], b1: [0, 0, 0, 0], fly: [0, 0], flx: [0, 0], rol: [0.05, 0.32], yaw: [0.04, 0.05], nt: 0.24, nb: [0.03, 0.4], ht: 0.0, eb: 0.2, tu: 0, bias: [0, 0.04] },
    { to: 99, off: [0.46, 0.60, 0, 0.13], L: [1.15, 0.22], S: [[0.60, 0.010, 0.70], [0.68, 0.014, 0.84]], lift: [0.20, 0.20], kf: 1.45, eh: 0, trk: 0.6, drop: 0.07, b2: [0, 0, 0, 0], b1: [0.07, 0.28, 0.085, 0.62], fly: [0.0, 0.05], flx: [0.42, 0.93], rol: [0.045, 0.2], yaw: [0.03, 0], nt: 0.22, nb: [0, 0], ht: -0.05, eb: 0.6, tu: 0, bias: [0.05, 0.14] },
  ],
  down: { cd: 0.22, y: 0.13, hd: 0.72, max: 1.75, st: 0.05 }, sl: [0.7, 0.1], wl: 0.80, sit: { dh: 0.40, zo: 0.16 }, dead: { w: 0.235 }, tail: [0.2, 0.1], tw: 0.2,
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
const sized = (c, k, o = {}) => { const r = Math.sqrt(k), g1 = (g, i) => ({ ...g, to: g.to > 90 ? 99 : g.to * r, L: [g.L[0] * k, g.L[1] * r], S: g.S.map((a) => [a[0] * k, a[1] * r, a[2] * k]), lift: g.lift.map((v) => v * k), drop: g.drop * k, b2: [g.b2[0] * k, g.b2[1], g.b2[2] * k, g.b2[3]], b1: [g.b1[0] * k, g.b1[1], g.b1[2] * k, g.b1[3]], fly: g.fly.map((v) => v * k), bias: g.bias.map((v) => v * k), ...(o.g?.[i] || {}) }); const { g, ...rest } = o; void g; return { ...c, lt: c.lt * Math.sqrt(r), toe: c.toe.map((v) => v * k), thr: c.thr * k, stepT: c.stepT * Math.sqrt(r), wl: c.wl * k, sit: { dh: c.sit.dh * k, zo: c.sit.zo * k }, dead: { w: c.dead.w * k }, gaits: c.gaits.map(g1), down: { ...c.down }, ...rest }; };
const grizzly = sized(bear, 1.14, { dead: { w: 0.30 }, wl: 0.88 });
const moose = sized(deer, 1.95, { rack: [0.62, 0.42], look: [1.7, 0.6], dead: { w: 0.31 }, wl: 1.62, tail: [0.35, 0.15], g: [{ nt: 0.20, nb: [0.05, 0.1], lift: [0.24, 0.20] }, { nt: 0.02, lift: [0.36, 0.30], b2: [0.030, 0.44, 0.030, 0.44] }, { fly: [0.06, 0.03], nt: 0.12, flx: [0.18, 0.93], lift: [0.44, 0.44], b1: [0.10, 0.33, 0.11, 0.62] }] });
const caribou = sized(deer, 1.2, { rack: [0.62, 0.42], look: [1.8, 0.7], dead: { w: 0.215 }, wl: 0.98, tail: [1.5, 0.4], g: [{ nt: 0.34, nb: [0.05, 0.1] }, { nt: 0.10, tu: 0.3, lift: [0.27, 0.22] }, { fly: [0.05, 0.03], nt: 0.22, flx: [0.24, 0.93] }] });
const dingo = sized(wolf, 0.7, { dead: { w: 0.078 }, wl: 0.50, thr: 0.085, tail: [1.05, 0.30], g: [{ tu: 0.28, nt: 0.24 }, { tu: 0.55, nt: 0.24 }, { nt: 0.34 }] });
const porcupine = sized(beaver, 0.95, { look: [1.0, 0.45], dead: { w: 0.135 }, wl: 0.22, tail: [0.35, 0.10], g: [{ rol: [0.11, 0.34], yaw: [0.10, 0.05], lift: [0.040, 0.036] }] });
const pig = sized(deer, 0.67, { hook: true, rack: [0.24, 0.02], look: [0.95, 0.40], dead: { w: 0.148 }, wl: 0.60, tail: [0.9, 0.35], tw: 0.8, down: { cd: 0.10, y: 0.05, hd: 0.55, max: 1.3, st: 0.05 }, g: [{ nt: 0.05, nb: [0.035, 0.1], tu: 0 }, { nt: 0.02, tu: 0.25 }, { nt: 0.10, tu: 0.5, flx: [0.18, 0.93], fly: [0.05, 0.02] }] });
export const QUADS = { deer_buck: { ...deer, down: { ...deer.down } }, deer_doe: deer, wolf, fox, bear, hare, beaver, grizzly, moose, caribou, dingo, porcupine, pig };
const base = ['idle', 'graze', 'eat', 'drink', 'alert', 'sniff', 'sit', 'lie', 'sleep', 'hurt', 'dead', 'swim', 'shake', 'stalk'];
export const QUAD_ACTIONS = {
  deer_buck: [...base, 'stomp', 'call'], deer_doe: [...base, 'stomp', 'call'], bear: [...base, 'growl', 'bluff', 'rear', 'swipe', 'bite', 'call'], wolf: [...base, 'howl', 'growl', 'bluff', 'bite', 'swipe', 'call'], fox: [...base, 'growl', 'bite', 'call'], hare: [...base, 'rear', 'stomp', 'call'], beaver: [...base, 'rear', 'tailslap', 'bite', 'call'],
  grizzly: [...base, 'growl', 'bluff', 'rear', 'swipe', 'bite', 'call'], moose: [...base, 'stomp', 'bluff', 'swipe', 'call'], caribou: [...base, 'stomp', 'call'], dingo: [...base, 'howl', 'growl', 'bluff', 'bite', 'swipe', 'call'], porcupine: [...base, 'rear', 'bite', 'call'], pig: [...base, 'stomp', 'growl', 'bluff', 'swipe', 'bite', 'call'],
};
