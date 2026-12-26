// Does a statue do what the body does? Run: node chorus/test/body.mjs
import { readFileSync } from 'node:fs'; import { gunzipSync } from 'node:zlib'; import { fileURLToPath } from 'node:url';
import { rig, solve, apply, at, SIZE, LIFT, mirror, swing, turn, frame, Seer } from '../js/body.js'; import { dance, pose } from '../js/dance.js'; import { Memory, Loop, holdBeat, recall } from '../js/memory.js';
let bad = 0, n = 0; const ok = (c, m) => { n++; if (!c) { bad++; console.log('  FAIL', m); } }; const here = fileURLToPath(new URL('../cast/', import.meta.url));
const head = (f) => { const b = gunzipSync(readFileSync(here + f + '.bin.gz')), h = b.readUInt32LE(0); return JSON.parse(b.subarray(4, 4 + h)); };
const unit = (a) => { const l = Math.hypot(...a); return a.map((x) => x / l); }, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], J = (s, k) => [s[at[k]], s[at[k] + 1], s[at[k] + 2]], sub = (a, b) => a.map((x, i) => x - b[i]), ang = (a, b) => Math.acos(Math.min(1, dot(unit(a), unit(b)))) * 57.3;
const casts = { zeus: {}, venus: { skirt: .86 }, nike: { skirt: .86 }, spear: { plinth: true } };
for (const [name, o] of Object.entries(casts)) {
  let c; try { c = head(name); } catch { console.log('no cast for', name); bad++; continue; } const g = rig(c), R = c.joints; let worst = 0, low = 9, drift = 0, gap = 0, jump = 0, prev = null;
  for (let b = 0; b < 192; b += 1 / 16) {
    const s = dance(b), m = solve(g, s, o), P = (k, j) => apply(m, k, R[j]);
    for (const [S, i, l] of [['L', 4, 10], ['R', 7, 13]]) { // limbs point where yours point
      worst = Math.max(worst, ang(sub(P(i, 'el' + S), P(i, 'sh' + S)), sub(J(s, 'el' + S), J(s, 'sh' + S))), ang(sub(P(i + 1, 'wr' + S), P(i + 1, 'el' + S)), sub(J(s, 'wr' + S), J(s, 'el' + S)))); if (!o.skirt) worst = Math.max(worst, ang(sub(P(l, 'kn' + S), P(l, 'hip' + S)), sub(J(s, 'kn' + S), J(s, 'hip' + S))));
      for (const [a, z, j] of [[i, i + 1, 'el'], [i + 1, i + 2, 'wr'], [l, l + 1, 'kn'], [l + 1, l + 2, 'an']]) gap = Math.max(gap, Math.hypot(...sub(P(a, j + S), P(z, j + S)))); // and stay joined
    }
    const f = Math.min(P(12, 'toL')[1] - R.toL[1], P(15, 'toR')[1] - R.toR[1], P(12, 'anL')[1] - R.anL[1], P(15, 'anR')[1] - R.anR[1]); low = Math.min(low, f); drift = Math.max(drift, Math.abs(f)); if (prev) { // no bone may turn much faster than the body that drives it
      const lim = (z) => [sub(J(z, 'shL'), J(z, 'shR')), sub(J(z, 'hipL'), J(z, 'hipR')), ...['L', 'R'].flatMap((S) => [['sh', 'el'], ['el', 'wr'], ['hip', 'kn'], ['kn', 'an'], ['hip', 'sh']].map(([a, b]) => sub(J(z, b + S), J(z, a + S))))], A = lim(prev.s), Z = lim(s), you = Math.max(...A.map((v, i) => ang(v, Z[i]))); let it = 0; for (let k = 0; k < 16; k++) { let tr = 0; for (let r = 0; r < 3; r++) for (let q = 0; q < 3; q++) tr += m[k * 12 + r * 4 + q] * prev.m[k * 12 + r * 4 + q]; it = Math.max(it, Math.acos(Math.max(-1, Math.min(1, (tr - 1) / 2))) * 57.3); } jump = Math.max(jump, it / (you + 4)); } prev = { m, s };
  }
  ok(worst < .5, `${name}: a limb points ${worst.toFixed(1)} degrees off`); ok(gap < 1e-4, `${name}: a joint comes apart by ${gap}`); ok(drift < 1e-4, `${name}: feet leave the floor by ${drift}`); ok(jump < 2.2, `${name}: a bone turns ${jump.toFixed(1)} times as fast as you do`);
  { const m = solve(g, pose('stand', -.86), o), lean = (b) => Math.acos(m[b * 12 + 5]) * 57.3; ok(lean(0) < 8 && lean(2) < 10, `${name}: stands straight when you do, or hips lean ${lean(0).toFixed(0)} and chest ${lean(2).toFixed(0)}`); } // a statue made standing, asked to stand, barely moves
  const s = pose('open'); s[LIFT] = .4; const m = solve(g, s, o); ok(apply(m, 0, R.root)[1] > apply(solve(g, pose('open'), o), 0, R.root)[1] + .2, `${name}: a jump leaves the ground`); console.log(name, 'worst limb', worst.toFixed(2), 'deg, fastest turn against yours', jump.toFixed(2));
}
{ // turning all the way round, and arms straight up, never flip a sleeve inside out
  const g = rig(head('zeus')); let prev, big = 0; for (let a = -170; a <= 170; a += 2) { const s = pose('stand'), t = a / 57.3; if (Math.cos(t) < -.2) continue; for (const [S, k] of [['L', 1], ['R', -1]]) { const sh = J(s, 'sh' + S), u = [Math.cos(t) * k * .98, Math.sin(t) * .98, .2]; for (const [j, d] of [['el', .29], ['wr', .55], ['tip', .69]]) for (let i = 0; i < 3; i++) s[at[j + S] + i] = sh[i] + u[i] * d; } const m = solve(g, s); if (prev) for (let i = 48; i < 60; i++) if (i % 4 < 3) big = Math.max(big, Math.abs(m[i] - prev[i])); prev = m; } ok(big < .12, `an arm swept from hip to overhead jumps by ${big}`);
}
{ const s = dance(5.3), z = mirror(mirror(s)); ok(s.every((x, i) => Math.abs(x - z[i]) < 1e-6), 'mirrored twice is you again'); ok(Math.abs(mirror(s)[at.wrL] + s[at.wrR]) < 1e-6, 'your left becomes their right'); }
{ const a = unit([1, 2, -.5]), b = unit([-.3, .1, 1]), c = turn(swing(a, b), a); ok(Math.hypot(...sub(c, b)) < 1e-6, 'a swing lands'); const q = frame([0, 0, 1], [0, 1, 0]), x = turn(q, [1, 0, 0]); ok(Math.hypot(...sub(x, [0, 0, 1])) < 1e-6, 'a frame points its x'); }
{ // memory: lag, hold, loop
  const clock = { time: (b) => b * .5, beat: (t) => t / .5 }, mem = new Memory(40, 60), f = (t) => { const s = new Float32Array(SIZE); s[0] = Math.sin(t * Math.PI); s[1] = t; return s; }; for (let i = 0; i < 1200; i++) mem.put(i / 60, f(i / 60)); const now = 19, beat = 38;
  ok(Math.abs(recall({ mem, clock, beat, now, lag: 1 })[1] - 18.5) < 1e-3, 'one beat late is one beat late'); ok(Math.abs(recall({ mem, clock, beat, now })[1] - 19) < 1e-3, 'no lag is now');
  const held = [38.5, 38.7, 38.99].map((b) => recall({ mem, clock, beat: b, now, hold: 1 })[1]); ok(held.every((x) => Math.abs(x - 19) < 1e-3), 'held still between beats, at where you were on the beat ' + held); ok(holdBeat(4.05, 1) > 3 && holdBeat(4.05, 1) < 4, 'and moving just after it'); for (let b = 5; b < 9; b += .01) ok(holdBeat(b, .5) <= b + 1e-9, 'never asks for the future');
  const L = new Loop(mem, 38.2, 4, clock); let worst = 0, p; for (let b = 38; b < 50; b += 1 / 64) { const s = L.at(b); if (p != null) worst = Math.max(worst, Math.abs(s[0] - p)); p = s[0]; } ok(worst < .06, 'the loop closes without a jump: ' + worst); ok(Math.abs(L.at(40)[0] - L.at(44)[0]) < 1e-6, 'and repeats'); ok(Math.abs(L.at(39.5)[0] - f(17.75)[0]) < .02 , 'a loop started on the beat stays on it');
}
{ // the camera: someone behind a table has no legs, and gets the groove's
  const lm = (f) => Array.from({ length: 33 }, (_, i) => f(i)), base = { 11: [.18, -.48], 12: [-.18, -.48], 23: [.1, 0], 24: [-.1, 0], 25: [.1, .4], 26: [-.1, .4], 27: [.1, .8], 28: [-.1, .8] }, w = lm((i) => ({ x: base[i]?.[0] ?? 0, y: base[i]?.[1] ?? -.6, z: 0 }));
  const see = new Seer(), see2 = new Seer(), pic = (vis, dy = 0) => lm((i) => ({ x: .5 + (base[i]?.[0] ?? 0) * .4, y: .5 + (base[i]?.[1] ?? -.6) * .4 + dy, visibility: i >= 25 && i <= 32 ? vis : .99 })); let a, b; for (let i = 0; i < 90; i++) { a = see.read(i / 30, w, pic(.99), 4 / 3, pose('stompL')); b = see2.read(i / 30, w, pic(.05), 4 / 3, pose('stompL')); }
  ok(Math.abs(a[at.knL + 1] + .4) < .02, 'seen legs are your legs'); ok(b[at.knL + 1] > -.3, 'unseen legs take the groove'); ok(a[LIFT] < .01, 'standing is standing'); let top = 0; for (let i = 90; i < 105; i++) top = Math.max(top, see.read(i / 30, w, pic(.99, -.12), 4 / 3, pose('stand'))[LIFT]); ok(top > .15, 'a jump is seen ' + top);
}
console.log(bad ? `${bad} of ${n} failed` : `all ${n} pass`); process.exit(bad ? 1 : 0);
