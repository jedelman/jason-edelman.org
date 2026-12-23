// node test/places.mjs : headless checks on the real places. Exits non-zero if one fails.
// The classic land has its own checks in check.mjs; this file is about the map, the lists and the generated birds.
import { readFileSync, readdirSync } from 'node:fs';
import { play } from './bot.mjs';
import { createSim } from '../js/sim.js';
import * as D from '../js/data.js';
import { N } from '../js/hex.js';
import { BIOMES } from '../js/biomes.js';
import { WORLD } from '../js/geo/world.js';
import { BIRDS, FAMILIES } from '../js/geo/birds.js';
import { BANDS } from '../js/geo/bands.js';
import { ecoAt, placeAt, enter, findPlaces, placeLabel, parseLatLon, makeDef, MIN_BIRDS } from '../js/atlas.js';
import { DAY } from '../js/data.js';

const T = D.T;
let failed = 0;
const ok = (name, cond, detail = '') => { console.log(`${cond ? 'pass' : 'FAIL'}  ${name}${detail ? '  (' + detail + ')' : ''}`); if (!cond) failed++; };
const here = new URL('..', import.meta.url);
const read = (f) => readFileSync(new URL(f, here), 'utf8');

// ---------------------------------------------------------------- the map
const grid = new Uint16Array(WORLD.cols * WORLD.rows);
{
  let k = 0;
  for (const run of WORLD.rle.split(' ')) { const v = parseInt(run.slice(0, 2), 36), n = parseInt(run.slice(2), 36); grid.fill(v, k, k + n); k += n; }
  ok('the map unpacks to its full grid', k === grid.length && WORLD.cols === 720 && WORLD.rows === 316 && WORLD.latB === 84 && WORLD.lonA === -190, `${k} cells`);
}
const cellsOf = new Map(); // Level III index -> its quarter-degree cells
for (let i = 0; i < grid.length; i++) if (grid[i]) { if (!cellsOf.has(grid[i])) cellsOf.set(grid[i], []); cellsOf.get(grid[i]).push(i); }
const centre = (i) => [WORLD.latB - (Math.floor(i / WORLD.cols) + 0.5) * WORLD.step, WORLD.lonA + ((i % WORLD.cols) + 0.5) * WORLD.step];
ok('all 15 Level I regions are named and have a land recipe', Object.keys(WORLD.l1).length === 15 && Object.keys(WORLD.l1).every((k) => BIOMES[k] && BIOMES[k].name === WORLD.l1[k]));
ok('every region on the list has ground on the map', WORLD.l3.every((_, k) => cellsOf.has(k + 1)), `${cellsOf.size} of ${WORLD.l3.length} regions: ${WORLD.l3.filter((r) => r.length === 2).length} CEC Level III, ${WORLD.l3.filter((r) => r.length > 2).length} RESOLVE`);
ok('every RESOLVE region carries one of the fifteen recipes and its biome\u2019s name', WORLD.l3.filter((r) => r.length > 2).every((r) => BIOMES[r[2]] && typeof r[3] === 'string' && r[3].length > 3 && r[3] !== 'N/A'));
ok('every land recipe is whole', Object.values(BIOMES).every((b) => b.names.length === 7 && b.mix.length === 7 && Math.abs(b.mix.reduce((a, x) => a + x, 0) - 1) < 0.011 && b.says && b.look && ['none', 'wet', 'any'].includes(b.trees)
  && b.mix.every((x, i) => (x > 0) === !!b.names[i])));

// ---------------------------------------------------------------- known places
const KNOWN = [
  [1, 'Clyde River', 70.47, -68.59], [2, 'Utqiagvik', 71.29, -156.79], [3, 'Fairbanks', 64.84, -147.72], [4, 'Churchill', 58.77, -94.17], [5, 'Duluth', 46.79, -92.1],
  [6, 'Missoula', 46.87, -113.99], [7, 'Seattle', 47.61, -122.33], [8, 'Norfolk', 36.85, -76.29], [9, 'Bismarck', 46.81, -100.78], [10, 'Tucson', 32.22, -110.97],
  [11, 'Los Angeles', 34.05, -118.24], [12, 'Zacatecas', 22.77, -102.57], [13, 'Mexico City', 19.43, -99.13], [14, 'Merida', 20.97, -89.62], [15, 'Villahermosa', 17.99, -92.93],
];
ok('fifteen known towns fall in the fifteen regions they are known for', KNOWN.every(([k, , la, lo]) => { const e = ecoAt(la, lo); return e && e.l1 === k; }),
  KNOWN.map(([k, n, la, lo]) => `${n} ${(ecoAt(la, lo) || {}).code}`).join(', '));
