// Puts it together: one loop, one show, one desk.
import { Stage } from './stage.js'; import { rig, Seer } from './body.js'; import { groove } from './dance.js'; import { Clock, Sound } from './beat.js'; import { Show, CAST, ORDER, KNOBS, SHOTS } from './show.js'; import { Eye } from './eye.js'; import { Midi, FIRST } from './midi.js'; import { desk, KEYS } from './desk.js';
const $ = (id) => document.getElementById(id), wall = $('wall'), Q = new URLSearchParams(location.search), now = () => performance.now() / 1000, body = document.body;
const kept = (() => { try { return JSON.parse(localStorage.getItem('chorus')) || {}; } catch { return {}; } })();
// how hard the machine works: [picture height, smoothing, dancers at most]
const LEVELS = [[1440, 4, 9], [1080, 4, 9], [900, 4, 7], [720, 4, 7], [720, 2, 5], [600, 0, 4], [480, 0, 4]]; let level = +(Q.get('q') ?? kept.level ?? 1), settled = Q.has('q') || kept.level != null;
let stage; try { stage = new Stage(wall, { samples: LEVELS[level][1] }); } catch { $('say').textContent = 'This needs WebGL 2, and this browser did not give it. Chrome, Edge, Firefox and Safari all can; a graphics driver may be switched off.'; $('dance').disabled = $('watch').disabled = true; throw new Error('no WebGL 2'); }
const clock = new Clock(128, now()), rigs = {}, show = new Show(rigs, clock), eye = new Eye($('cam')), sound = new Sound(), midi = new Midi(kept.map), seer = new Seer(); clock.lead = kept.lead ?? .04; show.auto = false;
for (const k in kept.k || {}) if (KNOBS[k]) { show.set(k, kept.k[k]); show.s[k] = show.k[k]; } for (const k of ['flip', 'hammer']) if (kept[k] != null) show[k] = kept[k]; eye.crop = kept.crop || null;
const save = () => { clearTimeout(save.t); save.t = setTimeout(() => { try { localStorage.setItem('chorus', JSON.stringify({ k: show.k, flip: show.flip, hammer: show.hammer, crop: eye.crop, map: midi.map, lead: clock.lead, rear: app.rear, cam: eye.id, level: settled ? level : undefined })); } catch { /* a private window keeps nothing */ } }, 300); };

