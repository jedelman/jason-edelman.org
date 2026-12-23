// Everybody who lives here, and one visitor. Each is a cluster of 4D ellipsoids; what you see is their slice.
import { dot4, norm3, clamp, smooth, rng, up4, mix, dot3, lap, LOOP } from './m4.js';
import { AT, ARM, P, PALETTES } from './town.js';

const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
const S = 32; // floats per ellipsoid: centre, four rows of axis/radius, colour + glow, effects, and where and how wide it is round the two loops (1/radius; 0 = all the way)
export class Pen { // collects ellipsoids for one frame
  constructor(cap = 5000) { this.d = [new Float32Array(cap * S), new Float32Array(cap * S), new Float32Array(1200 * S)]; this.n = [0, 0, 0]; this.glass = new Float32Array(400 * S); this.ng = 0; this.u = [0, 0]; this.local = false; }
  reset(fr, V) { this.n.fill(0); this.ng = 0; const { N, p } = fr; this.N = N; this.p = p; this.fr = fr; this.V = V; this.span = [0, 1].map((k) => { const i = fr.order.indexOf(k); return i < 0 ? 0 : Math.floor((fr.order.length > 1 ? 40 : 72) / LOOP[k]); }); }
  /** Everywhere a thing turns up in the picture. In town that's once at most; look along a loop and it's there again every time round.
   *  Calls fn(right, up, forward, how far out of the slice, times round) for each place within m of the slice and not behind you. */
  each(c, u0, u1, m, fn) {
    const { N, p, fr, V } = this, a = c[0] - p[0], b = c[1] - p[1], d = c[2] - p[2], e = c[3] - p[3], h = N[0] * a + N[1] * b + N[2] * d + N[3] * e, w0 = lap(u0 - fr.u[0], 0), w1 = lap(u1 - fr.u[1], 1);
    if (!fr.wrapped) { if (h > m || h < -m || Math.abs(w0) > m || Math.abs(w1) > m) return; const { R, U, F } = V; fn(R[0] * a + R[2] * d + R[3] * e, U[0] * a + U[1] * b + U[2] * d + U[3] * e, F[0] * a + F[2] * d + F[3] * e, w0 || w1 ? Math.hypot(h, w0, w1) : h, 0); return; }
    if (h > m || h < -m) return; const { R, F, Rw, Fw, U, cf, eye3: E } = V, r = R[0] * a + R[2] * d + R[3] * e, f = F[0] * a + F[2] * d + F[3] * e, y = U[0] * a + U[1] * b + U[2] * d + U[3] * e, q = a * a + b * b + d * d + e * e - y * y, [I, J] = this.span;
    for (let i = -I; i <= I; i++) { const x = w0 + i * LOOP[0]; for (let j = -J; j <= J; j++) { const z = w1 + j * LOOP[1], sr = r + Rw[0] * x + Rw[1] * z, sf = f + Fw[0] * x + Fw[1] * z, o = q + x * x + z * z - sr * sr - sf * sf; if (o > m * m) continue; if (cf[1] * (y - E[1]) + cf[2] * (sf - E[2]) < -m) continue; fn(sr, y, sf, Math.sqrt(Math.max(0, o)), (i !== 0 || j !== 0) ? 1 : 0); } }
  }
  put(c, ax, r, col, em = 0, type = 0, seed = 0, sway = 0, lod = 1) {
    const m0 = Math.max(r[0], r[1], r[2], r[3], r[4] ?? 0, r[5] ?? 0) + (sway ? 1 : 0); if (this.local) { if (c[3] <= m0 && c[3] >= -m0) this.write(c, ax, r, col, em, type, seed, sway, lod, 0, 0, 1); return; }
    const u0 = this.u[0] + (c[4] ?? 0), u1 = this.u[1] + (c[5] ?? 0), fr = this.fr; if (!fr.wrapped) { const x = lap(u0 - fr.u[0], 0), z = lap(u1 - fr.u[1], 1); if (Math.abs(x) <= (r[4] ?? r[3]) && Math.abs(z) <= (r[5] ?? r[3])) this.write(c, ax, r, col, em, type, seed, sway, lod, fr.u[0] + x, fr.u[1] + z, 0); return; }
    // look along a loop: one of it for every time round that's in sight
    const { N, p, V } = this, a = c[0] - p[0], b = c[1] - p[1], d = c[2] - p[2], e = c[3] - p[3], h = N[0] * a + N[1] * b + N[2] * d + N[3] * e; if (h > m0 || h < -m0) return; const { R, F, Rw, Fw, U, cf, eye3: E } = V, x0 = lap(u0 - fr.u[0], 0), z0 = lap(u1 - fr.u[1], 1), R0 = R[0] * a + R[2] * d + R[3] * e, F0 = F[0] * a + F[2] * d + F[3] * e, y = U[0] * a + U[1] * b + U[2] * d + U[3] * e, q = a * a + b * b + d * d + e * e - y * y, [I, J] = this.span;
    for (let i = -I; i <= I; i++) { const x = x0 + i * LOOP[0]; for (let j = -J; j <= J; j++) { const z = z0 + j * LOOP[1], sr = R0 + Rw[0] * x + Rw[1] * z, sf = F0 + Fw[0] * x + Fw[1] * z; if (q + x * x + z * z - sr * sr - sf * sf > m0 * m0 || cf[1] * (y - E[1]) + cf[2] * (sf - E[2]) < -m0) continue; this.write(c, ax, r, col, em, type, seed, sway, lod, fr.u[0] + x, fr.u[1] + z, 0); } }
  }
  write(c, ax, r, col, em, type, seed, sway, lod, u0, u1, local) {
    // skip what can't touch the slice
    if (!local) { const N = this.N, h = N[0] * (c[0] - this.p[0]) + N[1] * (c[1] - this.p[1]) + N[2] * (c[2] - this.p[2]) + N[3] * (c[3] - this.p[3]), m = Math.max(r[0], r[1], r[2], r[3]) + (sway ? 1 : 0); if (h > m || h < -m) return; }
    const glass = type === 4; if (glass ? this.ng >= 400 : this.n[lod] >= this.d[lod].length / S) return;
    const d = glass ? this.glass : this.d[lod]; let o = (glass ? this.ng++ : this.n[lod]++) * S;
    d[o++] = c[0]; d[o++] = c[1]; d[o++] = c[2]; d[o++] = c[3];
    for (let i = 0; i < 4; i++) { const a = ax[i], q = 1 / Math.max(r[i], 1e-3); d[o++] = a[0] * q; d[o++] = a[1] * q; d[o++] = a[2] * q; d[o++] = a[3] * q; }
    d[o++] = col[0]; d[o++] = col[1]; d[o++] = col[2]; d[o++] = em; d[o++] = sway; d[o++] = type; d[o++] = seed; d[o++] = local; d[o++] = u0; d[o++] = u1; d[o++] = local ? 0 : 1 / Math.max(r[4] ?? r[3], 1e-3); d[o] = local ? 0 : 1 / Math.max(r[5] ?? r[3], 1e-3);
  }
  /** the way a body stands in the picture: feet on the ground, facing [right, forward] */
  stand(s, face, k = 1) { const c = Math.cos(this.fr.lean), n = Math.sin(this.fr.lean), b = new Body(s, [0, 0, 0], [0, 0, 0], [0, 0, 0], k); b.ax = [[face[1], 0, -face[0], 0], [0, c, 0, -n], [face[0], 0, face[1], 0], [0, n, 0, c]]; return b; }
  /** too close to the camera to be drawn? (you, once round, standing between it and you) */
  crowds(r, y, f) { const E = this.V.eye3; return Math.hypot(r - E[0], y + 0.3 - E[1], f - E[2]) < 2.6; }
  ball(c, r, col, em, type, seed, lod) { this.put(c, WORLD, [r, r, r, r], col, em, type, seed, 0, lod); }
}
const WORLD = [[1, 0, 0, 0], [0, 1, 0, 0], [0, 0, 1, 0], [0, 0, 0, 1]];
/** a body's own frame: right, up, forward, ana, at a 4D place */
export class Body {
  constructor(at, r, f, a, k = 1) { this.at = at; this.k = k; this.ax = [up4(r), [0, 1, 0, 0], up4(f), up4(a)]; }
  pt(q) { const p = [...this.at]; for (let i = 0; i < 4; i++) { const v = q[i] * this.k; for (let j = 0; j < 4; j++) p[j] += this.ax[i][j] * v; } return p; }
  part(pen, q, r, col, o = {}) {
    const k = this.k; let ax = this.ax; if (o.tilt) { const [i, j, t] = o.tilt, c = Math.cos(t), s = Math.sin(t); ax = [...ax]; ax[i] = this.ax[i].map((v, e) => v * c + this.ax[j][e] * s); ax[j] = this.ax[j].map((v, e) => v * c - this.ax[i][e] * s); }
    pen.put(this.pt(q), ax, r.length === 3 ? [r[0] * k, r[1] * k, r[2] * k, Math.max(r[0], r[2]) * k] : r.map((v) => v * k), col, o.em ?? 0, o.type ?? 0, o.seed ?? 0, 0, o.lod ?? 1);
  }
}

