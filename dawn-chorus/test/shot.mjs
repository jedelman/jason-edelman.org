// node test/shot.mjs <path> <out.png> [width] [height] [waitMs] [dpr]
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const [, , path, out, w = 1400, h = 900, wait = 800, dpr = 1] = process.argv;
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: +w, height: +h }, deviceScaleFactor: +dpr });
p.on('console', (m) => { if (m.type() === 'error') console.log('console.error:', m.text()); });
p.on('pageerror', (e) => console.log('pageerror:', e.message));
await p.goto('http://localhost:8765/' + path);
await p.waitForTimeout(+wait);
await p.screenshot({ path: out, fullPage: false });
await b.close();
