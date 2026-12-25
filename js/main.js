// Starts everything: the loading screen, the frame loop, keyboard and mouse, and what the menus ask for.
import * as THREE from '../vendor/three.module.js';
import { Pipeline } from './render/pipeline.js';
import { World, FILES } from './world/world.js';
import { Models, MODEL_TEX } from './world/models.js';
import { Hands, sleeves } from './game/hands.js';
import { Game } from './game/game.js';
import { load as loadMan, dress, outfit } from './game/person.js';
import { Saves, gameId, grown, apart } from './game/save.js';
import { Settings, guessPreset, applyGraphics, Governor, PRESETS } from './settings.js';
import { Pace, trial, judge } from './render/pace.js';
import { AudioEngine } from './audio.js';
import { wildAssets, wildFile } from './ai/animals.js';
import { WORLDS, W as Here, useWorld } from './world/worlds/index.js';
import { dressItems } from './game/items.js';
import { UI } from './ui/ui.js';
import { makeAtlas } from './ui/atlas.js';
import { h, fill, key } from './ui/dom.js';
import { Touch } from './ui/touch.js';
import { PHONE } from './device.js';
import { App } from './app/app.js';
import { Cloud } from './app/cloud.js';
import { Carry } from './app/carry.js';
import { arrive } from './app/arrive.js';
import { APP } from './app/home.js';
import { clamp, smooth, nextFrame } from './util.js';

const PROPS = ['knife', 'hatchet', 'axe', 'flashlight', 'lantern', 'bottle', 'pot', 'lifejacket', 'medkit', 'oilcan', 'crate', 'milcrate', 'stool', 'stove', 'firepit', 'hand'];
const $ = (id) => document.getElementById(id), canvas = $('view'), root = $('root'), load = $('load');
const set = new Settings(), gov = new Governor(), pace = PHONE ? new Pace() : null, timers = [];
let touch = null, P, world, models, hands, audio, ui, game = null, cam, state = 'load', pickBase = null, last = 0, still = 0, menuT = 0, slowFor = 0;

// ---- loading screen ----
let work = 0; const part = { bytes: 0, work: 0 };
const showLoad = () => { load.style.setProperty('--p', (0.45 * part.bytes + 0.55 * part.work).toFixed(4)); };
const step = (f, label) => { work = Math.max(work, f); part.work = work; if (label) $('lwhat').textContent = label; showLoad(); };
function bytes(A) { const all = Math.max(A.total, 1); part.bytes = clamp(A.loaded / all); const mb = (n) => (n / 1048576).toFixed(1); $('lbytes').textContent = `${mb(Math.min(A.loaded, all))} of ${mb(all)} MB`; showLoad(); }
function failed(title, text) { load.classList.remove('gone'); load.classList.add('bad'); load.style.display = ''; load.querySelector('h1').textContent = title; $('lsub').textContent = text; if (!load.querySelector('button')) load.querySelector('.label').append(h('button', { class: 'btn main', style: 'margin-top:1rem', onclick: () => location.reload() }, 'Reload the page')); }

// ---- what the menus and the game can ask for ----
const host = {
  help() { pause('help'); },
  canvas, gpu: null,
  after(sec, fn) { timers.push({ t: sec, fn }); },
  hasSave: () => !!Saves.latest(),
  loadLatest() { const s = Saves.latest(); if (s) host.load(s.data); },
  load(data) { if (game && gameId(data) !== game.gid) keep(); start({ saved: data }); },
  async goOn(data) { // Continue. If the menu has been open for a while, look first whether the game has gone on somewhere else
    if (host.busy) return; host.busy = true; if (Cloud.link && Date.now() - Cloud.last > 20000) { ui.menus.say('Looking for your latest save'); await soon(Cloud.check(), 2000); } host.busy = false; const now = Saves.latest()?.data; host.load(now && gameId(now) === gameId(data) ? now : data);
  },
  begin(o) { start(o, true); },
  again(diff, dayLen) { const g = game; start({ diff, dayLen, mode: g?.mode, world: g?.wid, kit: g?.season ? g.kit : undefined }, true); },
  resume() { if (state !== 'pause') return; ui.menus.hide(); state = 'play'; audio.setPaused(false); keys.clear(); last = performance.now(); host.grab(); },
  quit() { if (game) { pickBase = game.pickBase; ui.stop(); game.dispose(); game = null; } state = 'menu'; menuScene(); ui.menus.main(); audio.setPaused(false); audio.setMenu(true); audio.music('menu'); document.documentElement.classList.remove('night'); ui.dark = false; host.release(); },
  applySettings(gfx) { applyGraphics(set, P, world); world.sky.soft = set.softFlash; audio.setVolumes({ master: set.master, ambience: set.ambience, effects: set.effects, music: set.music }); P.grade.gamma = Math.pow(2, -set.bright * 0.42); document.documentElement.style.setProperty('--ui', set.size); touch?.lefty(set.lefty); ui.hud.root.classList.toggle('nocompass', !set.compass); ui.hud.gk = ''; if (gfx) { set.known = true; gov.wait = 2; } if (pace && (gfx || pace.asked !== set.pace)) { pace.begin(set); applyGraphics(set, P, world); } still = 6; },
  async fullscreen() { try { if (document.fullscreenElement) await document.exitFullscreen(); else { await document.documentElement.requestFullscreen({ navigationUI: 'hide' }); navigator.keyboard?.lock?.(['Escape']).catch(() => {}); if (ui.touch?.on) screen.orientation?.lock?.('landscape').catch(() => {}); } } catch { ui.menus.fullNo(); } },
  grab, release,
};

