// Stillwater, the Grey Patience: a heron on Heronsholme. "Just a curmudgeon. Wants to be left alone to fish on his own"
// (the design). He doesn't come looking for a fight. He stands in the shallows off the holme's east end with his back to
// the world, and it begins when she walks into his water.
//
// What he asks, all of it taught before she's here: reach (his beak is longer than anything she holds: go in past it),
// water (his shallows slow her, and never him), and the window (his beak sticks in the mud, and his great hop leaves him
// spent). His own thing is patience. He strikes once, and he doesn't strike when his neck draws back: he waits, and what
// says the wait is over is a glint at the tip of his beak. While he's fishing, before any of it, that's what she sees
// him do to the fish.
//
// He holds to his water. If she stands off on the grass he comes over in one hop, and goes back when he's had his say.
// If she walks off altogether he lets her: that's all he wanted.
//
// And a page who won't strike him? Rolling under his beak wears him out, as it does any of them. But he has a way of his own,
// and it's his own trick done back to him: stand quite still in front of him. Then he draws his neck back and waits, and waits, and
// there's nothing there to strike at. So he fishes. (It won't answer the red one: he only wants her out, and she has to roll.)
import * as THREE from 'three';
import { makeBeast, DEMAND as D } from '../foes.js';
import { mutters, lying, solid } from './buzzard.js';

const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x), lerp = (a, b, k) => a + (b - a) * k, out = (k) => 1 - (1 - k) * (1 - k);
const diff = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a)), turnTo = (a, b, k) => a + clamp(diff(a, b), -k, k);
const SIZE = 1.95, REACH = 4.3, HALF = 0.4; // his beak's line on the ground: so far, and so wide to either side
const BACK = Math.PI * 0.94;  // how he stands to fish: side-on to the landing
const SNAP = 0.45;       // from the glint to the beak: always this, however long he waited (and a shade longer for somebeast who hasn't struck him: his heart's not in it)
const LOCK = 0.19;       // and for the last of it he's no longer following her
const RED = 0xff1408, STRAW = 0xffe2a0, SPRAY = 0xc8dce4;

const WORDS = {
  meet: 'There’s a whole country to stand in. This bit’s mine.', // new
  out: 'Out.',                                                   // new
};
const lines = {
  meet: WORDS.meet,
  spare: ['You’re not stopping?', 'Good. That’s the kindest thing anybeast’s done for me in years.'],         // new
  spared: 'You can stand there. Not there. There.',                                                          // new
  turned: 'Pass the fish, and don’t talk to me.',                                                            // new (Mercy's supper, if the story seats him)
};
const ALOUD = { // to nobeast, with nothing stopping for it
  idle: ['Go on. Take what you came for.', 'I only wanted the fish.'], // new
  spared: ['Quietly.'],                                                // new
  turned: ['I’ll sit at the end.'],                                    // new
};

