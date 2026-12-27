// The fight. Her five verbs, the beasts' minds, and what both throw off when they meet.
//
// Ported from the 2D game (greenstone/index.html: LIGHT, HEAVY, SHOVE, startRoll, hurtPlayer, Enemy) and kept to its
// timings; distances are this world's. The design's law ("Experience design"): five verbs that never change; pale is a
// wind-up, red can only be rolled, a bright spark is a blow landing, a dull thud is armor; a parry is always the same
// gold flash, hitstop, stagger and event, whatever parried; raising the guard shoves close beasts back a step for
// breath; one or two press her at once and the rest wait their turn; nobeast dies.
//
// She fights with what the world says she holds, and nothing else: no tool/blade and she shoves, no tool/lid and her
// guard is only her arms. The billhook is her heavy blow; the hazel pole answers a beast out of the billhook's reach.
//
// What another system may use is the object at the foot of this file, and ../ENGINE.md says how. In short:
//   spawn(def, pos, o) -> foe      a def is data (foes.js, KINDS), or the name of a common kind
//   hurt(dmg, from, o)             hits her, through guard, roll and parry; says what came of it
//   strike(foe, dmg, o)            hits a beast (the sling, a companion): { poise, heavy, from, knock, stun, light }
//   act(name, seconds)             how she stands for a moment ('sit', 'reach', 'offer'); act(null) ends it
//   fx                             burst ring flash swoosh shot fire
import { makeBeast, KINDS, DEMAND, HELD, WILD, LINEAGE, APART } from './foes.js';

const TAU = Math.PI * 2;
// v1's timings: w wind-up, a active, r recovery; reach and arc; step carries her forward; br is breath (a cut costs a
// little more than v1's 16 and 20, and the next waits a little longer: five in a row leave her with none, and that's
// what a beast waits for).
const LIGHT = [
  { w: 0.13, a: 0.13, r: 0.3, dmg: 14, poise: 9, reach: 1.85, arc: 2.1, step: 0.95, br: 20, sw: 'R' },
  { w: 0.13, a: 0.13, r: 0.3, dmg: 14, poise: 9, reach: 1.85, arc: 2.1, step: 0.95, br: 20, sw: 'L' },
  { w: 0.18, a: 0.12, r: 0.42, dmg: 19, poise: 16, reach: 2.2, arc: 1.0, step: 1.5, br: 26, sw: 'T', knock: 3.4 },
];
const HEAVY = { w: 0.42, a: 0.15, r: 0.42, dmg: 32, poise: 30, reach: 2.0, arc: 1.9, step: 1.2, br: 30, sw: 'O', heavy: true, knock: 3.2 };
const BILL = { w: 0.52, a: 0.16, r: 0.5, dmg: 46, poise: 46, reach: 2.45, arc: 2.3, step: 1.3, br: 34, sw: 'O', heavy: true, knock: 4.2, hand: 'billhook' };
const POLE = { w: 0.4, a: 0.15, r: 0.48, dmg: 26, poise: 24, reach: 3.7, arc: 0.55, step: 0.9, br: 26, sw: 'T', heavy: true, knock: 5.5, hand: 'pole', high: 3.6 };
const SHOVE = { w: 0.1, a: 0.12, r: 0.3, dmg: 4, poise: 12, reach: 1.35, arc: 1.7, step: 0.5, br: 12, sw: 'X', knock: 5.5 };
const CHARGE = 0.55;                       // how long past the wind-up a heavy blow can be held; full, it hits half as hard again
const ROLL = { dur: 0.56, speed: 9.2, safe: 0.4, br: 22 }, HOP = { dur: 0.36, speed: 6.6, safe: 0.22, br: 14 };
const SPENT = { roll: 0.14, miss: 0, guard: 0.14, parry: 0.34 }; // and what it takes out of a wild one, or one of Tally's posts: three blows turned as they land, and it has to sit down (gentle.js, wind)
const TIRES = { roll: 1 / 60, miss: 1 / 60, guard: 1 / 120, parry: 1 / 20 }; // what a blow of a captain's that comes to nothing takes out of him, of his whole life, if his def.tires doesn't say (in life, not in parts of it)
const PARRY = 0.17;                        // the guard went up this short a time before the blow landed (v1)
const SHOVE_R = 1.9, SHOVE_BR = 12;        // raising the guard shoves beasts this near, for this much breath
const SOFT = (v) => (v === 1 ? 0.65 : v ? 0.37 : 1); // how much of a blow she takes: as they are, softer, softest (what it costs her breath is eased by the same in both). `true` is a save from when there was one step, a half: softest's the nearer
const RUN_BR = 13, BUF = 0.38, BUSY = 0.5; // how long a press is good for: in a swing or a stagger, the last half second of it
const SIGHT_UP = 2.6;                      // a beast further above or below her than this isn't in the fight
const GOLD = 0xffd24a, DULL = 0x8a8478, STRAW = 0xffe2a0, RED = 0xff1408, BLOOD = 0xc8382a, DUST = 0xb8a888, STEEL = 0xd4e8ff, TUFT = 0x54443a, PUFF = 0xc4ccd2;

const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x), lerp = (a, b, k) => a + (b - a) * k;
const diff = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
const turnTo = (a, b, k) => a + clamp(diff(a, b), -k, k);

// Every sentence of this file's a player can read.
const WORDS = {
  dry: 'The flask is dry. A hearth will fill it.',               // v1
  helm: 'Its helm turns the blade. Go heavy.',                     // new (after v1's "A heavier blow might do it.")
  shield: 'Its shield turns the blade. Go round, or go heavy.',   // new
  stolen: (n) => `The magpie has ${n} of your acorns.`,           // new
  back: (n) => `Your acorns again, all ${n}.`,                    // new (after v1's "Every acorn still in it.")
};

