// What she finds: everything lying in the world that she can look at, take, read, open or cut.
//
// What is where, what she has seen and what is open are the world's: a sighting is custom/seeing, a tool or a piece of
// Mercy is custom/taking, a sealed way is its own way/* machine, and what she puts together from what she has seen the
// world puts together itself, straight after (world.js, the world's turn). This file draws the things, offers the act,
// and lets it be seen. Two kinds of thing are the frame's own, because no machine counts them: the nooks (honeycombs and
// winter stores, after the 2D game's twelve) and the acorns under a tree. Those are remembered with body.flag('finds/…').
//
// - WORDS holds every sentence a player can read here, with where it came from.
// - Where a thing stands is X.spot's answer; AT is only a fallback, for a place the land hasn't made room in yet.
// - What never moves is one merged mesh per material (kit.js's Builder). What comes and goes is one small mesh each.
import * as THREE from 'three';
import { Builder, V, C as Hex, cellX, cellZ, noise } from './kit.js';

const PAGE = 'player/page', LIBRARY = 'place/library', STACKS = 'place/stacks', YES = 'status/yes';
const knowOf = (id) => `know/page/${id}`;
const TAU = Math.PI * 2;

// ---------------------------------------------------------------- the words
// [text, where it's from]. v1: ../index.html. facts: the world's own text, given here only when it isn't in the facts
// under the thing it belongs to. design: the design's words. new: written here, for Jason's pass.
const WORDS = {
  // "Look at …": the thing itself, plainly. What it says is the facts' own text.
  look: {
    'detail/chalkfigure': ['the figure in the chalk', 'new'],
    'detail/delvingslines': ['the oldest tunnel', 'new'],
    'detail/emptyautumn': ['the bare pole on the green', 'new'],
    'detail/flintpicks': ['the antler picks', 'new'],
    'detail/goldtool': ['the gold hammer', 'new'],
    'detail/granarywell': ['the old well', 'new'],
    'detail/hareforms': ['the shapes in the long grass', 'new'],
    'detail/hedgedoors': ['the doors in the hedge bank', 'new'],
    'detail/hedgeoaks': ['the oaks in the hedge', 'new'],
    'detail/inscription': ['the letters on Mercy', 'new'],
    'detail/kilns': ['the kilns', 'new'],
    'detail/kindling': ['the kindling stall', 'new'],
    'detail/mapfill': ['the scratched chalk', 'new'],
    'detail/notunnel': ['the molehills', 'new'],
    'detail/potheap': ['the heap of pot helms', 'new'],
    'detail/pothelm': ['the helmet in the grass', 'new'],
    'detail/returning': ['the flattened grass', 'new'],
    'detail/sackline': ['the sacks', 'new'],
    'detail/sapling': ['the sapling', 'new'],
    'detail/sleepingwood': ['the nests in the hazels', 'new'],
    'detail/sling': ['the red squirrel', 'new'],
    'detail/squirrelcache': ['the turned earth', 'new'],
    'detail/staddlestones': ['the stones under the Granary', 'new'],
    'detail/stumps': ['the stumps', 'new'],
    'detail/tallytoken': ['the gold token', 'new'],
    'detail/tamsinlid': ['the rail of pot lids', 'new'],
    'detail/tamsinpot': ['the pot on its hook', 'new'],
    'detail/tollgate': ['the tithe gate', 'new'],
    'sign/springhead': ['the stone by the spring', 'new'],
  },
  // What she sees when she looks. The facts' own text says it best, as a rule; where that text is a rule of the game
  // ("Reaching a chalk figure fills in your map…"), she's told what's in front of her instead, and no more.
  tell: {
    'detail/tamsinlid': ['Two pot lids on the rail, and a hook with nothing on it.', 'new'],
    'detail/mapfill': ['The hedges are scratched on it, and the water, and the lanes. The red mark is here.', 'new'],
    'detail/returning': ['Somebeast lay here. It got up, and went off without its helmet.', 'new'],
    'detail/tamsinpot': ['One of Tamsin\'s. It\'s full, and there are bowls set out for nobeast in particular.', 'new'],
    'detail/kindling': ['Hawthorn, sawn short and tied in bundles. There\'s a price on the board.', 'new'],
    'detail/hedgeoaks': ['Three oaks. Two stand close, and one\'s off by itself.', 'new'],
    'detail/granarywell': ['The windlass has gone. It\'s a long way down, and there\'s water moving at the bottom.', 'new'],
    'detail/sleepingwood': ['Round nests, low in the hazels. There\'s a tail in that one.', 'new'],
  },
  act: {
    look: ['Look at {it}', 'v1'], read: ['Read {it}', 'v1'], take: ['Take {it}', 'v1'],
    acorns: ['Gather the acorns', 'v1'], honey: ['Take the honeycomb', 'v1'],
    brambles: ['Cut the brambles', 'new'], grate: ['Pry up the grate', 'new'], wall: ['Break down the old wall', 'new'], doors: ['Open the doors', 'new'],
    crawl: ['Crawl through to {it}', 'new'], shelve: ['Set {it} on the shelf', 'new'],
  },
  // A closed way: what she sees, and then what she'd want for it. The second half is only for a page who has been turned
  // back here before and has come again without it (Jason, 12-25: "lighter on explanation").
  shut: {
    brambles: ['Brambles, grown shut.', '{tool} would cut them.', 'new'],
    grate: ['An iron grate, set in old mortar.', '{tool} would shift it.', 'new'],
    wall: ['The stones here are loose.', '{tool} would bring them down.', 'new'],
    doors: ['The Granary\'s doors are barred.', '', 'new'],
    hurdles: ['Hurdles, staked across the road.', 'Whoever holds the ash trunk holds these.', 'new'],
    fire: ['The ground is still burning.', 'There\'s no way through yet.', 'new'],
    crack: ['An old wall, and cracked.', 'It would give way to a heavy hand.', 'v1, the barrow stone'],
    left: ['{it} is still lying at {place}.', 'new'], // and if what it wants is where she left it, that's said the first time
  },
  // A thing some captain let fall, by whose it was.
  whose: { 'tool/billhook': ['Gnaw\'s billhook', 'new'], 'tool/mattock': ['Ninefold\'s mattock', 'new'], 'tool/call': ['The jackdaws\' call', 'new'], 'book/ledger': ['The fox\'s ledger', 'new'] },
  opened: { // how each opening reads in the corner
    'way/fields/mistwood': ['the page cuts a way into the Mistwood', 'new'],
    'way/lammas/mistwood': ['the page cuts a way through the Long Hedge', 'new'],
    'way/hedge/underhedge': ['the page cuts a way down into the Underhedge', 'new'],
    'way/holloway/culvert': ['the page pries up the culvert\'s grate', 'new'],
    'way/underhedge/culvert': ['the page breaks through the old wall between the Underhedge and the culvert', 'new'],
  },
  chron: { look: ['the page looks at {it}', 'new'], read: ['the page reads {it}', 'new'], shelve: ['the page sets {it} on the Library\'s shelf', 'new'], recipe: ['the page learns to make {it}', 'new'] },
  // A tool's name, and what it's for. Only the name is said when she has it; the rest is in the satchel, for a page who looks.
  tool: {
    'tool/lantern': ['A lantern', 'Glow-worms, behind glass. It shows you the way where it\'s dark.', 'new'],
    'tool/billhook': ['The billhook', 'It cuts brambles, and it strikes hard.', 'new'],
    'tool/mattock': ['The mattock', 'It shifts old stone, and it pries up iron.', 'new'],
    'tool/pole': ['The hazel pole', 'It carries you up a bank too high to climb.', 'new'],
    'tool/call': ['The jackdaws\' call', 'The jackdaws know it. They\'ll carry you from the tower, and home again.', 'new'],
    'tool/rope': ['The nettle rope', 'Throw it over anything that will hold you.', 'new'],
    'tool/coracle': ['The coracle', 'It floats you to Heronsholme, and to the great pollard.', 'new'],
    'tool/blade': ['The porter\'s blade', '', 'v1'],
    'tool/lid': ['Tamsin\'s pot lid', 'She wants it back without dents.', 'facts'],
    'tool/sling': ['A sling', 'It throws an acorn.', 'new'],
    'book/ledger': ['Tally\'s ledger', 'Everything in the fields, counted.', 'new'],
  },
  piece: ['A piece of Mercy', 'design'],
  honey: ['Honeycomb', 'One more sip of cordial.', 'v1, less "at every hearth": only if she rests there'], // the name when she takes it; the rest is in the satchel
  store: ['{n} acorns, somebeast\'s winter store.', 'v1'],
  // The calendar hangs open at where the year is: the next of the design's festivals, whose it is, and when, up to the last
  // week of the season it's on (moments.js, FEASTS). The other pages turn up when their seasons do. Autumn's week is there
  // with nothing in it.
  calendar: {
    'season/winter': [[13, 'The First Fire, at the end of winter. The Delvers\' feast.', 'design']],
    'season/spring': [[13, 'The Waking, in early spring. The Sleepers\' feast.', 'design']],
    'season/summer': [[3, 'Jack-in-the-Green, at the start of summer. The Hedge folk\'s feast.', 'design'], [7, 'Rush-bearing, at midsummer. The Carr folk\'s feast.', 'design'], [13, 'The Long Run, in late summer. The Hares\' feast.', 'design']],
    'season/autumn': [[13, 'In autumn a week is ruled off, and nothing is written in it.', 'new, from the design']],
  },
  // The book of recipes gives her what this season has the makings of. What waits for another is only said when that's all there is.
  recipes: { now: ['{name}. {text}', 'facts'], later: ['The page for {it} is marked {season}.', 'new'], none: ['There\'s nothing in it you don\'t know already, till the season turns.', 'new'] },
  season: { 'season/winter': 'winter', 'season/spring': 'spring', 'season/summer': 'summer', 'season/autumn': 'autumn' },
  // Stones and boards, from the 2D game (LORE in ../index.html), standing where this land has room for them.
  stones: {
    boundary: ['A boundary stone, new-cut: THIS HEDGE AND ALL WITHIN IT. COUNTED. T. Somebeast has scratched underneath, small and shaky: nobody owns a hedge.', 'v1'],
    barrow: ['A barrow stone, worn smooth: HERE LIE THE ONES WHO WALKED THE COMMON. Newer, cut shallow: old walls give way to a heavy hand.', 'v1'],
    post: ['Burned into a post: ALL THAT GROWS IS COUNTED. ALL THAT IS COUNTED IS MINE.', 'v1, "of the gate" cut'],
    lammas: ['A stone half sunk in the grass: LAMMAS FIELD. OPEN AFTER HARVEST, TO EVERYBEAST. Somebeast has chiselled at OPEN until it\'s nearly gone.', 'v1'],
    door: ['A worn stone by the gate. Its letters are older than anybeast can read. Somebeast has chalked underneath: FOR EVERYBEAST. MIND THE STEP.', 'v1, its "great door" now the gate'],
    board: ['A board nailed up crooked: THE MISTWOOD. KEEP OUT. BY ORDER.', 'v1, the chalk line cut'],
    pellets: ['Owl pellets, heaped and white. Something up here eats well and sleeps by day. Don\'t be here at dusk.', 'v1, the last sentence cut'],
    gap: ['Room for one more. Somebeast has dusted it.', 'new'], // on the Library's shelf, till Tally's book is in it
  },
  stone: { boundary: ['the boundary stone', 'new'], barrow: ['the barrow stone', 'new'], post: ['the writing on the post', 'new'], lammas: ['the stone in the grass', 'new'], door: ['the stone by the gate', 'new'], board: ['the board', 'new'], pellets: ['the owl pellets', 'new'], gap: ['the gap on the shelf', 'new'] },
};
// What's all in the picture. She looks, and nothing's said: the lens goes in to it past her shoulder and never quite stops, something in it
// stirs, and it comes home to her. (The view only turned, once, and one who'd pressed for the oaks thought it was broken, 12-26. The facts'
// own text is in the satchel, for a page who wants it.)
//   d, up     how far off it the lens is and how high, as it comes and as it leaves; at: how high up the thing it looks
//   eye, look the same for what's too big for that: from the foot of it, in the world's own [x, y, z], as it comes and as it leaves
//   t         how long, there and back; stir: how many a second of what moves (`stirs`, below); zoom: closer than it can go
const QUIET = {
  'detail/chalkfigure': { eye: [[0.8, 8, 5], [-5, 16, 3.4]], look: [[-3.2, 2, -12.4], [-3.2, 2, -13.6]], t: 5, stir: 6 },
  'detail/emptyautumn': { d: [3.4, 2.9], up: [0.7, 0.5], at: [1.6, 3], t: 4, stir: 5 },
  'detail/flintpicks': { d: [1.9, 1.4], up: [1, 0.7], at: [0.45, 0.45], t: 3.4, stir: 7 },
  'detail/hedgedoors': { eye: [[-3, 1.3, -3.2], [0.4, 1.2, -2.8]], look: [[0.6, 0.9, 1], [3.4, 0.9, 1]], t: 4.4, stir: 4 },
  'detail/hedgeoaks': { eye: [[-2.4, 1.2, 3.4], [-5.6, 2, 3.2]], look: [[-0.2, 2.2, -1.2], [11, 3.4, -0.6]], t: 5, stir: 9 },
  'detail/kilns': { d: [2.7, 2.1], up: [0.9, 0.7], at: [0.5, 0.5], t: 3.6, stir: 14 },
  'detail/potheap': { d: [2.1, 1.6], up: [1, 0.8], at: [0.45, 0.5], t: 3.4, stir: 3 },
  'detail/sapling': { d: [5.2, 4.6], up: [0.6, 0.9], at: [0.9, 1.1], zoom: 1.7, t: 3.8, stir: 3 }, // (from no nearer: a crown goes altogether, right up by the lens, seethrough.js, and it was a bare stick she looked at)
  'detail/staddlestones': { d: [3, 2.4], up: [0.5, 0.4], at: [0.9, 1.1], t: 4, stir: 12 },
  'detail/stumps': { d: [2.6, 2], up: [1.2, 0.9], at: [0.4, 0.4], t: 3.8, stir: 5 },
  'detail/tallytoken': { d: [2.2, 2], up: [1.5, 1.4], at: [0.06, 0.1], zoom: 2.1, t: 3.4, stir: 5 }, // (from no nearer than two paces: what shines isn't drawn right up by the lens, main.js)
  'detail/tollgate': { d: [4.4, 3.8], up: [0.9, 1.2], at: [1.3, 1.9], t: 4, stir: 4 },
  'detail/notunnel': { d: [3.4, 2.8], up: [1.7, 1.3], at: [0.3, 0.3], t: 3.6, stir: 9 },
  'detail/pothelm': { d: [1.7, 1.2], up: [0.8, 0.6], at: [0.35, 0.35], t: 3.4, stir: 5 },
  'detail/hareforms': { d: [3.4, 2.8], up: [2.4, 2], at: [0.1, 0.1], t: 4, stir: 5 },
  'sign/springhead': { d: [2.8, 2.6], up: [1.1, 1], at: [0.8, 0.8], zoom: 1.35, t: 4, stir: 6 },
};
const say = (w, vars = {}) => w[0].replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? '');
const Cap = (s) => s.replace(/^./, (c) => c.toUpperCase());

// ---------------------------------------------------------------- drawing
// Two ways: into the Builder (what stays put: props), in the thing's own frame, facing +z; or as a figure, one merged
// vertex-coloured mesh (what she can carry off).
const flatTris = (geo) => (geo.index ? geo.toNonIndexed() : geo);
const mat4 = new THREE.Matrix4(), quat = new THREE.Quaternion(), eul = new THREE.Euler();
const place4 = (x, y, z, { rx = 0, ry = 0, rz = 0, s = 1, sx = s, sy = s, sz = s } = {}) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), new THREE.Vector3(sx, sy, sz));

/** A pen that draws into B at a spot, in the spot's own frame: x to its left, y up, z the way it faces. */
function pen(B, mats, s) {
  const base = new THREE.Matrix4().makeRotationY(s.face).setPosition(s.pos), h = s.height;
  // the ground under a point of the prop, so a wide one sits on a slope instead of floating off it
  const drop = (x, z) => { if (!h) return 0; const p = new THREE.Vector3(x, 0, z).applyMatrix4(base); return h(p.x, p.z) - s.pos.y; };
  const put = (mat, geo, x, y, z, o, hex, { solid = false, tex = 1.4, shade = 0.72 } = {}) => {
    const g = flatTris(geo).clone().applyMatrix4(place4(x, y, z, o)); g.computeBoundingBox();
    const { min, max } = g.boundingBox, p = g.attributes.position, hi = Hex(hex), lo = hi.clone().multiplyScalar(shade), v = [], c = [];
    for (let i = 0; i < p.count; i++) { const q = new THREE.Vector3().fromBufferAttribute(p, i); c.push(lo.clone().lerp(hi, max.y > min.y ? (q.y - min.y) / (max.y - min.y) : 1)); v.push(q.applyMatrix4(base)); }
    for (let i = 0; i < v.length; i += 3) B.tri(mats[mat], v[i], v[i + 1], v[i + 2], [c[i], c[i + 1], c[i + 2]], solid, tex);
  };
  return {
    s, drop, put,
    box: (mat, x, y, z, w, hh, d, hex, o = {}) => put(mat, new THREE.BoxGeometry(w, hh, d), x, y + hh / 2, z, o, hex, o),
    cyl: (mat, x, y, z, r0, r1, hh, hex, o = {}) => put(mat, new THREE.CylinderGeometry(r1, r0, hh, o.n || 7), x, y + hh / 2, z, o, hex, o),
    ball: (mat, x, y, z, r, hex, o = {}) => put(mat, new THREE.SphereGeometry(r, o.n || 7, o.m || 5), x, y, z, o, hex, o),
    rock: (mat, x, y, z, r, hex, o = {}) => put(mat, new THREE.IcosahedronGeometry(r, 0), x, y, z, o, hex, o),
    dome: (mat, x, y, z, r, hex, o = {}) => put(mat, new THREE.SphereGeometry(r, o.n || 8, 4, 0, TAU, 0, Math.PI / 2), x, y, z, o, hex, o),
    ring: (mat, x, y, z, r, t, hex, o = {}) => put(mat, new THREE.TorusGeometry(r, t, 4, o.n || 10, o.arc || TAU), x, y, z, o, hex, o),
    acorn(x, y, z, r = 0.11, o = {}) { put('flag', new THREE.SphereGeometry(r, 6, 4), x, y, z, { sy: 1.25, ...o }, 0xc88a3c); put('wood', new THREE.SphereGeometry(r * 1.12, 6, 3, 0, TAU, 0, Math.PI * 0.42), x, y + r * 0.35, z, o, 0x7a5430); },
  };
}

/** One mesh from many parts: [geometry, colour or [low, high], x, y, z, turn]. Flat-shaded by vertex colour. */
function figure(parts) {
  const pos = [], nrm = [], col = [];
  for (const [geo, hex, x = 0, y = 0, z = 0, o] of parts) {
    const g = flatTris(geo).clone().applyMatrix4(place4(x, y, z, o)); g.computeVertexNormals(); g.computeBoundingBox();
    const { min, max } = g.boundingBox, lo = Hex(Array.isArray(hex) ? hex[0] : hex).multiplyScalar(Array.isArray(hex) ? 1 : 0.7), hi = Hex(Array.isArray(hex) ? hex[1] : hex), p = g.attributes.position, c = new THREE.Color();
    for (let i = 0; i < p.count; i++) { c.lerpColors(lo, hi, max.y > min.y ? (p.getY(i) - min.y) / (max.y - min.y) : 1); col.push(c.r, c.g, c.b); }
    pos.push(...p.array); nrm.push(...g.attributes.normal.array);
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  out.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return out;
}
const Box = (w, h, d) => new THREE.BoxGeometry(w, h, d), Cyl = (r1, r0, h, n = 7) => new THREE.CylinderGeometry(r1, r0, h, n), Ball = (r, n = 7, m = 5) => new THREE.SphereGeometry(r, n, m), Ring = (r, t, n = 10, arc = TAU) => new THREE.TorusGeometry(r, t, 5, n, arc);
const Turned = (pts, arc = TAU, n = 10) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), Math.max(3, Math.round((n * arc) / TAU)), -arc / 2, arc);

