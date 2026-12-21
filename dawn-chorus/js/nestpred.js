// Who robs a nest, and where. Cameras at North American nests caught 1,764 robberies, named by predator
// (DeGregorio et al. 2016, Appendix B). The study found that how many kinds of predator live at a place says little
// about how often its nests are robbed, so the game keeps the chance of a raid as it was and uses this only to say
// who did it: a predator that lives here (GBIF occurrence maps, js/geo/nestpred.js), or a bird nesting close by.
import { NESTPRED } from './geo/nestpred.js';

const [LAT0, LAT1, LON0, LON1, STEP] = NESTPRED.grid;
const COLS = (LON1 - LON0) / STEP;
const BITS = NESTPRED.species.map((s) => Uint8Array.from(atob(s[5]), (c) => c.charCodeAt(0)));
// the game's cats are its own (they roam out from town), and hawks hunt in their own rule: neither is drawn from here
const OWN = new Set(['Felis catus']);
// birds that robbed nests on camera, by scientific name, with how many times
export const BIRD_ROBBERS = NESTPRED.birds;
export const COWBIRD = 'Molothrus ater';
export const ROBBERIES = NESTPRED.events;
// The guild weights. A guild keeps its whole continental count where the kinds living here made at least a quarter of
// its named robberies, and less in proportion where they made fewer (one Argentine ant on camera should not make ants
// the robber of most nests in Hawaii). Within a guild the count is shared among those here by their own counts.
export const GUILD = NESTPRED.guilds;
const named = (g) => NESTPRED.species.reduce((a, s) => a + (s[2] === g && !OWN.has(s[1]) ? s[3] : 0), 0);
const ownIn = (g) => NESTPRED.species.reduce((a, s) => a + (s[2] === g && OWN.has(s[1]) ? s[3] : 0), 0);

// The cameras were all in the United States and Canada (Appendix A: 54 studies, from Florida and Texas to Alaska and
// the Northwest Territories). Outside that, in Hawaii, the Caribbean, Mexico south of the border states, Central America
// and Greenland, the robbers were not filmed: there a raid's robber goes unnamed, with the weight the named ones have.
// The line is rough: south of 24.5 N, or Greenland (east of 57 W above 59.5 N, or of 73 W above 74 N).
export const filmed = (lat, lon) => lat >= 24.5 && !(lat > 59.5 && (lon > -57 || (lat > 74 && lon > -73)));
const GROUND = ['Snake', 'Mesopredator', 'Rodent', 'Arthropod', 'Miscellaneous Mammalian'].reduce((a, g) => a + GUILD[g] - ownIn(g), 0);

// The ground robbers that live at a place: [{ name, sci, guild, w }], or one with no name where none were filmed.
export function nestRobbers(lat, lon) {
  if (!filmed(lat, lon) || !(lat >= LAT0 && lat < LAT1 && lon >= LON0 && lon < LON1)) return [{ name: null, guild: null, w: GROUND }];
  const i = Math.floor((lat - LAT0) / STEP) * COLS + Math.floor((lon - LON0) / STEP);
  const by = {};
  NESTPRED.species.forEach((s, k) => { if (!OWN.has(s[1]) && BITS[k][i >> 3] & (1 << (i & 7))) (by[s[2]] ||= []).push(s); });
  const out = [];
  for (const g in by) {
    const tot = by[g].reduce((a, s) => a + s[3], 0), gw = (GUILD[g] - ownIn(g)) * Math.min(1, tot / named(g) / 0.25);
    for (const s of by[g]) out.push({ name: s[0], sci: s[1], guild: g, w: gw * s[3] / tot });
  }
  return out;
}

// How a field note names one: "a ratsnake", "an American black bear", "fire ants".
const PROPER = /^(Virginia|Allen’s|Franklin’s|Douglas|American|Argentine)\b/;
const GROUP = { 'Red imported fire ant': 'fire ants', 'Argentine ant': 'Argentine ants', 'Domestic cattle': 'cattle', 'Elk': 'an elk' };
export function robberName(name) {
  if (GROUP[name]) return GROUP[name];
  const n = PROPER.test(name) ? name : name[0].toLowerCase() + name.slice(1);
  return (/^[aeiou]/i.test(n) ? 'an ' : 'a ') + n;
}
// the short word that floats over the nest
export function robberShort(name) {
  if (GROUP[name]) return GROUP[name].split(' ').pop();
  const w = name.replace(/’s\b/g, '').split(/\s+/);
  return w[w.length - 1].toLowerCase();
}
