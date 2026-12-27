// Drive the real page with a pretend phone, remote and voice. node headset/test/look.mjs [folder for pictures]
// There's no graphics card in the cloud, so it runs small and quick; with a folder it stops at each place for one full-size picture.
import { createRequire } from 'node:module'; import { createServer } from 'node:http'; import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'; import { extname, join } from 'node:path';
const { chromium } = createRequire(import.meta.url)('playwright');
const root = new URL('..', import.meta.url).pathname, out = process.argv[2]; if (out) mkdirSync(out, { recursive: true });
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
const server = createServer((q, r) => { const p = q.url.split('?')[0]; try { const f = join(root, p === '/' ? 'index.html' : p); r.writeHead(200, { 'content-type': types[extname(f)] }); r.end(readFileSync(f)); } catch { r.writeHead(404); r.end(); } }).listen(0);
const at = `http://localhost:${server.address().port}/?test=.12`; let bad = 0; const ok = (t, v) => { console.log(v ? 'ok  ' : 'FAIL', t); if (!v) bad++; };
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await b.newPage({ viewport: { width: 1200, height: 540 }, deviceScaleFactor: 2 });
page.on('pageerror', e => ok(`no page error: ${e.message}`, false)); page.on('console', m => { if (m.type() === 'error' && !/404/.test(m.text())) ok(`no console error: ${m.text()}`, false); });
await page.addInitScript(() => {
  // the phone, standing upright in landscape and turned by window.aim = [yaw right, pitch up] in degrees; sensors report in a z-up world
  window.aim = [40, 0];
  const mul = (a, b) => [a[3]*b[0]+a[0]*b[3]+a[1]*b[2]-a[2]*b[1], a[3]*b[1]-a[0]*b[2]+a[1]*b[3]+a[2]*b[0], a[3]*b[2]+a[0]*b[1]-a[1]*b[0]+a[2]*b[3], a[3]*b[3]-a[0]*b[0]-a[1]*b[1]-a[2]*b[2]];
  const R = Math.PI / 360;
  window.RelativeOrientationSensor = class extends EventTarget { start() { setInterval(() => { const [y, p] = window.aim; this.quaternion = mul([0, 0, Math.sin(-y*R), Math.cos(y*R)], [Math.sin((90+p)*R), 0, 0, Math.cos((90+p)*R)]); this.dispatchEvent(new Event('reading')); }, 16); } stop() {} };
  const ch = new EventTarget(); ch.startNotifications = async () => {}; window.pad = { k: 0, x: 0, y: 0 };
  const dev = Object.assign(new EventTarget(), { gatt: { connect: async () => ({ getPrimaryService: async () => ({ getCharacteristic: async () => ch }) }) } });
  Object.defineProperty(navigator, 'bluetooth', { value: { requestDevice: async () => dev } });
  setInterval(() => { const d = new DataView(new ArrayBuffer(20)), { k, x, y } = window.pad; d.setUint8(16, x >> 3); d.setUint8(17, (x & 7) << 5 | y >> 3); d.setUint8(18, (y & 7) << 5 | k); ch.value = d; const e = new Event('characteristicvaluechanged'); ch.dispatchEvent(e); }, 16);
  window.SpeechRecognition = window.webkitSpeechRecognition = class { start() { setTimeout(() => this.onaudiostart(), 200); setTimeout(() => this.onresult({ results: [[{ transcript: 'put the robin on the' }]] }), 500); } stop() { this.onresult({ results: [[{ transcript: 'put the robin on the ridge' }]] }); setTimeout(() => this.onend(), 50); } };
  navigator.mediaDevices.getUserMedia = async () => ({ getTracks: () => [] });
});
const S = () => page.evaluate(() => inside.state), wait = ms => page.waitForTimeout(ms), aim = async (y, p = 0) => { await page.evaluate(v => { window.aim = v; }, [40 + y, p]); await wait(1100); };
const done = n => page.evaluate(n => inside.houses.find(h => h.name === n).done, n), key = async (k, ms) => { await page.evaluate(k => { pad.k = k; }, k); await wait(ms); await page.evaluate(() => { pad.k = 0; }); await wait(700); };
const swipe = async (dx, dy) => { for (let i = 0; i <= 10; i++) { await page.evaluate(v => { pad.x = v[0]; pad.y = v[1]; }, [128 + dx * i / 10 | 0, 128 + dy * i / 10 | 0]); await wait(40); } await page.evaluate(() => { pad.x = pad.y = 0; }); await wait(500); };
const shot = async n => { if (!out) return; const url = await page.evaluate(() => inside.still(1)); writeFileSync(join(out, `${n}.png`), Buffer.from(url.split(',')[1], 'base64')); };

await page.goto(at);
await page.click('#pair'); await page.click('#hear'); await wait(200); ok('remote says it is connected', /Connected/.test(await page.textContent('#pair-note')));
await page.click('#go'); await wait(5500);
ok('"ahead" was set from where the phone settled', await page.evaluate(() => inside.head.settled)); let s = await S(); ok(`facing Start (${s.facing})`, s.facing === 'Start'); await shot('1-start');
await key(1, 250); ok('a quick press is not a yes', !(await done('Start'))); await key(1, 1500); ok('a held press is', await done('Start'));
await aim(32); s = await S(); ok(`turning right finds Voice (${s.facing})`, s.facing === 'Voice');
await key(4, 1500); s = await S(); ok(`it shows what it heard (${s.said?.words})`, s.said?.words === 'put the robin on the ridge'); ok('speaking sent nothing', !(await done('Voice'))); await wait(500); await shot('2-voice'); await key(1, 1500); ok('the pad sent it', await done('Voice'));
await aim(-32); s = await S(); ok(`turning left finds Reading (${s.facing})`, s.facing === 'Reading'); await wait(400); await shot('3-reading'); const was = s.scroll; await swipe(0, -90); s = await S(); ok(`the pad scrolls (${was} to ${s.scroll.toFixed(1)})`, s.scroll !== was || was === 0); await swipe(0, 90); await key(1, 1500); ok('Reading done', await done('Reading'));
await aim(-64); await key(2, 150); s = await S(); ok('the bottom button opens the lines', s.chart); await wait(500); await shot('4-lines'); await swipe(60, 0); s = await S(); ok(`the swipe bends them (${s.bow.toFixed(2)})`, s.bow > 1.02); await key(2, 150); ok('and closes them', !(await S()).chart && await done('Lines'));
await aim(62); await wait(400); await shot('5-shim'); await key(1, 1500); ok('Shim done', await done('Shim')); await aim(0); await wait(1500); await shot('6-end'); await aim(180, 0); await shot('7-behind'); await aim(20, 45); await shot('8-up');
await page.evaluate(() => document.exitFullscreen()); await wait(400); console.log(await page.inputValue('#result')); ok('results are shown', await page.isVisible('#after'));
await page.reload(); await page.click('#peek'); await wait(2500); await shot('9-screen'); await page.click('#leave'); ok('leaving works', await page.isVisible('#go'));
await b.close(); server.close(); console.log(bad ? `${bad} failed` : 'all passed'); process.exit(bad ? 1 : 0);
