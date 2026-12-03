# Greenstone in 3D

Open `index.html` from a web server (`python3 -m http.server`, then `/greenstone/3d/`). The 2D game is still at
`/greenstone/`.

## What it is

The page wakes at the hearth in Greenstone Library. From there she can:

- walk the walled yard, out to the gates and the ash bridge over the Holloway
- climb the tower's broken stair, throw the nettle rope up from the break and climb to the top, where Mercy's frame
  hangs empty
- slide back down the rope, which stays tied as a shortcut
- try the stacks below, too dark without a lantern

It is the N64 era's look, not any one game's (see `js/n64.js`):

- 240 lines with multisampling, stretched soft to the screen
- perspective-correct textures
- 32-by-32 textures read with the three-point filter
- 16-bit colour with a dedither blur
- vertex colours and fog

## Running on DMML (step 1, 2026-12-01)

Jason: "That's the core of it: an evolving game world, not a perfect script."

The game's world is DMML's world (`js/world.js`). Where the page is, what she holds and what is open are facts, and
they change only when a locked machine fires, run by `js/dmml.js`. That runtime is vendored unchanged from
`jedelman/dmml` at main 7ce6cf3, and `conformance.mjs` there holds it to dmml-hs. The data files are export-world's
output at dmml main c0bbc4a (world seed 25067).

- **Moving between places is `custom/walking`.** Crossing a gate, going down into the stacks, climbing the rope or
  vaulting to the ash bridge each fires a transition. If the machines refuse, she stays where she was and the game
  says why ("The way to the stacks needs a lantern.", "There's no way from the North Fields to the scar.").
- **The game offers an act only if the world would allow it.** It asks a copy of the world first.
- **The log of firings is the save** (localStorage). Loading replays it onto the deployed world, so a save can't
  hold anything the machines didn't allow. She stands at the anchor of whatever place the world says she's in.
- **A game begins from a log too.** By default that's `data/spine-start.json`: the spine trail's 107 firings, as
  dmml-hs fired them, up to the hedge folk plaiting the rope. At that point she holds the rope, a lantern, the hazel
  pole and the coracle; Mercy is 3 of 8; the Burning is ash; it's autumn. `?from=start` opens on the deployed world itself,
  the story's first moment, holding nothing.
- **The world's state shows on screen.** The status line (Mercy, the Burning, the season), the ash in the air, the
  trees' colour and the chronicle (each firing in plain words) all come from the facts.

## The world takes its turn (step 2, 2026-12-02)

Jason: "Let's do it! Merge and continue!"

After every one of the page's firings, the world takes its turn with `js/planner.js`. That's dmml's
`engine/planner.mjs`, vendored; `engine/harness.mjs` there holds it to `run.py`, firing for firing, and checks it
across hundreds of seeded worlds. The turn covers:
- the Burning's phase
- Hollowhorn eating one of his crew
- the crises that move the crews' beasts (a boss beaten, a crew burning a beast's own people's place, a sibling
  eaten, a crewmate gone)
- Tally's crews walking by road and burning, for their reasons
- what each beast now puts together

Those firings join the log, so the save replays the world's turns too.

- **The crews are on screen.** Each crew at a place this slice builds stands there as pot-helmed figures, one for
  each beast still loyal to Tally. On the spine start, Chatterjack's hill crew stands on Tithe Hill. At the story's
  first moment, the Buzzard's opportunists wait on the trunk.
- **What burns shows.** The ash trunk is charred once the world says the ash bridge has burnt.
- **Where no way joins two places, the land shows it.** Jason, on walking north out of the fields into "There's no way
  from the North Fields to the scar": "Hahaha "there's no way there" but it's RIGHT THERE!" The scar now stands up in a
  chalk face too steep to walk. Of the 19 borders between neighbouring places that no way crosses, the slice builds
  four: the Holloway's walls and the Library's are steep already, the Long Hedge's bushes stop her, and the scar was
  the one gap. A refusal also says where the way is: "The scar is reached from Tithe Hill, or from the Rookery, with
  the nettle rope."
