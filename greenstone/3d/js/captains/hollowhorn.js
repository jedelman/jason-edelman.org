// Hollowhorn, in the loft of the Tithe Barn. Hunger: "I want to eat a bunch of my own crewmates because I'm a power-tripping
// loner" is how his crew has it (custom/allegiance: a beast of his was eaten). An owl, so he makes no sound at all, and the
// loft's dark. What she has is the pool of light round her, and four things that give him away:
//   straw    comes down from the beam he's settled on
//   eyes     two of them, open, up there, looking at her
//   dark     then they shut: he's left the beam
//   shadow   and it slides over the boards to her feet. That's when to go
// He comes down hungry and all at once, and for a breath he's only a big bird on the floor: that's the window (the
// Buzzard taught it). On the boards it's claws, to be held off, and his wings, which want room. Under half life he's too
// hungry to be patient: he comes down twice running, and then along the floor out of the dark, red-eyed, to take hold of
// her. That one feeds him.
//
// The dark is one quad over the screen with the light left out of it (round her, and round him when he's near enough to
// see). His eyes and the straw are drawn after it.
import * as THREE from 'three';
import { makeBeast, DEMAND as D } from '../foes.js';
import { dress, manners, strikes, lane, near, falls, falling, mutters, lying, solid, WAYS as BIRD, SHAPE, both, clamp, turn, V, WIND } from './buzzard.js';

const lerp = (a, b, k) => a + (b - a) * k, ease = (k) => k * k * (3 - 2 * k), TAU = Math.PI * 2, { SPH, BOX, CONE, DISC } = SHAPE;
const EYE = 0xf0901a, RED = 0xff2408;

// ================================================================ how he looks: thin, moth-eaten, horned, and those eyes
const BUFF = 0xa87438, DUN = 0x5e3c1a, PALE = 0xd8c8a0, HORN = 0x3a2a1c, FEATHERS = [];
{
  const P = (...a) => FEATHERS.push(a);
  for (const s of [-1, 1]) { P('head', CONE, DUN, 0.09, 0.42, 0.07, s * 0.2, 0.36, 0.06, -0.25, 0, -s * 0.5, 0.45); P('head', CONE, HORN, 0.045, 0.2, 0.04, s * 0.285, 0.5, 0.03, -0.25, 0, -s * 0.5, 0); P('head', BOX, DUN, 0.17, 0.05, 0.1, s * 0.13, 0.2, 0.28, 0.3, -s * 0.3, s * 0.42, 0); }
  P('head', CONE, HORN, 0.05, 0.17, 0.06, 0, -0.1, 0.39, Math.PI - 0.2, 0, 0, 0.1);
  P('neck', SPH, BUFF, 0.36, 0.16, 0.34, 0, 0.02, -0.02); // his ruff
  for (const [a, y] of [[-0.55, -0.12], [0, -0.2], [0.55, -0.12]]) { P('neck', DISC, 0xb0b0b8, 0.085, 0.11, 0.085, Math.sin(a) * 0.36, y, Math.cos(a) * 0.36, 0.3, 0, -a * 0.4, 0.5); P('neck', DISC, 0x8a8a92, 0.12, 0.018, 0.12, Math.sin(a) * 0.36, y - 0.055, Math.cos(a) * 0.36, 0.3, 0, -a * 0.4, 0); } // three pot helms on a string. They were his crew's
  for (const [x, y] of [[-0.14, 0.1], [0.12, 0.04], [-0.04, -0.06], [0.18, -0.12], [-0.18, -0.14], [0.05, -0.22]]) P('body', BOX, DUN, 0.045, 0.075, 0.03, x, y, 0.4 - Math.abs(x) * 0.4 + y * 0.16, -0.25);
  for (const s of ['L', 'R']) { P(`leg${s}`, CONE, PALE, 0.13, 0.42, 0.15, 0, -0.1, 0, Math.PI); for (let k = -1; k <= 1; k++) P(`leg${s}`, CONE, HORN, 0.028, 0.15, 0.028, k * 0.085, -0.47, 0.27, 2.0, k * 0.3, 0, 0); }
  P('tail', BOX, BUFF, 0.42, 0.04, 0.4, 0, 0, -0.18); for (const z of [0.12, 0.28]) P('tail', BOX, DUN, 0.43, 0.05, 0.06, 0, 0, -z, 0, 0, 0, 0);
  for (const [s, w] of [[1, 'L'], [-1, 'R']]) { // pale beneath, barred above, and there are feathers out of them
    P(`wing${w}`, BOX, PALE, 0.62, 0.012, 0.5, s * 0.33, -0.032, -0.1, 0, 0, 0, 0); P(`wing${w}`, BOX, DUN, 0.64, 0.05, 0.12, s * 0.32, 0.01, -0.4, 0, 0, 0, 0); P(`wing${w}`, BOX, DUN, 0.6, 0.056, 0.07, s * 0.32, 0.01, -0.12, 0, 0, 0, 0);
    P(`tip${w}`, BOX, PALE, 0.42, 0.012, 0.4, s * 0.2, -0.03, -0.1, 0, s * 0.12, 0, 0); for (let k = 0; k < 4; k++) if (k !== 2 || s > 0) P(`tip${w}`, BOX, k % 2 ? BUFF : DUN, 0.4, 0.034, 0.1, s * 0.52, 0, 0.12 - k * 0.15, 0, s * (-0.1 + k * 0.2), 0, 0);
  }
}
// his eyes, by themselves: they're lit when nothing else is
const EYES = (() => { const pos = [], c = [], ix = []; const disc = (x, y, z, rx, ry, k) => { const b = pos.length / 3; pos.push(x, y, z); c.push(k, k, k); for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU; pos.push(x + Math.cos(a) * rx, y + Math.sin(a) * ry, z); c.push(k, k, k); ix.push(b, b + 1 + i, b + 1 + ((i + 1) % 10)); } }; for (const s of [-1, 1]) { disc(s * 0.13, 0, 0, 0.095, 0.095, 1); disc(s * 0.13, 0, 0.012, 0.03, 0.062, 0); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(ix); return g; })();

