// The birds as a walker meets them. The sim says which birds are on the land and where they nest, feed or winter; it does
// not say which twig a wren is on. This does: each bird near the walker perches, walks, swims, hovers or soars as its
// body and its country suit, moves on when it likes, and leaves if it is walked up to. Nothing here feeds back into the
// sim, so a walk never changes a land. No drawing, no sound: js/walk.js asks where the birds are and who is singing.
import { cx, cy } from './hex.js';
import { T } from './data.js';
import { M, LAND_W, LAND_H, leafEdge } from './walkland.js';
import { TORSO } from './birdart.js';

const hsh = (i, k = 0) => { const x = Math.sin(i * 127.1 + k * 311.7 + 17.3) * 43758.5453; return x - Math.floor(x); };
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const HEAR = 150; // metres: past this a song is lost
const KEEP = 290, DROP = 350, MOST = 170;

export const massOf = (def) => (def.art.mm && def.art.mm.mass) || def.mass || 30;
// Small birds are drawn over life size, or no one would find them without glass: a wren 2.4 times, a crow 1.7, a heron
// 1.35, a swan 1.2. Among themselves they keep their order.
export const enlarge = (def) => clamp(2.4 * Math.pow(massOf(def) / 20, -0.12), 1.2, 2.5);
// How near a walker gets before a bird goes. Bigger birds leave sooner. The curve is the game's own.
export const fleeAt = (def) => clamp(1.6 * Math.pow(massOf(def), 0.36), 3.2, 45);
export const lengthOf = (def) => (TORSO * Math.cbrt(massOf(def)) * 1.6) / 1000; // metres, body and head

// how a bird of this body gets about
export function styleOf(def) {
  const a = def.art, s = a.shape || 'song';
  if (a.perch === 'float') return 'swim';
  if (s === 'hummer') return 'hover';
  if (s === 'swallow') return 'hawk';
  if (s === 'cling') return 'trunk';
  if (s === 'raptor') return 'soar';
  if (['heron', 'stork', 'ibis', 'flamingo'].includes(s) || (s === 'shore' && a.perch === 'water')) return 'wade';
  if (s === 'shore' || s === 'quail' || s === 'crane' || s === 'ratite' || s === 'goose' || s === 'screamer') return 'walk';
  if (a.perch === 'ground') return 'ground'; // a songbird that feeds on the ground and sings from a perch
  if (a.perch === 'reed') return 'reed';
  return 'perch';
}
const SPEED = { hover: 9, hawk: 9, soar: 10, swim: 12, wade: 9 };

