// Beasts: how they're made, how they stand and move, and the common kinds she may have to fight.
//
// makeBeast(species, opts) builds any beast in the world as one mesh with rigid joints, the way the era built characters:
// a low-poly part for each joint, shaded by vertex colour, no smooth skin. Everything a beast wears or holds is in that
// one mesh, so a beast is one draw call however it's dressed. The page herself is built with it (page.js), and so can be
// the people of the Library and the captains.
//
//   const rig = makeBeast('stoat', { size: 1.5, held: 'cutlass', cloth: 0x4a2a2a });
//   scene.add(rig.root); rig.root.position.copy(...); rig.root.rotation.y = face;   // she faces +z
//   rig.pose(dt, { speed, run, alt, act });                                         // every step
//
// opts:  size (1) · fur cloth pink belly belt band eye (colours) · helm ('pot' 'kettle' 'cone') · held (HELD below; an
//        array gives several, the first shown) · off (HELD, in the left hand) · shield ('lid' 'board' 'shard') ·
//        apron coat smock shawl hood specs straw spines (true or a colour) · fat thin (1 is ordinary) · old (0 to 1)
//        · shadow (true: a dark patch at its feet)
// rig:   root pose(dt, s) glow(hex, k) show(name, on) · j (the joints by name: hips chest head armL foreL handL armR
//        foreR handR legL ... or body neck head wingL wingR ... for birds) · height size kind species
//        Anything added to a joint (rig.j.handR.add(mesh)) goes where it goes.
// act:   { a, st, k } with st 'w' 'a' 'r' (wind-up, active, recovery) and k 0 to 1 through it, for the blows:
//          R L (cuts from either side) T (thrust) O (overhead) S (spin) X (shove) B (bow) C (arms up: a call, a spell)
//          H (head down, charging)
//        or { a } alone, for how it stands: guard brace roll (k) stagger down (k) sit sleep drink reach carried talk
//          offer wave stir cower point kneel climb slide fall
import * as THREE from 'three';
import { veil } from './seethrough.js';

const SPH = new THREE.SphereGeometry(1, 7, 5), BALL = new THREE.SphereGeometry(1, 5, 4), BOX = new THREE.BoxGeometry(1, 1, 1),
  CYL = new THREE.CylinderGeometry(1, 1, 1, 6), TAPER = new THREE.CylinderGeometry(0.66, 1, 1, 7), CONE = new THREE.ConeGeometry(1, 1, 5),
  DISC = new THREE.CylinderGeometry(1, 1, 1, 9), DOME = new THREE.SphereGeometry(1, 7, 3, 0, Math.PI * 2, 0, Math.PI / 2);
const SHADOW = new THREE.CircleGeometry(1, 9); SHADOW.rotateX(-Math.PI / 2);
const SHADOW_MAT = new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: 0.32, depthWrite: false });
const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x), lerp = (a, b, k) => a + (b - a) * k;
const out = (k) => 1 - (1 - k) * (1 - k), inn = (k) => k * k, TAU = Math.PI * 2;
const col = new THREE.Color(), pt = new THREE.Vector3(), quat = new THREE.Quaternion(), eul = new THREE.Euler(), scl = new THREE.Vector3(), mtx = new THREE.Matrix4(), off = new THREE.Vector3();

const DARK = 0x161210, STEEL = 0xcfd6da, IRON = 0x5c5f66, WOOD = 0x7a5530, BRASS = 0xc89a35, POT = 0x4c4e5a;
const cache = new Map(); // a beast of the same kind and dress shares its geometry

/** Gathers coloured parts, each stuck to one joint. */
class Maker {
  constructor(key) {
    this.root = new THREE.Group(); this.bones = []; this.j = {}; this.rest = {};
    this.key = key; this.known = cache.get(key);
    if (!this.known) { this.pos = []; this.col = []; this.skin = []; this.idx = []; }
  }
  bone(name, parent, x = 0, y = 0, z = 0) {
    const b = new THREE.Bone(); b.position.set(x, y, z); b.name = name;
    (typeof parent === 'string' ? this.j[parent] : parent || this.root).add(b);
    b.userData.i = this.bones.length; this.bones.push(b); this.j[name] = b; this.rest[name] = b.position.clone();
    return b;
  }
  /** One part: a shape, a colour, the joint it's stuck to, its half sizes (or radius, height, radius), place and turn. */
  part(to, geo, hex, sx, sy, sz, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, shade = 0.3) {
    if (this.known) return;
    const i = this.j[to].userData.i, p = geo.attributes.position, base = this.pos.length / 3;
    mtx.compose(off.set(x, y, z), quat.setFromEuler(eul.set(rx, ry, rz)), scl.set(sx, sy, sz));
    col.setHex(hex);
    let lo = Infinity, hi = -Infinity;
    for (let k = 0; k < p.count; k++) { pt.fromBufferAttribute(p, k).applyMatrix4(mtx); this.pos.push(pt.x, pt.y, pt.z); lo = Math.min(lo, pt.y); hi = Math.max(hi, pt.y); }
    for (let k = 0; k < p.count; k++) { // darker underneath: the era's baked shade
      const t = hi > lo ? (this.pos[(base + k) * 3 + 1] - lo) / (hi - lo) : 1, m = 1 - shade + shade * t;
      this.col.push(col.r * m, col.g * m, col.b * m); this.skin.push(i, 0, 0, 0);
    }
    for (let k = 0; k < geo.index.count; k++) this.idx.push(base + geo.index.getX(k));
  }
  mesh(opts, reach, tall) {
    let g = this.known;
    if (!g) {
      g = new THREE.BufferGeometry();
      const n = this.pos.length / 3, w = new Uint8Array(n * 4); for (let i = 0; i < n; i++) w[i * 4] = 255;
      g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
      g.setAttribute('skinIndex', new THREE.Uint8BufferAttribute(this.skin, 4));
      g.setAttribute('skinWeight', new THREE.BufferAttribute(w, 4, true));
      g.setIndex(this.idx);
      cache.set(this.key, g);
    }
    const mat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: opts.sheer ? THREE.DoubleSide : THREE.FrontSide });
    veil(mat, { tall }); // whoever's between the lens and her thins out (seethrough.js)
    const m = new THREE.SkinnedMesh(g, mat);
    m.bind(new THREE.Skeleton(this.bones, this.bones.map(() => new THREE.Matrix4())), new THREE.Matrix4());
    m.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, reach * 0.4, 0), reach);
    this.root.add(m);
    return m;
  }
}

// ---------------------------------------------------------------- what a beast can hold. Each is gripped at 0 and runs down -y
export const HELD = {
  blade: (P) => { P(CYL, WOOD, 0.028, 0.16, 0.028, 0, 0, 0); P(BOX, BRASS, 0.17, 0.035, 0.05, 0, -0.1, 0); P(BOX, STEEL, 0.075, 0.56, 0.022, 0, -0.4, 0, 0, 0, 0, 0.12); P(CONE, STEEL, 0.05, 0.12, 0.015, 0, -0.73, 0, Math.PI, 0.6, 0, 0.1); },
  cutlass: (P) => { P(CYL, WOOD, 0.03, 0.16, 0.03, 0, 0, 0); P(BOX, BRASS, 0.2, 0.05, 0.12, 0, -0.08, 0.02); P(BOX, STEEL, 0.02, 0.36, 0.1, 0, -0.28, 0.01, 0, 0, 0, 0.1); P(BOX, STEEL, 0.02, 0.34, 0.12, 0, -0.58, 0.06, -0.22, 0, 0, 0.1); },
  knife: (P) => { P(CYL, WOOD, 0.024, 0.13, 0.024, 0, 0, 0); P(BOX, STEEL, 0.015, 0.32, 0.055, 0, -0.22, 0, 0, 0, 0, 0.12); },
  spear: (P) => { P(CYL, WOOD, 0.026, 1.7, 0.026, 0, -0.35, 0); P(CONE, STEEL, 0.06, 0.3, 0.03, 0, -1.32, 0, Math.PI, 0, 0, 0.1); P(BOX, 0xa03a24, 0.07, 0.1, 0.07, 0, -1.14, 0); },
  trident: (P) => { P(CYL, WOOD, 0.028, 1.8, 0.028, 0, -0.4, 0); P(BOX, IRON, 0.3, 0.04, 0.04, 0, -1.28, 0); for (const dx of [-0.13, 0, 0.13]) P(CONE, STEEL, 0.03, 0.34, 0.03, dx, -1.45, 0, Math.PI, 0, 0, 0.1); },
  billhook: (P) => { P(CYL, WOOD, 0.032, 1.05, 0.032, 0, -0.32, 0); P(BOX, STEEL, 0.03, 0.44, 0.13, 0, -0.98, 0.03, 0, 0, 0, 0.12); P(BOX, STEEL, 0.028, 0.12, 0.26, 0, -1.2, 0.13, 0.5, 0, 0, 0.12); },
  bill: (P) => { P(CYL, WOOD, 0.03, 1.5, 0.03, 0, -0.45, 0); P(BOX, IRON, 0.03, 0.42, 0.12, 0, -1.3, 0.03); P(CONE, IRON, 0.03, 0.26, 0.03, 0, -1.34, 0.18, 1.9, 0, 0); },
  staff: (P) => { P(CYL, 0x4e3c28, 0.032, 1.7, 0.032, 0, -0.45, 0); P(BALL, 0x3a2a2a, 0.12, 0.12, 0.12, 0, -1.36, 0); P(BALL, 0xff8a3a, 0.07, 0.07, 0.07, 0, -1.46, 0, 0, 0, 0, 0); },
  pole: (P) => { P(CYL, 0xa07a44, 0.024, 2.3, 0.024, 0, -0.62, 0); P(BOX, 0x6a4a24, 0.05, 0.05, 0.05, 0, -1.76, 0); },
  bow: (P) => { for (const s of [-1, 1]) { P(BOX, 0x5a3a20, 0.035, 0.44, 0.045, 0, s * 0.2, 0.07, s * 0.32, 0, 0); P(BOX, 0x5a3a20, 0.03, 0.26, 0.035, 0, s * 0.5, -0.03, s * 0.62, 0, 0); } P(BOX, 0xe8e0c8, 0.012, 1.14, 0.012, 0, 0, -0.12, 0, 0, 0, 0); },
  arrow: (P) => { P(BOX, WOOD, 0.022, 0.7, 0.022, 0, -0.3, 0); P(CONE, STEEL, 0.035, 0.1, 0.035, 0, -0.7, 0, Math.PI, 0, 0); },
  firearrow: (P) => { P(BOX, WOOD, 0.022, 0.7, 0.022, 0, -0.3, 0); P(BALL, 0xff8a2a, 0.07, 0.1, 0.07, 0, -0.68, 0, 0, 0, 0, 0); },
  stick: (P) => { P(CYL, 0x8a7a54, 0.026, 0.8, 0.026, 0, -0.3, 0); for (const y of [-0.42, -0.5, -0.58]) P(BOX, 0xe8d8a8, 0.06, 0.02, 0.06, 0, y, 0, 0, 0, 0, 0); }, // notched
  crook: (P) => { P(CYL, 0x8a6a3c, 0.028, 1.5, 0.028, 0, 0.1, 0); P(BOX, 0x8a6a3c, 0.05, 0.05, 0.24, 0, 0.85, 0.1); P(BOX, 0x8a6a3c, 0.05, 0.16, 0.05, 0, 0.78, 0.22); },
  mattock: (P) => { P(CYL, WOOD, 0.034, 1.1, 0.034, 0, -0.3, 0); P(BOX, IRON, 0.07, 0.09, 0.56, 0, -0.86, 0, 0.12, 0, 0); },
  hammer: (P) => { P(CYL, WOOD, 0.028, 0.6, 0.028, 0, -0.15, 0); P(BOX, IRON, 0.1, 0.12, 0.26, 0, -0.48, 0); },
  ladle: (P) => { P(CYL, 0x9a9a98, 0.02, 0.56, 0.02, 0, -0.2, 0); P(BALL, 0x8a8a88, 0.09, 0.07, 0.09, 0, -0.5, 0.05); },
  broom: (P) => { P(CYL, WOOD, 0.024, 1.3, 0.024, 0, -0.2, 0); P(CONE, 0xc8a050, 0.13, 0.4, 0.13, 0, -0.95, 0); },
  lantern: (P) => { P(CYL, IRON, 0.09, 0.03, 0.09, 0, -0.14, 0); P(BOX, 0xffe08a, 0.1, 0.14, 0.1, 0, -0.24, 0, 0, 0, 0, 0); P(CYL, IRON, 0.09, 0.03, 0.09, 0, -0.34, 0); },
  glowworm: (P) => { P(CYL, 0x6a5a34, 0.09, 0.03, 0.09, 0, -0.14, 0); P(BALL, 0xd8f07a, 0.085, 0.1, 0.085, 0, -0.25, 0, 0, 0, 0, 0); },
  book: (P) => { P(BOX, 0x8a2a2a, 0.24, 0.3, 0.07, 0, -0.04, 0.05); P(BOX, 0xf0e6c8, 0.22, 0.27, 0.075, 0.015, -0.04, 0.05); },
  ledger: (P) => { P(BOX, 0x20242c, 0.3, 0.38, 0.1, 0, -0.04, 0.06); P(BOX, 0xf0e6c8, 0.27, 0.35, 0.105, 0.02, -0.04, 0.06); P(BOX, BRASS, 0.31, 0.03, 0.11, 0, 0.1, 0.06); },
  mug: (P) => { P(CYL, 0xa8622c, 0.06, 0.12, 0.06, 0, -0.04, 0.05); },
  bowl: (P) => { P(CONE, 0xa8622c, 0.13, 0.12, 0.13, 0, -0.04, 0.09, Math.PI); P(CYL, 0xc89048, 0.11, 0.02, 0.11, 0, 0.01, 0.09, 0, 0, 0, 0); },
  flask: (P) => { P(BALL, 0x3f7a50, 0.07, 0.1, 0.07, 0, -0.06, 0.03); P(CYL, 0x3f7a50, 0.028, 0.1, 0.028, 0, 0.05, 0.03); P(CYL, 0xb89a6a, 0.03, 0.04, 0.03, 0, 0.11, 0.03); },
  basket: (P) => { P(TAPER, 0xa8824a, 0.17, 0.18, 0.17, 0, -0.22, 0.04, Math.PI); P(BALL, 0xb0482a, 0.12, 0.07, 0.12, 0, -0.13, 0.04); },
  sack: (P) => { P(SPH, 0xa8905e, 0.2, 0.24, 0.2, 0, -0.26, 0.02); P(CONE, 0xa8905e, 0.09, 0.16, 0.09, 0, -0.02, 0.02); },
  sling: (P) => { P(BOX, 0x8a5a34, 0.02, 0.36, 0.02, 0, -0.18, 0); P(BALL, 0x8a5a34, 0.06, 0.04, 0.05, 0, -0.38, 0); P(BALL, 0xb07a34, 0.045, 0.055, 0.045, 0, -0.38, 0, 0, 0, 0, 0); },
  rope: (P) => { for (let k = 0; k < 5; k++) P(DISC, 0xb59a5e, 0.15, 0.035, 0.15, 0, -0.1 - k * 0.04, 0.03, 0, k, 0); },
  bell: (P) => { P(TAPER, 0xd0a040, 0.1, 0.16, 0.1, 0, -0.14, 0.02); },
};
// What a left arm can carry in front of it. Faces +z.
const SHIELDS = {
  lid: (P) => { P(DISC, 0x9a9a98, 0.24, 0.04, 0.24, 0, 0, 0, Math.PI / 2, 0, 0, 0.35); P(DISC, 0xb8b8b4, 0.17, 0.05, 0.17, 0, 0, 0.012, Math.PI / 2, 0, 0, 0.3); P(BALL, 0x5a4028, 0.05, 0.05, 0.06, 0, 0, 0.06); },
  board: (P) => { P(DISC, 0x8a5a30, 0.4, 0.06, 0.4, 0, 0, 0, Math.PI / 2, 0, 0, 0.35); P(BOX, 0xb0382a, 0.18, 0.76, 0.02, 0, 0, 0.035, 0, 0, 0, 0.2); P(BALL, IRON, 0.11, 0.11, 0.08, 0, 0, 0.05); for (const a of [0.8, 2.3, 3.9, 5.5]) P(BALL, IRON, 0.035, 0.035, 0.03, Math.cos(a) * 0.32, Math.sin(a) * 0.32, 0.04); },
  // a piece of Mercy: the sound-bow, the thick lip of the bell, curved, bronze and worn bright where it was struck
  shard: (P) => { for (let k = -2; k <= 2; k++) { const a = k * 0.34; P(BOX, k ? 0xc8923a : 0xf0c860, 0.17, 0.46 - Math.abs(k) * 0.05, 0.075, Math.sin(a) * 0.36, 0.02 * Math.abs(k), Math.cos(a) * 0.3 - 0.3, 0, a, k * 0.03, 0.4); P(BOX, 0xe8b850, 0.175, 0.09, 0.11, Math.sin(a) * 0.37, -0.2 + 0.035 * Math.abs(k), Math.cos(a) * 0.31 - 0.3, 0, a, 0, 0.2); } },
};

