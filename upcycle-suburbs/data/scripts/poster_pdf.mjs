// Render the wheatpaste posters to print PDFs (11 x 17 in, black only) and PNGs for sharing.
//
//   cd upcycle-suburbs && python3 data/scripts/five_pictures.py && node data/scripts/poster_pdf.mjs
//
// Reads data/poster/five-pictures.html (all five pictures on one sheet) and data/poster/single.html#1 ... #5 (one
// picture to a sheet). Writes in-five-pictures/poster-11x17.{pdf,png} and poster-1.{pdf,png} ... poster-5.{pdf,png}
// (published, linked from the page), and data/poster/five-pictures-preview.png. Needs Playwright with Chromium.
import { createRequire } from "module";
import path from "path";
import { fileURLToPath } from "url";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, "..", "..");
const POSTER = path.join(ROOT, "data", "poster");
const OUT = path.join(ROOT, "in-five-pictures");

const jobs = [["five-pictures.html", "poster-11x17"], ...[1, 2, 3, 4, 5].map(n => [`single.html#${n}`, `poster-${n}`])];
const browser = await chromium.launch();
for (const [src, name] of jobs) {
  const page = await browser.newPage({ viewport: { width: 1056, height: 1632 }, deviceScaleFactor: 1.5 });
  await page.goto("file://" + path.join(POSTER, src), { waitUntil: "networkidle" });
  await page.evaluate(() => document.fonts.ready);
  const over = await page.evaluate(() => {
    const s = document.querySelector(".sheet");
    return s.scrollHeight - s.clientHeight;
  });
  if (over > 0) console.warn(`${name} overflows its sheet by ${over}px`);
  await page.pdf({ path: path.join(OUT, `${name}.pdf`), width: "11in", height: "17in", printBackground: true, pageRanges: "1" });
  await page.screenshot({ path: path.join(OUT, `${name}.png`) });
  if (name === "poster-11x17") await page.screenshot({ path: path.join(POSTER, "five-pictures-preview.png") });
  await page.close();
  console.log(`wrote in-five-pictures/${name}.pdf and .png`);
}
await browser.close();