export function createBirds(land, opts = {}) {
  let L = land;
  const rnd = opts.rnd || Math.random;
  const list = [], byKey = new Map(), migrants = [];
  let sync = 0, singT = 0;

  function water(x, z) { return L.heightAt(x, z) < -0.25; }
  function plant(x, z, r, kinds, tall) {
    let best = null, bs = -1;
    L.near(x, z, r, (p) => { if (!kinds.includes(p.k)) return; const s = rnd() + (tall ? p.h / 14 : 0); if (s > bs) { bs = s; best = p; } });
    return best;
  }
  // a place for this bird to be, near where it lives: { x, y, z, on } (on: the plant it is in, 'water', 'ground')
  function spot(b, top = false) {
    const st = b.style, ax = b.ax, az = b.az, reach = b.reach;
    const rand = (r) => { const a = rnd() * 6.283, d = Math.sqrt(rnd()) * r; return [clamp(ax + Math.cos(a) * d, -40, LAND_W + 40), clamp(az + Math.sin(a) * d, -40, LAND_H + 40)]; };
    const inPlant = (p, high) => {
      if (p.k === 'reed') return { x: p.x, y: p.y + p.h * 0.86, z: p.z, on: p };
      if (p.k === 'house' || p.k === 'box' || p.k === 'bigbox' || p.k === 'platform' || p.k === 'flag') return { x: p.x, y: p.y + p.h, z: p.z, on: p };
      if (p.k === 'snag') return { x: p.x, y: p.y + p.h * (high ? 1 : 0.8), z: p.z, on: p };
      if (p.k === 'shrub') return { x: p.x + (rnd() - 0.5) * p.w * 0.5, y: p.y + p.h * 1.0, z: p.z + (rnd() - 0.5) * p.w * 0.5, on: p, twig: true }; // on top
      // in the leaves it would never be seen: birds sit at the crown's edge, or on its top to sing
      const a = rnd() * 6.283, f = high ? (p.k === 'fir' ? 0.99 : p.k === 'bare' ? 0.8 : 0.95) : 0.45 + rnd() * 0.4;
      const rim = p.k === 'bare' ? p.w * 0.45 * (1 - f) + 0.1 : leafEdge(p, f, a) * 1.16 + 0.12;
      return { x: p.x + Math.cos(a) * rim, y: p.y + p.h * f, z: p.z + Math.sin(a) * rim, on: p, twig: true };
    };
    if (st === 'trunk') { const p = plant(ax, az, reach, ['tree', 'bare', 'fir', 'snag']); if (p) { const y = Math.min(p.h * (p.k === 'fir' ? 0.2 : 0.42), 1.6 + rnd() * 4), f = y / p.h; return { x: p.x, y: p.y + y, z: p.z, on: p, trunk: p.w * (p.k === 'snag' ? 0.62 - 0.42 * f : p.k === 'fir' ? 0.13 - 0.125 * f : p.k === 'bare' ? 0.09 - 0.074 * f : 0.1 - 0.082 * f) }; } } // the trunk's own half-width at that height
    if (st === 'swim') { for (let k = 0; k < 14; k++) { const [x, z] = rand(reach); if (water(x, z)) return { x, y: 0, z, on: 'water' }; } }
    if (st === 'wade') { for (let k = 0; k < 18; k++) { const [x, z] = rand(reach), h = L.heightAt(x, z); if (h > -0.45 && h < 0.3) return { x, y: h, z, on: 'ground' }; } }
    if (st === 'reed') { const p = plant(ax, az, reach, ['reed']) || plant(ax, az, reach, ['shrub']); if (p) return inPlant(p, true); }
    if (st === 'walk' || (st === 'ground' && !top && rnd() < 0.7)) { for (let k = 0; k < 10; k++) { const [x, z] = rand(reach * 0.7), h = L.heightAt(x, z); if (h > 0.02) return { x, y: h, z, on: 'ground' }; } }
    if (st === 'hover') { const p = plant(ax, az, reach, ['shrub', 'tree']); if (p) { const s = inPlant(p, false); s.y += 0.2; s.on = 'air'; return s; } }
    const low = b.def.nest === 'shrub' || b.def.home === 'scrub';
    const p = plant(ax, az, reach, low ? ['shrub', 'tree', 'bare', 'fir', 'snag', 'house'] : ['tree', 'bare', 'fir', 'snag'], top || st === 'soar') || plant(ax, az, reach * 1.6, ['shrub', 'tree', 'bare', 'fir', 'snag', 'house', 'reed', 'rock'], top);
    if (p) return p.k === 'rock' ? { x: p.x, y: p.y + p.h * 0.8, z: p.z, on: p } : inPlant(p, top || st === 'soar' || (p.k !== 'house' && rnd() < 0.3));
    const [x, z] = rand(reach * 0.5), h = L.heightAt(x, z);
    return h < -0.25 ? { x: ax, y: Math.max(0, L.heightAt(ax, az)), z: az, on: 'ground' } : { x, y: h, z, on: 'ground' };
  }

  function add(key, def, ax, az, reach, extra = {}) {
    const b = { key, def, style: styleOf(def), ax, az, reach, E: enlarge(def), flee: fleeAt(def), seed: hsh(list.length + def.name.length, ax | 0) * 1000, x: ax, y: 0, z: az, hx: 1, hz: 0, fly: false, flap: 1, walk: 0, until: 0, song: 0, scale: 1, roost: false, ...extra };
    if (def.size <= 2 || b.style === 'ground') b.hop = true;
    const s = spot(b); Object.assign(b, { x: s.x, y: s.y, z: s.z, at: s }); b.until = rnd() * 9;
    const a = rnd() * 6.283; b.hx = Math.cos(a); b.hz = Math.sin(a);
    list.push(b); byKey.set(key, b);
    return b;
  }

  // who is near enough to be here
  function gather(px, pz) {
    const want = new Set(), sim = L.sim;
    const close = (x, z) => (x - px) ** 2 + (z - pz) ** 2 < KEEP * KEEP;
    const see = (key, def, x, z, reach, extra) => {
      if (!close(x, z)) return;
      want.add(key);
      if (!byKey.has(key) && list.length < MOST) add(key, def, x, z, reach, extra);
    };
    for (const p of sim.pairs) {
      const x = cx(p.tile) * M, z = cy(p.tile) * M, reach = clamp(18 + p.def.range * 13, 26, 62);
      for (let k = 0; k < 2; k++) if (p.ad[k].ph !== 5) see(`p${p.id}:${k}`, p.def, x, z, reach, { pair: p, k });
      // this year's young, out of the nest and still about
      for (let k = 0; k < Math.min(3, p.fledgedYear || 0); k++) if (sim.season() < 3) see(`y${p.id}:${k}`, p.def, x, z, 26, { young: true, scale: 0.88 });
      if (p.def.precocial && p.st === 'nestling') for (let k = 0; k < Math.min(8, p.chicks); k++) see(`c${p.id}:${k}`, p.def, x, z, 26, { chick: k + 1, of: `p${p.id}:1`, scale: 0.42 });
    }
    for (const w of sim.wintering) for (let f = 0; f < w.tiles.length; f++) {
      const i = w.tiles[f], n = Math.min(16, w.ns ? w.ns[f] : w.n), x = cx(i) * M, z = cy(i) * M;
      for (let q = 0; q < n; q++) see(`w${w.def.id}:${f}:${q}`, w.def, x, z, 14 + Math.sqrt(n) * 5, { guest: true });
    }
    for (const g of migrants) see(g.key, g.def, g.x, g.z, 24, { guest: true });
    for (let i = list.length - 1; i >= 0; i--) {
      const b = list[i];
      if (want.has(b.key) || (!close(b.ax, b.az) && (b.x - px) ** 2 + (b.z - pz) ** 2 < DROP * DROP && still(b))) continue;
      list.splice(i, 1); byKey.delete(b.key);
    }
  }
  const still = (b) => (b.pair ? L.sim.pairs.includes(b.pair) : true);
  // migrants down for the day after a passage dawn, near where the walker is, so that a morning out can find them
  function passage(defs, px, pz) {
    migrants.length = 0;
    (defs || []).forEach((def, k) => { for (let q = 0; q < 3; q++) { const a = rnd() * 6.283, d = 30 + rnd() * 120; migrants.push({ key: `m${def.id}:${q}`, def, x: clamp(px + Math.cos(a) * d, 20, LAND_W - 20), z: clamp(pz + Math.sin(a) * d, 20, LAND_H - 20) }); } });
    sync = 0;
  }

  function go(b, to, fast = 1) {
    const d = Math.hypot(to.x - b.x, to.z - b.z, to.y - b.y);
    const foot = b.at && b.at.on === 'ground' && to.on === 'ground' && d < 16 && fast === 1, swim = b.at && b.at.on === 'water' && to.on === 'water' && d < 26 && fast === 1;
    b.from = { x: b.x, y: b.y, z: b.z }; b.to = to; b.t = 0;
    const v = foot ? clamp(lengthOf(b.def) * 2.6, 0.35, 1.3) : swim ? 0.55 : (SPEED[b.style] || 7.5) * fast;
    b.dur = Math.max(0.35, d / v); b.foot = foot || swim; b.fly = !b.foot; b.swim = swim;
    b.lift = b.foot ? 0 : clamp(d * 0.12, 0.5, 9);
    if (d > 0.01) { b.hx = (to.x - b.x) / Math.hypot(to.x - b.x, to.z - b.z || 1e-4); b.hz = (to.z - b.z) / Math.hypot(to.x - b.x || 1e-4, to.z - b.z); }
    const n = Math.hypot(b.hx, b.hz) || 1; b.hx /= n; b.hz /= n;
  }

  // One frame. me: { x, z, speed } the walker; light(x): is the day there yet; env: { dark, hour } how the sky stands.
  // Returns the songs begun this frame: [{ b, near }].
  function step(dt, now, me, light) {
    const songs = [];
    if (now > sync) { sync = now + 1; gather(me.x, me.z); }
    for (const b of list) {
      const day = light(b.x) > 0.5, awake = b.def.nocturnal ? !day : day;
      const dist = Math.hypot(b.x - me.x, b.z - me.z);
      if (b.song > 0) b.song -= dt;
      // the first light on it: a pair's bird sings (the dawn line, js/dawnlight.js holds the order on the map)
      if (day && b.wasDay === false && b.pair && b.k === 0 && !b.def.invader) b.dawn = now + 0.3 + hsh(b.seed) * 9;
      b.wasDay = day;
      if (b.dawn && now > b.dawn) { b.dawn = 0; if (dist < HEAR) { songs.push({ b, dawn: true }); b.song = 3; } }
      if (b.chick) { // the brood follows its mother in a line
        const m = byKey.get(b.of);
        if (m) { const back = 0.5 + b.chick * 0.42; const tx = m.x - m.hx * back, tz = m.z - m.hz * back; const k = Math.min(1, dt * 2.2), mx = tx - b.x, mz = tz - b.z; if (Math.hypot(mx, mz) > 0.12) { const n = Math.hypot(mx, mz); b.hx = mx / n; b.hz = mz / n; } b.x += mx * k; b.z += mz * k; b.y = Math.max(b.style === 'swim' ? 0 : -9, L.heightAt(b.x, b.z)); b.walk += dt * 6; }
        continue;
      }
      // walked up to: off it goes, and not back at once
      const near = b.flee * (me.speed > 5 ? 1.7 : me.speed > 0.4 ? 1 : 0.55) * (b.young ? 0.6 : 1);
      if (dist < near && !(b.fly && b.t < b.dur) && b.style !== 'hawk') {
        const a = Math.atan2(b.z - me.z, b.x - me.x) + (rnd() - 0.5) * 1.3, d = 24 + rnd() * 22 + b.flee;
        const sx = b.ax, sz = b.az, r = b.reach;
        b.ax = clamp(b.x + Math.cos(a) * d, -30, LAND_W + 30); b.az = clamp(b.z + Math.sin(a) * d, -30, LAND_H + 30); b.reach = 14;
        let to = spot(b);
        if (Math.hypot(to.x - me.x, to.z - me.z) < near * 1.2) to = { x: b.ax, z: b.az, y: Math.max(L.heightAt(b.ax, b.az), 0), on: water(b.ax, b.az) ? 'water' : 'ground' };
        b.ax = sx; b.az = sz; b.reach = r;
        go(b, to, 1.35); b.flushed = now; b.soar = 0;
        songs.push({ b, alarm: true });
        continue;
      }
      if (b.style === 'hawk' && awake) { // swallows and swifts: never still
        b.fly = true; const s = b.seed, w = 0.16 + hsh(s, 2) * 0.05, r = b.reach * 0.75, u = now * w + s;
        const x = b.ax + Math.sin(u * 2.1) * r + Math.sin(u * 5.3 + s) * 7, z = b.az + Math.cos(u * 1.7) * r + Math.cos(u * 4.1) * 7, y = Math.max(0, L.heightAt(x, z)) + 4.5 + Math.sin(u * 3.3) * 2.6 + Math.sin(u * 7) * 0.8;
        const dx = x - b.x, dz = z - b.z, n = Math.hypot(dx, dz); if (n > 1e-4) { b.hx = dx / n; b.hz = dz / n; }
        b.x = x; b.y = y; b.z = z; b.flap = Math.sin(now * 0.9 + s) > 0.1 ? 1 : 0.12; b.t = 0; b.dur = 0; b.at = { on: 'air' };
      } else if (b.soar && now < b.soar) { // a hawk on a rising circle
        b.fly = true; b.flap = Math.sin(now * 0.5 + b.seed) > 0.93 ? 1 : 0;
        const k = Math.min(1, dt * 0.35), u = now * 0.24 + b.seed, r = 26 + 12 * hsh(b.seed, 3), x = b.ax + Math.cos(u) * r, z = b.az + Math.sin(u) * r;
        const nx = b.x + (x - b.x) * k * 2, nz = b.z + (z - b.z) * k * 2, n = Math.hypot(nx - b.x, nz - b.z); if (n > 1e-4) { b.hx = (nx - b.x) / n; b.hz = (nz - b.z) / n; }
        b.x = nx; b.z = nz; b.y += (L.heightAt(b.ax, b.az) + 34 - b.y) * k * 0.6; b.bank = 0.35; b.at = { on: 'air' };
      } else if (b.to) {
        b.t += dt; const f = clamp(b.t / b.dur, 0, 1), g = b.foot ? f : f * f * (3 - 2 * f), p = b.from, q = b.to;
        b.x = p.x + (q.x - p.x) * g; b.z = p.z + (q.z - p.z) * g; b.y = p.y + (q.y - p.y) * g + Math.sin(f * Math.PI) * b.lift;
        if (b.foot) { b.y = b.swim ? 0 : L.heightAt(b.x, b.z); b.walk += dt * 7; }
        else { const low = Math.max(0, L.heightAt(b.x, b.z)) + 0.5; if (f < 0.85 && f > 0.15 && b.y < low) b.y = low; b.flap = b.style === 'soar' ? (f < 0.4 ? 1 : 0.1) : massOf(b.def) < 60 ? (Math.sin(b.t * 9) > -0.35 ? 1 : 0.1) : 1; b.bank = 0; }
        if (f >= 1) { b.at = q; b.to = null; b.fly = false; b.foot = false; b.x = q.x; b.y = q.y; b.z = q.z; b.until = now + stay(b, awake); }
      } else {
        b.fly = b.style === 'hover' && awake; b.flap = 1;
        if (b.at.on === 'water') b.y = Math.sin(now * 1.1 + b.seed) * 0.015;
        if (now > b.until) {
          b.until = now + stay(b, awake);
          if (!awake) continue; // roosting
          const r = rnd();
          if (b.style === 'soar' && r < 0.45) { b.soar = now + 25 + rnd() * 40; continue; }
          if (r < 0.22) { b.hx = -b.hx; b.hz = -b.hz; } // turns round and stays
          else go(b, spot(b));
        }
      }
    }
    // singing through the day: one bird within earshot, now and then; often in the first light, seldom at noon
    if (now > singT) {
      const day = light(me.x) > 0.5, se = L.sim.season();
      singT = now + (day ? 1.1 + rnd() * 2.4 : 3 + rnd() * 5) * (se === 3 ? 2.4 : se === 2 ? 1.6 : 1);
      const can = list.filter((b) => !b.chick && !b.young && !b.def.invader && !b.song && (b.def.nocturnal ? !day : light(b.x) > 0.5) && (b.pair || rnd() < 0.3) && Math.hypot(b.x - me.x, b.z - me.z) < HEAR && (se !== 3 || b.def.winterSong || rnd() < 0.35));
      if (can.length) { const b = can[(rnd() * can.length) | 0]; b.song = 3; songs.push({ b }); }
    }
    return songs;
  }
  const stay = (b, awake) => (awake ? { swim: 5, walk: 3, ground: 3, hover: 1.6, trunk: 5, wade: 12, soar: 18, reed: 9 }[b.style] || 6 : 30) * (0.5 + rnd());

  return {
    list, step, passage, spot,
    setLand(l) { L = l; sync = 0; for (const b of list) if (!b.to && b.at && b.at.on !== 'air' && b.at.on !== 'water') { const s = spot(b); Object.assign(b, { x: s.x, y: s.y, z: s.z, at: s }); } },
  };
}
