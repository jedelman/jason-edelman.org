// Patterns: three forms of new homes, fitted to the open ground of one lot. Geometry only, in the explorer's metres
// (x east, y north); newbuild.js turns each form into a building and explorer.js draws it. No three.js here, so it runs
// in Node too (data/scripts/test_patterns.mjs).
//
// The forms are the ones the car-free Ghent model uses (upcycle-suburbs/README.md):
//   house  a house of 1,076 sq ft on two floors (20 x 27 ft) with a front porch, and an accessory home of 538 sq ft on
//          one floor (20 x 27 ft) at the back of its garden, on lots 37 ft wide along the street, the sample plan's lot;
//          on a lot that already has a building, the accessory home alone, in the yard
//   court  a cottage court: two-floor cottages of 1,076 sq ft (20 x 27 ft), 6 ft apart and 5 ft from the lot line, in two
//          rows facing a courtyard 20 ft wide, or 15 ft where that's what fits (the least that Oregon's model code for
//          cottage clusters allows, used as a yardstick; Norfolk has no such code)
//   five   five floors on about half the open ground, in straight bars 10 to 12 m deep: round a courtyard where the lot is
//          wide enough, else along the street, with a second bar behind a court 12 m across where the lot is deep enough.
//          85% of the floor is homes of 1,076 sq ft; on a commercial lot the ground floor on the street is shops instead
// Every form stands square to the street its lot fronts. Clearances are ours, not Norfolk's setbacks: 3 m from standing
// buildings for courts and five floors, 1.5 m for the accessory home; from a neighbour's lot line, 1 m for houses, 5 ft
// for cottages, and for five floors 1.5 m for a wall with no windows and 3 m for one with. Houses and cottages keep 2 m
// from the trunk of every tree over 6 m tall on the lot (the laser survey's and the City inventory's trees); five floors
// doesn't, and says how many stand in its way.
import { bars, dwelling, heightOf, GROUND, STOREY, GALLERY, seedAt } from './newbuild.js';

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

// ── The grid over one lot, square to its street ──
// lines: street centre lines, [[[x, y], [x, y]], …]. An edge of the lot is a street edge where a centre line runs along
// it, no more than 20 m out.
function streetEdges(lot, lines) {
  let area = 0;
  lot.forEach((a, i) => { const b = lot[(i + 1) % lot.length]; area += a[0] * b[1] - b[0] * a[1]; });
  const w = area > 0 ? 1 : -1;
  return lot.map((a, i) => {
    const b = lot[(i + 1) % lot.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (L < 1) return null;
    const d = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], n = [d[1] * w, -d[0] * w], m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    let best = Infinity;
    for (const line of lines) for (let k = 0; k + 1 < line.length; k++) {
      const [p, q] = [line[k], line[k + 1]], e = [q[0] - p[0], q[1] - p[1]], l = Math.hypot(...e);
      if (l < 1 || Math.abs((e[0] * d[0] + e[1] * d[1]) / l) < 0.9) continue;
      const t = Math.max(0, Math.min(1, ((m[0] - p[0]) * e[0] + (m[1] - p[1]) * e[1]) / (l * l))), c = [p[0] + e[0] * t - m[0], p[1] + e[1] * t - m[1]], dist = Math.hypot(...c);
      if (dist < 20 && (c[0] * n[0] + c[1] * n[1]) / (dist || 1) > 0.7) best = Math.min(best, dist);
    }
    return best < Infinity ? { a, b, L, d, n } : null;
  });
}

