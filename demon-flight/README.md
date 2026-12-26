# Demon Flight: the test page

One question: can a webcam read the game's moves, on the beat, from a living room? Gray shapes come down a twisting
track over a slow riff. Each one asks for a move, and the end page says which moves were read, how far from the beat
they landed, and what the misses were taken for.

Plain files, no build step. Serve the repo over `localhost` or HTTPS, because browsers give no camera otherwise.

- `js/moves.js` reads the body. It takes joints and times and returns named moves. No drawing, camera or clock.
- `js/eye.js` is the camera, MediaPipe's pose model and the microphone.
- `js/stage.js` is the track, `js/figure.js` the figure that shows the moves, `js/riff.js` the music, `js/main.js` the page.
- `?lite` uses the smaller pose model, for slower machines.

## What leaves the computer

No picture and no sound. They're read in the page. The reader's program and its model (about 25 MB) are downloaded from
jsDelivr and Google's model storage, at pinned versions, and checked against SHA-384 fingerprints before they run.

`vendor/vision_bundle.mjs` is MediaPipe Tasks Vision 1.3.0 with one change: its usage reports to Google are switched off
(see the note at the top of the file). **Make that change again if you update it.**

## How it was tuned, and what that's worth

`node test/reader.mjs` runs the reader over recorded joints (add `6` to keep one picture in six, like a slow machine): three 3D test bodies (Mixamo rigs) doing each move at varied
sizes and speeds, filmed by a virtual webcam and read by MediaPipe. Those bodies aren't people. They have clean outlines,
even light and no loose clothes, so expect the thresholds in `T` to need changing for a real room. "Save my joints as a
file" on the end page writes a real run in a form the reader can be tuned against.

What a flat camera can't see: a chest or hip thrust on its own. It read 0 times out of 12. So the shout is both arms
thrown back, or a real shout into the microphone, and the page counts the two separately.

A wind-up can read as the opposite move (raising the hands to strike down reads as a strike up), so the ride only listens
for the move it asked for, within about half a second of the beat.

## Licences

MediaPipe is Apache 2.0, three.js is MIT, and Grenze and Grenze Gotisch are under the SIL Open Font License. Each licence
sits beside its files.
