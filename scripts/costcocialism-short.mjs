// Renders /costcocialism/short/ to a 1080x1920 MP4 for TikTok, Reels and Shorts.
// Usage: node scripts/costcocialism-short.mjs out.mp4   (needs playwright, ffmpeg, and python3 with numpy)
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const page = pathToFileURL(join(here, '../costcocialism/short/index.html')).href + '?still';
const out = resolve(process.argv[2] ?? 'costcocialism.mp4');
const dir = mkdtempSync(join(tmpdir(), 'costcocialism-'));
const { chromium } = createRequire(import.meta.url)('playwright');

const WORKERS = 4;
const browser = await chromium.launch();
await Promise.all(Array.from({ length: WORKERS }, async (_, w) => {
  const tab = await browser.newPage({ viewport: { width: 1080, height: 1920 } });
  await tab.goto(page);
  await tab.evaluate(() => window.ready);
  await tab.addStyleTag({ content: '.full{display:none}' });
  const total = await tab.evaluate(() => window.TOTAL);
  for (let f = w; f < total; f += WORKERS) {
    await tab.evaluate((n) => window.seek(n), f);
    await tab.screenshot({ path: join(dir, `${String(f).padStart(4, '0')}.jpg`), type: 'jpeg', quality: 94 });
  }
}));
await browser.close();

execFileSync('python3', [join(here, 'costcocialism-score.py'), join(dir, 'score.wav')], { stdio: 'inherit' });
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', '30', '-i', join(dir, '%04d.jpg'), '-i', join(dir, 'score.wav'),
  '-af', 'loudnorm=I=-14:TP=-1.5:LRA=11', '-ar', '48000', '-c:v', 'libx264', '-preset', 'medium', '-crf', '19', '-pix_fmt', 'yuv420p',
  '-c:a', 'aac', '-b:a', '192k', '-shortest', '-movflags', '+faststart', out], { stdio: 'inherit' });
console.log(out);
