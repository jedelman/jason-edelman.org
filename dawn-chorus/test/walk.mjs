// The walk, headless: the ground, the light, the birds on it, and the squares past the edge. node test/walk.mjs
import { createSim, STEP } from '../js/sim.js';
import { enter, placeAt } from '../js/atlas.js';
import { T } from '../js/data.js';
import { cx, cy, N } from '../js/hex.js';
import { sunOn, sunAt, dayNumber } from '../js/sun.js';
import * as Land from '../js/land.js';
import { buildLand, M, LAND_W, LAND_H, tileAt } from '../js/walkland.js';
import { createBirds, styleOf, enlarge, massOf } from '../js/walkbirds.js';
import { wildLand, nextCell, lightOf } from '../js/walk.js';

let failed = 0;
const ok = (name, cond, detail = '') => { console.log(`${cond ? 'pass' : 'FAIL'}  ${name}${detail ? '  (' + detail + ')' : ''}`); if (!cond) failed++; };
const RAD = Math.PI / 180;

{ // the sun
  const e = sunOn('2026-06-21', 36.85, -76.29), at = (ms) => sunAt(ms, 36.85, -76.29);
  ok('the sun is on the horizon at sunrise and sunset', Math.abs(at(e.rise).alt / RAD + 0.833) < 0.2 && Math.abs(at(e.set).alt / RAD + 0.833) < 0.2);
  ok('it rises in the east, stands south at noon and sets in the west', at(e.rise).az < Math.PI && Math.abs(at(e.noon).az - Math.PI) < 0.03 && at(e.set).az > Math.PI);
  ok('its noon height is 90 less the latitude plus the tilt', Math.abs(at(e.noon).alt / RAD - (90 - 36.85 + 23.44)) < 0.1);
}
{ // the squares past the edge
  const c = { lat4: 147, lon4: -306 }, a = wildLand(c, Date.UTC(2026, 11, 3, 18)), b = wildLand(c, Date.UTC(2026, 11, 29, 18));
  ok('everyone who comes in a month walks the same wild land', JSON.stringify(a) === JSON.stringify(b) && a.firstDay === '2026-11-01', a.firstDay);
  ok('in January it began in December', wildLand(c, Date.UTC(2027, 0, 9, 18)).firstDay === '2026-12-01');
  ok('the next square is a different land', wildLand(nextCell(c, 'west')).seed !== a.seed);
  ok('east and west undo each other, across the date line too', [c, { lat4: 200, lon4: -720 }, { lat4: 200, lon4: 719 }].every((q) => JSON.stringify(nextCell(nextCell(q, 'west'), 'east')) === JSON.stringify(q)) && nextCell({ lat4: 0, lon4: -720 }, 'west').lon4 === 719);
}

