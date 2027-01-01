// The front page's one drawing. It stays put while you read, and acts out each step: all of us as dots, one street, one
// neighborhood, the region again, Ghent, and the street. Its data is place.json, region.json and the two Ghent pictures, made by
// data/scripts/front_page.py, whose heading says what was measured and what we placed. Meters east and north of the story's
// house; z is up. To see one step alone: add #park (any data-v) to the address.
const $ = s => document.querySelector(s);
const stage = $('#stage'), cv = $('#map'), ctx = cv.getContext('2d');
const still = matchMedia('(prefers-reduced-motion: reduce)'), night = matchMedia('(prefers-color-scheme: dark)');
const DEG = Math.PI / 180, TAU = Math.PI * 2, clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), ease = (v, a, b) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };

// ---------- colors: the page by day, and by evening
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const mix = (a, b, t) => t <= 0 ? a : t >= 1 ? b : a.map((v, i) => v + (b[i] - v) * t);
const css = (c, k = 1, a = 1) => `rgba(${c.map(v => clamp(v * k, 0, 255) | 0).join()},${a})`;
const hues = o => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, rgb(v)]));
const DAY = hues({ water: '#d6e5ee', land: '#f7f7f2', dot: '#46515d', lawn: '#dbe6cf', pond: '#b5d6e6', road: '#c3c7cb', walk: '#efece5', lot: '#d2cdc5', park: '#93cb97', other: '#d9dad8', home: '#f2efe8', good: '#00805f', miss: '#e0702a', dull: '#b3bac2', lit: '#d9482b', ink: '#16191d', tag: '#ffffff', blue: '#1757ac', fresh: '#ef8a47', glass: '#3a4a55', chalk: '#ffffff', outside: '#eef1ea' });
const DUSK = hues({ water: '#0e1a22', land: '#1b2229', dot: '#b9c3cc', lawn: '#1d2a22', pond: '#16394b', road: '#3a4047', walk: '#565a5c', lot: '#413d38', park: '#2b6143', other: '#4d5257', home: '#7d7b78', good: '#22b893', miss: '#e8864a', dull: '#5a636c', lit: '#f0744f', ink: '#eceef0', tag: '#171b20', blue: '#84b9f3', fresh: '#d97a3c', glass: '#ffd48a', chalk: '#e9edf0', outside: '#171d20' });
const WALLS = ['#f3efe6', '#b5654a', '#e9dfc8', '#a9573f', '#cfdbe0', '#f6f4ee', '#c98b6b', '#dfe6d2', '#b96e55', '#e8e6e1'].map(rgb), ROOFS = ['#6f6a66', '#7d6a5b', '#59616a', '#8a7f76', '#5f5650'].map(rgb), DOORS = ['#c8402f', '#1f5c7a', '#e0a02b', '#2f6b45', '#7a3b63'].map(rgb);
const LEAF = ['#5b9a48', '#6ea556', '#47823f', '#7fae5e', '#568f55'].map(rgb), CARS = ['#8e969e', '#e6e8ea', '#4a5866', '#b23b32', '#2f5f9e', '#c9ccce', '#39434c'].map(rgb);
const SHIRT = ['#d8432f', '#2f6fc4', '#f2b01e', '#8a4aa0', '#1f8f86', '#f27a3d', '#ffffff', '#e0559a'].map(rgb), SKIN = ['#6b432c', '#a36a45', '#e2b48f', '#8a5a3c', '#f0cba8', '#4e3122'].map(rgb), PANTS = ['#34465e', '#5b6b7c', '#2f3338', '#7a6a4f'].map(rgb);
// how many of the week's eight places a dot can reach, none to all: darker by day and brighter by evening, all the way up, with the big step at the last one
const SCALE = [['#f0b45c', '#e3b056', '#d5ad50', '#c8a94a', '#bba544', '#a0a44e', '#83a255', '#62a05c', '#006b4b'], ['#7a4a25', '#805627', '#856229', '#8a6e2a', '#8f7a2c', '#808944', '#6c9759', '#4fa56c', '#5cecb8']].map(r => r.map(rgb));
const reach = n => { const r = SCALE[+night.matches], i = clamp(Math.floor(n), 0, 7); return mix(r[i], r[i + 1], clamp(n - i, 0, 1)); };
const BRIGHT = ['#d8432f', '#2f6fc4', '#f2b01e', '#8a4aa0', '#e0559a', '#f27a3d'].map(rgb);
let C = night.matches ? DUSK : DAY, dim = night.matches ? .62 : 1;
const lamp = (c, k = 1, a = 1) => css(c, k * dim, a); // a painted thing: darker by evening

// ---------- the views. Anything a view doesn't name is 0
const AREA = { x: 255, y: -470, w: 2350, h: 2000 }, STREET = { x: -193, y: -410, w: 38, h: 33, th: 60, el: 31 }, ALL = { x: -350, y: 2400, w: 41500, h: 35200, th: 0, el: 89.9, all: 1 };
const GHENT = { x: 0, y: 0, w: 1668, h: 2060, th: 0, el: 89.9, ghent: 1 };
const V = {
  us:      { ...ALL, names: 1 },
  play:    { ...STREET, kids: 1 },
  boxes:   { ...STREET, cars: 1, drive: 1 },
  week:    { ...AREA, th: -14, el: 56, week: 1, bus: 1 },
  cars:    { ...AREA, th: 0, el: 78, lots: 1 },
  park:    { ...AREA, th: -14, el: 60, park: 1, labels: 'park', after: { grow: 1 }, wait: 700, ms: 1600 },
  line:    { ...AREA, th: -14, el: 60, bus: 1, line: 1, labels: 'line', after: { ride: 1 }, wait: 900, ms: 2600 },
  four:    { ...ALL, pass: 1, labels: 'four' },
  map:     { ...ALL, pass: 1, labels: 'four', after: { lines: 1, near: 1 }, wait: 500, ms: 3200 },
  walk:    { x: -152, y: -549, w: 2050, h: 2050, th: -14, el: 62, walk: 1, labels: 'walk' },
  mall:    { x: 420, y: -400, w: 2450, h: 2100, th: -24, el: 50, walk: 1, labels: 'mall', after: { rise: 1, more: 1, labels: 'mallthen' }, wait: 600, ms: 2200 },
  region:  { ...ALL, pass: 1, lines: .6, near: 1, labels: 'region', after: { then: 1 }, wait: 700, ms: 2400 },
  ghent:   { ...GHENT, labels: 'ghent' },
  carfree: { ...GHENT, free: 1, labels: 'free' },
  leave:   { ...STREET, kids: 1, after: { kids: 0 }, wait: 200, ms: 1900 },
  stay:    { ...STREET, kids: 1 },
  homes:   { x: 0, y: 1, w: 29, h: 20, th: -32, el: 27, house: 1, labels: 'rent', after: { paid: 1, labels: 'paid' }, wait: 2200, ms: 500 },
  vauban:  { x: -168, y: -412, w: 150, h: 125, th: 40, el: 47, cars: 1, labels: 'today', after: { cars: 172 / 695, labels: 'vauban' }, wait: 900, ms: 2400 },
  quiet:   { x: -100, y: -540, w: 1420, h: 1300, th: -14, el: 62, quiet: 1, labels: 'quiet' },
  end:     { ...STREET, x: -181, y: -408, w: 54, h: 46, th: 66, el: 34, kids: 1 }
};
const SHOWN = ['cars', 'kids', 'week', 'bus', 'lots', 'park', 'grow', 'line', 'ride', 'walk', 'more', 'rise', 'pass', 'near', 'lines', 'then', 'names', 'ghent', 'free', 'quiet', 'house', 'paid', 'drive'], NUM = ['x', 'y', 's', 'th', 'el', ...SHOWN];
let P, R, B = [], T = [], K = [], G = {}, W = 1, H = 1, dpr = 1, step = 'us', cam, from, to, t0 = 0, dur = 0, queued = false, later = 0, opening = 1, arrived = false;

const now = () => dur ? Math.min(1, (performance.now() - t0) / dur) : 1;
const ask = () => { if (!queued) { queued = true; requestAnimationFrame(frame); } };
function target(v) {
  const near = v.w < 90 && W < 600 ? .72 : 1, n = { x: v.x, y: v.y, s: Math.min(W / (v.w * near), (H - (W < 600 ? 20 : 50)) / (v.h * near * Math.sin(v.el * DEG))), th: v.th * DEG, el: v.el * DEG, labels: v.labels };
  for (const k of SHOWN) n[k] = v[k] || 0;
  if (v.all && R?.view) [n.x, n.y] = R.view, n.s = Math.min(W / R.view[2], (H - (W < 600 ? 20 : 50)) / R.view[3]);   // the region's own frame, as measured
  if (v.ghent && R) { n.x = R.ghent.x + R.ghent.w / 2; n.y = R.ghent.y - R.ghent.h / 2; }
  return n;
}
function go(v, ms) {
  const n = target(v);
  if (cam) n.th += Math.round((cam.th - n.th) / TAU) * TAU;
  if (!cam || still.matches) ms = 0;
  if (ms && !cam.house !== !n.house) return cut(n);           // the fourplex is its own picture: fade to it, don't fly
  if (next) { clearTimeout(fading); next = null; cv.style.opacity = 1; } // moved on before the fade was done
  from = cam ? { ...cam } : n; to = n; t0 = performance.now(); dur = ms; if (!cam) cam = { ...n };
  cam.labels = n.labels; ask();
}
let fading = 0, next = null;
function arrive() { clearTimeout(fading); to = null; dur = 0; cam = { ...next }; next = null; cv.style.opacity = 1; ask(); }
function cut(n) { clearTimeout(fading); next = n; cv.style.opacity = 0; fading = setTimeout(arrive, 260); }
function frame() {
  queued = false; if (!cam) return;
  const t = now(), e = t < .5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2;
  if (to) {
    const r = to.s / from.s, far = Math.abs(Math.log(r)) > .5, s = from.s * r ** e, u = far ? (1 / s - 1 / from.s) / (1 / to.s - 1 / from.s) : e; // so a long zoom keeps its eye on where it's going
    for (const k of NUM) cam[k] = from[k] + (to[k] - from[k]) * e;
    cam.s = s; cam.x = from.x + (to.x - from.x) * u; cam.y = from.y + (to.y - from.y) * u;
    if (t === 1) { to = null; dur = 0; }
  }
  draw();
  if (to || opening < 1 || ((cam.kids > .02 || cam.drive > .02) && S > 3 && !still.matches && seenNow)) ask();
}
let seenNow = true; new IntersectionObserver(e => { seenNow = e[0].isIntersecting; if (seenNow) ask(); }).observe(stage);

