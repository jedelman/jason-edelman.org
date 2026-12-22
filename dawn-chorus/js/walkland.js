// The land as it is underfoot: the map's hexes turned into ground with height, and everything that stands on it. Pure
// maths, no drawing (js/walkgl.js draws it, js/walkbirds.js perches birds on it). Metres: x runs east, z runs south, y up.
import { W, H, S, SQ3, WORLD_W, WORLD_H, at } from './hex.js';
import { T, isSprawl, DAY, DAYS_PER_SEASON } from './data.js';

export const M = 0.6; // metres to a world pixel of the map: a hex is about 31 m across, the land about 1.4 km by 0.8
export const LAND_W = WORLD_W * M, LAND_H = WORLD_H * M;
export const MARGIN = 300; // how far the country goes on, drawn, past the edge of the land
const R = S * M, CELL = 4;

const hsh = (i, k = 0) => { const x = Math.sin(i * 127.1 + k * 311.7 + 17.3) * 43758.5453; return x - Math.floor(x); };
const hex2rgb = (h) => [parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255];
const mix = (a, b, f) => [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f];
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const smooth = (f) => f * f * (3 - 2 * f);
export function noise(x, y) {
  const ix = Math.floor(x), iy = Math.floor(y), fx = smooth(x - ix), fy = smooth(y - iy);
  const h = (a, b) => hsh(a * 57 + b * 131 + 7, 3);
  return (h(ix, iy) * (1 - fx) + h(ix + 1, iy) * fx) * (1 - fy) + (h(ix, iy + 1) * (1 - fx) + h(ix + 1, iy + 1) * fx) * fy;
}

// The map's own colours by ground and season; a biome brings its own for some (js/biomes.js, js/render.js).
const PAL0 = [
  ['#3f86a0', '#3a829f', '#3d7b92', '#527f90'], ['#74a060', '#5f9650', '#a39a55', '#b3aa86'], ['#b9a17e', '#b79c76', '#ae9472', '#cbc3b2'],
  ['#9fc662', '#8fb84a', '#c7aa4c', '#d6cea8'], ['#62a04c', '#4f8f40', '#ab743c', '#8f7f6c'], ['#418846', '#2f7838', '#c0742c', '#74695c'],
  ['#2d6e3c', '#235f32', '#9a5c28', '#5b534a'], ['#86d650', '#7fd048', '#8ccb52', '#a9c98c'], ['#8d8f93', '#8d8f93', '#8a8c90', '#9a9ca0'],
].map((r) => r.map(hex2rgb));
const AUTUMN = ['#c8782a', '#dba42c', '#b5472a', '#8f8a3a', '#d9882e'].map(hex2rgb);
const ROOFS = ['#b5654a', '#5f6b78', '#c2a878', '#7a5a4a', '#8a9a8a'].map(hex2rgb);
const LITTER = [0.33, 0.26, 0.16]; // the floor of a wood
const BASE = [-1.7, 0.1, 1.3, 1.6, 1.9, 2.3, 2.7, 1.7, 1.7]; // how high each kind of ground stands, metres
const RELIEF = { 1: 15, 2: 3, 3: 5, 4: 1.5, 5: 6, 6: 16, 7: 11, 8: 4, 9: 2.5, 10: 5, 11: 9, 12: 7, 13: 15, 14: 4, 15: 5 };

// hex rows and columns run on past the land's edge; the ground there is the ground at the edge
export const lattice = (c, r) => [(S * SQ3 * (c + 0.5 * (r & 1)) + S) * M, (S * 1.5 * r + S) * M];
function nearest(x, z) {
  const px = x / M, py = z / M, r0 = Math.round((py - S) / (S * 1.5));
  let bc = 0, br = 0, bd = 1e9;
  for (let r = r0 - 1; r <= r0 + 1; r++) {
    const c = Math.round((px - S) / (S * SQ3) - 0.5 * (r & 1)), [hx, hz] = lattice(c, r), d = (hx - x) ** 2 + (hz - z) ** 2;
    if (d < bd) { bd = d; bc = c; br = r; }
  }
  return [bc, br];
}
const onLand = (c, r) => at(clamp(c, 0, W - 1), clamp(r, 0, H - 1));
export function tileAt(x, z) { const [c, r] = nearest(x, z); return at(c, r); } // -1 off the land

export function seasonOf(sim) {
  const s = sim.yearDay() / DAYS_PER_SEASON, se = Math.floor(s) % 4, fr = s - Math.floor(s);
  const f = fr > 0.7 ? smooth((fr - 0.7) / 0.3) : 0;
  return [se, (se + 1) % 4, Math.round(f * 6) / 6];
}

