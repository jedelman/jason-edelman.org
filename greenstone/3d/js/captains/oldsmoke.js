// Old Smoke, Hedge-Witch. A ferret at the fire's edge, thin as a rake, with a hedge's worth of burnt stakes on its back.
//
// Revenge (the design: "the hardest to turn"). It keeps a tally of what's been done to it, and it pays every one back.
// So each blow she lands hangs a burning stroke over its head, four strokes and a bar, and the fifth goes off round it
// all at once, red. Cut four times and get clear, or make each one count: a heavy blow is only one stroke. A beast that
// stands there swinging is burnt by its own hand. Nothing turns it; she can only stop.
//   the pots        red rings where they'll land, before he's thrown them; then the ground burns a while
//   the brand       pale: the lid takes it, and a parry sends it home
//   the staff       pale, close: guard it, or step off
//   the laid hedge  red: stakes across the ground where she stands, one after another, and then they burn. It was always
//                   laid with a way through, and it still is. It comes alone the first time
//   smoke           crowd it and it's somewhere else, and spent for a moment
//   below half      it puts a light to the stakes on its own back. More pots, and the old coals in the ground wake under
//                   its staff, by turns: the near ones, then the far ones
// And a page who gives him nothing? He looks up for her stroke and there isn't one, and each blow of his that she lets go by hangs
// there itself, cold: they're his. At four he stops, and stands open, and waits for the one he's owed. The first time he's nobody to
// pay but himself, so he lights his own back. The second time the fire on it goes out, and then the strokes, one by one, and he sits.
// All its fire is one thing to look at: a red ring that fills, then flames. What's burning is burning, and nothing else is.
import * as THREE from 'three';
import { makeBeast, DEMAND as D } from '../foes.js';
import { mutters, solid } from './buzzard.js';

const TAU = Math.PI * 2, clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x), rnd = (a, b) => a + Math.random() * (b - a);
const RED = 0xff1408, FLAME = [0xff5a1a, 0xff8a2a, 0xffb030, 0xffd060], GREY = 0x6c6864, DARK = 0x3a3634;
let spent = false; // he wore himself out, and she never struck him (kept with the save: captains/tired/oldsmoke)
const WORDS = {
  meet: 'Somebeast did this. You’ll do.',                 // new
  get spare() { return spent ? ['That’s four, and they’re mine.'] : ['That’s four, and you’ve stopped.']; }, // new, both: the first where she never gave him one
  spared: 'I can’t find where you go in it.',             // new
  turned: 'They had me light the candles.',               // new
  out: 'I’ve no mark for that.',                          // new. As the last of the four goes out
};
const ALOUD = { idle: ['Get on with it.'], spared: ['I’ve been over the count.'] }; // new. To nobeast, with nothing stopping for it

