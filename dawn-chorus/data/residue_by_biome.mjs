// The goal is about biomes, and country-residue.json is about countries. This asks the biome question of the same pairs:
// for each bird a country's list names that is on no square of that country, is the bird on a list anywhere in the
// regions (the game's 232) that the country's squares fall in?
//   node data/residue_by_biome.mjs        (reads data/country-residue.json and the shipped lists; writes data/residue-by-biome.json)
import { readFileSync, writeFileSync } from 'node:fs';
import { BIRDS } from '../js/geo/birds.js';
import { BANDS } from '../js/geo/bands.js';
import { ecoAt } from '../js/atlas.js';
const here = new URL('.', import.meta.url);
const A64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
// the same reading of a packed list as js/atlas.js: [bird, class, stays, kind] with kind 0 nests, 1 winters, 2 visits
const unpack = (s) => { const out = []; let prev = -1, v = 0, sh = 0; for (const ch of s) { const d = A64.indexOf(ch); v |= (d & 31) << sh; sh += 5; if (!(d & 32)) { prev += (v >>> 5) + 1; out.push([prev, v & 3, (v >> 2) & 1, (v >> 3) & 3]); v = 0; sh = 0; } } return out; };
const ALL = {};
for (const b of BANDS) Object.assign(ALL, (await import(`../js/geo/cells${b}.js`)).default);
const regionsOf = (key) => { const [la, lo] = key.split(',').map(Number), m = new Map(); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const e = ecoAt(la + 0.125 + 0.25 * i, lo + 0.125 + 0.25 * j); if (e && e.offshore === 0) m.set(e.code, e); } return m; };
const inRegion = new Map(), regionName = new Map(), kindOf = new Map(), inKind = new Map();      // region code -> Map(bird -> best kind); the same for each of the 15 kinds of country
for (const key in ALL) {
  const list = unpack(ALL[key][1]);
  for (const [code, e] of regionsOf(key)) {
    regionName.set(code, e.name); kindOf.set(code, e.l1);
    if (!inKind.has(e.l1)) inKind.set(e.l1, new Map());
    const km = inKind.get(e.l1); for (const x of list) km.set(x[0], Math.min(km.has(x[0]) ? km.get(x[0]) : 9, x[3]));
    if (!inRegion.has(code)) inRegion.set(code, new Map());
    const m = inRegion.get(code);
    for (const x of list) m.set(x[0], Math.min(m.has(x[0]) ? m.get(x[0]) : 9, x[3]));
  }
}
const res = JSON.parse(readFileSync(new URL('country-residue.json', here), 'utf8'));
const idx = new Map(BIRDS.map((b, i) => [b[0], i]));
const KIND = ['nests', 'winters', 'visits'], rows = [], tally = {}, tallyKind = {};
for (const [cc, name, why] of res.pairs) {
  const i = idx.get(name), codes = new Map();
  for (const sq of res.squares[cc] || []) for (const [code] of regionsOf(sq)) codes.set(code, regionName.get(code));
  let best = 9, where = null;
  for (const [code] of codes) { const k = inRegion.get(code)?.get(i); if (k !== undefined && k < best) { best = k; where = code; } }
  const verdict = i === undefined ? 'not in the tables under that name' : !codes.size ? 'the country has no land square on the map' : best < 9 ? `in the region: ${KIND[best]}` : 'on no list in any region the country touches';
  tally[verdict] = (tally[verdict] || 0) + 1;
  // the wider question: any square in the same kind of country (the fifteen the game builds its land from)
  let kbest = 9; for (const [code] of codes) { const k = inKind.get(kindOf.get(code))?.get(i); if (k !== undefined && k < kbest) kbest = k; }
  const kv = kbest < 9 ? `in the kind of country: ${KIND[kbest]}` : 'on no list in any kind of country the country touches';
  tallyKind[kv] = (tallyKind[kv] || 0) + 1;
  rows.push([cc, name, verdict, where ? `${where} ${regionName.get(where)}` : codes.size > 4 ? `${codes.size} regions` : [...codes.values()].join('; '), why, kv]);
}
const out = { about: 'Each bird a country\'s list names that is on no square of that country (country-residue.json), asked by region: is it on a list of any square in the regions that country\'s squares fall in? ' +
  'A region is one of the game\'s 232; a square counts for every region its land falls in, so a region shared with a neighbouring island or country counts. ' +
  'Rows are [country, bird, verdict, the region where it is listed (or the regions looked in), what GBIF holds of it in the country, the same verdict for the kinds of country (the fifteen) those regions belong to]. Written by data/residue_by_biome.mjs.', tally, tallyByKindOfCountry: tallyKind, pairs: rows };
writeFileSync(new URL('residue-by-biome.json', here), JSON.stringify(out, null, 0).replace(/\],\[/g, '],\n['));
for (const [k, v] of Object.entries(tally)) console.log(v, k);
console.log('by kind of country:'); for (const [k, v] of Object.entries(tallyKind)) console.log(v, k);
for (const r of rows) if (!r[5].startsWith('in the kind')) console.log('  ', r[0], r[1], '|', r[4]);
