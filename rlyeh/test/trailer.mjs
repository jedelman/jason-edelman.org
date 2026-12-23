// Films the trailer. The walk itself is the set: every shot is the real page, stepped one frame at a time, so the
// picture is smooth however slowly it renders, and the score is the walk's own sound, played offline.
//
//   node rlyeh/test/trailer.mjs scout <out> [shot,shot]   a few small stills from each shot
//   node rlyeh/test/trailer.mjs film  <out> [shot,shot]   every frame (about a second each at 1920x1080)
//   node rlyeh/test/trailer.mjs check <out> [shot,shot]   is the Sleeper in frame? Renders with him and without him
//   node rlyeh/test/trailer.mjs score <out>               the sound, from the cues the filmed shots left behind
//   node rlyeh/test/trailer.mjs cut   <out>               the finished film
//
// One rule: the Sleeper is never in frame. You're allowed to hear him.
import { createRequire } from 'module'; import http from 'http'; import fs from 'fs'; import path from 'path'; import { execFileSync } from 'child_process'; import { fileURLToPath } from 'url';
const { chromium } = createRequire('/opt/')('playwright');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'), [, , mode, OUT, only] = process.argv;
const FPS = 30, BEAT = 0.36; // the music box's shortest gap between notes, so cuts fall where notes do
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2' };

// ---------- the shots ----------
// beats = how long. set(R) stands everything in place; each(R, i, n) runs before frame i of n. cap = words, all of them from js/words.js.
const SHOTS = [
  { id: 'street', beats: 13, cap: ['The ground here goes three ways instead of two.', 0.35, 3.2],
    set(R) { R.go([0, -17, 0], [0, 1, 0], [0, 0, 1]); R.st.pit = 0.16; R.st.dist = 4.6; R.st.auto = [0, 1]; R.st.dir = [0, 1]; },
    each(R, i) { if (i === 90) R.st.auto = null; if (i === 98) R.quarter(1); } },
  { id: 'folk', beats: 3,
    set(R) { R.go([-0.75, -1.45, 0], [0, 1, 0], [0, 0, 1]); R.fr.yaw(0.22); R.st.pit = 0.09; R.st.dist = 3.3; R.st.dir = [0.93, -0.36]; },
    each(R, i) { R.st.look = Math.sin(i / 9) * 0.4; } },
  { id: 'arm', beats: 4,
    set(R) { R.go([0, 43.4, 14], [0, 1, 0], [0, 0, 1]); R.st.pit = 0.2; R.st.dist = 5; R.st.dir = [0, 1]; },
    each(R, i) { if (i === 4) R.quarter(1); } },
  { id: 'mail', beats: 3,
    set(R) { R.go([0.1, 74, 14], [0, 1, 0], [0, 0, 1]); R.fr.yaw(0.3); R.st.pit = 0.1; R.st.dist = 2.7; R.st.dir = [0.75, 0.5]; R.st.t = (116 - 16.1) / 1.5; },
    each() {} },
  { id: 'angle', beats: 4, tags: true, off: true, // his day off: from here he's a smudge in a gap between houses for a frame, whichever way the camera tilts
    set(R) { R.go([56, 121, 14], [0, 1, 0], [0, 0, 1]); R.st.pit = 0.3; R.st.dist = 6.2; R.st.dir = [0, 1]; },
    each(R, i) { R.st.view.k = 0; if (i === 4) R.quarter(1); } },
  { id: 'eggs', beats: 3,
    set(R) { R.go([63, 148.8, 35], [0, -1, 0], [0, 0, 1]); R.st.dist = 4.2; R.st.dir = [0, 1]; }, // facing south: he's to the north
    each(R, i) { if (i === 1) R.quarter(1); } },
  { id: 'ring', beats: 4,
    set(R) { R.go([42, 98, 14], [0, 1, 0], [0, 0, 1]); R.st.pit = 0.1; R.st.dir = [0.25, -0.97]; },
    each(R, i) { if (i === 3) R.quarter(1); } },
  { id: 'fifth', beats: 5, cap: ["Who's that?", 0.35, 1.72],
    set(R) { R.go([0, -20, 0], [0, 1, 0], [0, 0, 1]); R.into(0); for (let i = 0; i < 90; i++) R.step(1 / 30); R.fr.yaw(Math.PI / 2); R.st.pit = 0.14; R.st.dist = 4.4; R.st.auto = [0, 1]; R.st.dir = [0, 1]; },
    each() {} },
  { id: 'plan', beats: 5, cap: ['Eleven times the houses fit in the same five-block walk.', 1.2, 9],
    set(R) { R.go([0.2, 95.6, 14], [0, 1, 0], [0, 0, 1]); R.st.pit = 0.2; R.st.dir = [0.8, 0.6]; },
    each(R, i) { if (i === 3) R.act(); if (i === 14) R.setPlan(true); } },
  // cut here: when this was filmed, the town jumped as the tilt arrived. It doesn't any more (test/tilt.mjs), so this could be one shot
  { id: 'lamps', beats: 7, cap: ['Eleven times the houses fit in the same five-block walk.', -1, 2.4],
    set(R) { R.go([0.2, 95.6, 14], [0, 1, 0], [0, 0, 1]); R.st.pit = 0.2; R.act(); R.st.bell = 2.6; R.setPlan(true); },
    each(R, i) { if (i === 0) R.st.seenDist = 84; } },
  { id: 'dark', beats: 10, dim: [1.7, 3.55, 0.8],
    set(R) { R.go([56, 169.4, 56], [0, -1, 0], [0, 0, 1]); R.st.pit = -0.02; R.st.dist = 3.5; R.st.auto = [0, -0.62]; R.st.dir = [0, -1]; R.st.t = 2 * Math.PI / 0.75 * 3 - 2.2; /* he starts to breathe out as they stop, and it peaks after the cut */ },
    each(R, i) { R.st.view.k = 0; if (i === 48) R.st.auto = null; } },
  { id: 'black', beats: 6, blank: true, cap: ['Shh.', 0.5, 1.8] },
  { id: 'title', beats: 13, title: true, fadeIn: 0.6, fadeOut: 0.7,
    set(R) { R.st.on = false; }, each() {} },
];
let clock = 0; for (const s of SHOTS) { s.f0 = Math.round(clock * BEAT * FPS); clock += s.beats; s.n = Math.round(clock * BEAT * FPS) - s.f0; } const FRAMES = SHOTS.at(-1).f0 + SHOTS.at(-1).n;
const chosen = only ? SHOTS.filter((s) => only.split(',').includes(s.id)) : SHOTS;

