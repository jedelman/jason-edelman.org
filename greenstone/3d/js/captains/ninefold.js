// Ninefold, Oldest in the Barrows. A great adder, thicker through than she is tall and longer than its hall.
//
// Dominance (the design): it's the biggest thing under the hill and means to be looked up at. So the fight is about its
// size. The head is what fights, with an adder's strike, which she knows (sidestep, or the lid), but the body goes
// where the head has been, lies in the way, and is a wall to anybeast on her feet. She rolls under it. Its scales
// turn the blade wherever it's ready for her (armor: strike when it's spent, or go heavy).
//   the strike, once or twice    pale: step aside, roll, or parry. Then its head is on the floor
//   the sweep                    pale: guard it or roll through it
//   the spit                     pale: the lid sends it back
//   the winding                  red: it runs round her till the ring's shut, and tightens. Out through the coils with a
//                                roll before then, or a heavy blow on a coil lets the whole ring go. It comes alone first
//   below half                   it sloughs its skin where it lies, and the new one is quick and bright and soft: now a
//                                cut anywhere on the body tells. It adds the charge (red) and the weight of its head
//                                from the vault (pale)
// It waits heaped in its own coils and gets taller as she gets nearer. Beaten, it draws its coils in and sits.
//
// And nobeast cuts it? It was due to slough before she came, and a snake does that by rubbing. Every strike that goes into the
// floor beside her helps it along; so at the half it puts its chin down and crawls out of itself, in no hurry, and turns round
// new, and soft, and not a mark on it. After that its head's held lower every time. When it's done it lays it down, and looks at her.
import * as THREE from 'three';
import { DEMAND as D } from '../foes.js';
import { mutters } from './buzzard.js';
import { seeThrough } from '../seethrough.js';
import { n64ify } from '../n64.js';

const N = 45, GAP = 0.8, LEN = N * GAP, THICK = 0.72, SIDES = 8, DS = 0.22, KEPT = 280; // nine folds, five joints to a fold
const TAU = Math.PI * 2, UP = new THREE.Vector3(0, 1, 0);
const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x), lerp = (a, b, k) => a + (b - a) * k, out = (k) => 1 - (1 - k) * (1 - k);
const girth = (i) => (i < 5 ? lerp(0.46, 0.58, i / 5) : i < 14 ? lerp(0.58, THICK, (i - 5) / 9) : i < 28 ? THICK : THICK * (1 - 0.9 * ((i - 28) / (N - 28)) ** 1.2));
const SPARK = 0xd4e8ff, HUSK = 0xf0e8cc;
let looked = false; // it wore itself out, and she never struck it (kept with the save: captains/tired/ninefold)
const WORDS = {
  meet: 'Most of them look at the floor.',             // new
  get spare() { return looked ? ['You never looked at the floor.'] : ['You stopped.', 'I don’t stop.']; }, // new, both: the first where she never struck it
  spared: 'Go on. Ask something else.',                // new
  idle: 'Well? You’re the one standing.',              // new
  turned: 'They don’t look at the floor here. I was passed the cheese.', // new
};
const ALOUD = { spared: ['Nobeast comes in here to ask me anything but how big I am.'] }; // new. To nobeast, with nothing stopping for it

// ---------------------------------------------------------------- its skins, and its shape: one mesh, a joint every pace
const OLD = { back: 0x9a8f70, zig: 0x40382a, side: 0x7c7258, spot: 0x4c4434, belly: 0x564e40, band: 0xd2c8a4, eye: 0xa8c4cc }, // dull and cloudy: it's due to slough
  NEW = { back: 0xc4c8b4, zig: 0x1a1612, side: 0x9ca090, spot: 0x1c1a18, belly: 0x34343a, band: 0xece2bc, eye: 0xf04818 };
