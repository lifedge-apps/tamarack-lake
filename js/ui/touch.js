// Thumbs in place of a keyboard and mouse. The left one walks, the right one looks, and the buttons that appear
// are only the ones that do something right now. Everything here works with several fingers down at once.
import { h, fill, put, icon, setIcon } from './dom.js';
import { clamp, smooth } from '../util.js';
import { PHONE } from '../device.js';

const VERB = { axe: 'Chop', hatchet: 'Chop', saw: 'Saw', knife: 'Cut', spear: 'Stab', bottle: 'Drink', bearspray: 'Spray', stone: 'Throw' };
const R = 50; // how far the stick travels, in CSS pixels
export class Touch {
  constructor(ui, api) { // api: { canvas, free, turn, press, alt, tap, act, pause }
    this.ui = ui; this.api = api; this.on = false; this.st = null; this.looks = new Map(); this.duck = false; this.jumpT = 0; this.sig = ''; this.t = 0;
    const B = (cls, ic, name, down, up, look) => this.button(cls, ic, name, down, up, look); const $ = (this.el = {}); const g = () => ui.game;
    $.base = h('div', { class: 'stick' }, h('i'), h('b'));
    $.main = B('main', 'hand', 'Use', () => { this.live = this.now?.main; const m = this.live; if (!m) return; if (m.act) m.act(); else api.press(true); }, () => { if (this.live && !this.live.act) api.press(false); this.live = null; }, true);
    $.alt = B('alt', 'close', 'Second use', () => this.now?.alt?.act());
    $.third = B('third', 'turn', 'Turn', () => this.now?.third?.act());
    $.jump = B('jump', 'up', 'Jump', () => { this.jumpT = 0.12; });
    $.duck = B('duck', 'down', 'Crouch', () => { this.duck = !this.duck; $.duck.classList.toggle('lit', this.duck); });
    $.lamp = B('lamp', 'lamp', 'Light', () => g()?.toggleLamp());
    $.top = h('div', { class: 'ttop' }, B('ask', 'help', 'What now?', null, () => api.act('ask')), B('rest', 'rest', 'Rest or sleep', null, () => api.act('rest')), B('view', 'eye', 'See him, or look through his eyes', null, () => api.act('view')), $.plan = B('plan', 'cal', 'Plan the days', null, () => api.act('plan')), B('pack', 'pack', 'Pack', null, () => api.act('pack')));
    $.pause = B('pausebtn', 'pause', 'Pause', null, () => api.pause());
    this.root = h('div', { class: 'thumbs' }, $.base, $.main, $.alt, $.third, $.jump, $.duck, $.lamp, $.top, $.pause); ui.hud.root.append(this.root); this.rest();
    const c = api.canvas; c.addEventListener('pointerdown', (e) => this.down(e)); c.addEventListener('pointermove', (e) => this.move(e)); for (const n of ['pointerup', 'pointercancel']) c.addEventListener(n, (e) => this.up(e, n === 'pointercancel'));
    c.addEventListener('touchstart', (e) => { if (e.cancelable) e.preventDefault(); }, { passive: false }); // no ghost clicks, no magnifier
    for (const n of ['pointerdown', 'pointerup', 'pointercancel']) window.addEventListener(n, (e) => { if (e.pointerType === 'touch') { this.seen = performance.now(); this.set(true); } }, true);
    window.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse' && this.on && performance.now() - (this.seen || 0) > 1500 && Math.abs(e.movementX) + Math.abs(e.movementY) > 6 && !/[?&]touch\b/.test(location.search)) this.set(false); }, true);
    for (const n of ['gesturestart', 'dblclick']) document.addEventListener(n, (e) => { if (this.on) e.preventDefault(); }, { passive: false });
    window.addEventListener('keydown', () => document.documentElement.classList.add('keyed'), true); window.addEventListener('pointerdown', () => document.documentElement.classList.remove('keyed'), true);
    if (PHONE) this.set(true);
  }
  set(on) { if (on === this.on) return; this.on = on; document.documentElement.classList.toggle('touch', on); this.drop(); this.ui.hud.tsig = ''; this.ui.hud.place(on); this.sig = ''; this.api.changed?.(on); }
  ghost() { return performance.now() - (this.seen ?? -1e4) < 900; } // the mouse events browsers make up after a tap
  lefty(v) { this.left = !!v; this.root.classList.toggle('lefty', !!v); document.documentElement.classList.toggle('lefty', !!v); this.rest(); }
  button(cls, ic, name, down, up, look) {
    const e = h('button', { class: 'tb ' + cls, 'aria-label': name, tabIndex: -1, 'data-quiet': '1' }, icon(ic), h('span')); let id = null;
    e.addEventListener('pointerdown', (v) => { v.preventDefault(); v.stopPropagation(); if (id !== null || !this.api.free()) return; id = v.pointerId; try { e.setPointerCapture(id); } catch { /* the finger is already gone */ } e.classList.add('down'); if (look) this.looks.set(id, { x: v.clientX, y: v.clientY, t: performance.now(), far: 99 }); down?.(); });
    if (look) e.addEventListener('pointermove', (v) => this.move(v));
    const end = (v, off) => { if (v.pointerId !== id) return; id = null; e.classList.remove('down'); this.looks.delete(v.pointerId); if (off && !look) return; const r = e.getBoundingClientRect(); if (look || (v.clientX > r.left - 18 && v.clientX < r.right + 18 && v.clientY > r.top - 18 && v.clientY < r.bottom + 18)) up?.(); };
    e.addEventListener('pointerup', (v) => end(v)); e.addEventListener('pointercancel', (v) => end(v, true)); e.addEventListener('click', (v) => { v.preventDefault(); if (v.detail === 0) { down?.(); up?.(); } }); return e;
  }
  // ---- fingers on the picture ----
  down(e) {
    if (e.pointerType === 'mouse') return; e.preventDefault(); if (!this.api.free()) return; try { this.api.canvas.setPointerCapture(e.pointerId); } catch { /* the finger is already gone */ }
    const w = innerWidth, x = this.left ? w - e.clientX : e.clientX; if (!this.st && x < w * 0.44 && e.clientY > innerHeight * 0.30) { this.st = { id: e.pointerId, x0: e.clientX, y0: e.clientY, dx: 0, dy: 0, t: e.timeStamp, far: 0 }; this.place(e.clientX, e.clientY, 0, 0); this.el.base.classList.add('on'); return; }
    this.looks.set(e.pointerId, { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, t: e.timeStamp, at: e.timeStamp, far: 0 }); // the finger's own clock: a slow frame must not turn a tap into a long press
  }
  move(e) {
    const s = this.st; if (s && e.pointerId === s.id) { let dx = e.clientX - s.x0, dy = e.clientY - s.y0; const l = Math.hypot(dx, dy); s.far = Math.max(s.far, l); if (l > R * 1.9) { const k = 1 - R * 1.9 / l; s.x0 += dx * k; s.y0 += dy * k; dx = e.clientX - s.x0; dy = e.clientY - s.y0; } s.dx = dx; s.dy = dy; this.place(s.x0, s.y0, dx, dy); return; } // the ring follows a thumb that wanders
    const q = this.looks.get(e.pointerId); if (!q) return; const now = e.timeStamp, dx = e.clientX - q.x, dy = e.clientY - q.y, d = Math.hypot(dx, dy); if (!d) return; q.x = e.clientX; q.y = e.clientY; q.far = Math.max(q.far, Math.hypot(q.x - (q.x0 ?? 1e4), q.y - (q.y0 ?? 1e4))); const v = d / Math.max(4, now - (q.at || now - 16)); q.at = now; if (q.far < 5) return;
    const k = 2286 / Math.max(innerWidth, innerHeight) * (0.72 + 0.62 * smooth(0.1, 1.3, v)); this.api.turn(dx * k, dy * k); // slow drags aim finely, quick ones turn you round
  }
  up(e, off) {
    const s = this.st; if (s && e.pointerId === s.id) { this.st = null; this.el.base.classList.remove('on', 'run'); this.rest(); if (!off && s.far < 12 && e.timeStamp - s.t < 340) this.api.tap(e.clientX, e.clientY); return; }
    const q = this.looks.get(e.pointerId); if (!q) return; this.looks.delete(e.pointerId); if (!off && q.far < 12 && e.timeStamp - q.t < 480 && this.api.free()) this.api.tap(e.clientX, e.clientY);
  }
  place(x, y, dx, dy) { const b = this.el.base, l = Math.hypot(dx, dy), k = l > R ? R / l : 1; b.style.transform = `translate(${x}px, ${y}px)`; b.lastChild.style.transform = `translate(${dx * k}px, ${dy * k}px)`; }
  rest() { const b = this.el.base; b.style.transform = ''; b.lastChild.style.transform = ''; }
  drop() { this.st = null; this.looks.clear(); this.duck = false; this.el.duck.classList.remove('lit'); this.el.base.classList.remove('on', 'run'); this.rest(); if (this.live && !this.live.act) this.api.press(false); this.live = null; for (const b of this.root.querySelectorAll('.down')) b.classList.remove('down'); }
  mix(I, dt) { // add the thumbs to what the keys say
    const s = this.st; if (s) { const l = Math.hypot(s.dx, s.dy) / R; if (l > 0.14) { const m = Math.min(1, (l - 0.14) / 0.72), a = Math.atan2(s.dx, -s.dy); I.x = Math.sin(a) * m; I.z = Math.cos(a) * m; I.run = l > 1.28 && I.z > 0.55; if (I.run && this.duck) { this.duck = false; this.el.duck.classList.remove('lit'); } } this.el.base.classList.toggle('run', I.run); }
    if (this.jumpT > 0) { this.jumpT -= dt; I.jump = true; } I.duck = I.duck || this.duck; return I;
  }
  // ---- which buttons are there ----
  season(on) { this.el.plan.style.display = on ? '' : 'none'; }
  news(n) { this.root.querySelector('.tb.pack').classList.toggle('news', n > 0); } // a new page is waiting in the pack
  update(dt, g) {
    if (!this.on) return; this.t -= dt; if (this.t > 0) return; this.t = 0.06; const r = g.hands.want.r, F = g.fishing, G = g.builds.ghost, wk = g.working, T = g.target; let main = null, alt = null, third = null;
    if (G) { main = { ic: 'check', t: 'Place', off: !G.ok }; alt = { ic: 'close', t: 'Cancel', act: () => g.builds.cancel() }; third = { ic: 'turn', t: 'Turn', act: () => { G.turn += Math.PI / 8; } }; }
    else if (wk) main = { ic: 'close', t: 'Stop', act: () => g.stopWork() };
    else if (r === 'rod') { const s = F.s; main = { pic: r, t: { idle: 'Cast', charge: 'Let go', wait: 'Reel', bite: 'Strike', fight: 'Reel' }[s] || '', hot: s === 'bite' }; alt = F.out ? { ic: 'down', t: 'Bring in', act: () => this.api.alt() } : s === 'idle' ? { ic: 'turn', t: 'Bait', act: () => F.cycleBait() } : null; }
    else if (r === 'bow') { main = { pic: r, t: g.bow?.drawn ? 'Let go' : 'Draw' }; if (g.bow?.drawn) alt = { ic: 'close', t: 'Ease', act: () => this.api.alt() }; }
    else if (r === 'spear') { main = { pic: r, t: 'Stab' }; alt = { ic: 'throw', t: 'Throw', act: () => this.api.alt() }; }
    else if (r === 'torch') { main = { pic: r, t: g.torchLit ? 'Wave' : 'Light' }; if (g.torchLit) alt = { ic: 'close', t: 'Put out', act: () => g.lightTorch() }; }
    else if (r === 'stone' && (g.skim.ahead || g.skim.busy)) main = { pic: r, t: g.skim.s === 'swing' ? 'Let go' : 'Skip', hot: g.skim.s === 'swing' };
    else if (r && VERB[r]) main = { pic: r, t: VERB[r] };
    else if (T?.opts?.length) main = { ic: 'hand', t: 'Use', act: () => g.interact() };
    if (g.player.inCanoe && r !== 'rod' && !G && !wk && r !== 'bow') { main = T?.opts?.length ? { ic: 'hand', t: 'Use', act: () => g.interact() } : null; alt = null; }
    this.now = { main, alt, third }; const lamp = g.leftWant || g.inv.has('flashlight') || g.inv.has('lantern'), k = (b) => (b ? (b.pic || b.ic) + b.t + (b.off ? 'x' : '') + (b.hot ? 'h' : '') : '-'), sig = [k(main), k(alt), k(third), !!lamp, g.lampOn, !!g.player.inCanoe].join('|'); if (sig === this.sig) return; this.sig = sig; const $ = this.el;
    const put_ = (e, b) => { e.classList.toggle('gone', !b); if (!b) return; const want = b.pic || b.ic; if (e._f !== want) { e._f = want; e.firstChild.replaceWith(b.pic ? this.ui.pic(b.pic) : icon(b.ic)); } put(e.lastChild, b.t); e.setAttribute('aria-label', b.t); e.classList.toggle('dim', !!b.off); e.classList.toggle('hot', !!b.hot); };
    put_($.main, main); put_($.alt, alt); put_($.third, third); $.lamp.classList.toggle('gone', !lamp); $.lamp.classList.toggle('lit', !!g.lampOn); const afloat = !!g.player.inCanoe; $.jump.classList.toggle('gone', afloat); $.duck.classList.toggle('gone', afloat);
  }
}
