// Like tower: Bluesky, but every post is a like, and the only thing you can do is like a like.
//
// The feed is the likes made by the people you follow: the last hour or three, replayed from
// Jetstream, then new ones as they're made. Likes on the same thing share a card. Each card
// draws the whole tree of likes growing from the thing at the bottom of the tower (its root),
// with likes on likes as smaller trees on their twigs, and your moots hanging from it.
// The page stores nothing. The only record it writes is a like, in your own account.

import * as T from './tower.js'
import * as net from './net.js'

// How far back the feed starts. Jetstream replays history at a fixed pace whoever you follow, so
// a long window is a long wait: one hour for people who follow many, three for those who follow few.
const hoursFor = (follows) => (follows >= 300 ? 1 : 3)
const lastHours = (h) => (h === 1 ? 'the last hour' : `the last ${h} hours`)
const PAGE = 12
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

const state = {
  client: null,
  session: null,
  agent: null,
  me: null, // the signed-in DID: the only one who can like
  viewer: null, // whose follows the feed is made of (me, or a handle someone looks as)
  people: new Map(), // did -> { did, handle, name, avatar, hidden }
  follows: new Set(),
  moots: new Set(),
  blocked: new Set(), // both ways, for the viewer
  feed: new T.Feed(),
  trees: new Map(), // root uri -> tree
  posts: new Map(), // root uri -> post view | null
  stream: null,
  live: false,
  shown: 0,
  fresh: 0,
  generation: 0, // bumped when the viewer changes, so late answers for the old one are dropped
}

// ── Words ────────────────────────────────────────────────────────────────

const nameOf = (did) => {
  const p = state.people.get(did)
  if (!p || (p.hidden && !state.me)) return 'someone'
  return p.name || '@' + p.handle
}
const handleOf = (did) => {
  const p = state.people.get(did)
  return p && !(p.hidden && !state.me) ? '@' + p.handle : 'someone'
}
const possessive = (did) => (did === state.me ? 'your' : nameOf(did) === 'someone' ? "someone's" : nameOf(did) + '’s')
function ago(ms) {
  const s = Math.max(0, (Date.now() - ms) / 1000)
  if (s < 60) return 'now'
  if (s < 3600) return Math.floor(s / 60) + 'm'
  if (s < 86400) return Math.floor(s / 3600) + 'h'
  if (s < 86400 * 30) return Math.floor(s / 86400) + 'd'
  return new Date(ms).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })
}
const plural = (n, one, many = one + 's') => `${n.toLocaleString()} ${n === 1 ? one : many}`
const KINDS = {
  'app.bsky.feed.post': 'a post',
  'app.bsky.feed.generator': 'a feed',
  'app.bsky.graph.list': 'a list',
  'app.bsky.graph.starterpack': 'a starter pack',
  'app.bsky.labeler.service': 'a labeler',
  'app.bsky.feed.like': 'a like',
}
const kindOf = (uri) => KINDS[T.parseUri(uri)?.collection] || 'a record'

function bskyLink(uri) {
  const p = T.parseUri(uri)
  if (!p) return null
  const base = `https://bsky.app/profile/${p.did}`
  if (p.collection === 'app.bsky.feed.post') return `${base}/post/${p.rkey}`
  if (p.collection === 'app.bsky.feed.generator') return `${base}/feed/${p.rkey}`
  if (p.collection === 'app.bsky.graph.list') return `${base}/lists/${p.rkey}`
  return base
}

function avatar(did, cls = 'av') {
  const p = state.people.get(did)
  if (p?.avatar && !(p.hidden && !state.me)) return `<img class="${cls}" src="${esc(p.avatar)}" alt=""${cls === 'ball' ? '' : ' loading="lazy"'} decoding="async">`
  const letter = p && !(p.hidden && !state.me) ? (p.name || p.handle || '?').trim()[0] : ''
  return `<span class="${cls} blank" aria-hidden="true">${esc(letter.toUpperCase())}</span>`
}

const HEART = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.3s-7.1-4.4-9.2-8.6C1.2 8.4 3 4.9 6.5 4.6c2.2-.2 4 1.1 5.5 3 1.5-1.9 3.3-3.2 5.5-3 3.5.3 5.3 3.8 3.7 7.1-2.1 4.2-9.2 8.6-9.2 8.6z"/></svg>'

// ── People ───────────────────────────────────────────────────────────────

