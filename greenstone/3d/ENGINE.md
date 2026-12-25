# Greenstone 3D: how the parts fit

`main.js` is the conductor. It owns the frame, her feet, the camera, the ropes and flights, and the order things happen
in. Everything else is a **system**: one file in `js/`, loaded by name (`SYSTEMS` in main.js), whose default export is
`make(X)`. No system imports another. They meet through `X`, through events on `X.bus`, and through the world.

**The world is DMML's** (`world.js`, `G`). Who is where, who holds what, what is open, who follows whom, which captain
stands: those are facts, and only firing a machine changes them. `G.may(f)` asks, `G.fire(f)` does it and saves. A system
never keeps its own copy of something the world knows; it reads it in `sync()`. If the world refuses, it doesn't happen.
What the engine owns is the frame: positions, blows, life, breath, sound, light.

## What a system may give back

| | |
|---|---|
| `prompt()` | `{ text, go, f?, d?, rank? }` or null, asked every step. `text` reads as something she does ("Take the lantern"). `go(p)` is a function; if `f` (a firing) is given it's fired first and `go` runs only if the world allowed it. No `go` means "not yet, and why". `d` is how far off it is; `rank` (default 1) beats distance |
| `line()` | a line for the reading strip (what she notices here), or '' |
| `chronicle(f)` | how one of your firings reads in the corner ("the page kindles the hearth at the mill"), '' to say nothing, undefined if it isn't yours |
| `sync()` | the world's facts changed: read them again. Called once before the first step |
| `update(dt)` | every step the world runs. `dt` slows for a few frames when a blow lands |
| `still(dt)` | every step while a talk or a menu holds the world still |
| `draw(dt)` | just before each frame is drawn |

A system that throws is dropped and named in `__gs.errors`; the game goes on without it. So check that list.

## What X holds

- `THREE scene camera input Q FROM CLEAR` · `time dt` · `sys` (the other systems, by name; use `X.sys.combat?.x`)
- `G` the world: `one(s, p)`, `at(who)`, `holds(thing, who)`, `may(f)`, `fire(f)`, `walking(here, there)`, `ways`,
  `version`, `heard`, `told`, `loyal(crew)`, and `G.w` (every fact: `G.w.facts` is a Map keyed `subject\u0000predicate`)
- `body` her numbers: `s.life s.breath s.sips s.acorns s.meal s.hearth s.settings`, `maxLife maxBreath maxSips poise`,
  `acorns(n, why)`, `heal(n)`, `rest()`, `flag(name, value?)` (kept with the save), `save()`
- `P` her body: `pos vel face mode grounded` (`mode`: walk, rope, fly, fall) · `C` the camera boom: `yaw pitch dist`
- `lib` the land: `anchors[place]`, `spots`, `arenas`, `height(x, z)`, `waterAt(x, z)`, `landmarks`, `zones`, `camps`
- `spot(id, place)` → `{ pos, face }`: where a thing or a beast stands. From `lib.spots`; if the land hasn't made room yet
  it's a guess near the place's anchor (`guess: true`). Always place through this
- `floorBelow(x, y, z, far)` (a hit or null) · `collide(dt, body)` moves any `{ pos, vel, r, seg }` body through the
  land · `solidBetween(a, b)` · `ground.push({ bvh, on })` adds something solid · `regions.push(p => place)`
