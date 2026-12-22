// Dawn Chorus: bird portraits, drawn to scale from each species' own measurements.
//
// Measured, per species (AVONET, Tobias et al. 2022): body mass, bill length and depth, tarsus, folded wing, tail, and
// the hand-wing index, which says how far the longest primary reaches past the first secondary. Each is drawn at its
// true length against the others, so a swift's wings cross far past its tail, a wren's barely reach its rump, and a
// hornbill's bill is as deep as its head.
// Not measured, so the game's own, and all of it in PLAN: the body's outline, the head's size, the neck, how much bare
// thigh shows, how the bird holds itself; and all colour, which comes from the family.

// Body length from mass: TORSO mm of body per cube root of a gram. Fitted to published total lengths; see
// data/README.md, "Drawn to scale".
export const TORSO = 22;

// aspect: body height / length. head: head radius / half the body. neck: neck length / half the body.
// dir: the neck's angle (radians, up is negative). s: how much the neck bends into an S. nw: neck width / head width.
// tibia: bare thigh / tarsus. crouch: how much of the tarsus stands upright. toe: toe / tarsus. tilt: the body's angle.
// tw: tail width / body height. eye: eye / head. wing: 'fold', 'plume' or 'blur'. neckHead: the neck is the head's colour.
// len: a compact or a long body for its mass. pose: how much of the neck's length shows as the bird holds it.
// neck and len were fitted to published lengths with the rest held as here (data/README.md); the others are by eye.
const BASE = { len: 1, pose: 1, aspect: 0.66, head: 0.36, neck: 0.1, dir: -1.0, s: 0, nw: 0.8, tibia: 0, crouch: 0.55, toe: 0.55, tilt: -0.45, tw: 0.42, eye: 0.17, wing: 'fold' };
export const PLAN = {
  song: {},
  cling: { aspect: 0.5, head: 0.34, tilt: -1.05, crouch: 0.5 },
  owl: { len: 0.82, aspect: 0.8, head: 0.6, neck: 0, tilt: -1.0, crouch: 0.4, tw: 0.5, eye: 0.2 },
  raptor: { aspect: 0.55, head: 0.34, neck: 0.15, dir: -1.2, tilt: -0.8, crouch: 0.6, tw: 0.45 },
  heron: { pose: 0.6, aspect: 0.46, head: 0.22, neck: 2.9, dir: -1.2, s: 0.85, nw: 0.62, tibia: 0.7, crouch: 1, toe: 0.45, tilt: -0.25, tw: 0.35 },
  stork: { pose: 0.85, aspect: 0.5, head: 0.24, neck: 1.5, dir: -1.25, s: 0.2, nw: 0.62, tibia: 0.75, crouch: 1, toe: 0.4, tilt: -0.2, tw: 0.35 },
  crane: { aspect: 0.5, head: 0.2, neck: 1.6, dir: -1.4, s: 0.12, nw: 0.5, tibia: 0.8, crouch: 1, toe: 0.4, tilt: -0.15, tw: 0.4 },
  flamingo: { aspect: 0.5, head: 0.2, neck: 2.3, dir: -1.5, s: 1, nw: 0.45, tibia: 0.95, crouch: 1, toe: 0.3, tilt: -0.1, tw: 0.35 },
  ibis: { pose: 0.85, aspect: 0.5, head: 0.24, neck: 1.1, dir: -1.0, s: 0.3, nw: 0.62, tibia: 0.55, crouch: 1, toe: 0.45, tilt: -0.2, tw: 0.35 },
  duck: { pose: 0.3, aspect: 0.5, head: 0.32, neck: 1.3, dir: -1.3, nw: 0.75, tilt: -0.05, tw: 0.35, neckHead: 1 },
  goose: { pose: 0.65, aspect: 0.52, head: 0.26, neck: 1.65, dir: -1.3, nw: 0.62, tibia: 0.15, crouch: 0.9, tilt: -0.1, tw: 0.35, neckHead: 1 },
  swan: { pose: 0.7, aspect: 0.5, head: 0.22, neck: 3.3, dir: -1.35, s: 0.55, nw: 0.6, tilt: -0.05, tw: 0.3 },
  quail: { aspect: 0.72, head: 0.3, neck: 0.15, tilt: -0.12, crouch: 0.85, tw: 0.5 },
  screamer: { pose: 0.5, aspect: 0.62, head: 0.22, neck: 1.85, dir: -1.3, nw: 0.65, tibia: 0.3, crouch: 0.95, toe: 0.5, tilt: -0.15, tw: 0.4 },
  hummer: { aspect: 0.5, head: 0.4, tilt: -0.4, wing: 'blur' },
  swallow: { aspect: 0.5, head: 0.36, neck: 0.05, tilt: -0.2, crouch: 0.6, tw: 0.32 },
  shore: { aspect: 0.55, head: 0.3, neck: 0.3, dir: -1.05, tibia: 0.45, crouch: 1, toe: 0.45, tilt: -0.15, tw: 0.38 },
  ratite: { aspect: 0.66, head: 0.12, neck: 1.55, dir: -1.5, nw: 0.75, tibia: 0.85, crouch: 1, toe: 0.3, tilt: -0.08, tw: 0.6, eye: 0.3, wing: 'plume' },
  upright: { aspect: 0.46, head: 0.28, neck: 0.55, dir: -1.35, nw: 0.7, tilt: -1.0, crouch: 0.5, tw: 0.35 },
};
for (const k in PLAN) PLAN[k] = { ...BASE, ...PLAN[k] };