// What was on a head, off it: the pot, and the stoats' iron cap. Open side down.
const HATS = {
  pot: (P) => { P(DISC, POT, 0.27, 0.26, 0.27, 0, 0.13, 0, 0, 0, 0, 0.25); P(DISC, 0x24242c, 0.278, 0.03, 0.278, 0, 0.01, 0); P(BOX, 0xc89858, 0.062, 0.062, 0.46, 0, 0.16, -0.48); for (let k = 0; k < 4; k++) P(BOX, 0xf6f2e6, 0.026, 0.15, 0.02, (k - 1.5) * 0.056, 0.13, 0.262, 0, 0, 0, 0); P(BOX, 0xd83a2a, 0.028, 0.24, 0.022, 0, 0.13, 0.272, 0, 0, 1.1, 0); },
  cone: (P) => { P(CONE, IRON, 0.2, 0.32, 0.2, 0, 0.17, 0); P(CYL, 0x8a8a90, 0.205, 0.05, 0.205, 0, 0.03, 0); },
};
/** Something that isn't a beast, in the beasts' own make and one mesh: make(P, lay). P(shape, colour, half sizes, place, turn, shade) is a part of it, as HELD's
 *  are, with the shape by name; lay(name, x, y, z, rx, ry, rz, size) is something a beast can hold, carry or wear, put down there. */
export function makeThing(key, make, reach = 1.6) {
  const M = new Maker(`thing|${key}`), shape = { SPH, BALL, BOX, CYL, TAPER, CONE, DISC, DOME }; M.bone('all', null);
  make((s, ...a) => M.part('all', shape[s], ...a), (name, x, y, z, rx = 0, ry = 0, rz = 0, size = 1) => { const n = `${name}${M.bones.length}`, b = M.bone(n, null, x, y, z); b.rotation.set(rx, ry, rz); b.scale.setScalar(size); (HELD[name] || SHIELDS[name] || HATS[name])((...a) => M.part(n, ...a)); });
  const mesh = M.mesh({}, reach, 0.4); return { root: M.root, mesh, free() { M.root.parent?.remove(M.root); mesh.material.dispose(); mesh.skeleton.dispose(); } };
}

// ---------------------------------------------------------------- the peoples' and the crews' beasts, by kind
// leg: hip height · hip chest neck head: half sizes [x y z] · snout [length radius drop] · ears [shape size] · tail
// [shape length] · stand: how it holds itself { hunch, crouch, head, arms, elbow } · gait: { bob, sway, hop, quick }
const S = (o) => ({ leg: 0.42, legR: 0.055, hipW: 0.1, hip: [0.2, 0.16, 0.18], chest: [0.17, 0.2, 0.15], torso: 0.36, neck: 0.1, head: [0.19, 0.175, 0.18], snout: [0.16, 0.085, -0.04], nose: 0.034, ears: ['round', 0.11], tail: ['bald', 0.8], eye: 0.034, arm: 0.34, armR: 0.045, pink: 0xe0a49a, stand: {}, gait: {}, ...o });
export const SPECIES = {
  mouse: S({ fur: 0xa08670, cloth: 0xe4d8b8, belt: 0x9e2a1f }),
  vole: S({ fur: 0x8a5e34, cloth: 0x5a7a3a, pink: 0xc89a8a, leg: 0.34, hip: [0.24, 0.19, 0.22], chest: [0.21, 0.19, 0.18], head: [0.21, 0.18, 0.19], snout: [0.1, 0.1, -0.05], ears: ['small', 0.055], tail: ['short', 0.4], stand: { hunch: 0.08 } }),
  shrew: S({ fur: 0x6e625c, cloth: 0xa07a3a, pink: 0xd89a8a, leg: 0.3, hip: [0.15, 0.13, 0.14], chest: [0.13, 0.16, 0.12], torso: 0.28, head: [0.14, 0.13, 0.15], snout: [0.3, 0.06, -0.03], ears: ['small', 0.045], tail: ['bald', 0.5], arm: 0.28, gait: { quick: 1.5 }, stand: { hunch: 0.12 } }),
  dormouse: S({ fur: 0xd8963c, cloth: 0x7a7a9a, belly: 0xf0dcb0, leg: 0.32, hip: [0.23, 0.18, 0.21], chest: [0.19, 0.19, 0.17], head: [0.21, 0.19, 0.19], snout: [0.1, 0.08, -0.05], eye: 0.055, ears: ['round', 0.075], tail: ['bushy', 0.7], gait: { quick: 0.8 } }),
  mole: S({ fur: 0x302a30, cloth: 0xa0402a, pink: 0xf0a8a0, leg: 0.26, legR: 0.07, hip: [0.27, 0.2, 0.25], chest: [0.27, 0.22, 0.22], torso: 0.34, neck: 0.04, head: [0.19, 0.16, 0.19], snout: [0.2, 0.075, -0.05], nose: 0.055, eye: 0.018, ears: ['none', 0], tail: ['short', 0.25], arm: 0.32, armR: 0.065, hands: 0.11, stand: { hunch: 0.18, arms: 0.25 }, gait: { sway: 1.6 } }),
  hedgehog: S({ fur: 0xa8835c, cloth: 0xe8dcc0, pink: 0x3a2a24, leg: 0.28, legR: 0.06, hip: [0.29, 0.23, 0.27], chest: [0.25, 0.22, 0.22], torso: 0.38, neck: 0.07, head: [0.2, 0.17, 0.18], snout: [0.2, 0.08, -0.04], nose: 0.045, ears: ['small', 0.055], tail: ['none', 0], spines: 0x5a4632, stand: { hunch: 0.06 }, gait: { sway: 1.5 } }),
  squirrel: S({ fur: 0xc8542a, cloth: 0x3a6a3a, belly: 0xf4e4c8, leg: 0.42, hip: [0.18, 0.16, 0.18], chest: [0.16, 0.2, 0.14], head: [0.17, 0.16, 0.17], snout: [0.13, 0.075, -0.04], ears: ['tuft', 0.13], tail: ['plume', 1.1], gait: { hop: 0.8, quick: 1.2 } }),
  hare: S({ fur: 0xb89468, cloth: 0xe8e8e0, belly: 0xf4ecd8, leg: 0.68, legR: 0.07, foot: 1.7, hip: [0.21, 0.2, 0.2], chest: [0.17, 0.24, 0.15], torso: 0.44, neck: 0.12, head: [0.16, 0.18, 0.18], snout: [0.14, 0.09, -0.05], ears: ['long', 0.46], tail: ['scut', 0.1], arm: 0.42, gait: { hop: 1, quick: 0.9 } }),
  otter: S({ fur: 0x6a4a30, cloth: 0x2a6a8a, belly: 0xd8c09a, leg: 0.36, legR: 0.075, hip: [0.23, 0.2, 0.2], chest: [0.21, 0.26, 0.18], torso: 0.52, head: [0.19, 0.15, 0.19], snout: [0.1, 0.12, -0.05], ears: ['small', 0.04], tail: ['rudder', 0.8] }),
  // The crews' beasts are bigger than she is, and each reads in outline before its colours do.
  rat: S({ fur: 0x7c746c, cloth: 0x6a3a26, pink: 0xc08a80, leg: 0.42, legR: 0.07, hipW: 0.13, hip: [0.25, 0.2, 0.23], chest: [0.25, 0.26, 0.21], torso: 0.5, neck: 0.1, head: [0.19, 0.17, 0.22], snout: [0.32, 0.105, -0.05], nose: 0.045, teeth: 1, ears: ['round', 0.09], tail: ['bald', 1.25], arm: 0.5, armR: 0.065, stand: { hunch: 0.42, crouch: 0.05, head: -0.3, arms: 0.2, elbow: -0.45 }, gait: { sway: 1.7 } }),
  weasel: S({ fur: 0xb0602a, cloth: 0x4a4a2c, pink: 0x3a2418, belly: 0xf0e2bc, leg: 0.3, legR: 0.05, hip: [0.17, 0.17, 0.17], chest: [0.155, 0.24, 0.14], torso: 0.66, neck: 0.16, head: [0.15, 0.125, 0.19], snout: [0.15, 0.085, -0.03], ears: ['small', 0.055], tail: ['tip', 0.5], arm: 0.38, armR: 0.045, stand: { hunch: 0.62, crouch: 0.07, head: -0.55, arms: -0.55, elbow: -1.2 }, gait: { hop: 0.5, quick: 1.5 } }),
  stoat: S({ fur: 0x94582c, cloth: 0x3e4a5a, pink: 0x2a1e14, belly: 0xf4ead0, leg: 0.58, legR: 0.065, hip: [0.19, 0.19, 0.18], chest: [0.2, 0.28, 0.16], torso: 0.6, neck: 0.18, head: [0.165, 0.145, 0.2], snout: [0.17, 0.09, -0.03], ears: ['small', 0.06], tail: ['tip', 0.85], arm: 0.48, armR: 0.055, stand: { hunch: -0.05, head: 0.05, arms: 0.05, elbow: -0.6 }, gait: { quick: 0.75 } }),
  ferret: S({ fur: 0xdcc894, cloth: 0x3c5a34, pink: 0xd8a090, mask: 0x3a2a20, leg: 0.5, legR: 0.055, hip: [0.17, 0.17, 0.17], chest: [0.16, 0.24, 0.14], torso: 0.58, neck: 0.22, head: [0.16, 0.14, 0.18], snout: [0.15, 0.08, -0.03], ears: ['small', 0.06], tail: ['tip', 0.55], arm: 0.46, armR: 0.05, stand: { hunch: 0.08, head: -0.08, arms: 0.05, elbow: -0.5 } }),
  mink: S({ fur: 0x46301f, cloth: 0x2a5266, pink: 0x1e1410, chin: 0xf0e6d0, leg: 0.4, legR: 0.055, hip: [0.18, 0.17, 0.18], chest: [0.17, 0.26, 0.15], torso: 0.64, neck: 0.17, head: [0.16, 0.125, 0.2], snout: [0.14, 0.1, -0.03], ears: ['small', 0.04], tail: ['brush', 0.8], arm: 0.42, armR: 0.05, sleek: 1, stand: { hunch: 0.42, crouch: 0.05, head: -0.4, arms: -0.25, elbow: -0.9 }, gait: { quick: 1.1 } }),
  polecat: S({ fur: 0x5a4430, cloth: 0x5a2a3a, pink: 0x2a1e14, mask: 0x241a12, chin: 0xf0e2c0, leg: 0.5, legR: 0.07, hip: [0.23, 0.2, 0.21], chest: [0.23, 0.28, 0.19], torso: 0.58, neck: 0.14, head: [0.19, 0.16, 0.2], snout: [0.16, 0.1, -0.04], ears: ['small', 0.06], tail: ['brush', 0.7], arm: 0.48, armR: 0.065, stand: { hunch: 0.18, head: -0.15, arms: 0.1, elbow: -0.5 } }),
  fox: S({ fur: 0xe07024, cloth: 0x26304a, pink: 0x1a1410, belly: 0xf8f0e0, sock: 0x2a1c18, leg: 0.8, legR: 0.075, hipW: 0.13, hip: [0.23, 0.22, 0.2], chest: [0.25, 0.32, 0.19], torso: 0.68, neck: 0.2, head: [0.21, 0.18, 0.22], snout: [0.32, 0.1, -0.05], nose: 0.045, cheeks: 1, ears: ['point', 0.24], tail: ['fox', 1.3], arm: 0.6, armR: 0.062, stand: { hunch: 0.06, head: 0, arms: 0.1, elbow: -0.35 }, gait: { quick: 0.7 } }),
};
// Birds: stand (leg length) · body half sizes · neck length · head radius · beak [length radius drop] · wing [span chord] · tail [length width]
const W = (o) => ({ leg: 0.3, body: [0.27, 0.27, 0.42], tilt: -0.35, neck: 0.12, head: 0.17, beak: [0.26, 0.06, 0], wing: [0.85, 0.42], tail: [0.4, 0.2], legc: 0x2a2624, eye: 0x0c0c10, eyeR: 0.032, ...o });
export const BIRDS = {
  crow: W({ body0: 0x23232e, wingc: 0x2c2c3c, beakc: 0x3c3a3c, beak: [0.3, 0.075, 0.05] }),
  magpie: W({ body0: 0x1a1a24, wingc: 0x2452a0, beakc: 0x26262c, belly: 0xf6f6f0, patch: 0xf6f6f0, body: [0.23, 0.24, 0.36], tail: [1.05, 0.15], tailc: 0x1f7a5a, head: 0.155 }),
  jackdaw: W({ body0: 0x20202a, wingc: 0x282834, beakc: 0x2a2a2c, nape: 0x8a8a98, eye: 0xe0e4e0, body: [0.23, 0.24, 0.35], beak: [0.17, 0.055, 0], tail: [0.32, 0.17] }),
  heron: W({ body0: 0xa4b0bc, wingc: 0x6c7a8c, beakc: 0xe8b038, belly: 0xf0f0ec, eye: 0xf0d040, leg: 1.15, legc: 0xc89a48, body: [0.28, 0.28, 0.52], tilt: -0.3, neck: 1.0, head: 0.17, beak: [0.68, 0.06, 0], wing: [1.25, 0.6], tail: [0.35, 0.22], crest: 0x20242c }),
  owl: W({ body0: 0xd8a864, wingc: 0xb8803c, beakc: 0xe0d0b0, belly: 0xfaf4e6, eye: 0x14100c, eyeR: 0.07, face: 0xfaf4ea, leg: 0.34, legc: 0xe8dcc0, body: [0.36, 0.48, 0.36], tilt: -1.05, neck: 0.1, head: 0.3, beak: [0.12, 0.05, 0.16], wing: [1.25, 0.62], tail: [0.34, 0.26] }),
  buzzard: W({ body0: 0x8a5a30, wingc: 0x6a4222, beakc: 0x26221e, belly: 0xe0c896, eye: 0xf0b830, legc: 0xe8b838, leg: 0.4, body: [0.38, 0.46, 0.42], tilt: -0.85, neck: 0.12, head: 0.23, beak: [0.2, 0.08, 0.35], wing: [1.35, 0.66], tail: [0.55, 0.3] }),
  kingfisher: W({ body0: 0x1a8ac0, wingc: 0x1470a8, beakc: 0x26262a, belly: 0xf08030, body: [0.17, 0.19, 0.24], leg: 0.12, head: 0.16, beak: [0.36, 0.045, 0], wing: [0.45, 0.24], tail: [0.16, 0.1] }),
  wren: W({ body0: 0x9a6232, wingc: 0x7c4a24, beakc: 0x4a3a2a, belly: 0xe0c498, body: [0.16, 0.17, 0.2], leg: 0.14, head: 0.13, beak: [0.12, 0.025, 0], wing: [0.3, 0.2], tail: [0.2, 0.08], cock: 1 }),
};
export const SNAKES = { adder: { a: 0x8c4a22, b: 0x15100c, eye: 0xffc83a, n: 15, r: 0.17 }, reed: { a: 0x7a8a44, b: 0x26301c, eye: 0xe8a01a, n: 15, r: 0.15 }, eel: { a: 0x3c4a3e, b: 0x2c382e, eye: 0xd8e0a0, n: 16, r: 0.17, fin: 1 } };