let shape = null;
function makeShape() {
  const pos = [], skin = [], uv = [], along = [], cols = [[], []], c = new THREE.Color(), v = new THREE.Vector3(), m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  const vert = (b, x, y, z, u, w, s, tone, shade) => { pos.push(x, y, z); skin.push(b, 0, 0, 0); uv.push(u, w); along.push(s); [OLD, NEW].forEach((P, k) => { c.set(typeof tone === 'string' ? P[tone] : tone).multiplyScalar(shade); cols[k].push(c.r, c.g, c.b); }); };
  // the body: eight-sided, flat underneath. Head joint is 0; joint i of the body is i + 1
  const ring = (i, k) => { const a = ((k + 0.5) / SIDES) * TAU, g = girth(i); return [Math.sin(a) * g * 1.05, Math.max(-0.7, Math.cos(a)) * g * 0.95]; };
  for (let i = 0; i < N - 1; i++) for (let k = 0; k < SIDES; k++) {
    // face k runs from edge k-1 to edge k: 0 is the back, 1 and 7 its shoulders, 2 and 6 the flanks, 4 the belly
    const [ax, ay] = ring(i, (k + 7) % 8), [bx, by] = ring(i, k), [cx, cy] = ring(i + 1, k), [dx, dy] = ring(i + 1, (k + 7) % 8), z = i % 2 ? 1 : 7;
    const tone = i % 5 === 4 && k !== 4 ? 'band' : k === 0 || k === z ? 'zig' : k === 4 ? 'belly' : k === 1 || k === 7 ? 'back' : (k === 2 || k === 6) && i % 2 === (k === 2 ? 0 : 1) ? 'spot' : 'side';
    const up = [1, 0.95, 0.8, 0.6, 0.45, 0.6, 0.8, 0.95], s = i / N, t = (i + 1) / N, sh = up[k];
    const A = [i + 1, ax, ay, 0, k * 0.5, i * 1.5, s, tone, sh], B = [i + 1, bx, by, 0, (k + 1) * 0.5, i * 1.5, s, tone, sh], C = [i + 2, cx, cy, 0, (k + 1) * 0.5, i * 1.5 + 1.5, t, tone, sh], E = [i + 2, dx, dy, 0, k * 0.5, i * 1.5 + 1.5, t, tone, sh];
    const tooth = tone !== 'band' && k === z ? (k === 1 ? [0, 1] : [1, 0]) : null; // the zigzag's teeth, on one shoulder and then the other
    [[A, B, C], [A, C, E]].forEach((T, h) => { for (const q_ of T) { if (tooth) q_[7] = tooth[h] ? 'zig' : 'back'; vert(...q_); } });
  }
  // the head: a viper's, broad at the back. Sections along z, each [z, half width, top, bottom]
  const loft = (b, S, toneOf) => { const at = (j, k) => { const [z, w, t, d] = S[j], a = ((k + 0.5) / 8) * TAU, y = Math.cos(a); return [Math.sin(a) * w, y > 0 ? y * t : y * d, z]; };
    for (let j = 0; j < S.length - 1; j++) for (let k = 0; k < 8; k++) { const p = [at(j, (k + 7) % 8), at(j, k), at(j + 1, k), at(j + 1, (k + 7) % 8)], sh = [1, 0.94, 0.8, 0.62, 0.5, 0.62, 0.8, 0.94][k]; for (const n of [0, 2, 1, 0, 3, 2]) vert(b, ...p[n], k * 0.4, j * 0.7 + (n > 1 ? 0.7 : 0), 0, toneOf(j, k), sh); }
    const L = S.length - 1; for (let k = 1; k < 7; k++) for (const n of [0, k + 1, k]) vert(b, ...at(L, n), 0, 0, 0, toneOf(L, 4), 0.7); };
  const part = (b, geo, tone, sx, sy, sz, x, y, z, rx = 0, ry = 0, rz = 0, sh = 1) => { const g = geo.index ? geo.toNonIndexed() : geo, p = g.attributes.position; m.compose(new THREE.Vector3(x, y, z), q.setFromEuler(e.set(rx, ry, rz)), new THREE.Vector3(sx, sy, sz)); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(m); vert(b, v.x, v.y, v.z, 0, 0, 0, tone, sh); } };
  const JAW = N + 1, FANG = N + 2, TONGUE = N + 3, BOX = new THREE.BoxGeometry(1, 1, 1), CONE = new THREE.ConeGeometry(1, 1, 5);
  loft(0, [[-0.5, 0.42, 0.38, 0.34], [-0.05, 0.74, 0.44, 0.1], [0.55, 0.68, 0.42, 0.06], [1.1, 0.44, 0.32, 0.05], [1.5, 0.27, 0.2, 0.05]], (j, k) => (j < 2 && (k === 1 || k === 7) ? 'zig' : j === 0 && k === 0 ? 'back' : k > 2 && k < 6 ? 0x8a3038 : k === 2 || k === 6 ? 'side' : 'back')); // the V an adder wears
  loft(JAW, [[-0.15, 0.5, 0.02, 0.26], [0.4, 0.56, 0.02, 0.24], [0.95, 0.38, 0.02, 0.18], [1.35, 0.2, 0.02, 0.1]], (j, k) => (k < 2 || k > 6 ? 0xa03a44 : 'belly'));
  for (const s of [-1, 1]) { part(0, BOX, 'zig', 0.2, 0.12, 0.62, s * 0.5, 0.36, 0.72, 0.16, s * -0.24, s * -0.5); part(FANG, CONE, 0xfaf4dc, 0.055, 0.5, 0.055, s * 0.24, -0.24, 0, Math.PI, 0, 0); } // its brows; its fangs
  part(TONGUE, BOX, 0xc02838, 0.05, 0.03, 0.6, 0, 0, 0.3); for (const s of [-1, 1]) part(TONGUE, BOX, 0xc02838, 0.04, 0.03, 0.3, s * 0.08, 0, 0.7, 0, s * 0.5, 0);
  const g = [0, 1].map((k) => { const b = new THREE.BufferGeometry(), n = pos.length / 3, w = new Uint8Array(n * 4); for (let i = 0; i < n; i++) w[i * 4] = 255;
    b.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); b.setAttribute('color', new THREE.Float32BufferAttribute(cols[k], 3)); b.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); b.setAttribute('along', new THREE.Float32BufferAttribute(along, 1));
    b.setAttribute('skinIndex', new THREE.Uint8BufferAttribute(skin, 4)); b.setAttribute('skinWeight', new THREE.BufferAttribute(w, 4, true)); return b; });
  // scales, 32 by 32 and near-grey, like the land's textures
  const S = 32, d = new Uint8Array(S * S * 4); for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const r = Math.floor(y / 8), ox = ((x + (r % 2) * 4) % 8) - 3.5, oy = (y % 8) / 8, w = 4 * Math.sqrt(1 - oy * 0.9), edge = Math.abs(ox) > w - 0.6 || y % 8 === 7, n = edge ? 128 : 205 + 45 * (1 - oy); d.set([n, n, n, 255], (y * S + x) * 4); }
  const map = new THREE.DataTexture(d, S, S); map.wrapS = map.wrapT = THREE.RepeatWrapping; map.magFilter = map.minFilter = THREE.NearestFilter; map.colorSpace = THREE.SRGBColorSpace; map.needsUpdate = true;
  const eye = new THREE.SphereGeometry(0.13, 6, 4), eyes = new THREE.BufferGeometry(), ep = []; for (const s of [-1, 1]) { const t = eye.toNonIndexed().attributes.position; for (let i = 0; i < t.count; i++) ep.push(t.getX(i) * 0.6 + s * 0.6, t.getY(i) + 0.2, t.getZ(i) * 1.3 + 0.78); } eyes.setAttribute('position', new THREE.Float32BufferAttribute(ep, 3));
  return { g, map, eyes };
}

/** A line of points the body lies along, newest first, and a walk down it by true length. */
class Trail {
  constructor() { this.p = new Float32Array(KEPT * 2); this.n = 0; }
  clear() { this.n = 0; }
  copy(t) { this.p.set(t.p); this.n = t.n; return this; }
  add(x, z) { this.p.copyWithin(2, 0, (KEPT - 1) * 2); this.p[0] = x; this.p[1] = z; this.n = Math.min(KEPT, this.n + 1); }
  /** Points at each of the lengths asked for (s0, then every GAP), from (x, z) on. */
  walk(x, z, s0, o, from, n) {
    let i = 0, ax = x, az = z, bx = this.p[0], bz = this.p[1], L = Math.hypot(bx - ax, bz - az), done = 0;
    for (let k = from; k < n; k++) { const s = s0 + (k - from) * GAP; while (done + L < s && i < this.n - 1) { done += L; ax = bx; az = bz; i++; bx = this.p[i * 2]; bz = this.p[i * 2 + 1]; L = Math.hypot(bx - ax, bz - az); } const q = L > 1e-5 ? (s - done) / L : 0; o[k * 3] = lerp(ax, bx, Math.min(q, 40)); o[k * 3 + 2] = lerp(az, bz, Math.min(q, 40)); }
  }
}
// Heaped: in from the outside, up onto itself, and the head out of the middle.
const LOOPS = [2.4, 1.3, 1.85, 0.95, 0.5];
function heapTrail(t, x, z, turn) {
  t.clear(); let a = turn, r = LOOPS[0]; const pts = [];
  for (let l = 0; l < LOOPS.length; l++) { const n = Math.ceil((TAU * LOOPS[l]) / DS); for (let k = 0; k < n; k++) { const u = clamp((k / n - 0.72) / 0.28), R = lerp(LOOPS[l], LOOPS[l + 1] ?? 0.3, u * u * (3 - 2 * u)); a += DS / R; r = R; pts.push(x + Math.sin(a) * r, z + Math.cos(a) * r); } }
  for (let k = Math.max(0, pts.length / 2 - KEPT); k < pts.length / 2; k++) t.add(pts[k * 2], pts[k * 2 + 1]);
}

