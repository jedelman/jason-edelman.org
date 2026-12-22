// An outside check of the lists: the North American Breeding Bird Survey against what the game gives at each route.
//
//   node data/bbs_check.mjs <folder holding Routes.csv, SpeciesList.csv and States/*.csv> [out.json] [an earlier out.json: its own "before" is kept, or its counts if it has none]
//
// The survey (USGS and the Canadian Wildlife Service, CC0, doi 10.5066/P144YU3S) is roadside point counts run each
// June by skilled observers on fixed routes in the United States and Canada. The lists are built from GBIF. Four
// survey routes in five now add to them (bbs_nesters.py); the fifth is held out, and "heldOut" below is the count
// on those routes alone. For every route run in five or more years since 2005, the birds found on it in at least three
// of those years and at least a third of them are taken as birds of that place, and each is looked for on the list
// the game gives for the route's starting point: among the nesting birds, and on any of the three lists.
// A route is 39 km long and the game answers for one point, so some misses are the route reaching ground the point
// does not; the square is one degree, so most are not.
import { readFileSync, readdirSync, writeFileSync } from 'fs';
import { join } from 'path';
import { rosterFor } from '../js/atlas.js';
import { BIRDS } from '../js/geo/birds.js';

const [, , dir, outFile, beforeFile] = process.argv;
const rows = (f) => readFileSync(f, 'latin1').split(/\r?\n/).filter(Boolean).map((l) => l.split(',').map((x) => x.trim()));
const FROM = 2005, MIN_RUNS = 5, MIN_YEARS = 3, MIN_SHARE = 1 / 3;

