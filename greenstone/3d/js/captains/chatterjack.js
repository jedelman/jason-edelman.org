// Chatterjack, Who Takes the Shiny Things: a magpie, half as big again as he should be, who keeps the fox's ledger.
//
// Spared, he gives back what he took, and two flasks of cordial with it: he takes shiny things, and they were hers. It's the
// breath before the fox (tally.js), and she was sent on to him with nothing left (12-26).
//
// The first half of the last fight. He's in the air, and Tally, at his desk, calls the passes: a number, and that many
// swoops, a stroke lit for each. When the last has come down he's spent on the boards, and that's when to be at him
// (the magpies taught that), or when he's hanging at the pole's reach (the crows). It's One, alone; then Two; and below
// half his life Three. So by the time the fox stands up she knows how he counts. Every blow of his that lands takes
// acorns, and he has them, all of them, on a string round his neck, till he's down. Below half he goes for the shiniest thing
// she has.
//
// He can't leave a shiny thing. An acorn on the boards, and he comes down for it, hops to it and has it, and that's a second
// and a half of hers: once a round, however many she throws. She may find it out with the sling (Hollowhorn's come down for
// less); and if she hasn't one, or hasn't thought of it, he drops one himself every time he robs her, and there he is after it.
//
// A page who won't strike him needn't. It's a great weight of buttons to get off the ground, and every pass that comes down on
// nothing is a pass he has to climb out of again; and so is every acorn. He comes over lower, and lower. Her pot lid's the
// heaviest thing he ever stole: he puts it down to have both feet for the next acorn, or he just can't carry it any more.
import { makeBeast, DEMAND as D } from '../foes.js';
import { boxes, speak, mutter, grounded, WORDS as TALLY } from './tally.js';

const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x), lerp = (a, b, k) => a + (b - a) * k;
const TAKES = 20, OUT = 3.9; // acorns a blow; how high he goes before he comes down (over the pole)
const IN = 4.4, BY = 2.7, ROOM = 2; // paces she has walked in before he's down at her; this near the well she's only looking at it; and what he calls room to roll
const MOUTH = 1.7; // how wide the well is, and a paw's breadth
const HELD = 7, MOST = 14; // acorns to each one she can see on his string, and how many it will hold
export const WORDS = {
  has: (n) => `Chatterjack has ${n} of your acorns.`,  // new (v1's magpies: "The magpie has n of your acorns.")
  mine: 'Mine.',                                       // new: going for her pot lid
  lid: 'Chatterjack has your pot lid.',                // new
  again: 'Your pot lid again.',                        // new
  take: 'Take it. The book, the buttons, all of it.',  // new: down, and they're in a row on the boards in front of him
  nest: 'The nest’s up there. I was only minding it.', // new: spared
  // new: and what he gives her back when he's spared (after combat.js's "Your acorns again, all n.")
  gives: (n, k) => [n ? `Your acorns again, all ${n}.` : '', k ? `${n ? 'And ' : ''}${k > 1 ? 'two flasks' : 'a flask'} of cordial.` : ''].filter(Boolean).join(' ').replace(/^t/, 'T').replace(/^a /, 'A '),
};

