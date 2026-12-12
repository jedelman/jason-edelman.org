// Like Fractal: everything it reads, from public services, with no account. The page writes only
// through the signed-in person's own session (app.js).
//   Bluesky's public AppView: profiles, follows, followers, posts.
//   Constellation (microcosm): who liked what, for any record, likes on likes included.
//   Slingshot (microcosm): any record from any repo, without finding its PDS first.
//   Jetstream: the likes being made right now, and the last few hours of them.

import { LIKE, likeUri, likeTime, parseUri } from './tower.js'

const APPVIEW = 'https://public.api.bsky.app'
const CONSTELLATION = 'https://constellation.microcosm.blue'
const SLINGSHOT = 'https://slingshot.microcosm.blue'
const JETSTREAMS = [
  'jetstream2.us-east.bsky.network',
  'jetstream1.us-east.bsky.network',
  'jetstream1.us-west.bsky.network',
  'jetstream2.us-west.bsky.network',
]
const LIKES = `${LIKE}:subject.uri`

async function getJson(url) {
  const res = await fetch(url)
  if (!res.ok) {
    let error
    try {
      error = (await res.json()).error
    } catch {}
    throw Object.assign(new Error(`HTTP ${res.status} from ${new URL(url).host}`), { status: res.status, error })
  }
  return res.json()
}

// At most n requests at a time to one service: these are shared public instances.
function gate(n) {
  let busy = 0
  const queue = []
  const next = () => {
    if (busy >= n || !queue.length) return
    busy++
    const { fn, ok, no } = queue.shift()
    fn().then(ok, no).finally(() => {
      busy--
      next()
    })
  }
  return (fn) => new Promise((ok, no) => (queue.push({ fn, ok, no }), next()))
}
const viaConstellation = gate(4)
const viaAppview = gate(6)
const viaSlingshot = gate(6)

const qs = (o) => {
  const p = new URLSearchParams()
  for (const [k, v] of Object.entries(o)) for (const x of [].concat(v)) if (x != null) p.append(k, x)
  return p
}

// ── People ───────────────────────────────────────────────────────────────

export async function resolveHandle(handle) {
  const h = String(handle || '').trim().replace(/^@/, '').toLowerCase()
  if (h.startsWith('did:')) return h
  const { did } = await viaAppview(() => getJson(`${APPVIEW}/xrpc/com.atproto.identity.resolveHandle?${qs({ handle: h })}`))
  return did
}

export const getProfile = (actor) => viaAppview(() => getJson(`${APPVIEW}/xrpc/app.bsky.actor.getProfile?${qs({ actor })}`))

// The CDN's thumbnail preset is far smaller than the full avatar.
export const thumb = (url) => (url ? url.replace('/img/avatar/', '/img/avatar_thumbnail/') : null)

// A profile view -> what the page keeps. Accounts that ask not to be shown to people who aren't
// signed in carry the !no-unauthenticated label; the page leaves them anonymous then.
export const person = (p) => ({
  did: p.did,
  handle: p.handle,
  name: p.displayName || '',
  avatar: thumb(p.avatar),
  hidden: (p.labels || []).some((l) => l.val === '!no-unauthenticated'),
})

export async function getProfiles(dids) {
  const out = []
  for (let i = 0; i < dids.length; i += 25) {
    const { profiles } = await viaAppview(() => getJson(`${APPVIEW}/xrpc/app.bsky.actor.getProfiles?${qs({ actors: dids.slice(i, i + 25) })}`))
    out.push(...profiles.map(person))
  }
  return out
}

async function pages(method, actor, key, max, onPage) {
  const out = []
  let cursor
  for (let i = 0; i < max; i++) {
    const data = await viaAppview(() => getJson(`${APPVIEW}/xrpc/${method}?${qs({ actor, limit: 100, cursor })}`))
    out.push(...data[key].map(person))
    onPage?.(out.length)
    cursor = data.cursor
    if (!cursor || !data[key].length) break
  }
  return out
}
export const getFollows = (actor, onPage) => pages('app.bsky.graph.getFollows', actor, 'follows', 100, onPage)