const why = (e) => ({ NotAllowedError: 'The browser was told no. Allow it from the icon beside the address, then try again.', NotFoundError: 'None was found.', NotReadableError: 'Another program is using it.', OverconstrainedError: 'That one is gone. Pick another.' }[e?.name] || e?.message || String(e));
const app = {
  show, clock, eye, sound, midi, seer, rear: !!kept.rear, learning: false,
  act(id, v = 1, down = true) { // everything a button, a key or a pad can do
    const t = now(), [a, b] = id.split(':'); if (a === 'break') { show.held = down; return; } if (!down) return;
    if (a === 'shot' || a === 'light' || a === 'lead') { show.auto = false; show.cue({ [a]: a === 'lead' ? +b : b }); } else if (a === 'freeze') show.freeze(!show.still, t); else if (a === 'loop') { if (show.loop && show.loop.beats !== +b) show.loop = null; show.toggleLoop(+b, t); } else if (a === 'tap') clock.tap(t); else if (a === 'nudge') { clock.lead = Math.max(-.1, Math.min(.25, clock.lead + (b === '+' ? -.01 : .01))); save(); }
    else if (a === 'mirror') { show.flip = !show.flip; save(); } else if (a === 'hammer') { show.hammer = !show.hammer; save(); } else if (a === 'auto') show.auto = !show.auto; else if (a === 'black') show.black = !show.black; else if (a === 'rear') { app.rear = !app.rear; body.classList.toggle('rear', app.rear); save(); } else if (a === 'desk') app.dock(); else if (a === 'full') full();
  },
  turn(k, v) { show.set(k, v); save(); },
  dock(on = D.hidden) { if (popup) { popup.focus(); return; } D.hidden = !on; body.classList.toggle('docked', on); },
  async camera(id) { app.camSay = ''; if (id === null) { eye.close(); show.lastSeen = -9; return; } try { await eye.open(id || kept.cam).catch((e) => { if (!id && kept.cam) return eye.open(); throw e; }); app.cams = (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === 'videoinput'); await eye.load(Q.has('lite') ? 'lite' : 'full', app.loading || (() => {}), Q.has('cpu')); eye.start((p, w, t, shape) => { if (!p || Math.min(p[11].visibility, p[12].visibility) < .5) return; show.see(t, seer.read(t, w, p, shape, groove(clock.beat(t)))); }); save(); return true; } catch (e) { eye.close(); app.camSay = `The camera didn't start. ${why(e)}`; return false; } },
  crop(c) { eye.crop = c; seer.floor = null; save(); },
  async listen(kind, x) { app.earSay = ''; try { if (kind === 'line') { await sound.line(x); sound.id = sound.stream.getAudioTracks()[0].getSettings().deviceId; app.mics = (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === 'audioinput'); } else if (kind === 'file') await sound.file(x); else if (kind === 'system') await sound.system(); else if (sound.kind === 'test') sound.drop(); else await sound.test(clock.by === 'free' ? 128 : clock.bpm); if (clock.by === 'ear') clock.by = 'free'; } catch (e) { app.earSay = `No sound came through. ${why(e)}`; } },
  async openMidi() { app.midiSay = ''; try { await midi.open(); } catch (e) { app.midiSay = why(e); } },
  learn() { app.learning = !app.learning; app.picked = null; midi.learn = null; if (app.learning && !midi.access) app.openMidi(); mark(); }, pick(id, node) { app.picked = id; midi.learn = id; mark(node); },
  quality(d) { settled = true; go(level + d); save(); }, speed: () => `Drawing ${stage.h || 0} lines, ${Math.round(1 / Math.max(.004, pace))} times a second.`,
  reset() { try { localStorage.removeItem('chorus'); } catch { /* nothing kept */ } for (const k in KNOBS) show.k[k] = KNOBS[k][0]; show.flip = show.hammer = show.auto = true; show.black = false; show.loop = show.still = null; eye.crop = null; midi.map = { ...FIRST }; clock.lead = .04; settled = false; app.rear = false; body.classList.remove('rear'); },
  pop() { // the desk on your screen, the picture on theirs
    if (popup) { popup.focus(); return; } const w = open('desk.html', 'chorus-desk', 'popup,width=440,height=980'); if (!w) { app.camSay = 'The browser blocked the new window. Allow pop-ups for this page.'; return; } popup = w; let moved = false;
    const back = () => { if (popup !== w) return; popup = null; if (moved) document.body.append(D); app.dock(!moved); }, watch = setInterval(() => { // watched, not waited for: browsers disagree about which load event a new window tells you about
      if (w.closed) { clearInterval(watch); back(); return; } if (moved || w.document.readyState !== 'complete' || !w.document.body?.classList.contains('pop')) return; moved = true; D.hidden = false; w.document.body.replaceChildren(D); body.classList.remove('docked'); keys(w); w.addEventListener('pagehide', back); }, 100); addEventListener('pagehide', () => w.close());
  },
};
const D = $('desk'), panel = desk(D, app); let popup = null, marked = null; const mark = (n) => { marked?.classList.remove('learning'); marked = n || null; marked?.classList.add('learning'); };
midi.clock = (s, t) => clock.midi(s, t); midi.act = (id, v, down) => { if (id.startsWith('k:')) { const [, a, b] = KNOBS[id.slice(2)]; app.turn(id.slice(2), a + v * (b - a)); } else app.act(id, v, down); }; midi.learnt = () => { app.learning = false; app.picked = null; mark(); save(); };
eye.lost = () => { app.camSay = 'The camera went away.'; }; eye.broke = (m) => { app.camSay = `The body reader stopped: ${m}`; }; sound.lost = () => { app.earSay = 'The sound stopped coming.'; }; if (app.rear) body.classList.add('rear');

