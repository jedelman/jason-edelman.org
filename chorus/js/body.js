// One body in, many bodies out. A stance is where your joints are; a dancer is a statue with its own bones and proportions.
// Everything here is plain arithmetic, so it can be tested without a camera or a screen.
export const JOINTS = ['nose', 'earL', 'earR', 'shL', 'shR', 'elL', 'elR', 'wrL', 'wrR', 'tipL', 'tipR', 'hipL', 'hipR', 'knL', 'knR', 'anL', 'anR', 'toL', 'toR'];
export const N = JOINTS.length, LIFT = N * 3, SWAY = LIFT + 1, SIZE = N * 3 + 2; // then how high both feet are off the floor, and how far you've moved sideways
const I = Object.fromEntries(JOINTS.map((n, i) => [n, i * 3]));
export const at = I;

// --- small vectors, rows of three
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const len = (a) => Math.hypot(a[0], a[1], a[2]), unit = (a, d = [0, 1, 0]) => { const l = len(a); return l > 1e-6 ? mul(a, 1 / l) : d; }, mid = (a, b) => mul(add(a, b), .5);
// --- turns, as quaternions [x, y, z, w]
export const qmul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
export const qinv = (q) => [-q[0], -q[1], -q[2], q[3]];
export const turn = (q, v) => { const u = [q[0], q[1], q[2]], t = mul(cross(u, v), 2); return add(add(v, mul(t, q[3])), cross(u, t)); };
export const swing = (a, b) => { // the shortest turn from a to b
  const d = dot(a, b); if (d < -.9999) { const x = unit(Math.abs(a[0]) < .9 ? cross(a, [1, 0, 0]) : cross(a, [0, 1, 0])); return [...x, 0]; }
  const c = cross(a, b), w = 1 + d, l = Math.hypot(...c, w); return [c[0] / l, c[1] / l, c[2] / l, w / l];
};
export const slerp = (a, b, t) => { let d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3], s = 1; if (d < 0) { d = -d; s = -1; } let p = 1 - t, q = t; if (d < .9995) { const o = Math.acos(d), n = Math.sin(o); p = Math.sin(p * o) / n; q = Math.sin(t * o) / n; } const r = a.map((x, i) => x * p + b[i] * q * s), l = Math.hypot(...r); return r.map((x) => x / l); };
const ID = [0, 0, 0, 1];
export const frame = (x, y) => { // a turn whose x runs along x and whose y leans as near y as it can
  x = unit(x, [1, 0, 0]); y = unit(sub(y, mul(x, dot(x, y))), [0, 1, 0]); const z = cross(x, y), m = [x, y, z], t = x[0] + y[1] + z[2]; let q;
  const e = (r, c) => m[c][r]; if (t > 0) { const s = Math.sqrt(t + 1) * 2; q = [(e(2, 1) - e(1, 2)) / s, (e(0, 2) - e(2, 0)) / s, (e(1, 0) - e(0, 1)) / s, s / 4]; } else { const i = x[0] > y[1] && x[0] > z[2] ? 0 : y[1] > z[2] ? 1 : 2, j = (i + 1) % 3, k = (i + 2) % 3, s = Math.sqrt(1 + e(i, i) - e(j, j) - e(k, k)) * 2; q = [0, 0, 0, (e(k, j) - e(j, k)) / s]; q[i] = s / 4; q[j] = (e(j, i) + e(i, j)) / s; q[k] = (e(k, i) + e(i, k)) / s; }
  return q;
};
const cap = (q, a) => { const w = Math.min(1, Math.abs(q[3])), o = 2 * Math.acos(w); return o <= a ? q : slerp(ID, q, a / o); }; // never turn further than a