// Which of `dids` follow `actor` back. Reading the actor's followers is cheaper when there are few
// of them; otherwise ask Constellation about the follows, a hundred at a time.
export async function whoFollowsBack(actor, followersCount, dids) {
  if (followersCount <= 3000) {
    const followers = new Set((await pages('app.bsky.graph.getFollowers', actor, 'followers', 30)).map((p) => p.did))
    return new Set(dids.filter((d) => followers.has(d)))
  }
  const out = new Set()
  for (let i = 0; i < dids.length; i += 100) {
    const recs = await backlinksFrom(actor, 'app.bsky.graph.follow:subject', dids.slice(i, i + 100))
    recs.forEach((r) => out.add(r.did))
  }
  return out
}

// Blocks go both ways: the accounts `did` blocks (records in its own repo) and the accounts that
// block it (found through Constellation). -> Set of DIDs
export async function blocksAround(did) {
  const out = new Set()
  const theirs = backlinksFrom(did, 'app.bsky.graph.block:subject', null, 10).then((recs) => recs.forEach((r) => out.add(r.did)))
  const mine = (async () => {
    const pds = await pdsOf(did)
    let cursor
    for (let i = 0; i < 10; i++) {
      const data = await getJson(`${pds}/xrpc/com.atproto.repo.listRecords?${qs({ repo: did, collection: 'app.bsky.graph.block', limit: 100, cursor })}`)
      data.records.forEach((r) => typeof r.value?.subject === 'string' && out.add(r.value.subject))
      cursor = data.cursor
      if (!cursor || !data.records.length) break
    }
  })()
  await Promise.all([theirs, mine])
  return out
}

async function pdsOf(did) {
  const url = did.startsWith('did:plc:') ? `https://plc.directory/${did}` : did.startsWith('did:web:') ? `https://${decodeURIComponent(did.slice(8))}/.well-known/did.json` : null
  if (!url) throw new Error(`Unsupported DID: ${did}`)
  const doc = await getJson(url)
  const svc = (doc.service || []).find((s) => s.id === '#atproto_pds' || s.id === `${did}#atproto_pds`)
  if (!svc) throw new Error(`No PDS for ${did}`)
  return String(svc.serviceEndpoint).replace(/\/+$/, '')
}

// ── Records ──────────────────────────────────────────────────────────────

const records = new Map() // uri -> Promise<{ uri, cid, value } | null>

// A record from any repo, or null if it's gone. Cached for the page's life: records here are likes
// and posts, which don't change once made.
export function getRecord(uri) {
  if (!records.has(uri)) {
    const p = parseUri(uri)
    const req = !p
      ? Promise.resolve(null)
      : viaSlingshot(() => getJson(`${SLINGSHOT}/xrpc/com.atproto.repo.getRecord?${qs({ repo: p.did, collection: p.collection, rkey: p.rkey })}`)).catch((e) => {
          if (e.status === 400 || e.status === 404) return null // RecordNotFound
          records.delete(uri)
          throw e
        })
    records.set(uri, req)
  }
  return records.get(uri)
}
// What the stream already told us needs no fetch.
export function knowRecord(uri, cid, value) {
  if (!records.has(uri)) records.set(uri, Promise.resolve({ uri, cid, value }))
}
export const getLike = async (uri) => (await getRecord(uri))?.value ?? null

// Posts, hydrated by the AppView, 25 at a time. -> Map uri -> post view (missing: gone or hidden).
export async function getPosts(uris) {
  const out = new Map()
  for (let i = 0; i < uris.length; i += 25) {
    const { posts } = await viaAppview(() => getJson(`${APPVIEW}/xrpc/app.bsky.feed.getPosts?${qs({ uris: uris.slice(i, i + 25) })}`))
    posts.forEach((p) => out.set(p.uri, p))
  }
  return out
}

// ── Likes, from Constellation ────────────────────────────────────────────

const toLike = (r) => ({ uri: likeUri(r.did, r.rkey), did: r.did, rkey: r.rkey, t: likeTime(r.rkey) })

