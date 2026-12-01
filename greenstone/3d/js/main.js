// Greenstone in 3D, a first slice: the Library, its walls and its tower, from DMML's export.
//
// What each part is, and where it came from:
// - n64.js: the N64 look (new; its low-res target and blit after shinjuku-megadungeon's ps1.js).
// - library.js: the Library, laid out from data/world.json (export-world's facts) and collided as one BVH.
// - page.js: the page, a mouse with a distance-driven gait (after shinjuku-megadungeon's kitten.js).
// - input.js: keyboard and mouse, gamepad, touch (vendored from shinjuku-megadungeon).
// - camerawork.js, seethrough.js: the spring camera and see-through walls (vendored from street-smarts; the camera
//   maths came there from Dream of the Earth). The camera never jams into your back in a corner: walls between it and
//   the page thin to a screen-door dither instead.
// - The capsule controller is street-smarts' sparrow's (a capsule shapecast against the BVH, public/sparrow/main.js).
// - The rules this slice obeys are DMML's: the tower's way needs tool/rope and the stacks' way needs tool/lantern,
//   read from the facts, checked against what the page holds.
import * as THREE from 'three';
import { Input } from './input.js';
import { smoothDamp, smoothDampAngle, angleTo } from './camerawork.js';
import { seeThrough, update as seeUpdate } from './seethrough.js';
import { N64Renderer, n64ify } from './n64.js';
import { makeTextures } from './textures.js';
import { readWorld, buildLibrary } from './library.js';
import { makePage } from './page.js';

const Q = new URLSearchParams(location.search);
const HORIZON = new THREE.Color(0xd6cfae), DARK = new THREE.Color(0x0b0907);
const SAVE = 'greenstone.slice.1';
const load = () => { try { return JSON.parse(localStorage.getItem(SAVE)) || {}; } catch { return {}; } };
const store = (s) => { try { localStorage.setItem(SAVE, JSON.stringify(s)); } catch { /* private window: keep it in memory */ } };
if (Q.has('fresh')) store({});

const canvas = document.getElementById('view');
const R = new N64Renderer(canvas);
const scene = new THREE.Scene();
scene.fog = new THREE.Fog(HORIZON.clone(), 26, 95);
const camera = new THREE.PerspectiveCamera(58, innerWidth / innerHeight, 0.1, 500);
const input = new Input(canvas);

// ---------------------------------------------------------------- light and sky
const hemi = new THREE.HemisphereLight(0xe2e8f2, 0x58523c, 1.7);
const sun = new THREE.DirectionalLight(0xffe2b4, 2.3);
sun.position.set(-60, 45, 30);
scene.add(hemi, sun);
const skyGeo = new THREE.SphereGeometry(420, 16, 10);
{
  const col = [], top = new THREE.Color(0x7d9cc4), pos = skyGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const t = Math.max(0, pos.getY(i) / 420);
    const c = HORIZON.clone().lerp(top, Math.pow(t, 0.6));
    col.push(c.r, c.g, c.b);
  }
  skyGeo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
}
const sky = new THREE.Mesh(skyGeo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false }));
scene.add(sky);

// ---------------------------------------------------------------- the world, from the facts
const world = readWorld(await (await fetch('data/world.json')).json());
const tex = makeTextures();
const lam = (map) => seeThrough(n64ify(new THREE.MeshLambertMaterial({ map, vertexColors: true })));
const mats = { stone: lam(tex.stone), flag: lam(tex.flag), grass: lam(tex.grass), leaf: lam(tex.leaf), wood: lam(tex.wood), books: lam(tex.books), slate: lam(tex.slate) };
const lib = buildLibrary(world, mats);
for (const m of lib.meshes) scene.add(m);
const needs = Object.fromEntries(world.ways.filter((w) => w.from === 'place/library' && w.needs).map((w) => [w.to, w.needs]));
const byGlyph = {};
for (const p of Object.values(world.places)) for (const g of p.glyphs) byGlyph[g] = p;

// What the page holds. In the game the nettle rope comes from the hedge folk once three captains are down (design);
// this slice hands it to her so the tower can be tried. ?norope takes it away, ?lantern gives her a lantern.
const holds = new Set(Q.has('norope') ? [] : ['tool/rope']);
if (Q.has('lantern')) holds.add('tool/lantern');
const save = load();
let ropeTied = !!save.ropeTied && holds.has(needs['place/tower']);

