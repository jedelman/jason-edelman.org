// What she overhears. Beasts talk whether or not she stops, and nothing stops while they do.
//
// A talk (ui.say) holds the world still, so it's kept for one breath: a greeting, a gift, the thing that can't wait. The
// rest is said over the work, near whoever says it, and it's gone when she walks on. Jason, 2026-12-25: "The prose is
// fantastic but we can spread it out - lighter on explanation, heavy on atmosphere."
//
// A system offers lines with murmur(): one or a list of { id, text, who or pos, r, rank, once }.
//   id     which line it is, and how it's remembered: 'rue/wood'
//   who    the world's id for whoever says it, found by people.where, companions.where or crews; or pos, a point in the air
//   r      how near she has to be, 6 paces unless told otherwise
//   rank   which goes first when there are two; 1 unless told otherwise
//   heard  a function, called as it's said: a line that tells her something the world should know fires its telling here
//   over   true: cuts in on whatever's being said. through: true: said in a fight too, and not cut off by one (a captain's voice).
//   hold   seconds it stays, if it isn't to be worked out from its length
//   once   true: never again once it's been heard. Otherwise it may come round again, a good while after
// It offers whatever is true now, every time it's asked; this file picks the moment. Nothing waits in a queue: a line that
// isn't true any more is never said late. X.murmur({ ... }) says one at once, for a scene that wants it now.
//
// The silences are the point. No two lines come close together, nobeast speaks twice running if another could, and
// after a talk, a place's name or a fight it stays quiet a while.
import * as THREE from 'three';

const GAP = [9, 17];        // seconds of quiet after a line, at least and at most
const AFTER = { talk: 7, place: 6, notice: 6, fight: 14, wake: 5 }; // and after louder things
const SAME = 45;            // before the same beast speaks again
const AGAIN = 420;          // before a line that may be repeated is
const CSS = `
.murmur { position: fixed; left: 0; top: 0; width: max-content; max-width: min(17em, 62vw); font-size: clamp(1.08rem, .82rem + 1.05vmin, 1.36rem); line-height: 1.28;
  color: #fff3d6; text-shadow: var(--edge); text-align: center; text-wrap: balance; pointer-events: none; opacity: 0; will-change: transform, opacity; }`;

