// Tally, Who Counts. The fox, and the last fight: at the granary, once Chatterjack is down and Mercy is whole.
//
// The magpie going down doesn't get him up. He goes on with his sum, and counts it aloud, and doesn't look up, till she
// comes to his desk and speaks to him. He answers her sitting; then the book's shut, and he stands. The well's open till then,
// and the door, and there's a fire at the bottom of the one. If she falls to him, or goes, he sits down to it again. (Her
// coming near him used to be enough, and two players walked up to talk and were dead before they'd understood, 12-26.)
//
// He says a number, and that's how many blows are coming. They fall on an even beat, a stroke over his head filling for
// each, and when the last is filled it's her turn. So she can hear him, or read him, and either is enough. She learns to
// while Chatterjack's in the air and Tally's still at his desk, calling the passes (chatterjack.js). The whole tally,
// four strokes and a bar, he throws on the floor: between the strokes she's safe standing still, and the bar is red.
// Below half his life he loses count. The number is wrong, the beat is broken, and he corrects himself aloud; what
// never lies is his body: the wind-up, the glint, pale and red.
//
// What the two fights share is here: makeCount (the strokes), makeStrips (blows laid along the floor), speak.
import { makeBeast, DEMAND as D } from '../foes.js';
import { solid } from './buzzard.js';

const TAU = Math.PI * 2, clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x), lerp = (a, b, k) => a + (b - a) * k;
const CHALK = 0xfff4dc, DIM = 0x8a7a60, INK = 0x17120d, RED = 0xff1408, GOLD = 0xf0c040;

const NUM = Object.assign(',one,two,three,four,five,six,seven,eight,nine,ten,eleven,twelve,thirteen,fourteen,fifteen,sixteen,seventeen,eighteen,nineteen'.split(','), { 20: 'twenty', 30: 'thirty', 40: 'forty', 50: 'fifty', 60: 'sixty', 70: 'seventy', 80: 'eighty', 90: 'ninety' });

// Every sentence of his a player can read, but for the lines at the foot.
export const WORDS = {
  n: ['', 'One.', 'Two.', 'Three.', 'Four.', 'Five.'],        // new: what he says before that many blows
  no: ['', 'No. One.', 'No. Two.', 'No. Three.', 'No. Four.'], // new: when he has it wrong
  tenth: 'A tenth.',                                          // new: the tithe, before the hook
  sum: 'Four thousand and six. Four thousand and seven.',     // new: at his desk, as she comes in
  one: 'One mouse. Put her down, Chatterjack.',               // new: down in the book
  wait: 'I’ve not got to you yet.',                           // new: if she comes at him before the world would let him fall
  tale: (n) => `Four thousand and ${NUM[n] || `${NUM[n - n % 10]}-${NUM[n % 10]}`}.`, // new: and on from there, one at a time, with the magpie on the floor behind him
  rise: 'Then I’ll do the count myself.',                     // new: when she speaks to him at his desk
  lost: 'That’s wrong. Again. From one.',                     // new: at half his life
  fox: 'Well? That’s one fox. Put me down.',                  // new: on the boards, as she comes to him
  mouse: 'One mouse. It was only ever one mouse.',            // new: as she goes off with the ledger
};

/** He speaks: heard as a murmur, and read where the prompt goes, since a count that's only heard isn't fair. */
export function speak(X, text) { X.sys.captains.voice('tally', text, { hold: Math.max(1.1, text.split(' ').length * 0.34), up: X.sys.captains.all.get('tally')?.m.seated ? 2.1 : 2.5 }); X.sys.sound?.cue?.('talk', { who: 'captain/tally' }); }
/** Said to nobeast much, and once: over his head, when nothing else is being said. */
export function mutter(X, id, key, text, { r = 5, quiet = 5.5 } = {}) { const q = X.sys.murmur, at = X.sys.captains.where(`captain/${id}`); return !X.body.flag(`murmur/captain/${id}/${key}`) && q && !q.now && q.quiet <= quiet && !X.sys.combat.inFight && at && at.distanceTo(X.P.pos) < r && X.sys.captains.voice(id, text, { key, r, over: false }); } // quiet: how much of the silence after the last thing said may still be to come
const tick = (X, k, pos) => X.sys.sound?.cue?.(X.sys.sound.on?.cues?.tally ? 'tally' : 'knock', { k }, pos);

