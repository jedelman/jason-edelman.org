# Urbanism in 4 Dimensions - Housing Abundance for R'lyeh

A walk round the old town, for one frog in an orange hoodie. Asked for by Jason, 2026-12-22: "It's time. Urbanism, procedural
architecture, and ecology in 4+ dimensions..let's build a cute walkabout for Rl'yeh", in answer to Mobi's #deepseaweek.

**The idea.** The sailors in "The Call of Cthulhu" called R'lyeh's geometry non-Euclidean. Here it isn't. It's flat, ordinary space
with one more direction than they had, seen one 3D slice at a time. So the ground has three directions (east, north, ana), a town
plan is a solid, and everything strange about the place follows from that. There is no trick geometry anywhere: walls are straight,
and every picture is an exact cut.

**Housing abundance** (the title is Jason's, 12-22) is a fact about the place. Within n blocks' walk, flat ground has 2n(n+1) building
plots on its streets and this town has 2n(n+1)(2n+1). At five blocks that's 60 against 660, with the same streets and the same heights.
They're plots, not homes: some hold a green, a café or one of the big stones.

**Run it.** Any static server: `python3 -m http.server -d rlyeh`. No build step, no dependencies, no network. `?at=ring` (or any
stop's id) starts you at a stop, and `?at=stones,w` starts you there facing the other slice. `?q=0` to `?q=4` fixes the picture
quality, which otherwise adjusts itself.

**Controls.** WASD or the left thumb-stick walks; drag looks. **By hand:** Shift-drag (or right-drag, or a second finger) sideways turns
you through the fourth direction, and up tips the slice toward the plan. **Turn** (E, Q, or the button) does an exact quarter: the street
in front of you stays and its other two sides swing in. **Plan** (M, or the button) tips the slice all the way over, until it is the town plan.

Each control is offered once, when it's useful, and dropped as soon as you've done it. Find one by accident and you're told what you
found (`teach` in `js/main.js`, words in `HANDS`). The leaflet lists them all under "Getting about".

## The eight stops

| | What you do | What's true |
|---|---|---|
| Six-Way Corner | turn once | a street is a tube with four sides, and a corner has six ways out |
| The Old Causeway | walk round an endless wall | a line can't divide ground with three directions |
| Five Stones | line up and turn | five stones are one tentacle, crossing your slice five times |
| The Corner Shop | ring the bell | 231 corners within five blocks' walk, against 61 on flat ground |
| The Ring House | stand between two towers and turn | a ring encloses you in a slice, and doesn't in the town |
| Johansen's Corner | turn | one straight-sided corner is 41° one way and 109° the other |
| The Nursery | count eggs, turn, count again | 24 spheres can touch one in four dimensions; 12 in three |
| The Sleeper | turn, quietly | he sleeps with one eye open, the way ducks do |

A stop gives its name and its fact only after you've done the thing ("Feeling first, then the name").

## Where things are

- `js/words.js`: **every word in the game.** The title and subtitle are Jason's. The rest is Claude's draft, waiting for Jason's pass. Edit them there and nowhere else.
- `js/m4.js`: turning in four dimensions, and the reference slicers the tests use.
- `js/shapes.js`, `js/town.js`: building in four dimensions, the street grid, the landmarks, collisions, the walkshed.
- `js/beings.js`: everyone who lives there. Each is a cluster of 4D ellipsoids.
- `js/gl.js`: drawing. Tetrahedra and ellipsoids are sliced on the graphics card.
- `js/sound.js`: all sound is made on the spot. The reverb is a four-dimensional room's.
- `js/main.js`: walking, turning, the camera, the stops, the leaflet, the ball compass.
- `test/check.mjs`: checks the claims above by computing them. `test/walk.mjs`: a headless visitor walks the whole route through the
  real controls and walls and must collect all eight stamps. `test/hands.mjs`: two newcomers, one with a mouse and one with thumbs, learn the
  controls from the prompts through real input. Run all three after any change.

## Sources

- H. P. Lovecraft, "The Call of Cthulhu" (1928): the angle line is quoted word for word.
- 24 is the kissing number in four dimensions: Oleg Musin, *Annals of Mathematics* 168 (2008).
- Ducks: Rattenborg, Lima and Amlaner, "Half-awake to the risk of predation", *Nature* 397 (1999).
- Hagfish, then worms: the order of arrival at a whale fall, after Smith and Baco (2003). The cafés are ours.
- Ana and kata are Charles Howard Hinton's words.
- Type: Grenze and Grenze Gotisch, under the SIL Open Font License (`fonts/`).

Not settled: the notes for *Press W for Fourth* have an open proposal that R'lyeh is itself a whale fall. The gardeners here say "reef",
the sailors say "dead", and the game doesn't decide. That's Jason's call.
