// Brackwater, of Sallow Carr: a mink with an eel-trident, in the hollow of the great pollard. "Brackwater is kin. Hunts to
// feed others, fights to defend home" (the design). The others are at his back: whatever strays of the pollard crew
// haven't yet gone home. He stands between them and the door, and he won't go to the door. She may leave whenever she
// likes, and he'll be glad of it.
//
// What he asks was asked first out in the Carr and on the pond: long steel (reach: come in past the point, or let him
// throw himself and be beside him), and water. There's a moat of it round his floor. It slows her and it doesn't slow
// him, and he goes under it: all there is to see is the points of the trident, cutting round the wall to where she is.
// Then up, over, and down; and the trident's in the boards a while. Below half his life he means it, and so do they: they
// throw mud. Fewer of them left, less mud. She can't strike them, and there's nothing here that would let her try.
//
// Against a page who hasn't struck him there's no mud: they've been watching her. He tells them to stay behind him, and as he
// tires they come out from the wall, a step at a time, till they're at his back. He's stood in front of them all this while and
// she's done nothing to stand in front of them for. He looks round and counts them, and sits.
import * as THREE from 'three';
import { makeBeast, DEMAND as D } from '../foes.js';
import { dress, wading, afloat, SPH, CONE, BOX, CYL } from './stillwater.js';
import { mutters, solid } from './buzzard.js';

const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x), lerp = (a, b, k) => a + (b - a) * k, TAU = Math.PI * 2;
const diff = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a)), turnTo = (a, b, k) => a + clamp(diff(a, b), -k, k);
const SIZE = 2.1, MOAT = 6.15, INNER = 5.55, SILL = 2.15, STRAW = 0xffe2a0, SPRAY = 0xc8dce4;

const WET = 0x9fc4d4;

const WORDS = {
  meet: 'That’s near enough. That’s my family back there.',      // new
  rushes: 'Carr rushes. Anybeast can carry rushes.',             // new: if she has them on her
  half: 'Stay behind me.',                                       // new: to them, and they don't
};
let kept = false; // she never struck him: he wore himself out (kept with the save: captains/tired/brackwater)
const lines = {
  meet: WORDS.meet,
  get spare() { const all = ['You’re putting that away?', 'Then there’s fish. Sit down. You’re dripping on the children.']; return kept ? all.slice(1) : all; }, // new (she'd never had it out, if he wore himself out)
  turn: ['I used to sing, carrying these. Did they tell you that?'],                                         // new
  turned: 'They’ve put a stool out for me at the Carr, somebeast says. I’ve not said anything.',             // new
};
const SPARED = 'Keep your voice down. They’ve only just gone off.';                                          // new: spared
const ALOUD = { // to nobeast, with nothing stopping for it
  idle: ['Me, if you must. Not them.'],                         // new
  spared: ['Mind the wet end.'],                                // new
  turned: ['It wants sweeping, under the rushes. It always did.'], // new
};

