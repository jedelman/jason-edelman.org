// What a direction means, and what it does. node headset/test/set.mjs
import assert from 'node:assert/strict'; import { parse } from '../set/js/direct.js'; import { World } from '../set/js/world.js'; import { edge, bank } from '../set/js/land.js';
const o = w => parse(w).orders.map(({ do: d, kind, where, to, by, n, share }) => [d, kind, where, to ?? by ?? n ?? share].filter(v => v != null).join(' ')).join('; ');
for (const [said, want] of [
  ['more reeds along the creek', 'more reeds creek'], ['More reads along the creak.', 'more reeds creek'], ['put a heron there', 'more herons there 1'], ['make it dawn', 'light dawn'],
  ['more reeds along the creek and make it dawn', 'more reeds creek; light dawn'], ['make them taller', ''], ['more reeds and make them taller', 'more reeds; size reeds 1.45'], ['taller reeds on the left', 'size reeds left 1.45'],
  ['lose the trees on the right', 'less trees right 1'], ['fewer trees', 'less trees 0.55'], ['three big rocks right here', 'more stones there 3'], ['lots of fireflies', 'more fireflies lots'], ['a few trees on the hill', 'more trees hills few'],
  ['raise the water', 'water 1'], ['low tide', 'water -1'], ['bring in some fog', 'mist 1'], ['no fog', 'mist 0'], ['stop the rain', 'rain 0'], ['take that back', 'undo'], ['take me up a tree', 'crane 1'], ['take me there', 'walk'], ['give me moonlight and a flock of birds', 'light night; more birds'], ['a pair of herons', 'more herons 2'],
]) assert.equal(o(said), want, said);
assert.deepEqual(parse('put a ruined mill by the bend').lost, ['put a ruined mill by the bend']); assert.deepEqual(parse('more reeds and a rowboat').lost.length, 0 + (parse('more reeds and a rowboat').orders.length === 1 ? 1 : 0), 'the rowboat is not lost quietly');

const at = { x: 3, z: -14, yaw: .2, eye: { x: 0, z: 0 } }, live = (w, k) => w.things[k].filter(t => t.death > 1e8).length, w = new World(), before = live(w, 'reeds');
let r = w.say('more reeds along the creek', at, 10); assert.equal(live(w, 'reeds'), before + 420); assert.ok(w.things.reeds.slice(-420).every(t => edge(t.x, t.z) < 1.5 && edge(t.x, t.z) > -1), 'they stand at the edge'); assert.ok(w.things.reeds.slice(-420).every(t => t.birth >= 10 && t.birth < 14));
w.say('lose the trees', at, 20); assert.equal(live(w, 'trees'), 0); w.undo(30); assert.equal(live(w, 'trees'), 17); w.say('make it night', at, 31); assert.equal(w.air.light, 'night'); w.undo(32); assert.equal(w.air.light, 'dusk');
w.say('taller reeds', at, 33); w.say('put two herons there', at, 34); r = w.say('put a ruined mill there', at, 35); assert.equal(w.crew.length, 1); assert.equal(r.did.length, 0);
const deep = new World(); deep.say('put a heron there', { x: bank(-12, 1, -2.4), z: -12, yaw: 0, eye: { x: 9, z: 5 } }, 1); assert.equal(live(deep, 'herons'), 1, 'pointing at deep water still gets a heron'); deep.say('lots of trees along the creek', at, 2); assert.ok(deep.things.trees.slice(17).every(t => Math.hypot(t.x, t.z) >= 3.2), 'no tree comes up through you');
const again = new World(); again.load(JSON.parse(JSON.stringify(w.save()))); const line = x => x.things.reeds.concat(x.things.herons).map(t => [t.x, t.z, t.size, t.seed].map(v => v.toFixed(3)).join()).join('|'); assert.equal(line(again), line(w), 'saying it all again builds the same place');
for (let i = 0; i < 20; i++) w.say('lots of reeds', at, 40 + i); assert.ok(live(w, 'reeds') <= 3500, 'the phone has a limit');
console.log('all passed');
