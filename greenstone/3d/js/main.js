// Greenstone in 3D, running on DMML. This file is the conductor: the frame, her feet, the camera, and the systems' turns.
//
// The world is DMML's (world.js): where the page is, what she holds and what is open are facts, changed only by
// firing the locked machines (dmml.js, held to dmml-hs). Walking from one place to another is custom/walking firing;
// if the machines refuse it, she doesn't go. The log of firings is the save. What the engine owns is the frame:
// her feet, the camera, the light.
//
// The parts, and where they came from:
// - n64.js: the N64 look (new; its low-res target and blit after shinjuku-megadungeon's ps1.js).
// - library.js: the Library, laid out from data/world.json (export-world's facts) and collided as one BVH.
// - page.js: the page, a mouse with a distance-driven gait (after shinjuku-megadungeon's kitten.js).
// - input.js: keyboard and mouse, gamepad, touch (vendored from shinjuku-megadungeon).
// - camerawork.js, seethrough.js: the spring camera and see-through walls (vendored from street-smarts; the camera
//   maths came there from Dream of the Earth). Walls between the camera and the page thin to a screen-door dither.
// - The capsule controller is street-smarts' sparrow's (a capsule shapecast against the BVH).
// - dmml.js: the DMML runtime (vendored from jedelman/dmml).
// - weather.js: fog is the weather, a bank lying low in the vales, so height is sight (new).
// - crews.js: Tally's crews, to read from above, slip past, drop on and feed (new).
// - sky.js, body.js, ui.js: the light and air; what the frame owns of her; everything on the glass.
// - The systems (SYSTEMS below): fights, captains, people, things to find, hearths, the story's turns, sound. Each is
//   one file that this one loads, asks and steps. ../ENGINE.md is their contract.
import * as THREE from 'three';
import { Input } from './input.js';
import { smoothDamp, smoothDampAngle, angleTo } from './camerawork.js';
import { seeThrough, veil, solid as opaque, mind, update as seeUpdate } from './seethrough.js';
import { N64Renderer, n64ify } from './n64.js';
import { makeTextures } from './textures.js';
import { readWorld, buildLibrary } from './library.js';
import { makePage } from './page.js';
import { GameWorld, forget, KEY as SAVED } from './world.js';
import { CLEAR, installFogBank, fogAmount } from './weather.js';
import { makeSky } from './sky.js';
import { makeBody, forgetBody, KEY as BODY } from './body.js';
import { makeUI } from './ui.js';
import { makeCrews, CREWS } from './crews.js';

const Q = new URLSearchParams(location.search);
// Where the game opens: 'start' is the first morning; 'spine' is just after the hedge folk plait the rope; beat0 to
// beat16 are the story's own log up to each of its beats (data/starts), for tests and for trying things.
const FROM = /^(spine|beat\d+)$/.test(Q.get('from') || '') ? Q.get('from') : 'start';
if (Q.has('fresh')) { forget(); forgetBody(); }

const canvas = document.getElementById('view');
const R = new N64Renderer(canvas);
const scene = new THREE.Scene();
// Fog is the weather, and ?clear is the rare clear day (Jason, 2026-12-03: "Fog is good. At this latitude every clear
// day is appreciated."). The fog lies low (weather.js), so what stands above it still carries: height is sight.
if (!CLEAR) installFogBank(THREE);
const camera = new THREE.PerspectiveCamera(58, innerWidth / innerHeight, 0.1, 500);
const input = new Input(canvas);

// ---------------------------------------------------------------- the world, from DMML
const json = (p) => fetch(p).then((r) => r.json());
const [worldJson, machinesJson, spine] = await Promise.all([json('data/world.json'), json('data/machines.json'), FROM === 'spine' ? json('data/spine-start.json') : FROM === 'start' ? null : json(`data/starts/${FROM}.json`)]);
const G = new GameWorld(worldJson, machinesJson, spine ? spine.firings : [], FROM);
const world = readWorld(worldJson);
const MANUAL = Q.has('manual'); // tests: nothing steps or draws until it's told to (__gs.step, __gs.draw)
const placeName = (id) => world.places[id]?.name || id;
const thing = (id) => ({ 'tool/rope': 'the nettle rope', 'tool/lantern': 'a lantern', 'tool/pole': 'the hazel pole', 'tool/call': 'the jackdaws\' call', 'tool/coracle': 'a coracle', 'tool/mattock': 'a mattock', 'tool/billhook': 'a billhook' }[id] || (G.one(id, 'name') || id.split('/').pop()).replace(/^(A|The) /, (m) => m.toLowerCase()));
const byGlyph = {};
for (const p of Object.values(world.places)) for (const g of p.glyphs) byGlyph[g] = p;

// ---------------------------------------------------------------- what every system is handed
const listeners = {};
const bus = {
  on(name, fn) { (listeners[name] ||= []).push(fn); },
  emit(name, data = {}) { for (const fn of [...(listeners[name] || []), ...(listeners['*'] || [])]) try { fn(data, name); } catch (e) { broke('bus', e); } },
};
const errors = [];
const broke = (who, e) => { errors.push(`${who}: ${e.message}`); console.error(`${who}:`, e); };
const sky = makeSky({ scene, camera, G });
const body = makeBody(FROM, bus);
// Every firing the page makes is told to whoever listens: 'fired' { f }, and 'place' { from, to } when it moved her.
const fire = G.fire.bind(G);
G.fire = (f) => {
  const from = G.at(), r = fire(f);
  if (r.fired) { bus.emit('fired', { f }); if (G.at() !== from) bus.emit('place', { from, to: G.at() }); }
  return r;
};
const X = { THREE, scene, camera, G, world, input, body, bus, sky, Q, FROM, CLEAR, sys: {}, lock: null, stop: 0, shake: 0, ground: [] };
const ui = X.ui = makeUI(X);

// ---------------------------------------------------------------- the Library
const tex = makeTextures();
const lam = (map) => seeThrough(n64ify(new THREE.MeshLambertMaterial({ map, vertexColors: true })));
const mats = { stone: lam(tex.stone), flag: lam(tex.flag), grass: lam(tex.grass), leaf: lam(tex.leaf), wood: lam(tex.wood), books: lam(tex.books), slate: lam(tex.slate),
  water: new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: 0.82, depthWrite: false }),
  ember: new THREE.MeshBasicMaterial({ vertexColors: true }),
  day: new THREE.MeshBasicMaterial({ visible: false, vertexColors: true, transparent: true, fog: false, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }), // daylight at the top of a way out, seen from the dark (land.js, trench)
  smoke: new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.5, depthWrite: false }) };
const lib = buildLibrary(world, mats, { season: G.one('sky/greenstone', 'season') });
for (const m of [mats.leaf, mats.fringe]) if (m) m.userData.lens = new THREE.Vector2(1.3, 3.6); // the camera can be in a crown or a hedge: it looks out of it
for (const m of lib.meshes) scene.add(m);
// The land's gates: brambles, the fire's edge, the culvert's grate, the granary's doors. Each is drawn and felt only
// while the world says its way isn't passable, so what stops her is always something she can see.
const gateGroups = lib.landGates.map((g) => { const grp = new THREE.Group(); for (const m of g.meshes) grp.add(m); scene.add(grp); return { ...g, grp, shut: true }; });
// X.ground: solid things a system adds, each { bvh, on() } (a stall, a door, a captain's wall of thorns).
const colliders = () => [lib.bvh, ...gateGroups.filter((g) => g.shut && g.bvh).map((g) => g.bvh), ...X.ground.filter((g) => !g.on || g.on()).map((g) => g.bvh)];
function applyGates() {
  // A way that needs knowing (the Mistwood's) is shut to her until she knows it, then open to her.
  const known = (path) => G.one(`know/page/${path}`, 'holder') === 'player/page';
  for (const g of gateGroups) { const path = G.one(g.way, 'needsKnowing'); g.shut = G.one(g.way, 'passable') !== 'status/yes' || (!!path && !known(path)); g.grp.visible = g.shut; }
}
applyGates();

// ---------------------------------------------------------------- the hearth's fire, the rope, jackdaws
const hearthFire = new THREE.Group();
const flames = [0xff8a2a, 0xffc04a, 0xff6a1a].map((c, i) => {
  const f = new THREE.Mesh(new THREE.ConeGeometry(0.22 - i * 0.05, 0.7 - i * 0.12, 5), new THREE.MeshBasicMaterial({ color: c, fog: true }));
  f.position.set((i - 1) * 0.18, 0.3, 0); hearthFire.add(f); return f;
});
hearthFire.position.set(lib.hearth.x, lib.hearth.y, lib.hearth.z);
const wormLight = new THREE.PointLight(0xc8e070, 0, 9, 1); wormLight.position.set(lib.lectern.x + 0.1, lib.lectern.y + 1.9, lib.lectern.z + 0.62); scene.add(wormLight);
const worm = new THREE.Mesh(new THREE.SphereGeometry(0.09, 6, 5), new THREE.MeshBasicMaterial({ color: 0xdcf08a, fog: false })); worm.position.set(lib.lectern.x, lib.lectern.y + 1.2, lib.lectern.z + 0.62); scene.add(worm);
const hearthLight = new THREE.PointLight(0xffa04a, 6, 16, 1);
hearthLight.position.set(lib.hearth.x, lib.hearth.y + 1, lib.hearth.z - 1);
scene.add(hearthFire, hearthLight);

const ropeMat = new THREE.MeshLambertMaterial({ color: 0xb59a5e });
const ropeMesh = new THREE.Group();
const strand = (a, b) => {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, a.distanceTo(b), 4), ropeMat);
  m.position.copy(a).add(b).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
  ropeMesh.add(m);
};
strand(lib.rope.hook, lib.rope.out); strand(lib.rope.out, lib.rope.foot);
scene.add(ropeMesh);
// The same rope over a hook inside a place (land.js, hooks): the mill's hoist, the tithe oak.
const hookRopes = lib.hooks.map((h) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, h.hold.y - h.foot.y, 4), ropeMat); m.position.set(h.hold.x, (h.hold.y + h.foot.y) / 2, h.foot.z); m.visible = false; scene.add(m); return m; });

const daws = Array.from({ length: 6 }, (_, i) => {
  const g = new THREE.Group(), black = new THREE.MeshLambertMaterial({ color: 0x1d1d22, side: THREE.DoubleSide });
  g.add(new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.14, 0.42), black));
  const wings = [-1, 1].map((s) => { const w = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.22), black); w.position.x = s * 0.27; w.rotation.x = -Math.PI / 2; g.add(w); return w; });
  scene.add(g);
  return { g, wings, a: i * 1.1, r: 7 + i * 1.3, y: lib.tower.top + 2.5 + (i % 3) * 1.4, v: 0.45 + (i % 4) * 0.08 };
});