// Each tool as itself. dull: lit by the world's light; lit: its own (the glass of the lantern). lean and sink are how it
// stands where it was left; hold is its size in her paws, above her head.
const IRON = [0x5a6068, 0xb8c0c4], WOOD = [0x6a4a2a, 0xa87c4a], BRONZE = [0x8a5a24, 0xf0b850], GREEN = [0x3e6a58, 0x6aa084];
const TOOLS = {
  'tool/lantern': { dull: [[Cyl(0.26, 0.3, 0.09, 6), [0x3a2c1c, 0x7a5a34], 0, 0.05, 0], [Cyl(0.05, 0.27, 0.2, 6), [0x7a5a34, 0xb08a50], 0, 0.72, 0], [Ring(0.13, 0.025, 9), 0xb08a50, 0, 0.92, 0], ...[0, 1, 2, 3, 4, 5].map((k) => [Box(0.035, 0.54, 0.035), 0x5a4228, Math.sin(k * TAU / 6) * 0.23, 0.36, Math.cos(k * TAU / 6) * 0.23])],
    lit: [[Cyl(0.2, 0.2, 0.5, 6), [0x8ab83a, 0xf0ffa0], 0, 0.36, 0]], halo: [0xc8f070, 2.6, 0.4], hold: 0.95, tall: 1 },
  'tool/billhook': { dull: [[Cyl(0.05, 0.06, 0.62, 6), WOOD, 0, 0.31, 0], [Ring(0.06, 0.02, 6), 0x3a3632, 0, 0.62, 0, { rx: Math.PI / 2 }], [Box(0.24, 0.62, 0.05), IRON, 0.05, 0.94, 0], [Box(0.2, 0.3, 0.05), IRON, 0.17, 1.28, 0, { rz: -0.75 }], [Box(0.06, 0.62, 0.055), 0xe8f0f0, 0.17, 0.92, 0]], halo: [0x7a6a44, 1.5, 0.8], lean: [0.12, 0, Math.PI - 0.32], sink: 1.36, hold: 0.85, tall: 1.4 },
  'tool/mattock': { dull: [[Cyl(0.055, 0.065, 1.3, 6), WOOD, 0, 0.65, 0], [Box(0.2, 0.2, 0.18), IRON, 0, 1.24, 0], [Box(0.5, 0.1, 0.24), IRON, 0.32, 1.22, 0, { rz: -0.22 }], [Cyl(0.02, 0.09, 0.5, 5), IRON, -0.32, 1.2, 0, { rz: Math.PI / 2 - 0.25 }]], halo: [0x7a6a44, 1.5, 0.8], lean: [0.16, 0, 0.3], hold: 0.8, tall: 1.3 },
  'tool/pole': { dull: [[Cyl(0.045, 0.06, 2.7, 6), [0x7a5a34, 0xb89058], 0, 1.35, 0], ...[0.5, 1.1, 1.8, 2.3].map((y) => [Cyl(0.062, 0.062, 0.05, 6), 0xe0d0a0, 0, y, 0]), [Cyl(0.047, 0.047, 0.03, 6), 0xf0e4c0, 0, 2.71, 0]], halo: [0x6a5c3a, 1.7, 1.3], lean: [0.1, 0, 0.16], hold: 0.62, tall: 2.7 },
  'tool/call': { dull: [[Cyl(0.05, 0.07, 0.42, 6), [0xb8ac8c, 0xf4ecd4], 0, 0.16, 0, { rz: 1.25 }], ...[-0.08, 0.02, 0.12].map((x) => [Box(0.03, 0.03, 0.04), 0x2a2420, x, 0.2 + x * -0.33, 0.06]), [Box(0.16, 0.02, 0.5), [0x15151a, 0x3a3a48], 0.12, 0.06, -0.1, { ry: 0.6 }]], halo: [0xa89468, 1.2, 0.2], hold: 1.5, tall: 0.4 },
  'tool/rope': { dull: [0, 1, 2, 3].map((k) => [Ring(0.3 - k * 0.01, 0.055, 12), k % 2 ? 0xd0b878 : 0xb59a5e, 0, 0.07 + k * 0.09, 0, { rx: Math.PI / 2 }]), hold: 1, tall: 0.4 },
  'tool/coracle': { dull: [[new THREE.SphereGeometry(0.5, 9, 4, 0, TAU, Math.PI / 2, Math.PI / 2), [0x4a3420, 0x9a7448], 0, 0.4, 0, { sy: 0.75 }], [Ring(0.5, 0.05, 11), 0xc8a468, 0, 0.4, 0, { rx: Math.PI / 2 }], [Box(0.9, 0.05, 0.18), 0xb08a50, 0, 0.36, 0]], hold: 0.85, tall: 0.6 },
  'tool/blade': { dull: [[Cyl(0.04, 0.04, 0.22, 6), WOOD, 0, 0.11, 0], [Box(0.24, 0.05, 0.08), 0x8a6a34, 0, 0.23, 0], [Box(0.1, 0.62, 0.04), IRON, 0, 0.56, 0], [Cyl(0, 0.05, 0.14, 4), 0xe0e8e8, 0, 0.94, 0, { sz: 0.5 }]], hold: 1, tall: 1 },
  'tool/lid': { dull: [[Cyl(0.36, 0.4, 0.07, 10), [0x7a7a76, 0xc8c8c0], 0, 0.1, 0], [Ball(0.07, 6, 4), 0x4a4a48, 0, 0.18, 0]], hold: 1, tall: 0.3 },
  'tool/sling': { dull: [[Ring(0.3, 0.03, 10, Math.PI * 1.3), 0x9a6a3a, 0, 0.35, 0, { rz: -0.4 }], [Ball(0.12, 6, 4), 0x6a4426, 0.02, 0.06, 0, { sy: 0.7 }], [Ball(0.1, 6, 4), 0xc88a3c, 0.02, 0.16, 0]], hold: 1, tall: 0.7 },
  'book/ledger': { tip: 1.15, dull: [[Box(0.62, 0.16, 0.8), 0x6a2018, 0, 0.09, 0], [Box(0.56, 0.12, 0.76), 0xe8dcc0, 0.05, 0.09, 0], [Box(0.64, 0.03, 0.82), [0x8a2c20, 0x8a2c20], 0, 0.18, 0], [Box(0.3, 0.04, 0.08), 0xf0c040, 0, 0.19, -0.1], [Box(0.3, 0.04, 0.08), 0xf0c040, 0, 0.19, 0.1]], halo: [0xffd060, 1.4, 0.2], hold: 0.9, tall: 0.3 },
  bundle: { dull: [[Ball(0.26, 7, 5), 0x9a7a4a, 0, 0.24, 0], [Cyl(0.05, 0.1, 0.14, 5), 0x7a5a34, 0, 0.52, 0]], halo: [0x7a6a44, 1.3, 0.3], hold: 1, tall: 0.6 },
};
// Mercy, in eight: each piece is the part of a bell it's named for, cast in bronze, green where it broke.
const broken = (arc, r, y) => [-1, 1].map((s) => [Box(0.05, 0.2, 0.16), GREEN, Math.sin((s * arc) / 2) * r, y, Math.cos((s * arc) / 2) * r - r, { ry: (s * arc) / 2 }]);
const back = (parts, z) => parts.map(([g, c, x = 0, y = 0, zz = 0, o]) => [g, c, x, y, zz + z, o]);
const PIECES = {
  Crown: [[Turned([[0.52, 0], [0.5, 0.14], [0.36, 0.3], [0.12, 0.38], [0, 0.39]], TAU, 9), BRONZE], [Ring(0.52, 0.035, 9), GREEN, 0, 0.01, 0, { rx: Math.PI / 2 }], [Cyl(0.12, 0.16, 0.1, 7), BRONZE, 0, 0.42, 0]],
  Canons: [[Cyl(0.2, 0.3, 0.16, 8), BRONZE, 0, 0.08, 0], [Ring(0.2, 0.055, 9), BRONZE, 0, 0.36, 0], [Ring(0.2, 0.055, 9), BRONZE, 0, 0.36, 0, { ry: Math.PI / 2 }], [Ball(0.09, 6, 4), BRONZE, 0, 0.6, 0]],
  Shoulder: back([[Turned([[0.62, 0], [0.56, 0.2], [0.4, 0.42], [0.36, 0.5]], 2.5, 12), BRONZE], ...broken(2.5, 0.56, 0.2).map((p) => [p[0], p[1], p[2], p[3], p[4] + 0.56, p[5]])], -0.4),
  Waist: back([[Turned([[0.66, 0], [0.58, 0.24], [0.54, 0.6], [0.56, 0.72]], 1.9, 12), BRONZE], ...[-0.16, -0.08, 0, 0.08].map((x) => [Box(0.025, 0.24, 0.03), 0x3a2410, x, 0.38, 0.585]), [Box(0.34, 0.025, 0.03), 0x3a2410, -0.04, 0.38, 0.6, { rz: 0.5 }]], -0.45),
  'Sound-Bow': [[Ring(0.52, 0.14, 11, Math.PI * 1.15), BRONZE, 0, 0.16, 0, { rx: Math.PI / 2, rz: -0.25 }], [Ball(0.14, 6, 4), GREEN, 0.52, 0.16, 0.02], [Ball(0.14, 6, 4), GREEN, -0.46, 0.16, 0.26]],
  Lip: [[Turned([[0.7, 0], [0.66, 0.08], [0.6, 0.18]], Math.PI * 1.25, 14), BRONZE], [Ring(0.7, 0.035, 12, Math.PI * 1.25), 0xf8d070, 0, 0.01, 0, { rx: Math.PI / 2, rz: Math.PI / 2 - Math.PI * 0.625 }]],
  Clapper: [[Cyl(0.055, 0.07, 0.72, 6), BRONZE, 0, 0.62, 0], [Ball(0.2, 8, 6), BRONZE, 0, 0.2, 0], [Ring(0.1, 0.04, 8), GREEN, 0, 1.04, 0]],
  Inscription: back([[Turned([[0.62, 0], [0.6, 0.3]], 2.6, 14), BRONZE], ...[0.03, 0.27].map((y) => [new THREE.TorusGeometry(0.62, 0.025, 4, 9, 2.6), 0xf8d070, 0, y, 0, { rx: Math.PI / 2, rz: Math.PI / 2 - 1.3 }]), ...Array.from({ length: 11 }, (_, k) => { const a = -1.15 + k * 0.23; return [Box(k % 3 ? 0.07 : 0.035, 0.14, 0.03), 0xffe090, Math.sin(a) * 0.63, 0.15, Math.cos(a) * 0.63, { ry: a }]; })], -0.45),
};
const PIECE_OF = { 'piece/gnaw': 'Crown', 'piece/buzzard': 'Canons', 'piece/brackwater': 'Shoulder', 'piece/oldsmoke': 'Waist', 'piece/ninefold': 'Sound-Bow', 'piece/stillwater': 'Lip', 'piece/ratking': 'Clapper', 'piece/hollowhorn': 'Inscription' };
const COMB = (() => { const cells = [[0, 0.62], [-0.27, 0.46], [0.27, 0.46], [0, 0.31], [-0.27, 0.15], [0.27, 0.15], [0, 0]]; return {
  dull: [...cells.map(([x, y], i) => [Cyl(0.17, 0.17, 0.2, 6), i % 2 ? [0xb87414, 0xf0b030] : [0xc88420, 0xffc848], x, y + 0.17, 0, { rx: Math.PI / 2 }]), ...cells.map(([x, y], i) => [Cyl(0.1, 0.1, 0.02, 6), i % 3 ? 0x6a3c08 : 0xffe890, x, y + 0.17, 0.1, { rx: Math.PI / 2 }])],
  lit: [[Ball(0.06, 6, 4), 0xffe08a, 0.14, 0.06, 0.12, { sy: 1.8 }]], halo: [0xffc850, 1.7, 0.45], hold: 1, tall: 0.95 }; })();
const heap = (n, spread, seed) => figure(Array.from({ length: n }, (_, k) => {
  const a = k * 2.4 + seed, r = spread * Math.sqrt((k + 0.5) / n), up = k < n * 0.35 && spread < 0.6 ? 0.24 : 0.11, x = Math.cos(a) * r, z = Math.sin(a) * r, o = { rx: Math.sin(k * 7 + seed) * 1.2, rz: Math.cos(k * 5) * 1.2 };
  return [[Ball(0.13, 6, 4), k % 2 ? [0x8a5a2a, 0xd89a4a] : [0x9a5c24, 0xe8ac5c], x, up, z, { ...o, sy: 1.25 }], [Ball(0.14, 6, 3), 0x6a4826, x - Math.sin(o.rz || 0) * 0.07, up + 0.07, z, { ...o, sy: 0.6 }]];
}).flat());

