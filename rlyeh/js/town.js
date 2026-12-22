// The town. Its ground has three directions (x east, z north, w ana), so its plan is a solid, not a drawing.
//
// Streets: number the bands along each direction, even for street-wide (5 m), odd for block-wide (9 m). A place is street
// when at least two of its three numbers are even. So a street is a tube with four sides, every corner is six-way,
// and the cells with three odd numbers touch no street at all: those are the gardens, one in the middle of everything.
import { rng, hash3, norm3, dot3, clamp, smooth, len3 } from './m4.js';
import { Mesh, SLOT as S, MAT as T, hull, ringVerts, ringFaces } from './shapes.js';

export const P = 14, SW = 2.5, BW = 4.5, SEED = 1928;
export const band = (g) => { const a = Math.floor((g + SW) / P), r = g - a * P; return r < SW ? 2 * a : 2 * a + 1; };
export const mid = (i) => (i >> 1) * P + (i & 1 ? P / 2 : 0);
export const half = (i) => (i & 1 ? BW : SW);
export const isStreet = (i, j, k) => (i & 1) + (j & 1) + (k & 1) < 2;
export const isGarden = (i, j, k) => !!(i & j & k & 1);

// ---------- the places on the walk ----------
export const AT = {
  corner: [0, 0, 0],
  causeway: [0, 28, 0],            // runs along x for ever, at z = 28, w = 0
  stones: [0, 45, 14],             // the first stone; four more, 2 m apart, going north
  shop: [0, 98, 14],
  ring: [42, 98, 14], ringR: 7, ringr: 1.85,
  angle: [56, 126, 14],
  gate: [63, 147, 28], nursery: [63, 147, 35],
  sleeper: [56, 196, 56], plaza: 27,
};
const dist = (g, c) => Math.hypot(g[0] - c[0], g[1] - c[1], g[2] - c[2]);

// Johansen's corner: two straight walls. Their edge runs mostly ana, leaning 15 degrees west.
const B = 15 * Math.PI / 180, TANH = 0.36;
export const WEDGE = (() => {
  const e = [-Math.sin(B), 0, Math.cos(B)], m = [Math.cos(B), 0, Math.sin(B)], apex = [0, -1.9, 0], D = 3.4, L = 3.2;
  const V = []; for (const s of [-L, L]) { V.push(apex.map((v, i) => v + e[i] * s)); for (const q of [-1, 1]) V.push(apex.map((v, i) => v + e[i] * s + m[i] * q * D * TANH + (i === 1 ? D : 0))); }
  const h = hull(V), k = Math.hypot(1, TANH); // the two faces that meet at the corner, by their outward normals
  return { V, F: h.F, planes: h.planes, apex, n: [-1, 1].map((q) => [m[0] * q / k, -TANH / k, m[2] * q / k]) };
})();
/** the corner's angle as your slice shows it, from its two walls and which way your slice faces */
export function wedgeAngle(a) {
  const [p, q] = WEDGE.n.map((n) => { const k = dot3(n, a); return norm3(n.map((v, i) => v - k * a[i])); });
  return Math.PI - Math.acos(clamp(dot3(p, q), -1, 1));
}

// the tentacle: one arm lying in the street, winding ana and kata as it goes north
export const ARM = (() => {
  const pts = []; const [x, z, w] = AT.stones; let s = -0.9, acc = 0; const f = (s) => [z + s, w + 1.75 * Math.sin(Math.PI * s / 2) * (1 - 0.02 * s)];
  while (s < 9.0) { const p = f(s), t = clamp((s + 0.9) / 9.9, 0, 1); pts.push({ g: [x, p[0], p[1]], r: 0.62 - 0.34 * t, t }); const ds = 0.004; let l = 0, q = p; while (l < 0.2 * (1 - 0.4 * t)) { s += ds; const n = f(s); l += Math.hypot(n[0] - q[0], n[1] - q[1]); q = n; } acc++; }
  return pts;
})();

// ---------- the kinds of block ----------
const PAL = ([wall, roof, trim, door, wall2, roof2]) => [wall, roof, trim, door, wall2, roof2, '#3f6b5e', '#7f8f86'];
export const PALETTES = [
  ['#f2b49c', '#2b6a6c', '#fff1d8', '#7d2f3a', '#f6d08a', '#8a3b44'], ['#f3cf82', '#8f3f3a', '#fff4dd', '#2f5d62', '#a7d6b6', '#35596e'],
  ['#a5d3b4', '#a8483c', '#fbf0d6', '#6b3454', '#f1b7a6', '#3d5f4a'], ['#e98a63', '#31485f', '#ffeccb', '#39544a', '#f4e0b8', '#7a3341'],
  ['#9fc9d6', '#7c3a4c', '#fff3dc', '#a5492f', '#f0a58f', '#2e5a5e'], ['#f3e3c2', '#c2553c', '#ffffff', '#28585c', '#e9a07b', '#465a7d'],
  ['#d8687a', '#2d5560', '#ffeed2', '#3c3558', '#f2c98d', '#5f3246'], ['#c3b4d6', '#3b5a55', '#fff1d8', '#9d4632', '#f5d7a1', '#83404a'],
].map(PAL);
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
const CORAL = ['#ff8f7a', '#ffb35c', '#f26d8d', '#ffd97a', '#8fe0c0', '#c79bf0'].map(rgb), KELP = ['#5f9c5a', '#7fb24f', '#3f8f74', '#a8b84e'].map(rgb), LAMP = [1.0, 0.78, 0.42], BRASS = rgb('#d9a44e'), INK = rgb('#20303a');

