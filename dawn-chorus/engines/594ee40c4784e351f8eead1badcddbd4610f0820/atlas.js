// Dawn Chorus: the atlas. A latitude and longitude in, a piece of land and its birds out.
//
//   ecoAt(lat, lon)        the ecological region there, from a quarter-degree raster: CEC Level III in Canada, the
//                          United States and Mexico; RESOLVE Ecoregions 2017 in Greenland, Central America, the
//                          Caribbean, Bermuda and Hawaii
//   coastOf(lat, lon)      which side the big water lies on, if any
//   findPlaces(text)       place names, largest first; also reads "36.85, -76.29"
//   rosterFor(lat, lon)    every bird recorded in that one-degree square: the ones that nest there as playable
//                          species, and the ones that winter there or pass through as guests
//
// Nothing here talks to a server. The tables are files that ship with the game (js/geo/), so a
// player's location never leaves the page. Where each table comes from is in SOURCES.md.

import { T, SEED, INSECT, FISH, FRUIT, PREY, NECTAR, CLASSIC, TERRAIN, setRoster, setGroundNames, withLife, withAvi } from './data.js';
import { landFor, CLASSIC_LAND } from './biomes.js';
import { WORLD } from './geo/world.js';
import { BANDS } from './geo/bands.js';
import { groupFrom } from './groups.js';

// ---------------------------------------------------------------- the ecoregion raster
let GRID = null;
function grid() {
  if (GRID) return GRID;
  GRID = new Uint16Array(WORLD.cols * WORLD.rows); // more than 255 regions
  let k = 0;
  for (const run of WORLD.rle.split(' ')) {
    const v = parseInt(run.slice(0, 2), 36), n = parseInt(run.slice(2), 36);
    GRID.fill(v, k, k + n); k += n;
  }
  return GRID;
}
// The map runs west past the date line: the far Aleutians are stored as east longitude less 360.
const west = (lon) => (lon > 0 ? lon - 360 : lon);
const cellOf = (lat, lon) => [Math.floor((west(lon) - WORLD.lonA) / WORLD.step), Math.floor((WORLD.latB - lat) / WORLD.step)];
// Beside the map and not on it: South America with Trinidad, Tobago and the islands off Venezuela, and Iceland.
// The search below reaches two degrees out to sea, and must not reach across to these.
const offMap = (lat, lon) => (lon > -77.4 && lat < 11.8) || (lon >= -73 && lon <= -66 && lat < 13) || (lon > -80 && lat < 7.2) || (lon > -66 && lon < -64 && lat < 12.3) || (lon > -27 && lat < 67.5);
const gv = (c, r) => (c < 0 || r < 0 || c >= WORLD.cols || r >= WORLD.rows ? -1 : grid()[r * WORLD.cols + c]);

export function ecoAt(lat, lon) {
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || offMap(lat, west(lon))) return null;
  const [c0, r0] = cellOf(lat, lon);
  // the nearest quarter-degree cell that is land, out to two degrees (a pier, an island, a lake shore)
  for (let d = 0; d <= 8; d++) {
    let best = 0, bd = 1e9;
    for (let r = r0 - d; r <= r0 + d; r++) for (let c = c0 - d; c <= c0 + d; c++) {
      if (Math.max(Math.abs(r - r0), Math.abs(c - c0)) !== d) continue;
      const v = gv(c, r);
      if (v > 0) { const dd = (r - r0) ** 2 + (c - c0) ** 2; if (dd < bd) { bd = dd; best = v; } }
    }
    if (best) {
      const [code, name, recipe, biome] = WORLD.l3[best - 1];
      // a RESOLVE region carries the game's recipe for it and the name of its biome
      if (recipe) return { code, name, l1: recipe, l1name: biome, l2name: null, src: 'resolve', lat, lon, offshore: d };
      const l1 = +code.split('.')[0], l2 = code.split('.').slice(0, 2).join('.');
      return { code, name, l1, l1name: WORLD.l1[l1], l2name: WORLD.l2[l2], src: 'cec', lat, lon, offshore: d };
    }
  }
  return null;
}

// Which edge of the land the sea (or a Great Lake) is on: 'N', 'S', 'E', 'W' or null.
export function coastOf(lat, lon) {
  const [c0, r0] = cellOf(lat, lon);
  const n = { N: 0, S: 0, E: 0, W: 0 };
  for (let r = r0 - 5; r <= r0 + 5; r++) for (let c = c0 - 5; c <= c0 + 5; c++) {
    if (gv(c, r) !== 0) continue;
    const dy = r - r0, dx = c - c0, w = 1 / (1 + Math.hypot(dx, dy));
    if (Math.abs(dy) >= Math.abs(dx)) n[dy < 0 ? 'N' : 'S'] += w; else n[dx < 0 ? 'W' : 'E'] += w;
  }
  let best = null, bv = 1.1;
  for (const k in n) if (n[k] > bv) { bv = n[k]; best = k; }
  return best;
}

// ---------------------------------------------------------------- places
const plain = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
// "St. George's" and "Saint George's" are one name: the gazetteer writes some places one way and people type the other.
const saintly = (s) => plain(s).replace(/\bsainte\b/g, 'ste').replace(/\bsaint\b/g, 'st');
let COUNTRY = { US: 'United States', CA: 'Canada', MX: 'Mexico' };
let PLACES = null;
async function places() {
  if (PLACES) return PLACES;
  const m = await import('./geo/places.js');
  COUNTRY = m.COUNTRIES;
  PLACES = m.PLACES.split('\n').map((ln) => {
    const [name, a, la, lo] = ln.split('|');
    const [area, cc] = m.AREAS[parseInt(a, 36)];
    return { name, area, cc, lat: la / 100, lon: lo / 100, key: saintly(name), akey: saintly(area) };
  });
  return PLACES;
}
export function parseLatLon(text) {
  const m = /^\s*(-?\d{1,2}(?:\.\d+)?)\s*°?\s*([NSns])?\s*[, ]\s*(-?\d{1,3}(?:\.\d+)?)\s*°?\s*([EWew])?\s*$/.exec(text || '');
  if (!m) return null;
  let lat = +m[1], lon = +m[3];
  if (m[2] && /s/i.test(m[2])) lat = -lat;
  if (m[4] && /w/i.test(m[4])) lon = -Math.abs(lon);
  if (Math.abs(lat) > 90 || Math.abs(lon) > 180) return null;
  return { lat, lon };
}
// The nearest named town to a point, within about 60 km, for a position the device gave. Looked up on this device.
export async function nearestPlace(lat, lon) {
  let all; try { all = await places(); } catch (err) { return null; }
  const k = Math.cos(lat * Math.PI / 180); let best = null, bd = 0.3;
  for (const p of all) { const d = (p.lat - lat) ** 2 + ((west(p.lon) - west(lon)) * k) ** 2; if (d < bd) { bd = d; best = p; } }
  return best;
}
// "Norfolk, VA"; "Duluth, MN"; "Havana, Cuba" (not "Havana, Havana, Cuba"); "Tucson, AZ"; "Mérida, Yucatán, Mexico"
export const placeLabel = (p) => {
  const country = COUNTRY[p.cc] || '', area = p.area && p.area !== p.name && p.area !== country ? p.area : '';
  return p.cc === 'US' ? `${p.name}, ${p.area || country}` : [p.name, area, country].filter(Boolean).join(', ');
};
export async function findPlaces(text, limit = 8) {
  const ll = parseLatLon(text);
  if (ll) return [{ name: `${ll.lat.toFixed(2)}, ${ll.lon.toFixed(2)}`, area: '', cc: '', ...ll, typed: true }];
  const parts = (text || '').split(',');
  const q = saintly(parts[0]), qa = parts[1] ? saintly(parts[1]) : '';
  if (q.length < 2) return [];
  const all = await places(), starts = [], inside = [];
  const areaOK = (p) => !qa || p.akey.startsWith(qa) || saintly(COUNTRY[p.cc] || '').startsWith(qa);
  for (const p of all) {
    if (!areaOK(p)) continue;
    if (p.key.startsWith(q)) { starts.push(p); if (starts.length >= limit) break; } else if (inside.length < limit && q.length >= 4 && p.key.includes(q)) inside.push(p);
  }
  // A country's name finds its largest place (the list runs largest first): "Grenada" is St. George's before Grenada, MS.
  const named = qa ? [] : Object.keys(COUNTRY).filter((cc) => q.length >= 4 && saintly(COUNTRY[cc]).startsWith(q))
    .map((cc) => all.find((p) => p.cc === cc)).filter((p) => p && !starts.includes(p) && !inside.includes(p));
  const exact = named.filter((p) => saintly(COUNTRY[p.cc]) === q);
  return exact.concat(starts, named.filter((p) => !exact.includes(p)), inside).slice(0, limit);
}

// ---------------------------------------------------------------- the bird lists
// One entry per species in a square: [index into BIRDS, how common (0..3), stays the winter, part].
// The part is 0 nests here (on the June list), 1 winters here (on the January list and not the June one),
// 2 visits (recorded in some other month, or too seldom to make either list).
const A64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
function unpack(s) {
  const out = []; let prev = -1, v = 0, sh = 0;
  for (let i = 0; i < s.length; i++) {
    const d = A64.indexOf(s[i]);
    v |= (d & 31) << sh; sh += 5;
    if (!(d & 32)) { prev += (v >>> 5) + 1; out.push([prev, v & 3, (v >> 2) & 1, (v >> 3) & 3]); v = 0; sh = 0; }
  }
  return out;
}
const bandCache = new Map();
// The lists come in ten-degree bands of latitude. The first time any band is wanted, every band is asked for:
// fetching only the player's own would tell the server holding the page which band they chose.
async function band(lat) {
  if (!bandCache.size) for (const b of BANDS) bandCache.set(b, import(`./geo/cells${b}.js`).then((m) => m.default, () => ({})));
  return bandCache.get(Math.floor(lat / 10) * 10) || {};
}
let BIRDS = null;
async function birds() { if (!BIRDS) BIRDS = await import('./geo/birds.js'); return BIRDS; }

