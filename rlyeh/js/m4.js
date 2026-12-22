// Four flat dimensions: x (east), y (up), z (north), w (ana). Nothing here is curved.
// The ground is the three directions that aren't up: g = [x, z, w].
// You see one slice of the town at a time: the 3D hyperplane through the pivot P, spanned by R, U and F.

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

export class Frame {
  constructor() {
    this.r = [1, 0, 0]; this.f = [0, 1, 0]; this.a = [0, 0, 1]; // ground directions: right, forward, ana (out of the slice)
    this.lean = 0;                                             // YW: how far "up" has tipped into the fourth direction
    this.p = [0, 0.55, 0, 0];                                  // the pivot, in 4D
  }
  /** XZ: turn on the spot, the ordinary way. Nothing leaves the slice. */
  yaw(t) {
    const c = Math.cos(t), s = Math.sin(t), { r, f } = this;
    this.f = f.map((v, i) => c * v + s * r[i]); this.r = r.map((v, i) => c * v - s * f[i]);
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
  /** 4D point to slice coordinates [right, up, forward, how far out of the slice] */
  to(p) { const q = p.map((v, i) => v - this.p[i]); return [dot4(this.R, q), dot4(this.U, q), dot4(this.F, q), dot4(this.N, q)]; }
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
