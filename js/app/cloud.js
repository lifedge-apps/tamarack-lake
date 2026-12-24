// Saved games that follow the player from one device to the next. A small online shelf holds them under a code of eight letters and numbers,
// and every device that knows the code shows the same games. No name and no email: the code is all there is.
import { STORE, LOCAL, OWN } from './home.js';
import { Saves, gameId, grown, apart } from '../game/save.js';

const KEY = 'shelf', ABC = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789', AT = (LOCAL && new URLSearchParams(location.search).get('store')) || STORE;
export const cleanCode = (t) => { const c = String(t || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); return c.length === 8 && [...c].every((k) => ABC.includes(k)) ? c : null; };
export const showCode = (c) => c.slice(0, 4) + '-' + c.slice(4);

export function decide(mine, theirs, o = {}) { // two saves want the same place: which one stays, and is the other one worth keeping?
  if (grown(mine, theirs)) return { take: true, keep: false }; if (grown(theirs, mine)) return { take: false, keep: false };
  const A = apart(mine, theirs), B = apart(theirs, mine); let take;
  if (o.join) take = true; // the player has just asked for the games of the other device
  else if ((A < 1) !== (B < 1)) take = A < 1; // one of them has hardly been touched, so the other one counts
  else take = o.live ? false : theirs.when > mine.when; // nobody loses the game they are in the middle of
  return { take, keep: (take ? A : B) >= 1 };
}

async function post(path, body, late) {
  const text = JSON.stringify(body); // a page that is being closed may only hand over 64 KB
  const c = new AbortController(), t = late ? 0 : setTimeout(() => c.abort(), 12000);
  try {
    const r = await fetch(AT + path, { method: 'POST', body: text, headers: { 'content-type': 'text/plain' }, credentials: 'omit', referrerPolicy: 'no-referrer', ...(late ? { keepalive: text.length < 6e4 } : { signal: c.signal }) });
    if (r.status === 404) return { gone: true }; if (!r.ok) throw Object.assign(new Error('shelf ' + r.status), { status: r.status }); return await r.json();
  } finally { clearTimeout(t); }
}

export const Cloud = {
  link: null, state: 'off', busy: null, again: false, last: 0, live: () => null, on() {}, // live(): the game that is open right now. on(what, game): tells the player
  get can() { return OWN && !!AT; },
  start() { try { const l = JSON.parse(Saves.raw.get(KEY)); if (l && cleanCode(l.code)) this.link = { base: {}, at: 0, ...l }; } catch { /* none */ } if (this.link) this.state = 'waiting'; Saves.changed = () => { this.on('saved'); this.soon(); }; },
  keep() { if (this.link) Saves.raw.put(KEY, JSON.stringify(this.link)); else Saves.raw.del(KEY); },
  soon(ms = 1200) { if (!this.link || this.state === 'lost') return; clearTimeout(this.timer); this.timer = setTimeout(() => this.sync(), ms); },
  check() { if (this.link && this.can && (this.state === 'offline' || Date.now() - this.last > 8000)) return this.sync(); return Promise.resolve(false); }, // coming back to the game: has it gone on somewhere else?
  leaving() { if (!this.link || !this.can || !this.changes().length) return; clearTimeout(this.timer); const send = () => { if (this.link && this.changes().length) this.sync({ late: true }); }; if (this.busy) this.busy.then(send); else send(); }, // the page is about to be put away: send what is new without waiting for an answer
  changes() { const L = this.link, mine = Saves.items(), out = []; for (const id of new Set([...Object.keys(mine), ...Object.keys(L.base)])) { const b = L.base[id], d = mine[id]; if (d ? d.when !== b?.w : b && b.w !== null) out.push({ id, b: b?.r || 0, w: d ? d.when : null, d: d ? JSON.stringify(d) : null }); } return out; },
  sync(o = {}) { if (!this.link || !this.can) return Promise.resolve(false); if (this.busy) { this.again = true; return this.busy; } this.busy = this.run(o).catch(() => { this.state = 'offline'; this.soon(45000); return false; }).finally(() => { this.busy = null; this.on('state'); if (this.again) { this.again = false; this.soon(50); } }); this.on('state'); return this.busy; },
  async run({ join = false, late = false } = {}) {
    for (let round = 0; round < 6; round++) {
      const L = this.link; if (!L) return false; join ||= !!L.join; const put = this.changes(), have = {}; for (const id in L.base) have[id] = L.base[id].r; this.last = Date.now();
      const r = await post('/sync', { code: L.code, have, put }, late); if (this.link !== L) return false; if (r.gone) { this.state = 'lost'; return false; }
      const now = Saves.items(), live = this.live(); let more = false, menu = false; for (const p of put) if (p.id in r.ok) L.base[p.id] = { r: r.ok[p.id], w: p.w };
      for (const it of r.items) {
        let theirs = null; if (it.d) { try { theirs = JSON.parse(it.d); } catch { continue; } if (!Saves.sound(theirs)) continue; } const b = L.base[it.id], mine = now[it.id], news = mine ? mine.when !== b?.w : !!b && b.w !== null, open = it.id === 'auto' && live && theirs && live.gid === gameId(theirs), ahead = () => { if (open && !grown(theirs, live) && apart(theirs, live) >= 1) this.on('ahead', theirs); };
        L.base[it.id] = { r: it.r, w: it.w }; if (!news) { ahead(); Saves.place(it.id, theirs); menu = true; continue; } // nothing new here: take what the other device has
        more = true; if (!theirs) continue; if (!mine) { Saves.place(it.id, theirs); menu = true; continue; } // thrown away on one side, played on the other: it stays
        const v = decide(mine, theirs, { join, live: open && live.gid === gameId(mine) }); if (v.keep) { Saves.shelve(v.take ? mine : theirs); if (!join) this.on('kept', v.take ? mine : theirs); } if (v.take) { ahead(); Saves.place(it.id, theirs); } menu = true;
      }
      for (const p of put) if (!(p.id in r.ok) && !r.items.some((q) => q.id === p.id)) { delete L.base[p.id]; more ||= !!p.d; } // the shelf no longer knows it
      delete L.join; L.at = Date.now(); this.state = 'ok'; this.keep(); if (menu) this.on('menu'); if (late || (!more && !this.changes().length)) break;
    }
    return true;
  },
  // ---- what the player can do ----
  async open() { const r = await post('/new', {}); if (!cleanCode(r.code)) throw new Error('no code'); this.link = { code: r.code, base: {}, at: 0 }; this.keep(); await this.sync(); return r.code; },
  async peek(code) { const r = await post('/sync', { code, have: {}, put: [] }); if (r.gone) return null; return r.items.filter((i) => i.d).map((i) => { try { return { id: i.id, data: JSON.parse(i.d) }; } catch { return null; } }).filter((i) => i && Saves.sound(i.data)).sort((a, b) => (b.id === 'auto') - (a.id === 'auto') || b.data.when - a.data.when); },
  async join(code) { if (this.busy) await this.busy; this.link = { code, base: {}, at: 0, join: 1 }; this.state = 'waiting'; this.keep(); this.met(code); return this.sync({ join: true }); },
  leave() { this.link = null; this.state = 'off'; clearTimeout(this.timer); this.keep(); this.on('state'); },
  async erase() { const c = this.link?.code; if (!c) return; await post('/erase', { code: c }); this.leave(); },
  met(code) { const l = this.known(); if (!l.includes(code)) Saves.raw.put('codes', JSON.stringify([...l.slice(-9), code])); }, known() { try { return JSON.parse(Saves.raw.get('codes')) || []; } catch { return []; } }, // codes this device has been offered before
};
