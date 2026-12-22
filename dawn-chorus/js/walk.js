// On foot. The land at eye level: walk it, sit in it, listen. Birds are met the way they are met outdoors, by keeping the
// eyes wide, catching something at the edge, and glancing at it. Staring closes the view in and drives the bird off; so does
// hurrying. Sitting still opens the view and brings the land back (js/walkbirds.js holds how the birds take it). Past the
// edge of a kept land is the next quarter-degree square of the map, so the whole continent can be walked. This file is the
// walker: controls, eyes, time and light, the birds' voices, the life list and the way from square to square. It changes
// nothing on a land; the sim is only read.
import { cx, cy, dist as hexDist, WORLD_W } from './hex.js';
import { T, isSprawl } from './data.js';
import { SWEEP, DUSK, NIGHT, STEP } from './sim.js';
import { M, LAND_W, LAND_H, buildLand, seasonOf, tileAt, sightline } from './walkland.js';
import { createStage } from './walkgl.js';
import { createBirds, HEAR, enlarge, lengthOf, massOf } from './walkbirds.js';
import { portraitEl } from './birdart.js';
import { sunAt, dateOf, dayNumber, localDate } from './sun.js';
import { placeAt } from './atlas.js';
import * as Land from './land.js';
import * as Life from './lifelist.js';

