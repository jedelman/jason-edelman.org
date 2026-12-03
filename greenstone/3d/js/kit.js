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
    if (f.a === 'kind/way') ways.push({ id, from: f.from, to: f.to, needs: f.needs || null, opensWith: f.opensWith || null, free: f.free === 'status/yes' });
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
  // Felt but not drawn: a surface only the collider knows (a stair's smooth ramp under its drawn steps).
  feel(a, b, c, d) { this.solid.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z, a.x, a.y, a.z, c.x, c.y, c.z, d.x, d.y, d.z); }
  meshes() {
    const out = [];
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

export const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const C = (hex) => new THREE.Color(hex);
export const tint = (hex, r, k = 0.12) => C(hex).multiplyScalar(1 - k + 2 * k * r);
