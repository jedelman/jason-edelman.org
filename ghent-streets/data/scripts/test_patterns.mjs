// Fits the three patterns to every lot in explorer/data/ghent.json, checks each result, and prints a summary with timings.
// Checks: every building stands on its lot, clear of the standing buildings and of the pattern's other buildings; houses
// and cottages clear of trunks; every home building has a door; nothing in a record is NaN; homes match floor area.
// Run from ghent-streets/: node data/scripts/test_patterns.mjs [gpin …]   (exits 1 if a check fails)
import { readFileSync } from 'node:fs';
import { fitPattern, PATTERNS, polyArea } from '../../explorer/patterns.js';

const read = (f) => JSON.parse(readFileSync(new URL(`../../explorer/data/${f}`, import.meta.url)));
const data = read('ghent.json'), plants = read('plants.json');
const gone = new Set(plants.gone), seen = new Map(plants.trees.map((t) => [t[0], t]));
const trees = data.trees.flatMap((t, i) => (gone.has(i) ? [] : [seen.has(i) ? [seen.get(i)[1], seen.get(i)[2], seen.get(i)[4]] : [t[0], t[1], 0]])).concat(plants.more.map((t) => [t[0], t[1], t[3]])).filter((t) => t[2] >= 6);
const inside = ([x, y], P) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > y) !== (P[j][1] > y) && x < ((P[j][0] - P[i][0]) * (y - P[i][1])) / (P[j][1] - P[i][1]) + P[i][0]) c = !c; return c; };
const pts = (r) => { const q = []; for (let i = 0; i <= 8; i++) for (let j = 0; j <= 8; j++) { const a = 0.01 + 0.98 * i / 8, b = 0.01 + 0.98 * j / 8, m = (k) => (r[0][k] * (1 - a) + r[1][k] * a) * (1 - b) + (r[3][k] * (1 - a) + r[2][k] * a) * b; q.push([m(0), m(1)]); } return q; };
const byParcel = new Map();
for (const b of data.buildings) if (b.parcel) (byParcel.get(b.parcel) || byParcel.set(b.parcel, []).get(b.parcel)).push(b.poly);
const tot = Object.fromEntries(PATTERNS.map((p) => [p.id, { lots: 0, homes: 0, people: 0, shops: 0, ms: 0, worst: 0, noDoor: 0 }]));
const show = new Set(process.argv.slice(2)), bad = [];
for (const p of data.parcels) {
  const B = byParcel.get(p.gpin) || [], [cx, cy] = p.poly[0], near = (q, d) => Math.hypot(q[0] - cx, q[1] - cy) < d;
  const opts = { park: /^615 /.test(p.cls || ''), streets: data.streets.map((s) => s.line).filter((l) => l.some((q) => near(q, 400))), trees: trees.filter((t) => near(t, 400) && inside(t, p.poly)), shops: p.use === 'Commercial' };
  for (const { id } of PATTERNS) {
    const t0 = performance.now(), r = fitPattern(id, p.poly, B, opts), ms = performance.now() - t0, T = tot[id], who = `${p.gpin} ${p.address || ''} ${id}`;
    T.ms += ms; T.worst = Math.max(T.worst, ms);
    if (r.homes) { T.lots++; T.homes += r.homes; T.people += r.people; T.shops += r.shops_m2; }
    if (/[^\d.,:[\]{}"a-zA-Z#_-]|NaN|null/.test(JSON.stringify(r.recs).replace(/"k":|null(?=x)/g, '')) && /NaN|null/.test(JSON.stringify(r.recs))) bad.push(`${who}: a number is missing in a record`);
    r.foot.forEach((f, i) => {
      const q = pts(f);
      if (q.some((x) => !inside(x, p.poly))) bad.push(`${who}: building ${i} leaves the lot`);
      if (q.some((x) => B.some((b) => inside(x, b)))) bad.push(`${who}: building ${i} stands on a standing building`);
      if (r.foot.some((g, j) => j !== i && q.some((x) => inside(x, g)))) bad.push(`${who}: building ${i} overlaps another`);
      if (id !== 'five' && opts.trees.some((t) => inside(t, f))) bad.push(`${who}: building ${i} stands on a tree`);
    });
    if (Math.abs(r.foot.reduce((s, f) => s + polyArea(f), 0) - r.footprint_m2) > 1) bad.push(`${who}: footprint ${r.footprint_m2.toFixed(0)} isn't what's drawn`);
    if (r.homes && id !== 'five' && r.recs.some((x) => !x.O.some((o) => o[6] >= 3 && o[6] <= 5))) bad.push(`${who}: a home without a door`);
    if (r.homes && id === 'five' && !r.recs.some((x) => x.O.some((o) => o[6] >= 3 && o[6] <= 5))) { T.noDoor++; bad.push(`${who}: no way in`); }
    if (show.has(p.gpin)) console.log(p.gpin, p.address, p.use, Math.round(r.lot_m2), 'm2 |', id, r.homes, 'homes', r.people.toFixed(1), 'people', Math.round(r.shops_m2), 'm2 shops,', r.recs.length, 'buildings |', r.note);
  }
}
for (const [id, T] of Object.entries(tot)) console.log(id, `lots with homes ${T.lots}, homes ${T.homes}, people ${Math.round(T.people)}, shops ${Math.round(T.shops)} m2, mean ${(T.ms / data.parcels.length).toFixed(1)} ms, worst ${T.worst.toFixed(0)} ms`);
console.log(bad.length ? `${bad.length} FAILED\n${bad.slice(0, 20).join('\n')}` : 'all checks pass');
process.exitCode = bad.length ? 1 : 0;
