// node --test like-fractal/tower.test.mjs
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { tidMs, parseUri, isLike, walkTower, makeNode, graft, indexTree, height, likesOnLikes, layoutRing, newestLike, centerOut, assignCells, FAN } from './tower.js'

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


test('the ring: oldest first, clockwise, each like inside the slice of the like it is on', () => {
  const root = bigTree(40)
  const index = indexTree(root)
  graft(root, [root.children[5].uri, L2], index)
  const lay = layoutRing(root)
  assert.equal(lay.end, 1, 'forty likes make a full turn')
  assert.equal(lay.depth, 2)
  const fs = root.children.map((n) => lay.pos.get(n).f)
  for (let i = 1; i < fs.length; i++) assert.ok(fs[i] > fs[i - 1], 'clockwise in time order')
  assert.ok(fs.every((f) => f >= 0 && f < 1))
  // A like on a like runs straight out from the like it's on.
  assert.equal(lay.pos.get(index.get(L2)).f, lay.pos.get(root.children[5]).f)
  assert.equal(lay.pos.get(index.get(L2)).d, 2)
  assert.equal(lay.pos.get(index.get(L2)).parent, root.children[5])
})

test('a thing with few likes wears a small fan; likes known only by count come first', () => {
  const few = layoutRing(bigTree(3))
  assert.equal(few.reserve, 0)
  assert.equal(few.end, 3 / FAN)
  const popular = bigTree(100)
  popular.count = 6000
  const lay = layoutRing(popular)
  assert.equal(lay.unknown, 5900)
  assert.equal(lay.reserve, 0.5, 'the unknown never take more than half')
  assert.ok(popular.children.every((n) => lay.pos.get(n).f >= 0.5))
  const bare = layoutRing(makeNode(POSTURI))
  assert.equal(bare.depth, 0)
  assert.equal(bare.end, 0)
})

test('the newest like: by time, never yours, only where the like under it is there too', () => {
  const root = bigTree(4)
  const mine = { ...makeNode('at://did:plc:me/app.bsky.feed.like/m'), t: 9000 }
  root.children[1].children.push(mine)
  assert.equal(newestLike(root, Infinity, 'did:plc:me'), root.children[3])
  assert.equal(newestLike(root, Infinity), mine)
  assert.equal(newestLike(root, 2500, 'did:plc:me'), root.children[2])
  assert.equal(newestLike(root, -1), null)
  const late = { ...makeNode('at://did:plc:y/app.bsky.feed.like/z'), t: 50 } // older than its parent's clock says
  root.children[3].children.push(late)
  assert.equal(newestLike(root, 2500, 'did:plc:me'), root.children[2], 'hidden with the like it is on')
})

test('the grid fills from the middle', () => {
  assert.deepEqual(centerOut(3, 4).slice(0, 2), [4, 7])
  assert.deepEqual(centerOut(4, 3).slice(0, 2), [5, 6])
  assert.deepEqual([...centerOut(3, 4)].sort((a, b) => a - b), [...Array(12).keys()])
})

test('the grid: a like keeps its thing on; a newcomer takes the longest-quiet cell, towers last', () => {
  const order = centerOut(2, 2) // four cells
  const ev = (root, t, tower = false) => ({ root, t, tower })
  const events = [ev('A', 1), ev('B', 2, true), ev('C', 3), ev('D', 4), ev('A', 5), ev('E', 6)]
  const at = (t) => assignCells(events, t, order).map((c) => c && c.root)
  assert.deepEqual(at(0), [null, null, null, null])
  assert.equal(at(1).filter(Boolean).length, 1)
  assert.equal(at(1)[order[0]], 'A')
  const full = at(5)
  assert.deepEqual([...full].sort(), ['A', 'B', 'C', 'D'])
  // E arrives: C is the quietest that isn't a tower (B is quieter, but holds a like on a like).
  const after = at(6)
  assert.ok(after.includes('B') && after.includes('E') && !after.includes('C'))
  assert.equal(after.indexOf('E'), full.indexOf('C'), 'the newcomer takes the cell it frees')
  assert.deepEqual(at(6), after, 'the same time gives the same grid')
})
