// Like Fractal: Bluesky, but every post is a like, and the only thing you can do is like a like.
//
// Twelve things the people you follow have liked sit on a fixed grid. Around each one its likes
// grow as a phylogeny: clockwise from the top, oldest first, a like on a like further out from the
// like it's on. The grid changes as they like things, and scrolling rewinds it, like by like.
// The thing itself stays faded. Tapping it lifts it and likes its newest like.
// The page stores nothing. The only record it writes is a like, in your own account.

import * as T from './tower.js'
import * as net from './net.js'

const STEP = 22 // pixels of scroll per like
const SETTLE = 700 // ms a thing sits on the grid before its whole tree is read
const FRESH = 450 // ms after a thing arrives during which a tap on its cell won't like anything
// How far back the grid starts. Jetstream replays history at a fixed pace whoever you follow, so
// a long window is a long wait: one hour for people who follow many, three for those who follow few.
const hoursFor = (follows) => (follows >= 300 ? 1 : 3)
const lastHours = (h) => (h === 1 ? 'the last hour' : `the last ${h} hours`)
const SCOPE = 'atproto repo:app.bsky.feed.like'
const HANDLE_RESOLVER = 'https://bsky.social'
// The tower that started it: a like on a like, under fubarchitect.com's post about it.
const DEMO = {
  root: 'at://did:plc:5l3i63aodscu7smtjzvphdze/app.bsky.feed.post/3n4ihzrybdk2r',
  like: 'at://did:plc:5l3i63aodscu7smtjzvphdze/app.bsky.feed.like/3n4iizgh5l72a',
}

const $ = (id) => document.getElementById(id)
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
const scroller = $('scroller')
const field = $('field')
const gridEl = $('grid')
const ink = $('ink')
const rail = $('rail')

const state = {
  client: null,
  session: null,
  agent: null,
  me: null, // the signed-in DID: the only one who can like
  viewer: null, // whose follows fill the grid (me, or a handle someone looks as)
  people: new Map(), // did -> { did, handle, name, avatar, hidden }
  follows: new Set(),
  moots: new Set(),
  blocked: new Set(), // both ways, for the viewer
  events: [], // likes by the people followed, oldest first: { uri, did, t, root, path, tower }
  byUri: new Map(),
  trees: new Map(), // root uri -> tree
  stream: null,
  live: false,
  hours: 1,
  generation: 0, // bumped when the viewer changes, so late answers for the old one are dropped
  cells: [], // what the grid holds at tau (T.assignCells)
  shown: [], // per cell: { root, at } as drawn, at = performance.now() when it arrived
  tau: Infinity, // the moment the grid shows; Infinity is now
  pinned: true, // scrolled to the bottom: the grid follows the present
  dirty: true,
}

// ── Words ────────────────────────────────────────────────────────────────

const shows = (p) => p && !(p.hidden && !state.me)
const nameOf = (did) => {
  const p = state.people.get(did)
  return shows(p) ? p.name || '@' + p.handle : 'someone'
}
const handleOf = (did) => {
  const p = state.people.get(did)
  return shows(p) ? '@' + p.handle : 'someone'
}
const possessive = (did) => (did === state.me ? 'your' : nameOf(did) === 'someone' ? "someone's" : nameOf(did) + '’s')
const plural = (n, one, many = one + 's') => `${n.toLocaleString()} ${n === 1 ? one : many}`
const clock = (ms) => new Date(ms).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
const KINDS = {
  'app.bsky.feed.post': 'A post',
  'app.bsky.feed.generator': 'A feed',
  'app.bsky.graph.list': 'A list',
  'app.bsky.graph.starterpack': 'A starter pack',
  'app.bsky.labeler.service': 'A labeler',
  'app.bsky.feed.like': 'A like',
}
const kindOf = (uri) => KINDS[T.parseUri(uri)?.collection] || 'A record'

function avatar(did) {
  const p = state.people.get(did)
  if (shows(p) && p.avatar) return `<img class="av" src="${esc(p.avatar)}" alt="" decoding="async">`
  const letter = shows(p) ? (p.name || p.handle || '?').trim()[0] : ''
  return `<span class="av blank" aria-hidden="true">${esc((letter || '').toUpperCase())}</span>`
}

// ── People ───────────────────────────────────────────────────────────────

const asked = new Set()
async function learn(dids) {
  const want = [...new Set(dids)].filter((d) => d && !state.people.has(d) && !asked.has(d))
  if (!want.length) return
  want.forEach((d) => asked.add(d))
  try {
    for (const p of await net.getProfiles(want)) state.people.set(p.did, p)
  } catch {
    want.forEach((d) => asked.delete(d))
  }
}
// For the canvas, which can't wait: ask now, draw again when they're known.
let wanted = new Set()
let wantTimer = 0
function want(did) {
  if (!did || state.people.has(did) || asked.has(did)) return
  wanted.add(did)
  clearTimeout(wantTimer)
  wantTimer = setTimeout(async () => {
    const dids = [...wanted]
    wanted = new Set()
    await learn(dids)
    requestDraw()
  }, 120)
}

