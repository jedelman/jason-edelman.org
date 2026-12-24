// The land: all 128 cells of Greenstone's lattice (A–P × 1–8), built from DMML's export.
//
// The rule (Jason, 2026-12-02: "In general we shouldn't be using invisible walls!"): the ground agrees with the ways.
// Where two places touch on the lattice, what stands on their border is read from the way between them:
//   - no way: the land closes with something you can see (a cliff, the gorge, a hedge's face, a thicket, a wall);
//   - a way that wants a tool: that tool's obstacle (the pole's bank, the rope's cliff, the coracle's water);
//   - a way sealed or shut for now: an obstacle that goes when the world opens the way (brambles, a grate, the fire,
//     the granary's doors). These are `gates`: drawn and felt only while the way isn't passable;
//   - an open way: the land runs on.
// `agreement` is that check, border by border, so a test can hold the land to the facts. Where a way joins two places
// that don't touch on the lattice, a corridor carries it (a lane, a cut, a causeway, a bridge): `corridors` lists them,
// because each is a place where the lattice and the ways disagree, for the design to settle.
//
// What the facts don't say (how high a hill stands, where a tree grows) is this slice's, read from the design's prose
// (drafts/greenstone/design.md, "The world on the lattice").
import { CW, CD, cellX, cellZ, noise, sm, Builder, V, C, tint } from './kit.js';

// What stands on each border, by the pair of places (sorted). Checked against the ways below.
const BORDER = {
  'ashbridge|hillfoot': 'open', 'barn|hill': 'open', 'barrows|glow': 'open', 'barrows|rookery': 'open',
  'coppice|mistwood': 'open', 'fields|rookery': 'open', 'lammas|mill': 'open',
  'carr|hedge': 'hedge-open', 'fields|hedge': 'hedge-open', 'hedge|lammas': 'hedge-open',
  'ashbridge|library': 'wall', 'fields|library': 'wall', 'hedge|library': 'wall', 'holloway|library': 'wall', 'library|ridge': 'wall',
  'hill|hillfoot': 'bank', 'ridge|rookery': 'cliff', 'heron|mill': 'island', 'ashbridge|holloway': 'gorge',
  'fields|mistwood': 'brambles', 'burning|carr': 'fire',
  'barn|hillfoot': 'revetment', 'barrows|mistwood': 'cliff', 'burning|hill': 'cliff', 'carr|hill': 'cliff',
  'fields|ridge': 'cliff', 'glow|mistwood': 'cliff',
  'carr|holloway': 'gorge', 'hedge|holloway': 'gorge', 'hillfoot|holloway': 'gorge', 'hill|holloway': 'gorge',
  'holloway|mill': 'gorge', 'holloway|ridge': 'gorge',
  'burning|hedge': 'hedge-closed', 'hedge|hillfoot': 'hedge-closed', 'hedge|mill': 'hedge-closed', 'hedge|mistwood': 'hedge-closed',
  'carr|hillfoot': 'thicket', 'glow|rookery': 'dyke',
};
const HARD = new Set(['cliff', 'gorge', 'bank', 'revetment', 'island']); // the ground itself steps
const CLOSED = new Set(['cliff', 'gorge', 'revetment', 'hedge-closed', 'thicket', 'dyke', 'wall']);
const TOOL = { 'tool/pole': ['bank', 'gorge'], 'tool/rope': ['cliff'], 'tool/coracle': ['island'] };
const SEALED = { 'tool/billhook': ['brambles'], 'tool/mattock': ['grate'] };
const OPEN = new Set(['open', 'hedge-open', 'wall', 'fire']); // a wall is the Library's, with a gate where a way goes
function agree(t, w) {
  if (!t) return 'nothing stands on this border';
  if (!w) return CLOSED.has(t) ? null : `${t} lets her through where no way goes`;
  if (w.needs) return (TOOL[w.needs] || []).includes(t) ? null : `${t} doesn't ask for ${w.needs}`;
  if (w.opensWith) return (SEALED[w.opensWith] || []).includes(t) ? null : `${t} isn't what ${w.opensWith} opens`;
  return OPEN.has(t) ? null : `${t} closes an open way`;
}

// Each glyph's ground, in paces above the Library's yard (by row where a place climbs).
const ROWBASE = { r: [5, 3.6], H: [10.5, 8, 4.6, 4.6] };
const BASE = { b: 6.5, g: 6.2, R: 13, m: 1.6, c: 1.9, F: 1, L: 0, h: 0, a: 0, T: 4.6, f: 0.3, k: -0.9, n: -0.9, e: 0.5, l: 0.3, M: 0.6, p: -3.2, i: -3.2, B: 0.2 };
const ROUGH = { R: 1.4, b: 0.8, g: 0.5, r: 0.8, m: 0.7, c: 0.5, F: 0.4, H: 0.6, T: 0.3, f: 0.5, e: 0.25, l: 0.4, M: 0.2, p: 0.3, i: 0.3, B: 0.6, k: 0.12, n: 0.12, h: 0.9, a: 0.9, L: 0 };
export const WATER = { pond: -0.4, carr: -0.5, moat: 5.9 };

