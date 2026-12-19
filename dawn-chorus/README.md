# Dawn Chorus

A real-time bird habitat game. A year is twelve days of thirty seconds each, and there are four
of them. Each dawn a line of light crosses the land from the east and every nesting pair sings as
it is touched. What they sing is Song, the one currency. Flocks pass overhead in real time; call
one down and a pair settles if the land has what that species needs. The towns grow from the
west road and from a crossroads inland: a staked hex becomes lawn unless a native pair is nesting
on it when the count runs out. On the fifth spring the returning birds sing once more and the
score is shown.

The land is 44 by 30 hexes: hills and old woods in the north, a lake, a river, and a bay with its
marshes in the south. It is built to be watched filling up:

- From far off every bird is a point of its own colour; up close each is drawn as itself.
- Fledged young stay by the nest, so the land thickens through each summer.
- From midsummer the year's young gather over the widest marsh each evening, in a flock as large
  as the number fledged. In autumn the migrants and their young leave by the south edge.
- Flocks overhead travel up the land in spring and down it in autumn. Ducks and geese come for
  the winter where there is open water and meadow (they are scenery and earn nothing).
- At night every nest is a light. At the last dawn everything on the land lifts at once.
- The land keeps a record of every dawn, and plays the four years back in about half a minute.
- A flock held in the hand shows, on every hex it could take, the Song it would sing for there.

It is an original game. The genre (an engine built out of birds and habitats) is borrowed; the
name, rules, art, sounds and text are not taken from any other game.

Built 2026-12-19, enlarged the same day, then checked against the birds: see "Natural history" and
"How real it is" below. Plain ES modules, no build step, no dependencies.

## Run it

Serve this folder with anything static and open `index.html`:

    python3 -m http.server 8765

## What is where

| File | What it does |
|---|---|
| `js/hex.js` | The hex grid: neighbours, rings, distance, picking, a seeded random number generator. |
| `js/data.js` | Terrain, foods, the 30 species (needs, diet, power, portrait numbers, song notes), land works, ranks. |
| `js/sim.js` | The whole game, with no drawing in it. Fixed 0.1 s step, seeded, runs in Node. |
| `js/birdart.js` | One painter that draws every portrait from a handful of numbers per species. |
| `js/render.js` | The map: painted land (repainted only where it changes), birds, the dawn line, night. |
| `js/audio.js` | WebAudio. Every song is synthesized from the species' note list. Starts only from a click. |
| `js/ui.js` | Top bar, the sonogram ribbon, the sky list, land works, inspector, guide, year and final cards. |
| `js/main.js` | The loop, pointer and keyboard. |

## Checks

    npm run check            # headless checks on the sim (43 of them)
    node test/bot.mjs steward 1   # one headless game: idle, caller, steward, human or casual, then a seed
    node test/play.mjs <dir> 1440 900 full   # plays the real page in a browser and saves screenshots
    node test/life.mjs <dir> 1440 900        # the same, for the sights that need many birds on the land
    node test/sound.mjs      # measures what reaches the output during a dawn chorus
    node test/songs.mjs      # plays each synthesized song and compares its pitch with the recording it was measured from

`play.mjs`, `life.mjs`, `sound.mjs` and `songs.mjs` need the folder served on port 8765 and Playwright installed.

## What has been tested and what has not

Tested: the sim across seeds with bots. Land left alone ends "A quiet field" (about 100 to 150).
A steward or a hand limited to one action every 5 seconds ends near 2400 to 2650, "A refuge" or
"A great flyway", with about 150 to 180 native pairs and 1150 to 1350 young fledged. A hand limited
to one action every 10 seconds ends near 2000 to 2200 with Song left unspent, so on this larger land the clock
costs a slow hand something. The page played start to finish by a script in headless Chromium at
1440x900 with no page errors, and every new sight looked at in screenshots: the far view, the
young, the dusk gathering, the leaving, winter guests, night lights, the last lifting, the Song
forecast on lit hexes and the time-lapse. The first year was played the same way at 390x844.
About 58 frames a second in headless Chromium with 130 pairs and a gathering of 536 birds.
Every species makes sound.

Not tested: a person playing it. The pacing, the difficulty for a first-time player and the rank
thresholds are set from bots. Nobody has listened to the songs: their pitch and timing are
measured from recordings, and whether they sound like the birds to an ear is unknown. It has not been run on a
real phone or in Safari or Firefox. The map can only be worked with a pointer; the keyboard
reaches every button but cannot choose a hex. The larger land has been through a whole game at
phone size only in its first year. The rank thresholds were reset for the larger land from the
same bots. Cats and invading birds still take little in bot play; the stakes are the pressure.

## Natural history

Each bird in the field guide has an account of the bird itself (looks, voice, where it lives, nest,
food, its year, and how it stands with people), in `js/life.js`. Every sentence there, and every
one-line fact in `js/data.js`, was written from a species account read on 2026-12-19: the Audubon
Field Guide and the University of Michigan's Animal Diversity Web, linked from each entry.
`SOURCES.md` lists the sources, the 21 earlier claims that did not survive the check, and the places
where the game departs from the bird on purpose. The winter ducks are not a named species, and the
evening gathering of every small bird's young over one marsh is the game's own picture.

## How real it is

A second pass the same day checked the game itself, not only its words. `SOURCES.md` has the full
tables; in short:

- **The songs** are still synthesized, but 28 of the 30 note lists were rebuilt from measurements of
  the recording Cornell's Birds of the World features for that species (Macaulay Library). No audio is
  shipped. `test/song-measurements.json` holds the numbers and credits, and `test/songs.mjs` checks
  each synthesized song's pitch against them.
- **Nest loss** is now the main way a nest fails, as it is in life. Open nests are raided about three
  times as often as holes and boxes, more beside lawn or town, less beside a red-winged blackbird.
- **Cowbirds, starlings and cats** follow what the studies found: cowbirds come from built ground as
  well as lawn, starlings take big boxes but cannot enter small ones, cats hunt close to home.
- **Clutches and broods** follow Birds of the World and Audubon.
- **The field guide** has a "From study" line for 29 birds, with the papers linked, and notes on nest
  loss, the dawn line and how the songs were made.

What stays stylized on purpose: the thirty-second day, the hexes, the dawn line singing every bird
in the order the light arrives, the painted birds, and each bird's power.

## Putting it on the site

It is not wired into the site build. To publish it at `/dawn-chorus/`, add `'dawn-chorus'` to
`STATIC` in `scripts/build.mjs` (and leave `test/` out if wanted). That is Jason's call.
