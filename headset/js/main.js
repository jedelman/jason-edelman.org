import { Remote } from './remote.js';
import { Talk } from './talk.js';
import { View } from './view.js';
import { SIGN, crest, sign } from './land.js';

const $ = id => document.getElementById(id), R = Math.PI / 180, HOLD = 700, ask = new URLSearchParams(location.search);
const remote = new Remote(), talk = new Talk();

// ── who lives here ──────────────────────────────────────────────────────────
// The houses come in the link, after the #, which a browser never sends to a server: [[name, state, line], …] as base64url
// JSON, where state is 0 wants you, 1 working, 2 done. With no list there are three houses to practise on.
function guests(hash) {
  try {
    const raw = atob(hash.replace(/^#/, '').replace(/-/g, '+').replace(/_/g, '/')), list = JSON.parse(new TextDecoder().decode(Uint8Array.from(raw, c => c.charCodeAt(0))));
    return list.slice(0, 9).map(([name, state, line]) => ({ name: String(name).slice(0, 24), state: [0, 1, 2].includes(state) ? state : 2, line: String(line || '').slice(0, 170) }));
  } catch { return []; }
}
const PRACTICE = [
  { name: 'Lines', state: 0, line: 'Is the picture bent? Open the straight lines and see.', job: 'lines', does: 'open them' },
  { name: 'Start', state: 0, line: 'Swipe sideways to go from house to house. A lit window wants something from you.', job: 'done', does: 'got it' },
  { name: 'Voice', state: 0, line: talk.can ? 'Hold the middle button and say anything. I’ll show you what I heard.' : 'This browser can’t turn speech into words.' },
];

/** Whoever wants you stands closest and in the middle; the finished ones are far off at the edges. */
function settle(list) {
  const near = [{ ridge: 0, d: 5.5, w: .17 }, { ridge: 1, d: 11, w: .13 }, { ridge: 2, d: 22, w: .11 }];
  const line = []; [...list].map((g, i) => [g, i]).sort((a, b) => a[0].state - b[0].state || a[1] - b[1]).forEach(([g], i) => i % 2 ? line.push(g) : line.unshift(g));
  if (list === PRACTICE) line.splice(0, 9, ...list);
  const gap = 25 * R, mid = (line.length - 1) / 2;
  return line.map((g, i) => { const az = (i - mid) * gap, n = near[g.state]; return { ...g, ...n, az, y: crest(n.ridge, az) - .012, lit: +(g.state === 0), smoke: +(g.state === 1), faced: 0, kept: [], heard: null }; });
}
const real = guests(location.hash), houses = settle(real.length ? real : PRACTICE);
const everyone = { name: 'Everyone', kept: [], heard: null };
let speaker = null, chart = false, charted = false, bow = 1, all = false;

const count = s => houses.filter(h => h.state === s).length;
/** What a sign says now. yes: what holding the pad does there, if anything. */
function words(h) {
  const tint = h.state ? '#b9c9cf' : undefined, name = h.name, heard = h.heard;
  if (heard?.live) return heard.open ? { title: `Listening, for ${name}`, lines: [heard.words || '…'], hint: 'Let go when you’re done' } : { title: name, lines: ['One moment…'] };
  if (heard?.wrong) return { title: name, lines: [`I didn’t catch that (${heard.wrong}).`], hint: 'Hold the middle button: try again' };
  if (heard?.words) return { title: `For ${name}`, lines: [`“${heard.words}”`], hint: 'Hold the pad: keep it      Talk again: change it', yes: 'keep' };
  if (h.kept.length) return { title: name, tint, lines: [`Kept: “${h.kept.at(-1)}”`], hint: 'Hold the middle button: say more' };
  const talkTo = talk.can ? 'Hold the middle button: talk to ' + (h === everyone ? 'all of them' : 'it') : '';
  if (h === everyone) return { title: name, lines: [[[0, 'lit'], [1, 'working'], [2, 'dark']].filter(([s]) => count(s)).map(([s, t]) => `${count(s)} ${t}`).join(', ') + '.'], hint: talkTo };
  if (h.job && !h.state) return { title: name, lines: [h.line], hint: `Hold the pad: ${h.does}`, yes: h.job };
  return { title: name, tint, lines: [h.line || (h.state === 1 ? 'Working.' : 'Done.')], hint: talkTo };
}
function yes(job, h) {
  if (job === 'keep') { h.kept.push(h.heard.words); h.heard = null; if (!real.length && h.name === 'Voice') h.state = 2; }
  if (job === 'done') h.state = 2;
  if (job === 'lines') chart = charted = true;
  if (job === 'straight') { chart = false; h.state = 2; }
  stale = true; solid = 0;
}

// ── the loop ────────────────────────────────────────────────────────────────
// The picture is fixed to your face. `at` is where the thumb has you along the row of houses: 0 is the first, 1.5 is
// halfway from the second to the third. It follows the thumb exactly, and settles on a house when the thumb lifts.
const signCanvas = document.createElement('canvas');
let view, mode = null, at = houses.length >> 1, to = at, held = false, pitch = -.16, shown = null, solid = 0, stale = true, press = null, used = false;
let t0 = 0, last = 0, scale = +ask.get('test') || 1, frame = 0, drawn;
const stats = { frames: [], slow: 0, viewport: '', pads: [] }, here = () => all ? everyone : houses[Math.round(to)];
const clamp = v => Math.max(0, Math.min(houses.length - 1, v));
function yaw() { const i = Math.min(houses.length - 2, Math.floor(at)); return i < 0 ? houses[0].az : houses[i].az + (houses[i + 1].az - houses[i].az) * (at - i); }

function tick(now) {
  frame = requestAnimationFrame(tick); const dt = Math.max(.001, Math.min(.1, (now - last) / 1000)); last = now; // the first frame can be stamped before go() was
  if (!held) at += (to - at) * (1 - Math.exp(-dt * 9));
  const h = here(), job = chart ? 'straight' : words(h).yes; let hold = 0;
  if (press && !used && job) { hold = Math.min(1, (now - press) / HOLD); if (hold === 1) { used = true; hold = 0; yes(job, h); } }
  // swap signs only once the old one has gone, and hide it while you're between houses
  const want = h, clear = held && !all && Math.abs(at - Math.round(at)) > .3;
  if (shown !== want || clear) { solid = Math.max(0, solid - dt * 8); if (!solid && shown !== want) { shown = want; stale = true; } } else solid = Math.min(1, solid + dt * 6);
  if (stale) { stale = false; sign(signCanvas, chart ? { title: 'Straight lines?', lines: ['Swipe left or right until they are.'], hint: `Bend ${bow.toFixed(2)}      Hold the pad: done` } : words(shown)); view.setSign(signCanvas); }
  for (const x of houses) { const ease = (k, v, r) => { x[k] += (v - x[k]) * Math.min(1, dt * r); }; ease('lit', +(x.state === 0), 2.5); ease('smoke', +(x.state === 1), .8); ease('faced', +(all || x === want), 8); }
  const low = all ? -.1 : -.10 + want.y * .24; pitch += (low - pitch) * Math.min(1, dt * 5);
  view.draw(drawn = { yaw: yaw(), pitch, mono: mode === 'screen', t: (now - t0) / 1000, hold, chart, bow, scale, mid: middle(), sign: shown === everyone ? [yaw(), -.02, solid] : [shown.az, Math.max(-.1, shown.y + shown.w * .95 + .04), solid] });
  pace(now);
}

// frames a second, second by second; if the phone can't keep up, draw a little coarser
let since = 0, frames = 0;
function pace(now) { frames++; if (!since) { since = now; frames = 0; } if (now - since < 1000) return; const f = frames * 1000 / (now - since); since = now; frames = 0; stats.frames.push(f); if (f >= 50) stats.slow = 0; if (f < 50 && mode === 'headset' && stats.frames.length > 2 && ++stats.slow >= 2 && scale > .72) { scale *= .9; stats.slow = 0; } }

// if the browser keeps clear of the camera hole, the page's middle isn't the glass's middle
function middle() { const wide = Math.max(screen.width, screen.height) * devicePixelRatio, miss = wide - innerWidth * devicePixelRatio; return miss > 2 && miss < 300 ? (screen.orientation?.type === 'landscape-secondary' ? 1 : -1) * miss / 2 : 0; }

// ── one thumb ───────────────────────────────────────────────────────────────
let from = 0;
const act = {
  click(on) { press = on ? performance.now() : null; used = false; if (on) act.lift(); },
  app(on) { if (!on) return talk.end(); if (chart || !talk.can) return; act.lift(); speaker = here(); speaker.heard = { open: false, live: true, words: '' }; stale = true; talk.begin(); },
  home(on) { if (!on || chart || talk.busy) return; all = !all; stale = true; },
  swipe(dx) {
    if (press) return; // a thumb always slides a little as it presses
    if (chart) { bow = Math.max(.4, Math.min(1.8, bow + dx * .35)); stale = true; return; }
    if (talk.busy) return; if (!held) { held = true; from = at = to; }
    at = clamp(at - dx * 2); if (Math.round(at) !== Math.round(to)) all = false; to = Math.round(at);
  },
  // a short flick still gets you to the next house
  lift() { if (!held) return; held = false; const d = at - from; to = clamp(Math.abs(d) > .16 && Math.abs(d) < .5 ? from + Math.sign(d) : Math.round(at)); if (to !== from) all = false; },
  step(n) { if (chart) return act.swipe(n * .08); if (talk.busy) return; const was = to; to = clamp(Math.round(to) + n); if (to !== was) all = false; },
};
remote.addEventListener('button', ({ detail: { key, on } }) => mode && act[key]?.(on));
remote.addEventListener('swipe', ({ detail: { dx } }) => mode && act.swipe(dx));
remote.addEventListener('lift', () => mode && act.lift());
talk.addEventListener('open', () => { speaker.heard.open = true; stale = true; });
talk.addEventListener('words', e => { Object.assign(speaker.heard, { open: true, words: e.detail }); stale = true; });
talk.addEventListener('done', ({ detail: { words: w, wrong } }) => { speaker.heard = w ? { words: w } : { wrong: wrong || 'nothing heard' }; stale = true; if (!mode) report(); });

const canvas = $('view'); let wheel = 0;
canvas.addEventListener('pointerdown', e => { if (mode === 'headset' && e.pointerType !== 'mouse') return; e.preventDefault(); if (e.button === 0) act.click(true); else act.app(true); });
addEventListener('pointerup', e => { if (mode === 'screen' || mode && e.pointerType === 'mouse') { act.lift(); (e.button === 0 ? act.click : act.app)(false); } });
canvas.addEventListener('pointermove', e => { if (mode !== 'screen' || !(e.buttons & 1)) return; if (Math.abs(e.movementX) > 3) press = null; act.swipe(e.movementX / innerWidth * 1.6); });
canvas.addEventListener('wheel', e => { e.preventDefault(); wheel += e.deltaY; if (Math.abs(wheel) >= 60) { act.step(Math.sign(wheel)); wheel = 0; } }, { passive: false });
canvas.addEventListener('contextmenu', e => e.preventDefault());
// the headset has two pads that rest on the glass: take their touches, note where they are, do nothing else with them
for (const type of ['touchstart', 'touchmove', 'touchend', 'touchcancel']) canvas.addEventListener(type, e => { if (mode !== 'headset') return; e.preventDefault(); if (type === 'touchstart') for (const t of e.changedTouches) { stats.pads.push([Math.round(t.clientX * devicePixelRatio), Math.round(t.clientY * devicePixelRatio)]); if (stats.pads.length > 6) stats.pads.shift(); } }, { passive: false });
const KEYS = { Enter: 'click', ' ': 'click', t: 'app', e: 'home' };
for (const [type, on] of [['keydown', true], ['keyup', false]]) addEventListener(type, e => { if (!mode || e.repeat) return; const k = KEYS[e.key], n = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (k) { e.preventDefault(); act[k](on); } if (n && on) act.step(n); if (e.key === 'Escape' && on && mode === 'screen') stop(); });

// ── in and out ──────────────────────────────────────────────────────────────
let wake;
async function go(m) {
  try { view ??= new View(canvas, houses); } catch (e) { $('trouble').textContent = e.message; $('trouble').hidden = false; return; }
  mode = m; document.body.dataset.mode = m; t0 = last = performance.now(); since = 0; stats.frames = []; stats.slow = 0;
  if (m === 'headset') {
    try { await document.documentElement.requestFullscreen({ navigationUI: 'hide' }); await screen.orientation.lock('landscape'); } catch { /* it still draws, just with the browser's bars */ }
    try { wake = await navigator.wakeLock.request('screen'); } catch { /* the remote may keep it awake */ }
  }
  cancelAnimationFrame(frame); frame = requestAnimationFrame(tick); if (m === 'screen') canvas.focus();
}
function stop() {
  if (!mode) return; stats.viewport = `${Math.round(innerWidth * devicePixelRatio)} x ${Math.round(innerHeight * devicePixelRatio)}`;
  const was = mode; mode = null; cancelAnimationFrame(frame); delete document.body.dataset.mode; wake?.release(); wake = null; act.click(false); talk.end(); report(was);
}
document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && mode === 'headset') stop(); });

