// What acorns are for, besides supper: burnt ground, and a handful of them in it.
//
// The squirrel says it: "They're only acorns. The ones you lose come back as trees." Where the crews have burnt a place there's a
// patch in it each week where the ash has blown off and the earth's loose. She can set a few there, once a week to a place. They're
// up at once, a hand high, and every week after they've grown; the ground round them greens some weeks sooner (sky.js reads how long
// ago it burnt from the same flag); and they stay, in her save, whatever becomes of the place. The Burning itself is past helping
// until Mercy has rung.
import { Builder, V, C, noise } from './kit.js';

const COST = 30, SOONER = 3, PLANT = 'Plant a few acorns'; // new

export default function make(X) {
  const { THREE, scene, G, P, lib, body } = X, YES = 'status/yes';
  const PLACES = Object.keys(X.world.places).filter((p) => lib.anchors[p]), key = (p) => `acorns/${p.slice(6)}`;
  const sown = (p) => body.flag(key(p)) || []; // [x, z, the week], oldest first
  const week = () => body.s.weeks || 0, burnt = (p) => G.one(p, 'burnt') === YES && (p !== 'place/burning' || G.one('mercy/bell', 'state') === 'rung');

  /** This week's patch in a place: open level ground of its own, near its middle, clear of whatever stands and whoever's to be found there. */
  const patches = new Map();
  function patch(p) {
    const k = `${p}/${week()}`; if (patches.has(k)) return patches.get(k);
    const a = lib.spots[`hearth/${p.slice(6)}`]?.pos || lib.anchors[p], n0 = noise(a.x, a.z + week() * 3.1) * 6.28; let at = null;
    for (let j = 0; j < 200 && !at; j++) {
      const i = j % 100, off = j < 100 ? 4.4 : 3.2, r = 4 + i * 0.2, t = n0 + i * 2.4, x = a.x + Math.cos(t) * r, z = a.z + Math.sin(t) * r, y = lib.height(x, z), v = V(x, y, z);
      if (X.regionOf(V(x, y + 0.05, z)) !== p || lib.waterAt(x, z, y) > y) continue;
      if (Object.values(lib.spots).some((s) => Math.hypot(s.pos.x - x, s.pos.z - z) < off) || sown(p).some(([u, w]) => Math.hypot(u - x, w - z) < 4)) continue;
      if ([[0, 0], [1.5, 0], [-1.5, 0], [0, 1.5], [0, -1.5], [2.6, 0], [0, 2.6]].every(([u, w]) => { const f = X.floorBelow(x + u, y + 2.4, z + w, 4); return f && Math.abs(f.point.y - y) < 0.55 && Math.abs(f.point.y - lib.height(x + u, z + w)) < 0.12; })) at = v;
    }
    patches.set(k, at); return at;
  }

  // ---------------------------------------------------------------- drawn
  const group = (B) => { const g = new THREE.Group(); for (const m of B.meshes()) { m.receiveShadow = true; g.add(m); } scene.add(g); return g; };
  const away = (g) => { if (!g) return; scene.remove(g); g.traverse((m) => m.geometry?.dispose()); };
  const LEAF = [0x8cc83c, 0xa8d44c, 0x74b438, 0xc0d85c], TURNED = { 'season/autumn': [0xc8862a, 0xb8682a, 0xd8a040, 0x9a8a34], 'season/winter': [0x8a6844, 0x7a5a3c, 0x9a7850, 0x6e5238] }; // (a young oak keeps its leaves on all winter, brown)
  /** One of them, `n` weeks old: two leaves and a stalk, then a whip with a tuft at the top, then something with a crown to it. (The week it's set it's green whatever the season: that's what she's done it for.) */
  function sapling(B, x, z, n, r) {
    const y = lib.height(x, z), s = 0.75 + r * 0.5, h = s * (n < 1 ? 0.42 : Math.min(2.7, 0.55 + n * 0.42)), a = r * 40, m = X.mats.cloth, top = V(x + Math.cos(a) * h * 0.08, y + h, z + Math.sin(a) * h * 0.08);
    B.limb(m, V(x, y - 0.1, z), top, 0.028 + 0.016 * Math.min(6, n), 0.014, C(0x7a5a34), { n: 4 });
    const leaves = Math.min(6, 2 + n), w = n < 1 ? 0.13 : Math.min(0.5, 0.13 + n * 0.07), out = n < 2 ? 0.95 : 0.62;
    for (let k = 0; k < leaves; k++) { const t = a + k * 2.4, f = n < 1 ? 0.92 : 0.66 + 0.36 * (k + 1) / leaves; B.lump(m, x + (top.x - x) * f + Math.cos(t) * w * out, y + h * f - w * 0.3, z + (top.z - z) * f + Math.sin(t) * w * out, w, w * 0.72, w * 0.85, C((n && TURNED[G.one('sky/greenstone', 'season')] || LEAF)[(k + Math.floor(r * 9)) % 4]), { n: n < 2 ? 5 : 6, rings: n < 2 ? 1 : 2, jitter: 0.32, dark: 0.7, seed: k, turn: t }); }
  }
  const handful = (B, [x, z, w]) => { const n = Math.max(0, week() - w); for (let k = 0; k < 7; k++) { const r = noise(x + k * 3.7, z - k), t = k * 2.4 + r, d = k ? 0.55 + 0.32 * k * (0.7 + r * 0.5) : 0; sapling(B, x + Math.cos(t) * d, z + Math.sin(t) * d, n, r); } };
  function earth(B, v) { // loose, and dark, with the ash drawn back from round it
    const ring = (k, r) => { const t = (k % 9) / 9 * Math.PI * 2, q = r * (0.85 + 0.3 * noise(k % 9, v.x)); return V(v.x + Math.cos(t) * q, lib.height(v.x + Math.cos(t) * q, v.z + Math.sin(t) * q) + 0.05, v.z + Math.sin(t) * q); }, mid = V(v.x, v.y + 0.09, v.z);
    for (let k = 0; k < 9; k++) { B.tri(X.mats.cloth, mid, ring(k + 1, 1.1), ring(k, 1.1), C(k % 2 ? 0x6e4a2c : 0x7e5634), false); B.quad(X.mats.cloth, ring(k, 1.1), ring(k + 1, 1.1), ring(k + 1, 1.75), ring(k, 1.75), [C(0x8c8478), C(0x8c8478), C(0x5e564c), C(0x5e564c)], false); }
    for (let k = 0; k < 7; k++) { const t = k * 2.4, d = 0.25 + k * 0.11; B.lump(X.mats.cloth, v.x + Math.cos(t) * d, v.y + 0.03, v.z + Math.sin(t) * d, 0.16, 0.12, 0.14, C(0x8a6038), { n: 5, rings: 1, jitter: 0.4, seed: k }); }
  }
  let wood = null, beds = null, fresh = null, as = '', bedAs = '';
  function draw() {
    const now = PLACES.map((p) => sown(p).length).join() + '/' + week(); if (now !== as) { as = now; away(wood); wood = null; const all = PLACES.flatMap(sown).filter((s) => s !== fresh?.s); if (all.length) { const B = new Builder(); for (const s of all) handful(B, s); wood = group(B); } }
    const open = PLACES.filter((p) => ready(p) && patch(p)), key2 = open.join() + '/' + week(); if (key2 !== bedAs) { bedAs = key2; away(beds); beds = null; if (open.length) { const B = new Builder(); for (const p of open) earth(B, patch(p)); beds = group(B); } }
  }
  const ready = (p) => burnt(p) && !sown(p).some((s) => s[2] === week());

  function plant(p, v) {
    const s = [+v.x.toFixed(1), +v.z.toFixed(1), week()], f = `sky/burnt/${p.slice(6)}`, w = body.flag(f);
    body.acorns(-COST, 'planted'); if (typeof w === 'number') body.flag(f, w - SOONER || -1); // (0 is "not known yet" to sky.js)
    if (fresh) { away(fresh.g); fresh = null; as = ''; }
    const B = new Builder(); handful(B, s); fresh = { s, t: 0, g: group(B), y: v.y }; body.flag(key(p), [...sown(p), s]);
    X.sys.sound?.cue?.('earth', {}); X.bus.emit('planted', { place: p }); draw();
  }

  return {
    prompt() {
      const p = G.at(); if (!P.grounded || !ready(p) || body.s.acorns < COST || X.sys.captains?.fighting || X.sys.combat?.inFight) return null;
      const v = patch(p), d = v ? Math.hypot(P.pos.x - v.x, P.pos.z - v.z) : 9;
      return d < 2.4 && Math.abs(P.pos.y - v.y) < 1 ? { text: PLANT, go: () => plant(p, v), d, rank: 1 } : null;
    },
    sync: draw,
    update(dt) {
      if (`/${week()}` !== as.slice(as.lastIndexOf('/'))) draw();
      if (fresh) { fresh.t = Math.min(1, fresh.t + dt / 1.6); const k = fresh.t, s = k * k * (3 - 2 * k) * (1 + 0.18 * Math.sin(k * Math.PI)); fresh.g.scale.y = Math.max(0.01, s); fresh.g.position.y = fresh.y * (1 - fresh.g.scale.y); if (k === 1) { away(fresh.g); fresh = null; as = ''; draw(); } }
    },
  };
}
