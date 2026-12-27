# Headset test

One page that asks whether a phone in an old Google Daydream View can be a place to direct coding sessions from: look at
one to pick it, talk to it, hold a button for yes. This version directs nothing. Each lit house checks one part of the rig:

- **Start:** turning your head to face something, and holding the pad for yes.
- **Voice:** hold the middle button and talk, see what was heard, then hold the pad to send. Nothing is sent anywhere, though
  Chrome turns speech into words on Google's servers. Speech never counts as a yes.
- **Reading:** a sample diff at the smallest size that read comfortably in the first test (17 screen pixels).
- **Lines:** straight lines to check the lens numbers by, and a dial for them.
- **Shim:** a reminder that a Pixel 8's camera bar keeps the phone from sitting level.

Afterwards the page shows its measurements (frame rate, remote, voice, lens bend) to copy. They stay on the phone.

## How it works

Plain modules, WebGL2, no dependencies, no build step.

- `js/view.js`: one shader pass that undoes the lens for each pixel and draws both eyes. The lens numbers (`LENS`) come from
  other owners of the headset, not from Google, and are unconfirmed; that's what Lines is for.
- `js/head.js`: head direction from the phone's motion sensors.
- `js/remote.js`: the Daydream remote over Web Bluetooth. The packet layout was worked out by mrdoob and written up at
  hardfault.life; `daydream-node` (MIT) agrees with it on the bits used here.
- `js/talk.js`: the browser's speech recognizer. `js/land.js`: the shapes and signs. `js/main.js`: the rest.

It needs Chrome on Android for the remote. On any other screen, "Look at it on this screen" works with a mouse or finger.

## Checks

    node headset/test/check.mjs                 # packet and head arithmetic
    node headset/test/look.mjs [folder]         # the whole page with a pretend phone, remote and voice; needs Playwright

Neither one is a phone in a headset. The page is served but nothing links to it, and it's kept out of the sitemap.
