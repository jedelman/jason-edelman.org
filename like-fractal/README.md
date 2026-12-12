# Like Fractal

(First published as Like tower at `/like-tower/`, which now forwards here.)

https://jason-edelman.org/like-fractal/

Bluesky, but every post is a like, and the only thing you can do is like a like.

On atproto a like's `subject` can be any record, another like included, so you can like a like, and like that.
Bluesky's app never shows these. This page does. It started from a post by
[@fubarchitect.com](https://bsky.app/profile/fubarchitect.com/post/3n4ij2i6mxc2r) after they liked a like.

## What it does

- **The grid.** Twelve things the people you follow have liked, on a fixed grid: three across and four down when the
  screen is tall, four across and three down when it's wide. The likes are theirs from the last hour (if you follow
  300 or more, else three), replayed from Jetstream, then live. A like on something already on the grid keeps it
  there; anything else takes the cell whose thing has gone longest without a like, holding towers (likes on likes)
  longest. The grid fills from the middle.
- **The root.** Each like is walked down its tower (a like on a like on a like...) to the first thing that isn't a
  like, usually a post. That thing sits in the middle of its cell, faded, shrunk until all of it fits.
- **The ring.** Its likes wrap round it as a phylogeny: clockwise from the top, oldest first. Every like gets a
  thirty-sixth of the turn until there are more than 36, so a thing with a few likes wears a small fan and a popular
  one a full ring. A like on a like runs further out from the like it's on. Likes known only by count (past the
  newest hundred) are a fringe at the start of the turn. Faces hang where their likes end: your moots, you, the people
  you follow whose likes brought it here, and the person whose like a tap would like.
- **The one action.** Tapping a thing lifts it out of the fade and likes its newest like (drawn in red; never your own).
  That writes an ordinary `app.bsky.feed.like` record to your own repo. Tapping again takes it back. A cell that
  changes under your finger, or arrived less than half a second ago, likes nothing.
- **Rewind.** The page scrolls one like at a time: at the bottom the grid is now, and scrolling up (or dragging the
  bar at the side) replays it like by like. The same moment always gives the same grid. The bar marks every like on a
  like and every like of yours.
- **Just look:** anyone can look through any handle's eyes without signing in (`?as=handle`). Signed out, accounts
  that carry Bluesky's `!no-unauthenticated` label are left off the grid, their posts aren't shown, and they stay
  faceless on the rings.
- **Blocks** go both ways: likes by accounts the viewer blocks or is blocked by, and roots they wrote, are skipped.
  Mutes are private to the account, so they aren't seen here.

## Where it reads

Nothing is stored. Everything is read from public services in the browser:

| What | From |
|---|---|
| Follows, followers, profiles, posts | Bluesky's public AppView |
| Likes on any record (likes on likes too), filtered by liker | [Constellation](https://constellation.microcosm.blue/) |
| Any record from any repo | [Slingshot](https://slingshot.microcosm.blue/) |
| Likes as they're made, and the last hours of them | Jetstream |

Constellation has no batch endpoint, so finding the likes on likes costs one request per like. A thing's ring is read
only after it has sat on the grid for 0.7 seconds, at most 20 likes are asked about per ring, and the asking stops
when the thing leaves the grid.

Sign-in is atproto OAuth (`client-metadata.json`), scope `atproto repo:app.bsky.feed.like`: it can write and delete
likes and nothing else. The OAuth client and the API agent are the Library's vendored builds (`../library/vendor/`).

## Files

- `tower.js`: the pure parts (TIDs, towers, the ring's layout, which things fill the grid). Tests: `node --test like-fractal/tower.test.mjs`.
- `net.js`: everything read from the network.
- `app.js`: the page.

## Untested

- A real sign-in and a real like or unlike. Bluesky's authorization server accepted the scope (12-12, loopback
  client), but nobody has finished a sign-in yet.
- The hosted `client-metadata.json`, which only works once deployed.