function gridFor(lot, buildings, lines = [], trees = []) {
  const street = streetEdges(lot, lines), main = street.filter(Boolean).reduce((x, y) => (!x || y.L > x.L ? y : x), null);
  // u runs along the street and v back from it
  const a = main && main.L > 5 ? Math.atan2(-main.n[1], -main.n[0]) - Math.PI / 2 : frameAngle(lot), c = Math.cos(a), s = Math.sin(a);
  const toUV = ([x, y]) => [x * c + y * s, -x * s + y * c];
  const toXY = (u, v) => [u * c - v * s, u * s + v * c];
  const L = lot.map(toUV);
  let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity;
  for (const [u, v] of L) { u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); }
  const nu = Math.max(1, Math.ceil((u1 - u0) / RES)), nv = Math.max(1, Math.ceil((v1 - v0) / RES));
  const B = buildings.map((b) => b.map(toUV)), T = trees.map(toUV).filter(([u, v]) => u > u0 - 3 && u < u1 + 3 && v > v0 - 3 && v < v1 + 3);
  const segs = L.map((p, i) => [p, L[(i + 1) % L.length], !!street[i]]);
  const inside = new Uint8Array(nu * nv), dLot = new Float32Array(nu * nv), dNext = new Float32Array(nu * nv), dBld = new Float32Array(nu * nv), dTree = new Float32Array(nu * nv);
  const near = (u, v, [p, q]) => { const dx = q[0] - p[0], dy = q[1] - p[1], l = dx * dx + dy * dy, t = l ? Math.max(0, Math.min(1, ((u - p[0]) * dx + (v - p[1]) * dy) / l)) : 0; return Math.hypot(u - p[0] - t * dx, v - p[1] - t * dy); };
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    const u = u0 + (i + 0.5) * RES, v = v0 + (j + 0.5) * RES, k = j * nu + i;
    if (!pointInPoly(u, v, L)) continue;
    inside[k] = 1;
    let st = Infinity, nx = Infinity;
    for (const e of segs) { const d = near(u, v, e); if (e[2]) st = Math.min(st, d); else nx = Math.min(nx, d); }
    dLot[k] = Math.min(st, nx); dNext[k] = nx;                                        // to any lot line; to a neighbour's
    let d = Infinity;
    for (const b of B) { d = Math.min(d, pointInPoly(u, v, b) ? 0 : distToEdges(u, v, b)); if (!d) break; }
    dBld[k] = d;
    d = Infinity;
    for (const t of T) d = Math.min(d, Math.hypot(u - t[0], v - t[1]));
    dTree[k] = d;
  }
  const at = (q) => { const [u, v] = toUV(q), i = Math.floor((u - u0) / RES), j = Math.floor((v - v0) / RES); return i < 0 || j < 0 || i >= nu || j >= nv ? -1 : j * nu + i; };
  return { a, toXY, toUV, at, u0, v0, nu, nv, inside, dLot, dNext, dBld, dTree, T, street: main, lotArea: polyArea(lot) };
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
// Each returns { recs, foot: [ring, …], homes, people, floor_m2, footprint_m2, shops_m2, note, ground }. recs: records
// for buildings.js. ground: { paths: [ring, …], court: [ring, …], trees: [[x, y, radius, height], …], paved: true
// where the ground round the buildings is paving, not yard }.
const none = (note) => ({ recs: [], foot: [], homes: 0, people: 0, floor_m2: 0, footprint_m2: 0, shops_m2: 0, note, ground: { paths: [], court: [], trees: [] } });
const HW = 20 * FT, HD = 27 * FT, PORCH = 7 * FT;                             // the house, the cottage and the accessory home
const TRUNK = 2;                                                              // kept clear round a trunk

// Which way a rectangle's front looks, as its ring's first edge: 's' toward the street (-v), 'n' away, 'e', 'w'.
const facingRing = (G, ru, rv, w, h, way) => { const q = rectXY(G, ru, rv, w, h); const k = { s: 0, e: 1, n: 2, w: 3 }[way]; return [...q.slice(k), ...q.slice(0, k)]; };

