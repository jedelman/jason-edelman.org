// The ways that want a tool and aren't walked: the rope up a cliff, into the loft and up the well; the pole over the
// barrow's fallen door; the coracle to Heronsholme and the great pollard; the lantern down to the Springhead.
//
// The land says where each is taken and where it puts her (land.js, crossings). The world says whether she may
// (custom/walking), and the firing comes first: this is the going itself.
//
// A prompt is a verb and a thing; the rope, the pole and the boat she can see for herself. Without what it wants, a way says
// nothing the first time she stands by it: the land has a rope's end over the thorn, a landing-stage, a coracle drawn up, a
// beam over the loft's door. If she comes back and still hasn't got it, she's told what would do (WORDS.wants).
//
// Three more are main.js's (the tower's broken stair, the Holloway's vault, Tithe Hill's bank): it offers each at one spot.
// They're offered here too, the same firing and the same words, wherever she'd stand to do it.
import makeAcorns from './acorns.js';
import { makeBeast } from './foes.js';

const WORDS = { // all new
  'way/rookery/ridge': ['Climb to the thorn', 'Slide down to the Rookery'],
  'way/barn/barnloft': ['Climb to the loft', 'Slide down to the barn'],
  'way/barrows/barrowhalls': ['Vault the fallen stones', 'Climb back up to the barrows'],
  'way/mill/heron': ['Row to Heronsholme', 'Row back to the mill'],
  'way/carr/pollard': ['Row to the great pollard', 'Row back to the Carr'],
  'way/pollard/springhead': ['Go down into the dark', 'Climb back up to the pollard'],
  'way/springhead/granary': ['Climb the well', 'Slide down the well'],
  row: 'the page rows to {place}',
  // the second time, and after: in the shape of the mill's hoist, which "would hold a rope" (main.js, landPrompt)
  wants: {
    'way/rookery/ridge': 'The thorn up there would hold a rope.',
    'way/barn/barnloft': 'The beam over the door would hold a rope.',
    'way/barrows/barrowhalls': 'A pole would carry you over the stones.',
    'way/mill/heron': 'Deep enough for a coracle.',
    'way/carr/pollard': 'Deep enough for a coracle.',
    'way/pollard/springhead': 'You’d want a lantern down there.',
    'way/springhead/granary': 'The top of the well would hold a rope.',
  },
};

