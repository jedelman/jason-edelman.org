// node test/play.mjs <outDir> [width] [height] [scenario]
// Drives the real page in a browser: begins a game, plays some of it by clicking, and takes screenshots.
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const [, , outDir = '.', w = 1440, h = 900, scenario = 'spring'] = process.argv;
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: +w, height: +h }, deviceScaleFactor: 1, hasTouch: +w < 800 });
const errs = [];
p.on('console', (m) => { if (m.type() === 'error') { errs.push(m.text()); console.log('console.error:', m.text()); } });
p.on('pageerror', (e) => { errs.push(e.message); console.log('pageerror:', e.message); });
const shot = (name) => p.screenshot({ path: `${outDir}/${name}.png` });
const state = () => p.evaluate(() => { const G = window.__dawnchorus, s = G.sim; return { t: +s.t.toFixed(1), day: s.dayIdx(), song: +s.song.toFixed(1), score: s.score, pairs: s.pairs.length, offers: s.offers.map((o) => o.def.id), over: s.over, overlay: G.ui.overlay, speed: G.speed, paused: G.paused }; });
// run the game clock forward quickly (the page keeps rendering; this is the same step the loop uses)
const advance = (secs) => p.evaluate((secs) => { const G = window.__dawnchorus; let left = secs; while (left > 0 && !G.sim.over && !G.ui.overlay) { G.sim.step(0.5); left -= 0.5; if (G.sim.events.length > 4000) break; } }, secs);

await p.goto('http://localhost:8765/index.html');
await p.waitForTimeout(1200);
await shot('01-intro');
await p.getByRole('button', { name: 'Begin without sound' }).click();
await p.waitForTimeout(2500);
await shot('02-first-dawn');
console.log('after begin', await state());

if (scenario !== 'intro') {
  // wait for the first flock, pick it from the tray, and settle it by clicking a lit hex
  await p.waitForFunction(() => window.__dawnchorus.sim.offers.length > 0, null, { timeout: 30000 });
  await p.waitForTimeout(600);
  await p.locator('.offer').first().click();
  await p.waitForTimeout(500);
  await shot('03-offer-selected');
  const site = await p.evaluate(() => { const G = window.__dawnchorus, o = G.state.offer; if (!o) return null; const t = G.sim.bestSite(o.def); if (t < 0) return null; const cx = 30 * Math.sqrt(3) * ((t % 44) + 0.5 * (((t / 44) | 0) & 1)) + 30, cy = 45 * ((t / 26) | 0) + 30; return G.r.toScreen(cx, cy); });
  console.log('site', site);
  if (site) { await p.mouse.click(site[0], site[1]); await p.waitForTimeout(1500); }
  await shot('04-called');
  console.log('after call', await state());
  // use a tool: nest box on a hex next to the new pair
  await p.keyboard.press('6');
  await p.waitForTimeout(200);
  const spot = await p.evaluate(() => { const G = window.__dawnchorus, s = G.sim; for (let i = 0; i < s.terr.length; i++) if (s.toolCheck('boxS', i).ok && s.terr[i] === 3) { const cx = 30 * Math.sqrt(3) * ((i % 44) + 0.5 * (((i / 44) | 0) & 1)) + 30, cy = 45 * ((i / 26) | 0) + 30; return G.r.toScreen(cx, cy); } return null; });
  if (spot) { await p.mouse.move(spot[0], spot[1]); await p.waitForTimeout(200); await shot('05-tool-aim'); await p.mouse.click(spot[0], spot[1]); }
  await p.keyboard.press('Escape');
  await p.waitForTimeout(400);
  // select a nest
  const nest = await p.evaluate(() => { const G = window.__dawnchorus, q = G.sim.pairs[0]; G.r.nestPos(q); return G.r.toScreen(q._nx, q._ny); });
  await p.mouse.click(nest[0], nest[1]);
  await p.waitForTimeout(500);
  await shot('06-pair-selected');
  await p.keyboard.press('Escape');
  // let midday, dusk and night come at 4x
  await p.locator('#sp4').click();
  await p.waitForTimeout(3200);
  await shot('07-midday');
  await p.waitForTimeout(2600);
  await shot('08-dusk');
  await p.waitForTimeout(1300);
  await shot('09-night');
  await p.waitForFunction(() => window.__dawnchorus.sim.tod() > 0.05 && window.__dawnchorus.sim.tod() < 0.12, null, { timeout: 20000 });
  await shot('10-second-dawn');
  console.log('second dawn', await state());
}
if (scenario === 'year' || scenario === 'full') {
  // a bot plays the hand through the first year using the same calls the buttons make
  await p.locator('#sp1').click();
  const botYear = async (untilDay) => {
    for (let k = 0; k < 400; k++) {
      const done = await p.evaluate((untilDay) => {
        const G = window.__dawnchorus, s = G.sim;
        if (G.ui.overlay || s.over || s.dayIdx() >= untilDay) return true;
        for (const o of s.offers.slice()) if (s.song >= s.offerCost(o.def) + 2 && s.validSites(o.def).length) s.call(o.id);
        for (let i = 0; i < s.terr.length; i++) if (s.stake[i] && !s.pairsAt[i].length && s.song > 20 && s.toolCheck('easement', i).ok) s.act('easement', i);
        if (s.song > 14) { for (let i = 0; i < s.terr.length; i++) if (s.terr[i] === 3 && !s.boxS[i] && Math.random() < 0.01 && s.toolCheck('boxS', i).ok) { s.act('boxS', i); break; } }
        let left = 6; while (left > 0 && !s.over) { s.step(0.5); left -= 0.5; if (s.events.some((e) => e.type === 'yearEnd' || e.type === 'over')) break; }
        return false;
      }, untilDay);
      await p.waitForTimeout(60);
      if (done) break;
    }
  };
  await botYear(5); await p.waitForTimeout(700); await shot('11-summer');
  await botYear(8); await p.waitForTimeout(700); await shot('12-autumn');
  await botYear(11); await p.waitForTimeout(700); await shot('13-winter');
  await botYear(13); await p.waitForTimeout(900); await shot('14-year-card');
  console.log('year end', await state());
  if (scenario === 'full') {
    for (let y = 1; y <= 3; y++) {
      const go = p.locator('#overlay .act').first();
      if (await go.count()) await go.click();
      await p.waitForTimeout(500);
      if (y === 1) { await p.keyboard.press('g'); await p.waitForTimeout(500); await shot('15-guide'); await p.keyboard.press('Escape'); await p.waitForTimeout(300); }
      await botYear(12 * (y + 1) + 1);
      await p.waitForTimeout(900);
      await shot(`16-year-${y + 1}-end`);
      console.log('year', y + 1, await state());
    }
    // the fifth spring, in real time: close the year card and watch the last dawn cross
    const last = p.locator('#overlay .act').first();
    if (await last.count()) await last.click();
    await p.waitForTimeout(3200); await shot('17-final-dawn');
    await p.waitForFunction(() => window.__dawnchorus.sim.over, null, { timeout: 60000 }).catch(() => console.log('never over'));
    await p.waitForTimeout(1200); await shot('17b-after-final-dawn');
    await p.waitForTimeout(5000); await shot('18-final-card');
    console.log('final', await p.evaluate(() => window.__dawnchorus.sim.final));
  }
}
console.log(errs.length ? `${errs.length} errors` : 'no page errors');
await b.close();