function house(G, hasBuilding) {
  const ok = (k) => G.inside[k] && G.dLot[k] >= 1 && G.dBld[k] >= 1.5 && G.dTree[k] >= TRUNK;
  const U1 = G.u0 + G.nu * RES, V1 = G.v0 + G.nv * RES;
  const adu = (ru, rv, w, h, way) => dwelling({ ring: facingRing(G, ru, rv, w, h, way), floors: 1, porch: { w: 2.2, d: 1.2, x: 1.5 }, gable: (way === 's' || way === 'n') === w < h ? 'front' : 'side', seed: seedAt(ru, rv), back: false, base: 0.3 });
  if (hasBuilding) {
    // the accessory home alone, where the yard has room, as far from the house as it can stand
    let best = null;
    for (const [w, h] of [[HW, HD], [HD, HW], [5, ADU_M2 / 5], [ADU_M2 / 5, 5]]) for (let rv = G.v0; rv + h <= V1; rv += STEP) for (let ru = G.u0; ru + w <= U1; ru += STEP) {
      if (!fits(G, ok, ru, rv, w, h)) continue;
      const k = G.at(G.toXY(ru + w / 2, rv + h / 2)), score = G.dBld[k] + 0.15 * (rv - G.v0);
      if (!best || score > best.score) best = { score, ru, rv, w, h, k };
    }
    if (!best) return none('No room in the yard for a 538 sq ft accessory home, keeping 1.5 m from the buildings, 1 m from the lot line and 2 m from the tall trees.');
    // its door looks to the most open side
    const { ru, rv, w, h } = best, open = (way) => { const [du, dv] = { s: [0, -1], n: [0, 1], e: [1, 0], w: [-1, 0] }[way]; let d = 0; for (; d < 12; d += 0.5) { const k = G.at(G.toXY(ru + w / 2 + du * (w / 2 + d + 0.3), rv + h / 2 + dv * (h / 2 + d + 0.3))); if (k < 0 || !G.inside[k] || G.dBld[k] < 0.5) break; } return d + (way === 's' ? 0.2 : 0); };
    const way = ['s', 'e', 'w', 'n'].reduce((x, y) => (open(y) > open(x) ? y : x));
    return { recs: [adu(ru, rv, w, h, way)], foot: [rectXY(G, ru, rv, w, h)], homes: 1, people: ADU_PEOPLE, floor_m2: ADU_M2, footprint_m2: w * h, shops_m2: 0,
      note: 'An accessory home in the yard. The house stays as it is.', ground: { paths: [], court: [], trees: [] } };
  }
  // house lots 37 ft wide in rows along the street, each row 119 ft deep, or as deep as the lot allows
  const LOT = 37 * FT, SET = 15 * FT, REAR = 5 * FT, LANE = 6, least = SET + HD + 6 + HD + REAR;
  let best = [];
  for (let ou = 0; ou < LOT; ou += 0.5) for (const deep of [119 * FT, 31, least]) {
    const got = [];
    for (let rv = G.v0; rv + least <= V1 + 0.6; rv += deep + LANE) for (let ru = G.u0 + ou - LOT; ru < U1; ru += LOT) {
      const hu = ru + (LOT - HW) / 2;
      // the front of this lot is where its ground starts
      for (let s = 0; s < 6; s += 1) {
        const hv = rv + s + SET, av = rv + s + deep - REAR - HD;
        if (av < hv + HD + 5.5) break;
        if (fits(G, ok, hu, hv, HW, HD) && fits(G, ok, hu, av, HW, HD)) { got.push([hu, hv, av]); break; }
      }
    }
    if (got.length > best.length) best = got;
  }
  if (!best.length) {
    // a smaller lot: the pair wherever both fit, the accessory home behind the house or beside it
    outer: for (let rv = G.v0; rv < V1; rv += 0.5) for (let ru = G.u0; ru < U1; ru += 0.5) {
      if (!fits(G, ok, ru, rv, HW, HD)) continue;
      for (const [du, dv, w, h] of [[0, HD + 4, HW, HD], [HW + 3, 0, HW, HD], [-(HW + 3), 0, HW, HD], [0, HD + 3, HD, HW], [HW + 3, 0, HD, HW], [-(HD + 3), 0, HD, HW], [0, HD + 3, HW, HD]]) if (fits(G, ok, ru + du, rv + dv, w, h)) { best = [[ru, rv, rv + dv, ru + du, w, h]]; break outer; }
    }
  }
  if (!best.length) return none('The lot is too small for a house and an accessory home, keeping 1 m from the lot line and 2 m from the tall trees.');
  const recs = [], foot = [], paths = [], trees = [], n = best.length;
  for (const [hu, hv, av, au = hu, w = HW, h = HD] of best) {
    const room = [HW + 0.1, HW * 0.55].map((pw) => fits(G, (k) => G.inside[k] && G.dBld[k] >= 1 && G.dTree[k] >= 1, hu, hv - PORCH, HW, PORCH) && pw).find(Boolean);
    recs.push(dwelling({ ring: facingRing(G, hu, hv, HW, HD, 's'), porch: room ? { w: Math.min(room, HW), d: PORCH, x: HW * 0.28 } : null, gable: seedAt(hu, hv) % 3 ? 'front' : 'side', seed: seedAt(hu, hv) }));
    recs.push(adu(au, av, w, h, av > hv + 1 ? 's' : au > hu ? 'w' : 'e'));
    foot.push(rectXY(G, hu, hv, HW, HD), rectXY(G, au, av, w, h));
    if (av > hv + HD + 1 && au === hu) {
      const side = hu + HW + 0.5;                                              // the side path to the garden and the home behind
      paths.push(rectXY(G, side, Math.max(G.v0, hv - 15 * FT), 1.1, av - Math.max(G.v0, hv - 15 * FT)), rectXY(G, hu + HW * 0.5, av - 1.1, side + 1.1 - hu - HW * 0.5, 1.1));
      const gap = av - hv - HD;
      if (gap > 9 && !G.T.some((t) => Math.hypot(t[0] - hu - 1.6, t[1] - hv - HD - gap / 2) < 5)) trees.push([...G.toXY(hu + 1.6, hv + HD + gap / 2), 2.1, 5.5]);
    }
  }
  return { recs, foot, homes: 2 * n, people: n * (HOME_PEOPLE + ADU_PEOPLE), floor_m2: n * (HOME_M2 + ADU_M2), footprint_m2: 2 * n * HW * HD, shops_m2: 0, ground: { paths, court: [], trees },
    note: `${n === 1 ? 'A house and its accessory home' : `${n} houses, each with an accessory home`}, with yards and no parking.` };
}

