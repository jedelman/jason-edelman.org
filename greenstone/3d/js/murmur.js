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
//   heard  a function, called once it has been up long enough to read: a line that tells her something the world should know fires its telling here
//   over   true: cuts in on whatever's being said. through: true: said in a fight too, and not cut off by one (a captain's voice).
//   hold   seconds it stays, if it isn't to be worked out from its length
//   big    true: the thing itself, and not talk going by (what a hungry beast says as it takes the bowl). Large, and up long enough to be read twice.
//   once   true: never again once it's been heard. Otherwise it may come round again, a good while after
// It offers whatever is true now, every time it's asked; this file picks the moment. Nothing waits in a queue: a line that
// isn't true any more is never said late. X.murmur({ ... }) says one at once, for a scene that wants it now.
//
// The silences are the point. No two lines come close together, nobeast speaks twice running if another could, and
// after a talk, a place's name or a fight it stays quiet a while. When a captain goes down nobeast talks over it.
//
// Two words never share a place. Everything else on the glass is where it is, and a line finds room among it: over the head it
// came from, or beside it, or as near as there's a clear place for it (lay). It keeps that place for as long as it can. If
// that head can't be seen, or there's another as near to the words, it says whose they are. It's clear of any face she's
// watching if it can be, and in a fight of the whole of whoever she's locked on to, and of her. What comes up where a line is has
// the place at once, and the line goes to another; and if there's none, it isn't said.
import * as THREE from 'three';

const GAP = { home: [9, 17], out: [24, 45] }; // seconds of quiet after a line, at least and at most: in the Library, where there's always somebeast, and out on the road
const AFTER = { talk: 7, place: 6, notice: 6, fight: 14, wake: 5 }; // and after louder things
const FELL = 9;             // after a captain goes down, before anybeast but he says a word
const SAME = 45;            // before the same beast speaks again
const AGAIN = 420;          // before a line that may be repeated is
const READ = 0.6;           // how much of its time it has to have had before she's heard it. Cut off sooner, it's still to be said
const CSS = `
.murmur { position: fixed; left: 0; top: 0; width: max-content; max-width: min(17em, 62vw); font-size: clamp(1.08rem, .82rem + 1.05vmin, 1.36rem); line-height: 1.28;
  color: #fff3d6; text-shadow: var(--edge); text-align: center; text-wrap: balance; pointer-events: none; opacity: 0; will-change: transform, opacity; }
.murmur b { display: block; font: 400 .82em/1.1 var(--names); color: var(--weld); }
.murmur.big { max-width: min(13em, 78vw); font-size: clamp(1.6rem, 1.05rem + 2.9vmin, 2.5rem); line-height: 1.16; }
.murmur.big b { font-size: .62em; }`;
const WORDS = ['notice', 'place', 'sign', 'look', 'still', 'read', 'chron', 'boss'], BOXES = ['prompt', 'toast', 'teach', 'life', 'breath', 'flask', 'acorns', 'bell']; // what else there is on the glass, by its id in the page: words, which are as wide as they're written, and what has an edge of its own