const SKIN = hex('#6fcf5a'), SKIN2 = hex('#4aa544'), BELLY = hex('#d8f0a8'), HOOD = hex('#f0793e'), HOOD2 = hex('#cf5c2c'), WHITE = [1, 0.99, 0.94], INK = [0.05, 0.07, 0.1], BLUSH = hex('#ff9a8a');
/** the visitor: a frog in an orange hoodie. The third eye is set in the top of the skull and reaches along the fourth direction. */
export function frog(pen, s, face, t, walk, speed, look) {
  const b = pen.stand(s, face), hop = Math.abs(Math.sin(walk)) * 0.16 * speed, sq = 1 - 0.09 * Math.cos(walk * 2) * speed + 0.012 * Math.sin(t * 2.1), y = hop, blink = (t % 4.3) < 0.13;
  for (const s of [-1, 1]) { const st = Math.sin(walk + (s > 0 ? Math.PI : 0)) * speed; b.part(pen, [0.17 * s, 0.07 + Math.max(0, st) * 0.12, 0.05 + st * 0.2, 0], [0.14, 0.075, 0.22, 0.16], SKIN2); b.part(pen, [0.15 * s, 0.2 + y * 0.6, st * 0.09, 0], [0.09, 0.15, 0.1, 0.14], SKIN, { em: 0.1 });
    b.part(pen, [0.33 * s, 0.45 + y, 0.02 - st * 0.13, 0], [0.095, 0.2, 0.11, 0.15], HOOD, { em: 0.13, tilt: [0, 1, 0.35 * s] }); b.part(pen, [0.39 * s, 0.28 + y, 0.06 - st * 0.18, 0], [0.075, 0.075, 0.08, 0.12], SKIN, { em: 0.1 }); }
  b.part(pen, [0, 0.45 + y, 0, 0], [0.33, 0.33 * sq, 0.29, 0.32], HOOD, { em: 0.13 }); b.part(pen, [0, 0.33 + y, 0.2, 0], [0.19, 0.1, 0.13, 0.2], HOOD2, { em: 0.1 });
  const q = [0, 0.86 + y, 0.03]; b.part(pen, [...q, 0], [0.38, 0.29 * sq, 0.33, 0.37], SKIN, { em: 0.1 }); b.part(pen, [0, q[1] - 0.09, 0.11, 0], [0.33, 0.17, 0.27, 0.32], BELLY, { em: 0.1 });
  b.part(pen, [0, q[1] + 0.03, -0.085, 0], [0.425, 0.35 * sq, 0.335, 0.41], HOOD, { em: 0.13 }); b.part(pen, [0, q[1] - 0.24, -0.04, 0], [0.3, 0.1, 0.27, 0.3], HOOD2, { em: 0.1 });
  for (const s of [-1, 1]) { b.part(pen, [0.21 * s, q[1] + 0.2, -0.04, 0], [0.17, 0.15, 0.16, 0.18], HOOD, { em: 0.13 }); b.part(pen, [0.21 * s, q[1] + 0.27, 0.06, 0], [0.145, 0.15, 0.14, 0.15], SKIN, { em: 0.1 });
    if (!blink) { b.part(pen, [0.215 * s, q[1] + 0.245, 0.15, 0], [0.1, 0.1, 0.085, 0.11], WHITE); b.part(pen, [0.215 * s + look * 0.03, q[1] + 0.245, 0.215, 0], [0.052, 0.062, 0.03, 0.06], INK); } b.part(pen, [0.25 * s, q[1] - 0.02, 0.29, 0], [0.055, 0.035, 0.04, 0.06], BLUSH); }
  // eye three: chain of beads running ana and kata from the top of the head
  for (let i = -6; i <= 6; i++) { const w = i * 0.11; b.part(pen, [0, q[1] + 0.36 + 0.012 * i * i, -0.05, w], [0.062, 0.05, 0.062, 0.075], i % 2 ? SKIN : [0.75, 0.95, 1], { em: i % 2 ? 0 : 0.5 }); }
  // the back of the hoodie: a small squid, because of a band
  b.part(pen, [0, 0.55 + y, -0.27, 0], [0.09, 0.1, 0.035, 0.2], WHITE); for (let i = -2; i <= 2; i++) b.part(pen, [i * 0.042, 0.43 + y, -0.272, 0], [0.017, 0.065, 0.03, 0.2], WHITE);
}