// ---------------------------------------------------------------- a two-legged beast
export function makeBeast(species, opts = {}) {
  const rig = BIRDS[species] ? makeBird(species, opts) : SNAKES[species] ? makeSnake(species, opts) : makeWalker(species, opts);
  rig.species = species; const own = rig.height;
  /** Its size, 1 as the kind is drawn. */
  rig.resize = (z) => { rig.size = z; rig.root.scale.setScalar(z); rig.height = own * z; };
  rig.resize(opts.size || 1);
  if (opts.shadow !== false) { const r = rig.wide || 0.36, m = new THREE.Mesh(SHADOW, SHADOW_MAT); m.scale.set(r, 1, r); m.position.y = 0.035; m.renderOrder = 1; rig.root.add(m); rig.shadow = m; }
  rig.glow = (hex, k) => { const e = rig.mesh.material.emissive; e.setHex(hex); e.multiplyScalar(k); };
  rig.show = (name, on = true) => { const b = rig.j[name]; if (b) { b.userData.on = on; b.scale.setScalar(on ? 1 : 1e-4); } };
  rig.shown = (name) => rig.j[name]?.userData.on !== false && !!rig.j[name];
  return rig;
}

const has = (o, sp, k) => (o[k] === undefined ? sp[k] : o[k]);
const N = 34; // how many numbers a pose is
// the numbers' names: hip shift, hip turn, chest turn, head turn, each arm (three turns and an elbow), each leg, the
// weapon's and off hand's cock, and where the shield is (place and turn, in the chest's frame)
const HX = 0, HY = 1, HZ = 2, HR = 3, HT = 4, HS = 5, CR = 6, CT = 7, CS = 8, NR = 9, NT = 10, NS = 11, LX = 12, LY = 13, LZ = 14, LE = 15, RX = 16, RY = 17, RZ = 18, RE = 19, GL = 20, GLS = 21, KL = 22, GRR = 23, GRS = 24, KR = 25, WR = 26, WS = 27, WL = 28, SX = 29, SY = 30, SZ = 31, SR = 32, ST = 33;