// ---- starting and leaving a game ----
const needs = (id) => { const w = WORLDS[id], A = world?.assets, s = w.look.cards; return [...(A?.sheet === s ? [] : FILES.cards(s).map((t) => t[1])), ...w.life.wild.filter((k) => !A?.gltf['wild_' + k]).map(wildFile), outfit(id), id === 'australia' ? 'models/hand_au.json' : `tex/sleeve_${id === 'alaska' ? 'ak' : 'mi'}.webp`]; }; // the files of this place that have not been read yet
const away = (id) => `${WORLDS[id].card.t} is not on this device yet, and there is no internet right now.`;
async function start(o, fresh) {
  if (state === 'load') return; const to = (o.saved ? o.saved.world : o.world) || 'michigan', from = state; if (WORLDS[to] && to !== world.id) { state = 'load'; const ok = await App.reach(needs(to)); state = from; last = performance.now(); if (!ok) { ui.menus.tell(away(to)); return; } }
  state = 'load'; fade.style.opacity = 1; fade.style.transition = 'opacity .35s'; await new Promise((r) => setTimeout(r, 380)); if (game) { pickBase = game.pickBase; ui.stop(); game.dispose(); game = null; }
  const id = to; if (!WORLDS[id]) { state = 'menu'; menuScene(); ui.menus.main(); fade.style.opacity = 0; ui.menus.say('That save could not be opened.'); return; }
  if (id !== world.id) { try { await travel(id); } catch (e) { console.error(e); failed('The map would not unfold', `A file did not arrive (${String(e?.message || e).slice(0, 80)}). Check the connection and reload.`); return; } }
  timers.length = 0; ui.menus.hide(); hands.hideAll = false; hands.dress(); hands.set(null, null, true); const ready = fresh ? intro(o.mode === 'ninety') : opening(); await nextFrame(); await nextFrame();
  try { game = new Game({ world, models, audio, hands, ui, settings: set, cam }, { ...o, pickups: pickBase }); } catch (e) { console.error(e); ui.over.className = ''; ui.over.textContent = ''; state = 'menu'; menuScene(); ui.menus.main(); fade.style.opacity = 0; ui.menus.say('That save could not be opened.'); return; }
  pickBase = game.pickBase; game.wide = touch.on ? 1.6 : 1; touch.drop(); touch.season(!!game.season); ui.start(game); audio.setMenu(false); audio.setPaused(false); audio.music('none'); keys.clear(); P.fx.fade = P.fx.frost = P.fx.hurt = P.fx.desat = 0; P.metered = 0; P.farDirty = true; P.force = true;
  for (let i = 0; i < 3; i++) { game.update(0.016, idle, true); game.out.warm(i < 2); P.frame(cam, 0.016, env(true)); await nextFrame(); } // builds shaders while the screen is still dark
  await ready(); state = 'play'; last = performance.now(); fade.style.transition = `opacity ${fresh ? 2.6 : 0.9}s`; fade.style.opacity = 0; grab(); if (fresh) firstKeys(!!game.season); else ui.hud.toast({ t: `Day ${game.day}`, s: game.placeName(), big: true });
}
async function travel(id) { // put one country away and lay out another
  const A = world.assets, to = WORLDS[id], art = load.querySelector('.topo'); work = part.work = part.bytes = 0; A.loaded = A.total = 0; load.querySelector('h1').textContent = to.card.s; $('lsub').textContent = to.card.sub; $('lwhat').textContent = 'Unfolding the map'; $('lbytes').textContent = ''; art.style.display = to.topo || id === 'michigan' ? '' : 'none'; if (to.topo) art.innerHTML = to.topo; else if (id === 'michigan') art.innerHTML = home; showLoad();
  load.style.display = ''; void load.offsetWidth; load.classList.remove('gone'); await new Promise((r) => setTimeout(r, 420)); pickBase?.dispose(); pickBase = null; world.dispose(); useWorld(id); dressItems(Here.life.names, Here.life.made); models.forget(); world = new World(P, A); world.extra = [wildAssets, dress, sleeves];
  await world.load((f, l) => step(f * 0.92, l), async (tell) => { ui.setAtlas(await makeAtlas(P, A, models, tell)); }); part.bytes = 1; step(0.93, 'Drawing the map'); await nextFrame(); ui.prepare(world.land); host.applySettings(false); step(1); await nextFrame(); unveil();
}
let home = ''; const unveil = () => { load.classList.add('gone'); setTimeout(() => { if (load.classList.contains('gone')) load.style.display = 'none'; }, 1400); };
function opening() { ui.over.className = 'intro plain'; fill(ui.over, h('p', {}, 'Opening your save')); return async () => { ui.over.className = ''; ui.over.textContent = ''; }; }
function intro(long) { // read this while the world is set up; the click at the end is also what lets us take the mouse
  const go = h('button', { class: 'btn ghost', disabled: true }, long ? 'Begin day one' : 'Get to your feet'); ui.over.className = 'intro'; fill(ui.over, long ? h('div', {}, Here.life.intro.map((t) => h('p', {}, t)), go) : h('div', {}, h('p', {}, 'The squall came over the north ridge with no warning at all. The first wave filled the canoe. The second one rolled it.'), h('p', {}, 'You held on to the gunwale and kicked until there were stones underfoot. Your pack washed up somewhere along this beach. Most of what was in it did not.'), h('p', {}, 'The float plane is due on the morning of the eighth day. Nobody will come looking before then.'), go));
  return () => new Promise((done) => { go.disabled = false; go.focus({ preventScroll: true }); go.onclick = () => { const o = ui.over; o.classList.add('off'); setTimeout(() => { if (o.classList.contains('intro')) { o.className = ''; o.textContent = ''; } }, 900); done(); }; });
}
function firstKeys(long) { ui.hud.root.querySelector('.keycard')?.remove(); const c = h('div', { class: 'keycard' }, touch.on ? [h('span', {}, 'Left thumb walks. Push the ring to its edge to run.'), h('span', {}, 'Right thumb looks around.'), h('span', {}, 'Tap a thing to use it.'), h('span', {}, 'Eat and Drink are at the top left.'), long ? h('span', {}, 'The calendar plans your days.') : null] : [[['W', 'A', 'S', 'D'], 'move'], [['Mouse'], 'look'], [['E'], 'use'], [['9'], 'eat'], [['0'], 'drink'], [['Tab'], 'pack'], [['H'], 'what now?'], ...(long ? [[['N'], 'plan the days']] : [])].map(([k, t]) => h('span', {}, k.map((q) => key(q)), t))); ui.hud.root.append(c); host.after(16, () => { c.style.opacity = 0; }); host.after(17, () => c.remove()); }
function pause(page) { if (state !== 'play' || !game || game.over || ui.end) return; if (ui.cur && !ui.cur.fixed) ui.closePanels(true); state = 'pause'; still = 4; audio.setPaused(true); host.release(); ui.menus.pause(); if (page) ui.menus.open(page); }

