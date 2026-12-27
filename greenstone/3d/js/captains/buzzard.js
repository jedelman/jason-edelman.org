// The Buzzard, on the ash bridge. Opportunism: "Low loyalty, goes wherever the getting is good. Not quick or clever enough
// for plunder - just wants to drift ... that's the best perch for watching for sick or starving beasts" (Jason, 2026-12-02).
//
// So he watches first, from the tallest root, and he fights as he watches: high up, unhurried, waiting for her to be
// weak. Drink, or run herself out of breath, and he comes down at once. What he teaches is the window: he can't be reached
// up there (only the hazel pole can), and when he comes down is when to strike. Under half life he thinks better of it
// and goes back to his perch to look her over; and when he leaves it he comes in low with his feet out. That one's red.
//
// He's on a trunk over a gorge, so nothing he does pushes her off it: what lands on her there knocks her along it.
import * as THREE from 'three';
import { makeBeast, DEMAND as D } from '../foes.js';

export const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x), lerp = (a, b, k) => a + (b - a) * k, ease = (k) => k * k * (3 - 2 * k), TAU = Math.PI * 2;
export const WIND = 0xffd070; // a wind-up: straw, as everybeast's is, and a deeper one, since they're both pale birds. (It was orange, and the loft's was taken for red)
export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const turn = (a, b, k) => a + clamp(Math.atan2(Math.sin(b - a), Math.cos(b - a)), -k, k);

// ================================================================ what the two birds share (hollowhorn.js has these from here)
const SPH = new THREE.SphereGeometry(1, 7, 5), BOX = new THREE.BoxGeometry(1, 1, 1), CONE = new THREE.ConeGeometry(1, 1, 5), DISC = new THREE.CylinderGeometry(1, 1, 1, 9);
export const SHAPE = { SPH, BOX, CONE, DISC };
const cache = new Map(), mtx = new THREE.Matrix4(), quat = new THREE.Quaternion(), eul = new THREE.Euler(), a3 = V(), b3 = V(), col = new THREE.Color();
/**
 * More of a beast than makeBeast knows how to draw: [joint, shape, colour, half sizes, place, turn, shade]. One mesh a
 * joint, in the beast's own material, so it glows, darkens and goes with him.
 */
export function dress(rig, key, parts) {
  const by = {}; for (const [j, ...p] of parts) (by[j] ||= []).push(p);
  for (const j in by) {
    let g = cache.get(`${key}|${j}`);
    if (!g) {
      const pos = [], tint = [], idx = []; cache.set(`${key}|${j}`, (g = new THREE.BufferGeometry()));
      for (const [geo, hex, sx, sy, sz, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, shade = 0.3] of by[j]) {
        const p = geo.attributes.position, base = pos.length / 3; let lo = 1e9, hi = -1e9; mtx.compose(b3.set(x, y, z), quat.setFromEuler(eul.set(rx, ry, rz)), V(sx, sy, sz)); col.setHex(hex);
        for (let k = 0; k < p.count; k++) { a3.fromBufferAttribute(p, k).applyMatrix4(mtx); pos.push(a3.x, a3.y, a3.z); lo = Math.min(lo, a3.y); hi = Math.max(hi, a3.y); }
        for (let k = 0; k < p.count; k++) { const m = 1 - shade + shade * (hi > lo ? (pos[(base + k) * 3 + 1] - lo) / (hi - lo) : 1); tint.push(col.r * m, col.g * m, col.b * m); }
        for (let k = 0; k < geo.index.count; k++) idx.push(base + geo.index.getX(k));
      }
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(tint, 3)); g.setIndex(idx);
    }
    const m = new THREE.Mesh(g, rig.mesh.material); m.frustumCulled = false; rig.j[j].add(m);
  }
}

/** Blows struck standing: he comes down to it, and each hit has its own look (`as`, the rig's word for it). */
export function strikes(f, mv, h, m) {
  const H = m.hits[mv.i]; f.altT = 0; mv.sw = H.as;
  if (mv.t < H.w) { mv.st = 'w'; mv.k = mv.t / H.w; h.track(H.w - mv.t > 0.14 ? 5 : 1.2); h.glow(H.w - mv.t); if (f.dist > H.reach * 0.8 && !mv.i) h.on(2.2); }
  else if (mv.t < H.w + H.a) { mv.st = 'a'; mv.k = (mv.t - H.w) / H.a; f.glow = 0; h.on(f.dist < f.r + 0.55 || f.edge(0.02) ? 0 : (H.step || 0) / H.a); f.swung(H); mv.near = Math.min(mv.near ?? 99, f.dist); if (!mv.hit && f.reaches(H)) mv.hit = true; }
  else {
    if (mv.st === 'a') f.went(H.reach); // (for a page who won't strike him: combat.js)
    mv.st = 'r'; mv.k = clamp((mv.t - H.w - H.a) / H.r);
    if (mv.t >= H.w + H.a + H.r) { if (mv.i < m.hits.length - 1) { mv.i++; mv.t = 0; mv.st = 'w'; mv.hit = mv.done = mv.glint = false; mv.blow = null; mv.near = 99; } else return true; }
  }
}

/** A long way he's coming, laid on the ground: orange, or red. One mesh, moved and stretched. */
export function lane(X, { order = 3, fog = true } = {}) {
  const g = new THREE.PlaneGeometry(1, 1, 1, 6); g.rotateX(-Math.PI / 2); g.translate(0, 0, 0.5);
  const c = new Float32Array(g.attributes.position.count * 3); for (let i = 0; i < c.length / 3; i++) { const z = g.attributes.position.getZ(i); c[i * 3] = c[i * 3 + 1] = c[i * 3 + 2] = 0.35 + 0.65 * z; } g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0xff1408, vertexColors: true, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, fog, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }));
  m.renderOrder = order; m.visible = false; m.frustumCulled = false; X.scene.add(m);
  return {
    m, show(a, b, y, half, k) { m.visible = true; m.position.set(a.x, y + 0.08, a.z); m.rotation.y = Math.atan2(b.x - a.x, b.z - a.z); m.scale.set(half * 2, 1, Math.hypot(b.x - a.x, b.z - a.z)); m.material.opacity = 0.22 + 0.5 * k; },
    hide() { m.visible = false; },
  };
}
/** How near a point comes to a stretch of his path: he moves further in a step than she's wide. */
export const near = (p, a, b) => { const dx = b.x - a.x, dz = b.z - a.z, L = dx * dx + dz * dz, k = L ? clamp(((p.x - a.x) * dx + (p.z - a.z) * dz) / L) : 0; return Math.hypot(p.x - a.x - dx * k, p.z - a.z - dz * k); };

