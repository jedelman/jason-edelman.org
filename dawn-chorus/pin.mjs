// Pin the rules that grow kept lands to a git commit (js/engine.js, ATPROTO.md "The pin").
//   node pin.mjs --check          are the engine files the ones that were pinned? Needs no git. The site build runs it.
//   node pin.mjs [--base <ref>]   after committing a change to the engine files: pin them to that commit, and keep the
//                                 engine that is live at <ref> (default origin/main) whole in engines/<commit>/.
// An engine that was pinned but never went live is not kept, since no land can name it.
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
// Everything a replay runs or reads. geo/places.js only names places, so it is not among them.
export const isEngine = (f) => /^(replay|state|sim|data|hex|biomes|groups|dawnlight|nestpred|atlas)\.js$/.test(f) || (/^geo\/[^/]+\.js$/.test(f) && f !== 'geo/places.js');
const listDir = (d) => [...readdirSync(d), ...(existsSync(join(d, 'geo')) ? readdirSync(join(d, 'geo')).map((f) => 'geo/' + f) : [])].filter(isEngine).sort();
export function hashOf(dir) {
  const h = createHash('sha256');
  for (const f of listDir(dir)) h.update(f + '\0').update(readFileSync(join(dir, f))).update('\0');
  return h.digest('hex');
}
const git = (...a) => execFileSync('git', a, { cwd: HERE, maxBuffer: 1 << 28 });
const field = (src, name) => (src.match(new RegExp(`export const ${name} = '([^']*)'`)) || [])[1];
const listOf = (src) => ((src.match(/export const PAST = \[([^\]]*)\]/) || [])[1] || '').match(/[0-9a-f]{40}/g) || [];

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const FILE = join(HERE, 'js/engine.js'), src = readFileSync(FILE, 'utf8'), hash = hashOf(join(HERE, 'js'));
  if (process.argv.includes('--check')) {
    const bad = [];
    if (field(src, 'HASH') !== hash) bad.push('the engine files in js/ are not the ones pinned: commit them, then run node pin.mjs');
    for (const c of listOf(src)) if (!existsSync(join(HERE, 'engines', c, 'replay.js'))) bad.push(`engines/${c}/ is missing`);
    if (bad.length) { console.error('Dawn Chorus: ' + bad.join('; ')); process.exit(1); }
    console.log(`Dawn Chorus: engine ${field(src, 'ENGINE').slice(0, 7)}, ${listOf(src).length} earlier kept`);
  } else if (field(src, 'HASH') === hash) console.log('The engine files have not changed since they were pinned.');
  else {
    if (git('status', '--porcelain', '--', 'js').toString().split('\n').some((l) => l && isEngine(l.slice(3).replace(/^.*?js\//, '')))) { console.error('Commit the engine files first: the pin is that commit.'); process.exit(1); }
    const at = process.argv.indexOf('--base'), base = at > 0 ? process.argv[at + 1] : 'origin/main';
    const head = git('rev-parse', 'HEAD').toString().trim();
    let live = ''; try { live = execFileSync('git', ['show', `${base}:./js/engine.js`], { cwd: HERE, stdio: ['ignore', 'pipe', 'ignore'] }).toString(); } catch (e) { /* nothing was pinned yet */ }
    const past = live ? [...listOf(live), field(live, 'ENGINE')] : [];
    for (const c of past) {
      const dir = join(HERE, 'engines', c);
      if (existsSync(dir)) continue;
      const files = git('ls-tree', '-r', '--name-only', c, './js').toString().split('\n').map((f) => f.replace(/^.*?js\//, '')).filter(isEngine);
      mkdirSync(join(dir, 'geo'), { recursive: true });
      for (const f of files) writeFileSync(join(dir, f), git('show', `${c}:./js/${f}`));
      if (c === field(live, 'ENGINE') && hashOf(dir) !== field(live, 'HASH')) { rmSync(dir, { recursive: true }); console.error(`${c} does not hold the files that were pinned to it.`); process.exit(1); }
      console.log(`kept ${c} (${files.length} files)`);
    }
    const first = live ? field(live, 'FIRST') : head;
    writeFileSync(FILE, src.replace(/(export const ENGINE = ')[^']*/, `$1${head}`).replace(/(export const HASH = ')[^']*/, `$1${hash}`)
      .replace(/(export const FIRST = ')[^']*/, `$1${first}`).replace(/export const PAST = \[[^\]]*\]/, `export const PAST = [${past.map((c) => `'${c}'`).join(', ')}]`));
    console.log(`pinned ${head}`);
  }
}
