// Like Fractal: the parts with no network and no page. TIDs, at-uris, the walk down a tower of
// likes to its root, the ring a tree is drawn as, and which things fill the grid. Tested by tower.test.mjs.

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


const byTime = (a, b) => a.t - b.t || (a.uri < b.uri ? -1 : 1)

// ── The ring ─────────────────────────────────────────────────────────────

// Every like gets the same slice of a turn: a thirty-sixth, until a thing has more likes than
// that and they share the whole turn. So a thing with a few likes wears a small fan at the top and
// a popular one a full ring.
export const FAN = 36

// Lay a tree out as a phylogeny wrapped round the liked thing. Positions are fractions of a turn,
// clockwise from the top, oldest first. Depth counts likes out from the root: the root's own likes
// are depth 1, a like on one of them depth 2. A like sits midway between its first and last likes,
// and those share its slice, so a tower of likes on likes runs straight out.
// Likes known only by count are older than every like we know, so they take the start of the turn.
// -> { pos: Map(node -> { f, d, parent }), depth, reserve, end, unknown }
//   reserve: the slice [0, reserve) for the likes known only by count; known likes fill [reserve, end).
export function layoutRing(root) {
  const leaves = new Map()
  const count = (n) => {
    let k = 0
    for (const c of n.children) k += count(c)
    leaves.set(n, n.children.length ? k : 1)
    return leaves.get(n)
  }
  let known = 0
  for (const c of root.children) known += count(c)
  const unknown = Math.max(0, (root.count || 0) - root.children.length)
  const total = known + unknown
  let reserve
  let end
  if (total >= FAN) {
    reserve = unknown ? Math.min(0.5, Math.max(0.12, unknown / total)) : 0
    end = 1
  } else {
    reserve = unknown / FAN
    end = total / FAN
  }
  const pos = new Map()
  let depth = 0
  const place = (n, f0, f1, d, parent) => {
    depth = Math.max(depth, d)
    const kids = [...n.children].sort(byTime)
    const at = { f: (f0 + f1) / 2, d, parent }
    pos.set(n, at)
    if (!kids.length) return
    const L = kids.reduce((s, k) => s + leaves.get(k), 0)
    let f = f0
    for (const k of kids) {
      const span = ((f1 - f0) * leaves.get(k)) / L
      place(k, f, f + span, d + 1, n)
      f += span
    }
    at.f = (pos.get(kids[0]).f + pos.get(kids[kids.length - 1]).f) / 2
  }
  place(root, reserve, end, 0, null)
  return { pos, depth, reserve, end, unknown }
}

// The newest like in a tree made by `until`, leaving out `notBy`'s (yours: liking your own like
// isn't the point) and any still being saved. A like only counts if the like it's on is there too.
export function newestLike(root, until = Infinity, notBy = null) {
  let best = null
  const walk = (n) => {
    for (const c of n.children) {
      if (c.t > until) continue
      if (c.did !== notBy && !c.pending && (!best || byTime(best, c) < 0)) best = c
      walk(c)
    }
  }
  walk(root)
  return best
}

// ── The grid ─────────────────────────────────────────────────────────────

// Cell indexes from the middle of a cols × rows grid outwards, so the grid fills from its heart.
export function centerOut(cols, rows) {
  const cx = (cols - 1) / 2
  const cy = (rows - 1) / 2
  return Array.from({ length: cols * rows }, (_, i) => i).sort((a, b) => {
    const da = (Math.floor(a / cols) - cy) ** 2 + ((a % cols) - cx) ** 2
    const db = (Math.floor(b / cols) - cy) ** 2 + ((b % cols) - cx) ** 2
    return da - db || a - b
  })
}

// What fills each cell of the grid at time `until`, replaying `events` (likes made by the people
// followed, oldest first: { root, t, tower }) up to it. A like on something already on the grid
// keeps it there. Anything else takes the first empty cell in `order`, or else the cell whose
// thing has gone longest without a like, holding on longest to towers (likes on likes).
// The same events and time always give the same grid, which is what lets the page rewind.
// -> Array of { root, since, last, tower } | null, one per cell
export function assignCells(events, until, order) {
  const cells = order.map(() => null)
  const where = new Map() // root -> cell
  for (const e of events) {
    if (e.t > until) break
    let i = where.get(e.root)
    if (i === undefined) {
      i = order.find((j) => !cells[j])
      if (i === undefined) {
        i = 0
        for (let j = 1; j < cells.length; j++) {
          const a = cells[j]
          const b = cells[i]
          if (a.tower - b.tower < 0 || (a.tower === b.tower && a.last < b.last)) i = j
        }
        where.delete(cells[i].root)
      }
      cells[i] = { root: e.root, since: e.t, last: e.t, tower: false }
      where.set(e.root, i)
    }
    const c = cells[i]
    c.last = Math.max(c.last, e.t)
    c.tower = c.tower || !!e.tower
  }
  return cells
}