// The viewer's follows, moots and blocks; then the stream of their follows' likes.
async function look(viewer) {
  const gen = ++state.generation
  state.stream?.close()
  Object.assign(state, {
    viewer,
    follows: new Set(),
    moots: new Set(),
    blocked: new Set(),
    events: [],
    byUri: new Map(),
    trees: new Map(),
    live: false,
    cells: [],
    tau: Infinity,
    pinned: true,
  })
  state.shown.forEach((_, i) => {
    state.shown[i] = null
    renderCard(i)
  })
  eventsChanged()
  renderAccount()
  if (!viewer) return showDemo()
  openAbout(false)
  const they = state.me === viewer ? 'you follow' : 'they follow'
  status(`Finding who ${they}…`)
  try {
    const prof = await net.getProfile(viewer)
    state.people.set(viewer, net.person(prof))
    renderAccount()
    const follows = await net.getFollows(viewer, (n) => gen === state.generation && status(`Finding who ${they}… ${n.toLocaleString()}`))
    if (gen !== state.generation) return
    follows.forEach((p) => {
      state.people.set(p.did, p)
      state.follows.add(p.did)
    })
    status('Finding moots…')
    const [moots, blocked] = await Promise.all([
      net.whoFollowsBack(viewer, prof.followersCount || 0, [...state.follows]).catch(() => new Set()),
      net.blocksAround(viewer).catch(() => new Set()),
    ])
    if (gen !== state.generation) return
    state.moots = moots
    state.blocked = blocked
  } catch (e) {
    if (gen === state.generation) status(`Couldn't read that account: ${e.message}`)
    return
  }
  const HOURS = (state.hours = hoursFor(state.follows.size))
  const since = Date.now() - HOURS * 3600e3
  let read = 0
  status(`Reading ${lastHours(HOURS)} of likes…`)
  const tick = throttle((ms) => {
    if (!state.live) status(`Reading ${lastHours(HOURS)} of likes · ${clock(ms)} · ${plural(read, 'like')}`)
  }, 250)
  state.stream = net.likeStream([...state.follows, viewer], {
    sinceMs: Date.now() - since,
    onClock: tick,
    onLike: (like) => {
      if (gen !== state.generation) return
      read++
      arrive(like, gen)
    },
    onUnlike: (uri) => gen === state.generation && depart(uri),
    onLive: () => {
      if (gen !== state.generation) return
      state.live = true
      setTimeout(() => {
        if (gen !== state.generation) return
        const n = state.events.length
        status(
          n
            ? `${plural(n, 'like')} since ${clock(since)}, from ${plural(state.follows.size, 'person', 'people')} ${they}. Scroll up to rewind.`
            : `No likes from the people ${they} in ${lastHours(HOURS)}. New ones will grow here as they’re made.`,
          n ? 9000 : 0,
        )
      }, 600)
    },
    onTrouble: () => status('The stream of likes keeps dropping. Still trying.'),
  })
}

// A like from the stream: find the bottom of its tower, then file it under that root.
async function arrive(like, gen) {
  if (state.byUri.has(like.uri) || state.blocked.has(like.did)) return
  // Accounts that ask not to be shown to people who aren't signed in stay off a grid seen
  // signed out. Their likes are still in the trees, as twigs with no face.
  if (!state.me && state.people.get(like.did)?.hidden) return
  let tower
  try {
    tower = await T.walkTower(like.uri, net.getLike)
  } catch {
    return
  }
  if (gen !== state.generation || state.byUri.has(like.uri)) return
  if (tower.path.some((u) => state.blocked.has(T.parseUri(u).did)) || state.blocked.has(T.parseUri(tower.root)?.did)) return
  const ev = { uri: like.uri, did: like.did, t: like.t, root: tower.root, path: tower.path, tower: tower.path.length >= 2 }
  // Mostly the newest, so look for its place from the end.
  let i = state.events.length
  while (i > 0 && state.events[i - 1].t > ev.t) i--
  state.events.splice(i, 0, ev)
  state.byUri.set(ev.uri, ev)
  const tree = treeOf(ev.root)
  tree.likers.add(ev.did)
  T.graft(tree.node, ev.path, tree.index)
  changed(tree)
  eventsChanged()
}

function depart(uri) {
  const ev = state.byUri.get(uri)
  if (ev) {
    state.byUri.delete(uri)
    state.events.splice(state.events.indexOf(ev), 1)
    eventsChanged()
  }
  for (const tree of state.trees.values()) if (tree.index.has(uri)) unhang(tree, tree.index.get(uri))
}

function unhang(tree, node) {
  for (const p of tree.index.values()) {
    const i = p.children.indexOf(node)
    if (i >= 0) {
      p.children.splice(i, 1)
      p.count = Math.max(0, p.count - 1)
    }
  }
  tree.index.delete(node.uri)
  changed(tree)
}

// ── Trees ────────────────────────────────────────────────────────────────

function treeOf(root) {
  if (!state.trees.has(root)) {
    const node = T.makeNode(root)
    state.trees.set(root, { root, node, index: T.indexTree(node), likers: new Set(), checked: new Set(), post: undefined, loading: false, layout: null, seen: new Map() })
  }
  return state.trees.get(root)
}
function changed(tree) {
  tree.layout = null
  state.dirty = true
  requestDraw()
}
const onGrid = (root) => state.shown.some((s) => s?.root === root)

// Whose faces hang on a tree: your moots, you, the people you follow whose likes brought it here,
// and the person whose like a tap would like. With nobody looking (the first tower), everyone.
function hangs(did, tree) {
  if (!did || state.blocked.has(did)) return false
  if (!state.viewer) return true
  return state.moots.has(did) || did === state.viewer || did === state.me || tree.likers.has(did)
}

