// Fits the three patterns to every lot in explorer/data/ghent.json and prints a summary, with timings.
// Run from ghent-streets/: node data/scripts/test_patterns.mjs
import { readFileSync } from 'node:fs';
import { fitPattern, PATTERNS } from '../../explorer/patterns.js';

const data = JSON.parse(readFileSync(new URL('../../explorer/data/ghent.json', import.meta.url)));
const byParcel = new Map();
for (const b of data.buildings) if (b.parcel) (byParcel.get(b.parcel) || byParcel.set(b.parcel, []).get(b.parcel)).push(b.poly);
const tot = Object.fromEntries(PATTERNS.map((p) => [p.id, { lots: 0, homes: 0, people: 0, ms: 0, worst: 0 }]));
const show = new Set(process.argv.slice(2));
for (const p of data.parcels) {
  const B = byParcel.get(p.gpin) || [];
  for (const { id } of PATTERNS) {
    const t0 = performance.now();
    const r = fitPattern(id, p.poly, B);
    const ms = performance.now() - t0;
    const T = tot[id];
    T.ms += ms; T.worst = Math.max(T.worst, ms);
    if (r.homes) { T.lots++; T.homes += r.homes; T.people += r.people; }
    if (show.has(p.gpin)) console.log(p.gpin, p.address, p.use, Math.round(r.lot_m2), 'm2 |', id, r.homes, 'homes', r.people.toFixed(1), 'people', r.pieces.length, 'pieces |', r.note);
  }
}
for (const [id, T] of Object.entries(tot)) console.log(id, `lots with homes ${T.lots}, homes ${T.homes}, people ${Math.round(T.people)}, mean ${(T.ms / data.parcels.length).toFixed(1)} ms, worst ${T.worst.toFixed(0)} ms`);
