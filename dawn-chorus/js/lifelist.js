// The life list: every bird the walker has met on foot, wherever it was. It belongs to the walker, not to a land, so it
// goes with them from square to square. Kept in this browser only.
const KEY = 'dawnchorus.lifelist';
let list = null;
function all() {
  if (list) return list;
  try { list = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { list = {}; }
  return list;
}
export const met = (def) => all()[def.sci] || null;
export const count = () => Object.keys(all()).length;
// Write a bird down. Returns true the first time.
export function meet(def, where, when = new Date().toISOString()) {
  const l = all();
  if (l[def.sci]) return false;
  l[def.sci] = { name: def.name, at: when, where };
  try { localStorage.setItem(KEY, JSON.stringify(l)); } catch (e) { /* storage may be unavailable */ }
  return true;
}

// The ear: how many times each kind's song has been listened to, sitting still, and whether it has ever been thanked. A
// stranger copying a bird's song unsettles it, so answering a kind in its own song is a skill, earned one kind at a time:
// met, thanked, and heard out SONGS times.
export const SONGS = 60;
const EAR = 'dawnchorus.ear';
let ears = null, saving = 0;
function ear() {
  if (ears) return ears;
  try { ears = JSON.parse(localStorage.getItem(EAR)) || {}; } catch (e) { ears = {}; }
  return ears;
}
const save = () => { if (saving) return; saving = setTimeout(() => { saving = 0; try { localStorage.setItem(EAR, JSON.stringify(ears)); } catch (e) { /* storage may be unavailable */ } }, 1500); };
const earOf = (def) => ear()[def.sci] || (ear()[def.sci] = { n: 0 });
export const heardOut = (def) => (ear()[def.sci] ? ear()[def.sci].n : 0);
export const thanked = (def) => !!(ear()[def.sci] && ear()[def.sci].thanked);
export const knows = (def) => !!met(def) && thanked(def) && heardOut(def) >= SONGS;
// Each returns true when it is what completes the skill.
function grow(def, f) { const was = knows(def); f(earOf(def)); save(); return !was && knows(def); }
export const listen = (def) => grow(def, (e) => { if (e.n < SONGS) e.n++; });
export const thank = (def) => grow(def, (e) => { e.thanked = true; });