// The likes on a thing on the grid, and on its likes. Every request here is one like, to a shared
// public service, so it reads only while the thing is on the grid, and only so much.
async function openTree(root) {
  const tree = treeOf(root)
  if (tree.loading || tree.loaded) return
  tree.loading = true
  const gen = state.generation
  const add = (parent, like) => {
    let n = tree.index.get(like.uri)
    if (!n) {
      n = T.makeNode(like.uri)
      tree.index.set(like.uri, n)
    }
    if (!parent.children.includes(n)) parent.children.push(n)
    return n
  }
  try {
    if (!tree.read) {
      const { total, likes } = await net.likesOn(root, 100)
      if (gen !== state.generation) return
      likes.forEach((l) => add(tree.node, l))
      tree.node.count = Math.max(total, tree.node.children.length)
      // Past the newest hundred, ask only about the people who'd hang on it.
      const close = [...new Set([...state.moots, state.viewer, state.me, ...tree.likers])].filter(Boolean)
      if (total > likes.length && close.length) (await net.likesBy(root, close)).forEach((l) => add(tree.node, l))
      tree.read = true
      changed(tree)
      learn([...tree.index.values()].map((n) => n.did).filter((d) => d && hangs(d, tree)))
    }
    // Likes on likes. On a small tree, ask about every like; on a big one, about the likes the
    // people followed made or stand on, and the likes of the people who hang on it.
    const onPath = new Set(state.events.filter((e) => e.root === root).flatMap((e) => e.path))
    const small = tree.node.children.length <= 16
    let budget = 20
    let round = tree.node.children.filter((n) => small || onPath.has(n.uri) || hangs(n.did, tree))
    while (round.length && budget > 0) {
      if (gen !== state.generation || !onGrid(root)) return // gone from the grid: carry on if it's back
      const next = []
      await Promise.all(
        round.map(async (n) => {
          if (tree.checked.has(n.uri) || budget-- <= 0) return
          tree.checked.add(n.uri)
          const { total: c, likes: on } = await net.likesOn(n.uri, 100)
          n.count = Math.max(c, n.children.length)
          on.forEach((l) => next.push(add(n, l)))
          n.children.forEach((k) => next.includes(k) || next.push(k))
        }),
      )
      changed(tree)
      round = next.filter((n) => !tree.checked.has(n.uri))
    }
    tree.loaded = true
  } catch (e) {
    tree.error = e.message
  } finally {
    tree.loading = false
  }
}

// ── Posts ────────────────────────────────────────────────────────────────

const postQueue = new Set()
let postTimer = 0
function wantPost(root) {
  const tree = treeOf(root)
  if (tree.post !== undefined || tree.postAsked) return
  tree.postAsked = true
  postQueue.add(root)
  clearTimeout(postTimer)
  postTimer = setTimeout(flushPosts, 80)
}
async function flushPosts() {
  const roots = [...postQueue]
  postQueue.clear()
  const posts = roots.filter((r) => T.parseUri(r)?.collection === T.POST)
  const setPost = (r, v) => {
    const t = state.trees.get(r)
    if (t) t.post = v
  }
  roots.filter((r) => !posts.includes(r)).forEach((r) => setPost(r, null))
  await learn(roots.map((r) => T.parseUri(r)?.did))
  try {
    const got = posts.length ? await net.getPosts(posts) : new Map()
    posts.forEach((r) => setPost(r, got.get(r) || null))
  } catch {
    posts.forEach((r) => {
      const t = state.trees.get(r)
      if (t) t.postAsked = false
    })
  }
  state.shown.forEach((s, i) => s && roots.includes(s.root) && renderCard(i))
}

function cardHtml(root) {
  const p = T.parseUri(root)
  const tree = state.trees.get(root)
  const post = tree?.post
  if (p?.collection === T.LIKE) return `<p class="other">A like that was taken back. The tower starts here now.</p>`
  if (p?.collection !== T.POST) return `<p class="other">${esc(kindOf(root))} by ${esc(handleOf(p?.did))}</p>`
  if (post === undefined) return `<p class="other">A post by ${esc(handleOf(p.did))}</p>`
  if (post === null) return `<p class="other">This post is gone, or can’t be shown here.</p>`
  const a = post.author
  if (!state.people.has(a.did)) state.people.set(a.did, net.person(a))
  if (!shows(state.people.get(a.did))) return `<p class="other">A post by someone who only shows their posts to people signed in.</p>`
  const r = post.record || {}
  const img = post.embed?.images?.[0] || post.embed?.media?.images?.[0]
  const ext = post.embed?.external || post.embed?.media?.external
  const quote = post.embed?.record?.author || post.embed?.record?.record?.author
  const ratio = img?.aspectRatio ? ` style="aspect-ratio:${img.aspectRatio.width}/${img.aspectRatio.height}"` : ''
  return `<div class="who">${avatar(a.did)}<span class="what"><b>${esc(nameOf(a.did))}</b> <span class="h">${esc(handleOf(a.did))}</span></span></div>` +
    (r.text ? `<p class="text">${esc(r.text)}</p>` : '') +
    (img ? `<img class="pic" src="${esc(img.thumb)}" alt="${esc(img.alt || '')}"${ratio} decoding="async">` : '') +
    (ext ? `<p class="ext">${esc(ext.title || ext.uri)}</p>` : '') +
    (quote?.handle ? `<p class="ext">Quoting @${esc(quote.handle)}</p>` : '')
}

// ── The grid ─────────────────────────────────────────────────────────────

const N = 12
let cols = 3
let rows = 4
let ORDER = T.centerOut(cols, rows)
const cellEls = Array.from({ length: N }, (_, i) => {
  const b = document.createElement('button')
  b.type = 'button'
  b.className = 'cell empty'
  b.dataset.i = i
  b.disabled = true
  b.innerHTML = '<div class="card"></div>'
  gridEl.append(b)
  state.shown.push(null)
  return b
})

function renderCard(i, enter = false) {
  const el = cellEls[i]
  const card = el.firstElementChild
  const s = state.shown[i]
  el.classList.toggle('empty', !s)
  el.disabled = !s
  if (!s) {
    card.innerHTML = ''
    el.removeAttribute('aria-label')
    return
  }
  card.innerHTML = cardHtml(s.root)
  if (enter && !reduced.matches) {
    card.classList.remove('enter')
    void card.offsetWidth
    card.classList.add('enter')
  }
  fitCard(i)
  card.querySelectorAll('img').forEach((im) => im.complete || im.addEventListener('load', () => fitCard(i), { once: true }))
  labelCell(i)
}

