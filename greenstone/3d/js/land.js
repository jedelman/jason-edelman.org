// The land: all 128 cells of Greenstone's lattice (A–P × 1–8), built from DMML's export.
//
// The rule (Jason, 2026-12-02: "In general we shouldn't be using invisible walls!"): the ground agrees with the ways.
// Where two places touch on the lattice, what stands on their border is read from the way between them:
//   - no way: the land closes with something you can see (a cliff, the gorge, a hedge's face, a thicket, a wall);
//   - a way that wants a tool: that tool's obstacle (the pole's bank, the rope's cliff, the coracle's water);
//   - a way sealed or shut for now: an obstacle that goes when the world opens the way (brambles, a grate, the fire,
//     the granary's doors). These are `gates`: drawn and felt only while the way isn't passable;
//   - a way that needs knowing: wood too thick to push through, until she has read where the path goes;
//   - an open way: the land runs on.
// `agreement` is that check, border by border, so a test can hold the land to the facts. Where a way joins two places
// that don't touch on the lattice, a corridor carries it (a lane, a cut, a causeway, a bridge): `corridors` lists them,
// because each is a place where the lattice and the ways disagree, for the design to settle.
//
// What the facts don't say (how high a hill stands, where a tree grows) is this slice's, read from the design's prose
// (drafts/greenstone/design.md, "The world on the lattice").
import { CW, CD, cellX, cellZ, noise, sm, Builder, V, C, tint, TILES } from './kit.js';

// What stands on each border, by the pair of places (sorted). Checked against the ways below.
const BORDER = {
  'ashbridge|hillfoot': 'open', 'barn|hill': 'open', 'barrows|glow': 'open', 'barrows|rookery': 'open',
  'coppice|mistwood': 'thickwood', 'fields|rookery': 'open', 'lammas|mill': 'open',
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
const KNOWN = new Set(['thickwood']); // nothing to cut or climb: only a path to know
const SEALED = { 'tool/billhook': ['brambles'], 'tool/mattock': ['grate'] };
const OPEN = new Set(['open', 'hedge-open', 'wall', 'fire']); // a wall is the Library's, with a gate where a way goes
function agree(t, w) {
  if (!t) return 'nothing stands on this border';
  if (!w) return CLOSED.has(t) ? null : `${t} lets her through where no way goes`;
  if (w.needsKnowing) return KNOWN.has(t) ? null : `${t} doesn't ask her to know the way`;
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
    return { pair, cells, way: w ? w.id : null, needs: w ? w.needs || w.opensWith || w.needsKnowing : null, treatment: t || null, problem: agree(t, w) };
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
  const ISLE = { x: cellX(8.5), z: cellZ(7.5) }; // Heronsholme, I8: dry ground in the middle, a ring of shallows a heron can stand in
  const CAUSE = { z: cellZ(4.5), x0: cellX(13), x1: cellX(15) + 2 }; // the tithe road, row 5, from the hill's foot to the Burning
  const NOTCH = { x0: GX1 - 7, x1: GX1 + 1, z0: 52, z1: 58 }; // the culvert's mouth, cut into the gorge's east wall at K7
  const MOUTH = { x0: GX1 - 1, x1: GX1 + 1, z0: 52, z1: 58 }; // its last two paces, open under the head wall
  const CROOM = { x0: GX1 + 1, x1: GX1 + 17, z0: 47.6, z1: 62.4, floor: -LANE, ceil: -3, rise: 2.6 }; // the culvert, under the Carr's edge
  const CTRENCH = { x0: GX1 + 17, x1: GX1 + 33, z0: 52, z1: 58 }; // its outfall, rising to the Carr
  const UTRENCH = { x0: cellX(4.375), x1: cellX(4.625), z0: 28, z1: 38 }; // into the Underhedge, from the Long Hedge at E6
  const UROOM = { x0: UTRENCH.x0 - 4, x1: UTRENCH.x1 + 4, z0: 38, z1: 44, floor: -3, ceil: -0.6 };
  const BURN = { x: cellX(15.5) + 1, z: CAUSE.z }; // where the tithe road runs out into the Burning
  const WOOD_GATE = { x: cellX(2), z: 1.6, half: 2.3 }; // the way into the coppice, through the wood that stands round it
  const CARR_ISLE = { x: 112.4, z: 65, r: 6.4 }; // the Carr folk's dry ground
  const DEW = { x: -98, z: 13.5, y: 0.8 }; // the hares' dew pond, on the fields
  const NOOK = { x: -183, z: 71.5 }; // where Thrift lives, behind Lammas Field's brambles
  const STOOLFREE = [[-157.5, 3, 4], [-152.8, -2.4, 2.4], [-162, -3.6, 2], [-149, 4.4, 2.2], [-164.6, 3.4, 3.2], [-145, 1.6, 4.4], [-154.6, 5.8, 1.6], [-151.4, -5.4, 1.6], [-160.6, -5.6, 1.6]]; // no stools here: it's lived in
  // Where feet have gone: lines worn pale into the ground, from each place to the next, so there's a way to follow in fog.
  const TRACKS = [
    [[-48, 0], [-60, 0.5], [-70, -1.5], [-84, -1], [-102, 2], [-119, 0]], [[-84, -1], [-91, -12], [-98, -26], [-104, -40], [-100, -48]], [[-64, 0], [-69, 14], [-72, 27], [-70, 36]],
    [[-186, 36], [-160, 35], [-120, 37], [-70, 36], [-24, 36]], [[2, 36], [20, 35], [47, 36]], [[73, 36], [100, 37], [130, 35], [138.4, 36.2], [142.2, 41.2], [148.6, 42.2], [149.3, 46], [150.4, 51]], [[100, 37], [101.2, 42], [101, 47.4], [103, 49.6]],
    [[-70, 36], [-74, 46], [-79, 53.5], [-68, 57], [-50, 56], [-36, 57], [-22, 60.5]], [[-79, 53.5], [-110, 58], [-148, 60], [-156, 50], [-156, 45]], [[-148, 60], [-168, 63], [-175, 65]],
    [[-120, 0], [-126, 6], [-132, 7], [-137, -1], [-141, -2], [-145, 1.6], [-150, 2]], [[-156, 27], [-150, 20], [-138, 18], [-132, 7]], [[-132, 7], [-124, -8], [-130, -18]],
    [[72, -1], [84, 3], [96, 9.5], [108, 15], [120, 18]], [[84, 3], [78, -8]], [[78, -12], [87.4, -24.6], [96.2, -35]], [[84, -20], [93, -20], [97, -18]],
    [[77, -20], [73.8, -30], [74.4, -38], [77, -44], [79, -48.6], [81.4, -49.4]],
    [[-100, -48], [-120, -54], [-138, -45], [-150, -38], [-168, -37], [-177, -43]], [[-138, -45], [-132, -36]],
    [[144, 18], [170, 18]],
  ];
  const WORN = [[-76, -4, 3.4], [-79, 57, 3.6], [84, 7.4, 3.2], [-157.5, 3, 3], [-169.5, -34.6, 3], [-35, 56.4, 8.4], [21.5, 38, 4]]; // hearths, and yards much walked on
  const trackAt = (x, z) => {
    let d = 9;
    for (const t of TRACKS) for (let k = 0; k < t.length - 1; k++) { const [ax, az] = t[k], dx = t[k + 1][0] - ax, dz = t[k + 1][1] - az, q = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz))); d = Math.min(d, Math.hypot(x - ax - q * dx, z - az - q * dz)); }
    let w = sm((2.3 - d) / 1.7) * 0.85;
    for (const [cx, cz, r] of WORN) w = Math.max(w, sm((r - Math.hypot(x - cx, z - cz)) / 1.6) * 0.7);
    return w;
  };
  const holes = [CTRENCH, UTRENCH, MOUTH]; // open trenches: no ground drawn over them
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
      h += 4 * (r < 7 ? sm(1 - r / 7) : 0) - 2.6 * sm((r - 8) / 1) * sm((13.6 - r) / 2.7); // (its outer bank is laid back: a pace of wading before it's over her head)
      h += 2.4 * bump(x, z, cellX(0.5), cellZ(1.5), 9, 4) + 2 * bump(x, z, cellX(2.4), cellZ(0.3), 7, 3.5);
    }
    if (g === 'i') { const q = Math.hypot((x - ISLE.x) / 13, (z - ISLE.z) / 10.4); h = h + (WATER.pond + 0.75 - 1.3 * sm((q - 0.42) / 0.26) - h) * sm((1 - q) / 0.12); }
    if (g === 'n' || g === 'k') { const r = Math.hypot(x - POL.x, z - POL.z), W = 11.6 + 3.8 * sm(((POL.x - x) / r - 0.55) / 0.35); h = h + (-3.5 - h) * sm((W - r) / 1.8); } // (deep all round it, and widest before its door: from the Carr's shallows its lights were three paces off over water like the water she was standing in, 12-26)
    if (x > CROOM.x0 - 0.5 && x < CROOM.x1 + 1.5 && z > CROOM.z0 - 1.5 && z < CROOM.z1 + 1.5) h = Math.max(h, 0.5 + 0.4 * sm(1 - Math.abs(z - 55) / 8)); // the culvert's back, an island in the Carr
    if (g === 'k') { const r = Math.hypot(x - CARR_ISLE.x, z - CARR_ISLE.z); h = h + (0.05 - h) * sm((CARR_ISLE.r - r) / 2.4); }
    if (g === 'F') { const r = Math.hypot(x - DEW.x, z - DEW.z); if (r < 5.4) { h += (1 - h) * sm((5.4 - r) / 1.6) - 0.5 * sm((3.4 - r) / 2.4); } }
    if (g === 'H') { const r = Math.hypot(x - 81.6, z + 49.4); h = h + (10.06 - h) * sm((4.8 - r) / 2.2); } // level behind the tithe oak, where the rope goes up
    if (g === 'B') { const r = Math.hypot(x - BURN.x, z - BURN.z); h = h + (0.15 - h) * sm((12 - r) / 3); }
    if (x >= CAUSE.x0 && x <= CAUSE.x1 && Math.abs(z - CAUSE.z) <= 2.2) h = 0.3 - (x - CAUSE.x0) * 0.002;
    if (x >= NOTCH.x0 && x <= MOUTH.x0 && z >= NOTCH.z0 && z <= NOTCH.z1) h = -LANE;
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
  /** The water's surface at (x, z), if any: none over her head when she's in the halls under the moat. main.js asks by x and
   *  z alone, right after it has asked the zones which place she's in, so the first zone notes how high she stands. */
  const probe = { x: 0, y: 0, z: 0 };
  const POND = { x0: -26, x1: 48, z0: 42 }; // the pond's edge is where the land comes up out of it, not a line on the map: at the mill, the hedge and Lammas
  const waterAt = (x, z, y = probe.x === x && probe.z === z ? probe.y : undefined) => {
    if (y !== undefined && y < height(x, z) - 1.5) return null;
    if (holes.some((r) => inRect(x, z, r)) || inRect(x, z, CROOM)) return null;
    const g = glyphAt(x, z);
    if (g === 'p' || g === 'i' || (x > POND.x0 && x < POND.x1 && z > POND.z0 && height(x, z) < WATER.pond)) return WATER.pond;
    if (g === 'k' || g === 'n') return WATER.carr;
    if (g === 'b') { const r = Math.hypot(x - GB.x, z - GB.z); if (r > 8 && r < 13.3) return WATER.moat; }
    return null;
  };

  // ------------------------------------------------------------ drawing the ground
  const steepAt = (i, j) => {
    const v = j * NX + i, a = H[Math.min(N - 1, v + 1)], b = H[Math.max(0, v - 1)], c = H[Math.min(N - 1, v + NX)], d = H[Math.max(0, v - NX)];
    return Math.max(Math.abs(a - b), Math.abs(c - d)) / (2 * S);
  };
  const turn = { 'season/spring': 0.05, 'season/summer': 0.15, 'season/autumn': 0.75, 'season/winter': 1 }[season] ?? 0.5;
  const EARTH = { F: 0xc0a468, l: 0xb89c62, e: 0x9a7e54, m: 0x6a5a40, c: 0x8a7648, f: 0xb09a62, H: 0xc0a86a, T: 0xb8a266, r: 0xa89468, b: 0xc8b888, g: 0xc0b080, M: 0xc4b890, B: 0x6a5a4a, h: 0x8a7a58, a: 0x8a7a58 };
  const ground = (i, j) => {
    const x = kx(i), z = kz(j), y = H[j * NX + i], g = glyphAt(x, z), n = noise(x * 0.11 + 7, z * 0.11), n2 = noise(x * 0.31 + 3, z * 0.31), steep = steepAt(i, j);
    if (inLib(x, z) && x < X1 + 0.5) return C(0x7ca845).lerp(C(0xa8b856), n * 0.8).lerp(C(0x5e9238), n2 * 0.35);
    if ((g === 'h' || g === 'a') && y < -1) return tint(0x86795a, noise(x * 0.3, z * 0.3), 0.15); // the gorge's walls
    const near = g || glyph(Math.min(15, Math.max(0, cellAt(x, z).c)), Math.min(7, Math.max(0, cellAt(x, z).r))); // the rim takes its face from what it borders
    if (steep > (g ? 1.1 : 1.75)) return ('RbgrH'.includes(near) ? C(0xf0ead6).lerp(C(0xb8b294), n2) : C(0x7c6648).lerp(C(0xa8946a), n2)).multiplyScalar(0.84 + 0.3 * noise(x * 0.9, z * 0.9 + 4)); // chalk, or earth
    const flat = (() => { switch (g) {
      case 'R': return C(0xe0dac2).lerp(C(0xa8b86c), 0.35 + n * 0.5); // chalk, thinly grassed
      case 'b': case 'g': return C(0x92b450).lerp(C(0xbcc468), n * 0.7).lerp(C(0xdcd8b4), g === 'g' ? 0.12 : 0);
      case 'r': return C(0x80924a).lerp(C(0x9c9a58), n);
      case 'm': return C(0x3c6a34).lerp(C(0x5a6a34), n).lerp(C(0x7a5c34), n2 * 0.3);
      case 'c': return C(0x6a9038).lerp(C(0x949444), n);
      case 'F': return (Math.floor(z / 6) % 2 ? C(0x9cb450) : C(0xdcc068)).lerp(C(0x92ac48), n * 0.35); // strips: stubble and grass
      case 'e': return C(0x74843c).lerp(C(0x9c7a46), n).lerp(C(0xa8703a), n2 * 0.25); // the hedge's floor: leaf litter
      case 'l': return C(0x74b03e).lerp(C(0xb0c054), n * 0.75);
      case 'M': return C(0x92a858).lerp(C(0xa89c70), n);
      case 'p': case 'i': return y > -0.2 ? C(0x86a850).lerp(C(0xb0a868), n) : C(0x6a6448).lerp(C(0x7c7450), n); // bank, or the pond's mud
      case 'k': case 'n': return y > -0.3 ? C(0x7c9848).lerp(C(0x98a050), n) : C(0x5c6c3c).lerp(C(0x747c42), n); // the Carr's dry ground, or its mud and reed-roots
      case 'H': return (Math.floor(x / 5) % 2 ? C(0xb8b45a) : C(0x94ac4a)).lerp(C(0xc4b464), n * 0.3); // tithe strips
      case 'T': return C(0xa2ac5a).lerp(C(0x949c52), n);
      case 'f': return C(0x84a046).lerp(C(0xa2a854), n);
      case 'B': return C(0x3a3430).lerp(C(0x5a5048), n).lerp(C(0x7a6e64), n2 * 0.4); // char, and ash on it
      case 'h': case 'a': return C(0x74a046).lerp(C(0xacb054), n * 0.8);
      default: return C(0x466034).lerp(C(0x64783a), n).lerp(C(0x7a683a), turn * 0.3); // the rim's wood floor
    } })();
    const w = trackAt(x, z);
    if (w > 0 && g && y > -0.4) flat.lerp(C(EARTH[g] || 0xa89468).multiplyScalar(0.88 + 0.22 * n2), w);
    const raw = Math.hypot(x - 43, z - 34); if (g === 'e' && raw < 7) flat.lerp(C(0x94643c), sm((7 - raw) / 3)); // where the crews have grubbed
    return flat;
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
  // She can see how deep it is before she's in it: pale over what she can wade, and past that, where she'd sink, near black.
  // (what she can wade is pale, with the bottom showing; at 0.8 it's over her head, and by then it's as dark as it gets: they walked off the one into the other, 12-26)
  const soundings = (x, z, y, col) => { const d = y - height(x, z); return C(0xbcc098).lerp(col, 0.2 + 0.45 * sm((d - 0.02) / 0.5)).lerp(C(0x0c161c), 0.94 * sm((d - 0.56) / 0.26)); };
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
    for (const [a, b, c, d] of pieces) {
      const n = Math.max(1, Math.round((b - a) / 2)), m = Math.max(1, Math.round((d - c) / 2)), X = (i) => a + (b - a) * i / n, Z = (j) => c + (d - c) * j / m, K = (i, j) => soundings(X(i), Z(j), y, col);
      for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { let lo = 9, hi = -9; for (let p = 0; p <= 1; p += 0.25) for (let q = 0; q <= 1; q += 0.25) { const e = y - height(X(i + p), Z(j + q)); lo = Math.min(lo, e); hi = Math.max(hi, e); }
        const s = lo < 0.85 && hi > 0.4 ? 0.25 : 1; for (let p = i; p < i + 1; p += s) for (let q = j; q < j + 1; q += s) B.quad(mats.water, V(X(p), y, Z(q + s)), V(X(p + s), y, Z(q + s)), V(X(p + s), y, Z(q)), V(X(p), y, Z(q)), [K(p, q + s), K(p + s, q + s), K(p + s, q), K(p, q)], false, 4); } // (small where the one goes over into the other, so the line's where it is)
    }
  };
  for (let r = 0; r < 8; r++) for (let c = 0; c < 16; c++) {
    const g = glyph(c, r), x0 = cellX(c), z0 = cellZ(r);
    if (g === 'p' || g === 'i') sheet(x0, x0 + CW, z0, z0 + CD, WATER.pond, C(0x5e7a84));
    if (g === 'k' || g === 'n') sheet(x0, x0 + CW, z0, z0 + CD, WATER.carr, C(0x58684e));
  }
  for (const [a, b, c, d] of [[-12, 0, 46, 58], [-24, 0, 58, 64], [0, POND.x1, POND.z0, 44], [POND.x0, -24, 58, 80]]) sheet(a, b, c, d, WATER.pond, C(0x5e7a84)); // and up to its banks
  for (let k = 0; k < 28; k++) { // the barrow's moat
    const a = (k / 28) * Math.PI * 2, b = ((k + 1) / 28) * Math.PI * 2, P = (r, t) => V(GB.x + r * Math.cos(t), WATER.moat, GB.z + r * Math.sin(t)), K = (p) => { const d = WATER.moat - height(p.x, p.z); return soundings(p.x, p.z, WATER.moat, C(0x7a949c)).lerp(C(0x35566a), 0.75 * sm((d - 0.5) / 0.3)); }, R = [7.9, 8.7, 9.8, 11, 11.9, 12.6, 13.3]; // (the sky in it, where every other water's near black: ringed with grass it was dark grass at a run, and she ran into it)
    for (let q = 0; q < 6; q++) { const p = [P(R[q], a), P(R[q], b), P(R[q + 1], b), P(R[q + 1], a)]; B.quad(mats.water, ...p, p.map(K), false, 4); }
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
  // Autumn takes them one at a time: most still green, one gold, one russet, by where they stand (the season's own tone is
  // sky.js's, laid over this).
  const GOLD = C(0xe8b030), RUST = C(0xd0602c);
  const leafCol = (base, x, z, k = 0) => {
    const t = noise(x * 0.23 + 50, z * 0.23), q = noise(x * 1.7 + k * 3, z * 1.7), c = C(base);
    return c.lerp(t > 0.5 ? GOLD : RUST, turn * (0.1 + 0.75 * sm((Math.abs(t - 0.5) - 0.17) / 0.14)) * (0.75 + 0.25 * q)).multiplyScalar(0.9 + 0.25 * q);
  };
  const F = mats.fringe, ROCK = mats.cloth; // stone as it lies: mats.stone is coursed, a mason's
  /** Leaves cut out round a point, facing out from it at angle `a`. */
  const sprig = (x, y, z, a, w, h, tile, col, lean = 0.3, foot = 0.72) => B.card(F, x, y, z, w, h, TILES[tile], col, { ry: Math.PI / 2 - a, lean, foot, flip: noise(x * 3, z * 3) > 0.5 });
  // A mass of leaves: a faceted lump, dark under and lit on top, with sprays at its edge so it doesn't end in a straight line.
  const mass = (x, y, z, r, col, { flat = 0.8, cards = 2, tile = 'spray', n = 6, rings = 2, seed = x + z * 1.3 + y, dark = 0.42, m = mats.leaf } = {}) => {
    B.lump(m, x, y, z, r, r * flat, r, col, { seed, n, rings, dark, jitter: 0.24, turn: seed });
    for (let k = 0; k < cards; k++) { const t = seed * 2.3 + (k / cards) * Math.PI * 2; sprig(x + Math.cos(t) * r * 0.78, y - r * flat * (0.75 - 0.5 * noise(k, seed)), z + Math.sin(t) * r * 0.78, t, r * 1.5, r * 1.25, tile, col.clone().multiplyScalar(1.1), 0.45, 0.6); }
  };
  const V3 = (p, dx, dy, dz) => V(p.x + dx, p.y + dy, p.z + dz);
  // An oak: a thick short trunk with its roots out of the ground, limbs that go up and out, a wide crown in several masses.
  const oak = (x, z, s, { y = height(x, z), col = 0x86a03a, bark = 0x7a6848, masses = 5, top = true, seed = x + z } = {}) => {
    const fork = B.stem(mats.wood, x, y - 0.3, z, 0.62 * s, 0.46 * s, 3.5 * s, tint(bark, noise(x, z)), { n: 6, flare: 0.75, lean: 0.4 * s, dir: seed });
    for (let k = 0; k < masses; k++) {
      const t = seed + (k / masses) * Math.PI * 2, r = (2.1 + noise(k, seed) * 0.7) * s, h = (4.9 + noise(seed, k) * 1.5) * s, d = 2.2 * s, mx = fork.x + Math.cos(t) * d, mz = fork.z + Math.sin(t) * d;
      B.limb(mats.wood, V3(fork, 0, -0.5 * s, 0), V(mx, y + h - 0.5 * s, mz), 0.26 * s, 0.1 * s, C(bark));
      mass(mx, y + h, mz, r, leafCol(col, mx, mz, k), { cards: 2, seed: seed + k * 3.1 });
    }
    if (top) mass(fork.x, y + 7.1 * s, fork.z, 2.5 * s, leafCol(col, x, z, 7), { cards: 3, flat: 0.72, seed: seed + 40 });
  };
  // A smaller, rounder tree: field maple, crab, apple.
  const leafy = (x, z, s, col = 0x86a03a, { y = height(x, z), h = 2.6, r = 1.7, tile = 'spray' } = {}) => {
    const t = x * 1.9 + z, top = B.stem(mats.wood, x, y - 0.3, z, 0.3 * s, 0.2 * s, h * s + 0.3, tint(0x7a6448, noise(x, z)), { n: 5, flare: 0.6, lean: 0.5 * s, dir: t });
    for (let k = 0; k < 3; k++) { const a = t + k * 2.1, d = r * 0.62 * s; mass(top.x + Math.cos(a) * d, top.y + (0.55 + noise(k, t) * 0.7) * s, top.z + Math.sin(a) * d, r * 0.86 * s, leafCol(col, x, z, k), { cards: 2, tile, seed: t + k * 5 }); }
    mass(top.x, top.y + 1.7 * s, top.z, r * 0.9 * s, leafCol(col, x, z, 5), { cards: 1, tile, seed: t + 30 });
    return top;
  };
  // A hawthorn: a bent stem and a flat crown, leaning where the wind has pushed it, red with haws.
  const thorn = (x, z, s, { y = height(x, z), dir = 0.5, col = 0x6a8a34 } = {}) => {
    const top = B.stem(mats.wood, x, y - 0.2, z, 0.24 * s, 0.13 * s, 1.9 * s, C(0x6e5a44), { n: 4, flare: 0.7, lean: 0.8 * s, dir });
    for (let k = 0; k < 2; k++) mass(top.x + Math.cos(dir) * (0.2 + k * 1.1) * s, top.y + (0.6 + k * 0.25) * s, top.z + Math.sin(dir) * (0.2 + k * 1.1) * s, (1.35 - k * 0.2) * s, leafCol(col, x, z, k), { flat: 0.62, cards: 3, tile: 'berry', seed: x + k * 7 });
  };
  /** A bush: brambles, gorse, scrub. Sits on the ground; `solid` if it's to be walked round. */
  /** How deep the water is over the ground at (x, z); and is there any within `r` paces that's over her head? */
  const depth = (x, z) => { const h = height(x, z), w = waterAt(x, z, h + 0.1); return w === null ? -9 : w - h; }, drowning = (x, z, r = 2) => { for (let a = 0; a < 12; a++) if (depth(x + Math.sin(a * 0.5236) * r, z + Math.cos(a * 0.5236) * r) > 0.8) return true; return false; };
  const bush = (x, z, r, h, col, { y = height(x, z), tile = 'spray', cards = 3, solid = false, G = B, n = 6, keep = false } = {}) => {
    if (G === B && !keep && drowning(x, z, r + 1.3)) return; // none on a bank where the water's over her head: it hid the edge, and wedged her on it
    const seed = x * 1.3 + z * 0.7; G.lump(mats.leaf, x, y + h * 0.25, z, r, h * 0.78, r, col, { seed, n, rings: 2, cut: -0.4, dark: 0.45, jitter: 0.24 });
    for (let k = 0; k < cards; k++) { const t = seed + (k / cards) * Math.PI * 2; G.card(F, x + Math.cos(t) * r * 0.72, y - 0.1 + h * 0.2 * (k % 2), z + Math.sin(t) * r * 0.72, r * 1.6, h * 0.95, TILES[tile], col.clone().multiplyScalar(1.15), { ry: Math.PI / 2 - t, lean: 0.4, foot: 0.6 }); }
    if (solid) G.feelBox(x, y - 0.4, z, r * 1.45, h + 0.4, r * 1.45, seed);
  };
  /** A tuft on the ground: grass, reeds, fern, flowers. Two leaves of a card, crossed when it's near enough to be walked round. */
  const tuft = (x, z, w, h, tile, col, { y = height(x, z), cross = false, foot = 0.7 } = {}) => { const a = hash(x * 31 | 0, z * 17 | 0) * Math.PI; for (let k = 0; k < (cross ? 2 : 1); k++) B.card(F, x, y - 0.06, z, w, h, TILES[tile], col, { ry: a + k * Math.PI / 2, foot }); };
  // A branch out from (x, y, z) along angle t, climbing as it goes.
  const branch = (m, x, y, z, t, len, rise, th, col) => {
    const mid = V(x + Math.cos(t) * len * 0.55, y + rise * 0.4, z + Math.sin(t) * len * 0.55), end = V(x + Math.cos(t + 0.25) * len, y + rise, z + Math.sin(t + 0.25) * len);
    B.limb(m, V(x, y, z), mid, th * 0.62, th * 0.42, col); B.limb(m, mid, end, th * 0.42, th * 0.12, col);
    return end;
  };
  const deadElm = (x, z, s, nests = 2) => {
    const y = height(x, z), H2 = 11.5 * s, col = C(0x6e6458), top = B.stem(mats.wood, x, y - 0.4, z, 0.55 * s, 0.16 * s, H2, tint(0x72685a, noise(x, z)), { n: 5, flare: 0.8, lean: 1.4 * s, dir: x * 3 });
    for (let k = 0; k < 6; k++) {
      const t = k * 2.4 + x, f = 0.42 + k * 0.1, bx = x + (top.x - x) * f * f, bz = z + (top.z - z) * f * f, e = branch(mats.wood, bx, y + H2 * f, bz, t, (3.7 - k * 0.3) * s, 2.3 * s, 0.34 * s, col);
      B.limb(mats.wood, e, V3(e, Math.cos(t + 1) * 0.9, 1.0, Math.sin(t + 1) * 0.9), 0.06, 0.02, col);
      if (k < nests) { const nx = x + Math.cos(t) * 2.2 * s, nz = z + Math.sin(t) * 2.2 * s, ny = y + H2 * f + 1.2 * s; B.lump(mats.wood, nx, ny, nz, 0.75, 0.42, 0.75, C(0x3a322a), { n: 6, rings: 1, jitter: 0.3 }); } // rooks' nests
    }
  };
  // A willow cut at head height and grown again: a thick bole, a knuckled head, a spray of straight shoots.
  const pollard = (x, z, s, y = height(x, z), shoots = 9) => {
    const top = B.stem(mats.wood, x, y - 0.5, z, 0.75 * s, 0.68 * s, 3.4 * s + 0.5, tint(0x7c6e56, noise(x, z)), { n: 6, flare: 0.45, lean: 0.35 * s, dir: x });
    B.lump(mats.wood, top.x, top.y + 0.1 * s, top.z, 1.15 * s, 0.7 * s, 1.15 * s, C(0x766850), { n: 7, rings: 1, jitter: 0.3, dark: 0.7 });
    for (let k = 0; k < shoots; k++) {
      const t = k * (Math.PI * 2 / shoots) + x, len = (2.5 + noise(k, x) * 1.7) * s, e = V(top.x + Math.cos(t) * len * 0.5, top.y + len + 0.2 * s, top.z + Math.sin(t) * len * 0.5);
      B.limb(mats.wood, V3(top, Math.cos(t) * 0.5 * s, 0.3 * s, Math.sin(t) * 0.5 * s), e, 0.09 * s, 0.03 * s, C(0xb09850));
      sprig(e.x - Math.cos(t) * len * 0.2, e.y - len * 0.62, e.z - Math.sin(t) * len * 0.2, t, 1.7 * s, len * 0.95, 'sprig', leafCol(0xa8c468, x, z, k), 0.42, 0.8);
    }
    mass(top.x, top.y + 2.3 * s, top.z, 1.35 * s, leafCol(0x8fae58, x, z), { cards: 0, seed: x });
  };
  // A laid hedge, the way it's kept: stems cut half through and bent over, stakes, a plait along the top, and leaves over
  // all of it. A run is one skin of stations a couple of paces apart; what's felt is a plain box inside the leaves.
  const RIB = [[0, 0.4], [0.2, 0.5], [0.62, 0.5], [0.9, 0.34], [1.05, 0]]; // up the side: how high, how far out
  const seg = (m, ax, az, bx, bz, y0, hgt, thick, base, { gaps = 0, solid = true, jitter = 0.4, laid = 0, tile = 'spray', second = 'berry', thin = 1 } = {}) => {
    const L = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / L, uz = (bz - az) / L, ry = Math.atan2(ux, uz);
    const piece = gaps ? 3.6 : L, stride = gaps ? 3.6 + gaps : L + 1, Y = typeof y0 === 'function' ? y0 : () => y0;
    if (m !== mats.leaf) { // a wall
      for (let s = 0; s < L - 0.2; s += 3.2) { const e = Math.min(L, s + 3.2), mid = (s + e) / 2, x = ax + ux * mid, z = az + uz * mid, n = noise(x * 0.5, z * 0.5); box(m, x - uz * (n - 0.5) * jitter, Y(x, z), z + ux * (n - 0.5) * jitter, thick + n * 0.3, hgt + n * 0.6, e - s + 0.3, tint(base, n, 0.18), { ry, solid, tex: 2.5 }); }
      return;
    }
    for (let s0 = 0; s0 < L - 0.2; s0 += stride) {
      const s1 = Math.min(L, s0 + piece), len = s1 - s0, round = gaps && len > 2, ring = []; // a bush that stands by itself is round at both ends
      const at = round ? [0, 0.16, 0.5, 0.84, 1] : null, m2 = round ? 4 : Math.max(1, Math.round(len / 1.9)), tall = round ? 0.84 + 0.42 * noise(ax + s0 * 1.7, az + 2) : 1, fat = round ? 1.25 : 1;
      for (let k = 0; k <= m2; k++) {
        const t = s0 + len * (at ? at[k] : k / m2), slim = !round ? 1 : k === 0 || k === 4 ? 0.34 : k === 2 ? 1.12 : 0.96, low = !round ? 1 : k === 0 || k === 4 ? 0.66 : k === 2 ? 1.08 : 0.98, x = ax + ux * t, z = az + uz * t, y = Y(x, z), n = noise(x * 0.5 + 3, z * 0.5), off = (n - 0.5) * jitter * 1.4, H2 = hgt * (0.9 + 0.3 * noise(x * 0.8, z * 0.8 + 5)) * low * tall;
        const P = [], K = [];
        for (const o of [-1, 1]) for (let i = 0; i < 5; i++) {
          const [f, w] = RIB[i], q = 0.86 + 0.4 * noise(x * 1.3 + i * 4.1, z * 1.3 + o * 7), e = o * thick * w * q * slim * fat + off;
          P.push(V(x - uz * e, y + H2 * f, z + ux * e)); K.push(leafCol(base, x, z, i * 3 + o).multiplyScalar(0.5 + 0.62 * f + (noise(x * 2 + i, z * 2 + o) - 0.5) * 0.22));
        }
        ring.push([P, K, x, z, y, H2, off]);
      }
      const N2 = 5;
      for (let k = 0; k < m2; k++) { const [A, KA] = ring[k], [Z, KZ] = ring[k + 1]; for (let i = 0; i < 4; i++) { B.quad(m, Z[i], A[i], A[i + 1], Z[i + 1], [KZ[i], KA[i], KA[i + 1], KZ[i + 1]], false, 2.5); const p = N2 + i; B.quad(m, A[p], Z[p], Z[p + 1], A[p + 1], [KA[p], KZ[p], KZ[p + 1], KA[p + 1]], false, 2.5); } }
      for (const [k, o] of [[0, 0], [m2, 1]]) { const [P, K] = ring[k]; for (let i = 0; i < 4; i++) { const q = [P[i], P[N2 + i], P[N2 + i + 1], P[i + 1]], c = [K[i], K[N2 + i], K[N2 + i + 1], K[i + 1]]; if (o) B.quad(m, q[1], q[0], q[3], q[2], [c[1], c[0], c[3], c[2]], false, 2.5); else B.quad(m, ...q, c, false, 2.5); } }
      for (let t = s0 + 0.5, k = 0; t < s1; t += round ? 1.15 : 1.7 * thin, k++) { // sprays along the crown, and out from its sides
        const x = ax + ux * t, z = az + uz * t, y = Y(x, z), n = noise(x * 0.8, z * 0.8 + 5), c = leafCol(base, x, z, k).multiplyScalar(1.25), kind = k % 5 === 3 ? second : tile, a = Math.atan2(ux, -uz);
        B.card(F, x, y + hgt * tall * (0.78 + 0.22 * n), z, 2.3, 1.35 + n * 0.7, TILES[kind], c, { ry: Math.PI / 2 - a + (n - 0.5) * 0.7, lean: (n - 0.5) * 0.5, foot: 0.85 });
        const o = k % 2 ? 1 : -1, d = thick * 0.42; for (const oo of thin > 1 ? [o] : [-1, 1]) sprig(x - uz * d * oo, y + hgt * (0.12 + 0.42 * noise(k * 1.7, x + oo)), z + ux * d * oo, Math.atan2(ux * oo, -uz * oo), 2.0, 1.7, kind, c, 0.3, 0.75);
      }
      if (laid) for (const o of laid === 2 ? [-1, 1] : [laid]) for (let t = s0 + 0.2; t < s1 - 1.2; t += 1.15) { // the laid stems, and a stake
        const d = thick * 0.47 * o, P = (q, h) => { const x = ax + ux * q, z = az + uz * q; return V(x - uz * d, Y(x, z) + h, z + ux * d); };
        B.limb(mats.wood, P(t, 0.2), P(Math.min(s1, t + 1.9), 1.75), 0.1, 0.06, tint(0x9a7c58, noise(t, ax)));
      }
      if (solid) for (let s = s0; s < s1 - 0.05; s += 3.2) { const e = Math.min(s1, s + 3.2), mid = (s + e) / 2, x = ax + ux * mid, z = az + uz * mid, n = noise(x * 0.5, z * 0.5); B.feelBox(x - uz * (n - 0.5) * jitter, Y(x, z), z + ux * (n - 0.5) * jitter, thick + n * 0.4, (hgt + n * 0.9) * tall, e - s + (round ? -0.2 : 0.4), ry); }
    }
  };
  const onGround = (x, z) => height(x, z) - 0.4;
  /** A thing's own frame, for what's built: u across it, w up, v out in front of it (`face` as a beast's face: 0 is south).
   *  Every part takes (u, w, v), so a cart or a cottage is written once and stood anywhere. */
  const frame = (x, z, face = 0, y = height(x, z), G = B) => {
    const c = Math.cos(face), n = Math.sin(face), P = (u, w, v) => V(x + u * c + v * n, y + w, z - u * n + v * c), hue = (col) => (typeof col === 'number' ? C(col) : col);
    const f = {
      P, x, y, z, face, ground: (u, v) => { const p = P(u, 0, v); return height(p.x, p.z) - y; },
      box: (m, u, w, v, ww, hh, dd, col, o = {}) => { const p = P(u, w, v); G.box(m, p.x, p.y, p.z, ww, hh, dd, hue(col), { solid: false, tex: 1.4, ...o, ry: face + (o.ry || 0) }); },
      limb: (m, a, b, ra, rb, col, o = {}) => G.limb(m, P(...a), P(...b), ra, rb, hue(col), o),
      lump: (m, u, w, v, rx, ry, rz, col, o = {}) => { const p = P(u, w, v); G.lump(m, p.x, p.y, p.z, rx, ry, rz, hue(col), { jitter: 0.1, ...o }); },
      stem: (m, u, w, v, r0, r1, h, col, o = {}) => { const p = P(u, w, v); return G.stem(m, p.x, p.y, p.z, r0, r1, h, hue(col), { solid: false, ...o }); },
      drum: (m, u, w, v, r, h, col, o = {}) => { const p = P(u, w, v); return G.stem(m, p.x, p.y, p.z, r, o.r1 ?? r * 0.94, h, hue(col), { n: 8, cap: true, solid: false, dark: 0.75, ...o }); },
      card: (u, w, v, ww, hh, tile, col, o = {}) => { const p = P(u, w, v); G.card(F, p.x, p.y, p.z, ww, hh, TILES[tile], hue(col), { ...o, ry: face + (o.ry || 0) }); },
      quad: (m, a, b, cc, d, col, o = {}) => { const q = [P(...a), P(...b), P(...cc), P(...d)]; G.quad(m, ...q, hue(col), !!o.solid, o.tex || 1.4); if (o.both) G.quad(m, q[3], q[2], q[1], q[0], hue(col).clone().multiplyScalar(0.8), false, o.tex || 1.4); },
      feel: (u, w, v, ww, hh, dd, ry = 0) => { const p = P(u, w, v); G.feelBox(p.x, p.y, p.z, ww, hh, dd, face + ry); },
      // a cloth hung along a line or from a pole: two faces, a little full at the foot
      cloth: (a, b, drop, col, o = {}) => { const A = P(...a), Z = P(...b), k = o.full ?? 0.12, L = V(A.x + n * k, A.y - drop, A.z + c * k), R = V(Z.x + n * k, Z.y - drop * (o.torn ?? 1), Z.z + c * k); G.quad(mats.cloth, L, R, Z, A, hue(col), false, 1); G.quad(mats.cloth, A, Z, R, L, hue(col).clone().multiplyScalar(0.82), false, 1); },
    };
    return f;
  };
  // Things more than one people has.
  const sack = (f, u, v, s = 1, col = 0xd8bc84, w = f.ground(u, v)) => { f.lump(mats.cloth, u, w + 0.36 * s, v, 0.4 * s, 0.48 * s, 0.34 * s, col, { n: 6, rings: 2, jitter: 0.12, dark: 0.6 }); f.stem(mats.cloth, u, w + 0.76 * s, v, 0.07 * s, 0.17 * s, 0.2 * s, tint(col, 0.2), { n: 5, cap: true }); };
  const cask = (f, u, v, s = 1, col = 0x9a7444, w = f.ground(u, v)) => { f.stem(mats.wood, u, w - 0.05, v, 0.36 * s, 0.44 * s, 0.42 * s, col, { n: 8 }); f.stem(mats.wood, u, w + 0.37 * s, v, 0.44 * s, 0.36 * s, 0.42 * s, col, { n: 8, cap: C(col).multiplyScalar(0.7), dark: 1 }); f.stem(mats.stone, u, w + 0.36 * s, v, 0.455 * s, 0.455 * s, 0.07 * s, 0x5a5650, { n: 8, dark: 1 }); };
  const crock = (f, u, v, s, col, w = f.ground(u, v)) => { f.stem(mats.cloth, u, w, v, 0.13 * s, 0.24 * s, 0.24 * s, col, { n: 7, dark: 0.7 }); f.stem(mats.cloth, u, w + 0.24 * s, v, 0.24 * s, 0.15 * s, 0.16 * s, col, { n: 7, dark: 1, cap: C(0x2a1c14) }); };
  const basket = (f, u, v, s, fill, w = f.ground(u, v)) => { f.stem(mats.wood, u, w, v, 0.3 * s, 0.4 * s, 0.36 * s, 0xb08a50, { n: 8, tex: 0.6 }); if (fill) for (let k = 0; k < 6; k++) f.lump(mats.cloth, u + Math.cos(k * 1.05) * 0.2 * s, w + 0.36 * s, v + Math.sin(k * 1.05) * 0.2 * s, 0.14 * s, 0.13 * s, 0.14 * s, fill, { n: 4, rings: 1, jitter: 0 }); };
  const rushlight = (f, u, v, h = 1.3, w = f.ground(u, v)) => { f.stem(mats.wood, u, w - 0.2, v, 0.05, 0.035, h + 0.2, 0x6a5030, { n: 4 }); f.lump(mats.ember, u, w + h + 0.1, v, 0.09, 0.17, 0.09, 0xffd068, { n: 4, rings: 1, jitter: 0, dark: 0.9, light: 1 }); };
  // Where a way's taken with a tool, the land says so, and says it the same way everywhere: the grass is worn to straw where
  // feet and rope and pole-ends have been, and there's a scrap of red tied to whatever was used.
  const STRAW = 0xecca6c, RAG = 0xf03a30;
  const soil = (x, z) => { const i = Math.min(NX - 2, Math.max(0, Math.floor((x - XMIN) / S))), j = Math.min(NZ - 2, Math.max(0, Math.floor((z - ZMIN) / S))), u = (x - XMIN) / S - i, w = (z - ZMIN) / S - j, v = j * NX + i; return cols[v].clone().lerp(cols[v + 1], u).lerp(cols[v + NX].clone().lerp(cols[v + NX + 1], u), w); };
  /** A patch worn to straw, fading at its edge into whatever the ground is. On a floor, say how high (`y`) and what it fades into. */
  const worn = (x, z, r = 1.6, { col = STRAW, y = null, into = null, m = mats.grass } = {}) => {
    const N3 = 12, RR = [0, 0.4, 0.75, 1.15, 1.5], WW = [1, 0.96, 0.8, 0.4, 0];
    const at = (k, i) => { const t = (i % N3) / N3 * Math.PI * 2; let q = RR[k] * r * (k ? 0.86 + 0.28 * noise(x + (i % N3) * 1.9, z + k) : 0); while (y === null && q > 0.3 && Math.abs(height(x + Math.cos(t) * q, z + Math.sin(t) * q) - height(x, z)) > 0.7) q *= 0.8; const px = x + Math.cos(t) * q, pz = z + Math.sin(t) * q; return [V(px, (y ?? height(px, pz)) + 0.045, pz), (into === null ? soil(px, pz) : C(into)).lerp(C(col), WW[k] * (0.86 + 0.14 * noise(px * 2, pz * 2)))]; };
    for (let k = 0; k < RR.length - 1; k++) for (let i = 0; i < N3; i++) { const [a, ca] = at(k, i), [b, cb] = at(k, i + 1), [c, cc] = at(k + 1, i + 1), [d, cd] = at(k + 1, i); if (k) B.quad(m, a, b, c, d, [ca, cb, cc, cd], false, 3); else B.tri(m, a, c, d, [ca, cc, cd], false, 3); }
  };
  /** The same as a path: a line trodden from place to place, `w` wide. */
  let laid = 0; // (each a hair above the last, so where two meet one of them's on top)
  const trodden = (pts, w = 1.1, col = STRAW, much = 0.8) => {
    const lift = 0.03 + 0.007 * (laid++ % 5);
    const P = []; for (let k = 0; k < pts.length - 1; k++) { const [ax, az] = pts[k], [bx, bz] = pts[k + 1], n = Math.max(1, Math.round(Math.hypot(bx - ax, bz - az) / 0.8)); for (let j = k ? 1 : 0; j <= n; j++) P.push([ax + (bx - ax) * j / n, az + (bz - az) * j / n]); }
    const row = (k) => { const [ax, az] = P[Math.max(0, k - 1)], [bx, bz] = P[Math.min(P.length - 1, k + 1)], L = Math.hypot(bx - ax, bz - az) || 1, end = Math.min(1, Math.min(k, P.length - 1 - k) / 2 + 0.15); return [-1, -0.45, 0.45, 1].map((o) => { const q = o * w * (0.8 + 0.4 * noise(k * 0.9, o + pts[0][0])), x = P[k][0] - (bz - az) / L * q, z = P[k][1] + (bx - ax) / L * q; return [V(x, height(x, z) + lift, z), soil(x, z).lerp(C(col), Math.abs(o) === 1 ? 0 : much * end * (0.85 + 0.15 * noise(x * 2, z * 2)))]; }); };
    for (let k = 0; k < P.length - 1; k++) { const A = row(k), Z = row(k + 1); for (let i = 0; i < 3; i++) B.quad(mats.grass, A[i][0], A[i + 1][0], Z[i + 1][0], Z[i][0], [A[i][1], A[i + 1][1], Z[i + 1][1], Z[i][1]], false, 3); }
  };
  /** A lantern on a post, lit: it says somebeast comes this way after dark. */
  const lanterns = [], lantern = (x, z, g, h) => { lanterns.push(V(x, g + h + 0.1, z)); B.stem(mats.wood, x, g - 0.3, z, 0.13, 0.1, h + 0.3, C(0xb8925a), { n: 5 }); B.lump(mats.ember, x, g + h + 0.1, z, 0.16, 0.21, 0.16, C(0xffc860), { n: 5, rings: 1, jitter: 0, dark: 0.85 }); B.lump(mats.wood, x, g + h + 0.36, z, 0.24, 0.12, 0.24, C(0x8a7050), { n: 5, rings: 1, jitter: 0, cut: 0 }); };
  /** The same, hung: on a cord from whatever's over it (`from`, how high that is). `day`: one that's to be found by day too. (The lamps burn low by day, by where they're said to hang: weather.js,
   *  panes. This one's light is said to fall from just under it, so it's left as bright as it's made.) */
  const hung = (x, y, z, from, day = false) => { lanterns.push(V(x, y - (day ? 0.6 : 0), z)); B.limb(mats.cloth, V(x, from, z), V(x, y + 0.26, z), 0.018, 0.018, C(0x8a7a58), { n: 3 }); B.lump(mats.ember, x, y, z, 0.15, 0.19, 0.15, C(0xffc860), { n: 5, rings: 1, jitter: 0, dark: 0.85 }); B.lump(mats.wood, x, y + 0.23, z, 0.22, 0.11, 0.22, C(0x8a7050), { n: 5, rings: 1, jitter: 0, cut: 0 }); };
  /** A hole with a fire at the bottom of it: the glow small and far down, and the courses of the shaft lit less and less toward the lip. (Warm air comes up it too: crossings.js.) */
  const warmHoles = [];
  const fromBelow = (x, y, z, r, up = 0) => {
    warmHoles.push(V(x, y + up, z)); const N2 = 10, P = (k, q, h) => { const a = k / N2 * Math.PI * 2; return V(x + Math.cos(a) * r * q, y + h, z + Math.sin(a) * r * q); }, hot = C(0xffd080), red = C(0xd8641c);
    for (let k = 0; k < N2; k++) {
      B.tri(mats.ember, V(x, y + 0.012, z), P(k + 1, 0.27, 0.012), P(k, 0.27, 0.012), [hot, red, red], false); B.quad(mats.ember, P(k, 0.27, 0), P(k + 1, 0.27, 0), P(k + 1, 1, 0), P(k, 1, 0), C(0x140a06), false);
      [[0.3, 0.47, 0xa84a18], [0.51, 0.71, 0x64290f], [0.76, 0.99, 0x35180c]].forEach(([a, b, h], j) => { const o = j * 0.5, c = tint(h, noise(k * 1.7, j + x), 0.35); B.quad(mats.ember, P(k + o + 0.06, a, 0.008), P(k + o + 0.94, a, 0.008), P(k + o + 0.94, b, 0.008), P(k + o + 0.06, b, 0.008), [C(c).multiplyScalar(1.25), C(c).multiplyScalar(1.25), c, c], false); });
      if (up) B.quad(mats.ember, P(k, 1, 0), P(k + 1, 1, 0), P(k + 1, 1, up), P(k, 1, up), [C(0x35180c), C(0x35180c), C(0x170d08), C(0x170d08)], false);
    }
  };
  /** A plank door that doesn't open, and looks it: dark at the edges, a bar across it in its brackets. (It had the light of whoever's in there all
   *  round it, and that's what a way in looks like: 12-26.) */
  const shutDoor = (f, w, h, col = 0x8a6238, two = false) => {
    for (const [u, v, ww, hh] of [[0, h, w + 0.42, 0.2], [-w / 2 - 0.12, 0, 0.18, h], [w / 2 + 0.12, 0, 0.18, h]]) f.box(mats.wood, u, v, 0.04, ww, hh, 0.2, 0x5e4630); f.box(mats.wood, 0, 0.0, 0.01, w + 0.06, h, 0.06, 0x241c16);
    const n = Math.round(w / 0.26), W = w - 0.1; for (let k = 0; k < n; k++) f.box(mats.wood, -W / 2 + (k + 0.5) * W / n, 0.06, 0.07, W / n - 0.012, h - 0.13, 0.07, tint(col, noise(k, w), 0.24)); f.box(mats.wood, 0, h * 0.55, 0.2, w + 0.5, 0.17, 0.12, 0x7a6248); for (const s of [-1, 1]) f.box(mats.cloth, s * (w / 2 + 0.12), h * 0.55 - 0.06, 0.2, 0.12, 0.29, 0.18, 0x2a2620);
    for (const v of [0.24, h - 0.42]) for (const s of two ? [-1, 1] : [0]) f.box(mats.wood, s * W / 4, v, 0.125, two ? W / 2 - 0.08 : W * 0.94, 0.13, 0.05, 0x6a4c2c); f.lump(mats.cloth, two ? 0.16 : W * 0.34, h * 0.46, 0.17, 0.06, 0.06, 0.05, 0x2a2620, { n: 5, rings: 1, jitter: 0 });
  };
  /** Flagstones, laid three abreast over whatever the ground does (one long slab went under the first rise). */
  const paved = (pts, half = 1.35, col = 0xa8a48a) => {
    const P = []; for (let k = 0; k < pts.length - 1; k++) { const [ax, az] = pts[k], [bx, bz] = pts[k + 1], n = Math.max(1, Math.round(Math.hypot(bx - ax, bz - az) / 1.05)); for (let j = k ? 1 : 0; j <= n; j++) P.push([ax + (bx - ax) * j / n, az + (bz - az) * j / n]); }
    const at = (k, o) => { const [ax, az] = P[Math.max(0, k - 1)], [bx, bz] = P[Math.min(P.length - 1, k + 1)], L = Math.hypot(bx - ax, bz - az) || 1; return [P[k][0] + (bz - az) / L * o, P[k][1] - (bx - ax) / L * o]; };
    for (let k = 0; k < P.length - 1; k++) for (let i = 0; i < 3; i++) {
      const n = noise(k * 1.3, i * 2.1 + pts[0][0]), jog = (noise(k, 5) - 0.5) * 0.3, o0 = half * (1 - i * 2 / 3 + (i ? jog : 0)), o1 = half * (1 - (i + 1) * 2 / 3 + (i < 2 ? jog : 0)), e = (o1 - o0) * 0.05; if (n > 0.9 && i !== 1) continue; // one gone, here and there
      const q = [[k, o0 + e], [k, o1 - e], [k + 1, o1 - e], [k + 1, o0 + e]].map(([r, o], m) => { const [x, z] = at(r, o), [X, Z] = at(m < 2 ? r + 1 : r - 1, o), x1 = x + (X - x) * 0.05, z1 = z + (Z - z) * 0.05; return V(x1, height(x1, z1) + 0.055, z1); });
      B.quad(mats.flag, ...q, tint(col, n, 0.24), false);
    }
  };
  const rag = (x, y, z, face = 0, s = 1) => { const f = frame(x, z, face, y); f.lump(mats.cloth, 0, 0, 0, 0.1 * s, 0.1 * s, 0.1 * s, RAG, { n: 5, rings: 1, jitter: 0 }); f.cloth([0, 0.08 * s, 0], [0.8 * s, -0.06 * s, 0.08], 0.28 * s, RAG, { full: 0.1 }); f.cloth([0.04, 0, 0.04], [0.55 * s, -0.36 * s, 0.16], 0.22 * s, 0xd82a28); };
  /** Where poles have been set down: worn ground, the holes they left with the earth thrown up behind, and the butt of one that
   *  broke, still standing in the last and leaning the way it was going (`face`), a scrap of red on it. */
  const poled = (x, z, face, { r = 1.9, stump = 1 } = {}) => {
    worn(x, z, r); const f = frame(x, z, face);
    for (const [u, v] of [[-0.55, 0.1], [0.1, 0.35], [-0.15, -0.5], [0.65, -0.25]]) { const w = f.ground(u, v); f.box(mats.cloth, u, w + 0.03, v, 0.15, 0.03, 0.34, 0x2c2016); f.lump(mats.grass, u, w + 0.02, v - 0.3, 0.2, 0.12, 0.13, 0x8a6a42, { n: 5, rings: 1, cut: 0, jitter: 0.3 }); }
    if (stump) { const w = f.ground(1.35 * stump, 0.5), a = [1.35 * stump, w - 0.3, 0.35], b = [1.35 * stump - 0.12 * stump, w + 1.75, 0.95]; f.limb(mats.wood, a, b, 0.085, 0.07, 0xe0bc7c, { n: 5 }); f.limb(mats.wood, b, [b[0] + 0.05, b[1] + 0.28, b[2] + 0.02], 0.055, 0.01, 0xf8e4b0, { n: 3 }); const p = f.P(b[0], b[1] - 0.22, b[2]); rag(p.x, p.y, p.z, face + (stump > 0 ? 0 : Math.PI)); }
  };
  /** A rail that holds: ash poles lashed to posts, as high as her waist, along a line of [x, y, z] (`y` the floor it stands on). It's felt just
   *  as far as it's seen. `broke`: at which of its ends it's snapped off (0 its first, 1 its last, 2 both). */
  const railed = (pts, { h = 0.76, every = 1.7, col = 0xc8a878, broke = -1, post = 0.085, foot = 0.25 } = {}) => {
    const P = pts.map((p) => V(...p)); let k = 0;
    for (let i = 0; i < P.length - 1; i++) {
      const a = P[i], b = P[i + 1], L = Math.hypot(b.x - a.x, b.z - a.z), n = Math.max(1, Math.round(L / every)), at = (t, y) => { const v = a.clone().lerp(b, t); v.y += y; return v; };
      B.feel(at(0, -0.1), at(1, -0.1), at(1, h + 0.04), at(0, h + 0.04));
      for (let j = i ? 1 : 0; j <= n; j++) { const p = at(j / n, 0), q = noise(p.x * 1.3, p.z * 1.7); B.stem(mats.wood, p.x, p.y - foot, p.z, post * 1.15, post, h + foot + 0.1 + q * 0.06, tint(col, q, 0.16).multiplyScalar(0.8), { n: 5, solid: false, cap: true }); B.stem(mats.cloth, p.x, p.y + h - 0.09, p.z, post * 1.5, post * 1.5, 0.12, C(0xe8d49c), { n: 5, solid: false, dark: 1 }); }
      for (let j = 0; j < n; j++, k++) for (const [y, r] of [[h - 0.03, 0.062], [h * 0.48, 0.048]]) { const s = 0.12 / Math.max(1, L); B.limb(mats.wood, at(j / n - s, y + 0.03 * noise(k, y)), at((j + 1) / n + s, y - 0.03 * noise(y, k)), r, r * 0.86, tint(col, noise(k * 1.7, y * 3), 0.16), { n: 4 }); }
    }
    for (const [e, o] of [[P[0], P[1]], [P[P.length - 1], P[P.length - 2]]].filter((_, i) => broke === i || broke === 2)) { // where it's gone: the stumps of the poles, pale at the break, and one hanging
      const u = e.clone().sub(o).setY(0).normalize(), to = (d, y, s = 0) => V(e.x + u.x * d - u.z * s, e.y + y, e.z + u.z * d + u.x * s);
      B.limb(mats.wood, to(-0.05, h - 0.02), to(0.42, h + 0.02, 0.05), 0.06, 0.035, C(0xf4e2b4), { n: 4 }); B.limb(mats.wood, to(-0.05, h * 0.48), to(0.62, 0.02, -0.12), 0.048, 0.03, C(0xf4e2b4), { n: 4 });
    }
  };
  // Tally's: a peg with a red head, a cord from peg to peg, a post that says how much.
  const peg = (x, z, G = B, h = 0.75) => { const y = height(x, z); G.stem(mats.wood, x, y - 0.25, z, 0.075, 0.055, h + 0.25, C(0xe0c896), { n: 4 }); G.stem(mats.cloth, x, y + h, z, 0.085, 0.07, 0.16, C(0xd8402a), { n: 4, cap: true, dark: 0.9 }); return V(x, y + h * 0.82, z); };
  const pegged = (pts, step = 0, G = B) => { let was = null; for (let k = 0; k < pts.length; k++) { const [x, z] = pts[k], [x1, z1] = pts[k + 1] || pts[k], L = Math.hypot(x1 - x, z1 - z), n = step ? Math.max(1, Math.round(L / step)) : 1; for (let j = 0; j < (k < pts.length - 1 ? n : 1); j++) { const p = peg(x + (x1 - x) * j / n, z + (z1 - z) * j / n, G); if (was) G.limb(mats.cloth, was, p, 0.018, 0.018, C(0xe8dcc0)); was = p; } } };
  const tithePost = (x, z, face, n = 4, G = B) => { const f = frame(x, z, face, height(x, z), G); f.box(mats.wood, 0, -0.3, 0, 0.3, 2.2, 0.26, 0x8a6e48, { solid: true }); f.box(mats.cloth, 0, 1.9, 0, 0.4, 0.14, 0.36, 0xf0c038); f.box(mats.wood, 0, 1.0, 0.16, 0.66, 0.66, 0.06, 0xe4cc94, { tex: 3 }); for (let k = 0; k < n; k++) f.limb(mats.cloth, k === 4 ? [-0.24, 1.14, 0.21] : [-0.21 + k * 0.12, 1.14, 0.21], k === 4 ? [0.24, 1.56, 0.21] : [-0.21 + k * 0.12, 1.54, 0.21], 0.022, 0.022, 0x3a2416); };
  const near = (x, z, list) => list.some(([a, b, r]) => Math.hypot(x - a, z - b) < r);
  const rick = (x, z, s, col = 0xe0bc5c, solid = true) => { const y = height(x, z); B.stem(mats.grass, x, y - 0.3, z, 1.2 * s, 1.5 * s, 1.5 * s, C(col), { n: 9, solid: false, tex: 0.9 }); B.stem(mats.grass, x, y + 1.0 * s, z, 1.8 * s, 1.2 * s, 0.85 * s, C(col).multiplyScalar(1.05), { n: 9, solid: false, tex: 0.9, dark: 0.7 }); B.stem(mats.grass, x, y + 1.85 * s, z, 1.2 * s, 0.1, 0.9 * s, C(col).multiplyScalar(1.12), { n: 9, solid: false, tex: 0.9, dark: 0.98 }); B.stem(mats.wood, x, y + 2.6 * s, z, 0.06, 0.05, 0.7 * s, C(0x8a6a40), { n: 4, solid: false }); for (let k = 0; k < 3; k++) { const a = k * 2.1 + x; B.limb(mats.cloth, V(x + Math.cos(a) * 0.2, y + 2.7 * s, z + Math.sin(a) * 0.2), V(x + Math.cos(a) * 1.86 * s, y + 1.05 * s, z + Math.sin(a) * 1.86 * s), 0.035, 0.035, C(0xa87c3c)); } if (solid) B.feelBox(x, y - 0.3, z, 2.85 * s, 2.7 * s, 2.85 * s, x); };
  const LAMP = { candle: [0xffa850, 0xffe0a0], worm: [0xd8f070, 0xe8ff80], ember: [0xff8a34, 0xffb050], rush: [0xffc860, 0xffd070], day: [0xbcd0d8, 0] };
  const litBy = (p, base, lamps, amb) => { const c = base.clone().multiplyScalar(amb); for (const [x, y, z, kind, reach] of lamps) { const k = Math.max(0, 1 - Math.hypot(p.x - x, p.y - y, p.z - z) / reach); if (k > 0) { const L = C(LAMP[kind][0]), q = k * k * 1.7; c.r += base.r * L.r * q; c.g += base.g * L.g * q; c.b += base.b * L.b * q; } } return c; };
  // Under the ground, whatever's drawn between these two calls is lit by the room's own lamps, as its walls are.
  const lampLit = (lamps, amb, draw, G = B) => {
    const from = [mats.warm, mats.dim, mats.lit].map((m) => G.part(m).pos.length); draw();
    [mats.warm, mats.dim, mats.lit].forEach((m, i) => { const p = G.part(m), c = C(0); for (let k = from[i]; k < p.pos.length; k += 3) { const v = V(p.pos[k], p.pos[k + 1], p.pos[k + 2]), l = litBy(v, c.setRGB(p.col[k], p.col[k + 1], p.col[k + 2]), lamps, amb); p.col[k] = l.r; p.col[k + 1] = l.g; p.col[k + 2] = l.b; } });
  };

  // ------------------------------------------------------------ the Long Hedge, row 6: a place you walk inside
  // "For animals, hedgerows are full of life - they ARE a commons" (Jason). Its faces are open where a way goes into it
  // (the fields, the Library's south gate, Lammas Field, the Carr) and close where none does.
  const HZ0 = cellZ(5), HZ1 = cellZ(6), HMID = (HZ0 + HZ1) / 2;
  const LANE_A = { x: south ? south.at : 0, z: HZ0 }, LANE_B = { x: cellX(7.65), z: HZ1 }; // the mill lane
  // where it goes through the hedge's south face: wide, its west side run along the line of sight from under the gate's arch, so she sees the mill's lit windows in it before she's out
  const THROUGH = { z0: HMID + 2.6, z1: HZ1 - 0.8, w0: -9.8, w1: -12.6, e0: 0.2, e1: -5.9 }, inMouth = (x, z, m = 0) => { const t = (z - THROUGH.z0) / (THROUGH.z1 - THROUGH.z0); return t > -0.02 && z < HZ1 && x > THROUGH.w0 + (THROUGH.w1 - THROUGH.w0) * t - m && x < THROUGH.e0 + (THROUGH.e1 - THROUGH.e0) * t + m; };
  const CUT = { x: cellX(1.5), half: 2.2 }; // the bramble cut, Mistwood to Lammas Field
  const ARCH_H = { z: HMID, half: 2.5 }; // the living arch over the Holloway
  const laneD = (x, z) => { // distance from the mill lane's centre line
    const dx = LANE_B.x - LANE_A.x, dz = LANE_B.z - LANE_A.z, t = Math.min(1, Math.max(0, ((x - LANE_A.x) * dx + (z - LANE_A.z) * dz) / (dx * dx + dz * dz)));
    return Math.hypot(x - LANE_A.x - t * dx, z - LANE_A.z - t * dz);
  };
  const HEDGE = 0x6c9434;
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
    if (c === 7) sx.splice(0, 1, [x0, THROUGH.w1 + 0.9], [THROUGH.e1, x1]); // (to the lane's edge, so the end of its own hedge is stopped up)
    if (c === 8) sx.splice(0, 1, [x0, 16.4], [16.4, x1, 0.8]); if (c === 9) sx.splice(0, 1, [x0, 34.2, 0.8], [34.2, x1]); // (set back behind the hedge folk's bank: their front rooms are in it)
    for (const [a, b, back = 0] of sx) seg(mats.leaf, a, HZ1 - 1.2 + back, b, HZ1 - 1.2 + back, faceTop, 3.9, 2.4, HEDGE, { gaps: ts === 'hedge-open' && c !== 13 ? 2.6 : 0 }); // (N7's the great pollard's pool, over her head right behind the hedge: no gap goes through onto that)
  }
  // the ends: against the gorge either side of the arch, and against the Burning
  for (const x of [GX0 - 1.2, GX1 + 1.2]) {
    seg(mats.leaf, x, HZ0, x, ARCH_H.z - ARCH_H.half - 0.3, faceTop, 3.9, 2.4, HEDGE);
    seg(mats.leaf, x, ARCH_H.z + ARCH_H.half + 0.3, x, HZ1, faceTop, 3.9, 2.4, HEDGE);
  }
  seg(mats.leaf, cellX(15) - 1.2, HZ0, cellX(15) - 1.2, HZ1, faceTop, 3.9, 2.4, 0x3a3a26); // scorched, where it meets the Burning
  // the mill lane's sides through the hedge's southern half (its northern half opens into the hedge), and a lantern on each
  for (const [a, b, o] of [[THROUGH.w0, THROUGH.w1, 1], [THROUGH.e0, THROUGH.e1, -1]]) { seg(mats.leaf, a, THROUGH.z0, b, THROUGH.z1, faceTop, 3.9, 1.8, HEDGE); const x = a + o * 1.7, z = THROUGH.z0 - 0.2; lantern(x, z, height(x, z), 1.9); }
  // the cut's sides, the whole way through
  for (const o of [-1, 1]) seg(mats.leaf, CUT.x + o * (CUT.half + 1.1), HZ0 + 1.2, CUT.x + o * (CUT.half + 1.1), HZ1 - 1.2, faceTop, 3.9, 1.8, HEDGE);
  // stems inside, and the roof of leaves over it all
  const clearOfLanes = (x, z, m = 2.6) => laneD(x, z) > m + 0.4 && !inMouth(x, z, m - 1) && Math.abs(x - CUT.x) > CUT.half + 2 && !(x > UTRENCH.x0 - 2 && x < UTRENCH.x1 + 2 && z < UTRENCH.z1 + 1);
  scatter('e', 4.4, (x, z, n) => { // the way along the middle is kept clear
    if (z < HZ0 + 3 || z > HZ1 - 3 || Math.abs(z - HMID) < 2.4 || !clearOfLanes(x, z) || Math.hypot(x - 146, z - 37.6) < 4.6) return; // (nor in the hut on stilts)
    const y = height(x, z), w = 0.16 + n * 0.2, top = B.stem(mats.wood, x, y - 0.3, z, w * 1.25, w * 0.8, 5.3, tint(0x7c6648, n), { n: 5, flare: 0.8, lean: (n - 0.3) * 1.8, dir: n * 40 });
    for (let k = 0; k < 2; k++) { const t = n * 50 + k * 2.6; B.limb(mats.wood, V3(top, 0, -1.3 + k * 0.4, 0), V3(top, Math.cos(t) * 1.7, 0.5, Math.sin(t) * 1.7), w * 0.6, w * 0.25, C(0x6a563c)); }
  }, 11);
  for (let x = cellX(0) + 2; x < cellX(15); x += 4.4) for (let z = HZ0 + 1.8, k = 0; z < HZ1; z += 4.6, k++) { // the roof of leaves, let in here and there
    const n = noise(x * 0.3, z * 0.3), ox = (k % 2) * 2.2, y = (x + ox > GX0 && x + ox < GX1) ? 0.5 : height(x + ox, z);
    if (k > 0 && k < 3 && n > 0.72) continue; // a gap, and the light through it
    mass(x + ox, y + 5.9 + n * 0.9, z, 3.1, leafCol(0x7ea23a, x, z), { flat: 0.5, cards: 2, seed: x + z, dark: 0.55 });
  }
  // the living arch over the Holloway at K6: the hedge grown across the gorge, its top a way along the hedge
  {
    const ax = GX0 - 2, bx = GX1 + 2, y = 0.5, z0 = ARCH_H.z - ARCH_H.half, z1 = ARCH_H.z + ARCH_H.half;
    B.feel(V(ax, y, z1), V(bx, y, z1), V(bx, y, z0), V(ax, y, z0));
    for (let x = ax; x < bx; x += 2.2) {
      const n = noise(x, 3);
      box(mats.wood, x + 1.1, y - 1.1, ARCH_H.z, 2.3, 1.1, z1 - z0, tint(0x7a6444, n), { solid: false, tex: 1.6 });
      for (const k of [0, 1]) { const hx = x + 0.6 + k, hz = ARCH_H.z + (noise(x + k, 8) - 0.5) * 4; B.limb(mats.wood, V(hx, y - 1, hz), V(hx + n - 0.5, y - 2.4 - n * 2.5, hz + 0.3), 0.1, 0.03, C(0x7a6848)); sprig(hx, y - 2.6 - n * 1.6, hz, n * 6, 1.6, 1.9, 'sprig', leafCol(0x7ea23a, x, k), -0.2); } // what hangs below
    }
    for (const z of [z0 - 0.5, z1 + 0.5]) seg(mats.leaf, ax, z, bx, z, y - 0.2, 2.4, 1.0, HEDGE);
    B.quad(mats.wood, V(ax - 1.8, height(ax - 1.8, z1) - 0.06, z1), V(ax + 0.02, y, z1), V(ax + 0.02, y, z0), V(ax - 1.8, height(ax - 1.8, z0) - 0.06, z0), C(0x7a6444), true, 1.6); // a board up onto it: its edge was a step too high for her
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
    seg(mats.leaf, ax, az, ax, CAUSE.z - 2.8, onGround, 3.2, 2.2, 0x5e7a34);
    seg(mats.leaf, bx, CAUSE.z + 2.8, bx, bz, onGround, 3.2, 2.2, 0x5e7a34);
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
    B.quad(mats.grass, V(cellX(13) + 0.2, top + 0.02, z + 4.02), V(cellX(13) + 3.05, top + 0.02, z + 4.02), V(cellX(13) + 3.05, top + 0.02, z), V(cellX(13) + 0.2, top + 0.02, z), C(0xa2ac50), false, 3); // turf on it
  }
  // the millpond's dam, along the gorge (holloway|mill)
  box(mats.stone, GX0 - 0.4, -3.4, (cellZ(6) + cellZ(8)) / 2, 1.6, 4.1, cellZ(8) - cellZ(6), C(0x8a8a78), { tex: 2 });

  // ------------------------------------------------------------ gates: obstacles that go when the world opens a way
  const gates = [];
  const gate = (way, what, draw) => { const G = new Builder(); draw(G); gates.push({ way, what, builder: G }); };
  // And what's only there at some turn of the world: a trunk that's burnt, a barn that's being emptied. `when` is asked of what
  // crossings.js knows of it: { burnt(place), open(way), rung, weeks: since the supper (-1 before it), spring }.
  const changes = [], deep = []; // deep: every lamp in a room below: sky.js lights her and the beasts by them, as the walls are painted lit
  const change = (when, draw) => { const G = new Builder(), n = deep.length; draw(G); const lit = deep.slice(n).map((v) => [v, v.y]); changes.push({ builder: G, when: (t) => { const on = when(t); for (const [v, y] of lit) v.y = on ? y : 1e4; return on; } }); }; // (a lamp that isn't there lights nobeast)
  const turns = (when, draw) => change(when, (G) => { const was = B; B = G; draw(); B = was; }); // the same, for what's drawn with the land's own hands (a bush, a lamp, a frame)
  const bramble = (G, ax, az, bx, bz, hgt = 3.4) => {
    const L = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / L, uz = (bz - az) / L;
    for (let s = 0; s < L; s += 1.1) for (let k = 0; k < 2; k++) {
      const x = ax + ux * s + uz * (k - 0.5) * 1.2, z = az + uz * s - ux * (k - 0.5) * 1.2, n = noise(x * 0.9, z * 0.9);
      bush(x, z, 1.05 + n * 0.4, hgt * (0.72 + n * 0.5), k ? C(0x7a4a5c) : C(0x64803a), { G, tile: k ? 'berry' : 'sprig', cards: 3, solid: true });
      for (let q = 0; q < 2; q++) { const t = n * 30 + q * 2.4, y = height(x, z); G.limb(mats.wood, V(x, y + 0.1, z), V(x + Math.cos(t) * 1.3, y + hgt * (0.5 + n * 0.4), z + Math.sin(t) * 1.3), 0.07, 0.04, C(0x8a3a48)); }
    }
  };
  // fields|mistwood: the brambles along the Mistwood's edge, with the one stretch the billhook cuts (C4|D4)
  {
    const [ax, az, , ] = inset(along(2, 2, 'e'), -1.2), bz = cellZ(5);
    const cut0 = cellZ(3.5) - 3, cut1 = cellZ(3.5) + 3;
    for (const [a, b] of [[az, cut0], [cut1, bz]]) {
      for (let z = a; z < b; z += 1.1) for (let k = 0; k < 2; k++) {
        const x = ax - k * 1.1, n = noise(x * 0.9, z * 0.9);
        bush(x, z, 1.05 + n * 0.4, 3.4 * (0.78 + n * 0.45), k ? C(0x7a4a5c) : C(0x64803a), { tile: k ? 'berry' : 'sprig', cards: 2, solid: true, n: 5 });
      }
    }
    gate('way/fields/mistwood', 'brambles', (G) => bramble(G, ax, cut0, ax, cut1));
  }
  gate('way/lammas/mistwood', 'brambles', (G) => bramble(G, CUT.x - CUT.half, HMID, CUT.x + CUT.half, HMID));
  gate('way/hedge/underhedge', 'brambles', (G) => bramble(G, UTRENCH.x0, UTRENCH.z0 + 0.8, UTRENCH.x1, UTRENCH.z0 + 0.8, 2.6));
  // the fire's edge: Tally's crews burnt column P before the page woke, and it holds until Ash (way/carr/burning,
  // way/hillfoot/burning)
  const windrow = (G, ax, az, bx, bz, cold = false) => { // cold: the fire's gone out, and what's left lies there
    const L = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / L, uz = (bz - az) / L;
    for (let s = 0; s < L; s += 1.6) {
      const x = ax + ux * s, z = az + uz * s, n = noise(x * 0.7, z * 0.7), y = height(x, z);
      G.feelBox(x, y - 0.3, z, 1.8, 1.9 + n * 1.2, 1.8, n * 4); G.lump(mats.wood, x, y + 0.3, z, 1.15, 1.0 + n * 0.5, 1.05, tint(0x3a2c26, n), { n: 6, rings: 1, cut: -0.4, jitter: 0.35 });
      for (let q = 0; q < 3; q++) { const t = n * 20 + q * 2.1; G.limb(mats.wood, V(x - Math.cos(t) * 1.1, y + 0.2, z - Math.sin(t) * 1.1), V(x + Math.cos(t) * 0.9, y + 1.5 + n + q * 0.2, z + Math.sin(t) * 0.9), 0.14, 0.05, C(0x2c2420), { n: 4 }); }
      if (cold) continue;
      for (let q = 0; q < 4; q++) { const t = n * 30 + q * 1.6, h = 1.5 + noise(s + q, 4) * 1.7; G.stem(mats.ember, x + Math.cos(t) * 0.6, y + 0.35, z + Math.sin(t) * 0.6, 0.42 - q * 0.05, 0.02, h, C([0xff5a1c, 0xff8a28, 0xffb840, 0xffe070][q]), { n: 4, solid: false, dark: 0.85, lean: 0.35, dir: t }); }
      if (n > 0.6) G.box(mats.smoke, x, y + 3, z, 2.4, 9 + n * 6, 2.4, C(0x6a625a), { ry: n, solid: false });
    }
  };
  gate('way/carr/burning', 'fire', (G) => {
    const x = cellX(15) + 1.2;
    windrow(G, x, cellZ(3), x, cellZ(5)); windrow(G, x, cellZ(6), x, cellZ(8));
  });
  gate('way/hillfoot/burning', 'fire', (G) => windrow(G, cellX(15) - 2, CAUSE.z - 2.4, cellX(15) - 2, CAUSE.z + 2.4));
  // the east hedge road, burnt behind them at Embers (way/hedge/carr): the hedge is down, black, in every gap of its two faces that goes through to the Carr
  gate('way/hedge/carr', 'burnt', (G) => {
    for (const [r, dz] of [[4, 0.5], [6, -0.5]]) for (let c = 11; c < 15; c++) {
      if (placeOf(c, r) !== 'carr' || (r === 6 && c === 13)) continue; // (N7's has no gaps)
      for (let s = 3.7; s < CW; s += 6.2) windrow(G, cellX(c) + s, (r === 4 ? HZ0 : HZ1) + dz, cellX(c) + Math.min(CW, s + 2.4), (r === 4 ? HZ0 : HZ1) + dz, true);
    }
  });
  // the Buzzard's hurdles, at the far end of its ground (way/ashbridge/hillfoot: whoever holds the trunk holds these)
  gate('way/ashbridge/hillfoot', 'hurdles', (G) => {
    for (let z = -8.4; z < 6.8; z += 1.9) {
      const n = noise(z, 6), x = GX1 + 1.9 + (n - 0.5) * 0.5, y = height(x, z);
      G.box(mats.wood, x, y - 0.3, z + 0.95, 0.22, 2.0 + n * 0.3, 1.95, tint(0x8a7450, n), { tex: 1.4, ry: (n - 0.5) * 0.3 });
      G.box(mats.wood, x, y - 0.4, z, 0.3, 2.9 + n * 0.5, 0.3, tint(0x6a5a40, n), { ry: n });
    }
  });
  // the culvert's grate, in the gorge at K7 (way/holloway/culvert: the mattock)
  gate('way/holloway/culvert', 'grate', (G) => {
    for (let z = NOTCH.z0 + 0.2; z < NOTCH.z1; z += 0.5) G.box(mats.stone, CROOM.x0 - 0.2, -LANE, z, 0.18, LANE - 2.6, 0.16, C(0x3a3632));
    for (const y of [-5, -3.6]) G.box(mats.stone, CROOM.x0 - 0.2, y, (NOTCH.z0 + NOTCH.z1) / 2, 0.22, 0.2, NOTCH.z1 - NOTCH.z0, C(0x3a3632));
  });

  // The outsides of the rooms that stand above ground. Each comes off while she's in it (library.js), so the camera, which
  // stands further back than most of these rooms are wide, looks in as into a doll's house. What she feels doesn't change.
  const shells = [];
  const shell = (inside) => { const G = new Builder(); shells.push({ builder: G, inside }); return G; };
  const feelTri = (a, b, c) => B.solid.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);

  // ------------------------------------------------------------ rooms below, and ways down to them
  const zones = [{ place: null, test: (p) => { probe.x = p.x; probe.y = p.y; probe.z = p.z; return false; }, by: () => null }];
  // A room under the ground. What's felt is a floor, four walls and a vault; what's drawn is a skin of cells a couple of
  // paces across, lit in its vertices from the room's own lamps, since no sun gets down here (her lantern adds to it).
  const skin = (P, nu, nv, base, lamps, amb, tex = 2, m = mats.warm) => {
    const G = [], K = [];
    for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const p = P(i / nu, j / nv); G.push(p); K.push(litBy(p, base.clone().multiplyScalar(0.86 + 0.28 * noise(p.x * 0.7 + p.y, p.z * 0.7)), lamps, amb)); }
    const at = (i, j) => i * (nv + 1) + j;
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const q = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)]; B.quad(m, G[q[0]], G[q[1]], G[q[2]], G[q[3]], q.map((k) => K[k]), false, tex); }
  };
  const lampAt = ([x, y, z, kind]) => { if (kind === 'day') return; deep.push(V(x, y, z)); if (kind === 'candle') return; B.lump(mats.dim, x, y, z, 0.13, 0.17, 0.13, C(LAMP[kind][1]).multiplyScalar(1.15), { n: 4, rings: 1, jitter: 0, dark: 0.85, light: 1 }); B.lump(mats.wood, x, y - 0.2, z, 0.2, 0.1, 0.2, C(0x6a5034), { n: 5, rings: 1, jitter: 0 }); };
  const roomBox = (place, R, open = {}, { base = 0x9a8f7a, floorCol = 0x9c927c, lamps = [], amb = 0.2, flames = true } = {}) => {
    const { x0, x1, z0, z1, floor: f, ceil, rise = 0 } = R, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, hgt = ceil - f, W = C(base), long = x1 - x0 >= z1 - z0, cells = (d) => Math.max(1, Math.round(d / 2.4));
    B.feelBox(cx, f - 0.3, cz, x1 - x0, 0.3, z1 - z0);
    skin((u, v) => V(x0 + (x1 - x0) * u, f, z1 - (z1 - z0) * v), cells(x1 - x0), cells(z1 - z0), C(floorCol), lamps, amb, 3);
    if (!rise) { B.feelBox(cx, ceil, cz, x1 - x0 + 1.2, 0.4, z1 - z0 + 1.2); skin((u, v) => V(x0 + (x1 - x0) * u, ceil, z0 + (z1 - z0) * v), cells(x1 - x0), cells(z1 - z0), W, lamps, amb); } else { // a barrel vault along the room's long side
      const half = (long ? z1 - z0 : x1 - x0) / 2, a0 = long ? x0 : z0, a1 = long ? x1 : z1, mid = long ? cz : cx, N2 = 8;
      const P = (a, t) => { const s2 = mid - Math.cos(t * Math.PI) * half, y = ceil + Math.sin(t * Math.PI) * rise; return long ? V(a, y, s2) : V(s2, y, a); };
      skin((u, v) => P(long ? a0 + (a1 - a0) * u : a1 - (a1 - a0) * u, v), cells(a1 - a0), N2, W, lamps, amb);
      for (let k = 0; k < N2; k++) { const A = P(a0, k / N2), b = P(a1, k / N2), c = P(a1, (k + 1) / N2), d = P(a0, (k + 1) / N2); B.feel(A, b, c, d); }
      for (const [a, o] of [[a0, 1], [a1, -1]]) for (let k = 0; k < N2; k++) { // the ends, under the curve
        const A = P(a, k / N2), D = P(a, (k + 1) / N2), Q2 = long ? V(a, ceil, mid) : V(mid, ceil, a), f3 = (o > 0) === long ? [Q2, A, D] : [Q2, D, A];
        B.tri(mats.warm, ...f3, f3.map((p) => litBy(p, W, lamps, amb)), true, 2);
      }
    }
    const wall = (side, a, b) => {
      const gaps = (open[side] || []).slice().sort((p, q) => p[0] - q[0]), spans = [];
      let s = a;
      for (const [g0, g1] of gaps) { if (g0 > s) spans.push([s, g0]); s = Math.max(s, g1); }
      if (s < b) spans.push([s, b]);
      for (const [p, q] of spans) {
        const NU = cells(q - p), NV = Math.max(1, Math.round(hgt / 1.6)), X = (u) => p + (q - p) * u, Y = (v) => f + hgt * v;
        if (side === 'n') skin((u, v) => V(X(u), Y(v), z0), NU, NV, W, lamps, amb); else if (side === 's') skin((u, v) => V(X(1 - u), Y(v), z1), NU, NV, W, lamps, amb);
        else if (side === 'w') skin((u, v) => V(x0, Y(v), X(1 - u)), NU, NV, W, lamps, amb); else skin((u, v) => V(x1, Y(v), X(u)), NU, NV, W, lamps, amb);
        if (side === 'w' || side === 'e') B.feelBox(side === 'w' ? x0 - 0.3 : x1 + 0.3, f, (p + q) / 2, 0.6, hgt, q - p); else B.feelBox((p + q) / 2, f, side === 'n' ? z0 - 0.3 : z1 + 0.3, q - p, hgt, 0.6);
      }
    };
    wall('n', x0, x1); wall('s', x0, x1); wall('w', z0, z1); wall('e', z0, z1);
    if (flames) for (const l of lamps) lampAt(l);
    R.lamps = lamps; // what's set down in it later is lit by them too
    zones.push({ place, test: (p) => inRect(p.x, p.z, R) && p.y > f - 1 && p.y < ceil + rise * 0.8 });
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
    // the day at the top of it, seen from the dark (main.js lights it only then): lying on the ramp and its walls, less the further down, and a little way in over the room's floor
    const L = axis === 'x' ? R.x1 - R.x0 : R.z1 - R.z0, w = axis === 'x' ? R.z1 - R.z0 : R.x1 - R.x0, day = (k) => C(0xffffff).multiplyScalar(k), lit = (t) => day(0.05 + 0.5 * t * t);
    const at = (t, s, h) => { const u = yA < yB ? t : 1 - t, y = yA + (yB - yA) * Math.min(1, Math.max(0, u)) + h; return axis === 'x' ? V(R.x0 + L * u, y, R.z0 + w * s) : V(R.x0 + w * s, y, R.z0 + L * u); };
    const card = (a, b, c, d, k) => B.quad(mats.day, a, b, c, d, k, false), e = 0.43 / w;
    for (let i = 0; i < 6; i++) { const a = i / 6, b = (i + 1) / 6, K = [lit(a), lit(b), lit(b), lit(a)]; card(at(a, e, 0.03), at(b, e, 0.03), at(b, 1 - e, 0.03), at(a, 1 - e, 0.03), K); for (const s of [e, 1 - e]) card(at(a, s, 0), at(b, s, 0), at(b, s, 3), at(a, s, 3), K); }
    card(at(1, e, -0.2), at(1, 1 - e, -0.2), at(1, 1 - e, 5), at(1, e, 5), day(0.9)); card(at(0, e, 0.03), at(0, 1 - e, 0.03), at(-4 / L, 1 + e, 0.03), at(-4 / L, -e, 0.03), [lit(0), lit(0), day(0), day(0)]);
  };
  // the culvert: its grate opens on the gorge (the mattock), its outfall on the Carr, open from the first minute
  roomBox('place/culvert', CROOM, { w: [[NOTCH.z0, NOTCH.z1]], e: [[CTRENCH.z0, CTRENCH.z1]] }, { base: 0xa8624a, floorCol: 0x8a7a64, amb: 0.27,
    lamps: [[CROOM.x0 + 0.3, -4.2, 49.4, 'rush', 8], [CROOM.x1 - 0.4, -4.2, 60.6, 'rush', 8], [CROOM.x0 + 5, -5.2, 61.9, 'rush', 7], [CROOM.x1 - 5, -5.2, 48.1, 'rush', 7], [CROOM.x1 + 3, -3, 55, 'day', 11], [CROOM.x0 - 3, -3, 55, 'day', 9],
      [CROOM.x0 + 4.4, -2.7, 51.6, 'rush', 8], [CROOM.x0 + 11.8, -2.7, 58.6, 'rush', 8], [80.2, -4.9, 49.2, 'candle', 6.5], [81, -1.4, 55, 'day', 9.5]] }); // two of the fox's lanterns on hooks over the ring, the stubs on its seat, and the grating in the crown of the vault
  trench('place/culvert', CTRENCH, 'x', -LANE, -0.9);
  for (let z = CTRENCH.z0; z < CTRENCH.z1; z += 2) { const x = CTRENCH.x1, P = [V(x, -1.6, z), V(x, -1.6, z + 2), V(x, Math.max(-0.88, height(x, z + 2) + 0.03), z + 2), V(x, Math.max(-0.88, height(x, z) + 0.03), z)]; B.quad(mats.grass, ...P, C(0x5a5a3a), false); B.quad(mats.grass, P[3], P[2], P[1], P[0], C(0x5a5a3a), false); } // its lip, where it meets the Carr's bed
  box(mats.flag, GX1, -LANE - 0.3, 55, 2.2, 0.3, 6.2, C(0x8a8676)); // the mouth's floor
  // the mouth's sides, from the gorge's lip to the room: past the lip their level tops were a ledge into the gorge
  for (const z of [NOTCH.z0 - 0.4, NOTCH.z1 + 0.4]) box(mats.stone, GX1 - 0.04, -LANE - 0.3, z, 2.08, LANE - 0.6, 0.8, C(0x848272)); // (and no further: they stood a pace into the room, and with its wall left out for the lens they stood there alone, a sheet of brick)
  box(mats.stone, CROOM.x0 - 0.5, -2.6, (NOTCH.z0 + NOTCH.z1) / 2, 1.2, 1.4, NOTCH.z1 - NOTCH.z0 + 1.6, C(0x8a8878)); // its lintel
  box(mats.stone, GX1 + 0.9, -2.9, 55, 1.5, 5.4, 17.4, C(0x8e6a54)); // its head wall, up past the Carr's edge: the slope behind it fell away into the room
  zones.push({ place: 'place/holloway', test: (p) => inRect(p.x, p.z, NOTCH) && p.y < -3 }); // the mouth is the gorge's
  // the Underhedge, under the hedge at E6 (the billhook clears its mouth)
  trench('place/underhedge', UTRENCH, 'z', 0.5, UROOM.floor);
  roomBox('place/underhedge', UROOM, { n: [[UTRENCH.x0, UTRENCH.x1]] }, { base: 0x9a7048, floorCol: 0x8a6a44, amb: 0.3, lamps: [[UROOM.x0 + 0.5, -1.9, 43.4, 'rush', 6], [UROOM.x1 - 0.5, -1.9, 39, 'rush', 6], [(UROOM.x0 + UROOM.x1) / 2 + 1.75, -1.35, 43.6, 'rush', 4.6], [(UROOM.x0 + UROOM.x1) / 2, -0.6, 36, 'day', 8]], flames: false });
  // the barrow halls, under the great barrow, and the Delvings below them (a way between them, free)
  const BH = { x0: GB.x - 16, x1: GB.x + 16, z0: GB.z - 7.6, z1: GB.z + 6.8, floor: -1.6, ceil: 0.9, rise: 2.1 };
  const DV = { x0: GB.x - 25, x1: GB.x + 15, z0: -41, z1: -28.6, floor: -6.6, ceil: -3.4, rise: 2.7 };
  const DR = { x0: GB.x - 14.4, x1: GB.x - 11.2, z0: BH.z1, z1: DV.z0 + 2 }; // the stair between them
  const wormsAlong = (z, y, x0, x1, step, kind, reach) => { const out = []; for (let x = x0; x <= x1; x += step) out.push([x, y, z, kind, reach]); return out; };
  roomBox('place/barrowhalls', BH, { s: [[DR.x0, DR.x1]] }, { base: 0xa8a08a, floorCol: 0x9a8e72, amb: 0.22, lamps: [...wormsAlong(BH.z0 + 0.5, 0.2, BH.x0 + 4, BH.x1 - 3, 8, 'worm', 7.5), ...wormsAlong(BH.z1 - 0.5, 0.2, BH.x0 + 8, BH.x1 - 3, 8, 'worm', 7.5), ...[-11, -3.8, 3.8].map((u, k) => [GB.x + u, 1.75, GB.z - 0.4 + (k % 2 ? 1.3 : -1.1), 'worm', 8])] }); // (and a knot of them on a root let down from the vault, over the middle: along the walls they lit the walls)
  roomBox('place/delvings', DV, { n: [[DR.x0, DR.x1]] }, { base: 0x9c5c46, floorCol: 0x94785e, amb: 0.26,
    lamps: [...wormsAlong(DV.z0 + 0.5, -4.5, DV.x0 + 3, DV.x1 - 10, 7, 'ember', 8), ...wormsAlong(DV.z1 - 0.5, -4.5, DV.x0 + 6, DV.x1 - 9, 7, 'ember', 8), ...[-173, -163, -153.4].map((x) => [x, -3.1, -34.8, 'ember', 9]), [DV.x1 - 3.4, -5.9, -37.6, 'ember', 11], [DV.x1 - 3.4, -5.9, -31.8, 'ember', 11]] });
  { // the stair down, roofed in the chalk
    const yf = (z) => BH.floor + ((z - DR.z0) / (DR.z1 - DR.z0)) * (DV.floor - BH.floor), mid = (DR.x0 + DR.x1) / 2;
    B.quad(mats.flag, V(DR.x0, BH.floor, DR.z0), V(DR.x0, DV.floor, DR.z1), V(DR.x1, DV.floor, DR.z1), V(DR.x1, BH.floor, DR.z0), C(0x8a8676), true);
    for (let z = DR.z0; z < DV.z0 - 0.1; z += 1.6) {
      const y = yf(z + 0.8);
      for (const x of [DR.x0 - 0.3, DR.x1 + 0.3]) box(mats.stone, x, y - 1.6, z + 0.8, 0.6, 5.4, 1.62, C(0x7a786a));
      box(mats.stone, mid, y + 3.0, z + 0.8, DR.x1 - DR.x0 + 1.2, 0.4, 1.62, C(0x6e6c60), { bottom: true });
    }
    const split = (DR.z0 + DV.z0) / 2;
    zones.push({ place: 'place/barrowhalls', test: (p) => inRect(p.x, p.z, DR) && p.y < BH.floor + 2.5 && p.z < split });
    zones.push({ place: 'place/delvings', test: (p) => inRect(p.x, p.z, DR) && p.y < BH.floor + 2.5 && p.z >= split });
  }
  // the barrow's door, facing south over its moat (barrows|barrowhalls: the pole and a lantern)
  {
    const z = GB.z + 6.2, y = height(GB.x, z);
    for (const o of [-1.3, 1.3]) box(mats.stone, GB.x + o, y - 0.5, z, 0.8, 3.2, 0.8, C(0x9a9888));
    box(mats.stone, GB.x, y + 2.7, z, 3.6, 0.7, 1.0, C(0x8e8c7e));
    box(mats.stone, GB.x, y - 0.5, z - 0.3, 1.9, 3.2, 0.3, C(0x1e1c18));
    // and where that comes in: the stones that fell, and the day down the hole they left. It's the way back up, so it has to show from the far end of the hall
    const X_ = GB.x + 11.6, Z_ = GB.z - 0.4, F_ = BH.floor, T_ = BH.ceil + BH.rise - 0.12, day = (k) => C(0xffffff).multiplyScalar(k), ring = (k, r, y) => V(X_ + Math.cos(k * 0.785) * r, y, Z_ + Math.sin(k * 0.785) * r);
    for (let k = 0; k < 8; k++) { B.tri(mats.day, V(X_, T_, Z_), ring(k, 0.95 + (k % 3) * 0.12, T_), ring(k + 1, 0.95 + ((k + 1) % 8 % 3) * 0.12, T_), day(0.85), false); B.tri(mats.day, V(X_, F_ + 0.04, Z_), ring(k + 1, 2.1, F_ + 0.04), ring(k, 2.1, F_ + 0.04), [day(0.34), day(0), day(0)], false); B.quad(mats.day, ring(k + 1, 1.5, F_), ring(k, 1.5, F_), ring(k, 0.95, T_), ring(k + 1, 0.95, T_), [day(0.015), day(0.015), day(0.13), day(0.13)], false); }
    for (let k = 0; k < 9; k++) { const a = k * 0.42 - 1.7, r = 1.75 + noise(k, 3) * 0.7, s = 0.45 + noise(k, 8) * 0.55; box(mats.stone, X_ + Math.cos(a) * r, F_ - 0.06, Z_ + Math.sin(a) * r, s * 1.3, s * (k % 3 === 1 ? 1.3 : 0.7), s, tint(0x9a9478, noise(k, 5)), { ry: k * 1.3, solid: false }); }
  }
  // the Springhead, deep under M2 (from the great pollard with a lantern; up to the granary with the rope)
  const SH = { x0: cellX(12.5) - 9, x1: cellX(12.5) + 9, z0: cellZ(1.5) - 6.5, z1: cellZ(1.5) + 6.5, floor: -3, ceil: 0.4, rise: 2.6 };
  roomBox('place/springhead', SH, {}, { base: 0x8e9c94, floorCol: 0x94988a, amb: 0.26, lamps: [[SH.x0 + 0.5, -1, SH.z0 + 3, 'worm', 7], [SH.x1 - 0.5, -1, SH.z1 - 3, 'worm', 7], [SH.x0 + 6, -1, SH.z1 - 0.5, 'worm', 7], [SH.x1 - 5, 2.4, SH.z0 + 2, 'day', 9]] });
  box(mats.water, (SH.x0 + SH.x1) / 2, SH.floor - 0.15, (SH.z0 + SH.z1) / 2, 5, 0.2, 4, C(0x6a8a94), { solid: false }); // the spring

  // ------------------------------------------------------------ the corridors
  // the mill lane: library at its north end, the mill at its south
  zones.push({ place: null, test: (p) => (laneD(p.x, p.z) < 2.6 || inMouth(p.x, p.z, -0.6)) && p.z > HZ0 && p.z < HZ1 && p.y > -1.5, by: (p) => (p.z < HMID + 5 ? 'place/library' : 'place/mill') }); // the way along the hedge crosses it where it's still the Library's, and the mill's half starts between its own hedges
  paved([[LANE_A.x, LANE_A.z + 0.4], [LANE_B.x, LANE_B.z], [LANE_B.x - 1.4, LANE_B.z + 3]]); trodden([[LANE_B.x - 1.2, LANE_B.z + 2.4], [LANE_B.x - 5, LANE_B.z + 5.4], [LANE_B.x - 11, LANE_B.z + 7.4], [cellX(7.45) - 6, cellZ(6.55) + 1]], 1.2, 0xc8b07c); // out of the gate, through the hedge, to the mill's door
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
    for (const [a, b] of [[ARCH_R.x0 - 1, ARCH_R.x0 + 3], [ARCH_R.x1 - 3, ARCH_R.x1 + 2.6]]) { // its ends, laid down onto the land: the edge of it was a step too high for her, and she couldn't come home this way
      const end = (x, z) => (x < ARCH_R.x0 || x > ARCH_R.x1 ? height(x, z) + 0.02 : Y(x) + 0.01), T = (x, z) => V(x, Math.max(height(x, z) + 0.02, end(a, z) + (end(b, z) - end(a, z)) * (x - a) / (b - a)), z), S = (b - a) / 4;
      for (let i = 0; i < 4; i++) { const p = a + i * S, q = p + S; for (let z = z0; z < z1; z++) B.quad(mats.stone, T(p, z + 1), T(q, z + 1), T(q, z), T(p, z), C(0xc8c2a6), true);
        if (p > ARCH_R.x1 - 1 || q < ARCH_R.x0 + 0.1) { const g = (x) => V(x, height(x, z1 + 1.8) - 0.04, z1 + 1.8); B.quad(mats.stone, g(p), g(q), T(q, z1), T(p, z1), C(0xc8c2a6), true); } } // and sloped off at the side the road comes from
    }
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

  // where the ash tore up, its roots brought a piece of the hill's foot with them: a shelf over the gorge, the trunk lying
  // across it. The Buzzard's ground.
  const SHELF = { x0: GX1 - 13.4, x1: GX1 + 1, z0: -8, z1: 6 }; // z on the ground grid's own lines, so it meets the ground without a lip
  {
    const { x0, x1, z0, z1 } = SHELF, n = 7;
    const edge = (z) => x0 + 1.5 * noise(z * 0.6, 4) + 2.4 * Math.pow(Math.abs(z - (z0 + z1) / 2) / 7.5, 3);
    for (let k = 0; k < n; k++) {
      const za = z0 + (z1 - z0) * k / n, zb = z0 + (z1 - z0) * (k + 1) / n, a = edge(za), b = edge(zb), ya = -0.03, m = x1 - 0.5; // level past the line where the hill's foot begins
      B.quad(mats.grass, V(b, ya, zb), V(m, ya, zb), V(m, ya, za), V(a, ya, za), [C(0x8a7a4e), C(0x84824c), C(0x84824c), C(0x8a7a4e)], true, 3);
      B.quad(mats.grass, V(m, ya, zb), V(x1 + 0.02, height(x1, zb) + 0.01, zb), V(x1 + 0.02, height(x1, za) + 0.01, za), V(m, ya, za), [C(0x84824c), C(0x7a8a4a), C(0x7a8a4a), C(0x84824c)], true, 3);
      B.quad(mats.grass, V(a, ya, za), V(a + 0.7, -2.2, za), V(b + 0.7, -2.2, zb), V(b, ya, zb), [C(0x6a5a3c), C(0x3e3426), C(0x3e3426), C(0x6a5a3c)], true, 2); // its broken edge
      B.quad(mats.grass, V(a + 0.7, -2.2, za), V(x1, -3.2, za), V(x1, -3.2, zb), V(b + 0.7, -2.2, zb), C(0x3e3426), true, 3);
    }
    for (const [z, o] of [[z0, -1], [z1, 1]]) { const a = edge(z); const P = [V(a, -0.03, z), V(a + 0.7, -2.2, z), V(x1, -3.2, z), V(x1, -0.03, z)]; if (o > 0) B.quad(mats.grass, P[1], P[2], P[3], P[0], C(0x54462f), true, 2); else B.quad(mats.grass, P[2], P[1], P[0], P[3], C(0x54462f), true, 2); }
    // its edge can be seen, by night too: pale stones and torn roots along the lip of it, and a rail either side of where the trunk comes on
    const lip = (x, z, ux, uz, k) => { const q = noise(k * 1.7, z), s = 0.12 + 0.26 * q; if (q > 0.24) B.lump(ROCK, x - ux * (0.16 + 0.2 * noise(k, 8)), -0.07, z - uz * (0.16 + 0.2 * noise(k, 8)), s * 1.25, s * 0.85, s, tint(0xc2b698, noise(k, 2), 0.2), { n: 5, rings: 1, cut: 0, jitter: 0.3, seed: k }); if (k % 3 === 0) { const r = noise(k, 5) - 0.5; B.limb(mats.wood, V(x - ux * 0.5, -0.02, z - uz * 0.5), V(x + ux * 0.3 + uz * r, -0.16, z + uz * 0.3 - ux * r), 0.07, 0.05, C(0xc8a878), { n: 4 }); B.limb(mats.wood, V(x + ux * 0.3 + uz * r, -0.16, z + uz * 0.3 - ux * r), V(x + ux * 0.45 + uz * r * 2, -0.95 - q * 0.5, z + uz * 0.45 - ux * r * 2), 0.05, 0.015, C(0x9a7c58), { n: 4 }); } };
    let k = 0; for (let z = z0 + 0.2; z < z1; z += 0.62) if (Math.abs(z + 1.2) > 1.8) lip(edge(z), z, -1, 0, k++); for (const [z, o] of [[z0, -1], [z1, 1]]) for (let x = edge(z) + 0.4; x < x1 - 0.8; x += 0.7) lip(x, z, 0, o, k++);
    for (const z of [-2.95, 0.55]) lantern(GX1 - 12.1, z, -0.05, 1.5); // and a lamp by each rail, so it's found from either side after dark
    // The rail goes on from the trunk along the whole of the lip and round both its ends, to where the hill's foot is ground again. (It was two
    // short pieces, and past them the lamps at the gate, straight ahead over a gap: she'd come down off the hill toward them and walked off the edge three times, 12-26.)
    for (const [za, zb] of [[-2.74, z0 + 0.3], [0.34, z1 - 0.3]]) { const p = []; for (let i = 0; i <= 4; i++) { const z = za + (zb - za) * i / 4; p.push([i ? edge(z) + 0.24 : GX1 - 12.2, 0, z]); } railed([...p, [(p[4][0] + x1) / 2, 0, zb], [x1 - 0.3, 0, zb]], { broke: 1 }); }
    for (const z of [-3.15, 0.75]) { lantern(GX1 + 3.1, z, height(GX1 + 3.1, z), 1.6); if (z < 0) rag(GX1 + 3.1, height(GX1 + 3.1, z) + 1.25, z, 1.2, 1.2); } // and where the boards begin, on the hill's side, a lamp either side of them: from up there that's the way home
    zones.push({ place: 'place/ashbridge', test: (p) => p.x > x0 - 0.5 && p.x < GX1 && p.z > z0 - 0.3 && p.z < z1 + 0.3 && p.y > -1.2 });
    zones.push({ place: 'place/ashbridge', test: (p) => p.x >= GX1 && p.x < GX1 + 1.9 && p.z > z0 - 0.4 && p.z < z1 + 0.8 && p.y > -1.2 }); // and right up to the hurdles: it's they that stop her there, where she can see them, and not the air a pace and a half short of them (12-26)
    // From the Library's gate it's the trunk that's the way on, and it has to look it (library.js has the trunk and its rails): the boards rubbed pale
    // down the middle from the gate's own flags, a lamp hung out on a pole over the near end of it and another further on, and a long red rag.
    for (let x = GX0 - 1.7, k = 0; x < GX1 + 2.3; k++) { const L = 0.5 + 0.4 * noise(k, 6), q = noise(k * 1.3, 2), w = 0.46 + 0.16 * q, o = (noise(k, 9) - 0.5) * 0.22, y = x < GX0 - 0.6 ? 0.052 : 0.007, c = C(0xe8d4aa).multiplyScalar(0.8 + 0.2 * q); B.quad(mats.cloth, V(x, y, -1.2 + o + w), V(x + L, y, -1.2 + o + w * 0.94), V(x + L, y, -1.2 + o - w), V(x, y, -1.2 + o - w * 0.92), c, false, 1); x += L + 0.06 + 0.1 * noise(9, k); }
    turns((t) => t.burnt('place/ashbridge'), () => { // burnt, it still has to be crossed, and it's still the way: new planks, laid end to end down the middle of the black
      for (const [o, w, s] of [[-0.42, 0.36, 0], [0, 0.4, 1.3], [0.43, 0.37, 0.6]]) for (let x = GX0 - 1.2 + s * 0.4, k = 0; x < GX1 + 2.2; k++) { const L = Math.min(2.2 + 1.1 * noise(k, s * 5), GX1 + 2.4 - x), n = noise(k * 1.7, s + 2); B.box(mats.wood, x + L / 2, x < GX0 - 0.7 ? 0.03 : -0.02, -1.2 + o + (n - 0.5) * 0.05, L - 0.05, 0.06, w - 0.04, tint(0xf0d8a4, n, 0.2), { solid: false, tex: 1.2, ry: (n - 0.5) * 0.02 }); x += L; } });
    for (const [x, z] of [[GX0 + 1.5, -2.86], [GX0 + 6.6, -2.86], [GX0 + 6.6, 0.5]]) lantern(x, z, 0, 1.55); rag(GX0 + 1.5, 1.2, -2.72, -0.5, 1.7);
  }
  /** The sill of the Library's east gate (library.js lays it when it has hung the gate). The gate goes over the trunk and nowhere else: its whole width is
   *  flagged, and out of its south post a low wall runs slantwise to where the trunk's rail begins, so whoever comes out of it is on the bridge. (The
   *  Holloway's ramp started in the same gateway till 12-26, and all three newcomers were down it before they knew there were two ways. The way down there is
   *  by the little doors either side, in the wall.) */
  const sill = () => {
    const xa = GX0 - 1.15, xb = GX0 - 0.7, xc = GX0 + 3.0, zn = -2.72, zt = 0.3, zs = 2.62, DEEP = -5.4, F = 0.012, flag = (a, b, c) => tint(0xb7b49c, noise(a.x + b.z, c.z * 1.7), 0.18);
    const pts = [[xa, zs], [xb, zs], [xc, zt]], L = Math.hypot(xc - xb, zt - zs), at = (t, out, y) => V(xb + (xc - xb) * t + (zs - zt) / L * out, y, zs + (zt - zs) * t + (xc - xb) / L * out); // (out: to the lane's side of the wall)
    B.quad(mats.flag, V(xa, F, zt), V(xb, F, zt), V(xb, F, zn), V(xa, F, zn), C(0xb0ad96), true, 2.6);
    for (let k = 0; k < 4; k++) { const z0 = zs + (zt - zs) * k / 4, z1 = zs + (zt - zs) * (k + 1) / 4, X = (z) => xb + (xc - xb) * (zs - z) / (zs - zt), q = [V(xa, F, z0), V(X(z0), F, z0), V(X(z1), F, z1), V(xa, F, z1)]; if (!k) B.tri(mats.flag, q[0], q[2], q[3], flag(...q), true, 2.6); else B.quad(mats.flag, ...q, flag(...q), true, 2.6); }
    for (let k = 0; k < 5; k++) { // the wall, in courses, coped pale, and its foot down to the lane's bank
      const a = k / 5, b = (k + 1) / 5, c = tint(0x9aa58e, noise(k, 3), 0.14), lo = c.clone().multiplyScalar(0.6), pale = tint(0xe0dac2, noise(k, 7), 0.1), h = 0.78 + 0.05 * noise(k, 2);
      B.quad(mats.stone, at(a, 0.36, DEEP), at(b, 0.36, DEEP), at(b, 0.36, h), at(a, 0.36, h), [lo, lo, c, c], true, 1.6); B.quad(mats.stone, at(b, 0, 0), at(a, 0, 0), at(a, 0, h), at(b, 0, h), [lo, lo, c, c], true, 1.6);
      B.quad(mats.stone, at(a, 0.42, h), at(b, 0.42, h), at(b, -0.06, h), at(a, -0.06, h), pale, true, 1.2); B.quad(mats.stone, at(b, -0.06, h - 0.12), at(a, -0.06, h - 0.12), at(a, -0.06, h), at(b, -0.06, h), pale, false, 1.2);
    }
    const e0 = at(1, 0, 0), e1 = at(1, 0.42, 0); B.quad(mats.stone, V(e1.x, DEEP, e1.z), V(e0.x, DEEP, e0.z - 0.02), V(e0.x, 0.82, e0.z - 0.02), V(e1.x, 0.82, e1.z), C(0x8a937e), true, 1.6); // its end, against the trunk
    lantern(at(1, 0.2, 0).x + 0.05, at(1, 0.2, 0).z + 0.06, 0.6, 0.98);
    zones.push({ place: 'place/ashbridge', test: (p) => p.x >= GX0 && p.x < xc + 0.8 && p.z > zn - 0.3 && p.z < zs + 0.2 && p.y > -1.2 }); // all of it's the bridge's
    return { x: xc, pts };
  };
  // the mill's yard, west of the mill: Gnaw's ground (the mill's own cell is mostly mill)
  const YARD = { x0: -46, x1: cellX(7), z0: 48.6, z1: 64.6 };
  zones.push({ place: 'place/mill', test: (p) => inRect(p.x, p.z, YARD) && p.y > -2 && p.y < 6 });

  // ------------------------------------------------------------ Tithe Hill: the granary, the barn, the gallery
  const BARN = { x: 108.5, z: -18.2, w: 19, d: 15.4 }, bg = height(BARN.x, BARN.z), LOFT = bg + 4.4;
  const inBarn = (p) => Math.abs(p.x - BARN.x) < BARN.w / 2 && Math.abs(p.z - BARN.z) < BARN.d / 2 && p.y > LOFT - 0.6;
  /** A great roof along x, thatched: felt from both sides, its outside in `G`, its inside boarded and lit. */
  const thatch = (G, x, z, w, d, eave, ridge, over, col, lamps, amb) => {
    for (const o of [-1, 1]) {
      const zA = z + o * (d / 2 + 0.75), X = w / 2 + over, a = V(x - X, eave, zA), b = V(x + X, eave, zA), c = V(x + X, ridge, z), e = V(x - X, ridge, z);
      B.feel(...(o < 0 ? [b, a, e, c] : [a, b, c, e])); B.feel(...(o < 0 ? [a, b, c, e] : [b, a, e, c]));
      const nu = 8, nv = 3, P = (i, j) => { const f = j / nv, q = (noise(i * 1.7 + x, j * 2.3 + o) - 0.5) * 0.16; return V(x - X + 2 * X * i / nu, eave + (ridge - eave) * f + 0.35 + (j ? q : 0), zA + (z - zA) * f); }, K = (i, j) => C(col).multiplyScalar(0.72 + 0.13 * j + 0.22 * noise(i * 0.9 + x, j + o * 3));
      for (let i = 0; i < nu; i++) { for (let j = 0; j < nv; j++) { const q = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]]; if (o < 0) q.reverse(); G.quad(mats.grass, ...q.map(([a1, b1]) => P(a1, b1)), q.map(([a1, b1]) => K(a1, b1)), false, 1.6); }
        const lo = [V(P(i, 0).x, eave - 0.08, zA - o * 0.1), V(P(i + 1, 0).x, eave - 0.08, zA - o * 0.1), P(i + 1, 0), P(i, 0)]; if (o < 0) lo.reverse(); G.quad(mats.grass, ...lo, C(col).multiplyScalar(0.55), false, 1); } // the cut edge of the eave
      skin((u, v) => { const f = o > 0 ? v : 1 - v; return V(x + w / 2 - w * u, eave + 0.3 + (ridge - eave - 0.35) * f, zA + (z - zA) * f - o * 0.02); }, 7, 4, C(0xb88f5c), lamps, amb, 1.8, mats.lit);
    }
    for (const sx of [-1, 1]) for (const o of [-1, 1]) { const X = x + sx * (w / 2 + over), a = V(X, eave - 0.08, z + o * (d / 2 + 0.75)), b = V(X, eave + 0.35, z + o * (d / 2 + 0.75)), c = V(X, ridge + 0.35, z), e = V(X, ridge - 0.12, z); G.quad(mats.grass, ...((sx > 0) === (o > 0) ? [a, e, c, b] : [b, c, e, a]), C(col).multiplyScalar(0.8), false, 1);
      const q = [V(x + sx * w / 2, eave - 0.08, a.z), V(x + sx * w / 2, ridge - 0.12, z), V(X, ridge - 0.12, z), V(X, eave - 0.08, a.z)]; if ((sx > 0) !== (o > 0)) q.reverse(); G.quad(mats.grass, ...q, C(col).multiplyScalar(0.42), false, 1.6); } // the barge ends, and the thatch's underside past the wall
    for (const o of [-1, 1]) { const X = w / 2 + over, q = [V(x - X, eave + 0.32, z + o * (d / 2)), V(x + X, eave + 0.32, z + o * (d / 2)), V(x + X, eave - 0.08, z + o * (d / 2 + 0.7)), V(x - X, eave - 0.08, z + o * (d / 2 + 0.7))]; if (o < 0) q.reverse(); G.quad(mats.grass, ...q, C(col).multiplyScalar(0.4), false, 1.6); }
    G.limb(mats.grass, V(x - w / 2 - over - 0.1, ridge + 0.38, z), V(x + w / 2 + over + 0.1, ridge + 0.38, z), 0.42, 0.42, C(col).multiplyScalar(0.9), { n: 5, end: true, tex: 1 });
    for (let u = -w / 2; u < w / 2; u += 1.5) for (const o of [-1, 1]) G.limb(mats.wood, V(x + u, ridge + 0.62, z + o * 0.12), V(x + u + 0.75, ridge + 0.05, z + o * 0.75), 0.05, 0.04, C(0x9a6e3a)); // the ridge's stitching
  };
  /** The four walls of a room above ground, felt where `spans` says there's wall, boarded and lit inside. */
  const boarded = (x, z, w, d, y0, y1, ridge, base, lamps, amb, door, lift = 0.012, west = 0) => {
    const wall = (P, L, y = y0) => skin((u, v) => { const p = P(u); return V(p[0], y + (y1 - y) * v, p[1]); }, Math.max(1, Math.round(L / 2.2)), 3, C(base), lamps, amb, 1.6, mats.lit), i = 0.2;
    wall((u) => [x - w / 2 + w * u, z - d / 2 + i], w); if (west) for (const o of [0, 1]) wall((u) => [x - w / 2 + i, z + d / 2 - (d / 2 + west) * o - (d / 2 - west) * u], d / 2 - west); else wall((u) => [x - w / 2 + i, z + d / 2 - d * u], d); wall((u) => [x + w / 2 - i, z - d / 2 + d * u], d);
    if (door) { wall((u) => [x + w / 2 - (w / 2 - door) * u, z + d / 2 - i], w / 2 - door); wall((u) => [x - door - (w / 2 - door) * u, z + d / 2 - i], w / 2 - door); wall((u) => [x + door - 2 * door * u, z + d / 2 - i], 2 * door, y0 + 3.4); } else wall((u) => [x + w / 2 - w * u, z + d / 2 - i], w);
    for (const sx of [-1, 1]) skin((u, v) => V(x + sx * (w / 2 - i), y1 + (ridge - y1) * v, z + (sx > 0 ? -1 : 1) * d * (0.5 - u) * (1 - v)), 5, 4, C(base), lamps, amb, 1.6, mats.lit); // the gables
    skin((u, v) => V(x - w / 2 + w * u, y0 + lift, z + d / 2 - d * v), 8, 6, C(0xb48a58), lamps, amb, 1.8, mats.lit); // and the floor
  };
  {
    const { x, z, w, d } = BARN, wood = 0xa8845a, POST = 0x7a5c3a, eave = LOFT + 2.4, ridge = LOFT + 9, G = shell(inBarn);
    BARN.lamps = [[x + w / 2 - 1.2, LOFT + 5.6, z, 'day', 15], [x - w / 2 + 1.4, LOFT + 1.6, z, 'day', 6], [x - 6.8, LOFT + 1.6, z + 6.4, 'rush', 9], [x + 1, LOFT + 1.4, z - 6.9, 'rush', 8]];
    B.feelBox(x, bg - 0.6, z, w, LOFT - bg + 0.6, d); // the barn below, shut, its top the loft's floor
    const wallOut = (y0, y1, col, tex, Q, m = mats.wood) => { for (const [ax, az, bx, bz] of [[-1, 1, 1, 1], [1, 1, 1, -1], [1, -1, -1, -1], [-1, -1, -1, 1]]) { const n = 4; for (let k = 0; k < n; k++) { const P = (f, y) => V(x + (ax + (bx - ax) * f) * w / 2, y, z + (az + (bz - az) * f) * d / 2), a = k / n, b = (k + 1) / n, lo = tint(col, noise(k + ax, bz), 0.12), hi = lo.clone().multiplyScalar(1.12); Q.quad(m, P(a, y0), P(b, y0), P(b, y1), P(a, y1), [lo, lo, hi, hi], false, tex); } } };
    wallOut(bg - 0.6, bg + 0.9, 0xa8a898, 1.6, B, mats.stone); wallOut(bg + 0.9, LOFT, wood, 1.5, B); wallOut(LOFT, eave + 0.3, wood, 1.5, G);
    for (const o of [-1, 1]) { B.feelBox(x, LOFT, z + o * (d / 2 - 0.15), w, 1.6, 0.3); B.feelBox(x + o * (w / 2 - 0.15), LOFT, z, 0.3, 1.6, d); }
    // (the gables aren't felt above her reach: a camera behind her at the loft's door would climb them to look straight down)
    for (const sx of [-1, 1]) { const X = x + sx * (w / 2 - 0.05), A = V(X, eave - 0.1, z - d / 2), Bv = V(X, eave - 0.1, z + d / 2), T2 = V(X, ridge, z); const O = [A, Bv, T2].map((p) => V(p.x + sx * 0.07, p.y, p.z)); G.tri(mats.wood, ...(sx > 0 ? [O[0], O[2], O[1]] : [O[1], O[2], O[0]]), C(wood), false, 1.5); }
    thatch(G, x, z, w, d, eave - 0.6, ridge, 0.7, 0xd0a854, BARN.lamps, 0.5);
    for (const l of BARN.lamps) lampAt(l);
    boarded(x, z, w, d, LOFT, eave + 0.2, ridge, 0xb88e5c, BARN.lamps, 0.5, 0, 0.012, 1.05);
    { // its own door, over the rope: open on the day right to its sill, with one bar across it, worn pale where she comes over it. (There was a half-hatch in it to her chest, and it was taken for a window.)
      // The old rope that's on the beam comes in over the bar and is made fast to a pin in the floor, what's over in a coil; and there's a lamp hung on the beam, outside, so it's found in the dark.
      const X = x - w / 2 + 0.14, K = (c) => litBy(V(X, LOFT + 1.5, z), C(c), BARN.lamps, 0.75);
      for (const v of [-1.12, 1.12]) B.box(mats.lit, X, LOFT, z + v, 0.24, 2.7, 0.2, K(0xc89a5a), { solid: false }); B.box(mats.lit, X, LOFT + 2.5, z, 0.26, 0.22, 2.4, K(0xc89a5a), { solid: false });
      B.box(mats.lit, X, LOFT, z, 0.3, 0.09, 2.2, K(0xf0d08c), { solid: false }); B.box(mats.lit, X + 0.06, LOFT + 0.66, z, 0.12, 0.13, 2.4, K(0xf0d08c), { solid: false });
      const ROPE = (c = 0xe8cc88) => K(c), pin = V(x - w / 2 + 1.7, LOFT + 0.12, z + 0.95), bar = V(X + 0.05, LOFT + 0.84, z + 0.3), hold = V(x - w / 2 - 2, LOFT + 4.1, z); B.limb(mats.lit, hold, bar, 0.05, 0.05, ROPE(), { n: 4 }); B.limb(mats.lit, bar, pin, 0.05, 0.05, ROPE(), { n: 4 });
      B.stem(mats.lit, pin.x, LOFT, pin.z, 0.09, 0.07, 0.34, K(0xb08a54), { n: 5, solid: false, cap: true }); for (let r = 0; r < 2; r++) for (let k = 0; k < 9; k++) { const q = (j) => V(pin.x + 0.42 + Math.cos(j / 9 * 6.283) * (0.32 - r * 0.07), LOFT + 0.06 + r * 0.08, pin.z + 0.2 + Math.sin(j / 9 * 6.283) * (0.32 - r * 0.07)); B.limb(mats.lit, q(k), q(k + 1.1), 0.05, 0.05, ROPE(k % 3 ? 0xe8cc88 : 0xc8a860), { n: 4 }); }
      const f = frame(bar.x + 0.12, bar.z, Math.PI / 2, bar.y); f.lump(mats.lit, 0, 0, 0, 0.1, 0.1, 0.1, 0xe03428, { n: 5, rings: 1, jitter: 0 }); f.quad(mats.lit, [-0.12, 0.04, 0.04], [-0.2, -0.52, 0.08], [0.14, -0.6, 0.1], [0.12, 0.04, 0.04], 0xe03428, { both: true });
      hung(x - w / 2 - 1.0, LOFT + 1.95, z - 0.62, LOFT + 4.15, true);
    }
    for (const u of [-1, -0.5, 0, 0.5, 1]) for (const o of [-1, 1]) for (const [Q, y0, y1] of [[B, bg + 0.8, LOFT + 0.1], [G, LOFT, eave + 0.1]]) Q.box(mats.wood, x + u * w / 2, y0, z + o * (d / 2 + 0.06), 0.36, y1 - y0, 0.3, C(POST), { solid: false }); // its posts and its braces
    for (const o of [-1, 1]) { B.box(mats.wood, x, LOFT - 0.2, z + o * (d / 2 + 0.08), w + 0.5, 0.34, 0.34, C(POST), { solid: false }); B.box(mats.wood, x + o * (w / 2 + 0.08), LOFT - 0.2, z, 0.34, 0.34, d + 0.3, C(POST), { solid: false }); for (const u of [-0.75, 0.75]) B.limb(mats.wood, V(x + (u - 0.23) * w / 2, bg + 1, z + o * (d / 2 + 0.08)), V(x + (u + 0.23) * w / 2, LOFT - 0.2, z + o * (d / 2 + 0.08)), 0.15, 0.15, C(POST), { n: 4 }); }
    for (const sx of [-1, 1]) { // the great doors, west and east, barred
      const X = x + sx * (w / 2 + 0.06); B.box(mats.wood, X, bg - 0.2, z, 0.12, 3.7, 3.5, C(0x7a4a30), { solid: false, tex: 1 }); for (const v of [-1.85, 0, 1.85]) B.box(mats.wood, X + sx * 0.06, bg - 0.2, z + v, 0.14, 3.9, v ? 0.26 : 0.1, C(POST), { solid: false }); B.box(mats.wood, X + sx * 0.08, bg + 3.6, z, 0.16, 0.28, 4, C(POST), { solid: false }); for (const v of [-0.95, 0.95]) B.limb(mats.wood, V(X + sx * 0.1, bg + 0.2, z + v - 0.7), V(X + sx * 0.1, bg + 3.3, z + v + 0.7), 0.09, 0.09, C(0xa07848)); B.box(mats.wood, X + sx * 0.18, bg + 1.5, z, 0.14, 0.24, 2.7, C(0xb08a54), { solid: false });
    }
    { // on the west side, over the doors: the loft's own door and its beam; and on the east, the owl's hole
      const X = x - w / 2 - 0.1; G.box(mats.wood, X, LOFT + 0.6, z, 0.12, 2.6, 2.1, C(0x1e1610), { solid: false }); for (const v of [-1.15, 1.15]) G.box(mats.wood, X - 0.06, LOFT + 0.4, z + v, 0.16, 2.9, 0.22, C(0xc89a5a), { solid: false }); G.box(mats.wood, X - 0.06, LOFT + 3.2, z, 0.18, 0.24, 2.7, C(0xc89a5a), { solid: false }); G.box(mats.wood, X - 0.1, LOFT + 0.35, z, 0.5, 0.16, 2.6, C(0xc89a5a), { solid: false });
      B.limb(mats.wood, V(x - w / 2 + 0.3, LOFT + 4.1, z), V(x - w / 2 - 2.2, LOFT + 4.3, z), 0.2, 0.16, C(0xa87c48), { n: 5, end: true });
      for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2, b = (k + 1) / 8 * Math.PI * 2, P = (t, r) => V(x + w / 2 + 0.05, LOFT + 5.6 + Math.sin(t) * r, z + Math.cos(t) * r); G.tri(mats.wood, P(0, 0), P(b, 1.05), P(a, 1.05), C(0x120c08), false); G.limb(mats.wood, P(a, 1.12), P(b, 1.12), 0.12, 0.12, C(0xc89a5a)); }
    }
    zones.push({ place: 'place/barnloft', test: inBarn });
  }
  const GRAN = { x: cellX(12.5), z: -55.2, w: 20, d: 14.8 }, gy = height(GRAN.x, GRAN.z) + 3.6, GEAVE = gy + 6, GRIDGE = gy + 13;
  {
    const { x, z, w, d } = GRAN, wood = 0x8a7458;
    for (let a = -2; a <= 2; a++) for (let b = -1; b <= 1; b++) { // staddle stones: no rat climbs them
      const sx = x + a * 4.6, sz = z + b * 6.2, y = height(sx, sz);
      B.stem(ROCK, sx, y - 0.4, sz, 0.58, 0.34, gy - y - 0.1, C(0xb0aea0), { n: 7 }); B.lump(ROCK, sx, gy - 0.85, sz, 1.0, 0.5, 1.0, C(0xc4c2b2), { n: 8, rings: 1, cut: 0, jitter: 0.06, dark: 0.75, solid: true }); B.lump(ROCK, sx, gy - 0.84, sz, 0.98, -0.12, 0.98, C(0x8a887a), { n: 8, rings: 1, cut: 0, jitter: 0.06 });
    }
    box(mats.wood, x, gy - 0.3, z, w + 0.6, 0.35, d + 0.6, C(0x6a5a44), { bottom: true });
    // limewash and dark oak, on its stones above everything else on the hill: the one building here that's been kept up
    const inside = (p) => Math.abs(p.x - x) < w / 2 && Math.abs(p.z - z) < d / 2 && p.y > gy - 1, G = shell(inside), OAKD = 0x6e4c2c, door = 1.6;
    GRAN.shell = G;
    // Its lamps are over where the lens goes, or flat to the wall: one hung at her own height was a white diamond the size of a door (12-26). The
    // last two aren't lamps: they're what the Springhead's fire does to the boards and the rafters over the well, seen from the door.
    const rush = [[x, gy + 5.2, z, 'rush', 13], [x - 7.1, gy + 3.7, z - 7.0, 'rush', 8], [x + 7.1, gy + 3.7, z - 7.0, 'rush', 9], [x - 9.6, gy + 3.7, z + 4.5, 'rush', 8], [x + 9.6, gy + 3.7, z + 4.5, 'rush', 8]];
    GRAN.lamps = [...rush, [x + 4.6, gy + 0.4, z + 3.4, 'ember', 4.5], [x + 4.6, gy + 8.5, z + 4.6, 'ember', 7]];
    const felt = (cx, cz, ww, dd) => B.feelBox(cx, gy, cz, ww, 1.6, dd); // as high as she could reach: any higher and the camera behind her would climb it to look straight down
    felt(x, z - d / 2, w, 0.4); felt(x - w / 2, z, 0.4, d); felt(x + w / 2, z, 0.4, d); felt(x - w / 4 - door / 2, z + d / 2, w / 2 - door, 0.4); felt(x + w / 4 + door / 2, z + d / 2, w / 2 - door, 0.4); // the doorway faces the gallery
    thatch(G, x, z, w, d, GEAVE - 0.3, GRIDGE, 0.8, 0xc89a48, GRAN.lamps, 0.5);
    for (const l of rush) lampAt(l);
    boarded(x, z, w, d, gy, GEAVE + 0.3, GRIDGE, 0xc49a64, GRAN.lamps, 0.5, door, 0.062);
    const W2 = w / 2 + 0.2, D2 = d / 2 + 0.2, lime = (n) => tint(0xf0dcb0, n, 0.07), panel = (a, b, y0, y1) => { const lo = lime(noise(a[0], a[1])), hi = lo.clone().multiplyScalar(1.05); G.quad(mats.cloth, V(a[0], y0, a[1]), V(b[0], y0, b[1]), V(b[0], y1, b[1]), V(a[0], y1, a[1]), [lo, lo, hi, hi], false, 3); };
    const post = (px, pz, y0 = gy, y1 = GEAVE + 0.2) => G.box(mats.wood, px, y0, pz, 0.34, y1 - y0, 0.34, C(OAKD), { solid: false }), beam = (a, b, r = 0.17) => G.limb(mats.wood, a, b, r, r, C(OAKD), { n: 4 });
    const face = (P, L, open) => { const n = Math.round(L / 2.5); for (let k = 0; k < n; k++) { const a = -L / 2 + L * k / n, b = -L / 2 + L * (k + 1) / n; if (open && b > -door && a < door) continue; panel(P(a), P(b), gy, GEAVE + 0.2); const [ax, az] = P(a), [bx, bz] = P(b); if (k % 2) beam(V(ax, gy + 0.2, az), V(bx, gy + 2.9, bz), 0.14); else beam(V(bx, gy + 0.2, bz), V(ax, gy + 2.9, az), 0.14); } for (let k = 0; k <= n; k++) { const u = -L / 2 + L * k / n; if (!(open && Math.abs(u) < door - 0.1)) post(...P(u)); } for (const y of [gy + 0.1, gy + 3.0, GEAVE]) { const [ax, az] = P(-L / 2), [bx, bz] = P(L / 2); if (open && y < gy + 3) { beam(V(ax, y, az), V(P(-door)[0], y, P(-door)[1])); beam(V(P(door)[0], y, P(door)[1]), V(bx, y, bz)); } else beam(V(ax, y, az), V(bx, y, bz)); } };
    face((u) => [x + u, z + D2], w + 0.4, true); face((u) => [x - u, z - D2], w + 0.4); face((u) => [x + W2, z - u], d + 0.4); face((u) => [x - W2, z + u], d + 0.4);
    for (const [a, b, y0] of [[-door, door, gy + 3.35], [-2.6, -door, gy], [door, 2.6, gy]]) panel([x + a, z + D2 - 0.02], [x + b, z + D2 - 0.02], y0, GEAVE + 0.2); for (const o of [-door - 0.05, door + 0.05]) post(x + o, z + D2); beam(V(x - door - 0.2, gy + 3.4, z + D2), V(x + door + 0.2, gy + 3.4, z + D2), 0.2);
    for (const sx of [-1, 1]) { const X = x + sx * W2, A = V(X, GEAVE, z - D2), Bv = V(X, GEAVE, z + D2), T2 = V(X, GRIDGE, z), lo = lime(0.4); G.tri(mats.cloth, ...(sx > 0 ? [A, T2, Bv] : [Bv, T2, A]), lo, false, 3); for (const o of [-0.62, -0.3, 0, 0.3, 0.62]) beam(V(X, GEAVE, z + o * D2), V(X, GRIDGE - Math.abs(o) * (GRIDGE - GEAVE) - 0.1, z + o * D2), 0.14); beam(V(X, GEAVE + 3, z - D2 * 0.55), V(X, GEAVE + 3, z + D2 * 0.55), 0.15);
      G.box(mats.ember, X + sx * 0.03, GEAVE + 0.7, z + D2 * 0.15, 0.1, 1.3, 1.2, C(0xffc860), { solid: false }); } // a light in each gable
    for (const [u, v] of [[-W2, -3.4], [W2, 3.4], [-W2, 3.4], [W2, -3.4]]) { G.box(mats.ember, x + u, gy + 3.5, z + v, 0.12, 1.1, 1.1, C(0xf8b850), { solid: false }); G.box(mats.wood, x + u * 1.005, gy + 3.5, z + v, 0.14, 1.1, 0.09, C(OAKD), { solid: false }); G.box(mats.wood, x + u * 1.005, gy + 4.0, z + v, 0.14, 0.09, 1.1, C(OAKD), { solid: false }); }
    zones.push({ place: 'place/granary', test: inside });
    { // and the door from inside: a row of the same lit panes over it, and the boards worn pale to it from the middle of the floor (with the lens turned round, one wall was as good as another: 12-26)
      const Z = z + d / 2 - 0.3; B.box(mats.ember, x, gy + 3.46, Z, 2.7, 0.44, 0.08, C(0xffcc68), { solid: false }); for (let k = 0; k < 5; k++) B.box(mats.wood, x - 1.35 + k * 0.675, gy + 3.42, Z - 0.03, 0.09, 0.52, 0.1, C(OAKD), { solid: false });
      const K = (u, v, k) => litBy(V(x + u, gy, z + v), C(0xc49a64).lerp(C(0xfff0cc).multiplyScalar(1.5), k), GRAN.lamps, 0.5), n = 6, w = (t) => 0.75 + 0.6 * t * t, v = (t) => 1.6 + (d / 2 - 1.7) * t;
      for (let k = 0; k < n; k++) { const a = k / n, b = (k + 1) / n, m = (t) => 0.75 * sm(t * 1.8 + 0.1), q = (t, o) => V(x + o * w(t), gy + 0.075, z + v(t)); for (const [o0, o1, c0, c1] of [[-1, 0, 0, 1], [0, 1, 1, 0]]) B.quad(mats.lit, q(b, o0), q(b, o1), q(a, o1), q(a, o0), [K(o0 * w(b), v(b), c0 * m(b)), K(o1 * w(b), v(b), c1 * m(b)), K(o1 * w(a), v(a), c1 * m(a)), K(o0 * w(a), v(a), c0 * m(a))], false, 1.8); }
    }
    // its doors, shut until Red sky (way/barn/granary)
    gate('way/barn/granary', 'doors', (G) => { for (const o of [-0.8, 0.8]) G.box(mats.wood, x + o, gy, z + d / 2 + 0.05, 1.55, 3.3, 0.25, C(0x5a4632)); });
  }
  // The gallery, up to the granary's door (way/barn/granary). It comes down straight at the bank she's vaulted and the road from it, so
  // from the top of that bank it's dead ahead, lit, and wide at the foot; one landing before the door, with room to turn on. Rails all the way, that hold.
  const RAMP = { top: V(107.06, 0, -45.94), foot: null, d: [-Math.SQRT1_2, Math.SQRT1_2], L: 15.4 }; RAMP.foot = V(RAMP.top.x + RAMP.d[0] * RAMP.L, 0, RAMP.top.z + RAMP.d[1] * RAMP.L);
  {
    const { top, d, L } = RAMP, [ux, uz] = d, zb = GRAN.z + GRAN.d / 2 + 0.3, WOOD = 0x9a7e58, DARK = 0x5a4a36, n = 11;
    const wide = (t) => 1.5 + 1.0 * sm((t - 0.8) / 0.2), ground = (t, o = 0) => height(top.x + ux * L * t + uz * o, top.z + uz * L * t - ux * o), low = ground(1) + 0.05;
    const y = (t, o = 0) => gy + (low - gy) * t + (o ? (ground(1, o * wide(1)) + 0.05 - low) * o * o * sm((t - 0.7) / 0.3) : 0), P = (t, o, dy = 0) => V(top.x + ux * L * t + uz * o * wide(t), y(t, o) + dy, top.z + uz * L * t - ux * o * wide(t)); // (its foot lies on the slope, corner to corner) // o: 1 is the barn's side of it, -1 the hill's
    for (let k = 0; k < n; k++) {
      const a = k / n, b = (k + 1) / n, m = (a + b) / 2, c = tint(WOOD, noise(k, 3), 0.1);
      B.feel(P(b, -1), P(b, 1), P(a, 1), P(a, -1)); B.quad(mats.wood, P(a, -1, -0.3), P(a, 1, -0.3), P(b, 1, -0.3), P(b, -1, -0.3), C(DARK), false, 1.6);
      for (let q = 0; q < 3; q++) { const e = a + (b - a) * q / 3, f = a + (b - a) * (q + 0.92) / 3, cc = tint(WOOD, noise(k * 3 + q, 7), 0.22), pale = cc.clone().lerp(C(0xe4cc98), 0.45), next = a + (b - a) * (q + 1) / 3; for (const [o0, o1, c0, c1] of [[-1, -0.35, cc, pale], [-0.35, 0.35, pale, pale], [0.35, 1, pale, cc]]) { B.quad(mats.wood, P(f, o0), P(f, o1), P(e, o1), P(e, o0), [c0, c1, c1, c0], false, 1.6); B.quad(mats.wood, P(next, o0), P(next, o1), P(f, o1), P(f, o0), C(0x3a2e20), false, 1.6); } }
      for (const o of [-1, 1]) {
        const A = P(a, o), Z = P(b, o), ga = height(A.x, A.z) - 0.3, gb = height(Z.x, Z.z) - 0.3, q = [V(A.x, ga, A.z), V(Z.x, gb, Z.z), Z, A]; if (o < 0) q.reverse(); // boarded in where she couldn't stand under it
        if (y(m) - ground(m) < 1.95) B.quad(mats.wood, ...q, c.clone().multiplyScalar(0.7), true, 1.4); else { if (k % 2) B.stem(mats.wood, A.x, ga, A.z, 0.18, 0.16, A.y - ga, C(0x7a6648), { n: 5 }); const w = [V(A.x, A.y - 0.34, A.z), V(Z.x, Z.y - 0.34, Z.z), Z, A]; if (o < 0) w.reverse(); B.quad(mats.wood, ...w, c.clone().multiplyScalar(0.7), false, 1.4); }
      }
      if (y(a) - ground(a) >= 1.95 && y(b) - ground(b) < 1.95) { const A = P(b, -1), Z = P(b, 1); B.quad(mats.wood, V(Z.x, height(Z.x, Z.z) - 0.3, Z.z), V(A.x, height(A.x, A.z) - 0.3, A.z), A, Z, C(DARK), true, 1.4); B.quad(mats.wood, A, V(A.x, height(A.x, A.z) - 0.3, A.z), V(Z.x, height(Z.x, Z.z) - 0.3, Z.z), Z, C(DARK), false, 1.4); }
    }
    // the landing: square to the door on one side, and to the ramp on the other
    const E1 = P(0, -1), E2 = P(0, 1), W0 = 105.7, W1 = 110.4, poly = [V(W0, gy, zb), V(W0, gy, E1.z), E1, E2, V(W1, gy, E2.z), V(W1, gy, zb)];
    for (let k = 1; k < poly.length - 1; k++) { B.tri(mats.wood, poly[0], poly[k], poly[k + 1], C(0xb89a6c), true, 1.6); const u = [poly[0], poly[k + 1], poly[k]].map((v) => V(v.x, gy - 0.3, v.z)); B.tri(mats.wood, ...u, C(DARK), false, 1.6); }
    for (let k = 0; k < poly.length - 1; k++) { const a = poly[k], b = poly[k + 1]; B.quad(mats.wood, V(a.x, gy - 0.32, a.z), V(b.x, gy - 0.32, b.z), b, a, C(0x7a6040), false, 1.4); }
    for (const v of [poly[4], V(W1, gy, zb + 0.2)]) { const g = height(v.x, v.z) - 0.3; B.stem(mats.wood, v.x - 0.15, g, v.z - 0.1, 0.19, 0.17, gy - g, C(0x7a6648), { n: 5 }); }
    const rail = (o, from) => { const p = [...from]; for (let k = 0; k <= 8; k++) { const t = k / 8 * 0.965, v = P(t, o * 0.965); p.push([v.x, v.y, v.z]); } return p; };
    railed(rail(-1, [[W0 + 0.06, gy, zb + 0.05]]), { h: 0.8, col: 0xb8925a }); railed(rail(1, [[W1 - 0.06, gy, zb + 0.05], [W1 - 0.06, gy, E2.z - 0.05]]), { h: 0.8, col: 0xb8925a });
    // and at the door itself, one each side of it, hung out on arms, and a row of lit panes over it, so there's a lit door to be seen from the bottom of the hill, shut or open
    { const Z = GRAN.z + GRAN.d / 2 + 0.24; B.box(mats.ember, GRAN.x, gy + 3.62, Z, 2.9, 0.56, 0.1, C(0xffcc68), { solid: false }); for (let k = 0; k < 5; k++) B.box(mats.wood, GRAN.x - 1.45 + k * 0.725, gy + 3.58, Z + 0.02, 0.09, 0.64, 0.12, C(0x6e4c2c), { solid: false }); B.box(mats.wood, GRAN.x, gy + 4.17, Z + 0.02, 3.0, 0.1, 0.14, C(0x6e4c2c), { solid: false }); }
    for (const o of [-1, 1]) { const X = GRAN.x + o * 2.15, Z = GRAN.z + GRAN.d / 2 + 0.2; B.limb(mats.wood, V(X, gy + 3.7, Z), V(X, gy + 3.85, Z + 0.95), 0.07, 0.05, C(0x6e4c2c), { n: 4 }); hung(X, gy + 3.05, Z + 0.85, gy + 3.82); }
    // its foot: worn pale, a lamp either side, and the way to it trodden from the bank she's vaulted, and from the barn
    worn(RAMP.foot.x + ux * 1.1, RAMP.foot.z + uz * 1.1, 2.1, { col: 0xf0d890 }); trodden([[79.6, -15.6], [87.4, -24.6], [RAMP.foot.x + ux * 0.6, RAMP.foot.z + uz * 0.6]], 1.3, 0xd8bc80); trodden([[BARN.x - 11.4, BARN.z - 4], [96.8, -29.6], [RAMP.foot.x + ux * 0.8, RAMP.foot.z + uz * 0.8]], 1.0, 0xc8b07c);
    for (const o of [-1, 1]) { const v = P(1, o * 1.14); lantern(v.x, v.z, height(v.x, v.z), 2.2); const w = P(0.5, o * 1.06); lantern(w.x, w.z, w.y - 0.2, 1.25); }
    { // over its foot a gate, with a lamp hung in the middle of it and his yellow on the ends: from any side of the house, that's where it starts
      const a = P(1.0, -1.16), b = P(1.0, 1.16), H = Math.max(a.y, b.y) + 3.15, col = 0x8a6a44; for (const v of [a, b]) { const g = height(v.x, v.z); B.stem(mats.wood, v.x, g - 0.4, v.z, 0.17, 0.14, H - g + 0.4, C(col), { n: 5, solid: false, cap: true }); B.feelBox(v.x, g - 0.4, v.z, 0.34, 2.4, 0.34); }
      const over = (t) => V(a.x + (b.x - a.x) * t, H - 0.16, a.z + (b.z - a.z) * t); B.limb(mats.wood, over(-0.12), over(1.12), 0.15, 0.15, C(col), { n: 5, end: true }); for (const t of [-0.12, 1.12]) { const v = over(t); B.lump(mats.cloth, v.x, v.y - 0.16, v.z, 0.2, 0.34, 0.2, C(0xf0c038), { n: 5, rings: 1, jitter: 0 }); }
      const m = over(0.5); hung(m.x, m.y - 0.75, m.z, m.y - 0.1, true);
    }
    zones.push({ place: 'place/barn', test: (p) => { if (p.y < height(p.x, p.z) + 0.6 || p.z < zb - 0.4) return false; if (p.x > W0 - 0.3 && p.x < W1 + 0.3 && p.z < E2.z + 0.3) return true; const x = p.x - top.x, z = p.z - top.z, t = (x * ux + z * uz) / L; return t > -0.12 && t < 1.02 && Math.abs(x * uz - z * ux) < wide(t) + 0.4; } });
  }

  // ------------------------------------------------------------ height inside a place
  // Hooks are where her rope will hold: a hoist, a limb. Each has the foot she throws from, the way up, and where she
  // stands at the top. Camps are where a crew sits when it's out in the open, so there is somewhere above it to be
  // (Jason, 2026-12-03: "I think it's time to introduce some verticality"). crews.js plays both.
  // `back` is the side of the fire they sit on, so the way in from there is at their backs.
  const hooks = [], camps = {};
  const campfire = (x, z) => {
    const y = height(x, z);
    for (let k = 0; k < 7; k++) { const a = (k / 7) * Math.PI * 2; B.lump(ROCK, x + Math.cos(a) * 0.78, y + 0.02, z + Math.sin(a) * 0.78, 0.24, 0.2, 0.22, tint(0x9a988c, noise(k, x)), { n: 5, rings: 1, solid: true }); }
    for (let k = 0; k < 4; k++) { const a = k * 0.8; B.limb(mats.wood, V(x - Math.cos(a) * 0.55, y + 0.06, z - Math.sin(a) * 0.55), V(x + Math.cos(a) * 0.4, y + 0.2 + k * 0.03, z + Math.sin(a) * 0.4), 0.09, 0.07, C(0x4a3424), { n: 4 }); }
    for (const [ox, oz] of [[0, 0], [0.14, 0.1], [-0.12, 0.08]]) B.stem(mats.ember, x + ox, y + 0.16, z + oz, 0.17, 0.02, 0.62 + ox, C(ox ? 0xff7a24 : 0xffc050), { n: 4, solid: false, dark: 0.8, lean: 0.08, dir: ox * 30 });
  };

  // ------------------------------------------------------------ what grows and stands in each place
  for (let k = 0; k < 56; k++) { // round the great barrow's moat a strand of chalk, washed white at the water's edge and gone into the grass a pace and a half out; and on the water the day, in slips
    const t = (i) => i / 56 * Math.PI * 2, r = (i, j) => [12.5, 13.2, 14.1, 15.2][j] + (noise(i % 56, j * 3) - 0.5) * 0.5, P = (i, j) => { const x = GB.x + Math.cos(t(i)) * r(i, j), z = GB.z + Math.sin(t(i)) * r(i, j); return V(x, height(x, z) + 0.05, z); };
    const K = (p, j) => (j === 3 ? soil(p.x, p.z) : C([0xd8d8c4, 0xfffcf0, 0xf0ecd4][j]).multiplyScalar(1.12).multiplyScalar(0.92 + 0.12 * noise(p.x * 2, p.z * 2)));
    for (let j = 0; j < 3; j++) { const q = [P(k, j), P(k + 1, j), P(k + 1, j + 1), P(k, j + 1)]; B.quad(mats.grass, ...q, [K(q[0], j), K(q[1], j), K(q[2], j + 1), K(q[3], j + 1)], false, 3); }
    if (k % 2) { const n = noise(k, 11), rr = 9.3 + n * 2.6, a = t(k) + n * 0.1, L = 0.07 + 0.08 * noise(k, 5), q = (b, o) => V(GB.x + Math.cos(b) * (rr + o), WATER.moat + 0.02, GB.z + Math.sin(b) * (rr + o)); B.quad(mats.cloth, q(a, -0.08), q(a + L, 0), q(a, 0.08), q(a - L, 0), C(0xe4f0f0), false, 1); }
  }
  // The Barrows: a ring of stones, and the downs' turf
  for (let k = 0; k < 9; k++) {
    const a = (k / 9) * Math.PI * 2, x = cellX(0.45) + Math.cos(a) * 5.5, z = cellZ(0.45) + Math.sin(a) * 5.5;
    const y = height(x, z), h = 2.4 + noise(k, 1) * 1.4; B.stem(ROCK, x, y - 0.4, z, 0.66, 0.4, h, tint(0xc4c2b0, noise(k, 2)), { n: 5, lean: 0.35, dir: k * 2, cap: C(0xa8b478), solid: false }); B.lump(ROCK, x + 0.3, y, z + 0.4, 0.5, 0.25, 0.4, C(0xa4a894), { n: 5, rings: 1, cut: 0 }); B.feelBox(x, y - 0.4, z, 0.9, h, 0.7, a);
  }
  // the glow-worm meadow: pale flowers in long grass
  scatter('g', 2, (x, z, n) => tuft(x, z, 1.4 + n * 0.6, 0.8 + n * 0.5, n > 0.45 ? 'flower' : 'grass', n > 0.45 ? C(0xe8f0c8) : leafCol(0xa8c060, x, z), { cross: n > 0.8 }), 3);
  // the Rookery: dead elms and the rooks' nests (clear of the chalk figure's slope, and of the line from the tower to the
  // great barrow: height is sight)
  const FIG = { x: cellX(4.2), z: cellZ(1.55) };
  scatter('r', 8, (x, z, n) => { if (Math.hypot(x - FIG.x, z - FIG.z) > 11 && Math.abs(z + 3.6 + (12 - x) * 0.3) > 4 && Math.hypot(x - cellX(5) + 2, z - cellZ(1) - 1.5) > 9) deadElm(x, z, 0.85 + n * 0.4, n > 0.4 ? 2 : 0); }, 5);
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
  scatter('R', 7, (x, z, n) => { if (Math.abs(z - cellZ(1)) < 4) return; const a = 0.8 + n * 1.1, h = 0.55 + n * 1.1, b = 0.7 + n * 0.9, y = height(x, z);
    B.lump(ROCK, x, y - 0.15, z, a, h, b, tint(0xe8e2cc, n), { n: 6, rings: 1 + (n > 0.5), cut: -0.35, jitter: 0.24, dark: 0.6, tex: 3 }); B.feelBox(x, y - 0.5, z, a * 1.5, h + 0.3, b * 1.5); }, 7);
  scatter('R', 3.6, (x, z, n) => { if (n > 0.45 && Math.abs(z - cellZ(1)) > 2) tuft(x, z, 1.1 + n * 0.5, 0.45 + n * 0.35, n > 0.84 ? 'flower' : 'grass', n > 0.84 ? C(0xb8b0f0) : leafCol(0xc0c070, x, z)); }, 73);
  // the Mistwood: close, dark, tall
  scatter('m', 5.5, (x, z, n) => {
    const y = height(x, z), s = 0.95 + n * 0.5, top = B.stem(mats.wood, x, y - 0.4, z, 0.46 * s, 0.2 * s, 8.4 * s, tint(0x5a4e44, n), { n: 5, flare: 1, lean: (n - 0.4) * 2.4, dir: n * 60 });
    for (let k = 0; k < 3; k++) { const t = n * 40 + k * 2.1; mass(top.x + Math.cos(t) * 1.3 * s, top.y - (0.4 + (k % 2) * 1.5) * s, top.z + Math.sin(t) * 1.3 * s, (1.9 + noise(k, n * 9) * 0.6) * s, leafCol(0x4a7a48, x, z, k).multiplyScalar(0.9), { flat: 0.7, cards: 1, tile: 'sprig', seed: n * 90 + k }); }
    for (let k = 0; k < 2; k++) { const t = n * 70 + k * 3, h = (2.6 + k * 1.5) * s; B.limb(mats.wood, V(x, y + h, z), V(x + Math.cos(t) * 1.5, y + h + 0.5, z + Math.sin(t) * 1.5), 0.1, 0.03, C(0x5e5248)); }
  }, 9);
  scatter('m', 3.6, (x, z, n) => { if (n > 0.35) tuft(x, z, 1.6 + n, 1.0 + n * 0.5, 'fern', leafCol(0x5e9a4a, x, z), { cross: n > 0.7 }); }, 21);
  // the coppice: hazel stools, cut and grown again
  scatter('c', 4.5, (x, z, n) => {
    if (near(x, z, STOOLFREE)) return;
    const y = height(x, z);
    B.lump(mats.wood, x, y, z, 0.62, 0.42, 0.62, C(0x7a664a), { n: 6, rings: 1, cut: -0.2, solid: true }); // the stool
    for (let k = 0; k < 7; k++) {
      const a = k * 0.9 + n * 3, r = 0.3 + noise(k, n * 9) * 0.2, hh = 3.6 + noise(n * 7, k) * 2.4, e = V(x + Math.cos(a) * (r + hh * 0.28), y + hh, z + Math.sin(a) * (r + hh * 0.28));
      B.limb(mats.wood, V(x + Math.cos(a) * r, y + 0.2, z + Math.sin(a) * r), e, 0.09, 0.04, tint(0xa08458, noise(k, x)));
      if (k % 2) mass(e.x, e.y - 0.2, e.z, 0.95, leafCol(0x8aac3e, x, z, k), { cards: 1, n: 5, seed: a + x }); else sprig(e.x - Math.cos(a) * 0.4, e.y - 1.3, e.z - Math.sin(a) * 0.4, a, 1.6, 1.5, 'spray', leafCol(0x9abc48, x, z, k), 0.5, 0.8);
    }
  }, 13);
  // Lammas Field: the orchard along its south side
  for (let x = cellX(0) + 6; x < cellX(5.5); x += 8) for (let z = cellZ(7) + 4; z < cellZ(8) - 2; z += 7) {
    const tx = x + (noise(x, z) - 0.5) * 2, tz = z + (noise(z, x) - 0.5) * 2; if (tx < -172) continue; // Thrift's end
    const top = leafy(tx, tz, 0.82, 0x8cae3c, { h: 2.2, r: 1.7 });
    for (let k = 0; k < 6; k++) { const a = k * 1.05 + x, r = 1.75; B.lump(mats.flag, top.x + Math.cos(a) * r, top.y + 0.1 + (k % 3) * 0.45, top.z + Math.sin(a) * r, 0.17, 0.16, 0.17, C(k % 3 ? 0xe03424 : 0xe8a830), { n: 4, rings: 1, jitter: 0, dark: 0.7 }); } // apples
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
    { const d = frame(mx - 4.5, mz + 1, -Math.PI / 2, height(mx - 5, mz + 1)); shutDoor(d, 1.3, 2.1); d.box(mats.flag, 0, -0.1, 0.5, 1.9, 0.2, 0.9, 0xb8b29c); // its door, to the west: barred, and an old stone, worn thin, rolled across it. Whatever goes in goes up by the hoist
      { const M = 14, R = 0.82, P = (k, r, v) => { const a = k / M * Math.PI * 2, q = R + Math.cos(a) * r; return [0.14 + Math.sin(a) * r, 0.1 + q, v - q * 0.16]; }; // (leaned on the door, its dress worn nearly flat, a hole through the middle)
        for (let k = 0; k < M; k++) { d.quad(mats.flag, P(k + 1, R, 0.76), P(k, R, 0.76), P(k, 0.17, 0.76), P(k + 1, 0.17, 0.76), k % 2 ? 0xc8c2b0 : 0xb4ae9c, { solid: true, both: true, tex: 1.2 }); d.quad(mats.stone, P(k + 1, R, 0.5), P(k, R, 0.5), P(k, R, 0.76), P(k + 1, R, 0.76), 0x8e8878, { solid: true, both: true, tex: 1.2 }); }
        d.lump(mats.cloth, 0.14, 0.1 + R, 0.72 - R * 0.16, 0.17, 0.17, 0.02, 0x2a241e, { n: 6, rings: 1, jitter: 0 }); } }
    const wx = mx + 5.35, wy = WATER.pond + 0.8;
    { const g = height(wx, mz); B.quad(mats.water, V(mx + 4.5, g + 0.1, mz + 4.6), V(wx + 0.95, g + 0.1, mz + 4.6), V(wx + 0.95, g + 0.1, mz - 4.2), V(mx + 4.5, g + 0.1, mz - 4.2), C(0x5e7a84), false, 2); box(mats.stone, wx + 1.0, g - 0.3, mz + 0.2, 0.3, 0.55, 8.9, C(0xa8a694), { solid: false }); for (const v of [-4.3, 4.7]) box(mats.stone, wx - 0.1, g - 0.3, mz + v, 1.9, 0.55, 0.3, C(0xa8a694), { solid: false }); B.feelBox(wx, g - 0.2, mz, 1.4, 3.8, 6.2); } // the leat it stands in
    for (const o of [-0.6, 0.6]) for (let k = 0; k < 16; k++) { // the wheel: two rims, their spokes, and a board between them at every step
      const a = (k / 16) * Math.PI * 2, b = ((k + 1) / 16) * Math.PI * 2, P = (t, r, u = o) => V(wx + u, wy + Math.sin(t) * r, mz + Math.cos(t) * r);
      B.limb(mats.wood, P(a, 3.1), P(b, 3.1), 0.15, 0.15, C(0x9a7a4c), { n: 4 }); if (k % 2 === 0) B.limb(mats.wood, P(a, 0.2), P(a, 3.1), 0.1, 0.09, C(0x7e6240), { n: 4 });
      if (o < 0) B.quad(mats.wood, P(a, 3.3, -0.6), P(a, 3.3, 0.6), P(a + 0.06, 2.6, 0.6), P(a + 0.06, 2.6, -0.6), C(k % 3 ? 0x8a6c42 : 0x6a8a4a), false); if (o < 0) B.quad(mats.wood, P(a + 0.06, 2.6, -0.6), P(a + 0.06, 2.6, 0.6), P(a, 3.3, 0.6), P(a, 3.3, -0.6), C(k % 3 ? 0x755a38 : 0x5a7a40), false);
    }
    B.limb(mats.wood, V(mx + 4.4, wy, mz), V(wx + 0.9, wy, mz), 0.24, 0.24, C(0x6a5232), { n: 6, end: true });
    for (const [px, pz, h] of [[mx - 4.56, mz - 2.2, 2.4], [mx - 4.56, mz + 3.1, 2.4], [mx - 4.56, mz + 1, 4.1]]) { box(mats.wood, px, y + h - 0.12, pz, 0.12, 1.15, 0.95, C(0x8a6a44), { solid: false }); box(mats.ember, px - 0.03, y + h, pz, 0.12, 0.9, 0.7, C(0xf0b850), { solid: false }); box(mats.wood, px - 0.06, y + h, pz, 0.12, 0.9, 0.07, C(0x6a4c2c), { solid: false }); box(mats.wood, px - 0.06, y + h + 0.42, pz, 0.12, 0.07, 0.7, C(0x6a4c2c), { solid: false }); } // its windows, lit: somebeast's milling
    box(mats.stone, mx + 2.9, y + 5, mz - 2.4, 1.3, 4.2, 1.3, C(0x9a8a7a)); box(mats.stone, mx + 2.9, y + 9.1, mz - 2.4, 1.6, 0.3, 1.6, C(0x7a6a5a), { solid: false }); // a chimney
    // its hoist, on the pond side: a loft door in the south wall and a beam over it, out of sight of the lane
    const hx = mx - 2, hz = mz + 6.1, hy = y + 6.9;
    box(mats.wood, hx, hy, mz + 4.2, 0.35, 0.35, 5, C(0xa87c48), { solid: false });
    shutDoor(frame(hx, mz + 4, 0, y + 3.0), 1.5, 1.75, 0x7a5a38, true);
    hooks.push({ place: 'place/mill', name: "the mill's hoist", foot: V(hx, height(hx, hz), hz), hold: V(hx, hy, hz), over: V(hx, hy + 0.3, hz), top: V(hx, y + 4.8 + 3.4 * (1.6 / 4.7) + 0.1, mz + 3.1), high: y + 4.4 });
    const cx = mx - 3.4, cz = mz - 6.9; // midway between the lane's hedge and the wall: any nearer the hedge and half of them sit in it
    campfire(cx, cz);
    camps['place/mill'] = { x: cx, z: cz, back: -0.6, walk: [[cx + 0.6, cz - 2.3], [cx - 7.4, cz - 0.6]], ridge: V(mx, y + 8.3, mz) };
  }
  const ALDER = { x: ISLE.x + 1, z: ISLE.z - 6.6 };
  // Heronsholme: Stillwater's dead alder, a heronry at its top, reeds round the shore
  {
    const { x, z } = ALDER, y = height(x, z);
    B.stem(mats.wood, x, y - 0.4, z, 0.62, 0.3, 13, C(0x7a7264), { n: 6, flare: 0.9, solid: false }); B.feelBox(x, y - 0.4, z, 1.0, 13, 1.0);
    for (let k = 0; k < 4; k++) branch(mats.wood, x, y + 7 + k * 1.4, z, k * 1.9, 3.2, 1.8, 0.3, C(0x6a6458));
    B.lump(mats.wood, x + 0.4, y + 12.8, z, 1.9, 0.7, 1.9, C(0x5a4c3e), { n: 8, rings: 1, jitter: 0.3 }); for (let k = 0; k < 9; k++) B.limb(mats.wood, V(x + 0.4 + Math.cos(k * 0.7) * 1.2, y + 12.6, z + Math.sin(k * 0.7) * 1.2), V(x + 0.4 + Math.cos(k * 0.7 + 0.8) * 2.5, y + 13.1, z + Math.sin(k * 0.7 + 0.8) * 2.5), 0.07, 0.02, C(0x6e5e4c)); // the heron's nest
    turns((t) => !t.burnt('place/heron'), () => { for (let k = 0; k < 40; k++) {
      const a = (k / 40) * Math.PI * 2 + noise(k, 3), rx = ISLE.x + Math.cos(a) * 11.4, rz = ISLE.z + Math.sin(a) * 8.6;
      B.card(F, rx, WATER.pond - 0.5, rz, 1.7, 2.2 + noise(k, 7) * 1.2, TILES.reed, C(0xb8c468), { ry: a, foot: 0.5 });
    } });
    turns((t) => t.burnt('place/heron'), () => { for (let k = 0; k < 60; k++) { const a = k / 60 * Math.PI * 2 + noise(k, 3) * 0.3, r = 0.95 + noise(k, 5) * 0.14, p = V(ISLE.x + Math.cos(a) * 11.4 * r, WATER.pond - 0.4, ISLE.z + Math.sin(a) * 8.6 * r); B.limb(mats.cloth, p, V(p.x + (noise(k, 1) - 0.5) * 0.7, WATER.pond + 0.25 + noise(k, 7) * 0.8, p.z + (noise(k, 2) - 0.5) * 0.7), 0.05, 0.02, C(k % 4 ? 0x26201c : 0x5a4a38), { n: 3 }); } }); // and burnt to the water, the reeds that hid him
  }
  // the Carr: pollard willows and tussocks in the shallows, and the great pollard in its pool at N7
  scatter('kn', 11, (x, z, n) => {
    if (Math.hypot(x - POL.x, z - POL.z) < 16 || Math.abs(z - CAUSE.z) < 5 || (x < CTRENCH.x1 + 3 && z > CROOM.z0 - 3 && z < CROOM.z1 + 3)) return;
    pollard(x, z, 0.8 + n * 0.5);
  }, 17);
  scatter('kn', 3.4, (x, z, n) => { if (n > 0.55 && Math.hypot(x - POL.x, z - POL.z) > 13) tuft(x, z, 1.7 + n * 0.8, 1.7 + n * 1.3, n > 0.8 ? 'reed' : 'grass', leafCol(0x98ae4a, x, z), { cross: n > 0.75, foot: 0.5 }); }, 19);
  {
    const y = WATER.carr, R0 = 8.4, N2 = 20;
    for (let k = 0; k < N2; k++) { // its trunk: a hollow ring (Brackwater holds it; the coracle reaches it), its mouth to the west
      const a = (k / N2) * Math.PI * 2, x = POL.x + Math.cos(a) * R0, z = POL.z + Math.sin(a) * R0, mouth = k === N2 / 2;
      B.feelBox(x, mouth ? 3.2 : -3.6, z, 2.4, mouth ? 5.4 : 12.2, 2.9, -a);
    }
    { // what's drawn of it: bark outside, heartwood inside, and the way in. Twice: as it stood, and as the fire left it (POL.charred: crossings.js asks, when the world turns)
      const inside = (p) => Math.hypot(p.x - POL.x, p.z - POL.z) < 7.6 && p.y > -1.6 && p.y < 8, M = 30, hole = (k) => k === M / 2 || k === M / 2 - 1;
      POL.lamps = [0.9, 2.2, 4.1, 5.4].map((a, k) => [POL.x + Math.cos(a) * 6.4, 1.8 + (k % 2) * 1.6, POL.z + Math.sin(a) * 6.4, k % 2 ? 'worm' : 'rush', 8.5]).concat([[POL.x + 0.7, 3.5, POL.z - 0.9, 'rush', 9], [POL.x - 8, 1.4, POL.z, 'day', 9]]); // on the walls, and one hung from a root over the middle, a boat's
      POL.burnt = [[POL.x - 0.6, 6.4, POL.z, 'day', 12.5], [POL.x - 8, 1.4, POL.z, 'day', 9]]; // and burnt, the day comes down where the crown was
      POL.rim = (k) => 5.1 + 3.3 * noise((k % M) * 0.8 + 2, 7); // how much of the wall's left standing, round it
      const tree = (G, lamps, amb, { bark, heart, rim = null }) => {
        const top = (k, d) => (rim ? rim(k) - d : 8.7), OUT = [[-3.6, 10.6], [-0.4, 9.7], [1.6, 9.2], [4.4, 9.0], [7, 8.5], [8.7, 7.2]], IN = [[-1.2, 7.3], [3.2, 7.1], [8.7, 6.4]];
        const P = (rows, j, k, o) => { const a = (k / M) * Math.PI * 2, [h0, r0] = rows[j], h = rim ? Math.min(h0, top(k, o && j === 4 ? 0.7 : 0)) : h0, r = r0 + (rim && h0 > 5 ? (h0 - h) * (o ? 0.32 : 0.12) : 0), q = o ? 1 + (noise(k % M * 0.9 + 4, j * 0.5) - 0.5) * 0.13 * (j < 2 ? 1.7 : 1) : 1 - noise(k % M, j) * 0.05; return V(POL.x + Math.cos(a) * r * q, h, POL.z + Math.sin(a) * r * q); };
        const K = (rows, j, k, o) => (o ? bark : heart).clone().multiplyScalar(o ? (0.6 + 0.09 * j) * (0.8 + 0.42 * noise(k % M * 0.9 + 9, j * 0.7)) : (0.62 - (rim ? 0 : 0.1) * j) * (0.85 + 0.3 * noise(k % M, j + 3)));
        for (const [rows, o] of [[OUT, 1], [IN, 0]]) for (let j = 0; j < rows.length - 1; j++) for (let k = 0; k < M; k++) {
          if (hole(k) && (o ? j > 0 && j < 3 : j < 1)) continue; const q = [P(rows, j, k + 1, o), P(rows, j, k, o), P(rows, j + 1, k, o), P(rows, j + 1, k + 1, o)], c = [K(rows, j, k + 1, o), K(rows, j, k, o), K(rows, j + 1, k, o), K(rows, j + 1, k + 1, o)];
          if (o) G.quad(mats.wood, ...q, c, false, 2); else B.quad(mats.lit, q[1], q[0], q[3], q[2], [1, 0, 3, 2].map((i) => litBy(q[i], c[i].multiplyScalar(1.7), lamps, amb)), false, 2);
        }
        for (const k of [M / 2 - 1, M / 2 + 1]) { const a = P(OUT, 1, k, 1), b = P(IN, 0, k, 0), c = P(IN, 1, k, 0), d = P(OUT, 3, k, 1), q = k < M / 2 ? [a, b, c, d] : [b, a, d, c]; B.quad(mats.wood, ...q, bark.clone().multiplyScalar(0.76), false, 2); }
        { const a = P(OUT, 3, M / 2 - 1, 1), b = P(OUT, 3, M / 2 + 1, 1), c = P(IN, 1, M / 2 + 1, 0), d = P(IN, 1, M / 2 - 1, 0); const lin = [a, b, c, d].map((p) => litBy(p, heart.clone().multiplyScalar(1.1), lamps, amb)); B.quad(mats.lit, a, b, c, d, lin, false, 2); B.quad(mats.lit, d, c, b, a, [...lin].reverse(), false, 2); }
        if (rim) for (let k = 0; k < M; k++) { const a = P(OUT, 5, k, 1), b = P(OUT, 5, k + 1, 1), c = P(IN, 2, k + 1, 0), d = P(IN, 2, k, 0); B.quad(mats.wood, a, d, c, b, bark.clone().multiplyScalar(1.5 + noise(k, 5)), false, 2); } // the broken top of it: how thick it was
      };
      const G = shell((p) => POL.charred || inside(p)); turns((t) => !(POL.charred = t.burnt('place/pollard')), () => tree(G, POL.lamps, 0.4, { bark: C(0x8c7a5c), heart: C(0x8c7a5c) }));
      const Q = shell((p) => !POL.charred || inside(p)); turns((t) => t.burnt('place/pollard'), () => tree(Q, POL.burnt, 0.3, { bark: C(0x3c3430), heart: C(0x4a403a), rim: POL.rim }));
      for (let k = 0; k < 14; k++) { const a = k / 14 * Math.PI * 2; if (Math.abs(a - Math.PI) < 0.35) continue; G.limb(mats.wood, V(POL.x + Math.cos(a) * 9.2, 1.4 + (k % 3) * 0.5, POL.z + Math.sin(a) * 9.2), V(POL.x + Math.cos(a + 0.1) * 12.4, -2.2, POL.z + Math.sin(a + 0.1) * 12.4), 0.9, 0.3, tint(0x7c6c50, noise(k, 3)), { n: 5 }); } // its roots, going down into the pool
    }
    const ring = (r0, y0, r1, y1, m, col) => { for (let k = 0; k < 16; k++) { const a = (k / 16) * Math.PI * 2, b = ((k + 1) / 16) * Math.PI * 2, P = (r, t, h) => V(POL.x + Math.cos(t) * r, h, POL.z + Math.sin(t) * r); if (r0 === 0) B.tri(m, P(0, a, y0), P(r1, b, y1), P(r1, a, y1), col, true); else B.quad(m, P(r0, a, y0), P(r0, b, y0), P(r1, b, y1), P(r1, a, y1), col, true); } };
    lampLit(POL.lamps, 0.45, () => { ring(0, 0.2, 4.4, 0.12, mats.lit, C(0xb09468)); ring(4.4, 0.12, 6.2, -0.95, mats.lit, C(0x94794e)); ring(6.2, -0.95, 8.6, -0.95, mats.lit, C(0x6e5c40)); }); // its floor: dry in the middle, wet round the edge
    turns((t) => !t.burnt('place/pollard'), () => {
      for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2, r = k % 2 ? 5.9 : 4.2; B.lump(mats.wood, POL.x + Math.cos(a) * r, 8.7, POL.z + Math.sin(a) * r, 2.3, 1.1 + noise(k, 2) * 0.5, 2.3, tint(0x86744f, noise(k, 6)), { n: 7, rings: 1, jitter: 0.3, dark: 0.35 }); } // its head: knuckles, where it's been cut and cut again
      B.lump(mats.wood, POL.x, 8.9, POL.z, 4, 0.8, 4, C(0x6e5e42), { n: 8, rings: 1, dark: 0.3 });
      for (let k = 0; k < 16; k++) { // the crown of shoots, cut and grown again over centuries
        const t = k * 0.39, len = 6.4 + noise(k, 9) * 3.6, r = 3.4 + (k % 2) * 1.4;
        branch(mats.wood, POL.x + Math.cos(t) * r, 9.2, POL.z + Math.sin(t) * r, t, len * 0.36, len, 0.34, C(0xa88f58));
        mass(POL.x + Math.cos(t) * (r + len * 0.38), 9.2 + len * 0.86, POL.z + Math.sin(t) * (r + len * 0.38), 2.2, leafCol(0xa8c468, t, k), { cards: 2, tile: 'sprig' });
      }
    });
    // What the fire left. The crown's gone and there's a hole of sky; black snags stand round it; it's raining ash on wet ash. The root's
    // alive, though, and it's a pollard: it has been cut to the knuckle more often than anybeast can count, and it comes up again.
    const black = (t) => t.burnt('place/pollard'), at = (a, r, y) => V(POL.x + Math.cos(a) * r, y, POL.z + Math.sin(a) * r), col = (k) => k / 30 * Math.PI * 2, over = (k) => 6.9 + (8.7 - POL.rim(k)) * 0.2; // (the wall's own thirty staves)
    turns(black, () => {
      lampLit(POL.burnt, 0.34, () => { ring(0, 0.225, 4.4, 0.145, mats.lit, C(0x5e5650)); ring(4.4, 0.145, 6.2, -0.92, mats.lit, C(0x4a4440)); ring(6.2, -0.92, 8.6, -0.92, mats.lit, C(0x3a3634));
        for (let k = 0; k < 26; k++) { const a = k * 2.4, r = 1.2 + noise(k, 9) * 3.6; if (Math.hypot(Math.cos(a) * r - 4.1, Math.sin(a) * r - 1.2) < 2) continue; const p = at(a, r, 0.2 - r * 0.018); B.lump(mats.lit, p.x, p.y, p.z, 0.4 + noise(k, 1) * 0.6, 0.05 + noise(k, 2) * 0.07, 0.3 + noise(k, 4) * 0.4, C(k % 3 ? 0x6e6860 : 0x2c2826), { n: 6, rings: 1, cut: 0, jitter: 0.3, turn: k }); } // ash, in the drifts the rain has made of it
        for (const [a, r, s] of [[2.5, 2.2, 1.1], [5.6, 2.6, 0.8], [1.2, 3.1, 0.6]]) { const p = at(a, r, 0.21); for (let i = 0; i < 9; i++) { const t = i / 9 * 6.283, u = (i + 1) / 9 * 6.283, R = (q) => s * (0.8 + 0.35 * noise(q % 6.283 * 2, a)), E = (q) => V(p.x + Math.cos(q) * R(q), 0.215, p.z + Math.sin(q) * R(q)); B.tri(mats.lit, V(p.x, 0.215, p.z), E(u), E(t), [C(0xb8c4cc), C(0x6a7074), C(0x6a7074)], false); } } // and the sky, lying about in it
        for (let k = 0; k < 11; k++) { const p = at(Math.PI + 0.55 + k * 0.5, 7.3, 0.1 + (k % 3) * 1.5); B.lump(mats.lit, p.x, p.y, p.z, 0.7, 1.3 + (k % 2) * 0.7, 0.7, C(0x342e2a), { n: 6, rings: 1, jitter: 0.35 }); }
        for (const [a, b, r0, r1, h0, h1, th] of [[0.5, 1.5, 6.6, 5.6, 4.2, 0.1, 0.4], [4.4, 5.3, 6.5, 5.9, 0.2, 3.4, 0.34], [2.1, 2.5, 6.4, 5.4, 0.3, 0.5, 0.3]]) B.limb(mats.lit, at(a, r0, h0), at(b, r1, h1), th, th * 0.5, C(0x2c2624), { n: 6, end: true }); // what came down of the crown, against the walls
        for (let k = 0; k < 4; k++) { const p = at(1.0 + k * 1.4, 5.9, -0.5); B.lump(mats.lit, p.x, p.y, p.z, 0.9, 0.7, 0.8, C(0x302a26), { n: 7, rings: 1, jitter: 0.35, turn: k }); }
      });
      for (let k = 0; k < 30; k += 2) { const h = POL.rim(k), n = noise(k, 3), p = at(col(k), over(k) + 0.3, h - 0.4); B.limb(mats.wood, p, at(col(k) + 0.16 * (n - 0.5), over(k) + 0.5 + n * 0.9, h + 0.5 + n * n * 2.4), 0.44, 0.12 + (k % 3) * 0.05, C(k % 4 ? 0x2a2422 : 0x4a4440), { n: 5, end: true }); } // snags
    });
    turns((t) => black(t) && t.ago('place/pollard') < 2, () => { // it's red in the cracks, the first weeks
      for (let k = 0; k < 13; k++) { const a = Math.PI + 0.7 + k * 0.42, y = 0.3 + noise(k, 6) * 3, l = 0.25 + noise(k, 8) * 0.5; if (Math.abs(a - 3.14) < 0.5 || Math.abs(a - 9.42) < 0.5) continue; B.limb(mats.dim, at(a, 7.0, y), at(a + 0.05, 6.94, y + l), 0.035, 0.015, C(k % 3 ? 0xff6a24 : 0xffa040).multiplyScalar(1.1), { n: 4 }); }
      for (let k = 1; k < 30; k += 3) B.lump(mats.ember, ...at(col(k), over(k) + 0.6, POL.rim(k) + 0.02).toArray(), 0.34, 0.1, 0.24, C(k % 2 ? 0xff7a30 : 0xffb050), { n: 5, rings: 1, jitter: 0.3, dark: 0.7 });
    });
    turns((t) => black(t) && !t.rung, () => lampLit(POL.burnt, 0.55, () => { // the children's things, that somebeast went back in for: in a heap by the door, scorched along one side
      const f = frame(POL.x - 5.1, POL.z + 3.1, 0.7, 0.1), S = 0x3a322c;
      f.box(mats.dim, 0, 0.05, -0.1, 1.0, 0.08, 0.6, 0x9a7a50, { ry: 0.2 }); for (const [u, v] of [[-0.45, -0.38], [0.45, -0.3], [0.45, 0.2]]) f.limb(mats.dim, [u, 0.05, v], [u, 0.42, v], 0.04, 0.03, v < -0.35 ? S : 0xb89460, { n: 4 }); // a bed, on its back, three legs to it
      const HUE = [0xc8583a, 0x4a72a8, 0xd8b860, 0x6a9a5a, 0xe0d8c0]; for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) f.quad(mats.dim, [-0.5 + i * 0.22, 0.3 - i * 0.03, 0.42 - j * 0.2], [-0.28 + i * 0.22, 0.27 - i * 0.03, 0.42 - j * 0.2], [-0.28 + i * 0.22, 0.33 - i * 0.03, 0.22 - j * 0.2], [-0.5 + i * 0.22, 0.36 - i * 0.03, 0.22 - j * 0.2], i === 3 ? S : HUE[(i * 2 + j) % 5], { both: true }); // its quilt, black at one end
      f.lump(mats.dim, 0.75, 0.16, 0.35, 0.3, 0.16, 0.2, 0x6a4a30, { n: 8, rings: 1, cut: 0, jitter: 0 }); f.limb(mats.dim, [0.75, 0.2, 0.35], [0.78, 0.62, 0.35], 0.016, 0.012, 0xd8b878, { n: 3 }); f.quad(mats.dim, [0.78, 0.3, 0.35], [1.0, 0.32, 0.38], [0.79, 0.6, 0.35], [0.78, 0.6, 0.35], 0xe8e0c8, { both: true }); // a boat, with a sail
      f.lump(mats.dim, -0.7, 0.14, 0.5, 0.1, 0.15, 0.09, 0x4a72a8, { n: 6, rings: 1 }); f.lump(mats.dim, -0.7, 0.34, 0.5, 0.09, 0.09, 0.09, 0xd8b890, { n: 6, rings: 1 }); for (const o of [-1, 1]) f.lump(mats.dim, -0.7 + o * 0.09, 0.42, 0.5, 0.05, 0.05, 0.02, 0xd8b890, { n: 5, rings: 1, jitter: 0 }); // somebeast made of wool
      for (let k = 0; k < 12; k++) { const a = k / 12 * 6.283, b = (k + 1) / 12 * 6.283, P = (t) => [0.2 + Math.cos(t) * 0.42, 0.5 + Math.sin(t) * 0.42, -0.45 - Math.sin(t) * 0.12]; f.limb(mats.dim, P(a), P(b), 0.025, 0.025, k < 5 ? S : 0xd8a860, { n: 3 }); } // a hoop
      for (const [u, v] of [[-0.25, 0.85], [-0.02, 0.9]]) { f.box(mats.dim, u, 0, v, 0.1, 0.09, 0.2, 0x7a4a2c); f.box(mats.dim, u, 0.08, v - 0.05, 0.09, 0.12, 0.1, 0x8a5634); } // two boots, a pair
      f.drum(mats.dim, 1.1, 0, -0.1, 0.16, 0.24, 0x7a5636, { n: 6 }); for (let k = 0; k < 5; k++) f.lump(mats.dim, 1.1 + Math.cos(k * 1.25) * 0.07, 0.27, -0.1 + Math.sin(k * 1.25) * 0.07, 0.06, 0.06, 0.06, 0x9a6a3c, { n: 5, rings: 1 }); // a pail of nuts
    }));
    for (const [from, till] of [[3, 6], [6, 1e9]]) turns((t) => black(t) && t.ago('place/pollard') >= from && t.ago('place/pollard') < till, () => { for (let k = 0; k < 30; k += from > 3 ? 1 : 2) { // shoots, from the knuckle, straight up, as they always have
      const h = POL.rim(k), n = noise(k, 11), l = (from > 3 ? 2.2 : 0.9) + n * 1.2; for (let i = 0; i < 2; i++) { const a = col(k) + i * 0.12, p = at(a, over(k) + 0.8, h - 0.1), e = at(a + 0.05, over(k) + 1.2 + n * 0.5, h + l * (1 - i * 0.3)); B.limb(mats.cloth, p, e, 0.05, 0.02, C(0xa8b058), { n: 4 }); for (let j = 0; j < 4; j++) { const q = p.clone().lerp(e, 0.42 + j * 0.2), t = a + j * 2.4; B.lump(mats.cloth, q.x + Math.cos(t) * 0.16, q.y, q.z + Math.sin(t) * 0.16, 0.2, 0.26, 0.2, C(j % 2 ? 0x9ccc48 : 0x7cb03c), { n: 5, rings: 1, jitter: 0.3 }); } }
    } for (let k = 0; k < 7; k++) { const p = at(1.9 + k * 0.62, 5.2, 0.05); if (Math.hypot(p.x - POL.x + 5, p.z - POL.z) > 2 && Math.hypot(p.x - POL.x - 4.1, p.z - POL.z - 1.2) > 1.8) tuft(p.x, p.z, 0.8, 0.7, k % 2 ? 'grass' : 'fern', C(0xa8d058), { y: p.y, cross: true }); } });
    turns((t) => black(t) && t.rung, () => { // after the bell: somebeast has got poles up across the hole, and the first of the reed on, and the beds are made
      const boss = V(POL.x + 0.3, 9.9, POL.z - 0.2), foot = (k) => at(col(k), over(k) + 0.4, POL.rim(k) + 0.1), PALE = 0xe0c088; for (let k = 0; k < 30; k += 3) { const a = foot(k); B.limb(mats.wood, a, boss.clone().lerp(a, -0.06), 0.13, 0.09, C(k % 2 ? PALE : 0xc8a468), { n: 5, end: true }); }
      for (const q of [0.35, 0.68]) for (let k = 0; k < 30; k += 3) B.limb(mats.wood, foot(k).lerp(boss, q), foot((k + 3) % 30).lerp(boss, q), 0.06, 0.05, C(0xc8a468), { n: 4 });
      for (let k = 3; k < 15; k += 3) for (let i = 0; i < 3; i++) { const a = foot(k), b = foot(k + 3), p = i / 3, q = (i + 1.12) / 3, lift = (v) => v.setY(v.y + 0.16), c = C(0xdcc478).multiplyScalar(0.84 + 0.3 * noise(k, i)), S = [lift(b.clone().lerp(boss, p)), lift(a.clone().lerp(boss, p)), lift(a.clone().lerp(boss, q)), lift(b.clone().lerp(boss, q))]; B.quad(mats.grass, ...S, c, false, 1); B.quad(mats.grass, S[1], S[0], S[3], S[2], c.clone().multiplyScalar(0.55), false, 1); }
      lampLit([...POL.burnt, [POL.x + 2.4, 1.9, POL.z - 4.4, 'rush', 7]], 0.55, () => {
        const f = frame(POL.x, POL.z, 0, 0.15); f.limb(mats.dim, [3.2, 0, -4.7], [4.9, 6.6, -4.4], 0.07, 0.06, PALE, { n: 4 }); f.limb(mats.dim, [2.7, 0, -4.0], [4.4, 6.6, -3.8], 0.07, 0.06, PALE, { n: 4 }); for (let k = 0; k < 10; k++) f.limb(mats.dim, [3.35 + k * 0.165, 0.5 + k * 0.62, -4.62 + k * 0.03], [2.85 + k * 0.165, 0.5 + k * 0.62, -3.95 + k * 0.02], 0.04, 0.04, 0xc89a5a, { n: 4 }); // a ladder
        for (let k = 0; k < 9; k++) f.limb(mats.dim, [-1.8 + (k % 3) * 0.12, 0.08 + (k % 3) * 0.13, 4.2 + (k >> 1) * 0.1], [1.6 + (k % 2) * 0.3, 0.1 + (k % 3) * 0.13, 4.8 + (k >> 1) * 0.08], 0.05, 0.03, k % 2 ? 0xb8c068 : 0xd8b878, { n: 4 }); // withies, and reed in bundles
        for (let k = 0; k < 4; k++) { f.stem(mats.dim, 2.3 + (k % 2) * 0.6, 0, 4.0 + (k >> 1) * 0.5, 0.24, 0.3, 1.5, 0xd0b868, { n: 6, cap: true }); f.stem(mats.dim, 2.3 + (k % 2) * 0.6, 0.7, 4.0 + (k >> 1) * 0.5, 0.29, 0.29, 0.08, 0x8a6236, { n: 6 }); }
        for (let k = 0; k < 3; k++) { const u = -4.6 + k * 0.35, v = 3.4 - k * 1.1 - (k === 2 ? 4.4 : 0); f.box(mats.dim, u, 0, v, 1.1, 0.2, 0.55, 0xb8905a, { ry: 0.4 - k * 0.3 }); f.box(mats.dim, u + 0.08, 0.2, v, 0.8, 0.08, 0.57, [0xc8583a, 0x4a72a8, 0xd8b860][k], { ry: 0.4 - k * 0.3 }); f.lump(mats.dim, u - 0.42, 0.26, v, 0.14, 0.08, 0.2, 0xf0e8d8, { n: 6, rings: 1 }); } // three small beds
      });
      { const x = POL.x + 2.4, z = POL.z - 4.4; B.limb(mats.dim, V(x, 0, z), V(x, 2.2, z), 0.05, 0.04, C(0x9a7a4c), { n: 4 }); lampAt([x, 1.9, z + 0.16, 'rush']); }
    });
    zones.push({ place: 'place/pollard', test: (p) => Math.hypot(p.x - POL.x, p.z - POL.z) < R0 - 0.4 && p.y > y - 0.9 });
  }
  // the hill's foot: thorn scrub
  scatter('f', 7, (x, z, n) => { if (x < 86.5 && z < 5.5) return; /* the way to the red flag, and round by the fire */ if (n > 0.5 && Math.abs(z - CAUSE.z) > 4 && Math.hypot(x - cellX(11.2), z) > 8) bush(x, z, 1.1 + n * 0.5, 1.6 + n * 0.8, leafCol(0x74963a, x, z), { tile: n > 0.75 ? 'berry' : 'spray', solid: true }); }, 23);
  // the tithe oak: dead at the crown, one great limb held out over where Chatterjack's crew camps
  // (set north of the line from the granary's door to the tower, and of the line from the yard to the granary: the land shows both)
  const OAK = { x: cellX(11.4), z: cellZ(1.3) - 6.6 };
  {
    const { x, z } = OAK, y = height(x, z), bark = 0x5c5040;
    B.stem(mats.wood, x, y - 0.6, z, 1.3, 1.02, 9.6, C(0x86725a), { n: 9, flare: 0.75, solid: false, cap: true }); B.feelBox(x, y - 0.6, z, 2.2, 9.4, 2.2, 0.3);
    for (let k = 0; k < 6; k++) { const a = k * 1.05 + 0.5; B.limb(mats.wood, V(x + Math.cos(a) * 0.9, y + 1.1, z + Math.sin(a) * 0.9), V(x + Math.cos(a) * 2.6, height(x + Math.cos(a) * 2.6, z + Math.sin(a) * 2.6) - 0.15, z + Math.sin(a) * 2.6), 0.5, 0.12, tint(0x7c6850, k / 6), { n: 4 }); }
    for (let k = 0; k < 5; k++) B.feelBox(x + 0.16 * k, y + 6.2 + k * 0.08, z + 1.3 + k * 1.1, 1.5 - k * 0.13, 0.8 - k * 0.06, 1.3); // the limb, broken off short of the fire
    B.limb(mats.wood, V(x, y + 6.45, z + 0.4), V(x + 0.32, y + 6.62, z + 3.6), 0.66, 0.5, C(0x86725a), { n: 7 }); B.limb(mats.wood, V(x + 0.32, y + 6.62, z + 3.6), V(x + 0.7, y + 6.8, z + 6.3), 0.5, 0.34, C(0x7c6850), { n: 7, end: true });
    for (const [q, h, l] of [[2.8, 1.5, 0.9], [4.4, 1.2, -0.8]]) { const e = V(x + 0.3 + l, y + 7 + h, z + q + 0.4); B.limb(mats.wood, V(x + 0.3, y + 6.9, z + q), e, 0.14, 0.04, C(0x7c6850)); mass(e.x, e.y, e.z, 0.8, leafCol(0xa89a3c, e.x, e.z), { cards: 2, tile: 'sprig' }); }
    B.feelBox(x, y + 6.6, z, 4.6, 0.5, 4.6, 0.3); B.lump(mats.wood, x, y + 6.86, z, 2.5, -0.9, 2.5, C(0x8a765c), { n: 9, rings: 1, cut: 0, dark: 1, light: 0.55, jitter: 0.12 }); B.stem(mats.wood, x, y + 6.72, z, 2.45, 2.4, 0.38, C(0x9a866a), { n: 9, solid: false, cap: C(0xb09a78), dark: 0.9 }); // the burr where the limb leaves the trunk, broad enough to stand on
    for (let k = 0; k < 6; k++) branch(mats.wood, x, y + 8.6, z, k * 1.05 + 0.4, 3.4 + noise(k, 2) * 1.6, 3 + noise(k, 5) * 2, 0.36, C(0x6a604e));
    for (let k = 0; k < 7; k++) mass(x + Math.cos(k * 0.9) * 3.2, y + 10.9 + noise(k, 8) * 2, z + Math.sin(k * 0.9) * 3.2, 1.5, leafCol(0xa89a3c, x, z, k), { cards: 2, tile: 'sprig' });
    const fz = z - 2.6;
    hooks.push({ place: 'place/hill', name: 'the tithe oak', foot: V(x, height(x, fz), fz), hold: V(x, y + 8.4, z - 1.3), over: V(x, y + 7.6, fz + 0.4), top: V(x + 1.8, y + 7.15, z + 0.4), high: y + 5.6 });
    const cx = x + 0.4, cz = z + 7.4;
    campfire(cx, cz);
    bush(x - 3.4, z + 6.8, 1.15, 2.0, C(0xb8642c), { tile: 'berry', solid: true }); bush(x - 1.8, z + 3.8, 1.25, 2.1, C(0x9a8a34), { tile: 'berry', solid: true }); // and two thorns between their fire and the way round
    camps['place/hill'] = { x: cx, z: cz, back: Math.PI, drift: 0.9, walk: [[cx - 0.8, cz + 3.6], [cx + 6.2, cz + 3.0]] };
    // ricks on the strips: cover from the south, and from the east (the crew sits with its back to the bank and the oak). The middle one keeps west of the line from the top of
    // the bank to the foot of the granary's ramp: it stood square in front of it, and she went round behind the house looking (12-26)
    for (const [rx, rz] of [[x - 5.6, cz + 5.4], [x + 4.8, cz + 8.2], [x + 9.5, z + 1.5]]) rick(rx, rz, 1.12, 0xcaa04c);
  }
  { // Along the hill's edge over the Holloway, a rail. The Library's tower stands straight across from up there, and two of three ran at it and went over (12-26). It turns in at the
    // bank's corner and runs to the one gap, where the way down is, and there's a lamp on a post at each side of that, and a red rag.
    const X = GX1 + 1.05, bz = cellZ(3), top = (x, z) => [x, z > bz - 3.1 ? height(x, bz - 3.2) + 0.02 : height(x, z), z], line = (a, b) => { const q = []; for (let z = a; z > b + 0.4; z -= 2) q.push(top(X, z)); q.push(top(X, b)); return q; };
    railed([top(75.3, bz - 0.55), ...line(bz - 0.55, ARCH_R.z + ARCH_R.half + 0.5)]); railed(line(ARCH_R.z - ARCH_R.half - 0.5, LZ0 + 1));
    for (const x of [75.55, 80.45]) { const [, y, z] = top(x, bz - 0.75); lantern(x, z, y, 1.75); if (x < 78) rag(x, y + 1.4, z, 0, 1.2); }
    thorn(X + 1.1, -56.4, 1, { dir: 0.4 }); // a thorn behind it past the arch, bent inland: it's the west wind's side. (None this side of the arch: along there, under the rail, is the quiet way round behind the crew to the barn's rope.)
  }
  // Tithe Hill: a few old thorns on the strips
  // (and none on the line from the top of the bank to the granary's lit door: that's what she's come up to see)
  scatter('H', 12, (x, z, n) => { if (Math.abs((x - 79) * 0.73 + (z + 16) * 0.68) < 8 && x < 101) return; if (n > 0.6 && Math.hypot(x - GRAN.x, z - GRAN.z) > 12 && Math.abs(x - GRAN.x) > 12 && Math.hypot(x - OAK.x, z - OAK.z - 4) > 11) thorn(x, z, 1.1 + n * 0.4); }, 29);
  /** Ash, as it lies: blown into a long low drift with nothing to its edges, lying across the wind and hooked at the ends. (They were flat pale six-sided plates, and looked like paving.) */
  const ash = (x, z, L, w, { a = 0.9 + (noise(x, z) - 0.5) * 0.7, col = 0x9c948a, m = mats.grass } = {}) => {
    const n = 5, at = (k, o) => { const t = k / n * 2 - 1, wide = w * (1 - t * t) + 0.05, u = t * L * 0.5, v = o * wide + t * t * L * 0.22, X = x + Math.cos(a) * u - Math.sin(a) * v, Z = z + Math.sin(a) * u + Math.cos(a) * v; return [V(X, height(X, Z) + 0.03 + (o === 0 ? 0.13 * w * (1 - t * t) : 0), Z), soil(X, Z).lerp(C(col), o ? 0 : (1 - t * t * 0.9) * (0.72 + 0.28 * noise(X * 2, Z * 2)))]; };
    for (let k = 0; k < n; k++) for (const o of [-1, 0]) { const q = [at(k, o + 1), at(k + 1, o + 1), at(k + 1, o), at(k, o)]; B.quad(m, ...q.map((e) => e[0]), q.map((e) => e[1]), false, 3); }
  };
  // the Burning: stumps, embers, smoke going up
  scatter('B', 5.2, (x, z, n) => {
    if (Math.hypot(x - BURN.x, z - BURN.z) < 12 || Math.abs(z - CAUSE.z) < 3.4) return; const y = height(x, z);
    if ([[2, 0], [-2, 0], [0, 2], [0, -2]].some(([u, v]) => Math.abs(height(x + u, z + v) - y) > 1.1)) return; // not on the face of the rim: they hung out of it in the air
    if (n > 0.3) { const h = 1.2 + n * 3.4; B.stem(mats.wood, x, y - 0.3, z, 0.4 + n * 0.2, 0.08, h, tint(0x3a322e, n), { n: 5, flare: 0.6, lean: 0.5, dir: n * 50 }); if (n > 0.6) B.limb(mats.wood, V(x, y + h * 0.55, z), V(x + Math.cos(n * 40) * 1.2, y + h * 0.9, z + Math.sin(n * 40) * 1.2), 0.12, 0.03, C(0x332b28)); }
    if (n < 0.5) { for (let j = 0; j < 3; j++) { const u = x + 1 + Math.cos(j * 2.4 + x) * 0.22 * j, w = z + 1 + Math.sin(j * 2.4 + x) * 0.22 * j, r = 0.13 - j * 0.025; B.lump(mats.ember, u, height(u, w) + 0.02, w, r, r * 0.6, r, C((n < 0.25) === (j < 2) ? 0xff5a18 : 0xffa030), { n: 4, rings: 1, jitter: 0.3, dark: 0.6 }); } if (n < 0.4) ash(x - 0.6, z + 0.8, 1.3 + n * 2.4, 0.5 + noise(z, x) * 0.35); }
  }, 31);
  for (let k = 0; k < 7; k++) { // smoke: puffs rising and leaning with the wind, darkest low
    const x = cellX(15.5) + (noise(k, 4) - 0.5) * 14, z = cellZ(k * 1.2 + 0.3), y = height(x, z);
    for (let s = 0; s < 16; s++) {
      const n = noise(k * 7 + s, 3), w = 2.2 + s * 0.55 + n * 1.5;
      box(mats.smoke, x - s * 1.1 + (n - 0.5) * 2, y + 1.5 + s * 3.4, z + s * 0.4 + (noise(s, k) - 0.5) * 2, w, w * 0.8, w, C(0x2e2a28).lerp(C(0x77706a), s / 16), { solid: false, ry: n * 3 });
    }
  }
  // ------------------------------------------------------------ whose land it is
  // Each region is somebeast's home (design.md, "The peoples"), and each captain's ground has their things in it. What's
  // here is set dressing: what she can look at, take or read is finds.js's, and the fires are hearths.js's.

  // ---- the coppice: thick wood all round it, and one way in (way/mistwood/coppice needs knowing: path/mistwood)
  {
    const x0 = cellX(1), x1 = cellX(2), z0 = cellZ(3), z1 = cellZ(4), g0 = WOOD_GATE.z - WOOD_GATE.half - 0.9, g1 = WOOD_GATE.z + WOOD_GATE.half + 0.9, HOLLY = 0x3f7440;
    const wall = (ax, az, bx, bz) => seg(mats.leaf, ax, az, bx, bz, faceTop, 4.3, 2.3, HOLLY, { tile: 'sprig', thin: 1.6, jitter: 1.2 });
    wall(x0, z0, x1, z0); wall(x1, z1, x0, z1); wall(x0, z1, x0, z0); wall(x1, z0, x1, g0 - 0.6); wall(x1, g1 + 0.6, x1, z1);
    for (const z of [g0, g1]) wall(x1 + 2.6, z, x1 - 2.6, z);
    for (const [ax, az, bx, bz] of [[x0, z0, x1, z0], [x0, z1, x1, z1], [x0, z0, x0, z1], [x1, z0, x1, z1]]) for (let t = 0.06; t < 1; t += ax === bx ? 0.21 : 0.155) { // young trees standing in it, close as a fence
      const x = ax + (bx - ax) * t, z = az + (bz - az) * t; if (ax === x1 && Math.abs(z - WOOD_GATE.z) < 4.2) continue;
      const top = B.stem(mats.wood, x, height(x, z) - 0.3, z, 0.24, 0.14, 5.6 + noise(x, z) * 2, tint(0x5e5244, noise(z, x)), { n: 4, lean: 0.8, dir: x + z, solid: false });
      mass(top.x, top.y, top.z, 1.7, leafCol(0x4a8040, x, z), { cards: 1, n: 5, tile: 'sprig', seed: x + z });
    }
    gate('way/mistwood/coppice', 'thickwood', (G) => { // shut until she knows the path: the same wood, right across it
      for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
        const x = x1 + 1.9 - i * 1.25, z = WOOD_GATE.z - WOOD_GATE.half + 0.5 + j * 1.2 + (i % 2) * 0.4, n = noise(x * 1.7, z * 1.7);
        if (i % 3 === 0) bush(x, z, 1.15 + n * 0.3, 3.5 + n * 0.9, leafCol(HOLLY, x, z), { G, tile: 'sprig', cards: 3, solid: true });
        else if ((i + j) % 2) { const y = height(x, z), t = G.stem(mats.wood, x, y - 0.3, z, 0.24, 0.15, 5.2 + n * 1.6, tint(0x5e5244, n), { n: 4, lean: 0.6, dir: n * 40, solid: false }); G.lump(mats.leaf, t.x, t.y, t.z, 1.6, 1.3, 1.6, leafCol(0x4a8040, x, z), { n: 5, dark: 0.45 }); }
      }
    });
    // the marks, inside the gap where the wood hides them till then: hazel stakes with a knot of honeysuckle and a glow-worm on each
    const mark = (x, z, h = 1.5) => { const y = height(x, z); B.stem(mats.wood, x, y - 0.2, z, 0.06, 0.045, h + 0.2, C(0xc8a468), { n: 4, solid: false }); B.lump(mats.cloth, x, y + h - 0.12, z, 0.15, 0.13, 0.15, C(0xf0a838), { n: 5, rings: 1 }); B.limb(mats.cloth, V(x, y + h - 0.2, z), V(x + 0.16, y + h - 0.62, z + 0.06), 0.035, 0.015, C(0xf0a838)); B.lump(mats.ember, x, y + h + 0.07, z, 0.075, 0.1, 0.075, C(0xd8ff70), { n: 4, rings: 1, jitter: 0, dark: 0.9, light: 1 }); };
    for (const [x, z] of [[x1 + 1.3, g0 + 1.4], [x1 + 1.3, g1 - 1.4], [x1 - 1.8, g0 + 1.4], [x1 - 1.8, g1 - 1.4], [x1 - 5.2, 0.4], [x1 - 7.6, 4.0]]) mark(x, z);
    // the Sleepers' store: the oldest stool in the coppice, hollow, with a hatch in it and the nuts showing; and their lamps, hung in the hazels
    const f = frame(-164.6, 3.4, 1.25);
    f.stem(mats.wood, 0, -0.4, 0, 1.7, 1.25, 2.1, 0x7a6446, { n: 8, flare: 0.5, cap: C(0xb89a6c), solid: true });
    f.box(mats.wood, 0, 0.3, 1.24, 0.95, 1.05, 0.16, 0x3a2a1a); f.box(mats.wood, 0.72, 0.25, 1.5, 0.1, 1.1, 0.8, 0xb08a54, { ry: 0.5 });
    for (let k = 0; k < 9; k++) f.lump(mats.cloth, -0.3 + (k % 4) * 0.2, f.ground(0, 1.5) + 0.08 + (k > 5 ? 0.13 : 0), 1.42 + (k % 3) * 0.13, 0.11, 0.1, 0.11, [0xa85c26, 0xc88a3c, 0x8a4a20][k % 3], { n: 4, rings: 1, jitter: 0 });
    for (let k = 0; k < 5; k++) { const a = k * 1.25; f.limb(mats.wood, [Math.cos(a) * 1.0, 1.5, Math.sin(a) * 1.0], [Math.cos(a) * 1.9, 4.6 + k * 0.3, Math.sin(a) * 1.9], 0.1, 0.04, 0xa08458); }
    mass(-164.6, height(-164.6, 3.4) + 5.2, 3.4, 1.9, leafCol(0x8aac3e, -164.6, 3.4), { cards: 3 });
    for (const [x, z, h] of [[-154.6, 5.8, 2.3], [-151.4, -5.4, 2.5], [-160.6, -5.6, 2.2], [-162.6, 0.4, 2.6]]) { // a lamp of glow-worms on a cord between two rods
      const q = frame(x, z, x); for (const o of [-1.1, 1.1]) q.stem(mats.wood, o, -0.2, 0, 0.06, 0.04, h + 0.5, 0xa08458, { n: 4 });
      q.limb(mats.cloth, [-1.1, h + 0.2, 0], [0, h - 0.12, 0], 0.02, 0.02, 0xd8c890); q.limb(mats.cloth, [0, h - 0.12, 0], [1.1, h + 0.2, 0], 0.02, 0.02, 0xd8c890);
      q.lump(mats.ember, 0, h - 0.36, 0, 0.15, 0.2, 0.15, 0xe4ff7a, { n: 5, rings: 1, jitter: 0, dark: 0.85, light: 1 }); q.lump(mats.wood, 0, h - 0.14, 0, 0.17, 0.08, 0.17, 0x6a4c2c, { n: 5, rings: 1, jitter: 0 });
    }
  }

  // ---- the Long Hedge: the hedge folk's doors in its bank, and where the crews have been at it
  {
    const zf = (x) => 40.75 + noise(x * 0.4, 3) * 0.5, x0 = 16.6, x1 = 34, top = (x) => height(x, 41) + 2.0 + noise(x * 0.5, 8) * 0.7, n = 11, HOMES = [[19.4, 1.5, 1.0, 0xb8894c], [25.2, 1.75, 1.2, 0xc89850], [30.8, 1.35, 0.95, 0xa87c44]]; // their three doors: where along it, how high, how wide
    for (let k = 0; k < n; k++) { // the bank: bare earth in front, turf over it, running back under the hedge
      const a = x0 + (x1 - x0) * k / n, b = x0 + (x1 - x0) * (k + 1) / n, P = (x, w) => (w === 0 ? V(x, height(x, zf(x)) - 0.3, zf(x)) : w === 1 ? V(x, top(x) - 0.35, zf(x) + 0.35) : w === 2 ? V(x, top(x), zf(x) + 0.95) : V(x, top(x) - 0.1, 43.4));
      const e = (x) => C(0x9a7448).multiplyScalar(0.8 + 0.4 * noise(x, 2)), t = (x) => C(0x7ca040).multiplyScalar(0.85 + 0.3 * noise(x, 5));
      B.feel(P(b, 0), P(a, 0), P(a, 1), P(b, 1)); const cut = [a, b]; for (const [dx, , w] of HOMES) for (const q of [dx - w / 2, dx + w / 2]) if (q > a + 0.02 && q < b - 0.02) cut.push(q); cut.sort((p, q) => p - q);
      for (let j = 0; j < cut.length - 1; j++) { const p = cut[j], q = cut[j + 1], m = (p + q) / 2, H = HOMES.find(([dx, , w]) => Math.abs(m - dx) < w / 2), F0 = (x) => { const lo = P(x, 0), hi = P(x, 1); return H ? lo.lerp(hi, (height(H[0], zf(H[0]) - 0.2) + H[1] - lo.y) / (hi.y - lo.y)) : lo; }; B.quad(mats.grass, F0(q), F0(p), P(p, 1), P(q, 1), [e(q).multiplyScalar(H ? 0.9 : 0.6), e(p).multiplyScalar(H ? 0.9 : 0.6), e(p), e(q)], false, 2); }
      B.quad(mats.grass, P(b, 1), P(a, 1), P(a, 2), P(b, 2), [e(b), e(a), t(a), t(b)], true, 2); B.quad(mats.grass, P(b, 2), P(a, 2), P(a, 3), P(b, 3), [t(b), t(a), t(a), t(b)], true, 2);
      if (k === 0 || k === n - 1) { const x = k ? b : a, q = [P(x, 0), P(x, 1), P(x, 2), P(x, 3), V(x, height(x, 43.4) - 0.3, 43.4)]; for (let i = 1; i < 4; i++) B.tri(mats.grass, q[0], ...(k ? [q[i + 1], q[i]] : [q[i], q[i + 1]]), e(x), true, 2); }
      sprig((a + b) / 2, top(a) - 0.75, zf(a) + 0.42, -Math.PI / 2, 1.9, 1.1, k % 3 ? 'grass' : 'fern', leafCol(0x8ab84a, a, 3), 0.5);
    }
    for (const [x, z, r, h, c] of [[15.6, 41.2, 1.5, 2.1, 0x9ab03c], [15.9, 42.9, 1.7, 2.6, 0xc89038], [35.1, 41.3, 1.5, 2.2, 0xb8642c], [34.8, 43, 1.7, 2.7, 0x8aa83c]]) bush(x, z, r, h, C(c), { solid: true, keep: true });
    const arch = (h, w, m = 7) => Array.from({ length: m + 3 }, (_, i) => (i === 0 ? [-w / 2, 0] : i === m + 2 ? [w / 2, 0] : [-Math.cos(((i - 1) / m) * Math.PI) * w / 2, h - w / 2 + Math.sin(((i - 1) / m) * Math.PI) * w / 2]));
    /** What's behind a door in the bank: their front room, with a fire in it, and a half-door shut across it to keep the little ones in. */
    const home = (f, x, h, w, y, A) => {
      const W = w / 2 + 0.6, H = h + 0.14, D = -1.95, N0 = -0.62, lamps = [[...f.P(-W * 0.35, y + 0.55, D + 0.35).toArray(), 'rush', 3.6], [...f.P(W * 0.6, y + 1.0, D + 0.5).toArray(), 'rush', 2.4]], earth = 0xb08450;
      for (let i = 1; i < A.length - 1; i++) { const [a, b] = [A[i], A[i + 1]], s = a[0] + b[0] < 0 ? -1 : 1; if (a[1] > h * 0.2 && b[1] > h * 0.2) f.quad(mats.grass, [s * w / 2, y + h, 0.02], [s * w / 2, y + h, 0.02], [b[0], y + b[1], 0.05], [a[0], y + a[1], 0.05], C(0x7a5a38), { both: true }); }
      lampLit(lamps, 0.34, () => {
        for (let i = 0; i < A.length - 1; i++) f.quad(mats.lit, [A[i + 1][0], y + A[i + 1][1], 0.05], [A[i][0], y + A[i][1], 0.05], [A[i][0], y + A[i][1], N0], [A[i + 1][0], y + A[i + 1][1], N0], 0x9a7444, { both: true });
        for (const s of [-1, 1]) f.quad(mats.lit, [s * W, y, N0], [s * W, y, D], [s * W, y + H, D], [s * W, y + H, N0], earth, { both: true }); f.quad(mats.lit, [-W, y, D], [W, y, D], [W, y + H, D], [-W, y + H, D], earth, { both: true }); f.quad(mats.lit, [-W, y + H, N0], [W, y + H, N0], [W, y + H, D], [-W, y + H, D], 0x8a6840, { both: true }); f.quad(mats.lit, [-W, y + 0.01, N0], [W, y + 0.01, N0], [W, y + 0.01, D], [-W, y + 0.01, D], 0xc09a62); f.quad(mats.lit, [-w / 2, y + 0.01, 0.05], [w / 2, y + 0.01, 0.05], [w / 2, y + 0.01, N0], [-w / 2, y + 0.01, N0], 0xc09a62);
        f.drum(mats.dim, 0.05, y + 0.02, -1.15, 0.42, 0.02, 0xb84a34, { n: 9 }); f.box(mats.dim, -W * 0.35, y, D + 0.12, 0.62, 0.66, 0.2, 0xa8a08c); f.box(mats.dim, -W * 0.35, y + 0.66, D + 0.13, 0.76, 0.07, 0.26, 0xc8c0a8); f.box(mats.lit, W * 0.55, y + 0.62, D + 0.12, 0.6, 0.05, 0.2, 0xd8b070); for (let k = 0; k < 3; k++) f.lump(mats.dim, W * 0.55 - 0.18 + k * 0.18, y + 0.72, D + 0.12, 0.065, 0.07, 0.065, [0x5a8ac0, 0xe8dcc0, 0xc85a34][k], { n: 5, rings: 1, jitter: 0 });
        f.drum(mats.lit, W * 0.4, y + 0.02, D + 0.55, 0.15, 0.27, 0xb88a4e, { n: 6 }); f.lump(mats.dim, -0.02 - W * 0.62, y + 0.16, -1.1, 0.2, 0.16, 0.18, 0x6a9a5a, { n: 6, rings: 1 });
        for (let k = 0; k < 4; k++) f.box(mats.lit, -w / 2 + (k + 0.5) * w / 4, y + 0.02, -0.14, w / 4 - 0.02, 0.56 + (k % 2) * 0.02, 0.05, k % 2 ? 0xd0a05c : 0xb8864a); f.box(mats.lit, 0, y + 0.46, -0.08, w, 0.07, 0.05, 0x8a6236); f.box(mats.lit, 0, y + 0.12, -0.08, w, 0.07, 0.05, 0x8a6236);
      });
      f.box(mats.ember, -W * 0.35, y + 0.03, D + 0.23, 0.36, 0.42, 0.01, 0x1c0c06); for (let k = 0; k < 3; k++) f.lump(mats.ember, -W * 0.35 - 0.1 + k * 0.1, y + 0.1 + (k % 2) * 0.05, D + 0.26, 0.09, 0.13 + (k % 2) * 0.06, 0.03, [0xff8a2c, 0xffc860, 0xff9a38][k], { n: 4, rings: 1, jitter: 0, dark: 0.9 });
      f.lump(mats.ember, W * 0.6, y + 0.95, D + 0.12, 0.04, 0.08, 0.04, 0xffe08a, { n: 4, rings: 1, jitter: 0 });
    };
    const door = (x, h, w, hue) => { // plaited hawthorn, round at the top
      const f = frame(x, zf(x) - 0.08, Math.PI), A = arch(h, w), O = arch(h + 0.12, w + 0.24), y = f.ground(0, 0.2);
      const L = arch(h * 0.97, w * 0.94); home(f, x, h, w, y, A); B.tri(mats.wood, f.P(0, y + h * 0.45, 0.1), f.P(L[0][0], y + 0.03, 0.1), f.P(L[L.length - 1][0], y + 0.03, 0.1), C(hue).multiplyScalar(0.72), false, 0.8);
      for (let i = 0; i < A.length - 1; i++) { B.tri(mats.wood, f.P(0, y + h * 0.45, 0.1), f.P(L[i + 1][0], y + 0.03 + L[i + 1][1], 0.1), f.P(L[i][0], y + 0.03 + L[i][1], 0.1), C(hue).multiplyScalar(0.72), false, 0.8); const [a, b] = [A[i], A[i + 1]], [p, q] = [L[i], L[i + 1]].map((v) => [v[0] * 0.98, v[1] * 0.98 + 0.03]); f.quad(mats.ember, [a[0], y + a[1], 0.085], [b[0], y + b[1], 0.085], [q[0], y + q[1], 0.085], [p[0], y + p[1], 0.085], 0xffc25a, { both: true }); f.limb(mats.wood, [O[i][0], y + O[i][1], 0.12], [O[i + 1][0], y + O[i + 1][1], 0.12], 0.11, 0.11, 0x8a6436); }
      for (let k = 0; k < 5; k++) { const u = -w / 2 + (k + 0.5) * w / 5, lim = h - w / 2 + Math.sqrt(Math.max(0, w * w / 4 - u * u)); f.limb(mats.wood, [u, y + 0.03, 0.14 + (k % 2) * 0.05], [u + 0.03, y + lim - 0.05, 0.14 + (k % 2) * 0.05], 0.055, 0.05, k % 2 ? 0xe0ba78 : 0xc89a58); }
      for (let k = 0; k < 6; k++) { const v = 0.12 + k * (h - 0.3) / 5.6, lim = v < h - w / 2 ? w / 2 : Math.sqrt(Math.max(0.01, w * w / 4 - (v - h + w / 2) ** 2)); f.limb(mats.wood, [-lim, y + v, 0.17 - (k % 2) * 0.05], [lim, y + v + 0.04, 0.12 + (k % 2) * 0.05], 0.05, 0.05, k % 2 ? 0xd0a460 : 0xeac888); }
      f.box(mats.flag, 0, y - 0.1, 0.55, w + 0.3, 0.16, 0.7, 0xc8c0a4); f.lump(mats.wood, w * 0.33, y + h * 0.45, 0.24, 0.05, 0.05, 0.05, 0xf8c060, { n: 4, rings: 1 });
      for (const o of [-1, 1]) f.card(o * (w / 2 + 0.25), y + h - 0.45, 0.2, 1.3, 0.9, 'sprig', leafCol(0x8ab84a, x, o), { lean: 0.5 });
      rushlight(f, w / 2 + 0.55, 0.5, 1.15);
    };
    const window2 = (x, v, r) => { const f = frame(x, zf(x) - 0.02 + v * 0.12, Math.PI), y = f.ground(0, 0) + v; for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2, b = (i + 1) / 8 * Math.PI * 2; B.tri(mats.ember, f.P(0, y, 0.06), f.P(Math.cos(a) * r, y + Math.sin(a) * r, 0.06), f.P(Math.cos(b) * r, y + Math.sin(b) * r, 0.06), C(0xffc24a), false); f.limb(mats.wood, [Math.cos(a) * r, y + Math.sin(a) * r, 0.09], [Math.cos(b) * r, y + Math.sin(b) * r, 0.09], 0.06, 0.06, 0x7a5630); } f.limb(mats.wood, [-r, y, 0.1], [r, y, 0.1], 0.03, 0.03, 0x7a5630); f.limb(mats.wood, [0, y - r, 0.1], [0, y + r, 0.1], 0.03, 0.03, 0x7a5630); };
    turns((t) => !t.burnt('place/hedge'), () => { for (const q of HOMES) door(...q); window2(21.6, 1.15, 0.3); window2(23.1, 1.4, 0.24); window2(27.6, 1.3, 0.32); window2(33, 1.1, 0.24); });
    for (const x of [22.4, 29.2]) { const y = top(x); B.stem(mats.cloth, x, y - 0.2, zf(x) + 1.3, 0.2, 0.15, 0.95, C(0xc8643a), { n: 6, cap: C(0x2a1a12), solid: false }); } // clay chimneys
    turns((t) => !t.burnt('place/hedge'), () => {
      { // a line of smocks, green on the north side of the way
        const f = frame(20.6, 31.4, 0), y = 2.15; for (const o of [-3.1, 3.1]) { f.stem(mats.wood, o, -0.3, 0, 0.09, 0.07, 2.7, 0x9a7a4c, { n: 5, solid: true }); }
        f.limb(mats.cloth, [-3.1, y + 0.2, 0], [0, y, 0], 0.02, 0.02, 0xd8c890); f.limb(mats.cloth, [0, y, 0], [3.1, y + 0.2, 0], 0.02, 0.02, 0xd8c890);
        [[-2.2, 0x4aa83c, 1], [-0.75, 0xf0e8d0, 0.8], [0.6, 0x3c9a4a, 1.05], [2.0, 0x68b838, 0.75]].forEach(([u, c, s]) => { const h = y + 0.06; f.cloth([u - 0.34 * s, h, 0], [u + 0.34 * s, h, 0], 1.0 * s, c); f.cloth([u - 0.66 * s, h - 0.05, 0.02], [u - 0.34 * s, h, 0.02], 0.34 * s, c); f.cloth([u + 0.34 * s, h, 0.02], [u + 0.66 * s, h - 0.05, 0.02], 0.34 * s, c); f.box(mats.cloth, u, h - 0.3 * s, 0.08, 0.5 * s, 0.09, 0.03, 0xf4e8b0); });
      }
      { // a bed of greens, a basket of haws, a heap of nettle stems and the hanks plaited from them
        const f = frame(28.4, 38.9, Math.PI); for (let k = 0; k < 8; k++) f.lump(mats.leaf, -1.9 + (k % 4) * 0.62, f.ground(0, 0) + 0.12, -0.35 + (k > 3 ? 0.6 : 0), 0.24, 0.2, 0.24, k % 3 ? 0x8ac84a : 0x6a9a6a, { n: 5, rings: 1, jitter: 0.3 });
        basket(f, 1.5, 0.1, 0.9, 0xd83a2a); basket(f, 2.2, 0.5, 0.7, 0x4a3a7a);
        const q = frame(17, 38.6, 2.4); for (let k = 0; k < 7; k++) q.limb(mats.cloth, [-0.9, 0.08 + (k % 3) * 0.1, -0.3 + k * 0.09], [0.9, 0.1 + (k % 2) * 0.12, -0.35 + k * 0.11], 0.05, 0.03, k % 2 ? 0x8aa84a : 0xb8b05a);
      }
    });
    // Burnt: "That was our door." Three black holes in a bank, what's left of the plaiting on their own flagstones; and by and by the next one, begun
    turns((t) => t.burnt('place/hedge'), () => {
      for (const [x, h, w] of HOMES) {
        const f = frame(x, zf(x) - 0.08, Math.PI), A = arch(h, w), O = arch(h + 0.12, w + 0.24), y = f.ground(0, 0.2), k0 = Math.round(x);
        for (let i = 0; i < A.length - 1; i++) { f.quad(mats.cloth, [0, y + h * 0.4, -0.5], [0, y + h * 0.4, -0.5], [A[i + 1][0] * 1.15, y + A[i + 1][1] * 1.06, -0.02], [A[i][0] * 1.15, y + A[i][1] * 1.06, -0.02], 0x0e0a08, { both: true }); f.limb(mats.cloth, [O[i][0], y + O[i][1], 0.1], [O[i + 1][0], y + O[i + 1][1], 0.1], 0.1, 0.08 + 0.05 * noise(i, k0), 0x241c18); }
        f.quad(mats.cloth, [-w * 0.6, y - 0.06, -0.02], [w * 0.6, y - 0.06, -0.02], [0, y + h * 0.4, -0.5], [0, y + h * 0.4, -0.5], 0x0e0a08, { both: true });
        f.box(mats.flag, 0, y - 0.1, 0.55, w + 0.3, 0.16, 0.7, 0x5a5650); for (let i = 0; i < 7; i++) f.limb(mats.cloth, [-0.5 + i * 0.15, y + 0.1, 0.35 + (i % 2) * 0.1], [-0.42 + i * 0.17, y + 0.12 + (i % 3) * 0.04, 0.85 + (i % 3) * 0.12], 0.035, 0.02, i % 3 ? 0x2a211c : 0x6a5038, { n: 4 });
      }
      { const [x] = HOMES[0], f = frame(x, zf(x) - 0.08, Math.PI); f.lump(mats.cloth, 0.55, f.ground(0, 0.2) + 0.12, 0.95, 0.09, 0.05, 0.13, 0xf8c060, { n: 6, rings: 1, jitter: 0 }); } // the good latch
      const f = frame(20.6, 31.4, 0), y = 2.15; for (const o of [-3.1, 3.1]) f.stem(mats.cloth, o, -0.3, 0, 0.09, 0.05, o < 0 ? 2.7 : 1.5, 0x2c2420, { n: 5, solid: true }); f.limb(mats.cloth, [-3.1, y + 0.2, 0], [-1.6, 0.06, 0.2], 0.02, 0.015, 0x5a5044, { n: 3 }); // the line's down
      f.cloth([-3.0, 1.9, 0.12], [-2.5, 1.95, 0.12], 0.9, 0x6a8a5a); f.quad(mats.cloth, [-3.04, 0.78, 0.26], [-2.52, 0.95, 0.26], [-2.46, 1.2, 0.24], [-3.02, 1.16, 0.24], 0x241c18, { both: true });
      for (let k = 0; k < 9; k++) { const p = V(17.6 + k * 1.9, 0, 37.4 + noise(k, 5) * 2.4); B.lump(mats.cloth, p.x, height(p.x, p.z), p.z, 0.3 + noise(k, 1) * 0.4, 0.05, 0.3, C(0x5c564e), { n: 6, rings: 1, cut: 0, jitter: 0.3 }); } // ash
    });
    turns((t) => t.burnt('place/hedge') && (t.rung || t.ago('place/hedge') > 1), () => { const [x, h, w] = HOMES[1], f = frame(x + 1.25, zf(x) - 0.62, Math.PI + 0.12), y = f.ground(0, 0) + 0.02; // "We'll make another. It's only plaiting."
      for (let k = 0; k < 6; k++) { const u = -w / 2 + (k + 0.5) * w / 6; f.limb(mats.cloth, [u, y, 0.3], [u + 0.02, y + h * (0.8 + (k % 2) * 0.12), -0.02], 0.045, 0.035, k % 2 ? 0xd8c080 : 0xb8c468, { n: 4 }); } for (let k = 0; k < 6; k++) f.limb(mats.cloth, [-w / 2, y + 0.1 + k * 0.12, 0.3 - k * 0.024 + (k % 2) * 0.05], [w / 2 + (k === 5 ? 0.6 : 0.06), y + 0.13 + k * 0.12, 0.33 - k * 0.024 - (k % 2) * 0.05], 0.045, 0.03, k % 2 ? 0xc8d070 : 0xe0c888, { n: 4 });
      for (let k = 0; k < 7; k++) f.limb(mats.cloth, [w * 0.7 + (k % 3) * 0.08, y + 0.05 + (k >> 2) * 0.08, -0.2], [w * 0.7 + 0.1 + (k % 4) * 0.1, y + 0.07 + (k >> 2) * 0.08, 1.2], 0.03, 0.02, k % 2 ? 0xb8c468 : 0xd8c080, { n: 3 });
    });
    // the oaks: standards left to grow when the hedge was laid, at no measure
    for (const [x, z, s] of [[11.4, 31.2, 1.35], [26.8, 30.4, 1.05], [39.6, 39.8, 1.2], [-41, 32.6, 1.15], [-67.6, 39.4, 1.3], [-99, 32.4, 1.1], [-127, 39.2, 1.25], [-176, 33, 1.2], [84, 39.4, 1.25], [121, 32.4, 1.15], [157, 39.4, 1.2]]) oak(x, z, s, { col: 0x9ab03c });
    // grubbed: stumps, torn roots in a heap to burn, raw earth, and Tally's cord already pegged across it
    for (const [x, z, r] of [[41, 30.2, 0.5], [47.2, 32.6, 0.44], [39.2, 33.6, 0.36], [46.4, 38.8, 0.5]]) { const y = height(x, z); B.stem(mats.wood, x, y - 0.3, z, r * 1.1, r, 0.8 + r * 0.4, C(0x7a5c3a), { n: 7, flare: 0.8, cap: C(0xf4dca4), turn: x }); for (let k = 0; k < 3; k++) { const a = k * 2.1 + x; B.limb(mats.wood, V(x + Math.cos(a) * r, y + 0.25, z + Math.sin(a) * r), V(x + Math.cos(a) * r * 2.8, y - 0.05, z + Math.sin(a) * r * 2.8), r * 0.34, 0.06, C(0x6a4a2c)); } }
    { const f = frame(41.6, 41.3, 0.3); for (let k = 0; k < 14; k++) { const a = k * 2.4, r = 0.9 * noise(k, 6); f.limb(mats.wood, [Math.cos(a) * 1.3, 0.05 + (k % 4) * 0.3, Math.sin(a) * 0.9], [-Math.cos(a) * 1.1 + r, 0.5 + (k % 5) * 0.32, -Math.sin(a) * 0.8], 0.1, 0.03, k % 3 ? 0x7a5a3a : 0x5e4630); } f.feel(0, -0.2, 0, 2, 1.4, 1.4); }
    // counted: a gold tag on a stake, every so far along the hedge's faces
    for (const [a, b, z] of [[-118, -50, cellZ(5) - 0.9], [-118, -50, cellZ(6) + 1.0], [74, 94, cellZ(6) + 1.0]]) for (let x = a, k = 0; x < b; x += 9.5, k++) { const y = height(x, z); B.stem(mats.wood, x, y - 0.2, z, 0.05, 0.045, 1.35, C(0xe0c896), { n: 4, solid: false }); B.box(mats.cloth, x, y + 0.86, z, 0.34, 0.26, 0.09, C(0xf0bc30), { solid: false }); for (let j = 0; j < 1 + (k % 4); j++) B.box(mats.cloth, x - 0.1 + j * 0.065, y + 0.9, z, 0.022, 0.17, 0.11, C(0x4a2c14), { solid: false }); }
  }

  // ---- the North Fields: the hares' ground
  {
    // the dew pond: a dish puddled in chalk, with the sky in it
    const D = DEW, m = 14; for (let k = 0; k < m; k++) {
      const a = k / m * Math.PI * 2, b = (k + 1) / m * Math.PI * 2, P = (r, t, w) => { const x = D.x + Math.cos(t) * r, z = D.z + Math.sin(t) * r; return V(x, w ?? height(x, z) + 0.05, z); };
      B.quad(mats.water, P(0.01, a, D.y), P(0.01, b, D.y), P(2.9, b, D.y), P(2.9, a, D.y), C(0x7ea6b8), false, 3);
      const q = 0.5 + noise(k, 3) * 0.5; B.quad(mats.grass, P(2.6, a), P(2.6, b), P(4.0 + q * 0.4, b), P(4.0 + q * 0.4, a), [C(0xd8d2b8), C(0xd8d2b8), C(0xf0ecda), C(0xf0ecda)], false, 3);
    }
    for (const [a, r] of [[0.7, 4.9], [2.2, 4.7], [3.6, 5.1], [5.3, 4.8]]) tuft(D.x + Math.cos(a) * r, D.z + Math.sin(a) * r, 1.8, 1.0, 'flower', C(0xe0e8b0), { cross: true });
    // forms: a hollow the length of a hare pressed in the long grass, the grass still standing round it
    const form = (x, z, a, s = 1) => {
      const c = Math.cos(a), n = Math.sin(a), P = (t, r, up) => { const u = Math.cos(t) * r * 0.62, v = Math.sin(t) * r * 1.05, X = x + u * c + v * n, Z = z - u * n + v * c; return V(X, height(X, Z) + up, Z); };
      for (let k = 0; k < 10; k++) { const t = k / 10 * Math.PI * 2, t2 = (k + 1) / 10 * Math.PI * 2, deep = C(0x4e4020), bed = C(0xa08a44), lip = C(0xd8c878); // dark where she lay, straw at the lip
        B.tri(mats.grass, P(0, 0, 0.035), P(t2, 0.62 * s, 0.05), P(t, 0.62 * s, 0.05), [deep, bed, bed], false, 1.4); B.quad(mats.grass, P(t, 0.62 * s, 0.05), P(t2, 0.62 * s, 0.05), P(t2, 1.05 * s, 0.16), P(t, 1.05 * s, 0.16), [bed, bed, lip, lip], false, 1.4); }
      for (let k = 0; k < 11; k++) { const t = -Math.PI / 2 + 0.45 + k / 10 * (Math.PI * 2 - 0.9), u = Math.cos(t) * 0.78 * s, v = Math.sin(t) * 1.22 * s, gx = x + u * c + v * n, gz = z - u * n + v * c; B.card(F, gx, height(gx, gz) - 0.05, gz, 1.0 * s, 0.85 * s + 0.35 * noise(k, x), TILES.grass, C(k % 2 ? 0xd8d070 : 0xb0bc54), { ry: Math.atan2(gx - x, gz - z), lean: 0.4, foot: 0.7 }); }
    };
    for (const [x, z, a, s] of [[-83, 13, 0.3, 1], [-80.6, 14.6, -0.5, 0.95], [-85.6, 14.4, 1.1, 1.05], [-84.4, 17.2, 0, 0.9], [-92.6, 5.4, 0.8, 1], [-103.4, -9.4, 0.4, 1]]) form(x, z, a, s);
    scatter('F', 3, (x, z, n, k) => { if (n > 0.3 && trackAt(x, z) < 0.2 && Math.hypot(x - D.x, z - D.z) > 4.4) { const lush = Math.hypot(x + 84, z - 14) < 7; tuft(x, z, 1.5 + n * 0.7, (lush ? 1.1 : 0.6) + n * 0.4, n > 0.86 ? 'flower' : 'grass', leafCol(Math.floor(z / 6) % 2 ? 0xb0c858 : 0xe0cc74, x, z), { cross: lush }); } }, 37);
    // the post: ribbons on a stake, wherever a runner hands on to the next; and grass stems plaited to say something
    for (const [x, z, a] of [[-63.4, -4.4, 0.4], [-88.4, -3.8, 1], [-95.4, -23.6, 2], [-71.6, 21, 0.2], [-110.6, 4.4, 1.4]]) {
      const f = frame(x, z, a); f.stem(mats.wood, 0, -0.3, 0, 0.07, 0.05, 2.5, 0xd8bc88, { n: 5 });
      [0xe03a34, 0x2f86d8, 0xf4f0e4, 0xf0c030].forEach((c, k) => { if (noise(x, k) > 0.25) f.cloth([0.05, 2.1 - k * 0.2, 0], [0.75 + noise(k, z) * 0.35, 1.95 - k * 0.26, 0.1], 0.13, c, { full: 0.05 }); });
      f.limb(mats.cloth, [-0.3, 0, 0.3], [-0.24, 0.85, 0.3], 0.06, 0.03, 0xc8c05a); f.card(-0.24, 0.7, 0.3, 0.6, 0.5, 'grass', 0xd8d070);
    }
    // the strips that were reaped: corn stooked in threes, one stook with Tally's post by it and one already gone
    for (const [x, z, a] of [[-58, 13.6, 0], [-64.6, 17.8, 1], [-55.6, 21, 2], [-108, 15.6, 1], [-113, 20.6, 0.4], [-60, -12.4, 0.2], [-56.4, -19, 1.2]]) { const f = frame(x, z, a); for (let k = 0; k < 5; k++) { const u = (k - 2) * 0.42, v = k % 2 ? 0.25 : -0.2; f.stem(mats.grass, u, f.ground(u, v) - 0.05, v, 0.3, 0.13, 0.85, k % 2 ? 0xe8bc50 : 0xd8a840, { n: 5, tex: 0.6 }); f.stem(mats.grass, u, f.ground(u, v) + 0.8, v, 0.13, 0.34, 0.42, 0xf4d068, { n: 5, tex: 0.6, cap: C(0xf8dc80) }); } }
  }

  { // off the path, under the chalk: a great stone set up on its end with a hole worn through it at the height of a mouse, hung with the hares' ribbons.
    const x = -75.6, z = -20.4, f = frame(x, z, Math.atan2(12 - x, 0 - z)), g = f.ground(0, 0), N3 = 10, hy = 1.35, rim = (k, r = 1) => { const a = k / N3 * Math.PI * 2; return [Math.sin(a) * 0.62 * r, g + hy + Math.cos(a) * 0.68 * r]; };
    const OUT = [[0.15, 5.6], [0.85, 4.9], [1.2, 3.4], [1.35, 1.9], [1.45, 0.4], [0.6, -0.5], [-0.7, -0.5], [-1.5, 0.3], [-1.3, 2.0], [-0.95, 3.9]].map(([u, y]) => [u, g + y]), D = (y) => 0.52 - 0.05 * (y - g), pale = (u, y) => tint(0xeae6d4, noise(u * 3, y), 0.14).multiplyScalar(0.72 + 0.28 * sm((y - g + 0.3) / 2.2));
    for (let k = 0; k < N3; k++) { const n = (k + 1) % N3, a = OUT[k], b = OUT[n], c = rim(k), d = rim(k + 1), P = ([u, y], o) => [u, y, o * D(y)];
      for (const o of [1, -1]) { const q = [P(a, o), P(b, o), P(d, o), P(c, o)], K = [pale(...a), pale(...b), pale(...d), pale(...c)]; if (o > 0) { q.reverse(); K.reverse(); } B.quad(ROCK, ...q.map((v) => f.P(...v)), K, false, 2); }
      B.quad(ROCK, f.P(...P(a, 1)), f.P(...P(b, 1)), f.P(...P(b, -1)), f.P(...P(a, -1)), [pale(...a), pale(...b), pale(...b), pale(...a)].map((q) => q.multiplyScalar(0.8)), false, 2); B.quad(ROCK, f.P(...P(d, 1)), f.P(...P(c, 1)), f.P(...P(c, -1)), f.P(...P(d, -1)), C(0xb4ae98), false, 1.4); }
    f.feel(0, g - 0.4, 0, 2.6, 5.4, 0.9); worn(x, z, 2.6, { col: 0xd8cc94 });
    for (const [u, y, c, l] of [[-1.1, 3.0, 0x3f7fd8, 1.0], [-1.18, 2.7, 0xf0c038, 0.8], [1.22, 3.3, 0xf4efe0, 0.9], [1.25, 3.0, 0xd8402a, 1.1]]) for (const o of [1, -1]) f.cloth([u, g + y, o * 0.42], [u + Math.sign(u) * 0.12, g + y - l, o * 0.62], 0.15, c); f.limb(mats.cloth, [-1.22, g + 2.95, 0.42], [1.3, g + 3.2, 0.42], 0.05, 0.05, 0xe0c480, { n: 4 }); f.limb(mats.cloth, [-1.22, g + 2.95, -0.42], [1.3, g + 3.2, -0.42], 0.05, 0.05, 0xe0c480, { n: 4 });
    for (const [u, v, r] of [[-1.9, 0.9, 0.4], [1.8, 1.3, 0.3], [2.3, -0.9, 0.46]]) f.lump(ROCK, u, f.ground(u, v) - 0.05, v, r, r * 0.6, r * 0.8, 0xd4cfb8, { n: 6, rings: 1, cut: 0 });
  }
  { // The Holloway's floor. The leaves of both banks come down here and stay: two long drifts against the foot of them, deep enough to lose something in, and somebeast has. (The rats came by with
    // pans from every kitchen up there, on their way to the Culvert.)
    const F_ = -LANE, HUE = [0x86583a, 0x94683c, 0x74482e, 0xc87830, 0xe0a840, 0xb05a2c], drift = (x, z, a, L, w, h) => { const f = frame(x, z, a, F_);
      for (let k = 0; k < 5; k++) { const u = (k - 2) * L * 0.2, q = 1 - ((k - 2) / 2.7) ** 2; f.lump(mats.grass, u, -0.12, (noise(k, x) - 0.5) * 0.5, L * 0.19, h * q, w * (0.62 + 0.38 * q), HUE[k % 3], { n: 8, rings: 2, cut: 0, jitter: 0.22, dark: 0.7, seed: k + x, tex: 1.4 }); }
      for (let k = 0; k < 90; k++) { const t = k * 2.4, r = Math.sqrt((k + 0.5) / 90), u = Math.cos(t) * r * L * 0.62, v = Math.sin(t) * r * w * 1.35, e = 1 - (u / (L * 0.5)) ** 2 - (v / w) ** 2, y = Math.max(0.03, h * 0.86 * Math.max(0, e) + 0.03), s = 0.13 + 0.09 * noise(k, z), b = noise(k, 3) * 6; f.quad(mats.cloth, [u - Math.cos(b) * s, y, v - Math.sin(b) * s], [u + Math.sin(b) * s * 0.6, y + 0.05, v - Math.cos(b) * s * 0.6], [u + Math.cos(b) * s, y + 0.03, v + Math.sin(b) * s], [u - Math.sin(b) * s * 0.6, y + 0.07, v + Math.cos(b) * s * 0.6], HUE[3 + k % 3], { both: true }); } return f; };
    drift(67.2, -24.5, 1.45, 6.4, 1.7, 0.8); const f = drift(66.6, 41.4, 1.75, 7.2, 1.9, 0.95);
    f.drum(mats.cloth, 0.5, 0.72, 0.75, 0.42, 0.26, 0xe08a48, { n: 9, r1: 0.46, rx: 0.9 }); f.limb(mats.cloth, [0.2, 0.86, 1.0], [-0.55, 1.2, 1.35], 0.05, 0.04, 0x6a4a34, { n: 4 }); // a copper pan
    f.lump(mats.ember, 0.62, 1.02, 0.98, 0.075, 0.075, 0.075, 0xfff0c0, { n: 4, rings: 1, jitter: 0, dark: 1 }); for (const [a, b] of [[0.34, 0], [0, 0.34]]) f.quad(mats.ember, [0.62 - a, 1.02 - b, 1.02], [0.62 + b * 0.1, 1.02 - a * 0.1, 1.02], [0.62 + a, 1.02 + b, 1.02], [0.62 - b * 0.1, 1.02 + a * 0.1, 1.02], 0xffe8b0, { both: true }); // and what light there is, in it
  }
  { // the posterns: a door each side of the east gate, and the way down to the Holloway (library.js). Nobeast has swept them: fern in the corners, ivy over the head, last year's leaves blown in at the sill
    for (const o of [-1, 1]) for (const [x, z, w, h, t] of [[X1 - 1.5, -1.75, 1.5, 1.2, 'fern'], [X1 - 1.9, -2.6, 1.3, 0.9, 'fern'], [X1 - 1.5, 1.85, 1.4, 1.1, 'fern'], [X1 - 2.2, 2.7, 1.2, 0.8, 'fern'], [X1 - 1.3, -3.4, 1.1, 0.8, 'fern']]) tuft(x, o * 21 + z, w, h, t, leafCol(0x74a040, x, z), { cross: true });
    for (const o of [-1, 1]) for (let k = 0; k < 26; k++) { const x = X1 - 0.2 - noise(k, o) * 4.2, z = o * 21 + (noise(o, k * 1.7) - 0.5) * (2 + (X1 - x) * 0.7), b = k * 1.9, s = 0.13 + 0.07 * noise(k, 9), y = Math.max(0, height(x, z)) + 0.07; B.quad(mats.cloth, V(x - Math.sin(b) * s * 0.6, y + 0.04, z + Math.cos(b) * s * 0.6), V(x + Math.cos(b) * s, y, z + Math.sin(b) * s), V(x + Math.sin(b) * s * 0.6, y + 0.03, z - Math.cos(b) * s * 0.6), V(x - Math.cos(b) * s, y, z - Math.sin(b) * s), C([0xb8602a, 0xd08a30, 0x9a4a24][k % 3]), false, 1); }
  }

  // ---- Lammas Field: hay, bees, apples
  for (const [x, z, s] of [[cellX(1.4), cellZ(6.3), 1], [cellX(3.2), cellZ(6.6), 1.05], [cellX(4.6), cellZ(6.2), 0.9], [cellX(5.8) - 1, cellZ(6.7), 1], [cellX(2.5), cellZ(6.75), 0.9]]) rick(x, z, s);
  {
    scatter('l', 2.6, (x, z, n) => { if (n > 0.2 && trackAt(x, z) < 0.25) tuft(x, z, 1.4 + n * 0.8, 0.6 + n * 0.5, n > 0.72 ? 'flower' : 'grass', n > 0.72 ? C(0xe0f0b0) : leafCol(0x9ccc50, x, z)); }, 41);
    const f = frame(-68.4, 66.4, 0.2); f.box(mats.wood, 0, 0.45, 0, 3.8, 0.12, 0.8, 0xa88654, { solid: true }); for (const u of [-1.6, 0, 1.6]) f.box(mats.wood, u, -0.3, 0, 0.16, 0.8, 0.6, 0x7a5c38);
    for (const u of [-1.25, 0, 1.25]) { f.stem(mats.grass, u, 0.57, 0, 0.42, 0.4, 0.34, 0xe0b45c, { n: 8, tex: 0.5 }); f.lump(mats.grass, u, 0.9, 0, 0.41, 0.42, 0.41, 0xecc46c, { n: 8, rings: 1, cut: 0, jitter: 0, tex: 0.5, dark: 0.8 }); f.box(mats.cloth, u, 0.6, 0.38, 0.16, 0.12, 0.1, 0x2a1c10); } // straw skeps
    const g = frame(-85.6, 69.4, -0.4); basket(g, 0, 0, 1.3, 0xe03424); basket(g, 1.1, 0.3, 1.2, 0xe8b030); g.limb(mats.wood, [-1.6, 0, 0.4], [-1.2, 3.0, -0.5], 0.06, 0.05, 0xb08a54); g.limb(mats.wood, [-0.9, 0, 0.5], [-0.8, 3.0, -0.5], 0.06, 0.05, 0xb08a54); for (let k = 1; k < 6; k++) g.limb(mats.wood, [-1.6 + k * 0.07, k * 0.5, 0.4 - k * 0.15], [-0.9 + k * 0.02, k * 0.5, 0.5 - k * 0.16], 0.035, 0.035, 0xc8a468); // a ladder in an apple tree
  }
  { // Burnt, it's all one grey but for a birch the fire went by: white to the top, black at the foot. And as the weeks go there are shoots, a few and then more.
    const lost = (t) => t.burnt('place/lammas'), x = -90.6, z = 49.2, y = height(x, z);
    turns(lost, () => { const top = B.stem(mats.cloth, x, y - 0.3, z, 0.4, 0.17, 7.4, C(0xf4f0e4), { n: 6, lean: 0.5, dir: 0.6, dark: 0.85 }); B.stem(mats.wood, x, y - 0.3, z, 0.47, 0.4, 1.5, C(0x2a2422), { n: 6, solid: false }); B.feelBox(x, y - 0.3, z, 0.7, 2.6, 0.7);
      for (let k = 0; k < 7; k++) { const a = k * 2.4, h = 2.6 + k * 0.62, f = h / 7.4, X = x + (top.x - x) * f, Z = z + (top.z - z) * f; B.limb(mats.cloth, V(X, y + h, Z), V(X + Math.cos(a) * (1.9 - k * 0.14), y + h + 1.1, Z + Math.sin(a) * (1.9 - k * 0.14)), 0.09, 0.025, C(0xdcd6c6)); B.lump(mats.wood, X + Math.cos(a) * 0.2, y + h - 0.5, Z + Math.sin(a) * 0.2, 0.17, 0.07, 0.17, C(0x3a322c), { n: 5, rings: 1, jitter: 0.2 }); } }); // (its bark's own black marks)
    const shoots = (i, n, h) => { for (let k = 0; k < n; k++) { const a = (k + i * 7) * 2.4, r = 2.4 + (k + i * 3) * 0.75, X = -84 + Math.cos(a) * r * 1.3, Z = 55 + Math.sin(a) * r * 0.62; if (trackAt(X, Z) > 0.3 || Math.hypot(X + 79, Z - 57) < 2.6) continue; for (let j = 0; j < 3; j++) { const u = X + (noise(k, j) - 0.5) * 0.7, w = Z + (noise(j, k) - 0.5) * 0.7, Y = height(u, w), q = j * 2.1 + k; for (const o of [0, 2.6]) B.limb(mats.grass, V(u, Y - 0.05, w), V(u + Math.cos(q + o) * h * 0.4, Y + h * (0.8 + 0.4 * noise(j, k * 2)), w + Math.sin(q + o) * h * 0.4), 0.05, 0.012, C(k % 3 ? 0x9cd848 : 0x7cc040), { n: 3 }); } } };
    turns((t) => lost(t) && t.ago('place/lammas') >= 1, () => shoots(0, 9, 0.34)); turns((t) => lost(t) && t.ago('place/lammas') >= 3, () => shoots(1, 16, 0.5));
  }
  { // Thrift's nook, at the far end behind the brambles: she's the last who remembers, and nobeast has asked her
    const T3 = NOOK, ring = (r, a0, a1, k0) => { for (let a = a0, k = k0; a <= a1; a += 1.25 / r, k++) { const x = T3.x + Math.cos(a) * r, z = T3.z + Math.sin(a) * r, n = noise(x, z); if (z < cellZ(8) - 0.6 && x > LX0 + 0.4) bush(x, z, 1.0 + n * 0.4, 2.5 + n * 0.9, k % 2 ? leafCol(0x64803a, x, z) : C(0x7a4a5c), { tile: k % 2 ? 'sprig' : 'berry', cards: 2, solid: true }); } };
    ring(5.4, -2.6, 0.62, 0); // open to the south-east: she comes round the end of it
    for (const [x, z] of [[-186, 68.6], [-184.7, 67.6]]) bush(x, z, 0.85, 1.7, leafCol(0x64803a, x, z), { tile: 'sprig', cards: 2, solid: true }); // grown right up to the back of her roof
    const f = frame(T3.x - 1.3, T3.z - 1.9, 0.55); // a hurdle lean-to, thatched, with her chair's worth of room
    for (const u of [-1.3, 1.3]) { f.stem(mats.wood, u, -0.3, 0.9, 0.09, 0.07, 2.4, 0x8a6a40, { n: 5 }); f.stem(mats.wood, u, -0.3, -0.8, 0.09, 0.07, 1.5, 0x8a6a40, { n: 5 }); }
    f.quad(mats.grass, [-1.7, 2.05, 1.25], [1.7, 2.05, 1.25], [1.7, 1.05, -1.2], [-1.7, 1.05, -1.2], 0xd8b45c, { both: true, solid: true, tex: 0.9 });
    for (let k = 0; k < 5; k++) f.limb(mats.wood, [-1.4, 0.15 + k * 0.22, -0.82 + (k % 2) * 0.06], [1.4, 0.15 + k * 0.22, -0.82 - (k % 2) * 0.06], 0.07, 0.06, k % 2 ? 0xc89c5c : 0x9a7444); f.feel(0, -0.2, -0.85, 2.8, 1.5, 0.3);
    basket(f, 1.0, 0.5, 0.9, 0x9a5a7a); crock(f, -1.0, 0.4, 1, 0xb84a2a); rushlight(f, 1.7, 1.5, 1.2);
    f.cloth([-1.5, 1.95, 1.2], [-0.2, 1.95, 1.2], 0.9, 0x9a5a7a);
  }

  // ---- the mill's yard: Gnaw's ground, everything the crew has eaten or means to
  {
    const f = frame(-43.4, 50.6, 0.7); // a tithe cart, tipped forward on its shafts
    f.box(mats.wood, 0, 0.62, 0, 1.7, 0.12, 2.6, 0x9a7444); for (const u of [-0.85, 0.85]) f.box(mats.wood, u, 0.7, 0, 0.1, 0.62, 2.6, 0xb0864c); f.box(mats.wood, 0, 0.7, -1.3, 1.7, 0.62, 0.1, 0xb0864c);
    const wheel = (g, u, w, v, r, col) => { for (let k = 0; k < 9; k++) { const a = k / 9 * Math.PI * 2, b = (k + 1) / 9 * Math.PI * 2; g.limb(mats.wood, [u, w + Math.sin(a) * r, v + Math.cos(a) * r], [u, w + Math.sin(b) * r, v + Math.cos(b) * r], 0.09, 0.09, col); if (k % 2 === 0) g.limb(mats.wood, [u, w, v], [u, w + Math.sin(a) * r, v + Math.cos(a) * r], 0.05, 0.05, 0xc8a468); } };
    wheel(f, -1.02, 0.6, -0.3, 0.62, 0x6a4c2c); wheel(f, 1.02, 0.6, -0.3, 0.62, 0x6a4c2c); for (const u of [-0.6, 0.6]) f.limb(mats.wood, [u, 0.68, 1.3], [u * 0.8, 0.12, 3.0], 0.07, 0.06, 0x8a6a40);
    sack(f, -0.35, -0.7, 0.95, 0xd8bc84, 0.72); sack(f, 0.4, -0.5, 1, 0xc8a870, 0.72); sack(f, 0, 0.2, 0.9, 0xe0c890, 0.72); f.feel(0, -0.2, -0.1, 2, 1.7, 2.8);
    const g = frame(-43.6, 62.4, 2.3); for (const [u, v, s] of [[-0.9, 0, 1.05], [0, 0.2, 1.1], [0.9, -0.1, 1], [0.3, 1.0, 0.95]]) sack(g, u, v, s); sack(g, -0.4, 0.05, 1, 0xc8a870, 0.75); cask(frame(-44.7, 60.75), 0, 0, 1); B.feelBox(-44.7, 0.2, 60.75, 0.85, 1.1, 0.85); cask(g, 1.9, 0.4, 1); cask(g, 1.8, -0.7, 0.9, 0x8a6238); g.feel(0.3, -0.2, 0.1, 2.6, 1.2, 1.2);
    const m = frame(-26, 50.2, -0.7); // two worn millstones, one leaning on the other
    m.drum(ROCK, 0, -0.1, 0, 1.0, 0.42, 0xb8b4a4, { n: 10, r1: 1.0, solid: true }); m.drum(ROCK, 0, 0.3, 0, 0.16, 0.05, 0x3a342c, { n: 6 });
    m.limb(ROCK, [1.05, 0.78, 0.35], [1.35, 0.9, 0.5], 0.85, 0.85, 0xc8c4b4, { n: 10, end: true, solid: true });
    for (const [u, v, r, h] of [[0.2, 1.0, 0.85, 0.62], [1.05, -0.72, 0.85, 0.7]]) m.lump(mats.grass, u, -0.12, v, r, h, r, 0xd8c088, { n: 8, rings: 1, cut: 0, jitter: 0.16, tex: 0.9, solid: true, dark: 0.66 }); // chaff, swept up into the nooks between them
    const t = frame(-26.4, 63.2, 2.9); t.box(mats.wood, 0, 0.6, 0, 2.2, 0.12, 1.0, 0xa07c4a); for (const u of [-0.9, 0.9]) t.box(mats.wood, u, -0.3, 0, 0.14, 0.9, 0.8, 0x7a5a34); // what's left of a meal for six: rinds, a loaf with one bite in it, pans
    t.lump(mats.cloth, -0.6, 0.78, 0, 0.3, 0.16, 0.22, 0xc8843c); t.lump(mats.cloth, 0.2, 0.76, 0.15, 0.2, 0.12, 0.2, 0xf0c84a, { n: 5 }); t.drum(mats.cloth, 0.75, 0.72, -0.1, 0.26, 0.1, 0x6a6a70); for (let k = 0; k < 5; k++) t.lump(mats.cloth, -1.4 + k * 0.62, t.ground(0, 1) + 0.06, 0.9 + noise(k, 1) * 0.5, 0.11, 0.05, 0.08, 0xf0e4c0, { n: 4, rings: 1 }); t.feel(0, -0.2, 0, 2.2, 0.9, 1);
    for (const [x, z, a] of [[-47.1, 58.6, 0.12], [-45.2, 60.1, 1.45], [-45.4, 52.9, 1.7]]) { // the middle one's swung back: it's the way out, west, to the fire on Lammas Field and away from the crew's
      const h = frame(x, z, a); for (let k = 0; k < 4; k++) h.limb(mats.wood, [-1.3, 0.2 + k * 0.28, (k % 2) * 0.07], [1.3, 0.24 + k * 0.28, 0.07 - (k % 2) * 0.07], 0.07, 0.06, k % 2 ? 0xb89058 : 0x8a6a40); for (const u of [-1.2, 0, 1.2]) h.stem(mats.wood, u, -0.3, 0, 0.07, 0.06, 1.6, 0x7a5c38, { n: 4 }); h.feel(0, -0.2, 0, 2.7, 1.4, 0.2); }
    const west = [[-33, 57], [-40, 56.6], [-45.5, 56.5], [-53, 55.4], [-61, 56.2], [-68, 57.2], [-76.4, 56.8]]; trodden(west, 1.5, 0xecd8a0, 0.95); // and flat stones along it, that don't char: with the field burnt black round them they're what there is to follow
    for (let k = 0, s = 0; k < west.length - 1; k++) { const [ax, az] = west[k], [bx, bz] = west[k + 1], L = Math.hypot(bx - ax, bz - az), n = Math.round(L / 1.35); for (let q = 0; q < n; q++, s++) { const t = (q + 0.5) / n, o = (s % 2 ? 0.42 : -0.42) + (noise(s, 4) - 0.5) * 0.4, x = ax + (bx - ax) * t - (bz - az) / L * o, z = az + (bz - az) * t + (bx - ax) / L * o, r = 0.34 + 0.2 * noise(s, 9); if (noise(s, 13) > 0.12) B.lump(ROCK, x, height(x, z) - 0.02, z, r * 1.2, 0.09, r, tint(0xb8ae94, noise(s, 2), 0.24), { n: 6, rings: 1, cut: 0, jitter: 0.22, seed: s, dark: 0.8 }); } }
    for (const [x, z] of [[-45.7, 54.5], [-45.4, 58.4], [-55.4, 53.9], [-65.4, 58.6]]) lantern(x, z, height(x, z), 1.9);
  }

  // ---- the ash's roots, torn up with a plate of the hill's foot in them; the Buzzard's perch is the tallest
  {
    const X = GX1 - 0.4, Z = -1.2, bark = 0xa89c86;
    for (let k = 0; k < 17; k++) { // they go out and up from the trunk's end, and leave the way along it clear
      const o = k % 2 ? 1 : -1, t = (k >> 1) / 8, a = 0.18 + t * 1.25, r = 2.6 + noise(k, 3) * 1.9, m = V(X + noise(k, 5) * 0.8, -0.2 + Math.sin(a) * 1.9 + (a > 1.1 ? 1.4 : 0), Z + o * (1.75 + Math.cos(a) * 0.9)), e = V(X + 0.4 + noise(k, 7) * 1.4, 0.2 + Math.sin(a) * (r + 0.6), Z + o * (1.5 + Math.cos(a) * r));
      B.limb(mats.wood, V(X - 1.4, -1.3, Z + o * 1.1), m, 0.3, 0.2, tint(bark, noise(k, 1)), { n: 4 }); B.limb(mats.wood, m, e, 0.2, 0.05, tint(bark, noise(k, 2)), { n: 4 }); B.limb(mats.wood, e, V(e.x + 0.3, e.y + 0.6 * noise(k, 8), e.z + o * 0.7), 0.05, 0.015, C(bark));
    }
    for (const o of [-1, 1]) { B.lump(mats.grass, X + 0.5, 0.7, Z + o * 3.0, 0.7, 1.5, 1.25, C(0x7a5c3c), { n: 7, rings: 2, jitter: 0.3 }); B.feelBox(X + 0.4, -0.6, Z + o * 3.1, 1.2, 2.6, 2.0); for (let k = 0; k < 4; k++) B.lump(ROCK, X + 0.1 - noise(k, o) * 0.5, 0.2 + k * 0.4, Z + o * (2.5 + noise(o, k) * 1.2), 0.2, 0.17, 0.2, C(0xd0ccb8), { n: 5, rings: 1 }); }
    const P2 = V(X + 0.5, 4.6, Z - 3.9); B.limb(mats.wood, V(X + 0.3, 1.4, Z - 3.2), P2, 0.3, 0.17, C(0xb8ac94), { n: 5 }); B.limb(mats.wood, V(P2.x, P2.y, P2.z - 0.8), V(P2.x, P2.y + 0.1, P2.z + 0.8), 0.15, 0.12, C(0xb8ac94), { n: 5, end: true });
    for (const [q, l] of [[-0.4, 1.2], [0, 1.9], [0.35, 0.8]]) B.limb(mats.cloth, V(P2.x - 0.14, P2.y, P2.z + q), V(P2.x - 0.2, P2.y - l, P2.z + q * 0.6), 0.07, 0.02, C(0xf4f0e4));
    for (let k = 0; k < 13; k++) { const a = k * 2.4, r = 0.4 + noise(k, 2) * 1.8, x = P2.x - 2.4 + Math.cos(a) * r, z = P2.z + 0.2 + Math.sin(a) * r * 0.7; if (k % 3) B.lump(mats.cloth, x, 0.05, z, 0.12, 0.08, 0.17, C(k % 2 ? 0xb8ac98 : 0x8a7c6a), { n: 4, rings: 1 }); else B.limb(mats.cloth, V(x, 0.03, z), V(x + Math.cos(k) * 0.9, 0.08, z + Math.sin(k) * 0.9), 0.09, 0.015, C(k % 2 ? 0x8a5a34 : 0xd8c4a0)); } // pellets, and barred feathers
    { const f = frame(63.4, 3.6, 0.5, 0); f.drum(mats.cloth, 0, 0, 0, 0.36, 0.3, 0xb8b8c0, { n: 8, r1: 0.3 }); f.limb(mats.cloth, [0.3, 0.12, 0.2], [0.9, 0.06, 0.4], 0.05, 0.04, 0x9a9aa2); f.drum(mats.cloth, 1.3, 0, -0.7, 0.3, 0.26, 0xc89040, { n: 8, r1: 0.26 }); } // helms, from the last beasts who came over
    for (const [x, z] of [[61.4, -5.2], [66.6, 4.8], [69.6, 4.4], [64, -6.6], [70, -6.4]]) tuft(x, z, 1.4, 0.8, 'grass', C(0xb8b860), { y: -0.03 });
  }

  // ---- the hill's foot: Tally's gate across the hedge road
  {
    const S2 = { x: 98, z: 10.4 }, f = frame(S2.x, S2.z, Math.atan2(-6, -2.4)); // its face to the west, where they come from
    for (const o of [-1, 1]) {
      f.box(mats.wood, o * 2.1, -0.4, 0, 0.42, 3.1, 0.42, 0x8a6842, { solid: true }); f.lump(mats.cloth, o * 2.1, 2.75, 0, 0.3, 0.24, 0.3, 0xf4c434, { n: 6, rings: 1, cut: -0.4 }); // an upturned pot on each post
      for (let j = 0; j < 3; j++) { const a = 2.1 + j * 2.3, b = a + 2.3, g0 = f.ground(o * a, 0), g1 = f.ground(o * b, 0); f.box(mats.wood, o * b, g1 - 0.3, 0, 0.16, 1.7, 0.16, 0x7a5c38, { solid: true }); for (let k = 0; k < 4; k++) f.limb(mats.wood, [o * a, g0 + 0.22 + k * 0.3, (k % 2) * 0.1 - 0.05], [o * b, g1 + 0.22 + k * 0.3, 0.05 - (k % 2) * 0.1], 0.08, 0.07, k % 2 ? 0xb89058 : 0x967040); const p = f.P(o * (a + b) / 2, 0, 0); B.feelBox(p.x, p.y + Math.min(g0, g1) - 0.2, p.z, 2.3, 1.5, 0.24, f.face); }
    }
    // the bar, up while there's nobeast to take the toll: a pole, a stone lashed to its short end
    f.limb(mats.wood, [-2.5, 1.55, 0.3], [1.5, 4.3, 0.3], 0.11, 0.07, 0xe0b45c, { n: 5 }); for (const t of [0.35, 0.55, 0.75, 0.95]) f.limb(mats.cloth, [-2.5 + 4 * t, 1.55 + 2.75 * t, 0.3], [-2.5 + 4 * (t + 0.06), 1.55 + 2.75 * (t + 0.06), 0.3], 0.13, 0.13, 0xd8402a, { n: 5 }); f.lump(ROCK, -2.75, 1.35, 0.3, 0.38, 0.4, 0.34, 0xa8a494, { n: 6, rings: 1 });
    { const w = f.ground(3.4, 1.7); f.box(mats.wood, 3.4, w - 0.1, 1.7, 1.5, 0.95, 0.9, 0x9a7444, { solid: true }); f.box(mats.wood, 3.4, w + 0.85, 1.7, 1.7, 0.1, 1.1, 0xc09858); f.box(mats.cloth, 3.4, w + 0.96, 1.7, 0.3, 0.02, 0.1, 0x1a1008); basket(f, 3.9, 1.75, 0.6, 0xa8642c, w + 0.95); // the box the acorns go in
      const p = frame(...(({ x, z }) => [x, z])(f.P(2.9, 0, 0.5)), f.face); p.box(mats.wood, 0, -0.3, 0, 0.14, 2.2, 0.14, 0x7a5c38); p.box(mats.wood, 0, 1.15, 0.1, 1.1, 0.75, 0.07, 0xecd49c, { tex: 3 }); for (let k = 0; k < 5; k++) p.limb(mats.cloth, k === 4 ? [-0.4, 1.35, 0.16] : [-0.36 + k * 0.19, 1.28, 0.16], k === 4 ? [0.36, 1.72, 0.16] : [-0.36 + k * 0.19, 1.76, 0.16], 0.026, 0.026, 0x3a2416); p.lump(mats.cloth, 0.42, 1.52, 0.15, 0.09, 0.12, 0.05, 0xc87a30, { n: 5, rings: 1 }); }
    for (const [x, z] of [[88, -3.6], [105, 2.8], [80, 13.4], [112, 6.4]]) thorn(x, z, 1.15, { col: 0x74943a });
    scatter('fT', 3.4, (x, z, n) => { if (n > 0.35 && trackAt(x, z) < 0.2) tuft(x, z, 1.4 + n * 0.6, 0.7 + n * 0.4, n > 0.85 ? 'flower' : 'grass', leafCol(0xa8c058, x, z)); }, 43);
  }

  // ---- Tithe Hill: strips pegged and counted, the road up, sacks
  const early = [];
  {
    change((s) => s.weeks < 4 && emptied(s) < 4, (G) => { pegged([[38.4, 31.2], [47.4, 30.2], [47.6, 38.4]], 3.2, G); tithePost(-61.6, 11.4, 0.6, 4, G); tithePost(-110.4, 13.6, 0.4, 5, G); tithePost(-52.4, -5.2, -1.2, 5, G); pegged([[-52, 9.6], [-68, 9.6]], 4, G); pegged([[-104.6, 23.4], [-119, 23.4]], 4, G); pegged([[-104, 50.4], [-88, 49.6], [-88, 62]], 4.2, G); tithePost(-88.6, 49, 0.2, 5, G); tithePost(-52.6, 50.4, -0.4, 3, G); tithePost(-35.4, 48.9, 0, 5, G); for (const [x, z, a, n] of [[90.4, 3.2, -0.8, 3], [110, 18.4, -0.4, 5], [78.4, 4.8, -1.2, 4]]) tithePost(x, z, a, n, G); }); // his pegs and marked posts in all the other places (the one in the yard's the count, where the yard can read it)
    // The hill's own, till the week after the supper; then they come up, fewer each time she's by, and are stacked against the barn for burning
    const UP = [[1, [[86, -58.4], [86, -42.6], [92.4, -36.6]], [[85.2, -28.2, -1, 5], [124, -36.6, -2, 5]]], [3, [[122, -44], [134, -46], [134, -58]], [[93.2, -39.8, -0.8, 4]]], [6, [[119.6, -10.4], [136, -14], [137, -30]], [[81.4, -13.2, -1.4, 3], [130.4, -20, 0.6, 5]]]], posts = (G, w) => { for (const [till, pegs, at] of UP) if (till > w) { pegged(pegs, 4, G); for (const [x, z, a, n] of at) tithePost(x, z, a, n, G); } };
    early.push((G) => posts(G, 0));
    { const x = BARN.x - 5.6, z = BARN.z - BARN.d / 2 - 0.85, y = height(x, z), log = (G, k, row, cap) => { const f = frame(x, z, 0.04 * ((k % 3) - 1), y, G); f.box(mats.wood, 0.05 * ((k * 5) % 3), 0.04 + row * 0.27, -0.34 + (k + row * 0.5) * 0.32, 2.2, 0.25, 0.27, 0x8a6e48); if (cap) f.box(mats.cloth, 1.12 + 0.05 * ((k * 5) % 3), 0.04 + row * 0.27, -0.34 + (k + row * 0.5) * 0.32, 0.14, 0.25, 0.28, 0xf0c038); };
      const low = (G) => { log(G, 0, 0, true); log(G, 1, 0, true); log(G, 2, 0, false); G.feelBox(x, y - 0.1, z, 2.3, 0.5, 1.0); const f = frame(x - 2.4, z + 0.1, 0.3, height(x - 2.4, z + 0.1), G); f.drum(mats.wood, 0, -0.1, 0, 0.32, 0.5, 0x8a6a44, { n: 7, solid: true }); f.limb(mats.wood, [0.05, 0.42, 0], [0.5, 0.98, 0.1], 0.035, 0.03, 0xc8a468); f.box(mats.stone, 0.02, 0.38, 0.0, 0.3, 0.16, 0.05, 0xc0c4c8, { rz: 0.5 }); }; // and somebeast's hatchet in the block
      const mid = (G) => { log(G, 0, 1, true); log(G, 1, 1, true); };
      const top = (G) => { log(G, 0.5, 2, true); for (let k = 0; k < 4; k++) frame(x, z, 0, y, G).box(mats.cloth, -0.6 + k * 0.38, 0.9 + (k % 2) * 0.03, 0.02, 0.62, 0.05, 0.62, 0xe4cc94, { ry: k * 0.5 }); };
      for (const [from, till, draw] of [[1, 3, [low, posts]], [3, 6, [low, mid, posts]], [6, 1e9, [low, mid, top]]]) change((s) => s.weeks >= from && s.weeks < till && emptied(s) < 4, (G) => { for (const d of draw) d(G, from); }); change((s) => emptied(s) === 4, low); } // (one drawing for each stretch of weeks: there's a lot to draw on the hill already)
    for (const [x, z, s] of [[126, -51, 1.05], [131, -38, 0.95], [140.6, -52.4, 1.1]]) rick(x, z, s, 0xcaa04c);
    scatter('H', 3.2, (x, z, n) => { if (n > 0.35 && trackAt(x, z) < 0.2 && Math.abs(x - GRAN.x) > 10.6) tuft(x, z, 1.5 + n * 0.6, 0.6 + n * 0.4, n > 0.9 ? 'flower' : 'grass', leafCol(Math.floor(x / 5) % 2 ? 0xdcc46c : 0xa8bc54, x, z)); }, 47);
    // the sack road: sacks dropped where whoever was carrying them gave out
    early.push((G) => { const at = (x, z, a) => frame(x, z, a, height(x, z), G), f = at(94.6, -38.2, 0.6); sack(f, 0, 0, 1); sack(f, 0.8, 0.3, 0.9, 0xc8a870); const g = at(99.6, -42, 1.4); sack(g, 0, 0, 1.05); cask(g, 1.1, -0.3, 0.9);
    const h = at(111.4, -42.6, 0.3); sack(h, 0, 0, 1); sack(h, -0.7, 0.2, 0.95, 0xe0c890); sack(h, -0.3, 0.1, 0.9, 0xc8a870, 0.7); });
  }

  // ---- the Tithe Barn's loft: Hollowhorn's. Hay below, beams above, and a hole in the gable for a pair of wings
  lampLit(BARN.lamps, 0.5, () => {
    const { x, z, w, d } = BARN, f = frame(x, z, 0, LOFT), beam = 0x8a6a44;
    for (const u of [-6.4, 0, 6.4]) { f.box(mats.lit, u, 3.8, 0, 0.26, 0.24, d - 0.4, beam); f.limb(mats.lit, [u, 4, 0], [u, 8.9, 0], 0.18, 0.16, beam, { n: 4 }); for (const o of [-1, 1]) f.limb(mats.lit, [u, 4, o * 3.4], [u, 6.9, o * 1.9], 0.13, 0.12, beam); }
    f.box(mats.lit, 0, 8.35, 0, w, 0.3, 0.3, beam); for (let u = -8.6; u <= 8.6; u += 2.15) for (const o of [-1, 1]) f.limb(mats.lit, [u, 2.3, o * (d / 2 - 0.1)], [u, 8.7, o * 0.2], 0.09, 0.09, 0x7a5c3a);
    const hay = (u, v, r, h, c = 0xe0bc5c) => { f.lump(mats.grass, u, -0.05, v, r, h, r * 0.9, c, { n: 8, rings: 1, cut: 0, jitter: 0.2, tex: 0.9, solid: true, dark: 0.6 }); };
    for (const [u, v, r, h] of [[-8.9, -6.9, 1.5, 1.3], [8.9, -6.9, 1.5, 1.6], [8.9, 7, 1.4, 1.2], [-9, 7, 1.3, 1]]) hay(u, v, r, h, 0xc8a044); // into the corners, right to the boards: there was just room behind it to be stuck in
    hay(-7.3, -5.7, 1.7, 1.7); hay(7.4, -5.7, 1.7, 2.2, 0xd0a848); hay(7.5, 5.8, 1.6, 1.5); hay(-7.7, 5.9, 1.4, 1.2, 0xd0a848); hay(-3.4, -6.6, 0.9, 0.7); hay(-5.3, -7.1, 1.25, 1.1, 0xc8a044); hay(9.1, 5.0, 1.15, 1.2, 0xc8a044); hay(6.1, 7.2, 1.1, 0.9);
    // where it sits by day, streaked white; what it brings up, underneath; and a pot helm it had no use for
    for (const [u, v, l] of [[6.2, -0.6, 1.5], [6.5, 0.3, 2.2], [6.3, 1.0, 1.1]]) f.box(mats.dim, u + 0.2, 3.72 - l * 0.12, v, 0.04, 0.3 + l * 0.05, 0.16, 0xf4f0e4);
    for (let k = 0; k < 12; k++) { const a = k * 2.4, r = 0.3 + noise(k, 3) * 1.1; f.lump(mats.dim, 7.4 + Math.cos(a) * r * 0.8, 0.07, 0.3 + Math.sin(a) * r, 0.1, 0.07, 0.16, k % 3 ? 0xd8d0c0 : 0x8a8478, { n: 4, rings: 1 }); }
    f.drum(mats.dim, 8.3, 0, 2.6, 0.42, 0.34, 0xb0b0b8, { n: 8, r1: 0.36 }); f.limb(mats.dim, [8.3, 0.2, 2.98], [8.35, 0.12, 3.6], 0.05, 0.04, 0x8a8a92);
    for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2, b = (i + 1) / 9 * Math.PI * 2, X = w / 2 - 0.24, r = 1.05, P = (t, q) => f.P(X, 5.6 + Math.sin(t) * q, Math.cos(t) * q); B.tri(mats.ember, P(0, 0), P(a, r), P(b, r), C(0xf4e4b8), false); f.limb(mats.lit, [X - 0.05, 5.6 + Math.sin(a) * r, Math.cos(a) * r], [X - 0.05, 5.6 + Math.sin(b) * r, Math.cos(b) * r], 0.11, 0.11, 0x6a4c2c); } // the owl hole, and the day in it
    for (const h of [0.08, 0.78]) f.limb(mats.lit, [-9.1 - h * 0.14, h, 1.7], [-9.1 - h * 0.14, h, 4.7], 0.06, 0.06, 0xb08a54); for (let k = 0; k < 7; k++) f.limb(mats.lit, [-9.1, 0.04, 1.95 + k * 0.42], [-9.22, 0.82, 1.95 + k * 0.42], 0.04, 0.04, 0xc8a468); // a ladder, put away: laid along the wall on its edge, where it doesn't ask to be climbed
    for (const [u, v] of [[-5, 7.1], [-4.2, 7.2], [3, 7.1], [-6.6, -7]]) sack(f, u, v, 1, 0xd8bc84, 0);
  });

  // ---- the Granary: bins to the roof, a scale to weigh everything on, and the desk where it's written down
  // From the week after the supper it's being emptied: the bins lower each time she's by, his candle out, the tally-cards in a heap for kindling, a
  // barrow at the ramp's foot; by spring it's swept bare and the sun comes in. How far on it is, by the weeks since: 0 is as he kept it.
  const emptied = (s) => (s.weeks < 1 ? 0 : s.spring || s.weeks >= 20 ? 4 : s.weeks >= 10 ? 3 : s.weeks >= 5 ? 2 : 1);
  // It's a fighting floor first, so nothing stands on it (12-26: a heap as high as a bin hid her in every other picture, and there was a corner by
  // the desk she could be held in). The grain's round the walls: a tall bin boarded across each corner, and hoppers up on brackets
  // between them, out of her reach, all of it brimming. What's drawn of them faces the room and has no back to it, like the walls: when the
  // lens is pushed in among the grain there's nothing of it to see.
  const BINS = [[1, 1], [-1, 1], [1, -1], [-1, -1]].map(([a, b], i) => ({ x: GRAN.x + a * 8.7, z: GRAN.z + b * 6.1, face: Math.atan2(-a, -b), h: [3.5, 3.3, 3.8, 3.5][i] })), BW = 1.556; // the middle of its front, which way that faces, how high; and half how wide (and how far back the corner is)
  const HOPPERS = [[-9.8, -0.35, 8.1, 1.57, -2.15], [9.8, -0.35, 8.1, -1.57, -1.2], [-5.0, -7.2, 3.3, 0, 0.5], [5.0, -7.2, 3.3, 0, 1.1], [-5.0, 7.2, 4.2, Math.PI, null], [5.0, 7.2, 4.2, Math.PI, null]], HOP = { y: 3.05, h: 0.85, d: 0.95 }; // the middle of its back, how long, which way it faces, and where along it its spout is (none by the door: that's where the lens is as she comes in)
  // boards side by side, facing out; and grain, from the edge of it at the front, row by row, up to where it's highest
  const planks = (f, G, u0, u1, y0, y1, v, col, w = 0.55) => { const n = Math.max(1, Math.round((u1 - u0) / w)), U = (k) => u0 + (u1 - u0) * k / n; for (let k = 0; k < n; k++) { const c = tint(col, noise(k * 1.7 + v, y1 + u0), 0.2); G.quad(mats.lit, f.P(U(k), y0, v), f.P(U(k + 1), y0, v), f.P(U(k + 1), y1, v), f.P(U(k), y1, v), [c.clone().multiplyScalar(0.7), c.clone().multiplyScalar(0.7), c, c], false, 1.2); } };
  const rail = (f, G, u0, u1, y, v, col = 0x7a5a34, h = 0.13) => { const c = C(col); G.quad(mats.lit, f.P(u0, y, v + 0.05), f.P(u1, y, v + 0.05), f.P(u1, y + h, v + 0.05), f.P(u0, y + h, v + 0.05), c, false, 1); G.quad(mats.lit, f.P(u0, y + h, v + 0.05), f.P(u1, y + h, v + 0.05), f.P(u1, y + h, v), f.P(u0, y + h, v), c.clone().multiplyScalar(1.2), false, 1); };
  const grain = (f, G, rows, n = 4) => { const at = (i, j) => { const [w, y, v] = rows[j], t = i / n; return f.P((t * 2 - 1) * w, y + (j ? (noise(i * 1.9 + f.x, j + f.z) - 0.5) * 0.22 : 0), v); }, K = (j) => C(0xf0c04c).multiplyScalar(0.78 + 0.34 * j / (rows.length - 1)); for (let j = 0; j < rows.length - 1; j++) for (let i = 0; i < n; i++) G.quad(mats.dim, at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1), [K(j), K(j), K(j + 1), K(j + 1)], false, 2.5); };
  const spill = (f, G, u, v, r, h) => { for (let k = 0; k < 6; k++) { const P = (a) => f.P(u + Math.cos(a) * r * (0.85 + 0.3 * noise(k + u, a)), 0.075, v + Math.sin(a) * r * (0.85 + 0.3 * noise(a, u))), a = Math.PI * k / 6; G.tri(mats.dim, f.P(u, h, v), P(a + Math.PI / 6), P(a), [C(0xf8d064), C(0xc89038), C(0xc89038)], false, 2.5); } }; // let go at the foot of a wall, and lying against it
  lampLit(GRAN.lamps, 0.5, () => {
    const { x, z, w, d } = GRAN, f = frame(x, z, 0, gy), beam = 0x94703f;
    for (const [u, v, L, face, at] of HOPPERS) { // up on their brackets; and a canvas spout to some, tied off
      const h = frame(x + u, z + v, face, gy), { y, h: H, d: D } = HOP, l = L / 2; planks(h, B, -l, l, y, y + H, D, 0xb08c54, 0.8); rail(h, B, -l, l, y + H - 0.06, D); rail(h, B, -l, l, y - 0.02, D); h.quad(mats.lit, [-l, y, 0], [l, y, 0], [l, y, D], [-l, y, D], 0x6a4e2c);
      for (const o of [-1, 1]) { const E = [[0, y], [D, y], [D, y + H], [0, y + H]].map(([q, w]) => [o * l, w, q]); h.quad(mats.lit, ...(o > 0 ? [E[1], E[0], E[3], E[2]] : E), 0x9a7844); }
      for (let k = 0, n = Math.round(L / 2); k <= n; k++) { const q = -l + 0.12 + (L - 0.24) * k / n; h.quad(mats.lit, [q - 0.06, y - 0.75, 0.02], [q + 0.06, y - 0.75, 0.02], [q + 0.06, y, D - 0.08], [q - 0.06, y, D - 0.08], 0x7a5a34); }
      if (at !== null) { h.stem(mats.dim, at, y - 0.9, 0.5, 0.09, 0.17, 0.92, 0xe0c890, { n: 6 }); h.stem(mats.dim, at, y - 0.76, 0.5, 0.12, 0.12, 0.08, 0x8a3a28, { n: 6 }); }
    }
    for (const b of BINS) { const c = frame(b.x, b.z, b.face, gy); for (const o of [-1, 1]) c.box(mats.lit, o * (BW - 0.06), 0, 0.02, 0.15, b.h + 0.12, 0.13, 0x7a5a34); } // the posts of the corner ones
    // Tally's desk, on a step, under a lamp; ledgers full already, stacked by it
    f.box(mats.lit, 7.2, 0, -5.4, 3.4, 0.24, 2.6, 0x7a5a34, { solid: true }); f.box(mats.lit, 6.6, 0.24, -4.2, 1.9, 0.72, 0.9, 0x9a7040, { solid: true }); f.box(mats.lit, 6.6, 0.96, -4.2, 2.1, 0.08, 1.1, 0xc8985a); f.box(mats.lit, 6.6, 0.24, -5.5, 0.8, 0.55, 0.6, 0x8a6438); f.box(mats.lit, 6.6, 0.7, -5.82, 0.8, 1.1, 0.12, 0x8a6438);
    // (the ledgers stacked by it, and the light on it, are further down: they go)
    f.stem(mats.lit, 7.5, 1.04, -4.4, 0.04, 0.04, 0.3, 0xe8c050, { n: 5 });
    // the great scale, hung from the beam at the back: one pan down
    for (const v of [-6.5, 0, 4.8]) f.box(mats.lit, 0, 5.7, v, w - 0.4, 0.3, 0.3, beam); for (const u of [-6.5, 0, 6.5]) f.limb(mats.lit, [u, 6.1, 0], [u, 12.8, 0], 0.22, 0.18, beam, { n: 4 });
    f.box(mats.lit, 0, 12.5, 0, w, 0.35, 0.35, beam); for (let u = -9; u <= 9; u += 2.25) for (const o of [-1, 1]) f.limb(mats.lit, [u, 5.9, o * (d / 2)], [u, 12.7, o * 0.2], 0.1, 0.1, 0x7a5c3a);
    { const G2 = 0xf0b830, y = 4.5, v = -6.5; f.limb(mats.dim, [0, 5.7, v], [0, y, v], 0.05, 0.05, G2); f.limb(mats.dim, [-1.9, y - 0.35, v], [1.9, y + 0.35, v], 0.08, 0.08, G2, { n: 4 }); for (const o of [-1, 1]) { const u = o * 1.9, h = y + o * 0.35; for (let k = 0; k < 3; k++) { const a = k * 2.1; f.limb(mats.dim, [u, h, v], [u + Math.cos(a) * 0.62, h - 1.6, v + Math.sin(a) * 0.62], 0.02, 0.02, 0xc89020); } f.lump(mats.ember, u, h - 1.58, v, 0.72, -0.24, 0.72, 0xd09a28, { n: 9, rings: 1, cut: 0, jitter: 0, dark: 1.05, light: 0.6 }); /* (ember: a pan goes altogether when the lens is against it, main.js) */ if (o < 0) for (let k = 0; k < 7; k++) f.lump(mats.dim, u + Math.cos(k) * 0.3 * (k ? 1 : 0), h - 1.6 + 0.08 * (k % 2), v + Math.sin(k) * 0.3 * (k ? 1 : 0), 0.12, 0.11, 0.12, k % 2 ? 0xa85c26 : 0xc88a3c, { n: 4, rings: 1, jitter: 0 }); else f.drum(mats.dim, u, h - 1.78, v, 0.24, 0.24, 0x5a5a64, { n: 7 }); } }
    // Chatterjack's, up on the beams: a nest of everything that shines
    { f.lump(mats.lit, -6.4, 6.3, 4.6, 1.1, 0.5, 1.1, 0x5a4630, { n: 8, rings: 1, jitter: 0.3 }); for (let k = 0; k < 10; k++) { const a = k * 2.4, r = 0.25 + (k % 3) * 0.24; f.lump(mats.ember, -6.4 + Math.cos(a) * r, 6.75, 4.6 + Math.sin(a) * r, 0.11, 0.05, 0.11, k % 4 ? 0xf0b830 : 0xe8f0f8, { n: 6, rings: 1, jitter: 0, dark: 0.75 }); } for (let k = 0; k < 4; k++) f.limb(mats.dim, [-6.9 + k * 0.4, 6.4, 5.2], [-6.95 + k * 0.42, 5.2 - k * 0.14, 5.4], 0.02, 0.02, 0xf0c848); }
  });
  for (let at = 0; at < 5; at++) change((s) => emptied(s) === at, (G) => lampLit(GRAN.lamps, 0.5, () => {
    const f = frame(GRAN.x, GRAN.z, 0, gy, G), CARD = 0xecd49c;
    for (const [i, b] of BINS.entries()) { // the boards in front come out as it goes down
      const L = [1, 0.62 - (i % 3) * 0.08, 0.38 - (i % 2) * 0.1, i % 2 ? 0.05 : 0.13, 0][at], c = frame(b.x, b.z, b.face, gy, G), h = b.h * L, e = at > 2 ? h : h - 0.08;
      if (at < 3) { planks(c, G, -BW + 0.1, BW - 0.1, 0, h, 0, 0xa88450); rail(c, G, -BW + 0.1, BW - 0.1, h - 0.1, 0); rail(c, G, -BW + 0.1, BW - 0.1, 0.42, 0); }
      if (at < 4) grain(c, G, at ? [[BW, e, at > 2 ? -0.35 : -0.02], [0.8, e + 0.1, -0.8], [0.05, e + 0.16, -BW + 0.05]] : [[BW - 0.08, e, 0.02], [1.24, e + 0.55, -0.16], [0.86, e + 0.95, -0.36], [0.3, e + 1.25, -0.56]]); // as high as it'll heap (its face, and no more of it: see BINS)
      if (at < 3) { // felt all the way up, so the lens stops short of it; and shut over the top, so nothing's ever left standing in it
        const y = at ? h : h + 1.2, a = c.P(-BW, y, 0), z = c.P(BW, y, 0), q = c.P(0, y + (at ? 0 : 2.4), -BW); G.feel(c.P(-BW, 0, 0), c.P(BW, 0, 0), z, a); G.solid.push(a.x, a.y, a.z, z.x, z.y, z.z, q.x, q.y, q.z);
        spill(c, G, i % 2 ? -0.6 : 0.5, 0.05, 0.85 - at * 0.2, 0.36 - at * 0.1); c.quad(mats.lit, [(i % 2 ? -0.6 : 0.5) - 0.24, 0, 0.03], [(i % 2 ? -0.6 : 0.5) + 0.24, 0, 0.03], [(i % 2 ? -0.6 : 0.5) + 0.24, 0.5, 0.03], [(i % 2 ? -0.6 : 0.5) - 0.24, 0.5, 0.03], 0x5a3e20);
      }
      if (!at) { const u = i % 2 ? 0.45 : -0.55; c.quad(mats.dim, [u - 0.3, 1.42, 0.05], [u + 0.3, 1.42, 0.05], [u + 0.3, 1.84, 0.05], [u - 0.3, 1.84, 0.05], CARD); for (let k = 0; k < 4; k++) c.quad(mats.dim, [u - 0.2 + k * 0.12, 1.48, 0.07], [u - 0.165 + k * 0.12, 1.48, 0.07], [u - 0.165 + k * 0.12, 1.78, 0.07], [u - 0.2 + k * 0.12, 1.78, 0.07], 0x3a2416); } // his count of it
    }
    if (at < 2) for (const [u, v, L, face, sp] of HOPPERS) { // heaped over at first, and after that only what's let go under the spout
      const h = frame(GRAN.x + u, GRAN.z + v, face, gy, G), l = L / 2, y = HOP.y + HOP.h - 0.04; if (!at) { grain(h, G, [[l, y, HOP.d], [l - 0.08, y + 0.42, HOP.d - 0.2], [l - 0.3, y + 0.74, HOP.d - 0.45]], Math.round(L)); h.quad(mats.dim, [-0.3, HOP.y + 0.2, HOP.d + 0.03], [0.3, HOP.y + 0.2, HOP.d + 0.03], [0.3, HOP.y + 0.62, HOP.d + 0.03], [-0.3, HOP.y + 0.62, HOP.d + 0.03], CARD); for (let k = 0; k < 4; k++) h.quad(mats.dim, [-0.2 + k * 0.12, HOP.y + 0.26, HOP.d + 0.05], [-0.165 + k * 0.12, HOP.y + 0.26, HOP.d + 0.05], [-0.165 + k * 0.12, HOP.y + 0.56, HOP.d + 0.05], [-0.2 + k * 0.12, HOP.y + 0.56, HOP.d + 0.05], 0x3a2416); }
      if (sp !== null) spill(h, G, sp, 0.03, 1.0 - at * 0.3, 0.3 - at * 0.1);
    }
    [[7.6, 6.8, 1], [-7.6, 6.8, 1.04], [6.8, 6.8, 0.95], [-7.6, -6.8, 1], [3.5, -6.8, 0.95], [-6.8, 6.8, 0.92], [6.0, 6.8, 1.02], [-6.8, -6.8, 0.95]].slice(0, [8, 5, 3, 1, 0][at]).forEach(([u, v, s], k) => { sack(f, u, v, s, k % 3 ? 0xd8bc84 : 0xc8a870, 0); f.feel(u, 0, v, 0.8, 0.85, 0.7); }); // one high, along the foot of the wall
    if (at < 3) [[8.3, 0x7a2a24, 5], [8.35, 0x2a4a6a, 7], [8.0, 0x5a6a2a, 4]].forEach(([u, c, n], j) => { for (let k = 0; k < n; k++) f.box(mats.dim, u, 0.24 + k * 0.15, -4.6 - j * 0.75, 0.62, 0.13, 0.48, k % 2 ? c : 0xe8d8b0, { ry: noise(k, j) * 0.5 }); });
    if (!at) f.lump(mats.ember, 7.5, 1.45, -4.4, 0.08, 0.15, 0.08, 0xffd068, { n: 4, rings: 1, jitter: 0, dark: 0.9 }); // his candle
    if (at && at < 4) for (let k = 0, N = 44 - at * 9; k < N; k++) { const n = noise(k, 5), a = k * 2.4, t = k / N, r = 0.7 * (1 - t); f.box(mats.dim, 4.1 + Math.cos(a) * r, 0.02 + t * 0.55, -3.0 + Math.sin(a) * r, 0.4, 0.035, 0.27, C(CARD).multiplyScalar(0.62 + n * 0.45), { ry: a, rz: 0.35 + (n - 0.5) * 0.7 }); } // his cards, off every bin: they'll do for kindling
    if (at > 2) { f.limb(mats.lit, [-3.4, 0.45, 7.05], [-3.2, 2.0, 7.2], 0.035, 0.03, 0xc8a468); f.stem(mats.dim, -3.43, 0.0, 7.02, 0.26, 0.07, 0.55, 0xd8b45c, { n: 6, cap: true }); } // the broom
    if (at === 3) for (const [u, v, r] of [[-2.2, 6.3, 0.5], [-1.7, 6.6, 0.3]]) f.lump(mats.dim, u, 0, v, r, r * 0.36, r, 0xdcbc74, { n: 7, rings: 1, cut: 0, jitter: 0.2 }); // and what it's swept up
    if (at === 4) { f.quad(mats.dim, [-1.45, 0.08, 7.3], [1.45, 0.08, 7.3], [2.1, 0.08, 3.6], [-0.8, 0.08, 3.6], 0xf4dca4); f.drum(mats.dim, 6.5, 1.04, -4.2, 0.13, 0.2, 0x4a7aa0, { n: 7 }); for (let k = 0; k < 5; k++) { f.limb(mats.dim, [6.5, 1.2, -4.2], [6.5 + Math.cos(k * 1.3) * 0.16, 1.52 + (k % 2) * 0.1, -4.2 + Math.sin(k * 1.3) * 0.16], 0.012, 0.012, 0x5a9a40); f.lump(mats.dim, 6.5 + Math.cos(k * 1.3) * 0.16, 1.55 + (k % 2) * 0.1, -4.2 + Math.sin(k * 1.3) * 0.16, 0.07, 0.06, 0.07, k % 2 ? 0xf8e070 : 0xf4f0e4, { n: 5, rings: 1, jitter: 0 }); } } // the sun in at the doors; and somebeast's put cowslips on his desk
  }, G));
  {
    const { x, z, d } = GRAN, f = frame(x, z, 0, gy);
    // outside: eaves trimmed with gold, lamps at the gallery's head
    for (const o of [-1.9, 1.9]) { f.box(mats.wood, o, 2.5, d / 2 + 0.45, 0.1, 0.1, 0.8, 0x6a4c2c); f.lump(mats.ember, o, 2.2, d / 2 + 0.75, 0.15, 0.2, 0.15, 0xffc050, { n: 5, rings: 1, jitter: 0, dark: 0.85 }); f.lump(mats.cloth, o, 2.45, d / 2 + 0.75, 0.2, 0.09, 0.2, 0xf0b830, { n: 5, rings: 1, jitter: 0 }); }
    // the tally-board, till it's his no longer
    early.push((G) => { const f = frame(x, z, 0, gy, G); f.box(mats.cloth, 0, 4.5, d / 2 + 0.24, 1.5, 1.0, 0.06, 0xecd49c); for (let k = 0; k < 5; k++) f.limb(mats.cloth, k === 4 ? [-0.55, 4.7, d / 2 + 0.3] : [-0.48 + k * 0.26, 4.65, d / 2 + 0.3], k === 4 ? [0.55, 5.3, d / 2 + 0.3] : [-0.48 + k * 0.26, 5.36, d / 2 + 0.3], 0.035, 0.035, 0x3a2416); });
    change((s) => s.weeks < 1, (G) => { for (const d of early) d(G); }); // (the hill as he had it)
    // and its doors, once they're open: back flat against the wall, a stone at the foot of each
    change((s) => s.open('way/barn/granary'), (G) => { const f = frame(x, z, 0, gy, G); for (const o of [-1, 1]) { f.box(mats.wood, o * 2.5, 0.05, d / 2 + 0.33, 1.55, 3.2, 0.12, 0x6a5038, { tex: 1.2 }); for (const y of [0.5, 2.5]) f.box(mats.wood, o * 2.5, y, d / 2 + 0.41, 1.45, 0.16, 0.06, 0x4e3a28); f.lump(ROCK, o * 2.0, 0, d / 2 + 0.55, 0.2, 0.2, 0.16, 0xc4c2b2, { n: 6, rings: 1 }); } });
    // the barrow at the ramp's foot: laden while there's grain to carry down; and, when there isn't, stood up on its nose
    for (const full of [true, false]) change((s) => (full ? emptied(s) > 0 && emptied(s) < 4 : emptied(s) > 3), (G) => {
      const bx = 98.7, bz = -31.7, f = frame(bx, bz, 2.5, height(bx, bz), G), W = 0x9a7444, up = full ? 0 : 1.05, R = ([u, y, v]) => [u, 0.3 + (y - 0.3) * Math.cos(up) + (v - 0.85) * -Math.sin(up), 0.85 + (v - 0.85) * Math.cos(up) + (y - 0.3) * Math.sin(up)], bar = (a, b, r, c) => f.limb(mats.wood, R(a), R(b), r, r, c, { n: 4 });
      f.stem(mats.wood, 0, 0.0, 0.85, 0.3, 0.3, 0.6, 0x6a4c30, { n: 8 }); for (const o of [-1, 1]) { bar([o * 0.12, 0.3, 0.85], [o * 0.42, 0.62, -1.15], 0.05, 0xc8a468); bar([o * 0.36, 0.5, -0.55], [o * 0.38, 0.0, -0.6], 0.045, W); }
      const T = [[-0.34, 0.42, 0.55], [0.34, 0.42, 0.55], [0.4, 0.5, -0.6], [-0.4, 0.5, -0.6]].map(R), S = [[-0.5, 0.86, 0.75], [0.5, 0.86, 0.75], [0.56, 0.94, -0.72], [-0.56, 0.94, -0.72]].map(R); f.quad(mats.wood, T[0], T[1], T[2], T[3], W, { both: true }); for (let k = 0; k < 4; k++) f.quad(mats.wood, T[k], T[(k + 1) % 4], S[(k + 1) % 4], S[k], tint(W, k / 4, 0.16), { both: true });
      if (full) { sack(f, -0.05, 0.25, 0.82, 0xd8bc84, 0.5); sack(f, 0.08, -0.35, 0.86, 0xc8a870, 0.52); sack(f, 0.95, -0.5, 0.95); } f.feel(0, -0.1, full ? 0 : 0.5, 0.95, 1.0, full ? 1.8 : 0.9);
    });
  }

  // ---- the Carr: the Carr folk's houses on their stilts, their landing, and what they mend there
  const ROSE = [0xe8344a, 0xf4a8b8, 0xf4f0e0], roses = (f, pts, s = 1) => pts.forEach(([u, w, v], k) => { f.lump(mats.cloth, u, w, v, 0.11 * s, 0.1 * s, 0.07 * s, ROSE[k % 3], { n: 5, rings: 1, jitter: 0, dark: 0.85 }); f.lump(mats.cloth, u + 0.12 * s, w - 0.06 * s, v, 0.07 * s, 0.05 * s, 0.04 * s, 0x3ea048, { n: 4, rings: 1, jitter: 0 }); });
  const coracle = (x, z, a, y, { over = false, G = B } = {}) => { // withies and tarred cloth, roses round it; keel up when it's drying
    const f = frame(x, z, a, y, G), TAR = 0x262430;
    if (over) { f.lump(mats.cloth, 0, 0, 0, 0.95, 0.6, 1.1, TAR, { n: 9, rings: 2, cut: 0, jitter: 0, dark: 0.8, light: 1.5 }); f.limb(mats.wood, [-0.95, 0.06, 0], [0.95, 0.06, 0], 0.05, 0.05, 0xc89a5a); roses(f, [[-0.5, 0.42, 0.66], [0, 0.46, 0.82], [0.5, 0.42, 0.66]], 1.5); f.feel(0, -0.1, 0, 1.5, 0.6, 1.7); return; }
    f.stem(mats.cloth, 0, 0, 0, 0.62, 1.0, 0.5, TAR, { n: 10, dark: 0.9 }); f.stem(mats.wood, 0, 0.06, 0, 0.6, 0.92, 0.4, 0xb08a54, { n: 10 }); f.drum(mats.wood, 0, -0.01, 0, 0.62, 0.08, 0x9a7848, { n: 10, r1: 0.62 });
    for (let k = 0; k < 10; k++) { const p = k / 10 * Math.PI * 2, q = (k + 1) / 10 * Math.PI * 2; f.limb(mats.wood, [Math.cos(p), 0.5, Math.sin(p)], [Math.cos(q), 0.5, Math.sin(q)], 0.055, 0.055, 0xd8aa64); }
    f.box(mats.wood, 0, 0.36, 0, 1.8, 0.07, 0.4, 0xc8985a); roses(f, [[-0.45, 0.27, 0.8], [0, 0.27, 0.92], [0.45, 0.27, 0.8]], 1.25); f.limb(mats.wood, [-0.5, 0.42, -0.5], [0.7, 0.56, 1.3], 0.035, 0.035, 0xe0b878); f.box(mats.wood, 0.76, 0.5, 1.45, 0.22, 0.05, 0.42, 0xe0b878);
  };
  /** Somewhere to put a coracle in: three planks on posts, and a mooring post with a rose on it. */
  const jetty = (x, z, a, water) => {
    const f = frame(x, z, a, water);
    for (const u of [-0.5, 0, 0.5]) f.box(mats.wood, u, 0.06, 1.7, 0.46, 0.1, 3.7 + u * 0.3, 0xb08a58, { ry: 0 });
    for (const [u, v] of [[-0.72, 0.6], [0.72, 0.6], [-0.72, 3.2]]) f.stem(mats.wood, u, -1.8, v, 0.1, 0.08, 2.15, 0x8a6a44, { n: 5, cap: true });
    f.stem(mats.wood, 0.78, -1.8, 3.2, 0.13, 0.11, 3.0, 0x1e1c26, { n: 6, cap: C(0xe8c878) }); roses(f, [[0.78, 0.72, 3.34]], 1.2); f.limb(mats.cloth, [0.78, 0.95, 3.2], [0.3, 0.2, 3.5], 0.035, 0.03, 0xd8c890);
    f.feel(0, -0.3, 1.7, 1.5, 0.46, 3.8);
    for (const u of [-0.5, 0, 0.5]) f.quad(mats.wood, [u - 0.23, 0.165, 0.05], [u + 0.23, 0.165, 0.05], [u + 0.23, f.ground(u, -1.35) - 0.05, -1.35], [u - 0.23, f.ground(u, -1.35) - 0.05, -1.35], 0xa8824f, { solid: true }); // and boards up onto it from the bank
  };
  const stiltHouse = (x, z, a, s = 1) => {
    const y = height(x, z), deck = WATER.carr + 2.1 * s, f = frame(x, z, a, deck);
    for (const [u, v] of [[-1.7, -1.5], [1.7, -1.5], [-1.7, 1.6], [1.7, 1.6]]) { f.stem(mats.wood, u * s, y - deck - 0.4, v * s, 0.19, 0.15, deck - y + 0.4, 0x7a6448, { n: 5, solid: true }); }
    for (const [p, q] of [[[-1.7, -1.5], [-1.7, 1.6]], [[1.7, 1.6], [1.7, -1.5]]]) f.limb(mats.wood, [p[0] * s, WATER.carr - deck + 0.2, p[1] * s], [q[0] * s, -0.2, q[1] * s], 0.07, 0.07, 0x8a6e48);
    f.box(mats.wood, 0, -0.18, 0.15 * s, 4.5 * s, 0.18, 4.4 * s, 0xa07e50, { solid: true, bottom: true });
    f.stem(mats.wood, 0, 0, -0.3 * s, 1.55 * s, 1.5 * s, 1.55 * s, 0xc8a068, { n: 8, tex: 0.7, solid: true }); // wattle walls
    f.stem(mats.grass, 0, 1.25 * s, -0.3 * s, 2.35 * s, 1.5 * s, 0.95 * s, 0xd8b45c, { n: 9, tex: 0.9, dark: 0.66 }); f.stem(mats.grass, 0, 2.2 * s, -0.3 * s, 1.5 * s, 0.16 * s, 1.45 * s, 0xe4c26a, { n: 9, tex: 0.9, dark: 0.95 }); f.stem(mats.grass, 0, 3.5 * s, -0.3 * s, 0.3 * s, 0.12 * s, 0.4 * s, 0x9a7a44, { n: 6, cap: true }); // reed thatch
    for (let k = 0; k < 8; k++) { const t = k / 8 * Math.PI * 2 + 0.4; f.card(Math.cos(t) * 2.15 * s, 0.72 * s, -0.3 * s + Math.sin(t) * 2.15 * s, 1.7 * s, 0.75 * s, 'grass', 0xe0c878, { ry: Math.PI / 2 - t, lean: -0.5 }); }
    f.box(mats.cloth, 0, 0, 1.12 * s, 0.86 * s, 1.25 * s, 0.14, 0x26222c); f.box(mats.wood, 0, 1.22 * s, 1.16 * s, 1.05 * s, 0.12, 0.2, 0x8a6436); roses(f, [[-0.24 * s, 0.9 * s, 1.21 * s], [0.12 * s, 0.98 * s, 1.21 * s], [-0.1 * s, 0.5 * s, 1.21 * s], [0.22 * s, 0.42 * s, 1.21 * s]], 1.1); // a black door with roses on it
    for (const v of [0.22, 0.8]) f.box(mats.wood, 0, v * s, 1.2 * s, 0.8 * s, 0.09, 0.05, 0x4a4250); for (const o of [-1, 1]) f.box(mats.wood, o * 0.47 * s, 0, 1.15 * s, 0.1, 1.25 * s, 0.18, 0x8a6436); f.lump(mats.cloth, 0.3 * s, 0.6 * s, 1.23 * s, 0.05, 0.05, 0.04, 0xd8a848, { n: 5, rings: 1, jitter: 0 }); // its jambs and its latch: it's a door, and it's shut (a black hole with roses round it was a way in)
    for (const u of [-0.86, 0.86]) f.lump(mats.ember, u * s, 0.95 * s, 0.86 * s, 0.2 * s, 0.2 * s, 0.16 * s, 0xffc24a, { n: 6, rings: 1, jitter: 0, dark: 0.9 }); // a light in each window
    { const p = f.P(1.3 * s, 0, 1.2 * s); hung(p.x, deck - 0.75, p.z, deck - 0.18); } // and one under the floor, for whoever's coming home by water (it was so dark there she couldn't see who was swinging at her, 12-26)
    for (const u of [-0.32, 0.32]) f.limb(mats.wood, [u, y - deck, 3.4 * s], [u, 0.1, 2.3 * s], 0.06, 0.06, 0xb89058); for (let k = 1; k < 6; k++) f.limb(mats.wood, [-0.32, (y - deck) * (1 - k / 6), (3.4 - k * 0.18) * s], [0.32, (y - deck) * (1 - k / 6), (3.4 - k * 0.18) * s], 0.045, 0.045, 0xd8b070);
    { const q = f.P(0, 0, 2.85 * s), r2 = f.P(0, 0, 3.6 * s); void q; void r2; f.quad(mats.wood, [-0.4, y - deck, 3.6 * s], [0.4, y - deck, 3.6 * s], [0.4, 0, 2.3 * s], [-0.4, 0, 2.3 * s], 0x8a6a40, { solid: true }); } // the ladder's boards: a step she can walk up
    f.limb(mats.wood, [-2.1 * s, 0, 2.2 * s], [-2.1 * s, 1.1, 2.2 * s], 0.06, 0.05, 0x9a7a4c); f.limb(mats.wood, [2.1 * s, 0, 2.2 * s], [2.1 * s, 1.1, 2.2 * s], 0.06, 0.05, 0x9a7a4c); for (const [p, q] of [[-2.1, -0.6], [0.6, 2.1]]) f.limb(mats.cloth, [p * s, 1.0, 2.2 * s], [q * s, 0.9, 2.2 * s], 0.03, 0.03, 0xd8c890);
  };
  /** The one she can go into, by the way out of the hedge to the Carr. Somebeast lives here, about as tall as a shrew, and has gone for more
   *  withies: the door's half plaited, the kettle's on. Its walls are felt from both sides; what's outside of them is a shell, off while she's in. */
  const stiltHome = (x, z, a) => {
    const y = height(x, z), deck = y + 1.3, c = -0.3, R = 2.05, G = shell((p) => { const u = (p.x - x) * Math.cos(a) - (p.z - z) * Math.sin(a), v = (p.x - x) * Math.sin(a) + (p.z - z) * Math.cos(a); return Math.hypot(u, v - c) < R + 0.05 && p.y > deck - 0.6 && p.y < deck + 2.4; });
    const f = frame(x, z, a, deck), g = frame(x, z, a, deck, G), at = (t, r, h) => [Math.cos(t) * r, h, c + Math.sin(t) * r], T = (k) => Math.PI / 2 + k * Math.PI / 5, d = Math.PI / 10, W = 2 * R * Math.sin(d), wall = (k, r) => at(T(k), r * Math.cos(d), 0), OUTER = [C(0x8a6c44), C(0x8a6c44), C(0xd0a870), C(0xd0a870)], INNER = [C(0x7a603c), C(0x7a603c), C(0xb89460), C(0xb89460)];
    for (const [u, v] of [[-2, -2], [2, -2], [-2, 2.1], [2, 2.1]]) f.stem(mats.wood, u, y - deck - 0.4, v, 0.19, 0.15, deck - y + 0.4, 0x7a6448, { n: 5, solid: true });
    f.box(mats.wood, 0, -0.18, 0.05, 5.0, 0.18, 5.0, 0xa07e50, { solid: true, bottom: true });
    for (let k = 1; k < 10; k++) { const l = T(k) + d, r = T(k) - d; g.quad(mats.wood, at(l, R, 0), at(r, R, 0), at(r, R, 1.75), at(l, R, 1.75), OUTER, { tex: 0.7 }); f.quad(mats.wood, at(r, R - 0.12, 0), at(l, R - 0.12, 0), at(l, R - 0.12, 1.75), at(r, R - 0.12, 1.75), INNER, { tex: 0.7 }); const [u, h, v] = wall(k, R - 0.06); f.feel(u, h, v, W, 1.9, 0.2, Math.PI / 2 - T(k)); } // wattle, all round but where the door goes
    for (const s of [-1, 1]) f.stem(mats.wood, s * W / 2, 0, c + R * Math.cos(d) - 0.06, 0.09, 0.08, 1.75, 0x8a6436, { n: 5 }); g.box(mats.wood, 0, 1.62, c + R * Math.cos(d), W + 0.3, 0.14, 0.24, 0x8a6436); roses(g, [[-0.5, 1.72, 1.8], [-0.24, 1.76, 1.8], [0.3, 1.72, 1.8]], 1.1); // the doorway, roses over it
    g.stem(mats.grass, 0, 1.5, c, 2.95, 1.85, 1.15, 0xd8b45c, { n: 9, tex: 0.9, dark: 0.66 }); g.stem(mats.grass, 0, 2.62, c, 1.85, 0.18, 1.6, 0xe4c26a, { n: 9, tex: 0.9, dark: 0.95 }); g.stem(mats.grass, 0, 4.1, c, 0.34, 0.13, 0.42, 0x9a7a44, { n: 6, cap: true });
    for (let k = 0; k < 9; k++) { const t = k / 9 * Math.PI * 2 + 0.4; if (Math.sin(t) < 0.9) g.card(Math.cos(t) * 2.7, 0.92, c + Math.sin(t) * 2.7, 1.9, 0.8, 'grass', 0xe0c878, { ry: Math.PI / 2 - t, lean: -0.5 }); }
    for (const k of [3, 7]) { const [u, , v] = wall(k, R + 0.02), q = Math.PI / 2 - T(k); g.box(mats.ember, u, 0.75, v, 0.5, 0.46, 0.06, 0xffc24a, { ry: q }); g.box(mats.wood, u, 0.75, v, 0.06, 0.46, 0.1, 0x6a4c2c, { ry: q }); g.box(mats.wood, u, 0.95, v, 0.5, 0.05, 0.1, 0x6a4c2c, { ry: q }); }
    for (const u of [-0.42, 0.42]) f.limb(mats.wood, [u, y - deck, 3.95], [u, 0.06, 2.5], 0.06, 0.06, 0xb89058); for (let k = 1; k < 7; k++) f.limb(mats.wood, [-0.42, (y - deck) * (1 - k / 7) + 0.03, 3.95 - k * 0.207], [0.42, (y - deck) * (1 - k / 7) + 0.03, 3.95 - k * 0.207], 0.045, 0.045, 0xd8b070); f.quad(mats.wood, [-0.55, y - deck, 3.95], [0.55, y - deck, 3.95], [0.55, 0, 2.5], [-0.55, 0, 2.5], 0x8a6a40, { solid: true });
    // the door, leant by the doorway where it's being made: its stakes all set, the withies wove up it as far as the latch, and more in a heap
    { const D = (u, h) => [-1.62 + u * 0.8, 0.02 + h, 2.12 - h * 0.2 - u * 0.12]; for (let k = 0; k < 6; k++) g.limb(mats.wood, D(k / 5 - 0.5, 0), D(k / 5 - 0.5, 1.5), k % 5 ? 0.028 : 0.05, k % 5 ? 0.02 : 0.045, k % 5 ? 0xc89a5a : 0x9a7444, { n: 4 }); g.limb(mats.wood, D(-0.54, 0.05), D(0.54, 0.05), 0.045, 0.045, 0x9a7444, { n: 4 });
      for (let j = 0; j < 8; j++) for (let k = 0; k < 5; k++) { const o = (j + k) % 2 ? 0.05 : -0.03, A = D(k / 5 - 0.5, 0.13 + j * 0.085), Z = D((k + 1) / 5 - 0.5, 0.13 + j * 0.085); A[2] += o; Z[2] -= o - 0.02; g.limb(mats.wood, A, Z, 0.042, 0.042, j % 3 ? 0xd8b070 : 0x8a9a48, { n: 3 }); } g.limb(mats.wood, D(0.5, 0.8), [-1.0, 1.0, 2.35], 0.03, 0.012, 0xd8b070, { n: 3 }); g.limb(mats.wood, D(0.5, 0.8), [-0.98, 0.78, 2.42], 0.03, 0.012, 0x8a9a48, { n: 3 });
      for (let k = 0; k < 7; k++) f.limb(mats.wood, [1.2 + k * 0.09, 0.05 + (k % 3) * 0.05, 1.95 + (k % 2) * 0.12], [2.3 + (k % 3) * 0.06, 0.05 + (k % 2) * 0.07, 1.5 + k * 0.07], 0.032, 0.014, k % 3 ? 0xb8a050 : 0x8a9a48, { n: 3 }); }
    // and inside: a pot of embers with the kettle over it, a bed, a coat on its peg
    { const u = -0.35, v = -1.25; f.stem(mats.cloth, u, 0, v, 0.24, 0.36, 0.26, 0xb86a48, { n: 8, cap: C(0x2a1a14) }); f.lump(mats.ember, u, 0.25, v, 0.25, 0.07, 0.25, 0xff8a30, { n: 6, rings: 1, jitter: 0.3, dark: 0.7 }); f.feel(u, 0, v, 0.6, 0.5, 0.6);
      f.limb(mats.cloth, [u, 2.6, v], [u, 0.96, v], 0.02, 0.02, 0x3a3634, { n: 3 }); f.limb(mats.cloth, [u, 0.98, v], [u + 0.07, 0.9, v], 0.025, 0.025, 0x3a3634, { n: 3 }); f.lump(mats.cloth, u, 0.62, v, 0.2, 0.16, 0.2, 0x3a3a46, { n: 8, rings: 2, jitter: 0, light: 1.5 }); f.limb(mats.cloth, [u + 0.16, 0.6, v], [u + 0.34, 0.76, v], 0.05, 0.03, 0x3a3a46, { n: 4 }); for (const s of [-1, 1]) f.limb(mats.cloth, [u + s * 0.17, 0.7, v], [u, 0.92, v], 0.018, 0.018, 0x8a7a5a, { n: 3 }); f.lump(mats.cloth, u, 0.79, v, 0.045, 0.045, 0.045, 0xc8a050, { n: 4, rings: 1, jitter: 0 }); }
    { const u = 1.15, v = -0.75, HUE = [0xa84a3a, 0x3a5a7a, 0xb89040, 0x5a7a48, 0xc0b090, 0x7a4a68]; f.box(mats.wood, u, 0, v, 0.62, 0.24, 1.02, 0x8a6436); f.box(mats.wood, u, 0.2, v - 0.5, 0.62, 0.34, 0.07, 0x9a7444); f.lump(mats.cloth, u, 0.27, v - 0.34, 0.22, 0.09, 0.13, 0xe8e0cc, { n: 6, rings: 1 }); for (let i = 0; i < 3; i++) for (let j = 0; j < 4; j++) f.quad(mats.cloth, [u - 0.33 + i * 0.22, 0.3 - (i ? 0 : 0.02), v - 0.16 + (j + 1) * 0.17], [u - 0.11 + i * 0.22, 0.3, v - 0.16 + (j + 1) * 0.17], [u - 0.11 + i * 0.22, 0.31, v - 0.16 + j * 0.17], [u - 0.33 + i * 0.22, 0.31, v - 0.16 + j * 0.17], HUE[(i * 2 + j * 3) % 6]); f.feel(u, 0, v, 0.6, 0.34, 1.0); } // it's a very small bed
    { const [u, , v] = wall(9, R - 0.2), q = Math.PI / 2 - T(9), h = frame(f.P(u, 0, v).x, f.P(u, 0, v).z, a + q, deck); h.limb(mats.wood, [0, 1.22, 0.1], [0, 1.26, -0.1], 0.03, 0.03, 0x6a4c2c, { n: 4 }); h.stem(mats.cloth, 0, 0.62, -0.06, 0.2, 0.1, 0.52, 0x3a6a5a, { n: 6, dark: 0.7 }); for (const s of [-1, 1]) h.limb(mats.cloth, [s * 0.1, 1.08, -0.06], [s * 0.2, 0.76, -0.05], 0.06, 0.05, 0x3a6a5a, { n: 4 }); h.lump(mats.cloth, 0, 1.14, -0.07, 0.1, 0.05, 0.07, 0xd0a040, { n: 5, rings: 1, jitter: 0 }); }
    { const [u, , v] = wall(3, R - 0.26); f.stem(mats.wood, -1.15, 0, 0.35, 0.17, 0.19, 0.3, 0x9a7444, { n: 6, cap: true }); void u; void v; crock(f, -1.32, -0.75, 0.9, 0xc87848, 0); crock(f, -1.05, -1.2, 0.7, 0xe0d0a8, 0); basket(f, 0.55, -1.75, 0.6, 0xa03a2a, 0); }
    hung(...f.P(0.45, 1.62, -0.35).toArray(), deck + 2.7);
  };
  const huts = [[119.4, 70.6, -1.9, 1], [103.6, 71.2, 2.2, 0.92], [139.6, 67.4, -2.4, 1.05], [152.4, 58, -1.9, 0.9]].map(([x, z, a, s]) => { stiltHouse(x, z, a, s); return { x, z, r: 2.4 * s, y0: WATER.carr + 2.1 * s - 0.3, y1: WATER.carr + 5.6 * s }; }); // and the round of air each has to itself: the lens keeps out of it (main.js)
  stiltHome(146, 37.6, -0.6); huts.push({ x: 146, z: 37.6, r: 3, y0: height(146, 37.6) + 0.8, y1: height(146, 37.6) + 5.4 });
  // The ways out of the hedge to the Carr. Every gap between two bushes looked like the next (12-26): so where the path goes out there's an arch,
  // withies set in the ground and bent over, with leaves on them still, a lantern hung in it, and another out in the Carr to be going on to.
  const withyArch = (x, z, a, on) => {
    const f = frame(x, z, a), W = 1.45;
    for (const o of [-0.24, 0.24]) for (const s of [-1, 1]) { const g0 = f.ground(s * W, o); let p = [s * W, g0 - 0.3, o]; for (const [u, h] of [[1.02, 1.0], [0.92, 1.9], [0.62, 2.55], [0, 2.85]]) { const q = [s * W * u, g0 * (1 - h / 2.85) + h, o]; f.limb(mats.wood, p, q, 0.075, 0.065, 0xa8885a, { n: 5 }); p = q; } }
    for (const s of [-1, 1]) for (const [u, h] of [[1.01, 0.75], [0.95, 1.6], [0.72, 2.35]]) f.limb(mats.wood, [s * W * u, h, -0.32], [s * W * u, h, 0.32], 0.045, 0.045, 0xc8a468, { n: 4 });
    for (let k = 0; k < 9; k++) { const t = k / 8 * Math.PI, u = -Math.cos(t) * W * 1.05, h = 0.6 + Math.sin(t) * 2.35; f.card(u, h - 0.45, (k % 2 ? 0.3 : -0.3), 0.95, 1.0, 'spray', leafCol(0x9cc048, x + k, z), { ry: k * 0.7, lean: 0.1 }); }
    const l = f.P(0, 2.3, 0); hung(l.x, l.y, l.z, l.y + 0.55); const r = f.P(W * 1.0, 1.25, 0.12); rag(r.x, r.y, r.z, a - 0.5, 1.2);
    if (on) lantern(on[0], on[1], Math.max(height(on[0], on[1]), WATER.carr - 0.3), 1.9);
  };
  withyArch(149.2, 43.4, 0, [151.9, 50.6]); withyArch(101.1, 43.4, 0, [103.4, 48.4]);
  lantern(112.5, 61.8, height(112.5, 61.8), 1.9); // and one by the Carr folk's stones, lit or cold, for the last of the way
  // and after dark a lantern along it here and there, on the one side and the other: it was a tunnel
  for (const [x, z] of [[-146, 33.7], [-122, 38.4], [-98, 33.7], [-56, 38.4], [-30, 33.8], [46, 33.2], [74.6, 33.2], [97, 38.9], [122, 33.5], [140.8, 33.8]]) lantern(x, z, height(x, z), 2);
  {
    for (let k = 0; k < 9; k++) { // boards laid from the culvert's back to the landing
      const x = 107.6 + k * 0.3 + (k % 2) * 0.1, z = 58.2 - k * 1.15 + 1.6; if (height(x, z) < WATER.carr + 0.25) { box(mats.wood, x, WATER.carr - 0.02, z, 1.9, 0.14, 0.94, tint(0xa88858, noise(k, 2)), { ry: 0.25 + (noise(k, 5) - 0.5) * 0.2 }); for (const o of [-0.8, 0.8]) B.stem(mats.wood, x + o, height(x, z) - 0.2, z, 0.08, 0.07, WATER.carr - height(x, z) + 0.55, C(0x6a5436), { n: 4, solid: false }); } }
    for (let k = -1; k < 7; k++) { const at = (q, u) => { const x = 107.6 + q * 0.3 - u, z = 59.8 - q * 1.15; return V(x, u < 1 ? WATER.carr + 0.11 : height(x, z) - 0.05, z); }; B.quad(mats.grass, at(k, 2.4), at(k, 0.9), at(k + 1, 0.9), at(k + 1, 2.4), C(0x5a5238), true, 2); } // silt banked up against them on the culvert's side: they lay across its mouth like a kerb, half a pace high, and shut her in
    for (let k = -1; k < 9; k++) { const at = (q, u) => { const x = 107.6 + q * 0.3 + u, z = 59.8 - q * 1.15; return V(x, u < 1.4 ? WATER.carr + 0.09 : height(x, z) - 0.05, z); }; B.quad(mats.wood, at(k + 1, 2.7), at(k + 1, 0.85), at(k, 0.85), at(k, 2.7), tint(0x6a5a3c, noise(k, 8)), true, 1.4); } // and on the other a slope of old boards going down under the water, so she can wade up onto them
    coracle(107.4, 69.2, 0.6, WATER.carr - 0.1); coracle(116.6, 68.6, 0.4, height(116.6, 68.6), { over: true }); coracle(136.6, 71, 2.4, WATER.carr - 0.1);
    const f = frame(108.2, 67.6, 0.6); for (const u of [-1.2, 1.2]) f.stem(mats.wood, u, -0.3, 0, 0.07, 0.05, 1.9, 0x8a6e48, { n: 4 }); f.limb(mats.wood, [-1.3, 1.5, 0], [1.3, 1.5, 0], 0.05, 0.05, 0x9a7a4c); for (let k = 0; k < 6; k++) { const u = -1 + k * 0.4; f.limb(mats.cloth, [u, 1.46, 0], [u + 0.03, 0.95, 0.02], 0.1, 0.02, k % 2 ? 0x9ab8c8 : 0xc8d4d8, { n: 4 }); } // fish drying
    for (const [x, z] of [[105.2, 63.2], [118.6, 64.4], [109.4, 71]]) { const g = frame(x, z, x, Math.max(height(x, z), WATER.carr - 0.2)); for (let k = 0; k < 4; k++) g.limb(mats.wood, [Math.cos(k * 1.57) * 0.45, 0, Math.sin(k * 1.57) * 0.45], [0, 1.2, 0], 0.04, 0.03, 0xc89a5a); g.stem(mats.wood, 0, 0.2, 0, 0.34, 0.2, 0.6, 0xb08a50, { n: 6, tex: 0.5 }); } // fish traps, stood to drain
    scatter('k', 6.2, (x, z, n) => { const h = height(x, z); if (n > 0.4 && h < WATER.carr - 0.05 && Math.hypot(x - 112, z - 63) > 7 && Math.abs(z - CAUSE.z) > 4) for (let k = 0; k < 3; k++) B.card(F, x + (k - 1) * 0.8, h - 0.1, z + noise(k, x) - 0.5, 1.5, 2.3 + n * 0.9, TILES.reed, leafCol(0xb0bc58, x, z), { ry: k * 1.1 + n * 6, foot: 0.45 }); }, 53);
  }

  // ---- Heronsholme: Stillwater's shore. It stands, and things come
  {
    const { x, z } = ISLE, f = frame(x, z, 0);
    for (const [u, v, h] of [[-6.6, -4.6, 1.5], [-8.2, 0.4, 1.1], [-6.0, 5.4, 1.7], [7.4, 4.0, 1.3], [8.6, -2.2, 1.6]]) { f.stem(mats.wood, u, f.ground(u, v) - 0.3, v, 0.14, 0.1, h + 0.6, 0x6a5e4e, { n: 5, lean: 0.25, dir: u, cap: C(0x9a8e78) }); } // the posts of a landing nobeast lands at now
    for (let k = 0; k < 16; k++) { const a = k * 2.4, r = 1 + noise(k, 5) * 2.6, u = 4.2 + Math.cos(a) * r, v = -3.8 + Math.sin(a) * r * 0.7, w = f.ground(u, v); f.limb(mats.cloth, [u, w + 0.05, v], [u + Math.cos(k) * 0.45, w + 0.05, v + Math.sin(k) * 0.45], 0.035, 0.015, 0xf4f0e0); if (k % 4 === 0) f.lump(mats.cloth, u, w + 0.09, v, 0.13, 0.1, 0.16, 0xe8e4d0, { n: 5, rings: 1 }); } // fish bones, and other bones
    for (const [u, v, a] of [[-2.6, 3.2, 0.4], [1.4, 4.4, 2], [5.6, 1.8, 1.2], [-4.4, -2.4, 3]]) f.limb(mats.cloth, [u, f.ground(u, v) + 0.04, v], [u + Math.cos(a) * 0.9, f.ground(u, v) + 0.09, v + Math.sin(a) * 0.9], 0.07, 0.01, 0x9ab0c8); // a feather, long as she is
    for (let k = 0; k < 9; k++) { const a = k * 0.7 + 0.2; tuft(x + Math.cos(a) * 5.4, z + Math.sin(a) * 4.4, 1.5, 0.9, k % 3 ? 'grass' : 'flower', C(0xb8cc70), { cross: k % 2 === 0 }); }
    coracle(x - 8.4, z - 3.4, 1.2, WATER.pond - 0.32); // somebeast rowed over once
    // Where his shallows give out there's a lip to it, all the way round: stones somebeast rolled there, shoulder to shoulder, with weed on their feet and herons' white on
    // their heads. They hold, where they're seen (she walked off it into the deep three times, 12-26). In the one gap, where the boats come in, they're flat and just awash.
    const L = []; for (let k = 0; k < 360; k++) { const a = k / 180 * Math.PI, c = Math.cos(a) * 1.25, s = Math.sin(a); let r = 5; while (r < 13 && WATER.pond - height(x + c * r, z + s * r) < 0.66) r += 0.1; const p = [x + c * r, z + s * r], q = L[L.length - 1]; if (!q || Math.hypot(p[0] - q[0], p[1] - q[1]) > 0.94 && (k < 180 || Math.hypot(p[0] - L[0][0], p[1] - L[0][1]) > 0.5)) L.push(p); }
    L.forEach(([a, b], k) => { const [c, d] = L[(k + 1) % L.length], n = noise(k * 1.7, 4), m = noise(5, k * 1.3), low = Math.hypot(a - (x - 9.1), b - (z - 2.9)) < 2.0, y = height(a, b) - 0.25, top = WATER.pond + (low ? 0.05 : 0.24 + 0.26 * n);
      B.lump(ROCK, a, y, b, 0.62 + 0.16 * m, top - y, 0.56 + 0.14 * n, tint(low ? 0xd4ceb4 : 0xb4ae96, m, 0.22), { n: 6, rings: 2, cut: 0, dark: 0.5, jitter: 0.2, seed: k * 3.1, turn: n * 6 }); if (!low && n > 0.55) B.lump(mats.cloth, a, top - 0.03, b, 0.2, 0.05, 0.17, C(0xf0ece0), { n: 5, rings: 1, cut: 0, jitter: 0.3 });
      const t = low ? WATER.pond + 0.02 : WATER.pond + 0.3; B.feel(V(a, y, b), V(c, y, d), V(c, t, d), V(a, t, b)); });
    jetty(-5.6, 58.5, 0.78, WATER.pond); // and this is where from
  }

  // ---- inside the great pollard: Brackwater's hall. Boats it has turned over, and what was in them
  turns((t) => !t.burnt('place/pollard'), () => lampLit(POL.lamps, 0.5, () => {
    const f = frame(POL.x, POL.z, 0, 0.15), wall = (a, r = 6.9) => [Math.cos(a) * r, Math.sin(a) * r];
    for (let k = 0; k < 11; k++) { const a = Math.PI + 0.55 + k * 0.5, [u, v] = wall(a, 7.3); f.lump(mats.lit, u, 0.1 + (k % 3) * 1.5, v, 0.7, 1.3 + (k % 2) * 0.7, 0.7, 0x6a5840, { n: 6, rings: 1, jitter: 0.35 }); } // the tree's own knees
    for (let k = 0; k < 14; k++) { const a = Math.PI + 0.8 + k * 0.36, [u, v] = wall(a, 6.6), h = 1.4 + (k * 7 % 5) * 0.55; f.lump(mats.dim, u, h, v, 0.36, 0.1, 0.36, k % 3 ? 0xf0b858 : 0xf8e0a0, { n: 6, rings: 1, jitter: 0.1 }); f.lump(mats.ember, u, h - 0.1, v, 0.22, 0.05, 0.22, 0x8af0c0, { n: 5, rings: 1, jitter: 0, dark: 0.7 }); } // shelves of fungus, lit underneath
    for (let k = 0; k < 9; k++) { const a = k * 0.7, r = 2 + noise(k, 4) * 3.4; f.limb(mats.lit, [Math.cos(a) * r, 8.6, Math.sin(a) * r], [Math.cos(a) * r + 0.2, 4.4 + noise(4, k) * 1.6, Math.sin(a) * r], 0.1, 0.02, 0x5e4e38); } // roots let down from the crown
    for (const l of POL.lamps) lampAt(l); f.limb(mats.lit, [0.3, 8.6, -0.7], [0.7, 3.75, -0.9], 0.09, 0.03, 0x7a6244, { n: 4 }); f.lump(mats.dim, 0.7, 3.62, -0.9, 0.22, 0.11, 0.22, 0x5a4632, { n: 5, rings: 1, jitter: 0, cut: 0 });
    const g = frame(POL.x + 5.4, POL.z - 3.2, -1.1, -0.3); g.lump(mats.dim, 0, 0, 0, 0.95, 0.55, 1.1, 0x262430, { n: 9, rings: 2, cut: 0, jitter: 0.12, light: 1.5 }); roses(g, [[-0.5, 0.36, 0.6], [0.05, 0.4, 0.78], [0.5, 0.36, 0.58]], 1.5); for (let k = 0; k < 4; k++) g.limb(mats.lit, [-0.2 + k * 0.2, 0.2, -0.7], [-0.4 + k * 0.32, 0.9, -1.2], 0.04, 0.03, 0xc89a5a); g.feel(0, -0.2, 0, 1.6, 0.8, 1.7); // a coracle, stove in
    const h = frame(POL.x + 5.2, POL.z + 3.8, -2.2, -0.2); for (let k = 0; k < 12; k++) { const a = k * 2.4, r = 0.2 + (k % 4) * 0.2; h.lump(mats.dim, Math.cos(a) * r, 0.1 + (k > 7 ? 0.24 : 0), Math.sin(a) * r, 0.16, 0.1, 0.24, [0xb8ccd0, 0x8aa4b0, 0xe0e4d8][k % 3], { n: 5, rings: 1 }); } // fish, more than it will eat
    for (const u of [-1.2, 1.2]) h.stem(mats.lit, u, -0.4, -0.9, 0.08, 0.06, 2.4, 0x6a5438, { n: 4 }); h.limb(mats.lit, [-1.3, 1.9, -0.9], [1.3, 1.9, -0.9], 0.05, 0.05, 0x7a6244); for (let k = 0; k < 5; k++) h.limb(mats.dim, [-0.9 + k * 0.45, 1.86, -0.9], [-0.86 + k * 0.45, 0.8 - (k % 2) * 0.3, -0.86], 0.08, 0.03, 0x3a4450, { n: 4 }); // eels
  }));

  // ---- the Burning: what's left of a hedge. Old Smoke's ground
  {
    const { x, z } = BURN, f = frame(x, z, 0), CHAR = 0x3a322e;
    for (let k = 0; k < 15; k++) { const a = -2.6 + k * 0.372, r = 9.9 + noise(k, 3) * 1.3, u = Math.cos(a) * r, v = Math.sin(a) * r, w = f.ground(u, v), h = 1.2 + noise(k, 7) * 2.6; if (u > 10.4) continue; // the hedge's stems, burnt to points, in the line they were planted in
      f.stem(mats.wood, u, w - 0.3, v, 0.34, 0.06, h + 0.3, CHAR, { n: 5, flare: 0.5, lean: 0.4, dir: a, solid: true }); f.lump(mats.ember, u, w + 0.12, v, 0.42, 0.14, 0.42, k % 2 ? 0xff6a1c : 0xffa030, { n: 6, rings: 1, jitter: 0.3, dark: 0.6 }); if (k % 3 === 0) f.limb(mats.wood, [u, w + h * 0.5, v], [u + 0.9, w + h * 0.8, v + 0.4], 0.09, 0.03, CHAR); }
    for (let k = 0; k < 22; k++) { const a = k * 2.4, r = 3 + noise(k, 9) * 6.4, u = Math.cos(a) * r, v = Math.sin(a) * r, w = f.ground(u, v); if (k % 2) ash(x + u, z + v, 1.8 + noise(k, 1) * 1.6, 0.45 + noise(k, 4) * 0.35); else f.lump(mats.ember, u, w + 0.02, v, 0.12, 0.05, 0.1, k % 4 ? 0xff5a18 : 0xffa838, { n: 4, rings: 1, jitter: 0.2 }); } // ash, and coals in it
    for (const [u, v, a, l] of [[-7.4, 7.6, 0.4, 3], [6.8, -7.8, 2.1, 2.6], [8.4, 5.6, 1.1, 2.4]]) { const w = f.ground(u, v); f.limb(mats.wood, [u, w + 0.25, v], [u + Math.cos(a) * l, w + 0.4, v + Math.sin(a) * l], 0.34, 0.2, 0x2e2826, { n: 6, end: true, solid: true }); f.limb(mats.ember, [u + Math.cos(a) * 0.4, w + 0.44, v + Math.sin(a) * 0.4], [u + Math.cos(a) * l * 0.7, w + 0.5, v + Math.sin(a) * l * 0.7], 0.12, 0.05, 0xff7a24); }
    const g = frame(x + 7.8, z - 4.4, -1); g.limb(mats.wood, [0, 0, 0], [0, 1.9, -0.2], 0.07, 0.05, 0x8a6a40); g.limb(mats.ember, [0, 1.8, -0.2], [0, 2.3, -0.26], 0.16, 0.05, 0xffa030, { n: 5 }); for (let k = 0; k < 4; k++) g.stem(mats.cloth, 0.9 + (k % 2) * 0.55, g.ground(1, 0.4), 0.2 + (k >> 1) * 0.55, 0.22, 0.2, 0.6, k % 2 ? 0x6a4a2a : 0x4a3a30, { n: 7, cap: C(0x18120e) }); // its torch, and the pitch pots
  }

  // ---- the culvert: brick, drains, and a court of rags for the Rat King
  lampLit(CROOM.lamps, 0.42, () => {
    const f = frame((CROOM.x0 + CROOM.x1) / 2, 55, 0, CROOM.floor), hx = (CROOM.x1 - CROOM.x0) / 2, hz = (CROOM.z1 - CROOM.z0) / 2;
    f.box(mats.warm, 0, 0.012, 0, hx * 2, 0.012, 1.5, 0x3a4438, { tex: 3 }); for (const v of [-0.85, 0.85]) f.box(mats.warm, 0, 0, v, hx * 2, 0.06, 0.22, 0x9a7a62); // the gutter down the middle
    for (const [u, o] of [[-4.2, -1], [2.8, -1], [-1.6, 1], [5, 1]]) { const v = o * (hz - 0.06); for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2, b = (i + 1) / 8 * Math.PI * 2; B.tri(mats.dim, f.P(u, 1.5, v), f.P(u + Math.cos(a) * 0.6, 1.5 + Math.sin(a) * 0.6, v), f.P(u + Math.cos(b) * 0.6, 1.5 + Math.sin(b) * 0.6, v), C(0x100e0c), false); B.tri(mats.dim, f.P(u, 1.5, v), f.P(u + Math.cos(b) * 0.6, 1.5 + Math.sin(b) * 0.6, v), f.P(u + Math.cos(a) * 0.6, 1.5 + Math.sin(a) * 0.6, v), C(0x100e0c), false); f.limb(mats.warm, [u + Math.cos(a) * 0.68, 1.5 + Math.sin(a) * 0.68, v - o * 0.08], [u + Math.cos(b) * 0.68, 1.5 + Math.sin(b) * 0.68, v - o * 0.08], 0.14, 0.14, 0xc88a6a); } f.box(mats.dim, u, 0.02, v - o * 0.1, 0.36, 1.0, 0.03, 0x4a6a4a); }
    const nest = (u, v, r) => { f.lump(mats.dim, u, 0, v, r, r * 0.5, r, 0x9a7a5a, { n: 9, rings: 1, cut: 0, jitter: 0.25 }); for (let k = 0; k < 12; k++) { const a = k * 2.4, q = r * (0.35 + 0.6 * noise(k, r)); f.limb(mats.dim, [u + Math.cos(a) * q, r * 0.42, v + Math.sin(a) * q], [u + Math.cos(a + 1.1) * r * 1.15, 0.05, v + Math.sin(a + 1.1) * r * 1.15], 0.1, 0.05, [0xb84a3a, 0x5a7a9a, 0xc8a050, 0x6a8a4a, 0xd8ccb0][k % 5]); } };
    nest(6.4, -5.8, 1.5); nest(6.7, 5.7, 1.3); nest(-6.6, 6.2, 1.1);
    for (const [u, v, n] of [[4.2, -6.6, 5], [-6.8, -6.2, 6], [7, 3.6, 4]]) for (let k = 0; k < n; k++) { const a = k * 2.1, r = 0.35; f.stem(mats.dim, u + Math.cos(a) * r, 0.02 + (k > 3 ? 0.3 : 0), v + Math.sin(a) * r * 0.8, 0.28, 0.34, 0.24, k % 3 ? 0x9a9aa4 : 0xc89040, { n: 7, cap: C(0x2a2622), dark: 0.9 }); f.limb(mats.dim, [u + Math.cos(a) * (r + 0.3), 0.18, v + Math.sin(a) * 0.5], [u + Math.cos(a) * (r + 0.8), 0.26, v + Math.sin(a) * 0.8], 0.04, 0.03, 0x7a7a84); } // pans, from every kitchen up there
    // and what there is to see by. In the crown of the vault a grating, that let the Carr's water down once, and lets the day down now
    { const Y = 2.6 + CROOM.ceil - CROOM.floor, W = 1.5, D = 1.05, day = (k) => C(0xffffff).multiplyScalar(k), on = (u, y, v) => f.P(u - 0.5 * (1 - y / Y), y, v + 0.35 * (1 - y / Y)); // (it leans a little, coming down)
      for (const o of [-1, 1]) { f.box(mats.dim, 0, Y - 0.2, o * (D + 0.12), W * 2 + 0.5, 0.24, 0.26, 0xb08a74); f.box(mats.dim, o * (W + 0.12), Y - 0.2, 0, 0.26, 0.24, D * 2, 0xb08a74); }
      B.quad(mats.day, f.P(-W, Y - 0.06, -D), f.P(W, Y - 0.06, -D), f.P(W, Y - 0.06, D), f.P(-W, Y - 0.06, D), day(1), false);
      for (let k = -3; k <= 3; k++) f.box(mats.dim, k * W / 3.5, Y - 0.16, 0, 0.12, 0.09, D * 2, 0x2a241e); f.box(mats.dim, 0, Y - 0.18, 0, W * 2, 0.08, 0.14, 0x2a241e);
      for (let k = 0; k < 6; k++) { const u = (k - 2.5) * W / 3.5 + 0.0, a = 0.13, S = (y, v, w) => on(u * (1.35 - 0.35 * y / Y) + w, y, v * (1.35 - 0.35 * y / Y)); // a sheet of it between each bar and the next, and where that lies on the floor
        B.quad(mats.day, S(0.03, -D, 0), S(0.03, D, 0), S(Y - 0.1, D, 0), S(Y - 0.1, -D, 0), [day(0.004), day(0.004), day(0.045), day(0.045)], false);
        for (const o of [-1, 1]) B.quad(mats.day, S(0.035, o * 0.08, -a), S(0.035, o * 0.08, a), S(0.035, o * D, a), S(0.035, o * D, -a), [day(0.5), day(0.5), day(0.3), day(0.3)], false); }
      for (const o of [-1, 1]) B.quad(mats.day, on(-W * 1.3, 0.03, o * 0.6), on(W * 1.3, 0.03, o * 0.6), on(W, Y - 0.1, o * 0.5), on(-W, Y - 0.1, o * 0.5), [day(0.008), day(0.008), day(0.07), day(0.07)], false); }
    for (const [u, v] of [[CROOM.x0 + 4.4 - 81, -3.4], [CROOM.x0 + 11.8 - 81, 3.6]]) { f.limb(mats.dim, [u, 5.4, v], [u, 3.62, v], 0.03, 0.03, 0x4a4038, { n: 4 }); f.limb(mats.dim, [u, 3.62, v], [u + 0.02, 3.5, v], 0.09, 0.09, 0x4a4038, { n: 5 }); f.lump(mats.dim, u, 3.5, v, 0.25, 0.13, 0.25, 0x5a4632, { n: 5, rings: 1, jitter: 0, cut: 0 }); B.lump(mats.dim, 81 + u, CROOM.floor + 3.3, 55 + v, 0.17, 0.21, 0.17, C(0xffc060).multiplyScalar(1.2), { n: 5, rings: 1, jitter: 0, dark: 0.85 }); for (let k = 0; k < 3; k++) { const a = k * 2.094; f.limb(mats.dim, [u + Math.cos(a) * 0.2, 3.5, v + Math.sin(a) * 0.2], [u + Math.cos(a) * 0.2, 3.08, v + Math.sin(a) * 0.2], 0.014, 0.014, 0x3a2e24, { n: 3 }); } } // the fox's lanterns: he counts by them
    const g = frame(81 - 0.8, 55 - 6.4, Math.PI / 2, CROOM.floor); // where it sits: against the north wall, looking down the ring at whoever comes in (it stood in the mouth of the drain, between her and the lens)
    for (const [u, v, h] of [[-0.7, -0.62, 0.7], [-0.64, 0.6, 0.7], [-0.38, 0.68, 0.7], [-0.8, -1.05, 0], [-0.5, 1.1, 0], [-1.0, 1.22, 0], [0.3, -1.02, 0], [0.1, 1.05, 0]]) { const n = 0.1 + noise(u * 7, v * 5) * 0.2; g.stem(mats.dim, u, h, v, 0.075, 0.06, n, 0xf0e0b8, { n: 5, cap: true }); g.lump(mats.dim, u, h, v, 0.13, 0.035, 0.12, 0xe8d4a4, { n: 5, rings: 1, cut: 0 }); g.lump(mats.ember, u, h + n + 0.07, v, 0.035, 0.085, 0.035, 0xffc860, { n: 4, rings: 1, jitter: 0, dark: 1 }); } // stubs, from every candlestick up there
    for (const [u, v, r, c] of [[-1.4, 0.05, 1.3, 0x3a5058], [-0.8, -4.95, 0.8, 0x9a5a1c], [-3.9, -2.9, 0.75, 0x8a5a20], [3.4, 3.1, 0.8, 0x8a5a20], [-6.9, -3.6, 0.6, 0x7a4c1a], [2.1, -5.6, 0.7, 0x7a4c1a]]) { const M = 7, P = (k, q) => { const a = k / M * Math.PI * 2, s = r * q * (0.75 + 0.5 * noise(k % M, u)); return f.P(u + Math.cos(a) * s, 0.034 - q * 0.008, v + Math.sin(a) * s * 0.62); }; for (let k = 0; k < M; k++) B.tri(mats.ember, f.P(u, 0.034, v), P(k + 1, 1), P(k, 1), [C(c), C(0x3a2c1c), C(0x3a2c1c)], false); } // it's never dry: each light lies in the wet under it
    // its seat: a crate, a cushion, spoons stuck up all round
    g.box(mats.dim, 0, 0, 0, 1.0, 0.7, 1.5, 0x8a6a44, { solid: true }); g.lump(mats.dim, 0, 0.72, 0, 0.55, 0.16, 0.75, 0xb83a34, { n: 8, rings: 1 }); g.box(mats.dim, 0.45, 0.6, 0, 0.14, 1.3, 1.5, 0x7a5a38); for (let k = 0; k < 7; k++) { const v = -0.66 + k * 0.22, h = 1.9 + (3 - Math.abs(k - 3)) * 0.22; g.limb(mats.dim, [0.46, 1.7, v], [0.46, h, v * 1.2], 0.03, 0.03, 0xc8c8d0); g.lump(mats.dim, 0.46, h + 0.1, v * 1.2, 0.05, 0.15, 0.1, 0xe0e0e8, { n: 5, rings: 1, jitter: 0 }); }
  });

  // ---- the barrow halls: slabs set up along both walls, and at the far end two beds too long for anybeast
  lampLit(BH.lamps, 0.3, () => {
    const f = frame(GB.x, (BH.z0 + BH.z1) / 2, 0, BH.floor), hz = (BH.z1 - BH.z0) / 2;
    for (const o of [-1, 1]) for (let u = -14.4; u < 14.6; u += 2.9) { if (o > 0 && u > -15.6 && u < -9.8) continue; const n = noise(u, o), v = o * (hz - 0.16); f.box(mats.warm, u, 0, v, 1.7 + n * 0.5, 2.2 + n * 0.4, 0.34, C(0xc4bca4).multiplyScalar(0.85 + n * 0.3), { ry: (n - 0.5) * 0.06, tex: 3.4 });
      if (Math.round((u + 14.4) / 2.9) % 3 === 1) for (let k = 0; k < 9; k++) f.limb(mats.dim, [u - 0.55 + k * 0.12, 1.1 + (k % 2) * 0.16, v - o * 0.2], [u - 0.43 + k * 0.12, 1.1 + ((k + 1) % 2) * 0.16, v - o * 0.2], 0.022, 0.022, 0x5e5646); } // a line cut in the stone, up and down like a hill road
    for (const v of [-4.4, 3.2]) { f.box(mats.warm, -12.6, 0, v, 5.4, 0.62, 2.1, 0xb8b098, { solid: true, tex: 3.4 }); f.box(mats.warm, -12.6, 0.62, v, 5.7, 0.2, 2.4, 0xd0c8ae, { solid: true, tex: 3.4 }); f.box(mats.warm, -15.0, 0.82, v, 0.7, 0.24, 1.5, 0xdcd4bc, { solid: true }); f.drum(mats.dim, -9.7, 0.82, v + 0.7, 0.22, 0.2, 0xc8a878, { n: 7 }); }
    for (const [u, v] of [[-11, -1.1], [-3.8, 1.3], [3.8, -1.1]]) { const o = v + GB.z - 0.4 - f.z; f.limb(mats.dim, [u + 0.3, 4.6, o * 0.8], [u + 0.05, 3.5, o], 0.1, 0.045, 0xa08458, { n: 4 }); f.limb(mats.dim, [u - 0.25, 4.6, o], [u - 0.02, 3.6, o + 0.05], 0.06, 0.03, 0x8a7048, { n: 4 }); for (let k = 0; k < 6; k++) { const t = k * 2.4; f.lump(mats.dim, u + Math.cos(t) * 0.17, 3.24 + k * 0.09, o + Math.sin(t) * 0.17, 0.07, 0.06, 0.07, C(0xe8ff80).multiplyScalar(1.1), { n: 4, rings: 1, jitter: 0 }); } }
    const skinAt = (u, v, a, n) => { let p = [u, 0.1, v]; for (let k = 0; k < n; k++) { const t = a + Math.sin(k * 0.8) * 0.9, q = [p[0] + Math.cos(t) * 0.42, 0.1, p[2] + Math.sin(t) * 0.42]; f.limb(mats.dim, p, q, 0.16 * (1 - k / n) + 0.05, 0.16 * (1 - (k + 1) / n) + 0.05, k % 2 ? 0xf0ead0 : 0xb8ae90, { n: 4 }); p = q; } }; // Ninefold's old skins
    skinAt(8.6, -6.2, 0.1, 12); skinAt(11.4, 5.8, 3.0, 9); skinAt(-7.6, -6.3, 0.2, 8); for (let k = 0; k < 7; k++) f.lump(mats.dim, 13.6 + Math.cos(k * 2.4) * 0.5, 0.1, 3.8 + Math.sin(k * 2.4) * 0.5, 0.17, 0.2, 0.17, 0xf0e8d4, { n: 5, rings: 1, jitter: 0 });
  });

  // ---- the Delvings: brick, clay and black flint
  lampLit(DV.lamps, 0.42, () => {
    const f = frame(GB.x, (DV.z0 + DV.z1) / 2, 0, DV.floor), X = (x) => x - GB.x, Z = (z) => z - (DV.z0 + DV.z1) / 2, BR = 0xc85a3c;
    for (const [z, s] of [[-37.7, 1], [-31.7, 0.9]]) { const u = X(-143.9), v = Z(z); // the bottle kilns, their fires in
      f.stem(mats.warm, u, 0, v, 2.0 * s, 1.75 * s, 1.7 * s, BR, { n: 9, solid: true, tex: 1.4 }); f.stem(mats.warm, u, 1.7 * s, v, 1.75 * s, 0.6 * s, 2.3 * s, 0xb84e34, { n: 9, tex: 1.4, dark: 1 }); f.stem(mats.warm, u, 3.9 * s, v, 0.72 * s, 0.62 * s, 0.4, 0xd87050, { n: 9, cap: C(0x1a0c08) });
      const w = -Math.PI / 2; for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI, b = (i + 1) / 6 * Math.PI, m = u - 2.02 * s, P = (t, r) => [m, 0.35 + Math.sin(t) * r, v + Math.cos(t) * r]; void w; B.tri(mats.ember, f.P(m, 0.35, v), f.P(...P(b, 0.62)), f.P(...P(a, 0.62)), C(i % 2 ? 0xffb040 : 0xff7a24), false); B.tri(mats.ember, f.P(m, 0.35, v), f.P(...P(a, 0.62)), f.P(...P(b, 0.62)), C(i % 2 ? 0xffb040 : 0xff7a24), false); f.limb(mats.warm, P(a, 0.74), P(b, 0.74), 0.16, 0.16, 0xe88058); } f.box(mats.ember, u - 2.0 * s, 0.05, v, 0.06, 0.32, 1.1, 0xff9a30); }
    // ware out of them, red with cream trailed on it, on planks along the north wall
    for (const [x, n] of [[-162.4, 8], [-155, 7]]) { const u = X(x), v = Z(DV.z0) + 0.36; for (const h of [0.7, 1.5]) { f.box(mats.dim, u, h, v, n * 0.55, 0.08, 0.5, 0xa88050); for (let k = 0; k < n; k++) { const s = 0.75 + noise(k, h) * 0.45, c = k % 3 === 0 ? 0xf0dcb0 : 0xc8442a; f.stem(mats.dim, u - n * 0.25 + 0.25 + k * 0.5, h + 0.08, v, 0.11 * s, 0.2 * s, 0.2 * s, c, { n: 6 }); f.stem(mats.dim, u - n * 0.25 + 0.25 + k * 0.5, h + 0.08 + 0.2 * s, v, 0.2 * s, 0.14 * s, 0.16 * s, k % 3 === 0 ? 0xc8442a : 0xf0dcb0, { n: 6, cap: C(0x3a1c10) }); } } for (const o of [-1, 1]) f.box(mats.dim, u + o * n * 0.26, 0, v, 0.1, 1.6, 0.4, 0x7a5a38); }
    for (const x of [-173, -163, -153.4]) { const u = X(x), v = Z(-34.8); f.limb(mats.dim, [u, 5.9, v], [u, 3.95, v], 0.03, 0.03, 0x4a3a32, { n: 4 }); for (let k = 0; k < 6; k++) { const a = k * 1.047, q = [u + Math.cos(a) * 0.36, 3.6, v + Math.sin(a) * 0.36]; f.limb(mats.dim, [u, 3.98, v], q, 0.018, 0.018, 0x4a3a32, { n: 3 }); f.limb(mats.dim, q, [u + Math.cos(a) * 0.16, 3.18, v + Math.sin(a) * 0.16], 0.03, 0.03, 0x4a3a32, { n: 3 }); } for (let k = 0; k < 5; k++) f.lump(mats.dim, u + Math.cos(k * 2.4) * 0.16, 3.42, v + Math.sin(k * 2.4) * 0.16, 0.14, 0.11, 0.14, C(k % 2 ? 0xffb050 : 0xff7a2c).multiplyScalar(1.3), { n: 5, rings: 1, jitter: 0.2 }); } // baskets of coals, hung down the middle: a mole likes to see what it's dug
    // the casting pit, a bell's shape in clay standing in it, small beside where Mercy's must have been
    { const u = X(-150.2), v = Z(-31.2); for (let k = 0; k < 10; k++) { const a = k / 10 * Math.PI * 2, b = (k + 1) / 10 * Math.PI * 2; f.limb(mats.warm, [u + Math.cos(a) * 1.35, 0.12, v + Math.sin(a) * 1.35], [u + Math.cos(b) * 1.35, 0.12, v + Math.sin(b) * 1.35], 0.2, 0.2, 0xd8704e, { n: 4 }); B.tri(mats.dim, f.P(u, 0.03, v), f.P(u + Math.cos(b) * 1.3, 0.03, v + Math.sin(b) * 1.3), f.P(u + Math.cos(a) * 1.3, 0.03, v + Math.sin(a) * 1.3), C(0x4a3020), false); } f.stem(mats.dim, u, 0.03, v, 0.62, 0.4, 0.62, 0xb88a60, { n: 9 }); f.stem(mats.dim, u, 0.65, v, 0.4, 0.2, 0.3, 0xc89a70, { n: 9, cap: true }); f.feel(u, 0, v, 1.0, 1.0, 1.0); }
    // the old workings: chalk, with the flint in it in black bands
    for (let k = 0; k < 26; k++) { const o = k % 2 ? 1 : -1, t = Math.floor(k / 2); if (t < 8) f.lump(mats.dim, X(DV.x0) + 0.8 + t * 1.15, 1.15 + noise(k, 2) * 0.25, o * (DV.z1 - DV.z0) / 2 - o * 0.05, 0.42, 0.2, 0.26, 0x2a2c34, { n: 5, rings: 1, jitter: 0.35, light: 1.8 }); else f.lump(mats.dim, X(DV.x0) + 0.08, 1.15 + noise(k, 5) * 0.25, Z(DV.z0) + 1.2 + (k - 16) * 1.12, 0.26, 0.2, 0.42, 0x2a2c34, { n: 5, rings: 1, jitter: 0.35, light: 1.8 }); }
    for (let k = 0; k < 9; k++) f.lump(mats.dim, X(-179) + noise(k, 1) * 1.6, 0.1, Z(-39.6) + noise(k, 4) * 1.4, 0.34, 0.24, 0.3, k % 3 ? 0xe0dac8 : 0x34363e, { n: 5, rings: 1, jitter: 0.3 }); // spoil
    for (const u of [X(-172.6), X(-164.4), X(-150.2)]) for (const o of [-1, 1]) f.box(mats.warm, u, 0, o * ((DV.z1 - DV.z0) / 2 - 0.2), 0.8, 3.2, 0.5, 0xd8684a, { tex: 1.4 }); // piers under the vault
    // barrows of clay and charcoal by the kilns
    { const u = X(-147.4), v = Z(-40); f.stem(mats.dim, u, 0, v, 0.7, 0.2, 0.55, 0x2a2624, { n: 7, cap: true }); f.lump(mats.dim, u - 1.9, 0.2, v, 0.6, 0.45, 0.5, 0xb87a58, { n: 6, rings: 1 }); }
  });

  // ---- the Springhead: the commons' water, dressed with petals by whoever last came
  lampLit(SH.lamps, 0.36, () => {
    const cx = (SH.x0 + SH.x1) / 2, cz = (SH.z0 + SH.z1) / 2, f = frame(cx, cz, 0, SH.floor);
    for (let k = 0; k < 14; k++) { const a = k / 14 * Math.PI * 2, n = noise(k, 3); f.lump(mats.dim, Math.cos(a) * 2.95, 0, Math.sin(a) * 2.45, 0.6 + n * 0.3, 0.3 + n * 0.3, 0.5, n > 0.5 ? 0xb8c4b8 : 0x98a8a0, { n: 6, rings: 1, cut: 0, jitter: 0.25 }); }
    // petals pressed in clay on boards: a sun, a bell, a leaf. Nobeast has changed them in years
    const board = (u, v, a, hues) => { const g = frame(cx + u, cz + v, a, SH.floor); g.box(mats.dim, 0, 0.2, 0, 1.5, 1.7, 0.12, 0x8a6a48, { solid: true }); for (let r = 0; r < 4; r++) for (let k = 0; k < 4 + r * 3; k++) { const t = k / (4 + r * 3) * Math.PI * 2 + r; g.lump(mats.dim, Math.cos(t) * r * 0.17, 1.08 + Math.sin(t) * r * 0.2, 0.08, 0.075, 0.075, 0.03, hues[(r + (k % 2)) % hues.length], { n: 4, rings: 1, jitter: 0 }); } };
    board(-1.8, -5.9, 0, [0xf8d040, 0xe85a30, 0xf4f0e0]); board(1.0, -5.9, 0, [0x5a8ae0, 0xf4f0e0, 0xe8a0c0]); board(3.6, -5.8, -0.12, [0x6ab848, 0xf0e8a0, 0xd84a5a]);
    for (let k = 0; k < 20; k++) { const a = k * 2.4, r = 0.4 + noise(k, 8) * 1.8; f.lump(mats.dim, Math.cos(a) * r * 1.1, 0.06, Math.sin(a) * r * 0.85, 0.08, 0.012, 0.08, [0xf0c0d0, 0xf4f0e0, 0xf8d860][k % 3], { n: 4, rings: 1, jitter: 0 }); } // some afloat
    // the old well comes down here from the hill: a ring of stone in the vault, a rung or two, day at the top of it
    { const u = 4.6, v = -2.8, y = 2.0; for (let k = 0; k < 9; k++) { const a = k / 9 * Math.PI * 2; f.box(mats.warm, u + Math.cos(a) * 1.05, y, v + Math.sin(a) * 1.05, 0.76, 2.6, 0.36, 0xb8bcb0, { ry: Math.PI / 2 - a }); } for (let k = 0; k < 9; k++) { const a = k / 9 * Math.PI * 2, b = (k + 1) / 9 * Math.PI * 2; B.tri(mats.ember, f.P(u, y + 2.4, v), f.P(u + Math.cos(a) * 0.95, y + 2.4, v + Math.sin(a) * 0.95), f.P(u + Math.cos(b) * 0.95, y + 2.4, v + Math.sin(b) * 0.95), C(0xd8e8f0), false); } f.limb(mats.dim, [u, y + 2.3, v], [u + 0.05, y + 0.2, v], 0.04, 0.03, 0xc8b070); f.limb(mats.dim, [u + 0.05, y + 0.2, v], [u + 0.2, y - 0.1, v + 0.05], 0.05, 0.02, 0xe0c888); }
    for (const [u, v, h] of [[-7.8, -5, 1.6], [7.9, 4.8, 1.8], [-8, 4.4, 1.3]]) f.limb(mats.dim, [u, 3.6, v], [u * 0.96, 3.6 - h, v * 0.98], 0.12, 0.03, 0x8a7050); // roots
  });
  turns((t) => !t.burnt('place/underhedge'), () => { // the hedge hangs down over its way out, green with the day behind it: it was one flat grey, and looked like a hole in the wall
    const x0 = UTRENCH.x0 + 0.5, w = UTRENCH.x1 - UTRENCH.x0 - 1; for (let k = 0; k < 9; k++) { const u = (k + 0.5) / 9, l = 0.95 + 0.7 * Math.abs(u - 0.5) * 2 + 0.3 * noise(k, 4), z = UTRENCH.z1 - 1.0 - (k % 3) * 0.75; B.card(F, x0 + w * u, UROOM.ceil + 0.55 - l, z, 1.25, l, TILES[k % 2 ? 'sprig' : 'spray'], leafCol(k % 3 ? 0x8cc040 : 0xb0d050, k, z).multiplyScalar(1.6), { ry: (noise(k, 2) - 0.5) * 0.5, foot: 0.85 }); }
    for (const o of [0, 1]) for (let k = 0; k < 3; k++) B.card(F, x0 + (o ? w - 0.25 : 0.25), UROOM.floor + 0.9 + k * 0.75, UTRENCH.z1 - 1.6 - k * 1.3, 1.1, 1.1, TILES.fern, leafCol(0x84b84a, k, o), { ry: (o ? -1 : 1) * 0.9, foot: 0.7 });
  });
  turns((t) => !t.burnt('place/underhedge'), () => { for (const l of UROOM.lamps) lampAt(l); lampLit(UROOM.lamps, 0.4, () => { // the Underhedge: roots through the roof, and a burrow's worth of stores left behind
    const f = frame((UROOM.x0 + UROOM.x1) / 2, (UROOM.z0 + UROOM.z1) / 2, 0, UROOM.floor);
    for (let k = 0; k < 13; k++) { const u = -6.2 + k * 1.0, v = (noise(k, 3) - 0.5) * 5; f.limb(mats.dim, [u, 2.4, v], [u + (noise(k, 1) - 0.5) * 1.2, 1.2 + noise(k, 7) * 0.7, v + 0.3], 0.12, 0.03, 0x9a7448); }
    crock(f, -5.8, 2.3, 1.3, 0xb84a2a, 0); crock(f, -5.1, 2.5, 1, 0xe8d8b0, 0); f.box(mats.dim, 5.6, 0, 2.2, 1.8, 0.7, 0.9, 0x9a7444, { solid: true }); basket(f, 5.4, 1.1, 0.9, 0xa85c26, 0);
    const v = (UROOM.z1 - UROOM.z0) / 2 - 0.08, HUE = [0x8a4434, 0x3a4e6c, 0x94783e, 0x4c6240, 0x8e8470, 0x6a4056]; // and facing her as she comes down, the quilt off somebeast's bed, hung up out of the wet for when they're back
    f.limb(mats.dim, [-1.5, 2.02, v - 0.03], [1.5, 2.02, v - 0.03], 0.04, 0.04, 0x9a7448, { n: 4 }); for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) { const X = (a) => 1.26 - a * 0.42, Y = (b) => 2.02 - b * 0.38 - (b === 4 ? Math.abs(i - 2.5) * 0.02 : 0), o = 0.03 * Math.sin(i * 1.9); f.quad(mats.dim, [X(i), Y(j + 1), v - 0.06 - o], [X(i + 1), Y(j + 1), v - 0.06 - o], [X(i + 1), Y(j), v - 0.05], [X(i), Y(j), v - 0.05], HUE[(i * 2 + j * 3 + (i * j) % 2) % 6], { both: true }); }
  }); });
  { // and burnt: soot to the roof, the roots gone to black hooks, the crocks split, and a corner of the quilt still on its rail
    const R = UROOM, mx = (R.x0 + R.x1) / 2, mz = (R.z0 + R.z1) / 2, e = 0.04, low = [[mx, -0.6, 36, 'day', 9.5], [mx - 3.4, -2.7, 42.6, 'ember', 3.4], [mx + 4.6, -2.7, 40.4, 'ember', 3]];
    turns((t) => t.burnt('place/underhedge'), () => {
      const S = C(0x3a322e), sk = (P, n, m, c = S) => skin(P, n, m, c, low, 0.34);
      sk((u, v) => V(R.x0 + (R.x1 - R.x0) * u, R.floor + e, R.z1 - (R.z1 - R.z0) * v), 6, 3, C(0x5a524c)); sk((u, v) => V(R.x0 + (R.x1 - R.x0) * u, R.ceil - e, R.z0 + (R.z1 - R.z0) * v), 6, 3, C(0x2a2422));
      sk((u, v) => V(R.x1 - (R.x1 - R.x0) * u, R.floor + 2.4 * v, R.z1 - e), 6, 2); for (const [a, b] of [[R.x0, UTRENCH.x0], [UTRENCH.x1, R.x1]]) sk((u, v) => V(a + (b - a) * u, R.floor + 2.4 * v, R.z0 + e), 2, 2);
      sk((u, v) => V(R.x0 + e, R.floor + 2.4 * v, R.z1 - (R.z1 - R.z0) * u), 3, 2); sk((u, v) => V(R.x1 - e, R.floor + 2.4 * v, R.z0 + (R.z1 - R.z0) * u), 3, 2);
      lampLit(low, 0.5, () => { const f = frame(mx, mz, 0, R.floor), v = (R.z1 - R.z0) / 2 - 0.1, HUE = [0x8a4434, 0x3a4e6c, 0x94783e, 0x4c6240];
        for (let k = 0; k < 13; k++) { const u = -6.2 + k, w = (noise(k, 3) - 0.5) * 5; f.limb(mats.dim, [u, 2.4, w], [u + (noise(k, 1) - 0.5) * 0.8, 1.7 + noise(k, 7) * 0.4, w + 0.2], 0.1, 0.02, 0x1e1816); }
        for (let k = 0; k < 7; k++) f.lump(mats.dim, -5.5 + Math.cos(k * 2.4) * 0.5, 0.06, 2.3 + Math.sin(k * 2.4) * 0.36, 0.16, 0.08, 0.13, k % 2 ? 0x7a3a26 : 0xa89c84, { n: 4, rings: 1, jitter: 0.4 }); f.lump(mats.dim, 5.6, 0, 2.2, 1.0, 0.4, 0.6, 0x2a221e, { n: 7, rings: 1, cut: 0, jitter: 0.4 });
        for (let k = 0; k < 12; k++) f.lump(mats.dim, -5.6 + k * 1.02, 0.04, (noise(k, 8) - 0.5) * 4.6, 0.5 + noise(k, 1) * 0.5, 0.07, 0.3 + noise(k, 2) * 0.3, k % 3 ? 0x5e5850 : 0x2a2422, { n: 6, rings: 1, cut: 0, jitter: 0.3 });
        f.limb(mats.dim, [-1.5, 2.02, v - 0.03], [0.9, 1.5, v - 0.05], 0.04, 0.03, 0x2a221c, { n: 4 }); for (let i = 0; i < 3; i++) for (let j = 0; j < 3 - i; j++) f.quad(mats.dim, [-1.06 + i * 0.4, 1.5 - j * 0.36 - i * 0.1, v - 0.07], [-1.46 + i * 0.4, 1.56 - j * 0.36 - i * 0.1, v - 0.07], [-1.46 + i * 0.4, 1.94 - j * 0.36 - i * 0.1, v - 0.06], [-1.06 + i * 0.4, 1.88 - j * 0.36 - i * 0.1, v - 0.06], i + j > 1 ? 0x241c18 : HUE[(i * 2 + j) % 4], { both: true });
      });
    });
    turns((t) => t.burnt('place/underhedge') && t.ago('place/underhedge') < 2, () => { for (const [x, y, z] of low.slice(1)) for (let k = 0; k < 8; k++) B.lump(mats.dim, x + Math.cos(k * 2.4) * k * 0.07, y - 0.22, z + Math.sin(k * 2.4) * k * 0.06, 0.12, 0.08, 0.1, C(k % 3 ? 0xff6a24 : 0xffa840).multiplyScalar(1.1), { n: 4, rings: 1, jitter: 0.3 }); for (const l of low.slice(1)) deep.push(V(l[0], l[1], l[2])); });
    turns((t) => t.burnt('place/underhedge') && t.rung, () => { const l = [mx + 1.75, -1.35, 43.6, 'rush', 5]; lampAt(l); lampLit([l, low[0]], 0.5, () => { const f = frame(mx, mz, 0, R.floor), v = (R.z1 - R.z0) / 2 - 0.1; crock(f, -5.8, 1.6, 1.2, 0xe8d8b0, 0); basket(f, 2.6, 1.9, 0.9, 0xa85c26, 0); for (let k = 0; k < 6; k++) f.quad(mats.dim, [1.5 - k * 0.3, 1.1, v - 0.1], [1.2 - k * 0.3, 1.1, v - 0.1], [1.2 - k * 0.3, 1.86, v - 0.09], [1.5 - k * 0.3, 1.86, v - 0.09], [0xc8583a, 0xe0d0a0, 0x4a72a8][k % 3], { both: true }); }); }); // somebeast has hung up another, plainer
  }

  // ---- the Library's yard: Wend's bench, Wick's cistern, and the frame that's waiting for a bell
  {
    const w = frame(-30.6, 10.2, 1.2, 0); w.box(mats.wood, 0, 0.42, 0, 2.2, 0.12, 0.6, 0xa88450, { solid: true }); for (const u of [-0.9, 0.9]) w.box(mats.stone, u, -0.1, 0, 0.3, 0.54, 0.5, 0xa8a898); w.box(mats.wood, 0, 0.95, -0.28, 2.2, 0.4, 0.08, 0xb8905a); for (const u of [-0.95, 0.95]) w.box(mats.wood, u, 0.4, -0.28, 0.1, 0.95, 0.1, 0x7a5c38);
    // three of Wend's lanterns on a rail, one of them lit
    const l = frame(-33.6, 8.6, 1.0, 0); for (const u of [-1, 1]) l.stem(mats.wood, u, -0.2, 0, 0.07, 0.06, 1.9, 0x7a5c38, { n: 4 }); l.limb(mats.wood, [-1.1, 1.6, 0], [1.1, 1.6, 0], 0.05, 0.05, 0x9a7a4c); [-0.6, 0, 0.6].forEach((u, k) => { l.limb(mats.cloth, [u, 1.6, 0], [u, 1.4, 0], 0.02, 0.02, 0x4a3a28); l.lump(k === 1 ? mats.ember : mats.cloth, u, 1.18, 0, 0.14, 0.2, 0.14, k === 1 ? 0xe4ff7a : 0xa8b8a8, { n: 5, rings: 1, jitter: 0, dark: 0.85 }); l.lump(mats.cloth, u, 1.4, 0, 0.16, 0.07, 0.16, 0xc88a30, { n: 5, rings: 1, jitter: 0 }); });
    const c = { x: -38.4, z: 18.2 }, f = frame(c.x, c.z, 0, 0); // the cistern: rain off the wall-walk, a spout, a coracle on it that never goes anywhere
    for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2, b = (k + 1) / 12 * Math.PI * 2, P = (r, t, y) => f.P(Math.cos(t) * r, y, Math.sin(t) * r); B.quad(mats.stone, P(2.5, b, -0.2), P(2.5, a, -0.2), P(2.4, a, 0.75), P(2.4, b, 0.75), [C(0x7a8270), C(0x7a8270), C(0xb0b8a4), C(0xb0b8a4)], true, 1.6); B.quad(mats.flag, P(2.4, b, 0.75), P(2.4, a, 0.75), P(1.95, a, 0.75), P(1.95, b, 0.75), C(0xc4c8b4), true, 1.6); B.quad(mats.stone, P(1.95, a, 0.3), P(1.95, b, 0.3), P(1.95, b, 0.75), P(1.95, a, 0.75), C(0x6a7468), true, 1.6); B.quad(mats.water, P(0.01, a, 0.52), P(0.01, b, 0.52), P(1.96, b, 0.52), P(1.96, a, 0.52), C(0x5a90a8), false, 2); }
    f.feel(0, 0, 0, 3.4, 0.52, 3.4); coracle(c.x + 0.2, c.z - 0.3, 0.8, 0.42);
    coracle(-41.6, 13.4, 1.9, 0, { over: true }); for (const [x, z] of [[-34.2, 20.6], [-42.6, 21.4], [-42, 15.8]]) tuft(x, z, 1.4, 1.8, 'reed', C(0xb8c868), { cross: true });
    { const h = frame(-34.4, 18.4, -0.5, 0); basket(h, 0, 0, 0.9, 0x9ab8c8); for (let k = 0; k < 6; k++) h.limb(mats.wood, [0.8, 0.04 + k * 0.05, -0.9], [0.95 + k * 0.03, 0.05 + k * 0.05, 0.9], 0.035, 0.02, k % 2 ? 0xd8a860 : 0xb88848); }
  }
  { // the bell frame, in the open: two trestles and a beam, strong enough for her whole. Under it her shape is marked out on
    // the grass at the size she was, and eight flat stones wait round it for the eight pieces.
    const M2 = { x: 25, z: 12 }, f = frame(M2.x, M2.z, Math.PI, 0), OAKC = 0xa87e4c, H = 4.5;
    for (const o of [-1, 1]) { for (const v of [-1, 1]) f.limb(mats.wood, [o * 2.7, -0.1, v * 1.35], [o * 2.35, H, v * 0.12], 0.24, 0.2, OAKC, { n: 4, solid: true, tex: 1.4 }); f.limb(mats.wood, [o * 2.56, 1.5, -0.95], [o * 2.56, 1.5, 0.95], 0.13, 0.13, 0x8a6438, { n: 4 }); f.box(mats.wood, o * 2.7, -0.05, 0, 0.5, 0.2, 3.5, 0x7a5834, { solid: true }); f.limb(mats.wood, [o * 2.4, 3.0, 0], [o * 1.2, H + 0.05, 0], 0.13, 0.13, 0x8a6438, { n: 4 }); }
    f.limb(mats.wood, [-3.1, H + 0.12, 0], [3.1, H + 0.12, 0], 0.3, 0.3, 0xb88a54, { n: 4, end: true, tex: 1.4 }); f.limb(ROCK, [-0.34, H - 0.02, 0], [0.34, H - 0.02, 0], 0.37, 0.37, 0x6a6660, { n: 6, end: true });
    f.limb(ROCK, [0, H - 0.3, -0.14], [0, H - 0.72, 0], 0.07, 0.07, 0x5a5650); f.limb(ROCK, [0, H - 0.3, 0.14], [0, H - 0.72, 0], 0.07, 0.07, 0x5a5650); // the iron she'll hang by
    f.limb(mats.cloth, [2.5, H - 0.3, 0.3], [2.75, 1.1, 0.5], 0.045, 0.045, 0xd8b870); f.lump(mats.cloth, 2.76, 0.95, 0.5, 0.11, 0.2, 0.11, 0xe8504a, { n: 5, rings: 1, jitter: 0 }); // the ringer's rope, tied back
    const ringAt = (r, w, col, m = 20) => { for (let k = 0; k < m; k++) { const a = k / m * Math.PI * 2, b = (k + 1) / m * Math.PI * 2, P = (q, t) => f.P(Math.cos(t) * q, 0.045, Math.sin(t) * q); B.quad(mats.flag, P(r, a), P(r, b), P(r + w, b), P(r + w, a), C(col), false, 1.2); } };
    ringAt(1.32, 0.16, 0xf4f0e0); ringAt(1.0, 0.05, 0xf4f0e0);
    for (let k = 0; k < 30; k++) { const a = k / 30 * Math.PI * 2, h = 0.05 + noise(k, 3) * 0.05; if (k % 5 !== 4) f.box(mats.flag, Math.cos(a) * 1.18, 0.04, Math.sin(a) * 1.18, h + 0.03, 0.012, 0.15, 0xf8f4e8, { ry: Math.PI / 2 - a }); } // where her letters go, chalked in
    for (let k = 0; k < 8; k++) { const a = Math.PI / 8 + k / 8 * Math.PI * 2, u = Math.cos(a) * 3.9, v = Math.sin(a) * 3.0, n = noise(k, 4); f.drum(mats.flag, u, -0.12, v, 0.62 + n * 0.08, 0.24, k % 2 ? 0xc8c8b8 : 0xb8bcaa, { n: 7, solid: false, turn: k }); }
    f.box(mats.wood, -5.6, 0, -2.9, 1.2, 0.5, 0.7, 0x9a7444, { solid: true, ry: 0.3 }); for (let k = 0; k < 4; k++) f.limb(mats.wood, [-6 + k * 0.24, 0.52, -3.2], [-5.9 + k * 0.24, 0.56, -2.5], 0.05, 0.04, 0xc8a468); // wedges, and a box of them (a good pace clear of the legs: she went between them, and stuck)
  }

  { // The Sleepers' light: a small barrow of their own out in the glow-worm meadow, its door open to the west, and in the door, on the ground, whatever they've left there (the lantern:
    // finds.js). The one light on the downs, on a bent pole over that door, high enough to be seen from the great barrow and from the fire; and a way trodden to it from both.
    const x = -130.9, z = -40.4, f = frame(x, z, Math.atan2(-134.5 - x, -39 - z)), g = f.ground(0, 0), dr = 1.55;
    f.lump(mats.grass, 0, g - 0.5, -0.5, 2.7, 2.35, 2.5, C(0x86a848), { n: 11, rings: 3, cut: 0, jitter: 0.08, dark: 0.8, tex: 2, solid: true });
    for (const o of [-0.78, 0.78]) f.box(ROCK, o, g - 0.3, dr, 0.42, 1.75, 0.6, 0xd4cfb8, { solid: true, tex: 1.2, ry: o * 0.08 }); f.box(ROCK, 0, g + 1.42, dr, 2.3, 0.42, 0.78, 0xdcd8c4, { solid: true, tex: 1.2, rz: 0.03 }); f.box(mats.dim, 0, g - 0.1, dr - 0.12, 1.3, 1.6, 0.1, 0x3a2a14);
    f.quad(mats.ember, [-0.6, g + 0.02, dr - 0.05], [0.6, g + 0.02, dr - 0.05], [0.5, g + 1.05, dr - 0.05], [-0.5, g + 1.05, dr - 0.05], 0xb87c28); f.quad(mats.ember, [-0.36, g + 0.02, dr - 0.03], [0.36, g + 0.02, dr - 0.03], [0.24, g + 0.7, dr - 0.03], [-0.24, g + 0.7, dr - 0.03], 0xffd878); // lit from in there
    const pole = [[1.5, -0.3, 1.5], [1.42, 1.9, 1.62], [1.05, 3.2, 1.9], [0.3, 3.75, 2.25]]; for (let k = 0; k < 3; k++) f.limb(mats.wood, [pole[k][0], g + pole[k][1], pole[k][2]], [pole[k + 1][0], g + pole[k + 1][1], pole[k + 1][2]], 0.1 - k * 0.02, 0.08 - k * 0.02, 0xc8a878, { n: 5 });
    { const p = f.P(0.3, g + 3.1, 2.25); hung(p.x, p.y, p.z, p.y + 0.62, true); }
    for (const [a, l, c] of [[0.9, 0.95, 0xe8e0c8], [1.0, 0.8, 0x9ac0a0]]) f.cloth([1.42, g + 2.5 - (a - 0.9) * 4, 1.62], [1.42 + l, g + 2.4 - (a - 0.9) * 4, 1.4], 0.3, c); // two slips of their cloth on the pole
    worn(-134.5, -39, 2.0, { col: 0xd8cc98 }); trodden([[-155, -34.6], [-150.4, -33.4], [-143, -36.8], [-135.6, -38.8]], 1.15, 0xe0d098, 0.95);
  }

  // ---- one thing to look at, where there was nothing: small, and made of what's there
  { // the Rookery, where the jackdaw puts her down: a few flags of some old floor, and past them the stump of an elm with a nest low on it and a rook sitting
    paved([[-107.2, -44.7], [-111.6, -46.4]], 1.1, 0xb8b4a0);
    const x = -113.6, z = -47.6, y = height(x, z), f = frame(x, z, 1.19, y), INK = 0x23222c;
    f.stem(mats.wood, 0, -0.4, 0, 0.62, 0.46, 1.75, 0x72685a, { n: 6, flare: 0.8, solid: true, cap: true }); for (const [a, b] of [[[0.3, 1.1, 0.1], [1.25, 2.2, 0.3]], [[-0.3, 1.2, 0], [-1.05, 2.5, -0.3]]]) f.limb(mats.wood, a, b, 0.17, 0.05, 0x6e6458, { n: 5 });
    for (let k = 0; k < 22; k++) { const a = k * 2.4, r = 0.62 + 0.1 * noise(k, 2), h = 1.36 + (k % 4) * 0.09; f.limb(mats.wood, [Math.cos(a) * r, h, Math.sin(a) * r], [Math.cos(a + 1.5) * r * 1.1, h + 0.07 * noise(3, k), Math.sin(a + 1.5) * r * 1.1], 0.045, 0.025, k % 3 ? 0x5a4c3c : 0x8a7452, { n: 4 }); } f.lump(mats.wood, 0, 1.42, 0, 0.58, 0.16, 0.58, 0x4a3e30, { n: 7, rings: 1 });
    f.lump(mats.cloth, 0, 1.78, 0, 0.27, 0.25, 0.42, INK, { n: 7, rings: 2, jitter: 0.05, dark: 0.75 }); f.limb(mats.cloth, [0, 1.86, -0.3], [0, 1.9, -0.78], 0.13, 0.05, 0x1c1b24, { n: 4 }); f.lump(mats.cloth, 0.04, 2.1, 0.32, 0.16, 0.16, 0.19, INK, { n: 6, rings: 2, jitter: 0, dark: 0.8 }); f.limb(mats.cloth, [0.06, 2.09, 0.44], [0.1, 2.02, 0.78], 0.075, 0.015, 0xc8c0ac, { n: 4 }); f.lump(mats.cloth, 0.17, 2.15, 0.4, 0.025, 0.025, 0.025, 0xf0ead8, { n: 4, rings: 1, jitter: 0 });
  }
  { // the middle of the Mistwood: somebeast has bent a pole over between the trunks and hung a lantern off it, low, over a ring of stones trodden bare
    const x = -138.6, z = -11.4, y = height(x, z), f = frame(x, z, 0.5, y); worn(x, z, 1.7, { col: 0xa89468 });
    f.limb(mats.wood, [-1.3, -0.3, 0], [-1.05, 1.7, 0], 0.09, 0.07, 0xa08458, { n: 5 }); f.limb(mats.wood, [-1.05, 1.7, 0], [-0.55, 2.5, 0], 0.07, 0.05, 0xa08458, { n: 5 }); f.limb(mats.wood, [-0.55, 2.5, 0], [0.1, 2.62, 0], 0.05, 0.03, 0xa08458, { n: 5 }); f.limb(mats.cloth, [0.1, 2.62, 0], [0.1, 2.05, 0], 0.02, 0.02, 0xe0c480, { n: 4 });
    f.lump(mats.ember, 0.1, 1.76, 0, 0.17, 0.23, 0.17, 0xffc860, { n: 5, rings: 1, jitter: 0, dark: 0.85, light: 1 }); f.lump(mats.wood, 0.1, 2.02, 0, 0.23, 0.1, 0.23, 0x8a7050, { n: 5, rings: 1, jitter: 0, cut: 0 }); { const p = f.P(0.1, 1.76, 0); lanterns.push(V(p.x, p.y, p.z)); }
    for (let k = 0; k < 7; k++) { const a = k * 0.9 + 0.3; f.lump(ROCK, 0.1 + Math.cos(a) * 1.15, 0, Math.sin(a) * 1.0, 0.2 + 0.08 * noise(k, 2), 0.14, 0.17, k % 2 ? 0xb8b4a0 : 0x9a9a88, { n: 6, rings: 1, cut: 0 }); }
  }
  { // the mill's yard, burnt: a cart went with it, and left a wheel leaning on what was its axle, with the blue still on it
    const f = frame(-38.2, 63.4, 2.3), R = 1.15, tilt = 0.24, P = (a, r, v = 0) => [Math.sin(a) * r, R + 0.02 + Math.cos(a) * r, 0.1 + v - (R + Math.cos(a) * r) * tilt], BLUE = 0x4a92e0, M = 12;
    for (let k = 0; k < M; k++) { const a = k / M * Math.PI * 2, b = (k + 1) / M * Math.PI * 2, burnt = k === 6 || k === 7; f.limb(mats.cloth, P(a, R), P(b, R), 0.12, 0.12, burnt ? 0x2a2420 : BLUE, { n: 4, solid: true }); if (k !== 7) f.limb(mats.cloth, P(a + 0.26, 0.1), P(a + 0.26, R), 0.06, 0.05, burnt ? 0x2a2420 : 0xe8bc48, { n: 4 }); }
    f.limb(mats.cloth, P(0, 0, -0.12), P(0, 0, 0.2), 0.2, 0.16, 0xd8482c, { n: 7, end: true }); f.limb(mats.wood, [-1.5, 0.35, -0.7], [1.2, 1.3, -0.55], 0.12, 0.1, 0x2a2420, { n: 5, solid: true, end: true }); f.limb(mats.wood, [1.0, 0, -1.0], [1.15, 1.35, -0.5], 0.09, 0.07, 0x2a2420, { n: 5 }); f.limb(mats.wood, [-0.4, 0.05, -1.5], [2.1, 0.08, -1.2], 0.08, 0.05, 0x342c26, { n: 5 });
  }

  // ---- up here: at the two places the rope goes, something to look up at
  const ropeEnd = (hold, side) => { // a length of old rope still on the hold, its end worn through, a scrap of red tied in it
    const p = V(hold.x + side[0] * 0.24, hold.y + 0.15, hold.z + side[1] * 0.24), q = V(p.x + 0.05, p.y - 1.5, p.z), r = V(q.x + 0.1, q.y - 0.35, q.z);
    for (let k = 0; k < 3; k++) B.limb(mats.cloth, V(hold.x - 0.3, hold.y - 0.05 + k * 0.1, hold.z - 0.2 + k * 0.18), V(hold.x + 0.3, hold.y - 0.02 + k * 0.1, hold.z - 0.16 + k * 0.18), 0.07, 0.07, C(0xe0c480)); // turns round it
    B.limb(mats.cloth, p, q, 0.075, 0.07, C(0xe0c480), { n: 4 }); for (let k = 0; k < 4; k++) B.limb(mats.cloth, q, V(q.x + Math.cos(k * 1.6) * 0.17, r.y, q.z + Math.sin(k * 1.6) * 0.17), 0.04, 0.012, C(0xf0d8a0)); // frayed
    const f = frame(q.x, q.z, 0.4, q.y + 0.34); f.cloth([0, 0.1, 0], [0.95, -0.02, 0.1], 0.3, 0xf03a30, { full: 0.1 }); f.cloth([0.05, 0, 0.04], [0.7, -0.4, 0.2], 0.26, 0xd82a28); f.lump(mats.cloth, 0, 0, 0, 0.12, 0.12, 0.12, 0xf03a30, { n: 5, rings: 1, jitter: 0 });
  };
  { // the mill: flour, from the yard round the corner to under the hoist, up the wall below its door
    const h = hooks.find((k) => k.place === 'place/mill'), mx = cellX(7.45), mz = cellZ(6.55); worn(h.foot.x, h.foot.z - 0.8, 1.5); const spill = (x, z, r, k) => { const y = height(x, z); B.lump(mats.cloth, x, y + 0.02, z, r, 0.035, r * 0.7, C(0xfcf8ec), { n: 7, rings: 1, cut: 0, jitter: 0.35, dark: 0.95, light: 1.05, seed: k * 3.1 }); };
    [[-22.8, 59.8, 0.4], [-21.6, 60.7, 0.55], [-20.2, 61.3, 0.4], [-19.0, 62.0, 0.6], [-17.8, 61.9, 0.5], [-16.8, 62.3, 0.7], [-15.4, 61.7, 1.0], [-14.4, 60.6, 0.7], [-15.6, 60.0, 0.8]].forEach(([x, z, r], k) => spill(x, z, r, k));
    for (let k = 0; k < 9; k++) { const u = -0.78 + k * 0.195, b = 0.25 + noise(k, 3) * 2.2, w = 0.1, X = h.hold.x + u, Z = mz + 4.06, top = h.foot.y + 3.02; B.quad(mats.cloth, V(X - 0.015, h.foot.y + b, Z), V(X + 0.015, h.foot.y + b, Z), V(X + w, top, Z), V(X - w, top, Z), [C(0xa8a490), C(0xa8a490), C(0xfcf8ec), C(0xfcf8ec)], false, 1); }
    ropeEnd(h.hold, [0, -1]); // (the sack that's on it goes up and down: crews.js)
    B.limb(mats.wood, V(h.hold.x - 0.12, h.hold.y - 0.02, h.hold.z - 0.5), V(h.hold.x + 0.12, h.hold.y - 0.02, h.hold.z - 0.5), 0.34, 0.34, C(0xc89a5a), { n: 8, end: true }); // its wheel
    void mx;
  }
  { // the oak: a climber's pegs up the bark as far as they lasted, the bark rubbed pale, and the same old rope over the limb
    const h = hooks.find((k) => k.place === 'place/hill'), y = h.foot.y; ropeEnd(h.hold, [1, 0]); worn(h.foot.x, h.foot.z - 0.3, 1.8); trodden([[77.4, -46.6], [79.2, -49], [h.foot.x, h.foot.z - 0.3]]);
    for (let k = 0; k < 4; k++) { const t = -Math.PI / 2 + (k % 2 ? 0.28 : -0.28), px = OAK.x + Math.cos(t) * 1.15, pz = OAK.z + Math.sin(t) * 1.15; B.limb(mats.wood, V(px, y + 0.9 + k * 0.62, pz), V(px + Math.cos(t) * (k === 3 ? 0.18 : 0.42), y + 0.95 + k * 0.62, pz + Math.sin(t) * (k === 3 ? 0.18 : 0.42)), 0.07, 0.06, C(0xf0d090), { n: 4, end: true }); }
    B.lump(mats.grass, h.foot.x, y + 0.02, h.foot.z, 1.0, 0.03, 0.8, C(0xe0c890), { n: 8, rings: 1, cut: 0, jitter: 0.2, dark: 0.95 }); // the ground under it, worn bare
  }

  // ---- everywhere else: grass on the verges, stones on the scar, moon-pale things on the downs
  scatter('hbM', 3.4, (x, z, n) => { if (n > 0.4 && trackAt(x, z) < 0.2 && height(x, z) > -0.2) tuft(x, z, 1.3 + n * 0.7, 0.6 + n * 0.4, n > 0.88 ? 'flower' : 'grass', leafCol(0xa8c458, x, z)); }, 59);
  scatter('c', 3.1, (x, z, n) => { if (n > 0.4 && trackAt(x, z) < 0.2 && !near(x, z, STOOLFREE)) tuft(x, z, 1.3, 0.8 + n * 0.3, n > 0.7 ? 'fern' : 'grass', leafCol(0x92b848, x, z)); }, 61);
  // Where the footing goes from wading to over her head, it shows: reeds standing in the last of the shallows, and pale stones along a bank that drops straight in.
  { const land_ = [[-3.4, 60.7], [-2.9, 62.2], [115.4, 56.6], [114.6, 58.8], [POL.x - 8, POL.z], [ISLE.x - 8, ISLE.z + 1]]; // (not where a boat comes in)
    const isles = [], put = new Set(), full = (x, z) => { const a = Math.floor(x / 1.15), b = Math.floor(z / 1.15); if (put.has(a * 1000 + b)) return true; put.add(a * 1000 + b); return false; };
    for (let i = LX0; i < LX1; i += 0.75) for (let j = LZ0; j < LZ1; j += 0.75) {
      const n = noise(i * 1.7, j * 1.3), x = i + (n - 0.5) * 0.7, z = j + (noise(j, i) - 0.5) * 0.7, d = depth(x, z); if (d < -0.9 || d > 0.7 || (x > 0 && x < 48 && z < 45) || !drowning(x, z, 1.5) || land_.some(([a, b]) => Math.hypot(x - a, z - b) < 3.2) || full(x, z)) continue;
      const y = height(x, z); if (d > 0.08) { if (n > 0.34) { const card = () => B.card(F, x, y - 0.05, z, 1.05 + n * 0.5, d + 0.75 + n * 0.75, TILES.reed, C(n > 0.62 ? 0xc8cc74 : 0xa8bc5c), { ry: n * 9, foot: 0.55 }); if (glyphAt(x, z) === 'i') isles.push(card); else card(); } }
      if (d < 0.3 && n < 0.72) { const s = 0.16 + 0.2 * noise(i, j * 2); B.lump(ROCK, x, y - 0.03, z, s * 1.3, s * 0.9, s, tint(0xc4bca4, n, 0.2), { n: 5, rings: 1, cut: 0, jitter: 0.3, seed: i }); }
      else if (d < 0.62 && n < 0.42) B.lump(ROCK, x, y - 0.03, z, 0.26 + 0.2 * n, d + 0.02 + 0.12 * noise(j, i * 2), 0.24 + 0.1 * noise(i, j), tint(0xb8b498, n, 0.2), { n: 5, rings: 1, cut: 0, jitter: 0.3, seed: j }); // and standing up out of what can be waded: where there's no stone showing, it's deep
    }
    if (isles.length) turns((t) => !t.burnt('place/heron'), () => isles.forEach((f) => f())); }
  scatter('e', 3.3, (x, z, n) => { if (n > 0.3 && Math.abs(z - HMID) > 1.8 && clearOfLanes(x, z, 1.2) && Math.hypot(x - 43, z - 34) > 6 && !near(x, z, [[21, 36.4, 3.2], [25, 39.4, 2], [37, 40, 1.8], [31.5, 33.2, 1.6]])) tuft(x, z, 1.3 + n * 0.5, 0.8 + n * 0.5, n > 0.55 ? 'fern' : 'grass', leafCol(0x7aa848, x, z), { cross: n > 0.8 }); }, 67);
  for (let k = 0; k < 90; k++) { const x = X0 + 3 + noise(k, 71) * (X1 - X0 - 6), z = Z0 + 3 + noise(71, k * 1.7) * (Z1 - Z0 - 6); if (Math.abs(x - 3) < 8 && z > 6 || Math.hypot(x - 12, z) < 9 || Math.hypot(x - 25, z - 12) < 5 || (x > room.x0 - 1 && x < room.x1 + 1 && z > room.z0 - 1 && z < room.z1 + 1) || Math.abs(z) < 2.2 || Math.hypot(x + 7, z - 16) < 8 || Math.hypot(x + 38, z - 18) < 4) continue; tuft(x, z, 1.2 + noise(k, 5) * 0.6, 0.5 + noise(k, 6) * 0.3, k % 5 ? 'grass' : 'flower', leafCol(0x9ccc58, x, z)); }

  // the rim: dark woods all round the world's edge, clumped and ragged, with clearings, so the skyline reads as
  // woodland going on rather than a fence (the first viewsheds showed two even rows of lifted canopies: a colonnade)
  const rimTree = (x, z, s) => {
    const y = height(x, z), t = x * 1.7 + z;
    B.stem(mats.wood, x, y - 0.3, z, 0.34 * s, 0.2 * s, 3 * s, C(0x5a4c3c), { n: 4 });
    mass(x + Math.cos(t) * 0.7 * s, y + 3.4 * s, z + Math.sin(t) * 0.7 * s, 2.5 * s, leafCol(0x58803c, x, z), { cards: 2, n: 6, seed: t, flat: 0.8 });
    mass(x - Math.cos(t) * 0.7 * s, y + 5.1 * s, z - Math.sin(t) * 0.7 * s, 1.8 * s, leafCol(0x64903e, x, z, 1), { cards: 0, n: 5, seed: t + 9, flat: 0.95 });
  };
  const rimAt = (x, z, k) => {
    const clump = noise(x * 0.06 + 3, z * 0.06 + 9);
    if (clump < 0.28) return; // a clearing
    if (x > LX1) { B.stem(mats.wood, x, height(x, z) - 0.3, z, 0.45, 0.1, 2 + noise(z, x) * 5, C(0x342c28), { n: 4, lean: 0.6, dir: k }); return; } // burnt, beyond the Burning
    rimTree(x, z, 0.7 + clump * 1.3 + noise(k, x + z) * 0.5);
  };
  { // along its foot, thorn and fern; on its face, roots and ivy; so it reads as a bank under a wood
    const face = (x, z, ox, oz, k) => {
      const g = glyphAt(x + ox * 1.5, z + oz * 1.5); if (!g || g === 'h' || g === 'L') return; const n = noise(x * 0.9, z * 0.9), burnt = g === 'B', wet = 'pikn'.includes(g), bx = x + ox * 1.9, bz = z + oz * 1.9, a = Math.atan2(ox, oz);
      if (burnt) { if (n > 0.5) B.stem(mats.wood, bx, height(bx, bz) - 0.3, bz, 0.3, 0.05, 1.4 + n * 2, C(0x342c28), { n: 4, solid: false }); return; }
      if (n > 0.42) bush(bx, bz, 0.9 + n * 0.5, 1.2 + n * 1.5, leafCol(wet ? 0x7a9448 : 0x6a8c3a, x, z), { cards: 2, n: 5, tile: n > 0.7 ? 'berry' : 'spray' }); else tuft(bx, bz, 1.7, 1.2, n > 0.2 ? 'fern' : 'grass', leafCol(0x86ac4c, x, z));
      for (let e = 0; e < 4; e++) { // hung on it, from its foot to its lip
        const d = -0.3 + e * 0.85, q = noise(k * 1.3 + e * 7, (x + z) * 0.7 + e), px = x - ox * d + oz * (q - 0.5) * 2.4, pz = z - oz * d + ox * (q - 0.5) * 2.4; if (q < 0.34) continue;
        B.card(F, px + ox * 0.3, height(px, pz) - 0.5, pz + oz * 0.3, 2.3, 1.7, TILES[q > 0.6 ? 'sprig' : e > 2 ? 'grass' : 'fern'], leafCol(0x6a9a44, px, pz, k), { ry: a, lean: -0.12, foot: 0.62 });
      }
      if (k % 3 === 0) { const py = height(x - ox * 1.6, z - oz * 1.6); B.limb(mats.wood, V(x - ox * 1.6, py + 0.1, z - oz * 1.6), V(x - ox * 0.3 + oz * (n - 0.5) * 2, py - 2.2, z - oz * 0.3 + ox * (n - 0.5) * 2), 0.15, 0.03, C(0x8a6e4c)); } // a root out of the bank
    };
    let k = 0; for (let x = LX0 + 1; x < LX1; x += 2.6) { face(x, LZ0, 0, 1, k++); face(x, LZ1, 0, -1, k++); } for (let z = LZ0 + 1; z < LZ1; z += 2.6) { face(LX0, z, 1, 0, k++); face(LX1, z, -1, 0, k++); }
  }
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
    'place/heron': at(ISLE.x - 5, ISLE.z + 1),
    'place/lammas': at(cellX(4.5), cellZ(6.5)),
    'place/mistwood': at(cellX(2.5), cellZ(2.5)),
    'place/coppice': at(cellX(1.5), cellZ(3.5)),
    'place/barrows': at(cellX(0.6), cellZ(1.1)),
    'place/glow': at(cellX(2.5), cellZ(1.5)),
    'place/rookery': at(cellX(3.5), cellZ(1)),
    'place/ridge': at(cellX(7), cellZ(1)),
    'place/barn': at(BARN.x - BARN.w / 2 - 1.8, BARN.z),
    'place/barnloft': at(BARN.x - 6.5, BARN.z, LOFT),
    'place/granary': at(GRAN.x, GRAN.z, gy),
    'place/carr': at(cellX(12.5), 62.5), // on the boards, clear of the sallow that grows up through them
    'place/burning': at(cellX(15.5), cellZ(3.5)),
    'place/culvert': at(CROOM.x1 - 0.8, 58.2, CROOM.floor), // in the corner by the way out to the Carr. (It was the middle of the room: a save loaded in there began in the Rat King's lap)
    'place/underhedge': at((UROOM.x0 + UROOM.x1) / 2, (UROOM.z0 + UROOM.z1) / 2, UROOM.floor),
    'place/barrowhalls': at(GB.x + 11, GB.z - 0.4, BH.floor),
    'place/delvings': at(GB.x - 9, (DV.z0 + DV.z1) / 2 + 1, DV.floor),
    'place/springhead': at((SH.x0 + SH.x1) / 2 + 5, (SH.z0 + SH.z1) / 2 + 2, SH.floor),
    'place/pollard': at(POL.x - 2.5, POL.z, 0.2),
  };

  // ------------------------------------------------------------ where things stand: every hearth, beast, detail, tool and book
  // Each { pos, face }: her feet's height, and the way it looks (0 is south, as page.face). The other systems place by these.
  const spots = {};
  const spot = (id, x, z, fx = x, fz = z + 1, y = height(x, z)) => { spots[id] = { pos: V(x, y, z), face: Math.atan2(fx - x, fz - z) }; };
  {
    // the Library's yard and hall (the hall's own hearth is library.js's)
    spot('npc/rue', -9.4, 19.6, -12.5, 17.5, 0); spot('npc/delve', 20.4, 13.6, 17, 11, 0);
    spot('npc/wend', -29, 11.5, -24, 9, 0); spot('npc/wick', -36.4, 15.6, -32, 11, 0);
    spot('mercy/frame', 25, 12, 25, 0, 0); spot('detail/inscription', 25, 8.6, 25, 12, 0);
    spot('detail/tamsinlid', -7.45, 16.4, -12, 16.4, 0); spot('book/calendar', -16.2, 13.2, -14, 11, 1.05); spot('detail/emptyautumn', 13.8, 20.4, 8, 16, 0);
    // the fields: the hares' ground
    spot('hearth/fields', -76, -4); spot('folk/hares', -84.5, 3, -78, 0); spot('detail/hareforms', -83, 13, -83, 8);
    spot('detail/chalkfigure', -88, -21.5, -90, -30); spot('detail/mapfill', -96, -20.5, -92, -16);
    // the hedge: the hedge folk's, and the squirrels' trees
    spot('folk/hedge', 21, 36.4, 16, 35); spot('detail/hedgedoors', 25, 39.6, 24, 36); spot('detail/sling', 31.5, 33.2, 28, 35);
    spot('squirrel/red1', 34.4, 36.6, 28, 35); spot('squirrel/red2', -66, 36.4, -60, 34); spot('detail/squirrelcache', 37, 40, 34, 36);
    spot('detail/hedgeoaks', 11.6, 32.4, 14, 36); spot('detail/stumps', 43, 33.4, 38, 36);
    // Lammas Field
    spot('hearth/lammas', -79, 57); spot('detail/tamsinpot', -76.6, 58.4, -79, 57); spot('detail/returning', -92, 53, -86, 54);
    spot('detail/sapling', -97, 61, -92, 58); spot('detail/kindling', -60, 52.6, -62, 57); spot('npc/thrift', -183, 71.5, -178, 68);
    // the Mistwood's far side, and the downs
    spot('hearth/coppice', -157.5, 3); spot('folk/sleepers', -152.8, -2.4, -156, 0); spot('tool/pole', -162, -3.6, -158, -1); spot('detail/sleepingwood', -149, 4.4, -153, 1);
    spot('tool/lantern', -134.5, -39, -132, -35); spot('hearth/barrows', -169.5, -34.6);
    // the Delvings, below
    const DY = DV.floor;
    spot('hearth/delvings', -161, -33.4, -161, -30, DY); spot('folk/delvers', -157.6, -36, -160, -33, DY); spot('detail/potheap', -152.4, -37.6, -154, -34, DY);
    spot('detail/kilns', -146.2, -34.6, -152, -34.6, DY); spot('detail/goldtool', -155.8, -31.4, -158, -34, DY);
    spot('detail/flintpicks', -174, -37.4, -170, -35, DY); spot('detail/delvingslines', -178.6, -33.6, -172, -34, DY);
    // Tithe Hill and its foot
    spot('hearth/hillfoot', 84, 7.4); spot('detail/tollgate', 98, 10.4, 92, 8);
    spot('detail/pothelm', 84, -16.5, 79, -15); spot('detail/tallytoken', 87.6, -23.6, 82, -22); spot('detail/sackline', 90, -31.5, 84, -30);
    spot('detail/staddlestones', 97.2, -46.6, 92, -42); spot('detail/granarywell', 112.6, -52.6, 110, -48); spot('detail/notunnel', 103, -55, 104, -48);
    // the Carr, the Springhead, the tower
    spot('hearth/carr', 111, 63.4); spot('folk/carr', 114.6, 66.2, 110, 62); spot('carr/stool', 109.2, 64.6, 111, 63.4); // (companions.js puts the stool out, when there's somebeast to sit on it)
    const SY = SH.floor;
    spot('hearth/springhead', 101.8, -31.8, 106, -34, SY); spot('sign/springhead', 105.6, -40.6, 108, -36, SY);
    spot('book/ledger', GRAN.x + 6.6, GRAN.z - 4.2, GRAN.x, GRAN.z, gy + 1.05);
  }
  for (const id of ['hareforms', 'hedgedoors', 'hedgeoaks', 'tollgate', 'kilns']) spots[`detail/${id}`].drawn = true; // the land has the thing itself; for the rest finds.js draws it here
  // Each captain's ground: clear and level out to r, `entry` where she comes in, `foe` where the captain waits.
  const arenas = {};
  const arena = (place, x, z, r, floor, ex, ez, fx, fz) => { arenas[place] = { center: V(x, floor, z), r, floor, entry: V(ex, floor, ez), foe: V(fx, floor, fz) }; };
  arena('place/mill', -35, 56.4, 7.6, height(-35, 56.4), -27.4, 58, -39, 55.6);
  arena('place/ashbridge', 65.4, -1.1, 6.5, 0, 60, -1.2, 69.4, -1.2);
  arena('place/culvert', (CROOM.x0 + CROOM.x1) / 2, 55, 7.2, CROOM.floor, CROOM.x0 + 1.6, 55, 84.4, 55);
  arena('place/barnloft', BARN.x, BARN.z, 7.2, LOFT, BARN.x - 6.8, BARN.z, BARN.x + 4.5, BARN.z);
  arena('place/barrowhalls', GB.x, (BH.z0 + BH.z1) / 2, 7, BH.floor, GB.x + 11, (BH.z0 + BH.z1) / 2, GB.x - 6, (BH.z0 + BH.z1) / 2);
  arena('place/heron', ISLE.x, ISLE.z, 7.4, WATER.pond + 0.75, ISLE.x - 5.6, ISLE.z + 1, ISLE.x + 4, ISLE.z - 1);
  arena('place/pollard', POL.x, POL.z, 6.8, 0.15, POL.x - 4, POL.z, POL.x + 3.4, POL.z);
  arena('place/burning', BURN.x, BURN.z, 8.4, 0.15, BURN.x - 7.6, BURN.z, BURN.x + 3.6, BURN.z);
  arena('place/granary', GRAN.x, GRAN.z, 7, gy, GRAN.x, GRAN.z + 5.8, GRAN.x, GRAN.z - 3);

  { // over the Rookery's cliff a thorn leans out from the scar, and a rope's been round it before
    const x = cellX(5) + 2.5, z = cellZ(1) + 1.5, y = height(x, z), T = V(x - 3.0, y + 2.1, z);
    B.limb(mats.wood, V(x + 0.6, y - 0.4, z), V(x - 0.9, y + 1.5, z + 0.1), 0.34, 0.26, C(0x7a624a), { n: 5 }); B.limb(mats.wood, V(x - 0.9, y + 1.5, z + 0.1), T, 0.26, 0.14, C(0x7a624a), { n: 5, end: true }); B.limb(mats.wood, V(x - 1.5, y + 1.7, z), V(x - 2.4, y + 3.3, z + 0.9), 0.13, 0.04, C(0x7a624a));
    mass(x - 0.6, y + 3.0, z - 0.2, 1.5, leafCol(0xb8642c, x, z), { flat: 0.6, cards: 3, tile: 'berry', seed: 4 }); mass(x - 2.0, y + 3.5, z + 0.7, 1.1, leafCol(0x9a8a34, x, z), { flat: 0.6, cards: 2, tile: 'berry', seed: 9 }); B.feelBox(x + 0.4, y - 0.4, z, 0.7, 1.4, 0.7);
    B.limb(mats.cloth, V(T.x + 0.35, y + 2.28, z), V(T.x + 0.35, y - 3.4, z + 0.06), 0.06, 0.06, C(0xe0c480), { n: 4 }); for (const o of [-0.1, 0, 0.1]) B.limb(mats.cloth, V(T.x + 0.35 + o, y + 1.95, z - 0.24), V(T.x + 0.35 + o, y + 2.3, z + 0.02), 0.05, 0.05, C(0xf0d8a0), { n: 4 });
    B.quad(mats.cloth, V(T.x + 0.3, y - 1.6, z + 0.08), V(T.x - 0.5, y - 1.9, z + 0.16), V(T.x - 0.45, y - 1.38, z + 0.14), V(T.x + 0.3, y - 1.2, z + 0.08), C(0xe0342a), false, 1); B.quad(mats.cloth, V(T.x + 0.3, y - 1.2, z + 0.07), V(T.x - 0.45, y - 1.38, z + 0.13), V(T.x - 0.5, y - 1.9, z + 0.15), V(T.x + 0.3, y - 1.6, z + 0.07), C(0xc02a22), false, 1);
  }

  // The ways that want a tool and that nothing plays yet: where she stands to take each, and where it puts her. `foot` and
  // `top` are her feet; a rope's `hold` is what it goes over, as in `hooks`.
  const HOLE = { x: POL.x + 4.1, z: POL.z + 1.2, y: 0.16 }, MOUTH2 = { x: SH.x1 - 0.2, z: (SH.z0 + SH.z1) / 2 + 2 }, HATCH = { x: GRAN.x + 4.6, z: GRAN.z + 3.4 };
  const crossings = [
    { way: 'way/rookery/ridge', tool: 'tool/rope', foot: at(cellX(5) - 2.6, cellZ(1) + 1.5), top: at(cellX(5) + 4.2, cellZ(1) + 2.9), hold: V(cellX(5) - 0.15, height(cellX(5) + 2.5, cellZ(1) + 1.5) + 2.2, cellZ(1) + 1.5) },
    { way: 'way/barn/barnloft', tool: 'tool/rope', foot: at(BARN.x - BARN.w / 2 - 1.9, BARN.z), top: V(BARN.x - 7.6, LOFT, BARN.z), hold: V(BARN.x - BARN.w / 2 - 2, LOFT + 4.1, BARN.z) },
    { way: 'way/barrows/barrowhalls', tool: 'tool/pole', foot: at(GB.x, GB.z + 14.4), top: V(GB.x + 11, BH.floor, GB.z - 0.4), over: at(GB.x, GB.z + 7.6), by: [V(GB.x, height(GB.x, GB.z + 6.6) + 0.1, GB.z + 6.4), V(GB.x + 11.4, BH.floor + 2.6, GB.z - 0.4)] },
    { way: 'way/mill/heron', tool: 'tool/coracle', foot: V(-3.4, WATER.pond + 0.18, 60.7), top: at(ISLE.x - 5.4, ISLE.z + 1), also: [V(-2.9, WATER.pond, 62.2)] },
    { way: 'way/carr/pollard', tool: 'tool/coracle', foot: at(115.4, 56.6), top: V(POL.x - 5, 0, POL.z), also: [V(114.6, WATER.carr, 58.8)] },
    { way: 'way/pollard/springhead', tool: 'tool/lantern', foot: V(POL.x + 3.6, 0.2, POL.z + 1), top: V(MOUTH2.x - 1.7, SH.floor, MOUTH2.z), by: [V(HOLE.x, HOLE.y - 1.3, HOLE.z), V(MOUTH2.x - 0.3, SH.floor + 0.5, MOUTH2.z)] },
    { way: 'way/springhead/granary', tool: 'tool/rope', foot: V((SH.x0 + SH.x1) / 2 + 4.6, SH.floor, (SH.z0 + SH.z1) / 2 - 2.8), top: V(HATCH.x - 1.3, gy, HATCH.z), hold: V((SH.x0 + SH.x1) / 2 + 4.6, SH.floor + 4.2, (SH.z0 + SH.z1) / 2 - 2.8), by: [V((SH.x0 + SH.x1) / 2 + 4.6, SH.floor + 3.6, (SH.z0 + SH.z1) / 2 - 2.8), V(HATCH.x, gy - 1.2, HATCH.z)] },
  ];

  // ---- and what says so: from ten paces each of them should look like something that's used
  {
    const way = (w) => crossings.find((c) => c.way === `way/${w}`), dayfall = (X, Z, F_, T_, r = 0.95, m = 1) => { // daylight down a hole: a bright mouth, a shaft, and where it lands
      const day = (k) => C(0xffffff).multiplyScalar(k * m), ring = (k, q, y) => V(X + Math.cos(k * 0.785) * q, y, Z + Math.sin(k * 0.785) * q);
      for (let k = 0; k < 8; k++) { B.tri(mats.day, V(X, T_, Z), ring(k, r, T_), ring(k + 1, r, T_), day(0.85), false); B.tri(mats.day, V(X, F_ + 0.05, Z), ring(k + 1, r * 2, F_ + 0.05), ring(k, r * 2, F_ + 0.05), [day(0.4), day(0), day(0)], false); B.quad(mats.day, ring(k + 1, r * 1.4, F_), ring(k, r * 1.4, F_), ring(k, r, T_), ring(k + 1, r, T_), [day(0.02), day(0.02), day(0.13), day(0.13)], false); }
    };
    { const c = way('rookery/ridge'); worn(c.foot.x, c.foot.z, 1.9); trodden([[-81, -44.6], [-78, -44], [c.foot.x, c.foot.z]]); worn(c.top.x, c.top.z, 1.6); trodden([[cellX(5) + 1.4, cellZ(1) + 1.7], [c.top.x, c.top.z], [c.top.x + 5, c.top.z + 0.4]]); }
    { const c = way('barn/barnloft'); worn(c.foot.x, c.foot.z, 1.9); trodden([[90, -19.4], [93, -18.8], [c.foot.x, c.foot.z]]); ropeEnd(c.hold, [0, 1]); }
    { // over the barrow's moat: the lintel stones that were its bridge, thrown down and standing out of the water on their ends, too steep to climb and near enough together to go over
      const c = way('barrows/barrowhalls'); poled(c.foot.x, c.foot.z, Math.PI, { r: 2.1, stump: -1 }); trodden([[c.foot.x + 0.6, c.foot.z + 7], [c.foot.x + 0.2, c.foot.z + 3.5], [c.foot.x, c.foot.z]]);
      for (const [u, r, w, h, d, ry, tip] of [[-0.95, 11.7, 1.1, 1.9, 0.6, 0.3, 0.35], [0.7, 10.9, 1.0, 2.3, 0.65, -0.4, -0.3], [-0.55, 9.6, 1.2, 2.1, 0.6, 0.15, 0.25], [1.15, 9.0, 0.8, 1.5, 0.6, 0.8, -0.4]]) {
        const X = GB.x + u, Z = GB.z + r, y = WATER.moat - 0.5, f = frame(X, Z, ry, y), q = [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]], col = tint(0xc4c0ac, noise(u, r), 0.12), lo = C(0x5c6458);
        const A = q.map(([a, b]) => f.P(a, 0, b)), T = q.map(([a, b], k) => f.P(a * 0.8 + tip, h + (k % 2 ? 0.22 : -0.1), b * 0.8)); for (let k = 0; k < 4; k++) { const n = (k + 1) % 4; B.quad(ROCK, A[n], A[k], T[k], T[n], [lo, lo, col, col], true, 1.4); } B.quad(ROCK, T[3], T[2], T[1], T[0], C(0xdcd8c0), true, 1.4); // its top, lichened pale
      }
      const w0 = frame(way('barrows/barrowhalls').top.x + 0.6, GB.z - 0.4, 0, BH.floor); for (const [a, b] of [[-0.12, 0.05], [0.16, -0.1]]) for (let k = 0; k < 3; k++) w0.limb(mats.dim, [a + (k % 2) * 0.12, 4.2 - k * 1.25, b], [a + ((k + 1) % 2) * 0.12, 4.2 - (k + 1) * 1.25, b + 0.06], 0.075 - k * 0.012, 0.065 - k * 0.012, 0xb89a6c, { n: 4 }); // roots, down the way the day comes: they'd take her weight
    }
    { // at the Carr, and at the mill: the grass where boats go in; and where they come to
      for (const [x, z, r] of [[-4.6, 60.2, 1.3], [way('mill/heron').top.x, way('mill/heron').top.z, 1.7], [115.4, 56.6, 1.6]]) worn(x, z, r);
      const moor = (x, z, a) => { const y = Math.max(height(x, z), -1.2), t = B.stem(mats.wood, x, y - 0.4, z, 0.1, 0.08, 1.7, C(0xa8865a), { n: 5, solid: false, lean: 0.12, dir: a, cap: true }); rag(t.x, t.y - 0.22, t.z, a); };
      // At the Carr's end there's a boat only when she has one: tied up there and no way of taking it, it teased her (12-26). Till then there's the post, a line
      // gone slack in the water, and whoever's in the tree has theirs, by its door, the whole black width of the water off.
      turns((t) => !t.burnt('place/pollard'), () => coracle(POL.x - 9.4, POL.z - 0.9, 0.6, WATER.carr - 0.1));
      turns((t) => t.has('tool/coracle'), () => coracle(114.6, 58.8, 1.9, WATER.carr - 0.1));
      turns((t) => !t.has('tool/coracle'), () => { let a = V(116.3, WATER.carr + 0.62, 57.6); for (const [x, y, z] of [[115.9, 0.16, 57.9], [115.3, 0.03, 58.2], [114.7, 0.03, 58.0], [114.2, 0.03, 58.5]]) { const b = V(x, WATER.carr + y, z); B.limb(mats.cloth, a, b, 0.045, 0.04, C(0xd8c48a), { n: 4 }); a = b; } });
      moor(ISLE.x - 6.6, ISLE.z + 2.3, 1.2); moor(116.4, 57.6, 0.4); moor(POL.x - 7.7, POL.z + 2.4, 2.6);
    }
    { // in the great pollard's floor, where a root has rotted out: a hole, a ladder's ends standing out of it, and some withies laid over so nobeast walks in
      const g = frame(HOLE.x, HOLE.z, -0.5, HOLE.y), M = 14, K = (c, amb = 0.5) => litBy(V(HOLE.x, 0.4, HOLE.z), C(c), POL.lamps, amb), P = (r, i, y) => { const a = i / M * Math.PI * 2, q = r * (0.92 + 0.16 * noise(i % M, 3)); return g.P(Math.cos(a) * q, y, Math.sin(a) * q); };
      for (let i = 0; i < M; i++) { const a = K(0x6a4c2c), b = C(0x3a180a); B.quad(mats.dim, P(0.72, i, 0.02), P(0.72, i + 1, 0.02), P(1.0, i + 1, 0.05), P(1.0, i, 0.05), [b, b, a, a], false, 1);  g.limb(mats.lit, [Math.cos(i / M * 6.283) * 1.0, 0.03, Math.sin(i / M * 6.283) * 1.0], [Math.cos((i + 1.3) / M * 6.283) * 1.06, 0.06, Math.sin((i + 1.3) / M * 6.283) * 1.06], 0.11, 0.07, K(i % 3 ? 0x9a7448 : 0xc8a060), { n: 4 }); }
      fromBelow(HOLE.x, HOLE.y + 0.02, HOLE.z, 0.76); { const l = g.P(1.25, 0, 0.7); lantern(l.x, l.z, HOLE.y, 1.7); }
      for (const o of [-0.26, 0.26]) g.limb(mats.lit, [o, -0.1, 0.42], [o, 1.25, 0.8], 0.055, 0.05, K(0xe0b878, 0.7), { n: 4, end: true }); for (const y of [0.3, 0.72, 1.1]) g.limb(mats.lit, [-0.34, y, 0.43 + y * 0.28], [0.34, y, 0.43 + y * 0.28], 0.035, 0.035, K(0xd0a868, 0.7));
      for (let k = 0; k < 4; k++) g.limb(mats.lit, [-0.95, 0.09, -0.62 + k * 0.3], [0.95, 0.09, -0.55 + k * 0.3 + (k % 2) * 0.1], 0.03, 0.022, K(0x8a6a40));
      const r = g.P(0.3, 1.12, 0.77), f = frame(r.x, r.z, -0.5, r.y); f.lump(mats.dim, 0, 0, 0, 0.09, 0.09, 0.09, 0xd83028, { n: 5, rings: 1, jitter: 0 }); for (const q of [[[0, 0.08, 0.02], [0, -0.16, 0.02], [0.66, -0.2, 0.1], [0.7, 0.06, 0.1]]]) { f.quad(mats.dim, ...q, 0xd83028, { both: true }); }
    }
    { // where that comes out: a hole in the Springhead's end wall with the willow's roots coming through it, and two steps down off the sill
      const x = SH.x1 - 0.12, z = MOUTH2.z, F_ = SH.floor, A = 8, P = (r, k, o = 0) => { const t = k / A * Math.PI; return V(x - o, F_ + 0.45 + Math.sin(t) * r * 1.35, z - Math.cos(t) * r); }, K = (c, amb = 0.45) => litBy(V(x - 0.6, F_ + 1.4, z), C(c), SH.lamps || [], amb);
      for (let k = 0; k < A; k++) { B.tri(mats.dim, V(x, F_ + 0.45, z), P(1.0, k + 1), P(1.0, k), [C(0x020202), C(0x14100c), C(0x14100c)], false); const c = P(1.18, k + 0.5, 0.14); B.box(mats.warm, c.x, c.y - 0.24, c.z, 0.42, 0.48, 0.44, tint(0xb8b8a4, noise(k, 2)).multiplyScalar(0.62), { solid: false }); }
      B.box(mats.dim, x + 0.02, F_, z, 0.06, 0.5, 2, C(0x14100c), { solid: false }); for (const [o, h] of [[0.32, 0.44], [0.86, 0.22]]) B.box(mats.warm, x - o, F_, z, 0.56, h, 2.0, C(0xa8a894).multiplyScalar(0.62), { solid: true });
      const f = frame(x, z, -Math.PI / 2, F_); for (const [a, b, c, d, r] of [[-0.7, 1.75, -1.15, 0.5, 0.09], [-0.2, 1.8, -0.35, 0.95, 0.07], [0.45, 1.7, 0.75, 0.62, 0.1], [0.8, 1.5, 1.35, 0.2, 0.07]]) { f.limb(mats.dim, [a, b, -0.05], [(a + c) / 2, (b + d) / 2 + 0.25, 0.4], r, r * 0.7, K(0xc09a68)); f.limb(mats.dim, [(a + c) / 2, (b + d) / 2 + 0.25, 0.4], [c, d, 0.5], r * 0.7, r * 0.25, K(0xa8845a)); }
      f.lump(mats.dim, 0.8, 1.2, 0.46, 0.08, 0.08, 0.08, 0xd83028, { n: 5, rings: 1, jitter: 0 }); f.quad(mats.dim, [0.8, 1.26, 0.48], [0.8, 1.02, 0.48], [1.4, 0.94, 0.62], [1.44, 1.2, 0.62], 0xd83028, { both: true });
    }
    { // the well, from under it: the day down the shaft, and a frayed end of rope with a scrap of red in it; and from over it, a hatch in the granary's floor under a rope off the beam
      const c = way('springhead/granary'), h = c.hold; dayfall(h.x, h.z, SH.floor, SH.floor + 5.3, 0.86, 0.9);
      const f = frame(h.x, h.z, 0.5, SH.floor); f.limb(mats.dim, [0.1, 5.4, 0], [0.16, 3.1, 0.05], 0.055, 0.05, 0xd8bc78, { n: 4 }); for (let k = 0; k < 4; k++) f.limb(mats.dim, [0.16, 3.1, 0.05], [0.16 + Math.cos(k * 1.6) * 0.14, 2.8, 0.05 + Math.sin(k * 1.6) * 0.14], 0.03, 0.01, 0xe8d098); f.lump(mats.dim, 0.15, 3.4, 0.05, 0.1, 0.1, 0.1, 0xd83028, { n: 5, rings: 1, jitter: 0 }); f.quad(mats.dim, [0.18, 3.48, 0.05], [0.18, 3.22, 0.05], [0.86, 3.1, 0.2], [0.9, 3.4, 0.2], 0xd83028, { both: true });
      const g = frame(HATCH.x, HATCH.z, 0, gy + 0.07), K = (c2) => litBy(V(HATCH.x, gy + 0.3, HATCH.z), C(c2), GRAN.lamps, 0.5);
      g.quad(mats.dim, [-0.72, 0.01, 0.72], [0.72, 0.01, 0.72], [0.72, 0.01, -0.72], [-0.72, 0.01, -0.72], 0x3a180a); fromBelow(HATCH.x, gy + 0.085, HATCH.z, 0.7); for (const [a, b, w, d] of [[0, -0.8, 1.76, 0.16], [0, 0.8, 1.76, 0.16], [-0.8, 0, 0.16, 1.76], [0.8, 0, 0.16, 1.76]]) g.box(mats.lit, a, 0, b, w, 0.09, d, K(0xe0b070));
      g.box(mats.lit, 0, 0.0, 1.62, 1.6, 0.08, 1.4, K(0xa87c48), { tex: 1 }); for (const u of [-0.5, 0.5]) g.box(mats.lit, u, 0.08, 1.62, 0.14, 0.05, 1.3, K(0x7a5630)); // its lid, laid back
      g.limb(mats.lit, [0.0, 5.6, 0.0], [0.05, 0, 0.04], 0.05, 0.05, K(0xf0d088), { n: 4 }); g.lump(mats.lit, 0.05, 0.62, 0.04, 0.09, 0.08, 0.09, 0xe03428, { n: 5, rings: 1, jitter: 0 }); g.quad(mats.lit, [0.06, 0.68, 0.04], [0.06, 0.5, 0.04], [0.36, 0.3, 0.14], [0.4, 0.5, 0.14], 0xe03428, { both: true }); // its rope, down into it: it hung in the air a yard off the floor, and looked to be somewhere else and to do something else
    }
    { // the Springhead's hearth has to breathe, and this is where it does it, up on the hill: a low ring of stones, black at the lip, and an iron
      // grating over it with the fire showing between the bars. (It had a windlass, a bucket, a lantern and a path to it, and one of them took it for the way down.)
      const { x, z } = spots['hearth/springhead'].pos || spots['hearth/springhead'], y = height(x, z), f = frame(x, z, 0.3, y), IRON = 0x3a3430, top = 0.6;
      worn(x + 0.3, z - 0.2, 2.3, { col: 0x3c3a28 }); // the grass round it, sooted
      for (let k = 0; k < 10; k++) { const a = k / 10 * Math.PI * 2, h = (k % 3) * 0.04; f.box(mats.stone, Math.cos(a) * 1.0, -0.35, Math.sin(a) * 1.0, 0.46, 0.83 + h, 0.7, k % 2 ? 0x9a9888 : 0x868474, { ry: -a, solid: true, tex: 1.2 }); f.box(ROCK, Math.cos(a) * 0.98, 0.48 + h, Math.sin(a) * 0.98, 0.56, 0.1, 0.72, k % 2 ? 0x342e28 : 0x453d34, { ry: -a });
        if (k % 2) { f.box(ROCK, Math.cos(a) * 1.21, 0.08, Math.sin(a) * 1.21, 0.08, 0.3, 0.4, 0x241e1a, { ry: -a }); f.box(mats.ember, Math.cos(a) * 1.24, 0.13, Math.sin(a) * 1.24, 0.06, 0.2, 0.28, 0xe87a28, { ry: -a }); } } // (every other one has a hole left in it for the draught)
      fromBelow(x, y + 0.08, z, 0.86, top - 0.12);
      for (let k = 0; k < 10; k++) { const P = (t, r) => f.P(Math.cos(t / 10 * Math.PI * 2) * r, top - 0.02, Math.sin(t / 10 * Math.PI * 2) * r); B.tri(mats.ember, f.P(0, top + 0.2, 0), P(k + 1, 0.86), P(k, 0.86), [C(0xffc060), C(0xb84414), C(0xb84414)], false); } // the glow, close up under the bars
      for (let k = -3; k <= 3; k++) { const u = k * 0.24, w = Math.sqrt(0.9 - u * u); const h = top + 0.36 * (1 - u * u / 0.95); for (const o of [-1, 1]) { f.limb(ROCK, [u, top, o * w], [u, h, 0], 0.035, 0.035, IRON, { n: 4 }); if (k % 2) f.limb(ROCK, [o * w, top, u], [0, h + 0.03, u], 0.04, 0.04, IRON, { n: 4 }); } }
      f.feel(0, top - 0.2, 0, 1.7, 0.4, 1.7); // and it holds
      dayfall(x, z, SH.floor + 1.6, SH.floor + 3.75, 0.5, 0.7); // and from under it
    }
  }

  // ---- where the jackdaws sit. One on the tower, and one at each of the places they'll carry her: the edge it uses, white with years of them, down the face of it and over the
  // ground before it. It's from there they take her up (main.js), and there's one sitting on it (crossings.js), so there's nothing to look for. `drop`: how far that edge is over her feet; `out`: how far off its foot.
  const daws = {}, perch = (place, x, y, z, face, drop, out = 0.26, w = 0.42) => {
    const v = daws[place] = V(x, y, z); v.face = face + Math.PI; const f = frame(x, z, face, y), LIME = (k) => tint(k % 4 ? 0xf0ece0 : 0xdad8cc, noise(k, x), 0.08);
    f.lump(mats.cloth, 0, 0, 0, w, 0.045, w * 0.7, LIME(1), { n: 7, rings: 1, cut: 0, jitter: 0.25, dark: 0.95 }); f.lump(mats.cloth, w * 0.7, 0, 0.04, w * 0.4, 0.035, w * 0.36, LIME(4), { n: 6, rings: 1, cut: 0, jitter: 0.3, dark: 0.95 });
    for (let k = 0; k < 9; k++) { const u = (k - 4) * w * 0.27, h = drop * (0.35 + 0.6 * noise(k * 1.9, z)), a = 0.06 + 0.07 * noise(z, k); f.quad(mats.cloth, [u - a * 0.5, -h, out + 0.02], [u + a * 0.5, -h, out + 0.02], [u + a, 0.03, out], [u - a, 0.03, out], LIME(k)); }
    for (let k = 0; k < 22; k++) { const a = k * 2.4, r = 0.15 + 1.2 * Math.sqrt((k + 0.5) / 22), u = Math.cos(a) * r, v = out + 0.7 + Math.sin(a) * r * 0.75, p = f.P(u, 0, v), s = (0.12 + 0.2 * noise(k, x * 1.3)) * (1.25 - 0.55 * r), g = place === 'place/tower' ? y - drop : place === 'place/mill' ? y - drop - 0.72 * Math.abs(p.z - z) : Math.max(y - drop - 0.6, height(p.x, p.z)); if (v < out + 0.05) continue; B.lump(mats.cloth, p.x, g + 0.02, p.z, s * 1.4, 0.03, s, LIME(k), { n: 6, rings: 1, cut: 0, jitter: 0.35, dark: 0.95, seed: k }); if (k % 5 === 1) { const q = f.P(u + 0.35, 0, v + 0.1); B.limb(mats.cloth, V(p.x, g + 0.07, p.z), V(q.x, g + 0.09, q.z), 0.045, 0.01, C(0x24242c), { n: 3 }); } } // and a feather or two
  };
  { // on the tower, the north edge, over from where the rope comes up: one of its low merlons
    const a = -Math.PI / 2 - Math.PI / 24, T = { x: 12, z: 0 }; perch('place/tower', T.x + 5.2 * Math.cos(a), 23, T.z + 5.2 * Math.sin(a), Math.atan2(-Math.cos(a), -Math.sin(a)), 1.0, 0.24);
  }
  for (const [place, x, z] of [['place/barrows', -174.9, -42.6], ['place/rookery', -105.3, -44.1]]) { // out in the open, a stone set up on its end with its back to the tower
    const f = frame(x, z, Math.atan2(anchors[place].x - x, anchors[place].z - z), height(x, z)); f.lump(ROCK, 0, 0.3, 0, 0.42, 0.72, 0.36, 0xb4ae98, { n: 7, rings: 2, cut: -0.5, jitter: 0.12, dark: 0.6 }); f.box(ROCK, 0, -0.3, 0, 0.62, 1.22, 0.5, 0xa8a48e, { tex: 1.2, ry: 0.1 }); f.lump(ROCK, -0.72, 0, 0.1, 0.3, 0.22, 0.24, 0x9a9684, { n: 6, rings: 1, cut: 0 }); f.feel(0, -0.3, 0, 0.7, 1.3, 0.6); perch(place, x, height(x, z) + 1.0, z, f.face, 1.0, 0.36, 0.36);
  }
  { // at the mill, the end of the ridge that looks to the tower: the post that stands up through the thatch there
    const r = camps['place/mill'].ridge, x = r.x + 4.6, y = 8.41; B.stem(mats.wood, x, y - 0.6, r.z, 0.24, 0.2, 1.15, C(0x9a8460), { n: 6, solid: false, cap: true }); B.feelBox(x, y - 0.6, r.z, 0.42, 1.15, 0.42); perch('place/mill', x, y + 0.55, r.z, -Math.PI / 2, 0.55, 0.22, 0.26);
  }
  { // in the great pollard, to one side of the door: the stump of one of its own knees, broken off short
    const x = POL.x - 3.5, z = POL.z + 4.75, y = 0.75; B.stem(mats.lit, x, -1.0, z, 0.5, 0.3, 1.75, C(0x8a7454), { n: 7, flare: 0.5, solid: false, cap: true }); B.feelBox(x, -1.0, z, 0.6, 1.75, 0.6); perch('place/pollard', x, y, z, Math.atan2(3.5, -4.75), 0.85, 0.34, 0.32); /* (out of reach of the boat at the door: put down there, she was offered the row home before the flight) */
  }

  return {
    height, waterAt, zones, gates, changes, shells, crossings, underFloor: (p) => Math.abs(p.x - GRAN.x) < GRAN.w / 2 && Math.abs(p.z - GRAN.z) < GRAN.d / 2 && p.y < gy - 1, anchors, agreement, corridors, hooks, camps, spots, arenas, oak, sprig,
    landmarks: { deep, huts, barrow: GB, pollard: POL, isle: { x: ALDER.x - 1.5, z: ALDER.z + 0.5 }, figure: FIG, granary: { x: GRAN.x, y: GRIDGE - 10.4, z: GRAN.z }, barn: { x: BARN.x, y: bg, z: BARN.z },
      archRidge: ARCH_R, archHedge: ARCH_H, causeway: CAUSE, culvert: CROOM, millLane: { a: LANE_A, b: LANE_B }, warmHoles, lanterns, daws, millChimney: V(cellX(7.45) + 2.9, height(cellX(7.45), cellZ(6.55)) + 9.5, cellZ(6.55) - 2.4) },
    glyphAt, worn, trodden, lantern, rag, poled, railed, change, sill, ramps: [CTRENCH, UTRENCH], lampLit, roomLamps: { 'place/delvings': DV.lamps, 'place/springhead': SH.lamps },
  };
}
