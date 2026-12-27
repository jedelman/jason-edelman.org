// The builder's kit, shared by library.js (the Library and the slice's first places) and land.js (the rest of the
// world): the lattice's measure, a value noise, and the Builder that gathers geometry per material.
import * as THREE from 'three';
import { MeshBVH } from 'three-mesh-bvh';

export const CW = 24, CD = 18; // one lattice cell: 24 paces east to west, 18 north to south
export const COLS = 'ABCDEFGHIJKLMNOP';
export const cellX = (c) => (c - 8) * CW; // c: a column index (A = 0), fractional within the cell
export const cellZ = (r) => (r - 3.5) * CD; // r: a row index (row 1 = 0)

/** The parts of the export this slice reads: the lattice, places by id and glyph, and ways. */
export function readWorld(json) {
  const by = new Map();
  for (const [s, p, v] of json.facts) {
    if (!by.has(s)) by.set(s, {});
    by.get(s)[p] = v.node ?? v.str ?? v.num ?? v.bool;
  }
  const rows = [];
  for (let i = 1; i <= 8; i++) rows.push(by.get(`lattice/greenstone/row${i}`).row);
  const places = {}, ways = [];
  for (const [id, f] of by) {
    if (f.a === 'kind/place') places[id] = { id, name: f.name, glyphs: f.glyphs || '', cell: f.cell || '', level: f.level || '' };
    if (f.a === 'kind/way') ways.push({ id, from: f.from, to: f.to, needs: f.needs || null, opensWith: f.opensWith || null, needsKnowing: f.needsKnowing || null, free: f.free === 'status/yes' });
  }
  return { rows, places, ways };
}

export const cellOf = (cell) => ({ c: COLS.indexOf(cell[0]), r: Number(cell.slice(1)) - 1 });