// ---------------------------------------------------------------- the hearth's fire, the rope, jackdaws
const fire = new THREE.Group();
const flames = [0xff8a2a, 0xffc04a, 0xff6a1a].map((c, i) => {
  const f = new THREE.Mesh(new THREE.ConeGeometry(0.22 - i * 0.05, 0.7 - i * 0.12, 5), new THREE.MeshBasicMaterial({ color: c, fog: true }));
  f.position.set((i - 1) * 0.18, 0.3, 0); fire.add(f); return f;
});
fire.position.set(lib.hearth.x, lib.hearth.y, lib.hearth.z);
const hearthLight = new THREE.PointLight(0xffa04a, 6, 16, 1);
hearthLight.position.set(lib.hearth.x, lib.hearth.y + 1, lib.hearth.z - 1);
scene.add(fire, hearthLight);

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

const daws = Array.from({ length: 6 }, (_, i) => {
  const g = new THREE.Group(), black = new THREE.MeshLambertMaterial({ color: 0x1d1d22, side: THREE.DoubleSide });
  g.add(new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.14, 0.42), black));
  const wings = [-1, 1].map((s) => { const w = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.22), black); w.position.x = s * 0.27; w.rotation.x = -Math.PI / 2; g.add(w); return w; });
  scene.add(g);
  return { g, wings, a: i * 1.1, r: 7 + i * 1.3, y: lib.tower.top + 2.5 + (i % 3) * 1.4, v: 0.45 + (i % 4) * 0.08 };
});

// ---------------------------------------------------------------- the page
const page = makePage();
scene.add(page.root);
const blob = new THREE.Mesh(new THREE.CircleGeometry(0.4, 10), new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: 0.35, depthWrite: false }));
blob.rotation.x = -Math.PI / 2;
scene.add(blob);
const lantern = new THREE.PointLight(0xffc878, 0, 10, 1);
scene.add(lantern);