function hash(n) { let x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }
const rot = (x, y, t) => [x * Math.cos(t) - y * Math.sin(t), x * Math.sin(t) + y * Math.cos(t)];

// Where every part goes, in drawing units (half the body is 44). Also the bird's length laid flat, bill to tail, in mm.
export function layout(art) {
  const P = PLAN[art.shape] || PLAN.song, M = art.mm || {};
  const mass = M.mass || 30, a = TORSO * Math.cbrt(mass) / 2 * P.len, u = 44 / a;
  const rx = 44, ry = rx * P.aspect, tilt = art.tilt ?? P.tilt;
  const mm = (v, f) => (v ? v * u : f);
  const bill = mm(M.beak, art.beakLen || 14), tars = mm(M.tarsus, 18), wingL = mm(M.wing, rx * 1.3), tail = mm(M.tail, art.tailLen || 36);
  const kipp = M.hwi && M.wing ? M.hwi / 100 * wingL : wingL * 0.25;
  let bdepth = mm(M.bdepth, 0);
  // a hornbill's casque: its height where the measured depth includes it, otherwise a fifth of the bill, by eye
  const casque = art.beak === 'casque' ? Math.max(bdepth - bill * 0.3, bill * 0.2) : 0;
  if (casque) bdepth = Math.min(bdepth, bill * 0.3);
  const hr = Math.max(rx * P.head * (art.headR || 1), bdepth * 0.56);
  const neckFlat = rx * P.neck * (art.neckR || 1), neckL = neckFlat * P.pose;
  // neck and head
  const [n0x, n0y] = rot(rx * 0.74, -ry * 0.3, tilt);
  const dir = art.neckDir ?? P.dir, dx = Math.cos(dir), dy = Math.sin(dir);
  const reach = neckL + hr * 0.55;
  const hx = n0x + dx * reach + hr * 0.3, hy = n0y + dy * reach;
  // legs: bare thigh, then the tarsus, then the toes
  const float = art.perch === 'float' || art.perch === 'hover';
  const [hipX, hipY] = rot(-rx * 0.05, ry * 0.8, tilt);
  const tib = tars * P.tibia, upright = P.crouch;
  const ankle = [hipX - tib * 0.22, hipY + tib * 0.95];
  const foot = [ankle[0] + tars * Math.sqrt(Math.max(0, 1 - upright * upright)) * 0.9, ankle[1] + tars * upright];
  const groundY = float ? ry * 0.55 : foot[1];
  // tail and wing hang from the body's axis
  const ta = tilt + Math.PI + (art.tailUp || 0) * 0.9;
  const [tbx, tby] = rot(-rx * 0.8, -ry * 0.05, tilt);
  const tw = P.tw * ry * (art.tailW || 1);
  // the bend of the folded wing sits at the front of the body; the wing's measured length runs back from there
  const shoulder = [rx * 0.8, -ry * 0.3];
  // laid flat, bill tip to tail tip, in mm: what a field guide calls length
  const flat = ((bill * 0.92) + hr * (art.shape === 'owl' ? 1 : 1.7) + neckFlat + rx * 1.8 + tail * (art.streamers ? 1 + art.streamers : 1)) / u;
  return { P, u, rx, ry, tilt, bill, tars, wingL, kipp, bdepth, casque, hr, neckL, n0x, n0y, dx, dy, hx, hy, hipX, hipY, tib, ankle, foot, float, groundY, ta, tbx, tby, tw, tail, shoulder, flat };
}

