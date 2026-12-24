// The pages that make the game at home on a device: on the home screen, the same games on every device, and the way from the old page to the new address.
import { h, add, fill, put, icon, btn } from './dom.js';
import { Saves } from '../game/save.js';
import { App } from '../app/app.js';
import { Cloud, cleanCode, showCode } from '../app/cloud.js';
import { HOME, HERE, OWN, APPLE, SAFARI, WEEK, GUEST, INSIDE } from '../app/home.js';
import { qrPath } from '../app/qr.js';
import { PHONE } from '../device.js';

const steps = (...l) => h('ol', { class: 'steps' }, l.map(([ic, t, d], i) => h('li', {}, h('b', { class: 'n' }, String(i + 1)), h('div', {}, h('b', {}, t), d ? h('p', {}, d) : null), ic ? h('span', { class: 'look' }, icon(ic)) : null)));
const square = (text) => { const { size, d } = qrPath(text); return h('div', { class: 'qr', role: 'img', 'aria-label': 'A square code for the camera of a phone', html: `<svg viewBox="0 0 ${size} ${size}" shape-rendering="crispEdges"><path d="${d}"/></svg>` }); };
const twice = (t, again, act, cls) => { const b = btn(t, () => { if (b.dataset.armed) return act(); b.dataset.armed = 1; b.lastChild.data = again; setTimeout(() => { delete b.dataset.armed; b.lastChild.data = t; }, 3500); }, { cls }); return b; }; // for what cannot be undone
const plainAddress = HOME.replace('https://', '').replace(/\/$/, '');

export async function copy(text, box) { // true when it worked
  if (box) { box.value = text; box.focus(); box.select(); try { if (document.execCommand('copy')) return true; } catch { /* the newer way below */ } }
  try { await navigator.clipboard.writeText(text); return true; } catch { /* the older way */ } const t = h('textarea', { style: 'position:fixed;opacity:0', readonly: true }); t.value = text; document.body.append(t); t.select(); let ok = false; try { ok = document.execCommand('copy'); } catch { /* by hand, then */ } t.remove(); return ok;
}

