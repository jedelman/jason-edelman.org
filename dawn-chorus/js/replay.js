// The way into the rules that grow a land. This file, the sim and the data they read are the "engine" (pin.mjs lists
// them), and a land names the engine it grew under by its git commit (js/engine.js). When the engine changes, the old
// one is kept whole in engines/<commit>/, so keep this function's shape: every later version of the game calls it.
import { createSim, STEP } from './sim.js';
import { DAY } from './data.js';
import { enter, placeAt } from './atlas.js';

const TICKS_PER_DAY = Math.round(DAY / STEP);

// Play a land from its first day, or from `snap` (another engine's sim.snapshot()), up to tick `until`.
// o: { seed, first (the first day's day number), lat, lon, label, snap, acts: [{ t, kind, what, tile }] in order, until,
//      onEvents(events), onProgress(tick) }
// Returns { sim, place, run }, where run(n) plays on to tick n and still puts in any act written for a later tick.
export async function replay(o) {
  const place = await placeAt(o.lat, o.lon, o.label);
  if (!place) throw new Error('No land is mapped at that place.');
  const sim = createSim({ seed: o.seed, ...enter(place), calendar: { first: o.first, lat: o.lat, lon: o.lon }, from: o.snap || null });
  const acts = o.acts;
  let i = 0;
  const run = (n) => {
    for (; i < acts.length && acts[i].t <= n; i++) { sim.runTo(acts[i].t); apply(sim, acts[i]); }
    sim.runTo(n);
  };
  let rest = performance.now();
  while (sim.ticks < o.until && !sim.over) {
    run(Math.min(o.until, sim.ticks + TICKS_PER_DAY));
    if (o.onEvents) o.onEvents(sim.events);
    sim.events.length = 0;
    if (performance.now() - rest > 40) { if (o.onProgress) o.onProgress(sim.ticks); await new Promise((r) => setTimeout(r, 0)); rest = performance.now(); }
  }
  run(o.until);
  if (o.onEvents) o.onEvents(sim.events);
  sim.events.length = 0; sim.notes.length = 0;
  return { sim, place, run };
}

// What a keeper can do, the same live and in a replay.
export function apply(sim, a) {
  if (a.kind === 'call') return sim.call(+a.what, a.tile);
  if (a.kind === 'tool') return sim.act(a.what, a.tile);
  return { ok: false, why: 'Not something a keeper does.' };
}
