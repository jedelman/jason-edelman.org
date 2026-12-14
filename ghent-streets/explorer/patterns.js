// Patterns: three forms of new homes, fitted to the open ground of one lot. Geometry only, in the
// explorer's metres (x east, y north); explorer.js draws the result. No three.js here, so it runs in
// Node too (data/scripts/test_patterns.mjs).
//
// The forms are the ones the car-free Ghent model uses (upcycle-suburbs/README.md):
//   house  a house of 1,076 sq ft on two floors and an accessory home of 538 sq ft on one floor, on
//          house lots the median size of Ghent's detached houses' parcels (433 m²); on a lot that
//          already has a building, the accessory home alone, in the yard
//   court  a cottage court: two-floor cottages of 1,076 sq ft on a 20 × 27 ft footprint, 6 ft apart,
//          5 ft from the lot line, in rows facing a 15 ft courtyard (the minimums of Oregon's model
//          code for cottage clusters, used as a yardstick; Norfolk has no such code)
//   five   five floors around a courtyard: half the open ground built, up to 12 m deep from the lot
//          line, 85% of the floor in homes of 1,076 sq ft (the model's courtyard building)
// Clearances to the buildings already on the lot (3 m for courts and five floors, 1.5 m for the
// accessory home) and from the lot line for the house forms (1 m) are ours, not Norfolk's setbacks.

export const FT = 0.3048;
export const SQFT = FT * FT;
export const HOME_M2 = 1076 * SQFT;           // the model's home: 2.5 people at 40 m² each
export const HOME_PEOPLE = 2.5;
export const ADU_M2 = 538 * SQFT;
export const ADU_PEOPLE = ADU_M2 / 40;

export const PATTERNS = [
  { id: 'house', label: 'House + accessory home', floors: 2 },
  { id: 'court', label: 'Cottage court', floors: 2 },
  { id: 'five', label: 'Five floors', floors: 5 },
];

const RES = 0.5;                               // grid, metres
const STEP = 1;                                // where a form may stand, metres

// ── Plane geometry ──
function pointInPoly(x, y, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

function distToEdges(x, y, poly) {
  let best = Infinity;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [ax, ay] = poly[j], [bx, by] = poly[i];
    const dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy;
    const t = L ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / L)) : 0;
    best = Math.min(best, Math.hypot(x - ax - t * dx, y - ay - t * dy));
  }
  return best;
}

export function polyArea(poly) {
  let a = 0;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) a += poly[j][0] * poly[i][1] - poly[i][0] * poly[j][1];
  return Math.abs(a) / 2;
}

function hull(pts) {
  const P = [...pts].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lo = [], up = [];
  for (const p of P) { while (lo.length > 1 && cross(lo[lo.length - 2], lo[lo.length - 1], p) <= 0) lo.pop(); lo.push(p); }
  for (const p of P.reverse()) { while (up.length > 1 && cross(up[up.length - 2], up[up.length - 1], p) <= 0) up.pop(); up.push(p); }
  return lo.slice(0, -1).concat(up.slice(0, -1));
}

// The angle of the lot's smallest enclosing rectangle: the frame the forms are laid out in.
function frameAngle(poly) {
  const H = hull(poly);
  let best = { a: 0, area: Infinity };
  for (let i = 0; i < H.length; i++) {
    const [ax, ay] = H[i], [bx, by] = H[(i + 1) % H.length];
    const a = Math.atan2(by - ay, bx - ax), c = Math.cos(a), s = Math.sin(a);
    let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity;
    for (const [x, y] of H) {
      const u = x * c + y * s, v = -x * s + y * c;
      u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v);
    }
    // the long side along u
    const area = (u1 - u0) * (v1 - v0), a2 = (u1 - u0) >= (v1 - v0) ? a : a + Math.PI / 2;
    if (area < best.area - 1e-6) best = { a: a2, area };
  }
  return best.a;
}

