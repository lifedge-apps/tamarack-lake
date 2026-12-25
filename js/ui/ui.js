// The front of the game: units and wording, the screens that open over the world, and the calls the game makes to it.
import { h, add, fill, put, icon, key, walk, words } from './dom.js';
import { Hud } from './hud.js';
import { MapView, drawSheet, contourPattern } from './map.js';
import { PANELS, TABS } from './panels.js';
import { Menus } from './menus.js';
import { ITEMS, name } from '../game/items.js';
import { spec } from '../game/build.js';
import { DIFF, SKILLS } from '../game/survival.js';
import { SeasonUI } from './season-ui.js';
import { AskUI } from './ask-ui.js';
import { GuideUI } from './guide-ui.js';
import { LAST } from '../game/season-core.js';
import { W as Here } from '../world/worlds/index.js';
import { clamp } from '../util.js';

const DEATH = { cold: ['The cold took you', 'A fire, dry clothes and something under you at night would have been enough.'], thirst: ['You died of thirst', 'The lake was right there. Boil a bottle, or walk up to the spring.'], hunger: ['You starved', 'Fish at dawn and dusk. Set snares early and dry what you catch.'], 'blood loss': ['You bled to death', 'A strip of cloth or a wad of moss would have closed it.'], poison: ['The mushrooms were wrong', 'White cap, ring and cup: leave it. Charcoal from a dead fire buys time.'], sickness: ['Your body gave out', 'Boil lake water. Cook fish and meat all the way through.'], 'a fall': ['You did not survive the fall', 'The ledges on the north ridge are higher than they look.'], 'a black bear': ['A black bear killed you', 'Back away slowly. Do not carry raw fish through the barrens.'], wolves: ['The wolves pulled you down', 'Fire turns them. Running does not.'], burns: ['You burned', 'Give a fire that size some room.'], drowning: ['You drowned', 'A life jacket keeps your head up when the cold takes your arms.'], 'a falling tree': ['A tree came down on you', 'It falls the way you are swinging. Stand to the side.'] };