const SIZE = 2.35;
function rigOf(X) {
  const { THREE } = X, rig = makeBeast('magpie', { shadow: false }), j = rig.j, base = rig.pose, mat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  const add = (to, list) => { const m = new THREE.Mesh(boxes(THREE, list), mat); j[to].add(m); return m; };
  // a thimble for a hat; a string of buttons; the fox's ledger strapped between his wings, with a spoon in the strap
  rig.hat = add('head', [[0.2, 0.05, 0.2, 0, 0.13, -0.01, 0xb8c0cc], [0.17, 0.09, 0.17, 0, 0.19, -0.01, 0xdce4ec], [0.14, 0.07, 0.14, 0, 0.26, -0.01, 0xf4f8fc]]);
  const BUTTONS = [[-0.17, 0.02, 0xd83a2a], [-0.1, -0.05, 0xf0c040], [0, -0.08, 0x3a9ad8], [0.1, -0.05, 0xf0c040], [0.17, 0.02, 0xe8e4d8]], strung = BUTTONS.map(([x, y, c]) => add('body', [[0.085, 0.085, 0.03, x, y + 0.08, 0.34, c, -0.5]]));
  const laid = BUTTONS.map(([, , c], i) => { const m = new THREE.Mesh(boxes(THREE, [[0.085, 0.03, 0.085, (i - 2) * 0.13, 0.015, 0.5, c]]), mat); rig.root.add(m); return m; });
  rig.lay = (k) => { strung.forEach((m, i) => { m.visible = i >= k; }); laid.forEach((m, i) => { m.visible = i < k; }); }; rig.lay(0); // so many of his buttons off their string and down on the boards
  const book = add('body', [[0.3, 0.09, 0.36, 0, 0.27, -0.06, 0x7a1c1c, 0.12], [0.27, 0.06, 0.34, 0.025, 0.27, -0.055, 0xf0e6c8, 0.12], [0.31, 0.1, 0.05, 0, 0.27, -0.06, 0xd8a838, 0.12], [0.035, 0.025, 0.42, -0.19, 0.3, -0.12, 0xdce4ec, 0.35], [0.09, 0.03, 0.12, -0.19, 0.39, -0.34, 0xf4f8fc, 0.35]]);
  const lid = add('legL', [[0.4, 0.4, 0.05, 0.05, -0.3, 0.06, 0x4a4e58], [0.3, 0.3, 0.07, 0.05, -0.3, 0.06, 0x6a6e78], [0.07, 0.07, 0.12, 0.05, -0.3, 0.06, 0xd8a838]]); lid.visible = false;
  // and hers, as he comes by them: strung round his neck, over the white of him, where she can see them from underneath
  const NUT = new THREE.SphereGeometry(0.052, 5, 4), string = new THREE.InstancedMesh(NUT, new THREE.MeshLambertMaterial({ color: 0xd08a34, flatShading: true }), MOST), m4 = new THREE.Matrix4(); string.count = 0; string.visible = false; string.frustumCulled = false; j.body.add(string);
  for (let i = 0; i < MOST; i++) { const row = i < 8 ? 0 : 1, n = row ? 6 : 8, a = ((i - row * 8) - (n - 1) / 2) * (row ? 0.3 : 0.27); string.setMatrixAt(i, m4.makeScale(1, 1.25, 1).setPosition(Math.sin(a) * (0.245 - row * 0.03), 0.1 - row * 0.1 - Math.cos(a) * 0.1, 0.2 + Math.cos(a) * 0.13)); }
  rig.loot = (n) => { const was = string.count; string.count = n > 0 ? Math.min(MOST, Math.ceil(n / HELD)) : 0; string.visible = string.count > 0; return was; };
  rig.has = (on) => { lid.visible = on; }; rig.book = (on) => { book.visible = on; }; rig.perched = false;
  const v = {}; let look = 0, lookT = 0;
  rig.eye = null; // something on the floor he's trying not to look at: which way it lies
  rig.pose = (dt, s) => { if (!rig.perched) { if (rig.eye !== null && !s.act?.st) s.look = rig.eye; return base(dt, s); } if ((lookT -= dt) < 0) { lookT = 0.6 + Math.random() * 1.4; look = [-1.2, -1.2, 0, 0.5][Math.floor(Math.random() * 4)]; } Object.assign(v, s); v.alt = v.speed = 0; v.look = look; base(dt, v); }; // sitting on something high isn't flying
  return rig;
}

