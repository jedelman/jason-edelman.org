// The walk itself: where you are, which way your slice faces, what's in it, and who has something to say.
import { Frame, dot3, dot4, cross3, clamp, mix, smooth, norm3, hash3, up4, lap, LOOP } from './m4.js';
import { P, SW, AT, PROTOS, BY, PALETTES, buildProtos, block, landmarks, lampAt, band, mid, isStreet, sd, floorAt, wedgeAngle } from './town.js';
import { makeGL } from './gl.js';
import { Pen, frog, neighbour, crab, makeSwarm, swarm, eel, stoneArm, EGGS, EGG, EGGY, nursery, sleeper, bell, bellAt, lantern, bake, chimney } from './beings.js';
import { makeSound } from './sound.js';
import { TITLE, SUBTITLE, INTRO, START, HOW, HANDS, STOPS, GATE, PASSING, MAIL, DONE, UI, NOTES } from './words.js';

const $ = (s) => document.querySelector(s), canvas = $('#view'), QS = new URLSearchParams(location.search), HALF = Math.PI / 2, RAD = 0.42;
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches; let touch = matchMedia('(pointer: coarse)').matches;
const fill = (s) => s.replace(/(^|[.!?] )?\{(turn|plan|five|six)\}/g, (m, start, k) => { const v = touch ? 'tap ' + (UI[k] ?? UI.loops[k === 'six' ? 1 : 0]) : 'press ' + { turn: 'E', plan: 'M', five: '5', six: '6' }[k]; return start === undefined ? v : start + v[0].toUpperCase() + v.slice(1); });
document.body.classList.toggle('touch', touch);
$('#title').textContent = TITLE; if ($('#sub')) $('#sub').textContent = SUBTITLE; /* a cached older page has no subtitle */ $('#intro').textContent = INTRO; $('#go').textContent = START; $('#how').textContent = fill(touch ? HOW.touch : HOW.keys);

const G = makeGL(canvas);
if (!G) { $('#how').textContent = UI.nogl; $('#go').hidden = true; throw new Error(UI.nogl); }
buildProtos(); G.loadTets(PROTOS);
const fr = new Frame(), pen = new Pen(), sw = makeSwarm(), snd = makeSound();
const st = { on: false, t: 0, pit: 0.24, dist: 5.4, seenDist: 5.4, h: 0, walk: 0, sp: 0, turnLeft: 0, turnSign: 1, lastF: null, warp: 0, plan: 0, planOn: false, planD: 46, bell: -1, rungAt: -1, awake: 0, lookTurn: 0, stepN: 0, look: 0, y: 0, intro: 1, idle: 0, dir: [-0.3, -0.95], into: null, intoUsed: false, loopGo: null, gone: [0, 0], swarmU: [0, 0], dust: [0, 0, 0], sixth: 0, view: { k: 0, p: 0, d: 1, y: 1 } };
// how the camera stands at the places that need it: a tilt, how far back, and what height it looks at
const VIEWS = [{ at: [56, 178, 56], r: 17, p: -0.36, d: 1.55, y: 3.2 }, { at: AT.angle, r: 12, p: 0.3, d: 1.7, y: 0.5, z: 4.6 }, { at: AT.nursery, r: 5.2, p: 0.04, d: 1.12, y: 1.45 }, { at: AT.ring, r: 5.5, p: 0.06, d: 1.25, y: 1.4 }, { at: [0, 47, 14], r: 9, p: 0.16, d: 1.15, y: 0.9 }];
const g3 = () => [fr.p[0], fr.p[2], fr.p[3]], put3 = (g) => { fr.p[0] = g[0]; fr.p[2] = g[1]; fr.p[3] = g[2]; };
put3([0, -5, 0]);

// ---------- the walk's nine stops ----------
const near = (g, c, r) => Math.hypot(g[0] - c[0], g[1] - c[1], g[2] - c[2]) < r, facing = () => [0, 1, 2].findIndex((i) => Math.abs(fr.a[i]) > 0.97);
const run = { corner: {}, causeway: {}, stones: {}, shop: {}, ring: {}, angle: {}, nursery: {}, sleeper: {}, round: {} };
const eggs = new Set();
const LOGIC = {
  corner: { at: AT.corner, r: 10, host: [0.55, -1.2, 0], c: 1, hat: 1, done: () => st.turned },
  causeway: { at: [0, 21, 0], r: 9, reach: 18, pin: [0, 27, 0], host: [-1.35, 22.6, 0], c: 5, hat: 0, done: (g, s) => { if (g[1] < 25 && Math.abs(g[2]) < 7) s.from = 1; return s.from && g[1] > 31 && Math.abs(g[0]) < 12; } },
  stones: { at: [0, 48, 14], r: 9.5, host: [-1.5, 42.6, 14], c: 2, hat: 2, alt: () => facing() === 0, done: (g, s) => { const f = facing(); if (f === 0 && Math.abs(g[0]) < 0.75) s.whole = 1; if (f === 2 && Math.abs(g[2] - 14) < 0.9) s.parts = 1; return s.whole && s.parts; } },
  shop: { at: AT.shop, r: 8, host: [-1.3, 95.2, 14], c: 6, hat: 0, done: () => st.bell > 5.3 },
  ring: { at: AT.ring, r: 13, host: [36.4, 96.6, 14], c: 7, hat: 1, done: (g, s) => near(g, AT.ring, 4) && facing() === 0 },
  angle: { at: AT.angle, r: 10, host: [54.5, 115.4, 14], c: 4, hat: 0, done: (g, s) => { const v = wedgeAngle(fr.a) * 180 / Math.PI; s.lo = Math.min(s.lo ?? 999, v); s.hi = Math.max(s.hi ?? 0, v); return s.lo < 60 && s.hi > 100; } },
  nursery: { at: AT.nursery, r: 5.6, via: AT.gate, host: [60.7, 145.6, 35], c: 3, hat: 2, done: (g, s) => { s['way' + facing()] = 1; return s.way0 && s.way2 && eggs.size >= 20; } },
  sleeper: { at: [56, 178, 56], r: 14, host: [58.6, 172.4, 56], c: 0, hat: 2, alt: () => facing() === 0, done: (g, s) => { const f = facing(); if (f === 2) s.shut = 1; if (f === 0 && st.awake > 0.85) s.open = 1; return s.shut && s.open; } },
  round: { at: [56, 178, 56], r: 14, reach: 1e9, host: [53.6, 173, 56], c: 6, hat: 1, done: () => Math.abs(st.gone[0]) > LOOP[0] - 0.3 },
};
// how far round the loops you are from home, where the walk's neighbours live
const apart = (u) => Math.hypot(lap(u[0] - fr.u[0], 0), lap(u[1] - fr.u[1], 1)), HOME = [0, 0], home = () => apart(HOME) < 2.2;
const stops = STOPS.map((w, i) => ({ ...w, ...LOGIC[w.id], i, s: run[w.id], here: false, seen: false, got: false }));
const KEY = 'rlyeh-on-foot'; try { const v = JSON.parse(localStorage.getItem(KEY) || '{}'); for (const s of stops) { s.seen = !!v[s.id]; s.got = v[s.id] === 2; } } catch { /* a private window forgets */ }
const known = {}, did = { walk: 0, look: 0, hand: 0, lean: 0, on: 0 }; try { Object.assign(known, JSON.parse(localStorage.getItem(KEY) || '{}').hands); } catch { /* offer them again */ } if (stops.some((s) => s.got)) known.walk = 1;
let at = null; const save = () => { if (!fr.wrapped) at = { g: g3(), f: fr.f, a: fr.a, u: fr.u }; try { localStorage.setItem(KEY, JSON.stringify({ hands: known, ...Object.fromEntries(stops.map((s) => [s.id, s.got ? 2 : s.seen ? 1 : 0])), at: at ?? undefined })); } catch { /* fine */ } };
let kept = null; try { kept = JSON.parse(localStorage.getItem(KEY) || '{}').at ?? null; } catch { /* start at the corner */ }
let pinned = null; const nextStop = () => pinned ?? stops.find((s) => !s.got) ?? null;

const g4 = (g, y = floorAt(g)) => [g[0], y, g[1], g[2]];
const hosts = stops.map((s) => ({ at: g4(s.host), c: s.c, hat: s.hat, stop: s })), passers = PASSING.map((n) => ({ ...n, at: g4(n.at) }));
const folkCache = new Map(); // and people out for a walk, about one corner in three
function folkAt(a, b, c, back = 0) { const k = a + ',' + b + ',' + c + ',' + back; let v = folkCache.get(k); if (v !== undefined) return v; const h = hash3(a, b, c, 71 + back); v = null; if (h % 100 < 34 && lampAt(a, b, c)) { const fl = (h >> 8) % 3, s = [h >> 11 & 1 ? 1 : -1, h >> 12 & 1 ? 1 : -1], o = [0, 0, 0], q = [0, 1, 2].filter((i) => i !== fl); o[q[0]] = s[0] * (1.2 + (h >> 13 & 7) * 0.13); o[q[1]] = s[1] * (1.1 + (h >> 16 & 7) * 0.8); const g = [a * P + o[0], b * P + o[1], c * P + o[2]]; if (sd(g) > 0.6 && !stops.some((e) => near(g, e.at, 6))) v = { at: g4(g), u: back ? [LOOP[0] / 2, 0] : HOME, c: h >> 20 & 7, hat: (h >> 23) % 3, k: 0.8 + (h >> 25 & 7) * 0.05 }; } folkCache.set(k, v); return v; }
const mail = { at: [1.3, 0, 62, 14], r: [1, 0, 0], f: [0, 1, 0], a: [0, 0, 1], c: 0 };

