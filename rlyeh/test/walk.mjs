// A visitor who does the whole walk: same steps, same walls, same turns as anyone. Run from the repo root:
//   node rlyeh/test/walk.mjs            (needs Playwright's Chromium)
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { createRequire } from 'node:module';
const need = (n) => { for (const at of [import.meta.url, '/opt/']) try { return createRequire(at)(n); } catch { /* try the next */ } throw new Error(n + ' is not installed'); };
const { chromium } = need('playwright'), root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), T = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2' };
const srv = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; const f = path.join(root, p); if (!f.startsWith(root) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': T[path.extname(f)] ?? 'application/octet-stream' }); fs.createReadStream(f).pipe(r); });
await new Promise((ok) => srv.listen(0, ok)); const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), p = await b.newPage({ viewport: { width: 320, height: 200 } }), bad = [];
p.on('pageerror', (e) => bad.push(String(e))); p.on('response', (r) => { if (r.status() >= 400) bad.push(r.status() + ' ' + r.url()); }); p.on('console', (m) => { if (m.type() === 'error') bad.push(m.text()); });
await p.addInitScript(() => { window.requestAnimationFrame = () => 0; }); await p.goto(`http://localhost:${srv.address().port}/?q=4`); await p.waitForFunction(() => window.__rl, null, { polling: 100, timeout: 15000 }).catch(async () => { console.log('the page never started:\n' + bad.join('\n')); await b.close(); process.exit(1); });
const out = await p.evaluate(() => {
  const R = window.__rl, { fr, st } = R, log = [], DT = 1 / 30; let time = 0; st.manual = true; R.begin(); const g = () => [fr.p[0], fr.p[2], fr.p[3]], got = () => R.stops.filter((s) => s.got).map((s) => s.id);
  const run = (secs, f) => { for (let i = 0; i < secs / DT; i++) { if (f?.()) return true; R.step(DT); time += DT; if (i % 5 === 0) R.draw(); } R.draw(); return false; };
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const walk = (to, name) => { // look toward it, then walk. Only the part of the way that lies in this slice counts
    let ok = run(40, () => { const d = to.map((v, i) => v - g()[i]), a = dot(d, fr.a), q = d.map((v, i) => v - a * fr.a[i]), l = Math.hypot(...q); if (l < 0.5) return true; const ang = Math.atan2(dot(q, fr.r), dot(q, fr.f)); fr.yaw(Math.max(-0.12, Math.min(0.12, ang))); st.auto = Math.abs(ang) < 0.5 ? [0, 1] : [0, 0]; return false; }); st.auto = null; if (!ok) log.push(`stuck on the way to ${name ?? to}: at ${g().map((v) => v.toFixed(1))}`); run(0.4); return ok; };
  const face = (dir) => { run(3, () => { const ang = Math.atan2(dot(dir, fr.r), dot(dir, fr.f)); if (Math.abs(ang) < 0.01) return true; fr.yaw(Math.max(-0.1, Math.min(0.1, ang))); return false; }); }, turn = () => { R.quarter(0); run(2.4); };
  const mark = (id) => log.push(`${got().includes(id) ? 'stamped ' : 'not yet '} ${id} at ${time.toFixed(0)}s`);
  const early = (id) => { if (got().includes(id)) log.push('stamped too soon: ' + id); };
  run(1); early('corner'); turn(); mark('corner'); turn(); walk([0, 23.6, 0]); run(1); turn(); // round the causeway, by the way nobody ever built on
  walk([0, 23.6, -4.2]); walk([0, 32.5, -4.2]); mark('causeway'); walk([0, 42, 0]); walk([0, 42, 14]); face([0, 1, 0]); run(1); early('stones'); turn(); run(1); mark('stones');
  walk([1.6, 44, 14]); walk([1.6, 56, 14]); walk([0, 70, 14]); walk([0, 95.6, 14]); R.act(); run(4.5); mark('shop'); R.setPlan(true); run(3); const lit = R.stat().glow; R.setPlan(false); run(3);
  walk([0, 98, 14]); walk([41.6, 98, 14]); face([0, 1, 0]); run(0.5); turn(); mark('ring'); turn(); walk([56, 98, 14]); walk([56, 118, 14]); face([0, 1, 0]); run(1); turn(); mark('angle');
  walk([56, 112, 14]); walk([56, 112, 28]); face([0, 1, 0]); walk([56, 140, 28]); turn(); walk([63, 140, 28]); face([0, 1, 0]); walk([63, 143.4, 28]); turn(); walk([63, 143.6, 35]); face([0, 1, 0]); run(1); turn(); run(1); mark('nursery');
  turn(); walk([63, 143.4, 28]); walk([63, 140, 28]); turn(); walk([56, 140, 28]); face([0, 1, 0]); turn(); walk([56, 140, 56]); face([0, 1, 0]); turn(); walk([56, 172, 56]); face([0, 1, 0]); run(1); early('sleeper'); turn(); run(3); mark('sleeper');
  turn(); walk([56, 177, 56]); face([0, 1, 0]); run(1); early('round'); const from = g(); R.into(0); run(2.4); for (let i = 0; i < 15; i++) { fr.yaw(Math.PI / 30); run(DT); } st.auto = [0, 1]; /* that's you up ahead */ const lap = run(12, () => Math.abs(st.gone[0]) >= 14); st.auto = null; run(0.5); mark('round'); if (!lap || g().some((v, i) => Math.abs(v - from[i]) > 0.3)) log.push('stuck: a lap of the fifth went somewhere else ' + g()); R.into(0); run(2.4); if (fr.wrapped || Math.abs(fr.u[0]) > 0.8) log.push('stuck round the fifth');
  return { log, got: got(), lit, eggs: R.eggs.size, time, tally: document.querySelector('#tally').textContent };
});
console.log(out.log.join('\n')); console.log(`lamps answering: ${out.lit}, eggs: ${out.eggs}, leaflet ${out.tally}, walked in ${out.time.toFixed(0)}s of town time`); if (bad.length) console.log('page errors:\n' + bad.join('\n'));
await b.close(); srv.close(); const pass = out.got.length === 9 && out.lit === 231 && out.eggs >= 20 && !bad.length && !out.log.some((l) => /stuck|soon|not yet/.test(l)); console.log(pass ? 'PASS' : 'FAIL'); process.exit(pass ? 0 : 1);