// The jackdaws carry her between the tower and their perches (design, "The sky"). The routes are the world's: every
// way that needs the jackdaws' call (the tower to the Barrows, the mill, the great pollard and the Rookery).
const CALL = 'tool/call';
const flights = G.ways.filter((id) => G.one(id, 'needs') === CALL).map((id) => ({ id, from: G.one(id, 'from'), to: G.one(id, 'to') }));
const perches = new Set(flights.map((w) => w.to));
// The one that carries her: a big bird beside a mouse, black with a grey nape and a pale eye, as jackdaws are.
const carrier = (() => {
  const g = new THREE.Group(), m = (c) => new THREE.MeshLambertMaterial({ color: c, flatShading: true, side: THREE.DoubleSide });
  const black = m(0x1e1e24), grey = m(0x6e6e78);
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.5, 7, 5), black); body.scale.set(0.95, 0.85, 1.9); g.add(body);
  const head = new THREE.Group(); head.position.set(0, 0.32, 0.9); g.add(head);
  head.add(new THREE.Mesh(new THREE.SphereGeometry(0.32, 7, 5), black));
  const nape = new THREE.Mesh(new THREE.SphereGeometry(0.3, 7, 5), grey); nape.position.set(0, 0.04, -0.14); nape.scale.set(1.05, 0.95, 0.8); head.add(nape);
  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.32, 5), black); beak.rotation.x = Math.PI / 2; beak.position.set(0, -0.04, 0.38); head.add(beak);
  for (const s of [-1, 1]) { const eye = new THREE.Mesh(new THREE.SphereGeometry(0.06, 5, 3), m(0xd8dcd4)); eye.position.set(s * 0.2, 0.08, 0.18); head.add(eye); }
  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.08, 0.9), black); tail.position.set(0, 0.05, -1.25); g.add(tail);
  const wings = [-1, 1].map((s) => {
    const pivot = new THREE.Group(); pivot.position.set(s * 0.35, 0.15, 0.05); g.add(pivot);
    const w = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 0.9), black); w.rotation.x = -Math.PI / 2; w.position.x = s * 1.0; pivot.add(w);
    const tip = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.6), black); tip.rotation.x = -Math.PI / 2; tip.position.set(s * 2.3, 0, -0.12); pivot.add(tip);
    return { pivot, s };
  });
  for (const s of [-1, 1]) { const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.5, 4), black); leg.position.set(s * 0.14, -0.55, 0.1); g.add(leg); }
  g.visible = false;
  scene.add(g);
  return { g, wings, head, from: new THREE.Vector3(), to: new THREE.Vector3(), t: 0, phase: 'gone' };
})();

// The Buzzard, on the trunk while the world says it stands (captain/buzzard).
const buzzard = (() => {
  const g = new THREE.Group(), m = (c) => new THREE.MeshLambertMaterial({ color: c, flatShading: true });
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.55, 7, 5), m(0x6b4a2e)); body.scale.set(1, 1.25, 1.1); body.position.y = 1.0; g.add(body);
  const breast = new THREE.Mesh(new THREE.SphereGeometry(0.42, 7, 5), m(0xc9b48a)); breast.scale.set(0.9, 1.15, 0.6); breast.position.set(0, 0.95, 0.32); g.add(breast);
  const head = new THREE.Group(); head.position.set(0, 1.75, 0.12); g.add(head);
  head.add(new THREE.Mesh(new THREE.SphereGeometry(0.3, 7, 5), m(0x5a3e26)));
  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.26, 5), m(0x2a2620)); beak.rotation.x = Math.PI / 2 + 0.5; beak.position.set(0, -0.06, 0.32); head.add(beak);
  for (const s of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.05, 5, 3), m(0xe8b030)); eye.position.set(s * 0.15, 0.06, 0.22); head.add(eye);
    const wing = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.95, 0.75), m(0x55391f)); wing.position.set(s * 0.52, 1.05, -0.05); wing.rotation.z = s * 0.12; g.add(wing);
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.4, 4), m(0xd8b040)); leg.position.set(s * 0.18, 0.2, 0.05); g.add(leg);
  }
  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.12, 0.7), m(0x7a5838)); tail.position.set(0, 0.55, -0.6); tail.rotation.x = 0.6; g.add(tail);
  g.position.copy(lib.holloway.buzzard); g.rotation.y = -Math.PI / 2; // facing the gate
  scene.add(g);
  return { g, head };
})();

// The ash trunk charred once the world says the ash bridge has burnt.
const charred = (() => {
  const br = lib.holloway.bridge, TR = 1.7, L = br.x1 - br.x0;
  const m = new THREE.Mesh(new THREE.CylinderGeometry(TR + 0.08, TR + 0.08, L, 8, 1, true), new THREE.MeshLambertMaterial({ color: 0x2b2420, emissive: 0x160602, flatShading: true }));
  m.rotation.z = Math.PI / 2; m.position.set((br.x0 + br.x1) / 2, -TR * Math.cos(Math.PI / 8), br.z);
  for (let k = 0; k < 14; k++) {
    const e = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.06, 0.18), new THREE.MeshBasicMaterial({ color: 0xff7a30 }));
    const t = (k * 2.4) % (Math.PI * 2);
    e.position.set(-L / 2 + ((k * 0.37) % 1) * L, Math.cos(t) * (TR + 0.1), Math.sin(t) * (TR + 0.1));
    m.add(e);
  }
  scene.add(m);
  return m;
})();

// ---------------------------------------------------------------- the page
const page = makePage(); page.rig.mesh.material.userData.veil.off = true; // hers never thins (seethrough.js, veil)
scene.add(page.root);
const blob = new THREE.Mesh(new THREE.CircleGeometry(0.4, 10), new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: 0.35, depthWrite: false }));
blob.rotation.x = -Math.PI / 2;
scene.add(blob);
const lantern = new THREE.PointLight(0xffc878, 0, 10, 1);
scene.add(lantern); X.lantern = lantern;

// She stands wherever the world says she is: the anchor of her place (on loading a save, and after a fall).
const anchorOf = (place) => lib.anchors[place] || lib.anchors['place/library'];
const P = { pos: anchorOf(G.at()).clone(), vel: new THREE.Vector3(), face: lib.start.face, faceV: 0, grounded: true, airT: 0, mode: 'walk', path: null, fallT: 0, sunk: null };
// The body is a capsule: radius CR, from CR to CR + SEG above the feet (street-smarts' sparrow, scaled to a mouse).
const CR = 0.28, SEG = 0.55, GRAVITY = 24, WALK = 3.4, RUN = 6.2;
const UP = new THREE.Vector3(0, 1, 0);
const seg = new THREE.Line3(), cbox = new THREE.Box3(), triPt = new THREE.Vector3(), capPt = new THREE.Vector3();
const push = new THREE.Vector3(), newPos = new THREE.Vector3();
// Any walking body, hers or a foe's: { pos, vel } and, if it isn't her size, r (radius) and seg (the straight part's
// length). Moves it by vel for dt, pushes it out of what's solid, and says whether it's standing on something.
function collide(dt, b = P) {
  const CR = b.r ?? 0.28, SEG = b.seg ?? 0.55, P = b;
  const n = Math.ceil((P.vel.length() * dt) / (CR * 0.7)); // never so far at once that her middle's past a wall before it's felt
  if (n > 1) { let up = false; for (let i = 0; i < n; i++) up = collide(dt / n * 0.9999, b) || up; return up; }
  P.pos.addScaledVector(P.vel, dt);
  seg.start.set(P.pos.x, P.pos.y + CR + SEG, P.pos.z);
  seg.end.set(P.pos.x, P.pos.y + CR, P.pos.z);
  for (let pass = 0; pass < 2; pass++) {
    cbox.makeEmpty().expandByPoint(seg.start).expandByPoint(seg.end);
    cbox.min.addScalar(-CR); cbox.max.addScalar(CR);
    for (const bvh of colliders()) bvh.shapecast({
      intersectsBounds: (box) => box.intersectsBox(cbox),
      intersectsTriangle: (tri) => {
        const d = tri.closestPointToSegment(seg, triPt, capPt);
        if (d < CR) {
          push.subVectors(capPt, triPt);
          if (push.lengthSq() < 1e-12) push.copy(UP); else push.normalize();
          seg.start.addScaledVector(push, CR - d);
          seg.end.addScaledVector(push, CR - d);
        }
      },
    });
  }
  newPos.set(seg.end.x, seg.end.y - CR, seg.end.z);
  push.subVectors(newPos, P.pos);
  // ground is what pushes her up more than sideways: slopes past about 53 degrees aren't ground, so she slides
  const up = push.y > 1e-5 && push.y > Math.hypot(push.x, push.z) * 0.75;
  P.pos.copy(newPos);
  if (push.lengthSq() > 1e-12) { push.normalize(); P.vel.addScaledVector(push, -push.dot(P.vel)); }
  return up;
}
const ray = new THREE.Ray(), DOWN = new THREE.Vector3(0, -1, 0);
function floorBelow(x, y, z, far) {
  ray.origin.set(x, y, z); ray.direction.copy(DOWN);
  let best = null;
  for (const bvh of colliders()) { const h = bvh.raycastFirst(ray, THREE.DoubleSide, 0, far); if (h && (!best || h.distance < best.distance)) best = h; }
  return best;
}

// ---------------------------------------------------------------- which place a point is, by the lattice
const regions = []; // a system may add a place the lattice doesn't draw
function regionOf(p) {
  for (const f of regions) { const r = f(p); if (r) return r; }
  for (const z of lib.zones) if (z.test(p)) return z.place || z.by(p); // rooms below, corridors, bridges
  const s = lib.stacks, L = lib.library, H = lib.holloway;
  if (p.x > s.x0 && p.x < s.x1 && p.z > s.z0 && p.z < s.z1 && p.y < -1.2) return 'place/stacks';
  if (Math.hypot(p.x - lib.tower.x, p.z - lib.tower.z) < 6 && p.y > lib.tower.top - 1.2) return 'place/tower';
  if (p.x > L.x0 && p.x < L.x1 && p.z > L.z0 && p.z < L.z1) return 'place/library';
  if (p.x >= H.x0 && p.x <= H.x1) {
    const b = H.bridge;
    return p.x >= b.x0 - 0.3 && Math.abs(p.z - b.z) < b.half + 0.4 && p.y > -1.2 ? 'place/ashbridge' : 'place/holloway';
  }
  return byGlyph[lib.cell(p.x, p.z).glyph]?.id || null;
}
// A captain still standing at either end of a way holds it (the Buzzard on the ash bridge).
function holder(place) {
  for (const [k, alts] of G.w.facts) {
    const [who, pred] = k.split('\u0000');
    if (pred === 'at' && who.startsWith('captain/') && alts.some((v) => v.node === place) && G.one(who, 'state') === 'standing') {
      return G.one(who, 'name') || `the ${who.split('/')[1].replace(/^./, (c) => c.toUpperCase())}`;
    }
  }
  return null;
}
const whyNot = (here, there, r) => {
  const needs = G.needsOf(here, there);
  if (needs && r.reason === 'blocked') return G.holds(needs) ? `The way to ${placeName(there)} is shut from the other side.` : `The way to ${placeName(there)} needs ${thing(needs)}.`;
  const w = G.walking(here, there);
  if (w?.params.path && r.reason === 'blocked') return `The paths to ${placeName(there)} turn back on themselves. Somebeast must have written the way down.`;
  const cap = r.reason === 'blocked' && (holder(here) || holder(there));
  if (cap) return `${cap[0].toUpperCase()}${cap.slice(1)} holds the way to ${placeName(there)}.`;
  if (w && G.one(w.params.way, 'burnt') === 'status/yes') { const by = named(G.one(w.params.way, 'burntBy') || 'crew/fire'); return `${by[0].toUpperCase()}${by.slice(1)} burnt the way to ${placeName(there)}.`; } // new
  if (!G.walking(here, there)) return `There's no way to ${placeName(there)} from here.`; // (the map shows where the ways are)
  return `The way to ${placeName(there)} is shut.`;
};

