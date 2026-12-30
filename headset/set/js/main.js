// Standing on the set. The picture is fixed to your face: the thumb turns you, the middle of the view is where you point,
// and what you say happens there.
import { rig, unpack, pack } from '../../js/rig.js';
import { SIGN, sign } from '../../js/land.js';
import { World } from './world.js';
import { Stage, LIGHTS } from './stage.js';
import { height, bank, edge } from './land.js';
import { asks, share } from './direct.js';
import { Crew } from './crew.js';
import { hands, RULES } from './hands.js';

const HOLD = 700, can = !!(window.SpeechRecognition || window.webkitSpeechRecognition), ask = new URLSearchParams(location.search), fine = +ask.get('test') || 1, $ = id => document.getElementById(id);
const world = new World(), card = document.createElement('canvas'), clone = o => JSON.parse(JSON.stringify(o)), ease = (a, b, k) => Array.isArray(a) ? a.map((v, i) => ease(v, b[i], k)) : typeof a === 'object' ? Object.fromEntries(Object.keys(a).map(n => [n, ease(a[n], b[n], k)])) : a + (b - a) * k;
const book = ask.get('set'), brought = location.hash.length > 1 ? unpack(location.hash) : /^[a-z-]{1,40}$/.test(book ?? '') ? await fetch(`sets/${book}.json`).then(r => r.ok ? r.json() : null).catch(() => null) : null; if (Array.isArray(brought)) { try { world.load(brought.slice(0, 400)); } catch { /* a broken link still opens on the bare set */ } }

let stage, eye = { x: bank(5, 1, .9), z: 5 }, lift = 0, yaw = -.30, pitch = -.13, toYaw = yaw, toPitch = pitch, light = clone(LIGHTS[world.air.light]), air = { ...world.air }, aim = null, said = null, note = null, solid = 0, stale = true, press = null, used = false, cut = null, fade = 1, mark = 0, spot = [0, 0, 0], drawn, swept = 0, moved = false, crew = null, site = null;
const clock = () => performance.now() / 1000, stand = () => Math.max(height(eye.x, eye.z), world.air.water - .3) + 1.62 + lift;

/** The place on the ground, or the water, in the middle of the view. Looking at the sky gives a spot a little way ahead. */
function facing() {
  const y = stand(), d = [Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch)], top = (x, z) => Math.max(height(x, z), air.water); let last = 0;
  for (let s = .5; s < 75; s *= 1.04, s += .08) { if (y + d[1] * s <= top(eye.x + d[0] * s, eye.z + d[2] * s)) { let a = last, b = s; for (let i = 0; i < 12; i++) { const m = (a + b) / 2; if (y + d[1] * m <= top(eye.x + d[0] * m, eye.z + d[2] * m)) b = m; else a = m; } return { x: eye.x + d[0] * b, z: eye.z + d[2] * b, sky: false }; } last = s; }
  return { x: eye.x + Math.sin(yaw) * 14, z: eye.z - Math.cos(yaw) * 14, sky: true };
}
const at = () => { const f = facing(); return { x: f.x, z: f.z, yaw, eye: { x: eye.x, z: eye.z } }; };

function show(n, secs = 0) { note = { ...n, until: secs ? clock() + secs : 1e9 }; stale = true; }
const hello = () => show(world.script.length ? { title: location.hash.length > 1 ? 'Your set, as you left it' : 'A set the crew built', lines: [`${world.script.length} ${world.script.length === 1 ? 'direction' : 'directions'}, played back.`], hint: 'Hold the middle button: say what’s next' } : { title: 'Your set', lines: ['Swipe to look around. Then hold the middle button and say what should be here.'], hint: 'Try “more reeds along the creek”' }, 12);

/** Cut: a blink of black and you're somewhere else. Gliding there would turn a stomach, lying still. */
function jump(to) { cut = { t: 0, to, done: false }; }
function walk(f) { if (f.sky) return show({ title: 'Too far', lines: ['Look at the ground, or the water.'] }, 2.5); const x = f.x, z = Math.max(-88, Math.min(42, f.z)); if (edge(x, z) > 38) return show({ title: 'Too far', lines: ['The set ends around there.'] }, 2.5); jump(() => { eye = { x, z }; lift = 0; }); }