// ---------- walking ----------
function shove(g, tries = 4) { for (let i = 0; i < tries; i++) { const d = sd(g); if (d >= RAD) break; const e = 0.05, gr = [fr.r, fr.f].map((ax) => (sd(g.map((v, q) => v + ax[q] * e)) - sd(g.map((v, q) => v - ax[q] * e))) / (2 * e)), l = Math.max(0.35, Math.hypot(...gr)); g = g.map((v, q) => v + (fr.r[q] * gr[0] + fr.f[q] * gr[1]) / l * (RAD - d + 0.005)); } return g; }
function walkBy(dr, df) { const g = g3(), was = sd(g); let a = dr, b = df, n = shove(g.map((v, i) => v + fr.r[i] * dr + fr.f[i] * df)); if (sd(n) < Math.min(RAD - 0.06, was - 1e-4)) { b = 0; n = shove(g.map((v, i) => v + fr.r[i] * dr)); if (sd(n) < Math.min(RAD - 0.06, was - 1e-4)) { a = 0; b = df; n = shove(g.map((v, i) => v + fr.f[i] * df)); } if (sd(n) < Math.min(RAD - 0.06, was - 1e-4)) return 0; } put3(n); const w = [0, 1].map((k) => fr.rw[k] * a + fr.fw[k] * b); if (fr.wrapped) { for (const k of [0, 1]) { fr.u[k] = lap(fr.u[k] + w[k], k); st.gone[k] += w[k]; } const [R, F] = drift(); st.dust = st.dust.map((v, i) => v + (R[i] - fr.r[i]) * a + (F[i] - fr.f[i]) * b); } return Math.hypot(...n.map((v, i) => v - g[i]), ...w); }
/** the snow has only the four directions to drift in, so when you look along a loop it borrows one that's out of the picture */
function drift() { const [i, j] = fr.order, go = (v, w) => v.map((e, q) => e + w[i] * fr.a[q] + (j === undefined ? 0 : w[j] * fr.loops[i].s[q])); return [norm3(go(fr.r, fr.rw)), norm3(go(fr.f, fr.fw))]; }
function magnet(dt) { // a slice exactly down the middle of things is the easiest to read, so when you're nearly square it settles there
  if (fr.wrapped) return; for (const [k, to] of [[0, 0], [0, LOOP[0] / 2], [1, 0]]) { const d = lap(to - fr.u[k], k); if (Math.abs(d) < 0.8) fr.u[k] = Math.abs(d) < 0.01 ? to : lap(fr.u[k] + d * (1 - Math.exp(-dt * 2.2)), k); }
  if (fr.offSquare() > 0.06) return; const i = facing(); if (i < 0) return; const g = g3(), B = band(g[i]); let to = mid(B); if (Math.hypot(...g.map((v, e) => v - AT.sleeper[e])) < AT.plaza) { to = AT.sleeper[i]; if (Math.abs(g[i] - to) > 3.2) return; } const d = (to - g[i]) * (1 - Math.exp(-dt * 2.2)); const n = [...g]; n[i] += clamp(d, -dt * 1.6, dt * 1.6); if (sd(n) >= Math.min(RAD, sd(g))) put3(n);
}
function quarter(sign) { // Turn, and turn back; but if you've since faced another way, carry on round
  if (fr.wrapped) { if (!st.loopGo) into(fr.order.at(-1)); return; } if (st.turnLeft || st.planOn && st.plan < 1) return; const back = !sign && st.lastF && dot3(st.lastF, fr.f) > 0.7; st.turnSign = sign || (back ? -st.turnSign : 1); const off = fr.offSquare(); st.turnLeft = HALF * st.turnSign; if (off > 0.05) fr.square(1); st.turnFrom = HALF; st.lastF = [...fr.f]; snd.turn(st.turnSign);
}
/** the fifth and the sixth: swing into one, or back out of it */
function into(k) {
  if (st.turnLeft || st.loopGo || st.planOn || st.plan > 0.05) return; const l = fr.loops[k], inside = fr.order.includes(k); if (!fr.wrapped) { if (fr.offSquare() > 0.02) fr.square(1); st.gone = [0, 0]; }
  st.loopGo = { k, to: inside ? 0 : HALF }; known.loops = 1; snd.turn(inside ? -1 : 1);
}
const byLoop = (k, d) => { if (st.turnLeft || st.planOn) return; if (!fr.wrapped) { if (fr.offSquare() > 0.02) fr.square(1); st.gone = [0, 0]; } st.loopGo = null; known.loops = 1; fr.swing(k, d); };
function setPlan(v) { if (v && fr.wrapped) { st.planNext = true; if (!st.loopGo) into(fr.order.at(-1)); return; } st.planOn = v; snd.turn(v ? 1 : -1); $('#plan').textContent = v ? UI.back : UI.plan; if (v) { st.planD = st.bell > 0 && near(g3(), AT.shop, 20) ? 118 : 46; card(null, UI.planNote, 7); } else if (hint.kind === 'plan') hideCard(); hint.kind = v ? 'plan' : ''; }

// ---------- hands ----------
const keys = new Set(), ptr = new Map(), stick = { id: null, x: 0, y: 0, ox: 0, oy: 0 }; let look = null, twist = null, tap = null, pinch = 0;
const setTouch = (v) => { if (v === touch) return; touch = v; document.body.classList.toggle('touch', v); };
addEventListener('keydown', (e) => { if (e.metaKey || e.ctrlKey || e.altKey) return; const k = e.key.toLowerCase(); if (!st.on) return; if (k === 'escape') { if (!$('#leaflet').hidden) leaflet(false); else if (st.planOn) setPlan(false); return; } if (!$('#leaflet').hidden || (k === ' ' || k === 'enter') && e.target.tagName === 'BUTTON') return; setTouch(false);
  if (!e.repeat) { if (k === 'e') quarter(1); if (k === 'q') quarter(-1); if (k === 'm') setPlan(!st.planOn); if (k === 'l') leaflet(true); if (k === '5' || k === '6') { st.into = +k - 5; st.intoUsed = false; } if (k === ' ' || k === 'enter') act(); if (k === 'n') sound(); } keys.add(k); if (k === 'shift') document.body.classList.add('byhand'); if (k === ' ' || k.startsWith('arrow')) e.preventDefault(); });
const release = (k) => { if (st.into !== k) return; st.into = null; if (!st.intoUsed) into(k); };
addEventListener('keyup', (e) => { keys.delete(e.key.toLowerCase()); if (e.key === '5' || e.key === '6') release(+e.key - 5); if (e.key === 'Shift') document.body.classList.remove('byhand'); }); addEventListener('blur', () => { document.body.classList.remove('byhand'); keys.clear(); ptr.clear(); st.into = null; stick.id = look = twist = null; stick.x = stick.y = 0; });
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
canvas.addEventListener('pointerdown', (e) => { if (!st.on) return; setTouch(e.pointerType !== 'mouse'); try { canvas.setPointerCapture(e.pointerId); } catch { /* a synthetic pointer */ } const p = { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t: performance.now() }; ptr.set(e.pointerId, p); const r = $('#stick').getBoundingClientRect(), m = 34;
  if (e.pointerType !== 'mouse' && stick.id === null && e.clientX < r.right + m && e.clientY > r.top - m) { stick.id = e.pointerId; stick.ox = r.left + r.width / 2; stick.oy = r.top + r.height / 2; steer(e); return; }
  if (e.pointerType === 'mouse' && (e.button === 2 || e.shiftKey)) { twist = e.pointerId; return; } if (look === null) look = e.pointerId; else if (twist === null) twist = e.pointerId; });
const steer = (e) => { let x = (e.clientX - stick.ox) / 50, y = (e.clientY - stick.oy) / 50; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } stick.x = x; stick.y = -y; $('#stick i').style.transform = `translate(${x * 40}px,${y * 40}px)`; };
canvas.addEventListener('pointermove', (e) => { const p = ptr.get(e.pointerId); if (!p) return; const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY; if (e.pointerId === stick.id) return steer(e); const k = e.pointerType === 'mouse' ? 0.0052 : 0.0068; if (st.into !== null) { byLoop(st.into, dx * k); st.intoUsed = true; did.look += 0; return; }
  if (e.pointerId === look) { did.look += Math.abs(dx * k); fr.yaw(dx * k); st.h -= dx * k; st.pit = clamp(st.pit + dy * k * 0.75, -0.32, 1.25); } else if (e.pointerId === twist) { if (fr.wrapped) return byLoop(fr.order.at(-1), dx * k); if (!st.turnLeft) { fr.turn(dx * k); st.hand = 0.35; did.hand += Math.abs(dx * k); } if (!st.planOn) did.lean = Math.max(did.lean, st.lean = clamp((st.lean ?? 0) - dy * k, 0, HALF)); } });
