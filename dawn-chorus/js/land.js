// A land kept on the real calendar (ATPROTO.md). A land is a place, a seed, a first day and the list of what its
// keeper did; no state is stored. Opening it replays the sim from the first day to now, so the same land comes out in
// every browser, and the record can live in the keeper's own atproto repo. It also names the rules it grew under, as
// git commits, so that the past replays as it happened after the game has changed.
import { STEP } from './sim.js';
import { apply } from './replay.js';
import { ENGINE, engineId, loadEngine } from './engine.js';
import { DAY } from './data.js';
import { placeAt, nearestPlace, placeLabel } from './atlas.js';
import { localDate, dayNumber, dateOf, dayStart, CHORUS_MS } from './sun.js';

export { ENGINE };
export const WORLD = 'https://jason-edelman.org/dawn-chorus/';
const KEY = 'dawnchorus.land';
const TICKS_PER_DAY = Math.round(DAY / STEP);
const SWEEP_TICKS = Math.round(0.2 * TICKS_PER_DAY); // the dawn line's crossing (sim.js SWEEP)

// the quarter-degree square a point lies in, and its middle
export const cellOf = (lat, lon) => ({ lat4: Math.floor(lat * 4), lon4: Math.floor(lon * 4) });
export const middle = (cell) => ({ lat: (cell.lat4 + 0.5) / 4, lon: (cell.lon4 + 0.5) / 4 });

// The real moment tick n happens on a land. A sim day runs from one dayStart to the next: its first fifth (the dawn
// line's crossing) takes CHORUS_MS of real time, the rest of the day the rest of the time to the next day's start.
function dayBounds(land, k) {
  const { lat, lon } = middle(land.cell), first = dayNumber(land.firstDay);
  return [dayStart(dateOf(first + k), lat, lon), dayStart(dateOf(first + k + 1), lat, lon)];
}
export function msAt(land, n) {
  const k = Math.floor(n / TICKS_PER_DAY), f = n - k * TICKS_PER_DAY, [a, b] = dayBounds(land, k);
  return f <= SWEEP_TICKS ? a + (f / SWEEP_TICKS) * CHORUS_MS : a + CHORUS_MS + ((f - SWEEP_TICKS) / (TICKS_PER_DAY - SWEEP_TICKS)) * (b - a - CHORUS_MS);
}
// The tick a real moment falls in (the last tick at or before it).
export function tickAt(land, ms) {
  const { lon } = middle(land.cell), first = dayNumber(land.firstDay);
  let k = dayNumber(localDate(ms, lon)) - first + 1;
  let [a, b] = dayBounds(land, k);
  while (ms < a && k > -1) { k--; [a, b] = dayBounds(land, k); }
  if (k < 0) return 0;
  const f = ms - a < CHORUS_MS ? ((ms - a) / CHORUS_MS) * SWEEP_TICKS : SWEEP_TICKS + ((ms - a - CHORUS_MS) / (b - a - CHORUS_MS)) * (TICKS_PER_DAY - SWEEP_TICKS);
  return k * TICKS_PER_DAY + Math.min(TICKS_PER_DAY - 1, Math.floor(f));
}
// Where to open a land so that its keeper can watch this morning through: the start of today. But a version of the game
// that is new to the land takes it up only after everything its keeper has seen or done.
export function openAt(land, live) {
  const last = pinsOf(land).at(-1), day = dayTick(live);
  if (last.commit === ENGINE) return Math.min(live, Math.max(day, last.t));
  return Math.min(live, Math.max(day, last.t + 1, (land.seen || 0) + 1, ...land.actions.map((a) => a.t + 1)));
}
export const dayTick = (n) => dayOf(n) * TICKS_PER_DAY;
export const dayOf = (n) => Math.floor(n / TICKS_PER_DAY);

