// The ninety days on paper: planning the shifts, what the mornings bring, the days going by, and how it ended.
import { h, fill, put, icon, key } from './dom.js';
import { BUILDS, FISH, name, fits } from '../game/items.js';
import { SLOTS, TASKS, RATIONS, LAST, cap, num } from '../game/season-core.js';
import { DIFF } from '../game/survival.js';
import { spec } from '../game/build.js';
import { W as Here } from '../world/worlds/index.js';
import { clamp } from '../util.js';

const JOB = { fish: ['fish', 'Fish'], hunt: ['paw', 'Hunt'], forage: ['leaf', 'Forage'], wood: ['axe', 'Firewood'], build: ['hammer', 'Build'], water: ['water', 'Water'], rest: ['rest', 'Rest'] };
const btn = (t, act, o = {}) => h('button', { class: 'btn ' + (o.cls || ''), disabled: !!o.off, 'data-k': o.k || null, onclick: act }, o.icon ? icon(o.icon) : null, t);
const comma = (n) => Math.round(n).toLocaleString('en-US'), nth = (n) => n + (n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th');
const spirit = (s) => (s > 75 ? 'High' : s > 50 ? 'Steady' : s > 28 ? 'Low' : s > 10 ? 'Very low' : 'Close to giving up');
const feel = (w) => (w >= 3 ? 'Warm' : w >= 0 ? 'Warm enough' : w > -3 ? 'A little cold' : w > -7 ? 'Cold enough to wake you' : w > -14 ? 'Bitter' : 'Dangerous');
const days = (d) => (d < 0.3 ? 'Nothing' : d < 0.8 ? 'Half a day' : d < 1.5 ? 'About a day' : `${Math.round(d)} days`), nights = (n) => (n < 0.25 ? 'None' : n < 0.75 ? 'Half a night' : n < 2 ? 'One night' : `${Math.floor(n)} nights`);

// ---- the planning page ----
const WHY = {
  last: ['Ninety days are behind you', 'The helicopter lands where it left you on the first day. It is marked on your map.'],
  shelter: ['First, a camp', 'Once a shelter stands and there is a campfire beside it, you can plan a whole day here and let it go by. Until then every hour is yours to play.'],
  fire: ['Your shelter needs a fire', 'Build a campfire within a few steps of it. Then you can hand whole days over from this page.'],
  far: ['You are away from camp', 'Walk back to your shelter to hand the day over.'],
  threat: ['Not now', 'Something is out there with you.'],
};
const THREAT = {
  bear: ['A bear is close by', 'It has smelled your food. Most of them leave when you stand tall, shout and bang on something. If it stays, light a torch or build up the fire.', 'Make a noise'],
  wolf: ['Wolves are close by', 'They are finding out how careful you are. Noise and a good fire usually send them off.', 'Make a noise'],
  moose: ['An angry moose', 'Get the shelter between the two of you and keep still. It loses interest quickly.', 'Keep still'],
  croc: ['A crocodile, close in', 'It is lying just off the bank and watching you. Get well back from the water.', 'Step back'],
  snake: ['A snake by your feet', 'Do not move quickly. Step back and let it go its way.', 'Step back'],
};
export function plan(ui, g) {
  const S = g.season, main = h('div', { class: 'main scroll planner', tabindex: '-1' }), side = h('aside', { class: 'side' }); let P = S.plan.slice(), R = S.ration, sig = '', no = '';
  const go = (n) => { S.plan = P.slice(); S.ration = R; ui.report = null; ui.closePanels(true); S.pass(P, R, n).then((ok) => { if (ok === false) ui.host.grab(); }); };
  const frozen = () => { const q = S.cl.day(g.day).ice; return q >= 0.1 ? (g.chopper() || S.pool.has('shovel') ? 'Cut a hole in the ice and fish straight down.' : 'Through the ice, and you have nothing to cut it with.') : q > 0.015 ? 'The ice is too thin to stand on and too thick to cast through.' : ''; };
  const slot = (s, i, open) => h('div', { class: 'shift' + (open ? '' : ' gone') }, h('div', { class: 'when' }, h('b', {}, s.n), h('span', {}, open ? `${TASKS[P[i]].n}. ${(P[i] === 'fish' && frozen()) || TASKS[P[i]].d}` : 'Already behind you today.')), h('div', { class: 'picks', role: 'radiogroup', 'aria-label': s.n }, Object.keys(JOB).map((k) => h('button', { role: 'radio', 'aria-checked': String(P[i] === k), 'aria-label': TASKS[k].n, title: TASKS[k].n, class: P[i] === k ? 'on' : '', disabled: !open, 'data-k': `s${i}${k}`, onclick: () => { P[i] = k; S.plan = P.slice(); draw(true); } }, icon(JOB[k][0]), h('span', {}, JOB[k][1])))));
  function work() { // what stands half done, or what could be started
    const j = S.job(); if (j) { const m = Object.entries(g.builds.missing(j)), big = spec(j.id).big; return [h('h3', {}, 'Under construction'), h('div', { class: 'jobrow' }, ui.pic('b_' + j.id, 'lg'), h('div', {}, h('b', {}, `${spec(j.id).n}, ${Math.round(S.share(j) * 100)}% done`), h('p', {}, big && m.length ? `Still to cut and carry: ${m.map(([k, n]) => `${n} ${name(k).toLowerCase()}`).join(', ')}. A building shift does the hauling too.` : 'Give it a building shift and it moves along.')))]; }
    const c = S.camp(), has = (id) => g.builds.list.some((b) => b.id === id), skip = { signal_fire: 1, fire_ring: c.fire, bough_bed: c.bed || !c.kind, leanto: c.kind, tarp_shelter: c.kind, logshelter: c.kind === 'logshelter', bark_hut: c.kind === 'bark_hut', shade: has('shade'), reflector: has('reflector') || !c.fire, woodstack: has('woodstack'), stash: c.box, cache: c.box > 1, smoker: has('smoker'), soak: c.soak, icehole: !(g.world.col.ice >= 0.1), gillnet: g.world.col.ice > 0.012, fishtrap: g.world.col.ice > 0.012 };
    const l = BUILDS.filter((b) => fits(b, 'ninety', g.hot) && !skip[b.id] && (b.big || g.inv.can(g.builds.cost(b.id)))); return [h('h3', {}, 'Start something'), no ? h('p', { class: 'why' }, no + '.') : null, l.length ? h('div', { class: 'chips' }, l.map((b) => h('button', { class: 'chip', title: b.d, 'data-k': 'b' + b.id, onclick: () => { const r = g.builds.raise(b.id); no = typeof r === 'string' ? r : ''; if (!no) { g.audio?.play('craft_wood'); if (!P.includes('build')) { const o = S.left(); P[o[1] ?? o[0] ?? 1] = 'build'; S.plan = P.slice(); } } draw(true); } }, ui.pic('b_' + b.id), h('span', {}, h('b', {}, b.n), h('small', {}, b.big ? `${Math.max(1, Math.round((b.min + Object.values(b.cost).reduce((a, n) => a + n, 0) * 5) / 210))} shifts of work` : ui.dur(b.min / 60)))))) : null, h('p', { class: 'soft' }, l.length ? 'It goes up on the nearest good ground by your camp. To choose the spot yourself, use the Build page.' : 'Nothing you have the materials for. A foraging shift brings in poles, bark and cord.')];
  }
  function draw() {
    const why = S.why(), beast = why === 'threat' && THREAT[g.animals.threat()], left = S.left(), w = S.cl.read(g.day, (c) => ui.temp(c)), rep = ui.report && ui.report.day === g.day && ui.report.seed === g.seed ? ui.report.reps : null; const top = main.scrollTop, a = document.activeElement?.dataset?.k;
    fill(main, rep ? report(ui, g, rep) : null, h('h2', {}, g.day > LAST ? 'The last morning' : `Day ${g.day} of ${LAST}`), h('p', { class: 'lead' }, `${S.cl.date(g.day).s}. ${w.now} `, h('span', { class: w.warn ? 'why' : '' }, w.next)),
      why ? h('div', { class: 'slip' }, h('b', {}, (beast || WHY[why])[0]), h('p', {}, (beast || WHY[why])[1]), beast ? h('div', { class: 'row' }, btn(beast[2], () => S.scare(), { k: 'gos' })) : why === 'shelter' || why === 'fire' ? h('div', { class: 'row' }, btn('Open the Build page', () => ui.open('build'), { k: 'gob' })) : why === 'last' && g.plane.st === 'away' && g.plane.next - g.t > 0.3 ? [h('p', {}, `It comes at about ${ui.clock(Math.round((g.plane.next % 24) * 2) / 2)}.`), h('div', { class: 'row' }, btn('Sit and wait for it', () => S.wait(), { k: 'gow' }))] : null) : null,
      g.day > LAST || why === 'shelter' ? null : [h('h3', {}, 'Today'), SLOTS.map((s, i) => slot(s, i, left.includes(i))), h('h3', {}, 'What you eat'), h('div', { class: 'seg wide ration', role: 'radiogroup', 'aria-label': 'What you eat' }, RATIONS.map((r, i) => h('button', { role: 'radio', 'aria-checked': String(R === i), class: R === i ? 'on' : '', 'data-k': 'r' + i, onclick: () => { R = i; S.ration = i; draw(true); } }, h('b', {}, r.n), h('small', {}, `${comma(r.kcal)} calories`)))),
        h('div', { class: 'row foot pass' }, btn(left.length ? (left.length < 4 ? ['Pass the rest', h('span', { class: 'xs' }, ' of the day')] : 'Pass the day') : 'Pass the night', () => go(1), { cls: 'main wide', off: !!why, k: 'go' }), btn([h('span', { class: 'xs' }, 'Up to '), '3 days'], () => go(3), { off: !!why, k: 'go3' }), btn([h('span', { class: 'xs' }, 'Up to '), '7 days'], () => go(7), { off: !!why, k: 'go7' }), h('p', { class: 'soft' }, 'The days stop as soon as something needs you.')), work()]);
    main.scrollTop = top; if (a) main.querySelector(`[data-k="${a}"]:not(:disabled)`)?.focus({ preventScroll: true }); status();
  }
  function status() {
    const o = S.outlook(), row = (a, b, c) => h('div', {}, h('dt', {}, a), h('dd', {}, b, c ? h('small', {}, c) : null)); fill(side, h('h3', {}, 'How you stand'), h('dl', { class: 'kv' }, row('Weight', ui.weight(o.kg), o.lost > 0.2 ? `down ${ui.weight(o.lost)}` : null), row('They pull you out at', ui.weight(o.line)), row('Food in store', days(o.foodDays)), row('Firewood', nights(o.nights)), row('Shelter', o.c.kind ? spec(o.c.kind).n + (o.c.hurt ? ', torn' : '') : 'None'), g.hot ? null : row('Tonight', o.c.kind ? feel(o.warm) : 'Dangerous'), row('Spirit', spirit(o.spirit), o.spirit < 55 && o.blue ? o.blue : null), row('To light a fire', o.spark === 'ferro' ? 'Ferro rod' : o.spark ? `${o.spark} matches` : 'Nothing')), chart(ui, S));
  }
  const mark = () => `${g.day}|${Math.floor(g.hour * 4)}|${S.why()}|${S.job()?.n || 0}|${Math.round((S.job()?.prog || 0) * 50)}|${g.inv.s.length}|${g.inv.weight.toFixed(1)}`;
  return { el: h('div', { class: 'cols' }, main, side), update: (first) => { const m = mark(); if (first || m !== sig) { sig = m; draw(); } }, focus: () => main.querySelector('[data-k="go"]:not(:disabled)') || main.querySelector('.picks button:not(:disabled)') };
}
function chart(ui, S) { // the line that decides it: your weight, against the weight they fly you out at
  const L = S.log, W = 280, H = 104, x = (d) => 4 + (d - 1) / (LAST - 1) * (W - 8), hi = Math.max(S.st.mass0, ...L.map((r) => r[1])) + 1, lo = S.body.line - 2, y = (v) => 6 + (hi - v) / (hi - lo) * (H - 22); const pts = [[1, S.st.mass0], ...L.map((r) => [r[0] + 1, r[1]])]; if (L.length < 2) return null; const e = pts[pts.length - 1];
  return h('figure', { class: 'chart' }, h('figcaption', {}, 'Your weight, day by day'), h('div', { html: `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Weight from ${ui.weight(S.st.mass0)} on day 1 to ${ui.weight(e[1])} now. They pull you out at ${ui.weight(S.body.line)}."><g class="ax">${[1, 30, 60, 90].map((d) => `<line x1="${x(d)}" x2="${x(d)}" y1="4" y2="${H - 15}"/>`).join('')}</g><line class="cut" x1="4" x2="${W - 4}" y1="${y(S.body.line)}" y2="${y(S.body.line)}"/><polyline points="${pts.map(([d, v]) => `${x(d).toFixed(1)},${y(v).toFixed(1)}`).join(' ')}"/><circle cx="${x(e[0]).toFixed(1)}" cy="${y(e[1]).toFixed(1)}" r="3.2"/><g class="tx">${[1, 30, 60, 90].map((d) => `<text x="${clamp(x(d), 9, W - 9)}" y="${H - 2}">${d}</text>`).join('')}</g></svg>` }));
}
function report(ui, g, reps) { // how the days you handed over went
  const n = reps.length, a = reps[0], z = reps[n - 1], dk = (z.kg1 ?? z.kg) - a.kg, one = (r) => [...r.slots.map((s) => h('li', { class: s.good === false ? 'poor' : '' }, icon(JOB[s.task]?.[0] || 'check'), h('span', {}, s.text))), ...(r.night?.lines || []).map((t) => h('li', {}, icon('moon'), h('span', {}, t)))];
  const sum = (k) => reps.reduce((t, r) => t + (r.night?.[k] || 0), 0); const tail = h('p', { class: 'sum' }, `You ate ${comma(sum('in'))} calories and burned ${comma(sum('out'))}. ${Math.abs(dk) < 0.05 || (sum('in') - sum('out')) * dk < 0 ? 'Your weight held.' : `Weight ${dk < 0 ? 'down' : 'up'} ${ui.weight(Math.abs(dk))}.`}`);
  return h('section', { class: 'rep' }, h('h2', {}, n === 1 ? `How day ${a.day} went` : `How days ${a.day} to ${z.day} went`), n === 1 ? h('ul', {}, one(a)) : reps.map((r, i) => h('details', { open: i === n - 1 }, h('summary', {}, `Day ${r.day}`), h('ul', {}, one(r)))), tail);
}

// ---- what the season asks the screen to do ----
export const SeasonUI = {
  event(c, ok) { // something happens, and it waits for your answer
    const end = (r) => { if (this.cur?.card === c) this.closePanels(true); ok(r); }, sheet = (text, row) => this.show({ fixed: true, card: c, focus: () => this.layer.querySelector('.answers button'), el: h('section', { class: 'sheet box small ev', role: 'dialog', 'aria-label': c.t }, h('header', {}, h('h2', {}, c.t)), h('div', { class: 'scroll' }, h('p', { class: 'lead' }, text), h('div', { class: 'answers' }, row))) });
    const choose = (q) => { const r = q.act(); if (typeof r === 'string') sheet(r, h('button', { class: 'btn main', onclick: () => end({ text: r }) }, 'Go on')); else end(r && typeof r === 'object' ? r : null); };
    sheet(c.b, c.c.map((q, i) => h('button', { class: 'btn' + (i || c.c.length < 2 && q.grave ? '' : ' main') + (q.grave ? ' grave' : ''), onclick: () => choose(q) }, q.l, q.grave ? h('small', {}, 'This ends your ninety days') : null)));
  },
  planned(reps) { this.report = { reps, day: this.game.day, seed: this.game.seed }; this.open('plan'); },
  // ---- days going by ----
  lapseOn(S) { this.closePanels(true); this.lp = { S }; this.host.release(); this.hud.root.classList.add('hide'); this.over.className = 'lapse'; const $ = (this.ln = {}); $.d = h('b'); $.w = h('span'); $.l = h('ol'); fill(this.over, h('div', { class: 'going' }, h('div', { class: 'gh' }, $.d, $.w, h('button', { class: 'btn ghost', onclick: () => S.skip() }, 'Skip ahead')), $.l)); this.over.querySelector('button').focus({ preventScroll: true }); },
  lapseOff() { this.lp = null; this.over.className = ''; this.over.textContent = ''; this.hud.root.classList.remove('hide'); },
  lapseDay(rep, l) { const S = this.lp.S, $ = this.ln, w = S.cl.read(rep.day, (c) => this.temp(c)); put($.d, `Day ${rep.day} of ${LAST}`); put($.w, `${S.cl.date(rep.day).s}. ${w.now}`); $.r = {}; fill($.l, [...l, { i: 4 }].map(({ i, k }) => { const p = h('p', {}, i === 4 ? '' : TASKS[k].n), e = h('li', {}, icon(i === 4 ? 'moon' : JOB[k][0]), h('div', {}, h('b', {}, i === 4 ? 'Night' : SLOTS[i].n), p)); $.r[i] = { e, p }; return e; })); },
  lapseNow(i) { const $ = this.ln; for (const k in $.r) $.r[k].e.classList.toggle('on', +k === i); this.lp.i = i; },
  lapseSlot(q) { const r = this.ln.r[q.i ?? this.lp.i]; if (r) { r.e.classList.add('done'); put(r.p, q.text); } },
  lapseNight(n) { const r = this.ln.r[4]; r.e.classList.add('done'); put(r.p, n.lines.length ? n.lines.slice(0, 2).join(' ') : 'A quiet night.'); },
  // ---- the end of it ----
  tapOut(g) { if (g.over || !g.season) return; this.ask('Call for pickup?', h('p', { class: 'lead' }, `Do you really want to go home? The helicopter lands within the hour and your ninety days end here, on day ${g.day}. There is no way back in.`), 'Stay', 'Call them in', () => g.season.leave('your own call'), { no: () => g.say('You put the radio back.') }); },
  thick(cm) { return this.metric ? `${Math.round(cm)} cm` : cm < 2 ? 'less than an inch' : `${Math.round(cm / 2.54)} in`; },
  seasonStats(g) {
    const S = g.season, T = S.st.tot, b = g.body, best = T.best, fish = best ? FISH[best.sp]?.n || best.sp : null; const rows = [['Weight', `${this.weight(b.mass)}${S.st.mass0 - b.mass > 0.2 ? `, down ${this.weight(S.st.mass0 - b.mass)}` : b.mass - S.st.mass0 > 0.2 ? `, up ${this.weight(b.mass - S.st.mass0)}` : ''}`], ['Fish', T.fish ? `${T.fish}, ${this.weight(T.fishKg)} in all` : 'None'], best ? ['Best fish', `${cap(fish)}, ${this.weight(best.kg)}`] : null, ['Small game', T.small || 'None'], ['Big game', T.big.length ? cap(num(T.big.length)) : 'None'], g.hot ? ['Hottest day', this.temp(T.heat > -90 ? T.heat : 0)] : ['Coldest night', this.temp(T.cold < 90 ? T.cold : 0)], ['Built', g.stats.built], ['Walked', this.dist(g.stats.walked)], g.journal.guide.best.fire > 1 ? ['Longest fire', this.dur(g.journal.guide.best.fire)] : null, ['Field guide', this.guideSum(g)]];
    return h('dl', { class: 'stats' }, rows.filter(Boolean).map(([a, c]) => h('div', {}, h('dt', {}, a), h('dd', {}, String(c)))));
  },
  others(g) { // ten started on the same day
    const o = g.over, l = [...g.season.others.map((q) => ({ n: q.n, p: q.p, d: Math.min(q.d, LAST), why: q.d > o.days && !o.won ? null : q.why })), { n: 'You', d: o.days, why: o.won ? 'flown home' : OUT[o.out]?.[1] || o.out, me: 1 }].sort((a, b) => b.d - a.d || (b.me ? 1 : 0) - (a.me ? 1 : 0)); return h('div', { class: 'ten' }, h('h3', {}, 'Ten started the same day'), h('ol', {}, l.map((q) => h('li', { class: q.me ? 'me' : '' }, h('b', {}, q.n), h('span', {}, q.why === null ? 'still out there' : q.why), h('em', {}, q.why === null ? '' : `day ${q.d}`)))));
  },
  results(g, delay = 0) {
    this.sl = null; this.hud.root.classList.remove('asleep'); const o = g.over; this.over.className = ''; this.over.textContent = ''; this.host.after(delay, () => { if (this.game !== g) return; this.hud.root.classList.add('hide'); const w = OUT[o.out] || ['They came and got you.'], place = o.place === 1 ? 'You lasted longer than all nine others.' : `You came ${nth(o.place)} of ten.`; const next = { explorer: 'woodsman', woodsman: 'voyageur' }[g.diff];
      this.finish(o.won ? 'won long' : 'dead long', [h('h1', {}, o.won ? 'Ninety days' : o.days === 1 ? 'You lasted one day' : `You lasted ${o.days} days`), h('p', {}, o.won ? `Alone ${Here.card.at} from ${g.world.weather.cl.date(1).s} to ${g.world.weather.cl.date(LAST + 1).s}, on ${DIFF[g.diff].name} difficulty.${g.body.mass - g.body.line < 3 ? ' There was very little of you left.' : ''}` : `${w[0]} ${place}`)], g, [h('button', { class: 'btn main', onclick: () => this.host.quit() }, 'Main menu'), h('button', { class: 'btn', onclick: () => this.host.again(o.won && next ? next : g.diff, g.dayLen) }, o.won && next ? `Try it as ${DIFF[next].name}` : 'Go back in')], this.others(g)); });
  },
};
const OUT = { // the button is pressed before anybody dies out here, so every one of these ends in a helicopter
  'the medical check': ['You had lost too much weight, and the medic would not sign for another day.', 'the medical check'], 'your own call': ['You made the call yourself, and nobody has to explain that to anyone.', 'called it a day'], 'you missed home': ['Nothing was broken. You had been alone for long enough.', 'missed home'],
  'your body gave out': ['There was nothing left to run on. They found you beside the fire.', 'worn out'], 'a deep cut': ['It needed a surgeon and not a sewing kit.', 'a deep cut'], 'a bad ankle': ['You could not put weight on it, and camp was too far to crawl.', 'a bad ankle'], sickness: ['You could not keep water down. They came within the hour.', 'sickness'], 'a snakebite': ['The antivenom was on the helicopter. You will be fine.', 'a snakebite'],
  cold: ['Your hands stopped working, and then your thinking did. You pressed the button in time.', 'the cold'], hunger: ['You were starving, and you knew it. You pressed the button.', 'hunger'], thirst: ['Two days without enough water. You pressed the button.', 'thirst'], heat: ['The heat got into your head. You pressed the button while you still could.', 'the heat'], 'blood loss': ['You could not stop the bleeding by yourself.', 'blood loss'], poison: ['Something you ate was poisonous. They pumped your stomach on the way out.', 'poison'], 'a fall': ['You fell, and you did not get up again without help.', 'a fall'],
  'a black bear': ['The bear was faster than you.', 'a bear'], 'a grizzly': ['The grizzly was faster than you. They had you in the air in forty minutes.', 'a grizzly'], wolves: ['The wolves had you down before the fire was lit.', 'wolves'], 'a moose': ['The bull went straight over you.', 'a moose'], 'a crocodile': ['It let go. They hardly ever do.', 'a crocodile'], 'a pike': ['', 'a pike'], burns: ['You were badly burned, and it could not wait.', 'burns'], 'a falling tree': ['The tree came down the wrong way.', 'a falling tree'], drowning: ['You went under, and the cold did the rest. The boat was close.', 'the water'],
};
export { JOB };
