import { Remote } from './remote.js';
import { Head, spin, mul, turn } from './head.js';
import { Talk } from './talk.js';
import { View } from './view.js';
import { SIGN, crest, sign } from './land.js';

const $ = id => document.getElementById(id), R = Math.PI / 180, HOLD = 700;
const remote = new Remote(), head = new Head(), talk = new Talk();

// A sample diff for the reading house, cut down from remote.js. About 47 letters fit across the middle at row E.
const CODE = `  export function decode(d) {
    const b = i => d.getUint8(i);
-   const k = b(17);
+   const k = b(18);
    const x = (b(16) & 31) << 3 | b(17) >> 5;
    const y = (b(17) & 31) << 3 | b(18) >> 5;
    return {
      click: !!(k & 1),
      home: !!(k & 2),
      app: !!(k & 4),
-     touch: x > 0,
+     touch: x > 0 || y > 0,
      x: x / 255,
      y: y / 255,
    };
  }

+ // a remote that drops out mid-press
+ // must not leave the button held down
+ release() {
+   this.take({ ...this.state, click: false });
+ }`.split('\n');

const place = (name, az, ridge, d, w) => ({ name, az: az * R, ridge, d, w, y: crest(ridge, az * R) - .012, lit: 1, smoke: 0, faced: 0, done: false });
const houses = [place('Start', 0, 0, 5.5, .19), place('Voice', 32, 1, 11, .13), place('Reading', -32, 1, 11, .13), place('Lines', -64, 2, 22, .11), place('Shim', 62, 2, 22, .11)];
const [START, VOICE, READING, LINES, SHIM] = houses;
let said = null, scroll = 0, bow = 1, chart = false, charted = false;

/** What a house's sign says now. yes: what holding the pad does there, if anything. */
function words(h) {
  const over = houses.every(x => x.done), tint = h.done ? '#b9c9cf' : undefined;
  if (h === START) return over ? { title: 'That’s all five', lines: ['Take it off and press Back. The page has something to copy.'] }
    : h.done ? { title: 'Start', tint, lines: ['That was a yes. Only a button can give one. Nothing you say out loud will.'], hint: 'Turn to the next lit window' }
    : { title: 'Start', lines: ['Turn your head to face a house. A lit window wants something from you.'], hint: 'Hold the pad down: yes', yes: true };
  if (h === VOICE) {
    if (said?.open === false) return { title: 'Voice', lines: ['One moment…'] };
    if (said?.live) return { title: 'Listening', lines: [said.words || '…'], hint: 'Let go when you’re done' };
    if (said?.wrong) return { title: 'Voice', lines: [`I didn’t catch that (${said.wrong}).`], hint: 'Hold the middle button: try again' };
    if (h.done) return { title: 'Voice', tint, lines: ['On a real one, that would have gone to the session. This one sends nothing.'], hint: 'Hold the middle button: talk again' };
    if (said?.words) return { title: 'I heard', lines: [`“${said.words}”`], hint: 'Hold the pad: send it      Talk again: change it', yes: true };
    return { title: 'Voice', lines: talk.can ? ['Hold the middle button and say anything. I’ll show you what I heard.'] : ['This browser can’t turn speech into words.'], hint: talk.can ? 'Hold the middle button: talk' : 'Hold the pad: go on', yes: !talk.can };
  }
  if (h === READING) return { title: 'Reading', tint, code: CODE, from: scroll, hint: h.done ? 'Swipe the pad: scroll' : 'Swipe the pad: scroll      Hold it: I can read this', yes: !h.done };
  if (h === LINES) return h.done ? { title: 'Lines', tint, lines: [`Bend set to ${bow.toFixed(2)}. The bottom button opens it again.`] }
    : { title: 'Lines', lines: ['Is the picture bent? The bottom button opens a page of straight lines to check.'], hint: 'Press the bottom button' };
  return h.done ? { title: 'Shim', tint, lines: ['Good. Look at the lines again if you moved the phone.'] }
    : { title: 'Shim', lines: ['The camera bar sticks out about 3 mm. A strip that thick at the other end should level the phone.'], hint: 'Hold the pad: it’s level', yes: true };
}