const NEAR = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]];
const NXV = Math.ceil((LAND_W + 2 * MARGIN) / CELL) + 1, NZV = Math.ceil((LAND_H + 2 * MARGIN) / CELL) + 1;
// For each point of the grid: which hexes it blends and by how much, and its share of each roll of the ground.
let grid = null;
function theGrid() {
  if (grid) return grid;
  const n = NXV * NZV, g = { hex: new Int16Array(n * 9), k: new Float32Array(n * 9), roll: new Float32Array(n), lump: new Float32Array(n), rise: new Float32Array(n), drift: new Float32Array(n) };
  for (let j = 0; j < NZV; j++) for (let i = 0; i < NXV; i++) {
    const v = j * NXV + i, x = i * CELL - MARGIN, z = j * CELL - MARGIN, [c0, r0] = nearest(x, z);
    for (let q = 0; q < 9; q++) {
      const c = c0 + NEAR[q][0], r = r0 + NEAR[q][1], [hx, hz] = lattice(c, r), d = Math.hypot(hx - x, hz - z) / (R * 1.75);
      g.hex[v * 9 + q] = onLand(c, r); g.k[v * 9 + q] = d < 1 ? (1 - d * d) ** 2 : 0;
    }
    const out = Math.max(0, -x, -z, x - LAND_W, z - LAND_H);
    g.roll[v] = noise(x / 95 + 9, z / 95 + 4) * 0.68 + noise(x / 34 + 40, z / 34 + 11) * 0.24 + noise(x / 11, z / 11) * 0.08;
    g.lump[v] = (noise(x / 5, z / 5) - 0.5) * 0.34;
    g.rise[v] = out > 0 ? smooth(Math.min(1, out / MARGIN)) * 2.2 * noise(x / 150 + 2, z / 150 + 7) : 0;
    g.drift[v] = noise(x / 9 + 3, z / 9);
  }
  return (grid = g);
}

// How far a plant's leaves reach from its trunk (metres) at a share f of its height, toward a compass angle a (atan2(z, x)).
// 0 where there are none. The crowns are the ones js/walkgl.js draws: one large lump and a ring of smaller ones; a fir is
// a stack of skirts. Birds perch at this edge, and it is what hides them.
const LUMPS = { tree: [[0, 0.74, 0, 0.7, 0.25]], shrub: [[0, 0.5, 0, 0.66, 0.42]] };
for (let k = 0; k < 5; k++) LUMPS.tree.push([Math.cos(k * 1.257) * 0.5, 0.54 + hsh(k) * 0.12, Math.sin(k * 1.257) * 0.5, 0.49, 0.185]);
for (let k = 0; k < 4; k++) LUMPS.shrub.push([Math.cos(k * 1.6) * 0.5, 0.33, Math.sin(k * 1.6) * 0.5, 0.46, 0.32]);
export function leafEdge(p, f, a) {
  if (p.k === 'fir') { let r = 0; for (let k = 0; k < 6; k++) { const y0 = 0.13 + (k * 0.8) / 6, y1 = Math.min(1, y0 + 0.328); if (f >= y0 && f <= y1) r = Math.max(r, (1 - (0.86 * k) / 6) * (1 - (f - y0) / (y1 - y0))); } return r * p.w; }
  const L = LUMPS[p.k]; if (!L) return 0;
  const c = Math.cos(a + p.rot), s = Math.sin(a + p.rot); let far = 0;
  for (const [x, y, z, r, ry] of L) { const v = (f - y) / ry; if (v * v >= 1) continue; const q = r * r * (1 - v * v), t = x * c + z * s, o = x * x + z * z - t * t; if (o < q) far = Math.max(far, t + Math.sqrt(q - o)); }
  return far * p.w;
}

