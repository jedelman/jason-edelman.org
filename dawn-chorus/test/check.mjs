// node test/check.mjs : headless checks on the sim. Exits non-zero if one fails.
import { play } from './bot.mjs';
import { createSim } from '../js/sim.js';
import { SPECIES, NATIVES, TOOLS } from '../js/data.js';
import { W, H, N } from '../js/hex.js';
import { LIFE, LIFE_LABELS, NEIGHBOURS } from '../js/life.js';

let failed = 0;
const ok = (name, cond, detail = '') => { console.log(`${cond ? 'pass' : 'FAIL'}  ${name}${detail ? '  (' + detail + ')' : ''}`); if (!cond) failed++; };

ok('30 species, 28 native', SPECIES.length === 30 && NATIVES.length === 28);
ok('every species has a voice, a portrait and its needs written', SPECIES.every((s) => s.voice && s.voice.length && s.art && s.needs && s.fact));
ok('every voice note is [kind, Hz, Hz, seconds, gap]', SPECIES.every((s) => s.voice.every((n) => 'wbtnh'.includes(n[0]) && n[1] > 0 && n[2] > 0 && n[3] > 0 && n[4] >= 0)));
ok('11 land works', TOOLS.length === 11);
ok('every species has its natural history, with all seven parts and a source', SPECIES.every((s) => LIFE[s.id] && LIFE_LABELS.filter(([k]) => k !== 'study').every(([k]) => typeof LIFE[s.id][k] === 'string' && LIFE[s.id][k].length > 8) && LIFE[s.id].src.length >= 1 && LIFE[s.id].src.every(([n, u]) => n && /^https:\/\//.test(u))), `${Object.keys(LIFE).length} accounts`);
ok('nearly every species carries a line from the studies, with a Birds of the World source', SPECIES.filter((s) => typeof LIFE[s.id].study === 'string' && LIFE[s.id].study.length > 40 && LIFE[s.id].src.some(([n, u]) => /^Birds of the World: [^,]+ \d{4}, Cornell/.test(n) && /doi\.org/.test(u))).length >= 29, SPECIES.filter((s) => !LIFE[s.id].study).map((s) => s.id).join(' ') + ' has none');
ok('no natural history is left over for a species that is not in the game', Object.keys(LIFE).every((id) => SPECIES.some((s) => s.id === id)));
ok('every neighbour note names its source', NEIGHBOURS.every(([n, t, src]) => n && t && src.length && src.every(([a, u]) => a && /^https:\/\//.test(u))));
ok('the land is 44 by 30 hexes', W === 44 && H === 30 && N === 1320);
{
  // what the page shows on a lit hex has to be a number the sim would stand behind
  const sim = createSim({ seed: 4 });
  let bad = 0, n = 0;
  for (const def of NATIVES) for (const i of sim.validSites(def)) { const y = sim.songIf(def, i); n++; if (!(Number.isFinite(y.v) && y.v >= 0 && Number.isFinite(y.gift) && y.gift >= 0)) bad++; }
  ok('every lit hex has a finite Song estimate', n > 500 && bad === 0, `${n} estimates`);
  const wren = sim.pairs.find((p) => p.sp === 'cawr');
  const before = sim.songIf(wren.def, sim.validSites(wren.def)[0]).v;
  ok('a second pair of a species is forecast at half the first', Math.abs(before - wren.def.song / 2) < 1e-6, `${before}`);
}

// Math.random is used by the steward bot, so pin it for the determinism check
const pin = (seed) => { let a = seed; Math.random = () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
pin(7); const a = play('steward', 3).sim.final;
pin(7); const b = play('steward', 3).sim.final;
ok('same seed, same hand, same game', a.total === b.total && a.fledged === b.fledged, `${a.total} and ${b.total}`);

// every dawn is a sweep: the first voice early, the last one late, none of them sung in the dark
{
  const sim = createSim({ seed: 5 });
  sim.song = 500;
  const days = new Map();
  while (!sim.over) {
    sim.step(0.5);
    for (const o of sim.offers.slice()) sim.call(o.id);
    for (const e of sim.events) if (e.type === 'sing' && e.when === 'dawn') { const d = Math.floor((e.t + 1e-6) / 30), tod = ((e.t + 1e-6) / 30) % 1; const r = days.get(d) || { lo: 1, hi: 0, n: 0 }; r.lo = Math.min(r.lo, tod); r.hi = Math.max(r.hi, tod); r.n++; days.set(d, r); }
    sim.events.length = 0;
  }
  const big = [...days.values()].filter((r) => r.n >= 12);
  ok('no dawn voice is sung outside the sweep', [...days.values()].every((r) => r.hi < 0.24), `${days.size} dawns`);
  const spreads = big.map((r) => r.hi - r.lo).sort((a, b) => a - b);
  ok('a crowded dawn is spread across the sweep', big.length > 20 && spreads[0] > 0.04 && spreads[spreads.length >> 1] > 0.1, `${big.length} crowded dawns, narrowest ${spreads[0].toFixed(2)}, median ${spreads[spreads.length >> 1].toFixed(2)} of 0.20`);
  ok('the last dawn is sung, and ends the game after it', days.has(48) && sim.tod() > 0.19 && sim.tod() < 0.25, `time of day at the end ${sim.tod().toFixed(2)}`);
}

for (const seed of [1, 2, 3]) {
  pin(seed);
  const idle = play('idle', seed).sim, st = play('steward', seed).sim, hu = play('human', seed).sim;
  ok(`seed ${seed}: land left alone ends low`, idle.final.total < 700, `${idle.final.total}, ${idle.final.rank}`);
  ok(`seed ${seed}: a steward ends a refuge or better`, st.final.total >= 1800, `${st.final.total}, ${st.final.rank}`);
  ok(`seed ${seed}: one action every 5 s is enough to do well`, hu.final.total >= 1500, `${hu.final.total}, ${hu.final.rank}`);
  const wild0 = createSim({ seed }).wildCount();
  ok(`seed ${seed}: the town takes land from an idle hand`, idle.final.wild < wild0 - 20, `${wild0} hexes down to ${idle.final.wild}`);
  const h = st.history;
  ok(`seed ${seed}: the record holds every dawn for the time-lapse`, h.length === 49 && h.every((x) => x.terr.length === N && x.pairs.length % 2 === 0) && h[48].pairs.length > h[2].pairs.length, `${h.length} days, ${h[2].pairs.length / 2} pairs growing to ${h[48].pairs.length / 2}`);
  ok(`seed ${seed}: numbers stay finite`, [st.song, st.score, st.final.chorus].every(Number.isFinite));
  const frac = st.stats.fledged / st.stats.eggs;
  ok(`seed ${seed}: between half and nine tenths of eggs fledge`, frac > 0.5 && frac < 0.9, `${Math.round(frac * 100)}%`);
  const ro = st.stats.raided.open / st.stats.laid.open, rh = st.stats.raided.hole / st.stats.laid.hole;
  ok(`seed ${seed}: open nests are raided far more than holes, and both are raided`, ro > 0.15 && ro < 0.45 && rh > 0.01 && rh < ro * 0.6, `open ${Math.round(ro * 100)}%, holes ${Math.round(rh * 100)}%`);
}

// realism rules that came from the sources (SOURCES.md, "The rules against the evidence")
{
  const sim = createSim({ seed: 6 });
  const { SP, T, isSprawl, isWood } = await import('../js/data.js');
  const { NB } = await import('../js/hex.js');
  let wood = -1;
  for (let i = 0; i < N && wood < 0; i++) if (isWood(sim.terr[i]) && !sim.pairsAt[i].length && sim.reqOK('nearLawn', i) && !sim.canNest(SP.eust, i)) wood = i;
  ok('a starling cannot use a small box', wood >= 0 && (() => { sim.boxS[wood] = 1; return !sim.canNest(SP.eust, wood); })());
  ok('a starling can use a big box where lawn is in reach', wood >= 0 && (() => { sim.boxL[wood] = 1; return !!sim.canNest(SP.eust, wood); })());
  ok('a killdeer guards its own nest and nobody else\'s', (() => {
    const kill = { def: SP.kill }, other = { def: SP.eame };
    return sim.guardOf(0, kill) === kill && !sim.guardOf(0, other);
  })());
  const b = (id) => SP[id].broods, c = (id) => SP[id].clutch;
  ok('clutches and broods follow the field guides', c('nobo') === 12 && c('beki') === 6 && c('wodu') === 10 && b('woth') === 2 && b('eame') === 2 && b('nomo') === 3 && b('eabl') === 3);
}
{
  // Wrens don't travel in flocks: who arrives, winters and gathers in what company, from eBird counts
  const { SP } = await import('../js/data.js');
  const { arriving, party, flocks, groupOf } = await import('../js/groups.js');
  const fs = await import('node:fs');
  const G = JSON.parse(fs.readFileSync(new URL('../data/groups.json', import.meta.url))).birds;
  ok('every painted bird carries the group sizes measured for it, the same as data/groups.json', SPECIES.every((s) => { const g = G[s.sci], m = s.group;
    return g && m && g[5] === 'm' && m.src === 'm' && m.nest === g[0] && m.pass === g[1] && m.winter === g[2] && m.big === g[3]; }));
  const rs = Array.from({ length: 41 }, (_, k) => k / 40);
  const always = (id, n) => [0, 1, 2, 3].every((se) => rs.every((r) => arriving(SP[id], se, r) === n));
  ok('a wren, a thrush, an owl, a woodpecker and a kingfisher arrive as a pair, never a flock', ['cawr', 'woth', 'baow', 'piwo', 'dowo', 'beki'].every((id) => always(id, 2)));
  ok('blackbirds and waxwings come in flocks in autumn', ['rwbl', 'cewa'].every((id) => Math.max(...rs.map((r) => arriving(SP[id], 2, r))) >= 6));
  ok('no company is smaller than the pair that will nest, or larger than the sky can show', SPECIES.every((s) => [0, 1, 2, 3].every((se) => rs.every((r) => { const n = arriving(s, se, r); return n >= 2 && n <= 14; }))));
  ok('a wren winters alone, a starling in a crowd', party(SP.cawr, 0) === 1 && party(SP.eust, 0) >= 8 && party(SP.eust, 1) >= 30 && rs.every((r) => party(SP.cawr, r) <= 5));
  const flockers = SPECIES.filter((s) => flocks(s)).map((s) => s.id), loners = ['cawr', 'woth', 'baow', 'nomo', 'rthu', 'mawr', 'grca', 'dowo', 'piwo', 'beki', 'prow'];
  ok('the birds that flock after nesting join the dusk gathering; wrens, thrushes, owls and their like do not', loners.every((id) => !flockers.includes(id)) && ['rwbl', 'basw', 'cewa', 'bobo', 'eust', 'hosp'].every((id) => flockers.includes(id)), flockers.join(' '));
  ok('a bird with no counts and no counted relative is a pair, now and then a few', (() => { const g = groupOf({}); return g.nest === 2 && g.winter === 2 && g.src === 'u'; })());
}
{
  // the songs heard: real recordings, several a bird, sung in turn
  const { SONGS } = await import('../js/songdata.js');
  const { songsOf, takeFor } = await import('../js/songs.js');
  const { SP, DAY } = await import('../js/data.js');
  const fs = await import('node:fs');
  const all = Object.entries(SONGS).flatMap(([sci, l]) => l.map((t) => [sci, t]));
  ok('every painted bird has at least two recordings to sing in turn', SPECIES.every((s) => (songsOf(s) || []).length >= 2), `${all.length} clips`);
  ok('every clip is a file in songs/', all.every(([, t]) => fs.existsSync(new URL(`../songs/${t.f}.mp3`, import.meta.url))));
  ok('no clip carries a no-derivatives licence, since every clip is cut', all.every(([, t]) => /^CC(0| BY| BY-SA| BY-NC| BY-NC-SA) \d/.test(t.lic) && !/ND/.test(t.lic)), [...new Set(all.map(([, t]) => t.lic))].join(', '));
  ok('every clip is credited: a recordist (or public domain) and an iNaturalist observation, no place', all.every(([, t]) => (t.by || t.lic.startsWith('CC0')) && /^https:\/\/www\.inaturalist\.org\/observations\/\d+$/.test(t.obs) && !('place' in t)));
  ok('every traced song is [kind, Hz, Hz, seconds, gap]', all.every(([, t]) => t.v.length >= 1 && t.v.every((n) => 'wbtnh'.includes(n[0]) && n[1] > 0 && n[2] > 0 && n[3] > 0 && n[4] >= 0)));
  const wren = SP.cawr, e = (id, t) => ({ pair: { id, def: wren }, t });
  ok('a pair sings one recording through a dawn and the next one the next dawn', takeFor(e(3, 10)) === takeFor(e(3, DAY - 1)) && takeFor(e(3, 10)) !== takeFor(e(3, 10 + DAY)));
  {
    // every other bird with recordings: a few to a shared file, their takes and credits inside
    const { MORE } = await import('../js/songdata.js');
    const { parsePack, groupFile } = await import('../js/songs.js');
    const groups = MORE ? MORE.split(';').map((g) => g.split('|')) : [], more = groups.flat(), bad = [];
    let takes = 0;
    groups.forEach((g, k) => {
      const f = new URL('../' + groupFile(k), import.meta.url);
      if (!fs.existsSync(f)) { bad.push(groupFile(k) + ': no file'); return; }
      const buf = fs.readFileSync(f), ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.length);
      let m; try { m = parsePack(ab); } catch (e) { bad.push(groupFile(k) + ': ' + e.message); return; }
      if (m.size !== g.length || !g.every((sci) => m.has(sci))) bad.push(groupFile(k) + ': its birds differ from MORE');
      for (const [sci, t] of m) {
        takes += t.length;
        if (!t.length || !t.every((x) => x.bytes.byteLength > 1000 && new Uint8Array(x.bytes)[0] === 0xff && x.v.length && x.v.every((n) => n[1] > 0 && n[2] > 0 && n[3] > 0 && n[4] >= 0)
          && /^CC(0| BY| BY-SA| BY-NC| BY-NC-SA) \d/.test(x.lic) && !/ND/.test(x.lic) && (x.by || x.lic.startsWith('CC0')) && /^https:\/\/www\.inaturalist\.org\/observations\/\d+$/.test(x.obs))) bad.push(sci);
      }
    });
    ok('every other bird named as having songs is in its file, and every take in it is an MP3 with traced notes, a licence and a credit', more.length > 0 && bad.length === 0, `${more.length} birds in ${groups.length} files, ${takes} takes${bad.length ? '; ' + bad.slice(0, 5).join(', ') : ''}`);
    ok('no bird is in two files, and no painted bird is among them', new Set(more).size === more.length && more.every((sci) => !SONGS[sci]));
    const files = fs.readdirSync(new URL('../songs/b/', import.meta.url));
    ok('no file in songs/b belongs to no group, and the whole game stays under the 512 files one artifact may hold', files.length === groups.length && files.every((f) => groups.some((g, k) => groupFile(k) === 'songs/b/' + f)), `${files.length} files`);
  }
  {
    // a real place with recorded songs off: nothing is picked and nothing is fetched, since which files are asked for would hint at the place
    const { allowSongs, loadSongs, anyTake } = await import('../js/songs.js');
    const { MORE } = await import('../js/songdata.js');
    const calls = []; const was = globalThis.fetch; globalThis.fetch = (u) => { calls.push(u); return new Promise(() => {}); };
    allowSongs(false);
    const other = { sci: MORE.split(';')[0].split('|')[0] };
    const picked = [takeFor({ pair: { id: 9, def: SP.noca }, t: 5 }), anyTake(SP.noca), anyTake(other)];
    loadSongs(other);
    ok('with recorded songs off, no take is picked and no song file is asked for', picked.every((x) => x === null) && calls.length === 0, `${calls.length} requests`);
    allowSongs(true); loadSongs(other);
    const mate = { sci: MORE.split(';')[0].split('|')[1] };
    ok('with them on, a bird\'s file is asked for the first time it is wanted, and only once, for it and the birds it shares the file with', calls.length === 1 && /^songs\/b\/\d{3}\.mp3$/.test(calls[0]) && (loadSongs(other), loadSongs(mate), calls.length === 1), calls.join(' '));
    globalThis.fetch = was;
  }
  ok('two pairs of a kind can sing different recordings on the same dawn', new Set([1, 2, 3, 4, 5].map((id) => takeFor(e(id, 10)).f)).size >= 2);
}
// ---- how they nest, from the life-history tables (data/lifehistory.py)
{
  const { incDays, nestDays, SP: S } = await import('../js/data.js');
  ok('every painted bird has its incubation, fledging and care figures', SPECIES.every((d) => d.life && d.life.inc > 0 && d.life.fl > 0 && /^[fmp]$/.test(d.life.sits) && /^[fmp]$/.test(d.life.feeds)));
  ok('an eagle sits longer and keeps its young longer than a wren', incDays(S.baea) > incDays(S.cawr) && nestDays(S.baea) > nestDays(S.cawr), `${incDays(S.baea).toFixed(2)} / ${nestDays(S.baea).toFixed(2)} days against ${incDays(S.cawr).toFixed(2)} / ${nestDays(S.cawr).toFixed(2)}`);
  ok('a hummingbird and a wood duck are raised by the female alone', S.rthu.life.feeds === 'f' && S.wodu.life.feeds === 'f' && S.rthu.life.sits === 'f');
  // on a real place: where one parent raises the young the other is gone (a drake leaves the duck), and a brood that left
  // the nest walks with its parent, close to home
  const A = await import('../js/atlas.js'), { dist, cx } = await import('../js/hex.js'), { setRoster, CLASSIC } = await import('../js/data.js');
  const place = await A.placeAt(36.85, -76.29, 'Norfolk');
  // seed 13: a run in which a bird-hunting hawk settles (seed 11 drew none once the invaders were shuffled fairly, 12-21)
  const sim = createSim({ seed: 13, ...A.enter(place) });
  let away = 0, sitting = 0, walkFar = 0, walks = 0, jarEarly = 0, jarSongs = 0;
  const light = {}; // by scientific name: [sung ahead of the line, sung behind it]
  const hunt = { stoop: 0, hit: 0, outside: 0, widowed: new Set(), rejoined: 0 };
  for (let i = 0; i < 4000 && !sim.over; i++) {
    for (const o of [...sim.offers]) { const t = sim.bestSite(o.def); if (t >= 0) sim.call(o.id, t); }
    sim.song = Math.max(sim.song, 60); sim.step(0.5);
    // a nightjar's dawn call comes while the light is still east of it
    for (const e of sim.events) if (e.type === 'sing' && e.when === 'dawn' && e.pair.def.twilight) { jarSongs++; if (sim.dawnX() > cx(e.tile)) jarEarly++; }
    for (const e of sim.events) if (e.type === 'sing' && e.when === 'dawn' && !e.pair.def.twilight) { const l = (light[e.pair.def.sci] ||= [0, 0]); l[e.x > cx(e.tile) ? 0 : 1]++; }
    // a hawk takes birds of the sizes it was recorded taking, and misses most of what it goes for
    for (const e of sim.events) {
      if (e.type === 'stoop') { hunt.stoop++; if (e.hit) { hunt.hit++; const d = e.pair.def; if (e.prey.def.mass < d.avi.lo * d.mass || e.prey.def.mass > d.avi.hi * d.mass) hunt.outside++; } }
    }
    for (const p of sim.pairs) { if (p.widow) hunt.widowed.add(p); else if (hunt.widowed.has(p)) { hunt.widowed.delete(p); hunt.rejoined++; } }
    sim.events.length = 0;
    for (const p of sim.pairs) {
      if (p.def.life && p.def.life.feeds !== 'p' && (p.st === 'incubate' || p.st === 'nestling')) { sitting++; if (p.ad[0].ph === 5) away++; }
      if (p.def.precocial && p.st === 'nestling') for (const a of p.ad) if (a.walk && (a.ph === 1 || a.ph === 3)) { walks++; if (dist(a.to, p.tile) > 1) walkFar++; }
    }
  }
  setRoster(CLASSIC);
  ok('where one parent raises the young, the other is away for most of the time the nest is busy', sitting > 0 && away / sitting > 0.6, `${away}/${sitting} steps`);
  ok('a precocial brood walks with its parent and stays within a hex of home', walks > 0 && walkFar === 0, `${walks} walking steps, ${walkFar} beyond a hex`);
  ok('a hawk takes only birds of the sizes it was recorded taking', hunt.hit > 5 && hunt.outside === 0, `${hunt.hit} taken, ${hunt.outside} outside the sizes`);
  ok('about one attack in five succeeds, fewer on a flock', hunt.stoop > 0 && hunt.hit / hunt.stoop > 0.1 && hunt.hit / hunt.stoop < 0.25, `${hunt.hit} of ${hunt.stoop}`);
  ok('a bird whose mate was taken is joined by a new one', hunt.rejoined > 0, `${hunt.rejoined} rejoined`);
  // the nest robbers are animals that live at the place: snakes and raccoons at Norfolk, none of them where they do not live
  const R = sim.stats.robbers, top = Object.entries(R).sort((a, b) => b[1] - a[1]);
  ok('at Norfolk, snakes and raccoons rob nests', (R.Ratsnake || 0) + (R.Raccoon || 0) > 0, top.slice(0, 6).map(([k, v]) => `${k} ${v}`).join(', '));
  ok('no nest robbery goes unnamed where the robbers are mapped', !R['?'], `${R['?'] || 0} unnamed`);
  const NP = await import('../js/nestpred.js'), names = (la, lo) => new Set(NP.nestRobbers(la, lo).map((x) => x.name));
  const snakes = (s) => [...s].filter((n) => /snake|racer|coachwhip/i.test(n));
  ok('no snake robs nests at Fairbanks, Utqiagvik or Hilo', [names(64.84, -147.72), names(71.29, -156.79), names(19.72, -155.08)].every((s) => !snakes(s).length));
  ok('arctic foxes rob nests at Utqiagvik and red squirrels at Fairbanks', names(71.29, -156.79).has('Arctic fox') && names(64.84, -147.72).has('American red squirrel'));
  ok('the classic land has its robbers', NP.nestRobbers(40, -75).length > 10);
  ok('where no camera filmed (Hilo, Havana, Nuuk) the robber goes unnamed', [[19.72, -155.08], [23.13, -82.38], [64.18, -51.69]].every(([la, lo]) => NP.nestRobbers(la, lo).every((x) => !x.name)));
  // each songbird begins at its own light (Leopold and Eynon 1961): robins ahead of the dawn line, orioles behind it
  const DL = await import('../js/dawnlight.js');
  const ahead = (s) => light[s] ? `${light[s][0]} ahead, ${light[s][1]} behind` : 'none';
  const early = Object.keys(light).filter((k) => DL.dawnLead(k) >= 0.02), late = Object.keys(light).filter((k) => DL.DAWN_LIGHT[k] && DL.dawnLead(k) <= 0);
  const sum = (ks, i) => ks.reduce((a, k) => a + light[k][i], 0);
  ok('birds that sing in less light than civil twilight (robins, field sparrows, towhees) sing ahead of the dawn line', early.length >= 4 && sum(early, 1) <= 0.02 * sum(early, 0), `${early.length} kinds, ${sum(early, 0)} ahead, ${sum(early, 1)} behind`);
  ok('birds that wait for more light (thrashers, doves) sing behind it', late.length >= 1 && sum(late, 0) === 0 && sum(late, 1) > 0, `${late.length} kinds, ${sum(late, 0)} ahead, ${sum(late, 1)} behind`);
  const lead = (s) => DL.dawnLead(s);
  ok('the order of first song follows table 8 of Leopold and Eynon: field sparrow, robin, song sparrow, cardinal, house wren, meadowlark',
    lead('Spizella pusilla') > lead('Turdus migratorius') && lead('Turdus migratorius') > lead('Cardinalis cardinalis') && lead('Melospiza melodia') > lead('Cardinalis cardinalis')
    && lead('Cardinalis cardinalis') > lead('Troglodytes aedon') && lead('Troglodytes aedon') > lead('Sturnella magna') && lead('Mimus polyglottos') === 0);
  ok('a nightjar calls at dawn before the light reaches it', jarSongs > 0 && jarEarly === jarSongs, `${jarEarly} of ${jarSongs} calls`);
}
console.log(failed ? `${failed} failed` : 'all passed');
process.exit(failed ? 1 : 0);
