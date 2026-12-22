// Two newcomers learn the controls, one with a mouse and one with their thumbs, through real input events. Each prompt has to turn up
// when it's useful, go away once it's been done, and not come back. Run from the repo root:  node rlyeh/test/hands.mjs
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { createRequire } from 'node:module';
const need = (n) => { for (const at of [import.meta.url, '/opt/']) try { return createRequire(at)(n); } catch { /* try the next */ } throw new Error(n + ' is not installed'); };
const { chromium } = need('playwright'), root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), T = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2' };
const { HANDS, UI, STOPS } = await import('../js/words.js');
const srv = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; const f = path.join(root, p); if (!f.startsWith(root) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': T[path.extname(f)] ?? 'application/octet-stream' }); fs.createReadStream(f).pipe(r); });
await new Promise((ok) => srv.listen(0, ok)); const URL0 = `http://localhost:${srv.address().port}/?q=4`, b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
let bad = 0; const only = process.argv[2]; // 'mouse' or 'touch' runs just that one

async function newcomer(kind) {
  const touch = kind === 'touch', w = touch ? 320 : 400, h = touch ? 560 : 260, c = await b.newContext({ viewport: { width: w, height: h }, hasTouch: touch, isMobile: touch }), p = await c.newPage();
  const ok = (name, pass, note = '') => { console.log(`${pass ? 'ok   ' : 'FAIL '}${kind}: ${name}${note ? '  ' + note : ''}`); if (!pass) bad++; }; const errs = []; p.on('pageerror', (e) => errs.push(String(e)));
  await p.addInitScript(() => { window.requestAnimationFrame = () => 0; });
  const open = async () => { await p.goto(URL0); await p.waitForFunction(() => window.__rl, null, { polling: 100, timeout: 15000 }); await p.evaluate(() => { __rl.st.manual = true; __rl.begin(); }); };
  const pass = (secs) => p.evaluate((s) => { for (let i = 0; i < s * 30; i++) __rl.step(1 / 30), i % 15 || __rl.draw(); __rl.draw(); }, secs);
  const card = () => p.evaluate(() => (document.querySelector('#card').hidden ? '' : document.querySelector('#card p').textContent)), bubble = () => p.evaluate(() => (document.querySelector('#say').hidden ? '' : document.querySelector('#say p').textContent));
  const plain = (t) => t.replace(/\{\w+\}.*/, '').slice(0, 26), says = async (t) => (await card()).includes(plain(typeof t === 'string' ? t : t[touch ? 'touch' : 'keys'])), known = () => p.evaluate(() => Object.keys(JSON.parse(localStorage.getItem('rlyeh-on-foot') || '{}').hands ?? {}).sort().join());
  const waitFor = async (t, secs) => { for (let i = 0; i < secs; i++) { if (await says(t)) return i + 1; await pass(1); } return (await says(t)) ? secs : 0; };
  const cdp = touch ? await c.newCDPSession(p) : null, T = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y, id]) => ({ x, y, id })) });
  const lookRound = async () => { if (touch) { await T('touchStart', [[150, 150, 1]]); for (let i = 1; i < 8; i++) await T('touchMove', [[150 + i * 12, 150, 1]]); for (let i = 7; i >= 0; i--) await T('touchMove', [[150 + i * 12, 150, 1]]); await T('touchEnd', []); } else { await p.mouse.move(200, 120); await p.mouse.down(); await p.mouse.move(300, 120, { steps: 6 }); await p.mouse.move(200, 120, { steps: 6 }); await p.mouse.up(); } };
  const walkOn = async (secs) => { if (touch) { const [x, y] = await p.evaluate(() => { const r = document.querySelector('#stick').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }); await T('touchStart', [[x, y, 1]]); await T('touchMove', [[x, y - 45, 1]]); await pass(secs); await T('touchEnd', []); } else { await p.keyboard.down('w'); await pass(secs); await p.keyboard.up('w'); } };
  const byHand = async (dx, dy, let_go = true) => { if (touch) { await T('touchStart', [[60, 200, 1]]); await T('touchStart', [[60, 200, 1], [140, 220, 2]]); for (let i = 1; i <= 8; i++) await T('touchMove', [[60, 200, 1], [140 + dx * i / 8, 220 + dy * i / 8, 2]]); if (let_go) await T('touchEnd', []); } else { await p.keyboard.down('Shift'); await p.mouse.move(120, 190); await p.mouse.down(); await p.mouse.move(120 + dx, 190 + dy, { steps: 8 }); if (let_go) { await p.mouse.up(); await p.keyboard.up('Shift'); } } };

  await open(); await pass(1.6);
  ok('first thing you see is how to walk and look', await says(HANDS.walk)); ok('and the neighbour lets you find your feet first', (await bubble()) === '');
  await lookRound(); await walkOn(0.8); await pass(0.5); ok('walk and look round, and it goes', !(await says(HANDS.walk))); ok('now the neighbour speaks', (await bubble()).startsWith(STOPS[0].ask.slice(0, 20)), await bubble());
  if (touch) await p.tap('#turn'); else await p.keyboard.press('e'); await pass(3); ok('turn, and the corner is explained', (await card()).startsWith(STOPS[0].tell.slice(0, 20)));
  const t1 = await waitFor(HANDS.hand, 30); ok('then turning by hand is offered', t1 > 0, `after ${t1}s`);
  const a0 = await p.evaluate(() => [...__rl.fr.a]); await byHand(touch ? 120 : 160, 0); await pass(0.4); const swung = await p.evaluate((a) => Math.acos(Math.min(1, Math.abs(__rl.fr.a.reduce((s, v, i) => s + v * a[i], 0)))) * 180 / Math.PI, a0);
  ok('a sideways pull by hand turns your slice', swung > 30, `${swung.toFixed(0)}°`); ok('and says what that was', await says(HANDS.hand.after));
  const t2 = await waitFor(HANDS.lean, 60); ok('later, tipping is offered', t2 > 0, `after ${t2}s`);
  await byHand(0, touch ? -90 : -115, false); await pass(0.1); const lean = await p.evaluate(() => __rl.fr.lean); ok('an upward pull tips the slice', lean > 0.5 && lean < 0.95, lean.toFixed(2)); ok('and says what that was', await says(HANDS.lean.after));
  if (touch) await T('touchEnd', []); else { await p.mouse.up(); await p.keyboard.up('Shift'); } await pass(2); ok('let go early and it falls back', (await p.evaluate(() => __rl.fr.lean)) < 0.02);
  await p.evaluate(() => { for (const s of __rl.stops.slice(0, 2)) s.got = true; __rl.go([0, 30, 0], [0, 1, 0], [0, 0, 1]); }); const t3 = await waitFor(HANDS.pin, 40); ok('when the next stop is off your slice, the pin is explained', t3 > 0, `after ${t3}s`);
  if (touch) await p.tap('#turn'); else await p.keyboard.press('e'); await pass(3); ok('turn, and that goes too', !(await says(HANDS.pin))); ok('all four are remembered', (await known()) === 'hand,lean,pin,walk', await known());
  await open(); let again = ''; for (let i = 0; i < 40; i++) { await pass(1); for (const k of ['walk', 'hand', 'pin', 'lean']) if (await says(HANDS[k])) again = k; } ok('come back, and nobody tells you twice', !again, again);
  if (touch) await p.tap('#open'); else await p.keyboard.press('l'); const list = await p.evaluate(() => document.querySelector('#hands')?.textContent ?? ''); ok('the leaflet lists every control', UI.hands[touch ? 'touch' : 'keys'].every(([k, v]) => list.includes(k) && list.includes(v)));
  if (touch) { await p.tap('#shut'); await pass(3); const mid = (q) => p.evaluate((e) => { const r = document.querySelector(e).getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }, q), k = await mid('#stick'), t = await mid('#turn'), on = [k[0], k[1] - 40, 1]; await T('touchStart', [[...k, 1]]); await T('touchMove', [on]); await T('touchStart', [on, [...t, 2]]); await T('touchEnd', [on]); ok('Turn answers while the other thumb is still walking', await p.evaluate(() => __rl.st.turnLeft !== 0)); await T('touchEnd', []); }
  ok('no errors', !errs.length, errs.join(' ')); await c.close();

  if (!touch) { // somebody who finds it by accident, before anyone mentions it
    const c2 = await b.newContext({ viewport: { width: w, height: h } }), p2 = await c2.newPage(); await p2.addInitScript(() => { window.requestAnimationFrame = () => 0; }); await p2.goto(URL0); await p2.waitForFunction(() => window.__rl, null, { polling: 100 }); const go = (s) => p2.evaluate((q) => { __rl.st.manual = true; if (!__rl.st.on) __rl.begin(); for (let i = 0; i < q * 30; i++) __rl.step(1 / 30), i % 15 || __rl.draw(); __rl.draw(); }, s);
    await go(2); await p2.keyboard.down('Shift'); await p2.mouse.move(150, 200); await p2.mouse.down(); await p2.mouse.move(330, 200, { steps: 8 }); await p2.mouse.up(); await p2.keyboard.up('Shift'); let told = false, asked = false; for (let i = 0; i < 40; i++) { await go(1); const t = await p2.evaluate(() => (document.querySelector('#card').hidden ? '' : document.querySelector('#card p').textContent)); told ||= t.includes(plain(HANDS.hand.after)); asked ||= t.includes(plain(HANDS.hand.keys)); }
    ok('find it by accident and you still hear what it was', told); ok('and are never asked to do what you have done', !asked); await c2.close();
  }
}
await Promise.all(['mouse', 'touch'].filter((k) => !only || k === only).map(newcomer)); await b.close(); srv.close(); console.log(bad ? `${bad} FAILED` : 'all good'); process.exit(bad ? 1 : 0);
