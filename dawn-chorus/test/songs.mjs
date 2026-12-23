// node test/songs.mjs  : plays every synthesized song alone in a headless browser, tracks its
// loudest pitch, and compares the range with the range measured from the Cornell recording
// named in test/song-measurements.json. It checks pitch only. It cannot say a song sounds right.
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const meas = JSON.parse(readFileSync(new URL('./song-measurements.json', import.meta.url)));
const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
const p = await b.newPage({ viewport: { width: 1280, height: 800 } });
p.on('pageerror', (e) => console.log('pageerror:', e.message));
await p.goto('http://localhost:8765/index.html');
await p.waitForTimeout(800);
await p.getByRole('button', { name: 'Begin', exact: true }).click();
await p.waitForTimeout(300);
const got = await p.evaluate(async () => {
  const G = window.__dawnchorus; G.paused = true;
  const { SPECIES } = await import('./js/data.js');
  const { voiceLength } = await import('./js/audio.js');
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  await wait(2500);
  const out = {};
  for (const d of SPECIES) {
    G.audio.sing(d, 0, 1, { force: true });
    const hz = [], end = performance.now() + voiceLength(d.voice) * 1000 + 120;
    while (performance.now() < end) { const [f, db] = G.audio.peakHz(); if (db > -62) hz.push(f); await wait(8); }
    hz.sort((x, y) => x - y);
    out[d.id] = hz.length ? [Math.round(hz[Math.floor(hz.length * 0.05)]), Math.round(hz[Math.floor(hz.length * 0.5)]), Math.round(hz[Math.min(hz.length - 1, Math.floor(hz.length * 0.95))]), hz.length] : null;
    await wait(700);
  }
  return out;
});
await b.close();
let bad = 0, n = 0;
for (const [id, g] of Object.entries(got)) {
  const m = meas[id];
  if (!m) { console.log(`${id.padEnd(5)} no recording measured; synthesized ${g ? g[0] + '-' + g[2] : 'silent'} Hz`); continue; }
  if (m.compare === false) { console.log(`${id.padEnd(5)} not compared: ${m.why}`); continue; }
  n++;
  const [lo, hi] = m.hz;
  const ok = g && g[1] >= lo * 0.85 && g[1] <= hi * 1.15 && g[0] >= lo * 0.7 && g[2] <= hi * 1.3;
  if (!ok) bad++;
  console.log(`${id.padEnd(5)} ${ok ? 'ok  ' : 'OFF '} recording ${lo}-${hi} Hz (${m.ml}); synthesized ${g ? `${g[0]}-${g[2]}, middle ${g[1]}` : 'silent'}`);
}
console.log(bad ? `${bad} of ${n} songs sit outside their recording's pitch range` : `all ${n} measured songs sit inside their recording's pitch range`);
process.exit(bad ? 1 : 0);
