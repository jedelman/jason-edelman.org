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
//   sinks(rig, dt, foe, real)   how he goes down to it when he's only tired, on the rig he fought with, and slowly (dt's a part of the real one): into the pose `seat` will have him in (default: the same)
//   wearing(rig, dt, foe, s)   how it shows that he's tiring, after his pose, if the common look (slump) won't do for him. s: { k, b, hang, knee, huff }
//   waits(dt, foe)        before the fight, every step he's near: what he's doing when she sees him first
//   begin(foe) step(dt, foe) end(foe, won)   round the fight; step runs every step of it
//   falls(foe)            his last blow: where he'll have got to by the time he sits, if that isn't where he is
//   out(p)                she has left his ground, if that's more than a matter of how far
//   asks(foe)             beaten or not, and no fight on: what she could press where he is before it begins (as a system's prompt)
//   sync()  arena         (arena: { center, r, entry, foe } if the land's isn't right)
// })
// And in his def, for a page who won't strike him: tires: { roll, miss, guard, parry }, what a blow of his that comes to nothing takes out of him, in life (combat.js, wears);
// sits(rig, dt, foe), if the whole of his sitting down is his own (it gives back true when he's down); and `even: true` in a move that can't be longer coming.
// api: arena(id), foe(id), beaten(id), tired(id): he went down without a blow of hers; slump(rig, s); chorus: say(id, lines)
const IDS = ['gnaw', 'buzzard', 'ratking', 'hollowhorn', 'ninefold', 'stillwater', 'brackwater', 'oldsmoke', 'chatterjack', 'tally'];
const PAGE = 'player/page', LIBRARY = 'place/library', YES = 'status/yes';
const WORDS = {
  spare: 'Spare {name}',                             // new
  offer: 'Offer {name} {gift}',                      // new
  untie: 'Untie the knot',                           // new
  spared: 'the page spares {name}',                  // new
  turned: '{name} leaves for the Library\'s table',  // new
  beaten: 'the page beats {name}',                   // new
  tired: '{name} sits down, worn out',               // new: and she hadn't struck him
};

