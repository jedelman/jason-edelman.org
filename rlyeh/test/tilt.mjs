// Tilting into the plan and back, with the bell and without: nothing may jump from one frame to the next.
//   node rlyeh/test/tilt.mjs [case,case]     cases: quiet ringing back ends hand
// The measure is the average change per pixel (0 to 255). A jump is a frame that changes a lot more than the frames on both sides of it.
// (Leaving the exact plan, the slice sweeps up out of the ground in a frame or two. That's geometry, and it measures about 7, under the bar of 10.)
import { createRequire } from 'module'; import http from 'http'; import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const { chromium } = createRequire('/opt/')('playwright'), ROOT = process.env.SITE ?? path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'), TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2' };
const CASES = {
  quiet: { n: 75, at: { 3: 'plan' } },
  ringing: { n: 85, at: { 0: 'ring', 14: 'plan' } },
  back: { before: ['ring', 'plan'], wait: 65, n: 45, at: { 3: 'street' } },
  ends: { before: ['ring', 'plan'], wait: 60, bell: 21.5, n: 35, at: {} },
  hand: { drag: 34, n: 80, at: { 50: 'street' } },
};
const srv = http.createServer((q, r) => { let f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); if (f.endsWith('/')) f += 'index.html'; fs.readFile(f, (e, d) => { r.writeHead(e ? 404 : 200, { 'content-type': TYPES[path.extname(f)] ?? 'application/octet-stream' }); r.end(d); }); }).listen(0); await new Promise((ok) => srv.on('listening', ok));
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }); let bad = 0;
for (const id of process.argv[2]?.split(',') ?? Object.keys(CASES)) {
  const c = CASES[id], p = await b.newPage({ viewport: { width: 400, height: 225 } }); p.on('pageerror', (e) => { bad++; console.log(id, String(e).slice(0, 300)); });
  await p.goto(`http://localhost:${srv.address().port}/rlyeh/?q=0`); await p.waitForFunction(() => window.__rl, null, { polling: 100 });
  await p.evaluate((c) => { const R = window.__rl, v = document.querySelector('#view'), k = document.createElement('canvas'); k.width = 200; k.height = 112; const x = k.getContext('2d', { willReadFrequently: true }), act = { ring: () => R.act(), plan: () => R.setPlan(true), street: () => R.setPlan(false) }; let last = null;
    window.film = []; window.roll = (n, at = {}) => { for (let i = 0; i < n; i++) { act[at[i]]?.(); R.step(1 / 30); R.draw(); x.drawImage(v, 0, 0, 200, 112); const a = x.getImageData(0, 0, 200, 112).data; let s = 0; if (last) for (let j = 0; j < a.length; j += 4) s += Math.abs(a[j] - last[j]) + Math.abs(a[j + 1] - last[j + 1]) + Math.abs(a[j + 2] - last[j + 2]); window.film.push([s / (200 * 112 * 3), R.fr.lean, R.st.bell]); last = a; } };
    R.st.manual = true; R.begin(); R.st.intro = 0; R.go([0.2, 95.6, 14], [0, 1, 0], [0, 0, 1]); R.st.pit = 0.2; window.roll(15); for (const a of c.before ?? []) act[a](); for (let i = 0; i < (c.wait ?? 0); i++) { R.step(1 / 30); R.draw(); } if (c.bell) R.st.bell = c.bell; window.roll(2); window.film.length = 0; }, c);
  if (c.drag) { await p.keyboard.down('Shift'); await p.mouse.move(200, 210); await p.mouse.down(); for (let i = 1; i <= c.drag; i++) { await p.mouse.move(200, 210 - i * 5.4); await p.evaluate(() => window.roll(1)); } await p.mouse.up(); await p.keyboard.up('Shift'); }
  const f = await p.evaluate(({ n, at }) => { window.roll(n, at); return window.film; }, c), jumps = f.flatMap(([v, lean, bell], i) => i && f[i + 1] && v > 10 && v > 1.9 * Math.min(f[i - 1][0], f[i + 1][0]) ? [`frame ${i} changes ${v.toFixed(0)} (lean ${lean.toFixed(2)}, bell ${bell.toFixed(1)})`] : []), most = Math.max(...f.map((e) => e[0]));
  if (jumps.length) bad++; if (id !== 'ends' && Math.max(...f.map((e) => e[1])) < 1.57) { bad++; console.log(id, 'never reached the plan'); } console.log(jumps.length ? 'JUMPS' : 'ok   ', id.padEnd(8), `${f.length} frames, most ${most.toFixed(0)}`, jumps.join('; ')); await p.close();
}
await b.close(); srv.close(); console.log(bad ? `${bad} FAILED` : 'all good'); process.exit(bad ? 1 : 0);