export function drawBird(ctx, art, w, h, bare = false) {
  const G = layout(art), P = G.P;
  const { rx, ry, tilt, hr, hx, hy, ta, tbx, tby, tw, groundY } = G;
  const bl = G.bill, bd = Math.max(G.bdepth, 1.6);
  const streamer = art.streamers ? G.tail * art.streamers : 0;
  const tailTip = [tbx + Math.cos(ta) * (G.tail + streamer), tby + Math.sin(ta) * (G.tail + streamer)];
  const [wtx, wty] = rot(G.shoulder[0] - G.wingL, G.shoulder[1] + ry * 0.25, tilt + 0.06);

  // fit to the box
  const xs = [-rx - 6, tailTip[0] - 6, hx + hr * 0.8 + bl + 6, hx - hr - 4, wtx - 4];
  const ys = [hy - hr - (art.crest ? hr * 0.9 : 4) - G.casque, -ry - 8, tailTip[1] - 6, groundY + 12, wty - 4];
  if (art.perch === 'trunk') xs.push(rx * 0.55 + 46);
  const ext = { l: Math.min(...xs), r: Math.max(...xs), t: Math.min(...ys), b: Math.max(...ys) };
  const bw = ext.r - ext.l, bh = ext.b - ext.t;
  const k = Math.min(w / bw, h / bh) * 0.92 * Math.min(1, 0.72 + 0.2 * (art.L || 1));
  ctx.save();
  ctx.translate(w / 2 - ((ext.l + ext.r) / 2) * k, h / 2 - ((ext.t + ext.b) / 2) * k);
  ctx.scale(k, k);
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';

  const body = () => { ctx.beginPath(); ctx.ellipse(0, 0, rx, ry, tilt, 0, Math.PI * 2); };
  const head = () => { ctx.beginPath(); ctx.arc(hx, hy, hr, 0, Math.PI * 2); };
  const both = () => { ctx.beginPath(); ctx.ellipse(0, 0, rx, ry, tilt, 0, Math.PI * 2); ctx.moveTo(hx + hr, hy); ctx.arc(hx, hy, hr, 0, Math.PI * 2); };
  const inBody = (fn) => { ctx.save(); body(); ctx.clip(); ctx.rotate(tilt); fn(); ctx.restore(); };
  const inHead = (fn) => { ctx.save(); head(); ctx.clip(); fn(); ctx.restore(); };
  const ell = (x, y, a, b, c, r = 0) => { ctx.fillStyle = c; ctx.beginPath(); ctx.ellipse(x, y, a, b, r, 0, Math.PI * 2); ctx.fill(); };
  const has = (m) => (art.marks || []).find((x) => x[0] === m);
  const lw = (v) => Math.max(1.6, v);

  // perch behind the bird
  const perchC = '#6b5540';
  if (bare) { /* standing on the walk's own ground */ } else if (art.perch === 'trunk') {
    const x0 = rx * 0.55 + 12;
    ctx.fillStyle = '#5d4a38'; ctx.fillRect(x0, ext.t - 20, 30, bh + 40);
    ctx.strokeStyle = '#4a3a2c'; ctx.lineWidth = 1.5;
    for (let i = 0; i < 7; i++) { const yy = ext.t + i * (bh / 6); ctx.beginPath(); ctx.moveTo(x0 + 6 + hash(i) * 14, yy); ctx.lineTo(x0 + 6 + hash(i) * 14, yy + 14); ctx.stroke(); }
  } else if (art.perch === 'reed') {
    ctx.lineWidth = 3.2; ctx.strokeStyle = '#8a8a4a';
    ctx.beginPath(); ctx.moveTo(-4, groundY + 60); ctx.quadraticCurveTo(-2, groundY, 4, ext.t - 6); ctx.stroke();
    ctx.fillStyle = '#6a4a2a'; ctx.beginPath(); ctx.ellipse(5, ext.t - 2, 4.5, 15, 0.06, 0, Math.PI * 2); ctx.fill();
  } else if (art.perch === 'post') {
    ctx.fillStyle = '#7a654e'; ctx.fillRect(G.foot[0] - 12, groundY, 24, 70);
    ctx.fillStyle = '#8d775e'; ctx.fillRect(G.foot[0] - 14, groundY - 2, 28, 5);
  }

  // tail, at its measured length
  const tc = art.tail || art.back;
  let m;
  ctx.save();
  ctx.translate(tbx, tby); ctx.rotate(ta);
  ctx.fillStyle = tc;
  const tl = G.tail;
  if (art.tailFork) {
    const d = art.tailFork === 2 ? 0.55 : art.tailFork === 3 ? 0.7 : 0.3;
    ctx.beginPath(); ctx.moveTo(-6, -tw); ctx.lineTo(tl, -tw * 1.15); ctx.lineTo(tl * (1 - d), 0); ctx.lineTo(tl, tw * 1.15); ctx.lineTo(-6, tw); ctx.closePath(); ctx.fill();
  } else if (P.wing === 'plume') {
    // a ratite's rump: loose plumage, no stiff tail
    ctx.rotate(-0.9);
    for (let i = 0; i < 7; i++) { const s = (i - 3) / 3; ctx.beginPath(); ctx.ellipse(tl * 0.32, s * tw * 0.7, tl * (0.42 - 0.06 * Math.abs(s)), tw * 0.36, s * 0.25, 0, Math.PI * 2); ctx.fill(); }
  } else {
    ctx.beginPath(); ctx.moveTo(-8, -tw); ctx.lineTo(tl - 5, -tw * 0.8); ctx.quadraticCurveTo(tl + 3, 0, tl - 5, tw * 0.8); ctx.lineTo(-8, tw); ctx.closePath(); ctx.fill();
  }
  if (streamer) { ctx.strokeStyle = tc; ctx.lineWidth = lw(tw * 0.22); ctx.beginPath(); ctx.moveTo(tl * 0.6, -tw * 0.1); ctx.lineTo(tl + streamer, -tw * 0.05); ctx.moveTo(tl * 0.6, tw * 0.1); ctx.lineTo(tl + streamer * 0.96, tw * 0.12); ctx.stroke(); }
  if ((m = has('tailtip'))) { ctx.fillStyle = m[1]; ctx.fillRect(tl - Math.max(9, tl * 0.18), -tw, Math.max(8, tl * 0.18), tw * 2); }
  if ((m = has('tailbars'))) { ctx.fillStyle = m[1]; for (let i = 1; i < 4; i++) ctx.fillRect(tl * i / 4.2, -tw, 3, tw * 2); }
  if ((m = has('tailedge'))) { ctx.fillStyle = m[1]; ctx.fillRect(2, tw * 0.45, tl - 8, tw * 0.5); }
  ctx.restore();

  // legs: the bare thigh and tarsus at their lengths, two toes forward and one back
  if (!G.float && art.perch !== 'hover') {
    ctx.strokeStyle = art.legC || '#5a4a3c';
    const thick = lw(Math.min(rx * 0.1, G.tars * 0.075 + 1.2));
    for (const off of [-hr * 0.35, hr * 0.35]) {
      const [ax, ay] = [G.ankle[0] + off, G.ankle[1]], [fx, fy] = [G.foot[0] + off, G.foot[1]];
      ctx.lineWidth = thick * 1.25;
      ctx.beginPath(); ctx.moveTo(G.hipX + off * 0.6, G.hipY - ry * 0.1); ctx.lineTo(ax, ay); ctx.stroke();
      ctx.lineWidth = thick;
      ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(fx, fy);
      if (art.perch !== 'trunk') { const t = G.tars * P.toe; ctx.moveTo(fx - t * 0.45, fy); ctx.lineTo(fx + t, fy); }
      ctx.stroke();
    }
  }

  // body
  ctx.fillStyle = art.back; body(); ctx.fill();
  inBody(() => {
    ell(rx * 0.1, ry * 0.95, rx * 1.15, ry * 0.95, art.belly);
    if ((m = has('breast'))) ell(rx * 0.6, ry * 0.3, rx * 0.52, ry * 0.8, m[1]);
    if ((m = has('flank'))) ell(-rx * 0.05, ry * 0.62, rx * 0.5, ry * 0.3, m[1]);
    if ((m = has('undertail'))) ell(-rx * 0.82, ry * 0.5, rx * 0.3, ry * 0.5, m[1]);
    if ((m = has('backpatch'))) ell(-rx * 0.2, -ry * 0.55, rx * 0.45, ry * 0.42, m[1]);
    if ((m = has('rump'))) ell(-rx * 0.78, -ry * 0.15, rx * 0.28, ry * 0.55, m[1]);
    if ((m = has('backstripe'))) ell(-rx * 0.05, -ry * 0.6, rx * 0.5, ry * 0.16, m[1]);
    if ((m = has('spots'))) { ctx.fillStyle = m[1]; for (let i = 0; i < 16; i++) { const x = rx * (-0.15 + 0.85 * hash(i * 3 + 1)), y = ry * (0.2 + 0.7 * hash(i * 3 + 2)); ctx.beginPath(); ctx.ellipse(x, y, 2.6, 3.2, 0, 0, 7); ctx.fill(); } }
    if ((m = has('streaks'))) { ctx.strokeStyle = m[1]; ctx.lineWidth = 2.4; for (let i = 0; i < 12; i++) { const x = rx * (-0.2 + 0.9 * hash(i * 5 + 1)), y = ry * (0.15 + 0.65 * hash(i * 5 + 2)); ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 9, y + 2); ctx.stroke(); } }
    if ((m = has('bars'))) { ctx.strokeStyle = m[1]; ctx.lineWidth = 2; for (let i = 0; i < 7; i++) { const x = rx * (-0.4 + i * 0.2); ctx.beginPath(); ctx.moveTo(x, ry * 0.2); ctx.lineTo(x + 3, ry); ctx.stroke(); } }
    if ((m = has('speckle'))) { ctx.fillStyle = m[1]; for (let i = 0; i < 34; i++) { ctx.beginPath(); ctx.arc(rx * (-0.85 + 1.7 * hash(i * 7 + 3)), ry * (-0.8 + 1.6 * hash(i * 7 + 4)), 1.5, 0, 7); ctx.fill(); } }
    if ((m = has('shag'))) { ctx.strokeStyle = m[1]; ctx.lineWidth = 2; for (let i = 0; i < 40; i++) { const x = rx * (-0.95 + 1.8 * hash(i * 13 + 1)), y = ry * (-0.9 + 1.8 * hash(i * 13 + 2)); ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x - 6, y + 4, x - 9, y + 11); ctx.stroke(); } }
    if ((m = has('backstreak'))) { ctx.strokeStyle = m[1]; ctx.lineWidth = 2.2; for (let i = 0; i < 8; i++) { const x = rx * (-0.7 + 1.2 * hash(i * 9 + 1)), y = -ry * (0.3 + 0.55 * hash(i * 9 + 2)); ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 10, y + 1); ctx.stroke(); } }
    if ((m = has('backbars'))) { ctx.strokeStyle = m[1]; ctx.lineWidth = 2.2; for (let i = 0; i < 6; i++) { const x = rx * (-0.7 + i * 0.22); ctx.beginPath(); ctx.moveTo(x, -ry); ctx.lineTo(x + 2, -ry * 0.25); ctx.stroke(); } }
    if ((m = has('vee'))) { ctx.fillStyle = m[1]; ctx.beginPath(); ctx.moveTo(rx * 0.95, -ry * 0.1); ctx.lineTo(rx * 0.45, ry * 0.75); ctx.lineTo(rx * 0.2, ry * 0.15); ctx.lineTo(rx * 0.42, ry * 0.42); ctx.lineTo(rx * 0.8, -ry * 0.2); ctx.closePath(); ctx.fill(); }
    if ((m = has('bands2'))) { ctx.fillStyle = m[1]; ctx.fillRect(rx * 0.66, -ry * 0.3, rx * 0.1, ry * 1.4); ctx.fillRect(rx * 0.42, -ry * 0.1, rx * 0.1, ry * 1.2); }
    if ((m = has('band'))) { ctx.fillStyle = m[1]; ctx.fillRect(rx * 0.5, -ry * 0.2, rx * 0.16, ry * 1.3); }
    if ((m = has('band2'))) { ctx.fillStyle = m[1]; ctx.fillRect(rx * 0.14, ry * 0.05, rx * 0.14, ry); }
    if ((m = has('flankline'))) { ctx.fillStyle = m[1]; ctx.fillRect(rx * 0.36, -ry * 0.2, rx * 0.06, ry * 1.2); }
    if ((m = has('necklace'))) { ctx.strokeStyle = m[1]; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(rx * 1.05, -ry * 0.4, rx * 0.5, 1.3, 2.9); ctx.stroke(); }
  });

  // neck, from the front of the body to the head
  const neckC = art.neckC || (P.neckHead || art.neckFromHead ? art.head : art.back);
  if (G.neckL > 4) {
    const L = G.neckL, px = -G.dy, py = G.dx, s = P.s * L * 0.28;
    const c1 = [G.n0x + G.dx * L * 0.33 + px * s, G.n0y + G.dy * L * 0.33 + py * s];
    const c2 = [G.n0x + G.dx * L * 0.7 - px * s, G.n0y + G.dy * L * 0.7 - py * s];
    const path = () => { ctx.beginPath(); ctx.moveTo(G.n0x - G.dx * 6, G.n0y - G.dy * 6); ctx.bezierCurveTo(c1[0], c1[1], c2[0], c2[1], hx - hr * 0.2, hy + hr * 0.25); };
    ctx.strokeStyle = neckC; ctx.lineWidth = hr * 2 * P.nw; path(); ctx.stroke();
    if ((m = has('neckfront'))) { ctx.strokeStyle = m[1]; ctx.lineWidth = hr * 0.5 * P.nw; ctx.save(); ctx.translate(hr * 0.45 * P.nw, 0); path(); ctx.stroke(); ctx.restore(); }
    if ((m = has('neckring'))) { ctx.strokeStyle = m[1]; ctx.lineWidth = hr * 2 * P.nw + 1; ctx.setLineDash([0, L * 0.42, hr * 0.5, 999]); path(); ctx.stroke(); ctx.setLineDash([]); }
  }

  // wing, folded, at its measured length: the secondaries end where the hand-wing index says, the primaries run on to the tip
  if (P.wing === 'blur') {
    ctx.save(); ctx.globalAlpha = 0.32; ctx.fillStyle = art.wing;
    const wl = G.wingL * 0.55;
    for (const an of [-1.2, -0.75, -0.3]) { ctx.beginPath(); ctx.ellipse(-6 + Math.cos(an) * wl, -8 + Math.sin(an) * wl, wl * 1.1, wl * 0.3, an, 0, 7); ctx.fill(); }
    ctx.restore();
  } else {
    ctx.save(); ctx.rotate(tilt + 0.06);
    const [sx, sy] = G.shoulder, W = G.wingL, K = Math.min(G.kipp, W * 0.8), wh = ry * 0.85;
    const xsec = sx - (W - K), xtip = sx - W;
    ctx.fillStyle = art.wing || art.back;
    ctx.beginPath();
    if (P.wing === 'plume') {
      ctx.globalAlpha = 0.95;
      for (let i = 0; i < 6; i++) { const f = i / 5; ctx.moveTo(sx, sy); ctx.ellipse(sx - W * 0.35 * (0.7 + f * 0.3), sy + wh * (0.2 + f * 0.6), W * 0.36, wh * 0.32, 0.25 + f * 0.25, 0, Math.PI * 2); }
      ctx.fill(); ctx.globalAlpha = 1;
    } else {
      ctx.moveTo(sx + 6, sy - wh * 0.45);
      ctx.quadraticCurveTo((sx + xsec) / 2, sy - wh * 0.62, xsec, sy - wh * 0.18);
      ctx.quadraticCurveTo(xsec - K * 0.55, sy + wh * 0.02, xtip, sy + wh * 0.42);
      ctx.quadraticCurveTo(xsec - K * 0.4, sy + wh * 0.62, xsec, sy + wh * 0.72);
      ctx.quadraticCurveTo((sx + xsec) / 2, sy + wh * 0.95, sx - 2, sy + wh * 0.55);
      ctx.quadraticCurveTo(sx + 12, sy + wh * 0.1, sx + 6, sy - wh * 0.45);
      ctx.closePath(); ctx.fill();
      const wx = (sx + xsec) / 2, wl = Math.max(10, sx - xsec) / 2;
      if ((m = has('wingbars'))) { ctx.strokeStyle = m[1]; ctx.lineWidth = 3; for (const o of [0.35, -0.05]) { ctx.beginPath(); ctx.moveTo(wx + wl * o, sy - wh * 0.3); ctx.lineTo(wx + wl * (o - 0.1), sy + wh * 0.5); ctx.stroke(); } }
      if ((m = has('wingpatch'))) ell(wx - wl * 0.2, sy + wh * 0.2, wl * 0.5, wh * 0.3, m[1], 0.15);
      if ((m = has('epaulet'))) { ell(sx - wl * 0.3, sy - wh * 0.05, wl * 0.55, wh * 0.33, m[2]); ell(sx - wl * 0.28, sy - wh * 0.15, wl * 0.5, wh * 0.25, m[1]); }
      if ((m = has('wingspots'))) { ctx.fillStyle = m[1]; for (let r = 0; r < 3; r++) for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.arc(wx + wl * (0.6 - i * 0.42) - r * 2, sy + wh * (-0.15 + r * 0.28), 2.1, 0, 7); ctx.fill(); } }
      if ((m = has('wingdot'))) ell(xsec + 4, sy + wh * 0.3, 3.2, 3.2, m[1]);
      if ((m = has('primaries'))) { ctx.fillStyle = m[1]; ctx.beginPath(); ctx.moveTo(xsec + 2, sy - wh * 0.2); ctx.quadraticCurveTo(xsec - K * 0.55, sy + wh * 0.02, xtip, sy + wh * 0.42); ctx.quadraticCurveTo(xsec - K * 0.4, sy + wh * 0.62, xsec + 2, sy + wh * 0.72); ctx.closePath(); ctx.fill(); }
    }
    ctx.restore();
  }

  // throat and bib sit across head and body
  ctx.save(); both(); ctx.clip();
  if ((m = has('throat'))) ell(hx + hr * 0.4, hy + hr * 0.8, hr * 0.85, hr * 0.68, m[1]);
  ctx.restore();

  // crest behind the head
  const cc = art.crestC || art.head;
  if (art.crest === 1) { ctx.fillStyle = cc; ctx.beginPath(); ctx.moveTo(hx + hr * 0.1, hy - hr * 0.9); ctx.lineTo(hx - hr * 1.25, hy - hr * 1.55); ctx.lineTo(hx - hr * 0.9, hy - hr * 0.1); ctx.closePath(); ctx.fill(); }
  if (art.crest === 2) { ctx.fillStyle = cc; for (let i = 0; i < 5; i++) { const an = -2.5 + i * 0.3; ctx.beginPath(); ctx.moveTo(hx + Math.cos(an - 0.3) * hr * 0.8, hy + Math.sin(an - 0.3) * hr * 0.8); ctx.lineTo(hx + Math.cos(an) * hr * (1.55 + 0.2 * hash(i)), hy + Math.sin(an) * hr * (1.55 + 0.2 * hash(i))); ctx.lineTo(hx + Math.cos(an + 0.3) * hr * 0.8, hy + Math.sin(an + 0.3) * hr * 0.8); ctx.fill(); } }
  if (art.crest === 3) ell(hx - hr * 0.85, hy + hr * 0.15, hr * 0.8, hr * 0.5, cc, 0.5);
  if (art.crest === 4) { // a hoopoe's fan
    for (let i = 0; i < 7; i++) { const an = -2.7 + i * 0.27, r1 = hr * 0.7, r2 = hr * 2.1; ctx.strokeStyle = cc; ctx.lineWidth = hr * 0.32; ctx.beginPath(); ctx.moveTo(hx + Math.cos(an) * r1, hy + Math.sin(an) * r1); ctx.lineTo(hx + Math.cos(an) * r2, hy + Math.sin(an) * r2); ctx.stroke(); ctx.strokeStyle = '#1c1c20'; ctx.beginPath(); ctx.moveTo(hx + Math.cos(an) * r2 * 0.86, hy + Math.sin(an) * r2 * 0.86); ctx.lineTo(hx + Math.cos(an) * r2, hy + Math.sin(an) * r2); ctx.stroke(); }
  }

  // head
  ctx.fillStyle = art.head; head(); ctx.fill();
  inHead(() => {
    if ((m = has('facedisk'))) { ell(hx + hr * 0.12, hy + hr * 0.05, hr * 0.82, hr * 0.86, m[1]); ctx.strokeStyle = art.back; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(hx + hr * 0.12, hy + hr * 0.05, hr * 0.82, hr * 0.86, 0, 0, 7); ctx.stroke(); }
    if ((m = has('cap'))) ell(hx, hy - hr * 0.72, hr * 1.25, hr * 0.74, m[1]);
    if ((m = has('crownstripe'))) ell(hx, hy - hr * 0.9, hr * 1.1, hr * 0.32, m[1]);
    if ((m = has('forehead'))) ell(hx + hr * 0.62, hy - hr * 0.5, hr * 0.55, hr * 0.5, m[1]);
    if ((m = has('nape'))) ell(hx - hr * 0.78, hy - hr * 0.25, hr * 0.42, hr * 0.5, m[1]);
    if ((m = has('cheek'))) ell(hx - hr * 0.08, hy + hr * 0.28, hr * 0.62, hr * 0.42, m[1]);
    if ((m = has('mask'))) ell(hx + hr * 0.3, hy - hr * 0.06, hr * 0.95, hr * 0.27, m[1]);
    if ((m = has('eyeline'))) { ctx.strokeStyle = m[1]; ctx.lineWidth = hr * 0.2; ctx.beginPath(); ctx.moveTo(hx - hr * 0.95, hy - hr * 0.12); ctx.quadraticCurveTo(hx, hy - hr * 0.55, hx + hr * 0.8, hy - hr * 0.3); ctx.stroke(); }
    if ((m = has('bib'))) ell(hx + hr * 0.5, hy + hr * 0.82, hr * 0.62, hr * 0.5, m[1]);
    if ((m = has('malar'))) { ctx.strokeStyle = m[1]; ctx.lineWidth = hr * 0.22; ctx.beginPath(); ctx.moveTo(hx + hr * 0.8, hy + hr * 0.3); ctx.lineTo(hx + hr * 0.05, hy + hr * 0.5); ctx.stroke(); }
    if ((m = has('malar2'))) { ctx.strokeStyle = m[1]; ctx.lineWidth = hr * 0.17; for (const o of [0.42, -0.25]) { ctx.beginPath(); ctx.moveTo(hx + hr * o, hy - hr * 0.1); ctx.lineTo(hx + hr * (o - 0.06), hy + hr * 0.75); ctx.stroke(); } }
    if ((m = has('neckstripe'))) { ctx.strokeStyle = m[1]; ctx.lineWidth = hr * 0.2; ctx.beginPath(); ctx.moveTo(hx + hr * 0.7, hy + hr * 0.12); ctx.quadraticCurveTo(hx - hr * 0.3, hy + hr * 0.3, hx - hr * 0.7, hy + hr); ctx.stroke(); }
    if ((m = has('strap'))) { ctx.strokeStyle = m[1]; ctx.lineWidth = hr * 0.16; ctx.beginPath(); ctx.moveTo(hx + hr * 0.5, hy + hr * 0.9); ctx.quadraticCurveTo(hx + hr * 0.1, hy + hr * 0.5, hx + hr * 0.05, hy - hr * 0.1); ctx.moveTo(hx + hr * 0.1, hy + hr * 0.8); ctx.quadraticCurveTo(hx - hr * 0.3, hy + hr * 0.6, hx - hr * 0.7, hy + hr * 0.5); ctx.stroke(); }
    if ((m = has('plume'))) ell(hx - hr * 0.1, hy - hr * 0.55, hr * 1.1, hr * 0.25, m[1], 0.12);
    if ((m = has('collar'))) { ctx.fillStyle = m[1]; ctx.fillRect(hx - hr, hy + hr * 0.55, hr * 2, hr * 0.5); }
  });
  if ((m = has('plume'))) { ctx.strokeStyle = m[1]; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(hx - hr * 0.8, hy - hr * 0.5); ctx.quadraticCurveTo(hx - hr * 2.2, hy - hr * 0.2, hx - hr * 2.9, hy + hr * 0.9); ctx.stroke(); }
  if ((m = has('helmet'))) { ctx.fillStyle = m[1]; ctx.beginPath(); ctx.moveTo(hx - hr * 0.5, hy - hr * 0.75); ctx.quadraticCurveTo(hx - hr * 0.1, hy - hr * 2.6, hx + hr * 0.75, hy - hr * 0.55); ctx.closePath(); ctx.fill(); }
  if ((m = has('wattle'))) { ell(hx + hr * 0.05, hy + hr * 1.5, hr * 0.28, hr * 0.7, m[1]); ell(hx - hr * 0.35, hy + hr * 1.35, hr * 0.24, hr * 0.6, m[1]); }

  // bill, at its measured length and depth
  const owl = art.shape === 'owl';
  const bx = hx + hr * 0.78, by = hy + hr * 0.1, d = bd / 2;
  const p = new Path2D();
  if (owl) { const s = Math.max(bl * 0.7, hr * 0.32); p.moveTo(hx + hr * 0.02, hy + hr * 0.12); p.lineTo(hx + hr * 0.02 + s * 0.6, hy + hr * 0.12); p.quadraticCurveTo(hx + s * 0.7, hy + hr * 0.12 + s, hx + s * 0.15, hy + hr * 0.12 + s * 0.9); }
  else switch (art.beak) {
    case 'cone': p.moveTo(bx - 3, by - d); p.lineTo(bx + bl, by + d * 0.12); p.lineTo(bx - 3, by + d); break;
    case 'dagger': p.moveTo(bx - 3, by - d); p.lineTo(bx + bl, by + d * 0.25); p.lineTo(bx - 3, by + d); break;
    case 'chisel': p.moveTo(bx - 3, by - d); p.lineTo(bx + bl, by - d * 0.25); p.lineTo(bx + bl, by + d * 0.35); p.lineTo(bx - 3, by + d); break;
    case 'curve': p.moveTo(bx - 2, by - d); p.quadraticCurveTo(bx + bl * 0.6, by - d, bx + bl, by + bl * 0.2); p.quadraticCurveTo(bx + bl * 0.5, by + d * 0.6 + bl * 0.05, bx - 2, by + d); break;
    case 'up': p.moveTo(bx - 2, by - d); p.quadraticCurveTo(bx + bl * 0.6, by - d * 0.4, bx + bl, by - bl * 0.14); p.quadraticCurveTo(bx + bl * 0.5, by + d * 0.8, bx - 2, by + d); break;
    case 'hook': { const t = Math.max(d * 1.1, bl * 0.18); p.moveTo(bx - 4, by - d); p.quadraticCurveTo(bx + bl, by - d * 1.05, bx + bl * 0.92, by + t); p.quadraticCurveTo(bx + bl * 0.45, by + d * 0.75, bx - 4, by + d); break; }
    case 'duck': p.moveTo(bx - 3, by - d); p.lineTo(bx + bl * 0.8, by - d * 0.45); p.quadraticCurveTo(bx + bl * 1.05, by, bx + bl * 0.85, by + d * 0.6); p.lineTo(bx - 3, by + d * 0.9); break;
    case 'spoon': p.moveTo(bx - 2, by - d); p.lineTo(bx + bl * 0.6, by - d * 0.4); p.quadraticCurveTo(bx + bl * 1.02, by - d * 1.2, bx + bl, by + d * 0.3); p.quadraticCurveTo(bx + bl * 0.95, by + d * 1.3, bx + bl * 0.6, by + d * 0.4); p.lineTo(bx - 2, by + d); break;
    case 'bent': { const kx = bx + bl * 0.45; p.moveTo(bx - 2, by - d); p.lineTo(kx, by - d * 0.9); p.lineTo(kx + bl * 0.42, by + bl * 0.42); p.lineTo(kx + bl * 0.32, by + bl * 0.48); p.lineTo(kx - bl * 0.05, by + d * 0.9); p.lineTo(bx - 2, by + d); break; }
    case 'pouch': p.moveTo(bx - 3, by - d * 0.6); p.lineTo(bx + bl, by - d * 0.3); p.lineTo(bx + bl * 1.02, by + d * 0.1); p.quadraticCurveTo(bx + bl * 0.5, by + d * 2.4, bx - 3, by + d * 1.6); break;
    case 'casque': case 'toucan': p.moveTo(bx - 3, by - d); p.quadraticCurveTo(bx + bl * 0.65, by - d * 1.05, bx + bl, by + d * 0.45); p.quadraticCurveTo(bx + bl * 0.55, by + d * 0.75, bx - 3, by + d); break;
    default: p.moveTo(bx - 2, by - d); p.lineTo(bx + bl, by + d * 0.2); p.lineTo(bx - 2, by + d);
  }
  p.closePath();
  ctx.fillStyle = art.beakC || '#333'; ctx.fill(p);
  if (G.casque) { const q = new Path2D(); q.moveTo(bx - hr * 0.2, by - d * 0.6); q.quadraticCurveTo(bx + bl * 0.12, by - d - G.casque * 1.15, bx + bl * 0.62, by - d * 0.85); q.closePath(); ctx.fillStyle = art.casqueC || art.beakC || '#333'; ctx.fill(q); }
  if ((m = has('billtip'))) { ctx.save(); ctx.clip(p); ctx.fillStyle = m[1]; ctx.fillRect(art.beak === 'bent' ? bx + bl * 0.55 : bx + bl * 0.72, by - bl, bl, bl * 2); ctx.restore(); }

  // eye
  const er = Math.max(2.4, hr * P.eye);
  const eyes = owl ? [[hx + hr * 0.46, hy - hr * 0.12], [hx - hr * 0.2, hy - hr * 0.12]] : [[hx + hr * 0.34, hy - hr * 0.14]];
  for (const [ex, ey] of eyes) {
    if (art.eyeRing) ell(ex, ey, er + 1.8, er + 1.8, art.eyeRing);
    ell(ex, ey, er, er, art.eyeC || '#141210');
    if (art.eyeC && art.eyeC !== '#17120e') ell(ex, ey, er * 0.48, er * 0.48, '#141210');
    ell(ex + er * 0.3, ey - er * 0.35, er * 0.3, er * 0.3, 'rgba(255,255,255,0.85)');
  }

  // perch in front of the bird
  if (bare) { /* none */ } else if (art.perch === 'twig') {
    ctx.strokeStyle = perchC; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(ext.l - 30, groundY + 10); ctx.quadraticCurveTo(0, groundY - 2, ext.r + 30, groundY + 6); ctx.stroke();
    ctx.fillStyle = '#6f9a54'; ctx.beginPath(); ctx.ellipse(ext.r - 6, groundY - 8, 11, 5, -0.6, 0, 7); ctx.fill();
  } else if (art.perch === 'ground') {
    ctx.strokeStyle = '#8fa860'; ctx.lineWidth = 2.4;
    for (let i = 0; i < 14; i++) { const x = ext.l - 10 + (bw + 20) * hash(i * 11 + 2); ctx.beginPath(); ctx.moveTo(x, groundY + 6); ctx.lineTo(x + (hash(i) - 0.5) * 8, groundY - 6 - hash(i + 3) * 10); ctx.stroke(); }
  } else if (art.perch === 'water' || art.perch === 'float') {
    const wy = art.perch === 'float' ? ry * 0.55 : groundY - Math.min(14, G.tars * 0.4);
    ctx.fillStyle = 'rgba(90,150,175,0.55)'; ctx.fillRect(ext.l - 40, wy, bw + 80, bh);
    ctx.strokeStyle = 'rgba(220,240,245,0.8)'; ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(ext.l - 10 + i * 40, wy + 7 + i * 6); ctx.lineTo(ext.l + 26 + i * 40, wy + 7 + i * 6); ctx.stroke(); }
  } else if (art.perch === 'wire') {
    ctx.strokeStyle = '#3b3b40'; ctx.lineWidth = 2.2; ctx.beginPath(); ctx.moveTo(ext.l - 60, groundY + 1); ctx.lineTo(ext.r + 60, groundY + 1); ctx.stroke();
  }
  ctx.restore();  // where the feet (or the waterline) and the middle of the body fall on the canvas, and how many mm a pixel is
  const px = (x) => w / 2 + (x - (ext.l + ext.r) / 2) * k, py = (y) => h / 2 + (y - (ext.t + ext.b) / 2) * k;
  return { footX: px(G.float ? 0 : G.foot[0]), footY: py(groundY), front: px(rx * 0.55 + 12), mm: 1 / (k * G.u) };
}