// ── the loop ────────────────────────────────────────────────────────────────
const signCanvas = document.createElement('canvas');
let view, mode = null, facing = null, shown = null, solid = 0, stale = true, press = null, used = false, t0 = 0, last = 0, scale = 1, frame = 0, drawn;
const look = { yaw: 0, pitch: -.12 }, stats = { frames: [], slow: 0, viewport: '', pads: [], started: 0 };

function pose() { return mode === 'screen' ? mul(turn(0, 1, 0, -look.yaw), turn(1, 0, 0, look.pitch)) : head.now(); }

function face(q) {
  const f = spin(q, [0, 0, -1]), az = Math.atan2(f[0], -f[2]); let best = null, gap = 22 * R;
  if (Math.abs(f[1]) < .8) for (const h of houses) { const a = Math.abs(Math.atan2(Math.sin(az - h.az), Math.cos(az - h.az))) - (h === facing ? 3 * R : 0); if (a < gap) { gap = a; best = h; } }
  return best;
}

function yes(h) { if (h === VOICE) said = null; h.done = true; stale = true; }

function tick(now) {
  frame = requestAnimationFrame(tick); const dt = Math.min(.1, (now - last) / 1000 || .016); last = now;
  const q = pose(), next = chart ? facing : face(q);
  if (next !== facing) { facing = next; press = null; }
  let hold = 0;
  if (press && !used && facing && !chart && words(facing).yes) { hold = Math.min(1, (now - press) / HOLD); if (hold === 1) { used = true; hold = 0; yes(facing); } }
  // swap signs only once the old one has gone
  if (chart || shown !== facing) { solid = Math.max(0, solid - dt * 7); if (!solid && shown !== facing) { shown = facing; stale = true; } } else if (shown) solid = Math.min(1, solid + dt * 5);
  if (stale) { stale = false; const s = chart ? { title: 'Straight lines?', lines: ['Swipe left or right until they are.'], hint: `Bend ${bow.toFixed(2)}      Bottom button: done` } : shown && words(shown); if (s) { sign(signCanvas, s); view.setSign(signCanvas); } }
  for (const h of houses) { const to = (k, v, r) => { h[k] += (v - h[k]) * Math.min(1, dt * r); }; to('lit', h.done ? 0 : 1, 2.5); to('smoke', h.done ? 1 : 0, .8); to('faced', h === facing ? 1 : 0, 8); }
  view.draw(drawn = { q, mono: mode === 'screen', t: (now - t0) / 1000, hold, chart, bow, dot: chart ? 0 : 1 - solid * .85, scale, mid: middle(), sign: shown ? [shown.az, Math.min(.0, shown.y + shown.w * .95 + .07), solid] : [0, 0, 0] });
  pace(now);
}

// frames a second, second by second; if the phone can't keep up, draw a little coarser
let since = 0, count = 0;
function pace(now) { count++; if (!since) { since = now; count = 0; } if (now - since < 1000) return; const f = count * 1000 / (now - since); since = now; count = 0; stats.frames.push(f); if (f >= 50) stats.slow = 0; if (f < 50 && mode === 'headset' && stats.frames.length > 2 && ++stats.slow >= 2 && scale > .72) { scale *= .9; stats.slow = 0; } }

// if the browser keeps clear of the camera hole, the page's middle isn't the glass's middle
function middle() { const all = Math.max(screen.width, screen.height) * devicePixelRatio, miss = all - innerWidth * devicePixelRatio; return miss > 2 && miss < 300 ? (screen.orientation?.type === 'landscape-secondary' ? 1 : -1) * miss / 2 : 0; }

