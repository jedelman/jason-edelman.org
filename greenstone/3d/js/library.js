// Greenstone Library, built from DMML's export (data/world.json, written by export-world from the design as DMML).
// The facts place it: Greenstone's 16 by 8 lattice (lattice/greenstone/row1..row8) gives the Library's cells and its
// neighbours; place/tower is I4 and above, place/stacks is H4 and below; the Library's ways (way/library/*) put a gate
// on whichever side faces each way's place, and say what each way needs (the tower needs tool/rope, the stacks need
// tool/lantern). The hearth at H5 is the design's (drafts/greenstone/design.md: "the hearth and start are H5"). What
// the facts don't say (the shape of a wall, how a tower breaks) is this slice's.
//
// World units are paces: the page stands about 1.1 tall. x runs east and z south; the origin is the Library's middle.

import * as THREE from 'three';
import { CW, CD, COLS, cellX, cellZ, readWorld, cellOf, noise, sm, Builder, V, C, tint } from './kit.js';
import { buildLand } from './land.js';
import { makeFringe, makePlain, makeRipple, makeTangle } from './textures.js';
import { n64ify } from './n64.js';
import { seeThrough, see } from './seethrough.js';

export { CW, CD, cellX, cellZ, readWorld };

/** The materials the land needs besides the ones it's given: leaves cut out of a texture, cloth, the rooms below, and
 *  water that moves. */
function dressMats(mats) {
  if (mats.fringe) return;
  // The cut-out leaves do whatever mats.leaf does (thin out before the camera, turn with the season, sway in the wind:
  // seethrough.js, weather.js), so their shader is built by calling its, and rebuilt when it changes.
  const map = makeFringe(), size = { value: new THREE.Vector2(128, 64) }, f = new THREE.MeshLambertMaterial({ map, vertexColors: true, side: THREE.DoubleSide, alphaTest: 0.45 }), leaf = mats.leaf;
  f.alphaToCoverage = true;
  f.onBeforeCompile = function (shader, r) {
    leaf.onBeforeCompile.call(this, shader, r); shader.uniforms.uTexSize = size;
    // lit by the way the leaves face (up and out), whichever side of the card is seen
    shader.fragmentShader = shader.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n\tnormal = normalize( vNormal );');
  };
  f.customProgramCacheKey = () => `${leaf.customProgramCacheKey()}|fringe`;
  mats.fringe = f;
  // What each of the two wears by season (sky.js, seasonTone, changes them over): the first is what the rest of the year has.
  f.userData.year = { rest: map, 'season/winter': makeFringe('winter'), 'season/spring': makeFringe('spring') }; leaf.userData.year = { rest: leaf.map, 'season/winter': makeTangle() };
  // Cloth, sacking, clay. And the rooms under the ground: the same stone and the same cloth, giving back most of the light
  // painted in their vertices whatever the sun does.
  const plain = makePlain(), lam = (map) => seeThrough(n64ify(new THREE.MeshLambertMaterial({ map, vertexColors: true })));
  const warm = (map) => {
    const w = lam(map), was = w.onBeforeCompile, key = w.customProgramCacheKey();
    w.onBeforeCompile = function (shader, r) { was.call(this, shader, r); shader.fragmentShader = shader.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n\ttotalEmissiveRadiance += diffuseColor.rgb * 0.8;')
      // no weather in here, and a room's far wall shows, faintly, past the reach of her lantern: by its own lamps
      .replace('#include <fog_fragment>', '#ifdef USE_FOG\n\tgl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, 0.94 * smoothstep( fogNear, fogFar * 2.8, vFogDepth ) );\n#endif'); };
    w.customProgramCacheKey = () => `${key}|warm`; return w;
  };
  mats.cloth = lam(plain); mats.warm = warm(mats.stone.map); mats.dim = warm(plain); mats.lit = warm(mats.wood.map);
  mats.water.map = makeRipple(); n64ify(mats.water);
}

/** Which of the leaves are a crown's, so that winter can take them (weather.js, dress): a lump of leaves that hangs clear of
 *  the ground. Hedges and bushes stand on it, and keep theirs. Each lump has a number, 1 to 255, and the low ones go first. */
function crowns(meshes, mats, height) {
  for (const m of meshes) if (m.material === mats.leaf) {
    const p = m.geometry.attributes.position.array, k = new Uint8Array(p.length / 3), seen = new Set(), id = [0, 0, 0]; let from = 0, low = 1e9, x = 0, z = 0;
    const shut = (to) => { // a run of triangles that share corners is one lump
      const n = to - from; if (n && low - height(x / n, z / n) > 0.95) k.fill(1 + Math.floor(noise((x / n) * 5.3 + 11, (z / n) * 5.3) * 254.99), from, to);
      from = to; low = 1e9; x = z = 0; seen.clear();
    };
    for (let v = 0; v < k.length; v += 3) {
      for (let c = 0; c < 3; c++) { const i = (v + c) * 3; id[c] = (Math.round(p[i] * 512) * 73856093) ^ (Math.round(p[i + 1] * 512) * 19349663) ^ (Math.round(p[i + 2] * 512) * 83492791); }
      if (seen.size && !seen.has(id[0]) && !seen.has(id[1]) && !seen.has(id[2])) shut(v);
      for (let c = 0; c < 3; c++) { const i = (v + c) * 3; seen.add(id[c]); low = Math.min(low, p[i + 1]); x += p[i]; z += p[i + 2]; }
    }
    shut(k.length); m.geometry.setAttribute('crown', new THREE.BufferAttribute(k, 1, true));
  }
}

