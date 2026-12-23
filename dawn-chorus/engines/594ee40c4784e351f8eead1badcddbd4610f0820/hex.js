// Hex grid: pointy-top hexes in odd-row offset layout. Pure maths, no state but the tables.

export const W = 44;
export const H = 30;
export const N = W * H;
export const S = 30; // hex radius in world pixels
export const SQ3 = Math.sqrt(3);

export const col = (i) => i % W;
export const row = (i) => (i / W) | 0;
export const at = (c, r) => (c < 0 || r < 0 || c >= W || r >= H ? -1 : r * W + c);

export const cx = (i) => S * SQ3 * (col(i) + 0.5 * (row(i) & 1)) + S;
export const cy = (i) => S * 1.5 * row(i) + S;

export const WORLD_W = S * SQ3 * (W + 0.5) + S;
export const WORLD_H = S * 1.5 * (H - 1) + 2 * S;

const EVEN = [[1, 0], [0, -1], [-1, -1], [-1, 0], [-1, 1], [0, 1]];
const ODD = [[1, 0], [1, -1], [0, -1], [-1, 0], [0, 1], [1, 1]];

export const NB = new Array(N);
for (let i = 0; i < N; i++) {
  const c = col(i), r = row(i), d = r & 1 ? ODD : EVEN, out = [];
  for (const [dc, dr] of d) {
    const j = at(c + dc, r + dr);
    if (j >= 0) out.push(j);
  }
  NB[i] = out;
}

function cube(i) {
  const r = row(i), c = col(i);
  const x = c - ((r - (r & 1)) >> 1);
  return [x, -x - r, r];
}
export function dist(a, b) {
  const A = cube(a), B = cube(b);
  return Math.max(Math.abs(A[0] - B[0]), Math.abs(A[1] - B[1]), Math.abs(A[2] - B[2]));
}

// RING[i][d] = tiles at exactly distance d from i (d = 0..MAXR), by breadth-first search.
export const MAXR = 6;
export const RING = new Array(N);
for (let i = 0; i < N; i++) {
  const seen = new Uint8Array(N);
  seen[i] = 1;
  const rings = [[i]];
  for (let d = 1; d <= MAXR; d++) {
    const next = [];
    for (const j of rings[d - 1]) for (const k of NB[j]) if (!seen[k]) { seen[k] = 1; next.push(k); }
    rings.push(next);
  }
  RING[i] = rings;
}

// Calls fn(tile, distance) for every tile within r of i, nearest first.
export function within(i, r, fn) {
  const rings = RING[i];
  for (let d = 0; d <= r && d <= MAXR; d++) for (const j of rings[d]) fn(j, d);
}

// The tile under a world point, or -1.
export function pick(x, y) {
  const r0 = Math.round((y - S) / (S * 1.5));
  let best = -1, bd = 1e9;
  for (let r = r0 - 1; r <= r0 + 1; r++) {
    const c0 = Math.round((x - S) / (S * SQ3) - 0.5 * (r & 1));
    for (let c = c0 - 1; c <= c0 + 1; c++) {
      const i = at(c, r);
      if (i < 0) continue;
      const dx = cx(i) - x, dy = cy(i) - y, d = dx * dx + dy * dy;
      if (d < bd) { bd = d; best = i; }
    }
  }
  return bd <= S * S * 1.05 ? best : -1;
}

export function rng(seed) {
  let a = seed >>> 0;
  const next = function () {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  // where the stream has got to, so that a land handed to another version goes on from the same place
  next.at = () => a; next.go = (x) => { a = x | 0; };
  return next;
}
