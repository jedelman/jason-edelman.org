# Headset test

Can a phone in an old Google Daydream View, worn lying down, be a place to direct a swarm of coding sessions from? Each
session is a house in a valley at dusk. Lit wants you, smoking is working, dark is done, and whoever wants you stands closest.

One thumb, on the Daydream remote:

- **Swipe the pad:** go to the next house. There's no head tracking: the picture is fixed to your face and the thumb turns it.
- **Hold the middle button:** talk to that house. It keeps listening through pauses until you let go.
- **Hold the pad down:** yes, keep that. Speech never counts as a yes.
- **Press the bottom button:** talk to everyone.

What was said, and the rig's measurements, are on the page afterwards to copy. The page itself sends nothing, though Chrome turns
speech into words on Google's servers.

## Whose houses

They come in the link, after the `#`, as base64url JSON: `[[name, state, line], ...]`, where state is 0 (wants you), 1 (working) or
2 (done). Browsers don't send that part to a server, but anyone who has the link can read it, so never commit or post one with real
sessions in it. With no list there are three practice houses, one of which checks the lens.

## How it works

Plain modules, WebGL2, no dependencies, no build step.

- `js/view.js`: one shader pass that undoes the lens for each pixel and draws both eyes. The lens numbers (`LENS`) come from
  other owners of the headset, not from Google, and are unconfirmed; the Lines house has a dial for them.
- `js/remote.js`: the Daydream remote over Web Bluetooth. The packet layout was worked out by mrdoob and written up at
  hardfault.life; `daydream-node` (MIT) agrees with it on the bits used here.
- `js/talk.js`: the browser's speech recognizer. `js/land.js`: the shapes and signs. `js/main.js`: the rest.

It needs Chrome on Android for the remote. On any other screen, "Look at it on this screen" works with a mouse or finger.

## Checks

    node headset/test/check.mjs                 # packets and land
    node headset/test/look.mjs [folder] [link]  # the whole page with a pretend remote and voice; needs Playwright

Neither one is a phone in a headset. The page is served but nothing links to it, and it's kept out of the sitemap.
