# Like tower

https://jason-edelman.org/like-tower/

Bluesky, but every post is a like, and the only thing you can do is like a like.

On atproto a like's `subject` can be any record, another like included, so you can like a like, and like that.
Bluesky's app never shows these. This page does. It started from a post by
[@fubarchitect.com](https://bsky.app/profile/fubarchitect.com/post/3n4ij2i6mxc2r) after they liked a like.

## What it does

- **The feed** is the likes made by the people you follow, replayed from Jetstream (the last hour if you follow 300
  or more, else three) and then live. Likes on the same thing share one card, which rises when someone you follow
  likes anything in its tree.
- **The root.** Each card walks a like down its tower (a like on a like on a like...) to the first thing that isn't
  a like, usually a post, and shows it as the sheet's label.
- **The tree.** All the likes on the root, split in two by time and again until each like has its own twig; a like
  that has likes grows its own small tree from its twig, drawn the same way. Likes known only by count (past the
  newest 300) are drawn as foliage. Each tree's shape is seeded by its root, so it keeps its shape and no two grow
  alike.
- **Who hangs on it:** your moots, you, and the people you follow whose likes the card is about, as avatars on
  threads.
- **The one action:** pick a like on the tree (the card's own like is picked at first) and like it. That writes an
  ordinary `app.bsky.feed.like` record to your own repo, its subject the like you picked. Pressing it again takes
  the like back.
- **Just look:** anyone can look through any handle's eyes without signing in (`?as=handle`). Signed out, accounts
  that carry Bluesky's `!no-unauthenticated` label are left out of the feed and stay nameless on the trees.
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

Sign-in is atproto OAuth (`client-metadata.json`), scope `atproto repo:app.bsky.feed.like`: it can write and delete
likes and nothing else. The OAuth client and the API agent are the Library's vendored builds (`../library/vendor/`).

## Files

- `tower.js`: the pure parts (TIDs, towers, the feed's cards, the tree's layout). Tests: `node --test like-tower/tower.test.mjs`.
- `net.js`: everything read from the network.
- `app.js`: the page.

## Untested

- A real sign-in and a real like or unlike. Bluesky's authorization server accepted the scope (12-12, loopback
  client), but nobody has finished a sign-in yet.
- The hosted `client-metadata.json`, which only works once deployed.
