# Chorus

A live visualizer for a performer. A camera reads one body, and up to seven dancers, each part classical sculpture and part
building, dance along behind them on a black screen. Jason's brief (2026-12-26): "Visualizer for my Industrial EDM sets - mesh
warping my body to multiple backup dancers who are chimeras of classical sculpture and architecture."

"Chorus" is a working name. In Greek theatre the chorus danced as well as sang, and a chorus effect is one voice played back as several,
slightly late. The page does both.

## At a set

1. Open the page in Chrome or Edge, turn on the camera, and press **Desk in its own window**. Drag the picture to the projector and
   press Z for full screen (or double-click the picture). Keep the desk on the laptop.
2. Give it sound: **This computer's sound** (share the whole screen and tick the audio box), a line in, or MIDI clock. Or tap Enter in time.
   A tap overrules the ear until the ear agrees with it; **Listen again** hands it back sooner. On MIDI clock, one tap puts the beat where you want it.
3. **If the camera can see the screen, drag a box on the camera picture around where you stand.** Otherwise it may follow the giant instead of you.
4. Do it once at home first. The body reader (about 25 MB) is then kept in the browser, but the page itself still needs a connection to load.

The background is pure black so the edge of the screen disappears. Stage light on the screen will undo that.
If the room is too dark for the camera, an infrared lamp beside a camera with no infrared filter, with an infrared-pass filter over its lens,
sees you and not the projection. That is standard practice in installations, not something tried here.
Behind the decks the camera can't see your legs, so the beat moves the statues' legs and you move the rest.

| Key | Does |
| --- | --- |
| Space (hold) | Break: the stone flies apart and the wire keeps dancing. Let go and it heals |
| X | Freeze: they turn back into statues. Again to let them go |
| L | Loop your last 8 beats, so they keep dancing while you mix |
| 1 to 7 | Titan, Many arms, Trio, Line, Canon, Ring, Flank (leaves the middle for you) |
| Q W E R T | Light: Museum, Foundry, Eclipse, Siren, Arc light |
| A S D F | Who leads: Zeus, Nike, Venus, Spear bearer |
| Enter, comma, full stop | Tap the tempo, dance earlier, dance later |
| M, O, B, H, Z | Mirror pairs, auto, black, desk, full screen |

Formation, light and lead changes wait for the next beat. **Auto** changes them every 16 beats, dims and cracks the stone when the kick drops
out, and breaks it when the kick comes back. A change that falls due while the kick is out waits for it to come back.
Choosing any of them yourself turns Auto off. Both hands over your head for a couple of beats and
then down also breaks the stone; "Hands break it" turns that off.

**Lag** is how far behind you each dancer in line runs. **Hold** makes the bodies jump from pose to pose on the beat, instead of flowing.

MIDI: the first map is the Launch Control XL's factory template 1 (channel 9), and **Learn** moves any control to any knob or pad. A knob on a
switch turns it once each time it passes the middle. The knob
and fader numbers come from Jason's own notes on that controller. The button numbers are from memory of Novation's chart and haven't been
checked on the hardware. On Windows a MIDI port usually belongs to one program at a time, so if Ableton has the controller, this won't see it.

`?lite` uses the smaller body model, `?cpu` keeps it off the graphics card, `?q=0` to `?q=6` fixes the drawing quality (0 is sharpest),
`?silent` starts "Just watch" without the test beat.

## Light safety

The kick may brighten the lamps, the fire in the stone and the wire at most three times in any second (`Gate` in `js/beat.js`), whatever the tempo, and Break
may burst at most three times in any second however fast you hit it. `test/show.mjs` checks both. The two are counted separately, and Black, cutting formations and
turning knobs fast by hand aren't counted at all. It is not a certified photosensitivity test. Warn the room.

## What leaves the computer

