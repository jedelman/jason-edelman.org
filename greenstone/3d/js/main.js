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
import { smoothDamp, smoothDampAngle, angleTo, faceToFace } from './camerawork.js';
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
const unread = !G.log.length && !Object.keys(body.s.flags).length && !body.s.weeks; // a page that has only just been opened: nothing in her log, and nothing kept of her (gentle.js)
// Every firing the page makes is told to whoever listens: 'fired' { f }, and 'place' { from, to } when it moved her.
const fire = G.fire.bind(G);
G.fire = (f) => {
  const from = G.at(), r = fire(f);
  if (r.fired) { bus.emit('fired', { f }); if (G.at() !== from) bus.emit('place', { from, to: G.at() }); }
  return r;
};
const X = { THREE, scene, camera, G, world, input, body, bus, sky, Q, FROM, CLEAR, unread, sys: {}, lock: null, stop: 0, shake: 0, ground: [] };
const ui = X.ui = makeUI(X);

// ---------------------------------------------------------------- the Library
const tex = makeTextures();
const lam = (map) => seeThrough(n64ify(new THREE.MeshLambertMaterial({ map, vertexColors: true })));
const mats = { stone: lam(tex.stone), flag: lam(tex.flag), grass: lam(tex.grass), leaf: lam(tex.leaf), wood: lam(tex.wood), books: lam(tex.books), slate: lam(tex.slate),
  water: new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: 0.82, depthWrite: false }),
  ember: seeThrough(new THREE.MeshBasicMaterial({ vertexColors: true })), // (a lit window goes with the wall it's in, or it hangs in the air by itself)
  day: new THREE.MeshBasicMaterial({ visible: false, vertexColors: true, transparent: true, fog: false, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }), // daylight at the top of a way out, seen from the dark (land.js, trench)
  smoke: new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.5, depthWrite: false }) };
mats.day.onBeforeCompile = (sh) => { // close to the lens it's nothing: down the hole into the barrow it was a white slab stood between the lens and her
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vNear;').replace('#include <project_vertex>', '#include <project_vertex>\nvNear = length(mvPosition.xyz);');
  sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vNear;').replace('#include <dithering_fragment>', '#include <dithering_fragment>\ngl_FragColor.a *= smoothstep(2.5, 8.0, vNear);');
};
const breath = () => new Promise((go) => setTimeout(go)); await breath(); // (the land takes a while to build, and what's on the glass has a chance to be drawn first, and again after)
const lib = buildLibrary(world, mats, { season: G.one('sky/greenstone', 'season') });
for (const m of [mats.leaf, mats.fringe]) if (m) m.userData.lens = new THREE.Vector2(1.3, 3.6); // the camera can be in a crown or a hedge: it looks out of it
mats.dim.userData.heap = 1; mats.ember.userData.lens = new THREE.Vector2(1.7, 2.1); // a flame this near the lens isn't drawn at all (a candle a foot off filled the Granary's picture, 12-26), nor a pane, its edges either: they were left as bars of light
for (const m of [mats.wood, mats.lit, mats.warm, mats.dim, mats.cloth, mats.slate]) if (m) m.userData.built = 1; // not the ground, however flat it lies: a ramp's boards at the height of her chin were left right across a fight (seethrough.js)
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

// The ash bridge once the world says it has burnt: the land draws it so (library.js), and this is only for asking.
const charred = { get visible() { return G.one('place/ashbridge', 'burnt') === 'status/yes'; } };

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