function direct(all, where) {
  if (crew?.asking) return question(); // whatever was said, it isn't a yes
  if (asks(all)) { const it = world.ask(where); if (it) return show(it, 9); } const split = crew?.ready ? share(all, [...world.shelf.values()]) : { mine: all, crew: '' }, words = split.mine; if (split.crew) order(split.crew, all, where); if (!words) return;
  const { did, moves, lost } = world.say(words, where, clock()); moved = true; remember();
  for (const m of moves) { if (m.do === 'crane') jump(() => { lift = m.to * 8.5; toPitch = pitch = m.to ? -.34 : -.13; }); else walk({ ...where, sky: false }); }
  show({ title: did.join(' ') || (moves.length ? 'Cut.' : 'One for the crew'), lines: [`“${words}”`], hint: split.crew ? `The crew’s on it: “${split.crew}”` : lost.length ? (did.length || moves.length ? `For the crew: “${lost.join(', ')}”` : 'I can’t do that one from in here. It’s written down.') : '' }, lost.length ? 5 : 3.2);
}
/** Hand something to the crew, with the spot. The ring stays on the ground there while they work. */
async function order(part, all, where) {
  const job = { words: part, at: where, said: '' }; world.crew.push(job); site = where; show({ title: 'The crew’s on it', lines: [`“${part}”`] }, 4);
  try { const { said } = await crew.ask(`Said on the set: “${all}”${part === all ? '' : `\nThe set did the rest itself. Yours: “${part}”`}\nPointing at x ${where.x.toFixed(1)}, z ${where.z.toFixed(1)}, standing at x ${where.eye.x.toFixed(1)}, z ${where.eye.z.toFixed(1)}.`); job.said = said; if (said) show({ title: crew.name, lines: [said.length > 220 ? `${said.slice(0, 220).replace(/\s+\S*$/, '')}…` : said] }, 4 + said.length / 14); }
  catch (e) { job.said = e.message; show({ title: 'The crew stopped', lines: [e.message] }, 6); } if (!crew.busy) site = null;
}
const crewKey = ask.get('crew'); if (crewKey) {
  $('crew-note').textContent = 'Calling the crew…'; crew = new Crew(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/crew?key=${encodeURIComponent(crewKey)}`, hands({ world, clock, at: () => site ?? at(), view: () => ({ eye, yaw, pitch }), see: () => picture(), after: remember, who: () => crew.name }), RULES);
  crew.join().then(() => { $('crew-note').textContent = `${crew.name} is here, and can build.`; }, e => { $('crew-note').textContent = e.message; });
  crew.addEventListener('lost', () => { site = null; $('crew-note').textContent = 'The crew dropped out. Reload to call them back.'; show({ title: 'The crew dropped out', lines: ['What they built is still here.'] }, 5); });
  crew.addEventListener('asks', question); crew.addEventListener('answered', () => { if (note?.asks) note = null; });
}
function question() { show({ asks: true, title: `${crew.name} asks`, lines: [crew.asking.what.slice(0, 200)], hint: 'Hold the pad: yes. Bottom button: no.' }); }
function remember() { try { history.replaceState(null, '', location.pathname + location.search + (world.script.length ? pack(world.save()) : '')); } catch { /* too long for this browser's address bar: it's still in the notes */ } }

function tick(now, dt) {
  const t = clock(), k = r => 1 - Math.exp(-dt * r); yaw += (toYaw - yaw) * k(14); pitch += (toPitch - pitch) * k(14); light = ease(light, LIGHTS[world.air.light], k(1.1)); for (const a of ['mist', 'wind', 'rain', 'water']) air[a] += (world.air[a] - air[a]) * k(a === 'water' ? .8 : 1.1);
  if (cut) { cut.t += dt; if (cut.t > .2 && !cut.done) { cut.done = true; cut.to(); yaw = toYaw; } fade = cut.done ? Math.min(1, (cut.t - .2) / .35) : 1 - cut.t / .2; if (cut.t > .55) { cut = null; fade = 1; } }
  let hold = 0; if (press && !used) { hold = Math.min(1, (now - press) / HOLD); if (hold === 1) { used = true; hold = 0; moved = true; if (crew?.asking) crew.answer(true); else walk(facing()); } }
  const pointing = said?.live || hold > 0 && !crew?.asking, f = facing(), wait = !pointing && site; mark += ((pointing && !f.sky ? 1 : wait ? .45 + .25 * Math.sin(t * 2.4) : 0) - mark) * k(9); if (wait) spot = [site.x, Math.max(height(site.x, site.z), air.water), site.z]; else if (pointing || mark < .02) spot = [f.x, Math.max(height(f.x, f.z), air.water), f.z];
  if (said?.live) { note = { title: said.open ? 'Listening' : 'One moment…', lines: [said.words || '…'], until: 1e9 }; }
  if (crew?.asking && !said?.live && !note?.asks) question(); if (note && note.until < t) note = null; if (stale && note) { stale = false; sign(card, note); stage.setSign(card); } solid = Math.max(0, Math.min(1, solid + (note ? dt * 7 : -dt * 3)));
  if (t - swept > 3) { swept = t; world.sweep(t); } for (const n of world.fresh) if (world.shelf.has(n)) { stage.shelve(world.shelf.get(n)); world.dirty.add(n); } world.fresh.clear(); for (const kind of world.dirty) stage.load(kind, world.things[kind]); world.dirty.clear();
  stage.draw(drawn = { eye: [eye.x, stand(), eye.z], yaw, pitch, mono: r.mode === 'screen', t, light, air, mark: [...spot, mark], hold, fade, dot: pointing ? .9 : .38, card: [-.60, solid], fine, coarse: .72 * r.scale / fine, mid: r.middle() });
}

const act = {
  click(on) { press = on ? performance.now() : null; used = false; },
  app(on) { if (!on) { if (said?.live) aim = at(); return r.talk.end(); } if (!can || r.talk.busy) return; press = null; said = { live: true, open: false, words: '' }; stale = true; r.talk.begin(); },
  home(on) { if (!on || r.talk.busy) return; if (crew?.asking) return crew.answer(false); world.undo(clock()) ? show({ title: 'Taken back.', lines: [world.script.length ? 'Press again for the one before.' : 'That was the first one.'] }, 2.5) : show({ title: 'Nothing to take back.', lines: ['This is the set as it came.'] }, 2.5); remember(); },
  swipe(dx, dy) { if (press) return; if (note && !said?.live && !moved) note.until = Math.min(note.until, clock() + 4); moved = true; toYaw -= dx * 1.5; toPitch = Math.max(-1.1, Math.min(1.0, toPitch + dy * 1.0)); },
  slip() { press = null; }, lift() {}, step(n) { toYaw += n * .16; },
};
const r = rig({
  act, tick, keys: { Enter: 'click', ' ': 'click', t: 'app', Backspace: 'home', ArrowLeft: () => act.step(-1), ArrowRight: () => act.step(1), ArrowUp: () => act.swipe(0, .1), ArrowDown: () => act.swipe(0, -.1) },
  start(canvas) { stage ??= new Stage(canvas); hello(); },
  report() {
    const spot = a => `at ${a.x.toFixed(1)}, ${a.z.toFixed(1)}`;
    return [...(world.script.length ? ['What I directed', ...world.script.map((l, i) => l.bring ? `${i + 1}. ${l.bring.by || 'Someone'} brought ${l.added.length === 1 ? `the ${l.bring.name}` : `${l.added.length} ${l.bring.plural}`}: ${l.bring.what}` : `${i + 1}. ${l.words} (${spot(l.at)})`), ''] : []), ...(world.crew.length ? ['For the crew', ...world.crew.map(c => `- ${c.words} (${spot(c.at)})${c.said ? `\n  They said: ${c.said}` : ''}`), ''] : []), ...(world.script.length ? ['The set', location.href, ''] : [])];
  },
});
r.talk.addEventListener('open', () => { if (said) said.open = true; stale = true; });
r.talk.addEventListener('words', e => { if (said) Object.assign(said, { open: true, words: e.detail }); stale = true; });
r.talk.addEventListener('done', ({ detail: { words, wrong } }) => { const where = aim || at(); said = aim = null; if (words) direct(words, where); else show({ title: 'I didn’t catch that', lines: [`Hold the middle button until you’ve finished. (${wrong || 'nothing heard'})`] }, 3.5); });
$('say').addEventListener('submit', e => { e.preventDefault(); const w = $('words').value.trim(); if (w && r.mode) direct(w, at()); $('words').value = ''; });
if (world.script.length) $('who').textContent = `This link holds a set made with ${world.script.length} ${world.script.length === 1 ? 'direction' : 'directions'}. Start, and it’s there.`;

/** What the person in the headset sees, for an agent to check its work by. Drawn and put back before the screen shows it. */
function picture() { if (!stage || !drawn) return null; const c = document.createElement('canvas'), W = 960, w = r.canvas.width, h = r.canvas.height; for (const n of world.fresh) if (world.shelf.has(n)) { stage.shelve(world.shelf.get(n)); world.dirty.add(n); } world.fresh.clear(); for (const kind of world.dirty) stage.load(kind, world.things[kind]); world.dirty.clear(); stage.draw({ ...drawn, t: clock() + 5, mono: true, card: [-.6, 0], dot: 0, hold: 0, fade: 1, mark: [0, 0, 0, 0], fine: Math.min(1, 1200 / (innerWidth * devicePixelRatio)), coarse: 1 }); c.width = W; c.height = Math.round(W * r.canvas.height / r.canvas.width); c.getContext('2d').drawImage(r.canvas, 0, 0, c.width, c.height); r.canvas.width = w; r.canvas.height = h; stage.draw(drawn); return c.toDataURL('image/jpeg', .8).split(',')[1]; }

function still(s, more = {}) { stage.draw({ ...drawn, fine: s, coarse: .72, ...more }); return r.canvas.toDataURL('image/png'); } // one full-size frame, for pictures and tests
if (ask.has('test')) window.inside = { still, world, picture, get crew() { return crew; }, direct: w => direct(w, at()), look(y, p) { toYaw = yaw = y; toPitch = pitch = p; }, stand(x, z) { eye = { x, z }; }, settle() { light = clone(LIGHTS[world.air.light]); air = { ...world.air }; note = null; solid = 0; }, get state() { return { mode: r.mode, eye, lift, yaw, pitch, note, live: Object.fromEntries(Object.entries(world.things).map(([k, l]) => [k, l.filter(t => t.death > 1e8).length])), air: world.air, crew: world.crew.length, script: world.script.length }; } };
