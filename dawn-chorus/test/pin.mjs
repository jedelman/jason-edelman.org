// node test/pin.mjs : checks that a land keeps the rules it grew under (js/engine.js, js/state.js, pin.mjs). Needs git history.
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import * as Land from '../js/land.js';
import * as Account from '../js/account.js';
import { ENGINE, HASH, PAST, FIRST, loadEngine } from '../js/engine.js';
import { createBook, observe } from '../js/book.js';
import { hashOf, isEngine } from '../pin.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url)), TPD = 300;
let failed = 0;
const ok = (name, cond, detail = '') => { console.log(`${cond ? 'pass' : 'FAIL'}  ${name}${detail ? '  (' + detail + ')' : ''}`); if (!cond) failed++; };
const git = (...a) => execFileSync('git', a, { cwd: ROOT, maxBuffer: 1 << 28 });
const tmp = mkdtempSync(join(tmpdir(), 'dawn-pin-'));
const load = (dir, f) => import(pathToFileURL(join(dir, f)).href);
function checkout(commit, dir) { // the game's code as it was at a commit
  for (const f of git('ls-tree', '-r', '--name-only', commit, './js').toString().trim().split('\n')) { mkdirSync(join(dir, f, '..'), { recursive: true }); writeFileSync(join(dir, f), git('show', `${commit}:./${f}`)); }
  writeFileSync(join(dir, 'package.json'), '{"type":"module"}');
  return dir;
}
// a land as far as anyone can see it, by the birds' scientific names
const look = (s) => JSON.stringify({ t: s.t, song: s.song, terr: Array.from(s.terr), food: Array.from(s.food), stats: { ...s.stats, bySp: 0, heard: 0 }, wx: s.wx,
  pairs: s.pairs.map((p) => [p.def.sci, p.tile, p.st, p.eggs, p.chicks, p.fed, p.ad]), offers: s.offers.map((o) => [o.id, o.def.sci]), winter: s.wintering.map((w) => [w.def.sci, w.tiles, w.n]) });
const whole = (s) => JSON.stringify(s.snapshot());
// keep a land for some days, doing whatever can be done
async function keep(land, days) {
  const { sim, run } = await Land.openLand(land, { until: 0 });
  for (let t = 0; t < days * TPD; t += 131) {
    run(t); sim.events.length = 0;
    for (const o of sim.offers.slice(0, 1)) { const i = sim.bestSite(o.def); if (i >= 0) Land.act(land, sim, { kind: 'call', what: String(o.id), tile: i }); }
    for (const id of ['burn', 'thicket', 'flood', 'boxS']) for (let i = (t * 7) % 1320, k = 0; k < 40; k++, i = (i + 33) % 1320) if (t % 5 === 0 && sim.toolCheck(id, i).ok) { Land.act(land, sim, { kind: 'tool', what: id, tile: i }); break; }
  }
  run(days * TPD); sim.events.length = 0;
  return sim;
}
const SEATTLE = Land.newLand(47.6, -122.3, Date.parse('2026-12-22T17:00:00Z'), 3569412054);
const NORFOLK = Land.newLand(36.85, -76.29, Date.parse('2027-04-20T16:00:00Z'), 4242);
await keep(SEATTLE, 100); await keep(NORFOLK, 100);

// ---------------------------------------------------------------- the pin itself
ok('the engine files are the ones pinned', hashOf(join(ROOT, 'js')) === HASH, ENGINE.slice(0, 7));
{
  const at = checkout(ENGINE, join(tmp, 'pinned'));
  ok('and the commit named holds those same files', hashOf(join(at, 'js')) === HASH);
  ok('every earlier engine is kept as its commit has it', PAST.every((c) => existsSync(join(ROOT, 'engines', c, 'replay.js')) && hashOf(join(ROOT, 'engines', c)) === hashOf(join(checkout(c, join(tmp, c)), 'js'))), `${PAST.length} kept`);
  ok('a land begun now names this engine', NORFOLK.engine === ENGINE && NORFOLK.pins.length === 0);
}
{
  // the first pinned engine grows a land just as the site did on the day the first land was kept
  const was = await load(checkout('45e83f7', join(tmp, 'before')), 'js/land.js'), first = await loadEngine(FIRST);
  for (const [name, land] of [['Seattle', SEATTLE], ['Norfolk', NORFOLK]]) {
    const a = (await was.openLand({ ...land, engine: 'dc-1' }, { until: 100 * TPD })).sim, m = Land.middle(land.cell);
    const b = (await first.replay({ seed: land.seed, first: a.calendar.first, lat: m.lat, lon: m.lon, acts: land.actions, until: 100 * TPD })).sim;
    ok(`the first pinned engine has the rules the site had: ${name}, 100 days`, look(a) === look(b), `${b.pairs.length} pairs, ${land.actions.length} acts`);
  }
}