const J = (s, n) => { const i = I[n]; return [s[i], s[i + 1], s[i + 2]]; };
const flip = JOINTS.map((n) => JOINTS.indexOf(n.endsWith('L') ? n.slice(0, -1) + 'R' : n.endsWith('R') ? n.slice(0, -1) + 'L' : n));
export function mirror(s) { const o = new Float32Array(SIZE); for (let i = 0; i < N; i++) { const j = flip[i] * 3; o[i * 3] = -s[j]; o[i * 3 + 1] = s[j + 1]; o[i * 3 + 2] = s[j + 2]; } o[LIFT] = s[LIFT]; o[SWAY] = -s[SWAY]; return o; }
export function mix(a, b, t, out = new Float32Array(SIZE)) { for (let i = 0; i < SIZE; i++) out[i] = a[i] + (b[i] - a[i]) * t; return out; }

// --- fitting a statue. `cast` is the header the forge wrote: joints as the sculptor (or the mason) left them.
export function rig(cast) {
  const R = cast.joints, side = (s) => { const u = sub(R['el' + s], R['sh' + s]), f = sub(R['wr' + s], R['el' + s]), h = sub(R['tip' + s], R['wr' + s]), t = sub(R['kn' + s], R['hip' + s]), c = sub(R['an' + s], R['kn' + s]), p = sub(R['to' + s], R['an' + s]); return { u: unit(u), f: unit(f), h: unit(h), t: unit(t), c: unit(c), p: unit(p), lu: len(u), lf: len(f), lt: len(t), lc: len(c), lp: len(p) }; };
  const L = R.shL ? side('L') : null, Rt = side('R'), up0 = unit(sub(R.neck, mid(R.hipL, R.hipR))), chest0 = frame(sub(R.shL, R.shR), up0), pelvis0 = frame(sub(R.hipL, R.hipR), mix3(up0, [0, 1, 0], .35)); // measured the way yours is, hips to neck, or the statue starts out bent
  const sole = Math.min(R.anL[1], R.anR[1], R.toL[1], R.toR[1]);
  return { cast, R, L, Rt, chest0, pelvis0, sole, leg: (L.lt + L.lc + Rt.lt + Rt.lc) / 2, soles: { anL: R.anL[1], anR: R.anR[1], toL: R.toL[1], toR: R.toR[1] } };
}
// opts: skirt 0..1 holds the legs together under cloth; plinth keeps the feet flat, for feet that are column bases; wings lets the arms' turn fade in from the back
export function solve(g, s, opts = {}, out = new Float32Array(16 * 12)) {
  const { R } = g, hipL = J(s, 'hipL'), hipR = J(s, 'hipR'), shL = J(s, 'shL'), shR = J(s, 'shR'), hc = mid(hipL, hipR), sc = mid(shL, shR), up = unit(sub(sc, hc));
  const Fp = frame(opts.skirt ? mix3(sub(hipL, hipR), [sub(hipL, hipR)[0], 0, sub(hipL, hipR)[2]], .7) : sub(hipL, hipR), mix3(up, [0, 1, 0], opts.skirt ? .82 : .35)), Fc = frame(sub(shL, shR), up), qp = qmul(Fp, qinv(g.pelvis0)), qc = qmul(Fc, qinv(g.chest0)), qw = slerp(qp, qc, .5);
  const ear = mid(J(s, 'earL'), J(s, 'earR')), nose = sub(J(s, 'nose'), ear), hx = unit(sub(J(s, 'earL'), J(s, 'earR')), [1, 0, 0]), hz = unit(nose, [0, 0, 1]), hy = unit(cross(hz, hx)), pitch = [Math.sin(-.1), 0, 0, Math.cos(-.1)]; // a nose sits a little below the ears
  const qh = slerp(qc, qmul(frame(hx, hy), pitch), .85);
  const B = [], P = {}; const set = (b, q, rest, pos) => { B[b] = [q, rest, pos]; };
  // spine, from the hips up
  const root = [0, 0, 0]; P.lo = add(root, turn(qp, sub(R.lo, R.root))); P.hi = add(P.lo, turn(qw, sub(R.hi, R.lo))); P.neck = add(P.hi, turn(qc, sub(R.neck, R.hi)));
  set(0, qp, R.root, root); set(1, qw, R.lo, P.lo); set(2, qc, R.hi, P.hi); set(3, qh, R.neck, P.neck);
  for (const [S, k, b, l] of [['L', g.L, 4, 10], ['R', g.Rt, 7, 13]]) {
    // arm: rest, to straight out, to where yours is. Going by way of straight out keeps a raised arm from spinning
    const out1 = [S === 'L' ? 1 : -1, 0, 0], a0 = turn(qinv(g.chest0), k.u), want = unit(sub(J(s, 'el' + S), J(s, 'sh' + S))), t = turn(qinv(Fc), want);
    let qu = qmul(qmul(qmul(Fc, swing(out1, t)), swing(a0, out1)), qinv(g.chest0)); const rise = Math.max(0, dot(want, up));
    const sh = add(add(P.hi, turn(qc, sub(R['sh' + S], R.hi))), mul(up, rise * .045)); set(b, qu, R['sh' + S], sh);
    const el = add(sh, turn(qu, sub(R['el' + S], R['sh' + S]))), fw = unit(sub(J(s, 'wr' + S), J(s, 'el' + S))), qf = qmul(swing(turn(qu, k.f), fw), qu); set(b + 1, qf, R['el' + S], el);
    const wr = add(el, turn(qf, sub(R['wr' + S], R['el' + S]))), hw = unit(sub(J(s, 'tip' + S), J(s, 'wr' + S)), fw), qt = qmul(cap(swing(turn(qf, k.h), hw), .9), qf); set(b + 2, qt, R['wr' + S], wr); P['wr' + S] = wr;
    // leg, the same way by way of straight down
    const down = [0, -1, 0], hold = (q, base) => opts.skirt ? slerp(q, base, opts.skirt) : q, l0 = turn(qinv(g.pelvis0), k.t), tw = unit(sub(J(s, 'kn' + S), J(s, 'hip' + S)), down), tl = turn(qinv(Fp), tw);
    const ql = hold(qmul(qmul(qmul(Fp, swing(down, tl)), swing(l0, down)), qinv(g.pelvis0)), qp), hp = add(root, turn(qp, sub(R['hip' + S], R.root))); set(l, ql, R['hip' + S], hp);
    const kn = add(hp, turn(ql, sub(R['kn' + S], R['hip' + S]))), cw = unit(sub(J(s, 'an' + S), J(s, 'kn' + S)), down), qk = hold(qmul(swing(turn(ql, k.c), cw), ql), ql); set(l + 1, qk, R['kn' + S], kn);
    const an = add(kn, turn(qk, sub(R['an' + S], R['kn' + S]))), pw = unit(sub(J(s, 'to' + S), J(s, 'an' + S)), [0, -.3, 1]); let qa;
    if (opts.plinth) { const y = turn(qp, [0, 0, 1]), a = Math.atan2(y[0], y[2]) / 2; qa = slerp([0, Math.sin(a), 0, Math.cos(a)], qk, .12); } else qa = hold(qmul(cap(swing(turn(qk, k.p), pw), 1), qk), qk);
    set(l + 2, qa, R['an' + S], an); P['an' + S] = an; P['to' + S] = add(an, turn(qa, sub(R['to' + S], R['an' + S])));
  }
  // stand on the lower foot, then add the jump
  let low = 1e9; for (const j of ['anL', 'anR', 'toL', 'toR']) low = Math.min(low, P[j][1] - g.soles[j]); const lift = -low + s[LIFT] * g.leg / .85;
  for (let b = 0; b < 16; b++) { const [q, r, p] = B[b], X = turn(q, [1, 0, 0]), Y = turn(q, [0, 1, 0]), Z = turn(q, [0, 0, 1]), o = b * 12; const t = [p[0] - (X[0] * r[0] + Y[0] * r[1] + Z[0] * r[2]), p[1] + lift - (X[1] * r[0] + Y[1] * r[1] + Z[1] * r[2]), p[2] - (X[2] * r[0] + Y[2] * r[1] + Z[2] * r[2])]; for (let i = 0; i < 3; i++) { out[o + i * 4] = X[i]; out[o + i * 4 + 1] = Y[i]; out[o + i * 4 + 2] = Z[i]; out[o + i * 4 + 3] = t[i]; } }
  return out;
}
const mix3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export const apply = (m, b, p) => { const o = b * 12; return [0, 1, 2].map((i) => m[o + i * 4] * p[0] + m[o + i * 4 + 1] * p[1] + m[o + i * 4 + 2] * p[2] + m[o + i * 4 + 3]); };

