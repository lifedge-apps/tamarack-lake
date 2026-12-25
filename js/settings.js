// Graphics presets, everything the player can change, and a first guess at what this machine can do.
import { applyQuality } from './render/globals.js';
import { Saves } from './game/save.js';
import { clamp } from './util.js';
import { PHONE } from './device.js';

// Each preset only sets the graphics options. Changing one of them by hand turns the preset into "custom".
// lite = the short way round in the shaders, grain = how sharp the ground stays at a slant, out = dots on the screen in millions (phones), detail = fur, hair and other small parts on animals and people: 0 none, 1 a few, 2 all
export const PRESETS = {
  low:    { scale: 0.65, crisp: false, shadows: 'low',    aa: 0, cover: 0.4, trees: 0.7,  water: 'low',    ao: false, fog: 'low',    bloom: true, lite: 0, grain: 6, out: 0, detail: 1 },
  medium: { scale: 0.8,  crisp: false, shadows: 'medium', aa: 0, cover: 0.65, trees: 0.85, water: 'medium', ao: true,  fog: 'medium', bloom: true, lite: 0, grain: 6, out: 0, detail: 1 },
  high:   { scale: 1,    crisp: true,  shadows: 'high',   aa: 4, cover: 1,   trees: 1,    water: 'high',   ao: true,  fog: 'high',   bloom: true, lite: 0, grain: 6, out: 0, detail: 2 },
  ultra:  { scale: 1.25, crisp: true,  shadows: 'ultra',  aa: 4, cover: 1.4, trees: 1.3,  water: 'high',   ao: true,  fog: 'ultra',  bloom: true, lite: 0, grain: 6, out: 0, detail: 2 },
};
// On a phone or tablet the names stand for much less work. The two lower levels share every shader, so that stepping between them is quick.
if (PHONE) {
  delete PRESETS.ultra; Object.assign(PRESETS.low, { scale: 0.62, shadows: 'low', cover: 0.35, trees: 0.6, lite: 1, grain: 2, out: 1.7, detail: 0 });
  Object.assign(PRESETS.medium, { scale: 0.75, shadows: 'low', cover: 0.5, trees: 0.7, water: 'low', ao: false, fog: 'low', lite: 1, grain: 2, out: 2, detail: 1 });
  Object.assign(PRESETS.high,   { scale: 0.95, shadows: 'medium', cover: 0.75, trees: 0.9, water: 'medium', aa: 0, crisp: false, fog: 'medium', grain: 4, out: 2.8 });
}
// What the settings page offers, with a line about each.
export const LEVELS = PHONE ? [['auto', 'Automatic', 'The game tests your device and picks the best look it can hold steady.'], ['low', 'Smooth', 'The lightest picture. Best for an older iPad or phone, and easy on the battery.'], ['medium', 'Balanced', 'Good detail at a steady pace.'], ['high', 'Beautiful', 'The sharpest picture and the thickest grass. For a newer, faster device. It may run warm.']]
  : [['low', 'Low', 'For older computers and long battery life.'], ['medium', 'Medium', 'Good detail on most laptops.'], ['high', 'High', 'Fine edges, soft shadows and clear reflections.'], ['ultra', 'Ultra', 'Everything the game can draw. For a strong graphics card.']];
const SHADOW = {
  low:    { shadow: 1024, shadowEvery: 3, shadowR: 46, spot: 512,  PCF: 4, FARSHADOW: 0, SPOTSHADOW: 0 },
  medium: { shadow: 2048, shadowEvery: 3, shadowR: 54, spot: 512,  PCF: 6, FARSHADOW: 1, SPOTSHADOW: 0 },
  high:   { shadow: 2048, shadowEvery: 2, shadowR: 58, spot: 1024, PCF: 8, FARSHADOW: 1, SPOTSHADOW: 1 },
  ultra:  { shadow: 4096, shadowEvery: 1, shadowR: 66, spot: 1024, PCF: 12, FARSHADOW: 1, SPOTSHADOW: 1 },
};
const FOG = { off: 0, low: 6, medium: 9, high: 14, ultra: 22 }, WATER = { low: 0.25, medium: 0.4, high: 0.55 };

export const DEFAULTS = {
  preset: null, auto: false, pace: 0, hold60: true, fps: false, fov: 66, sens: 1, invert: false, bob: 0.8, bright: 0,
  master: 0.85, ambience: 0.9, effects: 0.95, music: 0.6, captions: false, softFlash: false,
  outside: true, follow: false, toldView: false, units: 'us', advice: 'full', goals: true, compass: true, minimap: true, size: 1, crouchHold: false, lefty: false,
};

const TUNED = 1; // one more whenever a level costs clearly more or less than before: every phone is then tried out again
export class Settings {
  constructor() {
    const s = Saves.settings(); Object.assign(this, DEFAULTS, PRESETS.medium, s); this.known = !!s.preset; if (PHONE && s.auto === undefined && s.preset !== 'custom') this.auto = true; if (this.tuned && this.tuned.v !== TUNED) delete this.tuned;
    if (this.preset && this.preset !== 'custom') this.preset_(PRESETS[this.preset] ? this.preset : 'high'); // what a level means gets better from one version to the next
  }
  save() { const o = {}; for (const k in this) if (k !== 'known' && k !== 'dyn' && k !== 'guess') o[k] = this[k]; Saves.settings(o); }
  preset_(name) { Object.assign(this, PRESETS[name]); this.preset = name; }
  reset() { const p = this.guess || 'medium'; Object.assign(this, DEFAULTS); this.auto = PHONE; this.preset_(PHONE ? this.tuned?.preset || p : p); }
}

