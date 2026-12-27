# Greenstone 3D: how the parts fit

`main.js` is the conductor: the frame, her feet, the camera, the ropes and flights, and the order things happen in.
Everything else is a **system**: one file in `js/`, loaded by name (`SYSTEMS` in main.js), whose default export is
`make(X)`. No system imports another. They meet through `X`, events on `X.bus`, and the world.

**The world is DMML's** (`world.js`, `G`). Who is where, who holds what, what is open, which captain stands: those are
facts, and only firing a machine changes them. `G.may(f)` asks, `G.fire(f)` does it and saves. A system never keeps its own
copy of what the world knows; it reads it in `sync()`. If the world refuses, it doesn't happen. The engine owns the frame:
positions, blows, life, breath, sound, light.

## What a system may give back

| | |
|---|---|
| `prompt()` | `{ text, go, f?, d?, rank?, at?, news? }` or null, asked every step. `text` reads as something she does ("Take the lantern"). If `f` (a firing) is given it's fired first, and `go(p)` runs only if the world allowed it. No `go` means "not yet, and why". `d` is how far off, `at` where, `news` that she hasn't heard it; `rank` (default 1) beats distance. Keep to the ranks in main.js ("The ranks are everybody's") |
| `line()` | a line for the reading strip (what she notices here), or '' |
| `murmur()` | what somebeast near might say as she walks by, nothing stopping: one or a list of `{ id, text, who or pos, r?, rank?, once?, heard?, big?, hold? }`. Offer whatever's true now; `murmur.js` picks the moment and the place on the glass |
| `chronicle(f)` | how your firing reads in the corner ("the page kindles the hearth at the mill"), '' for nothing, undefined if it isn't yours |
| `sync()` | the world's facts changed: read them again. Called before the first step too |
| `update(dt)` | every step the world runs. `dt` slows for a few frames when a blow lands |
| `still(dt)` | every step a talk or a menu holds the world still |
| `draw(dt)` | just before each frame is drawn |

A system that throws is dropped and named in `__gs.errors`, and the game goes on without it: check that list.

## Words

Jason, 2026-12-25: "The prose is fantastic but we can spread it out - lighter on explanation, heavy on atmosphere." So the
sentences stay and the briefings go. These hold for every file with a WORDS table.

1. **One breath.** A talk stops the world, so it's short: one page if it can be, two as a rule, three when something
   changes hands. The rest is for next time, or said over their work (`murmur()`).
2. **She sees it, then she's told.** A line waits for the moment it's about: "You'll have noticed you died" is for when she
   has. If the land can say it, nobeast does; if Mercy can, nobeast talks over her.
3. **Never the conclusion.** Looking at a thing gives the thing. What it means, she puts together; it's in her satchel,
   unannounced. No line says why something matters.
4. **No instructions in a beast's mouth**, unless it's how that beast would say it. What a tool does, the prompt says, where it works. A gift gets its name on the screen and no more.
5. **Overheard beats told.** The idle lines are the best of the writing: murmured, unasked, to nobeast.
6. **Quiet is part of it.** Nothing follows a talk, a place's name or a fight for a while. Never two things up at once
   that want reading.
7. **Atmosphere isn't more words.** It's light, weather, sound, beasts busy, and things that happen and aren't remarked on
   (`moments.js`). A change that adds a sentence should take away more than one.
8. **Move, don't rewrite.** v1's lines and the facts' lines stay word for word. Cut a line only when its place has gone.
   A new line is marked `new`, for Jason.
9. **A prompt never promises what it won't do.** If the world would say no, there's no prompt; somebeast near says what's
   lacking (Delve and the ledger, in story.js).
10. **Twice is told.** Nobeast says a thing a third time, nor a second till she's been home twice since
    (`people.spent(who, key)` asks, `took(who, key)` counts). A beast with nothing new and true looks up, and says nothing.
11. **One piece at a time.** Rue's tale comes a piece each time she comes in, and a line about a thing waits until she has come on the thing.

`pace.cjs`, beside `gs.cjs`, counts pages and words with the world stopped.

## What X holds

- `THREE scene camera input Q FROM CLEAR` · `time dt` · `sys` (the other systems, by name; use `X.sys.combat?.x`)
- `G` the world: `one(s, p)`, `at(who)`, `holds(thing, who)`, `may(f)`, `fire(f)`, `walking(here, there)`, `ways`,
  `version`, `heard`, `told`, `loyal(crew)`, and `G.w` (every fact: `G.w.facts` is a Map keyed `subject\u0000predicate`)
