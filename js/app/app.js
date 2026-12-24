// Everything that makes a web page behave like an app: it is kept on the device, updates itself, goes on the home screen, holds the screen awake and minds the back button.
import { OWN, LOCAL, APPLE, APP, BASE } from './home.js';
import { LIGHT, PHONE } from '../device.js';
import { SIZE } from '../render/manifest.js';

const sw = 'serviceWorker' in navigator ? navigator.serviceWorker : null, ON = OWN && !!sw && (!LOCAL || /[?&]sw\b/.test(location.search));
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let prompt = null, lock = null, wants = false, asked = 0;
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); prompt = e; App.changed(); });
window.addEventListener('appinstalled', () => { prompt = null; App.added = true; App.changed(); });

export const App = {
  added: false, fresh: false, have: null, need: null, changed() {}, // the menu listens to changed()
  // ---- on the home screen ----
  offer() { return OWN && !APP && !this.added && (APPLE || PHONE || !!prompt); }, // is there something to put on the home screen, and a way to do it?
  oneTap() { return !!prompt; },
  async install() { const p = prompt; if (!p) return false; prompt = null; p.prompt(); try { const { outcome } = await p.userChoice; if (outcome === 'accepted') this.added = true; } catch { /* closed */ } this.changed(); return true; },
  // ---- kept on the device ----
  async begin() { // before anything loads: if a newer version has come in since last time, change over now, while there is no game to lose
    if (!ON) return false; try { const reg = await Promise.race([sw.getRegistration(BASE), wait(600)]); if (!reg?.waiting || !sw.controller) return false; let t = 0; try { t = +sessionStorage.getItem('tamarack-lake.turn') || 0; } catch { /* blocked */ } if (Date.now() - t < 30000) return false; try { sessionStorage.setItem('tamarack-lake.turn', String(Date.now())); } catch { return false; }
      const over = new Promise((r) => sw.addEventListener('controllerchange', () => r(true), { once: true })); reg.waiting.postMessage({ do: 'go' }); if (await Promise.race([over, wait(2500)])) { location.reload(); return true; } } catch { /* carry on with what is here */ } return false;
  },
  async keep() { // once the menu is up: put the game on this device, piece by piece
    if (!ON) return; try {
      const reg = await sw.register(new URL('sw.js', BASE).href, { scope: BASE, updateViaCache: 'none' }); const look = (w) => w?.addEventListener('statechange', () => { if (w.state === 'installed' && sw.controller) { this.fresh = true; this.changed(); } }); look(reg.installing); reg.addEventListener('updatefound', () => look(reg.installing)); if (reg.waiting && sw.controller) { this.fresh = true; this.changed(); }
      this.reg = reg; await sw.ready; if (!sw.controller) await Promise.race([new Promise((r) => sw.addEventListener('controllerchange', r, { once: true })), wait(4000)]); setInterval(() => { if (!document.hidden) reg.update().catch(() => {}); }, 36e5);
      const seen = performance.getEntriesByType('resource').map((e) => e.name).filter((u) => u.startsWith(BASE + 'assets/')).map((u) => u.slice(BASE.length).split('?')[0]); await this.fetchAll([...new Set(seen)]); await this.count(); const c = navigator.connection; if (APP && !c?.saveData && !/2g/.test(c?.effectiveType || '')) await this.everything();
    } catch (e) { console.warn('not kept on this device: ' + (e?.message || e)); }
  },
  say(m) { const w = sw?.controller; if (!w) return Promise.resolve(null); return new Promise((r) => { const c = new MessageChannel(); c.port1.onmessage = (e) => r(e.data); w.postMessage(m, [c.port2]); setTimeout(() => r(null), 60000); }); },
  list(l = Object.keys(SIZE)) { return l.map((p) => 'assets/' + (LIGHT && SIZE[p]?.[1] > 0 ? 'm/' : '') + p); }, // the files a device of this kind needs, in all three places
  async reach(l) { // can these files be had right now? Yes if they are on this device, and yes if there is a connection
    if (!ON || !l.length) return true; if (sw.controller) { const r = await Promise.race([this.say({ have: this.list(l) }), wait(1500)]); if (r && !r.missing.length) return true; } if (navigator.onLine === false) return false;
    const c = new AbortController(), t = setTimeout(() => c.abort(), 6000); try { await fetch(BASE + 'sw.js', { method: 'HEAD', cache: 'no-store', signal: c.signal }); return true; } catch { return false; } finally { clearTimeout(t); }
  },
  async fetchAll(l) { for (const p of l) { const r = await this.say({ keep: p }); if (!r?.ok) return false; } return true; },
  async count() { const l = this.list(), r = await this.say({ have: l }); if (!r) return; this.have = r.n; this.need = l.length; this.missing = r.missing; this.changed(); },
  async everything() { // all three places, so the game also plays where there is no internet
    if (this.busy || !ON) return; this.busy = true; if (this.have === null) await this.count(); for (const p of this.missing || []) { const r = await this.say({ keep: p }); if (!r?.ok) break; this.have++; this.changed(); } this.busy = false; await this.count(); this.changed();
  },
  get whole() { return this.have !== null && this.have === this.need; }, get can() { return ON; },
  size() { return Math.round(Object.values(SIZE).reduce((s, [a, b]) => s + (LIGHT && b > 0 ? b : a), 0) / 1048576) + 3; }, // the whole game, code included
  megabytes() { return Math.round((this.missing || []).reduce((s, p) => { const k = p.replace(/^assets\/(m\/)?/, ''); return s + (p.startsWith('assets/m/') ? SIZE[k][1] : SIZE[k][0]); }, 0) / 1048576); },
  async renew() { if (this.reg?.waiting) { const over = new Promise((r) => sw.addEventListener('controllerchange', r, { once: true })); this.reg.waiting.postMessage({ do: 'go' }); await Promise.race([over, wait(3000)]); } location.reload(); },
  persist() { if (asked++ || !OWN || /Firefox/.test(navigator.userAgent)) return; /* Firefox would put a question on the screen */ navigator.storage?.persist?.().catch(() => {}); },
  // ---- while playing ----
  awake(on) { wants = on; if (on && !lock && !document.hidden) navigator.wakeLock?.request('screen').then((l) => { if (!wants) { l.release(); return; } lock = l; l.addEventListener('release', () => { lock = null; }); }).catch(() => {}); else if (!on && lock) { lock.release().catch(() => {}); lock = null; } },
  back(act) { // Android: the back button closes a page or pauses the game. It never throws anybody out of a game
    if (!OWN || !/Android/.test(navigator.userAgent)) return; let armed = false; const arm = () => { if (armed) return; armed = true; history.pushState({ tamarack: 1 }, ''); }; document.addEventListener('click', arm, { capture: true, passive: true }); document.addEventListener('touchend', arm, { capture: true, passive: true });
    window.addEventListener('popstate', () => { if (!armed) return; armed = false; act(); }); // the next touch arms it again
  },
};
document.addEventListener('visibilitychange', () => { if (!document.hidden && wants) { lock = null; App.awake(true); } });
