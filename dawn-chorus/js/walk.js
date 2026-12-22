// On foot. The land at eye level: walk it, listen, find the singer, hold it in view until you know it. Past the edge of a
// kept land is the next quarter-degree square of the map, so the whole continent can be walked. This file is the walker:
// controls, time and light, the birds' voices, the life list and the way from square to square. It changes nothing on
// a land; the sim is only read.
import { cx, cy, dist as hexDist, WORLD_W } from './hex.js';
import { T, isSprawl } from './data.js';
import { SWEEP, DUSK, NIGHT, STEP } from './sim.js';
import { M, LAND_W, LAND_H, buildLand, leafEdge, seasonOf, tileAt } from './walkland.js';
import { createStage } from './walkgl.js';
import { createBirds, HEAR, enlarge, lengthOf, massOf } from './walkbirds.js';
import { portraitEl } from './birdart.js';
import { sunAt, dateOf, dayNumber, localDate } from './sun.js';
import { placeAt } from './atlas.js';
import * as Land from './land.js';
import * as Life from './lifelist.js';

const RAD = Math.PI / 180, EYE = 1.65, FOV = 62 * RAD, GLASS = 9 * RAD; // binoculars: about seven times
const TICKS = Math.round(30 / STEP);
export const WALK_PACE = 0.04; // a day watched on foot takes about twelve minutes
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const wrap = (a) => ((a + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI;
const WINDS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
const SIDES = { west: [0, -1], east: [0, 1], north: [1, 0], south: [-1, 0] };

// A square no one keeps, as anyone who walks in finds it: its seed comes from where it is and its first day is the first
// of last month, so everyone who comes this month walks the same land.
export function wildLand(cell, now = Date.now()) {
  const mid = Land.middle(cell), today = localDate(now, mid.lon), y = +today.slice(0, 4), m = +today.slice(5, 7);
  const first = `${m === 1 ? y - 1 : y}-${String(m === 1 ? 12 : m - 1).padStart(2, '0')}-01`;
  let s = (cell.lat4 * 73856093) ^ (cell.lon4 * 19349663); s = Math.imul(s ^ (s >>> 13), 1274126177); s = (s ^ (s >>> 16)) >>> 0;
  return { world: Land.WORLD, cell, seed: s, firstDay: first, engine: Land.ENGINE, actions: [], createdAt: first + 'T00:00:00.000Z' };
}
export const nextCell = (cell, side) => ({ lat4: cell.lat4 + SIDES[side][0], lon4: ((cell.lon4 + SIDES[side][1] + 720) % 1440 + 1440) % 1440 - 720 });

// The light: how high and where the sun stands, and where the dawn line is (metres, or null when it is not crossing).
export function lightOf(sim, keep, now = Date.now()) {
  let f = sim.ticks + clamp(sim.acc / STEP, 0, 1), ms = 0;
  if (keep) {
    const live = Land.tickAt(keep.land, now);
    if (!keep.watching && sim.ticks >= live) { ms = now; const a = Land.msAt(keep.land, live), b = Land.msAt(keep.land, live + 1); f = live + clamp((now - a) / (b - a), 0, 1); } else ms = Land.msAt(keep.land, f);
  }
  const d = (f % TICKS) / TICKS;
  let deg, az;
  if (keep) { const mid = Land.middle(keep.land.cell), s = sunAt(ms, mid.lat, mid.lon); deg = s.alt / RAD; az = s.az; } else {
    const top = [55, 70, 44, 28][sim.season()], u = clamp((d - SWEEP) / (DUSK - SWEEP), 0, 1);
    deg = d < SWEEP ? 1 + (d / SWEEP) * 9 : d < DUSK ? 10 + (top - 10) * Math.sin(Math.PI * Math.min(1, u * 1.03)) - u * 8 : 2 - ((d - DUSK) / (NIGHT - DUSK)) * 14;
    az = (90 + 180 * (d < SWEEP ? 0 : u)) * RAD;
  }
  const line = d < SWEEP ? (WORLD_W + 30 - (WORLD_W + 60) * (d / SWEEP)) * M : null;
  const raw = deg;
  if (line != null) { deg = Math.max(deg, 2 + (d / SWEEP) * 4); if (raw < 2) az = Math.min(az, 125 * RAD); } // behind the line it is morning
  const c = Math.cos(deg * RAD);
  return { d, deg, az, line, ms, sun: [Math.sin(az) * c, Math.sin(deg * RAD), -Math.cos(az) * c], day: (x) => (line != null ? (x > line ? 1 : 0) : deg > -4 ? 1 : 0) };
}

export function createWalk(G) {
  const $ = (id) => document.getElementById(id), root = $('walk'), canvas = $('wkView'), strip = $('wkCompass');
  const me = { x: 0, z: 0, y: 0, yaw: 90 * RAD, pitch: 0.02, vx: 0, vz: 0, speed: 0, bob: 0, zoom: 0 };
  const keys = new Set(), calm = matchMedia('(prefers-reduced-motion: reduce)');
  let on = false, stage = null, land = null, birds = null, light = null, clock = 0, home = null, built = 0, busy = false;
  let glass = false, glassKey = false, target = null, held = 0, seen = 0, stepAt = 0, edge = null, edgeSay = '', cardT = 0, marks = [], over = [], sparks = new Float32Array(0), lands = null, landsAt = 0, hint = 0;
  const stick = { x: 0, y: 0, id: -1 }, look = { id: -1, x: 0, y: 0 };

  // ---------- going out and coming in ----------
  function open() {
    if (on || busy) return;
    if (!stage) {
      try { stage = createStage(canvas); } catch (err) { console.warn('the walk could not be drawn:', err.message); }
      if (!stage) { G.ui.toast('This browser cannot draw the walk (it needs WebGL 2).', 'warn', -1, 7); return; }
      canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); stage = null; if (on) { close(); G.ui.toast('The walk lost its picture. Reload the page to go out again.', 'warn', -1, 8); } });
    }
    G.do.cancel();
    on = true; G.paused = false;
    home = G.keep ? { land: G.keep.land, visit: G.keep.visit } : null;
    document.body.classList.add('walking'); root.hidden = false;
    rebind(true); placeCard();
    hint = 14; $('wkHint').textContent = matchMedia('(pointer: coarse)').matches ? 'Left thumb walks, right thumb looks. Hold a bird in the ring to learn it.' : 'W A S D to walk, drag or click to look, Shift to run. Hold Space for binoculars, and hold a bird in the ring to learn it.';
    canvas.focus({ preventScroll: true });
  }
  async function close() {
    if (!on) return;
    on = false; keys.clear(); glass = glassKey = false; stick.x = stick.y = 0; stick.id = look.id = -1;
    if (document.pointerLockElement === canvas) document.exitPointerLock();
    document.body.classList.remove('walking'); root.hidden = true; $('wkMeet').classList.remove('show');
    if (home && G.keep && G.keep.land !== home.land) await G.do.openAt(home.land, home.visit); // however far, the map is home
  }
  // The land under foot has changed: a new square, or a new game.
  function rebind(fresh, at) {
    land = buildLand(G.sim); stage.setLand(land); birds = createBirds(land); built = clock; target = null; held = 0; marks = []; over = [];
    if (at) {
      Object.assign(me, at); // come in on dry ground, if there is any along this edge
      const inZ = me.x < 12 || me.x > LAND_W - 12;
      for (let k = 1; k < 260 && land.heightAt(me.x, me.z) < 0.05; k++) { const s = (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 6; if (inZ) me.z = clamp(at.z + s, 4, LAND_H - 4); else me.x = clamp(at.x + s, 4, LAND_W - 4); }
      [me.x, me.z] = land.push(me.x, me.z, 0.6);
    } else if (fresh) begin();
    me.y = ground() + EYE;
    const se = G.sim.season(), g = G.sim.guests;
    if ((se === 0 || se === 2) && g && g.passing.length) birds.passage(someOf(g.passing, 5), me.x, me.z); // the day's birds of passage
    syncBar();
  }
  // Birds on their way through, the commoner the likelier. The game's own draw: the walk's, not the sim's.
  function someOf(list, n) {
    const w = (d) => [0.05, 0.3, 1, 3][d.cls ?? 1] * (d.listedShare || 1), pool = list.slice(), out = [];
    while (out.length < n && pool.length) { let r = Math.random() * pool.reduce((s, d) => s + w(d), 0), k = 0; while (k < pool.length - 1 && (r -= w(pool[k])) > 0) k++; out.push(pool.splice(k, 1)[0]); }
    return out;
  }
  // Begin in the open, near the most nests, facing the east.
  function begin() {
    const sim = G.sim; let best = 0, bs = -1e9;
    for (let i = 0; i < sim.terr.length; i++) {
      const t = sim.terr[i]; if (t === T.WATER || isSprawl(t) || t === T.OLD) continue;
      let s = (t === T.MEADOW ? 2.5 : t === T.WOOD ? -4 : t === T.MARSH ? -1 : 0) - Math.abs(cx(i) / WORLD_W - 0.5);
      for (const p of sim.pairs) { const d = hexDist(i, p.tile); if (d > 0 && d < 7) s += 1 / (1 + d * 0.3); }
      for (const w of sim.wintering) for (const q of w.tiles) if (hexDist(i, q) < 5) s += 0.6;
      if (s > bs) { bs = s; best = i; }
    }
    me.x = cx(best) * M; me.z = cy(best) * M; me.yaw = 90 * RAD; me.pitch = 0.02;
    // a step or two aside if that is in a bush, with some open ground ahead
    let bx = me.x, bz = me.z, room = -1;
    for (let k = 0; k < 40 && room < 14; k++) {
      const a = k * 2.4, r = Math.sqrt(k) * 3, x = clamp(me.x + Math.cos(a) * r, 4, LAND_W - 4), z = clamp(me.z + Math.sin(a) * r, 4, LAND_H - 4); if (land.heightAt(x, z) < 0) continue;
      let free = 16; land.near(x, z, 22, (p) => { if (p.k === 'reed' || p.k === 'rock') return; const d = Math.hypot(p.x - x, p.z - z) - p.w, ahead = p.x > x && Math.abs(p.z - z) < (p.x - x) * 0.5; free = Math.min(free, ahead ? d : d < 1.5 ? 0 : 16); });
      if (free > room) { room = free; bx = x; bz = z; }
    }
    me.x = bx; me.z = bz;
  }
  const ground = () => Math.max(land.heightAt(me.x, me.z), -0.95);

  // ---------- the hands ----------
  const typing = () => G.ui.overlay;
  window.addEventListener('keydown', (e) => {
    if (!on || e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || typing()) return;
    const k = e.key.toLowerCase();
    if (/^arrow|^[wasd]$|^shift$/.test(k)) { keys.add(k); e.preventDefault(); }
    else if (k === ' ' || k === 'b') { if (!e.repeat) { if (k === 'b') setGlass(!glass); else { glassKey = true; setGlass(true); } } e.preventDefault(); }
    else if (k === 'e') crossOver();
    else if (k === 'g') { e.preventDefault(); guide(); }
    else if (k === 'm') G.do.toggleMute();
    else if (k === 'escape') close();
  });
  window.addEventListener('keyup', (e) => { keys.delete(e.key.toLowerCase()); if (e.key === ' ' && glassKey) { glassKey = false; setGlass(false); } });
  window.addEventListener('blur', () => { keys.clear(); if (glassKey) { glassKey = false; setGlass(false); } });
  const setGlass = (v) => { glass = v; root.classList.toggle('glass', v); $('wkGlass').setAttribute('aria-pressed', v); };
  const turn = (dx, dy, k = 0.0032) => { const f = k * (1 - 0.86 * me.zoom); me.yaw = wrap(me.yaw + dx * f); me.pitch = clamp(me.pitch - dy * f, -1.25, 1.35); };
  let lockedAt = 0; // some browsers report one great leap as they take the pointer
  document.addEventListener('pointerlockchange', () => { lockedAt = performance.now(); });
  canvas.addEventListener('pointerdown', (e) => {
    if (!on) return;
    canvas.focus({ preventScroll: true });
    if (e.pointerType === 'mouse') {
      if (e.button === 2) { setGlass(true); return; }
      if (document.pointerLockElement !== canvas) { try { const p = canvas.requestPointerLock(); if (p && p.catch) p.catch(() => {}); } catch (err) { /* dragging still looks */ } }
    } else if (stick.id < 0 && e.clientX < innerWidth * 0.45 && e.clientY > innerHeight * 0.4) {
      stick.id = e.pointerId; stick.cx = e.clientX; stick.cy = e.clientY; canvas.setPointerCapture(e.pointerId);
      const s = $('wkStick'); s.style.left = e.clientX + 'px'; s.style.top = e.clientY + 'px'; s.classList.add('on'); return;
    }
    if (look.id < 0) { look.id = e.pointerId; look.x = e.clientX; look.y = e.clientY; try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* locked already */ } }
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!on || typing()) return;
    if (document.pointerLockElement === canvas) { if (performance.now() - lockedAt > 120 && Math.abs(e.movementX) < 250) turn(e.movementX, e.movementY, 0.0022); return; }
    if (e.pointerId === stick.id) {
      const dx = e.clientX - stick.cx, dy = e.clientY - stick.cy, n = Math.hypot(dx, dy) || 1, r = Math.min(1, n / 52);
      stick.x = (dx / n) * r; stick.y = (dy / n) * r; $('wkStick').firstElementChild.style.transform = `translate(${stick.x * 34}px, ${stick.y * 34}px)`;
    } else if (e.pointerId === look.id) { turn(e.clientX - look.x, e.clientY - look.y, e.pointerType === 'mouse' ? 0.0036 : 0.0058); look.x = e.clientX; look.y = e.clientY; }
  });
  const lift = (e) => {
    if (e.button === 2 && e.pointerType === 'mouse') setGlass(false);
    if (e.pointerId === stick.id) { stick.id = -1; stick.x = stick.y = 0; $('wkStick').classList.remove('on'); $('wkStick').firstElementChild.style.transform = ''; }
    if (e.pointerId === look.id) look.id = -1;
  };
  canvas.addEventListener('pointerup', lift); canvas.addEventListener('pointercancel', lift);
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  canvas.addEventListener('wheel', (e) => { e.preventDefault(); setGlass(e.deltaY < 0); }, { passive: false });
  $('wkGlass').addEventListener('click', () => { setGlass(!glass); canvas.focus({ preventScroll: true }); });
  $('wkMap').addEventListener('click', () => close());
  $('wkGuide').addEventListener('click', () => guide());
  $('wkTime').addEventListener('click', async () => { if (!G.keep || busy) return; if (G.keep.watching) G.do.toNow(); else await reopen(G.keep.land, G.keep.visit, false, { x: me.x, z: me.z }); syncBar(); canvas.focus({ preventScroll: true }); });
  $('wkOn').addEventListener('click', () => crossOver());
  function guide(def) { if (document.pointerLockElement === canvas) document.exitPointerLock(); keys.clear(); G.ui.openGuide('birds', def); }
  function syncBar() { const b = $('wkTime'); b.hidden = !G.keep; if (G.keep) b.textContent = G.keep.watching ? 'Go to now' : 'This morning'; $('wkCount').textContent = Life.count(); }

  // ---------- from square to square ----------
  async function reopen(l, visit, live, at) {
    busy = true;
    const ok = await G.do.openAt(l, visit, live, at);
    busy = false;
    if (ok && on) syncBar();
    return ok;
  }
  async function crossOver() {
    if (!edge || !edge.place || busy) return;
    const { side, cell, place } = edge, same = (c) => c.lat4 === cell.lat4 && c.lon4 === cell.lon4;
    const at = { west: { x: LAND_W - 8 }, east: { x: 8 }, north: { z: LAND_H - 8 }, south: { z: 8 } }[side];
    let l = null, visit = null;
    if (G.saved && same(G.saved.cell)) l = G.saved;
    else {
      if (G.do.canSignIn()) { busy = true; try { if (!lands || Date.now() - landsAt > 300000) { lands = await G.do.lands(); landsAt = Date.now(); } } catch (err) { lands = lands || []; } busy = false; }
      const k = (lands || []).find((x) => x.land && same(x.land.cell) && x.did !== G.me);
      if (k) { l = k.land; visit = { did: k.did, name: k.handle ? '@' + k.handle : 'another keeper' }; } else { l = wildLand(cell); visit = { wild: true, name: 'No one' }; }
    }
    if (!on) return;
    if (await reopen(l, visit, true, { x: me.x, z: me.z, ...at })) { edge = null; placeCard(); }
    else G.ui.toast(`${place.label} would not open.`, 'warn', -1, 6);
  }
  // Which edge the walker stands at, and what lies past it.
  async function atEdge() {
    const lim = 14, side = !G.keep ? null : me.x < lim ? 'west' : me.x > LAND_W - lim ? 'east' : me.z < lim ? 'north' : me.z > LAND_H - lim ? 'south' : null;
    if (!side) { edge = null; return; }
    if (edge && edge.side === side && edge.from === G.keep.land) return;
    const cell = nextCell(G.keep.land.cell, side), mid = Land.middle(cell), e = (edge = { side, cell, from: G.keep.land, place: undefined });
    try { const near = await G.do.placeNear(mid.lat, mid.lon); e.place = near && near.playable ? near : null; } catch (err) { e.place = null; }
  }
  function placeCard() {
    const v = G.keep && G.keep.visit, b = $('wkPlace');
    b.innerHTML = '<b></b><span></span>'; b.firstChild.textContent = G.place ? G.place.label : 'The classic land';
    b.lastChild.textContent = !G.keep ? 'On foot' : v ? (v.wild ? 'No one keeps this land' : `${v.name}\u2019s land`) : 'Your land';
    b.classList.remove('show'); void b.offsetWidth; b.classList.add('show');
  }

  // ---------- knowing a bird ----------
  // The bird nearest the middle of the view, big enough in it to make out, with nothing in the way.
  function find(cam) {
    const fx = Math.sin(cam.yaw) * Math.cos(cam.pitch), fy = Math.sin(cam.pitch), fz = -Math.cos(cam.yaw) * Math.cos(cam.pitch);
    let best = null, bs = 1;
    for (const b of birds.list.concat(over)) {
      const len = lengthOf(b.def) * b.E * b.scale, dx = (b.fly ? b.x : b.px ?? b.x) - cam.x, dy = b.y + len * 0.35 - cam.y, dz = (b.fly ? b.z : b.pz ?? b.z) - cam.z, d = Math.hypot(dx, dy, dz);
      if (d < 0.5 || len / d / cam.fov < 0.011) continue;
      const off = Math.acos(clamp((dx * fx + dy * fy + dz * fz) / d, -1, 1)), tol = cam.fov * 0.055 + (len / d) * 0.5, s = off / tol;
      if (s < bs) { bs = s; best = { b, d, dx, dy, dz }; }
    }
    return best && clear(cam, best) ? best.b : null;
  }
  function clear(cam, q) {
    for (let s = 0.6; s < q.d - 0.35; s += Math.max(0.6, q.d / 60)) {
      const f = s / q.d, x = cam.x + q.dx * f, y = cam.y + q.dy * f, z = cam.z + q.dz * f; let hit = land.heightAt(x, z) > y;
      if (!hit) land.near(x, z, 9, (p) => {
        if (hit) return;
        const dx = x - p.x, dz = z - p.z, r = Math.hypot(dx, dz), h = (y - p.y) / p.h;
        if (h < 0 || h > 1) return;
        hit = p.k === 'house' ? r < p.w * 0.85 : r < leafEdge(p, h, Math.atan2(dz, dx)) || (p.k === 'tree' && h < 0.55 && r < p.w * 0.08);
      });
      if (hit) return false;
    }
    return true;
  }
  function learn(b) {
    hint = 0; $('wkHint').classList.remove('show');
    const fresh = Life.meet(b.def, G.place ? G.place.label : 'the classic land'), c = $('wkMeet');
    if (!fresh) return;
    c.replaceChildren();
    const p = portraitEl(b.def, 132, 106, false); p.style.cssText = ''; c.appendChild(p);
    const t = document.createElement('div'); t.className = 'f-text'; t.innerHTML = '<small></small><b></b><span></span>';
    t.children[0].textContent = `Met on foot, no. ${Life.count()}`; t.children[1].textContent = b.def.name; t.children[2].textContent = b.def.sci; c.appendChild(t);
    c.onclick = () => guide(b.def);
    c.classList.add('show'); clearTimeout(cardT); cardT = setTimeout(() => c.classList.remove('show'), 5200);
    G.audio.cue('find'); setTimeout(() => G.audio.sing(b.def, 0, 0.7, { force: true }), 420);
    syncBar();
  }

  // ---------- what is on the air ----------
  function voice(s) {
    const b = s.b, dx = b.x - me.x, dz = b.z - me.z, d = Math.hypot(dx, dz), br = Math.atan2(dx, -dz);
    const pan = Math.sin(br - me.yaw) * 0.85 * clamp(d / 6, 0, 1), gain = 1.25 * Math.pow(clamp(1 - d / HEAR, 0, 1), 1.7);
    if (s.alarm) { if (massOf(b.def) > 15) G.audio.cue('wings', pan); return; }
    if (gain < 0.02) return;
    G.audio.sing(b.def, pan, gain);
    const m = marks.find((x) => x.b === b); if (m) m.t = clock; else marks.push({ b, t: clock });
  }
  // The flocks the map shows overhead go over the walker, one after another: north in spring, south in fall.
  function flyover(dt) {
    const offers = G.sim.offers;
    if (!over.length && offers.length && light.day(me.x) > 0.5 && Math.random() < dt * 0.09) {
      const o = offers[(Math.random() * offers.length) | 0], se = G.sim.season(), a = (se < 2 ? 0 : Math.PI) + (Math.random() - 0.5) * 0.7, hx = Math.sin(a), hz = -Math.cos(a), side = (Math.random() - 0.5) * 90, n = clamp(Math.round(o.n || 2), 1, 14);
      for (let k = 0; k < n; k++) {
        const row = Math.ceil(k / 2) * 3.2, lat = side + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 2.6;
        over.push({ def: o.def, x: me.x - hx * (230 + row) - hz * lat, z: me.z - hz * (230 + row) + hx * lat, y: land.heightAt(me.x, me.z) + 24 + Math.random() * 2 + (o.id % 5) * 4, hx, hz, fly: true, flap: 1, E: enlarge(o.def), scale: 1, seed: k * 1.7, t: 0, left: 520, at: { on: 'air' } });
      }
    }
    for (const b of over) { const s = 11 * dt; b.x += b.hx * s; b.z += b.hz * s; b.left -= s; b.y += Math.sin(clock * 0.9 + b.seed) * dt * 0.3; }
    over = over.filter((b) => b.left > 0);
  }
  // Fireflies over the eastern meadows on summer nights.
  function flies() {
    const want = land.summer && (land.biome === 8 || land.biome === 15) && light.line == null && light.deg < -3 && light.deg > -40;
    if (!want) { if (sparks.length) sparks = new Float32Array(0); return; }
    const n = 150; if (sparks.length !== n * 4) sparks = new Float32Array(n * 4);
    for (let k = 0; k < n; k++) {
      const s = 60, ax = Math.sin(k * 91.7) * 9999, az = Math.sin(k * 37.3) * 9999, q = (v, c) => c + ((((v - c) % s) + s) % s) - s / 2;
      const x = q(ax + Math.sin(clock * 0.3 + k) * 3, me.x), z = q(az + Math.cos(clock * 0.27 + k * 2) * 3, me.z), t = land.groundAt(x, z);
      sparks[k * 4] = x; sparks[k * 4 + 2] = z; sparks[k * 4 + 1] = land.heightAt(x, z) + 0.6 + ((k * 0.37) % 1) * 1.8 + Math.sin(clock + k) * 0.2;
      sparks[k * 4 + 3] = t === T.WATER || isSprawl(t) ? 0 : Math.pow(Math.max(0, Math.sin(clock * 1.3 + k * 5.1)), 6);
    }
  }

  // ---------- one frame ----------
  function frame(dt) {
    if (!on || !stage) return;
    clock += dt; stage.pace(dt * 1000);
    const still = !!typing() || busy;
    light = lightOf(G.sim, G.keep);
    // the ground follows the season and whatever changes on the land
    if (clock - built > 5 && (land.version !== G.sim.landVersion || land.seasonKey !== keyOf(G.sim))) { land = buildLand(G.sim); stage.setLand(land); birds.setLand(land); built = clock; }
    // walking
    const kx = (keys.has('d') ? 1 : 0) - (keys.has('a') ? 1 : 0) + stick.x, kz = (keys.has('w') || keys.has('arrowup') ? 1 : 0) - (keys.has('s') || keys.has('arrowdown') ? 1 : 0) - stick.y;
    const spin = (keys.has('arrowright') ? 1 : 0) - (keys.has('arrowleft') ? 1 : 0); if (spin && !still) turn(spin * dt * 520, 0);
    const n = Math.max(1, Math.hypot(kx, kz)), wet = land.heightAt(me.x, me.z) < -0.12, run = keys.has('shift') || Math.hypot(stick.x, stick.y) > 0.97;
    const v = still ? 0 : (run ? 8 : 3.2) * (wet ? 0.45 : 1) * (1 - 0.65 * me.zoom), sy = Math.sin(me.yaw), cyw = Math.cos(me.yaw), k = 1 - Math.exp(-dt * 9);
    me.vx += (((sy * kz + cyw * kx) / n) * v - me.vx) * k; me.vz += (((-cyw * kz + sy * kx) / n) * v - me.vz) * k;
    let nx = me.x + me.vx * dt, nz = me.z + me.vz * dt; [nx, nz] = land.push(nx, nz);
    me.x = clamp(nx, 1, LAND_W - 1); me.z = clamp(nz, 1, LAND_H - 1);
    me.speed = Math.hypot(me.vx, me.vz); me.bob += me.speed * dt;
    if (me.bob > stepAt) { stepAt = me.bob + (run ? 1.25 : 0.8); if (me.speed > 0.5) G.audio.cue(wet ? 'wade' : 'step', (Math.random() - 0.5) * 0.3); }
    me.y += (ground() + EYE - me.y) * (1 - Math.exp(-dt * 11));
    me.zoom += ((glass ? 1 : 0) - me.zoom) * (1 - Math.exp(-dt * 10));
    const sway = calm.matches ? 0 : 1, tall = innerHeight > innerWidth ? 1.18 : 1;
    const cam = { x: me.x, z: me.z, y: me.y + Math.sin(me.bob * 4) * 0.028 * sway * Math.min(1, me.speed / 3), yaw: me.yaw + Math.sin(clock * 0.7) * 0.0012 * me.zoom * sway, pitch: me.pitch + Math.sin(clock * 0.9) * 0.001 * me.zoom * sway, fov: (FOV * (1 - me.zoom) + GLASS * me.zoom) * tall };
    // the birds
    if (!still) { for (const s of birds.step(dt, clock, me, light.day)) voice(s); flyover(dt); }
    flies();
    if (clock > seen) {
      seen = clock + 0.12;
      const t = still ? null : find(cam); if (t !== target) { target = t; held = 0; }
      const ring = $('wkRing'), known = t && Life.met(t.def);
      ring.classList.toggle('on', !!t); ring.classList.toggle('known', !!known);
      $('wkName').textContent = known ? t.def.name : t ? 'Hold it in view' : '';
      atEdge(); say();
    }
    if (target) { held += dt; if (!Life.met(target.def)) { $('wkRing').style.setProperty('--p', clamp(held / 1, 0, 1)); if (held >= 1) { learn(target); seen = 0; } } }
    stage.draw(cam, { sun: light.sun, deg: light.deg, line: light.line }, over.length ? birds.list.concat(over) : birds.list, sparks, clock);
    compass(cam);
    if (hint > 0) { hint -= dt; $('wkHint').classList.toggle('show', hint > 0); }
  }
  const keyOf = (sim) => { const [se, , f] = seasonOf(sim); return se + ':' + f; };
  function say() {
    const L = light, h = L.line != null ? (me.x > L.line ? 'Sunrise' : 'Before dawn') : L.deg < -6 ? 'Night' : L.deg < 0 ? (L.az > Math.PI ? 'Dusk' : 'First light') : L.deg < 8 ? (L.az > Math.PI ? 'Evening' : 'Early morning') : L.az < Math.PI * 0.94 ? 'Morning' : L.az < Math.PI * 1.08 ? 'Noon' : 'Afternoon';
    const i = tileAt(me.x, me.z), names = G.sim.land && G.sim.land.names, t = i >= 0 ? G.sim.terr[i] : -1, where = names && t >= 0 && names[t] ? names[t] : '';
    const txt = h + (where ? ', ' + where.toLowerCase() : ''); if ($('wkWhere').textContent !== txt) $('wkWhere').textContent = txt;
    const p = $('wkEdge'), key = edge && edge.place !== undefined ? edge.side + (edge.place ? edge.place.label : '-') : '';
    if (key !== edgeSay) { edgeSay = key; p.hidden = !key; if (key) { $('wkOn').hidden = !edge.place; $('wkEdgeText').textContent = edge.place ? `${edge.side[0].toUpperCase() + edge.side.slice(1)} of here: ${edge.place.label}` : `The land ends to the ${edge.side}: open water, or a square with too few birds on record.`; } }
    if ($('wkTime').hidden !== !G.keep || (G.keep && ($('wkTime').textContent === 'Go to now') !== !!G.keep.watching)) syncBar();
  }
  // The strip along the top: which way is which, and where the singing is coming from.
  function compass(cam) {
    const dpr = Math.min(2, devicePixelRatio || 1), w = strip.clientWidth, h = strip.clientHeight; if (!w) return;
    if (strip.width !== Math.round(w * dpr)) { strip.width = Math.round(w * dpr); strip.height = Math.round(h * dpr); }
    const c = strip.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, w, h);
    const span = 200 * RAD, X = (a) => w / 2 + (wrap(a - cam.yaw) / span) * w, fade = (x) => clamp(Math.min(x, w - x) / 46, 0, 1);
    c.textAlign = 'center'; c.shadowColor = 'rgba(6,9,18,0.8)'; c.shadowBlur = 4;
    for (let k = 0; k < 24; k++) { const x = X(k * 15 * RAD); if (x < 0 || x > w) continue; c.globalAlpha = fade(x) * (k % 3 ? 0.4 : 0.95); c.fillStyle = '#ece8dc'; if (k % 3) c.fillRect(x - 0.5, 22, 1, 5); else { c.font = `${k % 6 ? 400 : 600} ${k % 6 ? 11 : 14}px "IBM Plex Mono", ui-monospace, monospace`; c.fillText(WINDS[k / 3], x, 28); } }
    marks = marks.filter((m) => clock - m.t < 6);
    for (const m of marks) {
      const dx = m.b.x - me.x, dz = m.b.z - me.z, d = Math.hypot(dx, dz), a = Math.atan2(dx, -dz), off = wrap(a - cam.yaw), x = clamp(X(a), 8, w - 8), side = Math.abs(off) > span / 2, r = 2.5 + 4.5 * (1 - Math.min(1, d / HEAR)), age = clock - m.t, known = Life.met(m.b.def);
      c.globalAlpha = clamp(1.6 - age / 4, 0, 1) * (side ? 0.6 : 1); c.fillStyle = c.strokeStyle = known ? '#9fd8d2' : '#f2c46b'; c.lineWidth = 1.4;
      if (side) { const q = off < 0 ? -1 : 1; c.beginPath(); c.moveTo(x + q * 5, 9); c.lineTo(x - q * 3, 4); c.lineTo(x - q * 3, 14); c.fill(); } else { c.beginPath(); c.arc(x, 9, r, 0, 6.2832); known ? c.stroke() : c.fill(); if (age < 0.9) { c.globalAlpha *= 1 - age / 0.9; c.beginPath(); c.arc(x, 9, r + age * 9, 0, 6.2832); c.stroke(); } }
    }
    c.globalAlpha = 1; c.shadowBlur = 0; c.fillStyle = '#ece8dc'; c.beginPath(); c.moveTo(w / 2, 32); c.lineTo(w / 2 - 4, 38); c.lineTo(w / 2 + 4, 38); c.fill();
  }

  return {
    get on() { return on; }, open, close, frame,
    // main.js made a new sim while the walker is out: at says where the walker comes in
    rebind(at) { if (on && stage) rebind(!at, at); },
    onEvent(e) { if (on && e.type === 'passage' && e.defs) birds.passage(e.defs, me.x, me.z); },
    get state() { return { me, land, birds, light, over, edge, target, stage, find }; },
  };
}