// The square a point falls in, or the nearest one that has a list. A square with too few nesting birds of its
// own names the square it borrows them from; that square's lists come along as `src`.
const rec = (c, y, x) => ({ lat: y, lon: x, n: c[0], list: c[1], january: c[2] || 0, from: c[3] || null, year: c[4] || 0 });
async function cellFor(lat, lon) {
  const la = Math.floor(lat), lo = Math.floor(west(lon));
  for (let d = 0; d <= 3; d++) {
    let hit = null, bd = 1e9;
    for (let y = la - d; y <= la + d; y++) for (let x = lo - d; x <= lo + d; x++) {
      if (Math.max(Math.abs(y - la), Math.abs(x - lo)) !== d) continue;
      const c = (await band(y))[`${y},${x}`];
      if (c) { const dd = (y + 0.5 - lat) ** 2 + (x + 0.5 - west(lon)) ** 2; if (dd < bd) { bd = dd; hit = rec(c, y, x); } }
    }
    if (hit) {
      if (hit.from) {
        const [y, x] = hit.from.split(',').map(Number), c = (await band(y))[hit.from];
        hit.src = c ? rec(c, y, x) : null;
      }
      return hit;
    }
  }
  return null;
}

// ---------------------------------------------------------------- a species from its measurements
// columns of BIRDS, as written by data/pack.py
const C = { name: 0, sci: 1, fam: 2, mass: 3, hab: 4, dens: 5, niche: 6, life: 7, mig: 8, nest: 9, clutch: 10, broods: 11, beak: 12, tarsus: 13, tail: 14, wing: 15, hwi: 16, bdepth: 17, hz: 18, dur: 19, flags: 20, also: 21 };
const HAB = { FOREST: 0, WOODLAND: 1, SHRUB: 2, GRASS: 3, WETLAND: 4, RIVER: 5, COAST: 6, MARINE: 7, DESERT: 8, ROCK: 9, HUMAN: 10 };
const NICHE = { INV: 0, GRAN: 1, FRUG: 2, NECT: 3, VERT: 4, AQP: 5, OMNI: 6, HERBT: 7, HERBA: 8, SCAV: 9 };
const NB_ = { ground: 1, tree: 2, nontree: 4, cliff: 8, under: 16, water: 32, scrape: 64, platform: 128, cup: 256, dome: 512, tunnel: 1024, pcav: 2048, scav: 4096, parasite: 8192 };
export const HAB_WORD = ['forest', 'woodland', 'shrubland', 'grassland', 'wetland', 'rivers', 'coast', 'sea', 'desert', 'rock', 'towns and farms'];
export const NICHE_WORD = ['invertebrates', 'seeds', 'fruit', 'nectar', 'vertebrates', 'fish and water animals', 'a mixed diet', 'plants', 'water plants', 'carrion'];

function hash32(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

// ---- colour, by family. These are sketches: the shape is measured, the colours are a family's usual ones.
function hsl(hex) {
  const n = parseInt(hex.slice(1), 16), r = (n >> 16) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
  let h = 0, s = 0;
  if (d) { s = d / (1 - Math.abs(2 * l - 1)); h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60; if (h < 0) h += 360; }
  return [h, s, l];
}
function hex([h, s, l]) {
  const c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs(((h / 60) % 2) - 1)), m = l - c / 2;
  const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  return '#' + [r, g, b].map((v) => Math.round((v + m) * 255).toString(16).padStart(2, '0')).join('');
}
const tint = (c, dh, dl) => { const [h, s, l] = hsl(c); return hex([(h + dh + 360) % 360, s, clamp(l + dl, 0.06, 0.95)]); };

