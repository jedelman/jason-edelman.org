// Dawn Chorus: the loop and the hand. Owns the game clock, the pointer and the keyboard.

import { pick, cx, cy } from './hex.js';
import { TOOLS } from './data.js';
import { createSim, SWEEP, DUSK, NIGHT, STEP } from './sim.js';
import { createRenderer } from './render.js';
import { createAudio } from './audio.js';
import { takeFor, allowSongs } from './songs.js';
import { createUI } from './ui.js';
import { enter, placeAt, nearestPlace, placeLabel } from './atlas.js';
import * as Land from './land.js';
import * as Account from './account.js';
import { createBook, observe } from './book.js';
import { createWalk, WALK_PACE } from './walk.js';

const canvas = document.getElementById('map');
const G = {
  sim: null, r: null, audio: createAudio(), ui: null,
  place: null, // null is the classic land; otherwise a place from the atlas
  speed: 1, paused: true, held: 0, begun: false, wild0: 0,
  // a land kept on the real calendar (js/land.js): { land, watching }. null for a game played at game speed
  keep: null, saved: Land.load(),
  book: createBook(), // the field guide, read off the sim's events (js/book.js)
  walk: null, // the land on foot (js/walk.js)
  me: null, // the signed-in account's DID; its land lives in its own repository (js/account.js)
  state: { tool: null, offer: null, valid: null, selPair: null, selTile: -1, hover: -1, hoverOk: null, showHold: false },
  do: {},
};
const S = G.state;
const HOTKEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0', '-'];
const CUE = { sow: 'plant', thicket: 'plant', grove: 'plant', flood: 'water', burn: 'fire', boxS: 'place', boxL: 'place', platform: 'place', rewild: 'plant', easement: 'held', alarm: 'mob' };

function panOf(tile) { const [sx] = G.r.toScreen(cx(tile), cy(tile)); return Math.max(-1, Math.min(1, (sx / G.r.view.w) * 2 - 1)) * 0.8; }
function inView(tile) { const [sx, sy] = G.r.toScreen(cx(tile), cy(tile)); return sx > -80 && sy > -80 && sx < G.r.view.w + 80 && sy < G.r.view.h + 80; }

function newGame(seed) {
  let s = seed;
  if (s == null) { s = (Date.now() % 99991) + 1; }
  G.keep = null; document.body.classList.remove('keep');
  useSim(createSim({ seed: s, ...enter(G.place) }));
  G.paused = false; G.speed = 1;
  if (G.ui) G.ui.syncSpeed();
  if (G.begun) G.audio.cue('season');
}
function useSim(sim, book = createBook()) {
  G.sim = sim; G.book = book;
  G.wild0 = G.sim.wildCount();
  G.r = createRenderer(canvas, G.sim);
  Object.assign(S, { tool: null, offer: null, valid: null, selPair: null, selTile: -1, hover: -1, hoverOk: null, showHold: false });
  toldGather = -1;
  if (G.ui) { G.ui.reset(); G.r.fit(G.ui.pad()); }
  if (G.walk) G.walk.rebind(walkAt);
}
let walkAt = null; // where a walker who has crossed into another land comes in