// ---------------------------------------------------------------- handing a land on
{
  // stopped, written out as text, taken up again by a fresh sim: nothing may differ
  const eng = await loadEngine(ENGINE);
  for (const [name, land] of [['Seattle', SEATTLE], ['Norfolk', NORFOLK]]) {
    const m = Land.middle(land.cell), stops = [0, 17, 30, 45, 299, 300, 3 * TPD + 5, 41 * TPD + 33, 69 * TPD + 250, 90 * TPD + 299], bad = [];
    const ends = stops.map((n, i) => (i === 7 ? 100 * TPD : n + 8 * TPD + 3)), at = new Map(); // one of them goes on for two months
    const full = await eng.replay({ seed: land.seed, first: Math.round(Date.parse(land.firstDay) / 864e5), lat: m.lat, lon: m.lon, acts: land.actions, until: 0 });
    for (const n of [...stops, ...ends].sort((a, b) => a - b)) { full.run(n); full.sim.events.length = 0; full.sim.notes.length = 0; at.set(n, whole(full.sim)); }
    for (let i = 0; i < stops.length; i++) {
      const b = await eng.replay({ seed: land.seed, first: full.sim.calendar.first, lat: m.lat, lon: m.lon, snap: JSON.parse(at.get(stops[i])), acts: land.actions.filter((x) => x.t > stops[i]), until: ends[i] });
      if (whole(b.sim) !== at.get(ends[i])) bad.push(stops[i]);
    }
    ok(`a land handed on at any moment goes on just the same: ${name}`, !bad.length, bad.length ? 'differs at ' + bad : `${stops.length} moments, ${land.actions.length} acts`);
  }
}

// ---------------------------------------------------------------- a later version of the game
{
  // a stand-in for the next version: this one kept whole as the older engine, and a newer one whose rules differ
  const NEXT = 'b'.repeat(40);
  const make = async (name, edit) => {
    const dir = join(tmp, name); cpSync(join(ROOT, 'js'), join(dir, 'js'), { recursive: true }); writeFileSync(join(dir, 'package.json'), '{"type":"module"}');
    if (existsSync(join(ROOT, 'engines'))) cpSync(join(ROOT, 'engines'), join(dir, 'engines'), { recursive: true });
    cpSync(join(ROOT, 'js'), join(dir, 'engines', ENGINE), { recursive: true, filter: (s) => { const f = s.slice(join(ROOT, 'js').length + 1); return !f || f === 'geo' || isEngine(f); } });
    const e = join(dir, 'js/engine.js'); writeFileSync(e, readFileSync(e, 'utf8').replace(`ENGINE = '${ENGINE}'`, `ENGINE = '${NEXT}'`).replace(/PAST = \[[^\]]*\]/, `PAST = [${[...PAST, ENGINE].map((c) => `'${c}'`).join(', ')}]`));
    const swap = (f, a, b) => { const p = join(dir, 'js', f), s = readFileSync(p, 'utf8'); if (!s.includes(a)) throw new Error('nothing to edit in ' + f); writeFileSync(p, s.replace(a, b)); };
    edit(swap);
    return load(dir, 'js/land.js');
  };
  const land = structuredClone(NORFOLK), H = 60 * TPD + 77, end = 100 * TPD; land.actions = land.actions.filter((a) => a.t <= H);
  const bookOf = async (L, l, until) => { const book = createBook(); const got = await L.openLand(l, { until, onEvents: (evs) => { for (const e of evs) observe(book, e); } }); return { ...got, pages: JSON.stringify([...book.pages.values()].map((p) => [p.def.sci, p.seen, p.heard, p.nested, p.fledged]).sort()) }; };
  const old = await bookOf(Land, land, H), oldEnd = await bookOf(Land, land, end);

  const Raids = await make('raids', (swap) => swap('sim.js', 'const RISK = { ground: 0.048', 'const RISK = { ground: 0.2'));
  const got = await bookOf(Raids, land, H);
  ok('a new version takes the land up as it stands', look(got.sim) === look(old.sim), `day 60, ${got.sim.pairs.length} pairs`);
  ok('with its field guide as it was', got.pages === old.pages);
  ok('and says when, for the keeper to write down', got.moved && got.moved.t === H && got.moved.commit === NEXT);
  const kept = { ...land, pins: [got.moved] };
  const later = await bookOf(Raids, kept, end), again = await bookOf(Raids, JSON.parse(JSON.stringify(kept)), end);
  ok('from there the new rules hold', look(later.sim) !== look(oldEnd.sim) && later.moved === null, `${later.sim.pairs.length} pairs, ${oldEnd.sim.pairs.length} under the old rules`);
  ok('and it replays the same every time', look(later.sim) === look(again.sim) && later.pages === again.pages);
  ok('what happened before the pin is still what happened', look((await bookOf(Raids, kept, H)).sim) === look(old.sim));
  let whole2 = null; try { await Land.openLand(kept, { until: end }); } catch (e) { whole2 = e.message; }
  ok('an older copy of the game will not open it under the wrong rules', /newer version/.test(whole2 || ''), whole2);
  const live = H + 200;
  ok('the keeper\u2019s own morning is not replayed under new rules', Raids.openAt({ ...land, seen: H }, live) === H + 1 && Raids.openAt(kept, live) === H && Raids.openAt(kept, end + 50) === end);

  // the same rules, but every generated bird's id has moved, as when a bird is added to the data
  const Moved = await make('moved', (swap) => swap('atlas.js', "id: 'g' + i,", "id: 'g' + (i + 1),"));
  const shifted = await bookOf(Moved, { ...land, pins: [{ t: H, commit: NEXT }] }, end);
  ok('birds are known by name when their ids move', look(shifted.sim) === look(oldEnd.sim) && shifted.pages === oldEnd.pages && shifted.sim.pairs.every((p) => p.sp === p.def.id));

  // a bird taken off the lists altogether
  const gone = old.sim.pairs.find((p) => p.def.gen).def;
  const Less = await make('less', (swap) => swap('atlas.js', '  setGroundNames(place.land.names, place.land.lawn);', `  place.species = place.species.filter((d) => d.sci !== '${gone.sci}');\n  setGroundNames(place.land.names, place.land.lawn);`));
  const less = await bookOf(Less, { ...land, pins: [{ t: H, commit: NEXT }] }, end);
  ok('a bird the new version does not have is gone, and the rest stay', !less.sim.pairs.some((p) => !p.def || p.def.sci === gone.sci) && less.sim.pairs.length > 20, `${gone.name} left out, ${less.sim.pairs.length} pairs`);
}