// ── The grid over one lot, in the lot's own frame ──
function gridFor(lot, buildings) {
  const a = frameAngle(lot), c = Math.cos(a), s = Math.sin(a);
  const toUV = ([x, y]) => [x * c + y * s, -x * s + y * c];
  const toXY = (u, v) => [u * c - v * s, u * s + v * c];
  const L = lot.map(toUV);
  let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity;
  for (const [u, v] of L) { u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); }
  const nu = Math.max(1, Math.ceil((u1 - u0) / RES)), nv = Math.max(1, Math.ceil((v1 - v0) / RES));
  const B = buildings.map((b) => b.map(toUV));
  const inside = new Uint8Array(nu * nv), dLot = new Float32Array(nu * nv), dBld = new Float32Array(nu * nv);
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    const u = u0 + (i + 0.5) * RES, v = v0 + (j + 0.5) * RES, k = j * nu + i;
    if (!pointInPoly(u, v, L)) continue;
    inside[k] = 1;
    dLot[k] = distToEdges(u, v, L);
    let d = Infinity;
    for (const b of B) { d = Math.min(d, pointInPoly(u, v, b) ? 0 : distToEdges(u, v, b)); if (!d) break; }
    dBld[k] = d;
  }
  return { a, toXY, u0, v0, nu, nv, inside, dLot, dBld, lotArea: polyArea(lot) };
}

// Does a rectangle (in the frame, metres) lie wholly on cells that pass ok(k)?
function fits(G, ok, ru, rv, w, h) {
  const i0 = Math.floor((ru - G.u0) / RES), j0 = Math.floor((rv - G.v0) / RES);
  const i1 = Math.ceil((ru + w - G.u0) / RES), j1 = Math.ceil((rv + h - G.v0) / RES);
  if (i0 < 0 || j0 < 0 || i1 > G.nu || j1 > G.nv) return false;
  for (let j = j0; j < j1; j++) for (let i = i0; i < i1; i++) if (!ok(j * G.nu + i)) return false;
  return true;
}

const rectXY = (G, ru, rv, w, h) => [[ru, rv], [ru + w, rv], [ru + w, rv + h], [ru, rv + h]].map(([u, v]) => G.toXY(u, v));

