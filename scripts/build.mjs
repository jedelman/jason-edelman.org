#!/usr/bin/env node
/**
 * Build script for jason-edelman.org, incremental.
 *
 *   node scripts/build.mjs           build only what changed since the last build
 *   node scripts/build.mjs --clean   wipe public/ and build everything
 *
 * The site is a set of units: the root's static files and folders, and the projects
 * (plain static files, copied whole: abolish-lawns, ghent-streets, mithlond,
 * eastside-commons, qri). Each unit gets a content
 * fingerprint. A unit whose fingerprint matches the last build's, and whose output is
 * still in public/, is left alone; a changed unit is rebuilt from scratch, so files it no
 * longer has disappear too. The state is kept in .build-cache/state.json (gitignored).
 *
 * A change to this script rebuilds everything. CI builds from a fresh
 * clone, so it always does a full build; wrangler uploads only changed assets anyway.
 * The sitemap, robots.txt, the deploy stamp and the manifest are rewritten every run.
 *
 * Monorepo since 2026-11-17: ghent-streets and mithlond (11-17), then qri and
 * abolish-lawns (11-18) were submodules; they now live here with their history, and
 * none has a build step any more. buildCmd stays available for a project that needs one.
 */

import { execFileSync, execSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cpSync, existsSync, lstatSync, mkdirSync, readFileSync, readdirSync, readlinkSync, rmSync, writeFileSync } from 'node:fs';
import { resolve, dirname, relative, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT    = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const PUBLIC  = resolve(ROOT, 'public');
const CACHE   = resolve(ROOT, '.build-cache');
const STATE   = resolve(CACHE, 'state.json');
const DOMAIN  = 'https://jason-edelman.org';
const CLEAN   = process.argv.includes('--clean');

// Static files/dirs to copy from repo root into public/
const STATIC = [
  'index.html',
  'style.css',
  'dev-journal',
  '.well-known',
  'oauth',
  'operator-field',
  'img',
  'contact.js',
  'liquid.js',
  'workshop',
  'library',
  'atlas-of-care',
  'broadsheet',
  'trailer.js',
  'video',
  'cv',
  'llms.txt',
  'scout-two',
  'folded-arms',
  'greenstone',
  'talks',
  'like-fractal',
  'like-tower', // the toy's first address: a page that forwards to like-fractal
  'urbanism', // every project about cities, and the threads between them (2026-12-15)
];

// Upcycle the Suburbs folded nine of its study pages into one, /upcycle-suburbs/what-we-measured/ (2026-12-26, at Jason's
// ask: "Site could use some trimming!"). Their folders stay in the repo, since the pipeline writes into them and the full
// text is worth keeping, but they aren't served: each old address redirects to its heading on the new page.
// Study 4's 3D rooms viewer (study-4/rooms-3d.html and its data) is still served at its own address.
const FOLDED = {
  'study-1': 'shops',
  'study-2': 'walk',
  'study-3': 'streets',
  'study-4': 'rooms',
  'city': 'city',
  'car-free-hr': 'barcelona',
  'climate': 'driving',
  'cars': 'cars',
  'public-work': 'redlined',
};
const STUDY_4_KEPT = new Set(['rooms-3d.html', 'rooms3d']);

/** The paths of the folded studies to leave out of public/, relative to upcycle-suburbs. */
function foldedPaths() {
  return Object.keys(FOLDED).flatMap(dir => dir !== 'study-4' ? [dir]
    : readdirSync(resolve(ROOT, 'upcycle-suburbs', dir))
        .filter(f => ![...STUDY_4_KEPT].some(k => f.startsWith(k))).map(f => `${dir}/${f}`));
}

// Projects, each served at /<name>/: { name, dir, buildCmd, outDir, required, ignore, exclude, after }
//   buildCmd null: plain static HTML, copied whole (outDir '.').
//   required: the build fails if the directory is missing (in-repo projects).
//   ignore: paths, relative to dir, left out of the fingerprint: build outputs and
//           files a build step writes back into its own source folder.
//   exclude: paths, relative to dir, neither fingerprinted nor copied: what lives beside the pages
//           but isn't for the site (a pipeline, its raw data, working notes).
//   after(src, dest): runs once the project is copied, writing only into dest (public/).
const PROJECTS = [
  {
    name: 'abolish-lawns',            // in-repo since 2026-11-18 (was jedelman/abolish-lawns, SvelteKit)
    dir: 'abolish-lawns',
    buildCmd: null,
    outDir: 'site',                   // only site/ is served; data/, scripts/, zines/, polemic/ aren't
    required: true,
  },
  {
    name: 'ghent-streets',            // in-repo since 2026-11-17 (was jedelman/ghent-zoning-reform)
    dir: 'ghent-streets',
    buildCmd: null,
    outDir: '.',
    required: true,
    // Kept in the repo, not on the site: the strategy notes (Jason, 12-15) and the data pipeline, whose parcel
    // tables carry owners' names (Jason, 12-28: "I'd rather not serve it"). explorer/data/ is separate and is served.
    // The working notes stay in the repo too (Jason, 12-28).
    exclude: ['strategy', 'data', 'memory', 'TASKS.md', 'CLAUDE.md', 'README.md'],
  },
  {
    name: 'mithlond',                 // in-repo since 2026-11-17 (was jedelman/mithlond)
    dir: 'mithlond',
    buildCmd: null,
    outDir: '.',
    required: true,
  },
  {
    name: 'eastside-commons',         // in-repo; the constraint solver runs in the browser
    dir: 'eastside-commons',
    buildCmd: null,
    outDir: '.',
    required: true,
  },
  {
    name: 'upcycle-suburbs',          // Upcycle the Suburbs: the studies, side by side, and unsprawled (2026-12)
    dir: 'upcycle-suburbs',
    buildCmd: null,
    outDir: '.',
    required: true,
    exclude: ['data', 'research', 'README.md', '.gitignore', ...foldedPaths()],  // the pipeline, notes and folded studies
  },
  {
    // Dawn Chorus, the bird game (2026-12-19). In the build so that a branch preview serves it over HTTPS,
    // which is the only place a phone will give it a position. Nothing on the site links to it yet, and it
    // is kept out of the sitemap below: whether and where it is listed is Jason's call.
    name: 'dawn-chorus',
    dir: 'dawn-chorus',
    buildCmd: null,
    outDir: '.',
    required: true,
    // the data pipeline, the checks and the test screenshots stay off the site
    exclude: ['data', 'test', 'README.md', 'package.json', 'pin.mjs',
      'a1-first-dawn-whole-land.png', 'a2-summer-y2-far.png', 'a3-summer-y2-near.png', 'a4-dusk-gathering-far.png',
      'a5-dusk-gathering-near.png', 'a6-ghost-chorus.png', 'a7-leaving-south.png', 'a8-winter-far.png',
      'a9-winter-guests-near.png', 'b1-the-lifting.png', 'b2-final-card.png', 'b3-lapse-year-1.png',
      'b4-lapse-middle.png', 'b5-lapse-late.png', 'b6-after-lapse.png',
    ],
    // Kept lands are replayed by the rules they name (dawn-chorus/pin.mjs): never ship rules that have changed unpinned.
    after: (src) => execFileSync(process.execPath, [join(src, 'pin.mjs'), '--check'], { stdio: 'inherit' }),
  },
  {
    // Urbanism in 4 Dimensions (2026-12-22): a walk round a town whose ground has three directions. Listed under
    // Interactive on the home page at Jason's ask, the same day.
    name: 'rlyeh',
    dir: 'rlyeh',
    buildCmd: null,
    outDir: '.',
    required: true,
    exclude: ['test', 'README.md', 'package.json'],
  },
  {
    // Headset test (2026-12-27): a phone in a Daydream View, its remote and voice. In the build so that a branch preview
    // serves it over HTTPS, which the sensors, Bluetooth and microphone need. Not linked, and out of the sitemap below.
    name: 'headset',
    dir: 'headset',
    buildCmd: null,
    outDir: '.',
    required: true,
    exclude: ['test', 'README.md', 'package.json', 'crew.mjs'],
  },
  {
    name: 'qri',                      // in-repo since 2026-11-18 (was jedelman/quantum-resonator-inference)
    dir: 'qri',
    buildCmd: null,
    outDir: '.',
    required: true,
    // /qri/system-doc.{pdf,html}: the newest system doc render (the names carry dates).
    // This was scripts/build-qri.mjs, which also wrote qri/index.html; that's a plain file now.
    after: (src, dest) => {
      const renders = readdirSync(join(src, 'renders')).sort();
      for (const ext of ['pdf', 'html']) {
        const latest = renders.filter(f => f.startsWith('QRI_System_Doc_') && f.endsWith(`.${ext}`)).pop();
        if (!latest) throw new Error(`qri: no renders/QRI_System_Doc_*.${ext}`);
        cpSync(join(src, 'renders', latest), join(dest, `system-doc.${ext}`));
        console.log(`   system-doc.${ext} ← renders/${latest}`);
      }
    },
  },
];

// ── Pre-flight: verify required sources exist before touching public/ ──────────
const OPTIONAL = new Set(PROJECTS.filter(p => !p.required).map(p => p.dir));
const missing = [...STATIC, ...PROJECTS.map(p => p.dir)].filter(f => !existsSync(resolve(ROOT, f)));
for (const f of missing) console.warn(`  ${OPTIONAL.has(f) ? '⚠️  optional' : '❌ required'} source missing: ${f}`);
if (missing.some(f => !OPTIONAL.has(f))) {
  console.error('\nPre-flight failed — aborting before public/ is touched.');
  process.exit(1);
}
console.log('✅ Pre-flight passed');

// ── Fingerprints ────────────────────────────────────────────────────────────────
const SKIP_NAMES = new Set(['.git', 'node_modules', '.wrangler']);

/** A content hash of a file or a folder (paths, sizes, bytes, link targets). */
function fingerprint(absPath, ignore = []) {
  const h = createHash('sha1');
  const ig = new Set(ignore);
  const walk = (p, rel) => {
    const st = lstatSync(p);
    if (st.isSymbolicLink()) { h.update(`L ${rel} ${readlinkSync(p)}\n`); return; }
    if (st.isDirectory()) {
      for (const name of readdirSync(p).sort()) {
        const r = rel ? `${rel}/${name}` : name;
        if (SKIP_NAMES.has(name) || ig.has(r)) continue;
        walk(join(p, name), r);
      }
      return;
    }
    h.update(`F ${rel} ${st.size}\n`);
    h.update(readFileSync(p));
  };
  walk(absPath, '');
  return h.digest('hex');
}

// A change to the build itself invalidates every unit.
const BUILD_KEY = fingerprint(resolve(ROOT, 'scripts/build.mjs'));

let state = { key: null, units: {} };
try { state = JSON.parse(readFileSync(STATE, 'utf8')); } catch { /* first run, or no cache */ }

const fresh = CLEAN || !existsSync(PUBLIC) || state.key !== BUILD_KEY;
if (fresh) {
  console.log(CLEAN ? '🧹 --clean: rebuilding everything' : '🧹 Full build (no usable previous build)');
  rmSync(PUBLIC, { recursive: true, force: true });
  mkdirSync(PUBLIC, { recursive: true });
  state = { key: BUILD_KEY, units: {} };
}

const next = { key: BUILD_KEY, units: {} };
const built = [], skipped = [];

/** Rebuild a unit unless its fingerprint and output are unchanged. */
function unit(id, fp, dest, make) {
  const prev = state.units[id];
  if (prev && prev.fp === fp && existsSync(dest)) {
    skipped.push(id);
  } else {
    rmSync(dest, { recursive: true, force: true });
    make();
    built.push(id);
  }
  next.units[id] = { fp, dest: relative(ROOT, dest) };
}

// ── Static files ──────────────────────────────────────────────────────────────
console.log('📄 Static files');
for (const item of STATIC) {
  const src = resolve(ROOT, item), dest = resolve(PUBLIC, item);
  unit(`static:${item}`, fingerprint(src), dest, () => cpSync(src, dest, { recursive: true, force: true }));
}

// ── Projects ──────────────────────────────────────────────────────────────────
for (const project of PROJECTS) {
  const projectDir = resolve(ROOT, project.dir);
  const outDir     = resolve(projectDir, project.outDir);
  const destDir    = resolve(PUBLIC, project.name);

  // Guard: skip if a submodule's directory is missing or not checked out (empty)
  let entries = [];
  try { entries = readdirSync(projectDir).filter(e => e !== '.git'); } catch { /* missing */ }
  if (entries.length === 0) {
    console.log(`\n⚠️  Skipping ${project.name} — directory empty or missing`);
    rmSync(destDir, { recursive: true, force: true });
    continue;
  }

  unit(`project:${project.name}`, fingerprint(projectDir, [...(project.ignore || []), ...(project.exclude || [])]), destDir, () => {
    if (project.buildCmd) {
      console.log(`\n🔨 Building ${project.name}`);
      execSync(project.buildCmd, { cwd: projectDir, stdio: 'inherit' });
    } else {
      console.log(`\n📋 ${project.name} (static — no build step)`);
    }
    console.log(`📦 Copying ${project.name} → public/${project.name}/`);
    cpSync(outDir, destDir, { recursive: true,
      filter: (src) => {
        const rel = src.replace(projectDir, '');
        if ((project.exclude || []).some(x => rel === `/${x}` || rel.startsWith(`/${x}/`))) return false;
        return !rel.startsWith('/.git') &&
               !rel.startsWith('/node_modules') &&
               !rel.startsWith('/.wrangler');
      }
    });
    project.after?.(projectDir, destDir);
  });
}

// Units from an earlier build that no longer exist (a project removed from the list).
for (const [id, u] of Object.entries(state.units)) {
  if (!next.units[id] && u.dest) rmSync(resolve(ROOT, u.dest), { recursive: true, force: true });
}

console.log(`\n♻️  ${built.length} unit(s) built, ${skipped.length} unchanged`);
if (built.length && built.length <= 12) console.log(`   built: ${built.join(', ')}`);

// ── Redirects ─────────────────────────────────────────────────────────────────
// Cloudflare reads public/_redirects (it isn't served itself): the first match wins, and 302 is the default, so say 301.
// Both the bare folder and everything under it are listed, because the docs don't say that `/x/*` matches `/x`.
{
  const base = '/upcycle-suburbs', page = `${base}/what-we-measured/`;
  const html = readFileSync(resolve(ROOT, 'upcycle-suburbs/what-we-measured/index.html'), 'utf8');
  const lines = ['# Written by scripts/build.mjs from FOLDED. Edit it there.'];
  for (const [dir, id] of Object.entries(FOLDED)) {
    if (!html.includes(`id="${id}"`)) throw new Error(`what-we-measured has no #${id}, where ${base}/${dir}/ redirects`);
    const from = dir === 'study-4' ? ['', '/', '/index.html', '/surfaces', '/surfaces/', '/surfaces.html'] : ['', '/', '/*'];
    for (const f of from) lines.push(`${base}/${dir}${f} ${page}#${id} 301`);
  }
  writeFileSync(resolve(PUBLIC, '_redirects'), lines.join('\n') + '\n');
  console.log(`\n↪️  _redirects: ${lines.length - 1} rules`);
}

// ── Build manifest ────────────────────────────────────────────────────────────
const builtProjects = PROJECTS.filter(p => existsSync(resolve(PUBLIC, p.name)));
let gitSha = '';
try { gitSha = execSync('git rev-parse --short HEAD', { cwd: ROOT, encoding: 'utf8' }).trim(); } catch(_) {}
const manifest = {
  built_at:    new Date().toISOString(),
  git_sha:     gitSha,
  total_files: 0,  // filled in after sitemap
  incremental: { full: fresh, built: built.length, unchanged: skipped.length },
  sources: {
    static_files: STATIC.filter(f => existsSync(resolve(PUBLIC, f))).join(', '),
    ...Object.fromEntries(builtProjects.map(p => [p.name, p.buildCmd ? 'built' : 'copied'])),
  },
};

// ── Sitemap ───────────────────────────────────────────────────────────────────
console.log('\n🗺  Generating sitemap.xml');

/** Recursively collect all .html files under a directory. */
function collectHtml(dir, files = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      // Skip asset/data dirs that contain no addressable pages
      if (['_app', 'assets', 'data', '.well-known'].includes(entry.name)) continue;
      collectHtml(full, files);
    } else if (entry.isFile() && entry.name.endsWith('.html')) {
      files.push(full);
    }
  }
  return files;
}