function court(G) {
  const W = HW, D = HD, SEP = 6 * FT, SET = 5 * FT;
  const ok = (k) => G.inside[k] && G.dLot[k] >= SET && G.dBld[k] >= 3 && G.dTree[k] >= TRUNK;
  const U1 = G.u0 + G.nu * RES, V1 = G.v0 + G.nv * RES;
  let best = { got: [], score: 0 };
  // the court runs back from the street (the cottages face along it) or lies across the lot
  for (const back of [true, false]) for (const YARD of [20 * FT, 15 * FT]) {
    const across = 2 * D + YARD + SEP, along = W + SEP, [A0, A1, B0, B1] = back ? [G.u0, U1, G.v0, V1] : [G.v0, V1, G.u0, U1];
    const fit = (a, b) => (back ? fits(G, ok, a, b, D, W) : fits(G, ok, b, a, W, D));
    for (let oa = 0; oa < across; oa += 0.5) for (let ob = 0; ob < along; ob += 1) {
      const got = [];
      for (let a = A0 + oa - across; a < A1; a += across) {
        const rows = [[], []];
        for (let b = B0 + ob - along; b < B1; b += along) { if (fit(a, b)) rows[0].push(b); if (fit(a + D + YARD, b)) rows[1].push(b); }
        if (rows[0].length && rows[1].length) got.push({ a, rows });            // a court has homes on both sides
      }
      const n = got.reduce((s, c) => s + c.rows[0].length + c.rows[1].length, 0), score = n + (back ? 0.3 : 0) + (YARD > 5 ? 0.2 : 0);
      if (score > best.score) best = { got, score, n, back, YARD };
    }
  }
  const n = best.n || 0;
  if (n < 4) return none(n ? 'Room for only two or three cottages here, too few to make a court.' : 'The open ground is too small for a cottage court, keeping 5 ft from the lot line, 3 m from the buildings and 2 m from the tall trees.');
  const recs = [], foot = [], paths = [], lawns = [], trees = [], { back, YARD } = best;
  for (const { a, rows } of best.got) {
    const bs = [...rows[0], ...rows[1]], b0 = Math.min(...bs), b1 = Math.max(...bs) + W, m = a + D + YARD / 2;
    rows.forEach((row, i) => row.forEach((b) => {
      const at = back ? [a + i * (D + YARD), b, D, W] : [b, a + i * (D + YARD), W, D];
      recs.push(dwelling({ ring: facingRing(G, ...at, back ? (i ? 'w' : 'e') : (i ? 's' : 'n')), porch: { w: 2.5, d: 1.5, x: W * 0.24 }, gable: 'front', seed: seedAt(...at), both: !back && i === 0 && a - G.v0 < 9 }));
      foot.push(rectXY(G, ...at));
    }));
    const strip = (x0, x1, y0, y1) => (back ? rectXY(G, x0, y0, x1 - x0, y1 - y0) : rectXY(G, y0, x0, y1 - y0, x1 - x0));
    lawns.push(strip(a + D, a + D + YARD, b0, b1));
    paths.push(strip(m - 0.75, m + 0.75, back ? G.v0 : b0, b1));                 // the walk, out to the street
    const homes = Math.max(rows[0].length, rows[1].length);
    if (YARD > 5) for (let i = 1; i < homes; i += 2) { const b = b0 + i * (W + SEP) - SEP / 2; trees.push([...(back ? G.toXY(m + (i % 4 === 1 ? 1.9 : -1.9), b) : G.toXY(b, m + (i % 4 === 1 ? 1.9 : -1.9))), 1.5, 5]); }
  }
  const c = best.got.length;
  return { recs, foot, homes: n, people: n * HOME_PEOPLE, floor_m2: n * HOME_M2, footprint_m2: n * W * D, shops_m2: 0, ground: { paths, court: lawns, trees },
    note: `${n} cottages facing ${c > 1 ? `${c} courtyards` : 'a courtyard'} ${YARD > 5 ? 20 : 15} ft wide${back && c === 1 ? ', open to the street' : ''}. No parking.` };
}

