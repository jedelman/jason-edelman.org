// Greenstone Library, built from DMML's export (data/world.json, written by export-world from the design as DMML).
// The facts place it: Greenstone's 16 by 8 lattice (lattice/greenstone/row1..row8) gives the Library's cells and its
// neighbours; place/tower is I4 and above, place/stacks is H4 and below; the Library's ways (way/library/*) put a gate
// on whichever side faces each way's place, and say what each way needs (the tower needs tool/rope, the stacks need
// tool/lantern). The hearth at H5 is the design's (drafts/greenstone/design.md: "the hearth and start are H5"). What
// the facts don't say (the shape of a wall, how a tower breaks) is this slice's.
//
// World units are paces: the page stands about 1.1 tall. x runs east and z south; the origin is the Library's middle.
import * as THREE from 'three';
import { MeshBVH } from 'three-mesh-bvh';

export const CW = 24, CD = 18; // one lattice cell: 24 paces east to west, 18 north to south
const COLS = 'ABCDEFGHIJKLMNOP';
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
    if (f.a === 'kind/way') ways.push({ id, from: f.from, to: f.to, needs: f.needs || null });
  }
  return { rows, places, ways };
}

const cellOf = (cell) => ({ c: COLS.indexOf(cell[0]), r: Number(cell.slice(1)) - 1 });