// ---------- the account ----------
// Write the kept land to the keeper's repository a few seconds after the last act (and once a day, for its summary).
let pushT = 0, pushedDay = -1, pushing = false;
function push(now) {
  if (!G.me || !G.keep || G.keep.visit) return;
  pushedDay = G.sim.dayIdx();
  clearTimeout(pushT);
  pushT = setTimeout(async () => {
    pushT = 0;
    if (pushing || !G.me || !G.keep || G.keep.visit) return;
    pushing = true;
    const land = G.keep.land;
    try {
      // another browser may have written since this one last looked: keep what it wrote
      const remote = await Account.readLand(), both = remote && Account.sameLand(remote, land) ? Account.merge(remote, land) : land;
      await Account.writeLand(both, Account.summaryOf(G.sim, G.book)); G.ui.syncAccount('saved');
      if (Account.ahead(both, land)) { G.saved = both; Land.save(both); if (G.keep && G.keep.land === land) await openKept(both); }
    }
    catch (err) { G.ui.syncAccount('unsaved'); G.ui.toast(`Your land could not be saved to your account: ${err.message}. It is still kept in this browser.`, 'warn', -1, 8); }
    pushing = false;
  }, now ? 0 : 4000);
}
// Signed in (or out). The account's land and this browser's are brought together: the same land keeps every act
// either has; a different one gives way to the account's, and the browser's is set aside, not lost.
async function onAccount(did) {
  G.me = did;
  G.ui.syncAccount();
  if (!did) return;
  let remote;
  try { remote = await Account.readLand(); } catch (err) { G.ui.toast(`Your account's land could not be read: ${err.message}.`, 'warn', -1, 8); return; }
  const local = G.saved;
  if (remote && local && Account.sameLand(remote, local)) {
    const both = Account.merge(remote, local);
    G.saved = both; Land.save(both);
    if (G.keep && !G.keep.visit) { if (Account.ahead(both, G.keep.land)) await openKept(both); else G.keep.land = both; }
    if (Account.ahead(both, remote) && G.keep && !G.keep.visit) push(true);
    else if (Account.ahead(both, remote)) Account.writeLand(both).catch(() => {});
  } else if (remote) {
    if (local) { try { localStorage.setItem('dawnchorus.land.before', JSON.stringify(local)); } catch (e) { /* storage may be unavailable */ } }
    G.saved = remote; Land.save(remote);
    if (local) G.ui.toast('Your account keeps a land of its own. This browser now keeps that one; the land it kept before is set aside.', 'info', -1, 9);
    if (G.keep && !G.keep.visit) await openKept(remote);
  } else if (local) {
    try { await Account.writeLand(local, G.keep && !G.keep.visit ? Account.summaryOf(G.sim, G.book) : undefined); } catch (err) { G.ui.toast(`Your land could not be saved to your account: ${err.message}.`, 'warn', -1, 8); }
  }
  G.ui.syncAccount();
  G.ui.syncKeep();
}

// ---------- a kept land ----------
// Open the land kept in this browser at the start of today, then play this morning through to now at double speed.
let opening = 0;
// opts.live opens it at this moment instead, and opts.at is where someone on foot comes in.
async function openKept(land, visit = null, opts = {}) {
  const my = ++opening, before = G.keep;
  G.keep = null;
  const live = Land.tickAt(land, Date.now());
  const days = Math.floor(live / Math.round(30 / STEP));
  G.ui.busy(days > 2 ? `Catching up on ${days} days\u2026` : 'Opening your land\u2026');
  let got;
  const book = createBook();
  const until = opts.live ? live : Land.openAt(land, live);
  try {
    got = await Land.openLand(land, { until, onEvents: (evs) => { for (const e of evs) observe(book, e); }, onProgress: (n) => my === opening && G.ui.busy(`Catching up: day ${Math.floor(n / Math.round(30 / STEP)) + 1} of ${days + 1}\u2026`) });
  } catch (err) { G.ui.busy(null); G.ui.toast(`This land would not open: ${err.message}`, 'warn', -1, 8); if (my === opening) G.keep = before; return false; }
  if (my !== opening) return false;
  G.ui.busy(null);
  G.place = got.place;
  G.keep = { land, watching: !opts.live && until < live, visit, run: got.run };
  if (!visit) {
    // this version of the game has taken the land up: write down when, so its past stays as it was
    if (got.moved) land.pins = [...(land.pins || []), got.moved];
    looked(); Land.save(land);
  }
  walkAt = opts.at || null; useSim(got.sim, book); walkAt = null;
  if (!visit) G.ui.whileAway(land, book);
  if (!visit && got.moved) push(true);
  if (!visit) G.saved = land;
  document.body.classList.add('keep');
  G.paused = false; G.speed = 2;
  G.ui.syncSpeed(); G.ui.syncPlace();
  return true;
}
// The keeper has seen the land as it is now, so no later version of the game may change it up to here.
function looked() { if (G.keep && !G.keep.visit) G.keep.land.seen = Math.max(G.keep.land.seen || 0, G.sim.ticks); }
addEventListener('pagehide', () => { if (G.keep && !G.keep.visit) { looked(); Land.save(G.keep.land); } });
document.addEventListener('visibilitychange', () => { if (document.hidden && G.keep && !G.keep.visit) { looked(); Land.save(G.keep.land); } });
// Catch the sim up to the real moment, or (watching this morning) let it run toward it at speed.
function keepTime(dt) {
  const sim = G.sim, live = Land.tickAt(G.keep.land, Date.now());
  if (sim.ticks >= live) { if (G.keep.watching) { G.keep.watching = false; G.ui.keepCaught(); } sim.acc = 0; return; }
  if (!G.keep.watching) { G.keep.run(Math.min(live, sim.ticks + 300)); if (sim.dayIdx() !== pushedDay && !G.keep.visit) push(); return; }
  sim.acc += dt * (G.walk && G.walk.on ? WALK_PACE : G.speed);
  const n = Math.min(Math.floor(sim.acc / STEP), live - sim.ticks, 400);
  sim.acc -= n * STEP;
  G.keep.run(sim.ticks + n);
}
// Before the keeper acts, the land must be at the real moment: an act is written down at the tick it happens.
// A visited land is someone else's: it can be watched, not changed.
function visiting() { if (!G.keep || !G.keep.visit) return false; G.audio.cue('deny'); G.ui.toast(G.keep.visit.wild ? 'No one keeps this land. You can walk it, not change it.' : `This is ${G.keep.visit.name}'s land. You can watch it, not change it.`, 'warn', -1, 5); return true; }
function toNow() { if (G.keep && G.keep.watching) { G.keep.watching = false; G.keep.run(Land.tickAt(G.keep.land, Date.now())); G.sim.acc = 0; G.ui.keepCaught(); } }