/**
 * Last commit date per path, from one `git log` pass (newest first).
 *
 * CI (Workers Builds) clones shallow, so `git log` ends at a boundary commit that seems
 * to add every file it holds. A path whose newest commit is a boundary commit has an
 * unknown date: it's left out of the map, and its sitemap entry gets no <lastmod>
 * (optional in the protocol, and better absent than wrong).
 */
function gitDates(cwd) {
  const map = new Map();
  try {
    const run = (cmd) => execSync(cmd, { cwd, encoding: 'utf8', maxBuffer: 512 * 1024 * 1024, stdio: ['pipe', 'pipe', 'pipe'] });
    let boundary = new Set();
    if (run('git rev-parse --is-shallow-repository').trim() === 'true') {
      try { boundary = new Set(readFileSync(resolve(cwd, run('git rev-parse --git-path shallow').trim()), 'utf8').split('\n').filter(Boolean)); } catch {}
    }
    const seen = new Set();
    let date = null, cut = false;
    for (const line of run('git log "--format=%x00%H %cI" --name-only').split('\n')) {
      if (line.startsWith('\0')) {
        const [sha, iso] = line.slice(1).split(' ');
        date = iso.slice(0, 10);
        cut = boundary.has(sha);
      } else if (line && date && !seen.has(line)) {
        seen.add(line);
        if (!cut) map.set(line, date);
      }
    }
  } catch { /* not a git checkout */ }
  return map;
}
const repoDates = gitDates(ROOT);