export class UI {
  constructor(root, set, host) {
    this.set = set; words.metric = () => this.metric; this.host = host; this.game = null; this.cur = null; this.tab = 'pack'; this.sheet = null; this.audio = null; this.pages = {};
    this.map = new MapView(this); this.hud = new Hud(this); this.layer = h('div', { id: 'layer' }); this.over = h('div', { id: 'over' }); this.menuRoot = h('div', { id: 'menu' }); add(root, this.hud.root, this.layer, this.over, this.menuRoot); this.menus = new Menus(this, this.menuRoot);
    this.layer.addEventListener('pointerdown', (e) => { this.press = true; if (e.target === this.layer && !this.cur?.fixed) this.closePanels(); }); // nothing is redrawn under a finger that is still down
    for (const n of ['pointerup', 'pointercancel']) window.addEventListener(n, () => setTimeout(() => { this.press = false; }));
    root.addEventListener('pointerover', (e) => { const b = e.target.closest?.('button'); if (b && b !== this.lastB) { this.lastB = b; if (!b.disabled) this.audio?.ui('hover'); } else if (!b) this.lastB = null; });
    root.addEventListener('click', (e) => { const b = e.target.closest?.('button'); if (b && !b.dataset.quiet) this.audio?.ui('click'); }, true);
  }
  // ---- words and numbers ----
  get metric() { return this.set.units === 'metric'; }
  temp(v, dec = 0, isF = false) { const c = isF ? (v - 32) / 1.8 : v, q = this.metric ? c : c * 1.8 + 32; return q.toFixed(dec) + '°' + (dec ? '' : this.metric ? 'C' : 'F'); }
  weight(kg) { return this.metric ? (kg < 1 ? Math.round(kg * 1000) + ' g' : kg.toFixed(1) + ' kg') : kg < 0.45 ? (kg * 35.274).toFixed(kg < 0.1 ? 1 : 0) + ' oz' : (kg * 2.20462).toFixed(1) + ' lb'; }
  vol(l) { return this.metric ? (l < 1 ? Math.round(l * 1000) + ' ml' : l.toFixed(1) + ' l') : l < 0.95 ? Math.round(l * 33.814) + ' fl oz' : (l * 1.05669).toFixed(1) + ' qt'; }
  dist(m) { return this.metric ? (m < 1000 ? Math.round(m) + ' m' : (m / 1000).toFixed(1) + ' km') : m < 305 ? Math.round(m * 1.09361) + ' yd' : (m / 1609.34).toFixed(1) + ' mi'; }
  dur(hours) { let m = Math.max(0, Math.round(hours * 60)); if (m < 60) return m + ' min'; if (m < 600) m = Math.round(m / 5) * 5; return m < 600 && m % 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : Math.round(m / 60) + ' h'; }
  clock(x) { const m = Math.floor(((x % 24) + 24) % 24 * 60), H = Math.floor(m / 60), M = String(m % 60).padStart(2, '0'); return this.metric ? `${H}:${M}` : `${H % 12 || 12}:${M} ${H < 12 ? 'AM' : 'PM'}`; }
  ago(hours) { return hours < 0.05 ? 'a moment ago' : this.dur(hours) + ' ago'; }
  when(t) { return `Day ${Math.floor(t / 24) + 1}, ${this.clock(t % 24)}`; }
  plain(t) { return this.touch?.on ? t.replace(/ ?Press [A-Z0-9]+\b[^.]*\./g, '').trim() : t; } // no key names where there are no keys
  buildName(id) { return spec(id)?.n || id; }
  nameOf(id) { return name(id).toLowerCase(); }
  pic(id, cls = '') { const k = this.atlas?.at[id]; return h('span', { class: 'ico ' + cls, style: k ? `background-position:${k[0]}% ${k[1]}%` : 'opacity:0' }); }
  setAtlas(a) { this.atlas = a; document.documentElement.style.setProperty('--atlas', `url(${a.url})`); document.documentElement.style.setProperty('--atlas-size', a.n * 100 + '%'); }
  prepare(land) { this.sheet = drawSheet(land); const c = contourPattern(land); document.documentElement.style.setProperty('--contours', `url(${c.toDataURL()})`); }
  // ---- playing ----
  start(game) { this.pens(); this.gp = null; this.jpage = null; this.hud.root.classList.remove('asleep', 'outside'); this.game = game; this.end = false; this.sl = null; this.blurT = 0; this.host.canvas.style.filter = ''; this.hud.reset(); this.map.way = null; this.map.k = 1; this.hud.root.classList.remove('hide'); this.cur = null; this.layer.textContent = ''; }
  stop() { this.hud.root.querySelector('.keycard')?.remove(); this.lp = null; this.report = null; this.closePanels(true); this.game = null; this.end = false; this.sl = null; this.blurT = 0; this.host.canvas.style.filter = ''; this.hud.root.classList.add('hide'); this.over.textContent = ''; this.over.className = ''; }
  get busy() { return !!this.cur || !!this.sl || !!this.end || !!this.lp; }
  update(dt) {
    const g = this.game; if (!g) return; this.hud.update(dt, g); this.hud.root.classList.toggle('panel', !!this.cur); const dark = clamp(g.world.sky.night) > 0.55 && !(g.fires.brightness(g.player.p) > 0.75); if (dark !== this.dark) { this.dark = dark; document.documentElement.classList.toggle('night', dark); }
    if (this.cur) { this.tick = (this.tick || 0) - dt; if ((this.tick <= 0 || g.dirty) && !this.press) { this.tick = 0.25; g.dirty = false; this.cur.update?.(); } } else g.dirty = false;
    if (this.sl) this.sleepTick(dt); if (this.blurT > 0) { this.blurT -= dt; this.host.canvas.style.filter = this.blurT > 0 ? `blur(${(Math.min(1, this.blurT) * 7).toFixed(1)}px)` : ''; }
  }
  // ---- what the game tells it ----
  say(t, tone) { this.hud.say(t, tone); }
  caption(t) { if (this.set.captions && this.game) this.hud.caption(t); }
  toast(t, s) { this.hud.toast({ t, s }); }
  advice(c) { const q = { card: true, ...c }, H = this.hud; if (c.hot > 1 || c.soon) { H.toasts.unshift(q); H.toastT = Math.min(H.toastT, 0.01); H.gap = 0; } else H.toasts.push(q); }
  unsay(tag) { const H = this.hud; H.toasts = H.toasts.filter((o) => o.tag !== tag); if (H.tag === tag) H.toastT = Math.min(H.toastT, 0.01); } // a card that is no longer true goes away
  openAdvice() { // what matters most right now, worst first
    const g = this.game; if (!g || g.over || g.sleeping || g.working || g.lapse) return; if (this.cur?.asks) return this.closePanels(); const A = g.advice, S = A.look(), l = A.todo(S).slice(0, 4); this.hud.toasts = this.hud.toasts.filter((o) => !o.card); this.hud.toastT = Math.min(this.hud.toastT, 0.01);
    this.show({ asks: true, key: (e) => { if (e.code !== 'KeyH') return false; this.closePanels(); return true; }, el: this.box('What now?', h('div', { class: 'scroll now' }, h('p', { class: 'lead' }, A.sky(S)), h('ol', { class: 'todo' }, l.map((o) => h('li', {}, icon(o.ic), h('div', {}, h('b', {}, o.t), h('p', {}, o.b), (o.k || []).map(([k, w]) => h('p', { class: 'how' }, k ? key(k) : null, w)))))), h('div', { class: 'row foot' }, h('button', { class: 'btn', onclick: () => { this.closePanels(true); this.host.help(); } }, 'All controls'))), { cls: 'small' }) });
  }
  objective(o) { this.hud.toast({ t: o.t, s: 'Done', icon: 'check' }); }
  discover(n, note) { this.hud.toast({ t: n, s: note, big: true }); }
  newDay(d) { if (this.game?.season) return this.hud.toast({ t: d > LAST ? 'The last morning' : 'Day ' + d, s: d > LAST ? 'The helicopter comes this morning.' : d === LAST ? 'One more night.' : d === 45 ? 'Halfway.' : d % 10 === 1 ? 'The medic flies in today.' : `${LAST + 1 - d} nights to go`, big: true }); this.hud.toast({ t: 'Day ' + d, s: d === 7 ? 'One more night.' : d === 8 ? 'The plane comes this morning.' : d > 8 ? 'He will try again today.' : `${8 - d} days until the plane`, big: true }); }
  gained(id, n, x) { this.hud.gained(x?.sp ? 'fish' : id, n, x); this.game?.journal?.guide.hit('item:' + id, true); }
  level(n, l) { this.hud.toast({ t: `${n}, level ${l}`, s: 'You are getting better at this.', icon: 'plus' }); }
  sighting(n) { if (!this.game?.journal.guide.sighted(n)) this.hud.toast({ t: n, s: 'Added to field notes', icon: 'paw' }); }
  sight(o) { this.hud.sight(o); }
  target(T, i) { this.hud.target(this.cur ? null : T, i); }
  chop(k, n) { this.hud.chop(k, n); }
  pulse() { this.audio?.ui('objective'); }
  saved() { this.hud.saved(); }
  refresh() { this.tick = 0; }
  blur(s) { this.blurT = s; }
  wayChanged() { this.hud.cy = -99; }
  radio(text) { this.openCard('Marine radio', [h('p', {}, '“Tamarack Lake, Tamarack Lake, go ahead… We had you overdue. Are you hurt? Good. Sit tight. I will be over you first thing on the eighth, soon as there is light to land by.”'), h('p', {}, '“Weather for the week: ' + text + '”'), h('p', { class: 'soft' }, 'The red light fades and the set goes quiet.')]); }
  // ---- panels ----
  show(p) { // p: {el, update, wide}
    const was = !!this.cur; this.cur?.close?.(); this.cur = p; fill(this.layer, p.el); this.layer.className = p.card ? 'on card' : 'on'; this.hud.target(null); this.host.release(); if (!was) this.audio?.ui('open'); p.update?.(true); requestAnimationFrame(() => { if (this.cur === p) (p.focus?.() || p.el.querySelector('.tabs .on') || p.el.querySelector('.x'))?.focus({ preventScroll: true }); });
  }
  closePanels(silent) { if (!this.cur) return; const c = this.cur; this.cur = null; c.close?.(); this.layer.textContent = ''; this.layer.className = ''; if (!silent) this.audio?.ui('close'); if (!this.lp) this.host.grab(); }
  open(tab) { const g = this.game; if (!g || g.over || g.sleeping || g.working || g.lapse || this.cur?.fixed || (tab === 'plan' && !g.season)) return; if (this.cur?.tab === tab) return this.closePanels(); this.tab = tab; const p = this.pages[tab] || PANELS[tab]; const tabs = h('nav', { class: 'tabs', role: 'tablist' }, TABS.filter((q) => q[0] !== 'plan' || g.season).map(([k, ic, t, kk]) => h('button', { role: 'tab', class: k === tab ? 'on' : '', 'aria-selected': String(k === tab), title: `${t} (${kk})`, onclick: () => k !== tab && this.open(k) }, icon(ic), h('span', {}, t)))); const q = p(this, g); this.show({ ...q, tab, el: h('section', { class: 'sheet tabbed ' + tab, role: 'dialog', 'aria-label': tab }, h('header', {}, tabs, this.closeB()), q.el) }); if (tab === 'map') this.audio?.play('map_open'); if (tab === 'journal') this.audio?.play('page'); }
  closeB() { return h('button', { class: 'x', 'aria-label': 'Close', onclick: () => this.closePanels() }, icon('close')); }
  box(title, body, o = {}) { return h('section', { class: 'sheet box ' + (o.cls || ''), role: 'dialog', 'aria-label': title }, h('header', {}, h('h2', {}, title), o.sub || null, this.closeB()), body); }
  openCard(title, body) { this.show({ el: this.box(title, h('div', { class: 'prose' }, body), { cls: 'small' }) }); }
  openNote(k) { const n = this.game.journal.papers[k]; if (n) this.show({ el: this.box(n.t, h('div', { class: 'prose hand' }, n.b.split('\n\n').map((t) => h('p', {}, t))), { cls: 'small note' }) }); }
  openFire(f) { this.show(PANELS.fire(this, this.game, f)); }
  openRack(b) { this.show(PANELS.rack(this, this.game, b)); }
  openLoot(inv, n) { this.show(PANELS.loot(this, this.game, inv, n)); }
  openSleep(k) { this.show(PANELS.sleep(this, this.game, k)); }
  // ---- asleep ----
  sleep(s) { this.sl = s; this.hud.root.classList.add('asleep'); this.host.release(); const $ = (this.sn = {}); $.t = h('b'); $.a = h('span'); $.f = h('span'); $.r = h('span'); this.over.className = 'sleep'; fill(this.over, h('div', { class: 'dream' }, h('div', { class: 'face' }, $.t, h('p', {}, $.a), h('p', {}, $.f), h('p', {}, $.r)), h('button', { class: 'btn ghost', onclick: () => this.game.wake(s.rest ? 'You get up.' : 'You sit up in the dark.') }, s.rest ? 'Get up' : 'Wake up'))); this.over.querySelector('button').focus({ preventScroll: true }); }
  sleepTick() { const g = this.game, $ = this.sn, b = g.body; if (!g.sleeping) return; put($.t, this.when(g.t)); put($.a, `${this.temp(g.world.w.tempC)} outside. Your body is at ${this.temp(b.core, 1, true)}.`); const f = g.fires.nearest(g.player.p, 6, true) || g.fires.nearest(g.player.p, 6); put($.f, !f ? 'No fire.' : f.lit ? `The fire has ${this.dur(f.hours)} of fuel left.` : f.ember > 0.1 ? 'The fire is down to embers.' : 'The fire is out.'); put($.r, this.sl.rest ? '' : `Rest ${Math.round(b.rest)}%`); }
  wake(stay) { this.sl = null; this.hud.root.classList.remove('asleep'); this.over.className = ''; this.over.textContent = ''; if (!stay) this.host.grab(); } // stay: a panel opens next, so leave the mouse alone
  // ---- how it ends ----
  stats(g) { if (g.season) return this.seasonStats(g); const s = g.stats, seen = g.animals?.seen?.size || 0, j = g.journal.progress(), rows = [['Walked', this.dist(s.walked)], ['Fish caught', s.fish + (s.bigFish ? `, best ${this.weight(s.bigFish)}` : '')], ['Meals cooked', s.cooked], ['Fires lit', s.lit], ['Trees felled', s.trees], ['Structures built', s.built], ['Hours slept', Math.round(s.slept)], ['Wildlife recorded', seen], ['Goals finished', `${j.done} of ${j.all}`], ['Field guide', this.guideSum(g)]]; return h('dl', { class: 'stats' }, rows.map(([a, b]) => h('div', {}, h('dt', {}, a), h('dd', {}, String(b))))); }
  finish(cls, head, g, buttons, more) { this.end = true; this.host.release(); this.over.className = 'end ' + cls; fill(this.over, h('div', { class: 'endcard', role: 'dialog' }, h('div', {}, head, this.stats(g), h('div', { class: 'row' }, buttons)), more || null)); requestAnimationFrame(() => this.over.querySelector('button')?.focus({ preventScroll: true })); }
  die(why, g) { this.sl = null; this.hud.root.classList.remove('asleep'); this.over.className = ''; this.over.textContent = ''; g.world.P.fx.fade = 0; const [t, d] = DEATH[why] || ['You did not make it', '']; this.host.after(2.6, () => { if (this.game !== g) return; this.hud.root.classList.add('hide'); this.finish('dead', [h('h1', {}, t), h('p', {}, `${this.when(g.t)}. ${d}`)], g, [this.host.hasSave() ? h('button', { class: 'btn main', onclick: () => this.host.loadLatest() }, 'Load last save') : null, h('button', { class: 'btn', onclick: () => this.host.again(g.diff, g.dayLen) }, 'Start over'), h('button', { class: 'btn', onclick: () => this.host.quit() }, 'Main menu')]); }); }
  ending(g) { this.hud.root.classList.add('hide'); this.over.className = 'fly'; if (g.season) { fill(this.over, h('p', { class: 'flyline' }, `Ninety days ${Here.card.at}.`)); this.host.after(15, () => { if (this.game === g) this.results(g); }); return; } fill(this.over, h('p', { class: 'flyline' }, g.day <= 8 ? 'Seven nights on Tamarack Lake.' : `${g.day - 1} nights on Tamarack Lake.`)); this.host.after(15, () => { if (this.game !== g) return; const next = { explorer: 'woodsman', woodsman: 'voyageur' }[g.diff]; this.finish('won', [h('h1', {}, 'You made it out'), h('p', {}, `You flew out at ${this.clock(g.over.t % 24)} on day ${g.over.day}, on ${DIFF[g.diff].name} difficulty${g.body.hp > 80 ? ' and in good shape' : g.body.hp < 35 ? ', barely standing' : ''}.`)], g, [h('button', { class: 'btn main', onclick: () => this.host.quit() }, 'Main menu'), next ? h('button', { class: 'btn', onclick: () => this.host.again(next, g.dayLen) }, `Try it as ${DIFF[next].name}`) : null]); }); }
  // ---- keys while something is open ----
  key(e) { // returns true when the key was used
    if (this.sl && e.code === 'KeyV') { this.game?.out.toggle(); return true; }
    const k = e.code; if (this.sl) { if (k === 'Escape' || k === 'KeyE' || k === 'Space') { this.game.wake(this.sl.rest ? 'You get up.' : 'You sit up in the dark.'); return true; } return false; } if (this.lp && !this.cur) { if (k !== 'Space' && k !== 'Enter' && k !== 'KeyE') return false; this.lp.S.skip(); return true; } if (k.startsWith('Arrow') && !/range|text/.test(document.activeElement?.type || '') && document.activeElement?.tagName !== 'CANVAS') { walk(this.cur?.el || this.over, e.key); return true; } if (this.cur?.key?.(e)) return true; if (k === 'Escape' && this.cur && !this.cur.fixed) { this.closePanels(); return true; } return false;
  }
}
Object.assign(UI.prototype, SeasonUI, AskUI, GuideUI);
export { SKILLS };