// the lands the CEC map does not reach, from RESOLVE: [name, lat, lon, part of the region's name, recipe]
const BEYOND = [
  ['Guatemala City', 14.63, -90.51, 'pine-oak', 13], ['San Jose, Costa Rica', 9.93, -84.08, 'moist forests', 15], ['Panama City', 8.98, -79.52, 'moist forests', 15],
  ['Belize City', 17.5, -88.2, 'mangroves', 15], ['Havana', 23.11, -82.37, 'Cuban', 10], ['Kingston', 18.0, -76.8, 'Jamaican', 14], ['Santo Domingo', 18.47, -69.9, 'Hispaniolan', 15],
  ['San Juan', 18.47, -66.11, 'Puerto Rican', 15], ['Nassau', 25.05, -77.35, 'Bahamian', 13], ['Bridgetown', 13.1, -59.62, 'Caribbean shrublands', 10],
  ['Hamilton, Bermuda', 32.29, -64.78, 'Bermuda', 13], ['Honolulu', 21.31, -157.86, 'Hawai', 14], ['Hilo', 19.72, -155.09, 'Hawai', 15], ['Midway', 28.2, -177.37, 'Hawai', 14],
  ['Nuuk', 64.18, -51.72, 'Kalaallit Nunaat', 2], ['Summit, Greenland', 72.58, -38.46, 'Greenland ice', 1],
  // Pacific islands with birds found nowhere else
  ['Socorro', 18.78, -110.97, 'Revillagigedo', 14], ['Clarion', 18.36, -114.72, 'Revillagigedo', 14], ['Clipperton', 10.3, -109.22, 'Clipperton', 14], ['Cocos Island', 5.53, -87.06, 'Cocos Island', 15],
];
ok('twenty places beyond the CEC map fall in RESOLVE regions with the right recipe', BEYOND.every(([, la, lo, part, k]) => { const e = ecoAt(la, lo); return e && e.src === 'resolve' && e.name.includes(part) && e.l1 === k; }),
  BEYOND.map(([n, la, lo]) => `${n}: ${(ecoAt(la, lo) || {}).name}`).join(', '));
ok('islands smaller than a map cell are still land', [[57.18, -170.27, '2.2.6'], [56.6, -169.55, '2.2.6'], [43.93, -59.9, '5.3.1']].every(([la, lo, code]) => { const e = ecoAt(la, lo); return e && !e.offshore && e.code === code; }),
  'St. Paul and St. George in the Pribilofs, Sable Island');
ok('the Aleutians run on past the date line', (() => { const a = ecoAt(52.9, 172.9), b = ecoAt(52.9, -187.1), c = ecoAt(51.88, -176.65); return a && b && c && a.code === '2.2.6' && b.code === '2.2.6' && c.code === '2.2.6'; })());
ok('open ocean, other continents and the lands beside the map are off it',
  [[30, -40], [51.5, -0.12], [-33.9, 151.2], [0, 0], [10.4, -75.5], [10.65, -61.5], [11.25, -60.7], [12.1, -68.93], [10.5, -66.9], [4.7, -74.07], [6.5, -77.4], [5.69, -76.66], [3.98, -81.6], [64.13, -21.9], [64.73, 177.5], [35.68, 139.69]]
    .every(([la, lo]) => ecoAt(la, lo) === null), 'Cartagena, Port of Spain, Tobago, Willemstad, Caracas, Bogota, Colombia\u2019s Pacific coast, Quibdo, Malpelo, Reykjavik, Anadyr, Tokyo');
ok('a point just offshore finds the nearest land', (() => { const e = ecoAt(36.95, -75.9); return e && e.l1 === 8 && e.offshore > 0; })());

// ---------------------------------------------------------------- the lists
const A64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
// [index, how common, stays the winter, part: 0 nests, 1 winters, 2 visits]
const unpack = (s) => { const out = []; let prev = -1, v = 0, sh = 0; for (const ch of s) { const d = A64.indexOf(ch); if (d < 0) return null; v |= (d & 31) << sh; sh += 5; if (!(d & 32)) { prev += (v >>> 5) + 1; out.push([prev, v & 3, (v >> 2) & 1, (v >> 3) & 3]); v = 0; sh = 0; } } return sh === 0 ? out : null; };
const ALL = {};
{
  for (const b of BANDS) Object.assign(ALL, (await import(`../js/geo/cells${b}.js`)).default);
  let squares = 0, bad = 0, thin = 0, borrowed = 0, lost = 0, islands = 0; const used = new Set(), parts = [new Set(), new Set(), new Set()];
  const nesters = (c) => unpack(c[1]).filter((e) => e[3] === 0).length;
  for (const key in ALL) {
    const [n, packed, , from] = ALL[key];
    const list = unpack(packed); squares++;
    if (!list || !(n >= 0) || list.some((e) => !BIRDS[e[0]] || e[3] > 2)) { bad++; continue; }
    if (from) { borrowed++; if (!ALL[from] || ALL[from][3] || nesters(ALL[from]) < MIN_BIRDS) lost++; } else if (nesters(ALL[key]) < MIN_BIRDS) { if (nesters(ALL[key]) >= 4) islands++; else thin++; }
    for (const e of list) { used.add(e[0]); parts[e[3]].add(e[0]); }
  }
  ok('every square of land has lists that unpack to known birds', squares > 4500 && bad === 0, `${squares} squares`);
  ok(`every square has ${MIN_BIRDS} nesting birds of its own, or borrows from a square that does, or is a lone island with its own few`, thin === 0 && lost === 0 && islands < 40, `${borrowed} borrow, ${islands} lone islands keep a short list, ${thin} thin, ${lost} with a bad lender`);
  ok('every bird in the tables is on at least one square\u2019s list', used.size === BIRDS.length, `${used.size} of ${BIRDS.length}: ${parts[0].size} nest somewhere, ${parts[1].size} winter somewhere, ${parts[2].size} visit somewhere`);
  ok('all three kinds of list are there', parts[0].size > 1200 && parts[1].size > 300 && parts[2].size > 1000);
}

