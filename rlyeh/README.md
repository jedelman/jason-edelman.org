# Urbanism in 4 Dimensions - Housing Abundance for R'lyeh

A walk round the old town, for one frog in an orange hoodie. Asked for by Jason, 2026-12-22: "It's time. Urbanism, procedural
architecture, and ecology in 4+ dimensions..let's build a cute walkabout for Rl'yeh", in answer to Mobi's #deepseaweek.

**The idea.** The sailors in "The Call of Cthulhu" called R'lyeh's geometry non-Euclidean. Here it isn't. It's flat, ordinary space
with one more direction than they had, seen one 3D slice at a time. So the ground has three directions (east, north, ana), a town
plan is a solid, and everything strange about the place follows from that. There is no trick geometry anywhere: walls are straight,
and every picture is an exact cut.

**And two more.** Jason, 12-22, on what the plus in "4+" was: "the fifth and six dimensions as wrapped spatial dimensions", "something you
could actually walk through". So the space is flat and six-dimensional, and two of its directions are short and join up: the fifth is 14 m
round and the sixth is 7. Whatever is bigger than a loop fills it (the houses, the ground, the Sleeper). Whatever is smaller sits at one
place on it, so if you look along a loop you see it again every time round, yourself included. Half way round the fifth are the same streets,
with other neighbours and teal lanterns.

**Housing abundance** (the title is Jason's, 12-22) is a fact about the place. Within n blocks' walk, flat ground has 2n(n+1) building
plots on its streets and this town has 2n(n+1)(2n+1). At five blocks that's 60 against 660, with the same streets and the same heights.
They're plots, not homes: some hold a green, a café or one of the big stones.

**Run it.** Any static server: `python3 -m http.server -d rlyeh`. No build step, no dependencies, no network. `?at=ring` (or any
stop's id) starts you at a stop, and `?at=stones,w` starts you there facing the other slice. `?q=0` to `?q=4` fixes the picture
quality, which otherwise adjusts itself.

**Controls.** WASD or the left thumb-stick walks; drag looks. **By hand:** Shift-drag (or right-drag, or a second finger) sideways turns
you through the fourth direction, and up tips the slice toward the plan. **Turn** (E, Q, or the button) does an exact quarter: the street
in front of you stays and its other two sides swing in. **Plan** (M, or the button) tips the slice all the way over, until it is the town plan.
**The fifth and sixth** (5 and 6, or their buttons, once you've met the Sleeper) swing your sides out along a loop, and the same key brings
you back. Hold the key or button and drag to do it by hand.

Each control is offered once, when it's useful, and dropped as soon as you've done it. Find one by accident and you're told what you
found (`teach` in `js/main.js`, words in `HANDS`). The leaflet lists them all under "Getting about".

## The nine stops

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
| All the Way Round | turn into the fifth, see somebody ahead, try to catch them up | the fifth is 14 m round. He's 22 m wide, so he meets himself too |

**The choir.** Go close to the Sleeper and there's more in his breath. His chest is a chamber 7 m each way in the four straight directions that
also runs all the way round both loops, and its notes are at 24.5 Hz times the square root of a whole number. Four directions already reach
every whole number (Lagrange, 1770), so the loops add no pitch, only more voices on the ones that are there. Outside him, a note that goes round
a loop dies away within about four metres. From across the yard he has four directions, and up close he has six. The notes, their reach and
how they come and go round a loop are worked out in `js/choir.js`; which of them he sings, and how loudly, is a choice.

A stop gives its name and its fact only after you've done the thing ("Feeling first, then the name").

## Where things are

- `js/words.js`: **every word in the game.** The title and subtitle are Jason's. The rest is Claude's, and Jason passed it (12-22: "Words are solid"). Edit them there and nowhere else.
- `js/m4.js`: turning in four dimensions, and the reference slicers the tests use.
- `js/shapes.js`, `js/town.js`: building in four dimensions, the street grid, the landmarks, collisions, the walkshed.
- `js/beings.js`: everyone who lives there. Each is a cluster of 4D ellipsoids.
- `js/gl.js`: drawing. Tetrahedra and ellipsoids are sliced on the graphics card.
- `js/sound.js`: all sound is made on the spot. The reverb is a four-dimensional room's. `js/choir.js`: what the Sleeper sings.
- `js/main.js`: walking, turning, the camera, the stops, the leaflet, the ball compass.
- `test/trailer.mjs`: films the trailer (`/video/rlyeh-trailer.mp4`) from the walk itself, and renders its score offline from the walk's own sound.
  One rule: **the Sleeper is never in frame**. `check` renders every sixth frame of each shot with him and without him and counts the pixels that differ. (At Johansen's Corner he's taken out of the shot instead.)
- `test/check.mjs`: checks the claims above by computing them. `test/walk.mjs`: a headless visitor walks the whole route through the
  real controls and walls and must collect all nine stamps. `test/hands.mjs`: two newcomers, one with a mouse and one with thumbs, learn the
  controls from the prompts through real input, and two regulars find the fifth and sixth. `test/tilt.mjs`: tilts into the plan and back, with
  the bell and without, and fails if anything jumps from one frame to the next. Run all four after any change.

## Sources

- H. P. Lovecraft, "The Call of Cthulhu" (1928): the angle line is quoted word for word.
- 24 is the kissing number in four dimensions: Oleg Musin, *Annals of Mathematics* 168 (2008).
- Ducks: Rattenborg, Lima and Amlaner, "Half-awake to the risk of predation", *Nature* 397 (1999).
- Hagfish, then worms: the order of arrival at a whale fall, after Smith and Baco (2003). The cafés are ours.
- Extra directions wrapped up small: Theodor Kaluza (1921) and Oskar Klein (1926). Theirs were far too small to walk round.
- Ana and kata are Charles Howard Hinton's words.
- Type: Grenze and Grenze Gotisch, under the SIL Open Font License (`fonts/`).

**Is R'lyeh a whale fall?** Jason, 12-22: "in a sense, yes, R'lyeh is a whalefall - but from space, canonically." In the story the city was
built by "vast, loathsome shapes that seeped down from the dark stars". So he came down from the stars and a town grew on him. The sailors still
say "dead" and the gardeners still say "reef".