// ---- saved games that come from somewhere else ----
const soon = (p, ms) => Promise.race([p, new Promise((r) => setTimeout(r, ms))]).catch(() => {}); let ahead = null;
async function gather() { // before a place is laid out: a save can come along from Safari, in a link, or from another device
  Cloud.live = () => (game && !game.over ? { gid: game.gid, t: game.t, playSec: game.playSec, trail: game.trail } : null); Cloud.on = heard; Cloud.start(); let came = {}; try { came = { ...await Carry.in(), ...await arrive() }; } catch (e) { console.warn(e); } if (Cloud.link) { $('lwhat').textContent = 'Looking for your latest save'; await soon(Cloud.sync(), 2500); } return came;
}
function heard(what, d) {
  if (what === 'saved') { App.persist(); Carry.out().catch(() => {}); return; } if (what === 'ahead') { ahead = d; tellAhead(); return; }
  if (what === 'kept') { if (state === 'menu') ui?.menus.say('One game went on in two places. The other one is under Load game.'); else if (game) ui.hud.toast({ t: 'Another version was kept', s: 'This game went on in two places. The other one is under Load game.' }); return; } ui?.menus.news();
}
function tellAhead() { // ask once the player is free to answer
  if (!ahead || !game || game.over || gameId(ahead) !== game.gid) { ahead = null; return; } if (state !== 'play' || ui.busy || game.sleeping || game.working || game.lapse) { if (!timers.some((q) => q.fn === tellAhead)) host.after(0.8, tellAhead); return; }
  const d = ahead; ahead = null; ui.playedOn(d, () => { const here = game.state(); if (!grown(here, d) && apart(here, d) >= 1) Saves.shelve(here); start({ saved: d }); });
}