const jerk = (t, n = 0) => { const k = Math.floor(t * 0.8 + n); return Math.sin(k * 12.9) * 0.5; }; // an owl moves its head, and stops
const WAYS = {
  ...BIRD,
  // by day: a round thing on a beam
  sleep: (j, st, k, t, set) => { both(set, 1.42, -1.1, 0.5, 0.12); set('body', 0.06 + Math.sin(t * 1.3) * 0.025); set('neck', 0.35); set('head', 0.32, 0.12, 0.1); set('tail', -0.5); },
  // up there, looking: his body still, his face going over on one side
  stare: (j, st, k, t, set) => { both(set, 1.3, -0.95, 0.5, 0.12); set('body', 0.5); set('neck', 0.3); set('head', -0.35, jerk(t) * 0.5, jerk(t, 7) * 1.5); set('tail', -0.7); },
  // a foot, drawn up and brought down; then the other
  clawL: (j, st, k, t, set) => claw(set, st, k, 1), clawR: (j, st, k, t, set) => claw(set, st, k, -1),
  // his wings, up as high as they go, and then the whole loft full of straw
  mantle: (j, st, k, t, set) => { if (st === 'w') { const q = Math.sin(t * 34) * 0.03 * k; both(set, 0.1, 0.5 + 0.95 * k + q, 0.1, 0.2 + 0.25 * k); set('body', -0.3 * k); set('head', 0.35 * k); } else if (st === 'a') { both(set, -0.5, -0.75, -0.3, -0.35); set('body', 0.65); set('head', -0.5); } else { both(set, lerp(-0.3, 1.0, k), lerp(-0.7, -0.9, k), 0.3, 0); set('body', lerp(0.6, 0.1, k)); set('head', lerp(-0.4, 0, k)); } },
};
WAYS.down = (...a) => WAYS.slump(...a); WAYS.down.sink = WAYS.slump.sink; // (its own: manners asks for it by name)
function claw(set, st, k, s) {
  const a = s > 0 ? 'legL' : 'legR', w = s > 0 ? 'L' : 'R', o = s > 0 ? 'R' : 'L';
  if (st === 'w') { set(a, -1.75 * Math.min(1, k * 1.6), 0, s * 0.2); set('body', -0.42, -s * 0.3, -s * 0.12); set('head', 0.4); set(`wing${w}`, 0, s * 0.35, s * 0.75); set(`wing${o}`, 0, -s * 0.35, -s * 0.55); set(`tip${w}`, 0, s * 0.2, s * 0.25); set(`tip${o}`, 0, -s * 0.2, -s * 0.25); }
  else if (st === 'a') { set(a, -0.55, 0, -s * 0.35); set('body', 0.5, s * 0.55, s * 0.12); set('head', -0.3, -s * 0.3); set(`wing${w}`, 0, s * 0.8, s * 0.2); set(`wing${o}`, 0, -s * 0.8, -s * 0.2); }
  else { set('body', 0.35 * (1 - k)); both(set, 0.7, -0.4, 0.35, 0.05); }
}