// Likes on `uri`, newest first, up to `max`. -> { total, likes }
export async function likesOn(uri, max = 100) {
  const likes = []
  let total = 0
  let cursor
  while (likes.length < max) {
    const data = await viaConstellation(() =>
      getJson(`${CONSTELLATION}/xrpc/blue.microcosm.links.getBacklinks?${qs({ subject: uri, source: LIKES, limit: 100, cursor })}`),
    )
    total = data.total ?? total
    likes.push(...data.records.filter((r) => r.collection === LIKE).map(toLike))
    cursor = data.cursor
    if (!cursor || !data.records.length) break
  }
  return { total, likes: likes.slice(0, max) }
}

async function backlinksFrom(subject, source, dids, maxPages = 20) {
  const out = []
  let cursor
  for (let i = 0; i < maxPages; i++) {
    const data = await viaConstellation(() =>
      getJson(`${CONSTELLATION}/xrpc/blue.microcosm.links.getBacklinks?${qs({ subject, source, limit: 100, did: dids, cursor })}`),
    )
    out.push(...data.records)
    cursor = data.cursor
    if (!cursor || !data.records.length) break
  }
  return out
}

// The likes on `uri` made by any of `dids` (a hundred names to a request).
export async function likesBy(uri, dids) {
  const out = []
  for (let i = 0; i < dids.length; i += 100) {
    const recs = await backlinksFrom(uri, LIKES, dids.slice(i, i + 100))
    out.push(...recs.filter((r) => r.collection === LIKE).map(toLike))
  }
  return out
}

// ── Jetstream ────────────────────────────────────────────────────────────

// Likes made by `dids`, starting `sinceMs` ago and then as they happen. Calls
//   onLike({ uri, did, rkey, cid, subject, t }), onUnlike(uri), onClock(ms) as the replay moves,
//   onLive() once, when the replay has reached the present.
// -> { close() }
export function likeStream(dids, { sinceMs, onLike, onUnlike, onClock, onLive, onTrouble }) {
  let cursor = Math.round((Date.now() - sinceMs) * 1000)
  let host = 0
  let ws
  let closed = false
  let live = false
  let quiet
  let fails = 0
  const goLive = () => {
    if (live) return
    live = true
    onLive?.()
  }
  const open = () => {
    ws = new WebSocket(`wss://${JETSTREAMS[host % JETSTREAMS.length]}/subscribe?requireHello=true&cursor=${cursor}`)
    ws.onopen = () => {
      ws.send(JSON.stringify({ type: 'options_update', payload: { wantedCollections: [LIKE], wantedDids: dids.slice(0, 10000), maxMessageSizeBytes: 0 } }))
      clearTimeout(quiet)
      quiet = setTimeout(goLive, 6000) // nothing at all for a while: the people followed are quiet
    }
    ws.onmessage = (m) => {
      let e
      try {
        e = JSON.parse(m.data)
      } catch {
        return
      }
      fails = 0
      if (e.time_us) {
        cursor = e.time_us
        onClock?.(e.time_us / 1000)
        if (!live) {
          clearTimeout(quiet)
          quiet = setTimeout(goLive, 2500)
          if (e.time_us / 1000 > Date.now() - 8000) goLive()
        }
      }
      const c = e.kind === 'commit' && e.commit
      if (!c || c.collection !== LIKE) return
      const uri = likeUri(e.did, c.rkey)
      if (c.operation === 'delete') return onUnlike?.(uri)
      const s = c.record?.subject
      if (c.operation !== 'create' || !s || typeof s.uri !== 'string' || !parseUri(s.uri)) return
      knowRecord(uri, c.cid, c.record)
      onLike({ uri, did: e.did, rkey: c.rkey, cid: c.cid, subject: { uri: s.uri, cid: s.cid }, t: likeTime(c.rkey, c.record.createdAt) })
    }
    ws.onclose = () => {
      if (closed) return
      fails++
      if (fails > 1) host++
      if (fails > 2) onTrouble?.()
      cursor -= 5e6 // go back five seconds; a like seen twice is only counted once
      setTimeout(open, Math.min(30000, 1000 * 2 ** fails))
    }
  }
  open()
  return {
    close() {
      closed = true
      clearTimeout(quiet)
      ws?.close()
    },
  }
}