function makeWalker(name, o) {
  const sp = SPECIES[name] || SPECIES.mouse, fur = o.fur ?? sp.fur, cloth = o.cloth ?? sp.cloth, pink = o.pink ?? sp.pink, bellyC = has(o, sp, 'belly'), fat = (o.fat ?? 1), thin = (o.thin ?? 1), w = fat * thin;
  const { size: _s, see: _v, shadow: _d, ...dress } = o;
  const M = new Maker(`${name}|${JSON.stringify(dress)}`), P = (to, ...a) => M.part(to, ...a);
  const L = sp.leg, T = sp.torso, [hx, hy, hz] = sp.hip, [cx, cy, cz] = sp.chest, [kx, ky, kz] = sp.head;
  M.bone('hips', null, 0, L + 0.02, 0);
  M.bone('chest', 'hips', 0, hy * 0.35, 0);
  M.bone('head', 'chest', 0, T + sp.neck, 0.02);
  // the body: hips and chest of cloth, fur where nothing covers it
  const bare = cloth === false, C = bare ? fur : cloth;
  P('hips', SPH, C, hx * w, hy * 1.1, hz * w, 0, 0.02, 0);
  P('chest', TAPER, C, (hx + cx) * 0.52 * w, T * 0.85, (hz + cz) * 0.52 * w, 0, T * 0.42, 0);
  P('chest', SPH, C, cx * w, cy * 0.72, cz * w, 0, T * 0.74, 0);
  if (sp.neck > 0.13) P('chest', CYL, fur, kx * 0.52, sp.neck + 0.14, kz * 0.5, 0, T + sp.neck * 0.45, 0.01);
  if (bellyC) P('chest', SPH, bellyC, cx * 0.66 * w, T * (bare ? 0.5 : 0.24), cz * 0.4, 0, T * (bare ? 0.5 : 0.84), cz * 0.72 * w);
  if (o.belt ?? sp.belt) P('chest', CYL, o.belt ?? sp.belt, hx * 1.04 * w, 0.06, hz * 1.04 * w, 0, 0.05, 0, 0, 0, 0, 0.1);
  if (o.apron) { const a = o.apron === true ? 0xe8dcc0 : o.apron; P('chest', SPH, a, hx * 0.86 * w, T * 0.52, hz * 0.55 * w, 0, T * 0.36, hz * 0.56 * w); P('hips', TAPER, a, hx * 1.0 * w, 0.3, hz * 0.62 * w, 0, -0.1, hz * 0.52 * w); P('hips', CYL, a, hx * 1.06 * w, 0.035, hz * 1.08 * w, 0, 0.07, 0); }
  if (o.coat) { const a = o.coat === true ? 0x26304a : o.coat; P('hips', TAPER, a, hx * 1.35 * w, L * 0.8, hz * 1.35 * w, 0, -L * 0.28, -0.02); for (let k = 0; k < 3; k++) P('chest', BALL, BRASS, 0.03, 0.03, 0.03, 0, T * (0.25 + k * 0.22), (hz + cz) * 0.55 * w, 0, 0, 0, 0); }
  if (o.smock) { const a = o.smock === true ? 0xf0e8d0 : o.smock; P('hips', TAPER, a, hx * 1.25 * w, L * 0.62, hz * 1.25 * w, 0, -L * 0.16, 0); for (let k = -1; k <= 1; k++) P('chest', BOX, [0xd83a2a, 0x2a8a4a, 0x2a5ac0][k + 1], 0.045, 0.16, 0.02, k * 0.075, T * 0.72, cz * 1.0 * w, 0, 0, 0, 0); }
  if (o.shawl) { const a = o.shawl === true ? 0xa03a5a : o.shawl; P('chest', CONE, a, cx * 1.75 * w, T * 0.6, cz * 1.75 * w, 0, T * 0.78, 0); }
  if (o.scarf) P('chest', DISC, o.scarf === true ? 0xc83028 : o.scarf, kx * 0.75, 0.09, kz * 0.75, 0, T + sp.neck * 0.25, 0.01);
  if (o.sash) P('chest', BOX, o.sash, cx * 2.1 * w, 0.08, cz * 2.15 * w, 0, T * 0.5, 0, 0, 0, 0.7, 0);
  if (o.pauldron) for (const s of [-1, 1]) P('chest', DOME, o.pauldron === true ? POT : o.pauldron, 0.13, 0.1, 0.13, s * cx * 1.12 * w, T * 0.84, 0, 0, 0, -s * 0.5);
  const spines = has(o, sp, 'spines');
  if (spines) for (let k = 0; k < 30; k++) { const row = Math.floor(k / 6), a = Math.PI + ((k % 6) - 2.5) * 0.46 + (row % 2) * 0.23; P('chest', CONE, k % 2 ? spines : 0x7a624a, 0.055, 0.3, 0.055, Math.sin(a) * cx * 1.0 * w, -0.02 + row * T * 0.25, Math.cos(a) * cz * 1.05 * w, -1.15 + row * 0.1, 0, 0); }
  // the head
  P('head', SPH, fur, kx, ky, kz);
  const [sl, sr, sd] = sp.snout, nz = kz * 0.72 + sl;
  P('head', CONE, fur, sr, sl * 1.5, sr * 0.9, 0, sd, kz * 0.72 + sl * 0.38, Math.PI / 2);
  P('head', BALL, pink, sp.nose, sp.nose * 0.9, sp.nose, 0, sd + sr * 0.1, nz);
  if (sp.cheeks || bellyC) P('head', SPH, bellyC || 0xf8f0e0, kx * 0.78, ky * 0.5, kz * 0.62, 0, -ky * 0.5, kz * 0.42);
  if (sp.chin) P('head', BALL, sp.chin, sr * 0.8, sr * 0.7, sl * 0.6, 0, sd - sr * 0.55, kz * 0.7 + sl * 0.3);
  if (sp.mask) P('head', SPH, sp.mask, kx * 1.03, ky * 0.34, kz * 0.75, 0, ky * 0.22, kz * 0.34);
  if (sp.teeth) P('head', BOX, 0xf0e8c0, 0.05, 0.08, 0.02, 0, sd - sr * 0.75, nz - sr * 0.7, 0, 0, 0, 0);
  for (const s of [-1, 1]) {
    P('head', BALL, o.eye ?? DARK, sp.eye, sp.eye * 1.15, sp.eye * 0.8, s * kx * 0.5, ky * 0.26, kz * 0.84, 0, 0, 0, 0);
    if (sp.mask || sp.fur < 0x555555) P('head', BALL, 0xf8f0d8, sp.eye * 0.45, sp.eye * 0.45, sp.eye * 0.4, s * kx * 0.5 + 0.008, ky * 0.34, kz * 0.84 + sp.eye * 0.55, 0, 0, 0, 0);
    if (o.specs) { P('head', DISC, BRASS, 0.062, 0.014, 0.062, s * kx * 0.5, ky * 0.22, kz * 0.92, Math.PI / 2, 0, 0, 0); P('head', DISC, 0xd8ecf0, 0.046, 0.018, 0.046, s * kx * 0.5, ky * 0.22, kz * 0.92, Math.PI / 2, 0, 0, 0); }
  }
  const [earT, es] = sp.ears;
  for (const s of [-1, 1]) {
    const e = s < 0 ? 'earR' : 'earL'; if (earT === 'none') continue;
    const up = earT === 'long' || earT === 'point' || earT === 'tuft';
    M.bone(e, 'head', s * kx * (up ? 0.52 : 0.72), ky * (up ? 0.8 : 0.66), -kz * 0.12);
    if (earT === 'round') { P(e, DISC, fur, es, 0.03, es, 0, es * 0.62, 0, Math.PI / 2, 0, 0); P(e, DISC, pink, es * 0.66, 0.034, es * 0.66, 0, es * 0.6, 0.006, Math.PI / 2); }
    if (earT === 'small') P(e, BALL, fur, es, es, es * 0.6);
    if (earT === 'point') { P(e, CONE, fur, es * 0.42, es * 1.25, es * 0.24, 0, es * 0.42, 0, -0.06, 0, -s * 0.16); P(e, CONE, DARK, es * 0.2, es * 0.5, es * 0.2, s * es * 0.12, es * 0.86, 0, -0.06, 0, -s * 0.16); }
    if (earT === 'tuft') { P(e, CONE, fur, es * 0.36, es, es * 0.24, 0, es * 0.35, 0); P(e, CONE, 0x8a2c14, es * 0.16, es * 0.8, es * 0.14, 0, es * 0.95, 0); }
    if (earT === 'long') { P(e, SPH, fur, es * 0.17, es * 0.55, es * 0.1, 0, es * 0.5, 0); P(e, SPH, pink, es * 0.1, es * 0.44, es * 0.05, 0, es * 0.5, es * 0.07); P(e, BALL, 0x201a18, es * 0.12, es * 0.12, es * 0.1, 0, es * 0.98, 0); }
  }
  if (o.band) P('head', CYL, o.band, kx * 1.04, 0.05, kz * 1.03, 0, ky * 0.5, 0, 0, 0, 0, 0);
  if (o.hood) { const a = o.hood === true ? 0x3a4a3a : o.hood; P('head', SPH, a, kx * 1.14, ky * 1.12, kz * 1.02, 0, ky * 0.16, -kz * 0.24); P('head', CONE, a, kx * 0.6, 0.24, kz * 0.6, 0, ky * 0.9, -kz * 0.7, -0.9); P('chest', CONE, a, cx * 1.4 * w, 0.24, cz * 1.4 * w, 0, T * 0.92, 0); }
  if (o.straw) { P('head', DISC, 0xe0b850, kx * 1.9, 0.03, kz * 1.8, 0, ky * 0.72, 0, 0, 0, 0, 0); P('head', TAPER, 0xe8c460, kx * 0.95, 0.15, kz * 0.95, 0, ky * 1.05, 0); P('head', CYL, 0xb03a2a, kx * 0.97, 0.05, kz * 0.97, 0, ky * 0.86, 0, 0, 0, 0, 0); }
  if (o.helm) { // one of the Library's own pots, by way of Tally's crews: its handle sticks out behind
    M.bone('helm', 'head', 0, ky * 0.36, -0.005);
    const c = o.helmC ?? POT;
    if (o.helm === 'cone') { P('helm', CONE, IRON, kx * 1.12, 0.32, kz * 1.05, 0, 0.13, 0); P('helm', CYL, 0x8a8a90, kx * 1.15, 0.05, kz * 1.08, 0, 0, 0); P('helm', BOX, 0x8a8a90, 0.035, 0.16, 0.03, 0, -0.06, kz * 1.0); }
    else { // fat and straight in the side, with a long pale handle up behind, and never a brim: a beast in a wide or a gold-rimmed one was taken for folk in a straw hat. The same as crews.js draws, and Tally's tally on the front
      const R = Math.max(kx, kz) * 1.33, H = ky * 0.95 + 0.06, chalk = c > 0x808080 ? 0x2a2224 : 0xf6f2e6; P('helm', DISC, c, R, H, R, 0, H / 2 - 0.03, 0, 0, 0, 0, 0.25); P('helm', DISC, 0x24242c, R * 1.03, 0.03, R * 1.03, 0, -0.02, 0);
      P('helm', BOX, 0x24242c, 0.1, 0.05, 0.12, 0, H * 0.62, -R - 0.04); P('helm', BOX, 0xc89858, 0.062, 0.062, 0.5, 0, H * 0.62 + 0.13, -R - 0.29, 0.5); for (const s of [-1, 1]) P('helm', BOX, 0x24242c, 0.09, 0.04, 0.13, s * (R + 0.04), H * 0.55, 0);
      for (let k = 0; k < 4; k++) P('helm', BOX, chalk, 0.026, H * 0.62, 0.02, (k - 1.5) * 0.056, H * 0.46, R * 0.98 - Math.abs(k - 1.5) * 0.012, 0, 0, 0, 0); P('helm', BOX, 0xd83a2a, 0.028, H * 0.98, 0.022, 0, H * 0.46, R * 0.98 + 0.012, 0, 0, 1.1, 0);
    }
  }
  // arms and legs
  const A = sp.arm, ar = sp.armR, sleeve = bare ? fur : cloth, hand = sp.hands || ar * 1.35;
  for (const [s, side] of [[1, 'L'], [-1, 'R']]) {
    M.bone(`arm${side}`, 'chest', s * (cx * w + ar * 0.55), T * 0.82, 0); M.bone(`fore${side}`, `arm${side}`, 0, -A * 0.5, 0); M.bone(`hand${side}`, `fore${side}`, 0, -A * 0.52, 0);
    P(`arm${side}`, CYL, sleeve, ar * 1.12, A * 0.54, ar * 1.12, 0, -A * 0.24, 0); P(`arm${side}`, BALL, sleeve, ar * 1.35, ar * 1.35, ar * 1.35, 0, 0, 0);
    P(`fore${side}`, CYL, fur, ar * 0.92, A * 0.5, ar * 0.92, 0, -A * 0.24, 0); P(`hand${side}`, BALL, sp.sock || (sp.hands ? pink : fur), hand, hand * (sp.hands ? 1.25 : 1), hand);
    M.bone(`leg${side}`, 'hips', s * (sp.hipW * w), 0, 0); M.bone(`shin${side}`, `leg${side}`, 0, -L * 0.5, 0);
    const lr = sp.legR, F = sp.foot || 1;
    P(`leg${side}`, CYL, o.breeches ?? fur, lr * 1.25, L * 0.54, lr * 1.25, 0, -L * 0.25, 0); P(`shin${side}`, CYL, sp.sock || fur, lr * 0.82, L * 0.5, lr * 0.82, 0, -L * 0.24, 0);
    P(`shin${side}`, BOX, sp.sock || pink, lr * 1.9, 0.06, lr * 3.1 * F, 0, -L * 0.5 + 0.01, lr * 0.85 * F, 0, 0, 0, 0.2);
  }
  // the tail
  const [tt, tl] = sp.tail, tn = tt === 'none' || tt === 'scut' ? 0 : tt === 'short' ? 2 : 5, segL = tl / Math.max(1, tn);
  if (tt === 'scut') P('hips', BALL, 0xf8f4e8, 0.09, 0.09, 0.08, 0, 0.06, -hz * 1.05);
  for (let i = 0; i < tn; i++) {
    M.bone(`tail${i}`, i ? `tail${i - 1}` : 'hips', 0, i ? 0 : 0.02, i ? -segL : -hz * 0.85 * w);
    const k = i / tn, to = `tail${i}`;
    if (tt === 'bald' || tt === 'short') P(to, CYL, tt === 'bald' ? pink : fur, 0.036 * (1 - k * 0.7) + (tt === 'short' ? 0.012 : 0), segL * 1.08, 0.036 * (1 - k * 0.7) + 0.004, 0, 0, -segL * 0.5, Math.PI / 2);
    if (tt === 'tip') { P(to, CYL, i > 2 ? 0x1c1612 : fur, 0.045 + (i > 2 ? 0.02 : 0), segL * 1.1, 0.045 + (i > 2 ? 0.02 : 0), 0, 0, -segL * 0.5, Math.PI / 2); }
    if (tt === 'rudder') P(to, SPH, fur, 0.1 * (1 - k * 0.7), 0.07 * (1 - k * 0.6), segL * 0.72, 0, 0, -segL * 0.5);
    if (tt === 'brush') P(to, SPH, fur, 0.055 + 0.035 * Math.sin(k * 3), 0.055 + 0.035 * Math.sin(k * 3), segL * 0.72, 0, 0, -segL * 0.5);
    if (tt === 'bushy' || tt === 'plume') { const r = (tt === 'plume' ? 0.1 : 0.075) + 0.05 * Math.sin((k + 0.15) * 2.9); P(to, SPH, i > 3 && bellyC ? bellyC : fur, r, r, segL * 0.8, 0, 0, -segL * 0.5); }
    if (tt === 'fox') { const r = 0.07 + 0.12 * Math.sin((k + 0.1) * 2.7); P(to, SPH, i > 3 ? 0xf8f0e0 : fur, r, r, segL * 0.78, 0, 0, -segL * 0.5); }
  }
  // what it holds: each in its own joint, so it can be shown, hidden and dropped
  const held = o.held ? [].concat(o.held) : [];
  held.forEach((h) => { M.bone(h, 'handR'); HELD[h]?.((...a) => P(h, ...a)); });
  if (o.off) { const n = `off_${o.off}`; M.bone(n, 'handL'); HELD[o.off]?.((...a) => P(n, ...a)); }
  if (o.shield) for (const k of [].concat(o.shield)) { M.bone(`shield_${k}`, 'chest'); SHIELDS[k]((...a) => P(`shield_${k}`, ...a)); }
  if (o.hip) { M.bone('hip', 'hips', (hx + 0.06) * w, 0.1, 0.02); HELD[o.hip]((...a) => P('hip', ...a)); M.j.hip.rotation.set(0.35, Math.PI / 2, 0); }
  if (o.pack) { M.bone('pack', 'chest', 0, T * 0.45, -cz * w - 0.12); P('pack', SPH, o.pack === true ? 0x9a7a4a : o.pack, 0.2, 0.24, 0.15); P('pack', BOX, 0x6a4a2a, 0.06, 0.4, 0.31); }

  const height = L + T + sp.neck + ky + (earT === 'long' ? es : earT === 'point' || earT === 'tuft' ? es * 0.7 : es * 0.8);
  const mesh = M.mesh(o, height * 1.5, height);
  const rig = { kind: 'beast', root: M.root, mesh, j: M.j, height, wide: 0.34 * w + 0.06, held: held[0] || null, fit: null };
  held.slice(1).forEach((h) => { M.j[h].userData.on = false; M.j[h].scale.setScalar(1e-4); });
  rig.pose = walkerPose(rig, M, sp, o);
  return rig;
}