// ---------- geometry
let c, sn, se, ce, ox, oy, S;
const proj = (x, y, z = 0) => { const dx = x - cam.x, dy = y - cam.y; return [ox + S * (dx * c - dy * sn), oy - S * se * (dx * sn + dy * c) - S * ce * z]; };
const depth = (x, y) => (x - cam.x) * sn + (y - cam.y) * c;
const ring = (p, r) => { for (let i = 0; i < r.length; i += 2) i ? p.lineTo(r[i], r[i + 1]) : p.moveTo(r[i], r[i + 1]); p.closePath(); };
const shape = polys => { const p = new Path2D(); for (const q of polys) for (const r of Array.isArray(q[0]) ? q : [q]) ring(p, r); return p; };
const line = ls => { const p = new Path2D(); for (const r of ls) for (let i = 0; i < r.length; i += 2) i ? p.lineTo(r[i], r[i + 1]) : p.moveTo(r[i], r[i + 1]); return p; };
const pairs = a => { const o = []; for (let i = 0; i < a.length; i += 2) o.push([a[i], a[i + 1]]); return o; };
const ground = () => { const o = proj(0, 0); ctx.setTransform(dpr * S * c, -dpr * S * se * sn, -dpr * S * sn, -dpr * S * se * c, dpr * o[0], dpr * o[1]); };
const flat = () => ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
const poly = pts => { ctx.beginPath(); pts.forEach((q, i) => i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1])); ctx.closePath(); };

/** An outline pushed in (or out, if d is less than 0) by d: the eave's edge, and the line where a hipped roof comes together. */
const inset = (p, d) => p.map((v, i) => {
  const a = p[(i + p.length - 1) % p.length], b = p[(i + 1) % p.length], n = (u, w) => { const l = Math.hypot(w[0] - u[0], w[1] - u[1]) || 1; return [-(w[1] - u[1]) / l, (w[0] - u[0]) / l]; }, m = n(a, v), q = n(v, b), k = Math.max(.35, 1 + m[0] * q[0] + m[1] * q[1]);
  return [v[0] + d * (m[0] + q[0]) / k, v[1] + d * (m[1] + q[1]) / k];
});
function building(q, n) {
  let p = pairs(q[3]), a = 0; p.forEach((v, i) => { const w = p[(i + 1) % p.length]; a += v[0] * w[1] - w[0] * v[1]; }); if (a < 0) p.reverse(); a = Math.abs(a) / 2;
  const x = p.reduce((s, v) => s + v[0], 0) / p.length, y = p.reduce((s, v) => s + v[1], 0) / p.length;
  const walls = p.map((v, i) => { const w = p[(i + 1) % p.length], L = Math.hypot(w[0] - v[0], w[1] - v[1]) || 1, nx = (w[1] - v[1]) / L, ny = -(w[0] - v[0]) / L; return { a: v, b: w, L, nx, ny, lit: .84 + .2 * (nx * -.74 + ny * -.67) }; });
  const b = { n, kind: q[0], top: q[1] / 10, eave: q[2] / 10, p, x, y, a, walls, far: Math.hypot(x + 166, y + 410), house: a > 45 && a < 480 && p.length < 26, wall: WALLS[(n * 7 + (n >> 3)) % WALLS.length], tile: ROOFS[(n * 5 + (n >> 2)) % ROOFS.length] };
  if (a < 45) b.top = b.eave = Math.min(b.top, 2.6); // a shed
  b.edge = clamp(Math.min(x - P.frame[0], P.frame[2] - x, y - P.frame[1], P.frame[3] - y) / 260 - .15);
  if (b.house) { // small jogs go before the roof is folded
    let r = p.slice(); for (;;) { let low = 3, at = -1; r.forEach((v, i) => { const u = r[(i + r.length - 1) % r.length], w = r[(i + 1) % r.length], k = Math.abs((v[0] - u[0]) * (w[1] - u[1]) - (w[0] - u[0]) * (v[1] - u[1])) / 2; if (k < low) { low = k; at = i; } }); if (at < 0 || r.length < 5) break; r.splice(at, 1); }
    const per = r.reduce((s, v, i) => { const w = r[(i + 1) % r.length]; return s + Math.hypot(w[0] - v[0], w[1] - v[1]); }, 0), h = per / 2, wide = (h - Math.sqrt(Math.max(0, h * h - 4 * a))) / 2;
    b.eave = Math.min(b.eave, 6.2); b.top = clamp(b.top, b.eave + wide * .2, b.eave + wide * .38); // a tree over the roof can read as a steeple
    const good = q => q.every((v, i) => { const k = (i + 1) % q.length; return (q[k][0] - v[0]) * (r[k][0] - r[i][0]) + (q[k][1] - v[1]) * (r[k][1] - r[i][1]) > 0; }); let d = wide * .49; b.out = inset(r, -.45); b.in = inset(r, d); for (let i = 0; i < 6 && !good(b.in); i++) b.in = inset(r, d *= .72);
  }
  return b;
}
function setup() {
  B = P.buildings.map(building);
  const quiet = P.lanes.filter(l => l[0] === 1).map(l => pairs(l[1])), nearest = (x, y) => { let d = 1e9; for (const l of quiet) for (let i = 1; i < l.length; i++) { const [u, v] = [l[i - 1], l[i]], vx = v[0] - u[0], vy = v[1] - u[1], k = clamp(((x - u[0]) * vx + (y - u[1]) * vy) / (vx * vx + vy * vy || 1)); d = Math.min(d, Math.hypot(x - u[0] - vx * k, y - u[1] - vy * k)); } return d; };
  for (const b of B) if (b.house && b.far < 260) { let d = 1e9; for (const w of b.walls) { if (w.L < 3) continue; const k = nearest((w.a[0] + w.b[0]) / 2 + w.nx, (w.a[1] + w.b[1]) / 2 + w.ny); if (k < d) { d = k; b.front = w; } } }
  T = []; for (let i = 0; i < P.trees.length; i += 4) { const x = P.trees[i], y = P.trees[i + 1]; T.push({ x, y, r: P.trees[i + 2], h: P.trees[i + 3], c: LEAF[(i / 4 * 7) % LEAF.length], far: Math.hypot(x + 166, y + 410), tree: 1, edge: clamp(Math.min(x - P.frame[0], P.frame[2] - x, y - P.frame[1], P.frame[3] - y) / 260 - .15) }); }
  K = []; for (let i = 0; i < P.cars.length; i += 3) K.push({ car: 1, i: i / 3, x: P.cars[i], y: P.cars[i + 1], a: P.cars[i + 2], c: CARS[(i / 3 * 5) % CARS.length] });
  const close5 = pairs(P.now).filter(([x, y]) => Math.hypot(x - P.walk.at[0], y - P.walk.at[1]) < 300); G.kids = Array.from({ length: 50 }, (_, i) => close5[Math.floor(i * close5.length / 50)]).flat(); // five minutes is 309 m in a straight line, at the study's 1.34 m/s and 30% for corners
  const fine = B.filter(b => b.far < 420), shade = new Path2D();
  for (const b of fine) { const d = z => b.p.map(v => [v[0] + .5 * z, v[1] + .42 * z]), z = b.eave + .6, add = r => { let a = 0; r.forEach((v, i) => { const w = r[(i + 1) % r.length]; a += v[0] * w[1] - w[0] * v[1]; }); ring(shade, (a < 0 ? r.slice().reverse() : r).flat()); }; add(d(z)); for (const w of b.walls) add([w.a, w.b, [w.b[0] + .5 * z, w.b[1] + .42 * z], [w.a[0] + .5 * z, w.a[1] + .42 * z]]); }
  const of = k => line(P.lanes.filter(l => l[0] === k).map(l => l[1]));
  G = { ...G, shade, water: shape(P.water), parks: shape(P.parks), lots: shape(P.lots), curb: shape(P.curb), walks: shape(P.walks), drives: shape(P.drives), slow: of(1), fast: of(2), bus: line(P.bus.map(b => b[1])), ours: P.new_line.map(l => [line([l]), pairs(l).reduce((s, v, i, a) => i ? s + Math.hypot(v[0] - a[i - 1][0], v[1] - a[i - 1][1]) : 0, 0)]) };
  for (const i of P.far_off) { // when the new line, growing out from the supermarket, gets nearest this home
    let near = 1e9; P.new_line.forEach((l, n) => { let run = 0; pairs(l).forEach((v, j, a) => { if (j) run += Math.hypot(v[0] - a[j - 1][0], v[1] - a[j - 1][1]); const d = Math.hypot(B[i].x - v[0], B[i].y - v[1]); if (d < near) { near = d; B[i].served = Math.min(.98, run / G.ours[n][1]); } }); });
  }
  G.fill = P.fill.map(([x, y]) => ({ fill: 1, x, y })); for (const b of B) { const f = P.fill.find(([x, y]) => Math.abs(b.x - x) < 50 && Math.abs(b.y - y) < 50); if (f) b.under = f; }
}
function regionSetup() {
  let s = 7; const rnd = () => (s = s * 16807 % 2147483647) / 2147483647;
  G.dots = R.dots.map(([n, a]) => { const d = pairs(a); for (let i = d.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [d[i], d[j]] = [d[j], d[i]]; } const o = new Float32Array(d.length * 2); d.forEach((v, i) => { o[i * 2] = v[0] * 10; o[i * 2 + 1] = v[1] * 10; }); o.in = n; return o; });
  G.shore = shape(R.shore);
  { const [x0, y0, x1, y1] = R.frame; G.far = Math.max(...[x0, x1].flatMap(x => [y0, y1].map(y => Math.hypot(x, y)))) * 1.05; } // the opening spreads from the story's house to the farthest corner
  [G.net, G.net2] = [R.lines, R.lines2].map(l => l.map(a => { const q = pairs(a).map(v => [v[0] * 10, v[1] * 10]), p = new Path2D(); let L = 0; q.forEach((v, i) => { p[i ? 'lineTo' : 'moveTo'](...v); if (i) L += Math.hypot(v[0] - q[i - 1][0], v[1] - q[i - 1][1]); }); return [p, L]; }));
}