class Proto {
  constructor(kind, seed) { this.kind = kind; this.m = new Mesh(); this.e = []; this.col = []; this.rnd = rng(seed); this.near = null; this.h = 0; }
  r(a = 0, b = 1) { return a + (b - a) * this.rnd(); }
  pick(l) { return l[Math.floor(this.rnd() * l.length)]; }
  /** a rounded thing: centre [a, y, b, c], radii in the same order, a colour or a palette slot */
  blob(c, r, col, o = {}) { this.e.push({ c, r: typeof r === 'number' ? [r, r, r, r] : r, col, em: 0, type: 0, sway: 0, ...o }); this.h = Math.max(this.h, c[1] + (r[1] ?? r)); }
  solid(c, h, H) { this.col.push({ k: 0, c, h, H }); }
  detail() { this.near ??= this.m.n; }            // everything after this is only drawn close to
  house(o) {
    const { c, h, y0 = 0.14, H } = o, m = this.m, W = o.w ?? S.wall, R = o.rf ?? S.roof, id = Math.floor(this.r(0, 4096));
    const top = y0 + H, kind = o.roof ?? this.pick(['hip', 'hip', 'gable', 'gable', 'flat', 'witch']);
    m.box(c, h, y0, c, h, top, W, T.plain, { id, top: kind === 'flat', topSlot: S.pave });
    const e = h.map((v) => v + 0.22), rh = o.rh ?? Math.min(h[0], h[1]) * this.r(0.8, 1.25);
    if (kind === 'flat') { m.box(c, e, top, c, e, top + 0.18, S.trim, T.plain, { id }); }
    else {
      const long = h[0] > h[1] ? 0 : 1, t = e.map((v) => v * 0.04 + 0.01);
      if (kind === 'gable') { t[long] = e[long]; t[2] = e[2] * 0.9; }
      if (kind === 'hip') { t[long] = e[long] * 0.45; t[2] = e[2] * 0.45; }
      m.slab(c, e, top - 0.02, -1, S.trim, T.plain, id);
      if (kind === 'witch') { const q = e.map((v) => v * 0.45); m.box(c, e, top - 0.02, c, q, top + rh * 0.55, R, T.scales, { id, top: false }); const off = [c[0] + this.r(-0.25, 0.25), c[1] + this.r(-0.25, 0.25), c[2]]; m.box(c, q, top + rh * 0.55, off, t, top + rh * 2.3, R, T.scales, { id }); this.h = Math.max(this.h, top + rh * 2.3); }
      else m.box(c, e, top - 0.02, c, t, top + rh, R, T.scales, { id });
    }
    this.h = Math.max(this.h, top + rh);
    if (o.solid !== false) this.solid(c, h, top + rh * 0.5);
    this.later ??= []; this.later.push(() => this.trimHouse(o, id, kind, top, rh));
  }
  trimHouse(o, id, kind, top, rh) {
    const { c, h, y0 = 0.14, H, door, shop } = o, m = this.m, floors = Math.max(1, Math.round(H / 2.2)), fh = H / floors;
    const faces = [[[1, 0, 0], h[1], h[0]], [[-1, 0, 0], h[1], h[0]], [[0, 1, 0], h[0], h[1]], [[0, -1, 0], h[0], h[1]], [[0, 0, 1], h[0], h[2]], [[0, 0, -1], h[0], h[2]]];
    faces.forEach(([n, wide, off], fi) => {
      if (o.skip?.includes(fi)) return;
      const ca = fi > 3, cols = ca ? 1 : wide > 2.4 ? 3 : wide > 1.25 ? 2 : 1, hv = ca ? Math.min(h[1], 0.9) : h[2] * 0.52, hu = Math.min(0.42, wide / cols * 0.42);
      for (let f = 0; f < floors; f++) for (let q = 0; q < cols; q++) {
        const u = cols === 1 ? 0 : (q / (cols - 1) - 0.5) * 2 * (wide - hu - 0.34), at = c.map((v, i) => v + n[i] * off);
        const t = n[0] ? 1 : 0; at[t] += u; const y = y0 + f * fh + fh * 0.56, w = (id + fi * 37 + f * 11 + q * 5) % 4096;
        if (f === 0 && fi === door && q === (cols >> 1)) {
          m.patch(at, y0 + 0.92, n, 0.52, 0.94, hv, 0.03, S.trim, T.plain, w); m.patch(at, y0 + 0.84, n, 0.4, 0.84, hv * 0.9, 0.06, S.door, T.plain, w);
          const s = at.map((v, i) => v + n[i] * 0.16); this.blob([s[0], y0 + 2.12, s[1], s[2]], [0.13, 0.15, 0.13, h[2] * 0.6], LAMP, { em: 1, type: 2 });
          this.blob([s[0] + n[0] * 0.2, y0, s[1] + n[1] * 0.2, s[2]], [0.62, 0.13, 0.62, h[2] * 0.6], S.pave);
          this.blob([at[0] + n[0] * 0.08 + (t ? 0 : 0.27), y0 + 0.86, at[1] + n[1] * 0.08 + (t ? 0.27 : 0), at[2]], [0.05, 0.05, 0.05, h[2] * 0.5], BRASS); continue;
        }
        if (shop && f === 0 && !ca) { if (q) continue; const g = c.map((v, i) => v + n[i] * off); if (fi !== door) { m.patch(g, y0 + 1.15, n, wide * 0.74, 0.72, h[2] * 0.7, 0.03, S.trim, T.plain, w); m.patch(g, y0 + 1.15, n, wide * 0.68, 0.64, h[2] * 0.66, 0.06, S.trim, T.window, 1); } continue; }
        m.patch(at, y, n, hu + 0.09, fh * 0.27 + 0.09, hv + 0.07, 0.03, S.trim, T.plain, w); m.patch(at, y, n, hu, fh * 0.27, hv, 0.06, S.trim, T.window, w);
        if (f && this.rnd() < 0.3) { const s = at.map((v, i) => v + n[i] * 0.16); for (const d of [-0.22, 0.05, 0.28]) this.blob([s[0] + (t ? 0 : d), y - fh * 0.27 - 0.06, s[1] + (t ? d : 0), s[2]], [0.15, 0.13, 0.15, hv], this.pick(CORAL), { type: 3 }); }
      }
      if (shop && !ca) { const g = c.map((v, i) => v + n[i] * off), q = c.map((v, i) => v + n[i] * (off + 0.45)), hh = n[0] ? [0.45, wide * 0.95, h[2] * 0.9] : [wide * 0.95, 0.45, h[2] * 0.9], up = hh.map((v, i) => (n[i] ? 0.05 : v)), g2 = g.map((v, i) => v + n[i] * 0.05); m.box(q, hh, y0 + 2.02, g2, up, y0 + 2.62, S.roof2, T.stripe, { id: 0, bottom: true }); }
    });
    if (kind !== 'flat' && kind !== 'witch' && this.rnd() < 0.7) { // a chimney (it lets out bubbles)
      const q = [c[0] + h[0] * this.r(-0.5, 0.5), c[1] + h[1] * this.r(-0.5, 0.5), c[2]], hh = [0.17, 0.17, 0.4]; m.box(q, hh, top, q, hh, top + rh + 0.35, S.wall2, T.plain, { id }); (this.pipes ??= []).push([q[0], top + rh + 0.4, q[1], q[2]]);
    }
    if (kind === 'witch') this.blob([c[0], top + rh * 2.3, c[1], c[2]], [0.13, 0.13, 0.13, 0.3], BRASS, { em: 0.25, type: 2 });
  }
  end() { this.detail(); for (const f of this.later ?? []) f(); delete this.later; this.n = this.m.n; return this; }
  kelp(g, H, y0 = 0.1) { // a stalk that wanders in all three ground directions as it climbs
    const col = this.pick(KELP), p = [...g], v = [0, 0, 0]; let y = y0; const ph = this.r(0, 6.28);
    for (let i = 0; y < H; i++) {
      this.blob([p[0], y, p[1], p[2]], [0.07, 0.24, 0.07, 0.16], col, { sway: 0.045, type: 3 });
      if (i % 2) { const t = i * 1.1 + ph; this.blob([p[0] + Math.cos(t) * 0.24, y + 0.1, p[1] + Math.sin(t) * 0.24, p[2] + Math.sin(t * 1.7) * 0.2], [0.24, 0.075, 0.2, 0.3], col, { sway: 0.045, type: 3 }); }
      for (let k = 0; k < 3; k++) { v[k] = v[k] * 0.8 + this.r(-0.05, 0.05); p[k] += v[k]; } y += 0.34;
    }
  }
  coral(g, s, y0 = 0.1) { const col = this.pick(CORAL), n = 5 + Math.floor(this.r(0, 4)); for (let i = 0; i < n; i++) { const t = i / n * 6.283 + this.r(0, 1), q = i ? this.r(0.25, 0.5) * s : 0, h = s * this.r(0.3, 0.85) * (i ? 0.7 : 1.1); this.blob([g[0] + Math.cos(t) * q, y0 + h * 0.6, g[1] + Math.sin(t) * q, g[2] + this.r(-0.3, 0.3) * s], [0.13 * s, h * 0.7, 0.13 * s, 0.24 * s], col, { type: 3 }); this.blob([g[0] + Math.cos(t) * q, y0 + h * 1.25, g[1] + Math.sin(t) * q, g[2]], [0.2 * s, 0.18 * s, 0.2 * s, 0.3 * s], col, { type: 1 }); } }
  tree(g, s, y0 = 0.1) { const col = this.pick(CORAL); this.solid(g, [0.2, 0.2, 0.3], 2 * s); for (let i = 0; i < 4; i++) this.blob([g[0], y0 + i * 0.42 * s, g[1], g[2]], [0.17 * s, 0.36 * s, 0.17 * s, 0.3 * s], rgb('#6b4a50')); for (let i = 0; i < 8; i++) { const t = i * 2.4, q = i ? 0.62 * s : 0; this.blob([g[0] + Math.cos(t) * q, y0 + s * (1.9 + (i % 3) * 0.32), g[1] + Math.sin(t) * q, g[2] + Math.sin(t * 2.1) * 0.6 * s], [0.62 * s, 0.5 * s, 0.62 * s, 0.7 * s], col, { type: 3, sway: 0.006 }); } }
  table(g, y0 = 0.14) { const c = this.pick(CORAL); this.blob([g[0], y0 + 0.62, g[1], g[2]], [0.48, 0.05, 0.48, 0.9], [1, 0.95, 0.86]); this.blob([g[0], y0 + 0.3, g[1], g[2]], [0.06, 0.34, 0.06, 0.4], INK); for (const [a, b] of [[0.75, 0], [-0.7, 0.2], [0.05, -0.75]]) this.blob([g[0] + a, y0 + 0.24, g[1] + b, g[2]], [0.2, 0.22, 0.2, 0.7], c); }
  string(p, q, y, n = 9) { for (let i = 0; i <= n; i++) { const t = i / n, s = Math.sin(t * Math.PI); this.blob([p[0] + (q[0] - p[0]) * t, y - s * 0.6, p[1] + (q[1] - p[1]) * t, 0], [0.09, 0.11, 0.09, 1.9], i % 2 ? LAMP : [1, 0.55, 0.45], { em: 0.9, type: 2 }); } }
  plinth(h = [BW, BW, SW], mat = T.pave, slot = S.pave) { this.m.box([0, 0, 0], h, 0, [0, 0, 0], h, 0.14, slot, mat); }
}