// ── hands ───────────────────────────────────────────────────────────────────
const act = {
  click(on) { press = on ? performance.now() : null; used = false; },
  app(on) {
    if (!on) return talk.end(); if (facing !== VOICE || chart || !talk.can) return;
    VOICE.done = false; said = { open: false, live: true, words: '' }; stale = true; talk.begin();
  },
  home(on) {
    if (on) { act.t = performance.now(); act.timer = setTimeout(() => { act.t = 0; head.center(); look.yaw = 0; }, 650); return; }
    clearTimeout(act.timer); if (!act.t) return; chart = !chart; if (chart) charted = true; else if (charted) LINES.done = true; solid = 0; stale = true;
  },
  swipe(dx, dy) {
    if (chart) { bow = Math.max(.4, Math.min(1.8, bow + dx * .35)); stale = true; }
    else if (shown === READING) { const was = Math.round(scroll); scroll = Math.max(0, Math.min(CODE.length - 9, scroll - dy * 14)); if (Math.round(scroll) !== was) stale = true; }
  },
};
remote.addEventListener('button', ({ detail: { key, on } }) => mode && act[key]?.(on));
remote.addEventListener('swipe', ({ detail: { dx, dy } }) => mode && act.swipe(dx, dy));
talk.addEventListener('open', () => { if (said) { said.open = true; stale = true; } });
talk.addEventListener('words', e => { if (said) { said.open = true; said.words = e.detail; stale = true; } });
talk.addEventListener('done', ({ detail: { words: w, wrong } }) => { said = w ? { words: w } : { wrong: wrong || 'nothing heard' }; stale = true; });

const canvas = $('view');
canvas.addEventListener('pointerdown', e => { if (mode === 'headset' && e.pointerType !== 'mouse') return; e.preventDefault(); if (e.button === 0) act.click(true); else act.app(true); });
addEventListener('pointerup', e => { if (mode === 'screen' || mode && e.pointerType === 'mouse') (e.button === 0 ? act.click : act.app)(false); });
canvas.addEventListener('pointermove', e => { if (mode === 'screen' && e.buttons & 1) { look.yaw -= e.movementX * .004; look.pitch = Math.max(-1.3, Math.min(1.3, look.pitch + e.movementY * .004)); if (Math.hypot(e.movementX, e.movementY) > 3) press = null; } });
canvas.addEventListener('wheel', e => { e.preventDefault(); act.swipe(-e.deltaY / 1400, -e.deltaY / 1400); }, { passive: false });
canvas.addEventListener('contextmenu', e => e.preventDefault());
// the headset has two pads that rest on the glass: take their touches, note where they are, do nothing else with them
for (const type of ['touchstart', 'touchmove', 'touchend', 'touchcancel']) canvas.addEventListener(type, e => { if (mode === 'headset') e.preventDefault(); if (mode === 'headset' && type === 'touchstart') for (const t of e.changedTouches) { stats.pads.push([Math.round(t.clientX * devicePixelRatio), Math.round(t.clientY * devicePixelRatio)]); if (stats.pads.length > 6) stats.pads.shift(); } }, { passive: false });
const KEYS = { Enter: 'click', ' ': 'click', t: 'app', r: 'home' };
for (const [type, on] of [['keydown', true], ['keyup', false]]) addEventListener(type, e => { const k = KEYS[e.key]; if (!mode || !k || e.repeat) return; e.preventDefault(); act[k](on); });
addEventListener('keydown', e => { if (!mode) return; const s = { ArrowLeft: [-.09, 0], ArrowRight: [.09, 0], ArrowUp: [0, .07], ArrowDown: [0, -.07] }[e.key]; if (s) { look.yaw += s[0]; look.pitch = Math.max(-1.3, Math.min(1.3, look.pitch + s[1])); } if (e.key === 'Escape' && mode === 'screen') stop(); });

// ── in and out ──────────────────────────────────────────────────────────────
let wake;
async function go(m) {
  try { view ??= new View(canvas, houses); } catch (e) { $('trouble').textContent = e.message; $('trouble').hidden = false; return; }
  mode = m; document.body.dataset.mode = m; if (m === 'headset') head.start(); stats.started = t0 = last = performance.now(); since = 0; stats.frames = []; stats.slow = 0;
  if (m === 'headset') {
    try { await document.documentElement.requestFullscreen({ navigationUI: 'hide' }); await screen.orientation.lock('landscape'); } catch { /* it still draws, just with the browser's bars */ }
    try { wake = await navigator.wakeLock.request('screen'); } catch { /* the remote keeps it busy enough */ }
    head.settled = false; setTimeout(() => { head.armed = true; }, 3000);
  }
  cancelAnimationFrame(frame); frame = requestAnimationFrame(tick); if (m === 'screen') canvas.focus();
}

