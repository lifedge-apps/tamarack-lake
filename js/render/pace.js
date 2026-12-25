// Keeps the pictures coming evenly on phones and tablets. An Apple device only says "Apple GPU", whether it is eight years old or new, so the game finds out by itself what it is running on: by a short trial while it loads, and then by watching how it goes.
import { clamp } from '../util.js';
import { tuned } from '../settings.js';

// How long one picture takes here, in thousandths of a second: draws the lake behind the menu a few dozen times and waits for the last one. `draw` draws one picture.
export function trial(P, draw) {
  const gl = P.gl, px = new Uint8Array(4), wait = () => { P.r.setRenderTarget(null); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); }, round = () => { const t = performance.now(); for (let i = 0; i < 6; i++) draw(); wait(); return (performance.now() - t) / 6; };
  round(); let best = 1e9; const t0 = performance.now(); for (let i = 0; i < 8 && (i < 3 || performance.now() - t0 < 260); i++) best = Math.min(best, round()); return best; // the first round wakes the chip up
}
// What to make of that number. COST = what a level takes, compared with "medium"; HARD = how much heavier the thickest forest is than the lake behind the menu. A third of the time stays free, so that the device keeps cool and heavy moments fit in.
export const COST = { low: 0.8, medium: 1, high: 1.9 }, HARD = 1.3, ROOM = { 60: 11.5, 30: 23 };
const holds = (ms, level, hz) => ms * HARD * (COST[level] || 1.4) < ROOM[hz];
export function advise(ms) { for (const [preset, hz] of [['high', 60], ['medium', 60], ['medium', 30]]) if (holds(ms, preset, hz)) return { preset, hz }; return { preset: 'low', hz: 30 }; } // rather a good picture at an even 30 than a poor one at 60; who prefers it the other way round picks "Smooth"
// Every start tries again and keeps the best number so far, because a phone that was busy with something else the first time deserves better. A level that failed while playing is left alone for three days.
export function judge(S, ms) { if (!COST[S.preset]) return; const T = S.tuned || {}, best = Math.min(ms / COST[S.preset], T.ms || 1e9), a = advise(best), keep = Date.now() - T.fell < 2.6e8 || (T.preset === a.preset && T.hz); S.tuned = tuned({ ...(keep ? T : { preset: a.preset, hz: a.hz, step: 0 }), ms: Math.round(best * 10) / 10 }); if (S.auto && S.tuned.preset !== S.preset) S.preset_(S.tuned.preset); S.save(); }