// [shape, beak, perch, voice, back, belly, head, wing, tail, marks...]
const K = '#1c1c20', WH = '#f1eee6';
const STYLE = {
  duck: ['duck', 'duck', 'float', 'quack', '#7a6a52', '#cdbfa0', '#5c5244', '#6a5c48', '#4a4034'],
  goose: ['goose', 'duck', 'float', 'honk', '#7d7362', '#d6cfc0', '#2a2a2c', '#6d6454', '#2a2a2c'],
  swan: ['swan', 'duck', 'float', 'honk', '#f2f0ea', '#f7f5f0', '#f2f0ea', '#e8e6e0', '#ecebe5'],
  grebe: ['duck', 'dagger', 'float', 'wail', '#4a4844', '#d9d4c8', '#33302c', '#45423e', '#3a3834'],
  loon: ['duck', 'dagger', 'float', 'wail', '#26282c', '#eeece6', '#1e2024', '#2a2c30', '#222428', ['wingspots', WH]],
  cormorant: ['duck', 'hook', 'float', 'croak', '#26282a', '#2e3032', '#222426', '#2a2c2e', '#1e2022'],
  pelican: ['duck', 'dagger', 'float', 'croak', '#e6e2d8', '#efece4', '#e9e4d0', '#8a8478', '#d8d4ca', { beakC: '#e8a84a' }],
  puffin: ['duck', 'cone', 'float', 'croak', '#222428', '#eeece6', '#222428', '#2a2c30', '#1e2024', ['cheek', '#e4e2dc'], { beakC: '#e8702a', legC: '#e8702a' }],
  turkey: ['quail', 'cone', 'ground', 'cluck', '#3a3028', '#2e2620', '#b8322a', '#4a3e32', '#4a3a2c', ['tailtip', '#c8a878'], ['bars', '#6a5a3a'], { neckFromHead: 1, beakC: '#a8988a' }],
  avocet: ['shore', 'up', 'water', 'pipe', '#f2f0ea', '#f6f4ef', '#c8885a', '#1e1e22', '#f2f0ea', ['backpatch', K], { legC: '#7a9ab8' }],
  stilt: ['shore', 'thin', 'water', 'pipe', '#1e1e22', '#f6f4ef', '#1e1e22', '#1e1e22', '#d8d8d4', ['throat', WH], { legC: '#e8909a' }],
  seabird: ['duck', 'hook', 'float', 'croak', '#5a5c62', '#eceae4', '#6a6c72', '#4a4c52', '#44464c'],
  alcid: ['duck', 'cone', 'float', 'croak', '#222428', '#eeece6', '#222428', '#2a2c30', '#1e2024'],
  coot: ['duck', 'cone', 'float', 'quack', '#3a3c40', '#4a4c50', '#232427', '#36383c', '#2e3034'],
  rail: ['shore', 'thin', 'reed', 'quack', '#7a5f42', '#9a8a78', '#6f6a66', '#6a5238', '#5a4630', ['bars', '#3a3028']],
  heron: ['heron', 'dagger', 'water', 'croak', '#7d8a98', '#c9ced2', '#e6e8ea', '#66727f', '#5a6672'],
  egret: ['heron', 'dagger', 'water', 'croak', '#f4f3ee', '#f8f7f3', '#f4f3ee', '#ecebe5', '#efeee9'],
  ibis: ['ibis', 'curve', 'water', 'croak', '#5a3a36', '#6a4640', '#5e3e3a', '#3e4a40', '#36403a'],
  crane: ['crane', 'dagger', 'ground', 'honk', '#9a9a96', '#b0aea8', '#a8a6a0', '#8a8a86', '#7c7c78', ['cap', '#b8322a']],
  gull: ['shore', 'dagger', 'ground', 'gull', '#a8afb8', '#f4f3ee', '#f4f3ee', '#8f97a2', '#f0efea', ['tailtip', K]],
  tern: ['swallow', 'dagger', 'post', 'gull', '#b8bfc8', '#f4f3ee', '#f4f3ee', '#a4acb6', '#eeeeea', ['cap', K]],
  shore: ['shore', 'thin', 'ground', 'pipe', '#8a7458', '#eeeae0', '#8f7a5e', '#7a664c', '#6a5842', ['streaks', '#5a4a38']],
  plover: ['shore', 'thin', 'ground', 'pipe', '#a08c6c', '#f3f0e8', '#a08c6c', '#8c7a5c', '#7a6a50', ['band', K], ['forehead', WH]],
  quail: ['quail', 'cone', 'ground', 'cluck', '#8a6a4a', '#c8b494', '#7a5a40', '#7a5e42', '#6a5038', ['speckle', '#3a2c20']],
  grouse: ['quail', 'cone', 'ground', 'boom', '#7a6a52', '#a89a80', '#6a5c48', '#6c5e48', '#4a4034', ['bars', '#3a3026']],
  dove: ['song', 'thin', 'wire', 'coo', '#9a8a78', '#c9b8a6', '#a89886', '#8a7c6c', '#7a6e60', ['wingspots', '#3a3430']],
  cuckoo: ['song', 'curve', 'twig', 'coo', '#7a6a58', '#ece8de', '#7f6f5c', '#8a6040', '#3a3632', ['tailtip', WH]],
  nightjar: ['song', 'thin', 'ground', 'churr', '#6a5a48', '#8a7a64', '#6f5f4c', '#5a4c3c', '#4f4336', ['speckle', '#2e261e'], ['throat', WH]],
  swift: ['swallow', 'thin', 'wire', 'twitter', '#3a3836', '#4a4846', '#403e3c', '#34322f', '#2e2c2a'],
  hummer: ['hummer', 'needle', 'hover', 'tick', '#3f8f4e', '#dcdcd0', '#3a8a4a', '#4a4844', '#2f3a32'],
  vulture: ['raptor', 'hook', 'post', 'hiss', '#2c2a28', '#343230', '#8a3a34', '#3a3836', '#262422'],
  raptor: ['raptor', 'hook', 'post', 'scream', '#6a5642', '#e6dcc8', '#735e48', '#5c4a3a', '#8a6a4a', ['streaks', '#5a4636'], ['tailbars', '#3a2e24']],
  falcon: ['raptor', 'hook', 'post', 'kek', '#5c6470', '#e9dfcc', '#4c545f', '#4e5661', '#4a525c', ['malar2', K], ['spots', '#3a3430']],
  owl: ['owl', 'hook', 'twig', 'hoot', '#7a6650', '#d9ccb4', '#806a54', '#6a5844', '#5f4f3e', ['facedisk', '#d6c8b0'], ['streaks', '#5a4838']],
  trogon: ['song', 'cone', 'twig', 'coo', '#2f7a52', '#c8322e', '#2c6e4c', '#4a4e52', '#2a3a34', ['band', WH]],
  motmot: ['song', 'dagger', 'twig', 'hoot', '#3f8a5a', '#b98a4a', '#2f6a9a', '#3a7a6a', '#2f6a7a', ['mask', K]],
  kingfisher: ['song', 'dagger', 'twig', 'rattle', '#4f6f8f', '#f0eee8', '#48688a', '#44607c', '#3c5670', ['collar', WH], ['band', '#4f6f8f']],
  toucan: ['song', 'toucan', 'twig', 'croak', '#232528', '#2c2e31', '#232528', '#28292c', '#1f2023', ['throat', '#f0d84a']],
  woodpecker: ['cling', 'chisel', 'trunk', 'drum', '#2a2a2c', '#eceae2', '#2a2a2c', '#2e2e30', '#222224', ['wingspots', WH], ['nape', '#c62828']],
  parrot: ['song', 'hook', 'twig', 'squawk', '#3f9a4a', '#58aa52', '#48a24f', '#368a42', '#2f7a3a'],
  flycatcher: ['song', 'thin', 'twig', 'phrase', '#6f7460', '#e6e2c8', '#666b58', '#565a4c', '#4e5246', ['wingbars', '#e4e0d0']],
  kingbird: ['song', 'thin', 'wire', 'twitter', '#6a6e70', '#e8dc7a', '#7a7e82', '#4e4c48', '#3a3836', ['throat', WH]],
  antbird: ['song', 'thin', 'twig', 'trill', '#4a4a4e', '#8a8a8c', '#3a3a3e', '#44403c', '#38363a', ['wingspots', WH]],
  ovenbird: ['song', 'thin', 'twig', 'trill', '#8a5a36', '#c9a57a', '#7f5232', '#7a4e2e', '#9a5a30'],
  creeper: ['cling', 'curve', 'trunk', 'thin', '#8a5a36', '#e6dcc8', '#7f5232', '#7a4e2e', '#9a5a30', ['streaks', '#e0d4bc']],
  vireo: ['song', 'thin', 'twig', 'phrase', '#6f8458', '#eeeadc', '#7a8a8e', '#5a6a4c', '#52604a', ['eyeline', WH], ['wingbars', WH]],
  shrike: ['song', 'hook', 'post', 'harsh', '#9aa0a6', '#eeece8', '#a2a8ae', '#26262a', '#222226', ['mask', K], ['wingpatch', WH]],
  crow: ['song', 'cone', 'post', 'caw', '#1c1c22', '#222228', '#1c1c22', '#1e1e26', '#18181e'],
  jay: ['song', 'cone', 'twig', 'harsh', '#3f6fae', '#d9d9d6', '#3a66a2', '#3a6ab0', '#2f5a9a', ['wingbars', WH]],
  magpie: ['song', 'cone', 'post', 'harsh', '#1c1c22', '#f0eee8', '#1c1c22', '#28506a', '#1e3a3a', ['wingpatch', WH]],
  tit: ['song', 'thin', 'twig', 'phrase', '#8a8e90', '#eeeae0', '#8a8e90', '#74787a', '#6a6e70'],
  chickadee: ['song', 'thin', 'twig', 'phrase', '#8a8e90', '#eeeae0', '#eeeae0', '#74787a', '#6a6e70', ['cap', K], ['bib', K]],
  nuthatch: ['cling', 'thin', 'trunk', 'thin', '#6f8298', '#eeeae0', '#eeeae0', '#5f7288', '#4f5f72', ['cap', K]],
  lark: ['song', 'thin', 'ground', 'tinkle', '#a88c66', '#eeeadc', '#a88c66', '#8f7654', '#3a3430', ['streaks', '#6a5640']],
  swallow: ['swallow', 'thin', 'wire', 'twitter', '#34507a', '#eee9de', '#2f4a72', '#34363c', '#2c2e34'],
  kinglet: ['song', 'thin', 'twig', 'thin', '#7a8a58', '#d9d8c4', '#7f8a62', '#5a6046', '#50563e', ['wingbars', WH]],
  waxwing: ['song', 'thin', 'twig', 'thin', '#a98b68', '#d9c98c', '#b08e66', '#6a6e74', '#5a5e64', ['mask', K], ['tailtip', '#e9c93a']],
  wren: ['song', 'curve', 'twig', 'bubble', '#8a5e3a', '#d8c4a0', '#84593a', '#7a5032', '#6f482c', ['bars', '#4a3220'], ['eyeline', '#efe6d2']],
  gnatcatcher: ['song', 'thin', 'twig', 'thin', '#7f93a6', '#eeeeea', '#7a8ea2', '#5a626c', '#26282c', ['tailedge', WH]],
  mimid: ['song', 'curve', 'post', 'mimic', '#8a7458', '#eee6d2', '#8a7458', '#7a664c', '#6a5842', ['streaks', '#5a4636']],
  thrush: ['song', 'thin', 'ground', 'flute', '#7a5c40', '#f0eadc', '#7f6044', '#6f5238', '#6a4e34', ['spots', '#4a3828']],
  bluebird: ['song', 'thin', 'post', 'phrase', '#3f6fc0', '#eee6dc', '#3a68b8', '#3566b4', '#2f5aa4', ['breast', '#c8703a']],
  robin: ['song', 'thin', 'ground', 'flute', '#5f5c58', '#c8562a', '#2e2c2a', '#55524e', '#3a3836', ['throat', WH]],
  pipit: ['song', 'thin', 'ground', 'tinkle', '#8a7c62', '#eee6d0', '#8a7c62', '#766a54', '#5a5040', ['streaks', '#5a4e3c'], ['tailedge', WH]],
  finch: ['song', 'cone', 'twig', 'warble', '#8a7458', '#e2dccc', '#b8423a', '#6a5a48', '#5a4c3c', ['streaks', '#6a5844']],
  siskin: ['song', 'cone', 'twig', 'warble', '#7a7a48', '#e6dc7a', '#6f703f', '#2c2c2e', '#262628', ['wingbars', '#e9d24a']],
  longspur: ['song', 'cone', 'ground', 'tinkle', '#9a8262', '#eee8da', '#2a2826', '#8a7254', '#3a3430', ['streaks', '#5a4a38'], ['nape', '#a85a2e']],
  sparrow: ['song', 'cone', 'ground', 'trillsong', '#8a6c4a', '#e6dfd0', '#8f7458', '#7a5c3c', '#6a5034', ['backstreak', '#3e2e20'], ['crownstripe', '#e6dcc6']],
  towhee: ['song', 'cone', 'ground', 'trillsong', '#2a2a2c', '#eeeae0', '#2a2a2c', '#2e2e30', '#222224', ['flank', '#b85a2a']],
  junco: ['song', 'cone', 'ground', 'trill', '#5a5c62', '#eeece6', '#4c4e54', '#52545a', '#3a3c42', ['tailedge', WH]],
  blackbird: ['song', 'cone', 'reed', 'creak', '#1e1e22', '#26262a', '#1e1e22', '#222226', '#1a1a1e'],
  grackle: ['song', 'cone', 'post', 'creak', '#1e2230', '#262a36', '#22283a', '#20242e', '#1a1c24'],
  oriole: ['song', 'dagger', 'twig', 'flute', '#222224', '#ec8a22', '#222224', '#2a2a2c', '#2e2a26', ['rump', '#ec8a22'], ['wingbars', WH]],
  meadowlark: ['song', 'dagger', 'ground', 'flute', '#8f7652', '#f0cf3a', '#8f7652', '#7a6444', '#6a563a', ['vee', K], ['backstreak', '#3e3020']],
  warbler: ['song', 'thin', 'twig', 'warble', '#7a8a4a', '#f0d84a', '#8a9a52', '#5a6a40', '#4f5c3a', ['wingbars', WH]],
  wwarbler: ['song', 'thin', 'twig', 'warble', '#6a7a84', '#eeeae0', '#5f6f7a', '#4f5c66', '#46525c', ['wingbars', WH], ['streaks', '#2e2e30']],
  cardinal: ['song', 'cone', 'twig', 'whistle', '#b8322a', '#d2483a', '#c8382e', '#9a2c26', '#8a2822', ['mask', K]],
  grosbeak: ['song', 'cone', 'twig', 'flute', '#2a2826', '#eeeae0', '#2a2826', '#2e2c2a', '#262422', ['breast', '#d2542e'], ['wingbars', WH]],
  bunting: ['song', 'cone', 'twig', 'warble', '#3a5fc0', '#4a6fd0', '#3358b8', '#3a4a7a', '#34426e'],
  tanager: ['song', 'cone', 'twig', 'phrase', '#c83a2a', '#d84a32', '#cc3e2c', '#2a2828', '#262424'],
  tropical: ['song', 'cone', 'twig', 'phrase', '#3a7ab8', '#e0c83a', '#3f82c0', '#2c2c30', '#28282c'],
  seedeater: ['song', 'cone', 'reed', 'warble', '#3a3a3e', '#eeeae0', '#2a2a2e', '#34343a', '#2c2c30', ['collar', WH]],
  manakin: ['song', 'thin', 'twig', 'tick', '#222226', '#2a2a2e', '#d83a2a', '#262628', '#1e1e22'],
  starling: ['song', 'dagger', 'ground', 'creak', '#2a2e36', '#30343c', '#2c3038', '#3a3630', '#2a2826', ['speckle', '#d8cfb8']],
  dipper: ['song', 'thin', 'water', 'bubble', '#5a5e64', '#62666c', '#5f5a54', '#52565c', '#4a4e54'],
  plain: ['song', 'thin', 'twig', 'phrase', '#7f7460', '#e4dccb', '#7a705c', '#6a6050', '#5f5648'],
  // the odd families: the body plan is the game's own, the proportions are each bird's measurements
  ostrich: ['ratite', 'duck', 'ground', 'boom', '#232220', '#2a2826', '#c9a8a0', '#f1eee6', '#f1eee6', { neckFromHead: 1, beakC: '#b8a090', legC: '#c9a8a0' }],
  rhea: ['ratite', 'duck', 'ground', 'boom', '#8a857c', '#cfc8bc', '#7f7a72', '#9a958c', '#8a857c', { beakC: '#8a7a68', legC: '#8a8478' }],
  emu: ['ratite', 'duck', 'ground', 'boom', '#6a5a48', '#6a5a48', '#5a6a7a', '#6a5a48', '#5a4a3a', ['shag', '#4a3e30'], { neckFromHead: 1, beakC: '#3a3430', legC: '#5a5048' }],
  cassowary: ['ratite', 'duck', 'ground', 'boom', '#16161a', '#16161a', '#3a6ab8', '#16161a', '#16161a', ['shag', '#2a2a30'], ['helmet', '#8a7a5a'], ['wattle', '#c8322a'], { neckFromHead: 1, beakC: '#2a2a2c', legC: '#6a6660' }],
  flamingo: ['flamingo', 'bent', 'water', 'honk', '#ee9a96', '#f4b2aa', '#f0a6a0', '#e47a78', '#ec9490', ['primaries', K], ['billtip', K], { beakC: '#f2d6cc', legC: '#e88a86', eyeC: '#e8d24a' }],
  stork: ['stork', 'dagger', 'water', 'croak', '#f2f0ea', '#f6f4ef', '#5a5650', '#f2f0ea', '#1e1e22', ['primaries', K], { neckFromHead: 1, beakC: '#4a4440', legC: '#3a3a3c' }],
  spoonbill: ['ibis', 'spoon', 'water', 'croak', '#f0a6b4', '#f6c2c8', '#e6e2c0', '#e06a86', '#e8a8a0', { beakC: '#8a9a8a', legC: '#a8484a' }],
  hornbill: ['song', 'casque', 'twig', 'honk', '#1e1e22', '#f0eee8', '#1e1e22', '#222226', '#1e1e22', ['tailtip', WH], { beakC: '#d8c8a0', casqueC: '#efe6cc' }],
  turaco: ['song', 'cone', 'twig', 'croak', '#3f8a4a', '#4a9a52', '#3a8a44', '#c8322a', '#2a5a7a', ['cheek', WH], { crest: 1, beakC: '#c8322a', eyeRing: '#c8322a' }],
  goaway: ['song', 'cone', 'twig', 'croak', '#9a9894', '#b0aea8', '#a2a09a', '#8a8884', '#7a7874', { crest: 1, beakC: '#2a2a2c' }],
  beeeater: ['song', 'curve', 'wire', 'trill', '#b8642e', '#3aa0a0', '#b8642e', '#4a9a6a', '#4a8a6a', ['throat', '#f0d24a'], ['mask', K], { streamers: 0.28 }],
  roller: ['song', 'hook', 'post', 'harsh', '#7a6248', '#5aa0d0', '#6a9ac0', '#2f5aa0', '#3a6aa8', ['wingpatch', '#4ab0e0']],
  hoopoe: ['song', 'curve', 'ground', 'hoot', '#d09a6a', '#e0b48a', '#d6a072', '#1e1e22', '#1e1e22', ['wingbars', WH], ['backbars', K], { crest: 4, crestC: '#d6a072' }],
  screamer: ['screamer', 'cone', 'ground', 'honk', '#6a6a68', '#9a9a96', '#a8a8a4', '#4a4a4a', '#5a5a58', ['neckring', K], { legC: '#c86a3a' }],
  magpiegoose: ['goose', 'duck', 'ground', 'honk', '#f0eee8', '#f2f0ea', '#1e1e22', '#1e1e22', '#1e1e22', { neckFromHead: 1, beakC: '#c89a7a', legC: '#d88a3a' }],
  guineafowl: ['quail', 'cone', 'ground', 'cluck', '#3a3c44', '#3a3c44', '#6a9ac8', '#3a3c44', '#33353c', ['speckle', WH], ['helmet', '#c8a87a'], { beakC: '#c8a87a' }],
  sandgrouse: ['quail', 'cone', 'ground', 'cluck', '#b89a6a', '#c8a878', '#c0a070', '#a88a5a', '#9a7c50', ['band', '#6a4a2a'], ['speckle', '#6a5030']],
  guan: ['song', 'cone', 'twig', 'cluck', '#5a4e40', '#8a7a62', '#4e4438', '#52483a', '#3e362c', ['throat', '#c8322a']],
  puffbird: ['song', 'hook', 'twig', 'phrase', '#7a5a3a', '#eadcc0', '#7a5a3a', '#6a4c30', '#5a4028', ['collar', WH], { headR: 1.25 }],
  oilbird: ['song', 'hook', 'twig', 'scream', '#8a4a2a', '#a05a34', '#8a4a2a', '#7a4024', '#6a3820', ['wingspots', WH], { eyeC: '#b8562a' }],
  tropicbird: ['song', 'dagger', 'post', 'scream', '#f4f3ee', '#f6f5f1', '#f4f3ee', '#eceae4', '#f4f3ee', ['mask', K], ['backbars', K], ['primaries', K], { beakC: '#d8402a', streamers: 2.2 }],
  frigate: ['raptor', 'hook', 'post', 'croak', '#1c1c20', '#1e1e22', '#1c1c20', '#222226', '#1a1a1e', ['throat', '#c8322a'], { tailFork: 3, beakC: '#7a7a80', tilt: -0.45 }],
};
const FAMILY = {
  Tinamidae: 'quail', Anatidae: 'duck', Cracidae: 'guan', Numididae: 'guineafowl', Odontophoridae: 'quail', Phasianidae: 'grouse', Phoenicopteridae: 'flamingo',
  Podicipedidae: 'grebe', Pteroclidae: 'sandgrouse', Columbidae: 'dove', Cuculidae: 'cuckoo', Caprimulgidae: 'nightjar', Steatornithidae: 'oilbird', Nyctibiidae: 'nightjar',
  Apodidae: 'swift', Trochilidae: 'hummer', Aramidae: 'ibis', Gruidae: 'crane', Heliornithidae: 'grebe', Rallidae: 'rail', Burhinidae: 'plover',
  Recurvirostridae: 'shore', Haematopodidae: 'shore', Charadriidae: 'plover', Jacanidae: 'rail', Scolopacidae: 'shore', Glareolidae: 'plover',
  Stercorariidae: 'seabird', Alcidae: 'alcid', Laridae: 'gull', Eurypygidae: 'heron', Phaethontidae: 'tropicbird', Gaviidae: 'loon', Diomedeidae: 'seabird',
  Oceanitidae: 'seabird', Hydrobatidae: 'seabird', Procellariidae: 'seabird', Ciconiidae: 'stork', Fregatidae: 'frigate', Sulidae: 'pelican',
  Anhingidae: 'cormorant', Phalacrocoracidae: 'cormorant', Threskiornithidae: 'ibis', Pelecanidae: 'pelican', Ardeidae: 'heron', Cathartidae: 'vulture',
  Pandionidae: 'raptor', Accipitridae: 'raptor', Tytonidae: 'owl', Strigidae: 'owl', Trogonidae: 'trogon', Upupidae: 'hoopoe', Todidae: 'motmot',
  Momotidae: 'motmot', Alcedinidae: 'kingfisher', Galbulidae: 'motmot', Bucconidae: 'puffbird', Capitonidae: 'toucan', Semnornithidae: 'toucan',
  Ramphastidae: 'toucan', Picidae: 'woodpecker', Falconidae: 'falcon', Psittacidae: 'parrot', Psittaculidae: 'parrot', Sapayoidae: 'flycatcher',
  Pipridae: 'manakin', Cotingidae: 'manakin', Tityridae: 'flycatcher', Oxyruncidae: 'flycatcher', Onychorhynchidae: 'flycatcher', Tyrannidae: 'flycatcher',
  Conopophagidae: 'antbird', Thamnophilidae: 'antbird', Grallariidae: 'ovenbird', Rhinocryptidae: 'antbird', Formicariidae: 'ovenbird', Furnariidae: 'ovenbird',
  Vireonidae: 'vireo', Monarchidae: 'flycatcher', Laniidae: 'shrike', Corvidae: 'jay', Remizidae: 'tit', Paridae: 'tit', Alaudidae: 'lark',
  Acrocephalidae: 'plain', Donacobiidae: 'wren', Locustellidae: 'plain', Hirundinidae: 'swallow', Aegithalidae: 'tit', Cettiidae: 'plain', Phylloscopidae: 'kinglet',
  Pycnonotidae: 'plain', Sylviidae: 'plain', Zosteropidae: 'kinglet', Leiothrichidae: 'plain', Regulidae: 'kinglet', Dulidae: 'plain', Bombycillidae: 'waxwing',
  Ptiliogonatidae: 'waxwing', Sittidae: 'nuthatch', Certhiidae: 'creeper', Polioptilidae: 'gnatcatcher', Troglodytidae: 'wren', Mimidae: 'mimid',
  Sturnidae: 'starling', Cinclidae: 'dipper', Turdidae: 'thrush', Muscicapidae: 'thrush', Peucedramidae: 'warbler', Ploceidae: 'finch', Viduidae: 'finch',
  Estrildidae: 'finch', Prunellidae: 'sparrow', Passeridae: 'sparrow', Motacillidae: 'pipit', Fringillidae: 'finch', Rhodinocichlidae: 'tanager',
  Calcariidae: 'longspur', Emberizidae: 'sparrow', Passerellidae: 'sparrow', Icteriidae: 'warbler', Icteridae: 'blackbird', Parulidae: 'warbler',
  Cardinalidae: 'tanager', Mitrospingidae: 'tropical', Thraupidae: 'tropical',
  Struthionidae: 'ostrich', Rheidae: 'rhea', Dromaiidae: 'emu', Casuariidae: 'cassowary', Bucerotidae: 'hornbill', Musophagidae: 'turaco',
  Meropidae: 'beeeater', Coraciidae: 'roller', Anhimidae: 'screamer', Anseranatidae: 'magpiegoose',
};
// A genus that does not look like the rest of its family.
const GENUS = {
  Branta: 'goose', Anser: 'goose', Cygnus: 'swan', Fulica: 'coot', Gallinula: 'coot', Porphyrio: 'coot', Ardea: 'heron', Egretta: 'egret', Bubulcus: 'egret',
  Sterna: 'tern', Sternula: 'tern', Thalasseus: 'tern', Hydroprogne: 'tern', Chlidonias: 'tern', Gelochelidon: 'tern', Onychoprion: 'tern', Rynchops: 'tern',
  Corvus: 'crow', Pica: 'magpie', Poecile: 'chickadee', Sialia: 'bluebird', Turdus: 'robin', Tyrannus: 'kingbird', Myiarchus: 'kingbird', Pitangus: 'kingbird',
  Myiozetetes: 'kingbird', Megarynchus: 'kingbird', Myiodynastes: 'kingbird', Spinus: 'siskin', Junco: 'junco', Pipilo: 'towhee', Icterus: 'oriole',
  Sturnella: 'meadowlark', Leistes: 'meadowlark', Quiscalus: 'grackle', Cardinalis: 'cardinal', Pheucticus: 'grosbeak', Passerina: 'bunting', Cyanoloxia: 'bunting',
  Cyanocompsa: 'bunting', Mniotilta: 'wwarbler', Parkesia: 'thrush', Seiurus: 'thrush', Sporophila: 'seedeater', Volatinia: 'seedeater', Falco: 'falcon',
  Caracara: 'vulture', Xiphorhynchus: 'creeper', Dendrocolaptes: 'creeper', Lepidocolaptes: 'creeper', Xiphocolaptes: 'creeper', Sittasomus: 'creeper', Glyphorynchus: 'creeper', Dendrocincla: 'creeper', Campylorhamphus: 'creeper', Deconychura: 'creeper', Dendroplex: 'creeper', Fratercula: 'puffin', Meleagris: 'turkey', Recurvirostra: 'avocet', Himantopus: 'stilt', Crinifer: 'goaway', Corythaixoides: 'goaway', Platalea: 'spoonbill', Pelecanus: 'pelican', Ceryle: 'kingfisher', Megaceryle: 'kingfisher', Chloroceryle: 'kingfisher', Certhia: 'creeper',
};
// A genus whose bill is not its family's, and the deeply forked tails.
const BILL = { Numenius: 'curve', Limosa: 'up', Recurvirostra: 'up', Pelecanus: 'pouch', Phaethornis: 'curve', Glaucis: 'curve', Eutoxeres: 'curve', Platalea: 'spoon' };
const FORK = { 'Hirundo rustica': 2, Sterna: 2, Elanoides: 2, Fregata: 3, 'Tyrannus forficatus': 3, 'Tyrannus savana': 3 };
const NOCTURNAL = new Set(['Strigidae', 'Tytonidae', 'Caprimulgidae', 'Nyctibiidae', 'Steatornithidae']);
// Nightjars call at dusk and again in the dark before dawn, as well as on moonlit nights (Perez-Granados et al. 2021,
// Ethology Ecology & Evolution 34:66, doi:10.1080/03949370.2021.1886182; Lerminiaux et al. 2025, Can. J. Zool. 103, on the
// Common Poorwill), so they open the dawn chorus.
const TWILIGHT = new Set(['Caprimulgidae']);
const PRECOCIAL = new Set(['Tinamidae', 'Anatidae', 'Cracidae', 'Numididae', 'Odontophoridae', 'Phasianidae', 'Podicipedidae', 'Gruidae', 'Rallidae', 'Aramidae', 'Burhinidae', 'Recurvirostridae', 'Haematopodidae', 'Charadriidae', 'Jacanidae', 'Scolopacidae', 'Gaviidae']);
const ROOKERY = new Set(['Ardeidae', 'Threskiornithidae', 'Ciconiidae', 'Phalacrocoracidae', 'Anhingidae', 'Pelecanidae', 'Fregatidae', 'Sulidae']);
const SHOREBIRD = new Set(['Scolopacidae', 'Charadriidae', 'Recurvirostridae', 'Haematopodidae', 'Burhinidae', 'Glareolidae']);
const SINGERS = new Set(['wren', 'thrush', 'robin', 'bluebird', 'mimid', 'sparrow', 'towhee', 'warbler', 'wwarbler', 'cardinal', 'grosbeak', 'bunting', 'tanager', 'oriole', 'meadowlark', 'finch', 'siskin', 'vireo', 'lark', 'kinglet', 'tropical']);
// Rough pitch of a call against the passerine song line, for birds that are not songbirds. The game's own.
const PITCH = { quack: 0.6, honk: 0.45, wail: 0.75, croak: 0.35, gull: 0.9, pipe: 1.5, cluck: 0.9, boom: 0.25, coo: 0.3, churr: 0.9, twitter: 1.1, tick: 1.1, hiss: 0.4, scream: 1.4, kek: 1.3, hoot: 0.28, rattle: 1.2, drum: 0.6, squawk: 1.0, caw: 0.75, harsh: 0.9, creak: 1 };