export default (X, api) => {
  const { P, lib, G } = X, V = (x, y, z) => new THREE.Vector3(x, y, z), mutter = mutters(X, 'stillwater', { ...ALOUD, idle: [[ALOUD.idle[0], lying(X, 'piece/stillwater')], ALOUD.idle[1]] }); // (not when she has it already)
  const isle = lib.arenas['place/heron'].center, pool = lib.waterAt(isle.x + 9, isle.z) ?? isle.y - 0.75;
  const bed = (x, z) => lib.height(x, z), deep = (x, z) => { const w = lib.waterAt(x, z); return w === null ? -1 : w - bed(x, z); };
  const at = V(isle.x + 9.1, 0, isle.z - 0.7); at.y = bed(at.x, at.z);
  const arena = { center: V(isle.x + 8, isle.y, isle.z), r: 4.4, floor: isle.y, entry: V(isle.x + 0.4, isle.y, isle.z + 0.6), foe: at };
  const water = wading(X), tip = V(), from = V(), away = () => Math.hypot(P.pos.x - at.x, P.pos.z - at.z);
  const ok = { x: at.x, z: at.z }, hers = { x: at.x, z: at.z }; let was = 0, swam = 0, whole = 0; X.bus.on('sank', () => (swam = 6)); // out of the deep and set down at the landing, she's a moment to come back before he takes it that she's gone

  /** His own way of choosing: something he's bound to do next (def.phases), or whatever suits. */
  const may = (m, ok) => { m.when = (f, d) => (f.must ? f.must === m : !ok || ok(f, d)); return m; };
  const beak = (f) => f.rig.j.head.localToWorld(tip.set(0, -0.01, 0.78));
  const splash = (x, z, n = 12) => { const w = lib.waterAt(x, z), y = bed(x, z), wet = w !== null && w > y + 0.05; X.sys.combat.fx.burst(from.set(x, (wet ? w : y) + 0.1, z), n, wet ? SPRAY : 0x8a7a52, { speed: wet ? 4.2 : 2.6, size: 0.09, life: 0.5, up: 1.5 }); return wet; };

  // One blow with the beak, or a run of them. Each is drawn back, held (nobeast knows how long: that's the patience of
  // it), then the glint, and SNAP later it's there. foe.landing() reads m.hits[i].w less the clock, so the clock starts
  // from however much of that this one won't use.
  const HOLD = 4;
  function strikes(o, list) {
    const m = { t: 'custom', sw: 'beak', demand: D.reach, ...o, hits: list.map((h) => ({ ...h, w: HOLD, reach: REACH, red: o.red })) };
    m.run = (f, mv, dt, { hurt, fx }) => {
      const H = m.hits[mv.i], n = f.rig.neck;
      if (mv.at !== mv.i) { mv.at = mv.i; mv.snap = f.hers === false && f.life < f.maxLife * 0.9 ? 0.62 : SNAP; mv.lead = H.coil + H.hold[0] + Math.random() * (H.hold[1] - H.hold[0]) + mv.snap; mv.t = HOLD - mv.lead; mv.lit = mv.gone = false; f.must = null; }
      if (!m.red && still(f) && mv.t > HOLD - mv.snap - 0.05) { // nothing there to strike at. He holds it, longer every time; and she'd better too
        mv.t = HOLD - mv.snap - 0.05; mv.st = 'w'; n.mode = 'coil'; n.k = 1; f.glowC = STRAW; f.glow = 0.4; f.face = turnTo(f.face, f.to, dt * 1.2);
        const was = mv.held || 0; mv.held = was + dt; if (was < 0.9 && mv.held >= 0.9 && deep(P.pos.x, P.pos.z) > 0.03) splash(P.pos.x + Math.sin(f.to + 1.3) * 0.9, P.pos.z + Math.cos(f.to + 1.3) * 0.9, 3); // a fish, by her feet: they've forgotten she's there
        if (mv.held < 1.3 + Math.min(1.5, fished * 0.3)) return false; f.glow = 0; f.must = eats; f.owed = 6; return true;
      }
      const left = HOLD - mv.t;
      if (left > 0) {
        const e = mv.lead - left; mv.st = 'w'; mv.k = clamp(e / H.coil); n.mode = m.red ? 'gape' : 'coil'; n.k = mv.k; f.glowC = m.red ? RED : STRAW; f.glow = left < mv.snap ? 1 : 0.4;
        if (left > LOCK) f.face = turnTo(f.face, f.to, dt * (mv.i ? 5 : 3.2));
        if (left < mv.snap && !mv.lit) { mv.lit = true; fx.flash(beak(f), m.red ? RED : 0xfff0c0, { size: 1.5, t: 0.2 }); X.sys.sound?.cue('windup', { red: m.red, foe: f }, f.pos); }
        if (left <= LOCK && mv.d === undefined) mv.d = clamp(f.dist, 1.5, REACH - 0.3);
        return false;
      }
      const after = -left; f.glow = 0;
      if (after < 0.1) {
        mv.st = 'a'; mv.k = after / 0.1; n.mode = 'strike'; n.d = mv.d ?? 2.5; n.y = bed(f.pos.x + Math.sin(f.face) * n.d, f.pos.z + Math.cos(f.face) * n.d) + 0.12 - f.pos.y;
        if (!mv.gone) { mv.gone = true; mv.hit = mv.done = false; f.swung({ sw: 'T', reach: REACH * 0.9, a: 0.1, arc: 0.4 }); }
        if (!mv.hit) {
          const dx = P.pos.x - f.pos.x, dz = P.pos.z - f.pos.z, s = Math.sin(f.face), c = Math.cos(f.face), along = dx * s + dz * c, side = Math.abs(dx * c - dz * s);
          if (along > 0.2 && along < REACH + 0.28 && side < HALF + 0.28 && Math.abs(P.pos.y - f.ground) < 1.8) {
            mv.hit = true;
            // The red one isn't a blow: he picks her up by the smock and puts her out of his water, on the grass.
            const r = m.red ? hurt(m.dmg, from.set(P.pos.x + (P.pos.x - isle.x), P.pos.y, P.pos.z + (P.pos.z - isle.z)), { red: true, knock: 11, demand: D.roll, foe: f }) : hurt(H.dmg, f.pos, { knock: 4, demand: m.demand, foe: f });
            if (m.red && r === 'hit') { P.vel.y = 5.4; P.grounded = false; X.sys.captains.voice('stillwater', WORDS.out); }
          }
        }
        return false;
      }
      if (!mv.wet) { mv.wet = true; mv.near = f.dist; f.went?.(REACH); splash(f.pos.x + Math.sin(f.face) * n.d, f.pos.z + Math.cos(f.face) * n.d, 14); X.shake = Math.max(X.shake, 0.16); }
      mv.st = 'r'; mv.k = clamp((after - 0.1) / H.r); n.mode = mv.k < 0.62 ? 'stuck' : 'draw'; n.k = clamp((mv.k - 0.62) / 0.38); // stuck in the mud, then drawn out: her window
      if (after >= 0.1 + H.r) { mv.wet = false; mv.d = undefined; if (mv.i < m.hits.length - 1) { mv.i++; mv.t = 0; mv.glint = false; } else return true; }
      return false;
    };
    return m;
  }
  const near = (f) => !f.dry || f.dist < 5;
  /** She's stood near him, quite still, with her lid down, and she's never struck him. */
  let calm = 0, fished = 0, had = null; const STILL = 1.1, COST = 640 / 12, still = (f) => !f.hers && calm > STILL;
  /** So he gives up on her and gets on with what he came for: a fish, a pace or two from her feet. It takes some of the fight out of him. If she stirs, it's off. */
  const eats = may({ t: 'custom', cd: 0, run: (f, mv, dt) => {
    mv.st = 'r'; mv.sw = undefined; f.vel.x = f.vel.z = 0; f.glow = 0; const n = f.rig.neck;
    if (!mv.on) { f.hush = true; mv.on = { t: 0, wait: 0.5, n: 0 }; const s = f.dist < 2 ? 1.5 : 1.05, wet = (a) => deep(f.pos.x + Math.sin(a) * 1.9, f.pos.z + Math.cos(a) * 1.9); mv.to = wet(f.to + s) > wet(f.to - s) ? f.to + s : f.to - s; }
    if (calm < 0.2 && mv.on.t < mv.on.wait + 2.3 || f.hers) { f.hush = false; n.mode = 'rest'; f.rig.catch.visible = false; return true; }
    f.face = turnTo(f.face, mv.to, dt * 1.7); if (Math.abs(diff(f.face, mv.to)) > 0.12) { n.mode = 'hunch'; return false; }
    fish(f.rig, dt, f.pos, f.face, mv.on); const k = mv.on.t - mv.on.wait; if (k > 1.55) f.rig.catch.visible = k < 2.9;
    if (k > 2.75 && !mv.done) { mv.done = true; fished++; f.tire?.(COST, 'still'); }
    if (k < 3.1 && mv.t < 8) return false; f.hush = false; return true;
  } }, () => false);
  const crew = () => { const all = []; for (const b of X.crews?.beasts?.values() || []) if (b.crew === 'crew/holme' && b.loyal && b.place === 'place/heron') all.push(b); return all; };
  const once = may(strikes({ minD: 0.9, maxD: 3.5, cd: 0.5 }, [{ coil: 0.42, hold: [0.1, 0.95], r: 1.05, dmg: 45 }]), near);
  const twice = may(strikes({ minD: 0.9, maxD: 3.5, cd: 1.6, phase: 2 }, [{ coil: 0.42, hold: [0.1, 0.7], r: 0.24, dmg: 37 }, { coil: 0.3, hold: [0, 0.3], r: 1.1, dmg: 37 }]), near);
  const take = may(strikes({ minD: 0.9, maxD: 3.6, cd: 6, phase: 2, red: true, dmg: 34 }, [{ coil: 0.55, hold: [0.35, 0.8], r: 1.2 }]), near);
  // Under his beak, or behind him, she's in reach of his wings: spread, held up, and brought down together.
  const wings = may({ t: 'slam', w: 0.86, r: 0.95, radius: 3, dmg: 40, knock: 7, maxD: 2.3, cd: 2.4, sw: 'slam', demand: D.reach }, (f) => !still(f) && (f.hug > 0.85 || (f.dist < 2.7 && Math.abs(diff(f.face, f.to)) > 1.5)));
  // She's stood off out of his reach: up, and down where she was. Then he's spent. Past the crown of the holme he leaves her be, if she does him.
  const hop = may({ t: 'slam', leap: true, high: 3.8, w: 1.05, r: 1.25, radius: 1.95, dmg: 46, knock: 7, minD: 3.3, maxD: 26, cd: 4.5, sw: 'slam', demand: D.window }, (f) => !still(f) && (f.off > (f.life < f.maxLife * 0.25 ? 1.1 : 2.2) || f.cd < -3) && (away() < 8.5 || f.sinceHit < 7)); // and a stone's as good as standing there
  // Back to his water, the way he came. Not a blow.
  const home = may({ t: 'custom', cd: 1, run: (f, mv, dt, { way }) => {
    if (!mv.to) { mv.to = V(at.x, at.y, at.z); if (Math.hypot(P.pos.x - at.x, P.pos.z - at.z) < 3.4) mv.to.set(isle.x + 9.4, 0, isle.z + (P.pos.z > at.z ? -3.2 : 2.6)); mv.to.y = bed(mv.to.x, mv.to.z); mv.sx = f.pos.x; mv.sy = f.ground; mv.sz = f.pos.z; f.must = null; f.dry = 0; }
    const k = clamp(mv.t / 1.05), e = k * k * (3 - 2 * k); mv.st = 'r'; mv.sw = undefined; way.x = way.z = 0; f.vel.x = f.vel.z = 0;
    f.pos.x = lerp(mv.sx, mv.to.x, e); f.pos.z = lerp(mv.sz, mv.to.z, e); f.ground = lerp(mv.sy, mv.to.y, e); f.lift = Math.sin(k * Math.PI) * 2.6; f.face = turnTo(f.face, k < 0.6 ? Math.atan2(mv.to.x - mv.sx, mv.to.z - mv.sz) : f.to, dt * 5);
    if (k >= 1) { f.lift = null; f.alt = 0; splash(f.pos.x, f.pos.z, 16); return true; }
    return false;
  } }, (f) => f.dry > 3.4);
  // His patience, gone: he shakes himself out, twice the size. She has time to see it, or to use it.
  const ruffle = may({ t: 'custom', phase: 2, run: (f, mv, dt) => {
    mv.st = 'r'; mv.sw = 'threat'; f.rig.neck.mode = 'rear'; f.face = turnTo(f.face, f.to, dt * 2);
    if (Math.random() < dt * 14) splash(f.pos.x + (Math.random() - 0.5) * 2, f.pos.z + (Math.random() - 0.5) * 2, 3);
    if (mv.t < 1.05) return false; f.must = take; f.owed = 6; f.mcd[def.moves.indexOf(take)] = 0; return true;
  } }, () => false);

  const def = {
    life: 640, speed: 1.55, r: 0.8, size: SIZE, poise: 117, keep: 2.9, acorns: 120, sight: 14, water: true, // 1200: v1's
    rig: () => heron(),
    moves: [once, twice, take, wings, hop, home, ruffle, eats],
    tires: { roll: 52, miss: 52, guard: 18, parry: 110 },
    sits: (rig, dt, f) => { f.face = turnTo(f.face, Math.atan2(P.pos.x - f.pos.x, P.pos.z - f.pos.z), dt * 1.6); rig.root.rotation.y = f.face; rig.neck.mode = f.t < 1.1 ? 'rest' : 'sit'; rig.tired = true; rig.pose(dt, { speed: 0, run: 0, act: null, look: undefined }); return f.t > 4.2; }, // he folds himself up, a bit at a time
    phases: (f) => { f.must = ruffle; f.owed = 4; },
  };

  // ------------------------------------------------ fishing: what he's doing when she first sees him, and what he goes back to
  function fish(rig, dt, pos, face, t) { // t: { t, i }, kept by whoever's fishing. Gives back true while he's at it
    const n = rig.neck; t.t += dt; const wet = deep(pos.x + Math.sin(face) * 1.9, pos.z + Math.cos(face) * 1.9) > 0.12;
    if (t.t < t.wait + 1 && Math.hypot(P.pos.x - pos.x - Math.sin(face) * 1.9, P.pos.z - pos.z - Math.cos(face) * 1.9) < 1.5) { n.mode = 'rest'; t.t = Math.min(t.t, t.wait - 0.6); return; } // she's standing in his fishing: he looks at her till she isn't
    if (!wet || t.t < t.wait) { n.mode = 'hunch'; if (t.t > 60) t.t = 0; rig.catch.visible = false; return; }
    const k = t.t - t.wait, x = pos.x + Math.sin(face) * 1.9, z = pos.z + Math.cos(face) * 1.9;
    if (k < 1.5 - SNAP) { n.mode = 'coil'; n.k = clamp(k / 0.6); }
    else if (k < 1.5) { if (!t.lit) { t.lit = true; rig.root.updateMatrixWorld(true); X.sys.combat?.fx.flash(rig.j.head.localToWorld(tip.set(0, -0.01, 0.78)), 0xfff0c0, { size: 1.1, t: 0.2 }); } }
    else if (k < 1.95) { n.mode = k < 1.6 ? 'strike' : 'stuck'; n.d = 1.9; n.y = pool - pos.y - 0.1; if (!t.wet && k > 1.55) { t.wet = true; splash(x, z, 9); rig.catch.visible = t.n++ % 3 !== 1; } } // he misses, too
    else if (k < 2.9) { n.mode = 'rear'; if (t.gives && k > 2.5 && rig.catch.visible && !gift && watched(pos)) toss(rig.j.head.localToWorld(tip.set(0, 0, 0.72))); }
    else if (k < 3.3) { rig.catch.visible = false; }
    else { t.t = 0; t.wait = 3.2 + Math.random() * 4; t.lit = t.wet = false; }
  }
  const mine = { t: 0, wait: 1.6, n: 0 }, after = { t: 0, wait: 3, n: 0, gives: true };

  // Spared, he puts one of his fish on the grass by her, once, and goes back to it. Nobeast says anything about it.
  let gift = null; const KEPT = 'stillwater/fish';
  const watched = (p) => { if (X.view || Math.hypot(P.pos.x - isle.x, P.pos.z - isle.z) > 12) return false; from.set(p.x, p.y + 2, p.z).project(X.camera); return from.z < 1 && Math.abs(from.x) < 0.8 && Math.abs(from.y) < 0.8; };
  function laid() { const g = new THREE.Mesh(FISH, FISH_MAT), tail = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.09, 4).rotateZ(-Math.PI / 2).scale(1, 1, 0.3), FISH_MAT); tail.position.x = -0.17; g.add(tail); g.scale.setScalar(SIZE); X.scene.add(g); return g; }
  function toss(p) {
    const dx = P.pos.x - p.x, dz = P.pos.z - p.z, d = Math.hypot(dx, dz), far = Math.min(7.5, d - 1.4); let to = null; // as far her way as he can throw it
    for (let r = far; r > 1 && !to; r -= 0.25) { const x = p.x + (dx / d) * r, z = p.z + (dz / d) * r, y = bed(x, z); if (y > pool + 0.2) to = V(x, y + 0.06, z); }
    if (to) gift = { g: laid(), from: p.clone(), to, t: 0 };
  }
  /** Nothing drives him off his ledge into the deep: not the last blow, nor the slope past the lip of it once the fight's done. */
  function ledge(dt, f) {
    if (f.lift !== null) return; if (deep(f.pos.x, f.pos.z) < 0.66) { ok.x = f.pos.x; ok.z = f.pos.z; return; }
    f.pos.x = ok.x += clamp(at.x - ok.x, -dt, dt); f.pos.z = ok.z += clamp(at.z - ok.z, -dt, dt); f.vel.x = f.vel.z = 0; f.pos.y = f.ground = Math.max(f.ground, bed(ok.x, ok.z));
  }
  /** She stands off from him, sat or fishing, unless it's into the deep. */
  function clear(rig) { const x = P.pos.x, z = P.pos.z; solid(X, rig, 1.3); if (deep(P.pos.x, P.pos.z) > 0.6) { P.pos.x = x; P.pos.z = z; } }
  function lies(dt, rig) {
    if (!gift) { const k = X.body.flag(KEPT); if (k) { gift = { g: laid(), to: V(...k), t: 9 }; } else return; }
    const q = gift, T = 0.75; q.t += dt; if (q.t < T) { const k = q.t / T; if (rig) rig.catch.visible = false; q.g.position.lerpVectors(q.from, q.to, k); q.g.position.y += Math.sin(k * Math.PI) * 1.5; q.g.rotation.set(0, 1.9, k * 9); return; }
    if (!q.down) { q.down = true; X.body.flag(KEPT, q.to.toArray().map((n) => +n.toFixed(2))); }
    const f = q.t < T + 2.4 ? Math.max(0, Math.sin((q.t - T) * 13)) * (1 - (q.t - T) / 2.4) : 0; q.g.position.copy(q.to); q.g.position.y += f * 0.14; q.g.rotation.set(Math.PI / 2, f * 0.7, 0.5); // it flaps, and then it doesn't
  }

  // Lilies where the ledge gives out: past them it's deep. The one edge of his ground she couldn't otherwise have seen.
  const lilies = (() => {
    const spots = []; for (let i = 0; i < 46; i++) {
      const a = -2.45 + (i / 45) * 4.9, q = (k) => { const v = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453; return v - Math.floor(v); }, s = Math.sin(a), c = Math.cos(a); let r = 5; while (r < 15 && deep(isle.x + c * r, isle.z + s * r) < 0.68) r += 0.15;
      for (let k = 0; k < 2; k++) { const e = r + 0.25 + q(k) * 1.1 + k * 0.5, x = isle.x + Math.cos(a + (q(k + 3) - 0.5) * 0.09) * e, z = isle.z + Math.sin(a + (q(k + 3) - 0.5) * 0.09) * e; if (lib.waterAt(x, z) !== null) spots.push([x, z, 0.24 + q(k + 6) * 0.24, q(k + 9) * 6.3, k === 0 && i % 5 === 2]); }
    }
    const pads = new THREE.InstancedMesh(new THREE.CircleGeometry(1, 7, 0.35, 5.6).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0xffffff, flatShading: true }), spots.length), blooms = new THREE.InstancedMesh(new THREE.ConeGeometry(0.11, 0.13, 6, 1, true).rotateX(Math.PI), new THREE.MeshLambertMaterial({ color: 0xf4eef0, side: THREE.DoubleSide, flatShading: true }), spots.filter((q) => q[4]).length);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = V(0, 1, 0), c = new THREE.Color(); let b = 0;
    spots.forEach(([x, z, r, a, bloom], i) => { m.compose(tip.set(x, pool + 0.03, z), q.setFromAxisAngle(up, a), from.set(r, 1, r)); pads.setMatrixAt(i, m); pads.setColorAt(i, c.setHex([0x5c8a38, 0x6f9440, 0x8a8a3a][i % 3])); if (bloom) blooms.setMatrixAt(b++, m.compose(tip.set(x + r * 0.5, pool + 0.12, z), q, from.set(1, 1, 1))); });
    for (const g of [pads, blooms]) { g.computeBoundingSphere(); g.matrixAutoUpdate = false; X.scene.add(g); }
  })();

  return {
    title: 'the Grey Patience', // v1
    def, lines, arena, near: 0.01,
    waits(dt, f) {
      water(); ledge(dt, f); const struck = f.life < whole - 0.5; whole = f.life; this.near = struck || f.dist < 2.3 || (f.dist < 6.5 && P.pos.y < pool - 0.03) ? 40 : 0.01; // her feet in his water; or struck from the bank, which he minds too
      if (f.state !== 'idle') { f.rig.neck.mode = 'rest'; return; }
      f.homeFace = BACK; f.face = turnTo(f.face, f.homeFace, dt * 1.5); f.wx = f.home.x; f.wz = f.home.z; f.turnT = 9; // side-on to whoever comes over the water, and he doesn't stir
      if (Math.abs(diff(f.face, f.homeFace)) > 0.1) { f.rig.neck.mode = 'rest'; return; }
      fish(f.rig, dt, f.pos, f.face, mine);
    },
    begin(f) {
      f.hug = f.off = f.dry = f.owed = 0; f.must = null; calm = fished = 0; f.hush = false; f.rig.catch.visible = false; was = f.face;
      const stands = f.constructor.prototype.stands; f.stands = (x, z) => { if (!stands.call(f, x, z)) return false; const w = deep(f.pos.x + x * (f.r + 0.55), f.pos.z + z * (f.r + 0.55)); return f.dry > 0 || (w > 0.06 && w < 0.62); }; // the edge of his water is the edge of his world, and he fishes where he can stand
      let i = 0; for (const b of crew()) { const k = i >> 1, side = i++ % 2 ? 1 : -1; let r = 7; do { r -= 0.25; from.set(isle.x + (0.62 - k * 0.3) * r, 0, isle.z + side * (0.78 + k * 0.1) * r); } while (r > 2 && deep(from.x, from.z) > -0.12); b.spot = { x: from.x, z: from.z }; } // his crew get back along the grass to either side, out of her road
    },
    step(dt, f) {
      if (f.must === eats) f.cd = Math.min(f.cd, 0.2); else if (had && !f.mv && f.hers === false && f.life < f.maxLife * 0.9) f.cd += 1 + 1.3 * (1 - f.life / f.maxLife); had = f.mv; // (he gets his breath)
      water(); const d = deep(P.pos.x, P.pos.z), me = X.sys.combat.me;
      if (d < 0.6) { hers.x = P.pos.x; hers.z = P.pos.z; } else if (me?.st === 'attack' && P.mode === 'walk') { P.pos.x = hers.x; P.pos.z = hers.z; P.vel.x = P.vel.z = 0; } // a blow of her own doesn't carry her off the ledge (the last one did: he was gone from in front of it)
      ledge(dt, f);
      if (!f.alive) return clear(f.rig); afloat(X, f.mv?.ring); if (swam > 0) { swam -= dt; const c = api.all?.get('stillwater'); if (c) c.away = 0; }
      calm = me?.st === 'free' && !me.guard && P.mode === 'walk' && f.dist < 5.5 && Math.hypot(P.vel.x, P.vel.z) < 0.4 ? calm + dt : 0;
      f.hug = f.dist < 2.35 ? f.hug + dt : 0; f.off = f.dist > 4.2 ? f.off + dt : 0; f.dry = deep(f.pos.x, f.pos.z) < 0.03 && f.lift === null ? f.dry + dt : 0;
      if (f.must && (f.owed -= dt) < 0) f.must = null;
      const shy = away() > 8.5 && f.off > 4 && f.sinceHit > 4 && !f.mv && f.stun <= 0; if (f.shy && !shy) f.rig.catch.visible = false; f.shy = shy; // she's gone where he won't follow. He's done with it, then, and there are fish
      if (shy) { f.vel.x = f.vel.z = 0; f.face = turnTo(was, BACK, dt * 1.5); if (Math.abs(diff(f.face, BACK)) < 0.1) fish(f.rig, dt, f.pos, f.face, mine); else f.rig.neck.mode = 'rest'; }
      else if (!f.mv) { f.rig.neck.mode = !f.hers && f.life < f.maxLife * 0.3 ? 'hunch' : 'rest'; if (f.stun <= 0) f.face = turnTo(was, f.face, dt * 2.1); } // slow to turn: that's how she gets round him
      was = f.face;
    },
    end(f) { water(true); if (f?.alive) { f.life = f.maxLife; f.rig.neck.mode = 'rest'; f.must = null; mine.t = 0; } for (const b of crew()) b.spot = null; },
    /** Beaten, he's folded up in the shallows. Spared, he's on his feet and fishing: it's what she gave him. (But not in the middle of a word: the lens is on his face then, and it was all neck, 12-26; and then all back.) */
    seat(rig, dt, c) {
      water(); const spared = G.one('captain/stillwater', 'sparedBy') === 'player/page', here = c.restAt === c.place;
      if (spared && here) { rig.root.rotation.y = rig.turned = X.ui.state.talk ? rig.root.rotation.y : turnTo(rig.turned ?? rig.root.rotation.y, BACK, dt * 0.9); if (X.ui.state.talk) rig.neck.mode = 'rest'; else fish(rig, dt, c.restPos, rig.turned, after); lies(dt, rig); } else { rig.neck.mode = 'sit'; rig.catch.visible = false; }
      if (!rig.seated) { rig.seated = true; rig.pose(2, { speed: 0 }); } // he was down already: no getting up to do it again
      rig.pose(dt, { speed: 0, run: 0, act: null, look: undefined }); mutter(c, dt); if (here) clear(rig);
    },
  };
};

