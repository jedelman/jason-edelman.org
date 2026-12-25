// node demon-flight/test/reader.mjs [15]: the reader against recorded joints. `15` drops every other picture, like a slow camera.
import { readdirSync, readFileSync } from 'node:fs'; import { gunzipSync } from 'node:zlib'; import { Reader } from '../js/moves.js';
const is = { leanL: 'leanL', leanR: 'leanR', blockL: 'block', blockR: 'block', parryL: 'parry', parryR: 'parry', up: 'up', down: 'down', squat: 'squat', jump: 'jump', shout: 'shout', kaio: 'shout', ribs: 'shout' };
const dir = new URL('takes/', import.meta.url), skip = process.argv.includes('15') ? 2 : 1, tot = {}, stray = {}; let bad = 0; const three = (a) => a && Array.from({ length: a.length / 3 }, (_, i) => a.slice(i * 3, i * 3 + 3));
for (const f of readdirSync(dir).sort()) {
  const d = JSON.parse(gunzipSync(readFileSync(new URL(f, dir)))), R = new Reader(4 / 3), ev = []; d.out.forEach(([t, p, w], i) => { if (i % skip === 0) ev.push(...R.feed(t, three(p), three(w))); }); const used = new Set();
  for (const [n, t] of d.truth) { if (!is[n]) continue; const e = ev.find((q) => !used.has(q) && q.move === is[n] && Math.abs(q.t - t) < .6), k = tot[n] ??= { n: 0, late: [] }; k.n++; if (e) { used.add(e); k.late.push(e.t - t); } else { bad++; console.log(`  ${f}: ${n} at ${t.toFixed(1)} s not read; saw ${ev.filter((q) => Math.abs(q.t - t) < .7).map((q) => q.move).join(', ') || 'nothing'}`); } }
  for (const e of ev) if (!used.has(e)) { const near = d.truth.reduce((a, b) => (Math.abs(b[1] - e.t) < Math.abs(a[1] - e.t) ? b : a)); const k = `${e.move} during ${near[0]}`; stray[k] = (stray[k] || 0) + 1; }
}
for (const [n, k] of Object.entries(tot)) console.log(n.padEnd(7), `${k.late.length}/${k.n}`.padEnd(6), k.late.length ? `${Math.round(k.late.reduce((a, b) => a + b, 0) / k.late.length * 1000)} ms` : ''); console.log('also reported:', stray); console.log(bad ? `${bad} not read` : 'all read'); process.exit(bad > 7 ? 1 : 0); // seven known misses out of 171, most of them the armoured body
