// Run this before every release:  node tools/release.mjs
// It writes the list of all files, with a mark for what is in each of them, into sw.js. That is how a phone or computer knows which files it has to fetch again.
import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto'; import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SKIP = [/^sw\.js$/, /^README\.md$/, /^tools\//, /^icons\/preview\.jpg$/, /(^|\/)\./]; // not part of the game itself
const files = {}, walk = (d) => { for (const e of fs.readdirSync(path.join(ROOT, d), { withFileTypes: true })) { const p = d ? `${d}/${e.name}` : e.name; if (SKIP.some((r) => r.test(e.isDirectory() ? p + '/' : p))) continue; if (e.isDirectory()) walk(p); else files[p] = crypto.createHash('sha256').update(fs.readFileSync(path.join(ROOT, p))).digest('hex').slice(0, 16); } };
walk('');
const sorted = Object.fromEntries(Object.entries(files).sort(([a], [b]) => (a < b ? -1 : 1))), f = path.join(ROOT, 'sw.js'), old = fs.readFileSync(f, 'utf8'), line = /^const FILES = .*;$/m;
if (!line.test(old)) { console.error('sw.js has no line that starts with "const FILES ="'); process.exit(1); }
// The files that one place alone needs: its animals, his clothes there, its tree pictures.
const SPOT = /^const ONLY = .*;$/m; if (!SPOT.test(old)) { console.error('sw.js has no line that starts with "const ONLY ="'); process.exit(1); }
const wild = (w) => { const m = fs.readFileSync(path.join(ROOT, `js/world/worlds/${w}-life.js`), 'utf8').match(/\bwild: \[(.*?)\]/); if (!m) { console.error(`no list of animals in ${w}-life.js`); process.exit(1); } return [...m[1].matchAll(/'(\w+)'/g)].map((x) => `models/wild_${x[1]}.json`); };
const only = Object.fromEntries([['michigan', 'mi'], ['alaska', 'ak'], ['australia', 'au']].map(([w, s]) => [w, [...wild(w), ...Object.keys(files).filter((p) => !p.startsWith('assets/m/') && new RegExp(`^assets/(models/(man|hand)_${s}\\.|tex/(sleeve|cards)_${s}[._])`).test(p)).map((p) => p.slice(7))].filter((n) => `assets/${n}` in files)]));
const was = JSON.parse(old.match(line)[0].slice('const FILES = '.length, -1)); fs.writeFileSync(f, old.replace(line, () => `const FILES = ${JSON.stringify(sorted)};`).replace(SPOT, () => `const ONLY = ${JSON.stringify(only)};`));
const changed = Object.keys(sorted).filter((p) => was[p] !== sorted[p]), gone = Object.keys(was).filter((p) => !(p in sorted));
console.log(`${Object.keys(sorted).length} files listed. ${changed.length} new or changed${changed.length && changed.length < 30 ? ': ' + changed.join(', ') : ''}. ${gone.length} no longer there${gone.length ? ': ' + gone.join(', ') : ''}.`);