Nothing from the camera or the sound input. The page downloads MediaPipe's reader from jsDelivr and its model from Google,
pinned to one version and checked against SHA-384 fingerprints before they run. `vendor/vision_bundle.mjs` is MediaPipe Tasks Vision 1.3.0
with its usage reports to Google switched off. **Make that change again if you update it.**

## The files

- `js/body.js`: from a camera's landmarks to a stance, and from a stance to a statue with its own bones and proportions.
- `js/memory.js`: what the chorus remembers of you: lag, hold and loops. `js/dance.js`: the stand-in who dances when nobody is there.
- `js/beat.js`: the clock, the ear, the test beat and the flash limit. `js/show.js`: formations, light, breaking, the automatic director.
- `js/stage.js`: the renderer (three.js, with its own shaders). `js/eye.js` and `js/eye-worker.js`: the camera and body reader.
- `js/midi.js`, `js/desk.js`, `js/main.js`: MIDI, the controls, and the loop that ties it together.
- `forge/`: turns the scans and the cut stone into `cast/*.bin.gz`. `python3 forge/forge.py` rebuilds them; it needs numpy, scipy, trimesh,
  fast-simplification, embreex, scikit-image, networkx and rtree, and fetches the scans into `forge/.cache`.
- `test/`: `node test/body.mjs`, `node test/beat.mjs`, `node test/show.mjs`.

## What has and hasn't been tried

Tried: the arithmetic (the three tests), and the whole page in headless Chromium, with a filmed 3D dancer as the webcam and a pretend MIDI
controller. The poses came through on the right sides. The beat finder was tested on synthetic drums only.
An independent review of the code (2026-12-26) found twelve faults, all since fixed, and most now have a test.

**Not tried:** a real person, a real camera, a dark room, a real graphics card (so the frame rate is unknown), real music, real MIDI gear, sharing a computer's
sound, Firefox or Safari. If it runs slowly it lowers its own quality, unless that makes it no faster,
which means the screen is the slow part. "Sharper" and "Lighter" on the desk override that. If a camera or line input drops out, it looks for the same one every two seconds.

## The cast, and who made it

| Dancer | From |
| --- | --- |
| Zeus | [Zeus or Poseidon from the Artemision](https://en.wikipedia.org/wiki/Artemision_Bronze), plaster cast KAS2100, with a Parthenon for a head |
| Nike | [Winged Victory of Samothrace](https://en.wikipedia.org/wiki/Winged_Victory_of_Samothrace), with a temple doorway for a head. Your arms are her wings |
| Venus | [Venus de Milo](https://en.wikipedia.org/wiki/Venus_de_Milo), plaster cast KAS434/1, whose missing arms are fluted columns |
| Spear bearer | [Doryphoros](https://en.wikipedia.org/wiki/Doryphoros), plaster cast KAS11, wearing a Corinthian capital, on column legs |

- Zeus, Venus and the Doryphoros: scans by SMK, the National Gallery of Denmark, from the Royal Cast Collection. CC0.
- Corinthian capital: Archaeological Museum in Kraków, MAK/AS/2435, by Virtual Museums of Małopolska. CC0.
- **"Winged Victory of Samothrace" by sugikeiko. CC BY.** Their own digital sculpture, not a scan.
- **"Pav V Ionic Capital" by UVA3D, University of Virginia. CC BY.**

All were cut, thinned, joined, rigged and broken up for this, and were fetched through [Objaverse](https://huggingface.co/datasets/allenai/objaverse),
which records each one's licence. Its identifiers are in `SCANS` in `forge/forge.py`. The two CC BY makers have to be credited wherever
this is shown publicly: a line in the set's credits or the event page will do. Scans with a non-commercial licence were left out, because paid sets are
commercial use. The Parthenon (eleven columns deep, not seventeen), the doorway (after the Portara of Naxos) and the columns are built from
proportions in `forge/stone.py`, not scanned.

three.js is MIT, MediaPipe is Apache 2.0 and Barlow Condensed is under the SIL Open Font License; each licence sits beside its files.
