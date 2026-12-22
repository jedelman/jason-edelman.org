// How many of a kind are seen together, by season. The numbers are medians of eBird checklist counts (data/groups.json):
// a wren is counted alone or with its mate, a starling in a crowd. A checklist covers a walk, not one moment, so a count can
// add up birds that were never together, and for a bird that keeps to itself the median still says one or two.

const NONE = { nest: 2, pass: 2, winter: 2, big: 6, src: 'u' }; // no count for it or any relative: a pair, now and then a few

// [June median, September median, January median, larger 90th percentile, source] -> an object
export const groupFrom = (r) => r ? { nest: r[0], pass: r[1], winter: r[2], big: r[3], src: r[4] } : null;
export const groupOf = (def) => def.group || NONE;

// Does it gather in flocks after nesting? Half its counts are three or more, or one in ten is twenty or more.
export const flocks = (def) => { const g = groupOf(def); return Math.max(g.pass, g.winter) >= 3 || g.big >= 20; };

// The company an offer arrives in: spring between the nesting and the passage group, autumn the passage group, winter
// the winter one. Never fewer than the pair that will nest; never more than a sky can show.
export function arriving(def, se, r) {
  const g = groupOf(def);
  const base = se === 3 ? g.winter : se === 2 ? g.pass : (g.nest + g.pass) / 2;
  if (base <= 2) return 2;
  return Math.max(2, Math.min(14, Math.round(base * (0.7 + 0.6 * r))));
}

// One winter party: usually the median, now and then as large as the big days.
export function party(def, r) {
  const g = groupOf(def);
  return Math.max(1, Math.min(30, Math.round(g.winter + (g.big - g.winter) * r * r * r)));
}

// The words for an offer's company.
export const company = (n) => n <= 2 ? 'pair' : n <= 5 ? 'few' : 'flock';