// How a two-legged beast moves. Every step this works out where each joint should be (tgt) and eases toward it, so one
// pose runs into the next; blows ease fast enough to snap. Feet are driven by distance, so they plant.
function walkerPose(rig, M, sp, o) {
  const j = M.j, rest = M.rest, tgt = new Float32Array(N), cur = new Float32Array(N), st = sp.stand, g = sp.gait;
  const hunch = (st.hunch || 0) + (o.old || 0) * 0.45, crouch = st.crouch || 0, quick = g.quick || 1, sway = g.sway || 1, hop = g.hop || 0, L = sp.leg, T = sp.torso;
  const shields = Object.keys(j).filter((k) => k.startsWith('shield_')), tails = Object.keys(j).filter((k) => k.startsWith('tail')).map((k) => j[k]), plume = ['plume', 'bushy', 'fox'].indexOf(sp.tail[0]);
  let phase = Math.random() * 6, time = Math.random() * 9, twitch = 0, first = true, look = 0;
  // Pointing a long thing: which way (ax ay az, in the beast's own frame) and how much of that the wrist does.
  const qp = new THREE.Quaternion(), qw = new THREE.Quaternion(), dir = new THREE.Vector3(), DOWN = new THREE.Vector3(0, -1, 0); let ax = 0, ay = 0, az = 1, aim = 0, aimed = 0;
  const wrist = (side) => qp.copy(j.hips.quaternion).multiply(j.chest.quaternion).multiply(j[`arm${side}`].quaternion).multiply(j[`fore${side}`].quaternion).invert();
  const set = (i, ...v) => { for (let k = 0; k < v.length; k++) tgt[i + k] = v[k]; };
  return function pose(dt, s) {
    time += dt;
    const long = LONG.has(rig.held), spd = s.speed || 0, run = s.run || 0, act = s.act, a = act ? act.a : null, k = act && act.k !== undefined ? clamp(act.k) : 0, w = act?.st;
    const stride = (0.62 + 0.42 * run) * (L / 0.42) * (0.85 + 0.15 / quick) * rig.size;
    phase += ((spd * dt) / stride) * Math.PI;
    const amp = Math.min(1, spd / 1.8), sw = Math.sin(phase), cw = Math.cos(phase), breathe = Math.sin(time * 2.1 * quick) * (1 - amp);
    let ease = 16; aim = 0;
    // standing and going
    tgt.fill(0);
    const legA = (0.6 + 0.35 * run) * amp, bound = hop * amp;
    tgt[HY] = -crouch - 0.02 * amp + Math.abs(cw) * (0.045 + 0.16 * bound) * amp + breathe * 0.006;
    tgt[HR] = hunch * 0.4 + 0.07 * run * amp; tgt[HS] = sw * 0.045 * sway * amp; tgt[HT] = sw * 0.09 * sway * amp;
    tgt[CR] = hunch * 0.6 + 0.12 * run * amp + breathe * 0.025; tgt[CT] = -sw * 0.16 * sway * amp;
    tgt[NR] = (st.head ?? -hunch * 0.7) - 0.1 * run * amp - breathe * 0.02; tgt[NS] = -tgt[HS] * 0.7;
    set(LX, (st.arms || 0) * -1 + sw * 0.55 * amp - 0.2 * run * amp, 0, 0.12 + 0.05 * sway, (st.elbow ?? -0.35) - 0.5 * run * amp);
    set(RX, (st.arms || 0) * -1 - sw * 0.55 * amp - 0.2 * run * amp, 0, -0.12 - 0.05 * sway, (st.elbow ?? -0.35) - 0.5 * run * amp);
    const bend = crouch * 2.6;
    tgt[GL] = -sw * legA * (1 - bound * 0.6) - bend - bound * 0.35 * cw; tgt[KL] = Math.max(0, -cw) * amp * 1.05 + bend * 2 + bound * 0.3;
    tgt[GRR] = sw * legA * (1 - bound * 0.6) - bend - bound * 0.35 * cw; tgt[KR] = Math.max(0, cw) * amp * 1.05 + bend * 2 + bound * 0.3;
    tgt[GLS] = 0.05; tgt[GRS] = -0.05;
    if (rig.held) { // a held thing: a long one is carried upright, a short one forward
      if (long) { tgt[RX] = -0.75; tgt[RE] = -0.95; tgt[RZ] = -0.2; aim = 1; ax = 0; ay = 1; az = 0.28; if (!s.armed || a === 'climb' || a === 'slide' || a === 'carried') aim = a ? 0 : 1; }
      else { tgt[RX] = -0.25 - sw * 0.15 * amp; tgt[RE] = -0.95; tgt[WR] = -0.75 - hunch * 0.5; }
    }
    if (o.off === 'bow') { tgt[LX] = -0.45; tgt[LE] = -0.55; }
    set(SX, sp.chest[0] * 1.05 + 0.09, T * 0.36, 0.14, 0, 0.75); // a shield, carried at the side
    if (s.armed === false) set(SX, 0, T * 0.5, -sp.chest[2] - 0.1, 0, Math.PI); // or on the back
    // idle: it looks about now and then, and at what it's been told to look at
    look += ((s.look !== undefined ? clamp(s.look, -1.1, 1.1) : amp < 0.05 ? Math.sin(time * 0.37) * Math.sin(time * 0.11) * 0.75 : 0) - look) * Math.min(1, dt * 4);
    tgt[NT] = look; if (s.up) tgt[NR] -= s.up;

    if (w) { // a blow
      if (a !== 'T' && a !== 'B') aim = 0;
      const e = w === 'w' ? out(k) : w === 'a' ? out(k) : k; ease = w === 'a' ? 55 : w === 'w' ? 17 : 11;
      const from = (p, q, r) => (w === 'w' ? lerp(tgt[r], p, e) : w === 'a' ? lerp(p, q, e) : lerp(q, tgt[r], e * e)); // carried to p, thrown to q, and back
      const go = (i, p, q) => { tgt[i] = from(p, q, i); };
      const step = w === 'w' ? -0.12 * e : w === 'a' ? lerp(-0.12, 0.55, e) : lerp(0.55, 0, e); // the leading leg
      if (a === 'R' || a === 'L') {
        const q = a === 'R' ? 1 : -1;
        go(HT, -0.45 * q, 0.5 * q); go(CT, -0.95 * q, 0.95 * q); go(CR, hunch * 0.5 - 0.08, 0.3 + hunch * 0.4); go(NT, 0.75 * q, -0.75 * q);
        go(RX, -1.25, -1.5); go(RZ, q > 0 ? -1.15 : 0.75, q > 0 ? 0.35 : -1.0); go(RE, -1.05, -0.05); go(WR, -0.9, 0.1); go(WS, 0, 0);
        go(LX, -0.5, 0.45); go(LZ, 0.3, 0.7); go(LE, -1, -0.6); go(HY, -0.05 - crouch, -0.07 - crouch);
      } else if (a === 'T') {
        go(HT, -0.4, 0.35); go(CT, -0.55, 0.6); go(CR, -0.05 + hunch * 0.4, 0.42 + hunch * 0.35); go(HR, -0.1, 0.16); go(NT, 0.6, -0.5); go(NR, -0.05, -0.35);
        go(RX, long ? 0.75 : 0.55, -1.75); go(RE, long ? -2.15 : -2.05, 0); go(RZ, -0.12, 0.1); go(WR, -0.05, long ? -0.38 : -0.2);
        if (long) { aim = 1; ax = 0; az = 1; ay = w === 'r' ? e : 0.04; }
        go(LX, long ? -1.15 : -0.6, long ? -1.4 : 0.5); go(LE, -0.55, -0.4); go(HZ, -0.1, 0.12); go(HY, -0.07 - crouch, -0.1 - crouch);
      } else if (a === 'O') {
        go(CR, -0.42, 0.62 + hunch * 0.3); go(HR, -0.14, 0.24); go(NR, 0.25, -0.35); go(CT, -0.2, 0.15);
        go(RX, -2.95, -1.72 - hunch * 0.35); go(RE, -0.95, -0.05); go(RZ, 0.12, 0.12); go(WR, 0.75, -0.05);
        if (long) { aim = w === 'w' ? 0 : w === 'a' ? e : 1 - e; ax = 0; ay = -0.3; az = 1; }
        go(LX, -2.75, -0.85); go(LE, -0.95, -0.35); go(LZ, -0.15, -0.2); go(HY, 0.03, -0.14 - crouch);
      } else if (a === 'S') {
        ease = w === 'a' ? 60 : ease;
        tgt[HT] = w === 'w' ? -1.0 * e : w === 'a' ? -1.0 + (TAU + 1) * e : 0; // comes round to where it began
        go(CR, 0.25, 0.2); go(RX, -1.4, -1.5); go(RZ, -1.2, -1.2); go(RE, -0.8, 0); go(WR, -0.6, 0.05); go(LX, -1.2, -1.2); go(LZ, 1.1, 1.2); go(HY, -0.14, -0.08);
      } else if (a === 'X') {
        go(CR, -0.15, 0.45); go(HR, -0.05, 0.15); go(NR, 0, -0.3); go(HY, -0.05, -0.09);
        go(RX, -0.35, -1.6); go(RE, -2.1, -0.05); go(LX, -0.35, -1.6); go(LE, -2.1, -0.05); go(RZ, -0.2, 0.05); go(LZ, 0.2, -0.05); go(WR, -0.4, -1.2);
      } else if (a === 'B') { // side-on: the bow arm out, the other hand back to the cheek
        tgt[HT] = -0.75; tgt[CT] = -0.55; tgt[NT] = 1.2; tgt[CR] = hunch * 0.3; tgt[NR] = 0; ease = 12;
        const d = w === 'w' ? e : 0;
        tgt[LX] = -1.55; tgt[LZ] = 0.95; tgt[LE] = -0.05; tgt[RX] = lerp(-1.5, -1.45, d); tgt[RZ] = lerp(0.85, -0.6, d); tgt[RE] = lerp(-0.6, -2.35, d); tgt[WR] = 1.15; aim = w === 'w' ? 1 : 0; ax = ay = 0; az = 1; if (w === 'a') ease = 50;
      } else if (a === 'C') {
        go(RX, -2.75, -2.2); go(LX, -2.75, -2.2); go(RZ, -0.35, -0.7); go(LZ, 0.35, 0.7); go(RE, -0.3, -0.1); go(LE, -0.3, -0.1); go(CR, -0.2, 0.2); go(NR, -0.35, 0); go(WR, 0, 0);
      } else if (a === 'H') {
        go(CR, 0.4, 0.85); go(HR, 0.1, 0.3); go(NR, -0.35, -0.75); go(RX, 0.6, 0.9); go(LX, 0.6, 0.9); go(RE, -0.6, -0.4); go(LE, -0.6, -0.4); go(HY, -0.16, -0.1);
      }
      if ('RLTO'.includes(a)) { tgt[GL] = -step - 0.18; tgt[KL] = 0.3; tgt[GRR] = 0.32 * (w === 'a' ? 1 : 0.6); tgt[KR] = 0.35; }
      if (shields.length && a !== 'X') set(SX, sp.chest[0] + 0.12, T * 0.4, 0.12, 0, 1.0);
    } else if (a) {
      switch (a) {
        case 'guard': case 'brace':
          tgt[HY] = -0.06 - crouch; tgt[CR] = 0.16 + hunch * 0.5; tgt[NR] = -0.12; tgt[NT] = 0; tgt[HT] = -0.18; ease = 26;
          set(LX, -1.25, 0, 0.1, -1.35); if (a === 'brace') { set(RX, -1.3, 0, -0.1, -1.6); tgt[WR] = -0.2; tgt[CR] = 0.32; tgt[NR] = 0.1; tgt[HY] = -0.11; } // no shield: both arms up in front of her
          else { tgt[RX] = 0.1; tgt[RE] = -1.3; if (long) { aim = 1; ax = 0; ay = 0.35; az = 1; tgt[RX] = -0.1; } }
          tgt[GL] -= 0.22; tgt[KL] += 0.34; tgt[GRR] += 0.12; tgt[KR] += 0.34;
          set(SX, 0.05, T * 0.62, sp.chest[2] + 0.27 - (s.jolt || 0) * 0.16, -0.05, 0.08); tgt[CR] -= (s.jolt || 0) * 0.3; break;
        case 'spent': { // no breath left: bent over it and heaving, the blade's point down, and the shield (k: she's asked for it) half up and no more
          const h = Math.sin(time * 9.5); ease = 13; tgt[CR] = 0.5 + h * 0.09; tgt[HR] += 0.1; tgt[NR] = 0.16 - h * 0.12; tgt[HY] -= 0.08 - h * 0.012; tgt[NT] = 0; set(LX, -0.55 * k, 0, 0.16, -0.35 - 0.5 * k); set(RX, 0.12, 0, -0.14, -0.2); tgt[WR] = 0.3;
          tgt[GL] -= 0.2; tgt[KL] += 0.4; tgt[GRR] -= 0.1; tgt[KR] += 0.4; if (k) set(SX, 0.1, T * 0.4, sp.chest[2] + 0.24, -0.1, 0.25); break; }
        case 'roll': { // tucked, right over
          ease = 60; const over = act.back ? -k * TAU : k * TAU; tgt[HR] = over; tgt[HY] = -L * 0.42 + Math.sin(k * Math.PI) * 0.16; tgt[CR] = 0.75; tgt[NR] = 0.6;
          set(LX, -1.2, 0, 0.1, -1.9); set(RX, -1.2, 0, -0.1, -1.9); tgt[GL] = tgt[GRR] = -1.9; tgt[KL] = tgt[KR] = 2.1; tgt[WR] = -0.4; tgt[NT] = 0;
          if (act.back) { tgt[HR] = 0.25; tgt[HY] = Math.sin(k * Math.PI) * 0.3 - 0.05; tgt[CR] = 0.2; tgt[NR] = -0.2; tgt[GL] = -0.7; tgt[GRR] = 0.3; tgt[KL] = tgt[KR] = 0.7; } break; } // a hop back
        case 'stagger': { aim = 0; const q = Math.exp(-k * 2.2) , r = Math.sin(time * 17) * 0.1 * q; ease = 24;
          tgt[CR] = -0.5 * q + 0.12; tgt[HR] = -0.2 * q; tgt[NR] = -0.45 * q; tgt[NS] = r * 2; tgt[CT] = r; tgt[HY] = -0.07; set(LX, -0.8 * q, 0, 0.9 * q + 0.1, -0.5); set(RX, -0.55 * q, 0, -1.0 * q - 0.1, -0.5); tgt[GL] = -0.35; tgt[KL] = 0.25; tgt[GRR] = 0.4; tgt[KR] = 0.3; break; }
        case 'dazed': { aim = 0; ease = 14; const r = Math.sin(time * 3.4); // its blow turned back on it: bent over and swaying, wide open
          tgt[CR] = 0.62; tgt[HR] = 0.16; tgt[HS] = r * 0.1; tgt[NR] = 0.3; tgt[NS] = r * 0.4; tgt[NT] = r * 0.3; tgt[HY] = -0.1; set(LX, -0.1 + r * 0.1, 0, 0.35, -0.2); set(RX, -0.1 - r * 0.1, 0, -0.35, -0.2); tgt[WR] = 0.1; tgt[GL] = -0.3; tgt[KL] = 0.5; tgt[GRR] = 0.05; tgt[KR] = 0.4; break; }
        case 'down': { aim = 0; // onto its back or its side, a small bounce, and then only breathing
          ease = 40; const f = inn(clamp(k / 0.42)), b = Math.max(0, Math.sin(clamp((k - 0.42) / 0.3) * Math.PI)) * 0.1, q = (act.side || 0) * f;
          tgt[HR] = -1.5 * f * (1 - Math.abs(q)) + b; tgt[HS] = 1.45 * q; tgt[HY] = (-L + sp.hip[2] * 0.8) * f + b * 0.8; tgt[HZ] = -0.15 * f; tgt[CR] = lerp(-0.3, 0.05, f) + breathe * 0.04; tgt[NR] = 0.15 * f; tgt[NT] = 0.5 * f; tgt[NS] = 0;
          set(LX, -0.5 * f, 0, 1.15 * f, -0.4); set(RX, -0.3 * f, 0, -1.25 * f, -0.3); tgt[GL] = -0.45 * f; tgt[KL] = 0.7 * f; tgt[GRR] = -0.1; tgt[KR] = 0.25; tgt[WR] = 0; break; }
        case 'rise': { ease = 12; const q = 1 - out(k); tgt[HY] = -L * 0.55 * q; tgt[CR] = 0.7 * q + hunch * 0.6; tgt[GL] = -1.4 * q; tgt[KL] = 1.7 * q; tgt[GRR] = -0.6 * q; tgt[KR] = 1.6 * q; tgt[RX] = -0.7 * q; break; }
        case 'sit': ease = 9; tgt[HY] = -L + sp.hip[1] * 0.92; tgt[HR] = -0.1; tgt[CR] = 0.2 + breathe * 0.03; tgt[NR] = -0.05; tgt[GL] = -1.35; tgt[GRR] = -1.35; tgt[GLS] = 0.24; tgt[GRS] = -0.24; tgt[KL] = tgt[KR] = 0.55; set(LX, -0.75, 0, 0, -0.55); set(RX, -0.75, 0, 0, -0.55); tgt[WR] = rig.held && !long ? 1.35 : -0.2; break; // a blade's laid down across its knees, with its point in the grass
        case 'sweep': { const c = Math.sin(time * 3.1); set(RX, -0.75, 0, -0.1 + c * 0.32, -0.75); set(LX, -0.95, 0, -0.55 + c * 0.2, -0.6); tgt[HT] = c * 0.16; tgt[CR] = 0.2; tgt[NR] = 0.22; aim = 1; ax = c * 0.4; ay = -1; az = 0.62; ease = 10; break; } // a broom, the right way up for once
        case 'angle': ease = 9; tgt[HY] = -L + sp.hip[1] * 0.92; tgt[HR] = -0.1; tgt[CR] = 0.12 + breathe * 0.03; tgt[GL] = tgt[GRR] = -1.35; tgt[GLS] = 0.24; tgt[GRS] = -0.24; tgt[KL] = tgt[KR] = 0.55; set(LX, -0.8, 0, -0.35, -0.95); set(RX, -0.85, 0, 0.12, -0.75); aim = 1; ax = 0; ay = 0.42 + Math.sin(time * 0.6) * 0.03; az = 1; break; // sat, with a pole out over the water
        case 'nibble': case 'mend': { // sat down to it: both paws at its mouth (k: one of them out to the ground before it, and back); or both of them busy in its lap
          const q = a === 'mend' ? 0 : Math.sin(k * Math.PI); ease = 11; tgt[HY] = -L + sp.hip[1] * 0.92; tgt[HR] = -0.1; tgt[CR] = 0.24 + 0.5 * q + breathe * 0.03; tgt[GL] = tgt[GRR] = -1.35; tgt[GLS] = 0.3; tgt[GRS] = -0.3; tgt[KL] = tgt[KR] = 0.6; tgt[WR] = -0.2;
          if (a === 'mend') { const c = Math.sin(time * 5.2); set(LX, -0.95, 0, -0.32, -1.05); set(RX, -1.0 + c * 0.16, 0, 0.3 + Math.cos(time * 2.6) * 0.16, -1.15 - c * 0.2); tgt[NR] = 0.3; }
          else { set(LX, -1.35, 0, -0.34, -1.75); set(RX, lerp(-1.35, -1.05, q), 0, lerp(0.34, 0, q), lerp(-1.75, -0.12, q)); tgt[NR] = 0.12 + 0.2 * q + (q < 0.1 ? Math.sin(time * 15) * 0.05 : 0); } break; }
        case 'sleep': ease = 6; tgt[HY] = -L + sp.hip[0] * 0.85; tgt[HS] = 1.35; tgt[CR] = 0.75 + Math.sin(time * 1.1) * 0.03; tgt[NR] = 0.5; tgt[NT] = 0; tgt[GL] = tgt[GRR] = -1.35; tgt[KL] = tgt[KR] = 1.6; set(LX, -1, 0, 0, -1.6); set(RX, -1, 0, 0, -1.6); if (rig.held) { aim = 1; ax = 0.25; ay = -0.12; az = 1; if (!long) tgt[WR] = 1.35; } break; // and what it holds lies along the ground by it
        case 'drink': ease = 13; set(RX, -1.45, 0, 0.35, -1.95); tgt[WR] = -1.1; tgt[CR] = -0.14; tgt[NR] = -0.42 + Math.sin(time * 14) * 0.03; tgt[NT] = 0; break;
        case 'reach': { ease = 14; const q = Math.sin(clamp(k) * Math.PI); tgt[CR] = 0.3 + 0.5 * q; tgt[HR] = 0.16 * q; tgt[HY] = -0.18 * q; tgt[NR] = 0.1; set(RX, -1.4 * q - 0.1, 0, 0.05, -0.35 + 0.25 * q); tgt[GL] = -0.75 * q; tgt[KL] = 1.0 * q; tgt[GRR] = 0.15 * q; tgt[KR] = 0.55 * q; tgt[WR] = 0; break; }
        case 'offer': ease = 9; set(RX, -1.15, 0, 0.12, -0.45); set(LX, -1.15, 0, -0.12, -0.45); tgt[CR] = 0.18; tgt[NR] = -0.05; tgt[WR] = -1.1; break;
        case 'carried': ease = 9; set(LX, -3.3, 0, 0.12, -0.05); set(RX, -3.3, 0, -0.12, -0.05); tgt[HR] = 0.34 + Math.sin(time * 1.7) * 0.08; tgt[HY] = -0.12; tgt[CR] = -0.1; tgt[NR] = -0.1; tgt[GL] = 0.15 + Math.sin(time * 2.3) * 0.22; tgt[GRR] = 0.15 + Math.sin(time * 2.3 + 1.4) * 0.22; tgt[KL] = 0.5 + Math.sin(time * 2.3 - 0.7) * 0.25; tgt[KR] = 0.5 + Math.sin(time * 2.3 + 0.7) * 0.25; break;
        case 'climb': { const c = Math.sin(time * 9); ease = 22; set(LX, -2.75 + c * 0.35, 0, -0.1, -0.35 - c * 0.3); set(RX, -2.75 - c * 0.35, 0, 0.1, -0.35 + c * 0.3); tgt[GL] = -0.75 - c * 0.45; tgt[GRR] = -0.75 + c * 0.45; tgt[KL] = tgt[KR] = 1.15; tgt[CR] = 0; tgt[NR] = -0.35; tgt[HY] = c * 0.03; break; }
        case 'slide': ease = 18; set(LX, -2.8, 0, -0.1, -0.2); set(RX, -2.6, 0, 0.1, -0.35); tgt[GL] = -0.55; tgt[GRR] = -0.4; tgt[KL] = tgt[KR] = 0.75; tgt[CR] = 0; tgt[NR] = 0.15; break;
        case 'fall': ease = 12; set(LX, -1.6, 0, 1.0, -0.5); set(RX, -1.6, 0, -1.0, -0.5); tgt[GL] = -0.7; tgt[GRR] = -0.25; tgt[KL] = 1.0; tgt[KR] = 0.7; tgt[CR] = 0.1; tgt[NR] = 0.1; break;
        case 'hilt': ease = 16; set(RX, -0.62, 0, 0.62, -1.2); tgt[WR] = -0.3; tgt[CT] = 0.16; tgt[NR] = (st.head ?? 0) + 0.3 * Math.sin(clamp(k) * Math.PI); tgt[NT] = 0.3; break; // to where the blade hangs, and a look at it
        case 'talk': tgt[RX] = -0.75 + Math.sin(time * 3.1) * 0.28; tgt[RE] = -1.1 + Math.sin(time * 4.3) * 0.25; tgt[RZ] = -0.25; tgt[NR] += Math.sin(time * 4.7) * 0.06; tgt[NS] = Math.sin(time * 1.9) * 0.08; ease = 9; break;
        case 'wave': set(RX, -2.6, 0, -0.35 + Math.sin(time * 9) * 0.35, -0.35); ease = 12; break;
        case 'point': set(RX, -1.5, 0, -0.1, -0.02); tgt[CT] = 0.15; ease = 9; break;
        case 'stir': set(RX, -0.95 + Math.cos(time * 3) * 0.2, 0, Math.sin(time * 3) * 0.3, -0.7); tgt[WR] = 0.15; tgt[CR] = 0.28 + hunch * 0.3; tgt[NR] = 0.15; ease = 10; break;
        case 'cower': ease = 14; tgt[HY] = -L * 0.42; tgt[CR] = 0.8; tgt[NR] = 0.1; set(LX, -1.9, 0, -0.3, -1.7); set(RX, -1.9, 0, 0.3, -1.7); tgt[GL] = -1.1; tgt[GRR] = -0.9; tgt[KL] = tgt[KR] = 1.75; tgt[NS] = Math.sin(time * 22) * 0.03; break;
        case 'kneel': ease = 9; tgt[HY] = -L * 0.5; tgt[CR] = 0.25; tgt[NR] = 0.2; tgt[GL] = -1.45; tgt[KL] = 1.45; tgt[GRR] = 0.1; tgt[KR] = 1.55; set(LX, -0.5, 0, 0.05, -0.6); set(RX, -0.3, 0, -0.05, -0.4); if (rig.held && !long) { set(RX, -0.35, 0, -0.18, -0.12); tgt[WR] = -0.55; tgt[NR] = 0.42; } break; // what it fought with is down, its point on the ground
        default: break;
      }
    }
    if (s.lean) { tgt[HS] += s.lean; }
    if (first) { cur.set(tgt); first = false; }
    if (a === 'S' && w === 'r' && cur[HT] > 3) cur[HT] -= TAU; // it came all the way round
    if (a !== 'roll' && Math.abs(cur[HR]) > 4) cur[HR] -= Math.sign(cur[HR]) * TAU;
    if (a === 'roll' && !act.back && k < 0.2 && cur[HR] > 4) cur[HR] -= TAU;
    const m = 1 - Math.exp(-ease * dt);
    for (let i = 0; i < N; i++) cur[i] += (tgt[i] - cur[i]) * m;
    // onto the joints
    const h = j.hips, c = j.chest;
    h.position.set(cur[HX], rest.hips.y + cur[HY], cur[HZ]); h.rotation.set(cur[HR], cur[HT], cur[HS]); c.rotation.set(cur[CR], cur[CT], cur[CS]);
    j.head.rotation.set(cur[NR], cur[NT], cur[NS]);
    j.armL.rotation.set(cur[LX], cur[LY], cur[LZ]); j.foreL.rotation.x = cur[LE]; j.armR.rotation.set(cur[RX], cur[RY], cur[RZ]); j.foreR.rotation.x = cur[RE];
    j.legL.rotation.set(cur[GL], 0, cur[GLS]); j.shinL.rotation.x = cur[KL]; j.legR.rotation.set(cur[GRR], 0, cur[GRS]); j.shinR.rotation.x = cur[KR];
    j.handR.rotation.set(cur[WR], 0, cur[WS]); j.handL.rotation.x = cur[WL];
    aimed += (aim - aimed) * m; if (aimed > 0.02 && (long || o.off === 'bow')) j.handR.quaternion.slerp(qw.setFromUnitVectors(DOWN, dir.set(ax, ay, az).normalize().applyQuaternion(wrist('R'))), aimed);
    if (o.off === 'bow' && a !== 'down') j.handL.quaternion.copy(wrist('L')); // a bow stands upright, belly to the front
    for (const q of shields) { j[q].position.set(cur[SX], cur[SY], cur[SZ]); j[q].rotation.set(cur[SR], cur[ST], 0); }
    // ears flick, tails follow
    twitch = Math.max(0, twitch - dt * 5); if (Math.random() < dt * 0.35) twitch = 1;
    if (j.earL) { const f = sp.ears[0] === 'long' ? 0.35 * run * amp - 0.12 : 0; j.earL.rotation.set(-f - (a === 'stagger' || a === 'cower' ? 0.6 : 0), 0, (sp.ears[0] === 'round' ? -0.3 : -0.12) - twitch * 0.35); j.earR.rotation.set(-f - (a === 'stagger' || a === 'cower' ? 0.6 : 0), 0, sp.ears[0] === 'round' ? 0.3 : 0.12); }
    for (let i = 0; i < tails.length; i++) {
      const tl = tails[i]; tl.rotation.y = Math.sin(time * 2.3 * quick - i * 0.65) * (0.12 + 0.12 * amp) - (i ? 0 : cur[HT] * 0.4);
      tl.rotation.x = plume === 0 ? (i === 0 ? 1.15 : i === 4 ? -0.75 : 0.12) + 0.05 * Math.sin(time * 1.7) : plume === 1 ? (i ? 0.1 : 0.35) : plume === 2 ? (i ? 0.06 : -0.45) + 0.05 * sw * amp : (i === 0 ? -0.38 + (sp.leg - 0.42) * -0.4 : i < 3 ? 0.14 : 0.22) - (cur[HR] > 0 && a !== 'roll' ? cur[HR] * (i ? 0 : 1) : 0) + (a === 'fall' || a === 'carried' ? -0.15 : 0);
    }
  };
}
const LONG = new Set(['spear', 'trident', 'staff', 'pole', 'billhook', 'bill', 'crook', 'broom', 'mattock']);

