// Render the wheatpaste poster to a print PDF (11 x 17 in, black only) and a PNG preview.
//
//   cd upcycle-suburbs && python3 data/scripts/five_pictures.py && node data/scripts/poster_pdf.mjs
//
// Reads data/poster/five-pictures.html; writes in-five-pictures/poster-11x17.pdf (published, linked from the page)
// and data/poster/five-pictures-preview.png. Needs Playwright with Chromium.
import { createRequire } from "module";
import path from "path";
import { fileURLToPath } from "url";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, "..", "..");
const SRC = path.join(ROOT, "data", "poster", "five-pictures.html");

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1056, height: 1632 }, deviceScaleFactor: 1 });
await page.goto("file://" + SRC, { waitUntil: "networkidle" });
await page.evaluate(() => document.fonts.ready);
const over = await page.evaluate(() => {
  const s = document.querySelector(".sheet");
  return s.scrollHeight - s.clientHeight;
});
if (over > 0) console.warn(`poster overflows its sheet by ${over}px`);
await page.pdf({ path: path.join(ROOT, "in-five-pictures", "poster-11x17.pdf"), width: "11in", height: "17in",
                 printBackground: true, pageRanges: "1" });
await page.screenshot({ path: path.join(ROOT, "data", "poster", "five-pictures-preview.png") });
await browser.close();
console.log("wrote in-five-pictures/poster-11x17.pdf and data/poster/five-pictures-preview.png");