// A new land where a place is, begun on the day that has most recently begun there.
export function newLand(lat, lon, now = Date.now(), seed = (Math.random() * 4294967295) >>> 0) {
  const cell = cellOf(lat, lon), mid = middle(cell);
  let date = localDate(now, mid.lon);
  if (dayStart(date, mid.lat, mid.lon) > now) date = dateOf(dayNumber(date) - 1);
  return { world: WORLD, cell, seed, firstDay: date, engine: ENGINE, pins: [], actions: [], createdAt: new Date(now).toISOString() };
}

// Open a land: grow it from its first day to tick `until` (default: now), each stretch under the engine it was pinned to,
// and hand it from one engine to the next as it stood. If the land's last pin is not this version of the game, this
// version takes it up at `until`, and that comes back as `moved`: { t, commit }, for its keeper to write down. So a
// change to the game never changes what has already happened on a land.
// Returns { sim, place, run, moved }; run(n) plays on to tick n.
export async function openLand(land, { until, onProgress, onEvents } = {}) {
  const { lat, lon } = middle(land.cell), end = until ?? tickAt(land, Date.now());
  const near = await nearestPlace(lat, lon), label = near ? `Near ${placeLabel(near)}` : undefined;
  const spans = pinsOf(land).filter((p, i) => i === 0 || p.t <= end);
  const moved = pinsOf(land).at(-1).commit !== ENGINE ? { t: end, commit: ENGINE } : null;
  if (spans.at(-1).commit !== ENGINE) spans.push({ t: end, commit: ENGINE });
  const acts = land.actions.slice().sort((a, b) => a.t - b.t);
  const o = { seed: land.seed, first: dayNumber(land.firstDay), lat, lon, label, onProgress: onProgress && ((n) => onProgress(n, end)) };
  let snap = null, now = null;
  for (let i = 0; i < spans.length; i++) {
    const last = i === spans.length - 1, from = spans[i].t, to = last ? end : spans[i + 1].t;
    if (!last && to <= from) continue;
    // an act on the very tick of a handover was done under the older engine
    const mine = acts.filter((a) => (i === 0 || a.t > from) && (last || a.t <= to));
    const engine = await loadEngine(spans[i].commit);
    let tell = onEvents;
    if (onEvents && spans[i].commit !== ENGINE) { now = now || birdsOf(await placeAt(lat, lon, label)); tell = (evs) => onEvents(evs.map((e) => inOurBirds(e, now)).filter(Boolean)); }
    const got = await engine.replay({ ...o, snap, acts: mine, until: to, onEvents: tell });
    if (last) return { ...got, moved };
    snap = got.sim.snapshot();
  }
}
// The engines a land has grown under, in order: the one it began with, then each that took it up, and when.
export const pinsOf = (land) => [{ t: 0, commit: engineId(land.engine) }, ...(land.pins || [])];
// An earlier engine's events speak of its own copies of the birds; the field guide wants this version's.
const birdsOf = (pl) => new Map([...pl.passing, ...pl.winter, ...pl.invaders, ...pl.species].map((d) => [d.sci, d]));
function inOurBirds(e, birds) {
  const one = (x) => ({ ...x, def: birds.get(x.def.sci) }), out = { ...e };
  if (e.defs) out.defs = e.defs.map((d) => birds.get(d.sci)).filter(Boolean);
  for (const k of ['offer', 'pair']) if (e[k] && e[k].def) { out[k] = one(e[k]); if (!out[k].def) return null; }
  return out;
}

// Do it live, and write it down if it worked.
export function act(land, sim, a) {
  const res = apply(sim, a);
  if (res && res.ok) { land.actions.push({ t: sim.ticks, ...a }); land.updatedAt = new Date().toISOString(); save(land); }
  return res;
}

export function load() {
  try { const s = localStorage.getItem(KEY); return s ? JSON.parse(s) : null; } catch (e) { return null; }
}
export function save(land) {
  try { localStorage.setItem(KEY, JSON.stringify(land)); } catch (e) { /* storage may be unavailable */ }
}
export function forget() {
  try { localStorage.removeItem(KEY); } catch (e) { /* storage may be unavailable */ }
}
