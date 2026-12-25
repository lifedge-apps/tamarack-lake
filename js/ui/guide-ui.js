// The field guide on screen: the small card when a page opens, the pages themselves, the friendly guess, and the dares.
import { h, fill, icon, key } from './dom.js';
import { SECTIONS } from '../game/guide.js';
import { DARES, Shelf, dareText, share } from '../game/dares.js';
import { WORLDS } from '../world/worlds/index.js';

const SEC = Object.fromEntries(SECTIONS.map((s) => [s[0], { t: s[1], ic: s[2] }]));
const ONE = { fish: 'fish', green: 'plant', wild: 'animal', how: 'skill', fun: 'thing to do' };
const btn = (t, act, o = {}) => h('button', { class: 'btn ' + (o.cls || ''), 'data-k': o.k || null, onclick: act }, o.icon ? icon(o.icon) : null, t);
let pen = null, wait = null; // the drawings are fetched once, when the first game begins
export const GuideUI = {
  pens() { return (wait ||= import('./draw/index.js').then((m) => { pen = m; }).catch(() => { wait = null; })); },
  sketch(k, bare, ic = 'leaf') { return k && pen?.has(k) ? h('div', { class: 'sk dr', 'aria-hidden': 'true', html: pen.draw(k, bare) }) : h('div', { class: 'sk none', 'aria-hidden': 'true' }, icon(ic)); },
  hears(p) { this.audio?.play(p.call, { gain: 0.9, rate: p.rate || 1, bus: 'ui', wet: 0, quiet: true }); },
  // ---- cards while you play ----
  guideCard(q) {
    const G = this.game?.journal.guide, tch = !!this.touch?.on; if (!G) return; const put = (o) => this.hud.toast({ card: true, guide: true, hot: 0, ...o }), how = (w) => (tch ? [['', 'Tap to ' + w.toLowerCase()]] : [['L', w]]);
    if (q.id) { const p = G.by.get(q.id); return put({ over: 'New in your field guide', t: p.n, b: p.tell, art: p.art, ic: SEC[p.sec].ic, k: how('Read the page'), act: () => this.openGuide(p.id) }); }
    if (q.many) { const n = q.many.map((id) => G.by.get(id).n), a = n.slice(0, 6).join(', '); return put({ over: 'New in your field guide', t: `${n.length} new pages`, b: n.length > 6 ? `${a} and ${n.length - 6} more.` : a + '.', ic: 'book', k: how('Open the guide'), act: () => this.openGuide() }); }
    if (q.intro !== undefined) return put({ over: 'New in your journal', t: 'Your field guide', b: q.intro ? `${q.intro === 1 ? 'One page is' : q.intro + ' pages are'} open already, for what you have met so far. Every new fish, tree, animal and skill opens another.` : 'Every new fish, tree, animal and skill you meet opens a page.', ic: 'book', k: how('Open the guide'), act: () => this.openGuide() });
    if (q.voice) { const Q = G.voice(q.voice); return put({ over: 'Listen', t: 'Whose voice was that?', b: 'Something called just now. Do you know it?', ic: 'sound', k: how('Take a guess'), act: () => this.askName(Q), gone: () => G.meet(q.voice) }); }
    if (q.ask) return put({ over: 'Only if you like', t: 'Can you name it?', b: q.ask.q, art: q.ask.art, bare: true, ic: 'help', k: how('Take a guess'), act: () => this.askName(q.ask) });
    if (q.tip) return put(q.tip);
  },
  cardKey() { const H = this.hud, o = H.shown; if (!o?.act || !(H.toastT > 0) || this.busy) return false; H.drop(true); o.act(); return true; }, // L, or a finger on the card
  openGuide(id) {
    const g = this.game; if (!g || g.over || g.sleeping || g.working || g.lapse || this.cur?.fixed) return; if (id === undefined && this.cardKey()) return; if (this.cur?.tab === 'journal' && id === undefined) return this.closePanels(); const G = g.journal.guide; this.jpage = 'guide'; this.gp ||= { sec: 'fish', id: null }; if (id) { this.gp = { sec: G.by.get(id).sec, id }; } else { this.gp.id = null; const f = G.fresh.length ? G.by.get(G.fresh[G.fresh.length - 1]) : null; if (f) this.gp.sec = f.sec; } if (this.cur) this.closePanels(true); this.open('journal');
  },
  dareMet(d) { const g = this.game, x = dareText(d, g.mode, g.wid); this.hud.toast({ card: true, guide: true, hot: 0, over: 'Challenge met', t: 'You can.', b: x.t, ic: d.ic, k: this.touch?.on ? [['', 'Tap to see the others']] : [['L', 'See the others']], act: () => { this.openGuide(); this.goPage('dares'); } }); this.audio?.ui('objective'); },
  guideSum(g) { const [a, b] = g.journal.guide.count(); return `${a} of ${b} pages`; },
  goPage(k) { this.jpage = k; this.cur?.update?.(true); },
  // ---- the pages in the journal ----
  guidePage(g, draw) {
    const G = g.journal.guide, S = (this.gp ||= { sec: 'fish', id: null }); if (!pen) this.pens().then(() => { if (this.cur?.tab === 'journal' && pen) draw(); }); const go = (o) => { Object.assign(S, o); draw(true); this.audio?.play('page', { gain: 0.45 }); };
    if (S.id && G.has(S.id)) return this.guideEntry(g, G, G.by.get(S.id), go); const [n, all] = G.count(), l = G.list(S.sec), on = l.filter((p) => G.has(p.id)), off = l.filter((p) => !G.has(p.id)); if (l.length && !on.length && S.auto === undefined) { S.auto = 1; } on.sort((a, b) => G.fresh.includes(b.id) - G.fresh.includes(a.id));
    return h('div', { class: 'fg' }, h('p', { class: 'lead' }, `${n} of ${all} pages. ${n ? 'A page opens the first time you meet something.' : 'It is empty now. A page opens the first time you meet a fish, a tree, an animal, or learn how a thing is done.'}`),
      h('div', { class: 'fgs', role: 'tablist' }, SECTIONS.map(([k, t, ic]) => { const [a, b] = G.count(k), f = G.newIn(k); return h('button', { role: 'tab', class: k === S.sec ? 'on' : '', 'aria-selected': String(k === S.sec), 'data-k': 's' + k, onclick: () => go({ sec: k, id: null }) }, icon(ic), h('span', {}, h('b', {}, t), h('small', {}, `${a} of ${b}`)), f ? h('i', { class: 'nw', 'aria-label': `${f} new` }) : null); })),
      on.length ? h('div', { class: 'fgl' }, on.map((p) => { const nw = G.fresh.includes(p.id); return h('button', { class: 'fge' + (nw ? ' new' : ''), 'data-k': p.id, onclick: () => go({ id: p.id }) }, this.sketch(p.art, true, SEC[p.sec].ic), h('span', {}, h('b', {}, p.n), h('small', {}, nw ? 'New' : G.known[p.id] ? 'You know this one' : this.when(this.g_t(G, p))))); })) : null,
      off.length ? [h('h3', {}, on.length ? 'Still to find' : 'Nothing here yet'), h('ul', { class: 'fgo' }, off.map((p) => h('li', {}, icon(SEC[p.sec].ic), h('span', {}, this.plain(p.clue)))))] : h('p', { class: 'soft' }, 'Every page of this part is open.'),
      n > 2 ? h('div', { class: 'row foot' }, btn('Can you name it?', () => { const Q = G.pick(true); if (Q) this.askName(Q, true); }, { icon: 'help', k: 'quiz' })) : null);
  },
  g_t(G, p) { return G.open[p.id]; },
  guideEntry(g, G, p, go) {
    G.read(p.id); const l = G.list(p.sec).filter((x) => G.has(x.id)), i = l.indexOf(p), prev = l[(i - 1 + l.length) % l.length], next = l[(i + 1) % l.length], part = (t, b, c) => (b ? [h('h3', {}, t), h('p', { class: c || '' }, b)] : null), warn = p.bad ? 'Poisonous. Leave it alone, and wash your hands if you touched it.' : null;
    return h('div', { class: 'fgp' }, h('button', { class: 'btn quiet back', 'data-k': 'back', onclick: () => go({ id: null }) }, icon('left'), SEC[p.sec].t), h('div', { class: 'fgh' }, h('div', { class: 'plate2' }, this.sketch(p.art, false, SEC[p.sec].ic), p.art2 ? this.sketch(p.art2, false) : null), h('div', {}, h('h2', {}, p.n), h('p', { class: 'soft' }, `First met ${this.when(G.open[p.id]).replace(/^Day/, 'on day')}${G.known[p.id] ? '. You can name it.' : '.'}`), p.call ? btn('Hear it', () => this.hears(p), { icon: 'sound', k: 'hear' }) : null, part(p.sec === 'how' || p.sec === 'fun' ? 'How it is done' : 'How to know it', p.know))),
      warn ? h('p', { class: 'warnp' }, icon('poison'), warn) : null, part('One for the dinner table', p.tell), part('Out here', p.here), part('Outside, for real', p.out), p.eat ? h('p', { class: 'eatp' }, icon('leaf'), h('span', {}, typeof p.eat === 'string' ? p.eat + ' ' : '', 'Never eat a wild plant or mushroom unless an expert has held it and said yes.')) : null,
      l.length > 1 ? h('div', { class: 'row foot turnp' }, l.length > 2 ? h('button', { class: 'btn', 'data-k': 'prev', onclick: () => go({ id: prev.id }) }, icon('left'), h('span', {}, prev.n)) : h('span', {}), h('button', { class: 'btn', 'data-k': 'next', onclick: () => go({ id: next.id }) }, h('span', {}, next.n), icon('right'))) : null);
  },
  daresPage(g) {
    const G = g.journal.guide, B = G.dares.tally(); return h('div', { class: 'fg' }, h('p', { class: 'lead' }, 'Nobody has to. But can you?'), h('div', { class: 'darelist' }, G.dares.list().map((d) => this.dareRow(d, g.mode, g.wid, B[d.id] || 0))));
  },
  dareRow(d, m, w, v, where) { const x = dareText(d, m, w), k = Math.min(1, v / x.goal), won = k >= 1; return h('div', { class: 'dare' + (won ? ' won' : '') }, icon(won ? 'check' : d.ic), h('div', {}, h('b', {}, x.t), h('p', {}, x.d), d.yes ? (won ? h('small', {}, 'Done', where || '') : null) : [h('div', { class: 'meter' }, h('i', { style: `width:${Math.round(k * 100)}%` })), h('small', {}, v ? (won ? `Your best: ${d.say(v, this)}` : `So far: ${this.ofGoal(d.say(v, this), d.say(x.goal, this))}`) : `Goal: ${d.say(x.goal, this)}`, v ? where || '' : '')])); },
  ofGoal(a, b) { const [n, ...u] = a.split(' '), w = b.split(' ').slice(1).join(' '); return `${u.length && w.startsWith(u.join(' ')) ? n : a} of ${b}`; }, // 3 of 5 kinds
  // ---- on the start screen: the best of every game there has been ----
  dareLine() { const R = Shelf.best(), l = DARES.map((d) => [d, R[d.id]]), open = l.filter(([d, b]) => !b || share(d.id, b.v, b.w, b.m) < 1); if (!open.length) return 'Every one of them met. Can you do better?'; this.dn ??= Math.floor(Math.random() * 97); const [d, b] = open[this.dn % open.length], x = dareText(d, b?.m || 'ninety', b?.w || 'michigan'); return x.t + (b && !d.yes ? ` Best so far: ${d.say(b.v, this)}.` : ''); },
  dareShelf() { const R = Shelf.best(); return [h('p', { class: 'lead' }, 'Nobody has to. But can you? The best you have done in any game stays here.'), h('div', { class: 'darelist' }, DARES.map((d) => { const b = R[d.id], w = b?.w || 'michigan', m = b?.m || d.only || 'ninety'; return this.dareRow(d, m, w, b?.v || 0, `. ${WORLDS[w]?.card.t || ''}`); }))]; },
  // ---- can you name it? ----
  askName(Q, again) {
    const g = this.game, G = g.journal.guide, body = h('div', { class: 'prose nameit' }), opts = h('div', { class: 'three' }), foot = h('div', { class: 'row foot' }); let done = false; if (!pen) this.pens().then(() => { if (this.cur?.nameit === Q && !done && pen) body.querySelector('.sk')?.replaceWith(this.sketch(Q.art, true)); });
    const pick = (o, i) => { if (done) return; done = true; const up = G.answer(Q, o.ok); this.audio?.ui(o.ok ? 'objective' : 'page'); [...opts.children].forEach((b, j) => { b.disabled = true; b.classList.add(Q.opts[j].ok ? 'yes' : j === i ? 'no' : 'rest'); if (Q.opts[j].ok) b.prepend(icon('check')); }); body.querySelector('.sk')?.replaceWith(this.sketch(Q.art, false));
      const p = Q.p, more = again && G.pages.filter((x) => G.has(x.id)).length > 2; fill(foot, btn(more ? 'Another one' : 'Good to know', () => { if (!more) return this.closePanels(); const n = G.pick(true); if (n) this.askName(n, true); else this.closePanels(); }, { cls: 'main', k: 'ok' }), btn('Read the page', () => { this.closePanels(true); this.openGuide(p.id); }, { k: 'page' })); foot.before(h('p', { class: 'said' + (o.ok ? ' good' : '') }, h('b', {}, o.ok ? 'That is right.' : `Not this time. The answer: ${Q.opts.find((x) => x.ok).t}.`), ' ', Q.why || p.know, up > 0 ? ' And it does him good to know.' : '')); foot.querySelector('.main')?.focus({ preventScroll: true }); };
    fill(opts, Q.opts.map((o, i) => h('button', { class: 'btn', 'data-k': 'o' + i, 'data-quiet': '1', onclick: () => pick(o, i) }, this.touch?.on ? null : h('kbd', {}, String(i + 1)), o.t)));
    fill(foot, btn('Not now', () => this.closePanels(), { cls: 'quiet', k: 'later' }), btn('Do not ask me again', () => { this.set.quiz = false; this.set.save?.(); this.closePanels(); this.hud.say('No more guessing. You can turn it on again under Settings, Play.'); }, { cls: 'quiet', k: 'never' }));
    fill(body, Q.voice ? btn('Hear it again', () => this.hears(Q), { icon: 'sound', k: 'hear' }) : h('p', { class: 'lead' }, Q.q), Q.art ? this.sketch(Q.art, true) : null, opts, foot); if (Q.voice) setTimeout(() => { if (this.cur?.nameit === Q && !done) this.hears(Q); }, 500);
    this.show({ nameit: Q, el: this.box(Q.voice ? 'Whose voice was that?' : 'Can you name it?', h('div', { class: 'scroll' }, body), { cls: 'small guess' }), focus: () => opts.firstChild, key: (e) => { const i = ['Digit1', 'Digit2', 'Digit3'].indexOf(e.code); if (i >= 0 && !done && Q.opts[i]) { pick(Q.opts[i], i); return true; } return false; }, close: () => { if (Q.voice && !done) G.meet(Q.p.id); } });
  },
};
export { key };
