// The captains: the ten who hold a piece of Mercy, or the count. This file is what they share; each has a file of his own
// under captains/, which is who he is and how he fights.
//
// A captain waits on his own ground (land.js, arenas) for as long as the world says he stands (captain/x, state). The
// fight begins when she walks in among his things and the world would let him be beaten there; it's over when she's out
// of it, down, or he is. Beating him is a firing (captain/x, beaten), and what he held is then lying where he fell
// (finds.js). He isn't dead. He sits where he went down till the world says he's somewhere else, and she can spare him,
// and answer what drives him (custom/sparing).
//
// captains/<id>.js: export default (X, api) => ({
//   title                 under his name, as v1 has it
//   def                   combat's (foes.js, KINDS), with boss: true and rig(X); his moves may be { t: 'custom', run }
//   lines: { meet, spare, spared, turn, turned, idle }   what's said: strings, or lists of them (X.ui.say, who = his name)
//   seat(rig, dt, k)      how he sits once he's beaten (default: rig.pose with { a: 'sit' })
//   waits(dt, foe)        before the fight, every step he's near: what he's doing when she sees him first
//   begin(foe) step(dt, foe) end(foe, won)   round the fight; step runs every step of it
//   falls(foe)            his last blow: where he'll have got to by the time he sits, if that isn't where he is
//   out(p)                she has left his ground, if that's more than a matter of how far
//   asks(foe)             beaten or not, and no fight on: what she could press where he is before it begins (as a system's prompt)
//   sync()  arena         (arena: { center, r, entry, foe } if the land's isn't right)
// })
// api: arena(id), foe(id), beaten(id), chorus: say(id, lines)
const IDS = ['gnaw', 'buzzard', 'ratking', 'hollowhorn', 'ninefold', 'stillwater', 'brackwater', 'oldsmoke', 'chatterjack', 'tally'];
const PAGE = 'player/page', LIBRARY = 'place/library', YES = 'status/yes';
const WORDS = {
  spare: 'Spare {name}',                             // new
  offer: 'Offer {name} {gift}',                      // new
  untie: 'Untie the knot',                           // new
  spared: 'the page spares {name}',                  // new
  turned: '{name} leaves for the Library\'s table',  // new
  beaten: 'the page beats {name}',                   // new
};

