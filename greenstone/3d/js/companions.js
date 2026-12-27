// Company: a beast from the Library who has said it'll walk out with her (design, "Companions"; Jason: "One at a time until
// you meet the hares"). It walks beside her, it does its one thing in a fight, it says a little, and if it's beaten down it
// goes home hurt until she next rests. On the road it's behind her; when she stops it finds somewhere to sit out of her way.
//
// - Who may be asked is the world's: a beast that follows her (custom/allegiance followStrength, custom/sparing turn), one
//   that has left Tally and eats at Tamsin's table, and Wick. Nobeast comes along that she hasn't asked, or that hasn't asked
//   her and been answered: one the world says follows her waits by her for that (offers). The world has no word yet for walking out and going home (custom/following, asked for), so who's
//   along and who's hurt are kept in the body's save: body.flag('company'), body.flag('company/hurt').
// - In a fight each comes in from the side, once, and gets out again (knock), and the last of every beast is left to her. Up
//   against a captain it keeps right back, till she's down, or reeling, or has a flask to her mouth. And each has one thing
//   it does that the others don't (KINDS). Wick throws a clod, and whatever it hits looks round for him. The hedgehog goes in
//   front of her and to one side, gets between her and an arrow, and now and again takes a blow that was hers (front, takes). The vole shoots a bird that's coming down on her. The mole goes under and comes up
//   where an armoured beast isn't looking. The hare boxes whatever has got behind her. The dormouse has a light.
// - They follow her lead (Jason, 12-26). In a fight where she hasn't struck, nor does any of them: each does something else that's no blow, and turns its head, or has it off its feet
//   (DEEDS), and takes nothing off anybeast's bar: that goes down only for what she stands up to herself. When she strikes, they're as they were.
// - It finds its own way (strays, ashore): no further into water than she is, out of it by itself, round by the way she went when there's
//   no way straight across; and if that hasn't brought it, it's behind her again where she isn't looking.
// - What one of a kind has said, no other of that kind says (owns); and what it says as it falls in with her is its own (crews.js, FACES).
// - The Rat King, once she's untied him, is five rats: the first of them goes as any companion does, and the rest after him.
// - While she's holding still, and hasn't been seen, by a crew or anything else that would come for her, so are they: down where they are, small, and whatever they
//   were about to do waits till she moves or is seen (hiding, low).
// - Nothing pushes her: it has no body as far as she's concerned, and it steps out of her way, the moment she comes at it: to
//   one side, or on out ahead of her, and never further in (aside). Where there's only the one way out it waits outside
//   (round_). In a talk it stands well off from the two of them (off). Where she goes by rope, boat,
//   vault or jackdaw it comes after, and climbs up where she came out.
//
// - While the Library's under siege story.js has the first four of them at its gates, and while a scene plays it has them all:
//   they aren't drawn twice.
//
// X.sys.companions: who() [ids walking with her] · where(id) its place, if it's to be seen · beside(id) { pos, life, ... } · name(id) about(id) · can(id) join(id) stay(id).
// Says: company { id, on, hurt } · caught { foe, by, blow } when it takes an arrow meant for her, or (blow) a blow that was · loose { by } · witness { id, foe, place, lacked } when it sees her fall.
import { makeBeast } from './foes.js';

const PAGE = 'player/page', LIBRARY = 'place/library', TALLY = 'pole/tally', WICK = 'npc/wick', FOLK = ['hedge', 'carr', 'hares', 'sleepers', 'delvers'].map((f) => `folk/${f}`);
const WORDS = {
  vow: 'Never laid a paw.', // new: a friend, the first time it has helped her without striking
  ask: 'Ask {who} to walk with you',   // new
  talk: 'Talk to {who}',               // new
  on: 'Walk on together',              // new
  home: 'Go home, for now',            // new
  homeSmall: 'There’s a place at the table.', // new
  back: '{Who} has come back to you.', // new
  hurt: 'Not today. When you’ve rested, I’ll have rested.', // new
  saw: 'I saw how it went. I’ll tell them at the table.', // new
  sits: 'Who sits down?', nobeast: 'Nobeast', // new: she has asked one along, and there's no room
  again: '{Who} gets up again.',       // new: the one who sat down for it
  leave: 'Leave it to its supper',     // new
};
// The peoples' colours (design, "The peoples"): the Hedge folk green, the Carr folk blue, the Delvers red, the hares chalk, the Sleepers amber.
const CLOTH = { hedge: 0x3f8f3a, carr: 0x2a6ac8, delvers: 0xb03a24, hares: 0xf4f4ee, sleepers: 0xc87a20 };
const BY_KIN = { hedge: 'hedgehog', carr: 'vole', delvers: 'mole', hares: 'hare', sleepers: 'dormouse' };
const KINDS = {
  hedgehog: { name: 'the hedgehog', life: 100, wear: { size: 1.18 }, does: 'Takes arrows on its back.', // design
    lines: { with: ['I go in front. That’s all I ask.'], back: ['Mended. Mostly.'], home: ['I’ll mind the door, then.'], hurt: ['I’m full of arrows. I’ll see you at the table.'], act: ['Behind me.', 'Let them. I’ve a back for it.'],
      after: 'They had me shove for my supper. I’d sooner stand still.', idle: ['Count my spines if you like. Nobeast has.', 'You walk quiet, for somebeast who wins.'] } },
  vole: { name: 'the vole', life: 75, wear: { off: 'bow', held: 'arrow' }, does: 'Shoots birds.', // design
    lines: { with: ['I’ll watch the sky. You watch the rest.'], back: ['Here. New string and all.'], home: ['I’ll keep my string dry.'], hurt: ['That’s my string gone, and my shoulder. You go on.'], act: ['Above you!', 'It’s coming down!'],
      after: 'It’s quiet. I never trust that till I’ve looked up.', idle: ['You can hear a wing before you see it. Listen for it.'] } },
  mole: { name: 'the mole', life: 95, wear: { size: 1.08, held: 'mattock' }, does: 'Breaks armour, from underneath.', // design, after "breaks armour"
    lines: { with: ['Right.'], back: ['Slept. Better.'], home: ['Right. Home.'], hurt: ['Enough. Going home.'], act: ['Mine.', 'Going under.'], after: 'Pots are for cooking in.', idle: ['Good ground, this.', 'Dig first. Talk after.'] } },
  hare: { name: 'the hare', life: 80, wear: { sash: 0x2a7ac8 }, does: 'Minds your back when there are too many.', // design, after "crowds: a companion"
    lines: { with: ['I’ll take your back. I’m quicker.'], back: ['Here I am. Did I miss any?'], home: ['I’ll run on ahead and say you’re coming.'], hurt: ['My ears are ringing. I’ll run home while I can.'], act: ['Behind you!', 'I have this one.'],
      after: 'I put my pot down. I don’t miss it.', idle: ['There’s always one goes round the back. I used to be it.', 'We could run. I’m not saying we should.'] } },
  dormouse: { name: 'the dormouse', life: 65, wear: { held: 'glowworm' }, does: 'Has a glow-worm, for the dark.', // design
    lines: { with: ['I’ll bring the light. Wake me if I stop.'], back: ['Is it spring? No? Well, I’m up now.'], home: ['Good. Sleep.'], hurt: ['I think I’ll lie down. At home.'], act: ['Mind your feet. Here.'], after: 'I’m awake. I was resting my eyes.', idle: ['The glow-worm isn’t tired. I don’t know how it does it.', 'It’s warmer going down than coming up.'] } },
  captain: { name: '', life: 170, wear: {}, does: 'One heavy blow, from the side.', // new
    lines: {} }, // he gets up and comes, and he sits down again. What he has to say is in his own file
};
const WICKS = { with: ['I’ll come. That trap has waited before.'], back: null, home: ['Back to the trap.'], hurt: null, after: 'I keep looking for the oars.', idle: ['I row better than I shoot. I shoot well enough.'] };
const RUNS = 'We could run. I’m not saying we should.'; // there has to be something to run from
const CLOD = [10, 5];   // seconds between Wick's clods, and as many more, about
const WAITS = 9;        // how long against a captain before one of them goes in without being needed
// What each does when it's only a fight: how it swings, what that takes off a beast, and how long till it goes in again. She does 14 with a light cut.
const HANDS = { hedgehog: { sw: 'O', dmg: 8, cd: 3.4 }, vole: { sw: 'X', dmg: 4, cd: 4 }, mole: { sw: 'O', dmg: 9, cd: 4 }, hare: { sw: 'R', dmg: 6, cd: 2.8 }, dormouse: { sw: 'X', dmg: 3, cd: 4.5 }, captain: { sw: 'R', dmg: 14, cd: 5.5, heavy: true, poise: 30 }, rat: { sw: 'R', dmg: 4, cd: 6.5 } };
const LEAVE = 0.25; // how much of a beast is left to her
const KING = 'captain/ratking', BRACK = 'captain/brackwater', STOOL = 'company/stool'; // (STOOL: 1 while he's sat on it, 2 once he has been)

