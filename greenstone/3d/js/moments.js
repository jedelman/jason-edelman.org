// Moments: things that happen when she comes to a place, or stays in it a while. A door in the bank closing. The mill's
// wheel going round once with nobeast at it. A hare on the brow that looks, and isn't there.
//
// Nothing here has a word to it, and nothing remarks on it: no prompt, no line, no chronicle. The test for each is
// whether she'd tell somebeast about it afterwards and be unable to swear it wasn't chance. So they're few and short,
// they start where her eyes already are (or a sound turns them), and she can walk through any of them and lose nothing.
//
// - FIRST: every place has one, the first time she comes to it. Which have been is `body.flag('seen/<place>')`. One she
//   didn't see (she was looking the other way, or in a fight) hasn't been, and comes again.
// - AFTER: the smaller ones, seldom, for a place she knows. By the hour, the season, the weather and the story: where
//   it's burnt there's nothing; with more of Mercy home there are more lamps, and more beasts out in the evening.
// - FEASTS: the Library's calendar has five in it, and an autumn week with nothing. In its week each has one small thing, at
//   the place of whoever keeps it, once a year. The First Fire's comes to whichever hearth she's resting by.
// - THE WAY: what draws her on, now the beasts don't tell her where to go. Rue's next thing (people.next()) shows itself
//   when she stands idle in the open or up on a height: a light in the fog, a sound on the wind, birds going over.
// - THE KITCHEN: from the green, the light in at the front of it and the ladle on the pot, till she knows it's there.
// - WAKING: the first morning. Ten seconds held on the hall, and any key ends it.
//
// Cost: nothing is drawn or thought about unless it's near and happening. Three pools (birds, lights, ripples: one draw
// each, and none when empty), sparks and dust from combat's, a beast or a small thing at a time. The wheel, the doors, the
// toll bar, the ringer's rope and the washing are the land's own, taken out of its meshes at load (lift) so they can move.
// Nothing here is solid, stops her, moves her or knows anything the world should know.
//
// Tests: sys.moments.list says every id and its place; sys.moments.play(id) makes one happen now; ?waking plays the
// first morning under ?manual.
import { Builder, V, C, sm } from './kit.js';
import { makeBeast } from './foes.js';
import { update as seeUpdate } from './seethrough.js';

const TAU = Math.PI * 2, LIBRARY = 'place/library';
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), lerp = (a, b, k) => a + (b - a) * k;
/** Up and down again over a moment: 0 at both ends. */
const swell = (t, len, rise = 0.25) => sm(t / (len * rise)) * sm((len - t) / (len * rise));
const seeded = (text) => { let h = 2166136261; for (const ch of text) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); return () => { h = Math.imul(h ^ (h >>> 15), h | 1); h ^= h + Math.imul(h ^ (h >>> 7), h | 61); return ((h ^ (h >>> 14)) >>> 0) / 4294967296; }; };
const noise2 = (i) => Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1; // the same each time
const any = Math.random, some = (a, b) => a + any() * (b - a);

// Whose ground each captain's is. While he stands it's his, and nothing happens in it but him.
const GROUND = { 'place/mill': 'gnaw', 'place/ashbridge': 'buzzard', 'place/culvert': 'ratking', 'place/barnloft': 'hollowhorn', 'place/barrowhalls': 'ninefold', 'place/heron': 'stillwater', 'place/pollard': 'brackwater', 'place/burning': 'oldsmoke', 'place/granary': 'tally' };
const ROOK = 0x1c1c26, DOVE = 0xe8e4da, BROWN = 0x8a6a48, GOOSE = 0x8c8478, MOTH = 0xf4ecd0;
const RUSH = 0xffa848, WORM = 0xb8e050, COLD = 0xffdc9a;
// The rooks' nests in the dead elms (land.js, deadElm).
const NESTS = [[-118.7, 12, -53.5], [-114.2, 13.3, -55], [-107.8, 12.3, -51.1], [-102.7, 13.7, -60.6], [-100.2, 11.9, -52.1], [-97.4, 13.3, -56.2], [-104.3, 9.1, -32.3], [-99, 10.1, -41.3], [-100.5, 11.3, -45.5], [-95.1, 13.1, -55.8], [-91.9, 11.6, -46.9], [-86.9, 12.2, -52.7], [-76.9, 12.5, -54.2], [-67.5, 11.9, -56]];

