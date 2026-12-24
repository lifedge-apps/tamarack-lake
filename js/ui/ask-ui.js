// The questions the game asks before something you worked for is gone, and the way to get it back.
import { h } from './dom.js';
import { name } from '../game/items.js';
import { spec } from '../game/build.js';
import { WARM } from '../game/season-core.js';

const WAKE = 650; // milliseconds before a yes can be pressed, so a hurried second press is never an answer
const long = (min) => (min < 1.5 ? 'a minute' : min < 50 ? `${Math.round(min)} minutes` : min < 90 ? 'about an hour' : `${Math.round(min / 60)} hours`);
const pile = (ui, o) => h('div', { class: 'need' }, Object.entries(o).map(([k, n]) => h('span', { title: name(k) }, ui.pic(k), h('b', {}, String(n)), h('i', {}, name(k)))));

export const AskUI = {
  ask(title, body, no, yes, act, o = {}) { // opens on the safe answer; closing the card any other way means no
    const Y = h('button', { class: 'btn ' + (o.cls || 'grave'), disabled: true, 'data-k': 'yes', onclick: () => { this.closePanels(true); act(); } }, yes), N = h('button', { class: 'btn main', 'data-k': 'no', onclick: () => { this.closePanels(); o.no?.(); } }, no);
    setTimeout(() => { Y.disabled = false; }, WAKE); this.show({ el: this.box(title, h('div', { class: 'prose asking' }, body, h('div', { class: 'row foot' }, N, Y)), { cls: 'small' }), focus: () => N });
  },
  takeApart(g, b) { // nothing you have built comes down at one press
    const B = g.builds, n = g.buildName(b).toLowerCase(), net = b.id === 'gillnet', done = b.prog >= 1, back = B.yields(b), pct = Math.round((g.season ? g.season.share(b) : b.prog) * 100), S = g.season;
    const roof = S && done && b.id in WARM && !B.list.some((q) => q !== b && q.prog >= 1 && q.id in WARM);
    this.ask(net ? 'Take the net in?' : `Take the ${n} apart?`, [
      h('p', { class: 'lead' }, net ? 'Do you really want to take it in? It catches nothing until you set it again.' : `Do you really want to take it apart? ${done ? `Building it again takes ${long(B.minutes(b.id))} of work.` : pct > 0 ? `It is ${pct}% built.` : 'Nothing is built yet.'}`),
      Object.keys(back).length ? [h('p', { class: 'soft' }, 'You get back'), pile(this, back)] : null,
      roof ? h('p', {}, `You will have no roof then${S.store.s.length ? ', and your camp stores stay out of reach until you have one again' : ''}.`) : null,
      B.holds(b) ? h('p', {}, 'What is in it goes into your pack.') : null,
    ], net ? 'Leave it in' : 'Keep it', net ? 'Take it in' : 'Take it apart', () => g.work(net ? 'Hauling in the net' : 'Taking it apart', 6, () => { B.takeDown(b); if (spec(b.id).min >= 30) this.advice({ soon: 1, tag: 'down', ic: 'hammer', t: `The ${n} is down`, b: 'If you did not mean it, you can put it back up. It takes only what came out of it.', k: g.advice.key('B', 'to put it back up', 'Open the pack, then Build') }); }, { sound: ['branch_snap', 'craft_wood'] }));
  },
  playedOn(theirs, go) { // the game that is open here has gone on on another device
    const M = this.menus, g = this.game, at = (d) => `${M.dayOf(d)}, ${this.clock(d.t % 24)}`; this.ask('You played on somewhere else', [h('p', { class: 'lead' }, `On your other device this game is at ${at(theirs)}. Here it is at ${at({ t: g.t, mode: g.mode })}.`), h('p', { class: 'soft' }, 'The one you leave is kept under Load game.')], 'Go on from there', 'Stay with this one', () => {}, { cls: ' ', no: go });
  },
  giveBack(g) { // an old save, from before the game asked
    const B = g.builds, D = B.offer(); if (!D?.free) return; const n = spec(D.id).n.toLowerCase(), half = B.half(D.id); D.told = 1; const go = h('button', { class: 'btn main', 'data-k': 'back', onclick: () => { this.closePanels(true); B.free(); } }, `${D.sure ? '' : 'Yes, '}${half ? 'finish it' : 'choose the spot'}`.replace(/^./, (c) => c.toUpperCase()));
    this.show({ el: this.box(D.sure ? `You can have your ${n} back` : `Did you lose a ${n}?`, h('div', { class: 'prose asking' }, h('p', { class: 'lead' }, `The game used to take a building apart at a single press, without asking. ${D.sure ? 'That should not cost you days of work.' : `If that happened to your ${n}, finished or half built, you can have it back.`}`), h('p', {}, half ? `${D.sure ? 'You have already started a new one. It' : 'The one you are building'} can be finished right now, for nothing.` : 'It comes back finished, for nothing. Choose where it should stand.'), h('div', { class: 'row foot' }, go, h('button', { class: 'btn', onclick: () => { if (!D.sure) B.down = null; this.closePanels(); } }, D.sure ? 'Later' : 'No, I did not')), D.sure ? h('p', { class: 'soft' }, 'If you choose Later, it waits at the top of the Build page.') : null), { cls: 'small' }), focus: () => go });
  },
};