const full = () => { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen?.({ navigationUI: 'hide' }).catch(() => {}); };
function keys(w) { const id = (e) => (e.ctrlKey || e.metaKey || e.altKey || /^(SELECT|INPUT)$/.test(e.target?.tagName) && e.target.type !== 'range' && e.target.type !== 'file' ? null : KEYS[e.key.toLowerCase()]); w.addEventListener('keydown', (e) => { if (body.classList.contains('front')) return; const a = id(e); if (!a) return; if (e.key === ' ' || e.key === 'Enter') e.preventDefault(); if (!e.repeat) app.act(a, 1, true); }); w.addEventListener('keyup', (e) => { const a = id(e); if (a === 'break') app.act(a, 0, false); }); w.addEventListener('blur', () => { show.held = false; }); }
keys(window); let still; addEventListener('pointermove', () => { body.classList.remove('quiet'); clearTimeout(still); still = setTimeout(() => body.classList.add('quiet'), 2500); });

// quality finds its own level: it only ever steps down by itself, so it can't flicker between two
let pace = 1 / 60, slow = 0, since = now(); function go(n) { level = Math.max(0, Math.min(LEVELS.length - 1, n)); const [, aa, most] = LEVELS[level]; show.most = most; if (stage.samples !== aa) { stage.samples = aa; stage.w = 0; } pace = 1 / 60; slow = 0; since = now(); } show.most = LEVELS[level][2];
function fit() { const w = wall.clientWidth, h = wall.clientHeight, k = Math.min(1, LEVELS[level][0] / (h * devicePixelRatio)); stage.size(w * devicePixelRatio * k, h * devicePixelRatio * k); return w / Math.max(1, h); }
let t0 = now(), ready = false, fell = false; const calm = matchMedia('(prefers-reduced-motion: reduce)');
function tick() {
  requestAnimationFrame(tick); if (!ready || document.hidden) { t0 = now(); return; } const t = now(), dt = t - t0; t0 = t; pace += (Math.min(.2, dt) - pace) * .05; if (!settled && t - since > 2.5) { slow = pace > .0245 ? slow + dt : 0; if (slow > 1) go(level + 1); }
  if (calm.matches && body.classList.contains('front') && tick.once) return; tick.once = true;
  sound.poll(t); const heard = sound.kind ? sound.ear : null; if (heard) { const r = heard.tempo(t); if (r) clock.hear(r.bpm, r.phase + .02 * r.bpm / 60, t); }
  const shape = fit(), f = show.frame(t, shape, heard); if (body.classList.contains('front')) { f.shift = shape > 1.1 ? [-.36, 0] : [0, -.42]; const p = Math.floor(f.beat / 16); if (p !== tick.p) { if (tick.p != null) show.cue({ lead: (show.lead + 1) % ORDER.length }); tick.p = p; } } stage.draw(f); if (!D.hidden) panel.draw(t); app.frame = f;
}
wall.addEventListener('webglcontextlost', (e) => { e.preventDefault(); ready = false; }); wall.addEventListener('webglcontextrestored', () => location.reload());

const begin = async (cam) => { const say = $('say'); $('dance').disabled = $('watch').disabled = true; if (cam) { say.textContent = 'Asking for the camera.'; app.loading = (x) => { say.textContent = `Learning to read a body: ${Math.round(x * 100)}%. This is kept, so it only happens once.`; }; const ok = await app.camera(); if (!ok) { say.textContent = app.camSay; $('dance').disabled = $('watch').disabled = false; return; } } $('front').hidden = true; show.auto = true; show.cue({ lead: 0 }); body.className = 'show' + (app.rear ? ' rear' : ''); app.dock(true); navigator.wakeLock?.request('screen').catch(() => {}); document.addEventListener('visibilitychange', () => { if (!document.hidden) navigator.wakeLock?.request('screen').catch(() => {}); }); if (!cam && !Q.has('silent')) app.listen('test'); if (midi.map && navigator.permissions) navigator.permissions.query({ name: 'midi' }).then((p) => { if (p.state === 'granted') app.openMidi(); }).catch(() => {}); };
$('dance').onclick = () => begin(true); $('watch').onclick = () => begin(false);
Object.assign(window, { chorus: app }); // for the console, and the tests
// the lead first, so there's somebody on stage as soon as possible
try { for (const n of ORDER) { rigs[n] = rig(await stage.load(n, new URL(`../cast/${n}.bin.gz`, import.meta.url))); if (!ready) { ready = true; t0 = since = now(); requestAnimationFrame(tick); } } } catch (e) { $('say').textContent = `A dancer didn't arrive (${e.message}). Reload to try again.`; }