// ---------------------------------------------------------------- region by region
{
  // data/biome-coverage.json is the build's own count, region by region, of the birds the records hold there in
  // June or January and how many of those are on a list there. The second check counts again from the shipped
  // lists and the shipped map, without the build: each square's birds go to every region its sixteen cells fall in.
  const bc = JSON.parse(read('data/biome-coverage.json'));
  const short = bc.regions.filter((r) => r[4] !== r[5] || r[7].length), kshort = bc.kinds.filter((r) => r[3] !== r[4] || r[6].length);
  ok('in every region, each bird the records hold there in June or January is on a list there', bc.regions.length > 200 && bc.kinds.length === 15 && short.length === 0 && kshort.length === 0,
    short.length ? short.slice(0, 3).map((r) => `${r[1]}: ${r[7].slice(0, 3).join(', ')}`).join('; ') : `${bc.regions.length} regions in ${bc.kinds.length} kinds of country`);
  const mine = new Map(), kinds = new Map();
  for (const key in ALL) {
    const [la, lo] = key.split(',').map(Number), list = unpack(ALL[key][1]) || [], codes = new Map();
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const e = ecoAt(la + 0.125 + 0.25 * i, lo + 0.125 + 0.25 * j); if (e && e.offshore === 0) codes.set(e.code, e.l1); }
    for (const [code, l1] of codes) {
      if (!mine.has(code)) mine.set(code, new Set()); if (!kinds.has(l1)) kinds.set(l1, new Set());
      for (const e of list) { mine.get(code).add(e[0]); kinds.get(l1).add(e[0]); }
    }
  }
  const off = bc.regions.filter((r) => !mine.has(r[0]) || mine.get(r[0]).size < r[4]), same = bc.regions.filter((r) => mine.has(r[0]) && mine.get(r[0]).size === r[6]).length;
  ok('counted again from the shipped lists, every region holds at least the birds recorded there', off.length === 0 && mine.size === bc.regions.length,
    off.length ? off.slice(0, 4).map((r) => `${r[1]} ${mine.get(r[0])?.size ?? 'absent'} < ${r[4]}`).join('; ') : `${mine.size} regions, ${same} with the same total as the build; ${bc.kinds.map((k) => `${k[1]} ${kinds.get(k[0])?.size}`).join(', ')}`);
  ok('each of the fifteen kinds of country has the same number of birds on its lists as the build counted', bc.kinds.every((k) => kinds.get(k[0])?.size === k[5]),
    bc.kinds.filter((k) => kinds.get(k[0])?.size !== k[5]).map((k) => `${k[1]} ${kinds.get(k[0])?.size} vs ${k[5]}`).join(', '));
}

// ---------------------------------------------------------------- two outside witnesses
{
  // data/bbs-check.json is data/bbs_check.mjs run on the Breeding Bird Survey, which is no part of GBIF. "before" is the
  // lists as they stood when no survey route had been read into them; "heldOut" is the one route in five never read.
  // "before" must be the earlier, lower count: a rerun of bbs_check.mjs once overwrote it with the later one, and this check still passed
  const bbs = JSON.parse(read('data/bbs-check.json')), h = bbs.heldOut, b0 = bbs.before && bbs.before.all;
  ok('every bird of the Breeding Bird Survey is in the game', bbs.notInTheGame.length === 0 && bbs.routes > 4000, `${bbs.surveySpecies} survey species, ${bbs.routes} routes`);
  ok('before any survey route was read in, 99 in 100 of the birds found regularly on a route nested where the game said', !!b0 && b0.nestsPct >= 99 && b0.anyPct >= 99.9 && b0.nests < bbs.all.nests,
    b0 ? `${b0.nests} of ${b0.birds} nesting there, ${b0.any} on some list there` : 'no "before" block');
  ok('on the survey routes held out of the lists, 99 in 100 still do', h.routes > 700 && h.nestsPct >= 99 && h.anyPct >= 99.9, `${h.routes} routes: ${h.nests} of ${h.birds} nesting there, ${h.any} on some list there`);
  // data/country-check.json: each country's own bird list (Wikipedia, citing Avibase) against the squares of that country
  const cn = JSON.parse(read('data/country-check.json')), ct = cn.total, low = cn.countries.filter((r) => r[2] >= 150 && r[3] / r[2] < 0.9);
  ok('97 in 100 of the birds on 32 countries\u2019 own lists are on a list of a square in that country, and no large list falls under 9 in 10',
    cn.countries.length >= 30 && ct['on a list there'] / ct['species entries'] >= 0.97 && low.length === 0 && ct['name not matched'] < 30,
    `${ct['on a list there']} of ${ct['species entries']} (${ct['nesting there']} nesting); Mexico ${cn.countries.find((r) => r[0] === 'MX').slice(2, 4).join(' listed, ')} found; ${ct['name not matched']} names not matched`);
  const cb = cn.before && cn.before.total;
  ok('the country count from before GBIF\u2019s country records were added is kept, and adding them lost nothing',
    !!cb && cb['species entries'] === ct['species entries'] && ct['on a list there'] >= cb['on a list there'] && ct['nesting there'] >= cb['nesting there'] && Array.isArray(cn.recordsLeftOut),
    cb ? `before ${cb['on a list there']}, now ${ct['on a list there']}; ${cn.recordsLeftOut.length} pairs left out as last recorded before 1950 or undated` : 'no "before" block');
  // data/country-residue.json: every pair the country check leaves over has been asked of GBIF and has a reason
  const rs = JSON.parse(read('data/country-residue.json')), left = cn.onNoListThere.flatMap(([n, ccs]) => ccs.map((c) => `${c} ${n}`)).sort();
  const told = rs.pairs.filter((r) => r[2] !== 'not asked').map((r) => `${r[0]} ${r[1]}`).sort();
  ok('every bird a country lists that the game does not place there has been asked of GBIF, and the reason is on file',
    left.length > 0 && left.join('|') === told.join('|') && rs.pairs.every((r) => r[2] !== 'no record of the bird in the country' || r[3] === 0),
    `${left.length} pairs: ${Object.entries(rs.tally).map(([k, v]) => `${v} ${k}`).join('; ')}`);
  // data/residue-by-biome.json: the same leftover pairs asked by region, which is the unit the goal names
  const rb = JSON.parse(read('data/residue-by-biome.json')), inReg = rb.pairs.filter((r) => r[2].startsWith('in the region')).length;
  // This asked for seven in ten when 116 pairs were left. The small countries' pairs, nearly all in a region their country
  // touches, then went onto their squares on the list's word (listed-on-word.json), so the share of what is left says
  // little; the check is now that every pair left is asked and answered.
  ok('each bird still off its country\u2019s squares is asked whether a region the country touches has it, and the answer is on file',
    rb.pairs.length === left.length && rb.pairs.every((r) => r[2].startsWith('in the region') || r[2] === 'on no list in any region the country touches'),
    `${inReg} of ${rb.pairs.length} in the region; ${rb.pairs.length - inReg} on no list in any region the country touches`);
  const noKind = rb.pairs.filter((r) => !r[5].startsWith('in the kind of country'));
  ok('by the fifteen kinds of country, all but a seabird or two of those birds are on a list in a kind their country touches',
    noKind.length <= 2 && rb.pairs.length === left.length && left.length > 0, `${rb.pairs.length - noKind.length} of ${rb.pairs.length}; not: ${noKind.map((r) => `${r[1]} (${r[0]})`).join(', ') || 'none'}`);
  // data/centroid-check.json: each bird's range centre, from range maps that are no part of the lists either
  const cc = JSON.parse(read('data/centroid-check.json')), tot = cc.byLatitude.reduce((a, r) => [a[0] + r[1], a[1] + r[2], a[2] + r[3]], [0, 0, 0]);
  ok('98 in 100 birds are on a list where the centre of their range falls, and 9 in 10 nest there', cc.birds > 1000 && tot[1] / tot[0] >= 0.98 && tot[2] / tot[0] >= 0.9,
    `${tot[0]} birds: ${tot[1]} on a list there, ${tot[2]} nesting; ${cc.byLatitude.map((r) => `${r[0]} ${r[3]} of ${r[1]}`).join(', ')}`);
}

