// The hearths: fires to find, kindle and rest by; Tamsin's pot over every one of them; the weeks and the seasons they
// pass; and falling, which ends at the last one she kindled or rested by.
//
// Which places have a hearth, which are kindled, where she is, how she fell and what season it is are the world's
// (custom/kindling, custom/falling, custom/waking, sky/greenstone, satchel/page, template/oak). This file fires them and
// draws what they say. What it keeps itself goes in the body's save (body.js): how many weeks have gone, what she ate,
// and where on the ground a satchel or an acorn lies, because the world knows the place and not the spot.
//
// The rules a player lives by:
// - A cold hearth is stones and a pot. Kindled, its smoke stands over the fog, pale and straight (a crew's is dark and
//   leans), so a fire is something to walk toward. A hearth below ground smokes out of the ground above it.
// - Resting makes her whole, fills the flask, lets every beaten beast get up, and passes a week.
// - A dish costs acorns and lasts until she rests or falls. What betters one is a recipe, and she knows it or she
//   doesn't (custom/giving teach).
// - Resting is the quietest thing in the game. The menu is for choosing; once she's chosen it goes, and there's the fire,
//   a line, and whoever has come to sit. A press brings the menu back, a step gets her up (bide).
// - A fall costs the week, the dish and the acorns, never what she's learned. The acorns lie where she fell. If she falls
//   again before she's been back for them, they go into the ground, and the ground does what it does with acorns.
import * as THREE from 'three';
import { Builder, C, tint, noise } from './kit.js';
import { makeBeast } from './foes.js';
import { update as seeUpdate } from './seethrough.js';

const PAGE = 'player/page', HOME = 'place/library', YES = 'status/yes', SKY = 'sky/greenstone', SATCHEL = 'satchel/page';
const WEEKS = 13;      // in a season (design, "The year")
const PRICE = { haze: 30, ash: 30, embers: 40, redsky: 50 }; // a dish, in acorns: two rats and a stoat, and dearer the more of the fields has burnt
const SINK = 0.25;     // what deep water or a gap takes, of her whole life
const REACH = 2.7;     // how near a hearth she has to be
const COLD = 4.4;      // and one nobeast has lit in years, which wants noticing

// ---------------------------------------------------------------- every word a player can read here, and where it's from
const WORDS = {
  kindle: ['Kindle the hearth', 'v1'],
  rest: ['Rest by the hearth', 'v1'],
  // v1 said "Hearth kindled" over whose it is. The fire's alight in front of her, so only whose it is gets said (HEARTH, name).
  close: ["You can’t rest with them so close.", 'new'],
  menuRest: ['Rest', 'v1'],
  // what each costs, under it, and what each does till she has done it once
  menuRestSmall: ['A week. You get up whole, and so does everything you beat.', 'new'],
  week: ['A week.', 'new'],
  weekFed: (food) => [`A week. The ${food} will have worn off.`, 'new'], // she has a dinner in her, and it won't last the night
  menuEat: ['Eat something', 'v1'],
  menuEatSmall: ['Spend acorns at Tamsin’s pot.', 'v1'], // its first half. How long it lasts is in the satchel, and under Rest when she has a dinner in her
  menuSleep: (season) => [`Sleep till ${season}`, 'new'],
  menuSleepSmall: (n) => [n === 1 ? 'A week.' : `${say(n)} weeks.`, 'new'],
  menuSure: (n) => [n === 1 ? '' : `${say(n)} weeks?`, 'new'], // more than one is asked for twice (ui.js)
  enough: ['That’s enough', 'v1'],
  pot: ['Tamsin’s pot', 'v1'],
  // v1, over the dishes: "Each dish costs {n} acorns. You have {n}. Come back with more." It's all to be seen: the price is beside each,
  // what she has is on the glass, and what she can't pay for is grey.
  one: ['One at a time, and it lasts till you rest.', 'new'], // over the dishes
  eating: ['This is the one you’ve had.', 'new'],
  inPlace: (food) => [`In place of the ${food}.`, 'new'], // under the others, once she has one in her
  up: ['Get up', 'v1'],
  // Said the once, whichever of them it is, and after that the fire says it. The first for as long as she's nobeast's friend out there (said, below).
  // (v1 had a third, for when they came round: "You rest. The kettle ticks as it cools. Out past the hedges, the vermin are standing up and brushing themselves off.")
  rested: [["You rest. The fire is warm, and somewhere in the fields everything you killed gets up again.", 'v1'],
    ["You rest. Your cordial is full again. So are the fields.", 'v1']],
  wakes: ['You wake at the last hearth you rested by.', 'v1'], // the first time she rests away from home. And her blanket's on the ground beside it (lay, below)
  // (which week it is is in the satchel, at the top)
  later: ['It’s a week later.', 'new'], // the first time she falls
  fell: ['You fell.', 'v1'],
  acornsLie: ['Your acorns lie in the grass.', 'v1'],
  acornsLieBelow: ['Your acorns lie where you fell.', 'new'], // no grass in the stacks or the culvert
  intoGround: ['Your last satchel goes into the ground.', 'v1'],
  takeBack: ['Take back your satchel', 'v1'],
  tookBack: ['Your satchel. Every acorn still in it.', 'v1'],
  water: ['The water gives you back. It keeps some of the warmth.', 'new'],
  gap: ['You climb out of it, slower than you went in.', 'new'],
  sprout: () => ['A sprout has come up where your acorns went into the ground.', 'new'], // not where: that's hers to come on
  sapling: (place) => [`The sprout at ${place} is a sapling now.`, 'new'],
  otherSprout: (place) => [`An acorn has sprouted at ${place}.`, 'new'],
  sleepersUp: ['The Sleepers are awake.', 'new'],
  sleepersIn: ['The Sleepers have gone in.', 'new'], // was the fact's own: "In winter the Sleepers lie curled in the coppice, and nobeast can wake them."
  sprouting: ['An acorn, come up.', 'new'],
  standing: ['A sapling grows where your satchel fell a second time.', 'facts'], // detail/sapling
};
const NUMBER = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen'];
const say = (n) => NUMBER[n] || String(n);

// The dishes. What each is called is the world's (food/* and recipe/*, `name`), and so is what it's like where the world
// says (recipe/*, `text`: v1's words). The rest is here. A recipe she knows changes the dish to the one it's for; the
// second makes it as good as it gets.
const DISHES = [
  { food: 'food/pasty', plain: ['Mostly crust, and hot.', 'new'], gives: ['More life to lose.', 'v1'] },
  { food: 'food/broth', plain: ['Whatever was to hand, boiled until it agreed.', 'new'], gives: ['More breath for rolling and swinging.', 'v1'] },
  { food: 'food/crumble', plain: ['More crumble than anything under it.', 'new'], gives: ['You’ll be harder to knock about.', 'new'] },
  { food: 'food/cordial', plain: ['The same as you’ve got, and more of it.', 'new'], gives: ['More sips in the flask.', 'new'] },
];
const RECIPES = { // for the ones the world gives no text; all new
  'recipe/nettlepasty': 'Picked young, with a thick glove. They stop stinging once they’re cooked.',
  'recipe/kingfisherbroth': 'There’s no kingfisher in it. It’s only the colour.',
  'recipe/embercrumble': 'It goes down warm and stays lit.',
  'recipe/sloecordial': 'Dark, and sharp enough to wake a dormouse.',
  'recipe/elderflowercordial': 'June, with a cork in it.',
};
const BEST = ['You know it both ways now, and it’s as good as it gets.', 'new'];

// Each hearth: whose it is, and what it's like to sit there. The peoples and their colours are the design's and the
// facts' (homeOf); the lines are new.
const HEARTH = {
  'place/library': { name: 'The hearth in the hall', line: 'Somebeast is always up. Somebeast is always washing a bowl.' },
  'place/fields': { name: 'The hares’ fire', line: 'There’s grass all round, and a great deal of sky. Hares like to see a thing coming.' },
  'place/lammas': { name: 'A hedge folk’s hearth', line: 'The hurdle keeps the wind off. Somebeast has left a bale just where you’d want to lean.' },
  'place/coppice': { name: 'The Sleepers’ hearth', line: 'The hazel knocks together overhead. It’s the quietest fire in the fields.' },
  'place/hillfoot': { name: 'The hearth at the hill’s foot', line: 'Tithe Hill has its back to you. It’s a good wind-break, for what it is.' },
  'place/carr': { name: 'A Carr folk’s hearth', line: 'The boards give a little under you. The reeds lean in to look.' },
  'place/delvings': { name: 'The Delvers’ forge', line: 'It was a forge before it was a hearth, and it’s warm right through.' },
  'place/barrows': { name: 'A hearth on the Barrows', line: 'The mounds keep the wind off. It’s a dry fire, and nobeast has ever told you not to light it.' },
  'place/springhead': { name: 'The hearth at the Springhead', line: 'The water comes up out of the dark and goes off without a word.' },
};
// Who comes to sit, once she has rested there: by the people whose home the place is, and only what the eye can't tell her
// (the vole's mending and the water vole's wet smock are there to be seen). New. It's her noticing, not them
// speaking, so it stands at the foot of the picture where "You rest." does, in place of it, the first time the light comes
// back and there's somebeast there.
const COMPANY = {
  'people/sleepers': 'A dormouse has come to sit, and is mostly asleep already.',
  'people/delvers': 'It looks at the fire the way you’d look at a page.', // was: "A mole has come to sit. It looks at…"
  'people/hares': 'It sits as if it’s already leaving.', // was: "A hare has stopped for the length of a fire. It sits as if…"
};

// How she fell, said kindly, and what would have helped (design: "Failure names the lack"). The names are the facts'
// (demand/parry, demand/crowd) and the fights' (foes.js, DEMAND). Waking, she's told the first half: what she saw, and no more.
// The second is for the second time the same thing has had her, and it's said instead, so it has to stand by itself. After
// that she has had both, and there's only the fire. Old Wend has his own two (marked) in a talk, so at the Library those
// aren't said here as well.
const LACK = {
  windup: ['It drew back first. They all do.', 'Watch for it drawing back, and don’t be there when it lands.', 'new'],
  parry: ['You saw the blow, and the lid was down.', 'Hold your lid up just as the blow lands and they’ll stagger. Too early and it’s only a lid.', 'new / v1', 'wend'],
  guard: ['You stopped the first cut. There was a second.', 'Keep the lid up till they’ve finished.', 'new'],
  roll: ['That one wasn’t going to stop for a lid.', 'Rolling is no shame. The porter rolled like a dropped cheese and lived to be very old.', 'new / v1', 'wend'],
  crowd: ['There were too many of them at once.', 'Get something at your back, or take somebeast with you. Or go and see who’s hungry.', 'new'],
  family: ['You swung at him in front of his family. They had mud.', 'Keep in close to him. They won’t throw at their own.', 'new'], // Brackwater's (captains/brackwater.js)
  reach: ['It had the longer reach.', 'Get in close, where the long end’s no use.', 'new'],
  projectiles: ['It never had to come near you.', 'A lid stops an arrow. So does going round the other side of a tree.', 'new'],
  window: ['It was only down for a moment, and you were somewhere else.', 'Let it come down first. Then hit it.', 'new'],
  sidestep: ['It came straight at you.', 'When it comes straight, go round it.', 'new'],
  armor: ['You might as well have been knocking on a door.', 'Get round behind it, or swing heavy.', 'new'],
  water: ['The water had hold of your feet.', 'Fight from the boards, or make it come to you.', 'new'],
  dark: ['You never saw it.', 'Take a lantern down there.', 'new'],
  above: ['It came from above. Nobeast looks up.', '', 'new'],
  fire: ['You stood where it was burning.', 'If the ground’s red, be somewhere else.', 'new'],
  footing: ['It wasn’t anybeast. It was the edge.', 'Mind your feet. Deep water doesn’t care who you are.', 'new'],
  breath: ['You ran out of breath before it ran out of anything.', 'Leave something over to roll with.', 'new'],
};
const SAME = { // other names for the same thing
  patience: 'windup', timing: 'windup', dodge: 'roll', rolling: 'roll', red: 'roll', unblockable: 'roll', projectile: 'projectiles', arrows: 'projectiles', shots: 'projectiles', ranged: 'projectiles',
  armour: 'armor', heavy: 'armor', crowds: 'crowd', shallows: 'water', height: 'above', stamina: 'breath', birds: 'window', block: 'guard', combo: 'guard', burning: 'fire', flames: 'fire', fall: 'footing', falling: 'footing',
};