export default async function make(X) {
  const { THREE, scene, G, P, lib, bus, body, ui, Q } = X;
  const all = new Map(), node = (id) => `captain/${id}`, V = (v) => new THREE.Vector3(v.x, v.y, v.z);
  const words = (t, o) => t.replace(/\{(\w+)\}/g, (_, k) => o[k]);
  const api = { arena: (id) => all.get(id)?.arena, foe: (id) => all.get(id)?.foe || null, beaten: (id) => G.one(node(id), 'beaten') === YES, all };
  let fight = null, wonT = 0, struck = -9, owed = null; bus.on('hurt', () => { struck = X.time; });
  // Letting her go: in a place with one door, she stands at it and doesn't lift her paw, and after three seconds he's done with her (`lets` in his file). A blow, a
  // roll or a flask, and she isn't leaving yet. He doesn't start on her again till she's come back in from it, or struck him.
  const LETS = 3, at_ = new THREE.Vector3(), door = new THREE.Vector3(); let stands = 0, freed = null; for (const e of ['swing', 'roll', 'sip']) bus.on(e, () => { stands = 0; });
  const doors = (c) => { const best = { d: 9 }, by = (p, r) => { if (!p) return; const d = Math.hypot(p.x - P.pos.x, p.z - P.pos.z); if (d < r && Math.abs(p.y - P.pos.y) < 1.8 && d < best.d) { best.d = d; door.copy(p); } };
    for (const w of X.sys.crossings?.list || []) { if (w.to === c.place) by(w.top, 1.8); if (w.from === c.place && (!w.tool || G.holds(w.tool))) by(w.foot, 1.1); } const j = lib.landmarks.daws?.[c.place]; by(j && at_.set(j.x, P.pos.y, j.z), 1.8); return best.d < 9; };
  const lying = { id: null, pos: null, tall: 1, r: 0.5, rig: null }; // (get fallen)

  await Promise.all(IDS.map(async (id) => {
    let m;
    try { m = (await import(`./captains/${id}.js`)).default(X, api); } catch (e) { if (/import/i.test(e.message)) throw e; X.broke?.(`captains/${id}`, e); return; }
    if (!m?.def) return;
    const home = G.one(node(id), 'at'), place = m.place || HOME[id] || home, a = m.arena || lib.arenas[place]; if (!a) return;
    const name = G.one(node(id), 'name') || m.def.name; m.def.name = name; m.def.title = m.title || m.def.title; m.def.boss = true;
    all.set(id, { id, m, place, arena: a, name, foe: null, rest: null });
  }));

  /** Up from the table and out with her: companions.js has him then, and he isn't sitting there as well. */
  const out = (c) => { const m = X.crews.asleep ? null : X.sys.companions?.all?.get(node(c.id))?.mode; return !!m && m !== 'table' && m !== 'gone'; }; // (but a scene has him in his seat)
  /** How the world would have it if he went down here and now. */
  const beat = (c) => ({ machine: node(c.id), transition: 'beaten', params: { who: PAGE, place: c.place } });
  const near = (c) => Math.hypot(P.pos.x - c.arena.center.x, P.pos.z - c.arena.center.z);
  const facing = (c) => Math.atan2(c.arena.entry.x - c.arena.foe.x, c.arena.entry.z - c.arena.foe.z);

  function put(c) { // standing on his ground, not yet minding her
    c.m.def.calm = true;
    c.foe = X.sys.combat.spawn(c.m.def, V(c.arena.foe), { id: node(c.id), node: node(c.id), place: c.place, group: node(c.id), face: facing(c), onDown: () => down(c) });
  }
  function take(c) { if (c.foe) { c.foe.remove(); c.foe = null; } }

  function begin(c) {
    fight = c; c.away = 0; stands = 0; freed = null; c.m.def.calm = false; c.m.begin?.(c.foe);
    c.foe.rouse(); ui.boss(c.foe); ui.notice(c.name, c.m.title || '', { red: true }); X.lock = c.foe;
    bus.emit('captain', { id: c.id, on: true });
    if (!body.flag(`captains/met/${c.id}`)) { body.flag(`captains/met/${c.id}`, 1); const l = c.m.greeting?.() ?? c.m.lines?.meet; if (l) api.voice(c.id, l, { key: 'meet', hold: 4.2 }); } // once, the first time; a file that has him speak before the fight sets the flag itself
  }
  function leave(won) { // out of it: he's whole again, and waiting
    const c = fight; if (!c) return; fight = null; ui.boss(null);
    c.m.end?.(c.foe, won); bus.emit('captain', { id: c.id, on: false, won });
    if (!won && c.foe) { c.m.def.calm = true; c.foe.forget(); if (X.lock === c.foe) X.lock = null; }
  }
  /** Is there floor here at his level for a body this wide, and nothing standing in it? Its height, or null. */
  const pa = V(P.pos), pb = V(P.pos), room = (x, z, y, R, up_ = 0.4) => {
    const h = X.floorBelow(x, y + 0.8 + up_, z, 1.6 + up_); if (!h || Math.abs(h.point.y - y) > up_) return null; const w = lib.waterAt(x, z, h.point.y); if (w !== null && w > h.point.y + 0.3) return null;
    for (const up of [0.45, 0.95]) { pa.set(x, h.point.y + up, z); for (let k = 0; k < 8; k++) if (X.solidBetween(pa, pb.set(x + Math.sin(k * 0.785) * R, pa.y, z + Math.cos(k * 0.785) * R))) return null; }
    return h.point.y;
  };
  /** Where she'd stand to him: before him, her arm's length and his off, going round from where she is till there's room. */
  const REACH = 1.5; function stood(c, at) {
    const D = (c.m.def.r || 0.5) + REACH, a0 = Math.atan2(P.pos.x - at.x, P.pos.z - at.z);
    for (let k = 0; k < 21; k++) { const a = a0 + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.3, x = at.x + Math.sin(a) * D, z = at.z + Math.cos(a) * D, y = room(x, z, at.y, 0.45); if (y !== null && !X.solidBetween(pa.set(at.x, at.y + 0.9, at.z), pb.set(x, y + 0.9, z))) return { a, D, x, y, z }; }
    return null;
  }
  /** Down against a wall or in among the furniture, he's shuffled out to where there's room for him and for her: the nearest such, not in anybeast else's lap, nor on top of her (struck out of the air as he came at her, he was). */
  function clear(c, at) {
    const R = (c.m.def.r || 0.5) + 0.35, others = [...all.values()].filter((q) => q !== c && q.rest && q.restAt === c.place).map((q) => q.restPos), p = V(at);
    for (let d = 0; d < 3.3; d += 0.4) for (let k = 0; k < (d ? 14 : 1); k++) {
      p.set(at.x + Math.sin(k * 0.449) * d, at.y, at.z + Math.cos(k * 0.449) * d); const y = room(p.x, p.z, at.y, R); if (y === null) continue; p.y = y;
      if (X.regionOf(p) !== c.place || Math.hypot(P.pos.x - p.x, P.pos.z - p.z) < R || others.some((q) => q.distanceTo(p) < 2.4) || (d && X.solidBetween(pa.set(at.x, at.y + 1.1, at.z), pb.set(p.x, y + 1.1, p.z))) || !stood(c, p)) continue; return d ? p : at;
    }
    return at;
  }
  /** Where he'll sit: where he went down; or, if she had drawn him off his own ground, just back over the line, or she'd stand by him and never be able to spare him (prompt() goes by the place she's in). */
  function ground(c, at) {
    if (X.regionOf(at) === c.place) return at; const p = V(at), o = c.arena.center, d = Math.hypot(o.x - at.x, o.z - at.z);
    for (let k = 0, into = 0; k < d; k += 0.25) {
      const h = X.floorBelow((p.x = at.x + ((o.x - at.x) * k) / d), at.y + 1.5, (p.z = at.z + ((o.z - at.z) * k) / d), 4); if (h) p.y = h.point.y;
      into = X.regionOf(p) === c.place ? into + 0.25 : 0; if (h && into > 1.2) return p;
    }
    return V(c.arena.foe);
  }
  /** And what he lets fall: a pace to one side of him and nearer her, in the clear, so it's there to be seen when he has sat
   *  down. Not behind him, not half in a wall. (finds.js lays a piece this far one way of the mark, and a tool as far the other.) */
  const LAID = 0.75; function lay(c, at) {
    const mine = [...(G.one(`piece/${c.id}`, 'isPiece') ? ['piece'] : []), ...(TOOL[c.id] || [])], R = (c.m.def.r || 0.5) + 0.4, a0 = Math.atan2(P.pos.x - at.x, P.pos.z - at.z), p = V(at); if (!mine.length) return;
    const good = (x, z, up, before = 0.2) => { const y = room(x, z, at.y, 0.4, up); if (y === null) return false; const w = lib.waterAt(x, z); return (w === null || y > w - 0.3) && Math.hypot(x - at.x, z - at.z) > R && (x - at.x) * Math.sin(a0) + (z - at.z) * Math.cos(a0) > before && X.regionOf(pb.set(x, y, z)) === c.place && !X.solidBetween(pa.set(at.x, at.y + 0.7 + up * 0.5, at.z), pb.set(x, y + 0.5, z)); };
    for (const up of [0.4, 1.05]) for (const far of [0.75, 1.25, 1.9, 2.6]) for (let k = 0; k < 12; k++) {
      const a = a0 + (k % 2 ? 1 : -1) * (0.85 + (Math.floor(k / 2) - 2) * 0.22), x = at.x + Math.sin(a) * (R + far), z = at.z + Math.cos(a) * (R + far), m = mine[0] === 'piece' ? x - LAID : x + LAID; // so the first of them comes down at x, z
      if (!good(x, z, up) || mine.length > 1 && !good(m - LAID, z, up, -0.6)) continue; body.flag(`finds/fell/${node(c.id)}`, [m, at.y, z, 0.1].map((n) => +n.toFixed(2))); return;
    }
  }
  function down(c) { // the world has it from the blow itself (a page shut in the next second and a half had her fight him again); the scene comes after
    const f = beat(c), was = c.m.falls?.(c.foe) || c.foe.pos, at = c.m.def.seg ? ground(c, was) : clear(c, ground(c, was)); c.back = at === was ? null : at; body.flag(`captains/fell/${c.id}`, [at.x, at.y, at.z, c.foe.face].map((n) => +n.toFixed(2)));
    X.stop = Math.max(X.stop, 0.12); X.shake = 0.5; wonT = 1.6; c.won = f; lay(c, at); G.fire(f);
  }

  // ------------------------------------------------ after: he sits where he fell, or where the world has put him
  function seat(c) {
    const at = G.at(node(c.id)), fell = body.flag(`captains/fell/${c.id}`), here = at === c.place && fell;
    const s = here ? { pos: new THREE.Vector3(...fell), face: fell[3] } : at === c.place ? { pos: V(c.arena.foe), face: facing(c) } : X.spot(node(c.id), at);
    if (!c.rest) { c.rest = c.m.def.rig(X, c.m.def); if (c.m.def.size && c.rest.size === 1) c.rest.resize?.(c.m.def.size); scene.add(c.rest.root); }
    c.rest.root.position.copy(s.pos); c.rest.root.rotation.y = c.toward?.at === at ? c.toward.a : s.face ?? 0; c.restAt = at; c.restPos = s.pos;
  }
  const lines = (c, k) => { const l = c.m.lines?.[k]; return !l ? null : Array.isArray(l) ? l : [l]; };
  const say = (c, k) => { const l = lines(c, k); return l ? ui.say(c.name, l) : Promise.resolve(); };
  // Mercy, and what turns him: she steps round and back to where the two of them can look at each other, her blade at her hip
  // and her lid on her back, and he turns to her. Then it's said (and main.js has the lens on the two of them). Turned, the world
  // has him at the Library from her press; here he's kept (`talk`) where he sits till he's had his say.
  let step = null;
  function before(c, then) {
    const p = c.restPos, s = stood(c, p), a = Math.atan2(P.pos.x - p.x, P.pos.z - p.z), to = s ? s.a : a; X.lock = null; if (X.sys.combat?.me) X.sys.combat.me.drawn = -9;
    const f0 = c.rest.root.rotation.y; step = { c, then, t: 0, T: s ? Math.min(0.9, 0.3 + 0.2 * Math.hypot(s.x - P.pos.x, s.z - P.pos.z)) : 0.3, a, da: turn(a, to), d: Math.hypot(P.pos.x - p.x, P.pos.z - p.z), D: s?.D, y0: P.pos.y, y: s?.y, f0, df: c.m.def.seg ? 0 : turn(f0, to), p0: P.face, dp: turn(P.face, to + Math.PI) };
    c.toward = { at: c.restAt, a: f0 + step.df }; c.talk = true;
  }
  const turn = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
  function stepping(dt) {
    const s = step, p = s.c.restPos, done = () => { s.c.talk = false; sync(); }; if (!body.alive) { step = null; done(); return; } if (P.mode !== 'walk') { step = null; s.then().then(done); return; }
    s.t += dt; const k = Math.min(1, s.t / s.T), e = k * k * (3 - 2 * k), a = s.a + s.da * e; P.face = s.p0 + s.dp * Math.min(1, e * 1.6); if (!s.c.m.def.seg) s.c.rest.root.rotation.y = s.f0 + s.df * e;
    if (s.D) { const d = s.d + (s.D - s.d) * e, x = p.x + Math.sin(a) * d, z = p.z + Math.cos(a) * d; P.vel.set(0, 0, 0); P.pos.x = x; P.pos.z = z; if (k === 1) P.pos.y = Math.max(P.pos.y, s.y); }
    if (k === 1) { step = null; s.then().then(done); }
  }
  /** What he says with nothing stopping, over his head, in a fight or out of one: his first words to her, a taunt, a count. */
  api.voice = (id, text, o = {}) => { const c = all.get(id); return X.murmur ? X.murmur({ id: `captain/${id}/${o.key || text}`, who: node(id), text, through: true, over: true, r: 60, up: (c?.foe?.tall || 1.4) * 1.05 + 0.2, ...o }) : X.say(text); };
  api.say = (id, l) => ui.say(all.get(id).name, Array.isArray(l) ? l : [l]);

  /** What would turn him: a firing the world would allow now, or null. */
  function answer(c) {
    const me = node(c.id), motive = G.one(me, 'motive'), place = c.place; if (!motive) return null;
    const crew = [...G.w.facts].find(([k, v]) => k.endsWith('\u0000bossedBy') && k.startsWith('crew/') && v.some((x) => x.node === me))?.[0].split('\u0000')[0];
    if (crew) { const f = { machine: 'custom/sparing', transition: 'untie', params: { who: PAGE, captain: me, motive, crew, place } }; if (G.may(f).fired) return { f, text: WORDS.untie }; }
    for (const [k, v] of G.w.facts) {
      const [gift, p] = k.split('\u0000'); if (p !== 'answers' || !v.some((x) => x.node === motive) || !G.holds(gift)) continue;
      const f = { machine: 'custom/sparing', transition: 'turn', params: { who: PAGE, captain: me, motive, gift, place } };
      if (G.may(f).fired) return { f, text: words(WORDS.offer, { name: c.name, gift: gift.startsWith('food/') ? X.crews.dish(gift) : X.thing(gift) }) };
    }
    return null;
  }

  /** Spared, and what would turn him isn't anything she has: his eye goes to the food she's carrying, and away again. Nothing said. */
  function looks(c, h, dt) {
    const d = c.restPos.distanceTo(P.pos);
    if (d > 5.5) c.eyed = false; else if (!c.eyed && d < 2.8 + (c.m.def.r || 0.5) && !step && !c.talk && P.mode === 'walk') { c.eyed = true; if (c.restAt === c.place && G.one(node(c.id), 'sparedBy') === PAGE && X.crews.held?.().length && !answer(c)) c.look = { t: 0 }; }
    if (!c.look) return; const t = (c.look.t += dt), her = clamp(turn(c.rest.root.rotation.y, Math.atan2(P.pos.x - c.restPos.x, P.pos.z - c.restPos.z)), 1), off = her > 0 ? -0.75 : 0.75, k = (a, b) => { const u = Math.max(0, Math.min(1, (t - a) / (b - a))); return u * u * (3 - 2 * u); };
    c.nod = her * k(0.4, 0.75) + (off - her) * k(1.7, 2.2) - off * k(3.3, 3.9); h.rotation.y += c.nod; if (t > 3.9) c.look = null;
  }
  const clamp = (x, m) => Math.max(-m, Math.min(m, x));

  function sync() {
    for (const c of all.values()) {
      if (c.talk) continue;
      if (api.beaten(c.id)) { if (c.foe && !(wonT > 0 && c === fight)) take(c); if (!c.foe) seat(c); }
      c.m.sync?.();
    }
  }

  return Object.defineProperties(api, Object.getOwnPropertyDescriptors({ // (not Object.assign, which would read each getter once and keep the answer)
    /** The land's own Buzzard steps aside (main.js). */
    get drawn() { return all.has('buzzard'); },
    get fighting() { return fight?.id || null; },
    /** Whose ground she's fighting on, while she is: a line between places that she steps over doesn't count till it's done with, or
     *  he'd go down where the world can't hear of it (main.js). A way he's holding shut stays shut. */
    get held() { return fight && !api.beaten(fight.id) && Math.abs(P.pos.y - fight.arena.center.y) < 3 ? fight.place : null; },
    /** Beaten, and not yet done with: from the last blow till she has spared him and he's had his say. He's what she's looking at, so he's
     *  drawn whole and the lens goes round him. The nearest such: { id, pos, tall, r, rig }, or null. */
    get fallen() { return lying.id ? lying : null; },
    /** Where he is: on his feet, or sitting. */
    where(id) { const c = all.get(id.split('/')[1]); return id.startsWith('captain/') && c ? c.foe?.pos || (c.rest ? c.restPos : null) : null; },
    /** Tests: into a captain's ground, by the way she'd come in. The world has to have her in his place already. */
    enter(id) { const c = all.get(id); X.stand(V(c.arena.entry)); return c.arena; },
    sync,
    prompt() {
      if (fight || step) return null; let asks = null; for (const c of all.values()) if (c.foe && !c.rest && c.m.asks) asks ||= c.m.asks(c.foe);
      for (const c of [...all.values()].filter((q) => q.rest && q.restAt === G.at() && !out(q)).sort((a, b) => a.restPos.distanceTo(P.pos) - b.restPos.distanceTo(P.pos))) { // the nearest: at the table they sit elbow to elbow
        const d = c.restPos.distanceTo(P.pos); if (d > 2.6 + (c.m.def.r || 0.5)) continue; if (asks && (asks.d < d || (asks.at.x - P.pos.x) * Math.sin(P.face) + (asks.at.z - P.pos.z) * Math.cos(P.face) > asks.d * 0.75)) break;
        const f = { machine: 'custom/sparing', transition: 'spare', params: { who: PAGE, captain: node(c.id), place: c.restAt } }, at = V(c.restPos); at.y += 0.8;
        if (c.restAt === c.place && G.may(f).fired) return { text: words(WORDS.spare, { name: c.name }), f, rank: 1.3, news: true, at, d, go: () => { ui.notice(''); before(c, () => { X.sys.combat.act?.('offer', 1.2); const said = say(c, 'spare'); bus.emit('spared', { id: c.id }); return said; }); } };
        const a = c.restAt === c.place && answer(c);
        if (a) return { text: a.text, f: a.f, rank: 1.3, news: true, at, d, go: () => before(c, () => { X.sys.combat.act?.('offer', 1.4); const said = say(c, 'turn'); bus.emit('turned', { id: c.id }); return said; }) };
        const key = c.restAt === LIBRARY ? 'turned' : G.one(node(c.id), 'sparedBy') === PAGE ? 'spared' : 'idle', who = X.sys.people, once = key === 'turned' && /^(tally|ratking)$/.test(c.id); // (the bread and the broth are the supper's, and said once)
        const idle = !who?.spent?.(node(c.id), once ? 'end' : key) && (!once || who?.facts?.().feast) && lines(c, key); // nobeast says a thing a third time (people.js, spent)
        if (idle) return { text: `Speak with ${c.name}`, rank: c.restAt === c.place ? 1 : !c.heard ? 1.3 : X.sys.companions?.can(node(c.id)) ? 0.95 : 1, news: c.restAt !== c.place && !c.heard, at, d, go: () => { who?.took?.(node(c.id), once ? 'end' : key); c.heard = c.restAt !== c.place; P.face = Math.atan2(c.restPos.x - P.pos.x, c.restPos.z - P.pos.z); ui.say(c.name, idle); } }; // at the Library, once she's had his word, asking him along comes first (companions.js): under 1, or at arm's length the two are level and the old words keep it (main.js, standing)
      }
      return asks;
    },
    chronicle(f) {
      if (f.machine.startsWith('captain/') && f.transition === 'beaten') return words(WORDS.beaten, { name: X.named(f.machine) });
      if (f.machine === 'custom/sparing') return f.transition === 'spare' ? words(WORDS.spared, { name: X.named(f.params.captain) }) : f.transition === 'turn' || f.transition === 'untie' ? words(WORDS.turned, { name: X.named(f.params.captain) }) : '';
    },
    /** While a talk holds the world he goes on breathing. */
    still(dt) { if (owed) owed.none = 0; for (const c of all.values()) if (c.rest?.root.visible) { if (c.m.seat) c.m.seat(c.rest, dt, c); else c.rest.pose(dt, { speed: 0, run: 0, act: { a: 'sit' } }); } },
    update(dt) {
      if (step) stepping(dt);
      if (owed) { owed.t += dt; owed.none = step || owed.c.talk || X.sys.murmur?.now?.who === node(owed.c.id) ? 0 : owed.none + dt; if (owed.t > 3.6 && owed.none > 1.4) { ui.toast(owed.text); owed = null; } } // what he'd had of hers is told her when he's done speaking, and not over him
      if (wonT > 0 && (wonT -= dt) <= 0) {
        const c = fight || [...all.values()].find((q) => q.won); wonT = 0;
        if (c?.won) { c.won = null; if (c.foe?.owned) owed = { c, text: c.foe.owned, t: 0, none: 0 }; leave(true); take(c); sync(); }
      }
      lying.id = null; let least = 14; for (const c of all.values()) {
        const w = c.won && c.foe, r = !w && c.rest && c.restAt === c.place && c.rest.root.visible && (c.talk || G.one(node(c.id), 'sparedBy') !== PAGE) ? c.rest : null; if (!w && !r) continue;
        const p = w ? c.foe.pos : c.restPos, d = p.distanceTo(P.pos); if (d < least) { least = d; lying.id = c.id; lying.pos = p; lying.rig = w ? c.foe.rig : r; lying.r = c.m.def.r || 0.5; lying.tall = w ? c.foe.tall : (r.height || 1.4) * (r.size || 1) * 0.75; }
      }
      for (const c of all.values()) {
        const d = near(c), beaten = api.beaten(c.id);
        if (c.rest) { c.rest.root.visible = (d < 60 || c.restAt !== c.place) && !out(c); if (c.rest.root.visible) { const h = c.rest.j?.head; if (h && c.nod) h.rotation.y -= c.nod; c.nod = 0; if (c.m.seat) c.m.seat(c.rest, dt, c); else c.rest.pose(dt, { speed: 0, run: 0, act: { a: 'sit' } }); if (h) looks(c, h, dt); } }
        if (c.won) { c.m.step?.(dt, c.foe); if (c.back) c.foe.pos.lerp(c.back, Math.min(1, dt / Math.max(dt, wonT))); continue; } // he's going down
        if (beaten) continue;
        if (!c.foe) { if (d < 45 && X.sys.combat) put(c); continue; }
        if (d > 60 && c !== fight) { take(c); continue; }
        if (c === fight) {
          c.m.step?.(dt, c.foe);
          const out = c.m.out?.(P.pos) || d > c.arena.r + 7 || Math.abs(P.pos.y - c.arena.center.y) > 7 || G.at() !== c.place; c.away = out ? c.away + dt : 0;
          if (c.m.lets && !out && P.mode === 'walk' && doors(c)) { stands += dt; if (stands > 1.4 && !c.foe.mv) c.foe.cd = Math.max(c.foe.cd, 0.5); if (stands > LETS) { freed = { at: door.clone(), life: c.foe.maxLife }; leave(false); continue; } } else stands = 0; // (he has stopped coming at her before that: he's watching her go)
          if (c.away > (X.time - struck < 5 ? 7 : 3) || !body.alive || P.mode !== 'walk' && G.at() !== c.place) leave(false); // knocked out of a doorway isn't leaving; gone down a well is
          continue;
        }
        if (d < 30) c.m.waits?.(dt, c.foe);
        if (freed && c.m.lets) { if (freed.at.distanceTo(P.pos) < 5 && c.foe.life >= freed.life - 0.5) continue; freed = null; }
        if (!fight && c.foe.state === 'idle' && P.mode === 'walk' && P.grounded && body.alive && G.at() === c.place && d < (c.m.near || c.arena.r + 0.4) && Math.abs(P.pos.y - c.arena.center.y) < 3 && G.may(beat(c)).fired) begin(c);
      }
    },
  }));
}
const TOOL = { gnaw: ['tool/billhook'], ninefold: ['tool/mattock'] }; // what else they drop
const HOME = { gnaw: 'place/mill', buzzard: 'place/ashbridge', ratking: 'place/culvert', hollowhorn: 'place/barnloft', ninefold: 'place/barrowhalls', stillwater: 'place/heron', brackwater: 'place/pollard', oldsmoke: 'place/burning', chatterjack: 'place/granary', tally: 'place/granary' };