async function learn(dids) {
  const want = [...new Set(dids)].filter((d) => d && !state.people.has(d))
  if (!want.length) return
  try {
    for (const p of await net.getProfiles(want)) state.people.set(p.did, p)
  } catch {}
}

// The viewer's follows, moots and blocks; then the stream of their follows' likes.
async function look(viewer) {
  const gen = ++state.generation
  state.stream?.close()
  Object.assign(state, { viewer, follows: new Set(), moots: new Set(), blocked: new Set(), feed: new T.Feed(), trees: new Map(), live: false, shown: 0, fresh: 0 })
  $('feed').innerHTML = ''
  $('more').hidden = true
  $('fresh').hidden = true
  if (!viewer) return showDemo()
  status(`Finding who ${state.me === viewer ? 'you follow' : 'they follow'}…`)
  try {
    const prof = await net.getProfile(viewer)
    state.people.set(viewer, net.person(prof))
    renderAccount()
    const follows = await net.getFollows(viewer, (n) => gen === state.generation && status(`Finding who ${state.me === viewer ? 'you follow' : 'they follow'}… ${n.toLocaleString()}`))
    if (gen !== state.generation) return
    follows.forEach((p) => {
      state.people.set(p.did, p)
      state.follows.add(p.did)
    })
    status('Finding your moots…')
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
  const HOURS = hoursFor(state.follows.size)
  state.hours = HOURS
  const since = Date.now() - HOURS * 3600e3
  let read = 0
  const who = state.me === viewer ? 'you follow' : `@${state.people.get(viewer)?.handle} follows`
  status(`Reading ${lastHours(HOURS)} of likes from the ${plural(state.follows.size, 'person', 'people')} ${who}…`)
  const tick = throttle((ms) => {
    if (!state.live) status(`Reading ${lastHours(HOURS)} of likes · ${new Date(ms).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })} · ${plural(read, 'like')}`)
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
      // Give towers still being walked a moment to land.
      setTimeout(() => {
        if (gen !== state.generation) return
        renderMore(true)
        status(`${plural(state.feed.size, 'like')} since ${new Date(since).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}, from ${plural(state.follows.size, 'person', 'people')} ${who}. New ones arrive as they’re made.`)
      }, 600)
    },
    onTrouble: () => status('The stream of likes keeps dropping. Still trying.'),
  })
}

// A like from the stream: find the bottom of its tower, then file it under that root.
async function arrive(like, gen) {
  if (state.blocked.has(like.did)) return
  // Accounts that ask not to be shown to people who aren't signed in stay out of a feed seen
  // signed out. Their likes are still in the trees, as leaves with no name.
  if (!state.me && state.people.get(like.did)?.hidden) return
  let tower
  try {
    tower = await T.walkTower(like.uri, net.getLike)
  } catch {
    return
  }
  if (gen !== state.generation) return
  if (tower.path.some((u) => state.blocked.has(T.parseUri(u).did)) || state.blocked.has(T.parseUri(tower.root)?.did)) return
  const card = state.feed.add(like, tower.root, tower.path)
  if (!card) return
  const tree = state.trees.get(tower.root)
  if (tree?.loaded) {
    T.graft(tree.node, tower.path, tree.index)
    tree.layout = null
    drawCard(card)
  }
  if (state.live) {
    const el = sheetOf(card.root)
    if (el) refreshByline(card, el)
    if (!el || el !== $('feed').firstElementChild) {
      state.fresh++
      $('fresh').hidden = false
      $('fresh').textContent = `${plural(state.fresh, 'new like')}`
    }
  }
}

function depart(uri) {
  const root = state.feed.where.get(uri)
  state.feed.remove(uri)
  const tree = root && state.trees.get(root)
  if (!tree?.loaded) return
  const n = tree.index.get(uri)
  if (!n) return
  for (const p of tree.index.values()) {
    const i = p.children.indexOf(n)
    if (i >= 0) {
      p.children.splice(i, 1)
      p.count = Math.max(0, p.count - 1)
    }
  }
  tree.index.delete(uri)
  tree.layout = null
  const card = state.feed.cards.get(root)
  if (card) drawCard(card)
}

// ── Feed ─────────────────────────────────────────────────────────────────

const sheetOf = (root) => [...$('feed').children].find((el) => el.dataset.root === root)

