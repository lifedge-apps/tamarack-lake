// From Safari into the app on the home screen. The app starts with an empty shelf: Safari hands it the cookies of the site and nothing else.
// So while the game is played in Safari, a copy of the newest save lies in cookies that only one empty page can see. The app picks it up the first time it opens.
import { OWN, APP, SAFARI, BASE } from './home.js';
import { Saves } from '../game/save.js';
import { Cloud, cleanCode } from './cloud.js';

const ROOT = new URL(BASE).pathname, BOX = ROOT + 'carry/', PART = 3600, MOST = 6, WEEK = 7 * 86400, SAFE = location.protocol === 'https:' ? '; Secure' : '';
const lay = (k, v, path, age = WEEK) => { document.cookie = `${k}=${v}; Path=${path}; Max-Age=${v ? age : 0}; SameSite=Lax${SAFE}`; };
const find = (jar, k) => jar.split('; ').find((c) => c.startsWith(k + '='))?.slice(k.length + 1) || '';
const look = (path) => new Promise((done) => { // read the cookies of another page of this site
  const f = document.createElement('iframe'), end = (v) => { clearTimeout(t); f.remove(); done(v); }, t = setTimeout(() => end(null), 5000); f.hidden = true; f.src = path; f.onload = () => { let c = null; try { c = f.contentDocument.cookie; } catch { /* not ours to read */ } end(c); }; f.onerror = () => end(null); document.body.append(f);
});

export const Carry = {
  laid: null,
  async out() { // in Safari, after every save
    if (!OWN || !SAFARI || APP) return; lay('tl-code', Cloud.link?.code || '', ROOT); const d = Saves.latest()?.data, t = d ? await Saves.pack(d) : '', n = Math.ceil(t.length / PART); if (t === this.laid) return; this.laid = t;
    for (let i = 0; i < MOST; i++) lay('tl-part', n <= MOST && i < n ? `${n}.${t.slice(i * PART, (i + 1) * PART)}` : '', `${BOX}${i + 1}/`); // each part has a page of its own, so no request ever carries more than one
  },
  async in() { // in the app, once
    if (!OWN || !SAFARI || !APP || Saves.raw.get('carried')) return {}; if (Saves.latest() || Cloud.link) { Saves.raw.put('carried', '1'); return {}; }
    const code = cleanCode(find(document.cookie, 'tl-code')), first = await look(`${BOX}1/`); if (first === null) return {}; const n = parseInt(find(first, 'tl-part'), 10) || 0, parts = [first]; for (let i = 2; i <= Math.min(n, MOST); i++) parts.push(await look(`${BOX}${i}/`) || '');
    const d = n ? await Saves.unpack(parts.map((p) => find(p, 'tl-part').replace(/^\d+\./, '')).join('')) : null; if (Saves.sound(d)) Saves.write('auto', d); if (code && Cloud.can) await Promise.race([Cloud.join(code), new Promise((r) => setTimeout(r, 4000))]).catch(() => {});
    Saves.raw.put('carried', '1'); return Saves.sound(d) ? { save: d } : {};
  },
};
