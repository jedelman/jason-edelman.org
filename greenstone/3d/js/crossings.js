// The ways that want a tool and aren't walked: the rope up a cliff, into the loft and up the well; the pole over the
// barrow's fallen door; the coracle to Heronsholme and the great pollard; the lantern down to the Springhead.
//
// The land says where each is taken and where it puts her (land.js, crossings). The world says whether she may
// (custom/walking), and the firing comes first: this is the going itself.
//
// A prompt is a verb and a thing; the rope, the pole and the boat she can see for herself. Without what it wants, a way says
// nothing the first time she stands by it: the land has a rope's end over the thorn, a landing-stage, a coracle drawn up, a
// beam over the loft's door. If she comes back and still hasn't got it, she's told what would do (WORDS.wants).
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

  const V = (v, dy = 0) => new THREE.Vector3(v.x, v.y + dy, v.z);
  function go(c, back) {
    const a = V(back ? c.top : c.foot), b = V(back ? c.foot : c.top), done = () => { now = null; boat.visible = cord.visible = false; P.pos.copy(b); X.bus.emit('crossed', { way: c.way, back }); };
    now = { c, back }; X.sys.combat?.clear?.('strays');
    if (c.tool === 'tool/coracle') { // off the bank, straight over, and out on the other side
      const L = Math.hypot(b.x - a.x, b.z - a.z), at = (d, dy) => { const k = d / L; return new THREE.Vector3(a.x + (b.x - a.x) * k, a.y + (b.y - a.y) * k + dy, a.z + (b.z - a.z) * k); };
      const wy = [0.3, 0.5, 0.7].map((k) => lib.waterAt(a.x + (b.x - a.x) * k, a.z + (b.z - a.z) * k)).find((y) => y !== null && y !== undefined) ?? Math.min(a.y, b.y) - 0.2;
      const on = at(Math.min(1.6, L * 0.2), 0).setY(wy + 0.06), off = at(L - Math.min(1.6, L * 0.2), 0).setY(wy + 0.06);
      X.ride({ kind: 'sit', turn: true, pts: [[on, 2.4], [off, 3.6], [b, 2.2]], done }); now.on = on; now.off = off; boat.position.copy(on); boat.visible = true;
    } else if (c.tool === 'tool/rope') {
      const h = c.hold, top = V(b, 0.02), far = h.y < Math.max(a.y, b.y) - 3; // the well: past the end of the rope it's the inside of the hill, and that's done in the dark
      X.ride(back ? { kind: 'slide', look: h, dark: far, pts: [...(far ? [[V(a, 0.35), 0.5]] : []), far ? [V(h, -0.6), 14] : [V(h, -0.5).setY(Math.max(h.y - 0.6, a.y + 0.6)), 3], [new THREE.Vector3(h.x, b.y + 0.1, h.z), 8], [b, 3]], done }
        : { kind: 'climb', look: h, dark: far, pts: [[new THREE.Vector3(h.x, a.y + 0.3, h.z), 4], [new THREE.Vector3(h.x, far ? h.y - 0.6 : Math.max(h.y - 0.6, top.y + 0.4), h.z), 4.2], [V(top, 0.5), far ? 14 : 3], [top, 3]], done });
      const foot = back ? b.y : a.y; cord.scale.set(1, h.y - foot, 1); cord.position.set(h.x, (h.y + foot) / 2, h.z); cord.visible = true;
    } else if (c.over) { // the pole: up over what's fallen, and down in
      const o = V(c.over);
      X.ride({ kind: 'slide', turn: true, dark: true, pts: back ? [[V(a, 0.4), 4], [V(o, 0.6), 9], [V(o, 1.6), 7], [b, 6]] : [[V(o, 3.2), 8], [V(o, 0.6), 7], [V(b, 0.8), 9], [b, 4]], done });
    } else X.ride({ kind: 'climb', turn: true, dark: true, pts: [[V(a, 0.1), 3], [b, 9]], done });
  }

  // Turned back: true once she has been here before without what it takes, gone away, and come again without it.
  let by = null; // { way, at }: the one she's standing at that she can't take
  function turned(way, at) { const key = `crossings/shut/${way}`, n = X.body.flag(key) || 0; if (by?.way !== way) { by = { way, at }; X.body.flag(key, Math.min(9, n + 1)); return n > 0; } return n > 1; }

  return {
    get list() { return list; },
    /** Has she been turned back at this before? For whoever else has a way she can't take yet: any name for it, and where it is. */
    turnedBack: turned,
    prompt() {
      if (!P.grounded) return null;
      const here = G.at();
      for (const c of list) {
        const back = here === c.to; if (!back && here !== c.from || c.tool !== 'tool/coracle' && (here === 'place/granary' || here === 'place/pollard') && X.sys.captains?.fighting) continue; // the well-head's in the middle of his floor, and Brackwater's stood over the other. (She may go for the boat.)
        const at = back ? c.top : c.foot, d = Math.hypot(P.pos.x - at.x, P.pos.z - at.z);
        if (d > 2.6 || Math.abs(P.pos.y - at.y) > 1.6) continue;
        const there = back ? c.from : c.to, f = G.walking(here, there), ok = f && G.may(f);
        return ok?.fired ? { text: WORDS[c.way][back ? 1 : 0], f, go: () => go(c, back), d, rank: d < 0.9 ? 1.5 : 1 } : !X.sys.captains?.fighting && turned(c.way, at) && { text: ok?.reason === 'blocked' && !G.holds(c.tool) && WORDS.wants[c.way] || X.whyNot(here, there, ok || { reason: 'no-way' }), d };
      }
      return null;
    },
    chronicle(f) { if (f.machine === 'custom/walking' && f.params.tool === 'tool/coracle') return WORDS.row.replace('{place}', X.placeName(f.params.there)); },
    update() {
      if (by && Math.hypot(P.pos.x - by.at.x, P.pos.z - by.at.z) > 9) by = null;
      if (!now) { X.fade = Math.max(0, (X.fade || 0) - X.dt * 1.5); return; }
      if (P.mode !== 'rope') { now = null; boat.visible = cord.visible = false; return; }
      if (P.path.dark) X.fade = Math.min(1, (X.fade || 0) + X.dt * 1.4);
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