const STEPS = [1, 0.9, 0.81, 0.73, 0.66], WIDE = 3; // resolution, in steps too small to notice; and how far down it goes before 60 pictures a second become 30
export class Pace {
  constructor() { this.clock = () => performance.now(); this.hz = 60; this.refresh = 1000 / 60; this.gaps = []; this.at = 0; this.drawn = -1e9; this.idle = false; this.fps = 60; this.step = 0; this.begin({ pace: 0, preset: 'medium' }); }
  begin(S) { const T = S.auto ? S.tuned : S.hand, mine = T && T.preset === S.preset, ms = S.tuned?.ms; this.asked = S.pace; this.hz = S.pace || (mine ? T.hz : !ms || holds(ms, S.preset, 60) ? 60 : 30); this.step = mine ? clamp(T.step || 0, 0, STEPS.length - 1) : 0; S.dyn = STEPS[this.step]; this.wait = 2; this.bad = this.calm = 0; this.hold = 20; this.rose = 1e9; this.free = this.late = this.seen = this.did = this.rest = 0; this.clear(); }
  clear() { this.n = this.miss = this.sum = 0; this.busy = []; }
  // Is it time for the next picture? Screens refresh 60, 90 or 120 times a second; every second or every fourth refresh gets one, always the same number apart.
  due(now, hz = this.hz) {
    const g = now - this.at; this.at = now; if (this.idle && g > 3 && g < 60) { const L = this.gaps; L.push(g); if (L.length >= 24) { L.sort((a, b) => a - b); this.refresh = clamp(L[7], 6.5, 34); L.length = 0; } } // only a refresh without a picture tells how fast the screen really is
    this.peek(); const every = this.every = Math.max(1, Math.round(1000 / hz / this.refresh)), due = now - this.drawn >= (every - 0.5) * this.refresh; if (due) { this.drawn = now; this.did++; } else this.rest++; this.idle = !due; return due;
  }
  mark(gl, busy = 0) { if (this.flag || this.n % 4) return; this.gl = gl; this.flag = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush(); this.beats = 0; const want = 1000 / this.hz; this.slow = false; this.set = this.clock(); this.grace = want - Math.min(busy, want / 2) - 1; } // behind every fourth picture a flag, to see when the chip has reached it. Late is a picture that is not finished when the next one should have been, however long the processor took over it before
  peek() { const gl = this.gl, f = this.flag; if (!f) return; this.beats++; if (gl.getSyncParameter(f, gl.SYNC_STATUS) !== gl.SIGNALED) { if (this.clock() - this.set >= this.grace) this.slow = true; if (this.beats < 6) return; } this.seen++; if (this.beats * this.refresh < 1000 / 60 + 3) this.free++; if (this.slow) this.late++; gl.deleteSync(f); this.flag = null; }
  // After every picture: how long since the one before, and how long the processor worked on it.
  done(sec, busy, S, change) {
    const ms = sec * 1000; if (ms > 250) return this.clear(); // a card was open, or a new place was laid out
    const want = Math.max(1000 / this.hz, this.refresh); this.n++; this.sum += ms; this.busy.push(busy); if (ms > want + Math.min(want, this.refresh) * 0.5) this.miss++; if (this.sum < 1500) return;
    const miss = this.miss / this.n, L = this.busy.sort((a, b) => a - b), cpu = L[L.length >> 1], span = this.sum / 1000; this.fps = 1000 * this.n / this.sum; this.clear(); this.rose += span; if (this.wait > 0) { this.wait--; return; }
    if (miss > 0.12) { this.calm = 0; if (++this.bad >= 2 || miss > 0.45) { this.bad = 0; this.down(miss, cpu > want * 0.75 && this.late <= this.seen * 0.5, S, change); } } else { this.bad = 0; this.calm = miss < 0.03 ? this.calm + span : 0; if (this.calm > this.hold) { this.calm = 0; this.up(S, change); } }
  }
  to(S, change, step, hz = this.hz, more) { this.step = clamp(step, 0, STEPS.length - 1); this.hz = hz; this.wait = 1; this.free = this.late = this.seen = this.did = this.rest = 0; S.dyn = STEPS[this.step]; const now = { ...more, preset: S.preset, hz, step: this.step }; if (S.auto) S.tuned = tuned({ ...S.tuned, ...now }); else S.hand = now; S.save(); change(); } // what was found out for a level you picked yourself says nothing about the automatic one
  down(miss, tight, S, change) { // tight = it is the processor that comes late, not the graphics chip, and fewer dots would not help it
    if (this.rose < 15) this.hold = Math.min(600, this.hold * 4); this.rose = 1e9; // the last step up was one too many: wait much longer before the next try
    if (this.hz === 60 && S.pace !== 60 && (tight || this.step >= WIDE)) return this.to(S, change, 0, 30);
    if (!tight && this.step < STEPS.length - 1) return this.to(S, change, this.step + (miss > 0.5 ? 2 : 1));
    if (S.auto && S.preset !== 'low') { S.preset_(S.preset === 'high' ? 'medium' : 'low'); this.to(S, change, 0, this.hz, { fell: Date.now() }); }
  }
  up(S, change) { // only when the chip has been done in good time all along
    const { seen, free, late, did, rest } = this; this.free = this.late = this.seen = this.did = this.rest = 0; if (seen < 40 || late > seen * 0.1) return;
    if (this.step > 0) { this.rose = 0; return this.to(S, change, this.step - 1); }
    if (this.hz === 30 && !S.pace && rest > did * 0.9 && free > seen * 0.98 && (!S.tuned?.ms || holds(S.tuned.ms, S.preset, 60))) { this.rose = 0; this.to(S, change, 0, 60); }
  }
}