// ---------------------------------------------------------------- birds
function makeBird(name, o) {
  const sp = BIRDS[name], b0 = o.fur ?? sp.body0, wc = o.cloth ?? sp.wingc, [bx, by, bz] = sp.body;
  const { size: _s, see: _v, shadow: _d, ...dress } = o;
  const M = new Maker(`${name}|${JSON.stringify(dress)}`), P = (to, ...a) => M.part(to, ...a), H = sp.leg + by * 0.9;
  M.bone('body', null, 0, H, 0);
  P('body', SPH, b0, bx, by, bz, 0, 0, 0, sp.tilt);
  if (sp.belly) P('body', SPH, o.belly ?? sp.belly, bx * 0.82, by * 0.86, bz * 0.8, 0, -by * 0.16, bz * 0.26, sp.tilt);
  const ny = Math.sin(-sp.tilt) * bz * 0.72 + by * 0.3, nz = Math.cos(sp.tilt) * bz * 0.6;
  M.bone('neck', 'body', 0, ny, nz); M.bone('neck2', 'neck', 0, sp.neck * 0.5, 0); M.bone('head', 'neck2', 0, sp.neck * 0.5 + sp.head * 0.45, sp.head * 0.25);
  const nk = sp.neck > 0.5 ? 0.075 : sp.head * 0.72, nc = sp.neck > 0.5 ? sp.belly : b0;
  P('neck', CYL, nc, nk * 1.2, sp.neck * 0.62 + 0.08, nk * 1.2, 0, sp.neck * 0.22, 0); P('neck2', CYL, nc, nk, sp.neck * 0.6 + 0.05, nk, 0, sp.neck * 0.24, 0);
  const r = sp.head; P('head', SPH, b0, r, r * 0.94, r * 1.08);
  if (sp.face) { for (const s of [-1, 1]) P('head', DISC, sp.face, r * 0.6, 0.05, r * 0.72, s * r * 0.44, -r * 0.02, r * 0.94, Math.PI / 2 - 0.06, 0, -s * 0.3, 0.2); }
  if (sp.nape) P('head', SPH, sp.nape, r * 1.02, r * 0.86, r * 0.75, 0, 0.01, -r * 0.45);
  if (sp.crest) for (const s of [-1, 1]) P('head', CONE, sp.crest, 0.035, 0.5, 0.03, s * r * 0.55, r * 0.5, -r * 1.3, -1.75);
  const [bl, br, bd] = sp.beak; M.bone('jaw', 'head', 0, -br * 0.4, r * 0.8);
  P('head', CONE, sp.beakc, br, bl, br * 1.1, 0, -br * 0.1 - bd * bl * 0.4, r * (sp.face ? 1.05 : 0.88) + bl * 0.42, Math.PI / 2 + bd, 0, 0, 0.15);
  P('jaw', CONE, sp.beakc, br * 0.75, bl * 0.8, br * 0.6, 0, -br * 0.3, bl * 0.36, Math.PI / 2, 0, 0, 0.3);
  for (const s of [-1, 1]) { P('head', BALL, sp.eye, sp.eyeR, sp.eyeR, sp.eyeR * 0.7, s * r * (sp.face ? 0.42 : 0.72), r * 0.2, r * (sp.face ? 1.02 : 0.6), 0, 0, 0, 0); if (sp.eye > 0x888888) P('head', BALL, 0x100c0a, sp.eyeR * 0.5, sp.eyeR * 0.5, sp.eyeR * 0.5, s * r * 0.76, r * 0.2, r * 0.66, 0, 0, 0, 0); }
  if (o.held) { M.bone('beakheld', 'head', 0, -br * 0.4, r + bl * 0.8); }
  const [span, chord] = sp.wing;
  for (const [s, side] of [[1, 'L'], [-1, 'R']]) {
    M.bone(`wing${side}`, 'body', s * bx * 0.78, by * 0.42, bz * 0.12); M.bone(`tip${side}`, `wing${side}`, s * span * 0.5, 0, 0);
    P(`wing${side}`, BOX, wc, span * 0.54, 0.05, chord, s * span * 0.25, 0, -chord * 0.16, 0, 0, 0, 0.3);
    if (sp.patch) P(`wing${side}`, BOX, sp.patch, span * 0.3, 0.07, chord * 0.5, s * span * 0.12, 0, chord * 0.1, 0, 0, 0, 0);
    P(`tip${side}`, BOX, wc, span * 0.4, 0.04, chord * 0.86, s * span * 0.18, 0, -chord * 0.2, 0, s * 0.12); // three fingers at the end
    for (let k = 0; k < 3; k++) P(`tip${side}`, BOX, sp.patch && k < 2 ? sp.patch : b0, span * 0.24, 0.032, chord * 0.2, s * span * 0.44, 0, chord * (0.08 - k * 0.3), 0, s * (-0.12 + k * 0.26));
    M.bone(`leg${side}`, 'body', s * bx * 0.42, -by * 0.62, 0); const ll = sp.leg + by * 0.3;
    P(`leg${side}`, CYL, sp.legc, 0.024 + bx * 0.03, ll, 0.024 + bx * 0.03, 0, -ll * 0.5, 0);
    for (let k = -1; k <= 1; k++) P(`leg${side}`, BOX, sp.legc, 0.032, 0.035, 0.17 + bx * 0.2, k * 0.045, -ll + 0.015, 0.05 + bx * 0.1, 0, k * 0.45);
  }
  M.bone('tail', 'body', 0, sp.tilt < -0.7 ? -by * 0.6 : by * 0.05, -bz * (sp.tilt < -0.7 ? 0.5 : 0.8));
  P('tail', BOX, sp.tailc ?? wc, sp.tail[1] * 1.5, 0.05, sp.tail[0], 0, 0, -sp.tail[0] * 0.42);
  P('tail', BOX, sp.tailc ?? wc, sp.tail[1] * 1.0, 0.055, sp.tail[0] * 0.8, 0, 0.012, -sp.tail[0] * 0.62);
  const height = H + ny + sp.neck + r * 1.6, mesh = M.mesh(o, Math.max(height, span * 2.1), height);
  const rig = { kind: 'bird', root: M.root, mesh, j: M.j, height, wide: bx * 1.25, span };
  const j = M.j, rest = M.rest; let phase = Math.random() * 6, time = Math.random() * 9, peck = 0, fold = 1, bodyR = 0, first = true, look = 0, spread = 0, tuck = 0, nap = 0;
  /** s.alt: how far off the ground. Above 0.3 it flies. */
  rig.pose = (dt, s) => {
    time += dt;
    const act = s.act, a = act?.a, st = act?.st, k = clamp(act?.k ?? 0), fly = (s.alt || 0) > 0.3 && a !== 'down', spd = s.speed || 0;
    phase += dt * (fly ? (a === 'dive' ? 0 : 11 + (s.climb ? 6 : 0)) : 0);
    const walk = time * 1 && (phase += fly ? 0 : (spd * dt * Math.PI) / (0.3 + sp.leg * 0.55)), sw = Math.sin(walk), amp = fly ? 0 : Math.min(1, spd / 1.2), e = 14;
    const m = 1 - Math.exp(-e * dt), snap = 1 - Math.exp(-40 * dt);
    // a blow with the beak: back, then all the way out
    let P1 = 0; if (st) P1 = st === 'w' ? -0.75 * out(k) : st === 'a' ? lerp(-0.75, 1.25, out(k)) : lerp(1.25, 0, k);
    peck += (P1 - peck) * (st === 'a' ? snap : m);
    let F = fly ? 0 : 1, sp2 = 0; // folded, or half spread to look big
    if (a === 'C' || a === 'S' || (st === 'w' && a === 'slam') || a === 'threat') { F = 0; sp2 = 1; } if (a === 'stagger' || a === 'dazed') { F = 0.45; }
    fold += (F - fold) * m; spread += (sp2 - spread) * m; tuck += ((a === 'dive' ? 1 : 0) - tuck) * (1 - Math.exp(-22 * dt));
    look += ((s.look !== undefined ? clamp(s.look, -1.3, 1.3) : amp < 0.05 && !fly ? Math.round(Math.sin(time * 0.9) * 1.4) * 0.5 : 0) - look) * Math.min(1, dt * 9); // birds turn their heads by jumps
    const flap = fly && !tuck ? Math.sin(phase) : 0; nap += ((a === 'sleep' ? 1 : 0) - nap) * (first ? 1 : 1 - Math.exp(-4 * dt)); if (nap > 0.5) look = 0;
    for (const [q, side] of [[1, 'L'], [-1, 'R']]) {
      const wg = j[`wing${side}`], tp = j[`tip${side}`], f = fold * (1 - spread);
      wg.rotation.set(0, q * (1.25 * f + 0.75 * tuck), q * (lerp(flap * 0.75 + 0.12, -0.95, f) + spread * (0.55 + Math.sin(time * 16) * 0.12) + tuck * 0.35));
      tp.rotation.set(0, q * (1.25 * f * 0.55 + 0.55 * tuck), q * (lerp(-Math.cos(phase) * 0.45 * (fly ? 1 : 0), 0.05, f) + spread * 0.25));
      j[`leg${side}`].rotation.x = fly ? 1.1 : (q > 0 ? sw : -sw) * 0.55 * amp; j[`leg${side}`].scale.y = 1 - 0.85 * nap;
    }
    const down = a === 'down' ? inn(clamp(k / 0.4)) : 0, bodyT = fly ? (tuck ? 0.75 : 0.18 - (s.climb || 0) * 0.3) : peck * (sp.neck > 0.5 ? 0.22 : 0.4) - (a === 'stagger' ? 0.4 : 0) + (a === 'dazed' ? 0.35 : 0);
    bodyR += (bodyT - bodyR) * (first ? 1 : m); first = false;
    const b = j.body; b.rotation.set(bodyR, 0, down * 1.5 + (a === 'dazed' ? Math.sin(time * 3.4) * 0.14 : 0) + (fly ? 0 : sw * 0.05 * amp) + (s.lean || 0));
    b.position.set(0, rest.body.y + (fly ? Math.sin(phase) * -0.06 : Math.abs(sw) * 0.05 * amp + Math.sin(time * 2) * 0.008) - down * (H - bx * 0.9) - nap * (H - bx * 1.05), peck * 0.12);
    if (sp.neck > 0.5) { // a heron's neck: drawn back into a crook, then let go
      const cr = 0.75 - peck * 0.55; j.neck.rotation.x = -0.5 * cr + peck * 0.55 + (fly ? 0.7 : 0) + down * 0.5; j.neck2.rotation.x = 0.95 * cr + peck * 0.35; j.head.rotation.set(-0.42 * cr - bodyR * 0.5 - peck * 0.2 + (fly ? -0.8 : 0), look, 0);
    } else { j.neck.rotation.x = peck * 0.7 + (fly ? 0.35 : 0) + down * 0.4; j.neck2.rotation.x = 0; j.head.rotation.set(-bodyR * 0.85 - peck * 0.15 + (tuck ? -0.1 : 0), look, a === 'dazed' ? Math.sin(time * 5) * 0.4 : 0); }
    if (nap > 0.01) { j.neck.rotation.x = lerp(j.neck.rotation.x, sp.neck > 0.5 ? -0.9 : -0.25, nap); j.neck2.rotation.x = lerp(j.neck2.rotation.x, sp.neck > 0.5 ? 1.5 : 0, nap); j.head.rotation.set(lerp(j.head.rotation.x, sp.neck > 0.5 ? 0.9 : 0.35, nap), sp.neck > 0.5 ? 0 : 2.5 * nap, 0); } // asleep on its folded legs, its beak in its back
    j.jaw.rotation.x = st === 'w' || a === 'C' || a === 'threat' ? 0.55 : a === 'stagger' ? 0.4 : 0.02;
    j.tail.rotation.x = (sp.cock ? 0.9 : sp.tilt < -0.7 ? -0.55 : 0.02) + Math.sin(time * 2.4) * 0.05 + (fly ? 0.1 : 0) + bodyR * -0.4;
  };
  return rig;
}

