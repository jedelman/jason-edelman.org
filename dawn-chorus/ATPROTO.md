# Dawn Chorus on atproto: a multiplayer idle game on the real sun

Jason, 12-21: "Okay. BIG shift. But all this data is still useful. Let's make this an atproto multiplayer idle game."
His choices that day:

- **Clock: real sun, real year.** Your land's chorus is at your own sunrise, once a real day. The seasons are the
  real calendar, so the birds you raise leave in the real autumn and come back in the real spring.
- **Shared: flyways, the dawn wave, neighbours and gifts,** all four.
- **Seen by anyone.** Blocked and muted accounts are left out, as Bluesky leaves them out.
- **Placed to a quarter degree,** about 25 km.

This file is the plan. It says what is built, what is next, and what is still open.

## The idea in one paragraph

You tend a quarter-degree square of the real map. Each morning the real dawn crosses it, and every pair nesting on it
sings at its own light. Birds arrive in their real season, find a place to nest and raise their young, whether you
are watching or not. Your part is the land: you stake wild ground against the town, plant, put up boxes, and call down
the flocks you want before they pass. In autumn your young birds leave along their flyways and winter on, or pass
through, other players' land. In spring, birds raised by strangers up the flyway may come down on yours. The world
view shows the real dawn line crossing the continent, and you can listen to it pass over everyone's land.

## How a land is kept: event sourcing on the real calendar

A land is a seed, a place, a first day and a list of what its keeper did. The record holds no state beyond that.
Any browser replays the same engine from the first day to today and gets the same land, so there is no server and
nothing to trust. The engine is the classic game's sim in **calendar mode**, so every behaviour sourced so far carries
over: nesting as documented, flock sizes, hunters, nest robbers by place, songs and the order of first light.

- **One sim day is one real day.** Day k starts at the start of civil twilight at the land's place on the land's
  first date plus k. Within a day, sim time runs evenly to the next day's start.
- **Seasons are the calendar's:** spring March to May, summer June to August, autumn September to November, winter
  December to February. (Meteorological seasons, the game's choice.)
- **Nest timing in real days.** Incubation and fledging use each species' own figures (`data/lifehistory.json`).
  Everything tuned to the classic 3-day season is rescaled to the season's real length.
- **Idle:** a flock that is not called settles where it would choose by itself, if it can nest anywhere. Calling one
  costs Song and lets you choose the hex.
- **Catch-up:** on opening, the browser replays from the last checkpoint to now (about 55 ms a sim day today), and
  "Watch today" plays today's dawn at the classic speed.
- **Determinism:** only exact IEEE arithmetic in the tick path (no `Math.exp`, `Math.pow`, `Math.log`, and no random
  comparators passed to `sort`), a seeded generator, and an `engine` version in the record. If the engine changes,
  a land is replayed with the new engine: its past is dreamt again. Checkpoints (a serialized state every season)
  are stage 3, so a long-kept land loads fast and engine changes can keep the past.

## Records (lexicons in `lexicons/`)

All in the player's own repo, under `org.jason-edelman.dawnchorus.*`. Nothing else is written anywhere.

| Record | Key | What it holds | Found by |
|---|---|---|---|
| `land` | `self` | The place (quarter-degree cell, as integers: lat × 4, lon × 4), seed, first day, engine version, the action log, and a summary for the world view (species and pairs, last chorus) | Constellation backlinks to the world URL `https://jason-edelman.org/dawn-chorus/` |
| `migrant` | TID | Young birds leaving one land for another: species, number, origin land, destination land, date | Constellation backlinks to the destination land's at-uri |
| `gift` | TID | A seed, a box or a pair, for one land | Constellation backlinks to the recipient land's at-uri |

The owner's client reads its land's backlinks on opening, accepts what has arrived (it goes into the action log with
the day it was accepted, so the replay stays the same everywhere) and writes `land` again.

## Stages

1. **The real-sun land, kept in this browser.** Calendar mode, determinism fixes, the action log, catch-up, Watch
   today, saved to localStorage. No sign-in. *(Built 12-21: `js/sun.js`, `js/land.js`, calendar mode in `js/sim.js`,
   "Keep a land here" on the opening card, "This morning" in the top bar. `test/land.mjs` checks the sun against
   api.sunrise-sunset.org, the clock both ways, the calendar seasons, and that replaying the written acts rebuilds the
   same land. Not yet tested on Safari or Firefox, and nobody has kept a land for more than a few minutes.)*
2. **Sign in and keep the land in your repo.** Bluesky OAuth (vendored SDK, as `library/` does), scope limited to the
   three collections, `client-metadata.json` at `/dawn-chorus/`. The directory of lands by backlink. Needs a deploy
   to test sign-in: OAuth needs the real client id. *(Built 12-22: `js/account.js`. Signed in, the land is written to
   `org.jason-edelman.dawnchorus.land/self` a few seconds after each act and once a game day; a browser's land and the
   account's are merged when they are the same land, and the account's wins when they differ (the browser's is set
   aside in `dawnchorus.land.before`). "Other keepers' lands" lists every land found by backlink in Constellation,
   leaving out accounts the keeper has blocked (mutes are private to Bluesky and can't be read with this scope), and
   a land can be visited: replayed and watched, not changed. Checked with a stand-in PDS in `test/land.mjs`, and on a
   loopback address up to Bluesky's authorization page; a full sign-in needs a person with an account.)*
3. **The dawn wave.** A map of North America with every land on it and the real terminator crossing it; each land
   sings from its summary as the line passes. Checkpoints.
4. **Flyways.** In autumn a land's young leave. Where they go: a player land whose cell has the species in winter or
   passage (from the same cell lists the game already uses), along the line from origin to destination; otherwise
   the wild south. In spring some return to where they were raised and some settle on a land up their flyway.
5. **Gifts.** Send a seed, a box or a pair to someone's land.
6. **Neighbours.** Lands in touching cells share their edges: a bird nesting at your edge can feed or sing across it.

Outside the stages, the walk (built 12-22, `js/walk.js`) already steps over a land's edge into the next square and opens
another keeper's land there if there is one. It needs sign-in to find other keepers, as "Other keepers' lands" does. A
square no one keeps is made from its own cell and begins on the first of the month before, so everyone who comes in a
month finds the same land. A keeper cannot yet see that someone walked through.

## Open

- **Survival over winter** is still the game's own (92% of returning pairs whose young fledged). It needs a source.
- **Arrival dates** are the season's, not the species'. eBird's monthly presence could time them.
- **Moderation:** lands are public; blocked and muted accounts are filtered on the reader's side only.
- **Cost of a long replay:** a year is about 20 s of compute without checkpoints, so stage 3 matters.
- **Cross-browser determinism** is a design rule, not yet tested on Safari or Firefox.
