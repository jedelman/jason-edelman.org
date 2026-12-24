// Tally's crews, as beasts you can read, slip past, drop on and feed.
//
// Whose they are is the world's (custom/allegiance): a beast is watched, lured, robs, is intimidated and goes home only
// by firing, and every firing here is one the planner's own `watch`, `lure` and `intimidate` would make. What this file
// owns is the frame: where each beast sits, what it can see, how it stands, how it chases, and when her hands are quick
// enough. No dice: whether she was seen, and whether the offer was out in time, is all there is to it (design, "Timing
// is the attitude").
//
// The rules a player lives by, and what shows each one:
// - They see by the fog's own sum (weather.js), so what hides them hides her. In the vales the bank is cover; Tithe Hill
//   stands clear of it, so there it's ricks and the oak. A mark grows over a beast's head as it notices.
// - Nobeast looks up. From a roof or a limb she can hold still and read a crew, and nobeast sees her until it's
//   been given a reason to.
// - Running is heard. Walking isn't, until she's close enough to touch.
// - Each beast shows its motive before she's read it: the hungry one holds its belly, the bully shoves, the thief minds
//   its sack. Reading it gives her its tell in words, and what might move it.
// - Dropping among them is a threat. A bully she has read gives way to it, and goes home, unless its boss is there.
// - A hungry beast she has read will take food from her hand, even in the middle of rushing her.
import * as THREE from 'three';
import { thickness, fogAmount } from './weather.js';

const PAGE = 'player/page', TALLY = 'pole/tally', YES = 'status/yes';
export const CREWS = ['crew/edge', 'crew/hill', 'crew/mill', 'crew/culvert', 'crew/bridge', 'crew/halls', 'crew/holme', 'crew/pollard', 'crew/loft'];
export const FOODS = ['food/pasty', 'food/broth', 'food/crumble', 'food/cordial', 'food/stew1'];
const seenOf = (m) => `know/page/${m}`; // the planner's name for what the page has seen of a beast
const lerp = (a, b, k) => a + (b - a) * k, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const turn = (a, b, k) => { const d = Math.atan2(Math.sin(b - a), Math.cos(b - a)); return a + d * Math.min(1, k); };

// How a crew in the open plays. The rest (indoors, or on an island) keep to their places, as their tells say they do.
const SIGHT = [18, 12];        // how far a beast sees, in clear air and through the thick of the bank
const CONE = Math.cos(0.95);   // and how wide
const UP = 0.5;                // and how high: past this many radians above it, nobeast looks
const HEARD = 8;               // a run is heard this far off
const SPEED = { 'motive/dominance': 5.1, 'motive/plunder': 5.3, 'motive/hunger': 4.7, 'motive/opportunism': 4.3 };
const NOTICED = 0.3, LEASH = 27;
const READ = 1.5, READ_KNOWN = 0.45; // holding still this long reads a beast; a kind she's read before, sooner
const DROP = 2.4, SHOCK = 5.5; // a drop from this high is a threat to every beast this near

const COAT = [0x7a6a4e, 0x6b5a40, 0x8a7656, 0x5e5038];
const M = (c) => new THREE.MeshLambertMaterial({ color: c, flatShading: true });
const HELM = M(0xb89a4a), DARK = M(0x2a2620), SACK = M(0x9a8258), CLOTH = M(0x54483a);
const flat = (c) => new THREE.MeshBasicMaterial({ color: c, fog: false });
const PALE = new THREE.Color(0xf4ecd2), AMBER = new THREE.Color(0xffb030), RED = new THREE.Color(0xff3a1c);

/** One beast: a round body, a pot for a helmet, two arms that say what it wants. Faces +z. */
function figure(i, motive) {
  const g = new THREE.Group(), coat = M(COAT[i % COAT.length]), put = (geo, m, x, y, z, to = g) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); to.add(o); return o; };
  const size = motive === 'motive/dominance' ? 1.28 : motive === 'motive/opportunism' ? 0.92 : 1, thin = motive === 'motive/hunger' ? 0.78 : 1;
  const hips = new THREE.Group(); hips.scale.setScalar(size); g.add(hips);
  put(new THREE.SphereGeometry(0.34, 7, 5), coat, 0, 0.48, 0, hips).scale.set(thin, 1.35, thin);
  put(new THREE.CylinderGeometry(0.3 * thin, 0.36 * thin, 0.34, 7), CLOTH, 0, 0.42, 0, hips);
  const head = new THREE.Group(); head.position.set(0, 1.0, 0.06); hips.add(head);
  put(new THREE.SphereGeometry(0.22, 7, 5), coat, 0, 0, 0.02, head);
  const helm = put(new THREE.SphereGeometry(0.25, 7, 4, 0, Math.PI * 2, 0, Math.PI / 2), HELM, 0, 0.06, 0, head);
  const snout = put(new THREE.ConeGeometry(0.08, 0.24, 5), DARK, 0, -0.04, 0.26, head); snout.rotation.x = Math.PI / 2;
  const eyeM = flat(0xf4ecd2);
  for (const s of [-1, 1]) put(new THREE.SphereGeometry(0.035, 5, 3), eyeM, s * 0.1, 0.02, 0.2, head);
  const arms = [-1, 1].map((s) => { const j = new THREE.Group(); j.position.set(s * 0.3 * thin, 0.74, 0); hips.add(j); put(new THREE.CylinderGeometry(0.06, 0.05, 0.42, 5), coat, 0, -0.2, 0, j); return j; });
  if (motive === 'motive/plunder') { const k = put(new THREE.SphereGeometry(0.3, 6, 5), SACK, -0.42, 0.28, 0.24, hips); k.scale.set(1, 0.9, 1); put(new THREE.ConeGeometry(0.12, 0.2, 5), SACK, -0.42, 0.6, 0.24, hips); }
  // the mark that grows as it notices her
  const mark = new THREE.Group(), markM = flat(0xf4ecd2); mark.position.y = 1.75 * size; g.add(mark);
  const dot = put(new THREE.BoxGeometry(0.11, 0.11, 0.11), markM, 0, 0, 0, mark), bar = put(new THREE.BoxGeometry(0.12, 0.42, 0.12), markM, 0, 0.36, 0, mark);
  mark.visible = false;
  return { g, hips, head, helm, arms, eyeM, mark, markM, dot, bar, size };
}