/** The strokes over a beast's head: as many dim as he said, each lit as its blow falls, the fifth laid across the four. */
export function makeCount(X) {
  const { THREE, scene, camera } = X, MAX = 7, geo = new THREE.PlaneGeometry(1, 1), mat = new THREE.MeshBasicMaterial({ fog: false, transparent: true, depthTest: false, side: THREE.DoubleSide });
  const mesh = new THREE.InstancedMesh(geo, mat, MAX * 2), o = new THREE.Object3D(), c = new THREE.Color(), root = new THREE.Group();
  mesh.frustumCulled = false; mesh.renderOrder = 9; mesh.setColorAt(0, c.set(1, 1, 1)); mesh.count = 0; root.add(mesh); root.visible = false; scene.add(root);
  const pop = new Float32Array(MAX); let n = 0, k = 0, t = 99, red = -1, shaky = 0;
  return {
    get n() { return n; }, get k() { return k; }, get on() { return n > 0 && t < 2.2; }, // (and whether they can be seen)
    /** So many to come. bar: which of them is red (it can only be rolled). */
    set(m, { bar = -1, wrong = 0 } = {}) { n = Math.min(MAX, m); k = 0; t = 0; red = bar; shaky = wrong; pop.fill(0); },
    more(m) { n = Math.min(MAX, m); t = 0; shaky = 1; },
    hit() { if (k < MAX) { pop[k] = 1; k++; n = Math.max(n, k); t = 0; } return k - 1; },
    hide() { root.visible = false; n = 0; t = 99; },
    step(dt, pos, y) {
      t += dt; root.visible = n > 0 && t < 2.2; if (!root.visible) return;
      root.position.set(pos.x, pos.y + y, pos.z); root.quaternion.copy(camera.quaternion); root.scale.setScalar(clamp(root.position.distanceTo(camera.position) / 7, 1, 2.2));
      const up = Math.min(n, 4), w = 0.27; let i = 0;
      for (const back of [1, 0]) for (let j = 0; j < n; j++) {
        pop[j] = Math.max(0, pop[j] - dt * 2.6); const lit = j < k, bar = j === 4, z = (bar ? 1.25 : 0.72) * (1 + pop[j] * 0.5), f = 0.1 + pop[j] * 0.05, e = back * 0.09;
        const x = bar ? 0 : j > 4 ? (j - 4) * w + (up - 1) * w * 0.5 + 0.1 : (j - (up - 1) / 2) * w;
        o.position.set(x, shaky ? Math.sin(X.time * 31 + j * 2) * 0.03 : 0, back ? -0.01 : 0); o.rotation.z = bar ? -1.05 : shaky * Math.sin(j * 7.3) * 0.28; o.scale.set(f + e, z + e, 1); o.updateMatrix();
        mesh.setMatrixAt(i, o.matrix); mesh.setColorAt(i, c.set(back ? INK : lit ? (j === red ? RED : CHALK) : DIM)); i++;
      }
      mesh.count = i; mesh.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = true; mat.opacity = clamp((2.2 - t) * 2.5);
    },
  };
}

/**
 * Blows laid along the floor: each a strip that fills as it comes, as the rings do, chalk or red, and a
 * stick that falls on it.
 * lay({ x, y, z, a, len, wide, wait, dmg, red, stick, land, foe, set, last }): from its middle, lying along a. set { x, z }: what it's one
 * of, and round where; last: and there are no more to come.
 */
