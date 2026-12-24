// Saves live in the browser. If storage is blocked they live in memory, and the export code still works.
const KEY = 'tamarack-lake.'; export const SLOTS = ['auto', '1', '2', '3']; const PAST = ['e1', 'e2', 'e3', 'e4', 'e5', 'e6', 'e7', 'e8'], mem = new Map();
const put = (k, v) => { mem.set(k, v); try { localStorage.setItem(KEY + k, v); return true; } catch { return false; } };
const get = (k) => { try { const v = localStorage.getItem(KEY + k); if (v !== null) return v; } catch { /* storage is blocked */ } return mem.get(k) ?? null; };
const del = (k) => { mem.delete(k); try { localStorage.removeItem(KEY + k); } catch { /* storage is blocked */ } };
export const VERSION = 1;
export const DAY = 90; // real minutes from one midnight to the next, unless the player chooses another length
const LONGER = { 8: 45, 16: 90, 30: 180 }; // early saves ran about six times faster and carry no pace mark; they slow down when opened
export const paceOf = (d) => (d.pace ? d.dayLen : LONGER[d.dayLen]) || DAY;
export const gameId = (d) => d.gid || [d.world || 'michigan', d.mode || 'story', d.seed].join(); // which playthrough a save belongs to
export const shelfId = (d) => { let a = 2166136261, b = 5381; for (const c of gameId(d) + '|' + d.when) { a = Math.imul(a ^ c.charCodeAt(0), 16777619); b = Math.imul(b, 33) ^ c.charCodeAt(0); } return 'p' + (a >>> 0).toString(36) + (b >>> 0).toString(36); }; // one name for the same earlier game on every device
let fleeting = false; // Safari wipes what a page inside another site has stored as soon as it is closed. A page with an address of its own keeps it
// Every save knows the ones it grew out of: [when, seconds played, hour of the game]. So any two saves can be told apart: either one is the other's past, or the same game went two different ways.
export const trailOf = (d) => (d ? [...(d.trail || []), [d.when, Math.round(d.playSec || 0), Math.round(d.t * 100) / 100]].slice(-24) : []);
export const grown = (old, d) => old.when === d.when || !!d.trail?.some((q) => q[0] === old.when); // is the first one the past of the second?
export function apart(d, o) { // how far d has come since it and o were last the same game. 1 is a little over a minute of play, or three quarters of an hour out there
  let c = null; if (gameId(d) === gameId(o)) { const other = new Set([...(o.trail || []).map((q) => q[0]), o.when]); for (const q of [...(d.trail || []), [d.when, d.playSec || 0, d.t]]) if (other.has(q[0])) c = q; }
  const [, p, h] = c || [0, 0, d.trail?.[0]?.[2] ?? d.t]; return Math.max(((d.playSec || 0) - p) / 75, Math.abs(d.t - h) / 0.75);
}
const pack = async (s, how) => new Uint8Array(await new Response(new Blob([s]).stream().pipeThrough(how)).arrayBuffer());
export const Saves = {
  changed() {}, // whoever carries games between devices listens here
  async probe() { try { const u = navigator.userAgent; fleeting = window.top !== window && /AppleWebKit/.test(u) && !/Chrom|Android/.test(u) && !(await document.hasStorageAccess()); } catch { /* a browser that cannot tell */ } },
  keeps() { return !fleeting && this.persistent(); },
  persistent() { try { localStorage.setItem(KEY + 'test', '1'); localStorage.removeItem(KEY + 'test'); return true; } catch { return false; } },
  write(slot, data) { if (slot === 'auto') this.putAway(data); const ok = this.fit(slot, JSON.stringify(data)); this.changed(slot); return ok; },
  fit(slot, text) { while (!put('save.' + slot, text)) { const l = this.earlier().filter((e) => { try { return e.slot !== slot && localStorage.getItem(KEY + 'save.' + e.slot) !== null; } catch { return false; } }); if (!l.length) return false; del('save.' + l[l.length - 1].slot); } return true; }, // when the browser is full, the oldest of the earlier games makes room
  putAway(data) { // the autosave holds one game. What was there is kept under Earlier games, unless the new save simply grew out of it
    const past = (o, h) => grown(o, data) || (!o.trail && gameId(o) === gameId(data) && o.t <= data.t + h); for (const e of this.earlier()) if (past(e.data, 0.01)) del('save.' + e.slot); const old = this.read('auto'); if (old && !past(old, 0.5) && apart(old, data) >= 1) this.shelve(old); },
  earlier() { return PAST.map((s) => ({ slot: s, data: this.read(s) })).filter((s) => s.data).sort((a, b) => b.data.when - a.data.when); },
  read(slot) { try { const d = JSON.parse(get('save.' + slot)); return d && d.v === VERSION ? d : null; } catch { return null; } },
  remove(slot) { del('save.' + slot); this.changed(slot); },
  items() { const m = {}; for (const { slot, data } of this.list()) if (data) m[slot] = data; for (const { data } of this.earlier()) m[shelfId(data)] = data; return m; }, // everything on the shelf, under names that mean the same on every device
  shelve(d) { // under Earlier games. There is room for eight: its own past goes first, then the oldest
    let L = this.earlier(); if (L.some((e) => grown(d, e.data))) return true; for (const e of L) if (grown(e.data, d)) { del('save.' + e.slot); e.gone = 1; } L = L.filter((e) => !e.gone); const used = L.map((e) => e.slot), free = PAST.find((s) => !used.includes(s)); if (!free && L[L.length - 1].data.when > d.when) return false; return this.fit(free || L[L.length - 1].slot, JSON.stringify(d)); },
  place(id, d) { if (SLOTS.includes(id)) { if (d) this.fit(id, JSON.stringify(d)); else del('save.' + id); } else if (d) this.shelve(d); else { const e = this.earlier().find((q) => shelfId(q.data) === id); if (e) del('save.' + e.slot); } }, // what another device did
  sound(d) { return !!d && typeof d === 'object' && d.v === VERSION && Number.isFinite(d.t) && Number.isFinite(d.when) && (d.playSec === undefined || Number.isFinite(d.playSec)) && ['place', 'world', 'mode', 'diff', 'gid'].every((k) => d[k] === undefined || typeof d[k] === 'string'); },
  list() { return SLOTS.map((s) => ({ slot: s, data: this.read(s) })); },
  latest() { return this.list().filter((s) => s.data).sort((a, b) => b.data.when - a.data.when)[0] || null; },
  encode(data) { const b = new TextEncoder().encode(JSON.stringify(data)); let t = ''; for (let i = 0; i < b.length; i += 8192) t += String.fromCharCode(...b.subarray(i, i + 8192)); return 'TL1.' + btoa(t); },
  decode(text) { try { const t = text.trim().replace(/\s+/g, ''); if (!t.startsWith('TL1.')) return null; const d = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(t.slice(4)), (c) => c.charCodeAt(0)))); return d && d.v === VERSION ? d : null; } catch { return null; } },
  async pack(data) { const s = JSON.stringify(data); if (!('CompressionStream' in window)) return this.encode(data); const b = await pack(s, new CompressionStream('gzip')); let t = ''; for (let i = 0; i < b.length; i += 8192) t += String.fromCharCode(...b.subarray(i, i + 8192)); return 'TL2.' + btoa(t).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }, // the short form, for links
  async unpack(text) { const t = String(text || '').trim().replace(/\s+/g, ''); if (!t.startsWith('TL2.')) return this.decode(t); try { const b = Uint8Array.from(atob(t.slice(4).replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0)), d = JSON.parse(new TextDecoder().decode(await pack(b, new DecompressionStream('gzip')))); return d && d.v === VERSION ? d : null; } catch { return null; } },
  raw: { get, put, del },
  settings(v) { if (v) return put('settings', JSON.stringify(v)); try { return JSON.parse(get('settings')) || {}; } catch { return {}; } },
};
