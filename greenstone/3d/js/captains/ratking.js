// The Rat King: five of the fox's foremen, their tails in one knot, and a crown of spoons that sits on the knot because
// nobeast could say whose head it was for. One foe to the fight (one life, one lock), five rats to look at.
//
// Conformity is what drives him, so everything he does he does in step: one cuts, the ring turns a place, and the next
// one does the same (guard, on the beat); they all stamp, and all run one way (step aside, and then they can't agree
// which way to go next: that's the time to strike); they all swing at once (get back). Below half his life they all jump
// (red: roll), and somebeast is late on the fifth cut.
//
// And one of them's always pulling the other way: out on the end of its tail, straining for the nest where it would sooner
// be sitting, with the knot dragged half over after it. That's the way in. A blow from that side comes to the knot where it's
// thinnest, and it takes few of them to have the lot of them at odds. When its tail slips, the next has the idea. (She's never
// told. On the march it's the one that's out of step; and with food on her, it has its nose to her, and the King comes round
// after it, whether the rest want to or not.) If his court by the wall begin to go, so do they.
//
// Beating him is loosening the knot. Three times a tail slips it, and a rat takes its pot off, goes and sits by the wall,
// and is out of it. They don't stop because they're hurt. They stop because somebeast else did. The last two sit down
// where they are, still tied; that's for her to undo (custom/sparing, untie), and then they go home, to the Library.
import * as THREE from 'three';
import { makeBeast, HELD, DEMAND as D } from '../foes.js';
import { mutters, solid } from './buzzard.js';

const TAU = Math.PI * 2, GOLD = 0xffd24a, DUST = 0x9a8a78, N = 5, SIZE = 1.45, LIBRARY = 'place/library';
const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const LINES = {
  meet: 'There’s always room in the knot.', // new
  spare: 'We’d all have let go, years back.', // new
  spared: ['Is it tomorrow? We said we’d see about the tails tomorrow.'], // new
  idle: 'We’re the King. All of us is.', // new
  turn: ['That one’s my tail.', 'No, that’s mine. Whose is this?'], // new
  turned: 'I don’t like broth. I never said. Everybeast was having it.', // new
};
const ALOUD = { spare: 'Nobeast wanted to be first.', turn: 'Then which of us was the King?', turned: ['Turns out there’s pasty.'] }; // new. Over their heads, with nothing stopping for it, and it's another of them says it
const ODD = [3, 1, 4, 0, 2]; // the one that wants to be off, and who has the idea after it
const LETGO = ['Who let go?', 'Nobeast let go. Pull!', 'Well, I’m not holding it by myself.']; // new

HELD.pan ??= (P) => { P(THREE_BOX, 0x4a4a52, 0.05, 0.42, 0.04, 0, -0.16, 0); P(THREE_DISC, 0x6a6a74, 0.2, 0.07, 0.2, 0, -0.52, 0, Math.PI / 2, 0, 0, 0.2); P(THREE_DISC, 0xb8b8c4, 0.16, 0.075, 0.16, 0, -0.52, 0, Math.PI / 2, 0, 0, 0.1); }; // from somebeast's kitchen
const THREE_BOX = new THREE.BoxGeometry(1, 1, 1), THREE_DISC = new THREE.CylinderGeometry(1, 1, 1, 9);