function voiceOf(kind, f, dur, seed) {
  let s = seed >>> 0;
  const r = () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
  const v = (k) => f * (1 + (r() - 0.5) * k), n = (lo, hi) => lo + Math.floor(r() * (hi - lo + 1));
  const rep = (k, notes) => { const o = []; for (let i = 0; i < k; i++) o.push(...notes.map((x) => x.slice())); return o; };
  const end = (a) => { a[a.length - 1][4] = 0; return a; };
  switch (kind) {
    case 'quack': return end(rep(n(3, 5), [['h', v(0.1), f * 0.8, 0.12, 0.07]]));
    case 'honk': return end(rep(n(2, 3), [['h', f * 0.85, f * 1.2, 0.2, 0.18]]));
    case 'wail': return end([['w', f * 0.7, f * 1.25, 0.5, 0.05], ['w', f * 1.25, f * 0.8, 0.6, 0]]);
    case 'croak': return end(rep(n(2, 3), [['h', v(0.15), f * 0.85, 0.24, 0.2]]));
    case 'gull': return end(rep(n(3, 5), [['h', f * 1.1, f * 0.8, 0.22, 0.09]]));
    case 'pipe': return end(rep(n(3, 6), [['w', v(0.06), f * (0.92 + r() * 0.16), 0.12, 0.07]]));
    case 'cluck': return end(rep(n(2, 3), [['w', f * 0.8, f * 1.3, 0.2, 0.14]]));
    case 'boom': return end(rep(n(3, 5), [['w', f, f * 0.92, 0.26, 0.2]]));
    case 'coo': return end([['w', f * 0.9, f * 1.2, 0.34, 0.12], ...rep(n(2, 3), [['w', f, f * 0.96, 0.36, 0.18]])]);
    case 'churr': return end(rep(n(3, 4), [['b', v(0.1), f * 1.1, 0.3, 0.14]]));
    case 'twitter': return end(rep(n(5, 9), [['b', v(0.3), v(0.3), 0.05 + r() * 0.06, 0.04]]));
    case 'tick': return end(rep(n(5, 8), [['w', f * 1.1, f * 0.85, 0.03, 0.08]]));
    case 'hiss': return end([['n', f, f * 0.8, 0.5, 0]]);
    case 'scream': return end([['h', f * 1.15, f * 0.7, 0.9, 0]]);
    case 'kek': return end(rep(n(5, 8), [['b', f, f * 1.08, 0.1, 0.06]]));
    case 'hoot': return end(rep(n(3, 6), [['w', f, f * 0.94, 0.2 + r() * 0.2, 0.16]]));
    case 'rattle': return end(rep(n(10, 16), [['n', f, f * 0.9, 0.03, 0.025]]));
    case 'drum': return end(rep(n(12, 20), [['n', f, f * 0.85, 0.022, 0.02]]));
    case 'squawk': return end(rep(n(2, 4), [['h', v(0.2), v(0.2), 0.18, 0.1]]));
    case 'caw': return end(rep(n(3, 4), [['h', f, f * 0.9, 0.3, 0.18]]));
    case 'harsh': return end(rep(n(2, 3), [['h', f, f * 0.9, 0.36, 0.2]]));
    case 'creak': return end([['w', f * 0.7, f * 0.75, 0.1, 0.04], ['w', f * 0.9, f, 0.1, 0.04], ['b', f * 1.2, f * 1.35, 0.5, 0]]);
    case 'trill': return end([['t', f, f * (0.96 + r() * 0.08), clamp(dur || 1.2, 0.6, 1.8), 0]]);
    case 'thin': return end(rep(n(3, 6), [['w', f * 1.05, f * 0.95, 0.14, 0.06]]));
    case 'tinkle': return end(rep(n(6, 10), [['w', v(0.35), v(0.35), 0.07, 0.035]]));
    case 'bubble': return end([...rep(n(2, 3), [['w', v(0.3), v(0.3), 0.09, 0.03]]), ['t', f, f * 0.9, 0.7, 0]]);
    case 'flute': return end(rep(n(3, 5), [['w', v(0.35), v(0.35), 0.22 + r() * 0.1, 0.1]]));
    case 'whistle': return end(rep(n(3, 5), [['w', f * 1.3, f * 0.75, 0.3, 0.1]]));
    case 'mimic': { const a = []; for (let i = 0; i < 3; i++) a.push(...rep(n(2, 3), [['w', v(0.5), v(0.5), 0.12, 0.05]])); return end(a); }
    case 'trillsong': return end([...rep(n(2, 3), [['w', v(0.2), v(0.2), 0.16, 0.08]]), ['t', f * 1.1, f * 1.05, 0.8, 0]]);
    case 'warble': { const k = n(6, 10), a = []; for (let i = 0; i < k; i++) a.push(['w', v(0.4), v(0.4), 0.08 + r() * 0.08, 0.035]); return end(a); }
    default: { // phrase
      const a = [], k = n(2, 4), shape = rep(1, [['w', v(0.3), v(0.3), 0.14 + r() * 0.1, 0.05], ['w', v(0.3), v(0.3), 0.1 + r() * 0.1, 0.12]]);
      for (let i = 0; i < k; i++) a.push(...shape.map((x) => x.slice()));
      return end(a);
    }
  }
}

