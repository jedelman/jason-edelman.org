# Minis

Things from this site rebuilt as [Web Tiles](https://webtil.es), the small sealed apps that run inside a post on
[mu](https://mu.social/apps) and are listed on [appmosphe.re](https://appmosphe.re). A tile can't reach the network or
the camera, and keeps nothing once it closes. This folder isn't served by the site.

## operator-field

The synth at `/operator-field/`, opening with four bass patches (wub, growl, skip, slap) and its own first patch (bell).

    node tiles/operator-field/build.mjs

writes the tile to `.build-cache/tiles/operator-field/`. It is derived from `operator-field/index.html`, so the page
stays the only copy of the synth. If the page changes under one of the swaps, the build stops and names it.

- `presets.mjs`: the patches, and how a synth with no LFO wobbles.
- `manifest.json`: the name, description and size the apps show.
- `banner.png`: the backdrop is the spectrogram of the wub patch, rendered through the synth.
- `fonts/`: Epilogue and IBM Plex Mono, under the Open Font License (`OFL.txt` ships with them).

**To publish:** sign in at <https://appmosphe.re/publish> and give it the built folder. It is public at once. To update
it later, pick the existing tile there rather than a new one, so posts that carry it pick up the change.