const lift = (e) => { const p = ptr.get(e.pointerId); if (!p) return; ptr.delete(e.pointerId); if (e.pointerId === stick.id) { stick.id = null; stick.x = stick.y = 0; $('#stick i').style.transform = ''; return; } if (e.pointerId === look) { look = null; if (twist !== null && ptr.size) { look = twist; twist = null; } } if (e.pointerId === twist || twist === null && (st.lean ?? 0) > 0) { twist = null; if ((st.lean ?? 0) > 0.95) { st.plan = st.lean / HALF; setPlan(true); } st.leanFree = 1; } if (performance.now() - p.t < 260 && Math.hypot(p.x - p.sx, p.y - p.sy) < 9 && canRing()) act(); };
canvas.addEventListener('pointerup', lift); canvas.addEventListener('pointercancel', lift);
canvas.addEventListener('wheel', (e) => { e.preventDefault(); const k = Math.exp(clamp(e.deltaY, -80, 80) * 0.0022); if (st.planOn) st.planD = clamp(st.planD * k, 18, 130); else st.dist = clamp(st.dist * k, 2.6, 12); }, { passive: false });
const canRing = () => near(g3(), bellAt, 3.4) && home() && (st.bell < 0 || st.bell > 5.5);
function act() { if (canRing()) { st.bell = 0; st.rungAt = 0; snd.bell(); } }
function sound() { const on = snd.toggle(); $('#snd').textContent = on ? UI.mute : UI.sound; }
const btn = (s, f) => $(s).addEventListener('click', (e) => { f(); e.currentTarget.blur?.(); });
// a phone sends no click for a second finger, so these three answer the touch itself: you can turn with one thumb while you walk with the other
const thumb = (s, f) => { let at = -1e9; $(s).addEventListener('pointerdown', (e) => { if (e.pointerType !== 'touch') return; at = performance.now(); setTouch(true); f(); }); btn(s, () => { if (performance.now() - at > 800) f(); }); };
thumb('#turn', () => quarter(0)); thumb('#plan', () => setPlan(!st.planOn)); thumb('#ringit', act); btn('#open', () => leaflet(true)); btn('#shut', () => leaflet(false)); btn('#snd', sound); btn('#go', begin);
const loopKeys = document.createElement('div'); loopKeys.id = 'loops'; loopKeys.hidden = true; $('#keys').append(loopKeys); UI.loops.forEach((name, k) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = name; loopKeys.append(b); let at = -1e9;
  b.addEventListener('pointerdown', (e) => { at = performance.now(); if (e.pointerType === 'touch') setTouch(true); st.into = k; st.intoUsed = false; }); for (const n of ['pointerup', 'pointercancel']) b.addEventListener(n, () => { at = performance.now(); release(k); }); b.addEventListener('click', () => { if (performance.now() - at > 800) into(k); b.blur(); }); b.addEventListener('contextmenu', (e) => e.preventDefault()); });
btn('#again', () => { for (const s of stops) { s.seen = s.got = false; for (const k in s.s) delete s.s[k]; } eggs.clear(); st.turned = false; st.awake = 0; pinned = null; for (const k in known) delete known[k]; for (const k in did) did[k] = 0; for (const l of LESSONS) l.tries = 0; lesson = null; gap = 0; unwrap(); Object.assign(fr, { r: [1, 0, 0], f: [0, 1, 0], a: [0, 0, 1] }); put3([0, -5, 0]); save(); leaflet(false); st.h = 0; tally(); });
$('#leaflet').addEventListener('pointerdown', (e) => { if (e.target.id === 'leaflet') leaflet(false); });
const unwrap = () => { fr.order = []; fr.loops.forEach((l) => { l.t = 0; l.s = null; }); fr.u = [0, 0]; fr.rw = [0, 0]; fr.fw = [0, 0]; st.loopGo = null; st.gone = [0, 0]; };
function begin() { st.on = true; snd.start(); $('#front').classList.add('gone'); setTimeout(() => { $('#front').hidden = true; }, 900); $('#hud').hidden = false; $('#turn').textContent = UI.turn; $('#plan').textContent = UI.plan; $('#ringit').textContent = UI.ring; $('#open b').textContent = UI.leaflet; tally(); canvas.tabIndex = 0; canvas.focus({ preventScroll: true }); }

// ---------- paper ----------
const ART = { // one small stamp each
  corner: 'M31 9v44M9 31h44M16 46 46 16', causeway: 'M6 38h50M6 24h50M6 38V24M18 38V24M31 38V24M44 38V24M56 38V24', stones: 'M6 33C12 16 18 16 24 31S36 47 42 31 52 15 57 27', shop: 'M31 12c-9 0-11 9-11 17 0 6-3 9-5 11h32c-2-2-5-5-5-11 0-8-2-17-11-17ZM27 45a4 4 0 0 0 8 0M31 12V7',
  ring: 'M31 10a21 21 0 1 0 0 42 21 21 0 1 0 0-42ZM31 21a10 10 0 1 0 0 20 10 10 0 1 0 0-20Z', angle: 'M8 50 31 12 54 50M22 27c5 5 13 5 18 0', nursery: 'M31 24a7 7 0 1 0 0 14 7 7 0 1 0 0-14ZM31 8a7 7 0 1 0 0 14M31 40a7 7 0 1 0 0 14M17 16a7 7 0 1 0 0 14M45 16a7 7 0 1 1 0 14M17 32a7 7 0 1 0 0 14M45 32a7 7 0 1 1 0 14', sleeper: 'M7 34c9-15 39-15 48 0-9 13-39 13-48 0ZM26 33h10M7 34l-3 6M55 34l3 6', round: 'M16 17a21 21 0 1 0 15-7M31 4v12l-9-6ZM31 24a7 7 0 1 0 0 14 7 7 0 1 0 0-14Z',
};
const NS = 'http://www.w3.org/2000/svg';
function leaflet(open) { const l = $('#leaflet'); l.hidden = !open; $('#open').setAttribute('aria-expanded', open); keys.clear(); if (!open) { canvas.focus({ preventScroll: true }); return; } $('#lt').textContent = UI.leaflet; $('#shut').textContent = UI.close; $('#snd').textContent = snd.on ? UI.mute : UI.sound; $('#again').textContent = UI.again; const ol = $('#list'); ol.replaceChildren(); const nx = nextStop();
  for (const s of stops) { const li = document.createElement('li'); li.className = (s.got ? '' : 'no') + (s === nx ? ' on' : ''); const svg = document.createElementNS(NS, 'svg'); svg.setAttribute('viewBox', '0 0 62 62'); svg.setAttribute('aria-hidden', 'true'); const c = document.createElementNS(NS, 'path'); c.setAttribute('d', ART[s.id]); for (const [k, v] of [['fill', 'none'], ['stroke', 'currentColor'], ['stroke-width', 3.2], ['stroke-linecap', 'round'], ['stroke-linejoin', 'round']]) c.setAttribute(k, v); svg.append(c); const b = document.createElement('button'), h = document.createElement('b'); b.type = 'button'; h.textContent = s.got ? s.name : s.i + 1 + '. ' + UI.unseen; b.append(h, s.got ? told(s) : s === nx ? UI.next + ': ' + UI.blocks(far(s)) : UI.blocks(far(s))); b.addEventListener('click', () => { pinned = s; leaflet(false); }); li.append(svg, b); ol.append(li); }
  handsList(); $('#notes').replaceChildren(...NOTES.map((t) => { const p = document.createElement('p'); p.textContent = t; return p; })); $('#shut').focus(); }
const told = (s) => s.tell.replace('{lo}', Math.round(s.s.lo ?? 41)).replace('{hi}', Math.round(s.s.hi ?? 108));
const target = (s) => (s.via && !near(g3(), s.at, 5.6) && !near(g3(), s.via, 3.2) ? s.via : s.pin ?? s.at), far = (s) => target(s).reduce((q, v, i) => q + Math.abs(v - g3()[i]), 0) / P;
const tally = () => { $('#tally').textContent = stops.filter((s) => s.got).length + '/' + stops.length; };
const hint = { until: 0, kind: '' }; const queue = [];
function card(name, text, secs) { hint.kind = ''; const c = $('#card'); c.hidden = true; void c.offsetWidth; c.classList.toggle('hint', !name); c.querySelector('h2').textContent = name ?? ''; c.querySelector('p').textContent = fill(text); c.hidden = false; hint.until = st.t + secs; }
function hideCard() { $('#card').hidden = true; hint.until = 0; }
function stamp(s) { s.got = s.seen = true; if (pinned === s) pinned = null; save(); tally(); snd.stamp(); card(s.name, told(s), 12); if (s.extra) queue.push([null, s.extra, 6]); if (stops.every((e) => e.got)) queue.push([null, DONE, 9]); }