// ---------- what the hand can do ----------
Object.assign(G.do, {
  begin(sound) {
    if (G.begun) return;
    G.begun = true;
    if (sound) G.audio.start(); else G.audio.setMuted(true);
    G.ui.syncSpeed();
  },
  hold(on) { G.held = Math.max(0, G.held + (on ? 1 : -1)); G.ui && G.ui.syncSpeed(); },
  setSpeed(k) {
    if (G.keep) { if (G.keep.watching && k) { G.speed = k; G.ui.syncSpeed(); } return; } // a kept land runs on the real clock
    if (k === 0) G.paused = !G.paused; else { G.speed = k; G.paused = false; }
    G.audio.cue('tick'); G.ui.syncSpeed();
  },
  toggleMute() { if (!G.audio.on && G.begun) G.audio.start(); G.audio.setMuted(!G.audio.muted); G.ui.syncSpeed(); },
  cancel() {
    S.tool = null; S.offer = null; S.valid = null; S.selPair = null; S.selTile = -1; S.hoverOk = null; S.showHold = false;
    canvas.classList.remove('aim'); G.ui.refreshInspector(true); G.ui.refreshOffers(true);
  },
  selectTool(id) {
    S.offer = null; S.valid = null; S.selPair = null; S.selTile = -1;
    S.tool = id; S.showHold = id === 'easement';
    canvas.classList.toggle('aim', !!id);
    G.audio.cue('pick'); G.ui.refreshInspector(true); G.ui.refreshOffers(true);
  },
  lapse(after) {
    if (!G.r.startLapse(() => { document.body.classList.remove('lapse'); G.ui.lapseEnd(); if (after) after(); })) { G.ui.toast('There is nothing to play back yet.', 'info', -1, 4); return; }
    G.do.cancel(); document.body.classList.add('lapse');
  },
  selectOffer(o) {
    if (S.offer === o) { G.do.cancel(); return; }
    S.tool = null; S.selPair = null; S.selTile = -1; S.showHold = false;
    S.offer = o; setValid();
    canvas.classList.toggle('aim', true);
    G.audio.cue('pick');
    if (G.audio.on) G.audio.sing(o.def, 0, 0.9, { force: true });
    if (!S.valid.length) G.ui.toast(`Nowhere for a ${o.def.name} to nest yet. ${o.def.needs}`, 'warn', -1, 7);
    else if (G.sim.pairs.length >= 4) G.ui.tip('ghost');
    else if (G.r.view.w < 760 && !S.valid.some(inView)) G.r.focus(G.sim.bestSite(o.def));
    G.ui.refreshInspector(true); G.ui.refreshOffers(true);
  },
  callBest(o) { call(o, -1); },
  selectPair(p) { S.tool = null; S.offer = null; S.valid = null; S.selPair = p; S.selTile = -1; canvas.classList.remove('aim'); if (G.audio.on && !p.def.invader) G.audio.sing(p.def, panOf(p.tile), 0.8, { force: true }); G.ui.refreshInspector(true); },
  focusTile(i) { G.r.focus(i, 1); if (!S.tool && !S.offer) { S.selPair = null; S.selTile = i; G.ui.refreshInspector(true); } },
  newGame(seed) { newGame(seed); },
  // keep a land here on the real calendar, starting today (it replaces any land kept in this browser)
  async keepHere() {
    if (!G.place) return;
    const land = Land.newLand(G.place.lat, G.place.lon);
    Land.save(land);
    const ok = await openKept(land);
    if (ok) push(true);
    return ok;
  },
  openKept() { return G.saved ? openKept(G.saved) : false; },
  openAt: (land, visit, live, at) => openKept(land, visit || null, { live, at }),
  toNow,
  // what a square of the map is called, and whether it has birds enough to open
  async placeNear(lat, lon) { const near = await nearestPlace(lat, lon); return placeAt(lat, lon, near ? `Near ${placeLabel(near)}` : undefined); },
  walk() { G.do.begin(!G.audio.muted); G.walk.open(); },
  watchToday() { if (G.keep) openKept(G.keep.land, G.keep.visit); },
  // someone else's land, replayed from their record: { did, handle, land }
  visit(entry) { return openKept(entry.land, { did: entry.did, name: entry.handle ? '@' + entry.handle : 'another keeper' }); },
  canSignIn: Account.canSignIn, handleOf: Account.handleOf,
  signIn: (handle) => Account.signIn(handle),
  signOut: () => Account.signOut(),
  lands: async () => { const [all, blocked] = await Promise.all([Account.lands(), G.me ? Account.blockedBy(G.me) : new Set()]); return all.filter((x) => !blocked.has(x.did)); },
  leaveKept() { G.keep = null; newGame(); },
  keepInfo: () => (G.keep ? { land: G.keep.land, watching: G.keep.watching, live: Land.tickAt(G.keep.land, Date.now()) } : null),
  // Move the game to a place (or back to the classic land with null) and start over there.
  setPlace(place) {
    opening++;
    G.place = place && place.playable ? place : null;
    allowSongs(!G.place || G.songsHere);
    try { if (G.place) localStorage.setItem('dawnchorus.place', JSON.stringify({ lat: +place.lat.toFixed(2), lon: +place.lon.toFixed(2), label: place.label })); else localStorage.removeItem('dawnchorus.place'); } catch (e) { /* storage may be unavailable */ }
    newGame();
    G.ui.syncPlace();
  },
  placeAt,
  // recorded songs on a real place: the player's choice, kept for next time
  setSongsHere(on) {
    G.songsHere = !!on;
    try { localStorage.setItem('dawnchorus.songs', on ? '1' : '0'); } catch (e) { /* storage may be unavailable */ }
    allowSongs(!G.place || G.songsHere);
  },
});
try { G.songsHere = localStorage.getItem('dawnchorus.songs') === '1'; } catch (e) { G.songsHere = false; }