export default function make(X) {
  const { THREE, scene, camera, G, P, C: cam, lib, body, bus, input, sky, mats, ui } = X;
  const layer = new THREE.Group(); layer.name = 'moments'; scene.add(layer);
  const a_ = V(0, 0, 0), b_ = V(0, 0, 0), c_ = V(0, 0, 0), d_ = V(0, 0, 0), m4 = new THREE.Matrix4(), q_ = new THREE.Quaternion(), e_ = new THREE.Euler(0, 0, 0, 'YXZ'), s_ = V(1, 1, 1), hue_ = new THREE.Color();
  let time = 0;

  // ================================================================ what they're made with
  const cue = (name, d, pos) => X.sys.sound?.cue?.(name, d || {}, pos);
  const bits = (pos, n, hue, o) => X.sys.combat?.fx?.burst?.(pos, n, hue, o);
  const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  /** What's underfoot at x, z, near the height y. */
  const floor = (x, z, y = P.pos.y) => X.floorBelow(x, y + 4, z, 12)?.point.y ?? null;
  /** Open ground: the land itself, dry, with nothing built or standing on it there. */
  const open = (x, z) => { const h = lib.height(x, z), y = floor(x, z, h); return y !== null && Math.abs(y - h) < 0.35 && lib.waterAt(x, z) === null ? y : null; };
  const paddle = (x, z) => { const h = lib.height(x, z), y = floor(x, z, h), w = lib.waterAt(x, z); return y !== null && Math.abs(y - h) < 0.35 && (w === null || w - h < 0.45) ? y : null; }; // or no deeper than a vole minds
  /** Is this on the screen, this far off, with nothing of the land's in the way? */
  function inView(p, near = 1, far = 40, edge = 0.8) {
    const d = flat(p, P.pos); if (d < near || d > far) return false;
    camera.updateMatrixWorld(); b_.copy(p); a_.copy(p).project(camera); // (what's asked about is sometimes a_ itself)
    if (!(a_.z < 1 && Math.abs(a_.x) < edge && Math.abs(a_.y) < edge)) return false;
    const by = (q) => X.clearTo(q, b_) > q.distanceTo(b_) - 0.8; if (by(camera.position)) return true;
    d_.copy(P.pos).y += 1; return X.clearTo(camera.position, d_) < camera.position.distanceTo(d_) - 0.3 && by(d_); // (the lens is looking through a wall at her back, that isn't drawn: the hall's, from the fire. What she can see from there, it sees)
  }
  /** Is she standing in front of it, or whoever's walking with her? */
  function behindUs(p) {
    const D = camera.position.distanceTo(p), t = Math.tan((camera.fov * Math.PI) / 360), con = X.sys.companions; a_.copy(p).project(camera); const x = a_.x, y = a_.y;
    for (const q of [P.pos, ...(con?.who?.() || []).map((id) => con.where(id))]) {
      if (!q) continue; a_.set(q.x, q.y + 0.68, q.z); const d = camera.position.distanceTo(a_); if (d > D) continue; a_.project(camera);
      const w = q === P.pos ? 0.5 : 0.75, h = q === P.pos ? 0.8 : 0.95; if (a_.z < 1 && Math.abs(a_.x - x) < w / (d * t * camera.aspect) && Math.abs(a_.y - y) < h / (d * t)) return true;
    }
    return false;
  }
  /** Can the player see it? */
  const seen = (p, near, far, edge) => inView(p, near, far, edge) && !behindUs(p);
  /** The roof over a point: where dust comes down from. */
  const roof = (x, y, z) => y + Math.min(4.2, X.clearTo(a_.set(x, y, z), b_.set(x, y + 6, z))) - 0.12;
  const hidden = (p, r = 26) => flat(p, P.pos) > r || !inView(p, 0, 999, 1.15);
  /** How far round from where she's looking she's going. */
  const turnOf = () => { const o = P.face - facing(); return Math.atan2(Math.sin(o), Math.cos(o)); };
  const facing = () => { camera.getWorldDirection(c_); return Math.atan2(c_.x, c_.z); };
  /** Somewhere on the ground in front of her eyes, from `near` to `far` paces. at(x, z) gives its height, or null. */
  function ahead(near, far, { spread = 0.42, up = 0.5, at = open, tries = 14, best = null, off = 0, low = false } = {}) { // low: the ground there has to be in sight too
    const f = facing(), on = X.speed > 2.5 && Math.abs(turnOf()) < 0.8 ? X.speed * 1.5 : 0; let got = null, top = -1e9; // running, she'd be by it before it had begun: so it's as much further on
    for (let i = 0; i < tries; i++) {
      const u = (any() * 2 - 1) * (spread - off), a = f + u + Math.sign(u) * off, d = some(near, far) + (i % 3 ? on : 0), x = P.pos.x + Math.sin(a) * d, z = P.pos.z + Math.cos(a) * d, y = at(x, z);
      if (y === null || !seen(s_.set(x, y + up, z), near * 0.8, far + on + 2, 0.86)) continue;
      const p = V(x, y, z); if (low && !seen(s_.set(x, y + 0.08, z), near * 0.8, far + on + 2, 0.86)) continue; if (!best) return p; const k = best(p); if (k > top) { top = k; got = p; }
    }
    s_.set(1, 1, 1); return got;
  }

  /** A point in the strip of sky she can see over the land: u radians off where she's looking, far paces away. k: 0 at the
   *  skyline, 1 at the top of the picture. The camera looks down at her, so that strip is low. */
  function inSky(u, far, k = 0.5) {
    camera.getWorldDirection(c_); const top = Math.max(0.1, (camera.fov * Math.PI) / 360 + Math.asin(clamp(c_.y, -1, 1))), a = Math.atan2(c_.x, c_.z) + u;
    return V(camera.position.x + Math.sin(a) * far, camera.position.y + Math.tan(Math.min(0.6, top * k)) * far, camera.position.z + Math.cos(a) * far);
  }

  // ---- birds: one instanced mesh. A bird steers for where it's going, beats harder going up, and folds to stand
  const BIRDS = 40, birds = [];
  const flock = (() => {
    const p = [], c = [], tri = (a, b, d, k) => { p.push(...a, ...b, ...d); for (let i = 0; i < 3; i++) c.push(k, k, k); };
    const N = [0, 0, 0.36], S = [0, 0.02, -0.3], U = [0, 0.09, 0.04], D = [0, -0.09, 0.04];
    for (const s of [-1, 1]) {
      const W = [s * 0.09, 0, 0.02]; tri(N, W, U, 1.05); tri(S, U, W, 1); tri(N, D, W, 0.75); tri(S, W, D, 0.75);
      const f = [s * 0.06, 0.02, 0.17], r = [s * 0.06, 0.02, -0.13], g = [s * 0.42, 0.17, 0.11], h = [s * 0.4, 0.17, -0.16], t = [s * 0.8, 0.26, -0.12];
      tri(f, g, r, 1); tri(g, h, r, 0.92); tri(g, t, h, 0.85);
    }
    tri([0, 0.02, -0.2], [-0.12, 0.02, -0.54], [0.12, 0.02, -0.54], 0.9);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.computeVertexNormals();
    const m = new THREE.InstancedMesh(g, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), BIRDS);
    m.setColorAt(0, hue_.set(0xffffff)); m.frustumCulled = false; m.visible = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); layer.add(m); return m;
  })();
  /** One bird. `aim(b, t)` puts where it's going in b.to; without one it stands. */
  function bird(x, y, z, o = {}) {
    if (birds.length >= BIRDS) birds.shift();
    const b = { p: V(x, y, z), v: V(0, 0, 0), to: V(x, y, z), yaw: any() * TAU, look: 0, pitch: 0, ph: any() * TAU, t: 0, wait: 0, size: 0.8, hue: ROOK, speed: 8, beat: 13, turn: 2.6, aim: null, glide: 0, gone: false, k: 1, ...o };
    birds.push(b); return b;
  }
  const letGo = (list) => { for (const b of list || []) if (b) b.gone = true; };
  function stepBirds(dt) {
    for (let i = birds.length - 1; i >= 0; i--) {
      const b = birds[i]; if (b.stay && !b.aim && flat(b.p, P.pos) > 46) b.gone = true; if (b.gone) { birds.splice(i, 1); continue; }
      if (b.wait > 0) { b.wait -= dt; continue; }
      b.t += dt;
      if (!b.aim) { b.v.set(0, 0, 0); b.pitch += (0 - b.pitch) * Math.min(1, dt * 6); if (any() < dt * 0.7) b.look = some(-0.7, 0.7); b.yaw += b.look * dt * 2; b.look *= 1 - dt * 3; continue; }
      b.aim(b, b.t, dt); if (!b.aim) continue;
      a_.subVectors(b.to, b.p); const L = a_.length() || 1; a_.multiplyScalar(b.speed / L); b.v.lerp(a_, 1 - Math.exp(-b.turn * dt)); b.p.addScaledVector(b.v, dt);
      if (Math.hypot(b.v.x, b.v.z) > 0.3) { const w = Math.atan2(b.v.x, b.v.z), d = Math.atan2(Math.sin(w - b.yaw), Math.cos(w - b.yaw)); b.yaw += d * Math.min(1, dt * 8); b.look = d; }
      b.pitch += (Math.atan2(-b.v.y, Math.hypot(b.v.x, b.v.z) + 1) - b.pitch) * Math.min(1, dt * 6);
      b.ph += dt * b.beat * (b.v.y > 0.5 ? 1.35 : 1) * (1 - 0.75 * b.glide);
    }
  }
  function drawBirds() {
    let n = 0;
    for (const b of birds) {
      if (b.gone || b.wait > 0 || b.k <= 0.01) continue;
      const near = b.aim ? clamp((camera.position.distanceTo(b.p) - 1.1 - 1.5 * b.size) / 1.4) : 1; if (near <= 0.01) continue; // one that comes by the lens isn't a great flat shape across the picture
      const up = !!b.aim, flap = up ? lerp(Math.sin(b.ph) * 1.5 + 0.35, 0.5 + Math.sin(b.ph) * 0.2, b.glide) : 0.8, k = b.size * b.k * near;
      m4.compose(b.p, q_.setFromEuler(e_.set(b.pitch, b.yaw, up ? clamp(-b.look * 0.9, -0.7, 0.7) : 0)), s_.set(up ? k * (1 - 0.18 * Math.abs(flap) * (1 - b.glide)) : k * 0.3, (Math.abs(flap) < 0.25 ? 0.25 * (Math.sign(flap) || 1) : flap) * k, k));
      flock.setMatrixAt(n, m4); flock.setColorAt(n++, hue_.set(b.hue));
    }
    s_.set(1, 1, 1); flock.count = n; flock.visible = n > 0; if (n) { flock.instanceMatrix.needsUpdate = true; flock.instanceColor.needsUpdate = true; }
  }

  // ---- lights: cards of light turned to the camera, seen through fog as a lamp is
  const LIGHTS = 72, lights = [];
  const lamp = (() => {
    const cv = document.createElement('canvas'); cv.width = cv.height = 32; const x = cv.getContext('2d'), g = x.createRadialGradient(16, 16, 0, 16, 16, 16);
    g.addColorStop(0, '#fff'); g.addColorStop(0.1, '#ddd'); g.addColorStop(0.22, '#6a6a6a'); g.addColorStop(0.5, '#242424'); g.addColorStop(1, '#000'); x.fillStyle = g; x.fillRect(0, 0, 32, 32);
    const m = new THREE.InstancedMesh(new THREE.PlaneGeometry(2, 2), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }), LIGHTS);
    m.setColorAt(0, hue_.set(0xffffff)); m.frustumCulled = false; m.visible = false; m.renderOrder = 7; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); layer.add(m); return m;
  })();
  /** A light: k is how bright it is, r how far its glow reaches. Dropped with `gone`. */
  const light = (x, y, z, r, hue) => { const l = { p: V(x, y, z), r, hue: new THREE.Color(hue), k: 0, gone: false }; if (lights.length < LIGHTS) lights.push(l); return l; };
  function drawLights() {
    let n = 0;
    for (let i = lights.length - 1; i >= 0; i--) {
      const l = lights[i]; if (l.gone) { lights.splice(i, 1); continue; } if (l.k < 0.01) continue;
      const d = camera.position.distanceTo(l.p); if (d > 170) continue;
      const r = l.r * (l.far ? Math.max(1, d / 34) : 1); // one meant to be seen from far off doesn't shrink to nothing at 240 lines
      // (one in a jar shines from in front of it, 12-26: from inside, the jar stood black in the middle of its own light)
      m4.compose(l.jar ? a_.subVectors(camera.position, l.p).setLength(Math.min(l.jar, d * 0.5)).add(l.p) : l.p, camera.quaternion, s_.set(r, r, 1)); lamp.setMatrixAt(n, m4); lamp.setColorAt(n++, hue_.copy(l.hue).multiplyScalar(l.k * clamp((d - 0.6) / 1.6)));
    }
    s_.set(1, 1, 1); lamp.count = n; lamp.visible = n > 0; if (n) { lamp.instanceMatrix.needsUpdate = true; lamp.instanceColor.needsUpdate = true; }
  }

  // ---- ripples, on water
  const RINGS = 18, rings = [];
  const pool = (() => {
    const m = new THREE.InstancedMesh(new THREE.RingGeometry(0.9, 1, 20, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }), RINGS);
    m.setColorAt(0, hue_.set(0xffffff)); m.frustumCulled = false; m.visible = false; m.renderOrder = 4; layer.add(m); return m;
  })();
  function ripple(x, z, r = 1.4, dur = 2.4, n = 2) { const y = lib.waterAt(x, z); if (y === null) return false; for (let i = 0; i < n; i++) if (rings.length < RINGS) rings.push({ x, y: y + 0.07, z, r: r * (1 - i * 0.25), t: -i * 0.4, dur }); return true; }
  // They grow old by the world's clock, and not by how many pictures have been made of them: a player stepping it a second at a time had nine of
  // them lying on the mill pool like whitewash (12-26). And a ripple's a thin light on the water, no brighter than the sky it gives back.
  const stepRings = (dt) => { for (let i = rings.length - 1; i >= 0; i--) if ((rings[i].t += dt) > rings[i].dur) rings.splice(i, 1); };
  function drawRings() {
    let n = 0; const sky_ = 0.36 * (1 - 0.55 * (sky.night || 0));
    for (const o of rings) {
      if (o.t < 0) continue;
      const k = o.t / o.dur, r = o.r * (0.12 + 0.88 * Math.sqrt(k)), f = (1 - k) * Math.min(1, k * 9) * sky_ * clamp(1.5 - Math.hypot(o.x - camera.position.x, o.z - camera.position.z) / 50);
      m4.makeScale(r, 1, r).setPosition(o.x, o.y, o.z); pool.setMatrixAt(n, m4); pool.setColorAt(n++, hue_.setRGB(0.8 * f, 0.92 * f, f));
    }
    pool.count = n; pool.visible = n > 0; if (n) { pool.instanceMatrix.needsUpdate = true; pool.instanceColor.needsUpdate = true; }
  }

  // ---- a beast, drawn while it's wanted and kept for the next time
  const rigs = new Map();
  function beast(key, kind, opts) {
    let b = rigs.get(key);
    if (!b) { b = { rig: makeBeast(kind, opts), s: { speed: 0, run: 0, act: { a: null } } }; rigs.set(key, b); layer.add(b.rig.root); }
    b.rig.root.visible = true; b.rig.root.scale.setScalar(b.rig.size || 1); b.at = (x, y, z, face) => { b.rig.root.position.set(x, y, z); if (face !== undefined) b.rig.root.rotation.y = face; };
    b.step = (dt, act = null, speed = 0) => { b.s.act.a = act; b.s.speed = speed; b.rig.pose(dt, b.s); };
    b.off = () => { b.rig.root.visible = false; }; return b;
  }
  /** Walk it a step toward x, z. True when it's there. */
  function walk(b, x, z, v, dt, act = null) {
    const r = b.rig.root, dx = x - r.position.x, dz = z - r.position.z, d = Math.hypot(dx, dz); if (d < 0.12) { b.step(dt, act, 0); return true; }
    const w = Math.atan2(dx, dz), t = Math.atan2(Math.sin(w - r.rotation.y), Math.cos(w - r.rotation.y)); r.rotation.y += t * Math.min(1, dt * 9);
    const s = Math.min(d, v * dt); r.position.x += (dx / d) * s; r.position.z += (dz / d) * s; r.position.y = floor(r.position.x, r.position.z, r.position.y) ?? r.position.y; b.step(dt, act, v); return false;
  }

  // ---- a small thing of its own, built when it's first wanted
  const things = new Map();
  function thing(key, draw) { let g = things.get(key); if (!g) { g = new THREE.Group(); const B = new Builder(); draw(B); for (const m of B.meshes()) g.add(m); things.set(key, g); layer.add(g); } g.visible = true; return g; }

  // ---- a piece of the land, taken out of its mesh so it can move. At load only, before anything has been drawn.
  function lift(list, lo, hi, pivot, ok) {
    const g = new THREE.Group(), box = new THREE.Box3(V(...lo), V(...hi)), p = V(...pivot);
    for (const mat of [].concat(list)) for (const mesh of lib.meshes) {
      if (mesh.material !== mat || !mesh.geometry.boundingBox?.intersectsBox(box)) continue;
      const at = mesh.geometry.attributes, pos = at.position, take = [];
      for (let i = 0; i < pos.count; i += 3) { let in_ = true; for (let j = i; in_ && j < i + 3; j++) { a_.fromBufferAttribute(pos, j); in_ = box.containsPoint(a_) && (!ok || ok(a_, mat)); } if (in_) take.push(i); }
      if (!take.length) continue;
      const out = new THREE.BufferGeometry();
      for (const name in at) { const s = at[name], arr = new s.array.constructor(take.length * 3 * s.itemSize); take.forEach((i, k) => arr.set(s.array.subarray(i * s.itemSize, (i + 3) * s.itemSize), k * 3 * s.itemSize)); out.setAttribute(name, new THREE.BufferAttribute(arr, s.itemSize, s.normalized)); }
      out.translate(-p.x, -p.y, -p.z);
      for (const i of take) for (let j = i + 1; j < i + 3; j++) pos.setXYZ(j, pos.getX(i), pos.getY(i), pos.getZ(i));
      pos.needsUpdate = true; g.add(new THREE.Mesh(out, mat));
    }
    if (!g.children.length) return null; // the land has changed: that moment has nothing to do
    g.position.copy(p); layer.add(g); return g;
  }

  // ================================================================ the land's own things that move
  // ---- the ringer's rope, tied back on the empty frame
  const rope = lift(mats.cloth, [22, 0.6, 11], [22.9, 4.4, 12.2], [22.5, 4.2, 11.7]);
  // ---- the mill's wheel. While Gnaw has the mill nobeast sees to it, and it stands. After, it turns.
  const HUB = V(-7.85, 0.4, 54.9), wheel = lift(mats.wood, [-8.76, -3.1, 51.3], [-6.9, 4, 58.5], [HUB.x, HUB.y, HUB.z]);
  // ---- three doors in the Long Hedge's bank: [x, height, width]
  const DOORS = [[25.2, 1.75, 1.2], [19.4, 1.5, 1], [30.8, 1.35, 0.95]].map(([x, h, w]) => {
    const y = lib.height(x, 40.5), leaf = lift(mats.wood, [x - w / 2 - 0.04, y - 0.3, 40.2], [x + w / 2 + 0.04, y + h + 0.1, 41.3], [x + w / 2, y, 40.98], (p) => { const u = p.x - x, v = p.y - y - (h - w / 2); return v < 0 ? true : Math.hypot(u, v) < w / 2 + 0.06; });
    return leaf && { x, y, h, w, leaf, open: 0, lit: null, room: null };
  }).filter(Boolean);
  // ---- the smocks on the line across the way from them
  const LINE = [[-2.2, 1], [-0.75, 0.8], [0.6, 1.05], [2, 0.75]].map(([u, s]) => lift(mats.cloth, [20.6 + u - 0.67 * s, 0.6, 31.2], [20.6 + u + 0.67 * s, 2.9, 31.8], [20.6 + u, 2.5, 31.4])).filter(Boolean);
  // ---- Tally's toll bar at the hill's foot: the pole, its red bands, the stone on its short end
  const bar = (() => {
    const f = Math.atan2(-6, -2.4), c = Math.cos(f), n = Math.sin(f), on = (p) => { const dx = p.x - 98, dz = p.z - 10.4; return [dx * c - dz * n, dx * n + dz * c]; }, y0 = lib.height(98, 10.4);
    const w = (u, v) => [98 + u * c + v * n, 10.4 - u * n + v * c], P0 = w(-2.1, 0.3);
    const g = lift([mats.wood, mats.cloth], [94, y0 + 0.8, 6], [102, y0 + 4.7, 15], [P0[0], y0 + 1.83, P0[1]], (p) => { const [u, v] = on(p), k = p.y - y0; return v > -0.12 && v < 0.72 && (u < -2.3 ? k > 0.9 && k < 1.8 : v > 0.14 && Math.abs(k - (1.55 + (u + 2.5) * 0.6875)) < 0.24); });
    return g && { g, axis: V(n, 0, c) };
  })();
  // ---- three apples, off three trees at the orchard's near side
  const APPLES = [[-82.7, 2.5, 67], [-89.2, 2.5, 64.9], [-75, 2.9, 66.1]].map(([x, y, z]) => lift(mats.flag, [x - 0.5, y - 0.45, z - 0.5], [x + 0.5, y + 0.45, z + 0.5], [x, y, z])).filter(Boolean).map((g) => ({ g, off: false }));

  // ---- the mill's two north windows, on the side she comes to it from: lit, as the west ones are
  const PANES = (() => {
    const y = lib.height(-13.2, 54.9), B = new Builder(), at = [[-15.6, 2.5], [-10.6, 2.5], [-13.2, 5.9]];
    for (const [x, h] of at) { B.box(mats.wood, x, y + h - 0.12, 50.86, 0.95, 1.1, 0.14, C(0x8a6a44), { solid: false }); B.box(mats.ember, x, y + h, 50.83, 0.7, 0.86, 0.14, C(0xf0b850), { solid: false }); B.box(mats.wood, x, y + h, 50.8, 0.07, 0.86, 0.14, C(0x6a4c2c), { solid: false }); B.box(mats.wood, x, y + h + 0.4, 50.8, 0.7, 0.07, 0.14, C(0x6a4c2c), { solid: false }); }
    const g = new THREE.Group(); for (const m of B.meshes()) g.add(m); layer.add(g);
    return at.map(([x, h]) => { const l = light(x, y + h + 0.4, 50.4, 2, 0xffb050); l.far = true; return l; });
  })();

  // ================================================================ lamps along the ways
  // A jar on a crook, with a rushlight in it. There's one more beast to put one out for each piece of Mercy that's come
  // home ([x, z, pieces]). They're lit at dusk, one and then another further on. Tally's are up the gallery to the
  // Granary, a pace and a half apart to the inch, and they go on and off by the count.
  const LAMPS = [[22.4, 38.9, 0], [16.2, 38.6, 1], [28.2, 38.4, 1], [9.6, 38.4, 2], [34.4, 38.2, 3], [2.6, 34.6, 2], [-6.4, 38.6, 1], [-10.4, 45.6, 4],
    [2.4, 24.6, 3], [-4.6, 21, 1], [-76.4, 54.2, 1], [-83.6, 55.2, 3], [-70.8, 58.2, 5], [109, 60.8, 2], [113.6, 61.6, 3], [105.6, 59, 5], [-152.6, 1.6, 4], [82, 10.6, 4]]
    .map(([x, z, need]) => ({ x, z, y: open(x, z) ?? floor(x, z, lib.height(x, z)), need, hue: RUSH })).filter((l) => l.y !== null);
  { const g = (k) => 4.85 + (k * 3) / 20.4 * 8.95; for (let k = 0; k < 7; k++) LAMPS.push({ x: 106.6, z: -27.1 - k * 3, y: g(k) - 0.55, need: 0, hue: COLD, tally: k + 1 }); }
  const posts = (() => {
    const B = new Builder(), o = { solid: false, n: 4 };
    B.limb(mats.wood, V(0, -0.2, 0), V(0.03, 1.55, 0), 0.05, 0.035, C(0x8a6a44), o); B.limb(mats.wood, V(0.03, 1.55, 0), V(0.34, 1.62, 0), 0.03, 0.02, C(0x8a6a44), o);
    B.box(mats.wood, 0.32, 1.22, 0, 0.17, 0.05, 0.17, C(0x5a4026), o); B.box(mats.wood, 0.32, 1.27, 0, 0.13, 0.2, 0.13, C(0xf0d8a0), o); B.box(mats.wood, 0.32, 1.47, 0, 0.17, 0.05, 0.17, C(0x5a4026), o);
    const src = B.meshes()[0], m = new THREE.InstancedMesh(src.geometry, src.material, LAMPS.length); m.frustumCulled = false; m.count = 0; layer.add(m); return m;
  })();
  for (const l of LAMPS) { l.glow = light(l.x + (l.tally ? -0.34 : 0.32), l.y + 1.37, l.z, l.tally ? 1.25 : 0.85, l.hue); l.glow.jar = 0.24; if (l.tally) l.glow.far = true; l.up = false; l.on = 0; l.k = 0; }
  let wasDark = null, wasHis = false, lampT = 0, dirty = true;
  function stepLamps(dt, c) {
    const lit = c.dark && !c.siege, his = c.dark || c.siege; // (his row's lit as long as he's up there waiting for her, whatever the hour)
    if ((lampT -= dt) <= 0) {
      lampT = 0.5;
      for (const l of LAMPS) { const up = l.tally ? !c.down.has('tally') : c.home >= l.need && !c.siege; if (up !== l.up && (wasDark === null || hidden(a_.set(l.x, l.y + 1, l.z).clone(), 30))) { l.up = up; dirty = true; } }
      if (wasDark === null) { wasDark = lit; wasHis = his; for (const l of LAMPS) { l.on = +(l.tally ? his : lit); l.k = l.on && l.up ? 1 : 0; } } // the first look after a load: they were lit an hour ago, so nothing's heard
      else if (lit !== wasDark) {
        const near = LAMPS.filter((l) => !l.tally).sort((a, b) => Math.hypot(a.x - P.pos.x, a.z - P.pos.z) - Math.hypot(b.x - P.pos.x, b.z - P.pos.z));
        near.forEach((l, i) => { l.when = time + 3 + i * 2.6 + any() * 1.2; l.want = lit; });
        wasDark = lit;
      }
      if (his !== wasHis) { wasHis = his; for (const l of LAMPS) if (l.tally) { l.when = time + l.tally * 0.9; l.want = his; } }
    }
    if (lampT > 0.48) posts.visible = LAMPS.some((l) => l.up && Math.hypot(l.x - P.pos.x, l.z - P.pos.z) < 85);
    for (const l of LAMPS) {
      if (l.when !== undefined && time >= l.when) { l.when = undefined; if (l.on !== +l.want) { l.on = +l.want; const p = l.glow.p; if (l.up && flat(p, P.pos) < (l.tally ? 60 : 30)) cue(l.tally ? 'tick' : l.on ? 'strikelight' : 'tick', { far: 1 }, p); } }
      const want = l.on && l.up ? 1 : 0; if (l.k !== want) l.k = l.tally ? want : want > l.k ? Math.min(want, l.k + dt * 1.4) : Math.max(want, l.k - dt * 3);
      l.glow.k = l.k ? l.k * (l.tally ? 1 : 0.8 + 0.1 * Math.sin(time * 7 + l.x) + 0.06 * Math.sin(time * 17 + l.z)) : 0;
    }
    if (dirty) { dirty = false; let n = 0; for (const l of LAMPS) if (l.up) { m4.makeRotationY(l.tally ? Math.PI : l.x).setPosition(l.x, l.y, l.z); if (!l.tally) l.glow.p.set(l.x + Math.cos(l.x) * 0.32, l.y + 1.37, l.z - Math.sin(l.x) * 0.32); posts.setMatrixAt(n++, m4); } posts.count = n; posts.instanceMatrix.needsUpdate = true; }
  }

  // ================================================================ how things stand
  const facts = () => X.sys.people?.facts?.() || { down: new Set(), burnt: [], home: 0, has: () => false };
  const c = { place: LIBRARY };
  function look() {
    const f = facts(), w = sky.weather || {}, W = w.wind || {};
    c.place = G.at(); c.f = f; c.home = f.home; c.down = f.down; c.dark = (sky.night || 0) > 0.38; c.hour = sky.hour; c.dusk = c.hour > 16 && (sky.altitude ?? 30) < 8;
    c.season = f.season; c.rain = w.rain || 0; c.snow = w.snow || 0; c.wind = W.v ?? 0.6; c.siege = f.cast && !f.rung && !f.down.has('tally'); c.burnt = f.burnt.includes(c.place) || c.place === 'place/burning';
    const p = c.place.slice(6); c.under = /^(stacks|underhedge|barrowhalls|delvings|culvert|springhead)$/.test(p); c.in = c.under || /^(pollard|barnloft|granary)$/.test(p) || lib.indoors(P.pos);
    const wk = X.sys.hearths?.week; c.week = wk?.n || 1; c.year = Math.floor((body.s.weeks || 0) / 52);
    c.out = !c.in; c.green = c.out && !c.burnt && !/^(ridge|holloway|ashbridge|tower|heron|carr)$/.test(p); c.day = !c.dark && c.rain < 0.3; return c;
  }
  const stands = (place) => { const who = GROUND[place]; return !!who && !facts().down.has(who) && G.one(`captain/${who}`, 'state') === 'standing'; };
  function hisGround() { for (const place in GROUND) { const a = lib.arenas[place]; if (a && Math.hypot(P.pos.x - a.center.x, P.pos.z - a.center.z) < a.r + 5 && Math.abs(P.pos.y - a.center.y) < 7 && stands(place)) return true; } return false; }
  /** One of a crew has caught sight of her, or is after her. It isn't the time. */
  const roused = () => { for (const b of X.crews?.beasts?.values?.() || []) if (b.loyal && b.g?.visible && (b.aware > 0.3 || b.mode === 'chase' || b.mode === 'fight') && flat(b.pos, P.pos) < 26) return true; return false; };
  const busy = () => ui.modal || X.paused || !!X.view || X.hushed || (X.fade || 0) > 0.05 || body.s.life <= 0 || P.mode !== 'walk' || X.sys.combat?.inFight || X.sys.combat?.busy || hisGround() || roused();

  // ================================================================ kinds of thing, used in more than one place
  /** Birds up off the ground, or out of the trees, all at once: round, and down again or away. */
  function upAll(from, { hue = ROOK, size = 0.8, speed = 8, round = 9, high = 8, secs = 13, away = false, beat = 13, calls = null, spread = 0.7 } = {}) {
    const mid = from.reduce((s, p) => s.add(p), V(0, 0, 0)).multiplyScalar(1 / from.length), f = facing(), way = V(Math.sin(f), 0, Math.cos(f));
    const list = from.map((p, i) => bird(p.x, p.y, p.z, { hue, size: size * some(0.9, 1.1), speed: speed * some(0.9, 1.12), beat, home: p.clone(), wait: 0.05 + any() * spread, a: any() * TAU, r: round * some(0.5, 1.2), h: high * some(0.7, 1.3), dir: i % 5 ? 1 : -1, aim(b, t) {
      if (away && t > secs * 0.35) { b.to.copy(b.p).addScaledVector(way, 20).setY(b.p.y + 5); b.k = clamp((secs - t) / 2); if (t > secs) b.gone = true; return; }
      if (!away && t > secs - 5 + b.a * 0.3) { b.to.copy(b.home); b.glide = clamp((t - secs + 5) * 0.5, 0, 0.7); if (b.p.distanceTo(b.home) < 0.7) { b.p.copy(b.home); b.aim = null; b.glide = 0; if (b.sink) b.gone = true; } else b.speed = Math.max(2.5, Math.min(speed, b.p.distanceTo(b.home) * 1.2)); return; }
      b.a += dt_ * b.dir * (speed / b.r) * 0.8; b.to.set(mid.x + Math.cos(b.a) * b.r, mid.y + b.h * sm(t / 2.2) + Math.sin(t + i) * 0.8, mid.z + Math.sin(b.a) * b.r);
    } }));
    if (calls) for (let k = 0; k < calls; k++) list[k % list.length].call = 0.2 + k * 0.5 + any() * 0.5;
    return list;
  }
  let dt_ = 0;
  /** A bird of a story's: it goes over her head the way it's going, and is gone in the fog. */
  function over(to, n, { hue = ROOK, size = 0.8, speed = 7.5, high = 2.8, beat = 11, glide = 0, wide = 5 } = {}) { // low: the camera looks down, and there's little sky in it
    const d = Math.atan2(to.x - P.pos.x, to.z - P.pos.z), sx = Math.sin(d), cz = Math.cos(d), lens = (camera.position.x - P.pos.x) * cz - (camera.position.z - P.pos.z) * sx, room = (2.4 + 1.3 * size) * clamp(camera.aspect / 1.5, 0.5, 1); // they go by to one side of the lens, never into it
    const side = Math.abs(lens) > 0.6 ? -Math.sign(lens) : any() < 0.5 ? 1 : -1;
    return Array.from({ length: n }, (_, i) => { const off = lens + side * (room + some(0, wide)), back = 6 + i * 1.1 + any() * 1.5, x = P.pos.x - sx * back + cz * off, z = P.pos.z - cz * back - sx * off;
      return bird(x, P.pos.y + high + any() * 1.4, z, { hue, size: size * some(0.92, 1.08), speed: speed * some(0.95, 1.05), beat, glide, yaw: d, turn: 1.4, v: V(sx * speed, 0, cz * speed), aim(b, t) { b.to.set(b.p.x + sx * 12 + Math.sin(t * 1.3 + i) * 1.5, Math.max(b.y0 + Math.sin(t * 0.9 + i) * 0.4, lib.height(b.p.x + sx * 5, b.p.z + cz * 5) + 2.2), b.p.z + cz * 12); b.k = clamp(11 - t); if (t > 11 || flat(b.p, to) < 6) b.gone = true; }, y0: P.pos.y + high + any() * 1.4 }); });
  }
  /** Dust or grain running down from p, a thread of it. */
  const trickle = (p, hue, n = 1, o = {}) => bits(p, n, hue, { speed: 0.3, size: 0.085, life: 0.9, g: 6, up: 0.05, drag: 0.4, ...o });
  /** Water somewhere she can see. */
  function water(near = 5, far = 24) { return ahead(near, far, { spread: 0.6, tries: 22, up: 0.05, at: (x, z) => lib.waterAt(x, z) }); }
  const grass = (n, r, p) => Array.from({ length: n }, () => { for (let i = 0; i < 6; i++) { const a = any() * TAU, d = Math.sqrt(any()) * r, x = p.x + Math.cos(a) * d, z = p.z + Math.sin(a) * d, y = open(x, z); if (y !== null) return V(x, y + 0.12, z); } return null; }).filter(Boolean);

  // ---- a door in the bank. It's set ajar while she isn't looking, and shut when she's near
  const ajar = (d, k) => {
    d.open = k; d.leaf.rotation.y = -1.15 * k;
    if (!d.lit) d.lit = light(d.x + 0.1, d.y + d.h * 0.5, 40.35, 1.25, 0xff9a3a); // (what's in there is the land's: their front room, with the fire lit)
    d.lit.k = k * 0.75;
  };
  function doorShuts(c_x, d = DOORS.find((q) => q.open > 0.5 && seen(V(q.x, q.y + 0.8, 40.4), 3.5, 17))) {
    if (!d) return null; let shut = false; const p = V(d.x, d.y + 0.8, 40.6), was = d.open;
    return { secs: 5, at: p, step(t) { const k = clamp((t - 1.1) / 1.5); ajar(d, was * (1 - k * k * (1.3 - 0.3 * k))); if (t > 1 && !this.c) { this.c = 1; cue('hinge', {}, p); } if (k >= 1 && !shut) { shut = true; cue('latch', {}, p); } }, end() { ajar(d, 0); } };
  }

  // ================================================================ FIRST: one for every place, the first time she comes
  // go(c) looks for where it could happen now and returns how it goes, { secs, step(t, dt), end(), at, need }, or null for
  // not yet. `at` is where to look for it while it lasts: a point, or a function giving one (null: nothing to see yet) or
  // true. A first counts as had only if the player had it in sight for `need` seconds and it wasn't spoiled by a fight;
  // otherwise it's still to come. One without `at` is heard. `key` is what it's the first of, if that isn't the place.
  const M = [];
  const first = (id, place, go, when, key = place) => M.push({ id, place: `place/${place}`, first: true, go, when, key: `seen/place/${key}` });
  const after = (id, places, go, when, much = 1) => M.push({ id, place: places, go, when, much });

  // ================================================================ FEASTS: one small thing each, in its week
  // finds.js has the calendar she reads; the weeks are the sky's wheel (sky.js, STARTS). They're first things, so one she
  // didn't see comes again, as long as it's the week; and next year is another year.
  const feast = (id, places, season, from, to, go, when) => M.push({ id: `feast/${id}`, place: [].concat(places).map((p) => `place/${p}`), first: true, go(c) { if (time < (this.next || 0)) return null; this.next = time + 1.4; return go(c); }, when: (c) => c.season === season && c.week >= from && c.week <= to && !c.siege && (!when || when(c)), get key() { return `feast/${id}/${c.year}`; } });
  /** The line across in front of her eyes, clear all the way: [start, end], or null. */
  function across(near, far, long, { at = open, tries = 12 } = {}) {
    for (let i = 0; i < tries; i++) {
      const p = ahead(near, far, { spread: 0.3, up: 0.7, tries: 2, at }); if (!p) continue; const s = any() < 0.5 ? 1 : -1, w = facing() + s * (1.57 + some(-0.35, 0.35)), at_ = (k) => [p.x + Math.sin(w) * k, p.z + Math.cos(w) * k]; let ok = true;
      for (let k = -long; ok && k <= long; k += 1.5) ok = at(...at_(k)) !== null; if (!ok) continue;
      const [ax, az] = at_(-long), [bx, bz] = at_(long); return [V(ax, at(ax, az) ?? 0, az), V(bx, at(bx, bz) ?? 0, bz)];
    }
    return null;
  }

  // The First Fire, at the end of winter, the Delvers': she's sitting by a fire. A mole comes in out of the dark with a coal in a
  // pot, tips it on, and the fire gets up. It goes off with the pot under its arm.
  const firstFire = () => {
    const H = X.sys.hearths, h = H?.list.find((q) => q.lit && flat(H.seat(q.place), P.pos) < 4), home = h?.place === LIBRARY, seat = h && H.seat(h.place); if (!h) return null;
    const F = home ? V(lib.hearth.x, 0.55, lib.hearth.z - 0.5) : h.pos.clone().setY(h.pos.y + 0.4), cx = F.x - camera.position.x, cz = F.z - camera.position.z, L = Math.hypot(cx, cz) || 1, rx = -cz / L, rz = cx / L; // rx, rz: across the picture
    let from = null, to = null; const own = (seat.x - F.x) * rx + (seat.z - F.z) * rz > 0 ? 1 : -1; // whichever side she isn't
    if (home) { to = V(lib.hearth.x - 0.05, 0, lib.hearth.z - 1.3); from = V(lib.hearth.x + 3.8, 0, lib.hall.z0 + 0.6); } // in at the front, and past the end of the table
    else for (const [s, a, b] of [[-own, 1.05, -0.55], [-own, 1.2, 0.5], [own, 1.2, -0.9]]) { const x = F.x + rx * a * s + (cx / L) * b, z = F.z + rz * a * s + (cz / L) * b, x2 = F.x + rx * 6 * s + (cx / L) * b, z2 = F.z + rz * 6 * s + (cz / L) * b, y = floor(x, z, F.y), y2 = floor(x2, z2, F.y); if (y === null || y2 === null || Math.abs(y - y2) > 1.4 || Math.hypot(x - P.pos.x, z - P.pos.z) < 0.9 || X.solidBetween(a_.set(x, y + 0.9, z), b_.set(x2, y2 + 0.9, z2))) continue; to = V(x, y, z); from = V(x2, y2, z2); break; }
    if (!to) return null;
    const b = beast('feast/mole', 'mole', { size: 1.08, cloth: 0xb03a24, apron: 0xe8d8b0, held: ['bowl'] }), l = light(from.x, from.y + 0.7, from.z, 0.9, 0xff7a2a), r = b.rig.root; b.rig.held = 'bowl'; b.at(from.x, from.y, from.z, Math.atan2(to.x - from.x, to.z - from.z)); let n = 0, w = 0, done = 0;
    return { secs: 24, at: r.position, need: 3, step(t, dt) {
      if (n === 0) { if (walk(b, to.x, to.z, 1.25, dt)) { n = 1; w = 0; } }
      else if (n === 1) { w += dt; r.rotation.y += Math.atan2(Math.sin(Math.atan2(F.x - r.position.x, F.z - r.position.z) - r.rotation.y), Math.cos(Math.atan2(F.x - r.position.x, F.z - r.position.z) - r.rotation.y)) * Math.min(1, dt * 6); b.step(dt, w > 0.5 && w < 2 ? 'offer' : null); if (w > 1.3 && !this.a) { this.a = 1; H.stoke?.(2.4); l.gone = true; cue('strikelight', {}, F); cue('settle', {}, F); for (let i = 0; i < 26; i++) bits(a_.set(F.x + some(-0.25, 0.25), F.y + 0.3, F.z + some(-0.15, 0.15)), 1, any() < 0.5 ? 0xffb040 : 0xff8428, { speed: 1.5, size: 0.06, life: 1.7, g: -1.4, up: 2.6, drag: 0.2 }); } if (w > 4.2) n = 2; }
      else if (n === 2 && walk(b, from.x, from.z, 1.25, dt)) { b.off(); n = 3; }
      if (n < 1 || !this.a) l.p.set(r.position.x + Math.sin(r.rotation.y) * 0.32, r.position.y + 0.62, r.position.z + Math.cos(r.rotation.y) * 0.32), l.k = 0.8 + 0.2 * Math.sin(time * 9);
      void done;
    }, end() { b.off(); l.gone = true; } };
  };
  feast('firstfire', ['library', 'fields', 'lammas', 'coppice', 'hillfoot', 'carr', 'delvings', 'barrows', 'springhead'], 'winter', 11, 13, firstFire);

  // The Waking, the Sleepers': the leaves heave, and it's a dormouse. And there. And there. Each has a stretch, and goes off to see what's for breakfast.
  feast('waking', 'coppice', 'spring', 1, 3, () => {
    const p = []; for (let i = 0; i < 40 && p.length < 4; i++) { const q = ahead(5, 11, { spread: 0.45, up: 0.5, tries: 1 }); if (q && !p.some((o) => flat(o, q) < 1.3)) p.push(q); } if (p.length < 3) return null; const go = lib.spots?.['folk/sleepers']?.pos || p[0];
    const l = p.map((q, i) => { const b = beast(`feast/wake${i}`, 'dormouse', { size: some(0.82, 1), cloth: [0xc87a20, 0xf0c860, 0xa86a28, 0x8a6a3a][i] }); b.at(q.x, q.y - 1.2, q.z, facing() + Math.PI + some(-0.6, 0.6)); b.off(); return { b, q, up: 0.8 + i * 1.7 }; });
    return { secs: 17, at: V(p[0].x, p[0].y + 0.5, p[0].z), need: 2.5, step(t, dt) { for (const o of l) {
      const k = t - o.up, r = o.b.rig.root; if (k < 0) continue; if (!o.a) { o.a = 1; r.visible = true; cue('rustle', {}, o.q); bits(a_.set(o.q.x, o.q.y + 0.2, o.q.z), 7, 0xb8803a, { speed: 1.3, size: 0.08, life: 0.7 }); }
      if (k < 5.6) { const e = sm(k / 0.9), st = swell(k - 1.5, 2.6, 0.35); r.position.y = o.q.y - (1 - e) * 0.9; o.b.step(dt, null); if (k > 1.5 && k < 4.1) { const j = o.b.rig.j; j.armL.rotation.x -= 2.4 * st; j.armR.rotation.x -= 2.4 * st; j.head.rotation.x -= 0.5 * st; if (j.jaw) j.jaw.rotation.x = 0.5 * st; } }
      else walk(o.b, go.x, go.z, 1.5, dt);
    } }, end() { for (const o of l) o.b.off(); } };
  });

  // Jack-in-the-Green, the Hedge folk's: a bush goes by. It has feet, and two of them are dancing after it.
  feast('jack', ['hedge', 'library'], 'summer', 1, 3, () => {
    const w = across(6, 13, 7); if (!w) return null; const [a, z] = w, b = beast('feast/jack', 'mouse', { size: 1.1, cloth: 0x3f8f3a }), two = [beast('feast/dance0', 'mouse', { size: 0.9, cloth: 0xf0e8d0, smock: 0xe8dcb8, straw: true }), beast('feast/dance1', 'vole', { size: 0.92, cloth: 0x3a9a40, scarf: 0xd8482a })];
    const g = thing('jack', (B) => { for (let i = 0; i < 4; i++) B.lump(mats.leaf, 0, 0.5 + i * 0.42, 0, 0.72 - i * 0.15, 0.4, 0.72 - i * 0.15, C([0x4f9a3a, 0x67ac40, 0x4a8a38, 0x86bc4a][i]), { n: 7, rings: 2 }); for (let i = 0; i < 9; i++) { const t = i * 2.4, y = 0.45 + i * 0.16, q = 0.72 - y * 0.27; B.lump(mats.cloth, Math.cos(t) * q, y, Math.sin(t) * q, 0.09, 0.09, 0.09, C([0xf4f0e0, 0xf0c040, 0xe86a7a][i % 3]), { n: 5, rings: 1 }); } });
    const f = Math.atan2(z.x - a.x, z.z - a.z); b.at(a.x, a.y, a.z, f); two.forEach((o, i) => o.at(a.x - Math.sin(f) * (1.5 + i), a.y, a.z - Math.cos(f) * (1.5 + i), f)); let paces = 0;
    return { secs: 15, at: g.position, need: 2.5, step(t, dt) { const end = walk(b, z.x, z.z, 1.15, dt), r = b.rig.root.position; g.position.set(r.x, r.y + 0.1 + Math.abs(Math.sin(t * 5)) * 0.1, r.z); g.rotation.y = Math.sin(t * 1.3) * 1.6 + t * 0.8; g.visible = !end; if (end) b.off();
      two.forEach((o, i) => { const q = o.rig.root, u = t * 2.2 + i * 2.6, x = r.x - Math.sin(f) * (1.5 + i * 0.9) + Math.cos(f) * Math.sin(u) * 0.5, y = r.z - Math.cos(f) * (1.5 + i * 0.9) - Math.sin(f) * Math.sin(u) * 0.5; walk(o, x, y, 2, dt); q.position.y += Math.abs(Math.sin(t * 6 + i)) * 0.14; if (end) o.off(); });
      if (!end && t > paces * 0.62) { paces++; cue(paces % 4 === 1 ? 'drumfeet' : 'tread', { n: 1, v: 1 }, r); } }, end() { b.off(); g.visible = false; for (const o of two) o.off(); } };
  });

  // Rush-bearing, the Carr folk's: two of them with a bundle on their shoulders as long as the pair of them, and a green trail after it.
  // (Up to the Library only once she has rung: till then, by their own telling, it's a thing they used to do.) If Brackwater's
  // home, he walks in front, and sings. And it waits for her to be there: any week that summer, from midsummer on.
  const bundle = () => thing('rushes', (B) => { for (let i = 0; i < 9; i++) { const u = (i % 3 - 1) * 0.12, v = Math.floor(i / 3) * 0.11 - 0.1; B.limb(mats.grass, V(u, v, -1.7 + noise2(i) * 0.3), V(u * 1.5, v, 1.7 + noise2(i + 9) * 0.35), 0.075, 0.03, C([0x8aa850, 0xa8b85c, 0x6f9440][i % 3]), { n: 4 }); } for (const u of [-0.7, 0.7]) B.box(mats.cloth, 0, -0.16, u, 0.44, 0.36, 0.09, C(0xc83a3a), { solid: false }); });
  const bearers = () => [['feast/bear0', { size: 1.02, cloth: 0x2a6ac8, straw: true }], ['feast/bear1', { size: 1, cloth: 0x1f4a90, band: 0xd83a4a }]].map(([k, o]) => beast(k, 'vole', o));
  /** Him, to walk with. The one at the table (captains.js) isn't in two places while he does. */
  function singer() {
    const k = X.sys.captains?.all?.get('brackwater'), con = X.sys.companions?.all?.get('captain/brackwater')?.mode; if (!k || G.at('captain/brackwater') !== LIBRARY || con === 'with' || con === 'after') return null; // walking with her already
    if (!rigs.has('feast/brack')) { const d = k.m.def, r = d.rig(X, d); if (d.size && r.size === 1) r.resize?.(d.size); if (r.held) r.show?.(r.held, false); rigs.set('feast/brack', { rig: r, s: { speed: 0, run: 0, act: { a: null } } }); layer.add(r.root); }
    // (his seat's at the long table; or he's on the stool the Carr folk put out, and has come up with them)
    const b = beast('feast/brack'), was = k.restAt === LIBRARY && flat(k.restPos, SILL) < 20 ? k.restPos : null; let next = 1.2;
    b.seat = was && V(was.x, was.y, was.z); b.away = () => { if (k.restAt === LIBRARY) k.restAt = 'gone'; if (k.rest) k.rest.root.visible = false; }; b.back = () => { b.off(); if (k.restAt === 'gone') { k.restAt = LIBRARY; X.sys.captains.sync?.(); } };
    b.sing = (t) => { if (t > next) { next = t + 11.5; cue('badsong', {}, b.rig.root.position); } b.s.look = Math.sin(t * 0.9) * 0.4; }; return b;
  }
  const carry = (g, l, t, f) => { const [p, q] = l.map((b) => b.rig.root.position); for (const b of l) { b.rig.j.armR.rotation.x = -2.5; b.rig.j.foreR.rotation.x = -0.5; } g.position.set((p.x + q.x) / 2, (p.y + q.y) / 2 + 1.12 + Math.sin(t * 7) * 0.02, (p.z + q.z) / 2); g.rotation.set(0, f ?? Math.atan2(p.x - q.x, p.z - q.z), 0); };
  const shed = (o, t, q) => { if (t > (o.bit || 0)) { o.bit = t + 0.35; bits(a_.copy(q).setY(q.y + 0.9), 2, 0x9ab84e, { speed: 0.4, size: 0.09, life: 1.6, g: 3, up: 0.1, drag: 0.5 }); if (!o.a || t > o.a + 4) { o.a = t; cue('rustle', {}, q); } } };
  const HALL = lib.hall, SILL = V((HALL.x0 + HALL.x1) / 2, 0, HALL.z0); // the hall's own door
  // The ways up to it: by the south gate, or by the west, and round the end of the long table
  const UP = [[[-1.4, 25.6], [-2.8, 21], [-5.6, 17.6], [-5.7, 12.9], [SILL.x + 1, 12.7], [SILL.x, SILL.z + 1.9]], [[-31, 1.5], [-25.4, 4.5], [-23, 9], [-21.6, 12.6], [SILL.x - 1, 12.7], [SILL.x, SILL.z + 1.9]]];
  let strewn = null; // the floor, under a summer's worth of them: one mesh, laid from the door in
  function strew(k) {
    if (!strewn) {
      if (!(k > 0)) return; const p = [], col = [], n = 640, l = Array.from({ length: n }, () => [some(HALL.x0 + 0.7, HALL.x1 - 0.7), some(HALL.z0 + 0.4, HALL.z1 - 0.9)]).filter(([x, z]) => Math.hypot(x - lib.hearth.x, z - lib.hearth.z) > 1.5 && (floor(x, z, 0.3) ?? 1) < 0.12).sort((a, b) => Math.hypot(a[0] - SILL.x, a[1] - SILL.z) - Math.hypot(b[0] - SILL.x, b[1] - SILL.z)), h = new THREE.Color();
      l.forEach(([x, z], i) => { const a = some(-0.9, 0.9), r = some(0.35, 0.62), y = (floor(x, z, 0.3) ?? 0) + 0.02 + (i % 7) * 0.004, sx = Math.sin(a) * r, cz = Math.cos(a) * r, wx = Math.cos(a) * 0.035, wz = -Math.sin(a) * 0.035, q = [[x - sx - wx, z - cz - wz], [x + sx - wx * 0.3, z + cz - wz * 0.3], [x + sx + wx * 0.3, z + cz + wz * 0.3], [x - sx + wx, z - cz + wz]]; h.set([0x8aa850, 0xa8b85c, 0x6f9440, 0xb8b868][i % 4]); for (const j of [0, 1, 2, 0, 2, 3]) { p.push(q[j][0], y, q[j][1]); col.push(h.r, h.g, h.b); } });
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(p.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      strewn = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })); layer.add(strewn);
    }
    strewn.visible = k > 0; strewn.geometry.setDrawRange(0, Math.floor((strewn.geometry.attributes.position.count / 6) * Math.min(1, k)) * 6);
  }
  const laid = () => c.f.feast || (c.season === 'summer' && body.flag('feast/strewn') === c.year + 1); // (and at Mercy's supper, whenever that is: the Carr folk say they've brought them in)
  function bearing() { // in at the hall's door with it, and out again with nothing
    if (flat(P.pos, SILL) > 36) return null; const pts = UP.find(([a]) => hidden(V(a[0], 1, a[1]), 34) && flat(P.pos, { x: a[0], z: a[1] }) > 7); if (!pts) return null;
    const run = [0]; for (let i = 1; i < pts.length; i++) run.push(run[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); const end = run.at(-1);
    const on = (s) => { s = clamp(s, 0, end); let i = 1; while (i < run.length - 1 && run[i] < s) i++; const k = (s - run[i - 1]) / (run[i] - run[i - 1]), [ax, az] = pts[i - 1], [bx, bz] = pts[i]; return [lerp(ax, bx, k), lerp(az, bz, k)]; };
    const l = bearers(), g = bundle(), he = singer(), f = Math.atan2(pts[1][0] - pts[0][0], pts[1][1] - pts[0][1]), put = (b) => b?.at(pts[0][0], floor(pts[0][0], pts[0][1], 0.4) ?? 0, pts[0][1], f); l.forEach(put); put(he); g.visible = false; const gap = he ? 3 : 0, by = [SILL.x + 2.3, 12.75]; let s = 0, n = 0, w = 0;
    const lay = () => body.flag('feast/strewn', c.year + 1);
    return { secs: 90, at: () => (n < 2 ? (he && n === 0 ? he.rig.root.position : g.position) : null), need: 3, step(t, dt) {
      he?.away();
      if (n === 0) {
        s += dt * 1.2; if (he) { const [x, z] = s < end - 4.2 ? on(s) : by; walk(he, x, z, 1.4, dt); he.sing(t); }
        l.forEach((b, i) => { b.rig.root.visible = s > gap + i * 2.1; if (b.rig.root.visible) walk(b, ...on(s - gap - i * 2.1), 1.35, dt); }); g.visible = l[1].rig.root.visible; carry(g, l, t); if (g.visible) shed(this, t, l[1].rig.root.position);
        if (s - gap > end) { n = 1; g.visible = false; lay(); cue('rustle', {}, l[0].rig.root.position); }
      } else if (n === 1) { // down with it, and about the floor with their paws full
        w += dt; strew(w / 5.5); const [p, q] = l; walk(p, SILL.x + 2.6 + Math.sin(w) * 1.2, SILL.z + 2 + w * 0.6, 1.3, dt, 'work'); walk(q, SILL.x + 0.6 - Math.sin(w * 1.3), SILL.z + 1.6 + w * 0.55, 1.2, dt, 'work'); if (he) { walk(he, ...by, 1, dt); he.sing(t); }
        if (w > (this.r || 0)) { this.r = w + 0.9; cue('rustle', {}, p.rig.root.position); bits(a_.copy(q.rig.root.position).setY(q.rig.root.position.y + 0.6), 5, 0x9ab84e, { speed: 1.1, size: 0.09, life: 0.9, g: 4, up: 0.8, drag: 0.4 }); }
        if (w > 5.5) { n = 2; s = end; }
      } else { // and off home again. He goes and sits down, if it's here he sits
        s -= dt * 1.35; l.forEach((b, i) => walk(b, ...on(s + i * 1.3), 1.5, dt)); if (he && !he.sat) { he.s.look = undefined; const [x, z] = he.seat ? [he.seat.x, he.seat.z] : on(s - 1.2); if (walk(he, x, z, 1.3, dt) && he.seat) { he.sat = true; he.back(); } }
        if (s < end - 6 && (he && !he.sat ? [...l, he] : l).every((b) => (s < -1.5 && b !== he) || hidden(b.rig.root.position, 40))) this.secs = 0;
      }
    }, end() { g.visible = false; for (const b of l) b.off(); if (he && !he.sat) he.back(); if (laid()) strew(1); } };
  }
  feast('rushes', ['library', 'carr', 'hedge'], 'summer', 4, 13, () => {
    if (c.place === LIBRARY) return bearing();
    const w = c.place === 'place/carr' ? across(5, 14, 5, { at: paddle }) : across(6, 14, 7); if (!w) return null; const [a, z] = w, f = Math.atan2(z.x - a.x, z.z - a.z), l = bearers(), g = bundle(), he = c.f.rung ? singer() : null;
    l.forEach((b, i) => b.at(a.x - Math.sin(f) * i * 2.1, a.y, a.z - Math.cos(f) * i * 2.1, f)); he?.at(a.x + Math.sin(f) * 2.6, a.y, a.z + Math.cos(f) * 2.6, f); if (c.f.rung) body.flag('feast/strewn', c.year + 1); // it's for the hall's floor, and there it'll be when she's home
    return { secs: 15, at: g.position, need: 2.5, step(t, dt) { const [p, q] = l.map((b) => b.rig.root.position), end = walk(l[0], z.x, z.z, 1.2, dt); if (!end) walk(l[1], p.x - Math.sin(f) * 2.1, p.z - Math.cos(f) * 2.1, 1.25, dt); if (he) { he.away(); he.sing(t); if (!end) walk(he, p.x + Math.sin(f) * 2.6, p.z + Math.cos(f) * 2.6, 1.3, dt); }
      carry(g, l, t, f); if (end) { g.visible = false; for (const b of l) b.off(); he?.off(); } else shed(this, t, q); }, end() { g.visible = false; for (const b of l) b.off(); he?.back(); } };
  }, (c) => c.f.rung || (c.place === 'place/carr' && c.week <= 7));

  // The Long Run, the Hares': seven of them, one after another, from one edge of the land to the other, and none of them looks round.
  feast('longrun', ['fields', 'barrows', 'lammas', 'rookery'], 'summer', 10, 13, () => {
    const w = across(7, 14, 10); if (!w) return null; const [a, z] = w, l = Array.from({ length: 7 }, (_, i) => ({ b: beast(`feast/run${i}`, 'hare', { size: some(0.9, 1.08), fur: [0xb09070, 0xa89078, 0xc8a070][i % 3], cloth: 0xf4f4ee, sash: [0xd83a3a, 0x2a7ac8, 0xe0b840][i % 3] }), go: 0.3 + i * 0.75 + (i === 6 ? 1.4 : 0) })); for (const o of l) { o.b.at(a.x, a.y, a.z, Math.atan2(z.x - a.x, z.z - a.z)); o.b.off(); }
    return { secs: 13, at() { const o = l.find((q) => q.b.rig.root.visible); return o ? o.b.rig.root.position : null; }, need: 1.6, step(t, dt) { for (const o of l) { if (o.done || t < o.go) continue; const r = o.b.rig.root; r.visible = true; o.b.s.run = 1; if (walk(o.b, z.x, z.z, 8.2, dt)) { o.b.off(); o.done = true; } else if (!o.a && flat(r.position, P.pos) < 13) { o.a = 1; cue('scurry', { n: 4 }, r.position); } } }, end() { for (const o of l) o.b.off(); } };
  });

  // The only words in this file.
  const WORDS = { bowl: ['Look in the bowl', 'new'], nothing: ['There’s nothing in it yet.', 'new'] }; let said = null;
  // And the week in autumn with nothing written in it: a mouse comes out on the green with a bowl. It has a look round, and goes in again.
  feast('empty', 'library', 'autumn', 3, 6, () => {
    const to = ahead(6, 13, { spread: 0.4, up: 0.7, tries: 20 }), door = V(-12, 0.1, 13.4); if (!to || c.f.rung) return null; const d = flat(to, door), k = Math.min(1, 7 / d), x = to.x + (door.x - to.x) * k, z = to.z + (door.z - to.z) * k; if (open(x, z) === null && lib.indoors?.(V(x, 0.4, z)) === false && floor(x, z, 0.3) === null) return null;
    const b = beast('feast/bowl', 'mouse', { size: 0.84, fur: 0xb98a5a, cloth: 0x7c6a54, held: ['bowl'] }), r = b.rig.root; b.rig.held = 'bowl'; b.at(x, floor(x, z, 0.4) ?? 0, z, Math.atan2(to.x - x, to.z - z)); let n = 0, w = 0; const f0 = Math.atan2(to.x - x, to.z - z);
    return { secs: 30, at: r.position, need: 3, prompt() { const d = flat(P.pos, r.position); return n === 1 && d < 2 && !this.saw ? { text: WORDS.bowl[0], d, at: V(r.position.x, r.position.y + 0.8, r.position.z), rank: 1.3, go: () => { this.saw = 1; w = 5; said = [WORDS.nothing[0], 6]; } } : null; }, step(t, dt) { if (n === 0) { if (walk(b, to.x, to.z, 1.3, dt)) n = 1; } else if (n === 1) { w += dt; const near = flat(P.pos, r.position) < 3.4; if (near && !this.held) { this.held = 1; w = Math.min(w, 1); }
      if (near) { const d = Math.atan2(P.pos.x - r.position.x, P.pos.z - r.position.z) - r.rotation.y; r.rotation.y += Math.atan2(Math.sin(d), Math.cos(d)) * Math.min(1, dt * 5); b.s.look = undefined; b.step(dt, 'offer'); } else { b.s.look = Math.sin(w * 1.1) * 1.1; b.step(dt, null); r.rotation.y = f0 + Math.sin(w * 0.55) * 0.5; } // (she shows whoever comes to look)
      if (w > (this.held ? 9 : 5.5)) { b.s.look = undefined; n = 2; } } else if (n === 2 && walk(b, x, z, 1.05, dt)) { b.off(); n = 3; } }, end() { b.off(); } };
  }, (c) => c.day && !c.f.rung);

  // The Library: the frame that's waiting for a bell creaks, and the ringer's rope knocks on it.
  let sway = 0, shook = 0;
  const frame = (k = 1, secs = 8) => () => {
    const p = V(24.4, 3.2, 12); if (!rope || !seen(p, 3, 32)) return null; const q = V(22.5, 2.4, 11.7);
    return { secs, at: p, step(t) { sway = k * swell(t, secs, 0.3); if (!this.a) { this.a = 1; cue('timber', { v: k }, p); } if (t > secs * 0.42 && !this.b) { this.b = 1; cue('knock', {}, q); } if (t > secs * 0.55 && !this.d) { this.d = 1; cue('timber', { v: 0.6 * k, low: 1 }, p); } }, end() { sway = 0; } };
  };
  // One of them has come in from the fields, and she sees him at the long table. That mouse again: it's by him with a bowl held out,
  // or on its way to him with it, and it waits until she's there to see. He has it, and it goes in for the next. Once for each of them.
  let fed = -1, dish_ = null; const IN = V(-15.2, 0, 19.4), ROUND = [[SILL.x, SILL.z + 1.2], [SILL.x + 1, 12.7], [-5.7, 12.9], [-5.6, 17.6], [-2.8, 21]]; // from the pot, by the hall's front, and down the far side of the boards
  const his = () => (dish_ ||= thing('hisbowl', (B) => { B.stem(mats.wood, 0, 0, 0, 0.1, 0.19, 0.15, C(0xa8622c), { n: 8, solid: false, cap: C(0xd8a458) }); }));
  const at_home = (id) => { const k = X.sys.captains?.all?.get(id); return k?.rest?.root.visible && k.restAt === LIBRARY && !/^(with|after)$/.test(X.sys.companions?.all?.get(`captain/${id}`)?.mode || '') ? k : null; };
  function passes(id) {
    const k = at_home(id); if (!k || fed === visits) return null; const p = k.restPos, R = (k.m.def.r || 0.5) + 0.75, f = k.rest.root.rotation.y; let to = null;
    for (const a of [0.7, -0.7, 0.2, 1.3, -1.3, 1.9, -1.9, 2.6]) { const x = p.x + Math.sin(f + a) * R, z = p.z + Math.cos(f + a) * R, y = floor(x, z, p.y - 3); if (y === null || Math.abs(y - p.y) > 0.25 || X.solidBetween(a_.set(p.x, p.y + 1, p.z), b_.set(x, y + 0.9, z)) || flat(P.pos, { x, z }) < 1.4) continue; to = V(x, y, z); break; } if (!to) return null;
    const far = p.x > SILL.x + 5.4 && p.z > 14 ? (p.z > 22 ? 5 : 4) : p.z < 13.6 || !lib.indoors(to) ? 2 : 0, back = [...ROUND.slice(0, far).reverse().map(([x, z]) => V(x, floor(x, z, 0) ?? 0, z)), IN]; // the way it goes in again
    let n = 0, way = []; if (!hidden(a_.copy(to).setY(to.y + 0.7), 34)) { const i = back.findIndex((q) => hidden(b_.copy(q).setY(q.y + 0.7), 34)); if (i < 0) return null; way = back.slice(0, i + 1).reverse(); }
    const b = beast('feast/bowl', 'mouse', { size: 0.84, fur: 0xb98a5a, cloth: 0x7c6a54, held: ['bowl'] }), r = b.rig.root, eye = V(to.x, to.y + 0.7, to.z), top = V(p.x, p.y + 1.4, p.z), sees = () => [eye, top].find((q) => seen(q, 0, 13, 0.85)), look_ = () => Math.atan2(p.x - r.position.x, p.z - r.position.z); b.rig.held = 'bowl'; b.rig.show('bowl', true);
    if (way.length) { const q = way.shift(); b.at(q.x, q.y, q.z, 0); } else b.at(to.x, to.y, to.z, Math.atan2(p.x - to.x, p.z - to.z)); way.push(to); let w = 0; const out = [...back];
    return { secs: 1e6, at: () => (n ? sees() || eye : null), need: 0.8, step(t, dt) {
      if (c.place !== LIBRARY || (n < 2 && t > 60 && hidden(r.position, 34))) { this.secs = 0; return; } // (she's gone some other way: another time)
      if (n === 0) { const q = way[0]; if (!q || walk(b, q.x, q.z, 1.5, dt)) { way.shift(); if (!way.length) n = 1; } }
      else if (n < 3) { const d = look_() - r.rotation.y; r.rotation.y += Math.atan2(Math.sin(d), Math.cos(d)) * Math.min(1, dt * 6); b.step(dt, n === 1 ? 'offer' : null); if (n === 2 || sees()) w += dt; if (!at_home(id)) { n = 3; return; }
        if (n === 1 && w > 1.7) { n = 2; w = 0; b.rig.show('bowl', false); b.rig.held = null; const g = his(), u = flat(p, to), m = (R - 0.42) / u; g.position.set(p.x + (to.x - p.x) * m, floor(p.x + (to.x - p.x) * m, p.z + (to.z - p.z) * m, p.y - 3) ?? p.y, p.z + (to.z - p.z) * m); g.visible = true; g.of = id; cue('ladle', { far: 1 }, g.position); fed = visits; }
        if (n === 2 && w > 1.3) n = 3; }
      else if (n === 3) { const q = out[0]; if (w > 25 || (hidden(a_.copy(r.position).setY(r.position.y + 0.7), 30) && w > 1)) { b.off(); n = 4; this.secs = t; } else if (!q) { w += dt; b.step(dt, null); } else if (walk(b, q.x, q.z, 1.2, dt)) out.shift(); } // (by the pot till she's looking somewhere else: the hall's open, and it went out like a candle)
    }, end() { b.off(); b.rig.held = 'bowl'; b.rig.show('bowl', true); } };
  }
  const cleared = () => { if (dish_?.visible && (c.place !== LIBRARY || !at_home(dish_.of))) dish_.visible = false; };
  for (const id of ['gnaw', 'buzzard', 'ratking', 'hollowhorn', 'ninefold', 'stillwater', 'brackwater', 'oldsmoke', 'chatterjack']) M.push({ id: `bowl/${id}`, place: LIBRARY, first: true, key: `seen/bowl/${id}`, when: (c) => !c.siege && !c.f.rung && G.at(`captain/${id}`) === LIBRARY, go: () => passes(id) });
  first('frame', 'library', frame(), (c) => !c.f.has?.('tool/blade') || idle > 3 || body.flag('seen/place/lane')); // off down the lane with her first blade, there's something else coming

  // The Long Hedge, any week after she has rung: a door in the bank opens, and they come out and wave, the big one and the small one.
  M.push({ id: 'neighbours', place: 'place/hedge', first: true, get key() { return `seen/neighbours/${body.s.weeks}`; }, when: (c) => c.f.rung && !c.dark && c.rain < 0.6 && !c.siege, go() {
    const d = DOORS.find((q) => Math.abs(q.x - 19.4) < 0.1), p = d && V(d.x, d.y + 0.8, 40); if (!d || !inView(p, 3.4, 22, 0.86)) return null;
    const who = [['near/mouse', { cloth: 0x7a9a50, size: 0.86 }, 0.4, 1.5, 1.3], ['near/little', { fur: 0xc8a888, cloth: 0xb87a50, size: 0.6 }, -0.5, 1.1, 2.3]].map(([k, o, x, out, wait]) => { const b = beast(k, 'mouse', o); b.at(d.x + x * 0.4, d.y, 40.75, Math.PI); b.off(); return { b, x: d.x + x, z: 40.4 - out, in: d.x + x * 0.4, wait }; }), was = d.open; let shut = 0, lit = 0;
    return { secs: 15, at: p, need: 2.5, step(t, dt) {
      if (t > 0.3 && !this.h) { this.h = 1; if (was < 0.5) cue('hinge', {}, p); } lit = Math.max(lit, Math.max(was, sm((t - 0.3) / 1.2))); if (t < 12.4) ajar(d, lit);
      for (const o of who) { if (t < o.wait) continue; const r = o.b.rig.root; if (t < 9.5) { r.visible = true; if (walk(o.b, o.x, o.z, 1.3, dt, t < 8.6 ? 'wave' : null)) { const a = Math.atan2(P.pos.x - r.position.x, P.pos.z - r.position.z) - r.rotation.y; r.rotation.y += Math.atan2(Math.sin(a), Math.cos(a)) * Math.min(1, dt * 6); } } else if (r.visible && walk(o.b, o.in, 40.75, 1.4, dt)) o.b.off(); }
      if (t > 12.4) { ajar(d, 1 - clamp((t - 12.4) / 1.3)); if (t > 13.7 && !shut) { shut = 1; cue('latch', {}, p); } } }, end() { ajar(d, 0); for (const o of who) o.b.off(); } };
  } });
  // The Long Hedge: a door in the bank, with a light behind it, closes.
  first('door', 'hedge', doorShuts);

  // The lane through the hedge to the mill: a wagtail comes down on it ahead of her, and flies on a bit each time she comes
  // up, as they do on lanes. At the end it's over the hedge. (She never sets foot in the Long Hedge going that way.)
  const laneAt = (z) => (-8.4 * (z - 24)) / 24;
  first('wagtail', 'library', () => {
    const z = P.pos.z + 5 + Math.min(X.speed || 0, 6) * 1.3; let o = any() < 0.5 ? -0.8 : 0.8; const spotAt = (q) => { const x = laneAt(q) + o; return V(x, floor(x, q, 0.4) ?? lib.height(x, q), q); };
    const p = [[1, 0], [-1, 0], [1, -1.5], [-1, -1.5], [1, 1.5], [-1, 1.5]].map(([m, d]) => { o *= m; return z + d < 45 ? spotAt(z + d) : null; }).find((q) => q && seen(V(q.x, q.y + 0.4, q.z), 2, 16, 0.9)); if (!p) return null; o = p.x - laneAt(p.z);
    const b = beast('wagtail', 'magpie', { size: 0.62, fur: 0x2c2e36, cloth: 0x8e969e }), r = b.rig.root, side = any() < 0.5 ? 1 : -1, from = V(p.x + side * 7, p.y + 5, p.z - 1), a = from.clone(), to = p.clone(); let hop = 0, len = 1.3, legs = 0, sat = 0, off = false, trot = 0;
    const fly = (q, n) => { a.copy(r.position); to.copy(q); hop = 0; len = n; sat = 0; cue('flutter', { n: 1, size: 0.35 }, r.position); if (legs) cue('peep', {}, r.position); }; b.at(from.x, from.y, from.z, 0);
    return { secs: 40, at: r.position, need: 1.6, step(t, dt) {
      if (this.done) return; const k = hop / len;
      if (k < 1) { // it goes by dips
        hop += dt; const e = clamp(hop / len), h = lerp(a.y, to.y, e) + Math.sin(e * Math.PI) * (off ? 0 : legs ? 1.1 : 0.2) + (e < 0.85 ? Math.sin(e * 15) * 0.14 : 0); r.position.set(lerp(a.x, to.x, e), h, lerp(a.z, to.z, e)); r.rotation.y = Math.atan2(to.x - a.x, to.z - a.z); b.s.alt = e < 1 ? 1 : 0; b.s.climb = e < 0.3 ? 0.5 : 0; b.step(dt, null, 6);
        if (e >= 1) { if (off) { b.off(); this.done = true; now && (now.t = 99); } else trot = some(0.25, 0.6); } return;
      }
      sat += dt; b.s.alt = 0; b.s.climb = 0; const d = flat(r.position, P.pos), go = trot > 0 && sat > 0.3; if (go) { trot -= dt; r.position.z += dt * 1.5; r.position.x = laneAt(r.position.z) + (to.x - laneAt(to.z)); r.position.y = floor(r.position.x, r.position.z, r.position.y) ?? r.position.y; } b.step(dt, null, go ? 1.5 : 0); b.rig.j.tail.rotation.x += Math.max(0, Math.sin(sat * 11)) * 0.5 * (sat % 1.7 < 0.6 ? 1 : 0);
      if (sat > 1.6 && trot <= 0 && any() < dt * 0.5) { trot = some(0.2, 0.5); sat = 0.31; }
      if (d < 3.2 + X.speed * 0.4 || t > 24 || roused()) { const q = r.position.z + 5 + X.speed * 0.4; legs++; if (q > 46.5 || legs > 3 || t > 24 || roused()) { off = true; fly(V(r.position.x - side * 9, r.position.y + 6.5, r.position.z + 5), 1.7); } else fly(spotAt(q), 1); }
    }, end() { b.off(); } };
  }, (c) => c.day && !c.siege && P.pos.z > 27.5 && P.pos.z < 36 && Math.abs(P.pos.x - laneAt(P.pos.z)) < 4, 'lane');

  // The mill: the wheel goes round once, and there's nobeast at it.
  let spin = 0, turned = 0;
  first('wheel', 'mill', () => {
    const p = HUB.clone().setY(2.2).setZ(51.3), at = () => [[3.2, 54.9], [2.2, 51.8], [2.6, 57], [0.9, 51.6]].some(([y, z]) => seen(V(HUB.x, y, z), 3, 40, 0.95) || seen(V(HUB.x + 1, y, z), 3, 40, 0.95)); if (!wheel || !at()) return null; const from = turned; let paddle = 0;
    return { secs: 10, at, need: 4, step(t) { const k = sm(clamp((t - 0.6) / 8)); turned = from + k * TAU + (t > 8.4 ? Math.sin((t - 8.4) * 5) * 0.03 * Math.max(0, 1 - (t - 8.4)) : 0); if (!this.a) { this.a = 1; cue('wheel', {}, p); } const n = Math.floor(k * 14); if (n > paddle) { paddle = n; cue('paddle', { k: n }, HUB); bits(a_.set(HUB.x, 1.2, 54.9 + 2.9), 3, 0xb8d0d4, { speed: 0.6, size: 0.05, life: 0.6, up: 0.2 }); } if (t > 8.7 && !this.b) { this.b = 1; cue('knock', {}, p); } } };
  });

  // Lammas Field: an apple comes off the tree, and rolls to her.
  const apple = () => {
    const a = APPLES.find((q) => !q.off && seen(q.g.position, 3, 13, 0.9)); if (!a) return null; const p = a.g.position, y = lib.height(p.x, p.z) + 0.15, dx = P.pos.x - p.x, dz = P.pos.z - p.z, L = Math.hypot(dx, dz) || 1; let vy = 0, roll = 0, down = false;
    a.off = true; return { secs: 6, at: p, need: 1.2, step(t, dt) { if (t < 0.4) return; if (!down) { vy -= 9.5 * dt; p.y += vy * dt; if (p.y <= y) { down = true; p.y = y; vy = 1.6; roll = 1.7; cue('thud', {}, p); bits(p, 4, 0x8ab04a, { speed: 1.2, size: 0.05, life: 0.4 }); } return; }
      if (vy !== 0) { vy -= 9.5 * dt; p.y += vy * dt; if (p.y < y && vy < 0) { p.y = y; vy = 0; } } roll = Math.max(0, roll - dt * 0.55); const s = roll * dt; p.x += (dx / L) * s; p.z += (dz / L) * s; if (vy === 0) p.y = lib.height(p.x, p.z) + 0.15; a.g.rotateOnWorldAxis(b_.set(dz / L, 0, -dx / L), s / 0.16); } };
  };
  first('apple', 'lammas', apple);
  /** A covey, out of the grass at her feet. */
  const covey = (o = {}) => () => {
    const p = ahead(4.5, 10); if (!p) return null; const from = grass(o.n || 7, 1.4, p); if (from.length < 4) return null;
    return { secs: 7, at() { return this.l?.find((b) => !b.gone && seen(b.p, 0, 60, 1)) ? true : null; }, need: 0.7, step() { if (!this.a) { this.a = 1; this.l = upAll(from, { hue: BROWN, size: 0.62, speed: 11, round: 14, high: 3.2, secs: 6, away: true, beat: 24, spread: 0.25, ...o }); cue('flutter', { n: from.length, size: o.size || 0.6 }, p); } }, end() { letGo(this.l); } };
  };
  first('covey', 'lammas', covey(), (c) => c.day && !c.siege && time - came > 9);

  // The North Fields: a hare gets up out of its form, on the brow if there's one to see, with the pale of the fog behind
  // it. It looks. It isn't there.
  const hare = () => {
    const eye = camera.position, p = ahead(8, 15, { spread: 0.5, off: 0.1, tries: 36, up: 0.9, best: (q) => { const d = eye.distanceTo(a_.set(q.x, q.y + 0.9, q.z)), k = (d + 45) / d; return X.clearTo(b_.copy(a_), c_.set(eye.x + (a_.x - eye.x) * k, eye.y + (a_.y - eye.y) * k, eye.z + (a_.z - eye.z) * k)) - flat(q, P.pos) * 0.8; } }); if (!p) return null; // how far she'd see past it: the further, the paler
    const b = beast('hare', 'hare', { size: 1.3, fur: 0xa87444, cloth: 0xa87444, belt: 0xa87444 }), to = () => Math.atan2(P.pos.x - p.x, P.pos.z - p.z), side = to() + (any() < 0.5 ? 1.5 : -1.5); b.at(p.x, p.y, p.z, side);
    return { secs: 6.9, at: V(p.x, p.y + 0.8, p.z), need: 1.6, step(t0, dt) { const t = t0 - 0.5, up = sm(t0 / 0.45), r = b.rig.root, w = to(), d = Math.atan2(Math.sin(w - side), Math.cos(w - side)); b.s.look = clamp(d, -1.25, 1.25) * sm((t - 1.7) / 0.35); r.rotation.y = side + d * 0.35 * sm((t - 2) / 0.6); b.step(dt, null, 0);
      if (up < 1) { r.position.y = p.y - (1 - up) * 1.1; r.scale.y = 0.5 + 0.8 * up; if (!this.b) { this.b = 1; cue('rustle', {}, p); } } else if (t < 4.5) { r.position.y = p.y; r.scale.y = 1.3; }
      if (t > 4.5) { const k = clamp((t - 4.5) / 0.16); r.position.y = p.y - k * 1.5; r.scale.y = 1.3 - k * 0.8; if (!this.a) { this.a = 1; bits(a_.set(p.x, p.y + 0.3, p.z), 6, 0xa8b060, { speed: 1.4, size: 0.07, life: 0.5 }); cue('rustle', {}, p); } if (k >= 1) b.off(); } }, end() { b.off(); } };
  };
  first('hare', 'fields', hare);

  // The Rookery: they all go up at once. After a while they come down again.
  const rooks = () => {
    const p = ahead(6.5, 13, { up: 0.3, tries: 22 }), nests = NESTS.map((n) => V(...n)).filter((n) => flat(n, P.pos) < 42).sort(() => any() - 0.5); if (!p || nests.length < 4) return null; const from = grass(17, 4.5, p); if (from.length < 9) return null;
    const l = from.map((q) => bird(q.x, q.y + 0.1, q.z, { size: some(1.1, 1.35) }));
    return { secs: 21, need: 1.5, at() { return this.l?.some((b) => b.aim && seen(b.p, 0, 60, 1)); }, step(t) {
      if (this.l) { if (t > this.up + this.n * 0.5 && this.n < 11) cue('rook', {}, this.l[this.n++ % this.l.length].p); return; }
      if (t < 3 && flat(P.pos, p) > 6.5) return; letGo(l); this.up = t; this.n = 0; this.l = upAll(from, { size: 1.2, round: 11, high: 8, secs: 14, speed: 7.5, spread: 0.6, beat: 10 });
      this.l.forEach((b, i) => { const n = nests[i % nests.length]; b.home.set(n.x + some(-1, 1), n.y + 0.25, n.z + some(-1, 1)); b.stay = true; }); cue('flutter', { n: 16, size: 1 }, p);
    }, end() { letGo(l); } };
  };
  first('rooks', 'rookery', rooks, (c) => !c.burnt && !c.siege && !c.dark);

  // The glow-worm meadow. By day, white moths go up out of the flowers. By night the worms go out where she walks (worms(), below).
  const moths = () => {
    const p = ahead(2.6, 5.5); if (!p) return null; const from = grass(16, 2.2, p); if (from.length < 6) return null;
    return { secs: 13, at: V(p.x, p.y + 1, p.z), need: 1.5, step() { if (this.l) return; this.l = from.map((q, i) => bird(q.x, q.y, q.z, { hue: MOTH, size: 0.36 * some(0.8, 1.2), speed: 1.4, beat: 26, turn: 5, home: q, wait: any() * 1.8, aim(b, t) { const up = swell(t, 9, 0.4); b.to.set(q.x + Math.sin(t * 1.7 + i) * 1.3 * up, q.y + (0.7 + (i % 5) * 0.5) * up + Math.sin(t * 6 + i * 2) * 0.3, q.z + Math.cos(t * 1.3 + i * 2) * 1.3 * up); b.k = clamp(10 - t); if (t > 10) b.gone = true; } })); }, end() { letGo(this.l); } };
  };
  first('moths', 'glow', moths, (c) => !c.dark);
  const WORMS = []; { const r = seeded('worms'); for (let i = 0; i < 20; i++) { const a = r() * TAU, d = 3 + r() * 13; WORMS.push([-132 + Math.cos(a) * d, -37 + Math.sin(a) * d * 0.6, 0.5 + r() * 0.5]); } }
  let worms = null;
  function stepWorms(dt) {
    const on = c.place === 'place/glow' && c.dark; if (!on) { if (worms) { for (const w of worms) w.l.gone = true; worms = null; } return; }
    if (!worms) worms = WORMS.map(([x, z, k]) => { const y = open(x, z); return y === null ? null : { l: light(x, y + 0.16, z, 0.42, WORM), k, off: 0 }; }).filter(Boolean);
    for (const w of worms) { const d = flat(w.l.p, P.pos); if (d < 3.4) w.off = 3.5 + w.k * 4; else w.off -= dt; const want = w.off > 0 ? 0 : w.k * (0.85 + 0.15 * Math.sin(time * 0.8 + w.l.p.x)); w.l.k += (want - w.l.k) * Math.min(1, dt * (want ? 0.9 : 5)); }
  }
  first('worms', 'glow', () => ({ secs: 1 }), (c) => c.dark);

  // The Barrows: somebeast goes by behind the stopped door, with a light.
  first('passing', 'barrows', () => {
    const p = V(-156, lib.height(-156, -47.8) + 1.15, -47.44); if (P.pos.y < 3 || !seen(V(p.x, p.y + 0.4, p.z + 0.5), 3, 19, 0.95)) return null; const l = light(p.x - 1.1, p.y, p.z, 1.15, 0xff9a38);
    return { secs: 8, at: () => l.k > 0.2 && l.p, need: 1.5, step(t) { const k = clamp((t - 0.8) / 5.6); l.p.set(p.x - 1.1 + 2.2 * k, p.y + Math.sin(t * 5) * 0.05, p.z); l.k = swell(k, 1, 0.3) * (0.62 + 0.1 * Math.sin(t * 9)); if (t > 0.8 && !this.a) { this.a = 1; cue('tread', { n: 9, far: 1 }, p); } }, end() { l.gone = true; } };
  }, () => G.holds('tool/lantern')); // (not till she has the Sleepers' lantern: sent up here for a light, she took this for it, 12-26)

  // Under the barrow: a thread of dust from the roof, and a stone somewhere takes up its weight.
  const sift = (hue, o = {}) => () => {
    const p = ahead(3, 7.5, { spread: 0.4, up: 1.4, at: (x, z) => { const y = floor(x, z, P.pos.y - 3); return y !== null && Math.abs(y - P.pos.y) < 0.8 ? y : null; } }); if (!p) return null; const ceil = roof(p.x, p.y + 0.8, p.z), top = V(p.x, ceil, p.z);
    return { secs: 5.5, at: V(p.x, p.y + 1, p.z), need: 1.5, step(t) { if (!this.a) { this.a = 1; cue(o.cue || 'stone', {}, top); } if (t > 0.6 && t < 4.6 && any() < 0.75 * swell(t, 5, 0.3)) trickle(a_.set(p.x + some(-0.1, 0.1), ceil, p.z + some(-0.1, 0.1)), hue, 2, { life: 0.95, size: 0.14, ...o.fx }); if (t > 1.3 && t < 5.2 && any() < 0.3) bits(a_.set(p.x, p.y + 0.06, p.z), 1, hue, { speed: 0.7, size: 0.13, life: 1.1, g: 0.6, up: 0.4, drag: 2 }); if (t > 1.2 && !this.b) { this.b = 1; cue('pebbles', { n: 5, v: 0.5 }, p); } } };
  };
  first('dust', 'barrowhalls', sift(0xd8d0bc));
  first('hay', 'barnloft', sift(0xe0b85c, { cue: 'timber', fx: { size: 0.15, g: 1.6, life: 2 } }));

  // The Mistwood: a lamp being carried through the trees goes behind one, and doesn't come out the other side.
  const lampGoes = (hue = WORM) => () => {
    const f = facing(), eye = camera.position, on = X.speed > 2.5 ? X.speed * 1.4 : 0, T = on ? 4.2 : 7; let hit = null; // (further on when she's running, and quicker about it, as in ahead)
    for (let i = 0; i < 26 && !hit; i++) { const a = f + (i % 2 ? 1 : -1) * (0.06 + (i >> 1) * 0.026), d = clearAt(eye, a, 34 + on); if (d > 13 + on && d < 27 + on) for (const s of [1, -1]) { if (clearAt(eye, a + s * 0.09, 36 + on) > d + 3 && clearAt(eye, a + s * 0.16, 36 + on) > d + 2 && [0.09, 0.13, 0.17, 0.21, 0.24].every((w) => seen(V(eye.x + Math.sin(a + s * w) * (d + 1.5), lampY(eye, a, d), eye.z + Math.cos(a + s * w) * (d + 1.5)), 3, 40 + on, 0.92))) { hit = { a, d, s }; break; } } }
    if (!hit) return null; const { a, d, s } = hit, l = light(0, 0, 0, 0.7, hue), y = lampY(eye, a, d), R = d + 1.5;
    return { secs: T + 2, at: () => l.k > 0.3 && l.p, need: 1.5, step(t) { const k = clamp(t / T), b = a + s * 0.24 * (1 - k) , x = eye0.x + Math.sin(b) * R, z = eye0.z + Math.cos(b) * R; l.p.set(x, y + Math.abs(Math.sin(t * 3.2)) * 0.09, z); l.k = clamp((t * 7) / T) * clamp((T - t) / 0.35) * 0.95; if (!this.a) { this.a = 1; cue('leaves', { n: 6 }, l.p); } }, end() { l.gone = true; } };
  };
  const eye0 = V(0, 0, 0), lampY = (eye, a, d) => lib.height(eye.x + Math.sin(a) * d, eye.z + Math.cos(a) * d) + 0.95;
  function clearAt(eye, a, far) { eye0.copy(eye); c_.set(eye.x + Math.sin(a) * far, Math.max(lib.height(eye.x + Math.sin(a) * far, eye.z + Math.cos(a) * far), P.pos.y - 2) + 1, eye.z + Math.cos(a) * far); return X.clearTo(eye, c_); }
  first('lantern', 'mistwood', lampGoes());

  // The coppice: a nut rolls out of the Sleepers' store. A small somebeast comes after it, and takes it back in.
  const STORE = { x: -164.6, z: 3.4, n: Math.sin(1.25), c: Math.cos(1.25) }, storeAt = (v) => [STORE.x + v * STORE.n, STORE.z + v * STORE.c];
  const nut = () => {
    const [x, z] = storeAt(2.4), y = lib.height(x, z); if (!seen(V(x, y + 0.5, z), 3.5, 19)) return null;
    const n = thing('nut', (B) => B.lump(mats.wood, 0, 0, 0, 0.12, 0.12, 0.12, C(0xb0682a), { n: 5, rings: 2, jitter: 0, solid: false })), d = beast('dormouse', 'dormouse', { size: 0.66 }), [hx, hz] = storeAt(1.2); let v = 1.5, st = 0; d.at(hx, lib.height(hx, hz) + 0.3, hz, 1.25); d.off(); let held = 0;
    return { secs: 13, at: n.position, need: 3, step(t, dt) {
      if (t < 2.6) { v += dt * 1.7 * Math.max(0, 1 - t / 2.6); const [a, b] = storeAt(v); n.position.set(a, lib.height(a, b) + 0.12, b); n.rotation.x += dt * 8 * (1 - t / 2.6); if (!this.a) { this.a = 1; cue('nut', { n: 3 }, n.position); } return; }
      if (t < 3.4) return; if (st === 0) { st = 1; d.rig.root.visible = true; cue('scurry', { n: 6 }, n.position); }
      const [nx, nz] = storeAt(v - 0.35); if (st === 1 && walk(d, nx, nz, 1.6, dt)) { st = 2; held = t; } if (st === 2) { d.step(dt, 'reach'); if (t - held > 0.6) { n.visible = false; } if (t - held > 1.1) { st = 3; cue('scurry', { n: 7 }, d.rig.root.position); } }
      if (st === 3 && walk(d, hx, hz, 2.1, dt)) { d.off(); st = 4; } }, end() { d.off(); n.visible = false; } };
  };
  first('nut', 'coppice', nut);

  // The Delvings: the picks stop. Then they take it up again. And the kilns draw breath.
  first('picks', 'delvings', () => {
    const k1 = light(-146.1, -6, -37.7, 1.5, 0xff7a2a), k2 = light(-146.1, -6, -31.7, 1.4, 0xff7a2a), far = V(P.pos.x - 16, P.pos.y, P.pos.z);
    return { secs: 13, step(t) { const b = Math.max(0, Math.sin((t - 2) * 0.95)) ** 2 * swell(t, 13, 0.2); k1.k = b * 0.9; k2.k = Math.max(0, Math.sin((t - 2.7) * 0.95)) ** 2 * swell(t, 13, 0.2) * 0.8; if (!this.n) { this.n = 1; cue('picks', { stop: 1 }, far); } if (t > 2 && !this.b) { this.b = 1; cue('bellows', {}, k1.p); } }, end() { k1.gone = k2.gone = true; } };
  });

  // The scar: geese going over, high up, talking. (Swifts in the warm half of the year.)
  const skein = () => {
    const warm = /spring|summer/.test(c.season), s = any() < 0.5 ? 1 : -1, n = warm ? 8 : 11, far = warm ? 24 : 44, p0 = inSky(-s * 0.78, far, 0.26), p1 = inSky(s * 0.78, far * 1.15, 0.4), g = Math.atan2(p1.x - p0.x, p1.z - p0.z), sx = Math.sin(g), cz = Math.cos(g), v = warm ? 15 : 7.5, lift_ = (p1.y - p0.y) / Math.hypot(p1.x - p0.x, p1.z - p0.z);
    if (X.clearTo(camera.position, inSky(0, far * 0.7, 0.55)) < far * 0.6) return null;
    return { secs: warm ? 6 : 13, need: 1.2, at() { return this.l?.some((b, i) => i % 3 === 0 && seen(b.p, 0, 90, 1)); }, step(t) {
      if (!this.l) this.l = Array.from({ length: n }, (_, i) => { const rank = (i + 1) >> 1, side = i % 2 ? 1 : -1, off = side * rank * (warm ? some(0.5, 1.4) : 1.35), back = rank * (warm ? some(0.4, 1.8) : 1.2) + (warm ? 0 : 3); return bird(p0.x - sx * back + cz * off, p0.y + (warm ? some(-1, 1) : side * rank * 0.12), p0.z - cz * back - sx * off, { hue: warm ? 0x2a2622 : GOOSE, size: warm ? 0.55 : 1.5, speed: v, beat: warm ? 22 : 8.5, yaw: g, turn: 2, v: V(sx * v, 0, cz * v), aim(b, t2) { b.to.set(b.p.x + sx * 10, b.p.y + 10 * lift_ + Math.sin(t2 * 0.8 + i) * 0.5, b.p.z + cz * 10); } }); });
      this.q = this.q ?? 0; if (t > this.q) { this.q = t + (warm ? 1.1 : 0.9); cue(warm ? 'swifts' : 'geese', { reach: 30 }, this.l[0].p); }
    }, end() { letGo(this.l); } };
  };
  first('skein', 'ridge', skein, (c) => c.out && !c.siege);

  // The Holloway: somebeast is walking along the top, on the other side of the bank, as fast as she is. When she stops, it does.
  first('beside', 'holloway', () => {
    if (P.pos.y > -2.5 || X.speed < 1) return null; const s = any() < 0.5 ? 1 : -1; let due = 0, steps = 0, still = 0;
    return { secs: 14, step(t, dt) { const x = 60 + s * 9, p = a_.set(x, 0.6, P.pos.z).clone(); if (X.speed > 0.8) { still = 0; } else still += dt; if (t > due && (still < 0.75) && t > 0.5) { due = t + clamp(2 / Math.max(X.speed, 1.6), 0.3, 0.75); steps++; cue('tread', { n: 1 }, p); if (steps % 4 === 2) { const q = V(60 + s * 5.4, -1.4, P.pos.z + some(-1, 1.5)); bits(q, 5, 0xc0ac88, { speed: 0.9, size: 0.14, life: 1.3, g: 6, up: 0.2 }); cue('pebbles', { n: 4, v: 0.6 }, q); } } } };
  });

  // The ash bridge, and the top of the tower: a crow, or a jackdaw, comes down near her, has a look, and goes.
  const caller = (kind, near, far, at) => () => {
    const p = ahead(near, far, { spread: 0.6, up: 0.4, tries: 24, at }); if (!p) return null; const b = beast(kind, kind, { size: 0.9 }), f = facing() + some(-0.6, 0.6), from = V(p.x + Math.sin(f) * 13, p.y + 8, p.z + Math.cos(f) * 13), to = V(p.x - Math.sin(f + 1.4) * 15, p.y + 11, p.z - Math.cos(f + 1.4) * 15); b.at(from.x, from.y, from.z, f + Math.PI); b.s.alt = 1; let t0 = 0, h = 0;
    return { secs: 11, at: b.rig.root.position, need: 2, step(t, dt) { const r = b.rig.root, me = Math.atan2(P.pos.x - p.x, P.pos.z - p.z);
      if (t < 1.8) { const k = sm(t / 1.8); r.position.lerpVectors(from, p, k); r.position.y = lerp(from.y, p.y, 1 - (1 - k) ** 1.6); b.s.alt = r.position.y - p.y; b.step(dt, null, 6); return; }
      if (!this.a) { this.a = 1; cue(kind === 'crow' ? 'rook' : 'daw', {}, p); t0 = t; } const near_ = flat(P.pos, p) < 2.3; if (t < 7.6 && !near_) { b.s.alt = 0; b.s.look = clamp(Math.atan2(Math.sin(me - r.rotation.y), Math.cos(me - r.rotation.y)), -1.2, 1.2) * ((t * 0.9) % 2 < 1.3 ? 1 : -0.4); r.position.copy(p); if (t > 4 && t < 4.6) { const k = (t - 4) / 0.6; r.position.y += Math.sin(k * Math.PI) * 0.2; r.rotation.y += dt * 1.6; } b.step(dt, null, 0); return; }
      if (!h) { h = t; cue('flutter', { n: 2, size: 1 }, p); } const k = clamp((t - h) / 2.6); r.rotation.y = Math.atan2(to.x - p.x, to.z - p.z); r.position.lerpVectors(p, to, k * k * 0.6 + k * 0.4); b.s.alt = Math.max(0.5, r.position.y - p.y); b.s.climb = 0.6; b.step(dt, null, 7); if (k >= 1) b.off(); }, end() { b.off(); } };
  };
  const bridge = (x, z) => { const y = floor(x, z, 0); return y !== null && Math.abs(y - P.pos.y) < 1.6 ? y : null; };
  const parapet = (x, z) => { const y = X.floorBelow(x, 26, z, 5)?.point.y; const d = lib.landmarks.daws?.['place/tower']; return y && y > 22.4 && y < 24.4 && !(d && Math.hypot(d.x - x, d.z - z) < 3.6) ? y : null; };
  first('crow', 'ashbridge', caller('crow', 4.5, 9, bridge), (c) => !c.siege);
  first('daw', 'tower', caller('jackdaw', 2.5, 9, parapet), (c) => !c.dark && !c.siege && !G.holds('tool/call')); // (once she can call them, the one that waits there is the one to look at: crossings.js)

  // The stacks: a book comes off its shelf.
  first('book', 'stacks', () => {
    const fl = P.pos.y, p = ahead(1.6, 4.2, { spread: 0.45, up: 0.8, tries: 30, low: true, at: (x, z) => { const y = X.floorBelow(x, fl + 1.2, z, 3)?.point.y; return y !== undefined && Math.abs(y - fl) < 0.2 ? y : null; } }); if (!p) return null;
    const b = thing('book', (B) => { B.box(mats.wood, 0, 0, 0, 0.5, 0.12, 0.38, C(0xa83a2c), { solid: false }); B.box(mats.cloth, 0.012, 0.012, 0, 0.49, 0.088, 0.35, C(0xfff6dc), { solid: false }); }); b.position.set(p.x, p.y + 1.75, p.z); let vy = 0, down = false;
    return { secs: 26, at: b.position, need: 1, step(t, dt) { if (down) return; vy -= 9.8 * dt; b.position.y += vy * dt; b.rotation.set(t * 4.5, 0.7, t * 2); if (b.position.y <= p.y + 0.02) { down = true; b.position.y = p.y + 0.02; b.rotation.set(0, 0.7, 0); cue('bookfall', {}, p); bits(a_.set(p.x, p.y + 0.1, p.z), 14, 0xa89e88, { speed: 1.1, size: 0.05, life: 1.2, g: 0.4, up: 0.3 }); } } };
  });

  // The Underhedge: small feet run over, along the roof of it, and the earth comes down behind them.
  first('feet', 'underhedge', () => {
    const f = facing(), s = any() < 0.5 ? 1 : -1, g = f + s * 1.2, r = Math.min(4.6, Math.max(1.2, X.clearTo(V(P.pos.x, P.pos.y + 1, P.pos.z), V(P.pos.x + Math.sin(f) * 6, P.pos.y + 1, P.pos.z + Math.cos(f) * 6)) - 0.8)), y = roof(P.pos.x, P.pos.y + 0.9, P.pos.z), p = V(P.pos.x + Math.sin(f) * r - Math.sin(g) * 3.4, y, P.pos.z + Math.cos(f) * r - Math.cos(g) * 3.4);
    return { secs: 5, step(t) { const k = clamp((t - 0.4) / 2); if (!this.a && t > 0.3) { this.a = 1; cue('scurry', { n: 16, big: 1 }, p); } if (k <= 0 || k >= 1 || (this.n = (this.n || 0) + 1) % 9) return;  const x = p.x + Math.sin(g) * 6.8 * k, z = p.z + Math.cos(g) * 6.8 * k, h = roof(x, P.pos.y + 0.9, z); if (X.clearTo(a_.set(P.pos.x, P.pos.y + 1, P.pos.z), b_.set(x, P.pos.y + 1, z)) > flat(P.pos, b_) - 0.2) { trickle(a_.set(x, h, z), 0xe0bc88, 7, { size: 0.16, life: 1.1, speed: 0.6 }); const y0 = P.pos.y; later.push({ t: 0.85, go: () => bits(V(x, y0 + 0.08, z), 2, 0xe0bc88, { speed: 0.9, size: 0.13, life: 0.8, g: 1, up: 0.5, drag: 2 }) }); } } };
  });

  // The culvert: a bit of bark comes down the drain with a light on it, and goes on under the hill.
  first('boat', 'culvert', () => {
    if (Math.abs(P.pos.z - 55) > 7 || [87, 84, 81, 78].filter((x) => seen(V(x, -5.72, 55), 1.5, 24, 0.9)).length < 2) return null; const b = thing('boat', (B) => { B.lump(mats.wood, 0, 0.06, 0, 0.26, -0.09, 0.13, C(0x6a4a2c), { n: 7, rings: 1, cut: 0, jitter: 0, solid: false }); B.stem(mats.cloth, 0, 0.03, 0, 0.025, 0.025, 0.13, C(0xf4ecd0), { n: 5, solid: false }); }), l = light(0, 0, 0, 0.34, RUSH); let x = 88.6;
    return { secs: 26, at: l.p, need: 2, step(t, dt) { x -= dt * 0.62; b.position.set(x, -5.95 + Math.sin(t * 2.1) * 0.012, 55 + Math.sin(t * 0.7) * 0.12); b.rotation.set(0, Math.sin(t * 0.5) * 0.4, Math.sin(t * 2.4) * 0.05); l.p.set(x, -5.72, b.position.z); l.k = (0.8 + Math.sin(t * 11) * 0.12) * clamp((x - 73) * 0.8) * clamp(t); if (!this.a) { this.a = 1; cue('drip', {}, l.p); } }, end() { b.visible = false; l.gone = true; } };
  });

  // The Springhead: a bucket comes down the old well, stops, is tugged twice, and goes up.
  first('bucket', 'springhead', () => {
    const p = V(112.6, -3, -38.8); if (!seen(V(p.x, -2, p.z), 2.5, 15, 0.95)) return null; const b = thing('bucket', (B) => { B.stem(mats.wood, 0, 0, 0, 0.2, 0.26, 0.42, C(0x8a6a44), { n: 8, solid: false, cap: C(0x20303a) }); B.limb(mats.wood, V(-0.25, 0.4, 0), V(0, 0.66, 0), 0.02, 0.02, C(0x4a4a50), { n: 4 }); B.limb(mats.wood, V(0.25, 0.4, 0), V(0, 0.66, 0), 0.02, 0.02, C(0x4a4a50), { n: 4 }); B.limb(mats.cloth, V(0, 0.66, 0), V(0, 7, 0), 0.03, 0.03, C(0xd8c890), { n: 4 }); });
    return { secs: 14, at: b.position, need: 2, step(t) { const down = sm(t / 4), up = sm((t - 8.4) / 5), tug = t > 6.2 && t < 7.8 ? Math.abs(Math.sin((t - 6.2) * 3.9)) * 0.14 : 0; b.position.set(p.x + Math.sin(t * 1.4) * 0.05 * (1 - down), p.y + 0.25 + 4.4 * (1 - down) + 4.6 * up + tug, p.z); b.rotation.y = Math.sin(t * 0.6) * 0.8; if (!this.a) { this.a = 1; cue('bucket', { down: 1 }, p); } if (t > 4 && !this.b) { this.b = 1; cue('knock', {}, p); } if (t > 8.4 && !this.d) { this.d = 1; cue('bucket', {}, p); } if (t > 8.6 && any() < 0.12) trickle(a_.copy(b.position), 0xa8d0dc, 1); }, end() { b.visible = false; } };
  });

  // Once the sky's red and the crews have gone down to the Library, the lid's off the old well: the bucket has been left standing at the
  // foot of it, with its rope going up, and what comes down is the colour of the sky.
  let well = null;
  function openWell() {
    const w = (lib.crossings || []).find((k) => k.way === 'way/springhead/granary'), p = w?.foot; if (!p) return;
    const on = c.place === 'place/springhead' && G.one('way/springhead/granary', 'passable') === 'status/yes'; if (!on) { if (well) { well.g.visible = false; well.l.k = 0; } return; }
    if (!well) { well = { g: thing('leftbucket', (B) => { B.stem(mats.wood, 0, 0, 0, 0.2, 0.26, 0.42, C(0x8a6a44), { n: 8, solid: false, cap: C(0x20303a) }); B.limb(mats.wood, V(-0.25, 0.4, 0), V(0, 0.66, 0), 0.02, 0.02, C(0x4a4a50), { n: 4 }); B.limb(mats.wood, V(0.25, 0.4, 0), V(0, 0.66, 0), 0.02, 0.02, C(0x4a4a50), { n: 4 }); B.limb(mats.cloth, V(0, 0.66, 0), V(0.05, 6, 0), 0.03, 0.03, C(0xd8c890), { n: 4 }); }), l: light(p.x, p.y + 3.4, p.z, 2.6, 0xff5a2c) }; well.g.position.set(p.x + 0.62, p.y, p.z - 0.5); }
    well.g.visible = true; well.l.k = c.siege ? 0.75 + 0.1 * Math.sin(time * 1.3) : 0;
  }
  // and heard from the Library, when it goes: a long way off, up the hill
  bus.on('fired', ({ f }) => { if (f.machine === 'fire/burning' && f.transition === 'toRedSky') { const a = Math.atan2(112 - P.pos.x, -40 - P.pos.z), p = V(P.pos.x + Math.sin(a) * 18, P.pos.y + 4, P.pos.z + Math.cos(a) * 18); later.push({ t: 9, go: () => cue('timber', { v: 1.2, low: 1, way: 1 }, p) }, { t: 10.6, go: () => cue('bucket', { down: 1, way: 1 }, p) }); } });

  // The Carr: a kingfisher, low over the water, there and gone.
  const kingfisher = () => {
    const p = water(4, 10); if (!p) return null; const f = facing(), s = any() < 0.5 ? 1 : -1, g = f + s * 1.45, sx = Math.sin(g), cz = Math.cos(g);
    return { secs: 5.5, need: 0.4, at() { return this.b?.p; }, step(t) { if (!this.b) this.b = bird(p.x - sx * 14, p.y + 1.1, p.z - cz * 14, { hue: 0x20c0ff, size: 1, speed: 11, beat: 34, yaw: g, turn: 4, v: V(sx * 11, 0, cz * 11), aim(b) { b.to.set(b.p.x + sx * 8, p.y + 0.8, b.p.z + cz * 8); } }); if (!this.c) { this.c = 1; cue('peep', {}, this.b.p); } if (t > 1.35 && !this.d) { this.d = 1; ripple(p.x, p.z, 1.3, 2.6); cue('plip', {}, p); } }, end() { letGo([this.b]); } };
  };
  first('kingfisher', 'carr', kingfisher, (c) => !c.dark && !c.siege);
  // A ring on the water, and another. Nobeast there.
  const ringOut = () => { const p = water(3.5, 13); if (!p) return null; let n = 0; return { secs: 7, at: p, need: 1.5, step(t) { if (t > n * 1.7 && n < 4) { ripple(p.x + n * 0.7, p.z + (n % 2) * 0.5, 2.3, 3); cue('plip', { low: n % 2 }, p); n++; } } }; };
  first('rings', 'carr', ringOut, (c) => c.dark || c.siege);
  first('millrings', 'mill', ringOut, () => time - came > 12); // where she can't see the wheel

  // Heronsholme, when it has nobeast to stand on it: a grey feather comes down, and lies on the water.
  first('feather', 'heron', () => {
    const p = water(3.5, 10); if (!p) return null; const f = thing('feather', (B) => { B.box(mats.cloth, 0, 0, 0, 0.09, 0.012, 0.42, C(0xa8b4c0), { solid: false }); B.box(mats.cloth, 0, 0.004, -0.22, 0.02, 0.014, 0.16, C(0xf0f0ec), { solid: false }); });
    return { secs: 22, at: f.position, need: 2, step(t) { const k = clamp(t / 8.5), h = 5.2 * (1 - k); f.position.set(p.x + Math.sin(t * 1.5) * 0.9 * (1 - k) + t * 0.02, p.y + 0.03 + h, p.z + Math.cos(t * 1.1) * 0.5 * (1 - k)); f.rotation.set(Math.cos(t * 1.5) * 0.6 * (1 - k), t * 0.35, Math.sin(t * 1.5) * 0.9 * (1 - k)); if (k >= 1 && !this.a) { this.a = 1; ripple(p.x, p.z, 0.9, 3); } }, end() { f.visible = false; } };
  });

  // Inside the great pollard: somebeast up in the crown is eating nuts, and dropping the shells.
  first('shells', 'pollard', () => {
    const p = ahead(2, 5.5, { spread: 0.5, up: 0.5, at: (x, z) => (Math.hypot(x - 132, z - 54) < 5 ? floor(x, z, 0) : null) }); if (!p) return null; const at = [0.4, 1.7, 2.9, 5.6]; let n = 0;
    return { secs: 9, at: V(p.x, p.y + 1, p.z), need: 1.5, step(t) { while (n < 4 && t > at[n]) { const x = p.x + some(-0.5, 0.5), z = p.z + some(-0.5, 0.5); bits(a_.set(x, p.y + 5.4, z), 3, 0xf0b468, { speed: 0.35, size: 0.18, life: 1.3, g: 9, up: 0, drag: 0.1 }); const q = V(x, p.y, z); setTimeoutIn(1.05, () => cue('nut', { n: 2 }, q)); n++; } } };
  });
  const later = []; const setTimeoutIn = (s, go) => later.push({ t: s, go });

  // The hill's foot: Tally's toll bar dips, and lifts again. There's nobeast at it.
  first('bar', 'hillfoot', () => {
    const p = V(98, 3, 10.4); if (!bar || !seen(p, 4, 26, 0.95)) return null;
    return { secs: 7, at: p, need: 1.5, step(t) { const k = sm((t - 0.5) / 2.2) * (1 - sm((t - 3.6) / 1.4)); bar.g.quaternion.setFromAxisAngle(bar.axis, -0.5 * k - (t > 5 ? Math.sin((t - 5) * 9) * 0.03 * Math.max(0, 1 - (t - 5)) : 0)); if (t > 0.4 && !this.a) { this.a = 1; cue('timber', { v: 0.8 }, p); } if (t > 5 && !this.b) { this.b = 1; cue('knock', {}, p); } }, end() { bar.g.quaternion.identity(); } };
  });

  // Tithe Hill: a lark goes up off the strips, singing, until there's only the song.
  const lark = () => {
    const p = ahead(4.5, 9.5); if (!p) return null;
    return { secs: 17, need: 0.6, at() { return this.b?.p; }, step(t) { if (!this.b) { this.b = bird(p.x, p.y + 0.1, p.z, { hue: 0xc8a468, size: 0.95, speed: 2, beat: 26, turn: 4, aim(b, s) { b.speed = 2 + s * 0.4; b.to.set(p.x + Math.sin(s * 0.9) * 1.6, p.y + 40, p.z + Math.cos(s * 0.9) * 1.6); b.k = clamp((15 - s) / 3); } }); this.q = 0.6; cue('flutter', { n: 1, size: 0.4 }, p); } if (t > this.q) { this.q = t + 2.4; cue('lark', { t }, this.b.p); } }, end() { letGo([this.b]); } };
  };
  first('lark', 'hill', lark, (c) => c.day && !c.siege && c.wind < 1.6);
  // By night, from the hill: the lights up to the Granary go out one by one, in order, and each takes as long as the last.
  const count = () => {
    const row = LAMPS.filter((l) => l.tally && l.on && l.up); if (row.length < 7 || row.filter((l) => seen(l.glow.p, 5, c.siege ? 95 : 75, 0.95)).length < (c.siege ? 3 : 1)) return null; // (three of them at least, or it isn't a row)
    return { secs: 16, need: 3, at: () => row.some((l) => seen(l.glow.p, 5, 95, 1)), step(t) { row.forEach((l, i) => { const off = 0.8 + i * 0.9, on = 9 + i * 0.9; l.on = t > off && t < on ? 0 : 1; if (t > off && !l.said) { l.said = 1; cue('tick', { far: 1 }, l.glow.p); } else if (t > on && l.said === 1) { l.said = 2; cue('tick', { far: 1 }, l.glow.p); } }); }, end() { for (const l of row) { l.on = 1; l.said = 0; } } };
  };
  first('count', 'hill', count, (c) => c.dark || c.siege);
  for (const place of ['library', 'ashbridge', 'hillfoot']) first(`count/${place}`, place, count, (c) => c.siege, 'siegecount'); // and the night she comes for him, from as far off as they can be told apart

  // The Tithe Barn: white doves off the yard, a clap of them, round once and over the roof.
  first('doves', 'barn', () => {
    const p = ahead(5.5, 13, { up: 0.2 }); if (!p) return null; const from = grass(10, 2.2, p); if (from.length < 5) return null; const l = from.map((q) => bird(q.x, q.y + 0.05, q.z, { hue: DOVE, size: 0.72 }));
    return { secs: 14, need: 1, at() { return this.l?.some((b) => !b.gone && seen(b.p, 0, 60, 1)); }, step(t) { if (!this.a && (t > 3.4 || flat(P.pos, p) < 5)) { this.a = 1; letGo(l); this.l = upAll(from, { hue: DOVE, size: 0.72, speed: 9, round: 7, high: 7, secs: 8.5, away: true, beat: 17, spread: 0.3 }); cue('flutter', { n: 10, size: 0.8 }, p); } }, end() { letGo(l); letGo(this.l); } };
  }, (c) => !c.dark && !c.siege);
  first('barnlights', 'barn', count, (c) => c.dark);

  // The Granary, with nobeast to count it: a bin lets a little grain go. A sparrow comes for it.
  first('grain', 'granary', () => {
    const y = lib.arenas['place/granary'].floor, p = V(98.7, y + 2.1, -53.4); if (!seen(p, 2.5, 18, 0.95)) return null; const f = V(99.1, y, -53.4);
    return { secs: 14, at: p, need: 2, step(t) { if (t < 4 && any() < 0.8) trickle(a_.set(p.x + some(-0.05, 0.05), p.y, p.z), 0xf0c04c, 2, { life: 0.7 }); if (!this.a) { this.a = 1; cue('pour', {}, p); } if (t > 5 && !this.b) { this.b = bird(f.x + 4, y + 5, f.z + 3, { hue: BROWN, size: 0.7, speed: 5, beat: 24, turn: 4, aim(b, s) { if (s > 6) { b.to.set(f.x + 5, y + 7, f.z + 4); b.k = clamp(8 - s); return; } b.to.set(f.x, y + 0.1, f.z); if (b.p.distanceTo(b.to) < 0.35) { b.p.copy(b.to); b.hold = b.aim; b.aim = null; } } }); cue('flutter', { n: 1, size: 0.4 }, f); } if (t > 10.5 && this.b?.hold && !this.b.aim) { this.b.t = 6; this.b.aim = this.b.hold; cue('flutter', { n: 1, size: 0.4 }, f); } }, end() { letGo([this.b]); } };
  });

  // The Burning: a line of embers wakes under the ash, one after the next, as if something breathed along it.
  const embers = () => {
    const f = facing(), g = f + (any() < 0.5 ? 1.1 : -1.1), m = ahead(5, 12, { spread: 0.3 }); if (!m) return null; const row = []; for (let i = 0; i < 11; i++) { const u = (i - 5) * 1.05, x = m.x + Math.sin(g) * u + some(-0.3, 0.3), z = m.z + Math.cos(g) * u + some(-0.3, 0.3), y = lib.height(x, z); row.push(light(x, y + 0.08, z, some(0.35, 0.6), i % 3 ? 0xff5a1c : 0xff8a30)); }
    return { secs: 7.5, at: m, need: 2, step(t) { row.forEach((l, i) => { l.k = swell(clamp(t - 0.4 - i * 0.36, 0, 2.4), 2.4, 0.4); if (l.k > 0.6 && any() < 0.02) bits(l.p, 1, 0xff8a3a, { speed: 0.5, size: 0.035, life: 1.2, g: -1, up: 1 }); }); if (!this.a) { this.a = 1; cue('ember', {}, m); } }, end() { for (const l of row) l.gone = true; } };
  };
  first('embers', 'burning', embers);

  // ================================================================ AFTER: the smaller ones, for a place she knows
  const at = (...ids) => ids.map((i) => `place/${i}`), GREEN = at('hedge', 'mill', 'lammas', 'fields', 'barrows', 'glow', 'hillfoot', 'hill', 'barn', 'rookery', 'library'), WOODS = at('mistwood', 'coppice', 'hedge'), WET = at('mill', 'carr', 'heron');
  // a mole's hill comes up, a paw's height, from her feet, while she's standing there
  after('molehill', GREEN, () => {
    if (idle < 4) return null; const p = ahead(1.5, 3.2, { spread: 0.85, off: 0.3, up: 0.1 }); if (!p) return null; const h = thing('hill' + (hills = (hills + 1) % 3), (B) => { B.lump(mats.wood, 0, -0.03, 0, 0.44, 0.27, 0.4, C(0x7a5c3e), { n: 9, rings: 2, cut: 0, jitter: 0.24, solid: false }); for (const [x, z] of [[0.38, 0.1], [-0.3, 0.26], [-0.16, -0.36]]) B.lump(mats.wood, x, -0.02, z, 0.14, 0.09, 0.12, C(0x8a6a48), { n: 5, rings: 1, cut: 0, jitter: 0.3, solid: false }); }); h.position.copy(p);
    return { secs: 6, step(t) { const heave = [0.3, 1.5, 2.6, 4.2].reduce((s, a, i) => s + sm((t - a) / 0.35) * [0.4, 0.25, 0.2, 0.15][i], 0); h.scale.set(0.5 + heave * 0.5, Math.max(0.02, heave), 0.5 + heave * 0.5); const n = heave > (this.n || 0) + 0.1; if (n) { this.n = heave + 0.05; bits(a_.set(p.x, p.y + heave * 0.3, p.z), 5, 0x6a5238, { speed: 0.9, size: 0.05, life: 0.5, up: 0.7 }); cue('earth', {}, p); } } }; // it stays
  }, (c) => c.day && !c.snow, 1.2);
  let hills = 0;
  after('hare2', at('fields', 'barrows', 'hill', 'ridge', 'lammas'), hare, (c) => !c.dark);
  after('covey2', at('fields', 'barrows', 'hillfoot', 'hill'), covey(), (c) => c.day && !c.siege);
  after('rooks2', at('rookery'), rooks, (c) => !c.burnt && !c.siege && !c.dark);
  after('door2', at('hedge'), doorShuts, null, 1.5);
  after('frame2', at('library'), frame(1.3, 10), (c) => c.wind > 1.1);
  after('apple2', at('lammas'), apple, (c) => /autumn|summer/.test(c.season));
  after('nut2', at('coppice'), nut);
  after('lantern2', WOODS, lampGoes(), (c) => c.dark || c.place === 'place/mistwood');
  after('skein2', GREEN.concat(at('ridge', 'tower', 'carr')), skein, (c) => c.day && !c.siege, 0.6);
  after('rings2', WET, ringOut, null, 1.4);
  after('kingfisher2', WET, kingfisher, (c) => c.day && !c.siege);
  after('moths2', at('glow', 'lammas', 'fields', 'coppice'), moths, (c) => /spring|summer/.test(c.season) && c.day);
  after('crow2', at('ashbridge', 'ridge', 'barrows', 'burning', 'hillfoot'), caller('crow', 5, 11, open), (c) => !c.dark && !c.siege, 0.8);
  after('lark2', at('fields', 'barrows'), lark, (c) => /spring|summer/.test(c.season) && c.day && !c.siege);
  after('count2', at('hill', 'hillfoot', 'barn', 'ashbridge'), count, (c) => c.dark || c.siege);
  after('embers2', null, embers, (c) => c.burnt && c.out);
  // every rook there is, going home over her head as the light goes
  after('roost', GREEN.concat(at('mistwood', 'ridge')), () => { const to = V(-92, 12, -52); if (flat(P.pos, to) < 45) return null; return { secs: 13, step(t) { if (!this.l) this.l = over(to, 15, { high: 3, size: 1.05, speed: 6.5, wide: 9 }); this.n = this.n ?? 0; if (t > 1 + this.n * 1.6 && this.n < 5) cue('rook', {}, this.l[this.n++].p); }, end() { letGo(this.l); } }; }, (c) => c.dusk && !c.siege && c.f.burnt.every((p) => p !== 'place/rookery'), 3);
  // the washing's taken in as the rain starts, by a vole with a basket of it already
  let washed = false;
  after('washing', at('hedge'), () => {
    if (washed || LINE.length < 4 || !seen(V(20.6, 1.6, 31.4), 4, 24, 0.95)) return null; const b = beast('vole', 'vole', { size: 0.95, held: ['basket'] }); b.rig.held = 'basket'; b.at(25.4, floor(25.4, 32.4, 0.4) ?? 0.2, 32.4, -Math.PI / 2); let n = 3; washed = true;
    return { secs: 17, step(t, dt) { const g = LINE[n]; if (n < 0) { if (walk(b, 27.6, 38.8, 2, dt)) b.off(); return; } if (this.w > 0) { this.w -= dt; b.step(dt, 'reach'); if (this.w < 0.35 && g.visible) { g.visible = false; cue('cloth', {}, g.position); } if (this.w <= 0) n--; return; } if (walk(b, g.position.x, 32.05, 1.9, dt)) { b.rig.root.rotation.y = Math.PI; this.w = 0.85; } }, end() { b.off(); for (const g of LINE) g.visible = false; } };
  }, (c) => c.rain > 0.25 && !c.dark, 6);
  // a log falls in the hearth
  after('log', at('library'), () => { const p = V(lib.hearth.x, lib.hearth.y ?? 0.9, lib.hearth.z); if (!seen(p, 1, 10, 0.95)) return null; return { secs: 3, step(t) { if (!this.a) { this.a = 1; cue('settle', {}, p); } const n = t < 0.12 ? 5 : t > 0.3 && t < 0.42 ? 3 : 0; if (n) bits(a_.set(p.x + some(-0.2, 0.2), p.y + 0.15, p.z - 0.2), n, any() < 0.5 ? 0xffb040 : 0xff8428, { speed: 1, size: 0.05, life: 1.3, g: -0.6, up: 1.7, drag: 1.2 }); } }; }, (c) => !c.out, 1.4);
  // far off, somebeast plays the tune, badly, and gives it up
  after('offkey', GREEN.concat(at('carr', 'ridge', 'mistwood')), () => { const a = facing() + some(-1.6, 1.6), p = V(P.pos.x + Math.sin(a) * 30, P.pos.y + 1, P.pos.z + Math.cos(a) * 30); if (X.sys.sound?.playing) return null; return { secs: 9, step() { if (!this.a) { this.a = 1; cue('offkey', { far: 1 }, p); } } }; }, (c) => c.rain < 0.3 && !c.siege, 0.9);
  // a tree lets go of all it had left, in one breath
  after('leaffall', at('hedge', 'library', 'hill', 'lammas', 'mill', 'hillfoot'), () => { const p = ahead(6, 15, { spread: 0.5, tries: 30, at: (x, z) => { const y = open(x, z); return y !== null && sky.covered?.({ x, y: y + 1, z }) ? y : null; } }); if (!p) return null; const hue = [0xd89a34, 0xb8642c, 0xc8b040]; return { secs: 6, step(t) { if (t < 2.6) for (let i = 0; i < 2; i++) bits(a_.set(p.x + some(-2.4, 2.4), p.y + some(4, 6.5), p.z + some(-2.4, 2.4)), 1, hue[i % 3], { speed: 0.6, size: 0.075, life: 3.2, g: 1.1, up: 0, drag: 0.9 }); if (!this.a) { this.a = 1; cue('leaves', { n: 10 }, a_.set(p.x, p.y + 4, p.z)); } } }; }, (c) => /autumn/.test(c.season) && !c.siege);
  // snow comes off a bough
  after('snowfall', WOODS.concat(at('library', 'lammas', 'mill')), () => { const p = ahead(5, 12, { spread: 0.5 }); if (!p) return null; return { secs: 3, step(t) { if (t < 0.35) bits(a_.set(p.x + some(-0.6, 0.6), p.y + 4.2, p.z + some(-0.6, 0.6)), 5, 0xf4f6fa, { speed: 0.7, size: 0.13, life: 1.1, g: 7, up: 0.1, drag: 0.3 }); if (t > 0.8 && !this.a) { this.a = 1; cue('snowfall', {}, p); bits(a_.set(p.x, p.y + 0.1, p.z), 10, 0xf4f6fa, { speed: 1.6, size: 0.09, life: 0.8, g: 3, up: 0.3 }); } } }; }, (c) => c.snow > 0.1 || /winter/.test(c.season));
  // somebeast on their way home with a lantern, a good way off. More of them, the more of Mercy is home
  after('homeward', at('hedge', 'fields', 'lammas', 'hillfoot', 'library', 'mill', 'barrows'), () => {
    const kind = ['vole', 'mouse', 'shrew', 'mole', 'hedgehog'][Math.floor(any() * 5)], p = ahead(15, 28, { spread: 0.5, up: 0.8, tries: 24 }); if (!p) return null;
    const clearWay = (f) => { let n = 0; while (n < 13 && open(p.x + Math.sin(f) * (n + 1) * 1.5, p.z + Math.cos(f) * (n + 1) * 1.5) !== null) n++; return n; }, f = [1.35, -1.35, 0.7, -0.7].map((o) => facing() + o).sort((a, b) => clearWay(b) - clearWay(a))[0]; if (clearWay(f) < 7) return null; const b = beast(`home/${kind}`, kind, { size: 0.95, held: ['lantern'] }); b.rig.held = 'lantern'; b.at(p.x, p.y, p.z, f); const l = light(p.x, p.y + 0.8, p.z, 0.75, RUSH);
    return { secs: 15, step(t, dt) { const r = b.rig.root, x = r.position.x + Math.sin(f) * 2, z = r.position.z + Math.cos(f) * 2; if (open(x, z) === null) { this.stop = 1; b.step(dt, null, 0); } else walk(b, x, z, 1.35, dt); l.p.set(r.position.x + Math.sin(f) * 0.25, r.position.y + 0.7, r.position.z + Math.cos(f) * 0.25); l.k = clamp(t) * clamp((15 - t) / 1.5) * (0.85 + 0.1 * Math.sin(t * 8)); if (t > 13.6 && !this.w) { this.w = 1; } }, end() { l.gone = true; b.off(); } };
  }, (c) => (c.dark || c.dusk) && c.home > 0 && !c.siege && any() < 0.3 + c.home * 0.1, 2);
  // The way through the Long Hedge that she cut: somebeast has the use of it already, by day, with a basket. Out of the wood by it and along to
  // Thrift's, when she can see it from where she is; or a good way off and coming, by her, and home. It has a look at her, either way
  let gapT = 0; const byGap = () => {
    if (time < gapT) return null; gapT = time + 1.2; // (it feels its whole way first, so not at every look)
    const X0 = -156, to = flat(P.pos, { x: X0, z: 46 }); if (G.one('way/lammas/mistwood', 'state') !== 'open' || to < 8 || to > 90) return null; let by = null, from = null;
    const free = (L) => { for (let k = 0; k < L.length - 1; k++) { const [x, z] = L[k], [x1, z1] = L[k + 1], n = Math.ceil(Math.hypot(x1 - x, z1 - z)); for (let i = 0; i < n; i++) { const px = lerp(x, x1, i / n), pz = lerp(z, z1, i / n), y = open(px, pz); if (y === null || X.solidBetween(a_.set(px, y + 0.5, pz), b_.set(lerp(x, x1, (i + 1) / n), y + 0.5, lerp(z, z1, (i + 1) / n)))) return false; } } return true; };
    if (to < 60 && seen(V(X0, 1.1, 46), 8, 60, 0.92)) {
      from = [X0, [44, 41, 38, 34].find((z) => !inView(V(X0, 0.8, z), 0, 999, 1.1)) ?? 30]; const on = [[X0, 47], [-160, 47.4], [-168, 50], [-173.5, 66]]; by = free(on) ? on : [[X0, 47], [X0 + 3, 47.6]];
    } else for (let i = 0; i < 12 && !by; i++) {
      const f = X.speed > 1 ? P.face : facing(), a = f + some(-0.2, 0.2), d = some(40, 55), u = X.speed / (X.speed + 2.1), s = i % 2 ? 2.4 : -2.4, x = P.pos.x + Math.sin(a) * d, z = P.pos.z + Math.cos(a) * d; // (by her about where they'll meet)
      const L = [[x, z], [P.pos.x + Math.sin(f) * d * u + Math.cos(f) * s, P.pos.z + Math.cos(f) * d * u - Math.sin(f) * s], [X0, 47]]; if (x > -170 && x < -64 && z > 47 && free(L)) { from = L[0]; by = [L[1], L[2], [X0, 31], [X0 + 3, 29]]; }
    }
    if (!by) return null; const b = beast('vole', 'vole', { size: 0.95, held: ['basket'] }), r = b.rig.root; b.rig.held = 'basket'; b.at(from[0], floor(from[0], from[1], 1) ?? 0, from[1], Math.atan2(by[0][0] - from[0], by[0][1] - from[1])); let n = 0, w = 0;
    return { secs: 60, need: 1.2, at: () => (flat(r.position, P.pos) < 32 ? r.position : null), step(t, dt) {
      const d = flat(r.position, P.pos); if (w ? w < 1.3 : d < 7 || (n === 1 && by[1][1] > 40 && by[0][1] === 47)) { w += dt; const f = Math.atan2(P.pos.x - r.position.x, P.pos.z - r.position.z) - r.rotation.y; r.rotation.y += Math.atan2(Math.sin(f), Math.cos(f)) * Math.min(1, dt * 6); b.step(dt, null, 0); return; }
      if (n < by.length && walk(b, ...by[n], 2.1, dt)) n++; else if (n === by.length) b.step(dt, null, 0); if ((n > 2 || d > 45 || (w && d > 12)) && !inView(V(r.position.x, r.position.y + 0.5, r.position.z), 0, 999, 1.1)) this.secs = 0;
    }, end() { b.off(); } };
  };
  first('gap', 'lammas', byGap, (c) => c.day && !c.siege, 'gap'); after('gap2', at('lammas'), byGap, (c) => c.day && !c.siege, 1.5);
  // a small somebeast looks round a tree at her, and is gone again
  after('peep', at('hedge', 'library', 'lammas', 'coppice', 'carr', 'mill'), () => {
    const f = facing(), eye = camera.position; let hit = null; for (let i = 0; i < 24 && !hit; i++) { const a = f + (i % 2 ? 1 : -1) * (0.13 + (i >> 1) * 0.026), d = clearAt(eye, a, 20); if (d > 7.5 && d < 14.5) for (const s of [1, -1]) if (clearAt(eye, a + s * 0.075, 20) > d + 1.6) { hit = [a, d, s]; break; } } if (!hit) return null;
    const [a, d, s] = hit, D = d + 1.1, at_ = (w) => [eye0.x + Math.sin(a + s * w) * D, eye0.z + Math.cos(a + s * w) * D], [hx, hz] = at_(-0.01), [ox, oz] = at_(0.052 * 14 / D), y = open(ox, oz), y2 = open(hx, hz) ?? y; if (y === null) return null; const kid = ['vole', 'mouse', 'hedgehog'][Math.floor(any() * 3)], b = beast(`kid/${kid}`, kid, { size: 0.76 }); b.at(hx, y2, hz, 0);
    return { secs: 6, step(t, dt) { const k = sm((t - 0.4) / 0.5) * (1 - sm((t - 3.9) / 0.22)), r = b.rig.root; r.position.set(lerp(hx, ox, k), lerp(y2, y, k), lerp(hz, oz, k)); r.rotation.y = Math.atan2(P.pos.x - r.position.x, P.pos.z - r.position.z); b.step(dt, t > 2.2 && t < 3.3 && c.home > 1 ? 'wave' : null, 0); if (t > 3.9 && !this.a) { this.a = 1; cue('scurry', { n: 5 }, r.position); } }, end() { b.off(); } };
  }, (c) => c.day && !c.siege && c.home > 0, 1.3);
  // moths, at her lantern
  after('lampmoths', null, () => { if (idle < 2) return null; return { secs: 14, step() { if (!this.l) this.l = [0, 1, 2].map((i) => bird(P.pos.x + 2, P.pos.y + 2, P.pos.z + i, { hue: MOTH, size: 0.16, speed: 2.4, beat: 30, turn: 7, aim(b, t) { const a = t * (1.6 + i * 0.4) + i * 2; b.to.set(P.pos.x + Math.cos(a) * (0.6 + i * 0.2), P.pos.y + 1.1 + Math.sin(t * 2.3 + i) * 0.4 + (t > 11 ? (t - 11) * 2 : 0), P.pos.z + Math.sin(a) * (0.6 + i * 0.2)); b.k = clamp(13.5 - t); } })); }, end() { letGo(this.l); } }; }, (c) => c.dark && c.out && c.rain < 0.1 && !/winter/.test(c.season) && c.f.has?.('tool/lantern'), 1.2);

  // ================================================================ THE WAY: what draws her on
  // By people.next(): where it is; what goes over toward it; what's heard from there; and what shows, in the fog or the
  // dark, above it. `birds` are [how many, hue, size, beat, glide].
  const T = lib.tower, WAY = {
    gnaw: { p: [-13.2, 3, 50.6], cue: 'millknock' },
    lantern: { p: [-134.5, 8, -39], glow: [WORM, 6, 5], birds: [3, MOTH, 0.5, 9, 0], cue: 'reedcall' },
    book: { p: [-12, 1, 8], cue: 'page' }, pole: { p: [-160, 5, -1], glow: [WORM, 4, 4], birds: [2, BROWN, 0.6, 18, 0], cue: 'sticks' },
    buzzard: { p: [65.4, 16, -1.1], soar: [0x6a4a2c, 2.3], cue: 'kee' },
    ratking: { p: [81, 4, 55], birds: [7, ROOK, 0.75, 14, 0], cue: 'pans' },
    chalk: { p: [-91, 6, -35], birds: [5, 0xd8d4c8, 0.75, 9, 0], cue: 'drumfeet' }, carr: { p: [111, 4, 63], glow: [RUSH, 2, 3], birds: [3, GOOSE, 1.1, 10, 0], cue: 'rustle' },
    coracle: { p: [111, 4, 63], glow: [RUSH, 3, 3], birds: [3, GOOSE, 1.1, 10, 0], cue: 'mallet' },
    rope: { p: [5.6, 4, 12.8], glow: [RUSH, 2, 3], birds: [3, BROWN, 0.6, 18, 0], cue: 'rustle' }, // the hedge folk, on the Library's lawn (people.js, folk/hedge/lawn). It pointed at the Hares
    tower: { p: [T.x, T.top + 3, T.z], birds: [9, ROOK, 0.65, 13, 0], cue: 'daw' },
    hollowhorn: { p: [108.5, 14, -18.2], birds: [1, 0xf4e8cc, 1.9, 5.5, 0.35], cue: 'screech' },
    ninefold: { p: [-156, 11, -54], birds: [20, 0x2a2630, 0.7, 18, 0], cue: 'stone' },
    stillwater: { p: [12, 9, 72], birds: [1, 0xa4b0bc, 2.5, 4, 0.2], cue: 'croak' },
    brackwater: { p: [132, 10, 54], birds: [6, 0x6a6a5c, 0.95, 17, 0], cue: 'boom' },
    springhead: { p: [132, 10, 54], glow: [WORM, 4, 4], birds: [6, ROOK, 0.65, 13, 0], cue: 'daw' }, // the jackdaws land on the pollard, and the way down is under it
    lammas: { p: [0, 3, 0], glow: [RUSH, 3, 4], birds: [5, ROOK, 0.75, 13, 0], cue: 'daw' }, // (over the hearth there, wherever the land has it: below)
    oldsmoke: { p: [181, 7, 18], glow: [0xff4a14, 1, 9], birds: [4, ROOK, 0.8, 13, 0], cue: 'cough' },
    casting: { p: [20.4, 6, 13.6], glow: [0xff7a2a, 2, 5], cue: 'mallet' }, granary: { p: [106.6, 11, -40], row: 1, cue: 'tick' }, ledger: { p: [106.6, 11, -40], row: 1, cue: 'tick' },
    ring: { p: [T.x, T.top + 3, T.z], birds: [9, ROOK, 0.65, 13, 0], cue: 'timber' }, eat: { p: [-12, 8, 20], glow: [RUSH, 2, 3], cue: 'ladle' }, held: { p: [-12, 8, 20], glow: [RUSH, 2, 3], cue: 'ladle' },
  };
  Object.defineProperty(WAY, 'left', { enumerable: true, get() { const l = X.sys.finds?.left?.[0], p = l?.pos; return p ? { p: [p.x, p.y + 2.5, p.z], glow: [0xffe0a0, 3, 3], birds: [3, ROOK, 0.75, 13, 0], cue: 'daw' } : null; } }); // something she's won is still lying there
  { const h = X.sys.hearths?.list?.find((q) => q.place === 'place/lammas'); if (h) WAY.lammas.p = [h.pos.x, h.pos.y + 2.5, h.pos.z]; else delete WAY.lammas; }
  const led = () => { try { return X.sys.people?.unfound?.() || null; } catch { return null; } }, nextIs = () => { try { return led() || X.sys.people?.next?.(); } catch { return null; } };
  function way(id) {
    const w = WAY[id]; if (!w) return null; const p = V(...w.p), d = flat(p, P.pos); if (d < 16) return null;
    if (w.row) { const row = LAMPS.filter((l) => l.tally && l.up); if (row.length) return { secs: 13, step(t) { row.forEach((l, i) => { const k = t > 0.6 + i * 0.7 && t < 12; if (k && !l.on) { l.on = 1; l.mine = 1; cue('tick', { far: 1 }, l.glow.p); } else if (!k && l.mine) { l.on = 0; l.mine = 0; } }); }, end() { for (const l of row) if (l.mine) { l.on = 0; l.mine = 0; } } }; }
    const ls = w.glow ? Array.from({ length: w.glow[1] }, (_, i) => { const l = light(p.x + Math.cos(i * 2.4) * i * 1.3, p.y, p.z + Math.sin(i * 2.4) * i * 1.3, w.glow[2] * 0.3, w.glow[0]); l.far = true; return l; }) : [];
    return { secs: 13, step(t) {
      if (!this.a) { this.a = 1; cue(w.cue, { way: 1, n: 12, v: 1 }, p); if (w.birds && !c.siege && (!c.dark || id === 'hollowhorn')) { const [n, hue, size, beat, glide] = w.birds; this.l = over(p, n, { hue, size, beat, glide, high: n === 1 ? 3.2 : 2.8, speed: n === 1 ? 5.5 : 7.5 }); } }
      if (w.soar && !this.l) { const k = Math.min(1, 27 / d), x = P.pos.x + (p.x - P.pos.x) * k, z = P.pos.z + (p.z - P.pos.z) * k; this.l = [bird(x, P.pos.y + 5, z, { hue: w.soar[0], size: w.soar[1], glide: 0.95, speed: 6.5, beat: 5, turn: 1.2, aim(b, s) { b.to.set(x + Math.cos(s * 0.75) * 7, 5 + b.y0 + s * 0.15, z + Math.sin(s * 0.75) * 7); b.k = clamp(s) * clamp(12.5 - s); }, y0: P.pos.y })]; }
      ls.forEach((l, i) => { const s = t - 0.8 - i * 0.6; l.k = s < 0 ? 0 : swell(Math.min(s, 9), 9, 0.3) * (0.7 + 0.3 * Math.sin(t * 1.7 + i * 2)); l.p.y = p.y + (w.glow[0] === WORM ? s * 0.45 + Math.sin(t + i) * 0.4 : 0); });
    }, end() { letGo(this.l); for (const l of ls) l.gone = true; } };
  }

  // ---- the mill, on the first morning and until Gnaw's down: its north windows lit, somebeast going by behind them, and
  // the stones knocking on the wind. The nearer she is the less it's for finding.
  // It knocks often for her first couple of minutes with the blade, then seldom, and comes back when she next goes out by the south gate.
  let knockAt = 0, knocks = 0, within = true, by = 0; const GATE = lib.gates?.find((g) => g.side === 'south')?.p;
  function mill(dt) {
    const d = Math.hypot(P.pos.x + 13.2, P.pos.z - 54.9), up = c.down && !c.down.has('gnaw'), near = d < 95 && P.pos.y > -2;
    if (!near) { for (const l of PANES) l.k = 0; return; }
    by += dt; const gone = (i) => { const s = (by + i * 1.1) % 13; return up && s < 1.1 ? 1 - 0.75 * Math.sin((s / 1.1) * Math.PI) : 1; };
    PANES.forEach((l, i) => { l.k = (up ? 0.5 + 0.45 * clamp((d - 10) / 20) : 0.4) * gone(i) * (0.94 + 0.06 * Math.sin(time * 5 + i * 3)); });
    if (GATE && within !== P.pos.z < GATE.z) { within = !within; if (!within && knocks > 8 && Math.abs(P.pos.x - GATE.x) < 6) { knocks = 8; knockAt = Math.min(knockAt, time + 2); } }
    if (up && time > knockAt && d > 13 && !busy()) { knockAt = time + 6; if (facts().has?.('tool/blade')) { knocks++; knockAt = time + some(8, 14) * clamp(1 + (knocks - 13) * 0.35, 1, 4.2); cue('millknock', { way: 1 }, V(-13.2, 3, 54.9)); } }
    if (up || !wheel) return; const v = 0.42; turned += dt * v; if (turned > TAU) turned -= TAU;
  }

  // ---- the kitchen, from the green: warm in at the front of it, and the ladle on the side of the pot, till she's been in.
  // (Its chimney's smoke is hearths.js's, and what's said in there when she's heard on the grass is people.js's.)
  const DOORWAY = (() => { const l = light(lib.hearth.x + 0.4, 1.7, lib.hall.z0 + 1.1, 2.2, RUSH); l.far = true; return l; })(); let ladleAt = 0, ladles = 0;
  function kitchen(dt) {
    const d = flat(P.pos, DOORWAY.p), on = c.place === LIBRARY && !c.siege && P.pos.y < 14, want = on && !lib.indoors(P.pos) ? clamp((d - 6) / 8) * (c.dark || c.dusk ? 0.8 : 0.42) : 0; DOORWAY.k += (want * (0.94 + 0.06 * Math.sin(time * 6)) - DOORWAY.k) * Math.min(1, dt * 2);
    if (!on || d > 60) return;
    if (time > ladleAt && d > 9 && d < 40 && !busy() && !lib.indoors(P.pos)) { ladleAt = time + some(9, 15) * (1 + ladles * 0.25); if (body.flag('said/tamsin/first') || body.flag('ate')) ladleAt = time + 60; ladles++; cue('ladle', { way: 1 }, V(lib.table.x, 1, lib.table.z)); }
  }

  // ================================================================ THE FIRST MORNING
  // Dark, and the fire. Then the hall, with the light coming in at the door, Rue at her book, somebeast humming what they
  // can remember of a tune, and a page asleep on the flags. She sits up. Then it's hers, from where the ordinary camera
  // already is. Any key, click, stick or touch and it's hers at once.
  let wake = null, shaft = null;
  const glass = document.getElementById('glass'), pads = document.getElementById('touch'); // her thumbs' buttons aren't on the glass
  const SHOT = { eye: V(-14.1, 0.9, 15.9), eye2: V(-13.6, 0.86, 16.4), at: V(-10.6, 0.52, 19.5), at2: V(-10.75, 0.64, 19.4) };
  function beginWaking() {
    if (wake || G.at() !== LIBRARY || P.mode !== 'walk') return;
    wake = { t: 0, k: 0, st: 0, motes: Array.from({ length: 16 }, () => { const l = light(some(-13.6, -10), some(0.4, 2.6), some(16, 20), some(0.03, 0.055), 0xffe8b8); l.s = some(0.4, 1); l.ph = any() * TAU; return l; }), q: new THREE.Quaternion(), p: V(0, 0, 0) };
    X.hushed = true; X.fade = 1; if (glass) { glass.style.transition = 'none'; glass.style.opacity = '0'; } if (pads) { pads.style.transition = 'none'; pads.style.opacity = '0'; pads.style.visibility = 'hidden'; } // (hidden, not only clear, so a touch there ends this like any other)
    X.ride({ kind: 'sleep', pts: [[P.pos.clone().setY(P.pos.y + 1e-3), 0]] }); X.view = lens; X.sys.sound?.quiet?.(26);
    if (!shaft) { // the light from the door, down through the dust
      const p = [], q = [], k = [], add = (a, b, d, e, va, vb, vd, ve) => { for (const [v, c1] of [[a, va], [b, vb], [d, vd], [a, va], [d, vd], [e, ve]]) { p.push(...v); k.push(c1, c1 * 0.86, c1 * 0.6); } }; void q;
      for (let i = 0; i < 4; i++) { const x = -12.9 + i * 0.6, w = 0.12 + (i % 2) * 0.1; add([x, 3.1, 14.2], [x + 0.75, 3.1, 14.2], [x + 1.6, 0.02, 19.2], [x + 0.85, 0.02, 19.2], 0, w, 0, w * 0.55); add([x + 0.35, 3.3, 14.2], [x + 0.35, 1.9, 14.2], [x + 1.3, 0.02, 17.8], [x + 1.3, 0.02, 19.8], 0, w, w * 0.4, 0); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(k, 3));
      shaft = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false })); shaft.renderOrder = 6; layer.add(shaft);
    }
    shaft.visible = true; shaft.material.color.setScalar(0);
  }
  const OUT = 8.4; // when the ordinary camera begins to take over
  const pressed = () => Object.keys(input.hit).length > 0 || input.any || Math.hypot(...input.move) > 0.3;
  function lens(view) {
    const w = wake; if (!w) { if (X.view === lens) X.view = null; return; }
    const k = sm(Math.min(w.t, OUT) / OUT), tall = Math.max(0, 1.25 - view.aspect) * 0.8;
    a_.copy(SHOT.eye).lerp(SHOT.eye2, k); b_.copy(SHOT.at).lerp(SHOT.at2, k); if (tall) a_.sub(b_).multiplyScalar(1 + tall * 0.35).add(b_);
    w.p.copy(view.position); w.q.copy(view.quaternion); view.position.copy(a_); view.lookAt(b_);
    if (w.k > 0) { const e = sm(w.k); view.position.lerp(w.p, e); view.quaternion.slerp(w.q, e); }
  }
  function stepWaking(dt) {
    const w = wake; w.t += dt;
    if (!w.out && (w.t > OUT || (w.t > 0.35 && pressed()))) { w.out = w.t > OUT ? 2 : 0.75; w.from = X.fade; if (w.st < 3) { w.st = 3; P.path && (P.path.kind = 'sit'); } }
    input.hit = {}; // what she presses here is for this
    if (w.out) { w.k += dt / w.out; X.fade = Math.max(0, w.from * (1 - w.k * 2.2)); if (w.k > (w.out > 1 ? 0.4 : 0.25) && P.mode === 'rope') X.stand(P.pos.clone().setY(P.pos.y)); }
    else X.fade = 1 - sm((w.t - 2.1) / 2.6);
    const lit = sm((w.t - 2.4) / 3) * (w.out ? 1 - clamp(w.k) : 1); shaft.material.color.setScalar(lit);
    for (const l of w.motes) { l.p.x += Math.sin(time * 0.5 * l.s + l.ph) * dt * 0.09; l.p.y += Math.sin(time * 0.35 + l.ph * 2) * dt * 0.06 - dt * 0.012; l.p.z += Math.cos(time * 0.4 * l.s + l.ph) * dt * 0.09; l.k = lit * (0.35 + 0.65 * Math.sin(time * 0.9 * l.s + l.ph) ** 2); }
    const steps = [[0.7, () => cue('settle', {}, lib.hearth)], [2.9, () => cue('hum', {}, V(-15.6, 1, 19.4))], [5.2, () => cue('page', {}, V(-9.4, 0.8, 19.6))], [6.5, () => { if (P.path) P.path.kind = 'sit'; cue('cloth', {}, P.pos); }]];
    while (w.st < steps.length && w.t >= steps[w.st][0] && !w.out) steps[w.st++][1]();
    if (w.out && w.k >= 1) endWaking();
  }
  function endWaking() {
    const w = wake; wake = null; for (const l of w.motes) l.gone = true; shaft.visible = false; X.fade = 0; X.hushed = false; if (X.view === lens) X.view = null; if (P.mode === 'rope') X.stand(P.pos.clone());
    if (glass) { glass.style.transition = 'opacity .9s'; glass.style.opacity = '1'; } if (pads) { pads.style.transition = 'opacity .9s'; pads.style.opacity = pads.style.visibility = ''; } came = time; due = time + 40;
  }
  bus.on('begin', (d) => { if (d?.fresh && X.FROM === 'start' && (!X.Q.has('manual') || X.Q.has('waking'))) beginWaking(); });

  // ================================================================ when
  let place = null, came = 0, due = 30, tick = 0, now = null, idle = 0, callAt = 0, rest = 0, visits = 0, rnd = seeded('0');
  const lately = [], again = new Map(); // again: a first she missed, and when it may be tried once more
  const fits = (m) => (m.first && !Array.isArray(m.place) ? m.place === c.place : !m.place || m.place.includes(c.place)) && (!m.when || m.when(c));
  function start(m, r) { now = { m, r, t: 0, saw: 0, eye: 0, spoiled: false }; lately.push(m.id); if (lately.length > 5) lately.shift(); r.step?.(0, 1 / 60); }
  /** One wonder on the heels of another is a show. After any of them it's quiet a while, whatever else there is to see. */
  function finish() {
    const n = now, m = n.m; now = null; n.r.end?.(); due = time + 70 + rnd() * 110; callAt = Math.max(callAt, time + 25); rest = time + 18;
    if (m.first) { if (!n.spoiled && (!n.r.at || n.saw >= (n.r.need ?? 0.9))) body.flag(m.key, true); else again.set(m.id, time + 40); }
  }
  /** Did she have it in sight, and leave to look? A first is only had if she did. */
  function witness(dt) {
    const n = now; if (!n?.m.first || (n.eye -= dt) > 0) return; n.eye = 0.1;
    if (X.sys.combat?.inFight || P.mode === 'fall' || roused()) n.spoiled = true;
    const p = typeof n.r.at === 'function' ? n.r.at() : n.r.at; if (p && (p === true || seen(p, 0, 90, 1))) n.saw += 0.1;
  }
  function arrive() { place = c.place; came = time; idle = 0; visits = (body.flag(`came/${place}`) || 0) + 1; body.flag(`came/${place}`, visits); rnd = seeded(`${place}/${visits}/${body.s.weeks}`); due = Math.max(due, time + (rnd() < 0.7 ? 9 + rnd() * 34 : 90)); }
  let called = null, calls = 0; bus.on('wake', () => { if (led()) { called = null; callAt = Math.min(callAt, time + 5); } });
  function direct() {
    look(); openWell(); cleared(); if (c.place !== place) arrive(); if (now?.m.id !== 'feast/rushes') strew(+(laid() && flat(P.pos, SILL) < 60));
    if (wasDark === null) stepLamps(0, c);
    // set the scene where she can't see it being set
    if (c.place === 'place/hedge' || flat(P.pos, { x: 25, z: 40 }) < 60) { const d = DOORS[visits % DOORS.length]; if (d && !DOORS.some((q) => q.open) && !now && !c.siege && c.rain < 0.6 && time > (d.next || 0) && hidden(V(d.x, d.y + 0.8, 40.3), 24)) { ajar(d, 1); d.next = time + 150; } }
    if (washed && c.rain < 0.05 && hidden(V(20.6, 1.6, 31.4), 34)) { washed = false; for (const g of LINE) g.visible = true; }
    if (now || busy()) return;
    if (time > rest && time - came > (X.speed > 2.5 ? 0.6 : 2.5)) for (const m of M) { if (!m.first || !fits(m) || body.flag(m.key) || time < (again.get(m.id) || 0)) continue; const r = m.go(c); if (r) { start(m, r); return; } }
    // she's stopped, or she's up where she can see: the next thing shows itself, and leaves it longer each time. The place's own first comes before it
    const high = c.place === 'place/tower' || P.pos.y - 0.3 > 6 && c.out;
    if (c.out && time > callAt && (time - came > 15 || body.flag(`seen/${c.place}`)) && (idle > 11 || (high && idle > 3) || (time - came > 6 && calls < 3 && led()))) { const n = nextIs(), r = way(n); if (n !== called) { called = n; calls = 0; } callAt = time + (r ? some(50, 80) * Math.min(1 + calls++, 4) : 12); if (r) { start({ id: 'way' }, r); return; } }
    if (time < due) return; due = time + 6;
    const list = M.filter((m) => !m.first && fits(m) && !lately.includes(m.id)).map((m) => [m, Math.pow(rnd(), 1 / (m.much || 1))]).sort((a, b) => b[1] - a[1]);
    for (const [m] of list.slice(0, 4)) { const r = m.go(c); if (r) { start(m, r); return; } }
  }

  // The rope on the frame always moves a little when there's wind.
  function always(dt) {
    if (rope && flat(P.pos, rope.position) < 45) { const g = clamp((c.wind ?? 0.6) - 0.35, 0, 1.6) * 0.022, k = g + (sway + shook) * 0.16; shook = shook > 0.02 ? shook * Math.exp(-dt_ * 0.7) : 0; rope.rotation.set(Math.sin(time * 1.9) * k * 0.6, 0, Math.sin(time * 1.55 + 1) * k); }
    if (wheel && flat(P.pos, wheel.position) < 95) wheel.rotation.x = -turned;
    mill(dt); kitchen(dt); stepWorms(dt); stepLamps(dt, c);
  }

  look();
  const self = {
    /** Every moment there is, for a test: { id, place }. `way` ones are way/<what people.next() calls it>. */
    get list() { return [...M.map((m) => ({ id: m.id, place: Array.isArray(m.place) ? m.place[0] : m.place || 'anywhere', first: !!m.first })), ...Object.keys(WAY).map((k) => ({ id: `way/${k}`, place: 'the open', first: false })), { id: 'waking', place: LIBRARY, first: true }]; },
    /** Make one happen now, whatever the hour. False if there's nowhere for it where she's standing. */
    play(id) {
      look(); if (now) { const n = now; now = null; n.r.end?.(); } if (id === 'waking') { beginWaking(); return !!wake; }
      if (/^door/.test(id)) { const d = DOORS.find((q) => seen(V(q.x, q.y + 0.8, 40.4), 3.5, 17)); if (d) ajar(d, 1); } if (/hare|molehill|lampmoths/.test(id)) idle = 99; if (id === 'washing') washed = false; if (/^count|barnlights/.test(id)) for (const l of LAMPS) if (l.tally) { l.on = 1; l.k = 1; l.up = true; }
      const m = id.startsWith('way/') ? { id, go: () => way(id.slice(4)) } : M.find((q) => q.id === id); if (m) m.next = 0; const r = m?.go(c); if (!r) return false; start(m, r); return true;
    },
    /** The rope on the frame stirs, for a few seconds; and n jackdaws go up off the tower, round, and in again (story.js, sounds). */
    sway(k = 1) { shook = Math.max(shook, k); },
    daws(n = 4) { const T = lib.tower, l = Array.from({ length: Math.min(12, n) }, (_, i) => V(T.x + Math.cos(i * 2.4) * 1.5, T.top + 0.5, T.z + Math.sin(i * 2.4) * 1.5)); for (const b of upAll(l, { size: 0.72, round: 6.5, high: 2.6, secs: 10, speed: 8.5, spread: 0.45 })) b.sink = true; cue('flutter', { n: Math.min(8, n), far: 1 }, l[0]); cue('daw', { far: 1 }, l[0]); },
    /** A door in the Long Hedge's bank, by where it is along it: open so far (story.js, the last picture). */
    door(x, k) { const d = DOORS.find((q) => Math.abs(q.x - x) < 0.1); if (d && Math.abs(d.open - k) > 0.004) ajar(d, k); },
    get now() { return wake ? 'waking' : now?.m.id || null; }, get stats() { return { saw: now?.m.first ? +now.saw.toFixed(1) : null, spoiled: !!now?.spoiled, birds: birds.length, lights: lights.filter((l) => l.k > 0.01).length, rigs: rigs.size, lifted: { rope: !!rope, wheel: !!wheel, doors: DOORS.length, line: LINE.length, bar: !!bar, apples: APPLES.length } }; },
    prompt() { return now?.r.prompt?.() || null; }, line() { return said ? said[0] : ''; },
    lamps: LAMPS, get birds() { return birds; }, get lights() { return lights; },
    /** Where whatever's happening can be seen, for a test's picture. */
    get shown() { const o = []; for (const b of birds) if (!(b.wait > 0)) o.push(b.p.toArray()); for (const [, b] of rigs) if (b.rig.root.visible) o.push(b.rig.root.position.toArray()); for (const [, g] of things) if (g.visible) o.push(g.position.toArray()); return o; },
    update(dt) {
      dt_ = dt; time += dt; if (said && (said[1] -= dt) <= 0) said = null; if (wake) try { stepWaking(dt); } catch (e) { console.error(e); endWaking(); } // whatever happens, she gets up
      idle = X.speed < 0.25 && P.mode === 'walk' ? idle + dt : 0;
      if (now) { now.t += dt; now.r.step?.(now.t, dt); witness(dt); if (now && now.t > now.r.secs) finish(); }
      for (let i = later.length - 1; i >= 0; i--) if ((later[i].t -= dt) <= 0) later.splice(i, 1)[0].go();
      if (birds.length) stepBirds(dt); if (rings.length) stepRings(dt);
      if ((tick -= dt) <= 0) { tick = 0.35; if (!wake) direct(); }
      always(dt);
    },
    /** She's sitting by a fire and the world's holding still: the one thing that comes to her there is the First Fire. */
    still(dt) {
      if (rings.length) stepRings(dt);
      if (!X.sys.hearths?.sitting) return; dt_ = dt; time += dt;
      if (now) { now.t += dt; now.r.step?.(now.t, dt); witness(dt); X.sys.combat?.fx?.update?.(dt); if (now && (now.t > now.r.secs || (X.fade || 0) > 0.9)) finish(); return; }
      if ((tick -= dt) > 0 || !X.sys.hearths.biding) return; tick = 0.5; look(); const m = M.find((q) => q.id === 'feast/firstfire'); if (m && fits(m) && !body.flag(m.key)) { const r = m.go(c); if (r) start(m, r); }
    },
    draw() { drawBirds(); drawLights(); if (rings.length || pool.visible) drawRings(); if (wake && wake.k < 0.6) seeUpdate(camera, a_.copy(P.pos).setY(P.pos.y + 0.5), false); },
  };
  return self;
}