// The whole post, shrunk to fit inside the ring: try a few widths, keep the one that shows it largest.
function fitCard(i) {
  const card = cellEls[i].firstElementChild
  if (!geo || !card.firstChild) return
  let best = { s: 0, w: 200 }
  for (const w of [120, 160, 200, 250, 310]) {
    card.style.width = w + 'px'
    const s = Math.min(geo.boxW / w, geo.boxH / card.offsetHeight)
    if (s > best.s) best = { s, w }
  }
  card.style.width = best.w + 'px'
  card.style.setProperty('--s', Math.min(best.s, 1.2).toFixed(4))
}

function labelCell(i) {
  const s = state.shown[i]
  if (!s) return
  const tree = state.trees.get(s.root)
  const post = tree?.post
  const text = post?.record?.text ? `: ${post.record.text.slice(0, 120)}` : ''
  const what = T.parseUri(s.root)?.collection === T.POST ? `${possessive(T.parseUri(s.root).did)} post${text}` : kindOf(s.root)
  const n = tree ? Math.max(tree.node.count, tree.node.children.length) : 0
  const lol = tree ? T.likesOnLikes(tree.node) : 0
  const next = tree && T.newestLike(tree.node, state.tau, state.me)
  const act = next ? ` Newest like: ${possessive(next.did)}. ${state.me ? (next.children.some((k) => k.did === state.me) ? 'You liked it; activate to take that back.' : 'Activate to like it.') : 'Sign in to like it.'}` : ''
  cellEls[i].setAttribute('aria-label', `${what}. ${plural(n, 'like')}${lol ? `, ${plural(lol, 'like')} on likes` : ''}.${act}`)
}

// Which things fill the grid at tau, and which cells changed.
function syncCells(now) {
  state.cells = T.assignCells(state.events, state.tau, ORDER)
  for (let i = 0; i < N; i++) {
    const root = state.cells[i]?.root ?? null
    const was = state.shown[i]
    if ((was?.root ?? null) === root) continue
    if (was) state.trees.get(was.root)?.seen.clear() // grows again if it comes back
    state.shown[i] = root ? { root, at: now } : null
    renderCard(i, true)
    if (!root) continue
    wantPost(root)
    setTimeout(() => state.shown[i]?.root === root && openTree(root), SETTLE)
  }
}

// ── Time: the scroll is the clock ────────────────────────────────────────

// The page scrolls one like at a time. At the bottom the grid is now; scrolling up replays it.
const maxScroll = () => Math.max(0, scroller.scrollHeight - scroller.clientHeight)
function tauNow() {
  const E = state.events.length
  if (!E || scroller.scrollTop >= maxScroll() - 1) return Infinity
  const k = Math.max(0, scroller.scrollTop / STEP)
  const i = Math.min(E - 1, Math.floor(k))
  const a = state.events[i].t
  const b = i + 1 < E ? state.events[i + 1].t : Date.now()
  return a + (b - a) * (k - i)
}

let changedQueued = false
function eventsChanged() {
  if (changedQueued) return
  changedQueued = true
  requestAnimationFrame(() => {
    changedQueued = false
    $('spacer').style.height = state.events.length * STEP + 'px'
    if (state.pinned) scroller.scrollTop = maxScroll()
    state.dirty = true
    railDirty = true
    requestDraw()
  })
}

scroller.addEventListener(
  'scroll',
  () => {
    state.pinned = scroller.scrollTop >= maxScroll() - 1
    requestDraw()
  },
  { passive: true },
)

// The bar at the side: where you are in the replay, with a mark for every like on a like.
let railDirty = true
function paintRail() {
  const canvas = rail.querySelector('canvas')
  const W = canvas.clientWidth
  const H = canvas.clientHeight
  if (!W || !H) return
  const dpr = Math.min(devicePixelRatio || 1, 2.5)
  canvas.width = Math.round(W * dpr)
  canvas.height = Math.round(H * dpr)
  const c = canvas.getContext('2d')
  c.setTransform(dpr, 0, 0, dpr, 0, 0)
  const col = palette()
  const E = state.events.length
  const x = W / 2
  c.strokeStyle = col.rule
  c.lineWidth = 1
  c.beginPath()
  c.moveTo(x, 0)
  c.lineTo(x, H)
  c.stroke()
  if (!E) return
  const y = (k) => Math.round((k / E) * H) + 0.5
  // A small tick every ten minutes, where the replay reaches it.
  const tenMin = 600e3
  let next = Math.ceil(state.events[0].t / tenMin) * tenMin
  c.beginPath()
  state.events.forEach((e, k) => {
    if (e.t < next) return
    c.moveTo(x - 3, y(k))
    c.lineTo(x + 3, y(k))
    next = Math.ceil((e.t + 1) / tenMin) * tenMin
  })
  c.stroke()
  // Likes on likes, and your likes.
  c.lineWidth = 1.5
  for (const [who, color, half] of [['tower', col.branch, 6], ['me', col.like, 8]]) {
    c.strokeStyle = color
    c.beginPath()
    state.events.forEach((e, k) => {
      if (who === 'tower' ? !e.tower : e.did !== state.me) return
      c.moveTo(x - half, y(k))
      c.lineTo(x + half, y(k))
    })
    c.stroke()
  }
}

