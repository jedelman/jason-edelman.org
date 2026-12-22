// Four flat dimensions: x (east), y (up), z (north), w (ana). Nothing here is curved.
// The ground is the three directions that aren't up: g = [x, z, w].
// You see one slice of the town at a time: the 3D hyperplane through the pivot P, spanned by R, U and F.
//
// And two more, small and wrapped: the fifth is 14 m round and the sixth is 7. Go that far and you're back where you started. The space is
// still flat; it just joins up. Whatever's bigger than a loop fills it (the houses, the ground, the Sleeper). Whatever's smaller repeats.

export const dot3 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const dot4 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];
export const len3 = (a) => Math.hypot(a[0], a[1], a[2]);
export const norm3 = (a) => { const l = len3(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
export const cross3 = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const mix = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
/** a ground direction as a 4D direction */
export const up4 = (g, y = 0) => [g[0], y, g[1], g[2]];

/** The normal of a 3D cell in 4D: the direction square to all three edges. */
export function cross4(a, b, c) {
  const d = (i, j, k) => a[i] * (b[j] * c[k] - b[k] * c[j]) - a[j] * (b[i] * c[k] - b[k] * c[i]) + a[k] * (b[i] * c[j] - b[j] * c[i]);
  return [d(1, 2, 3), -d(0, 2, 3), d(0, 1, 3), -d(0, 1, 2)];
}

export const LOOP = [14, 7], QUARTER = Math.PI / 2;
/** the short way round loop k */
export const lap = (d, k) => d - LOOP[k] * Math.round(d / LOOP[k]);
const dot5 = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3] + a[4] * b[4];

export class Frame {
  constructor() {
    this.r = [1, 0, 0]; this.f = [0, 1, 0]; this.a = [0, 0, 1]; // ground directions: right, forward, ana (out of the slice)
    this.lean = 0;                                             // YW: how far "up" has tipped into the fourth direction
    this.p = [0, 0.55, 0, 0];                                  // the pivot, in 4D
    this.u = [0, 0]; this.rw = [0, 0]; this.fw = [0, 0];       // where you are round the two loops, and how far right and forward run along them
    this.loops = [{ t: 0, s: null }, { t: 0, s: null }]; this.order = []; // the loops in view, first one first
  }
  get wrapped() { return this.order.length > 0; }
  /** the direction in view that carries loop k: a street direction at t = 0, the loop itself at a quarter turn */
  along(k) { const { t, s } = this.loops[k], c = Math.cos(t), n = Math.sin(t), v = s.map((e) => e * c); v[3 + k] += n; return v; }
  /** Swing the view into loop k by an angle. A street direction leaves the picture as the loop comes in: your sides, or whichever street direction is left. */
  swing(k, d) {
    const l = this.loops[k], r = [...this.r, ...this.rw], f = [...this.f, ...this.fw];
    if (!this.order.includes(k)) {
      let s = r; if (this.wrapped) { const v = this.along(this.order[0]), x = dot5(r, v), y = dot5(f, v), q = Math.abs(x) > Math.abs(y) ? -Math.sign(x) : Math.sign(y); s = r.map((e, i) => (e * y - f[i] * x) * q); }
      l.s = [s[0], s[1], s[2], 0, 0]; l.t = 0; this.order.push(k);
    }
    const was = this.along(k); l.t = clamp(l.t + d, -QUARTER, QUARTER); const now = this.along(k);
    const go = (x) => { const q = dot5(x, was); return x.map((e, i) => e + q * (now[i] - was[i])); }, R = go(r), F = go(f);
    this.r = R.slice(0, 3); this.rw = R.slice(3); this.f = F.slice(0, 3); this.fw = F.slice(3);
    if (Math.abs(l.t) < 1e-7) { l.t = 0; l.s = null; this.order = this.order.filter((e) => e !== k); if (!this.wrapped) { this.rw = [0, 0]; this.fw = [0, 0]; this.tidy(); } }
    return l.t;
  }
  /** Right and forward for drawing with, as five numbers each, and their partners for reading a place in town back to a place in the picture.
   *  A loop fully in view leaves a street direction with no length at all, so drawing stops a thousandth of a turn short. */
  rows(eps = 0.002) {
    let r = [...this.r, ...this.rw], f = [...this.f, ...this.fw]; if (!this.wrapped) return { r, f, ri: this.r, fi: this.f };
    for (const k of this.order) { const l = this.loops[k], over = Math.abs(l.t) - (QUARTER - eps); if (over <= 0) continue; const was = this.along(k), t = l.t; l.t = t - over * Math.sign(t); const now = this.along(k); l.t = t; const go = (x) => { const q = dot5(x, was); return x.map((e, i) => e + q * (now[i] - was[i])); }; r = go(r); f = go(f); }
    const a = dot3(r, r), b = dot3(r, f), c = dot3(f, f), d = a * c - b * b, mk = (p, q) => [0, 1, 2].map((i) => (r[i] * p + f[i] * q) / d); return { r, f, ri: mk(c, -b), fi: mk(-b, a) };
  }
  /** XZ: turn on the spot, the ordinary way. Nothing leaves the slice. */
  yaw(t) {
    const c = Math.cos(t), s = Math.sin(t), { r, f } = this;
    this.f = f.map((v, i) => c * v + s * r[i]); this.r = r.map((v, i) => c * v - s * f[i]);
    if (this.wrapped) { const { rw, fw } = this; this.fw = fw.map((v, i) => c * v + s * rw[i]); this.rw = rw.map((v, i) => c * v - s * fw[i]); }
  }
  /** XW: your street stays ahead of you; its other two sides swing in. */
  turn(t) {
    const c = Math.cos(t), s = Math.sin(t), { r, a } = this;
    this.r = r.map((v, i) => c * v + s * a[i]); this.a = a.map((v, i) => c * v - s * r[i]);
  }
  tidy() {
    this.a = norm3(this.a);
    let k = dot3(this.f, this.a); this.f = norm3(this.f.map((v, i) => v - k * this.a[i]));
    const s = Math.sign(dot3(cross3(this.f, this.a), this.r)) || 1;
    this.r = cross3(this.f, this.a).map((v) => v * s);
  }
  /** Ease the slice square to the streets. Rotates about f × a so forward moves as little as it can. */
  square(rate) {
    let m = 0; for (let i = 1; i < 3; i++) if (Math.abs(this.a[i]) > Math.abs(this.a[m])) m = i;
    const t = [0, 0, 0]; t[m] = Math.sign(this.a[m]) || 1;
    const ang = Math.acos(clamp(dot3(this.a, t), -1, 1));
    if (ang < 1e-5) return 0;
    const ax = norm3(cross3(this.a, t)), q = ang * rate, c = Math.cos(q), s = Math.sin(q);
    const rot = (v) => { const k = dot3(ax, v), x = cross3(ax, v); return v.map((e, i) => e * c + x[i] * s + ax[i] * k * (1 - c)); };
    this.r = rot(this.r); this.f = rot(this.f); this.a = rot(this.a); this.tidy();
    return ang * (1 - rate);
  }
  offSquare() { return Math.acos(clamp(Math.max(...this.a.map(Math.abs)), 0, 1)); }
  get R() { return up4(this.r); }
  get F() { return up4(this.f); }
  get U() { const s = Math.sin(this.lean), c = Math.cos(this.lean), a = this.a; return [a[0] * s, c, a[1] * s, a[2] * s]; }
  get N() { const s = Math.sin(this.lean), c = Math.cos(this.lean), a = this.a; return [a[0] * c, -s, a[1] * c, a[2] * c]; }
  /** a place, and where it is round the loops, to slice coordinates [right, up, forward, how far out of the slice] */
  to(p, u = [0, 0]) {
    const q = [0, 1, 2, 3].map((i) => p[i] - this.p[i]), w = u.map((v, k) => lap(v - this.u[k], k)), s = [dot4(this.R, q) + this.rw[0] * w[0] + this.rw[1] * w[1], dot4(this.U, q), dot4(this.F, q) + this.fw[0] * w[0] + this.fw[1] * w[1], dot4(this.N, q)];
    if (this.wrapped || w[0] || w[1]) s[3] = (Math.sign(s[3]) || 1) * Math.sqrt(Math.max(0, dot4(q, q) + w[0] * w[0] + w[1] * w[1] - s[0] * s[0] - s[1] * s[1] - s[2] * s[2])); return s;
  }
  from(r, u, f) { const { R, U, F, p } = this; return p.map((v, i) => v + r * R[i] + u * U[i] + f * F[i]); }
}

/** Where a hyperplane cuts a tetrahedron: nothing, a triangle or a quadrilateral. The GPU does the same thing; this copy is for the tests. */
export const EDGES = (() => { // for each mask of corners on the + side: four edges, in triangle-strip order
  const t = [];
  for (let m = 0; m < 16; m++) {
    const on = [], off = []; for (let i = 0; i < 4; i++) (m >> i & 1 ? on : off).push(i);
    if (on.length === 1 || on.length === 3) { const [s, o] = on.length === 1 ? [on[0], off] : [off[0], on]; t.push([[s, o[0]], [s, o[1]], [s, o[2]], [s, o[2]]]); }
    else if (on.length === 2) t.push([[on[0], off[0]], [on[0], off[1]], [on[1], off[0]], [on[1], off[1]]]);
    else t.push([[0, 0], [0, 0], [0, 0], [0, 0]]);
  }
  return t;
})();
export function cutTet(P, N, O) {
  const d = P.map((p) => dot4(N, p) - dot4(N, O)); let m = 0; d.forEach((v, i) => { if (v >= 0) m |= 1 << i; });
  if (m === 0 || m === 15) return [];
  return EDGES[m].map(([a, b]) => { const t = d[a] / (d[a] - d[b]); return P[a].map((v, i) => mix(v, P[b][i], t)); });
}

/** The slice of a 4D ellipsoid |A(x-c)| = 1 is a 3D ellipsoid, exactly. Rows of A are axis/radius.
 *  Returns { u0, r, L }: points u0 + r L^-T s for s on the unit sphere, or null when the slice misses it. */
export function cutEllipsoid(c, A, fr) {
  const B = [fr.R, fr.U, fr.F], q = A.map((row) => dot4(row, fr.p.map((v, i) => v - c[i])));
  const M = B.map((b) => A.map((row) => dot4(row, b)));
  const G = M.map((m) => M.map((n) => dot4(m, n))), g = M.map((m) => -dot4(m, q));
  const l00 = Math.sqrt(G[0][0]), l10 = G[1][0] / l00, l20 = G[2][0] / l00, l11 = Math.sqrt(G[1][1] - l10 * l10);
  const l21 = (G[2][1] - l20 * l10) / l11, l22 = Math.sqrt(G[2][2] - l20 * l20 - l21 * l21);
  const y0 = g[0] / l00, y1 = (g[1] - l10 * y0) / l11, y2 = (g[2] - l20 * y0 - l21 * y1) / l22;
  const u2 = y2 / l22, u1 = (y1 - l21 * u2) / l11, u0 = (y0 - l10 * u1 - l20 * u2) / l00;
  const res = q.map((v, i) => v + M[0][i] * u0 + M[1][i] * u1 + M[2][i] * u2), r2 = 1 - dot4(res, res);
  if (r2 <= 0) return null;
  return { u0: [u0, u1, u2], r: Math.sqrt(r2), L: [l00, l10, l20, l11, l21, l22] };
}

/** A small, fast, repeatable random source. */
export function rng(seed) { let s = seed >>> 0 || 1; return () => { s = s + 0x6d2b79f5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const stir = (h, v) => { h = Math.imul(h ^ v, 0x9e3779b1); h ^= h >>> 15; h = Math.imul(h, 0x85ebca77); return h ^ h >>> 13; };
export const hash3 = (i, j, k, s = 0) => stir(stir(stir(stir(0x2f0b4c47, i), j), k), s) >>> 0;