let lastMode;
function report(was = lastMode) {
  lastMode = was;
  const f = stats.frames.slice(1).sort((a, b) => a - b), mid = f[f.length >> 1], low = f[0], g = view.g, dbg = g.getExtension('WEBGL_debug_renderer_info');
  const said = [everyone, ...houses].flatMap(h => [...h.kept.map(w => `To ${h.name}: ${w}`), ...(h.heard?.words ? [`(not kept) To ${h.name}: ${h.heard.words}`] : [])]);
  $('result').value = [
    ...(said.length ? ['What I said', ...said, ''] : []),
    `The rig, ${new Date().toLocaleString()} (${was})`,
    `Frames a second: ${mid ? `${mid.toFixed(0)} usual, ${low.toFixed(0)} worst` : 'too short to say'}, drawn at ${Math.round(scale * 100)}%`,
    `Remote: ${remote.packets ? `${remote.rate.toFixed(0)} readings a second, dropped ${remote.drops} times, used ${[...remote.seen].join(', ') || 'nothing'}` : 'not connected'}`,
    `Voice: ${talk.tries ? `heard ${talk.heard} of ${talk.tries}, first one took ${talk.wait ?? '?'} ms to start listening` : 'not tried'}`,
    `Bend: ${bow.toFixed(2)}${charted ? '' : ' (not checked)'}`,
    `Glass: ${Math.max(screen.width, screen.height) * devicePixelRatio} wide, page ${stats.viewport}, ${screen.orientation?.type}`,
    `Touches: ${stats.pads.map(p => p.join(',')).join('  ') || 'none'}`,
    `Graphics: ${dbg ? g.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : 'unknown'}`,
  ].join('\n'); $('copy').textContent = 'Copy this'; $('after').hidden = false; $('after').scrollIntoView();
}

// ── the front page ──────────────────────────────────────────────────────────
if (real.length) $('who').textContent = `This link brought ${real.length} houses with it: ${count(0)} lit, ${count(1)} working, ${count(2)} dark.`;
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
addEventListener('hashchange', () => location.reload());

/** One full-size frame, for pictures and tests. */
function still(s) { view.draw({ ...drawn, scale: s }); return canvas.toDataURL('image/png'); }
if (ask.has('test')) window.inside = { still, houses, everyone, get state() { return { mode, at, to, here: here().name, shown: shown?.name, solid, chart, bow, all, heard: here().heard }; } };