// The bird alone, for the walk: a square canvas, the feet's place on it, and its true scale. A floating bird is cut off at
// the waterline.
export function cutout(def, size = 256, bare = true) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  const ctx = c.getContext('2d'), at = drawBird(ctx, def.art, size, size, bare);
  if (def.art.perch === 'float') ctx.clearRect(0, at.footY, size, size);
  return { canvas: c, ...at };
}

const cache = new Map();
// A painted portrait as a canvas, cached. dark = a silhouette for birds not yet seen.
export function portrait(def, w, h, dark = false) {
  const key = def.id + ':' + w + 'x' + h + (dark ? 'd' : '');
  let c = cache.get(key);
  if (c) return c;
  const dpr = Math.min(2, globalThis.devicePixelRatio || 1);
  c = document.createElement('canvas');
  c.width = Math.round(w * dpr); c.height = Math.round(h * dpr);
  const ctx = c.getContext('2d');
  ctx.scale(dpr, dpr);
  drawBird(ctx, def.art, w, h);
  if (dark) { ctx.globalCompositeOperation = 'source-in'; ctx.fillStyle = 'rgba(160,170,200,0.28)'; ctx.fillRect(0, 0, w, h); }
  cache.set(key, c);
  return c;
}
export function portraitEl(def, w, h, dark) {
  const src = portrait(def, w, h, dark);
  const c = document.createElement('canvas');
  c.width = src.width; c.height = src.height;
  c.style.width = w + 'px'; c.style.height = h + 'px';
  c.getContext('2d').drawImage(src, 0, 0);
  c.className = 'portrait';
  return c;
}
