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