function noise(x, z) {
  const h = (i, j) => { let n = (i * 374761393 + j * 668265263) | 0; n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
  const xi = Math.floor(x), zi = Math.floor(z), xf = x - xi, zf = z - zi;
  const u = xf * xf * (3 - 2 * xf), v = zf * zf * (3 - 2 * zf);
  const a = h(xi, zi), b = h(xi + 1, zi), c = h(xi, zi + 1), d = h(xi + 1, zi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
const sm = (t) => { const c = Math.min(1, Math.max(0, t)); return c * c * (3 - 2 * c); };

// Geometry is gathered per material in world space, with world-space UVs (one texture repeat per TEX paces, so
// nothing stretches) and vertex colours. Solid triangles also go to the collider.
class Builder {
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

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const C = (hex) => new THREE.Color(hex);
const tint = (hex, r, k = 0.12) => C(hex).multiplyScalar(1 - k + 2 * k * r);

export function buildLibrary(world, mats, { season = 'season/autumn' } = {}) {
  const B = new Builder();
  const rows = world.rows;
  const glyphAt = (c, r) => (rows[r] && rows[r][c]) || '';
  // The Library's block of cells, from the lattice.
  let c0 = 99, c1 = -1, r0 = 99, r1 = -1;
  rows.forEach((row, r) => [...row].forEach((g, c) => { if (g === 'L') { c0 = Math.min(c0, c); c1 = Math.max(c1, c); r0 = Math.min(r0, r); r1 = Math.max(r1, r); } }));
  const X0 = cellX(c0), X1 = cellX(c1 + 1), Z0 = cellZ(r0), Z1 = cellZ(r1 + 1);
  const tower = cellOf(world.places['place/tower'].cell), stacks = cellOf(world.places['place/stacks'].cell);
  const TX = cellX(tower.c + 0.5), TZ = cellZ(tower.r + 0.5);
  const SX = cellX(stacks.c + 0.5), SZ = cellZ(stacks.r + 0.5);
  const HX = cellX(7.5), HZ = cellZ(4.5); // the hearth, H5 (design)
  // The Holloway: whichever lattice column holds 'h' east of the Library.
  const holloC = c1 + 1, GX0 = cellX(holloC), GX1 = cellX(holloC + 1), LANE = 6;

  // ------------------------------------------------------------ the land
  const room = { x0: SX - 9, x1: SX + 9, z0: SZ - 6, z1: SZ + 6, floor: -3.5 }; // the stacks, below
  const inLib = (x, z) => x > X0 - 1 && x < X1 + 1 && z > Z0 - 1 && z < Z1 + 1;
  // The scar (glyph R): a chalk height. No way joins it to the North Fields or the Library (the way up is from the
  // Rookery, with the rope), so the land shows it: its cells stand up in a face too steep to walk.
  const isScar = (x, z) => glyphAt(Math.floor(x / CW + 8), Math.floor(z / CD + 3.5)) === 'R';
  const SCAR = 9;
  const height = (x, z) => {
    if (inLib(x, z) && x < X1 + 0.5) return 0;
    let h = (noise(x * 0.07, z * 0.07) - 0.5) * 0.9;
    if (z < Z0) h += sm((Z0 - z) / 30) * 9; // north of the Library the land climbs
    if (isScar(x, z)) h += SCAR; // and the scar stands up out of it
    if (x > GX1) h += (x - GX1) * 0.06; // beyond the Holloway, the foot of Tithe Hill
    if (x > GX1 && z < cellZ(3)) h += 3 * sm((cellZ(3) - z) / 3) + (x - GX1) * 0.04; // Tithe Hill, behind its bank
    // the Holloway: a sunken lane down column K, its sides too steep to climb
    if (x > GX0 && x < GX1) { const d = Math.min(x - GX0, GX1 - x); h = h * (1 - sm(d / 2)) - LANE * sm(d / 5); }
    return h;
  };
  const grassCol = (x, z, y) => {
    if (y < -1) return tint(0x6b6550, noise(x * 0.3, z * 0.3), 0.15); // the gorge's walls: earth and stone
    const n = noise(x * 0.11 + 7, z * 0.11);
    if (inLib(x, z)) return C(0x7d9a52).lerp(C(0x9aa45c), n);
    if (isScar(x, z)) return C(0xd8d2bc).lerp(C(0xa9ad7c), n * 0.55); // chalk, thinly grassed
    return C(0x6e9448).lerp(C(0xa7a456), n * 0.8).lerp(C(0xc9c9a0), sm((Z0 - 8 - z) / 30) * 0.5);
  };
  const STEP = 3, TX0 = -99, TX1 = 123, TZ0 = -66, TZ1 = 66;
  for (let x = TX0; x < TX1; x += STEP) for (let z = TZ0; z < TZ1; z += STEP) {
    if (x >= room.x0 && x + STEP <= room.x1 && z >= room.z0 && z + STEP <= room.z1) continue; // the stacks' slab
    const p = [[x, z], [x + STEP, z], [x + STEP, z + STEP], [x, z + STEP]].map(([a, b]) => V(a, height(a, b), b));
    const cs = p.map((v) => grassCol(v.x, v.z, v.y));
    B.quad(mats.grass, p[3], p[2], p[1], p[0], [cs[3], cs[2], cs[1], cs[0]], true, 3);
  }

  // ------------------------------------------------------------ gates, from the ways
  const gates = [];
  const sides = {
    west: Array.from({ length: r1 - r0 + 1 }, (_, i) => [c0 - 1, r0 + i]),
    east: Array.from({ length: r1 - r0 + 1 }, (_, i) => [c1 + 1, r0 + i]),
    north: Array.from({ length: c1 - c0 + 1 }, (_, i) => [c0 + i, r0 - 1]),
    south: Array.from({ length: c1 - c0 + 1 }, (_, i) => [c0 + i, r1 + 1]),
  };
  for (const w of world.ways.filter((w) => w.from === 'place/library')) {
    const glyphs = world.places[w.to]?.glyphs;
    if (!glyphs) continue; // the tower and the stacks are inside
    for (const [side, cells] of Object.entries(sides)) {
      const hit = cells.filter(([c, r]) => glyphs.includes(glyphAt(c, r)));
      if (!hit.length || gates.some((g) => g.side === side)) continue;
      const mid = hit.reduce((s, [c, r]) => s + (side === 'west' || side === 'east' ? r : c), 0) / hit.length + 0.5;
      gates.push({ side, to: w.to, at: side === 'west' || side === 'east' ? cellZ(mid) : cellX(mid) });
    }
  }

  // ------------------------------------------------------------ the walls
  const STONE = 0x9aa58e, WALL_H = 6, WALL_T = 1.6, GAP = 5;
  const wallRun = (ax, az, bx, bz, side) => {
    const horiz = az === bz, len = horiz ? bx - ax : bz - az;
    const g = gates.find((g) => g.side === side);
    const spans = [];
    if (g) { const a = g.at - (horiz ? ax : az); spans.push([0, a - GAP / 2], [a + GAP / 2, len]); } else spans.push([0, len]);
    for (const [s0, s1] of spans) for (let s = s0; s < s1 - 0.01; s += 6) {
      const e = Math.min(s + 6, s1), mid = (s + e) / 2, L = e - s;
      const x = horiz ? ax + mid : ax, z = horiz ? az : az + mid;
      // Keep the ruins: the north-west stretch is fallen to a scramble of masonry.
      const ruined = x < X0 + 20 && z < Z0 + 1 && horiz;
      const h = ruined ? 1.6 + noise(x, z) * 1.4 : WALL_H;
      B.box(mats.stone, x, 0, z, horiz ? L : WALL_T, h, horiz ? WALL_T : L, tint(STONE, noise(x * 0.5, z * 0.5)));
      if (!ruined) for (let m = s + 0.6; m < e - 0.4; m += 2) { // merlons
        const mx = horiz ? ax + m + 0.45 : ax, mz = horiz ? az : az + m + 0.45;
        B.box(mats.stone, mx, WALL_H, mz, horiz ? 0.9 : WALL_T, 0.9, horiz ? WALL_T : 0.9, tint(STONE, noise(mx, mz)), { solid: false });
      } else for (let k = 0; k < 3; k++) {
        B.box(mats.stone, x + (noise(x + k, z) - 0.5) * 5, 0, z + 1.8 + noise(z, x + k) * 2.5, 1 + noise(k, x), 0.6 + noise(x, k) * 0.7, 1 + noise(z, k), tint(STONE, noise(k, z)), { ry: k });
      }
    }
    if (g) { // gate towers and a lintel
      const gx = horiz ? g.at : ax, gz = horiz ? az : g.at;
      for (const o of [-1, 1]) {
        const tx = horiz ? gx + o * (GAP / 2 + 1.4) : gx, tz = horiz ? gz : gz + o * (GAP / 2 + 1.4);
        B.box(mats.stone, tx, 0, tz, 2.8, WALL_H + 2.2, 2.8, tint(STONE, noise(tx, tz)));
      }
      B.box(mats.stone, gx, WALL_H - 1.4, gz, horiz ? GAP + 0.4 : WALL_T, 1.4, horiz ? WALL_T : GAP + 0.4, tint(STONE, 0.3));
    }
  };
  wallRun(X0, Z0, X1, Z0, 'north');
  wallRun(X0, Z1, X1, Z1, 'south');
  wallRun(X0, Z0, X0, Z1, 'west');
  wallRun(X1, Z0, X1, Z1, 'east');
  for (const [x, z] of [[X0, Z0], [X1, Z0], [X0, Z1], [X1, Z1]]) B.box(mats.stone, x, 0, z, 4, WALL_H + 3, 4, tint(STONE, noise(x, z)));

  // ------------------------------------------------------------ paths across the yard (drawn, not felt)
  const FLAG = 0xb7b49c;
  const path = (ax, az, bx, bz, w = 2.6) => {
    const dx = bx - ax, dz = bz - az, L = Math.hypot(dx, dz);
    B.box(mats.flag, (ax + bx) / 2, 0.02, (az + bz) / 2, w, 0.02, L, tint(FLAG, noise(ax, bz)), { ry: Math.atan2(dx, dz), solid: false });
  };
  for (const g of gates) {
    if (g.side === 'west') path(X0, g.at, room.x0 - 0.5, g.at);
    if (g.side === 'east') path(X1, g.at, TX + 8, g.at);
    if (g.side === 'south') path(g.at, Z1, g.at, TZ + 8);
  }
  path(HX, HZ - 3.5, HX, SZ + 7);

  // ------------------------------------------------------------ the hearth hall, H5
  const hall = { x0: HX - 5, x1: HX + 5, z0: HZ - 4, z1: HZ + 4 };
  const WALL2 = 0xa3a68c;
  B.box(mats.stone, HX, 0, hall.z1, 10.6, 3.4, 0.6, tint(WALL2, 0.4)); // back wall (south)
  B.box(mats.stone, hall.x0, 0, HZ, 0.6, 3.4, 8, tint(WALL2, 0.6));
  B.box(mats.stone, hall.x1, 0, HZ, 0.6, 3.4, 8, tint(WALL2, 0.5));
  for (const o of [-1, 1]) { // the roof: two slopes, a ridge running east-west
    const zA = HZ + o * 4.8, zB = HZ;
    const a = V(hall.x0 - 0.8, 3.2, zA), b = V(hall.x1 + 0.8, 3.2, zA), c = V(hall.x1 + 0.8, 5.6, zB), d = V(hall.x0 - 0.8, 5.6, zB);
    if (o < 0) { B.quad(mats.slate, b, a, d, c, C(0x8a8f98), false); B.quad(mats.wood, a, b, c, d, C(0x5a4a3a), false); }
    else { B.quad(mats.slate, a, b, c, d, C(0x8a8f98), false); B.quad(mats.wood, b, a, d, c, C(0x5a4a3a), false); }
  }
  B.box(mats.flag, HX, 0.02, HZ, 9.4, 0.02, 7.4, C(0xa8a48e), { solid: false }); // the hall's flags
  B.box(mats.stone, HX, 0, hall.z1 - 0.9, 2.6, 0.9, 1.2, C(0x8e8a7c)); // the hearth
  B.box(mats.stone, HX, 0.9, hall.z1 - 0.5, 1.6, 5.6, 0.8, C(0x8a8678), { solid: false }); // its chimney
  const start = { x: HX, z: HZ + 0.8, face: 0 }; // waking at the hearth, facing the fire

  // ------------------------------------------------------------ the stacks, H4, below
  const R = room, F = R.floor;
  B.box(mats.flag, (R.x0 + R.x1) / 2, F - 0.2, (R.z0 + R.z1) / 2, R.x1 - R.x0, 0.2, R.z1 - R.z0, C(0x9a9686));
  const well = { x0: R.x1 - 6, x1: R.x1, z0: SZ - 1.5, z1: SZ + 1.5 }; // the stairwell through the slab
  // the slab: the yard's floor above, the stacks' ceiling below, open over the stair
  const slab = (x0, x1, z0, z1) => {
    if (x1 - x0 < 0.01 || z1 - z0 < 0.01) return;
    B.box(mats.flag, (x0 + x1) / 2, -0.4, (z0 + z1) / 2, x1 - x0, 0.4, z1 - z0, tint(0x93a07a, noise(x0, z0)), { bottom: true, tex: 3 });
  };
  slab(R.x0, R.x1, R.z0, well.z0); slab(R.x0, R.x1, well.z1, R.z1); slab(R.x0, well.x0, well.z0, well.z1);
  // walls of the room
  B.box(mats.stone, (R.x0 + R.x1) / 2, F, R.z0 - 0.3, R.x1 - R.x0 + 1.2, -F, 0.6, C(0x8c9480));
  B.box(mats.stone, (R.x0 + R.x1) / 2, F, R.z1 + 0.3, R.x1 - R.x0 + 1.2, -F, 0.6, C(0x8c9480));
  B.box(mats.stone, R.x0 - 0.3, F, SZ, 0.6, -F, R.z1 - R.z0, C(0x8c9480));
  B.box(mats.stone, R.x1 + 0.3, F, SZ, 0.6, -F, R.z1 - R.z0, C(0x8c9480));
  // pillars under the slab
  for (const px of [R.x0 + 4.5, R.x0 + 9]) for (const pz of [SZ - 3.2, SZ + 3.2]) B.box(mats.stone, px, F, pz, 0.8, -F - 0.4, 0.8, C(0x9aa08a));
  // the shelves: along both long walls, and two rows in the middle
  const shelf = (x, z, w, d) => B.box(mats.books, x, F, z, w, 2.7, d, tint(0xb8a080, noise(x, z), 0.2), { tex: 1.4 });
  for (let x = R.x0 + 1.5; x < R.x1 - 7; x += 3.2) { shelf(x, R.z0 + 0.5, 2.8, 0.7); shelf(x, R.z1 - 0.5, 2.8, 0.7); }
  shelf(R.x0 + 6.75, SZ - 1.2, 3, 0.7); shelf(R.x0 + 6.75, SZ + 1.2, 3, 0.7);
  // the stair: drawn as steps, felt as a smooth ramp (as the era's games did it)
  const steps = 10, run = well.x1 - well.x0;
  for (let i = 0; i < steps; i++) {
    const x = well.x1 - (i + 0.5) * (run / steps), y = (F * (i + 0.5)) / steps;
    B.box(mats.stone, x, F, SZ, run / steps + 0.02, y - F, 3, tint(0xa0a08c, i / steps), { solid: false });
  }
  B.feel(V(well.x0, F, well.z1), V(well.x1, 0, well.z1), V(well.x1, 0, well.z0), V(well.x0, F, well.z0));
  // its side walls and the balustrade round the well, so you go down the stair and nowhere else
  for (const z of [well.z0 - 0.15, well.z1 + 0.15]) B.box(mats.stone, (well.x0 + well.x1) / 2, F, z, run, -F + 0.9, 0.3, C(0x9c9e88));
  B.box(mats.stone, well.x0 - 0.15, -0.4, SZ, 0.3, 1.3, 3.6, C(0x9c9e88));
  // the way down needs a lantern (way/library/stacks needs tool/lantern): main.js asks the world, which refuses

  // ------------------------------------------------------------ the tower, I4, above
  const RI = 4.5, RO = 6.9, TOP = 22, BREAK = 8, TH0 = Math.PI / 2, SIDES = 24;
  const at = (r, th, y) => V(TX + r * Math.cos(th), y, TZ + r * Math.sin(th));
  const TCOL = 0x93a088;
  for (let i = 0; i < SIDES; i++) { // the core
    const a = (i / SIDES) * Math.PI * 2, b = ((i + 1) / SIDES) * Math.PI * 2;
    const ca = tint(TCOL, noise(i, 1)), cb = tint(TCOL, noise(i + 1, 1));
    B.quad(mats.stone, at(RI, a, 0), at(RI, a, TOP), at(RI, b, TOP), at(RI, b, 0), [ca.clone().multiplyScalar(0.7), ca, cb, cb.clone().multiplyScalar(0.7)], true, 2);
  }
  // the crown: a corbelled ring you stand on, its parapet open where the rope goes over
  const CR = 5.4, GAPA = 0.32;
  for (let i = 0; i < SIDES; i++) {
    const a = (i / SIDES) * Math.PI * 2, b = ((i + 1) / SIDES) * Math.PI * 2;
    const col = tint(TCOL, noise(i, 3));
    B.tri(mats.flag, at(0, 0, TOP), at(CR, b, TOP), at(CR, a, TOP), col, true);
    B.quad(mats.stone, at(RI, a, TOP - 1.2), at(CR, a, TOP), at(CR, b, TOP), at(RI, b, TOP - 1.2), col, false);
    const mid = (a + b) / 2;
    const off = Math.abs(Math.atan2(Math.sin(mid - TH0), Math.cos(mid - TH0)));
    if (off > GAPA) {
      B.box(mats.stone, TX + (CR - 0.2) * Math.cos(mid), TOP, TZ + (CR - 0.2) * Math.sin(mid), 0.45, i % 2 ? 1.0 : 1.6, (CR * Math.PI * 2) / SIDES + 0.05, col, { ry: -mid });
    }
  }
  // the bell frame on top, empty: Mercy is still in pieces
  for (const o of [-1, 1]) B.box(mats.wood, TX + o * 1.6, TOP, TZ, 0.35, 3.4, 0.35, C(0x7a5c40));
  B.box(mats.wood, TX, TOP + 3.4, TZ, 3.9, 0.35, 0.4, C(0x7a5c40));
  // the stair, winding up from the south and broken off a third of the way
  const N = 72, TURN = Math.PI * 2;
  for (let i = 0; i < N; i++) {
    const a = TH0 - (i / N) * TURN, b = TH0 - ((i + 1) / N) * TURN; // up the east side first
    const ya = (BREAK * i) / N, yb = (BREAK * (i + 1)) / N;
    const col = tint(0xa6ac94, noise(i, 7));
    B.quad(mats.flag, at(RI, a, ya), at(RO, a, ya), at(RO, b, yb), at(RI, b, yb), col, true); // tread (a smooth ramp)
    B.quad(mats.stone, at(RO, a, ya - 0.35), at(RI, a, ya - 0.35), at(RI, b, yb - 0.35), at(RO, b, yb - 0.35), col.clone().multiplyScalar(0.6), false);
    B.quad(mats.stone, at(RO, a, ya - 0.35), at(RO, b, yb - 0.35), at(RO, b, yb + 0.95), at(RO, a, ya + 0.95), col, true); // parapet, outside
    B.quad(mats.stone, at(RO - 0.25, b, yb), at(RO - 0.25, a, ya), at(RO - 0.25, a, ya + 0.95), at(RO - 0.25, b, yb + 0.95), col, true); // parapet, inside
  }
  const THB = TH0 - TURN; // where it breaks
  for (let k = 0; k < 2; k++) B.box(mats.stone, ...at(4.95, THB + 0.1 + k * 0.12, BREAK).toArray(), 0.5, 0.35, 0.6, tint(0x9a9e88, k / 2), { ry: k * 0.7 });
  for (let i = 1; i <= 14; i++) { // the corbels the upper stair stood on
    const a = THB - (i / N) * TURN * 5, y = BREAK + (i * (TOP - BREAK - 1.5)) / 14;
    B.box(mats.stone, ...at(RI + 0.35, a, y).toArray(), 0.7, 0.35, 0.9, C(0x8c927e), { ry: -a, solid: false });
  }
  for (let k = 0; k < 7; k++) { // what fell
    const a = Math.PI * 2 * noise(k, 9), r = RO + 1 + noise(9, k) * 4;
    B.box(mats.stone, ...at(r, a, 0).toArray(), 0.9 + noise(k, 2), 0.5 + noise(2, k) * 0.6, 0.9 + noise(k, 5), tint(0x9a9e88, noise(k, k)), { ry: k });
  }
  const rope = {
    hook: at(CR + 0.1, TH0, TOP + 0.4), out: at(7.6, TH0, TOP + 0.6), foot: at(7.6, TH0, 0),
    breakAt: at(6.0, THB + 0.05, BREAK), topAt: at(3.2, TH0, TOP), top: TOP, breakY: BREAK,
  };

  // ------------------------------------------------------------ the Holloway and the ash bridge, column K
  // The design (Jason, 2026-12-01): the ash bridge, a fallen ash trunk, joins the Library's east gate to the foot of
  // Tithe Hill, and the Buzzard holds it. The holloway's floor is open from the first minute, and its ruts vault up to
  // the trunk with the pole. The facts agree: way/library/ashbridge free, way/library/holloway free,
  // way/holloway/ashbridge needs tool/pole, way/ashbridge/hillfoot passable once the Buzzard is beaten.
  // Through the gate the trunk runs level to the north, and a ramp goes down into the lane to the south.
  const east = gates.find((g) => g.side === 'east');
  const gz = east ? east.at : 0, TZc = gz - 1.2, RZ = gz + 1.35, TR = 1.7, T0 = GX0 - 0.6, T1 = GX1 + 2.5;
  if (east) {
    // the ash trunk: an eight-sided log, grey bark, its top at the yard's level
    const S = 8, bark = 0x8c867a;
    for (let i = 0; i < S; i++) {
      const a0 = (i / S) * Math.PI * 2 + Math.PI / S, a1 = ((i + 1) / S) * Math.PI * 2 + Math.PI / S;
      const cy = -TR * Math.cos(Math.PI / S); // so its top face lies at y = 0
      const P = (x, a) => V(x, cy + TR * Math.cos(a), TZc + TR * Math.sin(a));
      const col = tint(bark, noise(i, 2), 0.15);
      B.quad(mats.wood, P(T0, a1), P(T1, a1), P(T1, a0), P(T0, a0), col, false, 1.6);
    }
    // what's felt: a flat walk along its top, and the broken branches either side that keep you on it
    B.feel(V(T0, 0, TZc + 1.1), V(T1, 0, TZc + 1.1), V(T1, 0, TZc - 1.1), V(T0, 0, TZc - 1.1));
    for (const o of [-1, 1]) {
      const z = TZc + o * 1.15;
      B.feel(V(T0, -0.5, z), V(T1, -0.5, z), V(T1, 1.3, z), V(T0, 1.3, z));
      B.feel(V(T1, -0.5, z), V(T0, -0.5, z), V(T0, 1.3, z), V(T1, 1.3, z));
      for (let x = T0 + 2 + (o > 0 ? 1.5 : 0); x < T1 - 1; x += 3.5) {
        const n = noise(x, o);
        B.box(mats.wood, x, -0.1, z + o * 0.25, 0.3 + n * 0.2, 0.9 + n * 0.8, 0.3, tint(0x6e685c, n), { ry: n * 2, solid: false });
      }
    }
    // the stub of its crown, broken under the gate
    for (let k = 0; k < 5; k++) B.box(mats.wood, T0 + 0.6 + k * 0.3, -2.6 - k * 0.6, TZc + (noise(k, 4) - 0.5) * 3, 0.25, 1.6, 0.25, C(0x6e685c), { ry: k, solid: false });
    // the ramp down into the lane, beside the trunk
    const R0 = GX0, R1 = GX0 + 10, RW = 1.0, FL = -LANE, col = C(0x9a9478);
    B.quad(mats.flag, V(R0, 0, RZ + RW), V(R1, FL, RZ + RW), V(R1, FL, RZ - RW), V(R0, 0, RZ - RW), col, true);
    for (const o of [-1, 1]) {
      const z = RZ + o * RW, a = V(R0, 0, z), b = V(R1, FL, z), c = V(R1, FL - 0.5, z), d = V(R0, -0.5, z);
      if (o > 0) B.quad(mats.stone, d, c, b, a, col.clone().multiplyScalar(0.7), true); else B.quad(mats.stone, a, b, c, d, col.clone().multiplyScalar(0.7), true);
    }
    for (let k = 0; k < 9; k++) { // ruts and stones in the lane
      const x = GX0 + 7 + noise(k, 3) * 10, z = gz - 20 + k * 5 + noise(3, k) * 2;
      if (Math.abs(z - gz) < 6) continue; // clear of the ramp, the trunk's shadow and the vault
      B.box(mats.stone, x, FL - 0.2, z, 0.8 + noise(k, 1), 0.45 + noise(1, k) * 0.4, 0.8 + noise(k, 7), tint(0x8a8672, noise(k, k)), { ry: k });
    }
  }
  const holloway = { x0: GX0, x1: GX1, floor: -LANE, bridge: { x0: T0, x1: T1, z: TZc, half: 1.15 },
    vault: { from: V(GX0 + 8, -LANE, TZc - 4.2), to: V(GX0 + 9, 0, TZc) },
    buzzard: V(GX1 - 1.6, 0, TZc) }; // at the far end, where it bars the way to the hill's foot

  // ------------------------------------------------------------ the foot of Tithe Hill, and its bank
  // "Maybe some pole puzzles on the other side so skill gets you across but not deep" (Jason): the hill rises behind
  // a bank too high to climb, and the pole vaults it (way/hillfoot/hill needs tool/pole).
  const BANKZ = cellZ(3), BANKH = 3;
  // a terrace, its top flush with the hill behind it, its face sheer to the hill's foot
  const bankTop = (x) => height(x, BANKZ - 3.2);
  for (let x = GX1; x < GX1 + 26; x += 4) {
    const n = noise(x, 9), base = height(x + 2, BANKZ + 0.3) - 0.4;
    B.box(mats.stone, x + 2, base, BANKZ - 1.5, 4.05, bankTop(x + 2) - base, 3.05, tint(0x8e9a7e, n, 0.15), { tex: 2 });
  }
  const bank = { z: BANKZ, h: BANKH, vault: { from: V(GX1 + 6, height(GX1 + 6, BANKZ + 1.6), BANKZ + 1.6), to: V(GX1 + 6, bankTop(GX1 + 6), BANKZ - 1.6) } };

  // ------------------------------------------------------------ the Long Hedge, south, and a field hedge west
  const hedge = (x0, x1, z, h = 3.2, d = 5) => {
    for (let x = x0; x < x1 - 0.1; x += 4) {
      const n = noise(x * 0.4, z), w = Math.min(4, x1 - x);
      B.box(mats.leaf, x + w / 2, height(x + w / 2, z) - 0.3, z + (n - 0.5) * 0.8, w + 0.4, h + n * 0.9, d + n, tint(0x4f6e34, n, 0.2), { tex: 2.5 });
    }
  };
  const south = gates.find((g) => g.side === 'south');
  const hz = Z1 + 6;
  if (south) { hedge(TX0 + 20, south.at - 2.5, hz); hedge(south.at + 2.5, GX0 - 1, hz); } else hedge(TX0 + 20, GX0 - 1, hz);
  const west = gates.find((g) => g.side === 'west');
  for (const [z0, z1] of west ? [[Z0 - 12, west.at - 3], [west.at + 3, Z1 + 3]] : [[Z0 - 12, Z1 + 3]]) {
    for (let z = z0; z < z1 - 0.1; z += 4) {
      const n = noise(z * 0.4, 3), w = Math.min(4, z1 - z);
      B.box(mats.leaf, X0 - 14 + (n - 0.5), height(X0 - 14, z) - 0.3, z + w / 2, 2.4, 1.8 + n, w + 0.3, tint(0x5a7638, n, 0.2), { tex: 2.5 });
    }
  }

  // ------------------------------------------------------------ a ruined hall at J3, and trees
  const rx = cellX(9.5), rz = cellZ(2.5);
  [[0, -4.5, 12, 0.7], [0, 4.5, 12, 0.7], [-6, 0, 0.7, 9], [6, 0, 0.7, 9]].forEach(([ox, oz, w, d], k) => {
    for (let s = -0.5; s < 0.5; s += 0.25) {
      if ((k === 1 && Math.abs(s + 0.125) < 0.2) || (k === 2 && s > 0)) continue; // a doorway, and a collapse
      const x = rx + ox + (w > 1 ? s * w + w / 8 : 0), z = rz + oz + (d > 1 ? s * d + d / 8 : 0);
      B.box(mats.stone, x, 0, z, w > 1 ? w / 4 : w, 1.3 + noise(x, z) * 2.4, d > 1 ? d / 4 : d, tint(0x9aa48e, noise(z, x)));
    }
  });
  const trees = [[cellX(6.5), cellZ(2.6)], [cellX(9.3), cellZ(4.6)], [X0 - 22, Z0 - 6], [X0 - 30, Z1 - 4], [GX1 + 10, -10], [X0 - 8, Z1 + 14]];
  for (const [x, z] of trees) {
    const y = height(x, z), s = 0.9 + noise(x, z) * 0.5;
    B.box(mats.wood, x, y - 0.3, z, 0.7 * s, 4.5 * s, 0.7 * s, C(0x6a5a44), { ry: x });
    for (let k = 0; k < 3; k++) {
      const ox = (noise(k, x) - 0.5) * 3 * s, oz = (noise(z, k) - 0.5) * 3 * s;
      const turn = { 'season/spring': 0.05, 'season/summer': 0.15, 'season/autumn': 0.75, 'season/winter': 1 }[season] ?? 0.5;
      const leaf = C(0x6f8a3a).lerp(C(0xc8862a), Math.min(1, noise(x + k, z) * 0.5 + turn * 0.6));
      B.box(mats.leaf, x + ox, y + 3.6 * s + k * 0.6, z + oz, 3.4 * s, 2.6 * s, 3.4 * s, leaf, { ry: k + x, solid: false, tex: 2.5 });
    }
  }

  const bounds = { x0: TX0 + 28, x1: GX1 + 12, z0: Z0 - 16, z1: Z1 + 16 };
  return {
    meshes: B.meshes(), bvh: B.bvh(), height, bounds, start, rope, gates,
    tower: { x: TX, z: TZ, top: TOP, breakY: BREAK },
    stacks: { ...room, well },
    hearth: { x: HX, y: 0.9, z: hall.z1 - 0.9 },
    library: { x0: X0, x1: X1, z0: Z0, z1: Z1 }, holloway, bank,
    // Where she stands when the world says she is somewhere: on loading a save, and after a fall.
    anchors: {
      'place/library': V(start.x, 0, start.z),
      'place/tower': rope.topAt.clone(),
      'place/stacks': V(well.x0 - 1.5, room.floor, SZ),
      'place/holloway': V(GX0 + 13, -LANE, gz + 7),
      'place/ashbridge': V(T0 + 4, 0, TZc),
      'place/hillfoot': V(GX1 + 5, height(GX1 + 5, gz), gz),
      'place/hill': V(GX1 + 6, height(GX1 + 6, cellZ(3) - 5), cellZ(3) - 5),
      ...Object.fromEntries(gates.filter((g) => g.side === 'west' || g.side === 'south').map((g) => [g.to,
        g.side === 'west' ? V(X0 - 4, height(X0 - 4, g.at), g.at) : V(g.at, height(g.at, Z1 + 2.6), Z1 + 2.6)])),
    },
    /** Which lattice cell, and so which place, a point stands in. */
    cell(x, z) {
      const c = Math.floor(x / CW + 8), r = Math.floor(z / CD + 3.5);
      return { col: COLS[c] || '?', row: r + 1, glyph: glyphAt(c, r) };
    },
  };
}
