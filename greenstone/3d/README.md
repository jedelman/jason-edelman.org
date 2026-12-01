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

## Built from DMML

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

**A slice convenience:** the page starts with the nettle rope. In the game it comes from the hedge folk once three
captains are down. `?norope` takes it away and `?lantern` gives her a lantern.

## Parts, and where they came from (all MIT, Jason Edelman)

| File | From |
|---|---|
| `js/input.js` | `jedelman/shinjuku-megadungeon` `src/input.js` at 11b885a, unchanged: keyboard, gamepad, touch |
| `js/camerawork.js`, `js/seethrough.js` | `jedelman/street-smarts` `public/sparrow/` at 61da0fe, unchanged: the spring camera (from Dream of the Earth) and see-through walls |
| `js/n64.js` | new; its low-res target and blit follow shinjuku-megadungeon's `src/ps1.js` |
| `js/page.js` | new; the gait follows shinjuku-megadungeon's `src/kitten.js` (cycle by distance over stride, so feet plant); colours from v1's mouse |
| `js/library.js`, `js/textures.js`, `js/main.js` | new; the capsule controller is street-smarts' sparrow's (`bvh.shapecast`) |

three.js 0.185.1 and three-mesh-bvh 0.9.18 load from unpkg through the import map, so there is no build step.

## Query parameters

| Parameter | Effect |
|---|---|
| `?play` | skips the title |
| `?fresh` | forgets that the rope is tied |
| `?norope` | starts without the rope |
| `?lantern` | starts with a lantern |

`window.__gs` is the test hook. `claude-memory: tools/greenstone/test/slice.cjs` plays the slice headless:

1. the wall
2. the stair to the break
3. the rope up and down
4. the dark
5. the lantern
6. the bridge's rail
7. the fall