// How this bird's nest and home translate to the game's nine kinds of ground.
// The nest table lists every kind of site a species has been recorded using, so a mallard is down as a
// cavity nester too. A hole counts here only when the table gives the species no open nest at all.
function siteOf(b, style, size) {
  const N = b.nest < 0 ? 0 : b.nest, h = b.hab, fam = b.family;
  const has = (k) => (N & NB_[k]) !== 0;
  const open = has('scrape') || has('platform') || has('cup') || has('dome') || has('tunnel');
  const hole = (has('pcav') || has('scav')) && !open;
  const wet = h === HAB.WETLAND || h === HAB.RIVER, sea = h === HAB.COAST || h === HAB.MARINE;
  const wetReq = wet ? 'nearWater2' : sea ? 'shore' : null;
  const openCountry = h === HAB.GRASS || h === HAB.SHRUB || h === HAB.HUMAN || h === HAB.DESERT || h === HAB.ROCK;
  const woods = h === HAB.FOREST ? [T.WOOD, T.OLD] : [T.WOOD, T.OLD, T.SCRUB];
  const far = size >= 4 ? 3 : undefined;
  if (has('parasite')) return null;
  if (has('pcav') && fam === 'Picidae') return { nest: 'excav', terr: openCountry ? [T.SCRUB, T.WOOD, T.OLD] : [T.WOOD, T.OLD], spacing: size >= 3 ? 2 : undefined };
  if (hole && (has('cliff') || has('under')) && !has('tree')) {
    if (fam === 'Hirundinidae' || fam === 'Alcedinidae' || fam === 'Momotidae' || wetReq) return { nest: 'bank', terr: [T.BARE, T.MEADOW, T.SCRUB, T.MARSH], req: 'shore', colonial: fam === 'Hirundinidae' || style === 'alcid' || style === 'seabird' ? 3 : undefined };
    return { nest: 'bank', terr: [T.BARE, T.MEADOW, T.SCRUB], crevice: !has('pcav') };
  }
  if (hole) return { nest: size <= 2 ? 'cavS' : 'cavL', terr: null, req: wetReq ? 'nearWater2' : openCountry || (b.dens === 3 && h !== HAB.FOREST) ? 'nearOpen' : null, spacing: far };
  if (fam === 'Anatidae') return { nest: 'ground', terr: [T.MEADOW, T.MARSH, T.SCRUB], req: 'nearWater2' };
  if (has('water') || (h === HAB.WETLAND && !has('tree') && (has('nontree') || b.life === 3))) return { nest: 'reed', terr: [T.MARSH], colonial: style === 'blackbird' ? 2 : undefined };
  if (style === 'gull' || style === 'tern' || style === 'alcid' || style === 'seabird' || style === 'pelican') {
    if (has('tree') && !has('ground') && !has('cliff')) return { nest: 'canopy', terr: [T.WOOD, T.OLD, T.SCRUB], req: 'nearWater2' };
    return { nest: 'bare', terr: [T.BARE, T.MARSH], req: 'shore', colonial: 3 };
  }
  if (has('cliff') && !has('tree') && !has('nontree')) return { nest: 'structure', terr: [T.BARE, T.PAVE], colonial: fam === 'Hirundinidae' || fam === 'Apodidae' ? 3 : undefined, spacing: far };
  if (has('tree') && ROOKERY.has(fam)) return { nest: 'rookery', terr: [T.WOOD, T.OLD], req: 'nearWater1', colonial: 4, spacing: 3 };
  if (has('tree') && (fam === 'Pandionidae' || (fam === 'Accipitridae' && b.mass >= 1400))) return { nest: 'platform', terr: null, req: wet || sea || fam === 'Pandionidae' ? 'nearWater2' : null, spacing: 4 };
  const groundBird = style === 'nightjar' || style === 'quail' || style === 'grouse' || style === 'lark' || style === 'pipit' || style === 'longspur' || style === 'crane' || SHOREBIRD.has(fam) || b.life === 1 && !has('tree') && !has('nontree');
  if (has('tree') && !(groundBird && has('ground'))) {
    // in trees: high where the bird is a forest one, or uses nothing but trees; low where it also uses shrubs and reeds
    if (has('nontree') && h !== HAB.FOREST) return { nest: 'shrub', terr: wet ? [T.SCRUB, T.MARSH] : [T.SCRUB, T.WOOD], req: wet ? 'nearWater2' : null, spacing: far };
    return { nest: 'canopy', terr: woods, req: wet ? 'nearWater2' : null, spacing: far };
  }
  if (has('nontree') && !(groundBird && has('ground'))) return { nest: 'shrub', terr: h === HAB.GRASS ? [T.SCRUB, T.MEADOW] : wet ? [T.SCRUB, T.MARSH] : [T.SCRUB, T.WOOD], req: wetReq ? 'nearWater2' : null };
  if (b.nest < 0 && !groundBird) return h === HAB.FOREST || h === HAB.WOODLAND ? { nest: 'canopy', terr: woods } : { nest: 'shrub', terr: wet ? [T.SCRUB, T.MARSH] : [T.SCRUB, T.WOOD], req: wet ? 'nearWater2' : null };
  // on the ground
  if (SHOREBIRD.has(fam)) {
    if (has('scrape') && (sea || h === HAB.RIVER)) return { nest: 'bare', terr: [T.BARE], req: 'nearWater2' };
    return { nest: 'ground', terr: [T.BARE, T.MEADOW, T.MARSH], req: openCountry ? null : 'nearWater2' };
  }
  if (has('scrape') && (sea || h === HAB.RIVER || h === HAB.ROCK || h === HAB.DESERT || style === 'nightjar')) return { nest: 'bare', terr: style === 'nightjar' ? [T.BARE, T.MEADOW] : [T.BARE], req: wetReq ? 'nearWater2' : null };
  const ground = h === HAB.FOREST ? [T.WOOD, T.OLD] : h === HAB.WOODLAND ? [T.WOOD, T.OLD, T.SCRUB] : h === HAB.SHRUB ? [T.SCRUB, T.MEADOW] : h === HAB.DESERT ? [T.SCRUB, T.BARE]
    : h === HAB.ROCK ? [T.BARE, T.MEADOW] : wet ? [T.MARSH, T.MEADOW] : sea ? [T.BARE, T.MEADOW, T.MARSH] : [T.MEADOW];
  return { nest: 'ground', terr: ground, req: wetReq ? 'nearWater2' : null, spacing: far };
}