// ---------------------------------------------------------------- the checklist
{
  // data/aos-coverage.json is every living species on the AOS checklist, each marked in or with a reason it is not
  const cov = JSON.parse(read('data/aos-coverage.json'));
  const names = new Set(BIRDS.map((r) => r[0])), sci = new Set(BIRDS.map((r) => r[1]));
  const parts = new Set(BIRDS.flatMap((r) => r[0].split(' / ').concat(r[21] || [])));
  let inn = 0, inside = 0, out = 0, placedN = 0, wrong = [];
  const why = {};
  for (const [name, s, , status] of cov.species) {
    if (status === 'in' || status.startsWith('in, at the place the checklist gives')) { inn++; if (status !== 'in') placedN++; if (!names.has(name) && !sci.has(s)) wrong.push(name); }
    else if (status.startsWith('in, inside')) { inside++; if (!parts.has(name)) wrong.push(name); }
    else { out++; why[status] = (why[status] || 0) + 1; if (status.length < 12) wrong.push(name); }
  }
  ok('the checklist file covers every living species, and what it says is in the game is', cov.species.length === cov.living && cov.living > 2100 && wrong.length === 0, wrong.slice(0, 5).join(', ') || `${cov.living} living species`);
  const REASONS = ['no record in any square with land on the map', 'not placed: ', 'GBIF has no species of this name', 'no row in the trait table'];
  ok('at least 99 in 100 checklist species are in the game, and every absent one has one of the known reasons', (inn + inside) / cov.living >= 0.99 && Object.keys(why).every((w) => REASONS.some((r) => w.startsWith(r))),
    `${inn} under their own name, ${inside} sharing an entry, ${out} absent of ${cov.living}`);
  if (out) console.log('      absent, by reason: ' + Object.entries(why).map(([k, v]) => `${v} ${k}`).join('; '));
  // the build of 2026-12-20 has every living species; a later build that loses one should say so here
  ok('every living species on the checklist is in the game', out === 0 && inn + inside === cov.living, `${inn} under their own name (${placedN} of them only at the place the checklist gives for its record), ${inside} sharing an entry`);
  // a bird placed from the checklist's text, or drawn from a relative, says so in the data the guide reads
  const { PLACED, KIN } = await import('../js/geo/birds.js');
  const flagged = (f) => BIRDS.filter((r) => (r[20] || '').includes(f)).map((r) => r[1]).sort().join(',');
  ok('each bird placed from the checklist text carries its record, and each drawn from a relative names it',
    flagged('P') === Object.keys(PLACED).sort().join(',') && flagged('K') === Object.keys(KIN).sort().join(',') && Object.values(PLACED).every((t) => /\d{4}|Pacora/.test(t) && /Check-list/.test(t)),
    `${Object.keys(PLACED).length} placed, ${Object.keys(KIN).length} drawn from a relative`);
}

