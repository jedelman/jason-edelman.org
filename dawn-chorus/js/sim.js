// Dawn Chorus: the simulation. No DOM, no clock of its own, one seeded random stream.
// The front end calls step(dt) and drains sim.events; the headless bots do the same.

import { W, H, N, NB, RING, within, dist, col, row, cx, cy, at, rng, WORLD_W } from './hex.js';
import {
  T, TERRAIN, isSprawl, isWood, isWet, SEED, INSECT, FISH, FRUIT, PREY, NECTAR, NF, BIRD, FOODS,
  PROD, SEASON_MULT, PERSIST, CAP_DAYS, SEASONS, DAY, DAYS_PER_SEASON, DAYS_PER_YEAR, YEARS,
  SUCCESSION, NEXT_STAGE, EAT, LOAD, SPECIES, SP, NATIVES, TOOL, RANKS, incDays, nestDays,
} from './data.js';
import { CLASSIC_LAND } from './biomes.js';
import { arriving, party, groupOf } from './groups.js';
import { dawnLead } from './dawnlight.js';
import { pack, unpack } from './state.js';
import { nestRobbers, BIRD_ROBBERS, COWBIRD, GUILD, robberName, robberShort } from './nestpred.js';

const STEP = 0.1;
const SWEEP = 0.2; // fraction of the day the dawn line takes to cross
const DUSK = 0.72, NIGHT = 0.8;
// e to the x by exact arithmetic alone, so every browser draws the same land (Math.exp may differ in its last bit
// between engines, and a replayed land must come out the same everywhere): halve x ten times, a short series, square back
function expd(x) {
  const y = x / 1024;
  let e = 1 + y * (1 + y / 2 * (1 + y / 3 * (1 + y / 4 * (1 + y / 5 * (1 + y / 6)))));
  for (let i = 0; i < 10; i++) e *= e;
  return e;
}
const T_BUILD = 0.3, T_INCUBATE = 0.7, T_NESTLING = 1.1; // days, for a bird with no figures of its own (incDays, nestDays)
const HOSTS = new Set(['noca', 'woth', 'eame', 'bobo', 'rwbl', 'nomo']);
const LOW_NESTS = new Set(['ground', 'bare', 'shrub', 'reed']);
// Chance a nest is raided at each quarter-day check. Open nests on or near the ground are lost
// most, holes least. Over the 1.8 days from first egg to fledging these come to about: ground 35%,
// shrub and reed 30%, canopy 22%, nook 18%, hole 8%. Wild nests fail more often than this; see SOURCES.md.
const RISK = { ground: 0.048, bare: 0.048, shrub: 0.048, reed: 0.048, canopy: 0.048, nook: 0.027, structure: 0.014, bank: 0.009, rookery: 0.009, platform: 0.006 };
const RISK_HOLE = 0.0115;
const SONG_SEASON = [1, 0.75, 0.35, 0.2];
const STAKES_PER_SEASON = [3, 5, 7, 8];
const RICH = 0.45;
const CHICK = 1.3; // food a chick needs, as a multiple of the species figure // how generous the land is, one dial for the whole food economy
const JUV_RESIDENT = 0.07, JUV_MIGRANT = 0.06, MAX_RECRUITS = 4; // new pairs per fledgling

const GOAL_POOL = [
  { id: 'voices', text: (n) => `Hear ${n} species in one dawn`, need: [7, 12, 16, 20] },
  { id: 'fledge', text: (n) => `Fledge ${n} young this year`, need: [35, 120, 240, 360] },
  { id: 'hold', text: (n) => `Hold ${n} staked ${n === 1 ? 'hex' : 'hexes'} this year`, need: [2, 4, 6, 8] },
  { id: 'wet', text: (n) => `${n} pairs nesting in or beside water and marsh`, need: [4, 9, 14, 20] },
  { id: 'cavity', text: (n) => `${n} native pairs in cavities and boxes`, need: [3, 8, 14, 22] },
  { id: 'chorus', text: (n) => `One dawn worth ${n} Song`, need: [14, 40, 70, 100] },
  { id: 'rewild', text: (n) => `Take up ${n} hexes of lawn or built ground, all told`, need: [3, 7, 12, 18] },
  { id: 'winter', text: (n) => `Bring ${n} resident pairs through the winter`, need: [6, 20, 40, 60] },
];