// ---- the lake behind the main menu ----
const MENU = {};
function menuScene() {
  Object.assign(MENU, { pitch: 0, t: 8 }, Here.life.menu); world.sky.setPlace(Here.sky); world.setWeather(3); world.weather.force = { cover: 0.34, mist: 0.62, haze: 0.38, wind: 0.10, rain: 0, snow: 0, thunder: 0, cirrus: 0.45, aurora: 0, ...(MENU.sky || {}) }; for (let q = MENU.t - 6; q < MENU.t; q += 0.1) world.weather.update(0.1, q, 1, null, null); hands.hideAll = true; hands.g.visible = false; P.fx.fade = P.fx.frost = P.fx.hurt = P.fx.desat = P.fx.warmth = P.fx.under = 0; P.metered = 0; P.farDirty = true; menuT = 0; world.cover.setClear([]);
}
function menuFrame(dt) {
  menuT += dt; const a = menuT * 0.016, x = MENU.x + Math.sin(a) * 3.2, z = MENU.z + Math.cos(a * 0.8) * 1.6, y = Math.max(world.land.height(x, z), 0) + 1.75 + Math.sin(a * 1.3) * 0.12; cam.fov = 52; cam.position.set(x, y, z); cam.rotation.set(MENU.pitch + 0.008 * Math.sin(a * 0.9), MENU.yaw + 0.05 * Math.sin(a * 0.7), 0); cam.updateProjectionMatrix(); cam.updateMatrixWorld(); const f = cam.getWorldDirection(new THREE.Vector3()); world.update(dt, MENU.t, 0, cam, null); audio.update(dt, { listener: { x, y, z, fx: f.x, fy: f.y, fz: f.z, ux: 0, uy: 1, uz: 0 }, hour: MENU.t % 24, day: 2, wind: 0.12, canopy: 0.4, conifer: Here.life.hot ? 0 : 0.8, birds: Here.life.birds ?? 1, hot: !!Here.life.hot, shore: { x: x + 5, z, d: 5 }, tempC: Here.life.hot ? 25 : 5 });
}

