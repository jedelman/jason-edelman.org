// Company: a beast from the Library who has said it'll walk out with her (design, "Companions"; Jason: "One at a time until
// you meet the hares"). It walks beside her, it does its one thing in a fight, it says a little, and if it's beaten down it
// goes home hurt until she next rests.
//
// - Who may be asked is the world's: a beast that follows her (custom/allegiance followStrength, custom/sparing turn), one
//   that has left Tally and eats at Tamsin's table, and Wick. A beast the world says follows her falls in beside her by
//   itself the first time. The world has no word yet for walking out and going home (custom/following, asked for), so who's
//   along and who's hurt are kept in the body's save: body.flag('company'), body.flag('company/hurt').
// - What it does is one demand each (KINDS), and never all of it: she can do without, and a beaten foe is still hers. The
//   hedgehog gets between her and an arrow. The vole shoots a bird that's coming down on her. The mole goes under and comes up
//   where an armoured beast isn't looking. The hare boxes whatever has got behind her. The dormouse has a light.
// - Nothing pushes her: it has no body as far as she's concerned, and it steps out of her way. Where she goes by rope, boat,
//   vault or jackdaw it comes after, and climbs up where she came out.
//
// - While the Library's under siege story.js has the first four of them at its gates, and while a scene plays it has them all:
//   they aren't drawn twice.
//
// X.sys.companions: who() [ids walking with her] · where(id) its place, if it's to be seen · beside(id) { pos, life, ... } · name(id) about(id) · can(id) join(id) stay(id).
// Says: company { id, on, hurt } · caught { foe, by } when it takes an arrow meant for her · loose { by } · witness { id, foe, place, lacked } when it sees her fall.
import { makeBeast } from './foes.js';

const PAGE = 'player/page', LIBRARY = 'place/library', TALLY = 'pole/tally', WICK = 'npc/wick', FOLK = ['hedge', 'carr', 'hares', 'sleepers', 'delvers'].map((f) => `folk/${f}`);
const WORDS = {
  ask: 'Ask {who} to walk with you',   // new
  talk: 'Talk to {who}',               // new
  on: 'Walk on together',              // new
  home: 'Go home, for now',            // new
  homeSmall: 'There’s a place at the table.', // new
  back: '{Who} has come back to you.', // new
  hurt: 'Not today. When you’ve rested, I’ll have rested.', // new
  saw: 'I saw how it went. I’ll tell them at the table.', // new
};
// The peoples' colours (design, "The peoples"): the Hedge folk green, the Carr folk blue, the Delvers red, the hares chalk, the Sleepers amber.
const CLOTH = { hedge: 0x3f8f3a, carr: 0x2a6ac8, delvers: 0xb03a24, hares: 0xf4f4ee, sleepers: 0xc87a20 };
const BY_KIN = { hedge: 'hedgehog', carr: 'vole', delvers: 'mole', hares: 'hare', sleepers: 'dormouse' };
const KINDS = {
  hedgehog: { name: 'the hedgehog', life: 100, wear: { size: 1.18 }, does: 'It takes arrows on its back.', // design
    lines: { with: ['I go in front. That’s all I ask.'], back: ['Mended. Mostly.'], home: ['I’ll mind the door, then.'], hurt: ['I’m full of arrows. I’ll see you at the table.'], act: ['Behind me.', 'Let them. I’ve a back for it.'],
      idle: ['They had me shove for my supper. I’d sooner stand still.', 'Count my spines if you like. Nobeast has.', 'You walk quiet, for somebeast who wins.'] } },
  vole: { name: 'the vole', life: 75, wear: { off: 'bow', held: 'arrow' }, does: 'It shoots birds.', // design
    lines: { with: ['I’ll watch the sky. You watch the rest.'], back: ['Here. New string and all.'], home: ['I’ll keep my string dry.'], hurt: ['That’s my string gone, and my shoulder. You go on.'], act: ['Above you!', 'It’s coming down!'],
      idle: ['It’s quiet. I never trust that till I’ve looked up.', 'You can hear a wing before you see it. Listen for it.', 'I row better than I shoot. I shoot well enough.'] } },
  mole: { name: 'the mole', life: 95, wear: { size: 1.08, held: 'mattock' }, does: 'It breaks armour, from underneath.', // design, after "breaks armour"
    lines: { with: ['Right.'], back: ['Slept. Better.'], home: ['Right. Home.'], hurt: ['Enough. Going home.'], act: ['Mine.', 'Going under.'], idle: ['Good ground, this.', 'Pots are for cooking in.', 'Dig first. Talk after.'] } },
  hare: { name: 'the hare', life: 80, wear: { sash: 0x2a7ac8 }, does: 'It minds your back when there are too many.', // design, after "crowds: a companion"
    lines: { with: ['I’ll take your back. I’m quicker.'], back: ['Here I am. Did I miss any?'], home: ['I’ll run on ahead and say you’re coming.'], hurt: ['My ears are ringing. I’ll run home while I can.'], act: ['Behind you!', 'I have this one.'],
      idle: ['There’s always one goes round the back. I used to be it.', 'We could run. I’m not saying we should.', 'I put my pot down. I don’t miss it.'] } },
  dormouse: { name: 'the dormouse', life: 65, wear: { held: 'glowworm' }, does: 'It has a glow-worm, for the dark.', // design
    lines: { with: ['I’ll bring the light. Wake me if I stop.'], back: ['Is it spring? No? Well, I’m up now.'], home: ['Good. Sleep.'], hurt: ['I think I’ll lie down. At home.'], act: ['Mind your feet. Here.'], idle: ['The glow-worm isn’t tired. I don’t know how it does it.', 'It’s warmer going down than coming up.', 'I’m awake. I was resting my eyes.'] } },
  captain: { name: '', life: 170, wear: {}, does: 'One heavy blow, on the beast you’re watching.', // new
    lines: { with: ['I’ll come. I know how they fight.'], back: ['I’m here.'], home: ['Then I’ll sit down.'], hurt: ['That’ll do me. I’ll be at the table.'], act: ['Stand clear.'], idle: ['It’s a longer walk on this side of it.'] } },
};
const WICKS = { with: ['I’ll come. That trap has waited before.'], home: ['Back to the trap.'], idle: ['I row better than I shoot. I shoot well enough.', 'It’s quiet. I never trust that till I’ve looked up.', 'I keep looking for the oars.'] };