// ---------------------------------------------------------------- the camera, and the crews it looks for
const C = { yaw: P.face + Math.PI, pitch: 0.38, dist: 6.4, lookT: 9, lean: 0, rise: 0, side: 0, held: 0, out: 6.4, off: 0.38, to: 0.38, up: 0, swing: null, think: 0, aim: new THREE.Vector3(), v: [0, 0, 0], pos: new THREE.Vector3() };
const seeRay = new THREE.Raycaster().ray, seeDir = new THREE.Vector3();
const solidBetween = (a, b) => { const L = seeDir.subVectors(b, a).length(); seeRay.origin.copy(a); seeRay.direction.copy(seeDir).divideScalar(L || 1); return colliders().some((bvh) => bvh.raycastFirst(seeRay, THREE.DoubleSide, 0, L)); };
const clearTo = (a, b) => { let L = seeDir.subVectors(b, a).length(); seeRay.origin.copy(a); seeRay.direction.copy(seeDir).divideScalar(L || 1); for (const bvh of colliders()) { const h = bvh.raycastFirst(seeRay, THREE.DoubleSide, 0, L); if (h) L = Math.min(L, h.distance); } return L; };
const crews = makeCrews({ scene, lib, G, P, C, floorBelow, colliders, regionOf, placeName, name: (id) => named(id), clear: CLEAR, X, onCaught: (b) => { P.mode = 'fall'; P.fallT = 0; P.grounded = false; P.thrown = b.place; } });
// ---------------------------------------------------------------- the systems
// Each is a file whose default export is make(X) and gives back any of: prompt() line() chronicle(f) sync() update(dt)
// still(dt) draw(dt). One that won't load or throws is dropped and said so in the console (and in __gs.errors, which the
// tests read), and the rest of the game goes on. ?systems=combat,people loads only those, for working on one.
// Where a thing or a beast stands: lib.spots (land.js) by its id, { pos, face }. Anything not placed yet stands about its
// place's anchor, so a system can be written before the land has made room for it.
X.spot = (id, place) => {
  const s = lib.spots?.[id];
  if (s) return s;
  const a = anchorOf(place || G.at(id)), h = [...id].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7), t = (h % 628) / 100, r = 2.2 + (h % 17) / 10;
  const x = a.x + Math.cos(t) * r, z = a.z + Math.sin(t) * r, f = floorBelow(x, a.y + 2, z, 6);
  return { pos: new THREE.Vector3(x, f ? f.point.y : a.y, z), face: Math.atan2(a.x - x, a.z - z), guess: true };
};
const SYSTEMS = ['finds', 'hearths', 'people', 'crossings', 'combat', 'captains', 'companions', 'sling', 'story', 'moments', 'murmur', 'sound'];
Object.assign(X, { lib, mats, tex, P, C, crews, page, collide, floorBelow, colliders, regionOf, regions, placeName, thing, solidBetween, clearTo, seeThrough, n64ify,
  named: (id) => named(id), anchorOf: (id) => anchorOf(id), stand: (v) => stand(v), say: (t) => say(t), speed: 0, running: false, time: 0, dt: 0, WALK, RUN, GRAVITY });
X.gate = () => gateLine(); X.whyNot = (here, there, r) => whyNot(here, there, r); X.broke = broke;
/** Something carries her along a line: { pts: [[to, paces a second], ...], kind (how she's drawn: climb slide sit ...), look or
 *  turn (what she faces: a point, or the way she's going), done }. The firing that lets her go comes first. */
X.ride = (path) => { P.path = { rope: false, ...path }; P.mode = 'rope'; P.vel.set(0, 0, 0); P.peak = undefined; };
const only = Q.get('systems')?.split(',');
for (const id of SYSTEMS) {
  if (only && !only.includes(id)) continue;
  try { X.sys[id] = await (await import(`./${id}.js`)).default(X) || {}; } catch (e) { if (/import/i.test(e.message)) throw e; broke(id, e); } // a file that never came: the title says so, and to load the page again
}
function each(what, fn) { for (const [id, s] of Object.entries(X.sys)) try { fn(s); } catch (e) { broke(`${id}.${what}`, e); delete X.sys[id]; } }
function ask(what, ...a) { const out = []; each(what, (s) => { if (s[what]) out.push(s[what](...a)); }); return out; }
const target = new THREE.Vector3(), want = new THREE.Vector3(), skyLook = new THREE.Vector3(), skyEye = new THREE.Vector3();