// ---------- the ground
function streets(k) {
  ground(); ctx.globalAlpha = k; ctx.lineCap = ctx.lineJoin = 'round';
  if (S > 5) { const r = Math.hypot(W, H / se) / S / 2, tone = night.matches ? ['#26372c', '#2c3f31'] : ['#c9dab8', '#e6eedd']; ctx.globalAlpha = k * ease(S, 5, 9); for (const t of [0, 1]) { ctx.strokeStyle = tone[t]; ctx.lineWidth = .075; ctx.beginPath(); for (let i = Math.floor((cam.x - r) / 1.7); i * 1.7 < cam.x + r; i++) for (let j = Math.floor((cam.y - r) / 1.7); j * 1.7 < cam.y + r; j++) { const n = Math.sin(i * 127.1 + j * 311.7) * 43758.5, f = n - Math.floor(n); if ((f > .5) !== !!t) continue; const x = i * 1.7 + f * 1.6, y = j * 1.7 + (f * 7 % 1) * 1.6; for (const [a, h] of [[-.17, .3], [0, .46], [.17, .3]]) { ctx.moveTo(x, y); ctx.lineTo(x + h * sn + a * c, y + h * c - a * sn); } } ctx.stroke(); } ctx.globalAlpha = k; }
  ctx.fillStyle = css(C.park); ctx.fill(G.parks, 'evenodd'); ctx.fillStyle = css(C.pond); ctx.fill(G.water, 'evenodd');
  ctx.fillStyle = css(mix(C.lot, C.lit, cam.lots)); ctx.fill(G.lots, 'evenodd');
  ctx.fillStyle = css(C.road); ctx.fill(G.curb, 'evenodd'); if (S > 3) { ctx.strokeStyle = css(C.walk); ctx.lineWidth = .32; ctx.stroke(G.curb); }
  if (S > .8) { ctx.globalAlpha = k * ease(S, .8, 1.6); ctx.fillStyle = css(C.walk); ctx.fill(G.walks, 'evenodd'); ctx.fillStyle = css(mix(C.walk, C.road, .35)); ctx.fill(G.drives, 'evenodd'); ctx.globalAlpha = k; }
  if (cam.quiet > .01) { ctx.globalAlpha = k * cam.quiet; ctx.strokeStyle = css(C.good); ctx.lineWidth = Math.max(8, 3.4 / S); ctx.stroke(G.slow); ctx.globalAlpha = k; }
  if (cam.bus > .01) { ctx.globalAlpha = k * cam.bus * .8; ctx.strokeStyle = css(C.blue); ctx.lineWidth = 2.6 / S; ctx.stroke(G.bus); ctx.globalAlpha = k; }
  if (cam.line > .01 && cam.ride > .01) for (const [col, w] of [[C.tag, 9.5], [C.blue, 6]]) { ctx.globalAlpha = k * cam.line; ctx.strokeStyle = css(col); ctx.lineWidth = w / S; ctx.lineCap = ctx.lineJoin = 'round'; for (const [p, L] of G.ours) { ctx.setLineDash([L * cam.ride, L * 2]); ctx.stroke(p); } ctx.setLineDash([]); ctx.lineCap = 'butt'; ctx.lineJoin = 'miter'; ctx.globalAlpha = k; }
  if (S > 2) { ctx.globalAlpha = k * .2 * ease(S, 2, 4); ctx.fillStyle = night.matches ? '#000' : '#22343a'; ctx.fill(G.shade, 'nonzero'); ctx.globalAlpha = k; }
  // the drawing ends where our layers end: let it go softly
  const [x0, y0, x1, y1] = P.frame, m = 260, base = css(C.lawn), none = css(C.lawn, 1, 0);
  for (const [ax, ay, bx, by, r] of [[x0, 0, x0 + m, 0, [x0 - 9, y0 - 9, m + 9, y1 - y0 + 18]], [x1, 0, x1 - m, 0, [x1 - m, y0 - 9, m + 9, y1 - y0 + 18]], [0, y0, 0, y0 + m, [x0 - 9, y0 - 9, x1 - x0 + 18, m + 9]], [0, y1, 0, y1 - m, [x0 - 9, y1 - m, x1 - x0 + 18, m + 9]]]) { const g = ctx.createLinearGradient(ax, ay, bx, by); g.addColorStop(0, base); g.addColorStop(.15, base); g.addColorStop(1, none); ctx.fillStyle = g; ctx.fillRect(...r); }
  if (cam.kids > .02 && S > 2) chalk(k * cam.kids);
  flat(); ctx.globalAlpha = 1;
}
const hue = b => { // a building's color when the whole neighborhood is in view
  let k = b.kind ? C.home : C.other;
  if (cam.park > 0 && b.kind && b.kind < 4) k = mix(k, b.kind === 1 || (b.kind === 2 && cam.grow > 0 && Math.min(...P.new_parks.map(p => Math.hypot(b.x - p[0], b.y - p[1]))) <= cam.grow * 900) ? C.good : C.miss, cam.park);
  if (cam.line > 0 && b.kind && b.kind < 4) k = mix(k, b.kind === 3 || (b.served !== undefined && cam.ride <= b.served) ? C.miss : C.good, cam.line); // 3 still has no park near
  if (cam.lots > 0) k = mix(k, b.kind ? C.ink : C.dull, cam.lots * (b.kind ? .8 : 1));
  return k;
};
function small(k) { // the neighborhood from above: every building at once, by color
  const by = new Map(), pad = 30;
  for (const b of B) { const q = proj(b.x, b.y); if (q[0] < -pad || q[0] > W + pad || q[1] < -pad || q[1] > H + pad) continue; const h = hue(b), key = h.map(v => v | 0).join() + '|' + Math.round(b.edge * 6); (by.get(key) || by.set(key, { h, e: Math.round(b.edge * 6) / 6, l: [] }).get(key)).l.push(b); }
  if (S < 2.1) { ctx.globalAlpha = k * .85; for (const col of LEAF) { ctx.beginPath(); for (const t of T) { if (t.c !== col || t.edge < .4 || t.r * S < .55) continue; const q = proj(t.x, t.y, t.h * .5); if (q[0] < 0 || q[0] > W || q[1] < 0 || q[1] > H) continue; ctx.moveTo(q[0] + t.r * S, q[1]); ctx.arc(q[0], q[1], t.r * S, 0, 7); } ctx.fillStyle = css(mix(mix(col, C.lawn, night.matches ? .55 : .35), C.lawn, cam.lots * .6 + (cam.park + cam.line) * .35 + cam.quiet * .3)); ctx.fill(); } }
  for (const { h, e, l } of by.values()) {
    ctx.globalAlpha = k * e; ctx.beginPath();
    for (const b of l) for (const w of b.walls) if (w.nx * sn + w.ny * c < 0) { const q = [proj(...w.a), proj(...w.b), proj(...w.b, b.top), proj(...w.a, b.top)]; q.forEach((v, i) => i ? ctx.lineTo(v[0], v[1]) : ctx.moveTo(v[0], v[1])); } // no closePath: a fill closes itself, and closing thousands in one path is what made this slow
    ctx.fillStyle = css(h, .74); ctx.fill(); ctx.beginPath();
    for (const b of l) for (let i = 0; i <= b.p.length; i++) { const v = b.p[i % b.p.length], q = proj(v[0], v[1], b.top); i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]); }
    ctx.fillStyle = css(h); ctx.fill(); if (!night.matches && S > .3) { ctx.strokeStyle = 'rgba(40,50,55,.28)'; ctx.lineWidth = .6; ctx.stroke(); }
  }
  ctx.globalAlpha = 1;
}

