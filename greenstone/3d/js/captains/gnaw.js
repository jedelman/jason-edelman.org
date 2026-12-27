// Gnaw, Foreman of the Mill: a fat rat with the billhook, a string of loaves across him and a napkin at his neck.
//
// He's the first captain anybeast meets, so he teaches, and in this order: one cut with a long wind-up (watch it); three
// cuts (guard); and the heave, back a step, the hook over his head, and down along a line (step aside, and it's in the
// ground a while). Each comes once by itself before he mixes them. Below half his life there's the spin (get back from
// it), a longer three, and a second heave on the heels of the first. Where the one half stops and the other starts is to be
// seen from across the yard: he stamps, and his heap goes over. It rolls out into the ring, and his own crew look at it.
//
// Hunger is what drives him (Jason: "Gnaw is hunger"), and it's what undoes him: three times in a fight he puts the hook
// in the ground and stops to eat, whether she's near or not. Left to it he's a good deal better for it. Struck, he loses
// the loaf. He won't go far from his larder either: past the trodden ground he stops, and if she stands off he eats.
import * as THREE from 'three';
import { makeBeast, DEMAND as D } from '../foes.js';
import { mutters, solid } from './buzzard.js';

const LIBRARY = 'place/library', TAU = Math.PI * 2, GOLD = 0xffd24a, CRUST = 0xc8782c, CRUMB = 0xf0d08a;
const lerp = (a, b, k) => a + (b - a) * k;
const LINES = {
  meet: 'Another mouth. There’s enough here for one.', // new
  spare: 'A whole mill, and I’m still hungry.', // new
  spared: 'You haven’t anything on you? A crust would do.', // new
  turn: ['What do I owe for it?', 'Nothing? That’s no way to run a mill.'], // new
  turned: 'I had seconds. Nobeast wrote it down.', // new
};
const ALOUD = { // over his head, with nothing stopping for it
  idle: ['Mill’s shut.'], // new: down, and she has walked off and come back
  spared: ['Nobeast told me that could happen.', 'I can smell that Library’s pot from here, when the wind’s right.'], // new
  going: 'Is there more?', // new: at the edge of his yard, looking back at her
};
// The way he takes to the Library's table: out of his yard, past his own crew and their fire, up the lane and in at the gate.
const ROAD = [[-27.4, 58], [-23.4, 56.4], [-21.3, 53.8], [-19.4, 51.6], [-17.2, 50.5], [-14, 48.2], [-11.6, 46.4], [-8.4, 44.6], [-6.4, 41], [-4.9, 37.5], [-3.3, 34], [-1.4, 31], [0, 28], [0, 24], [-3, 20.5], [-4.6, 16], [-5, 12.4], [-10.6, 12.4], [-11.4, 15.1]];