// The hexes a held flock could nest on, and what its voice would be worth on each.
function setValid() {
  const sim = G.sim, def = S.offer.def;
  S.sv = sim.siteVersion; S.valid = sim.validSites(def);
  S.yield = new Map(S.valid.map((i) => [i, sim.songIf(def, i)]));
}
let toldGather = -1;

function call(o, tile) {
  if (visiting()) return;
  toNow();
  const res = G.keep ? Land.act(G.keep.land, G.sim, { kind: 'call', what: String(o.id), tile: tile < 0 ? G.sim.bestSite(o.def) : tile }) : G.sim.call(o.id, tile);
  if (res.ok && G.keep) push();
  if (!res.ok) { G.audio.cue('deny'); G.ui.toast(res.why, 'warn', -1, 5); return; }
  G.audio.cue('call', panOf(res.pair.tile));
  S.offer = null; S.valid = null; S.selTile = -1; S.selPair = res.pair;
  canvas.classList.remove('aim');
  if (!inView(res.pair.tile)) G.r.focus(res.pair.tile);
  G.ui.refreshInspector(true); G.ui.refreshOffers(true);
}

function clickWorld(wx, wy) {
  const sim = G.sim, tile = pick(wx, wy);
  if (S.tool) {
    if (tile < 0) return;
    if (visiting()) return;
    toNow();
    const res = G.keep ? Land.act(G.keep.land, sim, { kind: 'tool', what: S.tool, tile }) : sim.act(S.tool, tile);
    if (res.ok && G.keep) push();
    if (!res.ok) { G.audio.cue('deny'); if (res.why) G.ui.toast(res.why, 'warn', tile, 4); return; }
    G.audio.cue(CUE[S.tool] || 'place', panOf(tile));
    return;
  }
  if (S.offer) {
    const flock = G.r.pickFlock(wx, wy);
    if (flock && flock !== S.offer) { G.do.selectOffer(flock); return; }
    if (tile < 0) return;
    if (!sim.canNest(S.offer.def, tile)) { G.audio.cue('deny'); G.ui.toast(`Not there. ${S.offer.def.needs}`, 'warn', tile, 4); return; }
    call(S.offer, tile);
    return;
  }
  const flock = G.r.pickFlock(wx, wy);
  if (flock) { G.do.selectOffer(flock); return; }
  const p = G.r.pickPair(wx, wy);
  if (p) { G.do.selectPair(p); return; }
  if (tile >= 0) {
    if (S.selTile === tile) { G.do.cancel(); return; }
    S.selPair = null; S.selTile = tile; G.audio.cue('tick'); G.ui.refreshInspector(true);
  } else G.do.cancel();
}

