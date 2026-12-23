// node test/life.mjs <outDir> [width] [height]
// Plays the real page forward with a scripted hand and photographs the sights that only show
// with many birds on the land: the far view, the dusk gathering, winter guests, the last
// lifting and the time-lapse.
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const [, , outDir, w = 1440, h = 900] = process.argv;
if (!outDir) { console.error('usage: node test/life.mjs <outDir> [width] [height]  (give a folder outside the repo for the screenshots)'); process.exit(2); }
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: +w, height: +h }, deviceScaleFactor: 1, hasTouch: +w < 800 });
const errs = [];
p.on('console', (m) => { if (m.type() === 'error') { errs.push(m.text()); console.log('console.error:', m.text()); } });
p.on('pageerror', (e) => { errs.push(e.message); console.log('pageerror:', e.message); });
const shot = (name) => p.screenshot({ path: `${outDir}/${name}.png` });
const state = () => p.evaluate(() => { const G = window.__dawnchorus, s = G.sim; return { day: s.dayIdx(), tod: +s.tod().toFixed(2), song: Math.floor(s.song), pairs: s.pairs.length, young: s.pairs.reduce((a, q) => a + q.fledgedYear, 0), flock: G.r.flock.mode + ':' + G.r.flock.n, z: +G.r.view.z.toFixed(2), over: s.over }; });
// the scripted hand: the same calls the buttons make, then the clock run forward
const playTo = async (day, tod = 0) => {
  for (let k = 0; k < 3000; k++) {
    const done = await p.evaluate(([day, tod]) => {
      const G = window.__dawnchorus, s = G.sim;
      if (G.ui.overlay) { const a = document.querySelector('#overlay .act'); if (a) a.click(); return false; }
      if (s.over || s.dayIdx() > day || (s.dayIdx() === day && s.tod() >= tod)) return true;
      for (const o of s.offers.slice()) if (s.song >= s.offerCost(o.def) + 2 && s.validSites(o.def).length) s.call(o.id);
      for (let i = 0; i < s.terr.length; i++) if (s.stake[i] && !s.pairsAt[i].length && s.song > 20 && s.toolCheck('easement', i).ok) s.act('easement', i);
      if (s.song > 14) for (let i = 0; i < s.terr.length; i++) if (s.terr[i] === 3 && !s.boxS[i] && Math.random() < 0.01 && s.toolCheck('boxS', i).ok) { s.act('boxS', i); break; }
      if (s.song > 30) for (let i = 0; i < s.terr.length; i++) if (Math.random() < 0.02 && s.toolCheck('flood', i).ok && s.terr[i] !== 1) { s.act('flood', i); break; }
      let left = 3; while (left > 0 && !s.over && !(s.dayIdx() === day && s.tod() >= tod)) { s.step(0.25); left -= 0.25; if (s.events.some((e) => e.type === 'yearEnd' || e.type === 'over')) break; }
      return false;
    }, [day, tod]);
    if (done) break;
    await p.waitForTimeout(25);
  }
};

await p.goto('http://localhost:8765/index.html');
await p.waitForTimeout(1200);
await p.getByRole('button', { name: 'Begin without sound' }).click();
await p.waitForTimeout(1500);
await shot('a1-first-dawn-whole-land');
// year 2, late summer: the far view by day, then dusk
await playTo(12 + 5, 0.3); await p.waitForTimeout(900); await shot('a2-summer-y2-far'); console.log('summer y2', await state());
await p.evaluate(() => { const G = window.__dawnchorus, q = G.sim.pairs[(G.sim.pairs.length / 2) | 0]; G.r.focus(q.tile, 1.5); });
await p.waitForTimeout(1500); await shot('a3-summer-y2-near');
await p.evaluate(() => { const G = window.__dawnchorus; G.r.fit(G.ui.pad()); });
await playTo(12 + 5, 0.52);
await p.waitForTimeout(3500); await shot('a4-dusk-gathering-far'); console.log('dusk', await state());
await p.evaluate(() => { const G = window.__dawnchorus, f = G.r.flock; let x = 0, y = 0; for (let i = 0; i < f.n; i++) { x += f.x[i]; y += f.y[i]; } G.r.view.tx = x / f.n; G.r.view.ty = y / f.n; G.r.view.tz = 1.1; });
await p.waitForTimeout(2200); await shot('a5-dusk-gathering-near'); console.log('dusk near', await state());
await p.evaluate(() => { const G = window.__dawnchorus; G.r.fit(G.ui.pad()); });
// the offer preview
await playTo(12 + 12 + 1, 0.3);
await p.waitForFunction(() => window.__dawnchorus.sim.offers.length > 0 && !window.__dawnchorus.ui.overlay, null, { timeout: 40000 }).catch(() => console.log('no offer'));
await p.locator('.offer').first().click().catch(() => {});
await p.evaluate(() => { const G = window.__dawnchorus, o = G.state.offer; if (o) { const t = G.sim.bestSite(o.def); if (t >= 0) G.r.focus(t, 1.0); } });
await p.waitForTimeout(1500); await shot('a6-ghost-chorus'); await p.keyboard.press('Escape');
await p.evaluate(() => { const G = window.__dawnchorus; G.r.fit(G.ui.pad()); });
// autumn leaving, and winter guests
await playTo(24 + 8, 0.75); await p.waitForTimeout(2500); await shot('a7-leaving-south'); console.log('leaving', await state());
await playTo(24 + 10, 0.4); await p.waitForTimeout(900); await shot('a8-winter-far');
await p.evaluate(() => { const G = window.__dawnchorus, s = G.sim; let best = -1; for (let i = 0; i < s.terr.length; i++) if (s.terr[i] === 0) { best = i; if (i > s.terr.length * 0.85) break; } G.r.focus(best, 1.4); });
await p.waitForTimeout(1500); await shot('a9-winter-guests-near');
await p.evaluate(() => { const G = window.__dawnchorus; G.r.fit(G.ui.pad()); });
// to the end
await playTo(48, 0.0);
await p.waitForTimeout(1500);
for (let k = 0; k < 4; k++) { const a = p.locator('#overlay .act').first(); if (await a.count()) { await a.click(); await p.waitForTimeout(400); } }
await p.waitForFunction(() => window.__dawnchorus.sim.over, null, { timeout: 60000 }).catch(() => console.log('never over'));
await p.waitForTimeout(2200); await shot('b1-the-lifting'); console.log('over', await state());
await p.waitForTimeout(4500); await shot('b2-final-card');
console.log('final', await p.evaluate(() => window.__dawnchorus.sim.final));
await p.getByRole('button', { name: 'Watch the four years' }).click();
await p.waitForTimeout(2500); await shot('b3-lapse-year-1');
await p.waitForTimeout(12000); await shot('b4-lapse-middle');
await p.waitForTimeout(14000); await shot('b5-lapse-late');
await p.waitForFunction(() => !window.__dawnchorus.r.lapseInfo(), null, { timeout: 40000 }).catch(() => console.log('lapse never ended'));
await p.waitForTimeout(1500); await shot('b6-after-lapse');
console.log(errs.length ? `${errs.length} errors` : 'no page errors');
await b.close();