export default function make(X) {
  const { P, bus, body, camera, ui } = X;
  document.head.append(Object.assign(document.createElement('style'), { textContent: CSS }));
  const node = Object.assign(document.createElement('p'), { className: 'murmur' }), by = document.createElement('b'), said = document.createElement('span'); node.append(by, said); node.hidden = true; node.setAttribute('role', 'status');
  (document.getElementById('glass') || document.body).append(node);

  const its = (id) => document.getElementById(id), large = () => its('notice')?.style.opacity === '1'; let now = null, quiet = 4, t = 0, beat = 0, seed = 1, mute = 0;
  const lastBy = new Map(), lastOf = new Map(), v = new THREE.Vector3(), at = new THREE.Vector3();
  const heard = (id) => body.flag(`murmur/${id}`) || 0;
  const rand = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const hush = (s) => { quiet = Math.max(quiet, s); };
  bus.on('talk', () => { drop(true); hush(AFTER.talk); });
  bus.on('place', () => hush(AFTER.place)); bus.on('wake', () => hush(AFTER.wake)); bus.on('mercy', () => hush(AFTER.notice)); bus.on('captain', () => { drop(); hush(AFTER.fight); });
  bus.on('fired', ({ f }) => { if (f.transition !== 'beaten' || !f.machine.startsWith('captain/')) return; mute = FELL; if (now && now.who !== f.machine) drop(true, true); }); // the blow itself: his name comes up a breath and a half after

  /** Where whoever says it is now: the top of their head, or near it. A beast that has just taken a bowl from her has a seat at
   *  Tamsin's table already (companions.js), while it's still in front of her: the one that's nearer is the one she hears. */
  function whereIs(c) {
    if (c.pos) return typeof c.pos === 'function' ? c.pos() : c.pos;
    let best = null, d = 1e9; for (const s of [X.sys.people, X.sys.companions, X.sys.captains, X.sys.crews, X.crews]) { const p = s?.where?.(c.who), e = p ? far(p) : 1e9; if (e < d) { d = e; best = p; } }
    return best;
  }
  /** What they're called, when it has to be said. */
  function named(c) {
    if (c.name) return c.name; const id = c.who || ''; let n = X.sys.companions?.name?.(id) || (id.startsWith('member/') && X.crews.beast?.(id)?.by) || '';
    if (!n) { let d = 1e9; for (const b of X.sys.people?.cast || []) if ((b.id === id || b.folk === id) && b.label && b.at) { const e = far(b.at.pos); if (e < d) { d = e; n = b.label; } } }
    n ||= X.named?.(id) || ''; return n && !n.includes('/') ? n[0].toUpperCase() + n.slice(1) : '';
  }
  /** Everybeast there is to look at, by where they stand. */
  const heads = () => [...(X.sys.people?.cast || []).map((b) => b.at && b.rig?.root.visible && b.at.pos), ...[...(X.sys.companions?.all?.values() || [])].map((b) => b.rig?.root.visible && b.pos), ...[...(X.sys.captains?.all?.values() || [])].map((c) => c.foe?.pos || (c.rest?.root.visible && c.restPos)), ...(X.sys.combat?.foes || []).map((f) => f.alive && f.pos), ...[...(X.crews.beasts?.values() || [])].map((b) => b.f?.g.visible && b.pos)];
  /** Is there another head as near to where the words would be? */
  function crowded(p, up) {
    const q = seen(p, up, 1.1); if (!q) return false; const x = q.x * innerWidth / 2, y = q.y * innerHeight / 2, near = Math.min(110, innerWidth * 0.2);
    return heads().some((o) => { if (!o || Math.hypot(o.x - p.x, o.z - p.z) < 0.5 || Math.hypot(o.x - camera.position.x, o.z - camera.position.z) > 16) return false; const r = seen(o, up, 1.1); return !!r && Math.abs(r.x * innerWidth / 2 - x) < near && Math.abs(r.y * innerHeight / 2 - y) < 80; });
  }
  const eye = new THREE.Vector3(), head = new THREE.Vector3(); let hidT = 0, hid = false;
  /** Something solid between the lens and them: a line over it would be the wall's. Asked now and then. */
  function behindWall(p, up, dt) { if ((hidT -= dt) <= 0) { hidT = 0.25; hid = !!X.solidBetween?.(eye.copy(camera.position), head.set(p.x, p.y + Math.max(0.5, up - 0.25), p.z)); } return hid; }
  const far = (p) => Math.hypot(p.x - P.pos.x, p.z - P.pos.z) + Math.abs(p.y - P.pos.y) * 1.5;
  /** Where a point is on the screen, or null if it's behind her or off the edge. */
  function seen(p, up, edge) { camera.updateMatrixWorld(); v.set(p.x, p.y + up, p.z).project(camera); return v.z < 1 && Math.abs(v.x) < edge && Math.abs(v.y) < edge ? v : null; }

  function say(c) {
    const p = whereIs(c); if (!p) return false;
    if (now) gone(); // cut in on
    const n = c.text.split(/\s+/).length, once_ = Math.max(2.8, 1.5 + n * 0.36);
    now = { ...c, up: c.up ?? 1.25, t: 0, hold: c.hold ?? (c.big ? once_ * 2 : once_), a: 0, p, slot: '', at: null, k: 0, lost: 0, none: 0, quick: false, named: (!!X.lock && X.sys.captains?.all?.get(String(c.who).split('/')[1])?.foe !== X.lock) || !!c.call || crowded(p, c.up ?? 1.25) }; hidT = 0; // her eyes are on another, or there's more than one it could be
    said.textContent = c.text; node.classList.toggle('big', !!c.big); by.hidden = true; by.textContent = ''; node.hidden = false; node.style.opacity = 0;
    now.need = now.hold * READ; lastBy.set(c.who || c.id, t); lastOf.set(c.id, t);
    bus.emit('murmur', { id: c.id, who: c.who || null, text: c.text });
    return true;
  }
  /** Whose word goes first when two would speak at once: what a beast says as it takes the bowl, a captain's, and then the rest. */
  const weight = (c) => (c.big ? 2 : cap(c.who) ? 1 : 0), cap = (id) => String(id || '').startsWith('captain/');
  function gone() { if (!now.had) lastOf.delete(now.id); now = null; node.hidden = true; }
  function drop(all, quick) { if (now && (all || !now.through)) { now.hold = Math.min(now.hold, now.t); if (quick) now.quick = true; } }
  /** One's eating what she held out, and this isn't its own word: that's its picture, and anybeast else can wait. */
  const aside = (c, p) => { const e = X.crews?.giving; return !!e && !c.big && !!p && Math.hypot(e.pos.x - p.x, e.pos.z - p.z) > 0.8; };
  const loud = () => (X.paused && !X.sys.hearths?.biding) || ui.modal || X.sys.finds?.regarding || /* she's looking at a thing with no words to it */ X.sys.story?.scene || X.sys.combat?.inFight || X.sys.combat?.busy || X.hushed || body.s.life <= 0 || (X.fade || 0) > 0.05;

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
    mute = Math.max(0, mute - dt);
    if (loud()) { if (now) drop(X.paused || (X.fade || 0) > 0.05 || body.s.life <= 0, body.s.life <= 0); if (X.sys.combat?.inFight) hush(AFTER.fight); }
    if (now && large()) drop(true, true); // a name up in the middle of the glass: one thing to read at a time
    if (now && aside(now, now.p)) drop(true, true);
    if (now) {
      now.t += dt; const p = whereIs(now), off = !!p && Math.hypot(p.x - now.p.x, p.z - now.p.z) > 4; if (p && !off) now.p = p; // gone all at once (into the dark, or to the table): what it said stays where it said it
      if ((!p && !now.big) || far(now.p) > (now.r ?? 6) + (now.through ? 5 : 3.5)) drop(true); // she has walked on
      if (!now.had && now.t > now.need && now.t <= now.hold) { now.had = true; body.flag(`murmur/${now.id}`, heard(now.id) + 1); now.heard?.(); }
      const out = now.t > now.hold, fade = dt / (out ? (now.quick ? 0.35 : 1.1) : 0.7);
      now.a = Math.max(0, Math.min(1, now.a + (out ? -fade : fade)));
      if (out && now.a <= 0) { gone(); const [least, most] = X.G.at() === 'place/library' ? GAP.home : GAP.out; quiet = least + rand() * (most - least); }
      return;
    }
    if (quiet > 0) { quiet -= dt; return; }
    if ((beat -= dt) > 0 || loud() || X.crews?.giving) return;
    beat = 0.4; // asked for a few times a second, not every step
    if (X.gate?.() || ui.state.toast) return; // there's something to read already: at a gate, where she's only a moment, or on a card
    const c = pick(); if (c) say(c);
  }
  // ---------------------------------------------------------------- and where on the glass
  const ink = document.createRange(), cross = (q, x, y, w, h, g) => x < q[2] + g && x + w > q[0] - g && y < q[3] + g && y + h > q[1] - g;
  const upAt = new Map(); let clock = 0; // when each was last up: they fade, and till they've faded they're still there
  /** Everything that's on the glass before a line is: what she could do, the bars, the names, and what's under her thumbs. */
  function taken() {
    const out = [], add = (e, words) => {
      if (!e || e.hidden || (words && !e.textContent)) return; const o = e.style.opacity; if (o !== '0' && o !== '0.00') upAt.set(e, clock); else if (!(clock - upAt.get(e) < (words ? 0.9 : 0.5))) return;
      if (words) ink.selectNodeContents(e); const r = (words ? ink : e).getBoundingClientRect(); if (r.width && r.height) out.push([r.left, r.top, r.right, r.bottom]);
    };
    for (const id of WORDS) { const e = its(id); if (!e || e.hidden) continue; if (id === 'boss') { const [n, s, bar] = e.children; add(n, true); add(s, true); add(bar); } else if (id === 'chron') for (const c of e.children) add(c, true); else add(e, true); }
    for (const id of BOXES) add(its(id)); if (!its('gasp')?.hidden) add(its('gasp')?.firstElementChild);
    for (const e of its('marks')?.children || []) add(e);
    const pad = its('touch'); if (pad && !pad.hidden && !pad.classList.contains('away')) for (const e of pad.children) add(e);
    return out;
  }
  /** ui.js calls this last of all, every step, when everything else on the glass has its place. */
  function lay(dt) {
    clock += dt; if (!now) return;
    const W = innerWidth, H = innerHeight, p = now.p, L = Math.max(14, its('hers')?.getBoundingClientRect().left || 0), R = W - L; camera.updateMatrixWorld(); // (as far in as her life is, for a phone with a notch)
    v.set(p.x, p.y + now.up, p.z).applyMatrix4(camera.matrixWorldInverse); const behind = v.z > -0.2, side = v.x < 0 ? -1 : 1;
    v.set(p.x, p.y + now.up, p.z).project(camera); const x0 = (v.x * 0.5 + 0.5) * W, y0 = (0.5 - v.y * 0.5) * H; v.set(p.x, p.y + now.up - 0.6, p.z).project(camera); const deep = Math.min(H * 0.4, Math.max(14, (0.5 - v.y * 0.5) * H - y0)); // how much of the screen the face takes
    const off = behind || x0 < 0 || x0 > W || y0 + deep < 0 || y0 > H * 0.94 || behindWall(p, now.up, dt), boxes = taken(), own = deep * 0.6, faces = ui.faces?.(!!X.sys.combat?.inFight, true) || []; if (!off) faces.push([x0 - own, y0, x0 + own, y0 + deep]);
    const others = X.sys.combat?.inFight || now.slot && !now.at ? [] : ui.faces?.(false, false, heads().filter((o) => o && Math.hypot(o.x - p.x, o.z - p.z) > 0.5).map((pos) => ({ pos, f: { top: 1.4 } }))) || []; // said from off the glass, it isn't put across another's face: it would be theirs
    let w = node.offsetWidth, h = node.offsetHeight; const mid = () => Math.min(R - w, Math.max(L, x0 - w / 2));
    // his own strokes, or whatever else is drawn over his head (foe.over): his words go up over that, and never across it
    const o = +X.sys.captains?.all?.get(String(now.who).split('/')[1])?.foe?.over || 0; let y1 = y0; if (o > now.up) { v.set(p.x, p.y + o + 0.1, p.z).project(camera); y1 = Math.min(y0, (0.5 - v.y * 0.5) * H); }
    const over = { above: () => [mid(), y1 - h - 6], ...(now.big ? {} : { right: () => [x0 + own + 10, y0 - h * 0.3], left: () => [x0 - own - w - 10, y0 - h * 0.3], under: () => [mid(), y0 + deep * 1.5 + 8] }) };
    // g: how much air it has about it. It wants some when it takes a place, and hardly any to keep it.
    const on = ([x, y], low = 0.76) => x >= L - 0.5 && x + w <= R + 0.5 && y >= 10 && y + h <= H * low, room = ([x, y], g) => !boxes.some((b) => cross(b, x, y, w, h, g)), seesFace = ([x, y], g, all = faces) => !all.some((b) => cross(b, x, y, w, h, g));
    const whose = (yes) => { const n = yes ? named(now) : ''; if (by.hidden === !n && by.textContent === n) return; by.textContent = n; by.hidden = !n; w = node.offsetWidth; h = node.offsetHeight; };
    /** The nearest clear place to a point: one edge of it is always against something, so those are the only ones to try. */
    const near = (x, y, low, minds) => {
      const all = minds ? [...boxes, ...[...faces, ...(minds > 1 ? others : [])].map((f) => [f[0] - 14, f[1] - 8, f[2] + 14, f[3] + 8])] : boxes, g = 9; let best = null, d = 1e9;
      const xs = [Math.min(R - w, Math.max(L, x)), L, R - w, ...all.flatMap((b) => [b[2] + g, b[0] - g - w])], ys = [Math.min(H * low - h, Math.max(10, y)), 10, H * low - h, ...all.flatMap((b) => [b[3] + g, b[1] - g - h])];
      for (const a of xs) for (const b of ys) { const e = Math.abs(a - x) + Math.abs(b - y); if (e < d && on([a, b], low) && !all.some((q) => cross(q, a, b, w, h, g - 0.5))) { d = e; best = [a, b]; } }
      return best;
    };
    const take = () => {
      now.lost = 0; now.at = null; whose(now.named); if (!off) for (const k in over) { const q = over[k](); if (on(q) && room(q, 8) && seesFace(q, 4)) return k; }
      whose(true); const x = now.big ? (W - w) / 2 : off ? (side < 0 ? L : R - w) : x0 - w / 2, y = now.big ? H * 0.16 : off ? (behind ? H * 0.3 : Math.min(H * 0.55, Math.max(H * 0.18, y0 - h / 2))) : y1 - h - 6; // a line that's the thing itself, high in the middle
      now.at = near(x, y, 0.76, 2) || near(x, y, 0.76, true) || near(x, y, 0.94, true) || near(x, y, 0.94, false); return now.at ? 'glass' : '';
    };
    // It keeps what it has. If something's put there it goes at once; if it's off the glass, or its head has gone, or a face has been under it for a moment, it fades and comes again.
    if (now.slot) {
      const q = now.at || (off ? null : over[now.slot]()), out = q && !on(q, 0.95); if (q && !out) now.xy = q;
      if (!room(now.xy, 1)) { now.slot = ''; now.k = 0; }
      else {
        now.lost = out ? 1 : !q || !seesFace(q, 0) || now.at && others.length && !seesFace(q, 0, others) && near(...q, 0.76, 2) ? now.lost + dt : 0;
        if (now.lost > 0.15 && now.at && !near(...now.at, 0.94, true)) now.lost = 0; // there's nowhere clear of him: it stays, and looks again
        if (now.lost > 0.15) { now.k -= dt / 0.16; if (now.k <= 0) now.slot = ''; }
      }
    }
    if (!now.slot && now.t > now.hold) now.a = 0; // it was going
    if (!now.slot && now.a > 0) { now.k = 0; now.slot = take(); now.xy = now.at || over[now.slot]?.(); if (!now.slot) { node.style.opacity = 0; if ((now.none += dt) > 1.5) drop(true, true); return; } }
    if (!(now.lost > 0.15)) { now.none = 0; now.k = Math.min(1, now.k + dt / 0.2); }
    if (!now.slot) { node.style.opacity = 0; return; }
    const [x, y] = now.xy; node.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`; node.style.opacity = (now.a * now.a * (3 - 2 * now.a) * now.k).toFixed(3);
  }
  // Nobeast is heard over a page, over a name in the middle of the glass or over a captain who has just gone down but he himself.
  X.murmur = (c) => {
    if ((ui.modal && !X.sys.hearths?.biding) || large() || X.sys.finds?.regarding || body.s.life <= 0 || (mute > 0 && !cap(c.who))) return false;
    if (now && now.t < now.hold && (!c.over || weight(c) < weight(now))) return false;
    if (aside(c, whereIs(c))) return false;
    return say(c);
  };
  X.hush = hush;
  const self = { update, lay, get now() { return now && { id: now.id, who: now.who, text: now.text, big: !!now.big, t: now.t, need: now.need, a: now.a, slot: now.slot, name: by.hidden ? '' : by.textContent }; }, get quiet() { return quiet; }, still(dt) { if (X.sys.hearths?.biding) return update(dt); /* by a fire they go on talking */ if (now) { now.a = 0; gone(); } } };
  return self;
}