export default function make(X) {
  const { THREE, scene, G, P, lib } = X;
  const list = (lib.crossings || []).map((c) => ({ ...c, from: G.one(c.way, 'from'), to: G.one(c.way, 'to') })).filter((c) => c.from && c.to);

  // Her boat: a withy bowl, tarred outside.
  const boat = new THREE.Group();
  {
    const bowl = (r, color, side) => { const g = new THREE.SphereGeometry(r, 9, 4, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2); g.scale(1, 0.55, 1); return new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color, side, flatShading: true })); };
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.78, 0.05, 4, 12), new THREE.MeshLambertMaterial({ color: 0xa87c48, flatShading: true })); rim.rotation.x = Math.PI / 2;
    const seat = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.05, 0.26), new THREE.MeshLambertMaterial({ color: 0x8a6236, flatShading: true })); seat.position.set(0, -0.1, -0.12);
    const oar = new THREE.Mesh(new THREE.BoxGeometry(0.05, 1.5, 0.05), seat.material), blade = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.42, 0.03), seat.material); blade.position.y = -0.8;
    boat.oar = new THREE.Group(); boat.oar.add(oar, blade); boat.oar.position.set(0, 0.5, 0.72);
    boat.add(bowl(0.8, 0x2a221c, THREE.FrontSide), bowl(0.76, 0x9a7444, THREE.BackSide), rim, seat, boat.oar); boat.visible = false; scene.add(boat);
  }
  // A rope over whatever holds it, for as long as she's on it.
  const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1, 5), new THREE.MeshLambertMaterial({ color: 0x9fae5a, flatShading: true })); cord.visible = false; scene.add(cord);
  let now = null; // { c, back }
  const acorns = makeAcorns(X); // and what she can do for the ground they've burnt

  const V = (v, dy = 0) => new THREE.Vector3(v.x, v.y + dy, v.z), flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  const cue = (n, d) => X.sys.sound?.cue?.(n, d);
  // Where the boat lies at each end of a crossing: just off the bank, on the water.
  const berth = (c, back) => {
    const a = back ? c.top : c.foot, b = back ? c.foot : c.top, L = flat(a, b), k = Math.min(1.6, L * 0.2) / L, wy = [0.3, 0.5, 0.7].map((q) => lib.waterAt(a.x + (b.x - a.x) * q, a.z + (b.z - a.z) * q)).find((y) => y !== null && y !== undefined) ?? Math.min(a.y, b.y) - 0.2;
    return new THREE.Vector3(a.x + (b.x - a.x) * k, wy + 0.06, a.z + (b.z - a.z) * k);
  };
  // What's too far or too deep to follow her through is done in the dark, and the dark's short: she goes into it where she can
  // be seen going, it's black for the length of a sound, and she comes out of it at the other end on her own feet.
  const SHUT = 0.32, BLACK = 0.5, OPEN = 0.42, HEARD = { // what's heard in it: [cue, its data, how far in]
    'way/pollard/springhead': [['timber', { v: 1.4 }, 0], ['earth', {}, 0.45], ['drip', {}, 0.95], ['plip', { low: true }, 1.25]],
    'way/springhead/granary': [['timber', { v: 1.2 }, 0], ['knock', {}, 0.5], ['drip', {}, 0.85]],
    'way/barrows/barrowhalls': [['stone', {}, 0], ['pebbles', { n: 4 }, 0.7]],
  };
  function dark(c, back, before, after, rest = {}) { // before: [point, paces a second] up to where she's gone; after: from where she's seen again
    const gone = before[before.length - 1][0], out = after[0];
    X.ride({ ...rest, pts: [...before, [V(gone, -0.02), 0.02 / BLACK], [V(out), 1e6], ...after.slice(1)], done: rest.done });
    now.dark = { shut: after.length + 2, open: after.length - 1, t: 0, heard: (HEARD[c.way] || [['dark', { kind: c.tool === 'tool/rope' ? 'rope' : 'stair', up: !back }, 0]]).slice(), out: V(out), to: after[1][0] };
  }
  function go(c, back) {
    const a = V(back ? c.top : c.foot), b = V(back ? c.foot : c.top), done = () => { now = null; boat.visible = cord.visible = false; P.pos.copy(b); X.bus.emit('crossed', { way: c.way, back }); };
    now = { c, back }; boat.visible = false; X.sys.combat?.clear?.('strays');
    if (c.tool === 'tool/coracle') { // off the bank, straight over, and out on the other side
      const on = berth(c, back), off = berth(c, !back);
      X.ride({ kind: 'sit', turn: true, pts: [[on, 2.4], [off, 3.6], [b, 2.2]], done }); now.on = on; now.off = off; boat.position.copy(on); boat.visible = true;
    } else if (c.tool === 'tool/rope') {
      const h = c.hold, top = V(b, 0.02), far = c.by && [V(c.by[0]), V(c.by[1])]; // the well: past the end of the rope it's the inside of the hill, and that's done in the dark
      if (far) dark(c, back, back ? [[V(far[1], 1.5), 3.4], [far[1], 4]] : [[new THREE.Vector3(h.x, a.y + 0.3, h.z), 4], [far[0], 3.6]],
        back ? [far[0], [new THREE.Vector3(h.x, b.y + 0.1, h.z), 5.5], [b, 3]] : [far[1], [V(far[1], 1.5), 4.4], [b, 3.4]], { kind: back ? 'slide' : 'climb', done });
      else X.ride(back ? { kind: 'slide', look: h, pts: [[V(h, -0.5).setY(Math.max(h.y - 0.6, a.y + 0.6)), 3], [new THREE.Vector3(h.x, b.y + 0.1, h.z), 8], [b, 3]], done }
        : { kind: 'climb', look: h, pts: [[new THREE.Vector3(h.x, a.y + 0.3, h.z), 4], [new THREE.Vector3(h.x, Math.max(h.y - 0.6, top.y + 0.4), h.z), 4.2], [V(top, 0.5), 3], [top, 3]], done });
      const foot = back ? b.y : a.y; cord.scale.set(1, h.y - foot, 1); cord.position.set(h.x, (h.y + foot) / 2, h.z); cord.visible = true;
    } else if (c.over) { // the pole: up over what's fallen, and down in; and back up the roots that hang where the day comes in
      const o = V(c.over), [in0, in1] = c.by.map((v) => V(v));
      if (back) dark(c, back, [[in1.clone().setY(a.y + 0.6), 4], [in1, 3.6]], [in0, [V(o, 1.5), 6], [o.clone().lerp(b, 0.5).setY(o.y + 1.9), 7.5], [b, 7]], { kind: 'slide', turn: true, done });
      else dark(c, back, [[V(o, 3.0), 8], [V(o, 0.7), 7], [in0, 6]], [in1, [V(b, 0.3), 6], [b, 3]], { kind: 'slide', turn: true, done });
    } else { // the ladder, down a hole in the floor
      const [h, m] = c.by.map((v) => V(v));
      if (back) dark(c, back, [[m, 3]], [h, [new THREE.Vector3(h.x, b.y + 0.2, h.z), 3.4], [b, 3]], { kind: 'climb', turn: true, done });
      else dark(c, back, [[new THREE.Vector3(h.x, a.y + 0.05, h.z), 3], [h, 3.2]], [m, [b, 3]], { kind: 'climb', turn: true, done });
    }
  }

  // Main.js's three, each with where she might be standing to do it: all along the last of the stair, and all round a vault's foot.
  const r = lib.rope, hv = lib.holloway?.vault, bv = lib.bank?.vault;
  const hers = [
    r && { from: 'place/library', to: 'place/tower', text: 'Climb to the tower', at: () => (P.pos.y > r.breakY - 2.1 && P.pos.y < r.breakY + 1.5 ? flat(P.pos, r.breakAt) * 0.45 : 99),
      go: () => X.ride({ kind: 'climb', rope: true, pts: [[new THREE.Vector3(r.foot.x, r.breakY + 0.2, r.foot.z), 4], [new THREE.Vector3(r.foot.x, r.top + 0.6, r.foot.z), 3.8], [r.hook.clone().setY(r.top + 0.5), 2.8], [r.topAt.clone(), 2.8]] }) },
    hv && { from: 'place/holloway', to: 'place/ashbridge', text: 'Vault up to the trunk', at: () => (P.pos.y < hv.from.y + 1.5 ? flat(P.pos, hv.from) : 99),
      go: () => X.ride({ kind: 'slide', turn: true, pts: [[hv.from.clone().setY(hv.from.y + 3.5), 7], [hv.to.clone().setY(1.6), 7], [hv.to.clone(), 4]] }) },
    bv && { from: 'place/hillfoot', to: 'place/hill', text: 'Vault up the bank', at: () => (Math.abs(P.pos.y - bv.from.y) < 1.5 ? flat(P.pos, bv.from) : 99),
      go: () => X.ride({ kind: 'slide', turn: true, pts: [[bv.from.clone().setY(bv.from.y + 3.8), 7], [bv.to.clone().setY(bv.to.y + 1.2), 7], [bv.to.clone(), 4]] }) },
  ].filter(Boolean);
  /** At her feet it's a way on, and comes before a hearth or a talk; a step or two off, it's one thing among others. */
  const near = (d) => (d < 1.6 ? 1.5 : 1);

  // Turned back: true once she has been here before without what it takes, gone away, and come again without it.
  let by = null; // { way, at }: the one she's standing at that she can't take
  function turned(way, at) { const key = `crossings/shut/${way}`, n = X.body.flag(key) || 0; if (by?.way !== way) { by = { way, at }; X.body.flag(key, Math.min(9, n + 1)); return n > 0; } return n > 1; }

  // Where she's rowed to, the boat's still there: it's how she knows she can row back.
  function moored() { const here = G.at(), c = list.find((k) => k.tool === 'tool/coracle' && k.to === here); boat.visible = !!c; if (c) { boat.position.copy(berth(c, true)); boat.position.y += 0.22 + Math.sin(X.time * 1.7) * 0.02; boat.rotation.set(0, Math.sin(X.time * 0.4) * 0.12 + 0.6, 0); boat.oar.rotation.set(1.1, 0, 0.2); } }

  // The daylight that's painted at the top of each way out of the dark (land.js) is for whoever's down there, under it. From up on the
  // ramp it was a pale box standing in the air, and from the great pollard's door, forty paces off, a white sheet hung up in the Carr.
  const days = (lib.meshes || []).filter((m) => m.material === X.mats.day).map((m) => ({ m, box: new THREE.Box3().setFromObject(m).expandByScalar(16) }));
  function daylight() { const p = P.pos, deep = lib.height(p.x, p.z) - p.y > 1 && !lib.ramps.some((r) => p.x > r.x0 && p.x < r.x1 && p.z > r.z0 && p.z < r.z1); for (const d of days) d.m.visible = deep && d.box.containsPoint(P.pos); }

  // Three holes have the Springhead's fire at the bottom of them: its vent on the hill, the well's mouth in the Granary, and the one under
  // the great pollard. The glow's painted (land.js); this is the warm air coming up, with a spark in it here and there.
  const HOLES = lib.landmarks?.warmHoles || [], N = 9, air = new Float32Array(HOLES.length * N * 3), airGeo = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(air, 3));
  const warm = new THREE.Points(airGeo, new THREE.PointsMaterial({ color: 0xffb050, size: 0.075, transparent: true, opacity: 0.85, depthWrite: false })); warm.frustumCulled = false; warm.visible = false; scene.add(warm);
  warm.material.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <logdepthbuf_vertex>', 'gl_PointSize = min(gl_PointSize, 3.0);\n#include <logdepthbuf_vertex>'); }; // (a spark that came by the lens was a yellow square as big as a face, 12-26)
  function warmAir() {
    const at = HOLES.filter((h) => flat(h, P.pos) < 24 && Math.abs(h.y - P.pos.y) < 9); if (!(warm.visible = at.length > 0)) return; let n = 0;
    for (const h of at) for (let i = 0; i < N; i++) { const k = (X.time * (0.16 + (i % 3) * 0.05) + i * 0.618) % 1, a = i * 2.4 + X.time * 0.6, r = 0.12 + (i % 4) * 0.11 + k * 0.25; air[n * 3] = h.x + Math.cos(a) * r; air[n * 3 + 1] = h.y + k * k * 3.4; air[n * 3 + 2] = h.z + Math.sin(a) * r; n++; }
    airGeo.setDrawRange(0, n); airGeo.attributes.position.needsUpdate = true;
  }

  // The jackdaw that's waiting: on the whitened edge nearest her (land.js, daws), looking about, and at her when she comes near. It's where they take her up from (main.js),
  // so away from the tower it's only there once she can call them. While she's in the air it's under her; four seconds after she's put down, it comes in to its place.
  const daws = Object.entries(lib.landmarks?.daws || {}); let daw = null, sat = null, off = 0, flew = false, landed = 1, toward = '', hopped = 1;
  function waiting(dt) {
    if (P.mode === 'fly') { off = 4; flew = true; } else off = Math.max(0, off - dt);
    let on = null, best = 45; if (!off) for (const [place, v] of daws) { const d = v.distanceTo(P.pos); if (d < best && (place === 'place/tower' || G.holds('tool/call')) && (place !== 'place/pollard' || G.at() === place)) { best = d; on = v; } }
    if (!on) { if (daw) daw.root.visible = false; sat = null; return; }
    if (!daw) { daw = makeBeast('jackdaw', { size: 1.9, shadow: false }); scene.add(daw.root); }
    const fresh = sat !== on; if (fresh) { landed = flew && best < 14 ? 0 : 1; flew = false; sat = on; }
    landed = Math.min(1, landed + dt / 1.6); const r = daw.root, me = Math.atan2(P.pos.x - on.x, P.pos.z - on.z), turn_ = (a) => Math.atan2(Math.sin(a), Math.cos(a)), k = 1 - (1 - landed) ** 2; r.visible = true;
    if (landed < 1) { r.position.set(on.x + Math.sin(on.face) * 9 * (1 - k), on.y + 4.5 * (1 - k), on.z + Math.cos(on.face) * 9 * (1 - k)); r.rotation.y = on.face + Math.PI; daw.pose(dt, { speed: 5, run: 0, act: null, alt: Math.max(0.35, r.position.y - on.y) }); if (landed + dt / 1.6 >= 1) cue('daw', {}); return; }
    const D = X.daw && X.daw.seat.distanceTo(on) < 1 ? X.daw : null; if ((D?.to || '') !== toward) { toward = D?.to || ''; hopped = D ? 0 : 1; } // choosing where to be flown, she sees it look that way: its head first, and then it comes round after, with a hop
    r.position.copy(on); const near_ = best < 7, to = on.face + (D ? turn_(D.yaw - on.face) * 0.75 : near_ ? turn_(me - on.face) * 0.6 : Math.sin(X.time * 0.23) * 0.7); r.rotation.y += turn_(to - r.rotation.y) * (fresh ? 1 : Math.min(1, dt * (D ? 5 : 2.5)));
    const hop = (X.time * 0.19) % 1; if (hop < 0.045) r.position.y += Math.sin(hop / 0.045 * Math.PI) * 0.12; // a small hop, now and then, for no reason
    if (hopped < 1) { hopped = Math.min(1, hopped + dt / 0.28); r.position.y += Math.sin(hopped * Math.PI) * 0.16; }
    daw.pose(dt, { speed: 0, run: 0, act: null, alt: 0, look: D ? Math.max(-1.3, Math.min(1.3, turn_(D.yaw - r.rotation.y))) : near_ && (X.time * 0.6) % 2 < 1.5 ? Math.max(-1.1, Math.min(1.1, turn_(me - r.rotation.y))) : Math.sin(X.time * 0.9) * 0.9 });
  }

  // What the land has only at some turn of the world (land.js, change): asked again whenever the world or her week changes.
  let changedAs = '', sown = 0; X.bus.on('planted', () => sown++);
  for (const t of lib.changes || []) if (t.bvh) X.ground.push({ bvh: t.bvh, on: () => t.on });
  function changes() {
    const rung = G.one('mercy/bell', 'state') === 'rung', at = X.body.flag('sky/bell'), w = X.body.s.weeks || 0, as = `${G.version}/${w}/${at}/${X.sky?.season}/${sown}`; if (as === changedAs) return; changedAs = as;
    const s = { rung, weeks: rung ? w - (at ?? w) : -1, spring: X.sky?.season === 'season/spring' || X.sky?.season === 'season/summer', burnt: (p) => G.one(p, 'burnt') === 'status/yes', open: (way) => G.one(way, 'passable') === 'status/yes', has: (t) => G.holds(t),
      ago: (p) => { const f = X.body.flag(`sky/burnt/${p.slice(6)}`); return typeof f === 'number' && f ? Math.max(0, w + 1 - f) : 0; } }; // (how many weeks since it burnt, as sky.js counts them: her acorns bring it on)
    for (const t of lib.changes || []) { t.on = !!t.when(s); for (const m of t.meshes) m.visible = t.on; }
  }

  return {
    get list() { return list; },
    /** Has she been turned back at this before? For whoever else has a way she can't take yet: any name for it, and where it is. */
    turnedBack: turned,
    prompt() {
      if (!P.grounded) return null;
      const here = G.at();
      for (const c of list) {
        const back = here === c.to; if (!back && here !== c.from || c.tool !== 'tool/coracle' && here === 'place/pollard' && X.sys.captains?.fighting) continue; // Brackwater's stood over it. (She may go for the boat.)
        const at = back ? c.top : c.foot, spots = back ? [c.top, c.by?.[1], !c.also ? null : berth(c, true)] : [c.foot, c.tool === 'tool/lantern' ? c.by[0] : null, ...(c.also || []), !c.also ? null : berth(c, false)], d = Math.min(...spots.filter(Boolean).map((v) => flat(P.pos, v)));
        // (the jackdaw sets her down two and a half from the pollard's door. The Granary's well is in a fighting floor: she can go down it out of a fight, but only from the edge of it. The loft's
        // door, with nobeast after her, says so from wherever she's come up to that wall)
        if (d > (here === 'place/granary' && X.sys.captains?.fighting ? 1.5 : back && c.to === 'place/barnloft' && !X.sys.captains?.fighting ? 3.6 : 2.4) || Math.abs(P.pos.y - at.y) > 1.6) continue;
        const there = back ? c.from : c.to, f = G.walking(here, there), ok = f && G.may(f);
        return ok?.fired ? { text: WORDS[c.way][back ? 1 : 0], f, go: () => go(c, back), d, rank: near(d) } : !X.sys.captains?.fighting && turned(c.way, at) && { text: ok?.reason === 'blocked' && !G.holds(c.tool) && WORDS.wants[c.way] || X.whyNot(here, there, ok || { reason: 'no-way' }), d };
      }
      for (const w of hers) if (here === w.from) {
        const d = w.at(); if (d > 2.4) continue;
        const f = G.walking(here, w.to); if (f && G.may(f).fired) return { text: w.text, f, go: w.go, d, rank: near(d) };
      }
      return acorns.prompt();
    },
    chronicle(f) { if (f.machine === 'custom/walking' && f.params.tool === 'tool/coracle') return WORDS.row.replace('{place}', X.placeName(f.params.there)); },
    sync() { acorns.sync(); changes(); },
    update(dt) {
      daylight(); changes(); warmAir(); waiting(dt); acorns.update(dt);
      if (by && Math.hypot(P.pos.x - by.at.x, P.pos.z - by.at.z) > 9) by = null;
      if (!now) { X.fade = Math.max(0, (X.fade || 0) - X.dt / OPEN); moored(); return; }
      if (P.mode !== 'rope') { now = null; boat.visible = cord.visible = false; return; }
      if (now.dark) {
        const k = now.dark, left = P.path.pts.length; k.t += X.dt;
        while (k.heard.length && k.t >= k.heard[0][2]) { const [n, d] = k.heard.shift(); cue(n, d); }
        if (left > k.open) X.fade = Math.min(1, (X.fade || 0) + (left <= k.shut ? X.dt / SHUT : 0));
        else {
          if (!k.jumped) { // the lens goes with her, and comes out behind her
            k.jumped = true; const f = Math.atan2(k.to.x - k.out.x, k.to.z - k.out.z); if (flat(k.to, k.out) > 0.2) { P.face = f; X.C.yaw = f + Math.PI; }
            X.C.pos.set(k.out.x + Math.sin(X.C.yaw) * 4, k.out.y + 2, k.out.z + Math.cos(X.C.yaw) * 4); X.C.v.fill(0);
          }
          X.fade = Math.max(0, (X.fade || 0) - X.dt / OPEN);
        }
      }
      if (now.back && now.c.tool === 'tool/rope' && X.C.lookT > 0.5) { // down a wall: the lens comes round to the open side of it, or it's left inside the barn she climbed out of
        const o = Math.atan2(now.c.foot.x - now.c.top.x, now.c.foot.z - now.c.top.z), d = Math.atan2(Math.sin(X.C.yaw - o), Math.cos(X.C.yaw - o)); if (Math.abs(d) > 1.2) X.C.yaw -= Math.sign(d) * Math.min(Math.abs(d) - 1.2, X.dt * 1.5);
      }
      if (boat.visible) {
        const n = P.path.pts.length; // stepping in, on the water, stepping out
        boat.position.copy(n === 3 ? now.on : n === 2 ? P.pos : now.off); boat.position.y += 0.28 + Math.sin(X.time * 2.1) * 0.03;
        if (n === 2) boat.rotation.set(Math.sin(X.time * 1.7) * 0.05, P.face, Math.sin(X.time * 2.3) * 0.06);
        boat.oar.rotation.set(0.35 + Math.sin(X.time * 4) * 0.25, 0, Math.cos(X.time * 4) * 0.6);
      }
    },
  };
}