const FOLK = ['#f0857c', '#8fd0c4', '#f6c667', '#b79be0', '#7fb8e6', '#f2a25c', '#d7779c', '#9ccf72'].map(hex), SCARF = ['#2f6d73', '#c8463c', '#3d4f8a', '#f4e3b2', '#a03a52', '#2d6b4a', '#ffd66b', '#6a3f7d'].map(hex);
/** a neighbour. It is polite here to turn to face someone in all four directions, so they line up with your slice. */
export function neighbour(pen, n, t, talk) { const u = n.u ?? HOME; pen.each(n.at, u[0], u[1], 2, (r, y, f, h, again) => { if (again && pen.crowds(r, y, f)) return; const l = Math.hypot(r, f); pen.local = true; person(pen, n, pen.stand([r, y, f, h], l > 0.1 ? [-r / l, -f / l] : [0, -1], n.k ?? 1), t, talk); pen.local = false; }); }
const HOME = [0, 0];
function person(pen, n, b, t, talk) {
  const c = FOLK[n.c % 8], c2 = c.map((v) => v * 0.8), sc = SCARF[(n.c * 3 + 1) % 8], bob = Math.sin(t * 1.8 + n.c) * 0.03, sq = 1 + (talk ? Math.abs(Math.sin(t * 15)) * 0.09 : 0) + 0.02 * Math.sin(t * 2.3 + n.c), blink = ((t + n.c * 1.7) % 3.7) < 0.12;
  b.part(pen, [0, 0.86 + bob, -0.05, 0], [0.42, 0.47 * sq, 0.4, 0.44], c, { type: 1, seed: n.c }); b.part(pen, [0, 0.56 + bob, 0.02, 0], [0.36, 0.25, 0.34, 0.4], c); b.part(pen, [0, 0.4 + bob, 0, 0], [0.33, 0.1, 0.32, 0.38], sc); b.part(pen, [0.2, 0.28 + bob, 0.27, 0], [0.075, 0.17, 0.05, 0.2], sc);
  for (const s of [-1, 1]) { b.part(pen, [0.17 * s, 0.76 + bob, 0.29, 0], [0.105, blink ? 0.015 : 0.13, 0.08, 0.16], blink ? c2 : WHITE); if (!blink) { b.part(pen, [0.165 * s, 0.755 + bob, 0.355, 0], [0.058, 0.08, 0.03, 0.1], INK); b.part(pen, [0.165 * s + 0.02, 0.79 + bob, 0.383, 0], [0.018, 0.02, 0.01, 0.05], WHITE); } b.part(pen, [0.29 * s, 0.6 + bob, 0.27, 0], [0.06, 0.035, 0.04, 0.1], BLUSH); }
  for (let i = 0; i < 8; i++) { const h = i / 8 * 6.283 + 0.39, front = Math.sin(h) > 0, w = (i % 3 - 1) * 0.12; for (let j = 0; j < 4; j++) { const q = 0.2 + j * 0.095, wv = Math.sin(t * 2 + i * 1.3 + j * 0.8) * 0.03; b.part(pen, [Math.cos(h) * q + wv, 0.3 - j * 0.075 + bob * (1 - j / 4), Math.sin(h) * q, w * j * 0.4], [0.105 - j * 0.017, 0.1 - j * 0.014, 0.105 - j * 0.017, 0.14], j > 2 ? c2 : c, { lod: 0 }); } if (front && i % 2) b.part(pen, [Math.cos(h) * 0.13, 0.55 + bob - 0.02, 0.33, 0], [0.04, 0.1, 0.04, 0.1], c2, { lod: 0 }); }
  if (n.hat === 1) { b.part(pen, [0, 1.27 + bob, -0.05, 0], [0.36, 0.05, 0.36, 0.4], sc); b.part(pen, [0, 1.37 + bob, -0.05, 0], [0.22, 0.17, 0.22, 0.3], sc); } if (n.hat === 2) { b.part(pen, [0, 1.36 + bob, -0.05, 0], [0.05, 0.12, 0.05, 0.1], c2, { lod: 0 }); b.part(pen, [0, 1.5 + bob, -0.02, 0], [0.09, 0.09, 0.09, 0.16], [1, 0.8, 0.45], { em: 0.9, type: 2 }); }
}