export default async function make(X) {
  const { THREE, scene, G, P, lib, bus, body, ui, Q } = X;
  const all = new Map(), node = (id) => `captain/${id}`, V = (v) => new THREE.Vector3(v.x, v.y, v.z);
  const words = (t, o) => t.replace(/\{(\w+)\}/g, (_, k) => o[k]);
  const api = { arena: (id) => all.get(id)?.arena, foe: (id) => all.get(id)?.foe || null, beaten: (id) => G.one(node(id), 'beaten') === YES, tired: (id) => !!body.flag(`captains/tired/${id}`), all };
  let fight = null, wonT = 0, struck = -9, owed = null; bus.on('hurt', () => { struck = X.time; });
  // Letting her go: in a place with one door, she stands at it and doesn't lift her paw, and after three seconds he's done with her (`lets` in his file). A blow, a
  // roll or a flask, and she isn't leaving yet. He doesn't start on her again till she's come back in from it, or struck him.
  const LETS = 3, at_ = new THREE.Vector3(), door = new THREE.Vector3(); let stands = 0, freed = null; for (const e of ['swing', 'roll', 'sip', 'tire']) bus.on(e, () => { stands = 0; }); // (nor is one who won't strike him leaving while she's behind her lid, or as his blow goes by her; and once he's tiring, and so longer between, she has three times as long. Brackwater's is nearly all door, and he was whole again under her)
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
    if (!c.sits) { const his = c.m.def.sits; c.sits = his || ((r, dt, f) => sits(c, r, dt, f)); c.m.def.sits = (r, dt, f) => { if (c.sits(r, dt, f)) wonT = Math.min(wonT, 0.02); }; } // (down, and the seat has him)
    c.foe = X.sys.combat.spawn(c.m.def, V(c.arena.foe), { id: node(c.id), node: node(c.id), place: c.place, group: node(c.id), face: facing(c), onDown: (f, o) => down(c, o) }); wears(c);
  }
  function take(c) { if (c.foe) { c.foe.remove(); c.foe = null; } }

  // ------------------------------------------------ a page who won't strike him (Jason, 12-26: the gentle way)
  // His bar goes down as his blows go by her (combat.js, wears). This is the rest of it, the same for all of them, laid over whatever he's doing: his breath's in his shoulders, and smokes;
  // he's longer lifting it; between blows it hangs; a great swing gone by has him with a paw on his knee. She strikes him, and there's none of it: it's the fight it always was.
  const STAND = { speed: 0, run: 0, act: null }, SAT = { speed: 0, run: 0, act: { a: 'sit' } }, GETS = 1.3, SITS = 4, PUFF = 0xdde2e2, lips = V(P.pos), mix = (a, b, k) => a + (b - a) * k;
  function wears(c) {
    const r = c.foe.rig, pose = r.pose, j = r.j; c.wear = { k: 0, b: 0, hang: 0, knee: 0, huff: 0, t: 0, kneeT: 0, puffT: 0, own: c.m.wearing ? null : j.armR && j.chest && !r.rats ? 'beast' : j.wingL && j.body && r.kind !== 'ninefold' ? 'bird' : 'none' };
    r.pose = (dt, s) => { rested(r); pose.call(r, dt, c.won && c.foe?.tired ? eyes(c, r, s, c.foe.pos) : s); if (c.foe?.rig === r) wear(c, r, dt); };
  }
  function wear(c, r, dt) {
    const f = c.foe, s = c.wear, on = !f.hers && (c === fight || c.won), v = f.mv, k = on ? 1 - f.life / f.maxLife : 0; s.k += (k - s.k) * Math.min(1, dt * 3); s.huff = Math.max(0, s.huff - dt * 1.7); s.kneeT = on ? Math.max(0, s.kneeT - dt) : 0;
    if (s.k < 0.01 && s.huff <= 0) return;
    const was = Math.sin(s.t), free = f.alive && (!v || v.st === 'r'); s.t += dt * (2.3 + 3 * s.k); s.b = Math.sin(s.t); // 0.4 of a breath a second, to nearly one
    if (f.alive) { s.hang += ((free ? s.k : 0) - s.hang) * Math.min(1, dt * (free ? 3 : 16)); s.knee += ((free && s.kneeT > 0 ? 1 : 0) - s.knee) * Math.min(1, dt * (free && s.kneeT > 0 ? 6 : 9)); }
    s.puffT -= dt; if (was > 0 && s.b <= 0 && on && s.puffT <= 0 && (s.k > 0.4 || (X.sky?.rime || 0) > 0.5)) { s.puffT = 1.9 - s.k; breath(f, 5); if (s.k > 0.5 && free && f.alive) X.sys.sound?.cue?.('puffed', { k: s.k, size: r.size || 1 }, f.pos); }
    if (c.m.wearing) c.m.wearing(r, dt, f, s); else if (s.own !== 'none') slump(r, s, f.alt > 0.5);
  }
  /** The look of it, on anything with makeBeast's joints or makeBird's. */
  function slump(r, s, up) {
    const j = r.j, { k, b, hang: h, knee: n, huff } = s, q = b * (0.25 + 0.75 * k) * (1 - 0.4 * h); r.worn = true;
    if (j.chest) {
      const L = j.armL, R = j.armR; j.rest ||= { l: L.position.y, r: R.position.y, h: j.hips.position.y };
      j.chest.scale.set(1 + 0.03 * q, 1 + 0.02 * q, 1 + 0.08 * q); L.position.y = j.rest.l + 0.035 * q; R.position.y = j.rest.r + 0.035 * q;
      j.chest.rotation.x += 0.06 * q + 0.24 * h + 0.42 * n + 0.16 * huff; j.head.rotation.x -= 0.14 * h + 0.3 * n - 0.1 * huff; // he goes on looking at her
      const e = 0.75 * h; R.rotation.x = mix(R.rotation.x, 0.1, e); j.foreR.rotation.x *= 1 - 0.55 * e; L.rotation.x = mix(L.rotation.x, 0.06, e); j.foreL.rotation.x *= 1 - 0.55 * e; // whatever he has up comes down with them
      if (n > 0.01) { j.hips.position.y -= 0.035 * n; j.legL.rotation.x = mix(j.legL.rotation.x, -0.62, n); j.shinL.rotation.x = mix(j.shinL.rotation.x, 0.75, n); j.legR.rotation.x = mix(j.legR.rotation.x, 0.1, n); j.shinR.rotation.x = mix(j.shinR.rotation.x, 0.45, n); L.rotation.set(mix(L.rotation.x, -0.95, n), 0, mix(L.rotation.z, 0.02, n)); j.foreL.rotation.x = mix(j.foreL.rotation.x, -0.12, n); }
    } else if (!up) {
      j.body.scale.set(1 + 0.03 * q, 1 + 0.04 * q, 1 + 0.03 * q); j.body.rotation.x += 0.05 * q + 0.1 * h + 0.18 * n + 0.12 * huff; j.neck.rotation.x += 0.3 * h + 0.35 * n; j.head.rotation.x -= 0.2 * h + 0.3 * n; if (j.jaw) j.jaw.rotation.x = Math.max(j.jaw.rotation.x, (0.3 * k * (0.6 - 0.4 * b)) + 0.4 * huff);
      j.wingL.rotation.z -= 0.28 * h + 0.3 * n; j.wingR.rotation.z += 0.28 * h + 0.3 * n;
    }
  }
  /** And sitting there, he gets his breath back, a little at a time. */
  function rests(c, r, dt) { const s = c.wear; if (!s || s.own === 'none' || !s.own) return; s.k = Math.max(0.15, s.k - dt * 0.04); s.t += dt * (2.3 + 3 * s.k); s.b = Math.sin(s.t); s.hang = s.knee = s.huff = 0; slump(r, s, false); }
  /** Worn out, and till she has said what's to become of him, it's her he's looking at. */
  const eyes = (c, r, s, p) => { const o = (c.eyes ||= {}); for (const k in o) if (!(k in s)) o[k] = undefined; Object.assign(o, s); if (p.distanceTo(P.pos) < 9) o.look = clamp(turn(r.root.rotation.y, Math.atan2(P.pos.x - p.x, P.pos.z - p.z)), 1); return o; };
  function rested(r) { if (!r.worn) return; r.worn = false; const j = r.j; if (j.chest) { j.chest.scale.setScalar(1); j.armL.position.y = j.rest.l; j.armR.position.y = j.rest.r; } else j.body.scale.setScalar(1); }
  const breath = (f, n) => { const h = f.rig.j?.head; if (!h || f.alt > 1) return; h.getWorldPosition(lips); const z = f.rig.size || 1; X.sys.combat.fx.burst(lips.set(lips.x + Math.sin(f.face) * 0.26 * z, lips.y - 0.02 * z, lips.z + Math.cos(f.face) * 0.26 * z), n, PUFF, { speed: 1.1, size: 0.062 * Math.sqrt(z), g: -0.8, up: 0.4, drag: 3.2, life: 0.55 }); };
  bus.on('tire', ({ foe, how }) => { // it's gone by her: down goes the bar, and out of him goes the breath he had for it
    const c = fight; if (!c || c.foe !== foe || !c.wear) return; const s = c.wear, v = foe.mv, m = v?.m, H = m?.hits ? m.hits[v.i] : m; s.huff = 1; breath(foe, 7); X.sys.sound?.cue?.('worn', { size: foe.rig.size || 1 }, foe.pos);
    const more = m?.hits && v.i < m.hits.length - 1; if (more && Math.random() < s.k - 0.2) { v.enough = true; s.kneeT = 0.5 + 0.5 * s.k; } // three, he meant it to be: he hasn't the breath for the third
    else if (how !== 'guard' && s.k > 0.3 && (H?.red || (H?.r || 0) >= 0.9)) { s.kneeT = 0.7 + 0.8 * s.k; foe.cd = Math.max(foe.cd, 0.3); }
  });
  /** He's slower to lift it, and longer between. (To lift it: from when it flashes it comes down as it always has, or she'd be rolling too soon for a tired one.) */
  function heavy(c, dt) { const f = c.foe, v = f.mv, k = f.hers ? 0 : c.wear?.k || 0; if (k < 0.02) return; if (v) { const H = v.m.hits?.[v.i] || v.m; if (v.st === 'w' && !v.m.even && H.w - v.t > 0.6) v.t -= dt * 0.45 * k; else if (v.enough && v.st === 'r' && v.t + dt * 1.3 >= H.w + H.a + H.r) f.end(); } else if (f.cd > 0 && !(f.stun > 0)) f.cd += dt * (c.wear.kneeT > 0 ? 0.75 : 0.5) * k; }
  /** He's had enough. She hasn't touched him. He gets his breath, with a paw on his knee, and turns to her; and then he lets himself down. */
  function sits(c, r, dt, f) {
    const s = c.wear, to = f.fallen?.to, far = to ? Math.hypot(to.x - f.pos.x, to.z - f.pos.z) : 0; if (to && (far > 0.3 || f.alt > 0.2) && f.t < GETS && (s.goes = (s.goes || 0) + dt) < 6) { f.t = 0; wonT = SITS + 1; f.face += clamp(turn(f.face, Math.atan2(to.x - f.pos.x, to.z - f.pos.z)), dt * 5); r.root.rotation.y = f.face; HOPS.alt = f.alt; r.pose(dt, f.alt > 0.4 ? HOPS : STEPS); return false; } // over nothing, or on the bridge: he goes to where there's ground for him first (buzzard.js, falling)
    const t = f.t, k = Math.max(0, Math.min(1, (t - GETS) / 1.5)); if (k < 0.5) f.face += clamp(turn(f.face, Math.atan2(P.pos.x - f.pos.x, P.pos.z - f.pos.z)), dt * 2.4); r.root.rotation.y = f.face;
    const e = Math.min(1, dt * 4); s.hang += ((k ? 0 : 1) - s.hang) * e; s.knee += ((k ? 0 : 1) - s.knee) * e; if (t < GETS) { r.pose(dt, c.back && t < 1 ? STEPS : STAND); return false; }
    if (!s.down) { s.down = true; s.settled = false; } const slow = dt * (0.06 + 0.36 * k * k); if (c.m.sinks) c.m.sinks(r, slow, f, dt); else r.pose(slow, SAT);
    if (!s.settled && t > GETS + 1.4) { s.settled = true; X.sys.sound?.cue?.('settle', {}, f.pos); } return t > SITS;
  }
  const STEPS = { speed: 1.2, run: 0, act: null }, HOPS = { speed: 1, run: 0, act: null, alt: 1, climb: 1 };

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
  function down(c, o) { // the world has it from the blow itself (a page shut in the next second and a half had her fight him again); the scene comes after
    const f = beat(c), tired = !!o?.tired, was = c.m.falls?.(c.foe) || c.foe.pos, at = c.m.def.seg ? ground(c, was) : clear(c, ground(c, was)); c.back = at === was ? null : at; body.flag(`captains/fell/${c.id}`, [at.x, at.y, at.z, tired ? Math.atan2(P.pos.x - at.x, P.pos.z - at.z) : c.foe.face].map((n) => +n.toFixed(2)));
    if (tired) { body.flag(`captains/tired/${c.id}`, 1); wonT = SITS + 1; if (c.back && c.foe.fallen?.to) { c.foe.fallen.to.copy(at); c.back = null; } // (one place to go to: pulled two ways, the Buzzard got to neither, and stood)
      if (c.wear) { c.wear.down = false; breath(c.foe, 9); X.sys.sound?.cue?.('puffed', { k: 1, size: c.foe.rig.size || 1 }, c.foe.pos); } } // nothing stops, and nothing shakes: he's only tired
    else { X.stop = Math.max(X.stop, 0.12); X.shake = 0.5; wonT = 1.6; } c.won = f; lay(c, at); G.fire(f);
  }

  // ------------------------------------------------ after: he sits where he fell, or where the world has put him
  function seat(c) {
    const at = G.at(node(c.id)), fell = body.flag(`captains/fell/${c.id}`), here = at === c.place && fell;
    const s = here ? { pos: new THREE.Vector3(...fell), face: fell[3] } : at === c.place ? { pos: V(c.arena.foe), face: facing(c) } : X.spot(node(c.id), at);
    if (!c.rest) { const r = (c.rest = c.m.def.rig(X, c.m.def)), pose = r.pose; if (c.m.def.size && r.size === 1) r.resize?.(c.m.def.size); scene.add(r.root); r.pose = (dt, s) => { if (!c.waits) { rested(r); return pose.call(r, dt, s); } rested(r); pose.call(r, dt, eyes(c, r, s, c.restPos)); rests(c, r, dt); }; }
    c.waits = at === c.place && api.tired(c.id) && G.one(node(c.id), 'sparedBy') !== PAGE;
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
    slump: (r, s) => slump(r, s),
    /** Worn out, and still on his feet: whatever he'll let fall is his till he sits (finds.js). */
    holds(id) { const c = id && all.get(id.split('/')[1]); return !!(c?.won && c.foe?.tired && c.foe.t < GETS); },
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
      if (f.machine.startsWith('captain/') && f.transition === 'beaten') return words(api.tired(f.machine.split('/')[1]) ? WORDS.tired : WORDS.beaten, { name: X.named(f.machine) });
      if (f.machine === 'custom/sparing') return f.transition === 'spare' ? words(WORDS.spared, { name: X.named(f.params.captain) }) : f.transition === 'turn' || f.transition === 'untie' ? words(WORDS.turned, { name: X.named(f.params.captain) }) : '';
    },
    /** While a talk holds the world he goes on breathing. */
    still(dt) { if (owed) owed.none = 0; for (const c of all.values()) if (c.rest?.root.visible) { if (c.m.seat) c.m.seat(c.rest, dt, c); else c.rest.pose(dt, { speed: 0, run: 0, act: { a: 'sit' } }); } },
    update(dt) {
      if (step) stepping(dt);
      if (owed) { owed.t += dt; owed.none = step || owed.c.talk || X.sys.murmur?.now?.who === node(owed.c.id) ? 0 : owed.none + dt; if (owed.t > 3.6 && owed.none > 1.4) { ui.toast(owed.text); owed = null; } } // what he'd had of hers is told her when he's done speaking, and not over him
      if (wonT > 0 && (wonT -= dt) <= 0) {
        const c = fight || [...all.values()].find((q) => q.won); wonT = 0;
        if (c?.won) { const t = c.foe?.tired; c.won = null; if (t) { const q = body.flag(`captains/fell/${c.id}`); body.flag(`captains/fell/${c.id}`, [q[0], q[1], q[2], +c.foe.face.toFixed(2)]); } if (c.foe?.owned) owed = { c, text: c.foe.owned, t: 0, none: 0 }; leave(true); take(c); sync(); if (t && c.rest) { if (c.m.seat) c.m.seat(c.rest, 0.3, c); else c.rest.pose(0.3, SAT); } }
      }
      lying.id = null; let least = 14; for (const c of all.values()) {
        const w = c.won && c.foe, r = !w && c.rest && c.restAt === c.place && c.rest.root.visible && (c.talk || G.one(node(c.id), 'sparedBy') !== PAGE) ? c.rest : null; if (!w && !r) continue;
        const p = w ? c.foe.pos : c.restPos, d = p.distanceTo(P.pos); if (d < least) { least = d; lying.id = c.id; lying.pos = p; lying.rig = w ? c.foe.rig : r; lying.r = c.m.def.r || 0.5; lying.tall = w ? c.foe.tall : (r.height || 1.4) * (r.size || 1) * 0.75; }
      }
      for (const c of all.values()) {
        const d = near(c), beaten = api.beaten(c.id);
        if (c.rest) { c.rest.root.visible = (d < 60 || c.restAt !== c.place) && !out(c); if (c.rest.root.visible) { const h = c.rest.j?.head; if (h && c.nod) h.rotation.y -= c.nod; c.nod = 0; if (c.m.seat) c.m.seat(c.rest, dt, c); else c.rest.pose(dt, { speed: 0, run: 0, act: { a: 'sit' } }); if (h) looks(c, h, dt); } }
        if (c.won) { c.m.step?.(dt, c.foe); if (c.back) c.foe.pos.lerp(c.back, Math.min(1, dt / Math.max(dt, c.foe.tired ? GETS - c.foe.t : wonT))); continue; } // he's going down
        if (beaten) continue;
        if (!c.foe) { if (d < 45 && X.sys.combat) put(c); continue; }
        if (d > 60 && c !== fight) { take(c); continue; }
        if (c === fight) {
          c.m.step?.(dt, c.foe); heavy(c, dt);
          const out = c.m.out?.(P.pos) || d > c.arena.r + 7 || Math.abs(P.pos.y - c.arena.center.y) > 7 || G.at() !== c.place; c.away = out ? c.away + dt : 0;
          if (c.m.lets && !out && P.mode === 'walk' && (c.foe.hers || !X.sys.combat.guarding) && doors(c)) { const lets = LETS * (!c.foe.hers && c.foe.life < c.foe.maxLife ? 3 : 1); stands += dt; if (stands > lets - 1.6 && !c.foe.mv) c.foe.cd = Math.max(c.foe.cd, 0.5); if (stands > lets) { freed = { at: door.clone(), life: c.foe.maxLife }; leave(false); continue; } } else stands = 0; // (he has stopped coming at her before that: he's watching her go)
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