// ---- mouse ----
let want = false, had = false, gone = -1e4, drag = false, down = null, held = { 0: false, 2: false }; const ask = { click: false, b: 0, held: false }; // ask: how the last request for the mouse was made
const locked = () => document.pointerLockElement === canvas, free = () => state === 'play' && game && !ui.busy;
async function grab(click = false) {
  if (touch?.on) { want = false; return look(); }
  ask.click = click === true;
  want = true; if (locked() || state !== 'play' || ui.busy || drag) return look(); try { let p = canvas.requestPointerLock({ unadjustedMovement: true }); if (p?.then) await p.catch(async (e) => { if (e?.name === 'NotSupportedError') { p = canvas.requestPointerLock(); if (p?.then) await p; } else throw e; }); } catch (e) { refused(e); } look();
}
function refused(e) { // some browsers and frames never hand over the mouse; then dragging turns your head instead
  const now = performance.now(), m = `${e?.name} ${e?.message || ''}`; if (now - (refused.t ?? -1e4) < 260) return; refused.t = now;
  if (/exited the lock|gesture/i.test(m)) { clearTimeout(refused.r); refused.r = setTimeout(() => { if (want && !locked()) grab(); }, 1300); } // too soon after Escape: ask again in a moment
  else if (/SecurityError|WrongDocument|sandbox/i.test(m) || (ask.click && (refused.n = (refused.n || 0) + 1) >= 2)) { drag = true; if (ask.held) down = { t: now, far: 0, b: ask.b }; }
  look();
}
const leave = () => { gone = performance.now(); document.exitPointerLock(); };
function release() { want = false; touch?.drop(); if (locked()) leave(); held[0] = held[2] = false; look(); }
function look() { const e = ui?.hud.el.look; if (!e) return; const on = free() && !touch?.on && !locked() && (!drag || !drag.told); e.classList.toggle('on', !!on); if (on) fill(e, drag ? 'Drag to look around' : 'Click to look around', drag ? h('small', {}, 'A quick click uses what you are holding. Arrow keys turn too.') : null); if (on && drag && !look.t) look.t = setTimeout(() => { drag = { told: true }; look(); }, 6000); }
document.addEventListener('pointerlockchange', () => { // on a busy computer the answer comes late, and by then a card may be open again, or closed again
  const lost = had && performance.now() - gone > 1500; had = locked(); if (had) { gone = -1e4; refused.n = 0; if (!want) leave(); look(); return; }
  held[0] = held[2] = false; game?.primary?.(false); if (lost && want && state === 'play' && !ui.busy) pause(); look();
});
document.addEventListener('pointerlockerror', () => setTimeout(() => refused({ name: 'NotAllowedError' }), 60)); // the rejected promise says more, so let it go first
const turn = (dx, dy) => { const s = 0.0021 * set.sens * (cam.fov / 66); game.look(clamp(dx, -260, 260) * s, clamp(dy, -260, 260) * s * (set.invert ? -1 : 1)); };
document.addEventListener('mousemove', (e) => { if (!free() || touch?.ghost()) return; if (locked()) turn(e.movementX, e.movementY); else if (drag && down) { down.far += Math.abs(e.movementX) + Math.abs(e.movementY); turn(e.movementX * 1.4, e.movementY * 1.4); } });
canvas.addEventListener('mousedown', (e) => {
  if (touch?.ghost()) return;
  audio?.unlock(); canvas.focus({ preventScroll: true }); if (!free()) return; e.preventDefault(); if (!locked() && !drag) { ask.b = e.button; ask.held = true; grab(true); return; } if (drag) { down = { t: performance.now(), far: 0, b: e.button }; if (e.button === 0 && game.hands.want.r === 'rod') { held[0] = true; game.primary(true); } return; } if (e.button === 0) { held[0] = true; game.primary(true); } if (e.button === 2) { held[2] = true; game.secondary(); }
});
document.addEventListener('mouseup', (e) => { const d = down; down = null; ask.held = false; if (e.button === 0 && held[0]) { held[0] = false; game?.primary(false); } if (e.button === 2) held[2] = false; if (drag && d && free() && d.far < 7 && performance.now() - d.t < 320 && !(d.b === 0 && game.hands.want.r === 'rod')) { if (d.b === 0) { game.primary(true); game.primary(false); } else if (d.b === 2) game.secondary(); } });
document.addEventListener('contextmenu', (e) => { if (e.target.tagName !== 'TEXTAREA') e.preventDefault(); });
let wheel = 0; canvas.addEventListener('wheel', (e) => { e.preventDefault(); if (!free()) return; const now = performance.now(); if (now - wheel < 130 || Math.abs(e.deltaY) < 3) return; wheel = now; const d = Math.sign(e.deltaY); if (game.cycle(d)) return; const Q = game.inv.quick, l = Q.map((id, i) => i).filter((i) => Q[i] && Q[i] !== 'flashlight' && Q[i] !== 'lantern' && game.inv.has(Q[i])); if (!l.length) return; const at = l.findIndex((i) => Q[i] === game.hands.want.r); game.equip(Q[l[(at + d + l.length) % l.length]]); }, { passive: false });

// ---- fingers ----
const ray = new THREE.Vector3();
const thumbs = {
  canvas, free, turn, pause: () => pause(),
  press(on) { if (on) { held[0] = true; game?.primary(true); } else if (held[0]) { held[0] = false; game?.primary(false); } },
  alt() { game?.secondary(); },
  tap(x, y) { if (!free()) return; ray.set(x / innerWidth * 2 - 1, 1 - y / innerHeight * 2, 0.5).unproject(cam).sub(cam.position).normalize(); game.tapAt(ray); },
  act(k) { const g = game; if (!g) return; if (k === 'ask') return ui.openAdvice(); if (k === 'view') return g.out.toggle(); if (k === 'rest') { if (g.player.inCanoe) g.say('Not out here. Paddle to shore first.'); else if (!g.working && !g.over) ui.openSleep(g.body.rest < 60 && (g.hour > 19 || g.hour < 6) ? 'camp' : 'rest'); } else ui.open(k); },
  changed(on) { if (game) game.wide = on ? 1.6 : 1; if (on) { drag = false; if (locked()) { want = false; document.exitPointerLock(); } } look(); },
};