function renderMore(fromTop = false) {
  const cards = state.feed.ordered()
  if (fromTop) {
    $('feed').innerHTML = ''
    state.shown = 0
    state.fresh = 0
    $('fresh').hidden = true
  }
  if (!cards.length) {
    $('feed').innerHTML = `<p class="empty">No likes from ${state.me === state.viewer ? 'the people you follow' : 'the people they follow'} in ${lastHours(state.hours)}. New ones will grow here as they’re made.</p>`
    return
  }
  $('feed').querySelector('.empty')?.remove()
  const next = cards.slice(state.shown, state.shown + PAGE)
  state.shown += next.length
  for (const card of next) $('feed').append(sheet(card))
  $('more').hidden = state.shown >= cards.length
  hydratePosts(next.map((c) => c.root))
}

async function hydratePosts(roots) {
  const want = roots.filter((r) => !state.posts.has(r) && T.parseUri(r)?.collection === T.POST)
  roots.filter((r) => T.parseUri(r)?.collection !== T.POST).forEach((r) => state.posts.set(r, null))
  await learn(roots.map((r) => T.parseUri(r)?.did))
  if (want.length) {
    try {
      const got = await net.getPosts(want)
      want.forEach((r) => state.posts.set(r, got.get(r) || null))
    } catch {
      want.forEach((r) => state.posts.set(r, undefined))
    }
  }
  for (const r of roots) {
    const el = sheetOf(r) || (r === DEMO.root && document.querySelector('.sheet.demo'))
    if (el) el.querySelector('.root').innerHTML = rootLabel(r)
  }
}

function sheet(card, extra = '') {
  const el = document.createElement('article')
  el.className = 'sheet' + extra
  el.dataset.root = card.root
  el.innerHTML = `
    <p class="byline"></p>
    <div class="plate">
      <div class="tree" role="img"><canvas></canvas><div class="orns"></div></div>
      <div class="label"><p class="tag">Root</p><div class="root">${rootLabel(card.root)}</div><p class="meta"></p></div>
    </div>
    <div class="act" hidden></div>`
  refreshByline(card, el)
  watch(el)
  return el
}

function refreshByline(card, el) {
  const { like, path } = T.lead(card)
  const others = new Set(card.likes.map((x) => x.like.did))
  others.delete(like.did)
  const under = path.length >= 2 ? path[path.length - 2] : null
  const what = under ? `${under === state.me ? 'your' : possessive(T.parseUri(under).did)} like` : `${kindOf(card.root)}${T.parseUri(card.root).did === state.me ? ' of yours' : ''}`
  const follow = state.viewer && state.viewer !== state.me ? 'they follow' : 'you follow'
  const more = others.size ? ` <span class="also">and ${plural(others.size, 'other')} ${follow}</span>` : ''
  el.querySelector('.byline').innerHTML = `${avatar(like.did)}<span class="what"><b>${esc(like.did === state.me ? 'You' : nameOf(like.did))}</b>${more} liked ${esc(what)}</span> <time datetime="${new Date(like.t).toISOString()}">${ago(like.t)}</time>`
}

function rootLabel(uri) {
  const p = T.parseUri(uri)
  const post = state.posts.get(uri)
  if (p?.collection === T.LIKE) return `<p class="gone">A like that was taken back. The tower now starts here.</p>`
  if (p?.collection === T.POST && post === null) return `<p class="gone">This post is gone, or can’t be shown here.</p>`
  if (p?.collection === T.POST && post) {
    const a = post.author
    if (!state.people.has(a.did)) state.people.set(a.did, net.person(a))
    const r = post.record || {}
    const img = post.embed?.images?.[0] || post.embed?.media?.images?.[0]
    const ext = post.embed?.external || post.embed?.media?.external
    const text = r.text ? `<p class="text">${esc(r.text)}</p>` : ''
    const media = img ? `<img class="pic" src="${esc(img.thumb)}" alt="${esc(img.alt || '')}" loading="lazy">` : ext ? `<p class="ext">${esc(ext.title || ext.uri)}</p>` : ''
    return `<div class="who">${avatar(a.did)}<span class="what"><b>${esc(nameOf(a.did))}</b> <span class="h">${esc(handleOf(a.did))}</span></span></div>
      <div class="body">${text}${media}</div>
      <a class="open" href="${esc(bskyLink(uri))}" target="_blank" rel="noopener">Open on Bluesky</a>`
  }
  if (p?.collection === T.POST) return `<p class="gone">Reading the post…</p>`
  const link = bskyLink(uri)
  return `<p class="other">${esc(kindOf(uri))} by ${esc(handleOf(p?.did))}${link ? ` · <a class="open" href="${esc(link)}" target="_blank" rel="noopener">Open on Bluesky</a>` : ''}</p>`
}