// ---------------------------------------------------------------- known birds at known places
// The coverage file says a species is "in" when it is on some square's list. That passed while Cooper's Hawk was missing
// from nearly every square (see data/README.md), so this asks the other way round: is a bird I know to be at a place on
// that place's list? The table was written from general knowledge before the lists it tests were built, and is not a
// source. 'nests' means on the place's nesting list; 'any' means on any of its three lists.
{
  const EXPECT = [
    ['Norfolk, Virginia', 36.85, -76.29, 'nests', ["Cooper's Hawk", 'Osprey', 'Carolina Wren', 'Clapper Rail', 'Least Tern', 'Brown-headed Nuthatch']],
    ['Norfolk, Virginia', 36.85, -76.29, 'any', ['American Barn Owl']],
    ['Seattle', 47.61, -122.33, 'nests', ["Cooper's Hawk", "Anna's Hummingbird", "Steller's Jay", "Bewick's Wren"]],
    ['Seattle', 47.61, -122.33, 'any', ['Marsh-Wren']],
    ['Monterey, California', 36.6, -121.89, 'nests', ['Snowy Plover']],
    ['Galveston, Texas', 29.3, -94.8, 'nests', ["Wilson's Plover", 'Western Cattle-Egret']],
    ['West Palm Beach, Florida', 26.71, -80.05, 'nests', ['Least Bittern']],
    ['Briggsdale, Colorado', 40.63, -104.33, 'any', ['Mountain Plover']],
    ['Anchorage', 61.22, -149.9, 'nests', ['Black-billed Magpie', 'Bald Eagle', 'Short-billed Gull']],
    ['Anchorage', 61.22, -149.9, 'any', ['American Goshawk']],
    ['Nuuk', 64.18, -51.72, 'nests', ['Snow Bunting', 'Northern Wheatear']],
    ['Mexico City', 19.43, -99.13, 'nests', ['Inca Dove', 'Canyon Towhee']],
    ['Belmopan', 17.25, -88.77, 'nests', ['Red-throated Ant-Tanager']],
    ['Liberia, Costa Rica', 10.63, -85.44, 'nests', ['Double-striped Thick-knee']],
    ['San Jose, Costa Rica', 9.93, -84.08, 'nests', ['Clay-colored Thrush', 'Rufous-collared Sparrow', "Hoffmann's Woodpecker"]],
    ['Cerro de la Muerte', 9.56, -83.75, 'any', ['Timberline Wren']],
    ['Puntarenas', 9.98, -84.83, 'any', ['Mangrove Hummingbird']],
    ['Panama City', 8.98, -79.52, 'nests', ['Yellow-headed Caracara', 'Clay-colored Thrush', 'Crimson-backed Tanager', 'Magnificent Frigatebird']],
    ['Gamboa, Panama', 9.12, -79.7, 'nests', ['Northern Plain-Xenops']],
    ['Havana', 23.11, -82.37, 'nests', ['Cuban Emerald', 'Red-legged Thrush', 'Cuban Blackbird']],
    ['Playa Larga, Cuba', 22.28, -81.2, 'any', ["Gundlach's Hawk"]],
    ['San Juan, Puerto Rico', 18.47, -66.11, 'nests', ['Puerto Rican Woodpecker', 'Bananaquit', 'Gray Kingbird']],
    ['Castries, St. Lucia', 14.01, -60.99, 'any', ['St. Lucia Wren']],
    ['Kingstown, St. Vincent', 13.16, -61.23, 'any', ['St. Vincent Wren']],
    ["St. George's, Grenada", 12.05, -61.75, 'nests', ['Grenada Wren']],
    ['Honolulu', 21.31, -157.86, 'nests', ['White Tern', 'Red-crested Cardinal']],
    ['Honolulu', 21.31, -157.86, 'any', ['Pacific Golden-Plover']],
    ['Cocos Island', 5.53, -87.06, 'any', ['Cocos Booby']],
    ['Puerto Vallarta', 20.65, -105.23, 'any', ['Cocos Booby']],
  ];
  const missing = []; let asked = 0;
  for (const [where, la, lo, part, birds] of EXPECT) {
    const p = await placeAt(la, lo, where);
    const nests = p.species.map((d) => d.name), all = nests.concat(p.winter.map((d) => d.name), p.passing.map((d) => d.name));
    const plain = (x) => x.toLowerCase().replace(/-/g, ' ');          // the painted thirty keep their older, lower-case names
    for (const b of birds) { asked++; if (!(part === 'nests' ? nests : all).some((n) => n.split(' / ').some((x) => plain(x) === plain(b) || plain(x).endsWith(' ' + plain(b))))) missing.push(`${b} at ${where} (${part})`); }
  }
  ok('birds known to be at a place are on that place\u2019s list', missing.length === 0, missing.length ? `${missing.length} of ${asked} missing: ${missing.join('; ')}` : `${asked} birds at ${new Set(EXPECT.map((e) => e[0])).size} places`);
}

// ---------------------------------------------------------------- every bird can be made
{
  const B = { BIRDS, FAMILIES, ALLOMETRY: (await import('../js/geo/birds.js')).ALLOMETRY };
  const SLOTS = new Set(['ground', 'bare', 'shrub', 'reed', 'canopy', 'cavS', 'cavL', 'excav', 'bank', 'structure', 'rookery', 'platform']);
  let bad = [], par = 0, noSite = 0;
  BIRDS.forEach((row, i) => {
    for (const cls of [0, 3]) for (const stays of [0, 1]) {
      let d; try { d = makeDef(row, i, cls, stays, B); } catch (err) { bad.push(`${row[0]}: ${err.message}`); return; }
      const voiceOk = d.voice && d.voice.length && d.voice.every((n) => 'wbtnh'.includes(n[0]) && n[1] > 20 && n[1] < 12000 && n[2] > 20 && n[2] < 12000 && n[3] > 0 && n[4] >= 0);
      const numbers = [d.cost, d.song, d.pts, d.clutch, d.broods, d.size, d.range, d.rarity, d.perChick].every((x) => Number.isFinite(x) && x > 0);
      if (d.parasite) { if (cls === 0 && stays === 0) par++; if (!voiceOk || !d.art || !d.needs) bad.push(`${row[0]}: parasite without a voice or a picture`); continue; }
      if (!d.nest) { if (cls === 0 && stays === 0) noSite++; bad.push(`${row[0]}: no nest site`); continue; }
      if (!voiceOk || !d.art || !numbers || !SLOTS.has(d.nest) || !d.needs || !d.fact || !d.diet || !Object.keys(d.diet).length || d.name !== row[0] || d.sci !== row[1]) bad.push(`${row[0]}: ${!voiceOk ? 'voice' : !numbers ? 'numbers' : !SLOTS.has(d.nest) ? 'slot ' + d.nest : 'words'}`);
    }
  });
  ok('every bird in the tables can be drawn, voiced and given a nest', bad.length === 0, bad.length ? bad.slice(0, 6).join('; ') : `${BIRDS.length} birds, ${par} of them brood parasites`);
}