export default (X, api) => {
  const { THREE, P, body, bus, lib } = X, land = lib.arenas['place/granary'], C0 = land.center, HAS = 'captains/took/chatterjack', gear = () => X.sys.combat.gear;
  const PERCH = new THREE.Vector3(C0.x - 1.9, C0.y, C0.z - 6.5), HIGH = 2.62; // in the low pan of the great scale, on the acorns (land.js)
  const WELL = lib.crossings?.find((c) => c.way === 'way/springhead/granary')?.by?.[1], flat = (p, q) => Math.hypot(p.x - q.x, p.z - q.z), diff = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
  const T = () => api.all.get('tally')?.m, probe = new THREE.Vector3(), ASIDE = new THREE.Vector3(C0.x - 5.2, C0.y + 0.05, C0.z - 5.2);
  let aside = null, laying = 0, own = null, was = null, passes = 0, lid = false, from = null, moved = false, stung = false, next = null, lies = null; // next: the one he'll open with, so each new thing is met alone
  let gift = null; // what he's giving her back: { t, n: acorns, k: flasks, got, g }
  let lure = null, due = true, wary = false, lidAt = 0; // an acorn on the boards; whether he's owed one yet; and he has just come down hard by a wall
  const hush = () => T()?.count().hide(), after = (n) => () => passes >= n;

  /** How shut in it is there: of eight ways off, how many meet something inside so many paces. A wall's three of them, and a corner five. */
  const eye = new THREE.Vector3(), off = new THREE.Vector3();
  function shut(p, near = ROOM) { let n = 0; eye.set(p.x, C0.y + 0.7, p.z); for (let k = 0; k < 8; k++) if (X.clearTo(eye, off.set(p.x + Math.sin(k * 0.785) * near, eye.y, p.z + Math.cos(k * 0.785) * near)) < near - 0.02) n++; return n; }

  /** How high he gets: a page who only lets him go by has him lower every time (and never so low that he isn't over her head). */
  const weary = (foe) => foe.hers === false && foe.life < foe.maxLife * 0.9; // she hasn't struck him, and it's begun to tell on him
  const up = (foe, h) => (foe.hers ? h : lerp(h, 2.2, clamp(1.15 - (1.3 * foe.life) / foe.maxLife)));
  /** So many passes, on the count. The ring's where he'll come down; between them he's up and over her again. */
  function swoops(foe, mv, dt, { way, fx, hurt }) {
    const m = mv.m, tally = T(), aim = mv.tight ? 1.5 : mv.q ? (weary(foe) ? 0.8 + 0.4 * (1 - foe.life / foe.maxLife) : 0.42) : m.aim, dive = m.dive * (weary(foe) ? 1.2 : 1);
    if (mv.q === undefined) { mv.q = 0; if (m.red) speak(X, WORDS.mine); else { tally?.call(TALLY.n[m.n]); tally?.count().set(m.n); } }
    mv.sw = 'dive';
    if (mv.stage === 0) { foe.altT = up(foe, OUT); foe.glow = 0.4; mv.land = m.rise + m.aim + dive - mv.t; if (mv.t >= m.rise) { mv.stage = 1; mv.t = 0; } }
    else if (mv.stage === 1) {
      const pen = shut(P.pos) > 3, mid = pen || mv.tight; foe.altT = up(foe, OUT); foe.glow = 0.7; mv.land = Math.max(0, aim - mv.t) + dive; foe.face = foe.to;
      const x = (mid ? clamp(P.pos.x, C0.x - 5, C0.x + 5) : P.pos.x) - foe.pos.x, z = (mid ? clamp(P.pos.z, C0.z - 3, C0.z + 3) : P.pos.z) - foe.pos.z, d = Math.hypot(x, z) || 1, st = Math.min(d / 0.3, 10); way.x = (x / d) * st; way.z = (z / d) * st; way.quick = 6; // over her; or, if she's in a corner, or the last one was hard by a wall, over the middle of the floor, and a moment longer about it (a second and a half, till 12-26, and sat in a corner with her lid up she'd beaten him)
      if (mv.t >= aim + (pen ? 0.2 : 0)) { // down: on where she's going
        mv.stage = 2; mv.t = 0; mv.tx = clamp(P.pos.x + P.vel.x * 0.2, C0.x - 8.6, C0.x + 8.6); mv.tz = clamp(P.pos.z + P.vel.z * 0.2, C0.z - 6.2, C0.z + 6.2);
        for (let k = 0; k < 2 && shut(probe.set(mv.tx, P.pos.y, mv.tz), 1.3); k++) { const u = C0.x - mv.tx, v = C0.z - mv.tz, L = Math.hypot(u, v) || 1; mv.tx += (u / L) * 0.4; mv.tz += (v / L) * 0.4; } // a pace out from whatever's at her back, so there's a way by him
        mv.tight = shut(probe.set(mv.tx, P.pos.y, mv.tz)) > 0; mv.hit = false; const h = X.floorBelow(mv.tx, P.pos.y + 1.4, mv.tz, 4); mv.ty = h ? h.point.y : foe.ground; // she's off the edge of the floor and falling: it doesn't follow her down
        mv.sx = foe.pos.x; mv.sz = foe.pos.z; mv.sy = foe.pos.y; mv.ring?.end(); mv.ring = fx.ring(probe.set(mv.tx, mv.ty, mv.tz), m.radius, dive, { red: m.red, hold: true }); foe.face = Math.atan2(mv.tx - mv.sx, mv.tz - mv.sz); bus.emit('swoop', { foe });
      }
    } else if (mv.stage === 2) {
      const k = clamp(mv.t / dive); foe.pos.x = lerp(mv.sx, mv.tx, k); foe.pos.z = lerp(mv.sz, mv.tz, k); foe.ground = foe.gy = mv.ty; foe.lift = lerp(mv.sy, mv.ty, k * k) - mv.ty; foe.vel.x = foe.vel.z = 0; foe.glow = 1; mv.land = dive - mv.t;
      if (k >= 1) {
        mv.ring.end(); mv.ring = null; foe.lift = null; foe.alt = 0; foe.glow = 0; mv.t = 0; mv.q++; probe.set(mv.tx, mv.ty + 0.15, mv.tz); fx.burst(probe, 12, 0xc8a868, { speed: 4, size: 0.1 }); X.shake = Math.max(X.shake, 0.3);
        if (!m.red) { tally?.count().hit(); tally?.tick(mv.q - 1, foe.pos); }
        if (Math.hypot(P.pos.x - mv.tx, P.pos.z - mv.tz) < m.radius + 0.28 && Math.abs(P.pos.y - mv.ty) < 1.4) {
          const r = hurt(m.dmg, probe.set(mv.tx - Math.sin(foe.face) * 0.6, mv.ty, mv.tz - Math.cos(foe.face) * 0.6), { knock: 4, red: m.red, demand: m.demand, foe });
          if (r === 'hit') { foe.steal(); if (m.red) take(); }
        } else { mv.near = Math.hypot(P.pos.x - mv.tx, P.pos.z - mv.tz); foe.went?.(m.radius); }
        if (foe.mv !== mv) return false; // turned aside by a parry: he's already reeling
        if (mv.q < m.n) mv.stage = 1; else { mv.stage = 3; foe.altT = 0; }
      }
    } else { mv.land = 99; foe.altT = 0; mv.sw = 'stagger'; mv.st = undefined; if (lid && !foe.hers && passes >= lidAt + 2 && mv.t > 0.5) drop(foe); if (mv.t >= m.r) { passes++; wary = mv.tight; return true; } }
    return false;
  }
  const S = (id, n, o) => ({ id, t: 'custom', run: swoops, n, rise: 0.45, aim: 0.8, dive: 0.37, r: 1.65, radius: 1.35, dmg: 30, maxD: 14, cd: 0.5, demand: D.window, w: 99, ...o });
  const moves = [
    S('one', 1, { when: () => passes < 2 || passes % 3 === 2, cd: 1 }),
    S('two', 2, { when: after(1) }),
    S('three', 3, { phase: 2, cd: 2, r: 2.2 }),
    S('snatch', 1, { phase: 2, red: true, demand: D.roll, dmg: 24, aim: 1.05, cd: 13, r: 1.7, when: () => !lid }),
    { id: 'peck', t: 'melee', low: true, w: 0.75, a: 0.12, r: 1.15, reach: 2.2, arc: 1.4, dmg: 26, step: 1.2, maxD: 3.2, cd: 6, sw: 'T', demand: D.parry, when: after(2) },
    { id: 'feathers', t: 'volley', w: 0.8, r: 0.6, n: 5, spread: 0.8, speed: 12, dmg: 16, proj: 'feather', minD: 0.8, maxD: 13, cd: 6, demand: D.shots, when: after(2) },
    { id: 'wings', t: 'slam', low: true, phase: 2, w: 0.95, a: 0.12, r: 1.2, radius: 3, dmg: 20, maxD: 3.4, cd: 6, sw: 'C', demand: D.roll },
  ];

  for (const m of moves) { const w = m.when; m.when = () => (next ? next === m.id : !w || w()); }

  // ------------------------------------------------ the shiny things
  const taken = (n) => { own.stole = n; body.flag(HAS, n); };
  function take() { if (lid || !gear().lid) return; lid = true; lidAt = passes; own.rig.has(true); X.ui.toast(WORDS.lid); }
  /** Her lid is hers (combat.js reads the world for it): he only has it while he has it. */
  function back(tell) { if (!lid) return; lid = false; own?.rig.has(false); gear().lid = X.G.holds('tool/lid'); if (X.page.gear) X.page.gear.lid = gear().lid; if (tell) X.ui.toast(WORDS.again); }

  /** Too much to carry: he lets go of it, and nobeast struck him. */
  function drop(foe) { X.sys.combat.fx.toss(foe.pos, 1, foe.to || 0, 1); X.sys.sound?.cue?.('latch', { n: 1 }, foe.pos); back(true); }

  // An acorn on the boards: it falls, and hops, and lies there with the light on it. One at a time.
  const NUT = new THREE.Mesh(new THREE.SphereGeometry(0.13, 6, 4), new THREE.MeshLambertMaterial({ color: 0xe09a3c, flatShading: true })); NUT.scale.set(1, 1.25, 1); NUT.visible = false; X.scene.add(NUT);
  const put = () => { lure = null; NUT.visible = false; };
  /** Down from here, a pace or so along `a`, to somewhere he can get at it. */
  function spill(from, a, far = 1.5, hers = false) {
    if (lure || X.sys.captains?.fighting !== 'chatterjack') return; const to = new THREE.Vector3();
    for (let k = 0; k < 10; k++) { const b = a + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.7; to.set(clamp(from.x + Math.sin(b) * far, C0.x - 8, C0.x + 8), C0.y, clamp(from.z + Math.cos(b) * far, C0.z - 5.6, C0.z + 5.6)); if (!shut(to, 1) && !(WELL && flat(to, WELL) < MOUTH)) break; if (k === 9) to.lerp(C0, 0.4).setY(C0.y); } // (nor over the mouth of the well, where it lay on nothing)
    const y = Math.max(from.y + 0.9, C0.y + 0.4), T = Math.sqrt((2 * (y - C0.y) + 0.8) / 14) + 0.1; lure = { v: new THREE.Vector3((to.x - from.x) / T, (C0.y - y) / T + 7 * T, (to.z - from.z) / T), hops: 0, hers, lies: false, t: 0 }; NUT.position.set(from.x, y, from.z); NUT.visible = true;
  }
  function roll(dt) {
    if (!lure || lure.lies) { if (lure && (lure.t -= dt) < 0) { lure.t = 0.9; X.sys.combat.fx.flash(probe.copy(NUT.position).setY(C0.y + 0.3), 0xffe2a0, { size: 0.45, t: 0.2 }); } return; } // it catches the light
    const p = NUT.position; lure.v.y -= 14 * dt; p.addScaledVector(lure.v, dt); NUT.rotation.x += dt * 9; if (p.y > C0.y + 0.13) return;
    p.y = C0.y + 0.13; lure.v.set(0, Math.abs(lure.v.y) * 0.4, 0); if (++lure.hops > 2) { lure.lies = true; lure.t = 0; NUT.rotation.set(1.3, 0.6, 0); } X.sys.sound?.cue?.(lure.lies ? 'trundle' : 'nut', { n: 1 }, p);
  }
  bus.on('acorn', ({ pos }) => { if (Math.abs(pos.x - C0.x) < 10.4 && Math.abs(pos.z - C0.z) < 7.8) spill(pos, Math.atan2(C0.x - pos.x, C0.z - pos.z), 0.7, true); }); // (sling.js: where one of hers fetched up)

  /** Down to it, and it's his. He'll have his eyes on that and nothing else. */
  const FETCH = { id: 'fetch', t: 'custom', w: 99, down: 0.5, r: 1.5, cd: 0, run(foe, mv, dt) {
    foe.altT = 0; foe.glow = 0; mv.land = 99; const p = NUT.position; if (!lure && !mv.has) return true;
    if (mv.q === undefined) { mv.q = 0; const a = Math.atan2(p.x - foe.pos.x, p.z - foe.pos.z), d = Math.min(foe.r + 0.2, Math.hypot(p.x - foe.pos.x, p.z - foe.pos.z)); mv.sx = foe.pos.x; mv.sz = foe.pos.z; mv.sy = Math.max(0, foe.alt); mv.tx = p.x - Math.sin(a) * d; mv.tz = p.z - Math.cos(a) * d; foe.face = a; mv.sw = 'hop'; bus.emit('loose', { foe, kind: 'feather' }); }
    if (mv.stage === 0) { const k = clamp(mv.t / m_(mv)); foe.pos.x = lerp(mv.sx, mv.tx, k); foe.pos.z = lerp(mv.sz, mv.tz, k); foe.vel.set(0, 0, 0); foe.lift = lerp(mv.sy, 0, k * k) + Math.sin(k * Math.PI) * 0.35; if (k >= 1) { mv.stage = 1; mv.t = 0; foe.lift = null; foe.alt = 0; X.sys.combat.fx.burst(probe.set(foe.pos.x, C0.y + 0.1, foe.pos.z), 6, 0xc8a868, { speed: 2.4, size: 0.08 }); } return false; }
    mv.st = 'r'; mv.sw = 'peck'; foe.vel.x = foe.vel.z = 0; if (lid && !foe.hers) drop(foe); mv.k = mv.has ? clamp((mv.t - 1.05) / 0.3) : 0.1 + 0.22 * Math.abs(Math.sin(mv.t * 8)); // at it with his beak, and it rolls
    if (!mv.has && mv.t >= 1.05) { mv.has = true; if (foe.dist < 6 && Math.hypot(P.vel.x, P.vel.z) < 4) foe.tire?.(COST / 2, 'fetch'); if (lure.hers) taken((foe.stole || 0) + 1); foe.rig.loot(foe.stole); put(); X.sys.sound?.cue?.('nut', { n: 1 }, foe.pos); X.sys.combat.fx.flash(probe.set(foe.pos.x + Math.sin(foe.face), foe.pos.y + 1.1, foe.pos.z + Math.cos(foe.face)), 0xffe2a0, { size: 0.5, t: 0.16 }); }
    return mv.t >= FETCH.r;
  }, when: () => false };
  const COST = 34, m_ = (mv) => mv.m.down * (0.7 + 0.3 * clamp(Math.hypot(mv.tx - mv.sx, mv.tz - mv.sz) / 6)); // a bit longer from further off
  moves.push(FETCH);

  function mine(foe) {
    if (own === foe) return; own = foe; const its = Object.getPrototypeOf(foe); grounded(foe, its);
    const fall = foe.fall; foe.fall = function (o) { this.stole = 0; fall.call(this, o); }; // what he has of hers stays round his neck, where she can see it, till she has spared him (HAS)
    foe.landing = function () { const m = this.mv; return m?.m.t === 'custom' ? m.land ?? 99 : its.landing.call(this); };
    // a fan of feathers from up there: aimed down at her, a pace between each, so standing still costs one and a step to the side another
    foe.loose = function (m) {
      const fx = X.sys.combat.fx, y = this.pos.y + this.tall * 0.4, gap = Math.max(0.8, this.dist * 0.2), sx = Math.cos(this.to), sz = -Math.sin(this.to);
      for (let k = 0; k < m.n; k++) {
        const o = (k - (m.n - 1) / 2) * gap, p = new THREE.Vector3(this.pos.x + sx * o * 0.25, y, this.pos.z + sz * o * 0.25);
        fx.shot({ kind: m.proj, pos: p, vel: new THREE.Vector3(P.pos.x + sx * o, P.pos.y + 0.75, P.pos.z + sz * o).sub(p).setLength(m.speed), dmg: m.dmg, demand: m.demand, foe: this });
      }
      this.say('loose', { kind: m.proj });
    };
    foe.steal = function () { const n = Math.min(body.s.acorns, TAKES); if (n > 0) { taken((this.stole || 0) + n); body.acorns(-n, 'magpie'); X.ui.toast(WORDS.has(this.stole)); this.rig.loot(this.stole); } if (this.stole > 0) spill(P.pos, Math.atan2(P.pos.x - this.pos.x, P.pos.z - this.pos.z)); }; // and one of them gets away from him, though he has had her last already
    foe.struck = function (dmg, o) { if (X.sys.captains?.fighting !== 'chatterjack') { stung = true; return 'turned'; } const r = its.struck.call(this, dmg, o); if (lid && (r === 'hit' || r === 'down')) { X.sys.combat.fx.toss(this.pos, 1, this.to || 0, 1); back(true); } return r; };
  }
  bus.on('down', ({ foe }) => { if (foe.node === 'captain/chatterjack') { hush(); put(); foe.rig.book(false); } });

  // Spared: off his neck and on to the boards between them, the acorns in a heap and then a flask and a flask, while he's
  // saying what he says. Then they come to her. The page could be shut in the middle of it, so it's only done when it's done (GAVE).
  const GAVE = 'captains/gave/chatterjack';
  function flask() { const m = new THREE.Mesh(boxes(THREE, [[0.24, 0.24, 0.24, 0, 0.12, 0, 0xf2b632], [0.17, 0.08, 0.17, 0, 0.27, 0, 0xf2b632], [0.1, 0.14, 0.1, 0, 0.36, 0, 0xf8f0dc], [0.08, 0.06, 0.08, 0, 0.45, 0, 0x7c4f26]]), new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, emissive: 0x4a3410 })); m.visible = false; X.scene.add(m); return m; }
  function heap(n) { const m = new THREE.InstancedMesh(new THREE.SphereGeometry(0.11, 5, 4), new THREE.MeshLambertMaterial({ color: 0xd08a34, flatShading: true }), n), m4 = new THREE.Matrix4(); for (let i = 0; i < n; i++) { const a = i * 2.4, q = i < 7 ? 0.085 * Math.sqrt(i) : 0.06 * Math.sqrt(i - 7); m.setMatrixAt(i, m4.makeScale(1, 1.2, 1).setPosition(Math.sin(a) * q * 1.5, i < 7 ? 0.1 : 0.27, Math.cos(a) * q * 1.5)); } m.visible = false; X.scene.add(m); return m; }
  const SET = 0.75, GO = 0.55; // seconds between one put down and the next; and how long each is on its way
  function gives(rig, dt, c) {
    const near = c.restPos.distanceTo(P.pos) < 6; if (!gift) {
      if (body.flag(GAVE) || !near || c.restAt !== c.place) return; const n = body.flag(HAS) || 0, k = Math.min(2, Math.max(0, body.maxSips - body.s.sips)); if (!n && !k) { if (!c.talk) body.flag(GAVE, 1); return; }
      gift = { t: 0, n, k, got: 0, g: [...(n ? [heap(Math.min(12, Math.ceil(n / HELD) + 1))] : []), ...Array.from({ length: k }, flask)] };
    }
    const G_ = gift, on = G_.g.length, f = rig.root.rotation.y, fx = X.sys.combat.fx; G_.t += dt; const put_ = 0.5 + on * SET;
    for (let i = 0; i < on; i++) {
      const m = G_.g[i], at = 0.5 + i * SET, side = (i - (on - 1) / 2) * 0.55, x = c.restPos.x + Math.sin(f) * 1.35 + Math.cos(f) * side, z = c.restPos.z + Math.cos(f) * 1.35 - Math.sin(f) * side, y = c.restPos.y + 0.02;
      if (G_.t < at) { rig.dip = Math.max(rig.dip || 0, 1 - (at - G_.t) / 0.4); break; } // he bends to it
      if (!m.visible && !m.gone) { m.visible = true; m.position.set(x, y, z); X.sys.sound?.cue?.(m.isInstancedMesh ? 'nut' : 'latch', { n: 3 }, m.position); if (!c.talk) fx.flash(probe.set(x, y + 0.35, z), 0xffe2a0, { size: 0.5, t: 0.22 }); } /* (nothing flies while a talk holds the world: the star hung there) */
      if (c.talk || G_.t < put_ + 0.35) { G_.from = G_.t; continue; } // (till he's had his say)
      const k = clamp((G_.t - G_.from - i * 0.28) / GO); if (!k || m.gone) continue; m.position.set(lerp(x, P.pos.x, k * k), lerp(y, P.pos.y + 0.6, k) + Math.sin(k * Math.PI) * 0.8, lerp(z, P.pos.z, k * k)); m.rotation.y = k * 7;
      if (k >= 1) { m.gone = true; m.visible = false; X.scene.remove(m); G_.got++; if (m.isInstancedMesh) { body.flag(HAS, 0); body.acorns(G_.n, 'back'); } else { body.s.sips = Math.min(body.maxSips, body.s.sips + 1); body.save(); } X.sys.sound?.cue?.(m.isInstancedMesh ? 'nut' : 'latch', { n: 1 }, P.pos); fx.flash(probe.set(P.pos.x, P.pos.y + 0.9, P.pos.z), 0xffe2a0, { size: 0.7, t: 0.2 }); }
    }
    if (G_.got === on) { body.flag(GAVE, 1); gift = null; X.ui.toast(WORDS.gives(G_.n, G_.k)); }
  }

  /** The last of it. He goes to get up, and gives it a flap, and gives it another; and he sits down among his buttons. */
  function sits(rig, dt, foe) {
    const t = foe.t, up_ = foe.lift ?? foe.alt, far = lies ? flat(lies, foe.pos) : 0; if (up_ > 0.25) { rig.pose(dt, { speed: 1, run: 0, alt: up_, act: null }); return false; }
    const go = clamp((t - 0.7) / 0.15) * clamp((1.75 - t) / 0.2), down = clamp((t - 1.9) / 0.8), s = down * down * (3 - 2 * down);
    const a = Math.atan2(P.pos.x - foe.pos.x, P.pos.z - foe.pos.z) - foe.face, w = Math.atan2(Math.sin(a), Math.cos(a)); foe.face += Math.max(-1.8 * dt, Math.min(1.8 * dt, w)); rig.root.rotation.y = foe.face; // to her
    rig.pose(dt, go > 0 ? FLAP : SIT); if (go > 0) { const f = Math.max(0, Math.sin((t - 0.7) * 11.5)); rig.root.position.y += f * 0.22 * go; }
    if (far > 0.2) rig.root.position.y += Math.abs(Math.sin(X.time * 9)) * 0.3; // (and he does it by the scale, not under the fox's nose: falls())
    rig.j.body.position.y -= 0.16 * s; rig.j.legL.rotation.x = lerp(rig.j.legL.rotation.x, 1.35, s); rig.j.legR.rotation.x = lerp(rig.j.legR.rotation.x, 1.35, s); rig.j.head.rotation.x += 0.35 * s * (1 - clamp((t - 2.7) / 0.6)); return t > 3.2;
  }

  return {
    title: 'Who Takes the Shiny Things', // v1
    def: { life: 570, speed: 5, r: 0.8, size: SIZE, poise: 70, keep: 3, acorns: 60, sight: 14, fly: 3.1, moves, tires: { roll: COST, miss: COST, guard: COST / 2, parry: COST * 3 }, sits, rig: () => rigOf(X), phases() { next = 'snatch'; } },
    arena: { ...land, foe: PERCH },
    /** From the well or the door she can stand and look at the two of them, and at the well's light, and choose. Well in, or struck, he comes down. */
    get near() { return stung || moved ? 99 : -1; },
    lines: {
      spare: ['Supper? What’s it cost?', 'Nothing? I’ve no column for nothing.'], // new
      spared: 'Supper, and nobeast pays. I’ll have to see that.',                 // new
      turned: 'I put a spoon in my wing, out of habit. Then I put it back.',      // new
    },
    /** Sat in the pan, side on, all tail, with an eye on her. */
    waits(dt, foe) {
      mine(foe); if (X.G.at() !== 'place/granary' || P.mode !== 'walk') { from = null; moved = false; } else { from ||= P.pos.clone(); moved = flat(P.pos, from) > IN && !(WELL && flat(P.pos, WELL) < BY); } foe.rig.loot(body.flag(HAS) || 0);
      const d = Math.hypot(foe.pos.x - PERCH.x, foe.pos.z - PERCH.z), up = foe.lift ?? foe.alt; foe.vel.set(0, 0, 0); foe.ground = foe.gy = C0.y;
      if (d < 0.3 && up > HIGH - 0.1) { foe.pos.set(PERCH.x, C0.y + HIGH, PERCH.z); foe.lift = HIGH; foe.rig.perched = true; foe.face = Math.PI / 2; foe.life = foe.maxLife; return; }
      if (foe.t < 0.1 && !foe.put) { foe.put = true; foe.lift = HIGH; foe.pos.set(PERCH.x, C0.y + HIGH, PERCH.z); return; } // there already, the first she sees of him
      foe.rig.perched = false; const k = Math.min(1, dt * 2.2); foe.lift = lerp(up, HIGH + 0.15, k); foe.pos.x = lerp(foe.pos.x, PERCH.x, k); foe.pos.z = lerp(foe.pos.z, PERCH.z, k); foe.pos.y = C0.y + foe.lift; // back up to it
    },
    begin(foe) {
      mine(foe); passes = 0; next = 'one'; was = null; stung = false; foe.rig.perched = false; foe.life = foe.maxLife; foe.poise = foe.maxPoise; foe.phase = 1; foe.mcd.fill(0); foe.alt = HIGH; foe.lift = null; foe.ground = foe.gy = C0.y; foe.altT = foe.def.fly; foe.stole = body.flag(HAS) || 0; foe.rig.loot(foe.stole); put(); due = true; wary = false;
      const t = T(); if (t) t.call(TALLY.one, 2);
    },
    /** Not at the foot of the fox's desk: she'll come to him there, and it isn't Tally she's coming to. */
    falls(foe) {
      const w = foe.tired && WELL ? flat(foe.pos, WELL) : 9; if (w < 4) { const x = lerp(C0.x, foe.pos.x, 0.2) - WELL.x, z = lerp(C0.z, foe.pos.z, 0.2) - WELL.z, k = 4 / (Math.hypot(x, z) || 1); return (lies = new THREE.Vector3(WELL.x + x * k, C0.y, WELL.z + z * k)); } // worn out by the well: a hop or two off from it, or it's the well she'd be asked about
      const x = C0.x + 6.6, z = C0.z - 5.28, d = Math.hypot(foe.pos.x - x, foe.pos.z - z) || 1; lies = null; if (d >= 6) return null;
      const a = Math.atan2(foe.pos.x - x, foe.pos.z - z), in_ = Math.atan2(C0.x - x, C0.z + 1 - z); lies = foe.pos.clone(); for (let k = 0; k <= 8; k++) { const b = a + Math.atan2(Math.sin(in_ - a), Math.cos(in_ - a)) * (k / 8); lies.set(x + Math.sin(b) * 6, C0.y, z + Math.cos(b) * 6); if (Math.abs(lies.x - C0.x) < 7.6 && Math.abs(lies.z - C0.z) < 5.4) break; }
      return lies;
    },
    step(dt, foe) {
      if (!foe.alive && lies) { const k = Math.min(1, (6 * dt) / (Math.hypot(lies.x - foe.pos.x, lies.z - foe.pos.z) || 1)); foe.vel.x = foe.vel.z = 0; foe.pos.x += (lies.x - foe.pos.x) * k; foe.pos.z += (lies.z - foe.pos.z) * k; }
      const mv = foe.mv, m = mv?.m; if (m && m.id === next) next = null; if (mv !== was) { if (was?.m.run === swoops && was.q) { due = true; if (wary && !mv) { wary = false; foe.cd = Math.max(foe.cd, 1.3); } } was = mv; if (!mv) { if (weary(foe)) foe.cd += 0.8 + 1.1 * (1 - foe.life / foe.maxLife); const c = T()?.count(); if (c && c.k < c.n) c.hide(); } }
      roll(dt); foe.rig.eye = lure && !mv ? clamp(diff(foe.face, Math.atan2(NUT.position.x - foe.pos.x, NUT.position.z - foe.pos.z)), -1.2, 1.2) : null;
      if (lure?.lies && due && foe.alive && foe.on && foe.stun <= 0 && (!mv || m.run === swoops && !m.red && !mv.q && mv.stage < 2)) { due = false; hush(); foe.drop(); foe.go('move'); was = foe.mv = { m: FETCH, t: 0, i: 0, k: 0, st: undefined, stage: 0 }; foe.pressing = true; return; } // (not when it's her pot lid he's after: that's shinier)
      if (!foe.hers && !mv && foe.altT > 1) foe.altT = up(foe, foe.def.fly);
      if (m?.low) foe.altT = foe.lift === null ? 0 : foe.altT;
      if (foe.alt > 0.6) { foe.pos.x = clamp(foe.pos.x, C0.x - 8.6, C0.x + 8.6); foe.pos.z = clamp(foe.pos.z, C0.z - 6.2, C0.z + 6.2); } // the walls are his too
      if (foe.ground < C0.y) foe.ground = foe.gy = C0.y; // and the boards: over the edge of them he found the hill for his ground, and came back in underneath
      if (lid) { gear().lid = false; if (X.page.gear) X.page.gear.lid = false; }
      probe.set(foe.pos.x, Math.min(foe.pos.y, P.pos.y + 1.6), foe.pos.z); const c = T()?.count(); c?.step(dt, probe, foe.tall + 0.5); foe.over = c?.on ? probe.y - foe.pos.y + foe.tall + 1.1 : 0; // (ui.js keeps the rest of what's written off them)
    },
    end(foe, won) { hush(); put(); foe.rig.eye = null; back(false); if (!won) foe.lift = foe.alt; },
    /** On the boards where he fell, the book gone out of its strap. Once the fox gets up he takes himself off to the foot
     *  of the scale: it's to be a small floor for the three of them. There he puts down what he has, a button at a time, in a
     *  row. Spared, and nothing asked for it, he has them on again. */
    seat(rig, dt, c) {
      const home = c.restAt === c.place; rig.book(false); rig.hat.rotation.z = home ? 0.55 : 0.15; const off = home && T() && T().stage !== 'desk', p = rig.root.position; let hop = 0;
      if (off) {
        if (!aside) { aside = p.clone(); body.flag('captains/fell/chatterjack', [ASIDE.x, ASIDE.y, ASIDE.z, 0.7]); }
        const dx = ASIDE.x - aside.x, dz = ASIDE.z - aside.z, d = Math.hypot(dx, dz);
        if (d > 0.05) { const k = Math.min(1, (4.2 * dt) / d); aside.x += dx * k; aside.z += dz * k; hop = Math.abs(Math.sin(X.time * 9)); rig.root.rotation.y = Math.atan2(dx, dz); } else { aside.copy(ASIDE); if (!c.toward) rig.root.rotation.y = 0.7; }
        c.restPos.copy(aside); p.set(aside.x, aside.y + hop * 0.35, aside.z);
      }
      const spared = X.G.one('captain/chatterjack', 'sparedBy') === 'player/page'; rig.dip = 0; if (spared) gives(rig, dt, c); rig.loot(gift ? 0 : body.flag(HAS) || 0); const down = home && !spared && !hop; if (down && (aside || api.beaten('tally'))) laying += dt; const k = down ? Math.min(5, Math.floor(laying / 0.8)) : 0; rig.lay(k);
      rig.pose(dt, SIT); if (down && laying < 4) rig.j.head.rotation.x += Math.sin(((laying / 0.8) % 1) * Math.PI) * 0.9; // down with each
      rig.j.head.rotation.x += rig.dip * 0.9; rig.j.body.rotation.x += rig.dip * 0.25;
      if (home && api.beaten('tally')) { if (!spared) { if (X.G.at('book/ledger') === c.place) mutter(X, 'chatterjack', 'spare', WORDS.take, { r: 4 }); } /* (the book isn't his to give once she has it) */ else mutter(X, 'chatterjack', 'idle', WORDS.nest, { r: 6, quiet: 0 }); }
      if (!hop) { rig.j.body.position.y -= 0.16; rig.j.legL.rotation.x = rig.j.legR.rotation.x = 1.35; } // down on his feet, as birds are
    },
  };
};
const SIT = { speed: 0, run: 0, alt: 0, act: null, climb: 0 }, FLAP = { speed: 0, run: 0, alt: 0.5, act: null, climb: 1 };