// ---------------------------------------------------------------- burning ground: any number of patches, three draw calls
const SPOTS = 44, TONGUES = 7;
let fires = null;
function makeFires(X) {
  const flat = (g) => g.rotateX(-Math.PI / 2), mat = (o) => new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, ...o });
  const edge = new THREE.InstancedMesh(flat(new THREE.RingGeometry(0.87, 1, 20)), mat({ color: RED, opacity: 0.95 }), SPOTS), fill = new THREE.InstancedMesh(flat(new THREE.CircleGeometry(1, 16)), mat({ color: 0xffffff, opacity: 0.5 }), SPOTS);
  const cone = new THREE.ConeGeometry(0.2, 1, 4); cone.translate(0, 0.5, 0); const tongue = new THREE.InstancedMesh(cone, new THREE.MeshBasicMaterial({ color: 0xffffff }), SPOTS * TONGUES);
  const g = new THREE.Group(); g.add(edge, fill, tongue); for (const m of g.children) { m.frustumCulled = false; m.count = 0; m.setColorAt?.(0, new THREE.Color(1, 1, 1)); } edge.renderOrder = 3; fill.renderOrder = 2; X.scene.add(g);
  const list = Array.from({ length: SPOTS }, () => ({ on: false, x: 0, y: 0, z: 0, r: 1, t: 0, dur: 1, hit: 0, lit: false })), m = new THREE.Matrix4(), q = new THREE.Quaternion(), p = new THREE.Vector3(), s = new THREE.Vector3(), c = new THREE.Color(); let time = 0, tick = 0;
  return {
    list, g,
    /** A patch at (x, z): a red ring for warn seconds, then dur seconds of fire. hit: what it does to her as it catches. blow: which blow of his it's part of. */
    add(x, y, z, r, warn, dur, hit = 0, blow = null) { const o = list.find((o) => !o.on) || list[0]; o.on = true; o.lit = false; o.blow = blow; o.x = x; o.y = y; o.z = z; o.r = r; o.t = -warn; o.warn = warn; o.dur = dur; o.hit = hit; return o; },
    clear(fx) { for (const o of list) { if (o.on && o.lit && fx) fx.burst(p.set(o.x, o.y + 0.3, o.z), 2, GREY, { speed: 0.8, size: 0.2, g: -1.4, life: 1 }); o.on = false; } this.draw(); },
    step(dt, P, hurt, foe, fx) {
      time += dt; tick -= dt; let inside = false; const at = foe?.alive && !foe.hers && Math.hypot(P.pos.x - foe.pos.x, P.pos.z - foe.pos.z) < 8 && (Math.hypot(P.vel.x, P.vel.z) < 4 || X.sys.combat?.me.st === 'roll'); // she's near him, and not running
      for (const o of list) {
        if (!o.on) continue; o.t += dt; if (o.t > o.dur) { o.on = false; continue; }
        const near = Math.hypot(P.pos.x - o.x, P.pos.z - o.z) < o.r + 0.12 && Math.abs(P.pos.y - o.y) < 0.9; if (at && o.t < 0 && o.blow && Math.hypot(P.pos.x - o.x, P.pos.z - o.z) < o.r + 2) o.blow.stood = true;
        if (o.t >= 0 && !o.lit) { o.lit = true; fx?.burst(p.set(o.x, o.y + 0.2, o.z), 4, 0xff8a2a, { speed: 2.6, size: 0.1, life: 0.4 }); if (near && o.hit) { p.set(o.x, o.y, o.z); hurt?.(o.hit, p, { red: true, knock: 3.5, demand: D.fire, foe, blow: o.blow }); tick = 0.45; } else if (o.blow?.stood && Math.hypot(P.pos.x - o.x, P.pos.z - o.z) < o.r + 2) foe?.wears?.('miss', o.blow); }
        if (o.t >= 0.1 && o.t < o.dur - 0.3 && near) inside = o;
      }
      if (inside && tick <= 0) { tick = 0.42; p.set(inside.x, inside.y, inside.z); hurt?.(8, p, { red: true, dot: true, demand: D.fire, foe }); }
      this.draw();
    },
    draw() {
      let n = 0, k = 0;
      for (let i = 0; i < SPOTS; i++) {
        const o = list[i]; if (!o.on) continue; const w = o.t < 0 ? 1 + o.t / o.warn : 1, out = clamp((o.dur - o.t) / 0.4), y = o.y + 0.04 + (i % 7) * 0.002;
        m.compose(p.set(o.x, y + 0.02, o.z), q, s.set(o.r, 1, o.r).multiplyScalar(o.t < 0 ? 1 : out)); edge.setMatrixAt(n, m);
        m.compose(p.set(o.x, y, o.z), q, s.set(o.r, 1, o.r).multiplyScalar(Math.max(0.02, o.t < 0 ? w : out))); fill.setMatrixAt(n, m); fill.setColorAt(n, c.setHex(o.t < 0 ? 0xd01808 : 0xff5a10)); n++;
        if (o.t < 0) continue; const up = clamp(o.t / 0.18) * out;
        for (let j = 0; j < TONGUES; j++) { const a = j * 2.4 + i, r = j ? o.r * out * (0.35 + 0.45 * ((j * 0.37) % 1)) : 0, h = (0.75 + 0.5 * Math.sin(time * (9 + j) + j * 2 + i)) * up * (j ? 0.8 : 1.25), wd = (0.8 + 0.5 * o.r) * (0.7 + 0.3 * up); m.compose(p.set(o.x + Math.sin(a) * r, o.y, o.z + Math.cos(a) * r), q, s.set(wd, Math.max(0.02, h), wd)); tongue.setMatrixAt(k, m); tongue.setColorAt(k++, c.setHex(FLAME[(j + i) % 4])); }
      }
      edge.count = fill.count = n; tongue.count = k; g.visible = n > 0; if (n) { edge.instanceMatrix.needsUpdate = fill.instanceMatrix.needsUpdate = tongue.instanceMatrix.needsUpdate = fill.instanceColor.needsUpdate = true; if (tongue.instanceColor) tongue.instanceColor.needsUpdate = true; }
    },
  };
}