- `body` her numbers: `s.life s.breath s.sips s.acorns s.meal s.hearth s.settings`, `maxLife maxBreath maxSips poise`,
  `acorns(n, why)`, `heal(n)`, `rest()`, `flag(name, value?)` (saved), `save()`. `s.settings.soft` ('Blows'):
  how much of one lands on her: 0 all, 1 softer (0.65), 2 softest (0.37; so is `true`, from an old save). (`combat.hurt`)
  'The dark' (`bright`) is `LIFT.value` in n64.js, 0 to 1
- `P` her body: `pos vel face mode grounded` (`mode`: walk, rope, fly, fall) · `C` the camera boom: `yaw pitch dist`
- `lib` the land: `anchors[place]`, `spots`, `arenas`, `height(x, z)`, `waterAt(x, z)`, `landmarks`, `zones`, `camps`, `changes`.
  `height` is the bare ground; what's built on it only `floorBelow` knows, so stand a beast by that.
  In `landmarks`: a new lamp goes in `lanterns` (out of doors) or `deep` (in a room), or it lights nothing; `daws[place]` where a jackdaw sits, with its `.face`, and she can fly only from beside it; the lens keeps clear of `huts`.
  `tower.bell` `{ at, scale, face, up(rung, weeks), lever, rope, lamp }` is where Mercy hangs from the first morning after the supper;
  `table.far` the bench behind the hall's table
- `spot(id, place)` → `{ pos, face }`: where a thing or a beast stands (`lib.spots`, or a guess near the place's anchor,
  `guess: true`). Always place through this
- `floorBelow(x, y, z, far)` (a hit or null) · `collide(dt, body)` moves any `{ pos, vel, r, seg }` body through the
  land · `solidBetween(a, b)` · `ground.push({ bvh, on })` adds something solid · `regions.push(p => place)`
- `speaker(name)` whoever goes by that name near her: `{ rig, pos, size }`; `shot(who)` the lens before that face from the side with clear air, `{ eye, look, bad }` (`bad` 0 is clean):
  it's on whoever speaks (main.js)