// ---------------------------------------------------------------- the first real change of rules: winter guests (12-22)
if (PAST.includes(FIRST)) {
  const land = { ...structuredClone(SEATTLE), engine: FIRST, pins: [{ t: 20 * TPD + 50, commit: PAST[1] || ENGINE }] };
  const kinds = async (until, l = land) => { const { sim } = await Land.openLand(l, { until }); return sim.wintering.map((w) => w.def.sci).sort().join(); };
  const at = await kinds(20 * TPD + 50);
  ok('the first land\u2019s December stays the December it had', at === await kinds(20 * TPD + 50, { ...land, pins: [] }) && at === await kinds(5 * TPD), `${at.split(',').length} guests`);
  ok('and its guests begin to come and go after that', (await kinds(45 * TPD)) !== at);
}

// ---------------------------------------------------------------- the record
{
  const c = 'c'.repeat(40), d = 'd'.repeat(40), base = { world: Land.WORLD, cell: { lat4: 190, lon4: -490 }, seed: 5, firstDay: '2026-12-22', actions: [], createdAt: '2026-12-22T15:58:51.000Z' };
  const jason = Account.fromRecord({ ...base, engine: 'dc-1' });
  ok('the first land, which says dc-1, names the first pinned engine', jason.engine === FIRST && jason.pins.length === 0);
  const r = Account.fromRecord({ ...base, engine: c, pins: [{ t: 900, commit: d }, { t: -1, commit: d }, { t: 5, commit: '../../evil' }, 7] });
  ok('only a real pin is read from a record', JSON.stringify(r.pins) === JSON.stringify([{ t: 900, commit: d }]));
  let why = null; try { await loadEngine('../../evil'); } catch (e) { why = e.message; }
  ok('and only an engine this game knows is ever loaded', !!why);
  const m = Account.merge(r, { ...r, pins: [{ t: 700, commit: d }] });
  ok('two browsers\u2019 pins come together at the earlier one', JSON.stringify(m.pins) === JSON.stringify([{ t: 700, commit: d }]) && Account.ahead(m, r));
  ok('a copy that lost its pins gets them back', Account.merge({ ...r, pins: [] }, r).pins.length === 1);
}

// ---------------------------------------------------------------- reopening on the same day
{
  const land = Land.newLand(47.6, -122.3, Date.parse('2027-04-20T18:00:00Z'), 7), at = 10 * TPD;
  const { sim, run } = await Land.openLand(land, { until: at + 40 });
  for (const id of ['thicket', 'grove', 'flood']) for (let i = 0; i < 1320; i++) if (sim.toolCheck(id, i).ok) { Land.act(land, sim, { kind: 'tool', what: id, tile: i }); break; }
  run(at + 200);
  const back = await Land.openLand(land, { until: at }); back.run(at + 90); back.run(at + 200);
  ok('what was done this morning is still there when the morning is watched again', land.actions.length === 3 && look(back.sim) === look(sim), `${sim.work.filter(Boolean).length} works under way`);
}

rmSync(tmp, { recursive: true });
console.log(failed ? `\n${failed} failed` : '\nall passed');
process.exit(failed ? 1 : 0);