export function buildLibrary(world, mats, { season = 'season/autumn' } = {}) {
  dressMats(mats);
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

  // ------------------------------------------------------------ the land: every cell of the lattice (land.js)
  const room = { x0: SX - 9, x1: SX + 9, z0: SZ - 6, z1: SZ + 6, floor: -3.5 }; // the stacks, below
  const land = buildLand(world, B, mats, { X0, X1, Z0, Z1, GX0, GX1, LANE, room, south: gates.find((g) => g.side === 'south'), season });
  const height = land.height;

  // ------------------------------------------------------------ the walls
  const STONE = 0x9aa58e, WALL_H = 6, WALL_T = 1.6, GAP = 5, PALE = 0xe0dac2, EARTH = 0xc8b07c;
  const lamps = land.landmarks.lamps = []; // (where the Library's own hang, for sky.js: it does what they do to the ground and the air after dark)
  /** A lamp in an iron cage, on a bracket out of a wall (`out`: which way, a unit [x, z]) or on its own post from `post` high. */
  const lamp = (x, y, z, out = null, post = null) => {
    lamps.push(V(x, y + 0.12, z));
    if (out) B.box(mats.wood, x - out[0] * 0.2, y + 0.3, z - out[1] * 0.2, 0.06 + Math.abs(out[0]) * 0.5, 0.07, 0.06 + Math.abs(out[1]) * 0.5, C(0x7a644a), { solid: false });
    if (post !== null) B.stem(mats.wood, x, post, z, 0.09, 0.07, y - post, C(0x8a6a44), { n: 5 });
    B.box(mats.ember, x, y - 0.02, z, 0.2, 0.28, 0.2, C(0xffcf70), { solid: false, shade: 0.92 }); B.box(mats.wood, x, y + 0.26, z, 0.32, 0.07, 0.32, C(0x7a644a), { solid: false }); B.box(mats.wood, x, y - 0.07, z, 0.26, 0.05, 0.26, C(0x7a644a), { solid: false });
  };
  /** What stands beside a way through is built slantwise into it, so somebeast who clips it slides in and isn't stopped dead (all three newcomers ran
   *  square into a gate's tower, one of them three times running, 12-26). `pts` goes round its foot, from the edge of the opening to the tip of it and
   *  back to the wall: [x, z, how high it is there]. */
  const cheek = (pts, col) => {
    const n = pts.length, mx = pts.reduce((a, p) => a + p[0], 0) / n, mz = pts.reduce((a, p) => a + p[1], 0) / n, low = (p) => V(p[0], height(p[0], p[1]) - 0.3, p[1]), top = (p) => V(p[0], height(p[0], p[1]) + p[2], p[1]), dim = col.clone().multiplyScalar(0.72);
    for (let k = 0; k < n - 1; k++) { let a = pts[k], b = pts[k + 1]; if ((b[1] - a[1]) * (a[0] - mx) - (b[0] - a[0]) * (a[1] - mz) > 0) [a, b] = [b, a]; B.quad(mats.stone, low(a), low(b), top(b), top(a), [dim, dim, col, col], true, 1.6); }
    for (let k = 1; k < n - 1; k++) { const q = [pts[0], pts[k], pts[k + 1]].map(top); if (q[1].clone().sub(q[0]).cross(q[2].clone().sub(q[0])).y < 0) q.reverse(); B.tri(mats.stone, ...q, tint(PALE, 0.4), true, 1.6); }
  };
  // The posterns: two little doors in the east wall, over the Holloway, one toward each end of it. There's one way out of that lane
  // for somebeast without tools, home; these are two more places to take it (custom/walking has it free, both ways).
  const POSTERNS = [Z0 + 6, Z1 - 6], PW = 1;
  const wallRun = (ax, az, bx, bz, side) => {
    const horiz = az === bz, len = horiz ? bx - ax : bz - az;
    const g = gates.find((g) => g.side === side);
    const spans = [];
    if (g) { const a = g.at - (horiz ? ax : az); spans.push([0, a - GAP / 2], [a + GAP / 2, len]); } else spans.push([0, len]);
    if (side === 'east') for (const z of POSTERNS) { const k = spans.findIndex(([a, b]) => z - az > a && z - az < b), [a, b] = spans[k]; spans.splice(k, 1, [a, z - az - PW], [z - az + PW, b]); B.box(mats.stone, ax, 2.7, z, WALL_T, WALL_H - 2.7, PW * 2, tint(STONE, 0.4), { bottom: true }); B.box(mats.stone, ax, WALL_H, z, WALL_T, 0.9, 0.9, tint(STONE, 0.6), { solid: false }); }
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
      // and what tells it from the wall either side of it, by day and in the dark: its jambs and lintel in pale stone, a lamp on each side, inside and out
      const J = (u, y, w, h, d, k = 0) => B.box(mats.stone, horiz ? gx + u : gx, y, horiz ? gz : gz + u, horiz ? w : d, h, horiz ? d : w, tint(PALE, noise(gx + u, y + k), 0.1), { solid: false, tex: 1.2 });
      for (const o of [-1, 1]) for (let k = 0; k < 5; k++) J(o * (GAP / 2 + (k % 2 ? 0.05 : 0.2)), k * 0.92, k % 2 ? 0.5 : 0.8, 0.9, 2.96, k);
      for (let k = -3; k <= 3; k++) J(k * 0.76, WALL_H - 1.44 + (3 - Math.abs(k)) * 0.05, 0.74, 0.62, WALL_T + 0.24, k);
      for (const o of [-1, 1]) for (const q of [-1, 1]) if (side !== 'east' || q < 0) cheek([[GAP / 2, 1.4, 1.9], [5.2, 3.15, 1.1], [7.2, 0.8, 1.6]].map(([u, v, h]) => (horiz ? [gx + o * u, gz + q * v, h] : [gx + q * v, gz + o * u, h])), tint(STONE, noise(gx + o, gz + q))); // (out of the east gate there's only the trunk)
      for (const q of [-1, 1]) land.landmarks.lanterns.push(horiz ? V(gx, height(gx, gz + q * 2.6) + 2.2, gz + q * 2.6) : V(gx + q * 2.6, height(gx + q * 2.6, gz) + 2.2, gz)); // what the four of them do to the ground in it, after dark (sky.js, nearLamps)
      for (const o of [-1, 1]) for (const q of [-1, 1]) { const u = o * (GAP / 2 + 0.75), v = q * 1.72; lamp(horiz ? gx + u : gx + v, 2.9, horiz ? gz + v : gz + u, horiz ? [0, q] : [q, 0]); }
    }
  };
  wallRun(X0, Z0, X1, Z0, 'north');
  wallRun(X0, Z1, X1, Z1, 'south');
  wallRun(X0, Z0, X0, Z1, 'west');
  wallRun(X1, Z0, X1, Z1, 'east');
  for (const [x, z] of [[X0, Z0], [X1, Z0], [X0, Z1], [X1, Z1]]) B.box(mats.stone, x, 0, z, 4, WALL_H + 3, 4, tint(STONE, noise(x, z)));

  // ------------------------------------------------------------ paths across the yard (drawn, not felt)
  const FLAG = 0xb7b49c;
  const path = (ax, az, bx, bz, w = 2.6, up = 0.04) => {
    const dx = bx - ax, dz = bz - az, L = Math.hypot(dx, dz);
    // laid over the ground a pace at a time: it rises through the gates, and a flat path would go under it there
    const n = Math.ceil(L), col = tint(FLAG, noise(ax, bz)), at = (k, u) => { const x = ax + (dx * k) / n + (dz / L) * u, z = az + (dz * k) / n - (dx / L) * u; return V(x, height(x, z) + up, z); };
    for (let k = 0; k < n; k++) for (const [u, v] of [[w / 2, 0], [0, -w / 2]]) B.quad(mats.flag, at(k, u), at(k, v), at(k + 1, v), at(k + 1, u), col, false);
  };
  for (const g of gates) {
    if (g.side === 'west') path(X0, g.at, room.x0 - 0.5, g.at);
    if (g.side === 'east') { // it bends to the end of the trunk, and is laid right up onto it
      path(X1 - 8, g.at, TX + 8, g.at); path(X1 - 3.6, g.at - 1.2, X1 - 8.6, g.at - 0.1, 2.5); path(X1 - 0.4, g.at - 1.2, X1 - 4, g.at - 1.2, 2.5);
    }
    if (g.side === 'south') path(g.at, Z1, g.at, TZ + 8);
  }
  // everybeast's feet, to the kitchen: from each gate, and round to the open side of it
  const HOME = [HX, HZ - 5.9];
  for (const g of gates) if (g.side === 'west') land.trodden([[X0 + 1.5, g.at + 1.2], [X0 + 10, g.at + 4.6], [HX - 13, HZ - 9], [HX - 5, HZ - 6.6], HOME], 1.25, EARTH, 0.8);
    else if (g.side === 'south') land.trodden([[g.at - 2.3, Z1 - 3.6], [g.at - 2.9, HZ + 3], [HX + 8, HZ - 2.4], [HX + 5, HZ - 5.4], HOME], 1.25, EARTH, 0.8);
    else if (g.side === 'east') land.trodden([[TX + 9.4, TZ + 0.8], [TX + 8.6, TZ + 5.6], [TX + 4, TZ + 9.8], [TX - 4, TZ + 10], [HX + 9, HZ - 5.2], HOME], 1.25, EARTH, 0.8); // (round the tower and past the foot of its stair, not over it)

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
  // it's open to the north, and that's where you go in: a pale beam over it on two posts, a lamp at each, and the step worn hollow
  for (const o of [-1, 1]) { const x = HX + o * 5; B.box(mats.wood, x, 0, hall.z0 - 0.1, 0.36, 3.3, 0.36, C(0xc8a068)); lamp(x - o * 0.02, 2.3, hall.z0 - 0.62, [0, -1]); B.limb(mats.wood, V(x - o * 0.1, 2.1, hall.z0 - 0.1), V(x - o * 1.3, 3.2, hall.z0 - 0.1), 0.1, 0.1, C(0xb08a54), { n: 4 }); cheek([[x - 0.46, hall.z0 + 0.1, 0.62], [x, hall.z0 - 0.92, 0.42], [x + 0.46, hall.z0 + 0.1, 0.62]], C(PALE)); }
  B.box(mats.wood, HX, 3.14, hall.z0 - 0.1, 10.8, 0.3, 0.32, C(0xd8b47c), { solid: false, tex: 1.4 }); B.box(mats.flag, HX, -0.02, hall.z0 - 0.3, 9.4, 0.09, 0.9, C(0xe0dcc4), { solid: false });
  // The other three sides tell her it's the wrong side of it (12-26: with a lit window in each she went round the hall three times, looking for the
  // door). The windows are shuttered; and along the back there's a lean-to, and the winter's wood under it. What light there is comes out at the front: a
  // lantern on an arm at either corner of it, to be seen from the side, and the grass between them pale with feet.
  for (const [x, z] of [[hall.x0 - 0.31, HZ + 1.2], [hall.x1 + 0.31, HZ + 0.4]]) { const w = (u, y, l, h, t, m, c) => B.box(m, x, y, z + u, t, h, l, C(c), { solid: false, shade: 0.9 }); for (const u of [-0.28, 0.28]) w(u, 1.35, 0.52, 0.9, 0.09, mats.wood, 0x5e6a4a); w(0, 1.52, 1.1, 0.07, 0.13, mats.wood, 0x3e4632); w(0, 1.98, 1.1, 0.07, 0.13, mats.wood, 0x3e4632); w(0, 1.2, 1.5, 0.16, 0.2, mats.stone, 0xb0aa94); w(0, 2.24, 1.5, 0.2, 0.14, mats.stone, 0xb0aa94); }
  { const z0 = hall.z1 + 0.3, z1 = z0 + 2.5, R = (x, t, d = 0) => V(x, 2.72 - 1.0 * t - d, z0 + (z1 - z0) * t), n = 9;
    for (let k = 0; k < n; k++) { const xa = hall.x0 - 0.2 + 10.4 * k / n, xb = xa + 10.4 / n - 0.03, c = tint(0x6a604a, noise(k, 4), 0.2), j = noise(k, 9) * 0.16; B.quad(mats.wood, R(xa, 1 + j), R(xb, 1 + j), R(xb, 0), R(xa, 0), [c, c, c.clone().multiplyScalar(0.8), c.clone().multiplyScalar(0.8)], false, 1.4); B.quad(mats.wood, R(xa, 0, 0.06), R(xb, 0, 0.06), R(xb, 1 + j, 0.06), R(xa, 1 + j, 0.06), C(0x2e261c), false, 1.4); }
    for (const x of [hall.x0 + 0.1, HX, hall.x1 - 0.1]) B.stem(mats.wood, x, 0, z1 - 0.2, 0.1, 0.08, 1.8, C(0x6e5c40), { n: 5 }); B.limb(mats.wood, V(hall.x0 - 0.1, 1.76, z1 - 0.2), V(hall.x1 + 0.1, 1.76, z1 - 0.2), 0.08, 0.08, C(0x6e5c40), { n: 4 });
    for (let r = 0; r < 4; r++) for (let k = 0; k < 6 - (r > 2 ? 2 : 0); k++) { const x = HX - 1.05 + k * 0.4 + (r % 2) * 0.17, y = 0.2 + r * 0.33, c = tint(0x7a6248, noise(k, r), 0.25); B.limb(mats.wood, V(x, y, z0 + 0.06), V(x + 0.03, y, z0 + 1.0 + noise(r, k) * 0.12), 0.19, 0.18, c, { n: 6 }); B.lump(mats.cloth, x + 0.03, y, z0 + 1.0 + noise(r, k) * 0.12, 0.16, 0.16, 0.04, C(0xd8b484), { n: 6, rings: 1, jitter: 0, dark: 0.85 }); } // (sawn ends, out)
    B.feelBox(HX, 0, z0 + 0.5, 2.6, 1.3, 1.1); }
  for (const o of [-1, 1]) { // (hung, not stood on the grass: the supper's table goes there)
    const x = HX + o * 5, X = x + o * 1.35, z = hall.z0 - 0.12; B.limb(mats.wood, V(x, 2.86, z), V(X + o * 0.12, 3.0, z), 0.07, 0.06, C(0xb08a54), { n: 4, end: true }); B.limb(mats.wood, V(x, 2.2, z), V(x + o * 0.75, 2.9, z), 0.05, 0.05, C(0xb08a54), { n: 4 }); B.limb(mats.cloth, V(X, 2.98, z), V(X, 2.76, z), 0.02, 0.02, C(0x4a3a28), { n: 4 });
    B.lump(mats.ember, X, 2.5, z, 0.17, 0.23, 0.17, C(0xffc860), { n: 5, rings: 1, jitter: 0, dark: 0.85 }); B.lump(mats.wood, X, 2.74, z, 0.24, 0.12, 0.24, C(0x8a7050), { n: 5, rings: 1, jitter: 0, cut: 0 }); land.landmarks.lanterns.push(V(X, 2.5, z));
  }
  // The south gate's behind the hall, and somebeast coming out of the front of it can't tell (12-26: six goes at it). So there are stones laid from the step,
  // round the end of the hall and to the gate's road; and on the gate a mast, with a long red pennant that's seen over the hall's roof from the tower's end of the yard.
  for (const g of gates) if (g.side === 'south') {
    const way = new THREE.CatmullRomCurve3([V(HX + 2.2, 0, hall.z0 - 1.5), V(hall.x1 + 0.4, 0, hall.z0 - 2.1), V(hall.x1 + 3.1, 0, hall.z0 + 0.7), V(hall.x1 + 3.9, 0, hall.z0 + 5), V(g.at - 1.5, 0, hall.z1 + 1.6)]), n = Math.round(way.getLength() / 1.12);
    for (let k = 0; k <= n; k++) { const p = way.getPointAt(k / n), t = way.getTangentAt(k / n), q = noise(k * 1.7, 6), w = 0.5 + 0.12 * q, l = 0.42 + 0.08 * noise(k, 2), s = (k % 2 ? 1 : -1) * 0.16, X = (a, b) => { const x = p.x + t.x * a + t.z * (b + s), z = p.z + t.z * a - t.x * (b + s); return V(x, height(x, z) + 0.065, z); };
      const c = tint(0xe6dfc4, q, 0.14), O = X(0, 0), R = [[l, 0.1], [l * 0.55, w], [-l * 0.6, w * 0.9], [-l, 0], [-l * 0.5, -w], [l * 0.6, -w * 0.85]].map(([a, b]) => X(a, b)); for (let i = 0; i < 6; i++) B.tri(mats.flag, O, R[i], R[(i + 1) % 6], c, false, 1.3); }
    const mx = g.at + GAP / 2 + 1.4, y0 = WALL_H + 2.2, H = y0 + 3.9; B.stem(mats.wood, mx, y0 - 0.2, Z1, 0.16, 0.08, H - y0, C(0xb08a58), { n: 5, solid: false }); B.lump(mats.ember, mx, H - 0.05, Z1, 0.17, 0.17, 0.17, C(0xf0c050), { n: 5, rings: 1, jitter: 0, dark: 0.8 }); for (const o of [-1, 1]) B.limb(mats.wood, V(mx + o * 0.7, y0, Z1), V(mx, y0 + 1.6, Z1), 0.08, 0.07, C(0x8a6a48), { n: 4 });
    const RED = C(0xd8402c), F = (t, v) => V(mx - 0.08 - 4.4 * t, H - 0.35 - 0.5 * t * t - v * (1.5 - 1.25 * t), Z1 + Math.sin(t * 6.5) * 0.3 * t); for (let k = 0; k < 6; k++) { const a = k / 6, b = (k + 1) / 6, c = RED.clone().multiplyScalar(1 - 0.16 * (k % 2)); B.quad(mats.cloth, F(b, 1), F(a, 1), F(a, 0), F(b, 0), c, false, 1); B.quad(mats.cloth, F(a, 1), F(b, 1), F(b, 0), F(a, 0), c, false, 1); }
    for (const o of [-1, 1]) { const u = g.at + o * (GAP / 2 + 1.5), z = Z1 - 1.47, W = (a, y) => V(u - a, y, z); // and down the yard side of its two towers, a cloth each of the same red, for whoever's looking at the ground
      B.limb(mats.wood, V(u - 0.75, 7.55, z), V(u + 0.75, 7.55, z), 0.05, 0.05, C(0xb08a58), { n: 4 }); B.quad(mats.cloth, W(-0.62, 4.3), W(0.62, 4.3), W(0.62, 7.5), W(-0.62, 7.5), RED, false, 1); for (const s of [-1, 1]) B.tri(mats.cloth, W(s * 0.62 - (s > 0 ? 0.62 : 0), 4.3), s > 0 ? W(0.62, 3.6) : W(-0.62, 3.6), s > 0 ? W(0.62, 4.3) : W(0, 4.3), RED.clone().multiplyScalar(0.86), false, 1); }
  }
  land.worn(HX, hall.z0 - 3.5, 2.0, { col: 0xf0d890 }); path(HX, hall.z0 - 0.6, HX, SZ + 7, 2.6, 0.085);
  B.box(mats.stone, HX, 0, hall.z1 - 0.9, 2.6, 0.9, 1.2, C(0x8e8a7c)); // the hearth
  B.box(mats.stone, HX, 0.9, hall.z1 - 0.5, 1.6, 5.6, 0.8, C(0x8a8678), { solid: false }); // its chimney
  B.box(mats.stone, HX, 0, hall.z1 - 0.98, 2.5, 0.88, 0.96, C(0x8e8a7c), { solid: false }); B.box(mats.stone, HX, 0.9, hall.z1 - 0.68, 1.5, 5.5, 0.36, C(0x8a8678), { solid: false }); // and a back to each, inside it: with the wall behind left out of the picture (main.js, beyond) they were a side apiece, hung in the air with the fire on nothing (12-26)
  // Tamsin's table, along the west wall, and her pot by the fire (the larder's dishes are the world's: crews.js)
  const table = { x: hall.x0 + 1.8, z: HZ - 1.0, y: 0.82, len: 4.2, far: hall.x0 + 0.75 }; // (far: a bench behind it, against the wall, so whoever's eating looks out over the dishes, and nobeast's between them and her. With room to get by between the end of it and the hearth)
  B.box(mats.wood, table.x, table.y - 0.12, table.z, 1.2, 0.12, table.len, C(0x8a6a44));
  for (const a of [-1, 1]) for (const b of [-1, 1]) B.box(mats.wood, table.x + a * 0.45, 0, table.z + b * (table.len / 2 - 0.3), 0.14, table.y - 0.1, 0.14, C(0x6a5034));
  for (const x of [table.x + 1.25, table.far]) B.box(mats.wood, x, 0.3, table.z, 0.4, 0.1, table.len - 0.4, C(0x7a5c3a), { solid: false }); // its benches
  B.feelBox(hall.x1 - 0.45, 0, HZ - 1.6, 0.24, 1.5, 2.1); // the rail of pot lids (finds.js draws it), against the other wall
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
  // the world keeps one book here that opens a way (book/mistwood): on a lectern at the far end, with a glow-worm by it
  const lectern = V(R.x0 + 2.4, F, SZ);
  B.box(mats.wood, lectern.x, F, SZ, 0.34, 1.0, 0.34, C(0x7a5c3a));
  B.box(mats.wood, lectern.x, F + 1.0, SZ, 0.62, 0.1, 1.0, C(0x8a6a44));
  for (const a of [-1, 1]) B.box(mats.smooth || mats.flag, lectern.x, F + 1.1, SZ + a * 0.2, 0.44, 0.07, 0.36, C(0xe8dcc0), { solid: false }); // it lies open
  { // and at the end of the room, on a pile of what's been read, a candle: somebeast keeps it, and it's what there is to walk toward
    const x = R.x0 + 0.62, z = SZ + 1.1, at = V(x, F + 1.36, z), lit = (p, c) => { const k = Math.max(0, 1 - at.distanceTo(p) / 5.2), q = k * k; return c.multiplyScalar(0.34).add(new THREE.Color(1.05 * q, 0.62 * q, 0.26 * q)); };
    [[0.62, 0.5, 0x7a3a30], [0.56, 0.44, 0x3e5a6a], [0.6, 0.4, 0x8a7238], [0.48, 0.42, 0x5a4a6a], [0.52, 0.4, 0x4a6a48], [0.44, 0.36, 0x8a4a34]].forEach(([w, d, c], k) => { B.box(mats.dim, x, F + k * 0.17, z, d, 0.15, w, C(c).multiplyScalar(0.5 + k * 0.09), { solid: false, ry: k * 0.5 }); B.box(mats.dim, x, F + k * 0.17 + 0.03, z, d + 0.02, 0.09, w - 0.06, C(0xd8ccaa).multiplyScalar(0.4 + k * 0.09), { solid: false, ry: k * 0.5 }); });
    B.limb(mats.dim, V(x, F + 1.0, z), V(x, F + 1.26, z), 0.07, 0.06, C(0xf0e4c0), { n: 6, end: true }); B.lump(mats.dim, x, F + 1.01, z, 0.14, 0.03, 0.14, C(0xf0e4c0), { n: 7, rings: 1, jitter: 0.2 }); B.lump(mats.ember, x, F + 1.36, z, 0.06, 0.13, 0.06, C(0xffd070), { n: 5, rings: 1, jitter: 0, dark: 0.85 });
    land.landmarks.deep?.push(at); // (and she's lit by it, and whoever's down here: sky.js)
    const nz = 12, ny = 4, wall = (i, j) => { const p = V(R.x0 + 0.012, F - F * j / ny * 0.88, R.z0 + (R.z1 - R.z0) * i / nz); return [p, lit(p, C(0x8c9480))]; }, floor = (i, j) => { const p = V(R.x0 + 0.02 + j * 1.05, F + 0.012, R.z0 + (R.z1 - R.z0) * i / nz); return [p, lit(p, C(0x9a9686))]; };
    for (let i = 0; i < nz; i++) for (let j = 0; j < ny; j++) { const [a, b, c, d] = [wall(i + 1, j), wall(i, j), wall(i, j + 1), wall(i + 1, j + 1)]; B.quad(mats.warm, a[0], b[0], c[0], d[0], [a[1], b[1], c[1], d[1]], false, 2); const [e, f, g, h] = [floor(i + 1, j), floor(i + 1, j + 1), floor(i, j + 1), floor(i, j)]; B.quad(mats.warm, e[0], f[0], g[0], h[0], [e[1], f[1], g[1], h[1]], false, 2); }
  }
  // and two more down the aisles, one each side of the stair's foot, in a saucer on a stack of books: away from the first it was dark (12-26)
  for (const [x, z] of [[R.x1 - 4.4, R.z0 + 0.5], [R.x1 - 2.6, R.z1 - 0.5]]) {
    [[0.6, 0.5, 0x3e5a6a], [0.54, 0.42, 0x8a4a34], [0.58, 0.4, 0x4a6a48], [0.44, 0.36, 0x8a7238]].forEach(([w, d, c], k) => { B.box(mats.dim, x, F + k * 0.17, z, w, 0.15, d, C(c).multiplyScalar(0.5 + k * 0.12), { solid: false, ry: k * 0.4 }); B.box(mats.dim, x, F + k * 0.17 + 0.03, z, w - 0.06, 0.09, d + 0.02, C(0xd8ccaa).multiplyScalar(0.4 + k * 0.12), { solid: false, ry: k * 0.4 }); });
    B.lump(mats.dim, x, F + 0.7, z, 0.15, 0.03, 0.15, C(0xf0e4c0), { n: 7, rings: 1, jitter: 0.2 }); B.limb(mats.dim, V(x, F + 0.68, z), V(x, F + 0.86, z), 0.07, 0.06, C(0xf0e4c0), { n: 6, end: true }); B.lump(mats.ember, x, F + 0.96, z, 0.06, 0.13, 0.06, C(0xffd070), { n: 5, rings: 1, jitter: 0, dark: 0.85 });
    land.landmarks.deep?.push(V(x, F + 1.1, z), V(x, F + 1.6, z)); // (twice over: it's a small light in a big dark room)
  }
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
  // the bell frame on top, empty: Mercy is still in pieces. It stands toward the yard and as high over the crown as it is so that what hangs in
  // it is seen over the parapet from down there (at half the height only the beam was).
  const bell = { at: V(TX, TOP + 8.05, TZ + 2.4), scale: 1.35, face: 0, up: (rung, weeks) => rung && weeks >= 1 }; {
    const { x, z } = bell.at, H = TOP + 8.2, OAK = C(0x8a6844), RAIL = C(0x74583a);
    for (const o of [-1, 1]) {
      for (const v of [-1, 1]) { B.limb(mats.wood, V(x + o * 2.85, TOP - 0.1, z + v * 1.45), V(x + o * 2.5, H, z + v * 0.16), 0.26, 0.21, OAK, { n: 4, solid: true, tex: 1.4 }); B.limb(mats.wood, V(x + o * 2.58, TOP + 5.6, z + v * 0.5), V(x + o * 1.1, H + 0.02, z), 0.13, 0.13, RAIL, { n: 4 }); }
      for (const [y, d] of [[2.6, 1.05], [5.4, 0.6]]) B.limb(mats.wood, V(x + o * (2.85 - y * 0.042), TOP + y, z - d), V(x + o * (2.85 - y * 0.042), TOP + y, z + d), 0.12, 0.12, RAIL, { n: 4 });
    }
    B.limb(mats.wood, V(x - 3.3, H + 0.1, z), V(x + 3.3, H + 0.1, z), 0.3, 0.3, C(0x9a7850), { n: 4, end: true, tex: 1.4 });
  }
  // the stair, winding up from the south and broken off a third of the way
  // Its foot's a doorstep that looks south, with a low wall on the yard's side of it that goes slantwise off the tower: whoever's running from the
  // hall to the east gate is put by, outside the kerb (ten in twelve of them ran up it, 12-26), and over the wall the flight's seen end on, going
  // away up, with a lamp at the bottom of it. Its kerb holds all the way; and where it breaks off, it widens to a stand, with nothing across the end of it but a sill: the hill, the fields and the smoke over them.
  const N = 72, TURN = Math.PI * 2, STAND = 8.5, Ro = (i) => RO + (STAND - RO) * sm((i - 58) / 7);
  for (let i = 0; i < N; i++) {
    const a = TH0 - (i / N) * TURN, b = TH0 - ((i + 1) / N) * TURN; // up the east side first
    const ya = (BREAK * i) / N, yb = (BREAK * (i + 1)) / N;
    const col = tint(0xa6ac94, noise(i, 7)).lerp(C(PALE), Math.max(0, 0.75 - i * 0.07, (i - 66) * 0.14)); // paler where most feet have been: its foot, and where the rope is
    const ra = Ro(i), rb = Ro(i + 1), ym = (ya + yb) / 2, yl = i ? ym - BREAK / N : -0.05; B.feel(at(RI, a, ya), at(ra, a, ya), at(rb, b, yb), at(RI, b, yb)); // her feet have a smooth ramp, and her eyes have steps, two and two so they're seen from the hall
    { const two = (i >> 1 & 1 ? 0.8 : 1.06) + 0.3 * Math.max(0, 1 - i / 18); B.quad(mats.flag, at(RI, a, ym), at(ra, a, ym), at(rb, b, ym), at(RI, b, ym), col.clone().multiplyScalar(two), false); B.quad(mats.flag, at(RI, a, ym), at(RI, a, yl), at(ra, a, yl), at(ra, a, ym), col.clone().multiplyScalar(i & 1 ? 0.62 : 0.4), false); }
    B.quad(mats.stone, at(ra, a, ya - 0.35), at(RI, a, ya - 0.35), at(RI, b, yb - 0.35), at(rb, b, yb - 0.35), col.clone().multiplyScalar(0.6), false);
    if (i < 1) continue;
    B.quad(mats.stone, at(ra, a, ya - 0.35), at(rb, b, yb - 0.35), at(rb, b, yb + 0.95), at(ra, a, ya + 0.95), col, true); // parapet, outside
    B.quad(mats.stone, at(rb - 0.25, b, yb), at(ra - 0.25, a, ya), at(ra - 0.25, a, ya + 0.95), at(rb - 0.25, b, yb + 0.95), col, true); // parapet, inside
    B.quad(mats.stone, at(ra, a, ya + 0.95), at(rb, b, yb + 0.95), at(rb - 0.25, b, yb + 0.95), at(ra - 0.25, a, ya + 0.95), tint(0xc4c8b0, noise(i, 5)), false); // its cope, pale: from on the stair or off it she can see where the edge goes
  }
  const THB = TH0 - TURN; // where it breaks
  { // at its foot, where the kerb begins, a post with a lamp on it, and the ground trodden to the first step; at its top, what's left of a wall across the end, and another lamp by where the rope goes
    const a = V(TX - 4.2, 0, TZ + 1.7), b = V(TX - 1.8, 0, TZ + 7.6), dx = b.x - a.x, dz = b.z - a.z, ry = -Math.atan2(dz, dx), n = 7, p = at(RO - 0.05, TH0 - 0.05, 0);
    for (let k = 0; k < n; k++) { const t = (k + 0.5) / n; B.box(mats.stone, a.x + dx * t, -0.3, a.z + dz * t, Math.hypot(dx, dz) / n + 0.03, 1.06 - 0.045 * k + 0.08 * noise(k, 3), 0.36, tint(PALE, noise(k, 4), 0.18), { ry, tex: 1.2 }); }
    B.box(mats.stone, b.x, -0.2, b.z, 0.5, 1.15, 0.5, C(PALE), { ry, tex: 1.2 }); B.box(mats.stone, p.x, -0.2, p.z, 0.5, 2.2, 0.5, C(PALE), { tex: 1.2 }); lamp(p.x, 2.07, p.z); // the wall's end, and the kerb's with the lamp on it
    const worn_ = (x0, z0, x1, z1, y, d, col) => { const l = Math.hypot(x1 - x0, z1 - z0), nx = -(z1 - z0) / l * d, nz = (x1 - x0) / l * d; B.quad(mats.flag, V(x0 + nx, y, z0 + nz), V(x1 + nx, y, z1 + nz), V(x1, y + 0.02, z1), V(x0, y + 0.02, z0), col, false, 1.6); B.quad(mats.flag, V(x0 + nx, -0.1, z0 + nz), V(x1 + nx, -0.1, z1 + nz), V(x1 + nx, y, z1 + nz), V(x0 + nx, y, z0 + nz), col.clone().multiplyScalar(0.5), false, 1.6); };
    worn_(b.x + 0.2, b.z - 0.35, p.x - 0.15, p.z - 0.1, 0.09, 0.75, C(0xe0dcc4)); // the doorstep, worn pale
    B.quad(mats.flag, V(b.x + 0.1, 0.1, b.z - 0.3), V(p.x, 0.1, p.z), V(TX + 0.05, 0.1, TZ + RI), V(TX - 2.6, 0.1, TZ + 3.6), C(0xc8c6ae), false, 1.6);
    land.trodden([[TX - 6, TZ + 9.9], [TX - 2.4, TZ + 9.8], [TX - 0.8, TZ + 7.9]], 1.0, EARTH, 0.85); land.trodden([[TX - 1, TZ + 14], [TX - 0.6, TZ + 10], [TX - 0.8, TZ + 7.6]], 1.0, EARTH, 0.8);
    for (const [r, h, w] of [[4.85, 1.35, 0.7], [5.45, 0.62, 0.5], [6.35, 0.4, 1.36], [7.45, 0.4, 0.88], [8.2, 1.5, 0.6]]) { const v = at(r, THB + 0.02, BREAK - 0.3); B.box(mats.stone, v.x, v.y, v.z, 0.34, h + 0.3, w, tint(0xb8bca4, noise(r, 2)), { ry: -THB - Math.PI / 2 }); }
    const l = at(8.2, THB + 0.02, BREAK); lamp(l.x, BREAK + 1.62, l.z);
    for (const i of [62, 66.5, 71]) { const a = TH0 - (i / N) * TURN, y = (BREAK * i) / N - 0.35, r = Ro(i) - 0.25; B.limb(mats.stone, at(RI - 0.1, a, y - 2.3), at(r, a, y - 0.12), 0.26, 0.22, C(TCOL), { n: 4 }); B.limb(mats.stone, at(RI, a, y - 0.12), at(r + 0.1, a, y - 0.12), 0.18, 0.18, C(TCOL), { n: 4 }); } // what holds the stand up
    land.rag(l.x - 0.3, BREAK + 1.1, l.z + 0.12, 0.4, 0.9);
    const h = at(CR + 0.1, TH0, TOP + 0.4), o = at(7.6, TH0, TOP + 0.55); B.limb(mats.wood, V(h.x, TOP + 0.5, TZ + CR - 0.8), V(o.x, TOP + 0.75, o.z + 0.1), 0.12, 0.1, C(0x9a7850), { n: 5, end: true }); B.limb(mats.cloth, o, V(o.x + 0.05, BREAK + 3.5, o.z), 0.06, 0.055, C(0xe0c480), { n: 4 }); land.rag(o.x + 0.05, TOP - 1.7, o.z, 0.3, 1.3); // a beam run out over the drop, and what's left of a rope
    B.lump(mats.cloth, o.x + 0.05, BREAK + 3.55, o.z, 0.13, 0.17, 0.13, C(0xf0d898), { n: 5, rings: 1, jitter: 0 }); for (const s of [-1, 0, 1]) B.limb(mats.cloth, V(o.x + 0.05, BREAK + 3.45, o.z), V(o.x + 0.05 + s * 0.09, BREAK + 3.08, o.z + 0.05 * s * s), 0.03, 0.012, C(0xe0c480), { n: 3 }); land.rag(o.x + 0.05, BREAK + 3.95, o.z, -0.4, 1.1); // it stops a page and a half over the end of the stair, frayed, and that's where she looks up
  }
  for (let k = 0; k < 2; k++) B.box(mats.stone, ...at(4.95, THB + 0.1 + k * 0.12, BREAK).toArray(), 0.5, 0.35, 0.6, tint(0x9a9e88, k / 2), { ry: k * 0.7 });
  for (let i = 1; i <= 14; i++) { // the corbels the upper stair stood on
    const a = THB - (i / N) * TURN * 5, y = BREAK + (i * (TOP - BREAK - 1.5)) / 14;
    B.box(mats.stone, ...at(RI + 0.35, a, y).toArray(), 0.7, 0.35, 0.9, C(0x8c927e), { ry: -a, solid: false });
  }
  for (let k = 0; k < 7; k++) { // what fell
    let a = Math.PI * 2 * noise(k, 9); const r = RO + 1 + noise(9, k) * 4; if (Math.sin(a) > 0.3) a += Math.PI; // (none of it before the stair's foot)
    B.box(mats.stone, ...at(r, a, 0).toArray(), 0.9 + noise(k, 2), 0.5 + noise(2, k) * 0.6, 0.9 + noise(k, 5), tint(0x9a9e88, noise(k, k)), { ry: k });
  }
  const rope = {
    hook: at(CR + 0.1, TH0, TOP + 0.4), out: at(7.6, TH0, TOP + 0.6), foot: at(7.6, TH0, 0),
    breakAt: at(6.5, THB + 0.06, BREAK), topAt: at(3.2, TH0, TOP), top: TOP, breakY: BREAK,
  };

  // ------------------------------------------------------------ the Holloway and the ash bridge, column K
  // The design (Jason, 2026-12-01): the ash bridge, a fallen ash trunk, joins the Library's east gate to the foot of
  // Tithe Hill, and the Buzzard holds it. The holloway's floor is open from the first minute, and its ruts vault up to
  // the trunk with the pole. The facts agree: way/library/ashbridge free, way/library/holloway free,
  // way/holloway/ashbridge needs tool/pole, way/ashbridge/hillfoot passable once the Buzzard is beaten.
  // Through the gate there's the trunk and nothing else (land.js, sill). The ways down into the lane are the two posterns, below.
  const east = gates.find((g) => g.side === 'east');
  const gz = east ? east.at : 0, TZc = gz - 1.2, T0 = GX0 - 0.6, T1 = GX1 + 2.5, HEWNB = 1.5;
  if (east) {
    // The ash trunk, grey bark, a storm's work; and somebeast's been along it with an adze since: hewn flat, wide enough for two mice to
    // pass, and boarded across. Its walk is level from edge to edge, and what's seen of it is what's felt.
    const HEWN = HEWNB, bark = 0xa49c8a, RIM = [[HEWN, -0.01], [1.78, -0.3], [1.86, -1.2], [1.6, -2.2], [0.9, -3.05], [0, -3.32]], ROUND = [...RIM, ...RIM.slice(0, -1).reverse().map(([z, y]) => [-z, y])], n = 10;
    const P = (x, i) => { const [z, y] = ROUND[i], q = i && i < ROUND.length - 1 ? noise(x * 0.4 + i, i * 3) - 0.5 : 0; return V(x, y + q * 0.16, TZc + z * (1 + q * 0.1)); };
    const K = (x, i) => { const t = 1 + ROUND[i][1] / 3.3, moss = sm((noise(x * 0.35, i + 2) - 0.4) * 4) * t; return C(bark).lerp(C(0x7ea048), moss * 0.8).multiplyScalar(0.5 + 0.6 * t); };
    for (let k = 0; k < n; k++) for (let i = 0; i < ROUND.length - 1; i++) { const xa = T0 + (T1 - T0) * k / n, xb = T0 + (T1 - T0) * (k + 1) / n; B.quad(mats.wood, P(xa, i + 1), P(xb, i + 1), P(xb, i), P(xa, i), [K(xa, i + 1), K(xb, i + 1), K(xb, i), K(xa, i)], false, 1.6); }
    for (let x = T0, k = 0; x < T1 - 0.01; k++) { // the boards: pale down the middle where it's walked, darker to the edges, and every so often a new one
      const xb = Math.min(T1, x + 0.62 + 0.3 * noise(k, 3)), q = noise(k * 1.3, 8), top = C(q > 0.82 ? 0xf0d8a4 : 0xd2bc90).multiplyScalar(0.84 + 0.26 * noise(k, 1)), edge = top.clone().multiplyScalar(0.72), Z = [HEWN, 0.62, -0.62, -HEWN], c = [edge, top, top, edge];
      for (let i = 0; i < 3; i++) B.quad(mats.wood, V(x, 0, TZc + Z[i]), V(xb - 0.05, 0, TZc + Z[i]), V(xb - 0.05, 0, TZc + Z[i + 1]), V(x, 0, TZc + Z[i + 1]), [c[i], c[i], c[i + 1], c[i + 1]], false, 1.6);
      B.quad(mats.wood, V(xb - 0.05, -0.004, TZc + HEWN), V(xb, -0.004, TZc + HEWN), V(xb, -0.004, TZc - HEWN), V(xb - 0.05, -0.004, TZc - HEWN), C(0x4a3c2c), false, 1.6); // the crack between
      x = xb;
    }
    // What's felt is that walk, and its rails, which hold (Jason, 2026-12-02: "In general we shouldn't be using invisible walls!": they're
    // felt where they're seen). There's one place they don't, over the ruts, where whoever held it last went through: north side, and
    // it's where the pole brings her up. So she can still go in, but not for walking straight ahead.
    B.feel(V(T0, 0, TZc + HEWN), V(T1, 0, TZc + HEWN), V(T1, 0, TZc - HEWN), V(T0, 0, TZc - HEWN));
    const RN = TZc - HEWN - 0.02, RS = TZc + HEWN + 0.02, SHORE = GX1 - 12.2; // (as far as the ground on the other side)
    land.railed([[GX0 + 1.3, 0, RN], [GX0 + 7.3, 0, RN], [GX0 + 7.95, 0, RN + 0.55]], { broke: 1 }); land.railed([[GX0 + 9.0, 0, RN + 0.55], [GX0 + 9.65, 0, RN], [SHORE, 0, RN]], { broke: 0 }); // (its broken ends are both pushed in, so somebeast with a paw on the rail goes by the gap and not out of it, going or coming home)
    land.railed([[land.sill().x + 0.1, 0, RS], [SHORE, 0, RS]]);
    for (const [u, v, w] of [[7.62, -0.16, 0.4], [8.3, -0.2, 0.62], [9.0, -0.14, 0.46], [9.45, -0.2, 0.36]]) B.box(mats.wood, GX0 + u, v, RN + 0.06, w, 0.2, 0.26, C(0xf0dcac), { ry: v * 2, solid: false }); // the trunk's edge torn pale with it
    for (const o of [-1, 1]) for (let x = T0 + 3.4 + (o > 0 ? 3.2 : 0); x < SHORE; x += 3.5) { // where its branches were: out from under the walk, and one or two of them living yet
      const q = noise(x, o), a = V(x, -0.75, TZc + o * 1.7), e = V(x + (q - 0.4) * 1.2, 0.35 + q * 0.5, TZc + o * (2.7 + q * 0.7));
      B.limb(mats.wood, a, e, 0.2 + q * 0.08, 0.09, tint(0x988e7a, q), { n: 5, end: true }); if (q > 0.4) land.sprig(e.x, e.y - 0.3, e.z, o > 0 ? Math.PI / 2 : -Math.PI / 2, 1.1, 0.9, 'sprig', C(0xa8b04a), 0.3);
    }
    land.change((t) => t.burnt('place/ashbridge'), (G) => { // and once they've burnt it: black boards, black bark, and red in the cracks until she's rung
      for (let x = T0, k = 0; x < T1 - 0.01; k++) { const xb = Math.min(T1, x + 0.62 + 0.3 * noise(k, 3)), c = tint(0x3a322c, noise(k, 1), 0.3), e = c.clone().multiplyScalar(0.7), Z = [HEWN, 0.62, -0.62, -HEWN]; for (let i = 0; i < 3; i++) { const a = i ? c : e, b = i === 2 ? e : c; G.quad(mats.wood, V(x, 0.012, TZc + Z[i]), V(xb - 0.05, 0.012, TZc + Z[i]), V(xb - 0.05, 0.012, TZc + Z[i + 1]), V(x, 0.012, TZc + Z[i + 1]), [a, a, b, b], false, 1.6); } x = xb; }
      const O = (v) => V(v.x, v.y - 0.02, TZc + (v.z - TZc) * 1.03); for (let k = 0; k < n; k++) for (let i = 0; i < ROUND.length - 1; i++) { const xa = T0 + (T1 - T0) * k / n, xb = T0 + (T1 - T0) * (k + 1) / n, c = tint(0x2e2622, noise(k, i), 0.3); G.quad(mats.wood, O(P(xa, i + 1)), O(P(xb, i + 1)), O(P(xb, i)), O(P(xa, i)), c, false, 1.6); }
    });
    land.change((t) => t.burnt('place/ashbridge') && !t.rung, (G) => { for (let k = 0; k < 16; k++) { const i = 1 + (k * 3) % (ROUND.length - 2), x = T0 + 0.8 + ((k * 0.618) % 1) * (T1 - T0 - 2), a = P(x, i), b = P(x, i - 1), v = a.clone().lerp(b, 0.4), s = 0.1 + 0.08 * noise(k, 2); G.lump(mats.ember, v.x, v.y, TZc + (v.z - TZc) * 1.03, s * 1.6, s * 0.6, s * 0.7, C(k % 3 ? 0xff7a30 : 0xffb050), { n: 4, rings: 1, jitter: 0.3, dark: 0.8, light: 1 }); } });
    // the stub of its crown, broken under the gate
    for (let k = 0; k < 5; k++) B.box(mats.wood, T0 + 0.6 + k * 0.3, -2.6 - k * 0.6, TZc + (noise(k, 4) - 0.5) * 3, 0.25, 1.6, 0.25, C(0x6e685c), { ry: k, solid: false });
    for (let k = 0; k < 9; k++) { // ruts and stones in the lane
      const x = GX0 + 7 + noise(k, 3) * 10, z = gz - 20 + k * 5 + noise(3, k) * 2;
      if (Math.abs(z - gz) < 6) continue; // clear of the trunk's shadow and the vault
      B.box(mats.stone, x, -LANE - 0.2, z, 0.8 + noise(k, 1), 0.45 + noise(1, k) * 0.4, 0.8 + noise(k, 7), tint(0x8a8672, noise(k, k)), { ry: k });
    }
  }
  for (const [z, o] of [[POSTERNS[0], -1], [POSTERNS[1], 1]]) { // out of a postern, and slantwise down the bank to the lane's floor, away from the middle of it
    const FL = -LANE, RUN = 10.5, n = 14, W = 2.1, y = (k) => 0.03 + (FL - 0.01) * k / n, xi = (k) => Math.max(GX0 + 0.8, GX0 - 0.45 - y(k) / 1.5), Z = (k) => z + o * (PW + RUN * k / n);
    B.box(mats.stone, GX0 + W / 2 - 0.25, FL, z, W + 2.1, LANE + 0.02, PW * 2, tint(0x9a9a84, 0.5)); // (from inside the wall: the ground's already falling away under it)
    B.quad(mats.flag, V(GX0 - 1.2, 0.045, z + PW), V(GX0 + 0.8 + W, 0.045, z + PW), V(GX0 + 0.8 + W, 0.045, z - PW), V(GX0 - 1.2, 0.045, z - PW), C(PALE), false, 1.6);
    const side = (m, q, to, c, solid = true) => { const u = q[1].clone().sub(q[0]).cross(q[2].clone().sub(q[0])); B.quad(m, ...(u.dot(to) < 0 ? q.reverse() : q), c, solid, 1.6); }, E = V(1, 0, 0), UP = V(0, 1, 0), foot = (v) => V(v.x, Math.min(v.y - 0.4, height(v.x, v.z)) - 0.1, v.z), up = (v, x, h) => V(v.x + x, v.y + h, v.z);
    for (let k = 0; k < n; k++) {
      const a0 = V(xi(k), y(k), Z(k)), a1 = up(a0, W, 0), b0 = V(xi(k + 1), y(k + 1), Z(k + 1)), b1 = up(b0, W, 0), c = tint(0x9aa08a, noise(k, z));
      side(mats.flag, [a0, a1, b1, b0], UP, C(k % 2 ? 0xd4ceb4 : 0xb4ae94)); side(mats.stone, [foot(a1), foot(b1), b1, a1], E, C(0x7e7e6a)); side(mats.stone, [foot(a0), foot(b0), b0, a0], E.clone().negate(), C(0x7e7e6a));
      if (k < n - 4) { side(mats.stone, [a1, b1, up(b1, 0, 0.8), up(a1, 0, 0.8)], E.clone().negate(), c); side(mats.stone, [up(a1, 0.24, -0.6), up(b1, 0.24, -0.6), up(b1, 0.24, 0.8), up(a1, 0.24, 0.8)], E, c); side(mats.stone, [up(a1, 0, 0.8), up(b1, 0, 0.8), up(b1, 0.24, 0.8), up(a1, 0.24, 0.8)], UP, C(PALE), false); }
    }
    B.box(mats.stone, GX0 + 0.8 + W + 0.12, -0.5, z, 0.24, 1.3, PW * 2, tint(0x9aa08a, 0.3)); B.box(mats.stone, GX0 + 0.8 + W / 2 + 0.12, -0.5, z - o * (PW + 0.12), W + 0.24, 1.3, 0.24, tint(0x9aa08a, 0.6)); // and the landing's
    const fx = xi(n) + W / 2, fz = Z(n); lamp(xi(n) + W + 0.3, FL + 1.7, fz - o * 0.6, null, FL - 0.2); lamp(GX0 + 1.05, 2.2, z + o * (PW + 0.5), [1, 0]); lamp(GX0 - 1.05, 2.2, z + o * (PW + 0.5), [-1, 0]);
    land.trodden([[fx, fz - o * 0.4], [fx + 1.5, fz + o * 2.5], [GX0 + 10, fz + o * 6], [GX0 + 12.5, fz + o * 13]], 1.2, EARTH, 0.75); land.trodden([[GX0 - 0.9, z], [GX0 - 4, z * 0.86], [GX0 - 6.5, z * 0.5], [GX0 - 7.6, z * 0.12]], 1.0, EARTH, 0.75);
    for (const e of [-1, 1]) for (const [y0, h] of [[0, 0.95], [0.95, 0.9], [1.85, 0.85]]) B.box(mats.stone, GX0, y0, z + e * (PW + 0.16), WALL_T + 0.16, h, y0 === 0.95 ? 0.5 : 0.34, tint(PALE, noise(z, y0 + e), 0.1), { solid: false, tex: 1.2 }); B.box(mats.stone, GX0, 2.66, z, WALL_T + 0.2, 0.42, PW * 2 + 0.7, C(PALE), { solid: false, tex: 1.2 });
    for (const e of [-1, 1]) cheek([[GX0 - 0.8, z + e * PW, 1.3], [GX0 - 2.2, z + e * (PW + 1.9), 0.95], [GX0 - 0.8, z + e * (PW + 3.4), 1.1]], tint(STONE, noise(z, e)));
    B.box(mats.wood, GX0 - 1.42, 0.02, z - o * (PW + 0.72), 0.1, 2.5, 1.8, C(0x9a6e40), { solid: false, tex: 1.2, ry: o * 0.635 }); // its door, open as far as it goes, against the stones
  }
  if (east) { lamp(GX0 + 11.2, -LANE + 1.5, TZc - 0.9, null, -LANE - 0.2); /* under the trunk's belly */ for (const o of [-1, 1]) land.trodden([[GX0 + 11.4, TZc], [GX0 + 13, gz + o * 9], [GX0 + 11, gz + o * 20], [GX0 + 6.2, gz + o * 29.6], [GX0 + 3.6, gz + o * 32]], 1.2, EARTH, 0.8); /* and from under it to the foot of each stair, for whoever's gone over the side */ }
  if (land.poled) { land.poled(GX0 + 8, TZc - 4.2, 0, { r: 1.9 }); land.rag(GX0 + 8.7, -0.25, TZc - HEWNB - 0.12, Math.PI, 1.2); }
  { // its floor: the hedge's roots come down the hill's side of it and across, and last year's leaves have blown in along them and lain
    const FL = -LANE, root = (pts, r) => { for (let k = 0; k < pts.length - 1; k++) { const [a, b] = [pts[k], pts[k + 1]].map(([x, z, h]) => V(x, height(x, z) + h, z)), t = 1 - k / pts.length; B.limb(mats.wood, a, b, r * t, r * (t - 1 / pts.length) + 0.02, tint(0x8a7458, noise(k, a.z)), { n: 5 }); } };
    for (const [z, l, r] of [[-15.5, 1, 0.2], [-13.4, 0.72, 0.13], [6.6, 0.8, 0.15], [9.4, 1, 0.21], [11.2, 0.62, 0.12]]) { root([[GX1 - 5.2, z, 0.9], [GX1 - 7, z + 0.5, 0.1], [GX1 - 7 - 2.4 * l, z - 0.3, 0.05], [GX1 - 7 - 5 * l, z + 0.8, 0.0], [GX1 - 7 - 7.4 * l, z + 0.3, -0.1]], r); root([[GX1 - 7 - 2.2 * l, z - 0.25, 0.02], [GX1 - 7 - 3.6 * l, z - 1.4, 0.02], [GX1 - 7 - 5.2 * l, z - 1.9, -0.08]], r * 0.55); }
    for (let k = 0; k < 170; k++) { const g = k % 2, n = noise(k, 2.3), m = noise(4.1, k), x = GX1 - 7.6 - 6.4 * n * n - m, z = (g ? 9.9 : -14.2) + (m - 0.5) * (6.5 - 4 * n) * 1.2, y = height(x, z) + 0.05 + 0.05 * noise(k, k), a = k * 2.4, s = 0.14 + 0.1 * m, P = (t, h) => V(x + Math.cos(a + t) * s, y + h, z + Math.sin(a + t) * s * 0.8); if (y < FL + 0.6) B.quad(mats.cloth, P(4.7, 0), P(3.1, 0.03), P(1.6, 0), P(0, 0.05), C([0xc8742c, 0xd89a38, 0xa8502a, 0xc8b050, 0x8a5a34][k % 5]), false, 1); }
  }
  const holloway = { x0: GX0, x1: GX1, floor: -LANE, bridge: { x0: T0, x1: T1, z: TZc, half: 1.55 },
    vault: { from: V(GX0 + 8, -LANE, TZc - 4.2), to: V(GX0 + 9, 0, TZc) },
    buzzard: V(GX1 - 1.6, 0, TZc) }; // at the far end, where it bars the way to the hill's foot

  // ------------------------------------------------------------ the foot of Tithe Hill, and its bank
  // "Maybe some pole puzzles on the other side so skill gets you across but not deep" (Jason): the hill rises behind
  // a bank too high to climb, and the pole vaults it (way/hillfoot/hill needs tool/pole).
  const BANKZ = cellZ(3), BANKH = 3;
  // a terrace, its top flush with the hill behind it, its face sheer to the hill's foot
  const bankTop = (x) => height(x, BANKZ - 3.2);
  // Where it's vaulted the wall is down, and has been for years: a gap with the earth showing, rubbed pale, scored by poles; what
  // fell lies to either side, in against the wall, out of her way; and the way to it's trodden from the bridge's end, round by the fire. A lamp's been left in the broken end of the wall.
  const gap = (x, base, col) => {
    const top = bankTop(x), F0 = BANKZ + 0.98, F1 = BANKZ - 1.02, y0 = height(x, F0);
    for (const [u, w, drop] of [[-1.76, 0.56, 0], [-1.34, 0.36, 1.3], [1.4, 0.36, 2.2], [1.78, 0.52, 0.5]]) B.box(mats.stone, x + u, base, BANKZ - 0.6, w, top - drop - base, 1.25, col, { tex: 2 });
    const K = [[-1.5, 0x7c6040, 0x8a7a48], [-0.75, 0xd6b27a, 0xdcc07a], [0.75, 0xdcba80, 0xe4c87c], [1.5, 0x7c6040, 0x8a7a48]], P = (u, t, o = 0.07) => V(x + u, y0 + (top - y0) * t + o * 0.5, F0 + (F1 - F0) * t + o);
    for (let k = 0; k < 3; k++) for (const [a, b] of [[0, 0.5], [0.5, 1]]) { const m = (i, t) => C(K[i][1]).lerp(C(K[i][2]), t); B.quad(mats.grass, P(K[k][0], a), P(K[k + 1][0], a), P(K[k + 1][0], b), P(K[k][0], b), [m(k, a), m(k + 1, a), m(k + 1, b), m(k, b)], false, 3); }
    for (const [u, a, b, w] of [[-0.35, 0.08, 0.8, 0.09], [0.3, 0.16, 0.94, 0.07], [0.05, 0.05, 0.42, 0.06]]) B.quad(mats.cloth, P(u - w, a, 0.12), P(u + w, a, 0.12), P(u + w * 0.4 + 0.1, b, 0.12), P(u - w * 0.4 + 0.1, b, 0.12), C(0x4a3420), false, 1); // where the poles have slid
    B.quad(mats.grass, V(x - 2.02, top + 0.03, F1 + 0.1), V(x + 2.02, top + 0.03, F1 + 0.1), V(x + 2.02, top + 0.03, BANKZ - 3.02), V(x - 2.02, top + 0.03, BANKZ - 3.02), [C(0xdcc07a), C(0xdcc07a), C(0xc4bc60), C(0xc4bc60)], false, 3);
    for (const [u, v, w, h, r] of [[-2.75, 0.36, 0.9, 0.5, 0.08], [-3.7, 0.34, 0.7, 0.75, -0.1], [2.85, 0.36, 1.0, 0.6, -0.06], [3.85, 0.32, 0.6, 0.4, 0.1]]) B.box(mats.stone, x + u, height(x + u, BANKZ + v) - 0.1, BANKZ + v, w, h, 0.6, col, { ry: r });
    land.poled(x, BANKZ + 2.1, Math.PI); land.trodden([[GX1 + 1.4, TZ - 1.2], [GX1 + 4.4, -0.7], [GX1 + 7.6, 1.6], [GX1 + 10.2, 4.3]], 1.35, 0xecd8a0, 0.95); land.trodden([[GX1 + 10.2, 4.3], [GX1 + 10.4, 0.8], [GX1 + 9, -3.2], [x, BANKZ + 2]], 1.15, 0xecd8a0, 0.95);
    land.lantern(GX1 + 8.6, -0.4, height(GX1 + 8.6, -0.4), 1.7); // (the short way across the grass was what was trodden, and two of them ran it with the fire just out of the side of their eye, and paid for it with a walk from the Library)
    land.worn(x, BANKZ - 3.9, 1.5); land.trodden([[x, BANKZ - 3.4], [x + 0.6, BANKZ - 6.5], [x + 3, BANKZ - 10]], 0.9);
    const lx = x + 1.78, ly = top - 0.5, lz = BANKZ - 0.15; for (const o of [-0.13, 0.13]) for (const q of [-0.13, 0.13]) B.box(mats.wood, lx + o, ly, lz + q, 0.05, 0.46, 0.05, C(0x5a4430), { solid: false });
    B.box(mats.ember, lx, ly + 0.08, lz, 0.17, 0.26, 0.17, C(0xffc860), { solid: false, shade: 0.9 }); B.box(mats.wood, lx, ly + 0.46, lz, 0.4, 0.07, 0.4, C(0x8a7050), { solid: false });
  };
  for (let x = GX1; x < GX1 + CW - 0.1; x += 4) { // L3/L4 (the second face, at N4, is land.js's)
    const n = noise(x, 9), base = height(x + 2, BANKZ + 0.3) - 0.4;
    if (x === GX1 + 4) { gap(x + 2, base, tint(0x8e9a7e, n, 0.15)); continue; }
    B.box(mats.stone, x + 2, base, BANKZ - 1.5, 4.05, bankTop(x + 2) - base, 3.05, tint(0x8e9a7e, n, 0.15), { tex: 2 });
    const y = bankTop(x + 2) + 0.02, q = 0.12 + n * 0.3; B.quad(mats.grass, V(x, y, BANKZ - q), V(x + 4.02, y, BANKZ - q), V(x + 4.02, y, BANKZ - 3.02), V(x, y, BANKZ - 3.02), [C(0x94a048), C(0x94a048), C(0xa8b058), C(0xa8b058)], false, 3); // turf to its edge
  }
  const bank = { z: BANKZ, h: BANKH, vault: { from: V(GX1 + 6, height(GX1 + 6, BANKZ + 1.6), BANKZ + 1.6), to: V(GX1 + 6, bankTop(GX1 + 6), BANKZ - 1.6) } };

  // ------------------------------------------------------------ a ruined hall at J3, and trees in the yard
  const rx = cellX(9.5), rz = cellZ(2.5);
  [[0, -4.5, 12, 0.7], [0, 4.5, 12, 0.7], [-6, 0, 0.7, 9], [6, 0, 0.7, 9]].forEach(([ox, oz, w, d], k) => {
    for (let s = -0.5; s < 0.5; s += 0.25) {
      if ((k === 1 && Math.abs(s + 0.125) < 0.2) || (k === 2 && s > 0)) continue; // a doorway, and a collapse
      const x = rx + ox + (w > 1 ? s * w + w / 8 : 0), z = rz + oz + (d > 1 ? s * d + d / 8 : 0);
      B.box(mats.stone, x, 0, z, w > 1 ? w / 4 : w, 1.3 + noise(x, z) * 2.4, d > 1 ? d / 4 : d, tint(0x9aa48e, noise(z, x)));
    }
  });
  const trees = [[cellX(6.5), cellZ(2.6)], [cellX(9.3), cellZ(4.6)]];
  for (const [x, z] of trees) {
    land.oak(x, z, 0.72 + noise(x, z) * 0.2);
  }

  const meshes = B.meshes({ cut: 96, whole: [mats.smoke, mats.ember, mats.books] });
  let leafWas = mats.leaf.version;
  for (const m of meshes) {
    if (m.material === mats.fringe) m.onBeforeRender = () => { if (leafWas !== mats.leaf.version) { leafWas = mats.leaf.version; mats.fringe.needsUpdate = true; } };
    if (m.material === mats.water) m.onBeforeRender = () => { const t = performance.now() / 1000; mats.water.map.offset.set(Math.sin(t * 0.21) * 0.25, (t * 0.035) % 1); };
  }
  // A building's outside isn't drawn while she's in it. The see-through already knows where her head is, seen from the
  // camera, so this asks nothing of anybody else. (With the see-through off, in a talk, it goes by the lens.)
  const head = new THREE.Vector3();
  for (const s of land.shells) for (const m of s.builder.meshes()) {
    m.onBeforeRender = (r, sc, camera) => { head.copy(see.uSeeAt.value).applyMatrix4(camera.matrixWorld); head.y -= 1; m.geometry.setDrawRange(0, s.inside(see.uSeeOn.value ? head : camera.position) ? 0 : Infinity); };
    m.userData.shell = true; meshes.push(m);
  }
  // What can't be seen isn't drawn: grass and small things past where they'd be a dot or two high, and, when she's under
  // the ground, everything beyond where the dark has closed (the fog down there ends at 13 paces, and at 36 for lit things).
  const FAR = new Map([mats.fringe, mats.cloth, mats.flag, mats.dim, mats.lit, mats.warm].map((m) => [m, 125]));
  for (const m of meshes) {
    if (m.userData.shell) continue;
    m.geometry.computeBoundingBox();
    const was = m.onBeforeRender, box = m.geometry.boundingBox, far = FAR.get(m.material) ?? Infinity;
    m.onBeforeRender = (r, sc, camera) => { was.call(m, r, sc, camera); m.geometry.setDrawRange(0, box.distanceToPoint(camera.position) > (sc.fog && sc.fog.far < 20 ? 48 : far) ? 0 : Infinity); };
  }
  // Mercy goes up (Jason's design, 12-26: "When the page next wakes, she's hung in the tower"). What changes with her: an arm on the end of the
  // headstock and her rope, down the outside of the tower to the beam of the frame she was cast by, where the end of it hangs as it did (story.js
  // has the bell, and the rope from there to the ground); a lamp under her; and on the old frame, since it's empty, somebeast's washing.
  { const F0 = land.spots['mercy/frame']?.pos || V(25, 0, 12), y = 4.72, G = new Builder(), a = V(bell.at.x + 3.15, bell.at.y + 0.5, bell.at.z), b = V(a.x + 1.15, a.y + 0.35, a.z + 0.15), c = V(F0.x - 2.9, F0.y + y, F0.z), n = 9;
    bell.lever = b; bell.rope = Array.from({ length: n + 1 }, (_, i) => { const t = i / n; return b.clone().lerp(c, t).add(V(0, -1.5 * Math.sin(Math.PI * t) * (1 - 0.35 * t), 0)); }); bell.lamp = V(bell.at.x, TOP + 2.35, bell.at.z + 1.35);
    G.limb(mats.wood, a, b, 0.14, 0.11, C(0x9a7850), { n: 4, end: true }); for (let i = 0; i < n; i++) G.limb(mats.cloth, bell.rope[i], bell.rope[i + 1], 0.075, 0.075, C(0xe8d8a8), { n: 3 });
    for (const v of [-0.19, 0.19]) G.limb(mats.cloth, V(bell.at.x, bell.at.y + 0.12, bell.at.z + v), V(bell.at.x, bell.at.y - 1.14, bell.at.z), 0.1, 0.1, C(0x5a5650)); // the iron she hangs by
    { const l = bell.lamp; G.limb(mats.wood, V(l.x - 2.75, l.y + 0.3, l.z), V(l.x + 2.75, l.y + 0.3, l.z), 0.09, 0.09, C(0x74583a), { n: 4 }); G.lump(mats.ember, l.x, l.y, l.z, 0.16, 0.22, 0.16, C(0xffd070), { n: 6, rings: 1, jitter: 0, dark: 0.85 }); }
    const sheet = (x0, z0, x1, z1, top, drop, col, full = 0.22) => { const p = V(x0, F0.y + top, z0), q = V(x1, F0.y + top - 0.04, z1), l = V(x0, F0.y + top - drop, z0 + full), r = V(x1, F0.y + top - drop * 0.96, z1 + full * 0.5); G.quad(mats.cloth, l, r, q, p, C(col), false, 1); G.quad(mats.cloth, p, q, r, l, C(col).multiplyScalar(0.8), false, 1); };
    sheet(F0.x + 0.35, F0.z, F0.x + 1.95, F0.z, 4.4, 1.75, 0xf2ead8); sheet(F0.x - 1.2, F0.z, F0.x + 0.1, F0.z, 4.4, 1.15, 0xd87a4a); // a sheet and a blanket over the beam
    G.limb(mats.cloth, V(F0.x + 2.62, F0.y + 2.3, F0.z - 1.1), V(F0.x + 6.1, F0.y + 2.0, F0.z + 0.4), 0.025, 0.025, C(0xd8c8a0), { n: 3 }); G.stem(mats.wood, F0.x + 6.1, F0.y - 0.2, F0.z + 0.4, 0.08, 0.06, 2.35, C(0x8a6a48), { n: 4, solid: false }); // and a line out to a prop
    [[0.1, 0.24, 0.75, 0x7a9ab8], [0.3, 0.42, 0.5, 0xf2ead8], [0.46, 0.55, 0.42, 0xc84038], [0.6, 0.76, 0.85, 0xe8c860], [0.82, 0.9, 0.4, 0xf2ead8]].forEach(([s, t, d, col]) => { const at_ = (k) => [F0.x + 2.62 + 3.48 * k, F0.z - 1.1 + 1.5 * k]; sheet(...at_(s), ...at_(t), 2.26 - 0.3 * s, d, col, 0.1); });
    land.changes.push({ when: (s) => bell.up(s.rung, s.weeks), builder: G }); }
  const changes = land.changes.map((t) => { const own = t.builder.meshes(); for (const m of own) { m.visible = false; meshes.push(m); } return { when: t.when, meshes: own, bvh: t.builder.solid.length ? t.builder.bvh() : null, on: false }; });
  crowns(meshes, mats, height);
  return {
    meshes, changes, bvh: B.bvh(), height, waterAt: land.waterAt, start, rope,
    gates: gates.map((g) => ({ ...g, p: V(g.side === 'east' ? X1 : g.side === 'west' ? X0 : g.at, 0, g.side === 'south' ? Z1 : g.side === 'north' ? Z0 : g.at) })),
    // the land's gates (obstacles that go when a way opens), each with its own meshes and collider
    landGates: land.gates.map((g) => ({ way: g.way, what: g.what, meshes: g.builder.meshes(), bvh: g.builder.solid.length ? g.builder.bvh() : null })),
    zones: land.zones, agreement: land.agreement, corridors: land.corridors, landmarks: land.landmarks, lampLit: land.lampLit, roomLamps: land.roomLamps, hooks: land.hooks, camps: land.camps,
    // where every hearth, beast, detail, tool and book stands ({ pos, face }), and each captain's ground
    spots: { ...land.spots, 'captain/gnaw': { pos: V(-11.4, 0, 15.2), face: -Math.PI / 2 }, 'captain/ratking': { pos: V(-4, 0, 18), face: -Math.PI / 2 }, 'captain/buzzard': { pos: V(-1.6, 0, 11), face: Math.PI }, 'captain/hollowhorn': { pos: V(-15, 0, 14.3), face: 0.2 }, 'captain/brackwater': { pos: V(-13.2, 0, 15), face: 0.1 }, 'captain/stillwater': { pos: V(-4.9, 0, 22.4), face: 0.4 }, 'captain/oldsmoke': { pos: V(-5.6, 0, 15.4), face: Math.PI / 2 }, 'captain/chatterjack': { pos: V(-9.4, 0, 15.4), face: -0.5 }, 'captain/tally': { pos: V(-8.1, 0, 17.5), face: -Math.PI / 2 }, 'captain/ninefold': { pos: V(-15.3, 0, 23.7), face: 0.3 }, /* where they sit once they've come */ 'hearth/library': { pos: V(HX, 0.9, hall.z1 - 0.9), face: Math.PI }, 'book/mistwood': { pos: V(lectern.x, F + 1.1, SZ), face: Math.PI / 2 }, 'tool/call': { pos: V(TX - 1.9, TOP, TZ - 2.2), face: 0 } },
    arenas: land.arenas, crossings: land.crossings, ramps: land.ramps,
    indoors: (p) => (p.x > hall.x0 && p.x < hall.x1 && p.z > hall.z0 && p.z < hall.z1 && p.y < 2) || land.underFloor(p), // a roof or a floor over her that the camera shouldn't rise through
    tower: { x: TX, z: TZ, top: TOP, breakY: BREAK, bell },
    stacks: { ...room, well }, lectern,
    hearth: { x: HX, y: 0.9, z: hall.z1 - 0.9 }, table, hall,
    library: { x0: X0, x1: X1, z0: Z0, z1: Z1 }, holloway, bank,
    // Where she stands when the world says she is somewhere: on loading a save, and after a fall.
    anchors: {
      ...land.anchors,
      'place/library': V(start.x, 0, start.z),
      'place/tower': rope.topAt.clone(),
      'place/stacks': V(well.x0 - 1.5, room.floor, SZ),
      'place/holloway': V(GX0 + 13, -LANE, gz + 7),
      'place/ashbridge': V(T0 + 4, 0, TZc),
      'place/hillfoot': V(GX1 + 5, height(GX1 + 5, gz), gz),
      'place/hill': V(GX1 + 6, height(GX1 + 6, cellZ(3) - 5), cellZ(3) - 5),
    },
    /** Which lattice cell, and so which place, a point stands in. */
    cell(x, z) {
      const c = Math.floor(x / CW + 8), r = Math.floor(z / CD + 3.5);
      return { col: COLS[c] || '?', row: r + 1, glyph: glyphAt(c, r) };
    },
  };
}