function placeThumb() {
  const max = maxScroll()
  const f = max ? scroller.scrollTop / max : 1
  const live = state.tau === Infinity
  rail.style.setProperty('--f', f.toFixed(4))
  const when = live ? 'Now' : clock(state.tau)
  rail.querySelector('.when').textContent = when
  rail.setAttribute('aria-valuenow', Math.round(f * 100))
  rail.setAttribute('aria-valuetext', live ? 'Now' : `Rewound to ${when}`)
  $('now').hidden = live || !state.events.length
}

// Dragging the bar scrubs; so do the keys, a like at a time.
rail.addEventListener('pointerdown', (e) => {
  if (e.target.closest('#now')) return
  rail.setPointerCapture(e.pointerId)
  const go = (ev) => {
    const r = rail.getBoundingClientRect()
    scroller.scrollTop = Math.min(1, Math.max(0, (ev.clientY - r.top) / r.height)) * maxScroll()
  }
  go(e)
  rail.onpointermove = go
  rail.onpointerup = rail.onpointercancel = () => (rail.onpointermove = null)
})
rail.addEventListener('keydown', (e) => {
  const by = { ArrowUp: -STEP, ArrowDown: STEP, PageUp: -STEP * 20, PageDown: STEP * 20 }[e.key]
  if (by) scroller.scrollTop += by
  else if (e.key === 'Home') scroller.scrollTop = 0
  else if (e.key === 'End') scroller.scrollTop = maxScroll()
  else return
  e.preventDefault()
})
$('now').addEventListener('click', () => scroller.scrollTo({ top: maxScroll(), behavior: reduced.matches ? 'auto' : 'smooth' }))

// ── Drawing ──────────────────────────────────────────────────────────────

// The ring is a superellipse, round enough to read as a ring and square enough to hold a post.
const EXP = 3
const FIT = 2 ** (-1 / EXP) * 0.95 // the largest box, as a share of the inner ring, that sits inside it
const SE = (u) => Math.sign(u) * Math.abs(u) ** (2 / EXP)
let geo = null

function ringGeo(w, h) {
  const m = Math.min(w, h)
  const pfp = Math.round(Math.max(11, Math.min(26, m * 0.1)))
  const pad = pfp / 2 + 3
  const band = Math.max(14, m * 0.18)
  const ai = Math.max(8, w / 2 - pad - band)
  const bi = Math.max(8, h / 2 - pad - band)
  const at = (th, s) => [(ai + s * band) * SE(Math.cos(th)), (bi + s * band) * SE(Math.sin(th))]
  // Fractions of a turn as angles, so that equal fractions are equal lengths along the ring.
  const M = 720
  const cum = [0]
  let [px, py] = at(-Math.PI / 2, 0.5)
  for (let j = 1; j <= M; j++) {
    const [x, y] = at(-Math.PI / 2 + (2 * Math.PI * j) / M, 0.5)
    cum.push(cum[j - 1] + Math.hypot(x - px, y - py))
    ;[px, py] = [x, y]
  }
  const RES = 1024
  const inv = new Float64Array(RES + 1)
  for (let k = 0, j = 0; k <= RES; k++) {
    const target = (cum[M] * k) / RES
    while (j < M - 1 && cum[j + 1] < target) j++
    const frac = (target - cum[j]) / (cum[j + 1] - cum[j] || 1)
    inv[k] = -Math.PI / 2 + (2 * Math.PI * (j + frac)) / M
  }
  const point = (f, s) => {
    const x = (((f % 1) + 1) % 1) * RES
    const k = Math.min(RES - 1, Math.floor(x))
    return at(inv[k] + (inv[k + 1] - inv[k]) * (x - k), s)
  }
  return { w, h, m, pfp, band, ai, bi, boxW: 2 * FIT * ai, boxH: 2 * FIT * bi, point }
}

let colors = null
function palette() {
  if (!colors) {
    const cs = getComputedStyle(document.documentElement)
    const v = (k) => cs.getPropertyValue(k).trim()
    colors = { branch: v('--branch'), leaf: v('--leaf'), dot: v('--dot'), like: v('--like'), rule: v('--rule'), sheet: v('--sheet'), ink: v('--ink') }
  }
  return colors
}

const images = new Map()
function image(url) {
  let im = images.get(url)
  if (!im) {
    im = new Image()
    im.decoding = 'async'
    im.onload = requestDraw
    im.src = url
    images.set(url, im)
  }
  return im.complete && im.naturalWidth ? im : null
}

let raf = 0
function requestDraw() {
  if (!raf) raf = requestAnimationFrame(draw)
}
function draw(now) {
  raf = 0
  const tau = tauNow()
  if (tau !== state.tau || state.dirty) {
    state.tau = tau
    state.dirty = false
    syncCells(now)
    labelsDirty = true
  }
  if (railDirty) {
    railDirty = false
    paintRail()
  }
  placeThumb()
  if (paint(now)) requestDraw()
}
let labelsDirty = false
setInterval(() => {
  if (!labelsDirty) return
  labelsDirty = false
  state.shown.forEach((s, i) => s && labelCell(i))
}, 1000)