/**
 * The last-modified date of a public file: the last commit that touched its source.
 * A file with no source of the same path (qri's system-doc aliases) is unknown
 * (null: no <lastmod>).
 */
function lastmod(absPath) {
  const rel = relative(PUBLIC, absPath).replace(/\\/g, '/');
  const [top, ...rest] = rel.split('/');
  const project = PROJECTS.find(p => p.name === top);
  if (project) {
    const inner = join(project.outDir, rest.join('/')).replace(/\\/g, '/');
    return repoDates.get(`${project.dir}/${inner}`) || null;
  }
  return repoDates.get(rel) || null;
}

/**
 * Assign a priority based on path depth and whether it's an index.
 *   root /           → 1.0
 *   subproject root  → 0.9
 *   subproject page  → 0.7
 *   deeper pages     → 0.5
 */
function priority(urlPath) {
  const parts = urlPath.replace(/^\//, '').replace(/\/$/, '').split('/').filter(Boolean);
  if (parts.length === 0) return '1.0';              // root
  if (parts.length === 1) return '0.9';              // /subproject/
  if (parts.length === 2) return '0.7';              // /subproject/page
  return '0.5';
}

/**
 * Convert a file in public/ to a canonical URL.
 * index.html → trailing slash; other .html → strip extension.
 */
function toUrl(absPath) {
  let rel = '/' + relative(PUBLIC, absPath).replace(/\\/g, '/');
  if (rel.endsWith('/index.html')) rel = rel.slice(0, -'index.html'.length);
  else rel = rel.slice(0, -'.html'.length) + '/';
  return DOMAIN + rel;
}

// Pages to exclude from sitemap (non-content files)
function shouldExclude(urlPath) {
  const parts = urlPath.split('/').filter(Boolean);
  const last  = parts[parts.length - 1];
  // Exclude any 404 page at any depth
  if (last === '404') return true;
  // Dawn Chorus is served but not listed until Jason links it from the site
  if (parts[0] === 'dawn-chorus') return true;
  // The headset test, likewise
  if (parts[0] === 'headset') return true;
  // Exclude stub/coming-soon pages (abolish-lawns stubs all return "In preparation")
  // We identify them by being in the known stub list
  const STUBS = new Set(['science']);
  if (parts.length === 2 && STUBS.has(last)) return true;
  return false;
}

const htmlFiles = collectHtml(PUBLIC);
const entries   = [];

for (const file of htmlFiles) {
  const url  = toUrl(file);
  const path = url.replace(DOMAIN, '');
  if (shouldExclude(path)) continue;

  entries.push({
    loc:      url,
    lastmod:  lastmod(file),
    priority: priority(path),
    // Weekly for project pages, monthly for deep archive pages
    changefreq: path.split('/').filter(Boolean).length <= 2 ? 'weekly' : 'monthly',
  });
}

// Sort: root first, then by priority desc, then alpha
entries.sort((a, b) => {
  if (a.loc === DOMAIN + '/') return -1;
  if (b.loc === DOMAIN + '/') return 1;
  const pa = parseFloat(a.priority), pb = parseFloat(b.priority);
  if (pa !== pb) return pb - pa;
  return a.loc.localeCompare(b.loc);
});

const xml = [
  '<?xml version="1.0" encoding="UTF-8"?>',
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
  ...entries.map(e => [
    '  <url>',
    `    <loc>${e.loc}</loc>`,
    e.lastmod && `    <lastmod>${e.lastmod}</lastmod>`,
    `    <changefreq>${e.changefreq}</changefreq>`,
    `    <priority>${e.priority}</priority>`,
    '  </url>',
  ].filter(Boolean).join('\n')),
  '</urlset>',
].join('\n');

writeFileSync(resolve(PUBLIC, 'sitemap.xml'), xml);
console.log(`   → ${entries.length} URLs written to public/sitemap.xml`);

// ── robots.txt ────────────────────────────────────────────────────────────────
// Write a root robots.txt that points crawlers at the sitemap.
// (Individual subprojects may have their own robots.txt inside their subdirs —
//  this one lives at the root and takes precedence for the root domain.)
const robots = [
  'User-agent: *',
  'Allow: /',
  '',
  `Sitemap: ${DOMAIN}/sitemap.xml`,
].join('\n');

writeFileSync(resolve(PUBLIC, 'robots.txt'), robots);
console.log(`   → robots.txt written`);

// Write deploy timestamp — ensures wrangler always sees a changed file
// and re-establishes the full asset binding on every deploy
writeFileSync(resolve(PUBLIC, '_deploy.txt'), new Date().toISOString());
console.log(`   → _deploy.txt written`);

// Finalise manifest with file count
function countFiles(dir) {
  let n = 0;
  try {
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      n += e.isDirectory() ? countFiles(resolve(dir, e.name)) : 1;
    }
  } catch {}
  return n;
}
manifest.total_files = countFiles(PUBLIC);
writeFileSync(resolve(PUBLIC, '_build-manifest.json'), JSON.stringify(manifest, null, 2));
console.log(`   → _build-manifest.json (${manifest.total_files} files)`);

// Remember what was built, for the next incremental run.
mkdirSync(CACHE, { recursive: true });
writeFileSync(STATE, JSON.stringify(next, null, 2));

console.log('\n✅ public/ ready for deployment');