// ---------- finding your hands ----------
// Each control is offered once it's useful and dropped as soon as you've done it. Find one by yourself and you're told what you found.
let lesson = null, gap = 0; const offSlice = () => { const n = nextStop(); if (!n) return 0; const v = target(n).map((e, i) => e - g3()[i]), l = Math.hypot(...v); return l < 6 ? 0 : Math.abs(dot3(v, fr.a)) / l; };
const LESSONS = [
  { id: 'walk', when: () => true, done: () => did.walk > 2 && did.look > 0.35 },
  { id: 'hand', when: () => stops[0].got, done: () => did.hand > 0.7 },
  { id: 'pin', when: () => known.hand && offSlice() > 0.5, done: () => lesson?.id === 'pin' && offSlice() < 0.35 },
  { id: 'lean', when: () => known.hand, done: () => did.lean > 0.5 },
];
const busy = () => { const g = g3(); return stops.some((s) => !s.got && near(g, s.at, s.r)); }, clear = () => $('#card').hidden && !queue.length;
function teach(dt) {
  did.on += dt; for (const l of LESSONS) if (!known[l.id] && l.done()) { known[l.id] = 1; save(); if (lesson === l) { lesson = null; if (hint.kind === 'lesson') hideCard(); } const say = HANDS[l.id].after; if (say && !st.planOn) { if (clear()) card(null, say, 9); else queue.push([null, say, 9]); } gap = 6; }
  if (lesson && hint.kind !== 'lesson') { lesson = null; gap = 4; } if (lesson && $('#card').hidden) { lesson.tries = (lesson.tries ?? 0) + 1; lesson = null; gap = 40; } // talked over, or left alone: try once more, later
  if (lesson || !clear() || !$('#leaflet').hidden || st.planOn || fr.wrapped || st.turnLeft || st.intro > 0 || twist !== null) return; if ((gap -= dt) > 0) return;
  const l = LESSONS.find((e) => !known[e.id] && (e.tries ?? 0) < 2 && e.when() && (e.id === 'walk' || e.id === 'hand' || !busy())); if (l) { lesson = l; card(null, HANDS[l.id][touch ? 'touch' : 'keys'], 18); hint.kind = 'lesson'; }
}
function handsList() { let d = $('#hands'); if (!d) { d = document.createElement('div'); d.id = 'hands'; $('#notes').before(d); } const h = document.createElement('h3'), l = document.createElement('dl'); h.textContent = UI.handsTitle; for (const [k, v] of [...UI.hands[touch ? 'touch' : 'keys'], ...(known.loops || stops[7].got ? [UI.handsLoops[touch ? 'touch' : 'keys']] : [])]) { const a = document.createElement('dt'), b = document.createElement('dd'); a.textContent = k; b.textContent = v; l.append(a, b); } d.replaceChildren(h, l); }

// ---------- what's near enough to draw ----------
let cand = { b: [], d: new Float32Array(0), n: 0 }, job = null; const marks = landmarks().map((b) => bake(b)), way = new Map();
const sized = (e) => { if (e.he) return e; e.he = [0, 0, 0]; e.M.forEach(([ax], i) => { e.he[ax] = e.p.ext[i] + 0.05; }); return e; };
function* survey(c, reach) { const b = [], I = c.map(band), k = Math.ceil(reach / (P / 2)) + 1; for (let x = -k; x <= k; x++) { const dx = mid(I[0] + x) - c[0]; if (Math.abs(dx) > reach) continue; for (let y = -k; y <= k; y++) { const dy = mid(I[1] + y) - c[1]; if (dx * dx + dy * dy > reach * reach) continue; for (let z = -k; z <= k; z++) { const dz = mid(I[2] + z) - c[2], r2 = dx * dx + dy * dy + dz * dz; if (r2 > reach * reach || isStreet(I[0] + x, I[1] + y, I[2] + z)) continue; const e = block(I[0] + x, I[1] + y, I[2] + z); if (e && (r2 < 5900 || e.p.kind === 'monolith')) b.push(e); } } yield; } return b; }
const packUp = (b, c) => { const d = new Float32Array(b.length * 4); b.forEach((e, i) => d.set([e.O[0], e.O[2], e.O[3], e.p.h || 6], i * 4)); for (const e of b) sized(e); cand = { b, d, n: b.length, c }; };
function resurvey(all) { const g = g3(); if (all) { const it = survey(g, 112); let r; do r = it.next(); while (!r.done); packUp(r.value, g); job = null; return; } if (!job && Math.hypot(...g.map((v, i) => v - cand.c[i])) > 5) job = { it: survey(g, 112), g }; if (job) for (let i = 0; i < 4; i++) { const r = job.it.next(); if (r.done) { packUp(r.value, job.g); job = null; break; } } }

const PALF = new Float32Array(192); PALETTES.forEach((p, i) => p.forEach((h, j) => [1, 3, 5].forEach((q, k) => { PALF[(i * 8 + j) * 3 + k] = parseInt(h.slice(q, q + 2), 16) / 255; })));
const SUN = (() => { const v = [0.42, 0.95, -0.36, 0.3], l = Math.hypot(...v); return v.map((e) => e / l); })();
const V = { VP: new Float32Array(16), LP: new Float32Array(16), eye3: [0, 0, 0], quiet: [...AT.sleeper, AT.plaza], shop: AT.shop.map((v) => v / P), pal: PALF, cam: [0, 0, 0, 0], camM: new Float32Array(9), sun: [0, 1, 0], bell: -1 };
let q = { scale: 1, shadow: true, reach: 76, detail: 38, level: 0 }; const LEVELS = [{ scale: 1, shadow: true, reach: 76, detail: 38 }, { scale: 0.8, shadow: true, reach: 70, detail: 30 }, { scale: 0.64, shadow: true, reach: 62, detail: 24 }, { scale: 0.56, shadow: false, reach: 56, detail: 26 }, { scale: 0.44, shadow: false, reach: 50, detail: 24 }];
const setLevel = (l) => { q = { ...LEVELS[clamp(l, 0, 4)], level: clamp(l, 0, 4) }; resize(); };
let W = 1, H = 1; function resize() { const cw = innerWidth, ch = innerHeight, dpr = Math.min(devicePixelRatio || 1, 2), s = q.scale * Math.min(dpr, Math.sqrt(2.6e6 / (cw * ch))); W = Math.max(2, Math.round(cw * s)); H = Math.max(2, Math.round(ch * s)); G.size(W, H); canvas.style.width = cw + 'px'; canvas.style.height = ch + 'px'; }
addEventListener('resize', resize); setLevel(QS.has('q') ? +QS.get('q') : touch ? 1 : 0); resurvey(true);