export function noise(x, z) {
  const h = (i, j) => { let n = (i * 374761393 + j * 668265263) | 0; n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
  const xi = Math.floor(x), zi = Math.floor(z), xf = x - xi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf), v = zf * zf * (3 - 2 * zf);
  const a = h(xi, zi), b = h(xi + 1, zi), c = h(xi, zi + 1), d = h(xi + 1, zi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
export const sm = (t) => { const c = Math.min(1, Math.max(0, t)); return c * c * (3 - 2 * c); };

// Geometry is gathered per material in world space, with world-space UVs (one texture repeat per TEX paces, so
// nothing stretches) and vertex colours. Solid triangles also go to the collider.
export class Builder {
  constructor() { this.parts = new Map(); this.solid = []; }
  part(mat) {
    if (!this.parts.has(mat)) this.parts.set(mat, { pos: [], nrm: [], uv: [], col: [] });
    return this.parts.get(mat);
  }
  tri(mat, a, b, c, col, solid = true, tex = 2) {
    const p = this.part(mat);
    const n = new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3().subVectors(c, a)).normalize();
    const ax = Math.abs(n.x), ay = Math.abs(n.y), az = Math.abs(n.z);
    for (const [v, k] of [[a, 0], [b, 1], [c, 2]]) {
      p.pos.push(v.x, v.y, v.z);
      p.nrm.push(n.x, n.y, n.z);
      if (ay >= ax && ay >= az) p.uv.push(v.x / tex, v.z / tex);
      else if (ax >= az) p.uv.push(v.z / tex, v.y / tex);
      else p.uv.push(v.x / tex, v.y / tex);
      const cc = Array.isArray(col) ? col[k] : col;
      p.col.push(cc.r, cc.g, cc.b);
    }
    if (solid) this.solid.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
  }
  // a, b, c, d counter-clockwise seen from the front.
  quad(mat, a, b, c, d, col, solid = true, tex = 2) {
    const cs = Array.isArray(col) ? col : [col, col, col, col];
    this.tri(mat, a, b, c, [cs[0], cs[1], cs[2]], solid, tex);
    this.tri(mat, a, c, d, [cs[0], cs[2], cs[3]], solid, tex);
  }
  // A box centred at (x, y0 + h/2, z), turned ry about its vertical axis. Bottoms darken: baked contact shade.
  box(mat, x, y0, z, w, h, d, col, { ry = 0, solid = true, bottom = false, tex = 2, shade = 0.72 } = {}) {
    const c = Math.cos(ry), s = Math.sin(ry);
    const P = (dx, y, dz) => new THREE.Vector3(x + dx * c + dz * s, y, z - dx * s + dz * c);
    const hw = w / 2, hd = d / 2, y1 = y0 + h;
    const lo = col.clone().multiplyScalar(shade);
    const v = [P(-hw, y0, -hd), P(hw, y0, -hd), P(hw, y0, hd), P(-hw, y0, hd), P(-hw, y1, -hd), P(hw, y1, -hd), P(hw, y1, hd), P(-hw, y1, hd)];
    this.quad(mat, v[3], v[2], v[6], v[7], [lo, lo, col, col], solid, tex); // south (+z)
    this.quad(mat, v[1], v[0], v[4], v[5], [lo, lo, col, col], solid, tex); // north
    this.quad(mat, v[2], v[1], v[5], v[6], [lo, lo, col, col], solid, tex); // east
    this.quad(mat, v[0], v[3], v[7], v[4], [lo, lo, col, col], solid, tex); // west
    this.quad(mat, v[7], v[6], v[5], v[4], col, solid, tex); // top
    if (bottom) this.quad(mat, v[0], v[1], v[2], v[3], lo, solid, tex);
  }
  // ---- what grows: no boxes. Lumps, stems and limbs are flat-shaded and a few dozen triangles each, dark underneath and
  // light on top (the shading is in the vertices, as the era baked it); cards are leaves cut out of a texture.
  one(mat, a, b, c, n, ua, ub, uc, ca, cb, cc) { // one drawn triangle with its own normal and texture corners
    const p = this.part(mat);
    p.pos.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
    p.nrm.push(n.x, n.y, n.z, n.x, n.y, n.z, n.x, n.y, n.z);
    p.uv.push(ua[0], ua[1], ub[0], ub[1], uc[0], uc[1]);
    p.col.push(ca.r, ca.g, ca.b, cb.r, cb.g, cb.b, cc.r, cc.g, cc.b);
  }
  /** A faceted lump: a canopy, a bush, a rock, a rick. `n` round, `rings` high; `cut` leaves off what's under that height
   *  (as a part of the lump, -1 to 1), for one that sits on the ground. */
  lump(mat, x, y, z, rx, ry, rz, col, { n = 6, rings = 2, seed = x * 1.7 + z * 2.3 + y, jitter = 0.2, solid = false, dark = 0.5, light = 1.15, tex = 2.5, cut = -1, turn = 0, peak = 0 } = {}) {
    const lo = Math.max(cut, -0.999), P = [], K = [];
    const at = (k, i) => {
      const t = k === rings + 1 ? 1 : k === 0 ? lo : lo + (1 - lo) * (k / (rings + 1)), h = Math.sin(t * Math.PI / 2), r = Math.cos(t * Math.PI / 2) * (1 + peak * (0 - Math.max(0, h)));
      const q = 1 + (noise(seed + i * 3.7, k * 5.1 + seed) - 0.5) * 2 * jitter, a = turn + ((i + (k % 2) * 0.5) / n) * Math.PI * 2;
      return [new THREE.Vector3(x + Math.cos(a) * r * rx * q, y + h * ry * (k > rings ? 1 : 0.9 + 0.1 * q), z + Math.sin(a) * r * rz * q), dark + (light - dark) * (0.5 + 0.5 * h) * (0.86 + 0.28 * noise(seed + i, k + 9))];
    };
    for (let k = 0; k <= rings + 1; k++) { P.push([]); K.push([]); for (let i = 0; i < n; i++) { const [v, l] = at(k, k === rings + 1 ? 0 : i); P[k].push(v); K[k].push(col.clone().multiplyScalar(l)); } }
    for (let k = 0; k <= rings; k++) for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, o = k % 2, top = k === rings, bot = k === 0 && lo < -0.98;
      // each ring is turned half a step from the one under it, so the facets are triangles that lean both ways
      if (o === 0) { if (!bot) this.tri(mat, P[k][j], P[k][i], P[k + 1][i], [K[k][j], K[k][i], K[k + 1][i]], solid, tex); if (!top) this.tri(mat, P[k][j], P[k + 1][i], P[k + 1][j], [K[k][j], K[k + 1][i], K[k + 1][j]], solid, tex); }
      else { if (!bot) this.tri(mat, P[k][j], P[k][i], P[k + 1][top ? i : j], [K[k][j], K[k][i], K[k + 1][top ? i : j]], solid, tex); if (!top) this.tri(mat, P[k][i], P[k + 1][i], P[k + 1][j], [K[k][i], K[k + 1][i], K[k + 1][j]], solid, tex); }
    }
  }
  /** A trunk or a post, thinner as it goes up, spread at the foot if `flare`. Returns the middle of its top. */
  stem(mat, x, y0, z, r0, r1, h, col, { n = 5, lean = 0, dir = 0, flare = 0, solid = true, turn = x, cap = false, tex = 1.6, dark = 0.62 } = {}) {
    const rows = flare ? [[r0 * (1 + flare), 0], [r0, Math.min(h * 0.3, r0 * 2.2)], [r1, h]] : [[r0, 0], [r1, h]], lx = Math.cos(dir) * lean, lz = Math.sin(dir) * lean;
    const P = rows.map(([r, y]) => Array.from({ length: n }, (_, i) => { const a = turn + (i / n) * Math.PI * 2, f = y / h, q = flare && y === 0 ? 0.8 + 0.4 * noise(x + i * 2.1, z + i) : 1; return new THREE.Vector3(x + lx * f * f + Math.cos(a) * r * q, y0 + y, z + lz * f * f + Math.sin(a) * r * q); }));
    const K = rows.map(([, y]) => col.clone().multiplyScalar(dark + (1 - dark) * Math.min(1, y / Math.min(h, 3) + 0.05)));
    for (let k = 0; k < rows.length - 1; k++) for (let i = 0; i < n; i++) { const j = (i + 1) % n; this.quad(mat, P[k][j], P[k][i], P[k + 1][i], P[k + 1][j], [K[k], K[k], K[k + 1], K[k + 1]], solid, tex); }
    if (cap) { const T = P[rows.length - 1]; for (let i = 1; i < n - 1; i++) this.tri(mat, T[0], T[i + 1], T[i], cap === true ? col : cap, solid, tex); }
    return new THREE.Vector3(x + lx, y0 + h, z + lz);
  }
  /** A limb, a rope, a rail: from one point to another, `ra` thick at the first and `rb` at the last. */
  limb(mat, a, b, ra, rb, col, { n = 3, solid = false, tex = 1.6, end = false } = {}) {
    const d = new THREE.Vector3().subVectors(b, a).normalize(), u = new THREE.Vector3(Math.abs(d.y) > 0.9 ? 1 : 0, Math.abs(d.y) > 0.9 ? 0 : 1, 0).cross(d).normalize(), w = new THREE.Vector3().crossVectors(d, u);
    const R = (c, r) => Array.from({ length: n }, (_, i) => { const t = (i / n) * Math.PI * 2 + Math.PI / 4; return c.clone().addScaledVector(u, Math.cos(t) * r).addScaledVector(w, Math.sin(t) * r); });
    const A = R(a, ra), Z = R(b, rb), shade = (v, c) => col.clone().multiplyScalar(0.8 + 0.22 * Math.max(-1, Math.min(1, (v.y - c.y) / (ra || 1))));
    for (let i = 0; i < n; i++) { const j = (i + 1) % n; this.quad(mat, A[i], A[j], Z[j], Z[i], [shade(A[i], a), shade(A[j], a), shade(Z[j], b), shade(Z[i], b)], solid, tex); }
    if (end) for (let i = 1; i < n - 1; i++) { this.tri(mat, A[0], A[i + 1], A[i], col, solid, tex); this.tri(mat, Z[0], Z[i], Z[i + 1], col, solid, tex); }
  }
  /** Leaves on a card: `tile` is a corner of the cut-out texture (TILES). Turned `ry`, leaning `lean` away from upright. */
  card(mat, x, y, z, w, h, tile, col, { ry = 0, lean = 0, foot = 0.72, flip = false } = {}) {
    const c = Math.cos(ry), s = Math.sin(ry), hw = w / 2, dy = Math.cos(lean) * h, out = Math.sin(lean) * h, [u, v] = tile, e = 0.004, U0 = u + e, U1 = u + 0.25 - e, V0 = v + e, V1 = v + 0.5 - e;
    const P = (a, up) => new THREE.Vector3(x + c * a + s * out * up, y + dy * up, z - s * a + c * out * up), n = new THREE.Vector3(s * 0.45, 0.85, c * 0.45).normalize(), lo = col.clone().multiplyScalar(foot);
    const [l, r] = flip ? [U1, U0] : [U0, U1];
    this.one(mat, P(-hw, 0), P(hw, 0), P(hw, 1), n, [l, V0], [r, V0], [r, V1], lo, lo, col);
    this.one(mat, P(-hw, 0), P(hw, 1), P(-hw, 1), n, [l, V0], [r, V1], [l, V1], lo, col, col);
  }
  // Felt but not drawn: a surface only the collider knows (a stair's smooth ramp under its drawn steps).
  feel(a, b, c, d) { this.solid.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z, a.x, a.y, a.z, c.x, c.y, c.z, d.x, d.y, d.z); }
  feelBox(x, y0, z, w, h, d, ry = 0) { // for a thing drawn rounder than she needs to feel it
    const c = Math.cos(ry), s = Math.sin(ry), P = (dx, y, dz) => new THREE.Vector3(x + dx * c + dz * s, y, z - dx * s + dz * c), hw = w / 2, hd = d / 2, y1 = y0 + h;
    const v = [P(-hw, y0, -hd), P(hw, y0, -hd), P(hw, y0, hd), P(-hw, y0, hd), P(-hw, y1, -hd), P(hw, y1, -hd), P(hw, y1, hd), P(-hw, y1, hd)];
    this.feel(v[3], v[2], v[6], v[7]); this.feel(v[1], v[0], v[4], v[5]); this.feel(v[2], v[1], v[5], v[6]); this.feel(v[0], v[3], v[7], v[4]); this.feel(v[7], v[6], v[5], v[4]);
  }
  /** The meshes: one for each material, or with `cut` one for each material in each square of that many paces, so what's
   *  behind her isn't drawn. `whole` are the materials that stay in one piece (the sky's file moves the water's colours). */
  meshes({ cut = 0, whole = [] } = {}) {
    const out = [];
    if (cut) {
      const sq = (v) => Math.floor(Math.max(-190, Math.min(190, v)) / cut); // what lies past the lattice goes with its edge
      for (const [mat, p] of this.parts) {
        const cells = new Map(), n = p.pos.length / 9;
        for (let t = 0; t < n; t++) { const i = t * 9, k = whole.includes(mat) ? 0 : sq((p.pos[i] + p.pos[i + 3] + p.pos[i + 6]) / 3) * 1000 + sq((p.pos[i + 2] + p.pos[i + 5] + p.pos[i + 8]) / 3); let c = cells.get(k); if (!c) cells.set(k, (c = [])); c.push(t); }
        for (const list of cells.values()) {
          const m = list.length * 3, pos = new Float32Array(m * 3), nrm = new Int8Array(m * 4), uv = new Float32Array(m * 2), keep = whole.includes(mat), col = keep ? new Float32Array(m * 3) : new Uint16Array(m * 3);
          let v = 0;
          for (const t of list) for (let j = t * 3; j < t * 3 + 3; j++, v++) {
            for (let c = 0; c < 3; c++) { pos[v * 3 + c] = p.pos[j * 3 + c]; nrm[v * 4 + c] = Math.round(p.nrm[j * 3 + c] * 127); col[v * 3 + c] = keep ? p.col[j * 3 + c] : Math.min(65535, Math.round(p.col[j * 3 + c] * 65535)); }
            uv[v * 2] = p.uv[j * 2]; uv[v * 2 + 1] = p.uv[j * 2 + 1];
          }
          const g = new THREE.BufferGeometry();
          g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nrm, 4, true)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
          g.setAttribute('color', new THREE.BufferAttribute(col, 3, !keep));
          const mesh = new THREE.Mesh(g, mat); mesh.matrixAutoUpdate = false; out.push(mesh);
        }
      }
      return out;
    }
    for (const [mat, p] of this.parts) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(p.pos, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(p.nrm, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(p.uv, 2));
      g.setAttribute('color', new THREE.Float32BufferAttribute(p.col, 3));
      out.push(new THREE.Mesh(g, mat));
    }
    return out;
  }
  bvh() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.solid, 3));
    return new MeshBVH(g);
  }
}

/** The cut-out texture's tiles (textures.js, makeFringe): 32 texels square each, four across and two high. */
export const TILES = { spray: [0, 0.5], sprig: [0.25, 0.5], berry: [0.5, 0.5], blossom: [0.75, 0.5], grass: [0, 0], reed: [0.25, 0], fern: [0.5, 0], flower: [0.75, 0] };

export const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const C = (hex) => new THREE.Color(hex);
export const tint = (hex, r, k = 0.12) => C(hex).multiplyScalar(1 - k + 2 * k * r);