export function makeStrips(X, MAX = 6) {
  const { THREE, scene, P } = X, pos = new Float32Array(MAX * 8 * 3), col = new Float32Array(MAX * 8 * 4), ix = [], c = new THREE.Color();
  for (let i = 0; i < MAX * 2; i++) { const b = i * 4; ix.push(b, b + 1, b + 2, b, b + 2, b + 3); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 4)); geo.setIndex(ix);
  const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }));
  mesh.frustumCulled = false; mesh.renderOrder = 2; mesh.visible = false; scene.add(mesh);
  const sticks = new THREE.InstancedMesh(stickGeo(THREE), new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }), MAX), o = new THREE.Object3D(); sticks.frustumCulled = false; sticks.count = 0; scene.add(sticks);
  const all = [], from = new THREE.Vector3();
  const quad = (i, s, k, alpha) => { // the whole strip, or as much of it as has filled from its middle line out
    const ux = Math.sin(s.a), uz = Math.cos(s.a), h = s.len / 2, w = (s.wide / 2) * k; c.set(s.red ? RED : CHALK);
    [[-h, -w], [h, -w], [h, w], [-h, w]].forEach(([u, v], q) => { const p = (i * 4 + q) * 3, e = (i * 4 + q) * 4; pos[p] = s.x + ux * u + uz * v; pos[p + 1] = s.y + 0.05 + s.up; pos[p + 2] = s.z + uz * u - ux * v; col[e] = c.r; col[e + 1] = c.g; col[e + 2] = c.b; col[e + 3] = alpha; });
  };
  return {
    all,
    lay(s) { if (all.length >= MAX) all.shift(); all.push({ t: 0, up: all.length * 0.004, len: 5, wide: 0.9, ...s }); return s; },
    /** How long till one falls where she is (99 if none will), and whether it's red. */
    coming(p = P.pos) { let b = null, bt = 99; for (const s of all) if (s.t < s.wait && s.dmg && this.on(s, p) && s.wait - s.t < bt) { b = s; bt = s.wait - s.t; } return { t: bt, red: !!b?.red }; },
    on(s, p = P.pos) { const dx = p.x - s.x, dz = p.z - s.z, u = dx * Math.sin(s.a) + dz * Math.cos(s.a), v = dx * Math.cos(s.a) - dz * Math.sin(s.a); return Math.abs(u) < s.len / 2 + 0.15 && Math.abs(v) < s.wide / 2 + 0.12 && Math.abs(p.y - s.y) < 1.4; },
    clear() { all.length = 0; mesh.visible = false; sticks.count = 0; },
    step(dt, hurt, fx) {
      let n = 0;
      for (let i = all.length - 1; i >= 0; i--) {
        const s = all[i], was = s.t; s.t += dt;
        if (was < s.wait && s.t >= s.wait) {
          if (s.stick) { X.shake = Math.max(X.shake, s.red ? 0.4 : 0.22); for (const u of [-0.35, 0, 0.35]) fx.burst(from.set(s.x + Math.sin(s.a) * s.len * u, s.y + 0.15, s.z + Math.cos(s.a) * s.len * u), 5, 0xd8c090, { speed: 3, size: 0.09, life: 0.4 }); X.bus.emit('slam', { foe: s.foe }); }
          s.land?.(s);
          const r = s.dmg && this.on(s) ? hurt(s.dmg, s.foe?.pos || from.set(s.x, s.y, s.z), { red: s.red, knock: 3.5, demand: s.demand || (s.red ? D.roll : D.windup), foe: s.foe, shot: NONE, blow: s.set }) : null; if (s.set) { if (r === 'hit' || r === 'broken') s.set.hit = true; if (s.last && !s.set.hit && Math.hypot(P.pos.x - s.set.x, P.pos.z - s.set.z) < 3.4) s.foe?.wears?.('miss', s.set); } // a stick turned aside doesn't stagger him; and the five of them are one blow, and cost him as one
        }
        if (s.t > s.wait + (s.stick ? 0.7 : 0.12)) all.splice(i, 1);
      }
      for (const s of all) { const k = clamp(s.t / s.wait), gone = s.t > s.wait; quad(n * 2, s, 1, gone ? 0 : 0.3 + 0.2 * k); quad(n * 2 + 1, s, gone ? 1 : k, gone ? 0.6 * clamp(1 - (s.t - s.wait) * 5) : 0.4 + 0.45 * k); n++; }
      mesh.visible = n > 0; if (n) { geo.setDrawRange(0, n * 12); geo.attributes.position.needsUpdate = geo.attributes.color.needsUpdate = true; }
      let q = 0; for (const s of all) if (s.stick && s.t > s.wait - 0.3) { const k = clamp((s.wait - s.t) / 0.3), over = clamp((s.t - s.wait - 0.45) * 4); o.position.set(s.x, s.y + 0.1 + k * 7 - over * 0.3, s.z); o.rotation.set(k * 0.5, s.a, 0, 'YXZ'); o.scale.set(1, 1, s.len); o.updateMatrix(); sticks.setMatrixAt(q++, o.matrix); }
      sticks.count = q; if (q) sticks.instanceMatrix.needsUpdate = true;
    },
  };
}
const NONE = () => {};

/** A few boxes made one: [w, h, d, x, y, z, hex, rx, ry, rz]. */
export function boxes(THREE, list) {
  const pos = [], col = [], idx = [], g = new THREE.BoxGeometry(1, 1, 1), m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), s = new THREE.Vector3(), t = new THREE.Vector3(), c = new THREE.Color();
  for (const [w, h, d, x = 0, y = 0, z = 0, hex = 0xffffff, rx = 0, ry = 0, rz = 0] of list) {
    m.compose(t.set(x, y, z), q.setFromEuler(e.set(rx, ry, rz)), s.set(w, h, d)); c.set(hex); const base = pos.length / 3, p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const up = v.y > 0 ? 1 : 0.72; v.applyMatrix4(m); pos.push(v.x, v.y, v.z); col.push(c.r * up, c.g * up, c.b * up); }
    for (let i = 0; i < g.index.count; i++) idx.push(base + g.index.getX(i));
  }
  const out = new THREE.BufferGeometry(); out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); out.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); out.setIndex(idx); return out;
}
const stickGeo = (THREE) => boxes(THREE, [[0.17, 0.17, 1, 0, 0, 0, 0xd8b878], ...[-0.36, -0.28, -0.2, -0.12, 0.1, 0.18, 0.26].map((z) => [0.19, 0.06, 0.014, 0, 0.075, z, 0x4a3018])]);

// His own: as long as his arm, split hazel, notched to the end.
const NOTCH = (a, b, off = 0) => Array.from({ length: 9 }, (_, i) => a + ((b - a) * i) / 8).filter((_, i) => i !== 4).map((y) => [0.075, 0.016, 0.075, off, y, 0, 0x3a2416]);
const whole = (THREE) => boxes(THREE, [[0.06, 1.1, 0.06, 0, 0.12, 0, 0xf0dca8], [0.07, 0.05, 0.07, 0, 0.2, 0, 0xc83028], ...NOTCH(-0.38, 0.62)]);