function hoverAt(sx, sy) {
  const [wx, wy] = G.r.toWorld(sx, sy);
  const tile = pick(wx, wy);
  S.hover = tile;
  if (tile < 0) { S.hoverOk = null; return; }
  if (S.tool) S.hoverOk = G.sim.toolCheck(S.tool, tile).ok;
  else if (S.offer) S.hoverOk = !!G.sim.canNest(S.offer.def, tile);
  else S.hoverOk = null;
}

// ---------- pointer ----------
const ptrs = new Map();
let drag = null, pinch = null;
const local = (e) => { const b = canvas.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
canvas.addEventListener('pointerdown', (e) => {
  if (G.r.lapseInfo()) { G.r.stopLapse(); e.preventDefault(); return; }
  if (e.button === 2) return;
  canvas.setPointerCapture(e.pointerId);
  const [x, y] = local(e);
  ptrs.set(e.pointerId, [x, y]);
  if (ptrs.size === 1) drag = { x, y, sx: x, sy: y, moved: false, id: e.pointerId };
  else if (ptrs.size === 2) {
    const [a, b] = [...ptrs.values()];
    pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), z: G.r.view.tz };
    if (drag) drag.moved = true;
  }
});
canvas.addEventListener('pointermove', (e) => {
  const [x, y] = local(e);
  if (!ptrs.has(e.pointerId)) { if (e.pointerType === 'mouse') hoverAt(x, y); return; }
  ptrs.set(e.pointerId, [x, y]);
  const v = G.r.view;
  if (ptrs.size === 2 && pinch) {
    const [a, b] = [...ptrs.values()];
    const d = Math.hypot(a[0] - b[0], a[1] - b[1]);
    v.tz = v.z = Math.max(v.minZ, Math.min(3.2, pinch.z * (d / Math.max(20, pinch.d))));
    return;
  }
  if (drag && drag.id === e.pointerId) {
    const dx = x - drag.x, dy = y - drag.y;
    if (!drag.moved && Math.hypot(x - drag.sx, y - drag.sy) > 7) { drag.moved = true; canvas.classList.add('dragging'); }
    if (drag.moved) { v.tx -= dx / v.z; v.ty -= dy / v.z; v.x = v.tx; v.y = v.ty; }
    drag.x = x; drag.y = y;
  }
  if (e.pointerType === 'mouse') hoverAt(x, y);
});
function up(e) {
  const had = ptrs.has(e.pointerId);
  ptrs.delete(e.pointerId);
  if (ptrs.size < 2) pinch = null;
  if (!had) return;
  if (drag && drag.id === e.pointerId) {
    const d = drag; drag = null; canvas.classList.remove('dragging');
    if (!d.moved && e.type === 'pointerup') { const [wx, wy] = G.r.toWorld(d.x, d.y); clickWorld(wx, wy); }
  }
  if (e.pointerType !== 'mouse') { S.hover = -1; S.hoverOk = null; }
}
canvas.addEventListener('pointerup', up);
canvas.addEventListener('pointercancel', up);
canvas.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse' && !ptrs.size) { S.hover = -1; S.hoverOk = null; } });
canvas.addEventListener('contextmenu', (e) => { e.preventDefault(); G.do.cancel(); });
canvas.addEventListener('wheel', (e) => {
  e.preventDefault();
  const v = G.r.view, [x, y] = local(e);
  const [wx, wy] = G.r.toWorld(x, y);
  const z = Math.max(v.minZ, Math.min(3.2, v.tz * Math.exp(-e.deltaY * 0.0016)));
  v.tx = wx - (x - v.w / 2) / z; v.ty = wy - (y - v.h / 2) / z; v.tz = z;
}, { passive: false });

