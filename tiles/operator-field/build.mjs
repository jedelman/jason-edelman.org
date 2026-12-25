// Builds the Operator Field Mini (a Web Tile, https://webtil.es) from the live page, so there is one synth to maintain.
//   node tiles/operator-field/build.mjs [outDir]     default: .build-cache/tiles/operator-field
// A tile is sealed: no network, no camera, nothing saved after it closes. So this takes operator-field/index.html and
// swaps what can't work there. Every swap must match exactly once, or the build fails and names it.
import { readFileSync, writeFileSync, mkdirSync, rmSync, copyFileSync, readdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import presets from './presets.mjs';

const HERE = dirname(fileURLToPath(import.meta.url)), ROOT = resolve(HERE, '../..');
const OUT = resolve(process.argv[2] || join(ROOT, '.build-cache/tiles/operator-field'));
let html = readFileSync(join(ROOT, 'operator-field/index.html'), 'utf8');

function swap(what, from, to) {
  const n = html.split(from).length - 1;
  if (n !== 1) throw new Error(`${what}: expected one match in operator-field/index.html, found ${n}`);
  html = html.replace(from, () => to);
}
function cut(what, start, end, to) { // from start up to (not including) end
  const a = html.indexOf(start), b = html.indexOf(end, a + 1);
  if (a < 0 || b < 0) throw new Error(`${what}: section not found in operator-field/index.html`);
  html = html.slice(0, a) + to + html.slice(b);
}

// Fonts ride in the tile.
cut('web fonts', '<link rel="preconnect"', '<style>', '');
swap('font faces', '<style>\n', `<style>
@font-face { font-family: "Epilogue"; font-weight: 100 900; font-display: swap; src: url("/fonts/epilogue.woff2") format("woff2"); }
@font-face { font-family: "IBM Plex Mono"; font-weight: 400; font-display: swap; src: url("/fonts/plex-mono-400.woff2") format("woff2"); }
@font-face { font-family: "IBM Plex Mono"; font-weight: 500; font-display: swap; src: url("/fonts/plex-mono-500.woff2") format("woff2"); }
`);

// In a feed the first thing anyone does is press it, so the pad gets more of the height.
swap('row heights', 'grid-template-rows: auto auto minmax(0, 1fr) auto minmax(0, 0.55fr) auto minmax(0, 0.38fr);',
  'grid-template-rows: auto auto minmax(0, 1fr) auto minmax(0, 0.45fr) auto minmax(0, 0.62fr);');

// Links out are requests the app may show or refuse; this one goes to the version that keeps your patches.
swap('home link', '<a class="home" href="/">home</a>', '<a class="home" href="https://jason-edelman.org/operator-field/">site</a>');

// No camera in a tile, and hand tracking loads from a CDN.
cut('Hands button', '\n    <button id="btnHands"', '</div>', '');
swap('camera video', '  <video id="cam" playsinline muted></video>\n', '');
cut('hand tracking', '// ---------- hands', '// ---------- export', 'const handsOn = false, handMarks = [], handConn = []; // no camera in a tile\n\n');

// The presets, then the page's own opening patch.
swap('opening bank', 'const fresh = { slot: 0, patches: { 0: example() } };',
  `const fresh = { slot: 0, patches: Object.assign({}, [...${JSON.stringify(presets)}, { name: 'bell', ...example() }]) };`);
swap('names in the strip', 'ctx.fillText(String(i % PAGE + 1), x + cw / 2, h / 2 + 6);',
  `const nm = on && B.patches[i].name;
      if (nm && cw >= nm.length * 6 + 4) { ctx.font = '500 10px "IBM Plex Mono", monospace'; ctx.fillText(nm, x + cw / 2, h / 2 + 6); }
      else ctx.fillText(String(i % PAGE + 1), x + cw / 2, h / 2 + 6);`);

// The two halves of a wobble sit almost on top of each other: the higher one's label goes beside it, so both can be read.
swap('labels of a close pair', 'const ly = y + R + 13 > h - FM.b ? y - R - 6 : y + R + 13;',
  `const paired = S.ops.some((q, j) => j !== i && q.amp < op.amp && Math.hypot(fx(q.freq) - x, fy(q.amp) - y) < 2 * R);
    const lx = paired ? x + R + 36 : x, ly = paired ? y - 2 : y + R + 13 > h - FM.b ? y - R - 6 : y + R + 13;`);
swap('label position', ".replace(/^0/, '')}`, x, ly);", ".replace(/^0/, '')}`, lx, ly);");

// Many phones report one fixed pressure, which would play everything quietly. Pressure counts once it has varied.
swap('pressure', 'if (pr != null) pressSeen.add(pr.toFixed(2));',
  `if (pr != null) pressSeen.add(pr.toFixed(2));
  if (pressSeen.size < 2) return ctlAt(p, null);`);
cut('pressure notice', "  if (pressSeen.size === 1 && [...voices.keys()]", '\n}\npad.cv.addEventListener', '');

// Browsers only allow sound once a touch has ended, so a stranger's first press would be silent. If the sound was still
// asleep, let go plays the note instead, for two beats at 140 bpm.
swap('first touch', 'vo.v.release(); voices.delete(e.pointerId); drawPad(pad); };',
  `voices.delete(e.pointerId); drawPad(pad);
  if (actx.state === 'running' || e.type === 'pointercancel') vo.v.release();
  else actx.resume().then(() => setTimeout(vo.v.release, 857)); };`);

const loads = html.match(/(?:src|href)="https?:[^"]*"|url\(["']?https?:[^)]*\)|import\(|fetch\(/g) || [];
const extra = loads.filter(l => l !== 'href="https://jason-edelman.org/operator-field/"');
if (extra.length) throw new Error('the tile would reach the network: ' + extra.join(', '));

rmSync(OUT, { recursive: true, force: true });
mkdirSync(join(OUT, 'fonts'), { recursive: true });
writeFileSync(join(OUT, 'index.html'), html);
for (const f of ['manifest.json', 'icon.png', 'banner.png']) copyFileSync(join(HERE, f), join(OUT, f));
for (const f of readdirSync(join(HERE, 'fonts'))) copyFileSync(join(HERE, 'fonts', f), join(OUT, 'fonts', f));
console.log(`Operator Field tile: ${OUT}`);
