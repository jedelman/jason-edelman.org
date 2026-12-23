// node test/land.mjs : checks on a land kept on the real calendar (js/land.js, js/sun.js). Exits non-zero if one fails.
import { sunOn, dayStart, dayNumber, dateOf, localDate, CHORUS_MS } from '../js/sun.js';
import { newLand, openLand, tickAt, msAt, act, cellOf, middle } from '../js/land.js';
import { createBook, observe, fillOf } from '../js/book.js';
import { STEP } from '../js/sim.js';
import { DAY } from '../js/data.js';
import * as Account from '../js/account.js';

let failed = 0;
const ok = (name, cond, detail = '') => { console.log(`${cond ? 'pass' : 'FAIL'}  ${name}${detail ? '  (' + detail + ')' : ''}`); if (!cond) failed++; };
const TPD = Math.round(DAY / STEP);
const hm = (ms, lon) => { const d = new Date(ms + (lon / 15) * 3600e3); return d.getUTCHours() + d.getUTCMinutes() / 60; };

// ---------------------------------------------------------------- the sun
{
  // Madison, Wisconsin, on the 2026 solstice. api.sunrise-sunset.org (fetched 2026-12-21): sunrise 10:18:18 UTC,
  // civil twilight begins 09:42:56 UTC
  const s = sunOn('2026-06-21', 43.07, -89.4), off = (ms, iso) => Math.abs(ms - Date.parse(iso)) / 60e3;
  ok('Madison solstice sunrise within 2 minutes of the reference', off(s.rise, '2026-06-21T10:18:18Z') < 2, off(s.rise, '2026-06-21T10:18:18Z').toFixed(2) + ' min');
  ok('Madison civil dawn within 2 minutes of the reference', off(s.dawn, '2026-06-21T09:42:56Z') < 2, off(s.dawn, '2026-06-21T09:42:56Z').toFixed(2) + ' min');
  ok('civil dawn comes before sunrise', s.dawn < s.rise && s.rise - s.dawn < 45 * 60e3, `${((s.rise - s.dawn) / 60e3).toFixed(0)} min`);
  const p = sunOn('2026-06-21', 78.2, 15.6);
  ok('no dawn at all under the midnight sun', p.dawn == null && p.rise == null);
  ok('a day still starts under the midnight sun', Number.isFinite(dayStart('2026-06-21', 78.2, 15.6)));
  ok('dates count and uncount', dateOf(dayNumber('2027-03-01')) === '2027-03-01');
}

// ---------------------------------------------------------------- the clock of a land
const NORFOLK = [36.85, -76.29];
const now = Date.parse('2027-04-20T16:00:00Z');
const land = newLand(...NORFOLK, now, 4242);
{
  ok('a land sits on its quarter-degree square', land.cell.lat4 === 147 && land.cell.lon4 === -306, JSON.stringify(land.cell));
  const m = middle(land.cell);
  ok('the square is about 25 km and holds the place', Math.abs(m.lat - NORFOLK[0]) <= 0.125 && Math.abs(m.lon - NORFOLK[1]) <= 0.125);
  ok('it begins on the day that has begun', land.firstDay === '2027-04-20' && dayStart(land.firstDay, m.lat, m.lon) <= now);
  const t0 = msAt(land, 0);
  ok('tick 0 is the first day\'s start, before dawn', t0 === dayStart('2027-04-20', m.lat, m.lon) && hm(t0, m.lon) > 4 && hm(t0, m.lon) < 6.5, hm(t0, m.lon).toFixed(2));
  ok('the dawn line takes ninety real minutes', Math.abs(msAt(land, Math.round(0.2 * TPD)) - t0 - CHORUS_MS) < 1);
  let mono = true, round = true;
  for (let n = 0; n < TPD * 400; n += 37) {
    if (msAt(land, n + 37) <= msAt(land, n)) mono = false;
    if (tickAt(land, msAt(land, n) + 1) !== n) round = false;
  }
  ok('real time runs one way through a year of ticks', mono);
  ok('a tick and its moment find each other', round);
  ok('a moment before the land began is tick 0', tickAt(land, t0 - 86400e3) === 0);
}