// ---------------------------------------------------------------- the lens
// A boom behind and above her, eased behind her when she moves and the stick is left alone. The rule of it: the lens is
// somewhere it could really stand, and can see her from there. What's thin and in between (a wall, a post, a branch)
// thins (seethrough.js), and what's thick (a bank, a barn, a fallen ash) it comes round, over, under or in front of.
//
// Some places are rooms, and the lens doesn't leave one while she's in it. `has` is the room, as near to its walls as the
// lens goes (a loft's walls are only felt as high as she can reach), and `top` is what's overhead: a vault, a tie beam.
const about = (test, by) => (q) => { const { x, z } = q; let ok = true; for (const [dx, dz] of [[by, 0], [-by, 0], [0, by], [0, -by]]) { q.x = x + dx; q.z = z + dz; if (!test(q)) { ok = false; break; } } q.x = x; q.z = z; return ok; };
const box = (r, m) => (q) => q.x > r.x0 + m && q.x < r.x1 - m && q.z > r.z0 + m && q.z < r.z1 - m;
const zoneOf = (place) => { const zs = lib.zones.filter((z) => z.place === place); return (q) => zs.some((z) => z.test(q)); };
const level = (test) => { const v = new THREE.Vector3(); return (q) => test(v.set(q.x, P.pos.y + 0.6, q.z)); }; // open to the sky: only its sides count
const ROOMS = {
  ...Object.fromEntries(['culvert', 'underhedge', 'barrowhalls', 'delvings', 'springhead'].map((k) => [`place/${k}`, { has: about(zoneOf(`place/${k}`), 0.4) }])),
  'place/holloway': { has: level(box({ ...lib.holloway, z0: -1e3, z1: 1e3 }, 0.6)) },
  'place/pollard': { has: about(level(zoneOf('place/pollard')), 1.1), top: () => lib.arenas['place/pollard'].floor + 5.5 },
  'place/granary': { has: about(level(zoneOf('place/granary')), 0.5), top: () => lib.arenas['place/granary'].floor + 4.7 }, // under the tie beams
  'place/barnloft': { has: about(level(zoneOf('place/barnloft')), 0.5), top: (q) => { const A = lib.arenas['place/barnloft']; return A.floor + Math.min(3.4, 2.1 + 6.6 * (1 - Math.abs(q.z - A.center.z) / 7.7)); } }, // and the slope of the thatch
};
const HALL = { has: box(lib.hall, 0.35), top: (q) => 2.7 + 2.4 * (1 - Math.abs(q.z - (lib.hall.z0 + lib.hall.z1) / 2) / 4.8) }; // (its roof isn't felt either)
const inWell = box(lib.stacks.well, 0.2), STACKS = { has: box(lib.stacks, 0.3), top: (q) => (inWell(q) ? 3 : -0.75) }, UNDER = { has: () => true, top: (q) => (lib.indoors(back.set(q.x, P.pos.y + 0.6, q.z)) ? lib.arenas['place/granary'].floor - 1.1 : Infinity) }; // (among the Granary's stones there's a floor over her and no walls)
function roomOf(p) {
  const s = lib.stacks, H = lib.hall; if (p.y < -1.2 && p.x > s.x0 && p.x < s.x1 && p.z > s.z0 && p.z < s.z1) return STACKS;
  if (p.y < 2 && p.x > H.x0 && p.x < H.x1 && p.z > H.z0 && p.z < H.z1) return HALL;
  return ROOMS[regionOf(p)] || (lib.indoors?.(p) ? UNDER : null);
}
const chest = new THREE.Vector3(), way = new THREE.Vector3(), spot = new THREE.Vector3(), back = new THREE.Vector3(), hitN = new THREE.Vector3();
// How far a line runs before something solid, and which way that faces (hitN).
function run(from, to, L) {
  seeRay.origin.copy(from); seeRay.direction.subVectors(to, from).normalize(); let d = L;
  for (const bvh of colliders()) { const h = bvh.raycastFirst(seeRay, THREE.DoubleSide, 0, d); if (h && h.distance < d) { d = h.distance; hitN.copy(h.face.normal); } }
  if (from.y < -0.5 || to.y < -0.5) d = underLog(from, d);
  return d;
}
// The fallen ash is only felt on top, where she walks. From the lane under it the lens has the whole round of it to miss.
const LOG = { ...lib.holloway.bridge, y: -1.62, r: 1.8 };
function underLog(from, d) {
  const o = seeRay.origin, v = seeRay.direction, y = o.y - LOG.y, z = o.z - LOG.z, a = v.y * v.y + v.z * v.z; if (a < 1e-6) return d;
  const b = y * v.y + z * v.z, c = y * y + z * z - LOG.r * LOG.r, q = b * b - a * c; if (q <= 0) return d;
  const t = c > 0 ? (-b - Math.sqrt(q)) / a : (-b + Math.sqrt(q)) / a, x = o.x + v.x * t;
  if (t > 0 && t < d && x > LOG.x0 && x < LOG.x1) { hitN.set(0, (y + v.y * t) / LOG.r, (z + v.z * t) / LOG.r); return t; }
  return d;
}
const within = (r, room) => !r || r === room || r === ROOMS['place/holloway']; // it's never in a loft she's outside of, looking out through the boards at her
/** If the lens stood off her this way: { out: how far it can, full: how far it would, thin: through something thin, v: how good that is, 0 to 1 }. The point is left in `spot`. */
const tried = { out: 0, full: 0, thin: false, v: 0 };
function tryOut(yaw, pitch, dist, room, most = Infinity) {
  spot.set(target.x + Math.sin(yaw) * Math.cos(pitch) * dist, target.y + Math.sin(pitch) * dist, target.z + Math.cos(yaw) * Math.cos(pitch) * dist);
  if (room?.top) spot.y = Math.min(spot.y, Math.max(chest.y + 0.2, room.top(spot)));
  way.subVectors(spot, chest); const full = way.length(); way.divideScalar(full || 1); let lim = Math.min(full, most), thin = false;
  if (room) { for (let d = 0.5; d < lim; d += 0.25) if (!room.has(back.copy(chest).addScaledVector(way, d))) { lim = Math.max(d - 0.25, Math.min(lim, 1.7)); break; } } // (in a doorway it's still outside the door a moment)
  let x = run(chest, back.copy(chest).addScaledVector(way, lim + 0.35), lim + 0.35), out = lim;
  if (x < lim + 0.35 - 1e-3) {
    out = Math.max(0.45, x - 0.35);
    if (x < lim - 0.3) { // something between, and maybe not much of it
      spot.copy(chest).addScaledVector(way, lim); const y = run(spot, chest, lim), inside = hitN.dot(way) < 0;
      if (!inside && y > 0.5 && lim - x - y < 0.95 && !(chest.y > lib.height(chest.x, chest.z) && lib.height(spot.x, spot.z) > spot.y) && within(roomOf(spot), room)) { thin = true; out = lim; }
    }
  }
  spot.copy(chest).addScaledVector(way, out);
  tried.out = out; tried.full = full; tried.thin = thin; tried.v = (out / Math.max(full, 0.1)) * (thin ? (room ? 0.6 : 0.8) : 1) + 0.4 * Math.min(1, out / 2.2); return tried; // (up against her back is the worst of all)
}
const lensBody = { pos: new THREE.Vector3(), vel: new THREE.Vector3(), r: 0.3, seg: 0 };
const TILTS = [0, 0.16, -0.12, 0.32, -0.24, 0.48, 0.64, 0.86], cost = (d) => (d < 0 ? -0.95 * d : 0.42 * d);
function lens(dt, speed, dark) {
  const k = X.lock, locked = k && P.mode === 'walk', room = P.mode === 'fly' ? null : roomOf(P.pos), asp = Math.min(1, camera.aspect);
  // Only as far as she's going the way it looks: walking across the view doesn't swing it (three newcomers, 12-24), and
  // walking toward it doesn't spin it round.
  // Locked on, it stands round to one side of the line between them, or she hides what she's fighting (a newcomer, 12-25):
  // whichever side there's more room on, and further round the less room there is behind her.
  const line = k ? Math.atan2(P.pos.x - k.pos.x, P.pos.z - k.pos.z) : 0;
  if (k) { C.off += (C.to - C.off) * Math.min(1, dt * 4); C.yaw += angleTo(C.yaw, line + C.off * asp) * Math.min(1, dt * 5); C.swing = null; }
  else if (P.mode === 'walk' && speed > 0.5 && C.lookT > 1) {
    const ahead = (-Math.sin(C.yaw) * P.vel.x - Math.cos(C.yaw) * P.vel.z) / speed, q = Math.min(1, Math.max(0, (ahead - 0.25) / 0.5));
    const shut = Math.min(1, Math.abs(C.rise) / 0.3 + Math.max(0, C.dist - 0.6 - C.out) / 2); // (round a stair on the outside of a tower, the only room is right behind her: it comes round quicker)
    C.yaw += angleTo(C.yaw, P.face + Math.PI) * Math.min(1, dt * (1.4 + 3 * shut) * q * Math.min(1, speed / WALK));
  }
  if (P.mode === 'fly' && C.lookT > 1) C.yaw += angleTo(C.yaw, P.face + Math.PI) * Math.min(1, dt * 0.9);
  if (C.swing !== null) { const a = angleTo(C.yaw, C.swing); if (k || C.lookT <= 1 || speed > WALK || P.mode !== 'walk' || Math.abs(a) < 0.03) C.swing = null; else C.yaw += a * Math.min(1, dt * (C.out < 2 ? 4 : 2.4)); }
  // on a height with a crew below her, the camera leans over to look at them, unless she's turned it herself
  const lean = P.mode === 'walk' && crews.focus && P.pos.y - crews.focus.pos.y > 3 && C.lookT > 1 ? 0.85 : 0;
  C.lean += (Math.max(0, lean - C.pitch) - C.lean) * Math.min(1, dt * 2.5);
  const dist = P.mode === 'rope' ? 8.5 : k ? Math.min(11, C.dist + 0.6 + Math.hypot(P.pos.x - k.pos.x, P.pos.z - k.pos.z) * 0.22 + (k.size || 0)) : C.dist, base = P.mode === 'rope' ? 0.12 : locked ? Math.max(0.36, C.pitch + C.lean) : C.pitch + C.lean;
  chest.set(P.pos.x, Math.max(P.pos.y + 1.0, P.mode === 'fall' && P.sunk !== null ? P.sunk + 0.3 : -99), P.pos.z); target.copy(chest); // (gone under, it's where she went down that it looks at)
  // watching a beast, the camera stands off her shoulder, so she isn't in front of what she's fighting. Not when it's
  // close behind her: then that would put her out of the picture
  C.side += ((locked ? 0.95 : 0) - C.side) * Math.min(1, dt * 4); if (k) C.aim.set(k.pos.x, k.pos.y + 1, k.pos.z);
  if (C.side > 0.01) {
    const near = Math.min(1, Math.max(0, (C.out - 1.2) / 3)), w = C.side * near;
    target.lerp(C.aim, 0.295 * w); target.x += Math.cos(C.yaw) * w; target.z -= Math.sin(C.yaw) * w;
    const L = target.distanceTo(chest); if (L > 0.05) { const x = run(chest, target, L + 0.4); if (x < L + 0.4) target.lerpVectors(chest, target, Math.max(0, x - 0.4) / L); } // never through a wall
  }
  // Which side, and how far round. Ten times a second is enough
  if ((C.think -= dt) <= 0 && P.mode === 'walk' && !X.view) {
    C.think = 0.1; const p = locked ? Math.max(base, 0.36) : base;
    if (locked) { // both of them have to go in the picture, and he has to be seen; and from as far off as it can, up to a point
      let best = -9, to = C.to, up = C.up; const tall = (k.tall || 1) + (k.size ? 0.4 : 0.1), seen = (x, y, z) => { x -= spot.x; y -= spot.y; z -= spot.z; return [Math.atan2(x, z), Math.atan2(y, Math.hypot(x, z))]; };
      for (const s of [1, -1]) for (const o of [0.38, 0.75, 1.1, 1.45]) for (const d of [0, 0.25, 0.55, 0.85, -0.22]) {
        const t = tryOut(line + s * o * asp, p + d, dist, room); let v = 0.75 * Math.min(1, t.out / 5) * (t.thin ? 0.7 : 1) + 0.25 * t.v - 0.18 * (o - 0.38) - 0.3 * Math.abs(d) + (Math.sign(C.to) === s ? 0.07 : 0) + (C.to === s * o ? 0.04 : 0) + (C.up === d ? 0.03 : 0);
        if (v <= best) continue; const [ha, hb] = seen(chest.x, chest.y, chest.z), [ka, kb] = seen(k.pos.x, k.pos.y + tall, k.pos.z);
        v -= 1.4 * Math.max(0, Math.abs(angleTo(ha, ka)) - 1.05 * asp) + 1.4 * Math.max(0, kb - hb - 0.62);
        if (v > best && solidBetween(spot, back.set(k.pos.x, k.pos.y + (k.tall || 1) * 0.85, k.pos.z))) v -= 0.3;
        if (v > best) { best = v; to = s * o; up = d; }
      }
      C.to = to; C.up = up;
    } else if (C.lookT > (C.out < 1.2 ? 0.35 : 1) && speed < WALK * 0.7 && C.swing === null && (C.out < 2.6 || C.rise > 0.5)) { // cramped, or gone nearly overhead: round to where there's room
      let best = tryOut(C.yaw, Math.min(1.25, p + C.rise), dist, room).v - cost(C.rise) + 0.18, at = null;
      for (const o of [0.45, -0.45, 0.9, -0.9, 1.35, -1.35, 1.8, -1.8]) { const v = tryOut(C.yaw + o, p, dist, room).v - 0.1 * Math.abs(o); if (v > best) { best = v; at = C.yaw + o; } }
      C.swing = at; if (at !== null) C.lookT = Math.max(C.lookT, 1.01); // (up against the back of her head it doesn't wait)
    }
  }
  // Over it, or under it: a few tilts, and the best of them. It comes back when there's been a clear line a while. If she's
  // turned the camera herself it stays as she put it, unless that's up against her back.
  let tilt = 0; const freely = (P.mode === 'walk' || P.mode === 'fall') && (C.lookT > 1 || C.out < 2.2);
  if (locked) tilt = Math.max(base, 0.36) - base + C.up;
  else if (freely) { let best = -9; for (const d of TILTS) { const p = Math.min(Math.max(1.25, base), Math.max(Math.min(base, 0.05), base + d)), c = cost(p - base); if (1.4 - c <= best) continue; const v = tryOut(C.yaw, p, dist, room).v - c; if (v > best + 0.02) { best = v; tilt = p - base; } } }
  C.held = Math.abs(tilt) >= Math.abs(C.rise) - 0.02 ? 0.7 : Math.max(0, C.held - dt);
  if (Math.abs(tilt) > Math.abs(C.rise) || tilt * C.rise < 0 || C.held === 0) C.rise += (tilt - C.rise) * Math.min(1, dt * (Math.abs(tilt) > Math.abs(C.rise) ? 7 : 1.6));
  if (!freely && !locked) C.rise = 0;
  const pitch = base + (P.mode === 'rope' ? 0 : C.rise);
  if (P.mode === 'fly' || (P.mode === 'rope' && !room)) { want.set(target.x + Math.sin(C.yaw) * Math.cos(pitch) * dist, target.y + Math.sin(pitch) * dist, target.z + Math.cos(C.yaw) * Math.cos(pitch) * dist); C.out = dist; tried.thin = true; }
  else {
    const { out } = tryOut(C.yaw, pitch, dist, room); C.out += (out - C.out) * Math.min(1, dt * (out < C.out ? 14 : 2.6));
    want.copy(chest).addScaledVector(way, Math.min(C.out, out + 0.6));
  }
  const thin = tried.thin;
  if (P.mode === 'fly') { // carried: behind and above the jackdaw, looking at the land ahead and below, as high as she is
    const a = Math.min(1, Math.max(0, (P.pos.y - lib.height(P.pos.x, P.pos.z) - 3) / 12)), fx = Math.sin(P.face), fz = Math.cos(P.face);
    target.lerp(skyLook.set(P.pos.x + fx * 9, P.pos.y - 12, P.pos.z + fz * 9), a);
    want.lerp(skyEye.set(P.pos.x - fx * 7.5 - fz * 4.5, P.pos.y + 6, P.pos.z - fz * 7.5 + fx * 4.5), a); // off to one side, or the jackdaw hides her
  }
  const g = floorBelow(want.x, want.y + (room || P.pos.y - lib.height(P.pos.x, P.pos.z) > 1.6 ? 0.4 : 3), want.z, 40); // (from no higher indoors, or upstairs: it was the barn's thatch that was found, and the lens stood on it)
  if (g && want.y < g.point.y + 0.5 && !(dark > 0)) want.y = Math.min(g.point.y + 0.5, room?.top ? room.top(want) : Infinity);
  if (P.mode === 'walk') { lensBody.pos.copy(want).y -= lensBody.r; collide(0, lensBody); want.copy(lensBody.pos).y += lensBody.r; } // off whatever it's brushing
  const wet = lib.waterAt(want.x, want.z, want.y); if (wet !== null && want.y < wet + 0.4 && P.pos.y > wet - 3) want.y = wet + 0.4;
  if (P.mode === 'fall' && P.sunk !== null) want.y = Math.max(want.y, P.sunk + 1.6);
  if (C.pos.distanceToSquared(want) > 500) { C.pos.copy(want); C.v[0] = C.v[1] = C.v[2] = 0; } // she's somewhere else altogether
  ['x', 'y', 'z'].forEach((a, i) => { [C.pos[a], C.v[i]] = smoothDamp(C.pos[a], want[a], C.v[i], 0.1, dt); });
  // It lags a little behind where it's wanted, and mustn't lag through a wall
  if (P.mode === 'walk' || room) {
    way.subVectors(C.pos, chest); const L = way.length(); way.divideScalar(L || 1); let most = L;
    if (room && !room.has(back.copy(C.pos))) for (let d = Math.min(1.7, L); d <= L; d += 0.2) if (!room.has(back.copy(chest).addScaledVector(way, d))) { most = Math.max(Math.min(1.7, L), d - 0.2); break; }
    if (!thin) { const x = run(chest, C.pos, L + 0.2); if (x < L + 0.2) most = Math.min(most, Math.max(0.4, x - 0.2)); }
    if (most < L) C.pos.copy(chest).addScaledVector(way, room ? most : most + (L - most) * Math.exp(-20 * dt));
  }
}
// Both of them in the picture: turned as little as it takes to keep her head, and the top of whoever she's facing.
function frameBoth() {
  const E = camera.position, k = C.side / 0.95, V = (camera.fov * Math.PI) / 360, H = Math.atan(Math.tan(V) * camera.aspect), at = (x, y, z) => { x -= E.x; y -= E.y; z -= E.z; return [Math.atan2(x, z), Math.atan2(y, Math.hypot(x, z))]; };
  let [a, b] = at(target.x, target.y, target.z); const a0 = a, b0 = b, [ha, hb] = at(P.pos.x, P.pos.y + 0.9, P.pos.z), f = X.lock;
  if (f) { const [fa] = at(f.pos.x, f.pos.y, f.pos.z), [, fb] = at(f.pos.x, f.pos.y + (f.tall || 1) + (f.size ? 0.45 : 0.1), f.pos.z), o = angleTo(a, fa); if (Math.abs(o) > H * 0.8) a += o - Math.sign(o) * H * 0.8; b = Math.max(b, fb - V * 0.88); }
  const o = angleTo(a, ha); if (Math.abs(o) > H * 0.74) a += o - Math.sign(o) * H * 0.74; b = Math.min(b, hb + V * 0.58);
  a = a0 + angleTo(a0, a) * k; b = b0 + (b - b0) * k; const c = Math.cos(b); camera.lookAt(E.x + Math.sin(a) * c, E.y + Math.sin(b), E.z + Math.cos(a) * c);
}