// ── The three forms ──
// Each returns { pieces: [{ poly, y0, y1, kind }], homes, people, floor_m2, footprint_m2, note }.
function house(G, hasBuilding) {
  const pieces = [];
  const sideH = Math.sqrt(HOME_M2 / 2), sideA = Math.sqrt(ADU_M2);
  const shapesA = [[sideA, sideA], [5, ADU_M2 / 5], [ADU_M2 / 5, 5]];
  const okYard = (k) => G.inside[k] && G.dLot[k] >= 1 && G.dBld[k] >= 1.5;
  if (hasBuilding) {
    // the accessory home alone, where the yard has room, as far from the house as it can stand
    let best = null;
    for (const [w, h] of shapesA) {
      for (let rv = G.v0; rv + h <= G.v0 + G.nv * RES; rv += STEP) for (let ru = G.u0; ru + w <= G.u0 + G.nu * RES; ru += STEP) {
        if (!fits(G, okYard, ru, rv, w, h)) continue;
        const ci = Math.min(G.nu - 1, Math.floor((ru + w / 2 - G.u0) / RES)), cj = Math.min(G.nv - 1, Math.floor((rv + h / 2 - G.v0) / RES));
        const score = G.dBld[cj * G.nu + ci];
        if (!best || score > best.score) best = { score, ru, rv, w, h };
      }
    }
    if (!best) return { pieces, homes: 0, people: 0, floor_m2: 0, footprint_m2: 0, note: 'No room in the yard for a 538 sq ft accessory home, keeping 1.5 m from the buildings and 1 m from the lot line.' };
    pieces.push({ poly: rectXY(G, best.ru, best.rv, best.w, best.h), y0: 0, y1: 4.2, kind: 'adu' });
    return { pieces, homes: 1, people: ADU_PEOPLE, floor_m2: ADU_M2, footprint_m2: ADU_M2,
      note: 'An accessory home in the yard. The house stays as it is.' };
  }
  // house lots of 433 m² on a lattice, the best of four offsets; a house at the front third, the
  // accessory home at the back
  const side = Math.sqrt(433);
  const okIn = (k) => G.inside[k] && G.dLot[k] >= 1 && G.dBld[k] >= 1.5;
  let best = [];
  for (const [ou, ov] of [[0, 0], [side / 2, 0], [0, side / 2], [side / 2, side / 2]]) {
    const got = [];
    for (let rv = G.v0 - ov; rv < G.v0 + G.nv * RES; rv += side) for (let ru = G.u0 - ou; ru < G.u0 + G.nu * RES; ru += side) {
      const hu = ru + side * 0.3 - sideH / 2, hv = rv + side / 2 - sideH / 2;
      const au = ru + side * 0.75 - sideA / 2, av = rv + side / 2 - sideA / 2;
      if (fits(G, okIn, hu, hv, sideH, sideH) && fits(G, okIn, au, av, sideA, sideA)) got.push([hu, hv, au, av]);
    }
    if (got.length > best.length) best = got;
  }
  if (!best.length) {
    // a lot smaller than a house lot: the pair wherever both fit, 3 m apart
    const okH = (k) => okIn(k);
    outer: for (let rv = G.v0; rv < G.v0 + G.nv * RES; rv += STEP) for (let ru = G.u0; ru < G.u0 + G.nu * RES; ru += STEP) {
      if (!fits(G, okH, ru, rv, sideH, sideH)) continue;
      for (const [w, h] of shapesA) for (const [du, dv] of [[sideH + 3, 0], [0, sideH + 3], [-(w + 3), 0], [0, -(h + 3)]]) {
        if (fits(G, okH, ru + du, rv + dv, w, h)) { best = [[ru, rv, ru + du, rv + dv, w, h]]; break outer; }
      }
    }
  }
  for (const [hu, hv, au, av, w = sideA, h = sideA] of best) {
    pieces.push({ poly: rectXY(G, hu, hv, sideH, sideH), y0: 0, y1: 6.6, kind: 'house' });
    pieces.push({ poly: rectXY(G, au, av, w, h), y0: 0, y1: 4.2, kind: 'adu' });
  }
  const n = best.length;
  return { pieces, homes: 2 * n, people: n * (HOME_PEOPLE + ADU_PEOPLE), floor_m2: n * (HOME_M2 + ADU_M2), footprint_m2: n * (HOME_M2 / 2 + ADU_M2),
    note: n ? `${n === 1 ? 'A house and its accessory home' : `${n} houses, each with an accessory home`}, with yards and no parking.`
      : 'The lot is too small for a house and an accessory home, keeping 1 m from the lot line.' };
}

function court(G) {
  const W = 20 * FT, D = 27 * FT, SEP = 6 * FT, SET = 5 * FT, YARD = 15 * FT;
  const ok = (k) => G.inside[k] && G.dLot[k] >= SET && G.dBld[k] >= 3;
  const pitchU = W + SEP, pitchV = 2 * D + YARD + SEP;
  let best = [];
  for (let ou = 0; ou < pitchU; ou += 1) for (let ov = 0; ov < pitchV; ov += 1) {
    const got = [];
    for (let rv = G.v0 + ov - pitchV; rv < G.v0 + G.nv * RES; rv += pitchV) for (let ru = G.u0 + ou - pitchU; ru < G.u0 + G.nu * RES; ru += pitchU) {
      if (fits(G, ok, ru, rv, W, D)) got.push([ru, rv]);
      if (fits(G, ok, ru, rv + D + YARD, W, D)) got.push([ru, rv + D + YARD]);
    }
    if (got.length > best.length) best = got;
  }
  const pieces = best.map(([ru, rv]) => ({ poly: rectXY(G, ru, rv, W, D), y0: 0, y1: 7.6, kind: 'cottage' }));
  const n = best.length;
  return { pieces, homes: n, people: n * HOME_PEOPLE, floor_m2: n * HOME_M2, footprint_m2: n * W * D,
    note: n >= 4 ? `${n} cottages in rows facing a 15 ft courtyard${n > 12 ? `, as ${Math.ceil(n / 12)} courts of up to 12` : ''}. No parking.`
      : n ? `Room for only ${n === 1 ? 'one cottage' : `${n} cottages`} here, too few to make a court.`
      : 'The open ground is too small for a cottage court, keeping 5 ft from the lot line and 3 m from the buildings.' };
}

