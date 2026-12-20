// The songs heard: each bird sings a rotation of real recordings (js/songdata.js), not one best. Jason, 2026-12-20: "There's
// no best - birds change their songs constantly". A pair sings a different one each dawn; the same take is played and drawn.
import { SONGS } from './songdata.js';
import { DAY } from './data.js';

export const songsOf = (def) => (def && SONGS[def.sci]) || null;
const pick = (def, key) => { const s = songsOf(def); return s && s.length ? s[((key % s.length) + s.length) % s.length] : null; };
// the take a pair sings at one dawn: the same for the ear and for the sonogram
export const takeFor = (e) => (e.take !== undefined ? e.take : (e.take = pick(e.pair.def, e.pair.id * 31 + Math.floor(e.t / DAY))));
export const anyTake = (def) => pick(def, (Math.random() * 1e6) | 0);