export default function make(X) {
  const { THREE, scene, camera, G, P, C, lib, body, bus, ui } = X;
  const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), TAU = Math.PI * 2;
  const diff = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a)), turnTo = (a, b, k) => a + diff(a, b) * Math.min(1, k), flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), pick = (l) => l[Math.floor(Math.random() * l.length)];
  const cap = (s) => s[0].toUpperCase() + s.slice(1), words = (t, who, it) => t.replace('{who}', who).replace('{Who}', cap(who)).replace('{it}', it);
  const all = new Map();                 // every beast she could ask, by id
  let along = [], slots = 1, over = false, hello = null, quiet = 12, light = null, sat = 0, next = null, guest_ = null, afterT = 9, gate = [], owed = false, lull = 0, dumb = 0, swap = null, stool = null;
  const a_ = V(), b_ = V(), c_ = V(), d_ = V(), way = V(), NOWHERE = V(0, -99, 0), DUST = 0xc8b48a, EARTH = 0x5a4632;
  const combat = () => X.sys.combat, foes = () => combat()?.foes || [];

  // ------------------------------------------------ who they are
  const kin = (id) => (G.one(id, 'kin') || '').split('/').pop();
  function kindOf(id) {
    if (id === WICK) return 'vole'; if (id.startsWith('captain/')) return 'captain';
    const m = G.one(id, 'motive');
    return m === 'motive/dominance' ? 'hedgehog' : BY_KIN[kin(id)] || 'hedgehog'; // whoever used to do the shoving still wants to be in front
  }
  const idles = {}; // what's been said by any of a kind has been said: two hedgehogs don't tell her the same thing
  function meet(id) {
    let b = all.get(id); if (b) return b;
    const kind = kindOf(id), K = KINDS[kind], cpt = (kind === 'captain' && X.sys.captains?.all?.get(id.slice(8))) || null; if (kind === 'captain' && !cpt) return null; const own = id.startsWith('member/') ? X.crews.beast?.(id) : null; // (what it says as it falls in is its own, if it had a word of its own: crews.js, FACES)
    b = { id, kind, K, cpt, name: id === WICK ? 'Wick' : cpt ? cpt.name : own?.by || K.name, lines: id === WICK ? { ...K.lines, ...WICKS } : own?.with !== undefined ? { ...K.lines, with: own.with ? [own.with] : null } : K.lines, rig: null, pos: V(), vel: V(), r: 0.3, seg: 0.5, ground: 0, face: 0, side: 1, life: K.life, max: K.life, mode: 'table',
      ci: 0, okT: 0, ok: true, okSide: true, seesT: 0, clear: true, jam: 0, met: 0, was: 0, gotT: 0, gap: 0, got: V(), dodge: 0, back: 0, still: 0, t: 0, cd: 0.8, fend: 0, hop: 0, grace: 0, stun: 0, flash: 0, away: 0, rise: 0, mv: null, hitBy: null, hitI: 0, stuckIn: 0, under: 0, dep: 0, wetT: 0, best: 99, noT: 0, shoreT: 0, canT: 0, turns: idles[id === WICK ? 'wick' : kind] ||= { idle: body.flag(`company/idle/${id === WICK ? 'wick' : kind}`) || 0, act: 0 }, said: -99,
      nook: null, idle: 0, roam: 0, free: true, freeT: 0, ang: null, post: null, postT: 0, in: null, inT: 0, hands: HANDS[id === KING ? 'rat' : kind],
      s: { speed: 0, run: 0, act: null, look: undefined, alt: 0, armed: true, jolt: 0 }, act: { a: null, st: undefined, k: 0, back: false } };
    all.set(id, b); return b;
  }
  // The King's five, untied, each with his own pot: what's left of a captain is five rats who know each other very well.
  const RATS = [[0.92, 0x9c948c], [0.84, 0xa89880], [0.98, 0x8a827c], [0.8, 0xb0a498], [0.88, 0x968874]];
  const rat = (k) => makeBeast('rat', { held: 'pan', helm: 'pot', helmC: 0xc4ccd8, cloth: 0xb8a878, sash: 0xf0c040, fur: RATS[k][1], size: RATS[k][0] }); // captains/ratking.js dresses them so
  function five(b) {
    b.rig = rat(0); b.r = 0.3; const g = new THREE.Group(); scene.add(g); Object.defineProperty(g, 'visible', { get: () => b.rig.root.visible, set() {} }); // wherever he isn't, none of them is
    b.path = Array.from({ length: 26 }, () => V()); b.pn = 0;
    b.tail = [1, 2, 3, 4].map((k) => { const q = { k, of: b, id: `${KING}/${k}`, kind: 'rat', rig: rat(k), pos: V(), vel: V(), r: 0.26, seg: 0.45, ground: 0, face: 0, side: k % 2 ? 1 : -1, okT: 0, ok: true, okSide: true, still: 0, slow: 0, tight: 0, cd: 1 + k, mv: null, hop: 0, in: null, inT: 0, ang: null, t: k * 1.7, hands: HANDS.rat, s: { speed: 0, run: 0, act: null, look: undefined, alt: 0, armed: true, jolt: 0 }, act: { a: null, st: undefined, k: 0 } }; g.add(q.rig.root); return q; });
  }
  function body3(b) { // its body, made the first time it's looked at
    if (b.rig) return b.rig;
    const n = [...b.id].reduce((s, c) => (s * 31 + c.charCodeAt(0)) >>> 0, 7);
    if (b.id === KING) five(b);
    else if (b.cpt) { const d = b.cpt.m.def; b.rig = d.rig(X, d); b.rig.resize?.(Math.min(d.size || 1.4, 1.5)); b.blow = d.moves.find((m) => m.t === 'melee') || null; b.r = 0.42; }
    else {
      const own = b.id.startsWith('member/') && X.crews.beast?.(b.id); // the face she got to know in its crew
      const wear = b.id === WICK ? { size: 1.02, cloth: 0x2f64b0, straw: true, scarf: 0xe8e0c8 } /* people.js, CAST */ : { cloth: CLOTH[kin(b.id)], ...(b.kind === 'hedgehog' ? { scarf: 0xe8dcc0 } : n % 2 ? { scarf: 0xe8dcc0 } : { band: 0xe8dcc0 }) };
      const held = [b.K.wear.held, b.id.startsWith('member/') && 'bowl'].filter(Boolean); b.rig = own ? own.make({ ...b.K.wear, held, size: undefined }) : makeBeast(b.kind, { ...b.K.wear, ...wear, held, size: (b.K.wear.size || 1) * (wear.size || 1) });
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
  function say(b, k, t = 3, must = false) { const l = b.lines[k]; if (!l) return; const it = b.turns[k] !== undefined ? l[b.turns[k]++ % l.length] : pick(l); speak(b, it, t, must); }
  // After the bell they've said most of it. Once more, and then it's a look
  const wear = (it) => { if (it && rung()) { const w = body.flag('company/worn') || {}, k = it.slice(0, 24); body.flag('company/worn', { ...w, [k]: (w[k] || 0) + 1 }); } return it; }, worn = (it) => !!it && rung() && (body.flag('company/worn')?.[it.slice(0, 24)] || 0) > 0;
  bus.on('murmur', ({ id, text }) => { if (/^(member\/\w+\/(table|home)|company\/.*)$/.test(id)) wear(text); });
  /** What a kind has to say is the one beast's: whichever of them said it first. The next of that kind does as much, and lets it be. (The tall one in step and the
   *  quiet one both said "I’ll take your back. I’m quicker.", 12-26.) */
  const owns = (b, it) => { const who = b.id.startsWith('member/') && body.flag('company/whose')?.[it.slice(0, 24)]; return !who || who === b.id; };
  function speak(b, it, t, must) { if (worn(it) || !owns(b, it) || (ui.looking && !combat()?.inFight) || (dumb > 0 && !must)) return false; const ok = X.murmur?.({ id: `company/${b.id}/${it}`, who: b.id, text: it, r: 16, rank: 2, through: true, over: true, up: 1.3 * (b.K?.wear?.size || 1.1) }) !== false; if (ok && b.id.startsWith('member/')) body.flag('company/whose', { ...(body.flag('company/whose') || {}), [it.slice(0, 24)]: b.id }); b.said = X.time; quiet = 25 + Math.random() * 25; return ok; }
  /** What it shouts in a fight. One thing, the once, and in the next fight not that one again; and what she's been told three times she isn't told for another
   *  week. (Two of a kind have the one voice.) What it does, it does as often as it likes, and says nothing. */
  let bout = 0, calmT = 99, soft_ = false;
  function shout(b) {
    const l = b.lines.act, v = b.turns, key = `${b.id === WICK ? 'wick' : b.kind}/`; if (!l || v.bout === bout) return; const told = body.flag('company/shouts') || {}, week = body.s.weeks || 0;
    const times = (i) => { const [n, w] = told[key + i] || [0, 0]; return n < 3 ? n : week > w ? 0 : 9; }, i = l.map((_, k) => k).filter((k) => times(k) < 9 && owns(b, l[k]) && !(v.was === k && v.wasIn === bout - 1)).sort((p, q) => times(p) - times(q))[0];
    if (i === undefined || !speak(b, l[i])) return; v.bout = v.wasIn = bout; v.was = i; body.flag('company/shouts', { ...told, [key + i]: [times(i) + 1, week] });
  }
  bus.on('captain', (e) => { if (!e.on && e.won) { dumb = 40; if (hello) hello.t = Math.max(hello.t, 45); quiet = Math.max(quiet, 90); } }); // he's had his say, sitting there. Nobeast talks over it
  const rung = () => G.one('mercy/bell', 'state') === 'rung', quit = () => rung() || G.one('captain/tally', 'beaten') === 'status/yes'; // quit: there's nothing left to run from
  /** Does she see it clear of anybeast else, so that words over its head are its own? */
  function clear_(b) {
    if (!seen(b.pos)) return false; const c = camera.position, at = Math.atan2(b.pos.x - c.x, b.pos.z - c.z), d = Math.hypot(b.pos.x - c.x, b.pos.z - c.z);
    return ![...along.map((id) => all.get(id)).filter((o) => o && o !== b && o.rig?.root.visible).map((o) => o.pos), ...standing().map((q) => q.pos)].some((p) => { const e = Math.hypot(p.x - c.x, p.z - c.z); return Math.abs(diff(at, Math.atan2(p.x - c.x, p.z - c.z))) * Math.min(d, e) < 0.8; });
  }
  /** What one of them has to say of the bell: once, and once for all of its kind (two hedgehogs said it after one another). */
  const thanks = (b) => (b?.lines.after && ![...all.values()].some((q) => q.lines.after === b.lines.after && body.flag(`company/after/${q.id}`)) ? b.lines.after : '');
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
    for (const id of can) { const b = all.get(id); if (b.mode === 'gone' || (b.mode === 'stool' && (over || siege || body.flag(STOOL) !== 1))) b.mode = 'table'; if (id === BRACK && body.flag(STOOL) === 1 && b.mode === 'table' && !over && !siege && !along.includes(id)) stooled(b); if (along.includes(id) && !hurts()[id] && b.mode === 'table') arrive(b); }
    // begun somewhere further on (?from=beat8), with one who follows her already and nothing said here of who's walking with her: she'll have asked it, on the way
    if (!over && !G.log.length && !body.flag('company')) for (const id of can) if (along.length < slots && id.startsWith('member/') && G.one(id, 'follows') === PAGE) join(id);
    all.forEach((b, id) => { b.able = can.has(id); }); wickHome();
  }
  function wickHome() { const b = all.get(WICK), out = b && b.able && b.mode !== 'table'; if (out && !b.lent) { const l = X.sys.people?.lend?.(WICK); if (l) { b.lent = l; l.rig.root.visible = false; } } else if (!out && b?.lent) { b.lent = null; if (X.crews.asleep) owed = true; else X.sys.people?.giveBack?.(WICK); } }

  function join(id, itself = false) {
    const b = all.get(id) || meet(id); if (!b || hurts()[id]) return false;
    if (along.filter((x) => x !== id).length >= slots) return false; along = along.filter((x) => x !== id); // there's no room, and who sits down for it is hers to say (whoSits)
    if (id === BRACK && body.flag(STOOL)) body.flag(STOOL, 2);
    along = [...along, id]; body.flag('company', along); body.flag(`company/knows/${id}`, 1);
    const from = itself && fell.get(id); if (from) { body3(b); put(b, from, 0); b.mode = 'with'; } else arrive(b, itself); // it gets up from where it was sitting, if it was
    if (itself) hello = { b, t: 30 }; // once it has come up beside her, and whoever went down has been seen to
    wickHome(); bus.emit('company', { id, on: true }); return true;
  }
  /** It went home hurt, and she's come to where it's sitting and asked it. Up it gets: not what it was till she's rested, and up. (It said "Walk on together" and he sat there, 12-26.) */
  function gets(b) {
    const p = b.id === WICK ? null : (b.cpt ? b.cpt.restPos : b.pos).clone(), q = seats.get(b.id); hurt(b.id, false); arrive(b, true); if (p && q?.what === 'bench' && q.x < lib.table.x) p.set(q.x + 0.3, 0, lib.table.z - lib.table.len / 2 - 0.5); /* out from behind the table */
    const to = p && spot(b, p, false, way); if (to) put(b, to, 0.45); b.life = b.max * 0.6; say(b, 'back', 4, true); wickHome(); bus.emit('company', { id: b.id, on: true });
  }
  function stay(id) {
    along = along.filter((x) => x !== id); body.flag('company', along); const b = all.get(id); if (!b) return;
    if (!b.rig?.root.visible || b.mode === 'table') b.mode = 'table'; else { b.mode = 'home'; b.t = 0; } b.mv = b.in = null; wickHome(); bus.emit('company', { id, on: false });
  }
  // One that throws in with her comes up to her, says so, and waits by her for an answer (crews.js, leaving). If she walks off without one it goes home to the table,
  // and can be asked there like anybeast. (Till 12-26 it fell in by itself the moment there was room, wherever she was by then: "I never asked him! Did I?")
  const fell = new Map(), offers = (id) => { const q = X.crews.beasts.get(id); return q?.mode === 'leave' && q.follows && q.place === G.at() && all.get(id)?.able && !along.includes(id) ? q : null; }; // (fell: where it was standing when she answered)

  // ------------------------------------------------ getting about
  // Where she's been, for it to come after her by: a stair or a bridge she has walked, it can walk.
  const N = 40, crumbs = Array.from({ length: N }, () => V()); let cn = 0, airy = false, landed = 0; const came = V();
  const crumb = (i) => crumbs[((i % N) + N) % N];
  function trail(dt) {
    if ((hersT -= dt) <= 0) sound_();
    if (P.mode !== 'walk') { airy = true; return; }
    if (!P.grounded) return;
    if (airy) { airy = false; landed = 0; came.copy(P.pos); cn++; sound_(); crumb(cn).copy(P.pos); crumb(cn).deep = hers; for (const id of along) { const b = all.get(id); if (b?.mode === 'with' && (flat(b.pos, P.pos) > 5 || Math.abs(b.pos.y - P.pos.y) > 1.5)) { b.mode = 'after'; b.t = 0; } } }
    landed += dt; const d = crumb(cn).distanceToSquared(P.pos); if (d > 0.42) { cn++; sound_(); if (d > 16) for (const c of crumbs) { c.copy(P.pos); c.deep = hers; } else { crumb(cn).copy(P.pos); crumb(cn).deep = hers; } } // (put somewhere else outright: there's no trail to it)
  }
  // Water she isn't in herself is no place for it: over its ankles, and deeper than she's standing. Coming after her by the way she went (b.wade) it goes in as deep as
  // she did there. (The two of them stood in the Barrows moat behind a stone all the while she had an adder on her, 12-26.)
  const ANKLES = 0.2, DEEP = 0.72; let hers = 0, hersT = 0;
  const dry = (b) => Math.min(DEEP, Math.max(ANKLES, hers + 0.15, b?.wade || 0));
  function sound_() { const h = P.mode === 'walk' && X.floorBelow(P.pos.x, P.pos.y + 0.9, P.pos.z, 2), w = h ? lib.waterAt(P.pos.x, P.pos.z, h.point.y) : null; hersT = 0.2; hers = w === null || w === undefined ? 0 : Math.max(0, w - h.point.y); }
  function floorAt(x, y, z, deep = dry()) { const h = X.floorBelow(x, y + 1.1, z, 2.6); if (!h || Math.abs(h.face.normal.y) < 0.6) return null; const w = lib.waterAt(x, z, h.point.y); return w !== null && w !== undefined && w - h.point.y > deep ? null : h.point.y; }
  /** Is there ground to walk on all the way across from the one place to the other: no water, no drop, and no bank it would have to climb. */
  function level(p, y, q) { const dx = q.x - p.x, dz = q.z - p.z, n = Math.ceil(Math.hypot(dx, dz) / 0.9); for (let k = 1; k < n; k++) { const h = floorAt(p.x + (dx * k) / n, y, p.z + (dz * k) / n); if (h === null || Math.abs(h - y) > 0.85) return false; y = h; } return Math.abs(q.y - y) < 1.1; }
  const seen = (p) => { a_.set(p.x, p.y + 0.6, p.z).project(camera); return a_.z < 1 && Math.abs(a_.x) < 1.05 && Math.abs(a_.y) < 1.1; };
  function put(b, p, up = 0.45) { b.nook = b.in = b.asP = null; b.still = 0; b.posted = false; b.again = true; b.pos.copy(p); b.ground = p.y; b.vel.set(0, 0, 0); b.face = Math.atan2(P.pos.x - p.x, P.pos.z - p.z); b.ci = cn; b.under = 0; b.rise = up; b.mv = null; b.shown = true; }
  /** Somewhere to stand by p: p itself if she isn't on it, or round it. out: rather where she isn't looking. */
  function spot(b, p, out, v) {
    let best = null, bs = 1e9;
    for (let k = -1; k < 12; k++) {
      const r = k < 0 ? 0 : k < 6 ? 1.5 : 2.6, t = k * 1.05 + P.face, x = p.x + Math.sin(t) * r, z = p.z + Math.cos(t) * r; if (Math.hypot(x - P.pos.x, z - P.pos.z) < 1.05) continue; if (along.some((id) => { const o = all.get(id); return o && o !== b && o.mode === 'with' && Math.hypot(o.pos.x - x, o.pos.z - z) < 0.9; }) || byAnvil(x, z)) continue;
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

  function stands(b, ux, uz, far = 0.75) { if (b.wetT > 0) return true; /* (it's in the water: any way out of it will do) */ const y = floorAt(b.pos.x + ux * far, b.ground, b.pos.z + uz * far, dry(b)); return y !== null && y > b.ground - 1.3; }
  /** One step of its feet toward a point. Gives back how far off it still is. */
  function go(b, dt, x, z, fast, slow = 0.35) {
    let dx = x - b.pos.x, dz = z - b.pos.z; const d = Math.hypot(dx, dz); let sp = Math.min(fast, Math.max(0, d - slow) * 5); if (d > 1e-3) { dx /= d; dz /= d; }
    if (sp > 0.2) { b.okT -= dt; if (b.okT <= 0) { b.okT = 0.1; const far = Math.min(d, 0.2 + sp * 0.2); b.ok = stands(b, dx, dz) && (far < 1 || stands(b, dx, dz, far)); /* (at a run it looks further on) */ b.okSide = b.ok || stands(b, dz * b.side, -dx * b.side); if (!b.okSide) b.side *= -1; } if (!b.ok) { const t = dx; if (b.okSide) { dx = dz * b.side; dz = -t * b.side; sp *= 0.7; } else { sp = 0; b.pinned = (b.pinned || 0) + dt * 2; } } b.pinned = Math.max(0, (b.pinned || 0) - dt); }
    const k = 1 - Math.exp(-9 * dt); b.vel.x += (dx * sp - b.vel.x) * k; b.vel.z += (dz * sp - b.vel.z) * k; return d;
  }
  const depth = (x, h, z) => { const w = lib.waterAt(x, z, h.point.y); return w === null || w === undefined ? 0 : w - h.point.y; };
  function feet(b, dt) { // as a foe's (combat.js, move): along the ground, never through a wall
    const v = b.vel, p = b.pos; if (Math.hypot(v.x, v.z) < 0.04 && b.still > 0.3) { p.y = b.ground; return; }
    p.y = b.ground; v.y = 0; const wide = b.r, x = p.x, z = p.z; if (b.slim > 0) b.r = Math.min(wide, 0.28); X.collide(dt, b); b.r = wide; let h = X.floorBelow(p.x, p.y + 0.9, p.z, 3.4);
    if (h && !(b.under > 0) && (b.dep || 0) <= dry(b) && depth(p.x, h, p.z) > dry(b)) { // the lip of the water: along it, and not in, whatever sent it there
      const hx = X.floorBelow(p.x, p.y + 0.9, z, 3.4), hz = X.floorBelow(x, p.y + 0.9, p.z, 3.4); if (hx && depth(p.x, hx, z) <= dry(b)) { p.z = z; v.z = 0; h = hx; } else if (hz && depth(x, hz, p.z) <= dry(b)) { p.x = x; v.x = 0; h = hz; } else { p.x = x; p.z = z; v.x = v.z = 0; h = X.floorBelow(x, p.y + 0.9, z, 3.4); }
      b.pinned = (b.pinned || 0) + dt * 2;
    }
    if (h) { b.dep = Math.max(0, depth(p.x, h, p.z)); const y = Math.max(h.point.y, h.point.y + b.dep - 0.5); /* out of its depth, it swims */ b.ground = y > b.ground ? b.ground + (y - b.ground) * (1 - Math.exp(-22 * dt)) : Math.max(y, b.ground - 11 * dt); } p.y = b.ground; v.y = 0;
  }
  const slot = { x: 0, z: 0 }, ahead = V(0, 0, 1); // which way she's been going, taking her turns slowly
  /** A captain she's come up to, down or sitting. What's between the two of them isn't its business: it keeps clear of him, and of the way from her to him. */
  function quietly() { let to = null, bd = 5; sitters.length = 0; for (const c of X.sys.captains?.all?.values() || []) { const p = c.restAt === G.at() ? c.restPos : c.foe && !c.foe.alive ? c.foe.pos : null; if (!p || Math.abs(p.y - P.pos.y) > 2) continue; const d = flat(p, P.pos); if (d < 12) sitters.push({ pos: p, r: (c.m.def.r || 0.5) + 0.7 }); if (d < bd) { bd = d; to = Math.atan2(p.x - P.pos.x, p.z - P.pos.z); } } return to; }
  const mild = () => foes().filter((f) => f.alive && f.rig.root.visible && X.sys.gentle?.has?.(f)).map((f) => ({ pos: f.pos, r: f.r + 0.7 })); // whoever's put its spear down, and has something to eat: it was between the two of them a moment since
  const standing = () => [...X.crews.beasts].filter(([id, q]) => q.pos && q.f?.g?.visible && flat(q.pos, P.pos) < 9 && !all.get(id)?.rig?.root.visible).map(([, q]) => q); // whoever else is about
  const ANVIL = (() => { const q = lib.spots?.['npc/delve'], f = q?.face || 0; return q ? { pos: V(q.pos.x + Math.sin(f) * 0.72 + Math.cos(f) * 0.3, q.pos.y, q.pos.z + Math.cos(f) * 0.72 - Math.sin(f) * 0.3), r: 1.05 } : null; })(), byAnvil = (x, z) => (ANVIL && G.at() === LIBRARY ? Math.max(0, ANVIL.r - Math.hypot(x - ANVIL.pos.x, z - ANVIL.pos.z)) : 0); // (people.js, THINGS.anvil: it has no body, and one of them stood in it all through the casting)
  const sitters = [], aims = () => !!X.sys.sling?.aiming;
  const eye = () => Math.atan2(camera.position.x - P.pos.x, camera.position.z - P.pos.z); // which side of her the picture's taken from
  const veil = (t, w = 0.72) => Math.max(0, w - Math.abs(diff(eye(), t))); // how far a way from her is into the picture's
  // Where somebeast is always about to be, or to want something: the foot and the top of every way that isn't walked, and the gates.
  const WAYS = [...(lib.crossings || []).flatMap((c) => [c.foot, c.top]), ...(lib.hooks || []).flatMap((h) => [h.foot, h.top]), lib.rope?.topAt, lib.rope?.breakAt, lib.holloway?.vault?.from, lib.bank?.vault?.from, lib.lectern, ...(lib.gates || []).map((g) => g.p), ...Object.entries(lib.spots || {}).filter(([k]) => /^(hearth|tool|book|sign|mercy)\//.test(k)).map(([, q]) => q.pos)].filter(Boolean);
  const inWay = (x, y, z, r = 2) => WAYS.some((p) => Math.abs(p.y - y) < 2.2 && Math.hypot(p.x - x, p.z - z) < r);
  /** In a doorway, or a passage: something solid close by on both sides. */
  const tight = (x, y, z) => [0, 0.8, 1.57, 2.36].some((t) => [1, -1].every((k) => X.solidBetween(b_.set(x, y + 0.6, z), c_.set(x + Math.sin(t) * k * 1.05, y + 0.6, z + Math.cos(t) * k * 1.05))));
  const others = (b) => along.map((id) => all.get(id)).filter((o) => o && o !== b && o.mode === 'with');

  /** Behind her as she goes, one off each shoulder, and never on the line from her to whoever's watching. */
  function behind(b, i) {
    if (aims()) { const f = C.yaw + Math.PI, out = 1.35 + i * 1.05, bk = -0.1 - i * 0.3; slot.x = P.pos.x + Math.cos(f) * out - Math.sin(f) * bk; slot.z = P.pos.z - Math.sin(f) * out - Math.cos(f) * bk; return slot; } // the picture's over her right shoulder: off to her left
    const back = Math.atan2(-ahead.x, -ahead.z), was = b.ang ?? back, L = 2.05 + i * 0.35, s = others(b)[0]; let best = back, bs = 1e9;
    for (let k = -4; k <= 4; k++) { const t = back + k * 0.27, c = Math.abs(Math.abs(k * 0.27) - 0.62) + veil(t, b.cpt && !b.tail ? 0.95 : 0.72) * 7 + Math.abs(diff(was, t)) * 0.45 + (s ? Math.max(0, 1.1 - Math.abs(diff(t, s.ang ?? t + (i ? 0.1 : -0.1)))) * 2.5 : 0); if (c < bs) { bs = c; best = t; } }
    b.ang = best; slot.x = P.pos.x + Math.sin(best) * L; slot.z = P.pos.z + Math.cos(best) * L; return slot;
  }
  /** She has stopped. Somewhere near for it to wait, and to sit: out of the picture, out of what she's looking at, off any way on and out of any door, and leaving her a way back out. */
  function nook(b) {
    const f = b.from ?? P.face, room = b.tail ? 0.8 : 0, away = [...others(b).map((o) => o.nook || o.pos), ...sitters.map((q) => q.pos), ...standing().map((q) => q.pos)]; let best = null, bs = 1e9;
    const S = round_.shut, base = S ? Math.atan2(round_.x, round_.z) : f + Math.PI; // where there's one way out, it's outside
    for (let k = 0; k < (S ? 45 : 27); k++) {
      const r = (S ? 2.6 : 1.9) + room + (S ? (k % 5) * 0.8 : (k % 3) * 0.7), t = base + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * (S ? 0.08 : 0.24), x = P.pos.x + Math.sin(t) * r, z = P.pos.z + Math.cos(t) * r, v = veil(t), front = Math.max(0, 1 - Math.abs(diff(f, t)));
      let c = corks(x, z) + byAnvil(x, z) * 9 + Math.abs(r - 2.3 - room) * 0.4 + Math.hypot(x - b.pos.x, z - b.pos.z) * 0.3 + (v && 2 + v * 5) + (front && 2 + front * 3) + (inWay(x, P.pos.y, z) ? 4 : 0); for (const q of away) { const d = Math.hypot(q.x - x, q.z - z); if (d < 1.3 + room) c += (1.3 + room - d) * 5; }
      if (c >= bs) continue; const y = floorAt(x, P.pos.y, z); if (y === null || Math.abs(y - P.pos.y) > 0.75 || [0.3, 0.8].some((h) => X.solidBetween(b_.set(P.pos.x, P.pos.y + h, P.pos.z), c_.set(x, y + h, z)))) continue;
      if (tight(x, y, z)) c += 3; if (c < bs) { bs = c; best = (best || V()).set(x, y, z); }
    }
    return best;
  }
  /** Could it walk straight there: nothing in the way at its knees or its shoulders. */
  function open_(b, p) {
    const dx = p.x - b.pos.x, dz = p.z - b.pos.z, L = Math.hypot(dx, dz); if (L > 9 || Math.abs(p.y - b.ground) > 1.4) return false; if (L < 0.3) return true; const ux = (dz / L) * 0.26, uz = (-dx / L) * 0.26;
    if (L > 1.4 && !level(b.pos, b.ground, p)) return false; // (from one of her footprints to the next, it's as deep as it is)
    return ![[1, 0.35], [-1, 0.35], [0, 0.8]].some(([k, h]) => X.solidBetween(b_.set(b.pos.x + ux * k, b.ground + h, b.pos.z + uz * k), c_.set(p.x + ux * k, p.y + h, p.z + uz * k)));
  }
  // How much room there is about her, and if there's only the one way out, which way it is. (She was twice stood behind the hay with a friend in the gap)
  const round_ = { t: 0, shut: false, x: 0, z: 0 };
  function around(dt) {
    if ((round_.t -= dt) > 0) return; round_.t = 0.25; let n = 0, x = 0, z = 0;
    for (let k = 0; k < 12; k++) { const t = (k * TAU) / 12, ux = Math.sin(t), uz = Math.cos(t); if ([0.35, 0.9].some((h) => X.solidBetween(b_.set(P.pos.x, P.pos.y + h, P.pos.z), c_.set(P.pos.x + ux * 2.3, P.pos.y + h, P.pos.z + uz * 2.3)))) continue; if (floorAt(P.pos.x + ux * 1.5, P.pos.y, P.pos.z + uz * 1.5, DEEP) === null) continue; n++; x += ux; z += uz; }
    const L = Math.hypot(x, z); round_.shut = n > 0 && n <= 6 && L > 0.6; if (round_.shut) { round_.x = x / L; round_.z = z / L; }
  }
  // A stair, a bank, a wall's top or a lane: there's no room beside her, and whoever's at her heels is all the lens can see. So there they come after it: the lens goes by, and then they do.
  const strait = { t: 0, on: 0, n: 4 };
  function straits(dt) {
    strait.on = Math.max(0, strait.on - dt); if ((strait.t -= dt) > 0) return; strait.t = 0.15; const p = P.pos, q = crumb(cn - 4), L = flat(p, q), v = Math.hypot(P.vel.x, P.vel.z); if (P.mode !== 'walk' || cn < 5) return;
    const edge = (k) => { const x = p.x + ahead.z * k, z = p.z - ahead.x * k; if (X.solidBetween(b_.set(p.x, p.y + 0.7, p.z), c_.set(x, p.y + 0.7, z))) return true; const y = floorAt(x, p.y, z, DEEP); return y === null || Math.abs(y - p.y) > 0.9; };
    if ((L > 1 && L < 6 && Math.abs(p.y - q.y) > 0.22 * L) || ((v > 0.5 || strait.on > 0) && edge(1.35) && edge(-1.35))) strait.on = 0.9;
    const heels = Math.abs(diff(eye(), Math.atan2(-ahead.x, -ahead.z))) < 1; strait.n = heels ? Math.min(16, Math.ceil((flat(camera.position, p) + 1.7) / 0.65)) : 5; // (where she's looked at from the side, or from before, two or three paces will do)
  }
  /** How badly a place is in the only way out: 0 if it isn't, or there's another. */
  function corks(x, z) { if (!round_.shut) return 0; const dx = x - P.pos.x, dz = z - P.pos.z, on = dx * round_.x + dz * round_.z, by = Math.abs(dx * round_.z - dz * round_.x), d = Math.hypot(dx, dz); return Math.max(0, 2.5 - d) * 4 + (on > -0.5 && on < 5.5 ? Math.max(0, 1.3 - by) * 3 : 0) + (on < 0 ? 4 : 0); }
  /** She's coming at it. It's out from in front of her at once: to whichever side there's room; or if there's none, on out ahead of her; or if that's the wall, past her and out. */
  function aside(b, dt) {
    const v = Math.hypot(P.vel.x, P.vel.z); b.asT = (b.asT || 0) - dt; if (v < 0.5 || P.mode !== 'walk' || aims()) return false; const ux = P.vel.x / v, uz = P.vel.z / v, dx = b.pos.x - P.pos.x, dz = b.pos.z - P.pos.z, on = dx * ux + dz * uz, by = dx * uz - dz * ux, near = Math.max(1.7, v * 0.5);
    if (on < -0.25 || on > near || Math.abs(by) > 1 || Math.abs(b.ground - P.pos.y) > 1.2) { b.asP = null; return false; }
    if (!b.asP || b.asT <= 0) {
      b.asT = 0.4; const s = Math.sign(by) || b.side, ok = (x, z) => { const y = floorAt(x, b.ground, z); return y !== null && Math.abs(y - b.ground) < 0.8 && open_(b, d_.set(x, y, z)); }; let to = null, bs = 1e9;
      for (const [a, w, c] of [[on + 0.4, s * 1.55, 0], [on + 0.4, -s * 1.55, 1], [on - 0.6, s * 1.6, 0.6], [on + 2.4, s * 0.9, 1.6], [on + 2.6, 0, 2], [-1.4, s * 0.8, 4], [-1.6, -s * 0.8, 4.2]]) { const x = P.pos.x + ux * a + uz * w, z = P.pos.z + uz * a - ux * w; if (c + corks(x, z) * 0.4 >= bs || !ok(x, z)) continue; bs = c + corks(x, z) * 0.4; to = V(x, 0, z); }
      b.asP = to || V(b.pos.x + ux * 2, 0, b.pos.z + uz * 2);
    }
    b.nook = b.in = null; b.ci = cn; go(b, dt, b.asP.x, b.asP.z, Math.max(6.5, v + 2.6), 0.05); b.face = turnTo(b.face, Math.atan2(-dx, -dz), dt * 8); return true;
  }
  /** Words are being had. It stands well off from the two of them, and not between them and whoever's watching. */
  function off(b, i, dt) {
    const fx = Math.sin(P.face), fz = Math.cos(P.face), c = camera.position, seg = (x, z, ax, az, bx, bz) => { const lx = bx - ax, lz = bz - az, k = clamp(((x - ax) * lx + (z - az) * lz) / (lx * lx + lz * lz || 1)); return Math.hypot(x - ax - lx * k, z - az - lz * k); };
    const mx = P.pos.x + fx * 0.9, mz = P.pos.z + fz * 0.9, bad = (x, z) => Math.max(0, 2.2 - seg(x, z, P.pos.x, P.pos.z, P.pos.x + fx * 1.8, P.pos.z + fz * 1.8)) * 3 + (Math.hypot(c.x - mx, c.z - mz) < 9 ? Math.max(0, 0.95 - seg(x, z, c.x, c.z, mx, mz)) * 4 : 0) + byAnvil(x, z) * 4;
    b.offT = (b.offT || 0) - dt; if (b.offT <= 0) { b.offT = 0.4; const q = b.offP || b.pos; if (bad(q.x, q.z) > 0.05) {
      let best = null, bs = 1e9; for (let k = 0; k < 36; k++) { const R = 2.8 + (k % 3) * 0.8, t = P.face + Math.PI + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.18, x = P.pos.x + Math.sin(t) * R, z = P.pos.z + Math.cos(t) * R; let w = bad(x, z) * 3 + Math.hypot(x - b.pos.x, z - b.pos.z) * 0.4 + corks(x, z) * 0.3; for (const o of others(b)) w += Math.max(0, 1.2 - Math.hypot((o.offP || o.pos).x - x, (o.offP || o.pos).z - z)) * 4;
        if (w >= bs) continue; const y = floorAt(x, P.pos.y, z); if (y === null || Math.abs(y - P.pos.y) > 1 || X.solidBetween(b_.set(P.pos.x, P.pos.y + 0.7, P.pos.z), c_.set(x, y + 0.7, z))) continue; bs = w; best = V(x, y, z); }
      if (best && bs < bad(q.x, q.z) * 3) b.offP = best; } }
    if (!b.offP) return false; const dx = b.offP.x - b.pos.x, dz = b.offP.z - b.pos.z, d = Math.hypot(dx, dz); if (d < 0.08) return false;
    const k = Math.min(1, (4.6 * dt) / d); b.pos.x += dx * k; b.pos.z += dz * k; b.pos.y += (b.offP.y - b.pos.y) * k; b.ground = b.pos.y; b.s.speed = 4; b.s.run = 0.7; b.face = turnTo(b.face, Math.atan2(dx, dz), dt * 12); b.nook = b.offP; return true;
  }
  function follow(b, dt, i, fight) {
    const d = flat(b.pos, P.pos), dy = Math.abs(b.ground - P.pos.y), sp = X.speed || 0, going = sp > 0.5;
    b.seesT -= dt; if (b.seesT <= 0) { b.seesT = 0.2; b.clear = dy < 0.8 && d < (fight ? 11 : 7) && !X.solidBetween(b_.set(b.pos.x, b.pos.y + 0.7, b.pos.z), c_.set(P.pos.x, P.pos.y + 0.7, P.pos.z)) && level(b.pos, b.ground, P.pos); } // (to see her over a moat isn't to be able to get to her)
    b.from = quietly(); const at = Math.atan2(b.pos.x - P.pos.x, b.pos.z - P.pos.z);
    let to = null, fast = Math.max(3.8, sp + 1.6) + clamp((d - 4.5) * 0.7, 0, 3), off;
    b.jam -= dt; b.gotT -= dt; if (b.nook && !going) { b.gotT = 0.4; b.got.copy(b.pos); } else if (b.gotT <= 0) { // it wants to be somewhere and it isn't getting there: up against a table's end, or a post. The way she went, then, and round whatever it is by one side or the other
      const held = b.want > 1 && flat(b.pos, b.got) < 0.35; b.gotT = 0.4; b.got.copy(b.pos); if (held) { b.jam = 1.8; b.dodge = 0.45; b.side *= -1; b.eyeT = 0; b.ci = Math.max(1, cn - N + 5); }
    }
    b.idle = going ? 0 : b.idle + dt; b.roam = going ? b.roam + dt : 0; const file = strait.on > 0 && !fight && !aims(); if (file) b.nook = null;
    if (b.clear && b.jam <= 0 && fight) { b.nook = null; b.ci = cn; const q = post(b, dt, i); b.want = off = go(b, dt, q.x, q.z, 5.2, 0.25); return d; }
    if (b.clear && b.jam <= 0 && !going && !file) { // she has stopped, and in a moment so has it
      b.ci = cn; b.met = 0; if (aims()) { const q = behind(b, i); go(b, dt, q.x, q.z, 4, 0.3); b.nook = null; return d; }
      if (b.nook && (flat(b.nook, P.pos) > (round_.shut ? 7 : 4) + (b.tail ? 0.8 : 0) || flat(b.nook, P.pos) < (round_.shut ? 1.5 : 1) || (round_.shut && b.idle > 0.3 && !b.corked && corks(b.nook.x, b.nook.z) > 0.8))) b.nook = null;
      b.shut = b.nook && b.idle > 1 && veil(Math.atan2(b.nook.x - P.pos.x, b.nook.z - P.pos.z)) > 0.25 ? (b.shut || 0) + dt : 0; if (b.shut > 1.4) { b.nook = null; b.shut = 0; } // she has turned to look round, and it's sat in the middle of it
      if (!b.nook && b.idle > 0.3) { b.nook = nook(b) || b.pos.clone(); b.corked = corks(b.nook.x, b.nook.z) > 0.8; /* (there's nowhere better: it doesn't keep asking) */ b.slowly = b.still > 2; b.late = 0; }
      if (b.nook) { if (flat(b.nook, b.pos) > 0.4 && (b.late += dt) > 2.8) b.nook = b.pos.clone(); /* there was something in the way: here will do */ go(b, dt, b.nook.x, b.nook.z, b.slowly ? 1.8 : 3.4, 0.12); } else go(b, dt, b.pos.x, b.pos.z, 0); return d;
    }
    if (b.nook && going) { // a step or two of hers isn't leaving: it lets her come up to it, and gets up when she's off, or when it's where she's putting her feet
      const over = Math.abs(diff(Math.atan2(ahead.x, ahead.z), at)) < 0.9 && d < 0.95; if (flat(b.nook, P.pos) < 3.6 + (b.tail ? 0.8 : 0) && !over && b.clear && !aims()) { b.ci = cn; go(b, dt, b.nook.x, b.nook.z, 2, 0.12); return d; } b.nook = null;
    }
    if (b.clear && b.jam <= 0 && !file) {
      const q = behind(b, i); b.freeT -= dt; if (b.freeT <= 0) { b.freeT = 0.15; const y = floorAt(q.x, P.pos.y, q.z); b.free = y !== null && Math.abs(y - P.pos.y) < 0.9 && !X.solidBetween(b_.set(P.pos.x, P.pos.y + 0.6, P.pos.z), c_.set(q.x, y + 0.6, q.z)); }
      if (b.free) { b.ci = cn; to = q; off = go(b, dt, to.x, to.z, fast, 0.3); }
    }
    if (!to) { // out of sight of her, or there's only room for one at a time: by the way she went, and in a file
      const last = file ? cn - strait.n - i * 2 : b.clear && b.jam <= 0 ? cn - 3 - i * 2 : cn; b.eyeT = (b.eyeT || 0) - dt; if (b.eyeT <= 0) { b.eyeT = 0.3; let k = last; const k0 = Math.max(1, b.ci, cn - N + 5); while (k > k0 && !open_(b, crumb(k))) k -= k > last - 8 ? 1 : 3; b.ci = Math.max(k, k0); } // for the furthest along it that it can walk straight to
      if (b.ci > last) off = go(b, dt, b.pos.x, b.pos.z, 0) * 0; else {
        if (b.ci < last && flat(b.pos, crumb(b.ci)) < 0.6) b.ci++; const q = crumb(b.ci); b.wade = Math.max(q.deep || 0, crumb(b.ci - 1).deep || 0) + 0.15; fast = Math.max(5.2, sp + 2.2) + clamp((d - 4.5) * 0.7, 0, 3); const w = (b.dodge -= dt) > 0 ? b.side : 0; b.slim = 0.2;
        off = go(b, dt, q.x + (q.z - b.pos.z) * w * 2, q.z - (q.x - b.pos.x) * w * 2, fast, b.ci === cn ? 0.9 : b.ci >= last ? 0.2 : -1.2); } // (not slowing for each)
    }
    b.want = off || 0; b.slim -= dt;
    return d;
  }

  // ------------------------------------------------ and it finds its own way
  /** Can she see it there: in the picture, and nothing standing before it? */
  const shown = (p) => seen(p) && !X.solidBetween(b_.copy(camera.position), c_.set(p.x, p.y + 0.8, p.z));
  /** The nearest place behind her, by the way she came, that the lens hasn't in it. */
  function backstage(b, v) { for (const n of [4, 7, 10, 13, 17, 22]) { const p = spot(b, crumb(cn - n), true, v); if (p && !shown(p)) return p; } return null; }
  /** Out of the water, or off the side of a bank there's no walking on, by the nearest ground there is; and rather on the side she is. */
  function ashore(b, dt) {
    if ((b.shoreT -= dt) <= 0) { b.shoreT = 0.5; let bs = 1e9; b.shore = null; for (let k = 0; k < 16; k++) for (const r of [0.7, 1.4, 2.2, 3.2, 4.4]) { const x = b.pos.x + Math.sin(k * 0.393) * r, z = b.pos.z + Math.cos(k * 0.393) * r, y = floorAt(x, b.ground + 0.4, z); if (y === null || X.solidBetween(b_.set(b.pos.x, b.ground + 1.4, b.pos.z), c_.set(x, y + 0.6, z))) continue; const s = r + Math.hypot(x - P.pos.x, z - P.pos.z) * 0.4; if (s < bs) { bs = s; (b.shore ||= V()).set(x, y, z); } break; } }
    if (!b.shore) return false; const d = flat(b.shore, b.pos); if (d < 1.5) { const k = Math.min(1, (3.4 * dt) / Math.max(d, 0.01)); b.haul = 0.1; b.vel.set(0, 0, 0); b.face = turnTo(b.face, Math.atan2(b.shore.x - b.pos.x, b.shore.z - b.pos.z), dt * 12); b.pos.lerp(b.shore, k); b.ground = b.pos.y; b.act.a = 'rise'; b.act.k = clamp(1 - d); b.s.act = b.act; if (k >= 1 || d < 0.08) { b.dep = b.wetT = b.haul = b.pinned = 0; b.shoreT = 0; } return true; } // (up over it on its paws)
    go(b, dt, b.shore.x, b.shore.z, 4.4, -0.6); b.face = turnTo(b.face, Math.atan2(b.vel.x, b.vel.z), dt * 9); return true;
  }
  /**
   * Whatever it was about, it's to be with her. In water she isn't in, or cut off from her, or no nearer than it was a moment ago, it lets go of what it was doing and
   * comes round by the way she went; and if that hasn't brought it, it's behind her again, where she isn't looking (Jason, decision 60). Gives back true while it's coming.
   */
  function strays(b, dt, fight) {
    const d = flat(b.pos, P.pos), wet = b.dep > dry(b) + 0.05, near = strait.on > 0 && !fight ? strait.n * 0.65 + 3 : fight ? 11 : 6.5; b.wetT = wet ? b.wetT + dt : 0;
    if (!wet && d < near && (b.clear || (strait.on > 0 && !fight) || d < 1.6)) { b.best = 99; b.noT = 0; b.coming = b.hauls = false; return false; }
    if (d < b.best - 0.7) { b.best = d; b.noT = Math.max(0, b.noT - 1); } b.noT += dt * (d > 3 && Math.hypot(b.vel.x, b.vel.z) < 0.5 ? 2 : 1);
    if (!b.coming && (b.wetT > 0.5 || b.noT > 1)) { b.coming = true; b.in = b.guards = b.nook = b.takes = null; b.posted = false; }
    const far = d > 26 || Math.abs(b.ground - P.pos.y) > 3.2; if (b.noT > 3 || b.wetT > 2 || (b.noT > 0.7 && d > 8) || far) {
      const hid = far || !shown(b.pos), late = b.noT > 6 || b.wetT > 4, p = hid || late ? backstage(b, way) || (late || d > 26 ? spot(b, P.pos, true, way) || crumb(cn - 1) : null) : null; // (nowhere she can't see: at her side, then, as if it had just got up)
      if (p && (late || far || wet || !b.clear || flat(p, P.pos) < d - 1.5)) { put(b, p, shown(p) ? 0.45 : 0); b.best = 99; b.noT = b.wetT = b.dep = 0; b.coming = false; b.clear = false; b.seesT = 0; return true; }
    }
    if ((b.wetT > 0.3 || (b.pinned > 0.35 && b.noT > 0.5) || b.haul > 0) && ashore(b, dt)) { b.hauls = true; return true; } b.hauls = false; if (b.coming) b.jam = Math.max(b.jam, 0.1); return b.coming;
  }

  // ------------------------------------------------ she's holding still, and nobeast has seen her
  const hide = { on: false, t: 0, askT: 0, at: V() };
  /** Is there a beast about that would come for her, and hasn't seen her? (Twice they went for a crew she'd stopped to watch, and spoiled it.) */
  function hiding(dt) {
    const c = combat(), me = c?.me; hide.t = along.length && P.mode === 'walk' && P.grounded && body.alive && (X.speed || 0) < 0.4 && (!me || (me.st === 'free' && !me.guard)) ? hide.t + dt : 0;
    if (hide.t < (hide.on ? 0 : c?.inFight ? 0.8 : 0.35) || !hide.t || X.crews.chased || X.crews.fought || duel()) { hide.on = false; return; }
    if ((hide.askT -= dt) > 0) return; hide.askT = 0.2; let bd = 27, seen_ = false; const look = (p, up) => !X.solidBetween(b_.set(p.x, p.y + up, p.z), c_.set(P.pos.x, P.pos.y + 0.7, P.pos.z));
    for (const p of X.crews.about) { const d = flat(p, P.pos); if (d < bd) { bd = d; hide.at.copy(p); } }
    for (const f of foes()) { if (!f.alive || f.calm || Math.abs(f.pos.y - P.pos.y) > 9) continue; const d = flat(f.pos, P.pos); if (f.on && (d < 4 || (d < 22 && look(f.pos, 0.9)))) { seen_ = true; break; } if (d < Math.min(bd, 22)) { bd = d; hide.at.copy(f.pos); } }
    hide.on = !seen_ && bd < 26.9;
  }
  /** Down where it is, and small, with its eyes where hers are. It only shifts if it's in the picture's way, or she's stood in it. */
  function low(b, dt) {
    const d = flat(b.pos, P.pos); if (d > 5.5 || Math.abs(b.ground - P.pos.y) > 2) return false; // (it isn't up with her yet)
    if (!b.lies || !b.nook) { b.lies = true; b.in = b.guards = null; b.posted = false; b.nook = (d < 0.9 || corks(b.pos.x, b.pos.z) > 0.8 || veil(Math.atan2(b.pos.x - P.pos.x, b.pos.z - P.pos.z)) > 0.3 ? nook(b) : null) || b.pos.clone(); b.late = 0; }
    if (flat(b.nook, b.pos) > 0.4 && (b.late += dt) > 2) b.nook = b.pos.clone(); go(b, dt, b.nook.x, b.nook.z, 1.9, 0.12); b.ci = cn; b.idle += dt;
    if (Math.hypot(b.vel.x, b.vel.z) > 0.5) { b.face = turnTo(b.face, Math.atan2(b.vel.x, b.vel.z), dt * 7); b.still = 0; return true; }
    b.still += dt; const q = diff(b.face, Math.atan2(hide.at.x - b.pos.x, hide.at.z - b.pos.z)); if (Math.abs(q) > 0.8) b.face += clamp(q, -1, 1) * dt * 3; b.s.look = clamp(q, -1, 1); b.act.a = 'sit'; b.s.act = b.act; return true;
  }

  // ------------------------------------------------ in a fight: where each stands to it, and what it does from there
  const fighting = (f) => f.alive && f.on && !f.calm, need = () => /^(drink|stagger|down)$/.test(combat().me.st) || !!combat().me.spent;
  const duel = () => (X.sys.captains?.fighting ? foes().find((f) => f.boss && fighting(f)) || null : null);
  /** The beast the trouble's about: the one she's watching, or the nearest that's up. */
  function trouble() { let f = X.lock?.alive && fighting(X.lock) ? X.lock : null, bd = 14; if (!f) for (const q of foes()) if (fighting(q) && flat(q.pos, P.pos) < bd) { bd = flat(q.pos, P.pos); f = q; } return f; }
  const from_ = (f, p) => Math.atan2(p.x - f.pos.x, p.z - f.pos.z);
  const inShot = (t) => Math.max(0, Math.abs(t) - 0.6) * 3 + Math.max(0, 0.24 - Math.abs(t)) * 8; // to one side of the picture, and in it
  /** Past the beast from her, a little to one side: a loose half-ring, with her way back left open. Against a captain, right back at the edge of his ground, behind neither of them. */
  function post(b, dt, i) {
    const f = trouble(), big = duel(); if (!f) { slot.x = b.pos.x; slot.z = b.pos.z; return slot; }
    b.postT -= dt; const h = from_(f, P.pos), n = b.k || 0, A = big && lib.arenas[G.at()]; b.post ||= V();
    if (b.kind === 'hedgehog') { if (b.postT <= 0 || b.postF !== f) { b.postT = 0.3; front(b, f); } return skirt(b, b.post); }
    if (b.postT <= 0 || b.postF !== f) {
      b.postT = 0.4 + Math.random() * 0.2; b.postF = f; let bs = 1e9; const c = A && flat(A.center, big.pos) < A.r + 3 ? A : null, lens = eye(), out = h, wasX = b.post.x, wasZ = b.post.z, had = b.posted && flat(b.post, b.pos) < 3;
      for (let k = 0; k < 14; k++) {
        const t = big ? (k / 14) * TAU : h + Math.PI + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.24, R = big ? (c ? c.r - 0.2 - (k % 2) * 0.5 : 6.4) : f.r + 2.3 + (n % 2) * 0.5 + (k % 3) * 0.35, o = big && c ? c.center : f.pos, x = o.x + Math.sin(t) * R, z = o.z + Math.cos(t) * R;
        const u = Math.atan2(x - P.pos.x, z - P.pos.z), d = Math.hypot(x - P.pos.x, z - P.pos.z), e = Math.hypot(x - f.pos.x, z - f.pos.z);
        let c_t = Math.hypot(x - b.pos.x, z - b.pos.z) * 0.22 + (had ? Math.hypot(x - wasX, z - wasZ) * 0.2 : 0) + Math.max(0, 0.6 - Math.abs(diff(lens, u))) * 6 + Math.max(0, 0.8 - Math.abs(diff(out, u))) * 5 + Math.max(0, (big ? 4 : 2.6) - d) * 2 + Math.max(0, (big ? 5 : 1.6) - e) * 2 + (big || Math.abs(diff(h, t)) > 1.4 ? 0 : 3) + corks(x, z) + (inWay(x, P.pos.y, z) ? 2 : 0) + (big && b.kind === 'vole' && X.time > (b.bow || 0) - 3 ? inShot(diff(lens + Math.PI, u)) : 0);
        for (const q of bodies()) if (q !== b) { const w = q.post && q.posted ? q.post : q.pos, g = Math.hypot(w.x - x, w.z - z); if (g < 1.1) c_t += (1.1 - g) * 4; } for (const q of foes()) if (q !== f && fighting(q)) { const g = Math.hypot(q.pos.x - x, q.pos.z - z); if (g < 1.6) c_t += (1.6 - g) * 3; }
        if (c_t >= bs) continue; const y = floorAt(x, f.ground, z); if (y === null || Math.abs(y - b.ground) > 1.3 || X.solidBetween(b_.set(b.pos.x, b.ground + 0.7, b.pos.z), d_.set(x, y + 0.7, z))) continue; bs = c_t; b.post.set(x, y, z); b.posted = true;
      }
      if (bs === 1e9) { b.posted = false; b.post.copy(b.pos); } // no room to: it stays where it is
    }
    slot.x = b.post.x; slot.z = b.post.z;
    if (A && flat(b.post, b.pos) > 2.5) { const o = A.center, a0 = Math.atan2(b.pos.x - o.x, b.pos.z - o.z), w = diff(a0, Math.atan2(b.post.x - o.x, b.post.z - o.z)), R = Math.max(flat(b.post, o), Math.min(A.r, flat(b.pos, o))); if (Math.abs(w) > 0.7) { slot.x = o.x + Math.sin(a0 + Math.sign(w) * 0.5) * R; slot.z = o.z + Math.cos(a0 + Math.sign(w) * 0.5) * R; } } // round his ground, not across it
    return A ? slot : skirt(b, slot);
  }
  /** The hedgehog's place: a step before her and off to one side, so that she can see what's coming and he's nearer to it. Never on the line from the lens to her, or from her to the one she's on. */
  function front(b, f) {
    const h = Math.atan2(f.pos.x - P.pos.x, f.pos.z - P.pos.z), e = eye(), D = flat(f.pos, P.pos), had = b.posted && b.postF === f; let bs = 1e9; b.postF = f;
    for (let k = 0; k < 12; k++) {
      const t = h + (k % 2 ? 1 : -1) * (0.95 + (k >> 2) * 0.28), R = (f.boss ? 2.6 : 1.9) + ((k >> 1) % 2) * 0.5, x = P.pos.x + Math.sin(t) * R, z = P.pos.z + Math.cos(t) * R, g = Math.hypot(x - f.pos.x, z - f.pos.z);
      let c = Math.hypot(x - b.pos.x, z - b.pos.z) * 0.3 + (had ? Math.hypot(x - b.post.x, z - b.post.z) * 0.25 : 0) + veil(t, 0.62) * 8 + Math.max(0, 0.5 - Math.abs(diff(e + Math.PI, t))) * 3 + Math.max(0, f.r + 1.5 - g) * 3 + (D < 3 && Math.abs(diff(h, t)) < 0.8 ? 3 : 0) + (k >> 2) * 0.2;
      for (const q of bodies()) if (q !== b) c += Math.max(0, 1.1 - Math.hypot(q.pos.x - x, q.pos.z - z)) * 4;
      if (c >= bs) continue; const y = floorAt(x, P.pos.y, z); if (y === null || Math.abs(y - P.pos.y) > 0.9 || X.solidBetween(b_.set(P.pos.x, P.pos.y + 0.7, P.pos.z), d_.set(x, y + 0.7, z))) continue; bs = c; b.post.set(x, y, z);
    }
    b.posted = bs < 1e9; if (!b.posted) b.post.copy(b.pos);
  }
  /** Not through the two of them: if she and the one she's on are between it and where it's going, it goes round the nearer end. */
  function skirt(b, to) {
    const f = trouble(); if (!f) return to; const L = flat(f.pos, P.pos) || 1; if (L > 6) return to; const ux = (f.pos.x - P.pos.x) / L, uz = (f.pos.z - P.pos.z) / L, on = (p) => (p.x - P.pos.x) * ux + (p.z - P.pos.z) * uz, by = (p) => (p.x - P.pos.x) * uz - (p.z - P.pos.z) * ux;
    const a = by(b.pos), c = by(to), i = on(b.pos), j = on(to); if (a * c >= 0) return to; const m = i + ((j - i) * a) / (a - c); if (m < -0.9 || m > L + f.r + 0.9) return to; // (it would go by behind her, or behind him)
    const near = i + j < L ? -1.5 : L + f.r + 1.4, s = Math.abs(i - near) < 0.8 ? Math.sign(c) * 0.9 : Math.sign(a) * 0.7; slot.x = P.pos.x + ux * near + uz * s; slot.z = P.pos.z + uz * near - ux * s; return slot;
  }
  const bodies = () => along.map((id) => all.get(id)).filter((b) => b?.mode === 'with').flatMap((b) => (b.tail ? [b, ...b.tail] : [b]));
  const crewed = (f) => (f.node || '').startsWith('member/'); // Tally's own. Till she stands up to them they're only after the scruff of her neck, and nobeast draws blood over that
  /** In from the side while the beast has its eyes on her, one knock, and out again. Never while it's winding up, never between the two of them, never more than two in there together, and against a captain only when she wants the time. */
  function knock(b, dt) {
    const big = duel(), low = (f) => !(f.landing() > 0.45) || (f.alt || 0) > 1.3 || Math.abs(f.ground - b.ground) > 1.6; let f = b.in; b.inT += dt;
    if (f && (!fighting(f) || low(f) || b.inT > 2.4 || flat(f.pos, P.pos) > 9)) { b.in = null; b.cd = Math.max(b.cd, 0.6); return false; }
    if (!f) {
      if (big) { b.wait_ = b.waitF === big ? (b.wait_ || 0) + dt : Math.random() * 3; b.waitF = big; } const due = big && b.wait_ > WAITS && big.life > big.maxLife * LEAVE; // (it doesn't stand there all day, either. The last of him's hers)
      if (b.cd > 0 || (big && !need() && !due) || (big && b.kind === 'vole') /* it has a bow */ || bodies().filter((q) => q.in || q.mv).length > 1) return false; let bs = 9; const n = foes().filter(fighting).length;
      for (const q of foes()) { if (!fighting(q) || low(q) || (big && !q.boss)) continue; const c = flat(q.pos, b.pos) * 0.6 + flat(q.pos, P.pos) * 0.4 + (q === X.lock && n > 1 ? 1.5 : 0) + (q.life <= q.maxLife * LEAVE ? 2 : 0); if (c < bs) { bs = c; f = q; } }
      if (!f) return false; b.in = f; b.inT = 0;
    }
    const h = from_(f, P.pos), q = diff(h, from_(f, b.pos)), s = Math.sign(q) || b.side || 1, H = b.hands, w = f.r + b.r + 0.35, k = h + s * clamp(Math.abs(q), 1.25, 2.6), d = flat(f.pos, b.pos), wide = Math.abs(q) < 1 ? w + 0.9 : w; // round to the side of it first, if it has to
    go(b, dt, f.pos.x + Math.sin(k) * wide, f.pos.z + Math.cos(k) * wide, big ? 8.4 : 6.4, 0.05); b.at = f; b.face = turnTo(b.face, Math.atan2(f.pos.x - b.pos.x, f.pos.z - b.pos.z), dt * 11);
    if (d < w + 0.4 && Math.abs(q) > 1.2) { // (a knock in the face only sets it off: combat.js, struck)
      const hers = big || f === X.lock || foes().filter(fighting).length < 2; b.in = null; b.wait_ = -5; /* and longer before the next */ b.cd = H.cd * (big ? 1.7 : hers ? 1 : 0.6) * (0.85 + Math.random() * 0.3); // the one she's on, it leaves where she can reach it; any other, it keeps off her
      start(b, b.blow?.sw || H.sw, H.heavy ? 0.42 : 0.2, 0.12, H.heavy ? 0.55 : 0.3, () => { combat().fx.swoosh(b.blow?.sw || H.sw, b.pos, b.face, w + 0.3, { y: b.rig.height * 0.5 }); if (f.alive && flat(f.pos, b.pos) < w + 0.9) hits(b, f, H.dmg, { heavy: !!H.heavy, poise: H.poise || (big ? 14 : hers ? 9 : 22), knock: hers ? 0.8 : 5.5, stun: hers ? 0 : 0.9 }); });
    }
    return true;
  }

  // ------------------------------------------------ its one thing. Each gives back true while it has the beast's feet
  const start = (b, a, w, act, r, on) => { b.mv = { a, w, act, r, on, t: 0, done: false }; };
  /** While she hasn't struck anybeast in this bout, nor do they (Jason, 12-26: her friends follow her lead). What each does instead is below (DEEDS). */
  let led = false; const meek = () => !led && !foes().some((f) => f.hers && f.on);
  /** A blow of its own, and never the last of anybeast: that far down, or if she hasn't struck, it's only a shove. Every blow of a friend's goes out by this one door. */
  const hits = (b, f, dmg, o, least = 1) => { const most = f.life - f.maxLife * LEAVE; if (meek() || (crewed(f) && !X.crews.fought) || most < least) { f.push(Math.atan2(f.pos.x - b.pos.x, f.pos.z - b.pos.z), f.boss ? 1 : 5); if (meek()) f.jolt = 0; return; } return combat().strike(f, clamp(most, 0, dmg), { from: b.pos, by: `friend/${b.kind}`, ...o }); };
  /** One arrow, with a pale streak after it. How much is left to her is asked when it lands: she may have cut it since. */
  const streak = { m: null, o: null, from: V() };
  function loose(b, f, sp, dmg, o, looks = 0) {
    if (!f.alive) return; const p = V(b.pos.x + Math.sin(b.face) * 0.4, b.pos.y + 0.85, b.pos.z + Math.cos(b.face) * 0.4), T = flat(f.pos, p) / sp; c_.set(f.pos.x + f.vel.x * T, f.pos.y + f.tall * 0.45 + (f.altT - f.alt) * Math.min(1, T * 3), f.pos.z + f.vel.z * T).sub(p).setLength(sp);
    streak.o = combat().fx.shot({ kind: 'arrow', side: 'page', by: 'friend/vole', pos: p, vel: c_.clone(), dmg: 0, onHit: (q) => { const r = hits(b, q, dmg, o, -1e9); if (looks && q === f) turnsTo(q, b, looks); return r; }, life: 1.6 }); streak.d = streak.o.d; streak.f = f.alt > 1.1 ? null : f; streak.from.copy(p); bus.emit('loose', { foe: null, kind: 'arrow', by: b.id });
  }
  function streaks(dt) {
    const o = streak.o; if (o && (!o.on || o.d !== streak.d)) streak.o = null; if (!streak.o) { if (streak.m) streak.m.visible = false; return; }
    if (!streak.m) { const q = new THREE.BoxGeometry(0.07, 0.07, 1); q.translate(0, 0, -0.5); scene.add(streak.m = new THREE.Mesh(q, new THREE.MeshBasicMaterial({ color: 0xfff2cc, transparent: true, opacity: 0.75, depthWrite: false, fog: false }))); }
    const f = streak.f, m = streak.m; if (f?.alive) { const v = o.v.length(); o.v.lerp(d_.set(f.pos.x, f.pos.y + f.tall * 0.45, f.pos.z).sub(o.p).setLength(v), 1 - Math.exp(-dt * 6)).setLength(v); } // (it's a good shot: a captain who only sidesteps still has it)
    m.visible = true; m.position.copy(o.p); m.scale.z = Math.min(3.2, o.p.distanceTo(streak.from)); m.lookAt(d_.copy(o.p).add(o.v));
  }
  /** At a captain on his feet. It gets to where she can see it (post), and draws, and lets go; and if she won't look that way it doesn't wait for ever. Never through her. */
  function arrow(b, dt, f) {
    if (X.time - (b.dueT ?? -99) > 4) b.bow = Math.max(b.bow || 0, X.time + 1.5); b.dueT = X.time; const late = X.time - b.bow, now_ = need(); if (late < 0 || f.unseen || f.life <= f.maxLife * LEAVE || (!now_ && late < 5 && !(f.mv?.st === 'w' && f.landing() > 0.5))) return false; /* it holds it for when he's got his arm up, or she's got the flask to her mouth */ const u = Math.atan2(f.pos.x - b.pos.x, f.pos.z - b.pos.z), dx = P.pos.x - b.pos.x, dz = P.pos.z - b.pos.z, on = dx * Math.sin(u) + dz * Math.cos(u), by = Math.abs(dx * Math.cos(u) - dz * Math.sin(u));
    if ((!seen(b.pos) && late < 5) || (on > 0 && on < flat(f.pos, b.pos) + 1 && by < 0.9) || Math.hypot(b.vel.x, b.vel.z) > 1.2 && late < 7 && !now_ || X.solidBetween(b_.set(b.pos.x, b.pos.y + 0.9, b.pos.z), c_.set(f.pos.x, f.pos.y + f.tall * 0.5, f.pos.z))) return false;
    b.bow = X.time + 8 + Math.random() * 3; b.at = f; b.cd = 1.8; /* (it has another for him if he's up and over her: that one doesn't wait on this) */ start(b, 'B', now_ ? 0.55 : 1, 0.14, 0.6, () => { gleam(b, 0xfff2cc, 0.5); loose(b, f, now_ ? 24 : 17, 7, { poise: 6, knock: 0 }, now_ ? 1.1 : 0); }); return true;
  }
  /** A spark at its paws, so that it's looked at: she has her eyes on something else. */
  const gleam = (b, c, size, t = 0.2, up = 0.75) => combat().fx.glint(a_.set(b.pos.x + Math.sin(b.face) * (up > 1 ? 0.1 : 0.45), b.pos.y + b.rig.height * up, b.pos.z + Math.cos(b.face) * (up > 1 ? 0.1 : 0.45)), c, size, t);
  /** He looks round to see who that was: a breath for her. Only if he's nothing else in hand. */
  const turnsTo = (f, b, t) => { if (!f.alive || heed.f || f.stun > 0) return; if (f.mv && f.mv.st !== 'r') { if (f.mv.st === 'a' && soft_) later = { f, b, t, w: 0.6 }; return; } heed.f = f; heed.t = t; heed.w = 1.2; heed.face = f.face; heed.by = b; heed.go = 0; };
  /**
   * Now and then, a blow that was hers (Jason, decision 60; "I'd like him to take one blow for me"). The first in a fight that he can get to, and then not another for
   * a good while. A pale one, never a red: from those she gets out of the way. He comes in with his back to it and it lands on him; and then he turns round.
   */
  const BLOW = /^(melee|combo|lunge)$/, AGAIN = [15, 9];
  function takes(b, dt) {
    const c = combat(), me = c.me; let q = b.takes; if (b.tookIn !== bout) { b.tookIn = bout; b.took = Math.min(b.took || 0, X.time + 1); }
    if (!q) { const soft = meek();
      if (X.time < (b.took || 0) - (soft ? 7 : 0) || c.guarding || !/^(free|attack|drink|stagger)$/.test(me.st) || !b.clear) return false; let f = null, bl = 9;
      for (const o of foes()) { const v = o.mv, m = v?.m; if (!fighting(o) || v?.st !== 'w' || v.hit || !BLOW.test(m.t) || m.red || (crewed(o) && !X.crews.fought && !soft)) continue; const H = m.hits ? m.hits[v.i] : m, l = o.landing(), e = flat(o.pos, P.pos); if (H.red || l > 0.9 || l < 0.1 || l >= bl || e > (H.reach || 1.2) + (H.step || m.dash || 0) + 0.3 || Math.abs(o.ground - P.pos.y) > 1.2) continue; f = o; bl = l; }
      if (!f) return false; const p = shield(f, 0.95, 0.5), T = Math.hypot(p.x - b.pos.x, p.z - b.pos.z) / 9.5; if (T > bl - 0.05 || T < bl - 0.22 || floorAt(p.x, P.pos.y, p.z) === null) return false; // (he'd not be there in time; or he'd be there too soon, and under her own blade)
      q = b.takes = { f, mv: f.mv, i: f.mv.i, t: 0 }; b.in = null; shout(b);
    }
    q.t += dt; const f = q.f, on_ = f.alive && f.mv === q.mv && f.mv.i === q.i && f.mv.st === 'w';
    if (!on_ || q.t > 1.3 || combat().guarding) { b.takes = null; return false; } // she has her lid up to it after all: then it's hers
    const p = shield(f, 0.95, 0.5), d = round(b, dt, p, 9.5, 0.02), a = Math.atan2(P.pos.x - b.pos.x, P.pos.z - b.pos.z); b.face = turnTo(b.face, a, dt * 18); if (d < 1) { b.act.a = 'cower'; b.s.act = b.act; }
    if (f.landing() <= dt * 1.6 && d < 0.9) { // it's falling, and he's under it
      f.mv.hit = true; b.takes = null; b.took = X.time + AGAIN[0] + Math.random() * AGAIN[1]; const H = f.mv.m.hits ? f.mv.m.hits[q.i] : f.mv.m; b.bears = { f, t: 0.07, n: H.dmg || f.mv.m.dmg || (f.mv.m.grab ? 4 : 14) };
    }
    return true;
  }
  /** Where he stands to have it land on him: before her, toward it, and half a pace to whichever side leaves the lens its sight of her. */
  function shield(f, r, out) { const a = Math.atan2(f.pos.x - P.pos.x, f.pos.z - P.pos.z), s = Math.sign(diff(eye(), a)) || 1, w = out * (0.7 + veil(a) * 0.8); slot.x = P.pos.x + Math.sin(a) * r + Math.cos(a) * w * s; slot.z = P.pos.z + Math.cos(a) * r - Math.sin(a) * w * s; return slot; }
  /** It has landed on him: he's shoved back a step toward her, and there are splinters; and then he shows it what it hit. */
  function bears(b, dt) {
    const q = b.bears; if (!q || (q.t -= dt) > 0) return; b.bears = null; const f = q.f, fx = combat().fx, a = Math.atan2(b.pos.x - f.pos.x, b.pos.z - f.pos.z);
    b.vel.x += Math.sin(a) * 3.2; b.vel.z += Math.cos(a) * 3.2; b.s.jolt = 1; b.jolt = 0.3; b.boreT = X.time + 0.6; b.flash = 1; b.grace = 0.5; b.life -= q.n * 0.35; a_.set(b.pos.x - Math.sin(a) * 0.3, b.pos.y + 0.75, b.pos.z - Math.cos(a) * 0.3);
    fx.flash(a_, 0xfff2d0, { size: 1.5, t: 0.2 }); fx.burst(a_, 12, 0xe8dcc0, { speed: 4, size: 0.06, life: 0.4 }); X.shake = Math.max(X.shake, 0.14); X.stop = Math.max(X.stop, 0.07); bus.emit('caught', { foe: f, by: b.id, blow: true });
    if (b.life <= 0) { down(b); return; } b.at = f; if (f.alive && !f.boss) f.push(a + Math.PI, 2.5);
    if (meek()) { wearied(f, b, 1); start(b, 'brace', 0.12, 0.12, 1.1, () => {}); return; } // he only turns round and stands there
    start(b, 'X', 0.3, 0.12, 0.35, () => { if (f.alive && flat(f.pos, b.pos) < f.r + 1.7) hits(b, f, 6, { poise: 12, knock: 4 }); });
  }
  /** To a place close by her, round her and not through her. */
  function round(b, dt, p, sp, slow) { const a = Math.atan2(b.pos.x - P.pos.x, b.pos.z - P.pos.z), w = diff(a, Math.atan2(p.x - P.pos.x, p.z - P.pos.z)), R = Math.hypot(p.x - P.pos.x, p.z - P.pos.z), d = Math.hypot(p.x - b.pos.x, p.z - b.pos.z); if (Math.abs(w) > 0.7 && flat(b.pos, P.pos) < 3) go(b, dt, P.pos.x + Math.sin(a + Math.sign(w) * 0.6) * Math.max(1.15, R), P.pos.z + Math.cos(a + Math.sign(w) * 0.6) * Math.max(1.15, R), sp, 0.02); else go(b, dt, p.x, p.z, sp, slow); return d; }
  const GIFT = {
    hedgehog(b, dt) { // between her and whoever is drawing on her, with its back to them. Not when she has her lid up to it: that's hers
      if (takes(b, dt)) return true;
      let f = null, bd = 18, shot = null;
      for (const o of combat().fx.shots) if (o.on && o.d.side !== 'page' && o.d.dmg && !o.d.lob && !o.d.red && o.d.foe) { shot = o; f = o.d.foe; }
      if (!f) for (const q of foes()) if (fighting(q) && q.mv?.m.t === 'volley' && !q.mv.m.lob && flat(q.pos, P.pos) < bd) { bd = flat(q.pos, P.pos); f = q; }
      if (f) { b.guards = f; b.hold = 0.8; } else if (b.guards && (b.hold -= dt) <= 0) b.guards = null;
      f = b.guards; if (!f || combat().guarding || flat(b.pos, P.pos) > 7) return false;
      const a = Math.atan2(f.pos.x - P.pos.x, f.pos.z - P.pos.z), near = X.lock && fighting(X.lock) ? X.lock : flat(f.pos, P.pos) < 2.8 ? f : null, by = near && flat(near.pos, P.pos) < 2.8 && Math.abs(diff(a, Math.atan2(near.pos.x - P.pos.x, near.pos.z - P.pos.z))) < 0.8; if (by) return false; /* he'd be under her blade */ const p = shield(f, 1.15, 0.6), d = round(b, dt, p, 8.5, 0.05);
      if (d < 0.6) { b.face = turnTo(b.face, a + Math.PI, dt * 16); b.act.a = 'cower'; b.s.act = b.act; shout(b); } else b.face = turnTo(b.face, Math.atan2(b.vel.x, b.vel.z), dt * 12);
      return true;
    },
    vole(b, dt) { // a bird that's over her: one arrow, and it comes down where she can reach it. A captain: one now and again, from where she can see who it came from
      if (b.id === WICK && clod(b)) return true; if (b.cd > 0) return false; let f = null, bs = 1e9; const big = duel(); if (big && (big.alt || 0) < 1.1) return arrow(b, dt, big);
      for (const q of foes()) { if (!fighting(q) || (q.alt || 0) < 1.1 || q.stun > 0) continue; const d = flat(q.pos, b.pos); if (d > 17) continue; const s = d - (q.mv?.m.t === 'dive' && q.mv.stage < 2 ? 12 : 0); if (s < bs) { bs = s; f = q; } }
      if (!f || (f.firm > 0 && !f.boss)) return false;
      if (seen(b.pos) || f.mv?.m.t === 'dive') b.unT = 0; else if ((b.unT = (b.unT || 0) + dt) < 1.8) return false; // she's to see whose arrow it was: he gives her a moment to have him before her, if the bird does
      if (X.solidBetween(b_.set(b.pos.x, b.pos.y + 0.9, b.pos.z), c_.set(f.pos.x, f.pos.y + 0.3, f.pos.z))) { b.cd = 0.5; return false; }
      shout(b); b.at = f; b.cd = f.boss ? 8 : 5.5;
      start(b, 'B', 0.7, 0.14, 0.4, () => loose(b, f, 25, 8, { poise: f.boss ? 24 : 12, stun: 1.5, knock: 1 })); return true;
    },
    mole(b, dt) { // under the ground, and up behind an armoured beast with the mattock
      if (b.dig) return dig(b, dt); if (b.cd > 0 || b.in) return false;
      const big = duel(), soft = meek(); if (soft ? !due(b, 13) : big && !need()) return false; let f = soft ? due(b, 13) : big && (big.alt || 0) < 1 && big.life > big.maxLife * LEAVE ? big : X.lock && fighting(X.lock) && X.lock.armor ? X.lock : null, bd = 9; if (!f) for (const q of foes()) if (fighting(q) && q.armor && flat(q.pos, P.pos) < bd) { bd = flat(q.pos, P.pos); f = q; }
      if (!f || flat(f.pos, b.pos) > 13 || Math.abs(f.ground - b.ground) > 1.6) return false;
      b.dig = { f, st: 0, t: 0, soil: Math.abs(lib.height(b.pos.x, b.pos.z) - b.ground) < 0.5 && Math.abs(lib.height(f.pos.x, f.pos.z) - f.ground) < 0.5 }; shout(b); return true;
    },
    hare(b, dt) { // whatever has got behind her, when there's more than one of them
      if (b.cd > 0 || b.in) return false; let n = 0, f = null, bs = 0.9;
      for (const q of foes()) { if (!fighting(q) || q.boss || (q.alt || 0) > 1) continue; const d = flat(q.pos, P.pos); if (d > 6.5) continue; n++; if (q === X.lock) continue; const a = Math.abs(diff(P.face, Math.atan2(q.pos.x - P.pos.x, q.pos.z - P.pos.z))) + (d < 2.6 ? 0.5 : 0); if (a > bs) { bs = a; f = q; } }
      if (!f || n < 2) return false;
      b.at = f; const d = go(b, dt, f.pos.x, f.pos.z, 8, f.r + 0.62); b.face = turnTo(b.face, Math.atan2(f.pos.x - b.pos.x, f.pos.z - b.pos.z), dt * 12); if (bs > 2) shout(b);
      if (d < f.r + 1) { b.cd = 3; start(b, (b.left = !b.left) ? 'L' : 'R', 0.24, 0.1, 0.14, () => { if (f.alive && flat(f.pos, b.pos) < f.r + 1.4) hits(b, f, 6, { poise: 9, knock: 2 }); start(b, 'X', 0.16, 0.1, 0.35, () => { if (f.alive && flat(f.pos, b.pos) < f.r + 1.5) hits(b, f, 6, { poise: 14, knock: 7.5 }); }); }); }
      return true;
    },
    dormouse(b, dt) { // its light, held up as high as it'll go: when a captain has her reeling, or with the flask to her mouth; and in the dark, when he's drawing back for something big. He can't not look at it
      if (b.flare > 0) { b.face = turnTo(b.face, Math.atan2(b.at.pos.x - b.pos.x, b.at.pos.z - b.pos.z), dt * 9); b.vel.x *= Math.exp(-10 * dt); b.vel.z *= Math.exp(-10 * dt); return true; }
      const f = duel(), want = need(); if (!f || b.cd > 0 || b.in || flat(f.pos, b.pos) > 14 || !(want || (dark() && f.mv?.st === 'w' && f.landing() > 0.45))) return false;
      b.flare = 1.5; b.cd = 9; b.at = f; shout(b); gleam(b, 0xd8f088, 0.6, 0.34, 1.3); if (want) turnsTo(f, b, 1.2); return true;
    },
  };
  /** Wick has no quarrel he can win on the ground, and he can throw. A clod, at whichever she's having trouble with; it does no harm, and it looks round to see who that was. */
  const heed = { f: null, t: 0, face: 0, by: null, go: 0 }; let later = null; // (and what it'll turn to when that blow's gone by)
  function clod(b) {
    if ((b.clod ??= X.time + 3.5) > X.time || b.in) return false; const f = trouble(), H = CLOD; if (!f || (f.alt || 0) > 1 || f.stun > 0 || (f.mv && f.mv.st !== 'r') || flat(f.pos, b.pos) < 1.8 || flat(f.pos, b.pos) > 13 || (f.boss && f.life <= f.maxLife * LEAVE)) return false;
    if (Math.abs(diff(from_(f, P.pos), from_(f, b.pos))) < 0.7) return false; if (X.solidBetween(b_.set(b.pos.x, b.pos.y + 0.9, b.pos.z), c_.set(f.pos.x, f.pos.y + 0.7, f.pos.z))) { b.clod = X.time + 0.6; return false; } // (from where it'll have to turn to see him)
    b.at = f; b.clod = X.time + 3; const soft = meek(); // (if that one doesn't find it looking the other way, another)
    start(b, 'O', 0.34, 0.12, 0.5, () => { if (!f.alive) return; const fx = combat().fx, p = V(b.pos.x + Math.sin(b.face) * 0.35, b.pos.y + 1.05, b.pos.z + Math.cos(b.face) * 0.35), T = Math.max(0.3, flat(f.pos, p) / 15); X.sys.sound?.cue?.('clod', { land: T }, p);
      if (soft) { const q = foot(b, f, 0.35), U = Math.max(0.3, flat(q, p) / 14); fx.shot({ kind: 'mud', side: 'air', pos: p, vel: V((q.x - p.x) / U, (q.y - p.y) / U + 4.5 * U, (q.z - p.z) / U), g: 9, life: U, dmg: 0, onEnd: (e) => { fx.burst(e, 12, EARTH, { speed: 3, size: 0.12, life: 0.5, up: 1.6 }); if (!f.alive) return; b.clod = X.time + H[0] + Math.random() * H[1]; wearied(f, b, 1.5); b.wave = 1.5; f.jolt = 1; } }); return; } // (at its feet)
      fx.shot({ kind: 'mud', side: 'page', by: 'friend/vole', pos: p, vel: V((f.pos.x + f.vel.x * T * 0.6 - p.x) / T, (f.pos.y + f.tall * 0.72 - p.y + 4.5 * T * T) / T, (f.pos.z + f.vel.z * T * 0.6 - p.z) / T), g: 9, life: 2, dmg: 0, onHit: (q) => { fx.burst(a_.set(q.pos.x, q.pos.y + q.tall * 0.72, q.pos.z), 12, EARTH, { speed: 3, size: 0.12, life: 0.5 }); if ((!q.mv || q.mv.st === 'r') && q.stun <= 0 && fighting(q)) { b.clod = X.time + H[0] + Math.random() * H[1]; heed.f = q; heed.t = 1.5; heed.w = 1.6; heed.face = q.face; heed.by = b; heed.go = 0; b.wave = 1.5; q.jolt = 1; } } }); });
    return true;
  }
  function heeds(dt) { // for as long as it takes to see that it's only Wick
    const f = heed.f; if (!f) { if (later && (later.w -= dt) > 0 && later.f.mv?.st !== 'a') { const q = later; later = null; turnsTo(q.f, q.b, q.t); } return; } if (f.mv?.st === 'r' && (heed.w -= dt) > 0) { heed.face = f.face; return; } // it's got its own arm to get back first
    heed.t -= dt; if (heed.t <= 0 || !fighting(f) || f.mv || f.stun > 0) { heed.f = null; return; }
    heed.face = turnTo(heed.face, from_(f, heed.by.pos), dt * 13); f.face = heed.face; if (f.rig?.root) f.rig.root.rotation.y = f.face; f.cd = Math.max(f.cd, heed.t + 0.15); f.vel.x *= Math.exp(-8 * dt); f.vel.z *= Math.exp(-8 * dt);
    if (heed.go) { f.vel.x = Math.sin(heed.face) * heed.go; f.vel.z = Math.cos(heed.face) * heed.go; } // (after the hare; or a pace back)
  }
  // ------------------------------------------------ and while she hasn't struck. None of it's a blow, all of it's to be seen, and nothing comes off anybeast for it
  const what = (b) => b.what ||= b.cpt || b.id === WICK ? b.kind : (b.id.startsWith('member/') && X.crews.beast?.(b.id)?.sp) || b.kind;
  const wearied = (f, b, t) => { if (t && f.alive) turnsTo(f, b, t); if (!vow && !body.flag('company/vow') && b.lines && flat(b.pos, P.pos) < 12) vow = { b, t: X.time + 1.1 }; }; // (nothing comes off its bar for it. That did, a little, and all three of the first to play this way took it for a blow, and thought their friends had broken their word for them, 12-26)
  let vow = null; const vows = () => { if (!vow || X.time < vow.t) return; const { b } = vow; vow = null; if (b.mode === 'with' && meek() && speak(b, WORDS.vow, 3.2, true)) body.flag('company/vow', 1); }; // the once, by whoever it was
  /** Off its feet for a moment: nothing's taken off it. */
  const trips = (f, t) => { if (!f.alive || f.stun > 0 || f.firm > 0) return; f.drop(); f.altT = 0; f.dazed = false; f.stun = t; f.go('stagger'); f.say('stagger'); };
  /** The beast it could do something about now: one that isn't in the middle of a blow, or looking at somebeast else already. Sooner, if she's in trouble. */
  function due(b, far) { b.nextT ??= X.time + 1 + Math.random() * 2; const f = trouble(); return f && !heed.f && !(f.stun > 0) && X.time > b.nextT - (need() ? 4 : 0) && flat(f.pos, b.pos) < far && Math.abs(f.ground - b.ground) < 1.6 && !(f.mv && f.mv.st !== 'r') ? f : null; }
  const spent = (b, f) => { b.nextT = X.time + (f?.boss ? 9 : 5) + Math.random() * 3; };
  /** The ground before its feet, on the side b is. */
  const foot = (b, f, out) => { const a = from_(f, b.pos); return c_.set(f.pos.x + Math.sin(a) * (f.r + out), f.ground + 0.03, f.pos.z + Math.cos(a) * (f.r + out)); };
  // the vole's arrows, standing where they went in
  const quills = { m: null, n: 0, t: 0 };
  function stands_(p, v) { if (!quills.m) { quills.m = new THREE.InstancedMesh(shaft, shaftMat, 6); quills.m.frustumCulled = false; for (let i = 0; i < 6; i++) quills.m.setMatrixAt(i, new THREE.Matrix4().makeScale(0, 0, 0)); scene.add(quills.m); } const o = new THREE.Object3D(); o.position.copy(p); o.lookAt(d_.copy(p).add(v)); o.scale.setScalar(1.3); o.updateMatrix(); quills.m.setMatrixAt(quills.n++ % 6, o.matrix); quills.m.instanceMatrix.needsUpdate = true; quills.m.visible = true; quills.t = 14; }
  /** An arrow that isn't meant for it: into the ground at its feet, or by the end of its beak. */
  function wide(b, f) {
    if (!f.alive) return; const fx = combat().fx, up = (f.alt || 0) > 1, p = V(b.pos.x + Math.sin(b.face) * 0.4, b.pos.y + 0.85, b.pos.z + Math.cos(b.face) * 0.4), T = flat(f.pos, p) / 25, q = up ? c_.set(f.pos.x + f.vel.x * T + Math.sin(f.face) * (f.r + 0.8), f.pos.y + f.tall * 0.7, f.pos.z + f.vel.z * T + Math.cos(f.face) * (f.r + 0.8)) : foot(b, f, 0.45), v = V().subVectors(q, p).setLength(25);
    const says_ = () => { if (!f.alive) return; if (up && !f.boss && f.mv && f.mv.st !== 'a') f.end(); wearied(f, b, 1.4); }; // (a bird that was coming down thinks better of it)
    streak.o = fx.shot({ kind: 'arrow', side: 'air', pos: p, vel: v, dmg: 0, life: up ? 1.2 : T + 0.3, onEnd: (e) => { if (up) return; X.sys.sound?.cue?.('thud', {}, e); fx.burst(e, 7, DUST, { speed: 2.4, size: 0.08, up: 1.4, life: 0.4 }); stands_(e, v); says_(); } }); streak.d = streak.o.d; streak.f = null; streak.from.copy(p); bus.emit('loose', { foe: null, kind: 'arrow', by: b.id }); if (up) says_();
  }
  /** To a place about it, by the side: a is how far round from her. Gives back how far there is to go. */
  function beside_(b, dt, f, a, R, sp) { const h = from_(f, P.pos) + a, d = go(b, dt, f.pos.x + Math.sin(h) * R, f.pos.z + Math.cos(h) * R, sp, 0.05); b.face = turnTo(b.face, d > 1 ? Math.atan2(b.vel.x, b.vel.z) : from_(b, f.pos), dt * 11); return d; }
  /** One that takes more than a moment: `on` is asked each step until it gives back false, or it has gone on long enough. */
  function deed(b, dt, far, on) {
    if (!b.deed) { const f = due(b, far); if (!f || (f.alt || 0) > 1) return false; b.deed = { f, t: 0, st: 0, s: Math.sign(diff(from_(f, P.pos), from_(f, b.pos))) || 1 }; }
    const g = b.deed; g.t += dt; if (fighting(g.f) && g.t < 4 && on(g, g.f)) return true; spent(b, g.f); b.deed = null; return false;
  }
  const DEEDS = {
    hedgehog: (b, dt) => GIFT.hedgehog(b, dt), // he has it on his back, and turns round, and stands there (takes, bears)
    mole: (b, dt) => GIFT.mole(b, dt),         // up under its feet (dig)
    vole(b, dt) { // an arrow, and not at it
      if (b.id === WICK && clod(b)) return true; let f = due(b, 17); if (!f) { const q = trouble(); if (!q || (q.alt || 0) < 1.1 || X.time < (b.nextT || 0) || flat(q.pos, b.pos) > 17) return false; f = q; } if (flat(f.pos, b.pos) < 1.6) return false;
      if (seen(b.pos) || f.mv?.m.t === 'dive') b.unT = 0; else if ((b.unT = (b.unT || 0) + dt) < 1.8) return false; // (she's to see whose it was)
      if (X.solidBetween(b_.set(b.pos.x, b.pos.y + 0.9, b.pos.z), foot(b, f, 0.45).setY(f.ground + 0.4))) { b.nextT = X.time + 0.5; return false; }
      b.at = f; spent(b, f); start(b, 'B', 0.6, 0.14, 0.5, () => { gleam(b, 0xfff2cc, 0.5); wide(b, f); }); return true;
    },
    hare: (b, dt) => deed(b, dt, 12, (g, f) => { // round to the one side of it, and across in front of its nose, and off; and it goes after him
      if (g.st === 0) { if (beside_(b, dt, f, g.s * 1.25, f.r + 1.5, 8.5) < 0.8 || g.t > 1.6) { g.st = 1; g.a = g.s * 1.25; g.t = 0; } return true; }
      g.a -= g.s * dt * 3.4; if (!g.told && g.a * g.s < 0.75) { g.told = true; if (f.boss || flat(f.pos, P.pos) < 9) wearied(f, b, 1.9); if (heed.f === f) heed.go = f.boss ? 0 : 2.6; }
      beside_(b, dt, f, g.a, f.r + 1.35 + Math.max(0, -g.a * g.s) * 2.2, 9); return g.a * g.s > -2;
    }),
    shrew: (b, dt) => deed(b, dt, 11, (g, f) => { // round it, and round it, and its head goes round after
      if (g.st === 0) { if (beside_(b, dt, f, g.s * 1.25, f.r + 0.95, 7.5) < 0.7 || g.t > 1.6) { g.st = 1; g.a = g.s * 1.25; g.t = 0; wearied(f, b, 2.2); } return true; }
      g.a -= g.s * dt * 5; beside_(b, dt, f, g.a - g.s * 0.5, f.r + 0.95, 8.5); return g.t < 1.9;
    }),
    squirrel: (b, dt) => deed(b, dt, 11, (g, f) => { // up beside it, and round, and there's a good deal of tail
      if (beside_(b, dt, f, g.s * 1.1, f.r + 0.8, 7.5) > 0.55 && g.t < 1.8) return true;
      b.at = null; b.face = from_(f, b.pos); start(b, 'S', 0.14, 0.26, 0.4, () => { if (!f.alive) return; combat().fx.burst(a_.set(f.pos.x + Math.sin(f.face) * f.r, f.pos.y + f.tall * 0.8, f.pos.z + Math.cos(f.face) * f.r), 9, 0xc8542a, { speed: 1.6, size: 0.06, g: 2, life: 0.8 }); wearied(f, b, 1.5); }); return false;
    }),
    dormouse(b, dt) { // up goes the light
      if (b.flare > 0) return GIFT.dormouse(b, dt); const f = due(b, 12); if (!f || (f.alt || 0) > 1) return false;
      b.flare = 1.5; spent(b, f); b.at = f; gleam(b, 0xd8f088, 0.6, 0.34, 1.3); wearied(f, b, 1.4); return true;
    },
    captain: (b, dt) => deed(b, dt, 14, (g, f) => { // he comes up beside it, and stands there. It knows who he is
      if (g.st === 0) { if (beside_(b, dt, f, g.s * 1.3, f.r + b.r + 0.75, 6.4) < 0.6 || g.t > 2.2) { g.st = 1; g.t = 0; wearied(f, b, 1.8); if (heed.f === f) heed.go = f.boss ? 0 : -1.7; } return true; }
      go(b, dt, b.pos.x, b.pos.z, 0); b.face = turnTo(b.face, from_(b, f.pos), dt * 9); b.act.a = 'C'; b.act.st = 'a'; b.act.k = 1; b.s.act = b.act; if (b.tail && heed.f === f) heed.by = [b, ...b.tail][Math.floor(g.t / 0.42) % 5]; return g.t < 1.7; // (of the five, which?)
    }),
  };
  bus.on('struck', () => { led = true; heed.go = 0; for (const b of all.values()) b.deed = null; }); bus.on('rest', () => { led = false; }); bus.on('wake', () => { led = false; });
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
      if (d < 0.3 && g.t > 0.35) { g.st = 2; g.t = 0; fx.burst(a_.set(b.pos.x, b.ground + 0.1, b.pos.z), f.boss ? 26 : 14, EARTH, { speed: f.boss ? 5 : 3.8, size: f.boss ? 0.18 : 0.14, up: f.boss ? 2.6 : 1.8 }); if (f.boss) fx.halo(a_.set(b.pos.x, b.ground + 0.12, b.pos.z), 0xc8a070, 1.9, 0.4, true); }
    } else { b.under = 0; b.face = Math.atan2(f.pos.x - b.pos.x, f.pos.z - b.pos.z); b.dig = null; b.cd = f.boss ? 13 : 8; b.at = f;
      if (meek()) { spent(b, f); fx.burst(a_.set(f.pos.x, f.ground + 0.1, f.pos.z), 18, EARTH, { speed: 3.6, size: 0.17, up: 2.4 }); X.shake = Math.max(X.shake, 0.08); trips(f, f.boss ? 1.1 : 1.5); wearied(f, b, 0); start(b, 'X', 0.05, 0.16, 0.8, () => {}); return true; } // up it comes, and the ground with it, and what was stood on it isn't steady
      start(b, 'O', 0.4, 0.12, 0.6, () => { // up under the chin: that's what gets a pot off, or a shield down (combat.js, struck: a heavy blow, from its front)
        fx.swoosh('O', b.pos, b.face, 1.6, { color: 0xffe0b0 }); if (f.alive && flat(f.pos, b.pos) < f.r + 1.9) { hits(b, f, f.boss ? 7 : 10, { heavy: true, ...(f.boss && !f.armor ? { poise: 20, knock: 1 } : { poise: 45, knock: 1.5, stun: 1.6 }), from: { x: f.pos.x + Math.sin(f.face), y: f.pos.y, z: f.pos.z + Math.cos(f.face) } }); X.shake = Math.max(X.shake, 0.12); } }); }
    return true;
  }

  // ------------------------------------------------ what's done to it
  function struck(b, n, from) {
    if (b.kind === 'hedgehog') n *= 0.6; // (he has a back for it)
    if (b.grace > 0 || b.under > 0.5 || b.mode !== 'with') return; b.life -= n; b.grace = 0.7; b.flash = 1; const a = Math.atan2(b.pos.x - from.x, b.pos.z - from.z); b.vel.x += Math.sin(a) * 4; b.vel.z += Math.cos(a) * 4;
    combat().fx.burst(a_.set(b.pos.x, b.pos.y + 0.7, b.pos.z), 6, DUST, { speed: 3, size: 0.07, life: 0.35 }); if (n > 7) { b.stun = 0.35; b.takes = null; if (b.mv && b.mv.t < b.mv.w) b.cd = Math.min(b.cd, 2.2); b.mv = null; } if (b.life <= 0) down(b);
  }
  function down(b) { // home, and hurt
    b.life = 0; b.mode = 'home'; b.t = 0; b.stun = 0.9; b.mv = b.dig = null; b.under = 0; hurt(b.id, true); say(b, 'hurt', 4.5, true); bus.emit('company', { id: b.id, on: false, hurt: true });
  }
  function dangers(b, dt) {
    b.hop -= dt;
    for (const o of combat().fx.shots) { // an arrow doesn't care who it was for
      if (!o.on || o.d.side === 'page' || !o.d.dmg || o.d.lob) continue; const hog = b.kind === 'hedgehog', d = Math.hypot(o.p.x - b.pos.x, o.p.z - b.pos.z); if (d > (hog ? 0.85 : 0.42) || o.p.y < b.pos.y - 0.1 || o.p.y > b.pos.y + b.rig.height + 0.35) continue;
      o.on = false; o.m.visible = false; combat().fx.burst(o.p, 5, 0xe8dcc0, { speed: 2.4, size: 0.05, life: 0.3 }); if (hog && b.shafts) b.shafts.count = Math.min(7, b.shafts.count + 1); bus.emit('caught', { foe: o.d.foe, by: b.id });
      if (hog) { b.life -= o.d.dmg * 0.6; b.flash = 0.6; if (b.life <= 0) { down(b); return; } } else struck(b, o.d.dmg, a_.copy(o.p).sub(o.v));
    }
    for (const f of foes()) {
      const mv = f.mv; if (!f.alive || !mv || !f.on) continue; const d = flat(f.pos, b.pos); if (d > 6 || Math.abs(f.ground - b.ground) > 1.6) continue;
      const m = mv.m, H = m.hits ? m.hits[mv.i] : m, body_ = m.t === 'lunge' || m.t === 'charge', reach = body_ ? f.r + 0.75 : (H.reach || (m.t === 'custom' ? f.r + 1.2 : 0)) + 0.2, there = d < reach && ((H.arc ?? 1.6) > 6 || body_ || Math.abs(diff(f.face, Math.atan2(b.pos.x - f.pos.x, b.pos.z - f.pos.z))) < (H.arc ?? 1.6) / 2 + 0.1);
      if (mv.st === 'w' && b.hop <= 0 && !b.mv && !b.dig && b.act.a !== 'cower' && !b.takes && !b.bears && d < reach + 0.5 && f.landing() < 0.3) { b.hop = 1.6; b.in = null; const a = Math.atan2(b.pos.x - f.pos.x, b.pos.z - f.pos.z); if (stands(b, Math.sin(a), Math.cos(a))) { b.vel.x = Math.sin(a) * 6.5; b.vel.z = Math.cos(a) * 6.5; b.away = 0.22; } }
      if (b.hitBy === mv && b.hitI === mv.i) continue;
      if ((mv.st === 'a' && there) || (m.t === 'dive' && mv.stage === 3 && mv.t < 0.06 && Math.hypot(mv.tx - b.pos.x, mv.tz - b.pos.z) < m.radius + 0.2)) { b.hitBy = mv; b.hitI = mv.i; struck(b, (H.dmg || m.dmg || 14) * (f.def.hits || 1) * 0.6, f.pos); if (b.mode !== 'with') return; }
    }
    if (b.fend > 0 || b.mv || b.dig || b.takes || b.bears || b.act.a === 'cower') return; // anybeast that comes right up to it gets shoved off
    for (const f of foes()) if (fighting(f) && !f.boss && (f.alt || 0) < 1 && f.landing() > 0.3 && flat(f.pos, b.pos) < f.r + 0.75) { b.fend = 3.5; b.at = f; start(b, 'X', 0.18, 0.1, 0.3, () => { if (f.alive) f.push(Math.atan2(f.pos.x - b.pos.x, f.pos.z - b.pos.z), 5); }); break; }
  }

  // ------------------------------------------------ each of its steps
  function swing(b, dt) { // on the same three beats as everybeast's
    const m = b.mv, s = b.s; if (!m) return false; m.t += dt; b.vel.x *= Math.exp(-14 * dt); b.vel.z *= Math.exp(-14 * dt); b.act.a = m.a; s.act = b.act;
    if (b.at?.alive && m.t < m.w) b.face = turnTo(b.face, Math.atan2(b.at.pos.x - b.pos.x, b.at.pos.z - b.pos.z), dt * 12);
    if (m.t < m.w) { b.act.st = 'w'; b.act.k = m.t / m.w; } else if (m.t < m.w + m.act) { b.act.st = 'a'; b.act.k = (m.t - m.w) / m.act; if (!m.done) { m.done = true; m.on(); } } else { b.act.st = 'r'; b.act.k = clamp((m.t - m.w - m.act) / m.r); if (m.t > m.w + m.act + m.r) b.mv = null; }
    return true;
  }
  function step(b, dt, i, fight) {
    const s = b.s, lies = hide.on && b.mode === 'with' && !b.dig, fed = !fight && b.mode === 'with' ? X.crews.giving : null; if (!lies) b.lies = false; b.seat = null; if (!fed) b.offP = null; s.act = null; b.act.st = undefined; b.act.a = null; b.act.k = 0; b.t += dt; b.cd -= dt; b.fend -= dt; b.grace -= dt; b.flash = Math.max(0, b.flash - dt * 5); s.look = undefined;
    if (b.away > 0) { b.away -= dt; }
    else if (b.stun > 0) { b.stun -= dt; b.act.a = 'stagger'; b.act.k = 0.4; s.act = b.act; b.vel.multiplyScalar(Math.exp(-6 * dt)); }
    else if (swing(b, dt)) { /* in the middle of a blow */
    } else if (b.mode === 'home') { // off, away from the fight, and gone when she isn't looking
      const f = foes().find(fighting), a = f ? Math.atan2(b.pos.x - f.pos.x, b.pos.z - f.pos.z) : G.at() === LIBRARY ? Math.atan2(lib.table.x - b.pos.x, lib.table.z - b.pos.z) : b.face; go(b, dt, b.pos.x + Math.sin(a) * 4, b.pos.z + Math.cos(a) * 4, b.life > 0 ? 3.4 : 2.3, 0); b.face = turnTo(b.face, Math.atan2(b.vel.x, b.vel.z), dt * 6); s.lean = b.life > 0 ? 0 : Math.sin(b.t * 9) * 0.09;
      if ((b.t > 1.6 && !seen(b.pos)) || b.t > 5) { b.mode = 'table'; b.rig.root.visible = false; b.shown = false; s.lean = 0; wickHome(); }
    } else if (b.mode === 'after') { // she's come out the far side of a rope, a boat, a vault or the sky: it's a little behind her, by the same way
      if (landed > 0.5 + i * 0.55 && (flat(P.pos, came) > 1.5 || landed > 1.5 + i * 0.4)) { const p = spot(b, came, false, way); if (p || landed > 2.6) { put(b, p || came, 0.55); b.mode = 'with'; combat()?.fx.burst(a_.set(b.pos.x, b.pos.y + 0.1, b.pos.z), 5, DUST, { speed: 1.4, size: 0.08, g: 2, life: 0.4 }); } }
    } else if (b.mode === 'stool') { // he looks at it, and then he sits down on it
      if (!b.sat) { const d = go(b, dt, SEAT.pos.x, SEAT.pos.z, 2.2, 0.05); if (d > 0.5) b.face = turnTo(b.face, Math.atan2(b.vel.x, b.vel.z), dt * 7); if (d < 0.55) { b.wait = (b.wait || 0) + dt; go(b, dt, b.pos.x, b.pos.z, 0); if (b.wait > 1.6) { b.sat = true; b.wait = 0; b.vel.set(0, 0, 0); } } else if (b.t > 14) b.sat = true; }
      else { b.pos.x = SEAT.pos.x; b.pos.z = SEAT.pos.z; b.vel.set(0, 0, 0); b.ground = b.pos.y = SEAT.pos.y; b.face = turnTo(b.face, SEAT.face, dt * 4); b.act.a = 'sit'; s.act = b.act; s.look = Math.sin(b.t * 0.3) * 0.5; b.still = 9; show(b, dt); b.rig.root.position.y = SEAT.pos.y + (b.id === BRACK ? 0.3 : 0); b.rig.root.visible = flat(b.pos, P.pos) < 90; return; }
    } else if (!body.alive) { // she's down: it comes to her
      const d = go(b, dt, P.pos.x, P.pos.z, 5, 0.95); b.face = turnTo(b.face, Math.atan2(P.pos.x - b.pos.x, P.pos.z - b.pos.z), dt * 8); if (d < 1.3) { b.act.a = 'kneel'; s.act = b.act; }
    } else if (P.mode !== 'walk') { go(b, dt, b.pos.x, b.pos.z, 0); b.face = turnTo(b.face, Math.atan2(P.pos.x - b.pos.x, P.pos.z - b.pos.z), dt * 5); s.up = clamp((P.pos.y - b.pos.y) * 0.08, 0, 0.5); } // it watches her go
    else {
      s.up = 0; if (b.shafts?.count && rung()) b.shafts.count = 0; // it has had them out
      const strayed = !b.dig && strays(b, dt, fight); b.wade = 0;
      if (strayed && b.hauls) b.still = 0;
      else if (lies && low(b, dt)) { /* till she moves */ }
      else if (!b.in && !b.dig && !(b.guards && !round_.shut) && aside(b, dt)) b.still = 0;
      else if (fed && !b.dig) { b.still = 0; go(b, dt, b.pos.x, b.pos.z, 0); if (!off(b, i + 1, dt)) b.face = turnTo(b.face, Math.atan2(fed.pos.x - b.pos.x, fed.pos.z - b.pos.z), dt * 5); } // somebeast's eating what she gave it: out of the way of that, as it is of a talk
      else if (fight && !strayed && (soft_ ? (DEEDS[what(b)] || DEEDS.captain)(b, dt) : GIFT[b.kind]?.(b, dt) || knock(b, dt))) b.still = 0;
      else {
        const d = follow(b, dt, i, fight), v = Math.hypot(b.vel.x, b.vel.z);
        if (v > 0.5) { b.face = turnTo(b.face, fight && trouble() && v < 2.4 ? Math.atan2(trouble().pos.x - b.pos.x, trouble().pos.z - b.pos.z) : Math.atan2(b.vel.x, b.vel.z), dt * 9); b.still = 0; }
        else { // standing about with her: it looks where she's looking, then at her, and after a while it sits
          b.still += dt; const threat = fight && foes().find(fighting), to = threat ? Math.atan2(threat.pos.x - b.pos.x, threat.pos.z - b.pos.z) : Math.sin(b.t * 0.35) > -0.2 && d > 1.6 ? P.face : Math.atan2(P.pos.x - b.pos.x, P.pos.z - b.pos.z), q = diff(b.face, to), sits = b.still > 2.6 && b.nook && !fight;
          if (Math.abs(q) > (sits ? 1.2 : 0.9) || threat) b.face = turnTo(b.face, to, dt * 3); s.look = clamp(q, -1, 1); if (b.wave > 0) { b.wave -= dt; b.act.a = 'wave'; s.act = b.act; } else if (sits) { b.act.a = 'sit'; s.act = b.act; }
        }
      }
    }
    if (b.bears) bears(b, dt); s.jolt = Math.max(0, b.jolt = (b.jolt || 0) - dt) * 3.3;
    if (b.mode === 'with' && fight && body.alive && P.mode === 'walk') dangers(b, dt);
    if (b.mode === 'with' && !b.dig) for (const id of along) { const o = all.get(id); if (o === b || o?.mode !== 'with') continue; const d = flat(b.pos, o.pos); if (d < 0.95 && Math.abs(b.ground - o.ground) < 1) { const k = (0.95 - d) * 22 * dt, a = d > 0.02 ? Math.atan2(b.pos.x - o.pos.x, b.pos.z - o.pos.z) : i * 3; b.vel.x += Math.sin(a) * k; b.vel.z += Math.cos(a) * k; b.still = Math.min(b.still, 0.2); } } // nor in each other's
    if (b.mode === 'with') for (const o of fight ? mild() : [...mild(), ...sitters, ...standing(), ...(byAnvil(b.pos.x, b.pos.z) ? [ANVIL] : [])]) { const d = flat(b.pos, o.pos), r = o.r || 0.8; if (d < r && Math.abs(b.ground - o.pos.y) < 1.2) { const k = (r - d) * 26 * dt, a = d > 0.02 ? Math.atan2(b.pos.x - o.pos.x, b.pos.z - o.pos.z) : i * 3; b.vel.x += Math.sin(a) * k; b.vel.z += Math.cos(a) * k; b.still = 0; } } // nor in anybeast else's
    if (b.rise > 0) { b.rise -= dt; b.act.a = 'rise'; b.act.k = clamp(1 - b.rise / 0.5); s.act = b.act; }
    if (b.haul > 0) b.haul -= dt; else if (!(b.dig?.st === 1)) feet(b, dt);
    show(b, dt); if (b.tail) tails(b, dt, fight);
  }
  /** The rest of the King. On the road a loose file after the first, drawing out to his side of the picture; where he sits, they sit; and in a fight they've each their own place in the ring. */
  function tails(b, dt, fight) {
    const M = b.path.length, at = (i) => b.path[((i % M) + M) % M]; if (b.again) { b.again = false; b.pn = 0; for (const p of b.path) p.copy(b.pos); } else if (flat(at(b.pn), b.pos) > 0.3) at(++b.pn).copy(b.pos);
    const e = eye(), a = Math.atan2(b.pos.x - P.pos.x, b.pos.z - P.pos.z), s = Math.sign(diff(e, a)) || 1, ox = Math.sin(e + s * 1.57), oz = Math.cos(e + s * 1.57), sat = b.act.a === 'sit' && b.s.act;
    for (const q of b.tail) {
      const st = q.s, k = q.k; q.t += dt; q.cd -= dt; q.hop -= dt; st.act = null; st.look = undefined; q.act.st = undefined; q.act.a = null; q.act.k = 0;
      if (q.snap || b.pn === 0 && flat(q.pos, b.pos) > 3) { const p = spotBy(b, q, 0.8 + k * 0.12); q.pos.copy(p); q.ground = p.y; q.vel.set(0, 0, 0); q.face = b.face; q.snap = false; q.slow = 0; }
      const far = flat(q.pos, b.pos), up = Math.abs(q.ground - b.ground); let d = 0;
      if (swing(q, dt)) { /* at it */ }
      else if (fight && b.mode === 'with' && P.mode === 'walk' && body.alive && far < 9 && trouble()) {
        for (const f of foes()) if (f.alive && f.on && f.mv?.st === 'w' && q.hop <= 0 && f.landing() < 0.35 && flat(f.pos, q.pos) < f.r + 1.7) { q.hop = 1.5; q.in = null; const w = from_(f, q.pos); if (stands(q, Math.sin(w), Math.cos(w))) { q.vel.x = Math.sin(w) * 6; q.vel.z = Math.cos(w) * 6; } }
        if (soft_ || !knock(q, dt)) { const p = post(q, dt); d = go(q, dt, p.x, p.z, 5, 0.25); }
        const f = q.at?.alive && q.in ? q.at : trouble(); if (Math.hypot(q.vel.x, q.vel.z) < 2.4) q.face = turnTo(q.face, Math.atan2(f.pos.x - q.pos.x, f.pos.z - q.pos.z), dt * 8); else q.face = turnTo(q.face, Math.atan2(q.vel.x, q.vel.z), dt * 9);
      } else {
        q.in = null; q.posted = false; let x, z, fast = Math.max(3.6, (X.speed || 0) + 1.5);
        if (b.nook && b.mode === 'with' || b.mode === 'stool') { if (!q.nook || q.by !== b.nook) { q.nook = spotBy(b, q, 0.95, b.nook); q.by = b.nook; } x = q.nook.x; z = q.nook.z; fast = 2.6; }
        else { q.nook = null; const p = at(b.pn - Math.round(k * 2.4)), w = q.slow > 0 ? 0 : 0.42 * k * (b.free && b.clear ? 1 : 0); x = p.x + ox * w; z = p.z + oz * w; }
        d = go(q, dt, x, z, fast, 0.2); const v = Math.hypot(q.vel.x, q.vel.z); q.jam = v < 0.5 && d > 0.9 ? (q.jam || 0) + dt : 0; q.slow -= dt; if (q.jam > 0.5) { q.slow = 1.6; q.jam = 0; q.lost = (q.lost || 0) + 1; } else if (d < 0.5) q.lost = 0;
        if (far > 7 || up > 2.6 || q.lost > 3) { q.gone = (q.gone || 0) + dt; if (q.gone > (seen(q.pos) ? 1.2 : 0.2)) { const p = at(b.pn - Math.round(k * 1.6)); q.pos.copy(p); q.ground = p.y; q.vel.set(0, 0, 0); q.lost = q.gone = 0; } } else q.gone = 0;
        if (v > 0.5) { q.face = turnTo(q.face, Math.atan2(q.vel.x, q.vel.z), dt * 9); q.still = 0; } else { q.still += dt; const to = sat ? Math.atan2(b.pos.x - q.pos.x, b.pos.z - q.pos.z) + (k % 2 ? 0.5 : -0.4) : b.face; q.face = turnTo(q.face, to, dt * 2.5); st.look = Math.sin(q.t * 0.4 + k * 2) * 0.8; if (sat && d < 0.5 && q.still > 0.4 + k * 0.5) { q.act.a = 'sit'; st.act = q.act; } }
      }
      if (!fight && (X.speed || 0) > 0.5) { const dx = q.pos.x - P.pos.x, dz = q.pos.z - P.pos.z, on = dx * ahead.x + dz * ahead.z, by = dx * ahead.z - dz * ahead.x; if (on > -0.2 && on < 1.6 && Math.abs(by) < 0.8) { const c = Math.sign(by || q.side) * 26 * dt; q.vel.x += ahead.z * c; q.vel.z -= ahead.x * c; } } // out of her way, when she turns back through them
      for (const o of [b, ...b.tail]) if (o !== q) { const g = flat(q.pos, o.pos); if (g < 0.62) { const c = g > 0.02 ? Math.atan2(q.pos.x - o.pos.x, q.pos.z - o.pos.z) : k, p = (0.62 - g) * 18 * dt; q.vel.x += Math.sin(c) * p; q.vel.z += Math.cos(c) * p; } }
      feet(q, dt); lay(q, dt);
    }
  }
  /** Room by the first of them for another: about him, on the side away from her. */
  function spotBy(b, q, r, by = b.pos) { const a = Math.atan2(by.x - P.pos.x, by.z - P.pos.z); for (const t of [[0, -0.55, 0.55, -1.35, 1.35][q.k], 2.1, -2.1, 0, 3]) for (const R of [r, r * 0.7]) { const x = by.x + Math.sin(a + t) * R, z = by.z + Math.cos(a + t) * R, y = floorAt(x, by.y, z); if (y !== null && Math.abs(y - by.y) < 0.8 && !X.solidBetween(b_.set(by.x, by.y + 0.6, by.z), c_.set(x, y + 0.6, z)) && !b.tail.some((o) => o !== q && o.nook && o.by === by && Math.hypot(o.nook.x - x, o.nook.z - z) < 0.5)) return V(x, y, z); } return by.clone(); }
  function lay(q, dt) { const s = q.s, g = q.rig.root; s.speed = Math.hypot(q.vel.x, q.vel.z) / q.rig.size; if (s.speed < 0.12 || q.mv) s.speed = 0; s.run = clamp((s.speed - 2) / 2.4); g.position.set(q.pos.x, q.pos.y, q.pos.z); g.rotation.y = q.face; q.rig.pose(dt, s); }
  const dark = () => G.one(G.at(), 'level') === 'level/below' || !!X.sys.captains?.fighting && G.at() === 'place/barnloft';
  const arms = (b, on) => { if (b.armed === on || b.cpt) return; b.armed = on; for (const h of [b.K.wear.held, b.K.wear.off && `off_${b.K.wear.off}`]) if (h) b.rig.show(h, on); b.rig.show('bowl', !on); if (!b.tail) b.rig.held = on ? b.K.wear.held || null : 'bowl'; }; // what it carries stays by the door when it's at the table, and it has a bowl
  function show(b, dt) {
    const r = b.rig, s = b.s; arms(b, true); s.speed = Math.hypot(b.vel.x, b.vel.z) / (r.size || 1); if (s.speed < 0.12) s.speed = 0; s.run = clamp((s.speed - 2) / 2.4); if (b.mv || s.act?.a === 'cower') s.speed = 0;
    r.root.visible = b.mode === 'after' ? flat(b.pos, P.pos) < 40 : !(b.dig?.st === 1); r.root.position.set(b.pos.x, b.pos.y - b.under * r.height, b.pos.z); r.root.rotation.y = b.face; r.pose(dt, s); b.small = clamp((b.small || 0) + (b.lies && s.act?.a === 'sit' ? dt * 4 : -dt * 5)); if (b.small) { const j = r.j, k = b.small; if (j.chest) j.chest.rotation.x += 0.42 * k; if (j.head) j.head.rotation.x -= 0.16 * k; if (j.earL) { j.earL.rotation.x -= 0.7 * k; j.earR.rotation.x -= 0.7 * k; } }
    if (b.flash > 0.02 || b.lit) { const c = r.mesh?.material?.color; b.lit = b.flash > 0.02; if (c) c.copy(b.own ??= c.clone()).multiplyScalar(b.lit ? 1 - 0.78 * Math.min(1, b.flash) : 1); } // hurt, it goes dark, as they all do (combat.js)
    if (b.kind === 'dormouse' && light) { b.flare = Math.max(0, (b.flare || 0) - dt); const up = clamp(Math.min(b.flare * 4, (1.5 - b.flare) * 6)) * (b.flare > 0 ? 1 : 0), j = r.j; if (up && j.armR) { j.armR.rotation.x += (-2.9 - j.armR.rotation.x) * up; j.armR.rotation.z *= 1 - up; j.foreR.rotation.x += (-0.12 - j.foreR.rotation.x) * up; if (j.head) j.head.rotation.x -= 0.2 * up; } light.position.set(b.pos.x, b.pos.y + 0.9 + 0.7 * up, b.pos.z); light.distance = 9 + 6 * up; light.intensity += ((dark() ? 4.2 : 0) + 9 * up - light.intensity) * Math.min(1, dt * (up ? 14 : 3)); }
  }

  // ------------------------------------------------ Brackwater's stool. The Carr folk put it out by their fire, and nobeast says anything about it, then or when he sits down
  const SEAT = (() => { const q = lib.spots?.['carr/stool'], f = lib.spots?.['hearth/carr']?.pos; if (q) return q; if (!f) return null; const x = f.x - 1.15, z = f.z - 1.55; return { pos: V(x, lib.height(x, z), z), face: Math.atan2(f.x - x, f.z - z) }; })();
  function seat() {
    const out = !!SEAT && G.at(BRACK) === LIBRARY && !SEAT.drawn; if (out && !stool) {
      const g = new THREE.Group(), wood = new THREE.MeshLambertMaterial({ color: 0xa87c48, flatShading: true }), dark = new THREE.MeshLambertMaterial({ color: 0x6a4a2c, flatShading: true }), top = new THREE.Mesh(new THREE.CylinderGeometry(0.33, 0.3, 0.09, 8), wood); top.position.y = 0.42; g.add(top);
      for (let k = 0; k < 3; k++) { const m = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.44, 0.07), dark), a = k * 2.09 + 0.5; m.position.set(Math.sin(a) * 0.2, 0.2, Math.cos(a) * 0.2); m.rotation.set(-Math.cos(a) * 0.2, 0, Math.sin(a) * 0.2); g.add(m); }
      g.position.copy(SEAT.pos); g.rotation.y = 0.3; scene.add(stool = g);
    } if (stool) stool.visible = out && flat(SEAT.pos, P.pos) < 70;
    const b = all.get(BRACK); if (!b || !SEAT || b.mode !== 'with' || body.flag(STOOL) || G.at() !== 'place/carr' || combat()?.inFight || flat(SEAT.pos, P.pos) > 7 || flat(SEAT.pos, b.pos) > 11 || Math.abs(SEAT.pos.y - P.pos.y) > 2) return;
    X.hush?.(25); along = along.filter((x) => x !== BRACK); body.flag('company', along); stooled(b, false); bus.emit('company', { id: BRACK, on: false });
  }
  function stooled(b, there = true) { body.flag(STOOL, 1); body3(b); b.mode = 'stool'; b.mv = b.in = b.nook = null; b.t = 0; if (there) { put(b, SEAT.pos, 0); b.ground = b.pos.y = SEAT.pos.y; b.sat = true; b.face = SEAT.face; } else b.sat = false; }

  // ------------------------------------------------ at the Library: whoever isn't out with her is at Tamsin's table
  /** She's only just fed it, and it's on its way here by the road (crews.js, leaving): it isn't sitting down yet. */
  const coming = (id) => !along.includes(id) && X.crews.beasts?.get(id)?.mode === 'leave';
  const has = (id) => { const q = id.startsWith('member/') && X.crews.beasts?.get(id); const it = (q && X.crews.beast?.(id)?.says('table')) || ''; return worn(it) ? '' : it; }; // what it has to say, sitting there
  /** A captain who's out with her isn't sitting at the table as well: his place stands empty (captains.js draws him in it). */
  function chair(b) {
    const c = b.cpt, out = b.able && b.mode !== 'table' && !X.crews.asleep; if (!c?.rest) return;
    if (out && c.restAt === LIBRARY) { if (c.restPos !== NOWHERE) c.chair = c.restPos.clone(); c.restPos = NOWHERE; c.rest.root.position.copy(NOWHERE); c.rest.root.visible = false; }
    else if (c.chair) { if (c.restPos === NOWHERE) { c.restPos = c.chair; c.rest.root.position.copy(c.chair); } c.chair = null; }
  }
  // Where there's room for one that has come in to eat: the bench behind the table, looking out over it; by the fire, on the floor; against a wall, in the
  // hall or out under its eaves; the grass on the far side of it, when there are more of them than that; and only then the near bench, with its back to
  // her, between her and the dishes. None of it is in the fire, or in the way in, or before Tamsin, the shelf or the book, or between her and Rue.
  // [x, z, which way it looks, what it does there, who'd sooner have it]. The first to come have the first of them.
  const HP = Math.PI / 2, RING = [-20.6, 18.2], PLACES = [
    ...(lib.table.far ? [[1.7], [3.3], [0.9, 'mill3'], [2.5]].map(([z, who]) => [lib.table.far, z, HP, 'bench', who]) : []), // (each looks out between two dishes)
    [-9.95, 21.15, -2.92, 'share', 'mill7'], [-9.17, 21.15, 2.96, 'share', 'holme5'], [-8.3, 21.4, 3.14, 'nods', 'pollard1'], [-14.35, 21.2, 2.3, 'floor'],
    [-7.62, 18.12, -HP, 'leans'], [-15.75, 21.3, 2.75, 'floor', 'mill5'], ...[19.2, 20.2, 21.2].map((z, k) => [-6.15, z, HP, 'floor', `culvert${k + 1}`]), ...[15.3, 17.2, 19.1, 21].map((z, k) => [-17.85, z, -HP, 'floor', `holme${k + 1}`]), [-6.15, 17.3, HP, 'leans', 'edge1'],
    ...[0, 1, 2, 3, 4].map((k) => { const t = k * 1.257 + 0.4; return [RING[0] + Math.sin(t) * 1.15, RING[1] + Math.cos(t) * 1.15, t + Math.PI, 'floor']; }), ...[-15.6, -14, -10, -8.4].map((x) => [x, 22.85, 0, 'floor']),
    ...[1.6, 2.65, 0.55, 3.7].map((z) => [lib.table.x + 1.2, z, -HP, 'bench']),
  ].map(([x, z, face, what, who], i) => ({ i, x, z: what === 'bench' ? lib.table.z - lib.table.len / 2 + z : z, y: null, face, what, who: who && `member/${who}` }));
  const seats = new Map(), taken = []; // which beast has which: it keeps it, and it's empty while that one's out with her
  const room = (q) => { if (q.y === null) { const y = q.what === 'bench' ? 0.36 : floorAt(q.x, 0.2, q.z); q.y = y === null || (q.what !== 'bench' && Math.abs(y - lib.height(q.x, q.z)) > 0.3) ? NaN : y; } return q.y === q.y && !taken.some((p) => Math.hypot(p.x - q.x, p.z - q.z) < 1.2); }; // (a captain who's come in to eat has the room he takes)
  function place(b) {
    const was = seats.get(b.id); if (was && room(was)) return was; const full = new Set([...seats].filter(([id]) => id !== b.id && all.get(id)?.able).map(([, q]) => q)), big = (X.crews.beast?.(b.id)?.size || 1) >= 1.5, open = PLACES.filter((q) => !full.has(q) && room(q) && !(big && (q.what === 'share' || q.what === 'nods'))); // (the big ones have a place with room either side)
    const q = open.find((o) => o.who === b.id) || open.find((o) => !o.who || !all.get(o.who)?.able) || open[0] || null; if (q) seats.set(b.id, q); else seats.delete(b.id); return q;
  }
  /** Supper, over what the rig does: a paw round the bowl and the other going; or an arm out to share one; or its back to the wall; or its chin going down. */
  function sup(b, q, dt, d) {
    const j = b.rig.j, s = b.s, t = b.t, night = X.sky?.hour > 21.5 || X.sky?.hour < 5, met_ = d < 2.4 || b.awake > 0 || X.sys.people?.noticing, put_ = (o, x, z) => { if (o) { o.rotation.x = x; if (z !== undefined) o.rotation.z = z; } };
    b.awake = Math.max(0, (b.awake || 0) - dt); const mate = q.what === 'share' && [...seats].find(([id, o]) => id !== b.id && o.what === 'share' && all.get(id)?.rig?.root.visible && all.get(id).mode === 'table'), c = (t + q.i * 13) % 74, nods = (q.what === 'nods' || (night && q.what === 'floor' && q.i % 3)) && !met_ && (night || c > 30);
    b.nod = clamp((b.nod || 0) + (nods ? dt * 0.16 : -dt * 1.6)); const gone_ = b.nod >= 1 && q.what === 'nods'; // (there's room in the corner to lie down. Against a wall they sleep sitting up)
    if (gone_) { b.act.a = 'sleep'; s.act = b.act; s.look = 0; }
    b.rig.show('bowl', !gone_ && !(mate && q.x > all.get(mate[0]).pos.x)); b.rig.pose(dt, s); if (gone_) return;
    const e = met_ && d < 2.4 ? 0 : clamp(Math.sin(t * 1.25 + q.i) * 1.8 - 0.5) * (1 - b.nod), dip = Math.sin(t * 0.5 + q.i) * 0.03;
    if (mate) { const mine_ = q.x < all.get(mate[0]).pos.x, up = clamp(Math.sin((X.time || 0) * 1.1) * 2 * (mine_ ? 1 : -1)); // one bowl, held out between the two of them, and a paw into it turn about
      if (mine_) { put_(j.armR, -0.95, 0.42 - 0.3 * up); put_(j.foreR, -0.75 - 0.95 * up); put_(j.armL, -0.7, -0.3); put_(j.foreL, -1.2); } else { put_(j.armL, -1.0 - 0.45 * up, -0.5 + 0.35 * up); put_(j.foreL, -0.7 - 1.2 * up); put_(j.armR, -0.7, 0.3); put_(j.foreR, -1.2); }
      if (d > 2.4) j.head.rotation.y = (mine_ ? -1 : 1) * (0.55 - 0.45 * up); j.chest.rotation.x += 0.08; return; }
    put_(j.armL, -0.95, -0.22); put_(j.foreL, -1.05); put_(j.armR, -0.85 - e * 0.55, 0.22); put_(j.foreR, -1.1 - e * 0.85); j.head.rotation.x += 0.12 - e * 0.16 + b.nod * 0.65 + dip; j.chest.rotation.x += 0.1 + b.nod * 0.3;
    if (q.what === 'leans') { j.hips.rotation.x -= 0.16; j.chest.rotation.x -= 0.02; put_(j.legR, -0.42, -0.05); put_(j.shinR, 0.75); } // one foot up behind it
  }
  // What one of them says, another may have an answer to: two lines of their own that go together (crews.js, FACES). Who speaks, and who'd answer it, if it's there to hear
  const ANSWERS = { mill1: ['mill3', 'bridge3'], mill2: ['mill5'], mill4: ['mill2'], bridge1: ['hill2'], bridge2: ['mill3'], culvert1: ['culvert2'], holme1: ['mill5'], holme3: ['hill1'], holme4: ['culvert3'], holme5: ['mill7'], mill7: ['holme5'], pollard2: ['edge1'] }, saidT = new Map(); let reply = null;
  bus.on('murmur', ({ id, who }) => {
    const b = /^member\/\w+\/table$/.test(id) && all.get(who); if (!b) return; b.awake = 7; saidT.set(who, X.time); if (reply) { reply = null; return; } // (one answer, and then it's quiet again)
    const o = (ANSWERS[who.slice(7)] || []).map((k) => all.get(`member/${k}`)).find((q) => q?.able && q.mode === 'table' && !q.off && q.rig?.root.visible && flat(q.pos, b.pos) < 7.5 && !(X.time - saidT.get(q.id) < 420) && has(q.id)); if (o) reply = { b: o, t: 0.6 };
  });
  function answers(dt) {
    if (!reply || X.sys.murmur?.now) return; if (G.at() !== LIBRARY || ui.modal || X.paused) { reply = null; return; } if ((reply.t -= dt) > 0) return;
    const o = reply.b; if (X.murmur?.({ id: `${o.id}/table`, who: o.id, text: has(o.id), r: 7, up: o.rig.height + 0.2 }) === false) reply = null;
  }
  function table(dt) {
    const near = P.pos.x * P.pos.x + P.pos.z * P.pos.z < 60 * 60 || G.at() === LIBRARY; taken.length = 0;
    for (const c of X.sys.captains?.all?.values() || []) { const q = c.chair || c.restPos; if (c.restAt === LIBRARY && q && q.y > -50) taken.push(q); }
    for (const b of all.values()) {
      if (!b.able || b.mode !== 'table') continue; const guest = X.crews.beasts.get(b.id);
      if (b.id === WICK || b.cpt) { if (b.rig) b.rig.root.visible = false; continue; } // he's at his trap; a captain sits where captains.js has him
      if (over) { if (b.rig) b.rig.root.visible = false; if (guest) guest.f.g.visible = true; continue; }
      if (gate.includes(b.id)) { const q = X.sys.story?.where?.(b.id); if (b.rig) b.rig.root.visible = false; if (q) { body3(b); b.pos.copy(q); } b.off = !q; continue; } b.off = false;
      const q = place(b); if ((b.off = !q || coming(b.id)) || !near) { if (b.rig) b.rig.root.visible = false; if (guest && !q) guest.f.g.visible = false; continue; }
      body3(b); if (guest) guest.f.g.visible = false; // it's this beast, with its pot off
      b.pos.set(q.x, q.y, q.z); b.face = q.face; b.act.a = q.what === 'leans' ? null : 'sit'; b.act.st = undefined; b.act.k = 0; b.t += dt;
      b.vel.set(0, 0, 0); b.ground = b.pos.y; b.under = 0; const s = b.s, d = flat(b.pos, P.pos); s.speed = s.run = 0; s.act = b.act.a ? b.act : null; s.look = d < 2.4 || (d < 26 && X.sys.people?.noticing) || b.awake > 0 ? clamp(diff(b.face, Math.atan2(P.pos.x - b.pos.x, P.pos.z - b.pos.z)), -1.1, 1.1) : Math.sin(b.t * 0.31 + q.i) * 0.5; s.lean = hurts()[b.id] ? 0.08 : 0; s.up = 0;
      if (b.shafts && !hurts()[b.id]) b.shafts.count = 0;
      const r = b.rig; arms(b, false); r.root.visible = true; r.root.position.copy(b.pos); r.root.rotation.y = b.face; if (d < 45 || !b.posed) { b.posed = true; sup(b, q, dt, d); }
    }
  }

  bus.on('rest', () => { // whoever went home hurt has rested too, and comes back to her
    for (const id of Object.keys(hurts())) { hurt(id, false); const b = all.get(id); if (!b) continue; b.life = b.max; if (b.shafts) b.shafts.count = 0; if (along.includes(id) && b.able) { arrive(b); if (b.kind !== 'dormouse' || G.one('sky/greenstone', 'season') !== 'season/spring') say(b, 'back', 4); bus.emit('company', { id, on: true }); wickHome(); } }
    for (const id of along) { const b = all.get(id); if (b?.mode === 'with') { b.life = b.max; b.seat = null; b.snap = true; if (b.shafts) b.shafts.count = 0; if (flat(b.pos, P.pos) > 6) arrive(b); } }
  });
  bus.on('died', (e) => { for (const id of along) { const b = all.get(id); if (b?.mode !== 'with') continue; b.mv = b.dig = null; b.under = 0; b.saw = { foe: e.foe?.node || e.foe?.kind || null, place: e.place, lacked: e.lacked }; bus.emit('witness', { id, ...b.saw }); } });
  bus.on('wake', () => { for (const id of along) { const b = all.get(id); if (b?.mode === 'with' || b?.mode === 'after') { arrive(b); b.seat = null; b.snap = true; if (b.saw) { b.saw = null; if (!body.flag(`company/saw/${id}`)) { body.flag(`company/saw/${id}`, 1); hello = { b, t: 1.2, saw: true }; } } } } }); // said once she's up from the fire, and only the first time

  return {
    who: () => along.filter((id) => !hurts()[id]),
    where: (id) => { const b = all.get(id); return b?.rig?.root.visible && !coming(id) ? b.pos : null; },
    /** Everybeast who has ever walked out with her. */
    walked: () => [...all.keys()].filter((id) => body.flag(`company/knows/${id}`)),
    /** How far she's turned from a beast at the table who could be spoken to: if that's less than from any dish, the dishes give way to it (crews.js, larder). */
    faced: () => (guest_ && X.time - guest_.at < 0.2 ? guest_.a : 9),
    beside: (id) => { const b = all.get(id || along[0]); return b && along.includes(b.id) ? b : null; }, name: (id) => (all.get(id) ? all.get(id).name : null), about: (id) => (all.get(id) ? all.get(id).K.does : null),
    /** Where one that's on its way in to supper will sit: crews.js walks it there. */
    seatOf: (id) => { sync(); const b = all.get(id); return b?.able && !b.cpt ? place(b) : null; },
    /** Are they down, and small, because she's holding still by somebeast who hasn't seen her? Nobeast with her speaks up then. */ get hiding() { return hide.on; },
    /** The one who's putting himself in the way of a blow that was hers, till it's over: he's to be seen, just then (seethrough.js). */ get bearing() { const b = along.map((id) => all.get(id)).find((q) => q?.mode === 'with' && (q.takes || q.bears || X.time < (q.boreT || 0))); return b ? { pos: b.pos, tall: b.rig.height, r: 0.45, rig: b.rig, id: b.id } : null; },
    /** After the bell: has it been said, by any of them? */ worn, can: (id) => !!all.get(id)?.able, join, stay, get slots() { return slots; }, KINDS, all,
    sync,
    prompt() {
      if (P.mode !== 'walk' || combat()?.inFight || [...(X.sys.captains?.all.values() || [])].some((c) => c.foe && c.place === G.at())) return null; let best = null, bs = 1e9;
      const faced = (p, r) => { const d = flat(p, P.pos); if (d > r || Math.abs(p.y - P.pos.y) > 1.7) return null; const a = Math.abs(diff(P.face, Math.atan2(p.x - P.pos.x, p.z - P.pos.z))); return a > 0.85 && d > 0.5 ? null : { d, a, s: d + a * 1.6 }; }; // whichever she's turned to: at the table there's always another at her elbow
      if (over) { // supper, and there's nowhere to walk to. But they can be spoken to, and the ones who walked with her first
        if (G.at() !== LIBRARY || lull > 0 || G.one('mercy/bell', 'calledToSleep') === 'status/yes') return null;
        for (const [id, q] of X.crews.beasts) { if (q.loyal || q.place !== LIBRARY || q.mode !== 'guest') continue; const f = faced(q.pos, 2.4), w = body.flag(`company/knows/${id}`), it = f && ((w && thanks(all.get(id))) || has(id)); if (!it || f.s - (w ? 0.6 : 0) >= bs) continue; bs = f.s - (w ? 0.6 : 0); best = { rank: w && !body.flag(`company/supper/${id}`) ? 1.3 : 1, d: f.d, at: V(q.pos.x, q.pos.y + 0.8, q.pos.z), text: words(WORDS.talk, q.face_.by), go: () => { body.flag(`company/supper/${id}`, 1); if (w) body.flag(`company/after/${id}`, 1); ui.say(cap(q.face_.by), [wear(it)]); } }; }
        return best;
      }
      guest_ = null;
      for (const id of X.crews.beasts.keys()) { const q = offers(id), f = q && lull <= 0 && faced(q.pos, 2.8), b = all.get(id); if (!f || f.s >= bs) continue; bs = f.s; best = { rank: 1.3, d: f.d, at: V(q.pos.x, q.pos.y + 0.8, q.pos.z), text: WORDS.on, go: () => { if (along.length >= slots) swap = b; else comes(b); } }; }
      if (best) return best;
      for (const b of all.values()) {
        if (!b.able) continue; const out = along.includes(b.id) && !hurts()[b.id];
        const p = out ? b.mode === 'with' && b.pos : b.mode === 'stool' ? b.pos : G.at() !== LIBRARY || b.mode !== 'table' ? null : b.id === WICK ? X.sys.people?.where?.(WICK)?.pos || X.sys.people?.where?.(WICK) : b.cpt ? b.cpt.restPos : b.off ? null : b.pos; if (!p) continue;
        const f = faced(p, out ? 1.9 : b.cpt && b.mode !== 'stool' ? 3 : seats.get(b.id)?.what === 'bench' ? 3 : 2.3); /* (over the table to it) */ if (!f || (out && ((X.speed || 0) > 0.4 || f.s > 2.5))) continue; // it's beside her all day
        if (!out && (lull > 0 || (b.cpt && b.mode !== 'stool' && (!b.cpt.heard || (hurts()[b.id] && !along.includes(b.id)))))) continue; // not on the press that ended the last talk; and he's asked when he has nothing more to say to her
        const s = f.s + (out ? 3 : 0); if (s >= bs) continue; bs = s;
        const lame = along.includes(b.id) && hurts()[b.id], sits = !out && !lame && b.mode === 'table' && !b.cpt && has(b.id), told = sits && !hurts()[b.id] && body.flag(`company/told/${b.id}`); if (sits) guest_ = { a: f.a, at: X.time }; // one she's fed, or that came home some other way: it can be spoken to before it's asked for anything
        best = { rank: out ? 0.6 : sits && !told ? 1.3 : 1.15, news: !!sits && !told, d: f.d, at: V(p.x, p.y + 0.8, p.z), text: words(out || sits ? WORDS.talk : WORDS.ask, b.name), go: () => { if (out || (sits && !hurts()[b.id])) next = b; else asked(b); } }; // (a menu opened on the press that asked for it would take that press for an answer)
      }
      return best;
    },
    update(dt) {
      for (const b of all.values()) if (b.cpt) chair(b);
      if (X.crews.asleep) { hello = next = swap = null; for (const b of all.values()) if (b.rig) b.rig.root.visible = false; return; } // a scene's playing, and it has whom it needs
      if (owed) { owed = false; if (!all.get(WICK)?.lent) X.sys.people?.giveBack?.(WICK); }
      if (next && !X.input.hit.act) { const b = next; next = null; talk(b); return; } if (swap && !X.input.hit.act) { const b = swap; swap = null; whoSits(b); return; }
      { const v = Math.hypot(P.vel.x, P.vel.z); if (v > 0.6) { const k = 1 - Math.exp(-3.2 * dt); ahead.x += (P.vel.x / v - ahead.x) * k; ahead.z += (P.vel.z / v - ahead.z) * k; } lull = ui.modal ? 1.2 : lull - dt; dumb -= dt; }
      trail(dt); if (along.length) { around(dt); straits(dt); } heeds(dt); vows(); if (hello && !combat()?.inFight && !X.paused && !ui.looking && !ui.state.notice && !X.sys.murmur?.now && body.alive && !hide.on && (hello.t -= dt) <= 0 && (hello.t < (hello.must ? -1 : -12) || clear_(hello.b))) { const { b, saw, must } = hello; hello = null; if (b.mode === 'with') saw ? !b.cpt && speak(b, WORDS.saw) : say(b, 'with', 3, must); }
      hiding(dt); const at_ = !!combat()?.inFight, fight = at_ && !hide.on; let i = 0; if (at_) { if (calmT > 6) { bout++; led = false; for (const b of all.values()) b.deed = null; } calmT = 0; } else calmT += dt; soft_ = meek(); // (a breath in the middle of one isn't another)
      for (const b of all.values()) { if (b.mode === 'with' || b.mode === 'after' || b.mode === 'home' || b.mode === 'stool') { body3(b); step(b, dt, along.includes(b.id) ? along.indexOf(b.id) : i, fight); i++; } }
      table(dt); answers(dt); seat(); streaks(dt); if (quills.t > 0 && (quills.t -= dt) <= 0) quills.m.visible = false;
      if (all.size && !light && along.some((id) => all.get(id)?.kind === 'dormouse')) { light = new THREE.PointLight(0xc8e070, 0, 9, 1); scene.add(light); }
      // The bell's rung, and it walked the whole way. One thing each, once, and nothing after that
      if (rung() && !fight && along.length && P.mode === 'walk' && body.alive && (afterT -= dt) <= 0) { afterT = 1; const b = along.map((id) => all.get(id)).find((q) => q?.mode === 'with' && thanks(q) && clear_(q)); if (b && !X.sys.murmur?.now && !ui.state.notice && X.murmur?.({ id: `company/${b.id}/after`, who: b.id, text: b.lines.after, r: 16, rank: 2, up: 1.3 * (b.K.wear.size || 1.1) }) !== false) { body.flag(`company/after/${b.id}`, 1); afterT = 25; } }
      // now and then, when nothing's happening, it says something. Company, not a commentary
      if (along.length && !fight && !hide.on && P.mode === 'walk' && body.alive && G.at() !== LIBRARY) { quiet -= dt * ((X.speed || 0) > 1 ? 1 : 0.6); if (quiet <= 0 && !rung() && !(X.sys.murmur?.quiet > 0)) { const b = all.get(along[Math.floor(Math.random() * along.length)]); if (b?.mode === 'with' && !clear_(b)) { quiet = 0.5; return; } while (quit() && b?.lines.idle?.[b.turns.idle] === RUNS) b.turns.idle++; if (b?.mode === 'with' && b.turns.idle < (b.lines.idle?.length || 0)) { say(b, 'idle', 4); body.flag(`company/idle/${b.id === WICK ? 'wick' : b.kind}`, b.turns.idle); } quiet = 80 + Math.random() * 70; } } // (it hasn't much to say, and when it's said it, it walks)
    },
    still(dt) { if (ui.modal) lull = 1.2; // a talk or a fire holds the world: it breathes, and sits when she sits
      const rest = X.paused && combat()?.me?.act === 'sit'; sat = rest ? sat + dt : 0; let i = 0;
      for (const id of along) {
        const b = all.get(id); if (!b?.rig || b.mode !== 'with') continue; const s = b.s; i++; b.act.a = null; b.act.st = undefined; s.act = null; s.speed = 0; s.lean = 0; s.look = clamp(diff(b.face, Math.atan2(P.pos.x - b.pos.x, P.pos.z - b.pos.z)), -1, 1);
        if (rest || !ui.modal) b.offP = null; else if (off(b, i, dt)) s.act = null;
        if (rest && !b.seat && (b.snap || sat > 0.8)) { const q = sitBy(b, i); b.seat = q ? q.clone() : b.pos.clone(); if (b.snap) { b.pos.copy(b.seat); b.snap = false; } }
        if (rest && b.seat) { // round to where there's room by the fire, and down
          const dx = b.seat.x - b.pos.x, dz = b.seat.z - b.pos.z, d = Math.hypot(dx, dz); if (d > 0.08) { const k = Math.min(1, (2.6 * dt) / d); b.pos.x += dx * k; b.pos.z += dz * k; b.pos.y += (b.seat.y - b.pos.y) * k; b.ground = b.pos.y; s.speed = 2.6; b.face = turnTo(b.face, Math.atan2(dx, dz), dt * 10); }
          else { b.act.a = 'sit'; s.act = b.act; b.face = turnTo(b.face, P.face, dt * 4); }
        }
        b.rig.root.visible = true; b.rig.root.position.copy(b.pos); b.rig.root.rotation.y = b.face; b.rig.pose(dt, s); if (b.tail) { if (b.seat) b.nook = b.seat; tails(b, dt, false); }
      }
      table(dt);
    },
  };

  function asked(b) {
    if (along.includes(b.id)) { if (hurts()[b.id]) gets(b); else next = b; return; } // the old words, up a moment longer than it was sitting there
    if (hurts()[b.id]) { if (!b.cpt) ui.say(cap(b.name), [WORDS.hurt]); return; }
    if (along.length >= slots) swap = b; else comes(b);
  }
  /** It says it's coming, if it's one that says things, and it gets up from where it was sitting. */
  function comes(b) {
    const q_ = offers(b.id); if (q_) { fell.set(b.id, q_.pos.clone()); if (join(b.id, true)) hello = { b, t: 0.7, must: true }; return; } // it has said it's with her, and it's on its feet
    const p = b.id === WICK ? null : (b.mode === 'stool' || !b.cpt ? b.pos : b.cpt.restPos).clone();
    const it = b.lines.with?.filter((q) => !worn(q)); (it?.length ? ui.say(cap(b.name), [wear(pick(it))]) : Promise.resolve()).then(() => { if (join(b.id) && p) { const q = spot(b, p, false, way); if (q) put(b, q, 0.45); } });
  }
  /** There's no room for another. Which of them sits down is hers to say, and it's nobeast till she's said. */
  function whoSits(b) {
    ui.menu(WORDS.sits, [{ label: WORDS.nobeast }, ...along.map((id) => all.get(id)).filter(Boolean).map((o) => ({ label: cap(o.name), go: () => { say(o, 'home', 3); stay(o.id); b.for = o.id; comes(b); } }))]);
  }
  function talk(b) {
    if (!along.includes(b.id)) { body.flag(`company/told/${b.id}`, 1); ui.menu(cap(b.name), [{ label: words(WORDS.ask, b.name), go: () => asked(b) }, { label: WORDS.leave }], { lede: wear(has(b.id)) }); return; }
    const own = rung() && thanks(b); if (own) body.flag(`company/after/${b.id}`, 1);
    const L = b.lines.idle || [], n = b.turns; while (!own && L[n.idle] && ((L[n.idle] === RUNS && quit()) || worn(L[n.idle]) || !owns(b, L[n.idle]))) n.idle++; // each of them the once, and then there's nothing over the menu
    const it = own || L[n.idle] ? wear(own || L[n.idle++]) : ''; if (!own && !b.cpt) body.flag(`company/idle/${b.id === WICK ? 'wick' : b.kind}`, n.idle); const o = b.for && G.at() === LIBRARY && !hurts()[b.for] ? all.get(b.for) : null, back = o?.able && o.mode === 'table' ? o : null; // whoever sat down so that this one could come
    ui.menu(cap(b.name), [{ label: WORDS.on, go: () => { if (hurts()[b.id]) gets(b); } }, { label: WORDS.home, small: back ? words(WORDS.again, back.name) : WORDS.homeSmall, go: () => { say(b, 'home', 3); stay(b.id); b.for = null; if (back) comes(back); } }], { lede: it });
  }
}