const DIETS = [
  [{ [INSECT]: 1 }, { [INSECT]: 1, [SEED]: 0.5, [FRUIT]: 0.5 }],
  [{ [SEED]: 1, [INSECT]: 0.5 }, { [SEED]: 1 }],
  [{ [FRUIT]: 1, [INSECT]: 0.5 }, { [FRUIT]: 1, [SEED]: 0.4 }],
  [{ [NECTAR]: 1, [INSECT]: 0.4 }, { [NECTAR]: 1, [INSECT]: 0.6 }],
  [{ [PREY]: 1 }, null],
  [{ [FISH]: 1 }, null],
  [{ [SEED]: 0.7, [INSECT]: 0.8, [FRUIT]: 0.5 }, { [SEED]: 1, [FRUIT]: 0.6, [INSECT]: 0.4 }],
  [{ [SEED]: 1, [INSECT]: 0.3 }, { [SEED]: 1 }],
  [{ [SEED]: 0.8, [INSECT]: 0.8 }, { [SEED]: 1, [INSECT]: 0.4 }],
  [{ [PREY]: 1 }, null],
];
const REQ_WORD = { nearWater1: 'beside water', nearWater2: 'within two hexes of water', nearOpen: 'beside open ground', shore: 'on the shore of open water' };
const NEST_HOW = {
  excav: 'Digs its own hole in', bank: 'Burrows into a bank', cavS: 'Needs a small hole or a nest box', cavL: 'Needs a large hole or a big box', reed: 'Nests in', ground: 'Nests on the ground in',
  structure: 'Nests on a ledge or a building:', rookery: 'Nests in treetop colonies in', platform: 'Needs old trees or a platform', shrub: 'Nests low in', canopy: 'Nests up in', bare: 'Scrapes a nest in',
};
const list = (a) => (a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' or ' + a[a.length - 1]);
// The nest table's own words for where and what a species builds.
const SITE_WORD = [['ground', 'on the ground'], ['tree', 'in trees'], ['nontree', 'in shrubs, reeds or herbs'], ['cliff', 'on cliffs or banks'], ['under', 'underground'], ['water', 'on water']];
const STR_WORD = [['scrape', 'a scrape'], ['platform', 'a platform'], ['cup', 'a cup'], ['dome', 'a dome'], ['tunnel', 'a dome with a tunnel'], ['pcav', 'a hole it digs'], ['scav', 'a hole it finds']];
export function nestWords(bits) {
  if (bits == null || bits < 0) return null;
  if (bits & NB_.parasite) return 'None: an obligate brood parasite.';
  const w = (tbl) => tbl.filter(([k]) => bits & NB_[k]).map(([, t]) => t);
  const where = w(SITE_WORD), what = w(STR_WORD);
  if (!where.length && !what.length) return null;
  const s = `${what.length ? list(what) : 'A nest'}${where.length ? ', ' + list(where) : ''}.`;
  return s[0].toUpperCase() + s.slice(1);
}
export const COMMON_WORD = ['Scarce', 'Uncommon', 'Common', 'Among the commonest'];

