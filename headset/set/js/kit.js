// The shapes, a metre tall each, as loose triangles: x y z part nx ny nz. A part is which of the thing's colors it takes.
import { TAU, dice } from './land.js';
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l); };

export class Kit {
  v = [];
  tri(a, b, c, part, n) { const m = n ? [n, n, n] : Array(3).fill(unit(cross(sub(b, a), sub(c, a)))); [a, b, c].forEach((p, i) => this.v.push(...p, part, ...m[i])); }
  /** A leaf: up from p, leaning out at angle a and curling over by curl. */
  blade(p, a, tall, wide, curl, segs, part, start = 0) {
    const out = [Math.sin(a), 0, Math.cos(a)], side = [Math.cos(a), 0, -Math.sin(a)], at = t => add([p[0], p[1] + tall * (t - curl * .35 * t * t), p[2]], out, tall * (start * t + curl * t * t)), w = t => wide * (t < .15 ? .7 + t * 2 : (1 - t) ** .7) / 2, n = unit(add([0, 1.2, 0], out));
    for (let i = 0; i < segs; i++) { const t = i / segs, T = (i + 1) / segs, A = at(t), B = at(T), a1 = add(A, side, -w(t)), a2 = add(A, side, w(t)); if (i === segs - 1) this.tri(a1, a2, B, part, n); else { const b1 = add(B, side, -w(T)), b2 = add(B, side, w(T)); this.tri(a1, a2, b2, part, n); this.tri(a1, b2, b1, part, n); } }
  }
  tube(pts, radii, sides, part) {
    const ring = pts.map((p, i) => { const d = unit(sub(pts[Math.min(i + 1, pts.length - 1)], pts[Math.max(i - 1, 0)])), u = unit(cross(d, Math.abs(d[1]) > .9 ? [1, 0, 0] : [0, 1, 0])), w = cross(d, u); return Array.from({ length: sides + 1 }, (_, k) => { const a = k / sides * TAU, n = add(u.map(v => v * Math.cos(a)), w, Math.sin(a)); return [add(p, n, radii[i]), n]; }); });
    const put = ([p, n]) => this.v.push(...p, part, ...n);
    for (let i = 0; i < pts.length - 1; i++) for (let k = 0; k < sides; k++) { const [a, b, c, d] = [ring[i][k], ring[i][k + 1], ring[i + 1][k + 1], ring[i + 1][k]]; [a, b, c, a, c, d].forEach(put); }
  }
  ball(c, r, part, rows = 5, cols = 8, rough = () => 1) {
    const at = (i, k) => { const a = i / rows * Math.PI, b = (k % cols) / cols * TAU, n = [Math.sin(a) * Math.cos(b), Math.cos(a), Math.sin(a) * Math.sin(b)], s = rough(n); return [n.map((v, j) => c[j] + v * r[j] * s), unit(n.map((v, j) => v / r[j]))]; }, put = ([p, n]) => this.v.push(...p, part, ...n);
    for (let i = 0; i < rows; i++) for (let k = 0; k < cols; k++) { const [a, b, e, d] = [at(i, k), at(i, k + 1), at(i + 1, k + 1), at(i + 1, k)]; if (i) [a, b, e].forEach(put); if (i < rows - 1) [a, e, d].forEach(put); }
  }
  /** A block round c, half as big as half says; top narrows its upper face, so [1, 0] is a pitched roof and [0, 0] a pyramid. */
  box(c, half, part, top = [1, 1]) {
    const at = (x, y, z) => [c[0] + x * half[0] * (y > 0 ? top[0] : 1), c[1] + y * half[1], c[2] + z * half[2] * (y > 0 ? top[1] : 1)], quad = (a, b, d, e) => { const same = (p, q) => Math.hypot(...sub(p, q)) < 1e-5; if (!same(a, b) && !same(b, d) && !same(a, d)) this.tri(a, b, d, part); if (!same(a, d) && !same(d, e) && !same(a, e)) this.tri(a, d, e, part); };
    for (const s of [-1, 1]) { quad(at(s, -1, -1), at(s, 1, -1), at(s, 1, 1), at(s, -1, 1)); quad(at(-1, -1, s), at(-1, 1, s), at(1, 1, s), at(1, -1, s)); quad(at(-1, s, -1), at(1, s, -1), at(1, s, 1), at(-1, s, 1)); }
  }
  get done() { return new Float32Array(this.v); }
}

export function tree(seed) {
  const k = new Kit(), r = dice(seed), tips = [];
  const grow = (p, d, len, w, n) => {
    const bend = unit([d[0] + (r() - .5) * .35, d[1] + .10, d[2] + (r() - .5) * .35]), m = add(p, d, len * .5), q = add(m, bend, len * .5); k.tube([p, m, q], [w, w * .86, w * .72], n > 3 ? 6 : 3, 0);
    if (n < 2) tips.push(q); if (!n) return; const kids = n > 3 ? 3 : 2, turn = r() * TAU;
    for (let i = 0; i < kids; i++) { const a = turn + i / kids * TAU + (r() - .5) * .8, open = .55 + r() * .45, u = unit(cross(bend, [.3, .2, 1])), v = cross(bend, u), side = add(u.map(x => x * Math.cos(a)), v, Math.sin(a)); grow(q, unit(add(bend.map(x => x * Math.cos(open)), side, Math.sin(open))), len * (.70 + r() * .16), w * .60, n - 1); }
  };
  grow([0, -.03, 0], unit([(r() - .5) * .2, 1, (r() - .5) * .2]), .25, .034, 5);
  const mid = tips.reduce((a, t) => add(a, t, 1 / tips.length), [0, 0, 0]);
  for (const t of tips) for (let i = 0; i < 15; i++) {
    const p = add(t, [(r() + r() - 1) * .092, (r() + r() - 1) * .066, (r() + r() - 1) * .092]), a = unit([r() - .5, (r() - .5) * .8, r() - .5]), b = unit(cross(a, [r() - .5, 1, r() - .5])), s = .011 + r() * .012, n = unit(add(sub(p, mid), [0, .16, 0]));
    const A = add(p, a, -s), B = add(p, b, s * .62), C = add(p, a, s), D = add(p, b, -s * .62); k.tri(A, B, C, 1, n); k.tri(A, C, D, 1, n);
  }
  return k.done;
}