// ---------------------------------------------------------------- the HUD
const $ = (id) => document.getElementById(id);
let override = null, message = '', messageT = 0;
let regionCand = null, regionT = 0;
const leaks = [];
const lastGood = P.pos.clone(); let shore = null; // (the last dry ground she stood on: out of the water, that's where she's put back)
const say = (text) => { message = text; messageT = 2.6; };
const hookHere = () => lib.hooks.findIndex((h) => h.place === G.at());

// The book in the stacks: seeing it is a firing, and so is learning its path. It stays where it is, for everybeast.
const BOOK = { who: 'player/page', place: 'place/stacks', thing: 'book/mistwood', seen: 'know/page/book/mistwood' };
function openBook() {
  for (const f of [{ machine: 'custom/seeing', transition: 'see', params: BOOK }, { machine: 'path/mistwood', transition: 'learn', params: { who: BOOK.who, known: 'know/page/path/mistwood', r1: BOOK.seen } }]) if (!knows(f) && G.may(f).fired) G.fire(f);
  const words = 'It shows the path through the Mistwood, to the coppice.'; if (ui.look) ui.look(words, { id: BOOK.thing }); else crews.tell(words, 6);
}
const knows = (f) => [...G.w.facts.keys()].some((k) => k.startsWith((f.params.known || f.params.seen) + '\u0000'));

// At a gate, before she goes through it: which one it is, and what's beyond. Till she has been through it, one way or the other.
bus.on('place', ({ from, to }) => { const g = lib.gates.find((k) => [from, to].includes(k.to) && [from, to].includes('place/library')); if (g) body.flag(`gate/${g.side}`, 1); });
function gateLine() {
  const g = G.at() === 'place/library' && P.mode === 'walk' && P.pos.y > -0.5 && P.pos.y < 3 && lib.gates.find((k) => Math.hypot(P.pos.x - k.p.x, P.pos.z - k.p.z) < 7);
  return g && !body.flag(`gate/${g.side}`) ? `The ${g.side} gate. ${g.side === 'south' ? 'The lane goes through the Long Hedge to the mill.' : `It leads to ${placeName(g.to)}.`}` : '';
}

/** What she could do here, asked of the world: an act is offered only if the machines would allow it. */
// Each system may offer her one thing, and the land its own: { text, go: a function, d: how far off, rank, at: where it is,
// news: she hasn't heard it }. The best rank wins, then the nearest; what she can't do yet only shows when nothing else does.
// The ranks are everybody's:
//   2 and over  only inside a scene                      1.0  something to look at or read; a beast with nothing new
//   1.6  for the story, at arm's length: take it, give it 0.8  food or a flask held out
//   1.5  a way on, at her feet                           0.6  somebeast who's walking with her already
//   1.3  a beast with something she hasn't heard         0.4  the way home, by jackdaw
//   1.2  a hearth, a pot
// Whatever has it keeps it until something else is clearly better, so it doesn't jump between two beasts a pace apart.
let asked = null; // what she's being offered: { p, src, t: when it was first missed }
const goneTo = (p) => Math.hypot(p.at.x - P.pos.x, p.at.z - P.pos.z), farTo = (p) => p.d ?? (p.at ? goneTo(p) : 2), rankOf = (p) => p.rank ?? 1;
function walled(at) { // a wall between, and not only a table: neither at the height of it nor over that can she reach it
  const from = back.copy(P.pos); from.y += 0.95; hope.copy(at); const L = from.distanceTo(hope); if (L < 0.9) return false;
  hope.lerp(from, 0.4 / L); if (!solidBetween(from, hope)) return false; from.y += 0.45; hope.y += 0.5; return solidBetween(from, hope);
}
const hope = new THREE.Vector3();
function prompt() {
  if (P.mode !== 'walk' || ui.modal || X.hushed || body.s.life <= 0) return (asked = null);
  if (messageT > 0) return { text: message };
  if (X.sys.combat?.busy) return (asked = null);
  const all = landPrompts().map((p) => ({ p, src: 'land' }));
  each('prompt', (s) => { const p = s.prompt?.(asked?.p); if (p?.text) all.push({ p, src: s }); });
  all.sort(({ p: a }, { p: b }) => !!b.go - !!a.go || rankOf(b) - rankOf(a) || farTo(a) - farTo(b));
  const best = all.find(({ p }) => !p.go || !p.at || !walled(p.at)); if (!best?.p.go) { asked = null; return best?.p || null; }
  const clearly = (a, b, far) => rankOf(a) > rankOf(b) + 0.12 || far(a) < far(b) - 0.5;
  if (asked && best.p.text !== asked.p.text) {
    const same = all.find((q) => q.src === asked.src && q.p.go && q.p.text === asked.p.text);
    if (same) { if (!clearly(best.p, same.p, farTo) && !(same.p.at && walled(same.p.at))) { asked = { ...same, t: 0 }; return same.p; } }
    // it offers another of its own now, and they're as near as each other: the first has it a moment longer
    else if (best.src === asked.src && best.p.at && asked.p.at && !clearly(best.p, asked.p, goneTo)) { asked.t = asked.t || time; if (time - asked.t < 1.2) return asked.p; }
  }
  asked = { ...best, t: 0 }; return best.p;
}
/** What the land offers: ways on and flights, the book in the Stacks, and what the crews and the larder have (crews.js). */
function landPrompts() {
  const r = lib.rope, here = G.at(), d2 = (v) => Math.hypot(P.pos.x - v.x, P.pos.z - v.z), out = [], add = (p) => { if (p?.text) out.push(p); };
  const offer = (there, text, go, d, rank = 1.5) => {
    const f = G.walking(here, there), ok = G.may(f);
    return ok.fired ? { text, go, f, d, rank } : { text: whyNot(here, there, ok), d };
  };
  if (here === 'place/stacks' && d2(lib.lectern) < 1.9) add({ text: `Read ${thing(BOOK.thing)}`, go: 'read', d: d2(lib.lectern) });
  const food = crews.offer(), dish = food ? null : crews.larder();
  if (food) add({ d: food.to ? food.to.pos.distanceTo(P.pos) : 2, ...food, rank: 0.8 });
  if (dish && !(dish.go === 'talk' && X.sys.people)) add({ d: 1.5, rank: dish.go === 'take' ? 1.2 : 1, ...dish }); // (people.js has Tamsin, when it's there)
  const hk = lib.hooks[hookHere()];
  if (hk && P.grounded) {
    if (P.pos.y > hk.high && d2(hk.top) < 1.8) add({ text: `Slide down from ${hk.name}`, go: 'unhook', d: d2(hk.top), rank: 1.5 });
    else if (Math.abs(P.pos.y - hk.foot.y) < 1.5 && d2(hk.foot) < 2.4) add(G.holds('tool/rope') ? { text: `Throw the rope over ${hk.name}`, go: 'hook', d: d2(hk.foot), rank: 1.5 } : X.sys.crossings?.turnedBack('hook/' + hk.name, hk.foot) ? { text: `${hk.name[0].toUpperCase()}${hk.name.slice(1)} would hold a rope.` } : null);
  }
  if (here === 'place/tower' && P.pos.y > r.top - 0.6 && d2(r.topAt) < 2.6) add(offer('place/library', 'Slide down the rope', 'slide', d2(r.topAt)));
  if (here === 'place/tower' && P.pos.y > lib.tower.top - 1.2) {
    if (G.one(CALL, 'at') === 'place/tower') {
      const f = { machine: 'custom/taking', transition: 'take', params: { who: 'player/page', place: 'place/tower', thing: CALL } };
      const cx = lib.tower.x - r.topAt.x, cz = lib.tower.z - r.topAt.z, cl = Math.hypot(cx, cz) || 1, cd = Math.hypot(P.pos.x - lib.tower.x - (cx / cl) * 3.4, P.pos.z - lib.tower.z - (cz / cl) * 3.4); // where it lies (finds.js, rest)
      if (G.may(f).fired) add({ text: "Take the jackdaws' call", go: 'take', f, d: cd, rank: cd < 2.6 ? 1.6 : 1 });
    }
    if (G.holds(CALL)) { const to = facing(); if (to) add(offer(to, `Fly to ${placeName(to)}`, 'fly', 1.5, 1)); } // from anywhere on the top, so what's at arm's length comes first
  }
  if (perches.has(here) && G.holds(CALL) && P.grounded && !X.sys.captains?.fighting && (d2(anchorOf(here)) < 9 || d2(landingAt(here)) < 3)) add(offer('place/tower', 'Fly home to the tower', 'fly', d2(landingAt(here)), 0.4)); // offered from a good way off, so whatever else there is comes first
  if (here === 'place/library' && Math.abs(P.pos.y - r.breakY) < 1 && d2(r.breakAt) < 1.7) {
    const o = offer('place/tower', 'Climb to the tower', 'climb', d2(r.breakAt));
    add(o.go ? o : { text: X.sys.crossings?.turnedBack('tower/stair', r.breakAt) ? 'The stair’s broken. The top of it would hold a rope.' : 'The stair’s broken here.' });
  }
  const v = lib.holloway.vault.from;
  if (here === 'place/holloway' && P.pos.y < v.y + 1.5 && d2(v) < 2.4) add(offer('place/ashbridge', 'Vault up to the trunk', 'vault', d2(v)));
  const bv = lib.bank.vault.from;
  if (here === 'place/hillfoot' && Math.abs(P.pos.y - bv.y) < 1.5 && d2(bv) < 2.6) add(offer('place/hill', 'Vault up the bank', 'bank', d2(bv)));
  return out;
}
// On the tower's top she chooses a perch by looking toward it; the jackdaws know the way in fog when she can't see it.
function facing() {
  const fx = -Math.sin(C.yaw), fz = -Math.cos(C.yaw);
  let best = null, bd = -2;
  for (const w of flights) {
    const a = anchorOf(w.to), dx = a.x - P.pos.x, dz = a.z - P.pos.z, d = (dx * fx + dz * fz) / Math.hypot(dx, dz);
    if (d > bd) { bd = d; best = w.to; }
  }
  return best;
}
// A flight: up out of where she is, over the land well above its highest ground on the way, and down onto the perch.
// Into or out of a place below (the great pollard's hollow), the jackdaw drops or lifts her straight through its top.
// The jackdaw sets her down at a place's anchor; on the tower's top, across from the rope, so she can fly again.
// At the mill it's the roof's ridge: a crew is camped below, and nobeast looks up.
function landingAt(place) {
  if (place === 'place/mill') return lib.camps[place].ridge.clone();
  if (place !== 'place/tower') return anchorOf(place).clone();
  const c = new THREE.Vector3(lib.tower.x, lib.tower.top, lib.tower.z), away = c.clone().sub(lib.rope.topAt).setY(0).setLength(1.6);
  return c.add(away);
}
function flightPath(from, place) {
  const to = landingAt(place), dx = to.x - from.x, dz = to.z - from.z, L = Math.hypot(dx, dz), ux = dx / L, uz = dz / L;
  const below = (id) => world.places[id]?.level === 'level/below';
  let high = 0;
  for (let k = 0; k <= 32; k++) high = Math.max(high, lib.height(from.x + (dx * k) / 32, from.z + (dz * k) / 32));
  const cruise = Math.max(high + 18, lib.tower.top + 7);
  const pts = [from.clone(), below(G.at()) ? from.clone().setY(from.y + 12) : from.clone().add(new THREE.Vector3(ux * 3, 3.5, uz * 3))];
  for (const t of [0.25, 0.5, 0.75]) pts.push(new THREE.Vector3(from.x + dx * t, cruise, from.z + dz * t));
  pts.push(below(place) ? to.clone().setY(to.y + 13) : to.clone().add(new THREE.Vector3(-ux * 4, 4, -uz * 4)), to);
  return new THREE.CatmullRomCurve3(pts, false, 'centripetal');
}
function startPath(go, f) {
  if (go === 'fly') {
    const curve = flightPath(P.pos.clone(), f.params.there);
    P.path = { kind: 'fly', curve, len: curve.getLength(), s: 0, wait: 0.9 };
    carrier.phase = 'pick'; carrier.t = 0; carrier.g.visible = true;
    carrier.from.set(P.pos.x - Math.sin(C.yaw) * 10, P.pos.y + 12, P.pos.z - Math.cos(C.yaw) * 10);
    P.mode = 'fly'; P.vel.set(0, 0, 0);
    return;
  }
  const r = lib.rope, at = (v, y) => new THREE.Vector3(v.x, y, v.z), V = lib.holloway.vault, hk = lib.hooks[hookHere()];
  if (go === 'hook') P.path = { kind: 'climb', rope: true, hook: hk, pts: [[at(hk.foot, hk.foot.y + 0.3), 4], [at(hk.foot, hk.over.y), 4.4], [hk.top.clone().setY(hk.top.y + 0.3), 3.5], [hk.top.clone(), 3]] };
  if (go === 'unhook') P.path = { kind: 'slide', rope: true, hook: hk, pts: [[hk.top.clone().setY(hk.top.y + 0.3), 3.5], [at(hk.foot, hk.over.y), 3.5], [at(hk.foot, hk.foot.y + 0.05), 9]] };
  if (go === 'climb') P.path = { kind: 'climb', rope: true, pts: [[at(r.foot, r.breakY + 0.2), 3], [at(r.foot, r.top + 0.6), 3.2], [r.hook.clone().setY(r.top + 0.5), 2.5], [r.topAt.clone(), 2.5]] };
  if (go === 'slide') {
    const off = r.foot.clone().sub(new THREE.Vector3(lib.tower.x, 0, lib.tower.z)).setY(0).setLength(0.9);
    P.path = { kind: 'slide', rope: true, pts: [[r.hook.clone().setY(r.top + 0.5), 3], [at(r.out, r.top + 0.6), 3], [at(r.foot, 0.05), 9], [at(r.foot, 0).add(off), 3]] };
  }
  if (go === 'bank') { const b = lib.bank.vault; P.path = { kind: 'slide', rope: false, pts: [[b.from.clone().setY(b.from.y + 3.8), 7], [b.to.clone().setY(b.to.y + 1.2), 7], [b.to.clone(), 4]] }; }
  if (go === 'vault') P.path = { kind: 'slide', rope: false, pts: [[V.from.clone().setY(V.from.y + 3.5), 7], [V.to.clone().setY(1.6), 7], [V.to.clone(), 4]] };
  P.mode = 'rope'; P.vel.set(0, 0, 0);
}
const chronicle = (f) => {
  for (const line of ask('chronicle', f)) if (line !== undefined && line !== null) return line; // '' says nothing

  if (f.machine === 'custom/walking' && f.params.tool === CALL) return `the jackdaws carry the page to ${placeName(f.params.there)}`;
  if (f.machine === 'custom/taking') return `the page takes ${f.params.thing.startsWith('food/') ? crews.dish(f.params.thing) : thing(f.params.thing)}`;
  if (f.machine === 'custom/allegiance') {
    const who = named(f.params.member), a = f.params;
    if (f.transition === 'watch') return `the page reads ${who}`;
    if (f.transition === 'lure') return `${who} takes ${crews.dish(a.food)} and leaves for the Library's table`;
    if (f.transition === 'rob') return `${who} takes ${crews.dish(a.food)} and stays`;
    if (f.transition === 'intimidate') return `${who} breaks, and goes home to ${placeName(a.home)}`;
  }
  if (f.machine === 'custom/seeing') return `the page sees ${thing(f.params.thing)}`;
  if (f.transition === 'learn') return `the page learns ${G.one(f.machine, 'name') || f.machine}`;
  if (f.machine === 'custom/falling') return `${named(f.params.foe)} brings the page down`;
  if (f.machine === 'custom/walking') return `the page goes to ${placeName(f.params.there)}${f.params.tool ? ` with ${thing(f.params.tool)}` : ''}`;
  return `${f.machine} ${f.transition}`;
};
// The world's own lines (the planner's), in words: crews and places by name, beasts by the crew they came from.
const crewOfMember = (id) => `crew/${id.split('/')[1].replace(/\d+$/, '')}`;
const named = (id) => {
  if (id === 'player/page') return 'the page';
  if (id.startsWith('crew/')) return G.one(id, 'name') || id;
  if (id.startsWith('place/')) return placeName(id);
  if (id.startsWith('captain/')) return G.one(id, 'name') || `the ${id.split('/')[1].replace(/^./, (c) => c.toUpperCase())}`;
  if (id.startsWith('member/')) return crews.beast?.(id)?.by || `one of ${G.one(crewOfMember(id), 'name') || 'a crew'}`; // by the look of it: 'the thin vole'
  if (id.startsWith('fuel/')) return G.one(id, 'name') || id.split('/')[1];
  if (id.startsWith('motive/')) return id.split('/')[1];
  if (id.startsWith('way/')) { const [, a, b] = id.split('/'); return `the way from ${placeName('place/' + a)} to ${placeName('place/' + b)}`; }
  return id.split('/').pop();
};
// What the planner says of itself is its log ("crew/edge answerRound: burns place/carr (fuel/reeds): ..."), and it's never
// shown. The little of it that's news is said again here in words for her. Nothing's said of a fire: that comes by the smoke,
// and by whoever comes running with it.
const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);
const TIDINGS = [
  [/^(member\/\w+) \([^)]*\) leaves crew\/\w+ and goes home to (place\/\w+)/, (m, place) => `${cap(named(m))} goes home to ${placeName(place)}.`],
  [/^(member\/\w+) leaves crew\/\w+ and comes to the table$|^(member\/\w+) comes to the table/, (a, b) => `${cap(named(a || b))} comes to the table.`],
  [/^(member\/\w+) goes hungry, grabs/, (m) => `${cap(named(m))} is gone in the night, back to Tally’s.`], // new
  [/^(captain\/\w+) eats (member\/\w+) of his own crew/, (c, m) => `${cap(named(c))} has eaten ${named(m)}, of his own crew.`], // new
  [/^everybeast reads (.+)$/, (book) => `Everybeast reads ${book.replace(/^The /, 'the ')}.`],
];
const worldLine = (line) => (/ puts together | is settled$/.test(line) ? '' : line // the log itself, with the names put in: for the tests (__gs.chronicle), and nowhere else
  .replace(/ \((feast)\/\w+\)/g, '')
  .replace(/ \((hunger|plunder|conformity|revenge|opportunism|dominance|antisocial|kin)\)/, '')
  .replace(/ (answer|answerRound|answerRoundBack|deny|denyBack|besiege): /, ' ')
  .replace(/\b(?:player|crew|place|captain|member|fuel|motive|way)\/[\w/]+/g, named));