// One playable species from one row of the table.
//   cls 0..3 is how common it is on this square's June list; stays says whether it is still on the list in January.
export function makeDef(row, i, cls, stays, B) {
  const [famName, order] = B.FAMILIES[row[C.fam]];
  const b = { family: famName, order, mass: row[C.mass] || 30, hab: row[C.hab], dens: row[C.dens], niche: row[C.niche], life: row[C.life], mig: row[C.mig], nest: row[C.nest] ?? -1 };
  const sci = row[C.sci], genus = sci.split(' ')[0], flags = row[C.flags] || '';
  const style = GENUS[genus] || FAMILY[famName] || 'plain', S = STYLE[style];
  const seed = hash32(sci);
  const size = b.mass < 15 ? 1 : b.mass < 48 ? 2 : b.mass < 160 ? 3 : b.mass < 650 ? 4 : 5;
  const site = siteOf(b, style, size);
  const nocturnal = NOCTURNAL.has(famName);
  const precocial = PRECOCIAL.has(famName);
  const resident = !!stays;
  let niche = b.niche;
  if (niche === NICHE.AQP && b.mass < 160 && famName !== 'Alcedinidae' && style !== 'tern') niche = -2; // small waders eat what the mud holds
  const [diet, winterDiet] = niche === -2 ? [{ [INSECT]: 1, [FISH]: 0.3 }, null] : DIETS[niche] || DIETS[0];
  const aerial = b.life === 2, raptor = S[0] === 'raptor' || S[0] === 'owl';
  const range = clamp((aerial ? 4 : [2, 2, 3, 3, 4][size - 1]) + (raptor ? 1 : 0) - (S[0] === 'quail' || S[0] === 'duck' ? 1 : 0), 2, 6);
  const clutch = clamp(Math.round(row[C.clutch] || (precocial ? 6 : 4)), 1, 12), broods = clamp(Math.round(row[C.broods] || 1), 1, 3);
  const songster = order === 'Passeriformes' && SINGERS.has(style);
  const big = site && (site.nest === 'cavL' || site.nest === 'platform' || site.nest === 'rookery');

  // the drawing: every length from the bird's own measurements, the body plan and colours from its family
  const opts = S.slice(9).find((x) => !Array.isArray(x)) || {};
  const dh = ((seed % 29) - 14) * (style === 'tropical' || style === 'parrot' || style === 'hummer' ? 4 : 1.1), dl = (((seed >> 6) % 13) - 6) * 0.008;
  const col = (c) => tint(c, dh, dl);
  let beak = BILL[genus] || S[1];
  if (beak === 'thin' && row[C.bdepth] && row[C.beak] && row[C.bdepth] / row[C.beak] > 0.55) beak = 'cone';
  const art = {
    L: clamp(0.35 * Math.pow(b.mass, 0.26), 0.5, 2.15), shape: S[0],
    mm: { mass: b.mass, beak: row[C.beak], bdepth: row[C.bdepth], tarsus: row[C.tarsus], wing: row[C.wing], tail: row[C.tail], hwi: row[C.hwi] },
    back: col(S[4]), belly: col(S[5]), head: col(S[6]), wing: col(S[7]), tail: col(S[8]),
    beak, beakC: opts.beakC || (beak === 'duck' ? '#c9a23a' : beak === 'toucan' ? '#e8b83a' : '#3c342c'),
    tailUp: style === 'wren' ? 0.9 : 0,
    marks: S.slice(9).filter(Array.isArray).map(([m, c]) => [m, c === K || c === WH ? c : col(c)]), perch: S[2],
  };
  for (const key of ['tilt', 'legC', 'eyeC', 'eyeRing', 'casqueC', 'crest', 'crestC', 'headR', 'streamers', 'tailFork', 'neckFromHead']) if (opts[key] != null) art[key] = opts[key];
  if (style === 'swallow' || style === 'tern') art.tailFork = art.tailFork || 1;
  if (FORK[sci] || FORK[genus]) art.tailFork = FORK[sci] || FORK[genus];
  if (style === 'cardinal' || style === 'waxwing' || style === 'jay' || genus === 'Baeolophus') { art.crest = 1; art.crestC = art.head; }

  // the voice: pitch from a measured song where there is one, otherwise from body mass; the pattern is the game's
  const measured = !!row[C.hz];
  const line = Math.pow(10, B.ALLOMETRY[0] + B.ALLOMETRY[1] * Math.log10(b.mass));
  const hz = clamp(measured ? row[C.hz] : line * (order === 'Passeriformes' ? 1 : PITCH[S[3]] ?? 1), 180, 8200);
  const voice = voiceOf(S[3], hz, row[C.dur], seed);

  let power = null, powerName = null, powerText = null;
  if (site && site.nest === 'excav') { power = size >= 3 ? 'excavL' : 'excavS'; powerName = 'Excavator'; powerText = size >= 3 ? 'Each year it nests it leaves a large hole behind, for owls, ducks and kestrels.' : 'Each year it nests it leaves a small hole behind for other birds.'; }
  else if (b.niche === NICHE.NECT) { power = 'pollinate'; powerName = 'Pollinator'; powerText = 'Where it feeds on nectar, that hex sets half again as much seed and fruit that year.'; }
  else if (b.niche === NICHE.FRUG) { power = 'spread'; powerName = 'Seed carrier'; powerText = 'Over winter, bare ground and meadow beside where it fed on fruit may come up as thicket.'; }
  else if (site && site.nest === 'rookery') { power = 'rookery'; powerName = 'Colony'; powerText = 'Up to four pairs share a hex, and young that return settle with them.'; }
  else if (nocturnal) { powerName = 'Night voice'; powerText = TWILIGHT.has(famName) ? 'Calls at dusk and in the dark before dawn, ahead of every songbird, and hunts moths by night.' : 'Sings at dusk, not at dawn, and hunts by night.'; }
  else if (precocial) { powerName = 'Early feet'; powerText = 'The young leave the nest on their first day and feed themselves, so a large brood costs the parents little.'; }

  const def = {
    id: 'g' + i, gen: true, row: i, name: row[C.name], sci, family: famName, order, style,
    home: !site ? 'edge' : site.nest === 'reed' || (site.terr && site.terr[0] === T.MARSH) ? 'marsh' : site.req === 'shore' || site.req === 'nearWater1' || site.req === 'nearWater2' ? 'water'
      : site.terr && (site.terr[0] === T.MEADOW || site.terr[0] === T.BARE) ? 'meadow' : site.terr && site.terr[0] === T.SCRUB ? 'scrub' : site.terr ? 'wood' : b.hab === HAB.GRASS || b.hab === HAB.SHRUB ? 'meadow' : 'wood',
    resident, nest: site ? site.nest : null, terr: site ? site.terr : null, req: site ? site.req || null : null,
    diet, winterDiet: resident ? winterDiet || undefined : undefined, range, clutch, broods,
    perChick: precocial ? 0.7 : [1.7, 2, 2.6, 3, 4.5][size - 1], size,
    song: clamp((songster ? 2 : 1) + (cls <= 1 ? 1 : 0), 1, 3), pts: [3, 2, 1, 1][cls] + (size >= 4 ? 1 : 0) + (size >= 5 ? 1 : 0),
    cost: Math.round(3 + size * 1.2 + [6, 4, 2, 0][cls] + (big ? 2 : 0)), rarity: [0.4, 0.65, 0.95, 1.25][cls],
    winterSong: resident ? 0.5 : undefined, power, powerName, powerText,
    c1: art.back, c2: art.belly === art.back ? art.wing : art.belly, c3: art.head, art, voice,
    cls,
    fact: `From the tables: about ${b.mass >= 100 ? Math.round(b.mass) : b.mass} g, a bird of ${HAB_WORD[b.hab] || 'many kinds of country'}, living mostly on ${NICHE_WORD[b.niche] || 'a mixed diet'}.`,
    data: { mass: b.mass, hab: b.hab, niche: b.niche, nest: b.nest, clutch: row[C.clutch], broods: row[C.broods], inferred: flags.replace(/[^cb]/g, ''), introduced: flags.includes('I'), hz: Math.round(hz), measured },
  };
  if (site && site.colonial) def.colonial = site.colonial;
  if (site && site.spacing) def.spacing = site.spacing;
  if (site && site.crevice) def.nestWord = 'a crevice or a hole it finds';
  if (precocial) def.precocial = true;
  if (nocturnal) def.nocturnal = true;
  if (TWILIGHT.has(famName)) def.twilight = true;
  withLife(def, (B.LIFE || {})[sci]);
  withAvi(def, (B.AVI || {})[sci], b.mass);
  if (famName === 'Corvidae') def.raider = true;
  if (site && SHOREBIRD.has(famName) === false && (site.nest === 'shrub' || site.nest === 'canopy' || site.nest === 'ground' || site.nest === 'reed') && size <= 2 && order === 'Passeriformes') def.host = true;
  if (!site) def.parasite = true;
  // written when read, so the ground is named as the land in play names it
  Object.defineProperty(def, 'needs', { enumerable: true, get() {
    if (!site) return 'Lays its eggs in other birds\u2019 nests and builds none of its own.';
    if (site.crevice) return `Nests in a crevice among rocks or in a bank, in ${list(site.terr.filter((t) => TERRAIN[t].name).map((t) => TERRAIN[t].name.toLowerCase()))}.`;
    const where = site.terr && site.nest !== 'bank' ? ' ' + list(site.terr.filter((t) => TERRAIN[t].name).map((t) => TERRAIN[t].name.toLowerCase())) : '';
    return `${NEST_HOW[site.nest]}${where}${site.req ? ', ' + REQ_WORD[site.req] : ''}.`;
  } });
  return def;
}