// ---------------------------------------------------------------- the heron. makeBeast's, older and shaggier, with a neck of his own
// The neck is worked out here every step. n.mode is how he's holding it; a strike is solved so that the tip of the beak
// is where the blow is. Angles are from upright, forward: the body's pitch, the neck's two halves, and the beak (0 is
// level, more is down); then how far the body has gone forward.
const HOW = {
  rest: [0.02, -0.62, 0.52, 0.12, 0], hunch: [-0.1, -1.25, 1.2, 0.3, -0.02], coil: [0.2, -1.5, 0.95, 0.3, -0.16], gape: [0.05, -1.3, 0.5, 0.2, -0.2],
  rear: [-0.3, -0.1, 0.12, -0.35, -0.05], sit: [0.1, -1.05, 1.5, 0.55, 0], draw: [0.12, -0.5, 0.8, 0.5, 0],
};
const NECK = 0.5, NAPE = 0.5765, BEAK = 0.775, UP = 0.1947, FWD = 0.298; // the rig's own lengths (foes.js, BIRDS.heron)
const HARD = { strike: 75, stuck: 40, coil: 8, gape: 7, draw: 9, hunch: 3.5, rear: 9 };
function heron() {
  const rig = makeBeast('heron', { fur: 0x929eac, cloth: 0x586678, belly: 0xe6e8e4, shadow: false }), { j } = rig, pose = rig.pose, n = (rig.neck = { mode: 'rest', k: 0, d: 2.5, y: 0 });
  dress(rig, 'heron', (P_) => {
    for (const s of [-1, 1]) { P_('head', CONE, 0x14161c, 0.034, 1.05, 0.02, s * 0.06, 0.02, -0.58, -1.92, 0, s * 0.08); P_('head', BOX, 0x14161c, 0.02, 0.075, 0.24, s * 0.155, 0.075, 0.0, 0.12, 0, 0, 0); } // the long black plumes, and the stripe they grow from
    for (let k = 0; k < 7; k++) { const a = (k - 3) * 0.34; P_('neck', CONE, k % 2 ? 0xf4f4ee : 0xb4bec8, 0.055, 0.62 - Math.abs(k - 3) * 0.06, 0.03, Math.sin(a) * 0.12, -0.12, 0.06 + Math.cos(a) * 0.08, Math.PI - 0.22, 0, -a * 0.4, 0.15); } // the shag of his breast
    for (let k = 0; k < 6; k++) P_('body', CONE, k % 2 ? 0xc8d0d8 : 0x9aa6b4, 0.05, 0.8, 0.025, (k - 2.5) * 0.105, 0.17 - Math.abs(k - 2.5) * 0.03, -0.42, -1.85, 0, (k - 2.5) * 0.06, 0.1); // and of his back
    for (const s of [-1, 1]) P_('body', SPH, 0x1c2028, 0.09, 0.13, 0.12, s * 0.225, 0.09, 0.26, 0.3); // black at the bend of each wing
    for (const s of [-1, 1]) for (let k = 0; k < 3; k++) P_(`neck${k > 1 ? '2' : ''}`, BOX, 0x2a2e36, 0.02, 0.1, 0.02, s * 0.03, k > 1 ? 0.1 : 0.12 + k * 0.2, 0.085, 0, 0, 0, 0); // the streaks down his throat
  });
  const fish = (rig.catch = new THREE.Mesh(FISH, FISH_MAT)); fish.position.set(0, -0.02, 0.72); fish.rotation.y = Math.PI / 2; fish.visible = false; j.head.add(fish);
  const cur = [...HOW.rest], tgt = [0, 0, 0, 0, 0]; let own = 1, leg = 0, sunk = 0;
  /** The beak's tip to d paces off and y up: the body goes over and forward for what the neck can't reach. */
  function solve(d, y) {
    d /= rig.size; y /= rig.size; let b = 0.35, z = 0, S = [0, 0], L = 0;
    for (let i = 0; i < 9; i++) { S = [j.body.userData.y + Math.cos(b) * UP - Math.sin(b) * FWD, z + Math.cos(b) * FWD + Math.sin(b) * UP]; L = Math.hypot(S[0] - y, d - S[1]); if (L < NECK + NAPE + BEAK - 0.04) break; b = Math.min(0.95, b + 0.12); z = Math.min(0.62, z + 0.08); }
    const dir = Math.atan2(S[0] - y, d - S[1]), H = [y + Math.sin(dir) * BEAK, d - Math.cos(dir) * BEAK], hy = H[0] - S[0], hz = H[1] - S[1], h = clamp(Math.hypot(hy, hz), 0.12, NECK + NAPE - 0.01), to = Math.atan2(hz, hy);
    const e = Math.acos(clamp((NECK * NECK + h * h - NAPE * NAPE) / (2 * NECK * h), -1, 1)), a1 = to - e, ey = Math.cos(a1) * NECK, ez = Math.sin(a1) * NECK; // the elbow of it up
    tgt[0] = b; tgt[1] = a1; tgt[2] = Math.atan2(hz - ez, hy - ey); tgt[3] = dir; tgt[4] = z;
  }
  j.body.userData.y = j.body.position.y;
  rig.pose = (dt, s) => {
    if (s.act?.a === 'down' || s.act?.a === 'sit') { s.act.a = 'sit'; n.mode = 'sit'; } // beaten, he folds up where he stands: on his side he'd be under the water
    pose(dt, s); const a = s.act?.a, mine = (s.alt || 0) <= 0.3 && !['stagger', 'dazed', 'down'].includes(a); own += ((mine ? 1 : 0) - own) * (1 - Math.exp(-(mine ? 12 : 22) * dt));
    if (n.mode === 'strike' || n.mode === 'stuck') solve(n.d, n.y); else for (let i = 0; i < 5; i++) tgt[i] = HOW[n.mode][i];
    if (n.mode === 'coil' || n.mode === 'gape') for (let i = 0; i < 5; i++) tgt[i] = lerp(HOW.rest[i], tgt[i], 0.3 + 0.7 * out(n.k));
    const m = 1 - Math.exp(-(rig.tired && n.mode === 'sit' ? 2 : HARD[n.mode] || 6) * dt); for (let i = 0; i < 5; i++) cur[i] += (tgt[i] - cur[i]) * m;
    const one = n.mode === 'hunch' ? 1 : 0, sit = n.mode === 'sit' ? 1 : 0; leg += (one - leg) * (1 - Math.exp(-4 * dt)); sunk += (sit - sunk) * (1 - Math.exp(-(rig.tired ? 1.7 : 5) * dt));
    if (own > 0.02) {
      const b = j.body, w = own; b.rotation.x = lerp(b.rotation.x, cur[0], w); b.position.z = lerp(b.position.z, cur[4], w); b.position.y -= (Math.max(0, cur[0]) * 0.14 + sunk * 0.95) * w;
      j.neck.rotation.x = lerp(j.neck.rotation.x, cur[1] - cur[0], w); j.neck2.rotation.x = lerp(j.neck2.rotation.x, cur[2] - cur[1], w); j.head.rotation.x = lerp(j.head.rotation.x, cur[3] - cur[2], w);
      if (n.mode !== 'rest' && n.mode !== 'hunch') j.head.rotation.y *= 1 - w; // a beak that's aimed doesn't look about
      j.jaw.rotation.x = n.mode === 'gape' ? 0.85 * n.k : n.mode === 'rear' ? 0.5 : 0.02;
      const lean = Math.asin(clamp(cur[4] / 1.24, -0.6, 0.6)) * 0.85; // his feet stay where they are; it's the rest of him that goes
      for (const q of ['legL', 'legR']) j[q].rotation.x = lerp(j[q].rotation.x, j[q].rotation.x - cur[0] + lean, w);
    }
    j.legR.rotation.x += leg * 1.5; j.legR.scale.y = 1 - 0.45 * leg - 0.7 * sunk; j.legL.scale.y = 1 - 0.7 * sunk;
  };
  rig.pose(1, { speed: 0 });
  return rig;
}