// ---------------------------------------------------------------- what each detail looks like
// Drawn at its spot, facing the way the spot faces; anything the land already draws has no pen here (the chalk figure,
// the staddle stones).
const PROPS = {
  'detail/tamsinlid': (d) => { // a rail of lids, and a hook with nothing on it
    for (const s of [-1, 1]) d.box('wood', s * 0.95, 0, 0, 0.13, 1.55, 0.13, 0x9a7448);
    d.box('wood', 0, 1.4, 0, 2.05, 0.13, 0.12, 0xb08a58);
    for (const [x, r, c] of [[-0.62, 0.3, 0xd8d8cc], [-0.02, 0.24, 0xf0a860]]) { d.cyl('grass', x, 1.0 - 0.03, 0.1, r, r * 0.94, 0.06, c, { rx: Math.PI / 2, n: 10 }); d.ball('wood', x, 1.0, 0.17, 0.05, 0x3a3028); d.box('wood', x, 1.25, 0.06, 0.04, 0.16, 0.04, 0x4a3a28); }
    d.box('wood', 0.58, 1.2, 0.08, 0.05, 0.22, 0.05, 0x4a3a28); d.box('wood', 0.58, 1.18, 0.14, 0.05, 0.05, 0.12, 0x4a3a28);
  },
  'detail/emptyautumn': (d) => { // the festival pole, bare, in its worn ring
    for (let k = 0; k < 16; k++) { const a = (k / 16) * TAU, x = Math.cos(a) * 2.7, z = Math.sin(a) * 2.7; d.box('grass', x, d.drop(x, z) + 0.01, z, 1.15, 0.05, 0.75, 0xc8b878, { ry: -a + Math.PI / 2 }); }
    d.cyl('wood', 0, -0.2, 0, 0.11, 0.07, 4.6, 0xc8a878, { solid: true, n: 6 });
    d.ring('wood', 0, 4.1, 0, 0.55, 0.05, 0x8a6a40, { rx: Math.PI / 2 });
    for (const [a, l, c] of [[0.4, 0.8, 0xb86a58], [2.3, 0.45, 0x8a9a6a], [4.4, 1.05, 0xa89a78]]) d.box('grass', Math.cos(a) * 0.55, 4.05 - l, Math.sin(a) * 0.55, 0.12, l, 0.03, c, { ry: a });
    d.rock('stone', 0.2, 0.02, 0.15, 0.3, 0xa8a898, { sy: 0.6 }); d.rock('stone', -0.2, 0.02, -0.1, 0.26, 0x98988a, { sy: 0.6 });
  },
  'detail/hedgedoors': (d) => { // two small doors of plaited hawthorn, in a bank
    d.box('grass', 0, -0.3, -0.75, 4.4, 1.9, 1.3, 0x7a6a42, { solid: true }); d.box('leaf', 0, 1.5, -0.8, 4.6, 0.7, 1.5, 0x5a7a38);
    for (const [x, h, w] of [[-1.05, 1.25, 0.85], [0.95, 1.0, 0.75]]) {
      d.box('wood', x, 0, -0.08, w + 0.26, h + 0.16, 0.1, 0x5a4228); d.box('wood', x, 0, -0.03, w, h, 0.08, 0xc09a60, { tex: 0.7 });
      for (let k = 0; k < 4; k++) { d.box('wood', x, 0.1 + (k * h) / 4.2, 0.03, w, 0.07, 0.05, k % 2 ? 0x8a6434 : 0xe0bc80); d.box('wood', x - w / 2 + 0.12 + (k * w) / 4.2, 0.03, 0.05, 0.06, h - 0.08, 0.04, k % 2 ? 0xe0bc80 : 0x8a6434); }
      d.ball('ember', x + w * 0.28, h * 0.72, 0.08, 0.07, 0xffd070); d.box('stone', x, -0.02, 0.28, w + 0.1, 0.1, 0.5, 0xb8b4a0);
    }
  },
  'detail/stumps': (d) => { // sawn low, the wood still pale, in torn earth
    d.rock('grass', 0, d.drop(0, 0) - 0.22, 0, 2.5, 0x6a4a2c, { sy: 0.13 });
    for (const [x, z, r, h] of [[-1.2, 0.3, 0.42, 0.55], [0.35, -0.7, 0.52, 0.42], [1.4, 0.5, 0.34, 0.65], [0.1, 1.0, 0.27, 0.35]]) {
      const y = d.drop(x, z); d.cyl('wood', x, y - 0.1, z, r * 1.25, r, h + 0.1, 0x6a5034, { solid: true }); d.cyl('grass', x, y + h, z, r * 0.92, r * 0.92, 0.03, 0xf8e4b4);
      for (let k = 0; k < 3; k++) { const a = k * 2.1 + x; d.box('wood', x + Math.cos(a) * r * 1.4, y - 0.02, z + Math.sin(a) * r * 1.4, r * 1.3, 0.16, 0.16, 0x5a4028, { ry: -a, rz: -0.2 }); }
    }
    d.box('wood', -0.4, d.drop(-0.4, 1.6) + 0.05, 1.7, 1.9, 0.14, 0.16, 0x7a5c3c, { ry: 0.4 });
  },
  'detail/squirrelcache': (d) => { // small heaps of fresh earth, an acorn left showing
    for (const [x, z, r] of [[-0.75, 0.1, 0.5], [0.3, -0.35, 0.62], [0.95, 0.5, 0.42]]) { const y = d.drop(x, z); d.dome('grass', x, y - 0.04, z, r, 0x7a5636, { sy: 0.55 }); d.acorn(x + r * 0.25, y + r * 0.5, z + r * 0.35, 0.13, { rx: 0.7 }); }
    d.box('leaf', -0.2, d.drop(-0.2, 0.7), 0.72, 0.05, 0.42, 0.05, 0x8ab04a); d.box('leaf', -0.12, d.drop(-0.2, 0.7) + 0.36, 0.72, 0.22, 0.05, 0.14, 0xa8cc58, { rz: 0.4 });
  },
  'detail/hedgeoaks': (d) => { // standards in the hedge, at no measure
    for (const [x, z, s] of [[0, -1.4, 1], [5.2, -0.6, 0.72], [7.4, -2.2, 0.85]]) {
      const y = d.drop(x, z);
      d.cyl('wood', x, y - 0.4, z, 0.95 * s, 0.62 * s, 3.2 * s, 0x8a7656, { solid: true, n: 8 }); d.cyl('wood', x, y + 2.7 * s, z, 0.62 * s, 0.5 * s, 4.4 * s, 0x7a6848, { n: 8 });
      for (let k = 0; k < 5; k++) { const a = k * 1.26 + x; d.box('wood', x + Math.cos(a) * s, y - 0.15, z + Math.sin(a) * s, 1.1 * s, 0.4 * s, 0.35 * s, 0x7a6646, { ry: -a, rz: -0.35 }); }
      for (let k = 0; k < 6; k++) { const a = k * 1.05 + z; d.rock('leaf', x + Math.cos(a) * 2.2 * s, y + 7.4 * s + (k % 2) * 1.1, z + Math.sin(a) * 2.2 * s, 1.9 * s, k % 3 ? 0x9a9a3c : 0xc88a34, { tex: 2.5, ry: a }); }
      d.rock('leaf', x, y + 9.6 * s, z, 2.2 * s, 0xa8983c, { tex: 2.5 });
    }
  },
  'detail/sleepingwood': (d) => { // round nests of honeysuckle bark, low in the stools; in one, somebeast curled up
    for (const [x, y, z, r] of [[-0.75, 0.42, 0, 0.48], [0.55, 0.3, 0.35, 0.42], [0.35, 1.25, -0.35, 0.38]]) {
      const g = y > 1 ? 0 : d.drop(x, z);
      d.ball('leaf', x, y + g, z, r, 0xb8945a, { tex: 0.8, n: 8 }); d.ring('wood', x, y + g, z, r * 0.99, 0.035, 0x7a5a34, { rx: 1.2 }); d.ring('wood', x, y + g, z, r * 0.99, 0.035, 0xd8b878, { ry: 0.8 });
      d.cyl('wood', x, y + g - r * 0.35, z + r * 0.86, r * 0.42, r * 0.42, 0.1, 0x241a12, { rx: Math.PI / 2, n: 8 });
    }
    const g = d.drop(0.55, 0.35); d.ball('flag', 0.55, 0.3 + g, 0.72, 0.17, 0xf0a848, { sz: 0.5 }); d.ball('flag', 0.62, 0.36 + g, 0.78, 0.08, 0xffc878); d.ball('flag', 0.44, 0.24 + g, 0.79, 0.06, 0xf8d8a0);
    for (const [x, z, h] of [[-0.2, -0.5, 2.6], [0.1, -0.6, 3.1], [0.9, -0.4, 2.4], [-1.2, -0.35, 2.2]]) d.cyl('wood', x, d.drop(x, z) - 0.1, z, 0.08, 0.05, h, 0x9a7e56, { rz: (x + 0.1) * -0.12, n: 5 });
  },
  'detail/hareforms': (d) => { // three hollows the length of a hare, pressed in the grass; and no burrow
    for (const [x, z, r] of [[0, 0, 0.3], [2.1, 1.1, -0.4], [-1.9, 1.5, 0.9]]) {
      const y = d.drop(x, z); d.cyl('grass', x, y + 0.015, z, 0.8, 0.7, 0.05, 0xe8dc98, { sx: 0.62, sz: 1.25, ry: r, n: 10 });
      for (let k = 0; k < 13; k++) { const a = (k / 13) * TAU, u = Math.cos(a) * 0.72, v = Math.sin(a) * 1.25, c = Math.cos(r), n = Math.sin(r), gx = x + u * c + v * n, gz = z - u * n + v * c; d.box('leaf', gx, d.drop(gx, gz) - 0.05, gz, 0.2, 0.45 + ((k * 5) % 4) * 0.11, 0.06, k % 2 ? 0xb8b458 : 0x98a448, { ry: -a, rx: Math.sin(a) * 0.3 }); }
    }
  },
  'detail/mapfill': (d) => { // a slab of chalk with the land scratched on it, and a runner's ribbon
    d.rock('grass', 0, 0.1, 0, 0.95, 0xe8e2cc, { sy: 0.45, sz: 0.8, solid: true }); d.box('grass', 0, 0.42, 0.12, 1.35, 0.1, 0.95, 0xffffff, { rx: 0.35, tex: 4 });
    for (const [x, z, w, l, r] of [[-0.3, 0.05, 0.05, 0.6, 0.5], [0.05, 0.16, 0.05, 0.75, -0.9], [0.35, 0.02, 0.05, 0.45, 0.2]]) d.box('wood', x, 0.52 - z * 0.36, 0.1 + z, w, 0.03, l, 0x4a4a42, { ry: r, rx: 0.35 });
    d.ball('ember', 0.12, 0.53, 0.02, 0.05, 0xd84a30);
    d.cyl('wood', 0.85, -0.1, -0.25, 0.05, 0.04, 1.7, 0xc8a878, { n: 5 }); d.box('grass', 1.05, 1.32, -0.25, 0.42, 0.13, 0.03, 0xe8e8e0, { rz: -0.25 }); d.box('grass', 1.02, 1.15, -0.22, 0.36, 0.11, 0.03, 0x4a88b8, { rz: -0.5 });
  },
  'detail/granarywell': (d) => { // an old well head, its windlass gone
    for (let k = 0; k < 9; k++) { const a = (k / 9) * TAU; d.box('stone', Math.cos(a) * 0.95, d.drop(Math.cos(a), Math.sin(a)) - 0.3, Math.sin(a) * 0.95, 0.72, 1.2, 0.4, k % 2 ? 0xb8b6a4 : 0xa09e8e, { ry: -a + Math.PI / 2, solid: true }); }
    d.cyl('wood', 0, 0.45, 0, 0.8, 0.8, 0.05, 0x0c0a08, { n: 9 });
    for (const s of [-1, 1]) d.box('wood', s * 1.05, 0, 0, 0.18, 2.2, 0.18, 0x8a6e4a); d.box('wood', 0, 2.1, 0, 2.4, 0.18, 0.2, 0x9a7c54);
    for (let k = 0; k < 3; k++) d.rock('leaf', -0.7 + k * 0.6, 0.85, 0.75 - k * 0.1, 0.28, 0x5a7a3a, { sy: 0.5 });
  },
  'detail/notunnel': (d) => { // molehills, coming up to a line and stopping there
    for (const [x, z, r] of [[-1.6, 1.2, 0.5], [-0.6, 0.5, 0.42], [0.5, 1.1, 0.55], [1.5, 0.4, 0.4], [0.1, 2.0, 0.45], [-1.1, 2.3, 0.38], [1.7, 1.9, 0.5]]) { const y = d.drop(x, z); d.cyl('grass', x, y - 0.05, z, r, r * 0.35, r * 0.95, 0x8a6240, { n: 7 }); }
    for (let k = 0; k < 6; k++) { const x = -2.2 + k * 0.9; d.rock('stone', x, d.drop(x, -0.45), -0.45 + (k % 2) * 0.08, 0.2, 0xd0ccb8, { sy: 0.6 }); }
  },
  'detail/pothelm': (d) => { // upside down, as a pot sits, and dented
    d.put('grass', new THREE.SphereGeometry(0.42, 9, 5, 0, TAU, Math.PI / 2, Math.PI / 2), 0, 0.42, 0, { rz: 0.35 }, 0xe0b85c); d.ring('grass', 0.0, 0.43, 0, 0.42, 0.05, 0xf0cc70, { rx: Math.PI / 2, ry: 0, rz: 0 });
    d.cyl('wood', 0, 0.37, 0, 0.37, 0.37, 0.03, 0x2a2018, { n: 9 }); d.box('flag', 0.62, 0.4, 0, 0.42, 0.07, 0.1, 0xb89040); d.rock('flag', -0.3, 0.2, 0.3, 0.1, 0x7a5c24);
    for (let k = 0; k < 7; k++) d.box('leaf', Math.cos(k * 0.9) * 0.55, -0.05, Math.sin(k * 0.9) * 0.55, 0.08, 0.36 + (k % 3) * 0.1, 0.05, 0x9aac50, { ry: k, rz: 0.2 });
  },
  'detail/sackline': (d) => { // sacks set down in a line up the hill, grain spilt from the last
    for (const [x, z, r] of [[-1.7, 0.2, 0.1], [-0.6, 0, -0.2], [0.55, 0.15, 0.15], [1.65, -0.1, 0.5]]) { const y = d.drop(x, z); d.ball('grass', x, y + 0.42, z, 0.46, 0xd8bc84, { sy: 1.15, rz: r, n: 8, solid: true, tex: 0.9 }); d.cyl('grass', x + Math.sin(-r) * 0.5, y + 0.86, z, 0.1, 0.2, 0.22, 0xc0a068, { rz: r }); d.box('wood', x, y + 0.32, z + 0.45, 0.3, 0.24, 0.03, 0x5a3a20); }
    const y = d.drop(2.3, 0.5); d.dome('flag', 2.35, y - 0.03, 0.4, 0.4, 0xf0cc60, { sy: 0.35 });
  },
  'detail/staddlestones': (d) => { // a pair fallen beside the ones that hold, so she can see the shape close to
    d.cyl('grass', 0, -0.2, 0, 0.42, 0.26, 1.15, 0xc8c4b0, { solid: true, n: 8 }); d.cyl('grass', 0, 0.92, 0, 0.78, 0.7, 0.14, 0xd8d4c0, { n: 10 }); d.dome('grass', 0, 1.05, 0, 0.7, 0xe4e0cc, { sy: 0.45, n: 10 });
    d.cyl('grass', 1.35, d.drop(1.35, 0.5) + 0.3, 0.5, 0.62, 0.62, 0.2, 0xd4d0bc, { rz: 1.15, n: 10 }); d.cyl('leaf', 0.1, d.drop(0.1, 0.5), 0.55, 0.2, 0.05, 0.25, 0x7a9a48);
  },
  'detail/tallytoken': (d) => { // one gold token, dropped, by a notched stick
    d.box('grass', 0, -0.1, 0, 0.9, 0.24, 0.7, 0xb8b4a0, { ry: 0.2 }); d.cyl('ember', 0.08, 0.14, 0.05, 0.24, 0.24, 0.06, 0xf8c838, { n: 10, shade: 0.8 }); d.cyl('ember', 0.08, 0.2, 0.05, 0.1, 0.1, 0.02, 0x9a6c10, { n: 6 });
    d.box('wood', -0.26, 0.14, 0.06, 0.08, 0.07, 0.62, 0xc8a878, { ry: 0.5 }); for (let k = 0; k < 4; k++) d.box('wood', -0.36 + k * 0.07, 0.2, -0.1 + k * 0.11, 0.1, 0.03, 0.03, 0x4a3420, { ry: 0.5 });
  },
  'detail/tollgate': (d) => { // the tithe gate: a barred leaf standing open on its post, a box for acorns, the price in notches
    for (const x of [-1.9, 1.9]) { const y = d.drop(x, 0); d.box('wood', x, y - 0.3, 0, 0.34, 2.5, 0.34, 0x7a6040, { solid: true }); d.box('wood', x, y + 2.15, 0, 0.46, 0.14, 0.46, 0xc8a040); }
    const y = d.drop(-1.7, 0.9); for (let k = 0; k < 4; k++) d.box('wood', -1.72, y + 0.35 + k * 0.36, 1.45, 0.09, 0.14, 2.6, 0xa88654); d.box('wood', -1.72, y + 0.2, 2.65, 0.14, 1.5, 0.12, 0x7a6040); d.box('wood', -1.72, y + 0.42, 1.45, 0.07, 0.12, 2.85, 0x8a6a40, { rx: 0.42 });
    d.box('wood', 1.9, d.drop(1.9, 0.45), 0.5, 0.6, 0.8, 0.5, 0x8a6a40, { solid: true }); d.box('ember', 1.9, d.drop(1.9, 0.45) + 0.8, 0.5, 0.3, 0.02, 0.08, 0x1a120a);
    d.box('wood', 1.9, d.drop(1.9, 0) + 1.35, 0.2, 0.75, 0.55, 0.06, 0xe0c890); for (let k = 0; k < 5; k++) d.box('wood', 1.66 + k * 0.12, d.drop(1.9, 0) + 1.45, 0.25, 0.03, 0.34, 0.03, 0x4a3018, { rz: k === 4 ? 0.9 : 0 });
  },
  'detail/kindling': (d) => { // a barrow of faggots with a collector's sign over it
    d.box('wood', 0, 0.5, 0, 2.1, 0.12, 0.95, 0x9a7a4c, { solid: true }); for (const s of [-1, 1]) d.box('wood', s * 0.9, 0, 0.3, 0.12, 0.55, 0.12, 0x6a5034); d.cyl('wood', -0.7, 0.32 - 0.08, 0.56, 0.36, 0.36, 0.14, 0x7a5c38, { rx: Math.PI / 2, n: 9 });
    for (let k = 0; k < 5; k++) { const x = -0.75 + (k % 3) * 0.72 + (k > 2 ? 0.36 : 0), y = 0.86 + (k > 2 ? 0.42 : 0); for (let j = 0; j < 5; j++) d.cyl('wood', x + Math.cos(j * 1.3) * 0.13, y - 0.5 + Math.sin(j * 1.3) * 0.13, 0, 0.055, 0.045, 1.05, j % 2 ? 0x8a6c48 : 0xa88a60, { rx: Math.PI / 2, n: 5 }); d.ring('grass', x, y, 0, 0.23, 0.035, 0xd8bc70, { n: 7 }); }
    d.cyl('wood', 1.0, 0, -0.35, 0.06, 0.05, 2.3, 0x7a6040, { n: 5 }); d.box('wood', 0.65, 1.75, -0.33, 0.95, 0.5, 0.06, 0xe0c890); for (let k = 0; k < 4; k++) d.box('wood', 0.38 + k * 0.13, 1.84, -0.28, 0.03, 0.3, 0.03, 0x4a3018); d.cyl('ember', 0.95, 1.98, -0.27, 0.09, 0.09, 0.03, 0xf8c838, { rx: Math.PI / 2, n: 7 });
  },
  'detail/returning': (d) => { // where somebeast lay, and its tracks going off
    const y = d.drop(0, 0); d.cyl('grass', 0, y + 0.015, 0, 0.95, 0.85, 0.05, 0xd8cc88, { sx: 0.6, sz: 1.2, ry: 0.4, n: 10 });
    for (let k = 0; k < 12; k++) { const a = (k / 12) * TAU, x = Math.cos(a) * 0.75, z = Math.sin(a) * 1.25; d.box('leaf', x, d.drop(x, z) - 0.05, z, 0.16, 0.36 + (k % 3) * 0.12, 0.05, k % 2 ? 0x8aa848 : 0xa8bc58, { ry: -a, rx: Math.sin(a) * 0.5, rz: -Math.cos(a) * 0.5 }); }
    for (let k = 0; k < 7; k++) { const x = 0.9 + k * 0.42, z = (k % 2 ? 0.16 : -0.16) + k * 0.1; d.box('grass', x, d.drop(x, z) + 0.01, z, 0.26, 0.03, 0.14, 0x6a5434, { ry: -0.25 }); }
    d.put('grass', new THREE.SphereGeometry(0.28, 8, 4, 0, TAU, 0, Math.PI / 2), -0.75, d.drop(-0.75, 0.9) + 0.05, 0.9, { rz: 0.5 }, 0xd0a850); // its helmet, left
  },
  'detail/sapling': (d) => { // a young oak, a satchel's strap still round its foot
    const y = d.drop(0, 0); d.cyl('wood', 0, y - 0.1, 0, 0.09, 0.05, 1.7, 0x9a7a52, { rz: 0.05, n: 6 });
    for (const [x, h, z, r, c] of [[0, 1.75, 0, 0.55, 0x9ac048], [0.42, 1.35, 0.12, 0.34, 0xb0cc54], [-0.36, 1.5, -0.15, 0.36, 0x86b040]]) d.rock('leaf', x, y + h, z, r, c, { sy: 0.85, tex: 1.2 });
    d.ring('wood', 0.08, y + 0.06, 0.05, 0.32, 0.04, 0x8a5a30, { rx: Math.PI / 2 - 0.15 }); d.ball('wood', 0.42, y + 0.1, 0.3, 0.22, 0x9a6c3c, { sy: 0.55 }); d.box('ember', 0.42, y + 0.16, 0.49, 0.08, 0.08, 0.04, 0xe8c050);
  },
  'detail/tamsinpot': (d) => { // a black pot on three legs, a ladle in it, bowls set out
    for (let k = 0; k < 3; k++) { const a = (k / 3) * TAU + 0.5; d.cyl('wood', Math.cos(a) * 0.42, d.drop(Math.cos(a), Math.sin(a)) - 0.05, Math.sin(a) * 0.42, 0.045, 0.04, 2.05, 0x4a4038, { rz: Math.cos(a) * 0.4, rx: -Math.sin(a) * 0.4, n: 5 }); }
    d.ball('flag', 0, 0.78, 0, 0.42, 0x4a4650, { sy: 0.85, n: 9 }); d.ring('flag', 0, 1.02, 0, 0.36, 0.045, 0x6a6670, { rx: Math.PI / 2 }); d.cyl('flag', 0, 1.0, 0, 0.33, 0.33, 0.02, 0xc87a30, { n: 9 }); d.box('wood', 0, 1.14, 0, 0.03, 0.75, 0.03, 0x3a3430); d.cyl('wood', 0.2, 0.95, 0.05, 0.03, 0.03, 0.7, 0xc8a878, { rz: -0.5, n: 5 });
    d.box('grass', 1.1, d.drop(1.1, 0.2) - 0.05, 0.2, 0.8, 0.3, 0.6, 0xa8a494); for (const [x, z] of [[0.95, 0.1], [1.3, 0.3], [0.98, 0.38]]) d.cyl('wood', x, d.drop(1.1, 0.2) + 0.25, z, 0.09, 0.15, 0.1, 0xe0b878, { n: 8 });
  },
  'detail/kilns': (d) => { // red brick, round-shouldered, the fire showing in its mouth
    for (const [x, s] of [[-0.75, 1], [0.95, 0.78]]) {
      d.cyl('stone', x, 0, -0.3, 0.86 * s, 0.8 * s, 1.0 * s, 0xc85a3a, { solid: true, n: 9, tex: 0.9 }); d.dome('stone', x, 1.0 * s, -0.3, 0.8 * s, 0xd86a44, { sy: 0.75, n: 9, tex: 0.9 }); d.cyl('stone', x, 1.5 * s, -0.3, 0.24 * s, 0.2 * s, 0.6 * s, 0xb04c30, { n: 7, tex: 0.9 });
      d.box('ember', x, 0.1, -0.3 + 0.8 * s, 0.5 * s, 0.55 * s, 0.1, 0xff8a2a, { shade: 1.25 }); d.ring('stone', x, 0.36 * s, -0.3 + 0.86 * s, 0.33 * s, 0.07, 0x8a3a28, { n: 8 });
    }
    for (let k = 0; k < 3; k++) d.box('stone', 1.75, k * 0.16, 0.4, 0.5 - k * 0.1, 0.15, 0.3, 0xd87050, { ry: k });
    for (const [x, c] of [[0.05, 0xe8d8b0], [0.3, 0xc84a30]]) { d.cyl('flag', x, 0, 0.75, 0.1, 0.16, 0.26, c, { n: 8 }); }
  },
  'detail/flintpicks': (d) => { // antler, worn at the tips, on a spill of flint
    for (let k = 0; k < 7; k++) d.rock('flag', Math.cos(k * 2.3) * 0.6, 0.1 + (k % 2) * 0.1, Math.sin(k * 2.3) * 0.4, 0.2 + (k % 3) * 0.06, k % 2 ? 0x3a3e48 : 0xd8d4c8, { ry: k });
    for (const [x, r] of [[-0.35, 0.35], [0.3, -0.25]]) { d.cyl('flag', x, 0.1, 0.05, 0.075, 0.055, 1.25, 0xf0e0b8, { rz: r, rx: -0.25, n: 6 }); d.cyl('flag', x + 0.2 - r * 0.7, 0.98, -0.28, 0.06, 0.015, 0.55, 0xe0cc9c, { rz: -1.2 + r, n: 5 }); d.cyl('flag', x - r * 0.2, 0.42, 0.2, 0.045, 0.01, 0.35, 0xe0cc9c, { rx: 1.2, n: 5 }); }
  },
  'detail/delvingslines': (d) => { // a low square mouth, and the tunnel going straight away from her, a lamp far down it
    const w = 1.9, h = 1.9; for (const s of [-1, 1]) d.box('stone', s * (w / 2 + 0.2), 0, 0, 0.42, h + 0.1, 0.42, 0xd8d2bc, { solid: true }); d.box('stone', 0, h, 0, w + 0.9, 0.42, 0.5, 0xe4dec8);
    // drawn small and smaller, one frame inside another, so the wall behind it reads as distance
    for (let k = 0; k < 6; k++) { const f = 1 - k * 0.15, c = Hex(0x9a927c).multiplyScalar(Math.pow(0.66, k + 0.5)).getHex(); d.box('stone', 0, (1 - f) * 0.62, -0.02 + k * 0.012, w * f, h * f, 0.02, c, { shade: 0.8 }); }
    d.box('ember', 0, 0.72, 0.075, 0.13, 0.17, 0.02, 0xffa840, { shade: 1 }); d.box('stone', 0, 0.01, 0.35, w - 0.2, 0.03, 0.7, 0xb8b29c);
  },
  'detail/potheap': (d) => { // helms, heaped for the forge
    for (const [x, y, z, a, b] of [[-0.6, 0, 0, 0.3, 0], [0.1, 0, 0.35, -0.6, 0.4], [0.7, 0, -0.1, 0.9, 0], [-0.2, 0.05, -0.4, -0.3, 0.6], [-0.25, 0.42, 0, 1.4, 0.3], [0.35, 0.45, -0.05, -0.9, 0.5], [0.05, 0.8, -0.1, 0.4, -0.3]]) { d.dome('grass', x, y + 0.08, z, 0.36, y > 0.3 ? 0xe8c068 : 0xc89a48, { rz: a, rx: b, n: 8 }); d.ring('grass', x, y + 0.08, z, 0.36, 0.035, 0x8a6424, { rx: Math.PI / 2 + b, ry: 0, rz: a, n: 8 }); }
  },
  'detail/goldtool': (d) => { // a hammer cast in bell-bronze, stood on its head on a block of stone
    d.box('grass', 0, 0, 0, 0.95, 0.62, 0.75, 0xb8b4a0, { solid: true, ry: 0.15 }); d.box('grass', 0, 0.6, 0, 1.05, 0.12, 0.85, 0xcac6b2, { ry: 0.15 });
    d.box('ember', 0, 0.72, 0, 0.62, 0.24, 0.26, 0xf8c840, { ry: 0.35, shade: 0.62 }); for (const s of [-1, 1]) d.box('ember', s * 0.27, 0.69, s * -0.1, 0.12, 0.3, 0.32, 0xffdc68, { ry: 0.35, shade: 0.7 });
    d.cyl('wood', 0, 0.9, 0, 0.05, 0.06, 0.95, 0xa8743c, { rx: 0.12, rz: -0.1, n: 6 }); d.cyl('ember', 0.09, 1.8, 0.11, 0.07, 0.07, 0.07, 0xf0b840, { rx: 0.12, rz: -0.1, n: 6 });
  },
  'sign/springhead': (d) => { // a stone set up by the water, one long wavy line cut in it, and the writing under
    d.box('grass', 0, -0.1, 0, 1.25, 1.55, 0.34, 0xb8bcaa, { solid: true }); d.dome('grass', 0, 1.43, 0, 0.62, 0xc8ccba, { sz: 0.27, sy: 0.6 });
    for (let k = 0; k < 7; k++) d.box('ember', -0.45 + k * 0.15, 1.12 + (k % 2 ? -0.03 : 0.03), 0.175, 0.2, 0.07, 0.03, 0x5ac0e0, { rz: k % 2 ? 0.65 : -0.65 });
    for (let k = 0; k < 3; k++) d.box('wood', 0, 0.42 + k * 0.19, 0.175, 0.8 - (k % 2) * 0.2, 0.06, 0.02, 0x3e4038);
    d.rock('leaf', 0.6, 0.05, 0.2, 0.25, 0x6a9a50, { sy: 0.5 });
  },
  'detail/sling': null, 'detail/chalkfigure': null, 'detail/inscription': null,
};
/** A book lying open on a stand; closed: a fat one, for the kitchen's. */
const stand = (d, cover, page = 0xfff4d8, table = false) => {
  const draw = d.box; if (table) d = { ...d, box: (m, x, y, ...r) => draw(m, x, y - 0.76, ...r) }; else { d.cyl('wood', 0, 0, 0, 0.2, 0.09, 0.95, 0x8a6a44, { n: 6, solid: true }); d.cyl('wood', 0, 0, 0, 0.34, 0.28, 0.1, 0x7a5c3a, { n: 7 }); }
  d.box('wood', 0, 0.92, 0, 1.05, 0.08, 0.72, cover, { rx: 0.42 });
  for (const s of [-1, 1]) { d.box('grass', s * 0.24, 0.98, 0, 0.46, 0.07, 0.62, page, { rx: 0.42, rz: s * 0.09, tex: 4 }); for (let k = 0; k < 4; k++) d.box('wood', s * 0.24, 1.055 + 0.05 * k - 0.075, 0.18 - k * 0.12, 0.32 - (k % 2) * 0.08, 0.012, 0.03, 0x6a5a48, { rx: 0.42 }); }
};
/** The Library's shelf in the hall, with room left on it for one more. */
const GAP = { x: 0.34, y: 0.86 };
const bookcase = (d) => {
  const wood = 0x8a6440, SPINES = [0x2e4022, 0x5a2c18, 0x22364c, 0x6e5420, 0x40223a, 0x34483e, 0x6a3420];
  for (const q of [-1, 1]) d.box('wood', q * 1.06, 0, 0, 0.1, 1.95, 0.5, wood, { solid: true }); d.box('wood', 0, 0, -0.22, 2.1, 1.9, 0.06, 0x5c4028);
  for (const y of [0.1, 0.78, 1.44, 1.92]) d.box('wood', 0, y, 0, 2.16, 0.07, 0.5, wood, { solid: true });
  for (let r = 0; r < 3; r++) for (let x = -0.96, k = r * 3; x < 0.94; k++) {
    const w = 0.11 + ((k * 7) % 4) * 0.025, h = 0.4 + ((k * 5) % 4) * 0.04, y = [0.17, 0.85, 1.51][r] ; if (r === 2 && x > 0.3) { d.box('ember', 0.62, y, 0.04, 0.55, 0.14, 0.36, 0x4c2218); d.box('ember', 0.6, y + 0.14, 0.03, 0.48, 0.12, 0.34, 0x2c4036, { ry: 0.12 }); break; }
    if (r === 1 && x + w > GAP.x - 0.13 && x < GAP.x + 0.13) { x = GAP.x + 0.14; continue; }
    d.box('ember', x + w / 2, y, 0.05, w - 0.012, r === 2 ? Math.min(h, 0.36) : h, 0.34, SPINES[k % 7], { rz: k % 6 === 5 ? -0.1 : 0 }); x += w;
  }
};
const STONES = { // the 2D game's stones, by shape
  tall: (d) => { d.box('grass', 0, -0.2, 0, 0.95, 1.55, 0.32, 0xb8b4a0, { solid: true, rz: 0.05 }); d.box('grass', 0, 0.42, 0.15, 0.68, 0.72, 0.05, 0x9a9684, { rz: 0.05 }); for (let k = 0; k < 4; k++) d.box('wood', -0.02, 0.52 + k * 0.15, 0.185, 0.5 - (k % 2) * 0.14, 0.045, 0.02, 0x4a463c, { rz: 0.05 }); },
  sunk: (d) => { d.box('grass', 0, -0.35, 0, 1.25, 0.85, 0.36, 0xb8b4a0, { solid: true, rz: -0.16, rx: -0.12 }); for (let k = 0; k < 2; k++) d.box('wood', 0.02, 0.2 + k * 0.15, 0.17 - k * 0.02, 0.8 - k * 0.2, 0.05, 0.03, 0x4a463c, { rz: -0.16 }); for (let k = 0; k < 6; k++) d.box('leaf', -0.6 + k * 0.24, -0.05, 0.26, 0.09, 0.3 + (k % 3) * 0.1, 0.05, 0x9ab450, { rz: (k % 2) * 0.3 }); },
  board: (d) => { d.box('wood', 0, -0.2, 0, 0.18, 2.0, 0.18, 0x7a6040, { solid: true }); d.box('wood', 0.05, 1.05, 0.12, 1.35, 0.7, 0.07, 0xc8a870, { rz: 0.13 }); for (let k = 0; k < 3; k++) d.box('wood', 0.02 + k * 0.02, 1.2 + k * 0.17, 0.17, 0.95 - k * 0.15, 0.06, 0.02, 0x3a2818, { rz: 0.13 }); },
  post: (d) => { d.box('wood', 0, -0.2, 0, 0.42, 2.1, 0.42, 0x9a7c54, { solid: true }); d.box('wood', 0, 1.88, 0, 0.56, 0.14, 0.56, 0xc8a040); for (let k = 0; k < 6; k++) d.box('wood', 0, 0.65 + k * 0.18, 0.215, 0.28 - (k % 2) * 0.08, 0.05, 0.02, 0x2a1a0e); },
  pellets: (d) => { for (let k = 0; k < 11; k++) { const a = k * 2.4, r = 0.75 * Math.sqrt((k + 0.4) / 11), x = Math.cos(a) * r, z = Math.sin(a) * r; d.ball('grass', x, d.drop(x, z) + 0.12 + (k < 4 ? 0.2 : 0), z, 0.17, k % 3 ? 0xe8e4d8 : 0xb8b0a0, { sz: 1.5, ry: a, n: 6, m: 4 }); } for (const [x, z] of [[0.3, 0.6], [-0.55, 0.3]]) d.cyl('flag', x, d.drop(x, z) + 0.05, z, 0.03, 0.03, 0.35, 0xf8f4e8, { rz: Math.PI / 2, ry: x * 4, n: 4 }); },
};