/**
 * A bird's own ways of standing, laid over makeBeast's (which knows how to stand, walk, fly, peck and fall). `ways[name]`
 * is (j, st, k, t, set) and set(joint, x, y, z) turns a joint; what's set is eased into and out of. rig.perched: he's up
 * on something, not flying. rig.way: how he's holding himself when there's no blow to show. A way may be `fast`, or `sink`.
 */
export function manners(rig, ways) {
  const base = rig.pose, j = rig.j, names = Object.keys(j), cur = new Map(names.map((n) => [n, { x: 0, y: 0, z: 0, w: 0, to: null }])), goal = new Map(names.map((n) => [n, V()]));
  let t = Math.random() * 9, sunk = 0;
  const set = (n, x, y = 0, z = 0) => { goal.get(n).set(x, y, z); cur.get(n).to = true; };
  rig.pose = (dt, s) => {
    const { alt, act } = s, a = act?.a, st = act?.st, way = a ? ways[a] && a : rig.way; t += dt;
    if (rig.perched) s.alt = 0; if (way === 'down') s.act = null; base(dt, s); s.alt = alt; s.act = act;
    for (const c of cur.values()) c.to = false;
    if (way) ways[way](j, st, act?.k ?? 0, t, set); if (way === 'slump' && s.look !== undefined) goal.get('head').y = s.look; // (sat down, and it's her he's looking at: captains.js, eyes)
    const q = 1 - Math.exp(-(st === 'a' || ways[way]?.fast ? 42 : 13) * dt);
    for (const [n, c] of cur) { // toward what's set, or back to what makeBeast does with it
      if (!c.to && c.w < 0.01) continue; const b = j[n], g = goal.get(n);
      if (c.to) { if (c.w < 0.01) { c.x = b.rotation.x; c.y = b.rotation.y; c.z = b.rotation.z; } c.x += (g.x - c.x) * q; c.y += (g.y - c.y) * q; c.z += (g.z - c.z) * q; c.w += (1 - c.w) * Math.max(q, 0.3); } else c.w += (0 - c.w) * q;
      b.rotation.set(lerp(b.rotation.x, c.x, c.w), lerp(b.rotation.y, c.y, c.w), lerp(b.rotation.z, c.z, c.w));
    }
    sunk += ((ways[way]?.sink || 0) - sunk) * q; j.body.position.y -= sunk;
  };
  return rig;
}

/**
 * Up in the air when he goes down? Then where he comes to rest is ground she can walk to, and that's what's remembered of
 * the fall (finds.js puts his piece there, captains.js sits him there). `ground(p)` finds it. He flaps down to it himself.
 */
export function falls(f, ground) {
  if (f.fallen) return; const say = f.say.bind(f), down = f.onDown; let was = null;
  f.fallen = { to: null };
  f.say = (what, data) => { if (what === 'down') { was = f.pos.clone(); f.fallen.to = ground(f.pos); f.pos.copy(f.fallen.to); } say(what, data); };
  f.onDown = (g, o) => { down?.(g, o); if (was) f.pos.copy(was); };
}
export function falling(f, dt) { // from there to there, while the count of the blow is still ringing
  const to = f.fallen?.to; if (f.alive || !to) return; let k = 1 - Math.exp(-4.5 * dt); if (f.tired) { const d = Math.hypot(to.x - f.pos.x, to.z - f.pos.z), w = f.fallen; k = Math.min(k, ((f.alt > 0.6 ? 3.4 : 2.6) * dt) / Math.max(0.01, d)); if (d < (w.far ?? 99) - 0.02) { w.far = d; w.t = 0; } else if ((w.t += dt) > 0.3) w.hop = true; f.altT = w.hop && d > 0.3 ? 1 : 0; } // (on his feet, if he's only tired; and over the rail, or over her, if they're in his way)
  f.pos.x += (to.x - f.pos.x) * k; f.pos.z += (to.z - f.pos.z) * k; f.ground = f.gy = to.y; f.okT = 1; f.vel.set(0, 0, 0);
}

/** Beaten, and sat there: what he says to nobeast, one at a time, when it's quiet and she's by. `aloud`: idle, before he's
 *  been spared (once she has gone off and come back), then spared, and at the Library turned. A line that's only so while
 *  something is as it is comes with a way to ask: [text, when]. When it isn't, it's passed over. */
export const lying = (X, id) => () => { const p = X.G.at(id); return !!p && p === X.G.at(); }; // still on the ground where they both are
export function mutters(X, id, aloud) {
  const said = (k) => X.body.flag(`captains/said/${id}/${k}`) || 0; let off = false, hush = 0;
  X.bus.on('spared', (e) => { if (e.id === id) hush = 5; });
  return (c, dt) => {
    const p = X.P.pos, d = Math.hypot(p.x - c.restPos.x, p.y - c.restPos.y, p.z - c.restPos.z), m = X.sys.murmur, k = c.restAt === 'place/library' ? 'turned' : X.G.one(`captain/${id}`, 'sparedBy') === 'player/page' ? 'spared' : 'idle'; if (d > 12) off = true; hush -= dt;
    if (d > 7.5 || hush > 0 || !aloud[k] || !m || m.now || m.quiet > 0 || X.ui.modal || X.view || X.sys.combat?.inFight || (k === 'idle' && !off)) return;
    let n = said(k); while (Array.isArray(aloud[k][n]) && !aloud[k][n][1]()) n++; const l = [aloud[k][n]].flat()[0]; if (l && X.sys.captains.voice(id, l, { key: `${k}${n}`, over: false, through: false, r: 9 })) X.body.flag(`captains/said/${id}/${k}`, n + 1);
  };
}

/** Sat there, or on his way home, he's as solid as he was on his feet: she goes round him, not into his lap. A little a step
 *  (combat.js does the same), or it would put her through a wall; and to one side, or walking straight at him she'd stick. */