// ---------------------------------------------------------------- what the two captains of the water share (brackwater.js uses these)
export const SPH = new THREE.SphereGeometry(1, 7, 5), CONE = new THREE.ConeGeometry(1, 1, 5), BOX = new THREE.BoxGeometry(1, 1, 1), CYL = new THREE.CylinderGeometry(1, 1, 1, 6);
const FISH = new THREE.OctahedronGeometry(1, 0).scale(0.17, 0.05, 0.035), FISH_MAT = new THREE.MeshLambertMaterial({ color: 0xe4eef2, flatShading: true });
const kept = new Map(), mtx = new THREE.Matrix4(), pt = new THREE.Vector3(), quat = new THREE.Quaternion(), eul = new THREE.Euler(), scl = new THREE.Vector3(), off = new THREE.Vector3(), col = new THREE.Color();
/**
 * More on a beast than makeBeast knows how to put there, stuck to its joints as its own parts are, and lit with it: one
 * more draw call. parts(P): P(joint, shape, colour, half sizes x3, place x3, turn x3, shade).
 */
export function dress(rig, key, parts) {
  let g = kept.get(key);
  if (!g) {
    const pos = [], cols = [], skin = [], idx = [];
    parts((to, geo, hex, sx, sy, sz, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, shade = 0.3) => {
      const i = rig.j[to].userData.i, p = geo.attributes.position, base = pos.length / 3; mtx.compose(off.set(x, y, z), quat.setFromEuler(eul.set(rx, ry, rz)), scl.set(sx, sy, sz)); col.setHex(hex);
      let lo = Infinity, hi = -Infinity; for (let k = 0; k < p.count; k++) { pt.fromBufferAttribute(p, k).applyMatrix4(mtx); pos.push(pt.x, pt.y, pt.z); lo = Math.min(lo, pt.y); hi = Math.max(hi, pt.y); }
      for (let k = 0; k < p.count; k++) { const t = hi > lo ? (pos[(base + k) * 3 + 1] - lo) / (hi - lo) : 1, m = 1 - shade + shade * t; cols.push(col.r * m, col.g * m, col.b * m); skin.push(i, 0, 0, 0); }
      for (let k = 0; k < geo.index.count; k++) idx.push(base + geo.index.getX(k));
    });
    const n = pos.length / 3, w = new Uint8Array(n * 4); for (let i = 0; i < n; i++) w[i * 4] = 255;
    g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3)); g.setAttribute('skinIndex', new THREE.Uint8BufferAttribute(skin, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(w, 4, true)); g.setIndex(idx); kept.set(key, g);
  }
  const m = new THREE.SkinnedMesh(g, rig.mesh.material); m.bind(rig.mesh.skeleton, rig.mesh.bindMatrix); m.boundingSphere = rig.mesh.boundingSphere.clone(); rig.root.add(m); return m;
}
/** combat.js lays its rings on the land, which here is the pond's bed: lift one to the top of the water, where she can see it. */
export function afloat(X, ring) {
  const e = ring?.edge.geometry.attributes.position; if (!e || ring.laid === e.version) return;
  const f = ring.fill.geometry.attributes.position, n = e.count / 3, top = (x, z, y) => Math.max(y, (X.lib.waterAt(x, z) ?? -99) + 0.06), was = ring.fill.position.y, mid = top(ring.x, ring.z, was);
  for (let i = 0; i < n * 2; i++) { const y = top(e.getX(i), e.getZ(i), e.getY(i)); if (i < n) f.setY(i, y - mid); e.setY(i, y); }
  ring.fill.position.y = mid; e.needsUpdate = f.needsUpdate = true; ring.laid = e.version;
}
/** Water about her knees slows her (X.wade), on their grounds. If main.js or another has the say of X.wade, this keeps out of it. */
export function wading(X) {
  let mine; const { P, lib, bus } = X, clear = () => { if (X.wade === mine) X.wade = undefined; mine = undefined; };
  bus.on('place', clear);
  return (stop) => {
    if (stop && !X.body.alive) return clear(); if (X.wade !== undefined && X.wade !== mine) return;
    const w = lib.waterAt(P.pos.x, P.pos.z), d = w === null ? 0 : w - P.pos.y; X.wade = mine = d > 0.28 ? 0.74 : d > 0.1 ? 0.87 : undefined;
  };
}