// the survey's species: forms in brackets count as their species; unidentified birds and hybrids are left out
const aou = new Map(); let skipped = 0;
for (const r of rows(join(dir, 'SpeciesList.csv')).slice(1)) {
  const [, code, english, , , , genus, species] = r;
  if (/^\(?unid|^hybrid/i.test(english) || / x |\/| sp\.?$/.test(`${genus} ${species}`)) { skipped++; continue; }
  aou.set(code, { name: english.replace(/^\([^)]*\)\s*/, '').replace(/\s*\(a\.k\.a\..*$/, ''), sci: `${genus} ${species.split(' ')[0]}`.toLowerCase() });
}
// the game's birds, under every name they answer to
const game = new Map();
BIRDS.forEach((b, i) => { for (const n of [b[1], ...b[0].split(' / '), ...(b[21] || [])]) game.set(n.toLowerCase(), i); });
// Five birds the survey still writes under a name the checklist has since split or renamed. Each is read as the
// North American bird of that name (for the two splits, the entry the game keeps both halves under).
const SURVEY_AS = { 'Warbling Vireo': 'western warbling-vireo', 'Great Egret': 'american egret', 'Willet': 'prairie willet', 'Yellow Warbler': 'yellow warbler', 'Herring Gull': 'american herring gull' };
const inGame = (s) => (SURVEY_AS[s.name] ? game.get(SURVEY_AS[s.name]) : undefined) ?? game.get(s.sci) ?? game.get(s.name.toLowerCase());
if (process.env.NAMES) for (const s of aou.values()) { const i = inGame(s); if (i !== undefined && !BIRDS[i][0].toLowerCase().includes(s.name.toLowerCase())) console.log('name differs:', s.name, '->', BIRDS[i][0]); else if (i === undefined) console.log('not in the game:', s.name, s.sci); }

const routes = new Map();
for (const r of rows(join(dir, 'Routes.csv')).slice(1)) routes.set(`${r[0]}-${r[1]}-${r[2]}`, { name: r[3], lat: +r[5], lon: +r[6], years: new Set(), birds: new Map() });
for (const f of readdirSync(join(dir, 'States')).filter((x) => x.endsWith('.csv'))) {
  for (const r of rows(join(dir, 'States', f)).slice(1)) {
    if (r[4] !== '101' || +r[5] < FROM) continue;           // the standard count only
    const rt = routes.get(`${r[1]}-${r[2]}-${r[3]}`); if (!rt) continue;
    rt.years.add(r[5]);
    if (!rt.birds.has(r[6])) rt.birds.set(r[6], new Set()); rt.birds.get(r[6]).add(r[5]);
  }
}

const tally = () => ({ routes: 0, birds: 0, nests: 0, any: 0 });
// One route in five (route number divisible by five) is never read by bbs_nesters.py, which feeds the other four to the lists.
const heldOut = tally(), fed = tally();
const all = tally(), kinds = new Map(), regions = new Map(), missAny = new Map(), missNest = new Map(), notInGame = new Map();
let offMap = 0, used = 0; const worst = [];
for (const [id, rt] of routes) {
  if (rt.years.size < MIN_RUNS) continue;
  const ro = await rosterFor(rt.lat, rt.lon);
  if (!ro) { offMap++; continue; }
  used++;
  const nest = new Set(), any = new Set();
  const idx = (d) => game.get((d.sci || '').toLowerCase()) ?? game.get(d.name.toLowerCase());
  for (const d of [...ro.species, ...ro.parasites, ...ro.invaders]) { nest.add(idx(d)); any.add(idx(d)); }
  for (const d of [...ro.winter, ...ro.passing]) any.add(idx(d));
  const k = ro.eco.l1name, rg = `${ro.eco.code} ${ro.eco.name}`;
  if (!kinds.has(k)) kinds.set(k, tally()); if (!regions.has(rg)) regions.set(rg, tally());
  const here = tally();
  for (const [code, yrs] of rt.birds) {
    const s = aou.get(code); if (!s) continue;
    if (yrs.size < MIN_YEARS || yrs.size / rt.years.size < MIN_SHARE) continue;
    const i = inGame(s);
    if (i === undefined) { notInGame.set(s.name, (notInGame.get(s.name) || 0) + 1); }
    here.birds++;
    if (i !== undefined && nest.has(i)) here.nests++; else missNest.set(s.name, (missNest.get(s.name) || 0) + 1);
    if (i !== undefined && any.has(i)) here.any++; else missAny.set(s.name, (missAny.get(s.name) || 0) + 1);
  }
  for (const t of [all, kinds.get(k), regions.get(rg), +id.split('-')[2] % 5 === 0 ? heldOut : fed]) { t.routes++; t.birds += here.birds; t.nests += here.nests; t.any += here.any; }
  if (here.birds >= 10) worst.push([+(here.nests / here.birds).toFixed(3), `${rt.name} (${rt.lat.toFixed(2)}, ${rt.lon.toFixed(2)})`, here.birds, here.nests, here.any, ro.cell && ro.cell.src ? 'borrowed list' : 'own list']);
}
const pct = (a, b) => (b ? +(100 * a / b).toFixed(1) : null);
const top = (m, n) => [...m].sort((a, b) => b[1] - a[1]).slice(0, n);
const out = {
  about: 'The North American Breeding Bird Survey (USGS and Canadian Wildlife Service, 2026 release, 1966 to 2025, CC0, doi 10.5066/P144YU3S) against the lists Dawn Chorus gives at each route\'s starting point. '
    + `Routes run in ${MIN_RUNS} or more years since ${FROM}; a bird counts for a route when found there in at least ${MIN_YEARS} of those years and a third of them. `
    + '"nests" is how many of those route-birds are among the nesting birds the game gives there; "any" is how many are on any of its three lists. "heldOut" counts only the routes whose number divides by five, which data/bbs_nesters.py never reads; "fedToTheLists" the rest. Written by data/bbs_check.mjs.',
  routes: used, routesOffTheMap: offMap, surveySpecies: aou.size, surveyRowsLeftOut: skipped,
  all: { ...all, nestsPct: pct(all.nests, all.birds), anyPct: pct(all.any, all.birds) },
  heldOut: { ...heldOut, nestsPct: pct(heldOut.nests, heldOut.birds), anyPct: pct(heldOut.any, heldOut.birds) },
  fedToTheLists: { ...fed, nestsPct: pct(fed.nests, fed.birds), anyPct: pct(fed.any, fed.birds) },
  before: beforeFile ? (({ all, kinds }) => ({ note: 'The same count on the lists as they stood before any survey route was read into them: the measurement that owes nothing to the survey.', all, kinds }))(((b) => b.before || b)(JSON.parse(readFileSync(beforeFile, 'utf8')))) : undefined,
  kinds: [...kinds].sort().map(([k, t]) => [k, t.routes, t.birds, pct(t.nests, t.birds), pct(t.any, t.birds)]),
  regions: [...regions].sort().map(([k, t]) => [k, t.routes, t.birds, pct(t.nests, t.birds), pct(t.any, t.birds)]),
  notInTheGame: top(notInGame, 50),
  onNoListThere: top(missAny, 60),
  notAmongTheNesters: top(missNest, 60),
  routesWithFewestFound: worst.sort((a, b) => a[0] - b[0]).slice(0, 25),
};
if (outFile) writeFileSync(outFile, JSON.stringify(out, null, 1) + '\n');
console.log(JSON.stringify({ routes: used, offMap, all: out.all, heldOut: out.heldOut, fed: out.fedToTheLists, kinds: out.kinds, notInTheGame: out.notInTheGame, onNoListThere: out.onNoListThere.slice(0, 30), notAmongTheNesters: out.notAmongTheNesters.slice(0, 40) }, null, 0));