// ---------------------------------------------------------------- one place in every region
for (const [k, name, la, lo] of KNOWN) {
  const place = await placeAt(la, lo, name);
  const opts = enter(place);
  const sim = createSim({ seed: 7, ...opts });
  const tc = new Array(9).fill(0); for (let i = 0; i < N; i++) tc[sim.terr[i]]++;
  const mix = BIOMES[k].mix;
  const groundOk = mix.every((x, i) => (x >= 0.03 ? tc[i] > 0 : true)) && (BIOMES[k].trees !== 'none' || tc[T.WOOD] + tc[T.OLD] === 0) && tc[T.LAWN] > 0 && tc[T.PAVE] > 0;
  const can = D.NATIVES.filter((d) => sim.validSites(d).length).length;
  const { sim: s2 } = play('steward', 3, false, opts);
  const f = s2.final;
  ok(`${WORLD.l1[k]}: ${name} makes a land and a game`, place.playable && groundOk && can >= 0.6 * D.NATIVES.length && sim.pairs.length === 2 && f && Number.isFinite(f.total) && f.total > 300 && f.pairs > 10,
    `${place.species.length} birds, ${can} can nest at the start, steward ${f && f.total}`);
}
{
  // one point in each of the Level III regions: the middle cell of its ground
  let n = 0, short = [];
  for (const [v, cells] of cellsOf) {
    const [la, lo] = centre(cells[cells.length >> 1]);
    const place = await placeAt(la, lo);
    n++;
    if (!place || !place.playable || place.eco.code !== WORLD.l3[v - 1][0]) short.push(`${WORLD.l3[v - 1][0]} ${place ? place.species.length : 'off the map'}`);
  }
  ok('a point in every Level III region gives a land with its own birds', short.length === 0, short.length ? short.join(', ') : `${n} regions`);
}
// the lands beyond the CEC map make a game too, with no snow in the tropics
for (const [name, la, lo, , k] of BEYOND) {
  const place = await placeAt(la, lo, name);
  const opts = enter(place);
  const sim = createSim({ seed: 7, ...opts });
  const can = D.NATIVES.filter((d) => sim.validSites(d).length).length;
  const { sim: s2 } = play('steward', 3, false, opts);
  const f = s2.final, tropic = la < 35;
  ok(`${name} makes a land and a game`, place.playable && place.land.names.length === 7 && place.land.says && (!tropic || (!place.land.look.snow && place.land.mild >= 0.7)) && can >= 0.5 * D.NATIVES.length && f && Number.isFinite(f.total) && f.total > 200,
    `${place.eco.name}: ${place.species.length} nest, ${place.winter.length} winter, ${place.passing.length} pass; ${can} can nest at the start, steward ${f && f.total}`);
}

