// Building in four dimensions. A building stands on a footprint, and here a footprint is a solid.
// Its walls are therefore rooms' worth of volume, and its whole skin is made of 3D cells, stored as tetrahedra.
// Local coordinates are [a, y, b, c]: a and b run along the block, c is its thin way.
import { cross4, cross3, dot3, dot4, norm3, len3 } from './m4.js';

// what a surface is painted with (slot into the block's palette) and how it is textured
export const SLOT = { wall: 0, roof: 1, trim: 2, door: 3, wall2: 4, roof2: 5, stone: 6, pave: 7 };
export const MAT = { plain: 0, stone: 1, scales: 2, window: 3, stripe: 4, pave: 5, glyph: 6 };

export class Mesh {
  constructor() { this.t = []; this.n = 0; }
  tet(p, q, r, s, n, slot, mat, id = 0) {
    this.t.push(...p, ...q, ...r, ...s, ...n, slot, mat, id, 0); this.n++;
  }
  /** a flat 3D cell with eight corners, indexed by bits; five tetrahedra */
  hexa(v, n, slot, mat, id) {
    for (const [a, b, c, d] of [[1, 0, 3, 5], [2, 0, 3, 6], [4, 0, 5, 6], [7, 3, 5, 6], [0, 3, 5, 6]]) this.tet(v[a], v[b], v[c], v[d], n, slot, mat, id);
  }
  /** a box footprint rising from half-sizes h0 at y0 to h1 at y1, its centre moving from c0 to c1 */
  box(c0, h0, y0, c1, h1, y1, slot, mat, o = {}) {
    const at = (s, top) => { const c = top ? c1 : c0, h = top ? h1 : h0; return [c[0] + s[0] * h[0], top ? y1 : y0, c[1] + s[1] * h[1], c[2] + s[2] * h[2]]; };
    const mid = [(c0[0] + c1[0]) / 2, (y0 + y1) / 2, (c0[1] + c1[1]) / 2, (c0[2] + c1[2]) / 2];
    for (let ax = 0; ax < 3; ax++) for (const sg of [-1, 1]) {
      const [u, w] = [0, 1, 2].filter((i) => i !== ax), v = [];
      for (let i = 0; i < 8; i++) { const s = [0, 0, 0]; s[ax] = sg; s[u] = i & 1 ? 1 : -1; s[w] = i & 2 ? 1 : -1; v.push(at(s, i & 4)); }
      this.hexa(v, outward(v[0], v[1], v[2], v[4], mid, v), slot, mat, o.id);
    }
    if (o.top !== false && Math.min(...h1) > 0.01) this.slab(c1, h1, y1, 1, o.topSlot ?? slot, o.topMat ?? mat, o.id);
    if (o.bottom) this.slab(c0, h0, y0, -1, o.bottomSlot ?? slot, mat, o.id);
  }
  slab(c, h, y, s, slot, mat, id) {
    const v = []; for (let i = 0; i < 8; i++) v.push([c[0] + (i & 1 ? h[0] : -h[0]), y, c[1] + (i & 2 ? h[1] : -h[1]), c[2] + (i & 4 ? h[2] : -h[2])]);
    this.hexa(v, [0, s, 0, 0], slot, mat, id);
  }
  /** a patch laid on a wall: the wall faces ground direction n, the patch is centred at c (ground) and y */
  patch(c, y, n, hu, hy, hv, lift, slot, mat, id) {
    n = norm3(n); let u = Math.abs(n[2]) < 0.9 ? norm3(cross3([0, 0, 1], n)) : [1, 0, 0]; const w = norm3(cross3(n, u)); u = cross3(w, n);
    const v = []; for (let i = 0; i < 8; i++) {
      const a = i & 1 ? hu : -hu, b = i & 2 ? hv : -hv, g = [0, 1, 2].map((k) => c[k] + n[k] * lift + u[k] * a + w[k] * b);
      v.push([g[0], y + (i & 4 ? hy : -hy), g[1], g[2]]);
    }
    this.hexa(v, [n[0], 0, n[1], n[2]], slot, mat, id);
  }
  /** walls between two copies of a triangulated footprint, corner to corner */
  loft(V0, y0, V1, y1, F, slot, mat, o = {}) {
    const g4 = (g, y) => [g[0], y, g[1], g[2]], cen = o.centre;
    for (const f of F) {
      const [i, j, k] = [...f].sort((a, b) => a - b), b = [i, j, k].map((q) => g4(V0[q], y0)), t = [i, j, k].map((q) => g4(V1[q], y1));
      const mid = cen ? g4(cen(f), (y0 + y1) / 2) : g4(mean(V0), (y0 + y1) / 2), n = outward(b[0], b[1], b[2], t[0], mid, [...b, ...t]);
      if (!n) continue;
      this.tet(b[0], b[1], b[2], t[2], n, slot, mat, o.id); this.tet(b[0], b[1], t[1], t[2], n, slot, mat, o.id); this.tet(b[0], t[0], t[1], t[2], n, slot, mat, o.id);
    }
  }
  /** the lid of a footprint that can be seen whole from its middle */
  lid(V, F, y, s, slot, mat, id) { const c = mean(V), g4 = (g) => [g[0], y, g[1], g[2]]; for (const f of F) this.tet(g4(c), g4(V[f[0]]), g4(V[f[1]]), g4(V[f[2]]), [0, s, 0, 0], slot, mat, id); }
}
export const mean = (V) => { const c = [0, 0, 0]; for (const v of V) for (let i = 0; i < 3; i++) c[i] += v[i] / V.length; return c; };
function outward(o, a, b, c, mid, pts) {
  const s = (p) => p.map((v, i) => v - o[i]); let n = cross4(s(a), s(b), s(c)); let l = Math.hypot(...n);
  if (l < 1e-9) { // a corner has closed up (the point of a roof): use any other corner that isn't in line
    for (const p of pts) for (const q of pts) { const m = cross4(s(a).some(Boolean) ? s(a) : s(b), s(p), s(q)), k = Math.hypot(...m); if (k > l + 1e-9) { l = k; n = m; } }
    if (l < 1e-9) return null;
  }
  n = n.map((v) => v / l); const m = [0, 0, 0, 0]; for (const p of pts) for (let i = 0; i < 4; i++) m[i] += p[i] / pts.length;
  return dot4(n, m.map((v, i) => v - mid[i])) < 0 ? n.map((v) => -v) : n;
}