let left = null; // how its body lay when the fight's rig went: the one that sits after draws in from there
function makeRig(X) {
  shape ||= makeShape();
  const root = new THREE.Group(), bones = [], j = {}, mat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, map: shape.map }), uReach = { value: 0.16 }, uWorm = { value: new THREE.Color(0, 0, 0) };
  const bone = (name, parent, x = 0, y = 0, z = 0) => { const b = new THREE.Bone(); b.name = name; b.position.set(x, y, z); parent.add(b); bones.push(b); j[name] = b; return b; };
  bone('head', root); for (let i = 0; i < N; i++) bone(`seg${i}`, root); bone('jaw', j.head, 0, -0.06, 0.1); bone('fangs', j.head, 0, -0.02, 1.05); bone('tongue', j.head, 0, -0.04, 1.4);
  n64ify(mat); seeThrough(mat);
  const was = mat.onBeforeCompile, key = mat.customProgramCacheKey(); // only as much of it glows as is in the blow: the head and neck, or all of it
  mat.onBeforeCompile = function (s, r) { was.call(this, s, r); s.uniforms.uReach = uReach; s.uniforms.uWorm = uWorm; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float along; varying float vAlong;').replace('#include <begin_vertex>', '#include <begin_vertex>\n  vAlong = along;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vAlong; uniform float uReach; uniform vec3 uWorm;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n  totalEmissiveRadiance *= 1.0 - smoothstep(uReach * 0.6, uReach, vAlong);\n  totalEmissiveRadiance += diffuseColor.rgb * uWorm * (0.3 + 0.7 * smoothstep(-0.9, 0.9, dot(normal, (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz)));')
      .replace('seeFade *= 1.0 - seeFlatBelow;', '').replace('mix(0.3, 1.0, seeThin)', 'mix(0.16, 1.0, seeThin * seeThin)'); }; // (seethrough.js: what's flat and below her is ground, and stays; but the top of a coil isn't ground, and a coil that's between them goes thinner than a wall does)
  mat.customProgramCacheKey = () => `${key}|ninefold`;
  const skel = new THREE.Skeleton(bones, bones.map(() => new THREE.Matrix4())), mesh = new THREE.SkinnedMesh(shape.g[0], mat); mesh.bind(skel, new THREE.Matrix4()); mesh.frustumCulled = false; root.add(mesh);
  const eyes = new THREE.Mesh(shape.eyes, new THREE.MeshBasicMaterial({ color: OLD.eye })); j.head.add(eyes);
  const rig = { kind: 'ninefold', species: 'adder', root, mesh, j, size: 1, height: 1.9, wide: 0.9, rise: 0, bright: false, heaped: true, low: 0, room: 9, at: new Float32Array((N + 1) * 3), gaze: 1 };
  rig.glow = (hex, k) => { mat.emissive.setHex(hex).multiplyScalar(k); }; rig.show = rig.shown = () => {};
  /** Which skin it's in: the old one, or what was under it. */
  rig.skin = (fresh) => { rig.bright = fresh; mesh.geometry = shape.g[fresh ? 1 : 0]; eyes.material.color.set(fresh ? NEW.eye : OLD.eye); };
  /** The halls are lit by glow-worms, and that light's in the walls' own colours: it needs some of its own, or it's a hole in the dark. */
  rig.wormlit = (on) => { uWorm.value.setRGB(on ? 0.62 : 0, on ? 0.68 : 0, on ? 0.42 : 0); mat.fog = eyes.material.fog = !on; }; // (nor does the dark's fog touch the walls)
  j.head.scale.setScalar(1.32);
  const live = new Trail(), heap = new Trail(), A = new Float32Array(N * 3), B = new Float32Array(N * 3), lie = rig.at, high = new Float32Array(N + 1);
  const heapAt = new THREE.Vector3(); let known = false, mix = 1, gone = 0, lift = 0.2, reach = 0, side = 0, jaw = 0, time = Math.random() * 9, yaw = 0, pitch = 0, turnY = 0, slack = 0;
  /** Where it heaps itself. slow: draws its coils in to there from wherever they lie. */
  rig.settle = (x, z, turn, slow = false) => { heapAt.set(x, 0, z); heapTrail(heap, x, z, turn); rig.heaped = true; if (!slow) { live.copy(heap); mix = 1; } known = true; };
  /** Out of the heap: from here on the body goes where the head goes. */
  rig.loose = () => { if (!rig.heaped) return; if (mix > 0.5) live.copy(heap); rig.heaped = false; mix = 0; slack = 4; };
  /** Every coil that lies round a point, drawn in. */
  rig.draw = (x, z, far, k) => { const p = live.p; for (let i = 0; i < live.n; i++) { const dx = p[i * 2] - x, dz = p[i * 2 + 1] - z; if (dx * dx + dz * dz < far * far) { p[i * 2] = x + dx * k; p[i * 2 + 1] = z + dz * k; } } };
  rig.lying = () => ({ trail: new Trail().copy(live), bright: rig.bright, high: Float32Array.from(high) });
  rig.lay = (l) => { live.copy(l.trail); high.set(l.high); rig.skin(l.bright); mix = 0; known = true; };
  rig.reach = uReach;

  const H = new THREE.Vector3(), BP = new THREE.Vector3(), C1 = new THREE.Vector3(), C2 = new THREE.Vector3(), bz = new Float32Array(13 * 3), dir = new THREE.Vector3(), up = new THREE.Vector3(), rt = new THREE.Vector3(), mx = new THREE.Matrix4(), eu = new THREE.Euler();
  /** Set root's place and turn first (root.position.y is the floor, and alt above it). */
  rig.pose = (dt, s) => {
    time += dt; const p = root.position, f = root.rotation.y, gy = p.y - (s.alt || 0), act = s.act, a = act?.a, st = act?.st, k = clamp(act?.k ?? 0), sit = a === 'sit' || a === 'down' && rig.heaped;
    if (!known) rig.settle(p.x, p.z, f);
    // how the forebody is held: how high the head is, how far out in front, how far to one side; and how fast it gets there
    let L = 1.95 + Math.sin(time * 1.3) * 0.12, F = -0.1, Z = Math.sin(time * 0.8) * 0.3, J = 0.03, q = 6;
    if (rig.heaped) { L = sit ? 0.02 : lerp(0.05, 2.0, rig.rise); Z = Math.sin(time * 0.6) * 0.25 * rig.rise; F = sit ? 0.9 : 0.5; q = 2.4; }
    else if (!a && rig.low > 0.01) { L = lerp(L, 0.02, rig.low); F = lerp(F, clamp(rig.room - 3.2, -1.5, 0.5), rig.low); Z = lerp(Z, rig.room < 3.2 ? 0.8 : 0, rig.low); q = lerp(q, 1.5, rig.low); }
    if (a === 'threat') { L = 2.3; J = 0.5; q = 5; }
    else if (a === 'N') { L = 0; F = 0.4; Z = k < 0.3 ? Math.sin(time * 7) * 0.55 : Math.sin(time * 2.2) * 0.3; q = k < 0.3 ? 9 : 5; } // chin down: rubbing, and then out
    else if (a === 'T') { if (st === 'w') { L = k < 0.5 ? lerp(1.95, 2.35, out(k * 2)) : lerp(2.35, 1.4, k * 2 - 1); F = -1.9 * out(k); J = k > 0.45 ? 0.75 : 0.1; q = 11; } /* up, and back, and its mouth open */ else if (st === 'a') { L = 0.12; F = 1.1; J = 0.9; q = 48; } else { L = k < 0.7 ? 0 : 0.7; F = lerp(0.9, 0, k); J = k < 0.5 ? 0.35 : 0; q = k < 0.3 ? 30 : 6; } Z = 0; }
    else if (a === 'R' || a === 'L') { const m = a === 'R' ? 1 : -1; if (st === 'w') { L = lerp(1.2, 0.35, k); F = -0.7; Z = 2.5 * m * out(k); J = 0.2; q = 9; } else if (st === 'a') { L = 0.12; Z = lerp(2.5, -2.7, k) * m; F = 1.4 * Math.sin(clamp(k * 1.1) * Math.PI) + 0.1; J = 0.3; q = 70; } else { L = k < 0.65 ? 0 : 0.7; Z = -2.2 * m * (1 - k); F = 0; q = 9; } }
    else if (a === 'C') { L = st === 'r' ? 1.4 : 2.5; F = st === 'w' ? -0.6 * k : st === 'a' ? 0.7 : 0; J = st === 'w' ? 0.5 * k : st === 'a' ? 1 : 0.2; q = st === 'a' ? 30 : 8; }
    else if (a === 'H') { L = st === 'w' ? lerp(1.4, 0.3, k) : 0.15; F = st === 'w' ? -1.2 * k : 0.6; J = 0.35; Z = 0; q = st === 'a' ? 30 : 9; }
    else if (a === 'W') { L = act.up ?? 0.45; F = 0.3; Z = 0; J = 0.25; q = 12; }
    else if (a === 'V') { if (st === 'w') { L = lerp(1.9, 3.1, out(k)); F = -0.3; J = 0.5; q = 7; } else if (st === 'a') { L = 0; F = 0.3; J = 0.1; q = 60; } else { L = k < 0.8 ? 0 : 0.7; F = 0.3; J = 0; q = 7; } Z = 0; }
    else if (a === 'M') { L = k < 0.28 ? 0.3 : lerp(0.3, 3.0, out(clamp((k - 0.28) / 0.3))); F = 0; J = k > 0.45 ? 1 : 0.1; Z = k < 0.28 ? Math.sin(time * 30) * 0.35 : Math.sin(time * 1.7) * 0.4; q = 10; }
    else if (a === 'stagger' || a === 'dazed') { L = a === 'dazed' ? 0.3 : 0.45; Z = Math.sin(time * 3.6) * 1.0; F = 0.4; J = 0.4; q = 8; }
    else if (a === 'down') { L = 0; F = 0.4; Z = 0.4; J = 0.2; q = 4; }
    const m = 1 - Math.exp(-q * dt); lift += (L - lift) * m; reach += (F - reach) * m; side += (Z - side) * m; jaw += (J - jaw) * (1 - Math.exp(-14 * dt));

    // where the head has been: a line with a snake's sway in it, a point every so often
    const lx = live.p[0], lz = live.p[1], gap = Math.hypot(p.x - lx, p.z - lz);
    if (!rig.heaped) { if (gap > 5) rig.settle(p.x, p.z, f); else if (gap > DS) { gone += gap; const w = Math.cos(gone * 1.25) * 0.2 * Math.min(1, gap / DS / 2), nx = (p.z - lz) / gap, nz = -(p.x - lx) / gap; live.add(p.x + nx * w, p.z + nz * w); } }
    if (!rig.heaped && slack > 0) { slack -= dt; const p_ = live.p; for (let i = 14; i < live.n; i++) { const dx = p_[i * 2] - heapAt.x, dz = p_[i * 2 + 1] - heapAt.z, d = Math.hypot(dx, dz); if (d < 1.9 && d > 0.05) { const w = 1 + (dt * 0.9) / d; p_[i * 2] = heapAt.x + dx * w; p_[i * 2 + 1] = heapAt.z + dz * w; } } } // the heap falls open behind it
    mix = rig.heaped ? Math.min(1, mix + dt / 2.4) : 0; const M = mix * mix * (3 - 2 * mix);
    if (rig.heaped && mix >= 1 && live.p[0] !== heap.p[0]) live.copy(heap);

    // the head, over the floor or over its own heap
    const sf = Math.sin(f), cf = Math.cos(f), d0 = lerp(1.7, 3.0, clamp(lift / 3)), hx = lerp(p.x, heapAt.x, M), hz = lerp(p.z, heapAt.z, M), pile = Math.max(0, high[0] - 0.45) * Math.max(M, clamp(lift), rig.low);
    H.set(hx + sf * reach + cf * side, gy + 0.42 + lift + pile + (s.alt || 0), hz + cf * reach - sf * side); if (rig.vault) H.y = Math.min(H.y, rig.vault(H.x, H.z) - 0.7);
    // the body behind it, laid along the line by its true length
    live.walk(p.x, p.z, d0, A, 0, N); if (M > 0) { heap.walk(heapAt.x, heapAt.z, Math.min(0.6, d0), B, 0, N); for (let i = 0; i < N * 3; i++) A[i] = lerp(A[i], B[i], M); }
    // the neck: up from the floor behind, and over. How many joints it takes is by its length
    BP.set(A[0], gy + high[0], A[2]); const tx = A[0] - A[6], tz = A[2] - A[8], tl = Math.hypot(tx, tz) || 1, rise = H.y - BP.y;
    C2.set(BP.x + (tx / tl) * (0.5 + rise * 0.5), BP.y + rise * 0.06, BP.z + (tz / tl) * (0.5 + rise * 0.5)); C1.set(H.x - sf * (0.5 + rise * 0.12), H.y - rise * 0.34, H.z - cf * (0.5 + rise * 0.12));
    let nl = 0; for (let i = 0; i <= 12; i++) { const t = i / 12, u = 1 - t, b0 = u * u * u, b1 = 3 * u * u * t, b2 = 3 * u * t * t, b3 = t * t * t; for (let c = 0; c < 3; c++) { const v = 'xyz'[c]; bz[i * 3 + c] = b0 * H[v] + b1 * C1[v] + b2 * C2[v] + b3 * BP[v]; } if (i) nl += Math.hypot(bz[i * 3] - bz[i * 3 - 3], bz[i * 3 + 1] - bz[i * 3 - 2], bz[i * 3 + 2] - bz[i * 3 - 1]); }
    const nj = Math.min(8, Math.max(2, Math.round(nl / GAP)));
    for (let i = N - 1; i >= nj; i--) { lie[i * 3 + 3] = A[(i - nj) * 3]; lie[i * 3 + 5] = A[(i - nj) * 3 + 2]; }
    // where it crosses itself the newer coil rides over the older, so a ring drawn tight becomes a heap
    const ease = 1 - Math.exp(-7 * dt);
    for (let i = N - 1; i >= nj; i--) { const x = lie[i * 3 + 3], z = lie[i * 3 + 5], g = girth(i); let y = g * 0.7; for (let o = N - 1; o > i + 2; o--) { const ex = lie[o * 3 + 3] - x, ez = lie[o * 3 + 5] - z, w = (g + girth(o)) * 0.86, e2 = ex * ex + ez * ez; if (e2 < w * w) y = Math.max(y, high[o - nj] + (g + girth(o)) * 0.8 * Math.sqrt(1 - e2 / (w * w) * 0.75)); } high[i - nj] += (Math.min(y, 2.5) - high[i - nj]) * ease; }
    for (let i = nj; i < N; i++) { const n = i - nj, y = (high[Math.max(0, n - 1)] + high[n] * 2 + high[Math.min(N - 1 - nj, n + 1)]) / 4; lie[i * 3 + 4] = gy + y; }
    for (let i = 0; i < nj; i++) { const t = (i / nj) * 12, w = Math.floor(t), u = t - w; for (let c = 0; c < 3; c++) lie[i * 3 + 3 + c] = lerp(bz[w * 3 + c], bz[Math.min(12, w + 1) * 3 + c], u); }
    lie[0] = H.x; lie[1] = H.y; lie[2] = H.z;

    // joints: each faces the one before it, and its back stays uppermost
    up.set(0, 1, 0);
    for (let i = N - 1; i >= 0; i--) {
      const o = i * 3 + 3, n = i ? o - 3 : 0, r = Math.min(N, i + 2) * 3, dx = lie[n] - lie[r], dy = lie[n + 1] - lie[r + 1], dz = lie[n + 2] - lie[r + 2];
      dir.set(dx * cf - dz * sf, dy, dx * sf + dz * cf); if (dir.lengthSq() < 1e-8) dir.set(0, 0, 1); dir.normalize();
      if (i > nj) up.lerp(UP, 0.4); up.addScaledVector(dir, -up.dot(dir)); if (up.lengthSq() < 1e-6) up.set(0, 1, 0); up.normalize(); rt.crossVectors(up, dir);
      const b = bones[i + 1], wx = lie[o] - p.x, wz = lie[o + 2] - p.z; b.position.set(wx * cf - wz * sf, lie[o + 1] - p.y, wx * sf + wz * cf); b.quaternion.setFromRotationMatrix(mx.makeBasis(rt, up, dir));
      const br = 1 + Math.sin(time * 1.1 - i * 0.35) * 0.025; b.scale.set(br, br, 1); // it breathes
    }
    // and the head looks at her, as far as its neck lets it
    const P = X.P.pos, wx = P.x - H.x, wz = P.z - H.z, wd = Math.hypot(wx, wz), blow = st === 'a' || a === 'H' || a === 'W' && !act.up, limp = a === 'down' || sit || a === 'stagger' || a === 'dazed';
    const ty = blow || limp || wd > 26 ? 0 : clamp(Math.atan2(Math.sin(Math.atan2(wx, wz) - f), Math.cos(Math.atan2(wx, wz) - f)), -1.2, 1.2) * rig.gaze, tp = limp ? 0.1 : blow ? 0.12 : clamp(Math.atan2(H.y - (P.y + 0.7), Math.max(1, wd)), -0.2, 0.95), hm = 1 - Math.exp(-(blow ? 30 : 7) * dt);
    yaw += (ty - yaw) * hm; pitch += (tp - pitch) * hm; turnY = a === 'R' || a === 'L' ? clamp(side * 0.25, -0.7, 0.7) : 0;
    const h = j.head; dir.set(H.x - p.x, H.y - p.y, H.z - p.z); h.position.set(dir.x * cf - dir.z * sf, dir.y, dir.x * sf + dir.z * cf); h.quaternion.setFromEuler(eu.set(pitch - jaw * 0.3, yaw + turnY, a === 'down' && !rig.heaped ? 0.7 : Math.sin(time * 0.8) * 0.05, 'YXZ'));
    j.jaw.rotation.x = jaw * 0.85; j.fangs.scale.setScalar(jaw > 0.3 ? Math.min(1, jaw * 1.3) : 1e-4); j.tongue.scale.setScalar(jaw < 0.12 && !limp && Math.sin(time * 5) > 0.55 ? 1 : 1e-4);
  };
  if (left) { rig.lay(left); }
  return rig;
}

