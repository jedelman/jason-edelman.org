"""Draw the network for "Aim for 100" (reach/hundred.py) over the unsprawled map, for the Unsprawled page.

    cd upcycle-suburbs && python3 data/scripts/hundred_map.py

Reads unsprawl-hr/unsprawl.json (the unsprawled class grid) and data/output/reach_u/hundred_lines.json (the local
grid and rapid lines hundred.py wrote), and writes unsprawl-hr/hundred-{light,dark}.webp. Local lines thin, rapid
lines thick, the airport line (ORF to Norfolk's Amtrak station) the last rapid line, its two ends ringed. Today's
Hampton Roads Transit routes, which the run keeps at every 15 minutes, aren't drawn. Rerun after hundred.py.
"""
import os
import sys
import json

import numpy as np
from PIL import Image, ImageDraw

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import twin  # noqa: E402
from unsprawl_ledger import unpack  # noqa: E402

ROOT = os.path.normpath(os.path.join(HERE, "..", ".."))
U = json.load(open(os.path.join(ROOT, "unsprawl-hr", "unsprawl.json")))
L = json.load(open(os.path.join(ROOT, "data", "output", "reach_u", "hundred_lines.json")))
F = twin.FRAMES["hr"]
S = 4  # pixels per 100 m square

TONE = {0: "water", 1: "rest", 2: "lived", 3: "lived", 4: "lived", 5: "rest", 6: "rest", 7: "back", 8: "back"}
PAL = {
    "light": dict(water=(213, 225, 235), rest=(240, 240, 235), lived=(150, 152, 156), back=(196, 222, 182),
                  local=(31, 95, 191), rapid=(205, 72, 10), ring=(22, 25, 29)),
    "dark": dict(water=(15, 29, 43), rest=(33, 37, 42), lived=(112, 116, 122), back=(48, 74, 44),
                 local=(110, 168, 245), rapid=(245, 128, 60), ring=(236, 238, 240)),
}


def px(lat, lon):
    x, y = twin.to_km(F, lon, lat)
    return (x + twin.W_KM / 2) / twin.CELL_KM * S, (twin.H_KM / 2 - y) / twin.CELL_KM * S


def main():
    cls = unpack(U["after"]["classes"], np.uint8, (U["ny"], U["nx"]))
    for mode, p in PAL.items():
        rgb = np.zeros(cls.shape + (3,), np.uint8)
        for c, tone in TONE.items():
            rgb[cls == c] = p[tone]
        im = Image.fromarray(rgb).resize((cls.shape[1] * S, cls.shape[0] * S), Image.NEAREST)
        d = ImageDraw.Draw(im)
        for ln in L["local"]:
            d.line([px(*q) for q in ln], fill=p["local"], width=2, joint="curve")
        for ln in L["rapid"]:
            d.line([px(*q) for q in ln], fill=p["rapid"], width=7, joint="curve")
        a = L["rapid"][-1]
        for q in (a[0], a[-1]):
            x, y = px(*q)
            d.ellipse([x - 13, y - 13, x + 13, y + 13], outline=p["ring"], width=5)
        im.save(os.path.join(ROOT, "unsprawl-hr", f"hundred-{mode}.webp"), quality=82, method=6)
        print(mode, im.size)


if __name__ == "__main__":
    main()
