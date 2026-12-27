// The gentle way (Jason, 2026-12-26): nobeast in Greenstone need ever be struck, and it's a way to play it, not a way out
// of it. The captains wear themselves out (combat.js, tire). This is the rest: the wild ones, and what the game keeps count of.
//
// - ACORNS. Before a wild beast she hasn't struck, whatever it's in the middle of, she can put down five. A blow that's
//   already coming comes. Then it stops, looks at them, looks at her, and comes and has them; and it's no trouble to her till
//   she next rests. Whoever's with it, of its own kind, holds off a few seconds, looking.
// - A DISH. Beside one that's had her acorns, she can hold out what she's brought from Tamsin's table. That's for good. It takes off
//   what it was carrying for Tally and leaves it lying there, and the acorns it had on it are hers.
//   With no acorns by her she can hold it out as she is, and it'll come and have that.
// - HER LID. If she hasn't struck it, each blow of its own that comes to nothing on her takes some of the fight out of it, as it does a captain
//   (combat.js, SPENT), and when that's gone it sits down where it is and gets its breath. It's no more trouble that week, either.
// - AFTER. It lives there. It has a fire, or a net, or a flat stone in the sun, and looks up as she goes by. It isn't
//   there to be fought, it isn't swapped for a harder one, and nothing says so: no word, no button.
// - MANNERS. Each kind has one small true thing about how it takes what it's given. Seen, and not said.
// - THE COUNT. The world's told the first time a blow of hers takes something off somebeast (custom/striking), and once. A
//   save from before this can't know (no 'gentle/kept'), and so says nothing either way.
//
// Which are fed is the world's (custom/feeding, `fedBy`). What the frame keeps beside it: 'gentle/fed', where each lives and what kind it was, in the
// order she fed them; 'gentle/settled', whoever has had acorns this week.
//
// Cost: acorns on the ground are one draw, fires another, and none when there are none. A beast that lives somewhere is
// itself, and one mesh of what's round it.
//
// For the others (X.sys.gentle): clean, tied, fed(), keeps(id), has(foe), wild(foe) can it be worn out, wind(foe) it has been. The bus says 'settled' and 'fed', { foe }.
import { KINDS, WILD, makeBeast, makeThing } from './foes.js';

const TAU = Math.PI * 2, PAGE = 'player/page', YES = 'status/yes';
const PAWFUL = 5, REACH = 6, NEAR = 3; // how many she puts down; how near a beast has to be for that; and for a dish
const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
const diff = (a, b) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };
const hash = (s) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return ((h ^ (h >>> 13)) >>> 0) / 4294967296; };

const WORDS = {
  acorns: 'Put down a few acorns', // new
  dish: (d) => `Hold out ${d}`, // (the crews' own word for it: crews.js)
};

// How each kind takes a pawful. stop: how long it stands and looks at them first. eye: and then at her. each: how long over one.
const MANNERS = {
  rat: { stop: 0.12, eye: 0, quick: 1.15, each: 0.42 }, // comes at once
  packrat: { stop: 0.3, eye: 0.35, round: true, each: 0.5 }, // looks round for the rest of them before it'll touch one
  collector: { stop: 0.35, eye: 0.4, counts: true, each: 0.62 }, // counts them; and gets so far, and stops
  weasel: { stop: 0.45, eye: 0.55, off: true, each: 0.5 }, // has the lot, and goes and eats them where it can see her
  mink: { stop: 0.5, eye: 0.7, back: true, each: 0.6 }, // turns its back on her to eat, and looks over its shoulder
  stoat: { stop: 0.5, eye: 0.6, plants: true, each: 0.66 }, // stands its spear in the ground, and only then
  shieldstoat: { stop: 0.5, eye: 0.6, seat: true, each: 0.66 }, // lays its shield down, and sits on it
  archer: { stop: 0.35, eye: 0.6, bow: true, each: 0.6 }, // puts the bow down first
  firearcher: { stop: 0.35, eye: 0.6, bow: true, wet: true, each: 0.6 }, // puts its arrow out; and then the bow
  crow: { stop: 0.6, eye: 0.3, circles: true, pecks: true, each: 0.34 }, // walks all the way round them
  magpie: { stop: 0.6, eye: 0.3, circles: true, pecks: true, leaves: 1, each: 0.42 }, // the same; and leaves her one
  adder: { stop: 0.6, eye: 0.8, coils: 'shut' }, // doesn't want them: lies up on them, and shuts its eyes
  reedadder: { stop: 0.6, eye: 0.8, coils: 'open' }, // the same, with its chin on the top of it, and doesn't quite
};
// What each does with itself, once it's had a dish, and what it does it with. Nobeast's told it to.
const LIVES = {
  rat: { held: 'ladle', does: 'stirs', fire: 1 }, collector: { does: 'tends' }, packrat: { does: 'mends' }, weasel: { does: 'basks' }, mink: { held: 'pole', does: 'fishes' },
  stoat: { held: 'broom', does: 'sweeps' }, shieldstoat: { does: 'dines' }, archer: { held: 'basket', does: 'gathers' }, firearcher: { does: 'warms', fire: 1 },
  crow: { does: 'perches' }, magpie: { does: 'sorts' }, adder: { does: 'coils' }, reedadder: { does: 'coils' },
};
const TALLYS = ['held', 'off', 'helm', 'shield', 'band', 'sash']; // what's Tally's, of how it's dressed