const RAD = Math.PI / 180, EYE = 1.65, SEAT = 0.95, FOV = 60 * RAD, OPEN = 18 * RAD, GLASS = 9 * RAD; // binoculars: about seven times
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
  const me = { x: 0, z: 0, y: 0, yaw: 90 * RAD, pitch: 0.02, vx: 0, vz: 0, speed: 0, bob: 0, zoom: 0, sit: false, going: 0, wide: 0.5, eye: EYE,
    sees: (x, y, z) => { const dx = x - me.x, dy = y - me.y, dz = z - me.z; return sightline(land, me.x, me.y, me.z, dx, dy, dz, Math.hypot(dx, dy, dz)); } };
  const keys = new Set(), calm = matchMedia('(prefers-reduced-motion: reduce)');
  let on = false, stage = null, land = null, birds = null, light = null, clock = 0, home = null, built = 0, busy = false;
  let glass = false, glassKey = false, target = null, held = 0, seen = 0, last = null, heard = null, known = null, humAt = -9, sayT = 0, hawkAt = 0, hunters = [], looks = 0, eyesOn = false, stepAt = 0, edge = null, edgeSay = '', cardT = 0, marks = [], over = [], sparks = new Float32Array(0), lands = null, landsAt = 0, hint = 0;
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
    hint = 18; $('wkHint').textContent = matchMedia('(pointer: coarse)').matches ? 'Left thumb walks, right thumb looks. Sit, and the birds come back. Catch one at the edge of your eye, then glance at it. Don\u2019t stare.' : 'W A S D to walk, drag to look, C to sit. Sit a while and the birds come back. Catch one at the edge of your eye, then glance at it. Don\u2019t stare.';
    canvas.focus({ preventScroll: true });
  }
  async function close() {
    if (!on) return;
    on = false; keys.clear(); glass = glassKey = false; stick.x = stick.y = 0; stick.id = look.id = -1; sit(false);
    if (document.pointerLockElement === canvas) document.exitPointerLock();
    document.body.classList.remove('walking'); root.hidden = true; $('wkMeet').classList.remove('show');
    if (home && G.keep && G.keep.land !== home.land) await G.do.openAt(home.land, home.visit); // however far, the map is home
  }
  // The land under foot has changed: a new square, or a new game.
  function rebind(fresh, at) {
    land = buildLand(G.sim); stage.setLand(land); birds = createBirds(land); built = clock; target = null; held = 0; marks = []; over = []; last = heard = known = null; hawkAt = clock + 70 + Math.random() * 90;
    if (at) {
      Object.assign(me, at); // come in on dry ground, if there is any along this edge
      const inZ = me.x < 12 || me.x > LAND_W - 12;
      for (let k = 1; k < 260 && land.heightAt(me.x, me.z) < 0.05; k++) { const s = (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 6; if (inZ) me.z = clamp(at.z + s, 4, LAND_H - 4); else me.x = clamp(at.x + s, 4, LAND_W - 4); }
      [me.x, me.z] = land.push(me.x, me.z, 0.6);
    } else if (fresh) begin();
    me.y = ground() + me.eye;
    const se = G.sim.season(), g = G.sim.guests, pl = G.place;
    // the hawks here, this season, that live mostly on birds
    hunters = (pl ? (se === 3 ? pl.species.filter((d) => d.resident).concat(pl.winter) : se === 1 ? pl.species : pl.species.concat(pl.passing)) : []).filter((d) => d.art.shape === 'raptor' && !d.nocturnal && d.diet && d.diet[6] >= 0.5);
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
    else if (k === 'c' || k === 'x') { if (!e.repeat) sit(!me.sit); }
    else if (k === 'h') { if (!e.repeat) hum(); }
    else if (k === 'r') { if (!e.repeat) answer(); }
    else if (k === 't') { if (!e.repeat) thank(); }
    else if (k === 'e') crossOver();
    else if (k === 'g') { e.preventDefault(); guide(); }
    else if (k === 'm') G.do.toggleMute();
    else if (k === 'escape') close();
  });
  window.addEventListener('keyup', (e) => { keys.delete(e.key.toLowerCase()); if (e.key === ' ' && glassKey) { glassKey = false; setGlass(false); } });
  window.addEventListener('blur', () => { keys.clear(); if (glassKey) { glassKey = false; setGlass(false); } });
  const setGlass = (v) => { glass = v; root.classList.toggle('glass', v); $('wkGlass').setAttribute('aria-pressed', v); };
  const turn = (dx, dy, k = 0.0032) => { const f = k * (1 - 0.86 * me.zoom); me.yaw = wrap(me.yaw + dx * f); me.pitch = clamp(me.pitch - dy * f, -1.25, 1.35); };
  // While the browser takes the pointer it can report the mouse at 0, 0, and just after, one great leap: the view holds still.
  let lockedAt = 0, takingTill = 0;
  document.addEventListener('pointerlockchange', () => { lockedAt = performance.now(); takingTill = 0; });
  document.addEventListener('pointerlockerror', () => { takingTill = 0; });
  canvas.addEventListener('pointerdown', (e) => {
    if (!on) return;
    canvas.focus({ preventScroll: true });
    if (e.pointerType === 'mouse') {
      if (e.button === 2) { setGlass(true); return; }
      if (document.pointerLockElement !== canvas) { takingTill = performance.now() + 1500; try { const p = canvas.requestPointerLock(); if (p && p.catch) p.catch(() => { takingTill = 0; }); } catch (err) { takingTill = 0; /* dragging still looks */ } }
    } else if (stick.id < 0 && e.clientX < innerWidth * 0.45 && e.clientY > innerHeight * 0.4) {
      stick.id = e.pointerId; stick.cx = e.clientX; stick.cy = e.clientY; canvas.setPointerCapture(e.pointerId);
      const s = $('wkStick'); s.style.left = e.clientX + 'px'; s.style.top = e.clientY + 'px'; s.classList.add('on'); return;
    }
    if (look.id < 0) { look.id = e.pointerId; look.x = e.clientX; look.y = e.clientY; try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* locked already */ } }
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!on || typing()) return;
    if (document.pointerLockElement === canvas) { if (e.timeStamp - lockedAt > 120 && Math.abs(e.movementX) < 250) turn(e.movementX, e.movementY, 0.0022); return; }
    if (e.pointerId === stick.id) {
      const dx = e.clientX - stick.cx, dy = e.clientY - stick.cy, n = Math.hypot(dx, dy) || 1, r = Math.min(1, n / 52);
      stick.x = (dx / n) * r; stick.y = (dy / n) * r; $('wkStick').firstElementChild.style.transform = `translate(${stick.x * 34}px, ${stick.y * 34}px)`;
    } else if (e.pointerId === look.id) { if (e.pointerType !== 'mouse' || performance.now() > takingTill) turn(e.clientX - look.x, e.clientY - look.y, e.pointerType === 'mouse' ? 0.0036 : 0.0058); look.x = e.clientX; look.y = e.clientY; }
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
  for (const [id, f] of [['wkSit', () => sit(!me.sit)], ['wkHum', () => hum()], ['wkAnswer', () => answer()], ['wkThank', () => thank()]]) $(id).addEventListener('click', () => { f(); canvas.focus({ preventScroll: true }); });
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

  // ---------- manners ----------
  function sit(v) { if (me.sit === v) return; me.sit = v; $('wkSit').setAttribute('aria-pressed', v); $('wkSit').firstElementChild.textContent = v ? 'Stand' : 'Sit'; }
  function tell(txt, secs = 2.6) { $('wkName').textContent = txt; $('wkName').classList.add('on'); sayT = clock + secs; }
  const calls = (b) => (Life.met(b.def) ? b.def.name : null);
  // Hum a tune of your own. The birds then know where you are.
  function hum() {
    if (clock - humAt < 3) return; humAt = clock;
    G.audio.hum(); birds.hum(); tell('You hum a tune of your own.');
  }
  // Answer a bird in its own song: the last one heard whose song is known. Copied badly it would send the bird off, so the
  // others wait.
  const recent = (h) => (h && clock - h.t < 30 && birds.list.includes(h.b) ? h.b : null);
  function answer() {
    if (clock - humAt < 3) return;
    const b = recent(known) || recent(heard);
    if (!b) { tell('No one to answer just now.'); return; }
    if (!Life.knows(b.def)) {
      const n = Life.heardOut(b.def), who = calls(b);
      tell(n < Life.SONGS || !who ? `${who ? `The ${who}\u2019s` : 'This'} song isn\u2019t yours yet. Keep listening${n ? `: ${n} of ${Life.SONGS}` : ''}.` : `You know the song. Thank the ${who} first.`, 3.6); return;
    }
    humAt = clock; G.audio.whistle(b.def);
    tell(birds.answer(b) ? `You answer the ${b.def.name}.` : `Too much. The ${b.def.name} has had enough of you.`, 3);
  }
  function learned(def) { G.audio.cue('find'); tell(`You know the ${def.name}\u2019s song now. You can answer it. Once is plenty.`, 6); syncAnswer(); }
  function syncAnswer() { const v = !!recent(known); if ($('wkAnswer').hidden === v) $('wkAnswer').hidden = !v; }
  // Give thanks: to the bird just noticed, or, with none about, to whatever is here.
  let thankAt = -9;
  function thank() {
    if (clock - thankAt < 1.2) return; thankAt = clock;
    const b = last && clock - last.t < 15 && birds.list.includes(last.b) ? last.b : null;
    if (b) { const first = !(clock - (b.thanked ?? -99) < 90); birds.thank(b); if (first) birds.settle(0.05); tell(calls(b) ? `Thank you, ${b.def.name}.` : 'Thank you, whoever you are.'); if (Life.thank(b.def)) learned(b.def); return; }
    const i = tileAt(me.x, me.z), t = i >= 0 ? G.sim.terr[i] : -1, names = G.sim.land && G.sim.land.names;
    tell(`Thank you, ${light.deg < -8 && light.line == null ? 'night' : light.line != null && me.x > light.line ? 'sun' : t === T.WATER ? 'water' : names && names[t] ? names[t].toLowerCase() : 'ground'}.`);
  }

  // ---------- eyes ----------
  // Where a bird stands in the view: x and y from -1 to 1 across it, off the angle from its middle, size its angular size.
  function place(cam, b) {
    const len = lengthOf(b.def) * b.E * b.scale, dx = (b.fly ? b.x : b.px ?? b.x) - cam.x, dy = b.y + len * 0.35 - cam.y, dz = (b.fly ? b.z : b.pz ?? b.z) - cam.z, d = Math.hypot(dx, dy, dz) || 1e-3;
    const sy = Math.sin(cam.yaw), cw = Math.cos(cam.yaw), sp = Math.sin(cam.pitch), cp = Math.cos(cam.pitch), t = Math.tan(cam.fov / 2);
    const f = dx * sy * cp + dy * sp - dz * cw * cp, r = dx * cw + dz * sy, u = -dx * sy * sp + dy * cp + dz * cw * sp;
    return { b, d, dx, dy, dz, f, x: r / (Math.max(f, 1e-3) * t * (innerWidth / innerHeight)), y: u / (Math.max(f, 1e-3) * t), off: Math.acos(clamp(f / d, -1, 1)), size: len / d, side: Math.atan2(r, dx * sy - dz * cw) };
  }
  const NAKED = 0.0115; // radians: smaller than this a bird can't be made out without glass
  const inSight = (cam, q) => q.f > 0 && Math.abs(q.x) < 0.98 && Math.abs(q.y) < 0.96 && q.size > (me.zoom > 0.5 ? cam.fov * 0.011 : NAKED);
  // the bird in the middle of the view, if one is there to be seen
  function find(cam) {
    let best = null, bs = 1;
    for (const b of birds.list.concat(over)) { const q = place(cam, b); if (!inSight(cam, q)) continue; const s = q.off / (cam.fov * 0.055 + q.size * 0.5); if (s < bs) { bs = s; best = q; } }
    return best && clear(cam, best) ? best.b : null;
  }
  // Looking, eight times a second. A bird at the edge of the eye is caught by its moving or its voice; once caught, a glance
  // toward it is enough to know it. One stared at head-on is learned slowly, and minds.
  function watch(cam, dt) {
    const all = birds.list.concat(over).map((b) => place(cam, b)).filter((q) => inSight(cam, q));
    // whether leaves are in the way is dear to ask, so ask for a few each time, the longest unasked first
    all.sort((a, b) => (a.b.asked || 0) - (b.b.asked || 0)); let asked = 0;
    for (const q of all) if (asked < 9 && clock - (q.b.asked || -9) > 0.5) { q.b.asked = clock; q.b.plain = clear(cam, q); asked++; }
    looks = 0; let mid = null, ms = 1;
    for (const q of all) {
      const b = q.b; if (!b.plain) continue;
      const m = q.off / (cam.fov * 0.055 + q.size * 0.5); if (m < ms) { ms = m; mid = q; }
      if (me.zoom < 0.5 && q.off > cam.fov * 0.17) {
        const stir = b.fly || b.to ? 3 : b.song > 0 ? 2.4 : 0.55;
        b.edge = (b.edge || 0) + dt * stir * (0.35 + me.wide);
        if (b.edge > 0.55) { b.glimpse = clock; looks++; }
      } else if (me.zoom < 0.5 && q.off < cam.fov * 0.13 && clock - (b.glimpse ?? -99) < 5) glance(b);
    }
    for (const b of birds.list) { if (!mid || mid.b !== b) b.stare = Math.max(0, (b.stare || 0) - dt * 0.6); if (b.edge) b.edge = Math.max(0, b.edge - dt * 0.12); }
    const t = mid && mid.b;
    if (t !== target) { target = t; held = 0; }
    if (t) {
      held += dt;
      if (mid.d < t.flee * 7) t.stare = Math.min(3, (t.stare || 0) + (held > 1.1 ? dt * 0.7 : 0));
      if (held > (me.zoom > 0.5 ? 1 : 2.8)) glance(t);
    }
  }
  function glance(b) {
    const again = last && last.b === b && clock - last.t < 3;
    last = { b, t: clock }; b.edge = 0; b.glimpse = -99;
    if (!Life.met(b.def)) learn(b); else if (!again && !sayT) tell(b.def.name, 1.7);
  }
  const clear = (cam, q) => sightline(land, cam.x, cam.y, cam.z, q.dx, q.dy, q.dz, q.d);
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
    if (s.call) G.audio.cue(s.call === 'hawk' ? 'seet' : 'chip', pan, gain); else { G.audio.sing(b.def, pan, gain); if (d < 60) { if (me.sit && birds.ease > 0.6 && !s.reply && Life.listen(b.def)) learned(b.def); heard = { b, t: clock }; if (Life.knows(b.def)) known = heard; if (!last || clock - last.t > 6) last = { b, t: clock }; } }
    const m = marks.find((x) => x.b === b); if (m) { m.t = clock; m.call = s.call; } else marks.push({ b, t: clock, call: s.call });
  }
  // The flocks the map shows overhead go over the walker, one after another: north in spring, south in fall.
  function flyover(dt) {
    const offers = G.sim.offers;
    // now and then a hawk that lives on birds comes through, low and fast, and the land hears of it before you see it
    if (clock > hawkAt && hunters.length && !over.length && light.day(me.x) > 0.5) {
      hawkAt = clock + 110 + Math.random() * 160;
      const def = someOf(hunters, 1)[0], a = Math.random() * 6.283, hx = Math.cos(a), hz = Math.sin(a), side = (10 + Math.random() * 24) * (Math.random() < 0.5 ? -1 : 1);
      over.push({ def, x: me.x - hx * 170 - hz * side, z: me.z - hz * 170 + hx * side, y: 0, hx, hz, fly: true, flap: 1, E: enlarge(def), scale: 1, seed: 1, left: 380, hunting: true, flee: 30, at: { on: 'air' } });
    }
    if (!over.length && offers.length && light.day(me.x) > 0.5 && Math.random() < dt * 0.09) {
      const o = offers[(Math.random() * offers.length) | 0], se = G.sim.season(), a = (se < 2 ? 0 : Math.PI) + (Math.random() - 0.5) * 0.7, hx = Math.sin(a), hz = -Math.cos(a), side = (Math.random() - 0.5) * 90, n = clamp(Math.round(o.n || 2), 1, 14);
      for (let k = 0; k < n; k++) {
        const row = Math.ceil(k / 2) * 3.2, lat = side + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 2.6;
        over.push({ def: o.def, x: me.x - hx * (230 + row) - hz * lat, z: me.z - hz * (230 + row) + hx * lat, y: land.heightAt(me.x, me.z) + 24 + Math.random() * 2 + (o.id % 5) * 4, hx, hz, fly: true, flap: 1, E: enlarge(o.def), scale: 1, seed: k * 1.7, t: 0, left: 520, at: { on: 'air' } });
      }
    }
    birds.hawk = over.find((b) => b.hunting) || null;
    for (const b of over) {
      if (b.hunting) { const s = 15 * dt; b.x += b.hx * s; b.z += b.hz * s; b.left -= s; const y = Math.max(0, land.heightAt(b.x, b.z)) + 8; b.y = b.y ? b.y + (y - b.y) * Math.min(1, dt * 1.5) : y; b.flap = Math.sin(clock * 2.2) > 0.1 ? 1 : 0.05; continue; }
      const s = 11 * dt; b.x += b.hx * s; b.z += b.hz * s; b.left -= s; b.y += Math.sin(clock * 0.9 + b.seed) * dt * 0.3; }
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
    const n = Math.max(1, Math.hypot(kx, kz)), wet = land.heightAt(me.x, me.z) < -0.12, run = keys.has('shift') || Math.hypot(stick.x, stick.y) > 0.97, going = Math.hypot(kx, kz) > 0.15;
    if (going && me.sit) sit(false);
    me.going = going ? me.going + dt : 0; // the first steps are slow ones
    const v = still ? 0 : (run ? 8 : me.going < 2.2 ? 1.5 : 3.2) * (wet ? 0.45 : 1) * (1 - 0.65 * me.zoom), sy = Math.sin(me.yaw), cyw = Math.cos(me.yaw), k = 1 - Math.exp(-dt * 9);
    me.vx += (((sy * kz + cyw * kx) / n) * v - me.vx) * k; me.vz += (((-cyw * kz + sy * kx) / n) * v - me.vz) * k;
    let nx = me.x + me.vx * dt, nz = me.z + me.vz * dt; [nx, nz] = land.push(nx, nz);
    me.x = clamp(nx, 1, LAND_W - 1); me.z = clamp(nz, 1, LAND_H - 1);
    me.speed = Math.hypot(me.vx, me.vz); me.bob += me.speed * dt;
    if (me.bob > stepAt) { stepAt = me.bob + (run ? 1.25 : 0.8); if (me.speed > 0.5) G.audio.cue(wet ? 'wade' : 'step', (Math.random() - 0.5) * 0.3); }
    me.eye += ((me.sit ? SEAT : EYE) - me.eye) * (1 - Math.exp(-dt * 3.5));
    // how open the eyes are: hurrying and staring close them, sitting opens them
    const open = clamp((me.speed > 5 ? 0 : me.speed > 1.9 ? 0.4 : me.speed > 0.4 ? 0.6 : me.sit ? 1 : 0.75) - (held > 1.1 && me.zoom < 0.5 ? Math.min(0.75, (held - 1.1) * 0.5) : 0), 0, 1);
    me.wide += (open - me.wide) * (1 - Math.exp(-dt * (open < me.wide ? 2.2 : 0.7)));
    me.y += (ground() + me.eye - me.y) * (1 - Math.exp(-dt * 11));
    me.zoom += ((glass ? 1 : 0) - me.zoom) * (1 - Math.exp(-dt * 10));
    const sway = calm.matches ? 0 : 1, tall = innerHeight > innerWidth ? 1.18 : 1;
    const cam = { x: me.x, z: me.z, y: me.y + Math.sin(me.bob * 4) * 0.028 * sway * Math.min(1, me.speed / 3), yaw: me.yaw + Math.sin(clock * 0.7) * 0.0012 * me.zoom * sway, pitch: me.pitch + Math.sin(clock * 0.9) * 0.001 * me.zoom * sway, fov: ((FOV + OPEN * me.wide) * (1 - me.zoom) + GLASS * me.zoom) * tall };
    // the birds
    if (!still) { for (const s of birds.step(dt, clock, me, light.day)) voice(s); flyover(dt); }
    flies();
    if (clock > seen) {
      seen = clock + 0.12;
      if (!still) watch(cam, 0.12);
      atEdge(); say(); syncAnswer();
    }
    $('wkTunnel').style.opacity = me.zoom > 0.5 ? 0 : (clamp((0.42 - me.wide) / 0.42, 0, 1) * 0.85).toFixed(3);
    if (sayT && clock > sayT) { sayT = 0; $('wkName').classList.remove('on'); }
    stage.draw(cam, { sun: light.sun, deg: light.deg, line: light.line }, over.length ? birds.list.concat(over) : birds.list, sparks, clock);
    compass(cam); eyes(cam);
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
  // What the edge of the eye catches: a stir past the side of the view, and a soft mark by a bird not yet looked at.
  const veil = $('wkEyes');
  function eyes(cam) {
    const w = veil.clientWidth, h = veil.clientHeight, c = veil.getContext('2d'); if (!w) return;
    if (veil.width !== w || veil.height !== h) { veil.width = w; veil.height = h; }
    if (eyesOn) { c.clearRect(0, 0, w, h); eyesOn = false; }
    if (me.zoom > 0.5) return;
    const half = Math.atan(Math.tan(cam.fov / 2) * (w / h));
    for (const b of birds.list.concat(over)) {
      const rx = b.x - me.x, rz = b.z - me.z, d = Math.hypot(rx, rz); if (d > 70) continue;
      const age = clock - (b.glimpse ?? -99), stir = b.fly || b.to ? 1 : b.song > 0 ? 0.8 : 0;
      if (age > 1.2 && !stir) continue;
      const q = place(cam, b);
      if (age <= 1.2 && q.f > 0 && Math.abs(q.x) < 1 && Math.abs(q.y) < 1) {
        const x = (q.x * 0.5 + 0.5) * w, y = (0.5 - q.y * 0.5) * h, r = clamp((q.size / cam.fov) * h * 0.8, 9, 60) + 5;
        c.globalAlpha = (1 - age / 1.2) * (Life.met(b.def) ? 0.3 : 0.75); c.strokeStyle = Life.met(b.def) ? '#9fd8d2' : '#f2dfae'; c.lineWidth = 1.5;
        c.beginPath(); c.arc(x, y, r, 0.5, 2.6); c.stroke(); c.beginPath(); c.arc(x, y, r, 3.64, 5.74); c.stroke(); eyesOn = true;
      } else if (stir && Math.abs(q.side) > half && Math.abs(q.side) < 1.85 && me.wide > 0.3) { // people see to about a right angle and a little more
        const left = q.side < 0, y = clamp((0.5 - (q.dy / d / Math.tan(cam.fov / 2)) * 0.5) * h, h * 0.12, h * 0.88), r = 70 + 90 * (1 - d / 70), a = stir * (me.wide - 0.3) * (1 - d / 70) * 0.75;
        const g = c.createRadialGradient(left ? 0 : w, y, 0, left ? 0 : w, y, r); g.addColorStop(0, `rgba(255, 240, 200, ${a.toFixed(3)})`); g.addColorStop(1, 'rgba(255, 240, 200, 0)');
        c.globalAlpha = 1; c.fillStyle = g; c.fillRect(left ? 0 : w - r, y - r, r, r * 2); eyesOn = true;
      }
    }
    c.globalAlpha = 1;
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
      const dx = m.b.x - me.x, dz = m.b.z - me.z, d = Math.hypot(dx, dz), a = Math.atan2(dx, -dz), off = wrap(a - cam.yaw), x = clamp(X(a), 8, w - 8), side = Math.abs(off) > span / 2, r = 2.5 + 4.5 * (1 - Math.min(1, d / HEAR)), age = clock - m.t, known = Life.met(m.b.def) && !m.call;
      c.globalAlpha = clamp(1.6 - age / 4, 0, 1) * (side ? 0.6 : 1); c.fillStyle = c.strokeStyle = m.call ? '#ef8f70' : known ? '#9fd8d2' : '#f2c46b'; c.lineWidth = 1.4;
      if (side) { const q = off < 0 ? -1 : 1; c.beginPath(); c.moveTo(x + q * 5, 9); c.lineTo(x - q * 3, 4); c.lineTo(x - q * 3, 14); c.fill(); } else { c.beginPath(); c.arc(x, 9, r, 0, 6.2832); known ? c.stroke() : c.fill(); if (age < 0.9) { c.globalAlpha *= 1 - age / 0.9; c.beginPath(); c.arc(x, 9, r + age * 9, 0, 6.2832); c.stroke(); } }
    }
    c.globalAlpha = 1; c.shadowBlur = 0; c.fillStyle = '#ece8dc'; c.beginPath(); c.moveTo(w / 2, 32); c.lineTo(w / 2 - 4, 38); c.lineTo(w / 2 + 4, 38); c.fill();
  }

  return {
    get on() { return on; }, open, close, frame,
    // main.js made a new sim while the walker is out: at says where the walker comes in
    rebind(at) { if (on && stage) rebind(!at, at); },
    onEvent(e) { if (on && e.type === 'passage' && e.defs) birds.passage(e.defs, me.x, me.z); },
    get state() { return { me, land, birds, light, over, edge, target, stage, find, place, clear, glance, hunters, looks, last, held, heard, known, clock, sendHawk() { hawkAt = 0; } }; },
  };
}