// ---------------------------------------------------------------- the ferret: the stakes it carries, and its tally
let parts = null;
function makeParts() {
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), pos = [], col = [], c = new THREE.Color(), v = new THREE.Vector3(), S = [[-0.2, 0.34, 1.5], [-0.11, 0.16, 1.75], [-0.02, -0.02, 1.95], [0.08, -0.13, 1.7], [0.16, -0.3, 1.5], [0.04, 0.24, 1.35]];
  S.forEach(([x, a, h], i) => { const g = new THREE.CylinderGeometry(0.018, 0.042, h, 5).toNonIndexed(), p = g.attributes.position; m.compose(new THREE.Vector3(x, 0.28, -0.24 - (i % 3) * 0.05), q.setFromEuler(e.set(-0.16, 0, a)), new THREE.Vector3(1, 1, 1)); for (let k = 0; k < p.count; k++) { const top = p.getY(k) > 0; v.fromBufferAttribute(p, k).applyMatrix4(m); pos.push(v.x, v.y, v.z); c.setHex(top ? 0x1c1614 : 0x6a5442).multiplyScalar(0.85 + 0.3 * ((k >> 1) % 2)); col.push(c.r, c.g, c.b); } });
  const stakes = new THREE.BufferGeometry(); stakes.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); stakes.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); stakes.computeVertexNormals();
  const cone = new THREE.ConeGeometry(0.11, 0.55, 4); cone.translate(0, 0.27, 0);
  const lean = new THREE.CylinderGeometry(0.035, 0.06, 1.6, 5).toNonIndexed(), lc = []; lean.translate(0, 0.72, 0); for (let k = 0; k < lean.attributes.position.count; k++) { c.setHex(lean.attributes.position.getY(k) > 0 ? 0x4e3d34 : 0x97805f); lc.push(c.r, c.g, c.b); } lean.setAttribute('color', new THREE.Float32BufferAttribute(lc, 3)); lean.computeVertexNormals(); // one of them, cut to a point and set in the ground
  return { stakes, lean, each: pos.length / 3 / S.length, cone, bar: new THREE.BoxGeometry(0.075, 0.46, 0.05), stakeMat: new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }) };
}
function makeRig() {
  parts ||= makeParts();
  const r = makeBeast('ferret', { held: 'staff', hood: 0x4a4644, shawl: 0x5c5450, coat: 0x3c3836, fur: 0xb4a88c, cloth: 0x46403c, old: 0.6, shadow: false, see: true });
  const back = r.j.chest.add(new THREE.Mesh(parts.stakes.clone(), parts.stakeMat)).children.at(-1);
  /** How many stakes it still carries. */
  r.carries = (k) => back.geometry.setDrawRange(0, k * parts.each);
  const top = new THREE.InstancedMesh(parts.cone, new THREE.MeshBasicMaterial({ color: 0xffffff }), 6), marks = new THREE.InstancedMesh(parts.bar, new THREE.MeshBasicMaterial({ color: 0xffffff }), 5), m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3(), c = new THREE.Color(), pose = r.pose; let time = 0, n = 0, pop = 0, wide = 0, face = 0;
  for (const x of [top, marks]) { x.frustumCulled = false; x.visible = false; x.setColorAt(0, c.set(0xffffff)); } r.j.chest.add(top); r.root.add(marks); const OVER = r.height / r.size + 0.62; marks.position.y = OVER; let up = 0; // and higher when its crown's alight: she has to count them over the top of the flames
  /** Its tally: how many strokes hang there. */
  r.tally = (k) => { if (k > n) pop = 1; n = k; marks.visible = k > 0; marks.count = k; };
  r.alight = (on) => { top.visible = on; };
  r.over = () => marks.position.y * r.root.scale.x; r.open = r.peer = 0; // how far he's standing open, waiting to be struck; and whether he's looking up at his count
  r.pose = (dt, st) => {
    pose(dt, st); time += dt; pop = Math.max(0, pop - dt * 4); wide += (r.open - wide) * Math.min(1, dt * 3.2); face += (r.peer - face) * Math.min(1, dt * 5);
    if (wide > 0.01 || face > 0.01) { const j = r.j, to = (o, x, z) => { o.rotation.x += (x - o.rotation.x) * wide; o.rotation.z += (z - o.rotation.z) * wide; }; to(j.armL, -0.1, 1.05); to(j.armR, -0.1, -1.05); to(j.foreL, -0.25, 0); to(j.foreR, -0.25, 0); to(j.handR, 1.35, 0); j.chest.rotation.x += (-0.06 - j.chest.rotation.x) * wide; j.hips.rotation.x += (0 - j.hips.rotation.x) * wide; j.head.rotation.x += (-0.62 - j.head.rotation.x) * face; }
    if (n) { // four strokes and a bar, facing the camera. At four they beat red: the next one's the bar
      up += ((top.visible ? 0.24 : 0) - up) * Math.min(1, dt * 6); marks.position.y = OVER + up; marks.rotation.y = (r.toCam ?? 0) - r.root.rotation.y; for (let i = 0; i < n; i++) { const last = i === n - 1 ? 1 + pop * 0.9 : 1, hot = n >= 4 && !r.cold ? 0.5 + 0.5 * Math.sin(time * 14) : 0; m.compose(p.set(i < 4 ? (i - 1.5) * 0.19 : 0, r.cold === true ? -0.35 : Math.sin(time * 7 + i) * 0.012, i === 4 ? 0.05 : 0), q.setFromEuler(e.set(0, 0, i === 4 ? 1.15 : 0.06 * (i % 2 ? 1 : -1))), s.set(last * (n >= 4 && !r.cold ? 1.15 : 1), last * (i === 4 ? 1.7 : 1), 1)); marks.setMatrixAt(i, m); marks.setColorAt(i, r.cold ? c.setHex(0x9a9288) : c.setHex(n >= 4 ? RED : 0xff9a30).lerp(WHITE, n >= 4 ? hot * 0.7 : pop * 0.7)); }
      marks.instanceMatrix.needsUpdate = marks.instanceColor.needsUpdate = true;
    }
    if (top.visible) { for (let i = 0; i < 6; i++) { const f = 0.8 + 0.4 * Math.sin(time * (10 + i) + i * 2); const x = i - 2.5; m.compose(p.set(x * 0.15, 0.84 + Math.abs(x) * 0.05, -0.38), q.setFromEuler(e.set(-0.3, 0, x * -0.2)), s.set(1.15, f * (0.7 + Math.abs(x) * 0.1), 1.15)); /* low in the middle, and out to the sides */ top.setMatrixAt(i, m); top.setColorAt(i, c.setHex(FLAME[i % 4])); } top.instanceMatrix.needsUpdate = top.instanceColor.needsUpdate = true; }
  };
  return r;
}
const WHITE = new THREE.Color(0xffffff);

