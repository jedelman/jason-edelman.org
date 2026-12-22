#!/usr/bin/env node
// Draws the link-preview cards (img/share/*.jpg, 1200 x 630) and the tab icons, from scripts/share.mjs and favicon.svg.
//   node scripts/share-cards.mjs            all of them
//   node scripts/share-cards.mjs home cv    just these cards
// Run it by hand after changing a card, then commit the pictures: the build only copies them. It needs Playwright with
// Chromium on the machine (not a dependency of this repo), and the network, for the site's typefaces.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SECTIONS } from './share.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const only = process.argv.slice(2);
const data = (p) => `data:image/${p.split('.').pop().replace('svg', 'svg+xml')};base64,${readFileSync(resolve(ROOT, p)).toString('base64')}`;
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');

// The homepage's light theme: its paper, ink, green, conifers and type.
const CSS = `
  * { margin: 0; box-sizing: border-box; }
  body { width: 1200px; height: 630px; overflow: hidden; position: relative; background: oklch(96.8% 0.009 140); color: oklch(19% 0.025 155);
         font-family: 'Marcellus'; font-synthesis: none; }
  body::before { content: ''; position: absolute; inset: 0; background: oklch(19% 0.025 155); opacity: 0.075;
         mask: linear-gradient(#000 0 0), url("${data('img/forest-mask.webp')}") center 30% / cover no-repeat; mask-composite: exclude; }
  .by { position: absolute; left: 72px; right: 72px; top: 56px; padding-bottom: 20px; border-bottom: 1px solid oklch(80% 0.02 145); font-size: 30px; }
  .words { position: absolute; left: 72px; top: 118px; bottom: 56px; width: 1000px; display: grid; align-content: center; gap: 22px; }
  h1 { font-weight: 400; font-size: 92px; line-height: 1.05; letter-spacing: -0.008em; text-wrap: balance; }
  p { font-family: 'Charis SIL'; font-size: 34px; line-height: 1.4; color: oklch(30% 0.02 155); text-wrap: balance; }
  .has-pic .words { width: 430px; }
  .has-pic h1 { font-size: 60px; }
  .has-pic p { font-size: 27px; }
  .pic { position: absolute; left: 540px; top: 134px; width: 720px; height: 440px; object-fit: cover; object-position: top left; border: 1px solid oklch(80% 0.02 145); border-right: 0; }
  .maps .by { display: flex; justify-content: space-between; align-items: baseline; border: 0; top: 40px; padding: 0; font-size: 44px; }
  .maps .by span { font-size: 26px; color: oklch(40% 0.02 155); }
  .map { position: absolute; top: 118px; width: 520px; }
  .map b { display: block; font-weight: 400; font-size: 30px; margin-bottom: 8px; }
  .map img { display: block; width: 100%; height: 424px; object-fit: cover; }
`;

function body(s) {
  if (s.maps) {
    const map = (n, label, left) => `<div class="map" style="left:${left}px"><b>${label}</b><img src="${data(`img/projects/hampton-roads-${n}-light-1044.webp`)}"></div>`;
    return `<body class="maps"><div class="by">${esc(s.title)}<span>Jason Edelman</span></div>${map('today', 'Today', 72)}${map('unsprawled', 'Unsprawled', 608)}</body>`;
  }
  const words = s.say ? `<h1>${esc(s.say)}</h1>` : `<h1>${esc(s.title)}</h1>${s.line ? `<p>${esc(s.line)}</p>` : ''}`;
  const [x, y, w] = s.crop || [0, 0, 0];
  const pic = !s.pic ? '' : s.crop
    ? `<div class="pic" style="background:url('${data(s.pic)}') ${-x * 720 / w}px ${-y * 720 / w}px / ${1440 * 720 / w}px auto"></div>`
    : `<img class="pic" src="${data(s.pic)}">`;
  return `<body class="${s.pic ? 'has-pic' : ''}"><div class="by">Jason Edelman</div><div class="words">${words}</div>${pic}</body>`;
}

const browser = await chromium.launch();
mkdirSync(resolve(ROOT, 'img/share'), { recursive: true });
for (const [key, s] of Object.entries(SECTIONS)) {
  const name = s.file || key;
  if (s.image || (s.file && key && SECTIONS[s.file]) || (only.length && !only.includes(name))) continue;
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
  await page.setContent(`<!DOCTYPE html><meta charset="utf-8"><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Charis+SIL&family=Marcellus&display=block"><style>${CSS}</style>${body(s)}`, { waitUntil: 'load' });
  const faces = await page.evaluate(async () => { await document.fonts.ready; return [...document.fonts].filter((f) => f.status === 'loaded').map((f) => f.family.replace(/["']/g, '')); });
  if (!faces.includes('Marcellus')) throw new Error(`${name}: Marcellus didn't load, so the card would be set in the wrong type`);
  await page.screenshot({ path: resolve(ROOT, `img/share/${name}.jpg`), type: 'jpeg', quality: 86 });
  await page.close();
  console.log(`img/share/${name}.jpg`);
}

if (!only.length || only.includes('icons')) {
  // The .ico and the touch icon can't follow the visitor's theme, so one is a green that shows on both and one sits on the paper.
  const svg = readFileSync(resolve(ROOT, 'favicon.svg'), 'utf8').replace(/<style>.*?<\/style>/, '');
  const png = async (size, fill, bg, scale) => {
    const page = await browser.newPage({ viewport: { width: size, height: size } });
    const src = `data:image/svg+xml;base64,${Buffer.from(svg.replace('<path', `<path fill="${fill}"`)).toString('base64')}`;
    await page.setContent(`<body style="margin:0;display:grid;place-items:center;height:${size}px;background:${bg}"><img src="${src}" width="${size * scale}" height="${size * scale}">`);
    const buf = await page.screenshot({ omitBackground: true });
    await page.close();
    return buf;
  };
  writeFileSync(resolve(ROOT, 'apple-touch-icon.png'), await png(180, '#23693f', '#f1f6ef', 0.74));
  // An .ico is a small directory of PNGs.
  const sizes = [16, 32, 48], pngs = [];
  for (const n of sizes) pngs.push(await png(n, '#3f8f5e', 'transparent', 1));
  const dir = Buffer.alloc(6 + 16 * sizes.length);
  dir.writeUInt16LE(1, 2); dir.writeUInt16LE(sizes.length, 4);
  let at = dir.length;
  sizes.forEach((n, i) => {
    const o = 6 + 16 * i;
    dir.writeUInt8(n, o); dir.writeUInt8(n, o + 1); dir.writeUInt16LE(1, o + 4); dir.writeUInt16LE(32, o + 6);
    dir.writeUInt32LE(pngs[i].length, o + 8); dir.writeUInt32LE(at, o + 12);
    at += pngs[i].length;
  });
  writeFileSync(resolve(ROOT, 'favicon.ico'), Buffer.concat([dir, ...pngs]));
  console.log('favicon.ico, apple-touch-icon.png');
}
await browser.close();