// ---------- up close: houses, trees, cars, people, each drawn from the back to the front
function side(w, z0, z1, u0 = 0, u1 = 1) { const at = u => [w.a[0] + (w.b[0] - w.a[0]) * u, w.a[1] + (w.b[1] - w.a[1]) * u], p = at(u0), q = at(u1); for (const [i, v] of [proj(...p, z0), proj(...q, z0), proj(...q, z1), proj(...p, z1)].entries()) i ? ctx.lineTo(v[0], v[1]) : ctx.moveTo(v[0], v[1]); ctx.closePath(); }
function house(b) {
  const z = b.house ? b.eave : b.top, detail = S > 2.4, wall = b.kind || b.house ? b.wall : [214, 212, 206];
  for (const w of b.walls) {
    if (w.nx * sn + w.ny * c >= -.01) continue;
    ctx.beginPath(); side(w, 0, z); ctx.fillStyle = lamp(wall, w.lit); ctx.fill();
    if (!detail || w.L < 2.4) continue;
    const n = Math.max(1, Math.floor(w.L / 3.3)), up = z > 4.6 ? [[.9, 2.1], [3.6, 4.7]] : [[.9, Math.min(2.1, z - .35)]], door = w === b.front ? n >> 1 : -1;
    for (const [lo, hi] of up) for (let j = 0; j < n; j++) { const m = (j + .5) / n; if (j === door && lo < 1) { ctx.beginPath(); side(w, .2, 2.15, m - .5 / w.L, m + .5 / w.L); ctx.fillStyle = lamp(DOORS[b.n % DOORS.length]); ctx.fill(); ctx.beginPath(); side(w, 0, .2, m - .9 / w.L, m + .9 / w.L); ctx.fillStyle = lamp([205, 200, 190]); ctx.fill(); continue; }
      ctx.beginPath(); side(w, lo - .1, hi + .1, m - .72 / w.L, m + .72 / w.L); ctx.fillStyle = lamp([250, 249, 244]); ctx.fill(); ctx.beginPath(); side(w, lo, hi, m - .6 / w.L, m + .6 / w.L); ctx.fillStyle = night.matches && (b.n + j * 3) % 4 ? css(C.glass) : night.matches ? '#20262c' : css(C.glass); ctx.fill(); }
  }
  if (!b.house) { poly(b.p.map(v => proj(...v, z))); ctx.fillStyle = lamp([228, 226, 220]); ctx.fill(); ctx.lineWidth = .8; ctx.strokeStyle = 'rgba(40,45,50,.3)'; ctx.stroke(); return; }
  const o = b.out, i2 = b.in, n = o.length, sides = o.map((v, i) => { const w = o[(i + 1) % n], L = Math.hypot(w[0] - v[0], w[1] - v[1]) || 1; return { i, d: depth((v[0] + w[0]) / 2, (v[1] + w[1]) / 2), lit: .95 + .2 * ((w[1] - v[1]) / L * -.74 + -(w[0] - v[0]) / L * -.67) }; }).sort((p, q) => q.d - p.d);
  for (const { i, lit } of sides) { const k = (i + 1) % n; poly([proj(...o[i], z - .12), proj(...o[k], z - .12), proj(...i2[k], b.top), proj(...i2[i], b.top)]); ctx.fillStyle = lamp(b.tile, lit); ctx.fill(); if (S > 1.5) { ctx.strokeStyle = lamp(b.tile, lit * .86); ctx.lineWidth = .7; ctx.stroke(); } }
  poly(i2.map(v => proj(...v, b.top))); ctx.fillStyle = lamp(b.tile, 1.04); ctx.fill();
}
function tree(t) {
  const q = proj(t.x, t.y), r = t.r * S, h = t.h * S * ce, cy = q[1] - Math.max(h - r * .75, h * .55), big = S > 2.4;
  if (big) { ctx.fillStyle = `rgba(20,40,35,${night.matches ? .3 : .16})`; const s = proj(t.x + t.h * .28, t.y + t.h * .24); ctx.beginPath(); ctx.ellipse(s[0], s[1], r, r * se, 0, 0, 7); ctx.fill(); ctx.strokeStyle = lamp([107, 87, 68]); ctx.lineWidth = Math.max(1, t.r * .11 * S); ctx.beginPath(); ctx.moveTo(q[0], q[1]); ctx.lineTo(q[0], cy); ctx.stroke(); }
  if (!big) { ctx.fillStyle = lamp(t.c, .92); ctx.beginPath(); ctx.arc(q[0], cy, r, 0, 7); ctx.fill(); return; }
  const puff = (k, dx, dy, size, lit) => { ctx.beginPath(); for (let j = 0; j < 8; j++) { const a = j * TAU / 8 + t.x, f = .5 + .16 * Math.sin(t.y * 3 + j * 2.3), x = q[0] + dx * r + Math.cos(a) * r * f * k, y = cy + dy * r + Math.sin(a) * r * f * k * .82; ctx.moveTo(x + r * size, y); ctx.arc(x, y, r * size, 0, 7); } ctx.fillStyle = lamp(t.c, lit); ctx.fill(); };
  puff(1, 0, .04, .5, .8); puff(.86, -.07, -.09, .42, 1); puff(.55, -.17, -.24, .3, 1.16);
}
function block(x, y, a, l, w, z0, z1, col, lit = 1) { // a box lying along a
  const u = [Math.cos(a), Math.sin(a)], v = [-u[1], u[0]], p = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => [x + u[0] * l / 2 * i + v[0] * w / 2 * j, y + u[1] * l / 2 * i + v[1] * w / 2 * j]);
  p.forEach((q, i) => { const r = p[(i + 1) % 4], L = Math.hypot(r[0] - q[0], r[1] - q[1]), nx = (r[1] - q[1]) / L, ny = -(r[0] - q[0]) / L; if (nx * sn + ny * c >= 0) return; poly([proj(...q, z0), proj(...r, z0), proj(...r, z1), proj(...q, z1)]); ctx.fillStyle = lamp(col, lit * (.8 + .16 * (nx * -.74 + ny * -.67))); ctx.fill(); });
  poly(p.map(q => proj(...q, z1))); ctx.fillStyle = lamp(col, lit); ctx.fill();
}
function car(k) {
  const a = k.i < 0 ? cam.drive : clamp(cam.cars * K.length - k.i); if (a <= 0) return; ctx.globalAlpha *= a;
  if (S < 2.4) block(k.x, k.y, k.a, 4.5, 1.8, 0, 1.3, k.c);
  else { poly([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => proj(k.x + .45 + Math.cos(k.a) * 2.3 * i - Math.sin(k.a) * .95 * j, k.y + .38 + Math.sin(k.a) * 2.3 * i + Math.cos(k.a) * .95 * j))); ctx.fillStyle = 'rgba(15,25,30,.24)'; ctx.fill(); block(k.x, k.y, k.a, 4.5, 1.8, .1, .92, k.c); block(k.x - Math.cos(k.a) * .2, k.y - Math.sin(k.a) * .2, k.a, 2.5, 1.55, .92, 1.42, [60, 74, 84], 1); block(k.x - Math.cos(k.a) * .2, k.y - Math.sin(k.a) * .2, k.a, 2, 1.45, 1.42, 1.46, k.c, 1.05); }
  ctx.globalAlpha /= a || 1;
}
/** Somebody: tall in meters, turned a way, legs at phase g (or sitting). */
function person(x, y, z, tall, i, g = 0, o = {}) {
  tall *= 1.25; // a little larger than life, so you can see them
  const q = proj(x, y, z), g0 = proj(x, y), u = S * tall, lift = Math.max(ce, .6), shirt = SHIRT[i % SHIRT.length], skin = SKIN[(i * 5 + 2) % SKIN.length], pants = PANTS[(i * 3) % PANTS.length], sit = o.sit;
  ctx.fillStyle = 'rgba(15,25,30,.24)'; ctx.beginPath(); ctx.ellipse(g0[0] + u * .08, g0[1], u * .24, u * .11, 0, 0, 7); ctx.fill();
  const X = q[0], hip = q[1] - u * (sit ? .2 : .42) * lift, neck = hip - u * .33 * lift, sw = Math.sin(g) * u * .17; ctx.lineCap = 'round';
  const limb = (x0, y0, x1, y1, w, col) => { ctx.strokeStyle = lamp(col); ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke(); };
  if (sit) { limb(X, hip, X + u * .24, hip + u * .04, u * .13, pants); limb(X + u * .24, hip + u * .04, X + u * .26, q[1], u * .1, pants); }
  else { limb(X - u * .05, hip, X - u * .06 + sw, q[1], u * .115, pants); limb(X + u * .05, hip, X + u * .06 - sw, q[1], u * .115, pants); }
  const arm = o.arms || [[-.2 - Math.sin(g) * .1, .22], [.2 + Math.sin(g) * .1, .22]];
  limb(X - u * .1, neck + u * .04, X + arm[0][0] * u, neck + arm[0][1] * u, u * .085, skin); limb(X, hip, X, neck + u * .07, u * .25, shirt); limb(X + u * .1, neck + u * .04, X + arm[1][0] * u, neck + arm[1][1] * u, u * .085, skin);
  const r = u * .135, hy = neck - r * .85; ctx.fillStyle = lamp(skin); ctx.beginPath(); ctx.arc(X, hy, r, 0, 7); ctx.fill(); ctx.fillStyle = lamp([[38, 28, 24], [92, 58, 34], [30, 26, 30], [168, 120, 62]][i % 4]); ctx.beginPath(); ctx.arc(X, hy - r * .12, r * 1.06, Math.PI * .95, TAU * 1.02); ctx.fill();
}
/** Why nobody's playing yet: every few seconds, somebody drives through. */
function traffic(t) {
  const l = G.road ||= (() => { const p = pairs(P.block), d = [0]; let mid = 0, low = 1e9; for (let i = 1; i < p.length; i++) { const [a, b] = [p[i - 1], p[i]], L = Math.hypot(b[0] - a[0], b[1] - a[1]); for (let k = 0; k < 1; k += .05) { const h = Math.hypot(a[0] + (b[0] - a[0]) * k - STREET.x, a[1] + (b[1] - a[1]) * k - STREET.y); if (h < low) { low = h; mid = d[i - 1] + L * k; } } d.push(d[i - 1] + L); } return { p, d, mid, L: d.at(-1) }; })();
  const trip = Math.floor(t / 10), way = trip % 2 ? 1 : -1, u = clamp(l.mid + way * ((t % 10) * 9 - 45), 0, l.L), i = Math.max(1, l.d.findIndex(v => v >= u)), a = l.p[i - 1], b = l.p[i], r = (u - l.d[i - 1]) / (l.d[i] - l.d[i - 1] || 1), g = Math.atan2(b[1] - a[1], b[0] - a[0]); // 20 miles an hour, as posted
  return { car: 1, i: -1, x: a[0] + (b[0] - a[0]) * r + Math.sin(g) * 1.7 * way, y: a[1] + (b[1] - a[1]) * r - Math.cos(g) * 1.7 * way, a: g, c: CARS[(trip * 3 + 3) % CARS.length] };
}
/** What each game adds to the picture, as things with a place, so a ball can pass behind a friend. */
function games(t) {
  const out = []; let id = 0; const put = (x, y, f) => out.push({ x, y, f });
  for (const [game, n, x, y, u] of P.play) {
    const q = u + (game === 'rope' ? Math.PI / 2 : 0), e = [Math.cos(q), Math.sin(q)], at = (a, b) => [x + e[0] * a - e[1] * b, y + e[1] * a + e[0] * b], k0 = id; id += n;
    if (game === 'ball') { const p = [...Array(n)].map((_, i) => at(Math.cos(i * TAU / n) * 4.6 + .25 * Math.sin(t * 2 + i), Math.sin(i * TAU / n) * 2.6)), beat = t / 1.15, i = Math.floor(beat), f = beat - i, a = p[i * 2 % n], b = p[(i + 1) * 2 % n], bx = a[0] + (b[0] - a[0]) * f, by = a[1] + (b[1] - a[1]) * f;
      p.forEach((v, j) => put(...v, () => person(...v, 0, 1.28 + (j % 3) * .1, k0 + j, 0, { arms: [[-.24, -.02], [.24, -.02]] })));
      put(bx, by, () => { const q = proj(bx, by, 1 + 4.5 * f * (1 - f)); ctx.fillStyle = lamp([232, 84, 46]); ctx.beginPath(); ctx.arc(q[0], q[1], Math.max(1.5, .19 * S), 0, 7); ctx.fill(); }); }
    if (game === 'rope') { const a = at(-2.6, 0), b = at(2.6, 0), w = t * 5.2; put(...a, () => person(...a, 0, 1.34, k0, 0, { arms: [[-.2, .2], [.3, .02]] })); put(...b, () => person(...b, 0, 1.38, k0 + 1, 0, { arms: [[-.3, .02], [.2, .2]] }));
      for (let j = 2; j < n; j++) { const v = at((j - 1 - (n - 1) / 2) * 1.05, 0), hop = Math.max(0, -Math.cos(w)) * .42; put(...v, () => person(...v, hop, 1.22 + (j % 2) * .1, k0 + j, 0)); }
      put(...at(0, Math.sin(w) < 0 ? -.3 : .3), () => { ctx.strokeStyle = lamp([250, 240, 210]); ctx.lineWidth = Math.max(1, .06 * S); ctx.beginPath(); for (let j = 0; j <= 14; j++) { const m = j / 14, r = Math.sin(m * Math.PI) * 1.05, v = at(-2.3 + 4.6 * m, Math.sin(w) * r * .8), q = proj(...v, .95 + Math.cos(w) * r * .9); j ? ctx.lineTo(...q) : ctx.moveTo(...q); } ctx.stroke(); }); }
    if (game === 'chalk') for (let j = 0; j < n; j++) { const v = at((j - (n - 1) / 2) * 2.2, (j % 2 ? -1 : 1) * 1.25); put(...v, () => person(...v, 0, 1.2, k0 + j, 0, { sit: 1, arms: [[-.12, .24], [.26 + .04 * Math.sin(t * 5 + j), .3]] })); }
    if (game === 'hop') for (let j = 0; j < n; j++) { const go = j === 0, m = (t * .55) % 1, v = go ? at(-3 + 6 * m, 0) : at(-3.9 - j * .85, .35 * (j % 2 ? 1 : -1)), z = go ? Math.abs(Math.sin(m * Math.PI * 7)) * .32 : 0; put(...v, () => person(...v, z, 1.18 + j * .05, k0 + j, 0, go ? { arms: [[-.28, .02], [.28, .02]] } : {})); }
    if (game === 'tag') for (let j = 0; j < n; j++) { const a = t * .95 + j * TAU / n + (j ? 0 : .5), v = at(Math.cos(a) * 6.2 + Math.sin(a * 2.3 + j) * .7, Math.sin(a) * 2.5 + Math.cos(a * 1.7 + j) * .45); put(...v, () => person(...v, 0, 1.2 + (j % 3) * .1, k0 + j, t * 11 + j)); }
    if (game === 'bikes') for (let j = 0; j < n; j++) { const a = t * .32 + j * 1.35, m = Math.sin(a) * 15, v = at(m, (Math.cos(a) > 0 ? 1.7 : -1.7) + j * .25), way = Math.cos(a) > 0 ? 1 : -1; put(...v, () => bike(...v, u, way, k0 + j, t)); }
  }
  for (let i = 0; i < P.kerbside.length; i += 3) { const [x, y, u] = P.kerbside.slice(i, i + 3), j = i / 3, sit = j % 3 !== 2; put(x, y, () => { if (sit) block(x, y, u, .62, .6, .3, .38, SHIRT[(j * 3 + 1) % SHIRT.length]); person(x, y, sit ? .34 : 0, 1.68, j * 3 + 1, 0, sit ? { sit: 1 } : {}); }); }
  return out;
}
function bike(x, y, u, way, i, t) {
  const a = [x + Math.cos(u) * .5, y + Math.sin(u) * .5], b = [x - Math.cos(u) * .5, y - Math.sin(u) * .5], wheel = Math.abs(Math.cos(u - cam.th)), r = .3 * S;
  ctx.strokeStyle = lamp(C === DAY ? [40, 48, 54] : [190, 200, 205]); ctx.lineWidth = Math.max(1, .06 * S);
  for (const v of [a, b]) { const q = proj(...v, .3); ctx.beginPath(); ctx.ellipse(q[0], q[1], Math.max(.9, r * Math.max(.3, wheel)), r, 0, 0, 7); ctx.stroke(); }
  const p = proj(...a, .32), q = proj(...b, .32), m = proj(x, y, .72); ctx.strokeStyle = lamp(SHIRT[(i * 3 + 1) % SHIRT.length]); ctx.lineWidth = Math.max(1.2, .09 * S); ctx.beginPath(); ctx.moveTo(...p); ctx.lineTo(...m); ctx.lineTo(...q); ctx.stroke(); const d = Math.sign((p[0] - q[0]) * way) || 1;
  person(x, y, .42, 1.22, i, t * 6 * way, { arms: [[.26 * d, .2], [.3 * d, .18]] });
}
function chalk(k) { // drawn on the road itself
  ctx.lineCap = 'round'; ctx.lineWidth = .09; const col = ['#ff8fb1', '#ffe27a', '#8fd6ff', '#b6f09a', '#ffffff'];
  for (const [game, n, x, y, u] of P.play) {
    if (game !== 'chalk' && game !== 'hop') continue; ctx.save(); ctx.translate(x, y); ctx.rotate(u); ctx.globalAlpha = k * .95;
    if (game === 'hop') { ctx.strokeStyle = '#fff'; ctx.beginPath(); [0, 1, 2, 2, 3, 4, 4, 5].forEach((r, i, a) => { const two = a.filter(v => v === r).length > 1, w = a.indexOf(r) === i; ctx.rect(-3 + r, two ? (w ? 0 : -.95) : -.48, .92, .92); }); ctx.stroke(); }
    else for (let j = 0; j < n + 1; j++) { ctx.save(); ctx.translate((j - n / 2) * 2, j % 2 ? .35 : -.35); ctx.strokeStyle = col[j % 5]; ctx.beginPath();
      if (j % 4 === 0) { ctx.arc(0, 0, .42, 0, 7); for (let i = 0; i < 9; i++) { const a = i * TAU / 9; ctx.moveTo(Math.cos(a) * .56, Math.sin(a) * .56); ctx.lineTo(Math.cos(a) * .85, Math.sin(a) * .85); } }
      if (j % 4 === 1) for (let i = 0; i < 6; i++) { const a = i * TAU / 6; ctx.moveTo(Math.cos(a) * .4 + .25, Math.sin(a) * .4); ctx.arc(Math.cos(a) * .4, Math.sin(a) * .4, .25, 0, 7); }
      if (j % 4 === 2) { ctx.rect(-.6, -.6, 1.2, .9); ctx.moveTo(-.75, .3); ctx.lineTo(0, .95); ctx.lineTo(.75, .3); ctx.rect(-.15, -.6, .32, .5); }
      if (j % 4 === 3) for (let i = 0; i <= 10; i++) { const a = -Math.PI / 2 + i * TAU / 10, r = i % 2 ? .32 : .8; i ? ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r) : ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
      ctx.stroke(); ctx.restore(); }
    ctx.restore();
  }
}
/** Where the plan puts homes: a block around a court, four floors, over and beside the stores. It marks the place; it isn't a design. */
function fresh(f, k) {
  const z = 13 * cam.rise, a = 44, b = 27, sq = r => [[-r, -r], [r, -r], [r, r], [-r, r]].map(v => [f.x + v[0], f.y + v[1]]), o = sq(a), i2 = sq(b), face = (p, q, nx, ny) => { ctx.beginPath(); const w = { a: p, b: q, L: 1 }; side(w, 0, z); ctx.fillStyle = css(C.fresh, (.72 + .16 * (nx * -.74 + ny * -.67))); ctx.fill(); ctx.strokeStyle = css(C.fresh, .5); ctx.lineWidth = .5; if (S > .25) for (let j = 1; j < 4; j++) { const u = proj(...p, z * j / 4), v = proj(...q, z * j / 4); ctx.beginPath(); ctx.moveTo(...u); ctx.lineTo(...v); ctx.stroke(); } };
  ctx.globalAlpha = k * clamp(cam.rise * 3); poly(i2.map(v => proj(...v))); ctx.fillStyle = css(C.park); ctx.fill();
  const N = [[0, -1], [1, 0], [0, 1], [-1, 0]]; N.forEach(([nx, ny], j) => { if (nx * sn + ny * c > 0) face(i2[j], i2[(j + 1) % 4], -nx, -ny); });
  N.forEach(([nx, ny], j) => { if (nx * sn + ny * c < 0) face(o[j], o[(j + 1) % 4], nx, ny); });
  ctx.beginPath(); for (const r of [o, i2]) { r.forEach((v, j) => { const q = proj(...v, z); j ? ctx.lineTo(...q) : ctx.moveTo(...q); }); ctx.closePath(); } ctx.fillStyle = css(C.fresh); ctx.fill('evenodd'); ctx.globalAlpha = 1;
}
function close(k) {
  const pad = 30 + 16 * S, list = [], on = (o, extra = 0) => { const q = proj(o.x, o.y); if (q[0] < -pad || q[0] > W + pad || q[1] < -pad || q[1] > H + pad + extra) return; o.d = depth(o.x, o.y); list.push(o); };
  const over = S >= 1.1;
  if (over) { for (const b of B) on(b); for (const t of T) on(t, 20 * S); if (cam.cars > 0) for (const q of K) on(q); }
  if (cam.drive > .02 && S > 2) on(traffic(still.matches ? 4.4 : performance.now() / 1000));
  if (cam.kids > .02 && S > 2) for (const g of games(still.matches ? 3.3 : performance.now() / 1000)) on(g);
  list.sort((a, b) => b.d - a.d);
  for (const o of list) { ctx.globalAlpha = k * (o.edge ?? 1) * (o.f ? cam.kids : 1); if (o.tree) tree(o); else if (o.car) car(o); else if (o.f) o.f(); else house(o); }
  ctx.globalAlpha = 1;
}
const dots = (a, n, size, color) => { ctx.fillStyle = color; ctx.beginPath(); const h = size / 2; for (let i = 0; i < n * 2; i += 2) { const q = proj(a[i], a[i + 1]); if (q[0] < -4 || q[0] > W + 4 || q[1] < -4 || q[1] > H + 4) continue; ctx.rect(q[0] - h, q[1] - h, size, size); } ctx.fill(); };