// ---------------------------------------------------------------- the knot, and what sits on it
// It's dark down there, and the brick has its light baked in. So they have a little of their own colour to be seen by,
// before her lantern's near; none of it once they're out in the day.
const DIM = { value: 0.34 }, seen = (m) => {
  const was = m.onBeforeCompile, key = m.customProgramCacheKey(); m.customProgramCacheKey = () => `${key}|dim`;
  m.onBeforeCompile = function (s, r) { was.call(this, s, r); s.uniforms.uDim = DIM; s.fragmentShader = `uniform float uDim;\n${s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n\ttotalEmissiveRadiance += diffuseColor.rgb * uDim;')}`; }; return m;
};
const skin = seen(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }));
const tin = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, emissive: 0x4a4232 }); // the spoons catch what light there is
const tint = (g, f) => { const p = g.attributes.position, c = new THREE.Color(), a = []; for (let i = 0; i < p.count; i++) { c.setHex(f(i, p)); a.push(c.r, c.g, c.b); } g.setAttribute('color', new THREE.Float32BufferAttribute(a, 3)); return g; };
const KNOT = tint(new THREE.TorusKnotGeometry(0.26, 0.085, 44, 5, 2, 3), (i) => (i % 11 < 5 ? 0xe09a90 : 0xb86a62)); KNOT.rotateX(Math.PI / 2);
const CROWN = (() => { // seven spoons stood up in a jam-pan's rim
  const pos = [], idx = [], hex = [], q = (cx, cy, cz, sx, sy, sz, ry, c) => { const g = THREE_BOX, a = g.attributes.position, b = pos.length / 3, s = Math.sin(ry), k = Math.cos(ry); for (let i = 0; i < a.count; i++) { const x = a.getX(i) * sx, y = a.getY(i) * sy, z = a.getZ(i) * sz; pos.push(cx + x * k + z * s, cy + y, cz - x * s + z * k); hex.push(c); } for (let i = 0; i < g.index.count; i++) idx.push(b + g.index.getX(i)); };
  for (let i = 0; i < 7; i++) { const a = (i / 7) * TAU, s = Math.sin(a) * 0.3, c = Math.cos(a) * 0.3; q(s, 0.05, c, 0.28, 0.12, 0.05, a, 0xe0aa38); q(s, 0.24, c, 0.045, 0.3, 0.03, a, 0xd8dce4); q(s * 1.06, 0.46, c * 1.06, 0.14, 0.18, 0.05, a, 0xf4f6fa); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return tint(g, (i) => hex[i]);
})();

const inStep = (v, make) => { const r = Math.random; Math.random = () => v; try { return make(); } finally { Math.random = r; } }; // a rig picks its stride at random; these pick the same one
const RING = [0, 0.62, 0.72, 0.86, 0.98, 1.08]; // how wide the ring is, by how many are in it

/**
 * Him. The same shape as makeBeast's, and: rig.foe (whose moves it's showing), rig.mood ('march' before the fight, 'sat'
 * after it, 'sinks' as they sit down of their own accord, 'table' at the Library, 'going' on the way there), rig.loose(world point) lets one go, rig.bind() has them
 * all back, rig.lay(list) and rig.where() for how they were left.
 */
function body() {
  const root = new THREE.Group(), rats = Array.from({ length: N }, (_, i) => {
    const r = inStep(i === 3 ? 0.8 : 0.5, () => makeBeast('rat', { held: 'pan', helm: 'pot', helmC: 0xc4ccd8, cloth: 0xb8a878, sash: 0xf0c040, fur: [0x9c948c, 0xa89880, 0x8a827c, 0xb0a498, 0x968874][i], size: SIZE, shadow: false }));
    seen(r.mesh.material); r.root.rotation.order = 'YXZ'; root.add(r.root); const tails = [0, 1, 2, 3, 4].map((k) => r.j[`tail${k}`]);
    return { r, i, tails, bound: true, slot: 0, x: 0, z: 0, face: 0, wx: 0, wz: 0, tx: 0, tz: 0, sat: 0, helm: true, s: { speed: 0, run: 0, act: null, armed: true, look: undefined, jolt: 0 }, act: { a: null, st: undefined, k: 0, side: 0 } };
  });
  const knot = new THREE.Mesh(KNOT, skin), crown = new THREE.Mesh(CROWN, tin); root.add(knot, crown);
  const all = (f) => { for (const q of rats) f(q); }, rig = {
    kind: 'knot', species: 'rat', root, rats, size: SIZE, wide: 0.98, height: rats[0].r.height, held: 'pan', j: rats[0].r.j, foe: null, mood: null, turn: 0, spin: 0, puller: null, pull: null, resize() {}, show() {}, shown: () => true,
    mesh: { material: { dispose: () => all((q) => q.r.mesh.material.dispose()) }, skeleton: { dispose: () => all((q) => q.r.mesh.skeleton.dispose()) } },
  };
  let time = 0, one = 0, wide = 1.08, tug = 0, kx = 0, kz = 0, ky = 0.62, big = 1, fallen = 0, first = true;
  const bound = () => { let n = 0; for (const q of rats) if (q.bound) n++; return n; };
  const pot = (q, on) => { if (q.helm !== on) { q.helm = on; q.r.show('helm', on); q.r.show('pan', on); } };
  Object.defineProperty(rig, 'n', { get: bound });
  rig.bind = () => { first = true; all((q) => { q.bound = true; q.sat = 0; q.on = null; q.r.root.visible = true; }); };
  rig.loose = (at) => { let best = rig.puller?.bound ? rig.puller : null, bd = best ? -1 : 9; for (const q of rats) if (q.bound) { const d = Math.abs(wrap(q.face)); if (d < bd) { bd = d; best = q; } } if (!best) return null; best.bound = false; best.sat = 0; world(best); best.tx = at.x; best.tz = at.z; pot(best, false); return best; };
  /** She's right behind some of them, from where the lens is: those thin a little more than the rest, but for the one whose blow it is. (She couldn't be told from the rats in 6 pictures of 21, 12-26.) */
  rig.thins = (dt, lens, her, off) => all((q) => {
    let want = 1; if (!off) { world(q); const lx = her.x - lens.x, lz = her.z - lens.z, L = lx * lx + lz * lz || 1, t = ((q.wx - lens.x) * lx + (q.wz - lens.z) * lz) / L, side = Math.abs((q.wx - lens.x) * lz - (q.wz - lens.z) * lx) / Math.sqrt(L), near = Math.hypot(q.wx - her.x, q.wz - her.z); if (t > 0 && t < 0.97 && near < 2.6) want = 1 - (rig.front === q && rig.foe?.mv?.st === 'w' ? 0.2 : 0.5) * (1 - clamp((side - 0.55) / 0.35)); }
    const m = q.r.mesh.material; q.thin = (q.thin ?? 1) + (want - (q.thin ?? 1)) * Math.min(1, dt * 9); m.opacity = q.thin > 0.98 ? 1 : q.thin;
  });
  const world = (q) => { const s = Math.sin(root.rotation.y), c = Math.cos(root.rotation.y); q.wx = root.position.x + q.x * c + q.z * s; q.wz = root.position.z - q.x * s + q.z * c; };
  rig.where = () => rats.map((q) => { world(q); return q.bound ? 0 : [+q.wx.toFixed(2), +q.wz.toFixed(2)]; });
  rig.lay = (l) => rats.forEach((q, i) => { const w = l?.[i]; q.bound = !w; if (w) { q.wx = q.tx = w[0]; q.wz = q.tz = w[1]; q.sat = 9; } });
  rig.glow = (hex, k) => { const m = rig.foe?.mv?.m, solo = m?.id === 'round' || m?.id === 'late'; all((q) => { q.r.glow(hex, !q.bound ? 0 : solo && q !== rig.front ? k * 0.12 : k); if (!k && q === rig.puller) q.r.glow(0xc9a13b, 0.13 + 0.05 * Math.sin(time * 9)); }); }; // only the one whose turn it is; and the one that's straining to be off is flushed with it

  rig.pose = (dt, s) => {
    time += dt; DIM.value = rig.mood === 'table' ? 0 : 0.34; const act = s.act, a = act?.a, st = act?.st, k = act?.k || 0, f = rig.foe, mv = f?.mv, m = mv?.m, mood = rig.mood, n = bound(), own = mood === 'sinks', still = mood === 'sat' || own || a === 'down';
    let odd = -1; rig.puller = null; if (n > 2 && !still && mood !== 'table' && mood !== 'going' && !(a && a !== 'threat')) { const who = ODD.find((i) => rats[i].bound); rig.puller = rats[who]; odd = 0; for (let i = 0; i < who; i++) if (rats[i].bound) odd++; }
    // how the ring stands: how wide, which way it's turning, and whether they're all facing one way
    const running = a === 'H' && st !== 'r', pulling = a === 'dazed'; one += ((running ? 1 : 0) - one) * (1 - Math.exp(-(running ? 9 : 5) * dt)); tug += ((pulling ? 1 : 0) - tug) * (1 - Math.exp(-10 * dt));
    fallen = still ? Math.min(own ? 9 : 1.6, fallen + dt) : 0; if (mood === 'sat') fallen = 1.6;
    const want = (mood === 'table' ? 1.05 : RING[n]) * (pulling ? 1.42 : a === 'S' ? 1.22 : running ? 0.94 : still ? 1.05 : 1); wide += (want - wide) * (1 - Math.exp(-9 * dt)); if (first) wide = want;
    if (a === 'S') rig.spin = st === 'w' ? 1.5 + 6 * k * k : st === 'a' ? 17 : 8 * (1 - k); else if (odd >= 0 && rig.pull !== null) { const d = wrap(rig.pull - root.rotation.y - (odd * TAU) / n - rig.turn); rig.spin = clamp(d * 5, mood === 'march' ? -0.9 : -5, mood === 'march' ? 0.9 : 5); } /* the one that's pulling has the ring round after it, and it goes on pulling the way it's going whoever they're all turned to */ else if (mood === 'march') rig.spin = 0.38; else if (a || still || mood === 'table') rig.spin = 0; // sat down, they went on round and round each other
    else rig.spin += (Math.sin(time * 0.5) * 0.5 - rig.spin) * Math.min(1, dt * 3);
    rig.turn = wrap(rig.turn + rig.spin * dt);
    if (pulling && f?.on) { const gap = TAU / Math.max(1, n), d = f.to - f.face + gap / 2 - rig.turn; rig.turn += (d - Math.round(d / gap) * gap) * (1 - Math.exp(-10 * dt)); } // reeling, they stand twice as wide, out to where she is: she's let in between two of them, and isn't lost inside one
    if (m?.hits) { // whoever's turn it is, comes to the front
      if (rig.at !== mv || rig.ati !== mv.i) { rig.at = mv; rig.ati = mv.i; let bi = 0, bd = 9; const slots = TAU / n; for (let i = 0; i < n; i++) { const d = Math.abs(wrap(rig.turn + i * slots)); if (d < bd) { bd = d; bi = i; } } rig.goal = -((bi + (mv.i ? n - 1 : 0)) % n) * slots; }
      rig.turn += wrap(rig.goal - rig.turn) * (1 - Math.exp(-13 * dt));
    } else rig.at = null;
    // the knot goes to whoever's pulling hardest, and lies on the floor when nobeast is
    const pq = rig.puller, py = pq ? 0.3 + 0.05 * Math.sin(time * 8) : 0, jx = tug * Math.sin(time * 6.1) * 0.22 + (pq ? Math.sin(pq.slot) * py : 0), jz = tug * Math.cos(time * 7.7) * 0.22 + (pq ? Math.cos(pq.slot) * py : 0); kx += (jx - kx) * Math.min(1, dt * 14); kz += (jz - kz) * Math.min(1, dt * 14); ky += ((still ? 0.12 : 0.62 + tug * 0.16) - ky) * (1 - Math.exp(-7 * dt)); const loosened = 1 + (N - n) * 0.13 + (still ? 0.35 : 0); big += (loosened - big) * Math.min(1, dt * 6); if (first) { ky = still ? 0.12 : 0.62; big = loosened; }
    knot.visible = mood !== 'table' && mood !== 'going'; knot.position.set(kx, ky, kz); knot.scale.set(big, still ? 0.7 : 1, big); knot.rotation.y = rig.turn; crown.visible = mood !== 'going';
    if (mood === 'table') { crown.position.set(0.1, 0.02, 0); crown.rotation.set(0, 0.4, 0); } else if (still) { const q = clamp(own ? (fallen - 0.9) * 1.2 : fallen * 2.4); crown.position.set(kx + q * 0.5, Math.max(0.1, ky + 0.3 + Math.sin(q * Math.PI) * 0.4 - q * 0.42), kz + q * 0.34); crown.rotation.set(q * 1.25, rig.turn, q * 0.3); }
    else { crown.position.set(kx, ky + 0.16 + tug * 0.1, kz); crown.rotation.set(tug * Math.sin(time * 11) * 0.3, rig.turn, tug * Math.cos(time * 9) * 0.3); }
    const back = f?.on && f.to !== undefined ? wrap(f.to - f.face) : null; let i = -1, fd = 9; rig.front = null;
    for (const q of rats) if (q.bound) { i++; q.slot = wrap(rig.turn + (i * TAU) / Math.max(1, n)); const d = Math.abs(q.slot); if (d < fd) { fd = d; rig.front = q; } }
    for (const q of rats) {
      const w = q.s, c = q.act; w.act = null; w.speed = s.speed; w.run = s.run; w.look = undefined; w.jolt = s.jolt; w.armed = true; c.a = null; c.st = undefined; c.k = 0;
      if (!q.bound) { free(q, dt, w, c); continue; }
      pot(q, !still && mood !== 'table' && mood !== 'going');
      let R = wide, face = q.slot * (1 - one), lean = 0;
      if (mood === 'table') { c.a = 'sit'; w.act = c; face = q.slot + Math.PI; }
      else if (own) { if (fallen > (q === rig.first ? 0 : 0.75 + 0.14 * q.i)) { c.a = 'sit'; w.act = c; } else w.look = clamp(wrap((rig.first?.slot ?? 0) - q.slot), -1.05, 1.05); } // nobeast wants to be first. One is, and they all look at it, and then it's all of them
      else if (still) { if (fallen > 0.12 + (q.i % 3) * 0.3) { c.a = 'sit'; } else { c.a = 'stagger'; c.k = 0.3; } w.act = c; }
      else if (pulling) { R += 0.1 * Math.sin(time * (7 + q.i) + q.i * 2.1); lean = 0.44; w.speed = 3.4; w.run = 0.4; }
      else if (a === 'stagger') { c.a = a; c.k = k; w.act = c; }
      else if (m?.id === 'heap') { if (st === 'r') { if (k < 0.62) { c.a = 'down'; c.k = clamp(k * 5); c.side = (q.i % 3) - 1; } } else { c.a = 'O'; c.st = st; c.k = k; } if (c.a) w.act = c; }
      else if (running) { c.a = 'H'; c.st = st; c.k = k; w.act = c; if (st === 'a') { w.speed = 7; w.run = 1; } else w.speed = 0; }
      else if (a === 'S') { c.a = 'R'; c.st = st === 'w' ? 'w' : 'a'; c.k = st === 'w' ? k : 0.55; w.act = st === 'r' && k > 0.5 ? null : c; w.speed = Math.abs(rig.spin) * R * 0.3; }
      else if (st) { if (q === rig.front) { c.a = a; c.st = st; c.k = k; w.act = c; R += st === 'a' ? 0.34 : st === 'w' ? -0.1 * k : 0.34 * (1 - k); } }
      else if (a === 'brace') { c.a = a; w.act = c; }
      else if (q === rig.puller) { R += 0.4 + 0.07 * Math.sin(time * 8); lean = 0.5; w.speed = 3; w.run = 0.35; w.look = 0; } // off with it, and getting nowhere
      else if (rig.puller) lean = -0.16; // and the rest hang back on their heels
      if (!w.act && back !== null && q !== rig.puller) w.look = clamp(wrap(back - q.slot), -1.05, 1.05); // every head comes round to her
      if (mood === 'march' && q !== rig.puller) w.speed = 1.1;
      const x = Math.sin(q.slot) * R, z = Math.cos(q.slot) * R, far = Math.hypot(x - q.x, z - q.z), e = first ? 1 : 1 - Math.exp(-(far > 1.2 ? 3 : 16) * dt); if (far > 1.2 && !first) w.speed = 4;
      q.x += (x - q.x) * e; q.z += (z - q.z) * e; q.face += wrap(face - q.face) * (first ? 1 : 1 - Math.exp(-16 * dt)); q.lean = (q.lean || 0) + (lean - (q.lean || 0)) * (1 - Math.exp(-9 * dt));
      const hop = m?.id === 'rush' && st === 'w' ? Math.max(0, Math.sin((mv.t / BEAT) * TAU)) * 0.16 : 0;
      q.r.root.position.set(q.x, hop, q.z); q.r.root.rotation.set(q.lean, q.face, 0); if (still && s.look !== undefined && c.a === 'sit') w.look = clamp(wrap(s.look - q.slot), -1.05, 1.05); q.r.pose(own && c.a ? dt * 0.4 : dt, w);
      if (mood === 'table') continue;
      // its tail, drawn out to the knot whichever way it's facing
      const dx = kx - q.x, dz = kz - q.z, sn = Math.sin(q.face), cs = Math.cos(q.face), lx = dx * cs - dz * sn, lz = dx * sn + dz * cs, L = Math.max(0.2, Math.hypot(lx, lz) - 0.24), t0 = q.tails[0];
      t0.rotation.set(still ? -0.12 : -q.lean + 0.02, Math.atan2(-lx, -lz), 0); t0.scale.z = L / (1.25 * SIZE); for (let t = 1; t < 5; t++) q.tails[t].rotation.set(tug || q === rig.puller ? 0 : Math.sin(time * 3 + t) * 0.05, 0, 0);
    }
    first = false;
  };
  /** One that's out of it: up, over to the wall, down, and watching. */
  function free(q, dt, w, c) {
    const s = Math.sin(root.rotation.y), k = Math.cos(root.rotation.y), dx = q.tx - q.wx, dz = q.tz - q.wz, d = Math.hypot(dx, dz); q.sat += dt; q.lean = 0; q.tails[0].scale.z = 1; pot(q, false);
    let face; if (q.sat < 0.7) { c.a = 'stagger'; c.k = q.sat; w.act = c; w.speed = 0; }
    else if (d > 0.3 && !(q.sat > 9 && rig.mood === 'sat')) { const v = rig.pace || 3.6; q.wx += (dx / d) * v * dt; q.wz += (dz / d) * v * dt; w.speed = v / SIZE; w.run = 0.7; face = Math.atan2(dx, dz); }
    else if (rig.mood === 'going') { w.speed = 0; if (q.on) { [q.tx, q.tz] = q.on; q.on = null; } else q.r.root.visible = false; } // out by the outfall, and gone
    else { c.a = 'sit'; w.act = c; w.speed = 0; face = Math.atan2(rig.cx - q.wx, rig.cz - q.wz); }
    if (face !== undefined) q.face += wrap(face - root.rotation.y - q.face) * (first ? 1 : 1 - Math.exp(-8 * dt));
    const X_ = q.wx - root.position.x, Z_ = q.wz - root.position.z; q.x = X_ * k - Z_ * s; q.z = X_ * s + Z_ * k; q.r.root.position.set(q.x, rig.mood === 'going' ? Math.max(0, q.wx - rig.ramp) * 0.33 : 0, q.z); q.r.root.rotation.set(0, q.face, 0); q.r.pose(dt, w);
  }
  rig.cx = rig.cz = 0; return rig;
}

// ---------------------------------------------------------------- they all run one way
const BEAT = 0.34;
function rush(f, mv, dt, { way, track, on, glow, fx, X }) {
  const m = mv.m, t = mv.t; mv.sw = 'H';
  if (t < m.w) { mv.st = 'w'; mv.k = t / m.w; track(m.w - t > 0.16 ? 4 : 0.5); glow(m.w - t); mv.n ??= 0; if (mv.n < 3 && t > (mv.n + 0.5) * BEAT) { mv.n++; X.shake = Math.max(X.shake, 0.12); fx.burst(p_.set(f.pos.x, f.pos.y + 0.1, f.pos.z), 8, DUST, { speed: 3.4, size: 0.09, life: 0.4 }); } return false; }
  if (t < m.w + m.a && !mv.wall) {
    mv.st = 'a'; mv.k = (t - m.w) / m.a; f.glow = 0; f.swung(m); const v = m.dash / m.a, gone = mv.lx === undefined ? 9 : Math.hypot(f.pos.x - mv.lx, f.pos.z - mv.lz) / dt; mv.lx = f.pos.x; mv.lz = f.pos.z;
    if (t > m.w + 0.16 && gone < v * 0.35 || f.edge(dt)) { mv.wall = true; X.shake = Math.max(X.shake, 0.4); fx.burst(p_.set(f.pos.x + Math.sin(f.face), f.pos.y + 0.6, f.pos.z + Math.cos(f.face)), 14, DUST, { speed: 4, size: 0.12, life: 0.6 }); }
    on(v); mv.near = Math.min(mv.near ?? 99, f.dist); if (!mv.hit && f.dist < f.r + 0.62 && f.reaches(m)) mv.hit = true; return false;
  }
  f.went(m.reach); tangle(f, m, fx); return false;
}
/** They've stopped, and each of them has a different idea. Wide open. */
function tangle(f, m, fx) { f.drop(); f.mcd[f.def.moves.indexOf(m)] = m.cd; f.cd = 0.3; f.stun = 1.8; f.dazed = true; f.go('stagger'); f.say('stagger'); fx.flash(p_.set(f.pos.x, f.pos.y + 1.3, f.pos.z), GOLD, { size: 1.1, t: 0.22 }); }
const p_ = new THREE.Vector3();

export default (X) => {
  const { G, lib, body: her } = X, at = lib.arenas['place/culvert'], me = { order: [] };
  const WALL = [[5.0, -4.7], [5.2, 4.6], [-5.4, 5.3]].map(([x, z]) => new THREE.Vector3(at.center.x + x, 0, at.center.z + z)), SLIP = [0.74, 0.5, 0.25]; // where they go and sit, and when
  const next = (id) => () => !me.order.length || me.order[0] === id, cut = (o) => ({ w: 0.48, a: 0.13, r: 0.12, reach: 2.75, arc: 1.5, dmg: 22, step: 0.9, sw: 'R', demand: D.crowd, ...o });
  let going = 0, from = null, saw = G.at('captain/ratking'), fill = null, spun = null, met = false, after = 0; const SEAT = new THREE.Vector3(at.center.x, at.foe.y, at.center.z - 3.2);
  const greet = () => { met = true; if (!her.flag('captains/met/ratking')) { her.flag('captains/met/ratking', 1); X.sys.captains.voice('ratking', LINES.meet, { key: 'meet' }); } }; // heard down the drain, before there's much to see
  const def = {
    tires: { roll: 28, miss: 28, guard: 7, parry: 56 },
    life: 790, speed: 2.7, r: 1.48, size: SIZE, poise: 110, keep: 2.7, acorns: 55, sight: 13, seg: 0.8, rig: body,
    moves: [
      { id: 'round', t: 'combo', maxD: 2.1, cd: 1.1, when: (f) => f.phase === 1 && (!me.order.length || me.order[0] === 'round'), hits: [cut({ w: 0.68 }), cut(), cut({ r: 0.95 })] },
      { id: 'late', t: 'combo', maxD: 2.1, cd: 1.3, phase: 2, when: next('late'), hits: [cut({ w: 0.7, dmg: 19 }), cut({ dmg: 19 }), cut({ dmg: 19 }), cut({ dmg: 19 }), cut({ w: 0.95, dmg: 24, r: 1.05 })] }, // the fifth's a beat behind the rest
      { id: 'rush', t: 'custom', run: rush, aside: true, far: 11, w: BEAT * 3, a: 0.72, r: 0, dash: 7.6, reach: 2.3, arc: 2.6, dmg: 28, knock: 7, minD: 0.4, maxD: 9, cd: 5, sw: 'H', demand: D.sidestep, when: next('rush') },
      { id: 'swing', t: 'melee', w: 0.95, a: 0.4, r: 1.0, reach: 3.0, arc: TAU, dmg: 23, knock: 5, step: 0, maxD: 1.7, cd: 4.5, sw: 'S', demand: D.reach, when: next('swing') },
      { id: 'heap', t: 'slam', leap: true, red: true, w: 0.95, r: 1.35, radius: 2.3, high: 1.7, dmg: 34, maxD: 7, cd: 6.5, phase: 2, sw: 'O', demand: D.roll, when: next('heap') },
    ],
    phases: () => { me.order = ['heap', 'late']; },
  };
  const mutter = mutters(X, 'ratking', ALOUD), head = new THREE.Vector3(), aloud = (k, q) => X.sys.captains.voice('ratking', ALOUD[k], { key: k, pos: () => q.r.root.getWorldPosition(head), up: SIZE * 1.15, r: 14 });
  X.bus.on('spared', ({ id }) => { if (id === 'ratking') after = 2.2; }); X.bus.on('turned', ({ id }) => { if (id === 'ratking') after = 0; });
  /** From the side where one of them's pulling, a blow goes to the knot; and what stops them there has them all at odds, as when they've run into the wall. */
  const thin = (f) => {
    if (f.thin) return; f.thin = true; const its = Object.getPrototypeOf(f);
    f.struck = function (dmg, o) {
      const q = this.rig.puller, way = q && Math.abs(wrap(Math.atan2(o.from.x - this.pos.x, o.from.z - this.pos.z) - this.face - q.slot)) < 0.7, up = this.stun <= 0, r = its.struck.call(this, dmg, way ? { ...o, poise: (o.poise || 8) * 1.8 } : o);
      if (way && r === 'hit') { p_.set(this.pos.x, this.pos.y + 0.75, this.pos.z); X.sys.combat.fx.burst(p_, 5, 0xe09a90, { speed: 3, size: 0.07, life: 0.4 }); if (up && this.stun > 0) { this.stun = 1.5; this.dazed = true; X.sys.combat.fx.flash(p_.setY(this.pos.y + 1.3), GOLD, { size: 1.1, t: 0.22 }); } }
      return r;
    };
  };
  // His court, by the wall. When one of them goes, over whatever it was (crews.js), a tail slips.
  const COURT = 3, gone = () => COURT - G.loyal('crew/culvert').length;
  const slip = (f) => { const out = N - f.rig.n; if (out < 3) f.life = Math.min(f.life, f.maxLife * SLIP[out] - 1); }; // (step() has the rest of it)
  X.bus.on('fired', ({ f: q }) => { const f = X.sys.captains?.fighting === 'ratking' && X.sys.captains.all.get('ratking').foe; if (f?.alive && q.machine === 'custom/allegiance' && q.params?.crew === 'crew/culvert' && gone() > me.gone) { me.gone = gone(); slip(f); } });
  const stay = (rig) => { rig.root.position.set(from[0], from[1], from[2]); rig.root.rotation.y = from[3]; };
  const width = (f) => { f.r = RING[f.rig.n] + 0.4; };
  return {
    title: 'All of Them', // new
    def, lines: LINES,
    // Before his seat, beside what day there is and not behind it; and it's not begun till she's well in. (He was in the mouth of the drain, and it began there, 12-26.)
    arena: { ...at, foe: SEAT, entry: new THREE.Vector3(at.center.x + 5.4, at.entry.y, at.center.z + 2.4) }, near: 5.2,
    waits(dt, f) { // round and round, all in step but one
      f.rig.foe = f; thin(f); f.turnT = 9; const food = X.P.mode === 'walk' && f.dist < 13 && Math.abs(X.P.pos.y - at.center.y) < 2 && X.crews?.held?.().length > 0; f.rig.pull = food ? f.to : null; f.wx = f.home.x; f.wz = f.home.z; f.rig.cx = at.center.x; f.rig.cz = at.center.z; const home = f.state === 'idle'; if (!met && home && Math.hypot(X.P.pos.x - at.center.x, X.P.pos.z - at.center.z) < at.r + 8 && Math.abs(X.P.pos.y - at.center.y) < 3) greet(); f.rig.mood = home ? 'march' : null; if (f.rig.n < N && f.life > f.maxLife * 0.9) { f.rig.bind(); width(f); }
    },
    begin(f) { thin(f); f.whole(); f.rig.foe = f; f.rig.mood = null; f.rig.bind(); width(f); me.order = ['round', 'rush', 'swing']; if (!met) greet(); me.gone = gone(); if (me.gone) slip(f); },
    falls(f) { her.flag('captains/sat/ratking', f.rig.where()); return null; },
    end(f, won) { me.order = []; if (!f) return; f.rig.thins?.(1, X.camera.position, X.P.pos, true); if (won) her.flag('captains/sat/ratking', f.rig.where()); else { f.rig.bind(); width(f); } },
    step(dt, f) {
      f.rig.thins?.(dt, X.camera.position, X.P.pos, !f.alive);
      if (f.mv && f.mv.m.id === me.order[0]) me.order.shift();
      if (f.mv || f.stun > 0) me.quiet = 0; else if ((me.quiet = (me.quiet || 0) + dt) > 2.5) me.order.length = 0; // she won't come near enough for what was to be next: then it's whatever reaches her
      const out = N - f.rig.n; f.rig.pull = out < 3 ? Math.atan2(WALL[out].x - f.pos.x, WALL[out].z - f.pos.z) : null; if (f.alive && out < 3 && f.life < f.maxLife * SLIP[out]) { // a tail's out of the knot
        const q = f.rig.loose(WALL[out]), fx = X.sys.combat.fx; width(f); f.drop(); f.stun = Math.max(f.stun, 1.0); f.dazed = false; f.poise = f.maxPoise; f.go('stagger'); f.say('stagger'); X.sys.captains.voice('ratking', LETGO[out]); X.shake = Math.max(X.shake, 0.3);
        if (q) { p_.set(q.wx, f.ground, q.wz); fx.toss(p_, f.tall, f.to + Math.PI, SIZE); fx.burst(p_.setY(f.ground + 0.7), 14, 0xe09a90, { speed: 3.4, size: 0.08, life: 0.5 }); }
      }
      const x = f.pos.x - at.center.x, z = f.pos.z - at.center.z, d = Math.hypot(x, z); if (d > at.r - 0.6 && f.mv?.st !== 'a') { const q = (f.vel.x * x + f.vel.z * z) / d; if (q > -1) { f.vel.x -= (x / d) * (q + 1); f.vel.z -= (z / d) * (q + 1); } } // out of the drains, and out of the way she came
    },
    sync() { // untied: they get up and go, and it's the outfall and the Carr and the long way round to the Library
      const now = G.at('captain/ratking'); if (fill && saw === 'place/culvert' && now === LIBRARY && G.at() === 'place/culvert') {
        going = 11; from = her.flag('captains/fell/ratking') || [at.foe.x, at.foe.y, at.foe.z, 0]; stay(fill); fill.where(); fill.pace = 2.6; const x = at.center.x + 8; fill.ramp = x + 0.2;
        for (const q of fill.rats) { // round the crate, one side or the other
          q.bound = false; q.sat = -0.5 * q.i; const by = q.i % 2 ? 1.5 : -1.5; q.tx = x - 0.5; q.tz = at.center.z + by; q.on = [x + 6, at.center.z + by * 0.4]; }
      } else if (going > 0) stay(fill);
      saw = now;
    },
    /** Worn out: it's in every one of them, and none of them in time with the next. */
    wearing(rig, dt, f, s) { rig.rats.forEach((q, i) => { if (q.bound) X.sys.captains.slump(q.r, { k: s.k, b: Math.sin(s.t + i * 1.9), hang: s.hang * (0.75 + 0.1 * i), knee: q === rig.front || i === 2 ? s.knee : 0, huff: s.huff }); }); },
    sinks(rig, dt, f, real) { if (rig.mood !== 'sinks') { rig.mood = 'sinks'; rig.first = rig.rats.find((q) => q.bound); } spun = rig.turn; rig.pose(real, SAT); },
    seat(rig, dt, c) {
      if (spun !== null && fill !== rig) rig.turn = spun; spun = null; // (as they sat, so they're sitting)
      if (fill !== rig) { fill = rig; rig.cx = at.center.x; rig.cz = at.center.z; rig.lay(c.restAt === 'place/culvert' ? her.flag('captains/sat/ratking') : null); }
      if (going > 0) {
        if (going > 8.6 && going - dt <= 8.6) aloud('turn', rig.rats[3]); going -= dt; stay(rig); rig.mood = 'going';
        if (going <= 0 || G.at() !== 'place/culvert') { going = 0; rig.bind(); rig.root.position.copy(c.restPos); rig.root.rotation.y = X.spot('captain/ratking', LIBRARY).face; }
      }
      if (!(going > 0)) { rig.mood = c.restAt === LIBRARY ? 'table' : 'sat'; if (rig.mood === 'sat') solid(X, rig, RING[rig.n] + 0.45); }
      if (after > 0 && (after -= dt) <= 0) aloud('spare', rig.rats[4]);
      if (!(going > 0)) mutter(c, dt);
      rig.pose(dt, SAT); rig.glow(0, 0);
    },
  };
};
const SAT = { speed: 0, run: 0, act: null, jolt: 0 };