const place = await placeAt(36.85, -76.29, 'Norfolk');
const day0 = dayNumber('2026-03-20');
const sim = createSim({ seed: 777, ...enter(place), calendar: { first: day0, lat: 36.875, lon: -76.375 } });
sim.runTo(300 * 60 + 120); sim.events.length = 0;
const state = () => JSON.stringify([sim.ticks, sim.t, [...sim.terr], sim.pairs.map((p) => [p.id, p.tile, p.st, p.ad.map((a) => a.ph)]), sim.song, sim.nextId]);
const before = state(), land = buildLand(sim);
{ // the ground
  let wet = 0, wn = 0, dry = 0, dn = 0;
  for (let i = 0; i < N; i++) { const h = land.heightAt(cx(i) * M, cy(i) * M), t = sim.terr[i]; if (t === T.WATER) { wn++; if (h < 0) wet++; } else if (t !== T.MARSH) { dn++; if (h > 0) dry++; } }
  ok('open water is under water and dry land is not', wet === wn && dry / dn > 0.98, `${wet}/${wn} wet, ${dry}/${dn} dry`);
  let same = 0; for (let i = 0; i < N; i++) if (tileAt(cx(i) * M, cy(i) * M) === i) same++;
  ok('the hex underfoot is the hex on the map', same === N, `${same}/${N}`);
  ok('nothing on the ground is off the numbers', land.hgt.every(Number.isFinite) && land.col.every(Number.isFinite) && land.plants.every((p) => [p.x, p.y, p.z, p.w, p.h].every(Number.isFinite)));
}
{ // the light
  const l = { cell: { lat4: 147, lon4: -306 }, firstDay: '2026-03-20', seed: 777, actions: [] };
  const s2 = { ticks: 300 * 60 + 30, acc: 0, season: () => 0 }, x = lightOf(s2, { land: l, watching: true }, Date.UTC(2027, 0, 1));
  ok('halfway through the crossing the dawn line is mid-land, light to the east', Math.abs(x.line - LAND_W / 2) < 12 && x.day(LAND_W) === 1 && x.day(0) === 0, `${x.line.toFixed(0)} m`);
  const now = Land.msAt(l, 300 * 60 + 30) + 40000, live = lightOf({ ...s2 }, { land: l, watching: false }, now);
  ok('on a live land the line moves between ticks', live.line < x.line && x.line - live.line < 24, `${(x.line - live.line).toFixed(1)} m in 40 s`);
}
{ // the birds
  let seed = 9; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const p0 = sim.pairs[(sim.pairs.length / 2) | 0], me = { x: cx(p0.tile) * M, z: cy(p0.tile) * M, speed: 0 }, birds = createBirds(land, { rnd });
  let t = 0, songs = 0, bad = '';
  const day = () => 1, run = (secs, m = me) => { for (let k = 0; k < secs * 20; k++) { t += 0.05; songs += birds.step(0.05, t, m, day).filter((s) => !s.alarm).length; } };
  run(60);
  ok('there are birds about a nest', birds.list.length > 10, `${birds.list.length} birds, ${new Set(birds.list.map((b) => b.def.name)).size} species, ${sim.pairs.length} pairs on the land`);
  ok('they sing', songs > 5, `${songs} songs a minute`);
  { let again = 0; const sang = new Map(); for (let k = 0; k < 240 * 20; k++) { t += 0.05; for (const s of birds.step(0.05, t, me, day)) if (!s.alarm && !s.call) { sang.set(s.b, (sang.get(s.b) || 0) + 1); again = Math.max(again, sang.get(s.b)); } } ok('a bird that has sung sings again', again > 2, `one sang ${again} times in four minutes`); }
  for (const b of birds.list) {
    if (![b.x, b.y, b.z, b.hx, b.hz].every(Number.isFinite)) bad ||= `${b.def.name} is nowhere`;
    const h = land.heightAt(b.x, b.z);
    if (b.style === 'swim' && b.at.on === 'water' && !b.to && h > 0) bad ||= `${b.def.name} swims on land`;
    if (!b.fly && b.at.on === 'ground' && !b.to && b.style !== 'swim' && h < -0.5) bad ||= `${b.def.name} stands under water`;
    if (b.y < h - 0.6 && b.at.on !== 'water') bad ||= `${b.def.name} is under the ground`;
  }
  ok('swimmers are on water, walkers are not under it, no one is buried', !bad, bad);
  const b = birds.list.find((q) => !q.to && !q.fly && q.style !== 'swim'), x0 = b.x, z0 = b.z;
  run(4, { x: b.x + 0.5, z: b.z, speed: 3 });
  ok('a bird walked up to goes', Math.hypot(b.x - x0, b.z - z0) > 5 || !birds.list.includes(b), `${b.def.name}, ${Math.hypot(b.x - x0, b.z - z0).toFixed(0)} m`);
  const defs = [...place.species, ...place.winter, ...place.passing], styles = {};
  for (const d of defs) styles[styleOf(d)] = (styles[styleOf(d)] || 0) + 1;
  ok('every bird of the place has a way to get about and a size', defs.every((d) => styleOf(d) && massOf(d) > 0 && enlarge(d) >= 1.2 && enlarge(d) <= 2.5), JSON.stringify(styles));
}
{ // manners: the same bird-filled spot, by someone who sits and by someone who strides about
  const p0 = sim.pairs.find((p) => sim.terr[p.tile] === T.WOOD || sim.terr[p.tile] === T.SCRUB) || sim.pairs[0];
  const at = [cx(p0.tile) * M, cy(p0.tile) * M];
  const visit = (how, seed) => {
    const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    const birds = createBirds(land, { rnd }), me = { x: at[0], z: at[1], speed: 0, sit: false }; let t = 0, near = 0, n = 0, songs = 0;
    for (let k = 0; k < 150 * 15; k++) {
      t += 1 / 15;
      if (how === 'sit') me.sit = true; else { const a = t * 0.16; me.x = at[0] + Math.cos(a) * 20; me.z = at[1] + Math.sin(a) * 20; me.speed = 3.2; }
      songs += birds.step(1 / 15, t, me, () => 1).filter((s) => !s.alarm && !s.call && t > 75).length;
      if (t > 75 && k % 15 === 0) { n++; near += birds.list.filter((b) => !b.chick && Math.hypot(b.x - me.x, b.z - me.z) < 14).length; }
    }
    return { near: near / n, songs, ease: birds.ease, birds, me, t, rnd };
  };
  const S = [3, 5, 8, 13], sat = S.map((s) => visit('sit', s)), strode = S.map((s) => visit('stride', s)), mean = (a, k) => a.reduce((s, x) => s + x[k], 0) / a.length;
  ok('sit still and more birds come in close than if you stride about', mean(sat, 'near') > mean(strode, 'near') * 1.5, `${mean(sat, 'near').toFixed(1)} against ${mean(strode, 'near').toFixed(1)} within 14 m`);
  ok('and there is more singing', mean(sat, 'songs') > mean(strode, 'songs') * 1.3, `${mean(sat, 'songs')} songs against ${mean(strode, 'songs')} in 75 s`);
  const v = sat[0], b = v.birds.list.find((q) => !q.chick && q.style !== 'hawk'), r0 = v.birds.nearAt(b, v.me);
  b.stare = 1; const r1 = v.birds.nearAt(b, v.me); v.birds.thank(b); const r2 = v.birds.nearAt(b, v.me); v.birds.hum(); const r3 = v.birds.nearAt(b, v.me);
  ok('a bird stared at leaves sooner; one thanked, or hummed to, later', r1 > r0 && r2 < r0 && r3 < r2, [r0, r1, r2, r3].map((x) => x.toFixed(1)).join(', ') + ' m');
  { // answering in its own song: once it sings back, and again too soon it leaves
    const w = visit('sit', 21), a = w.birds.list.find((q) => q.pair && !q.chick && !q.to && q.style === 'perch') || w.birds.list.find((q) => q.pair && !q.chick); let t = w.t, back = false;
    const one = w.birds.answer(a); for (let k = 0; k < 120; k++) { t += 0.05; if (w.birds.step(0.05, t, w.me, () => 1).some((s) => s.b === a && s.reply)) back = true; }
    const n0 = w.birds.nearAt(a, w.me), two = w.birds.answer(a), n1 = w.birds.nearAt(a, w.me);
    ok('answered once it sings back; answered again too soon it has had enough', one && back && !two && n1 > n0 && a.to && !a.reply, `${a.def.name}, lets you within ${n0.toFixed(1)} m, then ${n1.toFixed(1)} m`);
    const Ear = await import('../js/lifelist.js'), d = a.def; let done = 0;
    for (let k = 0; k < Ear.SONGS + 5; k++) if (Ear.listen(d)) done++;
    const c1 = Ear.knows(d); Ear.thank(d); const c2 = Ear.knows(d); Ear.meet(d, 'here'); const c3 = Ear.knows(d);
    ok('a song is known only once it is heard out, thanked and met', !done && !c1 && !c2 && c3 && Ear.heardOut(d) === Ear.SONGS);
  }
  // a warning goes out from bird to bird, and takes time to
  const about = v.birds.list.filter((q) => !q.chick && q.style !== 'hawk' && Math.hypot(q.x - v.me.x - 5, q.z - v.me.z) < 85).length;
  v.birds.ring(v.me.x + 5, v.me.z, 90, 'walker'); const far = () => v.birds.list.filter((q) => q.alert > v.t).length; let t = v.t; const at0 = far();
  const cries = []; for (let k = 0; k < 8; k++) { t += 0.05; cries.push(...v.birds.step(0.05, t, v.me, () => 1)); } const early = far();
  for (let k = 0; k < 70; k++) { t += 0.05; cries.push(...v.birds.step(0.05, t, v.me, () => 1)); }
  ok('a warning spreads outward and some birds pass it on', far() > early && early >= at0 && cries.some((c) => c.call === 'walker'), `${early} birds alert after 0.4 s, ${far()} of ${about} about after 4 s, ${cries.filter((c) => c.call).length} calls`);
  const h = strode[1]; h.birds.hawk = { x: h.me.x + 20, z: h.me.z, y: 9 }; const cr = h.birds.step(0.05, h.t + 0.05, h.me, () => 1);
  ok('a hawk sends its own', h.birds.list.some((q) => q.hawked) && cr.every((c) => c.call !== 'walker' || c.b), `${h.birds.list.filter((q) => q.hawked).length} birds, ${cr.filter((c) => c.call === 'hawk').length} calls`);
}
ok('walking leaves the land as it was', state() === before);
console.log(failed ? `\n${failed} failed` : '\nall passed');
process.exit(failed ? 1 : 0);