// ---------- the region, and Ghent
function region(k) {
  const size = clamp(92 * S, 1.15, 3.4), d = G.dots, grey = mix(C.dot, C.dull, cam.pass);
  if (opening < 1) { const r2 = (opening * G.far) ** 2; ctx.fillStyle = css(C.dot, 1, k); ctx.beginPath(); for (const a of d) if (a.in[0] > -2) for (let i = 0; i < a.length; i += 2) { const x = a[i], y = a[i + 1]; if (x * x + y * y > r2) continue; const q = proj(x, y); ctx.rect(q[0], q[1], size, size); } ctx.fill(); return; }
  if (cam.lines > .01) { ctx.save(); ground(); const [x0, y0, x1, y1] = R.frame; ctx.beginPath(); ctx.rect(x0, y0, x1 - x0, y1 - y0); ctx.clip(); ctx.lineCap = ctx.lineJoin = 'round'; ctx.lineWidth = (W < 600 ? 1.3 : 1.8) / S; for (const [net, a] of [[G.net, 1 - cam.then], [G.net2, cam.then]]) { if (a < .01) continue; ctx.strokeStyle = css(C.blue, 1, k * a * .8); for (const [p, L] of net) { if (cam.lines < .6) ctx.setLineDash([L * cam.lines / .6, L * 2]); ctx.stroke(p); } } ctx.restore(); flat(); }
  for (const a of d) { // each group of dots moves up the scale as its moment comes: with the buses, then with the neighbors
    const [t, b, p] = a.in, n = a.length / 2; if (t === -1) { dots(a, n, size, css(grey, 1, k)); continue; }
    if (t === -2) { if (cam.then > .01) dots(a, Math.round(n * cam.then), size, css(reach(p), 1, k)); continue; }
    dots(a, n, size, css(mix(C.dot, reach(t + (b - t) * cam.near + (p - b) * cam.then), cam.pass), 1, k));
  }
}
function edge() { // the count stops at a line on the map; let it go softly instead
  ground();
    const [x0, y0, x1, y1] = R.frame, m = 2600, none = css(C.water, 1, 0), b = css(C.water); for (const [ax, ay, bx, by, r] of [[x0, 0, x0 + m, 0, [x0 - 400, y0 - 400, m + 400, y1 - y0 + 800]], [x1, 0, x1 - m, 0, [x1 - m, y0 - 400, m + 400, y1 - y0 + 800]], [0, y0, 0, y0 + m, [x0 - 400, y0 - 400, x1 - x0 + 800, m + 400]], [0, y1, 0, y1 - m, [x0 - 400, y1 - m, x1 - x0 + 800, m + 400]]]) { const g = ctx.createLinearGradient(ax, ay, bx, by); g.addColorStop(0, b); g.addColorStop(.1, b); g.addColorStop(1, none); ctx.fillStyle = g; ctx.fillRect(...r); } flat();
}
const USES = { outside: null, home: ['#8b93a0', '#8f98a4'], civic: ['#b9b3c9', '#6f6a86'], shop: ['#f2c63a', '#d0a32f'], fresh: ['#d9641e', '#e8864a'], walk: ['#f0e6d2', '#5b564b'], green: ['#4f9d5b', '#2f7a48'], yard: ['#a9d29b', '#47704b'], bus: ['#4d86cf', '#5f97dc'], street: ['#c6cacf', '#4a5158'], parking: ['#9aa0a7', '#6b737b'], water: ['#b5d6e6', '#16394b'] };
const useOf = { homes: 'home', new_homes: 'fresh', shops: 'shop', civic: 'civic', walk: 'walk', green_public: 'green', green_private: 'yard', bus: 'bus', street: 'street', parking: 'parking', water: 'water' };
const pics = {};
function paint() { // the two Ghent pictures hold a number for each use; give each its color
  for (const n of ['today', 'car-free']) { const im = pics[n]; if (!im || !R) continue; const o = new OffscreenCanvas(im.width, im.height), g = o.getContext('2d'); g.drawImage(im, 0, 0); const d = g.getImageData(0, 0, o.width, o.height), p = d.data, look = R.ghent.keys.map(k => { const u = USES[useOf[k]]; return u ? rgb(u[night.matches ? 1 : 0]) : null; });
    for (let i = 0; i < p.length; i += 4) { const q = look[Math.round(p[i] / 20)]; if (q) { p[i] = q[0]; p[i + 1] = q[1]; p[i + 2] = q[2]; p[i + 3] = 255; } else p[i + 3] = 0; }
    g.putImageData(d, 0, 0); G[n] = o; }
}
function ghent(k) {
  const g = R.ghent, f = cam.free; ground(); ctx.imageSmoothingEnabled = true;
  for (const [n, a] of [['today', 1], ['car-free', f]]) if (G[n] && a > 0) { ctx.save(); ctx.globalAlpha = k * a; ctx.translate(g.x, g.y); ctx.scale(1, -1); ctx.drawImage(G[n], 0, 0, g.w, g.h); ctx.restore(); }
  flat(); const at = a => { const o = new Float32Array(a.length); for (let i = 0; i < a.length; i += 2) { o[i] = g.x + a[i]; o[i + 1] = g.y - a[i + 1]; } return o; };
  G.folk ||= [at(g.people), at(g.more), at(g.cars)]; const size = clamp(2.5 * S, .9, 2.4), ink = night.matches ? [240, 242, 244] : [24, 28, 32];
  dots(G.folk[2], Math.round(g.cars.length / 2 * (1 - f)), size * 1.35, css(C.lit, 1, k)); dots(G.folk[0], g.people.length / 2, size, css(ink, 1, k)); dots(G.folk[1], Math.round(g.more.length / 2 * f), size, css([255, 255, 255], 1, k));
}