const list = [], casters = [], lampNow = (a, b, c) => { if (!lampAt(a, b, c)) return 0; const d = Math.abs(a - V.shop[0]) + Math.abs(b - V.shop[1]) + Math.abs(c - V.shop[2]); let on = 0.75; if (V.bell >= 0 && d <= 5) on += 2.2 * smooth(d - 0.2, d + 0.4, V.bell) * (1 - smooth(14, 22, V.bell)); return on; };
function camera() {
  const asp = W / H, tanY = 0.52 * (asp < 1 ? asp ** -0.42 : 1), tanX = tanY * asp, pl = smooth(0, 1, st.plan), look = st.view, pit = mix(st.pit + look.p * look.k, clamp(st.pit + 0.3, 0.1, 1.2), pl), cp = Math.cos(pit), sp = Math.sin(pit), right = [1, 0, 0], up = [0, cp, sp], cf = [0, -sp, cp], tall = asp < 1, tgt = [tall ? 0 : -1.15 * st.intro, mix(mix(1.0, look.y, look.k), 0.4, pl) - (tall ? 0.95 : 0.1) * st.intro, (look.z ?? 0) * (asp < 1 ? 0.3 : 1) * look.k * (1 - pl)]; let want = mix(st.dist * mix(1, look.d, look.k) * (1 - 0.16 * st.intro), st.planD, pl * pl);
  if (fr.lean < 0.15) { let into = 0; for (let s = 0.6; s <= want + 0.3; s += 0.3) { const e = tgt.map((v, i) => v - cf[i] * s), w = fr.from(...e); if (w[1] < 0.2) { want = Math.max(1.1, s - 0.3); break; } const d = sd([w[0], w[2], w[3]], w[1]); if (!into && d < 0.28) into = s; else if (into && d > -0.1 && s > into + 0.7) { want = Math.max(1.4, s - 0.75 > into + 0.45 ? s - 0.75 : into - 0.3); break; } } if (into && want > into - 0.3 && want < into + 0.5) want = Math.max(1.3, into - 0.3); } st.seenDist = want < st.seenDist ? mix(st.seenDist, want, 0.45) : mix(st.seenDist, want, 0.07); if (st.snap) { st.seenDist = want; st.snap = false; }
  const eye = tgt.map((v, i) => v - cf[i] * st.seenDist), n = clamp(st.seenDist * 0.28, 0.15, 1.3), f = 420, a = 1 / tanX, b = 1 / tanY, dd = (e) => -(e[0] * eye[0] + e[1] * eye[1] + e[2] * eye[2]), z0 = (f + n) / (f - n), z1 = -2 * f * n / (f - n), tr = dd(right), tu = dd(up), tf = dd(cf), M = V.VP;
  for (let c = 0; c < 3; c++) { M[c * 4] = right[c] * a; M[c * 4 + 1] = up[c] * b; M[c * 4 + 2] = cf[c] * z0; M[c * 4 + 3] = cf[c]; } M[12] = tr * a; M[13] = tu * b; M[14] = tf * z0 + z1; M[15] = tf;
  // on a tall screen the title would cover the frog's face, so slide the picture up behind it (a lens shift: the camera stays put)
  if (!st.on && tall) { const y = 0.7 - fr.p[1], chin = 0.5 - (M[5] * y + M[13]) / (M[7] * y + M[15]) * 0.5, top = $('.sheet').getBoundingClientRect().top / innerHeight; st.lens = clamp((chin + 0.055 - top) * 2, 0, 0.6); }
  const shift = V.shift = tall ? (st.lens ?? 0) * smooth(0, 1, st.intro) : 0; for (let c = 0; c < 4; c++) M[c * 4 + 1] += shift * M[c * 4 + 3];
  { const { r, f, ri, fi } = fr.rows(); V.R = up4(r); V.F = up4(f); V.Ri = up4(ri); V.Fi = up4(fi); V.Rw = r.length > 3 ? r.slice(3) : HOME; V.Fw = f.length > 3 ? f.slice(3) : HOME; V.Pw = fr.u; V.U = fr.U; V.round = fr.wrapped || fr.u[0] || fr.u[1] ? 1 : 0; } V.eye3 = eye; V.Eye = fr.p.map((v, i) => v + eye[0] * V.R[i] + eye[1] * V.U[i] + eye[2] * V.F[i]); V.cam = [tanX, tanY, 0, shift]; V.camM.set([...right, ...up, ...cf]); V.focal = b; Object.assign(V, { N: fr.N, P: fr.p, cf, up, tanX, tanY }); V.dust = { P: [fr.p[0] + st.dust[0], fr.p[1], fr.p[2] + st.dust[1], fr.p[3] + st.dust[2]] }; if (fr.wrapped) { const [a, b] = drift(); V.dust.R = up4(a); V.dust.F = up4(b); V.dust.N = up4(norm3(cross3(b, a))); }
  const s = norm3([dot4(SUN, V.R), dot4(SUN, V.U), dot4(SUN, V.F)]); V.sun = s; const lx = norm3([s[2], 0, -s[0]]), ly = [s[1] * lx[2] - s[2] * lx[1], s[2] * lx[0] - s[0] * lx[2], s[0] * lx[1] - s[1] * lx[0]], E = 30, D = 70, c0 = [0, 0, 11], L = V.LP; [lx, ly, s.map((v) => -v)].forEach((ax, i) => { const k = 1 / (i < 2 ? E : D); for (let c = 0; c < 3; c++) L[c * 4 + i] = ax[c] * k; L[12 + i] = -dot3(ax, c0) * k; }); L[3] = L[7] = L[11] = 0; L[15] = 1;
}
const project = (p, u) => { const s = fr.to(p, u), M = V.VP, w = M[3] * s[0] + M[7] * s[1] + M[11] * s[2] + M[15]; return { x: ((M[0] * s[0] + M[4] * s[1] + M[8] * s[2] + M[12]) / w * 0.5 + 0.5) * innerWidth, y: (0.5 - (M[1] * s[0] + M[5] * s[1] + M[9] * s[2] + M[13]) / w * 0.5) * innerHeight, w, off: s[3], d: Math.hypot(s[0], s[1], s[2]) }; };

function gather(t) {
  list.length = casters.length = 0; pen.u = fr.u; const c = Math.cos(fr.lean), s = Math.sin(fr.lean), a = fr.a, [x, y0, z, w] = fr.p, { cf, up, tanX, tanY, eye3: eye } = V, kx = Math.hypot(1, tanX), ky = Math.hypot(1, tanY), flat = V.low = fr.lean > 1.5, ringing = st.bell > 0.5 && st.bell < 22, reach = flat ? (ringing ? 21 : Math.min(62, st.planD * 0.92)) : q.reach, R = V.R, U = V.U, F = V.F;
  const show = (b, bx, bz, bw, h, by = 0) => {
    const dx = bx - x, dz = bz - z, dw = bw - w, v = c * (a[0] * dx + a[1] * dz + a[2] * dw), lo = by - y0, e = b.he, th = c * (Math.abs(a[0]) * e[0] + Math.abs(a[1]) * e[1] + Math.abs(a[2]) * e[2]); if (v < s * lo - th || v > s * (lo + h) + th) return; const rad = b.rad; const d2 = dx * dx + dz * dz + dw * dw, mono = b.p.kind === 'monolith'; if (d2 > (mono && !flat ? 12100 : reach * reach)) return;
    if (fr.wrapped) { // along a loop every building in the picture is one long wall
      const I = V.Ri, J = V.Fi, sr = I[0] * dx + I[2] * dz + I[3] * dw, sf = J[0] * dx + J[2] * dz + J[3] * dw, er = Math.abs(I[0]) * e[0] + Math.abs(I[2]) * e[1] + Math.abs(I[3]) * e[2], ef = Math.abs(J[0]) * e[0] + Math.abs(J[2]) * e[1] + Math.abs(J[3]) * e[2]; if (Math.abs(sr) - er > reach || Math.abs(sf) - ef > reach || cf[1] * (h - eye[1]) + cf[2] * (sf + ef - eye[2]) < 0 && sf + ef < eye[2] - 30) return;
      const E = V.Eye; if (b.i !== undefined && E[1] < h && Math.abs(E[0] - bx) < e[0] && Math.abs(E[2] - bz) < e[1] && Math.abs(E[3] - bw) < e[2]) return; if (!b.balls) bake(b); b.d = Math.sqrt(d2); b.close = b.d < q.detail; list.push(b); if (b.d < 38 && q.shadow) casters.push(b); if (b.nb) G.put(b.d < 17 ? 1 : 0, b.balls, b.nb); return;
    }
    const my = flat ? 0 : by + h / 2 - y0, br = flat ? rad : Math.hypot(rad, h / 2), qr = R[0] * dx + R[2] * dz + R[3] * dw + R[1] * my, qu = U[0] * dx + U[2] * dz + U[3] * dw + U[1] * my, qf = F[0] * dx + F[2] * dz + F[3] * dw + F[1] * my, d = Math.sqrt(d2);
    if (!b.balls) bake(b); b.close = d < q.detail && fr.lean < 1.2; b.d = d; if (d < 38 && q.shadow && !flat) casters.push(b);
    const ex = qr - eye[0], ey = qu - eye[1], ez = qf - eye[2], dep = cf[1] * ey + cf[2] * ez, vy = up[1] * ey + up[2] * ez; if (flat && dep < st.seenDist - 1.5) return; const seen = dep > -br && Math.abs(ex) < Math.max(0, dep) * tanX + br * kx && Math.abs(vy) < Math.max(0, dep) * tanY * (1 + V.shift) + br * ky; if (!seen && d > 26) return; const E = V.Eye; if (!flat && b.i !== undefined && E[1] < h && Math.abs(E[0] - bx) < e[0] && Math.abs(E[2] - bz) < e[1] && Math.abs(E[3] - bw) < e[2]) return; if (seen) list.push(b); // (a building you're filming from inside of isn't drawn)
    if (flat) { b.lowBalls ??= lowOnes(b); if (b.lowBalls.length) G.put(0, b.lowBalls, b.lowBalls.length / 32); } else if (b.nb) { const n = d < q.detail * 1.1 ? b.nb : Math.min(b.nb, b.big); G.put(d < 17 ? 1 : 0, b.balls, n); }
    if (b.pipes.length && d < 24 && !flat) for (const p of b.pipes) chimney(pen, p, t, b.seed);
  };
  const D = cand.d; for (let i = 0; i < cand.n; i++) { const o = i * 4; show(cand.b[i], D[o], D[o + 1], D[o + 2], D[o + 3]); }
  for (const b of marks) show(sized(b), b.O[0], b.O[2], b.O[3], b.p.h || 4, b.O[1]);
  const A = Math.round(x / P); for (let i = A - 7; i <= A + 7; i++) { let b = way.get(i); if (!b) way.set(i, b = bake({ p: BY.causeway[0], M: [[0, 1], [1, 1], [2, 1]], O: [i * P, 0, 28, 0], pal: 0, seed: (i * 37 & 255) + 3, rad: 7.7 })); show(sized(b), i * P, 28, 0, 6.2); }
  list.sort((p, r) => p.d - r.d);
}
const lowOnes = (b) => { const o = []; for (let i = 0; i < b.nb; i++) { const e = i * 32; if (Math.abs(b.balls[e + 1] - 0.55) * b.balls[e + 9] < 1) for (let k = 0; k < 32; k++) o.push(b.balls[e + k]); } return new Float32Array(o); };