const KINDS = {
  terrace(p) { p.plinth(); for (const s of [-1, 1]) { let a = -BW + 0.35; for (let i = 0; i < 3; i++) { const w = i < 2 ? p.r(1.15, 1.55) : (BW - 0.35 - a) / 2; p.house({ c: [a + w, s * 2.65, 0], h: [w - 0.04, p.r(1.35, 1.6), p.r(1.5, 2.2)], H: p.r(2.3, 6.4), door: s > 0 ? 2 : 3, skip: [...(i ? [1] : []), ...(i < 2 ? [0] : [])], w: p.pick([S.wall, S.wall2, S.trim]), rf: p.pick([S.roof, S.roof2]) }); a += 2 * w; } } p.string([-4, 0], [4, 0], 3.4); p.table([p.r(-3, -1), 0, 0]); p.table([p.r(1, 3), 0, 0]); },
  court(p) { p.plinth(); for (const a of [-1, 1]) for (const b of [-1, 1]) { const h = [p.r(1.35, 1.7), p.r(1.35, 1.7), p.r(1.4, 2.2)]; p.house({ c: [a * 2.65, b * 2.65, 0], h, H: p.r(2.2, 5.2), door: a > 0 ? 0 : 1, w: p.pick([S.wall, S.wall2]), rf: p.pick([S.roof, S.roof2]) }); } p.tree([0, 0, 0], p.r(0.9, 1.35)); },
  manor(p) { p.plinth(); const H = p.r(3.2, 4.8), h = [p.r(3.1, 3.8), p.r(2.6, 3.6), 2.1]; p.house({ c: [0, 0, 0], h, H, roof: 'flat', door: 3, shop: p.rnd() < 0.4 }); const q = h.map((v, i) => v * (i < 2 ? 0.62 : 0.8)); p.house({ c: [p.r(-0.8, 0.8), p.r(-0.5, 0.5), 0], h: q, y0: 0.32 + H, H: p.r(2.1, 3.4), w: S.wall2, solid: false }); p.house({ c: [p.pick([-1, 1]) * (h[0] - 0.3), p.pick([-1, 1]) * (h[1] - 0.3), 0], h: [0.95, 0.95, 1.6], H: H + p.r(2.5, 4), roof: 'witch', w: S.trim }); },
  domes(p) { p.plinth(); for (const [a, b, r] of [[-1.7, -1.6, p.r(2, 2.5)], [2.1, 1.5, p.r(1.7, 2.2)], [2.2, -2.5, p.r(1.1, 1.5)], [-2.6, 2.4, p.r(1.2, 1.6)]]) { const y = r * p.r(1.0, 1.5), slot = p.pick([S.wall, S.wall2, S.trim]); p.blob([a, 0.1, b, 0], [r, y, r, 2.3], slot, { type: 6, big: 1 }); p.col.push({ k: 1, c: [a, b, 0], h: [r, r, 2.3], H: y }); const t = p.r(0, 6.28); for (let i = 0; i < 5; i++) { const u = t + i * 1.257, k = 0.93; p.blob([a + Math.cos(u) * r * k, 0.1 + y * 0.42, b + Math.sin(u) * r * k, 0], [0.27, 0.27, 0.27, 1.1], S.trim); p.blob([a + Math.cos(u) * r * (k + 0.05), 0.1 + y * 0.42, b + Math.sin(u) * r * (k + 0.05), 0], [0.21, 0.21, 0.21, 1.05], LAMP, { em: 0.85, type: 2 }); } p.blob([a, y + 0.16, b, 0], [0.16, 0.24, 0.16, 0.6], BRASS); } p.coral([0.2, -0.2, 0], 1); },
  cafe(p) { p.plinth(); p.house({ c: [-2.4, 0, 0], h: [1.8, 3.6, 2.1], H: p.r(2.6, 4.8), door: 0, shop: true, w: p.pick([S.wall, S.wall2]) }); for (const b of [-2.8, 0, 2.8]) { p.table([p.r(1.6, 2.2), b, 0]); p.table([p.r(3.1, 3.6), b + 1.2, 0]); } p.string([-0.6, -3.8], [4.2, -3.8], 3.6); p.string([-0.6, 0], [4.2, 0], 3.7); p.string([-0.6, 3.8], [4.2, 3.8], 3.6); p.kelp([4, -4, 0], 3); p.kelp([4, 4, 0], 3.4); },
  green(p) { p.plinth(undefined, T.pave, S.stone); for (let i = 0; i < 5; i++) p.kelp([p.r(-4, 4), p.r(-4, 4), p.r(-1, 1)], p.r(2.5, 6)); for (let i = 0; i < 4; i++) p.coral([p.r(-3.8, 3.8), p.r(-3.8, 3.8), p.r(-0.6, 0.6)], p.r(0.7, 1.4)); p.tree([p.r(-2, 2), p.r(-2, 2), 0], p.r(1, 1.6)); },
  gate(p) { p.plinth(undefined, T.pave, S.stone); for (const s of [-1, 1]) { for (let i = 0; i < 4; i++) p.coral([s * 3.7, -3.6 + i * 2.4, 0], 1.2); p.kelp([s * 2.6, -4.1, 0], 4.2); p.kelp([s * 4.1, 4, 0], 5); } p.string([-3.4, -4], [3.4, -4], 3.9, 11); },
  lighthouse(p) { p.plinth(); const c = [0, 0, 0]; let y = 0.14, r = 2.1; for (let i = 0; i < 4; i++) { const h = p.r(2.4, 3.1), q = r * 0.84, sl = i % 2 ? S.trim : S.door; p.m.box(c, [r, r, 2.2], y, c, [q, q, 2], y + h, sl, T.plain, { id: i }); y += h; r = q; } p.solid(c, [2.1, 2.1, 2.2], y); p.m.box(c, [r + 0.4, r + 0.4, 2.1], y, c, [r + 0.4, r + 0.4, 2.1], y + 0.2, S.trim, T.plain); p.blob([0, y + 1, 0, 0], [0.8, 0.85, 0.8, 1.6], LAMP, { em: 1.2, type: 2, big: 1 }); p.m.box(c, [r + 0.2, r + 0.2, 2], y + 1.8, c, [0.05, 0.05, 0.3], y + 3.2, S.roof, T.scales, { bottom: true }); p.h = y + 3.2; for (const [a, b] of [[-3.3, -3.3], [3.3, 3.2], [3.4, -3.2]]) p.coral([a, b, 0], 1); },
  monolith(p) { // the old town: cyclopean, and too big for anybody. The new town grows on it.
    p.plinth([BW, BW, SW], T.stone, S.stone); const V = [], tall = p.tall ?? p.r(13, 27);
    for (let i = 0; i < 11; i++) { const d = norm3([p.r(-1, 1), p.r(-1, 1), p.r(-1, 1)]); V.push([d[0] * 4.3, d[1] * 4.3, d[2] * 3.4].map((v, k) => clamp(v * p.r(0.85, 1.15), k < 2 ? -4.3 : -2.45, k < 2 ? 4.3 : 2.45))); }
    const h = hull(V); p.hull = h; let y = 0.1, s = 1, o = [0, 0, 0]; const lean = [p.r(-1, 1), p.r(-1, 1), p.r(-0.4, 0.4)], stages = []; const n = 3;
    for (let i = 0; i < n; i++) { const y1 = y + tall / n * (i === 0 ? 0.8 : 1.1), s1 = s * p.r(0.68, 0.9), o1 = o.map((v, k) => v + lean[k] * p.r(0.2, 1.1)); const at = (s, o) => V.map((v) => v.map((e, k) => e * s + o[k])); p.m.loft(at(s, o), y, at(s1, o1), y1, h.F, S.stone, T.stone, { id: i }); const s2 = i < n - 1 ? s1 * p.r(0.84, 1) : s1; p.m.lid(at(s1, o1), h.F, y1, 1, S.stone, T.stone); stages.push([y, y1, s, s1, o, o1]); y = y1; s = s2; o = o1; }
    p.h = y; p.col.push({ k: 2, planes: h.planes, H: y, c: [0, 0, 0] });
    const reach = (d, yy) => { const st = stages.find((q) => yy <= q[1]) ?? stages[n - 1], t = (yy - st[0]) / (st[1] - st[0]), sc = st[2] + (st[3] - st[2]) * t, off = st[4].map((v, k) => v + (st[5][k] - v) * t); let r = 1e9; for (const [a, b, c, e] of h.planes) { const q = a * d[0] + b * d[1] + c * d[2]; if (q > 1e-6) r = Math.min(r, e * sc / q); } return off.map((v, k) => v + d[k] * r); };
    const dirs = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], norm3([1, 1, 0]), norm3([-1, 1, 0]), norm3([1, -1, 0]), norm3([-1, -1, 0])]; let yy = p.r(2.6, 4);
    for (let i = 0; yy < tall - 4 && i < 9; i++) { const di = Math.floor(p.r(0, 8)), d = dirs[di], g = reach(d, yy), H = p.r(1.7, 2.6), hh = [p.r(0.8, 1.25), p.r(0.8, 1.25), p.r(1.1, 1.9)], c = [g[0] + d[0] * 0.25, g[1] + d[1] * 0.25, 0]; p.house({ c, h: hh, y0: yy, H, solid: false, w: p.pick([S.wall, S.wall2, S.trim, S.wall]), rf: p.pick([S.roof, S.roof2]), roof: p.pick(['hip', 'gable', 'witch', 'hip']) }); p.m.box([c[0] - d[0] * 0.8, c[1] - d[1] * 0.8, 0], [0.1, 0.1, 0.2], yy - 1.2, c, hh, yy, S.door, T.plain, { top: false }); yy += p.r(1.4, 3.6); }
    if (p.rnd() < 0.7) { const at = o.map((v) => v); p.house({ c: [at[0], at[1], 0], h: [1.1, 1.1, 1.2], y0: y, H: 1.9, roof: 'witch', solid: false }); }
    for (let i = 0; i < 3; i++) p.coral([p.r(-4, 4), p.pick([-4, 4]), 0], p.r(0.7, 1.2));
  },
  garden(p) { p.plinth([BW, BW, BW], T.pave, S.stone); for (let i = 0; i < 9; i++) p.kelp([p.r(-4, 4), p.r(-4, 4), p.r(-4, 4)], p.r(2.5, 6.5)); for (let i = 0; i < 7; i++) p.coral([p.r(-4, 4), p.r(-4, 4), p.r(-4, 4)], p.r(0.8, 1.5)); for (let i = 0; i < 2; i++) p.tree([p.r(-3, 3), p.r(-3, 3), p.r(-3, 3)], p.r(1, 1.6)); p.table([0, 0, 0]); },
  nursery(p) { p.plinth([BW, BW, BW], T.pave, S.stone); for (const a of [-1, 1]) for (const b of [-1, 1]) for (const c of [-1, 0, 1]) { p.kelp([a * 3.9, b * 3.9, c * 3], p.r(3, 5)); if (c) p.coral([a * 3, b * 3.4, c * 3.2], 1.1); } p.blob([0, 0.2, 0, 0], [1.0, 0.75, 1.0, 1.0], rgb('#4c7a6c'), { type: 3 }); p.col.push({ k: 1, c: [0, 0, 0], h: [1.1, 1.1, 1.1], H: 2 }); },
  causeway(p) { const c = [0, 0, 0], h = [P / 2 + 0.01, 2.5, 2.5], q = [P / 2 + 0.01, 2.2, 2.2]; p.m.box(c, h, 0, c, q, 5.6, S.stone, T.stone); p.m.box(c, [P / 2 + 0.01, 2.7, 2.7], 5.6, c, [P / 2 + 0.01, 2.7, 2.7], 6.2, S.stone, T.stone, { bottom: true, topSlot: S.pave, topMat: T.pave }); for (const s of [-1, 1]) for (const a of [-4.6, 0, 4.6]) p.m.patch([a, s * 2.36, 0], 2.2, [0, s, 0], 1.35, 1.9, 1.6, 0.05, S.door, T.glyph, 7); p.h = 6.2; p.near = p.m.n; },
  ring(p) {
    const { ringR: R, ringr: r } = AT, F = ringFaces(), nt = 8, nr = 28, cen = (f) => { const i = Math.floor(f[0] / nt), j = Math.floor(f[2] / nt), t = ((Math.abs(i - j) > 1 ? nr - 0.5 : (i + j) / 2)) / nr * 2 * Math.PI; return [0, R * Math.cos(t), R * Math.sin(t)]; };
    let y = 0, k = 1; for (const [y1, k1, sl, mt] of [[0.5, 1, S.stone, T.stone], [6.6, 0.94, S.wall, T.plain], [6.9, 1.12, S.trim, T.plain], [9.6, 0.06, S.roof, T.scales]]) { p.m.loft(ringVerts(R, r, k), y, ringVerts(R, r, k1), y1, F, sl, mt, { centre: cen }); y = y1; k = k1; }
    p.h = 9.6; p.near = p.m.n; // windows look out and in, all the way round
    for (let i = 0; i < nr; i += 2) { const t = (i + 0.5) / nr * 2 * Math.PI; for (const s of [-1, 1]) for (const yy of [2.1, 4.6]) { const n = [0, s * Math.cos(t), s * Math.sin(t)], q = R + s * (r * (0.955)), c = [0, q * Math.cos(t), q * Math.sin(t)]; const id = i * 9 + yy | 0; if (i % 14 === 0 && yy < 3 && s < 0) { p.m.patch(c, 1.35, n, 0.62, 1.05, 0.62, 0.04, S.trim, T.plain, id); p.m.patch(c, 1.25, n, 0.48, 0.95, 0.48, 0.08, S.door, T.plain, id); } else { p.m.patch(c, yy, n, 0.5, 0.62, 0.5, 0.04, S.trim, T.plain, id); p.m.patch(c, yy, n, 0.4, 0.52, 0.4, 0.08, S.trim, T.window, id); } } for (const s of [-1, 1]) { const c = [s * r * 0.955, R * Math.cos(t), R * Math.sin(t)]; p.m.patch(c, 3.3, [s, 0, 0], 0.55, 0.62, 0.55, 0.04, S.trim, T.plain, i); p.m.patch(c, 3.3, [s, 0, 0], 0.45, 0.52, 0.45, 0.08, S.trim, T.window, i * 3 + 1); } }
    p.col.push({ k: 3, R, r, H: 8, c: [0, 0, 0] });
  },
  wedge(p) { const V = WEDGE.V, F = WEDGE.F, big = V.map((v) => [v[0] * 1.06, v[1] * 1.03, v[2] * 1.02]); p.m.loft(V, 0, V, 7.4, F, S.stone, T.stone); p.m.loft(big, 7.4, big, 7.9, F, S.trim, T.plain); p.m.lid(big, F, 7.9, 1, S.trim, T.plain); p.m.lid(big, F, 7.4, -1, S.trim, T.plain); p.near = p.m.n; p.h = 7.9; p.col.push({ k: 2, planes: WEDGE.planes, H: 7.9, c: [0, 0, 0] }); },
  shop(p) { p.plinth(); p.house({ c: [0.2, 0.2, 0], h: [3.4, 3.4, 2.1], H: 3, door: 3, shop: true, roof: 'flat', w: S.wall2 }); p.house({ c: [0.2, 0.2, 0], h: [2.5, 2.5, 1.9], y0: 3.32, H: 2.3, roof: 'hip', solid: false }); p.string([-4, -4.2], [4, -4.2], 3.5, 11); p.string([-4.2, -4], [-4.2, 4], 3.5, 11); p.coral([-4, -4, 0], 0.8); },
  hut(p) { p.house({ c: [0, 0, 0], h: [0.95, 0.85, 1.0], y0: 0, H: 1.9, door: 3, roof: 'witch' }); p.m.box([0, 0, 0], [0.3, 0.3, 0.4], -1.5, [0, 0, 0], [0.95, 0.85, 1], 0, S.door, T.plain, { top: false }); },
  hut2(p) { p.house({ c: [0, 0, 0], h: [1.3, 0.9, 1.2], y0: 0, H: 3.1, door: 3, roof: 'gable', w: S.wall2, rf: S.roof2 }); p.m.box([0, 0, 0], [0.3, 0.3, 0.4], -1.8, [0, 0, 0], [1.3, 0.9, 1.2], 0, S.door, T.plain, { top: false }); },
};