// The largest rectangle of ones in a grid: [i0, j0, i1, j1), by its rows' histograms.
function maxRect(A, nu, nv, score) {
  const h = new Int32Array(nu + 1);
  let best = null;
  for (let j = 0; j < nv; j++) {
    for (let i = 0; i < nu; i++) h[i] = A[j * nu + i] ? h[i] + 1 : 0;
    const st = [];
    for (let i = 0; i <= nu; i++) {
      let from = i;
      while (st.length && st[st.length - 1][1] >= (i < nu ? h[i] : 0)) {
        const [s, t] = st.pop(), v = score(i - s, t);
        if (t && v > 0 && (!best || v > best.v)) best = { v, r: [s, j - t + 1, i, j + 1] };
        from = s;
      }
      if (i < nu) st.push([from, h[i]]);
    }
  }
  return best && best.r;
}

function five(G, shops) {
  const FLOORS = 5, COVER = 0.5, USABLE = 0.85, COURT = 12, APART = 12, LEAST = 9, WIN = 3, C = 2;   // C grid cells a metre
  const nu = Math.floor(G.nu / C), nv = Math.floor(G.nv / C);
  const base = new Uint8Array(nu * nv);
  let open = 0;
  for (let k = 0; k < G.inside.length; k++) if (G.inside[k] && G.dBld[k] >= 3) open += RES * RES;
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    let ok = 1;
    for (let b = 0; b < C && ok; b++) for (let a = 0; a < C && ok; a++) { const k = (j * C + b) * G.nu + i * C + a; if (!G.inside[k] || G.dBld[k] < 3 || G.dNext[k] < 1.5 || G.dLot[k] < 0.4) ok = 0; }
    base[j * nu + i] = ok;
  }
  // how far the ground runs clear of a neighbour's line, outside one side of a rectangle (cells)
  const clear = (i0, j0, i1, j1) => { let d = Infinity; for (let j = j0; j < j1; j++) for (let i = i0; i < i1; i++) d = Math.min(d, G.dNext[Math.min(G.nv - 1, j * C + 1) * G.nu + Math.min(G.nu - 1, i * C + 1)] || Infinity); return d; };
  const lay = (D) => {
    const free = base.slice(), list = [], courts = [];
    let foot = 0;
    for (let turn = 0; turn < 14 && foot < open * COVER; turn++) {
      const r = maxRect(free, nu, nv, (w, h) => (Math.min(w, h) < LEAST ? 0 : Math.min(w, 70) * Math.min(h, 70)));
      if (!r) break;
      let [i0, j0, i1, j1] = r;
      const cut = (i, j, k, l) => { for (let b = Math.max(0, j); b < Math.min(nv, l); b++) for (let a = Math.max(0, i); a < Math.min(nu, k); a++) free[b * nu + a] = 0; };
      if (i1 - i0 > 70) i1 = i0 + 64;
      if (j1 - j0 > 70) j1 = j0 + 64;
      // walls with windows stand 3 m off a neighbour's line; a wall without can stand at 1.5 m
      const pull = (v) => (v < WIN ? Math.ceil(WIN - v) : 0);
      const S = pull(clear(i0, j0, i1, j0 + 1)), N = pull(clear(i0, j1 - 1, i1, j1)), Wd = pull(clear(i0, j0, i0 + 1, j1)), E = pull(clear(i1 - 1, j0, i1, j1));
      const w = i1 - i0, h = j1 - j0, rect = (a, b, c, d) => ({ i0: a, j0: b, i1: c, j1: d });
      let got, box, gate = null;
      if (w >= 2 * D + COURT && h - S - N >= 2 * D + COURT) {
        const [b0, b1] = [j0 + S, j1 - N];
        got = [rect(i0, b0, i1, b0 + D), rect(i0, b1 - D, i1, b1), rect(i0, b0 + D, i0 + D, b1 - D), rect(i1 - D, b0 + D, i1, b1 - D)]; box = rect(i0, b0, i1, b1);
        got[0].gate = true;
        courts.push([i0 + D, b0 + D, i1 - D, b1 - D]);
      } else {
        // a bar, along the street if the ground lies that way, else back from it
        const flat = h - S - N >= LEAST && (w >= 12 || w >= h || w - Wd - E < LEAST), room = flat ? h - S - N : w - Wd - E;
        if (room < LEAST) { cut(i0, j0, i1, j1); continue; }
        const d = Math.min(room, room < D + 3 ? Math.min(room, 13) : D);
        box = flat ? rect(i0, j0 + S, i1, j0 + S + d) : rect(i0 + Wd, j0, i0 + Wd + d, j1);
        got = [box];
        if (flat && w >= 26 && h > d + 14) got[0].gate = true;
      }
      const area = got.reduce((s, g) => s + (g.i1 - g.i0) * (g.j1 - g.j0), 0);
      if (area < 90) { cut(i0, j0, i1, j1); continue; }
      foot += area; list.push(...got);
      cut(box.i0 - APART, box.j0 - APART, box.i1 + APART, box.j1 + APART);
    }
    return { list, courts, foot };
  };
  const tries = [10, 11, 12].map(lay), target = open * COVER, way = tries.reduce((x, y) => (Math.abs(y.foot - target) < Math.abs(x.foot - target) - 1 ? y : x));
  const front = (r) => [[0, -1], [1, 0], [0, 1], [-1, 0]].some(([du, dv]) => {                  // a side at least 8 m long on a street
    const cu = (r.i0 + r.i1) / 2, cv = (r.j0 + r.j1) / 2, hu = (r.i1 - r.i0) / 2, hv = (r.j1 - r.j0) / 2;
    if ((du ? hv : hu) < 4) return false;
    for (let s = 0.3; s < 8; s += 0.4) { const k = G.at(G.toXY(G.u0 + cu + du * (hu + s), G.v0 + cv + dv * (hv + s))); if (k >= 0 && G.inside[k]) { if (G.dBld[k] < 0.5) return false; continue; } const l = G.at(G.toXY(G.u0 + cu + du * (hu + s - 0.6), G.v0 + cv + dv * (hv + s - 0.6))); return l >= 0 && G.dNext[l] > 1.2; }
    return false;
  });
  if (way.foot && !way.list.some(front)) return none('The open ground here is behind the buildings, and a five-floor building needs its own front on the street.');
  if (!way.foot) return none('The open ground is too narrow for a five-floor building, keeping 3 m from the buildings already here and from the neighbours\u2019 lot lines.');
  const uv = ([i, j]) => [G.u0 + i, G.v0 + j], back = G.toXY(0, 1).map((v, i) => v - G.toXY(0, 0)[i]);
  const list = way.list.map((g) => ({ g, ring: rectXY(G, G.u0 + g.i0, G.v0 + g.j0, g.i1 - g.i0, g.j1 - g.j0), gate: g.gate ? { c: [0, 0], dir: back, w: 3.6, h: 3.5 } : null }));
  // what each wall looks at: walk out from it to the lot's edge, a standing building, or the block's other side
  const rects = way.list, sideOf = (q, n) => {
    for (let s = 0.4; s < 40; s += 0.4) {
      const p = [q[0] + n[0] * s, q[1] + n[1] * s], k = G.at(p), [pu, pv] = [G.toUV(p)[0] - G.u0, G.toUV(p)[1] - G.v0];
      if (rects.some((r) => pu > r.i0 && pu < r.i1 && pv > r.j0 && pv < r.j1)) return 'court';
      if (k >= 0 && G.inside[k]) { if (G.dBld[k] < 0.5) return s > 2.4 ? 'yard' : 'blind'; continue; }
      const last = G.at([q[0] + n[0] * (s - 0.6), q[1] + n[1] * (s - 0.6)]), next = last < 0 ? 9 : G.dNext[last];
      if (next > 1.2) return s < 9 ? 'street' : 'yard';            // the line it met is a street's
      return s > 2.4 ? (s > 8 ? 'court' : 'yard') : 'blind';
    }
    return 'yard';
  };
  const recs = bars(list, { side: sideOf, floors: FLOORS, shops });
  // shops take the ground floor of the bars on the street, so those homes aren't there
  let shop = 0;
  if (shops) for (const { g, ring } of list) if (['0', '1', '2', '3'].some((i) => { const a = ring[+i], b = ring[(+i + 1) % 4], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return l > 9 && sideOf([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], [(b[1] - a[1]) / l, -(b[0] - a[0]) / l]) === 'street'; })) shop += (g.i1 - g.i0) * (g.j1 - g.j0) - (g.gate ? 3.6 * (g.j1 - g.j0) : 0);
  const foot = way.foot, floor = foot * FLOORS, homes = Math.floor(((floor - shop) * USABLE) / HOME_M2);
  const inWay = G.T.filter((t) => rects.some((r) => t[0] - G.u0 > r.i0 - 1 && t[0] - G.u0 < r.i1 + 1 && t[1] - G.v0 > r.j0 - 1 && t[1] - G.v0 < r.j1 + 1)).length;
  const paths = [], lawns = [], trees = [];
  for (const [i0, j0, i1, j1] of way.courts) {
    const g = GALLERY + 1.2, w = i1 - i0, h = j1 - j0;
    lawns.push(rectXY(G, G.u0 + i0 + g, G.v0 + j0 + g, w - 2 * g, h - 2 * g));
    paths.push(rectXY(G, G.u0 + (i0 + i1) / 2 - 1.2, G.v0 + j0, 2.4, h));
    for (const [a, b] of [[0.27, 0.3], [0.73, 0.3], [0.27, 0.7], [0.73, 0.7]]) { const [u, v] = uv([i0 + w * a, j0 + h * b]); if (!G.T.some((t) => Math.hypot(t[0] - u, t[1] - v) < 4)) trees.push([...G.toXY(u, v), Math.min(2.6, w / 7), 7]); }
  }
  // the court between two bars
  if (!way.courts.length) for (const a of rects) for (const b of rects) {
    const i0 = Math.max(a.i0, b.i0), i1 = Math.min(a.i1, b.i1), gap = b.j0 - a.j1;
    if (i1 - i0 < 10 || gap < 8 || gap > 24) continue;
    lawns.push(rectXY(G, G.u0 + i0, G.v0 + a.j1 + GALLERY + 0.8, i1 - i0, gap - 2 * GALLERY - 1.6));
    paths.push(rectXY(G, G.u0 + (i0 + i1) / 2 - 1, G.v0 + a.j1, 2, gap));
    for (const f of [0.2, 0.8]) { const [u, v] = uv([i0 + (i1 - i0) * f, a.j1 + gap / 2]); if (!G.T.some((t) => Math.hypot(t[0] - u, t[1] - v) < 4)) trees.push([...G.toXY(u, v), Math.min(2.2, gap / 6), 6.5]); }
  }
  const kinds = way.courts.length ? `round ${way.courts.length > 1 ? `${way.courts.length} courtyards` : 'a courtyard'}` : list.length > 1 ? `in ${list.length === 2 ? 'two' : list.length} bars with a court between them` : 'in one bar';
  return { recs, foot: list.map((l) => l.ring), homes, people: homes * HOME_PEOPLE, floor_m2: floor, footprint_m2: foot, shops_m2: shop, trees_in_the_way: inWay, ground: { paths, court: lawns, trees, paved: !!shop },
    note: homes ? `Five floors ${kinds}${shop ? ', with shops along the street' : ''}. No parking.${inWay ? ` ${inWay === 1 ? 'One tree stands' : `${inWay} trees stand`} where it would go.` : ''}` : 'The open ground is too narrow for a five-floor building.' };
}

// lot: [[x, y], …]; buildings: footprints on the lot, [[[x, y], …], …]; streets: centre lines near it; trees: the trunks to
// keep, [[x, y], …]; shops: whether a street front's ground floor is shops
export function fitPattern(id, lot, buildings = [], { park = false, streets = [], trees = [], shops = false } = {}) {
  if (park) return { ...none("This is one of the City's parks. The patterns build on lots, not on parks."), lot_m2: polyArea(lot), homes_an_acre: 0 };
  const G = gridFor(lot, buildings, streets, trees);
  const r = id === 'house' ? house(G, buildings.length > 0) : id === 'court' ? court(G) : five(G, shops);
  return { ...r, front: G.street && G.street.n, lot_m2: G.lotArea, homes_an_acre: r.homes / (G.lotArea / 4046.8564224) };
}
