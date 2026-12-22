// Signing in with a Bluesky account, and keeping the land in the keeper's own atproto repository (ATPROTO.md, stage 2).
// The OAuth client is the one the library already serves (/library/vendor/), loaded only when it is needed. Every
// write goes through the session's own fetch to the keeper's PDS; nothing passes through this site. Reads of other
// lands are plain public XRPC calls.
import { WORLD, tickAt } from './land.js';
import { engineId } from './engine.js';

export const COL = { land: 'org.jason-edelman.dawnchorus.land', migrant: 'org.jason-edelman.dawnchorus.migrant', gift: 'org.jason-edelman.dawnchorus.gift' };
// granular scope: this game can touch its own three collections in the keeper's repository, nothing else
export const SCOPE = ['atproto', ...Object.values(COL).map((c) => `repo:${c}`)].join(' ');
const HANDLE_RESOLVER = 'https://bsky.social';
const CONSTELLATION = 'https://constellation.microcosm.blue';
const PLC = 'https://plc.directory';
const APPVIEW = 'https://public.api.bsky.app';

// Sign-in works only where the client metadata and the OAuth client are served: the site itself, or the whole
// repository served on a loopback address in development (so that /library/vendor/ is there too).
export const canSignIn = () => location.pathname.startsWith('/dawn-chorus/') && (location.protocol === 'https:' ? location.hostname === 'jason-edelman.org' : ['127.0.0.1', '[::1]', 'localhost'].includes(location.hostname));

let client = null, session = null, onChange = () => {};
export const me = () => (session ? session.did : null);
// for test/land.mjs: a stand-in session that answers like a PDS
export const useSessionForTest = (s) => { session = s; };

export async function init(changed) {
  onChange = changed || onChange;
  if (!canSignIn()) return null;
  const { BrowserOAuthClient } = await import('/library/vendor/oauth-client-browser.js');
  let clientId = new URL('../client-metadata.json', import.meta.url).href;
  if (location.protocol === 'http:') {
    // development: atproto's loopback client needs no hosted metadata
    const host = location.hostname === 'localhost' ? '127.0.0.1' : location.hostname;
    const redirect = `http://${host}:${location.port}${location.pathname}`;
    clientId = `http://localhost?redirect_uri=${encodeURIComponent(redirect)}&scope=${encodeURIComponent(SCOPE)}`;
  }
  client = await BrowserOAuthClient.load({
    clientId, handleResolver: HANDLE_RESOLVER,
    onSessionDeleted: (sub) => { if (session && session.did === sub) { session = null; onChange(null); } },
  });
  const r = await client.init();
  if (r && r.session) { session = r.session; onChange(session.did); }
  return session ? session.did : null;
}

// Redirects away to the keeper's own server; comes back to this page signed in.
export async function signIn(handle) {
  const h = String(handle || '').trim().replace(/^@/, '');
  if (!h) throw new Error('Type your handle, like alice.bsky.social.');
  if (!client) throw new Error('Sign-in is not available on this copy of the game.');
  await client.signIn(h);
}
export async function signOut() {
  const s = session; session = null; onChange(null);
  try { if (s) await s.signOut(); } catch (e) { /* already gone */ }
}

async function xrpc(method, nsid, { params, body } = {}) {
  if (!session) throw new Error('Not signed in.');
  const q = params ? '?' + new URLSearchParams(params) : '';
  const res = await session.fetchHandler(`/xrpc/${nsid}${q}`, body ? { method, headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) } : { method });
  const j = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(j.message || j.error || `HTTP ${res.status}`), { status: res.status, error: j.error });
  return j;
}

// The land kept in the keeper's repository, or null.
export async function readLand() {
  try {
    const r = await xrpc('GET', 'com.atproto.repo.getRecord', { params: { repo: session.did, collection: COL.land, rkey: 'self' } });
    return fromRecord(r.value);
  } catch (e) {
    if (e.status === 400 && /RecordNotFound|Could not locate/i.test(e.error + ' ' + e.message)) return null;
    throw e;
  }
}
export async function writeLand(land, summary) {
  const record = { $type: COL.land, world: WORLD, cell: land.cell, seed: land.seed, firstDay: land.firstDay, engine: engineId(land.engine),
    ...(land.pins && land.pins.length ? { pins: land.pins.map((p) => ({ t: p.t, commit: p.commit })) } : {}),
    actions: land.actions.map((a) => ({ t: a.t, kind: a.kind, ...(a.what != null ? { what: String(a.what) } : {}), ...(a.tile != null ? { tile: a.tile } : {}) })),
    ...(summary ? { summary } : {}), createdAt: land.createdAt, updatedAt: new Date().toISOString() };
  return xrpc('POST', 'com.atproto.repo.putRecord', { body: { repo: session.did, collection: COL.land, rkey: 'self', record } });
}
export function fromRecord(v) {
  if (!v || v.world !== WORLD || !v.cell || !Number.isInteger(v.seed) || !/^\d{4}-\d\d-\d\d$/.test(v.firstDay || '')) return null;
  const land = { world: v.world, cell: { lat4: v.cell.lat4 | 0, lon4: v.cell.lon4 | 0 }, seed: v.seed >>> 0, firstDay: v.firstDay, engine: engineId(v.engine),
    pins: (Array.isArray(v.pins) ? v.pins : []).filter((p) => p && Number.isInteger(p.t) && p.t >= 0 && /^[0-9a-f]{40}$/.test(p.commit)).map((p) => ({ t: p.t, commit: p.commit })).sort((x, y) => x.t - y.t),
    actions: (Array.isArray(v.actions) ? v.actions : []).filter((a) => a && Number.isInteger(a.t) && a.t >= 0 && (a.kind === 'call' || a.kind === 'tool')).map((a) => ({ t: a.t, kind: a.kind, what: String(a.what ?? ''), tile: a.tile | 0 })),
    summary: v.summary || null, createdAt: v.createdAt || new Date().toISOString(), updatedAt: v.updatedAt || v.createdAt };
  land.seen = tickAt(land, Date.parse(land.updatedAt) || 0); // its keeper had it open when it was written
  return land;
}