// ---------------------------------------------------------------- snakes and eels: a head, and a body that goes where it went
function makeSnake(name, o) {
  const sp = SNAKES[name], n = sp.n, R = sp.r, A = o.fur ?? sp.a, B = o.cloth ?? sp.b;
  const M = new Maker(`${name}|${o.fur}|${o.cloth}`), P = (to, ...a) => M.part(to, ...a);
  M.bone('head', null, 0, R, 0);
  P('head', SPH, A, R * 1.25, R * 0.82, R * 1.7, 0, 0, R * 0.7); P('head', BOX, B, R * 0.35, R * 0.2, R * 1.7, 0, R * 0.72, R * 0.4);
  for (const s of [-1, 1]) { P('head', BALL, sp.eye, R * 0.26, R * 0.3, R * 0.24, s * R * 0.85, R * 0.42, R * 1.3, 0, 0, 0, 0); P('head', BOX, DARK, R * 0.1, R * 0.3, R * 0.16, s * R * 1.02, R * 0.44, R * 1.42, 0, 0, 0, 0); }
  M.bone('tongue', 'head', 0, -R * 0.1, R * 2.2); P('tongue', BOX, 0xd02a3a, 0.018, 0.012, 0.22, 0, 0, 0.1, 0, 0, 0, 0); for (const s of [-1, 1]) P('tongue', BOX, 0xd02a3a, 0.014, 0.012, 0.1, s * 0.028, 0, 0.24, 0, s * 0.5, 0, 0);
  for (const s of [-1, 1]) { M.bone(`fang${s}`, 'head', s * R * 0.4, -R * 0.3, R * 1.8); P(`fang${s}`, CONE, 0xf8f4e0, 0.02, 0.13, 0.02, 0, -0.06, 0, Math.PI, 0, 0, 0); }
  for (let i = 0; i < n; i++) {
    M.bone(`seg${i}`, null, 0, R * 0.8, -(i + 1) * R * 1.22); const r = R * (i < 2 ? 0.85 : i < n * 0.55 ? 1.12 : 1.12 * (1 - ((i - n * 0.55) / (n * 0.45)) * 0.78));
    P(`seg${i}`, SPH, A, r, r * 0.86, R * 1.3);
    if (!sp.fin) { P(`seg${i}`, BOX, B, r * 0.85, r * 0.3, R * 0.85, (i % 2 ? 1 : -1) * r * 0.3, r * 0.74, 0, 0, (i % 2 ? 1 : -1) * 0.75, 0, 0); } // the zigzag
    else P(`seg${i}`, BOX, B, 0.03, r * 0.9, R * 1.5, 0, r * 0.85, 0);
  }
  const mesh = M.mesh(o, 2.4, 0.75), j = M.j, span = R * 1.22, trail = [];
  const rig = { kind: 'snake', root: M.root, mesh, j, height: 0.75, wide: 0.3, trail, r: R, step: span * 0.25 };
  const v = new THREE.Vector3(), inv = new THREE.Vector3(); let time = Math.random() * 9, lift = 0, reach = 0, limp = 0;
  /** Set root's place and turn first: the body follows where the head has been (world places, kept here). */
  rig.pose = (dt, s) => {
    time += dt;
    const act = s.act, a = act?.a, st = act?.st, k = clamp(act?.k ?? 0), p = rig.root.position, f = rig.root.rotation.y, scale = rig.size, gap = span * scale;
    if (!trail.length || Math.hypot(trail[0].x - p.x, trail[0].z - p.z) > 4) { trail.length = 0; let tx = p.x, tz = p.z; for (let i = 0; i < 4 * n + 6; i++) { trail.push({ x: tx, y: p.y, z: tz }); const q = f + Math.sin(i * 0.2) * 0.9; tx -= Math.sin(q) * gap * 0.25; tz -= Math.cos(q) * gap * 0.25; } }
    if (Math.hypot(trail[0].x - p.x, trail[0].z - p.z) > gap * 0.25) { const last = trail.pop(); last.x = p.x; last.y = p.y; last.z = p.z; trail.unshift(last); }
    const L = st === 'w' ? 0.62 * out(k) : st === 'a' ? lerp(0.5, 0.1, k) : st === 'r' ? lerp(0.05, 0.16, k) : a === 'dazed' ? 0.1 : a === 'threat' ? 0.92 : a === 'sleep' ? 0 : 0.34 + Math.sin(time * 1.6) * 0.03;
    lift += (L - lift) * (1 - Math.exp(-(st === 'a' ? 40 : 12) * dt)); reach += ((st === 'w' ? -0.3 * k : st === 'a' ? 0.35 : 0) - reach) * (1 - Math.exp(-(st === 'a' ? 45 : 14) * dt)); limp += ((a === 'down' ? 1 : 0) - limp) * (1 - Math.exp(-6 * dt));
    const sway = a === 'dazed' ? Math.sin(time * 4) * 0.3 : a === 'threat' ? Math.sin(time * 5) * 0.16 : Math.sin(time * 1.9) * (a === 'sleep' ? 0 : 0.07) * (1 - limp), h = lift * (1 - limp);
    j.head.position.set(sway * 0.5, R + h, reach); j.head.rotation.set(st === 'w' ? -0.35 * k : st === 'a' ? 0.1 : h * 0.4, sway, limp * 2.7);
    j.tongue.scale.setScalar(!st && a !== 'down' && a !== 'sleep' && Math.sin(time * 7) > 0.35 ? 1 : 1e-4); const fg = (st && st !== 'r') || a === 'threat' ? 1 : 1e-4; j['fang1'].scale.setScalar(fg); j['fang-1'].scale.setScalar(fg);
    // the body: neck first, bent up to the head in an S, then along the trail with a ripple
    const cf = Math.cos(f), sf = Math.sin(f); let px = 0, py = R + h, pz = reach;
    for (let i = 0; i < n; i++) {
      const t = trail[Math.min(trail.length - 1, (i + 1) * 4)], sg = j[`seg${i}`], up = Math.max(0, 1 - (i + 0.6) / 3);
      v.set(t.x - p.x, t.y - p.y, t.z - p.z); inv.set((v.x * cf - v.z * sf) / scale, v.y / scale, (v.x * sf + v.z * cf) / scale); // into the beast's own frame
      const rip = Math.sin(time * (2 + (s.speed || 0) * 2.4) - i * 0.75) * (0.05 + 0.05 * Math.min(1, s.speed || 0)) * (1 - limp) * (i > 1 ? 1 : 0) * (a === 'sleep' ? 0.35 : 1);
      sg.position.set(inv.x + rip + sway * up * 0.5, inv.y + R * 0.85 + h * up * up, inv.z * (1 - up * 0.55) + reach * up - (st === 'w' && i < 4 ? 0.1 * k * (4 - i) * 0.25 : 0));
      const dx = px - sg.position.x, dy = py - sg.position.y, dz = pz - sg.position.z; /* each looks at the one before it */ sg.rotation.set(-Math.atan2(dy, Math.hypot(dx, dz)), Math.atan2(dx, dz), 0, 'YXZ');
      px = sg.position.x; py = sg.position.y; pz = sg.position.z;
    }
  };
  return rig;
}