/** Convex hull of a few points in the ground's 3D (small n, so every triple is tried). Returns faces and their planes. */
export function hull(P) {
  const F = [], planes = [];
  for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) for (let k = j + 1; k < P.length; k++) {
    const d = (p, q) => P[q].map((v, e) => v - P[p][e]); let n = cross3(d(i, j), d(i, k)); if (len3(n) < 1e-9) continue; n = norm3(n);
    const o = dot3(n, P[i]); let lo = 0, hi = 0; for (const p of P) { const e = dot3(n, p) - o; if (e < -1e-7) lo++; if (e > 1e-7) hi++; }
    if (lo && hi) continue; F.push([i, j, k]); planes.push(hi ? [-n[0], -n[1], -n[2], -o] : [n[0], n[1], n[2], o]);
  }
  return { V: P, F, planes };
}
/** a ball-shaped footprint: an icosahedron, split once */
export const ball = (() => {
  const t = (1 + Math.sqrt(5)) / 2, V = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]].map(norm3);
  const F0 = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
  const m = new Map(), mid = (a, b) => { const k = a < b ? a + '_' + b : b + '_' + a; if (!m.has(k)) { m.set(k, V.length); V.push(norm3(V[a].map((v, i) => v + V[b][i]))); } return m.get(k); };
  const split = (F) => { m.clear(); return F.flatMap(([a, b, c]) => { const x = mid(a, b), y = mid(b, c), z = mid(c, a); return [[a, x, z], [b, y, x], [c, z, y], [x, y, z]]; }); };
  return { V0: 12, F0, get F1() { return split(F0); }, V, split };
})();
export function icosphere(n) { let F = ball.F0; const V = ball.V.slice(0, 12); const m = new Map();
  for (let s = 0; s < n; s++) { m.clear(); const mid = (a, b) => { const k = a < b ? a * 65536 + b : b * 65536 + a; if (!m.has(k)) { m.set(k, V.length); V.push(norm3(V[a].map((v, i) => v + V[b][i]))); } return m.get(k); };
    F = F.flatMap(([a, b, c]) => { const x = mid(a, b), y = mid(b, c), z = mid(c, a); return [[a, x, z], [b, y, x], [c, z, y], [x, y, z]]; }); }
  return { V, F };
}

/** the ring house's footprint: a solid ring lying in the b-c plane; k shrinks the tube */
export function ringVerts(R, r, k, nr = 28, nt = 8) { const V = []; for (let i = 0; i < nr; i++) { const t = i / nr * 2 * Math.PI; for (let j = 0; j < nt; j++) { const s = (j + 0.5) / nt * 2 * Math.PI, q = R + r * k * Math.cos(s); V.push([r * k * Math.sin(s), q * Math.cos(t), q * Math.sin(t)]); } } return V; }
export function ringFaces(nr = 28, nt = 8) { const F = []; for (let i = 0; i < nr; i++) for (let j = 0; j < nt; j++) { const a = i * nt + j, b = i * nt + (j + 1) % nt, c = (i + 1) % nr * nt + j, d = (i + 1) % nr * nt + (j + 1) % nt; F.push([a, b, c], [b, c, d]); } return F; }
