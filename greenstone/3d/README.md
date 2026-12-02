# Greenstone in 3D: the Library, a first slice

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
`jedelman/dmml` at main 7ce6cf3, and `conformance.mjs` there holds it to dmml-hs. The data files are export-world's output from dmml #16 (40a8396).

- **Moving between places is `custom/walking`.** Crossing a gate, going down into the stacks, climbing the rope or
  vaulting to the ash bridge each fires a transition. If the machines refuse, she stays where she was and the game
  says why ("The way to the stacks needs a lantern.", "There's no way from the North Fields to the scar.").
- **The game offers an act only if the world would allow it.** It asks a copy of the world first.
- **The log of firings is the save** (localStorage). Loading replays it onto the deployed world, so a save can't
  hold anything the machines didn't allow. She stands at the anchor of whatever place the world says she's in.
- **A game begins from a log too.** By default that's `data/spine-start.json`: the spine trail's 109 firings, as
  dmml-hs fired them, up to the hedge folk plaiting the rope. At that point she holds the rope, a lantern and the
  hazel pole; Mercy is 3 of 8; the Burning is ash; it's autumn. `?from=start` opens on the deployed world itself,
  the story's first moment, holding nothing.
- **The world's state shows on screen.** The status line (Mercy, the Burning, the season), the ash in the air, the
  trees' colour and the chronicle (each firing in plain words) all come from the facts.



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
| `js/library.js`, `js/textures.js`, `js/main.js`, `js/world.js` | new; the capsule controller is street-smarts' sparrow's (`bvh.shapecast`) |
| `js/dmml.js`, `data/machines.json`, `data/world.json` | `jedelman/dmml` at main 7ce6cf3: the runtime and export-world's deployed world, unchanged |

three.js 0.185.1 and three-mesh-bvh 0.9.18 load from unpkg through the import map, so there is no build step.

## Query parameters

| Parameter | Effect |
|---|---|
| `?play` | skips the title |
| `?fresh` | forgets the save (the log) |
| `?from=start` | begins at the story's first moment instead of after the rope |

`window.__gs` is the test hook. `claude-memory: tools/greenstone/test/slice.cjs` plays the slice headless:

1. every move is the firing it should be: the trunk, the bank vault, the ramp and the vault from the ruts
2. reloading replays the log
3. without a lantern the world refuses the stacks
4. walking north from the fields onto the scar is refused, with nothing logged
5. from the story's start, the Buzzard holds the way across
