// node test/places.mjs : headless checks on the real places. Exits non-zero if one fails.
// The classic land has its own checks in check.mjs; this file is about the map, the lists and the generated birds.
import { readFileSync } from 'node:fs';
import { play } from './bot.mjs';
import { createSim } from '../js/sim.js';
import * as D from '../js/data.js';
import { N } from '../js/hex.js';
import { BIOMES } from '../js/biomes.js';
import { WORLD } from '../js/geo/world.js';
import { BIRDS, FAMILIES } from '../js/geo/birds.js';
import { BANDS } from '../js/geo/bands.js';
import { ecoAt, placeAt, enter, findPlaces, placeLabel, parseLatLon, makeDef, MIN_BIRDS } from '../js/atlas.js';

const T = D.T;
let failed = 0;
const ok = (name, cond, detail = '') => { console.log(`${cond ? 'pass' : 'FAIL'}  ${name}${detail ? '  (' + detail + ')' : ''}`); if (!cond) failed++; };
const here = new URL('..', import.meta.url);
const read = (f) => readFileSync(new URL(f, here), 'utf8');

// ---------------------------------------------------------------- the map
const grid = new Uint8Array(WORLD.cols * WORLD.rows);
{
  let k = 0;
  for (const run of WORLD.rle.split(' ')) { const v = parseInt(run.slice(0, 2), 36), n = parseInt(run.slice(2), 36); grid.fill(v, k, k + n); k += n; }
  ok('the map unpacks to its full grid', k === grid.length && WORLD.cols === 480 && WORLD.rows === 280, `${k} cells`);
}
const cellsOf = new Map(); // Level III index -> its quarter-degree cells
for (let i = 0; i < grid.length; i++) if (grid[i]) { if (!cellsOf.has(grid[i])) cellsOf.set(grid[i], []); cellsOf.get(grid[i]).push(i); }
const centre = (i) => [WORLD.latB - (Math.floor(i / WORLD.cols) + 0.5) * WORLD.step, WORLD.lonA + ((i % WORLD.cols) + 0.5) * WORLD.step];
ok('all 15 Level I regions are named and have a land recipe', Object.keys(WORLD.l1).length === 15 && Object.keys(WORLD.l1).every((k) => BIOMES[k] && BIOMES[k].name === WORLD.l1[k]));
ok('every Level III region on the list has ground on the map', WORLD.l3.every((_, k) => cellsOf.has(k + 1)), `${cellsOf.size} of ${WORLD.l3.length} regions`);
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
ok('open ocean and other continents are off the map', [[30, -40], [51.5, -0.12], [21.3, -157.86], [-33.9, 151.2], [0, 0]].every(([la, lo]) => ecoAt(la, lo) === null));
ok('a point just offshore finds the nearest land', (() => { const e = ecoAt(36.95, -75.9); return e && e.l1 === 8 && e.offshore > 0; })());

// ---------------------------------------------------------------- the lists
const A64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
const unpack = (s) => { const out = []; let prev = -1, v = 0, sh = 0; for (const ch of s) { const d = A64.indexOf(ch); if (d < 0) return null; v |= (d & 31) << sh; sh += 5; if (!(d & 32)) { prev += (v >> 3) + 1; out.push(prev); v = 0; sh = 0; } } return sh === 0 ? out : null; };
{
  let squares = 0, bad = 0, thin = 0, borrowed = 0; const used = new Set();
  for (const b of BANDS) {
    const cells = (await import(`../js/geo/cells${b}.js`)).default;
    for (const key in cells) {
      const [n, packed, , from] = cells[key];
      const list = unpack(packed); squares++;
      if (!list || !(n > 0) || list.some((i) => !BIRDS[i])) { bad++; continue; }
      if (list.length < MIN_BIRDS) thin++;
      if (from) borrowed++;
      for (const i of list) used.add(i);
    }
  }
  ok('every square of land has a list that unpacks to known birds', squares > 3000 && bad === 0, `${squares} squares, ${borrowed} borrowed from a neighbour`);
  ok(`no square has fewer than ${MIN_BIRDS} birds`, thin === 0, `${thin} thin`);
  ok('every bird in the tables is on at least one square\u2019s list', used.size === BIRDS.length, `${used.size} of ${BIRDS.length}`);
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
enter(null);
ok('leaving a place puts the classic thirty back', D.SPECIES.length === 30 && D.TERRAIN[T.MEADOW].name === 'Meadow');

// ---------------------------------------------------------------- finding a place
{
  const nf = await findPlaces('norfolk');
  ok('a typed name finds the town', nf.length > 0 && placeLabel(nf[0]) === 'Norfolk, VA', nf.slice(0, 3).map(placeLabel).join(' | '));
  const me = await findPlaces('merida');
  ok('a name typed without its accent still finds it', me.length > 0 && /M\u00e9rida/.test(me[0].name));
  ok('a latitude and longitude can be typed', (() => { const p = parseLatLon('36.85, -76.29'); return p && Math.abs(p.lat - 36.85) < 1e-9 && Math.abs(p.lon + 76.29) < 1e-9; })() && parseLatLon('norfolk') === null);
  ok('nonsense finds nothing', (await findPlaces('zzqxv')).length === 0);
}

// ---------------------------------------------------------------- nothing leaves the page
{
  const src = ['js/atlas.js', 'js/biomes.js', 'js/ui.js', 'js/main.js'].map(read).join('\n');
  ok('no code that could send a location anywhere', !/\bfetch\s*\(|XMLHttpRequest|sendBeacon|WebSocket|EventSource|\.src\s*=\s*[`'"]https?:/.test(src));
}

console.log(failed ? `${failed} failed` : 'all passed');
process.exit(failed ? 1 : 0);