export const PROTOS = [], BY = {};
function make(kind, n, tweak) { for (let i = 0; i < n; i++) { const p = new Proto(kind, SEED * 31 + PROTOS.length * 977 + 5); tweak?.(p, i); KINDS[kind](p); p.end(); p.id = PROTOS.length; PROTOS.push(p); (BY[kind] ??= []).push(p); } }
export function buildProtos() {
  if (PROTOS.length) return PROTOS;
  make('terrace', 8); make('court', 6); make('manor', 5); make('domes', 4); make('cafe', 4); make('green', 4); make('lighthouse', 2);
  make('monolith', 9, (p, i) => { if (i > 6) p.tall = 34 + i; }); make('garden', 4); for (const k of ['nursery', 'gate', 'causeway', 'ring', 'wedge', 'shop', 'hut', 'hut2']) make(k, 1);
  // the plan is a cut at knee height, so each kind keeps the pieces that reach there at the front of its list
  for (const p of PROTOS) { const t = p.m.t, lo = [], hi = [], near = p.near ?? p.m.n; for (let i = 0; i < near; i++) { let a = 9, b = -9; for (let v = 0; v < 4; v++) { const y = t[i * 24 + v * 4 + 1]; a = Math.min(a, y); b = Math.max(b, y); } (a < 0.6 && b > 0.5 ? lo : hi).push(i); } const src = t.slice(0, near * 24); let o = 0; for (const i of [...lo, ...hi]) for (let q = 0; q < 24; q++) t[o++] = src[i * 24 + q]; p.near = near; p.low = lo.length;
    p.ext = [0, 2, 3].map((q) => { let m = 0; for (let i = 0; i < p.m.n; i++) for (let v = 0; v < 4; v++) m = Math.max(m, Math.abs(t[i * 24 + v * 4 + q])); for (const e of p.e) m = Math.max(m, Math.abs(e.c[q]) + e.r[q]); return m; }); }
  return PROTOS;
}
const WEIGHTS = [['terrace', 24], ['court', 20], ['manor', 14], ['domes', 11], ['cafe', 11], ['green', 9], ['lighthouse', 3], ['monolith', 13]];