const BACK = [LOOP[0] / 2, 0], TEAL = [0.4, 1, 0.9], lights = { addGlow: (c, col, R, u = HOME) => pen.each(c, pen.u[0] + u[0], pen.u[1] + u[1], R * 1.06, (r, y, f, h) => G.addGlow([r, y, f, h], col, R)) };
function life(t, dt) {
  pen.u = HOME; const g = g3(), y = st.y, I = g.map((v) => Math.round(v / P)), pl = st.plan > 0.5, k = pl ? Math.min(8, Math.ceil(st.planD * 0.075) + 1) : 5, N = V.N;
  for (let a = -k; a <= k; a++) for (let b = -k; b <= k; b++) for (let c = -k; c <= k; c++) { const A = I[0] + a, B = I[1] + b, C = I[2] + c, dx = A * P - fr.p[0], dz = B * P - fr.p[2], dw = C * P - fr.p[3], h = N[0] * dx + N[1] * ((pl ? 0.55 : 3.5) - fr.p[1]) + N[2] * dz + N[3] * dw; if (Math.abs(h) > 4.2) continue; const on = lampNow(A, B, C); if (!on) continue; const d2 = dx * dx + dz * dz + dw * dw;
    if (pl) { const big = on > 1.2, ringing = st.bell > 0.5 && st.bell < 22; if (ringing ? !big && d2 > 900 : (V.R[0] * dx + V.R[2] * dz + V.R[3] * dw, V.cf[1] * (V.U[0] * dx + V.U[2] * dz + V.U[3] * dw) + V.cf[2] * (V.F[0] * dx + V.F[2] * dz + V.F[3] * dw)) < -1.5 || d2 > (st.planD * 0.95) ** 2) continue; lights.addGlow([A * P, 0.55, B * P, C * P], [1, 0.62, 0.26].map((v) => v * (big ? 1.4 : 0.55)), (big ? 2.4 : 1.3) * Math.max(1, st.planD / 55)); continue; } lights.addGlow([A * P, 3.5, B * P, C * P], [1, 0.6, 0.26].map((v) => v * on * 0.33), 3.4 + on * 0.6); const lit = Math.abs(h) < 1.2 && Math.hypot(A * P - V.Eye[0], 3.5 - V.Eye[1], B * P - V.Eye[2], C * P - V.Eye[3]) > 4.5; if (lit) lantern(pen, A * P, B * P, C * P, on, t, d2 < 900);
    lights.addGlow([A * P, 3.5, B * P, C * P], [0.12, 0.62, 0.55].map((v) => v * on * 0.33), 3.4 + on * 0.6, BACK); if (lit) { pen.u = BACK; lantern(pen, A * P, B * P, C * P, on, t + 2, d2 < 900, TEAL); pen.u = HOME; }
    if (d2 < 1500) for (const back of [0, 1]) { const f = folkAt(A, B, C, back); if (f) neighbour(pen, f, t, false); } }
  const talk = st.talker; for (const h of hosts) if (near(g, h.stop.host, 42)) neighbour(pen, h, t, talk === h && st.talkT > t); for (const n of passers) if (near(g, [n.at[0], n.at[2], n.at[3]], 42)) neighbour(pen, n, t, talk === n && st.talkT > t);
  { const L = 58, u = (t * 1.5) % (L * 2), go = u < L, zz = 60 + (go ? u : 2 * L - u); mail.at = [1.35, 0, zz, 14]; mail.f = [0, go ? 1 : -1, 0]; mail.r = [go ? 1 : -1, 0, 0]; if (Math.abs(zz - g[1]) < 40 && Math.hypot(g[0], g[2] - 14) < 30) crab(pen, mail, t); }
  pen.each([g[0], y, g[1], g[2]], fr.u[0], fr.u[1], 2, (r, h, f, o, again) => { if (again && pen.crowds(r, h, f)) return; pen.local = true; frog(pen, [r, h, f, o], st.dir, t, st.walk, Math.min(1, st.sp / 4.4), st.look); pen.local = false; }); // look along a loop and that's you, and you again
  if (!fr.wrapped) st.swarmU = [...fr.u]; pen.u = st.swarmU; swarm(pen, sw, fr, t, lights); eel(pen, fr, t); pen.u = HOME; if (near(g, AT.stones, 45)) stoneArm(pen, t, stops[2].got); if (near(g, AT.nursery, 24)) nursery(pen, t, lights); if (near(g, AT.sleeper, 95)) sleeper(pen, fr, t, st.eye ?? 0, lights, st.sixth); if (near(g, AT.shop, 40)) bell(pen, t, st.rungAt);
}

// ---------- what gets said ----------
function speak(who, text) { if (st.talker !== who || st.line !== text) { st.talker = who; st.line = text; st.talkT = st.t + Math.min(3.2, text.length * 0.035); $('#say p').textContent = fill(text); snd.say(who.c, text.length); } st.sayUntil = st.t + 0.3; }
function talkAbout(g, dt) {
  const here = home(), now = here ? [pinned, ...stops].find((s) => s && near(g, s.at, s.r) && !s.got) /* the one you picked speaks first */ ?? stops.find((s) => near(g, s.at, s.r)) : undefined; for (const s of stops) if ((here || s.id === 'round') && near(g, s.at, s.reach ?? s.r)) { if (!s.seen && near(g, s.at, s.r)) { s.seen = true; save(); } if (!s.got && s.done(g, s.s)) stamp(s); } if (now) now.s.t = (now.s.t ?? 0) + dt;
  let said = false; const settling = now?.i === 0 && !known.walk && did.on < 9 && !near(g, hosts[0].stop.host, 2.7); /* find your feet first */ if (now && !now.got && !settling) { const h = hosts[now.i]; if (now.s.first === undefined) now.s.first = !!now.alt?.(); speak(h, now.s.first ? STOPS[now.i].alt : now.ask); said = true; }
  if (!said && here && !stops[6].got && near(g, AT.gate, 6.5)) { speak(gateKeeper, GATE); said = true; } if (!said) for (const n of passers) if (near(g, [n.at[0], n.at[2], n.at[3]], 4.2) && apart(n.u ?? HOME) < 2.2) { speak(n, n.say); said = true; break; } if (!said && here && near(g, [mail.at[0], mail.at[2], mail.at[3]], 3.6)) { speak(mail, MAIL); said = true; }
  const el = $('#say'); if (st.sayUntil > st.t && st.plan < 0.3 && st.talker && !(fr.wrapped && apart(st.talker.u ?? HOME) > 0.6 && st.talker.stop?.id !== 'round')) { const p = project([st.talker.at[0], st.talker.at[1] + 1.75 * (st.talker.k ?? 1), st.talker.at[2], st.talker.at[3]], st.talker.u); const vis = p.w > 0.5 && Math.abs(p.off) < 0.7 && st.talker.stop?.id !== 'nursery' /* never in front of the eggs */; if (fr.wrapped && !vis) { el.hidden = true; return; } const w = Math.min(330, innerWidth * 0.76) / 2 + 8; st.sx = clamp(vis ? p.x : innerWidth / 2, w, innerWidth - w); const crown = project([g[0], st.y + 1.45, g[1], g[2]], fr.u).y; st.sy = clamp(vis ? Math.min(p.y, crown) : innerHeight * 0.2, 130, innerHeight * 0.62); el.classList.toggle('off', !vis); el.hidden = false; el.style.transform = `translate(${st.sx.toFixed(1)}px,${st.sy.toFixed(1)}px)`; } else el.hidden = true;
}
const gateKeeper = { at: g4([64.6, 148.6, 28]), c: 2, hat: 1 }; passers.push({ ...gateKeeper, say: GATE });