- **The chronicle tells the world's turn in words:** "the holme crew burns Heronsholme (reeds): it stopped paying",
  "one of the culvert crew (conformity) leaves the culvert crew and leaves too, for the Library".

## The whole lattice, and no invisible walls (step 3, 2026-12-02)

Jason: "In general we shouldn't be using invisible walls! What do you say to a full world render? We could screenshot
the viewsheds from significant points and see if they tell the story weyre trying to tell"

- **Every place on the lattice is built** (`js/land.js`; `js/kit.js` holds the lattice's measure and the Builder both
  files use). One height field covers the 16 by 8 cells; places that a way joins are smoothed into each other, and a
  border with no way keeps a step.
- **The ground agrees with the ways.** Each border between neighbouring places is drawn from the way across it: no way
  is a barrier you can see (a cliff, the gorge, a hedge's face, a thicket, the dyke, a wall); a way that needs a tool
  is that tool's obstacle (the bank and the gorge for the pole, a cliff for the rope, water for the coracle); a sealed
  way is a gate drawn only while the world says it is shut (brambles for the billhook, the culvert's grate for the
  mattock, fire at the Burning's edge, the granary's doors). `lib.agreement` checks all 39 borders against the facts.
- **Four ways join places the lattice keeps apart,** and each is carried by something built: the mill lane through the
  Long Hedge, the chalk arch over the Holloway, the bramble cut through the hedge, the causeway over the Carr.
- **The places below** (the culvert, the Underhedge, the barrow halls, the Delvings, the Springhead, the pollard's
  hollow) are rooms with their doors where their ways are.
- **Nothing unseen holds her in.** The bounds clamp and the trunk's felt guards are gone. Where she crosses into a
  place no way reaches, she is either falling (and the fall brings her back) or the land failed to stop her: then a
  snap-back still catches her, but it is counted, and `test/edges.cjs` in claude-memory walks at every closed border
  and every edge cell, both ways, and fails on any. 252 of 252 walks end against land. The world's edge is a wooded
  bank, steeper than walking, rolling away as downs.
- **The viewsheds** (`tools/greenstone/viewsheds.cjs` in claude-memory) render the eyes that matter through the game's
  own camera and test the sightlines the design implies. That's how the chalk hare turned out readable from nowhere on
  the ground, which opened the sky (step 4).

## The sky (step 4, 2026-12-03)

Jason: "Fog is good. At this latitude every clear day is appreciated. I think it's time to introduce some verticality.
Sekiro is instructive. If they are only reads from the sky - maybe it's time we open up the sky. We have bird friends!
And there's a legendary tradition in redwall of mouse heroes being transported by birds. That could be our fast travel
story, and reveal more of the land."

- **Fog is the weather** (`js/weather.js`), and `?clear` is the rare clear day. The fog is a bank lying low in the vales:
  thick to 3 paces up, gone by 6, which is the height of the Library's walls. Walking in the fields, sight is as short
  as it was. But the tower, the scar, the barrows, Tithe Hill and the Rookery's elms stand above it, so they carry in any
  weather, and from above the bank reads as a white sea with the land's high bones in it. Height is sight. Every
  material gets the bank through three.js's fog shader chunks. `fogAmount()` does the same sum in JavaScript, so the
  viewsheds and the tests measure the fog the player sees.
- **The jackdaws carry her.** The world already holds the routes: four ways from the tower (to the Barrows, the mill,
  the great pollard and the Rookery), each needing `tool/call`, which lies at the tower. On the tower's top, the world
  offers the call (`custom/taking take`). With it, she looks toward a perch and the call names it. The flight is the
  world's `walkWith` firing, then a jackdaw comes down for her and carries her over the land, well above its highest
  ground on the way, and sets her down. Into the great pollard it drops her through the crown into the hollow. From any
  perch the call carries her home to the tower's top (`walkBackWith`), across from the rope.
- **The flight shows the land.** The camera rides behind and above the jackdaw, looking at the land ahead and below. On
  the way to the Rookery the chalk hare comes under her at the fog's edge, the figure no eye on the ground can read.
- What's still the design's to decide (does height earn a jump, when the sky opens, does a bird catch a fall, perches
  beyond four, the sky contested by owls, storms and fire) is in claude-memory `drafts/greenstone/design.md`,
  "The sky".



`data/world.json` is `export-world`'s deployed world from `jedelman/dmml` (`dmml-hs/examples/greenstone/out/deploy`, at
main e626f0a). The slice reads it and doesn't hard-code what it holds:

