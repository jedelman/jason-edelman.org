# Demon Flight

A death metal game you play with your whole body, through a webcam, or with the keyboard. It's about ten minutes long.
The dream, the story, the moves and the name are Jason's.

Plain files, no build step. Serve the repo over `localhost` or HTTPS, because browsers give no camera otherwise.
`?from=night` starts at a chapter (`bell`, `run`, `gate`, `towards`, `meet`, `night`, `flight`, `higher`), `&at=30` that many
seconds into its song, and `?lite` uses the smaller pose model, for slower machines.

- `js/story.js` is the game, chapter by chapter. `js/chart.js` says which move is asked for when, in bars. `js/play.js`
  decides whether you did it, and what you've remembered.
- `js/things.js` is what comes at you. `js/places.js` is where. `js/body.js` is you, and your brother.
- `js/ink.js` turns the picture into four inks. `js/kit.js` is shapes, the sky and sparks.
- `js/moves.js` reads a body: joints and times in, named moves out. `js/eye.js` is the camera, MediaPipe's pose model and
  the microphone. `js/figure.js` is the little figure on the signs.
- `js/song.js` plays the music and keeps the one clock everything runs on. `js/main.js` is the page around the game.

## The music

Six songs, and no one else's. `band/score.py` is the notes and `band/hands.py` is how a riff is written down. `band/band.c` is
the guitars, the bass and the throats, all worked out in code. `band/drums.py` is the drummer, who plays recordings of a real
kit, and `band/desk.py` mixes. To make them again you need the kit, which isn't in this repo:
[CrocellKit, the stereo mix](https://drumgizmo.org/kits/CrocellKit/CrocellKit_Stereo_MIX.rar) (561 MB), unpacked. You also
need a C compiler, and Python with numpy and scipy.

    demon-flight/band/make.sh KIT_FOLDER                                 # about three minutes; add a song's name for only that one
    ffmpeg -i demon-flight/out/band/run.wav -b:a 192k demon-flight/music/run.mp3    # and the others

If you change a tempo or a length there, change it in `PIECES` in `js/chart.js` too. The Unreal version keeps the same `band/`
folder in its own repo, so a change to one belongs in both.

## What leaves the computer

No picture and no sound. They're read in the page. The reader's program and its model (about 25 MB) are downloaded from
jsDelivr and Google's model storage, at pinned versions, and checked against SHA-384 fingerprints before they run. The page
keeps how far you got and which shapes you've remembered in the browser's own storage.

`vendor/vision_bundle.mjs` is MediaPipe Tasks Vision 1.3.0 with one change: its usage reports to Google are switched off
(see the note at the top of the file). **Make that change again if you update it.**

## Reading a body, and what the tuning is worth

`node test/reader.mjs` runs the reader over recorded joints (add `6` to keep one picture in six, like a slow machine): three
3D test bodies (Mixamo rigs) doing each move at varied sizes and speeds, filmed by a virtual webcam and read by MediaPipe.
Those bodies aren't people. They have clean outlines, even light and no loose clothes, so expect the thresholds in `T` to
need changing for a real room. "Save my joints as a file" on the end page writes a real run in a form the reader can be
tuned against. `node test/chart.mjs` checks that a body has time to do what the chart asks.

What a flat camera can't see: a chest or hip thrust on its own. It read 0 times out of 12. So the shout is both arms
thrown back, or a real shout into the microphone.

A wind-up can read as the opposite move (raising the hands to strike down reads as a strike up), so the game only listens
for the move it asked for, within about half a second of the beat.

## Licences

MediaPipe is Apache 2.0, three.js is MIT, and Grenze and Grenze Gotisch are under the SIL Open Font License. Each licence
sits beside its files. The drums are the [CrocellKit](https://drumgizmo.org/wiki/doku.php?id=kits:crocellkit), the kit of the
Danish death metal band Crocell, recorded by Lars Muldjord and Jacob Olsen for DrumGizmo.org, in Henry Järvinen's stereo mix,
under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Here they're compressed, mixed and played by code. The page
credits them too, on its last screen.