export const AppUI = {
  // ---- on the home screen ----
  appName() { return PHONE || APPLE ? 'Add to home screen' : SAFARI ? 'Add to the Dock' : 'Install on this computer'; },
  appWhy() { return WEEK && !Cloud.link ? 'An app keeps your saves for good' : 'Full screen, and it plays without internet'; },
  appPage() {
    const ua = navigator.userAgent, msg = h('p', { class: 'soft', role: 'status' }), where = PHONE || APPLE ? 'home screen' : SAFARI ? 'Dock' : 'computer';
    const way = GUEST ? [h('p', {}, `This window belongs to another app, which cannot do that. Open the game in ${APPLE ? 'Safari' : 'Chrome'} first.`), h('p', { class: 'address' }, plainAddress), h('div', { class: 'row' }, btn('Copy the address', async () => put(msg, await copy(HERE) ? `Copied. Paste it into ${APPLE ? 'Safari' : 'Chrome'}.` : 'Type it in by hand, then.'), { cls: 'main', icon: 'copy' })), msg]
      : App.added ? h('p', { class: 'ok' }, `Done. Look for Tamarack Lake on your ${where}, and play it there from now on.`)
      : App.oneTap() ? h('div', { class: 'row' }, btn(PHONE ? 'Add it now' : 'Install it now', async () => { await App.install(); if (this.page === 'app') this.redraw(); }, { cls: 'main wide', icon: 'addbox' }))
      : APPLE ? steps(['share', 'Tap Share', /CriOS|FxiOS|EdgiOS/.test(ua) ? 'You find it beside the address, or in the menu of the browser.' : 'If you do not see it, tap the three dots beside the address first.'], ['addbox', 'Choose Add to Home Screen', 'It is further down the list.'], [null, 'Tap Add', 'If it says Open as Web App, leave that switched on.'])
      : SAFARI ? steps([null, 'Open the File menu', 'At the top of the screen, while Safari is in front.'], ['addbox', 'Choose Add to Dock'], [null, 'Click Add'])
      : steps(['kebab', 'Open the menu of your browser'], ['addbox', 'Choose Install, or Add to Home screen'], [null, 'Confirm it']);
    const kept = !Saves.latest() ? null : SAFARI ? (Cloud.link ? 'Your saved games come along.' : 'Your newest saved game comes along the first time you open it. Play there from then on: the app and Safari do not share what they save.') : 'Your saved games are there as well.';
    return [this.appName(), [h('p', { class: 'lead' }, 'Then it opens from its own picture like any other app, fills the screen, and plays without internet.'), way, h('div', { class: 'after' }, kept ? h('p', {}, kept) : null, WEEK ? h('p', {}, 'Safari clears what a website has saved when you have not opened it for a week. An app keeps it.') : null, h('p', { class: 'soft' }, `The first time it opens, it fetches the whole game, about ${App.size()} MB. After that it needs no connection.`))]];
  },
  keepRow() { // in Settings: how much of the game is on this device, and a way to fetch the rest
    if (!App.can) return null; const t = h('p', { class: 'soft', role: 'status' }), get = h('button', { class: 'btn', 'data-k': 'rest', onclick: () => App.everything() }), r = h('div', { class: 'row' }, get);
    this.kept = () => { const n = App.have; put(t, n === null ? 'Looking at what is on this device.' : App.whole ? 'The whole game is on this device. It plays without internet.' : App.busy ? `Fetching the rest. ${n} of ${App.need} files are here.` : 'Part of the game is on this device. With the rest, all three places play without internet.'); put(get, `Get the rest, ${Math.max(1, App.megabytes())} MB`); r.style.display = n === null || App.whole || App.busy ? 'none' : ''; }; this.kept();
    return [h('h3', {}, 'Without internet'), t, r];
  },
  // ---- the same games on every device ----
  linkState(short) { const s = Cloud.state; return s === 'lost' ? (short ? 'The code was erased' : 'This code has been erased. Your games are still on this device.') : Cloud.busy ? 'Checking' : s === 'offline' ? (short ? 'No connection right now' : 'No connection right now. New saves go up as soon as there is one.') : s === 'ok' ? (short ? 'Up to date' : `Up to date. Last checked at ${new Date(Cloud.link?.at || Date.now()).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}.`) : 'Not checked yet'; },
  gameLine(d) { return h('li', {}, h('b', {}, `${this.dayOf(d)}, ${this.ui.clock(d.t % 24)}`), h('span', {}, this.placeOf(d))); },
  codeBox(use, msg) { const box = h('input', { type: 'text', class: 'codein', placeholder: 'ABCD-2345', maxlength: '12', autocomplete: 'off', autocapitalize: 'characters', autocorrect: 'off', spellcheck: false, enterkeyhint: 'go', 'aria-label': 'Code from the other device', value: this.typed || '', oninput: () => { this.typed = box.value; } }); const go = () => { const c = cleanCode(box.value); if (c) use(c); else put(msg, 'A code has eight letters and numbers. There is no O, I, L, 0 or 1 in it.'); }; box.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); go(); } }); return h('div', { class: 'row codeline' }, box, btn('Use it', go)); },
  devicesPage() {
    const T = 'Other devices', F = this.found, msg = h('p', { class: 'why', role: 'status' }); this.said = msg; if (F) return [T, this.foundBody(F)]; const L = Cloud.link; if (L) return [T, this.linkedBody(L)];
    const mine = [h('h3', {}, 'Is your game on this device?'), h('p', {}, 'Get a code and enter it once on the other device. From then on both have the same saved games.'), h('div', { class: 'row' }, btn('Get a code', async (e) => { e.currentTarget.disabled = true; try { await Cloud.open(); this.typed = ''; } catch (x) { this.trouble = x.status === 429 ? 'No more codes today. Try again tomorrow.' : 'There is no connection. Try again when you are online.'; } this.redraw(); }, { cls: 'main' }))];
    const theirs = [h('h3', {}, 'Do you have a code from another device?'), this.codeBox((c) => this.offer(c), msg)]; if (this.trouble) { put(msg, this.trouble); this.trouble = null; }
    return [T, [h('p', { class: 'lead' }, 'Stop on one device and go on with the same game on another.'), Saves.latest() ? [mine, theirs] : [theirs, msg, mine], Saves.latest() ? msg : null, h('div', { class: 'after' }, h('p', { class: 'soft' }, 'There is no account. Anybody who knows a code can play its games and change them, so each player needs a code of their own.'), h('p', { class: 'soft' }, 'Only the saved games are kept online. A code that nobody uses for a year is erased.'))]];
  },
  foundBody(F) {
    const drop = () => { this.found = null; this.redraw(); }, again = h('div', { class: 'row' }, btn('Try again', () => { if (F.state === 'gone') drop(); else this.offer(F.code); }, { cls: 'main' }), btn('Not now', drop)), c = showCode(F.code);
    if (F.state === 'look') return h('p', { class: 'lead' }, `Looking for the games of ${c}`); if (F.state === 'gone') return [h('p', { class: 'lead' }, `There is no code ${c}. Check every letter and number.`), again]; if (F.state === 'offline') return [h('p', { class: 'lead' }, 'There is no connection right now.'), again];
    if (F.state === 'join') return h('p', { class: 'lead' }, 'Bringing them here'); const n = F.games.length;
    return [h('p', { class: 'lead' }, n ? `${n > 1 ? 'These games are' : 'This game is'} waiting under the code ${c}.` : `The code ${c} is good, but nothing has been saved under it yet.`), n ? h('ul', { class: 'games' }, F.games.slice(0, 5).map(({ data }) => this.gameLine(data)), n > 5 ? h('li', {}, h('span', {}, `and ${n - 5} more`)) : null) : null,
      Saves.latest() ? h('p', {}, n ? 'The game that is on this device now is kept. You find it under Load game.' : 'The games on this device go there.') : null, Cloud.link && Cloud.link.code !== F.code ? h('p', {}, `This device no longer uses the code ${showCode(Cloud.link.code)} then.`) : null,
      h('div', { class: 'row foot' }, btn(n ? 'Bring them here' : 'Use this code', async () => { F.state = 'join'; this.redraw(); const ok = await Cloud.join(F.code); this.found = null; this.typed = ''; this.say(ok ? 'Both devices have the same saved games now.' : 'There is no connection right now. The games come as soon as there is one.'); if (this.page === 'devices') this.back(); }, { cls: 'main wide' }), btn('Not now', drop))];
  },
  async offer(code) { if (Cloud.link?.code === code) { this.found = null; Cloud.sync(); return this.open('devices'); } const F = this.found = { code, state: 'look' }; this.open('devices'); try { const g = await Cloud.peek(code); F.state = g ? 'here' : 'gone'; F.games = g; } catch { F.state = 'offline'; } if (this.found === F && this.page === 'devices') this.redraw(); },
  linkedBody(L) {
    const url = `${HERE}#code=${L.code}`, note = h('p', { class: 'soft', role: 'status' }), lost = Cloud.state === 'lost', st = h('p', { class: 'state' + (lost ? ' why' : ''), role: 'status' }, this.linkState()); this.stateLine = st;
    if (lost) return [st, h('div', { class: 'row' }, btn('Get a new code', () => { Cloud.leave(); this.redraw(); }, { cls: 'main' }))];
    return [h('div', { class: 'linked' }, square(url), h('div', {}, h('p', {}, 'Your code'), h('p', { class: 'thecode' }, showCode(L.code)), h('p', {}, PHONE ? 'On the other device, open the game, choose Other devices and enter it there. A phone or tablet can also point its camera at the square.' : 'Point the camera of a phone or tablet at the square. Or open the game there, choose Other devices and enter the code.'))), st,
      h('div', { class: 'row' }, btn('Check now', () => Cloud.sync()), btn('Copy a link with the code', async () => put(note, await copy(url) ? 'Copied. Send it to your own devices only: whoever opens it gets your games.' : 'That did not work here. Enter the code by hand.'), { icon: 'copy' })), note,
      h('div', { class: 'after' }, h('p', { class: 'soft' }, 'Anybody who knows the code can play these games and change them, so each player needs a code of their own.')),
      h('details', { class: 'code' }, h('summary', {}, 'Stop, or use another code'), h('p', { class: 'soft' }, 'If you stop here, this device keeps its games and no longer follows the others. If you erase the online copy, the code is gone for good and every device keeps what it has.'), h('div', { class: 'row' }, btn('Stop on this device', () => { Cloud.leave(); this.redraw(); }), twice('Erase the online copy', 'Erase it for good?', async () => { try { await Cloud.erase(); } catch { put(note, 'There is no connection. Nothing was erased.'); return; } this.redraw(); }, 'grave')))];
  },
  // ---- one saved game in a link, with no code and nothing kept online ----
  sendRow(d, title = 'Send this game to another device', else_ = 'Use the save code below.') { // for the Save and Load pages, and for the way to the new address
    if (!(OWN || INSIDE) || !d) return null; const msg = h('p', { class: 'soft', role: 'status' }), make = Saves.pack(d).then((t) => `${HERE}#save=${t}`); let link = null; make.then((t) => { link = t; }); const hand = PHONE && !!navigator.share;
    return h('div', { class: 'send' }, h('h3', {}, title), h('p', { class: 'soft' }, 'The whole game is inside a link. Open the link on the other device, and the game is there.'), h('div', { class: 'row' }, btn(hand ? 'Send it' : 'Copy the link', async () => { const t = link || await make; if (hand) { try { await navigator.share({ title: 'Tamarack Lake', url: t }); return; } catch (e) { if (e?.name === 'AbortError') return; } } put(msg, await copy(t) ? 'Copied. It is a long one. Paste it into a message to yourself.' : 'That did not work here. ' + else_); }, { icon: hand ? 'share' : 'copy' })), msg);
  },
  // ---- on the old page: the way to the new address ----
  movedPage() {
    const l = [...Saves.list(), ...Saves.earlier()].filter((s) => s.data).sort((a, b) => b.data.when - a.data.when), go = (d) => { const a = h('a', { class: 'btn main', href: HOME, target: '_blank', rel: 'noopener' }, 'Take it along'); Saves.pack(d).then((t) => { a.href = `${HOME}#save=${t}`; }); return a; };
    return ['The new address', [h('p', { class: 'lead' }, 'The game has an address of its own now. There it works like an app on a phone or tablet, keeps your saved games, and anybody you send the address to can play.'), h('p', { class: 'address' }, h('a', { href: HOME, target: '_blank', rel: 'noopener' }, plainAddress)), l.length ? [h('h3', {}, l.length > 1 ? 'Take your saved games along' : 'Take your saved game along'), l.map(({ data: d }) => h('div', { class: 'slot take' }, h('div', { class: 'tx' }, h('b', {}, `${this.dayOf(d)}, ${this.ui.clock(d.t % 24)}`), h('p', {}, this.placeOf(d))), go(d))), this.sendRow(l[0].data, l.length > 1 ? 'Or send the newest one to another device' : 'Or send it to another device', 'Press Take it along, and send it from there.')] : null, h('p', { class: 'soft after' }, 'Everything here stays as it is, so you can come back.')]];
  },
  // ---- a line on the menu that says what just happened ----
  say(t) { this.word = t; if (this.state === 'main') this.news(); },
  tell(t) { // something the player has to know now, on whatever is open
    const s = this.page && this.side.querySelector('.scroll'); if (!s) { if (this.state === 'main') this.say(t); else if (this.fullMsg) put(this.fullMsg, t); return; } let p = s.querySelector('.why.now'); if (!p) { p = h('p', { class: 'why now', role: 'alert' }); s.prepend(p); } put(p, t); s.scrollTop = 0;
  },
  news() { // something outside the game changed: what another device did, a newer version, what is kept here
    if (this.page === 'settings') this.kept?.(); if (this.state !== 'main') { if (this.page === 'devices' && !this.found && Cloud.link) put(this.stateLine, this.linkState()); return; } if (this.held) { this.due = true; return; } // nothing is redrawn under a finger that is still down
    const B = () => [...this.cover.querySelectorAll('button')], at = B().indexOf(document.activeElement); this.drawMain(); if (at >= 0) B()[at]?.focus({ preventScroll: true }); if (this.page === 'load' || this.page === 'app') this.redraw(); else if (this.page === 'devices' && !this.found && Cloud.link) { if (this.side.querySelector('.thecode') && Cloud.state !== 'lost') put(this.stateLine, this.linkState()); else this.redraw(); }
  },
};