// ---------- which block stands where ----------
const cache = new Map();
const cleared = (i, j, k) => { const c = [mid(i), mid(j), mid(k)], h = [half(i), half(j), half(k)], s = AT.sleeper; return Math.hypot(...c.map((v, q) => Math.max(0, Math.abs(v - s[q]) - h[q]))) < AT.plaza; };
export const lampAt = (a, b, c) => !(b === 2 && c === 0) && !(a === 4 && b === 9 && c === 1) && dist([a * P, b * P, c * P], AT.sleeper) > AT.plaza + 1;
export function block(i, j, k) {
  if (isStreet(i, j, k)) return null;
  const key = i + ',' + j + ',' + k; let b = cache.get(key); if (b !== undefined) return b;
  b = null; const h = hash3(i, j, k, SEED), r = rng(h), O = [mid(i), 0, mid(j), mid(k)];
  if (!cleared(i, j, k)) {
    let p, M; const same = (g, e) => g.every((v, q) => Math.abs(v - e[q]) < 0.1), g = [O[0], O[2], O[3]];
    if (isGarden(i, j, k)) { p = same(g, AT.nursery) ? BY.nursery[0] : BY.garden[Math.floor(r() * BY.garden.length)]; M = [[0, 1], [1, 1], [2, 1]]; }
    else if (i === 6 && (j === 13 || j === 15) && (k === 1 || k === 3)) p = null; // the ring house needs the room
    else if (i === 0 && (j === 3 || j === 5) && (k === 1 || k === -1)) p = null; // nobody ever built on the way round the causeway
    else {
      const t = i & 1 ? (j & 1 ? 2 : 1) : 0, [u, v] = [0, 1, 2].filter((q) => q !== t), sg = () => (r() < 0.5 ? -1 : 1);
      M = r() < 0.5 ? [[u, sg()], [v, sg()], [t, sg()]] : [[v, sg()], [u, sg()], [t, sg()]];
      if (same(g, AT.gate)) { p = BY.gate[0]; M = [[0, 1], [1, 1], [2, 1]]; }
      else if (i === 1 && j === 15 && k === 2) { p = BY.shop[0]; M = [[0, 1], [1, 1], [2, 1]]; }
      else {
        const near = 1 - smooth(30, 75, dist(g, AT.sleeper)), W = WEIGHTS.map(([n, w]) => [n, n === 'monolith' ? w * (1 + 3 * near) : w]); let q = r() * W.reduce((s, e) => s + e[1], 0), kind = 'court'; for (const [n, w] of W) { if ((q -= w) < 0) { kind = n; break; } }
        const l = BY[kind], tall = kind === 'monolith' && near < 0.2 ? l.length - 2 : l.length; p = l[Math.floor(r() * tall)];
      }
    }
    if (p) b = { p, M, O, pal: Math.floor(r() * PALETTES.length), seed: h % 997, i, j, k, rad: Math.hypot(half(i), half(j), half(k)) + (p.kind === 'monolith' ? 2 : 0.3) };
  }
  cache.set(key, b); return b;
}
const ID = [[0, 1], [1, 1], [2, 1]];
/** the pieces that aren't blocks */
export function landmarks() {
  const s = AT.sleeper, L = [
    { p: BY.ring[0], M: ID, O: [AT.ring[0], 0, AT.ring[1], AT.ring[2]], pal: 0, seed: 11, rad: 9.5 },
    { p: BY.wedge[0], M: ID, O: [AT.angle[0], 0, AT.angle[1], AT.angle[2]], pal: 1, seed: 12, rad: 5.5 },
  ];
  // people live on the Sleeper: huts let into the top of his head
  const r = rng(77); for (let i = 0; i < 26; i++) {
    const ring = i < 15, t = i / (ring ? 15 : 11) * 6.283 + r() * 0.3, e = ring ? 0.5 + r() * 0.25 : 0.95 + r() * 0.2, plane = i % 3; // around, in each pair of ground directions
    const d = plane === 0 ? [Math.cos(t), Math.sin(t), 0] : plane === 1 ? [0, Math.sin(t), Math.cos(t)] : [Math.cos(t), 0, Math.sin(t)]; if (d[1] < -0.55) continue;
    const g = [s[0] + d[0] * 11 * Math.cos(e), s[1] + d[1] * 11 * Math.cos(e) + 1.5, s[2] + d[2] * 11 * Math.cos(e)], y = 7 + 12.5 * Math.sin(e) - 0.7;
    L.push({ p: r() < 0.6 ? BY.hut[0] : BY.hut2[0], M: ID, O: [g[0], y, g[1], g[2]], pal: Math.floor(r() * 8), seed: i + 40, rad: 2.4, up: true });
  }
  return L;
}

