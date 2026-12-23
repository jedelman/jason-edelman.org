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
  comparators passed to `sort`), a seeded generator, and the rules pinned by commit (below). Checkpoints (a
  serialized state every season) are stage 3, so a long-kept land loads fast. `sim.snapshot()` already writes one.

## The pin

Jason, 12-22: "Let's just add a commit-version pin to our data structure."

A land names the rules it grew under as git commits: `engine` is the one it began with, and `pins` lists each later one
with the tick it took the land up, `[{ t, commit }]`. The "engine" is every file a replay runs or reads (`pin.mjs`
lists them), not the page around it.

- **Replay** goes stretch by stretch. Each engine plays its own stretch, then hands the land on as it stood
  (`sim.snapshot()`, `js/state.js`). Birds cross by scientific name, since a bird's id can move when the data changes.
- **A new version takes a land up when its keeper next opens it**, after everything the keeper has seen or done, and
  the pin is written to the record then. A visitor sees the same handover but writes nothing.
- **Changing the rules:** commit the change to the engine files, run `node pin.mjs`, commit what it writes. It keeps
  the engine that was live whole in `engines/<commit>/` and names the new commit in `js/engine.js`. The site build
  fails if the engine files have changed without this. **Merge with a merge commit, never a squash,** or the commit a
  land names is not in the history.
- **What it cannot do:** `js/sun.js` and the clock in `js/land.js` turn real time into ticks and are not pinned. A
  change there would move when things happen, so leave them alone.

## Records (lexicons in `lexicons/`)

All in the player's own repo, under `org.jason-edelman.dawnchorus.*`. Nothing else is written anywhere.

| Record | Key | What it holds | Found by |
|---|---|---|---|
| `land` | `self` | The place (quarter-degree cell, as integers: lat × 4, lon × 4), seed, first day, the pinned rules, the action log, and a summary for the world view (species and pairs, last chorus) | Constellation backlinks to the world URL `https://jason-edelman.org/dawn-chorus/` |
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
   loopback address up to Bluesky's authorization page. Jason signed in for real on 12-22 and keeps the first land,
   in Seattle.)*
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

- **How long a winter guest stays** is the game's own (12-22): about two days for a stray, six for a scarce bird, eighteen
  for a fairly common one, forty-five for a common one, each give or take half. eBird's weekly counts could time them.
- **Survival over winter** is still the game's own (92% of returning pairs whose young fledged). It needs a source.
- **Arrival dates** are the season's, not the species'. eBird's monthly presence could time them.
- **Moderation:** lands are public; blocked and muted accounts are filtered on the reader's side only.
- **Cost of a long replay:** a year is about 20 s of compute without checkpoints, so stage 3 matters.
- **Cross-browser determinism** is a design rule, not yet tested on Safari or Firefox.