export function makeCrews({ scene, lib, G, P, C, floorBelow, colliders, regionOf, placeName, name, clear, onCaught }) {
  const layer = new THREE.Group(); scene.add(layer);
  const beasts = new Map(); // member -> what the frame knows of it
  const learned = new Set(); // motives she has read, so the next of the kind is quicker
  let note = '', noteT = 0, focus = null, asleep = false, shake = 0;
  const tell = (text, t = 4.5) => { note = text; noteT = t; };
  const motiveOf = (m) => G.one(m, 'motive'), prop = (m, p) => G.one(motiveOf(m), p) === YES;
  const watched = (m) => G.one(seenOf(m), 'of') === m;
  // every beast of a crew, and every beast whose last crew it was: leaving retracts memberOf and asserts leftCrew, and
  // one that drifts to another crew has both
  const members = (crew) => {
    const out = new Set();
    for (const [k, alts] of G.w.facts) {
      const [s, p] = k.split('\u0000');
      if (!s.startsWith('member/') || !alts.some((v) => v.node === crew)) continue;
      if (p === 'memberOf' || (p === 'leftCrew' && !G.one(s, 'memberOf'))) out.add(s);
    }
    return [...out].sort();
  };
  const ground = (x, y, z) => { const h = floorBelow(x, y + 1.4, z, 7); return h ? h.point.y : y; };
  const held = () => FOODS.filter((f) => G.holds(f));
  const ray = new THREE.Raycaster().ray, dir = new THREE.Vector3();
  const blocked = (a, b) => { // is there anything solid between two points
    dir.subVectors(b, a); const L = dir.length(); if (L < 0.01) return false; dir.divideScalar(L);
    ray.origin.copy(a); ray.direction.copy(dir);
    return colliders().some((bvh) => bvh.raycastFirst(ray, THREE.DoubleSide, 0, L));
  };

  // ---------------------------------------------------------------- who stands where, from the world
  function seat(b, crew, i, n) {
    const camp = lib.camps[b.place], a = lib.anchors[b.place];
    b.live = !!camp; b.walk = null;
    if (!camp) { // indoors or on an island: a ring about the place, each looking out
      const t = (i / n) * Math.PI * 2 + CREWS.indexOf(crew), r = 2.6 + (i % 2) * 0.6;
      b.home.set(a.x + Math.cos(t) * r, a.y, a.z + Math.sin(t) * r); b.homeFace = Math.atan2(Math.cos(t), Math.sin(t));
      b.centre = { x: a.x, z: a.z };
    } else {
      b.centre = camp;
      const drifts = b.motive === 'motive/opportunism', walker = drifts ? i === 0 : i === n - 1 && b.motive === 'motive/hunger';
      if (walker) { b.walk = camp.walk; b.leg = 0; b.wait = 0; b.home.set(camp.walk[0][0], 0, camp.walk[0][1]); b.homeFace = Math.PI; }
      else { // round the fire and looking into it; the ones that drift keep to the edge, half turned away
        const sitting = b.motive === 'motive/hunger' ? n - 1 : 2, k = b.motive === 'motive/plunder' ? 1 : i;
        const t = camp.back + (drifts ? (i % 2 ? 1.5 : -1.5) : (k - (sitting - 1) / 2) * (sitting > 2 ? 0.72 : 1.5)), r = drifts ? 3.9 : 1.9 + (i % 2) * 0.35;
        b.home.set(camp.x + Math.cos(t) * r, 0, camp.z + Math.sin(t) * r);
        b.homeFace = drifts ? camp.drift + i * 0.5 : Math.atan2(camp.x - b.home.x, camp.z - b.home.z);
      }
      b.home.y = lib.height(b.home.x, b.home.z);
    }
    b.home.y = ground(b.home.x, b.home.y, b.home.z);
    const boss = lib.anchors[G.one(G.one(crew, 'bossedBy'), 'at')]; // which way its boss is, from where it sits
    b.boss = boss ? Math.atan2(Math.sin(Math.atan2(boss.x - b.home.x, boss.z - b.home.z) - b.homeFace), Math.cos(Math.atan2(boss.x - b.home.x, boss.z - b.home.z) - b.homeFace)) : 0;
  }
  function sync() {
    for (const crew of CREWS) {
      const at = G.one(crew, 'at'), all = members(crew);
      all.forEach((m, i) => {
        const loyal = G.one(m, 'leans') === TALLY, place = loyal ? at : G.one(m, 'at');
        let b = beasts.get(m);
        if (b && b.loyal && !loyal && b.place === G.at()) { // it has just left them: she sees it go
          b.loyal = false; b.mode = 'leave'; b.t = 0; b.aware = 0; b.to = place; b.f.helm.visible = false; // it puts its pot down, there and then
          return;
        }
        if (b && b.mode === 'leave') return;
        if (b && b.loyal === loyal && b.place === place) return;
        if (b) { layer.remove(b.f.g); beasts.delete(m); }
        if (!lib.anchors[place]) return;
        const motive = motiveOf(m), kind = all.filter((x) => motiveOf(x) === motive);
        b = { m, crew, motive, loyal, place, f: figure(i, motive), home: new THREE.Vector3(), homeFace: 0, face: 0, mode: 'idle', aware: 0, read: 0, t: 0, phase: i * 1.7, look: 0, last: new THREE.Vector3(), sees: false, speed: 0 };
        if (loyal) seat(b, crew, lib.camps[place] ? kind.indexOf(m) : i, lib.camps[place] ? kind.length : all.length);
        else guest(b);
        b.f.helm.visible = loyal; // a beast that has left Tally has put its pot down
        b.pos = b.f.g.position; b.pos.copy(b.home); b.face = b.homeFace;
        b.f.g.userData = { member: m, crew, loyal };
        layer.add(b.f.g); beasts.set(m, b);
      });
    }
    for (const d of dishes) d.g.visible = G.one(d.id, 'at') === 'place/library';
  }
  // The ones that left: at the Library they sit to Tamsin's table; at home they stand about it.
  function guest(b) {
    const others = [...beasts.values()].filter((x) => !x.loyal && x.place === b.place && x.mode === 'guest').length, a = lib.anchors[b.place], T = lib.table;
    b.mode = 'guest'; b.live = false;
    if (b.place === 'place/library' && others < 4) { b.home.set(T.x + 1.25, 0, T.z - T.len / 2 + 0.7 + others * 0.95); b.homeFace = -Math.PI / 2; }
    else { const t = others * 2.4 + 0.8, r = 2.4 + others * 0.35; b.home.set(a.x + Math.cos(t) * r, a.y, a.z + Math.sin(t) * r); b.homeFace = t; }
    b.home.y = ground(b.home.x, b.home.y, b.home.z); b.centre = b.home;
  }

  // ---------------------------------------------------------------- Tamsin's table: the larder's dishes, and Tamsin
  const dishes = FOODS.map((id, i) => {
    const g = new THREE.Group(), T = lib.table, put = (geo, c, y, sx = 1) => { const o = new THREE.Mesh(geo, M(c)); o.position.y = y; o.scale.x = sx; g.add(o); return o; };
    put(new THREE.CylinderGeometry(0.2, 0.16, 0.05, 8), 0xb8ae98, 0.03);
    if (id === 'food/pasty') put(new THREE.SphereGeometry(0.15, 7, 4, 0, Math.PI * 2, 0, Math.PI / 2), 0xc89048, 0.05, 1.5);
    else if (id === 'food/crumble') put(new THREE.CylinderGeometry(0.16, 0.14, 0.12, 8), 0xb0602c, 0.1);
    else if (id === 'food/cordial') put(new THREE.CylinderGeometry(0.06, 0.09, 0.3, 6), 0x8a2a44, 0.18);
    else if (id === 'food/broth') put(new THREE.CylinderGeometry(0.07, 0.1, 0.26, 6), 0xc8a04a, 0.16);
    else put(new THREE.CylinderGeometry(0.17, 0.11, 0.14, 8), 0x7a4a28, 0.1);
    g.position.set(T.x + 0.1 * (i % 2 ? 1 : -1), T.y, T.z - T.len / 2 + 0.5 + i * (T.len - 1) / (FOODS.length - 1));
    layer.add(g);
    return { id, g };
  });
  const tamsin = (() => { // a hedgehog, as in the 2D game
    const g = new THREE.Group(), put = (geo, c, x, y, z) => { const o = new THREE.Mesh(geo, M(c)); o.position.set(x, y, z); g.add(o); return o; };
    put(new THREE.SphereGeometry(0.42, 8, 6), 0x9a7a5a, 0, 0.55, 0.05).scale.set(1, 1.25, 0.95);
    const up = new THREE.Vector3(0, 1, 0), out = new THREE.Vector3();
    for (let k = 0; k < 44; k++) { // spines, over the top of her head and down her back
      const row = Math.floor(k / 9), a = Math.PI + (k % 9 - 4) * 0.36 + (row % 2) * 0.18, head = row === 4;
      out.set(Math.sin(a), head ? 0.9 : 0.35 + row * 0.12, Math.cos(a)).normalize();
      const o = put(new THREE.ConeGeometry(0.07, 0.34, 4), k % 2 ? 0x4a3828 : 0x5a4632, out.x * (head ? 0.2 : 0.38), head ? 1.28 : 0.28 + row * 0.27, out.z * (head ? 0.2 : 0.38) + (head ? 0.1 : 0.03)); o.quaternion.setFromUnitVectors(up, out);
    }
    put(new THREE.CylinderGeometry(0.34, 0.4, 0.5, 8), 0xe8dcc0, 0, 0.45, 0.09); // her apron
    put(new THREE.SphereGeometry(0.24, 7, 5), 0x9a7a5a, 0, 1.18, 0.12);
    put(new THREE.ConeGeometry(0.1, 0.24, 6), 0xa88a68, 0, 1.13, 0.38).rotation.x = Math.PI / 2;
    put(new THREE.SphereGeometry(0.045, 5, 3), 0x1e1a18, 0, 1.13, 0.51);
    for (const s of [-1, 1]) put(new THREE.SphereGeometry(0.03, 5, 3), 0x1e1a18, s * 0.1, 1.24, 0.32);
    g.position.set(lib.table.x + 0.4, 0, lib.table.z + lib.table.len / 2 + 0.9); g.rotation.y = 2.2;
    layer.add(g);
    return { g, greeted: false, sent: false };
  })();

  // ---------------------------------------------------------------- the camps' smoke: dark against the pale sky and tall, so a fire shows over a wall and out of the fog (near it she can see the fire, and the smoke thins away)
  const smokes = Object.entries(lib.camps).map(([place, c]) => {
    const mat = new THREE.MeshBasicMaterial({ color: 0x4e4642, transparent: true, opacity: 0.6, depthWrite: false }), y = lib.height(c.x, c.z);
    const puffs = Array.from({ length: 15 }, () => { const o = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), mat); layer.add(o); return o; });
    return { place, puffs, step(t, on) { mat.opacity = 0.6 * clamp((Math.hypot(C.pos.x - c.x, C.pos.z - c.z) - 18) / 16); if (mat.opacity === 0) on = false; puffs.forEach((o, i) => { const k = (t * 0.045 + i / puffs.length) % 1, w = 0.5 + k * 2.1; o.visible = on; o.position.set(c.x + k * 3.4 + Math.sin(t * 0.5 + i) * 0.25, y + 1.2 + k * 30, c.z + k * 0.8); o.scale.set(w, w * 1.5, w).multiplyScalar(Math.min(1, (1 - k) * 4)); o.rotation.y = i * 1.3 + t * 0.1; }); } };
  });

  // ---------------------------------------------------------------- what she's looking at: a pointer and a ring
  const pointer = new THREE.Mesh(new THREE.ConeGeometry(0.15, 0.28, 4), flat(0xf4ecd2)); pointer.rotation.x = Math.PI; scene.add(pointer);
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.62, 0.78, 28, 1), new THREE.MeshBasicMaterial({ color: 0xffd070, side: THREE.DoubleSide, fog: false, transparent: true, depthWrite: false })); ring.rotation.x = -Math.PI / 2; scene.add(ring);
  const burst = new THREE.Mesh(new THREE.RingGeometry(0.8, 1, 24, 1), new THREE.MeshBasicMaterial({ color: 0xf4ecd2, side: THREE.DoubleSide, transparent: true, opacity: 0, depthWrite: false })); burst.rotation.x = -Math.PI / 2; burst.visible = false; scene.add(burst);

  // ---------------------------------------------------------------- senses
  const eye = new THREE.Vector3(), her = new THREE.Vector3();
  const near = () => [...beasts.values()].filter((b) => b.loyal && b.place === G.at());
  const reachable = () => { const h = lib.hooks.find((k) => k.place === G.at()); return !h || P.pos.y < h.high; };
  /** What a beast makes of a body standing at p: how far, how far it can see through what lies between, and whether it does. */
  function sight(b, p) {
    her.set(p.x, p.y + 0.7, p.z); eye.set(b.pos.x, b.pos.y + 1.0 * b.f.size, b.pos.z);
    const dx = her.x - eye.x, dz = her.z - eye.z, flat = Math.hypot(dx, dz), d = Math.hypot(flat, her.y - eye.y);
    const range = lerp(SIGHT[0], SIGHT[1], thickness(eye.toArray(), her.toArray(), { clear }));
    const f = b.face + b.look, ahead = flat < 0.01 ? 1 : (Math.sin(f) * dx + Math.cos(f) * dz) / flat;
    const above = Math.atan2(her.y - eye.y, flat) > UP;
    const sees = d < range && (b.mode === 'chase' || b.mode === 'strike' || (ahead > CONE && !above) || (flat < 1.5 && Math.abs(her.y - eye.y) < 1.4)) && !blocked(eye, her);
    return { d, flat, range, above, sees };
  }
  function sense(b, dt, speed, running) {
    const { d, flat, range, above, sees } = sight(b, P.pos), alert = b.mode === 'chase' || b.mode === 'strike';
    b.sees = sees;
    const hears = running && P.grounded && flat < HEARD && !above;
    if (sees) b.aware = Math.min(1, b.aware + dt * (0.35 + 2.1 * (1 - d / range)) * (speed > 0.5 ? 1 : 0.6));
    else if (hears) b.aware = Math.min(1, b.aware + dt * 0.8);
    else b.aware = Math.max(0, b.aware - dt * (alert ? 0.16 : 0.28));
    if (sees || hears) b.last.copy(P.pos);
  }
  const rouse = (from) => { for (const o of near()) if (o !== from && o.live && o.mode !== 'chase' && o.mode !== 'strike' && o.mode !== 'flinch' && o.pos.distanceTo(from.pos) < 9) { o.aware = Math.max(o.aware, 0.75); o.last.copy(from.last); } };

  // ---------------------------------------------------------------- feet: along the ground, round what's solid, never off their own ground
  const probe = new THREE.Vector3(), step = new THREE.Vector3();
  function walk(b, tx, tz, v, dt) {
    const want = Math.atan2(tx - b.pos.x, tz - b.pos.z), L = Math.hypot(tx - b.pos.x, tz - b.pos.z);
    if (L < 0.15) { b.speed = 0; return true; }
    for (const off of [0, 0.6, -0.6, 1.2, -1.2, 1.9, -1.9]) {
      const a = want + off * (b.side || 1), s = Math.min(L, v * dt);
      step.set(b.pos.x + Math.sin(a) * s, b.pos.y, b.pos.z + Math.cos(a) * s);
      eye.set(b.pos.x, b.pos.y + 0.6, b.pos.z); probe.set(b.pos.x + Math.sin(a) * 0.8, b.pos.y + 0.6, b.pos.z + Math.cos(a) * 0.8);
      if (blocked(eye, probe)) continue;
      const y = ground(step.x, b.pos.y, step.z);
      step.y = y;
      if (Math.abs(y - b.pos.y) > 0.6 || (b.loyal && regionOf(step) !== b.place)) continue;
      if (off) b.side = Math.sign(off) * (b.side || 1); // keep going round the same way
      b.pos.copy(step); b.face = turn(b.face, a, dt * 9); b.speed = v;
      return false;
    }
    b.speed = 0;
    return false;
  }

  // ---------------------------------------------------------------- what each does
  function live(b, dt, speed, running) {
    b.t += dt;
    if (b.mode !== 'flinch' && b.live && !asleep) sense(b, dt, speed, running); else b.sees = false;
    const dx = P.pos.x - b.pos.x, dz = P.pos.z - b.pos.z, d = Math.hypot(dx, dz), level = Math.abs(P.pos.y - b.pos.y) < 1.3;
    const go = (mode) => { b.mode = mode; b.t = 0; };
    b.speed = 0;
    if (b.mode === 'idle' || b.mode === 'back') {
      if (b.aware >= 1) { go('chase'); rouse(b); return; }
      if (b.aware > NOTICED && b.live) { // it turns to look, and if it's surer, comes to see
        b.look = 0; b.face = turn(b.face, Math.atan2(b.last.x - b.pos.x, b.last.z - b.pos.z), dt * 4);
        if (b.aware > 0.62 && b.t > 0.6) walk(b, b.last.x, b.last.z, 1.7, dt);
        return;
      }
      if (b.walk) { // the one that keeps watch, to and fro
        if (b.wait > 0) { b.wait -= dt; b.look = Math.sin(time * 1.3) * 0.9; if (b.wait <= 0) { b.leg = 1 - b.leg; b.look = 0; } }
        else if (walk(b, b.walk[b.leg][0], b.walk[b.leg][1], 1.5, dt)) b.wait = 2.6;
      } else if (b.pos.distanceTo(b.home) > 0.3) walk(b, b.home.x, b.home.z, 2.2, dt);
      else { b.mode = 'idle'; b.face = turn(b.face, b.homeFace, dt * 3); }
    } else if (b.mode === 'chase') {
      const lost = !b.sees && b.aware < 0.25, far = Math.hypot(b.pos.x - b.centre.x, b.pos.z - b.centre.z) > LEASH;
      if (lost || far || P.mode === 'fly') { b.aware = Math.min(b.aware, 0.2); b.mode = 'back'; b.t = 0; return; }
      if (!reachable()) { // under her, looking up: it can't climb, and it won't wait for ever
        if (d > 3.2 + (b.phase % 1.5)) walk(b, b.last.x, b.last.z, SPEED[b.motive] || 4.5, dt); else b.face = turn(b.face, Math.atan2(dx, dz), dt * 6);
        b.aware = Math.max(0, b.aware - dt * 0.3);
        return;
      }
      const hangsBack = b.motive === 'motive/opportunism' && d < 4 && !near().some((o) => o !== b && (o.mode === 'strike' || (o.mode === 'chase' && o.motive !== b.motive && o.pos.distanceTo(P.pos) < 6)));
      if (hangsBack && b.t < 5) { b.face = turn(b.face, Math.atan2(dx, dz), dt * 6); return; } // it waits for somebeast else to go first
      if (d < 1.9 && level && b.sees) { go('strike'); b.aim = Math.atan2(dx, dz); return; }
      const T = b.sees ? P.pos : b.last;
      walk(b, T.x, T.z, SPEED[b.motive] || 4.5, dt);
    } else if (b.mode === 'strike') { // it rears back, then goes for her: there's time to be elsewhere, or to hold something out
      if (b.t < 0.5) b.face = turn(b.face, b.aim = Math.atan2(dx, dz), dt * 5);
      else if (b.t < 0.75) {
        const s = 9.5 * dt; step.set(b.pos.x + Math.sin(b.aim) * s, b.pos.y, b.pos.z + Math.cos(b.aim) * s); step.y = ground(step.x, b.pos.y, step.z);
        eye.set(b.pos.x, b.pos.y + 0.6, b.pos.z); probe.set(step.x + Math.sin(b.aim) * 0.3, b.pos.y + 0.6, step.z + Math.cos(b.aim) * 0.3);
        if (!blocked(eye, probe) && regionOf(step) === b.place && Math.abs(step.y - b.pos.y) < 0.6) b.pos.copy(step);
        if (d < 0.95 && level && P.mode === 'walk') caught(b);
      } else if (b.t > 1.35) go('chase');
    } else if (b.mode === 'flinch') {
      if (b.t < 0.3 && b.away !== undefined) { step.set(b.pos.x + Math.sin(b.away) * dt * 5, b.pos.y, b.pos.z + Math.cos(b.away) * dt * 5); step.y = ground(step.x, b.pos.y, step.z); if (Math.abs(step.y - b.pos.y) < 0.6 && regionOf(step) === b.place) b.pos.copy(step); }
      if (b.t > b.stun) { b.away = undefined; if (b.mood === 'calm') { b.mode = 'back'; b.aware = 0; } else { go('chase'); b.aware = 1; b.last.copy(P.pos); } }
    } else if (b.mode === 'leave') {
      const a = lib.anchors[b.to] || b.centre;
      if (b.t > 0.7) walk(b, a.x, a.z, b.runs ? 5.6 : 3, dt);
      if (b.t > (b.runs ? 4.5 : 6)) { layer.remove(b.f.g); beasts.delete(b.m); sync(); }
    }
  }
  /** Caught. The thief takes what she carries and is satisfied; anybeast else throws her out, and the world keeps the fall. */
  function caught(b) {
    const food = held()[0];
    if (food && prop(b.m, 'robs') && G.one(b.m, 'sated') !== YES && G.fire(robbery(b.m, food)).fired) { b.mode = 'flinch'; b.t = 0; b.stun = 4; b.mood = 'calm'; tell(`It has ${dish(food)} out of your satchel, and it's satisfied.`); return; }
    let n = 1; while (G.one(`event/fall${n}`, 'kind')) n++;
    G.fire({ machine: 'custom/falling', transition: 'fall', params: { who: PAGE, place: b.place, foe: G.one(b.m, 'memberOf'), lacked: 'demand/crowd', event: `event/fall${n}` } }); // the crew is the foe: it's what is `at` the place
    P.vel.set(Math.sin(b.aim) * 6, 6.5, Math.cos(b.aim) * 6);
    onCaught(b);
  }
  const calm = () => { for (const b of beasts.values()) if (b.loyal) { b.aware = 0; b.mode = 'back'; b.t = 0; } };

  // ---------------------------------------------------------------- the firings, as the planner makes them
  const base = (m) => ({ who: PAGE, member: m, crew: G.one(m, 'memberOf'), place: G.at() });
  const robbery = (m, food) => ({ machine: 'custom/allegiance', transition: 'rob', params: { ...base(m), motive: motiveOf(m), food } });
  const dish = (f) => (G.one(f, 'name') || f).replace(/ from (Tamsin's pot|the Library's larder)$/, '');
  const homeOf = (people) => { const out = []; for (const [k, alts] of G.w.facts) { const [s, p] = k.split('\u0000'); if (p === 'homeOf' && alts.some((v) => v.node === people)) out.push(s); } return out.sort()[0]; };
  const words = (m) => { // what might move it, from its motive's own facts
    if (prop(m, 'intimidated')) return 'It gives way to a show of strength.';
    if (prop(m, 'robs')) return "It'll take whatever you hold out, and stay.";
    if (prop(m, 'takesBribes')) return 'It would leave them for food.';
    if (prop(m, 'goesHome')) return 'It would sooner be home.';
    return '';
  };
  function watch(b) {
    if (!G.fire({ machine: 'custom/allegiance', transition: 'watch', params: { ...base(b.m), seen: seenOf(b.m) } }).fired) return;
    learned.add(b.motive);
    tell(`It ${G.one(b.m, 'tell')}. ${words(b.m)}`, 5.5);
  }
  /** She has come down from a height of `h`. Among a crew, that's a threat. */
  function landed(h) {
    const close = near().filter((b) => b.mode !== 'leave' && Math.hypot(b.pos.x - P.pos.x, b.pos.z - P.pos.z) < SHOCK && Math.abs(b.pos.y - P.pos.y) < 2);
    if (h < DROP || !close.length || !close[0].live) return;
    shake = 0.35; burst.visible = true; burst.position.copy(P.pos).setY(P.pos.y + 0.08); burst.userData.t = 0;
    for (const b of close) { b.mode = 'flinch'; b.t = 0; b.stun = 1.7 + (b.phase % 0.6); b.mood = 'angry'; b.away = Math.atan2(b.pos.x - P.pos.x, b.pos.z - P.pos.z); b.aware = 0.9; }
    const bully = close.find((b) => prop(b.m, 'intimidated') && watched(b.m)), unread = close.find((b) => prop(b.m, 'intimidated') && !watched(b.m));
    if (bully) {
      const people = G.one(bully.m, 'kin'), home = homeOf(people), boss = G.one(bully.crew, 'bossedBy');
      const r = G.fire({ machine: 'custom/allegiance', transition: 'intimidate', params: { ...base(bully.m), motive: bully.motive, boss, seen: seenOf(bully.m), people, home } });
      if (r.fired) {
        bully.runs = true; tell(`Its nerve breaks. It runs for home, to ${placeName(home)}.`, 5);
        for (const b of close) if (b !== bully) b.stun += 1.6; // and the rest watch the biggest of them run
      } else tell(`It won't break with ${name(boss)} there to see.`);
    } else if (unread) tell("One of them flinches harder than the rest. You hadn't read it, so you can't press it.");
    else tell('They scatter, but only for a moment.', 2.5);
  }
  /** An offer the world would allow: food in her satchel, and a hungry beast she has read, near enough to take it. */
  function offer() {
    const food = held()[0]; if (!food || P.mode !== 'walk') return null;
    let best = null, bd = 5;
    for (const b of near()) { const d = b.pos.distanceTo(P.pos) + (watched(b.m) ? 0 : 2.6); if (b.mode !== 'leave' && d < bd && Math.abs(b.pos.y - P.pos.y) < 1.6 && prop(b.m, 'takesBribes')) { best = b; bd = d; } }
    if (!best) return null;
    if (!watched(best.m)) return { text: `It's looking at ${dish(food)}. You haven't read it, so you don't know what it wants.` };
    const thief = near().find((b) => b.mode !== 'leave' && prop(b.m, 'robs') && G.one(b.m, 'sated') !== YES);
    const f = thief ? robbery(thief.m, food) : { machine: 'custom/allegiance', transition: 'lure', params: { ...base(best.m), motive: best.motive, food, seen: seenOf(best.m) } };
    return G.may(f).fired ? { text: `Hold out ${dish(food)}`, go: 'offer', f, food, to: best, thief } : null;
  }
  function offered(p) {
    if (p.thief) {
      const t = p.thief; t.pos.lerp(P.pos, 0.6); t.pos.y = ground(t.pos.x, t.pos.y, t.pos.z); t.mode = 'flinch'; t.t = 0; t.stun = 5; t.mood = 'calm'; p.to.mode = 'flinch'; p.to.t = 0; p.to.stun = 1; p.to.mood = 'angry';
      tell(`The one with the sack has ${dish(p.food)} before the other can reach it. It'll take nothing more.`, 5);
    } else {
      p.to.runs = false; tell(`It takes ${dish(p.food)}, puts its pot down, and goes to the Library's table.`, 5);
      for (const b of near()) if (b !== p.to && b.mode !== 'leave') { b.mode = 'flinch'; b.t = 0; b.stun = 1.6; b.mood = 'angry'; b.away = undefined; } // they stand and look after it
    }
  }
  // What Tamsin says: the 2D game's words, and with food in the satchel, who could use it, for as long as the world says they're there.
  const hungryMill = () => [...beasts.values()].some((b) => b.loyal && b.place === 'place/mill' && b.motive === 'motive/hunger');
  function talk() {
    if (held().length && hungryMill()) { tamsin.sent = true; tell('Tamsin: The crew at the mill are hungrier than you are. South gate, behind this hall, and down the lane.', 7); }
    else { tamsin.greeted = true; tell("Tamsin: Sit. Eat. You'll die better fed."); }
  }
  /** A dish on Tamsin's table, if she's by it, or Tamsin, if she's nearer. */
  function larder() {
    if (G.at() !== 'place/library') return null;
    let best = null, bd = 2.1;
    for (const d of dishes) { if (!d.g.visible) continue; const L = Math.hypot(d.g.position.x - P.pos.x, d.g.position.z - P.pos.z); if (L < bd) { bd = L; best = d; } }
    const td = Math.hypot(tamsin.g.position.x - P.pos.x, tamsin.g.position.z - P.pos.z);
    if (td < 2 && td < bd) return { text: 'Talk to Tamsin', go: 'talk' };
    if (!best) return null;
    const f = { machine: 'custom/taking', transition: 'take', params: { who: PAGE, place: 'place/library', thing: best.id } };
    return G.may(f).fired ? { text: `Take ${dish(best.id)}`, go: 'take', f } : null;
  }

  // ---------------------------------------------------------------- how each stands: its motive, in its body
  function pose(b, dt) {
    const f = b.f, t = time + b.phase, k = Math.min(1, dt * 10);
    let lean = 0, crouch = 0, aL = 0.15, aR = 0.15, headX = 0, headY = b.look, bob = Math.abs(Math.sin(t * 2.2)) * 0.03, z = 0;
    if (b.speed > 0.2) { bob = Math.abs(Math.sin(time * 9 + b.phase)) * 0.1; aL = Math.sin(time * 9 + b.phase) * 0.7; aR = -aL; lean = b.speed > 3 ? 0.3 : 0.08; }
    else if (b.mode === 'idle') {
      if (b.motive === 'motive/hunger') { lean = 0.22; headX = 0.35 + Math.sin(t * 0.7) * 0.12; aL = aR = -1.0; } // holds its belly and looks at the ground
      else if (b.motive === 'motive/dominance') { const s = (t % 4.2); if (s < 0.5) { z = Math.sin((s / 0.5) * Math.PI) * 0.7; aL = aR = -1.5; } else { headX = -0.18; aL = aR = 0.5; headY = clamp(b.boss + Math.sin(t * 0.8) * 0.2, -1.2, 1.2); } } // shoves, then watches the boss
      else if (b.motive === 'motive/plunder') { crouch = 0.16; lean = 0.35; headX = 0.3; headY = -0.7; aR = -0.9 + Math.sin(t * 5) * 0.25; aL = -0.6; } // counting what's in the sack
      else if (b.motive === 'motive/opportunism') { headY = Math.sin(t * 0.9) * 0.6; } // looks about for something better
      else if (b.motive === 'motive/kin') { headX = -0.1; headY = Math.sin(t * 0.25) * 0.4; aL = aR = 0; }
      else if (b.motive === 'motive/antisocial') { crouch = 0.24; headX = 0.4; aL = aR = -0.7; } // sits, and answers nobeast
      else if (b.motive === 'motive/revenge' && G.at() === b.place) b.face = turn(b.face, Math.atan2(P.pos.x - b.pos.x, P.pos.z - b.pos.z), dt * 2); // and doesn't look away
    }
    if (b.mode === 'guest') { crouch = b.place === 'place/library' ? 0.12 : 0; aL = aR = -0.7 + Math.sin(t * 3) * 0.2; headX = 0.2;
      if (G.at() === b.place && Math.hypot(P.pos.x - b.pos.x, P.pos.z - b.pos.z) < 5) { const a = Math.atan2(P.pos.x - b.pos.x, P.pos.z - b.pos.z) - b.face; headY = Math.atan2(Math.sin(a), Math.cos(a)); headX = -0.05; aL = aR = -0.35; } // it stops eating and looks at who's come in
    }
    if (b.mode === 'strike') { aL = aR = b.t < 0.5 ? -2.7 : -1.2; lean = b.t < 0.5 ? -0.3 : 0.6; }
    if (b.mode === 'flinch') { lean = b.away === undefined ? 0 : -0.35; aL = aR = b.away === undefined ? 0 : -2.2; }
    if (b.mode === 'chase' && !reachable()) { headX = -0.7; aR = -2.6 + Math.sin(t * 8) * 0.4; aL = -2.2; } // a fist shaken up at her
    b.look = b.walk && b.mode === 'idle' ? b.look : headY * (b.mode === 'idle' ? 1 : 0);
    f.hips.position.y = lerp(f.hips.position.y, bob - crouch, k); f.hips.position.z = lerp(f.hips.position.z, z, k); f.hips.rotation.x = lerp(f.hips.rotation.x, lean, k);
    f.head.rotation.x = lerp(f.head.rotation.x, headX, k); f.head.rotation.y = lerp(f.head.rotation.y, clamp(headY, -1.2, 1.2), k);
    f.arms[0].rotation.x = lerp(f.arms[0].rotation.x, aL, k); f.arms[1].rotation.x = lerp(f.arms[1].rotation.x, aR, k);
    f.g.rotation.y = b.face;
    const shown = b.loyal && b.live && b.mode !== 'leave' && (b.aware > 0.08 || b.mode === 'chase' || b.mode === 'strike'), hot = b.mode === 'chase' || b.mode === 'strike' ? 1 : b.aware;
    f.mark.visible = shown;
    if (shown) {
      if (hot < 0.5) f.markM.color.lerpColors(PALE, AMBER, hot * 2); else f.markM.color.lerpColors(AMBER, RED, (hot - 0.5) * 2);
      f.bar.scale.y = Math.max(0.05, hot); f.bar.position.y = 0.13 + 0.21 * f.bar.scale.y; f.mark.rotation.y = time * 2;
      f.eyeM.color.copy(f.markM.color);
    } else f.eyeM.color.copy(PALE);
  }

  let time = 0;
  /** One frame. `still` is whether she's holding still on her feet; `aim` is the way the camera looks. */
  function update(dt, { speed, running }) {
    time += dt; noteT = Math.max(0, noteT - dt); shake = Math.max(0, shake - dt);
    const here = G.at();
    for (const b of [...beasts.values()]) {
      if (b.place === here || b.mode === 'leave') live(b, dt, speed, running);
      else if (b.mode !== 'idle' && b.mode !== 'guest') { b.mode = 'idle'; b.aware = 0; b.pos.copy(b.home); }
      pose(b, dt);
    }
    // the beast she's looking at: the nearest to where the camera points, that she can truly see
    const lastFocus = focus;
    focus = null;
    if (P.mode === 'walk' && !asleep) {
      her.set(P.pos.x, P.pos.y + 1, P.pos.z);
      const fx = -Math.sin(C.yaw), fz = -Math.cos(C.yaw); let best = -9;
      for (const b of near()) {
        if (b.mode === 'leave') continue;
        const dx = b.pos.x - P.pos.x, dz = b.pos.z - P.pos.z, d = Math.hypot(dx, dz), up = P.pos.y - b.pos.y > 3;
        if (d > 24) continue;
        const facing = (dx * fx + dz * fz) / Math.max(0.01, d), s = facing - (watched(b.m) ? 1 : 0) - d * 0.006 + (b === lastFocus ? 0.06 : 0);
        if (facing < (up ? 0.35 : 0.75) || s < best) continue; // the ones she hasn't read come first
        eye.set(b.pos.x, b.pos.y + 1, b.pos.z);
        her.set(P.pos.x, P.pos.y + 1, P.pos.z); if (up) { const k = Math.min(1.1, d) / Math.max(0.01, d); her.x += dx * k; her.z += dz * k; } // from a height she leans out to look
        if (fogAmount(her.toArray(), eye.toArray(), { clear, haze: [60, 260] }) > 0.6 || blocked(her, eye)) continue;
        best = s; focus = b;
      }
      const f = focus, still = P.grounded && speed < 0.4;
      if (f && !watched(f.m) && f.mode !== 'chase' && f.mode !== 'strike' && f.mode !== 'flinch' && f.aware < 0.6) {
        if (still) f.read += dt / (learned.has(f.motive) || near().some((o) => o.motive === f.motive && watched(o.m)) ? READ_KNOWN : READ); else f.read = Math.max(0, f.read - dt);
        if (f.read >= 1) { watch(f); f.read = 0; }
      }
      for (const b of near()) if (b !== f) b.read = Math.max(0, b.read - dt * 0.7);
    }
    pointer.visible = ring.visible = !!focus;
    if (focus) {
      pointer.position.set(focus.pos.x, focus.pos.y + 1.55 * focus.f.size + (focus.f.mark.visible ? 1.0 : 0.15) + Math.sin(time * 4) * 0.05, focus.pos.z); pointer.rotation.y = time * 2;
      pointer.material.color.set(watched(focus.m) ? 0xffd070 : 0xf4ecd2);
      ring.position.set(focus.pos.x, focus.pos.y + 0.1, focus.pos.z);
      ring.geometry.setDrawRange(0, Math.round(28 * (watched(focus.m) ? 1 : clamp(focus.read))) * 6);
      ring.material.opacity = watched(focus.m) ? 0.4 : 0.9;
    }
    if (burst.visible) { burst.userData.t += dt; const k = burst.userData.t / 0.5; burst.scale.setScalar(1 + k * SHOCK); burst.material.opacity = 0.7 * (1 - k); if (k >= 1) burst.visible = false; }
    // Tamsin minds the pot, and looks up when she comes by (her words are the 2D game's)
    const td = Math.hypot(tamsin.g.position.x - P.pos.x, tamsin.g.position.z - P.pos.z);
    if (here === 'place/library' && td < 6) tamsin.g.rotation.y = turn(tamsin.g.rotation.y, Math.atan2(P.pos.x - tamsin.g.position.x, P.pos.z - tamsin.g.position.z), dt * 2.5);
    if (here === 'place/library' && td < 3.2 && !tamsin.greeted && time > 4) talk();
    else if (here === 'place/library' && td < 6 && !tamsin.sent && noteT <= 0 && held().length && hungryMill()) talk();
    for (const s of smokes) s.step(time, [...beasts.values()].some((b) => b.loyal && b.place === s.place));
  }
  /** The line under the picture: what she's just read or done, or what holding still would tell her. */
  function line() {
    if (noteT > 0) return note;
    if (!focus) { // beside one that has left Tally: who it was, and where it is now
      const g = P.mode === 'walk' && [...beasts.values()].find((b) => b.mode === 'guest' && b.place === G.at() && Math.hypot(b.pos.x - P.pos.x, b.pos.z - P.pos.z) < 2.4);
      return g ? `It wore a pot for Tally once. ${g.place === 'place/library' ? "It eats at Tamsin's table now." : "It's home now."}` : '';
    }
    if (!watched(focus.m)) return focus.mode === 'chase' || focus.mode === 'strike' ? '' : focus.aware > 0.6 ? "It's looking for you. Get out of its sight." : 'Hold still, unseen, to read it';
    const high = P.pos.y - focus.pos.y > 3;
    if (prop(focus.m, 'intimidated') && high) return 'It gives way to a show of strength. Drop in beside it.';
    return `It ${G.one(focus.m, 'tell')}. ${words(focus.m)}`;
  }
  return {
    layer, beasts, sync, update, landed, sight, offer, offered, larder, talk, tell, line, calm, held, dish,
    get focus() { return focus; }, get shake() { return shake; }, get chased() { return near().some((b) => b.mode === 'chase' || b.mode === 'strike'); },
    set asleep(v) { asleep = v; if (v) calm(); }, get asleep() { return asleep; },
  };
}