// ── Trees ────────────────────────────────────────────────────────────────

const seen = new IntersectionObserver(
  (entries) => {
    for (const e of entries) {
      if (!e.isIntersecting) continue
      seen.unobserve(e.target)
      const card = cardOf(e.target)
      if (card) openTree(card)
    }
  },
  { rootMargin: '300px 0px' },
)
const watch = (el) => seen.observe(el)
const cardOf = (el) => (el.classList.contains('demo') ? state.demo : state.feed.cards.get(el.dataset.root))

function treeOf(root) {
  if (!state.trees.has(root)) {
    const node = T.makeNode(root)
    state.trees.set(root, { root, node, index: T.indexTree(node), loaded: false, loading: null, layout: null, selected: null, grown: false })
  }
  return state.trees.get(root)
}

// Whose avatars hang on a tree: your moots, you, and the people you follow whose likes this card
// is about. With nobody looking (the first tower), everyone on a small tree.
function hangs(did, card) {
  if (state.blocked.has(did)) return false
  const p = state.people.get(did)
  if (!p || (p.hidden && !state.me)) return false
  if (!state.viewer) return true
  return state.moots.has(did) || did === state.viewer || did === state.me || card.likes.some((x) => x.like.did === did)
}

async function openTree(card) {
  const tree = treeOf(card.root)
  if (!tree.loading) tree.loading = loadTree(tree, card)
  drawCard(card) // "Reading the tree…" until the first likes are in; then it grows
  await tree.loading
  drawCard(card)
}

async function loadTree(tree, card) {
  const gen = state.generation
  const root = tree.node
  const add = (parent, like) => {
    let n = tree.index.get(like.uri)
    if (!n) {
      n = T.makeNode(like.uri)
      tree.index.set(like.uri, n)
    }
    if (!parent.children.includes(n)) parent.children.push(n)
    return n
  }
  card.likes.forEach(({ path }) => T.graft(root, path, tree.index))
  try {
    const { total, likes } = await net.likesOn(card.root, 300)
    root.count = Math.max(total, root.children.length)
    likes.forEach((l) => add(root, l))
    // Past the newest few hundred, ask only about the people who'd hang on it.
    const close = [...new Set([...state.moots, state.viewer, state.me])].filter(Boolean)
    if (total > likes.length && close.length) (await net.likesBy(card.root, close)).forEach((l) => add(root, l))
    tree.loaded = true
    tree.layout = null
    if (gen !== state.generation) return
    drawCard(card)
    // Likes on likes. On a small tree, look at every like; on a big one, at the likes of the
    // people who hang on it and the likes this card is about.
    const onPath = new Set(card.likes.flatMap((x) => x.path))
    const small = root.children.length <= 24
    const first = root.children.filter((n) => small || onPath.has(n.uri) || hangs(n.did, card))
    let budget = 60
    const climb = async (nodes) => {
      const found = []
      await Promise.all(
        nodes.map(async (n) => {
          if (budget-- <= 0) return
          const { total: c, likes: on } = await net.likesOn(n.uri, 100)
          n.count = Math.max(c, n.children.length)
          on.forEach((l) => found.push(add(n, l)))
          n.children.forEach((k) => found.includes(k) || found.push(k))
        }),
      )
      if (found.length && budget > 0) await climb(found)
    }
    await climb(first)
  } catch (e) {
    tree.error = e.message
  }
  tree.loaded = true
  tree.layout = null
  await learn([...tree.index.values()].map((n) => n.did).filter((d) => d && (!state.viewer || state.moots.has(d) || state.follows.has(d) || root.children.length <= 40)))
}