export default function make(X) {
  const { THREE, scene, G, P, body, bus } = X, lib = X.lib, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
  const combat = () => X.sys.combat, cue = (n, d, p) => X.sys.sound?.cue?.(n, d || {}, p), puff = (p, n, c, o) => combat()?.fx?.burst?.(p, n, c, o);
  if (X.unread) body.s.flags['gentle/kept'] = 1; // (kept with the first thing that is: an unopened page isn't a save)
  const about = new Map(); // foe -> what's going on with it
  let kept = false, clean = false, begun = false, mine = [], tended = -1, T = 0;

  // ================================================================ whose, and which
  /** A wild one's name in the world: wild/fields0, post/bridge1. Null if it's somebeast's (a captain's, a crew's), or nobeast. */
  const idOf = (f) => f.gentleId || (f.summoned || f.boss ? null : f.id?.startsWith('stray/') ? `wild/${f.id.slice(6)}` : f.id?.startsWith('siege/') ? `post/${f.id.slice(6)}` : null);
  /** Whoever that was she struck, as the world knows it. A summoned one's its captain's. */
  const nodeOf = (f) => (f.summoner ? nodeOf(f.summoner) : idOf(f) || (/^(captain|member)\//.test(f.node || '') ? f.node : null));
  const kindOf = (f) => (MANNERS[f.kind] ? f.kind : null);
  const settled = () => body.flag('gentle/settled') || [];
  const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

  function sync() {
    kept = !!body.flag('gentle/kept'); clean = kept && G.one(PAGE, 'hasStruck') !== YES; if (X.unread && !begun && G.log.length) { begun = true; body.save(); } // (with the first line in her log, so the one's never kept without the other)
    if (tended === G.version) return; tended = G.version; const was = body.flag('gentle/fed') || {}, ids = [];
    for (const k of G.w.facts.keys()) if (k.endsWith('\u0000fedBy')) ids.push(k.slice(0, -6));
    const order = Object.keys(was); mine = ids.filter((id) => /^(wild|post)\//.test(id)).sort((a, b) => (order.indexOf(a) + 1 || 99) - (order.indexOf(b) + 1 || 99)).map((id) => ({ id, ...(was[id] || lost(id)) })).filter((r) => r.kind);
  }
  /** The world has it that she fed this one, and the frame's lost where: its kind and its place are in its name. */
  function lost(id) { const [, place, i] = id.match(/^wild\/([a-z]+)(\d+)$/) || [], kind = WILD[`place/${place}`]?.[+i]; return { kind, place: `place/${place}` }; }
  const look = (kind) => { const q = KINDS[kind], o = Object.fromEntries(Object.entries(q.rig.o).filter(([k]) => !TALLYS.includes(k))); return { ...o, size: q.size || 1 }; };

  // ================================================================ a blow of hers
  bus.on('struck', ({ foe }) => {
    if (about.has(foe)) release(foe);
    if (!kept || G.one(PAGE, 'hasStruck') === YES) return; const beast = nodeOf(foe); if (!beast) return;
    G.fire({ machine: 'custom/striking', transition: 'strike', params: { who: PAGE, beast, place: G.at() } }); sync();
  });

  // ================================================================ acorns on the ground
  const NUTS = 40, nuts = []; // { p, from, t, at (which beast's), n, lies }
  const nutMesh = (() => {
    const pos = [], col = [], c = new THREE.Color(), v = V(), add = (g, hex, sx, sy, sz, y) => { g = g.toNonIndexed(); const a = g.attributes.position; for (let i = 0; i < a.count; i++) { v.fromBufferAttribute(a, i); const k = 0.72 + 0.28 * clamp(v.y + 0.5); c.setHex(hex); pos.push(v.x * sx, v.y * sy + y, v.z * sz); col.push(c.r * k, c.g * k, c.b * k); } };
    add(new THREE.SphereGeometry(1, 6, 4), 0xc88434, 0.085, 0.1, 0.085, 0.08); add(new THREE.SphereGeometry(1, 6, 3, 0, TAU, 0, Math.PI / 2), 0x6a4424, 0.098, 0.07, 0.098, 0.105); add(new THREE.CylinderGeometry(1, 1, 1, 4), 0x4a3018, 0.014, 0.06, 0.014, 0.2);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals();
    const m = new THREE.InstancedMesh(g, new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }), NUTS); m.frustumCulled = false; m.visible = false; m.count = 0; scene.add(m); return m;
  })();
  const m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), e4 = new THREE.Euler(), one = V(1, 1, 1), v0 = V(), v1 = V();
  const floor = (x, z, y) => X.floorBelow(x, y + 0.9, z, 3)?.point.y ?? y;
  function scatter(at, n) {
    const from = V(P.pos.x + Math.sin(P.face) * 0.45, P.pos.y + 0.55, P.pos.z + Math.cos(P.face) * 0.45), out = [];
    for (let k = 0; k < n; k++) { const a = k * 2.4 + 0.6, r = k ? 0.15 + 0.045 * k : 0, x = at.x + Math.sin(a) * r, z = at.z + Math.cos(a) * r, o = { p: V(x, floor(x, z, at.y), z), from, t: -k * 0.025, turn: a * 3, tip: k % 2 ? 1.35 : 0.3 - k * 0.2, gone: 0 }; if (nuts.length >= NUTS) nuts.shift(); nuts.push(o); out.push(o); }
    return out;
  }
  function drawNuts(dt) {
    let n = 0;
    for (let i = nuts.length - 1; i >= 0; i--) { const o = nuts[i]; o.t += dt; if (o.gone && (o.gone -= dt) <= 0) { nuts.splice(i, 1); continue; } }
    for (const o of nuts) {
      const k = clamp(o.t / 0.2), y = k < 1 ? 0.35 * Math.sin(k * Math.PI) : 0; v0.lerpVectors(o.from, o.p, k); v0.y += y;
      nutMesh.setMatrixAt(n++, m4.compose(v0, q4.setFromEuler(e4.set(o.tip + (1 - k) * 5, o.turn, 0)), one));
    }
    nutMesh.count = n; nutMesh.visible = n > 0; if (n) nutMesh.instanceMatrix.needsUpdate = true;
  }
  const eat = (o) => { const i = nuts.indexOf(o); if (i >= 0) nuts.splice(i, 1); };

  // ================================================================ what's put down, and what's round one that lives there
  const TRIM = {
    bow: (P, lay) => { lay('bow', 0, 0.05, 0, 0, 0.4, Math.PI / 2); lay('arrow', 0.24, 0.04, 0.1, Math.PI / 2, 0.7, 0); },
    spear: (P, lay) => lay('spear', 0, 1.42, 0, 0.09, 0, 0.05), blade: (P, lay) => lay('blade', 0, 0.04, 0.3, Math.PI / 2, 0, Math.PI / 2), knife: (P, lay) => lay('knife', 0, 0.04, 0.15, Math.PI / 2, 0, Math.PI / 2),
    board: (P, lay) => { lay('board', 0, 0.06, 0, -Math.PI / 2, 0, 0.3); lay('spear', 0.62, 0.05, 0.3, Math.PI / 2, 0.25, 0); },
  };
  /** What it was carrying for Tally, in a heap. */
  const HEAP = {
    rat: (P, lay) => { lay('blade', 0, 0.04, 0, Math.PI / 2, 0.5, Math.PI / 2); P('CYL', 0x9a2a1a, 0.2, 0.045, 0.2, 0.32, 0.03, -0.2, 0.06); },
    packrat: (P, lay) => lay('knife', 0, 0.04, 0, Math.PI / 2, 0.5, Math.PI / 2),
    collector: (P, lay, kept_) => { if (!kept_) lay('pot', 0.1, 0.27, -0.1, 2.0, 0.5, 0); /* (it finds a use for that) */ lay('blade', -0.3, 0.04, 0.1, Math.PI / 2, 1.4, Math.PI / 2); P('BOX', 0xd8b040, 0.5, 0.03, 0.09, -0.1, 0.02, 0.35, 0, 0.5); },
    stoat: (P, lay) => { lay('spear', 0, 0.05, 0, Math.PI / 2, 0.6, 0); lay('cone', 0.36, 0.1, 0.12, 1.5, 0.4, 0); },
    shieldstoat: (P, lay) => { lay('spear', 0, 0.05, 0, Math.PI / 2, 0.6, 0); lay('cone', 0.36, 0.1, 0.12, 1.5, 0.4, 0); },
    archer: TRIM.bow, firearcher: TRIM.bow, weasel: (P, lay) => lay('knife', 0, 0.04, 0, Math.PI / 2, 0.5, Math.PI / 2), mink: (P, lay) => lay('knife', 0, 0.04, 0, Math.PI / 2, 0.5, Math.PI / 2),
  };
  const season = () => (G.one('sky/greenstone', 'season') || 'season/autumn').slice(7);
  const BLOOM = { spring: [0xf0d84a, 0xf4f0e0, 0xd86a9a], summer: [0xd8402a, 0xf0b030, 0x5a7ad8], autumn: [0xb0482a, 0xc8862a, 0x8a4a7a], winter: [0xd8dcd8, 0x9a8a6a, 0xc03a2a] };
  const HOT = { stirs: 0.85 }, hot = (does) => HOT[does] || 1.25; // how far before it its fire is: under the pot, or clear of its feet
  const logs = (P, z) => { for (let k = 0; k < 3; k++) P('CYL', 0x5a3a20, 0.035, 0.52, 0.035, 0, 0.05 + k * 0.03, z, Math.PI / 2, k * 1.05, 0); for (let k = 0; k < 7; k++) { const a = k * 0.9; P('BALL', 0x8a8478, 0.09, 0.07, 0.09, Math.sin(a) * 0.36, 0.03, z + Math.cos(a) * 0.36); } };
  const ROUND = { // what it has about it, where it sits; +z is before it
    stirs: (P) => { logs(P, hot('stirs')); for (let k = 0; k < 3; k++) { const a = k * 2.09 + 0.5; P('CYL', 0x6a4a2a, 0.022, 1.02, 0.022, Math.sin(a) * 0.19, 0.48, 0.85 + Math.cos(a) * 0.19, -Math.cos(a) * 0.38, 0, Math.sin(a) * 0.38); } P('DISC', 0x3a3c44, 0.19, 0.2, 0.19, 0, 0.36, 0.85); P('DISC', 0xb8743a, 0.165, 0.02, 0.165, 0, 0.465, 0.85, 0, 0, 0, 0); },
    warms: (P) => { logs(P, hot('warms')); for (let k = 0; k < 5; k++) P('CYL', 0x7a5530, 0.03, 0.6, 0.03, 0.75 + (k % 3) * 0.07, 0.04 + (k > 2) * 0.06, 0.2, Math.PI / 2, 0.2, 0); },
    tends: (P, lay, s) => { // the pot, the other way up, with earth in it
      P('DISC', 0x4c4e5a, 0.27, 0.27, 0.27, 0, 0.135, 0.72, 0, 0, 0, 0.25); P('BOX', 0xc89858, 0.05, 0.05, 0.42, 0.36, 0.16, 0.5, 0, 1.0); for (let k = 0; k < 4; k++) P('BOX', 0xf6f2e6, 0.026, 0.15, 0.02, (k - 1.5) * 0.056, 0.13, 0.458, 0, 0, 0, 0); P('DISC', 0x4a3220, 0.24, 0.03, 0.24, 0, 0.27, 0.72);
      for (let k = 0; k < 6; k++) { const a = k * 2.4, r = 0.05 + k * 0.026, h = 0.24 + (k * 7 % 5) * 0.05, x = Math.sin(a) * r, z = 0.72 + Math.cos(a) * r; P('CYL', s === 'winter' ? 0x7a6a4a : 0x4a8a34, 0.012, h, 0.012, x, 0.27 + h / 2, z, Math.cos(a) * 0.12, 0, -Math.sin(a) * 0.12); P('BALL', BLOOM[s][k % 3], 0.055, 0.045, 0.055, x * 1.4, 0.29 + h, 0.72 + (z - 0.72) * 1.4, 0, 0, 0, 0.15); if (s !== 'winter') P('BALL', 0x5a9a3c, 0.075, 0.02, 0.035, x * 1.8, 0.33, 0.72 + (z - 0.72) * 1.8, 0, a, 0.3); } },
    mends: (P) => { // a net, over its knees and away across the grass
      const x0 = -0.55, w = 1.1, y = (u, v) => 0.34 * Math.max(0, 1 - v * 2.6) + 0.025 + 0.03 * Math.sin(u * 9 + v * 7), z = (v) => 0.3 + v * 1.15, col = 0xc8a868;
      for (let i = 0; i <= 7; i++) for (let k = 0; k < 6; k++) { const u = i / 7, a = k / 6, b = (k + 1) / 6, dy = y(u, b) - y(u, a), dz = z(b) - z(a); P('BOX', col, 0.02, 0.02, Math.hypot(dy, dz) * 1.05, x0 + u * w * (1 + a * 0.3) - a * 0.16, (y(u, a) + y(u, b)) / 2, (z(a) + z(b)) / 2, -Math.atan2(dy, dz), 0, 0, 0); }
      for (let k = 0; k <= 6; k++) { const v = k / 6; for (let i = 0; i < 7; i++) P('BOX', col, (w * (1 + v * 0.3)) / 7 * 1.05, 0.02, 0.02, x0 - v * 0.16 + ((i + 0.5) / 7) * w * (1 + v * 0.3), (y(i / 7, v) + y((i + 1) / 7, v)) / 2, z(v), 0, 0, 0, 0); }
      for (let k = 0; k < 4; k++) P('BALL', 0x8a5a34, 0.06, 0.05, 0.06, x0 - 0.16 + k * 0.47, 0.05, 1.47); },
    basks: (P, lay, s) => { if (s === 'winter') return logs(P, hot('basks')); P('DISC', 0xa8a294, 0.6, 0.1, 0.82, 0, 0.03, 0.32, 0, 0); P('SPH', 0x9a9486, 0.2, 0.14, 0.17, -0.62, 0.06, 0.35); },
    fishes: (P) => { P('TAPER', 0xa8824a, 0.17, 0.24, 0.17, -0.55, 0.12, 0.1, Math.PI); P('BALL', 0x9ab0c0, 0.05, 0.04, 0.14, -0.55, 0.26, 0.1, -0.5); P('BALL', 0x8aa4b4, 0.045, 0.04, 0.13, -0.5, 0.25, 0.04, -0.3, 0.8); P('BOX', 0xe8e4d0, 0.008, 1.02, 0.008, 0, 0.55, 2.42, 0, 0, 0, 0); P('BALL', 0xd8402a, 0.05, 0.05, 0.05, 0, 0.05, 2.42, 0, 0, 0, 0); },
    sweeps: (P, lay, s) => { const c = { autumn: [0xb8682a, 0xd8a040, 0x9a4a24], winter: [0xe8ecec, 0xd0d8dc, 0xf4f6f6], spring: [0xf0c8d0, 0xe8e4d8, 0x9ac05a], summer: [0xc8b06a, 0x9aa04a, 0xb89a50] }[s]; P('SPH', c[0], 0.34, 0.16, 0.3, 0.1, 0.03, 0.95); for (let k = 0; k < 16; k++) { const a = k * 2.4, r = 0.2 + k * 0.028; P('BALL', c[k % 3], 0.075, 0.02, 0.05, 0.1 + Math.sin(a) * r, 0.17 - r * 0.24 + (k % 3) * 0.012, 0.95 + Math.cos(a) * r, 0.3 * Math.sin(k), a, 0.2); } },
    dines: (P, lay) => { P('TAPER', 0x7a5a3a, 0.24, 0.34, 0.24, 0, 0.17, 0.78); lay('board', 0, 0.38, 0.78, -Math.PI / 2, 0, 0.3); P('CONE', 0xa8622c, 0.13, 0.12, 0.13, -0.12, 0.47, 0.72, Math.PI); P('DISC', 0xc89048, 0.11, 0.02, 0.11, -0.12, 0.53, 0.72, 0, 0, 0, 0); P('SPH', 0xc88a44, 0.11, 0.07, 0.08, 0.17, 0.46, 0.86, 0, 0.5); },
    gathers: (P, lay, s) => { for (let k = 0; k < 9; k++) { const a = (k % 3) * 2.09 + 0.5 + (k > 2) * 0.2 * (k > 5 ? -1 : 1), r = 1.25 + (k > 2) * 0.16, x = Math.sin(a) * r, z = Math.cos(a) * r, h = 0.1 + (k % 4) * 0.03; if (s === 'autumn' || s === 'winter') { P('CYL', 0xf0e6d0, 0.028, h, 0.028, x, h / 2, z); P('DOME', k % 2 ? 0xb8482a : 0xc89a5a, 0.085, 0.06, 0.085, x, h, z); } else { P('CYL', 0x4a8a34, 0.012, h * 2, 0.012, x, h, z); P('BALL', BLOOM[s][k % 3], 0.05, 0.04, 0.05, x, h * 2, z, 0, 0, 0, 0.15); } } },
    perches: (P) => { P('TAPER', 0x6a5a48, 0.17, 1.0, 0.17, 0, 0.45, 0, 0.03); P('CYL', 0x74634e, 0.1, 1.5, 0.1, 0.05, 1.55, -0.02, -0.02, 0, -0.06); P('CONE', 0x74634e, 0.09, 0.4, 0.09, 0.11, 2.45, -0.03, 0, 0, -0.1); P('CYL', 0x74634e, 0.05, 0.95, 0.05, 0.4, 2.1, 0.1, 0.1, 0, -1.35); P('CYL', 0x6a5a48, 0.04, 0.6, 0.04, -0.22, 1.7, 0, 0, 0, 0.95); },
    sorts: (P) => { P('DISC', 0xa8a294, 0.5, 0.12, 0.34, 0, 0.04, 0.62); [[0xcfd6da, 0], [0xd0a040, 1], [0x8ac0d8, 2], [0xd8402a, 3], [0xf0ece0, 4]].forEach(([c, k]) => P(k % 2 ? 'BALL' : 'BOX', c, 0.065, 0.05, 0.065, (k - 2) * 0.17, 0.13, 0.62 + (k % 2) * 0.05, 0.2, k, 0, 0.1)); },
    coils: (P) => { P('DISC', 0xa8a294, 0.85, 0.16, 0.72, 0, 0.0, 0, 0, 0.5); P('SPH', 0x9a9486, 0.26, 0.2, 0.22, 0.85, 0.04, 0.5); P('SPH', 0x8e887a, 0.18, 0.12, 0.2, -0.9, 0.03, -0.3); },
  };
  const up = V(0, 1, 0), n0 = V();
  /** Put a made thing at a place, turned so, lying to the slope of the ground there. */
  function set(thing, x, y, z, turn, steep = true) {
    const h = steep && X.floorBelow(x, y + 0.9, z, 3); thing.root.position.set(x, h ? h.point.y : y, z); q4.identity(); if (h) q4.setFromUnitVectors(up, n0.copy(h.face.normal).multiplyScalar(Math.sign(h.face.normal.y) || 1));
    thing.root.quaternion.copy(q4).multiply(new THREE.Quaternion().setFromAxisAngle(up, turn)); scene.add(thing.root); return thing;
  }
  const FIRES = 6, fires = new THREE.InstancedMesh(new THREE.ConeGeometry(0.11, 0.42, 5).translate(0, 0.21, 0), new THREE.MeshBasicMaterial({ fog: true }), FIRES * 3); fires.frustumCulled = false; fires.visible = false; fires.count = 0; scene.add(fires);
  { const c = new THREE.Color(); for (let i = 0; i < FIRES * 3; i++) fires.setColorAt(i, c.setHex([0xff8a2a, 0xffc04a, 0xff6a1a][i % 3])); }
  function burn() {
    let n = 0;
    for (const b of about.values()) if (b.hot && n < FIRES * 3) for (let k = 0; k < 3; k++) { const s = 0.75 + 0.25 * Math.sin(T * (9 + k * 2.7) + k * 2 + b.seed * 9); v0.copy(b.hot); v0.x += (k - 1) * 0.1; v0.z += (k % 2) * 0.08; fires.setMatrixAt(n++, m4.compose(v0, q4.identity(), v1.set(1 - k * 0.12, s * (1.2 - k * 0.2), 1 - k * 0.12))); }
    fires.count = n; fires.visible = n > 0; if (n) fires.instanceMatrix.needsUpdate = true;
  }

  // ================================================================ one that has had something of her
  const go = (b, st) => { b.st = st; b.t = 0; b.k = 0; };
  const toHer = (f) => Math.atan2(P.pos.x - f.pos.x, P.pos.z - f.pos.z);
  const turn = (f, a, k) => { f.face += clamp(diff(f.face, a), -k, k); };
  const eyes = (f, p) => clamp(diff(f.face, Math.atan2(p.x - f.pos.x, p.z - f.pos.z)), -1.2, 1.2);
  const step_ = { x: 0, z: 0, sp: 0 };
  /** On its way to x, z: how it's to go, or null when it's there (or can get no nearer). */
  function to(b, x, z, near, sp, dt) {
    const f = b.f, dx = x - f.pos.x, dz = z - f.pos.z, d = Math.hypot(dx, dz); if (d <= near) { b.jam = 0; return null; }
    let ux = dx / d, uz = dz / d; if (!f.clear(dt, ux, uz)) { b.jam += dt; const tx = uz * f.side, tz = -ux * f.side; if (f.okSide) { ux = tx; uz = tz; } else { ux = uz = 0; } }
    b.last = Math.min(b.last ?? 99, d); if (b.t > 1.5 + b.far / Math.max(0.5, sp) * 1.8 || b.jam > 2.2) { b.jam = 0; return null; }
    turn(f, Math.atan2(dx, dz), dt * 7); step_.x = ux; step_.z = uz; step_.sp = sp; return step_;
  }
  const off = (b, x, z) => { b.far = Math.hypot(x - b.f.pos.x, z - b.f.pos.z); b.jam = 0; };
  /** Round and round and into the middle: where the length of a snake lies when it's coiled. (Its body goes where its trail says: foes.js.) */
  function coil(f, dt, k = 2.6) {
    const { trail: tr, r: R, step } = f.rig; if (!tr?.length) return; const z = f.rig.size, s = step * z, e = 1 - Math.exp(-k * dt); let r = R * z * 1.1, a = f.face + Math.PI, up_ = R * z * 0.9;
    for (let i = 1; i < tr.length; i++) { const da = s / r; a += da; r += da * R * z * 0.34; up_ = Math.max(0, up_ - s * 0.12); const q = tr[i]; q.x += (f.pos.x + Math.sin(a) * r - q.x) * e; q.z += (f.pos.z + Math.cos(a) * r - q.z) * e; q.y += (f.pos.y + up_ - q.y) * e; }
  }
  const show = (f, names, on) => { for (const n of names) if (f.rig.j[n]) f.rig.show(n, on); };
  const LAYS = { bow: ['off_bow', 'arrow', 'firearrow'], spear: ['spear'], board: ['shield_board', 'spear'], blade: ['blade'], knife: ['knife'] };
  /** It puts down what it was going to use on her. */
  function lay(b, what, side = 0.7) {
    const f = b.f, a = f.face + side; show(f, LAYS[what], false); b.laid = what; b.trim?.free(); f.rig.held = null;
    b.trim = set(makeThing(what, TRIM[what]), f.pos.x + Math.sin(a) * 0.5, f.ground, f.pos.z + Math.cos(a) * 0.5, f.face, what !== 'spear'); if (what === 'board') { b.seat = b.trim.root.position.clone(); }
  }
  function takeUp(b) { if (!b.laid) return; const f = b.f; show(f, LAYS[b.laid], true); f.rig.held = f.def.rig.o?.held || null; b.laid = null; b.trim?.free(); b.trim = null; }

  const STEPS = {
    puffed(b, dt) { // it's got no more in it: down, and looking at her, and blowing
      const f = b.f, Q = f.doing, bird = f.rig.kind === 'bird', snake = f.rig.kind === 'snake'; turn(f, toHer(f), dt * 3); if (snake) coil(f, dt); else if (!bird) Q.a = 'sit'; Q.look = b.t % 2.6 < 1.9 ? eyes(f, P.pos) : 0;
      const n = Math.floor(b.t / 0.8); if (n !== b.n) { b.n = n; pant(f, Math.max(2, 6 - n)); } if (b.t > 6.5) home(b); return null;
    },
    stop(b, dt) { // it's seen them
      const f = b.f, m = b.m; turn(f, Math.atan2(b.at.x - f.pos.x, b.at.z - f.pos.z), dt * 9); f.doing.look = eyes(f, b.at); if (f.alt > 0.25) { b.t = Math.min(b.t, 0.2); return null; }
      if (m.bow || m.plants || m.seat) { if (b.t > 0.18 && !b.laid) { if (m.wet) puff(v0.set(f.pos.x + Math.sin(f.face - 0.5) * 0.5, f.ground + 0.25, f.pos.z + Math.cos(f.face - 0.5) * 0.5), 9, 0xb8b4ac, { speed: 0.9, size: 0.13, g: -1.2, up: 0.7, life: 0.9, drag: 2 }); lay(b, m.bow ? 'bow' : m.plants ? 'spear' : 'board'); cue('armor', { foe: f }, f.pos); } f.doing.a = 'reach'; f.doing.k = clamp(b.t / 0.6); if (b.t < 0.62) return null; }
      if (b.t > m.stop) go(b, m.eye ? 'eye' : 'come'); return null;
    },
    eye(b, dt) { const f = b.f; f.doing.look = eyes(f, P.pos); if (b.m.round) f.doing.look = Math.sin(b.t * 11) * 0.95; if (b.t > b.m.eye) { off(b, b.at.x, b.at.z); go(b, 'come'); } return null; },
    come(b, dt) {
      const f = b.f, m = b.m, near = m.coils ? 0.12 : m.circles ? 1.0 : 0.74; f.doing.look = eyes(f, b.at);
      const r = to(b, b.at.x, b.at.z, near, f.def.speed * (m.quick || 0.62), dt); if (r) return r;
      if (!b.told) { b.told = true; bus.emit('settled', { foe: f }); }
      go(b, m.circles ? 'round' : m.counts ? 'count' : m.coils ? 'curl' : m.off ? 'grab' : m.back || m.seat ? 'grab' : 'eat'); b.a0 = Math.atan2(f.pos.x - b.at.x, f.pos.z - b.at.z); return null;
    },
    round(b, dt) { // all the way round them, with an eye on them
      const f = b.f, a = b.a0 + 0.35 + (b.t * 1.45) / 0.95, x = b.at.x + Math.sin(a) * 1.0, z = b.at.z + Math.cos(a) * 1.0; b.far = 9; f.doing.look = eyes(f, b.at);
      if (b.t > (TAU * 0.95) / 1.45 + 0.1) { go(b, 'eat'); return null; } const t = b.t; b.t = 0.5; const r = to(b, x, z, 0.06, 1.6, dt); b.t = t; return r;
    },
    count(b, dt) { // one; and one; and one. It's what he's for
      const f = b.f, n = Math.min(b.left.length, Math.floor(b.t / 0.42)), q = b.left[Math.min(n, b.left.length - 1)]; if (q) turn(f, Math.atan2(q.p.x - f.pos.x, q.p.z - f.pos.z), dt * 5);
      if (b.t < 0.42 * 4) { f.doing.a = 'reach'; f.doing.k = 0.32 + 0.3 * Math.sin((b.t % 0.42) / 0.42 * Math.PI); f.doing.look = eyes(f, q ? q.p : b.at); if (n !== b.k) { b.k = n; cue('tick', {}, f.pos); } } // (four, and not the fifth)
      else { f.doing.look = b.t < 0.42 * 4 + 0.9 ? eyes(f, b.at) : eyes(f, P.pos); if (b.t > 0.42 * 4 + 1.9) go(b, 'eat'); }
      return null;
    },
    grab(b, dt) { // the lot, in one
      const f = b.f; f.doing.a = 'reach'; f.doing.k = clamp(b.t / 0.5); if (b.t > 0.25 && b.left.length) { for (const o of b.left) eat(o); b.paw = b.left.length; b.left = []; }
      if (b.t < 0.5) return null; if (b.m.back || b.m.seat) { go(b, 'eat'); return null; }
      const a0 = Math.atan2(f.pos.x - P.pos.x, f.pos.z - P.pos.z); b.go = null; for (const da of [0, 0.6, -0.6, 1.2, -1.2, 1.9, -1.9]) { const x = P.pos.x + Math.sin(a0 + da) * 5, z = P.pos.z + Math.cos(a0 + da) * 5, h = X.floorBelow(x, f.ground + 1.4, z, 3), w = lib.waterAt(x, z); if (h && Math.abs(h.point.y - f.ground) < 1 && (w === null || w < h.point.y + 0.05) && !X.solidBetween(v0.set(x, h.point.y + 0.9, z), v1.set(P.pos.x, P.pos.y + 0.8, P.pos.z)) && !X.solidBetween(v0, v1.set(f.pos.x, f.ground + 0.8, f.pos.z))) { b.go = h.point.clone(); break; } }
      if (b.go) off(b, b.go.x, b.go.z); go(b, b.go ? 'off' : 'eat'); return null;
    },
    off(b, dt) { const r = to(b, b.go.x, b.go.z, 0.3, b.f.def.speed * 0.95, dt); if (r) return r; go(b, 'eat'); return null; },
    eat(b, dt) {
      const f = b.f, m = b.m, Q = f.doing, n = b.paw ?? b.left.length, all = b.paw !== undefined; if (b.k === 0) { b.k = 1; b.n = n; b.ate = 0; b.nextCue = 0; b.away = m.back ? toHer(f) + Math.PI + 0.5 : null; const own = f.def.rig.o?.held; if (!b.laid && TRIM[own]) lay(b, own, -1.1); if (m.seat && b.seat) off(b, b.seat.x, b.seat.z); }
      if (m.seat && b.seat && !b.sat) { b.t = 0; b.wait = (b.wait || 0) + dt; b.t = b.wait; const r = to(b, b.seat.x, b.seat.z, 0.16, 1.6, dt); b.t = 0; if (r) return r; b.sat = true; }
      turn(f, m.back ? b.away : m.off || m.seat ? toHer(f) : Math.atan2(b.at.x - f.pos.x, b.at.z - f.pos.z), dt * 6);
      const each = m.each, i = Math.floor(b.t / each), q = (b.t % each) / each, stop = b.n - (m.leaves || 0); if (b.t > b.nextCue && i < stop) { b.nextCue = b.t + 2.2; cue('gnawing', { size: f.sz }, f.pos); }
      Q.y = b.sat ? 0.1 : 0;
      if (i < stop) {
        if (m.pecks) { Q.a = 'peck'; Q.st = q < 0.4 ? 'w' : q < 0.62 ? 'a' : 'r'; Q.k = q < 0.4 ? q / 0.4 : q < 0.62 ? (q - 0.4) / 0.22 : (q - 0.62) / 0.38; } else { Q.a = 'nibble'; Q.k = all ? 0 : clamp(q / 0.55); }
        if (m.off) Q.look = eyes(f, P.pos); else if (m.back) Q.look = (b.t % 1.9) > 1.25 ? clamp(diff(f.face, toHer(f)), -1.2, 1.2) : 0;
        if (b.ate <= i && q > (m.pecks ? 0.55 : 0.32)) { b.ate = i + 1; if (!all) { const o = b.left.shift(); if (o) eat(o); } puff(v0.set(f.pos.x + Math.sin(f.face) * 0.4, f.ground + (m.pecks ? 0.15 : f.tall * 0.42), f.pos.z + Math.cos(f.face) * 0.4), 2, 0xd8a050, { up: 0.8, speed: 0.7, size: 0.035, g: 6, life: 0.4 }); }
        return null;
      }
      Q.a = m.pecks ? null : 'sit'; Q.look = eyes(f, P.pos); if (b.t > stop * each + 1.3) { b.left = b.left.slice(); home(b); } return null;
    },
    curl(b, dt) { // up on top of them
      const f = b.f, shut = b.m.coils === 'shut'; if (f.vel) f.vel.set(0, 0, 0); coil(f, dt); if (b.t > 1.4) { f.doing.a = shut ? 'sleep' : null; f.doing.look = 0; if (!shut) turn(f, toHer(f), dt * 0.8); } if (b.t > 3 && b.k === 0) b.k = 1; return null;
    },
    dish(b, dt) { // what she's held out, and she's held it out to it
      const f = b.f, Q = f.doing; turn(f, toHer(f), dt * 8); Q.look = eyes(f, P.pos); if (f.def.rig.sp && f.rig.kind === 'snake') coil(f, dt); const far = flat(f.pos, P.pos);
      if (!b.took) { b.dishT = (b.dishT || 0) + dt; if (f.rig.kind !== 'snake' && far > 1.5 && b.dishT < 1.6) { b.t = 0; b.far = 6; return to(b, P.pos.x, P.pos.z, 1.35, 2, dt); } if (b.dishT < 1.0) { b.t = 0; return null; } b.took = true; b.t = 0; f.face = toHer(f); b.shot = X.crews?.portrait?.({ pos: f.pos, tall: f.tall, face: f.face, rig: f.rig, dish: b.food, stay: STAY }); if (!b.shot) b.bowl = bowl(b); cue('gnawing', { size: f.sz, dish: true }, f.pos); }
      if (f.rig.kind === 'bird') { const q = (b.t % 0.6) / 0.6; if (b.t > 0.4) { Q.a = 'peck'; Q.st = q < 0.4 ? 'w' : q < 0.62 ? 'a' : 'r'; Q.k = q < 0.4 ? q / 0.4 : q < 0.62 ? (q - 0.4) / 0.22 : (q - 0.62) / 0.38; } } else if (f.rig.kind === 'beast') Q.a = b.t % 1.3 < 0.95 ? 'drink' : 'offer';
      if (b.t > 2.2 && b.k === 0) { b.k = 1; cue('gnawing', { size: f.sz, dish: true }, f.pos); }
      if (b.t > STAY + 0.2) { b.bowl?.free(); b.bowl = null; home(b); } return null;
    },
    back(b, dt) { const f = b.f, h = b.home; if (b.pause > 0) { b.pause -= dt; b.t = 0; f.doing.look = eyes(f, P.pos); return null; } const r = to(b, h.x, h.z, 0.35, f.def.speed * 0.42, dt); if (r) return r; if (flat(f.pos, h) > 0.6 || Math.abs(f.pos.y - h.y) > 1.2) { off(b, h.x, h.z); b.t = 0; if ((b.tries = (b.tries || 0) + 1) < 3) return null; stay(b); } b.tries = 0; go(b, b.fed ? 'live' : 'idle'); return null; },
    idle(b, dt) { // what it was doing, before; and looks up
      const f = b.f, d = flat(f.pos, P.pos); if (d < 6.5) { f.doing.look = eyes(f, P.pos); if (d < 3.2 && Math.abs(diff(f.face, toHer(f))) > 1.1) turn(f, toHer(f), dt * 2.5); b.next = Math.max(b.next || 0, b.t + 1.2); return null; }
      if (b.t > (b.next || 0)) { b.next = b.t + 3 + hash(b.id + Math.floor(b.t)) * 4; const a = hash(b.id + b.t) * TAU, r = f.def.lurks ? 0 : 0.6 + hash(b.t + b.id) * 1.6; b.wx = b.home.x + Math.sin(a) * r; b.wz = b.home.z + Math.cos(a) * r; }
      if (b.wx === undefined) return null; const t = b.t; b.t = 0; b.far = 3; const r = to(b, b.wx, b.wz, 0.35, f.def.speed * 0.32, dt); b.t = t; if (!r) b.wx = undefined; return r;
    },
    live(b, dt) {
      const f = b.f, Q = f.doing, h = b.home, L = LIVES[b.kind], d = flat(f.pos, P.pos); if (!b.round) furnish(b);
      // somebeast's going by, and it's her: it leaves off, and looks up, and goes back to it
      if (d < 5.5 && !b.near) { b.near = true; b.up = 2.8; } else if (d > 8) b.near = false; b.up = Math.max(0, (b.up || 0) - dt);
      DOES[L.does](b, dt, f, Q, h, b.up > 0, d); return null;
    },
  };
  const STAY = 4;
  /** It's had what there was, and goes back to where it was. */
  function home(b) { takeUp(b); b.sat = false; off(b, b.home.x, b.home.z); go(b, 'back'); b.pause = 0.7; }
  /** There's no getting back up there. It's as well off here. */
  function stay(b) {
    const f = b.f; b.home.copy(f.pos).setY(f.ground); if (!b.fed) return; const all = { ...body.flag('gentle/fed') }, r = all[b.id]; b.face = f.face; b.round = false; if (!r) return;
    all[b.id] = { ...r, at: b.home.toArray().map((n) => +n.toFixed(2)), face: +f.face.toFixed(2) }; body.flag('gentle/fed', all); tended = -1; sync();
  }
  /** Without the crews' picture there's still a bowl. */
  function bowl(b) { const f = b.f, a = f.face; return set(makeThing('bowl', (P, lay) => lay('bowl', 0, 0.12, -0.09)), f.pos.x + Math.sin(a) * 0.6, f.ground, f.pos.z + Math.cos(a) * 0.6, a); }

  // ---- what one that lives there does with its day. up: she's just come by, and it's looking at her
  const DOES = {
    stirs(b, dt, f, Q, h, up_) { turn(f, b.face, dt * 4); Q.look = up_ ? eyes(f, P.pos) : 0; Q.a = up_ ? null : b.t % 11 < 7.5 ? 'stir' : null; },
    warms(b, dt, f, Q, h, up_) { turn(f, b.face, dt * 4); Q.a = b.t % 13 < 1.2 && !up_ ? 'reach' : 'mend'; Q.k = (b.t % 13) / 1.2; if (up_) { Q.a = 'sit'; Q.look = eyes(f, P.pos); } else if (Q.a === 'mend') Q.a = 'sit'; },
    tends(b, dt, f, Q, h, up_) { turn(f, b.face, dt * 4); const q = b.t % 7; Q.a = up_ ? 'sit' : q < 1.3 ? 'nibble' : q < 5 ? 'kneel' : 'sit'; Q.k = q < 1.3 ? clamp(q / 1.3) : 0; Q.look = up_ ? eyes(f, P.pos) : 0; },
    mends(b, dt, f, Q, h, up_) { turn(f, b.face, dt * 4); Q.a = up_ ? 'sit' : 'mend'; Q.look = up_ ? eyes(f, P.pos) : 0; },
    basks(b, dt, f, Q, h, up_, d) { if (season() === 'winter') return DOES.warms(b, dt, f, Q, h, up_); turn(f, b.face, dt * 4); Q.a = up_ || d < 2.2 ? 'sit' : 'sleep'; Q.look = up_ ? eyes(f, P.pos) : 0; Q.y = 0.08; },
    fishes(b, dt, f, Q, h, up_) { turn(f, b.face, dt * 4); Q.a = 'angle'; Q.look = up_ ? eyes(f, P.pos) : 0; },
    sweeps(b, dt, f, Q, h, up_) { turn(f, b.face + (up_ ? 0 : Math.sin(b.t * 0.7) * 0.35), dt * 4); Q.a = up_ ? null : b.t % 12 < 8 ? 'sweep' : null; Q.look = up_ ? eyes(f, P.pos) : 0; },
    dines(b, dt, f, Q, h, up_) { turn(f, b.face, dt * 4); const q = b.t % 9; Q.a = up_ ? 'sit' : q < 1.2 || q > 6 ? 'nibble' : 'sit'; Q.k = q < 1.2 ? q / 1.2 : 0; Q.look = up_ ? eyes(f, P.pos) : 0; },
    gathers(b, dt, f, Q, h, up_) { const q = b.t % 18, i = Math.floor(q / 6), u = q % 6, a = b.face + i * 2.09 + 0.5; if (up_) { Q.look = eyes(f, P.pos); return; } turn(f, a, dt * 3); Q.a = u > 1.4 && u < 2.6 || u > 3.4 && u < 4.6 ? 'reach' : null; Q.k = clamp(((u > 3 ? u - 3.4 : u - 1.4)) / 1.2); },
    perches(b, dt, f, Q, h, up_, d) { Q.y = 2.17 / 1; Q.look = d < 9 ? eyes(f, P.pos) : undefined; if (d < 9) turn(f, toHer(f), dt * 0.7); else turn(f, b.face, dt); if ((X.sky?.night || 0) > 0.7) Q.a = 'sleep'; },
    sorts(b, dt, f, Q, h, up_) { turn(f, b.face, dt * 4); const q = b.t % 5, r = q / 0.8; Q.look = up_ ? eyes(f, P.pos) : undefined; if (!up_ && q < 0.8) { Q.a = 'peck'; Q.st = r < 0.45 ? 'w' : r < 0.65 ? 'a' : 'r'; Q.k = r < 0.45 ? r / 0.45 : r < 0.65 ? (r - 0.45) / 0.2 : (r - 0.65) / 0.35; } },
    coils(b, dt, f, Q, h, up_, d) { Q.y = 0.07; coil(f, dt, 6); if (up_) { turn(f, toHer(f), dt * 2); return; } Q.a = b.kind === 'adder' || b.t % 24 > 12 ? 'sleep' : null; Q.look = 0; },
  };
  function furnish(b) {
    const f = b.f, L = LIVES[b.kind], s = season(), h = b.home, make = ROUND[L.does]; b.round = true; if (!make) return; if (b.kind === 'collector' && b.heap) heap(b, mine.find((r) => r.id === b.id) || {});
    b.thing?.free(); b.thing = set(makeThing(`${L.does}/${s}`, (P, lay_) => make(P, lay_, s), 2.6), h.x, h.y, h.z, b.face); if (L.held) f.rig.show(L.held, true);
    if (L.fire || L.does === 'basks' && s === 'winter') b.hot = V(0, 0.08, hot(L.does)).applyQuaternion(b.thing.root.quaternion).add(b.thing.root.position);
  }
  /** Which way one that fishes is turned: to the nearest water deep enough to hold any. */
  function waterside(p, face) { let best = null; for (let r = 1.6; r <= 9 && best === null; r += 0.6) for (let k = 0; k < 16; k++) { const a = face + (k / 16) * TAU, x = p.x + Math.sin(a) * r, z = p.z + Math.cos(a) * r, w = lib.waterAt(x, z); if (w !== null && w - lib.height(x, z) > 0.2) { best = { a, r, x, z }; break; } } return best; }

  // ================================================================ it's had acorns, or a dish
  function begin(f, o) {
    const id = idOf(f), kind = kindOf(f) || 'rat', b = { f, id, kind, m: MANNERS[kind], st: 'stop', t: 0, k: 0, left: [], at: f.pos.clone(), home: f.home.clone(), face: f.homeFace, seed: hash(id), jam: 0, far: 9, fed: false, ...o };
    about.set(f, b); f.gentleId = id; f.on = false; f.pressing = false; f.glow = 0;
    f.mind = (dt) => { f.on = false; if (f.state !== 'settled') { f.go('settled'); f.altT = 0; f.glow = 0; f.lift = null; if (X.lock === f) X.lock = null; } b.t += dt; const Q = f.doing; Q.a = null; Q.st = undefined; Q.k = 0; Q.look = undefined; Q.y = 0; return STEPS[b.st](b, dt); };
    return b;
  }
  /** She has put a pawful down before this one. */
  function tempt(f) {
    const C = combat(); if (body.s.acorns < PAWFUL) return; body.acorns(-PAWFUL, 'given'); const d = Math.max(0.1, flat(f.pos, P.pos)), a = d < 6.5 ? Math.atan2(f.pos.x - P.pos.x, f.pos.z - P.pos.z) : P.face, r = Math.min(1.45, Math.max(0.55, d * 0.5));
    let x = P.pos.x, z = P.pos.z; for (const da of [0.55, -0.55, 0]) { const u = P.pos.x + Math.sin(a + da) * r, w = P.pos.z + Math.cos(a + da) * r; if (!X.solidBetween(v0.set(P.pos.x, P.pos.y + 0.5, P.pos.z), v1.set(u, P.pos.y + 0.5, w))) { x = u; z = w; break; } } // (a little to one side: the lens is behind her, and she'd stand in front of the whole of it)
    const at = V(x, floor(x, z, P.pos.y), z), lies = scatter(at, PAWFUL); cue('putdown', { n: PAWFUL }, at);
    if (!f.alive || f.hers || f.mind || !C.foes.includes(f)) return; begin(f, { at, left: lies });
    const ids = settled(), id = idOf(f); if (!ids.includes(id)) body.flag('gentle/settled', [...ids, id]);
    for (const q of C.foes) if (q !== f && q.kind === f.kind && q.alive && !q.mind && !q.boss && flat(q.pos, f.pos) < 14) q.waits = Math.max(q.waits || 0, X.time + 4.5); // (time for the next pawful)
  }
  const LIPS = V(), pant = (f, n) => { const h = f.rig.j?.head; if (!h || f.alt > 1) return; h.getWorldPosition(LIPS); const z = f.rig.size || 1; puff(LIPS.set(LIPS.x + Math.sin(f.face) * 0.26 * z, LIPS.y - 0.02, LIPS.z + Math.cos(f.face) * 0.26 * z), n, 0xf0ead8, { speed: 1.1, size: 0.075, g: -0.8, up: 0.4, drag: 3.2, life: 0.6 }); };
  /** It has hammered at her lid till there's nothing left in it, and she never touched it. */
  function wind(f) {
    if (f.mind || !f.alive) return; f.life = f.maxLife; begin(f, { st: 'puffed', at: f.pos.clone() }); cue('settle', {}, f.pos); const ids = settled(), id = idOf(f); if (!ids.includes(id)) body.flag('gentle/settled', [...ids, id]);
    for (const q of combat().foes) if (q !== f && q.kind === f.kind && q.alive && !q.mind && !q.boss && flat(q.pos, f.pos) < 14) q.waits = Math.max(q.waits || 0, X.time + 2.5); // (and whoever's with it has seen it)
  }
  bus.on('tire', ({ foe }) => { if (foe.boss || !idOf(foe)) return; pant(foe, 5 + Math.round(6 * (1 - foe.life / foe.maxLife))); cue('worn', { size: foe.rig.size || 1 }, foe.pos); foe.cd = Math.max(foe.cd, 0.3) + 0.5 * (1 - foe.life / foe.maxLife); });
  /** She's struck it, after all that; or it's another week. */
  function release(f, rested) {
    const b = about.get(f); if (!b || b.fed) return; about.delete(f); takeUp(b); b.thing?.free(); f.mind = null; f.doing.a = null; f.doing.y = 0; f.gentleId = null; for (const o of b.left) eat(o);
    const ids = settled().filter((q) => q !== b.id); body.flag('gentle/settled', ids); if (f.alive && !rested) { f.go('idle'); f.rouse(); } else if (f.alive) f.go('idle');
  }

  const holds = () => X.crews?.held?.()[0] || null, name = (food) => (X.crews?.dish ? X.crews.dish(food) : G.one(food, 'name') || food);
  const feeding = (f, food) => ({ machine: 'custom/feeding', transition: 'feed', params: { who: PAGE, beast: idOf(f), food, place: G.at() } });
  function feed(f, food) {
    const b = about.get(f), id = b.id; combat().act?.('offer', 0.9); for (const o of b.left) eat(o); b.left = [];
    f.resident = true; f.group = 'fed'; const wild = id.startsWith('wild/'); if (wild) for (const l of combat().strays.values()) for (const w of l) if (w.foe === f) w.foe = null; // it's nobeast's to send out any more, but itself
    if (!wild) { const g = body.flag('siege/gone') || [], s = `siege/${id.slice(5)}`; if (!g.includes(s)) body.flag('siege/gone', [...g, s]); }
    if (f.stole) { body.acorns(f.stole, 'back'); f.stole = 0; } if (f.def.acorns) body.acorns(f.def.acorns, 'fed');
    // off with it: the pot, the pike, whatever it had for him, in a heap beside where it's sat
    const a = f.face + 1.9, x = f.pos.x + Math.sin(a) * 0.85, z = f.pos.z + Math.cos(a) * 0.85, y = floor(x, z, f.ground), drop = HEAP[b.kind] ? [+x.toFixed(2), +y.toFixed(2), +z.toFixed(2), +a.toFixed(2)] : null; b.trim?.free(); b.trim = null; b.laid = null;
    if (b.kind === 'mink') { const w = waterside(f.home, f.homeFace); if (w) { b.face = w.a; b.home = shore(f.home, w); } }
    const r = { kind: b.kind, place: wild ? `place/${id.slice(5).replace(/\d+$/, '')}` : f.place, at: b.home.toArray().map((n) => +n.toFixed(2)), face: +b.face.toFixed(2), ...(drop && { drop }) };
    body.flag('gentle/fed', { ...body.flag('gentle/fed'), [id]: r }); tended = -1; sync(); body.flag('gentle/settled', settled().filter((q) => q !== id));
    if (drop) { heap(b, r); puff(v0.set(x, y + 0.2, z), 6, 0xe8dcc0, { up: 0.6, speed: 1.3, size: 0.08, g: 2, life: 0.4 }); cue('armor', { foe: f }, f.pos); }
    if (f.rig.kind === 'beast') wear(f, b.kind); b.fed = true; b.food = food; b.took = false; b.dishT = 0; b.round = false; go(b, 'dish'); bus.emit('fed', { foe: f, food });
  }
  function shore(p, w) { const r = Math.max(0, w.r - 2.1), x = p.x + Math.sin(w.a) * r, z = p.z + Math.cos(w.a) * r; return V(x, floor(x, z, p.y), z); }
  const heap = (b, r) => { b.heap?.free(); if (r.drop && HEAP[b.kind]) b.heap = set(makeThing(`heap/${b.kind}${b.st === 'live' ? '/' : ''}`, (P, lay_) => HEAP[b.kind](P, lay_, b.st === 'live')), r.drop[0], r.drop[1], r.drop[2], r.drop[3]); };
  const own = (kind) => { const o = look(kind), held = LIVES[kind].held; return { ...o, ...(held && { held }), shadow: false }; };
  /** The same beast, with nothing of Tally's on it. */
  function wear(f, kind) {
    const was = f.rig, rig = makeBeast(KINDS[kind].rig.sp, own(kind)); if (LIVES[kind].held) rig.show(LIVES[kind].held, false);
    rig.root.position.copy(was.root.position); rig.root.rotation.y = f.face; scene.add(rig.root); scene.remove(was.root); was.mesh.material.dispose(); was.mesh.skeleton.dispose(); f.rig = rig; f.skins = [[rig.mesh.material.color, rig.mesh.material.color.clone()]]; f.dark = 0; f.armor = null; f.def = { ...f.def, armor: null, acorns: 0, rig: Object.assign(() => rig, { sp: KINDS[kind].rig.sp, o: own(kind) }) };
  }

  // ================================================================ those who live there
  function living() {
    const C = combat(); if (!C) return;
    for (const r of mine) {
      const id = r.id; let f = null; for (const q of about.values()) if (q.id === id && q.fed) f = q.f;
      const p = r.at ? v0.fromArray(r.at) : spotOf(r); if (!p) continue; const d = flat(p, P.pos);
      if (f) { if (d > 66 && flat(f.pos, P.pos) > 45) { drop(about.get(f)); f.remove(); } continue; }
      if (d > 52) continue; const kind = r.kind, rig = Object.assign(() => makeBeast(KINDS[kind].rig.sp, own(kind)), { sp: KINDS[kind].rig.sp, o: own(kind) });
      f = C.spawn({ ...KINDS[kind], rig, armor: null, acorns: 0, moves: [], steals: 0 }, p.clone(), { id: `fed/${id}`, node: id, place: r.place, group: 'fed', face: r.face || 0 }); f.kind = kind; f.resident = true; f.gentleId = id;
      const b = begin(f, { fed: true, st: 'live', face: r.face || 0, home: p.clone() }); if (LIVES[kind].does === 'perches') f.ok = true; heap(b, r); f.mind(0.016); f.show(0.5); return; // one at a time
    }
  }
  /** Where a wild one's spot is, when the frame has lost it. */
  const spotOf = (r) => { const w = combat().strays.get(r.place)?.find((q) => `wild/${r.place.slice(6)}${q.i}` === r.id); return w ? v0.copy(w.pos) : null; };
  const drop = (b) => { b.trim?.free(); b.thing?.free(); b.heap?.free(); b.bowl?.free(); about.delete(b.f); };
  let slowT = 0;
  function mindful() { // every so often: whoever's come up that has had acorns this week already, and whoever's gone
    const C = combat(); if (!C) return; for (const [f, b] of [...about]) if (!C.foes.includes(f) || !f.alive) { for (const o of b.left) eat(o); drop(b); }
    const ids = settled(); if (ids.length) for (const f of C.foes) if (!f.mind && f.alive && !f.hers && !f.boss) { const id = idOf(f); if (id && ids.includes(id)) begin(f, { st: 'idle' }); }
    living();
  }
  bus.on('rest', () => {
    for (const [f, b] of [...about]) if (!b.fed) release(f, true); body.flag('gentle/settled', []); nuts.length = 0;
    // whatever a wild one had, its bowl has come home, and the table's where dishes come from
    for (const [k, alts] of [...G.w.facts]) { if (!k.endsWith('\u0000eatenBy')) continue; const food = k.slice(0, -8); for (const { node } of [...alts]) if (/^(wild|post)\//.test(node || '')) G.fire({ machine: 'custom/feeding', transition: 'bringBack', params: { who: PAGE, beast: node, food } }); }
  });
  bus.on('wake', () => { for (const b of about.values()) if (!b.fed) { b.home.copy(b.f.home); for (const o of b.left) eat(o); b.left = []; go(b, 'idle'); } else if (b.st !== 'live') { b.bowl?.free(); go(b, 'live'); } });

  // ================================================================ what she can do about it
  /** Acorns, for one that hasn't had any; a dish, for one that has. The one that's after her before the one that isn't; then the one she's turned to. */
  function prompt() {
    const C = combat(); if (!C || P.mode !== 'walk') return null; const eats = !!X.crews?.giving; let best = null, bs = 1e9; const food = holds(), rich = body.s.acorns >= PAWFUL, captain = !!X.sys.captains?.fighting;
    for (const f of C.foes) {
      if (!f.alive || f.resident || f.asleep || f.hers || eats && (f.mind || !f.on || !rich)) continue; /* (while one's eating out of her paws, only what's coming at her) */ const id = idOf(f); if (!id || !kindOf(f)) continue;
      const d = flat(f.pos, P.pos), a = Math.abs(diff(P.face, Math.atan2(f.pos.x - P.pos.x, f.pos.z - P.pos.z))), had = !!f.mind, dish = had || !rich, y = f.pos.y - (f.alt || 0); if (d > (dish ? NEAR : REACH) || Math.abs(y - P.pos.y) > 1.9 || a > (d < 1.2 ? 2 : 0.95) || dish && (!food || captain)) continue;
      const b = about.get(f); if (had && (!b || /^(stop|eye|come)$/.test(b.st))) continue; if (dish && !G.may(feeding(f, food)).fired) continue;
      const s = d + a * 2 - (f.on && !had ? 4 : 0); if (s < bs) { bs = s; best = { f, d, dish, on: f.on && !had, y }; }
    }
    if (!best) return null; const { f, d, dish, on, y } = best, at = V(f.pos.x, y + 0.8, f.pos.z);
    if (dish) return { text: WORDS.dish(name(food)), f: feeding(f, food), d, at, rank: on ? 1.7 : 1.35, quick: on, over: on, go: () => { if (!f.mind) begin(f, { at: f.pos.clone() }); feed(f, food); } }; // (not a pawful to her name, and a bowl of stew: a player stood behind the first rat with one, and nothing was said, 12-26)
    return { text: WORDS.acorns, d, at, rank: on ? 1.7 : 1, quick: on, over: on, go: () => C.putDown(() => tempt(f), f.pos) }; // (over: they go down at her own feet, so a tree between her and what's after her is no matter. At the hill's foot it was offered to nobeast behind one, 12-27)
  }

  return {
    get clean() { return clean; },
    get tied() { return !!body.flag('gentle/tied'); }, set tied(v) { body.flag('gentle/tied', v ? 1 : 0); },
    /** Whoever she has fed for good, in the order she fed them: { id, kind (as makeBeast has it), place, opts (its look, with nothing of Tally's), of (the kind it was) }. */
    fed: () => mine.map((r) => ({ id: r.id, kind: KINDS[r.kind].rig.sp, place: r.place, opts: look(r.kind), of: r.kind })),
    keeps: (id) => mine.some((r) => r.id === id),
    /** What's going on with this one, for tests: { st, t, ... } */
    has: (f) => about.get(f) || null, prompt, sync,
    wild: (f) => !!idOf(f) && !!kindOf(f) && !f.mind && !f.resident, wind,
    update(dt) { T += dt; if (nuts.length || nutMesh.count) drawNuts(dt); if ((slowT -= dt) <= 0) { slowT = 0.3; mindful(); } burn(); },
  };
}