const SIZE = 1.75;
export function tallyRig(X) {
  const { THREE } = X, rig = makeBeast('fox', { held: 'billhook', fur: 0xec7a26, cloth: 0x202c4c, coat: 0x202c4c, sash: GOLD, specs: true, shadow: false }), j = rig.j, base = rig.pose;
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }), stick = new THREE.Mesh(whole(THREE), mat);
  j.handL.add(stick); rig.stick = (on) => { stick.visible = on; };
  rig.arm = (on) => { rig.held = on ? 'billhook' : null; rig.show('billhook', on); };
  rig.raise = 0; rig.desk = 0; rig.sit = 0; rig.notch = 0; rig.eyes = 0; let up = 0, time = 0, at = 0, eyes = 0; const seated = {}, SAT = { a: 'sit' }; // notch: how far along the stick he's counted; eyes: up from his book, at the desk
  rig.pose = (dt, s) => {
    time += dt; if (rig.desk) { Object.assign(seated, s); seated.act = SAT; seated.speed = 0; } base(dt, rig.desk ? seated : s);
    const a = s.act?.a, free = !a || a === 'threat' || s.act?.st === 'w'; // his left arm is the stick's: held up to be read, whenever he's counting
    if (!rig.sit) up += ((free || rig.desk ? rig.raise : 0) - up) * Math.min(1, dt * 12);
    if (up > 0.02 && !rig.sit) { j.armL.rotation.x = lerp(j.armL.rotation.x, -1.75, up); j.armL.rotation.z = lerp(j.armL.rotation.z, 0.1, up); j.foreL.rotation.x = lerp(j.foreL.rotation.x, -0.75, up); j.handL.rotation.x = lerp(j.handL.rotation.x, 0.9, up); }
    else j.handL.rotation.x = -0.9;
    if (rig.desk) { // on his chair, writing
      j.armR.rotation.set(-1.05, 0, 0.18 + Math.sin(time * 5) * 0.06); j.foreR.rotation.x = -0.75 + Math.sin(time * 11) * 0.07; j.chest.rotation.x += 0.2; eyes += (rig.eyes - eyes) * Math.min(1, dt * 5); j.head.rotation.x = lerp(0.36, -0.3, eyes); j.head.rotation.y = lerp(Math.sin(time * 0.7) * 0.12, clamp(s.look || 0, -0.9, 0.9), eyes); // right down over it, whoever's in the room
      if (up < 0.02) { j.armL.rotation.set(-0.95, 0, -0.1); j.foreL.rotation.x = -0.8; }
    }
    if (rig.sit) { // across his knees; or held up, and a finger going along the notches
      up += (rig.raise - up) * Math.min(1, dt * 3); at += (rig.notch - at) * Math.min(1, dt * 14);
      j.armL.rotation.set(lerp(-0.85, -1.0, up), 0, lerp(-0.25, -0.35, up)); j.foreL.rotation.x = lerp(-0.9, -1.4, up); j.handL.rotation.x = lerp(0.7, 1.8, up);
      j.armR.rotation.set(lerp(-0.8, -0.85 - at * 0.085, up), 0, lerp(0.25, 0.62, up)); j.foreR.rotation.x = lerp(-0.95, -1.2, up); j.head.rotation.x = lerp(rig.sit > 1 ? 0.05 : 0.32, 0.22 - at * 0.05, up); j.head.rotation.y += 0.3 * up;
    }
  };
  return rig;
}

/** Brought down in the air, he's down on the floor under it: that's where he'll sit, and what he held will lie. */
export const grounded = (foe, its) => { foe.fall = function (o) { const y = this.pos.y; this.pos.y = this.ground; its.fall.call(this, o); this.pos.y = y; }; };