export function solid(X, rig, r) {
  const p = X.P.pos, v = X.P.vel, q = rig.root.position, x = p.x - q.x, z = p.z - q.z, d = Math.hypot(x, z); if (X.P.mode !== 'walk' || d >= r || Math.abs(p.y - q.y) > 1.4) return;
  const m = Math.min(0.1, r - d), a = d > 1e-3 ? Math.atan2(x, z) : rig.root.rotation.y, sx = Math.sin(a), cz = Math.cos(a), by = v.x * sx + v.z * cz < -0.5 ? m * (v.x * cz - v.z * sx < 0 ? -0.7 : 0.7) : 0;
  p.x += sx * m + cz * by; p.z += cz * m - sx * by;
}

// ================================================================ the Buzzard
const DARK = 0x3e2413, MID = 0x7a4a26, PALE = 0xecd8ac, BAR = 0x4a2c16, HORN = 0x1c1a1a;
const FEATHERS = [];
{
  const P = (...a) => FEATHERS.push(a);
  // a heavy brow, the hook of his beak, the yellow at its root
  for (const s of [-1, 1]) P('head', BOX, DARK, 0.17, 0.045, 0.12, s * 0.12, 0.115, 0.16, 0.25, -s * 0.5, -s * 0.32, 0);
  P('head', BOX, 0xf0c030, 0.13, 0.075, 0.08, 0, 0.0, 0.235, 0.2); P('head', CONE, HORN, 0.055, 0.17, 0.06, 0, -0.13, 0.36, Math.PI, 0, 0, 0.1);
  // the ruff he sinks his head into; the pale band across him; shaggy to the shins
  P('neck', SPH, MID, 0.3, 0.17, 0.3, 0, 0.02, -0.02); P('body', SPH, 0x9a6638, 0.33, 0.17, 0.3, 0, 0.26, 0.12, -0.5); P('body', SPH, PALE, 0.29, 0.085, 0.12, 0, 0.06, 0.36, -0.35, 0, 0, 0.1);
  for (const [x, y] of [[-0.16, -0.08], [0.02, -0.12], [0.18, -0.06], [-0.07, -0.2], [0.12, -0.22]]) P('body', BOX, 0x8a5a30, 0.05, 0.1, 0.03, x, y, 0.4 - Math.abs(x) * 0.35 + y * 0.12, -0.3);
  for (const s of ['L', 'R']) { P(`leg${s}`, CONE, 0x9a6a3a, 0.15, 0.4, 0.17, 0, -0.12, 0, Math.PI); P(`leg${s}`, BOX, HORN, 0.03, 0.05, 0.05, 0, -0.52, 0.26); }
  // his tail, barred
  P('tail', BOX, 0xb08a58, 0.5, 0.04, 0.58, 0, 0.0, -0.28); for (const z of [0.1, 0.26, 0.42]) P('tail', BOX, BAR, 0.51, 0.055, 0.07, 0, 0, -z, 0, 0, 0, 0); P('tail', BOX, BAR, 0.52, 0.058, 0.11, 0, 0, -0.55, 0, 0, 0, 0);
  // broad wings: pale beneath with a dark edge and a dark patch at the wrist, which is how you know him overhead
  for (const [s, w] of [[1, 'L'], [-1, 'R']]) {
    P(`wing${w}`, BOX, PALE, 0.62, 0.012, 0.44, s * 0.36, -0.032, -0.12, 0, 0, 0, 0); P(`wing${w}`, BOX, BAR, 0.68, 0.055, 0.14, s * 0.34, -0.004, -0.42, 0, 0, 0, 0); P(`wing${w}`, BOX, 0xa87440, 0.6, 0.02, 0.16, s * 0.32, 0.03, 0.04, 0, 0, 0, 0);
    P(`tip${w}`, BOX, PALE, 0.4, 0.012, 0.36, s * 0.2, -0.03, -0.12, 0, s * 0.12, 0, 0); P(`tip${w}`, BOX, BAR, 0.14, 0.03, 0.22, s * 0.05, -0.03, 0.06, 0, 0, 0, 0); for (let k = 0; k < 4; k++) P(`tip${w}`, BOX, k % 2 ? DARK : BAR, 0.42, 0.034, 0.1, s * 0.56, 0, 0.12 - k * 0.15, 0, s * (-0.1 + k * 0.2), 0, 0);
  }
}
export const both = (set, y, z, ty = y * 0.4, tz = 0) => { set('wingL', 0, y, z); set('wingR', 0, -y, -z); set('tipL', 0, ty, tz); set('tipR', 0, -ty, -tz); };
export const WAYS = {
  // on his perch: head down in his shoulders, tail hanging, and one eye and then the other on her
  watch: (j, st, k, t, set) => { both(set, 1.42, -1.12, 0.5, 0.12); set('body', -0.12); set('neck', 0.5); set('head', -0.18, Math.sin(t * 0.7) > 0 ? 0.55 : -0.5, Math.sin(t * 0.7) > 0 ? 0.3 : -0.3); set('tail', -1.15); },
  // interested: she's hurt, or drinking
  lean: (j, st, k, t, set) => { both(set, 1.1, -0.7, 0.4, 0.1); set('body', 0.5); set('neck', 0.35); set('head', -0.55, Math.sin(t * 2.1) * 0.12, 0.42); set('tail', -0.6); },
  // high up, wings out and hardly moving: he drifts
  soar: (j, st, k, t, set) => { const f = Math.sin(t * 2.6) * 0.1; both(set, -0.12, 0.34 + f, 0.1, 0.18 + f * 0.8); set('body', 0.42, 0, Math.sin(t * 0.9) * 0.14); set('head', 0.25, Math.sin(t * 1.3) * 0.2, 0); set('legL', 1.3); set('legR', 1.3); },
  // over her, wings up in a V and feet let down: here he comes
  poise: (j, st, k, t, set) => { const f = Math.sin(t * 22) * 0.16; both(set, 0.1, 0.95 + f, 0.2, 0.25 + f); set('body', 0.1); set('head', 0.75); set('legL', -0.35); set('legR', -0.35); set('tail', -0.7); },
  // folded, and falling feet first
  stoop: (j, st, k, t, set) => { both(set, 1.0, 0.75, 0.7, 0.2); set('body', 0.55); set('head', -0.3); set('legL', -1.25); set('legR', -1.25); set('tail', 0.35); },
  // down, and it didn't go as he'd meant: wings all over the place
  sprawl: (j, st, k, t, set) => { const f = Math.sin(t * 7) * 0.07; set('wingL', 0, 0.35, -0.42 + f); set('wingR', 0, -0.2, 0.5 + f); set('tipL', 0, 0.5, -0.1); set('tipR', 0, -0.4, 0.2); set('body', 0.62, 0, 0.1); set('head', -0.1, Math.sin(t * 5) * 0.35, 0.25); },
  // low along the ground with his feet out in front of him
  rake: (j, st, k, t, set) => { const f = Math.sin(t * 30) * 0.05; both(set, 0.12, 0.3 + f, 0.2, 0.2); set('body', -0.5); set('neck', 0.5); set('head', 0.35); set('legL', -1.15, 0, -0.12); set('legR', -1.15, 0, 0.12); set('tail', 0.5); },
  // a wing, drawn back and thrown across; then the other
  buffetL: (j, st, k, t, set) => buffet(set, st, k, 1), buffetR: (j, st, k, t, set) => buffet(set, st, k, -1),
  // the beak: up and back, and then all of him goes after it
  peck: (j, st, k, t, set) => { both(set, st === 'a' ? 0.9 : 0.7, st === 'w' ? 0.25 : -0.3, 0.4, 0.1); if (st === 'w') { set('body', -0.55); set('neck', -0.4); set('head', 0.5); } else if (st === 'a') { set('body', 1.12); set('neck', 0.7); set('head', -0.75); } else { set('body', lerp(1.0, 0.1, k)); set('neck', lerp(0.6, 0, k)); set('head', lerp(-0.6, 0, k)); } },
  // beaten: down on his tail with his feet out, and no hurry
  slump: (j, st, k, t, set) => { set('wingL', 0, 0.85, -0.95); set('wingR', 0, -1.0, 0.85); set('tipL', 0, 0.5, 0.25); set('tipR', 0, -0.5, -0.3); set('body', -0.22, 0, 0.06); set('neck', 0.55); set('head', 0.3 + Math.sin(t * 1.4) * 0.04, Math.sin(t * 0.37) * 0.5, -0.12); set('legL', -1.32, 0.25); set('legR', -1.4, -0.25); set('tail', 0.9); },
  settled: (j, st, k, t, set) => { both(set, 1.4, -1.12, 0.5, 0.1); set('body', -0.18); set('neck', 0.2); set('head', -0.05, Math.sin(t * 0.5) > 0.3 ? 0.6 : -0.25, 0.1); set('legL', -1.35, 0.25); set('legR', -1.35, -0.25); set('tail', 0.9); },
};
WAYS.down = (...a) => WAYS.slump(...a); WAYS.stoop.fast = WAYS.rake.fast = true; WAYS.slump.sink = WAYS.down.sink = WAYS.settled.sink = 0.42; WAYS.sprawl.sink = 0.12;
function buffet(set, st, k, s) { // s: which wing. The other's out for balance
  const w = s > 0 ? 'L' : 'R', o = s > 0 ? 'R' : 'L';
  if (st === 'w') { set(`wing${w}`, 0, s * 0.75, s * 1.0); set(`tip${w}`, 0, s * 0.3, s * 0.35); set('body', -0.12, s * 0.75 * k, -s * 0.18); set('head', 0.1, -s * 0.6 * k); }
  else if (st === 'a') { set(`wing${w}`, 0, -s * 1.25, -s * 0.12); set(`tip${w}`, 0, -s * 0.5, 0); set('body', 0.3, -s * 0.85, s * 0.2); set('head', 0, s * 0.5); }
  else { set(`wing${w}`, 0, -s * lerp(1.0, -0.4, k), -s * 0.3); set('body', 0.2 * (1 - k), -s * 0.5 * (1 - k)); }
  set(`wing${o}`, 0, -s * 0.5, -s * 0.35); set(`tip${o}`, 0, -s * 0.3, 0);
}

