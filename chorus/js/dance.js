// A stand-in, so there's something to see before the camera is on. A handful of poses struck on the beat; it is nobody's dance, and yours replaces it.
import { SIZE, SWAY, at } from './body.js';
const D = Math.PI / 180, dir = (yaw, pitch) => [Math.sin(yaw * D) * Math.cos(pitch * D), Math.sin(pitch * D), Math.cos(yaw * D) * Math.cos(pitch * D)]; // yaw 0 = at the audience, 90 = your left
// each pose: lean (side, forward), twist, crouch, step, then arms [upper yaw, pitch, fore yaw, pitch] left and right, then legs [thigh yaw, pitch-from-down] per side
const POSES = {
  stand: { L: [80, -70, 40, -40], R: [-80, -70, -40, -40], lean: [0, 0], twist: 0, crouch: .06, legs: [10, 10] },
  titanA: { L: [70, 5, 60, 45], R: [-95, -15, -70, -50], lean: [-12, 4], twist: 18, crouch: .22, legs: [16, 22] },
  titanB: { L: [95, -15, 70, -50], R: [-70, 5, -60, 45], lean: [12, 4], twist: -18, crouch: .22, legs: [22, 16] },
  hammerUp: { L: [60, 55, -20, 80], R: [-60, 55, 20, 80], lean: [0, -8], twist: 0, crouch: .04, legs: [12, 12] },
  hammerDown: { L: [40, -45, 5, -40], R: [-40, -45, -5, -40], lean: [0, 26], twist: 0, crouch: .34, legs: [22, 22] },
  crossL: { L: [90, 10, 90, 8], R: [-20, 0, 60, 6], lean: [8, 0], twist: 34, crouch: .16, legs: [24, 8] },
  crossR: { L: [20, 0, -60, 6], R: [-90, 10, -90, 8], lean: [-8, 0], twist: -34, crouch: .16, legs: [8, 24] },
  stompL: { L: [75, -10, 20, 60], R: [-85, -40, -50, -70], lean: [-8, 6], twist: -12, crouch: .10, legs: [10, 10], up: 'L' },
  stompR: { L: [85, -40, 50, -70], R: [-75, -10, -20, 60], lean: [8, 6], twist: 12, crouch: .10, legs: [10, 10], up: 'R' },
  open: { L: [80, 38, 85, 30], R: [-80, 38, -85, 30], lean: [0, -10], twist: 0, crouch: .02, legs: [18, 18] },
};
const PHRASES = [['titanA', 'titanB', 'titanA', 'titanB'], ['stompL', 'hammerDown', 'stompR', 'hammerDown'], ['crossL', 'crossR', 'crossL', 'open'], ['hammerUp', 'hammerDown', 'hammerUp', 'hammerDown'], ['stompL', 'stompR', 'stompL', 'open'], ['titanB', 'crossL', 'titanA', 'crossR']];
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const rot = (v, ax, a) => { const c = Math.cos(a), s = Math.sin(a), [x, y, z] = v; return ax === 0 ? [x, y * c - z * s, y * s + z * c] : ax === 1 ? [x * c + z * s, y, -x * s + z * c] : [x * c - y * s, x * s + y * c, z]; };
const unit = (v) => { const l = Math.hypot(...v) || 1; return v.map((x) => x / l); };
const arc = (a, b, t) => { const d = Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2])), o = Math.acos(d); if (o < 1e-3) return b; const m = o > 3.1 ? [a[0], a[1], a[2] + .1] : a, n = Math.sin(o) || 1e-3; return unit(m.map((x, i) => (x * Math.sin((1 - t) * o) + b[i] * Math.sin(t * o)) / n)); };
// a pose in directions and angles, so that moving between two of them swings the limbs instead of shrinking them
const spec = (name) => { const p = POSES[name], a = (S) => [dir(p[S][0], p[S][1]), dir(p[S][2], p[S][3])]; return { L: a('L'), R: a('R'), lean: p.lean, twist: p.twist, crouch: p.crouch, legs: p.legs, up: [p.up === 'L' ? 1 : 0, p.up === 'R' ? 1 : 0] }; };
const blend = (A, B, t) => { const l = (a, b) => a + (b - a) * t, ll = (a, b) => a.map((x, i) => l(x, b[i])); return { L: A.L.map((x, i) => arc(x, B.L[i], Math.max(-.06, t))), R: A.R.map((x, i) => arc(x, B.R[i], Math.max(-.06, t))), lean: ll(A.lean, B.lean), twist: l(A.twist, B.twist), crouch: Math.max(0, l(A.crouch, B.crouch)), legs: ll(A.legs, B.legs), up: ll(A.up, B.up).map((x) => Math.max(0, Math.min(1, x))) }; };
export const pose = (name, bounce = 0) => build(spec(name), bounce);
function build(p, bounce = 0) {
  const s = new Float32Array(SIZE), put = (n, v) => s.set(v, at[n]), side = -p.lean[0] * D, fwd = p.lean[1] * D, tw = p.twist * D; const T = (v) => rot(rot(rot(v, 1, tw), 0, fwd), 2, side), H = (v) => rot(v, 1, tw * .35);
  const hip = { L: H([.1, 0, 0]), R: H([-.1, 0, 0]) }, sh = { L: T([.18, .48, 0]), R: T([-.18, .48, 0]) }; put('nose', T([0, .69, .13])); put('earL', T([.075, .72, .0])); put('earR', T([-.075, .72, .0]));
  const crouch = p.crouch + bounce * .07, bend = Math.acos(Math.max(.2, 1 - crouch)); // knees fold forward and out
  for (const [S, k] of [['L', 1], ['R', -1]]) {
    put('hip' + S, hip[S]); put('sh' + S, sh[S]); const u = T(p[S][0]), f = T(p[S][1]), el = add(sh[S], u, .29), wr = add(el, f, .26); put('el' + S, el); put('wr' + S, wr); put('tip' + S, add(wr, f, .14));
    const spread = p.legs[S === 'L' ? 0 : 1] * D * k; let th = [Math.sin(spread + bend * .35 * k), -Math.cos(bend), Math.sin(bend) * .9], ca = [Math.sin(spread * .4), -Math.cos(bend * .8), -Math.sin(bend * .75)]; const n = unit, w = p.up[S === 'L' ? 0 : 1]; if (w) { th = arc(n(th), n([.12 * k, -.25, .96]), w); ca = arc(n(ca), n([.02 * k, -1, .05]), w); } const kn = add(hip[S], n(H(th)), .43), an = add(kn, n(H(ca)), .42); put('kn' + S, kn); put('an' + S, an); put('to' + S, add(an, n(H([.35 * k, -.35, 1])), .15));
  } return s;
}
const SPEC = Object.fromEntries(Object.keys(POSES).map((k) => [k, spec(k)])), pick = (i) => SPEC[PHRASES[Math.floor(i / 8) % PHRASES.length][i % 4]];
export function dance(beat, energy = 1) {
  const b = Math.max(0, beat), k = Math.floor(b), u = b - k, w = Math.max(0, (u - .45) / .55), e = w * w * (3 - 2 * w) - Math.sin(w * Math.PI) * .05 * (1 - w); // stillness, then a strike that lands on the beat
  const s = build(blend(pick(k), pick(k + 1), e)), br = Math.sin(b * Math.PI) * .012 * energy; for (const n of ['wrL', 'wrR', 'tipL', 'tipR', 'elL', 'elR']) s[at[n] + 1] += br; s[SWAY] = Math.sin(b * .42) * .1; return s;
}
export const groove = (beat) => { const u = beat - Math.floor(beat), d = Math.exp(-u * 5) * .5; return pose('stand', d * 2 + .4); };