// ---- keyboard ----
const keys = new Set(), idle = { x: 0, z: 0, run: false, duck: false, jump: false }; let duck = false;
const MOVE = ['KeyW', 'KeyA', 'KeyS', 'KeyD'], USED = new Set(['Tab', 'Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Escape', 'Slash', 'Quote']), TAB = { Tab: 'pack', KeyI: 'pack', KeyK: 'craft', KeyB: 'build', KeyM: 'map', KeyJ: 'journal', KeyN: 'plan' };
const typing = (e) => e.target?.tagName === 'TEXTAREA' || (e.target?.type === 'text' && e.code !== 'Escape') || (e.target?.tagName === 'SELECT' && e.code !== 'Escape');
window.addEventListener('keydown', (e) => {
  if (typing(e) || e.metaKey || e.altKey || (e.ctrlKey && e.code !== 'ControlLeft')) return; const c = e.code; audio?.unlock(); if (USED.has(c) && !(document.activeElement?.type === 'range' && c.startsWith('Arrow'))) { if (c !== 'Space' || state === 'play' && !ui.busy) e.preventDefault(); } if (state === 'load') return; if (state !== 'play') { if (!e.repeat || c.startsWith('Arrow')) ui.menus.key(e); return; }
  const g = game; if (TAB[c] && !e.repeat && !ui.sl && !ui.end && !ui.lp && !ui.cur?.fixed && (TAB[c] !== 'plan' || g.season)) { ui.open(TAB[c]); return; } if (ui.busy) { if (!ui.key(e) && (c === 'Escape' || c === 'KeyP') && (ui.lp || ui.cur?.fixed)) pause(); return; } if (!e.repeat && MOVE.includes(c) && g.working?.t > 0.35) g.stopWork(); keys.add(c); if (e.repeat) return;
  switch (c) {
    case 'Escape': case 'KeyP': if (g.working) g.stopWork(); else if (g.builds.ghost) g.builds.cancel(); else pause(); break;
    case 'KeyE': case 'Enter': g.interact(); break;
    case 'KeyQ': g.cycle(1); break;
    case 'KeyF': g.toggleLamp(); break;
    case 'KeyC': duck = set.crouchHold ? true : !duck; break;
    case 'KeyG': { const q = g.inv.find(g.hands.want.r); if (q) g.dropItem(q, 1); else g.say('Your hands are empty.'); break; }
    case 'KeyR': if (g.builds.ghost) g.builds.ghost.turn += Math.PI / 8; else if (g.hands.want.r === 'rod') g.fishing.cycleBait(); break;
    case 'KeyT': if (!g.player.inCanoe && !g.working && !g.over) ui.openSleep(g.body.rest < 60 && (g.hour > 19 || g.hour < 6) ? 'camp' : 'rest'); break;
    case 'KeyX': if (g.builds.ghost) g.builds.cancel(); else if (g.working) g.stopWork(); else if (g.hands.want.r) g.equip(null); break;
    case 'Digit9': g.eatNow(); break;
    case 'Digit0': g.drinkNow(); break;
    case 'KeyU': g.treat(); break;
    case 'KeyH': ui.openAdvice(); break;
    case 'KeyL': ui.openGuide(); break;
    case 'KeyV': g.out.toggle(); break;
    default: if (/^Digit[1-8]$/.test(c)) { const id = g.inv.quick[+c[5] - 1]; if (id && g.inv.has(id)) g.equip(id); else if (id) g.say(`You no longer have the ${ui.nameOf(id)}.`); }
  }
});
window.addEventListener('keyup', (e) => { keys.delete(e.code); if (e.code === 'KeyC' && set.crouchHold) duck = false; });
window.addEventListener('blur', () => { keys.clear(); if (held[0]) { held[0] = false; game?.primary(false); } if (state === 'play' && !document.hasFocus()) pause(); });
document.addEventListener('visibilitychange', () => { if (document.hidden) { pause(); keep(); Cloud.leaving(); } else Cloud.check(); last = performance.now(); });
window.addEventListener('pagehide', () => { keep(); Cloud.leaving(); }); for (const n of ['focus', 'online']) window.addEventListener(n, () => Cloud.check());
document.addEventListener('fullscreenchange', () => { ui?.menus.fullState(); resize(); });
const keep = () => { if (game && !game.over && game.playSec > 20 && !game.sleeping && !game.animals.threat()) game.saveTo('auto'); };
function input(dt) {
  const k = (c) => keys.has(c); const I = { x: k('KeyD') - k('KeyA'), z: k('KeyW') - k('KeyS'), run: k('ShiftLeft') || k('ShiftRight'), duck, jump: k('Space') }; const s = dt * 1.9 * set.sens; if (k('ArrowLeft') || k('ArrowRight')) game.look((k('ArrowRight') - k('ArrowLeft')) * s, 0); if (k('ArrowUp') || k('ArrowDown')) game.look(0, (k('ArrowDown') - k('ArrowUp')) * s * 0.7 * (set.invert ? -1 : 1)); if (I.run && duck && I.z > 0 && !set.crouchHold) duck = I.duck = false; return touch?.on ? touch.mix(I, dt) : I;
}