/** the mail: a crab with eight legs. To stand still on ground with three directions you need four feet down, not three, so the legs go in fours. */
export function crab(pen, m, t) {
  const b = new Body(m.at, m.r, m.f, m.a, 0.9), c = FOLK[m.c % 8]; b.part(pen, [0, 0.5, 0, 0], [0.36, 0.2, 0.28, 0.36], c, { type: 1, seed: m.c }); b.part(pen, [0, 0.72, -0.05, 0], [0.24, 0.17, 0.2, 0.26], hex('#c99a5b')); b.part(pen, [0, 0.88, -0.05, 0], [0.13, 0.03, 0.16, 0.2], WHITE);
  for (const s of [-1, 1]) { b.part(pen, [0.13 * s, 0.72, 0.24, 0], [0.03, 0.12, 0.03, 0.12], c, { lod: 0 }); b.part(pen, [0.13 * s, 0.85, 0.25, 0], [0.075, 0.075, 0.075, 0.14], WHITE); b.part(pen, [0.13 * s, 0.86, 0.31, 0], [0.04, 0.045, 0.03, 0.1], INK); }
  for (let i = 0; i < 8; i++) { const s = [i & 1 ? 1 : -1, i & 2 ? 1 : -1, i & 4 ? 1 : -1], even = s[0] * s[1] * s[2] > 0, ph = t * 7 + (even ? 0 : Math.PI), lift = Math.max(0, Math.sin(ph)) * 0.16, st = Math.cos(ph) * 0.12; for (let j = 1; j <= 4; j++) { const u = j / 4; b.part(pen, [s[0] * 0.5 * u, 0.5 + Math.sin(u * 2.4) * 0.16 - u * 0.56 + lift * u, s[1] * 0.42 * u + st * u, s[2] * 0.42 * u], [0.08 - u * 0.03, 0.09 - 0.03 * u, 0.08 - u * 0.03, 0.17], j === 4 ? c.map((v) => v * 0.7) : c, { lod: 0 }); } }
}

