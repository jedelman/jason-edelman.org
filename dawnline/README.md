# Dawnline

A real-time bird habitat game. A year is twelve days of thirty seconds each, and there are four
of them. Each dawn a line of light crosses the land from the east and every nesting pair sings as
it is touched. What they sing is Song, the one currency. Flocks pass overhead in real time; call
one down and a pair settles if the land has what that species needs. The town grows from the
west: a staked hex becomes lawn unless a native pair is nesting on it when the count runs out.
On the fifth spring the returning birds sing once more and the score is shown.

It is an original game. The genre (an engine built out of birds and habitats) is borrowed; the
name, rules, art, sounds and text are not taken from any other game.

Built 2026-12-19 in one session. Plain ES modules, no build step, no dependencies.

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

    npm run check            # headless checks on the sim (27 of them)
    node test/bot.mjs steward 1   # one headless game: idle, caller, steward, human or casual, then a seed
    node test/play.mjs <dir> 1440 900 full   # plays the real page in a browser and saves screenshots
    node test/sound.mjs      # measures what reaches the output during a dawn chorus

`play.mjs` and `sound.mjs` need the folder served on port 8765 and Playwright installed.

## What has been tested and what has not

Tested: the sim across seeds with bots (land left alone ends "A quiet field"; a steward ends
"A refuge" or better; a hand limited to one action every 5 or 10 seconds still does well, so the
game is limited by Song and not by clicking speed). The page played start to finish by a script
in headless Chromium at 1440x900 and 390x844 with no page errors. Every species makes sound, and
a 40-pair dawn does not clip.

Not tested: a person playing it. The pacing, the difficulty for a first-time player and the rank
thresholds are set from bots. Nobody has listened to the songs: they are built from descriptions
of each bird's song, and whether they sound like the birds is unknown. It has not been run on a
real phone or in Safari or Firefox. The map can only be worked with a pointer; the keyboard
reaches every button but cannot choose a hex.

## Natural history

The species, their nest sites, diets and roles (woodpeckers digging holes other birds use, jays
planting oaks, cowbirds near lawn, starlings and house sparrows taking cavities near town) follow
general knowledge of eastern North American birds. The one-line facts were written from memory
and softened where they overstated; they have not been checked against sources line by line.

## Putting it on the site

It is not wired into the site build. To publish it at `/dawnline/`, add `'dawnline'` to
`STATIC` in `scripts/build.mjs` (and leave `test/` out if wanted). That is Jason's call.