export default (X) => {
  const { P, lib, G } = X, V = (x, y, z) => new THREE.Vector3(x, y, z), land = lib.arenas['place/pollard'], C = land.center, floor = C.y;
  const pool = lib.waterAt(C.x, C.z + MOAT) ?? floor - 0.65, FAMILY = [[4.55, -1.8], [4.8, 0], [4.5, 1.9]], WALL = [[6.35, -2.5], [6.85, 0], [6.35, 2.5]], BACK = V(C.x + 5, floor, C.z);
  const arena = { center: V(C.x + 0.7, floor, C.z), r: 0.7, floor, entry: land.entry, foe: V(C.x + 2.9, floor, C.z) }; // past the door she's out of it
  const water = wading(X), mutter = mutters(X, 'brackwater', ALOUD), a_ = V(), b_ = V(); let throwT = 0, who = 0, cocked = null, cockT = 0, whole = 0;
  const wetAt = (x, z) => { const w = lib.waterAt(x, z), h = X.floorBelow(x, floor + 1, z, 4); return w !== null && h && w > h.point.y + 0.08; };
  const splash = (x, z, n, k = 1) => X.sys.combat.fx.burst(a_.set(x, pool + 0.08, z), n, SPRAY, { speed: 3.4 * k, size: 0.085, life: 0.45, up: 1.5 });
  const kin_ = [], kin = () => { const out = kin_; out.length = 0; for (const b of X.crews?.beasts?.values() || []) if (b.crew === 'crew/pollard' && b.loyal && b.place === 'place/pollard') out.push(b); return out; };
  const may = (m, ok) => { m.when = (f, d) => (f.must ? f.must === m : !ok || ok(f, d)); return m; };

  /** Their end of the floor. He's before it, never in it: she was struck down from behind the crowd by something she never saw (12-26). */
  const among = (x, z) => x - C.x > 3.3 && Math.abs(z - C.z) < 3.4, clear_ = (f) => !among(f.pos.x, f.pos.z);

  // Under: back into the moat, round it to her with only the points showing, up, and down where she was.
  const DEEP = 1.05, DIVE = 0.42, WIND = 0.95, LEAP = 0.44, HOLD = 4, R = 1.55, THEIRS = 0.85; // (he doesn't come up behind them, or behind the fire: there's no way out from there but through)
  const under = may({ t: 'custom', w: HOLD, r: 1.15, cd: 6, radius: R, reach: 4, dmg: 34, demand: D.water, run(f, mv, dt, { hurt, fx, way }) {
    way.x = way.z = 0; f.vel.x = f.vel.z = 0; const at = (a) => { const r = lerp(INNER, MOAT, clamp((Math.abs(a) - 0.6) / 0.4)); return [C.x + Math.cos(a) * r, C.z + Math.sin(a) * r]; }, // (between them and her, when he's before them: they've the wall)
      clear = (a) => clamp(diff(0, a), -SILL, SILL); // he doesn't come up between her and the door, nor down there
    if (mv.go === undefined) { // the nearest water that isn't on her side of him
      f.must = null; mv.go = 0; mv.c = 0; mv.sx = f.pos.x; mv.sz = f.pos.z; mv.sy = f.ground; let a = Math.atan2(f.pos.z - C.z, f.pos.x - C.x); const h = Math.atan2(P.pos.z - C.z, P.pos.x - C.x); if (Math.abs(diff(a, h)) < 0.7) a = h + (diff(h, a) < 0 ? -0.9 : 0.9); mv.a = clear(a); [mv.gx, mv.gz] = at(mv.a);
    }
    mv.c += dt;
    if (mv.go === 0) { mv.st = 'r'; mv.sw = undefined; const k = clamp(mv.c / DIVE); f.pos.x = lerp(mv.sx, mv.gx, k); f.pos.z = lerp(mv.sz, mv.gz, k); f.ground = lerp(mv.sy, pool - 0.45, k); f.lift = Math.sin(k * Math.PI) * 1.3 - k * k * 1.5; f.face = turnTo(f.face, Math.atan2(mv.gx - mv.sx, mv.gz - mv.sz), dt * 14);
      if (k >= 1) { mv.go = 1; mv.c = 0; splash(f.pos.x, f.pos.z, 18, 1.3); X.sys.sound?.cue('paddle', {}, f.pos); } return false; }
    if (mv.go === 1) { // the points of it going round the wall
      mv.st = 'r'; mv.sw = 'under'; let h = Math.atan2(P.pos.z - C.z, P.pos.x - C.x); if (Math.abs(h) < THEIRS) h = mv.a < 0 ? -THEIRS : THEIRS; const d = diff(mv.a, h); mv.a = clear(mv.a + clamp(d, -dt * 1.75, dt * 1.75)); [f.pos.x, f.pos.z] = at(mv.a); f.ground = pool - 0.45; f.lift = -1.5; f.face = Math.atan2(-Math.sin(mv.a) * Math.sign(d || 1), Math.cos(mv.a) * Math.sign(d || 1));
      mv.wake = (mv.wake || 0) - dt; if (mv.wake < 0) { mv.wake = 0.06; splash(f.pos.x + Math.sin(f.face) * 0.4, f.pos.z + Math.cos(f.face) * 0.4, 4, 0.7); }
      if ((mv.c > 0.75 && Math.abs(d) < 0.16) || mv.c > 2.6) { mv.go = 2; mv.t = HOLD - WIND; splash(f.pos.x, f.pos.z, 14); X.sys.sound?.cue('paddle', {}, f.pos); } return false; }
    const left = HOLD - mv.t;
    if (left > 0) { // up out of it, over his head, and down along the way he's looking
      mv.st = 'w'; mv.sw = 'O'; mv.k = clamp((WIND - left) / (WIND - 0.14)); f.glowC = STRAW; f.glow = left < LEAP ? 1 : 0.4; if (left > LEAP) f.face = turnTo(f.face, f.to, dt * 9);
      if (!mv.ring) mv.ring = fx.ring(b_.set(P.pos.x, P.pos.y, P.pos.z), R, WIND, { hold: true });
      if (left > LEAP) { mv.ring.at(P.pos.x, P.pos.y, P.pos.z); mv.tx = P.pos.x; mv.tz = P.pos.z; mv.ty = P.pos.y; mv.sx = f.pos.x; mv.sz = f.pos.z; f.lift = lerp(f.lift, 0, Math.min(1, dt * 9)); }
      else { if (!mv.lit) { mv.lit = true; fx.flash(a_.set(f.pos.x, f.pos.y + f.tall * 1.05, f.pos.z), STRAW, { size: 1.5, t: 0.2 }); splash(mv.sx, mv.sz, 12); } const k = 1 - left / LEAP, e = 1 - (f.r + 0.75) / Math.max(1.6, Math.hypot(mv.tx - mv.sx, mv.tz - mv.sz)); f.pos.x = clamp(lerp(mv.sx, mv.tx, k * e), C.x - 3.3, Math.max(C.x + 3.1, mv.sx - k * 3)); f.pos.z = lerp(mv.sz, mv.tz, k * e); f.ground = lerp(pool - 0.45, mv.ty, k); f.lift = Math.sin(k * Math.PI) * 1.9; } // his points come down on the ring, not his feet
      return false;
    }
    const after = -left;
    if (!mv.down) { mv.down = true; mv.ring?.end(); mv.ring = null; f.lift = null; f.alt = 0; f.glow = 0; f.ground = mv.ty; a_.set(mv.tx, mv.ty, mv.tz); fx.halo(a_, 0xe8dcc0, R, 0.3, true); fx.burst(a_, 16, wetAt(mv.tx, mv.tz) ? SPRAY : 0xb08a50, { speed: 4.6, size: 0.1, life: 0.5 }); X.shake = Math.max(X.shake, 0.4); X.bus.emit('slam', { foe: f });
      if (Math.hypot(P.pos.x - mv.tx, P.pos.z - mv.tz) < R + 0.28 && Math.abs(P.pos.y - mv.ty) < 1.4) hurt(under.dmg, a_.set(f.pos.x, mv.ty, f.pos.z), { knock: 5, demand: D.water, foe: f }); else { mv.near = Math.hypot(P.pos.x - mv.tx, P.pos.z - mv.tz); f.went?.(R); } }
    mv.st = after < 0.12 ? 'a' : 'r'; mv.k = after < 0.12 ? after / 0.12 : clamp((after - 0.12) / under.r) * 0.55; // and there it stays, a while
    return after > 0.12 + under.r;
  } }, (f) => f.told > 1 && f.dist > 1.4);

  const def = {
    life: 600, speed: 4, r: 0.72, size: SIZE, poise: 91, keep: 2.7, acorns: 75, sight: 14, water: true, // 760: v1's
    rig: () => mink(), tires: { roll: 48, miss: 48, guard: 21, parry: 115 }, sits,
    moves: [
      may({ t: 'melee', w: 0.72, a: 0.14, r: 0.72, reach: 3, arc: 0.8, dmg: 28, step: 1.7, maxD: 3, cd: 0.7, sw: 'T', demand: D.reach }),
      may({ t: 'melee', w: 0.85, a: 0.22, r: 0.85, reach: 2.8, arc: 3, dmg: 27, step: 0.4, maxD: 2.7, cd: 1.6, sw: 'R', demand: D.guard }),
      may({ t: 'lunge', w: 0.72, a: 0.3, r: 1, dash: 5.6, reach: 2.2, arc: 0.9, dmg: 31, minD: 3, maxD: 9, cd: 2, sw: 'T', demand: D.sidestep }),
      may({ t: 'volley', w: 0.7, r: 0.75, n: 3, spread: 0.5, dmg: 16, proj: 'mud', lob: true, minD: 3.6, maxD: 14, cd: 3.2, demand: D.shots }),
      under,
      may({ t: 'combo', maxD: 3, cd: 1.4, phase: 2, hits: [
        { w: 0.5, a: 0.13, r: 0.16, reach: 3, arc: 0.8, dmg: 22, step: 1.5, sw: 'T', demand: D.guard }, { w: 0.3, a: 0.13, r: 0.16, reach: 3, arc: 0.8, dmg: 22, step: 1.5, sw: 'T', demand: D.guard },
        { w: 0.52, a: 0.2, r: 1.05, reach: 2.8, arc: 3, dmg: 27, step: 0.6, sw: 'R', demand: D.guard }] }, clear_),
      may({ t: 'lunge', w: 1.25, a: 0.32, r: 1.25, dash: 8.6, reach: 2.2, arc: 0.9, dmg: 36, red: true, by: true, minD: 1.2, maxD: 12, cd: 8, phase: 2, sw: 'T', demand: D.roll }, (f) => f.dist > 3.2 && !(f.back > 0)),
    ],
    phases: (f) => { f.must = def.moves[6]; f.owed = 5; f.back = 0.5; X.sys.captains.voice('brackwater', WORDS.half); throwT = 4.2; },
  };

  // ------------------------------------------------ the family: crews.js's own beasts, kept where he'd have them
  const seen = V(), SIT = { a: 'sit' }, sat = { speed: 0, run: 0, act: SIT, look: 0 }, NAP = { speed: 0, run: 0, act: { a: 'sleep' } }, SITS = { speed: 0, run: 0, act: SIT }; const BY = 1.75; let round = null, late = 0, sat_ = 0;
  const hole = lib.crossings?.find((c) => c.way === 'way/pollard/springhead')?.foot, boards = (x, z) => Math.hypot(x - C.x, z - C.z) < 4.6 && !(hole && Math.hypot(x - hole.x, z - hole.z) < 1.5);
  /** Where they go, once he's down: round the far side of him from her, on the boards. */
  function about(him) {
    const back = Math.atan2(him.z - P.pos.z, him.x - P.pos.x), out = [];
    for (let k = 0; k < 24 && out.length < 3; k++) { const a = back + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.27; if (boards(him.x + Math.cos(a) * BY, him.z + Math.sin(a) * BY) && out.every((o) => Math.cos(o - a) < 0.27)) out.push(a); } // a body's length between them: they'll be lying down
    return out;
  }
  /** Turned, he's for the Library, and she sees him go. Up off the boards, a look at the others, and home by the water: in off the
   *  edge, and round the wall with his head up, singing; and by the door he goes under, and that's the last of the points of it.
   *  The others keep to the place where he was till she has gone (`stay`). */
  const stay = { pos: V(), face: 0, on: false }, lingers = () => stay.on && G.at() === 'place/pollard', WALKS = { speed: 0.85, run: 0, act: null }, STOOD = { speed: 0, run: 0, act: null }, SWIMS = { speed: 0.5, run: 0, act: null }, DOWN = { a: 'under' }, POINTS = { speed: 0, run: 0, act: DOWN };
  let going = null, seen_ = null, saw = G.at('captain/brackwater'); const NOWHERE = V(0, -99, 0);
  function goes() {
    const now = G.at('captain/brackwater'); if (seen_ && lingers() && saw === 'place/pollard' && now === 'place/library') {
      const p = stay.pos, h = Math.atan2(P.pos.z - C.z, P.pos.x - C.x); let a = clamp(diff(0, Math.atan2(p.z - C.z, p.x - C.x)), -SILL, SILL); if (Math.abs(diff(a, h)) < 0.6) a = clamp(h + (diff(h, a) < 0 ? -0.9 : 0.9), -SILL, SILL); // the water that's nearest, and she isn't stood before it
      going = { t: 0, n: 0, x: p.x, y: p.y, z: p.z, face: stay.face, a, end: SILL - Math.abs(a) < 1.2 ? -Math.sign(a) * SILL : (Math.sign(a) || 1) * SILL }; X.hush?.(16);
    }
    saw = now;
  }
  function home(rig, dt, c) {
    const g = going, r = rig.root.position, ex = C.x + Math.cos(g.a) * 4.7, ez = C.z + Math.sin(g.a) * 4.7; c.restPos = NOWHERE; if (X.view || X.ui.modal) dt = 0; g.t += dt; rig.show('trident', true); let s = STOOD, face = g.face;
    if (G.at() !== 'place/pollard') { going = null; X.sys.captains.sync(); return; }
    const next = () => { g.n++; g.t = 0; };
    if (g.n === 0) { face = Math.atan2(P.pos.x - g.x, P.pos.z - g.z); if (g.t < 0.35) s = SIT; if (g.t > 1.3) { next(); X.sys.sound?.cue('badsong', {}, r); } }
    else if (g.n === 1) { const x = ex - g.x, z = ez - g.z, d = Math.hypot(x, z), k = Math.min(1, (1.75 * dt) / (d || 1)); g.x += x * k; g.z += z * k; const f = X.floorBelow(g.x, floor + 1, g.z, 3); if (f) g.y = lerp(g.y, f.point.y, Math.min(1, dt * 10)); s = WALKS; face = Math.atan2(x, z); if (d < 0.05) { next(); g.sx = g.x; g.sy = g.y; g.sz = g.z; g.face = Math.atan2(Math.cos(g.a), Math.sin(g.a)); } }
    else if (g.n === 2) { const k = clamp(g.t / 0.5); g.x = lerp(g.sx, C.x + Math.cos(g.a) * MOAT, k); g.z = lerp(g.sz, C.z + Math.sin(g.a) * MOAT, k); g.y = lerp(g.sy, pool - DEEP, k * k) + Math.sin(k * Math.PI) * 0.7; face = Math.atan2(Math.cos(g.a), Math.sin(g.a)); if (k === 1) { next(); splash(g.x, g.z, 18, 1.3); X.sys.sound?.cue('paddle', {}, r); } }
    else { // round the wall, the long way and not past the door; and under
      const d = g.end - g.a, way = Math.sign(d || 1), left = Math.abs(d); g.a += clamp(d, -dt * 0.62, dt * 0.62); g.x = C.x + Math.cos(g.a) * MOAT; g.z = C.z + Math.sin(g.a) * MOAT; face = Math.atan2(-Math.sin(g.a) * way, Math.cos(g.a) * way);
      const k = clamp((0.75 - left) / 0.5); g.y = pool - DEEP - k * 0.75 - (left < 0.02 ? (g.sunk = (g.sunk || 0) + dt) * 1.1 : 0) + Math.sin(X.time * 5) * 0.03 * (1 - k); if (k > 0.3) { DOWN.a = 'under'; s = POINTS; } else s = SWIMS;
      if (!g.dip && k > 0.2) { g.dip = true; splash(g.x, g.z, 14); X.sys.sound?.cue('paddle', {}, r); } if ((g.wake = (g.wake || 0) - dt) < 0 && !g.sunk) { g.wake = 0.16; splash(g.x + Math.sin(face) * 0.4, g.z + Math.cos(face) * 0.4, 3, 0.5); }
      if (g.sunk > 0.8) { splash(g.x, g.z, 5, 0.5); going = null; X.sys.captains.sync(); return; }
    }
    g.face = turnTo(g.face, face, dt * 5); r.set(g.x, g.y, g.z); rig.root.rotation.y = g.face; rig.pose(dt, s);
    if (g.n && (X.C.lookT < 1.2 || X.speed > 0.3)) g.hers = true; const o = diff(X.C.yaw, Math.atan2(g.x - P.pos.x, g.z - P.pos.z) + Math.PI); if (dt && !g.hers && Math.abs(o) > 0.3) X.C.yaw += (o - Math.sign(o) * 0.25) * Math.min(1, dt * 2.4); // she's standing there: the view goes after him, unless she's using it (as with Hollowhorn)
  }
  /** The tree's burnt, and he's done fighting: nobeast's asleep in it. They're up, and at the walls of it, putting back what they can; and he sits and looks at where the roof was. */
  const mends = () => G.one('place/pollard', 'burnt') === 'status/yes' && G.one('mercy/bell', 'state') !== 'rung' && G.one('captain/brackwater', 'state') !== 'standing', MENDS = [[-3.3, 2.1], [1.4, -4.1], [-1.9, -3.9]], LIFT = { a: 'O', st: 'w', k: 0 }, LIFTS = { speed: 0, run: 0, act: LIFT, up: 0.3 };
  function settle() {
    const by = G.one('captain/brackwater', 'state') !== 'standing' ? X.sys.captains?.all.get('brackwater') : null, him = by?.rest ? (by.restAt === 'place/pollard' ? by.restPos : lingers() ? stay.pos : null) : null; let i = 0;
    const up = mends(); if (!him || up) round = null; else round ||= about(him);
    const spared = him && G.one('captain/brackwater', 'sparedBy') === 'player/page'; if (!spared || up) late = 0; else if (!late) late = sat_ > 1 ? sat_ + 5 : -9; // when the first of them drops off; if she's been away, they're all well gone
    for (const b of kin()) {
      napper(b); const [u, v] = (up ? MENDS : FAMILY)[i % 3], a = round?.[i]; i++; seen.set(C.x + u, 0, C.z + v); if (him && a !== undefined) seen.set(him.x + Math.cos(a) * BY, 0, him.z + Math.sin(a) * BY); // he's down, and they come and sit down by him
      if (Math.hypot(b.home.x - seen.x, b.home.z - seen.z) < 0.01) continue; const h = X.floorBelow(seen.x, floor + 1, seen.z, 4); b.home.set(seen.x, h ? h.point.y : floor, seen.z); b.homeFace = up ? (i === 1 ? -0.98 : Math.atan2(u, v)) : him ? Math.atan2(him.x - seen.x, him.z - seen.z) : -Math.PI / 2; // (the first of them at the heap of the children's things)
      if (b.mode === 'idle' && (!him || up)) { b.pos.copy(b.home); b.face = b.homeFace; }
    }
  }
  /** Spared, he's somebeast to lean on, and one by one they're asleep. */
  function napper(b) {
    const g = b.f?.rig; if (!g || g.napper) return; g.napper = true; const pose = g.pose, turn = kin().indexOf(b) * 1.7;
    g.pose = (dt, s) => { if (b.mode === 'idle' && b.speed < 0.2 && !b.re && !round && !s.act && s.up !== 0.06 && mends()) { LIFT.k = 0.5 - 0.5 * Math.cos(X.time * 0.9 + turn); LIFTS.look = Math.sin(X.time * 0.4 + turn) * 0.3; pose(dt, LIFTS); b.k = -1; } else if (late && sat_ > late + turn && b.mode === 'idle' && b.speed < 0.2 && !b.re) { pose(dt, NAP); b.k = -1; } else if (round && b.mode === 'idle' && b.speed < 0.2 && !b.re) { pose(dt, SITS); b.k = -1; } else pose(dt, s); };
  }
  /** Beaten in the moat, he hauls himself out onto the boards, far enough that they can get round him. He'd not sit in it with them looking. */
  let out = null;
  function haul(dt, f) {
    if (!out) {
      let a = Math.atan2(f.pos.z - C.z, f.pos.x - C.x), q = Math.min(3.3, Math.hypot(f.pos.z - C.z, f.pos.x - C.x)); while (hole && Math.hypot(C.x + Math.cos(a) * q - hole.x, C.z + Math.sin(a) * q - hole.z) < 2.4) a -= 0.15; // and not across the way down
      out = V(C.x + Math.cos(a) * q, 0, C.z + Math.sin(a) * q); const h = X.floorBelow(out.x, floor + 1, out.z, 3); out.y = h ? h.point.y : floor; const at = [out.x, out.y, out.z].map((n) => +n.toFixed(2)); // where he'll sit, and where what he held is lying
      X.body.flag('captains/fell/brackwater', [...at, +f.face.toFixed(2)]); X.body.flag('finds/fell/captain/brackwater', at);
    }
    const x = out.x - f.pos.x, z = out.z - f.pos.z, L = Math.hypot(x, z), k = Math.min(1, ((f.tired ? 2.4 : 4.2) * dt) / (L || 1)); f.vel.x = f.vel.z = 0; f.pos.x += x * k; f.pos.z += z * k; f.gy = f.ground = lerp(f.ground, out.y, Math.max(k, Math.min(1, dt * 7))); f.pos.y = f.ground;
  }
  /** Tired out: he gets himself up on the boards, looks round at them, all there, and lets himself down with it across his knees. */
  const last = { speed: 0, run: 0, act: null, look: 0, up: 0, armed: true }; let at_ = 0;
  function sits(rig, dt, f) {
    if (f.t < 0.05) at_ = 0; if (out && Math.hypot(out.x - f.pos.x, out.z - f.pos.z) > 0.12) { last.act = null; last.speed = 1.2; last.look = 0; rig.pose(dt, last); return false; }
    last.speed = 0; at_ += dt; const fam = kin(), one = at_ > 0.3 && at_ < 1.5 && fam.length ? fam[Math.floor((at_ - 0.3) / 0.4) % fam.length] : null, look = one ? clamp(diff(f.face, Math.atan2(one.pos.x - f.pos.x, one.pos.z - f.pos.z)), -1.1, 1.1) : 0;
    last.look = look; last.act = at_ > 1.5 ? SIT : null; last.armed = at_ < 1.5; rig.pose(at_ > 1.5 ? dt * 0.45 : dt, last); return at_ > 3.4;
  }
  // The floor he said wanted sweeping: rushes, where he's sitting at the Library.
  let strewn = null;
  if (G.one('captain/brackwater', 'beaten') === 'status/yes' && !X.body.flag('captains/fell/brackwater')) X.body.flag('captains/fell/brackwater', [C.x + 0.6, floor, C.z - 3.4, -0.6]); // a log with the fight in it and not where: he waits on top of the way down
  function strew(p) {
    if (strewn || !p) return; const m = new THREE.Matrix4(), e = new THREE.Euler(), q = new THREE.Quaternion(), c = new THREE.Color(), n = 90; strewn = new THREE.InstancedMesh(new THREE.BoxGeometry(0.62, 0.012, 0.03), new THREE.MeshLambertMaterial({ color: 0xffffff }), n);
    for (let k = 0; k < n; k++) { const a = k * 2.4, r = 0.35 + Math.sqrt(k / n) * 1.7, h = Math.abs(Math.sin(k * 12.9898) * 43758.5) % 1; a_.set(p.x + Math.cos(a) * r, 0, p.z + Math.sin(a) * r); const g = X.floorBelow(a_.x, p.y + 0.3, a_.z, 3); a_.y = (g ? g.point.y : p.y) + 0.02 + (k % 5) * 0.004; strewn.setMatrixAt(k, m.compose(a_, q.setFromEuler(e.set(0, h * TAU, 0)), b_.set(0.7 + h * 0.6, 1, 1))); strewn.setColorAt(k, c.setHex([0x9aa84e, 0xb8a85a, 0x7c8c3c][k % 3])); }
    strewn.frustumCulled = false; X.scene.add(strewn);
  }
  function mud(dt, f) { // one of them winds up (a glint over it), and then there's mud where she was
    const fx = X.sys.combat.fx;
    if (cocked) { if ((cockT -= dt) > 0) return; const p = cocked.pos; a_.set(p.x, p.y + 1.1, p.z); fx.shot({ kind: 'mud', pos: a_, to: b_.set(P.pos.x + P.vel.x * 0.35, P.pos.y, P.pos.z + P.vel.z * 0.35), lob: true, dmg: 10, demand: D.crowd }); X.bus.emit('loose', { foe: f, kind: 'mud' }); cocked = null; return; }
    if ((throwT -= dt) > 0 || f.dist < 2.7) return; // in close to him she's safe from it: they'd hit him
    const all = kin().filter((b) => b.mode === 'watch'); if (!all.length) return (throwT = 5);
    cocked = all[who++ % all.length]; cockT = 0.55; if (!cocked.re) cocked.re = { k: 'throw', t: 0, T: 0.7 }; throwT = 7.8 / (all.length + 0.6); fx.flash(a_.set(cocked.pos.x, cocked.pos.y + 1.55, cocked.pos.z), STRAW, { size: 1, t: 0.4 });
  }

  return {
    title: 'of Sallow Carr', // v1
    greeting: () => (G.holds('gift/rushes') ? WORDS.rushes : WORDS.meet), // he says something else if she has them on her
    def, arena, near: 0.01, lets: true, lines: Object.defineProperty(lines, 'spared', { get: () => (mends() || !late || sat_ < late + 4.4 ? null : SPARED) }), // (nothing's to be kept quiet for, once it's burnt)
    sync() { goes(); settle(); if (going) home(seen_, 0, X.sys.captains.all.get('brackwater')); },
    waits(dt, f) { // with his back to the door, counting them; then he's heard her
      water(); const struck = f.life < whole - 0.5; whole = f.life; this.near = struck || (f.state === 'idle' && f.dist < 4.6) ? 40 : 0.01; if (f.state !== 'idle') return;
      for (const b of kin()) b.easy = true; // while he's on his feet they leave it to him, so there's time to read them, and to feed them
      const close = f.dist < 7.2 && P.mode === 'walk';
      f.wx = f.home.x; f.wz = f.home.z; f.turnT = 9; f.homeFace = close ? f.to : Math.atan2(BACK.x - f.pos.x, BACK.z - f.pos.z); f.face = turnTo(f.face, f.homeFace, dt * 4.5); if (close) f.turned = 0.2; // the trident across him
    },
    begin(f) {
      out = null; f.must = null; f.owed = f.told = f.back = 0; throwT = 4; cocked = null; let i = 0; for (const b of kin()) { const [u, v] = WALL[i++ % 3]; b.spot = { x: C.x + u, z: C.z + v }; } // wherever they'd got to, they get behind him, with their backs to the wall, and stay there
      const stands = f.constructor.prototype.stands; f.stands = (x, z) => { const u = f.pos.x + x * (f.r + 0.55), v = f.pos.z + z * (f.r + 0.55); return stands.call(f, x, z) && (u > C.x - 3.4 || f.pos.x < C.x - 3.4) && !(among(u, v) && !among(f.pos.x, f.pos.z)); }; // he won't go to the door, nor in among them
    },
    step(dt, f) {
      water(); if (!f.alive) { haul(dt, f); solid(X, f.rig, 0.85); return; } afloat(X, f.mv?.ring);
      if (f.must && (f.owed -= dt) < 0) f.must = null;
      if (f.mv && f.mv !== f.was) f.told++; if (f.was && !f.mv && f.hers === false && f.life < f.maxLife * 0.9) f.cd += 0.7 + 1 * (1 - f.life / f.maxLife); f.was = f.mv; // a cut and a thrust first; then he shows her the water
      if (f.told === 2 && !f.mv && !f.must) { f.must = under; f.owed = 6; f.told = 3; }
      if (f.phase === 2 && !f.must && !f.mv && f.stun <= 0 && f.mcd[6] <= 0) { f.must = def.moves[6]; f.owed = 3; f.back = 0.5; } // room for the long one first
      if (f.back > 0 && !f.mv && f.stun <= 0) { f.back -= dt; if (f.dist < 4.6) { const x = f.pos.x - P.pos.x, z = f.pos.z - P.pos.z, L = Math.hypot(x, z) || 1, ex = f.pos.x + (x / L) * 0.9 - C.x, ez = f.pos.z + (z / L) * 0.9 - C.z, side = Math.hypot(ex, ez) > 5.4 || among(C.x + ex, C.z + ez) ? 1 : 0; f.vel.x = side ? (z / L) * 8 * f.side : (x / L) * 8; f.vel.z = side ? (-x / L) * 8 * f.side : (z / L) * 8; } else f.back = 0; }
      if (f.back > 0 && among(f.pos.x + f.vel.x * 0.12, f.pos.z + f.vel.z * 0.12)) f.back = 0;
      f.pent = clear_(f) || f.mv ? 0 : (f.pent || 0) + dt; if (f.pent > 1.2 && !f.must) { f.must = under; f.owed = 6; f.pent = 0; }
      if (!clear_(f) && !f.mv && f.stun <= 0) { const x = C.x + 1.6 - f.pos.x, z = C.z - f.pos.z, L = Math.hypot(x, z) || 1; f.vel.x = (x / L) * 5; f.vel.z = (z / L) * 5; f.cd = Math.max(f.cd, 0.2); } // she'd got in there and he came down after her: out from among them before he does another thing
      const near = Math.hypot(P.pos.x - BACK.x, P.pos.z - BACK.z); if (near < 3 && !f.mv && f.stun <= 0 && clear_(f)) f.cd = Math.min(f.cd, 0.1); // too near them
      if (f.phase === 2 && f.hers !== false) mud(dt, f); // (they don't throw it at somebeast who hasn't touched him)
      if (f.phase === 2 && f.hers === false) { const k = clamp(1.2 - (2.4 * f.life) / f.maxLife); let i = 0; for (const b of kin()) { const u = WALL[i % 3], v = FAMILY[i++ % 3]; if (b.spot) { b.spot.x = C.x + lerp(u[0], v[0], k); b.spot.z = C.z + lerp(u[1], v[1], k); } } }
    },
    seat(rig, dt, c) { // he fell with it across his knees. At a table he leaves it by the door
      kept = !!X.body.flag('captains/tired/brackwater'); seen_ = rig; sat_ += dt; if (going) { water(); for (const b of kin()) b.easy = true; home(rig, dt, c); return; }
      const here = c.restAt === c.place, at = c.restPos; if (here) { stay.pos.copy(at); stay.face = rig.root.rotation.y; stay.on = true; solid(X, rig, 0.85); } else if (!lingers()) stay.on = false; mutter(c, dt);
      rig.show('trident', here); water(!here); if (!here) strew(c.restPos); else for (const b of kin()) b.easy = true; // it's done: they've come to sit with him, not to start it again
      const q = here && Math.hypot(P.pos.x - at.x, P.pos.z - at.z) > 3.2 ? kin() : null, one = q?.length ? q[Math.floor(sat_ / 2.2) % (q.length + 1)] : null; // still counting them
      sat.look = one ? clamp(diff(rig.root.rotation.y, Math.atan2(one.pos.x - at.x, one.pos.z - at.z)), -1.1, 1.1) : 0; sat.up = 0; if (here && !one && mends()) { sat.up = 0.5; sat.look = Math.sin(sat_ * 0.35) * 0.5; } rig.pose(dt, sat);
    },
    falls(f) { kept = !!f.tired; X.sys.combat.fx.clear(); haul(0, f); return out; }, // the world has it before he's out of the water; and the mud the others had in the air doesn't land on her after it's won
    end(f) { water(true); cocked = null; if (f?.alive) { f.life = f.maxLife; f.must = null; } for (const b of kin()) { b.homeFace = -Math.PI / 2; b.spot = null; } },
  };
};

