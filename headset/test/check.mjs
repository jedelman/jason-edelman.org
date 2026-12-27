// The arithmetic, with no browser. node headset/test/check.mjs
import assert from 'node:assert/strict'; import { decode } from '../js/remote.js'; import { fromAngles, spin, mul, turn, Head } from '../js/head.js'; import { heights, crest } from '../js/land.js';
const near = (a, b, t) => a.forEach((v, i) => assert.ok(Math.abs(v - b[i]) < 1e-6, `${t}: ${a.map(x => x.toFixed(3))} is not ${b}`));

// remote: put each bit where the two published layouts agree it goes, counting from the packet's first bit
const packet = bits => { const d = new DataView(new ArrayBuffer(20)); for (const [at, n, v] of bits) for (let i = 0; i < n; i++) if (v >> (n - 1 - i) & 1) { const b = at + i; d.setUint8(b >> 3, d.getUint8(b >> 3) | 128 >> (b & 7)); } return d; };
let s = decode(packet([[131, 8, 200], [139, 8, 51]])); assert.equal(Math.round(s.x * 255), 200); assert.equal(Math.round(s.y * 255), 51); assert.ok(s.touch && !s.click && !s.home && !s.app && !s.up && !s.down);
for (const [k, mask] of [['click', 1], ['home', 2], ['app', 4], ['down', 8], ['up', 16]]) { const d = packet([]); d.setUint8(18, mask); const r = decode(d); for (const j of ['click', 'home', 'app', 'down', 'up']) assert.equal(r[j], j === k); assert.ok(!r.touch); }
const moving = new DataView(Uint8Array.from({ length: 20 }, (_, i) => i < 16 ? 255 : 0).buffer); assert.ok(!decode(moving).touch && !decode(moving).click, "the motion numbers never look like a touch");

// head: held upright and facing north, the camera looks ahead with up up, whichever way the phone is turned
for (const [n, a] of [['upright', [0, 90, 0, 0]], ['on its left side', [90, 0, -90, 90]], ['on its right side', [-90, 0, 90, 270]]]) { const q = fromAngles(...a); near(spin(q, [0, 0, -1]), [0, 0, -1], `${n}, ahead`); near(spin(q, [0, 1, 0]), [0, 1, 0], `${n}, up`); }
const h = new Head(); h.q = mul(turn(0, 1, 0, -.7), turn(1, 0, 0, .3)); h.center(); const f = spin(h.now(), [0, 0, -1]); assert.ok(Math.abs(f[0]) < 1e-9 && f[2] < 0, 'centering puts ahead in front'); assert.ok(Math.abs(Math.asin(f[1]) - .3) < 1e-9, 'and keeps the tilt');
{ const h = new Head(), q = mul(turn(0, 1, 0, .4), turn(0, 0, 1, Math.PI / 2)); let t = 1000; const real = performance.now; performance.now = () => t; h.armed = true; for (let i = 0; i < 90; i++) { t += 16; h.take(q); } performance.now = real; assert.ok(h.settled); near(spin(h.q, [0, 1, 0]), [0, 1, 0], 'a quarter-turn mistake is undone'); }

// land: the ridges join up behind you, and nothing grows on a house
for (const i of [0, 1, 2]) assert.ok(Math.abs(crest(i, Math.PI) - crest(i, -Math.PI)) < 1e-9);
const N = 4096, H = heights(N, [{ az: 0, w: .19, ridge: 0 }]); for (let i = 0; i < N; i++) { const a = (i + .5) / N * 2 * Math.PI - Math.PI; if (Math.abs(a) < .2) assert.ok(H[i * 4] - crest(0, a) < 1e-6, 'a tree is in front of the house'); }
console.log('all passed');
