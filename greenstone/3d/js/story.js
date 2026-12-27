// The end of the story, from the eighth piece to the last plate: Mercy is cast, Tally's crews hold the ways to the
// Granary while the sky is red, she's rung, everybeast comes to supper, and v1's ending goes up over the land.
//
// What has happened is the world's, all of it (mercy/bell cast and ring, custom/supper), and this file fires those and
// draws what they say. Mercy hangs because the world says she's whole. A beast sits at the table because the world says
// it's there. Then the days after: the first time she has slept, the boards are bare and everybeast's about its work; and
// she can ring once more, whenever she likes, to send them all to bed (custom/lulling). So a scene is only a way of watching: skipped, or shut halfway and come back to, it lands in the same world,
// and a firing is never made twice, because what's still to come is asked of the world each time (planner.js, table()).
// Kept here: whether the ending has been watched (body.flag 'story/ended').
//
// A scene is data: how long it is, its shots (from, to, where the lens is and what it looks at, at each end), and its
// steps, [when, what]. A step marked `must` is made on the way out if she skips. She's held still by X.ride with nowhere
// to go, and the lens is X.view's.
//
//   X.sys.story: cast() shelve() ring() lull() the scenes, as if she'd asked (each checks the world first) · scene what's playing, or null
//   · where(id) one of the Library's own, while it's at the gates · table who's sitting down · keepers who's at the gates
import { Builder, V, C, noise, sm } from './kit.js';
import { makeBeast } from './foes.js';
import { update as seeUpdate } from './seethrough.js';

const PAGE = 'player/page', LIBRARY = 'place/library', YES = 'status/yes', BELL = 'mercy/bell', LEDGER = 'book/ledger', TAU = Math.PI * 2;

// Every sentence of this file's a player can read, and where it's from.
const WORDS = {
  speak: ['Speak with {who}', 'people.js'],
  all: ['That’s all of her. Stand back.', 'v1'], there: ['There. A bit flat. She’ll do.', 'v1'],
  hill: ['Can’t ring her with his lot at the gates.', 'people.js'], ringNow: ['Ring her, page. Go on.', 'v1'],
  ring: ['Ring Mercy', 'v1'], rings: ['Mercy rings', 'v1'], letters: ['I CALL ALL TO SUPPER AND ALL TO SLEEP.', 'v1'],
  shelf: ['First put the ledger on the shelf, with the others.', 'new'], left: ['The fox’s ledger is still up at the Granary.', 'new'],
  again: ['Ring her again', 'new'], sit: ['Sit down', 'new'], pages: ['Read what Rue’s writing', 'new'], set: ['Set {it} on the shelf', 'finds.js'],
  hang: ['Hang the lid on the rail', 'new'], unhang: ['Take the lid down', 'new'], lay: ['Lay the porter’s blade on the bench', 'new'], unlay: ['Take the porter’s blade', 'new'],
  nail: ['Hand him a nail', 'new'], // Tally, up his ladder in the snow. He looks at it
  end: [["Even the rats came. Nobeast counted the plates.", 'v1']], // the rest of v1's page is what she has just watched
  struck: ['Nobeast was struck.', 'new'], // and in the same hand, under it, when it's so
  sits: { ninefold: ['They don’t look at the floor here. I was passed the cheese.', 'new'], oldsmoke: ['They had me light the candles.', 'new'] },
  pass: ['Once more to skip it.', 'new'],
  last: ['Greenstone', 'v1'], walk: ['The fields are everybeast’s. Walk them as long as you like.', 'v1'],
  chron: { // planner.js's own lines, less the names nobeast at the table uses
    ring: ['the page rings Mercy', 'new'], bring: ['{crew} brings {grain} to the table, and asks nothing back', 'design'], come: ['{crew} comes to the table', 'design'],
    also: ['{who} come to the table', 'design'], sit: ['{who} sits down to the table', 'design'], open: ['everybeast reads {book}', 'design'],
  },
};
const say = (w, o = {}) => w[0].replace(/\{(\w+)\}/g, (_, k) => o[k]);

// The captains, for one whose own file hasn't drawn him: v1's kinds.
const STAND_IN = { gnaw: ['rat', 2], buzzard: ['buzzard', 1.8], ratking: ['rat', 1.9], hollowhorn: ['owl', 1.9], ninefold: ['adder', 1.8], stillwater: ['heron', 1.7], brackwater: ['mink', 1.9], oldsmoke: ['ferret', 1.8], chatterjack: ['magpie', 2], tally: ['fox', 1.7] };
// Tally's crews on the ways to the Granary while Mercy is whole and he isn't beaten (design: "front doors through the
// crews"). Common kinds, each met before; [kind, x, z, which way it faces]. All of them stand off the hearths and the camp.
const POSTS = [
  { id: 'siege/bridge', place: 'place/ashbridge', who: [['shieldstoat', 66.6, -1.4, -1.57], ['collector', 69.2, 2.4, -1.8]] },
  { id: 'siege/foot', place: 'place/hillfoot', who: [['collector', 85.6, -4.4, -1.2], ['shieldstoat', 89.2, -5.8, -0.6], ['firearcher', 91.6, -3.2, -0.9]] },
  { id: 'siege/doors', place: 'place/hill', who: [['shieldstoat', 95.0, -33.9, -0.71], ['collector', 89.2, -28.2, 2.4], ['archer', 100.6, -32.4, -1.0]] }, // at the foot of the ramp: the first she comes to has its back to her, looking up at the Granary's lights, and the bow's on the grass, where she can get to it
];
// Where the Library's own stand, inside the gates, looking out: [x, z, face].
// The first is a few paces in, on the path from the east gate, where the hill can be seen over the wall: it's looking at his fires.
const GATES = [[34.4, -2.6, 2.4, 'hill'], [-44, 3.7, -1.57], [43.4, 4.2, 1.57], [-44.2, -3.6, -1.57], [3.1, 23.6, 0], [-3.1, 23.4, 0], [41.6, -5.2, 1.4]];
// And round the bell, once he's beaten and she's still to be rung, all of them turned to her.
const ROUND = [[17.8, 17.4], [31.2, 9.0], [22.2, 19.2], [16.0, 9.4], [28.8, 17.6], [26.0, 5.4], [31.8, 14.2]].map(([x, z]) => [x, z, Math.atan2(25 - x, 12 - z), 'bell']);
// His watch-fires on the brow over the Granary, higher than the Library's wall: [x, z, how big]. And the lamps to the bell, from the hall and from the east gate.
const PYRES = [[86, -66.5, 1], [92.5, -67, 1.3], [98.5, -66.5, 0.9]], LAMPS = [[7.6, 10.6], [12.2, 9.6], [16.8, 10.2], [39.4, 3.4], [35.6, 6.2], [31.4, 11.4]];
// The peoples, and where each of them goes home to (custom/supper goHome).
const FOLK = { hedge: 'hedge', carr: 'carr', hares: 'fields', sleepers: 'coppice', delvers: 'delvings' };
const IN = ['folk/hedge/3', 'squirrel/red2', 'folk/hares/3']; // those of the peoples who come in to stand with them: none has anything to tell her