// ---------- keyboard ----------
const keys = new Set();
window.addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  if (G.walk.on && !G.ui.overlay) return; // js/walk.js has its own keys
  const k = e.key;
  if (G.ui.overlay) {
    if (k === 'Escape' && G.ui.overlay === 'guide') { G.ui.closeOverlay(); e.preventDefault(); }
    else if ((k === 'g' || k === 'G') && G.ui.overlay === 'guide') { G.ui.closeOverlay(); e.preventDefault(); }
    return;
  }
  const tag = document.activeElement && document.activeElement.tagName;
  if (k === ' ' && tag === 'BUTTON') return;
  if (k === ' ') { G.do.setSpeed(0); e.preventDefault(); }
  else if (k === 'Escape') G.do.cancel();
  else if (k === 'g' || k === 'G') G.ui.openGuide();
  else if (k === 'm' || k === 'M') G.do.toggleMute();
  else if (k === 'f' || k === 'F') G.do.walk();
  else if (k === 'c' || k === 'C' || k === 'Enter') { if (S.offer && tag !== 'BUTTON') G.do.callBest(S.offer); }
  else if (k === ',' || k === '<') G.do.setSpeed(G.speed === 4 ? 2 : 1);
  else if (k === '.' || k === '>') G.do.setSpeed(G.speed === 1 ? 2 : 4);
  else if (k === '=' || k === '+') G.r.view.tz *= 1.25;
  else if (k === '_') G.r.view.tz /= 1.25;
  else if (HOTKEYS.includes(k)) { const t = TOOLS[HOTKEYS.indexOf(k)]; G.do.selectTool(S.tool === t.id ? null : t.id); }
  else if (/^Arrow|^[wasd]$/i.test(k)) { keys.add(k.toLowerCase()); e.preventDefault(); }
});
window.addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
window.addEventListener('blur', () => keys.clear());

