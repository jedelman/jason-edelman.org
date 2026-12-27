// A thick black figure that shows the moves, and draws you the same way. Units are torsos; left is your left, as in a mirror.
const ss = (k) => { k = Math.min(1, Math.max(0, k)); return k * k * (3 - 2 * k); }, mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
const HANG = [.5, 1.2], GUARD = [.2, .5], still = () => ({ lean: 0, down: 0, up: 0, arch: 0, wide: 0, L: HANG, R: HANG });
const there = (t, inn, stay, out) => ss((t + inn) / inn) * (1 - ss((t - stay) / out)); // 0 → 1 as t reaches 0, back to 0 after
// the pose t seconds from the moment the move lands. Hands are [outward from the middle, down from the shoulders]
export function act(move, side, t) {
  const p = still(), arm = (k, path) => { p[k] = path; };
  if (move === 'leanL' || move === 'leanR') p.lean = (move === 'leanL' ? -1 : 1) * 24 * there(t, .5, .35, .5);
  if (move === 'block') { const k = side === 'left' ? 'R' : 'L'; arm(k, t < -.3 ? mix(HANG, [.95, .3], ss((t + .75) / .4)) : mix(mix([.95, .3], [-.55, .25], ss((t + .3) / .34)), HANG, ss((t - .4) / .5))); }
  if (move === 'parry') { const k = side === 'left' ? 'L' : 'R'; arm(k, t < -.3 ? mix(HANG, [-.1, .3], ss((t + .75) / .4)) : mix(mix([-.1, .3], [1.45, .05], ss((t + .3) / .34)), HANG, ss((t - .4) / .5))); }
  if (move === 'up') { p.L = p.R = mix(mix(HANG, [.32, -1.0], ss((t + .36) / .4)), HANG, ss((t - .4) / .6)); p.down = .12 * there(t + .35, .3, 0, .3); }
  if (move === 'down') { p.L = p.R = t < -.36 ? mix(HANG, [.3, -1.0], ss((t + 1) / .5)) : mix(mix([.3, -1.0], [.3, .95], ss((t + .3) / .32)), HANG, ss((t - .4) / .5)); p.down = .22 * there(t, .25, .2, .4); }
  if (move === 'squat') { p.down = .62 * there(t, .45, 1.1, .35); p.L = p.R = mix(HANG, GUARD, there(t, .45, 1.1, .35)); }
  if (move === 'jump') { const c = 1 - ss((t + .1) / .3); p.down = .62 * c; p.up = .3 * Math.max(0, Math.sin(Math.min(1, Math.max(0, (t + .02) / .5)) * Math.PI)); p.L = p.R = mix(HANG, GUARD, c); }
  if (move === 'shout') { const k = there(t, .3, .4, .5); p.arch = k; p.down = .3 * k; p.wide = k; p.L = p.R = mix(HANG, [.98, .2], k); }
  return p;
}
export function joints(p) { // parameters → points, hips at 0,0
  const a = p.lean / 57.3, y = p.down - p.up, hip = [0, y], sh = [Math.sin(a), y - Math.cos(a) * (1 - p.arch * .06)], out = { hip, sh, head: [sh[0] + Math.sin(a) * .5, sh[1] - Math.cos(a) * .5 + p.arch * .08], arch: p.arch };
  for (const [k, s] of [['L', -1], ['R', 1]]) { const S = [sh[0] + s * .36 * Math.cos(a), sh[1] + s * .36 * Math.sin(a) + .04], H = [sh[0] + s * p[k][0], sh[1] + p[k][1]], d = Math.hypot(H[0] - S[0], H[1] - S[1]), n = .62, h = Math.sqrt(Math.max(0, n * n - d * d / 4)), m = [(S[0] + H[0]) / 2, (S[1] + H[1]) / 2], u = [(H[1] - S[1]) / (d || 1), -(H[0] - S[0]) / (d || 1)], sg = (u[0] * s * (1 - .8 * p.arch) + u[1] * (.6 + p.arch)) > 0 ? 1 : -1; out[k] = [S, [m[0] + u[0] * h * sg, m[1] + u[1] * h * sg], H];
    const F = [s * (.3 + .32 * p.wide), 1.55 - p.up], K0 = [s * .18, y], dl = Math.hypot(F[0] - K0[0], F[1] - K0[1]), hl = Math.sqrt(Math.max(0, .8 * .8 - dl * dl / 4)); out[k + 'g'] = [K0, [(F[0] + K0[0]) / 2 + s * hl, (F[1] + K0[1]) / 2], F]; }
  return out;
}
export function draw(c, j, x, y, z, ink = '#111', w = .26) { // z: pixels to a torso
  const q = (a) => [x + a[0] * z, y + a[1] * z], line = (pts, lw) => { c.lineWidth = lw * z; c.beginPath(); pts.map(q).forEach((a, i) => (i ? c.lineTo(...a) : c.moveTo(...a))); c.stroke(); };
  c.strokeStyle = c.fillStyle = ink; c.lineCap = c.lineJoin = 'round'; if (j.Lg) for (const k of ['Lg', 'Rg']) if (j[k]) line(j[k], w); c.beginPath(); for (const a of [j.L[0], j.R[0], [j.hip[0] + .2, j.hip[1]], [j.hip[0] - .2, j.hip[1]]].map(q)) c.lineTo(...a); c.closePath(); c.lineWidth = w * z * .9; c.stroke(); c.fill();
  for (const k of ['L', 'R']) { const [a, b, h] = j[k], g = [a[0] + (b[0] - a[0]) * .3, a[1] + (b[1] - a[1]) * .3]; c.strokeStyle = ink === '#111' ? '#ececec' : '#111'; line([g, b, h], w * 1.35); c.strokeStyle = ink; line(j[k], w * .82); } c.beginPath(); c.arc(...q(j.head), z * .25, 0, 7); c.fill();
}
const RED = '#c8141c';
export function show(c, move, side, t, x, y, z, ink) { // the figure, with the path of the move in red
  const n = 12, trail = (k) => { c.strokeStyle = RED; c.lineCap = 'round'; for (let i = 1; i <= n; i++) { const a = joints(act(move, side, t - .42 * (1 - (i - 1) / n)))[k][2], b = joints(act(move, side, t - .42 * (1 - i / n)))[k][2]; if (Math.hypot(a[0] - b[0], a[1] - b[1]) < .02) continue; c.lineWidth = z * .3 * (i / n); c.beginPath(); c.moveTo(x + a[0] * z, y + a[1] * z); c.lineTo(x + b[0] * z, y + b[1] * z); c.stroke(); } };
  const j = joints(act(move, side, t)); const strike = move === 'up' || move === 'down', sweep = move === 'block' || move === 'parry'; if (sweep) trail(side === 'left' ? (move === 'block' ? 'R' : 'L') : move === 'block' ? 'L' : 'R'); if (strike) { const h = [(j.L[2][0] + j.R[2][0]) / 2, (j.L[2][1] + j.R[2][1]) / 2], d = move === 'up' ? -1 : 1; c.strokeStyle = ink; c.lineWidth = z * .16; c.lineCap = 'butt'; c.beginPath(); c.moveTo(x + h[0] * z, y + h[1] * z); c.lineTo(x + h[0] * z, y + (h[1] + d * .95) * z); c.stroke(); c.beginPath(); c.moveTo(x + (h[0] - .24) * z, y + (h[1] + d * .12) * z); c.lineTo(x + (h[0] + .24) * z, y + (h[1] + d * .12) * z); c.stroke(); } draw(c, j, x, y, z, ink); c.strokeStyle = RED; c.lineWidth = z * .11; c.lineCap = 'round';
  if (move === 'shout' && j.arch > .3) for (let i = 0; i < 9; i++) { const a = -Math.PI * (i / 8), r0 = .42, r1 = .42 + .34 * j.arch * (i % 2 ? 1 : .7), h = j.head; c.beginPath(); c.moveTo(x + (h[0] + Math.cos(a) * r0) * z, y + (h[1] + Math.sin(a) * r0) * z); c.lineTo(x + (h[0] + Math.cos(a) * r1) * z, y + (h[1] + Math.sin(a) * r1) * z); c.stroke(); }
  const arrow = (ax, ay, bx, by) => { const a = Math.atan2(by - ay, bx - ax); c.beginPath(); c.moveTo(x + ax * z, y + ay * z); c.lineTo(x + bx * z, y + by * z); for (const s of [-.6, .6]) { c.moveTo(x + bx * z, y + by * z); c.lineTo(x + (bx - Math.cos(a + s) * .26) * z, y + (by - Math.sin(a + s) * .26) * z); } c.stroke(); };
  if (move === 'leanL') arrow(.5, -1.75, -.3, -1.75); if (move === 'leanR') arrow(-.5, -1.75, .3, -1.75); if (sweep) { const k = side === 'left' ? -1 : 1, d = move === 'block' ? -k : k, x0 = move === 'block' ? (k < 0 ? 1.05 : -1.05) : 0; if (move === 'block') arrow(-d * .75, .62, d * .75, .62); else arrow(k * .35, .62, k * 1.55, .62); } if (move === 'up') for (const s of [-1.15, 1.15]) arrow(s, .35, s, -1.25); if (move === 'down') for (const s of [-1.15, 1.15]) arrow(s, -1.35, s, .3); if (move === 'squat') arrow(1.05, -.9, 1.05, -.1); if (move === 'jump') arrow(1.05, .3, 1.05, -.7);
}
export function you(f) { // the reader's joints, as the same figure
  const S = f.S, o = f.h, q = (p) => [(p[0] - o[0]) / S, (p[1] - o[1]) / S], P = f.P, nose = q(P[0]), sh = q(f.s); return { hip: [0, 0], sh, head: [nose[0], nose[1] - .05], L: [q(P[1]), q(P[3]), q(P[5])], R: [q(P[2]), q(P[4]), q(P[6])], Lg: P[9][2] > .5 ? [q(P[7]), q(P[9])] : null, Rg: P[10][2] > .5 ? [q(P[8]), q(P[10])] : null, arch: 0 };
}