const wrap = (v, c, L) => { const d = v - c; return c + d - L * Math.round(d / L); };
export function makeSwarm() {
  const r = rng(12), fish = [], jelly = [];
  for (let s = 0; s < 9; s++) { const o = [r() * 80, 0, r() * 80, r() * 34], col = FOLK[s % 8], y = 4 + r() * 9; for (let i = 0; i < 26; i++) fish.push({ s, o, y, q: [r(), r(), r(), r()].map((v) => (v - 0.5) * 2), col, sp: 0.8 + r() * 0.5, k: 0.75 + r() * 0.5 }); }
  for (let i = 0; i < 30; i++) jelly.push({ o: [r() * 70, 5 + r() * 15, r() * 70, r() * 26], ph: r() * 6.28, k: 0.6 + r() * 1.2, col: [[1, 0.62, 0.72], [0.6, 0.9, 1], [1, 0.84, 0.55], [0.75, 0.7, 1]][i % 4] });
  return { fish, jelly };
}
export function swarm(pen, sw, fr, t, G) {
  const c = fr.p, L = [80, 0, 80, 34];
  for (const f of sw.fish) { // a shoal swims a slow knot through all four directions; what you see is where the knot crosses your slice
    const a = t * 0.16 * (f.s % 2 ? 1 : -1) + f.s * 2.1, at = (e) => { const b = a + e; return [f.o[0] + Math.sin(b) * 14 + t * 0.5 + f.q[0] * 2.6 + Math.sin(b * 5 + f.q[1] * 9) * 0.5, f.y + Math.sin(b * 1.7 + f.s) * 2.2 + f.q[1] * 1.3, f.o[2] + Math.cos(b * 0.8) * 14 + f.q[2] * 2.6, f.o[3] + Math.sin(b * 1.3) * 6 + f.q[3] * 1.8]; };
    const p = at(0), n = at(0.02), sg = f.s % 2 ? 1 : -1; const g = norm3([n[0] - p[0], n[2] - p[2], n[3] - p[3]].map((v) => v * sg)); for (const i of [0, 2, 3]) p[i] = wrap(p[i], c[i], L[i]);
    const h = dot4(fr.N, p.map((v, i) => v - c[i])); if (Math.abs(h) > 0.9) continue;
    let sd = norm3([g[1], -g[0], 0]); if (Math.abs(g[2]) > 0.9) sd = [1, 0, 0]; const k = sd[0] * g[0] + sd[1] * g[1]; sd = norm3(sd.map((v, i) => v - k * g[i])); const an = [g[1] * sd[2] - g[2] * sd[1], g[2] * sd[0] - g[0] * sd[2], g[0] * sd[1] - g[1] * sd[0]];
    const b = new Body(p, sd, g, an, f.k), wag = Math.sin(t * 11 * f.sp + f.q[2] * 9) * 0.09; b.part(pen, [0, 0, 0, 0], [0.1, 0.17, 0.34, 0.34], f.col); b.part(pen, [wag, 0, -0.4, 0], [0.03, 0.17, 0.12, 0.26], f.col.map((v) => v * 0.8), { lod: 0 }); b.part(pen, [0, 0.14, -0.02, 0], [0.025, 0.1, 0.15, 0.2], f.col.map((v) => Math.min(1, v * 1.15)), { lod: 0 }); for (const s of [-1, 1]) b.part(pen, [0.085 * s, 0.04, 0.2, 0], [0.035, 0.045, 0.045, 0.2], INK, { lod: 0 });
  }
  for (const j of sw.jelly) { const beat = Math.sin(t * 1.3 + j.ph), p = [wrap(j.o[0] + t * 0.25, c[0], 70), j.o[1] + Math.sin(t * 0.25 + j.ph) * 1.6 + beat * 0.12, wrap(j.o[2] + Math.sin(t * 0.1 + j.ph) * 3, c[2], 70), wrap(j.o[3] + t * 0.22, c[3], 26)], R = j.k * (1 + beat * 0.09), h = dot4(fr.N, p.map((v, i) => v - c[i])); if (Math.abs(h) > j.k * 1.1) continue;
    pen.put(p, WORLD, [R, R * 0.72, R, R], j.col, 0, 4); pen.put([p[0], p[1] - 0.1, p[2], p[3]], WORLD, [R * 0.5, R * 0.36, R * 0.5, R * 0.6], j.col, 0.55, 2); for (let i = 0; i < 6; i++) { const a = i * 1.047 + j.ph; for (let q = 0; q < 6; q++) { const w = 0.62 * R + Math.sin(t * 1.1 + q * 0.7 + i) * 0.07 * q; pen.put([p[0] + Math.cos(a) * w, p[1] - R * 0.3 - q * 0.26 * j.k, p[2] + Math.sin(a) * w, p[3]], WORLD, [0.055 * j.k, 0.15 * j.k, 0.055 * j.k, 0.6 * j.k], j.col, 0.4, 2, 0, 0, 0); } }
    G.addGlow(p, j.col.map((v) => v * 0.16), R * 2.6);
  }
}