// ---- frames ----
const fade = h('div', { id: 'fade' }); const envO = {}; let was = 'load';
function env(snap) { envO.night = world.sky.night || 0; envO.lapse = !!game?.lapse; envO.light = world.sky.light; envO.waterVisible = true; envO.shaft = 1; envO.mist = world.w?.mist || 0; envO.under = !!game?.under; envO.spot = game?.spot; envO.snap = snap; return envO; }
function resize() { if (!P) return; const w = Math.max(1, innerWidth), hh = Math.max(1, innerHeight); P.resize(w, hh); cam.aspect = w / hh; cam.updateProjectionMatrix(); still = 6; }
function frame(now) {
  requestAnimationFrame(frame); const hz = !pace ? 0 : state === 'menu' || ui.cur ? 30 : pace.hz; if (pace && !pace.due(now, hz)) return; /* behind a menu or an open card, thirty is plenty */ const t0 = performance.now(), sec = Math.max(0, (now - last) / 1000); last = now; if (state !== was) { was = state; App.awake(state === 'play'); } if (state === 'load' || !P) return; const dt = Math.min(0.05, sec);
  try {
    if (state === 'menu') { menuFrame(dt); P.frame(cam, dt, env()); }
    else if (state === 'pause') { if (still <= 0) return; still--; world.look(cam); P.frame(cam, 0, env()); return; }
    else {
      for (const q of timers.slice()) if ((q.t -= dt) <= 0) { timers.splice(timers.indexOf(q), 1); q.fn(); } if (!game) return; if (held[0] && !ui.busy && !game.hands.busy && /^(axe|hatchet|saw)$/.test(game.hands.want.r) && !game.working) game.primary(true);
      const fov = game.end || game.lapse ? 50 : game.out.lens(set.fov + game.player.fov * (set.bob > 0 ? 1 : 0)); if (Math.abs(cam.fov - fov) > 0.01) { cam.fov = fov; cam.updateProjectionMatrix(); } game.update(dt, ui.busy ? idle : input(dt), !!ui.cur); ui.update(dt); if (game) { touch.update(dt, game); P.frame(cam, dt, env()); }
    }
  } catch (e) { crash(e); }
  if (!pace) gov.frame(sec, set, () => applyGraphics(set, P, world)); else if (state === 'play' && hz === pace.hz) { pace.mark(P.gl, performance.now() - t0); pace.done(sec, performance.now() - t0, set, () => applyGraphics(set, P, world)); } if (set.fps) ui.fpsText = `${Math.round((pace || gov).fps)} fps${set.dyn < 0.995 ? `, ${Math.round(set.dyn * 100)}% resolution` : ''}`; tune(sec);
}
let crashes = 0; function crash(e) { console.error(e); if (++crashes === 30) { keep(); failed('Something broke', 'The game hit an error it could not get past. Your last autosave is safe.'); state = 'load'; } }
function tune(sec) { // the first time here: step down a preset if this machine clearly cannot hold the guess
  if (pace || set.known || sec > 0.25 || gov.capped) return; slowFor = gov.fps < 50 && (set.dyn || 1) < 0.72 ? slowFor + sec : Math.max(0, slowFor - sec); if (slowFor < 4) return; slowFor = 0; const l = Object.keys(PRESETS), i = l.indexOf(set.preset); if (i <= 0) { set.known = true; return; } set.preset_(l[i - 1]); set.guess = set.preset; set.dyn = 1; applyGraphics(set, P, world); gov.wait = 3; ui.menus.marks?.();
}