const tiding = (line) => { for (const [re, say] of TIDINGS) { const m = line.match(re); if (m) return say(...m.slice(1)); } return ''; };

// ---------------------------------------------------------------- one step of the world
let time = 0, seen = -1, stride = 0;
/** The hall's fire. It burns on while a talk or a menu holds the world still, and low while she sleeps by it (sky.js, pass). */
let burnt = 0;
function hearthBurns(dt) {
  burnt += dt; const up = 1 - sky.passing;
  flames.forEach((f, i) => f.scale.set(1, (0.8 + 0.3 * Math.sin(burnt * (9 + i * 3) + i)) * (0.3 + 0.7 * up), 1));
  hearthLight.intensity = (6 + Math.sin(burnt * 11) * 0.8 + Math.sin(burnt * 23) * 0.5) * (0.2 + 0.8 * up);
}
function update(real) {
  input.poll(real);
  // a talk or a menu holds the world still; a blow that lands holds it for a few frames
  const held = ui.modal || X.paused;
  if (held) { hud(null, real); hearthBurns(real); each('update', (s) => s.still?.(real)); input.endFrame(); return; }
  if (X.stop > 0) X.stop = Math.max(0, X.stop - real);
  const dt = X.stop > 0 ? real * 0.05 : real;
  X.dt = dt; X.time = time += dt;
  if (input.look[0] || input.look[1]) { C.yaw -= input.look[0]; C.pitch = Math.min(1.15, Math.max(-0.12, C.pitch + input.look[1] * (body.s.settings.invertY ? -1 : 1))); C.lookT = 0; }
  C.lookT += dt;
  messageT = Math.max(0, messageT - dt);

  const p = prompt();
  if (input.act && p?.go) asked = null;
  if (input.act && typeof p?.go === 'function') { if (!p.f || G.fire(p.f).fired) p.go(p); }
  else if (input.act && p?.go) {
    // a rope over a hoist or a limb is within one place, so there's nothing for the world to allow: only the rope to hold
    if (!p.f || G.fire(p.f).fired) { if (p.go === 'offer') crews.offered(p); else if (p.go === 'talk') X.sys.people?.speak('npc/tamsin'); else if (p.go === 'read') openBook(); else if (p.go !== 'take') startPath(p.go, p.f); }
  }

  let speed = 0, run = 0;
  if (P.mode === 'walk') {
    const mx = override ? 0 : input.move[0], my = override ? 0 : input.move[1];
    const fx = -Math.sin(C.yaw), fz = -Math.cos(C.yaw), rx = Math.cos(C.yaw), rz = -Math.sin(C.yaw);
    let wx = rx * mx + fx * my, wz = rz * mx + fz * my;
    if (override) { wx = override.x; wz = override.z; }
    const m = Math.min(1, Math.hypot(wx, wz));
    run = (override ? override.run : input.run) ? 1 : 0;
    // A system may take her feet (a roll, a blow's step, a stagger): { x, z } is her velocity outright, slow scales her
    // walking, face turns her (null: she keeps facing as she is).
    X.want = { x: wx, z: wz, m, run };
    const hold = X.sys.combat?.control?.(dt, X.want) || null;
    const top = (run && !hold?.slow ? RUN : WALK) * m * (hold?.slow ?? 1) * (X.wade ?? 1);
    const k = Math.min(1, (P.grounded ? 14 : 2.5) * dt);
    const tx = m > 0.02 ? (wx / Math.hypot(wx, wz)) * top : 0, tz = m > 0.02 ? (wz / Math.hypot(wx, wz)) * top : 0;
    if (hold && hold.x !== undefined) { P.vel.x = hold.x; P.vel.z = hold.z; }
    else { P.vel.x += (tx - P.vel.x) * k; P.vel.z += (tz - P.vel.z) * k; }
    if (hold && hold.face !== undefined) { if (hold.face !== null) [P.face, P.faceV] = smoothDampAngle(P.face, hold.face, P.faceV, 0.05, dt); }
    else if (m > 0.05) [P.face, P.faceV] = smoothDampAngle(P.face, Math.atan2(wx, wz), P.faceV, 0.08, dt);
    if (P.grounded) {
      // walk along the ground, not into it: on a slope her step rises or falls with the surface
      const hit = floorBelow(P.pos.x, P.pos.y + 0.3, P.pos.z, 0.8);
      const n = hit && hit.face ? hit.face.normal : null;
      P.vel.y = n && Math.abs(n.y) > 0.6 ? -(P.vel.x * n.x + P.vel.z * n.z) / n.y : 0;
    } else P.vel.y -= GRAVITY * dt;
    const was = P.grounded;
    let ground = collide(dt);
    if (!ground && was && P.vel.y < 2.5) { // keep her feet on a stair or a slope going down
      // only ground keeps them: off a cliff or a gorge's wall she goes over the edge and falls (the edge sweep found her
      // walking down faces as if they were stairs, so the snap-back, not the land, was what stopped her)
      const hit = floorBelow(P.pos.x, P.pos.y + 0.3, P.pos.z, 0.95);
      const ny = hit ? Math.abs(hit.face.normal.y) : 0;
      // her body is round underneath, so on a slope it rests a little above the ground straight below it (set flush, it was
      // pushed out sideways every frame, and she slid off the mill's roof standing still)
      if (ny > 0.6) { P.pos.y = hit.point.y + CR * (1 / ny - 1); ground = true; }
    }
    P.grounded = ground;
    P.airT = ground ? 0 : P.airT + dt;
    if (!ground) P.peak = Math.max(P.peak ?? P.pos.y, P.pos.y);
    else if (P.peak !== undefined) { const h = P.peak - P.pos.y; P.peak = undefined; crews.landed(h); if (h > 0.35) bus.emit('landed', { h }); }
    speed = Math.hypot(P.vel.x, P.vel.z);

    // Crossing into another place is the world's to allow: custom/walking fires, or she stays where she was.
    const here = G.at(), there = regionOf(P.pos);
    if (there && there !== here && !(X.sys.captains?.held === here && G.may(G.walking(here, there)).fired)) { // (in the middle of a captain's fight she's still where he is)
      if (there === regionCand) regionT += dt; else { regionCand = there; regionT = 0; }
      if (regionT > 0.12) {
        const f = G.walking(here, there);
        const r = f ? G.fire(f) : { fired: false, reason: 'no-way' };
        if (!r.fired && P.airT > 0.12) { P.mode = 'fall'; P.fallT = 0; P.grounded = false; } // she fell where no way goes: a fall, and back
        else if (!r.fired) { // she walked there: the land should have stopped her. Kept as a net, and counted for the tests.
          leaks.push({ here, there, x: P.pos.x, z: P.pos.z });
          P.pos.copy(lastGood); P.vel.set(0, 0, 0); say(whyNot(here, there, r));
        }
        regionCand = null; regionT = 0;
      }
    } else {
      regionCand = null; regionT = 0;
      if (there === here && P.grounded) lastGood.copy(P.pos);
    }
    const wy = lib.waterAt(P.pos.x, P.pos.z, P.pos.y);
    if (P.grounded && there === here && (wy === null || P.pos.y > wy + 0.3)) shore = { at: P.pos.clone(), place: here };
    if (P.pos.y < -9 || (wy !== null && P.pos.y < wy - 0.8)) { P.mode = 'fall'; P.fallT = 0; P.sunk = wy; bus.emit('sank', { water: wy !== null }); } // too deep: she sinks, and the fall sends her back
  } else if (P.mode === 'rope') {
    const [pt, v] = P.path.pts[0];
    const d = pt.clone().sub(P.pos), L = d.length(), stepLen = v * dt;
    if (L <= stepLen) { P.pos.copy(pt); P.path.pts.shift(); } else P.pos.addScaledVector(d, stepLen / L);
    if (P.path.rope && (P.path.kind !== 'slide' || P.path.pts.length > 1)) {
      const to = P.path.hook ? P.path.hook.top : lib.tower;
      [P.face, P.faceV] = smoothDampAngle(P.face, Math.atan2(to.x - P.pos.x, to.z - P.pos.z), P.faceV, 0.12, dt);
    }
    if (P.path.look || P.path.turn) { const w = P.path.look ? [P.path.look.x - P.pos.x, P.path.look.z - P.pos.z] : [d.x, d.z]; if (Math.hypot(...w) > 0.05) [P.face, P.faceV] = smoothDampAngle(P.face, Math.atan2(...w), P.faceV, 0.18, dt); }
    if (!P.path.pts.length) { const { done } = P.path; P.mode = 'walk'; P.grounded = true; P.vel.set(0, 0, 0); done?.(); lastGood.copy(P.pos); }
  } else if (P.mode === 'fly') {
    // the world has already moved her (the firing came first); this is the frame's part, the flight itself
    const fp = P.path;
    if (fp.wait > 0) fp.wait -= dt; // the jackdaw comes down to her
    else {
      const v = Math.min(18, 4 + Math.min(fp.s, fp.len - fp.s) * 0.9);
      fp.s = Math.min(fp.len, fp.s + v * dt);
      const u = fp.s / fp.len;
      P.pos.copy(fp.curve.getPointAt(u));
      const tan = fp.curve.getTangentAt(Math.min(0.999, u));
      if (Math.hypot(tan.x, tan.z) > 0.2) [P.face, P.faceV] = smoothDampAngle(P.face, Math.atan2(tan.x, tan.z), P.faceV, 0.3, dt);
      if (fp.s >= fp.len) {
        P.mode = 'walk'; P.grounded = true; P.vel.set(0, 0, 0); lastGood.copy(P.pos);
        carrier.phase = 'leave'; carrier.t = 0; carrier.from.copy(P.pos).setY(P.pos.y + 1.5);
      }
    }
  } else if (P.mode === 'fall') {
    P.fallT += dt;
    // It's a way that's shut to her, not the ground that has gone: she lands on what's there while it goes dark (she used to
    // go through it, and a player saw the underside of Tithe Hill). In water she goes down slowly, and the lens stays above.
    if (P.sunk !== null) { const k = Math.min(1, dt * 5); P.vel.x -= P.vel.x * k; P.vel.z -= P.vel.z * k; P.vel.y += (-1.2 - P.vel.y) * k; P.pos.addScaledVector(P.vel, dt); }
    else { P.vel.y -= GRAVITY * dt; if (collide(dt)) { P.grounded = true; P.vel.x *= 1 - Math.min(1, dt * 8); P.vel.z *= 1 - Math.min(1, dt * 8); } }
    if (P.fallT > 1.3) {
      const out = P.sunk !== null && !P.thrown && shore?.place === G.at() ? shore.at : null; P.sunk = null;
      if (P.thrown) { // thrown out: off Tithe Hill it's down the bank (a walk the world allows); at the mill it's round the back
        const out = P.thrown === 'place/hill' && G.walking('place/hill', 'place/hillfoot');
        if (out) G.fire(out);
        crews.calm();
        P.thrown = null; P.peak = undefined;
      }
      stand(crews.outside?.(G.at()) || out || anchorOf(G.at())); bus.emit('back', { place: G.at() }); }
  }
  if (G.version !== seen) { seen = G.version; sky.sync(); applyGates(); crews.sync(); charred.visible = G.one('place/ashbridge', 'burnt') === 'status/yes'; each('sync', (s) => s.sync?.()); }
  crews.update(dt, { speed: P.mode === 'walk' ? speed : 0, running: P.mode === 'walk' && speed > WALK + 0.6 });
  if (P.mode === 'walk' && P.grounded) { stride += speed * dt; if (stride > (speed > WALK + 0.6 ? 1.5 : 1.05)) { stride = 0; bus.emit('step', { place: G.at(), run: speed > WALK + 0.6 }); } }
  X.speed = speed; X.running = P.mode === 'walk' && speed > WALK + 0.6;
  each('update', (s) => s.update?.(dt));

  // the page's pose
  page.root.position.copy(P.pos);
  page.root.rotation.y = P.face;
  page.pose(dt, { act: X.sys.combat?.pose?.() || null, speed: P.mode === 'walk' && P.grounded ? speed : 0, run, air: (P.mode === 'fall' && !P.grounded) || P.mode === 'fly' || (P.mode === 'walk' && P.airT > 0.2), rope: P.mode === 'rope' ? P.path?.kind || 'climb' : null });
  const under = floorBelow(P.pos.x, P.pos.y + 0.2, P.pos.z, 30);
  blob.visible = !!under && P.mode !== 'fall' && P.mode !== 'fly';
  if (under) { blob.position.set(P.pos.x, under.point.y + 0.03, P.pos.z); blob.scale.setScalar(Math.max(0.3, 1 - (P.pos.y - under.point.y) / 6)); }

  // below ground the stacks are dark; her lantern, if the world says she holds one, carries a little light
  const s = lib.stacks;
  const inside = P.pos.x > s.x0 - 0.5 && P.pos.x < s.x1 + 0.5 && P.pos.z > s.z0 - 0.5 && P.pos.z < s.z1 + 0.5;
  const reg = regionOf(P.pos), below = !inside && world.places[reg]?.level === 'level/below';
  const dark = inside ? Math.min(1, Math.max(0, -P.pos.y / 2.2)) : below ? (reg === 'place/pollard' ? 0.75 : Math.min(1, Math.max(0, (lib.height(P.pos.x, P.pos.z) - P.pos.y) / 2.2))) : 0;
  const lit = G.holds('tool/lantern');
  lantern.intensity = lit ? 5 * dark : 0;
  lantern.position.set(P.pos.x + Math.sin(C.yaw) * 0.8 * dark, P.pos.y + 1.2 + 0.3 * dark, P.pos.z + Math.cos(C.yaw) * 0.8 * dark); // (below ground it's held to the side of her that's seen, or she's a black shape under her own light)
  mats.day.visible = dark > 0.02; mats.day.opacity = dark; mats.day.color.copy(sky.horizon);

  // the world's small motions
  hearthBurns(dt);
  wormLight.intensity = dark * (3.2 + Math.sin(time * 1.3) * 0.5); worm.visible = dark > 0.3;
  ropeMesh.visible = G.at() === 'place/tower' || (P.mode === 'rope' && P.path.rope && !P.path.hook); // she takes it with her
  lib.hooks.forEach((h, i) => (hookRopes[i].visible = (P.mode === 'rope' && P.path.hook === h) || (G.at() === h.place && P.mode === 'walk' && P.grounded && P.pos.y > h.high)));
  buzzard.g.visible = G.one('captain/buzzard', 'state') === 'standing' && !X.sys.captains?.drawn;
  if (buzzard.g.visible) {
    buzzard.head.rotation.y = Math.sin(time * 0.6) * 0.7;
    const near = Math.hypot(P.pos.x - buzzard.g.position.x, P.pos.z - buzzard.g.position.z);
    buzzard.g.scale.setScalar(near < 6 ? 1.12 : 1); // it puffs up when you come close
  }
  if (carrier.phase !== 'gone') {
    carrier.t += dt;
    const g = carrier.g, flap = (rate, amp) => carrier.wings.forEach((w) => (w.pivot.rotation.z = w.s * Math.sin(time * rate) * amp));
    if (carrier.phase === 'pick') { // down to her, then she's held
      const k = Math.min(1, carrier.t / 0.9), e = k * k * (3 - 2 * k);
      g.position.lerpVectors(carrier.from, P.pos.clone().setY(P.pos.y + 1.55), e);
      g.lookAt(P.pos.x, g.position.y - 0.5 * (1 - e), P.pos.z + 0.001);
      flap(16, 0.7);
      if (P.mode === 'fly' && P.path.wait <= 0) carrier.phase = 'carry';
    } else if (carrier.phase === 'carry') {
      g.position.copy(P.pos).setY(P.pos.y + 1.55);
      g.rotation.set(0, P.face, 0);
      flap(P.path && P.path.s < 6 ? 14 : 7, 0.55);
    } else if (carrier.phase === 'leave') { // up and away home
      g.position.copy(carrier.from).add(new THREE.Vector3(Math.sin(P.face) * carrier.t * 9, carrier.t * 6, Math.cos(P.face) * carrier.t * 9));
      flap(12, 0.6);
      if (carrier.t > 2.5) { carrier.phase = 'gone'; g.visible = false; }
    }
  }
  for (const d of daws) {
    d.a += d.v * dt;
    d.g.position.set(lib.tower.x + Math.cos(d.a) * d.r, d.y + Math.sin(time * 0.7 + d.r) * 0.8, lib.tower.z + Math.sin(d.a) * d.r);
    d.g.rotation.y = -d.a;
    d.wings.forEach((w, i) => (w.rotation.z = (i ? -1 : 1) * Math.sin(time * 14 + d.r) * 0.6));
  }
  lens(dt, speed, dark);
  camera.position.copy(C.pos);
  X.shake = Math.max(0, X.shake - real * 1.6);
  const shake = body.s.settings.shake ? Math.max(crews.shake, X.shake) : 0;
  if (shake > 0) { camera.position.x += Math.sin(X.time * 71) * shake * 0.35; camera.position.y += Math.sin(X.time * 83) * shake * 0.35; }
  camera.lookAt(target); if (C.side > 0.03 && P.mode === 'walk') frameBoth();
  if (X.view) X.view(camera, dt); // a scene takes the camera (the story's own shots)
  sky.update(dt, { dark, lit });
  seeUpdate(camera, skyEye.set(P.pos.x, P.pos.y + 0.8, P.pos.z), true);

  hud(p, real);
  input.endFrame();
}