// ---------------------------------------------------------------- his things: small solid shapes, coloured by the corner
const BALL = new THREE.SphereGeometry(1, 7, 5), BOX = new THREE.BoxGeometry(1, 1, 1), DISC = new THREE.CylinderGeometry(1, 1, 1, 9), CONE = new THREE.CylinderGeometry(0.62, 1, 1, 7);
const skin = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
function shape(parts) { // [geometry, colour, sx, sy, sz, x, y, z, rx, ry, rz], ... as one mesh
  const pos = [], col = [], idx = [], p = new THREE.Vector3(), c = new THREE.Color(), m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  for (const [g, hex, sx, sy, sz, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0] of parts) {
    const a = g.attributes.position, base = pos.length / 3; m.compose(new THREE.Vector3(x, y, z), q.setFromEuler(e.set(rx, ry, rz)), new THREE.Vector3(sx, sy, sz));
    for (let i = 0; i < a.count; i++) { const k = 0.72 + 0.28 * Math.min(1, Math.max(0, a.getY(i) + 0.6)); p.fromBufferAttribute(a, i).applyMatrix4(m); pos.push(p.x, p.y, p.z); c.setHex(hex).multiplyScalar(k); col.push(c.r, c.g, c.b); }
    for (let i = 0; i < g.index.count; i++) idx.push(base + g.index.getX(i));
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals(); g.computeBoundingSphere();
  return g;
}
const loafAt = (x, y, z, s, ry = 0) => [[BALL, CRUST, 0.17 * s, 0.1 * s, 0.115 * s, x, y, z, 0, ry, 0], ...[-1, 0, 1].map((k) => [BOX, CRUMB, 0.022 * s, 0.03 * s, 0.13 * s, x + Math.cos(ry) * k * 0.07 * s, y + 0.085 * s, z - Math.sin(ry) * k * 0.07 * s, 0, ry + 0.5, 0])];
const LOAF = shape(loafAt(0, 0, 0, 1));
const HOOK = shape([[DISC, 0x7a5530, 0.036, 1.0, 0.036, 0, 0.72, 0], [BOX, 0xcfd6da, 0.035, 0.46, 0.14, 0, 0.12, 0.03], [BOX, 0xcfd6da, 0.03, 0.12, 0.2, 0, 0.02, 0.12, 0.5]]); // the billhook, stood in the ground by its blade
const cheese = (x, z, r, y = 0) => [[DISC, 0xe8b83c, r, r * 0.62, r, x, y + r * 0.31, z], [DISC, 0xf8e08a, r * 0.94, 0.02, r * 0.94, x, y + r * 0.63, z]];
const turnip = (x, z, s, y = 0) => [[BALL, 0xe8d8d0, 0.13 * s, 0.13 * s, 0.13 * s, x, y + 0.12 * s, z], [BALL, 0xa8508a, 0.12 * s, 0.07 * s, 0.12 * s, x, y + 0.19 * s, z], [CONE, 0x5a8a3a, 0.05 * s, 0.22 * s, 0.05 * s, x, y + 0.32 * s, z, 0.3]];
// A dinner for a crew, within reach of where he sits: the basket, and what's round it. And what comes out of it when it goes over.
const BASKET = shape([[CONE, 0xb08a54, 0.62, 0.5, 0.62, 0, 0.25, 0], [BALL, 0xc8a46a, 0.5, 0.2, 0.5, 0, 0.5, 0], ...loafAt(-0.12, 0.72, 0.1, 1.9, 0.4), ...loafAt(0.24, 0.7, -0.16, 1.8, 1.7), ...loafAt(0.02, 0.92, -0.04, 1.7, -0.5)]);
const EMPTY = shape([[CONE, 0xb08a54, 0.62, 0.5, 0.62, 0, 0.25, 0], [DISC, 0x3a2a1a, 0.36, 0.02, 0.36, 0, 0.505, 0]]);
const ROLLS = [[shape(loafAt(0, 0, 0, 2.1)), 5, 0.2, 0], [shape([[BALL, 0xe8d8d0, 0.2, 0.19, 0.2], [BALL, 0xa8508a, 0.18, 0.11, 0.18, 0, 0.1, 0], [CONE, 0x5a8a3a, 0.07, 0.3, 0.07, 0, 0.3, 0, 0.3]]), 4, 0.19, 0], [shape([[DISC, 0xe8b83c, 0.4, 0.24, 0.4], [DISC, 0xf8e08a, 0.37, 0.26, 0.37]]), 2, 0.4, Math.PI / 2]]; // [shape, how many, how big round, and which way up it rolls: a cheese goes on its edge]
const ROUND = shape([
  ...cheese(0.95, 0.35, 0.42), ...cheese(1.02, 0.3, 0.3, 0.27), ...turnip(-0.8, 0.5, 1.5), ...turnip(-0.62, 0.86, 1.3), ...turnip(-1.05, 0.8, 1.4), ...loafAt(0.35, 0.12, 0.85, 1.8, 0.9),
  ...[0, 1, 2, 3, 4, 5, 6].map((k) => [BOX, k % 2 ? CRUST : CRUMB, 0.09, 0.04, 0.06, Math.cos(k * 2.4) * (0.9 + k * 0.1), 0.02, 0.6 + Math.sin(k * 2.4) * 0.8, 0, k, 0])]);

/** Him: the common rat, fatter, and what he carries. rig.mood 'eat' sits him down to it, 'walk' has him at it on his feet, 'sit' leaves him with nothing; rig.meals is the loaves left on the string. */
function body() {
  const rig = makeBeast('rat', { held: 'billhook', fat: 1.5, cloth: 0x7a4a26, apron: 0xe4d4ac, scarf: 0xfaf4e4, sash: 0x4a3420, shadow: false }), j = rig.j, pose = rig.pose;
  const mesh = (g, to) => { const m = new THREE.Mesh(g, skin); to.add(m); return m; };
  const strung = [-1, 0, 1].map((k) => { const m = mesh(LOAF, j.chest); m.position.set(k * 0.2, 0.24 + k * 0.15, 0.36 - Math.abs(k) * 0.05); m.rotation.set(Math.PI / 2 - 0.25, 0, 0.7); return m; });
  const bite = mesh(LOAF, j.handR), hook = mesh(HOOK, rig.root); bite.position.set(0.12, -0.06, 0.06); bite.rotation.set(0.6, 0, 0.2); hook.position.set(-0.62, 0, 0.34); hook.rotation.set(0.12, 0.6, 0.1);
  const SIT = { speed: 0, run: 0, act: { a: 'sit' } }; let t = Math.random() * 5;
  rig.meals = 3; rig.mood = null; rig.left = 1; rig.armed = true;
  rig.hands = (eating) => { bite.visible = eating; hook.visible = eating && rig.armed; rig.show('billhook', rig.armed && !eating); };
  rig.pose = (dt, s) => {
    t += dt; const sat = rig.mood === 'eat' || rig.mood === 'sit'; pose(dt, sat ? SIT : s);
    const eating = rig.mood === 'eat' || rig.mood === 'walk' || (s.act?.a === 'drink' && !sat); rig.hands(eating); if (sat) hook.position.x = -0.95; else hook.position.x = -0.62;
    strung.forEach((m, i) => (m.visible = i < rig.meals));
    if (!eating) { if (sat) { j.armL.rotation.set(-0.7, 0, -0.25); j.foreL.rotation.x = -1.2; j.armR.rotation.set(-0.7, 0, 0.25); j.foreR.rotation.x = -1.2; j.head.rotation.x += 0.3; } return; } // sat with nothing: he holds his belly
    const up = sat ? Math.min(1, Math.max(0, Math.sin(t * 1.1) * 3 + 0.6)) : 1, chew = Math.sin(t * 13) * 0.05; bite.scale.setScalar(Math.max(0.35, rig.left) * 1.25); // both hands to it
    j.armR.rotation.set(lerp(-0.7, sat ? -1.02 : -0.9, up), 0, 0.62); j.foreR.rotation.x = lerp(-0.6, -1.32, up); j.armL.rotation.set(lerp(-0.7, sat ? -1.02 : -0.9, up), 0, -0.62); j.foreL.rotation.x = lerp(-0.6, -1.32, up); j.handR.rotation.set(0, 0, 0);
    j.head.rotation.x = lerp(0.1, 0.12 + chew, up);
  };
  rig.hands(false); return rig;
}

// ---------------------------------------------------------------- the two blows of his that the common ones don't cover
const EAT = 3.1, BITES = [1.15, 1.8, 2.45];
/** The hook goes in the ground, a loaf comes off the string, and three bites go down. Any blow ends it. And a page who won't
 *  strike him has only to come and stand by him: he has it all in at once, before she can ask, and it goes down the wrong way. */
function eat(f, mv, dt, { fx, way, track, X }) {
  const r = f.rig, t = mv.t; mv.st = undefined; mv.sw = t > 0.5 ? 'drink' : 'brace'; f.glow = 0;
  if (!mv.set) { mv.set = true; mv.life = f.life; mv.n = 0; mv.back = f.stands(-Math.sin(f.face), -Math.cos(f.face)); r.left = 1; }
  if (f.life < mv.life - 0.5) { spill(f, X, fx); return false; }
  if (mv.out && !f.hers) { mv.by = f.dist < f.r + 1.7 ? (mv.by || 0) + dt : 0; if (mv.by > 0.3) { choke(f, X, fx); return false; } }
  if (t < 0.5) { if (mv.back) { way.x = -Math.sin(f.face) * 3; way.z = -Math.cos(f.face) * 3; way.quick = 12; } track(2); return false; }
  if (!mv.out) { mv.out = true; r.meals = Math.max(0, r.meals - 1); fx.burst(mouth(f, -0.4), 5, 0x9a8050, { speed: 2, size: 0.09, life: 0.4 }); fx.flash(mouth(f, 0.1), GOLD, { size: 0.8, t: 0.2 }); } // gold: this one's a gift
  if (mv.n < 3 && t > BITES[mv.n]) { mv.n++; r.left = 1 - mv.n * 0.24; f.life = Math.min(f.maxLife, f.life + BITE); mv.life = f.life; fx.burst(mouth(f), 6, CRUMB, { speed: 1.8, size: 0.06, life: 0.5, up: 0.4 }); }
  return t > EAT;
}
const BITE = 15, m_ = new THREE.Vector3();
const mouth = (f, up = 0) => m_.set(f.pos.x + Math.sin(f.face) * 0.75, f.pos.y + f.tall * 0.72 + up, f.pos.z + Math.cos(f.face) * 0.75);
function spill(f, X, fx) { // the loaf goes one way and he goes the other
  f.captain?.drop(f); fx.burst(mouth(f), 16, CRUMB, { speed: 4.2, size: 0.09, life: 0.6 });
  if (f.stun > 0) return; f.drop(); f.stun = 1.0; f.dazed = false; f.poise = f.maxPoise; f.go('stagger'); f.say('stagger'); X.shake = Math.max(X.shake, 0.2);
}
function choke(f, X, fx) { // it's gone, and it has done him no good at all
  fx.burst(mouth(f), 12, CRUMB, { speed: 3.2, size: 0.07, life: 0.6 }); X.sys.sound?.cue?.('cough', {}, f.pos); f.rig.left = 0; f.drop(); f.stun = 1.3; f.dazed = false; f.go('stagger');
}
/** Back a step with the hook over his head, then down along the line he's facing. In the ground a while after. */
function heave(f, mv, dt, { way, track, on, glow }) {
  const m = mv.m, t = mv.t, w = mv.lap ? 0.62 : m.w; mv.sw = 'O';
  if (!mv.set) { mv.set = true; mv.back = f.stands(-Math.sin(f.face), -Math.cos(f.face)); }
  if (t < w) { mv.st = 'w'; mv.k = t / w; track(w - t > 0.3 ? 5 : 0); glow(w - t); const q = 1 - t / 0.42; if (q > 0 && mv.back) on(-4.2 * q); }
  else if (t < w + m.a) { mv.st = 'a'; mv.k = (t - w) / m.a; f.glow = 0; on(f.dist < f.r + 0.4 || f.edge(dt) ? 0 : m.dash / m.a); f.swung(m); mv.near = Math.min(mv.near ?? 99, f.dist); if (!mv.hit && f.reaches(m)) mv.hit = true; }
  else {
    mv.st = 'r'; mv.k = Math.max(0, (t - w - m.a - 0.35) / (m.r - 0.35)); // it's stuck: he tugs at it
    if (!mv.stuck) { mv.stuck = true; f.captain?.thud(f); f.went(m.reach); }
    if (f.phase === 2 && !mv.lap && !mv.hit && t > w + m.a + 0.34) { mv.lap = 1; mv.t = 0; mv.set = mv.done = mv.glint = mv.stuck = false; mv.blow = null; mv.near = 99; return false; }
    return t > w + m.a + m.r;
  }
  return false;
}
// An order for the first of each, so nothing's mixed before it's been met by itself.
const next = (id) => (f) => { const o = f.captain?.order; return !o?.length || o[0] === id; };

// Half his life gone: up go both arms, down comes his foot, and over goes everything he'd put by. He stands and looks at it. It's a moment, and hers.
const STAMP = 0.5, GRIEF = { id: 'grief', t: 'custom', safe: true, w: 99, cd: 0, run(f, mv, dt, { track }) {
  mv.sw = 'C'; f.glow = 0; if (mv.t < STAMP) { mv.st = 'w'; mv.k = mv.t / STAMP; track(4); return false; }
  mv.st = 'a'; mv.k = 1; if (!mv.gone) { mv.gone = true; f.captain.over(f); }
  const H = f.captain.heap.position, d = Math.atan2(H.x - f.pos.x, H.z - f.pos.z) - f.face; f.face += Math.atan2(Math.sin(d), Math.cos(d)) * Math.min(1, dt * 7); return mv.t > STAMP + 1.5;
} };

export default (X) => {
  const { scene, body: her, G, lib } = X, at = lib.arenas['place/mill'], larder = new THREE.Group(), basket = new THREE.Mesh(BASKET, skin), round = new THREE.Mesh(ROUND, skin), crust = new THREE.Mesh(LOAF, skin), v = new THREE.Vector3(); let cv = 99, walk = null, seen = null, saw = G.at('captain/gnaw'), met = false;
  const mutter = mutters(X, 'gnaw', ALOUD), greet = () => { met = true; if (!her.flag('captains/met/gnaw')) { her.flag('captains/met/gnaw', 1); X.sys.captains.voice('gnaw', LINES.meet, { key: 'meet' }); } }; // once, with his mouth full, as she comes into the yard
  const a0 = Math.atan2(at.entry.x - at.foe.x, at.entry.z - at.foe.z); larder.scale.setScalar(1.25); larder.add(basket, round); // beside where he sits, and out of the way she comes
  larder.position.set(at.foe.x + Math.sin(a0 + 1.75) * 2.3, 0, at.foe.z + Math.cos(a0 + 1.75) * 2.3); larder.position.y = lib.height(larder.position.x, larder.position.z) - 0.04; larder.rotation.y = a0; crust.visible = larder.visible = false; crust.scale.setScalar(1.9); scene.add(larder, crust);
  // What's rolled out of it: a few of each, and where each has got to.
  const rolls = ROLLS.map(([g, n, r, up]) => { const m = new THREE.InstancedMesh(g, skin, n); m.visible = m.frustumCulled = false; scene.add(m); return { m, n, r, up }; }), bits = [], o_ = new THREE.Object3D(); o_.rotation.order = 'YXZ'; let spilt = -1, eats = null;
  /** Over it goes, toward the middle of the ring; and one loaf goes to whichever of his crew is hungriest. */
  function over(f) {
    spilt = 0; bits.length = 0; const H = larder.position, a0 = Math.atan2(at.center.x - H.x, at.center.z - H.z), crew = [...(X.crews?.beasts?.values() || [])].filter((b) => b.place === 'place/mill' && b.mode === 'watch');
    me.thud(f); X.shake = Math.max(X.shake, 0.5); X.bus.emit('heap', { pos: H.clone() }); if (crew.length) X.bus.emit('aghast', { pos: H.clone(), n: Math.min(5, crew.length) }); X.sys.combat.fx.burst(m_.set(H.x, H.y + 0.8, H.z), 18, 0xb08a54, { speed: 4, size: 0.1, life: 0.6 });
    const b = crew.filter((q) => q.mo === 'hunger').sort((p, q) => p.pos.distanceTo(H) - q.pos.distanceTo(H))[0] || crew.find((q) => q.mo !== 'antisocial' && q.mo !== 'dominance');
    rolls.forEach((k, j) => { for (let i = 0; i < k.n; i++) { let a = a0 + (Math.random() - 0.5) * 2.2, far = 2 + Math.random() * 5; const his = b && !j && !i; if (his) { a = Math.atan2(b.pos.x - H.x, b.pos.z - H.z); far = Math.max(1.6, Math.hypot(b.pos.x - H.x, b.pos.z - H.z) - 1.3); } bits.push({ k, i, x: H.x, y: H.y + 0.9, z: H.z, a, v: far * 1.05, vy: 2 + Math.random() * 2.4, rx: 0, up: k.up, w: Math.random() * 0.22, ate: false, his }); } });
    eats = b ? { b, bit: bits.find((q) => q.his), loaf: null } : null; crew.forEach((q, i) => { q.re = { k: 'look', t: -0.12 - 0.1 * (i % 4), T: 3.4, at: H }; }); // every one of them, at the food and not at him (crews.js)
  }
  function upright() { spilt = -1; bits.length = 0; for (const k of rolls) k.m.visible = false; basket.geometry = BASKET; basket.rotation.set(0, 0, 0); basket.position.set(0, 0, 0); round.visible = true; if (eats?.loaf) { eats.loaf.removeFromParent(); eats.b.re = null; } eats = null; } // (and nobeast goes on eating it)
  function strewn(dt) {
    if (spilt < 0) return; spilt += dt; const H = larder.position, k = Math.min(1, spilt / 0.42), a = Math.atan2(at.center.x - H.x, at.center.z - H.z) - larder.rotation.y; basket.geometry = EMPTY; round.visible = false;
    basket.rotation.order = 'YXZ'; basket.rotation.set(1.62 * k * k, a, 0); basket.position.set(Math.sin(a) * 0.3 * k, 0.56 * k, Math.cos(a) * 0.3 * k);
    for (const b of bits) {
      if (spilt < b.w) continue; b.vy -= 13 * dt; b.y += b.vy * dt; const g = lib.height(b.x, b.z) + (b.up ? lerp(0.13, b.k.r, Math.abs(Math.sin(b.up))) : b.k.r * 0.62); if (b.y < g) { b.y = g; b.vy = b.vy < -1.4 ? b.vy * -0.35 : 0; }
      b.v *= Math.exp(-1.05 * dt); if (b.v > 0.12) { b.x += Math.sin(b.a) * b.v * dt; b.z += Math.cos(b.a) * b.v * dt; b.rx += (b.v * dt) / b.k.r; }
      if (b.v < 0.7) { b.rx += (Math.round(b.rx / TAU) * TAU - b.rx) * Math.min(1, dt * 5); if (b.up) b.up = Math.max(0, b.up - dt * 2.6); } // and it settles; a cheese goes over on its side
    }
    for (const q of rolls) { q.m.visible = larder.visible; }
    for (const b of bits) { o_.position.set(b.x, b.y, b.z); o_.rotation.set(b.rx, b.a, b.up); o_.scale.setScalar(b.ate || spilt < b.w ? 1e-4 : 1); o_.updateMatrix(); b.k.m.setMatrixAt(b.i, o_.matrix); b.k.m.instanceMatrix.needsUpdate = true; }
    if (!eats) return; const { b, bit } = eats; // the hungriest: a look, a few steps, and it's got it in both hands
    if (eats.loaf) { if (b.re?.k !== 'eat') { eats.loaf.removeFromParent(); eats = null; } return; }
    if (b.mode !== 'watch' || b.f.g.parent === null) { eats = null; return; } if (spilt < 2.6) return;
    const d = Math.hypot(bit.x - b.pos.x, bit.z - b.pos.z); if (!eats.sent) { eats.sent = true; b.t = 0; b.spot = { x: bit.x, z: bit.z }; }
    if (d < 0.75 || spilt > 14) { if (d > 2) { eats = null; return; } bit.ate = true; b.spot = null; b.re = { k: 'eat', t: 0, T: 60 }; const m = eats.loaf = new THREE.Mesh(LOAF, skin); m.scale.setScalar(1.3); m.position.set(0, -0.06, 0.08); b.f.rig.j.handR.add(m); }
  }
  const me = { // what his blows ask of this fight
    order: [], heap: larder, over,
    drop(f) { cv = 0; crust.visible = true; crust.position.copy(mouth(f)); const s = f.to + Math.PI + 0.8; v.set(Math.sin(s) * 4, 4.2, Math.cos(s) * 4); },
    thud(f) { X.shake = Math.max(X.shake, 0.24); X.sys.combat.fx.burst(m_.set(f.pos.x + Math.sin(f.face) * 2.2, f.pos.y + 0.15, f.pos.z + Math.cos(f.face) * 2.2), 12, 0x9a8050, { speed: 3.6, size: 0.1, life: 0.5 }); },
  };
  function tumble(dt) { // the loaf she knocked out of his hands
    if (cv > 7) { crust.visible = false; return; } cv += dt; v.y -= 14 * dt; crust.position.addScaledVector(v, dt); const y = lib.height(crust.position.x, crust.position.z) + 0.16;
    if (crust.position.y < y) { crust.position.y = y; v.y = v.y < -1.5 ? v.y * -0.4 : 0; v.x *= 0.6; v.z *= 0.6; } else { crust.rotation.x += dt * 7; crust.rotation.z += dt * 5; }
  }
  /** Fed: up he gets, a look at all he'd put by, and off to the Library on his own feet, eating what she gave him. The world
   *  has him there already. He walks the whole of it, so she can watch him go, or go along with him, or be sitting there when
   *  he comes in; a good way off and out of her sight he doesn't dawdle. If she has slept or fallen, he's long since sat down. */
  function stroll(rig, dt, c) {
    const w = walk, r = rig.root.position, busy = X.view || X.ui.modal; c.restPos = NOWHERE; larder.visible = G.at() === 'place/mill';
    if (!busy) w.t += dt; else if (w.t < 0.6) dt = 0; // she has her new crown up over her head: he'll wait till she's looking
    const [tx, tz] = w.n ? ROAD[Math.min(w.n, ROAD.length) - 1] : [larder.position.x, larder.position.z], dx = tx - w.x, dz = tz - w.z, d = Math.hypot(dx, dz), px = X.P.pos.x - w.x, pz = X.P.pos.z - w.z, up = w.t > 0.6, there = w.n > ROAD.length;
    let to = Math.atan2(dx, dz), v = 0;
    if (there) { to = X.spot('captain/gnaw', LIBRARY).face; if (Math.cos(to - w.face) > 0.99) { walk = null; X.sys.captains.sync(); return; } } // round to the table, and down
    else if (!w.n) { if (w.t > 2.6) w.n = 1; } // the heap first
    else if (w.back > 0) { to = Math.atan2(px, pz); if (!busy) w.back -= dt; }
    else if (!busy) {
      const far = Math.hypot(px, pz); v = 1.7; if (w.n > 1 && far > 22 && !sees(r)) { v = 5; w.face = to; } else if (far < 1.7 && dx * px + dz * pz > 0) to += dx * pz - dz * px > 0 ? 0.9 : -0.9; // round her
      if (d < 0.5) { if (w.n === 1) { w.back = 3; X.sys.captains.voice('gnaw', ALOUD.going, { key: 'going', r: 20, pos: () => r }); } w.n++; }
    }
    if (up) { const f = to - w.face; w.face += Math.atan2(Math.sin(f), Math.cos(f)) * Math.min(1, dt * 4); w.x += Math.sin(w.face) * v * dt; w.z += Math.cos(w.face) * v * dt; }
    r.set(w.x, X.floorBelow(w.x, (w.y ?? lib.height(w.x, w.z)) + 1, w.z, 3)?.point.y ?? lib.height(w.x, w.z), w.z); w.y = r.y; rig.root.rotation.y = w.face; rig.mood = up ? 'walk' : 'eat'; rig.pose(dt, up ? (v ? GO : STOOD) : SAT);
    const C = X.C, off = Math.atan2(-px, -pz) + Math.PI - C.yaw, a = Math.atan2(Math.sin(off), Math.cos(off)); // she's standing there: the view goes after him
    if (w.n < 4 && Math.abs(a) > 0.5 && X.speed < 0.3 && C.lookT > 1.2 && !busy && !X.lock && G.at() === 'place/mill') C.yaw += (a - Math.sign(a) * 0.45) * Math.min(1, dt * 1.1);
  }
  const sees = (p) => { m_.set(p.x, p.y + 1, p.z); if (X.solidBetween(X.camera.position, m_)) return false; m_.project(X.camera); return m_.z < 1 && Math.abs(m_.x) < 1.1; };
  for (const e of ['wake', 'rest']) X.bus.on(e, () => { upright(); if (walk) { walk = null; X.sys.captains.sync(); } });
  const three = next('three');
  const def = {
    tires: { roll: 17, miss: 17, guard: 7, parry: 50 },
    life: 565 /* 680: a sixth less, and a player who'd got him down to a fifth has got him */, speed: 3.3, r: 0.72, size: 2.1, poise: 92, keep: 2.2, acorns: 40, sight: 14, rig: body,
    moves: [
      { id: 'cut', t: 'melee', w: 0.62, a: 0.14, r: 0.75, reach: 2.6, arc: 1.9, dmg: 22, step: 1.6, maxD: 2.9, cd: 0.7, sw: 'R', demand: D.windup, when: next('cut') },
      { id: 'three', t: 'combo', maxD: 2.8, cd: 1.6, when: (f) => f.phase === 1 && three(f), hits: [
        { w: 0.52, a: 0.12, r: 0.14, reach: 2.6, arc: 1.9, dmg: 17, step: 1.4, sw: 'R', demand: D.guard }, { w: 0.26, a: 0.12, r: 0.16, reach: 2.6, arc: 1.9, dmg: 17, step: 1.4, sw: 'L', demand: D.guard },
        { w: 0.38, a: 0.14, r: 1.0, reach: 2.8, arc: 1.1, dmg: 27, step: 2, sw: 'T', demand: D.guard }] },
      { id: 'four', t: 'combo', maxD: 2.8, cd: 1.8, phase: 2, when: next('four'), hits: [
        { w: 0.5, a: 0.12, r: 0.12, reach: 2.6, arc: 1.9, dmg: 17, step: 1.4, sw: 'R', demand: D.guard }, { w: 0.24, a: 0.12, r: 0.12, reach: 2.6, arc: 1.9, dmg: 17, step: 1.4, sw: 'L', demand: D.guard },
        { w: 0.24, a: 0.12, r: 0.2, reach: 2.6, arc: 1.9, dmg: 17, step: 1.4, sw: 'R', demand: D.guard }, { w: 0.6, a: 0.15, r: 1.05, reach: 2.7, arc: 1.2, wide: 0.45, dmg: 29, step: 1.8, sw: 'O', demand: D.guard }] },
      { id: 'heave', t: 'custom', run: heave, aside: true, w: 1.0, a: 0.3, r: 1.25, dash: 6.4, reach: 2.1, arc: 1.4, wide: 0.45, dmg: 30, knock: 5, maxD: 8.5, cd: 3.4, sw: 'O', demand: D.sidestep, when: next('heave') },
      { id: 'spin', t: 'melee', w: 0.85, a: 0.26, r: 1.0, reach: 2.9, arc: TAU, dmg: 25, step: 0, maxD: 2.4, cd: 3.4, phase: 2, sw: 'S', demand: D.reach, when: next('spin') },
      { id: 'eat', t: 'custom', run: eat, safe: true, w: 99, a: 0, r: 0, cd: 9, when: (f, d) => !me.order.length && f.rig.meals > 0 && (f.life < f.maxLife * [0, 0.3, 0.52, 0.78][f.rig.meals] || (d > 8 && f.life < f.maxLife * 0.9)) },
    ],
    phases: () => { me.order = ['spin', 'four']; me.grief = true; },
  };
  return {
    title: 'Foreman of the Mill', // v1
    def, lines: LINES,
    waits(dt, f) { // at his dinner. He doesn't get up for it
      const home = f.state === 'idle' && Math.hypot(f.pos.x - f.home.x, f.pos.z - f.home.z) < 1; f.turnT = 9; tumble(dt); strewn(dt); if (spilt >= 0 && home && f.pos.distanceTo(X.P.pos) > 14) upright(); /* it's all to do again, and that's put back up as well */ f.wx = f.home.x; f.wz = f.home.z; f.captain = me;
      if (!met && home && near(at, X.P.pos, 5)) greet();
      f.rig.mood = home ? 'eat' : null; if (home) { f.rig.left = 1; f.rig.meals = 3; }
    },
    begin(f) { f.whole(); f.captain = me; f.rig.mood = null; f.rig.meals = 3; me.order = ['cut', 'three', 'heave']; me.quiet = 0; me.grief = false; upright(); if (!met) greet(); },
    end(f) { me.order = []; if (!f?.tired) cv = 9; if (!f?.tired) crust.visible = false; if (f) f.rig.mood = null; },
    step(dt, f) {
      tumble(dt); strewn(dt); if (me.grief && f.alive && !(f.stun > 0)) { me.grief = false; f.drop(); f.begin(GRIEF); }
      if (!f.alive) solid(X, f.rig, 0.95); // or her last blow carries her through him and out of sight
      if (f.mv && f.mv.m.id === me.order[0]) me.order.shift();
      if (f.mv || f.stun > 0) me.quiet = 0; else if ((me.quiet = (me.quiet || 0) + dt) > 2.2 && f.dist > 3 && me.order.length) { const i = me.order.indexOf('heave'); if (i > 0) me.order.splice(i, 1); if (i !== 0) me.order.unshift('heave'); me.quiet = 0; } // she keeps off from what was to be next, so he goes to her
      const x = f.pos.x - at.center.x, z = f.pos.z - at.center.z, d = Math.hypot(x, z), out = d - (at.r + 0.8); // he won't go far from it
      if (out > 0) { const q = (f.vel.x * x + f.vel.z * z) / d; if (q > -1) { f.vel.x -= (x / d) * (q + 1); f.vel.z -= (z / d) * (q + 1); } }
    },
    sinks(rig, dt, f) { if (rig.meals) { rig.meals = 0; me.drop(f); } rig.armed = false; rig.mood = 'sit'; rig.pose(dt, SAT); }, // worn out: the same, and slowly. The hook's in the grass, and what he hadn't eaten goes after it
    seat(rig, dt, c) { // beaten, he sits and holds his belly; at the Library's table he has something to hold it with
      seen = rig; rig.armed = false; rig.meals = 0; rig.left = 1; strewn(dt); tumble(dt);
      if (walk) stroll(rig, dt, c); solid(X, rig, 0.95); if (walk) return;
      rig.mood = c.restAt === LIBRARY ? 'eat' : 'sit'; rig.pose(dt, SAT); if (c.restAt === 'place/mill') mutter(c, dt);
    },
    sync() {
      const now = G.at('captain/gnaw'), here = G.at() === 'place/mill'; if (now === 'place/mill') larder.visible = true; else if (!here) { larder.visible = false; upright(); } // he leaves it all there. It isn't there when she comes again
      if (seen && saw === 'place/mill' && now === LIBRARY && here) { const f = her.flag('captains/fell/gnaw'); if (f) walk = { t: 0, n: 0, x: f[0], y: f[1], z: f[2], face: f[3], back: 0 }; X.hush?.(16); }
      if (walk) stroll(seen, 0, X.sys.captains.all.get('gnaw')); saw = now;
    },
  };
};
const near = (at, p, by) => Math.hypot(p.x - at.center.x, p.z - at.center.z) < at.r + by && Math.abs(p.y - at.center.y) < 3;
const SAT = { speed: 0, run: 0, act: { a: 'sit' } }, GO = { speed: 0.85, run: 0, act: null }, STOOD = { speed: 0, run: 0, act: null }, NOWHERE = new THREE.Vector3(0, -99, 0);