// ---------------------------------------------------------------- the fight
export default (X) => {
  const { P, lib, bus } = X, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), A = lib.arenas['place/barrowhalls'], HX = 16, HZ = 7.2; // the hall, either side of its middle
  const vault = (x, z) => A.floor + 2.5 + 2.1 * Math.sqrt(Math.max(0, 1 - ((z - A.center.z) / HZ) ** 2)), inHall = (v, w) => { v.x = clamp(v.x, A.center.x - HX + w, A.center.x + HX - w); v.z = clamp(v.z, A.center.z - HZ + w, A.center.z + HZ - w); return v; };
  const mutter = mutters(X, 'ninefold', ALOUD);
  let husk = null, unlocked = false, wound = false, blow = null, through = 0;
  const cbt = () => X.sys.combat, near = V(), tmp = V();

  // It shoves her hard enough to put her through a wall between one step and the next. So the walls hold her here as well.
  let within = false;
  function hold() {
    const p = P.pos, dx = p.x - A.center.x, dz = p.z - A.center.z, stair = dz > 0 && dx < -10.9 && dx > -14.7;
    if (within && Math.abs(p.y - A.floor) < 2 && Math.abs(dx) < HX + 3 && Math.abs(dz) < HZ + 3 && !stair) { p.x = A.center.x + clamp(dx, 0.32 - HX, HX - 0.32); p.z = A.center.z + clamp(dz, 0.32 - HZ, HZ - 0.32); }
    within = Math.abs(p.x - A.center.x) < HX && Math.abs(p.z - A.center.z) < HZ && Math.abs(p.y - A.floor) < 3;
  }
  // The body's a wall to her on her feet, and she can go under it with a roll. Every step it's about.
  function wall(rig, dt, soft) {
    const L = rig.at, me = cbt()?.me; let bd = 9, bi = -1, bx = 0, bz = 0, pen = 0;
    for (let i = 3; i < N; i++) { const g = girth(i) + 0.27, o = i * 3 + 3, y = L[o + 1] - P.pos.y; if (y - g > 1.05 || y + g < 0.15) continue; const ax = L[o], az = L[o + 2], n = Math.min(i + 1, N - 1) * 3 + 3, vx = L[n] - ax, vz = L[n + 2] - az, u = clamp(((P.pos.x - ax) * vx + (P.pos.z - az) * vz) / (vx * vx + vz * vz + 1e-6)), dx = P.pos.x - ax - vx * u, dz = P.pos.z - az - vz * u, d = Math.hypot(dx, dz) - g; if (d < bd) { bd = d; bi = i; bx = dx; bz = dz; pen = -d; } }
    if (bd >= 0 || P.mode !== 'walk' || rig.vault === vault && Math.abs(P.pos.z - A.center.z) > HZ) { through = 0; return; }
    if (me?.st === 'roll') { through = me.dir; return; }
    const l = Math.hypot(bx, bz) || 1, k = Math.min(pen, (soft ? 3 : 7) * dt); let nx = bx / l, nz = bz / l;
    if (through) { const tx = Math.sin(through), tz = Math.cos(through); if (nx * tx + nz * tz < 0) { nx = tx; nz = tz; } } // out the side she was going
    // but never into the hall's own walls (she'd come out the other side of them): there she's held, and it gives way
    const px = P.pos.x + nx * k, pz = P.pos.z + nz * k, out_ = rig.vault !== vault; if (out_ || Math.abs(px - A.center.x) < HX - 0.5) P.pos.x = px; if (out_ || Math.abs(pz - A.center.z) < HZ - 0.55) P.pos.z = pz; const vn = P.vel.x * nx + P.vel.z * nz; if (vn < 0) { P.vel.x -= nx * vn; P.vel.z -= nz * vn; }
  }
  // Her blade on the body. The old skin turns it; the new one doesn't. A heavy blow on the ring lets the ring go.
  function cut(f) {
    const C = cbt(), me = C.me; if (me.st !== 'attack' || !me.swung || me.t > me.A.w + me.A.a) { if (me.st !== 'attack' || me.t < me.A.w) blow = null; return; }
    if (blow === me.A || me.hit.has(f)) return; const B = me.A, L = f.rig.at; let bd = 9, bi = -1;
    for (let i = 3; i < N; i++) { const o = i * 3 + 3, dx = L[o] - P.pos.x, dz = L[o + 2] - P.pos.z, d = Math.hypot(dx, dz) - girth(i); if (d > B.reach * 0.9 || d > bd || Math.abs(L[o + 1] - P.pos.y - 0.6) > 1.1) continue; const t = Math.atan2(dx, dz) - P.face; if (d > 0.3 && Math.abs(Math.atan2(Math.sin(t), Math.cos(t))) > B.arc / 2) continue; bd = d; bi = i; }
    if (bi < 0) return; blow = B; const o = bi * 3 + 3, g = girth(bi), at = tmp.set(lerp(L[o], P.pos.x, 0.5 * g), L[o + 1] + g * 0.4, lerp(L[o + 2], P.pos.z, 0.5 * g)), wind_ = f.mv?.m === WIND && f.mv.st === 'w' && f.mv.t > 0.5;
    if (B.heavy && wind_) { C.fx.burst(at, 18, SPARK, { speed: 6, size: 0.08, life: 0.4 }); C.fx.flash(at, SPARK, { size: 1.4, t: 0.14 }); X.stop = Math.max(X.stop, 0.1); X.shake = Math.max(X.shake, 0.4); f.struck(B.dmg * 0.6, { poise: 999, heavy: true, from: P.pos, knock: 0, stun: 1.7 }); bus.emit('hit', { foe: f, dmg: B.dmg * 0.6, heavy: true, pos: at }); return; }
    if (f.rig.bright) { const n = B.dmg * 0.6 * (me.full ? 1.5 : 1); f.struck(n, { poise: (B.poise || 8) * 0.4, heavy: !!B.heavy, from: P.pos, knock: 0 }); C.fx.burst(at, B.heavy ? 12 : 7, SPARK, { speed: 4.2, size: 0.065, life: 0.3 }); C.fx.flash(at, SPARK, { size: 0.6, t: 0.1 }); X.stop = Math.max(X.stop, 0.04); bus.emit('hit', { foe: f, dmg: n, heavy: !!B.heavy, pos: at }); return; }
    C.fx.burst(at, 9, 0xb4ac98, { speed: 3, size: 0.085, life: 0.36 }); X.stop = Math.max(X.stop, 0.03); if (!B.heavy) { me.n = 9; me.jarred = 0.16; } bus.emit('armor', { foe: f });
  }

  // ---- its own blows
  /** The winding. It goes round her, wherever she goes, till there's no way out on her feet; then the ring stops with her in it, and tightens. */
  const R0 = 3.5, R1 = 1.35;
  function winding(f, mv, dt, { fx, hurt }) {
    const m = mv.m, t = mv.t, rig = f.rig, quick = f.phase === 2 ? 1.12 : 1;
    if (!mv.c) { mv.c = inHall(P.pos.clone().setY(f.ground), 4.4); mv.a = Math.atan2(f.pos.x - mv.c.x, f.pos.z - mv.c.z); mv.r = Math.hypot(f.pos.x - mv.c.x, f.pos.z - mv.c.z); mv.s = f.side; mv.w = 0; mv.ring = fx.ring(mv.c, R0 - 0.3, m.w / quick, { red: true, hold: true }); if (X.lock === f) { X.lock = null; unlocked = true; } } // the camera would spin
    f.vel.set(0, 0, 0); mv.sw = 'W'; rig.reach.value = 1.4;
    if (t < m.w) {
      mv.st = 'w'; mv.k = t / m.w; f.glow = 0.55 + 0.45 * mv.k; const shut = clamp((t - (m.w - 0.38)) / 0.38);
      if (t < m.w * 0.56) { const dx = P.pos.x - mv.c.x, dz = P.pos.z - mv.c.z, d = Math.hypot(dx, dz), k = Math.min(d, 4.6 * dt) / (d || 1); mv.c.x += dx * k; mv.c.z += dz * k; inHall(mv.c, 4.4); mv.ring.at(mv.c.x, f.ground, mv.c.z); } else if (Math.hypot(P.pos.x - mv.c.x, P.pos.z - mv.c.z) < R0 - 0.5) mv.in = true;
      mv.w += ((t > 0.3 ? (m.turns * TAU) / (m.w - 0.45) : 0.6) - mv.w) * (1 - Math.exp(-7 * dt)); mv.a += mv.s * mv.w * dt * (1 - shut * 0.6);
      if (shut) { const r = lerp(R0, R1, shut * shut), k = r / mv.r; rig.draw(mv.c.x, mv.c.z, 5.4, k); mv.r = r; } else mv.r += (R0 - mv.r) * (1 - Math.exp(-5 * dt));
      f.pos.x = mv.c.x + Math.sin(mv.a) * mv.r; f.pos.z = mv.c.z + Math.cos(mv.a) * mv.r; f.face = mv.a + (mv.s * Math.PI) / 2; f.act.up = 0;
      if (t > 0.35 && !mv.went) { mv.went = true; bus.emit('swoop', { foe: f }); }
      return false;
    }
    if (!mv.hit) { mv.hit = true; mv.st = 'r'; mv.ring.end(); mv.ring = null; f.glow = 0; X.shake = Math.max(X.shake, 0.5); fx.burst(tmp.copy(mv.c).setY(f.ground + 0.3), 20, 0xb8a888, { speed: 5, size: 0.12, life: 0.6 }); bus.emit('slam', { foe: f }); if (Math.hypot(P.pos.x - mv.c.x, P.pos.z - mv.c.z) < 2.2 && Math.abs(P.pos.y - f.ground) < 1.5) hurt(m.dmg, mv.c, { red: true, knock: 5, demand: D.roll, foe: f }); else if (mv.in) f.wears?.('miss'); }
    mv.k = clamp((t - m.w) / m.r); f.act.up = 0.1; // wound round nothing, its head hanging
    return t > m.w + m.r;
  }
  /** Its weight: up to the vault, and down on where she's standing. */
  function falling(f, mv, dt, { fx, hurt, track, glow }) {
    const m = mv.m, t = mv.t; mv.sw = 'V'; f.rig.reach.value = 0.24;
    if (t < m.w) {
      mv.st = 'w'; mv.k = t / m.w; track(6); glow(m.w - t);
      if (!mv.to) mv.to = V(); if (t < m.w * 0.72) { const d = Math.min(f.dist, 6.2); mv.to.set(f.pos.x + Math.sin(f.to) * d, f.ground, f.pos.z + Math.cos(f.to) * d); inHall(mv.to, 1); mv.ring ||= fx.ring(mv.to, m.radius, m.w, { hold: true }); mv.ring.at(mv.to.x, f.ground, mv.to.z); mv.x = f.pos.x; mv.z = f.pos.z; }
      if (t > m.w - 0.2) { const k = (t - m.w + 0.2) / 0.2, e = k * k; f.pos.x = lerp(mv.x, mv.to.x, e); f.pos.z = lerp(mv.z, mv.to.z, e); f.vel.set(0, 0, 0); if (k > 0.45) mv.st = 'a'; }
      return false;
    }
    if (!mv.hit) { mv.hit = true; mv.ring?.end(); mv.ring = null; f.glow = 0; const from = tmp.set(f.pos.x - Math.sin(f.face) * 1.2, f.ground, f.pos.z - Math.cos(f.face) * 1.2); if (Math.hypot(P.pos.x - f.pos.x, P.pos.z - f.pos.z) < m.radius + 0.28) hurt(m.dmg, from, { knock: 6, demand: D.reach, foe: f }); else { mv.near = Math.hypot(P.pos.x - f.pos.x, P.pos.z - f.pos.z); f.went?.(m.radius); } if (f.mv !== mv) return false; X.shake = Math.max(X.shake, 0.6); fx.burst(near.set(f.pos.x, f.ground + 0.15, f.pos.z), 24, 0xb8a888, { speed: 6, size: 0.13, life: 0.7 }); fx.halo(near, 0xb8a888, m.radius, 0.3, true); bus.emit('slam', { foe: f }); }
    mv.st = 'r'; mv.k = clamp((t - m.w) / m.r); return t > m.w + m.r;
  }
  /** Below half: out of its old skin, and up to show her. It leaves the skin lying. */
  function slough(f, mv, dt, { fx }) {
    const t = mv.t; mv.sw = 'M'; mv.st = 'r'; mv.k = clamp(t / 2.6); f.vel.set(0, 0, 0); f.rig.reach.value = 1.4; f.glowC = 0xffffff; f.glow = t < 0.72 ? 0.8 + 0.8 * Math.sin(t * 40) : Math.max(0, 2.6 * (1 - (t - 0.72) * 5)); f.flash = 0;
    if (t < 0.72) { f.jolt = 1; return false; }
    if (!mv.done) { mv.done = true; X.shake = Math.max(X.shake, 0.5); shed(f); const L = f.rig.at; for (let i = 2; i < N; i += 3) fx.burst(tmp.set(L[i * 3 + 3], L[i * 3 + 4] + 0.4, L[i * 3 + 5]), 4, HUSK, { speed: 2.6, size: 0.1, life: 0.9, g: 3 }); bus.emit('swoop', { foe: f }); f.def.turns = 0.3; }
    if (t > 1.25 && !mv.hiss) { mv.hiss = true; fx.halo(tmp.set(f.pos.x, f.ground + 2.6, f.pos.z), HUSK, 5, 0.5); X.shake = Math.max(X.shake, 0.35); const a = Math.atan2(P.pos.x - f.pos.x, P.pos.z - f.pos.z); if (f.dist < 7) { P.vel.x += Math.sin(a) * 7; P.vel.z += Math.cos(a) * 7; } }
    return t > 2.6;
  }
  /** The same, and nobeast helped. Chin down, rubbing; then forward, out of it, a coil at a time, and it lies there behind her the shape she was. */
  function creep(f, mv, dt, { fx }) {
    const t = mv.t, OUT = 1.1, UP_ = 3.5; mv.st = 'r'; f.vel.set(0, 0, 0); f.glow = 0; f.flash = 0; mv.sw = t < UP_ ? 'N' : 'M'; mv.k = t < UP_ ? t / UP_ : 0.3 + clamp((t - UP_) / 1.1) * 0.7;
    if (mv.to === undefined) { let bd = -1; for (let i = -4; i <= 4; i++) { const a = f.face + i * 0.4, q = inHall(tmp.set(f.pos.x + Math.sin(a) * 7, 0, f.pos.z + Math.cos(a) * 7), 1.6), d = Math.hypot(q.x - f.pos.x, q.z - f.pos.z) + 0.5 * Math.min(6, Math.hypot(q.x - P.pos.x, q.z - P.pos.z)) - Math.abs(i) * 0.4; if (d > bd) { bd = d; mv.to = a; } } }
    if (t < OUT) return false;
    if (!mv.done) { mv.done = true; shed(f); f.def.turns = 0.3; const L = f.rig.at; for (let i = 2; i < N; i += 5) fx.burst(tmp.set(L[i * 3 + 3], L[i * 3 + 4] + 0.3, L[i * 3 + 5]), 1, HUSK, { speed: 0.7, size: 0.1, life: 1.4, g: 1 }); X.sys.sound?.cue?.('leaves', { n: 6 }, f.pos); }
    const v = 3 * clamp((t - OUT) / 0.5) * clamp((UP_ + 0.3 - t) / 0.6); f.face += clamp(Math.atan2(Math.sin(mv.to - f.face), Math.cos(mv.to - f.face)), -dt * 1.4, dt * 1.4) + Math.sin(t * 5) * 0.5 * dt; f.pos.x += Math.sin(f.face) * v * dt; f.pos.z += Math.cos(f.face) * v * dt; inHall(f.pos, 1.2);
    if (t > UP_) f.face += clamp(Math.atan2(Math.sin(f.to - f.face), Math.cos(f.to - f.face)), -dt * 2, dt * 2);
    return t > UP_ + 1.5;
  }
  /** Where to heap itself, not to be between her and the lens: round what it held, well off the line, beyond her sooner than on this side, and not at the lens's back. */
  function aside(p, q) {
    const o = A.center, c = X.C.pos, dx = P.pos.x - c.x, dz = P.pos.z - c.z, l = Math.hypot(dx, dz) || 1; let best = -99;
    for (let i = 0; i < 16; i++) {
      const v = inHall(tmp.set(p.x + Math.sin(i * Math.PI / 8) * 4.6, 0, p.z + Math.cos(i * Math.PI / 8) * 4.6), 3.1); if (v.x > o.x + 6.5 || v.x < o.x - 7 && v.z > o.z - 1 || Math.hypot(v.x - p.x, v.z - p.z) < 3.8) continue;
      const on = ((v.x - c.x) * dx + (v.z - c.z) * dz) / l, u = clamp(on / l), k = 2 * Math.min(4.2, Math.hypot(v.x - c.x - dx * u, v.z - c.z - dz * u)) + (on - l) * 0.3 - (on < 3 ? 4 : 0); if (k > best) { best = k; q.set(v.x, 0, v.z); }
    }
  }
  let had = null;
  function shed(f) {
    if (!husk) { const b = f.rig.mesh.skeleton.bones.map(() => new THREE.Bone()), g = new THREE.Group(); b.forEach((q) => { q.matrixAutoUpdate = false; g.add(q); }); husk = { g, b, m: new THREE.SkinnedMesh(shape.g[0], new THREE.MeshLambertMaterial({ color: HUSK, emissive: 0x4a4c34, map: shape.map, flatShading: true })) }; n64ify(husk.m.material); husk.m.bind(new THREE.Skeleton(b, b.map(() => new THREE.Matrix4())), new THREE.Matrix4()); husk.m.frustumCulled = false; g.add(husk.m); X.scene.add(g); }
    f.rig.root.updateWorldMatrix(true, true); const flat = new THREE.Matrix4().makeScale(1, 0.34, 1).setPosition(0, (1 - 0.34) * f.ground + 0.02, 0);
    f.rig.mesh.skeleton.bones.forEach((q, i) => { husk.b[i].matrix.multiplyMatrices(flat, q.matrixWorld); }); husk.g.visible = true; husk.g.scale.y = 1; husk.g.position.y = 0; husk.g.updateMatrixWorld(true); f.rig.skin(true);
  }
  const LAID = { speed: 0, run: 0, act: null }, WIND = { t: 'custom', run: winding, red: true, w: 2.5, r: 1.6, turns: 1.45, dmg: 50, maxD: 8, cd: 11, demand: D.roll, when: (f) => wound || f.phase === 2 },
    SHED = { t: 'custom', run: slough, w: 2.6, r: 0 }, CREEP = { t: 'custom', run: creep, w: 9, r: 0, even: true };

  return {
    title: 'Oldest in the Barrows', // v1
    arena: { ...A, center: V(A.center.x - 4.4, A.center.y, A.center.z), r: 14, foe: V(A.center.x - 4.4, A.center.y, A.center.z) }, near: 7.8, // the whole hall is its ground: she's out of it down the stair, or by the door she came in at; and it lets her walk half of it, looking up, before it begins. (Reckoned from where it lies, and wider than the hall is: from the hall's middle she could go by along the wall, at its elbow, and down the stair)
    out: (p) => Math.abs(p.z - A.center.z) > HZ + 1.2, // up on the stair she's out of it, whatever the paces say: she used to stand there and sling at it
    def: {
      life: 680, speed: 3.4, r: 0.8, seg: 0.6, size: 2.6, poise: 104, keep: 3.4, acorns: 100, sight: 16, turns: 1, demand: D.sidestep,
      rig: () => { const r = makeRig(X); r.vault = vault; r.wormlit(true); return r; },
      phases(f) { f.drop(); f.stun = 0; f.poise = f.maxPoise; f.begin(f.hers === false ? CREEP : SHED); },
      tires: { roll: 30, miss: 30, guard: 15, parry: 90 },
      /** Its head goes down on the floor, clear of her, and it goes on looking at her. That's all. */
      sits(rig, dt, f) { const dx = P.pos.x - f.pos.x, dz = P.pos.z - f.pos.z, a = Math.atan2(dx, dz) - f.face; rig.room = Math.hypot(dx, dz); f.face += clamp(Math.atan2(Math.sin(a), Math.cos(a)), -dt, dt); rig.root.rotation.y = f.face; rig.low += (1 - rig.low) * Math.min(1, dt * 2); rig.pose(dt, LAID); return f.t > 3.4; },
      moves: [
        { t: 'lunge', w: 0.92, a: 0.22, r: 1.05, dash: 4.6, reach: 1.75, arc: 1.15, dmg: 38, minD: 0, maxD: 6.4, cd: 0.9, sw: 'T', demand: D.sidestep },
        { t: 'combo', maxD: 5.6, cd: 3.4, hits: [
          { w: 0.78, a: 0.2, r: 0.2, reach: 1.6, arc: 1.15, dmg: 28, step: 3.4, sw: 'T', demand: D.sidestep }, { w: 0.6, a: 0.2, r: 1.15, reach: 1.7, arc: 1.15, dmg: 36, step: 3.8, sw: 'T', demand: D.sidestep }] },
        { t: 'melee', w: 0.8, a: 0.24, r: 0.95, reach: 3.7, arc: 3.2, dmg: 32, step: 0, maxD: 3.4, cd: 3.4, sw: 'R', knock: 6, demand: D.guard },
        { t: 'volley', w: 0.75, r: 0.8, n: 3, spread: 0.5, speed: 10.5, dmg: 20, proj: 'spit', minD: 3.4, maxD: 14, cd: 5, sw: 'C', demand: D.shots },
        WIND,
        { t: 'custom', run: falling, w: 1.25, r: 1.2, radius: 1.9, reach: 4, dmg: 42, maxD: 7, cd: 6, phase: 2, demand: D.reach },
        { t: 'charge', w: 0.85, a: 0.95, r: 1.0, speed: 13, dmg: 42, minD: 4, maxD: 14, cd: 9, phase: 2, red: true, demand: D.roll },
      ],
    },
    lines: WORDS,
    /** Before she's near: heaped, its chin on its own back. The nearer she comes the higher it goes. */
    waits(dt, f) {
      const r = f.rig, d = f.dist ?? 20; f.turnT = 9; f.wx = f.home.x; f.wz = f.home.z; f.def.turns = 1;
      if (f.state === 'idle' && (f.life < f.maxLife || f.phase > 1)) f.whole(); // she left: it's as if she never came
      if (f.state === 'idle') { if (!r.heaped) r.settle(f.home.x, f.home.z, f.homeFace, true); f.vel.set(0, 0, 0); f.face += Math.atan2(Math.sin(f.to - f.face), Math.cos(f.to - f.face)) * Math.min(1, dt * 1.2) || 0; } else if (f.state === 'home') r.loose();
      const up = clamp((17.5 - d) / 6.5); r.rise += (up - r.rise) * Math.min(1, dt * 1.6); if (f.phase === 1 && r.bright) r.skin(false); wall(r, dt); hold();
    },
    begin(f) {
      had = null; wound = false; unlocked = false; f.def.turns = 1; f.rig.loose(); f.rig.skin(false); f.rig.low = 0; if (husk) husk.g.visible = false; left = null;
    },
    step(dt, f) {
      const m = f.mv?.m; if (had && !m && f.hers === false && f.life < f.maxLife * 0.9) f.cd += 0.7 + 0.5 * (1 - f.life / f.maxLife); had = m; if (unlocked && m !== WIND) { unlocked = false; if (f.alive && !X.lock) X.lock = f; }
      if (m !== WIND && m !== SHED && m !== CREEP && !(m?.t === 'charge')) f.rig.reach.value = 0.16; else if (m?.t === 'charge') f.rig.reach.value = 1.4;
      if (!f.alive) { if (f.t > 0.2) left = f.rig.lying(); return; }
      inHall(f.pos, 0.5); cut(f); wall(f.rig, dt); hold(); // (it could go down the stair after her, and under the floor, and there was nobeast left to fight)
      if (!wound && f.life < f.maxLife * 0.8 && f.phase === 1 && !f.mv && f.stun <= 0 && f.dist < 9 && f.state !== 'notice') { wound = true; f.begin(WIND); } // the first time it comes alone
    },
    /** As it tires. (captains.js) */
    wearing(rig, dt, f, s) { if (f.alive) { rig.low = 0.7 * s.k; rig.room = f.dist; } },
    end(f, won) { if (won) left = f.rig.lying(); else { left = null; if (husk) husk.g.visible = false; } },
    /** Beaten: its coils drawn in on the far side of where its head came down, as she's looking, so what it held is in the open and
     *  it isn't heaped between her and the lens; and clear of the stair and of the door. */
    seat(r, dt, c) {
      looked = !!X.body.flag('captains/tired/ninefold');
      if (!r.sat || r.satAt !== c.restAt) {
        r.sat = true; r.satAt = c.restAt; r.skin(true); r.wormlit(c.restAt === c.place); r.vault = c.restAt === c.place ? vault : null; const p = c.restPos, q = V(p.x, 0, p.z), o = A.center;
        if (c.restAt === c.place) { let s = p.x < X.C.pos.x ? -4.6 : 4.6; if (p.x + s > o.x + 6.5 || p.x + s < o.x - HX + 3.1) s = -s; q.x += s; inHall(q, 3.1); if (q.x < o.x - 7) q.z = Math.min(q.z, o.z - 1); }
        if (looked && c.restAt === c.place) aside(p, q); // (nobeast has knocked it down: it's lying where she's standing, and the lens is anywhere)
        r.turn = c.restAt === c.place ? Math.atan2(p.x - q.x, p.z - q.z) : r.root.rotation.y; r.settle(q.x, q.z, r.turn, !!left); left = null;
      }
      if (husk?.g.visible && husk.g.scale.y > 0.36) { const k = husk.g.scale.y = Math.max(0.36, husk.g.scale.y - dt * 0.3); husk.g.position.y = A.floor * (1 - k); } // the old skin, with nothing in it, goes flat, and what it was lying over shows
      r.root.rotation.y = r.turn; // (captains.js puts it back to how he fell each time the world changes)
      mutter(c, dt); r.pose(dt, { speed: 0, run: 0, act: { a: 'sit' } }); if (P.pos.distanceToSquared(r.root.position) < 100) wall(r, dt, true);
    },
  };
};