// ---------------------------------------------------------------- the HUD: where the world says you are, what you can do,
// and what the world has just done
function hud(p, dt) {
  const now = performance.now();
  const lately = (x) => now - x.at < 9000, chron = [...G.heard.filter(lately).map((h) => ({ text: chronicle(h.f), at: h.at })), ...G.told.filter(lately).map((t) => ({ text: worldLine(t.line), at: t.at + 1 }))]
    .filter((x) => x.text && now - x.at < 9000).sort((a, b) => a.at - b.at)
    .reduce((out, x) => { const last = out[out.length - 1]; if (last && last.text === x.text) { last.n++; last.at = x.at; } else out.push({ ...x, n: 1 }); return out; }, []).slice(-5) // the same thing again is a count
    .map((x) => ({ text: x.n > 1 ? `${x.text} (${x.n})` : x.text, opacity: Math.min(1, (9000 - (now - x.at)) / 1500) }));
  X.lastChron = chron; // all of it, for the tests
  ui.update(dt, { prompt: p, read: reading(), place: placeName(G.at()), chron: news(now), fade: P.mode === 'fall' ? Math.min(1, P.fallT / 0.9) : X.fade || 0 });
}
// What the corner says: only what happens out of her sight. What she did herself, and what's done in front of her, she has
// seen (Jason, 12-25: "lighter on explanation"). One thing at a time, and each has its few seconds.
const fresh = { n: G.told.length, line: null };
function news(now) {
  if (X.sys.story?.scene) { if (fresh.line) fresh.line.at = now; return []; } // it keeps till a scene's over
  if (fresh.line && now - fresh.line.at > 7500) fresh.line = null;
  while (!fresh.line && fresh.n < G.told.length) {
    const { line, at } = G.told[fresh.n++], here = G.at(), crew = (line.match(/crew\/\w+/) || [])[0];
    const text = now - at > 30000 || line.includes(here) || (crew && G.one(crew, 'at') === here) ? '' : tiding(line); if (!text) continue;
    if (text === fresh.last && now - fresh.lastAt < 20000) continue; // six of them going home is one piece of news
    fresh.line = { text, at: now }; fresh.last = text; fresh.lastAt = now;
  }
  const f = fresh.line; return f ? [{ text: f.text, opacity: Math.min(1, (now - f.at) / 700, Math.max(0, 7500 - (now - f.at)) / 1500) }] : [];
}
const reading = () => (X.sys.story?.scene ? X.sys.story.line() : P.mode === 'walk' || P.mode === 'rope' ? ask('line').find(Boolean) || crews.line() || (X.sys.murmur?.now ? '' : gateLine()) : '');
/** Put her down somewhere, on her feet. */
function stand(v) { P.pos.copy(v); P.vel.set(0, 0, 0); P.mode = 'walk'; P.sunk = null; P.path = null; P.grounded = true; P.airT = 0; P.peak = undefined; lastGood.copy(P.pos); }