// --- from the camera's landmarks to a stance
const MP = { nose: 0, earL: 7, earR: 8, shL: 11, shR: 12, elL: 13, elR: 14, wrL: 15, wrR: 16, hipL: 23, hipR: 24, knL: 25, knR: 26, anL: 27, anR: 28, toL: 31, toR: 32 }, TIPS = { tipL: [17, 19], tipR: [18, 20] };
export class Seer { // steadies the picture, guesses what the frame cuts off, and knows the floor
  constructor() { this.s = null; this.v = new Float32Array(SIZE); this.legs = 1; this.floor = null; this.t = 0; }
  read(t, w, p, aspect = 4 / 3, groove = null) { // w: 33 world landmarks; p: the same 33 in the picture (0..1), with visibility
    const r = new Float32Array(SIZE), put = (n, q) => { const i = I[n]; r[i] = q[0]; r[i + 1] = q[1]; r[i + 2] = q[2]; }, W = (i) => [w[i].x, -w[i].y, -w[i].z];
    for (const n in MP) put(n, W(MP[n])); for (const n in TIPS) put(n, mid(W(TIPS[n][0]), W(TIPS[n][1])));
    const vis = (...a) => Math.min(...a.map((i) => p[i].visibility ?? 1)), dt = Math.min(.1, Math.max(1e-3, t - this.t)); this.t = t;
    // behind the decks there are no legs to read, so the beat stands in for them
    const seen = vis(25, 26) > .5 && vis(27, 28) > .35 && Math.max(p[27].y, p[28].y) < 1.03 ? 1 : 0; this.legs += (seen - this.legs) * Math.min(1, dt * 4);
    if (this.legs < .999 && groove) for (const n of ['knL', 'knR', 'anL', 'anR', 'toL', 'toR']) { const i = I[n], h = I[n.endsWith('L') ? 'hipL' : 'hipR'], g = I[n.endsWith('L') ? 'hipL' : 'hipR']; for (let k = 0; k < 3; k++) r[i + k] = r[i + k] * this.legs + (r[h + k] + groove[i + k] - groove[g + k]) * (1 - this.legs); }
    // sideways, and the jump, come from the picture: the world landmarks always put your hips at zero
    const torso = Math.hypot((p[11].x + p[12].x - p[23].x - p[24].x) / 2 * aspect, (p[11].y + p[12].y - p[23].y - p[24].y) / 2), metre = .5 / Math.max(.05, torso); r[SWAY] = ((p[23].x + p[24].x) / 2 - .5) * aspect * metre;
    if (this.legs > .8) { const foot = Math.max(p[27].y, p[28].y); this.floor = this.floor == null ? foot : foot > this.floor ? this.floor + (foot - this.floor) * Math.min(1, dt * 12) : this.floor + (foot - this.floor) * dt * .25; r[LIFT] = Math.min(.9, Math.max(0, (this.floor - foot) * metre - .05)); }
    if (!this.s || t - this.last > .5) { this.s = r; this.v.fill(0); } else { // one-euro: still when you're still, quick when you're quick
      for (let i = 0; i < SIZE; i++) { const d = (r[i] - this.s[i]) / dt, a = 1 - Math.exp(-dt * 6.28 * 1.2); this.v[i] += (d - this.v[i]) * a; const z = i % 3 === 2 && i < LIFT ? .55 : 1, f = (1.6 + Math.abs(this.v[i]) * 5) * z; this.s[i] += (r[i] - this.s[i]) * (1 - Math.exp(-dt * 6.28 * f)); }
    } this.last = t; return Float32Array.from(this.s);
  }
}