export default function make(X) {
  const { THREE, scene, bus, body, input, P, C, G, lib, Q } = X;
  const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
  const foes = [];
  const fx = makeFx(X, { hurt, strike, foes });
  const told = (k) => { const f = `combat/told/${k}`; if (body.flag(f)) return true; body.flag(f, 1); return false; }; // things said once to a page, and not again: the dull spark, and the blade stopping short, say the rest
  const TRY = Q.has('dummies') || Q.has('arms'); // the practice ground arms her: tests only

  // ================================================================ her
  const gear = { blade: false, lid: false, shard: false, bill: false, pole: false };
  const me = { st: 'free', t: 0, A: null, n: -1, swung: false, hit: new Set(), charge: 0, full: false, buf: null, bufT: 0,
    guard: false, wasGuard: false, guardT: 9, lastRaise: -99, jolt: 0, dir: 0, roll: ROLL, back: false, stun: 0, spent: false, wait: 0, grace: 0,
    act: null, actT: 0, actK: 0, drawn: -9, aim: null, kx: 0, kz: 0, flick: 0, flickT: 0, lookT: 0, blind: 0, downT: 0, sipped: 0, late: 0, pressed: false, sag: 0, asked: false, puffT: 0, letGo: 0, hilt: 0, put: null };
  const out = { x: 0, z: 0 }, hold = {}; // what control hands back, reused
  const now = () => X.time;
  const go = (st) => { me.st = st; me.t = 0; };
  const s = body.s;
  const press = { n: 0, shots: 0, last: -9 };

  function sync() {
    gear.blade = TRY || G.holds('tool/blade'); gear.lid = TRY || G.holds('tool/lid'); gear.shard = G.holds('piece/ninefold') || Q.get('arms') === 'shard';
    gear.bill = G.holds('tool/billhook') || Q.get('arms') === 'bill'; gear.pole = G.holds('tool/pole') || Q.get('arms') === 'pole';
    if (X.page.gear) Object.assign(X.page.gear, { blade: gear.blade, lid: gear.lid, shard: gear.shard });
    wild();
  }

  /** What her heavy blow is made of, for the beast she's facing. */
  function heavyOf() {
    if (!gear.blade && !gear.bill && !gear.pole) return SHOVE;
    if (gear.pole) { // the pole for what the rest can't reach: a beast beyond the hook, or one in the air
      const f = X.lock?.alive ? X.lock : nearestAhead(4.4, 1.2);
      if (f) { const d = flat(f.pos) - f.r; if ((f.alt || 0) > 1.3 || (d > 2.15 && d < 4.2)) return POLE; }
      if (!gear.blade && !gear.bill) return POLE;
    }
    return gear.bill ? BILL : HEAVY;
  }
  const flat = (p) => Math.hypot(p.x - P.pos.x, p.z - P.pos.z);
  const strolling = () => Math.hypot(P.vel.x, P.vel.z) < 4; // on her feet, and not running (a walk's 3.4, a run's 6.2)
  const toward = (p) => Math.atan2(p.x - P.pos.x, p.z - P.pos.z);
  function nearestAhead(far, half, face = P.face) {
    let best = null, bd = far;
    for (const f of foes) { if (!f.alive || f.asleep || f.mind || Math.abs(f.pos.y - P.pos.y) > SIGHT_UP + (f.alt || 0)) continue; const d = flat(f.pos) - f.r; if (d < bd && Math.abs(diff(face, toward(f.pos))) < half) { bd = d; best = f; } }
    return best;
  }

  function startBlow(A, n) {
    go('attack'); me.A = A; me.n = n; me.swung = false; me.hit.clear(); me.jarred = 0; me.charge = 0; me.full = false; me.guard = false; me.drawn = now();
    s.breath = Math.max(-10, s.breath - A.br); me.wait = 0.8;
    me.aim = X.lock || nearestAhead(A.reach + 1.4, 1.35); // she turns to a beast close in front of her, locked on or not
  }
  function startRoll(w) {
    const hop = w.m < 0.2; me.roll = hop ? HOP : ROLL; me.back = hop; me.dir = hop ? P.face + Math.PI : Math.atan2(w.x, w.z);
    s.breath = Math.max(-10, s.breath - me.roll.br); me.wait = 0.7; go('roll'); me.guard = false; me.dodged = false;
    bus.emit('roll'); fx.burst(P.pos, 4, DUST, { up: 0.6, speed: 1.6, size: 0.09, g: 2, life: 0.4 });
  }

  /** Nothing solid between her and it: she doesn't watch a beast through a floor, or the deck over her head. (A captain who's at her she always knows of.) */
  const eyes = V(), mid = V(), sees = (f) => f.boss && f.on || !X.solidBetween(eyes.set(P.pos.x, P.pos.y + 1.1, P.pos.z), mid.set(f.pos.x, f.pos.y + f.tall * 0.6, f.pos.z));
  const framed = (f) => { mid.set(f.pos.x, f.pos.y + f.tall * 0.6, f.pos.z).project(X.camera); return mid.z < 1 && Math.abs(mid.x) < 1 && Math.abs(mid.y) < 1; };
  // The lock: the nearest beast within five paces, whichever way the lens looks; then the nearest she can see, one that's in the picture first; again, or a long way off, lets go; a flick of the look goes to the next one over.
  // But a captain at her elbow, and nobeast else to look at, isn't let go of by a second press: she meant to look at him, and swung at nothing (12-26). Held, it lets go of anybeast.
  const only = (f) => f.boss && f.on && flat(f.pos) - f.r < 7 && !foes.some((q) => q !== f && q.alive && !q.calm && flat(q.pos) < 15);
  function lockOn() {
    if (X.lock) { if (only(X.lock)) me.letGo = 0.4; else X.lock = null; return; }
    // In a fight it's whoever's nearest of those that are up, wherever he is, and whichever way the lens looks (a spear had her from behind it, and the
    // button swung the picture right round, 12-26). If the only one up is where she can't see him, it does nothing at all.
    const up = foes.filter((f) => f.alive && f.on && !f.calm); let near = 1e9; for (const f of up) { if (f.unseen || flat(f.pos) > 15 || Math.abs(f.pos.y - P.pos.y) > 7) continue; const v = flat(f.pos) - f.r + (sees(f) ? 0 : 3); if (v < near) { near = v; X.lock = f; } } if (X.lock || up.length) return;
    let best = null, bs = 1e9; const fx_ = -Math.sin(C.yaw), fz = -Math.cos(C.yaw); X.camera.updateMatrixWorld();
    for (const f of foes) {
      if (!f.alive || f.calm) continue; const dx = f.pos.x - P.pos.x, dz = f.pos.z - P.pos.z, d = Math.hypot(dx, dz); if (d > 15 || Math.abs(f.pos.y - P.pos.y) > 7) continue;
      const v = d < 5 ? d - (f.on ? 200 : 100) : d * (1.6 - (dx * fx_ + dz * fz) / (d || 1)) * (framed(f) ? 1 : 2.5); if (v < bs && sees(f)) { bs = v; best = f; } // (at arm's length it's whoever's nearest, and up, whichever way the lens looks: it took one far off in the trees with a rat at her elbow, 12-26)
    }
    if (best) X.lock = best; else { C.lookT = 9; C.yaw = P.face + Math.PI; } // nobeast: the camera goes behind her
  }
  function flickTo(side) {
    const yaw = Math.atan2(X.lock.pos.x - C.pos.x, X.lock.pos.z - C.pos.z); let best = null, bd = 9;
    for (const f of foes) { if (!f.alive || f === X.lock || f.calm || flat(f.pos) > 15) continue; const a = -diff(yaw, Math.atan2(f.pos.x - C.pos.x, f.pos.z - C.pos.z)) * side; if (a > 0.02 && a < bd && sees(f)) { bd = a; best = f; } }
    if (best) X.lock = best;
  }

  /** The top of a steep bank with deep water at the foot of it: how high the water stands there, or null. (h.point, h.face.normal) */
  function foot(p, n) {
    const k = Math.hypot(n.x, n.z); if (k < 0.5 || Math.abs(n.y) < 0.3) return null; const x = p.x + (n.x / k) * 1.7, z = p.z + (n.z / k) * 1.7, w = lib.waterAt(x, z, p.y); return w !== null && w - lib.height(x, z) > 0.8 ? w : null;
  }
  /** Nothing to put her foot on, that way: a drop, deep water, or a bank with deep water under it. Her blows stop there; only a roll goes over, for she'll have meant it. (Two strokes at the moat's edge had her in it, 12-26) */
  function ledge(ux, uz) {
    const h = X.floorBelow(P.pos.x + ux * 0.5, P.pos.y + 0.7, P.pos.z + uz * 0.5, 1.9); if (!h) return true; const y = h.point.y, w = lib.waterAt(h.point.x, h.point.z, y); if (w !== null && w - y > 0.7) return true;
    const f = y < P.pos.y - 0.05 ? foot(h.point, h.face.normal) : null; return f !== null && y < f + 0.5;
  }

  /** Every step she's on her feet, before she moves. Gives back what main.js should do with them (../ENGINE.md). */
  function control(dt, want) {
    delete hold.x; delete hold.z; delete hold.slow; delete hold.face;
    const h = input.hit;
    if (me.st !== 'down') for (const b of ['strike', 'heavy', 'roll', 'sip']) if (h[b] && !(b === 'heavy' && me.st === 'attack' && me.A.heavy && me.t < 0.14)) { me.buf = me.asked = b; me.bufT = me.st === 'attack' || me.st === 'stagger' ? BUSY : BUF; } // (a thumb that bounces as a heavy blow begins isn't asking for two)
    if (h.lock) lockOn(); if (me.letGo > 0) { if (!input.held.lock) me.letGo = 0; else if ((me.letGo -= dt) <= 0) X.lock = null; }
    if (X.lock) { // let go of what's down, gone or far; look for a flick
      if ((me.lookT -= dt) <= 0) { me.lookT = 0.5; me.blind = sees(X.lock) ? 0 : me.blind + 1; } // gone behind something, and stayed there
      if (!X.lock.alive || X.lock.mind && !X.lock.mv || flat(X.lock.pos) > 17 || P.mode !== 'walk' || me.blind > 5) { X.lock = null; me.blind = 0; }
      else { me.flick = (me.flick + input.look[0]) * Math.exp(-dt * 6); me.flickT -= dt; if (Math.abs(me.flick) > 0.22 && me.flickT <= 0) { flickTo(Math.sign(me.flick)); me.flick = 0; me.flickT = 0.4; } }
    }
    if (input.held.guard && !me.pressed) { if (me.st === 'stagger') me.late = 0.3; if ((me.buf === 'strike' || me.buf === 'heavy') && !h[me.buf]) me.buf = null; } me.pressed = !!input.held.guard; // up as soon as she can, though it was only a tap; and it's the last thing asked that counts
    if (me.buf !== 'sip' || me.st === 'free' || me.st === 'drink') me.bufT -= dt; if (me.bufT <= 0) me.buf = null; // the flask she's asked for she'll have, whatever she's in the middle of; but a roll wanted a second ago isn't wanted now
    if (me.st !== 'stagger') me.late -= dt; me.t += dt; me.guardT += dt; me.wait -= dt; me.grace -= dt; me.jolt = Math.max(0, me.jolt - dt * 5);
    if (me.wait <= 0 && me.st !== 'roll' && me.st !== 'attack' && me.st !== 'down') s.breath = Math.min(body.maxBreath, s.breath + dt * (me.guard ? 16 : 48));
    if (s.breath <= 0) me.spent = true; else if (me.spent && s.breath > 25) me.spent = false;
    if (me.hilt > 0) me.hilt -= dt; if (me.sag > 0) me.sag -= dt; if (me.spent && fighting && (me.puffT -= dt) <= 0) puff();
    const t = me.t;

    if (me.st === 'free') {
      const g = (!!input.held.guard || me.late > 0) && s.life > 0;
      if (g && !me.guard) raise();
      me.guard = g;
      if (me.act && (want.m > 0.1 || g || me.buf)) act(null);
      if (g) { hold.slow = 0.7; me.drawn = now(); }
      else if (fighting && want.run && want.m > 0.2) { if (me.spent) hold.slow = 0.95; else { s.breath -= dt * RUN_BR; me.wait = 0.4; } } // running tells on her only in a fight
      if (X.lock && !(want.run && !g && want.m > 0.2)) hold.face = toward(X.lock.pos);
      if (X.sys.gentle?.tied && (me.buf === 'strike' || me.buf === 'heavy')) { me.buf = null; if (me.hilt <= 0.1) { me.hilt = 0.55; X.sys.sound?.cue?.('knot', { slip: true }); } } // it's tied down: her paw goes to it, and that's all
      const b = me.buf;
      if (b === 'roll') { if (s.breath > 0) { me.buf = null; startRoll(want); } else winded(b); }
      else if (b === 'strike') { if (s.breath > 0 && !me.spent) { me.buf = null; startBlow(gear.blade ? LIGHT[0] : SHOVE, gear.blade ? 0 : -1); } else winded(b); }
      else if (b === 'heavy') { if (s.breath > 0 && !me.spent) { me.buf = null; startBlow(heavyOf(), -1); } else winded(b); }
      else if (b === 'sip') { me.buf = null; if (s.sips > 0 && s.life < body.maxLife) { s.sips--; me.sipped = 0; me.guard = false; go('drink'); bus.emit('sip'); } else if (s.sips <= 0) { X.ui.toast(WORDS.dry); bus.emit('empty'); } }
      me.wasGuard = me.guard;
      return me.st === 'free' ? (hold.slow !== undefined || hold.face !== undefined ? hold : null) : control2(0, want);
    }
    return control2(dt, want);
  }
  function control2(dt, want) {
    const t = me.t, v = P.vel;
    if (me.st === 'attack') {
      const A = me.A;
      if (t < A.w) { // the wind-up: she can still turn
        const to = me.aim?.alive ? toward(me.aim.pos) : want.m > 0.2 ? Math.atan2(want.x, want.z) : null; hold.face = to;
        out.x = v.x * Math.exp(-14 * dt); out.z = v.z * Math.exp(-14 * dt);
        if (A.heavy && t + dt >= A.w && input.held.heavy && me.charge < CHARGE) { // held: it gathers
          me.charge += dt; me.t = A.w - 1e-4 - dt;
          if (me.charge >= CHARGE) { me.full = true; handPos(tip); fx.flash(tip, 0xffffff, { size: 0.55, t: 0.14 }); }
        }
      } else if (t < A.w + A.a) {
        if (!me.swung) { me.swung = true; bus.emit('swing', { heavy: !!A.heavy }); swing(A); }
        let st = A.step / A.a; const f = me.aim; if (f?.alive && flat(f.pos) < f.r + 0.28 + 0.5) st = 0.4; // close already: she plants her feet
        if (ledge(Math.sin(P.face), Math.cos(P.face))) st = 0;
        out.x = Math.sin(P.face) * st; out.z = Math.cos(P.face) * st; hold.face = null;
        land(A);
      } else {
        out.x = v.x * Math.exp(-16 * dt); out.z = v.z * Math.exp(-16 * dt); hold.face = null;
        const r = t - A.w - A.a;
        if (me.buf === 'strike' && me.n >= 0 && me.n < 2 && s.breath > 0 && !me.spent && r > 0.12) { me.buf = null; const n = me.n + 1; startBlow(LIGHT[n], n); }
        else if (me.buf === 'heavy' && me.n >= 0 && me.n < 9 && s.breath > 0 && !me.spent && r > 0.12) { me.buf = null; startBlow(heavyOf(), -1); }
        else if (me.buf === 'roll' && r > 0.08 + me.jarred) { me.buf = null; if (s.breath > 0) startRoll(want); else winded('roll'); }
        else if (r >= A.r + me.jarred) go('free');
      }
    } else if (me.st === 'roll') {
      const R = me.roll, k = clamp(1 - t / R.dur), sp = R.speed * (0.35 + 0.65 * k) * (X.wade ?? 1);
      out.x = Math.sin(me.dir) * sp; out.z = Math.cos(me.dir) * sp; hold.face = me.back || X.lock ? null : me.dir;
      if (t >= R.dur) { go('free'); if (X.lock) hold.face = toward(X.lock.pos); }
    } else if (me.st === 'drink') {
      out.x = want.x * 1.1; out.z = want.z * 1.1; if (X.lock) hold.face = toward(X.lock.pos);
      if (t > 0.4 && me.sipped < 60) { const n = Math.min(60 - me.sipped, (60 * dt) / 0.6); me.sipped += n; body.heal(n); }
      if (t >= 1.15) go('free');
    } else if (me.st === 'put') { // down on one knee, and something out of her satchel onto the ground; a blow has her out of it, and if they aren't down yet they're not put down
      const q = me.put; out.x = v.x * Math.exp(-12 * dt); out.z = v.z * Math.exp(-12 * dt); hold.face = q.at ? toward(q.at) : null;
      if (!q.done && t >= 0.2) { q.done = true; q.fn(); } if (t >= 0.44 || q.done && me.buf === 'roll') go('free');
    } else if (me.st === 'stagger') {
      me.kx *= Math.exp(-6 * dt); me.kz *= Math.exp(-6 * dt); out.x = me.kx; out.z = me.kz; hold.face = null;
      if (t >= me.stun) go('free');
    } else { me.kx *= Math.exp(-5 * dt); me.kz *= Math.exp(-5 * dt); out.x = me.kx; out.z = me.kz; hold.face = null; }
    hold.x = out.x; hold.z = out.z;
    return hold;
  }

  /** She's asked for something she hasn't the breath for, and it shows: she sags, and blows, and the lid comes only half up. Said once for each asking. */
  function winded(what) {
    if (what !== 'guard' && me.asked !== what) return; me.asked = false;
    if (me.sag > 0.2) return; me.sag = 0.55; puff(); bus.emit('winded', { what }); // hammering at it, she's told twice a second and not ten times
  }
  const mouth = V();
  function puff() { me.puffT = 0.42; fx.burst(mouth.set(P.pos.x + Math.sin(P.face) * 0.34, P.pos.y + 1.02, P.pos.z + Math.cos(P.face) * 0.34), 4, PUFF, { speed: 1.1, size: 0.15, g: -0.9, up: 0.5, drag: 3, life: 0.45 }); }

  // Where her hand's weapon ends, near enough: for the swing's light and a full charge's glint.
  const tip = V();
  const handPos = (v) => v.set(P.pos.x + Math.sin(P.face - 0.6) * 0.45, P.pos.y + 1.45, P.pos.z + Math.cos(P.face - 0.6) * 0.45);
  function swing(A) { fx.swoosh(A.sw, P.pos, P.face, A.reach, { color: A.heavy ? (me.full ? GOLD : 0xffc890) : 0xfff4dc, y: 0.72, t: A.a + 0.1 }); }

  /** Her blow, against every beast it can reach. */
  function land(A) {
    for (const f of foes) {
      if (!f.alive || me.hit.has(f)) continue;
      if ((f.alt || 0) > (A.high ?? 1.35) || Math.abs(f.pos.y - (f.alt || 0) - P.pos.y) > 1.9) continue;
      const dx = f.pos.x - P.pos.x, dz = f.pos.z - P.pos.z, d = Math.hypot(dx, dz);
      if (d - f.r > A.reach || (d > f.r + 0.45 && Math.abs(diff(P.face, Math.atan2(dx, dz))) > A.arc / 2)) continue;
      me.hit.add(f);
      const m = (me.full ? 1.5 : 1) * (me.hit.size > 1 ? 0.6 : 1); // the first beast it meets takes the most of it
      const what = strike(f, A.dmg * m, { poise: A.poise * m, heavy: !!A.heavy, from: P.pos, knock: A.knock || 2.4, light: true });
      if ((what === 'turned' || what === 'armor') && !A.heavy) { me.n = 9; me.jarred = 0.16; } // it jars her arm: no second cut from that one
    }
  }

  /** Raising the guard. The moment matters for a parry; whatever the moment, beasts close in front go back a step. */
  function raise() {
    me.guardT = now() - me.lastRaise < 0.45 ? PARRY - 0.07 : 0; me.lastRaise = now(); // fluttering it narrows the window
    if (me.spent || s.breath < 8) winded('guard');
    if (s.breath < SHOVE_BR || me.shoved > now()) return;
    let any = false;
    for (const f of foes) {
      if (!f.alive || f.boss || f.mind || (f.alt || 0) > 1 || flat(f.pos) > SHOVE_R + f.r || Math.abs(diff(P.face, toward(f.pos))) > 1.5) continue;
      if (f.landing() < 0.3) continue; // too late to push off a blow that's already falling: that's the parry's work
      const a = toward(f.pos); f.push(a, 5.2); any = true;
    }
    if (any) { s.breath -= SHOVE_BR; me.wait = Math.max(me.wait, 0.5); me.shoved = now() + 0.9; fx.burst(at(P.pos, P.face, 0.7, 0.4), 5, DUST, { speed: 2.4, size: 0.08, g: 3, life: 0.35 }); }
  }
  const spot_ = V();
  const at = (p, face, d, y) => spot_.set(p.x + Math.sin(face) * d, p.y + y, p.z + Math.cos(face) * d);

  /**
   * A blow at her, from a point. o: { red: can't be guarded, knock, demand: what it asked of her, foe, shot: what to
   * send back if it's parried, dot: only a burn, over: it comes down on her from above }. Gives back 'none' 'dodged' 'parried' 'blocked' 'broken' or 'hit'.
   */
  function hurt(dmg, from, o = {}) {
    if (me.st === 'down' || s.life <= 0 || P.mode !== 'walk' || X.ui.modal) return 'none'; if (X.gift && !o.dot) return 'none'; // (somebeast's eating what she held out, and the lens is on the two of them: a rat she couldn't see had her twice in the middle of the first pasty, 12-26)
    if (me.st === 'roll' && me.t > 0.03 && me.t < me.roll.safe) { if (!me.dodged) { me.dodged = true; s.breath = Math.min(body.maxBreath, s.breath + 6); } if (!o.dot) o.foe?.wears?.('roll', o.blow); return 'dodged'; }
    if (me.grace > 0 && !o.dot) return 'none';
    // Her lid's before her if she's facing the blow, or the beast whose blow it is; and what comes from above, a lid held up
    // stops from any side. So the law holds: whatever isn't red, a raised lid will stop.
    const before = (p) => Math.abs(diff(P.face, Math.atan2(p.x - P.pos.x, p.z - P.pos.z))) < 1.3, soft = SOFT(s.settings?.soft); // hers to choose (ui.js, 'Blows')
    const foe = o.foe || null, facing = o.over || before(from) || !!foe && !o.shot && before(foe.pos);
    const can = gear.shard || gear.lid;
    if (me.guard && facing && !o.red && !o.dot) {
      if (can && me.guardT < PARRY) return parry(foe, o);
      const cost = dmg * (soft < 1 ? 0.6 : 1) * (gear.shard ? 0.7 : 1.25) * (can ? 1 : 1.1), keep = gear.shard ? 0 : gear.lid ? 0.1 : 0.55;
      if (s.breath >= cost) {
        s.breath -= cost; me.wait = 0.6; me.jolt = 1; lose(dmg * keep * soft); knock(from, 1.4 + (o.knock || 0) * 0.2);
        fx.burst(at(P.pos, P.face, 0.5, 0.8), 6, can ? 0xd8d8d8 : DULL, { speed: 3, size: 0.05, life: 0.28 }); X.shake = Math.max(X.shake, 0.12);
        bus.emit('guard', { foe }); fell(foe, o); me.stopped = { foe, t: X.time }; foe?.wears?.('guard', o.blow); return 'blocked';
      }
      s.breath = 0; me.spent = true; dmg *= 0.55 * soft; lose(dmg); stagger(0.9); me.sag = 1.4; puff(); knock(from, 3); X.shake = Math.max(X.shake, 0.35); X.stop = Math.max(X.stop, 0.08);
      fx.burst(at(P.pos, P.face, 0.5, 0.8), 12, 0xd8d8d8, { speed: 4.5, size: 0.07, life: 0.4 });
      bus.emit('broken', { foe }); bus.emit('winded', { what: 'guard' }); bus.emit('hurt', { dmg, foe, left: s.life }); fell(foe, o); return 'broken';
    }
    const caught = me.st === 'attack' && !o.dot; if (caught) dmg *= 1.4; // struck in the middle of her own blow: the worst place to be
    const hard = dmg; dmg *= soft; lose(dmg);
    if (!o.dot && hard > body.poise) { if (me.st !== 'drink' || hard > 8) stagger(caught ? 0.5 : 0.38); knock(from, o.knock || 3); }
    me.grace = o.dot ? 0 : 0.32;
    X.shake = Math.max(X.shake, o.dot ? 0.08 : 0.28); if (!o.dot) X.stop = Math.max(X.stop, 0.06);
    fx.burst(at(P.pos, 0, 0, 0.8), o.dot ? 3 : 8, BLOOD, { speed: 3.4, size: 0.07, life: 0.4 });
    bus.emit('hurt', { dmg, foe, left: s.life }); fell(foe, o); return 'hit';
  }
  function parry(foe, o) {
    const w = gear.shard ? 'shard' : 'lid', p = at(P.pos, P.face, 0.62, 0.85);
    me.guardT = 9; me.jolt = 1; me.grace = 0.35; s.breath = Math.min(body.maxBreath, s.breath + 14);
    fx.flash(p, GOLD, { size: 2.1, t: 0.24 }); fx.burst(p, 16, 0xfff0b0, { speed: 5, size: 0.07, life: 0.42 }); fx.halo(p, GOLD, 1.5, 0.28);
    X.stop = Math.max(X.stop, 0.12); X.shake = Math.max(X.shake, 0.22);
    foe?.wears?.('parry', o.blow);
    if (o.shot) o.shot(); // an arrow goes back the way it came
    if (foe?.alive && foe.parried && !o.shot) foe.parried(gear.shard ? 1.35 : 1);
    if (gear.shard) for (const f of foes) if (f.alive && f !== foe && !f.boss && !f.mind && flat(f.pos) < 3.2) f.push(toward(f.pos), 6); // Mercy's piece rings wide
    bus.emit('parry', { foe, with: w }); me.stopped = { foe, t: X.time }; return 'parried';
  }
  const lose = (n) => { s.life = Math.max(0, s.life - n); };
  function stagger(t) { go('stagger'); me.stun = t; me.guard = false; me.act = null; }
  function knock(from, k) { const a = Math.atan2(P.pos.x - from.x, P.pos.z - from.z); me.kx = Math.sin(a) * k * 1.7; me.kz = Math.cos(a) * k * 1.7; if (me.st !== 'stagger') { P.vel.x += me.kx * 0.5; P.vel.z += me.kz * 0.5; } }

  // What a fall says was lacking: what the blow asked of her, unless the place or the number of them asked more.
  function lacking(foe, o) {
    if (X.wade < 1 && o.demand === DEMAND.water) return DEMAND.water;
    let on = 0; for (const f of foes) if (f.alive && f.on && flat(f.pos) < 6) on++;
    if (on >= 3) return DEMAND.crowd;
    if (lib.dark?.(P.pos) && !G.holds('tool/lantern')) return DEMAND.dark;
    const first = gear.lid && now() - me.lastRaise > 20 ? DEMAND.parry : DEMAND.windup; // she's had it on her back all this while, and nobeast but the fall will tell her so
    if (o.demand === DEMAND.guard && !(me.stopped?.foe === foe && X.time - me.stopped.t < 3)) return first; // 'you stopped the first cut' is only for somebeast who did
    if (o.demand === DEMAND.roll && !o.red) return first; // it was pale: a lid would have stopped it
    return o.demand || DEMAND.windup;
  }
  function fell(foe, o) {
    if (s.life > 0 || me.st === 'down') return;
    s.life = 0; go('down'); me.guard = false; me.buf = null; me.act = null; me.downT = 0; X.lock = null;
    X.stop = Math.max(X.stop, 0.14); X.shake = Math.max(X.shake, 0.4);
    bus.emit('died', { foe, place: G.at(), lacked: lacking(foe, o) });
  }
  // If nobody else sees to a fall (hearths.js does), she wakes where the world says she is, whole.
  function alone(dt) {
    me.downT += dt; if (X.sys.hearths && !X.sys.hearths.none && Object.keys(X.sys.hearths).length) return;
    if (me.downT > 1.5) X.fade = clamp((me.downT - 1.5) / 0.8);
    if (me.downT > 2.6) { body.rest(); X.stand(X.anchorOf(G.at())); X.fade = 0; go('free'); for (const f of foes) f.forget(); bus.emit('wake', { place: G.at() }); }
  }

  /** She gets down and puts something on the ground, towards `at`: less than half a second, and `fn` as it leaves her paws. */
  function putDown(fn, at_) { if (me.st !== 'free') return false; me.guard = false; me.late = 0; me.act = null; me.put = { fn, at: at_ || null, done: false }; go('put'); return true; }
  function act(name, secs = 0) { me.act = name; me.actT = 0; me.actK = secs; }
  const posed = { a: null, st: undefined, k: 0, armed: false, hand: undefined, jolt: 0, back: false };
  /** What page.js needs to draw her. */
  function pose() {
    const p = posed; p.a = null; p.st = undefined; p.k = 0; p.jolt = me.jolt; p.back = false; p.hand = undefined;
    const tied = X.sys.gentle?.tied; p.armed = (fighting || now() - me.drawn < 4) && P.mode === 'walk' && (gear.blade || gear.lid || gear.shard) && !me.act; if (tied) p.hand = null; // (and it stays where it hangs)
    if (P.mode === 'fly') { p.a = 'carried'; p.armed = false; return p; }
    if (me.st === 'attack') { const A = me.A, t = me.t; p.a = A.sw; p.hand = A.hand; if (A === SHOVE) p.hand = null; if (t < A.w) { p.st = 'w'; p.k = t / A.w; } else if (t < A.w + A.a) { p.st = 'a'; p.k = (t - A.w) / A.a; } else { p.st = 'r'; p.k = clamp((t - A.w - A.a) / A.r); } }
    else if (me.st === 'roll') { p.a = 'roll'; p.k = clamp(me.t / me.roll.dur); p.back = me.back; }
    else if (me.st === 'drink') { p.a = 'drink'; p.k = me.t / 1.15; p.hand = 'flask'; }
    else if (me.st === 'put') { p.a = 'reach'; p.k = clamp(me.t / 0.44); p.hand = null; }
    else if (me.st === 'stagger') { p.a = 'stagger'; p.k = clamp(me.t / Math.max(0.3, me.stun)); }
    else if (me.st === 'down') { p.a = 'down'; p.k = clamp(me.t / 1.1); }
    else if (me.sag > 0 || me.spent && fighting) { p.a = 'spent'; p.k = me.guard ? 1 : 0; }
    else if (me.guard) p.a = gear.lid || gear.shard ? 'guard' : 'brace';
    else if (me.hilt > 0) { p.a = 'hilt'; p.k = clamp(1 - me.hilt / 0.55); }
    else if (me.act) { p.a = me.act; p.k = me.actK ? clamp(me.actT / me.actK) : 0; if (me.act === 'drink') p.hand = 'flask'; }
    return p;
  }

  // ================================================================ the beasts
  let fighting = false, quietT = 0, serial = 0;
  const probe = V(), from_ = V(), to_ = V();
  class Foe {
    constructor(def, pos, o) {
      this.id = o.id || `foe${++serial}`; this.node = o.node || null; this.def = def; this.place = o.place || null; this.group = o.group || null; this.onDown = o.onDown || null;
      this.pos = pos.clone(); this.home = pos.clone(); this.homeFace = this.face = o.face ?? 0; this.vel = V(); this.ground = pos.y;
      this.boss = !!def.boss; this.name = def.name; this.title = def.title || '';
      this.size = def.boss ? (def.size || 1.5) : 0; // the camera stands back from a big one (main.js, X.lock.size)
      this.r = def.r ?? 0.42; this.seg = def.seg ?? 0.55 * (def.size || 1); this.maxLife = def.life ?? def.hp; this.maxPoise = def.poise || 12;
      this.rig = def.rig(X, def); if (def.size && this.rig.size === 1) this.rig.resize?.(def.size); this.sz = this.rig.size || def.size || 1; this.tall = this.rig.height; this.skins = (this.rig.rats?.map((q) => q.r) || [this.rig]).map((r) => [r.mesh.material.color, r.mesh.material.color.clone()]); this.dark = 0;
      scene.add(this.rig.root);
      this.mcd = def.moves.map(() => 0); this.act = { a: null, st: undefined, k: 0, side: 0, back: false }; this.view = { speed: 0, run: 0, act: null, alt: 0, armed: true, look: undefined, jolt: 0 };
      this.mind = null; this.resident = false; this.doing = { a: null, st: undefined, k: 0, look: undefined, y: 0 }; this.phase = 1; this.seed = Math.random() * 9; this.side = Math.random() < 0.5 ? 1 : -1; this.whole();
    }
    /** As it was: at home, on its feet, its helm on. */
    whole() {
      this.life = this.maxLife; this.poise = this.maxPoise; this.alive = true; this.down = false; this.phase = 1; this.turned = this.firm = 0; this.armor = this.def.armor || null;
      this.pos.copy(this.home); this.ground = this.home.y; this.vel.set(0, 0, 0); this.face = this.homeFace; this.stole = 0;
      this.state = 'idle'; this.t = 0; this.on = false; this.target = null; this.mv = null; this.cd = 0.8; this.stun = 0; this.dazed = false; this.flash = 0; this.glow = 0; this.glowC = STRAW; this.last = 9; this.turnT = 0; this.wx = this.home.x; this.wz = this.home.z;
      this.alt = this.altT = this.altV = 0; this.lift = null; this.out = -9; this.ok = true; this.okT = 0; this.stuck = 0; this.seesT = Math.random() * 0.25; this.sees = false; this.sinceHit = this.sinceLast = 9; this.lately = 0; this.jolt = 0; this.pressing = false;
      this.hers = this.tired = false; this.worn = 0; this.stood = -9; this.paid = { blow: null, seen: -9, at: -9 };
      if (this.def.armor === 'helm') this.rig.show('helm', true);
    }
    get calm() { return this.def.calm || peace || !!this.mind; } // (mind: it has had acorns of her, and what it does now is gentle.js's to say)
    get asleep() { return asleep && !this.boss; }
    say(what, data) { bus.emit(what, { foe: this, ...data }); }
    go(state) { this.state = state; this.t = 0; }
    forget() { if (!this.alive || this.mind) return; this.drop(); this.on = false; this.target = null; if (this.state !== 'idle') this.go('home'); }
    /** How long till its blow lands, if one is coming (99 if not). */
    landing() { const v = this.mv, m = v?.m; if (!m || v.st === 'r') return 99; if (m.t === 'dive') return v.stage === 2 ? m.dive - v.t : v.stage === 1 ? m.hover + m.dive - v.t : 99; if (v.st === 'a') return 0; return (m.hits ? m.hits[v.i].w : m.w || 0) - v.t; }
    drop() { if (this.mv) { this.mv.ring?.end(); for (const q of this.mv.spots || []) q.ring?.end(); this.mv = null; } this.glow = 0; this.lift = null; this.pressing = false; }
    rouse(loud = true) { // it has seen her, or felt her
      if (this.on || !this.alive || this.calm) return; this.on = true; this.target = P; if (this.state !== 'stagger') this.go('notice'); this.cd = 0.35 + Math.random() * 0.4;
      if (this.def.rears) X.sys.sound?.cue('hiss', { foe: this }, this.pos);
      if (loud) for (const f of foes) if (f !== this && f.alive && !f.on && (f.group ? f.group === this.group : true) && f.pos.distanceTo(this.pos) < 7) f.rouse(false);
    }
    /** Pushed back a step: not hurt, and not stopped. */
    push(a, k) { this.vel.x += Math.sin(a) * k; this.vel.z += Math.cos(a) * k; this.shoved = 0.22; this.jolt = 1; if (this.mv && this.mv.st === 'w' && this.mv.m.t !== 'custom' && !this.boss) this.mv.t = Math.max(0, this.mv.t - 0.16); }
    parried(k = 1) {
      if (!this.alive) return; this.drop(); this.altT = 0; this.flash = 0; this.stun = (this.boss ? 1.3 : 1.45) * k; this.dazed = true; this.go('stagger');
      if (this.boss) this.poise = Math.max(1, this.poise - this.maxPoise * 0.4);
      this.say('stagger');
    }
    /** What a blow does to it. Gives back 'hit' 'armor' 'down' or 'none'. */
    struck(dmg, o) {
      if (!this.alive || this.asleep || this.resident) return 'none';
      const a = Math.atan2(this.pos.x - o.from.x, this.pos.z - o.from.z), front = Math.abs(diff(this.face, a + Math.PI)) < 1.15;
      this.sinceHit = 0;
      if (this.armor && front && !this.dazed && !(this.armor === 'shield' && (this.mv?.st === 'a' || this.mv?.st === 'r' || this.stun > 0))) {
        const full = typeof this.armor === 'function' ? this.armor(this, dmg, o) : !o.heavy;
        if (full) { this.rouse(); this.life = Math.max(1, this.life - dmg * 0.1); this.mark(o); this.jolt = 1; this.vel.x += Math.sin(a) * 0.8; this.vel.z += Math.cos(a) * 0.8; this.say('armor'); return 'armor'; }
        if (this.armor === 'helm') { this.armor = null; this.rig.show('helm', false); fx.toss(this.pos, this.tall, a, this.sz); }
        dmg *= this.armor === 'shield' ? 0.5 : 0.75; o.poise = 999; // the blow that gets through the guard opens it
      }
      // A beast that's watching her and hasn't begun anything turns her light cuts aside (only hers: not a stone, nor a
      // friend's blow from the side), and answers. The time to
      // strike is when it's winding up, spent, or reeling: that's what every kind has to teach, one way or another.
      const ready = front && !this.mv && this.stun <= 0 && this.on;
      if (ready && o.light && !o.heavy && Math.random() < (this.def.turns || 0) * (this.green ? 0.4 : 1)) { this.jolt = 1; this.turned = 0.22; this.life = Math.max(1, this.life - dmg * 0.1); this.mark(o); this.vel.x += Math.sin(a) * 1.4; this.vel.z += Math.cos(a) * 1.4; this.cd = 0; this.say('armor', { turned: true }); return 'turned'; }
      if (ready) { this.cd = Math.min(this.cd, 0.08); if (this.def.hops && Math.random() < 0.45) { const q = this.def.ranged ? 9 : 5.5; this.vel.x += Math.sin(a) * q; this.vel.z += Math.cos(a) * q; this.shoved = 0.32; } } // struck, it doesn't stand and take the next
      this.lately = this.sinceLast < 1.1 ? this.lately + 1 : 1; this.sinceLast = 0;
      if (this.lately >= 3 && !this.mv && this.stun <= 0 && !this.boss && !this.def.fly) { this.lately = 0; this.vel.x += Math.sin(a) * 7; this.vel.z += Math.cos(a) * 7; this.shoved = 0.32; } // three running and it gets itself out of there
      if (this.dazed) dmg *= 1.25; // wide open after a parry
      this.life -= dmg; this.flash = 1; this.rouse(); if (dmg > 0) this.mark(o);
      const kn = (o.knock || 2.4) * (this.boss ? 0.25 : 1); this.vel.x += Math.sin(a) * kn; this.vel.z += Math.cos(a) * kn; this.shoved = Math.max(this.shoved || 0, 0.18);
      if (this.life <= 0) { this.fall(o); return 'down'; }
      this.half();
      if (this.stun > 0) return 'hit'; // already reeling: it isn't kept there by more of the same
      if (this.firm > 0 && !o.heavy) return 'hit'; // it has just been rocked, and it's set its feet
      this.poise -= o.poise || 8;
      if (this.poise <= 0) { this.poise = this.maxPoise; this.stun = o.stun || (this.boss ? 1.1 : o.poise >= 40 ? 0.85 : 0.5); this.drop(); this.altT = 0; this.dazed = false; this.go('stagger'); this.say('stagger'); }
      return 'hit';
    }
    half() { if (this.boss && this.phase === 1 && this.life < this.maxLife * 0.5 && (this.def.phases || this.def.moves.some((m) => m.phase === 2))) { this.phase = 2; X.shake = Math.max(X.shake, 0.4); this.def.phases?.(this); this.say('phase'); } }
    // ---- a page who won't strike him (Jason, 12-26: the gentle way). His bar is how much fight is left in him, and nobeast in Greenstone dies: so
    // while she hasn't struck him since he was last whole, every blow of his that comes to nothing close by her takes something out of him.
    /** A blow of hers has taken something off it, and from here on it's an ordinary fight. (Not a friend's blow, nor its own arrow come back to it.) */
    mark(o) { if (this.hers || /^(friend|parry)/.test(o.by || '')) return; this.hers = true; this.say('struck'); }
    /** One blow of his has come to nothing: 'roll' under it, 'guard' on her lid, 'parry', or 'miss', stepped out of. Once a blow, however many frames it's out
     *  (`blow` is what tells one from the next; a move of his own making with several in it has them told apart by the quiet between). */
    wears(how, blow) {
      if (!this.alive || this.hers || !(this.boss || X.sys.gentle?.wild?.(this))) return; const p = this.paid, t = now(), own = !blow && (!this.mv || this.mv.m.t === 'custom'), b = blow || this.mv && (this.mv.blow ||= {}) || this;
      const same = p.blow === b && (!own || t - p.seen < 0.3); p.blow = b; p.seen = t; if (same || t - p.at < 0.22) return; p.at = t; this.tire(this.def.tires?.[how] ?? this.maxLife * (this.boss ? TIRES : SPENT)[how] * (this.green ? 1.5 : 1), how);
    }
    /** So much of the fight gone out of him. What follows (his second half; and at nothing, he sits down) comes at his next step, or when the blow he's in the middle of is over. */
    tire(n, how) { if (!this.alive || this.hers || !(n > 0) || !(this.boss || X.sys.gentle?.wild?.(this))) return; this.life = Math.max(0, this.life - n); this.worn = 0.8; this.say('tire', { n, how }); }
    wore(dt) { this.worn -= dt; if (this.life > 0) { this.worn = 0; this.half(); } else if (this.mv?.st !== 'a' || this.worn <= 0) { this.worn = 0; if (this.boss) this.fall({ tired: true, from: P.pos }); else X.sys.gentle.wind(this); } }
    /** Is she standing to it: near enough for it, and two paces over, and not running? (Running rings round him costs him nothing.) */
    stoodTo(dist) { const m = this.mv.m, H = m.hits ? m.hits[this.mv.i] : m; if (dist - 0.28 <= (H.reach || H.radius || 2.5) + 2 && (me.guard || me.st === 'roll' || strolling())) this.stood = now(); }
    /** Something of his came down close by her. */
    lobbed(blow) { if (strolling()) this.wears('miss', blow); }
    /** His blow has been, and found nobeast: that's her doing if she stood to it, and is only just out of it, within its reach and two paces. */
    went(reach) { const mv = this.mv; if (this.boss && now() - this.stood < 0.9 && !mv.hit && (mv.near ?? this.dist) - 0.28 <= reach + 2 && Math.abs(P.pos.y - this.ground) <= 1.5 && P.mode === 'walk' && me.st !== 'down') this.wears('miss'); }
    fall(o) {
      this.life = 0; this.alive = false; this.down = true; this.drop(); this.stun = 0; this.dazed = false; this.go('down'); this.altT = 0; this.on = false; this.act.side = Math.random() < 0.5 ? 0 : Math.random() < 0.5 ? 0.9 : -0.9;
      this.tired = !!o?.tired; // (he sits down: no tumble, and no dust)
      if (X.lock === this) { X.lock = null; let n = null, bd = 9; for (const f of foes) if (f.alive && f.on && flat(f.pos) < bd && sees(f)) { bd = flat(f.pos); n = f; } if (n) X.lock = n; }
      if (!this.tired) fx.burst(at(this.pos, 0, 0, this.tall * 0.4), 12, 0xe8dcc0, { speed: 3.2, size: 0.09, life: 0.6, g: 5 });
      if (this.stole) { const n = this.stole; this.stole = 0; body.acorns(n, 'back'); if (this.boss) this.owned = WORDS.back(n); else X.ui.toast(WORDS.back(n)); } // (a captain's is said when he's done speaking: captains.js)
      if (this.def.acorns && !this.summoned) body.acorns(this.def.acorns, 'fight');
      if (!body.flag('fights/won')) body.flag('fights/won', 1); // and from here on the roads have the rest of who's on them (strays)
      if (this.boss) fx.clear(this); // nothing of his is still on its way to her, or burning
      if (this.group?.startsWith('siege/')) body.flag('siege/down', { ...body.flag('siege/down'), [this.id]: this.pos.toArray().map((n) => +n.toFixed(2)) });
      this.say('down', this.tired ? { tired: true } : undefined); this.onDown?.(this, o);
    }

    // ------------------------------------------------ its mind
    update(dt) {
      this.t += dt; this.flash = Math.max(0, this.flash - dt * 6); this.jolt = Math.max(0, this.jolt - dt * 5); this.last += dt; this.sinceHit += dt; this.sinceLast += dt; if (this.shoved > 0) this.shoved -= dt; if (this.turned > 0) this.turned -= dt; if (this.firm > 0) this.firm -= dt;
      if (this.sinceHit > 2.6 && this.poise < this.maxPoise) this.poise = Math.min(this.maxPoise, this.poise + dt * this.maxPoise);
      for (let i = 0; i < this.mcd.length; i++) this.mcd[i] -= dt;
      if (this.worn > 0 && this.alive) this.wore(dt);
      const dx = P.pos.x - this.pos.x, dz = P.pos.z - this.pos.z, dist = Math.hypot(dx, dz), to = Math.atan2(dx, dz); let dy = Math.abs(P.pos.y - this.ground); if (dy > SIGHT_UP && this.boss && this.alt > 0.6 && !X.solidBetween(probe.set(this.pos.x, this.pos.y + 0.6, this.pos.z), to_.set(P.pos.x, P.pos.y + 1, P.pos.z))) dy = 0; // a great bird stoops at whatever height she's got to
      this.dist = dist; this.to = to; if (this.boss && this.mv && this.mv.st !== 'r') this.stoodTo(dist);
      if (!this.alive || this.asleep) { this.vel.x *= Math.exp(-7 * dt); this.vel.z *= Math.exp(-7 * dt); if (this.t < 1.2) this.move(dt); return; }
      const v = this.vel, d = this.def; let sx = 0, sz = 0, sp = d.speed * (this.phase === 2 ? 1.18 : 1), quick = 7;
      if (this.stun > 0) { this.stun -= dt; if (this.stun <= 0) { this.dazed = false; this.firm = 2.4; this.go('circle'); this.cd = 0.1; } quick = 5; }
      else if (this.mind && !this.mv) { const r = this.mind(dt); if (r) { sx = r.x; sz = r.z; sp = r.sp; } }
      else switch (this.state) {
        case 'idle': { // about its place, and looking
          this.turnT -= dt; if (this.turnT <= 0) { this.turnT = 2.5 + Math.random() * 4; const a = Math.random() * TAU, r = d.lurks ? 0 : Math.random() * 2.2; this.wx = this.home.x + Math.sin(a) * r; this.wz = this.home.z + Math.cos(a) * r; }
          const wx = this.wx - this.pos.x, wz = this.wz - this.pos.z, wd = Math.hypot(wx, wz); if (wd > 0.4) { sx = wx / wd; sz = wz / wd; sp *= 0.32; this.face = turnTo(this.face, Math.atan2(wx, wz), dt * 4); }
          this.look(dt, dist, dy); if (this.sees) this.rouse(); break; }
        case 'notice': this.face = turnTo(this.face, to, dt * 9); if (this.t > (this.def.rears || 0.45)) this.go('approach'); break; // (an adder's up, and swaying, and has said so, before it does a thing)
        case 'home': { const hx = this.home.x - this.pos.x, hz = this.home.z - this.pos.z, hd = Math.hypot(hx, hz); this.life = Math.min(this.maxLife, this.life + this.maxLife * 0.25 * dt); this.altT = 0;
          if (hd < 0.6 || this.t > 14) { this.whole(); if (hd > 3) { this.pos.copy(this.home); this.ground = this.home.y; } this.face = turnTo(this.face, this.homeFace, dt * 5); this.go('idle'); break; }
          sx = hx / hd; sz = hz / hd; sp *= 0.8; if (!this.clear(dt, sx, sz)) { const tx = sz, tz = -sx; if (this.okSide) { sx = tx * this.side; sz = tz * this.side; } else sx = sz = 0; } this.face = turnTo(this.face, Math.atan2(sx, sz), dt * 6); if (this.t > 1.5) { this.look(dt, dist, dy); if (this.sees && dist < 5 && hd < 9) this.rouse(); } break; }
        case 'move': { const r = this.run(dt); if (r) { sx = r.x; sz = r.z; sp = 1; quick = r.quick || 60; } break; }
        default: { // approach and circle: at its distance, until there's room for it to come in
          const far = Math.hypot(this.pos.x - this.home.x, this.pos.z - this.home.z), leash = d.leash ?? 20;
          if (!this.boss && (me.st === 'down' || (far > leash && dist > 5) || dist > leash + 4 || (this.id.startsWith('stray/') && indoors()) || P.mode !== 'walk' && this.last > 3 || (dy > SIGHT_UP + 1 && this.last > 4) || this.stuck > 3.5)) { this.forget(); break; }
          this.face = turnTo(this.face, to, dt * (this.boss ? 4 : 6.5)); if (d.fly) this.altT = d.fly;
          if (X.gift && !this.boss) this.cd = Math.max(this.cd, 0.8); this.cd -= dt * (me.spent ? 2.2 : 1); const m = this.cd <= 0 && dy < SIGHT_UP && this.choose(dist);
          if (m) { this.begin(m); break; }
          const wait = !this.pressing && press.n > 0 && !d.ranged ? 1.1 : 0, keep = (d.keep || 2) + this.r * 0.4 + wait, near = dist - keep, fx_ = Math.sin(to), fz = Math.cos(to);
          let f = near > 0.35 ? 1 : near < -0.7 ? (d.ranged ? -0.85 : -0.5) : 0; if (dist < 1.1 && !d.ranged) f = -0.4;
          this.turnT -= dt; if (this.turnT <= 0) { this.turnT = 1.4 + Math.random() * 2.2; if (Math.random() < 0.55) this.side *= -1; }
          const s_ = dist < keep + 2.2 ? this.side * (0.42 + 0.1 * Math.sin(now() + this.seed)) : 0;
          sx = fx_ * f + fz * s_; sz = fz * f - fx_ * s_; if (d.hops && dist < 5) sp *= 0.55 + 0.75 * Math.max(0, Math.sin(now() * 7 + this.seed)); // it comes on in bounds
          for (const q of foes) if (q !== this && q.alive) { const ax = this.pos.x - q.pos.x, az = this.pos.z - q.pos.z, ad = Math.hypot(ax, az), rr = this.r + q.r + 0.7; if (ad < rr && ad > 1e-3) { const k = (rr - ad) / rr; sx += (ax / ad) * k * 1.4; sz += (az / ad) * k * 1.4; } } // and they keep out of each other's way
          if (this.out > 0 && this.shore) { const a = Math.atan2(this.shore.x - this.pos.x, this.shore.z - this.pos.z); sx = Math.sin(a); sz = Math.cos(a); }
          else if (this.jam > 0.3) { this.jam -= dt; const tx = sz * this.round, tz = -sx * this.round; sx = tx + sx * 0.6; sz = tz + sz * 0.6; }
          else if ((sx || sz) && !this.clear(dt, sx, sz)) { // a wall, an edge or deep water ahead: along it, one way or the other
            this.stuck += dt; const tx = sz, tz = -sx; if (this.okSide) { sx = tx * this.side; sz = tz * this.side; } else { sx = sz = 0; } } else this.stuck = Math.max(0, this.stuck - dt * 2);
          this.state = dist > keep + 1.5 ? 'approach' : 'circle';
        }
      }
      if (this.shoved > 0) quick = 3;
      const k = 1 - Math.exp(-quick * dt); v.x += (sx * sp - v.x) * k; v.z += (sz * sp - v.z) * k;
      if (this.alive) { // pushing at something and getting nowhere (Brackwater ran on the spot against the jackdaw's stump, 12-26): round it, for most of a second
        const x0 = this.pos.x, z0 = this.pos.z, w = Math.hypot(sx, sz) * sp; this.move(dt); if (!this.mv && w > 0.8 && !(this.jam > 0.3)) { this.jam = Math.hypot(this.pos.x - x0, this.pos.z - z0) < w * dt * 0.2 ? (this.jam || 0) + dt : 0; if (this.jam > 0.3) { this.jam = 1.2; const L = Math.hypot(sx, sz) || 1, open = (k) => !X.solidBetween(from_.set(this.pos.x, this.pos.y + 0.5, this.pos.z), to_.set(this.pos.x + (sz / L) * k * (this.r + 1.4), this.pos.y + 0.5, this.pos.z - (sx / L) * k * (this.r + 1.4))); const was = now() - (this.jamT ?? -9) < 3.5 ? -this.round : this.side; this.round = open(was) || !open(-was) ? was : -was; this.jamT = now(); } } }
      if (!d.ghost && P.mode === 'walk' && this.alt < 1 && me.st !== 'roll') { // two bodies don't share a place
        const ax = this.pos.x - P.pos.x, az = this.pos.z - P.pos.z, ad = Math.hypot(ax, az), rr = this.r + 0.26; if (ad < rr && ad > 1e-4 && Math.abs(this.pos.y - P.pos.y) < 1.4) { const q = rr - ad; const h = this.boss ? 0 : ledge(-ax / ad, -az / ad) ? 1 : 0.7; this.pos.x += (ax / ad) * q * h; this.pos.z += (az / ad) * q * h; const m = Math.min(0.12, q * (1 - h) * 0.9); P.pos.x -= (ax / ad) * m; P.pos.z -= (az / ad) * m; if (this.boss) X.collide(0, P); } // a little a step, and out of the wall again at once, or a big one puts her through it: pressed there by the Rat King, and then thrown, she was out under the world (12-26)
      }
    }
    // Can it see her: near, in front of it (or very near), at its height, nothing between. The ray only when all else says yes.
    look(dt, dist, dy) {
      this.seesT -= dt; if (this.seesT > 0) return; this.seesT = 0.22; this.sees = false;
      const far = this.def.sight || 10; if (this.calm || dist > far || dy > 2.4 || P.mode !== 'walk' || me.st === 'down' || s.life <= 0) return;
      if (dist > (X.running ? 5 : 2.4) && Math.abs(diff(this.face, this.to)) > 1.15) return;
      this.sees = !X.solidBetween(from_.set(this.pos.x, this.pos.y + 0.9, this.pos.z), to_.set(P.pos.x, P.pos.y + 0.7, P.pos.z));
    }
    // Is there ground ahead to walk on. Asked a few times a second, not every step.
    clear(dt, x, z) {
      this.okT -= dt; if (this.okT > 0) return this.ok; this.okT = 0.12 + Math.random() * 0.05;
      const L = Math.hypot(x, z) || 1, ux = x / L, uz = z / L; this.ok = this.stands(ux, uz); this.okSide = this.ok || this.stands(uz * this.side, -ux * this.side); if (!this.okSide) { this.side *= -1; }
      return this.ok;
    }
    /** Is there an edge, or deep water, in front of the way it's throwing itself. */
    edge(dt) { this.edgeT = (this.edgeT || 0) - dt; if (this.edgeT <= 0) { this.edgeT = 0.05; this.brink = !this.stands(Math.sin(this.face), Math.cos(this.face)); } return this.brink; }
    stands(ux, uz) {
      const px = this.pos.x + ux * (this.r + 0.55), pz = this.pos.z + uz * (this.r + 0.55); if (this.def.fly && this.alt > 1) return true;
      const h = X.floorBelow(px, this.ground + 1.1, pz, 2.6); if (!h || Math.abs(h.face.normal.y) < 0.55) return false;
      if (h.point.y > this.ground + 0.62) return false; // (a stump's got a top to it, but nobeast walks up that)
      const w = this.past(h); return w <= 0 || w < this.out - 0.02; // knocked in too deep, it may always come out
    }
    /** How far out of its depth it would be there: in deep water, or down a steep bank with deep water at the foot of it. Not at all is 0 or less.
     *  (The adder was inside the moat's bank, there to lock on to and not to see, and one lay on the bottom of the moat a whole fight, 12-26.) */
    past(h) {
      const p = h.point, n = h.face.normal, w = lib.waterAt(p.x, p.z, p.y), d = w === null ? -9 : w - p.y - (this.def.water ? 0.8 : 0.35), y = this.boss || this.def.water ? null : foot(p, n); return y === null ? d : Math.max(d, y + 0.5 - p.y);
    }
    move(dt) {
      const v = this.vel, p = this.pos, sp = Math.hypot(v.x, v.z), fly = this.def.fly;
      if (this.lift !== null) this.alt = this.lift; else this.alt += (this.altT - this.alt) * (1 - Math.exp(-3.6 * dt));
      if (fly && this.alt > 0.6) {
        p.x += v.x * dt; p.z += v.z * dt; this.okT -= dt; if (this.okT <= 0) { this.okT = 0.1; const h = X.floorBelow(p.x, this.ground + 2.2, p.z, 9); this.gy = h ? h.point.y : this.home.y; } // nothing under it at all: it's gone below the world after her, and comes back up to where it lives
        this.ground += ((this.gy ?? this.ground) - this.ground) * (1 - Math.exp(-6 * dt)); p.y = this.ground + this.alt; return;
      }
      if (sp < 0.04 && !this.shoved && this.still) { p.y = this.ground + this.alt; return; }
      const x0 = p.x, z0 = p.z; p.y = this.ground + this.r * 0.2; v.y = 0; X.collide(dt, this); // (held a little off the floor: as round as a captain is, any slope pushed him down as fast as he went up it, and Brackwater ran on the spot at the edge of his boards, 12-26)
      p.y = this.ground; let h = X.floorBelow(p.x, p.y + 0.9, p.z, this.boss ? 3.4 : 12); // (a captain keeps to the level he's fighting on: Brackwater went down through the edge of his pool and Hollowhorn off his loft to the barn, and there was nobeast left to fight)
      if (!this.boss && this.alive) { // whatever sends it, a lunge or a blow, it stops at the water's edge and at a drop, and if it's in over its head all the same it comes out where it went in
        const o = h ? this.past(h) : 9; if (this.sole !== undefined && (o > 0 && o > this.out - 1e-4 || h && h.point.y < this.sole - 1.2)) { p.x = x0; p.z = z0; v.x = v.z = 0; h = X.floorBelow(x0, p.y + 0.9, z0, 12); }
        if (h) { this.out = this.past(h); this.sole = h.point.y; if (this.out <= 0 && (!this.shore || this.shore.distanceToSquared(p) > 0.09)) (this.shore ||= V()).copy(h.point);
          else if (this.out > 0 && this.shore) { const ax = this.shore.x - p.x, az = this.shore.z - p.z, k = Math.min(1, dt * 7); if (ax * ax + az * az < 4) { p.x += ax * k; p.z += az * k; } } } } // (she'd only to lean on an adder to put it in the moat: it's straight out again)
      if (h) { const y = h.point.y; this.ground = y > this.ground ? lerp(this.ground, y, 1 - Math.exp(-22 * dt)) : Math.max(y, this.ground - 11 * dt); if (Math.abs(this.ground - y) < 0.004) this.ground = y; }
      this.still = h && Math.abs(this.ground - h.point.y) < 0.01; p.y = this.ground + this.alt; v.y = 0;
    }

    // ------------------------------------------------ its blows
    // (One at a time; two, when there are three about her or they hunt together; and a bow's one of the two. A page who hasn't
    //  had a captain down yet never has two on their way to her at once, whatever they are: two in the Holloway did for her, 12-26.)
    choose(dist) {
      if (this.waits > now()) return null; // (another of its kind has something in its paws, and it's looking at that)
      const d = this.def, ranged = (m) => m.t === 'volley' || m.t === 'rain';
      const many = press.near >= 3, most = this.boss ? 9 : many || d.pack ? 2 : 1, gap = this.boss ? 0 : d.pack ? 0.28 : many ? 0.42 : 0.55;
      let n = 0; const e = dist - this.r;
      for (let i = 0; i < d.moves.length; i++) { const m = d.moves[i]; if ((m.phase || 1) > this.phase || e < (m.minD || 0) || e > (m.maxD ?? 99) || this.mcd[i] > 0 || (m.helm && !this.armor) || (m.when && !m.when(this, dist))) continue; if (!this.boss && now() - press.last < gap) continue; if (!this.boss && (young() ? press.n + press.shots > 0 : ranged(m) ? press.shots > 0 : press.n >= (press.shots ? 1 : most))) continue; pick[n++] = i; }
      if (!n) return null; return d.moves[pick[Math.floor(Math.random() * n)]];
    }
    begin(m) {
      this.go('move'); this.mv = { m, t: 0, i: 0, st: 'w', k: 0, hit: false, swung: false, stage: 0, told: false }; this.pressing = true; press.last = now(); this.last = 0;
      if (m.young && young()) this.mv.t = (m.hits ? m.hits[0] : m).w - m.young; // (it winds up that much longer for a page who hasn't had a captain down)
      const H = m.hits ? m.hits[0] : m; if (m.t === 'dive' && !this.boss) X.sys.sound?.cue('rook', { foe: this }, this.pos); // and what's coming down on her calls first
      this.glowC = m.red || H.red ? RED : STRAW; if (this.glowC === RED) fx.flash(at(this.pos, this.face, 0.1, this.tall * 0.9), RED, { size: 1.5, t: 0.34 }); this.say('windup', { red: !!(m.red || H.red), move: m });
      if (m.t === 'volley' && m.sw === 'B') { fx.glint(at(this.pos, this.to, this.r + 0.5, this.tall * 0.74), this.glowC === RED ? RED : 0xfff2d0, 0.95, 0.42, true); this.say('draw', { t: m.w }); } // a bow bent: the light on the arrow's head, and the wood creaking (sound.js), from where he's stood; and if she hasn't him in the picture, it catches the rim of it on his side
    }
    end() { if (!this.alive) return; const m = this.mv?.m; this.drop(); if (m) this.mcd[this.def.moves.indexOf(m)] = (m.cd || 0.5) * (this.phase === 2 ? 0.7 : 1); this.cd = this.boss ? 0.25 + Math.random() * 0.5 : 0.35 + Math.random() * 0.55; if (this.def.fly) this.altT = this.def.fly; this.go('circle'); }
    /** Does this blow reach her? If so it lands. */
    reaches(H) {
      if (this.dist - 0.28 > H.reach + (H.reach < 2 ? this.r * 0.3 : 0) || Math.abs(P.pos.y - this.ground) > 1.5) return false;
      if (H.wide && Math.abs(Math.sin(diff(this.face, this.to))) * this.dist > H.wide + 0.28) return false; // brought straight down, it's as wide as what's in his paws, and no wider further off
      if ((H.arc ?? 1.6) < TAU - 0.01 && this.dist > this.r + 0.2 && Math.abs(diff(this.face, this.to)) > (H.arc ?? 1.6) / 2) return false;
      const r = hurt(H.dmg * (this.def.hits || 1), this.pos, { knock: H.knock || 3, red: H.red, demand: H.demand || this.def.demand, foe: this });
      if (r === 'hit' && this.def.steals) this.steal(); return (r !== 'dodged' || !!H.by) && r !== 'none'; // (by: once she's rolled under it it's gone by her, and doesn't catch her getting up)
    }
    steal() { const n = Math.min(s.acorns, this.def.steals); if (n > 0 && !this.stole) { this.stole = n; body.acorns(-n, 'magpie'); X.ui.toast(WORDS.stolen(n)); this.cd = 4; } }
    run(dt) { // one step of a move. Gives back the velocity it wants, or null
      const mv = this.mv, m = mv?.m, v = this.vel; if (!mv) { this.go('circle'); return null; } mv.t += dt * (this.phase === 2 ? 1.12 : 1); way.x = way.z = 0; way.quick = 14;
      const track = (k) => { this.face = turnTo(this.face, this.to, dt * k); }, on = (st) => { way.x = Math.sin(this.face) * st; way.z = Math.cos(this.face) * st; way.quick = 70; };
      const glow = (left) => { this.glow = left < (this.boss ? 0.56 : 0.42) ? 1 : 0.45; if (left < 0.13 && !mv.glint) { mv.glint = true; fx.glint(at(this.pos, this.face - 0.5, this.r + 0.2, this.tall * 0.95), this.glowC); } };
      switch (m.t) {
        case 'melee': case 'combo': {
          const H = m.hits ? m.hits[mv.i] : m; mv.sw = H.sw || 'R';
          if (mv.t < H.w) { mv.st = 'w'; mv.k = Math.max(0, mv.t / H.w); track(this.boss ? (H.wide && H.w - mv.t < 0.24 ? 0 : 4.5) : H.w - mv.t > 0.12 ? 6.5 : 1.5); glow(H.w - mv.t); }
          else if (mv.t < H.w + H.a) { mv.st = 'a'; mv.k = (mv.t - H.w) / H.a; this.glow = 0; on(this.dist < this.r + 0.55 || this.edge(dt) ? 0 : (H.step || 0) / H.a); this.swung(H); mv.near = Math.min(mv.near ?? 99, this.dist); if (!mv.hit && this.reaches(H)) mv.hit = true; }
          else { if (mv.st === 'a') this.went(H.reach); mv.st = 'r'; mv.k = clamp((mv.t - H.w - H.a) / H.r); if (mv.t >= H.w + H.a + H.r) { if (m.hits && mv.i < m.hits.length - 1 && !this.mind) { mv.i++; mv.t = 0; mv.hit = mv.done = mv.glint = false; mv.blow = null; mv.near = 99; } else this.end(); } }
          break; }
        case 'lunge': case 'charge': { mv.sw = m.sw || (m.t === 'charge' ? 'H' : 'T');
          if (mv.t < m.w) { mv.st = 'w'; mv.k = mv.t / m.w; track(m.w - mv.t > 0.1 ? 6 : 1); glow(m.w - mv.t); }
          else if (mv.t < m.w + m.a) { mv.st = 'a'; mv.k = (mv.t - m.w) / m.a; this.glow = 0; const sp = m.speed || m.dash / m.a; on(this.edge(dt) || this.dist < this.r + 0.4 ? 0 : sp); this.swung(m); mv.near = Math.min(mv.near ?? 99, this.dist); if (!mv.hit && (m.t === 'charge' ? this.dist < this.r + 0.9 : true) && this.reaches(m.reach ? m : charged(m, this))) mv.hit = true; }
          else { if (mv.st === 'a') this.went(m.reach || this.r + 0.6); mv.st = 'r'; mv.k = clamp((mv.t - m.w - m.a) / m.r); if (mv.t >= m.w + m.a + m.r) this.end(); }
          break; }
        case 'volley': { mv.sw = m.sw || 'C';
          if (!mv.fired) { mv.st = 'w'; mv.k = clamp(mv.t / m.w); track(6); glow(m.w - mv.t); if (mv.t >= m.w) { mv.fired = true; this.glow = 0; this.loose(m); } }
          else { mv.st = mv.t < m.w + 0.15 ? 'a' : 'r'; mv.k = clamp(mv.st === 'a' ? (mv.t - m.w) / 0.15 : (mv.t - m.w - 0.15) / Math.max(0.1, m.r - 0.15)); if (mv.t >= m.w + m.r) this.end(); }
          break; }
        case 'dive': this.dive(dt, m, mv); break;
        case 'ring': case 'slam': { mv.sw = m.sw || 'O'; const R = m.radius || m.r0;
          if (mv.stage === 0) {
            if (!mv.ring) { mv.tx = m.leap ? P.pos.x : this.pos.x; mv.tz = m.leap ? P.pos.z : this.pos.z; mv.ty = m.leap ? P.pos.y : this.ground; mv.sx = this.pos.x; mv.sz = this.pos.z; mv.ring = fx.ring(at(probe.set(mv.tx, mv.ty, mv.tz), 0, 0, 0), R, m.w, { red: m.red, hold: true }); }
            const k = clamp(mv.t / m.w); mv.st = 'w'; mv.k = k; glow(m.w - mv.t);
            if (m.leap) { this.pos.x = lerp(mv.sx, mv.tx, k); this.pos.z = lerp(mv.sz, mv.tz, k); this.ground = lerp(this.ground, mv.ty, k); this.lift = Math.sin(k * Math.PI) * (m.high || 3.6); v.x = v.z = 0; } else { track(3); mv.ring.at(this.pos.x, this.ground, this.pos.z); }
            if (mv.t >= m.w) { mv.stage = 1; mv.t = 0; mv.swung = true; this.lift = null; this.alt = m.leap ? 0 : this.alt; const c = m.leap ? probe.set(mv.tx, mv.ty, mv.tz) : probe.set(this.pos.x, this.ground, this.pos.z); mv.ring.end(); mv.ring = null; this.glow = 0;
              mv.near = Math.hypot(P.pos.x - c.x, P.pos.z - c.z); if (mv.near < R + 0.28 && Math.abs(P.pos.y - c.y) < 1.4) hurt(m.dmg, c, { over: !!m.leap, knock: m.knock || 6, red: m.red, demand: m.demand || DEMAND.roll, foe: this }); else this.went(R);
              X.shake = Math.max(X.shake, 0.45); fx.burst(at(c, 0, 0, 0.15), 22, DUST, { speed: 6, size: 0.12, life: 0.6 }); fx.halo(at(c, 0, 0, 0.12), DUST, R, 0.3, true); bus.emit('slam', { foe: this }); }
          } else { mv.st = mv.t < 0.14 ? 'a' : 'r'; mv.k = clamp(mv.st === 'a' ? mv.t / 0.14 : (mv.t - 0.14) / m.r); if (mv.t >= m.r) this.end(); }
          break; }
        case 'rain': { mv.sw = m.sw || 'C'; const all = m.w + (m.delay || 0);
          if (!mv.spots) { mv.spots = []; for (let k = 0; k < m.n; k++) { const a = Math.random() * TAU, r = k ? 1.6 + Math.random() * 4 : 0, x = P.pos.x + Math.sin(a) * r, z = P.pos.z + Math.cos(a) * r, h = X.floorBelow(x, P.pos.y + 2, z, 5); if (h) mv.spots.push({ x, y: h.point.y, z, ring: fx.ring(probe.set(x, h.point.y, z), m.radius, all, { red: m.red, hold: true }) }); } }
          mv.st = mv.t < all ? 'w' : 'r'; mv.k = clamp(mv.t < all ? mv.t / all : (mv.t - all) / m.r); this.glow = mv.t < all ? 0.6 : 0;
          if (!mv.fell && mv.t >= all) { mv.fell = true; for (const q of mv.spots) { q.ring.end(); q.ring = null; fx.burst(probe.set(q.x, q.y + 0.3, q.z), 9, 0xe8dcc0, { speed: 4, size: 0.1 }); fx.shot({ kind: m.proj || 'stick', pos: V(q.x, q.y + 2.4, q.z), vel: V(0, -30, 0), dmg: 0, life: 0.1 }); if (Math.hypot(P.pos.x - q.x, P.pos.z - q.z) < m.radius + 0.28) hurt(m.dmg, q, { over: true, knock: 3, red: m.red, demand: m.demand || DEMAND.roll, foe: this }); else { mv.near = Math.hypot(P.pos.x - q.x, P.pos.z - q.z); this.went(m.radius); } } X.shake = Math.max(X.shake, 0.4); bus.emit('slam', { foe: this }); }
          if (mv.t >= all + m.r) this.end(); break; }
        case 'summon': { mv.sw = 'C'; mv.st = mv.t < m.w ? 'w' : 'r'; mv.k = clamp(mv.t < m.w ? mv.t / m.w : (mv.t - m.w) / m.r); this.glow = mv.t < m.w ? 0.4 : 0;
          if (!mv.done && mv.t >= m.w) { mv.done = true; let n = 0; for (const f of foes) if (f.summoner === this && f.alive) n++; for (let k = 0; k < m.n && n < (m.max ?? 9); k++, n++) { const a = this.face + (k ? -1 : 1) * 1.6, x = this.pos.x + Math.sin(a) * 2.2, z = this.pos.z + Math.cos(a) * 2.2, h = X.floorBelow(x, this.ground + 1.4, z, 3.5), f = spawn(m.kind, h ? h.point : this.pos, { group: this.group, place: this.place }); f.summoner = this; f.summoned = true; f.rouse(false); fx.burst(at(f.pos, 0, 0, 0.5), 12, 0x8a8a8a, { speed: 2, size: 0.16, g: -1, life: 0.7 }); } }
          if (mv.t >= m.w + m.r) this.end(); break; }
        case 'blink': { mv.sw = 'C'; mv.st = 'w'; mv.k = clamp(mv.t / m.w); if (!mv.done && mv.t >= m.w) { mv.done = true; fx.burst(at(this.pos, 0, 0, 0.8), 16, 0x6a6a6a, { speed: 2, size: 0.2, g: -1, life: 0.8 }); for (let k = 0; k < 14; k++) { const a = Math.random() * TAU, r = 4 + Math.random() * 4, x = this.home.x + Math.sin(a) * r, z = this.home.z + Math.cos(a) * r, h = X.floorBelow(x, this.home.y + 2, z, 4); if (!h || Math.abs(h.point.y - this.home.y) > 1.2 || Math.abs(h.face.normal.y) < 0.7 || Math.hypot(x - P.pos.x, z - P.pos.z) < 5) continue; this.pos.set(x, h.point.y, z); this.ground = h.point.y; break; } fx.burst(at(this.pos, 0, 0, 0.8), 16, 0x6a6a6a, { speed: 2, size: 0.2, g: -1, life: 0.8 }); }
          if (mv.t >= m.w + m.r) this.end(); break; }
        case 'custom': { mv.sw = m.sw || mv.sw; if (m.run(this, mv, dt, { hurt, fx, press, me, way, track, on, glow, X })) this.end(); break; }
        default: this.end();
      }
      return this.mv ? way : null;
    }
    dive(dt, m, mv) { // up, over her, and down on where she's going. Then it's on the ground: that's the window
      mv.sw = 'dive'; const hi = this.def.fly + 1.7;
      if (mv.stage === 0) { this.altT = hi; this.face = turnTo(this.face, this.to, dt * 4); this.glow = 0.3; if (mv.t >= m.rise) { mv.stage = 1; mv.t = 0; } }
      else if (mv.stage === 1) { this.altT = hi; const st = Math.min(this.dist / (m.hover * 0.55), this.def.speed * 2.1); way.x = Math.sin(this.to) * st; way.z = Math.cos(this.to) * st; way.quick = 5; this.face = this.to; this.glow = 0.6;
        if (mv.t >= m.hover) { mv.stage = 2; mv.t = 0; mv.tx = P.pos.x + P.vel.x * 0.24; mv.tz = P.pos.z + P.vel.z * 0.24; const h = X.floorBelow(mv.tx, P.pos.y + 1.4, mv.tz, 4); mv.ty = h ? h.point.y : this.ground; mv.sx = this.pos.x; mv.sz = this.pos.z; mv.sy = this.pos.y; mv.ring = fx.ring(probe.set(mv.tx, mv.ty, mv.tz), m.radius, m.dive, { red: m.red, hold: true }); this.face = Math.atan2(mv.tx - mv.sx, mv.tz - mv.sz); this.swungAt = 0; bus.emit('swoop', { foe: this }); } }
      else if (mv.stage === 2) { const k = clamp(mv.t / m.dive); this.pos.x = lerp(mv.sx, mv.tx, k); this.pos.z = lerp(mv.sz, mv.tz, k); this.ground = this.gy = mv.ty; this.lift = lerp(mv.sy, mv.ty, k * k) - mv.ty; this.vel.x = this.vel.z = 0; this.glow = 1;
        if (k >= 1) { mv.stage = 3; mv.t = 0; mv.ring.end(); mv.ring = null; this.lift = null; this.alt = this.altT = 0; this.glow = 0; probe.set(mv.tx, mv.ty, mv.tz); fx.burst(at(probe, 0, 0, 0.15), 12, DUST, { speed: 4, size: 0.1 });
          if (Math.hypot(P.pos.x - mv.tx, P.pos.z - mv.tz) < m.radius + 0.28 && Math.abs(P.pos.y - mv.ty) < 1.4) { const r = hurt(m.dmg, probe.set(mv.tx - Math.sin(this.face) * 0.6, mv.ty, mv.tz - Math.cos(this.face) * 0.6), { over: true, knock: 4, red: m.red, demand: m.demand, foe: this }); if (r === 'hit' && this.def.steals) this.steal(); } else { mv.near = Math.hypot(P.pos.x - mv.tx, P.pos.z - mv.tz); this.went(m.radius); }
          if (this.mv && this.boss) X.shake = Math.max(X.shake, 0.4); } }
      else { this.altT = 0; mv.st = undefined; mv.sw = 'spent'; if (mv.t >= m.r) this.end(); }
    }
    swung(H) { if (this.mv.done) return; this.mv.done = true; fx.swoosh(H.sw || 'R', this.pos, this.face, Math.max(1, H.reach || 1.4), { color: this.glowC === RED ? 0xff8060 : 0xffd8b0, y: this.tall * 0.52, t: H.a + 0.08, turn: H.arc >= TAU - 0.01 }); this.say('foeswing', { red: this.glowC === RED }); }
    loose(m) {
      const blow = {}, y = this.pos.y + this.tall * 0.62, base = Math.atan2(P.pos.x - this.pos.x, P.pos.z - this.pos.z);
      for (let k = 0; k < m.n; k++) {
        const off = m.n > 1 ? (k / (m.n - 1) - 0.5) * m.spread : 0, a = base + off, p = V(this.pos.x + Math.sin(a) * (this.r + 0.15), y, this.pos.z + Math.cos(a) * (this.r + 0.15));
        if (m.lob) { const w = m.n > 1 && k > 0 ? 1.8 * (k % 2 ? 1 : -1) : 0, tx = P.pos.x + P.vel.x * 0.4 + Math.cos(base) * w, tz = P.pos.z + P.vel.z * 0.4 - Math.sin(base) * w; fx.shot({ kind: m.proj, pos: p, to: V(tx, P.pos.y, tz), lob: true, dmg: m.dmg, aoe: m.aoe, burn: m.burn, red: m.red, demand: m.demand, foe: this, blow }); }
        else { const T = Math.max(0.12, this.dist / m.speed); fx.shot({ kind: m.proj, pos: p, vel: V(Math.sin(a) * m.speed, clamp((P.pos.y + 0.75 - y) / T, -9, 9), Math.cos(a) * m.speed), dmg: m.dmg, red: m.red, demand: m.demand, foe: this, blow }); }
      }
      this.say('loose', { kind: m.proj });
    }

    // ------------------------------------------------ how it looks
    show(dt) {
      const r = this.rig, w = this.view, a = this.act, mv = this.mv; r.root.position.copy(this.pos); r.root.rotation.y = this.face;
      w.speed = Math.hypot(this.vel.x, this.vel.z) / this.sz; w.run = clamp((w.speed - 2) / 2.4); w.alt = this.alt; w.jolt = this.jolt; w.act = null; w.climb = clamp(this.altT - this.alt); w.look = this.on ? clamp(diff(this.face, this.to), -0.9, 0.9) : undefined;
      if (this.def.fly && this.alt < 0.3) w.alt = 0;
      a.k = 0; a.st = undefined; a.a = null;
      if (this.asleep) { a.a = 'sleep'; w.act = a; w.speed = 0; if (this.mind) r.root.position.y += this.doing.y; } // (on its perch, if that's where it lives)
      else if (!this.alive) { a.a = this.tired ? 'sit' : 'down'; a.k = clamp(this.t / 1.1); w.act = a; }
      else if (this.stun > 0) { a.a = this.dazed ? 'dazed' : 'stagger'; a.k = clamp(this.t / 0.5); w.act = a; }
      else if (mv && (mv.st || mv.sw)) { a.a = mv.sw; a.st = mv.sw === 'dive' ? undefined : mv.st; a.k = mv.k; if (mv.sw === 'dive' && mv.stage !== 2) a.a = null; w.act = a; if (mv.m.t === 'lunge' || mv.m.t === 'charge') w.speed = mv.st === 'a' ? 3 : 0; else if (mv.sw !== 'dive') w.speed = 0; }
      else if (this.turned > 0) { a.a = this.armor === 'shield' ? 'guard' : 'brace'; w.act = a; }
      else if (this.mind) { const q = this.doing; a.a = q.a; a.st = q.st; a.k = q.k; w.act = q.a ? a : null; w.look = q.look; r.root.position.y += q.y; }
      else if (this.state === 'notice') { a.a = 'threat'; w.act = a; }
      else if (this.armor === 'shield' && this.on && this.dist < 5) { a.a = 'guard'; w.act = a; } // up between blows
      if (this.shoved > 0 && !w.act) w.speed = 0;
      if (this.tired && this.def.sits) this.def.sits(r, dt, this); else r.pose(dt, w); // (one that hasn't the ordinary way of sitting has his own)
      if (this.def.lurks && !this.on && this.alive) r.root.position.y -= 0.14; // only its back and eyes above the reeds
      // Pale and flickering for a wind-up she can guard; red, steady and with a flare as it starts, for what can only be
      // rolled. A blow of hers landing is the other way about: it goes dark, and squashes, so that nobeast can take a hurt for a
      // threat. (They were orange and red, and a newcomer took every blow for a red one, 12-25; then pale and white, and two died of it.)
      const hit = this.flash > 0.02 ? this.flash : 0; if (hit) r.glow(0, 0); else if (this.glow > 0) r.glow(this.glowC, this.glowC === RED ? 0.3 + this.glow * 0.34 : this.glow * (0.3 + 0.16 * Math.sin(now() * 30)) + (this.boss ? 0 : 0.1 * gloom)); else if (this.dazed) r.glow(0xc9a13b, 0.22 + 0.1 * Math.sin(now() * 9) + 0.5 * Math.max(0, 1 - this.t * 4)); else r.glow(0, 0);
      if (hit || this.dark) { this.dark = hit; const k = 1 - 0.78 * hit; for (const [c, own] of this.skins) c.copy(own).multiplyScalar(k); if (r.kind !== 'ninefold' && !r.rats) { const z = r.size || 1, q = hit * hit * (this.boss ? 0.07 : 0.13); r.root.scale.set(z * (1 + q), z * (1 - q * 1.3), z * (1 + q)); } }
    }
    remove() { this.drop(); if (this.dark) { for (const [c, own] of this.skins) c.copy(own); if (this.rig.kind !== 'ninefold' && !this.rig.rats) this.rig.root.scale.setScalar(this.rig.size || 1); } /* the crews' own figure goes on being used */ scene.remove(this.rig.root); this.rig.mesh.material.dispose(); this.rig.mesh.skeleton.dispose(); if (X.lock === this) X.lock = null; const i = foes.indexOf(this); if (i >= 0) foes.splice(i, 1); }
  }
  const pick = [], way = { x: 0, z: 0, quick: 14 };
  const chargedH = { reach: 0, arc: 2.4, dmg: 0, demand: '', knock: 8 };
  const charged = (m, f) => Object.assign(chargedH, { reach: f.r + 0.6, dmg: m.dmg, demand: m.demand, red: m.red });

  /** A blow at a beast, from her or from anything on her side. Gives back what came of it. */
  function strike(f, dmg, o = {}) {
    if (!f.alive || f.asleep || f.resident || f.mind && /^friend/.test(o.by || '')) return 'none';
    const q = { poise: o.poise ?? 8, heavy: !!o.heavy, from: o.from || P.pos, knock: o.knock, stun: o.stun, by: o.by, light: !!o.light }, a = Math.atan2(q.from.x - f.pos.x, q.from.z - f.pos.z);
    const p = V(f.pos.x + Math.sin(a) * f.r * 0.8, f.pos.y + f.tall * 0.5, f.pos.z + Math.cos(a) * f.r * 0.8), was = f.armor, r = f.struck(dmg, q);
    if (r === 'turned') { fx.burst(p, 5, 0xe8e4d8, { speed: 3.4, size: 0.065, life: 0.26 }); if (o.light) X.stop = Math.max(X.stop, 0.025); return r; }
    if (r === 'armor') { fx.burst(p, 9, 0xb4ac98, { speed: 3, size: 0.085, life: 0.36 }); if (o.light) X.stop = Math.max(X.stop, 0.03); if (WORDS[was] && o.light && !told(was)) X.ui.toast(WORDS[was]); return r; }
    const theirs = /^friend/.test(o.by || ''); // a friend's blow shows on him as hers does, and smaller
    fx.burst(p, q.heavy ? 12 : theirs ? 5 : 7, TUFT, { speed: q.heavy ? 4.6 : 3.4, size: q.heavy ? 0.1 : 0.08, life: 0.45 }); fx.burst(p, q.heavy ? 6 : 3, STEEL, { speed: q.heavy ? 5.5 : 4.2, size: 0.055, life: 0.25 }); fx.flash(p, STEEL, { size: theirs ? 0.5 : q.heavy ? 1.05 : 0.68, t: 0.1 });
    if (o.light) { X.stop = Math.max(X.stop, q.heavy ? 0.085 : 0.05); X.shake = Math.max(X.shake, q.heavy ? 0.3 : 0.14); }
    bus.emit('hit', { foe: f, dmg, heavy: q.heavy, pos: p }); return r;
  }

  function spawn(def, pos, o = {}) {
    const d = typeof def === 'string' ? KINDS[def] : def, f = new Foe(d, pos, o); f.kind = typeof def === 'string' ? def : o.id || d.name;
    const lay = o.group?.startsWith('siege/') && body.flag('siege/down')?.[f.id]; if (lay) { f.pos.set(...lay); f.ground = lay[1]; f.life = 0; f.alive = false; f.down = true; f.go('down'); f.t = 9; } // she has been by, and it's as she left it
    if (d.lurks || d.fly) f.move(0); foes.push(f); if (o.group?.startsWith('siege/') && f.alive) apart(f); f.show(0.016); return f;
  }
  function clear(group) { for (const f of [...foes]) if (!group || f.group === group) f.remove(); }

  // ================================================================ who's about, by place (foes.js, WILD)
  // Only once she has a blade to answer with, and not after Mercy has rung. Each has its spot, found once: ground of that
  // place, dry and level, away from hearths, homes, signs, camps and captains' ground. It's there while she's near, and
  // one that's down stays down till she rests. Once Mercy has rung a second time they're there again, asleep where they lay,
  // and nothing gets up. ?nowild leaves them out.
  let peace = false, asleep = false, phase = 'haze', wildT = 0;
  const wildAt = new Map(), NOWILD = Q.has('nowild') || TRY;
  const seeded = (str) => { let h = 2166136261; for (const c of str) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h ^= h >>> 13; return (h >>> 0) / 4294967296; }; };
  function wild() {
    const was = peace, before = phase, slept = asleep; peace = G.one('mercy/bell', 'state') === 'rung'; asleep = G.one('mercy/bell', 'calledToSleep') === 'status/yes'; phase = G.one('fire/burning', 'state') || 'haze';
    if (peace && !was) for (const f of foes) if (!f.boss) f.forget(); // she's called supper, and it's done with, whoever was in the middle of what
    if (asleep && !slept) for (const f of foes) if (!f.boss) { f.drop(); f.altT = f.alt = 0; f.stun = 0; f.dazed = f.on = false; f.t = 0; } // and then sleep: where they are
    if (!asleep && (peace && !was || phase !== before)) for (const l of wildAt.values()) for (const w of l) if (w.foe && !w.foe.on && !w.foe.mind) { w.foe.remove(); w.foe = null; }
  }
  const kept = (x, z, y) => { // too near something that's somebeast's
    const near = (p, r) => p && Math.hypot(p.x - x, p.z - z) < r && Math.abs((p.y ?? y) - y) < 5;
    for (const k in lib.spots) { const q = lib.spots[k]; if (near(q.pos || q, 7.5)) return true; }
    for (const k in lib.anchors) if (near(lib.anchors[k], 5.5)) return true;
    for (const k in lib.camps) if (near(lib.camps[k], 13)) return true;
    for (const k in lib.arenas) if (near(lib.arenas[k].center, lib.arenas[k].r + 4)) return true;
    return false;
  };
  function settle(place) {
    const a = lib.anchors[place], out = [], rnd = seeded(place); wildAt.set(place, out); if (!a) return;
    WILD[place].forEach((kind, i) => {
      const wet = kind === 'mink';
      for (let k = 0; k < (kind === 'packrat' || APART[place] ? 160 : 40); k++) {
        const t = rnd() * TAU, d = 7 + rnd() * 26, x = a.x + Math.sin(t) * d, z = a.z + Math.cos(t) * d, y0 = lib.height(x, z);
        if (X.regionOf(probe.set(x, y0 + 0.3, z)) !== place || kept(x, z, y0)) continue;
        if (out.some((w) => Math.hypot(w.pos.x - x, w.pos.z - z) < (kind === 'packrat' ? 1.2 : APART[place] || 7)) || (kind === 'packrat' && out.length && Math.hypot(out[0].pos.x - x, out[0].pos.z - z) > 7)) continue;
        const w = lib.waterAt(x, z), deep = w === null ? 0 : w - y0; if (deep > 0.45 || (wet && k < 26 && deep < 0.02) || (!wet && deep > 0.05)) continue;
        if ([0, 1, 2, 3, 4, 5, 6, 7].some((q) => { const u = x + Math.sin(q * 0.785) * 4.5, v = z + Math.cos(q * 0.785) * 4.5, s = lib.waterAt(u, v); return s !== null && s - lib.height(u, v) > 0.8; })) continue; // on the lip of deep water, one step of a fight is a drowning
        const h = X.floorBelow(x, y0 + 1.4, z, 3); if (!h || Math.abs(h.face.normal.y) < 0.86 || Math.abs(h.point.y - y0) > 0.7) continue;
        from_.set(x, h.point.y + 0.6, z); if ([0, 1, 2, 3].some((q) => X.solidBetween(from_, to_.set(x + Math.sin(q * 1.57) * 1.5, h.point.y + 0.9, z + Math.cos(q * 1.57) * 1.5)))) continue;
        out.push({ pos: h.point.clone(), kind, i, place, foe: null, down: false, face: rnd() * TAU }); break;
      }
    });
  }
  /** No captain's down yet. */
  const young = () => ![...X.sys.captains?.all?.keys() || []].some((id) => X.sys.captains.beaten(id));
  /** Till she's won a fight, whatever waits on a road is one alone, and it hasn't had much practice either. */
  const green = () => !body.flag('fights/won') && young();
  /** While the hill's held against her it's Tally's posts she has to get by, and nobeast else: with the hill's own about as well there were ten on the road up (12-26). */
  const posted = (place) => (place === 'place/hill' || place === 'place/hillfoot') && G.one('mercy/bell', 'state') === 'cast' && !X.sys.captains?.beaten('tally');
  const indoors = () => { const L = lib.library; return P.pos.x > L.x0 && P.pos.x < L.x1 && P.pos.z > L.z0 && P.pos.z < L.z1 && P.pos.y > -2; }; // inside the Library's walls: a stray doesn't follow her in there
  function strays(dt) {
    wildT -= dt; if (wildT > 0 || NOWILD) return; wildT = 0.4; const armed = asleep || !peace && (gear.blade || gear.bill);
    for (const place in WILD) { const a = lib.anchors[place]; if (armed && a && !wildAt.has(place) && Math.hypot(a.x - P.pos.x, a.z - P.pos.z) < 80) { settle(place); break; } } // one place at a time
    const alone = !asleep && green();
    for (const l of wildAt.values()) for (const w of l) {
      if (!w.foe && X.sys.gentle?.keeps?.(`wild/${w.place.slice(6)}${w.i}`)) continue; // she has fed it, and it lives there (gentle.js)
      const d = Math.hypot(w.pos.x - P.pos.x, w.pos.z - P.pos.z);
      if (w.foe) { if (w.foe.down) w.down = true; if (posted(w.place) && !w.foe.on || d > 64 && !w.foe.on && Math.hypot(w.foe.pos.x - P.pos.x, w.foe.pos.z - P.pos.z) > 40) { w.foe.remove(); w.foe = null; } }
      else if (armed && !posted(w.place) && (!w.down || asleep) && d < 46 && d > 24 && !(alone && w !== l[0])) { const up = w.i % 2 === 0 && LINEAGE[phase]?.[w.kind], place = w.place; w.foe = spawn(up || w.kind, w.pos, { id: `stray/${place.split('/')[1]}${w.i}`, place, face: w.face, group: place }); if (alone) { w.foe.green = true; w.foe.life = w.foe.maxLife *= 0.75; } }
    }
  }

  // ================================================================ each step
  let gloom = 0; // how little there is to see by: the pale of a stray's wind-up never sinks as low as it does by day
  function update(dt) {
    me.stage?.(); strays(dt);
    if (me.st === 'down') { if (P.mode !== 'walk') me.t += dt; alone(dt); if (s.life > 0 && me.downT > 0.4 && me.st === 'down') { go('free'); X.lock = null; } } // somebeast has seen to her: she's up
    else if (P.mode !== 'walk' && me.st !== 'free') { go('free'); me.guard = false; }
    if (P.mode !== 'walk') { me.t += dt; if (X.lock) X.lock = null; }
    if (me.act) { me.actT += dt; if (me.actK && me.actT > me.actK) me.act = null; }
    press.n = press.shots = press.near = 0; let on = false; gloom = lib.dark?.(P.pos) ? 1 : Math.min(1, X.sky?.night || 0);
    for (const f of foes) if (f.alive && f.on) { if (f.dist < 7) press.near++; if (f.mv && f.mv.st !== 'r') { const m = f.mv.m.t; if (m === 'volley' || m === 'rain') press.shots++; else press.n++; } if (f.dist < 13) on = true; }
    for (let i = foes.length - 1; i >= 0; i--) {
      const f = foes[i]; if (!f) continue; // one of them has just seen to her, and the rest are off home
      const far = Math.hypot(f.pos.x - P.pos.x, f.pos.z - P.pos.z); f.rig.root.visible = far < 60;
      if (far > 45 && !f.on) continue; // too far off to matter
      f.update(dt); f.show(dt);
    }
    quietT = on ? 0 : quietT + dt; const was = fighting; fighting = on || (was && quietT < 2);
    if (fighting !== was) { bus.emit('fight', { on: fighting }); if (!fighting) body.save(); }
    if (on && !X.lock && input.mode === 'touch' && !was) lockOn(); // no thumb is free to find the lock on a phone
    fx.update(dt);
  }

  const NEAR = 18, BEYOND = 23; // in sight of a fire, and out of it
  /** She's by a fire, and this one's post is in sight of it: it gets up at the far end of things, with its back to her, and has it all to do again. */
  function apart(f) {
    const dx = f.home.x - P.pos.x, dz = f.home.z - P.pos.z, d = Math.hypot(dx, dz), a = Math.atan2(dx, dz); if (d > NEAR || Math.abs(f.home.y - P.pos.y) > 5) return;
    for (let r = BEYOND; r > d + 2; r -= 2) for (const t of [0, 0.35, -0.35, 0.7, -0.7, 1.1, -1.1]) {
      const x = P.pos.x + Math.sin(a + t) * r, z = P.pos.z + Math.cos(a + t) * r, h = X.floorBelow(x, Math.max(lib.height(x, z), f.home.y) + 1.4, z, 5), w = lib.waterAt(x, z);
      if (!h || Math.abs(h.face.normal.y) < 0.8 || Math.abs(h.point.y - f.home.y) > 4 || w !== null && w - h.point.y > 0.1 || X.regionOf(h.point) !== X.regionOf(f.home) || foes.some((q) => q !== f && Math.hypot(q.pos.x - x, q.pos.z - z) < 1.5)) continue;
      f.home.copy(h.point); f.homeFace = a + t; f.whole(); return;
    }
  }
  function rise(all) { // all: she has rested, and the dead get up again. But not a post on the hill that she has beaten; and after Mercy's second ring, nobeast
    fx.clear(); if (asleep) return;
    for (const l of wildAt.values()) for (const w of l) w.down = false;
    for (const f of [...foes]) { if (f.resident) continue; if (f.summoned) f.remove(); else if (f.alive || all && !f.boss && !f.group?.startsWith('siege/')) { f.whole(); if (!f.boss) apart(f); } }
  }
  bus.on('rest', () => { rise(true); act('sit'); });
  bus.on('wake', () => { rise(false); X.lock = null; });
  bus.on('place', () => { X.lock = X.lock && flat(X.lock.pos) < 17 ? X.lock : null; });
  bus.on('fired', ({ f }) => { if (f.machine === 'custom/taking') act('reach', 0.7); else if (f.machine === 'custom/giving') act('offer', 0.9); });
  bus.on('kindle', () => act('reach', 0.9));

  // ================================================================ the practice ground (?dummies): one of each kind, and room
  // Tests only: the Library's yard, one of every kind in a ring round her (?dummies=rat.stoat for just those, ?one so
  // that they don't rouse each other).
  if (Q.has('dummies')) {
    const list = Q.get('dummies') && Q.get('dummies') !== '1' ? Q.get('dummies').split('.') : Object.keys(KINDS);
    let set = false; me.stage = () => {
      if (set) return; set = true; X.stand(V(-27, X.lib.height(-27, 0) + 0.1, 0)); P.face = -Math.PI / 2; C.yaw = Math.PI / 2;
      list.forEach((k, i) => { if (!KINDS[k]) return; const a = P.face + (i - (list.length - 1) / 2) * (list.length > 6 ? 0.45 : 0.6), r = 6.5 + (i % 2) * 2, x = P.pos.x + Math.sin(a) * r, z = P.pos.z + Math.cos(a) * r, h = X.floorBelow(x, P.pos.y + 3, z, 8); if (h) spawn(k, h.point, { face: a + Math.PI, group: Q.has('one') ? `d${i}` : 'dummies' }); });
    };
  }

  return {
    control, pose, update, sync, spawn, foes, hurt, strike, clear, act, putDown, fx, KINDS, makeBeast, DEMAND, HELD, me, gear, press, strays: wildAt,
    remove: (f) => f.remove(),
    still(dt) { X.page.pose(dt, { speed: 0, run: 0, act: pose(), air: false, rope: null }); }, // she breathes while a talk holds the world
    draw() { fx.draw(); },
    /** She's mid-blow, rolling, staggered or down. */
    get busy() { return me.st !== 'free' || me.guard; },
    get inFight() { return fighting; },
    get guarding() { return me.guard; },
  };
}

