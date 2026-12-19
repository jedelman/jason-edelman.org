// Headless players. node test/bot.mjs [policy] [seed] [-v] [--at lat,lon]
// Policies: idle, caller, steward (acts every second), human (one action every 5 s), casual (one every 10 s).
import { createSim } from '../js/sim.js';
import { N, NB, within, dist } from '../js/hex.js';
import { T, isSprawl, isWet, isWood, DAY, NATIVES, TOOL, SEASONS, NF } from '../js/data.js';

export function play(policy, seed, verbose, opts = {}) {
  const sim = createSim({ seed, ...opts });
  const boxBird = NATIVES.find((d) => d.nest === 'cavS');
  const hist = [];
  let lastYear = -1, guard = 0;
  const count = (t) => { let n = 0; for (let i = 0; i < N; i++) if (sim.terr[i] === t) n++; return n; };
  const tiles = (fn) => { const a = []; for (let i = 0; i < N; i++) if (fn(i)) a.push(i); return a; };
  const rnd = (a) => a[(Math.random() * a.length) | 0];
  let sec = 0, budget = 0;
  const pace = policy === 'human' ? 5 : policy === 'casual' ? 10 : 0;
  const call = (...a) => { if (pace && budget < 1) return { ok: false }; const r = sim.call(...a); if (r.ok) budget -= 1; return r; };
  const act = (...a) => { if (pace && budget < 1) return { ok: false }; const r = sim.act(...a); if (r.ok) budget -= 1; return r; };
  while (!sim.over && guard++ < 2e6) {
    sim.step(0.5);
    for (const e of sim.events) {
      if (verbose && e.type === 'note') console.log(`  [y${sim.year() + 1} ${SEASONS[sim.season()]} d${sim.dayIdx()}] ${e.text}`);
      if (e.type === 'yearEnd') hist.push({ year: e.year + 1, song: Math.floor(sim.song), score: sim.score, pairs: sim.pairs.filter((p) => !p.def.invader).length, inv: sim.pairs.filter((p) => p.def.invader).length, sp: new Set(sim.pairs.filter((p) => !p.def.invader).map((p) => p.sp)).size, fledged: e.stats.fledged, chorus: Math.round(e.stats.maxChorus), wild: e.wild, goal: e.goal.done });
    }
    sim.events.length = 0;
    if (++sec % 2) continue;
    if (pace) budget = Math.min(2, budget + 1 / pace);
    if (policy === 'idle') continue;
    // greedy: take every flock the land can hold
    for (const o of sim.offers.slice()) {
      const cost = sim.offerCost(o.def);
      if (sim.song < cost) continue;
      if (sim.stats.bySp[o.def.id].pairs >= 3 && sim.song < 25) continue;
      const sites = sim.validSites(o.def);
      if (!sites.length) continue;
      const staked = sites.filter((i) => sim.stake[i]);
      call(o.id, staked.length ? staked[0] : -1);
    }
    if (policy === 'caller') continue;
    // steward: also works the land
    const s = sim.song;
    const staked = tiles((i) => sim.stake[i] > 0 && !sim.pairsAt[i].some((p) => !p.def.invader));
    if (staked.length && s >= TOOL.easement.cost + sim.easements + 6 && sim.stake[staked[0]] - sim.t < 12) act('easement', staked[0]);
    if (s >= 9) {
      const freeBox = boxBird ? tiles((i) => sim.boxS[i] > 0 && sim.canNest(boxBird, i)).length : 1;
      if (freeBox < 1) {
        const spots = tiles((i) => sim.terr[i] === T.MEADOW && sim.boxS[i] === 0 && !sim.reqOK('nearPave2', i));
        if (spots.length) act('boxS', rnd(spots));
      }
    }
    if (s >= 14 && count(T.MARSH) < 22) { const sp = tiles((i) => sim.toolCheck('flood', i).ok && sim.terr[i] !== T.MARSH); if (sp.length) act('flood', rnd(sp)); }
    if (s >= 14) { const sp = tiles((i) => sim.terr[i] === T.BARE && sim.toolCheck('thicket', i).ok); if (sp.length && count(T.SCRUB) < 60) act('thicket', rnd(sp)); }
    if (s >= 18 && !tiles((i) => sim.boxL[i]).length) { const sp = tiles((i) => sim.toolCheck('boxL', i).ok && sim.reqOK('nearWater2', i) && !isWet(sim.terr[i])); if (sp.length) act('boxL', rnd(sp)); }
    if (s >= 20 && tiles((i) => sim.plat[i]).length < 2) { const sp = tiles((i) => sim.terr[i] === T.WATER && sim.toolCheck('platform', i).ok); if (sp.length) act('platform', rnd(sp)); }
    if (s >= 16 && sim.season() === 3 && sim.tod() < 0.1) { const sp = tiles((i) => sim.terr[i] === T.MEADOW && sim.toolCheck('burn', i).ok && sim.t - sim.burnT[i] > 20 * DAY); if (sp.length) act('burn', rnd(sp)); }
    if (s >= 40) { const sp = tiles((i) => sim.terr[i] === T.LAWN && sim.toolCheck('rewild', i).ok); if (sp.length) act('rewild', rnd(sp)); }
    if (s >= 30) { const sp = tiles((i) => sim.terr[i] === T.SCRUB && sim.toolCheck('grove', i).ok && NB[i].filter((j) => isWood(sim.terr[j])).length >= 3); if (sp.length) act('grove', rnd(sp)); }
  }
  return { sim, hist };
}

if (process.argv[1].endsWith('bot.mjs')) {
  const policy = process.argv[2] || 'steward', seed = +(process.argv[3] || 1), verbose = process.argv.includes('-v');
  const t0 = Date.now();
  let opts = {};
  const at = process.argv.indexOf('--at');
  if (at > 0) {
    const { placeAt, enter } = await import('../js/atlas.js');
    const [lat, lon] = process.argv[at + 1].split(',').map(Number);
    const place = await placeAt(lat, lon);
    console.log(place.eco.name, '|', place.eco.l1name, '|', place.species.length, 'birds');
    opts = enter(place);
  }
  const { sim, hist } = play(policy, seed, verbose, opts);
  console.table(hist);
  console.log(policy, 'seed', seed, 'final', JSON.stringify(sim.final), 'ms', Date.now() - t0);
  const st = sim.stats; console.log(`eggs ${st.eggs} fledged ${st.fledged} (${(100 * st.fledged / st.eggs).toFixed(0)}%) starved ${st.starved} raids ${st.raids} nests ${st.nests} lostPairs ${st.lost} held ${st.held} rewilded ${st.rewilded} called ${st.called}`);
  const by = Object.entries(sim.stats.bySp).filter(([, v]) => v.ever).map(([k, v]) => `${k}:${v.pairs}p/${v.fledged}f`).join(' ');
  console.log(by);
}