// ---------- the set ----------
const swap = (s, a, b) => { if (s.split(a).length !== 2) throw new Error('the walk has changed: ' + a); return s.replace(a, b); };
const serve = () => new Promise((ok) => { const srv = http.createServer((q, r) => { let f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); if (f.endsWith('/')) f += 'index.html'; fs.readFile(f, (e, d) => {
  if (!e && f.endsWith('/rlyeh/js/main.js')) { d = swap(d.toString(), 'snd = makeSound()', 'snd = window.__ears'); d = swap(d, 'sleeper(pen', 'window.__without || sleeper(pen'); }
  r.writeHead(e ? 404 : 200, { 'content-type': TYPES[path.extname(f)] ?? 'application/octet-stream' }); r.end(d); }); }).listen(0, () => ok({ srv, base: `http://localhost:${srv.address().port}/rlyeh/` })); });
const CSS = `#hud,#card,#say,#keys,#ball{display:none!important}body:not(.cards) #front{display:none!important}body:not(.tagged) #tags{display:none!important}
#go,#how,#intro{display:none!important}#front{padding:0 0 8.5vh 6vw!important}.sheet{max-width:none!important}#title{font-size:7vw!important;line-height:.94!important;margin-bottom:1.6vh!important;max-width:42vw}#sub{font-size:3.15vw!important;margin:0!important;white-space:nowrap}
.tag.big{font-size:5.4vw!important}
#url{font:500 2.15vw/1.2 Grenze,serif;color:#d9f1e4;margin:2.6vh 0 0;letter-spacing:.01em}
#cap{position:fixed;left:0;right:0;bottom:15.5vh;/* clear of a player's controls */text-align:center;font:600 3.3vw/1.15 Grenze,serif;color:#fff3dc;text-shadow:0 0 .5vw rgba(3,16,24,.95),0 .15vw 1.6vw rgba(3,16,24,.95),0 0 3.5vw rgba(3,16,24,.8);opacity:0;z-index:50;padding:0 8vw;text-wrap:balance}
#cap.mid{bottom:auto;top:50%;transform:translateY(-54%);font-size:5vw}#ink{position:fixed;inset:0;background:#02090e;opacity:0;z-index:60}#ink.under{z-index:40}`;
async function open(b, base, shot, w, h) {
  const p = await b.newPage({ viewport: { width: w, height: h } }); p.on('pageerror', (e) => { console.log(shot.id, String(e).slice(0, 300)); process.exitCode = 1; });
  await p.addInitScript(() => { let s = 20261223; Math.random = () => { s = s + 0x6d2b79f5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
    window.__cues = []; window.__frame = 0; window.__ears = new Proxy({ on: true }, { get: (o, k) => (k === 'on' ? true : (...a) => { if (k !== 'start') window.__cues.push([window.__frame, k, ...a]); }) }); });
  await p.goto(base + '?q=0'); await p.waitForFunction(() => window.__rl, null, { polling: 100 }); await p.addStyleTag({ content: CSS });
  await p.evaluate(async ({ title, tags, blank, off, set }) => { const R = window.__rl; R.st.manual = true; window.__without = !!off; document.body.classList.toggle('tagged', !!tags); document.body.classList.toggle('cards', !!title);
    for (const id of ['cap', 'ink']) { const e = document.createElement('div'); e.id = id; document.body.append(e); } if (blank) { document.querySelector('#ink').className = 'under'; document.querySelector('#ink').style.opacity = 1; document.querySelector('#cap').className = 'mid'; }
    if (title) { const u = document.createElement('p'); u.id = 'url'; u.textContent = 'jason-edelman.org/rlyeh'; document.querySelector('#sub').after(u); } else { R.begin(); R.st.intro = 0; }
    await Promise.all(['600 40px Grenze', '500 40px Grenze', '700 40px "Grenze Gotisch"'].map((f) => document.fonts.load(f))); if (set) { (0, eval)('(' + set + ')')(R); const { auto, t, dir, bell } = R.st; R.st.auto = null; for (let i = 0; i < 75 && !title; i++) { R.step(1 / 30); R.st.t = t; } Object.assign(R.st, { auto, dir, bell, idle: 0 }); } window.__cues.length = 0; }, { ...shot, set: shot.set && 'function ' + shot.set.toString(), each: undefined });
  return p;
}
const roll = (p, shot, i, draw = true) => p.evaluate(({ i, n, each, cap, fadeIn, fadeOut, dim, blank, draw, FPS }) => { const R = window.__rl, t = i / FPS, ease = (a, b, v) => { const u = Math.max(0, Math.min(1, (v - a) / (b - a))); return u * u * (3 - 2 * u); }; window.__frame = i; window.__each ??= (0, eval)('(' + each + ')');
  if (!blank) { window.__each(R, i, n); R.step(1 / FPS); if (draw) R.draw(); } if (cap) { const c = document.querySelector('#cap'); c.textContent = cap[0]; c.style.opacity = Math.min(ease(cap[1], cap[1] + 0.3, t), 1 - ease(cap[2] - 0.25, cap[2], t)); }
  if (!blank) document.querySelector('#ink').style.opacity = Math.max(fadeIn ? 1 - ease(0, fadeIn, t) : 0, fadeOut ? ease(n / FPS - fadeOut, n / FPS - 0.08, t) : 0, dim ? dim[2] * ease(dim[0], dim[1], t) : 0); }, { i, n: shot.n, each: shot.each ? 'function ' + shot.each.toString() : 'function(){}', cap: shot.cap, fadeIn: shot.fadeIn, fadeOut: shot.fadeOut, dim: shot.dim, blank: shot.blank, draw, FPS });
const launch = () => chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });

if (mode === 'scout' || mode === 'film' || mode === 'check') {
  const { srv, base } = await serve(), b = await launch(), big = mode === 'film', [w, h] = big ? [1920, 1080] : [640, 360]; fs.mkdirSync(OUT, { recursive: true });
  for (const s of chosen) {
    const p = await open(b, base, s, w, h), keep = mode === 'scout' ? [0, 0.22, 0.42, 0.62, 0.82, 1].map((k) => Math.round(k * (s.n - 1))) : null; let worst = 0, when = -1, noise = 0;
    for (let i = 0; i < s.n; i++) {
      const now = big || (keep ? keep.includes(i) : i % 6 === 0 || i === s.n - 1); await roll(p, s, i); if (!now) continue; // always draw: the camera eases a little with every picture
      if (mode === 'check') { if (s.blank || s.off) continue; const q = await p.evaluate(() => { const c = document.querySelector('#view'), k = document.createElement('canvas'); k.width = 640; k.height = 360; const x = k.getContext('2d', { willReadFrequently: true }), st = window.__rl.st, d = st.seenDist, grab = (without) => { st.seenDist = d; window.__without = without; window.__rl.draw(); x.drawImage(c, 0, 0, 640, 360); return x.getImageData(0, 0, 640, 360).data; }; // drawing eases the camera, so put it back each time
        const differ = (A, B) => { let n = 0; for (let i = 0; i < A.length; i += 4) if (Math.abs(A[i] - B[i]) + Math.abs(A[i + 1] - B[i + 1]) + Math.abs(A[i + 2] - B[i + 2]) > 12) n++; return n; }, A = grab(false), A2 = grab(false), B = grab(true); window.__without = false; return [differ(A, B), differ(A, A2)]; }); if (q[0] > worst) { worst = q[0]; when = i; } noise = Math.max(noise, q[1]); }
      else await p.screenshot({ path: path.join(OUT, `${s.id}-${String(i).padStart(3, '0')}.jpg`), type: 'jpeg', quality: big ? 96 : 88 });
    }
    if (mode !== 'check') fs.writeFileSync(path.join(OUT, s.id + '.json'), JSON.stringify(await p.evaluate(() => window.__cues)));
    console.log(s.id, s.n, 'frames from', s.f0, mode === 'check' ? s.off ? '| he has the day off' : `| pixels he changes, at worst: ${worst} of 230400${worst ? ' at frame ' + when : ''} (the same picture twice: ${noise})` : ''); await p.close();
  }
  await b.close(); srv.close();
}