// ---------- the ball: six ways out, and which way the next thing lies ----------
const bx = $('#compass').getContext('2d');
function compass() {
  const c = bx, S = 232, m = S / 2, R = 78, T = 0.56, ct = Math.cos(T), sn = Math.sin(T), at = (v) => { const r0 = dot3(v, fr.r), f0 = dot3(v, fr.f), a = dot3(v, fr.a), z = v.length > 3, x0 = r0 + (z ? v[3] * fr.rw[0] + v[4] * fr.rw[1] : 0), y0 = f0 + (z ? v[3] * fr.fw[0] + v[4] * fr.fw[1] : 0); return at2(x0, y0, a); }, at2 = (r0, f0, a) => { const r = r0 * 0.95 + f0 * 0.312, f = f0 * 0.95 - r0 * 0.312; /* seen from a little to one side, so that ahead and ana never fall on one line */ return [m + r * R, m - (f * sn + a * ct) * R, f * ct - a * sn]; }; c.clearRect(0, 0, S, S); c.lineCap = 'round';
  const g = c.createRadialGradient(m - 20, m - 26, 8, m, m, R + 8); g.addColorStop(0, 'rgba(30,86,96,.72)'); g.addColorStop(1, 'rgba(5,24,34,.78)'); c.fillStyle = g; c.beginPath(); c.arc(m, m, R + 7, 0, 7); c.fill(); c.strokeStyle = 'rgba(217,241,228,.55)'; c.lineWidth = 2; c.stroke();
  c.fillStyle = 'rgba(217,241,228,.20)'; c.beginPath(); c.ellipse(m, m, R, R * sn, 0, 0, 7); c.fill(); c.strokeStyle = 'rgba(217,241,228,.75)'; c.lineWidth = 2; c.stroke();
  const n = nextStop(); let pin = null; if (n) { const t = target(n), v = t.map((e, i) => e - g3()[i]), l = Math.hypot(...v); if (l > 2.5) pin = v.map((e) => e / l); }
  const names = UI.ways, dirs = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]], seen = (v) => !fr.wrapped || Math.hypot(dot3(v, fr.r), dot3(v, fr.f), dot3(v, fr.a)) > 0.25, items = [...dirs.map((d, i) => ({ p: at(d), s: names[i], ok: seen(d) })).filter((e) => e.ok), ...fr.order.flatMap((k) => [1, -1].map((q) => ({ p: at([0, 0, 0, k ? 0 : q, k ? q : 0]), s: UI.rounds[k] })))].sort((a, b) => a.p[2] - b.p[2]).reverse(); c.textAlign = 'center'; c.textBaseline = 'middle';
  for (const { p, s } of items) { const k = clamp(0.62 - p[2] * 0.38, 0.3, 1); c.strokeStyle = `rgba(233,251,242,${k * 0.6})`; c.lineWidth = 2; c.beginPath(); c.moveTo(m, m); c.lineTo(mix(m, p[0], 0.66), mix(m, p[1], 0.66)); c.stroke(); const long = s.length > 4 || s.length < 4 || s === 'kata'; c.font = `600 ${long ? 25 : 27}px "Grenze Gotisch",Grenze,serif`; c.fillStyle = `rgba(233,251,242,${k})`; c.fillText(long && s.length > 4 ? s[0].toUpperCase() : s === 'east' || s === 'west' ? s[0].toUpperCase() : s, mix(m, p[0], 0.9), mix(m, p[1], 0.9)); }
  if (pin) { const p = at(pin), e = at(pin.map((v, i) => v - fr.a[i] * dot3(pin, fr.a))); c.strokeStyle = 'rgba(255,208,122,.9)'; c.lineWidth = 5; c.beginPath(); c.moveTo(m, m); c.lineTo(p[0], p[1]); c.stroke(); if (Math.abs(dot3(pin, fr.a)) > 0.12) { c.setLineDash([3, 8]); c.lineWidth = 3; c.beginPath(); c.moveTo(p[0], p[1]); c.lineTo(e[0], e[1]); c.stroke(); c.setLineDash([]); } c.fillStyle = '#ffd07a'; c.beginPath(); c.arc(p[0], p[1], 11, 0, 7); c.fill(); }
  // where you are round the loops, on the ball's rim: home at the top, the other lanterns at the bottom
  if (fr.wrapped || !home()) [0, 1].forEach((k) => { const Q = R + 20 + k * 11, a = fr.u[k] / LOOP[k] * Math.PI * 2 - HALF; if (k && !fr.order.includes(1) && Math.abs(fr.u[1]) < 0.5) return; c.strokeStyle = 'rgba(217,241,228,.35)'; c.lineWidth = 2; c.beginPath(); c.arc(m, m, Q, 0, 7); c.stroke(); for (const [h, col] of k ? [[0, '#ffd07a']] : [[0, '#ffd07a'], [Math.PI, '#5fe0cf']]) { c.fillStyle = col; c.beginPath(); c.arc(m + Math.cos(h - HALF) * Q, m + Math.sin(h - HALF) * Q, 4, 0, 7); c.fill(); } c.fillStyle = '#ff7f63'; c.beginPath(); c.arc(m + Math.cos(a) * Q, m + Math.sin(a) * Q, 7, 0, 7); c.fill(); });
  c.fillStyle = '#ff7f63'; c.beginPath(); c.arc(m, m, 8, 0, 7); c.fill(); const w = n ? UI.blocks(far(n)) : ''; if ($('#where').textContent !== w) $('#where').textContent = w;
}
const tags = new Map(); function label(key, text, p, cls = '') { let e = tags.get(key); if (!e) { e = document.createElement('span'); $('#tags').append(e); tags.set(key, e); } const s = project(p), ok = s.w > 0.5 && Math.abs(s.off) < 6 && s.x > 10 && s.x < innerWidth - 10 && s.y > 10 && s.y < innerHeight - 10; e.hidden = !ok; if (!ok) return; if (e.textContent !== text) e.textContent = text; e.className = 'tag ' + cls; e.style.transform = `translate(${s.x.toFixed(1)}px,${s.y.toFixed(1)}px) translate(-50%,-150%)`; }
function labels(g) {
  for (const e of tags.values()) e.hidden = true; if (st.plan > 0.9) { label('you', UI.here, [g[0], 0.55, g[1], g[2]]); const n = nextStop(); for (const s of stops) if (s.got || s === n) label(s.id, s.got ? s.name : UI.next, g4(s.via ? s.at : s.pin ?? s.at, 0.55), s === n ? 'next' : ''); return; }
  if (st.plan > 0.05 || !st.on) return; if (near(g, AT.angle, 11)) label('ang', Math.round(wedgeAngle(fr.a) * 180 / Math.PI) + '°', [AT.angle[0], 0.1, AT.angle[1] - 2.9, AT.angle[2]], 'big'); if (near(g, AT.nursery, 5.4)) label('eggs', UI.count(seenNow.size), [...fr.r.map((v, i) => AT.nursery[i] + v * (W < H ? 1.15 : 2.1))].toSpliced(1, 0, W < H ? EGGY - 1.7 : EGGY - 0.5), 'big');
}
let seenNow = new Set(); function countEggs() { seenNow = new Set(); EGGS.forEach((v, i) => { const p = [AT.nursery[0] + v[0] * 2 * EGG, EGGY + v[1] * 2 * EGG, AT.nursery[1] + v[2] * 2 * EGG, AT.nursery[2] + v[3] * 2 * EGG]; if (Math.abs(dot4(fr.N, p.map((e, q) => e - fr.p[q]))) < EGG * 0.8) { seenNow.add(i); eggs.add(i); } }); }