// ---------- four homes, opened up. A made-up building, not one in Ghent
function fourplex() {
  const hues4 = [rgb('#f2b84b'), rgb('#e9825a'), rgb('#6fb3a2'), rgb('#7fa3d8')], wide = 13, deep = 15, x0 = -wide / 2, y0 = -deep / 2, tags = [];
  ground(); ctx.fillStyle = css(C.lawn); ctx.beginPath(); ctx.ellipse(0, 0, 21, 19, 0, 0, 7); ctx.fill(); ctx.fillStyle = css(C.walk); ctx.fillRect(-21, -17.5, 42, 2.6); ctx.fillRect(-1, -15, 2, 8); ctx.globalAlpha = .2; ctx.fillStyle = '#10201c'; ctx.fillRect(x0 + 1.6, y0 + 1.4, wide, deep); ctx.globalAlpha = 1; flat();
  const box = (x, y, w, d, z0, z1, col) => block(x + w / 2, y + d / 2, 0, w, d, z0, z1, col);
  for (const t of [[-13, 6, 3, 9], [12.5, 8, 2.6, 8]]) tree({ x: t[0], y: t[1], r: t[2], h: t[3], c: LEAF[1] });
  const cells = (z, a, b) => { const order = c * 1 > 0 && sn < 0 ? [1, 0] : [0, 1]; for (const j of sn < 0 ? [0, 1] : [1, 0]) { const col = [a, b][j], x = x0 + j * wide / 2; box(x + .06, y0, wide / 2 - .12, deep, z, z + 3, col); windows(x + .06, y0, wide / 2 - .12, deep, z, j); const q = proj(x + wide / 4, y0, z + 1.5), e = proj(j ? x0 + wide : x0, y0, z + 1.6); tags.push([e, j, q]); } };
  const windows = (x, y, w, d, z, j) => { const front = { a: [x, y], b: [x + w, y], L: w }; for (const u of [.24, .76]) { ctx.beginPath(); side(front, z + .8, z + 2.3, u - .1, u + .1); ctx.fillStyle = css(C.glass, 1, .85); ctx.fill(); } if (z < 1) { ctx.beginPath(); side(front, z, z + 2.2, .43, .57); ctx.fillStyle = lamp(DOORS[j * 2]); ctx.fill(); } const s = sn < 0 ? { a: [x + w, y], b: [x + w, y + d], L: d } : { a: [x, y + d], b: [x, y], L: d }; if ((sn < 0) === (j === 1)) for (const u of [.15, .38, .62, .85]) { ctx.beginPath(); side(s, z + .8, z + 2.3, u - .05, u + .05); ctx.fillStyle = css(C.glass, 1, .7); ctx.fill(); } };
  cells(0, hues4[0], hues4[1]); box(x0 - .1, y0 - .1, wide + .2, deep + .2, 3, 3.2, [235, 230, 220]);
  cells(3.2, hues4[2], hues4[3]); box(x0 - .1, y0 - .1, wide + .2, deep + .2, 6.2, 6.4, [235, 230, 220]);
  const o = [[x0 - .5, y0 - .5], [-x0 + .5, y0 - .5], [-x0 + .5, -y0 + .5], [x0 - .5, -y0 + .5]], r = [[0, y0 + 5.5], [0, y0 + 5.5], [0, -y0 - 5.5], [0, -y0 - 5.5]], z = 6.4;
  for (const i of [2, sn < 0 ? 3 : 1, 0, sn < 0 ? 1 : 3]) { poly([proj(...o[i], z), proj(...o[(i + 1) % 4], z), proj(...r[(i + 1) % 4], z + 3.2), proj(...r[i], z + 3.2)]); ctx.fillStyle = lamp([122, 108, 98], [.95, .84, .8, 1.06][i]); ctx.fill(); }
  const rent = cam.paid > .5 ? '$850' : '$1,470'; for (const [, , q] of tags) tag(rent, q[0], q[1], 'center', 1.15);
}