/** it's only the eel. One animal, winding ana and kata, so it goes over as several pieces that keep step */
export function eel(pen, fr, t) {
  const c = fr.p, s0 = t * 3.2, at = (s) => [Math.sin(s * 0.031) * 26, 12.5 + Math.sin(s * 0.11) * 2.2, s, 3.4 * Math.sin(s * 0.42)]; const L = 190;
  for (let i = 0; i < 90; i++) { const q = at(s0 - i * 0.36), k = i / 90, r = (0.62 * Math.sqrt(1 - k * k) + 0.06) * (i < 4 ? 0.8 + i * 0.05 : 1); const p = [c[0] * 0 + q[0] + 20, q[1], q[2] - L * Math.round((q[2] - c[2]) / L), q[3] + Math.round(c[3] / P) * P]; pen.put(p, WORLD, [r, r * 1.15, r, r], i % 9 < 2 ? hex('#e9d28a') : hex('#3b5b74'), 0, 0); if (i === 1) for (const e of [-1, 1]) { pen.put([p[0] + 0.36 * e, p[1] + 0.28, p[2] + 0.2, p[3]], WORLD, [0.17, 0.17, 0.17, 0.4], WHITE, 0.2, 0); pen.put([p[0] + 0.43 * e, p[1] + 0.29, p[2] + 0.31, p[3]], WORLD, [0.08, 0.09, 0.08, 0.3], INK, 0, 0); } }
}

const ARMC = hex('#5fae97'), ARMU = hex('#f3a7a0');
export function stoneArm(pen, t, found) {
  const n = ARM.length; ARM.forEach((p, i) => { const k = p.t, w = Math.sin(t * 0.9 - i * 0.12) * 0.16 * smooth(0.72, 1, k), y = p.r * 0.55 + smooth(0.86, 1, k) * (0.6 + 0.3 * Math.sin(t * 0.8)); pen.put([p.g[0] + w, y, p.g[1], p.g[2]], WORLD, [p.r, p.r * 0.92, p.r, p.r], ARMC, 0, 1, 3, 0, 1); if (i % 4 === 0 && i < n - 6) for (const s of [-1, 1]) pen.put([p.g[0] + s * p.r * 0.66 + w, y + p.r * 0.5, p.g[1], p.g[2]], WORLD, [p.r * 0.34, p.r * 0.3, p.r * 0.34, p.r * 0.34], ARMU, found ? 0.12 : 0, 0, 0, 0, 0); });
}

/** the nursery: twenty-four eggs, every one touching the one in the middle. In your slice, twelve. */
export const EGG = 0.46, EGGY = 1.95;
export const EGGS = (() => { const v = []; for (let i = 0; i < 4; i++) for (let j = i + 1; j < 4; j++) for (const a of [-1, 1]) for (const b of [-1, 1]) { const p = [0, 0, 0, 0]; p[i] = a / Math.SQRT2; p[j] = b / Math.SQRT2; v.push(p); } return v; })();
export function nursery(pen, t, G) {
  const [x, z, w] = AT.nursery, R = EGG, C = [x, EGGY, z, w]; const cols = [hex('#ffd9c2'), hex('#ffc4d0'), hex('#d9f2d2'), hex('#cfe6ff')];
  const egg = (p, i) => { const c = i < 0 ? hex('#ffe9a8') : cols[i % 4], wob = 1 + 0.012 * Math.sin(t * 2 + i); pen.ball(p, R * wob, c, i < 0 ? 0.55 : 0.06, 0, i, 1); };
  egg(C, -1); EGGS.forEach((v, i) => egg(C.map((c, q) => c + v[q] * 2 * R), i)); G.addGlow(C, [0.3, 0.2, 0.12], 4);
}

/** the Sleeper. Four eyes round the face: two in any one slice. And more round the loops: he's wider than either, so he goes all the way round
 *  and meets himself, and you'd have to turn that way to see them. Seven metres round the fifth from here, he's a hill. */