- `mats` (stone flag grass leaf wood books slate: vertex-coloured, 32×32 textures, for `kit.js`'s `Builder`) · `n64ify(mat)`
- `lock` what she's locked on to (`{ pos, size }`; the camera follows it) · `stop` seconds of hitstop · `shake` 0 to 1 ·
  `view(camera, dt)` a scene's own shot · `fade` 0 to 1 · `wade` scales her walking · `paused`
- `ride({ pts: [[to, paces a second], ...], kind, look | turn, done })` carries her along a line (the crossings, a scene);
  the firing that lets her go comes first · `whyNot(here, there, r)` why a way is shut, in words · `lantern` her light ·
  `begin()` the title is over
- `stand(v)` puts her on her feet somewhere · `say(text)` one short line where the prompt goes · `placeName(id)`,
  `thing(id)`, `named(id)` words for ids
- `ui`: `say(who, lines)`, `menu(title, opts, { lede })`, `notice(big, small, { red })`, `toast(text)`, `boss(foe)`,
  `modal`. All return promises where there's an answer. Nothing but ui.js touches the page's HTML
- `crews` Tally's crews (`crews.js`)
- `sky`: `hour` (0 to 24) `night` (0 to 1) `week season weather { kind, wind, rain, snow, thunder }`, `covered(pos)` is there
  a roof, `show({ season, hour, weather, phase, rung })` holds a light for a scene (null gives it back)

What the systems lend each other:

- `sys.people`: `where(id)`, `speak(id)`, `gather()` (everybeast to where the world says, at once: call it in the dark),
  `lend(id)` a beast's rig for a scene and `giveBack(id)`, `facts()`, `next()`
- `sys.finds`: `hold(id, big, small)` the held moment, `seen`, `known`, `burst(pos, n, colours)`
- `sys.hearths`: `where(place)`, `lit(place)`, `seat(place, side)`, `week`, `satchel`
- `sys.crossings`: `list`, the seven ways that want a tool and aren't walked
- `sys.captains`: `foe(id)`, `beaten(id)`, `arena(id)`, `fighting`, `all`, `enter(id)` (tests). Each captain is a file under
  `js/captains/`; the head of captains.js says what it gives
- `sys.sound`: `cue(name, data, pos)`, `toll({ vol, dur })`, `supper()` (gives its length), `quiet(seconds)`

## Events (`X.bus.on(name, fn)`, `X.bus.emit(name, data)`; `'*'` hears all)

| From | Events |
|---|---|
| main | `begin { fresh }`, `fired { f }`, `place { from, to }`, `step { place, run }`, `landed { h }`, `sank { water }`, `back { place }` |
| combat | `swing { heavy }`, `hit { foe, dmg, heavy, pos }`, `armor { foe }`, `hurt { dmg, foe, left }`, `guard { foe }`, `parry { foe, with }` (`with`: lid or shard), `broken` (her guard), `roll`, `sip`, `windup { foe, red }`, `stagger { foe }`, `down { foe }`, `died { foe, place, lacked }`, `fight { on }` |
| hearths | `kindle { place }`, `rest { place }` (every beaten foe gets up again), `eat { food }`, `wake { place }`, `acorns { n, total, why }` (body) |
| people, finds, story | `talk { who }`, `find { id, kind }`, `piece { id }` (one taken), `mercy { n }` (one given to Delve), `cast`, `bell`, `supper` |
| ui | `ui { what }` (move, ok, back, open), `settings { key }` |
| sky | `weather { kind, line, week, season }`, `dusk`, `night`, `thunder { far }` |
| captains, crossings | `captain { id, on, won }`, `spared { id }`, `turned { id }`, `crossed { way, back }` |

More from the fight: `phase { foe }`, `slam`, `swoop`, `loose { kind }`, `foeswing { red }`, `helm`, `empty` (a dry flask).
An event that has a cue of its name in sound.js is heard without anybody asking.

## Fights

`X.sys.combat` gives:
- `busy` she's mid-blow, rolling, staggered or down · `inFight`
- `spawn(def, pos, { id, place, group, face, onDown, node })` → a foe · `foes` (live list) · `remove(foe)` · `clear(group)`
- `hurt(dmg, from, { red, knock, demand, foe })` hits her, through guard, roll and parry; returns what came of it
- `fx`: `burst(pos, n, color, opts)`, `ring(pos, r, seconds, { red })`, `flash(pos, color)`, `shot(def)`

A **foe** has `id node def pos vel face life maxLife poise state t alive down size target` and a `rig` with `pose(dt, s)`.
A **def** is data, in the 2D game's shape (`KINDS` and `BOSSDEF` in `../index.html`), plus what 3D needs:
`{ name, title, life, speed, r, size, poise, sight, keep, acorns, armor, fly, rig(X), moves, phases, boss }`. A move is
`{ t: melee | combo | lunge | charge | volley | dive | ring | slam | rain | summon | blink | custom, w, a, r, reach, arc, dmg, step, minD, maxD, cd, phase, sw, red, demand, run }`
(w: wind-up seconds, a: active, r: recovery). `foes.js` holds the common kinds and `makeBeast(species, opts)`.

**Law of the fight** (the design's): five verbs that never change. Orange is a wind-up, red can only be rolled, a bright
spark is a blow landing, a dull thud is armor. A parry is always the same gold flash, hitstop, stagger and one note of
Mercy, whatever parried. Raising the guard shoves close beasts back a step. Nobeast dies: they go down, and get up
again when she rests, because Mercy is broken. Every fall names what was lacking (`demand/*` in the facts).

## Trying things

Serve the repo's root (`python3 -m http.server 8770`) and open `/greenstone/3d/`. `?from=start` (the default),
`?from=spine`, `?from=beat0` to `beat16` (the story's own log up to each beat), `?fresh` forgets the save, `?play` skips
the title, `?clear` is a fog-free day, `?weather=auto|rain|...` `?hour=17.5`, `?nowild` no strays about, `?arms` her hands full,
`?dummies` one of each kind to fight, `?systems=combat,people` loads only those, `?manual` steps and draws only when told.

`claude-memory/tools/greenstone/test/gs.cjs` opens it headless; run your script through `pw` beside it. `__gs` in the page
has everything: `X`, `step(n)`, `travel(place)` (there by the world's own ways, every step a firing), `press(verb)`, `hold(verb, on)`, `drive(x, z, run)` in world directions, `stand(x, y, z)`,
`standAt(v)`, `prompt`, `read`, `ui.state`, `errors`, `look(eye, at)`. A clean load proves nothing: play it, and look at
every frame you make.
