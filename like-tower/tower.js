// Like tower: the parts with no network and no page. TIDs, at-uris, the feed's cards,
// the walk down a tower of likes to its root, and the tree's layout. Tested by tower.test.mjs.

export const LIKE = 'app.bsky.feed.like'
export const POST = 'app.bsky.feed.post'

// ── Names ────────────────────────────────────────────────────────────────

const S32 = '234567abcdefghijklmnopqrstuvwxyz'

// A TID record key -> milliseconds since 1970, or null when the key isn't a TID.
export function tidMs(rkey) {
  if (!/^[234567abcdefghij][234567abcdefghijklmnopqrstuvwxyz]{12}$/.test(rkey || '')) return null
  let n = 0n
  for (const c of rkey) n = n * 32n + BigInt(S32.indexOf(c))
  return Number(n >> 10n) / 1000
}

export function parseUri(uri) {
  const m = /^at:\/\/(did:[a-z]+:[A-Za-z0-9._:%-]+)\/([a-zA-Z0-9.-]+)\/([A-Za-z0-9._:~-]+)$/.exec(uri || '')
  return m ? { did: m[1], collection: m[2], rkey: m[3] } : null
}
export const likeUri = (did, rkey) => `at://${did}/${LIKE}/${rkey}`
export const isLike = (uri) => parseUri(uri)?.collection === LIKE

// The time a like was made: its TID if it has one, else what it says.
export function likeTime(rkey, createdAt) {
  const t = tidMs(rkey)
  if (t != null) return t
  const c = Date.parse(createdAt || '')
  return Number.isFinite(c) ? c : 0
}

// ── Towers ───────────────────────────────────────────────────────────────

// Walk down from a liked thing to the bottom of its tower.
// getLike(uri) -> { subject: { uri } } for a like that exists, or null for one that's gone.
// -> { root, path }: root is the first thing in the chain that isn't a like (or a like that is
//    gone), path the likes stacked on it, bottom first, ending with `uri` itself when it is a like.
export async function walkTower(uri, getLike, maxHeight = 64) {
  const path = []
  let at = uri
  while (isLike(at) && path.length < maxHeight) {
    const rec = await getLike(at)
    if (!rec || !rec.subject || typeof rec.subject.uri !== 'string') break
    path.unshift(at)
    at = rec.subject.uri
  }
  return { root: at, path }
}

// ── The feed ─────────────────────────────────────────────────────────────

// One card per root. A like joins the card of its tower's root, and a card rises to the top of
// the feed when someone the viewer follows likes anything in its tree.
// like: { uri, did, rkey, subject: { uri, cid }, t }; path: the tower under it, bottom first.
export class Feed {
  constructor() {
    this.cards = new Map() // root uri -> { root, likes: [{ like, path }], latest }
    this.where = new Map() // like uri -> root uri
  }
  add(like, root, path = []) {
    if (this.where.has(like.uri)) return null
    let card = this.cards.get(root)
    if (!card) this.cards.set(root, (card = { root, likes: [], latest: 0 }))
    card.likes.push({ like, path })
    card.likes.sort((a, b) => a.like.t - b.like.t)
    card.latest = Math.max(card.latest, like.t)
    this.where.set(like.uri, root)
    return card
  }
  remove(uri) {
    const root = this.where.get(uri)
    if (!root) return null
    this.where.delete(uri)
    const card = this.cards.get(root)
    card.likes = card.likes.filter((x) => x.like.uri !== uri)
    if (!card.likes.length) {
      this.cards.delete(root)
      return null
    }
    card.latest = Math.max(...card.likes.map((x) => x.like.t))
    return card
  }
  ordered() {
    return [...this.cards.values()].sort((a, b) => b.latest - a.latest)
  }
  get size() {
    return this.where.size
  }
}

// The newest like on a card: the one the card is about.
export const lead = (card) => card.likes[card.likes.length - 1]

// ── The tree ─────────────────────────────────────────────────────────────

// node: { uri, did, rkey, t, count, children: [node] }. The root node is the liked thing at the
// bottom; every other node is a like. count is how many likes it has in all, children the ones we know.
export function makeNode(uri, extra = {}) {
  const p = parseUri(uri) || {}
  return { uri, did: p.did || null, rkey: p.rkey || null, t: likeTime(p.rkey, null), count: 0, children: [], ...extra }
}

// Make sure a node exists for every like in `path` (bottom first), each a child of the one
// before it. -> the top node.
export function graft(root, path, index) {
  let at = root
  for (const uri of path) {
    let n = index.get(uri)
    if (!n) {
      n = makeNode(uri)
      index.set(uri, n)
    }
    if (!at.children.includes(n)) {
      at.children.push(n)
      at.count = Math.max(at.count, at.children.length)
    }
    at = n
  }
  return at
}

export function indexTree(root) {
  const index = new Map()
  const walk = (n) => {
    index.set(n.uri, n)
    n.children.forEach(walk)
  }
  walk(root)
  return index
}

// How many likes deep the tree goes above its root (1 when only the root has likes).
export function height(n) {
  return n.children.length ? 1 + Math.max(...n.children.map(height)) : 0
}
// Known likes on likes: every node two or more storeys up.
export function likesOnLikes(root) {
  let k = 0
  const walk = (n, d) => {
    if (d >= 2) k++
    n.children.forEach((c) => walk(c, d + 1))
  }
  walk(root, 0)
  return k
}