const HIDE = hex('#4f9a86'), HIDE2 = hex('#3b7a70'), LID = hex('#7cc3a6'), GOLD = hex('#ffc84a');
export function sleeper(pen, fr, t, awake, G, sixth = 0) {
  const [x, z, w] = AT.sleeper, br = 1 + 0.012 * Math.sin(t * 0.75), C = [x, 7, z, w], big = (q, r, c, type = 7, seed = 0) => pen.put([C[0] + q[0], C[1] + q[1], C[2] + q[2], C[3] + q[3]], WORLD, r, c, 0, type, seed, 0, 2);
  big([0, 1.2 * br, 1.5, 0], [11 * br, 11.4 * br, 11 * br, 11 * br], HIDE); big([0, 6.6 * br, 4.6, 0], [9.2, 8.6 * br, 9.2, 9.2], HIDE, 7, 1); big([0, -3.4, -2.5, 0], [8.4, 5, 8.2, 8.4], HIDE2, 7, 2);
  const eye = (dx, dw, open, d5 = 0, d6 = 0) => { // sits on the front of the face, along x or along w, or along a loop
    const p = [C[0] + dx * 4.6, C[1] + 1.1 + 0.05 * Math.sin(t * 0.75), C[2] - 8.7, C[3] + dw * 4.6, d5 * 3.5, d6 * 1.75], along = dx ? 0 : dw ? 3 : d5 ? 4 : 5, r = d6 ? [1.6, 1.5, 1.5, 1.6] : [2.0, 1.75, 1.7, 2.0]; pen.put(p, WORLD, r.map((v, i) => v * (i === 1 ? 1.15 : 1.12)), LID, 0, 7, 3, 0, 2);
    if (open > 0.02) { const q = [...p]; q[2] -= 0.62; const o = d6 ? 0.8 : 1; pen.put(q, WORLD, [1.72 * o, 1.72 * open * o, 1.6 * o, 1.72 * o], GOLD, 0.42, 0, 0, 0, 2); const g = [(fr.p[0] - p[0]) * 0.6, (fr.p[1] + 0.6 - p[1]) * 0.6, fr.p[2] - p[2], (fr.p[3] - p[3]) * 0.6, 0, 0], l = Math.hypot(...g), pu = q.map((v, i) => v + g[i] / l * 1.18 * o); const pr = [0.5, 0.5, 0.42, 0.5, 0.5, 0.5].map((v) => v * o); pr[along] = 0.98 * o; pr[1] = Math.min(0.5, 1.2 * open); pen.put(pu, WORLD, pr, INK, 0, 0, 0, 0, 2); const hl = [...pu]; hl[1] += 0.42 * open; hl[along] += 0.5; hl[2] -= 0.24; pen.put(hl, WORLD, [0.16, 0.16, 0.12, 0.3], WHITE, 0.7, 0); G.addGlow(q, GOLD.map((v) => v * 0.35 * open * o), d6 ? 3 : 6, [d5 * 3.5, d6 * 1.75]); }
    if (open < 0.9) for (let i = -9; i <= 9; i++) { const u = i / 9, q = [...p]; q[along] += u * r[0] * 0.86; q[1] += -0.32 - 0.62 * (1 - u * u) + open * 0.5; q[2] -= 1.86 * Math.sqrt(Math.max(0.02, 1 - u * u * 0.72)); const rr = [0.2, 0.13, 0.2, 0.2, 0.2, 0.2]; rr[along] = 0.24; pen.put(q, WORLD, rr, hex('#1f4744'), 0, 0); if (i % 3 === 0) { const e = [...q]; e[1] -= 0.26; e[2] -= 0.08; pen.put(e, WORLD, [0.07, 0.22, 0.07, 0.3, 0.3, 0.3].map((v, k) => (k === along ? 0.07 : k === 3 ? 0.3 : v)), hex('#1f4744'), 0, 0, 0, 0, 0); } } };
  // and the moustache: short arms hanging in rows, east to west and ana to kata. A slice combs out one row
  for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) { const X = a * 2.35, W = b * 2.35; if (a * a + b * b > 6) continue; const long = 1 - 0.09 * (a * a + b * b), ph = a * 1.9 + b * 2.7; for (let j = 0; j < 15; j++) { const u = j / 14, r = (0.98 - 0.72 * u) * (0.75 + 0.25 * long), y = Math.max(r * 0.7, 4.9 - 6.3 * u * long), low = clamp(1 - (X * X + W * W) / 82 - ((y - 3.6) / 5.2) ** 2, 0.02, 1), sw = Math.sin(t * 0.55 + ph + u * 3) * 0.55 * u, curl = 3.1 * smooth(0.55, 1, u); pen.put([C[0] + X * (1 + 0.16 * u) + sw, y, C[2] - 2.5 - 8.3 * Math.sqrt(low) - 0.15 - curl, C[3] + W * (1 + 0.16 * u) + sw * 0.6], WORLD, [r, r * 1.05, r, r], (a + b) & 1 ? HIDE : LID, 0, 7, ph, 0, 1); } }
  eye(1, 0, 0); eye(-1, 0, 0); eye(0, 1, 0); eye(0, -1, awake); eye(0, 0, 0, 1); eye(0, 0, 0, -1); eye(0, 0, sixth, 0, 1); eye(0, 0, sixth, 0, -1);
  for (let i = 0; i < 14; i++) { // the beard: arms in every ground direction that leads away from the face
    const a = i / 14 * 6.283, d = norm3([Math.cos(a), -0.75 - 0.25 * Math.cos(a * 3), Math.sin(a)]); let y = 4.2; const L = 26; for (let j = 0; j < L; j++) { const u = j / L, r = 1.5 * (1 - u) ** 0.8 + 0.2, s = 5 + u * 14, cu = Math.sin(u * 5 + i * 1.7 + t * 0.35) * 1.5 * u; y = Math.max(r * 0.62, 4.4 - u * 12); pen.put([C[0] + d[0] * s - d[2] * cu, y, C[2] - 2.5 + d[1] * s, C[3] + d[2] * s + d[0] * cu], WORLD, [r, r * 0.95, r, r], i % 2 ? HIDE : HIDE2, 0, 7, i, 0, 1); }
  }
  for (const s of [-1, 1]) for (let i = 0; i < 7; i++) { const u = i / 6; big([s * (9 + u * 6), 8 + Math.sin(u * 2.6) * 6, 6 + u * 2, 0], [1.6, 3.4 * (1 - u * 0.55), 0.7, 5 - u * 2], HIDE2, 7, 4); }
  for (let i = 0; i < 6; i++) { const u = ((t * 0.11 + i / 6) % 1), r = 0.18 + u * 0.62; pen.put([C[0] + 1.5 + Math.sin(t * 0.8 + i * 2) * 0.5 * u, 5.2 + u * 19, C[2] - 10.6 - u, C[3] + Math.sin(i * 3) * 0.3], WORLD, [r, r, r, r + 0.5], [0.8, 1, 0.95], 0, 4); }
}

