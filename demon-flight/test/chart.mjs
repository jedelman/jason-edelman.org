// node demon-flight/test/chart.mjs: can a body do what the chart asks, does the judge judge, and is each shape within reach?
import assert from 'node:assert/strict'; import { PIECES, bar, cues, LESSONS } from '../js/chart.js'; import { Judge, Memory, Shape, SHAPES, superfluous } from '../js/play.js';
const pieces = ['run', 'towards', 'night', 'flight', 'higher']; let total = 0;
for (const p of pieces) {
  const c = cues(p), end = PIECES[p].bars * bar(p); let least = 9; total += c.length;
  c.forEach((a, i) => { assert.ok(!Number.isNaN(a.t) && a.what, `${p} cue ${i}`); assert.ok(a.t < end, `${p}: ${a.move} is after the music`); const b = c[i + 1]; if (!b) return; const gap = b.t - a.t - (a.move === 'flurry' ? a.len : 0); assert.ok(gap >= 1.19, `${p}: ${a.move} to ${b.move} at ${(a.t / bar(p)).toFixed(2)} is ${gap.toFixed(2)} s`); least = Math.min(least, gap); assert.ok(!(a.move === b.move && gap < 1.2), `${p}: ${a.move} twice`); if (a.move === 'squat') assert.equal(b.move, 'jump', `${p}: a squat at ${a.t / bar(p)} that nobody stands up from`); });
  console.log(p.padEnd(8), `${c.length} cues in ${end.toFixed(0)} s, closest ${least.toFixed(2)} s`);
}
for (const p of pieces) { const c = cues(p); for (const j of c.filter((x) => x.move === 'jump')) assert.ok(c.some((x) => x.move === 'squat' && x.t < j.t && x.t > j.t - 3.2), `${p}: the jump at ${j.t.toFixed(1)} has no crouch before it`); } // you stand up out of a crouch to jump
for (const [m] of LESSONS) assert.ok(cues('run').some((c) => c.move === m), `${m} is taught and never asked`);
{ // a perfect flight, half a beat late, answers everything; doing nothing answers nothing
  for (const p of pieces) { const j = new Judge(cues(p), p); for (const c of j.cues) j.event({ move: c.move === 'flurry' ? 'block' : c.move, v: 5, reach: 1.3 }, c.t + .15); j.tick(999); assert.ok(j.cues.every((c) => c.got !== false), `${p}: a perfect flight was marked down`); const k = new Judge(cues(p), p); assert.equal(k.tick(999).length + k.cues.filter((c) => c.move === 'flurry').length, k.cues.length); }
}
{ // what a first flight remembers by the turn: everything done, and half of it done
  const go = (share) => { const m = new Memory(); let i = 0; for (const p of ['run', 'towards']) for (const c of cues(p)) { if ((i++ * .618) % 1 < share) { m.did(c); if (c.move === 'squat') m.low(c.len); } else m.hurt(); } return [...m.have]; }; const all = go(1), half = go(.5);
  for (const k of ['raven', 'insect', 'ram', 'stone', 'satyr']) assert.ok(all.includes(k), `${k} isn't within reach in the first half`); assert.ok(!all.includes('fangs')); assert.ok(half.includes('fangs')); console.log('remembered at the turn, clean:', all.join(' '), '| half hit:', half.join(' ')); assert.ok(Object.keys(SHAPES).length === 8);
}
{ // the thing nobody asked for: there has to be room for it, on the beat, and arms coming back from a move must not set it off
  let room = 0; for (const p of pieces) { const j = new Judge(cues(p), p); for (let q = 0; q < PIECES[p].bars * bar(p); q += .05) if (!j.asked(q)) room += .05; } console.log(`room for something else: ${room.toFixed(0)} s`); assert.ok(room > 30);
  const j = new Judge(cues('flight'), 'flight'), big = { move: 'up', v: 6, reach: 1.6 }, at = 42 * bar('flight'); assert.ok(superfluous(j, big, at)); assert.ok(!superfluous(j, big, at + .2)); assert.ok(!superfluous(j, { ...big, v: 2 }, at)); assert.ok(!superfluous(j, { move: 'leanL' }, at)); assert.ok(!superfluous(j, big, 13 * bar('flight') + .8));
}
{ const s = new Shape(), have = new Set(['bat', 'goat', 'raven']); for (let i = 0; i < 6; i++) s.moved({ move: 'block', v: 8, reach: 1.4 }, have); assert.ok(s.want.raven > .9); for (let i = 0; i < 6; i++) s.moved({ move: 'block', v: 8, reach: .7 }, have); assert.ok(s.want.insect === 0 && s.want.bat > .9, 'a shape you have not remembered'); s.moved({ move: 'block', v: 8, reach: 1.4 }, have); assert.ok(s.want.raven > .2 && s.want.bat > .2, 'in between is allowed'); }
console.log(`${total} cues. ok`);