// ---------- time ----------
function step(dt) {
  st.t += dt; const g0 = g3();
  if (!st.on && !calm && !st.resumed) { const s = Math.sin(st.t * 0.22), d = 0.5 * 0.22 * Math.cos(st.t * 0.22) * dt; fr.turn(d); fr.yaw(0.02 * dt * Math.cos(st.t * 0.13)); }
  if (st.turnLeft) { const u = 1 - Math.abs(st.turnLeft) / HALF, v = (0.25 + 5 * Math.sqrt(Math.max(0, u * (1 - u)))) * (calm ? 3 : 0.95) * dt, d = Math.min(Math.abs(st.turnLeft), Math.max(v, 0.004)) * Math.sign(st.turnLeft); fr.turn(d); st.turnLeft -= d; if (Math.abs(st.turnLeft) < 1e-5) { st.turnLeft = 0; fr.square(1); st.turned = true; } } 
  if (st.loopGo) { const { k, to } = st.loopGo, left = to - fr.loops[k].t, u = 1 - Math.abs(left) / HALF, v = (0.25 + 5 * Math.sqrt(Math.max(0, u * (1 - u)))) * (calm ? 3 : 0.95) * dt; fr.swing(k, Math.abs(left) <= Math.max(v, 0.004) ? left : Math.max(v, 0.004) * Math.sign(left)); if (Math.abs(to - fr.loops[k].t) < 1e-6) { st.loopGo = null; if (st.planNext && !fr.wrapped) { st.planNext = false; setPlan(true); } else if (st.planNext) into(fr.order.at(-1)); } }
  else if (fr.wrapped && st.into === null && twist === null) for (const k of fr.order) { const t = fr.loops[k].t; if (Math.abs(Math.abs(t) - HALF) > 1e-6) { st.loopGo = { k, to: Math.abs(t) > HALF / 2 ? Math.sign(t) * HALF : 0 }; break; } } // let go of a loop and it finishes the turn, or falls back
  st.warp += (((st.turnLeft || st.loopGo) && !calm ? 1 : 0) - st.warp) * (1 - Math.exp(-dt * 6)); if (st.hand > 0) { st.hand -= dt; if (fr.offSquare() > 0.6) st.turned = true; }
  if (!fr.wrapped) fr.tidy(); if (st.on && !fr.wrapped && !st.turnLeft && twist === null && fr.offSquare() < 0.2) fr.square(1 - Math.exp(-dt * 4));
  st.intro = clamp(st.intro + (st.on ? -dt / 1.1 : dt), 0, 1); if (st.on && st.intro > 0 && look === null && !st.resumed) fr.yaw(-Math.atan2(fr.f[0], fr.f[1]) * Math.min(1, dt * 5) * (Math.abs(fr.f[2]) < 0.3 ? 1 : 0));
  st.idle = st.on && st.sp < 0.2 && !st.turnLeft ? st.idle + dt : 0; if (st.on && (st.intro > 0 || st.idle > 9 && st.plan < 0.1)) { const to = st.intro > 0 ? 0 : 2.8, h = Math.atan2(st.dir[0], st.dir[1]), d = Math.atan2(Math.sin(to - h), Math.cos(to - h)), n = h + d * (1 - Math.exp(-dt * 5)); st.dir = [Math.sin(n), Math.cos(n)]; } // left alone, the frog turns round to see if you're still there
  st.plan = clamp(st.plan + (st.planOn ? 1 : -1) * dt / (calm ? 0.3 : 1.7), 0, 1); if (twist === null && !st.planOn) st.lean = Math.max(0, (st.lean ?? 0) - dt * 1.6); fr.lean = Math.max(smooth(0, 1, st.plan) * HALF, st.planOn ? 0 : st.lean ?? 0);
  // walking
  let mx = stick.x, my = stick.y; const K = (...a) => a.some((k) => keys.has(k)); if (K('d', 'arrowright')) mx += 1; if (K('a', 'arrowleft')) mx -= 1; if (K('w', 'arrowup')) my += 1; if (K('s', 'arrowdown')) my -= 1; if (st.auto) [mx, my] = st.auto; const l = Math.hypot(mx, my); let moved = 0; const fast = K('shift') || stick.id !== null && l > 0.96;
  if (st.on && l > 0.08 && !st.turnLeft && !st.loopGo && $('#leaflet').hidden) { const v = Math.min(1, l) * (fast ? 7.4 : 4.6) * (st.plan > 0.5 ? 1.8 : 1), n = Math.max(1, Math.ceil(v * dt / 0.12)); for (let i = 0; i < n; i++) moved += walkBy(mx / l * v * dt / n, my / l * v * dt / n); const d = st.dir, k = 1 - Math.exp(-dt * 11), t = [mix(d[0], mx / l, k), mix(d[1], my / l, k)], q = Math.hypot(...t) || 1; st.dir = q < 0.05 ? [mx / l, my / l] : t.map((e) => e / q); if (stick.id !== null && !fr.wrapped /* round a loop, sideways has to stay sideways or you'd walk in circles */ && Math.abs(mx) > 0.25 && my > -0.3) { fr.yaw(-mx * dt * 0.9 * -1 * -1); } }
  const sp = moved / Math.max(dt, 1e-3); st.sp = mix(st.sp, sp, 1 - Math.exp(-dt * 10)); st.walk += moved * 1.9; did.walk += moved; if (st.on) teach(dt); const sn = Math.floor(st.walk / Math.PI); if (sn !== st.stepN) { st.stepN = sn; if (st.sp > 0.5) snd.step(sn & 1); } if (st.on && !st.turnLeft) magnet(dt); st.y = mix(st.y, floorAt(g3()), 1 - Math.exp(-dt * 14)); fr.p[1] = 0.55 + st.y; st.look = Math.sin(st.t * 0.6) * (st.sp < 0.3 ? 1 : 0);
  { const v = VIEWS.find((e) => near(g3(), e.at, e.r)), k = 1 - Math.exp(-dt * 1.7), w = st.view; if (v) { if (w.k < 0.02) Object.assign(w, { p: v.p, d: v.d, y: v.y, z: v.z ?? 0 }); for (const e of ['p', 'd', 'y', 'z']) w[e] = mix(w[e], v[e] ?? 0, k); } w.k = mix(w.k, v ? 1 : 0, k); }
  const g = g3(); if (st.bell >= 0) { st.bell += dt * 1.55; st.rungAt += dt; if (st.bell > 23) { st.bell = -1; st.rungAt = -1; } } V.bell = st.bell;
  const inYard = near(g, [56, 178, 56], 15), looks = inYard && home() && !fr.wrapped && facing() === 0 && !st.turnLeft; st.sixth = clamp(st.sixth + dt * (inYard && fr.order.includes(1) && !st.loopGo ? 0.7 : -1.2), 0, 0.92); const was = st.awake; st.awake = clamp(st.awake + dt * (looks ? 0.5 : -0.35), 0, 1); if (was < 0.4 && st.awake >= 0.4 && looks) snd.eye(); const wink = st.awake > 0.98 && st.t % 9 < 0.5 ? Math.abs(Math.sin(st.t % 9 * Math.PI * 2)) : 0; st.eye = smooth(0.35, 0.95, st.awake) * 0.92 * (1 - wink * 0.95);
  if (near(g, AT.nursery, 5.4) && home()) countEggs(); { const d = Math.hypot(...g.map((v, i) => v - AT.sleeper[i])); snd.tick(st.t, clamp(1 - d / 60, 0, 1), Math.max(0, d - 11), fr.u); } resurvey();
}
function draw() {
  camera(); const pl = smooth(0, 1, st.plan), t = st.t; pen.reset(fr, V); G.clearBalls(); G.glowN = 0; gather(t); life(t); for (let i = 0; i < 3; i++) if (pen.n[i]) G.put(i, pen.d[i], pen.n[i]); G.glass = { data: pen.glass, n: pen.ng };
  Object.assign(V, { time: t, plan: pl, fog: mix(0.0195, 0.006 * 46 / st.planD, pl), shadows: q.shadow && pl < 0.25, warp: st.warp * 0.22 }); G.render(V, list, casters);
  const g = g3(); if (st.on) { talkAbout(g, st.dt ?? 0); compass(); $('#ringit').hidden = !canRing(); loopKeys.hidden = !(known.loops || stops[7].got); } labels(g); if (hint.until && t > hint.until) { hideCard(); const n = queue.shift(); if (n) card(...n); }
}
let last = 0, slow = 0, quick = 0; function loop(ms) { const raw = Math.min(0.25, (ms - last) / 1000); last = ms; const dt = st.dt = Math.min(raw, 0.05); if (!st.manual) { step(dt); draw(); if (!QS.has('q') && st.t > 1.5 && document.visibilityState === 'visible') { slow = raw > 0.026 ? slow + 1 : Math.max(0, slow - 1.5); if (slow > 40 && q.level < 4) { setLevel(q.level + 1); slow = -30; } } } requestAnimationFrame(loop); }
canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); location.reload(); });

function go(g, f, a) { unwrap(); put3(g); if (f) { fr.f = norm3(f); fr.a = norm3(a); fr.r = [1, 0, 0]; const c = [fr.f[1] * fr.a[2] - fr.f[2] * fr.a[1], fr.f[2] * fr.a[0] - fr.f[0] * fr.a[2], fr.f[0] * fr.a[1] - fr.f[1] * fr.a[0]]; fr.r = c; fr.tidy(); } st.y = floorAt(g); fr.p[1] = 0.55 + st.y; st.snap = true; resurvey(true); }
if (QS.has('at')) { const [n, side] = QS.get('at').split(','), s = stops.find((e) => e.id === n); const from = { corner: [0, -5, 0], causeway: [0, 18, 0], stones: [0, 40, 14], shop: [0, 92, 14], ring: [32, 98, 14], angle: [56, 117, 14], nursery: [63, 143.5, 28], sleeper: [56, 171, 56], round: [56, 176, 56] }[n]; if (n === 'round') { known.loops = 1; pinned = stops[8]; } if (s) go(from, n === 'ring' ? [1, 0, 0] : [0, 1, 0], side === 'w' ? (n === 'ring' ? [0, 1, 0] : [1, 0, 0]) : [0, 0, 1]); }
else if (kept && [kept.g, kept.f, kept.a].every((v) => Array.isArray(v) && v.length === 3 && v.every(Number.isFinite)) && sd(kept.g) > 0.2) { go(kept.g, kept.f, kept.a); if (Array.isArray(kept.u) && kept.u.length === 2 && kept.u.every(Number.isFinite)) fr.u = kept.u.map(lap); st.resumed = true; }
setInterval(() => { if (st.on && !st.manual && !st.turnLeft) save(); }, 4000);
window.__rl = { fr, st, stops, step, draw, go, quarter, into, setPlan, begin, act, setLevel, eggs, V, list, stat: () => ({ blocks: list.length, cast: casters.length, tets: list.reduce((n, b) => n + (V.low ? b.p.low : b.close ? b.p.n : b.p.near), 0), balls: G.lods.map((l) => l.n), glow: G.glowN, cand: cand.n, level: q.level }) };
requestAnimationFrame((t) => { last = t; loop(t); });
