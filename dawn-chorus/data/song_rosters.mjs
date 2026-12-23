// Every square's birds, as the game builds a place there: the lists song_buckets.py groups the song files by.
//   node data/song_rosters.mjs <out.json>      (from dawn-chorus/; writes [[lat, lon, [sci, ...]], ...])
import fs from 'fs';
const { rosterFor } = await import('../js/atlas.js');
const { BANDS } = await import('../js/geo/bands.js');
const out = [];
for (const b of BANDS) {
  const cells = (await import(`../js/geo/cells${b}.js`)).default;
  for (const k of Object.keys(cells)) {
    const [y, x] = k.split(',').map(Number);
    const r = await rosterFor(y + 0.5, x + 0.5);
    if (!r || !r.cell) continue;
    const s = new Set();
    for (const part of ['species', 'parasites', 'winter', 'passing', 'invaders']) for (const d of r[part] || []) if (d.sci) s.add(d.sci);
    out.push([y, x, [...s]]);
  }
}
fs.writeFileSync(process.argv[2], JSON.stringify(out));
console.log(out.length, 'squares');