function five(G) {
  const FLOORS = 5, STOREY = 3.2, COVER = 0.5, USABLE = 0.85, MIN = 6;
  const open = [];
  for (let k = 0; k < G.inside.length; k++) if (G.inside[k] && G.dBld[k] >= 3) open.push(G.dLot[k]);
  if (!open.length) return { pieces: [], homes: 0, people: 0, floor_m2: 0, footprint_m2: 0, note: 'No open ground on this lot.' };
  open.sort((x, y) => x - y);
  const depth = Math.min(12, Math.max(7, open[Math.floor(open.length * COVER)]));
  const nu = G.nu, nv = G.nv;
  const m = new Uint8Array(nu * nv);
  for (let k = 0; k < m.length; k++) m[k] = G.inside[k] && G.dBld[k] >= 3 && G.dLot[k] <= depth ? 1 : 0;
  // keep only cells inside a buildable square of 6 m (no slivers)
  const q = Math.round(MIN / RES), S = new Int32Array((nu + 1) * (nv + 1));
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) S[(j + 1) * (nu + 1) + i + 1] = m[j * nu + i] + S[j * (nu + 1) + i + 1] + S[(j + 1) * (nu + 1) + i] - S[j * (nu + 1) + i];
  const keep = new Uint8Array(nu * nv);
  for (let j = 0; j + q <= nv; j++) for (let i = 0; i + q <= nu; i++) {
    const sum = S[(j + q) * (nu + 1) + i + q] - S[j * (nu + 1) + i + q] - S[(j + q) * (nu + 1) + i] + S[j * (nu + 1) + i];
    if (sum === q * q) for (let jj = j; jj < j + q; jj++) for (let ii = i; ii < i + q; ii++) keep[jj * nu + ii] = 1;
  }
  // runs along each row, then stacked into rectangles where rows repeat
  const rects = [], openRuns = new Map();
  for (let j = 0; j <= nv; j++) {
    const runs = [];
    if (j < nv) for (let i = 0; i < nu; ) {
      if (!keep[j * nu + i]) { i++; continue; }
      const s = i; while (i < nu && keep[j * nu + i]) i++;
      runs.push(`${s}:${i}`);
    }
    const now = new Set(runs);
    for (const [key, r] of openRuns) if (!now.has(key)) { rects.push(r); openRuns.delete(key); }
    for (const key of runs) {
      if (openRuns.has(key)) openRuns.get(key).j1 = j + 1;
      else { const [s, e] = key.split(':').map(Number); openRuns.set(key, { i0: s, i1: e, j0: j, j1: j + 1 }); }
    }
  }
  let cells = 0;
  for (let k = 0; k < keep.length; k++) cells += keep[k];
  const foot = cells * RES * RES, floor = foot * FLOORS, homes = Math.floor((floor * USABLE) / HOME_M2);
  const pieces = rects.map((r) => ({ poly: rectXY(G, G.u0 + r.i0 * RES, G.v0 + r.j0 * RES, (r.i1 - r.i0) * RES, (r.j1 - r.j0) * RES), y0: 0, y1: FLOORS * STOREY, kind: 'five' }));
  return { pieces, homes, people: homes * HOME_PEOPLE, floor_m2: floor, footprint_m2: foot,
    note: homes ? `Five floors along the lot line, up to ${depth.toFixed(0)} m deep, around a courtyard. No parking.`
      : 'The open ground is too narrow for a five-floor building, keeping 3 m from the buildings already here.' };
}

// lot: [[x, y], …]; buildings: footprints on the lot, [[[x, y], …], …]
export function fitPattern(id, lot, buildings = [], { park = false } = {}) {
  if (park) return { pieces: [], homes: 0, people: 0, floor_m2: 0, footprint_m2: 0, lot_m2: polyArea(lot), homes_an_acre: 0,
    note: "This is one of the City's parks. The patterns build on lots, not on parks." };
  const G = gridFor(lot, buildings);
  const r = id === 'house' ? house(G, buildings.length > 0) : id === 'court' ? court(G) : five(G);
  return { ...r, lot_m2: G.lotArea, homes_an_acre: r.homes / (G.lotArea / 4046.8564224) };
}