// ---------------------------------------------------------------- start
// The same game open in two windows: whichever wrote last has the save, and the other stops writing and says so.
addEventListener('storage', (e) => {
  if ((e.key !== SAVED && e.key !== BODY) || G.elsewhere) return;
  G.leave(); body.shut = true;
  ui.say('', ['This is open in another window now.', 'Shut this, and go on here from where that one is.']).then(() => location.reload()); // new
});
function resize() { R.resize(innerWidth, innerHeight, camera); }
addEventListener('resize', resize);
resize();
// The first morning: she wakes facing Keeper Rue, so what she's offered first is somebeast to talk to, not another week's sleep.
if (FROM === 'start' && !G.log.length) {
  const rue = X.sys.people?.where?.('npc/rue'), v = rue?.pos || rue;
  if (v) { const dx = P.pos.x - v.x, dz = P.pos.z - v.z, d = Math.hypot(dx, dz) || 1; stand(new THREE.Vector3(v.x + (dx / d) * 1.7, P.pos.y, v.z + (dz / d) * 1.7)); P.face = Math.atan2(-dx, -dz); C.yaw = Math.atan2(dx, dz) + 0.5; }
} else if (lib.arenas[G.at()]) { const a = lib.arenas[G.at()].foe; P.face = Math.atan2(a.x - P.pos.x, a.z - P.pos.z); C.yaw = P.face + Math.PI; } // come back to on a captain's ground: he isn't behind her
C.pos.set(P.pos.x + Math.sin(C.yaw) * C.dist, P.pos.y + 1 + Math.sin(C.pitch) * C.dist, P.pos.z + Math.cos(C.yaw) * C.dist);

// Who has to be seen, before each picture: whoever she's locked on to, and whoever's nearest to landing a blow. Everybeast
// else that stands in front of them, or of her, thins out (seethrough.js). What a beast wears or carries that isn't part
// of its own mesh is found now and then, whoever made it, and thins with it.
const minded = [], LONG = 0.62; let sought = 0;
function regard() {
  minded.length = 0; const k = X.lock; if (k?.pos && k.alive !== false && !k.unseen) minded.push(k);
  let f = null, ft = 1.4; for (const q of X.sys.combat?.foes || []) if (q !== k && q.alive && q.on && q.mv && !q.unseen) { const t = q.landing(); if (t < ft && q.pos.distanceTo(P.pos) < 14) { ft = t; f = q; } }
  if (f) minded.push(f);
  mind(camera, minded, !X.sys.story?.scene);
  if ((sought = (sought + 1) % 20) !== 1) return;
  scene.traverse((o) => {
    if (!o.isSkinnedMesh || o.parent === page.rig.root) return; // (asked again each time: a thing can be put in a hand long after the hand was made)
    const own = o.material.userData.veil, long = !own || own.long; veil(o.material, { long: LONG });
    o.parent?.traverse((m) => { if (m.isMesh && m !== o && opaque(m.material)) veil(m.material, { long: long ? LONG : 0 }); });
  });
}
const picture = () => { regard(); R.render(scene, camera, scene.fog.color); };

let started = Q.has('play'), last = performance.now();
const title = $('title');
if (started) title.hidden = true;
const begin = () => { if (!started) { started = true; title.hidden = true; input.playing = true; bus.emit('begin', { fresh: !G.log.length }); } };
if (started) { input.playing = true; bus.emit('begin', { fresh: !G.log.length }); }
X.begin = begin; // the title is ui.js's, and says when

function frame(now) {
  requestAnimationFrame(frame); // first, so one bad step isn't the last
  const dt = Math.min(0.05, Math.max(0, (now - last) / 1000)); // the first frame can be stamped before the page finished loading
  last = now;
  if (started) update(dt);
  else { input.poll(dt); ui.title?.(dt); input.endFrame(); }
  each('draw', (s) => s.draw?.(dt));
  picture();
}
if (!MANUAL) requestAnimationFrame(frame);

// For tests: a fixed-step world, a way to steer in world directions, and the state.
window.__gs = {
  X, body, ui, bus, input, errors, sys: X.sys, P, C, lib, G, world, crew: crews, crewLayer: crews.layer, charred, leaks, gateGroups, regionOf, camera, scene, R, flights, carrier, CLEAR,
  /** How fogged a point looks from an eye, by the same sum the shader does (weather.js), with the haze as it is now. */
  fog(eye, p) { return fogAmount(eye, p, { haze: [scene.fog.near, scene.fog.far] }); },
  get crews() { return Object.fromEntries(CREWS.map((c) => [c, { at: G.one(c, 'at'), loyal: G.loyal(c).length, drawn: crews.layer.children.filter((b) => b.userData.crew === c && b.userData.loyal).length }])); },
  get chronicle() { return (X.lastChron || []).map((c) => c.text); },
  get place() { return G.at(); },
  get prompt() { return prompt(); }, tiding: (line) => tiding(line),
  get message() { return messageT > 0 ? message : ''; },
  get read() { return reading(); },
  step(n = 1, dt = 1 / 60) { for (let i = 0; i < n; i++) update(dt); },
  drive(x, z, run = false) { override = x || z ? { x, z, run } : null; },
  act() { input.pressAct(); },
  /** Tests: she goes to a place by the world's own ways, every step a firing, and stands at its anchor. Says '' or where it stuck. */
  travel(to) {
    const from = new Map([[G.at(), null]]), q = [G.at()];
    while (q.length && !from.has(to)) {
      const h = q.shift();
      for (const id of G.ways) { const a = G.one(id, 'from'), b = G.one(id, 'to'), o = a === h ? b : b === h ? a : null; if (o && !from.has(o) && G.one(id, 'passable') === 'status/yes' && G.walking(h, o) && !(G.one(id, 'needs') && !G.holds(G.one(id, 'needs')))) { from.set(o, h); q.push(o); } }
    }
    if (!from.has(to)) return `no way to ${to} from ${G.at()}`;
    const path = []; for (let p = to; p !== G.at(); p = from.get(p)) path.unshift(p);
    for (const p of path) if (!G.fire(G.walking(G.at(), p)).fired) return `stuck at ${G.at()}, before ${p}`;
    stand(anchorOf(to)); return '';
  },
  press(name) { input.press(name); }, hold(name, on) { input.hold(name, on); },
  teleport(x, y, z) { P.pos.set(x, y, z); P.vel.set(0, 0, 0); P.mode = 'walk'; P.grounded = true; lastGood.copy(P.pos); },
  // Tests only: stand her at a point and tell the world she is in the place there, as if she had walked in. Not a
  // firing: nothing is logged or saved, and a reload forgets it. The edge sweep (claude-memory, tools/greenstone/test/
  // edges.cjs) uses it to start a walk on either side of every border.
  stand(x, y, z) {
    this.teleport(x, y, z);
    const p = regionOf(P.pos), k = 'player/page\u0000at', old = G.w.facts.get(k) || [{}];
    if (p) { G.w.facts.set(k, [{ ...old[0], node: p }]); G.version++; G._may.clear(); }
    return p;
  },
  start() { begin(); },
  draw() { each('draw', (s) => s.draw?.(1 / 60)); picture(); },
  spot: (id, place) => X.spot(id, place), standAt: (v) => stand(v),
  // For viewsheds: stand the camera at an eye and look at a point, with the world's own light and fog.
  look(eye, at, fov = 58) {
    camera.fov = fov; camera.updateProjectionMatrix();
    camera.position.set(eye[0], eye[1], eye[2]); camera.lookAt(at[0], at[1], at[2]);
    sky.follow();
    seeUpdate(camera, new THREE.Vector3(at[0], at[1], at[2]), false);
    R.render(scene, camera, scene.fog.color);
  },
  THREE,
};