function reeds() { const k = new Kit(), r = dice(3); for (const a of [0, TAU / 4]) k.blade([0, 0, 0], a, 1, .010, .05, 3, 0); k.tube([[.035, .80, .02], [.04, .86, .023], [.043, .92, .025]].map(p => [p[0] * .4, p[1], p[2] * .4]), [.005, .0085, .004], 6, 1); for (let i = 0; i < 3; i++) k.blade([0, 0, 0], i * 2.1 + r(), .72 + r() * .22, .026, .16 + r() * .2, 4, 2, .05); return k.done; }
function grass() { const k = new Kit(), r = dice(8); for (let i = 0; i < 8; i++) k.blade([(r() - .5) * .8, 0, (r() - .5) * .8], r() * TAU, .5 + r() * .6, .055, .2 + r() * .4, 2, 0, .1); return k.done; }
function stones() { const k = new Kit(), bump = n => 1 + .14 * Math.sin(n[0] * 3.1 + 1) * Math.cos(n[2] * 2.7) + .10 * Math.sin(n[1] * 5 + n[0] * 4); k.ball([0, .15, 0], [1, .62, .8], 0, 7, 11, bump); return k.done; }
function flowers() { const k = new Kit(); k.blade([0, 0, 0], 0, .98, .035, .02, 2, 0); k.blade([0, 0, 0], 2, .5, .07, .3, 2, 0); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU, d = [Math.sin(a), .35, Math.cos(a)], s = [Math.cos(a) * .055, 0, -Math.sin(a) * .055], c = [0, .95, 0], m = add(c, d, .085), e = add(c, d, .15); k.tri(c, add(m, s), e, 1, unit([d[0], 1.5, d[2]])); k.tri(c, e, add(m, s, -1), 1, unit([d[0], 1.5, d[2]])); } k.ball([0, .965, 0], [.035, .028, .035], 2, 3, 5); return k.done; }
function lilies() { const k = new Kit(), at = i => { const a = .16 + i / 11 * (TAU - .32); return [Math.sin(a), .02 + .015 * (i % 2), Math.cos(a)]; }; for (let i = 0; i < 11; i++) k.tri([0, .02, 0], at(i), at(i + 1), 0, [0, 1, 0]); for (const [n, up, len] of [[7, .5, .42], [5, 1.1, .34]]) for (let i = 0; i < n; i++) { const a = i / n * TAU + n, d = unit([Math.sin(a), up, Math.cos(a)]), s = [Math.cos(a) * .10, 0, -Math.sin(a) * .10], m = add([.1, .06, .1], d, len * .55), e = add([.1, .06, .1], d, len); k.tri([.1, .06, .1], add(m, s), e, 1, unit([d[0], 1, d[2]])); k.tri([.1, .06, .1], e, add(m, s, -1), 1, unit([d[0], 1, d[2]])); } return k.done; }
function herons() {
  const k = new Kit(); for (const x of [-.025, .03]) k.tube([[x, -.25, x], [x, .22, x * .5 - .015], [x * .8, .50, 0]], [.006, .008, .012], 4, 1);
  k.ball([0, .575, -.02], [.062, .078, .175], 0, 7, 10); k.blade([0, .56, -.14], Math.PI, .02, .07, 7, 2, 0);
  k.tube([[0, .60, .10], [0, .67, .175], [0, .75, .165], [0, .83, .115], [0, .91, .115], [0, .965, .15]], [.040, .030, .021, .017, .016, .018], 7, 2); k.ball([0, .972, .165], [.020, .021, .036], 2, 5, 7);
  k.tube([[0, .972, .19], [0, .962, .25], [0, .95, .33]], [.011, .007, .001], 5, 1); k.tube([[0, .988, .16], [0, .985, .11], [0, .965, .06]], [.009, .005, .001], 4, 3); return k.done;
}
function birds() { const k = new Kit(); k.ball([0, 0, 0], [.07, .07, .24], 0, 4, 6); k.tri([-.05, 0, -.18], [.05, 0, -.18], [.09, 0, -.42], 0, [0, 1, 0]); k.tri([-.05, 0, -.18], [.09, 0, -.42], [-.09, 0, -.42], 0, [0, 1, 0]); for (const s of [-1, 1]) { k.tri([0, 0, .13], [0, 0, -.12], [s * .55, 0, .10], 1, [0, 1, 0]); k.tri([0, 0, -.12], [s * .5, 0, -.10], [s * .55, 0, .10], 1, [0, 1, 0]); k.tri([s * .5, 0, -.10], [s * 1.1, 0, -.14], [s * .55, 0, .10], 1, [0, 1, 0]); } return k.done; }
const quad = new Float32Array([[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]].flatMap(([x, y]) => [x, y, 0, 0, 0, 0, 1]));

export const SHAPES = { reeds: [reeds()], grass: [grass()], trees: [tree(12), tree(40), tree(77)], stones: [stones()], flowers: [flowers()], lilies: [lilies()], herons: [herons()], birds: [birds()], fireflies: [quad] };