// ---------- walking into things ----------
function sdLocal(c, q) {
  const d = [q[0] - c.c[0], q[1] - c.c[1], q[2] - c.c[2]];
  if (c.k === 0) { const e = d.map((v, i) => Math.abs(v) - c.h[i]); return Math.hypot(...e.map((v) => Math.max(v, 0))) + Math.min(0, Math.max(...e)); }
  if (c.k === 1) { const l = Math.hypot(d[0] / c.h[0], d[1] / c.h[1], d[2] / c.h[2]); return (l - 1) * Math.min(...c.h); }
  if (c.k === 2) return Math.max(...c.planes.map((p) => dot3(p, d) - p[3]));
  return Math.hypot(d[0], Math.hypot(d[1], d[2]) - c.R) - c.r;
}
export const toLocal = (b, g) => { const o = [b.O[0], b.O[2], b.O[3]]; return b.M.map(([ax, s]) => s * (g[ax] - o[ax])); };
/** How far a ground point is from the nearest wall (negative inside), ignoring anything lower than y. */
export function sd(g, y = 0) {
  const I = g.map(band); let best = 4;
  for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (let c = -1; c < 2; c++) {
    const q = [I[0] + a, I[1] + b, I[2] + c]; if (isStreet(...q)) continue;
    if (q.some((v, e) => Math.abs(g[e] - mid(v)) - half(v) > 1.2)) continue;
    const B = block(...q); if (!B) continue; const l = toLocal(B, g); for (const e of B.p.col) if (e.H > y) best = Math.min(best, sdLocal(e, l));
  }
  if (y < 6.2) { const e = [Math.abs(g[1] - 28) - 2.5, Math.abs(g[2]) - 2.5]; best = Math.min(best, Math.hypot(Math.max(e[0], 0), Math.max(e[1], 0)) + Math.min(0, Math.max(...e))); }
  const rg = [g[0] - AT.ring[0], g[1] - AT.ring[1], g[2] - AT.ring[2]]; if (y < 8) best = Math.min(best, sdLocal(BY.ring[0].col[0], rg));
  const wg = [g[0] - AT.angle[0], g[1] - AT.angle[1], g[2] - AT.angle[2]]; if (y < 7.9 && len3(wg) < 8) best = Math.min(best, sdLocal(BY.wedge[0].col[0], wg));
  if (y < 0.9 && Math.abs(g[0] - AT.stones[0]) < 3 && g[1] > 42 && g[1] < 57) for (const p of ARM) best = Math.min(best, dist(g, p.g) - p.r * 0.92);
  const sg = [g[0] - AT.sleeper[0], g[1] - AT.sleeper[1], g[2] - AT.sleeper[2]]; best = Math.min(best, (Math.hypot(...sg) - 11) * 1);
  return best;
}
/** Height of the ground you stand on: blocks are one step up from the street. */
export function floorAt(g) { const I = g.map(band); return !isStreet(...I) && block(...I) ? 0.14 : 0; }

/** Every corner within n blocks' walk, by walking there. flat: never leaving the slice you start in. */
export function walkshed(from, n, flat = false) {
  const st = from.map((v) => Math.round(v / P)), seen = new Map([[st.join(), 0]]); let edge = [st];
  const open = (a, b) => { // straight along the street, or stepping round whatever stands in it, to either side
    const ax = [0, 1, 2].find((q) => a[q] !== b[q]), sides = [0, 1, 2].filter((q) => q !== ax && !(flat && q === 2));
    return sides.some((side) => [0, 1.6, -1.6].some((o) => { for (let t = 0; t <= 1; t += 0.05) { const g = a.map((v, q) => (v + (b[q] - v) * t) * P); g[side] += o * Math.min(1, Math.sin(t * Math.PI) * 4); if (sd(g) < 0.3) return false; } return true; }));
  };
  for (let d = 1; d <= n; d++) { const next = []; for (const a of edge) for (let q = 0; q < (flat ? 2 : 3); q++) for (const s of [-1, 1]) { const b = [...a]; b[q] += s; const k = b.join(); if (seen.has(k) || !open(a, b)) continue; seen.set(k, d); next.push(b); } edge = next; }
  return seen;
}