// ================================================================ what flies off: sparks, dust, rings, flashes, shots, fire. All pooled
function makeFx(X, { hurt, strike, foes }) {
  const { THREE, scene, camera, P } = X, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), layer = new THREE.Group(); scene.add(layer);
  const m4 = new THREE.Matrix4(), c3 = new THREE.Color(), v1 = V(), v2 = V();
  const basic = (o) => new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, ...o });

  // sparks and dust: one instanced mesh, and only the live ones are drawn
  const MAX = 300, F = 11, bits = new Float32Array(MAX * F); let live = 0;
  const bitMesh = new THREE.InstancedMesh(new THREE.OctahedronGeometry(1, 0), new THREE.MeshBasicMaterial({ color: 0xffffff }), MAX); bitMesh.frustumCulled = false; bitMesh.count = 0; bitMesh.setColorAt(0, c3.set(1, 1, 1)); layer.add(bitMesh);
  function burst(pos, n, color, { speed = 4, size = 0.08, life = 0.5, g = 9, up = 1, drag = 1.5 } = {}) {
    if (g < 0 && size >= 0.15) return smoke(pos, n, color, speed, size, life, g, up, drag);
    c3.set(color); const col = bitMesh.instanceColor;
    for (let i = 0; i < n; i++) {
      const k = live < MAX ? live++ : Math.floor(Math.random() * MAX), o = k * F, a = Math.random() * TAU, u = Math.random() * 2 - 1, v = speed * (0.35 + Math.random() * 0.65), q = Math.sqrt(1 - u * u);
      bits[o] = pos.x; bits[o + 1] = pos.y; bits[o + 2] = pos.z; bits[o + 3] = Math.cos(a) * v * q; bits[o + 4] = Math.abs(u) * v * up + 0.6 * up; bits[o + 5] = Math.sin(a) * v * q;
      bits[o + 6] = bits[o + 7] = life * (0.6 + Math.random() * 0.7); bits[o + 8] = size * (0.6 + Math.random() * 0.8); bits[o + 9] = g; bits[o + 10] = drag; col.setXYZ(k, c3.r, c3.g, c3.b);
    }
    col.needsUpdate = true;
  }
  function bitStep(dt) {
    const col = bitMesh.instanceColor, arr = bitMesh.instanceMatrix.array;
    for (let i = 0; i < live; i++) {
      const o = i * F; bits[o + 6] -= dt;
      if (bits[o + 6] <= 0) { live--; if (i < live) { bits.copyWithin(o, live * F, live * F + F); col.array.copyWithin(i * 3, live * 3, live * 3 + 3); col.needsUpdate = true; } i--; continue; }
      const dr = Math.exp(-bits[o + 10] * dt); bits[o + 3] *= dr; bits[o + 5] *= dr; bits[o + 4] = bits[o + 4] * dr - bits[o + 9] * dt;
      bits[o] += bits[o + 3] * dt; bits[o + 1] += bits[o + 4] * dt; bits[o + 2] += bits[o + 5] * dt;
      const z = Math.min(bits[o + 8] * Math.min(1, (bits[o + 6] / bits[o + 7]) * 2), 0.025 * Math.hypot(bits[o] - camera.position.x, bits[o + 1] - camera.position.y, bits[o + 2] - camera.position.z)), q = i * 16; // (never so near the lens that it's the picture: Old Smoke's was three grey slabs, 12-26)
      arr[q] = arr[q + 5] = arr[q + 10] = z; arr[q + 1] = arr[q + 2] = arr[q + 4] = arr[q + 6] = arr[q + 8] = arr[q + 9] = arr[q + 3] = arr[q + 7] = arr[q + 11] = 0; arr[q + 15] = 1; arr[q + 12] = bits[o]; arr[q + 13] = bits[o + 1]; arr[q + 14] = bits[o + 2];
    }
    bitMesh.count = live; if (live) bitMesh.instanceMatrix.needsUpdate = true;
  }

  // What's big and rises is smoke, and smoke's no spark: soft, spreading as it goes up, and gone by thinning. (Old Smoke's was
  // a row of grey lozenges over his head, 12-26.) One more draw, and only while there's any.
  const PUFFS = 96, puffs = Array.from({ length: PUFFS }, () => ({ t: 0, life: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, size: 0, g: 0, drag: 0, spin: 0, turn: 0 })); let puffN = 0, puffs_ = 0;
  const puffTex = (() => {
    const cv = document.createElement('canvas'); cv.width = cv.height = 32; const x = cv.getContext('2d');
    for (const [a, b, q] of [[16, 17, 13], [11, 12, 9], [21, 11, 9], [20, 21, 9], [10, 20, 8]]) { const w = x.createRadialGradient(a, b, 0, a, b, q); w.addColorStop(0, 'rgba(255,255,255,.42)'); w.addColorStop(0.5, 'rgba(255,255,255,.15)'); w.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = w; x.fillRect(0, 0, 32, 32); }
    return new THREE.CanvasTexture(cv);
  })();
  const puffGeo = new THREE.PlaneGeometry(2, 2), thin = new THREE.InstancedBufferAttribute(new Float32Array(PUFFS), 1); puffGeo.setAttribute('thin', thin);
  const puffMat = basic({ map: puffTex, side: THREE.DoubleSide }); puffMat.onBeforeCompile = (sh) => { sh.vertexShader = `attribute float thin; varying float vThin;\n${sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvThin = thin;')}`; sh.fragmentShader = `varying float vThin;\n${sh.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.a *= vThin;')}`; };
  const puffMesh = new THREE.InstancedMesh(puffGeo, puffMat, PUFFS); puffMesh.frustumCulled = false; puffMesh.visible = false; puffMesh.count = 0; puffMesh.setColorAt(0, c3.set(1, 1, 1)); layer.add(puffMesh);
  const puffQ = new THREE.Quaternion(), ps = V();
  function smoke(pos, n, color, speed, size, life, g, up, drag) {
    c3.set(color);
    for (let i = 0; i < n; i++) {
      const o = puffs[puffN = (puffN + 1) % PUFFS], a = Math.random() * TAU, u = Math.random() * 2 - 1, v = speed * (0.35 + Math.random() * 0.65), q = Math.sqrt(1 - u * u);
      o.t = 0; o.life = life * (0.9 + Math.random() * 0.8); o.x = pos.x; o.y = pos.y; o.z = pos.z; o.vx = Math.cos(a) * v * q; o.vy = Math.abs(u) * v * up + 0.4 * up; o.vz = Math.sin(a) * v * q; o.size = size * (0.8 + Math.random() * 0.6); o.g = g; o.drag = drag; o.spin = Math.random() * TAU; o.turn = (Math.random() - 0.5) * 1.2; o.r = c3.r; o.gr = c3.g; o.b = c3.b;
    }
  }
  function puffStep(dt) {
    let k = 0; const col = puffMesh.instanceColor;
    for (const o of puffs) {
      if (o.t >= o.life) continue; o.t += dt; if (o.t >= o.life) continue; const e = o.t / o.life, dr = Math.exp(-o.drag * dt);
      o.vx *= dr; o.vz *= dr; o.vy = o.vy * dr - o.g * dt; o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt; o.spin += o.turn * dt; ps.set(o.x, o.y, o.z);
      const z = Math.min(o.size * (0.9 + 1.7 * Math.sqrt(e)), 0.05 * ps.distanceTo(camera.position)); // (no nearer the lens than the bits are)
      puffMesh.setMatrixAt(k, m4.compose(ps, puffQ.copy(camera.quaternion).multiply(v4.setFromAxisAngle(zed, o.spin)), v1.setScalar(z))); col.setXYZ(k, o.r, o.gr, o.b); thin.setX(k, 0.95 * Math.min(1, e * 8) * (1 - e) ** 0.8); k++;
    }
    puffMesh.count = k; puffMesh.visible = k > 0; if (k || puffs_) puffMesh.instanceMatrix.needsUpdate = col.needsUpdate = thin.needsUpdate = true; puffs_ = k;
  }

  // rings on the ground: a wide blow is coming here. The edge is where it ends and the inside fills as it falls. Laid on the land.
  const SEG = 28, rings = Array.from({ length: 12 }, () => {
    const g = new THREE.BufferGeometry(), idx = [], n = SEG + 1; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3 * 3), 3));
    for (let i = 0; i < SEG; i++) { const a = i, b = i + 1; idx.push(a, b, n + a, b, n + b, n + a); }
    g.setIndex(idx); const edge = new THREE.Mesh(g, basic({ color: STRAW, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }));
    const fg = new THREE.BufferGeometry(), fi = []; fg.setAttribute('position', new THREE.BufferAttribute(new Float32Array((n + 1) * 3), 3)); for (let i = 0; i < SEG; i++) fi.push(n, i + 1, i); fg.setIndex(fi);
    const fill = new THREE.Mesh(fg, basic({ color: STRAW, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
    edge.frustumCulled = fill.frustumCulled = false; edge.visible = fill.visible = false; edge.renderOrder = 3; fill.renderOrder = 2; layer.add(edge, fill);
    const o = { edge, fill, on: false, x: 0, y: 0, z: 0, r: 1, t: 0, dur: 1, end() { o.on = false; edge.visible = fill.visible = false; }, at(x, y, z) { if (Math.hypot(x - o.x, z - o.z) > 0.05) { o.x = x; o.y = y; o.z = z; lay(o); } } };
    return o;
  });
  function lay(o) { // onto the land's own height where that is what's underfoot, flat otherwise (a floor, a bridge)
    const e = o.edge.geometry.attributes.position, f = o.fill.geometry.attributes.position, n = SEG + 1, land = Math.abs(X.lib.height(o.x, o.z) - o.y) < 0.5;
    for (let i = 0; i < n; i++) {
      const a = (i / SEG) * TAU, sx = Math.sin(a), cz = Math.cos(a), x = o.x + sx * o.r, z = o.z + cz * o.r, w = land ? X.lib.waterAt(x, z) : null, y = Math.max(land ? clamp(X.lib.height(x, z), o.y - 1.2, o.y + 1.2) : o.y, w !== null && w !== undefined && w < o.y + 1.2 ? w : -99); // on the water, not on its bed
      e.setXYZ(i, x, y + 0.07, z); e.setXYZ(n + i, o.x + sx * o.r * 0.88, y + 0.07, o.z + cz * o.r * 0.88); f.setXYZ(i, sx, y - o.y, cz);
    }
    f.setXYZ(n, 0, 0, 0); e.needsUpdate = f.needsUpdate = true; o.fill.position.set(o.x, o.y + 0.05, o.z);
  }
  function ring(pos, r, seconds, { red = false, hold = false } = {}) {
    const o = rings.find((q) => !q.on) || rings[0]; o.on = true; o.x = pos.x; o.y = pos.y; o.z = pos.z; o.r = r; o.t = 0; o.dur = seconds; o.hold = hold;
    o.edge.material.color.set(red ? RED : STRAW); o.fill.material.color.set(red ? RED : STRAW); o.edge.visible = o.fill.visible = true; lay(o); return o;
  }

  // flashes: a star of light turned to the camera. Halos: a ring of it opening.
  const star = new THREE.BufferGeometry(); { const p = [0, 0, 0], ix = []; for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU, r = i % 2 ? 0.16 : i % 4 ? 0.5 : 1; p.push(Math.cos(a) * r, Math.sin(a) * r, 0); ix.push(0, i + 1, ((i + 1) % 16) + 1); } star.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); star.setIndex(ix); }
  const glow = (geo) => { const m = new THREE.Mesh(geo, basic({ blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false })); m.visible = false; m.renderOrder = 8; layer.add(m); return { m, t: 9, dur: 1, size: 1 }; };
  const flashes = Array.from({ length: 8 }, () => glow(star)), halos = Array.from({ length: 5 }, () => glow(new THREE.RingGeometry(0.82, 1, 24, 1)));
  let fi = 0, hi = 0;
  function flash(pos, color = GOLD, { size = 1, t = 0.16, rim = false } = {}) { const o = flashes[fi = (fi + 1) % flashes.length]; o.m.position.copy(pos); o.rim = rim ? pos.clone() : null; o.m.material.color.set(color); o.t = 0; o.dur = t; o.size = size; o.m.visible = true; o.m.rotation.z = Math.random(); o.spin = Math.random() * 0.6; }
  /** The spark just before a blow lands: the same size to the eye however far back the lens is standing, and bigger on a small screen. */
  function glint(pos, color, size = 0.7, t = 0.15, rim = false) { flash(pos, color, { size: size * clamp(camera.position.distanceTo(pos) / 5, 1, 2.6) * (X.input.mode === 'touch' || innerHeight < 520 ? 1.5 : 1.15), t, rim }); }
  function halo(pos, color, r, t = 0.3, flat = false) { const o = halos[hi = (hi + 1) % halos.length]; o.m.position.copy(pos); o.m.material.color.set(color); o.t = 0; o.dur = t; o.size = r; o.flat = flat; o.m.visible = true; }

  // the light a blade leaves: a band through the air, bright where the blade is and fading where it's been
  const N = 12, bandGeo = () => { const g = new THREE.BufferGeometry(), ix = []; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array((N + 1) * 2 * 3), 3)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array((N + 1) * 2 * 3), 3)); for (let i = 0; i < N; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); g.setIndex(ix); return g; };
  const bands = Array.from({ length: 6 }, () => { const m = new THREE.Mesh(bandGeo(), basic({ vertexColors: true, blending: THREE.AdditiveBlending, side: THREE.DoubleSide })); m.frustumCulled = false; m.visible = false; m.renderOrder = 7; layer.add(m); return { m, t: 9, dur: 1, col: new THREE.Color() }; });
  let bi = 0;
  function swoosh(kind, pos, face, reach, { color = 0xffffff, y = 0.7, t = 0.22, turn = false } = {}) {
    if (kind === 'X' || kind === 'C' || kind === 'B' || kind === 'H') return;
    const b = bands[bi = (bi + 1) % bands.length], p = b.m.geometry.attributes.position; b.t = 0; b.dur = t; b.col.set(color); b.m.visible = true; b.m.position.set(pos.x, pos.y + y, pos.z); b.m.rotation.set(0, face, 0);
    for (let i = 0; i <= N; i++) { // k: 0 where the blow began, 1 where it ends
      const k = i / N; let ax, ay, az, bx, by, bz;
      if (kind === 'T') { const z = 0.35 + k * (reach - 0.2), w = 0.1 * Math.sin(k * 2.9 + 0.2); ax = -w; bx = w; ay = by = 0; az = bz = z; if (i === N) ax = bx = 0; }
      else if (kind === 'O') { const a = lerp(2.0, -0.5, k), r0 = reach * 0.5, r1 = reach * 0.98; ax = -0.05; bx = 0.05; ay = Math.sin(a) * r0 * 0.75; by = Math.sin(a) * r1 * 0.75; az = Math.cos(a) * r0; bz = Math.cos(a) * r1; }
      else { const half = turn || kind === 'S' ? Math.PI : 1.15, a = (kind === 'L' ? 1 : -1) * lerp(half, -half, k), r0 = reach * 0.52, r1 = reach * 0.98, h = (kind === 'L' ? 1 : -1) * lerp(-0.16, 0.16, k); ax = Math.sin(a) * r0; bx = Math.sin(a) * r1; az = Math.cos(a) * r0; bz = Math.cos(a) * r1; ay = h * 0.6; by = h; }
      p.setXYZ(i * 2, ax, ay, az); p.setXYZ(i * 2 + 1, bx, by, bz);
    }
    p.needsUpdate = true;
  }

  // shots: an arrow, a knife, a feather, a pot of fire. A straight one is asked once, as it's loosed, how far it can fly.
  const box = new THREE.BoxGeometry(1, 1, 1), ball = new THREE.SphereGeometry(1, 6, 4), lam = (c) => new THREE.MeshLambertMaterial({ color: c, flatShading: true });
  const LOOK = { arrow: [box, lam(0xc8a868), 0.05, 0.05, 0.8], firearrow: [box, new THREE.MeshBasicMaterial({ color: 0xff9a3a }), 0.09, 0.09, 0.7], knife: [box, lam(0xcfd3d6), 0.07, 0.03, 0.4], feather: [box, lam(0x2452a0), 0.16, 0.02, 0.55], spit: [ball, lam(0x8ac02a), 0.17, 0.17, 0.17], mud: [ball, lam(0x6a5238), 0.24, 0.24, 0.24], pot: [ball, lam(0x5a3a2a), 0.22, 0.22, 0.22], stick: [box, lam(0xe8dcc0), 0.1, 0.1, 1.5], acorn: [ball, lam(0xb8782c), 0.1, 0.12, 0.1] };
  const shots = Array.from({ length: 20 }, () => { const m = new THREE.Mesh(box, LOOK.arrow[1]); m.visible = false; layer.add(m); return { on: false, m, p: V(), v: V() }; });
  const ray = V();
  /**
   * Something thrown. { kind, pos, vel | to (and lob: an arc), dmg, aoe, burn, red, demand, foe (whose it is), side:
   * 'page' if it's hers (it hits beasts), poise heavy knock, onHit(foe, what), onLand(pos), onEnd(pos) (however it ended), life, g }.
   */
  function shot(d) {
    const o = shots.find((q) => !q.on) || shots[0], L = LOOK[d.kind] || LOOK.acorn;
    o.on = true; o.d = d; o.p.copy(d.pos); o.t = 0; o.life = d.life || 3; o.g = d.g ?? (d.lob ? 15 : 0); o.floor = -99; o.m.geometry = L[0]; o.m.material = L[1]; o.m.scale.set(L[2], L[3], L[4]); o.m.visible = true;
    if (d.vel) o.v.copy(d.vel); else { const L_ = Math.hypot(d.to.x - d.pos.x, d.to.z - d.pos.z), T = clamp(L_ / 9.5, 0.5, 1.3); o.v.set((d.to.x - d.pos.x) / T, (d.to.y - d.pos.y + 0.5 * o.g * T * T) / T, (d.to.z - d.pos.z) / T); o.floor = d.to.y; }
    if (!o.g) { const sp = o.v.length() || 1; v2.copy(o.p).addScaledVector(o.v, Math.min(o.life, 26 / sp)); o.life = Math.min(o.life, (X.clearTo(o.p, v2) / sp) + 0.02); o.stop = o.life < (d.life || 3) - 0.05; }
    return o;
  }
  function lying(o, dt) {
    o.t += dt; o.v.y -= 14 * dt; const y = (X.floorBelow(o.p.x, o.p.y + 0.5, o.p.z, 3)?.point.y ?? P.pos.y) + 0.05, down = o.p.y + o.v.y * dt <= y; if (down) { o.p.y = y; o.v.set(0, 0, 0); } else o.p.addScaledVector(o.v, dt);
    o.m.position.copy(o.p); if (down) o.m.rotation.set(0, o.d.turn, 0); else { o.m.rotation.set(o.t * 11, o.d.turn, 0); } if (o.t > o.life) { o.on = false; o.m.visible = false; }
  }
  function shotStep(dt) {
    for (const o of shots) {
      if (!o.on) continue; const d = o.d; if (d.lies) { lying(o, dt); continue; } o.t += dt; o.v.y -= o.g * dt; o.p.addScaledVector(o.v, dt); o.m.position.copy(o.p); ray.copy(o.p).add(o.v); o.m.lookAt(ray);
      if ((d.kind === 'firearrow' || d.kind === 'pot') && Math.random() < dt * 40) burst(o.p, 1, Math.random() < 0.5 ? 0xff8a2a : 0x8a8a8a, { speed: 0.6, size: 0.1, g: -2, life: 0.4 });
      let gone = o.t > o.life;
      if (d.side === 'page') { for (const f of foes) { if (!f.alive || Math.hypot(o.p.x - f.pos.x, o.p.z - f.pos.z) > f.r + 0.28 || o.p.y < f.pos.y - 0.2 || o.p.y > f.pos.y + f.tall + 0.25) continue; v1.copy(o.p).addScaledVector(o.v, -0.1); const r = d.dmg ? strike(f, d.dmg, { poise: d.poise, heavy: d.heavy, knock: d.knock, from: v1.clone(), by: d.by, stun: d.stun, far: true }) : 'none'; stick(f, d.kind, o.p, o.v); d.onHit?.(f, r); gone = true; break; } }
      else if (d.dmg && !d.lob && P.mode === 'walk' && Math.abs(o.p.x - P.pos.x) < 0.5 && Math.abs(o.p.z - P.pos.z) < 0.5 && o.p.y > P.pos.y - 0.1 && o.p.y < P.pos.y + 1.4) {
        v1.copy(o.p).addScaledVector(o.v, -0.1); const r = hurt(d.dmg, v1, { red: d.red, demand: d.demand, foe: d.foe, blow: d.blow || d, knock: d.knock || 2.2, shot: () => back(o) });
        if (r === 'parried') continue; if (r !== 'dodged' && r !== 'none') gone = true;
      }
      if (o.g && o.v.y < 0 && o.p.y < P.pos.y + 6) { if (o.p.y <= (o.floor > -90 ? o.floor + 0.05 : X.lib.height(o.p.x, o.p.z))) { gone = true; o.p.y = Math.max(o.p.y, o.floor > -90 ? o.floor : o.p.y); fall(o); } }
      if (gone) { if (!o.g && o.t >= o.life && o.stop) burst(o.p, 4, 0xc8b898, { speed: 1.6, size: 0.05, life: 0.3 }); o.on = false; o.m.visible = false; d.onEnd?.(o.p); }
    }
  }
  // An arrow that has gone home in a captain, or a clod, stays on him a while and goes about with him: most of them are her
  // friends', and she had her eyes on something else when they landed. All of it one draw, of boxes; none when there are none.
  const PINS = { arrow: [9, [0, 0, -0.22, 0.05, 0.05, 0.62, 0xb8925a], [0, 0, -0.48, 0.2, 0.025, 0.17, 0xf0e8d8], [0, 0, -0.48, 0.025, 0.2, 0.17, 0xd8402a]], mud: [6, [0, 0, 0, 0.4, 0.34, 0.16, 0x8a6a42], [0.09, -0.14, 0, 0.22, 0.28, 0.2, 0x6e5436], [-0.13, 0.1, 0, 0.17, 0.17, 0.22, 0x9a7a4c]] };
  const pins = [], pinned = new THREE.InstancedMesh(box, new THREE.MeshLambertMaterial({ color: 0xffffff, flatShading: true }), 24), pm = new THREE.Matrix4(), pn = new THREE.Matrix4(), pq = new THREE.Quaternion(), pc = new THREE.Color(), pr = new THREE.Raycaster(); pinned.count = 0; pinned.visible = false; pinned.frustumCulled = false; layer.add(pinned);
  function stick(f, kind, p, v) {
    const [t, ...parts] = PINS[kind] || [], j = f.rig?.j, J = j?.chest || j?.body, size = f.sz; if (!f.boss || !J || !t || f.unseen) return; if (pins.length > 7) pins.shift();
    f.rig.root.updateMatrixWorld(true); const c = V().setFromMatrixPosition(J.matrixWorld), way = V().copy(v).normalize(), off = V().copy(p).sub(c); off.addScaledVector(way, -off.dot(way)); if (off.length() > size * 0.11) off.setLength(size * 0.11); c.add(off).addScaledVector(way, -1.5);
    pr.set(c, way); pr.far = 3; const on = pr.intersectObject(f.rig.root, true).find((q) => q.object.visible && !q.object.isInstancedMesh); c.addScaledVector(way, on ? on.distance : 1.5 - 0.15 * size); // where it meets the outside of him
    pm.lookAt(way, V(), V(0, 1, 0)).setPosition(c); pins.push({ f, J, t, parts, at: pn.copy(J.matrixWorld).invert().multiply(pm).clone() });
  }
  function pinStep(dt) {
    let n = 0; for (let i = pins.length - 1; i >= 0; i--) if ((pins[i].t -= dt) < 0 || !foes.includes(pins[i].f)) pins.splice(i, 1);
    for (const q of pins) { const k = Math.min(1, q.t * 3), W = pn.multiplyMatrices(q.J.matrixWorld, q.at); for (const [x, y, z, a, b, c, hex] of q.parts) { pinned.setMatrixAt(n, pm.compose(v1.set(x, y, z), pq.identity(), v2.set(a * k, b * k, c * k)).premultiply(W)); pinned.setColorAt(n++, pc.setHex(hex)); } }
    pinned.count = n; pinned.visible = n > 0; if (n) pinned.instanceMatrix.needsUpdate = pinned.instanceColor.needsUpdate = true;
  }
  /** Turned by somebeast who has never struck anybeast: it doesn't go home, it drops at her feet, and lies there a little. */
  function drops(o) { const a = P.face; o.v.set(Math.sin(a) * 1.3, 2.2, Math.cos(a) * 1.3); o.t = 0; o.life = 7; o.d = { kind: o.d.kind, side: 'none', lies: true, turn: a + 1 + Math.random() }; }
  function back(o) {
    if (X.sys.gentle?.clean) return drops(o); // parried: back to whoever sent it
    const f = o.d.foe; if (!f?.alive) { o.v.multiplyScalar(-1); o.life = o.t + 1; o.d = { ...o.d, side: 'page', by: 'parry', dmg: 10 }; return; }
    const sp = o.v.length() * 1.15; o.v.set(f.pos.x - o.p.x, f.pos.y + f.tall * 0.55 - o.p.y, f.pos.z - o.p.z).setLength(sp); o.t = 0; o.life = 2; o.g = 0; o.stop = false; o.d = { ...o.d, side: 'page', by: 'parry', dmg: 20, poise: 99, stun: 1.2, lob: false };
  }
  function fall(o) {
    const d = o.d, R = d.aoe || 0; d.onLand?.(o.p);
    if (R) { burst(o.p, 14, 0xff8a2a, { speed: 4, size: 0.11, life: 0.5 }); halo(v1.copy(o.p).setY(o.p.y + 0.1), 0xffa040, R, 0.25, true); if (d.side !== 'page' && Math.hypot(P.pos.x - o.p.x, P.pos.z - o.p.z) < R + 0.28 && Math.abs(P.pos.y - o.p.y) < 1.3) hurt(d.dmg, o.p, { over: true, knock: 4, red: d.red, demand: d.demand, foe: d.foe, blow: d.blow || d }); else if (d.side !== 'page' && Math.hypot(P.pos.x - o.p.x, P.pos.z - o.p.z) < R + 2) d.foe?.lobbed?.(d.blow || d); }
    else { burst(o.p, 6, d.kind === 'mud' ? 0x6a5238 : DUST, { speed: 2.4, size: 0.08, life: 0.35 }); if (d.side !== 'page' && d.dmg && Math.hypot(P.pos.x - o.p.x, P.pos.z - o.p.z) < 0.95) hurt(d.dmg, o.p, { over: true, red: d.red, demand: d.demand, foe: d.foe, blow: d.blow || d }); }
    if (d.burn) fire(o.p, R * 0.95 || 1, d.burn, d.foe);
  }

  // burning ground
  const patchGeo = new THREE.CircleGeometry(1, 12); patchGeo.rotateX(-Math.PI / 2); const tongueGeo = new THREE.ConeGeometry(0.16, 0.6, 4); tongueGeo.translate(0, 0.3, 0);
  const fires = Array.from({ length: 8 }, () => { const g = new THREE.Group(), m = new THREE.Mesh(patchGeo, basic({ color: 0xc83808, opacity: 0.55, polygonOffset: true, polygonOffsetFactor: -2 })); g.add(m); const ts = [0xff8a2a, 0xffc04a, 0xff5a1a, 0xffa030, 0xff7020].map((c, i) => { const q = new THREE.Mesh(tongueGeo, new THREE.MeshBasicMaterial({ color: c })); const a = i * 2.5, r = i ? 0.55 : 0; q.position.set(Math.sin(a) * r, 0, Math.cos(a) * r); g.add(q); return q; }); g.visible = false; layer.add(g); return { on: false, g, m, ts, pos: V() }; });
  function fire(pos, r, dur, foe = null) { const o = fires.find((q) => !q.on) || fires[0]; o.on = true; o.pos.copy(pos); o.r = r; o.t = 0; o.dur = dur; o.tick = 0.25; o.foe = foe; o.g.position.set(pos.x, pos.y + 0.05, pos.z); o.g.visible = true; return o; }
  function fireStep(dt) {
    for (const o of fires) {
      if (!o.on) continue; o.t += dt; o.tick -= dt; const k = Math.min(1, o.t * 5, (o.dur - o.t) * 2.5); if (o.t >= o.dur) { o.on = false; o.g.visible = false; continue; }
      o.m.scale.setScalar(o.r * k); o.ts.forEach((q, i) => { q.position.set(Math.sin(i * 2.5) * (i ? 0.6 : 0) * o.r, 0, Math.cos(i * 2.5) * (i ? 0.6 : 0) * o.r); const h = k * (0.8 + 0.35 * Math.sin(X.time * (13 + i * 2) + i)) * (0.8 + o.r * 0.5); q.scale.set(1 + o.r * 0.3, h * 1.3, 1 + o.r * 0.3); });
      if (Math.random() < dt * 9) burst(v1.set(o.pos.x + (Math.random() - 0.5) * o.r, o.pos.y + 0.3, o.pos.z + (Math.random() - 0.5) * o.r), 1, 0xffa040, { speed: 0.5, size: 0.06, g: -3, life: 0.6 });
      if (o.tick <= 0 && Math.hypot(P.pos.x - o.pos.x, P.pos.z - o.pos.z) < o.r + 0.15 && Math.abs(P.pos.y - o.pos.y) < 0.9) { o.tick = 0.5; hurt(7, o.pos, { dot: true, red: true, demand: DEMAND.fire, foe: o.foe }); }
    }
  }

  // a pot knocked off a head: up, over, and away along the ground
  const potGeo = new THREE.CylinderGeometry(0.22, 0.25, 0.26, 7, 1, true), potMat = new THREE.MeshLambertMaterial({ color: 0xb0883c, flatShading: true, side: THREE.DoubleSide });
  const pots = Array.from({ length: 3 }, () => { const m = new THREE.Mesh(potGeo, potMat); m.visible = false; layer.add(m); return { m, v: V(), t: 99, y: 0 }; }); let pi = 0;
  function toss(pos, tall, a, size) { const o = pots[pi = (pi + 1) % pots.length]; o.m.visible = true; o.m.scale.setScalar(size); o.m.position.set(pos.x, pos.y + tall, pos.z); o.v.set(Math.sin(a) * 2.6 + (Math.random() - 0.5), 5.2, Math.cos(a) * 2.6 + (Math.random() - 0.5)); o.y = pos.y; o.t = 0; X.bus.emit('helm', {}); }

  // a shadow under each beast (the ring round the one she's watching and the bars over the hurt ones are ui.js's)
  const shade = new THREE.InstancedMesh(patchGeo, new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: 0.34, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), 24); shade.frustumCulled = false; shade.count = 0; shade.renderOrder = 1; layer.add(shade);
  const q4 = new THREE.Quaternion(), flat4 = new THREE.Quaternion(), s3 = V();
  /** Something out of the picture that she's to know of: just inside the edge of it, on that side. */
  function rimmed(o) {
    v1.copy(o.rim).sub(camera.position).applyQuaternion(qi.copy(q4).invert()); const h = Math.tan((camera.fov * Math.PI) / 360), w = h * camera.aspect, q = Math.max(Math.abs(v1.x) / w, Math.abs(v1.y) / h) || 1e-3;
    if (v1.z < 0 && q < -v1.z) { o.m.position.copy(o.rim); return; }
    v1.set((v1.x / q) * 0.9, (v1.y / q) * 0.9, -1).applyQuaternion(q4).add(camera.position); o.m.position.copy(v1); o.m.scale.setScalar(0.13 * (0.6 + 0.6 * Math.sqrt(o.t / o.dur)));
  }
  const qi = new THREE.Quaternion(), UPS = V(0, 1, 0);
  function draw() {
    let k = 0; q4.copy(camera.quaternion);
    for (const f of foes) {
      const over = f.alt > 0.6 && f.mv?.m.t === 'dive'; if (!f.rig.root.visible && !over) continue;
      if (k < 24 && over) { const r = f.rig.wide * f.sz * (1.6 - Math.min(0.5, f.alt * 0.1)); shade.setMatrixAt(k++, m4.compose(v1.set(f.pos.x, f.ground + 0.05, f.pos.z), qi.setFromAxisAngle(UPS, f.face), s3.set(r * 1.7, 1, r * 0.62))); continue; } // coming over: the whole spread of its wings goes across the grass ahead of it
      if (k < 24) { const r = f.rig.wide * f.sz * Math.max(0.45, 1 - f.alt * 0.16); shade.setMatrixAt(k++, m4.compose(v1.set(f.pos.x, f.ground + 0.04, f.pos.z), flat4, s3.set(r, 1, r))); }
    }
    shade.count = k; if (k) shade.instanceMatrix.needsUpdate = true;
    for (const o of flashes) if (o.m.visible) { o.m.quaternion.copy(q4).multiply(v4.setFromAxisAngle(zed, o.spin)); if (o.rim) rimmed(o); }
    for (const o of halos) if (o.m.visible) { if (o.flat) o.m.rotation.set(-Math.PI / 2, 0, 0); else o.m.quaternion.copy(q4); }
  }
  const v4 = new THREE.Quaternion(), zed = V(0, 0, 1);

  function update(dt) {
    bitStep(dt); puffStep(dt); shotStep(dt); pinStep(dt); fireStep(dt);
    for (const o of rings) if (o.on) { o.t += dt; const k = clamp(o.t / o.dur); if (k >= 1 && !o.hold) { o.end(); continue; } o.edge.material.opacity = 0.55 + 0.4 * k; o.fill.material.opacity = 0.16 + 0.26 * k; const z = o.r * k; o.fill.scale.set(Math.max(0.01, z), k, Math.max(0.01, z)); }
    for (const o of flashes) if (o.m.visible) { o.t += dt; const k = o.t / o.dur; if (k >= 1) { o.m.visible = false; continue; } o.m.scale.setScalar(o.size * (0.45 + 0.75 * Math.sqrt(k))); o.m.material.opacity = 1 - k * k; }
    for (const o of halos) if (o.m.visible) { o.t += dt; const k = o.t / o.dur; if (k >= 1) { o.m.visible = false; continue; } o.m.scale.setScalar(o.size * (0.25 + 0.85 * Math.sqrt(k))); o.m.material.opacity = 0.9 * (1 - k); }
    for (const b of bands) if (b.m.visible) { b.t += dt; const k = b.t / b.dur; if (k >= 1) { b.m.visible = false; continue; } const c = b.m.geometry.attributes.color, head = Math.min(1, k * 1.9), fade = 1 - clamp((k - 0.5) * 2); for (let i = 0; i <= N; i++) { const u = i / N, w = u > head ? 0 : Math.max(0, 1 - (head - u) * 1.5) * fade * 0.85; c.setXYZ(i * 2, b.col.r * w * 0.25, b.col.g * w * 0.25, b.col.b * w * 0.25); c.setXYZ(i * 2 + 1, b.col.r * w, b.col.g * w, b.col.b * w); } c.needsUpdate = true; }
    for (const o of pots) if (o.m.visible) { o.t += dt; o.v.y -= 16 * dt; o.m.position.addScaledVector(o.v, dt); if (o.m.position.y < o.y + 0.14) { o.m.position.y = o.y + 0.14; if (o.v.y < -1) { o.v.y *= -0.42; o.v.x *= 0.6; o.v.z *= 0.6; } else { o.v.multiplyScalar(Math.exp(-3 * dt)); o.v.y = 0; } } o.m.rotation.x += o.v.z * dt * 3.2; o.m.rotation.z -= o.v.x * dt * 3.2; if (o.t > 14) o.m.visible = false; }
  }
  function clearAll(whose) { if (!whose) for (const o of rings) o.end(); for (const o of shots) if (!whose || o.on && o.d.foe === whose) { o.on = false; o.m.visible = false; } for (const o of fires) if (!whose || o.foe === whose) { o.on = false; o.g.visible = false; } } // everything, or everything of one beast's
  return { burst, ring, flash, glint, halo, swoosh, shot, shots, fire, toss, update, draw, clear: clearAll, layer };
}
