// A link can bring a saved game along (#save=...), or the code of another device (#code=...). Both are taken out of the address at once, so nobody passes them on by accident.
import { OWN } from './home.js';
import { Saves, gameId, grown } from '../game/save.js';
import { cleanCode } from './cloud.js';

export async function arrive() {
  const m = /^#(save|code)=(.+)$/.exec(location.hash); if (!m || !OWN) return {}; history.replaceState(history.state, '', location.pathname + location.search);
  if (m[1] === 'code') { const code = cleanCode(m[2]); return code ? { code } : { note: 'That link does not hold a complete code.' }; }
  let d = null; try { d = await Saves.unpack(decodeURIComponent(m[2])); } catch { /* cut off on the way */ } if (!Saves.sound(d)) return { note: 'The saved game in that link is not complete.' };
  if (Object.values(Saves.items()).some((s) => grown(d, s) || (gameId(s) === gameId(d) && s.t >= d.t - 0.01 && (s.playSec || 0) >= (d.playSec || 0)))) return { note: 'You already have that saved game here.' }; // the same one, or it has been played on since
  Saves.write('auto', d); return { save: d, note: 'Your saved game came along.' };
}