// ---------------------------------------------------------------- the fight
export default (X) => {
  const { P, G, lib, bus } = X, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), A = lib.arenas['place/burning'], tmp = V(), to = V(), mutter = mutters(X, 'oldsmoke', ALOUD);
  let foe = null, n = 0, pressed = 0, laid = false, due = false, puff = 0, own = null, turn = 0, row = null, let_ = 0, look = 0, mine = false;
  const C = () => X.sys.combat, F = () => (fires ||= makeFires(X)), reach = 7.6;
  /** The ground at a point of its ground, or null where there's none she could stand on. */
  const floor = (x, z, far = reach) => { if (Math.hypot(x - A.center.x, z - A.center.z) > far) return null; const h = X.floorBelow(x, A.center.y + 1.6, z, 3.4); return h && Math.abs(h.point.y - A.center.y) < 1 ? h.point.y : null; };
  const light = (x, z, r, warn, dur, hit, far = reach + 1.2, blow = null) => { const y = floor(x, z, far); return y === null ? null : F().add(x, y, z, r, warn, dur, hit, blow); };
  const tally = (f, k) => { n = k; f.rig.tally(k); f.over = k ? f.tall + 1.7 : 0; }; // (over: how high what's drawn above him goes; ui.js writes nothing across it)

  /** Pots. Where they'll land is on the ground before they leave its hand. */
  function pots(f, mv, dt, { fx, track, glow }) {
    const m = mv.m, t = mv.t, two = f.phase === 2; mv.sw = 'C'; track(5);
    if (t < m.w) {
      mv.st = 'w'; mv.k = t / m.w; glow(m.w - t);
      if (!mv.at && t > m.w - 0.42) { mv.at = []; const k = two ? 4 : 3, a = f.to; for (let i = 0; i < k; i++) { const s = i ? 2.5 : 0, b = a + (i ? ((i - 1) / (k - 1)) * TAU + 0.8 : 0), x = P.pos.x + P.vel.x * (i ? 0 : 0.35) + Math.sin(b) * s, z = P.pos.z + P.vel.z * (i ? 0 : 0.35) + Math.cos(b) * s, T = clamp(Math.hypot(x - f.pos.x, z - f.pos.z) / 9.5, 0.5, 1.3), q = light(x, z, 1.45, 0.42 + T + i * 0.1, two ? 2.8 : 2.4, m.dmg, 15, mv.lot ||= {}); if (q) mv.at.push({ x, y: q.y, z, wait: i * 0.1 }); } }
      return false;
    }
    mv.st = 'r'; mv.k = clamp((t - m.w) / m.r); f.glow = 0;
    for (const q of mv.at || []) if (!q.gone && t - m.w >= q.wait) { q.gone = true; if (!q.wait) bus.emit('loose', { foe: f, kind: 'pot' }); fx.shot({ kind: 'pot', pos: V(f.pos.x + Math.sin(f.face) * 0.7, f.ground + 1.7, f.pos.z + Math.cos(f.face) * 0.7), to: V(q.x, q.y, q.z), lob: true, dmg: 0, foe: f, onLand: (p) => { fx.halo(tmp.copy(p).setY(q.y + 0.1), 0xffa040, 1.6, 0.25, true); bus.emit('slam', { foe: f, small: true }); } }); }
    return t > m.w + m.r;
  }
  /** The hedge, laid across where she's standing: one stake after another, two missing. */
  function hedge(f, mv, dt, { track, glow, fx }) {
    const m = mv.m, t = mv.t; mv.sw = 'R'; track(3);
    if (!mv.line) {
      mv.line = true; const a = f.to, sx = Math.cos(a) * f.side, sz = -Math.sin(a) * f.side, k = 10, way = 3 + Math.floor(Math.random() * 3), cx = P.pos.x, cz = P.pos.z, dur = f.phase === 2 ? 6 : 5;
      for (let i = 0; i < k; i++) { if (i === way || i === way + 1) continue; const u = (i - (k - 1) / 2) * 1.35; light(cx + sx * u, cz + sz * u, 0.86, m.w + i * 0.05, dur, m.dmg, 12, mv.lot ||= {}); }
      if (f.phase === 2) for (let i = 0; i < 5; i++) { if (i === 2) continue; const u = (i - 2) * 1.5; light(cx + Math.sin(a) * u, cz + Math.cos(a) * u, 0.86, m.w + 0.5 + i * 0.05, 4, m.dmg, undefined, mv.lot); }
    }
    if (t < m.w) { mv.st = 'w'; mv.k = t / m.w; glow(m.w - t); return false; }
    if (!mv.done) { mv.done = true; f.glow = 0; X.shake = Math.max(X.shake, 0.25); bus.emit('foeswing', { foe: f, red: true }); fx.swoosh('R', f.pos, f.face, 2, { color: 0xff8060, y: 0.6, t: 0.3 }); }
    mv.st = t < m.w + 0.18 ? 'a' : 'r'; mv.k = mv.st === 'a' ? (t - m.w) / 0.18 : clamp((t - m.w - 0.18) / m.r); return t > m.w + 0.18 + m.r;
  }
  const OWED = 0.5;
  /** What it's owed, all at once. */
  function pay(f, mv, dt, { hurt, fx, glow }) {
    const m = mv.m, t = mv.t; mv.sw = 'S'; f.vel.set(0, 0, 0);
    if (t < m.w) { mv.st = 'w'; mv.sw = 'C'; mv.k = t / m.w; glow(m.w - t); mv.ring ||= fx.ring(tmp.set(f.pos.x, f.ground, f.pos.z), m.radius, m.w, { red: true, hold: true }); return false; }
    if (!mv.hit) { mv.hit = true; mv.ring?.end(); mv.ring = null; f.glow = 0; X.shake = Math.max(X.shake, 0.55); tmp.set(f.pos.x, f.ground + 0.4, f.pos.z); fx.burst(tmp, 26, 0xff8a2a, { speed: 8, size: 0.13, life: 0.6 }); fx.halo(tmp, 0xffa040, m.radius, 0.35, true); fx.flash(tmp, 0xffd890, { size: 2.6, t: 0.2 }); bus.emit('slam', { foe: f }); tally(f, f.phase === 2 ? 4 : 0); if (f.phase === 2) f.rig.alight(true); for (let i = 0; i < 7; i++) { const a = (i / 7) * TAU + f.face; light(f.pos.x + Math.sin(a) * 2.5, f.pos.z + Math.cos(a) * 2.5, 0.85, 0, 0.9, 0, 12); } if (Math.hypot(P.pos.x - f.pos.x, P.pos.z - f.pos.z) < m.radius + 0.28 && Math.abs(P.pos.y - f.ground) < 1.5) hurt(m.dmg, f.pos, { red: true, knock: 7, demand: D.roll, foe: f }); }
    // Below half it isn't square with her for that. The four strokes come off again one at a time, each on where she's got to: it's
    // spent and wide open the while, and the ground round it isn't
    if (n && t > m.w + 0.5 + (4 - n) * OWED) { tally(f, n - 1); light(P.pos.x + P.vel.x * 0.4, P.pos.z + P.vel.z * 0.4, 1.35, 0.85, 1.7, 22, 15); bus.emit('loose', { foe: f, kind: 'pot' }); }
    mv.st = 'r'; mv.sw = 'R'; const r = f.phase === 2 ? 4 * OWED + 0.7 : m.r; mv.k = clamp((t - m.w) / r); return t > m.w + r;
  }
  /** Crowded: gone in its own smoke, and there it is on the other side. */
  function away(f, mv, dt, { fx }) {
    const m = mv.m, t = mv.t; mv.sw = 'C'; f.glow = 0; f.vel.set(0, 0, 0);
    if (t < m.w) { mv.st = 'w'; mv.k = t / m.w; if (Math.random() < dt * 40) fx.burst(tmp.set(f.pos.x, f.ground + rnd(0.2, 1.6), f.pos.z), 1, Math.random() < 0.5 ? GREY : DARK, { speed: 1.2, size: 0.3, g: -1, life: 0.8 }); return false; }
    if (!mv.done) {
      mv.done = true; pressed = 0; const ox = f.pos.x, oz = f.pos.z; let bx = f.home.x, bz = f.home.z, by = f.home.y, bd = -1;
      for (let i = 0; i < 16; i++) { const a = Math.random() * TAU, r = rnd(2.5, 6.6), x = A.center.x + Math.sin(a) * r, z = A.center.z + Math.cos(a) * r, d = Math.hypot(x - P.pos.x, z - P.pos.z), y = d > 5 && d < 10 ? floor(x, z) : null; if (y === null) continue; const q = Math.random() + (d > 5.5 && d < 8.5 ? 1 : 0); if (q > bd) { bd = q; bx = x; by = y; bz = z; } }
      for (const [x, z] of [[ox, oz], [bx, bz]]) fx.burst(tmp.set(x, f.ground + 0.8, z), 18, GREY, { speed: 2.2, size: 0.32, g: -1, life: 1 });
      f.pos.set(bx, by, bz); f.ground = by; f.to = Math.atan2(P.pos.x - bx, P.pos.z - bz); f.face = f.to; bus.emit('swoop', { foe: f }); if (f.phase === 2) light(ox, oz, 1.5, 0.7, 2.2, 18);
    }
    mv.st = 'r'; mv.sw = 'R'; mv.k = clamp((t - m.w) / m.r); return t > m.w + m.r;
  }
  /** Below half: the coals under the ash. Near its middle, then out at the edge, and round again. */
  function wake(f, mv, dt, { glow, fx }) {
    const m = mv.m, t = mv.t; mv.sw = 'S';
    if (t < m.w) { mv.st = 'w'; mv.sw = 'C'; mv.k = t / m.w; glow(m.w - t); f.vel.set(0, 0, 0); return false; }
    if (!mv.done) { mv.done = true; f.glow = 0; X.shake = Math.max(X.shake, 0.35); fx.burst(tmp.set(f.pos.x, f.ground + 0.1, f.pos.z), 12, 0xff8a2a, { speed: 5, size: 0.1, life: 0.5 }); bus.emit('slam', { foe: f }); const far = turn++ % 2, k = far ? 7 : 4, r = far ? 6 : 2.7; for (let i = 0; i < k; i++) { const a = ((i + (far ? 0.5 : 0)) / k) * TAU + 0.5; light(A.center.x + Math.sin(a) * r, A.center.z + Math.cos(a) * r, 1.7, 1.15, 2.6, m.dmg, undefined, mv.lot ||= {}); } }
    mv.st = 'r'; mv.sw = 'R'; mv.k = clamp((t - m.w) / m.r); return t > m.w + m.r;
  }
  function kindle(f, mv, dt, { fx }) {
    const t = mv.t; f.vel.set(0, 0, 0); f.glow = 0; mv.sw = 'C'; mv.st = 'w'; mv.k = clamp(t / 0.9);
    if (t > 0.9 && !mv.done) { mv.done = true; f.rig.alight(true); X.shake = Math.max(X.shake, 0.35); tmp.set(f.pos.x, f.ground + 2, f.pos.z); fx.burst(tmp, 22, 0xff8a2a, { speed: 5, size: 0.13, life: 0.7 }); fx.halo(tmp, 0xffa040, 2.6, 0.4); bus.emit('swoop', { foe: f }); const a = f.to; if (f.dist < 4) { P.vel.x += Math.sin(a) * 7; P.vel.z += Math.cos(a) * 7; } }
    return t > 1.7;
  }
  /** Four strokes, and every one his own. He stops, and stands open, and waits to be struck; and she doesn't. The first time there's nobody to
   *  pay but himself (KINDLE comes of it). The last time there's nothing left to light. If she does strike him here it's what he was waiting for. */
  function stand(f, mv, dt, { fx, track }) {
    const t = mv.t, r = f.rig, last = f.phase === 2; f.vel.set(0, 0, 0); f.glow = 0; mv.sw = null; track(t < 1.2 ? 2.4 : 0.6);
    if (!mv.on) { mv.on = f.hush = true; F().clear(fx); if (last) { r.alight(false); for (let i = 0; i < 9; i++) fx.burst(tmp.set(f.pos.x + rnd(-0.6, 0.6), f.ground + rnd(1.7, 2.6), f.pos.z + rnd(-0.6, 0.6)), 1, i % 3 ? GREY : DARK, { speed: 0.5, size: 0.3, g: -0.9, life: 1.6 }); } }
    r.peer = t < 1.1 || last && t > LONG_ ? 1 : 0; r.open = t > 0.7 && (!last || t < LONG_ + 0.6) ? 1 : 0;
    if (!last) { if (t > LONG_ + 0.5) { r.open = r.peer = 0; f.hush = false; f.tire(Math.max(0.1, f.life - f.maxLife / 2 + 0.1)); mv.sw = 'C'; } return false; }
    const left = 4 - clamp(Math.floor((t - LONG_) / 0.95), 0, 4); if (left < n) { const a = r.toCam, k = (n - 2.5) * 0.19 * r.root.scale.x, y = f.ground + r.over(); fx.burst(tmp.set(f.pos.x + Math.cos(a) * k, y, f.pos.z - Math.sin(a) * k), 7, GREY, { speed: 0.5, size: 0.12, g: 0.5, life: 1.5 }); tally(f, left); if (!left) X.sys.captains.voice('oldsmoke', WORDS.out, { over: false, r: 14 }); }
    if (t > LONG_ + 4.6) { r.peer = 0; f.tire(f.life + 1); } return false;
  }
  /** So much of him, and no further than his next four strokes: he stops at the half, and again at the end, and she's to see it. */
  const some = (k) => (foe ? Math.max(0.01, Math.min(k, foe.life - (foe.phase === 1 ? foe.maxLife / 2 + 0.5 : 1))) : k);
  const COST = 14, LONG_ = 2.9, STAND = { t: 'custom', run: stand, w: 9, r: 0 };
  const HEDGE = { t: 'custom', run: hedge, red: true, w: 1.25, r: 1.3, dmg: 26, maxD: 12, cd: 11, demand: D.fire, when: () => laid }, KINDLE = { t: 'custom', run: kindle, w: 1.7, r: 0 },
    PAY = { t: 'custom', run: pay, red: true, w: 0.95, r: 1.55, radius: 3.2, dmg: 36, demand: D.roll };
  // Until she strikes him. Then what's hanging there is hers, and hot; and if he was standing open for it, that's the bar
  bus.on('struck', (e) => { const f = foe; if (!f || e.foe !== f) return; f.hush = false; const four = f.mv?.m === STAND; f.rig.cold = false; f.rig.open = f.rig.peer = 0; pressed = 0; if (mine) { mine = false; tally(f, four ? 4 : 0); } if (four) { due = true; } });
  bus.on('tire', (e) => { const f = foe; if (!f || e.foe !== f || f.mv?.m === STAND) return; if (++let_ === 5 || let_ === 9) look = 1.5; if (f.dist < 3.4) pressed++; });
  bus.on('hit', (e) => { const f = foe; if (!f || e.foe !== f || !f.alive || f.mv?.m === PAY || f.mv?.m === KINDLE || f.dist > 4.6) return; pressed++; tally(f, n + 1); if (n >= 5) due = true; });

  return {
    title: 'Hedge-Witch', // v1
    near: 7.2,
    def: {
      life: 620, speed: 2.9, r: 0.6, size: 1.72, poise: 110, keep: 5, acorns: 85, sight: 15, ranged: true, demand: D.fire,
      rig: () => makeRig(),
      phases(f) { f.drop(); f.stun = 0; f.poise = f.maxPoise; if (mine) { mine = false; tally(f, 0); } f.begin(KINDLE); },
      /** What each blow of his costs him that she lets go by. Never quite all of it: the end of it's his own (stand). */
      tires: { get roll() { return some(COST); }, get miss() { return some(COST); }, get guard() { return some(COST / 2); }, get parry() { return some(COST * 3); } },
      moves: [
        { t: 'custom', run: pots, red: true, w: 0.95, r: 1.1, dmg: 26, minD: 2.6, maxD: 15, cd: 3.2, demand: D.fire },
        { t: 'volley', w: 0.7, r: 0.75, n: 1, spread: 0, speed: 14.5, dmg: 30, proj: 'firearrow', minD: 3, maxD: 14, cd: 1.3, sw: 'T', demand: D.shots, when: (f) => f.hers !== false || f.dist > 5 || X.time - (f.shotT || 0) > 13 },
        { t: 'combo', maxD: 2.6, cd: 1.6, hits: [
          { w: 0.56, a: 0.16, r: 0.18, reach: 2.05, arc: 1.9, dmg: 27, step: 1.4, sw: 'R', demand: D.guard }, { w: 0.44, a: 0.16, r: 0.95, reach: 2.05, arc: 1.7, dmg: 34, step: 1.6, sw: 'L', demand: D.guard }] },
        HEDGE,
        { t: 'custom', run: away, w: 0.45, r: 0.85, maxD: 3.4, cd: 6, when: () => pressed >= 2 },
        { t: 'custom', run: wake, red: true, w: 0.8, r: 1.5, dmg: 22, maxD: 15, cd: 9, phase: 2, demand: D.fire },
      ],
    },
    lines: WORDS,
    /** Before: bent over a fire of its own, stirring it. Then it hears her, and stands, and doesn't look away. */
    waits(dt, f) {
      const d = f.dist ?? 20; f.turnT = 9; f.wx = f.home.x; f.wz = f.home.z; if (n) tally(f, 0);
      if (f.state === 'idle' && (f.life < f.maxLife || f.phase > 1)) f.whole(); // she left: it's as if she never came
      if (f.state === 'idle') {
        f.vel.set(0, 0, 0); const x = f.home.x + Math.sin(f.homeFace + 0.5) * 1.35, z = f.home.z + Math.cos(f.homeFace + 0.5) * 1.35;
        if (d < 40 && !own?.on) own = light(x, z, 0.75, 0.01, 1e6, 0, 12); else if (d > 44 && own) { own.on = false; own = null; }
        if (d > 11.5) { f.face = f.homeFace + 0.5; f.act.a = 'stir'; } else f.face += (Math.atan2(Math.sin(f.to - f.face), Math.cos(f.to - f.face)) || 0) * Math.min(1, dt * 2.2);
      }
      if (f.phase === 1) f.rig.alight(false); smoke(dt, f); F().step(dt, P, C()?.hurt, f, null);
    },
    begin(f) { foe = f; n = 0; pressed = 0; laid = due = false; turn = 0; tally(f, 0); f.hush = false; let_ = look = 0; mine = false; f.rig.cold = false; f.rig.open = f.rig.peer = 0; f.rig.alight(false); if (own) { own.dur = own.t + 0.8; own = null; } },
    step(dt, f) {
      // it doesn't leave its own ground: past the stakes she's only as far as a pot will go
      const ex = f.pos.x - A.center.x, ez = f.pos.z - A.center.z, er = Math.hypot(ex, ez); if (er > 8.6 && f.alive) { const k = Math.max(8.6, er - 5 * dt) / er; f.pos.x = A.center.x + ex * k; f.pos.z = A.center.z + ez * k; }
      f.rig.toCam = Math.atan2(X.C.pos.x - f.pos.x, X.C.pos.z - f.pos.z); smoke(dt, f); if (!f.alive) { if (n) tally(f, 0); if (f.tired) f.rig.alight(false); F().clear(C()?.fx); return solid(X, f.rig, 0.75); } // it all goes out as it goes down
      F().step(dt, P, C()?.hurt, f, C()?.fx);
      if (f.mv?.m.t === 'volley') f.shotT = X.time;
      if (!f.hers) { // his own strokes, for each of the last four blows of his that come to nothing, before the half and before the end
        const top = f.phase === 1 ? f.maxLife / 2 : 0, k = clamp(Math.ceil((top + 4 * COST - f.life) / COST), 0, 4);
        if (f.mv?.m !== STAND && f.mv?.m !== KINDLE) { if (k !== n) { mine = true; f.rig.cold = 'his'; tally(f, k); } if (k === 4 && !f.mv && f.stun <= 0 && f.dist < 14) { f.begin(STAND); return; } }
        if ((look -= dt) > 0 && f.mv?.m !== STAND) f.rig.peer = !f.mv && look < 1.2 ? 1 : 0; else if (f.mv?.m !== STAND) f.rig.peer = 0;
      }
      if (due) { due = false; f.drop(); f.stun = 0; f.dazed = false; f.begin(PAY); }
      else if (!laid && f.life < f.maxLife * 0.8 && f.phase === 1 && !f.mv && f.stun <= 0 && f.dist > 2.5) { laid = true; f.begin(HEDGE); } // the first time it comes alone
    },
    /** She never gave him one. */
    falls(f) { if (f.tired) X.body.flag('captains/tired/oldsmoke', 1); },
    end(f, won) { F().clear(C()?.fx); own = null; tally(f, 0); if (won) f.rig.alight(false); foe = null; },
    /** Beaten, four strokes hang cold over its head. Spared, they go out one by one, and it never marks a fifth. */
    seat(r, dt, c) {
      spent = !!X.body.flag('captains/tired/oldsmoke'); const spared = G.one('captain/oldsmoke', 'sparedBy') === 'player/page' || c.restAt !== c.place; r.alight(false); /* nor at the supper: nothing's counted there */ r.cold = true; r.toCam = Math.atan2(X.C.pos.x - c.restPos.x, X.C.pos.z - c.restPos.z);
      r.left ??= spared || spent ? 0 : 4; r.tally(Math.ceil(r.left)); // (it was spared before she came in: they've long gone out)
      if (spared && r.left > 0 && !X.ui.modal) { const was = Math.ceil(r.left); r.left = Math.max(0, r.left - dt / 0.9); if (Math.ceil(r.left) < was) { const k = (was - 2.5) * 0.19 * r.size, y = c.restPos.y + r.height + 0.27 * r.size; C()?.fx.burst(tmp.set(c.restPos.x + Math.cos(r.toCam) * k, y, c.restPos.z - Math.sin(r.toCam) * k), 7, GREY, { speed: 0.5, size: 0.12, g: 0.5, life: 1.5 }); if (!r.left) X.sys.captains.voice('oldsmoke', WORDS.out, { over: false, r: 12 }); } }
      const k = spared && c.restAt === c.place ? weeks() : 0; r.carries(6 - k); hedging(k, c);
      mutter(c, dt); if (c.restAt === c.place) solid(X, r, 0.75); r.pose(dt, { speed: 0, run: 0, act: { a: 'sit' } }); if ((puff -= dt) < 0) { puff = 0.5; C()?.fx.burst(tmp.copy(r.root.position).setY(r.root.position.y + 1.3), 1, GREY, { speed: 0.4, size: 0.18, g: -0.8, life: 1.4 }); } },
  };
  /** Spared, how many weeks ago: a stake for each comes off its back. It laid hedges, once (people.js). */
  function weeks() { const at = X.body.flag('oldsmoke/spared') ?? X.body.flag('oldsmoke/spared', X.body.s.weeks); return clamp(X.body.s.weeks - at, 0, 6); }
  /** And goes in the ash beside it, laid, in a line, with a way through. */
  function hedging(k, c) {
    if (!row) { row = new THREE.InstancedMesh(parts.lean, parts.stakeMat, 6); row.count = 0; row.castShadow = true; X.scene.add(row); }
    if (row.count === k) return; const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'YXZ'), f = c.rest.root.rotation.y, sx = Math.cos(f), sz = -Math.sin(f), one = V(1, 1, 1);
    for (let i = 0; i < k; i++) { // two lengths of it: a stake, and two laid over against it
      const o = i % 3, u = 1.5 + (i > 2 ? 2.5 : 0) + [0.1, -0.5, -0.2][o], b = [0, 0.09, -0.09][o], x = c.restPos.x + sx * u + Math.sin(f) * b, z = c.restPos.z + sz * u + Math.cos(f) * b, h = X.floorBelow(x, c.restPos.y + 1.6, z, 3);
      row.setMatrixAt(i, m.compose(tmp.set(x, h ? h.point.y : c.restPos.y, z), q.setFromEuler(e.set(0, f, o ? -0.95 - 0.1 * o : 0.04)), one.setScalar(o ? 1 : 0.85)));
    }
    row.count = k; row.instanceMatrix.needsUpdate = true; row.computeBoundingSphere();
  }
  function smoke(dt, f) { if ((puff -= dt) > 0 || f.dist > 45) return; puff = 0.16; C()?.fx.burst(tmp.set(f.pos.x - Math.sin(f.face) * 0.3, f.pos.y + 2.1, f.pos.z - Math.cos(f.face) * 0.3), 1, Math.random() < 0.6 ? GREY : DARK, { speed: 0.5, size: 0.24, g: -1.2, life: 1.3 }); }
};