// The name of the graphics chip is a good first guess. A short timing run after loading corrects it.
export function guessPreset(gl) {
  let n = ''; try { const e = gl.getExtension('WEBGL_debug_renderer_info'); n = String(gl.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : gl.RENDERER)); } catch { /* the browser keeps it private */ }
  const s = n.toLowerCase(); let p = 'medium';
  if (/swiftshader|llvmpipe|software|basic render/.test(s)) p = 'low'; else if (/rtx|rx 6[6-9]|rx 7|rx 9|m[1-9] (pro|max|ultra)|arc a7|gtx 1080|radeon pro (5700|vega|w)/.test(s)) p = 'ultra'; else if (/gtx|rx [45]\d\d|radeon pro (5[3-6]|4)|apple m\d|apple gpu|quadro|geforce/.test(s)) p = 'high'; else if (/intel|uhd|iris|hd graphics|mali|adreno|vega \d\b/.test(s)) p = /iris xe|iris plus|arc/.test(s) ? 'medium' : 'low';
  if (PHONE) p = /apple|adreno \(tm\) [78]\d\d|xclipse|immortalis|mali-g7[1-9]\d|tegra/.test(s) ? 'medium' : 'low';
  return { name: n, preset: p };
}

export const tuned = (o) => ({ v: TUNED, ...o });
// For whatever grows fur or fine parts: DETAIL is 0 for none, 1 for a few, 2 for all of it. onDetail(f) calls f with the number now and again each time it changes; what comes back ends that.
export let DETAIL = 2; export { DETAIL as FINE }; /* the coats ask for it by that name */ const heard = new Set(); export const onDetail = (f) => { heard.add(f); f(DETAIL); return () => heard.delete(f); };
const setDetail = (n) => { if (n !== DETAIL) { DETAIL = n; for (const f of heard) f(n); } };

// Push the current choices into the renderer. `world` may still be loading the first time.
const last = {};
export function applyGraphics(S, P, W) {
  if (W !== last.w) { last.w = W; last.c = last.t = last.r = last.g = undefined; } // a new place has been laid out and knows none of this yet
  const sh = SHADOW[S.shadows] || SHADOW.medium, thin = PHONE ? 0.5 + 0.5 * (S.dyn || 1) : 1, o = { up: S.crisp ? 1 : 0, scale: clamp(S.scale * (S.dyn || 1), 0.35, 1.5), msaa: S.aa, ao: S.ao ? 1 : 0, vol: FOG[S.fog] ?? 9, bloom: S.bloom ? 1 : 0, refl: WATER[S.water] || 0.4, shadow: sh.shadow, shadowEvery: sh.shadowEvery, shadowR: sh.shadowR, spot: sh.spot, far: sh.FARSHADOW, reflEvery: S.lite ? 2 : 1, lean: (S.out || 0) * 1e6 };
  setDetail(P.detail = S.detail ?? 2); const a = JSON.stringify(o), q = { PCF: sh.PCF, FARSHADOW: sh.FARSHADOW, SPOTSHADOW: sh.SPOTSHADOW, LAYERS: S.preset === 'low' || S.lite ? 2 : 3, A2C: S.aa ? 1 : 0, LITE: S.lite ? 1 : 0 }, b = JSON.stringify(q);
  if (a !== last.a) { last.a = a; P.configure(o); } if (b !== last.b) { last.b = b; applyQuality(q); }
  if (W?.terrain && last.g !== (S.grain || 6)) { last.g = S.grain || 6; W.terrain.setAniso(last.g); }
  if (W?.cover && last.c !== S.cover) { last.c = S.cover; W.cover.setDensity(S.cover); W.cover.lx = 1e9; } if (W?.cover) W.cover.reach = thin; if (W?.forest && last.r !== S.trees * thin) { last.r = S.trees * thin; W.forest.setRange(last.r); } if (W?.forest && last.t !== S.trees) { last.t = S.trees; W.scatter.k = 0.55 + 0.45 * S.trees; W.scatter.lx = 1e9; W.air.k = S.preset === 'low' ? 0.7 : 1; }
}

// Holds the frame rate by nudging the resolution, slowly and in steps you will not notice.
export class Governor {
  constructor() { this.t = 0; this.n = 0; this.wait = 3; this.ceil = 1; this.up = 0; this.fps = 60; this.goal = PHONE ? 22.5 : 18.6; this.capped = false; this.same = 0; this.was = null; }
  frame(sec, S, change) {
    if (sec > 0.25) { this.t = this.n = 0; return; } this.t += sec; this.n++; if (this.t < 0.8) return; const ms = this.t / this.n * 1000; this.fps = 1000 / ms; this.t = this.n = 0; if (!S.hold60) { if (S.dyn && S.dyn !== 1) { S.dyn = 1; change(); } return; } if (this.wait > 0) { this.wait--; return; }
    const d = S.dyn || 1, goal = this.capped ? 40 : this.goal;
    if (ms > goal && ms > 31.5 && ms < 35.5 && this.was && this.was.d > d + 0.01 && Math.abs(ms - this.was.ms) < 0.9) { if (++this.same >= 2) { this.capped = true; this.same = 0; S.dyn = 1; this.ceil = 1; this.wait = 2; change(); return; } } else this.same = 0; // fewer pixels changed nothing: a battery saver is holding the screen at 30
    this.was = { d, ms }; if (ms > goal && d > 0.6) { this.ceil = d; S.dyn = Math.max(0.6, d * clamp(Math.sqrt((goal - 2.2) / ms), 0.82, 0.95)); this.wait = 2; this.up = 0; change(); } else if (ms < 17.2 && d < 1) { this.up++; const next = Math.min(1, d * 1.07); if (this.up > (next >= this.ceil ? 40 : 8)) { this.up = 0; S.dyn = next; this.wait = 2; change(); } } else this.up = 0;
  }
}
