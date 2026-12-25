// One door to every drawing: draw('print:wolf'). bare leaves out whatever would give an answer away.
import { GREEN } from './green.js';
import { WILD } from './wild.js';
import { HOW } from './how.js';
const ALL = { ...GREEN, ...WILD, ...HOW };
export const keys = () => Object.entries(ALL).flatMap(([a, o]) => Object.keys(o).map((k) => a + ':' + k));
export const has = (k) => { const [a, b] = String(k || '').split(':'); return !!ALL[a]?.[b]; };
export const draw = (k, bare = false) => { const [a, b] = String(k || '').split(':'), d = ALL[a]?.[b]; return d ? `<svg viewBox="0 0 200 140" aria-hidden="true">${d(bare)}</svg>` : ''; };