// ---------------------------------------------------------------- winter guests and birds of passage
{
  const place = await placeAt(36.85, -76.29, 'Norfolk');
  const guests = [...place.winter, ...place.passing];
  const whole = (d) => d.guest && d.haunts && d.haunts.length && d.art && d.voice && d.voice.length && d.c1 && d.c2 && d.c3 && d.size >= 1 && d.size <= 5 && d.name && d.sci && d.cls >= 0 && d.cls <= 3;
  const ids = new Set([...place.species, ...place.invaders, ...place.parasites, ...guests].map((d) => d.id));
  ok('a place has winter guests and birds of passage, each one drawable and voiced', place.winter.length > 20 && place.passing.length > 20 && guests.every(whole) && ids.size === place.species.length + place.invaders.length + place.parasites.length + guests.length,
    `Norfolk: ${place.species.length} nest, ${place.winter.length} winter, ${place.passing.length} pass`);
  ok('no bird is on two of a place\u2019s lists', new Set([...place.species, ...guests].map((d) => d.sci)).size === place.species.length + guests.length);
  const opts = enter(place), sim = createSim({ seed: 11, ...opts });
  let came = null, passed = 0;
  while (sim.t < DAY * 12 * 2 && !sim.over) { sim.step(0.5); for (const e of sim.events.splice(0)) { if (e.type === 'guests' && !came) came = e; if (e.type === 'passage' && e.defs) passed += e.defs.length; } }
  ok('winter brings some of the place\u2019s own winter birds, and the guide keeps them', came && came.defs.length >= 4 && came.defs.every((d) => place.winter.includes(d)) && sim.guestSeen.size >= came.defs.length, came ? came.defs.slice(0, 5).map((d) => d.name).join(', ') : 'none came');
  // at the moment they arrive, each flock is on ground that suits it
  const sim2 = createSim({ seed: 12, ...opts }); let ok2 = false;
  while (sim2.t < DAY * 12 && !ok2) { sim2.step(0.5); for (const e of sim2.events.splice(0)) if (e.type === 'guests') ok2 = sim2.wintering.length === e.defs.length && sim2.wintering.every((w) => w.tiles.length && w.tiles.every((i) => w.def.haunts.includes(sim2.terr[i]))); }
  ok('each winter flock lands on ground that suits it', ok2);
  // each winter party is the size its kind is counted in: a bird that winters alone comes alone
  const { GROUPS } = await import('../js/geo/birds.js');
  // the ceiling only catches garbage: seabird colonies are counted in the hundreds of thousands (crested auklet, one count in ten 10,000 or more)
  const wellFormed = (g) => g === null || (g.length === 5 && g.slice(0, 4).every((v) => v >= 1 && v <= 1e6) && ['m', 'g', 'f'].includes(g[4]));
  ok('every bird on the map has a row of group sizes, measured, from its genus or family, or none', GROUPS.length === BIRDS.length && GROUPS.every(wellFormed),
    `${GROUPS.filter((g) => g && g[4] === 'm').length} measured, ${GROUPS.filter((g) => g && g[4] !== 'm').length} from relatives, ${GROUPS.filter((g) => !g).length} neither, of ${GROUPS.length}`);
  const rowOf = new Map(BIRDS.map((r, i) => [r[1], GROUPS[i]]));
  ok('a place\u2019s birds carry their own row\u2019s group sizes', [...place.species, ...guests].every((d) => { const g = rowOf.get(d.sci);
    return g ? d.group && d.group.nest === g[0] && d.group.pass === g[1] && d.group.winter === g[2] && d.group.big === g[3] && d.group.src === g[4] : !d.group || d.painted; }));
  ok('each winter party is as large as its kind is counted in January, and a bird that winters alone comes alone', sim2.wintering.length > 0 && sim2.wintering.every((w) => w.ns.length === w.tiles.length
    && w.ns.every((n) => n >= 1 && n <= 30 && (w.def.group && w.def.group.winter <= 1.5 && w.def.group.big <= 4 ? n <= 4 : true))),
    sim2.wintering.slice(0, 6).map((w) => `${w.def.name} ${w.ns.join('/')}`).join(', '));
  const { sim: s3 } = play('steward', 3, false, opts);
  ok('a played game sees birds of passage by name', [...s3.guestSeen.keys()].some((id) => place.passing.some((d) => d.id === id)), `${s3.guestSeen.size} guests seen in four years`);
  enter(null);
  const classic = createSim({ seed: 4 });
  ok('the classic land has no guest lists and plays as before', classic.guests === null && classic.wintering.length === 0);
}
enter(null);
ok('leaving a place puts the classic thirty back', D.SPECIES.length === 30 && D.TERRAIN[T.MEADOW].name === 'Meadow');

// ---------------------------------------------------------------- finding a place
{
  const nf = await findPlaces('norfolk');
  ok('a typed name finds the town', nf.length > 0 && placeLabel(nf[0]) === 'Norfolk, VA', nf.slice(0, 3).map(placeLabel).join(' | '));
  const me = await findPlaces('merida');
  ok('a name typed without its accent still finds it', me.length > 0 && /M\u00e9rida/.test(me[0].name));
  const far = [];
  for (const q of ['havana', 'honolulu', 'nuuk', 'san jose, costa rica', 'kingston, jamaica', 'panama', 'bridgetown', 'hamilton, bermuda']) { const r = await findPlaces(q); far.push(r.length && ecoAt(r[0].lat, r[0].lon) ? placeLabel(r[0]) : `${q}: NOT FOUND`); }
  ok('towns across the widened map are found and are on it', far.every((t) => !t.includes('NOT FOUND')), far.join(' | '));
  const off = [];
  for (const q of ['reykjavik', 'port of spain', 'caracas', 'willemstad']) off.push((await findPlaces(q)).filter((p) => p.key === q).length);
  ok('towns beside the map are not offered', off.every((n) => n === 0));
  ok('a latitude and longitude can be typed', (() => { const p = parseLatLon('36.85, -76.29'); return p && Math.abs(p.lat - 36.85) < 1e-9 && Math.abs(p.lon + 76.29) < 1e-9; })() && parseLatLon('norfolk') === null);
  ok('nonsense finds nothing', (await findPlaces('zzqxv')).length === 0);
  const sg = await findPlaces("st. george's"), gd = await findPlaces('grenada'), kn = await findPlaces('st kitts');
  ok('"St." and "Saint" find the same place', sg.some((p) => p.cc === 'GD') && (await findPlaces("saint george's")).some((p) => p.cc === 'GD'), sg.slice(0, 2).map(placeLabel).join(' | '));
  ok('a country\u2019s name finds a place in that country first', gd.length && gd[0].cc === 'GD' && kn.length && kn[0].cc === 'KN', `${gd.slice(0, 2).map(placeLabel).join(' | ')} / ${kn.slice(0, 1).map(placeLabel).join('')}`);
}