// ---------------------------------------------------------------- everything for one place
// Where a bird that does not nest here spends its time on the land, from its habitat and way of life.
const HAUNT = { water: [T.WATER], marsh: [T.MARSH, T.WATER], open: [T.MEADOW, T.BARE, T.LAWN], scrub: [T.SCRUB, T.MEADOW], wood: [T.WOOD, T.OLD, T.SCRUB] };
const SWIMS = new Set(['Anatidae', 'Gaviidae', 'Podicipedidae', 'Phalacrocoracidae', 'Anhingidae', 'Pelecanidae', 'Alcidae', 'Laridae', 'Stercorariidae', 'Sulidae', 'Fregatidae',
  'Procellariidae', 'Hydrobatidae', 'Oceanitidae', 'Diomedeidae', 'Phaethontidae', 'Heliornithidae']);
function hauntOf(def, row) {
  if (!row) return { marsh: 'marsh', water: 'water', meadow: 'open', scrub: 'scrub', wood: 'wood' }[def.home] || 'scrub';
  const hab = row[C.hab], life = row[C.life];
  if (SWIMS.has(def.family) || life === 3 || hab === HAB.MARINE) return 'water';
  if (hab === HAB.WETLAND || hab === HAB.RIVER || hab === HAB.COAST) return 'marsh';
  if (hab === HAB.FOREST || hab === HAB.WOODLAND) return 'wood';
  if (hab === HAB.SHRUB) return 'scrub';
  return 'open';
}
// Returns { eco, coast, cell, species: [defs that can nest], parasites, winter: [guests], passing: [guests], invaders }
// or null when the point is off the map.
export const PART = ['nests', 'winters', 'visits'];
export async function rosterFor(lat, lon) {
  const eco = ecoAt(lat, lon);
  if (!eco) return null;
  const cell = await cellFor(lat, lon);
  const empty = { eco, coast: coastOf(lat, lon), cell: null, species: [], parasites: [], winter: [], passing: [], invaders: [] };
  if (!cell) return empty;
  const B = await birds();
  const bySci = new Map(CLASSIC.map((d) => [d.sci, d])), byName = new Map(CLASSIC.map((d) => [d.name, d]));
  // the square's own entries stand; nesting birds come from the square it borrows from as well,
  // and so do winter guests or visitors where it has none of its own
  const own = unpack(cell.list), lent = cell.src ? unpack(cell.src.list) : [];
  const has = (k) => own.some((e) => e[3] === k);
  const part = new Map();
  for (const e of lent) if (e[3] === 0 || !has(e[3])) part.set(e[0], e);
  // a bird the square only has as a visitor or a winter bird, but which nests on the borrowed list, nests here too:
  // the square is borrowing because its own June records are too few to say
  for (const e of own) if (e[3] === 0 || !(part.has(e[0]) && part.get(e[0])[3] === 0)) part.set(e[0], e);
  cell.lentWinter = !!cell.src && !has(1); cell.lentPassing = !!cell.src && !has(2);
  const species = [], parasites = [], winter = [], passing = [], invaders = [];
  for (const [i, cls, stays, kind] of [...part.values()].sort((a, b) => a[0] - b[0])) {
    const row = B.BIRDS[i];
    if (!row) continue;
    const flags = row[C.flags] || '';
    const hand = bySci.get(row[C.sci]) || byName.get(row[C.name]); // the checklist renames birds; the painted ones answer to either name
    const guest = kind === 1 ? 'winter' : kind === 2 || flags.includes('N') ? 'passing' : null;
    if (hand && hand.invader && !guest) { invaders.push(hand); continue; }
    if (hand && !guest) { species.push({ ...hand, group: groupFrom((B.GROUPS || [])[i]) || hand.group, resident: !!stays, rarity: +(hand.rarity * [0.5, 0.75, 1, 1.15][cls]).toFixed(2), cls, painted: true }); continue; }
    const def = hand ? { ...hand, cls, painted: true } : makeDef(row, i, cls, stays, B);
    if (row[C.also]) def.also = row[C.also]; // species whose records GBIF files with this one's
    def.group = groupFrom((B.GROUPS || [])[i]) || def.group || null; // how many are seen together, by season (eBird counts)
    if (flags.includes('K')) def.kin = (B.KIN || {})[row[C.sci]] || null; // measured from a living relative
    if (guest) {
      def.guest = guest; def.haunt = hauntOf(def, hand ? null : row); def.haunts = HAUNT[def.haunt];
      if (hand) def.id = 'v' + i;
      def.stray = flags.includes('A');
      def.beyond = flags.includes('X');                  // not a bird of the AOS checklist: a stray from far off, a bird at its range's edge, or an escape
      if (flags.includes('O')) def.old = true;           // known here only from before 2005, or from skins
      if (flags.includes('R')) def.scarce = true;        // on no list; found only by looking at every kind of record
      if (flags.includes('P')) def.placed = (B.PLACED || {})[row[C.sci]] || null; // no record in the data: here on the record the checklist gives
      const lw = (B.LISTED || {})[row[C.sci]];      // on this square only because its country's bird list names it
      if (lw) def.listed = lw[`${cell.lat},${cell.lon}`] || (cell.src && lw[`${cell.src.lat},${cell.src.lon}`]) || null;
      // its chance is spread over every square of the country: on any one, the rarest class's chance over their number
      if (def.listed) { def.listedSquares = Object.values(lw).filter((c) => c === def.listed).length; def.listedShare = 1 / def.listedSquares; }
      (guest === 'winter' ? winter : passing).push(def);
    } else if (def.parasite) parasites.push(def);
    else species.push(def);
  }
  const byCommon = (a, b) => b.cls - a.cls || (a.name < b.name ? -1 : 1);
  winter.sort(byCommon); passing.sort(byCommon);
  return { eco, coast: coastOf(lat, lon), cell, species, parasites, winter, passing, invaders };
}

// A place ready to play: its region, its land recipe and its birds. Null when the point is off the map.
export const MIN_BIRDS = 10;
const MIN_ISLAND = 4;          // a lone island is not lent a list, and may be played with the few birds it has
export async function placeAt(lat, lon, label) {
  const r = await rosterFor(lat, lon);
  if (!r) return null;
  r.land = landFor(r.eco, r.coast);
  r.label = label || `${lat.toFixed(2)}, ${lon.toFixed(2)}`;
  r.lat = lat; r.lon = lon;
  r.playable = r.species.length >= MIN_BIRDS || (!r.cell.from && r.species.length >= MIN_ISLAND);
  return r;
}
// where the classic land lies, for the animals that live around it: "near 40 degrees north" on the eastern seaboard (biomes.js)
const CLASSIC_AT = [40, -75];
// Make a place the one in play (null for the classic land). Returns what createSim needs.
export function enter(place) {
  if (!place) { setGroundNames(null); setRoster(CLASSIC); return { land: CLASSIC_LAND, cowbirds: true, guests: null, at: CLASSIC_AT }; }
  setGroundNames(place.land.names, place.land.lawn);
  setRoster([...place.species, ...place.invaders]);
  return { land: place.land, cowbirds: place.parasites.length > 0, guests: { winter: place.winter, passing: place.passing }, at: [place.lat, place.lon] };
}
