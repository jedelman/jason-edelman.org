"""Draw the two maps for "In five pictures" (/upcycle-suburbs/in-five-pictures/) from the Unsprawled model.

    cd upcycle-suburbs && python3 data/scripts/five_pictures.py

Reads unsprawl-hr/unsprawl.json (the 100 m class grids, today and unsprawled) and writes, into in-five-pictures/:
  map-today-{light,dark}.webp, map-after-{light,dark}.webp   for the page
and into data/poster/:
  map-today-ink.png, map-after-ink.png                       black only, for the poster (photocopies cleanly)
  qr.svg                                                     the page's address as a QR code

The page's maps have four tones: water; where people live (homes, shops, offices; mixed); land given back (orchard
and marsh); everything else (fields, woods, bases, ports, industry). The poster's have three, in black only: homes and
shops solid, ground given back hatched, the rest white with the shoreline drawn. Rerun after unsprawl.py.
"""
import os
import sys
import json

import numpy as np
from PIL import Image
from scipy import ndimage

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from unsprawl_ledger import unpack  # noqa: E402

ROOT = os.path.normpath(os.path.join(HERE, "..", ".."))
SRC = os.path.join(ROOT, "unsprawl-hr", "unsprawl.json")
OUT = os.path.join(ROOT, "in-five-pictures")
POSTER = os.path.join(ROOT, "data", "poster")
URL = "https://jason-edelman.org/upcycle-suburbs/in-five-pictures/"
SCALE = 3  # pixels per 100 m square

# classes: water, open, residential, mixed, commercial, industrial, military, given back, marsh
TONE = {0: "water", 1: "rest", 2: "lived", 3: "lived", 4: "lived", 5: "rest", 6: "rest", 7: "back", 8: "back"}
PALETTE = {
    "light": {"water": (213, 225, 235), "rest": (236, 236, 230), "lived": (22, 25, 29), "back": (106, 168, 79)},
    "dark":  {"water": (15, 29, 43), "rest": (39, 43, 48), "lived": (236, 238, 240), "back": (106, 163, 74)},
}


def render(cls, pal):
    rgb = np.zeros(cls.shape + (3,), np.uint8)
    for c, tone in TONE.items():
        rgb[cls == c] = pal[tone]
    return Image.fromarray(rgb).resize((cls.shape[1] * SCALE, cls.shape[0] * SCALE), Image.NEAREST)


def ink(cls, scale=4):
    """Black only, for a photocopier: homes and shops solid black, ground given back a bold diagonal hatch (about 18
    lines an inch at poster size), everything else white, and the shoreline drawn in."""
    h, w = cls.shape[0] * scale, cls.shape[1] * scale
    big = np.kron(cls, np.ones((scale, scale), np.uint8))
    yy, xx = np.mgrid[0:h, 0:w]
    img = np.full((h, w), 255, np.uint8)
    img[np.isin(big, [2, 3, 4])] = 0
    hatch = ((xx + yy) % 14) < 5
    img[np.isin(big, [7, 8]) & hatch] = 0
    # the shoreline of the rivers, harbour and bay only: creeks narrower than about 500 m are left out of the line
    wc = ndimage.binary_opening(cls == 0, structure=np.ones((5, 5), bool))
    lab, n = ndimage.label(wc)
    sizes = ndimage.sum(wc, lab, range(1, n + 1))
    wc = np.isin(lab, 1 + np.flatnonzero(sizes >= 400))
    water = np.kron(wc, np.ones((scale, scale), np.uint8)).astype(bool)
    edge = np.zeros_like(water)
    for dy, dx in ((0, 1), (1, 0), (0, -1), (-1, 0), (1, 1), (-1, -1), (2, 0), (0, 2), (-2, 0), (0, -2)):
        edge |= water & ~np.roll(np.roll(water, dy, 0), dx, 1)
    img[edge] = 0
    return Image.fromarray(img)


def main():
    U = json.load(open(SRC))
    os.makedirs(OUT, exist_ok=True)
    os.makedirs(POSTER, exist_ok=True)
    import segno  # pip install segno
    qr = segno.make(URL, error="m")
    qr.save(os.path.join(POSTER, "qr.svg"), scale=1, border=0, dark="#000")
    n = qr.symbol_size(scale=1, border=0)[0]
    svg = open(os.path.join(POSTER, "qr.svg")).read().replace('class="segno"', f'class="segno" viewBox="0 0 {n} {n}"')
    open(os.path.join(POSTER, "qr.svg"), "w").write(svg)
    for name, key in (("today", "today"), ("after", "after")):
        cls = unpack(U[key]["classes"], np.uint8, (U["ny"], U["nx"]))
        for mode, pal in PALETTE.items():
            render(cls, pal).save(os.path.join(OUT, f"map-{name}-{mode}.webp"), "WEBP", quality=88, method=6)
        ink(cls).save(os.path.join(POSTER, f"map-{name}-ink.png"), optimize=True)
        lived = np.isin(cls, [2, 3, 4]).sum() / 100
        back = np.isin(cls, [7, 8]).sum() / 100
        print(f"{name}: lived {lived:.1f} km2, given back {back:.1f} km2")
    for d in (OUT, POSTER):
        for f in sorted(os.listdir(d)):
            if f.startswith(("map-", "qr")):
                print(f, os.path.getsize(os.path.join(d, f)))


if __name__ == "__main__":
    main()