const P = {
  pos: new THREE.Vector3(lib.start.x, 0, lib.start.z), vel: new THREE.Vector3(), face: lib.start.face, faceV: 0,
  grounded: true, airT: 0, mode: 'walk', path: null, fallT: 0,
};
// The body is a capsule: radius CR, from CR to CR + SEG above the feet (street-smarts' sparrow, scaled to a mouse).
const CR = 0.28, SEG = 0.55, GRAVITY = 24, WALK = 3.4, RUN = 6.2;
const UP = new THREE.Vector3(0, 1, 0);
const seg = new THREE.Line3(), cbox = new THREE.Box3(), triPt = new THREE.Vector3(), capPt = new THREE.Vector3();
const push = new THREE.Vector3(), newPos = new THREE.Vector3();
const colliders = () => (holds.has(needs['place/stacks']) ? [lib.bvh] : [lib.bvh, lib.stacks.dark.bvh]);
function collide(dt) {
  P.pos.addScaledVector(P.vel, dt);
  seg.start.set(P.pos.x, P.pos.y + CR + SEG, P.pos.z);
  seg.end.set(P.pos.x, P.pos.y + CR, P.pos.z);
  for (let pass = 0; pass < 2; pass++) for (const bvh of colliders()) {
    cbox.makeEmpty().expandByPoint(seg.start).expandByPoint(seg.end);
    cbox.min.addScalar(-CR); cbox.max.addScalar(CR);
    bvh.shapecast({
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
  const up = push.y > 1e-5 && push.y > Math.abs(push.x) * 0.4 + Math.abs(push.z) * 0.4;
  P.pos.copy(newPos);
  if (push.lengthSq() > 1e-12) { push.normalize(); P.vel.addScaledVector(push, -push.dot(P.vel)); }
  return up;
}
const ray = new THREE.Ray(), DOWN = new THREE.Vector3(0, -1, 0);
function floorBelow(x, y, z, far) {
  ray.origin.set(x, y, z); ray.direction.copy(DOWN);
  let best = null;
  for (const bvh of colliders()) {
    const hit = bvh.raycastFirst(ray, THREE.DoubleSide, 0, far);
    if (hit && (!best || hit.distance < best.distance)) best = hit;
  }
  return best;
}

// ---------------------------------------------------------------- the camera
const C = { yaw: lib.start.face + Math.PI, pitch: 0.38, dist: 6.4, lookT: 9, v: [0, 0, 0], pos: new THREE.Vector3() };
const target = new THREE.Vector3(), want = new THREE.Vector3();

// ---------------------------------------------------------------- the HUD
const $ = (id) => document.getElementById(id);
let placeShown = '', placeT = 0, override = null;
let helpMode = 'keys';
const HELP = {
  keys: 'Move WASD · run Shift · turn the camera with Q and C or a mouse drag · act E',
  pad: 'Move with the left stick · run B or R2 · turn the camera with the right stick · act Ⓐ',
  touch: 'Left thumb moves (push far to run) · right thumb turns the camera · ● acts',
};
const actHint = () => (input.mode === 'pad' ? 'Ⓐ' : input.mode === 'touch' ? '●' : 'E');
function prompt() {
  const r = lib.rope, d2 = (v) => Math.hypot(P.pos.x - v.x, P.pos.z - v.z);
  if (P.mode !== 'walk') return null;
  if (P.pos.y > r.top - 0.6 && d2(r.topAt) < 2.6 && ropeTied) return { text: 'Slide down the rope', go: 'slide' };
  if (Math.abs(P.pos.y - r.breakY) < 1 && d2(r.breakAt) < 1.7) {
    if (ropeTied) return { text: 'Climb the rope', go: 'climbBreak' };
    if (holds.has(needs['place/tower'])) return { text: 'Throw the rope up and climb', go: 'tie' };
    return { text: 'The stair is broken here. A rope would get you up.' };
  }
  if (ropeTied && P.pos.y < 1.5 && d2(r.foot) < 1.8) return { text: 'Climb the rope', go: 'climbFoot' };
  const w = lib.stacks.well;
  if (!holds.has(needs['place/stacks']) && P.pos.x < w.x1 - 1.6 && P.pos.x > w.x0 && Math.abs(P.pos.z - (w.z0 + w.z1) / 2) < 2 && P.pos.y < -0.5) {
    return { text: 'Too dark below without a lantern.' };
  }
  return null;
}
function placeName() {
  const s = lib.stacks;
  if (P.pos.x > s.x0 && P.pos.x < s.x1 && P.pos.z > s.z0 && P.pos.z < s.z1 && P.pos.y < -0.6) return world.places['place/stacks'].name;
  if (Math.hypot(P.pos.x - lib.tower.x, P.pos.z - lib.tower.z) < 9 && P.pos.y > 3) return world.places['place/tower'].name;
  return byGlyph[lib.cell(P.pos.x, P.pos.z).glyph]?.name || '';
}
function startRope(kind) {
  const r = lib.rope, at = (v, y) => new THREE.Vector3(v.x, y, v.z);
  if (kind === 'tie') { ropeTied = true; store({ ...load(), ropeTied: true }); }
  const climbFrom = (y) => [[at(r.foot, y), 3], [at(r.foot, r.top + 0.6), 3.2], [r.hook.clone().setY(r.top + 0.5), 2.5], [r.topAt.clone(), 2.5]];
  if (kind === 'tie' || kind === 'climbBreak') P.path = { kind: 'climb', pts: climbFrom(r.breakY + 0.2) };
  if (kind === 'climbFoot') P.path = { kind: 'climb', pts: climbFrom(P.pos.y) };
  if (kind === 'slide') {
    const off = r.foot.clone().sub(new THREE.Vector3(lib.tower.x, 0, lib.tower.z)).setY(0).setLength(0.9);
    P.path = { kind: 'slide', pts: [[r.hook.clone().setY(r.top + 0.5), 3], [at(r.out, r.top + 0.6), 3], [at(r.foot, 0.05), 9], [at(r.foot, 0).add(off), 3]] };
  }
  P.mode = 'rope'; P.vel.set(0, 0, 0);
}

// ---------------------------------------------------------------- one step of the world
let time = 0;
function update(dt) {
  time += dt;
  input.poll();
  // the camera turns with the right stick, a mouse drag, a thumb on the right, or Q and C
  if (input.look[0] || input.look[1]) { C.yaw -= input.look[0]; C.pitch = Math.min(1.15, Math.max(-0.12, C.pitch + input.look[1])); C.lookT = 0; }
  C.lookT += dt;

  const p = prompt();
  if (input.act && p?.go) startRope(p.go);

  let speed = 0, run = 0;
  if (P.mode === 'walk') {
    const mx = override ? 0 : input.move[0], my = override ? 0 : input.move[1];
    const fx = -Math.sin(C.yaw), fz = -Math.cos(C.yaw), rx = Math.cos(C.yaw), rz = -Math.sin(C.yaw);
    let wx = rx * mx + fx * my, wz = rz * mx + fz * my;
    if (override) { wx = override.x; wz = override.z; }
    const m = Math.min(1, Math.hypot(wx, wz));
    run = (override ? override.run : input.run) ? 1 : 0;
    const top = (run ? RUN : WALK) * m;
    const k = Math.min(1, (P.grounded ? 14 : 2.5) * dt);
    const tx = m > 0.02 ? (wx / Math.hypot(wx, wz)) * top : 0, tz = m > 0.02 ? (wz / Math.hypot(wx, wz)) * top : 0;
    P.vel.x += (tx - P.vel.x) * k; P.vel.z += (tz - P.vel.z) * k;
    if (m > 0.05) [P.face, P.faceV] = smoothDampAngle(P.face, Math.atan2(wx, wz), P.faceV, 0.08, dt);
    if (P.grounded) P.vel.y = 0; else P.vel.y -= GRAVITY * dt;
    const was = P.grounded;
    let ground = collide(dt);
    if (!ground && was && P.vel.y <= 0) { // keep her feet on a stair or a slope going down
      const hit = floorBelow(P.pos.x, P.pos.y + 0.3, P.pos.z, 0.95);
      if (hit) { P.pos.y = hit.point.y; ground = true; }
    }
    P.grounded = ground;
    P.airT = ground ? 0 : P.airT + dt;
    speed = Math.hypot(P.vel.x, P.vel.z);
    // the slice's edge, and the Holloway's fall
    const b = lib.bounds;
    P.pos.x = Math.min(b.x1, Math.max(b.x0, P.pos.x)); P.pos.z = Math.min(b.z1, Math.max(b.z0, P.pos.z));
    if (P.pos.y < -7) { P.mode = 'fall'; P.fallT = 0; }
  } else if (P.mode === 'rope') {
    const [pt, v] = P.path.pts[0];
    const d = pt.clone().sub(P.pos), L = d.length(), stepLen = v * dt;
    if (L <= stepLen) { P.pos.copy(pt); P.path.pts.shift(); } else P.pos.addScaledVector(d, stepLen / L);
    [P.face, P.faceV] = smoothDampAngle(P.face, Math.atan2(lib.tower.x - P.pos.x, lib.tower.z - P.pos.z), P.faceV, 0.12, dt);
    if (!P.path.pts.length) { P.mode = 'walk'; P.grounded = true; P.vel.set(0, 0, 0); }
  } else if (P.mode === 'fall') {
    P.fallT += dt;
    P.vel.y -= GRAVITY * dt; P.pos.addScaledVector(P.vel, dt);
    if (P.fallT > 1.3) {
      P.pos.set(lib.start.x, 0, lib.start.z); P.vel.set(0, 0, 0); P.face = lib.start.face; P.mode = 'walk'; P.grounded = true;
      C.yaw = P.face + Math.PI;
    }
  }

  // the page's pose
  page.root.position.copy(P.pos);
  page.root.rotation.y = P.face;
  page.pose(dt, { speed: P.mode === 'walk' && P.grounded ? speed : 0, run, air: P.mode === 'fall' || (P.mode === 'walk' && P.airT > 0.2), rope: P.mode === 'rope' ? P.path?.kind || 'climb' : null });
  const under = floorBelow(P.pos.x, P.pos.y + 0.2, P.pos.z, 30);
  blob.visible = !!under && P.mode !== 'fall';
  if (under) { blob.position.set(P.pos.x, under.point.y + 0.03, P.pos.z); const s = Math.max(0.3, 1 - (P.pos.y - under.point.y) / 6); blob.scale.setScalar(s); }

  // below ground the stacks are dark; a lantern carries a little light
  const s = lib.stacks;
  const inside = P.pos.x > s.x0 - 0.5 && P.pos.x < s.x1 + 0.5 && P.pos.z > s.z0 - 0.5 && P.pos.z < s.z1 + 0.5;
  const dark = inside ? Math.min(1, Math.max(0, -P.pos.y / 2.2)) : 0;
  const lit = holds.has('tool/lantern');
  scene.fog.color.copy(HORIZON).lerp(DARK, dark);
  scene.fog.near = 26 * (1 - dark) + 0.5 * dark;
  scene.fog.far = 95 * (1 - dark) + (lit ? 13 : 5) * dark;
  hemi.intensity = 1.7 * (1 - 0.85 * dark); sun.intensity = 2.3 * (1 - dark);
  lantern.intensity = lit ? 5 * dark : 0;
  lantern.position.set(P.pos.x, P.pos.y + 1.2, P.pos.z);

  // the world's small motions
  flames.forEach((f, i) => { const k = 0.8 + 0.3 * Math.sin(time * (9 + i * 3) + i); f.scale.set(1, k, 1); });
  hearthLight.intensity = 6 + Math.sin(time * 11) * 0.8 + Math.sin(time * 23) * 0.5;
  ropeMesh.visible = ropeTied;
  for (const d of daws) {
    d.a += d.v * dt;
    d.g.position.set(lib.tower.x + Math.cos(d.a) * d.r, d.y + Math.sin(time * 0.7 + d.r) * 0.8, lib.tower.z + Math.sin(d.a) * d.r);
    d.g.rotation.y = -d.a;
    d.wings.forEach((w, i) => (w.rotation.z = (i ? -1 : 1) * Math.sin(time * 14 + d.r) * 0.6));
  }

  // the camera: a boom behind and above, eased behind her when she moves and the stick is left alone
  if (P.mode === 'walk' && speed > 0.5 && C.lookT > 1) C.yaw += angleTo(C.yaw, P.face + Math.PI) * Math.min(1, dt * 1.4 * Math.min(1, speed / WALK));
  const dist = P.mode === 'rope' ? 8.5 : C.dist, pitch = P.mode === 'rope' ? 0.12 : C.pitch;
  target.set(P.pos.x, P.pos.y + 1.0, P.pos.z);
  want.set(target.x + Math.sin(C.yaw) * Math.cos(pitch) * dist, target.y + Math.sin(pitch) * dist, target.z + Math.cos(C.yaw) * Math.cos(pitch) * dist);
  const g = floorBelow(want.x, want.y + 3, want.z, 40);
  if (g && want.y < g.point.y + 0.5 && !(dark > 0)) want.y = g.point.y + 0.5;
  const axes = ['x', 'y', 'z'];
  axes.forEach((a, i) => { [C.pos[a], C.v[i]] = smoothDamp(C.pos[a], want[a], C.v[i], 0.1, dt); });
  camera.position.copy(C.pos);
  camera.lookAt(target);
  sky.position.copy(camera.position);
  seeUpdate(camera, target.clone().setY(P.pos.y + 0.8), true);

  // the HUD: where you are, and what you can do
  const name = placeName();
  if (name && name !== placeShown) { placeShown = name; placeT = 0; $('place').textContent = name; }
  placeT += dt;
  $('place').style.opacity = String(Math.max(0, Math.min(1, placeT * 3, (3.2 - placeT) * 1.5)));
  $('prompt').textContent = p ? (p.go ? `${actHint()}  ${p.text}` : p.text) : '';
  $('prompt').style.opacity = p ? '1' : '0';
  $('act').hidden = input.mode !== 'touch';
  if (input.mode !== helpMode) { helpMode = input.mode; $('help').textContent = HELP[helpMode] || HELP.keys; }
  $('fade').style.opacity = P.mode === 'fall' ? String(Math.min(1, P.fallT / 0.9)) : '0';
  input.endFrame();
}

// ---------------------------------------------------------------- start
function resize() { R.resize(innerWidth, innerHeight, camera); }
addEventListener('resize', resize);
resize();
C.pos.set(P.pos.x + Math.sin(C.yaw) * C.dist, 1 + Math.sin(C.pitch) * C.dist, P.pos.z + Math.cos(C.yaw) * C.dist);
$('act').addEventListener('touchstart', (e) => { e.preventDefault(); input.pressAct(); }, { passive: false });
$('act').addEventListener('click', () => input.pressAct());

let started = Q.has('play'), last = performance.now();
const title = $('title');
if (started) title.hidden = true;
const begin = () => { if (!started) { started = true; title.hidden = true; } };
title.addEventListener('click', begin);
addEventListener('keydown', begin, { once: true });
title.addEventListener('touchstart', (e) => { e.preventDefault(); begin(); }, { passive: false });

function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (started) update(dt);
  else { input.poll(); if (input.any) begin(); input.endFrame(); }
  R.render(scene, camera, scene.fog.color);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

// For tests: a fixed-step world, a way to steer in world directions, and the state.
window.__gs = {
  P, lib, world, needs, holds,
  get ropeTied() { return ropeTied; },
  get place() { return placeShown; },
  get prompt() { return prompt(); },
  step(n = 1, dt = 1 / 60) { for (let i = 0; i < n; i++) update(dt); },
  drive(x, z, run = false) { override = x || z ? { x, z, run } : null; },
  act() { input.pressAct(); },
  teleport(x, y, z) { P.pos.set(x, y, z); P.vel.set(0, 0, 0); P.mode = 'walk'; P.grounded = true; },
  start() { begin(); },
};
