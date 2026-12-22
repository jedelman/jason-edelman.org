// A land kept on the real calendar (ATPROTO.md). A land is a place, a seed, a first day and the list of what its
// keeper did; no state is stored. Opening it replays the sim from the first day to now, so the same land comes out in
// every browser, and the record can live in the keeper's own atproto repo.
import { createSim, STEP } from './sim.js';
import { DAY } from './data.js';
import { enter, placeAt, nearestPlace, placeLabel } from './atlas.js';
import { localDate, dayNumber, dateOf, dayStart, CHORUS_MS } from './sun.js';

export const ENGINE = 'dc-1';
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
export const dayTick = (n) => Math.floor(n / TICKS_PER_DAY) * TICKS_PER_DAY;

// A new land where a place is, begun on the day that has most recently begun there.
export function newLand(lat, lon, now = Date.now(), seed = (Math.random() * 4294967295) >>> 0) {
  const cell = cellOf(lat, lon), mid = middle(cell);
  let date = localDate(now, mid.lon);
  if (dayStart(date, mid.lat, mid.lon) > now) date = dateOf(dayNumber(date) - 1);
  return { world: WORLD, cell, seed, firstDay: date, engine: ENGINE, actions: [], createdAt: new Date(now).toISOString() };
}

// Open a land: its place, a sim, and every action replayed, up to tick `until` (default: now). onProgress(done, of)
// is called between days, and the function yields to the page every so often, so a long catch-up does not freeze it.
export async function openLand(land, { until, onProgress, onEvents } = {}) {
  const mid = middle(land.cell);
  const near = await nearestPlace(mid.lat, mid.lon);
  const place = await placeAt(mid.lat, mid.lon, near ? `Near ${placeLabel(near)}` : undefined);
  if (!place) throw new Error('No land is mapped at that place.');
  const sim = createSim({ seed: land.seed, ...enter(place), calendar: { first: dayNumber(land.firstDay), lat: mid.lat, lon: mid.lon } });
  const end = until ?? tickAt(land, Date.now());
  const acts = land.actions.slice().sort((a, b) => a.t - b.t);
  let i = 0, lastYield = performance.now();
  const runTo = async (n) => {
    while (sim.ticks < n) {
      sim.runTo(Math.min(n, sim.ticks + TICKS_PER_DAY));
      if (onEvents) onEvents(sim.events);
      sim.events.length = 0;
      if (performance.now() - lastYield > 40) { onProgress && onProgress(sim.ticks, end); await new Promise((r) => setTimeout(r, 0)); lastYield = performance.now(); }
    }
  };
  for (; i < acts.length && acts[i].t <= end; i++) { await runTo(acts[i].t); apply(sim, acts[i]); }
  await runTo(end);
  if (onEvents) onEvents(sim.events);
  sim.events.length = 0; sim.notes && (sim.notes.length = 0);
  return { sim, place };
}

// What a keeper can do, the same live and in a replay.
export function apply(sim, a) {
  if (a.kind === 'call') return sim.call(+a.what, a.tile);
  if (a.kind === 'tool') return sim.act(a.what, a.tile);
  return { ok: false, why: 'Not something a keeper does.' };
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