function drawCard(card) {
  const el = card === state.demo ? document.querySelector('.sheet.demo') : sheetOf(card.root)
  if (!el) return
  const tree = treeOf(card.root)
  if (!tree.layout) tree.layout = T.layoutTree(tree.node)
  if (!tree.selected || !tree.index.has(tree.selected)) tree.selected = T.lead(card).like.uri
  const n = tree.node
  const lol = T.likesOnLikes(n)
  el.querySelector('.meta').textContent = tree.loaded
    ? `${plural(n.count, 'like')}${lol ? `, ${plural(lol, 'like')} on likes` : ''}${T.height(n) > 1 ? `, ${T.height(n)} storeys at the tallest` : ''}`
    : 'Reading the tree…'
  const moots = [...new Set([...tree.index.values()].map((x) => x.did))].filter((d) => d && d !== n.did && hangs(d, card))
  el.querySelector('.tree').setAttribute(
    'aria-label',
    `A tree of ${plural(n.count, 'like')} growing from ${kindOf(card.root)}${lol ? `, ${plural(lol, 'like')} on likes` : ''}.` +
      (moots.length ? ` Hanging on it: ${moots.slice(0, 12).map(nameOf).join(', ')}${moots.length > 12 ? ` and ${moots.length - 12} more` : ''}.` : ''),
  )
  if (tree.loaded) {
    // A sapling doesn't need a tall sheet.
    el.querySelector('.tree').style.aspectRatio = n.count <= 2 && T.height(n) <= 2 ? '2 / 1' : n.count <= 12 ? '4 / 3' : ''
    paint(el, card, tree)
  }
  renderAct(el, card, tree)
}

// The colors come from the page's CSS, so the tree follows the light and dark themes.
function palette() {
  const cs = getComputedStyle(document.documentElement)
  const v = (k) => cs.getPropertyValue(k).trim()
  return { branch: v('--branch'), leaf: v('--leaf'), dot: v('--dot'), like: v('--like'), strip: v('--strip'), rule: v('--rule') }
}