export default function make(X) {
  const { THREE, scene, camera, G, P, C, lib, body, bus, ui } = X;
  const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), TAU = Math.PI * 2;
  const diff = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a)), turnTo = (a, b, k) => a + diff(a, b) * Math.min(1, k), flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), pick = (l) => l[Math.floor(Math.random() * l.length)];
  const cap = (s) => s[0].toUpperCase() + s.slice(1), words = (t, who, it) => t.replace('{who}', who).replace('{Who}', cap(who)).replace('{it}', it);
  const all = new Map();                 // every beast she could ask, by id
  let along = [], slots = 1, over = false, hello = null, quiet = 12, light = null, sat = 0, next = null, gate = [], owed = false;
  const a_ = V(), b_ = V(), c_ = V(), way = V(), NOWHERE = V(0, -99, 0), DUST = 0xc8b48a, EARTH = 0x5a4632;
  const combat = () => X.sys.combat, foes = () => combat()?.foes || [];

  // ------------------------------------------------ who they are
  const kin = (id) => (G.one(id, 'kin') || '').split('/').pop();
  function kindOf(id) {
    if (id === WICK) return 'vole'; if (id.startsWith('captain/')) return 'captain';
    const m = G.one(id, 'motive');
    return m === 'motive/dominance' ? 'hedgehog' : BY_KIN[kin(id)] || 'hedgehog'; // whoever used to do the shoving still wants to be in front
  }
  function meet(id) {
    let b = all.get(id); if (b) return b;
    const kind = kindOf(id), K = KINDS[kind], cpt = (kind === 'captain' && X.sys.captains?.all?.get(id.slice(8))) || null; if (kind === 'captain' && !cpt) return null;
    b = { id, kind, K, cpt, name: id === WICK ? 'Wick' : cpt ? cpt.name : (id.startsWith('member/') && X.crews.beast?.(id)?.by) || K.name, lines: id === WICK ? { ...K.lines, ...WICKS } : K.lines, rig: null, pos: V(), vel: V(), r: 0.3, seg: 0.5, ground: 0, face: 0, side: 1, life: K.life, max: K.life, mode: 'table',
      ci: 0, okT: 0, ok: true, okSide: true, stuck: 0, seesT: 0, clear: true, lost: 0, jam: 0, met: 0, was: 0, gotT: 0, gap: 0, got: V(), dodge: 0, back: 0, still: 0, t: 0, cd: 0.8, fend: 0, hop: 0, grace: 0, stun: 0, flash: 0, away: 0, rise: 0, mv: null, hitBy: null, hitI: 0, stuckIn: 0, under: 0, turns: { idle: body.flag(`company/idle/${id}`) || 0, act: 0 }, said: -99,
      s: { speed: 0, run: 0, act: null, look: undefined, alt: 0, armed: true, jolt: 0 }, act: { a: null, st: undefined, k: 0, back: false } };
    all.set(id, b); return b;
  }
  function body3(b) { // its body, made the first time it's looked at
    if (b.rig) return b.rig;
    const n = [...b.id].reduce((s, c) => (s * 31 + c.charCodeAt(0)) >>> 0, 7);
    if (b.cpt) { const d = b.cpt.m.def; b.rig = d.rig(X, d); b.rig.resize?.(Math.min(d.size || 1.4, 1.5)); b.blow = d.moves.find((m) => m.t === 'melee') || null; b.r = 0.42; }
    else {
      const own = b.id.startsWith('member/') && X.crews.beast?.(b.id); // the face she got to know in its crew
      const wear = b.id === WICK ? { size: 1.02, cloth: 0x2f64b0, straw: true, scarf: 0xe8e0c8 } /* people.js, CAST */ : { cloth: CLOTH[kin(b.id)], ...(b.kind === 'hedgehog' ? { scarf: 0xe8dcc0 } : n % 2 ? { scarf: 0xe8dcc0 } : { band: 0xe8dcc0 }) };
      b.rig = own ? own.make({ ...b.K.wear, size: undefined }) : makeBeast(b.kind, { ...b.K.wear, ...wear, size: (b.K.wear.size || 1) * (wear.size || 1) });
    }
    if (b.kind === 'hedgehog') { // arrows it has taken, standing in its spines until it's rested
      const q = new THREE.InstancedMesh(shaft, shaftMat, 7), m = new THREE.Matrix4(), e = new THREE.Euler(), r = new THREE.Quaternion();
      for (let i = 0; i < 7; i++) q.setMatrixAt(i, m.compose(a_.set(((i * 0.37) % 0.4) - 0.2, 0.12 + ((i * 0.23) % 0.3), -0.3), r.setFromEuler(e.set(0.35 - ((i * 0.31) % 0.8), ((i * 0.53) % 0.9) - 0.45, 0)), b_.setScalar(1)));
      q.count = 0; q.frustumCulled = false; b.rig.j.chest.add(q); b.shafts = q;
    }
    b.rig.root.visible = false; scene.add(b.rig.root); return b.rig;
  }
  const shaft = new THREE.BoxGeometry(0.035, 0.035, 0.5); shaft.translate(0, 0, -0.25); const shaftMat = new THREE.MeshLambertMaterial({ color: 0xd8b878, flatShading: true });

  /** What it says, over its own head while nothing stops (murmur.js), and not twice running. */
  function say(b, k, t = 3) { const l = b.lines[k]; if (!l) return; const it = b.turns[k] !== undefined ? l[b.turns[k]++ % l.length] : pick(l); speak(b, it, t); }
  function speak(b, it) { if (ui.looking && !combat()?.inFight) return; X.murmur?.({ id: `company/${b.id}/${it}`, who: b.id, text: it, r: 16, rank: 2, through: true, over: true, up: 1.3 * (b.K?.wear?.size || 1.1) }); b.said = X.time; quiet = 25 + Math.random() * 25; }
  const hurts = () => body.flag('company/hurt') || {};
  const hurt = (id, on) => { const h = { ...hurts() }; if (on) h[id] = 1; else delete h[id]; body.flag('company/hurt', h); };

  function sync() {
    const lent = all.get(WICK), rung = G.one('mercy/bell', 'state') === 'rung';
    over = rung && FOLK.some((f) => G.at(f) === LIBRARY); // supper: they're all sitting down to it
    slots = G.one('folk/hares', 'state') === 'met' ? 2 : 1; const siege = G.one('mercy/bell', 'state') === 'cast' && G.one('captain/tally', 'beaten') !== 'status/yes';
    const can = new Set(); if (!over) can.add(WICK);
    for (const [k, v] of G.w.facts) {
      const i = k.indexOf('\u0000'), id = k.slice(0, i), p = k.slice(i + 1), beast = id.startsWith('member/'), at = G.at(id);
      if (p === 'follows' && v.some((x) => x.node === PAGE) && (beast || id.startsWith('captain/')) && (!at || at === LIBRARY)) can.add(id);
      else if (p === 'at' && beast && at === LIBRARY && G.one(id, 'leans') !== TALLY) can.add(id);
    }
    gate = siege ? [...can].filter((id) => G.at(id) === LIBRARY && G.one(id, 'leans') === 'pole/common').sort().slice(0, 4) : []; // with the Library under siege, those four are at its gates, and story.js has them there
    for (const id of can) if (!meet(id)) can.delete(id);
    for (const [id, b] of all) if (!can.has(id)) { b.mode = 'gone'; if (b.rig) b.rig.root.visible = false; }
    along = over ? [] : (body.flag('company') || []).filter((id) => can.has(id)).slice(0, slots); if (over) for (const b of all.values()) if (b.mode !== 'gone') b.mode = 'table';
    for (const id of can) { const b = all.get(id); if (b.mode === 'gone') b.mode = 'table'; if (along.includes(id) && !hurts()[id] && b.mode === 'table') arrive(b); }
    // a beast the world says follows her has fallen in beside her, if there's room
    if (!over) for (const id of can) if (along.length < slots && id.startsWith('member/') && G.one(id, 'follows') === PAGE && !body.flag(`company/knows/${id}`)) join(id, true);
    all.forEach((b, id) => { b.able = can.has(id); }); wickHome();
  }
  function wickHome() { const b = all.get(WICK), out = b && b.able && b.mode !== 'table'; if (out && !b.lent) { const l = X.sys.people?.lend?.(WICK); if (l) { b.lent = l; l.rig.root.visible = false; } } else if (!out && b?.lent) { b.lent = null; if (X.crews.asleep) owed = true; else X.sys.people?.giveBack?.(WICK); } }

  function join(id, itself = false) {
    const b = all.get(id) || meet(id); if (!b || hurts()[id]) return false;
    along = along.filter((x) => x !== id); while (along.length >= slots) { const o = all.get(along[0]); stay(along[0]); if (o) say(o, 'home', 2.4); }
    along = [...along, id]; body.flag('company', along); body.flag(`company/knows/${id}`, 1);
    const from = itself && fell.get(id); if (from) { body3(b); put(b, from, 0); b.mode = 'with'; } else arrive(b, itself); // it gets up from where it was sitting, if it was
    if (itself) hello = { b, t: 30 }; // once it has come up beside her, and whoever went down has been seen to
    wickHome(); bus.emit('company', { id, on: true }); return true;
  }
  function stay(id) {
    along = along.filter((x) => x !== id); body.flag('company', along); const b = all.get(id); if (!b) return;
    if (G.at() === LIBRARY) { b.mode = 'table'; } else { b.mode = 'home'; b.t = 0; } b.mv = null; wickHome(); bus.emit('company', { id, on: false });
  }
  const fell = new Map(); // where a beast was standing when it threw in with her
  bus.on('fired', ({ f }) => { if (f.transition === 'followStrength') { const q = X.crews.beasts.get(f.params.member); if (q) fell.set(f.params.member, q.pos.clone()); } });

  // ------------------------------------------------ getting about
  // Where she's been, for it to come after her by: a stair or a bridge she has walked, it can walk.
  const N = 40, crumbs = Array.from({ length: N }, () => V()); let cn = 0, airy = false, landed = 0; const came = V();
  const crumb = (i) => crumbs[((i % N) + N) % N];
  function trail(dt) {
    if (P.mode !== 'walk') { airy = true; return; }
    if (!P.grounded) return;
    if (airy) { airy = false; landed = 0; came.copy(P.pos); cn++; crumb(cn).copy(P.pos); for (const id of along) { const b = all.get(id); if (b?.mode === 'with' && (flat(b.pos, P.pos) > 5 || Math.abs(b.pos.y - P.pos.y) > 1.5)) { b.mode = 'after'; b.t = 0; } } }
    landed += dt; const d = crumb(cn).distanceToSquared(P.pos); if (d > 0.42) { cn++; if (d > 16) for (const c of crumbs) c.copy(P.pos); else crumb(cn).copy(P.pos); } // (put somewhere else outright: there's no trail to it)
  }
  function floorAt(x, y, z) { const h = X.floorBelow(x, y + 1.1, z, 2.6); if (!h || Math.abs(h.face.normal.y) < 0.6) return null; const w = lib.waterAt(x, z, h.point.y); return w !== null && w !== undefined && w - h.point.y > 0.72 ? null : h.point.y; } // as deep as she'll go herself, or it's left on the bank
  const seen = (p) => { a_.set(p.x, p.y + 0.6, p.z).project(camera); return a_.z < 1 && Math.abs(a_.x) < 1.05 && Math.abs(a_.y) < 1.1; };
  function put(b, p, up = 0.45) { b.pos.copy(p); b.ground = p.y; b.vel.set(0, 0, 0); b.face = Math.atan2(P.pos.x - p.x, P.pos.z - p.z); b.ci = cn; b.stuck = b.lost = 0; b.under = 0; b.rise = up; b.mv = null; b.shown = true; }
  /** Somewhere to stand by p: p itself if she isn't on it, or round it. out: rather where she isn't looking. */
  function spot(b, p, out, v) {
    let best = null, bs = 1e9;
    for (let k = -1; k < 12; k++) {
      const r = k < 0 ? 0 : k < 6 ? 1.5 : 2.6, t = k * 1.05 + P.face, x = p.x + Math.sin(t) * r, z = p.z + Math.cos(t) * r; if (Math.hypot(x - P.pos.x, z - P.pos.z) < 1.05) continue; if (along.some((id) => { const o = all.get(id); return o && o !== b && o.mode === 'with' && Math.hypot(o.pos.x - x, o.pos.z - z) < 0.9; })) continue;
      const y = floorAt(x, p.y, z); if (y === null || Math.abs(y - p.y) > 1.1) continue; if (r && X.solidBetween(b_.set(p.x, p.y + 0.8, p.z), c_.set(x, y + 0.8, z))) continue;
      const s = r + (out && seen(c_.set(x, y, z)) ? 6 : 0); if (s < bs) { bs = s; best = v.set(x, y, z); if (!s) break; }
    }
    return best;
  }
  /** Beside her at a fire, and out of the picture's way: to one side of her or the other, as the camera has it. */
  function sitBy(b, i) {
    const c = eye(), others = [...['npc/tamsin', 'npc/rue', 'npc/wend', 'npc/wick'].map((id) => X.sys.people?.where(id)).filter(Boolean), ...[...all.values()].filter((o) => o !== b && o.mode === 'table' && G.at() === LIBRARY).map((o) => o.pos)];
    for (const r of [1.25, 1.7, 2.2]) for (const t of i % 2 ? [1.7, 2.3, -1.7, -2.3, 1.2, -1.2] : [-1.7, -2.3, 1.7, 2.3, -1.2, 1.2]) {
      const x = P.pos.x + Math.sin(c + t) * r, z = P.pos.z + Math.cos(c + t) * r, y = floorAt(x, P.pos.y, z); if (y === null || Math.abs(y - P.pos.y) > 0.5 || X.solidBetween(b_.set(P.pos.x, P.pos.y + 0.5, P.pos.z), c_.set(x, y + 0.5, z))) continue;
      if (along.some((id) => { const o = all.get(id); return o && o !== b && o.seat && Math.hypot(o.seat.x - x, o.seat.z - z) < 0.9; }) || others.some((o) => Math.hypot(o.x - x, o.z - z) < 0.95)) continue; return way.set(x, y, z);
    }
    return null;
  }
  function arrive(b, up = false) { body3(b); b.life = b.max; const p = spot(b, P.pos, true, way) || crumb(cn - 2); put(b, p, up ? 0.45 : 0); b.mode = 'with'; }

  function stands(b, ux, uz) { const y = floorAt(b.pos.x + ux * 0.75, b.ground, b.pos.z + uz * 0.75); return y !== null && y > b.ground - 1.3; }
  /** One step of its feet toward a point. Gives back how far off it still is. */
  function go(b, dt, x, z, fast, slow = 0.35) {
    let dx = x - b.pos.x, dz = z - b.pos.z; const d = Math.hypot(dx, dz); let sp = Math.min(fast, Math.max(0, d - slow) * 5); if (d > 1e-3) { dx /= d; dz /= d; }
    if (sp > 0.2) { b.okT -= dt; if (b.okT <= 0) { b.okT = 0.1; b.ok = stands(b, dx, dz); b.okSide = b.ok || stands(b, dz * b.side, -dx * b.side); if (!b.okSide) b.side *= -1; } if (!b.ok) { const t = dx; if (b.okSide) { dx = dz * b.side; dz = -t * b.side; sp *= 0.7; } else sp = 0; } }
    const k = 1 - Math.exp(-9 * dt); b.vel.x += (dx * sp - b.vel.x) * k; b.vel.z += (dz * sp - b.vel.z) * k; return d;
  }
  function feet(b, dt) { // as a foe's (combat.js, move): along the ground, never through a wall
    const v = b.vel, p = b.pos; if (Math.hypot(v.x, v.z) < 0.04 && b.still > 0.3) { p.y = b.ground; return; }
    p.y = b.ground; v.y = 0; X.collide(dt, b); const h = X.floorBelow(p.x, p.y + 0.9, p.z, 3.4); if (h) { const w = lib.waterAt(p.x, p.z, h.point.y), y = w === null || w === undefined ? h.point.y : Math.max(h.point.y, w - 0.5); /* out of its depth, it swims */ b.ground = y > b.ground ? b.ground + (y - b.ground) * (1 - Math.exp(-22 * dt)) : Math.max(y, b.ground - 11 * dt); } p.y = b.ground; v.y = 0;
  }
  const slot = { x: 0, z: 0 };
  /** Which way the trouble is from her: the beast she's watching, or the nearest that's up. null if there's none. */
  function trouble() { let f = X.lock?.alive ? X.lock : null, bd = 14; if (!f) for (const q of foes()) if (fighting(q) && flat(q.pos, P.pos) < bd) { bd = flat(q.pos, P.pos); f = q; } return f ? Math.atan2(f.pos.x - P.pos.x, f.pos.z - P.pos.z) : null; }
  /** A captain she's come up to, down or sitting. What's between the two of them isn't its business: it keeps clear of him, and of the way from her to him. */
  function quietly() { let to = null, bd = 5; sitters.length = 0; for (const c of X.sys.captains?.all?.values() || []) { const p = c.restAt === G.at() ? c.restPos : c.foe && !c.foe.alive ? c.foe.pos : null; if (!p || Math.abs(p.y - P.pos.y) > 2) continue; const d = flat(p, P.pos); if (d < 12) sitters.push({ pos: p, r: (c.m.def.r || 0.5) + 0.7 }); if (d < bd) { bd = d; to = Math.atan2(p.x - P.pos.x, p.z - P.pos.z); } } return to; }
  const standing = () => [...X.crews.beasts].filter(([id, q]) => q.pos && q.f?.g?.visible && flat(q.pos, P.pos) < 9 && !all.get(id)?.rig?.root.visible).map(([, q]) => q); // whoever else is about
  const sitters = [], aims = () => !!X.sys.sling?.aiming;
  const eye = () => Math.atan2(camera.position.x - P.pos.x, camera.position.z - P.pos.z); // which side of her the picture's taken from
  function beside(b, i, wide) { // at her shoulder, one each side; in a fight, wider and a little behind, so it's never between her and the beast she's watching
    if (aims()) { const f = C.yaw + Math.PI, out = 1.35 + i * 1.05, bk = -0.1 - i * 0.3; slot.x = P.pos.x + Math.cos(f) * out - Math.sin(f) * bk; slot.z = P.pos.z - Math.sin(f) * out - Math.cos(f) * bk; return slot; } // the picture's over her right shoulder: off to her left
    const s = i % 2 ? -1 : 1, f = b.from ?? P.face, out = wide ? 2.3 : 1.3, bk = wide ? 0.8 : 0.45;
    const ex = Math.cos(f) * out * s - Math.sin(f) * bk, ez = -Math.sin(f) * out * s - Math.cos(f) * bk, a = Math.atan2(ex, ez), e = eye(), q = diff(e, a), L = Math.hypot(ex, ez), t = Math.abs(q) < 0.85 ? e + (Math.sign(q) || s) * 0.85 : a; // nor between her and whoever's watching her
    slot.x = P.pos.x + Math.sin(t) * L; slot.z = P.pos.z + Math.cos(t) * L; return slot;
  }
  function follow(b, dt, i, fight) {
    const d = flat(b.pos, P.pos), dy = Math.abs(b.ground - P.pos.y), sp = X.speed || 0;
    b.seesT -= dt; if (b.seesT <= 0) { b.seesT = 0.2; b.clear = dy < 0.8 && d < 7 && !X.solidBetween(b_.set(b.pos.x, b.pos.y + 0.7, b.pos.z), c_.set(P.pos.x, P.pos.y + 0.7, P.pos.z)); }
    b.from = fight ? trouble() : quietly(); const wide = fight || b.from !== null; const at = Math.atan2(b.pos.x - P.pos.x, b.pos.z - P.pos.z);
    const shut = aims() ? Math.sin(at - C.yaw) > -0.55 : b.from !== null ? Math.abs(diff(b.from, at)) < 0.75 || Math.abs(diff(eye(), at)) < 0.6 : Math.abs(Math.sin(at - eye())) < 0.42; // in the way of her blade, or of her seeing where she's going
    let to = null, fast = Math.max(3.8, sp + 1.6), off;
    b.jam -= dt; b.gotT -= dt; if (b.gotT <= 0) { // up against something low that it can see her over, and getting nowhere: back to the way she went, and round by that
      const more = d - b.gap; if (d > 2.8 && flat(b.pos, b.got) < 0.3) { b.dodge = 0.45; b.side *= -1; } b.gotT = 0.4; b.gap = d; b.got.copy(b.pos); if (d > 2.8 && more > 0.4 && b.jam <= 0) { b.back = b.jam > -0.8 ? b.back + 3 : 0; b.jam = 1.6; let bd = 1e9; const k0 = Math.max(1, cn - N + 5); for (let k = cn; k >= k0; k--) { const q = flat(b.pos, crumb(k)); if (q < bd) { bd = q; b.ci = k; } } b.ci = Math.max(k0, b.ci - b.back); } // (and further back along it, if that was no good either)
    }
    if (b.clear && b.jam <= 0) {
      const come = !fight && b.from === null && !aims() && d > 0.45 && d < 4 && (b.met > 0 ? b.met < 5 && (d < b.was || Math.abs(diff(P.face, at)) < 0.6) : sp > 0.4 && d < b.was && Math.hypot(b.vel.x, b.vel.z) < 0.5); b.met = come ? b.met + dt : 0; b.was = d;
      b.ci = cn; if (come) { const k = d < 1 ? 1 : 0; go(b, dt, b.pos.x + Math.sin(at) * k, b.pos.z + Math.cos(at) * k, k * 2.2); return d; } const q = beside(b, i, wide); // it was standing, and she's coming over to it: it waits to hear, and gives her a step's room, or she'd chase it round herself
      if (d < (sp > 0.4 ? 0.85 : 0.7)) { const s = Math.sign(Math.sin(P.face) * (b.pos.z - P.pos.z) - Math.cos(P.face) * (b.pos.x - P.pos.x)) || 1; go(b, dt, b.pos.x - Math.cos(P.face) * s * 2, b.pos.z + Math.sin(P.face) * s * 2, 4); return d; } // out of her way
      if (sp < 0.4 && d > 0.9 && d < (wide ? 3.6 : 3) && !shut) { go(b, dt, b.pos.x, b.pos.z, 0); return d; }        // she has stopped, and so has it
      to = q; off = go(b, dt, to.x, to.z, fast, 0.3);
      if (!b.ok && !b.okSide) go(b, dt, P.pos.x, P.pos.z, fast, 1.3);  // no room at her shoulder: behind her
    } else { // out of sight of her: by the way she went
      if (cn - b.ci > N - 4) b.ci = cn - 6; if (b.ci < cn && flat(b.pos, crumb(b.ci)) < 0.75) b.ci++; const q = crumb(b.ci); fast = Math.max(5.2, sp + 2.2); const w = (b.dodge -= dt) > 0 ? b.side : 0; // nose to a post: round it, one side and then the other
      off = go(b, dt, q.x + (q.z - b.pos.z) * w * 3, q.z - (q.x - b.pos.x) * w * 3, d > 6 ? fast + 1.2 : fast, b.ci === cn ? 0.9 : -1.2); // (not slowing for each)
    }
    const crawl = Math.hypot(b.vel.x, b.vel.z) < 0.5 && off > 1 && d > 3; b.stuck = crawl ? b.stuck + dt : Math.max(0, b.stuck - dt * 2);
    b.lost = d > 15 || dy > 3.2 || b.stuck > 1.2 ? b.lost + dt : 0;
    if (b.lost > 0.5 || d > 26) { // it comes round by some way of its own, and not in front of her eyes if that can be helped
      const p = spot(b, crumb(cn - (b.lost > 3 ? 2 : 5)), true, way) || (b.lost > 2 ? crumb(cn - 1) : null); if (p && // (no room anywhere: where she's just been, then)
        (b.lost > 3 || d > 26 || !seen(p)) && (d > 26 || !seen(b.pos) || b.lost > 3)) put(b, p, seen(p) ? 0.45 : 0);
    }
    return d;
  }

  // ------------------------------------------------ its one thing. Each gives back true while it has the beast's feet
  const start = (b, a, w, act, r, on) => { b.mv = { a, w, act, r, on, t: 0, done: false }; };
  const fighting = (f) => f.alive && f.on && !f.calm;
  const hits = (b, f, dmg, o) => combat().strike(f, dmg, { from: b.pos, by: `friend/${b.kind}`, ...o });
  const GIFT = {
    hedgehog(b, dt) { // between her and whoever is drawing on her, with its back to them. Not when she has her lid up to it: that's hers
      let f = null, bd = 18, shot = null;
      for (const o of combat().fx.shots) if (o.on && o.d.side !== 'page' && o.d.dmg && !o.d.lob && !o.d.red && o.d.foe) { shot = o; f = o.d.foe; }
      if (!f) for (const q of foes()) if (fighting(q) && q.mv?.m.t === 'volley' && !q.mv.m.lob && flat(q.pos, P.pos) < bd) { bd = flat(q.pos, P.pos); f = q; }
      if (f) { b.guards = f; b.hold = 0.8; } else if (b.guards && (b.hold -= dt) <= 0) b.guards = null;
      f = b.guards; if (!f || combat().guarding || flat(b.pos, P.pos) > 7) return false;
      const a = Math.atan2(f.pos.x - P.pos.x, f.pos.z - P.pos.z), d = go(b, dt, P.pos.x + Math.sin(a) * 1.15, P.pos.z + Math.cos(a) * 1.15, 8.5, 0.05);
      if (d < 0.6) { b.face = turnTo(b.face, a + Math.PI, dt * 16); b.act.a = 'cower'; b.s.act = b.act; if (X.time - b.said > 14) say(b, 'act', 1.8); } else b.face = turnTo(b.face, Math.atan2(b.vel.x, b.vel.z), dt * 12);
      return true;
    },
    vole(b, dt) { // a bird that's over her: one arrow, and it comes down where she can reach it
      if (b.cd > 0) return false; let f = null, bs = 1e9;
      for (const q of foes()) { if (!fighting(q) || (q.alt || 0) < 1.1 || q.stun > 0) continue; const d = flat(q.pos, b.pos); if (d > 17) continue; const s = d - (q.mv?.m.t === 'dive' && q.mv.stage < 2 ? 12 : 0); if (s < bs) { bs = s; f = q; } }
      if (!f || (f.firm > 0 && !f.boss)) return false;
      if (X.solidBetween(b_.set(b.pos.x, b.pos.y + 0.9, b.pos.z), c_.set(f.pos.x, f.pos.y + 0.3, f.pos.z))) { b.cd = 0.5; return false; }
      if (X.time - b.said > 9) say(b, 'act', 1.6); b.at = f; b.cd = 5.5;
      start(b, 'B', 0.7, 0.14, 0.4, () => {
        if (!f.alive) return; const p = V(b.pos.x + Math.sin(b.face) * 0.4, b.pos.y + 0.85, b.pos.z + Math.cos(b.face) * 0.4), T = flat(f.pos, p) / 25; c_.set(f.pos.x + f.vel.x * T, f.pos.y + f.tall * 0.45 + (f.altT - f.alt) * Math.min(1, T * 3), f.pos.z + f.vel.z * T).sub(p).setLength(25);
        combat().fx.shot({ kind: 'arrow', side: 'page', by: 'friend/vole', pos: p, vel: c_.clone(), dmg: 8, poise: f.boss ? 24 : 12, stun: 1.5, knock: 1, life: 1.6 }); bus.emit('loose', { foe: null, kind: 'arrow', by: b.id });
      }); return true;
    },
    mole(b, dt) { // under the ground, and up behind an armoured beast with the mattock
      if (b.dig) return dig(b, dt); if (b.cd > 0) return false;
      let f = X.lock && fighting(X.lock) && X.lock.armor ? X.lock : null, bd = 9; if (!f) for (const q of foes()) if (fighting(q) && q.armor && flat(q.pos, P.pos) < bd) { bd = flat(q.pos, P.pos); f = q; }
      if (!f || flat(f.pos, b.pos) > 13 || Math.abs(f.ground - b.ground) > 1.6) return false;
      b.dig = { f, st: 0, t: 0, soil: Math.abs(lib.height(b.pos.x, b.pos.z) - b.ground) < 0.5 && Math.abs(lib.height(f.pos.x, f.pos.z) - f.ground) < 0.5 }; say(b, 'act', 1.6); return true;
    },
    hare(b, dt) { // whatever has got behind her, when there's more than one of them
      if (b.cd > 0) return false; let n = 0, f = null, bs = 0.9;
      for (const q of foes()) { if (!fighting(q) || q.boss || (q.alt || 0) > 1) continue; const d = flat(q.pos, P.pos); if (d > 6.5) continue; n++; if (q === X.lock) continue; const a = Math.abs(diff(P.face, Math.atan2(q.pos.x - P.pos.x, q.pos.z - P.pos.z))) + (d < 2.6 ? 0.5 : 0); if (a > bs) { bs = a; f = q; } }
      if (!f || n < 2) return false;
      b.at = f; const d = go(b, dt, f.pos.x, f.pos.z, 8, f.r + 0.62); b.face = turnTo(b.face, Math.atan2(f.pos.x - b.pos.x, f.pos.z - b.pos.z), dt * 12); if (bs > 2 && X.time - b.said > 10) say(b, 'act', 1.6);
      if (d < f.r + 1) { b.cd = 3; start(b, b.turns.act % 2 ? 'L' : 'R', 0.24, 0.1, 0.14, () => { if (f.alive && flat(f.pos, b.pos) < f.r + 1.4) hits(b, f, 6, { poise: 9, knock: 2 }); start(b, 'X', 0.16, 0.1, 0.35, () => { if (f.alive && flat(f.pos, b.pos) < f.r + 1.5) hits(b, f, 6, { poise: 14, knock: 7.5 }); }); }); }
      return true;
    },
    dormouse() { return false; }, // its light is all of it (draw)
    captain(b, dt) { // one blow, with all his weight, on whatever she's watching
      if (b.cd > 0) return false; const f = X.lock && fighting(X.lock) ? X.lock : null; if (!f || (f.alt || 0) > 1.4 || flat(f.pos, b.pos) > 9) return false;
      const reach = Math.max(1.5, (b.blow?.reach || 1.8) * 0.75), h = Math.atan2(P.pos.x - f.pos.x, P.pos.z - f.pos.z), k = h + Math.sign(diff(h, Math.atan2(b.pos.x - f.pos.x, b.pos.z - f.pos.z)) || 1) * 1.15, w = f.r + reach * 0.7; // from the side: never between them
      go(b, dt, f.pos.x + Math.sin(k) * w, f.pos.z + Math.cos(k) * w, 6, 0.1); const d = flat(f.pos, b.pos); b.at = f; b.face = turnTo(b.face, Math.atan2(f.pos.x - b.pos.x, f.pos.z - b.pos.z), dt * 9);
      if (d < f.r + reach && Math.abs(diff(h, Math.atan2(b.pos.x - f.pos.x, b.pos.z - f.pos.z))) > 0.8) { b.cd = 7; if (X.time - b.said > 16) say(b, 'act', 1.6); start(b, b.blow?.sw || 'R', 0.55, 0.14, 0.6, () => { combat().fx.swoosh(b.blow?.sw || 'R', b.pos, b.face, reach + 0.4, { y: b.rig.height * 0.5 }); if (f.alive && flat(f.pos, b.pos) < f.r + reach + 0.4) hits(b, f, 16, { heavy: true, poise: 34, knock: 5 }); }); }
      return true;
    },
  };
  function dig(b, dt) {
    const g = b.dig, f = g.f, fx = combat().fx; g.t += dt; if (!f.alive || g.t > 3.2) { if (g.st === 1) { const p = spot(b, b.pos, false, way); if (p) b.pos.copy(p); fx.burst(b.pos, 10, EARTH, { speed: 3, size: 0.12 }); } b.dig = null; b.under = 0; b.cd = 3; return false; }
    g.side ??= Math.sin(Math.atan2(b.pos.x - P.pos.x, b.pos.z - P.pos.z) - Math.atan2(f.pos.x - P.pos.x, f.pos.z - P.pos.z)) < 0 ? -1 : 1; // on its own side of her, and a bit behind the beast, where she can see it come up
    const a = Math.atan2(f.pos.x - P.pos.x, f.pos.z - P.pos.z) + g.side * 1.15, x = f.pos.x + Math.sin(a) * (f.r + 0.62), z = f.pos.z + Math.cos(a) * (f.r + 0.62), y = floorAt(x, f.ground, z);
    if (g.st === 0) { // down
      if (!g.soil) { const d = go(b, dt, f.pos.x, f.pos.z, 6.5, f.r + 0.62); b.face = turnTo(b.face, Math.atan2(f.pos.x - b.pos.x, f.pos.z - b.pos.z), dt * 10); if (d < f.r + 1.1) { g.st = 2; g.t = 0; } return true; } // boards or stone: it goes round on its feet
      go(b, dt, b.pos.x, b.pos.z, 0); b.act.a = 'reach'; b.act.k = 0.5; b.s.act = b.act; b.under = clamp(g.t / 0.4); if (Math.random() < dt * 30) fx.burst(a_.set(b.pos.x, b.ground + 0.1, b.pos.z), 2, EARTH, { speed: 2.6, size: 0.12, up: 1.6 }); if (g.t > 0.42) { g.st = 1; g.t = 0; }
    } else if (g.st === 1) { // along: only the ground moving
      const tx = y === null ? f.pos.x : x, tz = y === null ? f.pos.z : z, dx = tx - b.pos.x, dz = tz - b.pos.z, d = Math.hypot(dx, dz), s = Math.min(d, 9 * dt); b.vel.set(0, 0, 0); if (d > 1e-3) { b.pos.x += (dx / d) * s; b.pos.z += (dz / d) * s; } b.ground = b.pos.y = lib.height(b.pos.x, b.pos.z); b.under = 1.4;
      g.puff = (g.puff || 0) - dt; if (g.puff <= 0) { g.puff = 0.06; fx.burst(a_.set(b.pos.x, b.ground + 0.08, b.pos.z), 2, EARTH, { speed: 1.4, size: 0.15, up: 1, life: 0.55 }); }
      if (d < 0.3 && g.t > 0.35) { g.st = 2; g.t = 0; fx.burst(a_.set(b.pos.x, b.ground + 0.1, b.pos.z), 14, EARTH, { speed: 3.8, size: 0.14, up: 1.8 }); }
    } else { b.under = 0; b.face = Math.atan2(f.pos.x - b.pos.x, f.pos.z - b.pos.z); b.dig = null; b.cd = 8; b.at = f;
      start(b, 'O', 0.4, 0.12, 0.6, () => { // up under the chin: that's what gets a pot off, or a shield down (combat.js, struck: a heavy blow, from its front)
        fx.swoosh('O', b.pos, b.face, 1.6, { color: 0xffe0b0 }); if (f.alive && flat(f.pos, b.pos) < f.r + 1.9) { hits(b, f, 10, { heavy: true, poise: 45, knock: 1.5, stun: 1.6, from: { x: f.pos.x + Math.sin(f.face), y: f.pos.y, z: f.pos.z + Math.cos(f.face) } }); X.shake = Math.max(X.shake, 0.12); } }); }
    return true;
  }

  // ------------------------------------------------ what's done to it
  function struck(b, n, from) {
    if (b.grace > 0 || b.under > 0.5 || b.mode !== 'with') return; b.life -= n; b.grace = 0.7; b.flash = 1; const a = Math.atan2(b.pos.x - from.x, b.pos.z - from.z); b.vel.x += Math.sin(a) * 4; b.vel.z += Math.cos(a) * 4;
    combat().fx.burst(a_.set(b.pos.x, b.pos.y + 0.7, b.pos.z), 6, DUST, { speed: 3, size: 0.07, life: 0.35 }); if (n > 7) { b.stun = 0.35; if (b.mv && b.mv.t < b.mv.w) b.cd = Math.min(b.cd, 2.2); b.mv = null; } if (b.life <= 0) down(b);
  }
  function down(b) { // home, and hurt
    b.life = 0; b.mode = 'home'; b.t = 0; b.stun = 0.9; b.mv = b.dig = null; b.under = 0; hurt(b.id, true); say(b, 'hurt', 4.5); bus.emit('company', { id: b.id, on: false, hurt: true });
  }
  function dangers(b, dt) {
    b.hop -= dt;
    for (const o of combat().fx.shots) { // an arrow doesn't care who it was for
      if (!o.on || o.d.side === 'page' || !o.d.dmg || o.d.lob) continue; const hog = b.kind === 'hedgehog', d = Math.hypot(o.p.x - b.pos.x, o.p.z - b.pos.z); if (d > (hog ? 0.85 : 0.42) || o.p.y < b.pos.y - 0.1 || o.p.y > b.pos.y + b.rig.height + 0.35) continue;
      o.on = false; o.m.visible = false; combat().fx.burst(o.p, 5, 0xe8dcc0, { speed: 2.4, size: 0.05, life: 0.3 }); if (hog && b.shafts) b.shafts.count = Math.min(7, b.shafts.count + 1); bus.emit('caught', { foe: o.d.foe, by: b.id });
      if (hog) { b.life -= o.d.dmg; b.flash = 0.6; if (b.life <= 0) { down(b); return; } } else struck(b, o.d.dmg, a_.copy(o.p).sub(o.v));
    }
    for (const f of foes()) {
      const mv = f.mv; if (!f.alive || !mv || !f.on) continue; const d = flat(f.pos, b.pos); if (d > 6 || Math.abs(f.ground - b.ground) > 1.6) continue;
      const m = mv.m, H = m.hits ? m.hits[mv.i] : m, body_ = m.t === 'lunge' || m.t === 'charge', reach = body_ ? f.r + 0.75 : (H.reach || (m.t === 'custom' ? f.r + 1.2 : 0)) + 0.2, there = d < reach && ((H.arc ?? 1.6) > 6 || body_ || Math.abs(diff(f.face, Math.atan2(b.pos.x - f.pos.x, b.pos.z - f.pos.z))) < (H.arc ?? 1.6) / 2 + 0.1);
      if (mv.st === 'w' && b.hop <= 0 && !b.mv && !b.dig && b.act.a !== 'cower' && d < reach + 0.5 && f.landing() < 0.3) { b.hop = 1.6; const a = Math.atan2(b.pos.x - f.pos.x, b.pos.z - f.pos.z); if (stands(b, Math.sin(a), Math.cos(a))) { b.vel.x = Math.sin(a) * 6.5; b.vel.z = Math.cos(a) * 6.5; b.away = 0.22; } }
      if (b.hitBy === mv && b.hitI === mv.i) continue;
      if ((mv.st === 'a' && there) || (m.t === 'dive' && mv.stage === 3 && mv.t < 0.06 && Math.hypot(mv.tx - b.pos.x, mv.tz - b.pos.z) < m.radius + 0.2)) { b.hitBy = mv; b.hitI = mv.i; struck(b, (H.dmg || m.dmg || 14) * (f.def.hits || 1) * 0.6, f.pos); if (b.mode !== 'with') return; }
    }
    if (b.fend > 0 || b.mv || b.dig || b.act.a === 'cower') return; // anybeast that comes right up to it gets shoved off
    for (const f of foes()) if (fighting(f) && !f.boss && (f.alt || 0) < 1 && f.landing() > 0.3 && flat(f.pos, b.pos) < f.r + 0.75) { b.fend = 3.5; b.at = f; start(b, 'X', 0.18, 0.1, 0.3, () => { if (f.alive) f.push(Math.atan2(f.pos.x - b.pos.x, f.pos.z - b.pos.z), 5); }); break; }
  }

  // ------------------------------------------------ each of its steps
  function step(b, dt, i, fight) {
    const s = b.s; b.seat = null; s.act = null; b.act.st = undefined; b.act.a = null; b.act.k = 0; b.t += dt; b.cd -= dt; b.fend -= dt; b.grace -= dt; b.flash = Math.max(0, b.flash - dt * 5); s.look = undefined;
    if (b.away > 0) { b.away -= dt; }
    else if (b.stun > 0) { b.stun -= dt; b.act.a = 'stagger'; b.act.k = 0.4; s.act = b.act; b.vel.multiplyScalar(Math.exp(-6 * dt)); }
    else if (b.mv) { // in the middle of a blow, on the same three beats as everybeast's
      const m = b.mv; m.t += dt; b.vel.x *= Math.exp(-14 * dt); b.vel.z *= Math.exp(-14 * dt); b.act.a = m.a; s.act = b.act;
      if (b.at?.alive && m.t < m.w) b.face = turnTo(b.face, Math.atan2(b.at.pos.x - b.pos.x, b.at.pos.z - b.pos.z), dt * 12);
      if (m.t < m.w) { b.act.st = 'w'; b.act.k = m.t / m.w; } else if (m.t < m.w + m.act) { b.act.st = 'a'; b.act.k = (m.t - m.w) / m.act; if (!m.done) { m.done = true; m.on(); } } else { b.act.st = 'r'; b.act.k = clamp((m.t - m.w - m.act) / m.r); if (m.t > m.w + m.act + m.r) b.mv = null; }
    } else if (b.mode === 'home') { // off, away from the fight, and gone when she isn't looking
      const f = foes().find(fighting), a = f ? Math.atan2(b.pos.x - f.pos.x, b.pos.z - f.pos.z) : b.face; go(b, dt, b.pos.x + Math.sin(a) * 4, b.pos.z + Math.cos(a) * 4, b.life > 0 ? 3.4 : 2.3, 0); b.face = turnTo(b.face, Math.atan2(b.vel.x, b.vel.z), dt * 6); s.lean = b.life > 0 ? 0 : Math.sin(b.t * 9) * 0.09;
      if ((b.t > 1.6 && !seen(b.pos)) || b.t > 5) { b.mode = 'table'; b.rig.root.visible = false; b.shown = false; s.lean = 0; wickHome(); }
    } else if (b.mode === 'after') { // she's come out the far side of a rope, a boat, a vault or the sky: it's a little behind her, by the same way
      if (landed > 0.5 + i * 0.55 && (flat(P.pos, came) > 1.5 || landed > 1.5 + i * 0.4)) { const p = spot(b, came, false, way); if (p || landed > 2.6) { put(b, p || came, 0.55); b.mode = 'with'; combat()?.fx.burst(a_.set(b.pos.x, b.pos.y + 0.1, b.pos.z), 5, DUST, { speed: 1.4, size: 0.08, g: 2, life: 0.4 }); } }
    } else if (!body.alive) { // she's down: it comes to her
      const d = go(b, dt, P.pos.x, P.pos.z, 5, 0.95); b.face = turnTo(b.face, Math.atan2(P.pos.x - b.pos.x, P.pos.z - b.pos.z), dt * 8); if (d < 1.3) { b.act.a = 'kneel'; s.act = b.act; }
    } else if (P.mode !== 'walk') { go(b, dt, b.pos.x, b.pos.z, 0); b.face = turnTo(b.face, Math.atan2(P.pos.x - b.pos.x, P.pos.z - b.pos.z), dt * 5); s.up = clamp((P.pos.y - b.pos.y) * 0.08, 0, 0.5); } // it watches her go
    else {
      s.up = 0; if (fight && GIFT[b.kind](b, dt)) b.still = 0;
      else {
        const d = follow(b, dt, i, fight), v = Math.hypot(b.vel.x, b.vel.z);
        if (v > 0.5) { b.face = turnTo(b.face, Math.atan2(b.vel.x, b.vel.z), dt * 9); b.still = 0; }
        else { // standing about with her: it looks where she's looking, then at her, and after a while it sits
          b.still += dt; const threat = fight && foes().find(fighting), to = threat ? Math.atan2(threat.pos.x - b.pos.x, threat.pos.z - b.pos.z) : !b.met && Math.sin(b.t * 0.35) > -0.2 ? P.face : Math.atan2(P.pos.x - b.pos.x, P.pos.z - b.pos.z), q = diff(b.face, to);
          if (Math.abs(q) > 0.9 || threat) b.face = turnTo(b.face, to, dt * 3); s.look = clamp(q, -1, 1); if (b.still > 7 && !fight && d < 4 && b.kind !== 'captain') { b.act.a = 'sit'; s.act = b.act; }
        }
      }
    }
    if (b.mode === 'with' && fight && body.alive && P.mode === 'walk') dangers(b, dt);
    if (b.mode === 'with' && !b.dig) for (const id of along) { const o = all.get(id); if (o === b || o?.mode !== 'with') continue; const d = flat(b.pos, o.pos); if (d < 0.95 && Math.abs(b.ground - o.ground) < 1) { const k = (0.95 - d) * 22 * dt, a = d > 0.02 ? Math.atan2(b.pos.x - o.pos.x, b.pos.z - o.pos.z) : i * 3; b.vel.x += Math.sin(a) * k; b.vel.z += Math.cos(a) * k; b.still = Math.min(b.still, 0.2); } } // nor in each other's
    if (b.mode === 'with' && !fight) for (const o of [...sitters, ...standing()]) { const d = flat(b.pos, o.pos), r = o.r || 0.8; if (d < r && Math.abs(b.ground - o.pos.y) < 1.2) { const k = (r - d) * 26 * dt, a = d > 0.02 ? Math.atan2(b.pos.x - o.pos.x, b.pos.z - o.pos.z) : i * 3; b.vel.x += Math.sin(a) * k; b.vel.z += Math.cos(a) * k; b.still = 0; } } // nor in anybeast else's
    if (b.rise > 0) { b.rise -= dt; b.act.a = 'rise'; b.act.k = clamp(1 - b.rise / 0.5); s.act = b.act; }
    if (!(b.dig?.st === 1)) feet(b, dt);
    show(b, dt);
  }
  const arms = (b, on) => { if (b.armed === on || b.cpt) return; b.armed = on; for (const h of [b.K.wear.held, b.K.wear.off && `off_${b.K.wear.off}`]) if (h) b.rig.show(h, on); }; // what it carries stays by the door when it's at the table
  function show(b, dt) {
    const r = b.rig, s = b.s; arms(b, true); s.speed = Math.hypot(b.vel.x, b.vel.z) / (r.size || 1); if (s.speed < 0.12) s.speed = 0; s.run = clamp((s.speed - 2) / 2.4); if (b.mv || s.act?.a === 'cower') s.speed = 0;
    r.root.visible = b.mode === 'after' ? flat(b.pos, P.pos) < 40 : !(b.dig?.st === 1); r.root.position.set(b.pos.x, b.pos.y - b.under * r.height, b.pos.z); r.root.rotation.y = b.face; r.pose(dt, s);
    if (b.flash > 0.02) { r.glow(0xffffff, b.flash * 0.5); b.lit = true; } else if (b.lit) { r.glow(0, 0); b.lit = false; }
    if (b.kind === 'dormouse' && light) { light.position.set(b.pos.x, b.pos.y + 0.9, b.pos.z); const dark = G.one(G.at(), 'level') === 'level/below' ? 1 : 0; light.intensity += ((dark ? 4.2 : 0) - light.intensity) * Math.min(1, dt * 3); }
  }

  // ------------------------------------------------ at the Library: whoever isn't out with her is at Tamsin's table
  /** A captain who's out with her isn't sitting at the table as well: his place stands empty (captains.js draws him in it). */
  function chair(b) {
    const c = b.cpt, out = b.able && b.mode !== 'table' && !X.crews.asleep; if (!c?.rest) return;
    if (out && c.restAt === LIBRARY) { if (c.restPos !== NOWHERE) c.chair = c.restPos.clone(); c.restPos = NOWHERE; c.rest.root.position.copy(NOWHERE); c.rest.root.visible = false; }
    else if (c.chair) { if (c.restPos === NOWHERE) { c.restPos = c.chair; c.rest.root.position.copy(c.chair); } c.chair = null; }
  }
  function table(dt) {
    const near = P.pos.x * P.pos.x + P.pos.z * P.pos.z < 60 * 60 || G.at() === LIBRARY, T = lib.table, seats = []; let n = 0;
    for (let k = 0; k < 4; k++) { const z = T.z - T.len / 2 + 0.55 + k * 1.05; if (![...(X.sys.captains?.all?.values() || [])].some((c) => { const q = c.chair || c.restPos; return c.restAt === LIBRARY && q && Math.hypot(q.x - T.x - 1.2, q.z - z) < 1.15; })) seats.push(z); } // (a captain who's come in to eat has the room he takes)
    for (const b of all.values()) {
      if (!b.able || b.mode !== 'table') continue; const guest = X.crews.beasts.get(b.id);
      if (b.id === WICK || b.cpt) { if (b.rig) b.rig.root.visible = false; continue; } // he's at his trap; a captain sits where captains.js has him
      if (over) { if (b.rig) b.rig.root.visible = false; if (guest) guest.f.g.visible = true; continue; }
      if (gate.includes(b.id)) { const q = X.sys.story?.where?.(b.id); if (b.rig) b.rig.root.visible = false; if (q) { body3(b); b.pos.copy(q); } b.off = !q; continue; } b.off = false;
      const k = n++; if (!near) { if (b.rig) b.rig.root.visible = false; continue; }
      body3(b); if (guest) guest.f.g.visible = false; // it's this beast, with its pot off
      if (k < seats.length) { b.pos.set(T.x + 1.2, 0.36, seats[k]); b.face = -Math.PI / 2; b.act.a = 'sit'; } else { const q = b.spot ??= X.spot(b.id, LIBRARY); b.pos.copy(q.pos); b.face = q.face; b.act.a = null; }
      b.vel.set(0, 0, 0); b.ground = b.pos.y; b.under = 0; const s = b.s, d = flat(b.pos, P.pos); s.speed = s.run = 0; s.act = b.act.a ? b.act : null; s.look = d < 4 ? clamp(diff(b.face, Math.atan2(P.pos.x - b.pos.x, P.pos.z - b.pos.z)), -1.1, 1.1) : undefined; s.lean = hurts()[b.id] ? 0.08 : 0;
      if (b.shafts && !hurts()[b.id]) b.shafts.count = 0;
      const r = b.rig; arms(b, false); r.root.visible = true; r.root.position.copy(b.pos); r.root.rotation.y = b.face; r.pose(dt, s);
    }
  }

  bus.on('rest', () => { // whoever went home hurt has rested too, and comes back to her
    for (const id of Object.keys(hurts())) { hurt(id, false); const b = all.get(id); if (!b) continue; b.life = b.max; if (b.shafts) b.shafts.count = 0; if (along.includes(id) && b.able) { arrive(b); say(b, 'back', 4); bus.emit('company', { id, on: true }); wickHome(); } }
    for (const id of along) { const b = all.get(id); if (b?.mode === 'with') { b.life = b.max; b.seat = null; b.snap = true; if (b.shafts) b.shafts.count = 0; if (flat(b.pos, P.pos) > 6) arrive(b); } }
  });
  bus.on('died', (e) => { for (const id of along) { const b = all.get(id); if (b?.mode !== 'with') continue; b.mv = b.dig = null; b.under = 0; b.saw = { foe: e.foe?.node || e.foe?.kind || null, place: e.place, lacked: e.lacked }; bus.emit('witness', { id, ...b.saw }); } });
  bus.on('wake', () => { for (const id of along) { const b = all.get(id); if (b?.mode === 'with' || b?.mode === 'after') { arrive(b); b.seat = null; b.snap = true; if (b.saw) { b.saw = null; if (!body.flag(`company/saw/${id}`)) { body.flag(`company/saw/${id}`, 1); hello = { b, t: 1.2, saw: true }; } } } } }); // said once she's up from the fire, and only the first time

  return {
    who: () => along.filter((id) => !hurts()[id]),
    where: (id) => { const b = all.get(id); return b?.rig?.root.visible ? b.pos : null; },
    beside: (id) => { const b = all.get(id || along[0]); return b && along.includes(b.id) ? b : null; }, name: (id) => (all.get(id) ? all.get(id).name : null), about: (id) => (all.get(id) ? all.get(id).K.does : null),
    can: (id) => !!all.get(id)?.able, join, stay, get slots() { return slots; }, KINDS, all,
    sync,
    prompt() {
      if (P.mode !== 'walk' || combat()?.inFight || over || [...(X.sys.captains?.all.values() || [])].some((c) => c.foe && c.place === G.at())) return null; let best = null;
      for (const b of all.values()) {
        if (!b.able) continue; const out = along.includes(b.id) && !hurts()[b.id];
        const p = out ? b.mode === 'with' && b.pos : G.at() !== LIBRARY || b.mode !== 'table' ? null : b.id === WICK ? X.sys.people?.where?.(WICK)?.pos || X.sys.people?.where?.(WICK) : b.cpt ? b.cpt.restPos : b.off ? null : b.pos; if (!p) continue;
        const d = flat(p, P.pos); if (d > (out ? 1.9 : b.cpt ? 3.4 : 2.3) || Math.abs(p.y - P.pos.y) > 1.7) continue; const a = Math.abs(diff(P.face, Math.atan2(p.x - P.pos.x, p.z - P.pos.z)));
        if (out ? (X.speed || 0) > 0.4 || a > 0.6 : a > 0.9 && d > 0.5 && !b.cpt?.heard) continue; // only when she's turned to it: it's beside her all day, and at the table there's always one at her elbow (a captain she's just heard out would only say it again)
        const rank = out ? 0.6 : b.cpt ? (d > 2.3 ? 0.9 : 1.1) : 1; // (he's asked from as far off as he's spoken with, but whoever's at her elbow comes first)
        if (best && (best.rank > rank || (best.rank === rank && best.d <= d))) continue;
        best = { rank, d, text: words(out ? WORDS.talk : WORDS.ask, b.name), go: () => { if (out) next = b; else asked(b); } }; // (a menu opened on the press that asked for it would take that press for an answer)
      }
      return best;
    },
    update(dt) {
      for (const b of all.values()) if (b.cpt) chair(b);
      if (X.crews.asleep) { hello = next = null; for (const b of all.values()) if (b.rig) b.rig.root.visible = false; return; } // a scene's playing, and it has whom it needs
      if (owed) { owed = false; if (!all.get(WICK)?.lent) X.sys.people?.giveBack?.(WICK); }
      if (next && !X.input.hit.act) { const b = next; next = null; talk(b); return; }
      trail(dt); if (hello && !combat()?.inFight && !X.paused && !ui.looking && !ui.state.notice && !X.sys.murmur?.now && body.alive && (hello.t -= dt) <= 0) { const { b, saw } = hello; hello = null; if (b.mode === 'with') saw ? speak(b, WORDS.saw) : say(b, 'with'); }
      const fight = !!combat()?.inFight; let i = 0;
      for (const b of all.values()) { if (b.mode === 'with' || b.mode === 'after' || b.mode === 'home') { body3(b); step(b, dt, along.includes(b.id) ? along.indexOf(b.id) : i, fight); i++; } }
      table(dt);
      if (all.size && !light && along.some((id) => all.get(id)?.kind === 'dormouse')) { light = new THREE.PointLight(0xc8e070, 0, 9, 1); scene.add(light); }
      // now and then, when nothing's happening, it says something. Company, not a commentary
      if (along.length && !fight && P.mode === 'walk' && body.alive && G.at() !== LIBRARY) { quiet -= dt * ((X.speed || 0) > 1 ? 1 : 0.6); if (quiet <= 0) { const b = all.get(along[Math.floor(Math.random() * along.length)]); const said = b && b.turns.idle >= b.lines.idle.length; if (b?.mode === 'with') { say(b, 'idle', 4); body.flag(`company/idle/${b.id}`, b.turns.idle); } quiet = (70 + Math.random() * 60) * (said ? 4 : 1); } } // (it hasn't much to say, and has said it)
    },
    still(dt) { // a talk or a fire holds the world: it breathes, and sits when she sits
      const rest = X.paused && combat()?.me?.act === 'sit'; sat = rest ? sat + dt : 0; let i = 0;
      for (const id of along) {
        const b = all.get(id); if (!b?.rig || b.mode !== 'with') continue; const s = b.s; i++; b.act.a = null; b.act.st = undefined; s.act = null; s.speed = 0; s.lean = 0; s.look = clamp(diff(b.face, Math.atan2(P.pos.x - b.pos.x, P.pos.z - b.pos.z)), -1, 1);
        if (rest && !b.seat && (b.snap || sat > 0.8)) { const q = sitBy(b, i); b.seat = q ? q.clone() : b.pos.clone(); if (b.snap) { b.pos.copy(b.seat); b.snap = false; } }
        if (rest && b.seat) { // round to where there's room by the fire, and down
          const dx = b.seat.x - b.pos.x, dz = b.seat.z - b.pos.z, d = Math.hypot(dx, dz); if (d > 0.08) { const k = Math.min(1, (2.6 * dt) / d); b.pos.x += dx * k; b.pos.z += dz * k; b.pos.y += (b.seat.y - b.pos.y) * k; b.ground = b.pos.y; s.speed = 2.6; b.face = turnTo(b.face, Math.atan2(dx, dz), dt * 10); }
          else { b.act.a = 'sit'; s.act = b.act; b.face = turnTo(b.face, P.face, dt * 4); }
        }
        b.rig.root.visible = true; b.rig.root.position.copy(b.pos); b.rig.root.rotation.y = b.face; b.rig.pose(dt, s);
      }
      table(dt);
    },
  };

  function asked(b) {
    if (hurts()[b.id]) { ui.say(cap(b.name), [WORDS.hurt]); return; }
    ui.say(cap(b.name), [pick(b.lines.with)]).then(() => { const p = b.id === WICK ? null : (b.cpt ? b.cpt.restPos : b.pos).clone(); if (join(b.id) && p) { const q = spot(b, p, false, way); if (q) put(b, q, 0.45); } });
  }
  function talk(b) {
    const it = b.lines.idle[b.turns.idle++ % b.lines.idle.length], bye = () => { say(b, 'home', 3); stay(b.id); };
    ui.menu(cap(b.name), [{ label: WORDS.on, go: () => {} }, { label: WORDS.home, small: WORDS.homeSmall, go: bye }], { lede: it });
  }
}