// ---------- words on the drawing
function tag(text, x, y, align = 'center', big = 1, pin) {
  const px = (W < 600 ? 13 : 15) * big; ctx.font = `700 ${px}px "Public Sans", system-ui, sans-serif`; const w = ctx.measureText(text).width + 14, h = px * 1.6;
  let x0 = align === 'left' ? x : align === 'right' ? x - w : x - w / 2; x0 = clamp(x0, 6, Math.max(6, W - w - 6)); y = clamp(y, h / 2 + 6, H - h / 2 - 6);
  if (pin) { ctx.strokeStyle = css(C.ink); ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(...pin); ctx.lineTo(clamp(pin[0], x0, x0 + w), y + (pin[1] > y ? h / 2 : -h / 2)); ctx.stroke(); }
  ctx.fillStyle = css(C.tag, 1, .93); ctx.beginPath(); ctx.roundRect(x0, y - h / 2, w, h, 4); ctx.fill(); ctx.fillStyle = css(C.ink); ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillText(text, x0 + 7, y + px * .06);
}
const over = text => tag(text, W / 2, W < 600 ? 20 : 30);
const spot = (x, y, r = 6, col = C.miss) => { const q = proj(x, y, 0); ctx.beginPath(); ctx.arc(q[0], q[1], r, 0, 7); ctx.fillStyle = css(col); ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = css(C.tag); ctx.stroke(); return q; };
const circle = (x, y, r, k, col, dash) => { if (k <= .01) return; ctx.globalAlpha = k; ctx.setLineDash(dash ? [8, 6] : []); ctx.strokeStyle = css(col); ctx.lineWidth = 2.5; ctx.beginPath(); for (let i = 0; i <= 90; i++) { const q = proj(x + Math.cos(i * TAU / 90) * r, y + Math.sin(i * TAU / 90) * r); i ? ctx.lineTo(...q) : ctx.moveTo(...q); } ctx.stroke(); ctx.setLineDash([]); ctx.globalAlpha = 1; };
const key = () => { // nine steps, and what the two ends mean
  const u = W < 600 ? 13 : 17, px = W < 600 ? 13 : 14, a = 'reaches none', b = 'all eight'; ctx.font = `600 ${px}px "Public Sans", system-ui, sans-serif`; const wa = ctx.measureText(a).width, wb = ctx.measureText(b).width, w = wa + wb + u * 9 + 32, h = u + 14, x = W / 2 - w / 2, y = (W < 600 ? 20 : 30) + 22;
  ctx.fillStyle = css(C.tag, 1, .93); ctx.beginPath(); ctx.roundRect(x, y, w, h, 4); ctx.fill(); ctx.fillStyle = css(C.ink); ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillText(a, x + 8, y + h / 2 + 1); ctx.fillText(b, x + w - wb - 8, y + h / 2 + 1);
  for (let n = 0; n < 9; n++) { ctx.fillStyle = css(reach(n)); ctx.fillRect(x + 16 + wa + n * u, y + 7, u - 1, u); }
};
const week = (a, b, k) => `${Math.round(Math.round(a) + (Math.round(b) - Math.round(a)) * k)} in 100 can do the whole week without a car`; // as measured: region.json
const LABELS = {
  park: () => { const t = proj(176, -1266); tag('the park today', ...t); if (cam.grow > .15) for (const p of P.new_parks) { const n = spot(...p, 7, C.good); tag('a new park', n[0], n[1] - 26, 'center', 1, n); } },
  line: () => { const g = spot(...P.store, 7, C.good); tag('the supermarket', g[0], g[1] - 26, 'center', 1, g); if (cam.ride > .9) { const l = pairs(P.new_line[1]), q = proj(...l[Math.round(l.length * .72)]); tag('the new bus', q[0], q[1] + (W < 600 ? 24 : 30), 'center', 1, q); } },
  four: () => { over(week(R.places[8][0], R.places[8][1], cam.near)); key(); },
  region: () => { over(week(R.places[8][1], R.places[8][2], cam.then)); key(); },
  walk: () => { const q = proj(P.walk.at[0], P.walk.at[1] + P.walk.r); over('3,500 people within a fifteen-minute walk'); const m = spot(...P.walk.at, 6, C.ink); tag('the typical home', m[0], m[1] - 24, 'center', 1, m); },
  mall: () => { over('3,500 people within a fifteen-minute walk'); mallName(); },
  mallthen: () => { over(cam.more > .97 ? '6,500 people within a fifteen-minute walk' : 'New neighbors arriving'); mallName(); },
  ghent: () => over('Ghent today: a dot for each person, red for each car'), free: () => over('Without cars: nearly twice the people'),
  rent: () => over('First year, with a public loan: each home, each month'), paid: () => over('Thirty years on, the loan paid off'),
  today: () => over('Poplar Hall, parked as it is now'), vauban: () => over('Poplar Hall, parked like Vauban: one car in four'),
  quiet: () => { over('50 children, five minutes from the typical home'); const m = spot(...P.walk.at, 6, C.ink); tag('the typical home', m[0], m[1] - 24, 'center', 1, m); }
};
const mallName = () => { const q = proj(1080, -330); tag('the empty mall', ...q); };
function marks() {
  if (cam.week > .5) { circle(0, 0, P.park_walk, (cam.week - .5) * 2, C.miss, 1); const h = spot(0, 0, 7, C.ink), g = spot(...P.store, 6, C.good), top = proj(0, P.park_walk); tag('the house', h[0], h[1] - 24, 'center', 1, h); tag('groceries', g[0], g[1] - 24, 'center', 1, g); tag('ten minutes on foot: no park', top[0], top[1]); const b = G.stop ||= P.bus.flatMap(l => pairs(l[1])).reduce((a, v) => Math.hypot(v[0] + 260, v[1] + 1330) < Math.hypot(a[0] + 260, a[1] + 1330) ? v : a); tag('today’s buses', ...proj(...b)); }
  if (cam.names > .5 && R && opening >= 1) for (const [n, x, y] of R.cities) { const q = proj(x, y); ctx.globalAlpha = (cam.names - .5) * 2; tag(n, ...q, 'center', W < 600 ? .85 : .95); ctx.globalAlpha = 1; }
  if (cam.labels && (!(to && now() < .8) || cam.then > .01)) LABELS[cam.labels]();
}

