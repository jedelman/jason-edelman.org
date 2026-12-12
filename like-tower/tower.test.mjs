// node --test like-tower/tower.test.mjs
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { tidMs, parseUri, isLike, walkTower, Feed, lead, makeNode, graft, indexTree, height, likesOnLikes, layoutTree, pathTo } from './tower.js'

const D = 'did:plc:5l3i63aodscu7smtjzvphdze'
const POSTURI = `at://${D}/app.bsky.feed.post/3n4ihzrybdk2r`
const L1 = 'at://did:plc:yjvayj5thzisljwor7yykhlx/app.bsky.feed.like/3n4ii6q3j322s'
const L2 = `at://${D}/app.bsky.feed.like/3n4iizgh5l72a`

test('a TID decodes to the time the like was made', () => {
  // fubarchitect's like on a like says createdAt 2026-12-12T18:11:06Z; its TID says 18:12:01.
  // The TID is when the repo wrote it, createdAt what the client said, so they can differ.
  const t = tidMs('3n4iizgh5l72a')
  assert.ok(Math.abs(t - Date.parse('2026-12-12T18:11:06Z')) < 120000, new Date(t).toISOString())
  assert.equal(tidMs('self'), null)
  assert.equal(tidMs(''), null)
})

test('at-uris parse, and only likes are likes', () => {
  assert.deepEqual(parseUri(L2), { did: D, collection: 'app.bsky.feed.like', rkey: '3n4iizgh5l72a' })
  assert.equal(parseUri('https://example.com'), null)
  assert.ok(isLike(L1))
  assert.ok(!isLike(POSTURI))
})

test('walking a tower finds its root and the likes stacked on it', async () => {
  const recs = { [L2]: { subject: { uri: L1 } }, [L1]: { subject: { uri: POSTURI } } }
  const get = async (u) => recs[u] || null
  assert.deepEqual(await walkTower(L2, get), { root: POSTURI, path: [L1, L2] })
  assert.deepEqual(await walkTower(POSTURI, get), { root: POSTURI, path: [] })
  // A like that was taken back is where the tower now starts.
  const gone = async (u) => (u === L1 ? null : recs[u])
  assert.deepEqual(await walkTower(L2, gone), { root: L1, path: [L2] })
})

test('the feed keeps one card per root, newest first', () => {
  const f = new Feed()
  const like = (uri, t) => ({ uri, t })
  f.add(like('a', 1), 'R1')
  f.add(like('b', 3), 'R2')
  f.add(like('c', 5), 'R1')
  assert.equal(f.add(like('c', 5), 'R1'), null, 'a like is only counted once')
  assert.deepEqual(f.ordered().map((c) => c.root), ['R1', 'R2'])
  assert.equal(lead(f.cards.get('R1')).like.uri, 'c')
  f.remove('c')
  assert.deepEqual(f.ordered().map((c) => c.root), ['R2', 'R1'])
  f.remove('a')
  assert.equal(f.cards.has('R1'), false)
  assert.equal(f.size, 1)
})

test('grafting a tower builds the chain once', () => {
  const root = makeNode(POSTURI)
  const index = indexTree(root)
  const top = graft(root, [L1, L2], index)
  graft(root, [L1, L2], index)
  assert.equal(top.uri, L2)
  assert.equal(root.children.length, 1)
  assert.equal(height(root), 2)
  assert.equal(likesOnLikes(root), 1)
})

function bigTree(n, seed = 1) {
  const root = makeNode(POSTURI)
  for (let i = 0; i < n; i++) {
    root.children.push({ ...makeNode(`at://did:plc:x${i}/app.bsky.feed.like/k${i}`), t: i * 1000 + seed })
  }
  return root
}

test('every like gets its own twig, and every stem leads back to the trunk', () => {
  const root = bigTree(37)
  const index = indexTree(root)
  graft(root, [root.children[5].uri, L2], index)
  const lay = layoutTree(root)
  assert.equal(lay.leaves.length, 38)
  const uris = new Set(lay.leaves.map((l) => l.node.uri))
  assert.equal(uris.size, 38)
  for (const leaf of lay.leaves) {
    const p = pathTo(lay, leaf)
    assert.equal(lay.segs[p[0]].parent, -1)
    for (let i = 1; i < p.length; i++) assert.equal(lay.segs[p[i]].parent, p[i - 1])
  }
  // The like on a like grows from the twig of the like it likes.
  const under = lay.leaves.find((l) => l.node.uri === root.children[5].uri)
  const top = lay.leaves.find((l) => l.node.uri === L2)
  assert.ok(pathTo(lay, top).includes(under.seg))
})

test('the drawing is the same every time for the same tree', () => {
  const a = layoutTree(bigTree(20))
  const b = layoutTree(bigTree(20))
  assert.deepEqual(a.segs, b.segs)
})

test('likes known only by count become foliage, capped', () => {
  const root = bigTree(10)
  root.count = 5000
  const lay = layoutTree(root, { maxDots: 300 })
  assert.equal(lay.dots.length, 300)
  const bare = layoutTree(makeNode(POSTURI))
  assert.equal(bare.leaves.length, 0)
  assert.equal(bare.segs.length, 1)
})

test('a tree grows up', () => {
  const lay = layoutTree(bigTree(64))
  assert.ok(lay.bounds.minY < -1.5)
  assert.ok(lay.bounds.maxY <= 0.25)
})