export function createSim(opts = {}) {
  const seed = (opts.seed ?? 1) >>> 0;
  // The land's recipe: the classic eastern land, or a biome's (js/biomes.js). The birds are whatever data.js holds now.
  const land = opts.land || CLASSIC_LAND;
  // the animals that rob nests where the land lies (js/nestpred.js); the classic land lies near 40 N, 75 W
  const [AT_LAT, AT_LON] = opts.at || [40, -75];
  const ROBBERS = nestRobbers(AT_LAT, AT_LON);
  const mild = land.mild || 0;
  const CHORUS = land.chorus || 1; // a tuning for the far north, where few of the birds are songbirds
  // a mild winter keeps some of autumn's food on the table
  const SM = (f, se) => (se === 3 && mild ? SEASON_MULT[f][3] + (0.8 - SEASON_MULT[f][3]) * mild : SEASON_MULT[f][se]);
  const R = rng(seed * 2654435761 + 97);
  const ri = (n) => (R() * n) | 0;
  // a shuffle every browser does the same way (a random comparator passed to sort is not)
  const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = ri(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const pickOne = (a) => a[ri(a.length)];

  const sim = {
    seed, land, cowbirds: opts.cowbirds ?? true, t: 0, acc: 0, over: false, final: null,
    terr: new Uint8Array(N), age: new Float32Array(N), food: new Float32Array(N * NF),
    cavS: new Uint8Array(N), cavL: new Uint8Array(N), boxS: new Uint8Array(N), boxL: new Uint8Array(N),
    plat: new Uint8Array(N), ease: new Uint8Array(N), burnT: new Float32Array(N).fill(-1e9),
    pollY: new Int16Array(N).fill(-1), work: new Array(N).fill(null), fire: new Float32Array(N),
    stake: new Float32Array(N), stake0: new Float32Array(N), cool: new Float32Array(N),
    lawnAge: new Float32Array(N), sanct: new Uint8Array(N), wetAdj: new Uint8Array(N),
    pairsAt: Array.from({ length: N }, () => []),
    pairs: [], offers: [], cats: [], arrivals: [], returning: [], alarms: [],
    floaters: {}, events: [], notes: [],
    song: 12, score: 0, easements: 0, history: [],
    stats: { fledged: 0, held: 0, lost: 0, rewilded: 0, called: 0, eggs: 0, starved: 0, raids: 0, nests: 0, laid: { open: 0, hole: 0 }, raided: { open: 0, hole: 0 }, robbers: {}, bySp: {}, heard: {}, maxChorus: 0, maxVoices: 0 },
    yearStats: null, goals: [], goalPts: 0, fledgePts: 0,
    landVersion: 1, siteVersion: 1, wx: null, wxNext: null, chorus: null, lastChorus: null,
    nextId: 1, nextOffer: 4, tutorialOffers: ['rwbl', 'kill', 'cach'],
  };
  const { terr, age, food, cavS, cavL, boxS, boxL, plat, ease, burnT, pollY, work, fire, stake, stake0, cool, lawnAge, sanct, wetAdj, pairsAt } = sim;
  for (const s of SPECIES) sim.stats.bySp[s.id] = { seen: 0, pairs: 0, fledged: 0, ever: 0 };
  // A real place brings the birds that do not nest there: winter guests and birds of passage (js/atlas.js).
  // They come to ground that suits them, earn no Song of their own and take no food. Which ones turn up is drawn
  // from its own stream of numbers, so the land plays the same with or without them.
  sim.guests = opts.guests || null; sim.wintering = []; sim.guestSeen = new Map();
  const GR = rng(seed * 40503 + 7);
  // How much likelier the commoner bird is to be the one that comes. The lowest class holds the strays, and at a place
  // with a long list there are more of them than of everything else together, so each one counts for very little.
  const GW = [0.2, 4, 12, 30];
  // A bird on a square only on its country's list's word is spread over every square of that country: its weight here is
  // its share of them (Jason, 12-20: "rarities can have a broad area of appearance but a low chance to appear").
  const gw = (d) => GW[d.cls] * (d.listedShare || 1);
  function drawGuestsFrom(list, n, fits) {
    const pool = list.filter(fits), out = [];
    let tot = 0; for (const d of pool) tot += gw(d);
    while (out.length < n && pool.length) {
      let r = GR() * tot, k = 0;
      for (; k < pool.length - 1; k++) { r -= gw(pool[k]); if (r <= 0) break; }
      tot -= gw(pool[k]); out.push(pool.splice(k, 1)[0]);
    }
    return out;
  }
  const sawGuest = (d) => { if (!sim.guestSeen.has(d.id)) sim.guestSeen.set(d.id, year()); };
  // On the real calendar a winter is ninety days, so guests come and go (the game's own numbers, in days: a stray looks
  // in, a common bird stays for months). In a classic game's three-day winter, whoever comes stays.
  const STAY = [2, 6, 18, 45];
  const leaves = (def, d) => d + Math.max(1, Math.round(STAY[def.cls] * (0.5 + GR())));
  function winterGuests(d, all = true) {
    if (all) sim.wintering = [];
    const g = sim.guests;
    if (!g || !g.winter.length || sim.finalPhase) return;
    // a land taken up from an earlier version of the game has guests with no day to leave on: they get one now
    for (const w of sim.wintering) if (w.until == null) w.until = leaves(w.def, d);
    sim.wintering = sim.wintering.filter((w) => w.until > d);
    const here = new Set(sim.wintering.map((w) => w.def)), most = Math.min(14, 4 + Math.ceil(g.winter.length / 4));
    const room = (CAL ? Math.min(most, Math.ceil(g.winter.length * 0.75)) : most) - here.size; // where few winter, not all at once
    if (room <= 0) return;
    const ground = new Map(); // kind of ground -> hexes of it
    for (let i = 0; i < N; i++) { const t = terr[i]; if (t === T.PAVE) continue; if (!ground.has(t)) ground.set(t, []); ground.get(t).push(i); }
    const fits = (b) => !here.has(b) && b.haunts.some((t) => ground.has(t));
    const who = drawGuestsFrom(g.winter, room, fits);
    for (const def of who) {
      const tiles = [];
      const where = ground.get(def.haunts.find((t) => ground.has(t)));
      const alone = groupOf(def).winter <= 1.5; // a bird that winters alone is scattered, one to a place, over more ground
      const flocks = (alone ? 2 : 1) + (def.cls >= 2 ? 1 : 0) + (def.cls >= 3 ? 1 : 0);
      const ns = [];
      for (let k = 0; k < flocks; k++) { tiles.push(where[(GR() * where.length) | 0]); ns.push(party(def, GR())); }
      sim.wintering.push({ def, tiles, ns, n: Math.max(...ns), ...(CAL ? { until: leaves(def, d) } : {}) });
      sawGuest(def);
    }
    if (who.length) ev('guests', { defs: who, of: g.winter.length });
  }

  const ev = (type, o) => { sim.events.push(Object.assign({ type, t: sim.t }, o)); };
  const note = (text, kind = 'info', tile = -1) => {
    const n = { text, kind, tile, t: sim.t, day: dayIdx() };
    sim.notes.push(n);
    if (sim.notes.length > 200) sim.notes.shift();
    ev('note', n);
  };

  const told = new Map();
  const quiet = (key) => { const k = CAL ? year() * 4 + season() : Math.floor(dayIdx() / DAYS_PER_SEASON); if (told.get(key) === k) return false; told.set(key, k); return true; };

  // ---------- time ----------
  // One clock for all of these. The small nudge keeps a day boundary reached by adding up
  // tenths of a second on the same side for the day number and the time of day.
  const dayT = () => (sim.t + 1e-6) / DAY;
  const dayIdx = () => Math.floor(dayT());
  const tod = () => dayT() % 1;
  // On the real calendar (opts.calendar: { first, lat, lon }; ATPROTO.md) sim day k is the real day first + k at the
  // land's place, the seasons are the calendar's (spring March to May, summer June to August, autumn September to
  // November, winter December to February) and a year turns on the first of March. yearDay() stays in the classic
  // units, three to a season, so every rule written against it (when birds breed, when flocks pass) still reads right.
  const CAL = opts.calendar || null;
  const calCache = new Map();
  function calOf(k) {
    let c = calCache.get(k);
    if (c) return c;
    const t = (CAL.first + k) * 86400000, dt = new Date(t), m = dt.getUTCMonth(), y0 = dt.getUTCFullYear();
    const se = m >= 2 && m <= 4 ? 0 : m >= 5 && m <= 7 ? 1 : m >= 8 && m <= 10 ? 2 : 3;
    // the season's first day and length in days
    const startY = se === 3 && m < 2 ? y0 - 1 : y0, startM = [2, 5, 8, 11][se];
    const a = Date.UTC(startY, startM, 1) / 86400000, b = Date.UTC(startY + (se === 3 ? 1 : 0), (startM + 3) % 12, 1) / 86400000;
    const springY = m >= 2 ? y0 : y0 - 1; // the year that began on the last first of March
    const f0 = new Date(CAL.first * 86400000), firstSpringY = f0.getUTCMonth() >= 2 ? f0.getUTCFullYear() : f0.getUTCFullYear() - 1;
    c = { se, day0: a - CAL.first, len: b - a, year: springY - firstSpringY };
    if (calCache.size > 800) calCache.clear();
    calCache.set(k, c);
    return c;
  }
  const season = () => (CAL ? calOf(dayIdx()).se : Math.floor(dayIdx() / DAYS_PER_SEASON) % 4);
  const year = () => (CAL ? calOf(dayIdx()).year : Math.floor(dayIdx() / DAYS_PER_YEAR));
  const yearDay = () => { if (!CAL) return dayT() % DAYS_PER_YEAR; const c = calOf(dayIdx()); return (c.se + Math.min(0.9999, (dayT() - c.day0) / c.len)) * DAYS_PER_SEASON; };
  sim.calendar = CAL;
  const isNight = () => { const d = tod(); return d >= NIGHT; };
  Object.assign(sim, { dayIdx, tod, season, year, yearDay, isNight });

  // ---------- land ----------
  function genLand() {
    const g = rng(seed * 7919 + 13);
    const lattice = (n) => { const a = new Float32Array(n * n); for (let i = 0; i < n * n; i++) a[i] = g(); return a; };
    const noise = (lat, n, x, y) => {
      const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
      const s = (t) => t * t * (3 - 2 * t);
      const v = (a, b) => lat[((b % n + n) % n) * n + ((a % n + n) % n)];
      const top = v(xi, yi) + (v(xi + 1, yi) - v(xi, yi)) * s(fx);
      const bot = v(xi, yi + 1) + (v(xi + 1, yi + 1) - v(xi, yi + 1)) * s(fx);
      return top + (bot - top) * s(fy);
    };
    const L1 = lattice(16), L2 = lattice(16), L3 = lattice(16);
    const e = new Float32Array(N), m = new Float32Array(N);
    const mix = land.mix, sea = land.classic ? 'S' : land.coast;
    let hillX = 0.3 + g() * 0.45, hillY = 0.08 + g() * 0.16;
    let bayX = 0.42 + g() * 0.36, bayY = 0.9 + g() * 0.08;
    const lakeX = 0.55 + g() * 0.35, lakeY = 0.3 + g() * 0.25;
    // the big water lies on whichever side it does at this place; the high ground is opposite
    if (sea === 'N') { bayY = 1 - bayY; hillY = 1 - hillY; }
    if (sea === 'E') { [bayX, bayY] = [0.94, 0.3 + bayX * 0.5]; [hillX, hillY] = [0.3, hillX]; }
    if (sea === 'W') { [bayX, bayY] = [0.1, 0.3 + bayX * 0.5]; [hillX, hillY] = [0.75, hillX]; }
    const tilt = (x, y) => (sea === 'S' ? 0.5 - y : sea === 'N' ? y - 0.5 : sea === 'E' ? 0.5 - x : sea === 'W' ? x - 0.5 : (0.5 - y) * 0.5) * (sea && sea !== 'S' ? 0.3 : 0.22);
    const lakeK = land.classic || mix[0] >= 0.05 ? 0.6 : 0.25, bayK = sea ? 0.85 : 0;
    for (let i = 0; i < N; i++) {
      const x = cx(i) / WORLD_W, y = row(i) / (H - 1);
      const n1 = noise(L1, 16, x * 6.4, y * 4.6), n2 = noise(L2, 16, x * 13.5 + 3, y * 10.5 + 5);
      const hill = expd(-(((x - hillX) ** 2) / 0.09 + ((y - hillY) ** 2) / 0.05));
      const bay = expd(-(((x - bayX) ** 2) / 0.05 + ((y - bayY) ** 2) / 0.03));
      const lake = expd(-(((x - lakeX) ** 2) / 0.006 + ((y - lakeY) ** 2) / 0.012));
      e[i] = n1 * 0.55 + n2 * 0.25 + hill * 0.5 + tilt(x, y) - bay * bayK - lake * lakeK;
      m[i] = noise(L3, 16, x * 10 + 9, y * 8 + 2) * 0.7 + n2 * 0.3;
    }
    // the town along the west edge
    const townR = 0.5 + g() * 0.3;
    const town = at(3, Math.round((H - 1) * townR));
    const town2 = at(3, Math.round((H - 1) * (townR - 0.36 - g() * 0.08)));
    const cross = at(Math.round(W * (0.4 + g() * 0.22)), Math.round(H * (0.38 + g() * 0.3)));
    sim.towns = [town, town2, cross];
    const sprawl = new Uint8Array(N);
    const ts = land.town ?? 1, r1 = ts >= 0.75 ? 2 : 1, r2 = ts >= 0.55 ? 1 : 0, r3 = ts >= 0.75 ? 1 : 0;
    for (let i = 0; i < N; i++) {
      const c = col(i);
      if (c <= 1) sprawl[i] = 2;
      else if (dist(i, town) <= r1 || dist(i, town2) <= r2 || dist(i, cross) <= r3) sprawl[i] = 2;
    }
    for (let i = 0; i < N; i++) {
      if (sprawl[i]) continue;
      const c = col(i);
      let nearPave = 9;
      within(i, 3, (j, d) => { if (sprawl[j] === 2 && d < nearPave) nearPave = d; });
      if (nearPave <= 1 && g() < 0.95 * Math.min(1, ts + 0.2)) sprawl[i] = 1;
      else if (nearPave === 2 && g() < 0.7 * ts) sprawl[i] = 1;
      else if (c <= 5 && g() < 0.35 * ts) sprawl[i] = 1;
    }
    const wild = [];
    for (let i = 0; i < N; i++) if (!sprawl[i]) wild.push(i);
    const sorted = wild.slice().sort((a, b) => e[a] - e[b]);
    const q = (f) => e[sorted[Math.min(sorted.length - 1, Math.floor(f * sorted.length))]];
    // low ground is wet, high ground is wooded, and the middle is open: how much of each is the biome's mix
    const qWater = q(mix ? mix[0] : 0.13), qMarsh = q(mix ? mix[0] + mix[1] : 0.2);
    const qWood = mix ? (mix[5] + mix[6] > 0 ? q(1 - mix[5] - mix[6]) : Infinity) : q(0.79), qOld = mix ? (mix[6] > 0 ? q(1 - mix[6]) : Infinity) : q(0.955);
    let mBare = 0.36, mMeadow = 0.62;
    if (mix) {
      const mid = wild.filter((i) => e[i] >= qMarsh && e[i] < qWood).map((i) => m[i]).sort((a, b) => a - b), open = mix[2] + mix[3] + mix[4] || 1;
      const mq = (f) => (mid.length ? mid[Math.min(mid.length - 1, Math.floor(f * mid.length))] : 0);
      mBare = mq(mix[2] / open); mMeadow = mq((mix[2] + mix[3]) / open);
    }
    for (let i = 0; i < N; i++) {
      if (sprawl[i] === 2) terr[i] = T.PAVE;
      else if (sprawl[i] === 1) terr[i] = T.LAWN;
      else if (e[i] < qWater) terr[i] = T.WATER;
      else if (e[i] < qMarsh) terr[i] = T.MARSH;
      else if (e[i] >= qOld) terr[i] = T.OLD;
      else if (e[i] >= qWood) terr[i] = T.WOOD;
      else terr[i] = m[i] < mBare ? T.BARE : m[i] < mMeadow ? T.MEADOW : T.SCRUB;
    }
    // a creek from the north edge down to the water
    let cur = at(Math.round(W * (0.45 + g() * 0.25)), 0);
    const creek = !mix || mix[0] >= 0.05 ? 90 : 30, fringe = !mix ? 0.22 : mix[1] >= 0.05 ? 0.22 : 0.1;
    for (let k = 0; k < creek && cur >= 0; k++) {
      if (terr[cur] === T.WATER && k > 2) break;
      if (!isSprawl(terr[cur]) && terr[cur] !== T.OLD) terr[cur] = T.WATER;
      let best = -1, bv = 1e9;
      for (const j of NB[cur]) {
        if (row(j) < row(cur) || isSprawl(terr[j])) continue;
        const v = e[j] + g() * 0.12 - (row(j) > row(cur) ? 0.08 : 0);
        if (v < bv) { bv = v; best = j; }
      }
      if (best < 0) break;
      for (const j of NB[cur]) if (!isSprawl(terr[j]) && terr[j] !== T.WATER && !isWood(terr[j]) && g() < fringe) terr[j] = T.MARSH;
      cur = best;
    }
    for (let i = 0; i < N; i++) {
      const t = terr[i];
      age[i] = SUCCESSION[t] ? g() * SUCCESSION[t] * 0.45 : 0;
      lawnAge[i] = t === T.LAWN ? 6 + g() * 20 : 0;
      if (t === T.OLD && g() < 0.4) cavS[i] = 1;
    }
    const olds = []; for (let i = 0; i < N; i++) if (terr[i] === T.OLD) olds.push(i);
    if (olds.length) { cavL[olds[Math.floor(g() * olds.length)]] = 1; cavS[olds[0]] = Math.max(1, cavS[olds[0]]); }
    // one weathered box someone left by the meadow
    const meadows = []; for (let i = 0; i < N; i++) if (terr[i] === T.MEADOW && NB[i].some((j) => terr[j] === T.SCRUB || isWood(terr[j]))) meadows.push(i);
    if (meadows.length) boxS[meadows[Math.floor(g() * meadows.length)]] = 1;
    refreshLand();
    const se = 0;
    for (let i = 0; i < N; i++) for (let f = 0; f < NF; f++) food[i * NF + f] = capOf(i, f, se) * 0.6;
  }

  function refreshLand() {
    for (let i = 0; i < N; i++) wetAdj[i] = NB[i].some((j) => terr[j] === T.WATER) ? 1 : 0;
    sim.landVersion++; sim.siteVersion++;
  }
  function touch() { sim.landVersion++; sim.siteVersion++; siteCache.clear(); sanctDirty = true; }

  const prodMult = (i, f, se) => {
    const t = terr[i];
    let m = SM(f, se);
    if (f === INSECT && se === 3 && isWood(t)) m = Math.max(m, 0.2);
    if (work[i]) m *= 0.4;
    if (t === T.MEADOW && (f === SEED || f === INSECT) && sim.t - burnT[i] < 24 * DAY) m *= 1.5;
    if ((f === SEED || f === FRUIT) && pollY[i] === year()) m *= 1.5;
    if (f === FISH && t === T.MARSH && wetAdj[i]) m *= 1.5;
    if (sim.wx) {
      if (sim.wx.kind === 'drought' && isWet(t)) m *= 0.45;
      if (sim.wx.kind === 'mast' && f === SEED && isWood(t)) m *= 2.2;
    }
    return m;
  };
  const capOf = (i, f, se) => PROD[terr[i]][f] * RICH * CAP_DAYS * Math.max(SM(f, se), PERSIST[f]);

  function produce(dt) {
    const se = season(), k = dt / DAY;
    for (let i = 0; i < N; i++) {
      const base = PROD[terr[i]], o = i * NF;
      for (let f = 0; f < NF; f++) {
        const b = base[f] * RICH;
        const v = food[o + f];
        if (b === 0) { if (v > 0) food[o + f] = Math.max(0, v - v * 0.5 * k); continue; }
        const cap = b * CAP_DAYS * Math.max(SM(f, se), PERSIST[f]);
        if (v < cap) food[o + f] = Math.min(cap, v + b * prodMult(i, f, se) * k);
        else food[o + f] = v - (v - cap) * 0.4 * k;
      }
      // succession
      const t = terr[i], span = grows(i) >= 0 ? SUCCESSION[t] : 0;
      if (span && !work[i]) {
        age[i] += k;
        if (age[i] >= span) { setTerr(i, NEXT_STAGE[t]); ev('succeed', { tile: i, to: terr[i] }); }
      }
      if (t === T.LAWN) lawnAge[i] += k;
    }
  }

  // What a hex grows into if left alone, or -1. Above the trees and in the desert, thicket is where it stops.
  function grows(i) {
    const t = terr[i], next = NEXT_STAGE[t];
    if (next == null) return -1;
    if (next <= land.climax) return next;
    return land.trees === 'wet' && t === T.SCRUB && (wetAdj[i] || NB[i].some((j) => terr[j] === T.MARSH)) ? next : -1;
  }
  sim.grows = grows;

  function setTerr(i, t) {
    terr[i] = t; age[i] = 0;
    if (isSprawl(t)) { cavS[i] = 0; cavL[i] = 0; boxS[i] = 0; boxL[i] = 0; plat[i] = 0; lawnAge[i] = 0; }
    if (!isWood(t) && t !== T.SCRUB) { cavS[i] = 0; cavL[i] = 0; }
    for (const j of NB[i]) wetAdj[j] = NB[j].some((k) => terr[k] === T.WATER) ? 1 : 0;
    wetAdj[i] = NB[i].some((k) => terr[k] === T.WATER) ? 1 : 0;
    touch();
  }

  // ---------- nest sites ----------
  const countAt = (i, fn) => { let n = 0; for (const p of pairsAt[i]) if (fn(p)) n++; return n; };
  const freeCavS = (i) => cavS[i] + boxS[i] - countAt(i, (p) => p.slot === 'cavS');
  const freeBoxS = (i) => boxS[i] - countAt(i, (p) => p.slot === 'cavS' && p.hole === 'box');
  const freeNatS = (i) => cavS[i] - countAt(i, (p) => p.slot === 'cavS' && p.hole === 'nat');
  const freeCavL = (i) => cavL[i] + boxL[i] - countAt(i, (p) => p.slot === 'cavL');
  const freeNatL = (i) => cavL[i] - countAt(i, (p) => p.slot === 'cavL' && p.hole === 'nat');

  function reqOK(req, i) {
    if (!req) return true;
    const t = terr[i];
    switch (req) {
      case 'open4': { let n = t === T.MEADOW ? 1 : 0; for (const j of NB[i]) if (terr[j] === T.MEADOW) n++; return n >= 4; }
      case 'interior': { let n = 0; for (const j of NB[i]) if (isWood(terr[j])) n++; return isWood(t) && n >= 4; }
      case 'nearWater1': return NB[i].some((j) => isWet(terr[j]));
      case 'nearWater2': { if (isWet(t)) return true; let ok = false; within(i, 2, (j) => { if (isWet(terr[j])) ok = true; }); return ok; }
      case 'nearOpen': return t === T.MEADOW || t === T.BARE || NB[i].some((j) => terr[j] === T.MEADOW || terr[j] === T.BARE || terr[j] === T.LAWN);
      case 'burned': return sim.t - burnT[i] < 24 * DAY;
      case 'shore': return NB[i].some((j) => terr[j] === T.WATER);
      case 'swamp': return t === T.MARSH || NB[i].some((j) => isWet(terr[j]));
      case 'bigWater': { let n = 0; within(i, 3, (j) => { if (terr[j] === T.WATER) n++; }); return n >= 6; }
      case 'nearLawn': { let n = 0; within(i, 5, (j) => { if (terr[j] === T.LAWN) n++; }); return n >= 3; }
      case 'nearPave2': { let ok = false; within(i, 2, (j) => { if (terr[j] === T.PAVE) ok = true; }); return ok; }
    }
    return true;
  }

  // Which slot a species would take on a tile, or null.
  function slotFor(def, i) {
    const t = terr[i];
    if (work[i] || fire[i] > sim.t) return null;
    const inTerr = !def.terr || def.terr.includes(t);
    const same = countAt(i, (p) => p.def === def);
    if (same > 0 && same >= (def.colonial || 1)) return null;
    switch (def.nest) {
      case 'nook':
        if (!isSprawl(t) && freeBoxS(i) > 0) return { slot: 'cavS', hole: 'box' };
        if (inTerr && countAt(i, (p) => p.slot === 'nook') < 1) return { slot: 'nook' };
        return null;
      case 'shrub': return inTerr && countAt(i, (p) => p.slot === 'shrub') < (t === T.SCRUB ? 2 : 1) ? { slot: 'shrub' } : null;
      case 'canopy': return inTerr && countAt(i, (p) => p.slot === 'canopy') < 2 ? { slot: 'canopy' } : null;
      case 'ground': {
        if (!inTerr) return null;
        const others = countAt(i, (p) => p.slot === 'ground' && p.def !== def);
        return others === 0 ? { slot: 'ground' } : null;
      }
      case 'bare': return inTerr && countAt(i, (p) => p.slot === 'bare') < 1 ? { slot: 'bare' } : null;
      case 'reed': return inTerr && countAt(i, (p) => p.slot === 'reed') < 2 ? { slot: 'reed' } : null;
      case 'structure': return inTerr && countAt(i, (p) => p.slot === 'structure') < 3 ? { slot: 'structure' } : null;
      case 'rookery': return inTerr ? { slot: 'rookery' } : null;
      case 'bank': return inTerr && countAt(i, (p) => p.slot === 'bank') < 1 ? { slot: 'bank' } : null;
      case 'platform': return (plat[i] || t === T.OLD) && !isSprawl(t) && countAt(i, (p) => p.slot === 'platform') < 1 ? { slot: 'platform' } : null;
      case 'excav': return inTerr && countAt(i, (p) => p.slot === 'excav') < 1 ? { slot: 'excav' } : null;
      case 'cavS':
        if (!inTerr || isSprawl(t)) return null;
        if (freeBoxS(i) > 0) return { slot: 'cavS', hole: 'box' };
        if (freeNatS(i) > 0) return { slot: 'cavS', hole: 'nat' };
        return null;
      case 'cavL':
        if (isSprawl(t)) return null;
        if (boxL[i] - countAt(i, (p) => p.slot === 'cavL' && p.hole === 'box') > 0) return { slot: 'cavL', hole: 'box' };
        if (freeNatL(i) > 0) return { slot: 'cavL', hole: 'nat' };
        return null;
      case 'usurp':
        if (freeNatL(i) > 0) return { slot: 'cavL', hole: 'nat' };
        // a starling cannot pass a hole under 1 1/2 inches, so small boxes are safe and big ones are not (NestWatch)
        if (!isSprawl(t) && boxL[i] - countAt(i, (p) => p.slot === 'cavL' && p.hole === 'box') > 0) return { slot: 'cavL', hole: 'box' };
        if (freeNatS(i) > 0) return { slot: 'cavS', hole: 'nat' };
        return null;
      case 'boxsquat': return freeBoxS(i) > 0 ? { slot: 'cavS', hole: 'box' } : null;
    }
    return null;
  }

  function canNest(def, i) {
    const s = slotFor(def, i);
    if (!s) return null;
    if (!reqOK(def.req, i)) return null;
    const sp = def.spacing ?? (def.colonial ? 0 : 1); // colonial birds share a hex; spacing is to other hexes
    if (sp) {
      for (let d = 1; d <= sp; d++) for (const j of RING[i][d]) for (const p of pairsAt[j]) if (p.def === def) return null;
    }
    return s;
  }
  const siteCache = new Map();
  function validSites(def) {
    let a = siteCache.get(def.id);
    if (!a) { a = []; for (let i = 0; i < N; i++) if (canNest(def, i)) a.push(i); siteCache.set(def.id, a); }
    return a;
  }
  // How good a tile is for a species: food it could reach now.
  function siteScore(def, i) {
    let s = 0;
    within(i, def.range, (j, d) => {
      if (def.lawnOnly && !isSprawl(terr[j])) return;
      for (const f in def.diet) s += def.diet[f] * Math.min(4, +f === BIRD ? birdsAt(def, j, null) : food[j * NF + +f]) / (1 + 0.3 * d);
    });
    return s;
  }
  function bestSite(def, near = -1, maxD = 99) {
    let best = -1, bs = -1;
    for (const i of validSites(def)) {
      if (near >= 0 && dist(i, near) > maxD) continue;
      const s = siteScore(def, i) * (stake[i] ? 1.15 : 1) - (near >= 0 ? dist(i, near) * 0.5 : 0);
      if (s > bs) { bs = s; best = i; }
    }
    return best;
  }

  let sanctDirty = true;
  function refreshSanct() {
    sanct.fill(0);
    const mark = (tile, r) => within(tile, r, (j) => { sanct[j] = 1; });
    for (const p of sim.pairs) if (p.def.rare) mark(p.tile, p.def.rare);
    for (const r of sim.returning) if (r.def.rare) mark(r.tile, r.def.rare);
    sanctDirty = false;
    for (let i = 0; i < N; i++) if (stake[i] && sanct[i]) { stake[i] = 0; ev('stakePulled', { tile: i }); }
  }
  sim.isSanct = (i) => { if (sanctDirty) refreshSanct(); return sanct[i] === 1; };

  // ---------- pairs ----------
  function newAgent() { return { ph: 0, from: 0, to: 0, t0: 0, t1: 0, wait: sim.t + R() * 2, food: -1, amt: 0, fx: 0, fy: 0 }; }

  function settle(def, tile, o = {}) {
    const s = canNest(def, tile);
    if (!s) return null;
    const p = {
      id: sim.nextId++, def, sp: def.id, tile, slot: s.slot, hole: s.hole || null, st: 'arrive', tS: sim.t,
      eggs: 0, chicks: 0, fed: 0, broods: 0, need: 0, fledgedYear: 0, fledgedTotal: 0, cow: false, cache: 0,
      born: sim.t, gone: false, nextRisk: 0, limit: -1, hungry: 0, lastSong: -99, lastVal: 0, dug: -1,
      ad: [newAgent(), newAgent()], from: o.from || 'call',
    };
    for (const a of p.ad) { a.ph = 4; a.t0 = sim.t; a.t1 = sim.t + 2.5 + R(); }
    sim.pairs.push(p); pairsAt[tile].push(p);
    const st = sim.stats.bySp[def.id]; st.pairs++; st.ever++;
    sim.siteVersion++; siteCache.clear(); if (def.rare) sanctDirty = true;
    ev('settle', { pair: p, tile, from: p.from });
    return p;
  }

  function removePair(p, reason, quiet) {
    if (p.gone) return;
    p.gone = true; p.goneT = sim.t; p.reason = reason;
    sim.pairs.splice(sim.pairs.indexOf(p), 1);
    const a = pairsAt[p.tile]; a.splice(a.indexOf(p), 1);
    sim.stats.bySp[p.sp].pairs--;
    sim.siteVersion++; siteCache.clear(); if (p.def.rare) sanctDirty = true;
    ev('lost', { pair: p, tile: p.tile, reason });
    if (!quiet && !p.def.invader && reason !== 'depart') sim.stats.lost++;
  }

  function siteStillOK(p) {
    const def = p.def, t = terr[p.tile];
    if (def.terr && !def.terr.includes(t) && !(p.slot === 'cavS' && p.hole === 'box' && def.nest === 'nook')) return false;
    if (p.slot === 'cavS' && freeCavS(p.tile) < 0) return false;
    if (p.slot === 'cavL' && freeCavL(p.tile) < 0) return false;
    if (p.slot === 'platform' && !(plat[p.tile] || t === T.OLD)) return false;
    if (isSprawl(t) && !(def.terr && def.terr.includes(t))) return false;
    return reqOK(def.req, p.tile);
  }

  function relocate(p) {
    // The ground under a pair changed. Try to move it nearby; otherwise it leaves.
    const a = pairsAt[p.tile]; a.splice(a.indexOf(p), 1);
    siteCache.clear();
    const dest = bestSite(p.def, p.tile, 4);
    if (dest >= 0) {
      const s = canNest(p.def, dest);
      p.tile = dest; p.slot = s.slot; p.hole = s.hole || null;
      pairsAt[dest].push(p); sim.siteVersion++; siteCache.clear(); sanctDirty = true;
      p.st = 'idle'; p.tS = sim.t; p.eggs = 0; p.chicks = 0;
      ev('moved', { pair: p, tile: dest });
      return true;
    }
    pairsAt[p.tile].push(p);
    if (!p.def.invader && quiet('moved' + p.sp)) note(`${p.def.name}: the ground they nested on is ${TERRAIN[terr[p.tile]].name.toLowerCase()} now, and there was nowhere near to go.`, 'bad', p.tile);
    removePair(p, 'habitat');
    return false;
  }

  const hasNearby = (tile, r, fn) => { for (let d = 0; d <= r; d++) for (const j of RING[tile][d]) for (const p of pairsAt[j]) if (fn(p, d)) return p; return null; };
  // A nest near an aggressive defender is raided less, not never (Quinn & Ueta 2008). A killdeer's
  // broken-wing act draws a predator from its own nest only.
  const GUARD = 0.35;
  const guardOf = (tile, self) => hasNearby(tile, 1, (p) => p.def.power === 'sentry') || (self && self.def.power === 'lure' ? self : null);
  const OPEN_NESTS = new Set(['ground', 'bare', 'shrub', 'reed', 'canopy', 'nook']);
  // nests at the edge of lawn or town are raided more (Etterson et al. 2014: within about 50 m of an edge)
  const atEdge = (tile) => NB[tile].some((j) => isSprawl(terr[j]));
  const inAlarm = (tile) => sim.alarms.some((a) => a.until > sim.t && dist(a.tile, tile) <= 2);

  // Birds that hunt birds take prey of the sizes they were recorded taking, from the 10th to the 90th percentile of the
  // prey's mass (def.avi, data/predation.json), and take more of what is plentiful (Bourbour et al. 2024). What a pair
  // offers a hunter is its two adults and, while they are in the nest, its young.
  const inWindow = (def, q) => q.def.mass >= def.avi.lo * def.mass && q.def.mass <= def.avi.hi * def.mass && q.def !== def;
  function birdsAt(def, j, self) {
    if (!def.avi) return 0;
    let n = 0;
    for (const q of pairsAt[j]) if (q !== self && inWindow(def, q)) n += (q.widow ? 1 : 2) + (q.st === 'nestling' && !q.def.precocial ? q.chicks : 0);
    return n * 0.6;
  }
  // One attack in five succeeds: urban Cooper's Hawks caught a bird in 35 of 179 attacks (Roth & Lima 2003), and attacks
  // on a single bird succeeded more often than attacks on a flock. Raptors take nestlings as well as adults, and more of
  // them while there are young in the nest (Cox et al. 2012). An adult taken from the pair: where a male was removed a new
  // male took his place, and where a female was removed none came (Marra et al. 1997), so a lost mate that was not sitting
  // is replaced, and when the sitting bird is taken the nest fails and the territory empties.
  const STRIKE = 0.2;
  const aName = (n) => (/^[AEIOU]/.test(n) ? 'An ' : 'A ') + n;
  function hunt(p, j) {
    const def = p.def, load = LOAD[def.size - 1];
    const prey = pairsAt[j].filter((q) => q !== p && inWindow(def, q));
    if (!prey.length) return 0;
    const q = pickOne(prey);
    const brood = q.st === 'nestling' && q.chicks > 0 && !q.def.precocial;
    if (R() >= STRIKE * (q.flock ? 0.5 : 1)) { ev('stoop', { tile: j, pair: p, prey: q, hit: false }); return 0; }
    sim.stats.taken = (sim.stats.taken || 0) + 1;
    const hunter = aName(def.name);
    if (brood && R() < 0.5) {
      ev('stoop', { tile: j, pair: p, prey: q, hit: true, what: 'young' });
      failNest(q, 'hawk', def);
      return load;
    }
    ev('stoop', { tile: j, pair: p, prey: q, hit: true, what: 'adult' });
    if (q.def.invader) { removePair(q, 'taken', true); return load; }
    if (!q.widow && R() < 0.5) {
      q.widow = sim.t + 0.6 * DAY;
      q.ad[0].ph = 5; q.ad[0].t0 = sim.t; q.ad[0].amt = 0;
      if (quiet('took' + q.sp)) note(`${hunter} took one of the ${q.def.name}s. The other stays, and a new mate comes to it.`, 'warn', j);
    } else {
      if (q.eggs || q.chicks) failNest(q, 'hawk', def, true);
      if (quiet('took' + q.sp)) note(`${hunter} took the ${q.def.name} that was sitting. Its mate left the territory.`, 'bad', j);
      removePair(q, 'taken');
    }
    return load;
  }

  function dietOf(p) { return season() === 3 && p.def.winterDiet ? p.def.winterDiet : p.def.diet; }

  function chooseTarget(p, reach = p.def.range) {
    const def = p.def, diet = dietOf(p), load = LOAD[def.size - 1];
    let best = -1, bs = 0.35, bestFood = -1;
    const rings = RING[p.tile];
    for (let d = 0; d <= reach; d++) {
      const fall = 1 / (1 + 0.3 * d);
      for (const j of rings[d]) {
        if (def.lawnOnly && !isSprawl(terr[j])) continue;
        let s = 0, top = -1, tv = 0;
        for (const f in diet) {
          const v = +f === BIRD ? birdsAt(def, j, p) : food[j * NF + +f];
          if (v < 0.5) continue;
          const sc = diet[f] * Math.min(v, load * 2);
          s += sc; if (sc > tv) { tv = sc; top = +f; }
        }
        if (s <= 0) continue;
        s *= fall * (0.7 + R() * 0.6);
        if (s > bs) { bs = s; best = j; bestFood = top; }
      }
    }
    return best >= 0 ? [best, bestFood] : null;
  }

  function fledge(p) {
    const def = p.def;
    let fed = p.fed;
    if (p.cow) fed = Math.max(0, fed - 3);
    let n = def.invader ? Math.floor(p.chicks * 0.6) : Math.min(p.chicks, Math.floor(fed / (def.perChick * (def.precocial ? 1 : CHICK)) + 1e-6));
    const starved = p.chicks - n;
    if (!def.invader) { sim.stats.starved += starved; sim.stats.nests++; }
    p.chicks = 0; p.fed = 0; p.broods++; p.st = 'idle'; p.tS = sim.t;
    const cow = p.cow; p.cow = false;
    if (def.invader) { if (n > 0) { const fl = sim.floaters[def.id] || (sim.floaters[def.id] = { n: 0, tiles: [], ok: 0 }); fl.n += n; fl.tiles.push(p.tile); } return; }
    if (n > 0) {
      const st = sim.stats.bySp[def.id];
      const first = st.fledged === 0;
      st.fledged += n; sim.stats.fledged += n; sim.yearStats.fledged += n;
      sim.score += n * def.pts; sim.fledgePts += n * def.pts;
      p.fledgedYear += n; p.fledgedTotal += n;
      const fl = sim.floaters[def.id] || (sim.floaters[def.id] = { n: 0, tiles: [], ok: 0 });
      fl.n += n; fl.tiles.push(p.tile); if (p.fledgedYear === n) fl.ok++;
      ev('fledge', { pair: p, tile: p.tile, n, pts: n * def.pts, cow });
      if (first) note(`First young: ${def.name} fledged ${n}.`, 'good', p.tile);
    } else {
      ev('fail', { pair: p, tile: p.tile, why: 'starved' });
      if (quiet('starve' + def.id)) note(`${def.name}: the chicks starved. Not enough ${FOODS[topDiet(p)]} in reach.`, 'bad', p.tile);
    }
    if (cow && quiet('cow')) note(`${def.name} raised a cowbird${n > 0 ? ' beside its own' : ' and none of its own'}. Lawn or built ground within 2 hexes lets cowbirds in.`, 'bad', p.tile);
  }
  const topDiet = (p) => { let b = -1, v = 0; const d = dietOf(p); for (const f in d) if (d[f] > v) { v = d[f]; b = +f; } return b; };

  function failNest(p, by, who, silent) {
    const young = p.st === 'nestling';
    p.eggs = 0; p.chicks = 0; p.fed = 0; p.cow = false; p.st = 'idle'; p.tS = sim.t;
    ev('raid', { pair: p, tile: p.tile, by, who });
    if (!p.def.invader) {
      sim.stats.raids++; if (by === 'predator' || by === 'mice') sim.stats.raided[RISK[p.slot] == null ? 'hole' : 'open']++;
      if (by === 'predator') { const k = who ? who.name : '?'; sim.stats.robbers[k] = (sim.stats.robbers[k] || 0) + 1; }
    }
    if (!p.def.invader && by === 'predator') {
      const took = `${!who ? 'something' : who.bird ? aName(who.name) : robberName(who.name)} ${young ? 'took the young' : 'took the eggs'}`, Took = took[0].toUpperCase() + took.slice(1);
      if (!sim.toldRaid) {
        sim.toldRaid = true;
        note(`${p.def.name}: ${Took}. Open nests are found about three times as often as nests in holes and boxes, and more often still beside lawn or town. The pair will try again.`, 'warn', p.tile);
      } else if (!silent && quiet('rob' + p.sp)) note(`${p.def.name}: ${Took}.`, 'bad', p.tile);
    }
    if (!p.def.invader && !silent && by !== 'predator' && quiet(by + p.sp)) {
      const name = who ? aName(who.name) : '';
      const what = by === 'cat' ? 'A cat took the nest.' : by === 'mice' ? 'Mice ate the eggs.' : by === 'fire' ? 'The fire took the nest.'
        : by === 'hawk' ? `${name} took the young from the nest.` : 'Something raided the nest.';
      note(`${p.def.name}: ${what}`, 'bad', p.tile);
    }
  }

  // Who robbed this nest: one of the animals that live here (ROBBERS), or a bird nesting within 2 hexes of an open nest:
  // a jay, crow, raven or magpie, or a grackle, catbird, house wren or another bird seen robbing nests on camera; or,
  // where lawn or town lies within 2 hexes, a cowbird. Each kind of robber weighs as much as it did on camera across
  // North America (DeGregorio et al. 2016); a crow or jay not seen there counts as 10 of the corvids' 136.
  // Rodents and ants rob the nests of small birds; the cameras watched mostly songbird nests, and the game keeps them
  // from the nests of birds over 300 g (its own line).
  function robber(p) {
    const big = (p.def.mass || 0) > 300;
    const cand = big ? ROBBERS.filter((c) => c.guild !== 'Rodent' && c.guild !== 'Arthropod') : ROBBERS.slice();
    if (OPEN_NESTS.has(p.slot)) {
      const near = { Corvid: new Map(), 'Other birds': new Map() };
      within(p.tile, 2, (j) => {
        for (const q of pairsAt[j]) {
          if (q === p || q.def.invader) continue;
          const n = BIRD_ROBBERS[q.def.sci] ?? (q.def.raider ? 10 : 0);
          if (n && q.def.sci !== COWBIRD) near[q.def.raider ? 'Corvid' : 'Other birds'].set(q.def, n);
        }
      });
      for (const g in near) {
        let tot = 0; for (const n of near[g].values()) tot += n;
        const gw = GUILD[g] - (g === 'Other birds' ? BIRD_ROBBERS[COWBIRD] : 0);
        for (const [d, n] of near[g]) cand.push({ name: d.name, guild: g, bird: true, w: gw * n / tot });
      }
      if (sim.cowbirds && hasLawn(p.tile)) cand.push({ name: 'Brown-headed Cowbird', guild: 'Other birds', bird: true, w: BIRD_ROBBERS[COWBIRD] });
    }
    let r = 0; for (const c of cand) r += c.w;
    if (!r) return null;
    r *= R();
    for (const c of cand) { r -= c.w; if (r <= 0) return c; }
    return cand[cand.length - 1];
  }
  const hasLawn = (i) => { let n = 0; within(i, 2, (j) => { if (isSprawl(terr[j])) n++; }); return n > 0; };

  // How long a nest takes. Classic: a day or two, scaled from each bird's figures. On the real calendar: the bird's own
  // incubation and fledging days (data/lifehistory.json), 12 and 12 where it has none, and five days to build (the
  // game's own). The nest is checked for raiders as often, in its own span, as a classic nest is, so a nest is lost
  // about as often on the real calendar as in the classic game.
  const buildT = (def) => (CAL ? 5 : T_BUILD) * DAY;
  const incT = (def) => (CAL ? (def.life && def.life.inc) || 12 : incDays(def)) * DAY;
  const nestT = (def) => (CAL ? (def.life && def.life.fl) || 12 : nestDays(def)) * DAY;
  const riskGap = (def) => 0.25 * DAY * (CAL ? (((def.life && def.life.inc) || 12) + ((def.life && def.life.fl) || 12)) / (incDays(def) + nestDays(def)) : 1);
  function canBreed(p) {
    const def = p.def;
    if (p.widow) return false;
    if (p.broods >= def.broods || sim.finalPhase) return false;
    const yd = yearDay();
    const ok = def.breed === 'summer' ? yd >= 3 && yd < 4.9 : yd < 4.4;
    if (!ok) return false;
    if (sim.t - p.tS < 0.15 * DAY) return false;
    return p.need < EAT[def.size - 1] * 1.5;
  }

  function updatePair(p, dt) {
    const def = p.def, se = season(), d = tod(), eat = EAT[def.size - 1];
    const night = d >= NIGHT;
    const active = def.nocturnal ? (d >= 0.64 || d < 0.12) : (d >= 0.03 && d < NIGHT);
    // one mouth fewer while one parent is away (see the two adults, below)
    const solo = p.widow || (def.life && def.life.feeds !== 'p' && (p.st === 'incubate' || p.st === 'nestling'));
    if (p.widow && sim.t >= p.widow) p.widow = 0;
    let rate = eat * 2 / DAY * (active ? 1.15 : 0.5) * (solo ? 0.5 : 1);
    if (se === 3) {
      if (sim.wx && sim.wx.kind === 'cold') rate *= (p.roost ? 1.35 : 1.7);
      if (p.flock) rate *= 0.67;
    }
    p.need += rate * dt;
    if (def.invader) p.need = 0; // the town feeds them
    const maxNeed = eat * 2 * 2.2;
    if (p.need > maxNeed && sim.finalPhase) p.need = maxNeed; // nobody is lost during the last dawn
    if (p.need > maxNeed) {
      if (!def.invader && quiet('quit' + def.id)) note(`${def.name} gave up the territory: not enough ${FOODS[topDiet(p)]} in reach${se === 3 ? ' to last the winter' : ''}.`, 'bad', p.tile);
      removePair(p, se === 3 ? 'winter' : 'hunger');
      return;
    }
    const T0 = sim.t - p.tS;
    switch (p.st) {
      case 'arrive': if (T0 >= 3.5) { p.st = 'idle'; p.tS = sim.t - 0.15 * DAY; } break;
      case 'idle':
        if (canBreed(p)) {
          if (!siteStillOK(p)) { relocate(p); return; }
          p.st = 'build'; p.tS = sim.t;
        }
        break;
      case 'build':
        if (T0 >= buildT(def)) {
          if (p.def.power === 'excavS' && p.dug !== year()) { p.dug = year(); if (cavS[p.tile] < 3) { cavS[p.tile]++; touch(); ev('cavity', { tile: p.tile, big: false, pair: p }); } }
          if (p.def.power === 'excavL' && p.dug !== year()) {
            p.dug = year();
            let where = cavL[p.tile] < 2 ? p.tile : -1;
            if (where < 0) for (const j of NB[p.tile]) if (isWood(terr[j]) && cavL[j] < 1) { where = j; break; }
            if (where >= 0) { cavL[where]++; touch(); ev('cavity', { tile: where, big: true, pair: p }); }
          }
          p.eggs = def.clutch; if (!def.invader) { sim.stats.eggs += def.clutch; sim.stats.laid[RISK[p.slot] == null ? 'hole' : 'open']++; } p.st = 'incubate'; p.tS = sim.t; p.nextRisk = sim.t + riskGap(def); ev('lay', { pair: p, tile: p.tile, n: def.clutch });
          if (sim.cowbirds && (HOSTS.has(def.id) || def.host) && !def.cowbirdProof) {
            // parasitism rises with farmed and built land near the nest (Etterson et al. 2014); here that is lawn and town
            let lawns = 0; within(p.tile, 2, (j) => { if (isSprawl(terr[j])) lawns++; });
            // blackbirds mob cowbirds, and nests near theirs are parasitized less (Lawson et al. 2023)
            const mobbed = hasNearby(p.tile, 1, (q) => q !== p && q.def.power === 'sentry');
            if (lawns > 0 && R() < Math.min(0.7, 0.18 * lawns) * (mobbed ? 0.5 : 1)) { p.cow = true; p.eggs = Math.max(1, p.eggs - 1); ev('cowbird', { pair: p, tile: p.tile }); }
          }
        }
        break;
      case 'incubate':
        if (T0 >= incT(def)) { p.chicks = p.eggs; p.eggs = 0; p.fed = 0; p.st = 'nestling'; p.tS = sim.t; ev('hatch', { pair: p, tile: p.tile }); }
        break;
      case 'nestling':
        if (T0 >= nestT(def)) fledge(p);
        break;
    }
    if (p.gone) return;
    if ((p.st === 'incubate' || p.st === 'nestling') && sim.t >= p.nextRisk) {
      p.nextRisk = sim.t + riskGap(p.def);
      let risk = RISK[p.slot] ?? RISK_HOLE, by = 'predator';
      if (p.slot === 'ground' || p.slot === 'bare') {
        const mice = 0.015 * Math.min(4, food[p.tile * NF + PREY]);
        if (R() < mice / (risk + mice)) by = 'mice';
        risk += mice;
      }
      if (OPEN_NESTS.has(p.slot) && atEdge(p.tile)) risk *= 1.5;
      if (guardOf(p.tile, p)) risk *= GUARD;
      if (R() < risk) { const who = by === 'predator' ? robber(p) : null; failNest(p, by, who && who.name ? who : null); return; }
    }
    // the two adults. ad[1] is the one that sits; where only one parent raises the young (care, data/lifehistory.json)
    // the other, ad[0], is gone from the laying of the eggs until the young are raised, as a drake leaves the duck.
    const care = def.life || { sits: 'f', feeds: 'p' };
    const nesting = p.st === 'incubate' || p.st === 'nestling';
    // a brood that left the nest on its first day walks with its parent, so the parent stays near
    const brood = def.precocial && p.st === 'nestling';
    // where both parents sit, they take turns
    const sitter = care.sits === 'p' && p.st === 'incubate' && !p.widow ? (((sim.t - p.tS) / (0.2 * DAY)) | 0) % 2 : 1;
    for (let k = 0; k < 2; k++) {
      const a = p.ad[k];
      // a widowed bird's missing mate is ad[0], gone until a new one comes
      const away = k === 0 && ((care.feeds !== 'p' && nesting) || !!p.widow);
      if (a.ph === 5) { if (!away) { a.ph = 4; a.t0 = sim.t; a.t1 = sim.t + 2.5 + R(); } continue; }
      if (a.ph === 4) { if (sim.t >= a.t1) { a.ph = 0; a.wait = sim.t + R(); } continue; }
      if (a.ph === 0) {
        if (away) { a.ph = 5; a.t0 = sim.t; continue; }
        if (!active || sim.t < a.wait) continue;
        // one sits; a parent sitting alone leaves the eggs for short spells to feed
        if (k === (p.st === 'incubate' ? sitter : 1) && (p.st === 'incubate' || p.st === 'build') && !(solo && p.need > eat * 0.8)) continue;
        const pick = chooseTarget(p, brood ? Math.min(def.range, 1) : def.range);
        if (!pick) {
          p.hungry++; p.limit = topDiet(p);
          if (p.cache > 0 && p.need > 0.5) { p.cache--; p.need -= 1; }
          a.wait = sim.t + 1.5 + R() * 2;
          continue;
        }
        const dd = dist(p.tile, pick[0]);
        a.walk = brood;
        a.ph = 1; a.from = p.tile; a.to = pick[0]; a.t0 = sim.t; a.t1 = sim.t + (brood ? 0.9 + 1.4 * dd : 0.5 + 0.7 * dd); a.food = pick[1];
      } else if (a.ph === 1) {
        if (sim.t < a.t1) continue;
        const o = a.to * NF + a.food, load = LOAD[def.size - 1];
        const amt = a.food === BIRD ? hunt(p, a.to) : Math.min(load, food[o]);
        a.amt = amt < 0.3 ? 0 : amt;
        if (a.amt && a.food !== BIRD) {
          food[o] -= a.amt;
          if (a.food === NECTAR && def.power === 'pollinate' && pollY[a.to] !== year()) { pollY[a.to] = year(); ev('pollinate', { tile: a.to }); }
          if (a.food === FRUIT && def.power === 'spread') p.fedAt = a.to;
        }
        a.ph = 2; a.t0 = sim.t; a.t1 = sim.t + 0.6;
      } else if (a.ph === 2) {
        if (sim.t < a.t1) continue;
        a.ph = 3; a.t0 = sim.t; a.t1 = sim.t + (a.walk ? 0.9 + 1.4 * dist(p.tile, a.to) : 0.5 + 0.7 * dist(p.tile, a.to));
      } else if (a.ph === 3) {
        if (sim.t < a.t1) continue;
        a.ph = 0; a.wait = sim.t + 0.3 + R() * 0.8;
        const amt = a.amt; a.amt = 0;
        if (!amt) continue;
        p.limit = -1;
        if (p.need >= amt * 0.5 || p.st !== 'nestling') {
          if (p.need < 0.2 && def.power === 'cache' && se === 2 && a.food === SEED) p.cache = Math.min(14, p.cache + amt);
          else p.need = Math.max(-eat, p.need - amt);
        } else p.fed += amt;
      }
    }
    void night;
  }

  // ---------- the dawn chorus ----------
  function startChorus() {
    const order = sim.pairs.filter((p) => !p.def.invader && (!p.def.nocturnal || p.def.twilight)).sort((a, b) => heardAt(b) - heardAt(a));
    sim.chorus = { order, i: 0, sung: [], total: 0, counts: {}, species: 0, voices: 0, day: dayIdx(), dusk: false, night: false };
  }
  function songBase(def) {
    const se = season();
    const m = se === 3 ? (def.winterSong ?? 0.15) : se === 2 ? Math.max(SONG_SEASON[2], (def.winterSong ?? 0) * 0.6) : SONG_SEASON[se];
    return def.song * m * CHORUS;
  }
  function sing(p, when) {
    const def = p.def, ch = sim.chorus;
    if (p.gone || p.st === 'arrive') return;
    const k = ch.counts[def.id] || 0;
    let v = songBase(def) / (1 + k);
    let extra = 0, how = '';
    if (when === 'dawn') {
      if (def.power === 'duet') {
        const seen = new Set();
        for (const q of ch.sung) if (q.def !== def && dist(q.tile, p.tile) <= 2) seen.add(q.def.id);
        extra = Math.min(3, seen.size); how = 'duet';
      } else if (def.power === 'mimic') {
        let m = 0;
        for (const q of ch.sung) if (q.def !== def && dist(q.tile, p.tile) <= 2) m = Math.max(m, songBase(q.def));
        extra = m; how = 'mimic';
      } else if (def.power === 'carry') {
        let n = 0; for (const j of NB[p.tile]) if (terr[j] === T.MEADOW) n++;
        extra = Math.floor(n / 2); how = 'carry';
      } else if (def.power === 'creek') {
        let n = 0; for (const j of NB[p.tile]) if (terr[j] === T.WATER) n++;
        extra = Math.floor(n / 2); how = 'creek';
      }
      if (season() === 3) extra *= 0.5;
    }
    v += extra;
    if (v <= 0.01) return;
    if (when === 'dawn') { ch.counts[def.id] = k + 1; ch.sung.push(p); ch.voices++; if (k === 0) ch.species++; }
    ch.total += v; sim.song += v;
    p.lastSong = sim.t; p.lastVal = v;
    sim.stats.heard[def.id] = 1;
    ev('sing', { pair: p, tile: p.tile, v, extra, how, when, x: when === 'dawn' ? dawnX() : null });
  }
  // What a pair of this species would sing for on this hex at a spring dawn, and what its
  // voice would add to the duets and mimics the light reaches after it.
  function songIf(def, tile) {
    const k = sim.stats.bySp[def.id].pairs;
    let v = def.song * SONG_SEASON[0] * CHORUS / (1 + k), extra = 0;
    const x = lightAt(def, tile);
    if (def.power === 'duet' || def.power === 'mimic') {
      const seen = new Set(); let m = 0;
      for (let d = 0; d <= 2; d++) for (const j of RING[tile][d]) for (const q of pairsAt[j]) {
        if (q.def === def || q.def.invader || q.def.nocturnal || heardAt(q) < x) continue;
        seen.add(q.def.id); m = Math.max(m, q.def.song);
      }
      extra = def.power === 'duet' ? Math.min(3, seen.size) : m;
    } else if (def.power === 'carry') { let n = 0; for (const j of NB[tile]) if (terr[j] === T.MEADOW) n++; extra = Math.floor(n / 2); }
    else if (def.power === 'creek') { let n = 0; for (const j of NB[tile]) if (terr[j] === T.WATER) n++; extra = Math.floor(n / 2); }
    let gift = 0;
    if (!def.nocturnal) for (let d = 1; d <= 2; d++) for (const j of RING[tile][d]) for (const q of pairsAt[j]) {
      if (q.def === def || heardAt(q) > x) continue;
      if (q.def.power === 'duet') gift += 1;
    }
    return { v: v + extra, gift };
  }
  sim.songIf = songIf;
  function chorusTick() {
    const ch = sim.chorus;
    if (!ch) return;
    const d = tod();
    if (ch.day !== dayIdx()) return;
    if (d < SWEEP + 0.02) {
      const x = dawnX();
      while (ch.i < ch.order.length && heardAt(ch.order[ch.i]) >= x) sing(ch.order[ch.i++], 'dawn');
      if (ch.i >= ch.order.length && d >= SWEEP && !ch.done) endChorus();
    } else if (!ch.done) endChorus();
    if (!ch.dusk && d >= DUSK + 0.02) {
      ch.dusk = true;
      for (const p of sim.pairs.slice()) if (p.def.power === 'dusk' || p.def.nocturnal) sing(p, 'dusk');
    }
    if (!ch.night && d >= 0.9) {
      ch.night = true;
      for (const p of sim.pairs.slice()) if (p.def.power === 'night') sing(p, 'night');
    }
  }
  // a nightjar calls in the dark ahead of the light, while the songbirds there are still silent; the songbirds each
  // begin at their own light (Leopold and Eynon 1961, js/dawnlight.js): a robin or a field sparrow ahead of the line,
  // a cardinal on it, an oriole well behind it
  const leadOf = (def) => (def.twilight ? 0.1 : (def.dawnLead ??= dawnLead(def.sci))) * WORLD_W;
  const lightAt = (def, tile) => cx(tile) + leadOf(def);
  const heardAt = (p) => lightAt(p.def, p.tile);
  const dawnX = () => { const d = tod(); return d >= SWEEP ? -1e9 : WORLD_W + 30 - (WORLD_W + 60) * (d / SWEEP); };
  sim.dawnX = dawnX;
  function endChorus() {
    const ch = sim.chorus; ch.done = true;
    while (ch.i < ch.order.length) sing(ch.order[ch.i++], 'dawn');
    // passage: migrants moving through stop where there is food to spare
    const se = season();
    let passage = 0;
    if ((se === 0 || se === 2) && !sim.finalPhase) {
      let surplus = 0;
      for (let i = 0; i < N; i++) { const t = terr[i]; if (t === T.SCRUB || isWood(t) || t === T.MARSH) surplus += food[i * NF + INSECT] + food[i * NF + FRUIT]; }
      passage = Math.min(9, Math.floor(surplus / 420));
      if (passage > 0) {
        sim.song += passage;
        // on a real place the migrants are that place's own birds of passage, the commoner the likelier
        const defs = sim.guests && sim.guests.passing.length ? drawGuestsFrom(sim.guests.passing, 1 + Math.floor(passage / 3), () => true) : null;
        if (defs) defs.forEach(sawGuest);
        ev('passage', { v: passage, defs });
      }
    }
    sim.stats.maxChorus = Math.max(sim.stats.maxChorus, ch.total);
    sim.stats.maxVoices = Math.max(sim.stats.maxVoices, ch.species);
    sim.yearStats.maxChorus = Math.max(sim.yearStats.maxChorus, ch.total);
    sim.yearStats.maxVoices = Math.max(sim.yearStats.maxVoices, ch.species);
    sim.lastChorus = { total: ch.total, voices: ch.voices, species: ch.species, passage, day: ch.day };
    ev('chorus', sim.lastChorus);
    if (sim.finalPhase) finish();
  }

  // ---------- the sky: flocks passing ----------
  function offerCost(def) { return def.cost + Math.min(8, 2 * sim.stats.bySp[def.id].pairs) - (sim.wx && sim.wx.kind === 'fallout' ? 1 : 0); }
  // On a long list most birds have nowhere to nest yet. Let a few of those pass over, not a third of the sky.
  const UNPLACED = SPECIES.length > 40 ? 0.08 : 0.45;
  function spawnOffer(force) {
    if (sim.offers.length >= 6) return null;
    const se = season(), yr = year();
    let def = null;
    if (sim.tutorialOffers.length && !force && !CAL) {
      const id = sim.tutorialOffers.shift();
      if (SP[id] && validSites(SP[id]).length) def = SP[id];
    }
    if (!def) {
      const cands = [], ws = [];
      for (const s of NATIVES) {
        if ((s.minYear || 0) > yr) continue;
        if (sim.offers.some((o) => o.def === s)) continue;
        if (!s.resident && !(se === 0 || (se === 1 && yearDay() < 3.6))) continue;
        let w = s.rarity * (validSites(s).length ? 1.6 : UNPLACED);
        if (se === 3) w *= s.resident ? 1 : 0;
        if (s.breed === 'summer' && se === 1) w *= 1.6;
        if (sim.stats.bySp[s.id].pairs === 0) w *= 1.3;
        if (w > 0) { cands.push(s); ws.push(w); }
      }
      if (!cands.length) return null;
      let tot = 0; for (const w of ws) tot += w;
      let r = R() * tot;
      for (let i = 0; i < cands.length; i++) { r -= ws[i]; if (r <= 0) { def = cands[i]; break; } }
      def = def || cands[cands.length - 1];
    }
    const life = (sim.wx && sim.wx.kind === 'fallout' ? 34 : 24) + R() * 6;
    const o = { id: sim.nextId++, def, t0: sim.t, t1: sim.t + life, y0: 0.14 + R() * 0.72, y1: 0.14 + R() * 0.72, dir: (R(), se < 2 ? 1 : -1), n: arriving(def, se, R()) };
    sim.offers.push(o);
    sim.stats.bySp[def.id].seen++;
    ev('offer', { offer: o });
    return o;
  }
  function offersTick() {
    for (let i = sim.offers.length - 1; i >= 0; i--) {
      const o = sim.offers[i];
      if (sim.t >= o.t1) {
        sim.offers.splice(i, 1);
        const tile = CAL && R() < 0.5 ? bestSite(o.def) : -1;
        if (tile >= 0) { const p = settle(o.def, tile, { from: 'self' }); ev('offerGone', { offer: o, taken: true, pair: p }); if (p) note(`${o.def.name} came down by itself.`, 'good', tile); }
        else ev('offerGone', { offer: o, taken: false });
      }
    }
    if (sim.t >= sim.nextOffer && !sim.finalPhase) {
      spawnOffer();
      const se = season();
      // on the real calendar a flock or two passes in a day; one not called settles by itself where it would choose
      const gap = [7, 12, 11, 18][se] * (CAL ? 2 : 1) * (sim.wx && sim.wx.kind === 'fallout' ? 0.35 : 1);
      sim.nextOffer = sim.t + gap * (0.7 + R() * 0.6);
    }
  }
  function call(offerId, tile = -1) {
    const o = sim.offers.find((x) => x.id === offerId);
    if (!o) return { ok: false, why: 'That flock has passed.' };
    const cost = offerCost(o.def);
    if (sim.song < cost) return { ok: false, why: `That takes ${cost} Song. You have ${Math.floor(sim.song)}.` };
    if (tile < 0) tile = bestSite(o.def);
    if (tile < 0 || !canNest(o.def, tile)) return { ok: false, why: `Nowhere to nest. ${o.def.needs}` };
    sim.song -= cost;
    const p = settle(o.def, tile, { from: 'call' });
    p.offerId = o.id; p.oy = o;
    sim.offers.splice(sim.offers.indexOf(o), 1);
    sim.stats.called++;
    ev('offerGone', { offer: o, taken: true, pair: p });
    if (sim.stats.bySp[o.def.id].ever === 1) note(`${o.def.name} came down.${o.def.powerName ? ` ${o.def.powerName}: ${o.def.powerText}` : ''}`, 'good', tile);
    return { ok: true, pair: p };
  }

  // ---------- the year ----------
  function departures() {
    const gone = {};
    for (const p of sim.pairs.slice()) {
      if (p.def.resident || p.def.invader) continue;
      sim.returning.push({ def: p.def, tile: p.tile, ok: p.fledgedYear > 0 });
      gone[p.def.name] = (gone[p.def.name] || 0) + 1;
      removePair(p, 'depart', true);
    }
    const list = Object.entries(gone).map(([n, c]) => `${c} ${n}`).join(', ');
    if (list) note(`Gone south for the winter: ${list}. They will look for the same ground in spring.`, 'info');
    sanctDirty = true;
  }

  function springReturn(immediate) {
    const back = {}, lostHome = {};
    const queue = [];
    for (const r of sim.returning) {
      const prob = r.def.fidelity ?? (r.ok ? 0.92 : 0.7);
      if (R() < prob) queue.push({ def: r.def, tile: r.tile, kind: 'return' });
    }
    sim.returning.length = 0; sanctDirty = true;
    for (const id in sim.floaters) {
      const fl = sim.floaters[id], def = SP[id];
      if (def.invader) continue;
      let pairs = fl.n * (def.resident ? JUV_RESIDENT : JUV_MIGRANT);
      if (def.power === 'follow' || def.power === 'rookery') pairs += fl.ok;
      let n = Math.floor(pairs) + (R() < pairs % 1 ? 1 : 0);
      n = Math.min(n, MAX_RECRUITS);
      for (let k = 0; k < n; k++) queue.push({ def, tile: pickOne(fl.tiles), kind: 'recruit' });
    }
    sim.floaters = {};
    for (const p of sim.pairs) { p.broods = 0; p.fledgedYear = 0; }
    // on the real calendar the year turns on March 1, and they come back from late March to mid May (the game's spread)
    for (const a of queue) { a.t = immediate ? sim.t : sim.t + (CAL ? (a.kind === 'return' ? 25 + R() * 45 : 35 + R() * 50) : (a.kind === 'return' ? R() * 1.0 : 0.3 + R() * 1.3)) * DAY; a.back = back; a.lost = lostHome; }
    queue.sort((a, b) => a.t - b.t);
    sim.arrivals = queue;
    sim.arrivalSummary = { back, lostHome, at: sim.t + (CAL ? 80 : 1.7) * DAY, done: false };
    if (immediate) { arrivalsTick(); summarizeArrivals(); }
  }
  function arrivalsTick() {
    while (sim.arrivals.length && sim.arrivals[0].t <= sim.t) {
      const a = sim.arrivals.shift();
      let tile = canNest(a.def, a.tile) ? a.tile : bestSite(a.def, a.tile, 5);
      if (tile >= 0) {
        const p = settle(a.def, tile, { from: a.kind });
        if (p) { a.back[a.def.name] = (a.back[a.def.name] || 0) + 1; if (sim.finalPhase) { p.st = 'idle'; for (const g of p.ad) g.ph = 0; } continue; }
      }
      a.lost[a.def.name] = (a.lost[a.def.name] || 0) + 1;
      ev('noHome', { def: a.def, tile: a.tile });
    }
    const s = sim.arrivalSummary;
    if (s && !s.done && sim.t >= s.at) summarizeArrivals();
  }
  function summarizeArrivals() {
    const s = sim.arrivalSummary; if (!s || s.done) return; s.done = true;
    const fmt = (o) => Object.entries(o).map(([n, c]) => `${c} ${n}`).join(', ');
    if (Object.keys(s.back).length) note(`Back this spring, and young birds settling: ${fmt(s.back)}.`, 'good');
    if (Object.keys(s.lostHome).length) note(`Found nowhere to nest and moved on: ${fmt(s.lostHome)}.`, 'warn');
  }

  function invaders() {
    const yr = year();
    for (const p of sim.pairs.slice()) {
      if (!p.def.invader || reqOK(p.def.req, p.tile)) continue;
      note(p.sp === 'eust' ? 'The starlings left. There is not enough lawn in reach to feed them.' : 'The house sparrows left with the roofs.', 'good', p.tile);
      removePair(p, 'habitat', true);
    }
    let quota = 1 + yr + (sim.pairs.filter((p) => p.sp === 'eust').length >> 1);
    const est = SP.eust, hosp = SP.hosp;
    const spots = est ? shuffle(validSites(est).slice()) : [];
    for (const i of spots) { if (quota <= 0) break; if (R() < 0.4) { const p = settle(est, i, { from: 'invade' }); if (p) { quota--; note(p.hole === 'box' ? 'Starlings took a big box near the lawns.' : 'Starlings took a woodpecker hole near the lawns.', 'warn', i); } } }
    quota = 1 + yr + (sim.pairs.filter((p) => p.sp === 'hosp').length >> 1);
    const boxes = hosp ? shuffle(validSites(hosp).slice()) : [];
    for (const i of boxes) { if (quota <= 0) break; if (R() < 0.35) { const p = settle(hosp, i, { from: 'invade' }); if (p) { quota--; note('House sparrows moved into a nest box near the roofs.', 'warn', i); } } }
  }

  function seasonPowers(se) {
    if (se === 0) {
      // forgotten acorns
      for (const p of sim.pairs) {
        if (p.def.power !== 'cache' || p.cache < 2) { p.cache = 0; continue; }
        p.cache = 0;
        const opts = [];
        within(p.tile, 2, (j) => { if (!work[j] && !stake[j] && (terr[j] === T.BARE || terr[j] === T.MEADOW || terr[j] === T.SCRUB) && pairsAt[j].length === 0) opts.push(j); });
        if (!opts.length) continue;
        const j = pickOne(opts);
        setTerr(j, NEXT_STAGE[terr[j]] === T.MEADOW ? T.SCRUB : NEXT_STAGE[terr[j]]);
        ev('sprout', { tile: j, pair: p });
        note(`Acorns a jay forgot came up${terr[j] === T.WOOD ? ' as young woods' : ' as thicket'}.`, 'good', j);
      }
    }
    if (se === 3) {
      // berry sowers plant at the turn of autumn into winter
      for (const p of sim.pairs) {
        if (p.def.power !== 'spread' || p.fedAt == null) continue;
        const opts = [];
        within(p.fedAt, 2, (j) => { if (!work[j] && (terr[j] === T.BARE || terr[j] === T.MEADOW) && pairsAt[j].length === 0) opts.push(j); });
        p.fedAt = null;
        if (!opts.length || R() > 0.75) continue;
        const j = pickOne(opts);
        setTerr(j, T.SCRUB);
        ev('sprout', { tile: j, pair: p });
        note('Waxwings sowed a thicket where they fed.', 'good', j);
      }
    }
    // winter company
    for (const p of sim.pairs) {
      p.flock = se === 3 && p.def.size <= 2 && p.def.resident && !!hasNearby(p.tile, 2, (q) => q.def.power === 'flock');
      p.roost = se === 3 && p.def.size <= 2 && !!RING[p.tile].slice(0, 2).some((ring) => ring.some((j) => boxS[j] > 0));
    }
  }

  function scheduleWeather(se) {
    const yr = year();
    sim.wx = null; sim.wxNext = null;
    let kind = null, dur = 1;
    if (se === 0 && R() < (yr === 0 ? 0.35 : 0.55)) { kind = 'fallout'; dur = 0.6; }
    if (se === 1 && yr >= 1 && R() < 0.45) { kind = 'drought'; dur = 1.5; }
    if (se === 2 && R() < 0.35 && (land.classic || land.mix[5] + land.mix[6] >= 0.1)) { kind = 'mast'; dur = 2; }
    if (se === 3 && R() < (yr === 0 ? 0.6 : 0.9) * (1 - mild)) { kind = 'cold'; dur = yr >= 2 ? 1.3 : 1; }
    if (!kind) return;
    const t0 = sim.t + (0.9 + R() * 0.7) * DAY;
    sim.wxNext = { kind, t0, t1: t0 + dur * DAY, told: false };
  }
  const WX_TEXT = {
    fallout: ['A storm front is coming up the coast.', 'Fallout. The storm has grounded the migrants: the sky is full, and every flock costs 1 less.'],
    drought: ['Dry weather is setting in.', 'Drought. Water and marsh give less than half, and fire will run.'],
    mast: land.classic ? ['The oaks are heavy this year.', 'A mast year. The woods drop more than twice the acorns.'] : ['The trees are heavy with seed this year.', 'A mast year. The woods drop more than twice the seed.'],
    cold: ['A hard freeze is a day off.', 'Cold snap. Every bird needs far more food until it lifts.'],
  };
  function weatherTick() {
    const n = sim.wxNext;
    if (n) {
      if (!n.told && sim.t >= n.t0 - 0.8 * DAY) { n.told = true; note(WX_TEXT[n.kind][0], 'warn'); ev('forecast', { kind: n.kind }); }
      if (sim.t >= n.t0) {
        sim.wx = n; sim.wxNext = null; note(WX_TEXT[n.kind][1], n.kind === 'mast' || n.kind === 'fallout' ? 'good' : 'warn'); ev('weather', { kind: n.kind, on: true });
        if (n.kind === 'fallout') for (let k = 0; k < 4; k++) spawnOffer(true);
      }
    }
    if (sim.wx && sim.t >= sim.wx.t1) { ev('weather', { kind: sim.wx.kind, on: false }); sim.wx = null; }
  }

  // ---------- the stakes ----------
  function placeStakes(n) {
    const cands = [], ws = [];
    for (let i = 0; i < N; i++) {
      const t = terr[i];
      if (isSprawl(t) || t === T.WATER || ease[i] || stake[i] || cool[i] > sim.t || sim.isSanct(i)) continue;
      if (!NB[i].some((j) => isSprawl(terr[j]))) continue;
      let w = [0, 0.2, 1, 0.9, 0.6, 0.35, 0.1][t];
      if (pairsAt[i].some((p) => !p.def.invader)) w *= 0.3;
      cands.push(i); ws.push(w);
    }
    let placed = 0;
    for (let k = 0; k < n && cands.length; k++) {
      let tot = 0; for (const w of ws) tot += w;
      let r = R() * tot, idx = 0;
      for (let i = 0; i < cands.length; i++) { r -= ws[i]; if (r <= 0) { idx = i; break; } }
      const i = cands[idx];
      cands.splice(idx, 1); ws.splice(idx, 1);
      stake[i] = sim.t + (CAL ? 7 : 2) * DAY; stake0[i] = sim.t;
      ev('stake', { tile: i }); placed++;
    }
    if (placed) note(`${placed === 1 ? 'A survey stake has' : placed + ' survey stakes have'} gone in at the edge of the lawns. A pair nesting on a staked hex will hold it. ${CAL ? 'A week' : 'Two days'}.`, 'warn');
    else if (sim.t > 1) note('The surveyors found no ground they could stake.', 'good');
  }
  function stakesTick() {
    for (let i = 0; i < N; i++) {
      if (!stake[i] || sim.t < stake[i]) continue;
      stake[i] = 0;
      const holder = pairsAt[i].find((p) => !p.def.invader);
      if (holder) {
        cool[i] = sim.t + 12 * DAY; sim.stats.held++; sim.yearStats.held++; sim.song += 3; sim.score += 3;
        ev('held', { tile: i, pair: holder });
        note(`Held. ${holder.def.name} was nesting on the staked ground, and the survey was dropped.`, 'good', i);
      } else {
        for (const p of pairsAt[i].slice()) removePair(p, 'habitat');
        if (work[i]) work[i] = null;
        const was = terr[i];
        setTerr(i, T.LAWN);
        ev('developed', { tile: i, was });
        note(`Lost. ${TERRAIN[was].name} at the edge was ${land.lawn ? 'graded flat' : 'graded and seeded to lawn'}.`, 'bad', i);
      }
    }
  }
  function buildOut() {
    let n = 0;
    for (let i = 0; i < N; i++) {
      if (terr[i] !== T.LAWN || lawnAge[i] < 12 || work[i]) continue;
      let pv = 0; for (const j of NB[i]) if (terr[j] === T.PAVE) pv++;
      if (pv >= 2 && R() < 0.1 + 0.03 * year()) {
        for (const p of pairsAt[i].slice()) removePair(p, 'habitat');
        setTerr(i, T.PAVE); n++; ev('buildout', { tile: i });
      }
    }
    if (n) note(`${n === 1 ? 'A lawn was' : n + ' lawns were'} built on.`, 'info');
    placeCats();
  }
  function placeCats() {
    const homes = [];
    let pave = 0;
    for (let i = 0; i < N; i++) {
      if (terr[i] !== T.PAVE) continue;
      pave++;
      let edge = false; within(i, 2, (j) => { if (!isSprawl(terr[j]) && terr[j] !== T.WATER) edge = true; });
      if (edge) homes.push(i);
    }
    const want = homes.length ? Math.max(1, Math.min(11, Math.floor(pave / 9))) : 0;
    sim.cats = sim.cats.filter((c) => terr[c.home] === T.PAVE);
    while (sim.cats.length > want) sim.cats.pop();
    while (sim.cats.length < want) {
      const h = pickOne(homes);
      sim.cats.push({ id: sim.nextId++, home: h, tile: h, ph: 0, t0: sim.t, t1: sim.t, next: sim.t + R() * DAY, to: h });
    }
  }
  function catsTick() {
    const d = tod();
    for (const c of sim.cats) {
      if (c.ph === 0) {
        if (sim.t < c.next || !(d > 0.5 || d < 0.12)) continue;
        const opts = [], ws = [];
        within(c.home, 3, (j) => {
          if (terr[j] === T.WATER || terr[j] === T.PAVE || inAlarm(j)) return;
          const prey = pairsAt[j].some((p) => LOW_NESTS.has(p.slot) && (p.eggs || p.chicks));
          opts.push(j); ws.push((prey ? 5 : 1) * (4 - Math.min(3, dist(c.home, j))));
        });
        if (!opts.length) { c.next = sim.t + DAY * 0.5; continue; }
        let tot = 0; for (const w of ws) tot += w;
        let r = R() * tot, k = 0;
        for (let i = 0; i < opts.length; i++) { r -= ws[i]; if (r <= 0) { k = i; break; } }
        c.to = opts[k]; c.ph = 1; c.t0 = sim.t; c.t1 = sim.t + 1.6 * dist(c.home, c.to) + 0.5;
        c.from = c.home;
      } else if (c.ph === 1) {
        if (inAlarm(c.to)) { sendHome(c, 1.5); continue; }
        if (sim.t < c.t1) continue;
        c.tile = c.to;
        const mobber = hasNearby(c.to, 1, (p) => p.def.power === 'sentry' || p.def.power === 'mimic') || hasNearby(c.to, 0, (p) => p.def.power === 'lure')
          || (R() < 0.5 ? hasNearby(c.to, 2, (p) => p.def.power === 'cache') : null);
        if (mobber) {
          ev('mob', { tile: c.to, pair: mobber, cat: c });
          if (!sim.toldMob) { sim.toldMob = true; note(`${mobber.def.name} drove a cat off.`, 'good', c.to); }
          sendHome(c, 1.2);
          continue;
        }
        for (const p of pairsAt[c.to].slice()) {
          if (!LOW_NESTS.has(p.slot) || !(p.eggs || p.chicks)) continue;
          if (R() < 0.55 * (terr[c.to] === T.SCRUB ? 0.5 : 1)) failNest(p, 'cat');
        }
        c.ph = 2; c.t0 = sim.t; c.t1 = sim.t + 2.5;
      } else if (c.ph === 2) {
        if (sim.t >= c.t1 || inAlarm(c.tile)) sendHome(c, 0.5 + R() * 0.6);
      } else if (c.ph === 3) {
        if (sim.t >= c.t1) { c.ph = 0; c.tile = c.home; }
      }
    }
  }
  function sendHome(c, days) {
    c.from = c.ph === 1 ? c.to : c.tile; c.fromFrac = c.ph === 1 ? Math.min(1, (sim.t - c.t0) / Math.max(0.01, c.t1 - c.t0)) : 1;
    c.ph = 3; c.t0 = sim.t; c.t1 = sim.t + 1.2 * dist(c.home, c.from) + 0.4; c.next = c.t1 + days * DAY;
  }

  // ---------- land works ----------
  function toolCheck(id, i) {
    const tool = TOOL[id];
    if (!tool || i < 0) return { ok: false, why: '' };
    const t = terr[i];
    let cost = tool.cost;
    const natives = pairsAt[i].filter((p) => !p.def.invader);
    const fail = (why) => ({ ok: false, why, cost });
    if (work[i]) return fail('Work is already under way here.');
    if (fire[i] > sim.t) return fail('It is burning.');
    switch (id) {
      case 'sow': if (t !== T.BARE) return fail('Sow on bare ground.'); break;
      case 'thicket': if (t !== T.BARE && t !== T.MEADOW) return fail('Plant thicket on bare ground or meadow.'); break;
      case 'grove':
        if (t !== T.BARE && t !== T.MEADOW && t !== T.SCRUB) return fail('Plant woods on bare ground, meadow or thicket.');
        if (land.trees === 'none') return fail('No trees grow here. The ground stays open.');
        if (land.trees === 'wet' && !wetAdj[i] && !NB[i].some((j) => terr[j] === T.MARSH)) return fail('Trees grow here only beside water.');
        break;
      case 'flood':
        if (t === T.MARSH) { if (!NB[i].some((j) => isWet(terr[j]))) return fail('It has to touch water or marsh.'); break; }
        if (t !== T.BARE && t !== T.MEADOW && t !== T.SCRUB) return fail('Flood bare ground, meadow or thicket, or deepen a marsh.');
        if (!NB[i].some((j) => isWet(terr[j]))) return fail('It has to touch water or marsh.');
        break;
      case 'burn': if (t !== T.MEADOW && t !== T.SCRUB) return fail('Only meadow and thicket burn.'); break;
      case 'boxS': if (isSprawl(t) || t === T.WATER) return fail('Put a box on wild, dry ground or in marsh.'); if (boxS[i] >= 2) return fail('Two boxes is the most a hex will hold.'); break;
      case 'boxL': if (isSprawl(t) || t === T.WATER) return fail('Put a box on wild, dry ground or in marsh.'); if (boxL[i] >= 1) return fail('One big box to a hex.'); break;
      case 'platform': if (isSprawl(t)) return fail('Not on lawn or built ground.'); if (plat[i]) return fail('There is one here.'); if (isWood(t)) return fail('Platforms stand in the open or over water.'); break;
      case 'rewild':
        if (!isSprawl(t)) return fail('Only lawn and built ground can be taken up.');
        if (!NB[i].some((j) => !isSprawl(terr[j]))) return fail('It has to touch wild land. Work in from the edge.');
        cost = (t === T.PAVE ? tool.cost2 : tool.cost) + Math.floor(sim.stats.rewilded / 3);
        break;
      case 'easement': if (isSprawl(t)) return fail('Easements go on wild land.'); if (ease[i]) return fail('Already under easement.'); cost = tool.cost + sim.easements; break;
      case 'alarm': break;
    }
    if (natives.length && ['sow', 'thicket', 'grove', 'flood', 'burn'].includes(id)) return fail(`${natives[0].def.name} is nesting here.`);
    if (sim.song < cost) return { ok: false, why: `Takes ${cost} Song.`, cost, poor: true };
    return { ok: true, cost };
  }
  function act(id, i) {
    const c = toolCheck(id, i);
    if (!c.ok) return c;
    sim.song -= c.cost;
    const tool = TOOL[id], t = terr[i];
    const start = (to) => { work[i] = { kind: id, to, t0: sim.t, t1: sim.t + tool.days * DAY }; touch(); };
    switch (id) {
      case 'sow': start(T.MEADOW); break;
      case 'thicket': start(T.SCRUB); break;
      case 'grove': start(T.WOOD); break;
      case 'flood': start(t === T.MARSH ? T.WATER : T.MARSH); break;
      case 'burn': ignite(i, 0); break;
      case 'boxS': boxS[i]++; touch(); break;
      case 'boxL': boxL[i]++; touch(); break;
      case 'platform': plat[i] = 1; touch(); break;
      case 'rewild': start(T.BARE); break;
      case 'easement': ease[i] = 1; sim.easements++; if (stake[i]) { stake[i] = 0; ev('stakePulled', { tile: i }); } touch(); break;
      case 'alarm': sim.alarms.push({ tile: i, until: sim.t + DAY }); break;
    }
    ev('act', { tool: id, tile: i, cost: c.cost });
    return c;
  }
  const burning = [];
  function ignite(i, gen) {
    fire[i] = sim.t + 3.2; burning.push({ i, gen, spread: false });
    for (const p of pairsAt[i].slice()) {
      if (p.eggs || p.chicks) failNest(p, 'fire');
    }
    ev('burn', { tile: i });
    touch();
  }
  function worksTick() {
    for (let i = 0; i < N; i++) {
      const w = work[i];
      if (!w || sim.t < w.t1) continue;
      work[i] = null;
      const was = terr[i];
      if (isSprawl(was)) sim.stats.rewilded++;
      setTerr(i, w.to);
      ev('workDone', { tile: i, kind: w.kind, to: w.to });
      for (const p of pairsAt[i].slice()) if (!siteStillOK(p)) relocate(p);
    }
    for (let k = burning.length - 1; k >= 0; k--) {
      const b = burning[k];
      if (!b.spread && sim.t >= fire[b.i] - 1.6) {
        b.spread = true;
        const se = season();
        let pr = [0.04, 0.34, 0.24, 0.02][se]; for (let g = 0; g < b.gen; g++) pr *= 0.6;
        if (sim.wx && sim.wx.kind === 'drought') pr += 0.3;
        if (b.gen < 4) for (const j of NB[b.i]) {
          if ((terr[j] === T.MEADOW || terr[j] === T.SCRUB) && fire[j] <= sim.t && !work[j] && sim.t - burnT[j] > 2 * DAY && R() < pr) ignite(j, b.gen + 1);
          else if (isWood(terr[j]) && cavS[j] < 3 && R() < 0.12) { cavS[j]++; ev('cavity', { tile: j, big: false, snag: true }); }
        }
      }
      if (sim.t >= fire[b.i]) {
        burning.splice(k, 1);
        fire[b.i] = 0; burnT[b.i] = sim.t;
        const was = terr[b.i];
        if (was === T.SCRUB || was === T.MEADOW) setTerr(b.i, T.MEADOW);
        food[b.i * NF + SEED] *= 0.3; food[b.i * NF + FRUIT] = 0; food[b.i * NF + INSECT] *= 0.3;
        for (const p of pairsAt[b.i].slice()) if (!siteStillOK(p)) relocate(p);
        ev('burned', { tile: b.i });
      }
    }
    if (sim.alarms.length) sim.alarms = sim.alarms.filter((a) => a.until > sim.t);
  }

  // ---------- goals and score ----------
  function chooseGoals() {
    // on a real place, leave out a goal the land or its birds cannot meet
    const holes = new Set(['cavS', 'cavL', 'excav', 'nook']);
    const can = (g) => land.classic || (g.id === 'winter' ? NATIVES.filter((s) => s.resident).length >= 8 : g.id === 'cavity' ? NATIVES.filter((s) => holes.has(s.nest)).length >= 5
      : g.id === 'wet' ? land.mix[0] + land.mix[1] >= 0.08 : true);
    const pool = GOAL_POOL.filter(can);
    for (let i = pool.length - 1; i > 0; i--) { const j = ri(i + 1); [pool[i], pool[j]] = [pool[j], pool[i]]; }
    // the first year's goal should be one a new player can read from the first dawn
    const easy = pool.findIndex((g) => g.id === 'voices' || g.id === 'fledge' || g.id === 'wet');
    if (easy > 0) [pool[0], pool[easy]] = [pool[easy], pool[0]];
    sim.goals = pool.slice(0, YEARS).map((g, y) => ({ id: g.id, year: y, need: g.need[y], text: g.text(g.need[y]), pts: 10 + y * 5, done: null }));
  }
  function goalProgress(g) {
    const ys = sim.yearStats;
    switch (g.id) {
      case 'voices': return ys.maxVoices;
      case 'fledge': return ys.fledged;
      case 'hold': return ys.held;
      case 'wet': { let n = 0; for (const p of sim.pairs) if (!p.def.invader && (isWet(terr[p.tile]) || NB[p.tile].some((j) => isWet(terr[j])))) n++; return Math.max(n, ys.maxWet || 0); }
      case 'cavity': { let n = 0; for (const p of sim.pairs) if (!p.def.invader && (p.slot === 'cavS' || p.slot === 'cavL' || p.slot === 'excav')) n++; return Math.max(n, ys.maxCav || 0); }
      case 'chorus': return Math.floor(ys.maxChorus);
      case 'rewild': return sim.stats.rewilded;
      case 'winter': { if (season() !== 3) return ys.wintered || 0; let n = 0; for (const p of sim.pairs) if (!p.def.invader && p.def.resident) n++; return n; }
    }
    return 0;
  }
  sim.goalProgress = goalProgress;
  function trackPeaks() {
    const ys = sim.yearStats; let wet = 0, cav = 0;
    for (const p of sim.pairs) {
      if (p.def.invader) continue;
      if (isWet(terr[p.tile]) || NB[p.tile].some((j) => isWet(terr[j]))) wet++;
      if (p.slot === 'cavS' || p.slot === 'cavL' || p.slot === 'excav') cav++;
    }
    ys.maxWet = Math.max(ys.maxWet || 0, wet); ys.maxCav = Math.max(ys.maxCav || 0, cav);
  }
  function closeYear(y) {
    const g = sim.goals[y];
    if (!g) return;
    let wintered = 0; for (const p of sim.pairs) if (!p.def.invader && p.def.resident) wintered++;
    sim.yearStats.wintered = wintered;
    const got = goalProgress(g);
    g.got = got; g.done = got >= g.need;
    if (g.done) { sim.score += g.pts; sim.goalPts += g.pts; sim.song += 6; }
    ev('yearEnd', { year: y, goal: g, stats: Object.assign({}, sim.yearStats), wintered, wild: wildCount() });
    note(g.done ? `Year ${y + 1} goal met: ${g.text}. +${g.pts}.` : `Year ${y + 1} goal missed: ${g.text} (${got} of ${g.need}).`, g.done ? 'good' : 'info');
  }
  const wildCount = () => { let n = 0; for (let i = 0; i < N; i++) if (!isSprawl(terr[i])) n++; return n; };
  sim.wildCount = wildCount;
  const newYearStats = () => ({ fledged: 0, held: 0, maxChorus: 0, maxVoices: 0, maxWet: 0, maxCav: 0, wintered: 0 });

  function finish() {
    const ch = sim.lastChorus;
    const present = new Set(), rare = new Set();
    for (const p of sim.pairs) if (!p.def.invader) { present.add(p.sp); if (p.def.rare) rare.add(p.sp); }
    const parts = {
      fledged: sim.fledgePts,
      goals: sim.goalPts,
      held: sim.stats.held * 3,
      voices: ch.voices * 2,
      species: Math.min(present.size, 30) * 6 + Math.max(0, present.size - 30) * 2, // a real list runs past a hundred
      rare: rare.size * 10,
    };
    const total = Object.values(parts).reduce((a, b) => a + b, 0);
    let rank = RANKS[0][1];
    for (const [min, name] of RANKS) if (total >= min) rank = name;
    sim.final = { parts, total, rank, voices: ch.voices, species: present.size, chorus: ch.total, wild: wildCount(), fledged: sim.stats.fledged, pairs: sim.pairs.filter((p) => !p.def.invader).length, lost: sim.stats.lost, seed };
    sim.score = total;
    sim.over = true;
    ev('over', sim.final);
  }

  // ---------- the clock ----------
  let lastDay = -1, lastSeason = -1, lastYear = -1, secAcc = 0, departed = -1, departedYear = -1;
  function onDay(d) {
    const se = season(), yr = year();
    if (!CAL && d === YEARS * DAYS_PER_YEAR) {
      closeYear(YEARS - 1);
      sim.finalPhase = true;
      sim.yearStats = newYearStats();
      sim.offers.length = 0; sim.wx = null; sim.wxNext = null;
      for (let i = 0; i < N; i++) stake[i] = 0;
      note('The fifth spring. Listen to who comes back.', 'good');
      ev('season', { season: 0, year: YEARS, final: true });
      springReturn(true);
      startChorus();
      snapshot(d);
      return;
    }
    if (yr !== lastYear) {
      if (lastYear >= 0) closeYear(lastYear);
      lastYear = yr;
      sim.yearStats = newYearStats();
      if (yr > 0) springReturn(false);
      ev('year', { year: yr, goal: sim.goals[yr] });
    }
    if (se !== lastSeason) {
      lastSeason = se;
      ev('season', { season: se, year: yr });
      if (se === 3) winterGuests(d); else if (se === 0) sim.wintering = [];
      seasonPowers(se);
      scheduleWeather(se);
      if (CAL ? d > 0 : !(yr === 0 && se === 0)) { buildOut(); placeStakes(STAKES_PER_SEASON[Math.min(yr, STAKES_PER_SEASON.length - 1)] + (se === 3 ? 1 : 0)); }
      else placeCats();
      if ((se === 0 || se === 1) && !(yr === 0 && se === 0)) invaders();
      touch();
    } else if (CAL && se === 3) winterGuests(d, false);
    startChorus();
    trackPeaks();
    snapshot(d);
  }
  function snapshot(d) {
    const ps = new Uint16Array(sim.pairs.length * 2);
    let k = 0, young = 0;
    for (const p of sim.pairs) { ps[k++] = p.tile; ps[k++] = p.def.idx; young += p.fledgedYear; }
    sim.history.push({ day: d, terr: terr.slice(), pairs: ps, song: sim.song, fledged: sim.stats.fledged, young });
  }

  function tick(dt) {
    sim.t += dt;
    const d = dayIdx();
    if (d !== lastDay) { lastDay = d; onDay(d); if (sim.over) return; }
    secAcc += dt;
    if (secAcc >= 1) { produce(secAcc); secAcc = 0; worksTick(); stakesTick(); weatherTick(); offersTick(); catsTick(); arrivalsTick(); if (sanctDirty) refreshSanct(); }
    chorusTick();
    if (sim.over) return;
    // they leave late in autumn (classic), or on the real calendar about October 1 (the game's choice)
    if (CAL ? season() === 2 && yearDay() >= 7 && departedYear !== year() : season() === 2 && d % DAYS_PER_YEAR === 8 && tod() >= 0.74 && departed !== d) { departed = d; departedYear = year(); departures(); }
    const ps = sim.pairs;
    for (let i = ps.length - 1; i >= 0; i--) if (i < ps.length) updatePair(ps[i], dt);
  }

  sim.ticks = 0; // ticks run since the first day began: the clock a replayed land is kept by (js/land.js)
  sim.step = (dt) => {
    if (sim.over) return;
    sim.acc += dt;
    let n = 0;
    while (sim.acc >= STEP && n++ < 400) { sim.acc -= STEP; tick(STEP); sim.ticks++; if (sim.over) break; }
  };
  // run exactly up to tick n (no faster than the classic step, but without a cap: catching up a land runs many days)
  sim.runTo = (n) => { while (sim.ticks < n && !sim.over) { tick(STEP); sim.ticks++; } };

  Object.assign(sim, { canNest, validSites, bestSite, siteScore, call, act, toolCheck, offerCost, reqOK, songBase, guardOf, capOf, prodMult });
  sim.limits = (p) => (p.limit >= 0 ? FOODS[p.limit] : null);

  // ---------- handing the land on ----------
  // Everything the land is at this moment, for another version of the game to go on from (js/land.js). What the place
  // itself gives (its ground, its lists of birds) is not in it: that comes from whichever version takes the land up.
  const GIVEN = new Set(['seed', 'land', 'guests', 'calendar', 'cowbirds', 'events']);
  const allBirds = () => [...SPECIES, ...(sim.guests ? [...sim.guests.winter, ...sim.guests.passing] : [])];
  sim.snapshot = () => {
    const state = {}; for (const k of Object.keys(sim)) if (typeof sim[k] !== 'function' && !GIVEN.has(k)) state[k] = sim[k];
    const birds = allBirds();
    return {
      ids: birds.map((d) => [d.id, d.sci]), order: SPECIES.map((d) => d.sci),
      data: pack({ state, own: { R: R.at(), GR: GR.at(), burning, told, sanctDirty, lastDay, lastSeason, lastYear, secAcc, departed, departedYear } }, new Map(birds.map((d) => [d, d.sci]))),
    };
  };
  function restore(snap) {
    const birds = new Map(allBirds().map((d) => [d.sci, d]));
    const { state, own } = unpack(snap.data, birds, new Map(snap.ids.map(([id, sci]) => [id, birds.has(sci) ? birds.get(sci).id : null])));
    const fresh = sim.stats.bySp;
    for (const [k, v] of Object.entries(state)) {
      if (ArrayBuffer.isView(v)) sim[k].set(v); else if (k === 'pairsAt' || k === 'work') v.forEach((x, i) => { sim[k][i] = x; }); else sim[k] = v;
    }
    for (const id of Object.keys(fresh)) if (!sim.stats.bySp[id]) sim.stats.bySp[id] = fresh[id]; // birds new to this version
    // the days played back hold each pair as (hex, place in the list of birds)
    const now = snap.order.map((sci) => (birds.has(sci) ? SPECIES.indexOf(birds.get(sci)) : -1));
    for (const h of sim.history) { const ps = []; for (let i = 0; i < h.pairs.length; i += 2) if (now[h.pairs[i + 1]] >= 0) ps.push(h.pairs[i], now[h.pairs[i + 1]]); h.pairs = Uint16Array.from(ps); }
    R.go(own.R); GR.go(own.GR);
    burning.length = 0; burning.push(...own.burning);
    told.clear(); for (const [k, v] of own.told) told.set(k, v);
    ({ sanctDirty, lastDay, lastSeason, lastYear, secAcc, departed, departedYear } = own);
    siteCache.clear();
  }

  // ---------- begin ----------
  genLand();
  chooseGoals();
  sim.yearStats = newYearStats();
  if (!(land.classic && SP.noca && SP.cawr)) {
    // two pairs already here: the commonest birds that stay the year and have somewhere to nest (any bird, where none stays)
    const ready = NATIVES.filter((s) => !s.minYear && validSites(s).length).sort((a, b) => (a.cost - b.cost) || (b.rarity - a.rarity) || (a.name < b.name ? -1 : 1));
    const stay = ready.filter((s) => s.resident), first = stay[0] || ready[0], second = (stay[1] || ready.find((s) => s !== first));
    for (const d of [first, second]) { if (!d) continue; const i = bestSite(d); if (i >= 0) settle(d, i, { from: 'start' }); }
    sim.tutorialOffers = ready.filter((s) => s !== first && s !== second && (s.resident || true)).slice(0, 3).map((s) => s.id);
    for (const p of sim.pairs) { p.st = 'idle'; for (const g of p.ad) g.ph = 0; }
  } else {
    const scrub = []; for (let i = 0; i < N; i++) if (terr[i] === T.SCRUB) scrub.push(i);
    scrub.sort((a, b) => cx(b) - cx(a));
    const east = scrub.slice(0, Math.max(3, scrub.length >> 1));
    const a = east.length ? east[ri(east.length)] : bestSite(SP.noca);
    const p1 = a >= 0 ? settle(SP.noca, a, { from: 'start' }) : null;
    let b = -1, bd = 99;
    for (const i of validSites(SP.cawr)) { if (p1 && (i === p1.tile || cx(i) >= cx(p1.tile))) continue; const dd = p1 ? dist(i, p1.tile) : 0; if (dd < bd) { bd = dd; b = i; } }
    if (b < 0) b = bestSite(SP.cawr);
    if (b >= 0) settle(SP.cawr, b, { from: 'start' });
    for (const p of sim.pairs) { p.st = 'idle'; for (const g of p.ad) g.ph = 0; }
  }
  if (opts.from) restore(opts.from);
  sim.events.length = 0;
  return sim;
}

export { STEP, SWEEP, DUSK, NIGHT, T_BUILD, T_INCUBATE, T_NESTLING };