// ---------- one frame
function draw() {
  c = Math.cos(cam.th); sn = Math.sin(cam.th); se = Math.sin(cam.el); ce = Math.cos(cam.el); S = cam.s; ox = W / 2; oy = H / 2 + (cam.house > .5 ? S * 2.9 : Math.min(S * 1.6, 26)) + (cam.labels ? 8 : 0);
  flat(); ctx.globalAlpha = 1;
  if (cam.house > .5) { ctx.fillStyle = css(C.outside); ctx.fillRect(0, 0, W, H); fourplex(); marks(); return; }
  const near = ease(S, .045, .13) * (1 - cam.ghent), lawn = mix(C.lawn, C.outside, cam.ghent);
  ctx.fillStyle = css(mix(C.water, lawn, ease(S, .045, .13))); ctx.fillRect(0, 0, W, H);
  if (S < .13 && R) { ground(); ctx.fillStyle = css(mix(C.land, lawn, ease(S, .045, .13))); ctx.fill(G.shore, 'evenodd'); flat(); }
  if (P && near > .01) {
    streets(near); if (S < 2.1) small(near * (1 - ease(S, 1.7, 2.1)));
    if (cam.rise > .01) { const l = G.fill.slice().sort((a, b) => depth(b.x, b.y) - depth(a.x, a.y)); for (const f of l) fresh(f, near); }
    if (S >= 1.7) close(near * ease(S, 1.7, 2.1));
    if (cam.walk > .01) { const s = clamp(5.5 * S, 1.6, 3.4); dots(P.now, P.now.length / 2, s, css(C.ink, 1, near * cam.walk)); if (cam.more > .01) dots(P.more, Math.round(P.more.length / 2 * cam.more), s * .72, css([255, 255, 255], 1, near)); circle(...P.walk.at, P.walk.r, near * cam.walk, C.ink, 1); }
    if (cam.quiet > .01) { for (let i = 0; i < 50; i++) { const q = proj(G.kids[i * 2], G.kids[i * 2 + 1], 4), r = clamp(8 * S, 3, 6); ctx.globalAlpha = near * cam.quiet; ctx.beginPath(); ctx.arc(q[0], q[1], r, 0, 7); ctx.fillStyle = css(BRIGHT[i % BRIGHT.length]); ctx.fill(); ctx.strokeStyle = css(C.tag); ctx.lineWidth = 1.4; ctx.stroke(); } ctx.globalAlpha = 1; circle(...P.walk.at, 309, near * cam.quiet, C.ink, 1); }
  }
  if (R && S < .13) { region(1 - ease(S, .045, .13)); if (S < .05) { ctx.globalAlpha = 1 - ease(S, .03, .05); edge(); ctx.globalAlpha = 1; } }
  if (R && cam.ghent > .01) ghent(cam.ghent * ease(S, .04, .2));
  marks();
}

// ---------- scroll, size, hands
const steps = [...document.querySelectorAll('.step[data-v]')];
function show(name, down = true, ms) {
  step = name; clearTimeout(later); const v = V[name], jump = cam ? Math.abs(Math.log(target(v).s / cam.s)) : 0, t = ms ?? (jump > 2 ? 2600 : jump > .8 ? 1800 : 1200);
  const done = { ...v, ...v.after }, same = cam && v.after && !down; // going back up: show it already done
  if (!v.after || same || still.matches) return go(done, t);
  const swap = cam && !cam.house !== !v.house; go(v, t); later = setTimeout(() => step === name && go(done, v.ms), (swap ? 300 : t) + v.wait);
}
function watch() {
  const small = innerWidth <= 860, at = small ? innerHeight * .74 : innerHeight * .55; let on = steps[0]; for (const s of steps) if (s.getBoundingClientRect().top < at) on = s;
  const a = steps.findIndex(s => s.dataset.v === step), b = steps.indexOf(on); if (on.dataset.v !== step) { opening = 1; show(on.dataset.v, b > a); }
}
let ticking = false; addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(() => { ticking = false; if (arrived) watch(); }); } }, { passive: true });
function size() {
  if (cam && W === stage.clientWidth && H === stage.clientHeight) return;
  W = stage.clientWidth; H = stage.clientHeight; dpr = Math.min(2, devicePixelRatio || 1); cv.width = W * dpr; cv.height = H * dpr; if (!arrived) return;
  clearTimeout(later); to = null; cam = null; go({ ...V[step], ...V[step].after }, 0);
}
new ResizeObserver(size).observe(stage);
const settle = () => { if (next) arrive(); if (to) { Object.assign(cam, to); to = null; dur = 0; } };
const nudge = (th, z) => { clearTimeout(later); const full = { ...target({ ...V[step], ...V[step].after }) }; settle(); from = { ...cam }; to = { ...cam }; for (const k of SHOWN) to[k] = full[k]; to.labels = cam.labels = full.labels; to.th += th; to.s *= z; t0 = performance.now(); dur = still.matches ? 0 : 350; ask(); };
for (const [id, a] of Object.entries({ left: [.4, 1], right: [-.4, 1], in: [0, 1.5], out: [0, 1 / 1.5] })) $('#' + id).onclick = () => nudge(...a);
cv.addEventListener('keydown', e => { const k = { ArrowLeft: [.25, 1], ArrowRight: [-.25, 1], '+': [0, 1.4], '=': [0, 1.4], '-': [0, 1 / 1.4] }[e.key]; if (k) { e.preventDefault(); nudge(...k); } });
let drag = null; cv.addEventListener('pointerdown', e => { if (arrived) drag = { x: e.clientX, th: 0, on: false }; });
addEventListener('pointermove', e => { if (!drag) return; const dx = e.clientX - drag.x; if (!drag.on && Math.abs(dx) > 6) { drag.on = true; clearTimeout(later); settle(); drag.th = cam.th; cv.classList.add('turning'); } if (drag.on) { cam.th = drag.th + dx * .006; ask(); } });
for (const e of ['pointerup', 'pointercancel']) addEventListener(e, () => { drag = null; cv.classList.remove('turning'); });
night.addEventListener('change', () => { C = night.matches ? DUSK : DAY; dim = night.matches ? .62 : 1; paint(); ask(); });

/** The first thing you see is all of us, one dot for every hundred, spreading out from the story's house. */
function begin() {
  if (arrived || !R || !P) return; arrived = true; stage.classList.add('ready'); $('.tools').hidden = false; W = H = 0; size(); watch();
  if (still.matches || step !== 'us') return ask();
  opening = 0; const t = performance.now(), grow = () => { if (opening >= 1) return ask(); opening = Math.min(1, ((performance.now() - t) / 1900) ** 1.5); ask(); requestAnimationFrame(grow); }; grow();
}
const get = f => fetch(new URL(f, import.meta.url)).then(r => { if (!r.ok) throw Error(r.status); return r.json(); });
Promise.all([get('region.json'), get('place.json')]).then(([r, p]) => {
  R = r; P = p; regionSetup(); setup(); begin();
  for (const n of ['today', 'car-free']) { const im = new Image(); im.onload = () => { pics[n] = im; paint(); ask(); }; im.src = new URL(`ghent-${n}.png`, import.meta.url); }
}).catch(() => { const still = new Image(); still.src = new URL('street.jpg', import.meta.url); still.alt = ''; still.className = 'still'; stage.append(still); const p = document.createElement('p'); p.className = 'fail'; p.textContent = 'The drawing didn’t load. The words still tell the story; reloading the page may bring it back.'; stage.append(p); });
document.fonts?.ready.then(ask);