function paint(el, card, tree, t = null) {
  const box = el.querySelector('.tree')
  const canvas = box.querySelector('canvas')
  const W = box.clientWidth
  const H = box.clientHeight
  if (!W || !H) return
  const dpr = Math.min(devicePixelRatio || 1, 2.5)
  if (canvas.width !== Math.round(W * dpr) || canvas.height !== Math.round(H * dpr)) {
    canvas.width = Math.round(W * dpr)
    canvas.height = Math.round(H * dpr)
  }
  const lay = (tree.layout ??= T.layoutTree(tree.node))
  const b = lay.bounds
  const s = Math.min((W / 2 - 22) / Math.max(-b.minX, b.maxX, 0.3), (H - 40) / Math.max(-b.minY, 0.45), H * 0.42, W * 0.2)
  const ox = W / 2
  const oy = H - 1
  const X = (x) => ox + x * s
  const Y = (y) => oy + y * s
  const c = canvas.getContext('2d')
  c.setTransform(dpr, 0, 0, dpr, 0, 0)
  c.clearRect(0, 0, W, H)
  const col = palette()
  const count = Math.max(tree.node.count, 1)
  const trunk = Math.min(9, 1.6 + 2.1 * Math.log10(1 + count)) * Math.min(1.15, Math.max(0.7, s / (H * 0.2)))
  const W0 = lay.segs[0].weight
  const widthOf = (sg) => Math.max(0.6, trunk * Math.sqrt(sg.weight / W0))

  // Growth: each storey of stems starts when the one below it is done.
  const grow = t == null ? 1 : t
  const D = lay.depth + 1
  const part = (sg) => Math.max(0, Math.min(1, grow * D - sg.depth))

  c.lineCap = 'round'
  c.strokeStyle = col.branch
  for (const sg of lay.segs) {
    const f = part(sg)
    if (!f) continue
    c.lineWidth = widthOf(sg)
    c.beginPath()
    c.moveTo(X(sg.x1), Y(sg.y1))
    c.lineTo(X(sg.x1 + (sg.x2 - sg.x1) * f), Y(sg.y1 + (sg.y2 - sg.y1) * f))
    c.stroke()
  }
  // Foliage: likes known only by count.
  if (lay.dots.length && grow > 0.6) {
    c.fillStyle = col.dot
    c.globalAlpha = Math.min(1, (grow - 0.6) / 0.4) * 0.6
    const r = lay.dots.length > 400 ? 0.8 : 1.1
    for (const [x, y] of lay.dots) {
      c.beginPath()
      c.arc(X(x), Y(y), r, 0, Math.PI * 2)
      c.fill()
    }
    c.globalAlpha = 1
  }
  // Leaves: one for every like we know.
  const leafLen = Math.max(2.2, Math.min(5, s * 0.06))
  c.fillStyle = col.leaf
  for (const lf of lay.leaves) {
    if (part(lay.segs[lf.seg]) < 1) continue
    c.save()
    c.translate(X(lf.x), Y(lf.y))
    c.rotate(lf.angle)
    c.beginPath()
    c.ellipse(leafLen * 0.6, 0, leafLen, leafLen * 0.42, 0, 0, Math.PI * 2)
    c.fill()
    c.restore()
  }
  // The selected like, lit from the root up.
  const sel = lay.leaves.find((l) => l.node.uri === tree.selected)
  if (sel && grow === 1) {
    c.strokeStyle = col.like
    for (const i of T.pathTo(lay, sel)) {
      const sg = lay.segs[i]
      c.lineWidth = widthOf(sg) + 1.1
      c.beginPath()
      c.moveTo(X(sg.x1), Y(sg.y1))
      c.lineTo(X(sg.x2), Y(sg.y2))
      c.stroke()
    }
    c.fillStyle = col.like
    c.beginPath()
    c.arc(X(sel.x), Y(sel.y), 3.2, 0, Math.PI * 2)
    c.fill()
  }
  // A paper strip across the trunk, the way a pressed specimen is held to its sheet.
  if (part(lay.segs[0]) === 1) {
    const sg = lay.segs[0]
    const mx = X(sg.x1 + (sg.x2 - sg.x1) * 0.42)
    const my = Y(sg.y1 + (sg.y2 - sg.y1) * 0.42)
    c.save()
    c.translate(mx, my)
    c.rotate(Math.atan2(sg.y2 - sg.y1, sg.x2 - sg.x1) + Math.PI / 2 + 0.06)
    c.fillStyle = col.strip
    c.strokeStyle = col.rule
    c.lineWidth = 0.75
    c.fillRect(-17, -5, 34, 10)
    c.strokeRect(-17, -5, 34, 10)
    c.restore()
  }
  tree.screen = lay.leaves.map((lf) => ({ uri: lf.node.uri, x: X(lf.x), y: Y(lf.y) }))

  // Grow the first time a tree is seen; after that, redraw in place.
  if (t == null && !tree.grown && !reduced.matches && tree.loaded) {
    tree.grown = true
    const start = performance.now()
    const dur = 900 + Math.min(900, lay.depth * 70)
    box.querySelector('.orns').innerHTML = ''
    box.querySelector('.orns').classList.remove('settled')
    const frame = (now) => {
      const k = Math.min(1, (now - start) / dur)
      paint(el, card, tree, 1 - Math.pow(1 - k, 3))
      if (k < 1) requestAnimationFrame(frame)
      else hang(el, card, tree)
    }
    requestAnimationFrame(frame)
    return
  }
  if (t == null) {
    if (tree.loaded) tree.grown = true
    hang(el, card, tree)
  }
}

// Avatars on threads from their twigs. Each sways a little, at its own pace.
function hang(el, card, tree) {
  const box = el.querySelector('.orns')
  const lead = T.lead(card).like.uri
  const b = Math.max(24, Math.min(32, box.clientWidth * 0.054)) // the CSS --b
  const placed = [] // { x, y, r }: the balls hung so far
  const html = []
  // The lead and you first, so they get the short threads; then by twig, left to right.
  const order = tree.screen
    .map((lf) => ({ lf, n: tree.index.get(lf.uri) }))
    .filter(({ n }) => n?.did && hangs(n.did, card))
    .sort((p, q) => (q.lf.uri === lead) - (p.lf.uri === lead) || (q.n.did === state.me) - (p.n.did === state.me) || p.lf.x - q.lf.x)
  for (const { lf, n } of order) {
    const r = T.rng(lf.uri)
    const big = lf.uri === lead || n.did === state.me
    const size = big ? b * 1.25 : b
    let len = Math.round(7 + r() * 18)
    // Two balls on neighbouring twigs would sit on each other: let the later one hang lower.
    for (let tries = 0; tries < 6; tries++) {
      const cy = lf.y + len + size / 2
      const hit = placed.find((o) => Math.hypot(o.x - lf.x, o.y - cy) < o.r + size / 2 - 3)
      if (!hit) break
      len = Math.round(hit.y + hit.r - lf.y + 4)
    }
    placed.push({ x: lf.x, y: lf.y + len + size / 2, r: size / 2 })
    const cls = ['orn', lf.uri === tree.selected && 'sel', n.did === state.me && 'mine', big && 'big'].filter(Boolean).join(' ')
    html.push(
      `<button type="button" class="${cls}" data-uri="${esc(lf.uri)}" style="left:${lf.x.toFixed(1)}px;top:${lf.y.toFixed(1)}px;--len:${len}px;--d:${(3.2 + r() * 2.6).toFixed(2)}s;--delay:-${(r() * 4).toFixed(2)}s" aria-label="${esc(possessive(n.did))} like">` +
        `<span class="thread"></span>${avatar(n.did, 'ball')}</button>`,
    )
  }
  box.innerHTML = html.join('')
  // Only the first hanging fades in; a redraw for a new like shouldn't make them all blink.
  if (!box.classList.contains('settled')) setTimeout(() => box.classList.add('settled'), 800)
}