function paint(now) {
  const W = gridEl.clientWidth
  const H = gridEl.clientHeight
  if (!W || !H) return false
  const dpr = Math.min(devicePixelRatio || 1, 2.5)
  if (ink.width !== Math.round(W * dpr) || ink.height !== Math.round(H * dpr)) {
    ink.width = Math.round(W * dpr)
    ink.height = Math.round(H * dpr)
  }
  const w = W / cols
  const h = H / rows
  if (!geo || Math.abs(geo.w - w) > 0.5 || Math.abs(geo.h - h) > 0.5) {
    geo = ringGeo(w, h)
    state.shown.forEach((s, i) => s && fitCard(i))
  }
  const c = ink.getContext('2d')
  c.setTransform(dpr, 0, 0, dpr, 0, 0)
  c.clearRect(0, 0, W, H)
  const col = palette()
  // Crop marks where the cells meet, as on a sheet of specimens.
  c.strokeStyle = col.rule
  c.lineWidth = 1
  c.beginPath()
  for (let r = 1; r < rows; r++)
    for (let k = 1; k < cols; k++) {
      const x = Math.round(k * w) + 0.5
      const y = Math.round(r * h) + 0.5
      c.moveTo(x - 4, y)
      c.lineTo(x + 4, y)
      c.moveTo(x, y - 4)
      c.lineTo(x, y + 4)
    }
  c.stroke()
  let moving = false
  for (let i = 0; i < N; i++) {
    const s = state.shown[i]
    const tree = s && state.trees.get(s.root)
    if (!tree) continue
    const cx = (i % cols) * w + w / 2
    const cy = Math.floor(i / cols) * h + h / 2
    if (drawTree(c, tree, cx, cy, now, col)) moving = true
  }
  return moving
}

// One tree as a phylogeny round its thing: each like goes round the ring from the like it's on,
// then out. Returns true while anything is still growing.
function drawTree(c, tree, cx, cy, now, col) {
  const g = geo
  const lay = (tree.layout ??= T.layoutRing(tree.node))
  const step = Math.min(0.5, 1 / Math.max(1, lay.depth))
  const tau = state.tau
  const P = (f, s) => {
    const [x, y] = g.point(f, s)
    return [cx + x, cy + y]
  }
  const lw = Math.max(0.85, g.m / 150)
  let moving = false
  const visited = new Set()
  const grow = (n, d) => {
    visited.add(n)
    if (reduced.matches) return 1
    let at = tree.seen.get(n)
    if (at == null) tree.seen.set(n, (at = now))
    const k = Math.min(1, Math.max(0, (now - at - (d - 1) * 110) / 420))
    if (k < 1) moving = true
    return 1 - (1 - k) ** 3
  }
  const arc = (f1, f2, s) => {
    const n = Math.max(2, Math.ceil(Math.abs(f2 - f1) * 240))
    for (let i = 0; i <= n; i++) {
      const [x, y] = P(f1 + ((f2 - f1) * i) / n, s)
      if (i) c.lineTo(x, y)
      else c.moveTo(x, y)
    }
  }
  const spoke = (f, s1, s2) => {
    const [x1, y1] = P(f, s1)
    const [x2, y2] = P(f, s2)
    c.moveTo(x1, y1)
    c.lineTo(x2, y2)
  }
  c.lineCap = 'round'
  c.lineJoin = 'round'

  // The ring the thing sits in.
  c.strokeStyle = col.rule
  c.lineWidth = lw * 0.8
  c.beginPath()
  arc(0, 1, 0)
  c.stroke()

  // Likes known only by count: a fringe at the start of the turn, before every like we know.
  if (lay.unknown && lay.reserve > 0) {
    const k = Math.min(lay.unknown, Math.max(6, Math.round(lay.reserve * 150)))
    c.strokeStyle = col.dot
    c.globalAlpha = 0.75
    c.beginPath()
    for (let j = 0; j < k; j++) spoke((lay.reserve * (j + 0.5)) / k, 0, step * (0.3 + 0.08 * ((j * 7) % 4)))
    c.stroke()
    c.globalAlpha = 1
  }

  // The likes we know, as they stood at tau.
  const tips = []
  const faces = []
  c.strokeStyle = col.branch
  c.lineWidth = lw
  c.beginPath()
  const walk = (n) => {
    const p = lay.pos.get(n)
    if (!p) return
    const s0 = p.d * step
    let lo = p.f
    let hi = p.f
    for (const k of n.children) {
      if (k.t > tau) continue
      const q = lay.pos.get(k)
      if (!q) continue
      const gk = grow(k, q.d)
      if (gk < 1) {
        // Round the ring first, then out.
        const ga = Math.min(1, gk / 0.4)
        const gs = Math.max(0, (gk - 0.4) / 0.6)
        arc(p.f, p.f + (q.f - p.f) * ga, s0)
        if (gs > 0) spoke(q.f, s0, s0 + step * gs)
        continue
      }
      lo = Math.min(lo, q.f)
      hi = Math.max(hi, q.f)
      spoke(q.f, s0, s0 + step)
      const up = k.children.some((x) => x.t <= tau)
      if (up) walk(k)
      else tips.push(k)
      if (k.did && hangs(k.did, tree)) faces.push({ n: k, q, up })
    }
    if (hi > lo) arc(lo, hi, s0)
  }
  walk(tree.node)
  c.stroke()
  for (const n of tree.seen.keys()) if (!visited.has(n)) tree.seen.delete(n)

  c.fillStyle = col.leaf
  for (const n of tips) {
    const q = lay.pos.get(n)
    const [x, y] = P(q.f, q.d * step)
    c.beginPath()
    c.arc(x, y, lw * 1.25, 0, Math.PI * 2)
    c.fill()
  }

  // The like a tap would like, lit with the likes it stands on, down to the ring.
  const next = T.newestLike(tree.node, tau, state.me)
  const nq = next && lay.pos.get(next)
  if (nq && visited.has(next) && (reduced.matches || now - tree.seen.get(next) > 420 + (nq.d - 1) * 110)) {
    c.strokeStyle = col.like
    c.lineWidth = lw * 2
    c.beginPath()
    for (let n = next; n !== tree.node; ) {
      const q = lay.pos.get(n)
      const p = lay.pos.get(q.parent)
      if (q.parent !== tree.node) arc(p.f, q.f, p.d * step)
      spoke(q.f, p.d * step, q.d * step)
      n = q.parent
    }
    c.stroke()
    const [x, y] = P(nq.f, nq.d * step)
    c.fillStyle = col.like
    c.beginPath()
    c.arc(x, y, lw * 2.2, 0, Math.PI * 2)
    c.fill()
    if (!faces.some((x) => x.n === next)) faces.push({ n: next, q: nq, up: next.children.some((x) => x.t <= tau) })
    want(next.did)
  }

  // Faces at the ends of their likes: the next like first, then yours, then the newest.
  const r = g.pfp / 2
  const placed = []
  faces.sort((a, b) => (b.n === next) - (a.n === next) || (b.n.did === state.me) - (a.n.did === state.me) || b.n.t - a.n.t)
  for (const { n, q, up } of faces.slice(0, 14)) {
    const [tx, ty] = g.point(q.f, q.d * step)
    const len = Math.hypot(tx, ty) || 1
    let [dx, dy] = [tx / len, ty / len]
    // A like with likes on it keeps its tower clear: its face sits beside the twig, not on it.
    if (up) [dx, dy] = [-dy, dx]
    const x = cx + tx + dx * (r + 1.5)
    const y = cy + ty + dy * (r + 1.5)
    const key = n === next || n.did === state.me
    if (!key && placed.some((o) => Math.hypot(o.x - x, o.y - y) < r * 1.5)) continue
    if (placed.length >= 9 && !key) continue
    placed.push({ x, y })
    face(c, n.did, x, y, r, n === next ? col.like : n.did === state.me ? col.like : null, col)
  }
  return moving
}