export default function make(X) {
  const { G, P, lib, body, bus, ui, scene, mats } = X;
  const layer = new THREE.Group(); scene.add(layer);
  const lm = lib.landmarks, H = lib.hall, a = lib.anchors;
  const dist = (p, r = P.pos) => Math.hypot(p.x - r.x, p.z - r.z);
  const known = (id) => G.w.facts.has(`${knowOf(id)}\u0000holder`);

  // ---------------------------------------------------------------- where things are
  // [x, z, face]: only for what lib.spots doesn't hold yet.
  const AT = { 'book/recipes': [H.x1 - 0.9, H.z0 - 0.7, -2.4] };
  const floorAt = (x, z, y) => { const h = X.floorBelow(x, y + 1.5, z, 7); return h ? h.point.y : null; };
  function spot(id, place, fallback) {
    const s = X.spot(id, place), at = s.guess ? fallback || AT[id] : null;
    if (!at) return { pos: s.pos.clone(), face: s.face ?? 0, guess: !!s.guess, drawn: !!s.drawn };
    const [x, z, face = 0, y, hung] = at; if (hung) return { pos: new THREE.Vector3(x, y, z), face };
    const surface = X.world.places[place]?.level === 'level/surface', y0 = y ?? (surface ? lib.height(x, z) : a[place].y);
    return { pos: new THREE.Vector3(x, floorAt(x, z, y0) ?? y0, z), face };
  }

  // ---------------------------------------------------------------- what stays put, in one go
  const B = new Builder();
  const draw = (s, fn, place) => { const surface = X.world.places[place]?.level === 'level/surface' && !(s.pos.x > H.x0 && s.pos.x < H.x1 && s.pos.z > H.z0 && s.pos.z < H.z1); fn(pen(B, mats, { pos: s.pos, face: s.face, height: surface ? lib.height : null })); };
  // The sapling stands "where your satchel fell a second time", so only once it has (custom/falling names each fall).
  const LATER = { 'detail/sapling': () => !!G.one('event/fall2', 'kind') || known('detail/sapling') };
  const WIDE = { 'detail/sackline': 2.4, 'detail/kindling': 1.3, 'detail/stumps': 0.6 };
  const sights = []; // { id, kind, place, pos, r, label }
  const subjects = (test) => { const out = new Set(); for (const k of G.w.facts.keys()) { const s = k.slice(0, k.indexOf('\u0000')); if (test(s)) out.add(s); } return [...out].sort(); };
  for (const id of subjects((s) => s.startsWith('detail/') || s.startsWith('sign/'))) {
    const place = G.one(id, 'at'); if (!place || !a[place]) continue;
    const s = spot(id, place), fn = PROPS[id];
    if (id === 'detail/delvingslines') { // a mouth in the wall, so to the wall it goes
      const from = s.pos.clone().setY(s.pos.y + 1), away = Math.min(6, X.clearTo(from, from.clone().add(new THREE.Vector3(-Math.sin(s.face) * 6, 0, -Math.cos(s.face) * 6))));
      if (away < 5.9) s.pos.add(new THREE.Vector3(-Math.sin(s.face), 0, -Math.cos(s.face)).multiplyScalar(away - 0.12));
    }
    if (WIDE[id]) for (let k = 0; k < 6; k++) { // a long prop comes forward till it's clear of what already stands there
      const w = WIDE[id], c = s.pos.clone().setY(s.pos.y + 0.9), rx = Math.cos(s.face) * w, rz = -Math.sin(s.face) * w;
      if (X.clearTo(new THREE.Vector3(c.x - rx, c.y, c.z - rz), new THREE.Vector3(c.x + rx, c.y, c.z + rz)) > w * 2 - 0.05) break;
      s.pos.x += Math.sin(s.face) * 0.8; s.pos.z += Math.cos(s.face) * 0.8; s.pos.y = floorAt(s.pos.x, s.pos.z, s.pos.y) ?? s.pos.y;
    }
    let later = null; // a thing that isn't there from the start is a mesh of its own
    if (fn && !s.drawn && LATER[id]) { const own = new Builder(); fn(pen(own, mats, { pos: s.pos, face: s.face, height: lib.height })); later = own.meshes(); for (const m of later) layer.add(m); } else if (fn && !s.drawn) draw(s, fn, place);
    sights.push({ id, kind: id.startsWith('sign/') ? 'sign' : 'detail', place, pos: s.pos, face: s.face, later, r: { 'detail/chalkfigure': 5, 'detail/hedgeoaks': 3.4, 'detail/emptyautumn': 3, 'detail/tollgate': 3 }[id] || 2.5, label: WORDS.look[id] ? say(WORDS.look[id]) : id.split('/').pop() });
  }

  // Books. Every one the facts place in the Library or its stacks lies open for everybeast; the lectern's is main.js's.
  const books = [];
  const COVERS = { 'book/calendar': 0x4a6a3a, 'book/recipes': 0xa8502c };
  for (const id of subjects((s) => s.startsWith('book/') && s !== 'book/mistwood' && s !== 'book/ledger')) {
    const place = G.one(id, 'at'); if (place !== LIBRARY && place !== STACKS) continue;
    const n = books.length, sh = lib.stacks, s = spot(id, place, AT[id] || (place === STACKS ? [sh.x0 + 5 + n * 2.6, a[STACKS].z + (n % 2 ? 2.6 : -2.6), n % 2 ? Math.PI : 0] : null));
    // the land may give it a table's height: on the table, then, or on a stand of its own if there's no table there
    const under = X.floorBelow(s.pos.x, s.pos.y + 0.2, s.pos.z, 4)?.point.y ?? s.pos.y, table = s.pos.y - under < 0.3 && under - a[place].y > 0.5; s.pos.y = under;
    if (!s.drawn) draw(s, (d) => stand(d, COVERS[id] ?? 0x5a4a7a, undefined, table), place);
    books.push({ id, kind: 'book', place, pos: s.pos, face: s.face, r: 2.1, label: X.thing(id) });
  }

  // The 2D game's stones. Words only: the facts say nothing about them, so nothing is fired and nothing hangs on them.
  const stones = [
    ['boundary', 'place/hedge', 'tall', [44.2, 31, -Math.PI / 2]], ['barrow', 'place/barrows', 'tall', [cellX(1.05), cellZ(1.05), 0.3]], ['post', 'place/hillfoot', 'post', [76, 4.6, -Math.PI / 2]],
    ['lammas', 'place/lammas', 'sunk', [cellX(5.35), cellZ(6.2), 0]], ['door', LIBRARY, 'sunk', [-43.4, 7.4, Math.PI / 2]], ['board', 'place/fields', 'board', [cellX(4) + 5, cellZ(3.5) - 4.4, Math.PI / 2]],
    ['pellets', 'place/barnloft', 'pellets', lib.arenas?.['place/barnloft'] && [lib.arenas['place/barnloft'].center.x - 5.6, lib.arenas['place/barnloft'].center.z + 5.2, 2.2, a['place/barnloft'].y]],
  ].filter(([, place, , at]) => a[place] && at).map(([k, place, shape, at]) => { const s = spot(`stone/${k}`, place, at); draw(s, STONES[shape], place); return { id: k, kind: 'stone', place: X.regionOf(s.pos.clone().setY(s.pos.y + 0.1)) || place, pos: s.pos, face: s.face, r: 2.5, label: say(WORDS.stone[k]) }; });

  // The shelf the ledger ends on: "Put it on the shelf with the others."
  const shelf = { pos: new THREE.Vector3(H.x1 - 0.6, 0.04, (H.z0 + H.z1) / 2 + 1.7), face: -Math.PI / 2 }; draw(shelf, bookcase, LIBRARY); B.feelBox(shelf.pos.x, shelf.pos.y, shelf.pos.z, 2.1, 1.95, 0.5, shelf.face); // the books are felt too: a talk with Rue was seen from in among them, 12-26
  stones.push({ id: 'gap', kind: 'stone', place: LIBRARY, pos: shelf.pos, face: shelf.face, r: 2, label: say(WORDS.stone.gap) });
  const led = lib.spots?.['book/ledger'], underLed = led && !led.drawn ? floorAt(led.pos.x, led.pos.z, led.pos.y) : null; // the desk it's kept on, if the land only said how high
  if (underLed !== null && led.pos.y - underLed > 0.5) draw({ pos: led.pos.clone().setY(underLed), face: led.face }, (d) => { const h = led.pos.y - underLed; d.box('wood', 0, h - 0.12, 0, 1.7, 0.12, 0.95, 0x9a7448, { solid: true }); d.box('wood', 0, h - 0.34, 0, 1.5, 0.22, 0.8, 0x7a5834); for (const q of [-1, 1]) for (const r of [-1, 1]) d.box('wood', q * 0.72, 0, r * 0.36, 0.12, h - 0.1, 0.12, 0x6a4c2c); d.cyl('wood', -0.55, 0, 0.95, 0.24, 0.24, 0.5, 0x7a5834, { n: 7 }); d.cyl('flag', 0.6, h, -0.2, 0.09, 0.07, 0.14, 0x3a4048, { n: 6 }); d.box('leaf', 0.63, h + 0.12, -0.22, 0.04, 0.42, 0.1, 0xf4f0e0, { rz: -0.4 }); }, 'place/granary');

  for (const m of B.meshes()) layer.add(m);
  if (B.solid.length) X.ground.push({ bvh: B.bvh() });
  const looks = [...sights, ...books, ...stones];

  // ---------------------------------------------------------------- what comes and goes
  const dull = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, emissive: 0x1c1812 });
  const lit = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false });
  // a soft round light, 32 texels across, laid over a thing: real lights would cost every surface in the world
  const glowTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 32; const g = c.getContext('2d'), r = g.createRadialGradient(16, 16, 0, 16, 16, 16); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.35, 'rgba(255,255,255,0.42)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 32, 32); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
  const plane = new THREE.PlaneGeometry(1, 1), haloMat = new Map();
  const thin = (sh) => { // close to the lens it's nothing: in a talk by what he dropped, the lens stands in it, and her face was all gold
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vNear;').replace('#include <project_vertex>', '#include <project_vertex>\nvNear = length(mvPosition.xyz);');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vNear;').replace('#include <dithering_fragment>', '#include <dithering_fragment>\ngl_FragColor.a *= smoothstep(1.5, 4.5, vNear);');
  };
  const halo = (hex) => { if (!haloMat.has(hex)) { const m = new THREE.MeshBasicMaterial({ map: glowTex, color: hex, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }); m.onBeforeCompile = thin; haloMat.set(hex, m); } return haloMat.get(hex); };
  const made = new Map(); // geometry by kind, built once
  const shape = (key, def) => { if (!made.has(key)) made.set(key, { dull: figure(def.dull), lit: def.lit ? figure(def.lit) : null, halo: def.halo, hold: def.hold || 1, tall: def.tall || 0.8, lean: def.lean, sink: def.sink || 0, tip: def.tip || 0 }); return made.get(key); };
  function body3(sh) { // a mesh of it, its light and its halo
    const g = new THREE.Group(); g.add(new THREE.Mesh(sh.dull, dull)); if (sh.lit) g.add(new THREE.Mesh(sh.lit, lit));
    return g;
  }
  const shapeOf = (id) => {
    if (id.startsWith('piece/')) { const name = (G.one(id, 'name') || '').replace("Mercy's ", ''), k = PIECES[name] ? name : PIECE_OF[id] || 'Crown'; return shape(k, { dull: PIECES[k], halo: [0xffc040, 2.4, 0.35], hold: 1, tall: 0.7 }); }
    return shape(id, TOOLS[id] || TOOLS.bundle);
  };
  const faced = []; // halos to turn to the camera
  const addHalo = (parent, h, y) => { const m = new THREE.Mesh(plane, halo(h[0])); m.position.y = y ?? h[2]; m.scale.setScalar(h[1]); m.renderOrder = 3; parent.add(m); faced.push(m); return m; };

  // Tools, pieces of Mercy and the ledger: lying wherever the world says they are.
  const lying = new Map(); // id -> { id, kind, place, pos, g, f }
  const fell = (who) => body.flag(`finds/fell/${who}`); // where a captain went down, so what it dropped is there
  bus.on('down', ({ foe }) => { if (foe?.node?.startsWith('captain/') && foe.pos) body.flag(`finds/fell/${foe.node}`, [foe.pos.x, foe.pos.y, foe.pos.z, foe.r || 0.5].map((n) => +n.toFixed(2))); });
  const HIS = { 'tool/billhook': 'captain/gnaw', 'tool/mattock': 'captain/ninefold', 'book/ledger': 'captain/tally' };
  const dropper = (id) => (id.startsWith('piece/') ? `captain/${id.split('/')[1]}` : HIS[id]);
  /** What she's been by and hasn't got: whatever a captain she has beaten let fall, and the jackdaws' call, once she's been up. [{ id, name, place, pos }] */
  const leftLying = () => [...lying.values()].filter((t) => (dropper(t.id) ? G.one(dropper(t.id), 'beaten') === YES : t.id === 'tool/call' && body.flag('came/place/tower')) && !(t.place === LIBRARY)).map((t) => ({ id: t.id, name: t.kind === 'piece' ? G.one(t.id, 'name') : say(WORDS.whose[t.id]), place: t.place, pos: t.pos }));
  function rest(id, place) {
    const cap = dropper(id);
    const set = lib.spots?.[id]; if (set) return { pos: set.pos.clone(), face: set.face ?? 0 };
    const at = cap && fell(cap), side = Math.max(0.75, (at?.[3] || 0) + 0.6) * (id.startsWith('piece/') ? 1 : -1); // clear of him, however big he sits
    if (at) for (const [dx, dz] of [[side, 0], [0, side], [-side, 0], [0, 0]]) {
      const x = at[0] + dx, z = at[2] + dz, y = floorAt(x, z, at[1]), p = new THREE.Vector3(x, y ?? 0, z), wet = lib.waterAt(x, z);
      if (y !== null && Math.abs(y - at[1]) < 3 && (wet === null || y > wet - 0.3) && X.regionOf(p) === place) return { pos: p, face: 0 };
    }
    if (id === 'tool/call') { const r = lib.rope.topAt, t = lib.tower, v = new THREE.Vector3(t.x - r.x, 0, t.z - r.z).setLength(3.4); return { pos: new THREE.Vector3(t.x + v.x, t.top, t.z + v.z), face: Math.atan2(-v.x, -v.z) }; }
    if (AT[id]) return spot(id, place);
    // nothing says where it fell: near the middle of the place, a pace to one side, so a tool and a piece don't share a spot
    const c = lib.arenas?.[place]?.center || a[place];
    for (const r of [1.6, 3, 5]) for (let k = 0; k < 6; k++) {
      const an = (side < 0 ? 3.6 : 0.4) + k * 1.05, x = c.x + Math.sin(an) * r, z = c.z + Math.cos(an) * r, y = floorAt(x, z, c.y), p = new THREE.Vector3(x, y ?? 0, z), wet = lib.waterAt(x, z);
      if (y !== null && Math.abs(y - c.y) < 1.5 && (wet === null || y > wet - 0.3) && X.regionOf(p) === place) return { pos: p, face: 0 };
    }
    return { pos: c.clone(), face: 0 };
  }
  function lay(id, place) {
    const s = rest(id, place), sh = shapeOf(id), g = body3(sh), kind = id.split('/')[0];
    g.position.copy(s.pos); g.rotation.y = s.face;
    const inner = g.children.slice(0, sh.lit ? 2 : 1);
    if (sh.lean) for (const m of inner) { m.rotation.set(...sh.lean); m.position.y = sh.sink * Math.cos(sh.lean[2] - (sh.sink ? Math.PI : 0)) - 0.12; }
    const h = sh.halo && addHalo(g, sh.halo);
    layer.add(g);
    lying.set(id, { id, kind, place, pos: s.pos, g, h, inner, sh, y: s.pos.y, f: { machine: 'custom/taking', transition: 'take', params: { who: PAGE, place, thing: id } } });
  }
  function lift(id) { const t = lying.get(id); if (!t) return; layer.remove(t.g); if (t.h) faced.splice(faced.indexOf(t.h), 1); lying.delete(id); }

  // ---------------------------------------------------------------- the held moment
  // What she has just taken, up in her paws, and the lens come round close and low to where there's nothing between it and the
  // two of them, her face and the thing: no wall, and nobeast's back. (Mercy's Crown went up behind Gnaw, 12-26.) She turns to
  // it. A press or a step has it over with, and in a fight the camera stays where it's wanted.
  const heldAt = new THREE.Group(); heldAt.visible = false; layer.add(heldAt);
  let held = null, heldHalo = null, feet;
  const eye = new THREE.Vector3(), look = new THREE.Vector3(), mainEye = new THREE.Vector3(), mainQ = new THREE.Quaternion();
  const shot = (camera) => { // eased in and out of main.js's own camera; or if that'd be through somebeast, a cut
    if (!held) return;
    const k = Math.min(1, held.t / 0.45, (held.end - held.t) / 0.4), w = held.cut ? +(k > (held.t < 0.5 ? 0.25 : 0.5)) : k * k * (3 - 2 * k);
    mainEye.copy(camera.position); mainQ.copy(camera.quaternion); if (!w) return;
    camera.position.copy(eye).lerp(look, Math.min(0.09, held.t * 0.03)); camera.lookAt(look); if (w >= 1) return; // (it draws in, slowly)
    held.q.copy(mainQ).slerp(camera.quaternion, w); camera.position.lerp(mainEye, 1 - w); camera.quaternion.copy(held.q);
  };
  const ray = new THREE.Raycaster(), box = new THREE.Box3(), r0 = new THREE.Vector3(), r1 = new THREE.Vector3();
  /** Whoever's near enough to be in the way, as they're drawn. */
  function about() {
    const S = X.sys, out = new Set(), add = (o, p) => { if (o?.visible && p && dist(p) < 9) out.add(o); };
    for (const c of S.captains?.all?.values() || []) add(c.rest?.root, c.restPos); for (const b of S.companions?.all?.values() || []) add(b.rig?.root, b.pos); for (const b of S.people?.cast || []) if (b.at) add(b.rig?.root, b.at.pos);
    for (const o of X.crews.layer?.children || []) add(o, o.position); for (const f of S.combat?.foes || []) add(f.rig?.root, f.pos); return [...out];
  }
  const meets = (all, from, to) => { ray.set(from, r1.subVectors(to, from).normalize()); ray.near = 0; ray.far = from.distanceTo(to) - 0.05; return ray.intersectObjects(all, true).length > 0; };
  /** Where the lens stands for it: tried all the way round her, from the side it's on, near and nearer. false: there's nowhere. */
  function frame(g) {
    heldAt.scale.setScalar(1); heldAt.updateMatrixWorld(true); box.setFromObject(g); const high = box.max.y - heldAt.position.y + 1.85, wide = Math.max(0.55, box.max.x - heldAt.position.x, heldAt.position.x - box.min.x, box.max.z - heldAt.position.z, heldAt.position.z - box.min.z);
    const T = Math.tan((X.camera.fov * Math.PI) / 360); let top = high, tall = 0, D = 0; // (the near side of a ring held up is nearer the lens than she is, and stands higher in the picture)
    for (let k = 0; k < 4; k++) { tall = Math.max((top - 0.4) / 0.76, (wide * 2.5) / X.camera.aspect); D = tall / 2 / T; top = Math.max(high, 0.85 + (Math.min(high, 2.05) - 0.85) * D / (D - wide)); }
    const mid = P.pos.y + 0.42 + tall / 2, all = about(), C = X.camera.position, was = Math.atan2(C.x - P.pos.x, C.z - P.pos.z); // (over the top of it, a fifth of the picture for its name)
    const chest = new THREE.Vector3(P.pos.x, P.pos.y + 0.95, P.pos.z), up = new THREE.Vector3(P.pos.x, P.pos.y + 1.75, P.pos.z), low = new THREE.Vector3(), e = new THREE.Vector3(); let best = null;
    const sees = (a, b) => X.clearTo(a, b) >= a.distanceTo(b) - 0.02, half = T * 0.62; // (and somebeast's shoulder right against the glass, at either side of it, is nearly as bad as one in front)
    for (const near of [1, 0.84, 0.7]) for (const h of [0.85, 1.35]) for (let k = 0; k < 16; k++) {
      const off = (k % 2 ? 1 : -1) * Math.ceil(k / 2) * (Math.PI / 8), a = was + off, d = D * near, cost = 1.1 * (1 - near) + 0.2 * (h > 1) + 0.11 * Math.abs(off); if (best && cost >= best.v) continue;
      e.set(P.pos.x + Math.sin(a) * d, P.pos.y + h, P.pos.z + Math.cos(a) * d); const f = X.floorBelow(e.x, e.y + 0.8, e.z, 7), w = lib.waterAt(e.x, e.z); e.y = Math.max(e.y, f ? f.point.y + 0.4 : -99, w === null ? -99 : w + 0.3); if (e.y > mid + 0.6) continue;
      if (!sees(chest, low.set(P.pos.x + Math.sin(a) * (d + 0.3), P.pos.y + 0.95, P.pos.z + Math.cos(a) * (d + 0.3))) || !sees(chest, e) || !sees(up, e) || X.crossed?.(chest, e)) continue; // (a room's walls aren't all felt as high as this)
      const sx = Math.cos(a), sz = -Math.sin(a); let bad = 0; for (const [x, y] of [[0, 1.05], [0, 1.85], [0, high - 0.05], [-wide * 0.8, 1.8], [wide * 0.8, 1.8], [-0.35, 0.7], [0.35, 0.7]]) if (meets(all, e, r0.set(P.pos.x + sx * x, P.pos.y + y, P.pos.z + sz * x))) bad++;
      const n = d * 0.62; for (const x of [-1, 1]) for (const y of [-0.45, 0.6]) if (meets(all, e, r0.set(e.x - Math.sin(a) * n + sx * x * half * X.camera.aspect * n, e.y + (y * half + (mid - e.y) / d) * n, e.z - Math.cos(a) * n + sz * x * half * X.camera.aspect * n))) bad += 0.3;
      const v = cost + bad; if (!best || v < best.v) best = { v, bad, a, eye: e.clone() };
    }
    if (!best) return false; eye.copy(best.eye); look.set(P.pos.x, mid, P.pos.z); held.yaw = best.a; held.turn = best.a + Math.max(-0.35, Math.min(0.35, turnBy(best.a, P.face))); held.cut = best.eye.distanceTo(C) > 9 || !sees(best.eye, C) || meets(all, best.eye, C); return true;
  }
  // Its name is all that's said. What it's for is in the satchel, and she'll have the use of it soon enough.
  function raise(sh, big, turnTo = true, piece = false) {
    if (held) endHeld();
    heldAt.clear(); const g = body3(sh); g.scale.setScalar(sh.hold); heldAt.add(g); heldAt.userData.g = g; g.position.y = sh.tip ? 0 : (-sh.tall * sh.hold) / 2; g.rotation.set(sh.tip, 0, 0, 'YXZ'); // a flat thing is tipped up to be seen
    if (heldHalo) faced.splice(faced.indexOf(heldHalo), 1); heldHalo = addHalo(heldAt, [0xffe090, 2.6, 0]);
    held = { t: 0, end: piece ? 3.6 : 2.9, yaw: P.face, turn: null, cut: false, wait: piece, q: new THREE.Quaternion() }; heldAt.visible = true; heldAt.position.set(P.pos.x, P.pos.y + 1.85, P.pos.z);
    if (turnTo && !X.view && !X.sys.combat?.inFight && P.mode === 'walk' && frame(g)) X.view = shot;
    if (big) ui.notice(big);
  }
  function endHeld() { held = null; heldAt.visible = false; if (X.view === shot) X.view = null; if (X.wade === feet) X.wade = undefined; feet = undefined; }
  /** She has pressed for something: that's enough of it. (ui.js asks, so that press isn't also the next thing's.) */
  function putBy() { if (!held || X.view !== shot || held.t < 0.35) return false; held.end = Math.min(held.end, held.t + 0.3); return true; }
  bus.on('spared', () => { if (held) endHeld(); }); // (the talk would hold it there over her head till he'd done)

  // A tool can also come from somebeast's hand (the rope, the coracle, the blade). Whoever gives it says their piece first.
  let carries = null, waiting = [];
  const TOOLIDS = Object.keys(TOOLS).filter((k) => k.startsWith('tool/'));
  const moment = (id) => {
    const w = WORDS.tool[id], piece = id.startsWith('piece/');
    const big = piece ? G.one(id, 'name') || say(WORDS.piece) : w ? w[0] : Cap(X.thing(id));
    const up = ui.state?.notice; // if the giver has already put its name on the glass, only the lifting is left to do
    raise(shapeOf(id), up && up.big?.toLowerCase().includes(id.split('/')[1]) ? '' : big, true, piece);
    bus.emit(piece ? 'piece' : 'find', { id, kind: piece ? 'piece' : id.split('/')[0] });
  };

  // ---------------------------------------------------------------- motes: chips, leaves, dust, and the sign of a thing understood
  const MOTES = 72, motes = Array.from({ length: MOTES }, () => ({ on: false, p: new THREE.Vector3(), v: new THREE.Vector3(), t: 0, life: 1, size: 0.1, g: 0, spin: 0, to: false }));
  const moteMat = new THREE.MeshBasicMaterial({ color: 0xffffff }), moteMesh = new THREE.InstancedMesh(new THREE.TetrahedronGeometry(1), moteMat, MOTES);
  moteMesh.frustumCulled = false; moteMesh.visible = false; layer.add(moteMesh);
  const tint = new THREE.Color(), ZERO = new THREE.Matrix4().makeScale(0, 0, 0), mp = new THREE.Vector3(), ms = new THREE.Vector3();
  for (let i = 0; i < MOTES; i++) { moteMesh.setMatrixAt(i, ZERO); moteMesh.setColorAt(i, tint.setHex(0xffffff)); }
  let nextMote = 0, alive = 0;
  function mote(x, y, z, vx, vy, vz, hex, size, life, g = 9, to = false) {
    const m = motes[nextMote]; if (!m.on) alive++;
    m.on = true; m.p.set(x, y, z); m.v.set(vx, vy, vz); m.t = 0; m.life = life; m.size = size; m.g = g; m.spin = (nextMote % 7) - 3; m.to = to;
    moteMesh.setColorAt(nextMote, tint.setHex(hex)); moteMesh.instanceColor.needsUpdate = true; nextMote = (nextMote + 1) % MOTES;
  }
  const rnd = (n = 1) => (Math.random() - 0.5) * 2 * n;
  function burst(p, n, hexes, { up = 3, out = 2, size = 0.09, life = 0.9, wide = 0.6, g = 9 } = {}) { for (let i = 0; i < n; i++) mote(p.x + rnd(wide), p.y + Math.random() * 1.2, p.z + rnd(wide), rnd(out), up * (0.4 + Math.random()), rnd(out), hexes[i % hexes.length], size * (0.6 + Math.random() * 0.8), life * (0.6 + Math.random() * 0.7), g); }
  /** Something came together: pale lights rise round her and draw to one. Said in no words. */
  let knitT = 0;
  function knit() { knitT = 1.6; }

  // ---------------------------------------------------------------- things that come down when they're opened
  // A gate's own shape, taken apart into the boxes it was built from (kit.js: five faces, thirty corners to a box), so what
  // falls is what was standing. What's left lies there afterwards: cut brambles underfoot, a grate on its back.
  const BOX = 30, smooth = (t) => { const c = Math.min(1, Math.max(0, t)); return c * c * (3 - 2 * c); };
  class Falling {
    constructor(meshes, how, axis) {
      this.how = how; this.t = 0; this.g = new THREE.Group(); this.parts = []; this.end = 0;
      for (const m of meshes) {
        const geo = m.geometry.clone(), pos = geo.attributes.position, n = pos.count % BOX ? 1 : pos.count / BOX, size = pos.count / n;
        const mesh = new THREE.Mesh(geo, m.material); this.g.add(mesh);
        for (let k = 0; k < n; k++) {
          const c = new THREE.Vector3(), q = new THREE.Vector3(); let lo = Infinity, hi = -Infinity;
          for (let i = 0; i < size; i++) { q.fromBufferAttribute(pos, k * size + i); c.add(q); lo = Math.min(lo, q.y); hi = Math.max(hi, q.y); }
          c.divideScalar(size); const s = noise(c.x * 3.1, c.z * 3.1);
          this.parts.push({ geo, from: k * size, size, c, lo, hi, s, wait: 0, turn: (s - 0.5) * 2 });
        }
        geo.userData.base = pos.array.slice();
      }
      const all = new THREE.Box3(); for (const p of this.parts) all.expandByPoint(p.c); all.getCenter(this.mid = new THREE.Vector3()); all.getSize(this.wide = new THREE.Vector3()); this.low = Math.min(...this.parts.map((p) => p.lo)); this.axis = axis; layer.add(this.g);
    }
    /** from: where she stands. What's nearest her goes first, and it falls away from her. */
    start(from) {
      const whole = this.how === 'grate', near = Math.min(...this.parts.map((p) => dist(p.c, from))), v = this.away = this.mid.clone().sub(from).setY(0);
      for (const p of this.parts) { p.wait = whole ? 0 : Math.min(0.9, (dist(p.c, from) - near) * 0.13 + p.s * 0.1); this.end = Math.max(this.end, p.wait + (whole ? 1.5 : 1)); }
      if (this.wide.x > this.wide.z * 2) v.set(0, 0, Math.sign(v.z) || 1); else if (this.wide.z > this.wide.x * 2) v.set(Math.sign(v.x) || 1, 0, 0); // a fence goes over flat, not cornerwise
      if (v.lengthSq() < 0.01) v.set(0, 0, 1); v.normalize();
      this.rest = Math.max(this.low, floorAt(this.mid.x + v.x, this.mid.z + v.z, this.low + 0.5) ?? this.low); // it lies on the ground it falls to
      this.pose(0); return this;
    }
    done() { this.start(this.mid.clone().add(this.axis || new THREE.Vector3(0, 0, 1))); this.t = this.end + 1; this.pose(this.t); return this; }
    pose(t) {
      const touched = new Set();
      for (const p of this.parts) {
        const u = t - p.wait, base = p.geo.userData.base, pos = p.geo.attributes.position.array; touched.add(p.geo);
        if (this.how === 'grate') { // it tips over on its foot, all of a piece, and settles with one knock
          const k = Math.min(1, u / 0.85), th = (Math.PI / 2) * (k < 1 ? k * k * k : 1 - Math.max(0, Math.sin((u - 0.85) * 14)) * 0.05 * Math.exp(-(u - 0.85) * 7)), s = Math.sin(th), c = Math.cos(th), ax = this.away.x, az = this.away.z;
          for (let i = p.from * 3; i < (p.from + p.size) * 3; i += 3) { const h = base[i + 1] - this.low, d = (base[i] - this.mid.x) * ax + (base[i + 2] - this.mid.z) * az, fwd = d * c + h * s - d; pos[i] = base[i] + ax * fwd; pos[i + 2] = base[i + 2] + az * fwd; pos[i + 1] = this.low + (this.rest - this.low) * s + 0.06 + h * c - d * s * 0.5; }
          continue;
        }
        const k = smooth(u / 0.7), rubble = this.how === 'rubble', flat = rubble ? 0.62 : 0.09, tall = p.hi - p.lo, side = (p.s > 0.5 ? 1 : -1) * (0.7 + p.s), hop = rubble ? Math.sin(Math.min(1, Math.max(0, u) / 0.55) * Math.PI) * 0.5 * p.s : 0;
        const ox = this.away.x * k * (rubble ? 0.9 : 0.5) * (0.4 + p.s) - this.away.z * side * k * 0.75, oz = this.away.z * k * (rubble ? 0.9 : 0.5) * (0.4 + p.s) + this.away.x * side * k * 0.75, spread = 1 + k * (rubble ? -0.1 : 0.12), sy = 1 - k * (1 - flat), a2 = p.turn * k * 1.1, cs = Math.cos(a2), sn = Math.sin(a2);
        const drop = rubble ? (p.lo - this.low) * k : (p.lo - this.low) * k * 0.5, squash = rubble ? 0.7 / Math.max(0.7, tall) : 1;
        for (let i = p.from * 3; i < (p.from + p.size) * 3; i += 3) { const x = (base[i] - p.c.x) * spread, z = (base[i + 2] - p.c.z) * spread; pos[i] = p.c.x + x * cs + z * sn + ox; pos[i + 2] = p.c.z - x * sn + z * cs + oz; pos[i + 1] = p.lo + (base[i + 1] - p.lo) * (rubble ? 1 - k * (1 - squash) : sy) - drop + hop; }
      }
      for (const g of touched) { g.attributes.position.needsUpdate = true; if (t >= this.end) { g.computeVertexNormals(); g.computeBoundingSphere(); } }
    }
    update(dt) { this.t += dt; this.pose(this.t); return this.t < this.end; }
  }
  const falling = [];
  const LEAVES = [0x5a7a34, 0x6a4a58, 0x8a9a48], DUST = [0xd8ceb4, 0xa8a08c, 0x8a8474];
  function bring(f, from, how) {
    f.start(from); falling.push(f);
    const c = f.mid.clone().lerp(from, 0.4).setY(f.low + 0.5); // thrown up on her side of it, where she'll see it
    burst(c, how === 'brambles' ? 26 : 20, how === 'brambles' ? LEAVES : DUST, { up: 3.6, out: 2.4, wide: 1.2, size: how === 'brambles' ? 0.13 : 0.15, g: how === 'brambles' ? 6 : 8, life: 1.2 });
    X.shake = Math.max(X.shake, how === 'brambles' ? 0.12 : 0.4);
  }

  // The sealed ways. Each is its own machine (way/fields/mistwood and the rest): from either end, with the tool it wants.
  const HOW = { brambles: 'brambles', grate: 'grate', doors: 'grate', hurdles: 'grate' };
  const gates = lib.landGates.filter((g) => g.what !== 'burnt').map((g) => { // (a road that's burnt says so itself)
    const box = new THREE.Box3(); for (const m of g.meshes) { m.geometry.computeBoundingBox(); box.union(m.geometry.boundingBox); }
    const m = G.w.machines.get(g.way), at = [G.one(g.way, 'from'), G.one(g.way, 'to')];
    return { way: g.way, what: g.what, box, meshes: g.meshes, ends: at, seals: m ? m.transitions.filter((t) => t.from === 'sealed').map((t) => t.ident) : [], tool: G.one(g.way, 'opensWith'), shut: G.one(g.way, 'passable') !== YES, gone: null };
  });
  const near = (box, p) => Math.hypot(Math.max(box.min.x - p.x, 0, p.x - box.max.x), Math.max(box.min.z - p.z, 0, p.z - box.max.z));
  const opening = (g) => { for (const t of g.seals) { const f = { machine: g.way, transition: t, params: { who: PAGE, here: G.at() } }; if (G.may(f).fired) return f; } return null; };
  // The brambles over the Underhedge grow out past the hedge's own edge, so she can have her hands on them and still be in
  // the fields. She leans over the line, then: the walk there, the cut, and the walk back, each a firing like any other.
  const overLine = (g, here) => { if (!g.seals.length) return null; for (const e of g.ends) { const f = G.walking(here, e); if (f && G.may(f).fired) return f; } return null; };
  function lean(g, here) { const over = overLine(g, here); if (!over || !G.fire(over).fired) return; const f = opening(g), back = G.walking(G.at(), here); if (f) G.fire(f); if (back) G.fire(back); }
  const work = () => X.sys.combat?.act?.('reach', 0.7); // her hands on it
  function opened(g, seen) {
    if (g.gone || (!g.seals.length && !seen)) return; // what opened with nobeast there is just gone
    g.gone = new Falling(g.meshes, HOW[g.what] || 'rubble', new THREE.Vector3(-1, 0, 0));
    if (seen) { if (g.seals.length) work(); bring(g.gone, P.pos, HOW[g.what] || 'rubble'); bus.emit('find', { id: g.way, kind: 'way', what: g.what }); } else g.gone.done();
  }
  bus.on('fired', ({ f }) => { for (const g of gates) if (g.way === f.machine) opened(g, !g.place || g.place === G.at()); });

  // The Underhedge and the culvert are joined under the ground, and the land may not draw that yet. If it doesn't, there's
  // a loose wall at each end, and once it's down she crawls: the same firing as walking, with the dark between.
  const LINK = 'way/underhedge/culvert', ends = [];
  if (G.one(LINK, 'from') && !gates.some((g) => g.way === LINK) && !lib.links?.includes?.(LINK)) {
    const m = G.w.machines.get(LINK), W = new Builder(), F = new Builder();
    for (const [place, dx, dz, face] of [['place/underhedge', 1, 0, -Math.PI / 2], ['place/culvert', 0, -1, 0]]) {
      const c = a[place], from = new THREE.Vector3(c.x, c.y + 0.8, c.z), far = X.clearTo(from, new THREE.Vector3(c.x + dx * 12, c.y + 0.8, c.z + dz * 12)), s = { pos: new THREE.Vector3(c.x + dx * (far - 0.02), c.y, c.z + dz * (far - 0.02)), face };
      const hole = pen(W, mats, s); hole.box('ember', 0, 0, 0.04, 1.5, 1.6, 0.04, 0x0a0807); for (const q of [-1, 1]) hole.box('stone', q * 0.92, 0, 0.1, 0.4, 1.7, 0.4, 0xb0ac98, { ry: q * 0.05 }); hole.box('stone', 0, 1.6, 0.1, 2.3, 0.36, 0.44, 0xbcb8a4);
      const one = new Builder(), w = pen(one, mats, s); for (let r = 0; r < 4; r++) for (let k = 0; k < 3; k++) { const x = -0.5 + k * 0.5 + (r % 2 ? 0.12 : -0.08); const p = new THREE.Vector3(x, 0, 0.3).applyAxisAngle(new THREE.Vector3(0, 1, 0), face).add(s.pos); one.box(mats.stone, p.x, s.pos.y + r * 0.39, p.z, 0.5, 0.38, 0.4, Hex(r + k & 1 ? 0xa8a490 : 0x8e8a7a), { ry: face + (k - 1) * 0.07 }); }
      const meshes = one.meshes(), g = { way: LINK, what: 'wall', box: new THREE.Box3().setFromCenterAndSize(s.pos.clone().setY(s.pos.y + 0.8), new THREE.Vector3(1.4, 2, 1.4)), meshes, place, ends: [G.one(LINK, 'from'), G.one(LINK, 'to')], seals: m ? m.transitions.filter((t) => t.from === 'sealed').map((t) => t.ident) : [], tool: G.one(LINK, 'opensWith'), shut: true, gone: null, crawl: true };
      for (const k of meshes) layer.add(k); ends.push(g); gates.push(g);
    }
    for (const k of W.meshes()) layer.add(k);
  }
  let crawl = null; // { t, to }
  function through(place, f) { crawl = { t: 0, to: place, f, moved: false }; P.vel.set(0, 0, 0); }

  // ---------------------------------------------------------------- nooks: twelve, tucked where the land rewards looking
  // After the 2D game's: four honeycombs and eight winter stores, behind brambles and cracked walls. Kept with body.flag,
  // because no machine counts them. seal: brambles want the billhook; crack gives way to a heavy blow, or the mattock.
  const mill = lib.camps['place/mill'], hook = (p) => lib.hooks.find((h) => h.place === p), br = lib.holloway.bridge;
  const oak = hook('place/hill'), isle = lm.isle, cul = lm.culvert, arch = lm.archRidge;
  const NOOKS = [
    { id: 'millroof', place: 'place/mill', honey: true, at: mill && [mill.ridge.x + 3.4, mill.ridge.z, -Math.PI / 2, mill.ridge.y] },
    { id: 'heronsholme', place: 'place/heron', honey: true, at: [isle.x + 2.6, isle.z + 0.3, 0.9, (lib.waterAt(isle.x + 2.6, isle.z + 0.3) ?? 0.6) + 0.45, true] },
    { id: 'coppice', place: 'place/coppice', honey: true, seal: 'brambles', at: [cellX(1) + 3, cellZ(3) + 3, 0.8] },
    { id: 'orchard', place: 'place/lammas', honey: true, seal: 'brambles', at: [cellX(0) + 3.2, cellZ(8) - 3.4, 2.4] },
    { id: 'bridge', place: 'place/holloway', n: 60, at: [br.x0 + 6.4, br.z - 3, 0.9, lib.holloway.floor] },
    { id: 'hall', place: LIBRARY, n: 40, at: [cellX(9.5) - 4.7, cellZ(2.5) - 3.3, 0.8] },
    { id: 'stumps', place: 'place/hedge', n: 80, seal: 'brambles', at: [45, 40.6, -2.2] },
    { id: 'barrow', place: 'place/barrows', n: 150, seal: 'crack', at: [cellX(0.5), cellZ(1.5) - 4.2, Math.PI], cist: true },
    { id: 'halls', place: 'place/barrowhalls', n: 110, seal: 'crack', at: [lm.barrow.x + 14.2, lm.barrow.z - 5.8, -0.785, a['place/barrowhalls'].y] },
    { id: 'oak', place: 'place/hill', n: 90, at: oak && [oak.top.x - 3.55, oak.top.z - 0.4, -Math.PI / 2, oak.top.y] },
    { id: 'arch', place: 'place/ridge', n: 120, at: [arch.x0 - 1.2, arch.z - arch.half - 3.6, 0.6] },
    { id: 'culvert', place: 'place/culvert', n: 90, seal: 'crack', at: [cul.x0 + 1.3, cul.z1 - 1.2, 2.4, cul.floor] },
  ].filter((n) => n.at && a[n.place]);
  for (const n of NOOKS) {
    const s = spot(`nook/${n.id}`, n.place, n.at); n.pos = s.pos; n.face = s.face; n.kind = n.honey ? 'honey' : 'acorns';
    const sh = n.honey ? shape('comb', COMB) : shape(`store${n.n > 100 ? 1 : 0}`, { dull: [[Ball(0.01, 3, 2), 0]], halo: [0xffc070, 1.2, 0.2] });
    if (!n.honey) sh.dull = made.get(`h${n.n > 100}`)?.dull || heap(n.n > 100 ? 14 : 9, n.n > 100 ? 0.5 : 0.42, 2);
    n.g = body3(sh); n.g.position.copy(n.pos); n.g.rotation.y = n.face; addHalo(n.g, sh.halo); layer.add(n.g);
    if (n.seal) { // what closes it: a clump on the side she comes from, solid until it's opened
      const W = new Builder(), fx = Math.sin(n.face), fz = Math.cos(n.face), rx = Math.cos(n.face), rz = -Math.sin(n.face), surface = X.world.places[n.place]?.level === 'level/surface';
      const ring = n.seal === 'brambles' ? [[-1.5, 0.3], [-1.05, 1.15], [0, 1.55], [1.05, 1.15], [1.5, 0.3]] : [[-1.05, 1.0], [-0.35, 1.1], [0.35, 1.1], [1.05, 1.0]];
      for (const [i, [u, v]] of ring.entries()) {
        const x = n.pos.x + rx * u + fx * v, z = n.pos.z + rz * u + fz * v, y = surface ? lib.height(x, z) : n.pos.y, r = noise(x * 2.3, z * 2.3);
        if (n.seal === 'brambles') { W.box(mats.leaf, x, y - 0.3, z, 1.35 + r * 0.4, 2.2 + r * 0.9, 1.35 + r * 0.4, Hex(i % 2 ? 0x6a4a5a : 0x566a3c), { ry: r * 3, tex: 1.2 }); W.box(mats.leaf, x + rx * 0.3, y - 0.2, z + rz * 0.3, 0.8, 2.9 + r * 0.5, 0.8, Hex(i % 2 ? 0x5a7040 : 0x7a4e5c), { ry: r * 5, tex: 1.2 }); } else for (let k = 0; k < 4; k++) W.box(mats.stone, x + (k % 2 ? rx * 0.1 : -rx * 0.1), y - 0.1 + k * 0.46, z + (k % 2 ? rz * 0.1 : -rz * 0.1), 0.72, 0.45, 0.5, Hex((i + k) % 2 ? 0xbcb6a2 : 0xa29c8a), { ry: n.face + (r - 0.5) * 0.25 });
      }
      if (n.cist) { // a stone chamber in the long barrow's side, turfed over: three slabs and a cap, and the wall across its mouth
        const S = new Builder(), d = pen(S, mats, { pos: n.pos, face: n.face }), o = { solid: true, tex: 2.4 };
        d.box('stone', 0, -0.3, -1.05, 3.2, 2.2, 0.4, 0x8e8a7a, o); for (const q of [-1, 1]) { d.box('stone', q * 1.65, -0.3, 0.05, 0.42, 2.2, 2.4, 0x9a9686, o); d.box('grass', q * 1.72, -0.3, 1.35, 0.62, 2.35, 0.5, 0xc4c0ac, { solid: true, ry: q * 0.08 }); }
        d.box('grass', 0, 1.9, 0.1, 4.0, 0.42, 3.0, 0xccc8b4, o); d.box('grass', 0, 2.02, 1.38, 4.3, 0.5, 0.62, 0xd8d4c0, { solid: true, rz: 0.03 });
        d.rock('grass', 0, 0.3, -1.6, 3.1, 0x98a05c, { sx: 1.25, sy: 0.92, n: 9, tex: 2.5 }); for (const q of [-1, 1]) d.rock('grass', q * 2.5, 0, -0.1, 1.7, 0x8c9654, { sy: 0.9, tex: 2.5 });
        for (const m of S.meshes()) layer.add(m); X.ground.push({ bvh: S.bvh() });
      }
      n.wall = W.meshes(); n.open = !!body.flag(`finds/${n.id}/open`); n.front = new THREE.Vector3(n.pos.x + fx * 1.4, n.pos.y, n.pos.z + fz * 1.4);
      if (n.seal === 'crack') { const cr = new Builder(), d = pen(cr, mats, { pos: n.pos, face: n.face }); for (const [x, y, h, r] of [[-0.2, 1.42, 0.34, 0.5], [-0.07, 1.16, 0.3, -0.25], [-0.09, 0.9, 0.28, 0.45], [0.06, 0.66, 0.3, 0.75], [0.12, 0.4, 0.32, -0.35], [0.03, 0.14, 0.3, 0.5], [0.24, 0.92, 0.36, 1.15], [0.46, 1.12, 0.26, 0.7], [-0.28, 0.66, 0.34, -1.1], [-0.5, 0.48, 0.28, -0.6]]) d.box('wood', x, y, 1.37, 0.06 - Math.abs(x) * 0.05, h, 0.05, 0x0e0b09, { rz: r }); n.crack = cr.meshes(); }
      for (const m of [...n.wall, ...(n.crack || [])]) { m.visible = !n.open; layer.add(m); }
      const bvh = W.bvh(); X.ground.push({ bvh, on: () => !n.open });
      if (n.open) new Falling(n.wall, n.seal === 'crack' ? 'rubble' : 'brambles').done();
    }
    n.got = !!body.flag(`finds/${n.id}`); n.g.visible = !n.got;
  }
  function unseal(n) {
    if (n.open) return; n.open = true; work(); body.flag(`finds/${n.id}/open`, 1);
    for (const m of [...n.wall, ...(n.crack || [])]) m.visible = false;
    bring(new Falling(n.wall, n.seal === 'crack' ? 'rubble' : 'brambles'), P.pos, n.seal === 'crack' ? 'rubble' : 'brambles');
    bus.emit('find', { id: `nook/${n.id}`, kind: 'way', what: n.seal === 'crack' ? 'wall' : 'brambles' });
  }
  function takeNook(n) {
    n.got = true; body.flag(`finds/${n.id}`, 1); n.g.visible = false;
    if (n.honey) { body.s.honey++; body.s.sips = Math.min(body.maxSips, body.s.sips + 1); body.save(); raise(shape('comb', COMB), say(WORDS.honey)); } else { body.acorns(n.n, 'nook'); ui.toast(say(WORDS.store, { n: n.n })); burst(n.pos, 8, [0xc88a3c, 0xe8b060], { up: 3, out: 1, size: 0.07, life: 0.6 }); }
    bus.emit('find', { id: `nook/${n.id}`, kind: n.kind });
  }
  // the 2D game's other way in: a heavy blow, close to and facing it
  bus.on('swing', ({ heavy }) => { if (!heavy) return; for (const n of NOOKS) if (n.seal === 'crack' && !n.open && n.place === G.at() && Math.abs(n.pos.y - P.pos.y) < 2 && dist(n.front) < 2.6 && Math.sin(P.face) * (n.pos.x - P.pos.x) + Math.cos(P.face) * (n.pos.z - P.pos.z) > 0) unseal(n); });

  // ---------------------------------------------------------------- acorns: a handful each season, under an oak or in a squirrel's bank
  const trunk = (x, z) => { const y = lib.height(x, z) + 1; return X.solidBetween(new THREE.Vector3(x + 2.2, y, z), new THREE.Vector3(x, y, z)); };
  const cacheAt = sights.find((s) => s.id === 'detail/squirrelcache'), oaks = sights.find((s) => s.id === 'detail/hedgeoaks');
  const DROPS = [
    { id: 'gate', place: LIBRARY, at: [2.4, 25.2], off: [0, 0] }, // by the south gate, before the first wild beast on the road: whoever won't strike it needs something to put down
    { id: 'yard', place: LIBRARY, tree: [cellX(6.5), cellZ(2.6)], off: [1.5, 1.6] }, { id: 'yardeast', place: LIBRARY, tree: [cellX(9.3), cellZ(4.6)], off: [-1.6, -1.5] },
    { id: 'hedgeoak', place: 'place/hedge', by: oaks, off: [1.9, 1.6] }, { id: 'cache', place: 'place/hedge', by: cacheAt, off: [-1.7, -1.4] },
    { id: 'titheoak', place: 'place/hill', tree: oak && [oak.foot.x, oak.foot.z + 2.6], off: [-2.7, 0.6] },
  ].filter((d) => (d.at ? true : d.by ? d.by.place === d.place : d.tree && trunk(...d.tree))).map((d) => {
    const x = (d.at ? d.at[0] : d.by ? d.by.pos.x : d.tree[0]) + d.off[0], z = (d.at ? d.at[1] : d.by ? d.by.pos.z : d.tree[1]) + d.off[1], y = lib.height(x, z);
    const m = new THREE.Mesh(made.get('scatter') || made.set('scatter', heap(8, 0.8, 1)).get('scatter'), dull); m.position.set(x, floorAt(x, z, y) ?? y, z); m.rotation.y = x; layer.add(m);
    return { ...d, pos: m.position, m, left: true };
  });
  const HANDFUL = { 'season/autumn': 14, 'season/winter': 6, 'season/spring': 5, 'season/summer': 5 }; // most when they fall
  const season = () => G.one('sky/greenstone', 'season');
  function turnSeason() { // the seasons go round, so what's counted is how many times they've turned
    const s = season(); if (body.flag('finds/season') !== s) { body.flag('finds/season', s); body.flag('finds/turn', (body.flag('finds/turn') || 0) + 1); }
    const t = body.flag('finds/turn'); for (const d of DROPS) { d.left = body.flag(`finds/drop/${d.id}`) !== t; d.m.visible = d.left; }
  }
  function gather(d) { d.left = false; d.m.visible = false; body.flag(`finds/drop/${d.id}`, body.flag('finds/turn')); body.acorns(HANDFUL[season()] || 5, 'oak'); burst(d.pos, 6, [0xc88a3c, 0xe8b060], { up: 2.6, out: 1, size: 0.06, life: 0.6 }); bus.emit('find', { id: `drop/${d.id}`, kind: 'acorns' }); }

  // ---------------------------------------------------------------- what she has put together
  const facts = new Set(); let primed = false;
  function learned() {
    const out = [];
    for (const k of G.w.facts.keys()) if (k.startsWith('know/page/fact/') && k.endsWith('\u0000holder')) { const id = k.slice(10, k.indexOf('\u0000')); if (!facts.has(id)) { facts.add(id); out.push(id); } }
    if (!primed) { primed = true; return []; }
    return out;
  }
  const layerOf = (id) => Number(G.one(id, 'layer') ?? 3); // the third layer is the deep: it's never said outright (design, "Depth")
  const together = (ids) => { if (!ids.length) return; knit(); for (const id of ids) bus.emit('find', { id, kind: 'fact', layer: layerOf(id) }); };

  // She turns to it before it's told, and the view comes round over her shoulder, so she isn't standing in front of what
  // she's looking at.
  let gaze = null; const turnBy = (from, to) => Math.atan2(Math.sin(to - from), Math.cos(to - from));
  function facing(at, then, aside = 0.6) {
    const yaw = Math.atan2(at.x - P.pos.x, at.z - P.pos.z), off = turnBy(yaw + Math.PI, X.C.yaw), cam = yaw + Math.PI + Math.max(aside, Math.min(Math.abs(off), aside + 0.4)) * (off < 0 ? -1 : 1);
    gaze = { yaw, cam, t: Math.min(0.75, 0.2 + Math.abs(turnBy(X.C.yaw, cam)) * 0.45), then };
  }
  const lookAt = (s) => { const got = learned(); if (QUIET[s.id]) return regard(s, got); facing(s.id === 'detail/chalkfigure' ? lm.figure : s.id === 'detail/inscription' && lib.spots?.['mercy/frame'] ? lib.spots['mercy/frame'].pos : s.pos, () => tell(s, got), s.id === 'detail/chalkfigure' ? 0 : undefined); };
  // The thing's own words, and no more. They stand on the glass while she looks, the world goes on round her, and they go
  // when she walks on (ui.look). What it comes to isn't said: lights gather to her, a moment after, and it's in the
  // satchel (Jason, 12-25: "lighter on explanation, heavy on atmosphere").
  const textOf = (id) => (WORDS.tell[id] ? say(WORDS.tell[id]) : G.one(id, 'text'));
  function tell(s, got) {
    if (s.kind === 'sign') body.flag(`finds/read/${s.id}`, 1);
    bus.emit('find', { id: s.id, kind: s.kind }); left = { s, x: P.pos.x, z: P.pos.z };
    if (QUIET[s.id]) return; const t = textOf(s.id); if (t) ui.look(t, { id: s.id }); dawn(got, t ? 2.4 : 1.2);
  }
  // A quiet sight. The lens is out over her shoulder and in to the thing, on whichever side there's nothing and nobeast in the way, and it's
  // hers again the moment she takes a step or presses for something else. Where there's no clear way in, the view comes round as it always did.
  let quiet = null; const qe = new THREE.Vector3(), ql = new THREE.Vector3(), qa = new THREE.Vector3(), qb = new THREE.Vector3(), qq = new THREE.Quaternion(), ease = (k) => k * k * (3 - 2 * k);
  function inWay(from, to) {
    if (X.clearTo(to, from) < to.distanceTo(from) - 0.15 || X.crossed?.(to, from)) return true;
    const dx = to.x - from.x, dz = to.z - from.z, L = dx * dx + dz * dz || 1, hers = [...(X.sys.companions?.all?.values() || [])].map((b) => b.rig?.root.visible && b.pos), theirs = (X.sys.people?.cast || []).map((b) => b.at && b.rig?.root.visible && b.at.pos);
    return [P.pos, ...hers, ...theirs].some((p) => { if (!p || Math.abs(p.y - from.y) > 3) return false; const k = ((p.x - from.x) * dx + (p.z - from.z) * dz) / L; return k > -0.1 && k < 0.9 && Math.hypot(from.x + dx * k - p.x, from.z + dz * k - p.z) < 0.6; });
  }
  function regard(s, got) {
    const Q = QUIET[s.id], o = s.pos, yaw = Math.atan2(o.x - P.pos.x, o.z - P.pos.z), q = { s, got, Q, yaw, t: 0, end: Q.t, k: 0, e: null, l: null, stir: 0 };
    if (Q.eye) { q.e = Q.eye.map((v) => new THREE.Vector3(o.x + v[0], o.y + v[1], o.z + v[2])); q.l = Q.look.map((v) => new THREE.Vector3(o.x + v[0], o.y + v[1], o.z + v[2])); }
    else for (const a of [0.7, -0.7, 1.1, -1.1, 0.4, -0.4, 1.6, -1.6, 2.2, -2.2]) {
      const put = (i, w) => new THREE.Vector3(o.x - Math.sin(yaw + w) * Q.d[i], o.y + Q.up[i], o.z - Math.cos(yaw + w) * Q.d[i]), l = Q.at.map((y) => new THREE.Vector3(o.x, o.y + y, o.z)), e = [put(0, a), put(1, a * 0.8)];
      qa.copy(l[0]).lerp(e[0], Math.min(1, 0.75 / Q.d[0])); if (inWay(e[0], qa) || inWay(e[1], qa)) continue; q.e = e; q.l = l; break; // (from a little this side of it, or it'd be in its own way)
    }
    if (X.view) q.e = null; if (!q.e) { q.end = Math.min(2.2, Q.t); const off = turnBy(yaw + Math.PI, X.C.yaw); q.cam = yaw + Math.PI + Math.max(0.5, Math.min(Math.abs(off), 0.9)) * (off < 0 ? -1 : 1); }
    X.sys.murmur?.still?.(); X.hush?.(Q.t + 1); tell(s, got); quiet = q; if (q.e) X.view = regarding;
  }
  function regarding(camera) {
    const q = quiet; if (!q) return; const u = ease(Math.min(1, q.t / q.Q.t)), w = ease(q.k);
    if (q.Q.zoom) near_(camera, 1 + (q.Q.zoom - 1) * w * (0.8 + 0.2 * u)); mainEye.copy(qe.copy(camera.position)); mainQ.copy(qq.copy(camera.quaternion)); camera.position.lerpVectors(q.e[0], q.e[1], u); camera.lookAt(ql.lerpVectors(q.l[0], q.l[1], u)); if (w >= 1) return;
    qq.slerp(camera.quaternion, w); camera.position.lerp(qe, 1 - w); camera.position.y += Math.sin(w * Math.PI) * 0.7; camera.quaternion.copy(qq); // over her, not through her
  }
  const near_ = (camera, z) => { if (camera.zoom !== z) { camera.zoom = z; camera.updateProjectionMatrix(); } };
  function stepRegard(dt) {
    const q = quiet; q.t += dt; P.face += turnBy(P.face, q.yaw) * Math.min(1, dt * 10); X.C.lookT = 0; const C = X.input.hit;
    if (q.t > 0.5 && !q.out && (X.speed > 0.6 || Math.hypot(...X.input.move) > 0.35 || C.act || C.strike || C.heavy || C.roll || C.back || C.menu || C.map) || X.sys.combat?.inFight || ui.modal || P.mode !== 'walk') q.out = 0.35;
    if (q.cam !== undefined && q.t < 0.8) X.C.yaw += turnBy(X.C.yaw, q.cam) * Math.min(1, dt * 7);
    if (q.t > q.end - 0.8) q.out ||= 0.8; q.k = q.out ? Math.max(0, q.k - dt / q.out) : Math.min(1, q.k + dt / 0.85);
    for (q.stir += dt * q.Q.stir; q.stir > 1; q.stir--) stirs[q.s.id]?.(q.s.pos, q);
    if (q.out && q.k <= 0 || q.e && X.view !== regarding) { quiet = null; near_(X.camera, 1); if (X.view === regarding) X.view = null; if (q.got.length) dawn(q.got, 0.15); else knitT = 0.95; } // and it's hers: what she saw comes after her
  }
  // What moves in each. Leaves and seed on the wind, a spark, a crumb of earth; the token only catches the light.
  const LEAF = [0xd8882c, 0xc8602c, 0xe0b040], any = (l) => l[Math.floor(Math.random() * l.length)], down_ = (p, w, h, hex, size = 0.09) => mote(p.x + rnd(w), p.y + h + Math.random(), p.z + rnd(w), 0.5 + rnd(0.5), -0.5, rnd(0.5), hex, size, 2.6, 0.25), seed = (p, w, h = 0.3) => mote(p.x + rnd(w), p.y + h * Math.random() + 0.1, p.z + rnd(w), 0.5 + rnd(0.3), 0.35 + Math.random() * 0.3, rnd(0.3), 0xfffbe8, 0.045, 2.4, 0);
  const stirs = {
    'detail/chalkfigure': (p) => seed({ x: p.x - 4 + rnd(6), y: p.y + 4, z: p.z - 10 + rnd(4) }, 1, 3), 'detail/emptyautumn': (p) => down_(p, 1.6, 3.2, any(LEAF)), 'detail/hareforms': (p) => seed(p, 1.4),
    'detail/flintpicks': (p) => mote(p.x + rnd(0.8), p.y + 0.2 + Math.random(), p.z + rnd(0.6), rnd(0.12), 0.12, rnd(0.12), 0xe8d8b0, 0.022, 2, 0), 'detail/hedgedoors': (p) => mote(p.x + rnd(4), p.y + 0.3 + Math.random(), p.z - 0.6 - Math.random(), rnd(0.25), 0.18, rnd(0.2), 0xffe48a, 0.035, 2.2, 0),
    'detail/hedgeoaks': (p) => { const o = any([[-0.2, -1.2], [15.2, -2], [28, 7.4]]); mote(p.x + o[0] + rnd(3), p.y + 6 + rnd(1.5), p.z + o[1] + rnd(3), 0.6, -0.4, rnd(0.6), any(LEAF), 0.17, 3, 0.5); },
    'detail/kilns': (p, q) => { const k = Math.random() < 0.6 ? -0.75 : 0.95, f = q.s.face; mote(p.x + Math.cos(f) * k + Math.sin(f) * 0.5 + rnd(0.2), p.y + 0.35, p.z - Math.sin(f) * k + Math.cos(f) * 0.5 + rnd(0.2), Math.sin(f) * 0.5 + rnd(0.3), 0.9 + Math.random(), Math.cos(f) * 0.5 + rnd(0.3), any([0xffb040, 0xff7a20, 0xffe080]), 0.035, 1, 0.3); },
    'detail/potheap': (p) => mote(p.x + rnd(0.5), p.y + 0.5 + Math.random() * 0.5, p.z + rnd(0.4), 0, 0.05, 0, 0xfff2c0, 0.035, 0.6, 0), 'detail/sapling': (p) => down_(p, 0.4, 1, any([0xb0cc54, 0xd8b040])), 'detail/stumps': (p) => down_(p, 1.8, 2, any(LEAF)), 'detail/tollgate': (p) => down_(p, 2, 2.2, any(LEAF)),
    'detail/staddlestones': (p) => mote(p.x + 0.15 + rnd(0.05), p.y + 2.6, p.z + 0.35 + rnd(0.05), rnd(0.05), -0.2, rnd(0.05), 0xf0c860, 0.026, 1, 4.5), // grain, out of a crack in the floor up there
    'detail/tallytoken': (p) => mote(p.x + rnd(0.12), p.y + 0.12, p.z + rnd(0.12), 0, 0.06, 0, 0xfff6c0, 0.03, 0.5, 0), 'detail/pothelm': (p, q) => mote(p.x + Math.cos(q.t * 4) * 0.35, p.y + 0.6 + Math.sin(q.t * 3) * 0.12, p.z + Math.sin(q.t * 4) * 0.35, -Math.sin(q.t * 4) * 0.8, 0.1, Math.cos(q.t * 4) * 0.8, 0x4a4438, 0.018, 0.6, 0), // a gnat or two
    'detail/notunnel': (p) => mote(p.x + rnd(0.14), p.y + 0.42, p.z + rnd(0.14), rnd(0.5), 0.9, rnd(0.5), any([0x6a4a30, 0x7e5a3a]), 0.045, 0.8, 6), // the last of them isn't done yet
    'sign/springhead': (p, q) => { const f = q.s.face; mote(p.x + Math.cos(f) * rnd(0.45) + Math.sin(f) * 0.24, p.y + 1.12, p.z - Math.sin(f) * rnd(0.45) + Math.cos(f) * 0.24, Math.cos(f) * 0.12, -0.05, -Math.sin(f) * 0.12, 0x9adcf0, 0.028, 1.2, 0.5); }, // wet runs along the line that's cut in it
  };
  let left = null; // what she has just looked at or read, till she steps away from it: the press that shuts a book doesn't open it
  let dawning = null; const dawn = (got, t) => { if (!got.length) return; if (dawning) got = [...dawning.got, ...got]; dawning = { got, t }; };
  const recipeKnown = (r) => known(r);
  const read = (s) => { const got = learned(); facing(s.pos, () => open(s, got)); };
  function open(s, got) {
    if (s.kind === 'stone') { const first = !body.flag(`finds/read/${s.id}`); body.flag(`finds/read/${s.id}`, 1); if (first) bus.emit('find', { id: `stone/${s.id}`, kind: 'stone' }); left = { s, x: P.pos.x, z: P.pos.z }; ui.look(say(WORDS.stones[s.id]), { id: s.id }); return dawn(got, 2.4); }
    const title = Cap(s.label), later = []; let lines = [];
    if (s.id === 'book/calendar') { // one page, on the wall: nothing stops for it
      const n = X.sys.hearths?.week.n ?? 1, page = (WORDS.calendar[season()] || WORDS.calendar['season/autumn']).find(([last]) => n <= last);
      bus.emit('find', { id: s.id, kind: 'book' }); left = { s, x: P.pos.x, z: P.pos.z }; ui.look(page[1], { id: s.id }); return dawn(got, 2.4);
    } else {
      if (G.one(s.id, 'text')) lines.push(G.one(s.id, 'text'));
      // a book that holds recipes teaches the ones the season has the makings of; the rest wait for theirs
      const now = season(), rs = subjects((k) => k.startsWith('recipe/') && G.w.values(k, 'heldBy').some((v) => v.node === s.id));
      let taught = 0;
      for (const r of rs) {
        const w = G.one(r, 'season'), name = G.one(r, 'name') || r.split('/')[1], f = { machine: 'custom/giving', transition: 'teach', params: { from: s.id, to: PAGE, place: s.place, recipe: r, known: knowOf(r) } };
        if (recipeKnown(r)) continue;
        if (w && w !== now) { later.push(say(WORDS.recipes.later, { it: name, season: WORDS.season[w] })); continue; }
        if (G.w.machines.has('custom/giving') && G.may(f).fired) { lines.push(say(WORDS.recipes.now, { name: Cap(name), text: G.one(r, 'text') || '' }).trim()); G.fire(f); taught++; bus.emit('find', { id: r, kind: 'recipe' }); }
      }
      if (!taught) lines.push(...later); if (rs.length && !lines.length) lines.push(say(WORDS.recipes.none));
    }
    bus.emit('find', { id: s.id, kind: 'book' }); const shut = () => { left = { s, x: P.pos.x, z: P.pos.z }; dawn(got, 0.6); };
    if (lines.length) ui.say(title, lines).then(shut); else shut();
  }

  // ---------------------------------------------------------------- what she could do here
  const seeing = (s) => ({ machine: 'custom/seeing', transition: 'see', params: { who: PAGE, place: s.place, thing: s.id, seen: knowOf(s.id) } });
  // Mercy's letters are there to be read once the piece that bears them is home, or once she's cast whole.
  const legible = () => G.one('mercy/bell', 'whole') === YES || ['piece/hollowhorn'].some((p) => G.holds(p, 'npc/delve'));
  // (The turned earth isn't hers to look at: the squirrel tells it better, and people.js has her know it from that.)
  const PLAIN = new Set(['pellets', 'gap']); // of the stones, these have no writing on them
  // And what isn't so any more isn't said: the owl's pellets, once she's put the owl off its beam; the fox's trade, once Mercy has rung; the week with nothing in it.
  const rung = () => G.one('mercy/bell', 'rung') === YES, PAST = { pellets: () => G.one('captain/hollowhorn', 'beaten') === YES, 'book/calendar': () => rung() && season() === 'season/autumn', ...Object.fromEntries(['emptyautumn', 'kindling', 'sackline', 'stumps', 'tollgate'].map((k) => [`detail/${k}`, rung])) };
  // (Nor the squirrel, who's there to be spoken to: with the sling in her paws she's seen it, people.js.)
  const there = (s) => PAST[s.id]?.() || s.id === 'detail/squirrelcache' || s.id === 'detail/sling' ? false : s.id === 'gap' ? !carrying && G.one('book/ledger', 'at') !== LIBRARY : s.id === 'detail/inscription' ? legible() : s.id === 'detail/tamsinlid' ? G.holds('tool/lid') || (known(s.id) && !G.holds('tool/lid', 'npc/tamsin')) : LATER[s.id] ? LATER[s.id]() : true;
  function prompt() {
    if (crawl || gaze || quiet || held && held.t < 0.8) return null;
    const here = G.at(); let best = null, bd = 9;
    // (the ranks are everybody's: 1.6 to pick up what the story wants, 1.5 a way on, 1 to look, less for what she's looked at)
    const consider = (d, rank, make, s) => { const v = d - rank * 10; if (v < bd) { bd = v; best = () => ({ rank, d, ...make(s) }); } };
    const faces = (p, d) => d < 0.4 || (Math.sin(P.face) * (p.x - P.pos.x) + Math.cos(P.face) * (p.z - P.pos.z)) / d > 0.8;
    // what's lying here to be taken comes first of mine, and still gives way to a fight's, a talk's and a rope's
    for (const t of lying.values()) if (t.place === here && t.id !== 'tool/call' && !X.sys.captains?.fighting && !(t.id === 'book/ledger' && G.one('captain/tally', 'beaten') !== YES) /* (it's under his paws) */) { const d = dist(t.pos); if (d < 2.1 && Math.abs(t.y - P.pos.y) < 1.8) consider(d, d < 1.7 ? 1.6 : 1.1, takePrompt, t); } // (at arm's length it comes before what the captain sitting over it has to say)
    const drops = () => { for (const c of DROPS) if (c.left && c.place === here) { const d = dist(c.pos); if (d < 2.3 && Math.abs(c.pos.y - P.pos.y) < 1.5) consider(d, d < 1.9 ? 1 : 0.45, dropPrompt, c); } };
    if (X.sys.combat?.inFight) { if (body.s.acorns < 5 && !X.sys.captains?.fighting) drops(); return best && best(); } // (with not a pawful to put down before what's after her, a heap at her feet is all that'd stop it: gentle.js)
    for (const g of gates) {
      if (!g.shut || (g.crawl && g.place !== here)) continue;
      const d = near(g.box, P.pos); if (d < 1.7 && P.pos.y > g.box.min.y - 1.5 && P.pos.y < g.box.max.y && (g.ends.includes(here) || overLine(g, here))) consider(d, G.holds(g.tool) || opening(g) ? 1.5 : 0.8, gatePrompt, g);
    }
    for (const g of ends) if (!g.shut && g.place === here) { const d = near(g.box, P.pos); if (d < 1) consider(d, 1.5, crawlPrompt, g); }
    for (const n of NOOKS) {
      if (n.got || n.place !== here || Math.abs(n.pos.y - P.pos.y) > 1.6) continue;
      if (n.seal && !n.open) { const d = dist(n.front); if (d < 1.9) consider(d, d < 1.5 ? 1 : 0.7, sealPrompt, n); } else { const d = dist(n.pos); if (d < 1.8) consider(d, d < 1.5 ? 1 : 0.7, nookPrompt, n); }
    }
    drops();
    if (carrying) { const d = dist(shelf.pos); if (d < 2.4 && here === LIBRARY) consider(d, d < 2.2 ? 1.6 : 0.6, shelvePrompt, carrying); }
    for (const s of looks) {
      if (s.place !== here || s === left?.s || Math.abs(s.pos.y - P.pos.y) > 2 || !there(s)) continue;
      const d = dist(s.pos), old = s.kind === 'stone' || s.kind === 'sign' ? body.flag(`finds/read/${s.id}`) : known(s.id), plain = s.kind === 'detail' || PLAIN.has(s.id) || !!QUIET[s.id]; if (old && QUIET[s.id]) continue; // once is enough
      // what she's already seen is quiet: only standing still by it brings it back. And a thing with writing on it comes before a thing without
      const to = !old && faces(s.pos, d), full = to && d < 1.9;
      if (d < (old ? Math.min(2, s.r) : s.r) && (!old || X.speed < 0.5)) consider(full ? d * 0.35 : d, old ? 0.2 : full && d < 1.5 && s.id === 'gap' ? 1.5 /* Rue sits a pace from it and always has something to say: turned to the shelf, she's turned from Rue */ : full ? (plain ? 1 : 1.1) : d < 1.5 && !old ? 0.9 : to ? 0.6 : 0.4, plain ? lookPrompt : readPrompt, s);
    }
    return best && best();
  }
  const above = (s) => new THREE.Vector3(s.pos.x + Math.sin(s.face || 0) * 0.4, s.pos.y + 0.9, s.pos.z + Math.cos(s.face || 0) * 0.4); // what hangs on the hall's walls isn't offered through them (main.js): a little out from it
  const takePrompt = (t) => ({ text: say(WORDS.act.take, { it: t.id.startsWith('piece/') ? G.one(t.id, 'name') || 'the piece of Mercy' : X.thing(t.id).replace(/^a /, 'the ') }), go: () => {}, f: t.f, at: new THREE.Vector3(t.pos.x, t.y + 0.5, t.pos.z) }); // the moment follows from the firing
  const toolWord = (id) => Cap(id ? X.thing(id) : '');
  // Turned back from a closed way: what she sees, and the second time she comes without it, what it wants.
  const turns = new Map();
  function turned(id, w, tool, d) {
    const key = `finds/shut/${id}`; if (!turns.has(id)) { turns.set(id, { d, place: G.at() }); body.flag(key, Math.min(9, (body.flag(key) || 0) + 1)); }
    const l = leftLying().find((k) => k.id === tool); if (l) return `${say(w)} ${say(WORDS.shut.left, { it: l.name, place: X.placeName(l.place) })}`;
    return body.flag(key) > 1 && w[1] ? `${say(w)} ${say([w[1]], { tool: toolWord(tool) })}` : say(w);
  }
  const gatePrompt = (g) => { const f = opening(g), here = G.at(); if (!f && !g.ends.includes(here) && G.holds(g.tool)) return { text: say(WORDS.act[g.what] || WORDS.act.wall), go: () => lean(g, here) }; if (f) return { text: say(WORDS.act[g.what] || WORDS.act.wall), f, go: () => {} }; return { text: turned(g.way, WORDS.shut[g.what] || WORDS.shut.wall, g.tool, () => near(g.box, P.pos)) }; };
  const crawlPrompt = (g) => { const to = g.ends.find((p) => p !== g.place), f = G.walking(g.place, to); return f && G.may(f).fired ? { text: say(WORDS.act.crawl, { it: X.placeName(to) }), go: () => through(to, f) } : { text: '' }; };
  const sealPrompt = (n) => { const b = n.seal === 'brambles', tool = b ? 'tool/billhook' : 'tool/mattock'; return G.holds(tool) ? { text: say(b ? WORDS.act.brambles : WORDS.act.wall), go: () => unseal(n) } : { text: turned(`nook/${n.id}`, b ? WORDS.shut.brambles : WORDS.shut.crack, tool, () => dist(n.front)) }; };
  const nookPrompt = (n) => ({ text: say(n.honey ? WORDS.act.honey : WORDS.act.acorns), go: () => takeNook(n) });
  const dropPrompt = (d) => ({ text: say(WORDS.act.acorns), go: () => gather(d) });
  const sightPrompt = (s, verb, go) => { const f = s.kind === 'stone' || known(s.id) ? null : seeing(s); if (f && !G.may(f).fired) return { text: '' }; return { text: say(verb, { it: s.label }), go: () => go(s), ...(s.place === LIBRARY && { at: above(s) }), ...(f ? { f } : {}) }; };
  const lookPrompt = (s) => sightPrompt(s, WORDS.act.look, s.kind === 'stone' ? read : lookAt), readPrompt = (s) => sightPrompt(s, WORDS.act.read, s.kind === 'sign' ? lookAt : read);
  // The ledger, once she has it: a book like any other, and it goes on the shelf like any other (custom/giving shelve).
  let carrying = null;
  const shelved = new THREE.Mesh(shapeOf('book/ledger').dull, dull); shelved.position.set(shelf.pos.x - 0.08, shelf.pos.y + GAP.y + 0.26, shelf.pos.z + GAP.x); shelved.rotation.set(0, 0, Math.PI / 2); shelved.scale.set(0.8, 1, 0.42); layer.add(shelved);
  const shelvePrompt = (id) => { const f = { machine: 'custom/giving', transition: 'shelve', params: { who: PAGE, book: id } }; return G.may(f).fired ? { text: say(WORDS.act.shelve, { it: X.thing(id) }), f, go: () => bus.emit('find', { id, kind: 'shelved' }) } : { text: '' }; };

  function sync() {
    const now = new Map();
    for (const [k, alts] of G.w.facts) {
      if (!k.endsWith('\u0000at')) continue;
      const id = k.slice(0, k.indexOf('\u0000')); if (!/^(tool|piece)\//.test(id) && id !== 'book/ledger') continue;
      const place = alts[0]?.node; if (place && a[place] && !(id === 'book/ledger' && place === LIBRARY)) now.set(id, place);
    }
    for (const id of [...lying.keys()]) if (now.get(id) !== lying.get(id).place) lift(id);
    for (const [id, place] of now) if (!lying.has(id)) lay(id, place);
    for (const g of gates) { const shut = G.one(g.way, 'passable') !== YES; if (!shut && g.shut) opened(g, !g.seals.length && primed && g.ends.includes(G.at()) && near(g.box, P.pos) < 40); g.shut = shut; if (g.crawl) for (const m of g.meshes) m.visible = shut; }
    const has = new Set(TOOLIDS.filter((id) => G.holds(id)));
    if (carries) for (const id of has) if (!carries.has(id) && !waiting.includes(id)) waiting.push(id);
    carries = new Set([...(carries || []), ...has]); // (what she's put by and takes up again isn't new to her)
    carrying = G.holds('book/ledger') ? 'book/ledger' : null; shelved.visible = G.one('book/ledger', 'at') === LIBRARY;
    for (const s of sights) if (s.later) { const on = LATER[s.id](); for (const m of s.later) m.visible = on; }
    turnSeason();
    const got = learned(); if (got.length) together(got);
  }
  // What a captain let fall beside his piece of Mercy, she takes with it: his billhook, his mattock. Lying a pace off in the
  // straw it was walked past, and then there was no way through the brambles. It's the same firing, a step later, and it goes
  // up over her head when the piece has come down.
  let besides = null;
  bus.on('fired', ({ f }) => { // a thing picked up off the ground: she lifts it there and then
    if (f.machine !== 'custom/taking' || f.params.who !== PAGE) return;
    const id = f.params.thing; if (!/^(tool|piece)\//.test(id) && id !== 'book/ledger') return;
    (carries ||= new Set()).add(id); if (held || X.sys.combat?.inFight || X.sys.captains?.fighting) waiting.push(id); else moment(id);
    if (id.startsWith('piece/')) for (const t of lying.values()) if (t.place === f.params.place && HIS[t.id] === dropper(id)) besides = t;
  });

  // The red squirrel putting its sling in her paws is the red squirrel showing her how: the sighting goes with the gift.
  let shown = false; bus.on('fired', ({ f }) => { if (f.machine === 'custom/giving' && f.params.thing === 'tool/sling' && f.params.to === PAGE) shown = true; });
  function watched() { shown = false; const s = sights.find((k) => k.id === 'detail/sling'), f = s && !known(s.id) && seeing(s); if (f && G.may(f).fired) { G.fire(f); bus.emit('find', { id: s.id, kind: 'detail' }); } }

  // ---------------------------------------------------------------- every step
  const star = new THREE.Mesh((() => { const g = new THREE.BufferGeometry(), v = [], w = 0.07; for (const [x, y] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) v.push(0, 0, 0, x * 0.5 - y * 0 , y * 0.5, 0, 0, 0, 0); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0.5, 0, -w, 0, 0, w, 0, 0, 0, -0.5, 0, w, 0, 0, -w, 0, 0, 0.5, 0, 0, 0, w, 0, 0, -w, 0, -0.5, 0, 0, 0, -w, 0, 0, w, 0], 3)); return g; })(), new THREE.MeshBasicMaterial({ color: 0xfff8d8, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide }));
  star.renderOrder = 4; layer.add(star);
  // The hook on the rail has waited for her lid all this time. When it's all over it catches the light, until she's hung it there once (story.js has the prompt).
  const waits = (s) => { if (s.id !== 'detail/tamsinlid' || !rung() || !body.flag('story/ended') || body.flag('finds/hung')) return false; if (G.holds('tool/lid')) return true; if (G.holds('tool/lid', 'npc/tamsin')) body.flag('finds/hung', 1); return false; };
  let glint = null, glintT = 0, came = 0;
  function update(dt) {
    const t = X.time, here = G.at();
    if (shown) watched();
    if (besides) { const t = besides; besides = null; if (G.may(t.f).fired) G.fire(t.f); }
    if (here !== 'place/springhead') came = 0; else if (P.mode === 'walk' && P.grounded && !gaze && !held && !ui.modal && (came += dt) > 1.4) { const s = sights.find((k) => k.id === 'sign/springhead'), f = s && !known(s.id) && seeing(s); if (f && G.may(f).fired) G.fire(f); came = -1e9; } // finding the Springhead is what turns the Burning to embers (design), and the red sky and the Granary's doors wait on that: she can't come away without having seen the stone. What's cut on it is there to be read, if she goes up to it
    if (left && Math.hypot(P.pos.x - left.x, P.pos.z - left.z) > 1.1) left = null;
    if (dawning && (dawning.t -= dt) <= 0) { const g = dawning.got; dawning = null; together(g); }
    for (const [id, v] of turns) if (v.place !== here || v.d() > 9) turns.delete(id); // she has gone away from it: the next time is another time
    const fight = !!(X.sys.combat?.inFight || X.sys.captains?.fighting); if (fight && held) endHeld(); // it's never over her head in a fight: it waits, or it's done
    if (waiting.length && !held && !quiet && !ui.modal && !fight && P.mode === 'walk') moment(waiting.shift());
    // what's lying about has a little life of its own
    for (const k of lying.values()) {
      const far = dist(k.pos) > 60 || !!X.sys.captains?.holds?.(dropper(k.id)); k.g.visible = !far; if (far) continue;
      if (k.kind === 'piece') { k.g.position.y = k.y + 0.22 + Math.sin(t * 1.6) * 0.06; k.g.rotation.y = t * 0.7; }
      if (k.h) k.h.scale.setScalar(k.sh.halo[1] * (1 + 0.1 * Math.sin(t * 2.3 + k.pos.x)));
    }
    if (held) {
      held.t += dt; if (held.t > 0.7 && X.speed > 1.2 && held.end > held.t + 0.4) held.end = held.t + 0.4;
      if (held.wait) { // taken at a run, a piece of her stops her where she is till she lets go of the stick, or for as long as it takes to see it
        if (Math.hypot(...X.input.move) < 0.25 || held.t > 1.7 || X.view !== shot) { held.wait = false; if (X.wade === feet) X.wade = undefined; feet = undefined; } else if (X.wade === undefined) X.wade = feet = 0;
      }
      if (held.turn !== null && held.t < 0.6 && X.speed < 1) P.face += turnBy(P.face, held.turn) * Math.min(1, dt * 11);
      if (held.t >= held.end) endHeld(); else {
        const k = Math.min(1, held.t / 0.25), o = Math.min(1, (held.end - held.t) / 0.3);
        heldAt.position.set(P.pos.x, P.pos.y + 0.9 + 0.95 * k - (1 - o) * 0.7, P.pos.z); heldAt.scale.setScalar(Math.max(0.01, k * o)); heldAt.userData.g.rotation.y = held.yaw + Math.sin(held.t * 1.4) * 0.45;
      }
    }
    if (quiet) stepRegard(dt);
    if (gaze) {
      const g = gaze; g.t -= dt; P.face += turnBy(P.face, g.yaw) * Math.min(1, dt * 12); X.C.yaw += turnBy(X.C.yaw, g.cam) * Math.min(1, dt * 7); X.C.lookT = 0;
      if (g.t <= 0) { gaze = null; if (!ui.modal && P.mode === 'walk') g.then(); }
    }
    for (let i = falling.length; i--;) if (!falling[i].update(dt)) falling.splice(i, 1);
    if (crawl) { // dark, the other end, and light again
      crawl.t += dt; X.fade = crawl.t < 0.45 ? crawl.t / 0.45 : Math.max(0, 1 - (crawl.t - 0.7) / 0.5);
      if (!crawl.moved && crawl.t > 0.55 && !G.fire(crawl.f).fired) crawl.moved = true; // something came to hold the way in the meantime
      else if (!crawl.moved && crawl.t > 0.55) { crawl.moved = true; // fired and stood there in the one step, or main.js would see her in the wrong place and walk her back
         const g = ends.find((e) => e.place === crawl.to), c = g.box.getCenter(new THREE.Vector3()), to = a[crawl.to]; X.stand(new THREE.Vector3(c.x + Math.sign(to.x - c.x) * Math.min(1.4, Math.abs(to.x - c.x)), to.y, c.z + Math.sign(to.z - c.z) * Math.min(1.4, Math.abs(to.z - c.z)))); X.C.lookT = 9; }
      if (crawl.t > 1.25) { crawl = null; X.fade = 0; }
    }
    if (knitT > 0) { const was = knitT; knitT = Math.max(0, knitT - dt); if (Math.floor(was * 9) !== Math.floor(knitT * 9) && knitT > 0.4) { const q = knitT * 7.3; mote(P.pos.x + Math.cos(q) * 1.1, P.pos.y + 0.15, P.pos.z + Math.sin(q) * 1.1, 0, 0, 0, Math.floor(knitT * 9) % 2 ? 0xfff0b0 : 0xd8f0c0, 0.065, 1.1, 0, true); } }
    if (alive) {
      moteMesh.visible = true;
      for (let i = 0; i < MOTES; i++) {
        const m = motes[i]; if (!m.on) continue;
        m.t += dt; if (m.t >= m.life) { m.on = false; alive--; moteMesh.setMatrixAt(i, ZERO); continue; }
        const u = m.t / m.life;
        if (m.to) { const k = Math.min(1, dt * (1 + u * 5)); m.p.x += (P.pos.x - m.p.x) * k * u; m.p.z += (P.pos.z - m.p.z) * k * u; m.p.y += dt * 1.9 * (1 - u * 0.4); } else { m.v.y -= m.g * dt; m.p.addScaledVector(m.v, dt); }
        moteMesh.setMatrixAt(i, mat4.compose(mp.copy(m.p), quat.setFromEuler(eul.set(m.t * 5 + m.spin, m.t * m.spin, 0)), ms.setScalar(m.size * (m.to ? 0.6 + Math.sin(u * Math.PI) * 0.7 : 1 - u * u))));
      }
      moteMesh.instanceMatrix.needsUpdate = true;
    } else moteMesh.visible = false;
    // one small star over the nearest thing she hasn't looked at, now and then: enough to turn her head, not to lead her
    if ((glintT -= dt) <= 0) { glintT = 0.4; glint = null; let bd = 13; for (const s of looks) { if (s.place !== here || s.kind === 'stone' || (known(s.id) && !waits(s)) || !there(s)) continue; const d = dist(s.pos) - (known(s.id) ? 9 : 0); if (d < bd && Math.abs(s.pos.y - P.pos.y) < 5) { bd = d; glint = s; } } for (const n of NOOKS) if (!n.got && n.place === here && (!n.seal || n.open)) { const d = dist(n.pos); if (d < bd && Math.abs(n.pos.y - P.pos.y) < 5) { bd = d; glint = n; } } }
    const beat = (t % 2.4) / 0.7; star.visible = !!glint && !quiet && beat < 1 && !X.sys.combat?.inFight && !X.sys.story?.scene;
    if (star.visible) { star.position.set(glint.pos.x, glint.pos.y + 1.25, glint.pos.z); star.scale.setScalar(0.75 * Math.sin(beat * Math.PI)); }
  }
  const camQ = X.camera.quaternion, inv = new THREE.Quaternion();
  function drawn() { // halos and the star turn to the camera last, once it has settled for the frame
    for (const h of faced) { if (!h.parent.visible) continue; h.parent.getWorldQuaternion(inv).invert(); h.quaternion.copy(inv).multiply(camQ); }
    if (star.visible) star.quaternion.copy(camQ);
    // her arms go up with it, over whatever pose the step left her in
    const j = held && X.page.rig?.j; if (j?.armL && j.armR) {
      const k = Math.min(1, held.t / 0.25, (held.end - held.t) / 0.3), to = (o, x, z) => { o.rotation.x += (x - o.rotation.x) * k; o.rotation.z += (z - o.rotation.z) * k; o.rotation.y *= 1 - k; };
      to(j.armL, -2.95, 0.12); to(j.armR, -2.95, -0.12); if (j.foreL) { j.foreL.rotation.x *= 1 - k * 0.8; j.foreR.rotation.x *= 1 - k * 0.8; }
    }
  }

  function chronicle(f) {
    if (f.machine === 'custom/seeing') { const s = looks.find((k) => k.id === f.params.thing); return s?.id === 'detail/squirrelcache' ? '' : s ? say(s.kind === 'detail' ? WORDS.chron.look : WORDS.chron.read, { it: s.label }) : undefined; }
    if (WORDS.opened[f.machine]) return say(WORDS.opened[f.machine]);
    if (f.machine === 'custom/giving' && f.transition === 'shelve') return say(WORDS.chron.shelve, { it: X.thing(f.params.book) });
    if (f.machine === 'custom/giving' && f.transition === 'teach' && f.params.from?.startsWith('book/')) return say(WORDS.chron.recipe, { it: G.one(f.params.recipe, 'name') || f.params.recipe.split('/')[1] });
    return undefined;
  }

  /** A page is up, or somebeast's talking: what was over her head isn't any longer (the lid hung there all through Wend's first words, 12-26), and the lens is hers. What's put in her paws in the middle of a talk hasn't begun (t: 0), and has its moment after. */
  function still() {
    if (X.view === shot && held.t > 0 || X.view === regarding) { X.camera.position.copy(mainEye); X.camera.quaternion.copy(mainQ); X.camera.updateMatrixWorld(); } // where main.js had the lens, with the two of them in it: it's not moved again till the talk's done
    if (held?.t > 0) endHeld(); if (quiet) { const g = quiet.got; quiet = null; near_(X.camera, 1); if (X.view === regarding) X.view = null; if (g.length) dawn(g, 0.6); }
  }

  return {
    prompt, sync, update, still, draw: drawn, chronicle, putBy,
    /** Lift something over her head, with its name and no more: for whoever else hands her a thing. id: a tool, or 'honey'. */
    hold: (id, big) => raise(id === 'honey' ? shape('comb', COMB) : shapeOf(id), big, true, id.startsWith('piece/')),
    burst, knit,
    get holding() { return !!held; },
    /** And the lens is on the two of them: her, and what she has got hold of. */
    get lifting() { return !!held && X.view === shot; },
    /** She's at a quiet sight: the glass keeps clear of it (ui.js). */
    get regarding() { return !!quiet; },
    /** What she has seen and put together, for a page of a menu: [{ id, text }]. The deep facts aren't in it. */
    get seen() { return looks.filter((s) => s.kind !== 'stone' && known(s.id)).map((s) => ({ id: s.id, text: textOf(s.id) || s.label })); },
    get known() { return [...facts].filter((id) => layerOf(id) < 3).map((id) => ({ id, text: G.one(id, 'text') })); },
    get left() { return leftLying(); },
    looks, lying, nooks: NOOKS, drops: DROPS, gates, shelf: shelf.pos, spine: shelved,
    WORDS,
  };
}