export default (X, api) => {
  const { P, G, lib, body, scene } = X, C = () => X.sys.combat, me = 'captain/hollowhorn', here = 'place/barnloft';
  const land = lib.arenas[here], O = land.center, LOFT = O.y, BEAM = 4.05; // the top of the tie beams (land.js)
  const PERCH = V(O.x + 6.4, LOFT, O.z + 0.95); // streaked white, with what he's brought up on the boards beneath
  const ROOSTS = [-6.4, 0, 6.4].flatMap((u) => [-1.9, 1.9].map((v) => V(O.x + u, LOFT, O.z + v)));
  const arena = { ...land, foe: V(PERCH.x, LOFT + BEAM, PERCH.z) };
  const floor = (x, z) => { const h = X.floorBelow(x, LOFT + 1.2, z, 2); return h && h.face.normal.y > 0.7 && Math.abs(h.point.y - LOFT) < 0.35 ? h.point.y : null; };
  const inside = (x, z, m = 1.1) => Math.abs(x - O.x) < 9.5 - m && Math.abs(z - O.z) < 7.7 - m;
  const within = (p) => { p.x = clamp(p.x, O.x - 8.4, O.x + 8.4); p.z = clamp(p.z, O.z - 6.6, O.z + 6.6); return p; }; // where he comes down: he's a pace across, and with her against a wall he came down in it, and out on the other side
  const red = lane(X, { order: 55, fog: false }), P0 = V(), P1 = V(), from = V(), was = V(), t0 = V(), t1 = V();

  // ---------------------------------------------------------------- the dark
  const night = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    uniforms: { her: { value: new THREE.Vector4(0, 0, 1, 1) }, him: { value: new THREE.Vector4(0, 0, 1, 1) }, k: { value: 0 }, near: { value: 0 } }, transparent: true, depthTest: false, depthWrite: false, fog: false,
    vertexShader: 'varying vec2 p; void main(){ p = position.xy; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: 'varying vec2 p; uniform vec4 her, him; uniform float k, near; float pool(vec4 a){ return 1.0 - smoothstep(0.45, 1.0, length((p - a.xy) / a.zw)); } void main(){ float l = max(pool(her), pool(him) * near); gl_FragColor = vec4(0.012, 0.01, 0.02, k * (1.0 - l)); }',
  }));
  night.frustumCulled = false; night.renderOrder = 50; night.visible = false; scene.add(night);
  const U = night.material.uniforms;
  const pool = (cam, u, x, y, z, r) => { t0.set(x, y, z).project(cam); t1.set(1, 0, 0).applyQuaternion(cam.quaternion).multiplyScalar(r).add(P1w.set(x, y, z)).project(cam); const w = Math.max(0.05, Math.abs(t1.x - t0.x)); u.value.set(t0.x, t0.y, w, w * cam.aspect); if (t0.z > 1) u.value.z = u.value.w = 0.001; }, P1w = V();
  night.onBeforeRender = (r, s, cam) => { // the camera has moved for the last time by now
    if (G.at() !== here || Math.abs(P.pos.y - LOFT) > 7) { U.k.value = dark.k = 0; night.visible = false; return; } // she's gone, and there was nobeast to tell
    pool(cam, U.her, P.pos.x, P.pos.y + 0.7, P.pos.z, G.holds('tool/lantern') ? 3.9 : 2.7); const f = dark.foe; if (f && dark.near > 0.01) pool(cam, U.him, f.pos.x, f.pos.y + f.tall * 0.45, f.pos.z, 2.9);
  };
  const dark = { k: 0, to: 0, near: 0, foe: null };
  function dim(dt, to, f) { dark.foe = f; dark.k += (to - dark.k) * (1 - Math.exp(-3.2 * dt)); dark.near += ((f && !f.unseen ? 1 : 0) - dark.near) * (1 - Math.exp(-(f && !f.unseen ? 16 : 7) * dt)); U.k.value = dark.k; U.near.value = dark.near; night.visible = dark.k > 0.01; }

  // ---------------------------------------------------------------- the straw that gives him away, and his shadow on the boards
  const N = 30, straw = new THREE.InstancedMesh(BOX, new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false }), N), bits = Array.from({ length: N }, () => ({ p: V(), v: V(), t: 9, s: 0, a: 0 })), m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), e3 = new THREE.Euler(), s3 = V(); let bi = 0;
  straw.renderOrder = 56; straw.material.transparent = true; straw.frustumCulled = false; straw.visible = false; scene.add(straw); { const c = new THREE.Color(); for (let i = 0; i < N; i++) { straw.setColorAt(i, c.setHex([0xe8c468, 0xb08a48, 0xd8ccb0][i % 3])); straw.setMatrixAt(i, m4.makeScale(0, 0, 0)); } }
  function shed(p, y, n, out = 0.35) { for (let i = 0; i < n; i++) { const b = bits[bi = (bi + 1) % N], a = Math.random() * TAU, r = Math.random() * 0.9; b.p.set(p.x + Math.sin(a) * r, y - Math.random() * 0.5, p.z + Math.cos(a) * r); b.v.set(Math.sin(a) * out, out > 1 ? 1.5 + Math.random() * 2 : -0.4 - Math.random() * 0.6, Math.cos(a) * out); b.t = 0; b.s = 0.7 + Math.random() * 0.6; b.a = Math.random() * 6; } }
  function drift(dt) {
    let on = false; bits.forEach((b, i) => { if (b.t > 3) return; on = true; b.t += dt; if (b.p.y > LOFT + 0.05) { b.v.y = Math.max(-2.1, b.v.y - 3 * dt); b.v.x *= 1 - dt; b.v.z *= 1 - dt; b.p.addScaledVector(b.v, dt); b.p.x += Math.sin(b.t * 5 + b.a) * dt * 0.5; b.a += dt * 3; }
      const s = b.t > 3 ? 0 : b.s * clamp((3 - b.t) * 2); straw.setMatrixAt(i, m4.compose(b.p, q4.setFromEuler(e3.set(b.a, b.a * 0.7, b.a * 0.4)), s3.set(0.035 * s, 0.035 * s, 0.26 * s))); });
    straw.visible = on; if (on) straw.instanceMatrix.needsUpdate = true;
  }
  const shade = (() => { // wings, a head with its two horns, a tail
    const s = new THREE.Shape(); [[0, 0.62], [0.12, 0.5], [0.24, 0.66], [0.22, 0.32], [0.55, 0.36], [1.05, 0.2], [1.3, -0.12], [1.02, -0.08], [0.95, -0.26], [0.72, -0.14], [0.6, -0.32], [0.3, -0.2], [0.24, -0.62], [0, -0.56], [-0.24, -0.62], [-0.3, -0.2], [-0.6, -0.32], [-0.72, -0.14], [-0.95, -0.26], [-1.02, -0.08], [-1.3, -0.12], [-1.05, 0.2], [-0.55, 0.36], [-0.22, 0.32], [-0.24, 0.66], [-0.12, 0.5]].forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y)));
    const g = new THREE.ShapeGeometry(s); g.rotateX(-Math.PI / 2); g.rotateY(Math.PI); const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0x050308, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 })); m.renderOrder = 2; m.visible = false; m.frustumCulled = false; scene.add(m); return m;
  })();
  const still = () => { red.hide(); shade.visible = false; };

  // ---------------------------------------------------------------- his eyes, and whether she can see the rest of him
  function look(dt, r, open, hex = EYE) { const e = r.eyes; e.k += (open - e.k) * (1 - Math.exp(-(open > e.k ? 14 : 22) * dt)); e.m.scale.y = Math.max(0.04, e.k); e.m.visible = e.k > 0.06; e.m.material.color.setHex(hex); }
  /** Out of sight, she can't have her eye on him either: the lock lets go, and takes hold again once he's down. */
  function hide(f, on) { f.unseen = on; if (on && X.lock === f) { X.lock = null; f.kept = true; } }
  function found(f) { f.unseen = false; if (f.kept) { f.kept = false; if (!X.lock && f.alive) X.lock = f; } }
  // He's up in the beams and the camera looks down: while he's there it tips back to look for him, unless she's turning it herself.
  const tip = { was: null };
  function tilt(dt, on) { const c = X.C; if (tip.was === null) { if (!on || c.lookT < 1) return; tip.was = c.pitch; } if (c.lookT < 0.1) { tip.was = null; return; } const to = on ? Math.min(tip.was, -0.02) : tip.was; c.pitch += (to - c.pitch) * (1 - Math.exp(-(on ? 2.6 : 7) * dt)); if (!on && Math.abs(c.pitch - to) < 0.01) { c.pitch = to; tip.was = null; } }
  const beast = () => {
    const r = makeBeast('owl', { fur: 0x946428, cloth: 0x7a4e20, belly: 0xc4ac80, shadow: false }); dress(r, 'hollowhorn', FEATHERS); for (const w of ['wingL', 'wingR']) r.j[w].scale.set(1.15, 1, 1.25);
    const m = new THREE.Mesh(EYES, new THREE.MeshBasicMaterial({ color: EYE, vertexColors: true, fog: false, transparent: true })); m.position.set(0, 0.06, 0.375); m.renderOrder = 57; m.frustumCulled = false; r.j.head.add(m); r.eyes = { m, k: 1 };
    const glow = r.glow, own = r.mesh.material.color, c = new THREE.Color(); r.glow = (hex, k) => { glow(hex, k); own.setHex(0xffffff); if (k > 0 && hex !== 0xffffff) own.lerp(c.setHex(hex), Math.min(0.85, k * 2)); }; // he's pale, and a light on a pale thing is only paler
    return manners(r, WAYS);
  };

  // ---------------------------------------------------------------- his blows
  const mind = (f) => (f.wits ||= { plan: 'hunt', n: 0, grips: 0, hunts: 0 }), planned = (w) => (f) => mind(f).plan === w;
  function decide(f, after) { // up into the dark, and down, and what he can reach from there
    const m = mind(f); m.n++;
    if (f.phase === 2 && !m.grips) m.plan = 'grip';
    else if (after === 'hunt') m.plan = f.dist < 5 ? (m.n % 3 === 2 ? 'wings' : 'claws') : f.phase === 2 && Math.random() < 0.6 ? 'grip' : 'hunt';
    else if (after === 'grip') m.plan = f.dist < 4 && Math.random() < 0.5 ? 'claws' : 'hunt';
    else m.plan = f.phase === 2 && Math.random() < 0.4 ? 'grip' : 'hunt';
  }
  const fly = (f, on) => { f.def.fly = on ? 2.7 : 0; };
  const come = (f, x, z, y, face, dt) => { f.pos.x = x; f.pos.z = z; f.lift = y; f.vel.set(0, 0, 0); f.ground = f.gy = LOFT; f.okT = 1; f.face = turn(f.face, face, dt * 9); };
  /** Somewhere on the beams that isn't over her head. The first few times it's somewhere in front of her. */
  function roost(f, kind) { let b = null, bs = -9; for (const q of ROOSTS) { const d = Math.hypot(q.x - P.pos.x, q.z - P.pos.z); if (d < 4 || (f.roost === q)) continue; const cy = Math.atan2(q.x - X.C.pos.x, q.z - X.C.pos.z), a = Math.abs(Math.atan2(Math.sin(cy - X.C.yaw - Math.PI), Math.cos(cy - X.C.yaw - Math.PI))), s = Math.random() * 1.2 - (kind ? a * 1.8 : 0) - Math.abs(d - 9) * 0.22; if (s > bs) { bs = s; b = q; } } return (f.roost = b || ROOSTS[0]); }

  const MOVES = [
    {
      t: 'custom', plan: 'hunt', w: 4.1, r: 1.45, radius: 1.6, dmg: 38, cd: 0.1, demand: D.window, when: planned('hunt'),
      run(f, mv, dt, h) {
        const W = this.w, dive = 0.5, t = mv.t, r = f.rig, m = mind(f);
        if (!mv.init) { mv.init = true; m.hunts++; mv.again = f.phase === 2 ? 1 : 0; mv.x0 = f.pos.x; mv.z0 = f.pos.z; mv.h0 = f.alt; mv.q = roost(f, m.hunts < 4); mv.t = f.alt > 2 ? 0.2 : 0; fly(f, true); return; }
        if (mv.stage === 2.5) { const k = ease(clamp((t - (W - dive - 0.62)) / 0.62)), a = Math.atan2(mv.sx - P.pos.x, mv.sz - P.pos.z); mv.st = 'w'; mv.sw = 'poise'; f.glow = 0.5; r.eyes.to = 1; come(f, lerp(mv.sx, P.pos.x + Math.sin(a) * 2.2, k), lerp(mv.sz, P.pos.z + Math.cos(a) * 2.2, k), 3 * k, a + Math.PI, dt); if (t >= W - dive) this.drop(f, mv, h); return; }
        if (mv.stage === 0) { // up, and gone
          const k = ease(clamp(t / 1.15)); mv.st = 'w'; mv.sw = 'soar'; come(f, lerp(mv.x0, mv.q.x, k), lerp(mv.z0, mv.q.z, k), lerp(mv.h0, BEAM, Math.min(1, k * 1.7)) + Math.sin(k * Math.PI) * 0.5, Math.atan2(mv.q.x - mv.x0, mv.q.z - mv.z0), dt); if (t > 0.45) hide(f, true); r.eyes.to = t > 0.35 ? 0 : 1;
          if (t >= 1.15) { mv.stage = 1; r.perched = true; shed(mv.q, LOFT + BEAM, 13); }
        } else if (mv.stage === 1) { // on a beam, somewhere, looking at her
          mv.sw = 'stare'; come(f, mv.q.x, mv.q.z, BEAM, f.to, dt); r.eyes.to = t > 1.45 && t < 2.75 ? 1 : 0; if (Math.random() < dt * 2.5) shed(mv.q, LOFT + BEAM, 1);
          if (t >= 2.85) { mv.stage = 2; r.perched = false; shed(mv.q, LOFT + BEAM, 5); }
        } else if (mv.stage === 2) { // off it. Nothing to hear; but there's a shadow
          const s = 2.85, k = ease(clamp((t - s) / (W - dive - s))); mv.sw = 'soar'; r.eyes.to = 0; const a = Math.atan2(mv.q.x - P.pos.x, mv.q.z - P.pos.z), gx = P.pos.x + Math.sin(a) * 2.2, gz = P.pos.z + Math.cos(a) * 2.2; come(f, lerp(mv.q.x, gx, k), lerp(mv.q.z, gz, k), lerp(BEAM, 3.6, k), a + Math.PI, dt);
          shade.visible = true; shade.position.set(lerp(mv.q.x, P.pos.x, k), LOFT + 0.05, lerp(mv.q.z, P.pos.z, k)); shade.rotation.y = a + Math.PI; shade.scale.setScalar(2.5 - 0.7 * k); shade.material.opacity = 0.35 + 0.4 * k;
          if (t >= W - dive) this.drop(f, mv, h);
        } else if (mv.stage === 3) {
          const k = clamp((t - (W - dive)) / dive); mv.st = 'w'; mv.k = k; mv.sw = 'stoop'; f.glow = 1; r.eyes.to = 1; f.face = mv.a; f.pos.x = lerp(mv.sx, mv.x, k); f.pos.z = lerp(mv.sz, mv.z, k); f.lift = lerp(mv.sh, 0, k * k); f.vel.set(0, 0, 0); shade.position.set(mv.x, LOFT + 0.05, mv.z); shade.scale.setScalar(1.8 - 0.6 * k);
          if (k >= 1) {
            mv.stage = 4; mv.t = 0; mv.ring.end(); mv.ring = null; shade.visible = false; f.lift = null; f.alt = f.altT = 0; f.ground = LOFT; f.okT = 0; f.glow = 0; fly(f, false); h.fx.burst(P1.set(mv.x, LOFT + 0.2, mv.z), 14, 0xd8b868, { speed: 5, size: 0.09 }); shed(P1, LOFT + 0.4, 6, 2.4); X.shake = Math.max(X.shake, 0.35); f.say('slam'); found(f);
            if (Math.hypot(P.pos.x - mv.x, P.pos.z - mv.z) < this.radius + 0.28) h.hurt(this.dmg, from.set(mv.x - Math.sin(f.face) * 0.9, LOFT, mv.z - Math.cos(f.face) * 0.9), { foe: f, knock: 4, demand: this.demand }); else { mv.near = Math.hypot(P.pos.x - mv.x, P.pos.z - mv.z); f.went(this.radius); }
          }
        } else { // and here he is
          mv.sw = 'sprawl'; mv.st = 'r'; f.altT = 0; f.face = turn(f.face, f.to, dt * 0.7); mv.k = clamp(t / this.r);
          if (mv.again && t >= 0.5) { mv.again = 0; mv.blow = null; mv.t = W - dive - 0.62; mv.stage = 2.5; mv.sx = f.pos.x; mv.sz = f.pos.z; fly(f, true); return; } // not enough. Up, and at her again
          if (t >= this.r) { decide(f, 'hunt'); return true; }
        }
      },
      drop(f, mv, h) { // where she's going, not where she is
        mv.stage = 3; P1.set(P.pos.x + P.vel.x * 0.22, LOFT, P.pos.z + P.vel.z * 0.22); if (floor(P1.x, P1.z) === null) P1.set(P.pos.x, LOFT, P.pos.z); within(P1); mv.x = P1.x; mv.z = P1.z; mv.sx = f.pos.x; mv.sz = f.pos.z; mv.sh = f.alt; mv.a = Math.atan2(mv.x - mv.sx, mv.z - mv.sz); hide(f, false); mv.ring = h.fx.ring(P1, this.radius, 0.5, { hold: true }); f.say('swoop');
      },
    },
    {
      t: 'custom', plan: 'claws', maxD: 4.2, cd: 0.1, demand: D.guard, when: planned('claws'),
      hits: [{ w: 0.8, a: 0.14, r: 0.14, reach: 2.7, arc: 1.7, dmg: 25, step: 1.1, knock: 3, sw: 'L', as: 'clawL', demand: D.guard }, { w: 0.34, a: 0.14, r: 1.0, reach: 2.7, arc: 1.7, dmg: 28, step: 1.2, knock: 4, sw: 'R', as: 'clawR', demand: D.guard }],
      run(f, mv, dt, h) { if (strikes(f, mv, h, this)) { decide(f, 'claws'); return true; } },
    },
    { // both wings, and nowhere near him is far enough
      t: 'custom', plan: 'wings', maxD: 5, w: 1.25, r: 1.15, radius: 4.4, dmg: 32, cd: 0.1, demand: D.roll, when: planned('wings'),
      run(f, mv, dt, h) {
        const t = mv.t; f.altT = 0; mv.sw = 'mantle';
        if (mv.stage === 0) {
          if (!mv.ring) mv.ring = h.fx.ring(P1.set(f.pos.x, LOFT, f.pos.z), this.radius, this.w, { hold: true }); mv.st = 'w'; mv.k = clamp(t / this.w); h.glow(this.w - t); h.track(3); mv.ring.at(f.pos.x, LOFT, f.pos.z);
          if (t >= this.w) { mv.stage = 1; mv.t = 0; mv.ring.end(); mv.ring = null; f.glow = 0; P1.set(f.pos.x, LOFT, f.pos.z); h.fx.burst(from.copy(P1).setY(LOFT + 0.3), 24, 0xd8b868, { speed: 8, size: 0.1, life: 0.6 }); h.fx.halo(from, 0xd8b868, this.radius, 0.3, true); shed(P1, LOFT + 0.4, 16, 5); X.shake = Math.max(X.shake, 0.45); f.say('slam'); if (f.dist < this.radius + 0.28) h.hurt(this.dmg, P1, { foe: f, knock: 7, demand: this.demand }); else f.went(this.radius); }
        } else { mv.st = t < 0.16 ? 'a' : 'r'; mv.k = clamp(t < 0.16 ? t / 0.16 : (t - 0.16) / this.r); if (t >= this.r) { decide(f, 'wings'); return true; } }
      },
    },
    { // along the boards, out of the dark, to get hold of her: red. If he does, he eats
      t: 'custom', phase: 2, plan: 'grip', w: 2.7, r: 1.55, dmg: 38, cd: 0.1, red: true, demand: D.roll, when: planned('grip'),
      run(f, mv, dt, h) {
        const W = this.w, RUN = 0.5, over = 2.8, far = 7, t = mv.t, r = f.rig, go = W - RUN;
        if (!mv.init) { // from whichever way there's most of the dark
          mv.init = true; mv.t = mind(f).grips++ ? 0 : -0.5; let bs = -9; mv.a = f.to + Math.PI; for (let k = 0; k < 16; k++) { const a = (k / 16) * TAU, ax = P.pos.x + Math.sin(a) * 4.5, az = P.pos.z + Math.cos(a) * 4.5, bx = P.pos.x - Math.sin(a) * over, bz = P.pos.z - Math.cos(a) * over; if (!inside(ax, az) || !inside(bx, bz) || floor(ax, az) === null || floor(bx, bz) === null) continue; const s = -Math.abs(Math.atan2(Math.sin(a - f.to - Math.PI), Math.cos(a - f.to - Math.PI))) + Math.random() * 0.8; if (s > bs) { bs = s; mv.a = a; } }
          mv.D = far; while (mv.D > 4 && !inside(P.pos.x + Math.sin(mv.a) * mv.D, P.pos.z + Math.cos(mv.a) * mv.D)) mv.D -= 0.5; mv.x0 = f.pos.x; mv.z0 = f.pos.z; mv.x = P.pos.x; mv.z = P.pos.z; fly(f, true); return;
        }
        if (mv.stage === 0) {
          mv.st = 'w'; mv.k = clamp(t / W); const k = ease(clamp(t / 0.9)); if (t < go - 0.1) { mv.x = P.pos.x; mv.z = P.pos.z; } let sx = mv.x + Math.sin(mv.a) * mv.D, sz = mv.z + Math.cos(mv.a) * mv.D; sx = clamp(sx, O.x - 8.3, O.x + 8.3); sz = clamp(sz, O.z - 6.5, O.z + 6.5);
          mv.sw = k < 1 ? 'soar' : 'rake'; hide(f, t > 0.35 && t < go - 0.2); r.eyes.to = t > 0.3 && t < 0.95 ? 0 : 1; r.eyes.red = t > 0.8; f.glow = t > 0.9 ? (W - t < 0.6 ? 1 : 0.5) : 0; come(f, lerp(mv.x0, sx, k), lerp(mv.z0, sz, k), 0.5 + Math.sin(k * Math.PI) * 1.2, k < 1 ? Math.atan2(sx - mv.x0, sz - mv.z0) : f.to, dt);
          if (t > 0.95) { P0.set(f.pos.x, 0, f.pos.z); P1.set(mv.x - Math.sin(mv.a) * over, 0, mv.z - Math.cos(mv.a) * over); red.show(P0, P1, LOFT, 1, clamp((t - 0.95) / (go - 0.95))); }
          if (t >= go) { mv.stage = 1; mv.off = t; mv.sx = f.pos.x; mv.sz = f.pos.z; within(P1.set(mv.x - Math.sin(mv.a) * over, 0, mv.z - Math.cos(mv.a) * over)); mv.ex = P1.x; mv.ez = P1.z; mv.L = Math.hypot(mv.ex - mv.sx, mv.ez - mv.sz); mv.v = Math.hypot(mv.x - mv.sx, mv.z - mv.sz) / RUN; f.face = Math.atan2(mv.ex - mv.sx, mv.ez - mv.sz); f.def.ghost = true; f.say('swoop', { red: true }); }
        } else if (mv.stage === 1) {
          mv.st = 'w'; mv.sw = 'rake'; f.glow = 1; was.copy(f.pos); const k = Math.min(1, ((t - mv.off) * mv.v) / mv.L); f.pos.x = lerp(mv.sx, mv.ex, k); f.pos.z = lerp(mv.sz, mv.ez, k); f.vel.set(0, 0, 0); f.lift = k < 0.7 ? 0.45 : lerp(0.45, 0, (k - 0.7) / 0.3); red.show(f.pos, P1.set(mv.ex, 0, mv.ez), LOFT, 1, 1);
          const by = near(P.pos, was, f.pos); mv.near = Math.min(mv.near ?? 99, by); if (!mv.hit && by < 1.2) { const got = h.hurt(this.dmg, from.set(P.pos.x + Math.sin(mv.a), LOFT, P.pos.z + Math.cos(mv.a)), { foe: f, knock: 5, red: true, demand: this.demand }); if (got !== 'none') mv.hit = true; if (got === 'hit') { f.life = Math.min(f.maxLife, f.life + f.maxLife * 0.06); h.fx.burst(from.setY(LOFT + 1), 10, 0xff5a30, { speed: 2.5, size: 0.09, g: -1, life: 0.8 }); } }
          if (k >= 1) { f.went(1.2); mv.stage = 2; mv.t = 0; found(f); red.hide(); f.def.ghost = false; r.eyes.red = false; f.lift = null; f.alt = f.altT = 0; f.okT = 0; f.glow = 0; fly(f, false); shed(f.pos, LOFT + 0.4, 10, 3); h.fx.burst(from.set(f.pos.x, LOFT + 0.2, f.pos.z), 12, 0xd8b868, { speed: 4, size: 0.1 }); X.shake = Math.max(X.shake, 0.25); }
        } else { mv.sw = 'sprawl'; mv.st = 'r'; mv.k = clamp(t / this.r); f.altT = 0; f.face = turn(f.face, f.to, dt * 1.4); if (t >= this.r) { decide(f, 'grip'); return true; } }
      },
    },
  ];

  /** No sound to him, except when he's too hungry to be careful. And where he comes to rest is on the boards. */
  function hatch(f) {
    if (f.hatched) return; f.hatched = true; falls(f, (p) => { const x = clamp(p.x, O.x - 7.4, O.x + 5.6), z = clamp(p.z, O.z - 4, O.z + 4); return V(x, floor(x, z) ?? LOFT, z); });
    const say = f.say; f.say = (what, data) => { if ((what === 'windup' || what === 'swoop' || what === 'foeswing') && !data?.red) return; say(what, data); };
    // A stone from a sling: settled on a beam, he's knocked off it, whoever threw it and however hard, and down to the boards with him. On the wing it stings, and no more.
    const struck = f.struck.bind(f); f.struck = (dmg, o) => {
      if (o.by !== 'sling' || X.sys.captains.fighting !== 'hollowhorn') return struck(dmg, o);
      if (f.rig.perched) { shed(f.pos, f.pos.y + 0.3, 16, 3); f.firm = 0; f.poise = 0; o.stun = 3; } else if (f.alt > 1.2) o.poise = 0.01;
      return struck(dmg, o);
    };
    f.size = 0; // the camera would stand back for his size, and it's under the beams
    f.home.copy(PERCH); f.pos.copy(PERCH); f.lift = BEAM; f.rig.perched = true; f.rig.eyes.k = 0;
  }
  const crewgone = () => { for (const [k, v] of G.w.facts) if (k.endsWith('\u0000eatenBy') && v.some((x) => x.node === me)) return true; return false; };

  const mutter = mutters(X, 'hollowhorn', { // to nobeast, with nothing stopping for it
    get idle() { return crewgone() ? ['I kept meaning to stop.'] : null; }, // new
    spared: [['You win it, and then you leave it there?', lying(X, 'piece/hollowhorn')], 'It doesn’t matter how many. It’s never enough by the morning.'], // new
    turned: ['I sit at the end, where I’m not over anybeast. They’ve moved up twice.'], // new
  });

  // ---------------------------------------------------------------- where that's from
  let going = null, seen = null, saw = G.at(me);
  const UP = V(PERCH.x, LOFT + BEAM, PERCH.z), OUT = V(O.x + 11.5, LOFT + 4.9, O.z); // his beam, and the hole in the gable, and the day
  /** He has had what she brought him: up to his beam, a look at her, and out. The world has him at the Library already; this is
   *  so she can see him go. She won't hear it. */
  function away(rig, dt, c) {
    const w = going, r = rig.root.position, busy = X.view || X.ui.modal, K = X.C; c.restPos = NOWHERE; if (busy) dt = 0;
    const was = w.t, t = (w.t += dt), rise = ease(clamp((t - 0.9) / 1.6)), off = clamp((t - 5) / 1.1); rig.perched = t > 2.5 && t < 5;
    if (off >= 1 || G.at() !== here) { going = null; rig.perched = false; X.sys.captains.sync(); return; }
    if (off) r.lerpVectors(UP, OUT, off * off * (2 - off)); else r.lerpVectors(w.p, UP, rise).setY(lerp(w.p.y, UP.y, Math.min(1, rise * 1.5)));
    if (t >= 2.5 && was < 2.5) shed(UP, UP.y, 11); if (t >= 5 && was < 5) shed(UP, UP.y, 5);
    w.face = turn(w.face, t < 0.9 || rig.perched ? Math.atan2(P.pos.x - r.x, P.pos.z - r.z) : off ? Math.atan2(OUT.x - UP.x, OUT.z - UP.z) : Math.atan2(UP.x - w.p.x, UP.z - w.p.z), dt * 6); rig.root.rotation.y = w.face;
    rig.way = t < 0.9 ? 'slump' : rig.perched ? 'stare' : off > 0.35 ? 'stoop' : 'soar'; look(dt, rig, 1); rig.pose(dt, rig.perched || t < 0.9 ? SITTING : ALOFT); drift(dt);
    if (busy) return; if (t > 0.9 && (K.lookT < 1.2 || X.speed > 0.3)) w.hers = true; tilt(dt, t > 0.9 && !w.hers); // she's standing there: the view goes after him, unless she's using it
    const o = Math.atan2(r.x - P.pos.x, r.z - P.pos.z) + Math.PI - K.yaw, a = Math.atan2(Math.sin(o), Math.cos(o)); if (!w.hers && Math.abs(a) > 0.3) K.yaw += (a - Math.sign(a) * 0.25) * Math.min(1, dt * 2.4);
  }

  return {
    arena, near: 5, lets: true,
    title: 'the Owl in the Loft', // new (v1 has him as 'the Owl on the Moor')
    def: { name: 'Hollowhorn', tires: { roll: 26, miss: 26, guard: 10, parry: 64 }, life: 610, speed: 4.2, r: 0.75, size: 2.1, poise: 100, keep: 2.6, acorns: 160, sight: 14, hits: 1, turns: 0.3, rig: beast, moves: MOVES },
    lines: {
      meet: 'You’ll have brought nothing, then. No. You’ve brought yourself.', // new
      get idle() { return crewgone() ? 'There were more of us up here.' : 'It’s always dusk up here. I like it.'; }, // new
      spare: 'You’re not going to eat it?', // new
      spared: 'I was hungry before there was a fox. He only gave me somewhere to sit.', // new
      turn: ['That’s for me. Nobeast ever carried anything up here for me.', 'Is there a place to sit, where that’s from?'], // new
      turned: 'They fill it again when it’s empty. I keep looking at the bowl.', // new
    },
    sinks(rig, dt) { rig.way = 'slump'; rig.pose(dt, SITTING); },
    seat(rig, dt, c) {
      seen = rig; if (going) { dim(dt, 0, null); away(rig, dt, c); return; }
      solid(X, rig, 0.8); mutter(c, dt); tilt(dt, false); if (straw.visible) drift(dt); if (c.restAt === here) { if (c.restPos.y > LOFT + 1) rig.root.position.copy(c.restPos.copy(land.foe)); dim(dt, 0, null); } rig.way = c.restAt === here ? 'slump' : 'settled'; look(dt, rig, (c.waits ? 0.45 : 1) * (0.6 + 0.4 * Math.sign(Math.sin(X.time * 0.9) + 0.9))); rig.pose(dt, SITTING);
    },
    sync() {
      const now = G.at(me), f = body.flag('captains/fell/hollowhorn'); if (seen && f && saw === here && now === 'place/library' && G.at() === here) { going = { t: 0, p: V(f[0], f[1], f[2]), face: f[3] }; X.hush?.(9); }
      if (going) away(seen, 0, X.sys.captains.all.get('hollowhorn')); saw = now;
    },
    /** Asleep on his beam. It gets darker the nearer she comes; and then he isn't asleep. */
    waits(dt, f) {
      hatch(f); const r = f.rig, e = Math.hypot(P.pos.x - f.pos.x, P.pos.z - f.pos.z), in_ = G.at() === here && Math.abs(P.pos.y - LOFT) < 3; still(); found(f); drift(dt); tilt(dt, in_ && e < 13); dim(dt, in_ ? 0.45 : 0, f);
      f.wits = null; f.turnT = 9; f.wx = f.pos.x; f.wz = f.pos.z; f.vel.set(0, 0, 0); f.okT = 1; f.ground = f.gy = LOFT; if (f.state !== 'idle') return;
      const dx = PERCH.x - f.pos.x, dz = PERCH.z - f.pos.z, d = Math.hypot(dx, dz), up = BEAM - f.alt; f.def.ghost = false;
      if (d > 0.15 || Math.abs(up) > 0.15) { const s = Math.min(1, (dt * 8) / Math.max(d, Math.abs(up))); r.perched = false; r.way = 'soar'; f.pos.x += dx * s; f.pos.z += dz * s; f.lift = f.alt + up * Math.min(1, s * 1.6); if (d > 1) f.face = turn(f.face, Math.atan2(dx, dz), dt * 6); look(dt, r, 1); }
      else { r.perched = true; f.lift = BEAM; f.face = turn(f.face, f.homeFace, dt * 2); r.way = 'sleep'; look(dt, r, in_ && e < 9.5 ? 0.22 : 0); }
    },
    begin(f) { hatch(f); f.wits = null; mind(f); f.rig.way = 'stare'; },
    step(dt, f) {
      const r = f.rig; drift(dt);
      if (!f.alive) { still(); found(f); tilt(dt, false); r.perched = false; dim(dt, 0, f); look(dt, r, 0.4); falling(f, dt); return; }
      dim(dt, 0.93, f);
      if (f.state === 'notice') { if (X.lock === f) { X.lock = null; f.kept = true; } f.lift = BEAM; f.vel.set(0, 0, 0); r.way = 'stare'; look(dt, r, 1); tilt(dt, true); return; }
      if (f.stun > 0) { if (r.perched || f.unseen) { r.perched = false; } found(f); still(); f.def.ghost = false; fly(f, false); r.eyes.to = 0.5; r.eyes.red = false; } // the pole found him, or she turned him
      else if (!f.mv) { still(); r.way = f.alt > 1 ? 'soar' : null; if (r.perched) { r.perched = false; f.lift = null; f.alt = f.altT = BEAM; f.cd = 0; } else if (f.alt < 2) found(f); r.eyes.to = 1; r.eyes.red = false; const m = mind(f); m.idle = (m.idle || 0) + dt; if ((m.plan === 'claws' && f.dist > 5.5) || (m.plan === 'wings' && f.dist > 6) || m.idle > 2.5) m.plan = 'hunt'; }
      else { r.way = null; mind(f).idle = 0; if (!f.mv.m.red) f.glowC = WIND; }
      if (f.unseen && X.lock === f) { X.lock = null; f.kept = true; } tilt(dt, f.unseen && f.mv?.m.plan === 'hunt' && f.mv.stage < 2);
      look(dt, r, r.eyes.to ?? 1, r.eyes.red ? RED : EYE);
    },
    end(f, won) { still(); fly(f, false); tip.was !== null && (X.C.pitch = tip.was, tip.was = null); if (won || !f?.alive) return; f.unseen = f.kept = false; const at = f.pos.clone(), alt = f.alt; f.drop(); f.whole(); f.wits = null; if (Math.abs(at.x - O.x) < 8.6) { f.pos.copy(at); f.alt = f.lift = alt; } /* followed her out through the gable: he goes home, or he hangs over the rope and can't get in */ f.rig.perched = false; f.rig.eyes.red = false; f.def.ghost = false; },
  };
};
const SITTING = { speed: 0, run: 0, act: null, alt: 0 }, ALOFT = { speed: 1, run: 0, act: null, alt: 3, climb: 1 }, NOWHERE = V(0, -99, 0);