function renderAct(el, card, tree) {
  const act = el.querySelector('.act')
  const n = tree.index.get(tree.selected)
  if (!n) return (act.hidden = true)
  act.hidden = false
  const mine = n.children.find((k) => k.did === state.me)
  const by = n.did === state.me ? 'Your like' : `${possessive(n.did)} like`
  const verb = !state.me ? 'Sign in to like this like' : mine ? 'Take back your like on this like' : 'Like this like'
  const on = T.parseUri(T.lead(card).like.uri) && tree.selected === T.lead(card).like.uri ? '' : ' <span class="hint">picked on the tree</span>'
  act.innerHTML = `<span class="sel">${avatar(n.did)}<span class="what"><b>${esc(by)}</b>${on}<time datetime="${new Date(n.t).toISOString()}">${n.t ? ago(n.t) : ''}</time></span></span>
    <button type="button" class="heart" aria-pressed="${mine ? 'true' : 'false'}" aria-label="${esc(verb)}" title="${esc(verb)}"${tree.busy ? ' disabled' : ''}>${HEART}<span class="n">${n.count.toLocaleString()}</span></button>`
}

// Picking a like on the tree: the nearest twig to the pointer, or an avatar.
document.addEventListener('click', (e) => {
  const sheetEl = e.target.closest('.sheet')
  if (!sheetEl) return
  const card = cardOf(sheetEl)
  if (!card) return
  const tree = treeOf(card.root)
  const orn = e.target.closest('.orn')
  if (orn) return select(card, tree, orn.dataset.uri)
  if (e.target.closest('.heart')) return toggleLike(card, tree)
  const box = e.target.closest('.tree')
  if (!box || !tree.screen) return
  const r = box.getBoundingClientRect()
  const px = e.clientX - r.left
  const py = e.clientY - r.top
  let best = null
  let bd = 28 * 28
  for (const lf of tree.screen) {
    const d = (lf.x - px) ** 2 + (lf.y - py) ** 2
    if (d < bd) [best, bd] = [lf, d]
  }
  if (best) select(card, tree, best.uri)
})

function select(card, tree, uri) {
  tree.selected = uri
  const el = card === state.demo ? document.querySelector('.sheet.demo') : sheetOf(card.root)
  paint(el, card, tree, 1)
  el.querySelectorAll('.orn').forEach((o) => o.classList.toggle('sel', o.dataset.uri === uri))
  renderAct(el, card, tree)
  learn([tree.index.get(uri)?.did]).then(() => renderAct(el, card, tree))
}

