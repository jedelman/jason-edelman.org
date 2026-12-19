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

The land can be a real place. Type a town in Canada, the United States or Mexico, or let the browser
give a position, and the game makes that country: one of the 15 ecological regions of North America
sets the ground (tundra, prairie, desert scrub, rain forest) and the birds are the list recorded in
June in that one-degree square of the map, 1,204 species in all. Thirty of them are painted by hand
and the rest are drawn and voiced from their measurements. See "Real places" below. The land
described above, with its thirty birds, is still there as "the classic land".

It is an original game. The genre (an engine built out of birds and habitats) is borrowed; the
name, rules, art, sounds and text are not taken from any other game.

Built 2026-12-19, enlarged the same day, checked against the birds, then given real places: see
"Natural history", "How real it is" and "Real places" below. Plain ES modules, no build step, no dependencies.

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
| `js/biomes.js` | The 15 Level I regions as land recipes: what each kind of ground is called there, how much of each, the winter, whether trees grow. |
| `js/atlas.js` | From a point on the map to a place: its region, its June list, and a playable bird made from each species' measurements. Also the place-name search. |
| `js/geo/` | Generated data: the region map, the bird table, the lists (one file per ten degrees of latitude, loaded when a place is chosen) and the place names. |
| `data/` | The scripts that build `js/geo/` from public datasets, and how to rerun them. Not needed to play. |

## Checks

    npm run check            # headless checks on the sim, on the classic land (43 of them)
    npm run check:places     # headless checks on the map, the lists and the generated birds (33 of them, under a minute)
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

## Real places

**What is real.** The region a point falls in comes from the Ecological Regions of North America map
(Commission for Environmental Cooperation): 15 Level I regions and 181 Level III regions, sampled every
quarter of a degree. The birds come from GBIF: every species recorded in that one-degree square in
June, 2005 to 2026, above a small share of the records. Whether a bird stays the winter comes from the
same square's January records. Each species' size, bill, legs, wings and tail, its diet, habitat, nest
site, clutch and broods come from published trait tables, and its song's pitch from a table of measured
songs where there is one. `SOURCES.md` names every dataset and its licence; `data/README.md` says how
the files are built.

**What is a sketch.** A bird that is not one of the painted thirty gets its shape from its measurements
and its colours from its family or genus, so the picture is a sketch and not a field mark. Its song has
a measured or scaled pitch, but the pattern of notes is the game's own. Most generated birds have no
power. Every place gets the same four seasons, a town, lawns and cats, which is wrong for the tropics
and for the high Arctic. A June list is a list of birds seen, not of birds proven to nest: it includes
some that are passing through or summering without breeding, and it misses birds that are hard to see.

**What it covers.** Canada, the United States and Mexico, which is where the regions map stops: not
Hawaii, the Caribbean, Central America or Greenland. Every one-degree square with land has a list; 1,288
of the 3,570 borrow the nearest square's because their own has too few records, and the game says so.
Place names are towns of 1,000 people or more, by their English name in GeoNames; a latitude and
longitude always works.

**Location.** The position stays on the device. The map, the lists and the place names all ship with
the page, the lookup is done in the browser, and the code makes no network request of its own
(`check:places` checks that). A chosen place is remembered in the browser's local storage, to two
decimal places. In a frame that forbids location, which includes the Claude artifact viewer, the
"Use my location" button is not shown and a typed place does the same job.

**Tested.** `check:places`: a known town in each of the 15 regions falls in that region, makes a land
with the right kinds of ground and plays through a whole bot game; a point in each of the 181 Level III
regions gives a playable list; every one of the 1,204 birds is on some square's list and can be drawn,
voiced and given a nest. In headless Chromium at 1440x900, six typed places and the classic land ran
their first three days with no page errors, and the screenshots were looked at (tundra, desert, prairie,
rain forest, the Arctic mountains). One place was opened at 390x844. The location button was run with a
granted position, a position at sea and a refusal. In an emulation of the Claude artifact viewer a typed place
loaded its list and began with no errors, and the location button was absent, as it should be there.

**Not tested.** No person has played a real place. Bot scores run from about 700 in the Arctic
mountains to about 4,000 in the northern forests, against about 2,500 on the classic land, so the ranks
mean different things in different places and have not been retuned. The generated birds' nest sites
come from a rule over the trait tables and were spot-checked by eye for a few dozen species, not all
1,204. No generated song has been listened to. The location button has not been tried on a real phone.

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