export function buildLand(sim) {
  const look = (sim.land && sim.land.look) || {}, biome = (sim.land && sim.land.biome) || 8;
  const PAL = PAL0.map((row, t) => (look.pal && look.pal[t] ? look.pal[t].map(hex2rgb) : row));
  const [se, nx, f] = seasonOf(sim), main = f < 0.5 ? se : nx;
  const winter = main === 3, autumn = main === 2, summer = main === 1;
  const SNOW = look.snow !== false && winter, FALL = look.fall !== false, EVER = !!look.evergreen;
  const relief = RELIEF[biome] ?? 4;
  const terr = (c, r) => sim.terr[onLand(c, r)];
  const colour = (t) => mix(PAL[t][se], PAL[t][nx], f);

  // ---------- the ground ----------
  const nxv = NXV, nzv = NZV, g = theGrid();
  const hgt = new Float32Array(nxv * nzv), col = new Float32Array(nxv * nzv * 3);
  const HC = new Float32Array(W * H * 3);
  for (let i = 0; i < W * H; i++) { const wood = sim.terr[i] === T.WOOD || sim.terr[i] === T.OLD, cl = wood && !winter ? mix(colour(sim.terr[i]), LITTER, autumn ? 0.35 : EVER ? 0.4 : 0.5) : colour(sim.terr[i]), sh = 0.94 + hsh(i, 1) * 0.12; for (let q = 0; q < 3; q++) HC[i * 3 + q] = cl[q] * sh; }
  for (let v = 0; v < nxv * nzv; v++) {
    let w = 0, h = 0, dry = 0, cw = 0, cr = 0, cg = 0, cb = 0;
    for (let q = v * 9; q < v * 9 + 9; q++) {
      const k = g.k[q]; if (!k) continue;
      const i = g.hex[q], t = sim.terr[i], kc = isSprawl(t) ? k * k * k * k * k : k * k * Math.sqrt(k);
      w += k; h += BASE[t] * k; dry += (t === T.WATER ? 0 : t === T.MARSH ? 0.12 : isSprawl(t) ? 0.7 : 1) * k;
      cw += kc; cr += HC[i * 3] * kc; cg += HC[i * 3 + 1] * kc; cb += HC[i * 3 + 2] * kc;
    }
    dry /= w;
    const y = (hgt[v] = h / w + g.roll[v] * relief * dry * dry + g.lump[v] * (dry < 0.5 ? 1 : 0.6) + g.rise[v] * dry * relief);
    let c = [cr / cw, cg / cw, cb / cw];
    if (y < 0.35 && dry < 0.9) c = mix(c, [0.34, 0.29, 0.2], clamp((0.35 - y) * 1.4, 0, 0.75)); // mud at the water's edge
    if (SNOW && y > 0.1) c = mix(c, [0.9, 0.93, 0.98], clamp((g.drift[v] - 0.32) * 2.2, 0, 0.85));
    col[v * 3] = c[0]; col[v * 3 + 1] = c[1]; col[v * 3 + 2] = c[2];
  }
  function heightAt(x, z) {
    const u = clamp((x + MARGIN) / CELL, 0, nxv - 1.001), v = clamp((z + MARGIN) / CELL, 0, nzv - 1.001), i = u | 0, j = v | 0, fu = u - i, fv = v - j, o = j * nxv + i;
    return (hgt[o] * (1 - fu) + hgt[o + 1] * fu) * (1 - fv) + (hgt[o + nxv] * (1 - fu) + hgt[o + nxv + 1] * fu) * fv;
  }

  // ---------- what stands on it ----------
  // A plant: { k: kind, x, y, z, w: crown radius, h: height, rot, c: colour }. Kinds: tree (broadleaf), bare (a broadleaf
  // in winter), fir (conifer), snag, shrub, reed, rock, house, post, box, bigbox, platform, flag.
  const plants = [], chunks = new Map(), CH = 40;
  const key = (x, z) => Math.floor((x + 2000) / CH) * 1000 + Math.floor((z + 2000) / CH);
  function put(k, x, z, w, h, c, id, extra) {
    const p = { k, x, y: heightAt(x, z), z, w, h, c, rot: hsh(id, 91) * 6.283, ...extra };
    plants.push(p);
    const q = key(x, z); let a = chunks.get(q); if (!a) chunks.set(q, a = []); a.push(p);
    return p;
  }
  const shade = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
  // conifers: everywhere in the evergreen north and west; one woods tree in five in the mixed east
  const firShare = EVER && ![11, 12, 14, 15].includes(biome) ? (biome === 13 ? 0.6 : 0.92) : [5, 8].includes(biome) ? (biome === 5 ? 0.45 : 0.2) : 0;
  const c0 = -Math.ceil(MARGIN / (R * SQ3)), c1 = W - c0, r0 = -Math.ceil(MARGIN / (R * 1.5)), r1 = H - r0;
  for (let r = r0; r < r1; r++) for (let c = c0; c < c1; c++) {
    const i = at(c, r), t = terr(c, r), id = i >= 0 ? i : 5000 + (r + 60) * 211 + (c + 60), [hx, hz] = lattice(c, r);
    const far = i < 0 ? 0.6 : 1;
    const spot = (k, sp = 1.7) => [hx + (hsh(id, k) - 0.5) * R * sp, hz + (hsh(id, k + 50) - 0.5) * R * sp * 0.88];
    const base = colour(t);
    if (t === T.WOOD || t === T.OLD) {
      const old = t === T.OLD, n = Math.round((old ? 7 : 10) * far);
      for (let k = 0; k < n; k++) {
        const [x, z] = spot(k, 1.85), fir = hsh(id, k + 200) < firShare;
        if (heightAt(x, z) < 0.05) continue;
        const h = (old ? 14 + hsh(id, k + 5) * 9 : 6.5 + hsh(id, k + 5) * 5) * (biome === 15 ? 1.25 : biome === 14 ? 0.6 : biome === 10 ? 0.7 : biome === 7 ? 1.4 : 1);
        let cl = shade(base, 0.86 + hsh(id, k + 6) * 0.28);
        if (autumn && FALL && !fir) cl = shade(AUTUMN[Math.floor(hsh(id, k + 9) * AUTUMN.length)], old ? 0.86 : 1);
        if (fir) cl = shade(EVER ? cl : mix(PAL[t][0], [0.12, 0.3, 0.2], 0.5), 0.9);
        const bare = winter && !EVER && !fir && look.fall !== undefined && biome !== 14;
        put(fir ? 'fir' : bare ? 'bare' : 'tree', x, z, h * (fir ? 0.2 : 0.27 + hsh(id, k + 7) * 0.09), h, cl, id * 7 + k);
      }
      for (let k = 60; k < 60 + (old ? 3 : 2) * far; k++) { const [x, z] = spot(k); if (heightAt(x, z) > 0.1) put('shrub', x, z, 0.9 + hsh(id, k) * 0.7, 0.9 + hsh(id, k + 1) * 0.9, shade(winter && !EVER ? colour(T.SCRUB) : base, 0.95), id * 7 + k); }
      if (old && i >= 0) { const [x, z] = spot(40); put('snag', x, z, 0.5, 9 + hsh(id, 41) * 5, [0.62, 0.58, 0.52], id); }
    } else if (t === T.SCRUB) {
      for (let k = 0; k < Math.round(15 * far); k++) {
        const [x, z] = spot(k, 1.9), h = (0.9 + hsh(id, k + 5) * 1.9) * (biome <= 2 ? 0.4 : 1);
        if (heightAt(x, z) > 0.05) put('shrub', x, z, h * (0.55 + hsh(id, k + 8) * 0.25), h, shade(base, 0.84 + hsh(id, k + 6) * 0.34), id * 7 + k, { berry: (autumn || winter) && k % 2 === 0 });
      }
      if (i >= 0 && sim.age[i] > 27) for (let k = 60; k < 62; k++) { const [x, z] = spot(k), h = 4 + hsh(id, k) * 2; put(winter && !EVER ? 'bare' : 'tree', x, z, h * 0.3, h, colour(T.WOOD), id * 7 + k); }
    } else if (t === T.MARSH) {
      for (let k = 0; k < Math.round(30 * far); k++) { const [x, z] = spot(k, 1.9); const h = 1.1 + hsh(id, k + 3) * 1.1; if (heightAt(x, z) > -0.7) put('reed', x, z, 0.5, h, shade(base, 0.8 + hsh(id, k + 4) * 0.35), id * 7 + k); }
    } else if (t === T.BARE) {
      for (let k = 0; k < Math.round(5 * far); k++) { const [x, z] = spot(k), h = 0.25 + hsh(id, k + 3) ** 3 * 1.5; put('rock', x, z, h * 1.1, h, shade(base, 0.78 + hsh(id, k + 4) * 0.2), id * 7 + k); }
    } else if (t === T.MEADOW && i >= 0 && sim.age[i] > 22) {
      for (let k = 60; k < 63; k++) { const [x, z] = spot(k); put('shrub', x, z, 0.8, 1.2, colour(T.SCRUB), id * 7 + k); }
    } else if (t === T.PAVE && c !== 0) {
      const n = i < 0 ? (hsh(id, 19) < 0.45 ? 1 : 0) : c === 1 ? 1 : 2;
      for (let k = 0; k < n; k++) {
        const x = hx + ((hsh(id, 20 + k) - 0.5) * 22 + (c === 1 ? 10 : 0)) * M, z = hz + ((k ? 10 : -9) + (hsh(id, 22 + k) - 0.5) * 6) * M;
        put('house', x, z, (10 + hsh(id, 26 + k) * 4) * M * 0.62, 5.5 + hsh(id, 24 + k) * 2.5, ROOFS[Math.floor(hsh(id, 30 + k) * ROOFS.length)], id, { rot: (hsh(id, 28 + k) - 0.5) * 0.5 });
      }
    }
    if (i < 0) continue;
    for (let q = 0; q < sim.boxS[i]; q++) put('box', hx + (14 - q * 7) * M, hz + (6 + q * 5) * M, 0.35, 1.9, [0.86, 0.76, 0.58], i, { rot: 0 });
    if (sim.boxL[i]) put('bigbox', hx - 13 * M, hz + 6 * M, 0.6, 3.4, [0.82, 0.7, 0.52], i, { rot: 0 });
    if (sim.plat[i]) put('platform', hx, hz + 2 * M, 1.1, 9, [0.42, 0.32, 0.22], i, { rot: 0 });
    if (sim.stake[i]) put('flag', hx, hz, 0.8, 2.2, [1, 0.52, 0.14], i, { rot: 0 });
  }
  // the shade under the trees, laid on the ground's own colour
  const dark = new Float32Array(nxv * nzv);
  for (const p of plants) {
    if (!['tree', 'fir', 'bare', 'shrub', 'house'].includes(p.k)) continue;
    const rr = p.w * 1.35 + 1.5, a = p.k === 'bare' ? 0.18 : p.k === 'shrub' ? 0.35 : 0.6;
    for (let j = Math.max(0, Math.floor((p.z - rr + MARGIN) / CELL)); j <= Math.min(nzv - 1, (p.z + rr + MARGIN) / CELL); j++)
      for (let i = Math.max(0, Math.floor((p.x - rr + MARGIN) / CELL)); i <= Math.min(nxv - 1, (p.x + rr + MARGIN) / CELL); i++) {
        const d = Math.hypot(i * CELL - MARGIN - p.x, j * CELL - MARGIN - p.z) / rr;
        if (d < 1) dark[j * nxv + i] += a * (1 - d);
      }
  }
  for (let v = 0; v < dark.length; v++) { const k = 1 - 0.42 * Math.min(1, dark[v]); col[v * 3] *= k; col[v * 3 + 1] *= k; col[v * 3 + 2] *= k; }

  function near(x, z, r, fn) {
    for (let a = Math.floor((x - r + 2000) / CH); a <= Math.floor((x + r + 2000) / CH); a++)
      for (let b = Math.floor((z - r + 2000) / CH); b <= Math.floor((z + r + 2000) / CH); b++) {
        const l = chunks.get(a * 1000 + b); if (l) for (const p of l) if ((p.x - x) ** 2 + (p.z - z) ** 2 <= r * r) fn(p);
      }
  }
  const groundAt = (x, z) => { const [c, r] = nearest(x, z); return terr(c, r); };
  // what a walker bumps into: a trunk, a wall
  const SOLID = { shrub: 0.62,  tree: 0.09, bare: 0.09, fir: 0.12, snag: 0.5, house: 1.25, rock: 0.7, post: 0.3 };
  function push(x, z, rad = 0.35) {
    let ox = x, oz = z;
    near(x, z, 9, (p) => {
      const s = SOLID[p.k]; if (!s || (p.k === 'rock' && p.h < 0.5)) return;
      const rr = p.w * s + rad, dx = ox - p.x, dz = oz - p.z, d = Math.hypot(dx, dz);
      if (d < rr && d > 1e-4) { ox = p.x + (dx / d) * rr; oz = p.z + (dz / d) * rr; }
    });
    return [ox, oz];
  }
  return { sim, biome, look, season: main, winter, autumn, summer, snow: SNOW, evergreen: EVER, colour, nxv, nzv, CELL, hgt, col, heightAt, groundAt, plants, chunks, CH, near, push, version: sim.landVersion, seasonKey: se + ':' + f };
}
export const burning = (sim, i) => i >= 0 && sim.t - sim.burnT[i] < 2.5 * DAY;

// Can this be seen from there? Steps along the line from (x0, y0, z0), looking for ground, houses, trunks and drawn leaves.
export function sightline(land, x0, y0, z0, dx, dy, dz, d) {
  for (let s = 0.6; s < d - 0.35; s += Math.max(0.6, d / 60)) {
    const f = s / d, x = x0 + dx * f, y = y0 + dy * f, z = z0 + dz * f; let hit = land.heightAt(x, z) > y;
    if (!hit) land.near(x, z, 9, (p) => {
      if (hit) return;
      const ax = x - p.x, az = z - p.z, r = Math.hypot(ax, az), h = (y - p.y) / p.h;
      if (h < 0 || h > 1) return;
      hit = p.k === 'house' ? r < p.w * 0.85 : r < leafEdge(p, h, Math.atan2(az, ax)) || (p.k === 'tree' && h < 0.55 && r < p.w * 0.08);
    });
    if (hit) return false;
  }
  return true;
}