// ---------- the loop ----------
let last = performance.now(), idleCall = 0, lastW = 0, lastH = 0;
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  const sim = G.sim, r = G.r, v = r.view;
  if (window.innerWidth !== lastW || window.innerHeight !== lastH) { lastW = window.innerWidth; lastH = window.innerHeight; r.fit(G.ui.pad()); }
  if (keys.size) {
    const sp = (520 / v.z) * dt;
    if (keys.has('arrowleft') || keys.has('a')) v.tx -= sp;
    if (keys.has('arrowright') || keys.has('d')) v.tx += sp;
    if (keys.has('arrowup') || keys.has('w')) v.ty -= sp;
    if (keys.has('arrowdown') || keys.has('s')) v.ty += sp;
  }
  const running = G.keep ? !G.held && G.begun && !r.lapseInfo() : !G.paused && !G.held && G.begun && !sim.over && !r.lapseInfo();
  if (G.keep && G.begun && !r.lapseInfo()) keepTime(G.held ? 0 : dt);
  else if (running) sim.step(dt * (G.walk.on ? WALK_PACE : G.speed));
  if (sim.events.length) {
    const evs = sim.events.splice(0, sim.events.length);
    for (const e of evs) { const found = observe(G.book, e); r.onEvent(e); G.ui.onEvent(e); if (G.walk.on) G.walk.onEvent(e); else sound(e); if (found.length) G.ui.found(found); }
  }
  if (S.offer) { if (!sim.offers.includes(S.offer)) { S.valid = null; S.yield = null; } else if (S.sv !== sim.siteVersion) setValid(); }
  // the dusk gathering, said once a year
  const fk = r.flock;
  if (!G.walk.on && fk.mode === 'gather' && fk.alpha > 0.6 && toldGather !== sim.year()) { toldGather = sim.year(); if (!G.ui.tip('gather', fk.n)) G.ui.toast(`Dusk. ${fk.n} young of the year are gathering.`, 'info', -1, 6); }
  const d = sim.tod();
  G.audio.ambient({
    paused: !running, season: sim.season(), dawn: d < SWEEP && sim.pairs.length > 0,
    night: d < SWEEP ? 0 : d > NIGHT ? 1 : d > DUSK ? (d - DUSK) / (NIGHT - DUSK) : 0, cold: !!(sim.wx && sim.wx.kind === 'cold'),
  });
  // a bird calling now and then through the day
  if (running && !G.walk.on && G.audio.on && d > SWEEP + 0.03 && d < DUSK && now > idleCall) {
    idleCall = now + 1800 + Math.random() * 3800;
    const seen = sim.pairs.filter((p) => !p.def.invader && inView(p.tile));
    if (seen.length) { const p = seen[(Math.random() * seen.length) | 0]; if (sim.season() !== 3 || p.def.winterSong) G.audio.sing(p.def, panOf(p.tile), 0.3, { short: Math.random() < 0.7 }); }
  }
  if (G.walk.on) G.walk.frame(dt); else { r.draw(S, dt); G.ui.frame(); }
  requestAnimationFrame(frame);
}

function sound(e) {
  const a = G.audio;
  if (!a.on) return;
  switch (e.type) {
    case 'sing': if (inView(e.tile) || Math.random() < 0.35) a.sing(e.pair.def, panOf(e.tile), inView(e.tile) ? 0.75 + Math.min(0.5, e.v * 0.08) : 0.3, { take: takeFor(e) }); break;
    case 'fledge': a.cue('fledge', panOf(e.tile)); break;
    case 'raid': case 'fail': if (!e.pair.def.invader) a.cue('raid', panOf(e.tile)); break;
    case 'stake': a.cue('stake', panOf(e.tile)); break;
    case 'held': a.cue('held', panOf(e.tile)); break;
    case 'developed': a.cue('lost', panOf(e.tile)); break;
    case 'cavity': if (!e.snag) a.cue('drum', panOf(e.tile)); break;
    case 'burn': a.cue('fire', panOf(e.tile)); break;
    case 'mob': a.cue('mob', panOf(e.tile)); break;
    case 'stoop': if (e.hit && e.what === 'adult') a.cue('raid', panOf(e.tile)); break;
    case 'offer': a.cue('wings', (e.offer.y0 - 0.5) * 1.3); break;
    case 'season': a.cue(e.final ? 'final' : 'season'); break;
    case 'over': { // everything that held, once more, as it lifts
      const here = [...new Set(G.sim.pairs.filter((q) => !q.def.invader).map((q) => q.def))];
      here.forEach((def, i) => setTimeout(() => a.sing(def, ((i * 0.37) % 1) * 1.6 - 0.8, 0.5, { force: true }), 400 + i * 330));
      break;
    }
    case 'yearEnd': a.cue(e.goal && e.goal.done ? 'goal' : 'year'); break;
  }
}

document.addEventListener('visibilitychange', () => { if (document.hidden && pushT) push(true); if (document.hidden) G.audio.suspend(); else if (G.begun) G.audio.resume(); last = performance.now(); });

// test hook: lets a script read the state and drive the clock. Not used by the game.
window.__dawnchorus = G;

newGame();
G.ui = createUI(G);
G.walk = createWalk(G);
G.ui.intro();
requestAnimationFrame(frame);
Account.init(onAccount).then(() => G.ui.syncAccount(), (err) => { G.ui.syncAccount(); console.warn('sign-in unavailable:', err.message); });