export default function make(X) {
  const { P, bus, body, camera, ui } = X;
  document.head.append(Object.assign(document.createElement('style'), { textContent: CSS }));
  const node = Object.assign(document.createElement('p'), { className: 'murmur' }); node.hidden = true; node.setAttribute('role', 'status'); const ask = document.getElementById('prompt');
  (document.getElementById('glass') || document.body).append(node);

  const large = document.getElementById('notice'); let now = null, quiet = 4, t = 0, beat = 0, seed = 1;
  const lastBy = new Map(), lastOf = new Map(), v = new THREE.Vector3(), at = new THREE.Vector3();
  const heard = (id) => body.flag(`murmur/${id}`) || 0;
  const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const hush = (s) => { quiet = Math.max(quiet, s); };
  bus.on('talk', () => { drop(true); hush(AFTER.talk); });
  bus.on('place', () => hush(AFTER.place)); bus.on('wake', () => hush(AFTER.wake)); bus.on('mercy', () => hush(AFTER.notice)); bus.on('captain', () => { drop(); hush(AFTER.fight); });

  /** Where whoever says it is now: the top of their head, or near it. */
  function whereIs(c) {
    if (c.pos) return typeof c.pos === 'function' ? c.pos() : c.pos;
    for (const s of [X.sys.people, X.sys.companions, X.sys.captains, X.sys.crews, X.crews]) { const p = s?.where?.(c.who); if (p) return p; }
    return null;
  }
  const far = (p) => Math.hypot(p.x - P.pos.x, p.z - P.pos.z) + Math.abs(p.y - P.pos.y) * 1.5;
  /** Where a point is on the screen, or null if it's behind her or off the edge. */
  function seen(p, up, edge) { camera.updateMatrixWorld(); v.set(p.x, p.y + up, p.z).project(camera); return v.z < 1 && Math.abs(v.x) < edge && Math.abs(v.y) < edge ? v : null; }

  function say(c) {
    const p = whereIs(c); if (!p) return false;
    const n = c.text.split(/\s+/).length;
    now = { ...c, up: c.up ?? 1.25, t: 0, hold: c.hold ?? Math.max(2.8, 1.5 + n * 0.36), a: 0, p };
    node.textContent = c.text; node.hidden = false;
    lastBy.set(c.who || c.id, t); lastOf.set(c.id, t); body.flag(`murmur/${c.id}`, heard(c.id) + 1);
    c.heard?.();
    bus.emit('murmur', { id: c.id, who: c.who || null, text: c.text });
    return true;
  }
  function drop(all) { if (now && (all || !now.through)) now.hold = Math.min(now.hold, now.t); }
  const loud = () => (X.paused && !X.sys.hearths?.biding) || ui.modal || X.sys.story?.scene || X.sys.combat?.inFight || X.sys.combat?.busy || X.hushed || body.s.life <= 0 || (X.fade || 0) > 0.05;

  function pick() {
    let best = null, score = -1e9;
    for (const s of [...Object.values(X.sys), X.crews]) {
      if (!s.murmur || s === self) continue;
      for (const c of [].concat(s.murmur() || [])) {
        if (!c || !c.text) continue;
        const k = heard(c.id); if (c.once && k) continue;
        if (lastOf.has(c.id) && t - lastOf.get(c.id) < AGAIN) continue;
        const by = c.who || c.id; if (lastBy.has(by) && t - lastBy.get(by) < SAME) continue;
        const p = whereIs(c); if (!p) continue;
        const d = far(p); if (d > (c.r ?? 6) || !seen(p, c.up ?? 1.25, 0.82)) continue;
        const sc = (c.rank ?? 1) * 10 - k * 6 - d * 0.4 - (lastBy.has(by) ? 2 : 0);
        if (sc > score) { score = sc; best = c; }
      }
    }
    return best;
  }

  function update(dt) {
    t += dt;
    if (loud()) { if (now) drop(X.paused || (X.fade || 0) > 0.05); if (X.sys.combat?.inFight) hush(AFTER.fight); }
    if (now) {
      now.t += dt; const p = whereIs(now); if (p) now.p = p;
      if (!p || far(now.p) > (now.r ?? 6) + 5) drop(); // she has walked on
      const out = now.t > now.hold, fade = dt / (out ? 1.1 : 0.7);
      now.a = Math.max(0, Math.min(1, now.a + (out ? -fade : fade)));
      if (out && now.a <= 0) { now = null; node.hidden = true; quiet = GAP[0] + rand() * (GAP[1] - GAP[0]); }
      return;
    }
    if (quiet > 0) { quiet -= dt; return; }
    if ((beat -= dt) > 0 || loud()) return;
    beat = 0.4; // asked for a few times a second, not every step
    const c = pick(); if (c) say(c);
  }
  /** Over whoever says it, after the camera has moved; if the view has turned away it waits at the edge it left by. */
  function draw() {
    if (!now) return;
    at.set(now.p.x, now.p.y + now.up, now.p.z); camera.updateMatrixWorld();
    v.copy(at).applyMatrix4(camera.matrixWorldInverse); const behind = v.z > 0; v.copy(at).project(camera); if (behind) { if (!now.side || Math.abs(v.x) > 0.6) now.side = -Math.sign(v.x || 1); v.x = now.side * 2; v.y = innerWidth < innerHeight ? 0.45 : 0; } else now.side = 0;
    const w = node.offsetWidth, h = node.offsetHeight, m = 14; if (large?.style.opacity === '1') now.low = 0.42; // under the large words, not across them
    const x = Math.min(innerWidth - w - m, Math.max(m, (v.x * 0.5 + 0.5) * innerWidth - w / 2)); let y = Math.min(innerHeight * 0.74 - h, Math.max(innerHeight * (now.low || (x < innerWidth * 0.2 ? 0.24 : 0.13)), (0.5 - v.y * 0.5) * innerHeight - h - 6));
    const b = ask.hidden ? null : ask.getBoundingClientRect(); if (b && x < b.right + 8 && x + w > b.left - 8 && y < b.bottom + 4 && y + h > b.top - 4) y = Math.max(m, b.top - h - 8); // on a phone what she can do is asked in the middle of the glass
    node.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`; node.style.opacity = (now.a * now.a * (3 - 2 * now.a)).toFixed(3);
  }
  X.murmur = (c) => { if (now && !c.over && now.t < now.hold) return false; return say(c); };
  X.hush = hush;
  const self = { update, draw, get now() { return now && { id: now.id, who: now.who, text: now.text, a: now.a }; }, get quiet() { return quiet; }, still(dt) { if (X.sys.hearths?.biding) return update(dt); /* by a fire they go on talking */ if (now) { now.a = 0; now = null; node.hidden = true; } } };
  return self;
}
