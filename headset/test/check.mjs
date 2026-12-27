// The arithmetic, with no browser. node headset/test/check.mjs
import assert from 'node:assert/strict'; import { decode, Remote } from '../js/remote.js'; import { heights, crest } from '../js/land.js';

// remote: put each bit where the two published layouts agree it goes, counting from the packet's first bit
const packet = bits => { const d = new DataView(new ArrayBuffer(20)); for (const [at, n, v] of bits) for (let i = 0; i < n; i++) if (v >> (n - 1 - i) & 1) { const b = at + i; d.setUint8(b >> 3, d.getUint8(b >> 3) | 128 >> (b & 7)); } return d; };
const s = decode(packet([[131, 8, 200], [139, 8, 51]])); assert.equal(Math.round(s.x * 255), 200); assert.equal(Math.round(s.y * 255), 51); assert.ok(s.touch && !s.click && !s.home && !s.app && !s.up && !s.down);
for (const [k, mask] of [['click', 1], ['home', 2], ['app', 4], ['down', 8], ['up', 16]]) { const d = packet([]); d.setUint8(18, mask); const r = decode(d); for (const j of ['click', 'home', 'app', 'down', 'up']) assert.equal(r[j], j === k); assert.ok(!r.touch); }
const moving = new DataView(Uint8Array.from({ length: 20 }, (_, i) => i < 16 ? 255 : 0).buffer); assert.ok(!decode(moving).touch && !decode(moving).click, 'the motion numbers never look like a touch');

// a remote that drops out mid-press lets go of the button and the pad
{ const r = new Remote(), log = []; for (const t of ['button', 'lift']) r.addEventListener(t, e => log.push(t + (e.detail ? e.detail.key + e.detail.on : ''))); r.take(decode(packet([[131, 8, 90], [139, 8, 90], [151, 1, 1]]))); r.release(); assert.deepEqual(log, ['buttonclicktrue', 'buttonclickfalse', 'lift']); }

// land: the ridges join up behind you, and nothing grows on a house
for (const i of [0, 1, 2]) assert.ok(Math.abs(crest(i, Math.PI) - crest(i, -Math.PI)) < 1e-9);
const N = 4096, H = heights(N, [{ az: 0, w: .19, ridge: 0 }]); for (let i = 0; i < N; i++) { const a = (i + .5) / N * 2 * Math.PI - Math.PI; if (Math.abs(a) < .2) assert.ok(H[i * 4] - crest(0, a) < 1e-6, 'a tree is in front of the house'); }
console.log('all passed');