// ---------------------------------------------------------------- calendar seasons
{
  const { sim } = await openLand(land, { until: 0 });
  const at = (date) => { sim.runTo((dayNumber(date) - dayNumber(land.firstDay)) * TPD + 5); return [sim.season(), sim.year()]; };
  ok('April is spring', at('2027-04-21')[0] === 0);
  ok('July is summer', at('2027-07-04')[0] === 1);
  ok('October is autumn', at('2027-10-10')[0] === 2);
  ok('January is winter, still the first year', String(at('2028-01-15')) === '3,0');
  ok('the second year begins on March 1', String(at('2028-03-01')) === '0,1');
}

// ---------------------------------------------------------------- winter guests come and go
{
  const l = newLand(47.6, -122.3, Date.parse('2026-12-22T18:00:00Z'), 11), { sim, place } = await openLand(l, { until: 0 });
  const days = new Map(), book = createBook(); let twice = false, most = 0, bare = false;
  for (let d = 0; d < 69; d++) { // to the last day of February
    sim.runTo(d * TPD + 9); for (const e of sim.events) observe(book, e); sim.events.length = 0;
    const now = sim.wintering.map((w) => w.def); if (new Set(now).size !== now.length) twice = true;
    most = Math.max(most, now.length); if (now.length < 10) bare = true;
    for (const w of now) days.set(w, (days.get(w) || 0) + 1);
  }
  const mean = (c) => { const a = [...days].filter(([d]) => d.cls === c).map(([, n]) => n); return a.reduce((s, x) => s + x, 0) / a.length; };
  ok('a real winter brings more kinds than are ever there at once', days.size > most * 1.7 && days.size < place.winter.length && !bare && !twice, `${days.size} of ${place.winter.length} kinds, at most ${most} at once`);
  ok('the common ones stay and the scarce ones pass', mean(3) > 2 * mean(1), `${mean(3).toFixed(0)} days against ${mean(1).toFixed(0)}`);
  ok('every one of them has its page in the guide', [...days.keys()].every((d) => book.pages.has(d.id)));
  sim.runTo((dayNumber('2027-03-01') - dayNumber(l.firstDay)) * TPD + 9);
  ok('they are gone on March 1', sim.wintering.length === 0);
}

// ---------------------------------------------------------------- the same land in every browser
{
  // play a land live for 80 days, calling every flock it can and sowing a meadow, writing each act down
  const live = structuredClone(land);
  const { sim } = await openLand(live, { until: 0 });
  const end = TPD * 80;
  let calls = 0, sows = 0;
  const liveBook = createBook();
  while (sim.ticks < end) {
    sim.runTo(Math.min(end, sim.ticks + 17));
    for (const e of sim.events) observe(liveBook, e); sim.events.length = 0;
    for (const o of sim.offers.slice()) { const t = sim.bestSite(o.def); if (t >= 0 && act(live, sim, { kind: 'call', what: String(o.id), tile: t }).ok) calls++; }
    if (sows < 3) for (let i = 0; i < sim.terr.length; i++) if (sim.toolCheck('sow', i).ok) { if (act(live, sim, { kind: 'tool', what: 'sow', tile: i }).ok) sows++; break; }
  }
  const print = (s) => JSON.stringify({ song: s.song.toFixed(6), pairs: s.pairs.map((p) => [p.def.id, p.tile, p.stage, p.young ?? 0]), terr: Array.from(s.terr).join(''), t: s.t.toFixed(4) });
  const a = print(sim);
  const again = await openLand(JSON.parse(JSON.stringify(live)), { until: end });
  ok('the keeper acted, and it was written down', calls > 0 && live.actions.length === calls + sows, `${calls} calls, ${sows} sowings`);
  ok('replaying the written acts gives the same land', print(again.sim) === a, `${sim.pairs.length} pairs`);
  const bare = await openLand({ ...live, actions: [] }, { until: end });
  ok('the acts matter: without them it is another land', print(bare.sim) !== a);
  // the field guide is read off the land's events, so a replay writes the same book the keeper watched fill
  const replayBook = createBook();
  await openLand(JSON.parse(JSON.stringify(live)), { until: end, onEvents: (evs) => { for (const e of evs) observe(replayBook, e); } });
  const pages = (b) => JSON.stringify([...b.pages.values()].map((p) => [p.def.id, p.seen, p.heard, p.nested, p.fledged]).sort());
  ok('the field guide from the replay is the one filled live', pages(replayBook) === pages(liveBook) && liveBook.counts.seen > 0,
    `${liveBook.counts.seen} seen, ${liveBook.counts.heard} heard, ${liveBook.counts.nested} nesting, ${liveBook.counts.fledged} raised young`);
  const whole = [...liveBook.pages.values()].filter((p) => fillOf(p) === 1).length;
  ok('some pages fill all the way in', whole > 0, `${whole} whole pages`);
}