const hash = (i, j) => { let n = (i * 374761393 + j * 668265263) | 0; n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
const inRect = (x, z, r) => x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1;

export function buildLand(world, B, mats, ctx) {
  const { rows, places } = world;
  const { X0, X1, Z0, Z1, GX0, GX1, LANE, room, south, season } = ctx;
  const glyph = (c, r) => (rows[r] && rows[r][c]) || '';
  const byGlyph = {};
  for (const p of Object.values(places)) for (const g of p.glyphs) byGlyph[g] = p.id.slice(6);
  const placeOf = (c, r) => byGlyph[glyph(c, r)] || null;
  const wayOf = {};
  for (const w of world.ways) wayOf[[w.from.slice(6), w.to.slice(6)].sort().join('|')] = w;
  const cellAt = (x, z) => ({ c: Math.floor(x / CW + 8), r: Math.floor(z / CD + 3.5) });
  const glyphAt = (x, z) => { const { c, r } = cellAt(x, z); return glyph(c, r); };
  const inside = (c, r) => c >= 0 && c < 16 && r >= 0 && r < 8;
  const inLib = (x, z) => x > X0 - 1 && x < X1 + 1 && z > Z0 - 1 && z < Z1 + 1;

  // ------------------------------------------------------------ the agreement: every border against its way
  const pairs = {};
  for (let r = 0; r < 8; r++) for (let c = 0; c < 16; c++) for (const [dc, dr] of [[1, 0], [0, 1]]) {
    const c2 = c + dc, r2 = r + dr;
    if (!inside(c2, r2)) continue;
    const a = placeOf(c, r), b = placeOf(c2, r2);
    if (a === b) continue;
    const k = [a, b].sort().join('|');
    (pairs[k] = pairs[k] || []).push(`${'ABCDEFGHIJKLMNOP'[c]}${r + 1}${dc ? '|' : '/'}${'ABCDEFGHIJKLMNOP'[c2]}${r2 + 1}`);
  }
  const agreement = Object.entries(pairs).sort().map(([pair, cells]) => {
    const w = wayOf[pair], t = BORDER[pair];
    return { pair, cells, way: w ? w.id : null, needs: w ? w.needs || w.opensWith : null, treatment: t || null, problem: agree(t, w) };
  });
  // Ways between places on the surface that don't touch: what carries each.
  const CARRIED = {
    'library|mill': 'the mill lane, from the south gate through the Long Hedge',
    'hill|ridge': 'a chalk arch over the Holloway at K1/K2',
    'lammas|mistwood': 'a bramble cut through the Long Hedge at B6',
    'burning|hillfoot': 'the tithe road, a causeway over the Carr along row 5',
  };
  const corridors = world.ways.filter((w) => places[w.from]?.glyphs && places[w.to]?.glyphs).map((w) => [w.from.slice(6), w.to.slice(6)].sort().join('|'))
    .filter((k) => !pairs[k]).map((k) => ({ pair: k, way: wayOf[k].id, carriedBy: CARRIED[k] || null }));

  // ------------------------------------------------------------ the ground: a field of heights on a 2-pace grid
  // Each vertex starts at its glyph's ground and is smoothed only across borders the land runs over (the same place,
  // or an open border), so a hard border keeps its step: a cliff, the bank, the gorge's walls.
  // the lattice runs x -192..192 and z -63..81; the grid carries 25 paces of rim beyond it on every side
  const XMIN = -217, ZMIN = -88, S = 2, NX = 218, NZ = 98, N = NX * NZ;
  const LX0 = cellX(0), LX1 = cellX(16), LZ0 = cellZ(0), LZ1 = cellZ(8);
  const kx = (i) => XMIN + i * S, kz = (j) => ZMIN + j * S;
  const glyphBase = (c, r) => { const g = glyph(c, r), rb = ROWBASE[g]; return rb ? rb[Math.min(r, rb.length - 1)] : (BASE[g] ?? 0); };
  const base = new Float32Array(N), key = new Int16Array(N);
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
    const x = kx(i), z = kz(j), v = j * NX + i, { c, r } = cellAt(x, z);
    const n = noise(x * 0.07, z * 0.07) - 0.5;
    if (inside(c, r)) { key[v] = c + 16 * r; base[v] = glyphBase(c, r) + n * (ROUGH[glyph(c, r)] ?? 0.5); } else {
      // the rim: the world's edge, a wooded escarpment standing up out of whatever it borders
      const cc = Math.min(15, Math.max(0, c)), rr = Math.min(7, Math.max(0, r));
      // It stands up past walking first (steeper than the 53 degrees that still counts as ground, so it stops her
      // as a bank she can see), then rolls away as downs.
      const d = Math.max(LX0 - x, x - LX1, LZ0 - z, z - LZ1, 0);
      key[v] = -1; base[v] = Math.max(glyphBase(cc, rr), 1) + Math.min(d, 1.5) * (3.2 + noise(x * 0.05 + 1, z * 0.05 + 2) * 2.4) + Math.max(d - 2, 0) * 0.6 + (n * 3 + noise(x * 0.018 + 11, z * 0.018 + 5) * 7) * sm((d - 1) / 8);
    }
  }
  const softPair = (ka, kb) => {
    if (ka === kb) return true;
    if (ka < 0 || kb < 0) return ka < 0 && kb < 0;
    const a = placeOf(ka % 16, ka >> 4), b = placeOf(kb % 16, kb >> 4);
    if (a === b) return true;
    if (a === 'holloway' || b === 'holloway' || a === 'ashbridge' || b === 'ashbridge') return false;
    return !HARD.has(BORDER[[a, b].sort().join('|')]);
  };
  const link = new Uint8Array(N); // bit 1: joined to the vertex east, bit 2: to the vertex south
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
    const v = j * NX + i;
    if (i < NX - 1 && softPair(key[v], key[v + 1])) link[v] |= 1;
    if (j < NZ - 1 && softPair(key[v], key[v + NX])) link[v] |= 2;
  }
  let H = Float32Array.from(base), T = new Float32Array(N);
  const LAM = 5;
  for (let it = 0; it < 90; it++) {
    for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
      const v = j * NX + i;
      let s = 0, n = 0;
      if (link[v] & 1) { s += H[v + 1]; n++; }
      if (link[v] & 2) { s += H[v + NX]; n++; }
      if (i > 0 && link[v - 1] & 1) { s += H[v - 1]; n++; }
      if (j > 0 && link[v - NX] & 2) { s += H[v - NX]; n++; }
      T[v] = (base[v] + LAM * s) / (1 + LAM * n);
    }
    [H, T] = [T, H];
  }

  // Features baked into the grid, so the ground drawn and the ground felt are the same surface.
  const GB = { x: cellX(1.5), z: cellZ(0.5) }; // the great barrow, B1, over the barrow halls
  const POL = { x: cellX(13.5), z: cellZ(6.5) }; // the great pollard, N7
  const ISLE = { x: cellX(8.5), z: cellZ(7.4) }; // Heronsholme, I8
  const CAUSE = { z: cellZ(4.5), x0: cellX(13), x1: cellX(15) + 2 }; // the tithe road, row 5, from the hill's foot to the Burning
  const NOTCH = { x0: GX1 - 7, x1: GX1 + 1, z0: 52, z1: 58 }; // the culvert's mouth, cut into the gorge's east wall at K7
  const CROOM = { x0: GX1 + 1, x1: GX1 + 13, z0: 50, z1: 60, floor: -LANE, ceil: -2.6 }; // the culvert, under the Carr's edge
  const CTRENCH = { x0: GX1 + 13, x1: GX1 + 29, z0: 52, z1: 58 }; // its outfall, rising to the Carr
  const UTRENCH = { x0: cellX(4.375), x1: cellX(4.625), z0: 28, z1: 38 }; // into the Underhedge, from the Long Hedge at E6
  const UROOM = { x0: UTRENCH.x0 - 4, x1: UTRENCH.x1 + 4, z0: 38, z1: 44, floor: -3, ceil: -0.6 };
  const holes = [CTRENCH, UTRENCH]; // open trenches: no ground drawn over them
  const bump = (x, z, cx, cz, rx, rz) => { const q = Math.hypot((x - cx) / rx, (z - cz) / rz); return q < 1 ? sm(1 - q) : 0; };
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
    const x = kx(i), z = kz(j), v = j * NX + i, g = glyphAt(x, z);
    let h = H[v];
    if (inLib(x, z) && x < X1 + 0.5) h = 0;
    // the Holloway: a sunken lane down column K, its sides too steep to climb. It ends where the lattice ends, in a
    // head wall under the rim (carved on past the edge, it was a way out of the world that only a snap-back stopped)
    if (x > GX0 && x < GX1 && z > LZ0 && z < LZ1) { const d = Math.min(x - GX0, GX1 - x); h = h * (1 - sm(d)) - LANE * sm(d / 2); } // past 53 degrees from its very lip, even where the ground beside it is low
    if (g === 'b') { // the barrows: the great barrow in its moat, and two long barrows
      const r = Math.hypot(x - GB.x, z - GB.z);
      h += 4 * (r < 7 ? sm(1 - r / 7) : 0) - 2.6 * sm((r - 8) / 1) * sm((12.5 - r) / 1);
      h += 2.4 * bump(x, z, cellX(0.5), cellZ(1.5), 9, 4) + 2 * bump(x, z, cellX(2.4), cellZ(0.3), 7, 3.5);
    }
    if (g === 'i') { const q = Math.hypot((x - ISLE.x) / 8.5, (z - ISLE.z) / 6); h = h + (1.2 + 0.4 * (1 - q) + 3.2) * sm((1 - q) / 0.3); }
    if (g === 'n' || g === 'k') { const r = Math.hypot(x - POL.x, z - POL.z); h = h + (-3.5 - h) * sm((9 - r) / 2.5); }
    if (x >= CAUSE.x0 && x <= CAUSE.x1 && Math.abs(z - CAUSE.z) <= 2.2) h = 0.3 - (x - CAUSE.x0) * 0.002;
    if (x >= NOTCH.x0 && x <= NOTCH.x1 && z >= NOTCH.z0 && z <= NOTCH.z1) h = -LANE;
    if (x > CTRENCH.x0 && x < CTRENCH.x1 && z > CTRENCH.z0 && z < CTRENCH.z1) h = -LANE + ((x - CTRENCH.x0) / (CTRENCH.x1 - CTRENCH.x0)) * (LANE - 0.9);
    if (x > UTRENCH.x0 && x < UTRENCH.x1 && z > UTRENCH.z0 && z < UTRENCH.z1) h = 0.5 + ((z - UTRENCH.z0) / (UTRENCH.z1 - UTRENCH.z0)) * (UROOM.floor - 0.5);
    H[v] = h;
  }
  /** The ground at (x, z): the grid's own triangles, split as they're drawn. */
  const height = (x, z) => {
    const fx = (x - XMIN) / S, fz = (z - ZMIN) / S;
    const i = Math.min(NX - 2, Math.max(0, Math.floor(fx))), j = Math.min(NZ - 2, Math.max(0, Math.floor(fz)));
    const u = Math.min(1, Math.max(0, fx - i)), w = Math.min(1, Math.max(0, fz - j)), v = j * NX + i;
    const h00 = H[v], h10 = H[v + 1], h01 = H[v + NX], h11 = H[v + NX + 1];
    return u + w <= 1 ? h00 + u * (h10 - h00) + w * (h01 - h00) : h11 + (1 - u) * (h01 - h11) + (1 - w) * (h10 - h11);
  };
  /** The water's surface at (x, z), if any. */
  const waterAt = (x, z) => {
    if (holes.some((r) => inRect(x, z, r)) || inRect(x, z, CROOM)) return null;
    const g = glyphAt(x, z);
    if (g === 'p' || g === 'i') return WATER.pond;
    if (g === 'k' || g === 'n') return WATER.carr;
    if (g === 'b') { const r = Math.hypot(x - GB.x, z - GB.z); if (r > 8 && r < 12.5) return WATER.moat; }
    return null;
  };

  // ------------------------------------------------------------ drawing the ground
  const steepAt = (i, j) => {
    const v = j * NX + i, a = H[Math.min(N - 1, v + 1)], b = H[Math.max(0, v - 1)], c = H[Math.min(N - 1, v + NX)], d = H[Math.max(0, v - NX)];
    return Math.max(Math.abs(a - b), Math.abs(c - d)) / (2 * S);
  };
  const turn = { 'season/spring': 0.05, 'season/summer': 0.15, 'season/autumn': 0.75, 'season/winter': 1 }[season] ?? 0.5;
  const ground = (i, j) => {
    const x = kx(i), z = kz(j), y = H[j * NX + i], g = glyphAt(x, z), n = noise(x * 0.11 + 7, z * 0.11), steep = steepAt(i, j);
    if (inLib(x, z) && x < X1 + 0.5) return C(0x7d9a52).lerp(C(0x9aa45c), n);
    if ((g === 'h' || g === 'a') && y < -1) return tint(0x6b6550, noise(x * 0.3, z * 0.3), 0.15); // the gorge's walls
    const near = g || glyph(Math.min(15, Math.max(0, cellAt(x, z).c)), Math.min(7, Math.max(0, cellAt(x, z).r))); // the rim takes its face from what it borders
    if (steep > 1.1) return 'RbgrH'.includes(near) ? C(0xd8d2bc).lerp(C(0xb4b098), n) : C(0x6b6550).lerp(C(0x857a5c), n); // chalk, or earth
    switch (g) {
      case 'R': return C(0xd8d2bc).lerp(C(0xa9ad7c), 0.45 + n * 0.4); // chalk, thinly grassed
      case 'b': case 'g': return C(0x8ea05a).lerp(C(0xb6b874), n * 0.7).lerp(C(0xd8d4b4), g === 'g' ? 0.18 : 0);
      case 'r': return C(0x6f7a48).lerp(C(0x8a8a58), n);
      case 'm': return C(0x34502c).lerp(C(0x4a5a34), n);
      case 'c': return C(0x5a7436).lerp(C(0x7a8040), n);
      case 'F': return (Math.floor(z / 6) % 2 ? C(0xa6ac5a) : C(0xc9b870)).lerp(C(0x9aa456), n * 0.4); // strips: stubble and grass
      case 'e': return C(0x4e5a30).lerp(C(0x6a5a38), n); // the hedge's floor: leaf litter
      case 'l': return C(0x78a04a).lerp(C(0xa8b060), n * 0.8);
      case 'M': return C(0x8a9a5a).lerp(C(0x9a9070), n);
      case 'p': case 'i': return y > -0.2 ? C(0x7a9050).lerp(C(0x9a9a60), n) : C(0x5a5640).lerp(C(0x6a6448), n); // bank, or the pond's mud
      case 'k': case 'n': return C(0x52603a).lerp(C(0x6a7040), n); // the Carr's mud and reed-roots
      case 'H': return (Math.floor(x / 5) % 2 ? C(0xa8a860) : C(0x8f9c50)).lerp(C(0xb8a868), n * 0.3); // tithe strips
      case 'T': return C(0x9a9a62).lerp(C(0x8a8a5a), n);
      case 'f': return C(0x7a8a4a).lerp(C(0x94985a), n);
      case 'B': return C(0x2e2a26).lerp(C(0x4a443c), n); // char
      case 'h': case 'a': return C(0x6e9448).lerp(C(0xa7a456), n * 0.8);
      default: return C(0x3e4a2c).lerp(C(0x56603a), n).lerp(C(0x6a5a3a), turn * 0.3); // the rim's wood floor
    }
  };
  const cols = [];
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) cols.push(ground(i, j));
  for (let j = 0; j < NZ - 1; j++) for (let i = 0; i < NX - 1; i++) {
    const x = kx(i), z = kz(j);
    if (x >= room.x0 && x + S <= room.x1 && z >= room.z0 && z + S <= room.z1) continue; // the stacks' slab
    if (holes.some((r) => x >= r.x0 && x + S <= r.x1 && z >= r.z0 && z + S <= r.z1)) continue;
    const v = j * NX + i, idx = [v, v + 1, v + NX + 1, v + NX];
    const p = [[x, z], [x + S, z], [x + S, z + S], [x, z + S]].map(([a, b], k) => V(a, H[idx[k]], b));
    B.quad(mats.grass, p[3], p[2], p[1], p[0], [cols[idx[3]], cols[idx[2]], cols[idx[1]], cols[idx[0]]], true, 3);
  }
  // beyond the rim, a skirt of wooded upland to the horizon (drawn, not felt)
  {
    const edge = C(0x3e4a2c), far = C(0x55603e), L = 520;
    const sk = (a, b, c, d) => B.quad(mats.grass, a, b, c, d, [edge, edge, far, far], false, 6);
    const x0 = kx(0), x1 = kx(NX - 1), z0 = kz(0), z1 = kz(NZ - 1), hy = 16;
    // one strip per edge segment, so the skirt meets the ground's edge exactly (four big quads left a crack of sky)
    const E = (i, j) => V(kx(i), H[j * NX + i], kz(j));
    const fx = (i) => -L + (kx(i) - x0) / (x1 - x0) * 2 * L, fz = (j) => -L + (kz(j) - z0) / (z1 - z0) * 2 * L;
    for (let i = 0; i < NX - 1; i++) {
      sk(E(i, 0), E(i + 1, 0), V(fx(i + 1), hy, -L), V(fx(i), hy, -L));
      sk(E(i + 1, NZ - 1), E(i, NZ - 1), V(fx(i), hy, L), V(fx(i + 1), hy, L));
    }
    for (let j = 0; j < NZ - 1; j++) {
      sk(E(0, j + 1), E(0, j), V(-L, hy, fz(j)), V(-L, hy, fz(j + 1)));
      sk(E(NX - 1, j), E(NX - 1, j + 1), V(L, hy, fz(j + 1)), V(L, hy, fz(j)));
    }
  }

  // ------------------------------------------------------------ water: flat, the colour of what's under it
  const sheet = (x0, x1, z0, z1, y, col) => {
    const pieces = [[x0, x1, z0, z1]];
    for (const r of [...holes, CROOM]) for (let k = pieces.length - 1; k >= 0; k--) {
      const [a, b, c, d] = pieces[k];
      if (r.x1 <= a || r.x0 >= b || r.z1 <= c || r.z0 >= d) continue;
      pieces.splice(k, 1);
      if (r.z0 > c) pieces.push([a, b, c, r.z0]);
      if (r.z1 < d) pieces.push([a, b, r.z1, d]);
      const m0 = Math.max(c, r.z0), m1 = Math.min(d, r.z1);
      if (r.x0 > a) pieces.push([a, r.x0, m0, m1]);
      if (r.x1 < b) pieces.push([r.x1, b, m0, m1]);
    }
    for (const [a, b, c, d] of pieces) B.quad(mats.water, V(a, y, d), V(b, y, d), V(b, y, c), V(a, y, c), col, false, 4);
  };
  for (let r = 0; r < 8; r++) for (let c = 0; c < 16; c++) {
    const g = glyph(c, r), x0 = cellX(c), z0 = cellZ(r);
    if (g === 'p' || g === 'i') sheet(x0, x0 + CW, z0, z0 + CD, WATER.pond, C(0x5e7a84));
    if (g === 'k' || g === 'n') sheet(x0, x0 + CW, z0, z0 + CD, WATER.carr, C(0x58684e));
  }
  for (let k = 0; k < 28; k++) { // the barrow's moat
    const a = (k / 28) * Math.PI * 2, b = ((k + 1) / 28) * Math.PI * 2, P = (r, t) => V(GB.x + r * Math.cos(t), WATER.moat, GB.z + r * Math.sin(t));
    B.quad(mats.water, P(8, a), P(8, b), P(12.6, b), P(12.6, a), C(0x56686a), false, 4);
  }

  // ------------------------------------------------------------ helpers for what stands on the land
  const box = (m, x, y0, z, w, h, d, col, o) => B.box(m, x, y0, z, w, h, d, col, o);
  const scatter = (glyphs, step, fn, salt = 0) => {
    let k = 0;
    for (let r = 0; r < 8; r++) for (let c = 0; c < 16; c++) {
      if (!glyphs.includes(glyph(c, r))) continue;
      for (let a = step / 2; a < CW; a += step) for (let b = step / 2; b < CD; b += step) {
        const x = cellX(c) + a + (hash(c * 97 + a | 0, r * 89 + b | 0 + salt) - 0.5) * step * 0.8;
        const z = cellZ(r) + b + (hash(r * 61 + b | 0, c * 53 + a | 0 + salt) - 0.5) * step * 0.8;
        if (glyphs.includes(glyphAt(x, z))) fn(x, z, hash(x * 7 | 0, z * 13 | 0), k++);
      }
    }
  };
  const leafCol = (base, x, z, k = 0) => C(base).lerp(C(0xc8862a), Math.min(1, noise(x + k, z) * 0.5 + turn * 0.6) * 0.6);
  const leafy = (x, z, s, base = 0x6f8a3a) => {
    const y = height(x, z);
    box(mats.wood, x, y - 0.3, z, 0.7 * s, 4.5 * s, 0.7 * s, C(0x6a5a44), { ry: x });
    for (let k = 0; k < 3; k++) {
      const ox = (noise(k, x) - 0.5) * 3 * s, oz = (noise(z, k) - 0.5) * 3 * s;
      box(mats.leaf, x + ox, y + 3.6 * s + k * 0.6, z + oz, 3.4 * s, 2.6 * s, 3.4 * s, leafCol(base, x, z, k), { ry: k + x, solid: false, tex: 2.5 });
    }
  };
  // A branch drawn as stepped boxes from (x, y, z) out along angle t, climbing as it goes.
  const branch = (m, x, y, z, t, len, rise, th, col) => {
    const n = Math.max(2, Math.round(len / 1.2));
    for (let k = 0; k < n; k++) {
      const f = (k + 0.5) / n;
      box(m, x + Math.cos(t) * len * f, y + rise * f, z + Math.sin(t) * len * f, th, th * 1.6, len / n + 0.2, col, { ry: Math.PI / 2 - t, solid: false });
    }
  };
  const deadElm = (x, z, s, nests = 2) => {
    const y = height(x, z), H2 = 13 * s, col = C(0x5a5248);
    box(mats.wood, x, y - 0.4, z, 1.0 * s, H2, 1.0 * s, tint(0x5e564c, noise(x, z)), { ry: x });
    for (let k = 0; k < 5; k++) {
      const t = k * 2.4 + x, at = y + H2 * (0.45 + k * 0.11);
      branch(mats.wood, x, at, z, t, 3.5 * s + k * 0.3, 2.2 * s, 0.32 * s, col);
      if (k < nests) box(mats.wood, x + Math.cos(t) * 2.4 * s, at + 1.2 * s, z + Math.sin(t) * 2.4 * s, 1.1, 0.6, 1.1, C(0x2a2622), { ry: k, solid: false }); // rooks' nests
    }
  };
  const pollard = (x, z, s, y = height(x, z)) => {
    box(mats.wood, x, y - 0.5, z, 1.5 * s, 3.6 * s + 0.5, 1.5 * s, tint(0x6a604e, noise(x, z)), { ry: x });
    box(mats.wood, x, y + 3.4 * s, z, 2.0 * s, 0.7 * s, 2.0 * s, C(0x5e5444), { ry: x + 0.4, solid: false }); // the bolling
    for (let k = 0; k < 9; k++) {
      const t = k * 0.7 + x, len = (2.4 + noise(k, x) * 1.6) * s;
      branch(mats.wood, x, y + 3.9 * s, z, t, len * 0.35, len, 0.12 * s, C(0x8a7a50));
      box(mats.leaf, x + Math.cos(t) * len * 0.4, y + 3.9 * s + len * 0.8, z + Math.sin(t) * len * 0.4, 1.2 * s, 1.6 * s, 1.2 * s, leafCol(0x8aa060, x, z, k), { ry: k, solid: false, tex: 2.5 });
    }
  };
  const seg = (m, ax, az, bx, bz, y0, hgt, thick, col, { gaps = 0, solid = true, jitter = 0.4 } = {}) => {
    // boxes along a line from (ax, az) to (bx, bz); with gaps, every other stretch is left open
    const L = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / L, uz = (bz - az) / L, ry = Math.atan2(ux, uz);
    const piece = gaps ? 3.6 : 3.2, stride = gaps ? 3.6 + gaps : 3.2;
    for (let s = 0; s < L - 0.2; s += stride) {
      const e = Math.min(L, s + piece), mid = (s + e) / 2, x = ax + ux * mid, z = az + uz * mid, n = noise(x * 0.5, z * 0.5);
      const y = typeof y0 === 'function' ? y0(x, z) : y0;
      box(m, x - uz * (n - 0.5) * jitter, y, z + ux * (n - 0.5) * jitter, thick + n * 0.5, hgt + n * 0.9, e - s + 0.5, tint(col, n, 0.18), { ry, solid, tex: 2.5 });
    }
  };
  const onGround = (x, z) => height(x, z) - 0.4;

  // ------------------------------------------------------------ the Long Hedge, row 6: a place you walk inside
  // "For animals, hedgerows are full of life - they ARE a commons" (Jason). Its faces are open where a way goes into it
  // (the fields, the Library's south gate, Lammas Field, the Carr) and close where none does.
  const HZ0 = cellZ(5), HZ1 = cellZ(6), HMID = (HZ0 + HZ1) / 2;
  const LANE_A = { x: south ? south.at : 0, z: HZ0 }, LANE_B = { x: cellX(7.65), z: HZ1 }; // the mill lane
  const CUT = { x: cellX(1.5), half: 2.2 }; // the bramble cut, Mistwood to Lammas Field
  const ARCH_H = { z: HMID, half: 2.5 }; // the living arch over the Holloway
  const laneD = (x, z) => { // distance from the mill lane's centre line
    const dx = LANE_B.x - LANE_A.x, dz = LANE_B.z - LANE_A.z, t = Math.min(1, Math.max(0, ((x - LANE_A.x) * dx + (z - LANE_A.z) * dz) / (dx * dx + dz * dz)));
    return Math.hypot(x - LANE_A.x - t * dx, z - LANE_A.z - t * dz);
  };
  const HEDGE = 0x47652e;
  const faceTop = (x, z) => onGround(x, z);
  // north face, by column: what lies north of each hedge cell
  for (let c = 0; c < 15; c++) {
    if (c === 10) continue; // K6: the gorge
    const north = placeOf(c, 4), southP = placeOf(c, 6), x0 = cellX(c), x1 = x0 + CW;
    if (north !== 'library') {
      const t = BORDER[['hedge', north].sort().join('|')];
      if (c === 1) { // the cut's mouth
        seg(mats.leaf, x0, HZ0 + 1.2, CUT.x - CUT.half - 0.4, HZ0 + 1.2, faceTop, 3.9, 2.4, HEDGE);
        seg(mats.leaf, CUT.x + CUT.half + 0.4, HZ0 + 1.2, x1, HZ0 + 1.2, faceTop, 3.9, 2.4, HEDGE);
      } else seg(mats.leaf, x0, HZ0 + 1.2, x1, HZ0 + 1.2, faceTop, 3.9, 2.4, HEDGE, { gaps: t === 'hedge-open' ? 2.6 : 0 });
    }
    const ts = BORDER[['hedge', southP].sort().join('|')];
    const sx = [[x0, x1]];
    if (c === 1) sx.splice(0, 1, [x0, CUT.x - CUT.half - 0.4], [CUT.x + CUT.half + 0.4, x1]);
    if (c === 7) sx.splice(0, 1, [x0, LANE_B.x - 2.6], [LANE_B.x + 2.6, x1]);
    for (const [a, b] of sx) seg(mats.leaf, a, HZ1 - 1.2, b, HZ1 - 1.2, faceTop, 3.9, 2.4, HEDGE, { gaps: ts === 'hedge-open' ? 2.6 : 0 });
  }
  // the ends: against the gorge either side of the arch, and against the Burning
  for (const x of [GX0 - 1.2, GX1 + 1.2]) {
    seg(mats.leaf, x, HZ0, x, ARCH_H.z - ARCH_H.half - 0.3, faceTop, 3.9, 2.4, HEDGE);
    seg(mats.leaf, x, ARCH_H.z + ARCH_H.half + 0.3, x, HZ1, faceTop, 3.9, 2.4, HEDGE);
  }
  seg(mats.leaf, cellX(15) - 1.2, HZ0, cellX(15) - 1.2, HZ1, faceTop, 3.9, 2.4, 0x3a3a26); // scorched, where it meets the Burning
  // the mill lane's sides through the hedge's southern half (its northern half opens into the hedge)
  {
    const t0 = 0.5, P = (t, o) => { const dx = LANE_B.x - LANE_A.x, dz = LANE_B.z - LANE_A.z, L = Math.hypot(dx, dz); return [LANE_A.x + dx * t + (dz / L) * o, LANE_A.z + dz * t - (dx / L) * o]; };
    for (const o of [-2.6, 2.6]) { const [ax, az] = P(t0, o), [bx, bz] = P(1, o); seg(mats.leaf, ax, az, bx, bz, faceTop, 3.9, 1.8, HEDGE); }
  }
  // the cut's sides, the whole way through
  for (const o of [-1, 1]) seg(mats.leaf, CUT.x + o * (CUT.half + 1.1), HZ0 + 1.2, CUT.x + o * (CUT.half + 1.1), HZ1 - 1.2, faceTop, 3.9, 1.8, HEDGE);
  // stems inside, and the roof of leaves over it all
  const clearOfLanes = (x, z, m = 2.6) => laneD(x, z) > m + 0.4 && Math.abs(x - CUT.x) > CUT.half + 2 && !(x > UTRENCH.x0 - 2 && x < UTRENCH.x1 + 2 && z < UTRENCH.z1 + 1);
  scatter('e', 4, (x, z, n) => {
    if (z < HZ0 + 3 || z > HZ1 - 3 || !clearOfLanes(x, z)) return;
    const y = height(x, z), w = 0.45 + n * 0.45;
    box(mats.wood, x, y - 0.3, z, w, 5.4, w, tint(0x5c4e3a, n), { ry: n * 3 });
  }, 11);
  for (let x = cellX(0) + 2; x < cellX(15); x += 4.5) for (let z = HZ0 + 1.5; z < HZ1; z += 4.5) {
    const n = noise(x * 0.3, z * 0.3), y = (x > GX0 && x < GX1) ? 0.5 : height(x, z);
    box(mats.leaf, x, y + 4.4 + n * 0.8, z, 5.6, 2.2 + n, 5.6, leafCol(0x55762f, x, z), { ry: n, solid: false, tex: 2.5 });
  }
  // the living arch over the Holloway at K6: the hedge grown across the gorge, its top a way along the hedge
  {
    const ax = GX0 - 2, bx = GX1 + 2, y = 0.5, z0 = ARCH_H.z - ARCH_H.half, z1 = ARCH_H.z + ARCH_H.half;
    B.feel(V(ax, y, z1), V(bx, y, z1), V(bx, y, z0), V(ax, y, z0));
    for (let x = ax; x < bx; x += 2.2) {
      const n = noise(x, 3);
      box(mats.wood, x + 1.1, y - 1.1, ARCH_H.z, 2.3, 1.1, z1 - z0, tint(0x5a4c36, n), { solid: false, tex: 1.6 });
      for (const k of [0, 1]) box(mats.wood, x + 0.6 + k, y - 1.1 - 1 - n * 2.5, ARCH_H.z + (n - 0.5) * 3, 0.2, 1 + n * 2.5, 0.2, C(0x4e4232), { solid: false }); // what hangs below
    }
    for (const z of [z0 - 0.5, z1 + 0.5]) seg(mats.leaf, ax, z, bx, z, y - 0.2, 2.4, 1.0, HEDGE);
  }

  // ------------------------------------------------------------ borders that close with something built
  const along = (c, r, side) => { // the edge of cell (c, r) on one side, as two points
    const x0 = cellX(c), x1 = x0 + CW, z0 = cellZ(r), z1 = z0 + CD;
    return { n: [x0, z0, x1, z0], s: [x0, z1, x1, z1], w: [x0, z0, x0, z1], e: [x1, z0, x1, z1] }[side];
  };
  const inset = ([ax, az, bx, bz], o) => (az === bz ? [ax, az + o, bx, bz + o] : [ax + o, az, bx + o, bz]);
  // the dyke: a drystone wall between the glow-worm meadow and the Rookery (C2|D2)
  seg(mats.stone, ...along(2, 1, 'e'), onGround, 2.2, 1.0, 0x9a9a8a, { jitter: 0.1 });
  // the thicket on the hill's foot, where the Carr lies below with no way down (M5|N5), open where the tithe road goes
  {
    const [ax, az, bx, bz] = inset(along(12, 4, 'e'), -1.3);
    seg(mats.leaf, ax, az, ax, CAUSE.z - 2.8, onGround, 3.2, 2.2, 0x3c4628);
    seg(mats.leaf, bx, CAUSE.z + 2.8, bx, bz, onGround, 3.2, 2.2, 0x3c4628);
  }
  // the revetment under the Tithe Barn (M3/M4): masonry, and too high
  for (let x = cellX(12); x < cellX(13) - 0.1; x += 4) {
    const b0 = height(x + 2, cellZ(3) + 1.5) - 0.4, top = height(x + 2, cellZ(3) - 2) + 1.3;
    box(mats.stone, x + 2, b0, cellZ(3) - 0.6, 4.05, top - b0, 1.4, tint(0x7e8270, noise(x, 4), 0.12), { tex: 2 });
    box(mats.stone, x + 0.2, b0, cellZ(3) + 0.4, 1.0, top - b0 - 1.2, 1.0, C(0x737866)); // a buttress
  }
  // the bank's second face, where Tithe Hill comes down at N4 (hill|hillfoot: the pole)
  for (let z = cellZ(3); z < cellZ(4) - 0.1; z += 4) {
    const b0 = height(cellX(13) - 1.6, z + 2) - 0.4, top = height(cellX(13) + 3.2, z + 2);
    box(mats.stone, cellX(13) + 1.5, b0, z + 2, 3.05, top - b0, 4.05, tint(0x8e9a7e, noise(z, 9), 0.15), { tex: 2 });
  }
  // the millpond's dam, along the gorge (holloway|mill)
  box(mats.stone, GX0 - 0.4, -3.4, (cellZ(6) + cellZ(8)) / 2, 1.6, 4.1, cellZ(8) - cellZ(6), C(0x8a8a78), { tex: 2 });

  // ------------------------------------------------------------ gates: obstacles that go when the world opens a way
  const gates = [];
  const gate = (way, what, draw) => { const G = new Builder(); draw(G); gates.push({ way, what, builder: G }); };
  const bramble = (G, ax, az, bx, bz, hgt = 3.4) => {
    const L = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / L, uz = (bz - az) / L;
    for (let s = 0; s < L; s += 1.1) for (let k = 0; k < 2; k++) {
      const x = ax + ux * s + uz * (k - 0.5) * 1.2, z = az + uz * s - ux * (k - 0.5) * 1.2, n = noise(x * 0.9, z * 0.9);
      G.box(mats.leaf, x, height(x, z) - 0.3, z, 1.5 + n * 0.6, hgt * (0.7 + n * 0.5), 1.5 + n * 0.6, k ? C(0x4a3640) : C(0x3e4a2e), { ry: n * 3, tex: 1.4 });
    }
  };
  // fields|mistwood: the brambles along the Mistwood's edge, with the one stretch the billhook cuts (C4|D4)
  {
    const [ax, az, , ] = inset(along(2, 2, 'e'), -1.2), bz = cellZ(5);
    const cut0 = cellZ(3.5) - 3, cut1 = cellZ(3.5) + 3;
    for (const [a, b] of [[az, cut0], [cut1, bz]]) {
      for (let z = a; z < b; z += 1.1) for (let k = 0; k < 2; k++) {
        const x = ax - k * 1.1, n = noise(x * 0.9, z * 0.9);
        box(mats.leaf, x, height(x, z) - 0.3, z, 1.6 + n * 0.6, 3.4 * (0.75 + n * 0.5), 1.6, k ? C(0x4a3640) : C(0x3e4a2e), { ry: n * 3, tex: 1.4 });
      }
    }
    gate('way/fields/mistwood', 'brambles', (G) => bramble(G, ax, cut0, ax, cut1));
  }
  gate('way/lammas/mistwood', 'brambles', (G) => bramble(G, CUT.x - CUT.half, HMID, CUT.x + CUT.half, HMID));
  gate('way/hedge/underhedge', 'brambles', (G) => bramble(G, UTRENCH.x0, UTRENCH.z0 + 0.8, UTRENCH.x1, UTRENCH.z0 + 0.8, 2.6));
  // the fire's edge: Tally's crews burnt column P before the page woke, and it holds until Ash (way/carr/burning,
  // way/hillfoot/burning)
  const windrow = (G, ax, az, bx, bz) => {
    const L = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / L, uz = (bz - az) / L;
    for (let s = 0; s < L; s += 1.6) {
      const x = ax + ux * s, z = az + uz * s, n = noise(x * 0.7, z * 0.7), y = height(x, z);
      G.box(mats.wood, x, y - 0.3, z, 1.8, 1.6 + n * 1.2, 1.8, tint(0x2a2420, n), { ry: n * 4, tex: 1.4 });
      G.box(mats.ember, x + (n - 0.5), y + 1.3 + n * 1.2, z, 0.5, 0.9 + n, 0.5, C(n > 0.5 ? 0xff7a2a : 0xffb040), { ry: n * 2, solid: false });
      if (n > 0.6) G.box(mats.smoke, x, y + 3, z, 2.4, 9 + n * 6, 2.4, C(0x6a625a), { ry: n, solid: false });
    }
  };
  gate('way/carr/burning', 'fire', (G) => {
    const x = cellX(15) + 1.2;
    windrow(G, x, cellZ(3), x, cellZ(5)); windrow(G, x, cellZ(6), x, cellZ(8));
  });
  gate('way/hillfoot/burning', 'fire', (G) => windrow(G, cellX(15) - 2, CAUSE.z - 2.4, cellX(15) - 2, CAUSE.z + 2.4));
  // the culvert's grate, in the gorge at K7 (way/holloway/culvert: the mattock)
  gate('way/holloway/culvert', 'grate', (G) => {
    for (let z = NOTCH.z0 + 0.2; z < NOTCH.z1; z += 0.5) G.box(mats.stone, CROOM.x0 - 0.2, -LANE, z, 0.18, LANE - 2.6, 0.16, C(0x3a3632));
    for (const y of [-5, -3.6]) G.box(mats.stone, CROOM.x0 - 0.2, y, (NOTCH.z0 + NOTCH.z1) / 2, 0.22, 0.2, NOTCH.z1 - NOTCH.z0, C(0x3a3632));
  });

  // ------------------------------------------------------------ rooms below, and ways down to them
  const zones = [];
  const roomBox = (place, R, open = {}) => {
    const { x0, x1, z0, z1, floor: f, ceil } = R, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, hgt = ceil - f, col = C(0x7a786a);
    box(mats.flag, cx, f - 0.3, cz, x1 - x0, 0.3, z1 - z0, C(0x8a8676));
    box(mats.stone, cx, ceil, cz, x1 - x0 + 1.2, 0.4, z1 - z0 + 1.2, C(0x6e6c60), { bottom: true });
    const wall = (side, a, b) => {
      const gaps = (open[side] || []).slice().sort((p, q) => p[0] - q[0]), spans = [];
      let s = a;
      for (const [g0, g1] of gaps) { if (g0 > s) spans.push([s, g0]); s = Math.max(s, g1); }
      if (s < b) spans.push([s, b]);
      for (const [p, q] of spans) {
        if (side === 'w' || side === 'e') box(mats.stone, side === 'w' ? x0 - 0.3 : x1 + 0.3, f, (p + q) / 2, 0.6, hgt, q - p, col);
        else box(mats.stone, (p + q) / 2, f, side === 'n' ? z0 - 0.3 : z1 + 0.3, q - p, hgt, 0.6, col);
      }
    };
    wall('n', x0 - 0.6, x1 + 0.6); wall('s', x0 - 0.6, x1 + 0.6); wall('w', z0, z1); wall('e', z0, z1);
    zones.push({ place, test: (p) => inRect(p.x, p.z, R) && p.y > f - 1 && p.y < ceil });
  };
  const trench = (place, R, axis, yA, yB) => { // an open-topped ramp between stone walls
    const col = C(0x8a8676), wcol = C(0x7e7c6e);
    if (axis === 'x') {
      B.quad(mats.flag, V(R.x0, yA, R.z1), V(R.x1, yB, R.z1), V(R.x1, yB, R.z0), V(R.x0, yA, R.z0), col, true);
      for (const z of [R.z0, R.z1]) for (let x = R.x0; x < R.x1 - 0.1; x += 2) {
        const yf = Math.min(yA, yB) + ((x - R.x0) / (R.x1 - R.x0)) * Math.abs(yB - yA), top = Math.max(height(x + 1, z), height(x + 1, z + (z === R.z0 ? -1.2 : 1.2))) + 0.5;
        box(mats.stone, x + 1, yf - 0.5, z, 2.02, top - yf + 0.5, 0.8, wcol);
      }
    } else {
      B.quad(mats.flag, V(R.x0, yA, R.z0), V(R.x0, yB, R.z1), V(R.x1, yB, R.z1), V(R.x1, yA, R.z0), col, true);
      for (const x of [R.x0, R.x1]) for (let z = R.z0; z < R.z1 - 0.1; z += 2) {
        const yf = yA + ((z + 1 - R.z0) / (R.z1 - R.z0)) * (yB - yA), top = height(x, z + 1) + 0.5;
        box(mats.stone, x, Math.min(yf, yA) - 0.5, z + 1, 0.8, top - Math.min(yf, yA) + 0.5, 2.02, wcol);
      }
    }
    zones.push({ place, test: (p) => inRect(p.x, p.z, R) && p.y < Math.max(yA, yB) + 1.5 && p.y < height(p.x, p.z) + 1.5 });
  };
  // the culvert: its grate opens on the gorge (the mattock), its outfall on the Carr, open from the first minute
  roomBox('place/culvert', CROOM, { w: [[NOTCH.z0, NOTCH.z1]], e: [[CTRENCH.z0, CTRENCH.z1]] });
  trench('place/culvert', CTRENCH, 'x', -LANE, -0.9);
  // the mouth's sides, from the gorge's lip to the room: past the lip their level tops were a ledge into the gorge
  for (const z of [NOTCH.z0 - 0.4, NOTCH.z1 + 0.4]) box(mats.stone, (GX1 + 0.05 + NOTCH.x1 + 1) / 2, -LANE - 0.3, z, NOTCH.x1 + 1 - GX1 - 0.05, LANE - 0.6, 0.8, C(0x848272));
  box(mats.stone, CROOM.x0 - 0.5, -2.6, (NOTCH.z0 + NOTCH.z1) / 2, 1.2, 1.4, NOTCH.z1 - NOTCH.z0 + 1.6, C(0x8a8878)); // its lintel
  zones.push({ place: 'place/holloway', test: (p) => inRect(p.x, p.z, NOTCH) && p.y < -3 }); // the mouth is the gorge's
  // the Underhedge, under the hedge at E6 (the billhook clears its mouth)
  trench('place/underhedge', UTRENCH, 'z', 0.5, UROOM.floor);
  roomBox('place/underhedge', UROOM, { n: [[UTRENCH.x0, UTRENCH.x1]] });
  // the barrow halls, under the great barrow, and the Delvings below them (a way between them, free)
  const BH = { x0: GB.x - 3, x1: GB.x + 3, z0: GB.z - 3, z1: GB.z + 3, floor: 3.5, ceil: 6 };
  const DR = { x0: GB.x - 1.2, x1: GB.x + 1.2, z0: BH.z1, z1: BH.z1 + 14 };
  const DV = { x0: GB.x - 6, x1: GB.x + 6, z0: DR.z1, z1: DR.z1 + 8, floor: -4, ceil: -1.4 };
  roomBox('place/barrowhalls', BH, { s: [[DR.x0, DR.x1]] });
  roomBox('place/delvings', DV, { n: [[DR.x0, DR.x1]] });
  { // the stair down, roofed in the chalk
    B.quad(mats.flag, V(DR.x0, BH.floor, DR.z0), V(DR.x0, DV.floor, DR.z1), V(DR.x1, DV.floor, DR.z1), V(DR.x1, BH.floor, DR.z0), C(0x8a8676), true);
    for (let z = DR.z0; z < DR.z1; z += 2) {
      const yf = BH.floor + ((z + 1 - DR.z0) / (DR.z1 - DR.z0)) * (DV.floor - BH.floor);
      for (const x of [DR.x0 - 0.3, DR.x1 + 0.3]) box(mats.stone, x, yf - 1.5, z + 1, 0.6, 5, 2.02, C(0x7a786a));
      box(mats.stone, GB.x, yf + 2.6, z + 1, DR.x1 - DR.x0 + 1.2, 0.4, 2.02, C(0x6e6c60), { bottom: true });
    }
    zones.push({ place: 'place/barrowhalls', test: (p) => inRect(p.x, p.z, DR) && p.y < BH.floor + 2.5 && p.z < (DR.z0 + DR.z1) / 2 });
    zones.push({ place: 'place/delvings', test: (p) => inRect(p.x, p.z, DR) && p.y < BH.floor + 2.5 && p.z >= (DR.z0 + DR.z1) / 2 });
  }
  // the barrow's door, facing south over its moat (barrows|barrowhalls: the pole and a lantern)
  {
    const z = GB.z + 6.2, y = height(GB.x, z);
    for (const o of [-1.3, 1.3]) box(mats.stone, GB.x + o, y - 0.5, z, 0.8, 3.2, 0.8, C(0x9a9888));
    box(mats.stone, GB.x, y + 2.7, z, 3.6, 0.7, 1.0, C(0x8e8c7e));
    box(mats.stone, GB.x, y - 0.5, z - 0.3, 1.9, 3.2, 0.3, C(0x1e1c18));
  }
  // the Springhead, deep under M2 (from the great pollard with a lantern; up to the granary with the rope)
  const SH = { x0: cellX(12.5) - 6, x1: cellX(12.5) + 6, z0: cellZ(1.5) - 4, z1: cellZ(1.5) + 4, floor: -2, ceil: 1 };
  roomBox('place/springhead', SH);
  box(mats.water, (SH.x0 + SH.x1) / 2, SH.floor - 0.25, (SH.z0 + SH.z1) / 2, 4, 0.2, 3, C(0x6a8a94), { solid: false }); // the spring

  // ------------------------------------------------------------ the corridors
  // the mill lane: library at its north end, the mill at its south
  zones.push({ place: null, test: (p) => laneD(p.x, p.z) < 2.6 && p.z > HZ0 && p.z < HZ1 && p.y > -1.5, by: (p) => (p.z < HMID ? 'place/library' : 'place/mill') });
  B.quad(mats.flag, ...(() => { const dx = LANE_B.x - LANE_A.x, dz = LANE_B.z - LANE_A.z, L = Math.hypot(dx, dz), ox = (dz / L) * 1.3, oz = (-dx / L) * 1.3;
    return [V(LANE_A.x - ox, height(LANE_A.x, LANE_A.z) + 0.03, LANE_A.z - oz), V(LANE_B.x - ox, height(LANE_B.x, LANE_B.z) + 0.03, LANE_B.z - oz), V(LANE_B.x + ox, height(LANE_B.x, LANE_B.z) + 0.03, LANE_B.z + oz), V(LANE_A.x + ox, height(LANE_A.x, LANE_A.z) + 0.03, LANE_A.z + oz)]; })(), C(0xa8a48a), false);
  // the bramble cut: Mistwood to the north, Lammas Field to the south
  zones.push({ place: null, test: (p) => Math.abs(p.x - CUT.x) < CUT.half + 0.5 && p.z > HZ0 && p.z < HZ1, by: (p) => (p.z < HMID ? 'place/mistwood' : 'place/lammas') });
  // the living arch is the hedge's
  zones.push({ place: 'place/hedge', test: (p) => p.x > GX0 - 0.5 && p.x < GX1 + 0.5 && Math.abs(p.z - ARCH_H.z) < ARCH_H.half + 0.6 && p.y > -2.5 });
  // the chalk arch: the high road from the scar crosses the Holloway onto Tithe Hill (way/ridge/hill)
  const ARCH_R = { z: cellZ(1), half: 3, x0: GX0 - 3, x1: GX1 + 3 };
  {
    const ya = height(ARCH_R.x0, ARCH_R.z), yb = height(ARCH_R.x1, ARCH_R.z), z0 = ARCH_R.z - ARCH_R.half, z1 = ARCH_R.z + ARCH_R.half, chalk = 0xd2ccb4;
    const Y = (x) => ya + ((x - ARCH_R.x0) / (ARCH_R.x1 - ARCH_R.x0)) * (yb - ya);
    B.quad(mats.stone, V(ARCH_R.x0, ya, z1), V(ARCH_R.x1, yb, z1), V(ARCH_R.x1, yb, z0), V(ARCH_R.x0, ya, z0), C(0xc8c2a6), true);
    for (let x = ARCH_R.x0; x < ARCH_R.x1; x += 2) { // the span, deepest at its piers
      const mid = x + 1, d = Math.min(mid - GX0, GX1 - mid), drop = 2.2 + Math.max(0, 6 - d) * 1.6;
      box(mats.stone, mid, Y(mid) - drop - 0.05, ARCH_R.z, 2.05, drop, z1 - z0, tint(chalk, noise(mid, 1), 0.1), { solid: d < 2, tex: 2 });
    }
    for (const x of [GX0 + 1.5, GX1 - 1.5]) box(mats.stone, x, -LANE - 0.5, ARCH_R.z, 3, Y(x) - 3 + LANE, z1 - z0 + 0.4, C(0xc4bea4), { tex: 2 }); // piers
    const mid = (GX0 + GX1) / 2;
    zones.push({ place: null, test: (p) => p.x > ARCH_R.x0 - 0.5 && p.x < ARCH_R.x1 + 0.5 && Math.abs(p.z - ARCH_R.z) < ARCH_R.half + 0.5 && p.y > Y(Math.min(ARCH_R.x1, Math.max(ARCH_R.x0, p.x))) - 3,
      by: (p) => (p.x < mid ? 'place/ridge' : 'place/hill') });
  }
  // the tithe road: a causeway over the Carr, the hill's foot to the Burning, between hurdles
  {
    const mid = cellX(14);
    for (const o of [-2.5, 2.5]) for (let x = CAUSE.x0 + 0.5; x < cellX(15) - 3; x += 2.6) {
      const z = CAUSE.z + o, y = height(x + 1.3, CAUSE.z);
      box(mats.wood, x + 1.3, y - 0.2, z, 2.5, 1.3, 0.22, tint(0x8a7450, noise(x, o)), { tex: 1.4 }); // a hurdle
      box(mats.wood, x, y - 0.4, z, 0.25, 1.7, 0.25, C(0x6a5a40), { solid: false });
    }
    zones.push({ place: null, test: (p) => p.x > CAUSE.x0 && p.x < cellX(15) && Math.abs(p.z - CAUSE.z) < 2.6 && p.y > -0.7, by: (p) => (p.x < mid ? 'place/hillfoot' : 'place/burning') });
  }

  // ------------------------------------------------------------ Tithe Hill: the granary, the barn, the gallery
  const BARN = { x: cellX(12.6), z: cellZ(2.5), w: 14, d: 9 }, bg = height(BARN.x, BARN.z);
  {
    const { x, z, w, d } = BARN, wood = 0x7a6248, roof = 0x6e6250;
    box(mats.wood, x, bg - 0.6, z, w, 5.6, d, tint(wood, 0.5), { tex: 2 });
    for (const o of [-1, 1]) { // the roof, a ridge running east to west
      const zA = z + o * (d / 2 + 0.8), a = V(x - w / 2 - 0.6, bg + 4.8, zA), b = V(x + w / 2 + 0.6, bg + 4.8, zA), c = V(x + w / 2 + 0.6, bg + 10, z), e = V(x - w / 2 - 0.6, bg + 10, z);
      if (o < 0) B.quad(mats.slate, b, a, e, c, C(roof), true); else B.quad(mats.slate, a, b, c, e, C(roof), true);
    }
    for (const sx of [-1, 1]) { // the gables
      const X = x + sx * (w / 2), A = V(X, bg + 5, z - d / 2), Bv = V(X, bg + 5, z + d / 2), T2 = V(X, bg + 10, z);
      if (sx > 0) B.tri(mats.wood, A, T2, Bv, tint(wood, 0.4), true); else B.tri(mats.wood, Bv, T2, A, tint(wood, 0.4), true);
    }
    for (const sx of [-1, 1]) box(mats.wood, x + sx * (w / 2 + 0.02), bg - 0.2, z, 0.1, 4, 3.4, C(0x2a221a), { solid: false }); // the great doors, west and east
    box(mats.wood, x + w / 2 + 0.03, bg + 6.2, z, 0.1, 1.8, 1.6, C(0x2a221a), { solid: false }); // the loft door, high on the east gable (the rope)
    zones.push({ place: 'place/barnloft', test: (p) => Math.abs(p.x - x) < w / 2 && Math.abs(p.z - z) < d / 2 && p.y > bg + 4.5 });
  }
  const GRAN = { x: cellX(12.5), z: cellZ(0.45), w: 12, d: 9 }, gy = height(GRAN.x, GRAN.z) + 3.6;
  {
    const { x, z, w, d } = GRAN, wood = 0x8a7458;
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { // staddle stones: no rat climbs them
      const sx = x + a * 4.6, sz = z + b * 3.4, y = height(sx, sz);
      box(mats.stone, sx, y - 0.4, sz, 0.7, gy - y - 0.2, 0.7, C(0x9a988a));
      box(mats.stone, sx, gy - 0.75, sz, 1.8, 0.45, 1.8, C(0xa8a698));
    }
    box(mats.wood, x, gy - 0.3, z, w + 0.6, 0.35, d + 0.6, C(0x6a5a44), { bottom: true });
    const wall = (cx, cz, ww, dd) => box(mats.wood, cx, gy, cz, ww, 5.2, dd, tint(wood, noise(cx, cz)), { tex: 1.6 });
    wall(x, z - d / 2, w, 0.4); wall(x - w / 2, z, 0.4, d); wall(x + w / 2, z, 0.4, d);
    wall(x - w / 4 - 0.8, z + d / 2, w / 2 - 1.6, 0.4); wall(x + w / 4 + 0.8, z + d / 2, w / 2 - 1.6, 0.4); // the doorway faces the gallery
    box(mats.wood, x, gy + 3.4, z + d / 2, 3.2, 1.8, 0.4, tint(wood, 0.3));
    for (const o of [-1, 1]) {
      const zA = z + o * (d / 2 + 0.9), a = V(x - w / 2 - 0.7, gy + 5, zA), b = V(x + w / 2 + 0.7, gy + 5, zA), c = V(x + w / 2 + 0.7, gy + 10.5, z), e = V(x - w / 2 - 0.7, gy + 10.5, z);
      if (o < 0) B.quad(mats.slate, b, a, e, c, C(0x7a6a52), true); else B.quad(mats.slate, a, b, c, e, C(0x7a6a52), true);
    }
    for (const sx of [-1, 1]) { const X = x + sx * (w / 2), A = V(X, gy + 5.2, z - d / 2), Bv = V(X, gy + 5.2, z + d / 2), T2 = V(X, gy + 10.5, z); if (sx > 0) B.tri(mats.wood, A, T2, Bv, tint(wood, 0.4), true); else B.tri(mats.wood, Bv, T2, A, tint(wood, 0.4), true); }
    zones.push({ place: 'place/granary', test: (p) => Math.abs(p.x - x) < w / 2 && Math.abs(p.z - z) < d / 2 && p.y > gy - 1 });
    // its doors, shut until Red sky (way/barn/granary)
    gate('way/barn/granary', 'doors', (G) => { for (const o of [-0.8, 0.8]) G.box(mats.wood, x + o, gy, z + d / 2 + 0.05, 1.55, 3.3, 0.25, C(0x5a4632)); });
  }
  // the gallery: from the barn's north side up to the granary's door, on posts, between rails (way/barn/granary)
  {
    const za = BARN.z - BARN.d / 2 - 1.2, zb = GRAN.z + GRAN.d / 2 + 0.3, ya = height(BARN.x, za) + 0.05, x = GRAN.x, half = 1.3;
    B.quad(mats.wood, V(x - half, ya, za), V(x + half, ya, za), V(x + half, gy, zb), V(x - half, gy, zb), C(0x8a7050), true, 1.6);
    B.quad(mats.wood, V(x + half, ya - 0.3, za), V(x - half, ya - 0.3, za), V(x - half, gy - 0.3, zb), V(x + half, gy - 0.3, zb), C(0x5a4a36), false, 1.6);
    for (let z = za; z > zb; z -= 3) {
      const y = ya + ((za - z) / (za - zb)) * (gy - ya), g = height(x, z);
      for (const o of [-half, half]) {
        box(mats.wood, x + o, g - 0.3, z, 0.3, y - g + 0.3, 0.3, C(0x6a5a40), { solid: false });
        box(mats.wood, x + o * 1.05, y - 0.1, z - 1.5, 0.16, 1.1, 3.05, C(0x7a6648), { tex: 1.4 }); // the rails
      }
    }
    zones.push({ place: 'place/barn', test: (p) => Math.abs(p.x - x) < half + 0.4 && p.z < za + 0.5 && p.z > zb - 0.2 && p.y > height(p.x, p.z) + 0.6 });
  }

  // ------------------------------------------------------------ height inside a place
  // Hooks are where her rope will hold: a hoist, a limb. Each has the foot she throws from, the way up, and where she
  // stands at the top. Camps are where a crew sits when it's out in the open, so there is somewhere above it to be
  // (Jason, 2026-12-03: "I think it's time to introduce some verticality"). crews.js plays both.
  // `back` is the side of the fire they sit on, so the way in from there is at their backs.
  const hooks = [], camps = {};
  const campfire = (x, z) => {
    const y = height(x, z);
    for (let k = 0; k < 7; k++) { const a = (k / 7) * Math.PI * 2; box(mats.stone, x + Math.cos(a) * 0.75, y - 0.1, z + Math.sin(a) * 0.75, 0.4, 0.32, 0.4, tint(0x8a887c, noise(k, x)), { ry: a }); }
    for (let k = 0; k < 3; k++) box(mats.wood, x, y + 0.02 + k * 0.1, z, 0.16, 0.14, 1.1, C(0x3a2c20), { ry: k * 1.05 });
    for (const [ox, oz] of [[0, 0], [0.14, 0.1], [-0.12, 0.08]]) box(mats.ember, x + ox, y + 0.25, z + oz, 0.2, 0.45, 0.2, C(0xffa040), { solid: false, ry: ox * 9 });
  };

  // ------------------------------------------------------------ what grows and stands in each place
  // The Barrows: a ring of stones, and the downs' turf
  for (let k = 0; k < 9; k++) {
    const a = (k / 9) * Math.PI * 2, x = cellX(0.45) + Math.cos(a) * 5.5, z = cellZ(0.45) + Math.sin(a) * 5.5;
    box(mats.stone, x, height(x, z) - 0.4, z, 0.9, 2.4 + noise(k, 1) * 1.2, 0.6, tint(0x9a9a8c, noise(k, 2)), { ry: a });
  }
  // the glow-worm meadow: pale flowers in long grass
  scatter('g', 2.6, (x, z, n) => box(mats.leaf, x, height(x, z) - 0.05, z, 0.25, 0.5 + n * 0.5, 0.25, n > 0.5 ? C(0xe8e2c0) : C(0xa8b070), { solid: false, ry: n * 3 }), 3);
  // the Rookery: dead elms and the rooks' nests (clear of the chalk figure's slope)
  const FIG = { x: cellX(4.2), z: cellZ(1.55) };
  scatter('r', 8, (x, z, n) => { if (Math.hypot(x - FIG.x, z - FIG.z) > 11) deadElm(x, z, 0.85 + n * 0.4, n > 0.4 ? 2 : 0); }, 5);
  // a hare cut in the chalk on the Rookery's south slope, facing the fields: the hares' signpost (design: "giant
  // chalk-cut figures as signposts"; the hare is this slice's guess at what the hares would cut)
  {
    // each part in cells of about a pace, so the cut follows the ground instead of sinking into its bumps
    const part = (u0, v0, u1, v1) => {
      const P = (u, v) => V(FIG.x + u, height(FIG.x + u, FIG.z + v) + 0.08, FIG.z + v);
      const nu = Math.ceil(u1 - u0), nv = Math.ceil(v1 - v0);
      for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
        const a = u0 + (u1 - u0) * i / nu, b = u0 + (u1 - u0) * (i + 1) / nu, c = v0 + (v1 - v0) * j / nv, d = v0 + (v1 - v0) * (j + 1) / nv;
        B.quad(mats.flag, P(a, d), P(b, d), P(b, c), P(a, c), C(0xeeeadc), false, 4);
      }
    };
    part(-6, -1.4, 4, 1.6); part(-7.5, -0.6, -6, 1.2); part(-3, -2.4, 3, -1.4); // body, scut, back
    part(4, -2.6, 7.5, 0.6); part(5.2, -6.2, 6.2, -2.6); part(6.4, -5.6, 7.3, -2.6); // head and two long ears
    part(2.6, 1.6, 3.6, 4.4); part(3.6, 3.6, 6.2, 4.4); part(-5.5, 1.6, -4.3, 3.2); part(-8.6, 2.6, -4.3, 3.4); // forelegs reaching, hind legs pushing
  }
  // the scar: the high road along its top, and chalk breaking through
  for (let x = cellX(5) + 6; x < GX0 - 2; x += 3) {
    const z = cellZ(1) + Math.sin(x * 0.05) * 3;
    box(mats.flag, x, height(x, z) - 0.05, z, 2.9, 0.12, 2.6, tint(0xd6d0b8, noise(x, 1)), { solid: false, ry: Math.cos(x * 0.05) * 0.15 });
  }
  scatter('R', 7, (x, z, n) => { if (Math.abs(z - cellZ(1)) > 4) box(mats.grass, x, height(x, z) - 0.6, z, 1.2 + n * 2, 0.8 + n * 1.4, 1 + n * 1.6, tint(0xe0dac4, n), { ry: n * 3, tex: 3 }); }, 7);
  // the Mistwood: close, dark, tall
  scatter('m', 5.5, (x, z, n) => {
    const y = height(x, z), s = 0.9 + n * 0.5;
    box(mats.wood, x, y - 0.4, z, 0.8 * s, 9 * s, 0.8 * s, tint(0x3e3628, n), { ry: n * 3 });
    for (let k = 0; k < 3; k++) box(mats.leaf, x + (noise(k, x) - 0.5) * 3, y + (5.5 + k * 1.3) * s, z + (noise(z, k) - 0.5) * 3, 4 * s, 2.4 * s, 4 * s, leafCol(0x2e4a2a, x, z, k), { ry: k + n, solid: false, tex: 2.5 });
  }, 9);
  // the coppice: hazel stools, cut and grown again
  scatter('c', 4.5, (x, z, n) => {
    const y = height(x, z);
    for (let k = 0; k < 6; k++) {
      const a = k * 1.05 + n * 3, r = 0.35 + noise(k, n * 9) * 0.4, hh = 3.6 + noise(n * 7, k) * 2.4;
      box(mats.wood, x + Math.cos(a) * r, y - 0.2, z + Math.sin(a) * r, 0.18, hh, 0.18, C(0x7a6a50), { ry: a });
      if (k % 2) box(mats.leaf, x + Math.cos(a) * (r + 0.6), y + hh - 0.6, z + Math.sin(a) * (r + 0.6), 1.4, 1.1, 1.4, leafCol(0x6a8a3a, x, z, k), { solid: false, tex: 2.5 });
    }
  }, 13);
  // Lammas Field: haycocks on the meadow, and the orchard along its south side
  for (const [x, z] of [[cellX(1.4), cellZ(6.3)], [cellX(3.2), cellZ(6.6)], [cellX(4.6), cellZ(6.2)], [cellX(5.8), cellZ(6.7)]]) {
    const y = height(x, z);
    box(mats.leaf, x, y - 0.2, z, 2.6, 1.6, 2.6, C(0xc8b06a), { tex: 2.5 }); box(mats.leaf, x, y + 1.3, z, 1.6, 1.0, 1.6, C(0xbca460), { solid: false, tex: 2.5 });
  }
  for (let x = cellX(0) + 6; x < cellX(5.5); x += 8) for (let z = cellZ(7) + 4; z < cellZ(8) - 2; z += 7) {
    const tx = x + (noise(x, z) - 0.5) * 2, tz = z + (noise(z, x) - 0.5) * 2, y = height(tx, tz);
    box(mats.wood, tx, y - 0.3, tz, 0.45, 2.4, 0.45, C(0x6a5a44));
    box(mats.leaf, tx, y + 1.8, tz, 3, 1.9, 3, leafCol(0x6e8a3c, tx, tz), { solid: false, tex: 2.5 });
    for (let k = 0; k < 4; k++) box(mats.ember, tx + Math.cos(k * 1.6 + x) * 1.4, y + 2.1 + (k % 2) * 0.7, tz + Math.sin(k * 1.6 + x) * 1.4, 0.24, 0.24, 0.24, C(0xc0302a), { solid: false }); // apples
  }
  // the mill at H7, its wheel turning in the pond's edge
  {
    const mx = cellX(7.45), mz = cellZ(6.55), y = height(mx, mz);
    box(mats.stone, mx, y - 0.6, mz, 9, 5.6, 8, C(0x9c9a86), { tex: 2 });
    for (const o of [-1, 1]) {
      const zA = mz + o * 4.7, a = V(mx - 5.1, y + 4.8, zA), b = V(mx + 5.1, y + 4.8, zA), c = V(mx + 5.1, y + 8.2, mz), e = V(mx - 5.1, y + 8.2, mz);
      if (o < 0) B.quad(mats.slate, b, a, e, c, C(0x7a808a), true); else B.quad(mats.slate, a, b, c, e, C(0x7a808a), true);
    }
    for (const sx of [-1, 1]) { const X = mx + sx * 4.5, A = V(X, y + 5, mz - 4), Bv = V(X, y + 5, mz + 4), T2 = V(X, y + 8.2, mz); if (sx > 0) B.tri(mats.stone, A, T2, Bv, C(0x9a9884), true); else B.tri(mats.stone, Bv, T2, A, C(0x9a9884), true); }
    box(mats.wood, mx - 4.52, y - 0.2, mz + 1, 0.1, 2.6, 1.6, C(0x2a221a), { solid: false }); // its door, to the west
    const wx = mx + 6.2, wy = WATER.pond + 0.8;
    for (let k = 0; k < 12; k++) { // the wheel
      const a = (k / 12) * Math.PI * 2;
      box(mats.wood, wx, wy + Math.sin(a) * 3 - 0.1, mz + Math.cos(a) * 3, 1.4, 0.25, 1.4, C(0x6a5a40), { solid: false });
      box(mats.wood, wx, wy + Math.sin(a) * 1.5 - 0.1, mz + Math.cos(a) * 1.5, 0.3, 0.2, 3, C(0x5a4a34), { ry: 0, solid: false });
    }
    box(mats.wood, wx, wy - 0.2, mz, 1.8, 0.4, 0.4, C(0x4a3e2e), { solid: false });
    // its hoist, on the pond side: a loft door in the south wall and a beam over it, out of sight of the lane
    const hx = mx - 2, hz = mz + 6.1, hy = y + 6.9;
    box(mats.wood, hx, hy, mz + 4.2, 0.35, 0.35, 5, C(0x5a4830), { solid: false });
    box(mats.wood, hx, y + 3.0, mz + 4.05, 1.7, 1.9, 0.12, C(0x2a221a), { solid: false });
    hooks.push({ place: 'place/mill', name: "the mill's hoist", foot: V(hx, height(hx, hz), hz), hold: V(hx, hy, hz), over: V(hx, hy + 0.3, hz), top: V(hx, y + 4.8 + 3.4 * (1.6 / 4.7) + 0.1, mz + 3.1), high: y + 4.4 });
    const cx = mx - 3.4, cz = mz - 6.9; // midway between the lane's hedge and the wall: any nearer the hedge and half of them sit in it
    campfire(cx, cz);
    camps['place/mill'] = { x: cx, z: cz, back: -0.6, walk: [[cx + 0.6, cz - 2.3], [cx - 7.4, cz - 0.6]], ridge: V(mx, y + 8.3, mz) };
  }
  // Heronsholme: Stillwater's dead alder, a heronry at its top, reeds round the shore
  {
    const x = ISLE.x + 1.5, z = ISLE.z - 0.5, y = height(x, z);
    box(mats.wood, x, y - 0.4, z, 1.1, 13, 1.1, C(0x6a6458));
    for (let k = 0; k < 4; k++) branch(mats.wood, x, y + 7 + k * 1.4, z, k * 1.9, 3.2, 1.8, 0.3, C(0x6a6458));
    box(mats.wood, x + 0.6, y + 12.6, z, 3.2, 0.8, 3.2, C(0x4a4038), { solid: false }); // the heron's nest
    for (let k = 0; k < 40; k++) {
      const a = (k / 40) * Math.PI * 2 + noise(k, 3), rx = ISLE.x + Math.cos(a) * 8.3, rz = ISLE.z + Math.sin(a) * 5.8;
      box(mats.leaf, rx, WATER.pond - 0.5, rz, 0.3, 2 + noise(k, 7) * 1.4, 0.3, C(0x8a9a5a), { solid: false, ry: a });
    }
  }
  // the Carr: pollard willows and tussocks in the shallows, and the great pollard in its pool at N7
  scatter('kn', 11, (x, z, n) => {
    if (Math.hypot(x - POL.x, z - POL.z) < 12 || Math.abs(z - CAUSE.z) < 5 || (x < CTRENCH.x1 + 3 && z > CROOM.z0 - 3 && z < CROOM.z1 + 3)) return;
    pollard(x, z, 0.8 + n * 0.5);
  }, 17);
  scatter('kn', 3.4, (x, z, n) => { if (n > 0.55 && Math.hypot(x - POL.x, z - POL.z) > 10) box(mats.leaf, x, WATER.carr - 0.3, z, 0.9, 0.8 + n * 0.6, 0.9, C(0x6a7a3c), { solid: false, ry: n * 3, tex: 2.5 }); }, 19);
  {
    const y = WATER.carr, R0 = 4.2;
    for (let k = 0; k < 14; k++) { // its trunk: a hollow ring (the Carr folk live in it; the coracle reaches it)
      const a = (k / 14) * Math.PI * 2, x = POL.x + Math.cos(a) * R0, z = POL.z + Math.sin(a) * R0;
      box(mats.wood, x, -3.6, z, 2.1, 12.5 + noise(k, 1), 2.1, tint(0x6a604c, noise(k, 2)), { ry: -a });
    }
    box(mats.flag, POL.x, y + 0.6, POL.z, R0 * 1.6, 0.4, R0 * 1.6, C(0x7a6a50)); // its floor
    box(mats.wood, POL.x, y + 9, POL.z, R0 * 2.6, 1.2, R0 * 2.6, C(0x5e5444), { solid: false });
    for (let k = 0; k < 16; k++) { // the crown of shoots, cut and grown again over centuries
      const t = k * 0.39, len = 7 + noise(k, 9) * 4;
      branch(mats.wood, POL.x + Math.cos(t) * 2.5, y + 9.8, POL.z + Math.sin(t) * 2.5, t, len * 0.4, len, 0.3, C(0x8a7a50));
      box(mats.leaf, POL.x + Math.cos(t) * (2.5 + len * 0.42), y + 9.8 + len * 0.85, POL.z + Math.sin(t) * (2.5 + len * 0.42), 2.6, 3, 2.6, leafCol(0x8aa060, t, k), { solid: false, tex: 2.5 });
    }
    box(mats.wood, POL.x, y + 0.9, POL.z - R0 - 0.05, 1.6, 2.6, 0.2, C(0x1e1a14), { solid: false }); // the hollow's mouth
    zones.push({ place: 'place/pollard', test: (p) => Math.hypot(p.x - POL.x, p.z - POL.z) < R0 - 0.8 && p.y > y });
  }
  // the hill's foot: thorn scrub
  scatter('f', 7, (x, z, n) => { if (n > 0.5 && Math.abs(z - CAUSE.z) > 4 && Math.hypot(x - cellX(11.2), z) > 8) box(mats.leaf, x, height(x, z) - 0.2, z, 2 + n, 1.6 + n, 2 + n, C(0x4a5a2e), { ry: n * 3, tex: 2.5 }); }, 23);
  // the tithe oak: dead at the crown, one great limb held out over where Chatterjack's crew camps
  // (set north of the line from the granary's door to the tower, and of the line from the yard to the granary: the land shows both)
  const OAK = { x: cellX(11.4), z: cellZ(1.3) - 6.6 };
  {
    const { x, z } = OAK, y = height(x, z), bark = 0x5c5040;
    box(mats.wood, x, y - 0.6, z, 2.2, 9.4, 2.2, tint(bark, 0.4), { ry: 0.3 });
    for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + 0.6; box(mats.wood, x + Math.cos(a) * 1.3, y - 0.4, z + Math.sin(a) * 1.3, 0.8, 1.3, 0.8, tint(bark, k / 4), { ry: a }); }
    for (let k = 0; k < 5; k++) box(mats.wood, x + 0.16 * k, y + 6.2 + k * 0.08, z + 1.3 + k * 1.1, 1.5 - k * 0.13, 0.8 - k * 0.06, 1.3, tint(bark, noise(k, 4))); // the limb, broken off short of the fire
    box(mats.wood, x, y + 6.6, z, 4.6, 0.5, 4.6, tint(bark, 0.7), { ry: 0.3 }); // where the limb leaves the trunk, broad enough to stand on
    for (let k = 0; k < 6; k++) branch(mats.wood, x, y + 8.6, z, k * 1.05 + 0.4, 3.4 + noise(k, 2) * 1.6, 3 + noise(k, 5) * 2, 0.36, C(0x6a604e));
    for (let k = 0; k < 7; k++) box(mats.leaf, x + Math.cos(k * 0.9) * 3.2, y + 10.4 + noise(k, 8) * 2, z + Math.sin(k * 0.9) * 3.2, 2.2, 1.5, 2.2, leafCol(0x7a7434, x, z, k), { ry: k, solid: false, tex: 2.5 });
    const fz = z - 2.6;
    hooks.push({ place: 'place/hill', name: 'the tithe oak', foot: V(x, height(x, fz), fz), hold: V(x, y + 8.4, z - 1.3), over: V(x, y + 7.6, fz + 0.4), top: V(x + 1.8, y + 7.15, z + 0.4), high: y + 5.6 });
    const cx = x + 0.4, cz = z + 7.4;
    campfire(cx, cz);
    camps['place/hill'] = { x: cx, z: cz, back: Math.PI, drift: 0.9, walk: [[cx - 0.8, cz + 3.6], [cx + 6.2, cz + 3.0]] };
    // ricks on the strips: cover from the south, and from the east (the crew sits with its back to the bank and the oak)
    for (const [rx, rz] of [[x - 5.6, cz + 5.4], [x + 8, cz + 7], [x + 9.5, z + 1.5]]) {
      const ry = height(rx, rz);
      box(mats.leaf, rx, ry - 0.3, rz, 3.2, 2.1, 3.2, C(0xb8a060), { tex: 2.5, ry: rx }); box(mats.leaf, rx, ry + 1.7, rz, 2.0, 1.1, 2.0, C(0xa89054), { solid: false, tex: 2.5, ry: rx });
    }
  }
  // Tithe Hill: a few old thorns on the strips
  scatter('H', 12, (x, z, n) => { if (n > 0.6 && Math.hypot(x - GRAN.x, z - GRAN.z) > 12 && Math.abs(x - GRAN.x) > 4 && Math.hypot(x - OAK.x, z - OAK.z - 4) > 11) leafy(x, z, 0.8 + n * 0.3, 0x5a7032); }, 29);
  // the Burning: stumps, embers, smoke going up
  scatter('B', 6, (x, z, n) => {
    const y = height(x, z);
    if (n > 0.35) box(mats.wood, x, y - 0.3, z, 0.6 + n * 0.5, 1.2 + n * 2.5, 0.6 + n * 0.5, C(0x1e1a18), { ry: n * 3 });
    if (n < 0.45) box(mats.ember, x + 1, y, z + 1, 0.4, 0.15, 0.4, C(0xff6a20), { solid: false });
  }, 31);
  for (let k = 0; k < 7; k++) { // smoke: puffs rising and leaning with the wind, darkest low
    const x = cellX(15.5) + (noise(k, 4) - 0.5) * 14, z = cellZ(k * 1.2 + 0.3), y = height(x, z);
    for (let s = 0; s < 16; s++) {
      const n = noise(k * 7 + s, 3), w = 2.2 + s * 0.55 + n * 1.5;
      box(mats.smoke, x - s * 1.1 + (n - 0.5) * 2, y + 1.5 + s * 3.4, z + s * 0.4 + (noise(s, k) - 0.5) * 2, w, w * 0.8, w, C(0x2e2a28).lerp(C(0x77706a), s / 16), { solid: false, ry: n * 3 });
    }
  }
  // the rim: dark woods all round the world's edge, clumped and ragged, with clearings, so the skyline reads as
  // woodland going on rather than a fence (the first viewsheds showed two even rows of lifted canopies: a colonnade)
  const rimTree = (x, z, s) => {
    const y = height(x, z);
    box(mats.wood, x, y - 0.3, z, 0.6 * s, 2.8 * s, 0.6 * s, C(0x3a3026), { ry: x });
    for (let k = 0; k < 3; k++) {
      const w = (4.4 - k * 1.1) * s, ox = (noise(k, x) - 0.5) * 1.6 * s, oz = (noise(z, k) - 0.5) * 1.6 * s;
      box(mats.leaf, x + ox, y + (1.6 + k * 1.5) * s, z + oz, w, 2.2 * s, w, leafCol(0x34482a, x, z, k), { ry: k + x, solid: false, tex: 2.5 });
    }
  };
  const rimAt = (x, z, k) => {
    const clump = noise(x * 0.06 + 3, z * 0.06 + 9);
    if (clump < 0.28) return; // a clearing
    if (x > LX1) { box(mats.wood, x, height(x, z) - 0.3, z, 0.7, 2 + noise(z, x) * 5, 0.7, C(0x1e1a18), { ry: k }); return; } // burnt, beyond the Burning
    rimTree(x, z, 0.7 + clump * 1.3 + noise(k, x + z) * 0.5);
  };
  for (const [o, step] of [[3.5, 4.5], [8, 5.5], [14, 7], [21, 8]]) {
    for (let x = XMIN + 3; x < kx(NX - 1); x += step + noise(x, o) * 3) for (const z of [LZ0 - o, LZ1 + o]) rimAt(x, z + (noise(x, z) - 0.5) * 3, o);
    for (let z = ZMIN + 3; z < kz(NZ - 1); z += step + noise(z, o) * 3) for (const x of [LX0 - o, LX1 + o]) rimAt(x + (noise(z, x) - 0.5) * 3, z, o);
  }

  // ------------------------------------------------------------ where she stands in each place
  const at = (x, z, y = null) => V(x, y ?? height(x, z), z);
  const anchors = {
    'place/fields': at(X0 - 4, 0),
    'place/hedge': at(14, HMID),
    'place/mill': at(cellX(7.1), cellZ(6.86)), // west of the mill, out of the camp's sight
    'place/heron': at(ISLE.x - 2, ISLE.z + 1),
    'place/lammas': at(cellX(4.5), cellZ(6.5)),
    'place/mistwood': at(cellX(2.5), cellZ(2.5)),
    'place/coppice': at(cellX(1.5), cellZ(3.5)),
    'place/barrows': at(cellX(0.6), cellZ(1.1)),
    'place/glow': at(cellX(2.5), cellZ(1.5)),
    'place/rookery': at(cellX(3.5), cellZ(1)),
    'place/ridge': at(cellX(7), cellZ(1)),
    'place/barn': at(BARN.x - BARN.w / 2 - 2, BARN.z),
    'place/barnloft': at(BARN.x, BARN.z, bg + 5),
    'place/granary': at(GRAN.x, GRAN.z, gy),
    'place/carr': at(cellX(12.5), cellZ(6.6)),
    'place/burning': at(cellX(15.5), cellZ(3.5)),
    'place/culvert': at((CROOM.x0 + CROOM.x1) / 2, (CROOM.z0 + CROOM.z1) / 2, CROOM.floor),
    'place/underhedge': at((UROOM.x0 + UROOM.x1) / 2, (UROOM.z0 + UROOM.z1) / 2, UROOM.floor),
    'place/barrowhalls': at(GB.x, GB.z, BH.floor),
    'place/delvings': at(GB.x, (DV.z0 + DV.z1) / 2, DV.floor),
    'place/springhead': at((SH.x0 + SH.x1) / 2 + 3, (SH.z0 + SH.z1) / 2, SH.floor),
    'place/pollard': at(POL.x, POL.z, WATER.carr + 0.8),
  };

  return {
    height, waterAt, zones, gates, anchors, agreement, corridors, hooks, camps,
    landmarks: { barrow: GB, pollard: POL, isle: ISLE, figure: FIG, granary: { x: GRAN.x, y: gy, z: GRAN.z }, barn: { x: BARN.x, y: bg, z: BARN.z },
      archRidge: ARCH_R, archHedge: ARCH_H, causeway: CAUSE, culvert: CROOM, millLane: { a: LANE_A, b: LANE_B } },
    glyphAt,
  };
}