- `mats` (stone flag grass leaf wood books slate: vertex-coloured, 32×32 textures, for `kit.js`'s `Builder`) · `n64ify(mat)`
- `daw` on the tower's top, where the bird would go: null, or `{ seat, to, name, over, k, yaw }` (from main.js)
- `lock` what she's locked on to (`{ pos, size }`) · `stop` seconds of hitstop · `shake` 0 to 1 ·
  `view(camera, dt)` a scene's own shot · `fade` 0 to 1 · `wade` scales her walking · `paused`
- `ride({ pts: [[to, paces a second], ...], kind, look | turn, done })` carries her along a line (a crossing, a scene);
  the firing that lets her go comes first · `whyNot(here, there, r)` why a way is shut, in words · `lantern` her light ·
  `begin()` the title is over
- `stand(v)` puts her on her feet · `say(text)` one short line where the prompt goes · `placeName(id)`,
  `thing(id)`, `named(id)` words for ids
- `ui`: `say(who, lines)` (resolves `'left'` if she shuts it early), `menu(title, opts, { lede })` (an opt is `{ label, small, cost, disabled, on, sure, go }`:
  `on` is the one she has; `sure: 'Thirteen weeks?'` asks once more, the way back under her finger, and comes last),
  `notice(big, small, { red })` (`notice('')` wipes it), `toast(text)`, `boss(foe)`, `satchel(tab)`, `table()` who's at it and nothing else,
  `look(text, { id })` words on the glass while the world goes on, that leave when she does (`looking` while they're up), `modal`,
  `faces(whole, hers, more)` the faces nothing's written across (`more`: others, `[{ pos, f: { top } }]`). Only ui.js touches the page's HTML
- `sky`: `hour` `night` (0 to 1) `morning` `dusk` (today's sun, up and down) `week season weather { kind, wind, rain, snow, thunder }`,
  `fires` `[{ place, x, y, z, age }]` the crews' fires (age 0 this week, 1 the next; none once Mercy has rung), `covered(pos)` a roof, `show({ season, hour, weather, phase, rung })` holds a light for a scene (null gives it back) ·
  `pass(weeks, seconds, at)` weeks go by in the light while she rests: a promise, kept when it's morning, with `at()` called once, in the
  middle of the last night, when the weeks are counted · `passing` how far into it, 0 to 1 and back · `rime` frost on the grass, 0 to 1

What the systems lend each other:

- `sys.people`: `where(id)`, `speak(id)`, `gather()` (everybeast to where the world says, at once: in the dark),
  `lend(id)` a beast's rig for a scene and `giveBack(id)`, `facts()`, `next()` what's next in the story. `lead()` is the last thing somebeast told her to go
  and see, if it's still there: `{ text, who, name, about, to }`, in their words, or null (flag `said/leads`). `leads()` is up to two, newest first, no two about the same thing, and Wend's before any till she has the blade. After the bell it's one a season, really said to her or read.
  `unfound()` the fire near whoever put her down that she's never found, or null. `shot`: where the lens stands
  for the one who's speaking, null when it has nowhere good · `noticing` they're all looking at her, home from the hill
- `sys.finds`: `hold(id, big)` the held moment, with a picture (`holding`; `lifting`, while it has the lens too, and a press only ends it: a test waits for that), `regarding` she's at a quiet sight, `seen`, `known`, `burst(pos, n, colours)`, `spine` the ledger on the shelf
- `sys.hearths`: `where(place)`, `lit(place)`, `seat(place, side)`, `week`, `satchel`, `guest` who's come to sit by her, `biding` she's at one, no list up, `wakeAt()` the hearth she'd wake at (her blanket lies there)
- `sys.crossings`: `list`, the seven ways that want a tool and aren't walked · `turnedBack(name, at)`: the first time she's at a
  shut way it says nothing; the second, what would do
- `sys.moments`: `list`, `play(id)`, `now`, `stats`, `lamps`, `lights`, `birds`, `sway(k)` the rope on the frame, `daws(n)` up off the tower. What
  happens as she comes to a place, or from where `unfound()` or `next()` points when she's standing about
- What the land has only at some turn of the world is a `change(when, draw)` in land.js or library.js: crossings.js asks `when` of
  `{ burnt(place), open(way), rung, weeks, spring }` (weeks since the supper, -1 before it) as the world or her week changes, shows it and makes it solid
- `sys.captains`: `foe(id)`, `beaten(id)`, `arena(id)`, `fighting`, `all`, `where(id)`, `enter(id)` (tests); `fallen` the one she's beaten and not done with (drawn whole, and the lens goes round him); `voice(id, text, { key, hold })`
  over his own head, and nothing stops ·
  `held` the place she's fighting him in: a border doesn't count till it's done. What he lets fall is flag
  `finds/fell/<captain>`. Each captain is a file under `js/captains/`; the head of captains.js says what it gives (`asks(foe)` a prompt before it; `lets: true` in a place with one door: three seconds at it without lifting her paw, and he's done with her; nine, and her lid down, for one who's wearing him out)
- `sys.story`: `cast()` `ring()` play the scenes · `scene` which is playing, or null (it sets `X.hushed` and `X.crews.asleep`: nobeast
  chatters or attacks) · `where(id)` a keeper at the gates in the siege, and round the bell after · `table` `keepers` who's there · `drawn(id)` who's sitting in for a captain ·
  `outs()` who's up on Tithe Hill at work this week, and where
- What story.js does by itself, read off the world: whatever she shut the game in the middle of (the casting, the supper, the ending) goes on when she's back; one she has fed comes to sit
  by her after the third fall to the same captain (`story/came`); in the siege, one that's beaten stays beaten (`siege/down`, `siege/gone`); in winter, Tally's nail (`story/nail`)
- **A piece comes home**: scene `home`, five seconds from when the talk with Delve shuts. He lays it in the ring and strikes her once, and heads come up. The eighth isn't struck: the casting follows. `sounding` `{ n, t }` till it's over. A scene with `cut: true` has no dark either side of it, and one press ends it
- **The old porter** lies on his cot by the south gate the first time she passes in a week, and sits up the next (`story/porter`). He's at the supper; after the second ring there's a mound. Nobeast says a
  word about him: keep it so
- **Mercy rings three ways**: `ring()` the supper, once (`mercy/bell ring`); `lull()` the second ring, once, from the next evening (`custom/lulling`); then `toll()` any evening, one stroke, and no firing
- `sys.companions`: `who()` walking with her · `name(id)` `about(id)` `can(id)` `join(id)` `stay(id)` · `beside()` · `where(id)` (null while one she's just fed is on the road home) · `walked()` whoever ever has · `faced()` how
  far she's turned from one at the table · `seatOf(id)` where it'll sit · `hiding` they're down while she holds still · `bearing` the one taking a blow that was hers. One that throws in with her waits for her answer
- `crews` (X.crews): `giving` the one eating what she held out (nobeast walks between; `portrait({ pos, tall, face, rig, dish })` gives it anybeast) · `out` who's at his old fires this week, not at home · `about` where those who'd come for her are · `sat` camps with a crew · `larder()` what she could take off Tamsin's table, or Tamsin, if she's nearer · `beast(id)` → `{ by, says(k), make(more) }`, a crew's beast as itself, to draw or name
- `sys.sound`: `cue(name, data, pos)`, `toll({ vol, dur })`, `supper()` and `lull()` (each gives its length), `quiet(seconds)`.
  A cue's `data` may have `reach`, or `far` (about 26 paces) or `way` (about 42); past three times that it isn't played,
  and while `X.hushed` one without a reach of its own is heard no further than 20

## Events (`X.bus.on(name, fn)`, `X.bus.emit(name, data)`; `'*'` hears all)

| From | Events |
|---|---|
| main | `begin { fresh }`, `fired { f }`, `place { from, to }`, `step { place, run }`, `landed { h }`, `sank { water }`, `back { place, thrown }` |
| combat | `draw { foe, t }` (a bow bent, t seconds), `swing { heavy }`, `hit { foe, dmg, heavy, pos }`, `armor { foe }`, `hurt { dmg, foe, left }`, `guard { foe }`, `parry { foe, with }` (`with`: lid or shard), `broken` (her guard), `winded { what }` (she hadn't the breath for it), `roll`, `sip`, `windup { foe, red }`, `stagger { foe }`, `struck { foe }` (her first on him), `tire { foe, n, how }`, `down { foe, tired }`, `died { foe, place, lacked }`, `fight { on }` |
| hearths | `kindle { place }`, `rest { place }` (every beaten foe gets up again), `eat { food }`, `wake { place }`, `acorns { n, total, why }` (body) |
| people, finds, story | `talk { who }`, `find { id, kind }`, `piece { id }` (one taken), `mercy { n }` (one given to Delve), `cast`, `bell`, `supper` |
| ui | `ui { what }` (move, ok, back, open), `settings { key }` |
| sky | `weather { kind, line, week, season }`, `dusk`, `night`, `thunder { far }` |
| captains, crossings | `captain { id, on, won }`, `spared { id }`, `turned { id }`, `crossed { way, back }`, `planted { place }` |
| gentle | `settled { foe }`, `fed { foe, food }` |
| companions | `company { id, on, hurt }` (somebeast joins her or goes home) |

More from the fight: `phase { foe }`, `slam`, `swoop`, `loose { kind, by }`, `foeswing { red }`, `helm`, `empty` (a dry flask); from Gnaw's, `heap { pos }`
(his larder goes over) and `aghast { pos, n }` (his crew's thoughts on it); her sling, `charged`, `sling { charged }`, `snap { why }`, `acorn { pos }`
(where it fetched up); murmur.js, `murmur { id, who, text }`; somebeast with her, `caught { foe, by, blow }`; Delve's anvil, `hammer { pos }`.
An event with a cue of its name in sound.js is heard without being asked for. Some take something: `rook` { foe } (coming down on her), `snap` { why: 'acorns' } (none left), `mercy` { n, struck }, `clod` { land: seconds in the air, or trap }, `barrow` { n, turn }, `post` { stays }, `aghast` { n }.
sky.js draws all the smoke: `X.sys.hearths.chimneys`' and the camps' in `X.crews.sat`.

## Fights

`X.sys.combat` gives:
- `busy` she's mid-blow, rolling, staggered or down · `inFight`
- `spawn(def, pos, { id, place, group, face, onDown, node })` → a foe · `foes` (live list) · `remove(foe)` · `clear(group)`
- `hurt(dmg, from, { red, knock, demand, foe, over })` hits her, through guard, roll and parry; returns what came of it (`over`: from above, so a raised lid stops it from any side)
- `fx`: `burst(pos, n, color, opts)` (`g` under 0 and `size` 0.15 or more is smoke, drawn soft), `ring(pos, r, seconds, { red })`, `flash(pos, color)`, `glint(pos, color)` (the spark before a blow lands, one size from any distance), `shot(def)` (`onHit`, `onLand`, `onEnd` hear of it)

A **foe** has `id node def pos vel face life maxLife poise state t alive down size target` and a `rig` with `pose(dt, s)`; and `over`, how
high what's drawn over his head goes, which nothing's written across.
A **def** is data, in the 2D game's shape (`KINDS` and `BOSSDEF` in `../index.html`), plus what 3D needs:
`{ name, title, life, speed, r, size, poise, sight, keep, acorns, armor, fly, rig(X), moves, phases, boss }`. A move is
`{ t: melee | combo | lunge | charge | volley | dive | ring | slam | rain | summon | blink | custom, w, a, r, reach, arc, dmg, step, minD, maxD, cd, phase, sw, red, demand, run }`
(w: wind-up seconds, a: active, r: recovery; `by: true` on a lunge: once she has rolled under it, it's gone by). `foes.js` holds the common kinds and `makeBeast(species, opts)`.

**Law of the fight**: five verbs that never change. Pale straw, flickering, is a blow she can guard or parry;
red, steady, can only be rolled (it's read by the steadiness as much as the colour). A bright spark is a blow landing, a dull thud armor. A hurt beast goes dark and squashes, never pale. A raised lid stops whatever isn't red. Till she's won one (`fights/won`) each road has one beast, an easier one. A parry is always the same gold flash, hitstop, stagger and one note of
Mercy, whatever parried. Raising the guard shoves close beasts back a step. Nobeast dies: they go down, and get up
when she rests, because Mercy is broken. Every fall names what was lacking (`demand/*`).

## The gentle way

She need never strike a blow. `X.sys.gentle` (gentle.js): `clean` she hasn't, and it was being counted (flag `gentle/kept`; a save from before it has none) ·
`tied` get or set, and then a press of strike is only a paw to the hilt · `fed()` the wild ones she's fed, `[{ id, kind, place, opts }]` (one that lives in the open is `foe.resident`: nothing locks on it or strikes it). The first blow of hers to land
fires `custom/striking strike` and sets `foe.hers`; a friend's isn't hers, nor its own arrow come back to it. A captain she hasn't struck tires by each blow of his that comes to nothing
(`foe.tire(n, how)`, `def.tires`), and then sits down (`def.sits`); `foe.hush` stops his drums. While he isn't `hers`, a friend's blow is only a push, and it
does a deed of its own instead, which takes nothing off anybeast (companions.js); a wild beast or a post wears out on her lid as well (`gentle.wild(foe)`, `gentle.wind(foe)`; combat.js, `SPENT`); a crew wears out too (crews.js); and with the blade tied a stone comes down before their feet (sling.js). At the supper's end story.js fires `unstruck`; after the last card there's one more (`ui.pacifier()`), and a mark
on the title, kept in the browser beside the saves. **Nobody tells her any of it's there**, and a save not counted hears nothing, nor why.

## Writing it

**A comment goes on a line of its own, or at the very end of one.** A `//` in the middle of a long line takes the rest of it, and something quietly stops happening. (There, `/* */`.)
`check.sh`, beside `gs.cjs`, looks for that, and for names used once, twice or never.

## Trying things

Serve the repo's root (`python3 -m http.server 8770`) and open `/greenstone/3d/`. `?from=start` (the default),
`?from=spine`, `?from=beat0` to `beat16` (the story's own log up to each beat), `?fresh` forgets the save, `?play` skips
the title, `?clear` no fog, `?weather=auto|rain|...` `?hour=17.5`, `?nowild` no strays, `?arms` her hands full,
`?dummies` one of each kind to fight, `?waking` the first morning's shot under `?manual`, `?systems=combat,people` only those, `?manual` steps and draws only when told.

`claude-memory/tools/greenstone/test/gs.cjs` opens it headless; run your script through `pw` beside it. `__gs` in the page
has `X`, `step(n)`, `travel(place)` (by the world's own ways, every step a firing), `press(verb)`, `hold(verb, on)`, `drive(x, z, run)` in world directions, `stand(x, y, z)`,
`standAt(v)`, `prompt`, `read`, `ui.state`, `errors`, `look(eye, at)`. A clean load proves nothing: play it, and look at
every frame. `drive()` isn't input, so it doesn't get her up from a hearth: press something first. `X.sky.show` takes
`season/winter`, not `winter` (that draws the world black).