// ---------------------------------------------------------------- the mink. makeBeast's, with a cape of rushes, and what he's caught
function mink() {
  // Wet through, and it shows: blue-black, with the light running on him, a pale front and a pale coat, against brown boards in a green light. (He was the brown of his own walls: she found him by the lock's ring, 12-26.)
  const rig = makeBeast('mink', { held: 'trident', fat: 1.12, fur: 0x2a2c3a, cloth: 0x6fa6ac, belly: 0xf4ead4, belt: 0xc89a48, shadow: false }), { j } = rig, pose = rig.pose;
  const back = j.chest ? 'chest' : 'body', hip = j.hips ? 'hips' : back;
  dress(rig, 'mink', (P_) => {
    for (let k = 0; k < 13; k++) { const a = Math.PI + (k - 6) * 0.36, r = 0.17; P_(back, CONE, [0x9aa84e, 0x7c8c3c, 0xb8a85a][k % 3], 0.05, 0.52 + (k % 2) * 0.1, 0.03, Math.sin(a) * r, -0.02 - (k % 2) * 0.03, Math.cos(a) * r - 0.01, Math.PI + Math.cos(a) * -0.42, 0, Math.sin(a) * 0.42, 0.3); } // rushes, tied at the neck and let hang
    P_(back, CYL, 0x5e6a30, 0.2, 0.05, 0.18, 0, 0.22, 0, 0, 0, 0, 0.1);
    for (let k = 0; k < 3; k++) P_(hip, SPH, [0xb8ccd0, 0x8aa4b0, 0xd8e0dc][k], 0.045, 0.14, 0.03, 0.2, -0.16 - k * 0.02, 0.1 - k * 0.1, 0.1, 0, 0.12, 0.2); // supper, on a string
    for (const s of [-1, 1]) for (let k = 0; k < 2; k++) P_('head', BOX, 0xe8dcc0, 0.12, 0.008, 0.008, s * 0.13, -0.03 - k * 0.03, 0.2, 0, s * 0.5, s * (0.12 - k * 0.3), 0); // whiskers
    for (const s of [-1, 1]) { P_('head', SPH, WET, 0.026, 0.012, 0.1, s * 0.07, 0.128, 0.01, -0.02, 0, s * -0.45, 0); P_(back, SPH, 0xa8d4d8, 0.05, 0.018, 0.08, s * 0.14, 0.4, 0.02, 0.1, 0, s * -0.55, 0); } // and the light on the wet of him: the crown of his head, his shoulders
    for (let k = 0; k < 3; k++) P_('tail1', BOX, WET, 0.018, 0.01, 0.09, 0, 0.055, -0.06 - k * 0.02, 0, 0, 0, 0);
  });
  rig.pose = (dt, s) => { if (s.act?.a === 'under') { s.act.a = 'O'; s.act.st = 'w'; s.act.k = 1; } pose(dt, s); }; // swimming: the points straight up
  return rig;
}