// ---------- the sound ----------
// The walk's own sound module, played into an offline context. Every step, turn, bell and breath is where the walk put it.
// Only the last breath is staged: the picture goes black and he gets closer than the camera ever went.
if (mode === 'score') {
  const cues = []; for (const s of SHOTS) { const f = path.join(OUT, s.id + '.json'); if (fs.existsSync(f)) for (const [i, k, ...a] of JSON.parse(fs.readFileSync(f))) cues.push([s.f0 + i, k, ...a]); }
  const dark = SHOTS.find((s) => s.id === 'dark'), black = SHOTS.find((s) => s.id === 'black'), title = SHOTS.find((s) => s.id === 'title'), last = cues.filter((c) => c[1] === 'tick' && c[0] < black.f0).at(-1);
  const heard = ['folk', 'mail'].map((id) => SHOTS.find((s) => s.id === id).f0), out = cues.filter((c) => c[0] < black.f0 && (c[1] !== 'say' || heard.includes(c[0]))); // [frame, 'tick', his clock, near, metres from his hide, round the loops]
  for (let f = black.f0; f < FRAMES; f++) { const u = (f - black.f0) / FPS, t = last[2] + (f - last[0]) / FPS, r = f < title.f0 ? Math.max(0.6, last[4] * (1 - u / 0.7)) : 0.6 + 26 * ((f - title.f0) / title.n) ** 1.2; out.push([f, 'tick', t, Math.max(0, Math.min(1, 1 - (r + 11) / 60)), r, [0, 0]]); }
  fs.writeFileSync(path.join(OUT, 'cues.json'), JSON.stringify(out));
  const { srv, base } = await serve(), b = await launch(), p = await b.newPage(); p.on('pageerror', (e) => { console.log(String(e)); process.exitCode = 1; }); p.on('console', (m) => console.log(m.text())); await p.goto(base + 'css/walk.css');
  const wav = await p.evaluate(async ({ cues, FRAMES, FPS, seed, PRE }) => {
    let s = seed; Math.random = () => { s = s + 0x6d2b79f5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
    const sr = 48000, len = Math.ceil((PRE + FRAMES / FPS) * sr), ac = new OfflineAudioContext(2, len, sr); window.AudioContext = function () { return ac; }; const { makeSound } = await import('../js/sound.js'); const S = makeSound(); S.start();
    const by = new Map(); for (const [f, k, ...a] of cues) { if (!by.has(f)) by.set(f, []); by.get(f).push([k, a]); }
    for (let f = 0; f < FRAMES; f++) { const q = by.get(f); if (q) ac.suspend(Math.ceil((PRE + f / FPS) * sr / 128) * 128 / sr).then(() => { for (const [k, a] of q) S[k](...a); ac.resume(); }); }
    const buf = await ac.startRendering(), L = buf.getChannelData(0), R = buf.getChannelData(1), from = Math.round(PRE * sr), n = len - from, d = new DataView(new ArrayBuffer(44 + n * 4)), w = (o, t) => [...t].forEach((c, i) => d.setUint8(o + i, c.charCodeAt(0)));
    w(0, 'RIFF'); d.setUint32(4, 36 + n * 4, true); w(8, 'WAVEfmt '); d.setUint32(16, 16, true); d.setUint16(20, 1, true); d.setUint16(22, 2, true); d.setUint32(24, sr, true); d.setUint32(28, sr * 4, true); d.setUint16(32, 4, true); d.setUint16(34, 16, true); w(36, 'data'); d.setUint32(40, n * 4, true);
    for (let i = 0; i < n; i++) { d.setInt16(44 + i * 4, Math.max(-1, Math.min(1, L[from + i])) * 32767, true); d.setInt16(46 + i * 4, Math.max(-1, Math.min(1, R[from + i])) * 32767, true); }
    let t = ''; const u = new Uint8Array(d.buffer); for (let i = 0; i < u.length; i += 32768) t += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(t);
  }, { cues: out, FRAMES, FPS, seed: +(process.env.SEED ?? 169), PRE: 1 }); // a second in is where the music box plays its first note. Take 169: it stops for him and comes home on the title. (Change any shot and the notes reshuffle: listen again.)
  fs.writeFileSync(path.join(OUT, 'score.wav'), Buffer.from(wav, 'base64')); await b.close(); srv.close(); console.log('score', (FRAMES / FPS).toFixed(2), 's');
}

// ---------- the cut ----------
if (mode === 'cut') {
  const gone = SHOTS.filter((s) => { for (let i = 0; i < s.n; i++) if (!fs.existsSync(path.join(OUT, `${s.id}-${String(i).padStart(3, '0')}.jpg`))) return true; }); if (gone.length) throw new Error('not filmed: ' + gone.map((s) => s.id).join(', ')); // ffmpeg would stop at the gap and say nothing
  const dir = path.join(OUT, 'reel'); fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir); let k = 0;
  for (const s of SHOTS) for (let i = 0; i < s.n; i++) fs.symlinkSync(path.resolve(OUT, `${s.id}-${String(i).padStart(3, '0')}.jpg`), path.join(dir, String(k++).padStart(5, '0') + '.jpg'));
  execFileSync('ffmpeg', ['-y', '-v', 'error', '-framerate', String(FPS), '-i', path.join(dir, '%05d.jpg'), '-i', path.join(OUT, 'score.wav'), '-af', `volume=4dB,alimiter=limit=0.84:attack=8:release=180:level=0,afade=t=out:st=${(FRAMES / FPS - 0.75).toFixed(2)}:d=0.75`, '-c:v', 'libx264', '-preset', 'slow', '-crf', '17', '-pix_fmt', 'yuv420p', '-vf', 'scale=in_range=pc:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv', '-c:a', 'aac', '-b:a', '256k', '-movflags', '+faststart', '-shortest', path.join(OUT, 'trailer.mp4')], { stdio: 'inherit' });
  console.log('cut', k, 'frames', (k / FPS).toFixed(2), 's');
}