// ---------------------------------------------------------------- the land in the keeper's repository
{
  // a stand-in PDS: getRecord and putRecord on one repository, answering as a real one does
  const repo = new Map(), did = 'did:plc:test';
  const hasFloat = (v) => (typeof v === 'number' ? !Number.isInteger(v) : v && typeof v === 'object' ? Object.values(v).some(hasFloat) : false);
  Account.useSessionForTest({ did, fetchHandler: async (path, init = {}) => {
    const u = new URL(path, 'https://pds.example'), nsid = u.pathname.slice(6);
    const reply = (status, body) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
    if (nsid === 'com.atproto.repo.getRecord') {
      const k = u.searchParams.get('collection') + '/' + u.searchParams.get('rkey');
      return repo.has(k) ? reply(200, { uri: `at://${did}/${k}`, value: repo.get(k) }) : reply(400, { error: 'RecordNotFound', message: 'Could not locate record' });
    }
    if (nsid === 'com.atproto.repo.putRecord' && init.method === 'POST') {
      const b = JSON.parse(init.body);
      if (b.repo !== did || b.record.$type !== b.collection) return reply(400, { error: 'InvalidRequest' });
      if (hasFloat(b.record)) return reply(400, { error: 'InvalidRecord', message: 'floats are not allowed' });
      repo.set(b.collection + '/' + b.rkey, b.record); return reply(200, { uri: `at://${did}/${b.collection}/${b.rkey}`, cid: 'bafy' });
    }
    return reply(404, { error: 'MethodNotImplemented' });
  } });
  ok('an account with no land reads as none', (await Account.readLand()) === null);
  const kept = structuredClone(land);
  kept.actions = [{ t: 40, kind: 'call', what: '3', tile: 120 }, { t: 900, kind: 'tool', what: 'sow', tile: 77 }];
  const { sim } = await openLand(kept, { until: TPD * 3 });
  await Account.writeLand(kept, Account.summaryOf(sim));
  const back = await Account.readLand();
  ok('a land written to the account reads back the same', Account.sameLand(back, kept) && JSON.stringify(back.actions) === JSON.stringify(kept.actions));
  const rec = repo.get(Account.COL.land + '/self');
  ok('the record holds no floats, and names the world', !hasFloat(rec) && rec.world === 'https://jason-edelman.org/dawn-chorus/' && rec.summary.day === 3);
  ok('the record holds the square, not the point', !JSON.stringify(rec).includes('36.85') && rec.cell.lat4 === 147);
  const other = { ...structuredClone(kept), actions: [...kept.actions.slice(0, 1), { t: 500, kind: 'call', what: '9', tile: 15 }] };
  const both = Account.merge(back, other);
  ok('two copies of one land keep every act, in order', both.actions.length === 3 && both.actions.map((a) => a.t).join() === '40,500,900');
  ok('a record from another game is not a land', Account.fromRecord({ ...rec, world: 'https://example.com/' }) === null && Account.fromRecord({ ...rec, seed: 1.5 }) === null);
  Account.useSessionForTest(null);
}

console.log(failed ? `\n${failed} failed` : '\nall passed');
process.exit(failed ? 1 : 0);