export default (X, api) => {
  const { THREE, P, body, bus, lib, G } = X, land = lib.arenas['place/granary'], C0 = land.center, at = (x, z, y = 0) => new THREE.Vector3(C0.x + x, C0.y + y, C0.z + z);
  const CHAIR = at(6.6, -5.28, 0.24), FRONT = at(3.4, -2.6), DOOR = C0.z + 7, REACH = 3.5, TOOK = 'captains/took/tally', step_ = new THREE.Vector3();
  const arena = { ...land, get foe() { return stage === 'desk' ? CHAIR : FRONT; } };
  const FIRE = { machine: 'captain/tally', transition: 'beaten', params: { who: 'player/page', place: 'place/granary' } };
  let stage = 'desk', t = 0, count = null, strips = null, own = null, was = null, wasI = -1, wasSt = '', straw = 0, recount = false, shut = false, gone = 0, sumT = 0, waitT = 0, sat = 0, led = 0, lies = null, said = 7; const off = new THREE.Vector3(); // off: where he was when he went back to his desk
  const may = () => G.may(FIRE).fired;
  // The sill of the granary's door is ten centimetres that belong to neither room (land.js, zones), so standing on it she
  // was out on the hill, with no way back in and the fight gone. It's his.
  X.regions?.push((p) => (Math.abs(p.z - C0.z - 7.45) < 0.08 && Math.abs(p.x - C0.x) < 1.7 && p.y > C0.y - 1 && p.y < C0.y + 3 ? 'place/granary' : null));
  const kit = () => { count ||= makeCount(X); strips ||= makeStrips(X); };
  // The book he has open in front of him: two halves of it on the desk, over where the ledger lies (finds.js). k: 0 open, 1 shut
  let book = null; const PAGES = lib.spots?.['book/ledger']?.pos; function pages(k) {
    if (!PAGES) return; if (!book) {
      const mat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }), half = (s) => { const L = []; for (let i = 0; i < 4; i++) L.push([0.34, 0.012, 0.022, s * 0.29, 0.247, -0.24 + i * 0.15, 0x6a4a34]); return new THREE.Mesh(boxes(THREE, [[0.62, 0.05, 0.84, s * 0.31, 0.025, 0, 0x6a2018], [0.57, 0.19, 0.78, s * 0.29, 0.145, 0, 0xefe2c0], ...L]), mat); };
      book = new THREE.Group(); book.add(half(1), half(-1)); book.position.copy(PAGES); X.scene.add(book);
    }
    book.visible = k < 1; book.children[1].rotation.z = -Math.PI * k * k; book.children[1].position.y = 0.24 * Math.sin(Math.min(1, k) * Math.PI * 0.5);
  }

  // ---------------------------------------------------------------- his blows. `say` is what he says as each of a
  // string begins (0: as it all begins), `marks` how many strokes he shows for it; `bar` the red one
  const one = (f) => f.phase === 1, B = (sw, w, r, dmg, o) => ({ w, a: 0.12, r, reach: 2.8, arc: 2.0, dmg, step: 1.35, sw, demand: D.guard, ...o });
  const moves = [
    { id: 'one', t: 'melee', say: [1], w: 0.95, a: 0.13, r: 1.0, reach: 2.95, arc: 1.1, dmg: 28, step: 1.6, maxD: 3.4, cd: 2.6, sw: 'O', demand: D.parry, when: one },
    { id: 'two', t: 'combo', say: [2], maxD: 3.2, cd: 1.6, when: one, hits: [B('R', 0.62, 0.12, 20), B('L', 0.34, 0.95, 20)] },
    { id: 'three', t: 'combo', say: [3], maxD: 3.2, cd: 2.4, when: one, hits: [B('R', 0.62, 0.12, 20), B('L', 0.34, 0.12, 20), B('O', 0.34, 1.15, 24, { arc: 1.2, reach: 2.95, step: 2 })] },
    { id: 'lunge', t: 'lunge', say: [1], w: 0.72, a: 0.3, r: 0.9, dash: 6.6, reach: 2.1, arc: 1.3, dmg: 30, minD: 2, maxD: 9, cd: 3, sw: 'T', demand: D.sidestep },
    { id: 'spin', t: 'melee', say: [1], w: 0.72, a: 0.25, r: 0.95, reach: 2.9, arc: TAU, dmg: 23, step: 0, maxD: 1.7, cd: 8, sw: 'S', demand: D.reach },
    { id: 'tithe', t: 'melee', tenth: true, red: true, w: 1.15, a: 0.16, r: 1.05, reach: 3.3, arc: 1.5, dmg: 20, knock: -3, step: 1.2, minD: 0.6, maxD: 4, cd: 12, sw: 'L', demand: D.roll },
    { id: 'five', t: 'custom', say: [5], sw: 'C', w: 0.9, r: 0.7, minD: 1, maxD: 11, cd: 12, run: five, landing: () => 99 },
    // he's lost count: the same blows, and not where they were
    { id: 'twothree', t: 'combo', phase: 2, say: [2, 0, -3], maxD: 3.2, cd: 2.2, hits: [B('R', 0.58, 0.12, 20), B('L', 0.32, 0.12, 20), B('O', 0.9, 1.1, 25, { arc: 1.2, reach: 2.95, step: 2.2 })] }, // two; no, three
    { id: 'threetwo', t: 'combo', phase: 2, say: [3], maxD: 3.2, cd: 2.4, hits: [B('L', 0.95, 0.12, 20), B('R', 0.32, 0.12, 20), B('T', 0.52, 1.05, 24, { arc: 0.9, reach: 3.1, step: 2.6 })] }, // three, and the first is late
    { id: 'onetwo', t: 'combo', phase: 2, say: [1, -2], minD: 1, maxD: 6.5, cd: 4, hits: [B('T', 0.7, 0.16, 30, { a: 0.28, step: 5, arc: 1.0, reach: 2.3, demand: D.sidestep }), B('S', 0.52, 1.05, 27, { a: 0.25, arc: TAU, step: 0.4, reach: 2.9 })] }, // one; no, two
    { id: 'leap', t: 'slam', leap: true, phase: 2, say: [1], w: 0.95, a: 0.12, r: 1.0, radius: 2.3, high: 2.4, dmg: 34, minD: 1.6, maxD: 11, cd: 5, demand: D.roll },
    { id: 'tally', t: 'combo', phase: 2, say: [5], bar: 4, maxD: 3, cd: 13, hits: [B('R', 0.7, 0.12, 15), B('L', 0.3, 0.12, 15), B('R', 0.3, 0.12, 15), B('L', 0.3, 0.12, 15), B('S', 1.3, 1.4, 27, { a: 0.26, red: true, arc: TAU, reach: 3.3, step: 0.6, demand: D.roll })] }, // the whole of it, by hand. The bar's long in coming: if the fourth stroke breaks her guard (0.9 s of it) there's still time to be out from under
  ];

  /** Four strokes and a bar, on the floor, from him to her. He says it standing; past half his life he doesn't wait for it to fall. */
  function five(foe, mv, dt, { track, glow }) {
    const hard = foe.phase === 2, beat = 0.44, lead = 0.9, m = mv.m;
    if (!mv.laid) {
      mv.laid = true; const a = foe.to, sx = Math.cos(a), sz = -Math.sin(a), len = 5.4, x = P.pos.x, y = P.pos.y, z = P.pos.z, side = hard && Math.random() < 0.5 ? -1 : 1, set = { x, z };
      for (let k = 0; k < 4; k++) { const v = (k - 1.5) * 1.34 * side, late = hard ? [0, 0, 0.28, 0.12][k] : 0; strips.lay({ x: x + sx * v, y, z: z + sz * v, a, len, wide: 0.9, wait: lead + k * beat + late, dmg: 27, stick: true, foe, set, land: () => { count.hit(); tick(X, k, P.pos); } }); }
      strips.lay({ x, y, z, a: a + 0.86 * side, len: 7.2, wide: 1.15, wait: lead + 3 * beat + (hard ? 1.1 : 0.85), dmg: 34, red: true, stick: true, foe, set, last: true, land: () => { count.hit(); tick(X, 4, P.pos); } });
    }
    const hold = hard ? lead + 0.35 : lead + 3 * beat + 0.85; mv.st = mv.t < hold ? 'w' : 'r'; mv.k = clamp(mv.t < hold ? mv.t / lead : (mv.t - hold) / m.r); track(3); if (mv.t < lead) glow(1); else if (hard || mv.t < hold - 0.7 || mv.t > hold) foe.glow = 0; else { foe.glowC = RED; foe.glow = 1; } // four that a lid will stop, and he's red for the bar, as it is
    return mv.t > hold + m.r;
  }
  // Half his life gone: he stops, and looks at the stick. It's a long moment, and hers.
  const RECOUNT = { t: 'custom', w: 99, sw: 'read', cd: 0, run(foe, mv, dt, { track }) { mv.st = undefined; mv.sw = 'read'; track(2); foe.rig.raise = 1; return mv.t > 1.9; }, landing: () => 99 };

  const def = {
    tires: { roll: 22, miss: 22, guard: 7, parry: 54 },
    life: 670, speed: 3.5, r: 0.7, size: SIZE, poise: 125, keep: 2.6, acorns: 300, sight: 14, moves, rig: () => tallyRig(X),
    phases() { recount = true; },
  };

  /** A few things about this one beast that aren't a beast's in general. */
  function mine(foe) {
    if (own === foe) return; own = foe; kit(); const its = Object.getPrototypeOf(foe); grounded(foe, its);
    foe.struck = function (dmg, o) { // until it's his turn he turns every blow, and goes on with his sum
      if (stage === 'fight') return its.struck.call(this, dmg, o);
      this.jolt = 1; if (stage === 'desk' && waitT <= 0) { waitT = 5; speak(X, WORDS.wait); } return 'turned';
    };
    foe.landing = function () { const m = this.mv?.m, a = m?.t === 'custom' ? 99 : its.landing.call(this), c = strips.coming().t; return Math.min(a, c); };
    foe.steal = function () { const n = Math.ceil(body.s.acorns / 10); if (n > 0) { this.stole = (this.stole || 0) + n; body.flag(TOOK, this.stole); body.acorns(-n, 'tithe'); } }; // (he has said it: 'A tenth.' And the count in the corner goes red with it)
  }
  function calm(foe) { count?.hide(); strips?.clear(); was = null; recount = false; foe.rig.raise = 0; foe.def.steals = 0; }

  bus.on('down', ({ foe, tired }) => { if (foe.node === 'captain/chatterjack') sumT = -2.5; if (foe.node !== 'captain/tally') return; calm(foe); body.flag(TOOK, 0); if (!tired) foe.rig.arm(false); }); // the stick he keeps: it's at the table that it breaks (story.js)

  return {
    title: 'Who Counts', // v1
    def, arena,
    out: (p) => p.z > DOOR + 1, // over the sill she's out of it: he won't come out after her, so she can't stand out there and sling at him
    /** On his feet, over the desk: he only ever is because she spoke to him. */
    get near() { return stage === 'up' ? 99 : -1; },
    /** The magpie's down, and she's at his desk. */
    asks(foe) {
      if (stage !== 'desk' || own !== foe || foe.dist > REACH || !api.beaten('chatterjack') || !may()) return null; const at = CHAIR.clone(); at.y += 1.2;
      return { text: `Speak with ${foe.def.name}`, rank: 1.6, news: true, at, d: foe.dist, go: () => { stage = 'rise'; t = 0; shut = false; P.face = Math.atan2(CHAIR.x - P.pos.x, CHAIR.z - P.pos.z); } };
    },
    lines: {
      spare: ['Supper. How many places?'],                                          // new
      spared: 'I had it down to the last grain. I never put down who’d eat it.',                                   // new
      turned: 'I lost count somewhere about the bread.',                                                           // new
    },
    /** For chatterjack.js: the count he keeps from his desk. */
    get stage() { return stage; }, get seated() { return !!own?.rig.desk && stage !== 'fight'; }, count: () => { kit(); return count; }, strips: () => { kit(); return strips; },
    call(text, up = 1) { speak(X, text); if (own && stage === 'desk') { own.rig.raise = 1; sumT = -1.1 * up; } },
    tick: (k, pos) => tick(X, k, pos),

    waits(dt, foe) {
      if (own !== foe && stage !== 'desk') stage = 'desk'; // a new page, or she's been right away and come back: he's at his desk
      mine(foe); waitT -= dt;
      const rig = foe.rig, still = (p, face) => { foe.pos.copy(p); foe.ground = p.y; foe.vel.set(0, 0, 0); foe.still = true; if (face !== undefined) foe.face = face; };
      if (stage !== 'desk' && stage !== 'back' && (G.at() !== 'place/granary' || !body.alive)) { if ((gone += dt) > 1.5) { stage = 'back'; t = 0; off.copy(foe.pos); foe.lift = null; } } else gone = 0;
      if (stage === 'back') { // she's gone: back over it, and sat down, and the book open where it was
        t += dt; const k = clamp(t / 0.62); rig.arm(false); rig.raise = 0; foe.lit = false; foe.lift = k < 1 ? Math.sin(k * Math.PI) * 1.9 : 0; still(step_.lerpVectors(off, CHAIR, k), 0); if (k < 1) return; stage = 'desk'; foe.home.copy(CHAIR); foe.homeFace = 0; sumT = -3;
      }
      if (stage === 'desk') {
        const down = api.beaten('chatterjack') && !X.sys.captains?.fighting;
        still(CHAIR, 0); rig.desk = 1; rig.eyes = 0; rig.arm(false); foe.lift = 0; pages(0); sumT += dt; if (sumT > 0) rig.raise = 0;
        if (sumT > 1.6 && !X.sys.captains?.fighting && foe.dist < 11 && !down) { sumT = -40; speak(X, WORDS.sum); }
        if (down && sumT > 4 && !X.ui.modal && foe.dist < 16) { sumT = 2; if (X.sys.captains.voice('tally', WORDS.tale(said + 1), { key: 'tale', r: 16, up: 2.1, over: false })) { said++; X.sys.sound?.cue?.('talk', { who: 'captain/tally' }); rig.raise = 1; waitT = 1.6; sumT = -5 - (said * 7) % 4; } } else if (down && waitT <= 0) rig.raise = 0;
        return;
      }
      if (stage === 'rise') { // what he has to say, sitting; the book shut; up; over the desk
        const was_ = t; t += dt; const k = clamp((t - 3.5) / 0.62), at_ = (s) => was_ < s && t >= s;
        if (at_(0.3)) speak(X, WORDS.rise);
        rig.raise = 0; if (t > 0.9) rig.eyes = 1; if (t > 2.3) { pages(Math.min(1, (t - 2.3) / 0.24)); if (t > 2.54 && !shut) { shut = true; X.sys.sound?.cue?.('thud', {}, PAGES || CHAIR); if (PAGES) X.sys.combat.fx.burst(step_.copy(PAGES).setY(PAGES.y + 0.25), 9, 0xe8dcc0, { speed: 1.8, size: 0.06, life: 0.6, g: 1.5 }); } }
        if (t > 2.8) { rig.desk = 0; rig.arm(true); }
        if (t >= 4.5) { stage = 'up'; foe.lift = null; foe.home.copy(FRONT); foe.homeFace = Math.atan2(land.entry.x - FRONT.x, land.entry.z - FRONT.z); still(FRONT); return; }
        still(k ? step_.lerpVectors(CHAIR, FRONT, k) : CHAIR, t > 2.8 ? foe.to : 0); foe.lift = k < 1 ? Math.sin(k * Math.PI) * 1.9 : 0;
        if (k >= 1 && !foe.lit) { foe.lit = true; X.shake = Math.max(X.shake, 0.35); X.sys.combat.fx.burst(FRONT, 14, 0xc8a868, { speed: 4, size: 0.1 }); bus.emit('slam', { foe }); }
        return;
      }
      rig.raise = foe.dist > 7 && foe.state === 'idle' ? 1 : 0; // on his feet, going over the stick, till she's near
    },
    begin(foe) {
      mine(foe); stage = 'fight'; pages(1); calm(foe); foe.life = foe.maxLife; foe.poise = foe.maxPoise; foe.phase = 1; foe.hers = foe.tired = false; foe.worn = 0; foe.mcd.fill(0); foe.lift = null; foe.stole = body.flag(TOOK) || 0; foe.rig.arm(true);
      const stands = foe.constructor.prototype.stands; foe.stands = (x, z) => stands.call(foe, x, z) && (z < 0 || foe.pos.z + z * (foe.r + 0.55) < DOOR); // he won't go out of his own door: a long cut used to carry him through it and down the hill, and there he stood
    },
    step(dt, foe) {
      if (!foe.alive) { if (lies) { const x = lies.x - foe.pos.x, z = lies.z - foe.pos.z, d = Math.hypot(x, z), k = Math.min(1, (4.5 * dt) / (d || 1)); foe.vel.x = foe.vel.z = 0; foe.pos.x += x * k; foe.pos.z += z * k; } solid(X, foe.rig, 1.1); return; }
      const mv = foe.mv, m = mv?.m;
      foe.def.steals = m?.tenth ? 1 : 0;
      if (recount && foe.alive && !mv && foe.stun <= 0 && (foe.state === 'circle' || foe.state === 'approach')) { recount = false; strips.clear(); count.set(6, { wrong: 1 }); for (let k = 0; k < 6; k++) count.hit(); speak(X, WORDS.lost); foe.begin(RECOUNT); return; }
      if (mv !== was) { was = mv; wasI = -1; wasSt = ''; if (!mv) { foe.rig.raise = 0; if (foe.stun <= 0) foe.cd += foe.phase === 1 ? 0.55 : 0.4; /* the count's done: her turn */ } else if (m.tenth) speak(X, WORDS.tenth); }
      if (mv && m !== RECOUNT) {
        const i = mv.i || 0;
        if (i !== wasI) { wasI = i; wasSt = ''; if (!i) straw = foe.glowC; else if (m.hits) { foe.glowC = m.hits[i].red ? RED : straw; if (m.hits[i].red) X.sys.combat.fx.flash(step_.set(foe.pos.x, foe.pos.y + foe.tall * 0.9, foe.pos.z), RED, { size: 1.5, t: 0.34 }); } const s = m.say?.[i]; if (s > 0) { speak(X, WORDS.n[s]); count.set(s, { bar: m.bar ?? (m.id === 'five' ? 4 : -1), wrong: foe.phase === 2 && m.phase ? 0.6 : 0 }); } else if (s < 0) { speak(X, WORDS.no[-s]); count.more(-s); } }
        if (m.say && m.t !== 'custom' && mv.st !== wasSt) { if (mv.st !== 'w' && wasSt === 'w') tick(X, count.hit(), foe.pos); wasSt = mv.st; }
        foe.rig.raise = m.say && mv.st === 'w' && i === 0 && m.sw !== 'C' ? 1 : 0;
      }
      count.step(dt, foe.pos, foe.tall + 0.75); foe.over = count.on ? foe.tall + 1.35 : 0; strips.step(dt, X.sys.combat.hurt, X.sys.combat.fx);
    },
    /** Not across the well: it's the way down, and what she'd say to him comes before what she'd do there. */
    falls(foe) {
      lies = foe.pos.clone(); const w = lib.crossings?.find((c) => c.way === 'way/springhead/granary')?.top; if (!w) return lies; const x = lies.x - w.x, z = lies.z - w.z; if (Math.hypot(x, z) > 3.7) return lies;
      const to = (a) => lies.set(w.x + Math.sin(a) * 3.7, foe.pos.y, w.z + Math.cos(a) * 3.7), out = () => Math.abs(lies.x - land.center.x) > 6.4 || Math.abs(lies.z - land.center.z) > 4.4;
      let a = Math.atan2(x, z); const in_ = Math.atan2(land.center.x - w.x, land.center.z - w.z); for (let k = 0; k < 12; k++) { to(a); if (!out()) break; a += Math.sign(Math.atan2(Math.sin(in_ - a), Math.cos(in_ - a)) || 1) * 0.2; }
      return lies;
    },
    end(foe, won) { calm(foe); if (won) stage = 'down'; else { stage = 'back'; t = 0; off.copy(foe.pos); foe.home.copy(CHAIR); foe.homeFace = 0; } }, // and next time it's as it was: at his desk, and hers to begin
    sinks(rig, dt) { rig.arm(false); rig.stick(true); rig.sit = 1; rig.raise = rig.notch = 0; rig.pose(dt, SIT); },
    /** Where he went down, on the boards. Till she spares him he goes on counting: the stick up, a finger along it notch by
     *  notch, and somewhere past the middle it stops. Spared, he leaves it lie. At the Library he has his hands free. */
    seat(rig, dt, c) {
      const here = c.restAt === c.place, spared = G.one('captain/tally', 'sparedBy') === 'player/page', k = here && !spared ? (sat % 10.5) - 4.5 : -1; rig.arm(false); rig.stick(here);
      rig.sit = here ? (spared ? 2 : 1) : 0; rig.raise = k > 0 && k < 5 ? 1 : 0; rig.notch = k > 0 ? Math.min(6, Math.floor(Math.max(0, k - 0.7) / 0.42)) : 0; rig.pose(dt, SIT); if (!here) return; solid(X, rig, 1.1);
      sat += dt; if (!spared && sat > 1.6) mutter(X, 'tally', 'spare', WORDS.fox, { quiet: 99 });
      if (G.holds('book/ledger')) { if ((led += dt) > 3.4) mutter(X, 'tally', 'idle', WORDS.mouse, { r: 14, quiet: 99 }); } else led = 0; // to her back, with it under her arm
    },
  };
};
const SIT = { speed: 0, run: 0, act: { a: 'sit' } };
