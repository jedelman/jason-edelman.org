import { rig, unpack } from './rig.js';
import { View } from './view.js';
import { SIGN, crest, sign } from './land.js';

const $ = id => document.getElementById(id), R = Math.PI / 180, HOLD = 700, can = !!(window.SpeechRecognition || window.webkitSpeechRecognition);

// ── who lives here ──────────────────────────────────────────────────────────
// The houses come in the link, after the #, which a browser never sends to a server: [[name, state, line], …] as base64url
// JSON, where state is 0 wants you, 1 working, 2 done. With no list there are three houses to practise on.
function guests(hash) {
  const list = unpack(hash); if (!Array.isArray(list)) return [];
  return list.slice(0, 9).filter(Array.isArray).map(([name, state, line]) => ({ name: String(name).slice(0, 24), state: [0, 1, 2].includes(state) ? state : 2, line: String(line || '').slice(0, 170) }));
}
const PRACTICE = [
  { name: 'Lines', state: 0, line: 'Is the picture bent? Open the straight lines and see.', job: 'lines', does: 'open them' },
  { name: 'Start', state: 0, line: 'Swipe sideways to go from house to house. A lit window wants something from you.', job: 'done', does: 'got it' },
  { name: 'Voice', state: 0, line: can ? 'Hold the middle button and say anything. I’ll show you what I heard.' : 'This browser can’t turn speech into words.' },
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
  const talkTo = can ? 'Hold the middle button: talk to ' + (h === everyone ? 'all of them' : 'it') : '';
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
let view, at = houses.length >> 1, to = at, held = false, pitch = -.16, shown = null, solid = 0, stale = true, press = null, used = false, t0 = 0, drawn;
const here = () => all ? everyone : houses[Math.round(to)];
const clamp = v => Math.max(0, Math.min(houses.length - 1, v));
function yaw() { const i = Math.min(houses.length - 2, Math.floor(at)); return i < 0 ? houses[0].az : houses[i].az + (houses[i + 1].az - houses[i].az) * (at - i); }

function tick(now, dt) {
  if (!held) at += (to - at) * (1 - Math.exp(-dt * 9));
  const h = here(), job = chart ? 'straight' : words(h).yes; let hold = 0;
  if (press && !used && job) { hold = Math.min(1, (now - press) / HOLD); if (hold === 1) { used = true; hold = 0; yes(job, h); } }
  // swap signs only once the old one has gone, and hide it while you're between houses
  const want = h, clear = held && !all && Math.abs(at - Math.round(at)) > .3;
  if (shown !== want || clear) { solid = Math.max(0, solid - dt * 8); if (!solid && shown !== want) { shown = want; stale = true; } } else solid = Math.min(1, solid + dt * 6);
  if (stale) { stale = false; sign(signCanvas, chart ? { title: 'Straight lines?', lines: ['Swipe left or right until they are.'], hint: `Bend ${bow.toFixed(2)}      Hold the pad: done` } : words(shown)); view.setSign(signCanvas); }
  for (const x of houses) { const ease = (k, v, r) => { x[k] += (v - x[k]) * Math.min(1, dt * r); }; ease('lit', +(x.state === 0), 2.5); ease('smoke', +(x.state === 1), .8); ease('faced', +(all || x === want), 8); }
  const low = all ? -.1 : -.10 + want.y * .24; pitch += (low - pitch) * Math.min(1, dt * 5);
  view.draw(drawn = { yaw: yaw(), pitch, mono: r.mode === 'screen', t: (now - t0) / 1000, hold, chart, bow, scale: r.scale, mid: r.middle(), sign: shown === everyone ? [yaw(), -.02, solid] : [shown.az, Math.max(-.1, shown.y + shown.w * .95 + .04), solid] });
}

// ── one thumb ───────────────────────────────────────────────────────────────
let from = 0;
const act = {
  click(on) { press = on ? performance.now() : null; used = false; if (on) act.lift(); },
  app(on) { if (!on) return r.talk.end(); if (chart || !can) return; act.lift(); speaker = here(); speaker.heard = { open: false, live: true, words: '' }; stale = true; r.talk.begin(); },
  home(on) { if (!on || chart || r.talk.busy) return; all = !all; stale = true; },
  swipe(dx) {
    if (press) return; // a thumb always slides a little as it presses
    if (chart) { bow = Math.max(.4, Math.min(1.8, bow + dx * .35)); stale = true; return; }
    if (r.talk.busy) return; if (!held) { held = true; from = at = to; }
    at = clamp(at - dx * 2); if (Math.round(at) !== Math.round(to)) all = false; to = Math.round(at);
  },
  slip() { press = null; },
  // a short flick still gets you to the next house
  lift() { if (!held) return; held = false; const d = at - from; to = clamp(Math.abs(d) > .16 && Math.abs(d) < .5 ? from + Math.sign(d) : Math.round(at)); if (to !== from) all = false; },
  step(n) { if (chart) return act.swipe(n * .08); if (r.talk.busy) return; const was = to; to = clamp(Math.round(to) + n); if (to !== was) all = false; },
};
const r = rig({
  act, keys: { Enter: 'click', ' ': 'click', t: 'app', e: 'home', ArrowLeft: () => act.step(-1), ArrowRight: () => act.step(1) }, tick,
  start(canvas) { view ??= new View(canvas, houses); t0 = performance.now(); },
  report() {
    const said = [everyone, ...houses].flatMap(h => [...h.kept.map(w => `To ${h.name}: ${w}`), ...(h.heard?.words ? [`(not kept) To ${h.name}: ${h.heard.words}`] : [])]);
    return [...(said.length ? ['What I said', ...said, ''] : []), ...(charted ? [`Bend: ${bow.toFixed(2)}`] : [])];
  },
});
r.talk.addEventListener('open', () => { speaker.heard.open = true; stale = true; });
r.talk.addEventListener('words', e => { Object.assign(speaker.heard, { open: true, words: e.detail }); stale = true; });
r.talk.addEventListener('done', ({ detail: { words: w, wrong } }) => { speaker.heard = w ? { words: w } : { wrong: wrong || 'nothing heard' }; stale = true; });
if (real.length) $('who').textContent = `This link brought ${real.length} houses with it: ${count(0)} lit, ${count(1)} working, ${count(2)} dark.`;

/** One full-size frame, for pictures and tests. */
function still(s) { view.draw({ ...drawn, scale: s }); return r.canvas.toDataURL('image/png'); }
if (new URLSearchParams(location.search).has('test')) window.inside = { still, houses, everyone, get state() { return { mode: r.mode, at, to, here: here().name, shown: shown?.name, solid, chart, bow, all, heard: here().heard }; } };