// Two copies of the same land (same square, seed and first day) keep every act either has written; acts are only
// ever added, and an act that no longer fits when replayed simply does nothing.
export const handleOf = async (did) => (await getJson(`${APPVIEW}/xrpc/app.bsky.actor.getProfile?actor=${encodeURIComponent(did)}`)).handle;
export const sameLand = (a, b) => !!(a && b && a.seed === b.seed && a.firstDay === b.firstDay && a.cell.lat4 === b.cell.lat4 && a.cell.lon4 === b.cell.lon4);
export function merge(a, b) {
  const key = (x) => `${x.t}|${x.kind}|${x.what}|${x.tile}`, seen = new Set(), actions = [];
  for (const x of [...a.actions, ...b.actions]) { const k = key(x); if (!seen.has(k)) { seen.add(k); actions.push(x); } }
  actions.sort((x, y) => x.t - y.t);
  // a version of the game that took the land up in two browsers did so when the first of them opened it
  const pins = [];
  for (const p of [...(a.pins || []), ...(b.pins || [])].sort((x, y) => x.t - y.t)) if (!pins.some((q) => q.commit === p.commit)) pins.push(p);
  return { ...a, actions, pins, seen: Math.max(a.seen || 0, b.seen || 0), updatedAt: [a.updatedAt, b.updatedAt].filter(Boolean).sort().pop() };
}

// does copy a hold anything copy b does not?
export const ahead = (a, b) => a.actions.length > b.actions.length || JSON.stringify(a.pins || []) !== JSON.stringify(b.pins || []);

// What the world view shows of a land, as of its current day.
export function summaryOf(sim, book) {
  const n = new Map();
  for (const p of sim.pairs) if (!p.def.invader && p.def.sci) n.set(p.def.sci, (n.get(p.def.sci) || 0) + 1);
  const species = [...n].sort((a, b) => b[1] - a[1]).slice(0, 400).map(([sci, pairs]) => ({ sci, pairs }));
  return { day: sim.dayIdx(), species, voices: species.reduce((s, x) => s + x.pairs, 0), ...(book ? { book: { ...book.counts } } : {}) };
}

// ---------------------------------------------------------------- other keepers' lands (public reads)
async function getJson(url) { const r = await fetch(url); if (!r.ok) throw Object.assign(new Error(`HTTP ${r.status}`), { status: r.status }); return r.json(); }
const pdsCache = new Map();
async function pdsOf(did) {
  if (pdsCache.has(did)) return pdsCache.get(did);
  const doc = did.startsWith('did:plc:') ? await getJson(`${PLC}/${did}`) : did.startsWith('did:web:') ? await getJson(`https://${did.slice(8)}/.well-known/did.json`) : null;
  const svc = doc && (doc.service || []).find((s) => s.id === '#atproto_pds' || s.id === `${did}#atproto_pds`);
  if (!svc) throw new Error('No PDS for ' + did);
  pdsCache.set(did, svc.serviceEndpoint);
  return svc.serviceEndpoint;
}
// The accounts a keeper has blocked: block records are public, in their own repository. (Mutes are private to the
// keeper's Bluesky app and this game cannot read them.)
export async function blockedBy(did) {
  const out = new Set();
  try {
    const pds = await pdsOf(did);
    let cursor = '';
    for (let i = 0; i < 20; i++) {
      const r = await getJson(`${pds}/xrpc/com.atproto.repo.listRecords?${new URLSearchParams({ repo: did, collection: 'app.bsky.graph.block', limit: '100', ...(cursor ? { cursor } : {}) })}`);
      for (const x of r.records || []) if (x.value && x.value.subject) out.add(x.value.subject);
      if (!r.cursor || !(r.records || []).length) break;
      cursor = r.cursor;
    }
  } catch (e) { /* no list, nothing hidden */ }
  return out;
}
// Every land that names this world, found by backlink and read from each keeper's own repository.
export async function lands(limit = 100) {
  const idx = await getJson(`${CONSTELLATION}/links?${new URLSearchParams({ target: WORLD, collection: COL.land, path: '.world', limit: String(limit) })}`);
  const out = await Promise.all((idx.linking_records || []).filter((r) => r.rkey === 'self').map(async (r) => {
    try {
      const pds = await pdsOf(r.did);
      const rec = await getJson(`${pds}/xrpc/com.atproto.repo.getRecord?${new URLSearchParams({ repo: r.did, collection: COL.land, rkey: 'self' })}`);
      const land = fromRecord(rec.value);
      return land ? { did: r.did, land } : null;
    } catch (e) { return null; } // a stale index entry (the land was deleted) drops out
  }));
  const found = out.filter(Boolean);
  // handles, for names (the appview answers for up to 25 at once)
  for (let i = 0; i < found.length; i += 25) {
    try {
      const q = new URLSearchParams(); found.slice(i, i + 25).forEach((f) => q.append('actors', f.did));
      const r = await getJson(`${APPVIEW}/xrpc/app.bsky.actor.getProfiles?${q}`);
      for (const p of r.profiles || []) { const f = found.find((x) => x.did === p.did); if (f) f.handle = p.handle; }
    } catch (e) { /* names are a nicety */ }
  }
  return found;
}