export default function make(X) {
  const { THREE, scene, camera, G, P, C: cam, lib, bus, body, ui, input, mats } = X;
  const layer = new THREE.Group(); scene.add(layer);
  const fire = (machine, transition, params = {}) => G.fire({ machine, transition, params }).fired;
  const short = (id) => id.split('/').pop(), subjects = (p) => { const out = []; for (const [k, v] of G.w.facts) { const [s, q] = k.split('\u0000'); if (p(s, q, v)) out.push(s); } return [...new Set(out)].sort(); };
  const state = () => G.one(BELL, 'state'), beaten = (id) => G.one(`captain/${id}`, 'beaten') === YES;
  const v1 = V(0, 0, 0), v2 = V(0, 0, 0), v3 = V(0, 0, 0), UP = V(0, 1, 0), q1 = new THREE.Quaternion(), m1 = new THREE.Matrix4();

  // ================================================================ Mercy
  // She hangs in the frame in the garden (land.js draws it, her size marked out in chalk under it, and eight flat stones
  // round that). Her outline is one list of rings, from her mouth up, and each piece is a part of the same list.
  const F = lib.spots?.['mercy/frame']?.pos || V(25, 0, 12), BEAM = 4.62, HANG = 1.24; // how high the beam is, and her mouth
  const bronze = X.seeThrough(new THREE.MeshLambertMaterial({ map: mats.cloth?.map || null, vertexColors: true, side: THREE.DoubleSide, emissive: 0x201608 })); // she hangs where the lens goes when the page speaks to Delve
  const B0 = C(0x9a6420), B1 = C(0xd89a3a), B2 = C(0xf4c860), GREEN = C(0x5a9a70), DARK = C(0x3a2410);
  const wall = (B, rows, cols, { a0 = 0, arc = TAU, n = 16, dz = 0 } = {}) => {
    const at = (r, y, a) => V(Math.sin(a) * r, y, Math.cos(a) * r - dz);
    for (let k = 0; k < rows.length - 1; k++) for (let i = 0; i < n; i++) {
      const a = a0 + (i / n) * arc, b = a0 + ((i + 1) / n) * arc, [r, y] = rows[k], [s, z] = rows[k + 1], c = cols[k % cols.length], d = cols[(k + 1) % cols.length];
      B.quad(bronze, at(r, y, a), at(r, y, b), at(s, z, b), at(s, z, a), [c, c, d, d], false, 1.4);
    }
    if (arc < TAU) for (const e of [a0, a0 + arc]) for (let k = 0; k < rows.length - 1; k++) { const [r, y] = rows[k], [s, z] = rows[k + 1]; B.quad(bronze, at(r, y, e), at(s, z, e), at(s * 0.93, z, e), at(r * 0.93, y, e), GREEN, false); } // green where it broke
  };
  const letters = (B, r, y, a0, arc, n, dz = 0) => { for (let i = 0; i < n; i++) { if (i % 5 === 4) continue; const a = a0 + ((i + 0.5) / n) * arc; B.box(bronze, Math.sin(a) * r, y, Math.cos(a) * r - dz, i % 3 ? 0.075 : 0.04, 0.15, 0.05, B2, { ry: a, solid: false, shade: 0.9 }); } };
  const loops = (B, y, k = 1) => { for (const t of [0, 1.57]) for (let i = 0; i < 6; i++) { const p = (j) => { const a = (j / 6) * Math.PI, u = Math.cos(a) * 0.3 * k; return V(Math.cos(t) * u, y + Math.sin(a) * 0.4 * k, Math.sin(t) * u); }; B.limb(bronze, p(i), p(i + 1), 0.085 * k, 0.085 * k, B1, { n: 4 }); } };
  const tongue = (B, y, l) => { B.limb(bronze, V(0, y, 0), V(0, y - l, 0), 0.05, 0.07, B0, { n: 5 }); B.lump(bronze, 0, y - l - 0.12, 0, 0.21, 0.22, 0.21, B1, { n: 7, rings: 2, jitter: 0, dark: 0.75 }); };
  const geo = (fn) => { const B = new Builder(); fn(B); return B.meshes()[0].geometry; };
  const PARTS = {
    Crown: (B) => wall(B, [[0.78, 0], [0.72, 0.16], [0.5, 0.32], [0, 0.4]], [B0, B1, B1, B2], { n: 11 }),
    Canons: (B) => { wall(B, [[0.42, 0], [0.4, 0.12], [0, 0.16]], [B0, B1], { n: 9 }); loops(B, 0.12); },
    Shoulder: (B) => wall(B, [[0.92, 0], [0.86, 0.36], [0.74, 0.62], [0.5, 0.78]], [B0, B1, B1, B2], { a0: -1.2, arc: 2.4, n: 8, dz: 0.55 }),
    Waist: (B) => { wall(B, [[1.12, 0], [1.02, 0.34], [0.92, 0.86]], [B0, B1, B1], { a0: -0.95, arc: 1.9, n: 7, dz: 0.75 }); for (let i = 0; i < 4; i++) B.box(bronze, -0.2 + i * 0.12, 0.34, 1.0 - 0.72, 0.035, 0.3, 0.06, DARK, { solid: false }); B.box(bronze, -0.02, 0.46, 1.0 - 0.7, 0.5, 0.035, 0.06, DARK, { solid: false }); },
    'Sound-Bow': (B) => wall(B, [[1.1, 0.02], [1.3, 0], [1.38, 0.14], [1.28, 0.32], [1.1, 0.34]], [B0, B1, B2, B1], { a0: -1.5, arc: 3.0, n: 10, dz: 0.7 }),
    Lip: (B) => wall(B, [[1.2, 0.02], [1.36, 0], [1.38, 0.13], [1.3, 0.2]], [B0, B2, B2, B1], { a0: -1.75, arc: 3.5, n: 12, dz: 0.55 }),
    Clapper: (B) => { B.limb(bronze, V(-0.6, 0.14, 0), V(0.5, 0.1, 0), 0.07, 0.05, B0, { n: 5 }); B.lump(bronze, -0.7, 0.2, 0, 0.24, 0.21, 0.22, B1, { n: 7, rings: 2, jitter: 0, dark: 0.75 }); },
    Inscription: (B) => { wall(B, [[0.98, 0], [1.0, 0.05], [0.99, 0.3], [0.96, 0.35]], [B1, B0, B0, B1], { a0: -1.2, arc: 2.4, n: 9, dz: 0.6 }); letters(B, 1.0, 0.1, -1.1, 2.2, 13, 0.6); },
  };
  const mercy = new THREE.Group(), clap = new THREE.Mesh(geo((B) => tongue(B, 0, 1.55)), bronze); mercy.position.set(F.x, F.y + BEAM, F.z); mercy.visible = false; layer.add(mercy);
  {
    const body_ = new THREE.Mesh(geo((B) => {
      wall(B, [[1.1, 0.06], [1.36, 0], [1.38, 0.12], [1.28, 0.32], [1.1, 0.7], [1.0, 1.0], [1.03, 1.03], [1.02, 1.3], [0.98, 1.34], [0.9, 1.72], [0.78, 2.02], [0.5, 2.2], [0, 2.26]], [DARK, B1, B2, B1, B0, B1, B2, B0, B2, B1, B1, B2], { n: 18 });
      wall(B, [[1.1, 0.06], [0.92, 0.9], [0.8, 1.9], [0, 2.1]], [DARK], { n: 10 }); letters(B, 1.04, 1.08, 0, TAU, 38); loops(B, 2.2, 1.05);
    }), bronze);
    body_.position.y = HANG - BEAM; clap.position.y = HANG - BEAM + 2.05; mercy.add(body_, clap);
  }
  const names = Object.keys(PARTS), stones = names.map((name, k) => { // on the stones as Delve gets them
    const a = Math.PI / 8 + (k / 8) * TAU, m = new THREE.Mesh(geo(PARTS[name]), bronze); m.scale.setScalar(0.66); m.visible = false; layer.add(m);
    m.userData.home = V(F.x - Math.cos(a) * 3.9, F.y + 0.14, F.z - Math.sin(a) * 3.0); m.userData.turn = Math.atan2(Math.cos(a), -Math.sin(a)) + 0.5 * noise(k, 7) + Math.PI; return m;
  });
  const partOf = (id) => (G.one(id, 'name') || '').replace(/^Mercy.s /, '');
  let swing = 0, swingV = 0;
  const pull = (k) => { swingV += k; };

  // ================================================================ the crews' beasts, with their pots off
  // Each as crews.js knows it (X.crews.beast), one mesh, and one more here for all their shadows. crews.js still thinks of
  // them as its guests, so where this file has one, crews.js's own figure of it is hidden and told where it is: what it has
  // to say to her, and asking it to walk out with her, work wherever it's sitting. Those already at the Library while the sky's red stand at its gates;
  // when Mercy has rung every one of them is at the table.
  const mine = new Map(), MAXS = 64; // member -> { rig, pos, face, at, act, path, ... }
  const shades = (() => { const m = new THREE.InstancedMesh(new THREE.CircleGeometry(0.42, 10).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0x0c0a08, transparent: true, opacity: 0.34, depthWrite: false }), MAXS); m.count = 0; m.frustumCulled = false; m.renderOrder = 1; layer.add(m); return m; })();
  const hash = (id) => [...id].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7);
  const bag = new THREE.SphereGeometry(0.34, 7, 5); bag.scale(1, 1.2, 0.8); const bagMat = new THREE.MeshLambertMaterial({ color: 0xc8ac70, flatShading: true });
  function beast(id) {
    let b = mine.get(id); if (b) return b;
    const h = hash(id), rig = X.crews.beast(id).make({ held: TOOLS }); if (rig.shadow) rig.shadow.visible = false;
    b = { id, rig, h, t: (h % 100) / 9, pos: rig.root.position, face: 0, path: null, act: { a: 'sit' }, s: { speed: 0, run: 0, act: null, look: undefined }, eats: false, up: null };
    hold(b, false); rig.root.visible = false; layer.add(rig.root); mine.set(id, b); return b;
  }
  const TOOLS = ['bowl', 'broom', 'mattock', 'basket', 'hammer'], hold = (b, it) => { if (it === true) it = 'bowl'; for (const k of TOOLS) if (b.rig.j[k]) b.rig.show(k, k === it); b.rig.held = it || null; };
  const load = (b, on) => { if (on && !b.sack) { b.sack = new THREE.Mesh(bag, bagMat); b.sack.position.set(0, (b.rig.height / b.rig.size) * 0.62, -0.36); b.rig.root.add(b.sack); } if (b.sack) b.sack.visible = on; }; // the grain, on its back
  const tell = (b) => { const q = X.crews.beasts.get(b.id); if (q && !q.loyal && q.home) { q.home.copy(b.pos); q.pos.copy(b.pos); q.homeFace = q.face = b.face; } };
  const along = () => X.sys.companions?.who?.() || []; // who's walking with her: they aren't sitting anywhere
  const put = (b, x, y, z, face) => { b.pos.set(x, y, z); b.face = b.rig.root.rotation.y = face; b.rig.root.visible = true; b.path = null; b.over = null; b.job = ''; };
  /** Along its path and then into its place. Everything here is a straight line between two points it can see. */
  function walk(b, dt) {
    const to = b.path[0], dx = to.x - b.pos.x, dz = to.z - b.pos.z, d = Math.hypot(dx, dz), step = b.pace * dt;
    const f = Math.atan2(dx, dz); b.face += Math.atan2(Math.sin(f - b.face), Math.cos(f - b.face)) * Math.min(1, dt * 9);
    if (b.hill) b.pos.y += (to.y - b.pos.y) * Math.min(1, step / (d || 1)); // its path knows how high the ground is
    if (d <= step) { b.path.shift(); if (!b.path.length) { b.path = null; const w = b.then; b.then = null; w?.(b); } } else { b.pos.x += (dx / d) * step; b.pos.z += (dz / d) * step; }
    b.s.speed = b.path ? b.pace : 0; b.s.run = b.pace > 3.4 ? 1 : 0; b.s.act = null; b.s.look = undefined;
  }
  function live(b, dt) {
    b.t += dt; if (b.up && !b.path) b.up(b, dt);
    if (b.path) walk(b, dt); else if (b.s.act !== b.act) { b.s.speed = b.s.run = 0; b.s.act = b.act.a ? b.act : null; }
    b.rig.pose(dt, b.s); b.rig.root.rotation.y = b.face; if (b.over) { b.over(b.rig.j, b, dt); return; }
    if (b.eats && !b.path && b.rig.j.armR && b.rig.j.foreR) { // a hand to the bowl and up again, and now and then a word to the next one
      const a = Math.max(0, Math.sin(b.t * 1.1)), j = b.rig.j; j.armR.rotation.x = -0.7 - a * 0.55; j.foreR.rotation.x = -0.7 - a * 1.0; j.armL.rotation.x = -0.85; j.foreL.rotation.x = -0.75; if (j.head) j.head.rotation.y += Math.sin(b.t * 0.37 + b.h) * 0.5;
    }
  }

  // ================================================================ the table
  // In the yard before the hall's open side, so the fire is behind it. The crews sit along the north of it; the captains,
  // the page and the fox along the south; the peoples have their own cloth on the grass (people.js). It's carried out while
  // Mercy is being cast, and it stands there bare: Tally has the grain. Once she's rung it has its cloth and its lanterns,
  // and whoever sits down to it brings what's in reach of them.
  const T = { x0: -20.6, x1: 4.4, z: 9.5, w: 1.4, y: 0.8 }, SEAT = 0.4, HERS = -7.5;
  const NORTH = Array.from({ length: 22 }, (_, i) => T.x0 + 0.75 + i * 1.12).sort((a, b) => Math.abs(a - HERS) - Math.abs(b - HERS));
  const SOUTH = { tally: -5.3, gnaw: -9.8, chatterjack: -2.9, ratking: -12.1, buzzard: -0.6, brackwater: -14.3, hollowhorn: 1.8, oldsmoke: -16.5, stillwater: -19 };
  const seatOf = (n) => { // the nth of the crews' beasts
    if (n < 22) return { x: NORTH[n], y: SEAT, z: T.z - 1.22, face: 0 };
    n -= 22; if (n < 4) return { x: lib.table.x + 1.25, y: SEAT, z: lib.table.z - 1.45 + n * 0.95, face: -Math.PI / 2 }; // Tamsin's own table
    n -= 4; const a = 2.6 + (n % 7) * 0.62, r = 2.4 + Math.floor(n / 7); return { x: -24 + Math.sin(a) * r, y: 0, z: 13.4 + Math.cos(a) * r, face: a + Math.PI }; // and on the grass
  };
  const capSeat = (id) => (id === 'ninefold' ? { x: T.x0 - 2, y: 0, z: T.z, face: Math.PI / 2 } : { x: SOUTH[id] ?? 4, y: 0, z: T.z + 1.75, face: Math.PI });
  let feast = null, dress = null, linen = null, food = null, book = null, sticks = null, sacks = null, own = null, kit = null; const dress_ = 1, food_ = 2, wicks = []; // every flame on it and over it: { x, mesh, a, b: its own corners, was: their colours, k }
  const WICK = new THREE.MeshBasicMaterial({ vertexColors: true }); // their light: its own, so that one that's put out is dark at night too
  const lots = []; // what's on it, a thing at a time: { x, a, b: which corners of food's two meshes are its own, t: under 0 it isn't there, then up to 1 it's being set down }
  function lay() { // built the first time it's wanted, in the dark
    if (feast) return;
    const B = new Builder(), E = new Builder(), D = new Builder(), wood = mats.wood, cloth = mats.cloth || mats.wood, len = T.x1 - T.x0, mid = (T.x0 + T.x1) / 2, box = (m, x, y, z, w, h, d, c, o, on = B) => on.box(m, x, y, z, w, h, d, C(c), o);
    box(wood, mid, T.y - 0.1, T.z, len, 0.1, T.w, 0xb08a58); B.feelBox(mid, 0, T.z, len, T.y, T.w * 0.7);
    for (let x = T.x0 + 1; x < T.x1; x += 2.9) { for (const s of [-1, 1]) B.limb(wood, V(x, 0, T.z + s * 0.6), V(x, T.y - 0.1, T.z - s * 0.35), 0.07, 0.07, C(0x7a5834), { n: 4 }); B.limb(wood, V(x, 0, T.z - 1.22), V(x, SEAT, T.z - 1.22), 0.08, 0.08, C(0x6a4a2c), { n: 4 }); }
    box(wood, mid, SEAT - 0.08, T.z - 1.22, len, 0.08, 0.42, 0x9a7444);
    for (const o of [-1.5, 0.4]) B.limb(wood, V(HERS + o, 0, T.z + 1.22), V(HERS + o, SEAT, T.z + 1.22), 0.08, 0.08, C(0x6a4a2c), { n: 4 }); box(wood, HERS - 0.55, SEAT - 0.08, T.z + 1.22, 2.3, 0.08, 0.42, 0x9a7444); B.feelBox(HERS - 0.55, SEAT - 0.08, T.z + 1.22, 2.3, 0.08, 0.42); // hers, with room on it for Rue: the captains sit on the ground, and are as high as she is so
    const Q = new Builder(); box(cloth, mid, T.y, T.z, len - 0.5, 0.015, T.w * 0.62, 0xf0e6cc, { solid: false }, Q); for (const s of [-1, 1]) box(cloth, mid, T.y + 0.004, T.z + s * T.w * 0.27, len - 0.5, 0.015, 0.06, 0xb8362a, { solid: false }, Q);
    const top = T.y + 0.015, ends = () => [cloth, WICK].map((m) => D.part(m).pos.length / 3), lot = (x, make, eaten = false) => { const a = ends(); make(); lots.push({ x, a, b: ends(), t: -1, food: eaten }); };
    for (let i = 0; i < 44; i++) { // what's on it. Nobeast counted the plates
      const x = T.x0 + 0.5 + i * (len - 1) / 43, n = noise(i * 1.7, 3), z = T.z + (noise(3, i * 2.3) - 0.5) * 0.4; if (Math.abs(x - HERS - 0.9) < 0.85 || Math.abs(x - HERS + 1) < 0.45) continue; // but here, where the books will be
      const L = (rx, ry, rz, c, o) => D.lump(cloth, x, top, z, rx, ry, rz, C(c), { n: 7, rings: 1, cut: 0, jitter: 0.1, dark: 0.7, seed: i, ...o });
      lot(x, () => { switch (i % 8) {
        case 0: case 5: L(0.3, 0.2, 0.19, n > 0.5 ? 0xd8943a : 0xb87430, { turn: n * 6 }); break; // loaves
        case 1: D.stem(cloth, x, top, z, 0.25, 0.28, 0.12, C(0x8a5a30), { n: 8, solid: false }); D.lump(cloth, x, top + 0.1, z, 0.27, 0.13, 0.27, C(0xe0a850), { n: 8, rings: 1, cut: 0, jitter: 0.04, dark: 0.85 }); break; // a pie
        case 2: L(0.24, 0.2, 0.24, 0xc8402a, { jitter: 0.35 }); D.lump(cloth, x + 0.16, top + 0.04, z + 0.12, 0.09, 0.09, 0.09, C(0xe8c040), { n: 5, rings: 1, jitter: 0 }); break; // apples
        case 3: case 6: D.stem(cloth, x, top, z, 0.045, 0.04, 0.3, C(0xf4ecd0), { n: 5, solid: false }); { const v = D.part(WICK).pos.length / 3; D.lump(WICK, x, top + 0.38, z, 0.035, 0.09, 0.035, C(0xffd070), { n: 4, rings: 1, jitter: 0, dark: 0.9, peak: 0.6 }); wicks.push({ x, a: v, b: D.part(WICK).pos.length / 3, on: food_, k: 1 }); } break; // candles
        case 4: D.stem(cloth, x, top, z, 0.13, 0.09, 0.34, C(0x3a6a90), { n: 7, solid: false, cap: true }); break; // a jug
        default: D.stem(cloth, x, top, z, 0.26, 0.26, 0.16, C(0xf0c860), { n: 9, solid: false, cap: C(0xf8dc90) }); // a cheese
      } }, ![3, 4, 6].includes(i % 8));
    }
    for (let i = 0; i < 38; i++) { const x = T.x0 + 0.75 + (i >> 1) * 1.12 + (i % 2) * 0.3, s = i % 2 ? 1 : -1; if (x > T.x1 - 0.3 || (s > 0 && (Math.abs(x - HERS - 1) < 1.1 || Math.abs(x - HERS + 1) < 0.5))) continue; lot(x, () => D.stem(cloth, x, top, T.z + s * 0.5, 0.1, 0.17, 0.08, C(i % 3 ? 0xa86a34 : 0xc8b8a0), { n: 7, solid: false, cap: C(0xc89a50) })); }
    B.stem(wood, PLACE.x, 0, PLACE.z, 0.24, 0.2, SEAT - 0.02, C(0x7a5834), { n: 6, solid: false, cap: C(0x96704a) }); // a stool, at the far end
    // lanterns over it, on a cord from pole to pole
    const poles = [T.x0 - 0.09, -10.95, T.x1 + 0.09], H = 3.3; // (the middle one's between Gnaw and the rats, and not before her)
    for (const x of poles) { E.stem(wood, x, 0, T.z + 0.02, 0.08, 0.06, H, C(0x7a5c38), { n: 5 }); }
    for (let k = 0; k < 2; k++) for (let i = 0; i < 8; i++) { const p = (j) => { const u = j / 8; return V(poles[k] + (poles[k + 1] - poles[k]) * u, H - 0.05 - Math.sin(u * Math.PI) * 0.75, T.z); }; const a = p(i), b = p(i + 1); E.limb(cloth, a, b, 0.018, 0.018, C(0x4a3a28), { n: 3 }); if (i) { const v = E.part(WICK).pos.length / 3; E.lump(WICK, a.x, a.y - 0.2, a.z, 0.12, 0.16, 0.12, C([0xffc860, 0xff9a50, 0xffe0a0][(i + k) % 3]), { n: 6, rings: 1, jitter: 0, dark: 0.75, light: 1 }); wicks.push({ x: a.x, a: v, b: E.part(WICK).pos.length / 3, on: dress_, k: 1 }); } }
    const group = (b) => { const g = new THREE.Group(); for (const m of b.meshes()) g.add(m); return g; };
    feast = group(B); dress = group(E); linen = group(Q); food = group(D); feast.add(dress, linen, food); feast.visible = false; layer.add(feast); X.ground.push({ bvh: B.bvh(), on: () => feast.visible }, { bvh: E.bvh(), on: () => feast.visible && dress.visible });
    for (const w of wicks) { w.mesh = (w.on === dress_ ? dress : food).children.find((m) => m.material === WICK); w.was = w.mesh.geometry.attributes.color.array.slice(w.a * 3, w.b * 3); }
    for (const m of food.children) { m.geometry.computeBoundingSphere(); m.userData.y = Float32Array.from({ length: m.geometry.attributes.position.count }, (_, v) => m.geometry.attributes.position.getY(v)); }
    // Tally's book, open before her, with nothing in it: his strokes went off its pages when she put it on its shelf (finds.js). And the stick, in the two halves it ends as
    const pages = (K, c, w, d, paper) => { K.box(cloth, 0, 0, 0, w, 0.05, d, C(c), { solid: false }); for (const s of [-1, 1]) K.box(cloth, s * w * 0.24, 0.05, 0, w * 0.45, 0.06, d * 0.88, C(paper), { solid: false }); };
    const K = new Builder(); pages(K, 0x6a2018, 1.1, 0.76, 0xf4ead0);
    for (const s of [-1, 1]) { for (let k = 0; k < 3; k++) K.box(cloth, s * (0.2 + k * 0.02), 0.11 + k * 0.006, 0, 0.42 - k * 0.05, 0.006, 0.64 - k * 0.012, C([0xe6dabb, 0xf0e6cc, 0xf8f0da][k]), { solid: false }); K.box(cloth, s * 0.035, 0.112, 0, 0.05, 0.014, 0.66, C(0xc8b890), { solid: false }); } K.box(cloth, 0.012, 0.128, 0.2, 0.022, 0.004, 0.44, C(0xa83226), { solid: false }); // clean paper, and the ribbon
    book = new THREE.Mesh(K.meshes()[0].geometry, cloth); book.position.set(HERS + 0.95, top, T.z + 0.14); book.rotation.y = 0.12; feast.add(book);
    // the Library's own, that Rue's writing in: one page done, and the other begun
    const R = new Builder(); pages(R, 0x3a5a3a, 0.8, 0.56, 0xf8f0d8); for (let k = 0; k < 9; k++) R.box(cloth, k < 6 ? -0.19 : 0.19, 0.111, -0.18 + (k % 6) * 0.068, k === 8 ? 0.13 : 0.3 - (k * 5 % 3) * 0.03, 0.004, 0.014, C(0x2a2a3a), { solid: false }); R.stem(cloth, 0.52, 0, -0.12, 0.05, 0.045, 0.09, C(0x20242e), { n: 6, solid: false, cap: true });
    own = new THREE.Mesh(R.meshes()[0].geometry, cloth); own.position.set(HERS - 1.0, top, T.z + 0.4); own.rotation.y = -0.08; own.visible = false; feast.add(own);
    const half = (s) => { const S = new Builder(); S.limb(cloth, V(0, 0, 0), V(s * 0.62, 0, 0), 0.045, 0.04, C(0xd8b878), { n: 5, end: true }); S.limb(cloth, V(0, 0.01, 0), V(s * -0.05, 0.03, 0.02), 0.035, 0.004, C(0xf4e4b8), { n: 3 }); for (let k = 0; k < 7; k++) S.box(cloth, s * (0.08 + k * 0.075), 0.02, 0, 0.022, 0.035, 0.1, C(0x3a2414), { solid: false }); const m = new THREE.Mesh(S.meshes()[0].geometry, cloth); feast.add(m); return m; };
    sticks = [half(-1), half(1)];
    const G2 = new Builder(); for (let k = 0; k < 5; k++) { const x = T.x1 + 1.5 + (k % 3) * 0.75, z = T.z - 0.5 + (k >> 1) * 0.55, y = k > 3 ? 0.62 : 0; G2.lump(cloth, x, y + 0.36, z, 0.36, 0.42, 0.34, C(k % 2 ? 0xc8ac70 : 0xb89858), { n: 7, rings: 2, jitter: 0.12, dark: 0.6, seed: k }); G2.stem(cloth, x, y + 0.68, z, 0.1, 0.17, 0.16, C(0xa8884c), { n: 6, solid: false }); }
    sacks = new THREE.Mesh(G2.meshes()[0].geometry, cloth); feast.add(sacks);
    kit = new THREE.Group(); for (const [k, m] of [['tool/blade', blade_()], ['tool/lid', lid_()]]) { m.userData.of = k; kit.add(m); } kit.children[0].position.set(HERS + 0.78, 0.02, T.z + 0.86); kit.children[0].rotation.set(-0.24, 0, 0.1); kit.children[1].position.set(HERS + 0.52, 0.34, T.z + 0.8); kit.children[1].rotation.set(1.25, 0, 0); feast.add(kit); // against the table's edge, by her knee
    setStick(0);
  }
  const small = (fn) => { const B = new Builder(); fn(B, mats.cloth || mats.wood); return new THREE.Mesh(B.meshes()[0].geometry, mats.cloth || mats.wood); };
  /** The porter's blade, on its point, and Tamsin's lid, flat: hers to put by (finds.js has them as they're found). */
  const blade_ = () => small((B, m) => { B.box(m, 0, 0.1, 0, 0.09, 0.66, 0.035, C(0xb8c0c4), { solid: false, bottom: true }); B.box(m, 0, 0, 0, 0.05, 0.1, 0.03, C(0xe0e8e8), { solid: false }); B.box(m, 0, 0.76, 0, 0.26, 0.05, 0.08, C(0x8a6a34), { solid: false }); B.stem(m, 0, 0.8, 0, 0.035, 0.035, 0.22, C(0x5a3a22), { n: 5, solid: false, cap: true }); });
  const lid_ = () => small((B, m) => { B.stem(m, 0, 0, 0, 0.36, 0.32, 0.06, C(0xb8bab4), { n: 11, solid: false, cap: C(0xd0d2ca) }); B.lump(m, 0.13, 0.055, 0.08, 0.09, 0.012, 0.07, C(0x8a8c86), { n: 6, rings: 1, jitter: 0 }); B.lump(m, 0, 0.09, 0, 0.055, 0.05, 0.055, C(0x4a4a48), { n: 6, rings: 1, jitter: 0 }); }); // with a dent in it
  /** A flame of it, k from 1 alight to 0 a dark wick. */
  const SOOT = [0.03, 0.025, 0.022]; function burn(w, k) { if (w.k === k) return; w.k = k; const c = w.mesh.geometry.attributes.color; for (let v = 0; v < w.b - w.a; v++) c.setXYZ(w.a + v, SOOT[0] + (w.was[v * 3] - SOOT[0]) * k, SOOT[1] + (w.was[v * 3 + 1] - SOOT[1]) * k, SOOT[2] + (w.was[v * 3 + 2] - SOOT[2]) * k); c.needsUpdate = true; }
  const lift = (l, y) => food.children.forEach((m, i) => { const p = m.geometry.attributes.position; for (let v = l.a[i]; v < l.b[i]; v++) p.setY(v, m.userData.y[v] + y); p.needsUpdate = true; });
  const cleared = () => { for (const l of lots) { l.t = -1; lift(l, -9); } }; // under the ground, where nothing's looked for
  /** Whoever has sat down at x puts down what's in reach of them. With nobeast named, it's all there. */
  function set(x, reach = 0.6) { for (const l of lots) if (l.t < 0 && (x === undefined || Math.abs(l.x - x) < reach)) { l.t = x === undefined ? 1 : 0; lift(l, l.t ? 0 : 0.4); } }
  function setting(dt) { for (const l of lots) if (l.t >= 0 && l.t < 1) { l.t = Math.min(1, l.t + dt * 2.2); lift(l, 0.4 * (1 - sm(l.t))); } }
  /** The tally-stick: k 0 whole, lying across his open book; 1 broken over its notches, a half on either side. */
  function setStick(k) { const x = HERS + 0.95, y = T.y + 0.17, z = T.z + 0.12, hop = Math.sin(Math.min(1, k) * Math.PI) * 0.34; sticks.forEach((m, i) => { const s = i ? 1 : -1; m.position.set(x + s * k * 0.34, y + hop - 0.03 * k, z - 0.1 * k * s); m.rotation.set(0, -0.12 + s * k * 0.62, s * (Math.sin(k * Math.PI) * 0.7 - k * 0.14)); }); }

  /** Everybeast the world has at the table, where they sit. Nothing here is remembered: it's read. */
  const seated = [];
  function table() {
    const on = state() === 'rung', out = on || (state() === 'cast' && !casting); if (out) lay(); if (feast) { feast.visible = out; dress.visible = linen.visible = food.visible = on; } if (!on) { if (feast) for (const m of [book, own, sacks, kit, ...sticks]) m.visible = false; return; }
    company_(!over()); if (over()) { days(); return; } if (day) { day = ''; for (const b of mine.values()) { b.job = ''; b.path = b.then = null; } } if (play?.id !== 'lull') for (const w of wicks) burn(w, 1);
    if (play?.id !== 'supper') set();
    sacks.visible = !!G.one('food/grain', 'broughtBy') || G.at('food/grain') === LIBRARY; book.visible = play?.id === 'ending' || (play?.id === 'supper' && laid); for (const s of sticks) s.visible = play?.id === 'ending' || !!body.flag('story/ended'); own.visible = !!body.flag('story/ended') || play?.id === 'ending' || play?.id === 'supper'; if (play?.id !== 'lull' && !lent.has(RUE)) bring_(own.visible); // Tally's is back on its shelf by then (finds.js)
    const all = subjects((s, p) => s.startsWith('member/') && p === 'leans'); seated.length = 0;
    all.forEach((id) => { if (G.at(id) === LIBRARY && G.one(id, 'leans') === 'pole/common') { const i = all.indexOf(id), b = beast(id); if (b.path || b.held) return; if (!play && along().includes(id)) { b.rig.root.visible = false; return; } const s = seatOf(i); sit(b, s); seated.push(b); if (i < NORTH.length) set(s.x); } });
    for (const id in STAND_IN) if (beaten(id) && G.at(`captain/${id}`) === LIBRARY) { capHome(id); set(capSeat(id).x, 1.3); }
  }
  function sit(b, s) { if (b.eats && !b.path && !b.over && b.pos.x === s.x && b.pos.z === s.z && b.rig.root.visible) { tell(b); return; } put(b, s.x, s.y, s.z, s.face); b.act.a = 'sit'; b.up = null; b.eats = true; b.s.act = b.act; b.s.look = undefined; hold(b, true); load(b, false); tell(b); }

  // The captains are captains.js's, and so is how each of them sits: this file only says where. One it hasn't drawn yet is
  // a common beast of his kind.
  const capOf = (id) => X.sys.captains?.all?.get(id), extra = new Map();
  function capRig(id) { // another of him, to walk in with
    const c = capOf(id), d = c?.m.def; if (d) try { const r = d.rig(X, d); if (d.size && r.size === 1) r.resize?.(d.size); return r; } catch { /* then a plain one */ }
    const [kind, size] = STAND_IN[id]; return makeBeast(kind, { size });
  }
  const out = (id) => { const q = X.sys.companions?.all?.get(`captain/${id}`); return !!q?.able && q.mode !== 'table' && !play; }; // walking with her, or on somebeast's stool: companions.js has him
  function capHome(id, s = capSeat(id)) {
    const c = capOf(id); let e = extra.get(id); if (c?.rest && e) e.root.visible = false; // (his own file has drawn him since: there aren't two of him)
    if (c?.rest) { if (c.restAt !== LIBRARY || out(id)) return; if (c.rest.sat && (c.rest.root.position.x !== s.x || c.rest.root.position.z !== s.z)) c.rest.sat = false; /* the adder lays its coils once, where it's put: put again, it lays them again */ c.rest.root.position.set(s.x, s.y, s.z); c.rest.root.rotation.y = s.face; c.restPos = c.rest.root.position; return; }
    if (!e) { e = capRig(id); layer.add(e.root); extra.set(id, e); } e.root.position.set(s.x, s.y, s.z); e.root.rotation.y = s.face; e.root.visible = true;
  }

  // ================================================================ the days after
  // The first time she has slept, the supper's over. The peoples go home (custom/supper goHome), the cloth and the food
  // come off the boards, and whoever lives here now is about the yard. Who does what moves on by one every week.
  const LULL = { machine: 'custom/lulling', transition: 'lull', params: { who: PAGE, bell: BELL, folk: 'folk/sleepers' } };
  const asleep = () => G.one(BELL, 'calledToSleep') === YES, folkHere = () => Object.keys(FOLK).some((k) => G.at(`folk/${k}`) === LIBRARY);
  const over = () => state() === 'rung' && !!body.flag('story/ended') && (!play || !!play.morning) && !folkHere();
  function homeward() { for (const k in FOLK) { const f = { machine: 'custom/supper', transition: 'goHome', params: { folk: `folk/${k}`, place: `place/${FOLK[k]}` } }; if (G.may(f).fired) G.fire(f); } }
  bus.on('rest', () => { if (state() === 'rung' && body.flag('story/ended')) { homeward(); X.sys.people?.gather?.(); if (over()) days(); } }); // in the dark, where nobeast's seen to go
  /** She has slept, and it's a morning further on, whatever the calendar says: so everything that waits on the day after the supper is so (the land's `weeks`, and where Mercy hangs). */
  const risen = () => { if (since() < 1) body.flag('sky/bell', (body.s.weeks || 0) - 1); };
  bus.on('begin', () => { if (asleep()) { risen(); homeward(); hang(); } }); // or if she shut the book on them while they were going to bed

  // Over the top of a pose: each is (its joints, the beast, dt).
  const arms = (j, lx, lz, le, rx, rz, re) => { j.armL?.rotation.set(lx, 0, lz); if (j.foreL) j.foreL.rotation.x = le; j.armR?.rotation.set(rx, 0, rz); if (j.foreR) j.foreR.rotation.x = re; };
  /** Head down on its arms, k of the way. */
  const nap = (j, k, t) => { const w = k * k * (3 - 2 * k); if (j.chest) j.chest.rotation.x += 0.62 * w + Math.sin(t * 1.3) * 0.02 * w; if (j.head) { j.head.rotation.x += 0.42 * w; j.head.rotation.y += 0.75 * w; j.head.rotation.z += 0.2 * w; } if (j.armL) { j.armL.rotation.x += (-1.75 - j.armL.rotation.x) * w; j.armL.rotation.z += (0.35 - j.armL.rotation.z) * w; j.foreL.rotation.x += (-0.9 - j.foreL.rotation.x) * w; j.armR.rotation.x += (-1.75 - j.armR.rotation.x) * w; j.armR.rotation.z += (-0.35 - j.armR.rotation.z) * w; j.foreR.rotation.x += (-0.9 - j.foreR.rotation.x) * w; } };
  /** And the fox, who's twice as long in the back: right down on to the board, his arms folded under his chin. */
  const drop = (j, k, t) => { const w = k * k * (3 - 2 * k), to = (m, x, y, z) => m.rotation.set(m.rotation.x + (x - m.rotation.x) * w, m.rotation.y + (y - m.rotation.y) * w, m.rotation.z + (z - m.rotation.z) * w); to(j.chest, 1.25 + Math.sin(t * 1.1) * 0.015, 0, 0); to(j.head, -0.5, 1.2, 0.3); to(j.armL, -2.75, 0.1, 0.3); to(j.armR, -2.75, -0.1, -0.3); to(j.foreL, 0, 0, -1.5); to(j.foreR, 0, 0, 1.5); };
  const DO = {
    sweep: (j, b) => { const a = Math.sin(b.t * 2.6); arms(j, -0.95, -0.25 + a * 0.2, -0.7, -0.75, 0.15 + a * 0.35, -0.55); if (j.chest) { j.chest.rotation.x += 0.2; j.chest.rotation.y += a * 0.3; } if (j.handR) j.handR.rotation.set(0.75, 0, a * 0.3); },
    dig: (j, b) => { const u = (b.t * 0.55 + b.h) % 1, a = u < 0.45 ? sm(u / 0.45) : u < 0.58 ? 1 - (u - 0.45) / 0.13 : 0; arms(j, -0.9 - a * 1.5, 0.1, -0.6, -0.9 - a * 1.5, -0.1, -0.6); if (j.chest) j.chest.rotation.x += 0.42 - a * 0.6; if (j.handR) j.handR.rotation.x = 0.9 - a * 0.5; },
    wipe: (j, b) => { const a = b.t * 2.2; arms(j, -1.1, 0.1, -0.35, -1.25 + Math.sin(a) * 0.2, Math.cos(a) * 0.4, -0.2); if (j.chest) j.chest.rotation.x += 0.45; if (j.head) j.head.rotation.x += 0.1; },
    prop: (j, b) => { arms(j, -1.5, 0.12, -0.25, -1.5, -0.12, -0.25); if (j.head) j.head.rotation.x -= 0.5 + Math.sin(b.t * 0.4) * 0.08; },
    stitch: (j, b) => { const a = Math.sin(b.t * 2.4); arms(j, -0.95, -0.1, -0.7, -1.05 + a * 0.18, 0.12, -0.75 - a * 0.25); if (j.head) j.head.rotation.x += 0.3; },
    lug: (j, b) => { arms(j, -2.1, 0.25, -1.4, -2.1, -0.25, -1.4); if (j.chest) j.chest.rotation.x += 0.22; },
  };
  const LADDER = [-7.05, 13.42]; // it leans on the end of the hall's front eave
  // [what, who's needed for it, x, z, which way it faces, more]. In winter those that are out on the grass come in by the fire.
  const WORK = [
    { do: 'sleep', x: -14.6, y: SEAT, z: T.z - 1.24, face: 0 }, // on the bench, along it
    { do: 'prop', x: LADDER[0] - 0.1, z: LADDER[1] - 1.75, face: 0, tally: true },
    { do: 'sweep', it: 'broom', x: -16.5, z: 1.4, go: [[-8, 1.9], [-8.4, 4.4], [-16.8, 4]], pace: 0.8 },
    { do: 'lug', sack: true, x: -34, z: 2.3, go: [[-23.2, 2.6], [-23.4, 12.2], [-15, 12.4], [-23.4, 12.5], [-23.2, 3.2], [-34, 3]], pace: 1.7 },
    { do: 'wipe', x: -11.2, z: T.z + 1.05, face: Math.PI },
    { do: 'dig', it: 'mattock', x: -25.4, z: 6.8, face: 0.5, out: true, winter: { do: 'sit', x: -13.6, z: 19.6, face: 0.4 } },
    { do: 'talk', x: 1.0, z: 6.9, face: 0.35 }, { do: 'sit', x: 1.6, y: SEAT, z: T.z - 1.22, face: Math.PI + 0.2 },
    { do: 'stitch', x: -4.6, z: 5.7, face: -2.2, winter: { do: 'stitch', x: -10.6, z: 19.8, face: -0.5 } },
    { do: 'sit', x: lib.table.x + 1.25, y: SEAT, z: lib.table.z - 1.2, face: -Math.PI / 2 }, { do: 'sit', x: lib.table.x + 1.25, y: SEAT, z: lib.table.z + 0.1, face: -Math.PI / 2 },
    { do: 'sleep', x: 3.8, z: 13.2, face: 1.0, winter: { do: 'sleep', x: -9.4, z: 19.2, face: 2.4 } }, // on the grass, in the sun
    { do: 'dig', it: 'mattock', x: -26.6, z: 8.4, face: 1.2, winter: { do: 'sit', x: -12.1, z: 19.0, face: 0 } },
    { do: 'talk', x: -19.2, z: -1.2, face: 1.9 }, { do: 'watch', x: -17.9, z: -1.6, face: -1.3 },
  ];
  // And there's work further off: up Tithe Hill. As long as the land has the Granary emptying (land.js, by the weeks since she rang)
  // two are getting the grain down out of it, one with a barrow and one with a sack on its back, and while there are any of
  // Tally's posts one's pulling them up. By spring it's all out, and it's the ground they're at, where he'd had it pegged.
  const since = () => { const wk = body.s.weeks || 0; return wk - (body.flag('sky/bell') ?? wk); }, growing = () => X.sky.season === 'season/spring' || X.sky.season === 'season/summer';
  const abroad = () => { const n = since(); return n < 1 ? 0 : growing() ? (X.sky.season === 'season/spring' ? 3 : 2) : n < 6 ? 3 : n < 20 ? 2 : 0; }, PULL = V(91.2, 0, -37.4);
  let hill = null;
  function onHill() {
    if (hill) return hill; const up = (x, z) => { const h = lib.height(x, z), f = X.floorBelow(x, h + 4.4, z, 5); return V(x, f ? f.point.y : h, z); }, way = [], g = new THREE.Group(); // down the ramp, and by the trodden way to the top of the bank
    const at_ = [[107.7, -47.0], [106.7, -45.6], [96.4, -35.3], [91.6, -29.4], [87.6, -24.4]]; at_.forEach(([x, z], i) => { const [u, v] = at_[i + 1] || [x, z], n = Math.max(1, Math.round(Math.hypot(u - x, v - z) / 1.3)); for (let k = 0; k < (i < at_.length - 1 ? n : 1); k++) way.push(up(x + (u - x) * k / n, z + (v - z) * k / n)); });
    const sack = (K, c, x, y, z, k) => { K.lump(c, x, y + 0.27, z, 0.3, 0.32, 0.28, C(k % 2 ? 0xc8ac70 : 0xb89858), { n: 7, rings: 2, jitter: 0.12, dark: 0.6, seed: k }); K.stem(c, x, y + 0.5, z, 0.08, 0.14, 0.13, C(0xa8884c), { n: 5, solid: false }); };
    const barrow = small((K, c) => { K.box(c, 0, 0.36, 0.15, 0.62, 0.07, 0.86, C(0x9a7444), { solid: false, bottom: true }); for (const o of [-0.33, 0.33]) { K.box(c, o, 0.4, 0.15, 0.05, 0.22, 0.86, C(0xb8905a), { solid: false }); K.limb(c, V(o * 0.85, 0.42, 0.7), V(o * 0.75, 0.56, -0.92), 0.035, 0.03, C(0x7a5a34), { n: 4 }); K.limb(c, V(o * 0.8, 0.4, -0.2), V(o * 0.8, 0, -0.26), 0.035, 0.035, C(0x7a5a34), { n: 4 }); } K.stem(c, 0, 0, 0, 0, 0, 0.01, C(0x7a5a34), { n: 3, solid: false }); });
    const wheel = small((K, c) => { for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4, b = a + Math.PI / 4; K.limb(c, V(0, Math.sin(a) * 0.22, Math.cos(a) * 0.22), V(0, Math.sin(b) * 0.22, Math.cos(b) * 0.22), 0.045, 0.045, C(0x6a4a2c), { n: 4 }); if (k % 2) K.limb(c, V(0, 0, 0), V(0, Math.sin(a) * 0.22, Math.cos(a) * 0.22), 0.025, 0.025, C(0x9a7444), { n: 3 }); } }); wheel.position.set(0, 0.24, 0.78); barrow.add(wheel);
    const full = small((K, c) => { sack(K, c, -0.14, 0.4, 0.3, 1); sack(K, c, 0.16, 0.4, 0.0, 2); sack(K, c, 0.02, 0.72, 0.16, 3); }); barrow.add(full);
    const heap = small((K, c) => { for (let k = 0; k < 9; k++) sack(K, c, (k % 3) * 0.62 + (k > 5 ? 0.3 : 0), k > 5 ? 0.5 : 0, (((k / 3) | 0) % 2) * 0.56 + (k > 5 ? 0.26 : 0), k); }); heap.position.copy(up(89.2, -22.4)); heap.rotation.y = 0.7; g.add(heap);
    const post = (K, c) => { K.box(c, 0, -0.5, 0, 0.26, 2.3, 0.22, C(0x8a6e48), { solid: false, bottom: true }); K.box(c, 0, 1.8, 0, 0.36, 0.13, 0.32, C(0xf0c038), { solid: false, bottom: true }); K.box(c, 0, 0.98, 0.14, 0.62, 0.62, 0.05, C(0xe4cc94), { solid: false, bottom: true }); for (let k = 0; k < 4; k++) K.limb(c, V(-0.2 + k * 0.12, 1.1, 0.18), V(-0.18 + k * 0.12, 1.5, 0.18), 0.022, 0.022, C(0x4a2a1a), { n: 3 }); };
    const stuck = small(post), done = [0, 1, 2, 3].map((k) => { const m = small(post), q = up(PULL.x - 1.5 - (k % 2) * 0.35, PULL.z + 0.5 + k * 0.48); m.position.copy(q); m.position.y += 0.16 + (k === 3 ? 0.2 : 0); m.rotation.set(Math.PI / 2 - 0.03, 0, 1.45 + k * 0.09, 'YXZ'); g.add(m); return m; });
    stuck.position.copy(up(PULL.x, PULL.z)); stuck.rotation.y = 0.6; g.add(stuck);
    const BED = [V(81.6, 0, -29.2), V(85.6, 0, -35.4)], row = (o) => Array.from({ length: 10 }, (_, k) => up(BED[0].x + (BED[1].x - BED[0].x) * k / 9 + o * 0.83, BED[0].z + (BED[1].z - BED[0].z) * k / 9 + o * 0.56)), rows = [row(-0.7), row(0), row(0.7)];
    const bed = small((K, c) => rows.flat().forEach((v, k) => K.lump(c, v.x, v.y, v.z, 0.42, 0.13, 0.36, C(k % 2 ? 0x6a4a30 : 0x5a3e28), { n: 6, rings: 1, jitter: 0.25, seed: k }))); g.add(bed);
    const shoots = small((K, c) => rows.flat().forEach((v, k) => { for (let i = 0; i < 4; i++) { const a = i * 1.6 + k, h = 0.34 + (i % 2) * 0.16; K.limb(c, V(v.x + Math.cos(a) * 0.08, v.y + 0.08, v.z + Math.sin(a) * 0.08), V(v.x + Math.cos(a) * 0.24, v.y + h, v.z + Math.sin(a) * 0.24), 0.05, 0.015, C(i % 2 ? 0x7aa848 : 0x5a9040), { n: 3 }); } })); g.add(shoots);
    layer.add(g); return (hill = { g, way, barrow, wheel, full, stuck, done, heap, bed, shoots, rows });
  }
  /** Down with it, and a breath; and up again with nothing. */
  function haul(b, i) {
    const h = onHill(), n = h.way.length - 1; b.hill = true; b.eats = false; b.up = null; b.s.look = undefined; hold(b, null); load(b, false); put(b, h.way[i ? n : 0].x, h.way[i ? n : 0].y, h.way[i ? n : 0].z, i ? 0.7 : -0.8); if (!i) b.rig.root.add(h.barrow), h.barrow.scale.setScalar(1 / b.rig.size), h.barrow.position.set(0, 0, 1.0 / b.rig.size), b.over = (j, q, dt) => { arms(j, -0.62, 0.05, -0.2, -0.62, -0.05, -0.2); if (j.chest) j.chest.rotation.x += 0.14; h.wheel.rotation.x += (q.path ? q.pace : 0) * dt / 0.24; if (q.path && (b.turns = (b.turns || 0) + q.pace * dt) > 3) { b.turns = 0; if (b.rig.root.position.distanceTo(P.pos) < 18) X.sys.sound?.cue?.('barrow', { n: 2, turn: 1.5 / q.pace }, b.rig.root.position); } };
    const go = (down) => { if (i) load(b, down); else h.full.visible = down; b.pace = down ? 1.15 : 1.3; b.path = (down ? h.way.slice(1) : h.way.slice(0, -1).reverse()).map((v) => (i ? V(v.x + 0.5, v.y, v.z + 0.4) : v.clone())); b.then = () => { let rest = 2.4 + i; b.act.a = null; b.up = (q, dt) => { if ((rest -= dt) < 0) { b.up = null; go(!down); } }; }; };
    go(!i);
  }
  /** Both arms round it, and back: it comes a bit more each time, and goes on not coming out. */
  function heave(b) {
    const h = onHill(), q = h.stuck.position; b.hill = false; b.eats = false; b.up = null; b.s.look = undefined; hold(b, null); load(b, false); put(b, q.x + Math.sin(0.6) * 0.75, lib.height(q.x + 0.42, q.z + 0.62), q.z + Math.cos(0.6) * 0.75, 0.6 + Math.PI);
    b.over = (j, o) => { const u = (o.t * 0.4) % 1, k = u < 0.7 ? sm(u / 0.7) : 1 - sm((u - 0.7) / 0.3), r = o.t % 26 < 20 ? k : 0; if (r > 0.05 && !b.strain && u < 0.5 && (b.tries = (b.tries || 0) + 1) % 3 === 1 && b.rig.root.position.distanceTo(P.pos) < 18) X.sys.sound?.cue?.('post', { stays: true }, b.rig.root.position); b.strain = r > 0.05; arms(j, -1.45 + r * 0.25, 0.3, -0.5, -1.45 + r * 0.25, -0.3, -0.5); if (j.chest) j.chest.rotation.x += 0.35 - r * 0.6; h.stuck.rotation.set(0.05 + r * 0.17, 0.6, Math.sin(o.t * 0.31) * 0.05, 'YXZ'); };
  }
  /** Two breaking the ground up; and one behind them, in the spring, sowing out of a sack. */
  function tend(b, i) {
    const h = onHill(), at = h.rows[i ? 2 : 0], q = at[i ? 7 : 3]; b.eats = false; b.up = null; b.s.look = undefined; hold(b, i < 2 ? 'mattock' : null); load(b, i > 1); b.hill = i > 1;
    if (i < 2) { const a = Math.atan2(h.rows[1][5].x - q.x, h.rows[1][5].z - q.z); put(b, q.x - Math.sin(a) * 0.7, 0, q.z - Math.cos(a) * 0.7, a); b.pos.y = lib.height(b.pos.x, b.pos.z); b.over = DO.dig; return; }
    const way = h.rows[1]; put(b, way[0].x, way[0].y, way[0].z, 0); b.over = (j, o) => { const a = Math.sin(o.t * 2.3); arms(j, -0.8, 0.3, -1.2, -0.95 + a * 0.25, -0.25 - a * 0.55, -0.4); }; b.pace = 0.5;
    const go = (out) => { b.path = (out ? way.slice(1) : way.slice(0, -1).reverse()).map((v) => v.clone()); b.then = () => go(!out); }; go(true);
  }
  const SITTING = lib.spots?.['carr/stool']; // Brackwater's, out by the Carr folk's fire (companions.js has it there from when he comes home). Every other week but in the winter he's on it
  const atCarr = () => { const n = since(); return !!SITTING && n > 0 && n % 2 === 0 && X.sky.season !== 'season/winter'; };
  const IDLE = (n) => { const a = 0.6 + n * 1.15, r = 1.5 + (n % 2) * 0.6; return { do: 'sit', x: 6.4 + Math.sin(a) * r, z: 14.4 + Math.cos(a) * r, face: a + Math.PI }; }; // and whoever's done, in a ring on the grass
  // The captains, by day. Those with nothing here sit where captains.js would have them.
  const AT = { tally: [LADDER[0], LADDER[1] - 0.62, 0], buzzard: [-4.7, 12.6, 2.6], ratking: [10.4, 13.6, 0], brackwater: [-31.6, 13.7, 0.9], hollowhorn: [-18.5, 18.4, -1.9], ninefold: [-15.4, -4.6, 0.4], oldsmoke: [4.8, 19.2, -2.4], stillwater: [-31.2, 18.6, 1.2], chatterjack: [-6.2, 4.6, 1.2], gnaw: [-11.4, 15.2, -1.57] };
  let day = '', mending = null;
  /** Tally, up a ladder with a pencil behind his ear, seeing to the eave. Nobeast has asked him how many pegs it took. */
  function ladder() {
    if (mending) return mending;
    const L = small((B, m) => { const top = V(0, 3.35, 0.0), foot = V(0, 0, -0.95); for (const s of [-0.24, 0.24]) B.limb(m, V(s, foot.y, foot.z), V(s, top.y + 0.25, top.z + 0.07), 0.045, 0.04, C(0xb8905a), { n: 4 }); for (let k = 1; k < 10; k++) { const u = k / 10; B.limb(m, V(-0.24, 3.35 * u, -0.95 * (1 - u)), V(0.24, 3.35 * u, -0.95 * (1 - u)), 0.028, 0.028, C(0x9a7444), { n: 4 }); }
      B.stem(m, -0.66, 0, -1.2, 0.15, 0.18, 0.3, C(0x86653f), { n: 8, solid: false, cap: C(0x4a4a4c) }); for (const y of [0.07, 0.23]) B.stem(m, -0.66, y, -1.2, 0.166 + y * 0.09, 0.17 + y * 0.09, 0.03, C(0x4e4e50), { n: 8, solid: false }); for (let k = 0; k < 7; k++) { const a = k * 2.4, x = -0.66 + Math.cos(a) * 0.09, z = -1.2 + Math.sin(a) * 0.09; B.limb(m, V(x, 0.28, z), V(x + Math.cos(a) * 0.05, 0.42 + (k % 3) * 0.03, z + Math.sin(a) * 0.05), 0.014, 0.022, C(k % 2 ? 0xb8bcc0 : 0x9a9ea2), { n: 3, end: true }); } }); // and a keg of nails at the foot of it
    L.position.set(LADDER[0], 0, LADDER[1]); layer.add(L);
    const rig = capRig('tally'), pencil = small((B, m) => { B.limb(m, V(0, 0, -0.13), V(0, 0, 0.11), 0.017, 0.017, C(0xd8a838), { n: 5 }); B.limb(m, V(0, 0, 0.11), V(0, 0, 0.16), 0.017, 0.003, C(0x2a2420), { n: 5 }); });
    const ham = small((B, m) => { B.limb(m, V(0, 0.1, 0), V(0, -0.32, 0), 0.026, 0.026, C(0x9a7444), { n: 4 }); B.box(m, 0, -0.42, 0, 0.09, 0.1, 0.24, C(0x6a6a68), { solid: false, bottom: true }); });
    rig.arm?.(false); rig.stick?.(false); if (rig.j.head) { rig.j.head.add(pencil); pencil.position.set(0.2, 0.3, 0.02); pencil.rotation.set(0.25, -0.12, 0); } if (rig.j.handL) { rig.j.handL.add(ham); ham.rotation.x = -1.3; }
    layer.add(rig.root); return (mending = { L, rig, t: 0, pencil, act: { a: 'climb' }, s: { speed: 0, run: 0, act: null, look: undefined } });
  }
  /** In winter she can hand him one, from the keg. He looks at it, and his paw goes up for the pencil; and it comes down again without it, and he knocks the nail in. Once. */
  const UP_ = [LADDER[0] - 0.82, 0, LADDER[1] - 1.85], nail_ = small((B, m) => { B.limb(m, V(0, -0.12, 0), V(0, 0.1, 0), 0.006, 0.017, C(0xd0d4d8), { n: 4 }); B.stem(m, 0, 0.1, 0, 0.04, 0.04, 0.018, C(0xe4e8ea), { n: 6, solid: false, cap: true }); }); nail_.scale.setScalar(1.6); nail_.visible = false; layer.add(nail_);
  const mayNail = () => !play && over() && X.sky.season === 'season/winter' && !!mending?.rig.root.visible && !body.flag('story/nail');
  function nail() {
    if (!mayNail()) return; const [x, , z] = UP_, m = mending; ladder(); body.flag('story/nail', 1);
    begin({
      id: 'nail', cut: true, morning: true, kind: 'watch', len: 7.4, stand: [x, lib.height(x, z), z, Math.atan2(LADDER[0] - x, LADDER[1] - 1 - z)], yaw: cam.yaw,
      shots: [shot(0, 1.9, [LADDER[0] - 3.7, 2.5, LADDER[1] - 3.9], [LADDER[0] - 0.15, 1.85, LADDER[1] - 1.05], [LADDER[0] - 3.5, 2.55, LADDER[1] - 3.7], [LADDER[0] - 0.15, 1.95, LADDER[1] - 1.05], { back: 0.1 }), shot(1.9, 7.6, [LADDER[0] - 2.75, 2.85, LADDER[1] - 2.45], [LADDER[0] - 0.4, 2.92, LADDER[1] - 1.1], [LADDER[0] - 2.4, 2.9, LADDER[1] - 2.25], [LADDER[0] - 0.4, 2.95, LADDER[1] - 1.05], { back: 0.1 })],
      steps: [[0.2, () => pose('offer')], [1.55, () => pose('watch')], [1.35, () => X.sys.sound?.cue?.('knock', { k: 0.25 }, m.rig.root.position)]].sort((a, b) => a[0] - b[0]),
      end() { nail_.visible = false; m.t = 0; },
    });
  }
  const pageHand = V(0, 0, 0), hisHand = V(0, 0, 0);
  function handed(t, m) { // his side of it, over the top of his standing there
    const j = m.rig.j, k = (a, b) => sm((t - a) / (b - a)), turn = k(0.25, 0.8) * (1 - k(5.4, 5.95)), down = k(0.5, 1.15) * (1 - k(1.5, 2.2)), up = k(1.5, 2.2) * (1 - k(5.4, 5.95)), ear = k(3.3, 3.9) * (1 - k(4.7, 5.3)), hit = t > 6 ? Math.max(0, Math.sin((t - 6) * 6.6)) : 0, rest = turn * (1 - ear);
    arms(j, -2.2 + 1.5 * rest - 0.15 * ear + hit * 0.7, 0.15 + 0.3 * ear, -0.7 + 0.3 * rest - 1.3 * ear - hit * 0.5, -2.35 + 2.0 * down + 1.2 * up, -0.2 - 0.25 * down + 0.3 * up, -0.35 - 0.75 * up);
    m.rig.root.rotation.y = -0.95 * turn; if (j.chest) { j.chest.rotation.y = -0.45 * turn; j.chest.rotation.x += 0.15 * down; } if (j.head) j.head.rotation.set(-0.3 + 0.45 * turn + 0.35 * down + 0.2 * up, -0.35 * turn + 0.15 * up, -0.14 * up * (1 - ear));
    m.rig.root.updateMatrixWorld(true); j.handR?.getWorldPosition(hisHand); X.page.rig.j.handR.getWorldPosition(pageHand);
    nail_.visible = t > 0.35 && t < 6.75; nail_.position.lerpVectors(pageHand, hisHand, k(1.2, 1.42)); nail_.position.y += 0.1; nail_.rotation.set(t > 1.4 ? -0.15 * up : 0.3, 0.4, -0.25 * up + 0.5 * k(5.5, 5.95));
    if (hit > 0.97 && !m.hit) { m.hit = true; X.sys.sound?.cue?.('knock', { k: 1 }, m.rig.root.position); } else if (hit < 0.5) m.hit = false;
  }
  function mend(dt) { // knocks a peg in, looks at it, and knocks it again
    const m = mending; m.t += dt; const u = m.t % 7.2, hit = u < 3.2 ? Math.max(0, Math.sin(u * 5.9)) : 0, j = m.rig.j; m.s.act = null; m.rig.pose(dt, m.s); m.rig.root.position.set(LADDER[0], 0.72, LADDER[1] - 1.0); m.rig.root.rotation.y = 0; m.rig.root.rotation.x = 0.06;
    arms(j, -2.2 + hit * 0.7, 0.15, -0.7 - hit * 0.5, -2.35, -0.2, -0.35); if (j.head) j.head.rotation.x = -0.35 + (u > 4.6 && u < 6 ? 0.2 : 0); if (j.head) j.head.rotation.z = u > 4.6 && u < 6 ? 0.25 : 0; if (j.legL) { j.legL.rotation.x = -0.55; j.shinL.rotation.x = 0.8; j.legR.rotation.x = 0.0; j.shinR.rotation.x = 0.15; }
    if (play?.id === 'nail') { handed(play.t, m); return; }
    if (u < 3.2 && hit > 0.97 && !m.hit) { m.hit = true; const d = m.rig.root.position.distanceTo(P.pos); if (d < 22) X.sys.sound?.cue?.('knock', { k: 1 }, m.rig.root.position); } else if (hit < 0.5) m.hit = false;
  }
  function task(b, w, winter) {
    if (winter && w.winter) w = w.winter; const y = w.y || 0; b.eats = false; b.up = null; b.s.look = undefined;
    put(b, w.x, y, w.z, w.face || 0); hold(b, w.it || null); load(b, !!w.sack); b.act.a = w.do === 'sleep' || w.do === 'talk' ? w.do : w.do === 'sit' || w.do === 'stitch' ? 'sit' : null; b.over = DO[w.do] || null; b.s.act = b.act.a ? b.act : null;
    if (w.do === 'talk') b.up = (q) => { q.act.a = q.t % 7 < 3.4 ? 'talk' : null; q.s.act = q.act.a ? q.act : null; }; if (w.do === 'watch' || w.do === 'sit') b.up = (q) => { const d = Math.hypot(P.pos.x - q.pos.x, P.pos.z - q.pos.z), r = Math.atan2(P.pos.x - q.pos.x, P.pos.z - q.pos.z) - q.face; q.s.look = d < 5 ? Math.max(-1.1, Math.min(1.1, Math.atan2(Math.sin(r), Math.cos(r)))) : Math.sin(q.t * 0.4 + q.h) * 0.4; };
    if (w.go) { const round = () => { b.path = [...w.go, [w.x, w.z]].map(([x, z]) => V(x, y, z)); b.pace = w.pace; b.then = round; }; round(); }
  }
  function days() { // read each time the world changes, and set out again only when somebeast has come or gone, or it's another week
    dress.visible = true; linen.visible = food.visible = book.visible = own.visible = kit.visible = false; for (const s of sticks) s.visible = false; sacks.visible = !!G.one('food/grain', 'broughtBy') || G.at('food/grain') === LIBRARY; bring_(false); for (const w of wicks) if (w.on === dress_) burn(w, 0);
    const wk = body.s.weeks || 0, winter = X.sky.season === 'season/winter', here = subjects((s, p) => s.startsWith('member/') && p === 'leans').filter((id) => G.at(id) === LIBRARY && G.one(id, 'leans') === 'pole/common' && !X.crews.out.includes(id)), caps = Object.keys(STAND_IN).filter((id) => beaten(id) && G.at(`captain/${id}`) === LIBRARY); // (whoever's out with her keeps its own work, or the whole yard would change places each time she asked one along)
    const up = caps.includes('tally') && !!capOf('tally')?.rest, key = [wk, X.sky.season, up, ...here].join(); seated.length = 0;
    if (key !== day) {
      day = key; for (const b of mine.values()) if (!here.includes(b.id)) { b.rig.root.visible = false; b.job = ''; }
      const jobs = WORK.filter((w, i) => (!w.tally || up) && (i < 2 || (i + wk) % 5)) /* and not all of it wants doing every week */, n = here.length, far = n > 9 ? n - abroad() : n; if (hill) hill.barrow.removeFromParent();
      here.forEach((_, i) => { const id = here[(i + wk) % n], b = beast(id), w = jobs[i] || IDLE(i - jobs.length); b.hill = b.far = false; if (i >= far) { if (growing()) tend(b, i - far); else if (i - far < 2) haul(b, i - far); else heave(b); b.far = true; b.job = 'hill'; return; } task(b, w, winter); b.job = w.do; });
      if (far < n) { onHill(); const g = growing(); hill.heap.visible = !g; hill.stuck.visible = !g && since() < 6; hill.done.forEach((m, k) => { m.visible = hill.stuck.visible && k < since(); }); hill.bed.visible = g; hill.shoots.visible = X.sky.season === 'season/summer'; } if (hill) hill.on = far < n;
      if (up) { const m = ladder(); m.L.visible = m.rig.root.visible = true; } else if (mending) mending.L.visible = mending.rig.root.visible = false;
    }
    for (const id of caps) capHome(id, spotOf(id));
  }
  const spotOf = (id) => { if (id === 'brackwater' && atCarr()) return { x: SITTING.pos.x, y: SITTING.pos.y + 0.3, z: SITTING.pos.z, face: SITTING.face }; const [x, z, face] = AT[id] || [0, 14, 0]; return { x, y: 0, z, face }; };
  /** What the captains do on the grass isn't a supper: a head goes down in the sun. */
  function capDay(dt) {
    for (const id in STAND_IN) { const c = capOf(id); if (c?.restAt !== LIBRARY || !c.rest) continue; if (!beaten(id)) continue; capHome(id, spotOf(id)); }
    if (mending?.L.visible && (mending.rig.root.visible = !out('tally'))) { mend(dt); const c = capOf('tally'); if (c?.rest) c.rest.root.visible = false; }
    for (const q of X.sys.companions?.all?.values() || []) { const b = !q.cpt && mine.get(q.id); if (!b?.job) continue; b.rig.root.visible = q.mode === 'table' || q.mode === 'gone'; if (q.mode === 'table') { q.pos?.copy(b.pos); if (q.rig) q.rig.root.visible = false; } } // companions.js has them at Tamsin's table: it's asked along from wherever it is
    const by = Math.hypot(P.pos.x - PULL.x, P.pos.z - PULL.z) < 75; for (const b of mine.values()) if (b.far && b.job && !by) b.rig.root.visible = false; else if (b.far && b.job && !along().includes(b.id)) b.rig.root.visible = true; if (hill) hill.g.visible = hill.on && by;
    const o = capOf('hollowhorn')?.rest; if (o?.root.visible && o.j?.head) { o.j.head.rotation.x += 0.35; } // it's day, and he's an owl
  }

  // ---- her stool, and Rue on the end of it with the Library's own book
  let stool = false; const STOOL = V(HERS, SEAT, T.z + 1.2), gear = () => X.page.gear;
  const sitting = () => stool && X.sys.combat?.me?.act === 'sit' && P.mode === 'walk' && Math.hypot(P.pos.x - STOOL.x, P.pos.z - STOOL.z) < 0.35;
  function sitDown() { X.stand(v1.copy(STOOL)); P.face = Math.PI; X.sys.combat?.act?.('sit'); stool = true; if (feast) armsOff(); }
  /** Down off it, and out from between them to where there's room, with the lens come round behind her: there's a fox on one side and a rat on the other. */
  /** The first she sees when her hands are her own again is herself, at the table, with him beside her; and it draws back to everybeast when she stirs, or by itself. */
  function facing() {
    const E = V(HERS + 1.0, 1.72, T.z - 0.55), L = V(HERS + 0.42, 1.0, T.z + 1.15); let t = 0, k = 1, off = false, yaw; m1.lookAt(E, L, UP); const Q = new THREE.Quaternion().setFromRotationMatrix(m1);
    const mine = X.view = (c, dt) => { yaw ??= cam.yaw; t += dt; off = off || t > 4.2 || !sitting() || Math.hypot(...X.input.move) > 0.3 || Math.abs(cam.yaw - yaw) > 0.03; if (off) k = calm?.matches ? 0 : Math.max(0, k - dt / 1.6); if (k <= 0) { if (X.view === mine) X.view = null; return; } const u = sm(k); c.position.lerp(E, u); c.quaternion.slerp(Q, u); };
  }
  function getUp() { P.face = Math.PI; X.ride({ kind: 'fall', look: V(STOOL.x, 0, T.z), pts: [[V(HERS + 0.25, SEAT + 0.12, T.z + 1.75), 3.4], [V(HERS + 0.8, 0.01, T.z + 3.1), 3.4]] }); cam.yaw = 0.95; cam.pitch = 0.3; cam.lookT = 0; }
  function armsOff() { const g = gear(), on = sitting(); if (!on) { stool = false; if (!play && feast?.visible && P.mode === 'walk' && Math.hypot(P.pos.x - STOOL.x, P.pos.z - STOOL.z) < 0.6) getUp(); } if (g) { g.blade = !on && !edge && !!X.sys.combat?.gear?.blade; g.lid = !on && !!X.sys.combat?.gear?.lid; g.shard = !on && !!X.sys.combat?.gear?.shard; } if (kit) { kit.visible = on && feast.visible; for (const m of kit.children) m.visible = G.holds(m.userData.of) && !(edge && m.userData.of === 'tool/blade'); } }
  const RUE = 'npc/rue'; let rue = null, shut = null, porter = null, laid = false; // people.js's own Rue, moved up to the table: her words and all she knows come with her
  function bring_(on) {
    const b = (X.sys.people?.cast || []).find((o) => o.id === RUE); if (!b) return;
    if (on && !rue) { if (!b.at || b.lent) return; rue = { b, at: b.at }; b.at = { ...b.at, pos: V(HERS - 1.02, SEAT, T.z + 1.2), face: Math.PI }; b.face = Math.PI; if (b.rig) { b.rig.root.position.copy(b.at.pos); b.rig.root.rotation.y = b.face; } }
    else if (!on && rue) { if (rue.b.at) rue.b.at = rue.at; rue.b.face = rue.at.face; if (rue.b.rig) { rue.b.rig.root.position.copy(rue.at.pos); rue.b.rig.show('book', true); rue.b.rig.held = 'book'; } rue = null; }
  }
  function writes(dt) { // a line, and a look up for the next of it
    const b = rue.b, r = b.rig; if (!b.at || b.at.key !== rue.at.key) { rue = null; return; } if (!r?.root.visible || b.lent) return; if (r.held === 'book') { r.show('book', false); r.held = null; }
    if (play?.id === 'lull' && play.t > 8) { nap(r.j, Math.min(1, (play.t - 8) / 2), play.t); return; } const t = X.time, u = t % 9, w = (1 - b.heed) * (u < 6.4 ? 1 : 0), j = r.j; rue.w = (rue.w ?? 1) + (w - (rue.w ?? 1)) * Math.min(1, dt * 5); const k = rue.w, a = Math.sin(t * 11) * 0.03, x = (u / 6.4) * 0.35;
    if (j.armR) { j.armR.rotation.set(-1.25 * k + j.armR.rotation.x * (1 - k), 0, (0.32 - x + a) * k); j.foreR.rotation.x = -0.35 * k + j.foreR.rotation.x * (1 - k); j.armL.rotation.set(-1.15 * k + j.armL.rotation.x * (1 - k), 0, 0.12 * k); j.foreL.rotation.x = -0.4 * k + j.foreL.rotation.x * (1 - k); } if (j.head) j.head.rotation.x += 0.3 * k; if (j.chest) j.chest.rotation.x += 0.22 * k;
  }
  /** The two captains whose own files give them nothing to say at the Library (captains/*.js, turned) have a word from here, till they do. */
  const word = () => Object.keys(WORDS.sits).map((id) => {
    const c = capOf(id), r = c?.rest?.root; if (!r?.visible || c.restAt !== LIBRARY || c.m.lines?.turned || out(id)) return null; const d = Math.hypot(P.pos.x - r.position.x, P.pos.z - r.position.z), k = `story/said/${id}`, had = !!body.flag(k); if (d > 2.6 + (c.m.def.r || 0.5) || P.pos.y > 1) return null;
    return { text: say(WORDS.speak, { who: c.name }), rank: had ? 1 : 1.3, news: !had, d, at: V(r.position.x, r.position.y + 0.8, r.position.z), go: () => { body.flag(k, 1); P.face = Math.atan2(r.position.x - P.pos.x, r.position.z - P.pos.z); ui.say(c.name, [WORDS.sits[id][0]]); } };
  });
  const read = () => { body.flag('story/pages', 1); return ui.say('', [WORDS.end.map((w) => w[0]).join(' '), ...(struckNone() ? [WORDS.struck[0]] : [])]); };

  // ---- hers to put by. The world has it as a giving, there and back (custom/giving), so they can always be had again
  const RAIL = lib.spots?.['detail/tamsinlid'], HOOK = V((RAIL?.pos.x ?? -8.1) - 0.16, 1.0, (RAIL?.pos.z ?? 16.4) + 0.58), LEAN = V(-30.86, 0.575, 10.75); // Old Wend's bench
  const BY = [['tool/lid', 'npc/tamsin', HOOK, 'hang', 'unhang'], ['tool/blade', 'npc/wend', LEAN, 'lay', 'unlay']].map(([thing, who, pos, on, off]) => ({ thing, who, pos, on, off, m: null }));
  function putBy() {
    const rung = state() === 'rung' && !!body.flag('story/ended');
    for (const b of BY) { const there = rung && G.holds(b.thing, b.who); if (there && !b.m) { b.m = b.thing === 'tool/lid' ? lid_() : blade_(); b.m.position.copy(b.pos); if (b.thing === 'tool/lid') b.m.rotation.set(0, 0, Math.PI / 2); else b.m.rotation.set(-Math.PI / 2, -0.38, 0, 'YXZ'); /* along the seat of it */ layer.add(b.m); } if (b.m) b.m.visible = there; }
  }
  function byPrompt() {
    if (state() !== 'rung' || !body.flag('story/ended')) return null; let best = null;
    for (const b of BY) { const d = Math.hypot(P.pos.x - b.pos.x, P.pos.z - b.pos.z), mine_ = G.holds(b.thing); if (d > 1.6 || (best && d > best.d) || (edge && b.thing === 'tool/blade')) continue; if (!mine_ && !G.holds(b.thing, b.who)) continue;
      const f = { machine: 'custom/giving', transition: 'give', params: { from: mine_ ? PAGE : b.who, to: mine_ ? b.who : PAGE, place: LIBRARY, thing: b.thing } }; if (!G.may(f).fired) continue;
      best = { text: WORDS[mine_ ? b.on : b.off][0], rank: mine_ ? 1.05 : 1, d, at: V(b.pos.x, 1, b.pos.z), go: () => { X.sys.combat?.act?.('reach', 0.7); if (G.fire(f).fired) { X.sys.sound?.cue?.('armor'); putBy(); } } }; }
    return best;
  }

  // ================================================================ the gentle way
  // gentle.js says whether she has never struck a blow (clean), whether the blade's tied down, and whom she's fed. What comes of
  // it in this yard is here, and it's asked for every time: nothing of it's kept but that a thing has been said once.
  const gentle = () => X.sys.gentle, struckNone = () => G.one(PAGE, 'struckNobeast') === YES;
  /** The world's word for it, once she has rung and beaten him and come to the end of the supper: only for a page somebeast was counting for. */
  function unstruck() { const f = { machine: 'custom/striking', transition: 'unstruck', params: { who: PAGE, bell: BELL } }; if (gentle()?.clean && G.may(f).fired) G.fire(f); }

  // A bit of red rag round the hilt while it's tied: in her paw, on her hip, by her knee at the table, on Wend's bench, and across his knees.
  // As foes.js has the blade: the grip at 0, and the edge down from it. Two turns over the guard, a knot, and the two ends.
  const RED = [C(0xb8281a), C(0x8e1c12), C(0xcc3a24)], rag_ = () => small((B, m) => {
    B.stem(m, 0, -0.1, 0, 0.05, 0.043, 0.085, RED[0], { n: 6, solid: false, cap: RED[1] }); B.limb(m, V(-0.07, -0.125, 0.014), V(0.06, -0.03, 0.03), 0.019, 0.019, RED[2], { n: 4 }); B.limb(m, V(0.07, -0.125, 0.014), V(-0.06, -0.03, 0.03), 0.019, 0.019, RED[0], { n: 4 });
    B.lump(m, 0, -0.078, 0.042, 0.03, 0.027, 0.024, RED[2], { n: 5, rings: 1, jitter: 0 });
    for (const [x, y, c] of [[-0.05, -0.31, 0], [0.03, -0.235, 1]]) { const a = V(0, -0.085, 0.05), b = V(x * 0.4, (y - 0.085) / 2, 0.066), e = V(x, y, 0.05), o_ = (v, o) => V(v.x + o, v.y, v.z); for (const [p, q, w, u] of [[a, b, 0.014, 0.022], [b, e, 0.022, 0.027]]) for (const o of [1, -1]) B.quad(m, o_(p, -w * o), o_(p, w * o), o_(q, u * o), o_(q, -u * o), RED[c], false, 1); }
  });
  const rags = new Map(), tie = (on, to, y = 0, k = 1) => { let m = rags.get(to); if (!m) { if (!on) return; m = rag_(); m.position.y = y; m.scale.setScalar(k); to.add(m); rags.set(to, m); } m.visible = on; };
  function ties() { const on = !!gentle()?.tied, j = X.page.rig.j; tie(on, j.blade); tie(on, j.hip); if (kit) tie(on, kit.children[0], 0.9, 1.1); const laid_ = BY[1].m; if (laid_) tie(on, laid_, 0.9, 1.1); if (edge) tie(on, edge.m, 0.9, 1.1); }

  // The bowls that have come home from the fields, washed and set to dry on Tamsin's step, on the other side of it from the crews' pots.
  const STEP = [-9.75, 13.55], ROWS = [5, 4, 3, 2, 1]; let step_ = null, stepV = -1;
  function bowls() {
    if (stepV === G.version) return; stepV = G.version; const n = Math.min(15, new Set([...(G.startLog || []), ...G.log].filter((f) => f.machine === 'custom/feeding' && f.transition === 'bringBack').map((f) => f.params.beast)).size); if (!n && !step_) return;
    if (!step_) { const B = new Builder(), m = mats.cloth || mats.wood; B.stem(m, 0, 0, 0, 0.2, 0.115, 0.15, C(0xffffff), { n: 8, solid: false, cap: C(0xd8d0c4) }); B.stem(m, 0, 0.15, 0, 0.07, 0.075, 0.025, C(0xe0d8cc), { n: 7, solid: false, cap: C(0x9a9288) }); B.stem(m, 0, 0.012, 0, 0.208, 0.204, 0.03, C(0xf4ead0), { n: 8, solid: false });
      step_ = new THREE.InstancedMesh(B.meshes()[0].geometry, m, 15); let i = 0; ROWS.forEach((w, y) => { for (let k = 0; k < w; k++, i++) { const x = STEP[0] + (k - (w - 1) / 2) * 0.44 + noise(i, 2) * 0.02, z = STEP[1] + noise(2, i) * 0.03; m1.makeRotationY(i * 1.3).setPosition(x, lib.height(x, z) + y * 0.155 + 0.01, z); step_.setMatrixAt(i, m1); step_.setColorAt(i, C([0xb8502e, 0xc89048, 0xe8d8b0, 0x8a4a2c, 0x5a7a86][(i * 3 + y) % 5])); } }); step_.computeBoundingSphere?.(); layer.add(step_); }
    step_.count = n; step_.visible = n > 0;
  }

  // Up to five of the wild ones she has fed come in to the supper, last, out of the dark by the east gate, with nobeast sent for them. Each finds its
  // own place, that nobeast else would want. One of a kind before a second of any.
  const SORT = { collector: 'rat', packrat: 'rat', shieldstoat: 'stoat', archer: 'ferret', firearcher: 'ferret', reedadder: 'reed' }, sort = (f) => SORT[f.kind] || f.kind, SIZE = { rat: 1.35, weasel: 1.25, stoat: 1.3, ferret: 1.3, mink: 1.35, crow: 1.15, magpie: 1.15, adder: 1, reed: 1.1 };
  const wild_ = (f, o) => { const k = sort(f); return makeBeast(k, { ...f.opts, held: undefined, off: undefined, helm: undefined, shield: undefined, shadow: undefined, size: f.opts?.size || SIZE[k], ...o }); };
  function hers(n) { const all = [...new Map((gentle()?.fed?.() || []).filter((f) => f && f.kind).map((f) => [f.id, f])).values()], got = [], had = new Set(); for (const f of all) if (!had.has(sort(f))) { had.add(sort(f)); got.push(f); } for (const f of all) if (!got.includes(f)) got.push(f); return got.slice(0, n); }
  const POLES = [[T.x1 + 0.09, 3.3], [-10.95, 3.3], [T.x0 - 0.09, 3.3]]; // the lantern poles
  const COMES = { // [x, how high, z, which way it faces, what it does]
    rat: [[3.9, 0, 7.4, -0.5, 'eats'], [-20.4, 0, 7.2, 0.9, 'eats']], // straight in, and as near the food as there's room
    weasel: [[6.35, 1.02, 9.4, -Math.PI / 2, 'watch'], [6.0, 0, 11.4, -2.2, 'watch']], // on top of the grain, with its back to nobeast
    stoat: [[1.4, 0, 6.3, -0.4, 'stands'], [-17.2, 0, 6.2, 0.3, 'stands']],
    ferret: [[4.3, 0, 12.7, -2.3, 'bow'], [-22.6, 0, 6.9, 0.8, 'bow']], // the bow's in the grass beside it
    mink: [[-19.0, 0, 13.6, 2.6, 'lies'], [7.6, 0, 12.2, -2.0, 'lies']],
    crow: POLES.map(([x, y]) => [x, y, T.z + 0.02, Math.atan2(HERS - x, 0.01), 'perch']), adder: [[-10.3, 0, 19.4, 2.9, 'coil'], [6.6, 0, 7.6, -1.2, 'coil']], // indoors, on the flags before the fire, where they're warm
    any: [[7.4, 0, 7.6, -0.9, 'eats'], [-22.4, 0, 6.2, 0.9, 'eats'], [8.4, 0, 9.6, -1.57, 'eats'], [-23.6, 0, 7.8, 1.2, 'eats'], [6.2, 0, 6.0, -0.6, 'eats']],
  }; COMES.magpie = COMES.crow; COMES.reed = COMES.adder;
  let guests = null, bow = null;
  function guest() { // built when the supper is, and never again
    if (guests) return guests; guests = []; const used = new Set();
    for (const f of hers(5)) {
      const k = sort(f), spot = [...(COMES[k] || []), ...COMES.any].find((p) => !used.has(p)); if (!spot) continue; used.add(spot); if (k === 'weasel' && spot[1] > 0 && !(G.one('food/grain', 'broughtBy') || G.at('food/grain') === LIBRARY)) spot[1] = 0;
      const does = spot[4], rig = wild_(f, { held: does === 'eats' || does === 'stands' ? 'bowl' : undefined }), b = { id: f.id, k, does, spot, rig, h: hash(String(f.id)), t: guests.length * 1.7, pos: rig.root.position, face: spot[3], act: { a: { eats: 'sit', bow: 'sit', watch: 'sit', lies: 'sleep', coil: 'sleep' }[does] || null }, s: { speed: 0, run: 0, act: null, look: undefined }, path: null, up: null, eats: does === 'eats', pace: 2.9 };
      if (does === 'bow') { bow = small((B, m) => { let p = V(0, 0.03, -0.62); for (let i = 1; i <= 6; i++) { const u = i / 6, q = V(Math.sin(u * Math.PI) * 0.2, 0.03, -0.62 + u * 1.24); B.limb(m, p, q, 0.022, 0.022, C(0x8a5a30), { n: 4 }); p = q; } B.limb(m, V(0, 0.03, -0.62), V(0, 0.03, 0.62), 0.006, 0.006, C(0xe8e0cc), { n: 3 }); }); bow.position.set(spot[0] + Math.cos(spot[3]) * 0.75, lib.height(spot[0], spot[2]), spot[2] - Math.sin(spot[3]) * 0.75); bow.rotation.y = spot[3] + 0.3; bow.visible = false; layer.add(bow); }
      rig.root.visible = false; layer.add(rig.root); guests.push(b);
    }
    return guests;
  }
  const arrive = (b) => { const [x, y, z, f] = b.spot; put(b, x, lib.height(x, z) * (y ? 0 : 1) + y, z, f); if (b.does === 'coil') coil(b); if (b.does === 'bow' && bow) bow.visible = true; b.s.look = undefined; };
  /** Laid round itself, with its head on the top of it (gentle.js has them the same). */
  function coil(b) {
    b.rig.pose(1 / 60, b.s); const { trail: tr, r: R, step: st } = b.rig; if (!tr) return; const w = R * b.rig.size; let r = w * 1.1, a = b.face + Math.PI, up_ = w * 0.9;
    for (let i = 1; i < tr.length; i++) { const da = st * b.rig.size / r; a += da; r += da * w * 0.34; up_ = Math.max(0, up_ - st * b.rig.size * 0.12); Object.assign(tr[i], { x: b.pos.x + Math.sin(a) * r, y: b.pos.y + up_, z: b.pos.z + Math.cos(a) * r }); }
  }
  /** They're there as long as the supper is. on: it's standing. */
  function company_(on) { if (!on) { if (guests) for (const b of guests) b.rig.root.visible = false; if (bow) bow.visible = false; return; } if (play?.id === 'supper' || (play?.id === 'lull' && play.t > 5.2)) return; for (const b of guest()) if (!b.rig.root.visible || b.path) arrive(b); }
  function guestly(dt) { for (const b of guests || []) if (b.rig.root.visible && Math.hypot(b.pos.x - camera.position.x, b.pos.z - camera.position.z) < 60) { live(b, dt); const j = b.rig.j; if (b.path || !j.head) continue; if (b.does === 'watch') { const d = Math.hypot(P.pos.x - b.pos.x, P.pos.z - b.pos.z), w = Math.atan2(P.pos.x - b.pos.x, P.pos.z - b.pos.z) - b.face, to = d < 30 ? Math.atan2(Math.sin(w), Math.cos(w)) : 0; b.w = (b.w || 0) + (Math.max(-1.2, Math.min(1.2, to)) - (b.w || 0)) * Math.min(1, dt * 3); j.head.rotation.y = b.w; } else if (b.does === 'perch') b.s.look = Math.sin(b.t * 0.6 + b.h) * 0.8; } }

  // Old Wend, at his place by the cloth, has the porter's blade across his knees. He can't see it: he goes down the edge of it with one
  // paw, all the way, and there isn't a nick. When she comes up to him he gives it her back. Nobeast says anything. The once, and only when it's so.
  let edge = null; const WEND = 'npc/wend';
  function feels(dt) {
    if (!edge) {
      if (!struckNone() || body.flag('story/edge') || !body.flag('story/ended') || play || state() !== 'rung' || over() || !G.holds('tool/blade') || G.at() !== LIBRARY || (dark < 0.6 && Math.hypot(P.pos.x - 5.5, P.pos.z - 18.5) < 24)) return;
      const b = borrow(WEND); if (!b) return; const m = blade_(); b.act.a = 'sit'; for (const h of ['crook', 'blade', 'off_lantern']) b.rig.show?.(h, false); b.rig.root.add(m); edge = { b, m, t: 0, k: 0, gave: 0 }; b.over = (j) => reads(j); armsOff(); return;
    }
    const e = edge, b = e.b, d = Math.hypot(P.pos.x - b.pos.x, P.pos.z - b.pos.z); e.t += dt;
    if (play || G.at() !== LIBRARY || !G.holds('tool/blade') || over()) { gives(false); return; }
    if (e.gave > 0 || (d < 2.5 && P.pos.y < 2 && !sitting())) { if (!e.gave) { X.hush?.(4); X.sys.sound?.cue?.('offer', {}, b.pos); } e.gave += dt; if (e.gave > 1.0 && d < 3.6) gives(true); else if (d > 4.5) e.gave = 0; }
    e.k += ((e.gave ? 1 : 0) - e.k) * Math.min(1, dt * 5); const f = e.gave ? Math.atan2(P.pos.x - b.pos.x, P.pos.z - b.pos.z) : e.f ??= b.face; b.face += Math.atan2(Math.sin(f - b.face), Math.cos(f - b.face)) * Math.min(1, dt * 3);
  }
  /** Its hilt by his right side and the point out past his left knee; his left paw down it, slowly, and back up through the air. k: held out to her, across both of them. */
  function reads(j) {
    const { t, k, m } = edge, u = (t * 0.17) % 1, s = u < 0.72 ? sm(u / 0.72) : 1 - sm((u - 0.72) / 0.28), off = u < 0.72 ? 0 : Math.sin((u - 0.72) / 0.28 * Math.PI), z = 1 / (edge.b.rig.size || 1);
    m.scale.setScalar(z); m.position.set((-0.66 + 0.18 * k) * z, (0.5 + 0.32 * k) * z, (0.4 + 0.2 * k) * z); m.rotation.set(0, 0, -Math.PI / 2); m.rotation.x = -0.35 * (1 - k); // its point at -x
    const L = (v, a, w) => v + (a - v) * w; j.armR.rotation.set(L(-0.75, -1.1, k), 0, L(0.22, 0.1, k)); j.foreR.rotation.x = L(-0.9, -0.5, k); j.armL.rotation.set(L(-1.0 - off * 0.35, -1.1, k), 0, L(-0.5 + s * 0.75, -0.1, k)); j.foreL.rotation.x = L(-0.55, -0.5, k);
    if (j.head) { j.head.rotation.x += (0.18 + 0.1 * s) * (1 - k); j.head.rotation.y += (0.35 - s * 0.6) * (1 - k); j.head.rotation.z += 0.12 * (1 - k); } if (j.chest) j.chest.rotation.x += 0.12 * (1 - k);
  }
  function gives(her) { const b = edge.b; edge.m.removeFromParent(); rags.delete(edge.m); edge = null; b.over = null; for (const h of ['crook', 'off_lantern']) b.rig.show?.(h, true); giveBack(WEND); body.flag('story/edge', 1); if (her) X.sys.combat?.act?.('reach', 0.5); armsOff(); if (her) X.sys.sound?.cue?.('armor', {}, P.pos); }
  bus.on('swing', () => { if (edge) gives(false); }); // she has hold of it, so he hasn't

  // And after the last card, when that's gone and it's been quiet a while, one more, and Mercy's one note under it. The once: it's kept with the rest, so if she shuts the book first it's there when she opens it.
  let breath = 0;
  function pacifies(dt) {
    if (!struckNone() || !body.flag('story/ended') || body.flag('story/walk') || body.flag('story/pacifier')) return;
    const near = edge && Math.hypot(P.pos.x - edge.b.pos.x, P.pos.z - edge.b.pos.z) < 7; if (play || after || ui.modal || X.paused || sitting() || dark > 0 || X.sys.murmur?.now || document.getElementById('notice')?.style.opacity === '1' || near) { breath = Math.min(breath, 5); return; }
    if ((breath += dt) < 11) return; body.flag('story/pacifier', 1); body.save(); X.hush?.(16); X.sys.sound?.quiet?.(14); X.sys.sound?.toll?.({ vol: 0.42, dur: 11 }); pull(0.5); ui.pacifier?.();
  }

  // ================================================================ the siege
  // "The night stays red, the Library is under siege, and the granary doors open" (design). His crews are ordinary foes at
  // three posts on the way up; the Library's own stand inside its gates. Both go when he's beaten.
  let siege = false, keepers = [];
  const lent = new Map();
  function borrow(id) { let l = lent.get(id); if (l) return l; const g = X.sys.people?.lend?.(id); if (!g) return null; l = { id, rig: g.rig, h: hash(id), t: 0, pos: g.rig.root.position, face: g.face, act: { a: null }, s: { speed: 0, run: 0, act: null, look: undefined }, path: null, up: null, eats: false, theirs: true }; lent.set(id, l); return l; }
  function giveBack(id) { const l = lent.get(id); if (!l) return; lent.delete(id); X.sys.people?.giveBack?.(id); }
  const home = () => subjects((s, p, v) => s.startsWith('member/') && p === 'at' && v.some((x) => x.node === LIBRARY)).filter((m) => G.one(m, 'leans') === 'pole/common');
  /** The ones who'd stand with her: the first four who've left Tally for the Library (companions.js counts the same four), less any she has out with her, then three of the peoples. */
  const friends = (but = []) => [...home().filter((m) => !(X.sys.companions?.who?.() || []).includes(m)).slice(0, 4).filter((m) => !but.includes(m)).map(beast), ...IN.map(borrow).filter(Boolean)];
  function besiege() {
    const on = state() === 'cast' && !beaten('tally'), due = state() === 'cast' && !on; // due: he's beaten, and they're waiting on her to be rung
    if (siege && !on) { siege = false; for (const p of POSTS) { X.sys.combat?.clear?.(p.id); p.out = false; } }
    if (!on && !due) { if (keepers.length) dismiss(); return; }
    siege = on; if (play || casting) return;
    const want = friends(along()).slice(0, GATES.length), stands = on ? GATES : ROUND;
    if (want.map((b) => b.id).join() !== keepers.map((b) => b.id).join() || keepers.some((b) => !stands.includes(b.gate))) {
      for (const b of keepers) if (!want.includes(b)) { b.up = null; if (b.theirs) giveBack(b.id); else b.rig.root.visible = false; }
      const had = keepers.filter((b) => stands.includes(b.gate)), free = stands.filter((g) => !had.some((b) => want.includes(b) && b.gate === g)); // whoever was there already stays where it stood
      keepers = want; keepers.forEach((b) => { if (had.includes(b)) return; const [x, z, f] = b.gate = free.shift(); put(b, x, X.floorBelow(x, 2, z, 4)?.point.y ?? 0, z, f); b.out = f; b.eats = false; b.act.a = null; b.s.act = null; b.up = keep; if (!b.theirs) hold(b, false); });
    }
    for (const b of keepers) if (!b.theirs) tell(b);
  }
  function dismiss() { for (const b of keepers) { b.up = null; if (b.theirs) giveBack(b.id); else if (state() !== 'rung') b.rig.root.visible = false; } keepers = []; for (const id of [...lent.keys()]) giveBack(id); }
  function keep(b) { // looking out, then at her when she comes by
    const dx = P.pos.x - b.pos.x, dz = P.pos.z - b.pos.z, d = Math.hypot(dx, dz), rel = Math.atan2(Math.sin(Math.atan2(dx, dz) - b.face), Math.cos(Math.atan2(dx, dz) - b.face));
    const at_ = b.gate[3], u = (b.t + b.h % 7) % 9;
    if (at_ === 'hill' && d > 3) { b.s.look = 0; b.act.a = u < 2.2 && d < 16 ? 'point' : null; return; }
    if (at_ === 'bell' && d > 4) { b.s.look = u < 3 ? Math.max(-1.3, Math.min(1.3, rel)) : 0; b.act.a = u < 1.8 && d < 40 ? 'wave' : null; return; } // up at the bell, and over at her, and up at the bell
    b.s.look = d < 6 ? Math.max(-1.3, Math.min(1.3, rel)) : Math.sin(b.t * 0.5 + b.h) * 0.5; b.act.a = d < 5 && u < 1.6 ? 'wave' : null;
  }
  // ---- what's alight. Nobeast says twice where he is, or where she's to go: it's the brightest thing in the dark. While he holds the
  // hill it's his fires, over the wall from anywhere in the yard; when he's beaten they're out, and there are lamps to the bell.
  let blaze = null, lamps = null;
  const GLOW = (() => { const c = document.createElement('canvas'); c.width = c.height = 32; const g = c.getContext('2d'), r = g.createRadialGradient(16, 16, 0, 16, 16, 16); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.35, 'rgba(255,255,255,0.4)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 32, 32); const t = new THREE.CanvasTexture(c); t.magFilter = THREE.NearestFilter; return t; })();
  const glows = (n, hex) => { const m = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: GLOW, color: hex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }), n); m.frustumCulled = false; m.renderOrder = 3; return m; };
  function pyres() {
    const B = new Builder(), g = new THREE.Group(), at_ = PYRES.map(([x, z, k]) => { const y = lib.height(x, z); for (let i = 0; i < 6; i++) for (const s of [-1, 1]) { const a = i % 2 ? 1.57 : 0, h = 0.16 + i * 0.3, w = (1.1 - i * 0.09) * k; B.limb(mats.wood, V(x + Math.cos(a) * w - Math.sin(a) * s * w * 0.7, y + h, z + Math.sin(a) * w + Math.cos(a) * s * w * 0.7), V(x - Math.cos(a) * w - Math.sin(a) * s * w * 0.7, y + h, z - Math.sin(a) * w + Math.cos(a) * s * w * 0.7), 0.16, 0.14, C(0x2a1a12), { n: 5 }); } return [x, y + 1.3, z, k]; });
    for (const m of B.meshes()) g.add(m); const flame = new THREE.InstancedMesh(new THREE.ConeGeometry(0.62, 1, 5).translate(0, 0.5, 0), new THREE.MeshBasicMaterial({ fog: false }), at_.length * 5); flame.frustumCulled = false; for (let i = 0; i < flame.count; i++) flame.setColorAt(i, C([0xffe27a, 0xff9a2a, 0xffb040, 0xff7a1c, 0xffc850][i % 5])); const halo = glows(at_.length * 2, 0xff8a30);
    g.add(flame, halo); layer.add(g); return { g, at: at_, flame, halo };
  }
  function lampposts() {
    const B = new Builder(), wood = mats.wood, at_ = LAMPS.map(([x, z], i) => { const y = lib.height(x, z), a = Math.atan2(F.x - x, F.z - z), u = V(x + Math.sin(a) * 0.5, y + 2.05, z + Math.cos(a) * 0.5); B.stem(wood, x, y - 0.2, z, 0.085, 0.06, 2.45, C(0x7a5c38), { n: 5, solid: false }); B.limb(wood, V(x, y + 2.15, z), u, 0.045, 0.04, C(0x7a5c38), { n: 4 }); return u; }); // the arm of each is towards her
    for (const s of [-1, 1]) at_.push(V(F.x + s * 3.0, F.y + BEAM - 0.55, F.z)); const g = new THREE.Group(); for (const m of B.meshes()) g.add(m); const W = new Builder(); for (const u of at_) W.lump(WICK, u.x, u.y - 0.2, u.z, 0.13, 0.18, 0.13, C(0xffd070), { n: 6, rings: 1, jitter: 0, dark: 0.75, light: 1 }); g.add(new THREE.Mesh(W.meshes()[0].geometry, WICK));
    const halo = glows(at_.length + 1, 0xffb050); for (let i = 0; i <= at_.length; i++) halo.setColorAt(i, C(i < at_.length ? 0xd0d0d0 : 0x888888)); /* the last is hers, and fainter */ g.add(halo); layer.add(g); return { g, at: at_, halo };
  }
  function alight() {
    const near = G.at() === LIBRARY || siege, his = siege && near, hers = state() === 'cast' && !casting && !siege && beaten('tally') || play?.id === 'bell'; if (his && !blaze) blaze = pyres(); if (hers && !lamps) lamps = lampposts();
    if (blaze) blaze.g.visible = his; if (lamps) lamps.g.visible = hers; const t = X.time; q1.copy(camera.quaternion);
    if (his) { blaze.at.forEach(([x, y, z, k], i) => { for (let f = 0; f < 5; f++) { const a = f * 1.26 + i, r = f ? 0.5 * k : 0, h = (f ? 2.1 : 3.6) * k * (0.8 + 0.2 * Math.sin(t * (9 + f * 2.3) + i * 2 + f) + 0.1 * Math.sin(t * 17 + f)); m1.makeScale(k * (f ? 0.8 : 1.15), h, k * (f ? 0.8 : 1.15)).setPosition(x + Math.cos(a) * r, y - 0.5, z + Math.sin(a) * r); blaze.flame.setMatrixAt(i * 5 + f, m1); } const far = Math.hypot(x - camera.position.x, z - camera.position.z); for (const j of [0, 1]) { const w = Math.min(j ? 26 : 9, far * (j ? 0.25 : 0.16)) * k * (1 + 0.05 * Math.sin(t * 7 + i * 2 + j)); blaze.halo.setMatrixAt(i * 2 + j, m1.compose(v2.set(x, y + 1.6 * k + j * 1.5, z), q1, v3.set(w, w, 1))); } }); blaze.flame.instanceMatrix.needsUpdate = blaze.halo.instanceMatrix.needsUpdate = true; }
    if (hers) { lamps.halo.material.opacity = 0.25 + 0.75 * (X.sky.night ?? 1); lamps.at.forEach((u, i) => { const w = Math.min(2.4, 0.4 + 0.11 * u.distanceTo(camera.position)) * (1 + 0.05 * Math.sin(t * 5 + i * 1.7)); /* no wider than it looks, from close by */ lamps.halo.setMatrixAt(i, m1.compose(v2.set(u.x, u.y - 0.1, u.z), q1, v3.set(w, w, 1))); }); const w = Math.min(8.5, 0.3 * v2.set(F.x, F.y + HANG + 1, F.z).distanceTo(camera.position)); lamps.halo.setMatrixAt(lamps.at.length, m1.compose(v2, q1, v3.set(w, w, 1))); lamps.halo.instanceMatrix.needsUpdate = true; }
  }
  /** Somewhere near (x, z) that would hold one of them: floor under it, and all round it, at the height of the ground there. */
  function firm(x, z) {
    const y = Math.max(0, lib.height(x, z)); // (the ash bridge's far end is over the Holloway, so the land's own height there is the road under it)
    for (let r = 0; r <= 6; r += 0.75) for (let k = 0; k < (r ? 10 : 1); k++) {
      const u = x + Math.sin(k * 0.628) * r, w = z + Math.cos(k * 0.628) * r, f = X.floorBelow(u, y + 1.4, w, 2.6); if (!f || Math.abs(f.face.normal.y) < 0.8) continue;
      if ([[0.9, 0], [-0.9, 0], [0, 0.9], [0, -0.9]].every(([a, b]) => { const q = X.floorBelow(u + a, f.point.y + 0.8, w + b, 1.5); return q && Math.abs(q.point.y - f.point.y) < 0.6; })) return f.point.clone();
    }
    return null;
  }
  const gone = () => body.flag('siege/gone') || [];
  function posts() { // each comes out when she's near enough for it to matter, and stays out
    if (!siege || !X.sys.combat) return;
    for (const p of POSTS) {
      if (p.out) { for (const f of X.sys.combat.foes) if (f.group === p.id && f.alive && f.state === 'idle') { f.wx = f.home.x; f.wz = f.home.z; f.turnT = 1; f.face += Math.atan2(Math.sin(f.homeFace - f.face), Math.cos(f.homeFace - f.face)) * 0.1; } continue; } // they've been stood here, and here's where they stand
      if (Math.hypot(P.pos.x - p.who[0][1], P.pos.z - p.who[0][2]) > 58) continue; p.out = true;
      p.who.forEach(([kind, x, z, face], i) => { const id = `${p.id}${i}`, at_ = !gone().includes(id) && firm(x, z); if (at_) X.sys.combat.spawn(kind, at_, { id, place: p.place, group: p.id, face }); });
      return;
    }
  }
  // A post she has beaten stays beaten (combat.js, siege/down). When she has slept, whoever was lying there has been fetched away, and there's
  // a pike left in the ground and a pot on it.
  bus.on('rest', () => { if (!siege) return; const g = new Set(gone()); for (const f of [...X.sys.combat.foes]) if (f.group?.startsWith('siege/') && !f.alive) { g.add(f.id); f.remove(); } for (const id of Object.keys(body.flag('siege/down') || {})) g.add(id); if (g.size > gone().length) body.flag('siege/gone', [...g]); });
  let pikes = null;
  function leavings() { // (to one side of the way)
    const g = gone(), on = state() === 'cast' ? POSTS.filter((p) => p.who.every((_, i) => g.includes(`${p.id}${i}`))) : []; if (!on.length && !pikes) return;
    if (!pikes) { pikes = new Map(); for (const p of POSTS) { const m = small((B, c) => { B.limb(c, V(0, -0.3, 0), V(0.5, 2.05, 0.1), 0.032, 0.028, C(0x8a6a44), { n: 5 }); B.limb(c, V(0.5, 2.05, 0.1), V(0.585, 2.42, 0.117), 0.06, 0.004, C(0xaeb4b8), { n: 4 }); B.stem(c, 0.2, 0.62, 0.3, 0.17, 0.24, 0.24, C(0x55585e), { n: 9, solid: false, cap: C(0x26282c) }); B.limb(c, V(0.44, 1.86, 0.09), V(0.2, 0.87, 0.3), 0.012, 0.012, C(0xb8a070), { n: 3 }); }); m.visible = false; layer.add(m); pikes.set(p, m); } }
    for (const [p, m] of pikes) { const up = on.includes(p); if (up && !m.visible) { const [, x, z, f] = p.who[0], q = firm(x + Math.cos(f) * 2.4, z - Math.sin(f) * 2.4); if (q) { m.position.copy(q); m.rotation.y = p.who[0][3]; } else continue; } m.visible = up; }
  }

  // ================================================================ scenes
  let play = null, dark = 0, after = null, wait = 0;
  const eye = V(0, 0, 0), at = V(0, 0, 0), S = { heave: 0 };
  /** Run one. { id, len, shots, steps, start(), step(t, dt), end() } */
  function begin(sc) {
    play = { t: 0, i: 0, ...sc }; asked = 0; hush(); bare(true); X.lock = null; dark = sc.cut ? 0 : 1; // cut: straight to it, and straight back, and one press is enough
    still(sc.kind || 'sit', sc.stand); play.start?.(); X.view = view;
  }
  /** Everybeast out of the way of a scene. One that's walking with her finishes what it's saying first, or its words would stand under the whole of it. */
  function hush() { if (!X.crews.asleep && !X.sys.companions?.line?.()) X.crews.asleep = true; }
  /** Nothing on the glass in a scene but its own words, and nobeast near her chattering: her life, her lessons and a phone's buttons can wait. A tap anywhere is a press. */
  const GLASS = ['hers', 'place', 'marks', 'teach', 'touch', 'tc-map', 'tc-satchel'].map((id) => document.getElementById(id)).filter(Boolean);
  function bare(on) {
    X.hushed = on; for (const e of GLASS) e.style.visibility = on ? 'hidden' : '';
    const foot = document.getElementById('foot'), wide = on && input.mode === 'touch'; // with no thumbs to keep clear of, what's said can stand in the middle
    if (foot) Object.assign(foot.style, { left: wide ? '8vw' : '', right: wide ? '8vw' : '', bottom: wide ? 'max(9vh, 34px)' : '', justifyItems: wide ? 'center' : '', textAlign: wide ? 'center' : '' });
  }
  function still(kind, p) { if (p) X.stand(v1.set(p[0], p[1], p[2])); if (p) P.face = p[3]; X.ride({ kind, pts: [[P.pos.clone().setY(P.pos.y + 1e-3), 0]] }); }
  const pose = (kind) => { if (P.path) P.path.kind = kind; };
  /** Out of it. What had to happen and hasn't yet happens now, in its order. */
  function finish(skipped) {
    const sc = play; if (!sc) return;
    for (; sc.i < sc.steps.length; sc.i++) if (sc.steps[sc.i][2]) sc.steps[sc.i][1](true);
    play = null; X.view = null; zoom(FOV); if (skipped && !sc.cut) dark = 1;
    sc.end?.(skipped);
    if (!play) { X.crews.asleep = false; bare(false); table(); X.sky.show?.(null); if (P.mode === 'rope') X.stand(P.pos.clone()); settle(sc.seen, sc.yaw); }
  }
  /** The ordinary camera, put behind her at once, so it's there when the dark lifts; or, with the hearth behind her, on the side the last of it was `seen` from. */
  function settle(seen, yaw) { const h = (cam.pitch = stool ? 0.5 : 0.32); cam.yaw = yaw !== undefined ? yaw : stool ? P.face + 0.75 : seen ? Math.atan2(seen[0] - P.pos.x, seen[1] - P.pos.z) : P.face + Math.PI; /* on her stool, over the table from her: her face, him beside her, and the folk on their cloths behind */ cam.lookT = 0; cam.pos?.set(P.pos.x + Math.sin(cam.yaw) * Math.cos(h) * cam.dist, P.pos.y + 1 + Math.sin(h) * cam.dist, P.pos.z + Math.cos(cam.yaw) * Math.cos(h) * cam.dist); }
  const PRESS = ['act', 'strike', 'heavy', 'roll', 'ok', 'back', 'menu', 'sip', 'item', 'map', 'lock'];
  let asked = 0; const pressed = () => PRESS.some((k) => input.hit[k]) || (input.mode === 'touch' && input.any);
  function run(dt) {
    const sc = play, was = sc.t; sc.t += dt; hush();
    if (sc.cut && was > 0.25 && pressed()) { input.hit = {}; if (sc.pass) sc.pass(); else finish(true); return; }
    asked -= dt; if (!sc.cut && was > 1 && pressed()) { input.hit = {}; if (asked > 0) { asked = 0; finish(true); return; } asked = 3; } // a stray tap isn't enough: it takes two
    input.hit = {}; // what she presses in a scene is for the scene
    while (play === sc && sc.i < sc.steps.length && sc.steps[sc.i][0] <= sc.t) sc.steps[sc.i++][1](false);
    if (play !== sc) return;
    sc.step?.(sc.t, dt); if (play !== sc) return;
    if (sc.len && sc.t >= sc.len) finish(false);
  }
  // The lens. Held upright, a phone sees less to either side, so it stands further back along the same line, as far as
  // there's room for.
  const calm = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)'); // each shot is held, then, and the cuts are all that's left
  const FOV = camera.fov, zoom = (f) => { if (camera.fov === f) return; camera.fov = f; camera.updateProjectionMatrix(); }; // (a long glass, for what's across the yard)
  function view() {
    const sc = play; if (!sc) return; let s = sc.shots[0]; for (const q of sc.shots) if (q.t0 <= sc.t) s = q; zoom((camera.aspect < 1.25 && s.high) || s.fov || FOV);
    const k = calm?.matches ? 0.5 : sm((sc.t - s.t0) / (s.t1 - s.t0)), e = s.to ? s.to : s.eye, l = s.on || s.at;
    if (s.fn) s.fn(calm?.matches ? (s.t1 - s.t0) * 0.6 : sc.t - s.t0, eye, at); else { eye.set(...s.eye).lerp(v1.set(...e), k); at.set(...s.at).lerp(v1.set(...l), k); }
    const thin = Math.max(0, 1.25 - camera.aspect), tall = thin * (s.back ?? 0.75); if (thin && s.pan) { const x = (s.pan[0] + (s.pan[1] - s.pan[0]) * k) * Math.min(1, thin * 1.3); eye.x += x; at.x += x * 1.4; } /* pan: or along them, if there's no room to stand back */ if (thin && s.up) at.lerp(v3.set(...s.up), Math.min(1, thin * 1.6)); // up: what to look at then, if it's only room for one thing
    if (tall) { v2.subVectors(eye, at); const L = v2.length(), full = L * (1 + tall); v2.multiplyScalar(1 + tall).add(at); if (!s.open) { v3.copy(at).lerp(eye, 0.2); const room = X.clearTo(v3, v2); if (room < v3.distanceTo(v2) - 0.01) v2.lerp(v3, 0).copy(v3).lerp(v2, 1); if (room < full * 0.98) { v2.subVectors(eye, at).normalize().multiplyScalar(Math.max(L, L * 0.2 + room - 0.4)).add(at); } } eye.copy(v2); }
    camera.position.copy(eye); if (X.shake > 0 && body.s.settings.shake) { camera.position.x += Math.sin(X.time * 71) * X.shake * 0.3; camera.position.y += Math.sin(X.time * 83) * X.shake * 0.3; } camera.lookAt(at);
  }
  const shot = (t0, t1, eye_, at_, to, on, o = {}) => ({ t0, t1, eye: eye_, at: at_, to, on, ...o });

  // ---------------------------------------------------------------- casting her
  // The pieces go off their stones into the pot, the pot is poured into the clay, the clay comes off. Sound's cue for it
  // (sound.js, cast) is the pour, and her first note 3.4 seconds in.
  const POT = V(F.x, F.y + 3.15, F.z - 2.45), MOULD = V(F.x, F.y + 2.62, F.z), POUR = 4.6;
  let works = null;
  function forge() {
    if (works) return works;
    const B = new Builder(), stone = mats.stone, cloth = mats.cloth || mats.stone, W = (works = { g: new THREE.Group() });
    for (let k = 0; k < 4; k++) B.box(stone, POT.x + (k % 2 - 0.5) * 0.06, F.y + k * 0.58, POT.z, 1.5 - k * 0.1, 0.58, 1.3 - k * 0.08, C(k % 2 ? 0xa8a490 : 0x98947f), { solid: false, ry: (k % 2 - 0.5) * 0.08 });
    for (let k = 0; k < 9; k++) { const a = (k / 9) * TAU; B.limb(mats.wood, V(POT.x + Math.cos(a) * 0.62, POT.y - 0.8, POT.z + Math.sin(a) * 0.55), V(POT.x + Math.cos(a + 1) * 0.16, POT.y - 0.42, POT.z + Math.sin(a + 1) * 0.16), 0.08, 0.06, C(0x3a2618), { n: 4 }); }
    for (const m of B.meshes()) W.g.add(m);
    const clay = new Builder(); clay.stem(cloth, 0, 0, 0, 1.0, 0.94, 0.16, C(0x7a5a3c), { n: 11, solid: false }); clay.stem(cloth, 0, 0.14, 0, 0.98, 0.7, 0.5, C(0xa07850), { n: 11, solid: false }); clay.stem(cloth, 0, 0.62, 0, 0.72, 0.5, 0.36, C(0x9a7048), { n: 11, solid: false, cap: C(0x6a4a30) }); for (const y of [0.3, 0.66]) clay.stem(cloth, 0, y, 0, 0.92 - y * 0.27, 0.9 - y * 0.27, 0.035, C(0x3a2a1c), { n: 11, solid: false }); /* clay on her, and two iron bands to hold it */ W.mould = new THREE.Mesh(clay.meshes()[0].geometry, cloth); W.mould.position.set(F.x, F.y, F.z); W.mould.scale.set(1.62, 2.7, 1.62); W.g.add(W.mould);
    const pot = new Builder(); pot.stem(cloth, 0, -0.42, 0, 0.34, 0.52, 0.62, C(0x4a4038), { n: 9, solid: false }); W.pot = new THREE.Group(); W.pot.add(new THREE.Mesh(pot.meshes()[0].geometry, cloth)); W.pot.position.copy(POT); W.g.add(W.pot);
    const glow = (hex, o = {}) => new THREE.MeshBasicMaterial({ color: hex, ...o }), disc = new THREE.CircleGeometry(0.47, 12).rotateX(-Math.PI / 2);
    W.melt = new THREE.Mesh(disc, glow(0xff9a30)); W.melt.position.y = 0.12; W.pot.add(W.melt);
    W.flame = [0, 1, 2, 3, 4].map((k) => { const m = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.8, 4), glow(k % 2 ? 0xffc040 : 0xff7a1c)); m.position.set(POT.x + Math.cos(k * 1.26) * 0.42, POT.y - 0.45, POT.z + Math.sin(k * 1.26) * 0.4); W.g.add(m); return m; });
    W.run = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.1, 1, 6), glow(0xffd060)); W.run.visible = false; W.g.add(W.run);
    const shells = [[1.5, 0.12, 0.85, 1.5], [1.24, 0.95, 0.75, 1.1], [0.98, 1.65, 0.6, 1.25]].map(([r, y, h, arc]) => { // bits of the mould, as it was: curved, thick, broken off crooked, and black inside where she was poured
      const c = new Builder(), at = (r_, y_, a) => V(Math.sin(a) * r_, y_ - h / 2, Math.cos(a) * r_ - r * 0.93), n = 4, top = (i) => h * (0.78 + 0.22 * noise(i * 3 + r, 5)), low = (i) => h * 0.16 * noise(i * 5 + r, 2), OUT = C(0xb08058), IN = C(0x3a2a20), EDGE = C(0xc89868);
      for (let i = 0; i < n; i++) { const a = (i / n - 0.5) * arc, b = ((i + 1) / n - 0.5) * arc, q = r * 0.84; c.quad(cloth, at(r, low(i), a), at(r, low(i + 1), b), at(r * 0.92, top(i + 1), b), at(r * 0.92, top(i), a), OUT, false); c.quad(cloth, at(q, low(i + 1), b), at(q, low(i), a), at(q * 0.92, top(i), a), at(q * 0.92, top(i + 1), b), IN, false); c.quad(cloth, at(r * 0.92, top(i), a), at(r * 0.92, top(i + 1), b), at(q * 0.92, top(i + 1), b), at(q * 0.92, top(i), a), EDGE, false); c.quad(cloth, at(r, low(i + 1), b), at(r, low(i), a), at(q, low(i), a), at(q, low(i + 1), b), EDGE, false); }
      for (const [i, e] of [[0, -1], [n, 1]]) { const a = (i / n - 0.5) * arc, q = r * 0.84, L = [at(r, low(i), a), at(q, low(i), a), at(q * 0.92, top(i), a), at(r * 0.92, top(i), a)]; if (e > 0) L.reverse(); c.quad(cloth, ...L, EDGE, false); }
      return { geo: c.meshes()[0].geometry, y: y + h / 2 }; });
    W.shards = Array.from({ length: 9 }, (_, k) => { const s = shells[k % 3], m = new THREE.Mesh(s.geo, cloth); m.visible = false; W.g.add(m); m.userData = { a: (k / 9) * TAU + 0.3, y: s.y + 0.5, over: k % 2 ? 1 : -1 }; return m; });
    W.light = new THREE.PointLight(0xff9a40, 0, 16, 1.4); W.light.position.set(POT.x, POT.y + 0.6, POT.z + 0.9); W.g.add(W.light);
    W.g.visible = false; layer.add(W.g); return W;
  }
  let casting = false; // from the asking to Delve's last word, she isn't hanging there yet
  const mayCast = () => state() === 'n8' && G.may({ machine: BELL, transition: 'cast', params: { who: PAGE } }).fired;
  const delve = () => G.one('npc/delve', 'name') || 'Old Delve';
  /** Something he says from in here: with his face in the picture, as main.js would have it if it were people.js that had him speak. */
  let close = null;
  async function hesays(w) {
    const b = X.sys.people?.cast?.find((o) => o.id === 'npc/delve'), s = b?.rig?.root.visible && !X.view ? X.shot?.({ rig: b.rig, pos: b.rig.root.position }) : null, held = () => { camera.position.copy(s.eye); camera.lookAt(s.look); };
    if (s && s.bad < 2) { X.view = held; held(); seeUpdate(camera, s.look, false); close = 'says'; } await ui.say(delve(), [w]); close = null; if (X.view === held) X.view = null;
  }
  async function cast() {
    if (play || casting || !mayCast()) return false;
    casting = true; X.sys.combat?.act?.(null); if (knell) { lays(() => foundry(false)); return true; } // he has the last of her in his paws
    await hesays(WORDS.all[0]); foundry(false); return true;
  }
  /** done: the world has cast her already (Delve does it himself if she hands him the last piece and hears him out). */
  function foundry(done) {
    const W = forge(), D = borrow('npc/delve'); let clapT = -9;
    const strike = () => { if (state() === 'n8') { if (fire(BELL, 'cast', { who: PAGE })) bus.emit('cast'); } else X.sys.sound?.cue?.('cast'); };
    begin({
      id: 'cast', len: 13.2, kind: 'wave', stand: [F.x - 4.4, F.y, F.z + 3.4, 2.2],
      shots: [
        shot(0, 4.2, [19.2, 2.7, 22.6], [25, 1.9, 11], [20.4, 2.5, 20.4], [25, 2.1, 10.6]),
        shot(4.2, 7.6, [28.6, 3.6, 16.6], [24.9, 2.75, 10.6], [28, 3.2, 16.2], [24.9, 2.4, 11.2]),
        shot(7.6, 13.4, [21.2, 1.0, 17.8], [25, 2.5, 12], [20.2, 1.5, 19.6], [25, 2.7, 12]),
      ],
      start() {
        casting = true; lay(); W.g.visible = true; W.mould.visible = true; W.mould.scale.set(1.62, 2.7, 1.62); W.pot.rotation.x = 0; W.melt.scale.setScalar(0.3); W.run.visible = false; for (const s of W.shards) s.visible = false; mercy.visible = false;
        stones.forEach((m) => { m.visible = true; m.position.copy(m.userData.home); m.rotation.set(0, m.userData.turn, 0); }); if (D) { put(D, F.x + 2.1, F.y, F.z - 2.3, -1.3); D.act.a = 'stir'; D.up = null; }
      },
      steps: [
        ...stones.map((_, k) => [1.0 + k * 0.36 + 0.7, () => { X.sys.combat?.fx?.burst?.(POT, 8, 0xffb040, { up: 2, speed: 2.6, size: 0.07, g: 7, life: 0.6 }); W.melt.scale.setScalar(0.4 + k * 0.085); X.sys.sound?.cue?.('armor'); }]),
        [POUR, () => { if (!done) strike(); else X.sys.sound?.cue?.('cast'); }, !done],
        [POUR + 3.4, () => { // the clay comes off her
          W.mould.visible = false; mercy.visible = true; pull(0.5); clapT = 0; X.shake = 0.3; W.shards.forEach((s) => { s.visible = true; });
          X.sys.combat?.fx?.burst?.(v1.set(F.x, F.y + 3, F.z), 40, 0xecd17c, { up: 2, speed: 6, size: 0.12, g: 5, life: 1.2 }); pose('wave'); if (D) D.act.a = 'wave'; }],
      ],
      step(t, dt) {
        stones.forEach((m, k) => { const u = Math.min(1, Math.max(0, (t - 1.0 - k * 0.36) / 0.7)); m.visible = u < 1; if (u > 0) { m.position.lerpVectors(m.userData.home, POT, sm(u)); m.position.y += Math.sin(u * Math.PI) * 1.5; m.rotation.x = u * 3; m.rotation.z = u * 2 * (k % 2 ? 1 : -1); } });
        const roar = sm((t - 1) / 3), pour = sm((t - POUR + 0.35) / 0.5) * (1 - sm((t - POUR - 2.6) / 0.5)), hot = clapT >= 0 ? Math.exp(-clapT * 0.75) : 1;
        W.flame.forEach((m, k) => { const h = (0.5 + roar * 0.9) * (0.8 + 0.3 * Math.sin(t * (11 + k * 3) + k)) * (t > POUR + 3 ? Math.max(0.35, 1 - (t - POUR - 3)) : 1); m.scale.set(1, h, 1); m.position.y = POT.y - 0.75 + 0.4 * h; });
        W.pot.rotation.x = pour * 1.05; W.pot.position.set(POT.x, POT.y + pour * 0.28, POT.z + pour * 0.75); W.melt.visible = t < POUR + 2.4;
        W.run.visible = pour > 0.55; if (W.run.visible) { v1.set(POT.x, POT.y + 0.12, POT.z + 1.35); v2.set(MOULD.x, MOULD.y - 0.1, MOULD.z - 0.15); W.run.position.copy(v1).lerp(v2, 0.5); W.run.scale.set(1 + 0.2 * Math.sin(t * 30), v1.distanceTo(v2), 1); W.run.quaternion.setFromUnitVectors(UP, v3.subVectors(v1, v2).normalize()); if (Math.random() < dt * 30) X.sys.combat?.fx?.burst?.(MOULD, 2, 0xffc050, { up: 2.4, speed: 2, size: 0.05, g: 8, life: 0.5 }); if (Math.random() < dt * 14) X.sys.combat?.fx?.burst?.(MOULD, 1, 0xd8d0c4, { up: 3, speed: 1, size: 0.22, g: -1.5, life: 1.1 }); }
        W.light.intensity = (3 + roar * 7 + pour * 12) * (0.9 + 0.1 * Math.sin(t * 23)) * (clapT >= 0 ? 0.08 + 0.4 * hot : 1);
        if (clapT >= 0) { clapT += dt; bronze.emissive.setRGB(0.014 + 0.72 * hot, 0.008 + 0.2 * hot, 0.003 + 0.02 * hot);
          W.shards.forEach((s) => { const u = s.userData, d = 1.3 + clapT * 3.2 * Math.max(0.2, 1 - clapT * 0.5), y = u.y + 1.4 * clapT - 5 * clapT * clapT; s.position.set(F.x + Math.sin(u.a) * d, F.y + Math.max(0.16, y), F.z + Math.cos(u.a) * d); if (y > 0.16) u.fell = clapT; const f = Math.min(1, (u.fell || 0) * 1.35); s.rotation.set(u.over * 1.5 * f, u.a, 0, 'YXZ'); }); } // out from her on every side, and over, each on to its back or its face
        else bronze.emissive.setHex(0x201608);
        if (D && clapT > 2.2) D.act.a = null;
      },
      end(skipped) {
        bronze.emissive.setHex(0x201608); W.g.visible = false; giveBack('npc/delve'); casting = false; for (const m of stones) m.visible = false; hang();
        wait = skipped ? 0.5 : 0.1; after = () => { besiege(); if (!done) hesays(WORDS.there[0]).then(() => { wait = 1.6; after = () => { const w = says(); if (w) X.murmur?.({ ...w, r: 40 }); }; }); }; // and the rest of it to her back
      },
    });
  }
  /** What he has to say about it, while she's cast and hasn't been rung: over his head, once each. people.js has him say the second to her face, if she asks first. */
  function says() {
    if (state() !== 'cast') return null; const it = { who: 'npc/delve', r: 9, rank: 4, once: true, up: 1.5 }, sends = (to, w) => X.sys.people?.sends?.('npc/delve', to, w[0]);
    if (!beaten('tally')) return { ...it, id: 'delve/hill', text: WORDS.hill[0] }; // (it's Rue who sends her up it)
    return mayRing() && G.at(LEDGER) === LIBRARY && !body.flag('said/delve/ring') ? { ...it, id: 'delve/ring', text: WORDS.ringNow[0], heard: () => { body.flag('said/delve/ring', 1); sends('ring', WORDS.ringNow); } } : null;
  }
  /** What's to be done before she's rung, while the fox's book isn't on the shelf: he says so each time she comes up to the bell, and there's nothing there to press till it is. */
  const first_ = () => (state() !== 'cast' || !beaten('tally') ? null : G.holds(LEDGER) ? WORDS.shelf : G.at(LEDGER) !== LIBRARY ? WORDS.left : null);
  let told = false, minds = null; // minds: him, round from his anvil to say it, and what he's looking at is the book she has under her arm
  function atHer(dt) {
    if (minds) { minds.t += dt; if (minds.t > 4.2 || play || G.at() !== LIBRARY) { minds = null; giveBack('npc/delve'); } }
    const w_ = X.sys.people?.where?.('npc/delve'), d = Math.min(Math.hypot(P.pos.x - F.x, P.pos.z - F.z), w_ ? Math.hypot(P.pos.x - w_.x, P.pos.z - w_.z) + 2 : 99); if (d > 11) told = false; else if (d < 7 && !told && !play && !casting && G.at() === LIBRARY && !ui.modal) { const w = first_(); told = !w || X.sys.people?.spent?.('delve', w === WORDS.shelf ? 'shelf' : 'left') || X.murmur?.({ id: `delve/no/${w === WORDS.shelf}`, who: 'npc/delve', text: w[0], r: 40, up: 1.5, over: true, heard: () => X.sys.people?.sends?.('npc/delve', w === WORDS.shelf ? 'ledger' : 'left', w[0]) }) !== false; if (w && told && !minds) { const b = borrow('npc/delve'), book = w === WORDS.shelf; if (b) { minds = { t: 0 }; b.act.a = null; b.up = (_, dt_) => { const f = Math.atan2(P.pos.x - b.pos.x, P.pos.z - b.pos.z); b.face += Math.atan2(Math.sin(f - b.face), Math.cos(f - b.face)) * Math.min(1, dt_ * 6); }; b.over = (j) => { const k = sm(minds ? minds.t / 0.5 : 0); if (j.head) j.head.rotation.x += (book ? 0.42 : 0) * k; }; } } } }
  // Till the supper she hangs in the frame on the grass, where she was cast. The morning after it she's up in the tower (library.js has the beam up there, and
  // the long rope that comes down to where hers did), and nobeast says a word about it. Up there she's drawn larger, to be read from the fields.
  let loft = null; const LOW = V(F.x, F.y + BEAM - 1.8, F.z), bellAt = () => (loft ? loft.at : LOW), DUSK = C(0x6a4412);
  function hang() { // Mercy, and what's home of her, as the world has it
    const st = state(), whole = st === 'cast' || st === 'rung'; mercy.visible = whole && !casting; if (casting) return;
    const top = (st === 'rung' && since() >= 1 && lib.tower?.bell) || null; if (top !== loft) { loft = top; mercy.rotation.order = 'YXZ'; mercy.position.copy(loft ? loft.at : v1.set(F.x, F.y + BEAM, F.z)); mercy.scale.setScalar(loft?.scale || 1); mercy.rotation.y = loft?.face || 0; bronze.emissive.setHex(0x201608); }
    const got = whole ? [] : subjects((s, p, v) => s.startsWith('piece/') && p === 'heldBy' && v.some((x) => x.node === 'npc/delve')).map(partOf);
    stones.forEach((m, k) => { if (knell?.k === k) return; /* he has it in his arms */ m.visible = got.includes(names[k]); m.position.copy(m.userData.home); m.rotation.set(0, m.userData.turn, 0); });
  }

  // ---------------------------------------------------------------- a piece goes in, and she sounds
  // The news of a homecoming, and nobeast says it. She used to have her feet the while, and a hedgehog's back in front of it from beginning to end
  // (12-26); so it's a cut, to a lens that's down by the stone. He has the piece in his paws, and sets it on its stone; he lifts his mallet, and there's a
  // breath; and as much of her as there is sounds, the once (sound.js, mercy). The pieces shiver and the dust comes off them; and the heads
  // come up, hers and whoever's by her, and then one across the yard, another each time. Not five seconds. A press has it done, but for the note. Then she's where she was, and he says how many.
  // The eighth he doesn't strike: he looks round at all of her.
  const COUNT = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven'], STRIKE = 1.15, DIES = (n) => 1.9 + n * 0.14, LIFT = 0.65, HEADS = LIFT + STRIKE + 0.75, ACROSS = HEADS + 1.05;
  // For each of the stones: the lens, what it looks at, and where he stands, so that there's the yard behind him and none of the frame's legs between.
  const SEEN = [
    [[22.4, 0.95, 9.0], [20.9, 0.6, 10.7], [20.25, 10.35]], [[25.5, 0.95, 8.8], [23.1, 0.62, 9.3], [22.3, 9.0]],
    [[28.6, 0.95, 8.8], [26.1, 0.62, 9.3], [25.3, 9.0]], [[30.6, 0.95, 9.9], [28.2, 0.62, 10.2], [27.7, 9.7]],
    [[30.6, 0.95, 13.3], [28.2, 0.62, 13.6], [27.9, 14.4]], [[28.6, 0.95, 15.3], [26.1, 0.62, 14.8], [25.3, 15.0]],
    [[25.5, 0.95, 15.3], [23.1, 0.62, 14.8], [22.3, 15.0]], [[22.7, 0.95, 14.8], [21.1, 0.62, 13.6], [20.45, 14.15]],
  ];
  const ROUND_HER = [21.3, F.y, 12.0, -Math.PI / 2 - 0.25], HER = [19.2, 11.4], PALS = [[16.4, 14.2], [16.8, 9.6], [14.6, 12.4]], toF = (x, z) => Math.atan2(F.x - x, F.z - z); // she's to one side to see it, and those with her behind her: their heads are the nearest that come up
  /** Who's across the yard to look up at it, the nth time: { rig, shot }, from between them and the bell, and to one side, where there's nothing in the way. */
  function afar(n) {
    const c = (X.sys.people?.cast || []).filter((b) => b.at && !b.lent && b.rig?.root.visible && b.id !== 'npc/delve' && b.kind !== 'wren' && Math.abs(b.at.pos.x) < 46 && Math.abs(b.at.pos.z) < 26 && b.at.pos.distanceTo(F) > 17);
    for (let i = 0; i < c.length; i++) { const b = c[(n - 1 + i) % c.length], p = b.rig.root.position, a = toF(p.x, p.z), u = b.rig.j.head?.getWorldPosition(V(0, 0, 0)), w = Math.atan2(Math.sin(a - b.rig.root.rotation.y), Math.cos(a - b.rig.root.rotation.y)); const back = Math.abs(w) > 1.9; if (!u || (back && b.id !== 'npc/rue')) continue; // (one with its back to her would have to turn right round. Rue does)
      for (const o of w > 0 ? [-0.45, -0.9, 0.45, 0] : [0.45, 0.9, -0.45, 0]) { /* (on the side its face is) */ const D = 1.9 + b.rig.height * 0.5, e = V(u.x + Math.sin(a + o) * D, Math.max(p.y + 0.4, u.y - 0.1), u.z + Math.cos(a + o) * D); if (X.clearTo(u, e) < D - 0.05 || !X.floorBelow(e.x, e.y, e.z, 3)) continue; return { rig: b.rig, turns: back ? { id: b.id, at: p.clone(), f: a - w, by: w - Math.sign(w) * 0.75 } : null, shot: shot(ACROSS, ACROSS + 1.5, e.toArray(), [u.x, u.y - 0.08, u.z], [e.x, e.y - 0.03, e.z], null, { fov: 44 }) }; } }
    return null;
  }
  let telling = null; // his count, that he has still to say
  const tells = (dt) => { const D = X.sys.people?.WORDS?.delve, w = (telling.n === 7 ? D?.last : D?.keepon)?.[1]; /* with one to go he stops at the count */ if (!w || (telling.t -= dt) < 0 || G.at() !== LIBRARY) { telling = null; return; } if (!ui.modal && X.murmur?.({ id: `delve/keepon/${telling.n}`, who: 'npc/delve', text: w.replace('{n}', COUNT[telling.n]), r: 40, up: 1.5, over: true })) telling = null; };
  let knell = null; // { n: how many she is now, k: which stone, b: him, t: since he bent to it }
  bus.on('fired', ({ f }) => { const n = f.machine === BELL && /^receive[1-8]$/.test(f.transition) ? Number(f.transition.slice(7)) : 0; if (!n || !ui.modal) return; /* (in the middle of a talk with him. By any other way it's only so) */ if (knell && !knell.b) { knell = null; hang(); } knell = { n, k: names.indexOf(partOf(f.params.piece)), b: null, t: -LIFT }; if (stones[knell.k]) stones[knell.k].visible = false; else knell = null; });
  /** then: what comes after it, if it isn't her feet and his count (the eighth: cast, above). */
  function lays(then) {
    const q = knell, b = q.b = G.at() === LIBRARY ? borrow('npc/delve') : null; if (!b) { knell = null; hang(); then?.(); return; }
    const m = stones[q.k], at_ = m.userData.home, [e, l, s] = SEEN[q.k], was = [P.pos.clone(), P.face], face = Math.atan2(at_.x - s[0], at_.z - s[1]), from = V(s[0] + Math.sin(face) * 0.62, F.y + 0.56, s[1] + Math.cos(face) * 0.62), pals = along().map((id) => X.sys.companions?.beside(id)).filter((c) => c?.rig && c.pos.distanceTo(P.pos) < 18).slice(0, PALS.length);
    const set = () => { m.visible = true; m.position.copy(at_); m.rotation.set(0, m.userData.turn, 0); X.sys.sound?.cue?.('thud', {}, at_); X.sys.combat?.fx?.burst?.(v1.copy(at_), 5, 0xcabf9a, { up: 0.5, speed: 1, size: 0.07, g: 2, life: 0.5 }); };
    const stand = (dt) => pals.forEach((c, i) => { const r = c.rig.root, [x, z] = PALS[i]; r.visible = true; r.position.set(x, F.y, z); r.rotation.y = toF(x, z); c.rig.pose(dt, { speed: 0, run: 0, act: null }); });
    const strike = () => {
      X.sys.sound?.cue?.('mercy', { n: q.n, struck: true }, at_); stand(0); prick(at_, Math.max(DIES(q.n) - 0.2, 2.6), true, 0.55); for (const o of ears) if (o.r === far?.rig.root) o.t = STRIKE + LIFT - ACROSS - 0.25; X.sys.moments?.sway?.(1); if (q.n > 3) X.sys.moments?.daws?.(q.n * 2 - 5);
      for (const o of stones) if (o.visible) for (const s of [-0.17, 0, 0.17]) X.sys.combat?.fx?.burst?.(v1.copy(o.position).add(v2.set(s, 0.14 + 0.06 * (s === 0), -s * 0.6)), 6, 0x8f8062, { up: 0.55, speed: 0.75, size: 0.034, g: 1.3, life: 1.2 });
    };
    const LAST = LIFT + 2.0, far = then ? null : afar(q.n); // and then, when it's the eighth, all of her
    let turner = null;
    begin({
      id: 'home', cut: true, kind: 'watch', stand: [HER[0], F.y, HER[1], toF(...HER)], yaw: cam.yaw, len: then ? 0 : ACROSS + (far ? 1.35 : 0.5),
      shots: [shot(0, HEADS, e, l, [e[0] + (l[0] - e[0]) * 0.1, e[1] - 0.04, e[2] + (l[2] - e[2]) * 0.1], l, { up: [at_.x * 0.45 + s[0] * 0.55, 0.72, at_.z * 0.45 + s[1] * 0.55], back: 0.9 }), then ? shot(LAST, LAST + 9, [17.9, 1.75, 9.4], [22.2, 0.15, 12.2], [18.2, 1.65, 9.6], [22.2, 0.15, 12.2]) /* (high in the picture: what he says stands under it) */ : shot(HEADS, HEADS + 1.8, [21.75, 0.86, 12.1], [5, 0.95, 13.6], [21.58, 0.86, 12.1], null, { fov: 32, high: 46, back: 0, up: [HER[0], 0.72, HER[1]] }) /* (this side of the ringer's rope, which swings) */, ...(far ? [far.shot] : [])],
      start() {
        X.crews.asleep = true; X.sys.sound?.quiet?.(26); if (far?.turns && (turner = borrow(far.turns.id))) put(turner, far.turns.at.x, far.turns.at.y, far.turns.at.z, far.turns.f); put(b, s[0], F.y, s[1], face); b.act.a = null; b.up = null; m.visible = true; m.position.copy(from); m.rotation.set(0, face, 0);
        b.over = (j) => { b.rig.show?.('hammer', q.t > 0.34 && !then); if (q.t < 0) { arms(j, -1.15, 0.12, -0.75, -1.15, -0.12, -0.75); if (j.head) j.head.rotation.x += 0.34; return; } // round it, and looking at it
          const down = sm(q.t / 0.3) * (1 - sm((q.t - 0.34) / 0.3)); if (then) { if (j.chest) j.chest.rotation.x += 0.62 * down; if (q.t < 0.6) arms(j, -1.15 + 0.9 * sm((q.t - 0.34) / 0.26), 0.12, -0.75, -1.15 + 0.9 * sm((q.t - 0.34) / 0.26), -0.12, -0.75); return; }
          const up = sm((q.t - 0.42) / 0.36), hit = sm((q.t - STRIKE + 0.1) / 0.1), rest = sm((q.t - STRIKE - 1.3) / 0.5); if (j.chest) j.chest.rotation.x += 0.62 * down - 0.14 * up * (1 - hit) + 0.34 * hit * (1 - rest);
          const r = -0.75 - 1.85 * up * (1 - hit) - 0.35 * hit * (1 - rest); arms(j, -1.15 + 0.5 * up, 0.12 + 0.1 * up, -0.5, up > 0 ? r : -1.15, -0.12, -0.45 - 0.5 * up * (1 - hit)); if (j.head && hit > 0) j.head.rotation.x += 0.22 * (1 - rest); }; // and he listens to it
      },
      steps: [[LIFT + 0.34, set, true], ...(then ? [[LAST, () => { const o = b.over; put(b, ...ROUND_HER); b.over = o; }], [LAST + 1.3, () => { ui.say(delve(), [WORDS.all[0]]).then(() => { if (play?.id === 'home') finish(false); }); }]] : [[LIFT + STRIKE, strike, true]])],
      pass: then ? () => { play.t = Math.max(play.t, LAST + 1.29); } : null,
      step(t, dt) {
        q.t = t - LIFT; stand(dt); if (turner) turner.face = far.turns.f + far.turns.by * sm((t - ACROSS + 0.3) / 0.75); if (then && t > LAST) { const w = sm((t - LAST - 0.75) / 0.4), f = Math.sin((t - LAST) * 2.6) * 0.9 * (1 - w) + Math.PI / 2; b.face = f + (ROUND_HER[3] + TAU - f) * w; } // round at the eight of them; and round to her
        const u = sm(q.t / 0.34), over_ = then ? -1 : q.t - STRIKE;
        if (q.t < 0.34) { m.position.lerpVectors(from, at_, u); m.position.y += Math.sin(u * Math.PI) * 0.12 + (q.t < 0 ? Math.sin(t * 5) * 0.012 : 0); const d = m.userData.turn - face; m.rotation.y = face + Math.atan2(Math.sin(d), Math.cos(d)) * u; return; }
        if (over_ < 0) return; const w = Math.exp(-over_ * 3.4 / DIES(q.n)); bronze.emissive.setHex(0x201608).lerp(GLINT, 0.8 * w * w);
        stones.forEach((o, k) => { if (!o.visible) return; const a = w * (k === q.k ? 0.07 : 0.045), e = over_ * 74 + k * 1.7; o.position.copy(o.userData.home); o.position.y += Math.abs(Math.sin(e)) * a * 0.35; o.rotation.set(Math.sin(e * 0.9) * a, o.userData.turn, Math.sin(e) * a); });
      },
      end() {
        knell = null; bronze.emissive.setHex(0x201608); if (then) { then(); return; }
        b.over = null; giveBack('npc/delve'); if (turner) giveBack(turner.id); hang(); X.stand(was[0]); P.face = was[1]; telling = { n: q.n, t: 5 };
      },
    });
  }
  // Every head in the yard, up and round to where a sound came from, over the top of whatever its owner's at: one after another, the near ones
  // first. all: false is a head here and a head there.
  const GLINT = C(0xb07a24), ears = [];
  function prick(from, secs, all = true, late = 0) {
    ears.length = 0; const add = (rig, h) => { const r = rig?.root, j = rig?.j?.head; if (!j || !r.visible || (!all && h % 3 === 1)) return; const d = Math.hypot(r.position.x - from.x, r.position.z - from.z); if (d < 62) ears.push({ r, j, from: from.clone(), t: -late - 0.12 - d / 90 - (h % 5) * 0.07, secs: secs * (all ? 1 : 0.8 + (h % 4) * 0.12), k: 0 }); };
    (X.sys.people?.cast || []).forEach((b, i) => { if (b.at && !b.lent) add(b.rig, i); }); let i = 1; for (const b of mine.values()) if (b.act.a !== 'sleep' && !b.path) add(b.rig, b.h); for (const b of lent.values()) if (b.id !== 'npc/delve') add(b.rig, b.h);
    for (const b of X.sys.companions?.all?.values() || []) add(b.rig, i++); for (const b of X.crews?.beasts?.values() || []) if (b.f?.g.visible) add(b.f.rig, i++); for (const c of X.sys.captains?.all?.values() || []) add(c.rest, i++);
  }
  function listens(dt) {
    for (let i = ears.length - 1; i >= 0; i--) { const e = ears[i]; e.t += dt; const on = e.t > 0 && e.t < e.secs; e.k += ((on ? 1 : 0) - e.k) * Math.min(1, dt * (on ? 9 : 3.5)); if (e.t > e.secs && e.k < 0.02) { ears.splice(i, 1); continue; } if (e.k < 0.01) continue;
      const p = e.r.position, a = Math.atan2(e.from.x - p.x, e.from.z - p.z) - e.r.rotation.y, lift_ = Math.min(0.8, 0.22 + Math.max(0, e.from.y - p.y - 1.2) / Math.max(4, Math.hypot(e.from.x - p.x, e.from.z - p.z))); e.j.rotation.y += (Math.max(-1.25, Math.min(1.25, Math.atan2(Math.sin(a), Math.cos(a)))) - e.j.rotation.y) * e.k; e.j.rotation.x += (-lift_ - e.j.rotation.x) * e.k; }
  }

  // ---------------------------------------------------------------- the ledger, on the shelf with the others
  // finds.js has the shelf, and the book on it once the world has. Close to: her paw takes it in between two of them, and
  // before it goes she turns a page of it, and it's strokes, all of it.
  let tome = null, bid = false; // bid: he's still to tell her to ring, when she's back by the rope
  function volume() {
    if (tome) return tome; const g = new THREE.Group(), leaf = (s, marks) => small((B, m) => { B.box(m, s * 0.17, 0, 0, 0.33, 0.03, 0.46, C(0xf4ead0), { solid: false, bottom: true }); if (marks) for (let r = 0; r < 4; r++) for (let q = 0; q < 2; q++) { const x = s * 0.17 + (q - 0.5) * 0.15, z = -0.16 + r * 0.1; for (let k = 0; k < 4; k++) B.box(m, x - 0.045 + k * 0.03, 0.031, z, 0.01, 0.003, 0.07, C(0x3a2418), { solid: false }); B.box(m, x, 0.034, z, 0.14, 0.003, 0.012, C(0x9a2418), { solid: false, ry: 0.42 }); } });
    const cover = (s) => small((B, m) => { B.box(m, s * 0.18, -0.03, 0, 0.36, 0.03, 0.5, C(0xb0301e), { solid: false, bottom: true }); if (s < 0) for (const x of [-0.13, -0.21]) B.box(m, x, -0.036, 0, 0.035, 0.006, 0.26, C(0xe8c040), { solid: false, bottom: true }); });
    const L = new THREE.Group(), R = new THREE.Group(), page = new THREE.Group(); L.add(cover(-1), leaf(-1, true)); R.add(cover(1), leaf(1, true)); page.add(small((B, m) => { B.quad(m, V(0, 0, 0.22), V(0.33, 0, 0.22), V(0.33, 0, -0.22), V(0, 0, -0.22), C(0xfaf2da), false); B.quad(m, V(0, 0, -0.22), V(0.33, 0, -0.22), V(0.33, 0, 0.22), V(0, 0, 0.22), C(0xeadfc0), false); })); g.add(L, R, page); layer.add(g); return (tome = { g, L, R, page });
  }
  /** Tally's ledger, where finds.js has it on the shelf. */
  let spine_ = null; const spine = () => { const sh = X.sys.finds?.shelf; if (spine_ || !sh) return spine_; if ((spine_ = X.sys.finds.spine || null)) return spine_; v3.set(sh.x - 0.08, sh.y + 1.12, sh.z + 0.34); X.scene.traverse((o) => { if (o.isMesh && o.position.distanceToSquared(v3) < 1e-4) spine_ = o; }); return spine_; };
  function shelve() {
    const sh = X.sys.finds?.shelf; if (play || casting || !sh || G.at(LEDGER) !== LIBRARY) return false;
    const at_ = V(sh.x, sh.y, sh.z), bk = volume(), y = at_.y + 1.18, x = at_.x - 0.95, z = at_.z, was = P.pos.clone(), shut = (k) => { bk.L.rotation.z = -1.5 * k; bk.R.rotation.z = 1.5 * k; };
    const theirs = spine(); // the one finds.js has there: it isn't, till it is
    begin({
      id: 'shelf', len: 5.4, kind: 'reach', stand: [at_.x - 1.5, 0.02, at_.z + 0.9, Math.PI / 2], book: true,
      shots: [shot(0, 5.6, [x - 0.95, y + 0.95, z - 0.55], [x + 0.25, y - 0.12, z + 0.02], [x - 0.75, y + 0.55, z - 0.75], [x + 0.75, y + 0.02, z + 0.02], { open: true, back: 0.25 })],
      start() { bk.g.visible = true; if (theirs) theirs.visible = false; bk.g.position.set(x, y - 0.1, z); bk.g.rotation.set(0, -Math.PI / 2, 0.42); bk.g.scale.setScalar(1); shut(0); bk.page.rotation.z = 0; X.sys.sound?.cue?.('page'); },
      steps: [[2.6, () => X.sys.sound?.cue?.('page')], [4.3, () => X.sys.sound?.cue?.('knock', { k: 1 }, at_)]],
      step(t) {
        const turn = sm((t - 0.7) / 1.3), c = sm((t - 2.5) / 0.7), g = sm((t - 3.1) / 1.2); bk.page.visible = c < 0.1; bk.page.rotation.z = turn * Math.PI; shut(c);
        v1.set(x, y - 0.1, z); v2.set(at_.x - 0.12, at_.y + 1.12, at_.z + 0.34); /* where finds.js has it, once it's in */ bk.g.position.lerpVectors(v1, v2, g); if (g > 0) bk.g.position.y += Math.sin(g * Math.PI) * 0.12; bk.g.rotation.set(0, -Math.PI / 2 * (1 - c), 0.42 * (1 - c)); bk.g.quaternion.premultiply(q1.setFromAxisAngle(v3.set(1, 0, 0), g * Math.PI / 2)); bk.g.scale.setScalar(1 - 0.12 * g); if (g >= 1 && theirs) { theirs.visible = true; bk.g.visible = false; }
      },
      end() { bk.g.visible = false; if (theirs) theirs.visible = true; X.stand(was); P.face = Math.PI / 2; bid = true; },
    });
    return true;
  }

  // ---------------------------------------------------------------- ringing her
  // The nettle rope goes over the beam and out across the grass, and everybeast who's stood with her pulls on it: the page
  // in front. Three strokes; the times are sound.js's (its bell cue).
  const STROKES = [2.4, 7.8, 13.2], TOPR = V(F.x - 2.9, F.y + BEAM + 0.1, F.z), LINE = V(-0.985, 0, 0.17), links = 14;
  const cord = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.045, 0.045, 1, 5), new THREE.MeshLambertMaterial({ color: 0xc8b468, flatShading: true }), links); cord.visible = false; cord.frustumCulled = false; layer.add(cord);
  const knots = Array.from({ length: links + 1 }, () => V(0, 0, 0));
  function string() { for (let i = 0; i < links; i++) { v1.subVectors(knots[i + 1], knots[i]); const L = v1.length() || 1e-3; q1.setFromUnitVectors(UP, v1.divideScalar(L)); v2.copy(knots[i]).lerp(knots[i + 1], 0.5); cord.setMatrixAt(i, m1.compose(v2, q1, v3.set(1, L, 1))); } cord.instanceMatrix.needsUpdate = true; }
  const mayRing = () => state() === 'cast' && beaten('tally') && G.may({ machine: BELL, transition: 'ring', params: { who: PAGE } }).fired;
  function ring() {
    if (play || !mayRing()) return false;
    const HAND0 = [F.x - 5.2, F.z + 0.4]; let team = [], heave = 0, up = false;
    const place = (i) => [HAND0[0] + LINE.x * i * 1.25, HAND0[1] + LINE.z * i * 1.25];
    begin({
      id: 'bell', len: 17.4, kind: 'slide', stand: [HAND0[0], F.y, HAND0[1], Math.PI / 2],
      shots: [
        shot(0, 5.6, [16.6, 1.5, 18.6], [21.6, 2.3, 12], [18.4, 1.7, 18.2], [22.6, 2.6, 12], { up: [22.4, 2.4, 12] }),
        shot(5.6, 8.5, [31.6, 5.2, 12.8], [19, 1.5, 12.4], [30.4, 4.7, 13.6], [18.5, 1.45, 12.5]),
        { t0: 8.5, t1: 11.4, open: true, back: 0.7, fov: 28, fn: (t, e, l) => { const d = team.find((b) => b.id === 'npc/delve') || team[0]; if (!d) { e.set(31, 5, 13); l.set(18, 1.4, 12.6); return; } const y = F.y + d.rig.height * 0.8; e.set(d.pos.x + 1.55 - t * 0.06, y + 0.12, d.pos.z + 1.9 - t * 0.06); l.set(d.pos.x + 0.08, y + 0.02, d.pos.z); } }, // the one who cast her, hearing her
        shot(11.4, 17.6, [9.5, 5, 21.5], [23, 3.2, 11], [3.5, 12.5, 23.5], [21, 3.2, 8], { open: true, back: 0.22 }),
      ],
      start() {
        dismiss(); team = [...friends(), ...['npc/delve', 'npc/wick', 'npc/wend'].filter((id) => !along().includes(id)).map(borrow).filter(Boolean)].slice(0, 9); cord.visible = true;
        team.forEach((b, i) => { const [x, z] = place(i + 1); put(b, x, F.y, z, Math.PI / 2 - 0.17); b.act.a = 'slide'; b.up = null; b.eats = false; if (b.id === 'npc/delve') b.rig.show?.('hammer', false); if (!b.theirs) { hold(b, false); tell(b); } });
      },
      steps: [
        [STROKES[0], () => { if (fire(BELL, 'ring', { who: PAGE })) bus.emit('bell'); X.shake = 0.5; }, true],
        [STROKES[0] + 1.2, () => ui.notice(WORDS.rings[0], WORDS.letters[0])],
        [STROKES[1], () => { X.shake = 0.35; }], [STROKES[2], () => { X.shake = 0.3; }],
      ],
      step(t, dt) {
        let k = 0; for (const s of STROKES) { const u = t - s + 0.75; if (u > 0 && u < 1.9) k = u < 0.75 ? sm(u / 0.75) : 1 - sm((u - 0.95) / 0.95); if (u > 0.6 && u - dt <= 0.6) { pull(2.1); up = true; } }
        heave = k; S.heave = k; const len = team.length + 1;
        knots[0].copy(TOPR); knots[1].set(TOPR.x - 0.4, TOPR.y - 0.35, TOPR.z + 0.05);
        for (let i = 2; i <= links; i++) { const u = (i - 2) / (links - 2) * (len + 0.6), [x, z] = place(u - 0.4), high = 1.55 - 0.75 * k - Math.max(0, u - len) * 1.3; knots[i].set(x - 0.35 * k, F.y + Math.max(0.06, high + (u < 0.5 ? 0.7 * (1 - u * 2) : 0) + Math.sin(i * 1.9 + t * 3) * 0.02), z - 0.12); } string();
        for (const b of team) b.act.a = k > 0.45 ? 'brace' : 'slide'; pose(k > 0.45 ? 'brace' : 'slide');
        // (old Delve's near paw comes down off the rope, and he listens; and then he nods, once)
        for (const b of team) { const i = team.indexOf(b) + 1, [x, z] = place(i); b.pos.set(x - 0.35 * k, F.y, z); b.lean = -0.34 * k; if (b.id === 'npc/delve') b.over = t > 8.3 && t < 11.6 ? (j) => { const u = sm((t - 8.6) / 0.8), n_ = t > 10.2 && t < 11 ? Math.sin((t - 10.2) / 0.8 * Math.PI) : 0; if (j.head) { j.head.rotation.x += -0.55 * u + 0.42 * n_; j.head.rotation.y = 0.1 * u; } if (j.armL) { j.armL.rotation.set(-1.9 + 1.55 * u, 0, 0.18); j.foreL.rotation.x = -0.5 + 0.2 * u; } } : null; }
      },
      end() { cord.visible = false; S.heave = 0; for (const b of team) { b.lean = 0; b.rig.root.rotation.x = 0; if (b.id === 'npc/delve') b.rig.show?.('hammer', true); } X.page.root.rotation.x = 0; for (const id of [...lent.keys()]) giveBack(id); supper(); },
    });
    return true;
  }

  // ---------------------------------------------------------------- the supper
  // Everybeast still to come is planner.js's list. The peoples come in first and sit down to their cloth; then the crews,
  // by the west gate and the south; then the captains, and the fox last of them. Each is fired as it sits.
  const left = () => (G.planner?.table?.() || []);
  const fireAll = (list) => { for (const [t, ps] of list) { const f = { machine: 'custom/supper', transition: t, params: ps }; if (G.may(f).fired) G.fire(f); } };
  const loud = new Set(); // which of the crews' firings the corner says: one for each crew, since nobeast's counting
  const WEST = [-41, 1.2], SOUTHG = [-1.8, 25.5], ALONE = 4.2; // how long the table is as good as empty
  function supper() {
    const list = left(); if (!list.length) { ending(); return; }
    const walkers = [];
    const send = (b, seat, i, pace, from, go) => { // up its gate's path, along the table, and in to its place from behind
      const n = seat.z < T.z, side = n ? T.z - 3.1 : T.z + 3.4, w = from === 'west', [gx, gz] = w ? WEST : SOUTHG, path = [];
      const x = w ? Math.max(gx, seat.x - pace * 5.2) : gx + (hash(b.id) % 5 - 2) * 0.4, z = w ? gz + (hash(b.id) % 5) * 0.5 : gz;
      b.from = [x, z, w ? Math.PI / 2 : Math.PI]; path.push(V(w ? Math.min(seat.x - 1.5, x + 3) : gx, 0, side), V(seat.x, 0, side), V(seat.x, 0, seat.z)); b.go = path; b.pace = pace; b.wait = go; b.then = null; walkers.push(b); return b;
    };
    begin({
      id: 'supper', len: 0, kind: 'sit', stand: [HERS, SEAT, T.z + 1.2, Math.PI],
      shots: [
        shot(0, ALONE, [-6.9, 2.8, 4.1], [-7.6, 0.75, 10.4], [-6.2, 2.0, 5.2], [-7.5, 0.85, 10.5], { back: 0.3, up: [HERS, 0.9, 10.7] }),
        shot(ALONE, ALONE + 9, [10.6, 2.0, 24.4], [-3, 1.0, 11.5], [7.4, 2.6, 25], [-6, 1.0, 10], { back: 0, up: [2.4, 1.0, 10] }), // (behind it there's the porter's awning)
        shot(ALONE + 9, ALONE + 17, [-22.6, 2.1, 11.5], [-9, 0.8, 8.8], [-18.4, 2.4, 11.4], [-3, 0.7, 9], { back: 0.1, up: [-13, 0.8, 8.4] }), // along it, with their faces to her
        shot(ALONE + 17, ALONE + 30, [-0.6, 3.6, 4.4], [-8.4, 0.9, 11], [-5.6, 3.3, 5.4], [-6.6, 0.95, 10.9]),
      ],
      start() {
        bus.emit('supper'); lay(); cleared(); // the music, too: sound.js hears it
        const folk = list.filter(([t, p]) => t === 'comeAlso' && !p.member.startsWith('member/')); fireAll(folk); X.sys.people?.gather?.(); table();
        // the peoples, from the south gate to their places at the cloth: people.js has them seated already, and lends them
        const cast = X.sys.people?.cast || []; let i = 0;
        for (const c of cast) if (c.folk && folk.some(([, p]) => p.member === c.folk) && c.at) { const b = borrow(c.id); if (!b) continue; const home_ = V(c.at.pos.x, c.at.pos.y, c.at.pos.z); b.held = true; b.home = [home_, c.at.face]; b.from = [2 + (i % 3) * 0.9, 27.5 + (i % 2), Math.PI]; b.go = round_(home_); b.pace = 2.7; b.wait = ALONE - 0.6 + i * 0.32; b.then = null; b.end = () => { b.held = false; giveBack(b.id); }; b.rig.root.visible = false; i++; walkers.push(b); }
        // (round the outside of whoever's sat, and in from behind: nobeast walks over the food)
        function round_(to) { const c = X.sys.people?.spotOf?.('people/supper') || { x: 5.5, z: 18.5 }, a = Math.atan2(to.x - c.x, to.z - c.z), n = Math.max(1, Math.ceil(Math.abs(a) / 0.7)), way = []; for (let k = 0; k <= n; k++) way.push(V(c.x + Math.sin(a * k / n) * 5.6, to.y, c.z + Math.cos(a * k / n) * 5.6)); return [...way, to]; }
        // the fox's book, down off its shelf again: a mouse has it on top of its head, down the bare boards to the page's place, and it's the larger of the two. It lays it there, and has it open
        function fetch() {
          laid = false; if (!porter) { const rig = makeBeast('mouse', { size: 0.62, fur: 0xb98a5a, cloth: 0x7c6a54 }); porter = { rig, h: 5, pos: rig.root.position, act: { a: null }, s: { speed: 0, run: 0, act: null, look: undefined }, up: null, eats: false, cap: true }; }
          shut = shut || small((K, c) => { K.box(c, 0, 0, 0, 0.13, 0.62, 0.46, C(0x6a2018), { solid: false, bottom: true }); K.box(c, 0, 0.02, 0.02, 0.09, 0.58, 0.45, C(0xf4ead0), { solid: false }); for (const y of [0.12, 0.42]) K.box(c, 0, y, -0.01, 0.14, 0.05, 0.465, C(0xd8a840), { solid: false }); });
          const b = porter, k = 1.4 / 0.62, top = b.rig.height + 0.08 * k, at_ = HERS + 0.95 + 0.72; let t = -1; b.t = 0; b.done = false; b.held = true; layer.add(b.rig.root); b.rig.root.visible = false; b.rig.root.add(shut); shut.scale.setScalar(k); shut.rotation.set(0, 0.2, Math.PI / 2); shut.position.set(0.31 * k, top, 0);
          b.from = [HERS + 5.4, T.z + 0.16, -Math.PI / 2, T.y]; b.go = [V(at_, T.y, T.z + 0.16)]; b.pace = 1.75; b.wait = 0.25; walkers.push(b);
          b.bears = (j, _, dt) => { if (t > 0.6) return; arms(j, -2.75, 0.35, -0.3, -2.75, -0.35, -0.3); if (t < 0) { shut.position.y = top + Math.abs(Math.sin(b.t * 12)) * 0.03 * k; return; } t += dt; const u = sm(t / 0.45); shut.position.set(0.31 * k, top * (1 - u) + 0.09 * k * u + Math.sin(u * Math.PI) * 0.1, (0.72 / 0.62) * u); shut.rotation.y = 0.2 * (1 - u); arms(j, -2.75 + 1.7 * u, 0.35 - 0.2 * u, -0.3, -2.75 + 1.7 * u, -0.35 + 0.2 * u, -0.3); if (j.chest) j.chest.rotation.x += 0.7 * u;
            if (t > 0.6) { shut.removeFromParent(); laid = true; table(); X.sys.sound?.cue?.('page', {}, b.pos); b.held = false; b.path = [V(HERS + 6.4, T.y, T.z + 0.16)]; b.pace = 1.9; b.then = () => { b.rig.root.visible = false; }; } };
          b.end = () => { t = 0; };
        }
        // the crews
        const all = subjects((s, p) => s.startsWith('member/') && p === 'leans'), brings = list.filter(([t]) => t === 'bring'), said = new Set(); let k = 0;
        for (const [t, p] of list) if (p.member?.startsWith('member/')) {
          const b = beast(p.member), n = all.indexOf(p.member), seat = seatOf(n), from = n % 3 === 2 || seat.x > -3 ? 'south' : 'west', fs = [[t, p]]; b.held = true; b.eats = false; b.up = null;
          const g = p.crew && brings.findIndex(([, q]) => q.crew === p.crew); if (g >= 0) { fs.unshift(brings.splice(g, 1)[0]); }
          if (p.crew && !said.has(p.crew)) { said.add(p.crew); loud.add(p.member); }
          hold(b, false); load(b, fs.length > 1); send(b, seat, n, 3.3 + (b.h % 5) * 0.12, from, ALONE + 1.2 + k * 0.52); b.end = () => { b.held = false; fireAll(fs); table(); }; k++;
        }
        if (brings.length) fireAll(brings);
        // and the captains, two paces behind the last of them
        let t0 = ALONE + Math.max(6, 1.2 + k * 0.52 - 2.5);
        for (const [t, p] of list) if (t === 'sit') {
          const id = short(p.captain), seat = capSeat(id), rig = capRig(id), b = { id: p.captain, rig, h: hash(id), t: 0, pos: rig.root.position, face: 0, act: { a: null }, s: { speed: 0, run: 0, act: null, look: undefined }, path: null, up: null, eats: false, cap: true, held: true };
          layer.add(rig.root); rig.root.visible = false; if (rig.held) rig.show(rig.held, false);
          send(b, seat, 0, id === 'tally' ? 2.5 : 3.0 + (b.h % 4) * 0.1, id === 'tally' || SOUTH[id] < -4 ? 'west' : 'south', t0 + (id === 'tally' ? 1.6 : 0)); b.end = () => { layer.remove(rig.root); fireAll([[t, p]]); table(); capHome(id); }; t0 += 0.8;
        }
        fetch();
        for (const [i, b] of guest().entries()) { const [x, , z] = b.spot, side = z < T.z ? 5.4 : 12.4; b.rig.root.visible = false; if (b.does === 'perch') { b.from = 0; b.wait = ALONE; continue; } /* it's been up there a good while, looking them over */ b.from = [31 + i * 1.3, 4.2 - (i % 2) * 0.9, -Math.PI / 2]; b.go = [V(11, 0, side), ...(x < 0 ? [V(x + 2, 0, side)] : []), V(x, 0, z)]; b.wait = (x > 0 ? 0.2 : ALONE + 1) + i * 0.9; } // (the near ones are in while the lens is on this end of it)
        play.walkers = walkers; play.quiet = 0;
      },
      steps: [],
      step(t, dt) {
        let busy = false;
        for (const b of walkers) { if (b.done) continue; busy = true; if (t < b.wait) continue;
          if (!b.go) { continue; } if (b.from) { put(b, b.from[0], b.from[3] || 0, b.from[1], b.from[2]); b.path = b.go; b.from = null; b.over = b.bears || null; b.then = () => { b.done = true; b.end(); }; } }
        for (const b of guests || []) if (b.from !== null && t >= b.wait) { if (!b.from) { arrive(b); b.from = null; continue; } put(b, b.from[0], 0, b.from[1], b.from[2]); b.path = b.go; b.from = null; b.then = () => arrive(b); }
        if (!busy) { play.quiet += dt; if (play.quiet > 2.6) { finish(false); } }
      },
      end() { // whoever hadn't sat down has now, and the book's read
        for (const b of walkers) if (!b.done) { b.done = true; b.path = null; b.held = false; if (b.cap) layer.remove(b.rig.root); }
        shut?.removeFromParent(); if (porter) layer.remove(porter.rig.root); for (const id of [...lent.keys()]) giveBack(id);
        for (let n = 0; n < 4; n++) { const l = left().filter(([t]) => t !== 'open'); if (!l.length) break; fireAll(l); }
        X.sys.people?.gather?.(); table(); ending();
      },
    });
  }

  // ---------------------------------------------------------------- the ending: v1's, and its times. Its words are in Rue's book
  const PEEP = [['mouse', { cloth: 0x7a9a50 }, 0.8], ['vole', {}, 0.75], ['wren', {}, 1.05], ['shrew', {}, 0.8], ['mouse', { fur: 0xc8a888, cloth: 0xb87a50 }, 0.62], ['wren', {}, 0.9], ['vole', { fur: 0x6a4a34, cloth: 0x3a6aa0 }, 0.6]];
  let hedge = null;
  function peepers() { // out of the hedge's foot, and in the dark behind them only eyes, for the things with no names yet
    if (hedge) return hedge; hedge = { g: new THREE.Group(), who: [] };
    PEEP.forEach(([kind, o, size], i) => { const rig = makeBeast(kind, { ...o, size }), b = { rig, h: i * 7, t: i, pos: rig.root.position, face: 0, act: { a: null }, s: { speed: 0, run: 0, act: null, look: undefined }, path: null, up: null, eats: false, pace: 1.5 }; hedge.g.add(rig.root); hedge.who.push(b); });
    const eyes = new THREE.InstancedMesh(new THREE.CircleGeometry(0.055, 6), new THREE.MeshBasicMaterial({ color: 0xffe9a0 }), 22); hedge.g.add(eyes); hedge.eyes = eyes; hedge.g.visible = false; layer.add(hedge.g); return hedge;
  }
  // Where they come out: of the hedge folk's own bank, by its two doors and from under the bushes beside it. [x, z, how far]
  const HEDGE = { x: 20, z: 37.4 }, OUT = [[19.4, 38.7, 2.3], [21.3, 38.4, 1.7], [18.0, 38.2, 1.5], [20.3, 38.6, 1.2], [24.4, 38.7, 2.0], [16.2, 37.6, 1.0], [22.8, 38.4, 1.1]];
  function ending() {
    unstruck(); const Hd = peepers(); let broke = 0;
    begin({
      id: 'ending', len: 23.4, kind: 'sit', stand: [HERS, SEAT, T.z + 1.2, Math.PI], stick: true,
      shots: [
        shot(0, 3.4, [HERS + 0.95, 2.5, T.z + 1.0], [HERS + 0.95, 0.82, T.z + 0.16], [HERS + 0.95, 2.15, T.z + 0.8], [HERS + 0.95, 0.85, T.z + 0.12], { back: 1.5, open: true }), // as she'd see it: his book, open, with not a mark in it, and the stick lying over that
        { t0: 3.4, t1: 8.3, open: true, fn: (t, e, l) => { const k = sm((t + 0.4) / 9), y = 4 + k * 46; e.set(HERS + Math.sin((t + 3) * 0.05) * 6, y, T.z - 8 - k * 14); l.set(HERS, 0, T.z + 6 + k * 40); } }, // v1's: up off the page, with the hedges ahead
        shot(8.3, 14.3, [HEDGE.x + 0.5, 1.3, 32.2], [HEDGE.x - 0.2, 0.95, 39], [HEDGE.x + 0.2, 1.05, 33.3], [HEDGE.x - 0.3, 0.8, 39], { back: 0.2, pan: [-1, 2.4] }),
        { t0: 14.3, t1: 23.6, open: true, back: 0.35, fn: (t, e, l) => { const k = sm((t - 1.6) / 8.5), y = sm((t - 1) / 7.5); e.set(30.5 - 13 * k, 4.4 + 31 * y, 8.6 + 20 * k); l.set(8 - 42 * k, 1.2 + 3 * k, 10.4 - 24 * k); } }, // off the bell's shoulder, up over all of it
      ],
      start() {
        table(); setStick(0); X.sky.show?.({ hour: Math.max(X.sky.hour, (X.sky.dusk || 18) - 0.6) }); Hd.g.visible = true; // the last of the sun
        Hd.who.forEach((b, i) => { const [x, z, far] = OUT[i]; put(b, x, lib.height(x, z), z, Math.PI); b.rig.root.visible = false; b.wait = 8.7 + i * 0.36; b.far = far; b.gone = false; });
      },
      steps: [
        [0.5, () => fireAll(left()), true], [0.5, () => table()],
        [1.7, () => { broke = 0.001; X.sys.sound?.cue?.('armor'); X.sys.combat?.fx?.burst?.(v1.set(HERS + 0.95, T.y + 0.24, T.z + 0.12), 12, 0xe8cc90, { up: 1.6, speed: 1.4, size: 0.035, g: 7, life: 0.5 }); }],
        [14.6, () => { pull(1.9); X.sys.sound?.toll?.({ vol: 0.5, dur: 9 }); }], [17.6, () => pull(1.2)],
      ],
      step(t, dt) {
        if (broke > 0 && broke < 1) { broke = Math.min(1, broke + dt * 1.8); setStick(broke); }
        for (const b of Hd.who) if (!b.gone && t > b.wait) { b.gone = b.rig.root.visible = true; b.path = [V(b.pos.x + ((b.h % 3) - 1) * 0.3, 0, b.pos.z - b.far)]; b.pace = 1.5; b.then = () => { b.act.a = b.h % 2 ? 'wave' : null; }; }
        for (const [x, at] of [[19.4, 8.3], [25.2, 9.6]]) X.sys.moments?.door?.(x, sm((t - at) / 0.8)); // the doors they come out of, and a fire in the room behind
        for (const b of Hd.who) if (b.gone) live(b, dt);
        if (t > 3 && t < 19 && X.sys.combat?.fx) for (let n = 0; n < 2; n++) if (Math.random() < dt * 9) { const x = t > 8.3 && t < 14.3 ? HEDGE.x + (Math.random() - 0.5) * 12 : HERS + (Math.random() - 0.5) * 90, z = t > 8.3 && t < 14.3 ? HEDGE.z - Math.random() * 3 : 30 + Math.random() * 16, y = lib.height(x, z) + (t > 8.3 && t < 14.3 ? 2.5 : 8); X.sys.combat.fx.burst(v1.set(x, y, z), 3, Math.random() < 0.6 ? 0xfff6ec : 0xf2b8c6, { speed: 2.2, size: t > 8.3 && t < 14.3 ? 0.07 : 0.3, life: 2.2, g: 0.6 }); }
        dark = Math.max(dark, sm((t - 21.6) / 1.4)); eyes(t);
      },
      end() {
        Hd.g.visible = false; for (const x of [19.4, 25.2]) X.sys.moments?.door?.(x, 0); setStick(1); body.flag('story/ended', 1); body.save(); dark = 1; X.sky.show?.(null); loose = 0; body.flag('story/daw', 1);
        table(); sitDown(); facing(); body.flag('story/walk', 1); wait = 1.2; after = () => { ui.table?.(); }; // every bowl on it; and then she's let go
      },
    });
  }
  const blink = []; // where each pair is: as far into the bushes as can be seen from where the lens will be
  function eyes(t) {
    const m = hedge.eyes; if (!blink.length) for (let i = 0; i < 11; i++) { const x = [16.4, 15.2, 14.1, 17.2, 13.2, 15.8, 26.6, 27.6, 14.7, 16.8, 25.8][i], y = 0.4 + noise(2, i * 3) * 1.1; v1.set(HEDGE.x - 0.3, 1.1, 32.2); v2.set(x, lib.height(x, 39.5) + y, 39.5); const d = v1.distanceTo(v2), far = Math.min(d, X.clearTo(v1, v2)); blink.push([...v1.lerp(v2, (far - 0.12) / d).toArray(), noise(i, i) * 5]); }
    blink.forEach(([x, y, z, o], i) => { const open = t > 9 + i * 0.3 && (t + o) % 3.7 > 0.16 ? 1 + (i % 4) * 0.25 : 0.001, gap = 0.08 + (i % 3) * 0.03; for (const s of [0, 1]) { v2.set(x + (s - 0.5) * gap * 2, y, z); q1.copy(camera.quaternion); m.setMatrixAt(i * 2 + s, m1.compose(v2, q1, v3.setScalar(open))); } }); m.instanceMatrix.needsUpdate = true;
  }

  // ---------------------------------------------------------------- the second ringing
  // AND ALL TO SLEEP. When she likes, any evening after: one low stroke, and nobeast says a word. Up from the table in ones
  // and twos, the lamps out one after another, and everybeast down where there's room; then the fields; the fox last.
  /** The last of what the page has to say to whoever's reading, and the only thing it says after the bowls: when she has got up from among them and is out on the grass, with nobeast talking. */
  function lets() { if (!body.flag('story/walk') || play || ui.modal || sitting() || P.mode !== 'walk' || X.speed < 1 || X.sys.murmur?.now || Math.hypot(P.pos.x - STOOL.x, P.pos.z - STOOL.z) < 6) return; body.flag('story/walk', 0); ui.notice(WORDS.last[0], WORDS.walk[0]); }
  let loose = 99; // how long she's been about since the last card
  const mayLull = () => state() === 'rung' && !!body.flag('story/ended') && !asleep() && (loose > 40 || over() || X.sky.night > 0.5) && G.may(LULL).fired;
  const LAWN = [[8.4, 11.2, 0.3], [10.6, 10.9, -0.4], [12.7, 11.7, 0.9], [9.0, 16.6, 2.2], [14.9, 11.3, 0.1], [11.4, 17.4, -0.8], [7.2, 13.6, 1.4], [16.4, 13.2, -0.3], [13.4, 17.9, 0.5], [16.0, 16.8, 2.7], [6.6, 16.2, 0.7], [18.0, 11.6, 1.2], [18.2, 15.6, -1.1], [8.9, 19.0, 0.2]];
  const COATS = [0x5a6a4a, 0x7a4a34, 0x4a5a78, 0x8a7444, 0x6a4a5a, 0x57705a, 0x8a5a3a];
  let night_ = null;
  /** What only that night has: the coats over them, five rats in a heap, the owl up on the ridge, and some of the wild ones by a hearth. */
  function bedding() {
    if (night_) return night_; const N = (night_ = { g: new THREE.Group(), who: [] }), cloth = mats.cloth || mats.wood, B = new Builder(); B.lump(cloth, -0.12, -0.05, -0.2, 0.56, 0.62, 0.76, C(0xffffff), { n: 8, rings: 2, cut: 0, jitter: 0.12, dark: 0.55, light: 1.1, seed: 3 });
    N.coats = new THREE.InstancedMesh(B.meshes()[0].geometry, cloth, LAWN.length); LAWN.forEach(([x, z, f], i) => { m1.makeRotationY(f).setPosition(x, lib.height(x, z), z); N.coats.setMatrixAt(i, m1); N.coats.setColorAt(i, C(COATS[i % COATS.length])); }); N.g.add(N.coats);
    const add = (rig, x, y, z, f, act) => { const b = { rig, h: N.who.length * 7, t: N.who.length * 1.3, pos: rig.root.position, face: f, act: { a: act }, s: { speed: 0, run: 0, act: null, look: undefined }, path: null, up: null, eats: false }; put(b, x, y, z, f); N.g.add(rig.root); N.who.push(b); return b; };
    N.heap = [[0, 0, 0.3], [0.62, 0.25, 2.0], [-0.55, 0.35, -1.2], [0.1, 0.72, 3.4], [0.12, 0.3, 1.1, 0.34]].map(([x, z, f, y = 0], i) => add(makeBeast('rat', { size: 1.45, fur: [0x9c948c, 0xa89880, 0x8a827c, 0xb0a498, 0x968874][i], cloth: 0xb8a878, sash: 0xf0c040 }), 10.6 + x, lib.height(10.6, 13.8) + y, 13.8 + z, f, 'sleep'));
    const known = hers(5).filter((f) => !['crow', 'magpie'].includes(sort(f))); // hers, if she has fed any; and strangers for what room's left
    N.wild = [['rat', { cloth: 0x6a5a40 }, 1.35, -74.6, -2.0, 0.4], ['weasel', {}, 1.25, -78.1, -2.4, 2.2], ['rat', { fur: 0x7a7068, band: 0x9a2a1a }, 1.35, -73.4, -5.4, -1.1], ['stoat', { cloth: 0x4a5a4a }, 1.3, -78.6, -6.4, 1.2], ['rat', { fur: 0x5e5660, thin: 0.84 }, 1.2, -72.0, -3.2, 2.9]].map(([k, o, size, x, z, f], i) => { const b = add(known[i] ? wild_(known[i]) : makeBeast(k, { ...o, size }), x, lib.height(x, z), z, f, 'sleep'); if (b.rig.trail) coil(b); return b; });
    N.tamsin = add(makeBeast('hedgehog', { size: 1.18, apron: 0xe8dcc0 }), lib.table.x + 0.4, 0, lib.table.z + lib.table.len / 2 + 0.9, 1.2, 'sleep');
    const tub = small((K, m) => K.stem(m, 0, 0, 0, 0.27, 0.24, SEAT - 0.02, C(0x8a6a44), { n: 8, solid: false, cap: C(0xa8845a) })); tub.position.set(3.95, 0, T.z + 1.22); N.g.add(tub); // what Old Wend's sat on
    N.g.visible = false; layer.add(N.g); return N;
  }
  function lull() {
    if (play || !mayLull()) return false;
    const HAND = [F.x - 5.2, F.z + 0.4], N = bedding(), foxAt = capSeat('tally'), H = lib.hearth, crowd = []; let from = 0, outs = [], last = null, wend = null, lids = null, owl = null, buz = null, brack = null, hid = new Set(), nod = 0; const up_ = [];
    const cap = (id) => { if (!beaten(id) || G.at(`captain/${id}`) !== LIBRARY) return null; const rig = capRig(id); layer.add(rig.root); if (rig.held && rig.held !== 'trident') rig.show?.(rig.held, false); return { id: `captain/${id}`, rig, h: hash(id), t: 0, pos: rig.root.position, face: 0, act: { a: null }, s: { speed: 0, run: 0, act: null, look: undefined }, path: null, up: null, eats: false, cap: true }; };
    const RIDGE = [lib.hall.x1 - 0.9, 5.62, (lib.hall.z0 + lib.hall.z1) / 2], DOOR = [lib.hall.x1 + 1.5, lib.hall.z0 - 0.9], END = [3.95, T.z + 1.2], { FOX, HIS, OVER, HEARTH, DAWN } = LATE;
    begin({
      id: 'lull', len: DAWN + 2.8, kind: 'slide', stand: [HAND[0], F.y, HAND[1], Math.PI / 2], seen: [1.4, -1.6],
      shots: [
        loft ? { t0: 0, t1: 5.2, back: 0, open: true, fn: (t, e, l) => { const k = sm((t - 1.5) / 2.1), a = loft.at; e.set(27.2 - t * 0.1, 1.15, 19.6 - t * 0.12); l.set(HAND[0] + (a.x - HAND[0]) * k, 1.7 + (a.y - 2.6) * k, HAND[1] + (a.z - HAND[1]) * k); } } // from her paws, up the length of the rope
          : shot(0, 5.2, [16.4, 1.7, 17.4], [22.4, 2.3, 11.6], [17.4, 1.7, 17.0], [23.0, 2.7, 11.6], { up: [22.4, 2.4, 12] }),
        shot(5.2, 8.6, [1.7, 1.75, T.z + 0.45], [4.3, 1.05, T.z + 0.85], [2.1, 1.6, T.z + 0.5], [4.5, 1.1, T.z + 0.9], { back: 0.1, up: [END[0], 1.0, END[1] - 0.3] }), // asleep, with the bell still going, over his shoulder
        shot(8.6, 15.4, [-21.4, 3.3, 5.4], [-9, 0.8, 9.6], [-18.6, 3.5, 5.0], [-4, 0.7, 9.6], { back: 0.1, up: [-13, 0.8, 9.4] }),
        shot(15.4, 20.6, [5.2, 2.7, 9.0], [12.4, 0.3, 14.4], [6.8, 2.4, 9.4], [12.8, 0.3, 14.2], { back: 0.2 }),
        shot(20.6, 23.0, [DOOR[0] + 3.9, 1.0, DOOR[1] + 1.9], [DOOR[0], 1.4, DOOR[1]], [DOOR[0] + 3.5, 1.0, DOOR[1] + 1.7], [DOOR[0], 1.45, DOOR[1]], { back: 0.3 }),
        shot(23.0, 26.2, [RIDGE[0] + 4.2, 5.6, RIDGE[2] - 4.6], [RIDGE[0], 6.5, RIDGE[2]], [RIDGE[0] + 3.7, 5.7, RIDGE[2] - 4.1], [RIDGE[0], 6.5, RIDGE[2]], { back: 0.3, open: true }),
        shot(26.2, FOX, [-67.5, 2.4 + lib.height(-67.5, 2), 2.6], [-76, 0.5 + lib.height(-76, -4), -4.2], [-68.6, 2.0 + lib.height(-68.6, 1.6), 1.8], [-76, 0.5 + lib.height(-76, -4), -4.2], { back: 0.25 }),
        shot(FOX, HIS, [foxAt.x - 2.7, 1.8, T.z - 0.2], [foxAt.x, 1.2, foxAt.z - 0.5], [foxAt.x - 2.1, 1.35, T.z + 0.05], [foxAt.x, 0.92, foxAt.z - 0.6], { back: 0.4, up: [foxAt.x, 1.05, foxAt.z - 1.0] }), // down the table, and the bell behind him
        shot(HIS, OVER, [COT.x + 0.35, 1.42, COT.z - 2.75], [COT.x - 0.36, 0.64, COT.z], [COT.x + 0.15, 1.34, COT.z - 2.3], [COT.x - 0.42, 0.64, COT.z], { back: 0.2, open: true }), // the old porter, and nobeast by
        { t0: OVER, t1: HEARTH, open: true, back: 0, fn: (t, e, l) => { const k = sm(t / 3); if (loft) { e.set(-22.4 + k * 0.7, 1.7, 13.8); l.set(11 - k, 17.5 + k * 6, 0); return; } e.set(-6 + k, 1.6, 8 + k); l.set(10 - k * 2, 17 + k * 7, -1); } }, // up past the tower, to what's over it: and past her, if she's there
        shot(HEARTH, DAWN, [H.x + 0.9, 1.2, H.z - 3.8], [H.x, 0.35, H.z - 1.3], [H.x + 0.8, 1.1, H.z - 3.4], [H.x, 0.35, H.z - 1.3], { back: 0.5, up: [H.x - 0.3, 0.35, H.z - 1.4] }),
        shot(DAWN, DAWN + 3, [2.6, 3.6, -2.4], [-10.5, 1.3, 12.4], [1.4, 3.3, -1.6], [-10.5, 1.4, 12.4], { back: 0.3, open: true }),
      ],
      start() {
        lay(); const dusk = X.sky.dusk || 18; from = X.sky.hour > 4 && X.sky.hour < dusk - 0.3 ? dusk - 0.3 : X.sky.hour; // she rings it of an evening
        body.flag('sky/hour', (X.sky.morning || 7) + 0.4); // and if the page is shut in the middle of it, it's the morning after she comes back to
        for (const w of wicks) burn(w, 1); table(); if (mending) mending.L.visible = mending.rig.root.visible = false; for (const l of lots) { l.t = 1; lift(l, 0); }
        cord.visible = true; wend = borrow('npc/wend'); if (wend) { wend.was = [wend.pos.clone(), wend.face]; put(wend, END[0], SEAT, END[1], Math.PI); wend.rig.show?.('crook', false); wend.rig.show?.('lantern', false); wend.rig.held = null; wend.act.a = 'sit'; wend.over = (j, b) => nap(j, 1, b.t); }
        N.g.visible = true; N.coats.visible = false; for (const b of N.who) b.rig.root.visible = false;
        outs = wicks.filter((w) => Math.abs(w.x - foxAt.x) > 1.4 || w.on === dress_).sort((a, b) => b.x - a.x + (a.on - b.on) * 0.01); last = wicks.filter((w) => !outs.includes(w));
      },
      steps: [
        [1.75, () => { G.fire(LULL); }, true],
        [2.0, () => { pull(2.4); X.shake = 0.35; const S_ = X.sys.sound; if (S_?.lull) S_.lull(); else S_?.toll?.({ vol: 0.8, dur: 14 }); }],
        // up, in ones and twos: a bowl put down, and off along the back of the bench
        [8.6, () => { const row = [...mine.values()].filter((b) => b.eats && b.rig.root.visible && b.pos.z < T.z).sort((a, b) => b.pos.x - a.pos.x); row.forEach((b, i) => { b.down = 8.9 + (i >> 1) * (5.4 / Math.max(1, row.length / 2)) + (i % 2) * 0.35 * (b.h % 3); }); crowd.push(...row); }],
        [15.4, () => { // down, all of them, wherever there's room
          company_(false); cord.visible = false; still('sleep', [H.x - 0.42, 0.06, H.z - 1.74, Math.PI / 2]); /* on her blanket (hearths.js, HALLBED) */
          const crews = [...mine.values()].filter((b) => G.at(b.id) === LIBRARY && G.one(b.id, 'leans') === 'pole/common'); crews.forEach((b, i) => { const q = LAWN[i]; b.eats = false; b.up = null; if (!q) { b.rig.root.visible = false; return; } put(b, q[0], lib.height(q[0], q[1]), q[1], q[2]); hold(b, null); load(b, false); b.act.a = 'sleep'; b.s.act = b.act; });
          N.coats.visible = true; N.coats.count = Math.min(crews.length, LAWN.length);
          for (const g of [X.crews.layer, X.scene]) for (const o of g.children) if (o.visible && o !== X.page.root && o.children.some((m) => m.isSkinnedMesh) && Math.abs(o.position.x - H.x) < 4 && Math.abs(o.position.z - H.z) < 3) { o.visible = false; up_.push(o); } N.tamsin.rig.root.visible = true; // Tamsin's crews.js's, and whoever's come to sit by the fire is hearths.js's: hers lies down here, and the other's gone home
          const king = beaten('ratking') && G.at('captain/ratking') === LIBRARY; for (const b of N.heap) b.rig.root.visible = king; hid = new Set(Object.keys(STAND_IN).filter((id) => id !== 'tally'));
          brack = cap('brackwater'); if (brack) { put(brack, 14.7, lib.height(14.7, 14.6), 14.6, 0.5); brack.act.a = 'sleep'; brack.rig.show?.('trident', false); }
          for (const c of X.sys.people?.cast || []) if (c.at && c !== rue?.b && c.id !== 'npc/wend' && Math.abs(c.at.pos.x) < 45 && Math.abs(c.at.pos.z) < 27) { const b = borrow(c.id); if (!b) continue; put(b, c.at.pos.x, c.at.pos.y, c.at.pos.z, c.at.face + 0.4); b.act.a = 'sleep'; b.eats = false; if (b.rig.held) { b.rig.show?.(b.rig.held, false); } } // whoever's about, where they are
          for (const l of lots) if (l.food) lift(l, -9);
        }],
        [20.6, () => { buz = cap('buzzard'); if (buz) { put(buz, DOOR[0], 0, DOOR[1], 2.2); buz.rig.way = 'watch'; buz.over = (j) => { if (j.legR) j.legR.scale.y = 0.4; if (j.head) j.head.rotation.x += 0.12; }; } }],
        [23.0, () => { if (buz) buz.rig.root.visible = false; owl = cap('hollowhorn'); if (owl) { put(owl, ...RIDGE, 2.3); owl.rig.perched = true; owl.rig.way = 'watch'; owl.act.a = null; const e = owl.rig.eyes?.m; if (e) { lids = new THREE.Mesh(e.geometry, new THREE.MeshLambertMaterial({ color: 0xb8906a, flatShading: true })); lids.position.copy(e.position); lids.visible = false; e.parent.add(lids); } } }],
        [26.2, () => { for (const b of N.wild) b.rig.root.visible = true; }],
        [FOX, () => { for (const b of N.wild) b.rig.root.visible = false; }],
        [DAWN, () => { morning(); }],
      ],
      step(t, dt) {
        const u = t - 1.25, k = u > 0 && u < 1.9 ? (u < 0.75 ? sm(u / 0.75) : 1 - sm((u - 0.95) / 0.95)) : 0; S.heave = t < 5.2 ? k : 0;
        if (cord.visible) { knots[0].copy(TOPR); knots[1].set(TOPR.x - 0.4, TOPR.y - 0.35, TOPR.z + 0.05); for (let i = 2; i <= links; i++) { const w = (i - 2) / (links - 2) * 2.1, x = HAND[0] + LINE.x * (w - 0.4) * 1.25, z = HAND[1] + LINE.z * (w - 0.4) * 1.25, high = 1.55 - 0.75 * k - Math.max(0, w - 0.9) * 1.6; knots[i].set(x - 0.35 * k, F.y + Math.max(0.06, high + (w < 0.5 ? 0.7 * (1 - w * 2) : 0)), z - 0.12); } string(); if (t < 15) pose(k > 0.45 ? 'brace' : 'slide'); }
        if (wend && t < DAWN) { wend.pos.set(END[0], SEAT, END[1]); wend.face = Math.PI; wend.act.a = 'sit'; }
        for (const b of crowd) { if (b.gone || t < b.down) continue; if (b.eats) { b.eats = false; hold(b, null); b.act.a = 'reach'; b.act.k = 0.4; b.s.act = b.act; X.sys.sound?.cue?.('knock', { k: 0.4 }, b.pos); continue; } if (t < b.down + 0.55) { b.act.k = 0.4 + (t - b.down) * 0.8; continue; } b.gone = true; b.act.a = null; b.pace = 1.5 + (b.h % 4) * 0.12; b.path = [V(b.pos.x + 0.2, 0, T.z - 2.0), V(b.pos.x + 5, 0, T.z - 3.2 - (b.h % 3) * 0.4), V(9, 0, 6 + (b.h % 5))]; b.pos.y = 0; b.then = () => { b.rig.root.visible = false; }; }
        outs.forEach((w, i) => { const at_ = 9.6 + (i / outs.length) * 5.4; if (t > at_) burn(w, Math.max(0, 1 - (t - at_) * 2.4)); });
        if (t > FOX) { nod = Math.min(1, Math.max(0, (t - FOX - 2.6) / 1.7)); for (const w of last) burn(w, Math.max(0, 1 - Math.max(0, t - FOX - 4.6) * 2.2)); }
        if (owl && t > 23) { if (t > 24.7) { owl.rig.way = 'sleep'; } const e = owl.rig.eyes, c = 1 - sm((t - 24.7) / 0.7); if (e?.m) { e.k = c; e.m.scale.y = Math.max(0.04, c); e.m.visible = c > 0.05; if (lids) lids.visible = c < 0.6; } }
        for (const o of up_) o.visible = false;
        for (const id of hid) { const c = capOf(id); if (c?.rest) c.rest.root.visible = false; }
        for (const b of [...N.who, brack, buz, owl]) if (b?.rig.root.visible) live(b, dt);
        const fox = capOf('tally')?.rest; if (fox && t > FOX && t < DAWN) { if (fox.j.head) fox.j.head.rotation.x += 0.4 * Math.min(1, (t - FOX) / 1.2) * (1 - nod); drop(fox.j, nod, t); } if (fox && t > 15.4 && t < DAWN) fox.root.visible = true;
        if (t > 15.4) { const g = gear(); if (g) g.blade = g.lid = g.shard = false; } // put by, for the night
        if (t < DAWN) X.sky.hour = from < 4 || from > 22.8 ? from : from + (22.8 - from) * sm(t / 24); else X.sky.hour = 5.2 + (X.sky.morning + 0.4 - 5.2) * sm((t - DAWN) / 2.6);
        dark = Math.max(dark, t < DAWN ? sm((t - DAWN + 0.5) / 0.5) : 0, 0);
      },
      end() { cord.visible = false; S.heave = 0; X.page.root.rotation.x = 0; morning(); armsOff(); X.stand(v1.set(H.x + 0.9, 0.02, H.z - 1.5)); P.face = Math.PI; dark = 1; pale = 3; },
    });
    function morning() { // and it's another day. The peoples have gone home by the time she's up
      if (!play && !N.g.visible) return; N.g.visible = false; hid.clear(); for (const o of up_.splice(0)) o.visible = true; for (const b of [brack, buz, owl]) if (b) layer.remove(b.rig.root); brack = buz = owl = null; for (const b of crowd) b.gone = false; for (const id of [...lent.keys()]) giveBack(id);
      for (const l of lots) if (l.food) lift(l, 0); risen(); homeward(); X.sys.people?.gather?.(); if (play) play.morning = true; table(); X.sys.sound?.cue?.('bird', { kind: 'blackbird' }, v1.set(-4, 5, 4)); setTimeout(() => X.sys.sound?.cue?.('bird', {}, v2.set(-20, 6, 2)), 900);
    }
    return true;
  }
  // ---------------------------------------------------------------- the old porter
  // Old Wend (v1): "The old porter carried it. He won't want it back; he's been dying all week and he's tired of it." So here he is, on a cot in the lee of the
  // south gate, where a porter would be. Every week she's home he's lying with his paws folded and a candle at his head, the first time she comes by; and
  // the next time he's sitting on the edge of it, looking at his feet, and the candle's out. He has a place at the supper, near the end. The morning after
  // Mercy has called them all to sleep the cot's made, and there's a green mound beyond it, with his keys on a stick and Wend's lantern; and in spring, primroses.
  // Nobeast says a word about any of it, and there's nothing to press. It's all read off the week and the bell.
  const COT = V(8.7, 0, 25.6), REST = V(11.9, 0, 25.4), PLACE = V(T.x1 + 0.62, SEAT, T.z);
  const LATE = { FOX: 29.4, HIS: 35, OVER: 38.6, HEARTH: 40.9, DAWN: 43.2 }, OUT_ = LATE.HIS + 1.7; // when each of lull()'s last pictures begins, and when his candle goes out in his
  let bunk = null; // { g, how: which of them it is now, bed: { down, up, made }, grave, posies, keys, wick, halo, b: him }
  function porch() {
    if (bunk) return bunk; const y0 = lib.height(COT.x, COT.z), W = 1.72, D = 0.82, H = 0.4, X0 = -W / 2, wood = C(0x9a7850), dark_ = C(0x6e5236), linen_ = C(0xd8d0ba), wool = C(0x7a4a40), wool2 = C(0x4e6a72);
    const frame_ = (B, m) => { // the cot; a box at its head for the candle to stand on; and three boards on two posts to keep the wet off him
      for (const x of [X0 + 0.06, -X0 - 0.06]) for (const z of [-D / 2 + 0.05, D / 2 - 0.05]) B.limb(m, V(x, -0.1, z), V(x, H + (x < 0 ? 0.3 : 0.12), z), 0.045, 0.04, dark_, { n: 4 }); B.box(m, 0, H - 0.1, 0, W, 0.09, D, wood, { solid: false, bottom: true }); B.box(m, X0 + 0.04, H, 0, 0.05, 0.24, D - 0.08, wood, { solid: false }); B.box(m, 0, H - 0.01, 0, W - 0.14, 0.07, D - 0.1, linen_, { solid: false });
      B.box(m, X0 - 0.38, 0, 0.02, 0.4, 0.44, 0.4, C(0x86653f), { solid: false, ry: 0.12 }); B.stem(m, X0 - 0.38, 0.44, 0.02, 0.1, 0.1, 0.02, C(0x9a9688), { n: 7, solid: false }); B.stem(m, X0 - 0.38, 0.46, 0.02, 0.036, 0.032, 0.15, C(0xf0e8d0), { n: 5, solid: false });
      for (const x of [X0 - 0.5, -X0 + 0.26]) B.limb(m, V(x, -0.2, -D / 2 - 0.26), V(x, 1.72, -D / 2 - 0.26), 0.06, 0.05, dark_, { n: 4 }); B.limb(m, V(X0 - 0.66, 1.72, -D / 2 - 0.26), V(-X0 + 0.42, 1.72, -D / 2 - 0.26), 0.05, 0.05, dark_, { n: 4 });
      for (let k = 0; k < 4; k++) { const z0 = 0.9 - k * 0.42, y = 2.3 - k * 0.145; B.quad(m, V(X0 - 0.7, y - 0.15, z0 - 0.47), V(-X0 + 0.46, y - 0.15, z0 - 0.47), V(-X0 + 0.46, y + 0.03, z0), V(X0 - 0.7, y + 0.03, z0), k % 2 ? C(0x7e6448) : C(0x8a7050), false); B.quad(m, V(-X0 + 0.46, y - 0.18, z0 - 0.47), V(X0 - 0.7, y - 0.18, z0 - 0.47), V(X0 - 0.7, y, z0), V(-X0 + 0.46, y, z0), C(0x4a3a2a), false); } };
    const pillow = (B, m) => B.lump(m, X0 + 0.24, H + 0.09, 0, 0.17, 0.075, 0.27, C(0xeae4d2), { n: 7, rings: 1, cut: 0, jitter: 0.08 });
    const beds = { // over him to the ankles; thrown back, as he got up; and folded at the foot of it
      down: (B, m) => { frame_(B, m); pillow(B, m); B.lump(m, 0.3, H + 0.11, 0, 0.5, 0.18, 0.33, wool, { n: 9, rings: 2, cut: 0, jitter: 0.05, dark: 0.6 }); B.box(m, 0.36, H + 0.04, -D / 2 + 0.02, 0.86, 0.02, 0.05, wool2, { solid: false }); },
      up: (B, m) => { frame_(B, m); pillow(B, m); B.lump(m, 0.5, H + 0.08, 0.2, 0.32, 0.11, 0.2, wool, { n: 8, rings: 2, cut: 0, jitter: 0.25, dark: 0.55, seed: 4 }); B.lump(m, 0.74, H - 0.06, 0.02, 0.13, 0.14, 0.2, wool, { n: 7, rings: 1, cut: 0, jitter: 0.2, seed: 6 }); },
      made: (B, m) => { frame_(B, m); pillow(B, m); B.box(m, 0.56, H + 0.06, 0, 0.38, 0.1, 0.56, wool, { solid: false }); B.box(m, 0.56, H + 0.115, 0, 0.1, 0.052, 0.57, wool2, { solid: false }); } };
    const keys_ = (B, m) => { const n = 9, r = 0.085; for (let i = 0; i < n; i++) { const p = (k) => V(Math.sin(k / n * TAU) * r, Math.cos(k / n * TAU) * r - r, 0); B.limb(m, p(i), p(i + 1), 0.012, 0.012, C(0x8a8a84), { n: 3 }); } [[-0.5, 0.17, 0xc8a04a], [-0.12, 0.23, 0x9a9890], [0.25, 0.15, 0xb8863a], [0.6, 0.2, 0x84847e]].forEach(([a, l, c]) => { const x = Math.sin(a) * r, y = -r - Math.cos(a) * r; B.limb(m, V(x, y, 0), V(x + a * 0.05, y - l, 0.01), 0.014, 0.012, C(c), { n: 3 }); B.box(m, x + a * 0.05 + 0.024, y - l, 0.01, 0.05, 0.04, 0.014, C(c), { solid: false }); }); };
    const g = new THREE.Group(), at_ = (m, p) => { m.position.copy(p).setY(lib.height(p.x, p.z)); g.add(m); return m; }, bed = {}; for (const k in beds) at_((bed[k] = small(beds[k])), COT);
    const LAMP_ = V(-0.92, 0, -0.62), STICK = V(-1.02, 0, 0.1), grave = at_(small((B, m) => { // she's a small beast to dig for, and so was he
      B.lump(m, 0, -0.06, 0, 0.78, 0.36, 0.44, C(0x6a9a3c), { n: 10, rings: 2, cut: 0, jitter: 0.07, dark: 0.7, light: 1.12, seed: 2 }); for (let k = 0; k < 9; k++) { const a = k * 2.4, r = 0.3 + (k % 3) * 0.2; B.limb(m, V(Math.cos(a) * r, 0.18 - r * 0.16, Math.sin(a) * r * 0.6), V(Math.cos(a) * r * 1.12 + 0.02, 0.36 - r * 0.16, Math.sin(a) * r * 0.66), 0.03, 0.004, C(k % 2 ? 0x86b44a : 0x5a8a34), { n: 3 }); }
      B.limb(m, V(STICK.x, -0.2, STICK.z), V(STICK.x + 0.05, 1.12, STICK.z), 0.034, 0.026, C(0x8a6a44), { n: 5 }); B.limb(m, V(STICK.x + 0.045, 0.98, STICK.z), V(STICK.x + 0.045, 1.04, STICK.z - 0.17), 0.018, 0.014, C(0x8a6a44), { n: 4 });
      for (const y of [0, 0.3]) B.stem(m, LAMP_.x, y, LAMP_.z, 0.12, 0.12, 0.04, C(0x5c5f66), { n: 7, solid: false, cap: true }); for (const q of [0, 1, 2]) { const a = q * 2.1; B.limb(m, V(LAMP_.x + Math.cos(a) * 0.1, 0.03, LAMP_.z + Math.sin(a) * 0.1), V(LAMP_.x + Math.cos(a) * 0.1, 0.31, LAMP_.z + Math.sin(a) * 0.1), 0.012, 0.012, C(0x5c5f66), { n: 3 }); } B.limb(m, V(LAMP_.x - 0.1, 0.34, LAMP_.z), V(LAMP_.x, 0.47, LAMP_.z), 0.012, 0.012, C(0x5c5f66), { n: 3 }); B.limb(m, V(LAMP_.x, 0.47, LAMP_.z), V(LAMP_.x + 0.1, 0.34, LAMP_.z), 0.012, 0.012, C(0x5c5f66), { n: 3 }); }), REST);
    const posies = at_(small((B, m) => { for (let k = 0; k < 11; k++) { const a = k * 2.4 + 0.4, r = k < 8 ? 0.26 + (k % 4) * 0.15 : 0.95 + (k % 2) * 0.14, x = Math.cos(a) * r, z = Math.sin(a) * r * (k < 8 ? 0.6 : 0.75), y = k < 8 ? 0.3 - r * r * 0.42 : 0; for (let q = 0; q < 4; q++) { const b = q * 1.57 + k; B.limb(m, V(x, y - 0.02, z), V(x + Math.cos(b) * 0.12, y + 0.05, z + Math.sin(b) * 0.12), 0.034, 0.012, C(0x6aa84a), { n: 3 }); } for (let q = 0; q < 3; q++) { const b = q * 2.1 + k * 0.7, u = x + Math.cos(b) * 0.055, w = z + Math.sin(b) * 0.055; B.lump(m, u, y + 0.1 + (q % 2) * 0.03, w, 0.05, 0.018, 0.05, C(0xf6eea0), { n: 5, rings: 1, cut: 0, jitter: 0, dark: 0.95 }); B.lump(m, u, y + 0.115 + (q % 2) * 0.03, w, 0.016, 0.014, 0.016, C(0xe8b838), { n: 4, rings: 1, cut: 0, jitter: 0 }); } } }), REST);
    const flame_ = (x, y, z, rx, ry) => { const B = new Builder(); B.lump(WICK, x, y, z, rx, ry, rx, C(0xffd070), { n: 5, rings: 1, jitter: 0, dark: 0.9, peak: 0.6 }); const m = new THREE.Mesh(B.meshes()[0].geometry, WICK); return { mesh: m, a: 0, b: m.geometry.attributes.position.count, was: m.geometry.attributes.color.array.slice(), k: 1 }; };
    const wick = flame_(X0 - 0.38, 0.67, 0.02, 0.032, 0.075), glass = flame_(LAMP_.x, 0.17, LAMP_.z, 0.075, 0.12), halo = glows(1, 0xffb050); at_(wick.mesh, COT); at_(glass.mesh, REST); g.add(halo);
    const keys = small(keys_), rig = makeBeast('mouse', { size: 1.06, fur: 0xaaa298, pink: 0xd8a89c, cloth: 0x3a4e66, coat: 0x34465a, belt: 0x4a3a2a, old: 0.7, thin: 0.9 }), b = { id: 'porter', rig, h: 3, t: 0, pos: rig.root.position, face: 0, act: { a: null }, s: { speed: 0, run: 0, act: null, look: undefined }, path: null, up: null, eats: false }; rig.root.rotation.order = 'YXZ'; g.add(rig.root); g.visible = false; layer.add(g);
    const F_ = new Builder(); F_.feelBox(COT.x, y0, COT.z, W + 0.1, H + 0.1, D); F_.feelBox(COT.x + X0 - 0.38, y0, COT.z, 0.4, 0.6, 0.4); for (const x of [X0 - 0.5, -X0 + 0.26]) F_.feelBox(COT.x + x, y0, COT.z - D / 2 - 0.26, 0.14, 1.7, 0.14); X.ground.push({ bvh: F_.bvh(), on: () => G.at() === LIBRARY });
    return (bunk = { g, bed, grave, posies, keys, wick, glass, halo, b, how: '' });
  }
  /** What's to be seen of him now: 'down' lying, 'up' sitting, 'table', or 'made', when he's done with it. */
  function dying() {
    if (play?.id === 'lull' && !play.morning) return 'down'; if (asleep()) return 'made';
    if (state() === 'rung' && !over()) return play && play.id !== 'ending' && !(play.id === 'supper' && play.t > ALONE + 9) ? 'up' : 'table'; // up, at least, for the bell. And then he was there when they looked: nobeast saw him come
    const w = body.s.weeks || 0, q = body.flag('story/porter'); return q?.[0] === w && q[1] ? 'up' : 'down';
  }
  let passed = false, wend_ = null; // she has come by him this week, and gone on
  // Whoever of the folk is on the way to her with news as a scene begins (people.js, runner) is put by till it's over: it ran in between the lens and her face (12-26).
  const late_ = [];
  function strays(on) {
    if (!on) { while (late_.length) late_.pop().visible = true; return; } const cast = X.sys.people?.cast || [], l = cast.find((b) => b.rig?.root.parent)?.rig.root.parent;
    for (const o of l?.children || []) if (o.visible && o.children.some((m) => m.isSkinnedMesh) && !cast.some((b) => b.rig?.root === o)) { o.visible = false; late_.push(o); }
  }
  function porter_(dt) {
    const here = G.at() === LIBRARY, d = Math.hypot(P.pos.x - COT.x, P.pos.z - COT.z), eye_ = Math.hypot(camera.position.x - COT.x, camera.position.z - COT.z); if (!bunk && (!here || eye_ > 46)) return;
    if (here && asleep() && !play) (wend_ ||= X.sys.people?.cast?.find((o) => o.id === 'npc/wend'))?.rig?.show?.('lantern', false); // (it's his that's standing there)
    const w = body.s.weeks || 0, q = body.flag('story/porter'), up = q?.[0] === w && q[1];
    if (!play && !up && here && d < 15 && P.mode === 'walk') { v3.set(COT.x, 0.8, COT.z).project(camera); if (d < 5 || (v3.z < 1 && Math.abs(v3.x) < 0.95 && Math.abs(v3.y) < 1)) passed = w + 1; }
    if (passed === w + 1 && !up && (!here || d > 32)) { passed = false; body.flag('story/porter', [w, 1]); }
    const K = porch(), how = dying(), b = K.b, j = b.rig.j, lies = how === 'down'; if (how !== K.how && !(play || (X.fade || 0) > 0.9 || d > 30 || !here || !K.how)) return pose_(dt); // (not while she's looking)
    if (how !== K.how) { K.how = how; for (const k in K.bed) K.bed[k].visible = k === (how === 'table' ? 'up' : how); K.grave.visible = K.glass.mesh.visible = how === 'made'; b.rig.root.visible = how !== 'made'; K.keys.removeFromParent(); K.keys.visible = true; K.keys.scale.setScalar(1); K.keys.rotation.set(0, 0, 0);
      if (how === 'made') { K.g.add(K.keys); K.keys.position.set(REST.x - 0.975, lib.height(REST.x, REST.z) + 1.0, REST.z - 0.06); K.keys.rotation.y = 0.5; K.keys.scale.setScalar(1.3); } else if (how === 'table') { K.g.add(K.keys); K.keys.position.set(PLACE.x - 0.98, T.y + 0.035, PLACE.z + 0.26); K.keys.rotation.set(-Math.PI / 2, 0, 0.9); } else { j.hips.add(K.keys); K.keys.position.set(0.17, 0.03, 0.1); K.keys.rotation.y = 0.9; }
      if (lies) { b.rig.root.rotation.set(-Math.PI / 2, Math.PI / 2, 0); b.pos.set(COT.x + 0.42, lib.height(COT.x, COT.z) + 0.61, COT.z); } else if (how === 'up') { b.rig.root.rotation.set(0, Math.PI - 0.12, 0); b.pos.set(COT.x - 0.12, lib.height(COT.x, COT.z) + 0.42, COT.z - 0.26); } else { b.rig.root.rotation.set(0, -Math.PI / 2, 0); b.pos.copy(PLACE); }
      b.act.a = lies || how === 'made' ? null : 'sit'; b.s.act = b.act.a ? b.act : null; }
    pose_(dt);
    function pose_(dt_) {
      const n = X.sky.night || 0, out_ = play?.id === 'lull' && play.t > OUT_ ? Math.max(0, 1 - (play.t - OUT_) * 3.2) : 1, lit = K.how === 'down' ? out_ : K.how === 'made' ? 0.2 + 0.8 * Math.min(1, n * 2) : 0;
      K.g.visible = here && eye_ < 48; if (!K.g.visible) return; burn(K.wick, K.how === 'down' ? Math.round(out_ * 12) / 12 : 0); if (K.how === 'made') burn(K.glass, Math.round(lit * 12) / 12); K.posies.visible = K.how === 'made' && X.sky.season === 'season/spring';
      const lamp = K.how === 'made' ? K.glass.mesh : K.wick.mesh, hw = lit * (K.how === 'made' ? n * 1.5 : 0.5 + n * 0.55) * (1 + 0.05 * Math.sin(X.time * 7.3) + 0.03 * Math.sin(X.time * 17)); K.halo.visible = hw > 0.05; if (K.halo.visible) { if (!lamp.geometry.boundingSphere) lamp.geometry.computeBoundingSphere(); v2.copy(lamp.geometry.boundingSphere.center).add(lamp.position); K.halo.setMatrixAt(0, m1.compose(v2, camera.quaternion, v3.set(hw, hw, 1))); K.halo.instanceMatrix.needsUpdate = true; K.halo.material.opacity = 0.7; }
      if (!b.rig.root.visible) return; b.t += dt_; b.rig.pose(dt_, b.s); const t = b.t;
      if (K.how === 'down') { for (const k of ['chest', 'neck']) j[k]?.rotation.set(0, 0, 0); const br = Math.sin(t * 0.9) * 0.025 * out_; arms(j, -0.42 + br, 0.12, -1.55, -0.34 + br, -0.12, -1.6); j.armL.rotation.y = -1.15; j.armR.rotation.y = 1.15; if (j.head) j.head.rotation.set(0.2, 0, 0); const toe = play ? 0 : Math.max(0, Math.sin(t * 0.8)) ** 24 * Math.sin(t * 9) * 0.22; for (const [l, k] of [['legL', 1], ['legR', -1]]) if (j[l]) j[l].rotation.set(0, 0, k * (0.05 + toe * (k > 0))); for (let i = 0; j[`tail${i}`]; i++) j[`tail${i}`].rotation.set(i ? 0 : -1.3, i ? 0.2 : 1.1, 0); } // (now and then a toe)
      else if (K.how === 'up') { arms(j, -0.62, -0.1, -0.5, -0.62, 0.1, -0.5); if (j.chest) j.chest.rotation.x += 0.22; if (j.head) { j.head.rotation.x += 0.46 + Math.sin(t * 0.7) * 0.02; j.head.rotation.y *= 0.15; } for (const l of ['shinL', 'shinR']) if (j[l]) j[l].rotation.x = 1.25; const toe = Math.max(0, Math.sin(t * 0.55)) ** 12 * 0.3; if (j.shinL) j.shinL.rotation.x -= toe; }
      else if (j.head) j.head.rotation.x += 0.12;
    }
  }
  // ---- her rope, let down. The ringer's rope is tied back to the leg of the frame (land.js); this is the nettle one, and
  // from the last card on it hangs where somebeast left it, its end going round a little. That's all there is to say she can
  // be rung again. When she has been, it's let down of an evening: one stroke, a few heads come up, and nothing in the world
  // has changed.
  const TIP = V(TOPR.x - 0.3, F.y + 0.34, TOPR.z + 0.1), tip = V(0, 0, 0); let slack = 0, tug = -1, asks = 0, hung = false, rag = null;
  const evening = () => X.sky.hour > (X.sky.dusk || 18) - 1.3 || X.sky.hour < 3.5;
  const mayToll = () => state() === 'rung' && !!body.flag('story/ended') && asleep() && evening() && !X.sys.combat?.inFight;
  function rope(dt) {
    if (rag) rag.visible = false; if (play || casting) { slack = 0; asks = 0; return; } // a scene has the cord for its own
    if ((asks -= dt) <= 0) { asks = 1; hung = G.at() === LIBRARY && (mayLull() || mayToll()); }
    if (!slack && hung) X.sys.sound?.cue?.('letdown', {}, TIP); slack = Math.max(0, Math.min(1, slack + (hung || tug >= 0 ? dt : -dt) * 0.7)); cord.visible = slack > 0; if (!cord.visible) return;
    const t = X.time, fall = sm(slack), g = 0.16 + 0.12 * Math.sin(t * 0.31); tip.set(TIP.x + Math.sin(t * 1.15) * g, TOPR.y - (TOPR.y - TIP.y) * fall, TIP.z + Math.cos(t * 0.97) * g * 1.5); let k = 0;
    if (tug >= 0) { tug += dt; k = tug < 0.5 ? sm(tug / 0.5) : tug < 1.15 ? 1 : 1 - sm((tug - 1.15) / 0.7); if (tug > 0.62 && tug - dt <= 0.62) toll(); if (tug > 5.5) { tug = -1; X.page.root.rotation.x = 0; } v3.set(P.pos.x + Math.sin(P.face) * 0.34, P.pos.y + 1.25 - 0.5 * k, P.pos.z + Math.cos(P.face) * 0.34); tip.lerp(v3, k); } S.heave = k; // in her hands, and let go
    for (let i = 0; i <= links; i++) { const u = i / links, q = u * u; knots[i].set(TOPR.x + (tip.x - TOPR.x) * (k ? u + (q - u) * (1 - k) : q), TOPR.y + (tip.y - TOPR.y) * u, TOPR.z + (tip.z - TOPR.z) * (k ? u + (q - u) * (1 - k) : q)); knots[i].x += Math.sin(t * 1.9 + i * 0.5) * 0.03 * u * (1 - k); } string();
    if (!rag) { rag = small((B, m) => { B.stem(m, 0, -0.34, 0, 0.13, 0.05, 0.3, C(0xf4ead0), { n: 5, solid: false }); B.lump(m, 0, 0, 0, 0.1, 0.09, 0.1, C(0xf4ead0), { n: 6, rings: 1, jitter: 0 }); }); layer.add(rag); } rag.visible = true; rag.position.copy(knots[links]); rag.rotation.set(Math.cos(t * 0.97 - 0.7) * 0.3, t * 0.4, Math.sin(t * 1.15 - 0.7) * 0.3); // a rag on the end of it, so it isn't trodden on: and that's what's seen to move, from the table
  }
  function toll() { // a head here and a head there, and back to whatever it was
    pull(1.9); X.shake = 0.12; X.sys.sound?.toll?.({ vol: 0.42, dur: 9 }); prick(bellAt(), 2.8, false); if (loft) X.sys.moments?.daws?.(5);
  }
  function glance() { const b = (X.sys.people?.cast || []).find((o) => o.id === 'npc/delve'), h = b?.rig?.root.visible && b.heed < 0.3 && b.rig.j.head, u = X.time % 8.5; if (!h || u > 2.6) return; const k = sm(u / 0.5) * (1 - sm((u - 1.9) / 0.6)) * (1 - b.heed), p = b.rig.root.position, B = bellAt(), a = Math.atan2(B.x - p.x, B.z - p.z) - b.face; h.rotation.y += (Math.max(-1.2, Math.min(1.2, Math.atan2(Math.sin(a), Math.cos(a)))) - h.rotation.y) * k; h.rotation.x += ((loft ? -0.8 : -0.55) - h.rotation.x) * k; }
  function stroke() { if (tug >= 0 || play) return; tug = 0; P.face = Math.atan2(TIP.x - P.pos.x, TIP.z - P.pos.z); X.sys.combat?.act?.('brace', 1.5); }
  let pale = 0; // a step or two in the dark, for the sky to be let go of the night and given the morning (sky.js, nightfall)

  // ---------------------------------------------------------------- the first evening: a jackdaw on the tower's edge
  // It calls once, over their heads, and there's the top of the tower against the stars.
  let daw = null, dawT = 0;
  function jackdaw(dt) {
    const on = state() === 'rung' && !!body.flag('story/daw') && !asleep() && !over() && !play; if (!on) { if (daw) daw.root.visible = false; return; }
    if (!daw) { daw = makeBeast('jackdaw', { size: 1.7, shadow: false }); layer.add(daw.root); const t = lib.tower || { x: 12, z: 0, top: 22 }, a = Math.atan2(HERS - t.x, T.z - t.z); let y = -1; for (const q of [0, 0.1, -0.1, 0.2, -0.2]) { const h = X.floorBelow(t.x + Math.sin(a + q) * 5.25, t.top + 5, t.z + Math.cos(a + q) * 5.25, 8); if (h && h.point.y > y + 0.05) { y = h.point.y; daw.root.position.copy(h.point); } } /* on a merlon, whichever's nearest her table */ if (y < 0) daw.root.position.set(t.x, t.top, t.z); daw.root.rotation.y = a; }
    dawT += ui.modal ? 0 : dt; const up_ = P.pos.y > 15 && Math.hypot(P.pos.x - daw.root.position.x, P.pos.z - daw.root.position.z) < 4; if (up_) { body.flag('story/daw', 0); daw.root.visible = false; X.sys.sound?.cue?.('daw', {}, daw.root.position); return; } // she's come up: it goes
    daw.root.visible = true; const call = dawT > 9 && dawT < 9.9; if (call && !daw.said) { daw.said = true; X.sys.sound?.cue?.('daw', {}, daw.root.position); }
    daw.pose(dt, { speed: 0, run: 0, act: call ? { a: 'call', k: (dawT - 9) / 0.9 } : null, look: Math.sin(dawT * 0.7) * 0.7 }); if (call && daw.j?.head) daw.j.head.rotation.x -= 0.5;
  }

  // ================================================================ three falls to the same one
  // When she wakes from the same captain for the third time, one she has fed has got up from Tamsin's table, and it comes and
  // sits by the fire with her. Nobeast sent it. It says what they say when they come, once she's on her feet (companions.js),
  // and it walks with her till she sends it home. The once for each captain, if there's room beside her.
  const CAME = 'story/came', fell = (foe) => subjects((s, p, v) => s.startsWith('event/fall') && p === 'to' && v.some((x) => x.node === foe)).length; let came = null;
  bus.on('wake', ({ event }) => {
    came = null; const foe = event && G.one(event, 'to'), K = X.sys.companions, had = body.flag(CAME) || {}; if (!K || !foe?.startsWith('captain/') || had[foe] || beaten(foe.slice(8)) || fell(foe) < 3) return;
    const hurt = body.flag('company/hurt') || {}, laid = (body.flag('company') || []).find((id) => hurt[id]), knows = K.walked(), rank = (id) => (knows.includes(id) ? 0 : id.startsWith('member/') ? 1 : 2); // first whoever has been out with her before
    const [id] = [...K.all.keys()].filter((q) => /^(member|captain)\//.test(q) && K.can(q) && !hurt[q] && !K.who().includes(q)).sort((p, q) => rank(p) - rank(q) || (p < q ? -1 : 1)); if (!id) return;
    let on = K.join(id); if (!on && laid) { K.stay(laid); on = K.join(id); K.all.get(id).for = laid; } // whoever went home hurt has its supper, and this one has its place
    if (on) { came = { id, t: 0 }; body.flag(CAME, { ...had, [foe]: 1 }); } // (with a friend beside her as it is, there's no room, and nobeast comes)
  });
  function comes(dt) {
    const b = X.sys.companions?.beside?.(came.id), l = b?.lines?.with?.[0]; if (!l || (came.t += dt) > 40) { came = null; return; }
    if (came.t > 1.2 && !X.sys.murmur?.now && X.murmur?.({ id: `company/${came.id}/with`, who: came.id, text: l, r: 16, rank: 2, through: true, over: true, up: 1.3 * (b.K?.wear?.size || 1.1) }) !== false) came = null;
  }

  // ================================================================ what a system gives back
  let out_ = false; // Tally's ledger has been had down off its shelf, for the supper
  let shelving = false; bus.on('find', ({ id, kind }) => { if (id === LEDGER && kind === 'shelved') shelving = true; });
  let first = true, seenCast = state() === 'cast' || state() === 'rung', pending = false, eighth = false;
  bus.on('company', () => { if (first || play) return; besiege(); if (state() === 'rung') table(); });
  bus.on('fired', ({ f }) => { if (f.machine === BELL && f.transition === 'cast' && !play && !casting) casting = pending = true; else if (f.machine === BELL && f.transition === 'receive8') { eighth = true; body.flag('story/eighth', 1); } }); // Delve did it, in the middle of a talk: the scene comes when he's done
  hang(); // the title's a picture of the world as it is, and nothing's been stepped yet: the tower stood empty behind it every winter after the supper (12-27)
  return {
    cast, shelve, ring, lull, WORDS, sounds: true, get sounding() { return knell ? { n: knell.n, t: knell.t } : null; }, days: () => day, outs: () => [...mine.values()].filter((b) => b.far && b.rig.root.visible).map((b) => [...b.pos.toArray(), b.id]), get stool() { return sitting(); }, get scene() { return play ? play.id : close; }, get table() { return seated; }, get keepers() { return keepers; },
    /** Where one of them is standing at the gates, or null: companions.js asks, so she can have it walk with her from there. */
    where: (id) => keepers.find((b) => b.id === id)?.pos || null,
    /** Whoever's drawn here in place of the one that sits: { rig, pos }, or null. main.js holds the lens on its face while it speaks. */
    drawn: (id) => { const m = id === 'captain/tally' && mending?.rig.root.visible ? mending : mine.get(id); return m?.rig.root.visible ? { rig: m.rig, pos: m.rig.root.position } : null; },
    prompt() {
      if (play || casting || X.sys.combat?.inFight || G.at() !== LIBRARY) return null;
      const st = state(); if (st !== 'n8' && st !== 'cast' && st !== 'rung') return null;
      const d = Math.hypot(P.pos.x - F.x, P.pos.z - F.z), w = X.sys.people?.where?.('npc/delve'), by = w ? Math.hypot(P.pos.x - w.x, P.pos.z - w.z) : 99;
      if (st === 'n8') return (d < 5 || by < 3) && mayCast() ? { text: say(WORDS.speak, { who: delve() }), rank: 1.6, d: Math.min(d, by), go: () => { cast(); } } : null;
      if (st === 'rung') {
        const r = Math.hypot(P.pos.x - TIP.x, P.pos.z - TIP.z), rope_ = tug >= 0 || !(r < 3 || (d < 4.6 && !asleep())) ? null : mayLull() ? { text: WORDS.again[0], rank: 1.6, d: r, at: V(TIP.x, F.y + 1.4, TIP.z), go: () => { lull(); } } : mayToll() ? { text: WORDS.again[0], rank: 1.15, d: r, at: V(TIP.x, F.y + 1.4, TIP.z), go: () => stroke() } : null; if (rope_?.rank > 1.5) return rope_;
        const n_ = mayNail() ? Math.hypot(P.pos.x - LADDER[0], P.pos.z - LADDER[1] + 1.5) : 9, list = [rope_, byPrompt(), n_ < 1.9 && { text: WORDS.nail[0], rank: 1.6, d: n_, at: V(LADDER[0], 2.1, LADDER[1] - 1), go: () => nail() }, ...word()].filter(Boolean).sort((p, q) => q.rank - p.rank || p.d - q.d); if (over() || !body.flag('story/ended')) return list[0] || null;
        const a = Math.hypot(P.pos.x - (HERS - 1.0), P.pos.z - (T.z + 0.4)), c = Math.hypot(P.pos.x - STOOL.x, P.pos.z - STOOL.z), s_ = sitting();
        if (rue && a < 2) list.push({ text: WORDS.pages[0], rank: a < 1.5 && Math.cos(Math.atan2(HERS - 1 - P.pos.x, T.z + 0.4 - P.pos.z) - P.face) > 0.6 ? (body.flag('story/pages') ? 1.58 : 1.7) : 1, d: body.flag('story/pages') ? a : a * 0.4, at: V(HERS - 1, 1, T.z + 0.4), go: () => read() });
        if (!s_ && c < 1.7 && P.pos.y < 1) list.push({ text: WORDS.sit[0], rank: 1, d: c, at: V(STOOL.x, 0.8, STOOL.z), go: () => sitDown() });
        return list.sort((p, q) => q.rank - p.rank || p.d - q.d)[0] || null;
      }
      const r = Math.hypot(P.pos.x - TIP.x, P.pos.z - TIP.z); if ((d > 4.6 && r > 3) || !beaten('tally')) return null;
      return !first_() && mayRing() ? { text: WORDS.ring[0], rank: 1.6, d, go: () => { ring(); } } : null; // (atHer: till the ledger's put by, he says so)
    },
    line: () => (play && asked > 0 ? WORDS.pass[0] : ''),
    murmur: () => (play || casting || after || G.at() !== LIBRARY ? null : says()),
    chronicle(f) {
      const p = f.params;
      if (f.machine === BELL && f.transition === 'ring') return say(WORDS.chron.ring);
      if (f.machine === 'custom/striking') return ''; // nor of a blow, nor of there having been none
      if (f.machine === 'custom/lulling' || (f.machine === 'custom/supper' && f.transition === 'goHome')) return ''; // nobeast says anything
      if (f.machine !== 'custom/supper') return undefined;
      const W = WORDS.chron, cap = (id) => X.named(id);
      switch (f.transition) {
        case 'bring': return say(W.bring, { crew: cap(p.crew), grain: G.one(p.grain, 'name') || X.thing(p.grain) });
        case 'come': case 'comeAgain': return loud.has(p.member) ? say(W.come, { crew: cap(p.crew) }) : '';
        case 'comeAlso': case 'comeWith': return p.member.startsWith('folk/') ? say(W.also, { who: G.one(p.member, 'name') || cap(p.member) }) : '';
        case 'sit': return say(W.sit, { who: cap(p.captain) });
        case 'open': return say(W.open, { book: G.one(p.book, 'name') || X.thing(p.book) });
      }
      return '';
    },
    sync() { hang(); putBy(); bowls(); leavings(); if (!first) besiege(); if (!play || play.id === 'ending') table(); },
    update(dt) {
      if (first) { // the first step: whatever the world is halfway through, go on with
        first = false; if (state() === 'rung' && !body.flag('story/ended')) { if (left().length) supper(); else ending(); } else { eighth ||= !!body.flag('story/eighth') && mayCast() && G.at() === LIBRARY; besiege(); table(); } // (shut with all eight in his hands and none of them in the fire: he's been waiting. Up at the Granary without her, the fox can't be fought)
      }
      if (shelving && !ui.modal && !play) { shelving = false; shelve(); }
      atHer(dt); if (bid && !play && Math.hypot(P.pos.x - F.x, P.pos.z - F.z) < 8) { bid = false; const w = says(); if (w?.id === 'delve/ring') X.murmur?.({ ...w, over: true }); }
      if (pale > 0 && --pale === 2) X.sky.hour = 22.8; else if (pale === 1) X.sky.hour = (X.sky.morning || 7) + 0.4;
      if (!play && !X.paused) loose += dt; if (stool) armsOff(); rope(dt); if (rue && !X.paused) writes(dt); if (!play || play.morning) { if (over()) capDay(dt); } jackdaw(dt);
      if (knell && !play && !casting && !ui.modal && !X.paused && !(knell.n === 8 && mayCast())) lays(null);
      if (telling) tells(dt); lets(); feels(dt); pacifies(dt); ties(); if (guests) guestly(dt);
      if (pending && !ui.modal && !play) { pending = false; foundry(true); } else if (eighth && !ui.modal && !play) { eighth = false; cast(); } // the last piece is in his hands: he doesn't wait
      if (play) run(dt); else if (after && (wait -= dt) <= 0) { const f = after; after = null; f(); }
      if (food) setting(dt); porter_(dt); if (play || late_.length) strays(!!play);
      if (play || dark > 0) { X.fade = dark; dark = Math.max(0, dark - dt * 1.7); }
      posts(); if (came && !play && !X.paused && !ui.modal) comes(dt);
      // Mercy, swinging: a slow pendulum, and her tongue a little behind her
      if (mercy.visible && (Math.abs(swing) > 1e-3 || Math.abs(swingV) > 1e-3)) { swingV += (-5.2 * swing - 0.32 * swingV) * dt; swing += swingV * dt; mercy.rotation.x = swing; clap.rotation.x = -swing * 0.7 - swingV * 0.08; }
      if (loft) bronze.emissive.setHex(0x201608).lerp(DUSK, 0.75 * (X.sky.night || 0)); // told from the sky, of a night
      const rung = state() === 'rung'; let n = 0;
      for (const b of mine.values()) { if (!b.rig.root.visible) continue; const d = Math.hypot(b.pos.x - camera.position.x, b.pos.z - camera.position.z); if (d > 70) continue;
        if (d > 32 && (b.skip = (b.skip || 0) + 1) % 3) { b.owed = (b.owed || 0) + dt; } else { live(b, dt + (b.owed || 0)); b.owed = 0; } if (n < MAXS) { m1.makeScale(b.rig.wide ? b.rig.wide * 2.1 : 1, 1, b.rig.wide ? b.rig.wide * 2.1 : 1).setPosition(b.pos.x, (b.act.a === 'sit' && !b.path ? 0 : b.pos.y) + 0.04, b.pos.z); shades.setMatrixAt(n++, m1); } }
      shades.count = n; if (n) shades.instanceMatrix.needsUpdate = true;
      for (const b of lent.values()) if (b.rig.root.visible) live(b, dt);
      if (play?.walkers) for (const b of play.walkers) if (b.cap && (!b.done || b === porter) && b.rig.root.visible) live(b, dt);
      for (const e of extra.values()) e.pose(dt, { speed: 0, run: 0, act: SITS });
      if (rung && !over()) for (const id in STAND_IN) if (capOf(id)?.restAt === LIBRARY) capHome(id);
      // crews.js draws the ones who've come home as it always has, and companions.js the ones who walk with her; where this file has one, they don't
      if (rung || keepers.length || play) for (const q of X.crews.beasts.values()) if (!q.loyal && mine.get(q.m)?.rig.root.visible) q.f.g.visible = false; else if (rung && q.place === LIBRARY) q.f.g.visible = false;
      if (play) for (const id of along()) if (!X.crews.asleep && (mine.get(id)?.rig.root.visible || play.id !== 'cast')) { const c = X.sys.companions.beside(id); if (c?.rig) c.rig.root.visible = false; }
    },
    draw(dt) { alight(); const down = play?.id === 'supper' || play?.id === 'ending'; if (down || out_) { out_ = down; const b = spine(); if (b) b.visible = !down && G.at(LEDGER) === LIBRARY; } // while the fox's book's on the table there's a gap where it was
      if (ears.length) listens(dt || 1 / 60); // leaning on the rope: over the top of the pose, which main.js has only now made
      if (S.heave > 0) { X.page.root.rotation.x = -0.34 * S.heave; for (const b of [...lent.values(), ...mine.values()]) if (b.lean) { b.rig.root.rotation.x = b.lean; } }
      if (hung && !asleep() && !play) glance(); // Delve, now and then, up at her and back to what he was at
      if (play) { view(); seeUpdate(camera, at, false); } // (again: people.js lets go of a talk's picture slowly, and it was still letting go of it.) Nothing thins for her: a scene's lens is put where it can see
    },
  };
}
const SITS = { a: 'sit' };