/** Blows that fall on her out of the air, and ask for something else as well: by whose they are. What she saw was it coming down. */
const DROPS = { stillwater: 'window', ninefold: 'reach' };

const word = (w) => (Array.isArray(w) ? w[0] : w);
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const ease = (k) => k * k * (3 - 2 * k);
const V3 = THREE.Vector3;

// ---------------------------------------------------------------- shapes: many small ones in one mesh, flat-shaded
/** parts: [geometry, hex, x, y, z, { rx, ry, rz, sx, sy, sz }]. One geometry, a colour to each triangle's corners. */
function merged(parts) {
  const pos = [], col = [], m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new V3(), c = new THREE.Color();
  for (const [geo, hex, x = 0, y = 0, z = 0, o = {}] of parts) {
    const g = geo.index ? geo.toNonIndexed() : geo, p = g.attributes.position;
    m.compose(new V3(x, y, z), q.setFromEuler(e.set(o.rx || 0, o.ry || 0, o.rz || 0)), new V3(o.sx ?? 1, o.sy ?? 1, o.sz ?? 1));
    c.set(hex);
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(m); pos.push(v.x, v.y, v.z); col.push(c.r, c.g, c.b); }
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  out.computeVertexNormals(); // not indexed, so each face keeps its own
  return out;
}
const ball = (r, w = 7, h = 5) => new THREE.SphereGeometry(r, w, h), rod = (a, b, l, n = 5) => new THREE.CylinderGeometry(a, b, l, n), cone = (r, l, n = 6) => new THREE.ConeGeometry(r, l, n);

/** Tamsin's pot on its three legs, and the fire laid under it. */
function potGeometry() {
  const iron = 0x3a3634, dark = 0x24201e, rim = 0x5a5450, p = [], top = 1.95, foot = 0.92;
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * Math.PI * 2 + 0.4, L = Math.hypot(foot, top);
    p.push([rod(0.035, 0.045, L, 4), dark, (Math.cos(a) * foot) / 2, top / 2, (Math.sin(a) * foot) / 2, { rx: -Math.sin(a) * Math.atan2(foot, top), rz: Math.cos(a) * Math.atan2(foot, top) }]);
  }
  p.push([rod(0.022, 0.022, 0.62, 4), dark, 0, top - 0.34, 0]);
  p.push([ball(0.36, 9, 6), iron, 0, 1.04, 0, { sy: 0.86 }]);
  p.push([rod(0.3, 0.33, 0.12, 9), rim, 0, 1.3, 0]);
  p.push([rod(0.31, 0.31, 0.05, 9), 0x8a8a88, 0, 1.385, 0], [ball(0.05, 5, 3), 0x5a5a58, 0, 1.43, 0]); // the lid it came with
  for (const s of [-1, 1]) p.push([rod(0.02, 0.02, 0.34, 4), dark, s * 0.17, 1.5, 0, { rz: s * 0.85 }]);
  for (let k = 0; k < 5; k++) { const a = k * 1.32; p.push([rod(0.055, 0.075, 0.95, 5), k % 2 ? 0x4a3828 : 0x2e2622, Math.cos(a) * 0.16, 0.17 + k * 0.03, Math.sin(a) * 0.16, { rz: Math.PI / 2 - 0.22, ry: -a }]); }
  p.push([rod(0.66, 0.72, 0.06, 9), 0x4e4844, 0, 0.03, 0]); // ash
  return merged(p);
}

/** A patched blanket, over the shoulders and down the back, open at the front where her paws are. */
function blanketGeometry() {
  const p = [], SQUARES = [0x9a4a34, 0xc8a060, 0x5a7a4a, 0x7a5a78, 0xb87840], rows = [[0.14, 0.43], [0.26, 0.27], [0.34, 0.02], [0.41, -0.22]], N = 9;
  const at = (i, k) => { const [r, y] = rows[k], a = Math.PI + (i / N - 0.5) * 4.7; return new V3(Math.sin(a) * r, y + (k === 3 ? Math.sin(i * 2.3) * 0.02 : 0), Math.cos(a) * r * 0.92 - 0.02); };
  for (let k = 0; k < rows.length - 1; k++) for (let i = 0; i < N; i++) {
    const g = new THREE.BufferGeometry().setFromPoints([at(i, k), at(i, k + 1), at(i + 1, k), at(i + 1, k), at(i, k + 1), at(i + 1, k + 1), at(i, k), at(i + 1, k), at(i, k + 1), at(i + 1, k), at(i + 1, k + 1), at(i, k + 1)]); // both sides of it
    p.push([g, SQUARES[(i * 2 + k * 3) % 5]]);
  }
  return merged(p);
}

/** The same one, laid out on the ground: `at(u, v)` is how high the ground is there, u along it from its rolled end, v across. */
const BED = { long: 1.5, wide: 0.92 };
function laidGeometry(at) {
  const p = [], SQUARES = [0x9a4a34, 0xc8a060, 0x5a7a4a, 0x7a5a78, 0xb87840], N = 6, M = 4, v = (i, k) => { const x = (i / N) * BED.long, z = (k / M - 0.5) * BED.wide; return new V3(x, at(x, z) + 0.045 + noise(i * 1.7, k * 2.3) * 0.035, z + Math.sin(i * 1.9) * 0.02); };
  for (let i = 0; i < N; i++) for (let k = 0; k < M; k++) p.push([new THREE.BufferGeometry().setFromPoints([v(i, k), v(i, k + 1), v(i + 1, k), v(i + 1, k), v(i, k + 1), v(i + 1, k + 1)]), SQUARES[(i * 2 + k * 3) % 5]]);
  p.push([rod(0.11, 0.11, BED.wide * 0.94, 7), SQUARES[1], 0, at(0, 0) + 0.13, 0, { rx: Math.PI / 2 }], [rod(0.115, 0.115, 0.1, 7), SQUARES[0], 0, at(0, 0) + 0.13, 0.2, { rx: Math.PI / 2 }], [rod(0.115, 0.115, 0.1, 7), SQUARES[0], 0, at(0, 0) + 0.13, -0.2, { rx: Math.PI / 2 }]);
  return merged(p);
}

/** Somebeast sitting, paws to the fire: which kind of beast, by its people, in the people's colours (design, "The peoples"). */
const SITTER = {
  'people/hedge': ['vole', { cloth: 0x4f8a3a, smock: 0x5a9a42 }], 'people/sleepers': ['dormouse', { cloth: 0xc8862a, smock: 0xd8983a }],
  'people/carr': ['vole', { fur: 0x5e4432, cloth: 0x3a68a8, smock: 0x4478bc }], 'people/delvers': ['mole', { cloth: 0xa83c28, smock: 0xb84830 }], 'people/hares': ['hare', {}],
};
const SIT = { speed: 0, run: 0, air: false, rope: null, act: { a: 'sit' } };