function face(c, did, x, y, r, ring, col) {
  const p = state.people.get(did)
  const im = shows(p) && p.avatar ? image(p.avatar) : null
  c.save()
  c.beginPath()
  c.arc(x, y, r, 0, Math.PI * 2)
  if (im) {
    c.clip()
    c.drawImage(im, x - r, y - r, r * 2, r * 2)
  } else {
    c.fillStyle = col.leaf
    c.fill()
  }
  c.restore()
  c.lineWidth = ring ? 1.75 : 1
  c.strokeStyle = ring || col.sheet
  c.beginPath()
  c.arc(x, y, r + (ring ? 1.25 : 0.5), 0, Math.PI * 2)
  c.stroke()
  if (!p) want(did)
}

// ── The one thing you can do ─────────────────────────────────────────────

// Note what the cell held when the finger went down, so a cell that changes under it can't
// turn the tap into a like on something else.
let press = null
gridEl.addEventListener('pointerdown', (e) => {
  const el = e.target.closest('.cell')
  if (!el) return
  const i = +el.dataset.i
  const s = state.shown[i]
  const tree = s && state.trees.get(s.root)
  press = s ? { i, root: s.root, at: s.at, next: tree && T.newestLike(tree.node, state.tau, state.me)?.uri } : null
})
gridEl.addEventListener('click', (e) => {
  const el = e.target.closest('.cell')
  if (!el || el.disabled) return
  const i = +el.dataset.i
  tap(i, press?.i === i ? press : null)
  press = null
})

function lift(i) {
  const el = cellEls[i]
  el.classList.remove('lit')
  void el.offsetWidth
  el.classList.add('lit')
  clearTimeout(el._lit)
  el._lit = setTimeout(() => el.classList.remove('lit'), 1400)
}

function tap(i, held) {
  const s = state.shown[i]
  if (!s) return
  lift(i)
  if (held && held.root !== s.root) return status('That one changed as you tapped it. Nothing was liked.', 4000)
  if ((held?.at ?? s.at) > performance.now() - FRESH) return status('That one had only just arrived. Tap again to like its newest like.', 4000)
  if (!state.me) {
    openAbout(true, true)
    return status('Sign in to like a like.', 5000)
  }
  const tree = state.trees.get(s.root)
  const target = (held?.next && tree.index.get(held.next)) || T.newestLike(tree.node, state.tau, state.me)
  if (!target) return status('No likes to like here yet.', 4000)
  toggleLike(tree, target)
}

async function toggleLike(tree, target) {
  if (tree.busy) return
  const mine = target.children.find((k) => k.did === state.me)
  tree.busy = true
  try {
    if (mine) {
      unhang(tree, mine)
      status(`You took back your like on ${possessive(target.did)} like.`, 4000)
      await state.agent.com.atproto.repo.deleteRecord({ repo: state.me, collection: T.LIKE, rkey: mine.rkey })
    } else {
      const rec = await net.getRecord(target.uri)
      if (!rec?.cid) throw new Error('that like is gone')
      const node = T.makeNode(T.likeUri(state.me, 'pending'), { t: Date.now(), pending: true })
      target.children.push(node)
      target.count = Math.max(target.count + 1, target.children.length)
      changed(tree)
      status(state.tau === Infinity ? `You liked ${possessive(target.did)} like.` : `You liked ${possessive(target.did)} like. Your like is in the present, at the bottom.`, 4000)
      const { data } = await state.agent.com.atproto.repo.createRecord({
        repo: state.me,
        collection: T.LIKE,
        record: { $type: T.LIKE, subject: { uri: target.uri, cid: rec.cid }, createdAt: new Date().toISOString() },
      })
      Object.assign(node, T.makeNode(data.uri, { t: node.t }), { children: node.children, pending: false })
      tree.index.set(data.uri, node)
      net.knowRecord(data.uri, data.cid, { subject: { uri: target.uri, cid: rec.cid } })
    }
  } catch (e) {
    status(`That didn’t take: ${e.message}`, 6000)
    target.children = target.children.filter((k) => !k.pending)
  }
  tree.busy = false
  changed(tree)
  labelsDirty = true
}