// ---------------------------------------------------------------- a post in the way, and the way beside it
// She's pushing at something and it's stopped her. If there's an opening a pace and a half to one side or nearer (a gate she's
// clipped the edge of, a doorway, the legs of the bell frame), she's eased along to it. It's an opening if she'd get on by it: a body
// her size is walked there and on, pushing as she's pushing, over ground she can stand on, into a place the world lets her into. Where
// there isn't one, or she'd slide clear by herself, nothing pulls at her, and nothing pulls twice.
const gap = { t: 0, stuck: 0, look: 0, x: 0, z: 0, ux: 0, uz: 0, sx: 0, sz: 0, since: 9, fx: 1e9, fz: 1e9 }, gapN = new THREE.Vector3(), gapA = new THREE.Vector3(), gapB = new THREE.Vector3();
const trial = { pos: new THREE.Vector3(), vel: new THREE.Vector3() }, side = { pos: new THREE.Vector3(), vel: new THREE.Vector3() };
/** Walked on from here for seven tenths of a second, does she get anywhere? */
function getsOn(from, ux, uz) {
  trial.pos.copy(from); for (let i = 0; i < 14; i++) { trial.vel.set(ux * 3, -3, uz * 3); collide(0.05, trial); if (trial.pos.y < from.y - 0.7) return false; }
  return (trial.pos.x - from.x) * ux + (trial.pos.z - from.z) * uz > 1.3;
}
function beside(ux, uz) {
  // what's stopped her, and which way it faces: straight ahead of her, or under one shoulder
  let near = 1; const from = gapA, to = gapB, rx = -uz, rz = ux;
  for (const h of [0.32, 0.95]) for (const o of [0, 0.22, -0.22]) { from.set(P.pos.x + rx * o, P.pos.y + h, P.pos.z + rz * o); to.set(from.x + ux, from.y, from.z + uz); const d = felt(from, to, near); if (d < near && Math.abs(hitN.y) < 0.6) { near = d; gapN.set(hitN.x, 0, hitN.z).normalize(); } }
  if (near >= 1 || getsOn(P.pos, ux, uz)) return null; if (gapN.x * ux + gapN.z * uz > 0) gapN.negate();
  return (-(gapN.x * ux + gapN.z * uz) > 0.66 && opening(gapN.x, gapN.z, ux, uz)) || opening(-ux, -uz, ux, uz); // (in the corner of something, square to the way she's pushing)
}
function opening(nx, nz, ux, uz) {
  const tx = -nz, tz = nx, first = tx * ux + tz * uz >= 0 ? 1 : -1; let best = null;
  for (const s of [first, -first]) {
    side.pos.set(P.pos.x + nx * 0.04, P.pos.y, P.pos.z + nz * 0.04);
    for (let off = 0; off < (best ? best.off - 0.1 : 1.7);) {
      const x = side.pos.x, z = side.pos.z; for (let i = 0; i < 2; i++) { side.vel.set(tx * s * 3, -1, tz * s * 3); collide(0.05, side); } const d = (side.pos.x - x) * tx * s + (side.pos.z - z) * tz * s; off += d; if (d < 0.1 || side.pos.y < P.pos.y - 0.7) break; // (a tenth: the posterns are up a ramp along the wall)
      gapA.copy(side.pos).y += 0.6; gapB.set(gapA.x + ux * 1.1, gapA.y, gapA.z + uz * 1.1); if (solidBetween(gapA, gapB) || !getsOn(side.pos, ux, uz) || depthAt(trial.pos.x, trial.pos.z, trial.pos.y) > 0.5) continue;
      const there = regionOf(trial.pos), here = G.at(); if (there && there !== here && !G.may(G.walking(here, there)).fired) continue;
      if (!best || off < best.off) best = { x: tx * s, z: tz * s, off }; break;
    }
  }
  return best;
}
/** Where her feet go, pushing (ux, uz) at this pace: to the opening, if she's being eased to one; or null, as she's pushing. */
function eased(dt, ux, uz, top) {
  gap.since += dt;
  if (gap.t > 0) { // on her way to it, for as long as she goes on pushing the same way
    gap.t -= dt; const left = (gap.x - P.pos.x) * gap.sx + (gap.z - P.pos.z) * gap.sz; if (left < 0.04 || gap.ux * ux + gap.uz * uz < 0.9) { gap.t = 0; return null; }
    const v = Math.min(top, 0.6 + left * 7); return { x: gap.sx * v, z: gap.sz * v };
  }
  gap.stuck = P.vel.x * ux + P.vel.z * uz < top * 0.5 ? gap.stuck + dt : 0; gap.look -= dt; if (gap.stuck < 0.07 || gap.look > 0) return null;
  gap.look = 0.2; if (gap.since < 2 && Math.hypot(P.pos.x - gap.fx, P.pos.z - gap.fz) < 1) return null; const g = beside(ux, uz); if (!g) return null;
  gap.since = 0; gap.fx = P.pos.x; gap.fz = P.pos.z; gap.t = 0.9; gap.x = P.pos.x + g.x * (g.off + 0.05); gap.z = P.pos.z + g.z * (g.off + 0.05); gap.sx = g.x; gap.sz = g.z; gap.ux = ux; gap.uz = uz; return eased(0, ux, uz, top);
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
/** She's over a line that no way crosses. If what she's on is still in reach of her foot (or somewhere it goes on to), that's where she is. */
function verge(here) {
  let on = null; const p = newPos;
  for (const r of [0.5, 1, 1.4]) for (let k = 0; k < 8; k++) { const q = regionOf(p.set(P.pos.x + Math.sin(k * 0.7854) * r, P.pos.y, P.pos.z + Math.cos(k * 0.7854) * r)); if (q === here) return here; if (q && !on && G.may(G.walking(here, q)).fired) on = q; }
  return on;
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

// ---------------------------------------------------------------- back out of the water
// The way she came, a pace at a time, wherever she could stand. Water (or a drop that goes nowhere) gives her back on the
// side she went in from: dry, level, clear of anything solid and two paces from the edge, so standing there does nothing to
// her. And it doesn't take her again till she has let go of the way she was pushing and pushed some way herself (a newcomer,
// 12-26: put down on the lip, she slid in again and again with no thumb on the glass, till it killed her).
const trail = [], DEEP = 0.8; // (deeper than this over her feet, she goes under)
const depthAt = (x, z, y) => { const w = lib.waterAt(x, z, y); return w === null ? -9 : w - lib.height(x, z); };
function trod() { const l = trail[trail.length - 1]; if (l && l.distanceToSquared(P.pos) < 0.36) return; if (depthAt(P.pos.x, P.pos.z, P.pos.y) > 0.6 && (lib.waterAt(P.pos.x, P.pos.z, P.pos.y) ?? -99) - P.pos.y > 0.45) return; trail.push(P.pos.clone()); if (trail.length > 40) trail.shift(); }
const feeler = { pos: new THREE.Vector3(), vel: new THREE.Vector3(), r: 0.45, seg: 0.4 };
/** Can she be set down here, and stay? `wide` is how far off the edge has to be, `wet` how deep she may stand. Gives the spot on the ground, or null. */
function footing(x, y, z, wide, flat, wet) {
  if (depthAt(x, z, y) > wet) return null;
  const f = floorBelow(x, y + 1.2, z, 3.2); if (!f || Math.abs(f.face.normal.y) < flat) return null; const h = f.point.y;
  if ((lib.waterAt(x, z, h) ?? -99) > h - 0.02 + wet) return null;
  for (let r = wide; r > 0.3; r -= 0.55) for (let a = 0; a < 12; a++) { const u = x + Math.sin(a * 0.5236) * r, v = z + Math.cos(a * 0.5236) * r; if (depthAt(u, v, h) > DEEP - 0.15 && h - lib.height(u, v) < 6) return null; }
  for (let a = 0; a < 8; a++) { const u = x + Math.sin(a * 0.7854), v = z + Math.cos(a * 0.7854), q = floorBelow(u, h + 0.9, v, 3); if (!q || h - q.point.y > 1.1) return null; }
  feeler.pos.set(x, h + 0.08, z); feeler.vel.set(0, 0, 0); collide(0, feeler); if (Math.hypot(feeler.pos.x - x, feeler.pos.z - z) > 0.03 || feeler.pos.y - h > 0.2) return null;
  const spot = new THREE.Vector3(x, h, z), at = regionOf(newPos.set(x, h + 0.1, z)); return !at || at === G.at() ? spot : null;
}
/** Where she's given back: the nearest good footing to where she went in that she could have walked to from the way she came. */
function ashore() {
  const from = [...trail].reverse(), foes = [...(X.sys.combat?.foes || []).filter((f) => f.alive && f.on), ...[...crews.beasts.values()].filter((b) => b.loyal && b.mode !== 'hurt')].map((f) => f.pos), a = new THREE.Vector3(), b = new THREE.Vector3();
  for (const [wide, flat, wet] of [[2.3, 0.94, 0], [1.7, 0.85, 0], [2.3, 0.85, 0.5], [1.1, 0.75, 0.2]]) for (const t of from.slice(0, 14)) {
    let best = null, bs = 1e9;
    for (let r = 0; r <= 6.5; r += 0.65) for (let k = 0; k < (r ? 14 : 1); k++) {
      const x = t.x + Math.sin(k * 0.4488) * r, z = t.z + Math.cos(k * 0.4488) * r; let s = Math.hypot(x - P.pos.x, z - P.pos.z) + r * 0.3; for (const f of foes) s += Math.max(0, 5 - Math.hypot(f.x - x, f.z - z)); if (s >= bs) continue;
      const q = footing(x, t.y, z, wide, flat, wet); if (!q) continue;
      if (r) { if (solidBetween(a.set(t.x, t.y + 0.7, t.z), b.set(x, q.y + 0.7, z))) continue; let wet = false; for (let u = 0.2; u < 1; u += 0.2) if (depthAt(t.x + (x - t.x) * u, t.z + (z - t.z) * u, t.y) > 0.7) wet = true; if (wet) continue; }
      best = q; bs = s;
    }
    if (best) return best;
  }
  return null;
}

// ---------------------------------------------------------------- the camera, and the crews it looks for
const C = { yaw: P.face + Math.PI, pitch: 0.38, dist: 6.4, lookT: 9, lean: 0, rise: 0, side: 0, held: 0, out: 6.4, off: 0.38, to: 0.38, up: 0, shut: 0, cut: 0, think: 0, climb: 0, ring: 0, near: 1.5, hug: 0, both: 0, far: 0, ax: 0, ay: 0, swing: null, half: 1, aim: new THREE.Vector3(), v: [0, 0, 0], pos: new THREE.Vector3() };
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
await breath();
const SYSTEMS = ['finds', 'hearths', 'people', 'crossings', 'combat', 'captains', 'gentle', 'companions', 'sling', 'story', 'moments', 'murmur', 'sound'];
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
// thins (seethrough.js), and what's thick (a bank, a barn, a fallen ash) it comes over a little, under, or in front of.
// Where there's no room behind her it comes in to her shoulder and no nearer, and it doesn't climb over her head to look at
// her ears (every newcomer's first or second complaint, 12-25). If that puts it in a wall, it's in the wall: a wall's skin
// faces out, so from inside there's nothing of it to see, and what there is goes. And when she turns it, it turns, and stays.
const CLOSE = 2.3, HIGH = 0.95; // how near it comes, in paces, and how steeply it looks down of its own accord
//
// Some places are rooms, and the lens doesn't leave one while she's in it. `has` is the room, as near to its walls as the
// lens goes (a loft's walls are only felt as high as she can reach), and `top` is what's overhead: a vault, a tie beam.
const about = (test, by) => (q) => { const { x, z } = q; let ok = true; for (const [dx, dz] of [[by, 0], [-by, 0], [0, by], [0, -by]]) { q.x = x + dx; q.z = z + dz; if (!test(q)) { ok = false; break; } } q.x = x; q.z = z; return ok; };
const box = (r, m) => (q) => q.x > r.x0 + m && q.x < r.x1 - m && q.z > r.z0 + m && q.z < r.z1 - m;
const zoneOf = (place) => { const zs = lib.zones.filter((z) => z.place === place); return (q) => zs.some((z) => z.test(q)); };
const level = (test) => { const v = new THREE.Vector3(); return (q) => test(v.set(q.x, P.pos.y + 0.6, q.z)); }; // open to the sky: only its sides count
const ROOMS = {
  ...Object.fromEntries(['culvert', 'underhedge', 'barrowhalls', 'delvings'].map((k) => [`place/${k}`, { has: about(zoneOf(`place/${k}`), 0.4) }])),
  'place/springhead': { has: (() => { const w = lib.crossings.find((c) => c.way === 'way/springhead/granary').hold, all = about(zoneOf('place/springhead'), 0.4); return (q) => all(q) && (q.y < w.y - 2.5 || Math.hypot(q.x - w.x, q.z - w.z) > 1.7); })() }, // but not up in the shaft of the well, that hangs out of the vault and isn't felt
  'place/holloway': { has: level(box({ ...lib.holloway, z0: -1e3, z1: 1e3 }, 0.6)) },
  'place/pollard': { has: about(level(zoneOf('place/pollard')), 1.1), top: () => lib.arenas['place/pollard'].floor + 5.5 },
  'place/granary': { has: about(level(zoneOf('place/granary')), 0.5), top: () => lib.arenas['place/granary'].floor + 4.7 }, // under the tie beams
  'place/barnloft': { has: about(level(zoneOf('place/barnloft')), 0.5), top: (q) => { const A = lib.arenas['place/barnloft']; return A.floor + Math.min(3.4, 2.1 + 6.6 * (1 - Math.abs(q.z - A.center.z) / 7.7)); } }, // and the slope of the thatch
};
ROOMS['place/culvert'].stage = { has: box(lib.landmarks.culvert, 0.35) }; // the Rat King's own room, without the ways into it
const HALL = { has: box(lib.hall, 0.35), top: (q) => 2.7 + 2.4 * (1 - Math.abs(q.z - (lib.hall.z0 + lib.hall.z1) / 2) / 4.8) }; // (its roof isn't felt either)
const inWell = box(lib.stacks.well, 0.2), STACKS = { has: box(lib.stacks, 0.3), top: (q) => (inWell(q) ? 3 : -0.75) }, UNDER = { has: () => true, top: (q) => (lib.indoors(back.set(q.x, P.pos.y + 0.6, q.z)) ? lib.arenas['place/granary'].floor - 1.1 : Infinity) }; // (among the Granary's stones there's a floor over her and no walls)
function roomOf(p) {
  const s = lib.stacks, H = lib.hall; if (p.y < -1.2 && p.x > s.x0 && p.x < s.x1 && p.z > s.z0 && p.z < s.z1) return STACKS;
  if (p.y < 2 && p.x > H.x0 && p.x < H.x1 && p.z > H.z0 && p.z < H.z1) return HALL;
  return ROOMS[regionOf(p)] || (lib.indoors?.(p) ? UNDER : null);
}
const chest = new THREE.Vector3(), way = new THREE.Vector3(), spot = new THREE.Vector3(), back = new THREE.Vector3(), hitN = new THREE.Vector3(), back2 = new THREE.Vector3();
// How far a line runs before something solid, and which way that faces (hitN).
function felt(from, to, L) {
  seeRay.origin.copy(from); seeRay.direction.subVectors(to, from).normalize(); let d = L;
  for (const bvh of colliders()) { const h = bvh.raycastFirst(seeRay, THREE.DoubleSide, 0, d); if (h && h.distance < d) { d = h.distance; hitN.copy(h.face.normal); } }
  if (from.y < -0.5 || to.y < -0.5) d = underLog(from, d);
  return d;
}
// And for the lens, before something it isn't to look through either, felt or not.
function run(from, to, L) { let d = felt(from, to, L); roofed = false; if (from.y > 2.8 || to.y > 2.8) d = underEaves(from, d); return roundHuts(from, d); }
// The fallen ash is only felt on top, where she walks. From the lane under it the lens has the whole round of it to miss.
const LOG = { ...lib.holloway.bridge, y: -1.62, r: 1.8 };
function underLog(from, d) {
  const o = seeRay.origin, v = seeRay.direction, y = o.y - LOG.y, z = o.z - LOG.z, a = v.y * v.y + v.z * v.z; if (a < 1e-6) return d;
  const b = y * v.y + z * v.z, c = y * y + z * z - LOG.r * LOG.r, q = b * b - a * c; if (q <= 0) return d;
  const t = c > 0 ? (-b - Math.sqrt(q)) / a : (-b + Math.sqrt(q)) / a, x = o.x + v.x * t;
  if (t > 0 && t < d && x > LOG.x0 && x < LOG.x1) { hitN.set(0, (y + v.y * t) / LOG.r, (z + v.z * t) / LOG.r); return t; }
  return d;
}
// Nor is the hall's roof felt, and with the lens over it, it was a great dark blade across the yard (12-26): the lens keeps to one side of it.
let roofed = false; const EAVES = { x0: lib.hall.x0 - 0.8, x1: lib.hall.x1 + 0.8, z: (lib.hall.z0 + lib.hall.z1) / 2, w: 4.8, y: 5.6, k: 0.5 };
function underEaves(from, d) {
  const v = seeRay.direction, R = EAVES;
  for (const s of [-1, 1]) {
    const m = v.y + R.k * s * v.z; if (Math.abs(m) < 1e-6) continue; const t = (R.y - from.y - R.k * s * (from.z - R.z)) / m, x = from.x + v.x * t, z = (from.z + v.z * t - R.z) * s;
    if (t > 0 && t < d && x > R.x0 && x < R.x1 && z > 0 && z < R.w) { d = t; roofed = true; hitN.set(0, 0.894, 0.447 * s); }
  }
  return d;
}
// And the huts on their stilts: a thatch isn't felt, and it was in the floor of one, and in the roof, with her on the grass below (12-26). { x, z, r, y0, y1 } (land.js). Not while she's in it.
function roundHuts(from, d) {
  const o = seeRay.origin, v = seeRay.direction;
  for (const h of lib.landmarks.huts || []) {
    const x = o.x - h.x, z = o.z - h.z, c = x * x + z * z - h.r * h.r; if (c > d * (d + 2 * h.r) || (c < 0 && o.y > h.y0 && o.y < h.y1)) continue; if (Math.hypot(P.pos.x - h.x, P.pos.z - h.z) < h.r && P.pos.y > h.y0) continue;
    const a = v.x * v.x + v.z * v.z, b = x * v.x + z * v.z, q = b * b - a * c, hit = (t, on) => { if (on && t > 0 && t < d) { d = t; roofed = true; hitN.set(o.x + v.x * t - h.x, 0, o.z + v.z * t - h.z).normalize(); } };
    if (q > 0 && a > 1e-6) { const t = (-b - Math.sqrt(q)) / a, y = o.y + v.y * t; hit(t, y > h.y0 && y < h.y1); }
    if (Math.abs(v.y) > 1e-6) for (const Y of [h.y0, h.y1]) { const t = (Y - o.y) / v.y; hit(t, Math.hypot(x + v.x * t, z + v.z * t) < h.r); }
  }
  return d;
}
const under = (room, q) => room || (P.pos.y < 2 && q.z > lib.hall.z0 - 0.3 && HALL.has(q) ? HALL : null); // out of the hall by its door, with the lens still in there: under its roof, not in it
const loft = (r) => r?.top && r !== HALL && r !== UNDER && r !== STACKS;
const notIts = (r) => loft(r) || (r === HALL && P.pos.z > lib.hall.z0); // (the hall is open on one side only: round the back of it, the lens was in at the hearth)
const within = (r, room) => !r || r === room || r === ROOMS['place/holloway']; // it's never in a loft she's outside of, looking out through the boards at her
/** If the lens stood off her this way (sooner from under what's over her than down through it: it was in the floor of a hut on stilts, 12-26): { out: how far it can, full: how far it would, thin: through something thin, past: how much of the way to her it is to the far side of that, hug: and she's right up against it, shut: there's no room and it's come in close, v: how good that is, 0 to 1 }. The point is left in `spot`. */
const tried = { out: 0, full: 0, thin: false, past: 0, hug: false, shut: false, v: 0 };
/** Is that inside something: a well's shaft, a chimney? Shut in on both sides of it. */
const boxTo = new THREE.Vector3(), boxed = (q) => [1, -1].every((s) => run(q, boxTo.set(q.x + way.z * s * 1.8, q.y, q.z - way.x * s * 1.8), 1.8) < 1.8);
function tryOut(yaw, pitch, dist, room, most = Infinity) {
  spot.set(target.x + Math.sin(yaw) * Math.cos(pitch) * dist, target.y + Math.sin(pitch) * dist, target.z + Math.cos(yaw) * Math.cos(pitch) * dist);
  const over = under(room, spot); if (over?.top) spot.y = Math.min(spot.y, Math.max(chest.y + 0.2, over.top(spot)));
  way.subVectors(spot, chest); const full = way.length(); way.divideScalar(full || 1); let lim = Math.min(full, most), thin = false, cut = false, past = 0, lid = false;
  if (room) { for (let d = 0.5; d < lim; d += 0.25) if (!room.has(back.copy(chest).addScaledVector(way, d))) { lim = Math.max(d - 0.25, Math.min(lim, CLOSE)); cut = true; break; } }
  else while (lim > CLOSE && notIts(roomOf(back.copy(chest).addScaledVector(way, lim)))) { lim = Math.max(CLOSE, lim - 0.5); cut = true; } // (a loft's walls are only felt from inside it: she's below, by the barn, and it was up among the grain)
  let x = run(chest, back.copy(chest).addScaledVector(way, lim + 0.35), lim + 0.35), out = lim; const roof = roofed;
  if (x < lim + 0.35 - 1e-3) {
    out = Math.max(0.45, x - 0.35);
    if (x < lim - 0.3) { // something between, and maybe not much of it
      spot.copy(chest).addScaledVector(way, lim); const y = run(spot, chest, lim), inside = hitN.dot(way) < 0; lid = Math.abs(hitN.y) > 0.6 && spot.y - way.y * y > chest.y + 0.3;
      if (!roof && !roofed && !inside && y > 0.5 && lim - x - y < 0.95 && !boxed(spot) && !(chest.y > lib.height(chest.x, chest.z) && lib.height(spot.x, spot.z) > spot.y) && within(roomOf(spot), room)) { thin = true; out = lim; past = (lim - x) / lim; }
    }
  }
  const clear = out, near = Math.min(full, most, CLOSE), shut = out < near || ((cut || thin) && out < near + 0.1); if (out < near) out = near;
  spot.copy(chest).addScaledVector(way, out);
  tried.out = out; tried.full = full; tried.thin = thin; tried.past = past; tried.hug = thin && x < 0.6; tried.shut = shut; tried.v = (clear / Math.max(full, 0.1)) * (thin ? (room || lid ? 0.6 : 0.8) : 1) + 0.4 * Math.min(1, clear / 2.2); return tried;
}
// The side of the room the lens is out beyond: she's got her back to a wall and there's no room in there for it, or she's on the doorstep with the fight
// inside. Then the picture's of the room, and that side of it isn't drawn, nor anything out there: a doll's house has no front (seethrough.js).
const front = { on: false, room: null, out: new THREE.Vector3(), at: new THREE.Vector3() };
function beyond(room, to) {
  front.on = false; front.room = room; if (!room || room === UNDER || room.has(back.copy(C.pos))) return;
  way.subVectors(to, C.pos); const L = way.length(); let d = 0.1, x = 0, z = 0; while (d < L && !room.has(back.copy(C.pos).addScaledVector(way, d / L))) d += 0.1;
  if (d >= L) return; front.at.copy(C.pos).addScaledVector(way, d / L);
  for (let a = 0; a < 6.2; a += Math.PI / 8) if (room.has(back.set(front.at.x + Math.sin(a) * 0.9, front.at.y, front.at.z + Math.cos(a) * 0.9))) { x += Math.sin(a); z += Math.cos(a); }
  if (Math.abs(x) < 0.4 * Math.abs(z)) x = 0; else if (Math.abs(z) < 0.4 * Math.abs(x)) z = 0; // (a wall's square to the world, but for the pollard's)
  if ((front.on = Math.hypot(x, z) > 0.1)) front.out.set(-x, 0, -z).normalize();
}
// And in a place that's dark, what's past that wall is dark too. In the barn's loft a third of the picture was the fields in broad day, whenever she was
// near a wall; and so it was in the great pollard (12-26). Whatever's seen along a line that never comes into the room, or goes out of it by the side that's
// open, is as black as the hole a doll's house stands in. One square over the picture, and only while a wall's gone.
const curtain = (() => {
  const U = { lo: { value: new THREE.Vector3() }, hi: { value: new THREE.Vector3() }, out: { value: front.out }, at: { value: front.at }, round: { value: 0 }, k: { value: 0 } };
  const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    uniforms: U, transparent: true, depthTest: false, depthWrite: false, fog: false,
    vertexShader: 'varying vec3 way; void main(){ way = vec3(position.x / projectionMatrix[0][0], position.y / projectionMatrix[1][1], -1.0) * mat3(viewMatrix); gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: `varying vec3 way; uniform vec3 lo, hi, out_, at; uniform float round_, k;
void main(){
  vec3 o = cameraPosition, d = way + vec3(1e-5), a = (lo - o) / d, b = (hi - o) / d, n = min(a, b), f = max(a, b); float into = max(n.x, max(n.y, n.z)), off = min(f.x, min(f.y, f.z));
  if (round_ > 0.5) { vec2 c = o.xz - (lo.xz + hi.xz) * 0.5; float r = (hi.x - lo.x) * 0.5, A = dot(d.xz, d.xz), B = dot(c, d.xz), q = B * B - A * (dot(c, c) - r * r); if (q < 0.0) into = 1e9; else { q = sqrt(q); into = max(n.y, (-B - q) / A); off = min(f.y, (-B + q) / A); } }
  vec3 p = o + d * off; bool gone = into > off || off < 0.0 || (p.y > lo.y + 0.01 && dot(p - at, out_) > 0.0);
  if (!gone) discard; gl_FragColor = vec4(0.012, 0.01, 0.02, k);
}`.replace(/out_/g, 'outw').replace(/round_/g, 'roundw'),
  }));
  m.material.uniforms = { lo: U.lo, hi: U.hi, outw: U.out, at: U.at, roundw: U.round, k: U.k }; m.frustumCulled = false; m.renderOrder = 49; m.visible = false; scene.add(m); return { m, U };
})();
const DARKS = ['place/barnloft', 'place/pollard', 'place/granary'];
/** How far a room goes, wall to wall, floor to roof: felt for once, from the middle of it. */
function reach(place) {
  const A = lib.arenas[place], room = ROOMS[place], inside = zoneOf(place), q = new THREE.Vector3(); let low = A.floor; const far = (x, z) => { let d = 0; for (let k = 0; k < 20 && inside(q.set(A.center.x + x * k, A.floor + 0.6, A.center.z + z * k)); k += 0.1) { const y = floorBelow(q.x, A.floor + 3, q.z, 4)?.point.y ?? -99; if (y > A.floor - 0.9) { d = k + 0.05; low = Math.min(low, y); } } return d; };
  const [w, e, n, s] = [far(-1, 0), far(1, 0), far(0, -1), far(0, 1)]; return (room.reach = { lo: new THREE.Vector3(A.center.x - w, low - 0.02, A.center.z - n), hi: new THREE.Vector3(A.center.x + e, A.floor + 11, A.center.z + s), round: place === 'place/pollard' ? 1 : 0 });
}
function draws(dt) {
  const place = DARKS.find((p) => ROOMS[p] === front.room), on = !!place && front.on && !X.view, { m, U } = curtain; U.k.value += ((on ? 1 : 0) - U.k.value) * Math.min(1, dt * 14); m.visible = on && U.k.value > 0.02; if (!on) { U.k.value = 0; return; }
  const r = front.room.reach || reach(place); U.lo.value.copy(r.lo); U.hi.value.copy(r.hi); U.round.value = r.round;
}
/** How much of the picture from `spot`, looking that way, is something solid that's nearer than she is: 0 to 4. (The bank of Old Smoke's bowl was a third of it, 12-26.) */
function crowded(a, b, asp) { const L = spot.distanceTo(chest) * 0.85; let n = 0; for (const o of [-0.62, -0.36, 0.36, 0.62]) if (run(spot, aside_.set(spot.x + Math.sin(a + o * asp) * Math.cos(b), spot.y + Math.sin(b), spot.z + Math.cos(a + o * asp) * Math.cos(b)), L) < L) n++; return n; }
const aside_ = new THREE.Vector3(), lensBody = { pos: new THREE.Vector3(), vel: new THREE.Vector3(), r: 0.3, seg: 0 };
// ---- in a fight
// The two of them are in the picture, both their middles in the middle two thirds of it and nothing over either, whatever has to be given up
// for it: the angle, how far off it stands, the hedgehog (Jason, 12-26. Three players of three had been killed by something they couldn't see: it was
// behind her, or behind the lens, or she was at the very bottom with a box on her). A low beast's looked down on and not along.
/** Who that is: whoever she's locked on to; or whoever's up and nearest, or about to land a blow. */
let eyed = null, eyedT = 0;
function foeNow(dt) {
  if (P.mode !== 'walk' || body.s.life <= 0) return (eyed = null); if (X.lock?.pos) { eyedT = 0; return (eyed = X.lock); }
  let best = null, bv = 99; eyedT += dt; const fits = (f) => f.alive && f.on && !f.calm && !f.unseen && f.pos.distanceTo(P.pos) < (f.boss ? 15 : 9.5) && Math.abs(f.pos.y - P.pos.y) < 4;
  if (X.sys.combat?.inFight) for (const f of X.sys.combat.foes) { if (!fits(f)) continue; const d = f.pos.distanceTo(P.pos) - (f.r || 0.4), v = d - (d < 5 && f.landing() < 1.2 ? 4 : 0) - (f === eyed ? 1.5 : 0); if (v < bv) { bv = v; best = f; } }
  const down = X.sys.captains?.fallen; if (!best && down && down.pos.distanceTo(P.pos) < 6) best = down; // (and one she's beaten, till he's had his say: he's drawn whole, so it goes round him)
  if (best === eyed || (eyed && eyedT < 0.8 && fits(eyed))) return eyed; eyedT = 0; return (eyed = best);
}
const tallOf = (k) => k.tall || 1.2, topOf = (k) => tallOf(k) + (k.size ? 0.35 : 0.1), WIDE = 0.6; // (the middle two thirds, and a little to spare)
/** Which way and how far a point is from another: [round, up, how far]. */
const bearing = (E, x, y, z) => { x -= E.x; y -= E.y; z -= E.z; const f = Math.hypot(x, z); return [Math.atan2(x, z), Math.atan2(y, f), Math.hypot(f, y)]; };
/** Where that is in a picture looking a round and b up: across and up, 1 at the edge of it. */
const inPicture = ([az, el], a, b, H, V, out) => { const d = angleTo(a, az), c = Math.cos(el), z = Math.cos(d) * c * Math.cos(b) + Math.sin(el) * Math.sin(b); if (z < 0.05) { out[0] = Math.sign(d) * 4; out[1] = 0; } else { out[0] = (Math.sin(d) * c) / z / H; out[1] = (Math.sin(el) * Math.cos(b) - Math.cos(d) * c * Math.sin(b)) / z / V; } return out; };
const pic = [[0, 0], [0, 0], [0, 0]], others = [];
/** What's the matter with the picture of the two of them from `spot`: 0 is nothing. */
function amiss(k) {
  const V = Math.tan((camera.fov * Math.PI) / 360), H = V * camera.aspect, tall = tallOf(k), h = bearing(spot, P.pos.x, P.pos.y + 0.62, P.pos.z), m = bearing(spot, k.pos.x, k.pos.y + tall * 0.5, k.pos.z), hi = bearing(spot, k.pos.x, k.pos.y + topOf(k), k.pos.z);
  const a = h[0] + angleTo(h[0], m[0]) / 2, b = (h[1] + m[1]) / 2, out = (q, r) => Math.max(0, Math.abs(q[0]) - r) + Math.max(0, Math.abs(q[1]) - r);
  let bad = 2 * (out(inPicture(h, a, b, H, V, pic[0]), WIDE) + out(inPicture(m, a, b, H, V, pic[1]), WIDE)) + 0.5 * Math.max(0, inPicture(hi, a, b, H, V, pic[2])[1] - 0.95);
  // whichever's the nearer, over the other
  const round = Math.abs(angleTo(h[0], m[0])) * Math.cos(b), hw = 0.38 / h[2], mw = (Math.max(0.3, k.r || 0.4) * (k.boss ? 1.6 : 1)) / m[2], side = Math.min(1, Math.max(0, (hw + mw - round) / (2 * Math.min(hw, mw))));
  if (side > 0) { const ht = bearing(spot, P.pos.x, P.pos.y + 1.25, P.pos.z)[1], hb = bearing(spot, P.pos.x, P.pos.y, P.pos.z)[1], mt = hi[1], mb = bearing(spot, k.pos.x, k.pos.y, k.pos.z)[1], over = Math.max(0, Math.min(ht, mt) - Math.max(hb, mb)); bad += 1.4 * side * (h[2] < m[2] ? over / Math.max(0.01, mt - mb) : 0.8 * (over / Math.max(0.01, ht - hb))); }
  // and what else is stood in front of either
  for (const o of others) for (const to of [P.pos, k.pos]) { const x = to.x - spot.x, z = to.z - spot.z, q = ((o.pos.x - spot.x) * x + (o.pos.z - spot.z) * z) / (x * x + z * z || 1); if (q > 0.08 && q < 0.93 && Math.hypot(spot.x + x * q - o.pos.x, spot.z + z * q - o.pos.z) < 0.55 && spot.y + (to.y + 0.6 - spot.y) * q < o.pos.y + 1.3) { bad += 0.16; break; } }
  return bad;
}
const TILTS = [0, 0.16, -0.12, 0.32, -0.24, 0.48], cost = (d) => (d < 0 ? -0.95 * d : 0.5 * d);
const ramp = (a, b, x) => Math.min(1, Math.max(0, (x - a) / (b - a)));
function lens(dt, speed, dark) {
  const k = X.lock, locked = k && P.mode === 'walk', e = foeNow(dt), W = X.want, away = !!e && !locked && W?.m > 0.3 && W.x * (e.pos.x - P.pos.x) + W.z * (e.pos.z - P.pos.z) < -0.35 * W.m * Math.hypot(e.pos.x - P.pos.x, e.pos.z - P.pos.z);
  const pair = locked || (e && !X.view && C.lookT > 1.2 && !away) ? e : null; // (with no lock it's hers to turn, and if she's running from him it doesn't swing round to look at him)
  const held = pair || (away && !X.view && C.lookT > 1.2 && e.pos.distanceTo(P.pos) < 5.5); // (but he's still in the picture till she's clear of him: stepping back from an adder dropped it off the bottom of it)
  C.both += ((held ? 1 : 0) - C.both) * Math.min(1, dt * (held ? 4 : 2.5)); if (locked || (!pair && !(C.shy > 0.25))) C.swing = null;
  const room = P.mode === 'fly' ? null : roomOf(P.pos), asp = Math.min(1, camera.aspect);
  // It comes round behind her for two reasons only. A wall, a stair or a bank has turned her from the way she's being sent:
  // then it's quick. Or the stick's held to one side: then it's so slow that two seconds of it hardly turn the view (it swung
  // right round, 108 degrees, and three newcomers of four lost their way by it), and walking across the view never does.
  // Locked on, it stands round to one side of the line between them, or she hides what she's fighting (a newcomer, 12-25):
  // whichever side there's more room on, and further round the less room there is behind her.
  const line = k ? Math.atan2(P.pos.x - k.pos.x, P.pos.z - k.pos.z) : 0;
  if (k) { C.off += (C.to - C.off) * Math.min(1, dt * 4); C.yaw += angleTo(C.yaw, line + C.off * asp) * Math.min(1, dt * 5); }
  else if (C.swing !== null) { const by = angleTo(C.yaw, C.swing), go = Math.min(Math.abs(by), Math.min(2.6, 0.25 + 3.5 * Math.abs(by)) * (1 - 0.45 * Math.min(1, W?.m || 0)) * dt); C.yaw += Math.sign(by) * go; if (Math.abs(by) < 0.04) C.swing = null; }
  else if (P.mode === 'walk' && speed > 0.5 && C.lookT > 1 && X.want.m > 0.1 && !X.led && C.both < 0.5) {
    const sent = Math.atan2(X.want.x, X.want.z), aside = angleTo(C.yaw + Math.PI, sent), A = Math.abs(aside), turned = angleTo(sent, Math.atan2(P.vel.x, P.vel.z));
    // (a bank, a rail or a stair does: that's a way that turns, and she's still on it. A wall doesn't. It swung round to follow her slide, so that pushing on went on meaning
    // 'along the wall', and every player clipped a gate's post and was walked off down the yard, 12-26. Till she's clear of it the lens keeps to the way she's pushing)
    const stair = Math.max(ramp(0.3, 0.9, C.climb), 0), got = (P.vel.x * X.want.x + P.vel.z * X.want.z) / (X.want.m * (X.want.run ? RUN : WALK)), clear = gap.t > 0 ? 0 : Math.max(stair, ramp(0.55, 0.85, got));
    const shut = Math.min(1, Math.abs(C.rise) / 0.3 + Math.max(0, C.dist - 0.6 - C.out) / 2); // (round a stair on the outside of a tower, the only room is right behind her: it comes round quicker)
    const slow = override ? 1.4 * (1 - ramp(0.75, 1.35, A)) : (1 - 0.8 * ramp(0.2, 0.7, A)) * (1 - ramp(0.9, 1.4, A)); // (a test sends her by the compass, and has no stick)
    C.yaw += (turned * stair * (1.4 + 3 * shut) * (1 - ramp(0.9, 1.4, Math.abs(turned))) * (1 - ramp(0.9, 1.4, A)) + aside * slow * clear) * Math.min(1, speed / WALK) * dt;
  }
  C.climb += ((P.mode === 'walk' && speed > 0.5 && P.pos.y - lib.height(P.pos.x, P.pos.z) > 0.4 && Math.abs(P.vel.y) > 0.4 ? 1 : 0) - C.climb) * Math.min(1, dt * 3); // up on something that climbs
  if (P.mode === 'fly' && C.lookT > 1) C.yaw += angleTo(C.yaw, P.face + Math.PI) * Math.min(1, dt * 0.9);
  // on a height with a crew below her, the camera leans over to look at them, unless she's turned it herself
  // (as far as they're down from her, and when they're ahead of her: set back on the hill's edge with a crew of his in the gorge under it, she got the lens straight down on her own head till she moved it, 12-26)
  const B = crews.focus?.pos, down = B ? P.pos.y - B.y : 0, lean = P.mode === 'walk' && down > 3 && C.lookT > 1 && !(C.fresh > 0) && Math.abs(angleTo(C.yaw + Math.PI, Math.atan2(B.x - P.pos.x, B.z - P.pos.z))) < 0.9 ? Math.min(0.85, Math.atan2(down, Math.hypot(B.x - P.pos.x, B.z - P.pos.z)) + 0.1) : 0; C.fresh = Math.max(0, (C.fresh || 0) - dt);
  // and on the ways up Tithe Hill, with her back to it and the Granary ahead, it comes down behind her: the lit door's 17 degrees up, and it was a hand's breadth over the top of the picture (12-26)
  const door = lib.landmarks.granary, lift = !lean && P.mode === 'walk' && !k && C.lookT > 1 && (G.at() === 'place/hillfoot' || G.at() === 'place/hill') && Math.abs(angleTo(C.yaw + Math.PI, Math.atan2(door.x - P.pos.x, door.z + 7 - P.pos.z))) < 0.6 ? Math.min(0, 0.14 - C.pitch) : 0;
  C.lean += (Math.max(0, lean - C.pitch) + lift - C.lean) * Math.min(1, dt * 2.5);
  const far = e ? Math.min(11, C.dist + (locked ? 0.6 : 0) + (Math.hypot(P.pos.x - e.pos.x, P.pos.z - e.pos.z) * 0.22 + (e.size || 0)) * (locked ? 1 : 0.4)) : C.dist, low = pair ? Math.min(0.24, Math.max(0, 0.5 * (1.15 - tallOf(pair)))) : 0;
  C.far += (far - C.dist - C.far) * Math.min(1, dt * 3); const dist = P.mode === 'rope' ? 8.5 : locked ? far : C.dist + C.far * C.both, base = P.mode === 'rope' ? 0.12 : pair ? Math.max(0.36, C.pitch + C.lean) + low : C.pitch + C.lean;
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
    C.think = 0.1;
    if (pair) { // from as far off as it can, up to a point; and as little moved from where it is as will do it. (One side of her at a time, turn about: half the looking)
      others.length = 0; for (const id of X.sys.companions?.who?.() || []) { const at = X.sys.companions.where(id); if (at && at.distanceTo(P.pos) < 10) others.push({ pos: at }); } for (const f of X.sys.combat?.foes || []) if (f !== e && f.alive && f.pos.distanceTo(P.pos) < 10) others.push(f);
      const y0 = locked ? line : C.yaw, now = locked ? C.to : C.swing !== null ? angleTo(C.yaw, C.swing) : 0, eyes = back2.set(e.pos.x, e.pos.y + tallOf(e) * 0.85, e.pos.z).clone(); let best = -99, to = now, up = C.up; C.half = -C.half;
      const look = (o, d, more = 0) => {
        const t = tryOut(y0 + o * asp, base + d, dist, room); let v = 0.75 * Math.min(1, t.out / 5) * (t.thin ? 0.7 : 1) + 0.25 * t.v - (locked ? 0.14 * Math.max(0, Math.abs(o) - 0.38) : 0.16 * Math.abs(o)) - 0.3 * Math.abs(d) + more;
        if (v <= best) return; v -= amiss(e); if (v <= best) return;
        if (room && room !== HALL && !room.has(back.copy(spot))) v -= 0.35; // (out through the boards, with the sky behind them)
        if (v > best && solidBetween(spot, eyes)) v -= 0.4;
        if (v > best) { const h = bearing(spot, chest.x, chest.y, chest.z)[0]; v -= 0.13 * crowded(h + angleTo(h, bearing(spot, e.pos.x, e.pos.y, e.pos.z)[0]) / 2, bearing(spot, chest.x, chest.y, chest.z)[1], asp); }
        if (v > best) { best = v; to = o; up = d; }
      };
      look(now, C.up, 0.12); for (const o of locked ? [0.38, 0.62, 0.9, 1.25, 1.6] : [0.35, 0.7, 1.1, 1.6, 2.2, 2.9]) for (const d of [0, 0.22, 0.45, -0.22]) look(C.half * o, d);
      if (!locked) for (const d of [0, 0.22, 0.45]) look(0, d);
      C.up = up; if (locked) C.to = to; else C.swing = Math.abs(to) > 0.04 ? C.yaw + to * asp : null;
    }
  }
  // Stood still with a bank close behind her, and no room for it there, the lens was in under the ground: dark blades of it across the picture, and sky where
  // the grass was (the foot of Tithe Hill, 12-26). It goes round to the nearer side that has room. It's hers again the moment she turns it, or walks.
  C.shy = !pair && !room && P.mode === 'walk' && speed < 0.5 && C.lookT > 0.6 && !X.view && !X.led && (C.shy > 0.25 && C.swing !== null || C.shut > 0.5) ? (C.shy || 0) + dt : 0;
  if (C.shy > 0.25 && C.swing === null) { let best = 0.5; for (const o of [0.3, -0.3, 0.6, -0.6, 0.9, -0.9, 1.25, -1.25, 1.7, -1.7]) { const t = tryOut(C.yaw + o, base, dist, room), v = (t.shut ? 0 : t.v) - 0.15 * Math.abs(o); if (v > best) { best = v; C.swing = C.yaw + o; } } if (C.swing === null) C.shy = -1; }
  // Over it, or under it: a few tilts, and the best of them. It comes back when there's been a clear line a while. If she's
  // turned the camera herself it stays as she put it.
  let tilt = 0; const freely = P.mode === 'walk' || P.mode === 'fall';
  if (pair) tilt = C.up;
  else if (freely && C.lookT <= 1) tilt = C.rise;
  else if (freely) { let best = -9; for (const d of TILTS) { const p = Math.min(Math.max(HIGH, base), Math.max(Math.min(base, 0.05), base + d)), c = cost(p - base); if (1.4 - c <= best) continue; const v = tryOut(C.yaw, p, dist, room).v - c; if (v > best + 0.02) { best = v; tilt = p - base; } } }
  C.held = Math.abs(tilt) >= Math.abs(C.rise) - 0.02 ? 0.7 : Math.max(0, C.held - dt);
  if (Math.abs(tilt) > Math.abs(C.rise) || tilt * C.rise < 0 || C.held === 0) C.rise += (tilt - C.rise) * Math.min(1, dt * (Math.abs(tilt) > Math.abs(C.rise) ? 7 : 1.6));
  if (!freely) C.rise = 0;
  C.ring += ((room && (locked || X.sys.combat?.inFight) ? 1.55 : 0) - C.ring) * Math.min(1, dt * 5); if (C.ring < 0.06) C.ring = 0; // in a fight under a roof, the floor where a blow's going to land
  C.near += ((room ? 1 : 1.5) - C.near) * Math.min(1, dt * 4);
  const pitch = base + (P.mode === 'rope' ? 0 : C.rise); let cut = false;
  if (P.mode === 'fly' || (P.mode === 'rope' && !room)) { want.set(target.x + Math.sin(C.yaw) * Math.cos(pitch) * dist, target.y + Math.sin(pitch) * dist, target.z + Math.cos(C.yaw) * Math.cos(pitch) * dist); C.out = dist; C.shut = 0; tried.thin = true; tried.shut = false; }
  else {
    const { out } = tryOut(C.yaw, pitch, dist, room); cut = tried.shut || (!locked && C.out > out + 0.25); C.shut += ((cut ? 1 : 0) - C.shut) * Math.min(1, dt * (cut ? 16 : 5)); C.out += (out - C.out) * Math.min(1, dt * (out < C.out ? (cut ? 9 : 14) : 2.6));
    want.copy(chest).addScaledVector(way, cut ? C.out : Math.min(C.out, out + 0.6)); // (what's in the way goes at once, so it can come in through it without a jolt)
  }
  const { thin } = tried, shut = cut;
  // What's thin and nearer the lens than her (a ramp's slab, a trunk, a post) goes right across the picture, up to the far side of it: a hole
  // round her in the middle of it was a picture of a ramp. Nearer her than that and it's a wall she's by: it keeps its lines (seethrough.js).
  // In a fight in the open, trunks and branches and lamp posts in the near half are gone anyway.
  C.cut += (Math.max(pair && !room ? 0.48 : 0, thin && tried.past > 0 && tried.past < 0.62 && P.mode === 'walk' ? tried.past + 0.05 : 0) - C.cut) * Math.min(1, dt * 6);
  C.hug += ((tried.hug && P.mode === 'walk' ? 1 : 0) - C.hug) * Math.min(1, dt * 6);
  if (P.mode === 'fly') { // carried: behind and above the jackdaw, looking at the land ahead and below, as high as she is
    const a = Math.min(1, Math.max(0, (P.pos.y - lib.height(P.pos.x, P.pos.z) - 3) / 12)), fx = Math.sin(P.face), fz = Math.cos(P.face);
    target.lerp(skyLook.set(P.pos.x + fx * 9, P.pos.y - 12, P.pos.z + fz * 9), a);
    want.lerp(skyEye.set(P.pos.x - fx * 7.5 - fz * 4.5, P.pos.y + 6, P.pos.z - fz * 7.5 + fx * 4.5), a); // off to one side, or the jackdaw hides her
  }
  let g = floorBelow(want.x, want.y + (room || P.pos.y - lib.height(P.pos.x, P.pos.z) > 1.6 ? 0.4 : 3), want.z, 40); // (from no higher indoors, or upstairs: it was the barn's thatch that was found, and the lens stood on it)
  if (g && g.point.y > want.y + 0.4 && g.point.y > lib.height(want.x, want.z) + 0.6) g = floorBelow(want.x, want.y + 0.4, want.z, 40); // (nor on the granary's ramp, with her on the grass under it: she was seen through the boards, 12-26)
  if (g && want.y < g.point.y + 0.5 && !(dark > 0) && !(shut && g.point.y + 0.5 - chest.y > Math.tan(HIGH) * Math.hypot(want.x - chest.x, want.z - chest.z))) want.y = Math.min(g.point.y + 0.5, room?.top ? room.top(want) : Infinity);
  if (P.mode === 'walk' && !shut) { lensBody.pos.copy(want).y -= lensBody.r; collide(0, lensBody); want.copy(lensBody.pos).y += lensBody.r; } // off whatever it's brushing
  const wet = lib.waterAt(want.x, want.z, want.y); if (wet !== null && want.y < wet + 0.4 && P.pos.y > wet - 3) want.y = wet + 0.4;
  if (P.mode === 'fall' && P.sunk !== null) want.y = Math.max(want.y, P.sunk + 1.6);
  if (C.pos.distanceToSquared(want) > 500) { C.pos.copy(want); C.v[0] = C.v[1] = C.v[2] = 0; } // she's somewhere else altogether
  ['x', 'y', 'z'].forEach((a, i) => { [C.pos[a], C.v[i]] = smoothDamp(C.pos[a], want[a], C.v[i], 0.1, dt); });
  // It lags a little behind where it's wanted, and mustn't lag through a wall
  if (P.mode === 'walk' || room) {
    way.subVectors(C.pos, chest); const L = way.length(); way.divideScalar(L || 1); let most = L;
    if (room && !room.has(back.copy(C.pos))) for (let d = Math.min(CLOSE, L); d <= L; d += 0.2) if (!room.has(back.copy(chest).addScaledVector(way, d))) { most = Math.max(Math.min(CLOSE, L), d - 0.2); break; }
    if (!thin) { const x = run(chest, C.pos, L + 0.2); if (x < L + 0.2) most = Math.min(most, Math.max(Math.min(CLOSE, L), x - 0.2)); }
    if (most < L) C.pos.copy(chest).addScaledVector(way, room && !shut ? most : most + (L - most) * Math.exp((shut ? -4 : -20) * dt));
  }
  // (in a fight it's the room he's in, and she may be only on the doorstep of it)
  const his = P.mode === 'walk' ? k || X.sys.captains?.foe?.(X.sys.captains.fighting) : null, his_ = his && his.alive !== false && his.pos.distanceTo(P.pos) < 14 ? roomOf(his.pos) : null, stage = his_?.stage || (loft(his_) ? his_ : null), in_ = stage?.has(back.copy(his.pos)) ? stage : null;
  beyond(in_ || room, in_ && !in_.has(back.copy(chest)) ? back2.copy(his.pos).setY(his.pos.y + 0.8) : chest);
}
// Both of them in the picture: turned as little as it takes to have their middles in the middle two thirds, and the top of him, if he's a great one.
// Hers a little clear of the bottom of it, where the words are.
function frameBoth(dt) {
  const E = camera.position, k = Math.max(C.side / 0.95, C.both), V = Math.tan((camera.fov * Math.PI) / 360), H = V * camera.aspect, f = eyed, a0 = Math.atan2(target.x - E.x, target.z - E.z), b0 = Math.atan2(target.y - E.y, Math.hypot(target.x - E.x, target.z - E.z)); let a = a0, b = b0;
  const hers = bearing(E, P.pos.x, P.pos.y + 0.62, P.pos.z), his = f && bearing(E, f.pos.x, f.pos.y + tallOf(f) * 0.5, f.pos.z), top = f && bearing(E, f.pos.x, f.pos.y + topOf(f), f.pos.z);
  if (f) for (let i = 0; i < 4; i++) {
    const [x, y] = inPicture(hers, a, b, H, V, pic[0]), [u, v] = inPicture(his, a, b, H, V, pic[1]), t = inPicture(top, a, b, H, V, pic[2])[1];
    const turn = (less, more, most = more) => (less > 0 && more > 0 ? (more - less) / 2 : less > 0 ? -Math.min(less, -more) : most > 0 ? Math.min(most, -less) : 0); // by how much each has to go, one way or the other; and if both have to, it's shared
    a += Math.atan(turn(-WIDE - Math.min(x, u), Math.max(x, u) - WIDE) * H); b += Math.atan(turn(Math.max(-0.5 - y, -WIDE - v), Math.max(y, v) - WIDE, Math.max(y - WIDE, v - WIDE, t - 0.92)) * V);
  }
  const low = inPicture(hers, a, b, H, V, pic[0])[1]; if (f && low < -0.55) b += Math.atan((low + 0.55) * V); // (with him right up over her and no room for both, it's her that's kept clear of the bottom: his shadow's on the floor by her, 12-26)
  const s = 1 - Math.exp(-12 * dt); C.ax += (angleTo(a0, a) * k - C.ax) * s; C.ay += ((b - b0) * k - C.ay) * s;
  a = a0 + C.ax; b = b0 + C.ay; const c = Math.cos(b); camera.lookAt(E.x + Math.sin(a) * c, E.y + Math.sin(b), E.z + Math.cos(a) * c);
}

// ---------------------------------------------------------------- the HUD
const $ = (id) => document.getElementById(id);
let override = null, message = '', messageT = 0;
let regionCand = null, regionT = 0, over = null;
const leaks = [];
const lastGood = P.pos.clone();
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
//   2 and over  only inside a scene; 1.95 a piece of Mercy   1.0  something to look at or read; a beast with nothing new
//   1.7  acorns put down before a beast that's coming at her (gentle.js)
//   1.6  for the story, at arm's length: take it, give it 0.8  food or a flask held out
//   1.5  a way on, at her feet                           0.6  somebeast who's walking with her already
//   1.3  a beast with something she hasn't heard         0.4  the way home, by jackdaw
//   1.2  a hearth, a pot
// Below 1.6 it's the one she's most squarely facing, whatever it is, and the rank and the distance only settle it between two that are
// as good as in line. (A newcomer stood on Keeper Rue's toes, 12-25, and was offered the hearth; so beasts came first, and then with the
// small ones sat all round it in winter there was no resting by the hearth, three times running; and at the Barrows she faced a friend, got
// the fire, and it cost her a week: 12-26.)
// Whatever has it keeps it until something else is clearly better, so it doesn't jump between two beasts a pace apart.
let asked = null; // what she's being offered: { p, src, t: when it was first missed }
const goneTo = (p) => Math.hypot(p.at.x - P.pos.x, p.at.z - P.pos.z), farTo = (p) => p.d ?? (p.at ? goneTo(p) : 2), rankOf = (p) => p.rank ?? 1;
const turnedTo = (p) => { const at = p.at || p.by; if (!at) return 0; const x = at.x - P.pos.x, z = at.z - P.pos.z, d = Math.hypot(x, z); return d < 0.6 ? 1 : d > 3 ? 0 : 1 - ramp(0, 1, Math.abs(angleTo(P.face, Math.atan2(x, z)))); }; // 1 dead ahead of her, and 0 a radian to the side
const mercys = (p) => p.f?.transition === 'take' && p.f.params.thing?.startsWith('piece/'); // a piece of her on the ground comes before anything else near it, whoever's sitting over it and whatever he has to say
const standing = ({ p }) => { if (mercys(p)) return 1.95; const r = rankOf(p); if (r >= 1.6) return r; return (r < 1 ? 0.7 + 0.25 * r : 1 + 0.3 * (r - 1)) + 0.45 * (p.at || p.by ? turnedTo(p) : r > 1.3 ? 0.65 : 0.3); }; // (what the story wants, at 1.6, still comes first. What has no place of its own is taken to be a little to one side)
function walled(at) { // a wall between, and not only a table: neither at the height of it nor over that can she reach it
  const from = back.copy(P.pos); from.y += 0.95; hope.copy(at); const L = from.distanceTo(hope); if (L < 0.9) return false;
  hope.lerp(from, 0.4 / L); if (!solidBetween(from, hope)) return false; from.y += 0.45; hope.y += 0.5; return solidBetween(from, hope);
}
const hope = new THREE.Vector3();
// Nobeast's shown the door in the middle of a captain's fight: no boat, bird, ladder or rope (one tap, and she was out of it, 12-26). The Granary's well, right beside it, is the one way out.
const leaves = (p) => (p.f?.machine === 'custom/walking' || p.go === 'hook' || p.go === 'unhook') && !(G.at() === 'place/granary' && farTo(p) <= 1.5);
function prompt() {
  if (P.mode !== 'walk' || ui.modal || X.hushed || body.s.life <= 0) return (asked = null);
  if (messageT > 0) return { text: message };
  const mid = X.sys.combat?.busy; if (mid && X.sys.combat.me?.st !== 'free') return (asked = null); // (behind her lid she's still a paw for what can't wait: p.quick)
  const all = landPrompts().map((p) => ({ p, src: 'land' }));
  each('prompt', (s) => { const p = s.prompt?.(asked?.p); if (!p?.text) return; if (!p.at && s === X.sys.hearths) p.by = s.where?.(G.at()); all.push({ p, src: s }); }); // (by: where a fire in the open is, for whether she's facing it. Its own stones aren't a wall)
  if (X.sys.captains?.fighting) for (let i = all.length; i--;) if (leaves(all[i].p)) all.splice(i, 1);
  if (mid) for (let i = all.length; i--;) if (!all[i].p.quick) all.splice(i, 1);
  for (const q of all) q.v = standing(q); all.sort((a, b) => !!b.p.go - !!a.p.go || b.v - a.v || farTo(a.p) - farTo(b.p));
  const best = all.find(({ p }) => !p.go || !p.at || p.over || !walled(p.at)); if (!best?.p.go) { asked = null; return best?.p || null; }
  const clearly = (a, b, far) => a.v > standing(b) + 0.07 || far(a.p) < far(b.p) - 0.5;
  if (asked && best.p.text !== asked.p.text) {
    const same = all.find((q) => q.src === asked.src && q.p.go && q.p.text === asked.p.text);
    if (same) { if (!clearly(best, same, farTo) && !(same.p.at && !same.p.over && walled(same.p.at))) { asked = { ...same, t: 0 }; return same.p; } }
    // it offers another of its own now, and they're as near as each other: the first has it a moment longer
    else if (best.src === asked.src && best.p.at && asked.p.at && !clearly(best, asked, goneTo)) { asked.t = asked.t || time; if (time - asked.t < 1.2) return asked.p; }
  }
  asked = { ...best, t: 0 }; return best.p;
}
// The button under her thumb means what it said when she reached for it. What has only just come up, or has just taken another's
// place, can't be pressed for a third of a second: nobody's quick enough to have meant it (she tapped where 'Go down' had been, and
// a jackdaw had her, 12-26). One that was there a moment ago and has come back isn't new. A fight's verbs are no part of this.
// But a quick thumb isn't a wrong one: two players of three pressed on 'Speak with Old Delve' as it came up, and nothing happened (12-26). A press on
// what's showing is kept, and answered as the wait ends if it's still what's showing. Only what took another's place under her thumb has to have been
// there a fifth of a second first: before that she's pressing the one that was.
const shown = { text: '', t: 0, was: '', wasT: 0, left: 0, kept: false }; let sure = false; // sure: a test's own press
function ripe(p, dt, hit) {
  const s = shown, on = p?.go ? p.text : '';
  if (on !== s.text) { const t = on && on === s.was && time - s.left < 0.4 ? s.wasT : 0; Object.assign(s, { was: s.text, wasT: s.t, left: time, text: on, t, kept: false }); }
  const ok = s.t >= 0.33 || sure || p?.quick; /* (with a weasel on its way there's no third of a second: gentle.js) */ if (hit && !ok && on && (!s.was || s.t > 0.2)) s.kept = true;
  s.t += dt; sure = false; if (!ok) return false; const kept = s.kept; s.kept = false; return hit || kept;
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
  if (food) add({ d: food.to ? food.to.pos.distanceTo(P.pos) : 2, at: food.to?.pos.clone().setY(food.to.pos.y + 0.9), rank: 0.8, ...food }); // (crews.js says how much it counts for, when it knows better)
  if (dish && roomOf(P.pos) === HALL && !(dish.go === 'talk' && X.sys.people)) add({ d: 1.5, rank: dish.go !== 'take' ? 1 : turnedTo(dish) > 0.5 ? 1.58 : 1.2, ...dish }); // (the table's in the hall, and so must she be: it was offered through the wall, 12-26. people.js has Tamsin, when it's there)
  const hk = lib.hooks[hookHere()];
  if (hk && P.grounded) {
    if (P.pos.y > hk.high && d2(hk.top) < 1.8) add({ text: `Slide down from ${hk.name}`, go: 'unhook', d: d2(hk.top), rank: 1.5 });
    else if (Math.abs(P.pos.y - hk.foot.y) < 1.5 && d2(hk.foot) < 2.4) add(G.holds('tool/rope') ? { text: `Throw the rope over ${hk.name}`, go: 'hook', d: d2(hk.foot), rank: 1.5 } : !X.sys.captains?.fighting && X.sys.crossings?.turnedBack('hook/' + hk.name, hk.foot) ? { text: `${hk.name[0].toUpperCase()}${hk.name.slice(1)} would hold a rope.` } : null);
  }
  if (here === 'place/tower' && P.pos.y > r.top - 0.6 && d2(r.topAt) < 2.6) add(offer('place/library', 'Slide down the rope', 'slide', d2(r.topAt)));
  if (here === 'place/tower' && P.pos.y > lib.tower.top - 1.2) {
    if (G.one(CALL, 'at') === 'place/tower') {
      const f = { machine: 'custom/taking', transition: 'take', params: { who: 'player/page', place: 'place/tower', thing: CALL } };
      const cx = lib.tower.x - r.topAt.x, cz = lib.tower.z - r.topAt.z, cl = Math.hypot(cx, cz) || 1, cd = Math.hypot(P.pos.x - lib.tower.x - (cx / cl) * 3.4, P.pos.z - lib.tower.z - (cz / cl) * 3.4); // where it lies (finds.js, rest)
      if (G.may(f).fired) add({ text: "Take the jackdaws' call", go: 'take', f, d: cd, rank: cd < 2.6 ? 1.6 : 1 });
    }
    const D = X.daw; if (D && D.k > 0.2) add({ ...offer(D.to, ui.signs ? 'Fly' : `Fly to ${placeName(D.to)}`, 'fly', d2(D.seat), 1), by: P.pos }); // by the bird, and to wherever she's looking out at: its name's in the air over it
  }
  if (perches.has(here) && G.holds(CALL) && P.grounded && byDaw(here)) add({ ...offer('place/tower', 'Fly home to the tower', 'fly', d2(sits(here)), 1.25), at: sits(here) });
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
// A jackdaw's flown from where a jackdaw sits (land.js says where, and crossings.js draws it there): within two paces or so of it, and up where it is.
const dawAt = (place) => lib.landmarks.daws?.[place] || null;
const sits = (place) => dawAt(place) || landingAt(place), byDaw = (place, r = 2.4) => { const v = sits(place); return Math.hypot(P.pos.x - v.x, P.pos.z - v.z) < r && Math.abs(P.pos.y - v.y) < 2.2; };
// On the tower's top it goes where she's looking (Jason, 12-26: a player stood by it a week of evenings, hugging the wall, to be offered the right one). Its
// head's turned to the place as she turns (crossings.js), and the place's name stands in the air over it, far off, as she comes round to it (ui.js); the
// jackdaws know the way in fog, when she can't see it. X.daw, or null: { seat: where the bird is, to: the place, name, over: where the name stands, k: how
// squarely she's looking, 0 to 1, yaw: the way there }. One name at a time, and one goes before the next comes.
const APART = 0.42, bearings = (() => { // (two of them are seven degrees apart from up there: for choosing by, they stand a little off each other)
  const s = dawAt('place/tower') || lib.tower, all = flights.map(({ to }) => { const a = anchorOf(to); return { to, yaw: Math.atan2(a.x - s.x, a.z - s.z) }; }).sort((a, b) => a.yaw - b.yaw); for (const q of all) q.by = q.yaw;
  for (let n = 0; n < 8; n++) all.forEach((q, i) => { const r = all[(i + 1) % all.length], d = (r.by - q.by + Math.PI * 4) % (Math.PI * 2); if (all.length > 1 && d < APART) { q.by -= (APART - d) / 2; r.by += (APART - d) / 2; } }); return all;
})();
const daw = { seat: null, to: null, name: '', over: null, k: 0, yaw: 0 }, overAt = new THREE.Vector3();
function looksOut(dt) {
  if (!(P.mode === 'walk' && G.at() === 'place/tower' && P.pos.y > lib.tower.top - 1.2 && G.holds(CALL) && byDaw('place/tower', 3.2)) || X.view || X.sys.story?.scene) { X.daw = null; daw.k = 0; daw.to = null; return; }
  const out = C.yaw + Math.PI; let best = null, ba = 9; for (const q of bearings) { const a = Math.abs(angleTo(out, q.by)) - (q.to === daw.to ? 0.05 : 0); if (a < ba) { ba = a; best = q; } }
  if (best.to !== daw.to && daw.k < 0.06) { daw.to = best.to; daw.k = 0; const n = placeName(best.to); daw.name = n[0].toUpperCase() + n.slice(1); }
  const to = best.to === daw.to ? 1 - ramp(0.45, 0.8, ba) : 0; daw.k += Math.sign(to - daw.k) * Math.min(Math.abs(to - daw.k), dt * (to < daw.k ? 7 : 4));
  const a = anchorOf(daw.to), d = Math.hypot(a.x - P.pos.x, a.z - P.pos.z); daw.seat = sits('place/tower'); daw.yaw = best.yaw;
  daw.over = overAt.set(a.x, Math.max(lib.height(a.x, a.z) + 9, camera.position.y - d * 0.05), a.z); X.daw = daw; // (over the place, and against the sky or the land just under it)
}
// A flight: up out of where she is, over the land well above its highest ground on the way, and down onto the perch.
// Into or out of a place below (the great pollard's hollow), the jackdaw drops or lifts her straight through its top.
// The jackdaw sets her down at a place's anchor; on the tower's top, across from the rope, so she can fly again.
// At the mill it's the roof's ridge: a crew is camped below, and nobeast looks up.
// And a pace and a half from where it'll be sitting, so she needn't look for it to go home by.
function landingAt(place) {
  if (place !== 'place/tower') {
    const to = (place === 'place/mill' ? lib.camps[place].ridge : anchorOf(place)).clone(), daw = dawAt(place), d = daw ? Math.hypot(daw.x - to.x, daw.z - to.z) : 0; if (d < 1.7) return to;
    const by = new THREE.Vector3().lerpVectors(daw, to, 1.6 / d), f = floorBelow(by.x, daw.y + 1.2, by.z, 3); return f && !solidBetween(back.copy(to).setY(to.y + 0.9), hope.copy(f.point).setY(f.point.y + 0.9)) ? by.setY(f.point.y) : to;
  }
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
    const daw = dawAt(G.at()) || dawAt(f.params.here); if (daw && daw.distanceTo(P.pos) < 5) carrier.from.copy(daw); else carrier.from.set(P.pos.x - Math.sin(C.yaw) * 10, P.pos.y + 12, P.pos.z - Math.cos(C.yaw) * 10); // (it's the one that was sitting there)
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
  [/^(captain\/\w+) eats (member\/\w+) of his own crew/, (c, m) => (body.flag(`met/${c}`) ? `${cap(named(c))} has eaten ${named(m)}, of his own crew.` : '')], // new. (Not till she has met him or been told of him: it was the first she'd heard of Hollowhorn)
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
  const shy = camera.position.distanceTo(flames[0].getWorldPosition(fw)) > 2 && (HALL.has(P.pos) || !HALL.has(camera.position)); for (const f of flames) f.visible = shy; // (not with the lens in it, or looking out through the hall's back wall at her)
  flames.forEach((f, i) => f.scale.set(1, (0.8 + 0.3 * Math.sin(burnt * (9 + i * 3) + i)) * (0.3 + 0.7 * up), 1));
  hearthLight.intensity = (6 + Math.sin(burnt * 11) * 0.8 + Math.sin(burnt * 23) * 0.5) * (0.2 + 0.8 * up);
}
// ---------------------------------------------------------------- the picture while somebeast talks
// One rule for all of them: it's the speaker's face, whole, from the side of it that has clear air, at whatever height it is. (The lens
// stayed where it was, and it was the backs of their heads at the table, a head off the top of the frame up a ladder, a door post, and her
// own face over the best line he had, 12-26.) A captain where he fell is looking at her, and it's the two of them first: captains.js has
// stood her there. The Library's own have a picture of theirs (people.js, aim), and keep it whenever it does show a face.
let faced = null; const fa = new THREE.Vector3(), fb = new THREE.Vector3(), fe = new THREE.Vector3(), fl = new THREE.Vector3(), fw = new THREE.Vector3(), fq = new THREE.Quaternion(), fd = new THREE.Vector3(), fc = new THREE.Vector3();
/** Where a beast's head is, to be looked at (fd: and the way its face is turned); of the Rat King's five, the nearest her. */
function headOf(rig, to, pos, up) {
  let near = 99, head = null; to.set(pos.x, pos.y + up, pos.z);
  for (const h of rig?.rats?.map((q) => q.r.j.head) || (rig?.j?.head ? [rig.j.head] : [])) { const d = h.getWorldPosition(fw).distanceTo(P.pos); if (d < near) { near = d; to.copy(fw); head = h; } }
  if (head) fd.set(0, 0, 1).applyQuaternion(head.getWorldQuaternion(fq)); else fd.set(Math.sin(rig?.root.rotation.y || 0), 0, Math.cos(rig?.root.rotation.y || 0));
}
/** Whoever goes by that name, near her and to be seen: { rig, pos, size, c: a captain, own: one of people.js's, with a picture of its own }. */
function speaker(name) {
  if (!name) return null; const low = name.toLowerCase(), S = X.sys, out = [], add = (rig, pos, o, node) => { const d = node && !rig?.root.visible && S.story?.drawn?.(node); if (d) { rig = d.rig; pos = d.pos; } /* (up his ladder he's story.js's) */ if (rig?.root.visible && pos && pos.distanceTo(P.pos) < 7) out.push({ rig, pos, size: Math.min(2.4, Math.max(0.8, (rig.height || 1.3) / 1.3)), ...o }); };
  const id = S.people?.talking, b = id && S.people.cast.find((q) => q.id === id && q.at); if (b) { add(b.rig, b.at.pos, { own: true }); return out[0] || null; } // it's one of theirs that has the floor
  if (id) { const at = S.people.where(id), g = at && crews.layer.children.find((o) => o.visible && o.position.distanceTo(at) < 0.5); if (g) add({ root: g, height: 1.3 }, g.position, { own: true }); return out[0] || null; } // (Tamsin's drawn by crews.js)
  for (const c of S.captains?.all?.values() || []) if (c.name === name) add(c.rest, c.restPos, { c, ...(c.m.def.seg && { size: 3 }) }, `captain/${c.id}`);
  for (const q of S.companions?.all?.values() || []) if (!q.cpt && q.name?.toLowerCase() === low) add(q.rig, q.pos, {}, q.id);
  if (!out.length) for (const [m, q] of crews.beasts) if (q.g.visible && q.pos.distanceTo(P.pos) < 4 && crews.beast(m).by.toLowerCase() === low) add(q.f.rig, q.pos);
  return out.sort((a, c) => a.pos.distanceTo(P.pos) - c.pos.distanceTo(P.pos))[0] || null;
}
// Is there a beast between here and that face? One that's lower than the line of it isn't, nor one that's sat beside it.
function bodies(not) {
  const O = [], S = X.sys, add = (pos, tall = 1.3) => { if (pos && pos.distanceTo(not) > 0.3 && pos.distanceTo(not) < 9) O.push([pos, tall]); };
  for (const id of S.companions?.who?.() || []) add(S.companions.where(id)); for (const q of S.captains?.all?.values() || []) if (q.rest?.root.visible) add(q.restPos, (q.rest.height || 1.4) * 0.9);
  for (const f of S.combat?.foes || []) if (f.alive !== false && f.rig?.root.visible) add(f.pos, f.tall); // (the Buzzard was spoken to with a pot helm in the way, 12-26)
  for (const g of crews.layer.children) if (g.visible) add(g.position); for (const b of S.people?.cast || []) if (b.rig?.root.visible && b.at) add(b.at.pos, b.rig.height); return O;
}
const crosses = (O, to, wide = 0.42) => O.some(([o, tall]) => { const x = to.x - fe.x, z = to.z - fe.z, k = Math.min(1, Math.max(0, ((o.x - fe.x) * x + (o.z - fe.z) * z) / (x * x + z * z || 1))); return k < 0.86 && fe.y + (to.y - fe.y) * k < o.y + tall + 0.12 && Math.hypot(fe.x + x * k - o.x, fe.z + z * k - o.z) < wide; });
const opens = (to) => { const L = to.distanceTo(fe); return run(to, fe, L) >= L - 0.05; }; // (the hall's roof and a hut's wall too, that she never walks into: Tally's up his ladder over the one, and it was all there was in the picture)
const besides = (to, wide) => { const x = to.x - fe.x, z = to.z - fe.z, l = Math.hypot(x, z) || 1; let n = 0; for (const o of [-1, 1]) if (!opens(fc.set(to.x - z / l * wide * o, to.y, to.z + x / l * wide * o))) n++; return n; }; // (a burnt stake a cheek's breadth from Old Smoke's nose, 12-26: how many sides of a face there's something before)
const LOOKS = []; for (const near of [1, 0.8, 0.62]) for (const o of [0.35, -0.35, 0.65, -0.65, 1, -1, 0]) for (const up of [0.05, 0.28, 0.5, -0.12]) LOOKS.push([near, o, up, 0.9 * (1 - near) + 0.45 * Math.abs(Math.abs(o) - 0.35) + 0.7 * Math.abs(up - 0.05)]);
LOOKS.sort((a, b) => a[3] - b[3]);
/** The lens before that face: { eye, look, bad: what's still wrong with it }. */
function faceOf(s) {
  headOf(s.rig, fb, s.pos, (s.rig.height || 1.3) * 0.8); const yaw = Math.atan2(fd.x, fd.z), room = roomOf(s.pos), D = (1.15 + s.size * 0.75) * Math.min(1.6, Math.max(1, 1 / camera.aspect)), ty = Math.tan((camera.fov * Math.PI) / 360), O = bodies(s.pos); O.push([P.pos, 1.3]);
  const was = Math.atan2(camera.position.x - fb.x, camera.position.z - fb.z), sun = Math.atan2(sky.sun.position.x - sky.sun.target.position.x, sky.sun.position.z - sky.sun.target.position.z); let best = null;
  for (const [near, o, up, c] of LOOKS) {
    if (best && c >= best.v) break; const d = D * near, a = yaw + o; fe.set(fb.x + Math.sin(a) * Math.cos(up) * d, fb.y + Math.sin(up) * d, fb.z + Math.cos(a) * Math.cos(up) * d);
    const f = floorBelow(fe.x, fe.y + 0.6, fe.z, 6); if (f && fe.y < f.point.y + 0.35) fe.y = f.point.y + 0.35;
    const bad = (room && !room.has(fe)) * 2 + !opens(fb) * 3 + crosses(O, fb) * 1, v = c + bad + besides(fb, 0.24 * s.size) * 0.5 + 0.12 * (Math.abs(angleTo(was, a)) > 1.6) + 0.2 * (1 - Math.cos(angleTo(sun, a))) / 2; // (the side the lens is on, and the side the light's on, if there's nothing in it)
    if (!best || v < best.v) best = { v, bad, eye: fe.clone(), look: fl.set(fb.x, fb.y - ty * fe.distanceTo(fb) * 0.3, fb.z).clone() };
  }
  return best;
}
X.speaker = speaker; X.shot = (who) => { const s = typeof who === 'string' ? speaker(who) : who?.rig ? { size: 1, ...who } : null; return s && faceOf(s); }; // a scene may ask for the same picture: a name, or { rig, pos, size }
/** Does it show the speaker's face as it is? */
function shows(eye, s) { headOf(s.rig, fb, s.pos, (s.rig.height || 1.3) * 0.8); const x = fw.subVectors(fe.copy(eye), fb), d = Math.hypot(x.x, x.z) || 1; return d < 5.5 && (x.x * fd.x + x.z * fd.z) / (d * Math.hypot(fd.x, fd.z) || 1) > -0.15 && opens(fb) && !crosses(bodies(s.pos), fb, 0.36); }
function shotOf(kind, c, side) {
  const size = c.m.def.seg ? 3 : Math.min(2.4, Math.max(0.8, (c.rest.height || 1.4) / 1.3)), v = (q) => [q.x, q.y, q.z], O = [...(X.sys.companions?.who?.() || []).map((id) => X.sys.companions.where(id)), ...[...X.sys.captains.all.values()].filter((q) => q !== c && q.rest?.root.visible).map((q) => q.restPos), ...crews.layer.children.filter((q) => q.visible).map((q) => q.position)].filter((q) => q && q.distanceTo(P.pos) < 12);
  const inWay = (to) => O.some((o) => { const x = to.x - fe.x, z = to.z - fe.z, k = Math.min(0.92, Math.max(0, ((o.x - fe.x) * x + (o.z - fe.z) * z) / (x * x + z * z || 1))); return Math.hypot(fe.x + x * k - o.x, fe.z + z * k - o.z) < 0.75 && Math.hypot(o.x - to.x, o.z - to.z) > 0.5; });
  let last = null; const room = roomOf(P.pos); // (a room's walls aren't all felt as high as this lens stands: behind Tally's desk it was out through the boards)
  for (const [round, near] of [[0.1, 1], [0.35, 1], [-0.15, 1], [0.1, 0.8], [0.6, 0.9], [-0.4, 0.9], [0.35, 0.65]]) {
    const q = faceToFace(kind, v(fa), v(fb), side, { size, fov: camera.fov, aspect: camera.aspect, round, near }); fe.set(...q.eye); fl.set(...q.look);
    const f = floorBelow(fe.x, fe.y + 0.6, fe.z, 6); if (f && fe.y < f.point.y + 0.35) fe.y = f.point.y + 0.35;
    q.eye = fe.clone(); q.look = fl.clone();
    const bad = (room && !room.has(fe)) * 2 + !opens(fb) * 2 + besides(fb, 0.24 * size) * 0.5 + (kind !== 'him' && !opens(fa)) * 2 + inWay(fb) + (kind !== 'him' && inWay(fa)); if (!last || bad < last.bad) last = { ...q, bad }; if (!bad) break;
  }
  return last;
}
function faceShot(dt) {
  const t = ui.state.talk, s = t && !X.view && !X.sys.story?.scene ? speaker(t.who) : null; if (!s) { if (faced) faced.over = true; return; } const c = s.c || null;
  if (faced?.rig !== s.rig || faced.over) faced = { ...s, was: s.pos.clone(), t: 0, line: t.line, kind: '', shot: null, k: 0, at: 0, keep: undefined, again: 0 };
  const S = faced; S.t += dt;
  if (S.own && S.keep !== false) { // its own picture does, or doesn't: there's one to judge as soon as it's there, or none
    if (S.keep) { if (S.t > 2.6 || (S.again += dt) < 0.5) return; S.again = 0; if (shows(camera.position, S)) return; S.keep = false; return; } // (a friend who came and sat down in front of him, a moment after)
    const at = X.sys.people.shot; if (at === undefined && S.t < 0.5 && X.sys.people.where(X.sys.people.talking)?.x > 1e5) return;
    S.keep = at === null ? false : shows(at || camera.position, S); if (S.keep) return;
  }
  if (t.line !== S.line) { S.line = t.line; S.t = Math.max(S.t, 1.9); }
  headOf(S.rig, fb, S.pos, (S.rig.height || 1.4) * 0.8); // it's his head she looks at, and Ninefold's is a long way from the middle of him
  if (!S.own) { P.face += angleTo(P.face, Math.atan2(fb.x - P.pos.x, fb.z - P.pos.z)) * Math.min(1, dt * 8); page.root.rotation.y = P.face; }
  if (!S.kind && !(c && c.restAt === c.place) && S.t < 0.25) return; // (it's turning to her)
  const kind = c && c.restAt === c.place && S.t < 1.9 ? 'both' : 'him';
  if (kind !== S.kind) {
    if (!S.kind) { S.from = camera.position.clone(); S.q = camera.quaternion.clone(); } S.kind = kind; S.at = S.t;
    if (kind === 'both') { // the side the lens is on already, unless the other's clear and that one isn't
      headOf(page.rig, fa, P.pos, 1.1); headOf(S.rig, fb, S.pos, (S.rig.height || 1.4) * 0.8); const side = (camera.position.x - P.pos.x) * -(S.pos.z - P.pos.z) + (camera.position.z - P.pos.z) * (S.pos.x - P.pos.x) > 0 ? 1 : -1, one = shotOf(kind, c, side), two = one.bad ? shotOf(kind, c, -side) : one;
      S.shot = two.bad < one.bad ? two : one; headOf(S.rig, fb, S.pos, (S.rig.height || 1.4) * 0.8);
    } else S.shot = faceOf(S);
  }
  S.k = Math.min(1, S.k + dt * 2.2); const k = S.k * S.k * (3 - 2 * S.k), creep = Math.min(0.06, (S.t - S.at) * 0.012); // (it draws in, slowly)
  camera.position.lerpVectors(S.shot.eye, S.shot.look, creep); camera.lookAt(S.shot.look);
  if (k < 1) { fe.copy(camera.position); camera.position.lerpVectors(S.from, fe, k); fq.copy(camera.quaternion); camera.quaternion.slerpQuaternions(S.q, fq, k); }
  camera.updateMatrixWorld(); sky.follow?.(); seeUpdate(camera, fb, S.shot.bad > 0); // nothing thins that isn't in the way
}

// ---------------------------------------------------------------- somebeast taking food from her paws
// What it says then is the best of what the crews say, and it was said behind the helmets of the rest (12-26). The lens eases round to
// where its face is, and hers, while it has the food in its paws. Nothing waits for it, and anything she does has the lens back.
let given = null;
function giving(dt) {
  const eats = !given && P.mode === 'walk' && crews.giving; if (eats && !eats.fed.eased) { eats.fed.eased = true; given = { b: eats, fed: eats.fed, t: 0, k: 0, shot: null, over: false }; }
  const S = given; X.gift = !!S && !S.over && S.t > 0.4 && !!S.shot; if (!S) return; S.t += dt; const { b } = S, rig = b.f.rig;
  if (b.fed !== S.fed || b.fed.done || b.mode !== 'leave' || S.t > 9 || P.mode !== 'walk' || X.view || (S.t > 0.35 && (Math.hypot(...input.move) > 0.3 || override || input.look[0] || input.look[1] || Object.keys(input.hit).length)) || X.sys.combat?.busy) S.over = true;
  headOf(rig, fb, b.pos, (rig?.height || 1.2) * 0.85); headOf(page.rig, fa, P.pos, 1.1);
  if (!S.shot && S.t > 0.4 && !S.over) { // the side that's clear, and the one the lens is on already if they both are
    const c = { m: { def: {} }, rest: { height: rig?.height || 1.2 } }, s = (camera.position.x - P.pos.x) * -(b.pos.z - P.pos.z) + (camera.position.z - P.pos.z) * (b.pos.x - P.pos.x) > 0 ? 1 : -1; let best = null;
    for (const [kind, side] of [['both', s], ['both', -s], ['him', s], ['him', -s]]) { const q = shotOf(kind, c, side); if (!best || q.bad < best.bad) best = q; } if (best.bad) S.over = true; else S.shot = best;
  }
  if (S.shot && !S.over && (S.look = (S.look || 0) + dt) > 0.15) { S.look = 0; fe.copy(S.shot.eye); if (crosses(bodies(b.pos), fb)) S.over = true; } // (somebeast has walked in front of it: nobeast's back twice, 12-26)
  S.k = Math.min(1, Math.max(0, S.k + dt * (S.over ? -2.6 : S.shot ? 1.1 : 0))); if (S.over && !S.k) { given = null; return; } if (!S.shot || X.view) return;
  const k = S.k * S.k * (3 - 2 * S.k); fq.copy(camera.quaternion); fe.copy(camera.position); camera.position.copy(S.shot.eye); camera.lookAt(S.shot.look); camera.quaternion.slerpQuaternions(fq, fw4.copy(camera.quaternion), k); camera.position.lerpVectors(fe, S.shot.eye, k);
}
const fw4 = new THREE.Quaternion();

// Up against what a captain's holding shut, and pushing: that's when it's said who holds it. (At the Buzzard's hurdles it was only said by the net
// below, if she'd found a way through them: 12-26)
let leant = 0;
function against(dt) {
  const W = X.want; if (!(W.m > 0.3) || (P.vel.x * W.x + P.vel.z * W.z) / W.m > WALK * 0.35) { leant = 0; return; }
  if ((leant += dt) < 0.25 || messageT > 0) return; seeRay.origin.copy(P.pos).y += 0.8; seeRay.direction.set(W.x, 0, W.z).normalize();
  for (const g of gateGroups) if (g.shut && g.bvh?.raycastFirst(seeRay, THREE.DoubleSide, 0, 0.9)) {
    const here = G.at(), ends = g.way.split('/').slice(1).map((s) => `place/${s}`), there = ends[ends[0] === here ? 1 : 0], f = ends.includes(here) && G.walking(here, there); if (!f || !(holder(here) || holder(there))) continue;
    leant = -4; say(whyNot(here, there, G.may(f))); return;
  }
}

const flung = () => !!P.thrown && P.thrown !== 'place/hill' && P.sunk === null;
function update(real) {
  input.poll(real);
  // a talk or a menu holds the world still; a blow that lands holds it for a few frames
  const held = ui.modal || X.paused;
  if (held) { shown.text = shown.was = ''; shown.kept = false; hud(null, real); hearthBurns(real); each('update', (s) => s.still?.(real)); faceShot(real); input.endFrame(); return; }
  if (faced) { // done: and if he'd be between the lens and her now, it comes round behind her
    const to = Math.atan2(faced.was.x - P.pos.x, faced.was.z - P.pos.z), e = faced.shot?.eye; /* (where he was: turned, he's on his way by now) */ if (e && Math.abs(angleTo(C.yaw, to)) < 1) { C.yaw = to + Math.PI + (angleTo(to + Math.PI, Math.atan2(e.x - P.pos.x, e.z - P.pos.z)) < 0 ? -0.5 : 0.5); C.pitch = 0.3; C.lookT = 0; C.pos.y = 999; /* (a cut, not a swing through him) */ } faced = null;
  }
  if (X.stop > 0) X.stop = Math.max(0, X.stop - real);
  const dt = X.stop > 0 ? real * 0.05 : real;
  X.dt = dt; X.time = time += dt;
  input.turn = [1, 1.4, 1.9][body.s.settings.turn | 0] ?? 1; // hers to choose (ui.js, 'Turning'): a thumb's sweep, and nothing else
  if (input.look[0] || input.look[1]) { C.yaw -= input.look[0]; C.pitch = Math.min(1.15, Math.max(-0.12, C.pitch + input.look[1] * (body.s.settings.invertY ? -1 : 1))); C.lookT = 0; }
  C.lookT += dt;
  messageT = Math.max(0, messageT - dt);

  looksOut(dt); const p = prompt(), act = ripe(p, dt, input.act);
  if (act && p?.go) asked = null;
  if (act && typeof p?.go === 'function') { if (!p.f || G.fire(p.f).fired) p.go(p); }
  else if (act && p?.go) {
    // a rope over a hoist or a limb is within one place, so there's nothing for the world to allow: only the rope to hold
    if (!p.f || G.fire(p.f).fired) { if (p.go === 'offer') crews.offered(p); else if (p.go === 'talk') X.sys.people?.speak('npc/tamsin'); else if (p.go === 'read') openBook(); else if (p.go !== 'take') startPath(p.go, p.f); }
  }

  let speed = 0, run = 0; if (P.mode !== 'walk') gap.t = 0; // (up a rope, or down a hole: what she was being eased along to is behind her)
  if (P.mode === 'walk') {
    if (P.dried) { // just given back by the water: what she was holding when she went in doesn't walk her in again
      const [ax, ay] = override ? [override.x, override.z] : input.move, d = P.dried, q = Math.hypot(ax, ay);
      if (q < 0.1) d.way = null; else if (!d.way || (ax * d.way[0] + ay * d.way[1]) / (q * Math.hypot(...d.way)) < 0.8) P.dried = null;
      if (input.hit.roll || input.hit.strike || input.hit.heavy) P.dried = null;
    }
    const mx = override || P.dried ? 0 : input.move[0], my = override || P.dried ? 0 : input.move[1];
    const fx = -Math.sin(C.yaw), fz = -Math.cos(C.yaw), rx = Math.cos(C.yaw), rz = -Math.sin(C.yaw);
    let wx = rx * mx + fx * my, wz = rz * mx + fz * my;
    if (override && !P.dried) { wx = override.x; wz = override.z; }
    const m = Math.min(1, Math.hypot(wx, wz));
    run = (override ? override.run : input.run) ? 1 : 0;
    // A system may take her feet (a roll, a blow's step, a stagger): { x, z } is her velocity outright, slow scales her
    // walking, face turns her (null: she keeps facing as she is).
    X.want = { x: wx, z: wz, m, run };
    const hold = X.sys.combat?.control?.(dt, X.want) || null; X.led = hold?.x !== undefined;
    const top = (run && !hold?.slow ? RUN : WALK) * m * (hold?.slow ?? 1) * (X.wade ?? 1);
    const k = Math.min(1, (P.grounded ? 14 : 2.5) * dt);
    const w1 = Math.hypot(wx, wz) || 1, go = m > 0.3 && !hold && !X.lock && P.grounded ? eased(dt, wx / w1, wz / w1, top) : null; if (m <= 0.3) gap.t = gap.stuck = 0;
    const tx = go ? go.x : m > 0.02 ? (wx / w1) * top : 0, tz = go ? go.z : m > 0.02 ? (wz / w1) * top : 0;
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
    const here = G.at(); let there = regionOf(P.pos);
    if (there && there !== here && P.grounded && Math.abs(lastGood.y - P.pos.y) < 1.2 && !G.walking(here, there)) there = verge(here) || there; // (only the edge of what she's on: a causeway's side, the lip of a gorge)
    const his = !!there && there !== here && X.sys.captains?.held === here && G.may(G.walking(here, there)).fired; if (his) over = there; // (in the middle of a captain's fight she's still where he is)
    if (there && there !== here && !his) {
      if (there === regionCand) regionT += dt; else { regionCand = there; regionT = 0; }
      if (regionT > 0.12) {
        let f = G.walking(here, there); // off the side of the Granary's ramp in his fight: she'd gone by way of the ramp, and the world hadn't been told (it went black on a player, 12-25)
        if (!f && over && G.walking(over, there) && G.fire(G.walking(here, over)).fired) f = G.walking(over, there);
        const r = f ? G.fire(f) : { fired: false, reason: 'no-way' };
        if (!r.fired && P.airT > 0.12) { P.mode = 'fall'; P.fallT = 0; P.grounded = false; } // she fell where no way goes: a fall, and back
        else if (!r.fired) { // she walked there: the land should have stopped her. Kept as a net, and counted for the tests.
          leaks.push({ here, there, x: P.pos.x, z: P.pos.z });
          P.pos.copy(lastGood); P.vel.set(0, 0, 0); if (G.walking(here, there)) say(whyNot(here, there, r)); // (where no way goes there's nothing to say: she's kept on the one she's on. It said there was no way to the Carr, with the causeway open in front of her, 12-26)
        }
        regionCand = over = null; regionT = 0;
      }
    } else {
      regionCand = null; regionT = 0; if (there === here) over = null;
      if (there === here && P.grounded) lastGood.copy(P.pos);
    }
    const wy = lib.waterAt(P.pos.x, P.pos.z, P.pos.y);
    if (P.grounded) { trod(); against(dt); }
    if (P.dried && wy !== null && P.pos.y < wy - DEEP) { P.pos.copy(P.dried.at); P.vel.set(0, 0, 0); } // (shoved: she hangs on)
    else if (P.pos.y < -9 || (wy !== null && P.pos.y < wy - DEEP)) { P.mode = 'fall'; P.fallT = 0; P.sunk = wy; bus.emit('sank', { water: wy !== null }); } // too deep: she sinks, and the fall sends her back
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
    // Thrown by the scruff of her neck, she comes down where she was thrown, in the sight of whoever threw her, and gets up. (It went black, and she was
    // round the far side of the mill with her friends left behind: 'Did I go through the mill?', 12-26.) Off Tithe Hill it's still down the bank, and into water she sinks.
    if (flung() && P.grounded && P.fallT > 0.4) {
      const at = regionOf(P.pos), way_ = at && at !== G.at() ? G.walking(G.at(), at) : null;
      if ((P.lain = (P.lain || 0) + dt) > 0.4 && (!at || at === G.at() || (way_ && G.fire(way_).fired))) {
        const thrown = P.thrown; P.thrown = null; P.peak = undefined; P.lain = 0; P.mode = 'walk'; P.airT = 0; P.vel.set(0, 0, 0); lastGood.copy(P.pos); crews.calm(); if (X.sys.combat) X.sys.combat.me.grace = 1.6; bus.emit('back', { place: G.at(), thrown });
      }
    } else P.lain = 0;
    if (P.mode === 'fall' && P.fallT > (flung() ? 2.4 : 1.3)) {
      const thrown = P.thrown, wet = P.sunk !== null, out = thrown ? null : ashore(); P.sunk = null;
      if (P.thrown) { // thrown out: off Tithe Hill it's down the bank (a walk the world allows); at the mill it's round the back
        const out = P.thrown === 'place/hill' && G.walking('place/hill', 'place/hillfoot');
        if (out) G.fire(out);
        crews.calm();
        P.thrown = null; P.peak = undefined;
      }
      stand(out || crews.outside?.(G.at()) || anchorOf(G.at())); if (wet) P.dried = { at: P.pos.clone(), way: override ? [override.x, override.z] : Math.hypot(...input.move) > 0.1 ? [...input.move] : null }, crews.calm(); // (they saw her go under)
      if (X.sys.combat) X.sys.combat.me.grace = 1.6; // nothing touches her till she's got her feet
      C.lean = C.rise = C.up = 0; C.swing = null; C.fresh = 5; C.pitch = Math.min(C.pitch, 0.45); C.pos.y = 999; // and the lens is behind her, where it was before she fell, and not above
      bus.emit('back', { place: G.at(), thrown }); }
  }
  if (G.version !== seen) { seen = G.version; sky.sync(); applyGates(); crews.sync(); each('sync', (s) => s.sync?.()); }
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
  camera.lookAt(target); if (Math.max(C.side, C.both) > 0.03 && P.mode === 'walk') frameBoth(dt); else C.ax = C.ay = 0;
  giving(dt); if (X.view) X.view(camera, dt); // a scene takes the camera (the story's own shots)
  sky.update(dt, { dark, lit });
  seeUpdate(camera, skyEye.set(P.pos.x, P.pos.y + 0.8, P.pos.z), true, Math.max(C.shut * 0.9, C.cut), C.ring, C.near, C.hug, X.view ? null : front); draws(dt);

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
  ui.update(dt, { prompt: p, read: reading(), place: placeName(G.at()), chron: news(now), fade: P.mode === 'fall' ? Math.min(1, Math.max(0, P.fallT - (flung() ? 1.5 : 0)) / 0.9) : X.fade || 0 });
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
function stand(v) { P.pos.copy(v); P.vel.set(0, 0, 0); P.mode = 'walk'; P.sunk = null; P.path = null; P.grounded = true; P.airT = 0; P.peak = undefined; P.dried = null; lastGood.copy(P.pos); trail.length = 0; trail.push(P.pos.clone()); }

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
// of its own mesh is found now and then, whoever made it, and thins with it (its eyes too, if they shine: Hollowhorn's were left hanging, 12-26).
const minded = [], drawn = [], LONG = 0.62; let sought = 0;
const under_ = (o, root) => { for (; o; o = o.parent) if (o === root) return true; return false; };
/** The same stuff again, for another beast to wear: a material's copy leaves behind how it's compiled, and what it was told. */
function worn(m) { const { userData } = m; m.userData = {}; const c = m.clone(); m.userData = userData; c.userData = { ...userData, veil: undefined, lit: undefined }; [c.onBeforeCompile, c.customProgramCacheKey] = userData.plain; return c; }
/** Is there a beast stood between these two points? For whoever's choosing where to look at something from. */
const beastAt = new THREE.Vector3(), beastBy = new THREE.Vector3();
X.crossed = (a, b) => drawn.some((o) => {
  for (let q = o; q; q = q.parent) if (!q.visible) return false;
  o.getWorldPosition(beastAt); const z = o.getWorldScale(beastBy).y, h = (o.material.userData.veil?.tall || 1.3) * z, L = beastBy.subVectors(b, a).lengthSq(), t = L ? ((beastAt.x - a.x) * beastBy.x + (beastAt.z - a.z) * beastBy.z) / (beastBy.x * beastBy.x + beastBy.z * beastBy.z || 1) : 0;
  if (t < 0.05 || t > 1.1) return false; const y = a.y + beastBy.y * Math.min(1, t); return Math.hypot(a.x + beastBy.x * t - beastAt.x, a.z + beastBy.z * t - beastAt.z) < 0.25 + 0.35 * h && y < beastAt.y + h + 0.15 && y > beastAt.y - 0.3;
});
const hung = [], whole = { at: new THREE.Vector3(), r: 0 }; // what's worn or carried, by who has it: { o: whose, root: where that is, for the shader }
function regard() {
  minded.length = 0; const k = X.lock, down = X.sys.captains?.fallen || null; if (k?.pos && k.alive !== false && !k.unseen) minded.push(k); if (down) minded.push(down);
  if (eyed && eyed !== k && eyed !== down && eyed.alive && !eyed.unseen && minded.length < 2) minded.push(eyed);
  let f = null, ft = 1.4; for (const q of X.sys.combat?.foes || []) if (q !== k && q !== eyed && q.alive && q.on && q.mv && !q.unseen) { const t = q.landing(); if (t < ft && q.pos.distanceTo(P.pos) < 14) { ft = t; f = q; } }
  if (f) minded[Math.min(1, minded.length)] = f; if (given?.k > 0.2 && minded.length < 2) minded.push({ pos: given.b.pos, tall: given.b.f.rig.height || 1.2, r: 0.4 });
  whole.r = 0; const him = down || X.sys.companions?.bearing, of = him && drawn.filter((o) => under_(o, him.root || him.rig?.root)); if (of?.length) { whole.at.set(0, 0, 0); for (const o of of) whole.at.add(o.getWorldPosition(beastAt)); whole.at.divideScalar(of.length); whole.r = (him.r || 0.4) + 0.15; for (const o of of) whole.r = Math.max(whole.r, 0.3 + o.getWorldPosition(beastAt).distanceTo(whole.at)); }
  mind(camera, minded, !X.sys.story?.scene, sky.hemi, whole.r ? whole : null);
  for (const { o, root } of hung) { o.getWorldPosition(beastAt).applyMatrix4(camera.matrixWorldInverse); root.value.set(beastAt.x, beastAt.y, beastAt.z, o.material.userData.veil.tall * o.getWorldScale(beastBy).y); }
  if ((sought = (sought + 1) % 20) !== 1) return;
  drawn.length = hung.length = 0;
  scene.traverse((o) => {
    if (!o.isSkinnedMesh || o.parent === page.rig.root) return; drawn.push(o); // (asked again each time: a thing can be put in a hand long after the hand was made)
    const own = o.material.userData.veil, long = !own || own.long; veil(o.material, { long: LONG }); let mine = null;
    o.parent?.traverse((m) => {
      if (!m.isMesh || m.isSkinnedMesh || !(opaque(m.material) || m.material.depthWrite)) return; const has = m.material.userData.veil; if (has && !has.root) return; // (that one's its maker's own business)
      if (has && has.root.of !== o.uuid) m.material = worn(m.material); // two of them wear the same stuff, and one's in the way and the other isn't
      if (!m.material.userData.veil) veil(m.material, { long: long ? LONG : 0, tall: o.material.userData.veil.tall, root: { value: new THREE.Vector4(), of: o.uuid } });
      const root = m.material.userData.veil?.root; if (root && root !== mine && !hung.some((h) => h.root === root)) hung.push({ o, root: (mine = root) });
    });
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
// The first picture. On a phone its shaders were four seconds with the page stuck fast (12-26). Where a browser can make them off to one
// side they're made first, and whatever's on the glass goes on moving; where it can't, it's the same wait. When there's a picture to
// see, the body has the class 'ready' and the window hears 'ready'.
const warm = () => { each('draw', (s) => s.draw?.(0)); sky.follow?.(); regard(); return R.warm(scene, camera); }; // (as the first picture will be, its lights and all, or they're made twice)
if (!MANUAL) warm().then(() => { requestAnimationFrame((t) => { last = t; frame(t); requestAnimationFrame(() => { document.body.classList.add('ready'); dispatchEvent(new Event('ready')); }); }); });

// For tests: a fixed-step world, a way to steer in world directions, and the state.
window.__gs = { gap, warm,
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
  act() { input.pressAct(); sure = true; },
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
