// Reads a body and names what it did. No drawing, no camera, no clock of its own: feed it joints and times.
// Joints arrive as eleven [x, y, seen] triples in picture units (0..1), and nine [x, y, z] in metres, in this order:
export const JOINTS = [0, 11, 12, 13, 14, 15, 16, 23, 24, 25, 26]; // nose, shoulders, elbows, wrists, hips, knees (left first)
export const WORLD = [0, 11, 12, 13, 14, 15, 16, 23, 24];
export const MOVES = {
  leanL: 'Lean left', leanR: 'Lean right', block: 'Block', parry: 'Parry', up: 'Strike up', down: 'Strike down', squat: 'Squat', jump: 'Stand up fast', shout: 'Shout',
};
// Distances are in torsos (shoulders to hips, standing), so the numbers hold for any body at any distance.
export const T = { lean: 9.5, leanOff: 5, reach: .5, crossTo: -.08, outTo: .98, strike: .75, vStrike: 2.2, vArm: 1.5, squat: .3, stand: .16, gap: .55, open: .28 };
const t0 = (a) => a[0].t, mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, Math.min(a[2], b[2])];

export class Reader {
  constructor(aspect = 4 / 3) { this.aspect = aspect; this.reset(); }
  reset() { this.base = null; this.still = []; this.log = []; this.held = { lean: 0, squat: false }; this.last = {}; this.f = null; this.first = null; }
  // where every joint is, from the player's own side: left is left, up is negative, one torso is 1
  measure(t, p, w) {
    let P = p.map(([x, y, v]) => [(1 - x) * this.aspect, y, v]); if (P[1][0] > P[2][0]) { const o = [0, 2, 1, 4, 3, 6, 5, 8, 7, 10, 9]; P = o.map((i) => P[i]); w = w && o.slice(0, 9).map((i) => w[i]); } // you face the camera: a body seen "from behind" is a misreading
    const s = mid(P[1], P[2]), h = mid(P[7], P[8]), S = this.base?.torso || Math.hypot(s[0] - h[0], s[1] - h[1]) || .3;
    const f = { t, s, h, S, tilt: Math.atan2(P[0][0] - h[0], h[1] - P[0][1]) * 57.3, sy: s[1], hy: h[1], L: [(P[5][0] - s[0]) / S, (P[5][1] - s[1]) / S, P[5][2]], R: [(P[6][0] - s[0]) / S, (P[6][1] - s[1]) / S, P[6][2]], Le: [(P[3][0] - s[0]) / S, (P[3][1] - s[1]) / S], Re: [(P[4][0] - s[0]) / S, (P[4][1] - s[1]) / S], wide: Math.hypot(P[1][0] - P[2][0], P[1][1] - P[2][1]) / S, nose: (P[0][1] - s[1]) / S, hips: Math.min(P[7][2], P[8][2]), arms: Math.min(P[5][2], P[6][2]), P };
    if (w) { const zs = (w[1][2] + w[2][2]) / 2, zh = (w[7][2] + w[8][2]) / 2; f.zs = zs - zh; f.ze = (w[3][2] + w[4][2]) / 2 - zs; f.zw = (w[5][2] + w[6][2]) / 2 - zs; f.zn = w[0][2] - zs; }
    const q = this.f; if (q && t - q.t < .25) { const k = 1 - Math.exp(-(t - q.t) / .035); for (const n of ['tilt', 'sy', 'hy', 'wide', 'nose', 'zs', 'ze', 'zw', 'zn']) if (f[n] != null && q[n] != null) f[n] = q[n] + (f[n] - q[n]) * k; for (const n of ['L', 'R', 'Le', 'Re']) for (const i of [0, 1]) f[n][i] = q[n][i] + (f[n][i] - q[n][i]) * k; }
    if (this.base) { f.drop = (f.sy - this.base.sy) / S; f.hdrop = (f.hy - this.base.hy) / S; }
    return f;
  }
  // stand still for a second: this is what you look like at rest
  settle(f) {
    this.still.push(f); this.still = this.still.filter((q) => f.t - q.t < 1.1); const a = this.still; if (a.length < 4 || f.t - a[0].t < .75) return 0;
    this.first ??= t0(a); const span = (k) => { const v = a.map(k).sort((x, y) => x - y), n = Math.floor(v.length * .1); return v[v.length - 1 - n] - v[n]; }, arms = f.t - this.first < 3 ? .4 : 9, torso = a.map((q) => Math.hypot(q.s[0] - q.h[0], q.s[1] - q.h[1])).sort((x, y) => x - y)[a.length >> 1];
    if (span((q) => q.s[0]) > torso * .16 || span((q) => q.s[1]) > torso * .12 || span((q) => q.L[1]) > arms || span((q) => q.R[1]) > arms) return 0;
    const av = (k) => a.reduce((n, q) => n + k(q), 0) / a.length; this.base = { torso, sy: av((q) => q.s[1]), hy: av((q) => q.h[1]), x: av((q) => q.s[0]), wide: av((q) => q.wide * q.S) / torso, tilt: av((q) => q.tilt), zs: av((q) => q.zs || 0), ze: av((q) => q.ze || 0), zw: av((q) => q.zw || 0), zn: av((q) => q.zn || 0), nose: av((q) => q.nose * q.S) / torso, span: Math.min(1.05, av((q) => (q.R[0] - q.L[0]) * q.S) / torso) }; // capped: someone may stand still with their arms already out
    this.f = null; this.log = []; return 1;
  }
  feed(t, p, w) {
    if (!p) { this.f = null; this.log = []; return []; }
    const f = this.measure(t, p, w); this.f = f; if (!this.base) { this.settle(f); return []; }
    const L = this.log; L.push(f); while (L.length && t - L[0].t > .75) L.shift(); const out = []; const H = this.held;
    const say = (move, side, hold = T.gap, v = 0, reach = 0) => { if (t - (this.last[move] ?? -9) < hold) return false; this.last[move] = t; out.push({ t, move, side, v, reach }); return true; };
    const ago = (s) => { let q = L[0]; for (const x of L) { if (x === f) break; q = x; if (t - x.t <= s) break; } return q; }, a = ago(.14), dt = Math.max(.03, t - a.t);
    // lean: the angle from hips to nose. The torso line alone reads far too shallow
    const tilt = f.tilt - this.base.tilt; if (!H.lean && Math.abs(tilt) > T.lean) { H.lean = Math.sign(tilt); say(H.lean < 0 ? 'leanL' : 'leanR'); } else if (H.lean && tilt * H.lean < T.leanOff) H.lean = 0;
    // squat and stand: shoulders and hips both drop
    const low = Math.min(f.drop, f.hdrop + .12); if (!H.squat && low > T.squat && f.hdrop > .12) { H.squat = true; H.low = low; say('squat'); } else if (H.squat) { H.low = Math.max(H.low, low); if (low < Math.min(T.stand, H.low * .5)) { H.squat = false; say('jump'); } }
    // both hands together, a long way, fast
    const vy = [(f.L[1] - a.L[1]) / dt, (f.R[1] - a.R[1]) / dt], ys = (k) => [Math.min(...L.map((q) => q[k][1])), Math.max(...L.map((q) => q[k][1]))], yL = ys('L'), yR = ys('R'); let both = false;
    if (vy[0] < -T.vStrike && vy[1] < -T.vStrike && yL[1] - f.L[1] > T.strike && yR[1] - f.R[1] > T.strike && f.L[1] < -.05 && f.R[1] < -.05) { both = true; say('up', '', .9, -(vy[0] + vy[1]) / 2, yL[1] - f.L[1]); }
    if (vy[0] > T.vStrike && vy[1] > T.vStrike && f.L[1] - yL[0] > T.strike && f.R[1] - yR[0] > T.strike && yL[0] < -.1 && yR[0] < -.1 && f.L[1] > .25) { both = true; say('down', '', .9, (vy[0] + vy[1]) / 2, f.L[1] - yL[0]); }
    // one arm: in across the body, or out past the shoulder. A wind-up can read as the opposite move, and both are reported
    if (!both) for (const [k, s] of [['L', -1], ['R', 1]]) { const x = f[k][0] * s, y = f[k][1], v = (f[k][0] - a[k][0]) * s / dt, xs = L.filter((q) => t - q.t < .5).map((q) => q[k][0] * s), o = k === 'L' ? 'R' : 'L', ov = Math.hypot(f[o][0] - a[o][0], f[o][1] - a[o][1]) / dt; if (y > .95 || y < -.6 || H.squat) continue;
      if (v < -T.vArm && x < T.crossTo && Math.max(...xs) - x > T.reach) say('block', k === 'L' ? 'right' : 'left', T.gap, -v, Math.max(...xs) - x);
      if (v > T.vArm && x > T.outTo && x - Math.min(...xs) > T.reach && ov < 2.6) say('parry', k === 'L' ? 'left' : 'right', T.gap, v, x - Math.min(...xs)); }
    // the shout, by body alone
    const sh = this.shout(f, L, t); f.sh = sh; if (sh.go && !H.lean) say('shout', '', .9);
    return out;
  }
  // A flat camera barely sees a chest or hips come forward, so the shout is both arms thrown back: elbows out,
  // fists clear of the body on either side, anywhere from the ribs to just under the shoulders, knees bent or not.
  shout(f, L) {
    const l = -f.L[0], r = f.R[0], open = l + r - this.base.span, was = Math.min(...L.map((q) => q.R[0] - q.L[0]));
    return { open, go: open > T.open && l + r - was > T.open && l > .5 && r > .5 && Math.abs(f.L[1] - f.R[1]) < .4 && Math.min(f.L[1], f.R[1]) > .05 && Math.max(f.L[1], f.R[1]) < .95 && f.drop < .5 };
  }
}