function hash(s) {
  let h = 2166136261
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619)
  return h >>> 0
}
export function rng(seed) {
  let a = typeof seed === 'number' ? seed : hash(String(seed))
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const UP = -Math.PI / 2

// Lay the tree out as a branching drawing, in abstract units, trunk base at (0, 0), growing up
// (negative y). The likes on a thing are split in two by time, and again, so each like ends at its
// own twig; a like that has likes grows its own small tree from its twig. That makes the
// drawing fractal: every like is the root of a tree drawn the same way as the whole.
// -> { segs, leaves, dots, bounds, depth }
//   segs:   { x1, y1, x2, y2, weight, depth, parent }   (parent: index into segs, or -1)
//   leaves: { node, x, y, angle, seg, len }             (one per like node)
//   dots:   [x, y] foliage for likes on the root we know of only by count
export function layoutTree(root, { seed = root.uri, maxDots = 900 } = {}) {
  const r = rng(seed)
  // Each tree is its own species: how wide it spreads, how lopsided its forks, how fast its
  // stems shorten, how hard it reaches up. Seeded by its root, so a tree keeps its shape.
  const sp = rng(seed + '#species')
  const SPREAD = 0.42 + sp() * 0.62
  const LOPSIDED = 0.12 + sp() * 0.34
  const DECAY = 0.5 + sp() * 0.12
  const REACH = 0.04 + sp() * 0.16
  const segs = []
  const leaves = []
  const weightOf = new Map()
  const weight = (n) => {
    if (!weightOf.has(n)) weightOf.set(n, 1 + n.children.reduce((s, c) => s + weight(c), 0))
    return weightOf.get(n)
  }
  const sum = (items) => items.reduce((s, n) => s + weight(n), 0)
  const byTime = (a, b) => a.t - b.t || (a.uri < b.uri ? -1 : 1)
  let depthMax = 0

  // A stem from (x, y) along `angle` carrying `items`, splitting until each like has its own twig.
  function grow(items, x, y, angle, len, depth, parent) {
    const W = sum(items)
    const x2 = x + Math.cos(angle) * len
    const y2 = y + Math.sin(angle) * len
    const seg = segs.push({ x1: x, y1: y, x2, y2, weight: W, depth, parent }) - 1
    depthMax = Math.max(depthMax, depth)
    if (items.length === 1) {
      const n = items[0]
      leaves.push({ node: n, x: x2, y: y2, angle, seg, len })
      if (n.children.length) sprout(n.children, x2, y2, angle, len, depth + 1, seg)
      return
    }
    // Split by time at a weighted point near the middle.
    const target = W * (0.5 + (r() - 0.5) * LOPSIDED)
    let acc = 0
    let k = 0
    while (k < items.length - 1 && acc + weight(items[k]) <= target) acc += weight(items[k++])
    if (k === 0) k = 1
    let a = items.slice(0, k)
    let b = items.slice(k)
    if (depth % 2) [a, b] = [b, a] // alternate sides so the old likes don't all lean one way
    const wa = sum(a)
    const wb = sum(b)
    const spread = SPREAD * (0.8 + r() * 0.4) * (depth < 2 ? 0.85 : 1)
    // The heavier side bends less, the way a trunk carries on and a side branch leaves it.
    let aa = angle - spread * (wb / W)
    let ab = angle + spread * (wa / W)
    aa += (UP - aa) * REACH
    ab += (UP - ab) * REACH
    const la = len * (DECAY + 0.32 * Math.sqrt(wa / W)) * (0.9 + r() * 0.2)
    const lb = len * (DECAY + 0.32 * Math.sqrt(wb / W)) * (0.9 + r() * 0.2)
    grow(a, x2, y2, aa, la, depth + 1, seg)
    grow(b, x2, y2, ab, lb, depth + 1, seg)
  }
  // Likes on a like: a small tree of their own, leaning out from the twig they grow on.
  function sprout(children, x, y, angle, len, depth, parent) {
    const items = [...children].sort(byTime)
    const lean = angle + (UP - angle) * 0.35 + (r() - 0.5) * 0.5
    grow(items, x, y, lean, Math.max(len * 0.9, 0.55), depth, parent)
  }

  const items = [...root.children].sort(byTime)
  if (items.length) grow(items, 0, 0, UP, 1, 0, -1)
  else segs.push({ x1: 0, y1: 0, x2: 0, y2: -0.45, weight: 1, depth: 0, parent: -1 })

  // Likes we know only by count become foliage, scattered round the twigs the root's likes end on.
  const dots = []
  const unknown = Math.max(0, root.count - root.children.length)
  const firsts = leaves.filter((l) => root.children.includes(l.node))
  const anchors = firsts.length ? firsts : [{ x: 0, y: -0.45, len: 0.3 }]
  for (let i = 0; i < Math.min(unknown, maxDots); i++) {
    const at = anchors[Math.floor(r() * anchors.length)]
    const rad = Math.max(at.len, 0.05) * 1.1 * Math.sqrt(-2 * Math.log(1 - r() * 0.999))
    const th = r() * Math.PI * 2
    dots.push([at.x + Math.cos(th) * rad, at.y + Math.sin(th) * rad * 0.8])
  }

  const bounds = { minX: 0, maxX: 0, minY: 0, maxY: 0 }
  const fit = (x, y) => {
    bounds.minX = Math.min(bounds.minX, x)
    bounds.maxX = Math.max(bounds.maxX, x)
    bounds.minY = Math.min(bounds.minY, y)
    bounds.maxY = Math.max(bounds.maxY, y)
  }
  segs.forEach((s) => fit(s.x2, s.y2))
  dots.forEach(([x, y]) => fit(x, y))
  return { segs, leaves, dots, bounds, depth: depthMax }
}

// The stems from the trunk to a leaf, as indexes into segs, trunk first.
export function pathTo(layout, leaf) {
  const out = []
  for (let s = leaf.seg; s >= 0; s = layout.segs[s].parent) out.unshift(s)
  return out
}
