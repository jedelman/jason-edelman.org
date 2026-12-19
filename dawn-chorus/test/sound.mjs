// node test/sound.mjs  : begins a game with sound on in a headless browser and measures
// what actually reaches the output during a dawn chorus. It cannot say whether it sounds good.
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
const p = await b.newPage({ viewport: { width: 1280, height: 800 } });
p.on('console', (m) => { if (m.type() === 'error') console.log('console.error:', m.text()); });
p.on('pageerror', (e) => console.log('pageerror:', e.message));
await p.goto('http://localhost:8765/index.html');
await p.waitForTimeout(800);
await p.getByRole('button', { name: 'Begin', exact: true }).click();
await p.waitForTimeout(300);
console.log('audio running:', await p.evaluate(() => window.__dawnchorus.audio.on));
const sample = async (ms) => { let peak = 0, n = 0, loud = 0; const t0 = Date.now(); while (Date.now() - t0 < ms) { const v = await p.evaluate(() => window.__dawnchorus.audio.level()); peak = Math.max(peak, v); n++; if (v > 0.01) loud++; await p.waitForTimeout(40); } return { peak: +peak.toFixed(3), samples: n, audible: loud }; };
console.log('first dawn, 2 pairs:', await sample(6000));
// settle a crowd so the next dawn is a real chorus, then jump to just before it
await p.evaluate(() => { const G = window.__dawnchorus, s = G.sim; s.song = 400; for (let k = 0; k < 400 && s.pairs.length < 40; k++) { for (const o of s.offers.slice()) s.call(o.id); s.step(1); } s.events.length = 0; while (s.tod() < 0.985) s.step(0.1); });
console.log('pairs:', await p.evaluate(() => window.__dawnchorus.sim.pairs.length));
console.log('a full dawn:', await sample(8000));
// each species alone, forced
const each = await p.evaluate(async () => { const G = window.__dawnchorus; G.paused = true; const { SPECIES } = await import('./js/data.js'); const out = {}; await new Promise((r) => setTimeout(r, 2500)); for (const d of SPECIES) { G.audio.sing(d, 0, 1, { force: true }); let pk = 0; for (let k = 0; k < 28; k++) { await new Promise((r) => setTimeout(r, 50)); pk = Math.max(pk, G.audio.level()); } out[d.id] = +pk.toFixed(3); await new Promise((r) => setTimeout(r, 500)); } return out; });
console.log('each species, peak:', JSON.stringify(each));
const silent = Object.entries(each).filter(([, v]) => v < 0.005).map(([k]) => k);
console.log(silent.length ? 'SILENT: ' + silent.join(' ') : 'every species makes sound');
await b.close();