- **The lattice** (`lattice/greenstone/row1..8`) places the Library at G3–J5 and its neighbours: the North Fields west,
  the Long Hedge south, the scar north, the Holloway and the ash bridge east.
- **The places**: the tower is `I4`, `level/above`; the stacks are `H4`, `level/below`.
- **The ways out of the Library** (`way/library/*`) put a gate on the side facing each way's place.
- **What each way needs**:
  - the tower needs `tool/rope`, so the stair breaks and the rope is the way up
  - the stacks need `tool/lantern`, so without one the dark stops you on the stair

The hearth at H5 is the design's (`claude-memory: drafts/greenstone/design.md`). Wall shapes, the break and the
rest of the masonry are this slice's own.

**The ash bridge, decided (Jason, 2026-12-01).** "The prose should be our source of truth for now. What DMML does really
well is detect inconsistencies!" Then: "The buzzard. Maybe some pole puzzles on the other side so skill gets you
across but not deep."

So the east gate opens onto the ash bridge, a fallen ash trunk. The Buzzard stands at its far end and holds the way
to the foot of Tithe Hill until it's beaten. Across, a bank too high to climb guards Tithe Hill, and the pole vaults
it. Beside the trunk a ramp goes down into the Holloway, whose ruts vault up to the trunk with the pole.

In the default start the Buzzard is already beaten (the spine drove it off before the rope). From `?from=start` it
still stands: you can walk the trunk, and it holds the way across.

## Parts, and where they came from (all MIT, Jason Edelman)

| File | From |
|---|---|
| `js/input.js` | `jedelman/shinjuku-megadungeon` `src/input.js` at 11b885a, unchanged: keyboard, gamepad, touch |
| `js/camerawork.js`, `js/seethrough.js` | `jedelman/street-smarts` `public/sparrow/` at 61da0fe, unchanged: the spring camera (from Dream of the Earth) and see-through walls |
| `js/n64.js` | new; its low-res target and blit follow shinjuku-megadungeon's `src/ps1.js` |
| `js/page.js` | new; the gait follows shinjuku-megadungeon's `src/kitten.js` (cycle by distance over stride, so feet plant); colours from v1's mouse |
| `js/library.js`, `js/textures.js`, `js/main.js`, `js/world.js`, `js/kit.js`, `js/land.js`, `js/weather.js` | new; the capsule controller is street-smarts' sparrow's (`bvh.shapecast`) |
| `js/dmml.js`, `data/machines.json`, `data/world.json` | `jedelman/dmml`: the runtime (main 7ce6cf3) and export-world's deployed world (main c0bbc4a), unchanged |
| `js/planner.js` | `jedelman/dmml` `engine/planner.mjs` (held to `run.py` by `engine/harness.mjs`); only its import path differs |

three.js 0.185.1 and three-mesh-bvh 0.9.18 load from unpkg through the import map, so there is no build step.

## Query parameters

| Parameter | Effect |
|---|---|
| `?play` | skips the title |
| `?fresh` | forgets the save (the log) |
| `?from=start` | begins at the story's first moment instead of after the rope |
| `?clear` | a clear day (fog is the default weather) |

`window.__gs` is the test hook. `claude-memory: tools/greenstone/test/slice.cjs` plays the slice headless:

1. every move is the firing it should be: the trunk, the bank vault, the ramp and the vault from the ruts
2. reloading replays the log
3. without a lantern the world refuses the stacks
4. walking north from the fields onto the scar is refused, with nothing logged
5. from the story's start, the Buzzard holds the way across
6. on the tower's top she takes the jackdaws' call; facing each perch, the call carries her there and home again, every
   flight a firing, every landing where the land agrees, and a reload replays them
7. the fog bank: from the tower's top the fields lie under it and the scar stands clear; the hare shows from the sky