/** the bell at the shop's corner */
export function bell(pen, t, rung) { const [x, z, w] = AT.shop, sw = rung >= 0 ? Math.sin(rung * 9) * Math.exp(-rung * 0.7) * 0.3 : 0, o = [x + 1.75, 0, z - 1.75, w], B = hex('#e8b04a'); for (let i = 0; i < 7; i++) pen.put([o[0], 0.2 + i * 0.3, o[2], o[3]], WORLD, [0.06, 0.2, 0.06, 0.9], INK); pen.put([o[0] - 0.22, 2.12, o[2], o[3]], WORLD, [0.32, 0.05, 0.05, 0.9], INK); pen.put([o[0] - 0.42 + sw, 1.8, o[2], o[3]], WORLD, [0.24, 0.26, 0.24, 0.9], B, 0.15); pen.put([o[0] - 0.42 + sw * 1.2, 1.62, o[2], o[3]], WORLD, [0.31, 0.07, 0.31, 0.95], B, 0.1); pen.put([o[0] - 0.42 + sw * 2, 1.52, o[2], o[3]], WORLD, [0.08, 0.09, 0.08, 0.7], INK); }
export const bellAt = [AT.shop[0] + 1.3, AT.shop[1] - 1.75, AT.shop[2]];
/** a lantern on its tether */
export function lantern(pen, x, z, w, on, t, near, col = [1, 0.62, 0.24]) { const b = Math.sin(t * 0.8 + x * 0.3 + z * 0.2 + w) * 0.12; pen.put([x + b, 3.5, z, w], WORLD, [0.34, 0.38, 0.34, 0.34], col, Math.min(1, 0.5 + on * 0.35), 2); if (near) { pen.put([x + b, 3.88, z, w], WORLD, [0.15, 0.07, 0.15, 0.15], INK, 0, 0, 0, 0, 0); pen.put([x + b, 3.13, z, w], WORLD, [0.16, 0.06, 0.16, 0.16], INK, 0, 0, 0, 0, 0); for (let i = 0; i < 6; i++) pen.put([x + b * i / 6, 0.25 + i * 0.5, z, w], WORLD, [0.028, 0.27, 0.028, 0.028], [0.25, 0.3, 0.3], 0, 0, 0, 0, 0); pen.put([x, 0.06, z, w], WORLD, [0.2, 0.12, 0.2, 0.2], [0.4, 0.42, 0.4]); } }
/** a block's round things, turned to the way the block lies and written once */
export function bake(b) {
  const l = b.p.e, d = new Float32Array(l.length * S), pal = PALETTES[b.pal], ax = b.M.map(([g, s]) => { const v = [0, 0, 0, 0]; v[g === 0 ? 0 : g + 1] = s; return v; }); let o = 0, big = 0;
  const order = [...l].sort((p, q) => q.r[0] * q.r[1] * (q.big ? 9 : 1) - p.r[0] * p.r[1] * (p.big ? 9 : 1));
  for (const e of order) { const c = [b.O[0], b.O[1] + e.c[1], b.O[2], b.O[3]]; for (let i = 0; i < 3; i++) for (let j = 0; j < 4; j++) c[j] += ax[i][j] * e.c[i ? i + 1 : 0]; if (e.big || e.r[0] * e.r[1] > 0.09) big++;
    const col = typeof e.col === 'number' ? hex(pal[e.col]) : e.col, rows = [ax[0], [0, 1, 0, 0], ax[1], ax[2]]; d.set(c, o); o += 4; for (let i = 0; i < 4; i++) { for (let j = 0; j < 4; j++) d[o++] = rows[i][j] / e.r[i]; } d.set([...col, e.em, e.sway, e.type, (b.seed * 0.37 + o * 0.000875) % 6.28, 0, 0, 0, 0, 0], o); o += 12; }
  b.balls = d; b.nb = l.length; b.big = big; b.mat = new Float32Array(16); b.mat[5] = 1; const put = (lc, v) => { for (let j = 0; j < 4; j++) b.mat[lc * 4 + j] = v[j]; }; put(0, ax[0]); put(2, ax[1]); put(3, ax[2]);
  b.pipes = (b.p.pipes ?? []).map((q) => { const c = [b.O[0], b.O[1] + q[1], b.O[2], b.O[3]]; for (let i = 0; i < 3; i++) for (let j = 0; j < 4; j++) c[j] += ax[i][j] * q[i ? i + 1 : 0]; return c; }); return b;
}
export function chimney(pen, c, t, seed) { for (let i = 0; i < 4; i++) { const u = (t * 0.17 + i / 4 + seed * 0.13) % 1, r = 0.06 + u * 0.15; pen.put([c[0] + Math.sin(t + i * 2 + seed) * 0.2 * u, c[1] + u * 4.5, c[2] + Math.cos(t * 0.8 + i) * 0.2 * u, c[3]], WORLD, [r, r, r, 0.5], [0.85, 1, 0.97], 0, 4); } }