const ALOUD = { // over his head, with nothing stopping for it
  idle: ['Go on over. I wasn’t using it.', 'It’s a good perch. You can see a limp from up there.'], // new
  spared: ['I don’t mind whose bridge it is. I go where the getting’s good.'], // new (after Jason’s "goes wherever the getting is good")
  turned: ['It’s out of the wind, and they bring it round.'], // new
};

export default (X, api) => {
  const { P, G, lib, bus, body } = X, C = () => X.sys.combat, me = 'captain/buzzard';
  const land = lib.arenas['place/ashbridge'], T = lib.holloway.bridge, FLY = 2.7, HIGH = 3.1;
  const PERCH = V(lib.holloway.x1 + 0.1, 4.74, T.z - 3.9); // the tallest root (land.js), streaked white
  const arena = { ...land, foe: PERCH }; // he's up there from the first she sees of him
  const onTrunk = (p) => p.x < 59.6 && Math.abs(p.z - T.z) < 1.7;
  const floor = (x, z) => { const h = X.floorBelow(x, 1.2, z, 2); return h && h.face.normal.y > 0.7 ? h.point.y : null; };
  const red = lane(X), P0 = V(), P1 = V(), from = V(), was = V();
  let watched = 0, going = null, seen = null, saw = G.at(me);
  const mutter = mutters(X, 'buzzard', ALOUD);

  // He's in the air more than he's on the ground, and the ground under him may be the bottom of the gorge: hold him to the
  // bridge's level, or he'd dip over the edge.
  const level = (f) => { if (f.alt > 0.5 || f.lift !== null) { f.ground = f.gy = 0; f.okT = Math.max(f.okT, 0.3); } };
  const weak = () => { const m = C().me; return body.s.life > 0 && (m.st === 'drink' || m.spent); };
  const mind = (f) => (f.wits ||= { plan: 'stoop', n: 0, perches: 0 });
  const next = (f, what) => { mind(f).plan = what; };
  const planned = (what) => (f) => mind(f).plan === what;
  const under = (f) => floor(f.pos.x, f.pos.z) !== null; // something to stand on
  /** After a blow: what now. He takes turns with himself, so that she can learn him. */
  function decide(f, after) {
    const m = mind(f); m.n++;
    if (f.phase === 2 && m.perches === 0) return next(f, 'perch');
    if (f.phase === 2 && m.perches === 1 && f.life < f.maxLife * 0.24) return next(f, 'perch');
    if (after === 'stoop') next(f, Math.random() < (f.phase === 2 ? 0.45 : 0.55) ? 'land' : f.phase === 2 ? 'rake' : 'stoop');
    else if (after === 'land') next(f, f.phase === 2 && Math.random() < 0.5 ? 'rake' : 'stoop');
    else next(f, Math.random() < 0.6 ? 'stoop' : 'land');
  }
  const hit = (f, dmg, at, o) => C().hurt(dmg, at, { foe: f, ...o });
  /** No blow of his puts her over: on the trunk it knocks her along it, and with the edge behind her, back to the middle. */
  const along = ({ foe }) => {
    if (foe?.node !== me) return; const m = C().me, k = Math.hypot(m.kx, m.kz), v = Math.hypot(P.vel.x, P.vel.z); let x = k ? m.kx / k : v ? P.vel.x / v : 0, z = k ? m.kz / k : v ? P.vel.z / v : 0;
    if (onTrunk(P.pos)) { x = Math.sign(x) || 1; z = 0; }
    else if (floor(P.pos.x + x * 1.2, P.pos.z + z * 1.2) === null || floor(P.pos.x + x * 2.6, P.pos.z + z * 2.6) === null) { x = land.center.x - P.pos.x; z = land.center.z - P.pos.z; const L = Math.hypot(x, z) || 1; x /= L; z /= L; }
    m.kx = x * k; m.kz = z * k; P.vel.x = x * v; P.vel.z = z * v;
  };
  for (const e of ['hurt', 'guard', 'broken']) bus.on(e, along);

  /** Two bodies don't share a place (combat.js sees to it for the rest; def.ghost), but he never shoulders her over the edge, and he goes over her when he's raking. */
  function apart(f) {
    if (P.mode !== 'walk' || f.alt > 1 || C().me.st === 'roll' || (f.mv?.m.red && f.mv.stage === 1)) return;
    const ax = f.pos.x - P.pos.x, az = f.pos.z - P.pos.z, d = Math.hypot(ax, az), q = f.r + 0.26 - d; if (q <= 0 || d < 1e-4 || Math.abs(f.pos.y - P.pos.y) > 1.4) return; const x = ax / d, z = az / d;
    if (floor(P.pos.x - x * (q + 0.4), P.pos.z - z * (q + 0.4)) !== null) { P.pos.x -= x * q; P.pos.z -= z * q; } else if (floor(f.pos.x + x * (q + 0.3), f.pos.z + z * (q + 0.3)) !== null) { f.pos.x += x * q; f.pos.z += z * q; }
  }

  const MOVES = [
    { // up, over her, wings in a V, and down. Then he's on the ground with his wings all over the place, and that's the window
      t: 'custom', plan: 'stoop', w: 2.05, r: 1.45, radius: 1.35, dmg: 35, cd: 0.1, demand: D.window, when: planned('stoop'),
      run(f, mv, dt, h) {
        const W = this.w, dive = 0.55, t = mv.t; if (!mv.init) { mv.init = true; mv.quick = mind(f).quick; mind(f).quick = false; mv.t = mv.quick ? 0.5 : 0; // (foe.landing() reads w - t: a quick one starts part way in, a slow one before the beginning)
          mv.side = Math.atan2(f.pos.x - P.pos.x, f.pos.z - P.pos.z); if (onTrunk(P.pos)) mv.side = f.pos.x >= P.pos.x ? Math.PI / 2 : -Math.PI / 2; return; }
        if (mv.stage === 0) { // climbing round to stand off from her a little, so she can see him do it
          f.altT = HIGH; f.lift = null; mv.st = 'w'; mv.k = t / W; mv.sw = t < W * 0.42 ? 'soar' : 'poise'; f.glow = t > W * 0.42 ? (W - t < dive + 0.25 ? 1 : 0.5) : 0.2; f.face = turn(f.face, f.to, dt * 6);
          const gx = P.pos.x + Math.sin(mv.side) * 3.1 - f.pos.x, gz = P.pos.z + Math.cos(mv.side) * 3.1 - f.pos.z, gd = Math.hypot(gx, gz), sp = Math.min(8.5, gd * 5); h.way.x = gd > 0.02 ? (gx / gd) * sp : 0; h.way.z = gd > 0.02 ? (gz / gd) * sp : 0; h.way.quick = 9;
          if (t >= W - dive) {
            mv.stage = 1; P1.set(P.pos.x + P.vel.x * 0.15, P.pos.y, P.pos.z + P.vel.z * 0.15); if (floor(P1.x, P1.z) === null) P1.copy(P.pos); mv.x = P1.x; mv.z = P1.z; mv.y = floor(P1.x, P1.z) ?? P.pos.y;
            mv.sx = f.pos.x; mv.sz = f.pos.z; mv.sh = f.alt; mv.ring = h.fx.ring(P1.setY(mv.y), this.radius, dive, { hold: true }); f.face = Math.atan2(mv.x - f.pos.x, mv.z - f.pos.z); h.fx.flash(from.set(f.pos.x, f.pos.y + f.tall * 0.7, f.pos.z), WIND, { size: 1.2, t: 0.14 }); f.say('swoop');
          }
        } else if (mv.stage === 1) {
          const k = clamp((t - (W - dive)) / dive); mv.st = 'w'; mv.k = k; mv.sw = 'stoop'; f.glow = 1; f.pos.x = lerp(mv.sx, mv.x, k); f.pos.z = lerp(mv.sz, mv.z, k); f.lift = lerp(mv.sh, 0, k * k) + mv.y; f.vel.set(0, 0, 0);
          if (k >= 1) {
            mv.stage = 2; mv.t = 0; mv.ring.end(); mv.ring = null; f.lift = null; f.alt = f.altT = 0; f.ground = f.gy = mv.y; f.okT = 0; f.glow = 0; P1.set(mv.x, mv.y + 0.15, mv.z); h.fx.burst(P1, 14, 0xb8a888, { speed: 4.5, size: 0.1 }); h.fx.burst(P1.setY(mv.y + 1), 8, 0x8a5a30, { speed: 2.4, size: 0.11, g: 2, life: 1.1 }); X.shake = Math.max(X.shake, 0.32); f.say('slam');
            if (Math.hypot(P.pos.x - mv.x, P.pos.z - mv.z) < this.radius + 0.28 && Math.abs(P.pos.y - mv.y) < 1.4) hit(f, this.dmg, from.set(mv.x - Math.sin(f.face) * 0.9, mv.y, mv.z - Math.cos(f.face) * 0.9), { knock: 4, demand: mv.quick ? D.breath : this.demand }); else { mv.near = Math.hypot(P.pos.x - mv.x, P.pos.z - mv.z); f.went(this.radius); }
          }
        } else { mv.sw = 'sprawl'; mv.st = 'r'; mv.k = clamp(t / this.r); f.altT = 0; f.face = turn(f.face, f.to, dt * 0.7); if (t >= this.r) { decide(f, 'stoop'); return true; } }
      },
    },
    { // he lands by her and beats at her with his wings: one, and the other
      t: 'custom', plan: 'land', maxD: 4, cd: 0.1, demand: D.guard, when: (f) => planned('land')(f) && mind(f).n % 2 === 0 && under(f),
      hits: [{ w: 0.85, a: 0.14, r: 0.16, reach: 2.7, arc: 2.2, dmg: 24, step: 0.9, knock: 4, sw: 'L', as: 'buffetL', demand: D.guard }, { w: 0.36, a: 0.14, r: 1.0, reach: 2.7, arc: 2.2, dmg: 27, step: 1.1, knock: 5, sw: 'R', as: 'buffetR', demand: D.guard }],
      run(f, mv, dt, h) { if (strikes(f, mv, h, this)) { decide(f, 'land'); return true; } },
    },
    { // or he has a go with the beak, and puts everything into it
      t: 'custom', plan: 'land', maxD: 4, cd: 0.1, demand: D.sidestep, when: (f) => planned('land')(f) && mind(f).n % 2 === 1 && under(f),
      hits: [{ w: 0.95, a: 0.13, r: 1.15, reach: 2.9, arc: 0.7, dmg: 35, step: 1.7, knock: 4, sw: 'T', as: 'peck', demand: D.sidestep }],
      run(f, mv, dt, h) { if (strikes(f, mv, h, this)) { decide(f, 'land'); return true; } },
    },
    { // low, feet first, all the way through where she's standing: red. She can roll under him, or off the line of it
      t: 'custom', phase: 2, plan: 'rake', w: 1.75, r: 1.5, dmg: 40, cd: 0.1, red: true, demand: D.roll, when: planned('rake'),
      run(f, mv, dt, h) {
        const W = this.w, RUN = 0.5, far = 7.2, over = 3.6, t = mv.t;
        if (!mv.init) { // which way he'll come from: about where he is, as long as there's ground beyond her to finish on
          mv.init = true; mv.t = mind(f).taught ? 0 : -0.6; mind(f).taught = 1; let best = null; const a0 = Math.atan2(f.pos.x - P.pos.x, f.pos.z - P.pos.z), t0 = onTrunk(P.pos); // his first is slower
          for (let k = 0; k < 13 && best === null; k++) { const a = t0 ? ((f.pos.x >= P.pos.x) === !(k % 2) ? 1 : -1) * Math.PI / 2 : a0 + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.5; if (floor(P.pos.x - Math.sin(a) * over, P.pos.z - Math.cos(a) * over) !== null) best = a; }
          mv.a = best ?? a0; return;
        }
        if (mv.stage < 2) {
          const go = W - RUN; mv.st = 'w'; mv.k = clamp(t / W); f.glow = t > 0.2 ? (W - t < 0.6 ? 1 : 0.5) : 0;
          if (t < go) { // round to the far end of it, and down
            if (t < go - 0.12) { P1.copy(P.pos); mv.x = P1.x; mv.z = P1.z; } const sx = mv.x + Math.sin(mv.a) * far, sz = mv.z + Math.cos(mv.a) * far, gx = sx - f.pos.x, gz = sz - f.pos.z, gd = Math.hypot(gx, gz), sp = Math.min(13, gd * 4.5); mv.sw = t < go * 0.5 ? 'soar' : 'rake'; f.altT = 3; f.lift = t < go * 0.45 ? null : (mv.h0 ??= f.alt, lerp(mv.h0, 0.55, ease(clamp((t - go * 0.45) / (go * 0.5)))));
            if (gd > 0.05) { h.way.x = (gx / gd) * sp; h.way.z = (gz / gd) * sp; h.way.quick = 11; } f.face = turn(f.face, gd > 2.5 && t < go * 0.45 ? Math.atan2(gx, gz) : f.to, dt * 9);
            P0.set(mv.x + Math.sin(mv.a) * Math.min(far, f.dist), 0, mv.z + Math.cos(mv.a) * Math.min(far, f.dist)); P1.set(mv.x - Math.sin(mv.a) * over, 0, mv.z - Math.cos(mv.a) * over); red.show(P0, P1, 0, 0.95, clamp(t / go));
          } else {
            if (mv.stage === 0) { mv.stage = 1; mv.sx = f.pos.x; mv.sz = f.pos.z; mv.ex = mv.x - Math.sin(mv.a) * over; mv.ez = mv.z - Math.cos(mv.a) * over; mv.L = Math.hypot(mv.ex - mv.sx, mv.ez - mv.sz); mv.v = Math.hypot(mv.x - mv.sx, mv.z - mv.sz) / RUN; mv.off = t; f.face = Math.atan2(mv.ex - mv.sx, mv.ez - mv.sz); f.say('swoop', { red: true }); }
            mv.sw = 'rake'; was.copy(f.pos); mv.go = Math.min(mv.L, (t - mv.off) * mv.v); const k = mv.go / mv.L; f.pos.x = lerp(mv.sx, mv.ex, k); f.pos.z = lerp(mv.sz, mv.ez, k); f.vel.set(0, 0, 0); f.lift = k < 0.6 ? 0.45 : lerp(0.45, 0, (k - 0.6) / 0.4); red.show(f.pos, P1.set(mv.ex, 0, mv.ez), 0, 0.95, 1);
            if (Math.random() < dt * 50) h.fx.burst(from.set(f.pos.x, 0.2, f.pos.z), 1, 0xb8a888, { speed: 2, size: 0.1, life: 0.5 });
            const by = near(P.pos, was, f.pos); mv.near = Math.min(mv.near ?? 99, by); if (!mv.hit && by < 1.2 && Math.abs(P.pos.y) < 1.4) { const r = hit(f, this.dmg, from.set(P.pos.x + Math.sin(mv.a), 0, P.pos.z + Math.cos(mv.a)), { knock: 6, red: true, demand: this.demand }); if (r !== 'none') mv.hit = true; if (f.mv !== mv) return; }
            if (k >= 1) { f.went(1.2); mv.stage = 2; mv.t = 0; red.hide(); f.lift = null; f.alt = f.altT = 0; f.okT = 0; f.glow = 0; f.vel.set(Math.sin(f.face) * 5, 0, Math.cos(f.face) * 5).multiplyScalar(floor(mv.ex + Math.sin(f.face), mv.ez + Math.cos(f.face)) === null ? 0 : 0.5); h.fx.burst(from.set(f.pos.x, 0.2, f.pos.z), 12, 0xb8a888, { speed: 4, size: 0.1 }); X.shake = Math.max(X.shake, 0.25); }
          }
        } else { mv.sw = 'sprawl'; mv.st = 'r'; mv.k = clamp(t / this.r); f.altT = 0; h.way.quick = 4; f.face = turn(f.face, f.to, dt * 1.6); if (t >= this.r) { decide(f, 'rake'); return true; } }
      },
    },
    { // "just wants to drift": he goes back up to look her over. He'll sit there till she's weak, or till he's bored
      t: 'custom', phase: 2, plan: 'perch', cd: 0.1, when: planned('perch'),
      run(f, mv, dt, h) {
        const r = f.rig; mv.st = 'r'; f.glow = 0; f.vel.set(0, 0, 0);
        if (mv.stage === 0) {
          if (!mv.init) { mv.init = true; mind(f).perches++; mv.sx = f.pos.x; mv.sz = f.pos.z; mv.sh = f.alt; mv.T = clamp(Math.hypot(PERCH.x - f.pos.x, PERCH.z - f.pos.z) / 8, 0.7, 1.7); }
          const k = ease(clamp(mv.t / mv.T)); mv.sw = 'fly'; f.pos.x = lerp(mv.sx, PERCH.x, k); f.pos.z = lerp(mv.sz, PERCH.z, k); f.lift = lerp(mv.sh, PERCH.y, Math.min(1, k * 1.25)) + Math.sin(k * Math.PI) * 0.6; f.face = turn(f.face, k < 0.75 ? Math.atan2(PERCH.x - mv.sx, PERCH.z - mv.sz) : f.to, dt * 7);
          if (mv.t >= mv.T) { mv.stage = 1; mv.t = 0; r.perched = true; f.vel.set(0, 0, 0); f.lift = PERCH.y; }
        } else {
          f.lift = PERCH.y; f.face = turn(f.face, f.to, dt * 3); const w = weak(); mv.sw = w || body.s.life < body.maxLife * 0.4 ? 'lean' : 'watch';
          if (mv.t > 5 || (w && mv.t > 0.5)) { r.perched = false; f.lift = null; f.alt = f.altT = PERCH.y; mind(f).quick = false; next(f, mind(f).perches === 1 || Math.random() < 0.6 ? 'rake' : 'stoop'); return true; }
        }
      },
    },
  ];

  const beast = () => { const r = makeBeast('buzzard', { shadow: false }); dress(r, 'buzzard', FEATHERS); for (const w of ['wingL', 'wingR']) r.j[w].scale.set(1.12, 1, 1.3); return manners(r, WAYS); };

  /** He has had what she brought him. Up to his root for one more look along the trunk, and then over the wall to where there's
   *  more of it. The world has him there already; this is so she can see him go. */
  function away(rig, dt, c) {
    const w = going, r = rig.root.position, busy = X.view || X.ui.modal, end = X.spot(me, 'place/library').pos, WAY = [PERCH, V(64, 2.9, T.z - 2.2), V(56, 5.4, T.z - 1), V(47, 10.4, T.z), V(end.x + 9, 7, end.z * 0.6), end]; // off it, low past her, and up over the wall
    c.restPos = NOWHERE; if (!busy) w.t += dt; else if (w.t < 0.7) { rig.way = 'slump'; r.copy(w.p); rig.pose(dt, SITTING); return; }
    const to = WAY[w.n], d = w.p.distanceTo(to), sat = w.wait > 0, last = w.n === WAY.length - 1; if (busy) dt = 0;
    if (sat) { w.wait -= dt; w.v = 0; w.dir = null; w.face = turn(w.face, w.wait > 1 ? Math.atan2(P.pos.x - w.p.x, P.pos.z - w.p.z) : Math.atan2(WAY[1].x - w.p.x, WAY[1].z - w.p.z), dt * 3); }
    else if (w.t > 0.7) {
      w.v += (Math.min(w.n ? 8.5 : 5, (w.n && !last) ? 99 : 1.2 + d * 1.6) - w.v) * (1 - Math.exp(-3 * dt)); b3.subVectors(to, w.p).setLength(1); (w.dir ||= b3.clone()).lerp(b3, 1 - Math.exp(-(w.n && !last ? 1.8 : 9) * dt)).normalize();
      w.p.addScaledVector(w.dir, w.v * dt); if (Math.hypot(w.dir.x, w.dir.z) > 0.1) w.face = turn(w.face, Math.atan2(w.dir.x, w.dir.z), dt * 4);
      if (d < (w.n && !last ? 3 : 0.25)) { if (last) { going = null; rig.perched = false; X.sys.captains.sync(); return; } if (!w.n) { w.wait = 3; w.p.copy(PERCH); } w.n++; }
    }
    rig.perched = w.wait > 0; rig.way = w.t <= 0.7 ? 'slump' : rig.perched ? (w.wait > 1 ? 'watch' : 'lean') : last && d < 4 ? 'poise' : w.n > 1 ? 'soar' : null; r.copy(w.p); rig.root.rotation.y = w.face; rig.pose(dt, w.t <= 0.7 ? SITTING : ALOFT);
    const K = X.C, px = w.p.x - P.pos.x, pz = w.p.z - P.pos.z, d2 = Math.hypot(px, pz), o = Math.atan2(px, pz) + Math.PI - K.yaw, a = Math.atan2(Math.sin(o), Math.cos(o)); // she's standing there: the view goes after him, and up
    if (K.lookT < 1.2 || X.speed > 0.3 || X.lock || G.at() !== 'place/ashbridge') w.hers = w.t > 0.7; // or it's hers, from then on
    if (busy || w.hers) return;
    if (Math.abs(a) > 0.3) K.yaw += (a - Math.sign(a) * 0.25) * Math.min(1, dt * 2.4);
    w.pitch ??= K.pitch; K.pitch += ((d2 > 34 ? w.pitch : clamp(0.42 - Math.atan2(w.p.y + 1 - P.pos.y, d2 + 5), -0.1, w.pitch)) - K.pitch) * Math.min(1, dt * 1.8);
  }

  /** His first sight of her, and what goes with him from one fight to the next. */
  function hatch(f) {
    falls(f, (p) => { const x = clamp(p.x, 61.2, 70.4), z = clamp(p.z, -6, 4.2); return V(x, floor(x, z) ?? 0, z); }); // he doesn't go into the gorge: he's a bird
    if (f.kept) return; f.kept = true; f.home.copy(V(PERCH.x, 0, PERCH.z)); f.pos.copy(f.home); f.lift = PERCH.y; f.rig.perched = true;
  }

  return {
    arena,
    title: 'Who Waits on the Ash Bridge', // new
    def: { name: 'the Buzzard', tires: { roll: 26, miss: 26, guard: 11, parry: 60 }, life: 580, speed: 4.6, r: 0.7, size: 2, poise: 74, keep: 3, acorns: 50, sight: 14, fly: FLY, ghost: true, hits: 1, turns: 0.35, rig: beast, moves: MOVES },
    lines: {
      meet: 'No hurry. Everybeast who crosses gets tired about halfway.', // new
      spare: ['You’re not going to finish it? I’d have waited till you were asleep.'], // new
      spared: 'It isn’t very good here. It’s mostly wind. What’s in the satchel?', // new
      turn: ['For me? What have I got to do for it?', 'Nothing? Then there’s more where that came from, and I know which way that is.'], // new
      turned: 'I can see every door from here. Nobeast looks poorly. I’ve stopped minding.', // new
    },
    sinks(rig, dt) { rig.way = 'slump'; rig.pose(dt, SITTING); },
    /** Down on his tail; once he's at the Library, he's only sitting. */
    seat(rig, dt, c) {
      seen = rig; if (going) { away(rig, dt, c); return; } solid(X, rig, 0.7); mutter(c, dt); if (c.restAt === 'place/ashbridge' && c.restPos.y > 2) rig.root.position.copy(c.restPos.copy(land.foe)); rig.way = c.restAt === 'place/library' ? 'settled' : 'slump'; rig.pose(dt, SITTING);
    },
    sync() {
      const now = G.at(me), f = body.flag('captains/fell/buzzard');
      if (seen && f && saw === 'place/ashbridge' && now === 'place/library' && G.at() === saw) { going = { t: 0, n: 0, wait: 0, p: V(f[0], f[1], f[2]), v: 0, face: f[3] }; X.hush?.(12); }
      if (going) away(seen, 0, X.sys.captains.all.get('buzzard')); saw = now;
    },
    /** On the tallest root, watching for a limp. If the last fight ended with him in the air, he goes back up there. */
    waits(dt, f) {
      hatch(f); const r = f.rig; red.hide(); mind(f).plan = 'stoop'; f.turnT = 9; f.wx = f.pos.x; f.wz = f.pos.z; f.vel.set(0, 0, 0); f.okT = 1; f.ground = f.gy = 0; if (f.state !== 'idle') return;
      const dx = PERCH.x - f.pos.x, dz = PERCH.z - f.pos.z, d = Math.hypot(dx, dz), up = PERCH.y - f.alt;
      if (d > 0.15 || Math.abs(up) > 0.15) { const s = Math.min(1, (dt * 9) / Math.max(d, Math.abs(up))); r.perched = false; f.pos.x += dx * s; f.pos.z += dz * s; f.lift = f.alt + up * Math.min(1, s * 1.6); f.face = turn(f.face, d > 1 ? Math.atan2(dx, dz) : f.homeFace, dt * 6); r.way = null; }
      else { r.perched = true; f.lift = PERCH.y; const e = Math.hypot(P.pos.x - f.pos.x, P.pos.z - f.pos.z); f.face = turn(f.face, e < 24 && e > 1 ? Math.atan2(P.pos.x - f.pos.x, P.pos.z - f.pos.z) : f.homeFace, dt * 1.5); watched += dt; r.way = e < 13 ? 'lean' : 'watch'; }
    },
    begin(f) { hatch(f); f.rig.way = null; f.wits = null; const m = mind(f); m.n = 0; },
    step(dt, f) {
      if (!f.alive) { red.hide(); f.rig.perched = false; falling(f, dt); solid(X, f.rig, 0.7); return; }
      level(f); apart(f); const m = mind(f), r = f.rig;
      if (f.state === 'notice' || (!f.mv && m.n === 0 && r.perched)) { f.lift = PERCH.y; f.vel.set(0, 0, 0); r.way = 'lean'; if (f.state !== 'notice') { r.perched = false; f.lift = null; f.alt = f.altT = PERCH.y; r.way = null; f.cd = 0; } return; }
      if (f.mv && !f.mv.m.red) f.glowC = WIND; if (f.stun > 0 || !f.mv) red.hide(); if (f.stun > 0) r.perched = false;
      if (!f.mv && f.stun <= 0) { // drifting round her. If she shows him a weakness, that's what he was waiting for
        r.way = f.alt > 1 ? 'soar' : null;
        if (!weak()) m.saw = false; else if (!m.saw && m.plan !== 'perch') { m.saw = true; m.plan = 'stoop'; m.quick = true; f.cd = 0; }
        m.idle = (m.idle || 0) + dt; if (m.plan === 'land' && (f.dist > 6 || m.idle > 2.2)) m.plan = 'stoop'; // she isn't coming to him, or there's nothing under him to land on
        if (onTrunk(P.pos)) f.pos.z += (T.z - f.pos.z) * (1 - Math.exp(-3 * dt)); // he keeps to the line of the trunk, so there's wood under him when he lands
      } else { r.way = null; m.idle = 0; }
    },
    end(f, won) { red.hide(); if (won || !f?.alive) return; const at = f.pos.clone(), alt = f.alt; f.drop(); f.whole(); f.wits = null; f.pos.copy(at); f.alt = f.lift = alt; f.rig.perched = false; }, // whole again, and off back to his perch
  };
};
const SITTING = { speed: 0, run: 0, act: null, alt: 0 }, ALOFT = { speed: 1, run: 0, act: null, alt: 3, climb: 1 }, NOWHERE = V(0, -99, 0);