function stop() {
  if (!mode) return; stats.viewport = `${Math.round(innerWidth * devicePixelRatio)} x ${Math.round(innerHeight * devicePixelRatio)}`;
  const was = mode; mode = null; cancelAnimationFrame(frame); delete document.body.dataset.mode; wake?.release(); wake = null; act.click(false); talk.end(); report(was);
}
document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && mode === 'headset') stop(); });

function report(was) {
  const f = stats.frames.slice(1).sort((a, b) => a - b), mid = f[f.length >> 1], low = f[0], g = view.g, dbg = g.getExtension('WEBGL_debug_renderer_info');
  $('result').value = [
    `Headset test, ${new Date().toLocaleString()} (${was})`,
    `Houses done: ${houses.filter(h => h.done).map(h => h.name).join(', ') || 'none'}`,
    `Frames a second: ${mid ? `${mid.toFixed(0)} usual, ${low.toFixed(0)} worst` : 'too short to say'}, drawn at ${Math.round(scale * 100)}%`,
    `Head: ${head.kind}, ${head.readings} readings${head.fix ? `, turned back ${head.fix * 90} degrees` : ''}`,
    `Remote: ${remote.packets ? `${remote.rate.toFixed(0)} readings a second, dropped ${remote.drops} times, used ${[...remote.seen].join(', ') || 'nothing'}` : 'not connected'}`,
    `Voice: ${talk.tries ? `heard ${talk.heard} of ${talk.tries}, first one took ${talk.wait ?? '?'} ms to start listening` : 'not tried'}`,
    `Bend: ${bow.toFixed(2)}${charted ? '' : ' (not checked)'}`,
    `Glass: ${Math.max(screen.width, screen.height) * devicePixelRatio} wide, page ${stats.viewport}, ${screen.orientation?.type}`,
    `Touches: ${stats.pads.map(p => p.join(',')).join('  ') || 'none'}`,
    `Graphics: ${dbg ? g.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : 'unknown'}`,
  ].join('\n'); $('after').hidden = false; $('after').scrollIntoView();
}

// ── the front page ──────────────────────────────────────────────────────────
const note = (id, t, good) => { const e = $(id); e.textContent = t; e.dataset.good = good ? 'yes' : ''; };
$('pair').onclick = async () => {
  if (!navigator.bluetooth) return note('pair-note', 'This browser can’t reach Bluetooth. Chrome on Android can.');
  note('pair-note', 'Looking…'); try { await remote.connect(); } catch (e) { note('pair-note', e.name === 'NotFoundError' ? 'Nothing picked. Hold the bottom button until the light pulses, then try again.' : `It wouldn’t connect: ${e.message}`); }
};
remote.addEventListener('found', () => note('pair-note', 'Connected.', true));
remote.addEventListener('lost', () => note('pair-note', 'It dropped out. Trying to get it back…'));
remote.addEventListener('button', () => { if (!mode) note('pair-note', 'Connected, and I can feel the buttons.', true); });
$('hear').onclick = async () => { if (!talk.can) return note('hear-note', 'This browser can’t turn speech into words. Chrome can.'); try { await talk.allow(); note('hear-note', 'Allowed.', true); } catch { note('hear-note', 'The microphone is blocked for this page.'); } };
$('go').onclick = () => go('headset');
$('peek').onclick = () => go('screen');
$('leave').onclick = stop;
$('copy').onclick = async () => { try { await navigator.clipboard.writeText($('result').value); } catch { $('result').select(); document.execCommand('copy'); } $('copy').textContent = 'Copied'; };

/** One full-size frame, for pictures and tests. */
function still(s) { view.draw({ ...drawn, scale: s }); return canvas.toDataURL('image/png'); }

export const inside = { still, remote, head, talk, houses, look, stats, act, get state() { return { mode, facing: facing?.name, shown: shown?.name, solid, chart, bow, scroll, said, scale }; } };
const ask = new URLSearchParams(location.search);
if (ask.has('test')) { window.inside = inside; scale = +ask.get('test') || 1; }