// ================================================================================================================
export default function make(X) {
  const { G, P, body, ui, lib, scene } = X, s = body.s;
  const vc = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  const flag = (k, v) => body.flag(`hearths/${k}`, v);
  const cap = (t) => t.replace(/^./, (c) => c.toUpperCase());
  let t = 0; // our own clock: fires burn while a menu is open

  // ---------------------------------------------------------------- where they are, as the facts say
  const places = [];
  for (const [k, alts] of G.w.facts) { const [who, p] = k.split('\u0000'); if (p === 'hearth' && alts.some((v) => v.node === YES)) places.push(who); }
  if (!places.includes(HOME)) places.push(HOME); // the hall's own fire has been there since the first slice
  const lit = (place) => place === HOME || G.one(place, 'kindled') === YES;
  /** A room below ground nobody has put a hearth in yet: at the end of its long way, with the wall behind it. */
  function endOf(place) {
    const a = X.anchorOf(place), eye = a.clone().setY(a.y + 0.9), out = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([x, z]) => ({ x, z, d: X.clearTo(eye, new V3(a.x + x * 14, eye.y, a.z + z * 14)) }));
    const [p, q] = out[0].d + out[1].d > out[2].d + out[3].d ? [out[0], out[1]] : [out[2], out[3]], w = p.d > q.d ? p : q, k = w.d - 2.3;
    const y = ground(a.x + w.x * k, a.y, a.z + w.z * k); return y === null ? null : { pos: new V3(a.x + w.x * k, y, a.z + w.z * k), face: Math.atan2(-w.x, -w.z) };
  }
  /** Room to sit all round it: where it's put, or the nearest place with nothing grown too close. */
  function clear(pos) {
    const eye = new V3(), to = new V3(); let best = pos, most = 0;
    for (const r of [0, 1.2, 2.4, 3.6]) for (let n = 0; n < (r ? 8 : 1); n++) {
      const x = pos.x + Math.sin(n * Math.PI / 4) * r, z = pos.z + Math.cos(n * Math.PI / 4) * r, y = ground(x, pos.y, z); if (y === null || Math.abs(y - pos.y) > 0.7) continue;
      let open = 3.2; eye.set(x, y + 0.8, z);
      for (let k = 0; k < 8 && open > most; k++) open = Math.min(open, X.clearTo(eye, to.set(x + Math.sin(k * Math.PI / 4) * 3.2, y + 0.8, z + Math.cos(k * Math.PI / 4) * 3.2)));
      if (open > most + 0.05) { most = open; best = new V3(x, y, z); if (open >= 3.1) return best; }
    }
    return best;
  }
  /** Whose place it is, if it isn't said outright: the folk who are there (the Delvers, in the Delvings). */
  function kin(place) { for (const [k, v] of G.w.facts) if (k.startsWith('folk/') && k.endsWith('\u0000at') && v.some((x) => x.node === place)) return G.one(k.slice(0, -3), 'kin'); return null; }
  const hearths = new Map(), below = (place) => X.world.places[place]?.level === 'level/below';
  const ground = (x, y, z) => { const f = X.floorBelow(x, y + 1.5, z, 4); return f ? f.point.y : null; };

  // What she looks at over the fire, so that resting in each place is somewhere: the camera sits on the other side.
  const toward = (v) => () => [v.x, v.z];
  const LOOK = {
    'place/fields': () => [lib.landmarks.figure.x, lib.landmarks.figure.z], 'place/lammas': toward(lib.tower), 'place/barrows': toward(lib.tower),
    'place/hillfoot': () => [lib.landmarks.granary.x, lib.landmarks.granary.z], 'place/carr': () => [lib.landmarks.pollard.x, lib.landmarks.pollard.z],
  };

  const stone = new Builder(), solid = new Builder(), tmp = new V3();
  const potGeo = potGeometry(), potMat = X.seeThrough(vc.clone()), fireMat = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }), coalGeo = rod(0.42, 0.5, 0.05, 8), coalMat = new THREE.MeshBasicMaterial({ color: 0xff5a18, fog: false });
  // three tongues, each yellow at the root and red at the tip, so they read against each other and not as one shape
  const fireGeo = [[0.21, 0.66], [0.17, 0.86], [0.16, 0.56]].map(([r, h]) => {
    const g = new THREE.ConeGeometry(r, h, 5, 3).toNonIndexed(), p = g.attributes.position, col = [], c = new THREE.Color(), HEAT = [0xffe27a, 0xffa42a, 0xf0581a, 0xc82408];
    for (let i = 0; i < p.count; i++) { c.setHex(HEAT[Math.round((p.getY(i) / h + 0.5) * 3)]); col.push(c.r, c.g, c.b); }
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.translate(0, h / 2, 0); return g;
  });
  const TONGUE = [[-0.24, -0.1], [0.08, 0.26], [0.23, -0.15]];
  const haloMat = (() => { // the halo a lamp has in fog: it's what she sees first
    const c = document.createElement('canvas'); c.width = c.height = 32; const g = c.getContext('2d'), r = g.createRadialGradient(16, 16, 1, 16, 16, 16);
    r.addColorStop(0, 'rgba(255,190,110,.9)'); r.addColorStop(0.25, 'rgba(255,140,60,.42)'); r.addColorStop(0.6, 'rgba(255,110,40,.1)'); r.addColorStop(0.95, 'rgba(255,100,30,0)'); g.fillStyle = r; g.fillRect(0, 0, 32, 32);
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
    return new THREE.SpriteMaterial({ map: tex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  })();

  for (const place of places) {
    const home = place === HOME, spot = home ? { pos: new V3(lib.hearth.x, 0, lib.hearth.z), face: Math.PI } : (() => { const at = X.spot(`hearth/${place.split('/')[1]}`, place); return (at.guess && below(place) && endOf(place)) || { ...at }; })();
    if (!home && !below(place)) spot.pos = clear(spot.pos);
    const wet = home ? null : lib.waterAt(spot.pos.x, spot.pos.z), h = { place, pos: spot.pos.clone(), home, face: spot.face, people: G.one(place, 'homeOf') || kin(place), name: HEARTH[place]?.name || `The hearth at ${X.placeName(place)}` };
    if (!home) {
      if (wet !== null && wet + 0.1 > h.pos.y) { h.boards = h.pos.y; h.pos.y = wet + 0.14; } // dry-shod: it's built up on boards
      h.g = new THREE.Group(); h.g.position.copy(h.pos); scene.add(h.g);
      h.g.add(new THREE.Mesh(potGeo, potMat)); // (it thins when it's between the lens and her: by a fire, the lens stands behind it)
      h.fire = new THREE.Group(); h.g.add(h.fire);
      h.flames = fireGeo.map((g, i) => { const m = new THREE.Mesh(g, fireMat); m.position.set(TONGUE[i][0], 0.1, TONGUE[i][1]); h.fire.add(m); return m; });
      const coals = new THREE.Mesh(coalGeo, coalMat); coals.position.y = 0.09; h.fire.add(coals);
      h.halo = new THREE.Sprite(haloMat.clone()); h.halo.position.y = 0.75; h.fire.add(h.halo);
      const lamps = lib.roomLamps?.[h.place]; if (lamps) lib.lampLit(lamps, 0.45, () => dress(h, { ...X.mats, stone: X.mats.warm }), stone); else dress(h); // (below ground it's lit by the room's own lamps, as the walls are: by the world's light it stood black across the room, 12-26)
    }
    hearths.set(place, h);
  }

  /** The stones round it, and what whoever sits there has put up against the wind. */
  function dress(h, M = X.mats) {
    const { x, y, z } = h.pos, B = stone, at = h.pos;
    const PALE = { 'place/barrows': 0xd8d2ba, 'place/fields': 0xd8d2ba, 'place/delvings': 0xa8553a, 'place/springhead': 0x9aa8a0, 'place/carr': 0x7d8a86 }[h.place] || 0x9a988a;
    for (let k = 0; k < 9; k++) {
      const a = (k / 9) * Math.PI * 2 + 0.2, n = noise(x + k * 3.1, z - k * 1.7), r = 0.98 + n * 0.1;
      B.box(M.stone, x + Math.cos(a) * r, y - 0.12, z + Math.sin(a) * r, 0.42 + n * 0.16, 0.36 + n * 0.14, 0.34, tint(PALE, n, 0.16), { ry: -a + Math.PI / 2 + (n - 0.5) * 0.5, solid: false, tex: 1.1 });
    }
    // felt as one drum, so nothing on it catches her
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2, b = ((k + 1) / 8) * Math.PI * 2, r = 1.05, p = (th, yy) => new V3(x + Math.cos(th) * r, yy, z + Math.sin(th) * r);
      solid.feel(p(a, y - 0.3), p(a, y + 1.4), p(b, y + 1.4), p(b, y - 0.3));
    }
    const L = LOOK[h.place]?.(), base = L ? Math.atan2(L[0] - x, L[1] - z) : h.face + Math.PI; // a hearth's face is its open side: she's looked at from there
    h.look = place(h, base);
    // things set down at the back of the fire, on the side the view is, low enough to see over
    tmp.set(x + Math.sin(h.look) * 3, y + 0.7, z + Math.cos(h.look) * 3); const room = X.clearTo(at.clone().setY(y + 0.7), tmp), pull = clamp((room - 0.35) / 2.3, 0.4, 1);
    const f = h.look, put = (side, back, mat, w, hh, d, hex, o = {}) => {
      if (back > 1) back = Math.max(1.35, back * pull);
      const px = at.x + Math.sin(f) * back + Math.cos(f) * side, pz = at.z + Math.cos(f) * back - Math.sin(f) * side, gy = ground(px, at.y, pz);
      if (gy === null || Math.abs(gy - at.y) > 1.2) return;
      B.box(mat, px, gy - 0.1 + (o.up || 0), pz, w, hh, d, C(hex), { ry: f + (o.ry || 0), solid: false, tex: o.tex || 1.2 }); if (o.felt) solid.feelBox(px, gy - 0.1 + (o.up || 0), pz, w, hh, d, f);
    };
    const hurdle = (hex) => { // a woven hazel hurdle, in five posts
      for (let k = -2; k <= 2; k++) put(k * 0.62, 2.05 - k * k * 0.09, M.wood, 0.1, 1.05, 0.1, 0x6a5034);
      for (let k = -2; k < 2; k++) for (let j = 0; j < 4; j++) put(k * 0.62 + 0.31, 2.02 - (k + 0.5) ** 2 * 0.09 + (j % 2 ? 0.05 : -0.05), M.wood, 0.7, 0.13, 0.07, j % 2 ? hex : 0x8a6a44, { up: 0.18 + j * 0.2, ry: (k + 0.5) * 0.14 });
    };
    if (h.place === 'place/lammas') { hurdle(0x9a7a4a); put(-1.9, 1.7, M.grass, 0.7, 0.55, 0.6, 0xd0b060, { ry: 0.4 }); }
    if (h.place === 'place/coppice') { hurdle(0x7a6a3e); for (let k = 0; k < 4; k++) put(1.9 + (k % 2) * 0.2, 1.5 + k * 0.13, M.wood, 0.12, 0.13 + (k > 1 ? 0.13 : 0), 1.5, 0x7e6242, { ry: 1.4, up: k > 1 ? 0.12 : 0 }); }
    if (h.place === 'place/hillfoot') for (let k = -2; k <= 2; k++) { put(k * 0.72, 2.0 - k * k * 0.1, M.stone, 0.76, 0.55 + noise(k, 3) * 0.25, 0.42, 0x8e8a78, { ry: k * 0.14 }); }
    if (h.boards !== undefined) { // a staging of split logs, with legs
      for (let k = -5; k <= 5; k++) { const bx = x + Math.sin(h.look) * k * 0.5, bz = z + Math.cos(h.look) * k * 0.5; B.box(M.wood, bx, y - 0.14, bz, 5.2 - (k % 2) * 0.15, 0.13, 0.47, C(k % 2 ? 0x8a7454 : 0x78643f), { ry: h.look, solid: false, tex: 1.6 }); }
      for (const i of [-1, 1]) for (const j of [-1, 1]) { const u = i * 2.3, v = j * 2.3; B.box(M.wood, x + Math.cos(h.look) * u + Math.sin(h.look) * v, h.boards - 0.5, z - Math.sin(h.look) * u + Math.cos(h.look) * v, 0.22, y - h.boards + 0.8, 0.22, C(0x5c4a30), { ry: h.look, solid: false }); }
      const e = (u, v, yy) => new V3(x + Math.cos(h.look) * u + Math.sin(h.look) * v, yy, z - Math.sin(h.look) * u + Math.cos(h.look) * v), q = [[-2.6, -2.7], [2.6, -2.7], [2.6, 2.7], [-2.6, 2.7]];
      solid.feel(e(...q[0], y), e(...q[3], y), e(...q[2], y), e(...q[1], y));
      for (let k = 0; k < 4; k++) { // a slope at each side, so she can walk up out of the water
        const [a, b] = [q[k], q[(k + 1) % 4]], out = 1.35; solid.feel(e(a[0], a[1], y), e(b[0], b[1], y), e(b[0] * out, b[1] * out, h.boards - 0.15), e(a[0] * out, a[1] * out, h.boards - 0.15));
      }
    }
    if (h.place === 'place/carr') {
      for (let k = -4; k <= 4; k++) put(k * 0.4, 2.35 + noise(k, 1) * 0.2, M.leaf, 0.2, 1.0 + noise(1, k) * 0.5, 0.2, k % 2 ? 0xb0a058 : 0x8a9048, { ry: k });
    }
    if (h.place === 'place/barrows') { put(-1.0, 2.1, M.stone, 0.7, 1.25, 0.45, 0xded8c4, { ry: 0.2 }); put(0.1, 2.3, M.stone, 0.8, 0.9, 0.5, 0xcfc9b2, { ry: -0.1 }); put(1.1, 2.0, M.stone, 0.6, 1.5, 0.45, 0xe2dcc8, { ry: -0.3 }); }
    if (h.place === 'place/fields') for (const o of [-1.6, 1.6]) put(o, 1.5, M.grass, 1.1, 0.24, 0.8, 0xb8b070, { ry: o }); // two forms pressed in the grass
    if (h.place === 'place/delvings') { // the forge: a brick hood, and dented pot helms lying by it (detail/potheap). All of it's felt: in a talk by it the lens stood in the brick, 12-26
      for (const o of [-1, 1]) put(o * 1.25, 1.2, M.stone, 0.5, 1.5, 1.5, 0xa04a30, { tex: 0.9, felt: true });
      put(0, 1.75, M.stone, 2.1, 1.5, 0.45, 0x8a3e28, { tex: 0.9, felt: true }); put(0, 1.2, M.stone, 3.0, 0.42, 1.6, 0xb05a3a, { up: 1.5, tex: 0.9, felt: true }); put(0, 1.4, M.stone, 1.5, 0.75, 1.1, 0x8a3e28, { up: 1.9, tex: 0.9, felt: true });
      const helm = new THREE.Mesh(merged(Array.from({ length: 7 }, (_, k) => [new THREE.SphereGeometry(0.25, 7, 4, 0, Math.PI * 2, 0, Math.PI / 2), k % 3 ? 0xb89a4a : 0x8a8a88, Math.cos(k * 2.1) * 0.34 * (k > 4 ? 0.4 : 1), (k > 4 ? 0.26 : 0.03) + noise(k, 1) * 0.05, Math.sin(k * 2.1) * 0.34 * (k > 4 ? 0.4 : 1), { rx: noise(k, 2) * 1.6 - 0.8, rz: noise(k, 5) * 1.6 - 0.8 }])), vc);
      const px = at.x + Math.sin(f) * 0.9 - Math.cos(f) * 2.15, pz = at.z + Math.cos(f) * 0.9 + Math.sin(f) * 2.15; helm.position.set(px, ground(px, at.y, pz) ?? at.y, pz); scene.add(helm);
    }
    if (h.place === 'place/springhead') for (const [o, b] of [[-1.7, 1.3], [1.8, 1.1], [0.5, 2.1]]) put(o, b, M.stone, 0.7, 0.4 + noise(o, b) * 0.4, 0.55, 0x9aa8a0, { ry: o });
  }

  /** Which way the camera looks across this fire, where she sits and where a guest does: the first way with room for it. */
  function place(h, base) {
    const eye = new V3(), y = h.pos.y, x = h.pos.x, z = h.pos.z; let best = base, most = -1e9;
    for (const o of [0, 0.35, -0.35, 0.7, -0.7, 1.1, -1.1, 1.6, -1.6, 2.3, -2.3, Math.PI]) {
      const f = base + o, sx = Math.cos(f) * 1.72, sz = -Math.sin(f) * 1.72; let fit = -Math.abs(o) * 0.25;
      for (const k of [1, -1]) { const gy = ground(x + sx * k, y, z + sz * k); if (gy === null || Math.abs(gy - (h.boards ?? y)) > 0.6) fit -= 4; } // somewhere to sit
      for (const d of [5.2, 4.4, 3.6, 2.8]) {
        eye.set(x - Math.sin(f) * d + Math.cos(f) * 0.5, y + 1.6, z - Math.cos(f) * d - Math.sin(f) * 0.5); let see = d * 0.3;
        if (X.clearTo(tmp.set(x, y + 1.5, z), eye) < d) see -= 5;
        for (const k of [1, -1]) if (X.solidBetween(eye, tmp.set(x + sx * k, y + 0.7, z + sz * k))) see -= k > 0 ? 3 : 1.2;
        if (fit + see > most) { most = fit + see; best = f; h.far = d; }
      }
      if (most > 1.4) break; // room enough: no need to look further round
    }
    return best;
  }
  const HALLBED = { x: lib.hearth.x - 0.55, z: lib.hearth.z - 1.62, face: -Math.PI / 2 }; // in the hall, along the front of the fire
  const seatOf = (h, side = 1) => {
    if (h.home) return new V3(lib.hearth.x - 1.0, 0, lib.hearth.z - 1.4); // the one place
    const v = new V3(h.pos.x + Math.cos(h.look) * 1.72 * side, h.pos.y, h.pos.z - Math.sin(h.look) * 1.72 * side);
    v.y = ground(v.x, h.pos.y, v.z) ?? h.pos.y; return v;
  };
  for (const m of stone.meshes()) scene.add(m);
  if (solid.solid.length) X.ground.push({ bvh: solid.bvh() });

  const chimneys = []; // { x, y, z } of each fire that's smoking. sky.js draws it, with all the rest of the smoke

  // sparks: a few points, over whichever fire is nearest, or over the satchel lying in the grass
  const SPARKS = 18, sparkPos = new Float32Array(SPARKS * 3), sparkGeo = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(sparkPos, 3));
  const sparks = new THREE.Points(sparkGeo, new THREE.PointsMaterial({ color: 0xffb050, size: 2, sizeAttenuation: false, fog: false, transparent: true })); sparks.frustumCulled = false; sparks.visible = false; scene.add(sparks);
  const light = new THREE.PointLight(0xffa04a, 0, 17, 1); scene.add(light); // one light, at the fire she's nearest
  let near = null, flare = 0;

  // ---------------------------------------------------------------- the satchel in the grass, and what grows
  const bag = new THREE.Group(); bag.visible = false; scene.add(bag);
  bag.add(new THREE.Mesh(merged([[ball(0.32, 7, 5), 0x7a5a34, 0, 0.22, 0, { sy: 0.85 }], [rod(0.13, 0.17, 0.14, 6), 0x5a4028, 0, 0.5, 0], [rod(0.16, 0.16, 0.04, 6), 0xc8a04a, 0, 0.46, 0], [ball(0.07, 5, 4), 0xa9682c, 0.34, 0.07, 0.12], [ball(0.07, 5, 4), 0x8a5a2a, 0.4, 0.07, -0.06], [ball(0.06, 5, 4), 0xa9682c, 0.27, 0.06, 0.3]]), vc));
  const bagHalo = new THREE.Sprite(haloMat.clone()); bagHalo.material.color.set(0xecd17c); bagHalo.scale.setScalar(1.5); bagHalo.position.y = 0.45; bag.add(bagHalo);
  const growing = new THREE.Group(); scene.add(growing);
  const LEAF = { 'season/spring': 0x9ab84a, 'season/summer': 0x6f8a3a, 'season/autumn': 0xc8862a, 'season/winter': 0x7a6a50 };
  const leafMat = new THREE.MeshLambertMaterial({ flatShading: true });
  const SPILT = merged([[ball(0.46, 9, 4), 0x4a3826, 0, -0.03, 0, { sy: 0.3 }], [ball(0.2, 6, 3), 0x5a4630, 0.42, -0.02, 0.2, { sy: 0.32 }], [ball(0.14, 5, 3), 0x43321f, -0.44, -0.02, 0.24, { sy: 0.35 }], [ball(0.09, 5, 3), 0x5a4630, 0.1, 0, -0.52, { sy: 0.5 }]]);
  const GROWN = {
    acorn: [merged([[ball(0.16, 7, 3), 0x5a4630, 0, 0, 0, { sy: 0.35 }], [ball(0.05, 5, 4), 0xa9682c, 0.02, 0.05, 0.04]]), null],
    sprout: [merged([[rod(0.02, 0.03, 0.34, 4), 0x8aa040, 0, 0.17, 0, { rz: 0.06 }], [ball(0.16, 7, 3), 0x5a4630, 0, 0, 0, { sy: 0.35 }]]), merged([[ball(0.11, 5, 3), 0xffffff, 0.09, 0.34, 0, { sy: 0.3, rz: 0.4 }], [ball(0.11, 5, 3), 0xffffff, -0.1, 0.37, 0.02, { sy: 0.3, rz: -0.4 }]])],
    sapling: [merged([[rod(0.05, 0.08, 1.35, 5), 0x6a5038, 0, 0.67, 0], [rod(0.025, 0.035, 0.5, 4), 0x6a5038, 0.14, 1.1, 0.03, { rz: -0.7 }]]), merged([[new THREE.IcosahedronGeometry(0.5, 0), 0xffffff, 0, 1.55, 0, { sy: 0.9 }], [new THREE.IcosahedronGeometry(0.3, 0), 0xffffff, 0.32, 1.28, 0.08], [new THREE.IcosahedronGeometry(0.26, 0), 0xffffff, -0.28, 1.2, -0.1]])],
  };
  const acorns = () => { const out = []; for (const k of G.w.facts.keys()) if (k.startsWith('acorn/') && k.endsWith('\u0000state')) out.push(k.slice(0, -6)); return out; };
  let grown = [], planted = ''; // { id, state, pos, mine }; and what the last drawing of them was of
  function plant() {
    const kept = flag('acorns') || {}, season = G.one(SKY, 'season'), ids = acorns(), now = season + ids.map((id) => id + G.one(id, 'state') + !!kept[id]).join();
    if (now === planted) return; planted = now;
    growing.clear(); grown = [];
    leafMat.color.set(LEAF[season] || LEAF['season/summer']);
    for (const id of ids) {
      const state = G.one(id, 'state'), where = G.one(id, 'at'), pos = kept[id] ? new V3(...kept[id]) : X.spot(id, where).pos, [wood, leaves] = GROWN[state] || GROWN.acorn;
      const under = X.floorBelow(pos.x, pos.y + 1, pos.z, 14); if (under && Math.abs(under.point.y - pos.y) > 0.25) pos.y = under.point.y; // (what it was dropped on may have been built again since)
      const g = new THREE.Group(); g.position.copy(pos); g.add(new THREE.Mesh(wood, vc)); if (state !== 'acorn' && pos.y - lib.height(pos.x, pos.z) > 0.4) g.add(new THREE.Mesh(SPILT, vc)); // on boards it's come up out of a spill of earth
      if (leaves && !(season === 'season/winter' && state === 'sapling')) g.add(new THREE.Mesh(leaves, leafMat));
      growing.add(g); grown.push({ id, state, pos, mine: !!kept[id] });
    }
  }
  function showBag() { const b = flag('satchel'); if (b) { const f = X.floorBelow(b.x, b.y + 1, b.z, 14); if (f && Math.abs(b.y - f.point.y) > 0.25) b.y = f.point.y; } bag.visible = !!b; if (b) bag.position.set(b.x, b.y, b.z); } // (down on to whatever's there now, if what she fell on has been built again since, or up on to it)

  // ---------------------------------------------------------------- time: things that happen a while from now, and the dark
  const later = []; let dark = 0, darkTo = 0, darkRate = 0, ourDark = false;
  const after = (secs, fn) => later.push({ at: secs, fn });
  const fade = (to, secs) => { ourDark = true; darkTo = to; darkRate = 1 / Math.max(0.01, secs); };
  function clock(dt) {
    for (let i = 0; i < later.length; i++) later[i].at -= dt;
    for (let i = 0; i < later.length;) if (later[i].at <= 0) { const { fn } = later.splice(i, 1)[0]; fn(); i = 0; } else i++;
    if (ourDark) { dark += clamp(darkTo - dark, -dt * darkRate, dt * darkRate); X.fade = dark; if (dark === 0 && darkTo === 0) ourDark = false; }
  }

  // ---------------------------------------------------------------- the weeks, and what a new season brings
  const TURN = { autumn: 'turnWinter', winter: 'turnSpring', spring: 'turnSummer', summer: 'turnAutumn' };
  const NEXT = { autumn: 'winter', winter: 'spring', spring: 'summer', summer: 'autumn' };
  const season = () => G.one(SKY, 'state') || 'autumn', weekOf = () => (s.weeks % WEEKS) + 1, left = () => WEEKS - (s.weeks % WEEKS);
  const fire = (machine, transition, params = {}) => G.fire({ machine, transition, params }).fired;
  const text = (id) => (G.one(id, 'text') || '').replace(/'/g, '’');
  /** n weeks go by. Returns what a new season changed, in lines; none if it's the same season. */
  function pass(n) {
    const out = [];
    for (; n > 0; n--) if (++s.weeks % WEEKS === 0) out.splice(0, out.length, ...turn());
    body.save();
    return out;
  }
  function turn() {
    const was = season(), now = NEXT[was], out = [], tell = (k) => { if (flag(k)) return; flag(k, 1); out.push(word(WORDS[k])); }; // the first year of it. After that it's only the season's name
    if (!fire(SKY, TURN[was])) return out;
    if (now === 'winter' && G.at('folk/sleepers')) tell('sleepersIn');
    const up = (s) => G.w.values(`season/${s}`, 'wakes').some((v) => v.node === 'folk/sleepers'); if (up(now) && !up(was)) tell('sleepersUp');
    const mine = flag('acorns') || {};
    if (now === 'spring') for (const id of acorns()) if (G.one(id, 'state') === 'acorn' && fire(id, 'sprout')) out.push(word((mine[id] ? WORDS.sprout : WORDS.otherSprout)(X.placeName(G.one(id, 'at')))));
    if (now === 'summer') for (const id of acorns()) if (G.one(id, 'state') === 'sprout' && fire(id, 'leaf') && flag(`said/${id}/sprout`)) out.push(word(WORDS.sapling(X.placeName(G.one(id, 'at')))));
    if (!out[0]?.toLowerCase().includes(now)) out.unshift(`${cap(now)}.`);
    return out.slice(0, 3);
  }

  // ---------------------------------------------------------------- how she fell, said by the fire
  const falls = () => { let n = 0; while (G.one(`event/fall${n + 1}`, 'kind')) n++; return n; };
  /** The last fall, if it hasn't been gone over yet, in lines: the crews' throwings-out count, since they lacked something too. */
  function lack() {
    const n = falls(), told = flag('told') || 0; if (n <= told) return [];
    flag('told', n);
    const id = (G.one(`event/fall${n}`, 'lacked') || '').replace('demand/', ''), how = flag('how'), key = how?.[0] === `event/fall${n}` ? how[1] : SAME[id] || id, L = LACK[key]; if (!L) return [];
    const times = flag(`lack/${key}`, (flag(`lack/${key}`) || 0) + 1);
    const more = key === 'dark' && G.holds('tool/lantern') ? '' : L[1]; // she has one: it was only dark
    return times === 1 ? [L[0]] : times === 2 && !(L[3] === 'wend' && G.at() === HOME && G.at('npc/wend') === HOME) ? [more] : [];
  }

  // ---------------------------------------------------------------- what she knows how to cook
  /** The recipes she knows that better a dish: which are its (recipe/* `betters`), and which she holds (know/*, `of`). */
  function known(food) {
    const out = [];
    for (const [k, v] of G.w.facts) if (k.startsWith('know/') && k.endsWith('\u0000of') && v[0]?.node?.startsWith('recipe/') && G.one(k.slice(0, -3), 'holder') === PAGE) {
      const id = v[0].node; if (!out.includes(id) && G.w.values(id, 'betters').some((x) => x.node === food)) out.push(id);
    }
    return out;
  }
  const level = (food) => Math.min(2, known(food).length), rung = () => G.one('mercy/bell', 'rung') === YES, price = () => (rung() ? 0 : PRICE[G.one('fire/burning', 'state')] || 30); // nobeast pays for supper once she has rung
  /** What the pot calls it: the way they have it at this fire, or the season's, or the last she learnt. */
  function dish(d, h) {
    const ways = known(d.food), id = ways.find((r) => h?.people && G.one(r, 'heldBy') === h.people) || ways.find((r) => G.one(r, 'season') === G.one(SKY, 'season')) || ways[ways.length - 1], quote = (x) => (x || '').replace(/'/g, '’');
    const name = quote(id ? G.one(id, 'name') : (G.one(d.food, 'name') || d.food.split('/')[1]).replace(/ from Tamsin's pot$/, ''));
    return { name: cap(name), like: id ? quote(text(id)) || RECIPES[id] || '' : word(d.plain), best: ways.length > 1 };
  }

  // ---------------------------------------------------------------- sitting by one: the fire's side of the menu
  // walk: she goes to her place by the fire. sit: the world holds still, and the camera has come round to the other side.
  let sat = null; // the sitting that combat.js has been told of
  let sit = null; // { h, phase: walk sit wake, t, seat, eye, look: where the camera's going, eye0, look0: where it was }
  const eyeV = new V3(), lookV = new V3(), step = new V3(), NEAR = X.camera.near;
  /** Where the camera sits. With a menu up, the fire is put in the part of the screen the menu leaves (ui.js: the right
   *  of a wide one, the foot of a tall one). At home she sits on the menu's side of it, so on a small screen, where the
   *  menu's the greater part of it, further over. */
  function shot(h, menu = false) {
    const wide = X.camera.aspect > 1.1, aside = menu && wide ? (h.home ? 2.6 + 14 * Math.max(0, 500 / innerWidth - 0.475) : 1.75) : wide ? 0 : h.home ? 0.7 : -0.8, low = menu && !wide ? 1.3 : 0, f = h.home ? 0 : h.look, d = h.far;
    const s = h.home ? { eye: new V3(lib.hearth.x + 0.5, 1.35, lib.hearth.z - 4.5), look: new V3(lib.hearth.x - 0.35, 0.85, lib.hearth.z - 0.9) }
      : { eye: new V3(h.pos.x - Math.sin(f) * d + Math.cos(f) * 0.5, h.pos.y + (d < 4 ? 1.35 : 1.6), h.pos.z - Math.cos(f) * d - Math.sin(f) * 0.5), look: new V3(h.pos.x + Math.sin(f) * 1.2, h.pos.y + 0.95, h.pos.z + Math.cos(f) * 1.2) };
    const k = s.eye.distanceTo(s.look) / 4.6; s.look.x -= Math.cos(f) * aside * k; s.look.z += Math.sin(f) * aside * k; s.look.y -= low * k;
    // how much of what's nearest can be left out: short of where the ground comes into the foot of the picture
    const half = THREE.MathUtils.degToRad(X.camera.fov) / 2, down = Math.atan2(s.eye.y - s.look.y, Math.hypot(s.eye.x - s.look.x, s.eye.z - s.look.z)), foot = (s.eye.y - h.pos.y - 0.25) * Math.cos(half) / Math.sin(Math.max(0.05, down + half));
    s.near = h.home || below(h.place) ? NEAR : Math.max(NEAR, Math.min(d * 0.42, foot * 0.9));
    return s;
  }
  const tall = () => X.camera.aspect <= 1.1;
  /** On a tall screen, once the menu has gone: from as far off as it takes to have whoever is across the fire in the picture too. */
  function wideShot(h) {
    const s = shot(h); if (h.home) return s;
    const fire = new V3(h.pos.x, h.pos.y + 0.9, h.pos.z), eye = new V3(), up = new V3(0, 0.7, 0), sitters = [seatOf(h).add(up), seatOf(h, -1).add(up)];
    const D = clamp(2.35 / (Math.tan(THREE.MathUtils.degToRad(X.camera.fov) / 2) * X.camera.aspect), h.far, 10);
    // the furthest off, and then the squarest on, from where nothing stands before any of them (nearer than this, in the
    // Delvers' forge, she'd be out of the picture herself, and it's better as it was)
    for (const k of [1, 0.88, 0.76]) for (const a of [0, 0.2, -0.2, 0.4, -0.4, 0.6, -0.6]) {
      if (D * k < h.far) return s;
      eye.set(h.pos.x - Math.sin(h.look + a) * D * k, h.pos.y + 0.9 + 1.4 * k, h.pos.z - Math.cos(h.look + a) * D * k);
      const g = X.floorBelow(eye.x, eye.y + 3, eye.z, 12); if (g && eye.y < g.point.y + 0.9) eye.y = g.point.y + 0.9;
      if (![...sitters, tmp.lerpVectors(fire, eye, 2.2 / fire.distanceTo(eye))].some((v) => X.solidBetween(v, eye))) return { eye, look: fire, near: s.near };
    }
    return s;
  }
  /** The camera goes on from where it is to another place to look from; at once, if it's dark. */
  function aim(to) { if (sit.phase === 'walk') lookV.copy(X.camera.getWorldDirection(new V3())).multiplyScalar(5).add(X.camera.position); sit.eye0 = X.camera.position.clone(); sit.look0 = lookV.clone(); sit.near0 = X.camera.near; sit.arc = null; Object.assign(sit, to); sit.t = dark > 0.9 ? 9 : 0; }
  const facing = (h, from) => (h.home ? 1.15 : Math.atan2(h.pos.x - from.x, h.pos.z - from.z)); // in the hall, side on to it
  function sitDown(h) { // always the same place, on the side the menu isn't: she goes round to it
    const seat = seatOf(h), to = seat.clone().sub(h.pos), at = P.pos.clone().sub(h.pos), a0 = Math.atan2(at.x, at.z), a1 = Math.atan2(to.x, to.z);
    sit = { h, phase: 'walk', t: 0, seat, from: P.pos.clone(), a0, turn: Math.atan2(Math.sin(a1 - a0), Math.cos(a1 - a0)), r0: Math.hypot(at.x, at.z), r1: Math.hypot(to.x, to.z), ...shot(h, true) };
    sit.secs = 0.25 + 0.13 * (h.home ? P.pos.distanceTo(seat) : Math.abs(sit.turn) * 1.7);
    aim({}); X.view = glide; X.hushed = true; // the lens sets out as she does (with nothing to see till she was down, she thought her press had gone astray), and nobeast's to be spoken to on the way
    if (!h.home) { const e = sit.eye0.clone().sub(h.pos), o = sit.eye.clone().sub(h.pos), b0 = Math.atan2(e.x, e.z), da = Math.atan2(o.x, o.z) - b0; sit.arc = { b0, da: Math.atan2(Math.sin(da), Math.cos(da)), r0: Math.hypot(e.x, e.z), r1: Math.hypot(o.x, o.z) }; }
    ui.toast('', 0); ui.notice('');
  }
  /** Where the lens has got to, on its way round to the far side of the fire. */
  function lens(cam) {
    const c = sit.arc, k = ease(clamp(sit.t / (c ? 1.3 + 0.35 * Math.abs(c.da) : 1.5)));
    eyeV.lerpVectors(sit.eye0, sit.eye, k); lookV.lerpVectors(sit.look0, sit.look, k);
    if (c) { const a = c.b0 + c.da * k, q = c.r0 + (c.r1 - c.r0) * k; eyeV.x = sit.h.pos.x + Math.sin(a) * q; eyeV.z = sit.h.pos.z + Math.cos(a) * q; lookV.lerp(tmp.copy(sit.h.pos).setY(sit.h.pos.y + 0.8), Math.sin(k * Math.PI) * 0.8); } // (round the fire and not over it, and it's the fire that's looked at)
    eyeV.x += Math.sin(t * 0.23) * 0.06 * k; eyeV.y += Math.sin(t * 0.31) * 0.03 * k;
    cam.position.copy(eyeV); cam.lookAt(lookV);
    const n0 = sit.near0 ?? NEAR; clip(n0 + (sit.near - n0) * k);
  }
  const glide = (cam) => { if (sit) lens(cam); else if (X.view === glide) X.view = null; };
  /** Leaves and reeds aren't walls, so nothing kept them out of the way of the picture: whatever's nearer than this isn't drawn. */
  function clip(near) { if (Math.abs(X.camera.near - near) > 0.01 || near === NEAR) { X.camera.near = near; X.camera.updateProjectionMatrix(); } }
  function getUp() {
    if (!sit) return;
    if (sit.phase === 'walk') X.hushed = false;
    clip(NEAR); wrap(false);
    const { eye } = sit, q0 = X.camera.quaternion.clone(), C = X.C; let k = 0;
    // the camera goes on from where it was, round behind her
    C.pos.copy(eye); C.v[0] = C.v[1] = C.v[2] = 0; C.yaw = Math.atan2(eye.x - P.pos.x, eye.z - P.pos.z); C.lookT = 0;
    const mine = X.view = (cam, dt) => { k += dt / 0.7; if (k >= 1) { if (X.view === mine) X.view = null; return; } tmp4.copy(cam.quaternion); cam.quaternion.copy(q0).slerp(tmp4, ease(k)); };
    X.paused = false; X.wade = undefined; sit = sat = null; X.sys.combat?.act?.(null);
    notes.length = 0; noteT = Math.min(noteT, 4.5); // what she was reading comes with her a little way
  }
  const tmp4 = new THREE.Quaternion();

  /** Rested: whole again, and everything she beat gets up. */
  function rest(h, weeks) {
    s.meal = null; s.hearth = h.place;
    const news = pass(weeks);
    body.rest();
    flag(`met/${h.place}`, 1);
    company(h); // they came while it was dark
    X.bus.emit('rest', { place: h.place, weeks });
    return news;
  }
  /** Nothing to choose: the fire, and her beside it, for as long as she likes. A press brings back what there is to do here;
   *  a step gets her up. */
  function bide(...lines) { if (!sit) return; if (sit.phase !== 'bide' && tall()) aim(wideShot(sit.h)); sit.phase = 'bide'; sit.b = 0; tellAll(lines); }

  /** The furthest she can sleep, [till, weeks]: the next season. Or, once Mercy has rung, midsummer, if it's still to come:
   *  the rushes go up to the Library then (moments.js, FEASTS), and she'd have slept past a week that's worth waking for. */
  const MIDSUMMER = 5; // the week of summer
  function far() {
    const w = weekOf(), now = season(); if (rung() && now === 'summer' && w < MIDSUMMER) return ['midsummer', MIDSUMMER - w];
    return rung() && now === 'spring' ? ['midsummer', left() + MIDSUMMER - 1] : [NEXT[now], left()];
  }
  /** She has slept a good deal longer than she meant, and somebeast has put a blanket round her. It's hers till she gets up. */
  let blanket = null;
  function wrap(on = true) {
    const j = X.page.rig?.j || X.page.j; if (!on) { if (blanket) blanket.visible = false; return; } if (!j?.chest) return;
    blanket ||= new THREE.Mesh(blanketGeometry(), vc); if (blanket.parent !== j.chest) j.chest.add(blanket); blanket.visible = true;
  }

  // Her blanket lies by the hearth she'll wake at, and by no other: put down when she kindles one or rests by it.
  const bed = new THREE.Mesh(new THREE.BufferGeometry(), vc); bed.visible = false; scene.add(bed); let laid = null, unroll = 1;
  function lay() {
    const place = wakeAt(), h = hearths.get(place); if (laid === place || !h) return;
    const seat = seatOf(h), out = h.home ? HALLBED : { x: h.pos.x + Math.cos(h.look) * 2.05, z: h.pos.z - Math.sin(h.look) * 2.05, face: h.look }, c = Math.cos(out.face), n = Math.sin(out.face); // (its long side to the fire, and she sits on the near edge of it)
    const x0 = out.x - (n * BED.long) / 2, z0 = out.z - (c * BED.long) / 2; bed.position.set(x0, seat.y, z0); bed.rotation.y = out.face - Math.PI / 2;
    bed.geometry.dispose(); bed.geometry = laidGeometry((u, v) => clamp((ground(x0 + n * u + c * v, seat.y, z0 + c * u - n * v) ?? seat.y) - seat.y, -0.4, 0.4));
    if (laid !== null) unroll = 0; laid = place;
  }

  function menu(h, lede = '') {
    if (!sit) return;
    if (sit.phase === 'bide' && tall()) aim(shot(h, true));
    sit.phase = 'sit'; sit.opens = 0; notes.length = 0; noteT = 0;
    const up = () => getUp(), [till, n] = far(), sleep = (weeks) => () => { let news = []; X.sky.pass(weeks, 2, () => { news = rest(h, weeks); if (weeks > 1) wrap(); }).then(() => bide(...said(h, news))); }; // the light goes round on her (sky.js)
    const opts = [
      { label: word(WORDS.menuRest), small: word(s.meal ? WORDS.weekFed(s.meal.food.split('/')[1]) : flag('rests') || rung() ? WORDS.week : WORDS.menuRestSmall), go: sleep(1) },
      { label: word(WORDS.menuEat), small: flag('ate') || rung() ? '' : word(WORDS.menuEatSmall), go: () => feast(h) },
      { label: word(WORDS.menuSleep(till)), small: word(WORDS.menuSleepSmall(n)), sure: word(WORDS.menuSure(n)), go: sleep(n) },
      { label: word(WORDS.up), go: up },
    ];
    ui.menu(h.name, opts, { lede }).then((o) => { if (!o) up(); });
  }
  /** What's said once she has rested, and it's one thing, and each of them once: that this is where she'll wake now; or whoever has
   *  come to sit; or v1's line. After that it's the fire that says it. And then what a new season has brought. */
  function said(h, news) {
    const n = flag('rests', (flag('rests') || 0) + 1), turned = news.join(' '), had = (k) => X.body.flag(k) || !X.body.flag(k, 1), key = `murmur/company/${h.place}`; // (the flag is the one it had when it was overheard)
    if (rung()) return ['', turned]; // nobeast's getting up out there
    if (!h.home && !had('hearths/wakes')) return [word(WORDS.wakes), turned];
    if (h.guest?.root.visible && COMPANY[h.people] && !had(key)) return [COMPANY[h.people], turned];
    if ((flag('restlines') ?? n - 1) > 0) return ['', turned];
    flag('restlines', 1); return [word(WORDS.rested[+kindly()]), turned];
  }
  /** One of his is at her table, or walks with her, or she has let a captain be. Then what gets up out there isn't "everything you killed", and nobeast here would call it vermin. */
  function kindly() { for (const [k, alts] of G.w.facts) { const v = alts[0]?.node; if (v === PAGE ? k.endsWith('\u0000sparedBy') : v === 'pole/common' && k.endsWith('\u0000leans') && G.one(k.split('\u0000')[0], 'leftCrew')) return true; } return false; }
  /** When she sits down: how she was last thrown out, if that hasn't been gone over, or what it's like to sit here, the first time. */
  /** The first morning, and Rue has said to sit by the fire a moment. It's the fire and nothing else: no list, no week gone (the next press has the list). It comes before what else Rue has to say. */
  const early = (h) => h.home && !flag(`sat/${h.place}`) && !rung() && G.holds('tool/blade', 'npc/wend'), asked = (h) => early(h) && !!X.body.flag('said/rue/first');
  function firstWords(h) { const over = lack(); if (over.length) return over.join(' '); if (flag(`sat/${h.place}`)) return ''; flag(`sat/${h.place}`, 1); return HEARTH[h.place]?.line || ''; }

  // The pot. The dish and what it does for her, small, because she's choosing; what it's like she finds out by eating it.
  function feast(h) {
    const opts = DISHES.map((d) => {
      const lv = level(d.food), had = s.meal?.food === d.food && s.meal.level >= lv, as = dish(d, h), n = price();
      return { label: as.name, small: had ? word(WORDS.eating) : [word(d.gives), s.meal && s.meal.food !== d.food && word(WORDS.inPlace(s.meal.food.split('/')[1]))].filter(Boolean).join(' '), cost: n ? String(n) : '', on: had, disabled: had || s.acorns < n, go: () => { eat(d, lv); const best = as.best && !flag('best'); if (best) flag('best', 1); bide([as.like, best && word(BEST)].filter(Boolean).join(' ')); } };
    });
    opts.push({ label: word(WORDS.enough), go: () => menu(h) });
    ui.menu(word(WORDS.pot), opts, { lede: word(WORDS.one) }).then((o) => { if (!o) menu(h); });
  }
  function eat(d, lv) {
    if (s.acorns < price()) return;
    if (price()) body.acorns(-price(), d.food);
    s.meal = { food: d.food, level: lv }; flag('ate', 1);
    s.life = body.maxLife; s.breath = body.maxBreath; // a hot dinner
    s.sips = d.food === 'food/cordial' ? body.maxSips : Math.min(s.sips, body.maxSips);
    body.save(); flare = 1;
    X.bus.emit('eat', { food: d.food, level: lv });
  }

  // ---------------------------------------------------------------- falling
  let fallen = null; // { event, here, t }: from the blow until she wakes
  const lastFoot = P.pos.clone(); // the last ground she stood on in the place she's in
  /** Who the world will hold to a fall here: the beast itself, if it's one the world has and has here; or its crew; or a
   *  crew or a captain that is here; or, when the fields simply had a rat in them, herself: the machine asks for somebeast
   *  that's in the place, and she is. */
  function felledBy(foe, here) {
    const id = typeof foe === 'string' ? foe : foe?.node || foe?.def?.node || foe?.id || '', out = [];
    const add = (n) => { if (typeof n === 'string' && n.includes('/') && !out.includes(n) && G.at(n) === here) out.push(n); };
    add(id); add(G.one(id, 'memberOf')); add(foe?.crew); add(foe?.group);
    if (/^member\//.test(id)) add(`crew/${id.split('/')[1].replace(/\d+$/, '')}`);
    add(PAGE);
    return out;
  }
  /** What a blow asks for isn't always what became of her: alone with one of a crew there weren't too many of them, and with breath in her she hadn't run out of it. */
  function truly(foe, lacked) {
    const key = lacked.replace('demand/', ''), by = String(foe?.kind || '').split('/').pop(), on = (X.sys.combat?.foes || []).filter((f) => f.alive && f.on && Math.hypot(f.pos.x - P.pos.x, f.pos.z - P.pos.z) < 9).length;
    if (key === 'crowd') return X.sys.captains?.fighting === 'brackwater' ? 'family' : on < 2 ? 'windup' : key;
    if (key === 'breath' && s.breath > body.maxBreath * 0.35) return 'window';
    return DROPS[by] === key ? 'above' : SAME[key] || key;
  }
  function fall({ foe = null, lacked = '' }) {
    if (fallen) return;
    const here = G.at(), event = `event/fall${falls() + 1}`;
    if (sit) getUp();
    s.life = 0; s.meal = null; X.lock = null;
    const how = truly(foe, typeof lacked === 'string' && lacked ? lacked : 'windup'), need = `demand/${how === 'family' ? 'crowd' : how}`; flag('how', [event, how]); // (windup's what every blow asks for)
    for (const who of felledBy(foe, here)) if (fire('custom/falling', 'fall', { who: PAGE, place: here, foe: who, lacked: need, event })) break;
    // the satchel: what she carried lies where she fell. If the last one's still out there, it goes into the ground first
    const spot = P.grounded && P.mode === 'walk' ? P.pos : lastFoot, old = flag('satchel');
    let sub = '';
    if (s.acorns > 0) {
      if (old && bury(old)) sub = word(WORDS.intoGround);
      flag('satchel', { x: spot.x, y: spot.y, z: spot.z, place: here, n: s.acorns });
      body.acorns(-s.acorns, 'fell');
    }
    const lost = s.acorns === 0 && flag('satchel') && flag('satchel') !== old;
    fallen = { event, here, t: 0, big: word(lost ? (below(here) ? WORDS.acornsLieBelow : WORDS.acornsLie) : WORDS.fell), sub };
    flag('fallen', event); flag('deaths', (flag('deaths') || 0) + 1);
    showBag();
    const quick = P.mode === 'fall'; // under the water it's dark already
    if (quick) { after(0.8, () => fade(1, 0.15)); after(1.9, wake); }
    else { after(1.3, () => ui.notice(fallen.big, fallen.sub, { red: true })); after(4, () => fade(1, 0.7)); after(4.9, wake); }
  }
  /** An acorn from a satchel nobody came back for: a tree's first week. */
  function bury(b) {
    const short = b.place.split('/')[1]; let n = 1; while (G.one(`acorn/${short}${n}`, 'state')) n++;
    const id = `acorn/${short}${n}`, f = { machine: SATCHEL, transition: 'drop', params: { acorn: id, place: b.place } };
    if (!G.may(f).fired) fire(SATCHEL, 'fill'); // the world thought it was empty
    if (!G.fire(f).fired) return false;
    flag('acorns', { ...(flag('acorns') || {}), [id]: [b.x, b.y, b.z] });
    return true;
  }
  /** Which hearth she wakes at: the last she kindled or rested by, if the world says it's lit. */
  const wakeAt = () => [s.hearth, HOME, ...places].find((p) => hearths.has(p) && G.one(p, 'kindled') === YES);
  function wake(quiet = false) {
    const event = fallen?.event || flag('fallen'), here = G.at(), to = wakeAt();
    const moved = to && event && fire('custom/waking', 'wake', { who: PAGE, here, place: to, event });
    flag('fallen', null); fallen = null; X.wade = undefined;
    const news = pass(1);
    s.meal = null; body.rest();
    const h = hearths.get(moved ? to : lit(here) && hearths.has(here) ? here : null);
    if (h) { s.hearth = h.place; putBy(h); } else X.stand(X.anchorOf(here));
    P.peak = undefined; lastFoot.copy(P.pos);
    body.save();
    X.bus.emit('wake', { place: G.at(), event });
    if (quiet) return;
    fade(0, 1.4);
    const first = !flag('later'); flag('later', 1);
    tellAll([...lack(), first ? word(WORDS.later) : '', news.join(' ')]); wokeT = 45;
    if (h) { // she wakes sitting, and sits till she's asked to move
      const at = shot(h); sit = { h, phase: 'wake', t: 0, seat: P.pos.clone(), ...at, eye0: at.eye, look0: at.look };
      X.paused = true;
    }
  }
  /** Beside a fire, facing it, with the camera looking the same way as when she rests there. */
  function putBy(h) {
    const v = seatOf(h), C = X.C, { eye } = shot(h);
    X.stand(v); P.face = facing(h, v); P.faceV = 0;
    C.yaw = Math.atan2(eye.x - v.x, eye.z - v.z); C.lookT = 0; C.rise = C.held = 0; C.v[0] = C.v[1] = C.v[2] = 0;
    C.pos.set(v.x + Math.sin(C.yaw) * C.dist, v.y + 1 + Math.sin(C.pitch) * C.dist, v.z + Math.cos(C.yaw) * C.dist);
  }

  // A line at the foot of the picture, and then the next, each with time to be read and a breath between.
  let note = '', noteT = 0, breathT = 0, wokeT = 0; const notes = [];
  const tell = (str, secs = 5) => { note = str; noteT = secs; breathT = 1.2; };
  /** How long one stays: long enough to be read by somebeast who has never sat here, and less with every one she's had, and much less if she's had this one. */
  function long(str) {
    const n = str.split(' ').length, had = flag('captions') || {}, key = `${str.length}${str.slice(0, 14)}`, all = Math.min(4, Object.keys(had).length), slow = 3 + n * 0.36, quick = 1.5 + n * 0.2;
    flag('captions', { ...had, [key]: (had[key] || 0) + 1 }); return slow - (slow - quick) * Math.min(1, all * 0.14 + (had[key] || 0) * 0.45);
  }
  const tellAll = (list) => { notes.length = 0; noteT = 0; breathT = 0.8; for (const l of list) if (l) notes.push(l); };
  function noting(dt) { // (one that has another behind it doesn't linger; and none begins over somebeast who's speaking)
    if (noteT > 0) { noteT = Math.max(0, noteT - dt); return; }
    breathT -= dt; if (!notes.length || breathT > 0 || X.sys.murmur?.now) return;
    const l = notes.shift(), secs = long(l); tell(l, notes.length ? Math.min(secs, 2.4 + l.split(' ').length * 0.28) : secs);
  }

  // ---------------------------------------------------------------- what the rest of the game tells this
  X.bus.on('died', fall);
  X.bus.on('sank', ({ water }) => {
    if (fallen) return;
    s.life = Math.max(0, s.life - body.maxLife * SINK);
    if (s.life <= 0.5) fall({ lacked: 'demand/footing' });
    else { sunk = water ? WORDS.water : WORDS.gap; body.save(); }
  });
  let sunk = null;
  X.bus.on('back', () => { if (sunk) { tell(word(sunk), 5); sunk = null; } });
  // The world's guards can't count, so whether she has any acorns at all is a state of her satchel's; it's kept in step.
  X.bus.on('acorns', ({ total }) => {
    const st = G.one(SATCHEL, 'state');
    if (total > 0 && st === 'empty') fire(SATCHEL, 'fill'); else if (total <= 0 && st === 'holding') fire(SATCHEL, 'spendLast');
  });
  X.bus.on('begin', ({ fresh }) => {
    const event = flag('fallen');
    if (event && G.one(event, 'kind') && !G.one(event, 'wokeAt')) wake(true); // closed the page on the ground: she's up now
    else if (!fresh && s.hearth === G.at() && lit(s.hearth) && hearths.has(s.hearth)) putBy(hearths.get(s.hearth));
    showBag(); plant();
  });

  // ================================================================================================================
  let led = null; // the fire she wants and hasn't found (people.js, unfound): somebeast has left a little life in it, and it can be seen from where she fell
  function sync() {
    chimneys.length = 0; led = X.sys.people?.unfound?.() || null;
    for (const h of hearths.values()) {
      h.lit = lit(h.place);
      if (h.home) { chimneys.push({ x: lib.hearth.x, y: 6.4, z: lib.hall.z1 - 0.5 }); continue; } // the hall's chimney
      h.fire.visible = h.lit;
      if (h.lit || (led && h.place === `place/${led}`)) chimneys.push({ x: h.pos.x, y: below(h.place) ? Math.max(h.pos.y, lib.height(h.pos.x, h.pos.z)) - 0.5 : h.pos.y + 1.15, z: h.pos.z });
      company(h);
    }
    plant();
  }
  /** Somebeast sits there once she has rested there, if it's anybeast's home and they aren't asleep for the winter. And by the Carr's, which is
   *  where the boards go, there's one from the first, with its paws held out to stones that have been cold for years. (A page who went by them fell at the pollard, over and over, and woke a long way off.) */
  function company(h) {
    const come = h.place === 'place/carr' || (h.lit && h.people && flag(`met/${h.place}`) && !(h.people === 'people/sleepers' && season() === 'winter'));
    if (come && !h.guest && SITTER[h.people]) { const [kind, dress] = SITTER[h.people]; const g = h.guest = makeBeast(kind, dress), at = g.root; at.position.copy(seatOf(h, -1)); at.rotation.y = facing(h, at.position); scene.add(at); }
    if (h.guest) h.guest.root.visible = !!come;
  }

  function nearest() {
    let best = null, bd = 1e9;
    for (const h of hearths.values()) { const d = Math.hypot(h.pos.x - P.pos.x, h.pos.z - P.pos.z) + Math.abs(h.pos.y - P.pos.y) * 3; if (d < bd) { bd = d; best = h; } }
    return [best, bd];
  }
  const beside = () => { const [h, d] = nearest(); return h && d < (h.home ? 3.1 : h.lit ? REACH : COLD) && G.at() === h.place ? [h, d] : [null, d]; };
  /** With nothing on the stones, whoever's sitting there rubs its paws over them; and it looks at her, and at the stones. */
  const CHILL = { ...SIT, look: undefined };
  function chilled(g, h, dt) {
    const r_ = g.root, d = Math.hypot(P.pos.x - r_.position.x, P.pos.z - r_.position.z), a = Math.atan2(P.pos.x - r_.position.x, P.pos.z - r_.position.z) - r_.rotation.y; CHILL.look = d < 11 && t % 4.8 < 2 ? Math.atan2(Math.sin(a), Math.cos(a)) : 0;
    g.pose(dt, CHILL); const j = g.j, rub = Math.sin(t * 10) * 0.16; j.armL.rotation.set(-1.15 + rub, 0, -0.42); j.armR.rotation.set(-1.15 - rub, 0, 0.42); j.foreL.rotation.x = j.foreR.rotation.x = -0.5; j.head.rotation.x += CHILL.look ? 0 : 0.2;
  }

  /** And by a fire that's lit, it looks up when she comes near, the once, and back at the fire: there's nothing it wants to say. */
  const NOD = { ...SIT, look: 0 }, SEEN = 1.5;
  function glanced(h, dt) {
    const g = h.guest, r_ = g.root, d = Math.hypot(P.pos.x - r_.position.x, P.pos.z - r_.position.z), a = Math.atan2(P.pos.x - r_.position.x, P.pos.z - r_.position.z) - r_.rotation.y;
    g.saw = d > 7.5 ? 0 : (g.saw || 0) + (g.saw || d < 4.6 ? dt : 0); const m = X.sys.murmur?.now, up = (g.saw > 0 && g.saw < SEEN) || (m?.who === h.people && m.t < SEEN);
    NOD.look = up ? Math.atan2(Math.sin(a), Math.cos(a)) : 0; g.pose(dt, NOD);
    g.dip = (g.dip ?? 0.24) + ((up ? 0 : 0.24) - (g.dip ?? 0.24)) * Math.min(1, dt * 5); g.j.head.rotation.x += g.dip; // (its nose to the fire, or to her)
  }

  function update(dt) {
    clock(dt);
    if (P.mode === 'walk' && P.grounded && !fallen) { lastFoot.copy(P.pos); const b = !sit && flag('satchel'); if (b && Math.hypot(b.x - P.pos.x, b.z - P.pos.z) < 0.95 && Math.abs(b.y - P.pos.y) < 1.2) takeBack(); } // she has only to walk over it: it was E, with a rat on top of her
    if (fallen) { fallen.t += dt; X.wade = 0; X.lock = null; }
    noting(dt); wokeT = Math.max(0, wokeT - dt);
    if (sit?.phase === 'walk') { // round the fire, not through it
      sit.t += dt; const { h } = sit, k = ease(clamp(sit.t / sit.secs)), was = tmp.copy(P.pos); X.wade = 0; P.vel.x = P.vel.z = 0;
      if (h.home) step.lerpVectors(sit.from, sit.seat, k);
      else { const a = sit.a0 + sit.turn * k, r = Math.max(1.4, sit.r0 + (sit.r1 - sit.r0) * k); step.set(h.pos.x + Math.sin(a) * r, sit.from.y + (sit.seat.y - sit.from.y) * k, h.pos.z + Math.cos(a) * r); }
      if (k < 0.9 && Math.hypot(step.x - was.x, step.z - was.z) > 1e-4) P.face = Math.atan2(step.x - was.x, step.z - was.z);
      P.pos.copy(step); P.faceV = 0; P.peak = undefined;
      if (sit.t >= sit.secs) {
        P.pos.copy(sit.seat); P.face = facing(h, P.pos); sit.phase = 'sit'; X.paused = true; X.hushed = false; sit.opens = 0.35; // what there is to do here is there as soon as she's down
      }
    }
  }

  function still(dt) {
    clock(dt); if (!ui.modal) noting(dt);
    if (sit && sit.phase !== 'walk') {
      sit.t += dt; if (X.view === glide) X.view = null;
      lens(X.camera); X.sky.follow(); seeUpdate(X.camera, tmp.set(P.pos.x, P.pos.y + 0.7, P.pos.z), true);
      X.page.root.position.copy(P.pos); X.page.root.rotation.y = P.face; // main.js isn't placing her now
      if (!X.sys.combat?.still) X.page.pose(dt, SIT); else if (sat !== sit) { sat = sit; X.sys.combat.act('sit'); } // the fight's own system moves her, told how
      const i = X.input, walks = Math.hypot(i.move[0], i.move[1]) > 0.3, press = i.hit.act || i.hit.ok || i.hit.strike;
      if (sit.phase === 'sit' && sit.opens > 0) { if ((sit.opens -= dt) <= 0 || (press && sit.t > 0.3)) { sit.opens = 0; if (early(sit.h)) bide(firstWords(sit.h)); else menu(sit.h, firstWords(sit.h)); } }
      else if (sit.phase === 'bide' && !ui.modal && !ourDark) { sit.b += dt; if (sit.b > 0.3) { if (walks || i.hit.roll) getUp(); else if (press) { if (noteT > 0.6 || notes.length) { noteT = Math.min(noteT, 0.5); breathT = 0; } else menu(sit.h); } } }
      else if (sit.phase === 'wake' && sit.t > 1 && !ui.modal && (i.any || Math.hypot(i.move[0], i.move[1]) > 0.3 || i.hit.act || i.hit.ok || i.hit.strike || i.hit.roll || i.hit.back)) getUp();
    }
  }

  function draw(dt) {
    t += dt;
    const [h] = nearest(), cam = X.camera.position;
    near = h;
    for (const q of hearths.values()) {
      if (q.home) continue;
      const d = Math.hypot(q.pos.x - cam.x, q.pos.z - cam.z);
      if (!q.lit) { if (d < 45 && q.guest?.root.visible) chilled(q.guest, q, dt); continue; }
      q.fire.visible = d < 120;
      if (d < 60) q.flames.forEach((f, i) => { const k = (0.85 + 0.22 * Math.sin(t * (9 + i * 3.7) + i * 2 + q.pos.x) + 0.12 * Math.sin(t * 23 + i) + flare * 0.5) * (1 - 0.7 * X.sky.passing); f.scale.set(1 + flare * 0.25, k, 1 + flare * 0.25); f.rotation.y = t * (1.2 + i * 0.4); });
      q.halo.material.opacity = 0.62 * clamp((110 - d) / 60) * (0.92 + 0.08 * Math.sin(t * 13)); q.halo.scale.setScalar(2.4 + Math.min(3.2, d * 0.05));
      if (d < 45 && q.guest?.root.visible) glanced(q, dt);
    }
    flare = Math.max(0, flare - dt * 0.8);
    const on = h && !h.home && h.lit;
    light.intensity = on ? (6.5 + Math.sin(t * 11) * 0.8 + Math.sin(t * 23) * 0.5 + flare * 6) * (1 - 0.75 * X.sky.passing) : 0;
    if (on) light.position.set(h.pos.x, h.pos.y + 1.1, h.pos.z);
    if (on && below(h.place)) { // the dark below ground gives way round a fire (sky.js closes it in to five paces)
      const k = ease(clamp((16 - Math.hypot(h.pos.x - P.pos.x, h.pos.z - P.pos.z)) / 10)), f = scene.fog;
      f.far = Math.max(f.far, 5 + 19 * k); f.near = Math.max(f.near, 5 * k);
    }
    // sparks go up from the fire, or, away from one, from the satchel
    const far = (p) => Math.hypot(p.x - P.pos.x, p.z - P.pos.z), src = bag.visible && far(bag.position) < 60 && !(on && far(h.pos) < Math.min(30, far(bag.position))) ? bag.position : on && far(h.pos) < 30 ? h.pos : null; // (whichever's nearer her: a fire near the Granary had them, while her satchel lay on brown boards with none)
    sparks.visible = !!src;
    if (src) {
      const bagged = src === bag.position; sparks.material.color.set(bagged ? 0xffe08a : 0xffb050); sparks.material.size = bagged ? 3 : 2;
      for (let i = 0; i < SPARKS; i++) { const k = (t * (0.45 + (i % 5) * 0.07) + i * 0.618) % 1, a = i * (bagged ? 1.7 : 2.4) + t * 0.6, r = 0.12 + k * 0.4; sparkPos[i * 3] = src.x + Math.cos(a) * r; sparkPos[i * 3 + 1] = src.y + (bagged ? 0.4 + k * 3.2 : 0.5 + k * 2.6); sparkPos[i * 3 + 2] = src.z + Math.sin(a) * r; }
      sparkGeo.attributes.position.needsUpdate = true;
    }
    lay(); unroll = Math.min(1, unroll + dt * 1.6); bed.visible = !blanket?.visible && Math.hypot(bed.position.x - cam.x, bed.position.z - cam.z) < 60; bed.scale.x = 0.04 + 0.96 * ease(unroll); // (one long sleep, and it's round her)
    if (bag.visible) { bagHalo.material.opacity = 0.62 + 0.16 * Math.sin(t * 2.2); bagHalo.scale.setScalar(clamp(bag.position.distanceTo(cam) * 0.13, 1.5, 4.5)); } // (found from where she fell or from the far side of the field)
  }

  // ================================================================================================================
  function prompt() {
    if (fallen || sit || ourDark) return null;
    const b = flag('satchel');
    if (b) { const d = Math.hypot(b.x - P.pos.x, b.z - P.pos.z); if (d < 1.9 && Math.abs(b.y - P.pos.y) < 1.6) return { text: word(WORDS.takeBack), d: d - 1, rank: 1.6, go: takeBack }; }
    const [h, d] = beside(); if (!h) return null;
    const at = h.home ? new V3(lib.hearth.x, 0.6, lib.hearth.z - 0.7) : undefined; // (main.js: not through the hall's wall. The others are out in the open, and it'd be their own stones and pot in the way)
    if (!h.lit && !h.home) {
      const f = { machine: 'custom/kindling', transition: 'kindle', params: { who: PAGE, place: h.place } };
      return G.may(f).fired ? { text: word(WORDS.kindle), f, d, at, rank: 1.2, go: () => kindle(h) } : null;
    }
    if (hunted()) return { text: word(WORDS.close), d, at };
    return { text: word(WORDS.rest), d, at, rank: asked(h) ? 1.35 : 1.2, go: () => sitDown(h) };
  }
  /** Somebeast is after her, and near enough to see coming. Nothing less keeps her from a fire, and where she has just woken
   *  it has to be all but on her. */
  function hunted() {
    const r = wokeT > 0 ? 4.5 : 13, by = (p) => Math.hypot(p.x - P.pos.x, p.z - P.pos.z) < r && Math.abs(p.y - P.pos.y) < 4;
    for (const f of X.sys.combat?.foes || []) if (f.alive && f.on && by(f.pos)) return true;
    if (X.crews.chased) for (const b of X.crews.beasts?.values?.() || []) if ((b.mode === 'chase' || b.mode === 'fight') && b.place === G.at() && by(b.pos)) return true;
    return false;
  }
  function kindle(h) {
    s.hearth = h.place; body.save(); flare = 1.6;
    ui.notice(h.name);
    X.bus.emit('kindle', { place: h.place });
  }
  function takeBack() {
    const b = flag('satchel'); if (!b) return;
    flag('satchel', null); showBag();
    body.acorns(b.n, 'satchel'); X.sys.finds?.burst?.(P.pos, 10, [0xc88a3c, 0xf0c850], { up: 3.2, out: 1.2, size: 0.07, life: 0.7 }); ui.toast(word(WORDS.tookBack));
  }

  function line() {
    if (fallen) return '';
    if (noteT > 0) return note;
    if (sit) return ' '; // and nothing else is said while she sits here
    // a sprout or a sapling, the first time she stands by it
    const g = grown.find((k) => Math.hypot(k.pos.x - P.pos.x, k.pos.z - P.pos.z) < 2.2 && Math.abs(k.pos.y - P.pos.y) < 2), key = g && g.state !== 'acorn' ? `said/${g.id}/${g.state}` : '';
    if (key && key !== byIt) { if (flag(key)) return ''; flag(key, 1); }
    byIt = key;
    return key ? word(g.state === 'sapling' && g.mine ? WORDS.standing : WORDS.sprouting) : '';
  }
  let byIt = '';
  function chronicle({ machine, transition, params: p }) {
    if (machine === 'custom/kindling') return `the page kindles the hearth at ${X.placeName(p.place)}`;
    if (machine === 'custom/waking') return `the page wakes by the hearth at ${X.placeName(p.place)}`;
    if (machine === 'custom/falling' && p.foe === PAGE) return `the page falls at ${X.placeName(p.place)}`;
    if (machine === SKY) return `the sky turns to ${transition.replace('turn', '').toLowerCase()}`;
    if (machine === SATCHEL) return transition === 'drop' ? `an acorn goes into the ground at ${X.placeName(p.place)}` : '';
    if (machine.startsWith('acorn/')) return transition === 'sprout' ? `an acorn sprouts at ${X.placeName(G.one(machine, 'at'))}` : `a sapling stands at ${X.placeName(G.one(machine, 'at'))}`;
    return undefined;
  }

  return {
    prompt, line, chronicle, sync, update, still, draw,
    /** For the map, the sound and the story: every hearth, { place, pos, name, lit }. */
    get chimneys() { return chimneys; },
    get list() { return [...hearths.values()].map((h) => ({ place: h.place, pos: h.pos, name: h.name, lit: lit(h.place) })); },
    where: (place) => hearths.get(place)?.pos || null,
    /** Which of them she'll wake at (the map has a small flame there). */ wakeAt: () => wakeAt() || HOME,
    lit, seat: (place, side = 1) => (hearths.has(place) ? seatOf(hearths.get(place), side) : null),
    /** Somebeast's put something on the fire she's by (moments.js). */ stoke(k = 1) { flare = Math.max(flare, k); },
    /** Whoever has come to sit at the fire she's by. */ get guest() { const h = near, g = h?.guest?.root; return g?.visible ? { id: h.people, name: `the ${SITTER[h.people][0]}`, pos: g.position } : null; },
    get near() { return near; }, get sitting() { return sit ? sit.h.place : null; }, /** She's by the fire with nothing to choose: somebeast could speak. */ get biding() { return !!sit && (sit.phase === 'bide' || sit.phase === 'wake') && !ui.modal && !ourDark && noteT === 0 && !notes.length; }, get falling() { return !!fallen; },
    get satchel() { return flag('satchel') || null; }, get saplings() { return grown; },
    get week() { return { n: weekOf(), season: season(), left: left() }; },
    level, known, price, WORDS, DISHES, RECIPES, LACK, HEARTH, COMPANY,
  };
}
