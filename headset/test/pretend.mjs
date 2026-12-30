// A pretend phone, remote and voice, so the real pages can be driven in the cloud.
import { createRequire } from 'node:module'; import { createServer } from 'node:http'; import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'; import { extname, join } from 'node:path';
const { chromium } = createRequire(import.meta.url)('playwright'), root = new URL('../..', import.meta.url).pathname, types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json' };

/** door: the crew's own link, to go in by that instead. lines: what the voice says, take by take. Every other take stops at a pause, the way a real recognizer does, unless whole. */
export async function phone({ path = '/', out, lines, whole = false, size = '.12', door }) {
  if (out) mkdirSync(out, { recursive: true });
  const server = createServer((q, r) => { const p = q.url.split('?')[0]; try { const f = join(root, p.endsWith('/') ? p + 'index.html' : p); r.writeHead(200, { 'content-type': types[extname(f)] }); r.end(readFileSync(f)); } catch { r.writeHead(404); r.end(); } }).listen(0);
  const at = door ?? `http://localhost:${server.address().port}/headset${path}?test=${size}`; let bad = 0; const ok = (t, v) => { console.log(v ? 'ok  ' : 'FAIL', t); if (!v) bad++; };
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), page = await b.newPage({ viewport: { width: 1200, height: 540 }, deviceScaleFactor: 2 });
  page.on('pageerror', e => ok(`no page error: ${e.message}`, false)); page.on('console', m => { if (m.type() === 'error' && !/404/.test(m.text())) ok(`no console error: ${m.text()}`, false); });
  await page.addInitScript(({ lines, whole }) => {
    const ch = new EventTarget(); ch.startNotifications = async () => {}; window.pad = { k: 0, x: 0, y: 0 }; window.lines = lines;
    const dev = Object.assign(new EventTarget(), { gatt: { connect: async () => ({ getPrimaryService: async () => ({ getCharacteristic: async () => ch }) }) } });
    Object.defineProperty(navigator, 'bluetooth', { value: { requestDevice: async () => dev } });
    setInterval(() => { const d = new DataView(new ArrayBuffer(20)), { k, x, y } = window.pad; d.setUint8(16, x >> 3); d.setUint8(17, (x & 7) << 5 | y >> 3); d.setUint8(18, (y & 7) << 5 | k); ch.value = d; const e = new Event('characteristicvaluechanged'); ch.dispatchEvent(e); }, 16);
    window.SpeechRecognition = window.webkitSpeechRecognition = class { start() { setTimeout(() => this.onaudiostart(), 200); const n = window.takes = (window.takes || 0) + 1; this.t = window.lines[(n - 1) % window.lines.length]; setTimeout(() => this.onresult({ results: [[{ transcript: this.t }]] }), 400); if (!whole && n % 2) this.e = setTimeout(() => this.onend(), 550); } stop() { clearTimeout(this.e); setTimeout(() => this.onend(), 50); } };
    if (navigator.mediaDevices) navigator.mediaDevices.getUserMedia = async () => ({ getTracks: () => [] });
  }, { lines, whole });
  const wait = ms => page.waitForTimeout(ms), S = () => page.evaluate(() => inside.state);
  return { page, at, ok, wait, S,
    async until(f, ms = 7000) { let s; for (const t = Date.now(); Date.now() - t < ms;) { s = await S(); if (f(s)) break; await wait(120); } return s; },
    async key(k, ms, after = 700) { await page.evaluate(([k, ms]) => new Promise(r => { pad.k = k; setTimeout(() => { pad.k = 0; r(); }, ms); }), [k, ms]); await wait(after); }, // timed in the page, so a busy machine can't cut a press short
    async swipe(dx, dy = 0) { for (let i = 0; i <= 8; i++) { await page.evaluate(([x, y]) => { pad.x = x; pad.y = y; }, [128 + dx * 255 * (i / 8 - .5) | 0, 128 + dy * 255 * (i / 8 - .5) | 0]); await wait(35); } await page.evaluate(() => { pad.x = pad.y = 0; }); await wait(900); },
    async shot(n, more) { if (!out) return; const url = await page.evaluate(m => inside.still(1, m), more); writeFileSync(join(out, `${n}.png`), Buffer.from(url.split(',')[1], 'base64')); },
    async enter() { await page.click('#pair'); await page.click('#hear'); await wait(150); await page.click('#go'); await wait(1200); },
    async close() { await b.close(); server.close(); console.log(bad ? `${bad} failed` : 'all passed'); process.exit(bad ? 1 : 0); } };
}