// The one thing you can do.
async function toggleLike(card, tree) {
  const el = card === state.demo ? document.querySelector('.sheet.demo') : sheetOf(card.root)
  if (!state.me) {
    $('handle').focus()
    return status('Sign in with your Bluesky handle to like a like.')
  }
  const target = tree.index.get(tree.selected)
  if (!target || tree.busy) return
  const mine = target.children.find((k) => k.did === state.me)
  tree.busy = true
  try {
    if (mine) {
      target.children.splice(target.children.indexOf(mine), 1)
      target.count = Math.max(0, target.count - 1)
      tree.index.delete(mine.uri)
      tree.layout = null
      drawCard(card)
      await state.agent.com.atproto.repo.deleteRecord({ repo: state.me, collection: T.LIKE, rkey: mine.rkey })
    } else {
      const rec = await net.getRecord(target.uri)
      if (!rec?.cid) throw new Error('that like is gone')
      const node = T.makeNode(T.likeUri(state.me, 'pending'), { t: Date.now() })
      target.children.push(node)
      target.count++
      tree.layout = null
      drawCard(card)
      const { data } = await state.agent.com.atproto.repo.createRecord({
        repo: state.me,
        collection: T.LIKE,
        record: { $type: T.LIKE, subject: { uri: target.uri, cid: rec.cid }, createdAt: new Date().toISOString() },
      })
      Object.assign(node, T.makeNode(data.uri, { t: Date.now() }), { children: node.children })
      tree.index.set(data.uri, node)
      net.knowRecord(data.uri, data.cid, { subject: { uri: target.uri, cid: rec.cid } })
    }
  } catch (e) {
    status(`That didn’t take: ${e.message}`)
    target.children = target.children.filter((k) => !k.uri.endsWith('/pending'))
    tree.layout = null
  }
  tree.busy = false
  drawCard(card)
  el?.querySelector('.heart')?.focus()
}

// ── The first tower, for anyone not looking through someone's eyes ──────

async function showDemo() {
  status('')
  const gen = state.generation
  $('feed').innerHTML = `<p class="intro">Sign in, or just look as anyone, to see the likes of the people they follow. Until then, here’s the tower that started this: a like on a like.</p>`
  try {
    const tower = await T.walkTower(DEMO.like, net.getLike)
    const like = { uri: DEMO.like, did: T.parseUri(DEMO.like).did, t: T.likeTime(T.parseUri(DEMO.like).rkey) }
    await learn([like.did, ...tower.path.map((u) => T.parseUri(u).did)])
    if (gen !== state.generation) return
    state.demo = { root: tower.root, likes: [{ like, path: tower.path }], latest: like.t }
    $('feed').append(sheet(state.demo, ' demo'))
    hydratePosts([tower.root])
  } catch (e) {
    status(`Couldn’t read the first tower: ${e.message}`)
  }
}

// ── Account ──────────────────────────────────────────────────────────────

function renderAccount() {
  const a = $('account')
  if (state.me) {
    a.innerHTML = `<p>Signed in as <b>${esc(handleOf(state.me))}</b>. <button type="button" class="link" id="signout">Sign out</button></p>`
  } else if (state.viewer) {
    a.innerHTML = `<p>Looking as <b>${esc(handleOf(state.viewer))}</b>. You can look, but only the signed-in can like. <button type="button" class="link" id="stop">Stop looking</button></p>`
  } else {
    a.innerHTML = `<form id="signin" class="signin">
      <label for="handle">Your Bluesky handle</label>
      <div class="row"><input id="handle" name="handle" autocomplete="username" autocapitalize="none" spellcheck="false" placeholder="you.bsky.social" required>
      <button type="submit" name="go" value="in">Sign in</button><button type="submit" name="go" value="look" class="ghost">Just look</button></div>
      ${state.authError ? '<p class="small">Sign-in isn’t working right now. You can still look.</p>' : ''}
    </form>`
  }
}

$('account').addEventListener('submit', async (e) => {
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
$('account').addEventListener('click', async (e) => {
  if (e.target.id === 'signout') {
    const s = state.session
    await setSession(null)
    try {
      await s?.signOut()
    } catch {}
  }
  if (e.target.id === 'stop') {
    history.replaceState(null, '', location.pathname)
    state.viewer = null
    renderAccount()
    look(null)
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

function status(text) {
  $('status').textContent = text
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

$('more').addEventListener('click', () => renderMore())
$('fresh').addEventListener('click', () => {
  renderMore(true)
  $('feed').scrollIntoView({ behavior: reduced.matches ? 'auto' : 'smooth' })
})

// Redraw on resize and when the theme changes.
const redrawAll = () => {
  for (const el of document.querySelectorAll('.sheet')) {
    const card = cardOf(el)
    const tree = card && state.trees.get(card.root)
    if (tree?.layout) {
      tree.grown = true
      paint(el, card, tree)
    }
  }
}
let rz
new ResizeObserver(() => {
  clearTimeout(rz)
  rz = setTimeout(redrawAll, 120)
}).observe($('feed'))
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', redrawAll)
setInterval(() => document.querySelectorAll('.sheet time').forEach((t) => (t.textContent = ago(Date.parse(t.getAttribute('datetime'))))), 60000)

renderAccount()
initAuth().then(setSession)