// ---------------------------------------------------------------- the common kinds
// Data, in the 2D game's shape (greenstone/index.html, KINDS), at this world's scale, with what 3D needs. Each kind
// teaches one thing (the design's curriculum) and each of its blows names that thing, so a fall can say what was
// lacking (custom/falling, `lacked`). demand/parry and demand/crowd are the machines' and the crews' own; the others are
// named after the curriculum's words, and hearths.js (LACK) has a kind thing to say about each.
// A kind's later forms add one thing to what she has already learned, instead of more life: rat, collector, pack; weasel,
// mink; stoat, shield stoat; ferret archer, fire archer; crow, magpie; adder, adder in the reeds.
export const DEMAND = { windup: 'demand/windup', guard: 'demand/guard', reach: 'demand/reach', shots: 'demand/projectiles', window: 'demand/window', sidestep: 'demand/sidestep', armor: 'demand/armor', water: 'demand/water', crowd: 'demand/crowd', fire: 'demand/fire', breath: 'demand/breath', roll: 'demand/roll', dark: 'demand/dark', parry: 'demand/parry' };
const D = DEMAND;
const beast = (sp, o) => Object.assign(() => makeBeast(sp, { shadow: false, ...o }), { sp, o }); // (what it is and how it's dressed, for whoever has it out of that: gentle.js)
const ratCut = { t: 'melee', w: 0.58, a: 0.13, r: 0.62, reach: 1.65, arc: 1.7, dmg: 14, step: 1.1, maxD: 2.4, cd: 1.0, sw: 'R', demand: D.windup },
  ratChop = { t: 'melee', w: 0.8, a: 0.13, r: 0.8, reach: 1.7, arc: 0.95, dmg: 19, step: 1.2, maxD: 2.2, cd: 3.2, sw: 'O', demand: D.windup };
export const KINDS = {
  rat: { name: 'Rat', life: 50, speed: 2.7, r: 0.42, size: 1.35, poise: 20, sight: 11, keep: 1.9, acorns: 12, rig: beast('rat', { held: 'blade', band: 0x9a2a1a }), moves: [ratCut, ratChop] },
  // Tally's own: a pot on its head turns everything from the front but a heavy blow, and that knocks the pot off.
  collector: { name: 'Collector', life: 60, speed: 2.5, r: 0.44, size: 1.45, poise: 26, sight: 11, keep: 1.9, turns: 0.2, acorns: 18, armor: 'helm', rig: beast('rat', { held: 'blade', helm: 'pot', sash: 0xd8b040, cloth: 0x8a7440 }),
    moves: [ratCut, ratChop, { t: 'lunge', w: 0.7, a: 0.3, r: 0.85, dash: 3.6, reach: 1.25, arc: 1.6, dmg: 16, minD: 2.4, maxD: 5, cd: 3.5, sw: 'H', helm: true, demand: D.armor }] },
  packrat: { name: 'Rat of the pack', life: 46, speed: 3.6, r: 0.36, size: 1.2, poise: 12, sight: 13, keep: 1.8, acorns: 8, pack: true, rig: beast('rat', { held: 'knife', thin: 0.84, cloth: 0x4a3a4a, fur: 0x5e5660 }),
    moves: [{ t: 'melee', w: 0.46, a: 0.12, r: 0.6, reach: 1.45, arc: 1.6, dmg: 15, step: 1.2, maxD: 2.3, cd: 1.1, sw: 'R', demand: D.crowd }, { t: 'lunge', w: 0.55, a: 0.24, r: 0.75, dash: 3, reach: 1.15, arc: 1.4, dmg: 17, minD: 2.2, maxD: 4.2, cd: 3, sw: 'T', demand: D.crowd }] },
  weasel: { name: 'Weasel', life: 90, speed: 4.0, r: 0.36, size: 1.25, poise: 24, sight: 12, keep: 1.8, turns: 0.7, acorns: 14, hops: 0.45, rig: beast('weasel', { held: 'knife' }),
    moves: [{ t: 'combo', maxD: 2.2, cd: 1.0, young: 0.5, hits: [{ w: 0.36, a: 0.1, r: 0.13, reach: 1.45, arc: 1.6, dmg: 13, step: 0.9, sw: 'R', demand: D.guard }, { w: 0.15, a: 0.1, r: 0.6, reach: 1.55, arc: 1.6, dmg: 16, step: 1.3, sw: 'L', demand: D.guard }] },
      { t: 'lunge', w: 0.46, a: 0.26, r: 0.72, dash: 4.2, reach: 1.2, arc: 1.4, dmg: 17, minD: 2.6, maxD: 5.4, cd: 2.5, sw: 'T', demand: D.sidestep }] },
  mink: { name: 'Mink', life: 98, speed: 3.9, r: 0.38, size: 1.35, poise: 26, sight: 12, keep: 1.8, turns: 0.7, acorns: 18, water: true, hops: 0.25, rig: beast('mink', { held: 'knife' }),
    moves: [{ t: 'combo', maxD: 2.3, cd: 1.0, hits: [{ w: 0.38, a: 0.1, r: 0.13, reach: 1.5, arc: 1.6, dmg: 14, step: 1.0, sw: 'R', demand: D.water }, { w: 0.17, a: 0.1, r: 0.6, reach: 1.6, arc: 1.6, dmg: 16, step: 1.4, sw: 'L', demand: D.water }] },
      { t: 'lunge', w: 0.5, a: 0.3, r: 0.8, dash: 5, reach: 1.25, arc: 1.4, dmg: 18, minD: 2.8, maxD: 6, cd: 3, sw: 'T', demand: D.water }] },
  stoat: { name: 'Stoat', life: 118, speed: 2.6, r: 0.4, size: 1.3, poise: 40, sight: 11, keep: 2.9, turns: 0.7, acorns: 22, rig: beast('stoat', { held: 'spear', helm: 'cone' }),
    moves: [{ t: 'melee', w: 0.7, a: 0.14, r: 0.75, reach: 2.75, arc: 0.7, dmg: 25, step: 1.2, maxD: 3.3, cd: 1.2, sw: 'T', demand: D.reach }, { t: 'melee', w: 0.86, a: 0.2, r: 0.85, reach: 2.3, arc: 2.8, dmg: 21, step: 0.4, maxD: 2.3, cd: 2.2, sw: 'R', demand: D.reach }] },
  shieldstoat: { name: 'Shield stoat', life: 108, speed: 2.3, r: 0.44, size: 1.35, poise: 40, sight: 11, keep: 2.6, acorns: 28, armor: 'shield', rig: beast('stoat', { held: 'spear', helm: 'cone', shield: 'board', cloth: 0x7a2a22 }),
    moves: [{ t: 'melee', w: 0.72, a: 0.14, r: 0.9, reach: 2.7, arc: 0.7, dmg: 23, step: 1.1, maxD: 3.2, cd: 1.3, sw: 'T', demand: D.armor }, { t: 'melee', w: 0.6, a: 0.14, r: 0.9, reach: 1.4, arc: 1.7, dmg: 16, step: 1.5, knock: 5, maxD: 1.9, cd: 2.4, sw: 'X', demand: D.armor }] },
  archer: { name: 'Ferret archer', life: 82, speed: 2.8, r: 0.38, size: 1.3, poise: 34, sight: 15, keep: 8.5, turns: 0.65, hops: 0.5, acorns: 18, ranged: true, rig: beast('ferret', { off: 'bow', held: 'arrow' }),
    moves: [{ t: 'volley', w: 1.3, r: 0.75, n: 1, spread: 0, speed: 14, dmg: 21, proj: 'arrow', minD: 2.6, maxD: 15, cd: 1.3, sw: 'B', demand: D.shots }, { t: 'melee', w: 0.42, a: 0.12, r: 0.7, reach: 1.45, arc: 1.7, dmg: 24, step: 0.9, knock: 4, maxD: 1.9, cd: 1.1, sw: 'X', demand: D.windup }] },
  firearcher: { name: 'Fire archer', life: 84, speed: 2.8, r: 0.38, size: 1.3, poise: 34, sight: 15, keep: 8.5, turns: 0.65, hops: 0.5, acorns: 24, ranged: true, rig: beast('ferret', { off: 'bow', held: 'firearrow', cloth: 0xa83a1c, band: 0xf0a030 }),
    moves: [{ t: 'volley', w: 1.3, r: 0.8, n: 1, spread: 0, dmg: 22, proj: 'firearrow', lob: true, aoe: 1.15, burn: 2.6, minD: 3, maxD: 15, cd: 2.0, sw: 'B', red: true, demand: D.roll }, { t: 'volley', w: 1.3, r: 0.7, n: 1, spread: 0, speed: 14, dmg: 21, proj: 'arrow', minD: 2.6, maxD: 15, cd: 1.5, sw: 'B', demand: D.shots }, { t: 'melee', w: 0.42, a: 0.12, r: 0.7, reach: 1.45, arc: 1.7, dmg: 24, step: 0.9, knock: 4, maxD: 1.9, cd: 1.1, sw: 'X', demand: D.windup }] },
  crow: { name: 'Crow', life: 66, speed: 4.2, r: 0.4, size: 1.15, poise: 8, sight: 13, keep: 3, acorns: 14, fly: 2.6, rig: beast('crow', {}), moves: [{ t: 'dive', rise: 0.4, hover: 0.95, dive: 0.36, r: 1.1, radius: 1.15, dmg: 22, maxD: 11, cd: 1.6, demand: D.window }] },
  magpie: { name: 'Magpie', life: 70, speed: 4.6, r: 0.4, size: 1.15, poise: 8, sight: 13, keep: 3, acorns: 16, fly: 2.8, steals: 10, rig: beast('magpie', {}), moves: [{ t: 'dive', rise: 0.35, hover: 0.8, dive: 0.32, r: 1.05, radius: 1.15, dmg: 24, maxD: 11, cd: 1.5, demand: D.window }] },
  adder: { name: 'Adder', rears: 1.05, life: 90, speed: 2.2, r: 0.36, size: 1, poise: 40, sight: 8, keep: 2.4, turns: 0.7, acorns: 16, low: true, rig: beast('adder', {}), moves: [{ t: 'lunge', w: 0.46, a: 0.2, r: 0.75, dash: 3.6, reach: 0.95, arc: 1.2, dmg: 26, minD: 0, maxD: 4, cd: 0.9, sw: 'T', demand: D.sidestep }] },
  reedadder: { name: 'Adder in the reeds', rears: 0.75, life: 94, speed: 2.4, r: 0.36, size: 1.1, poise: 40, sight: 6, keep: 2.4, turns: 0.7, acorns: 20, low: true, water: true, lurks: true, rig: beast('reed', {}), moves: [{ t: 'combo', maxD: 3.6, cd: 1.1, hits: [{ w: 0.46, a: 0.18, r: 0.2, reach: 0.95, arc: 1.2, dmg: 19, step: 3, sw: 'T', demand: D.sidestep }, { w: 0.34, a: 0.18, r: 1.0, reach: 0.95, arc: 1.2, dmg: 23, step: 2.6, sw: 'T', demand: D.sidestep }] }] },
};

// Who's about in each place, after v1's table (greenstone/index.html, SPAWN_TABLE): each region leans on one demand, and
// its first fight teaches that cheaply. Not by a hearth, a home, a sign, a crew's camp or a captain's ground (combat.js).
// `wet` stands at the water's edge.
export const WILD = {
  'place/fields': ['rat', 'rat'], 'place/hedge': ['rat', 'weasel'], 'place/lammas': ['rat', 'crow', 'rat'], 'place/ridge': ['crow'],
  'place/mistwood': ['packrat', 'packrat', 'packrat', 'archer'], 'place/coppice': ['weasel', 'weasel'], 'place/rookery': ['crow', 'crow'], 'place/barrows': ['adder', 'stoat'], 'place/glow': ['adder'],
  'place/holloway': ['stoat', 'adder'], 'place/hillfoot': ['stoat', 'collector'], 'place/hill': ['stoat', 'archer'],
  'place/carr': ['mink', 'adder', 'mink'], 'place/burning': ['stoat', 'archer', 'stoat'],
};
// How far off each other they keep, where it isn't the usual: a stoat's reach and an adder's lunge together were nobeast's fair fight (12-26), so in the Holloway she meets the one and then the other.
export const APART = { 'place/holloway': 19 };
// The Burning does the upgrading, so what's harder comes with the story (the design's lineages): every second beast of a
// kind, from the phase named.
export const LINEAGE = {
  ash: { archer: 'firearcher', crow: 'magpie' },
  embers: { archer: 'firearcher', crow: 'magpie', rat: 'collector', weasel: 'mink', stoat: 'shieldstoat', adder: 'reedadder' },
  redsky: { archer: 'firearcher', crow: 'magpie', rat: 'collector', weasel: 'mink', stoat: 'shieldstoat', adder: 'reedadder' },
};