// ── The first tower, for anyone not looking through someone's eyes ──────

async function showDemo() {
  status('')
  openAbout(true)
  const gen = state.generation
  try {
    const tower = await T.walkTower(DEMO.like, net.getLike)
    const p = T.parseUri(DEMO.like)
    await learn([p.did, ...tower.path.map((u) => T.parseUri(u).did)])
    if (gen !== state.generation) return
    arrive({ uri: DEMO.like, did: p.did, t: T.likeTime(p.rkey) }, gen)
  } catch (e) {
    status(`Couldn’t read the first tower: ${e.message}`)
  }
}

// ── Account ──────────────────────────────────────────────────────────────

function renderAccount() {
  const a = $('account')
  // Only the name gives way on a narrow screen; the buttons stay whole.
  if (state.me) a.innerHTML = `<span class="as"><b>${esc(handleOf(state.me))}</b></span><button type="button" class="link" data-do="signout">Sign out</button>`
  else if (state.viewer) a.innerHTML = `<span class="as"><span class="pre">Looking as </span><b>${esc(handleOf(state.viewer))}</b></span><button type="button" class="link" data-do="signin">Sign in</button><button type="button" class="link" data-do="stop">Stop</button>`
  else a.innerHTML = `<button type="button" class="link" data-do="signin">Sign in</button>`
  $('signin').hidden = !!state.me
  $('signin-note').hidden = !state.authError
}

// Focus goes to the handle only when someone asked to sign in: on a phone it brings up the keyboard.
function openAbout(open, focus = false) {
  $('about').hidden = !open
  $('about-open').setAttribute('aria-expanded', String(open))
  if (open && focus && !state.me) setTimeout(() => $('handle').focus({ preventScroll: true }), 0)
}
$('about-open').addEventListener('click', () => openAbout($('about').hidden))
$('about-close').addEventListener('click', () => openAbout(false))

$('account').addEventListener('click', async (e) => {
  const what = e.target.closest('[data-do]')?.dataset.do
  if (what === 'signin') openAbout(true, true)
  if (what === 'signout') {
    const s = state.session
    await setSession(null)
    try {
      await s?.signOut()
    } catch {}
  }
  if (what === 'stop') {
    history.replaceState(null, '', location.pathname)
    look(null)
  }
})

$('signin').addEventListener('submit', async (e) => {
  e.preventDefault()
  const h = String(new FormData(e.target).get('handle') || '').trim().replace(/^@/, '')
  if (!h) return
  if (e.submitter?.value === 'look') {
    try {
      const did = await net.resolveHandle(h)
      history.replaceState(null, '', `?as=${encodeURIComponent(h)}`)
      await look(did)
    } catch (err) {
      status(`Couldn’t find ${h}: ${err.message}`)
    }
    return
  }
  if (!state.client) return status('Sign-in is still loading. Try again in a moment.')
  try {
    await state.client.signIn(h) // leaves for the sign-in page; returns here when it's done
  } catch (err) {
    status(`Sign-in failed: ${err.message}`)
  }
})

let Agent
async function setSession(session) {
  if (session) Agent ??= (await import('../library/vendor/atproto-api.js')).Agent
  state.session = session
  state.agent = session ? new Agent(session) : null
  state.me = session?.did ?? null
  renderAccount()
  const as = new URLSearchParams(location.search).get('as')
  if (state.me) return look(state.me)
  if (as) {
    try {
      return look(await net.resolveHandle(as))
    } catch (e) {
      status(`Couldn’t find ${as}: ${e.message}`)
    }
  }
  return look(null)
}

async function initAuth() {
  try {
    const { BrowserOAuthClient } = await import('../library/vendor/oauth-client-browser.js')
    let clientId = new URL('client-metadata.json', location.href).href
    if (['127.0.0.1', '[::1]', 'localhost'].includes(location.hostname)) {
      // Development: atproto's loopback client needs no hosted metadata.
      const host = location.hostname === 'localhost' ? '127.0.0.1' : location.hostname
      const redirect = `http://${host}:${location.port}${location.pathname}`
      clientId = `http://localhost?redirect_uri=${encodeURIComponent(redirect)}&scope=${encodeURIComponent(SCOPE)}`
    }
    state.client = await BrowserOAuthClient.load({
      clientId,
      handleResolver: HANDLE_RESOLVER,
      onSessionDeleted: (sub) => sub === state.me && setSession(null),
    })
    const r = await state.client.init()
    return r?.session ?? null
  } catch {
    state.authError = true
    return null
  }
}

// ── Page ─────────────────────────────────────────────────────────────────

let statusTimer = 0
function status(text, ms = 0) {
  $('status').textContent = text
  clearTimeout(statusTimer)
  if (ms) statusTimer = setTimeout(() => ($('status').textContent = ''), ms)
}
function throttle(fn, ms) {
  let last = 0
  return (...a) => {
    const now = Date.now()
    if (now - last >= ms) {
      last = now
      fn(...a)
    }
  }
}

// Three across and four down when the screen is tall; four across and three down when it's wide.
function shape() {
  const tall = field.clientHeight >= field.clientWidth
  const [c, r] = tall ? [3, 4] : [4, 3]
  if (c !== cols) {
    cols = c
    rows = r
    ORDER = T.centerOut(cols, rows)
    state.dirty = true
  }
  gridEl.style.setProperty('--cols', cols)
  gridEl.style.setProperty('--rows', rows)
  geo = null
  railDirty = true
  if (state.pinned) scroller.scrollTop = maxScroll()
  requestDraw()
}
new ResizeObserver(shape).observe(field)
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
  colors = null
  railDirty = true
  requestDraw()
})

shape()
renderAccount()
initAuth().then(setSession)