// ---------------------------------------------------------------- birds on a small country's list, on the list's word
{
  const { rosterFor } = await import('../js/atlas.js');
  const { LISTED } = await import('../js/geo/birds.js');
  const lw = JSON.parse(read('data/listed-on-word.json'));
  ok('birds on the list\u2019s word are on every square of their country, and none is the other half of a split', lw.rows.every((r) => r[6].length >= 1 && !lw.notTheBird.includes(r[2])), `${lw.rows.length} pairs`);
  let seen = 0, missing = [];
  for (const [cc, country, name, sci, key, why, squares] of lw.rows) {
    let found = false;
    for (const q of squares) {
      const [y, x] = q.split(',').map(Number);
      for (let a = 0.05; a < 1 && !found; a += 0.1) for (let b = 0.05; b < 1 && !found; b += 0.1) {
        const r = await rosterFor(y + a, x + b);
        if (!r || !r.cell || `${r.cell.lat},${r.cell.lon}` !== q) continue;
        const d = r.passing.find((p) => p.listed === country && (p.sci === sci || p.name === name || (LISTED[p.sci] && LISTED[p.sci][q])));
        if (d) found = true;
      }
      if (found) break;
    }
    if (found) seen++; else missing.push(`${cc} ${name}`);
  }
  ok('each one turns up among the visitors of its country, labelled with the country', missing.length === 0, `${seen} of ${lw.rows.length}${missing.length ? '; missing: ' + missing.slice(0, 6).join(', ') : ''}`);
  { const mx = (await rosterFor(19.43, -99.13)).passing.find((d) => d.listed), n = lw.rows.find((r) => r[0] === 'MX')[6].length;
    ok('a rarity on the list\u2019s word weighs its country\u2019s share on each square, and the draw uses it', !!mx && mx.listedShare === 1 / n && /GW\[d\.cls\] \* \(d\.listedShare \|\| 1\)/.test(read('js/sim.js')), mx ? `${mx.name} at Mexico City: 1/${mx.listedSquares}` : 'none'); }
  const inGame = Object.values(LISTED).reduce((n, m) => n + Object.keys(m).length, 0), inFile = new Set(lw.rows.flatMap((r) => r[6].map((q) => r[4] + '@' + q))).size;
  ok('the game\u2019s LISTED holds every square of every pair in the file, and no more', inGame === inFile, `${inGame} in the game, ${inFile} in the file`);
}

// ---------------------------------------------------------------- nothing leaves the page
{
  const src = ['js/atlas.js', 'js/biomes.js', 'js/ui.js', 'js/main.js'].map(read).join('\n');
  // Only three files may use the network: the account (its own records, and other keepers'), and the two that load songs.
  const net = /\bfetch\s*\(|XMLHttpRequest|sendBeacon|WebSocket|EventSource|\.src\s*=\s*[`'"]https?:/;
  const talks = readdirSync(new URL('js/', here)).filter((f) => f.endsWith('.js') && net.test(read('js/' + f)));
  ok('no code that could send a location anywhere: only the account and the songs use the network', talks.join() === 'account.js,audio.js,songs.js', talks.join(', '));
  ok('and the account code never touches the browser\u2019s position', !/geolocation|coords|latitude|longitude/.test(read('js/account.js')));
  // The only files the place code asks for are its own modules. One of them must not be chosen by where the player is.
  const asked = [...src.matchAll(/import\(\s*([^)]+)\)/g)].map((m) => m[1].trim());
  const byPlace = asked.filter((a) => a.includes('${')), atlas = read('js/atlas.js');
  ok('the files asked for do not depend on the place: every band of lists is fetched, not the player\u2019s own',
    byPlace.length === 1 && /for \(const b of BANDS\) bandCache\.set\(b, import\(/.test(atlas) && !/import\(`\.\/geo\/cells\$\{(?!b\})/.test(atlas), `${asked.length} imports: ${asked.join(' ')}`);
}

// drawn to scale: every bird carries its measurements, and laid flat the portraits come out at published lengths
{
  const { layout } = await import('../js/birdart.js');
  const pub = JSON.parse(readFileSync(new URL('../data/lengths.json', import.meta.url))).mm;
  const GB = await import('../js/geo/birds.js');
  const defs = BIRDS.map((r, i) => makeDef(r, i, 2, 1, GB));
  const lack = defs.filter((d) => !['mass', 'beak', 'bdepth', 'tarsus', 'wing', 'tail', 'hwi'].every((k) => d.art.mm[k] > 0));
  ok('every bird is drawn from its own mass, bill, tarsus, wing, tail and hand-wing index', !lack.length, lack.length ? lack.slice(0, 5).map((d) => d.name).join(', ') : `${defs.length} birds`);
  const r = defs.filter((d) => pub[d.sci]).map((d) => layout(d.art).flat / pub[d.sci]).sort((a, b) => a - b), q = (f) => r[Math.floor(r.length * f)];
  ok('laid flat, the portraits come out at the published lengths: median within 3%, half within 7%',
    r.length > 400 && Math.abs(q(0.5) - 1) < 0.03 && q(0.25) > 0.93 && q(0.75) < 1.07, `${r.length} birds, median ${q(0.5).toFixed(3)}, middle half ${q(0.25).toFixed(2)} to ${q(0.75).toFixed(2)}`);
  const want = { 'Struthio camelus': 'ratite', 'Casuarius casuarius': 'ratite', 'Phoenicopterus ruber': 'flamingo', 'Bycanistes bucinator': 'song', 'Antigone canadensis': 'crane', 'Cygnus buccinator': 'swan' };
  const plans = Object.entries(want).map(([sci, shape]) => { const d = defs.find((x) => x.sci === sci); return [sci, d && d.art.shape === shape, d && d.art.shape]; });
  ok('the odd families stand as themselves: ostrich and cassowary as ratites, the flamingo, crane and swan on their own plans', plans.every((x) => x[1]), plans.filter((x) => !x[1]).map((x) => x.join(' ')).join('; '));
  const hb = defs.find((d) => d.sci === 'Bycanistes bucinator');
  ok('a hornbill carries a casque on its bill', hb && hb.art.beak === 'casque' && layout(hb.art).casque > 0);
}

console.log(failed ? `${failed} failed` : 'all passed');
process.exit(failed ? 1 : 0);