// ---- boot ----
async function tryOut() { // on a phone: see how fast it draws the lake, and pick what suits it
  { const was = set.preset; judge(set, trial(P, () => P.frame(cam, 0.016, env()))); if (set.preset !== was) { applyGraphics(set, P, world); for (let i = 0; i < 2; i++) { menuFrame(0.05); P.frame(cam, 0.05, env(true)); await nextFrame(); } } } pace.begin(set); applyGraphics(set, P, world);
}
async function boot(data = {}) {
  let came = {}; // what came along from somewhere else
  const kept = Promise.race([Saves.probe(), new Promise((r) => setTimeout(r, 1500))]); if (await App.begin()) return; // a newer version has just been put in place, and the page starts again with it
  root.append(fade); try { P = new Pipeline(canvas); } catch (e) { console.error(e); failed('This browser cannot draw the lake', 'The game needs WebGL 2. Try a current version of Chrome, Edge, Firefox or Safari, and check that hardware acceleration is switched on.'); return; }
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); keep(); state = 'load'; failed('The graphics driver stopped', 'Your game was saved a moment ago. Reload to pick it up again.'); });
  document.documentElement.classList.toggle('app', APP); host.gpu = guessPreset(P.gl); set.guess = host.gpu.preset; set.dyn = 1; if (pace && set.auto) set.preset_(set.tuned?.preset || 'medium'); else if (!set.known) set.preset_(host.gpu.preset); applyGraphics(set, P, null); cam = new THREE.PerspectiveCamera(set.fov, innerWidth / innerHeight, 0.12, 3200); cam.rotation.order = 'YXZ'; resize(); window.addEventListener('resize', resize);
  try {
    home = load.querySelector('.topo').innerHTML; came = await gather(); const at = (data.save || Saves.latest()?.data)?.world; if (at && at !== 'michigan' && WORLDS[at]) if (!await App.reach(needs(at))) came.note ||= away(at); else { useWorld(at); dressItems(Here.life.names, Here.life.made); } world = new World(P); const A = world.assets; A.onBytes = () => bytes(A); audio = new AudioEngine(); audio.onCaption = (t) => ui?.caption(t); ui = new UI(root, set, host); ui.audio = audio; touch = ui.touch = new Touch(ui, thumbs); touch.lefty(set.lefty); ui.menus.art = load.querySelector('.topo').outerHTML; const song = audio.load((p) => A.bytes(p.replace(/^assets\//, '')));
    world.extra = [wildAssets, loadMan, sleeves, ...MODEL_TEX.map((t) => (a) => a.texture(...t)), ...PROPS.map((n) => (a) => a.model(n, `models/${n}.json`))]; await world.load((f, l) => step(f * 0.9, l), async (tell) => { models = new Models(A); hands = new Hands({ P, scene: P.scene }); await hands.load(A, models); tell(0.2); await nextFrame(); ui.setAtlas(await makeAtlas(P, A, models, (f) => tell(0.2 + 0.8 * f))); tell(1); });
    step(0.91, 'Drawing the map'); await nextFrame(); await document.fonts?.load('600 16px "National Park"').catch(() => {}); ui.prepare(world.land); host.applySettings(false); step(0.95, 'Waiting for first light'); await nextFrame(); menuScene(); for (let i = 0; i < 5; i++) { menuFrame(0.05); P.frame(cam, 0.05, env(true)); step(0.95 + i * 0.01); await nextFrame(); } if (pace) await tryOut(); await song; await kept; step(1);
  } catch (e) { console.error(e); failed('The map would not unfold', `A file did not arrive (${String(e?.message || e).slice(0, 80)}). Check the connection and reload.`); return; }
  state = 'menu'; ui.menus.main(); if (came.note) ui.menus.say(came.note); if (came.code) ui.menus.offer(came.code); audio.setMenu(true); audio.music('menu'); last = performance.now(); requestAnimationFrame(frame); unveil(); App.changed = () => ui.menus.news(); App.keep(); /* never waits, never throws */ App.back(() => window.dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape', key: 'Escape', bubbles: true }))); setInterval(() => { if (!document.hidden && state === 'menu') Cloud.check(); }, 60000); for (const n of ['pointerdown', 'pointerup', 'touchend', 'click']) document.addEventListener(n, () => { if (audio.ctx?.state !== 'running') audio.unlock(); }, { capture: true, passive: true });
  window.claude?.hot?.snapshot?.(() => ({ save: game && !game.over ? game.state() : null })); if (data.save) start({ saved: data.save }); if (/[?&]dev\b/.test(location.search)) window.T = { touch, THREE, P, get world() { return world; }, set, ui, MENU, host, audio, hands, models, cam, keys, gov, pace, get game() { return game; }, get state() { return state; }, start, pause, turn, smooth }; window.__ready = true;
}
if (window.claude?.hot?.ready) window.claude.hot.ready(boot); else boot(window.claude?.hot?.data ?? {});
