"""Fetch USDA NAIP imagery (red, green, blue and near-infrared) over Study 4's three corner windows.

Source: the National Agriculture Imagery Program's CONUS image service, run by USDA FPAC
(apps.geo.fpac.usda.gov/geo-imagery/rest/services/naip/conus_naip/ImageServer). Over these windows it serves the
2025 Virginia quarter-quads (m_3607614_ne, m_3607606_se, m_3607615_nw), flown 20 June 2025 (their QQDATE and names) at
30 cm: summer, the leaves on, sixteen months after the LiDAR (February 2024, the leaves off).

Each window is fetched in four 2,000-ft quarters at 1.25 ft (bilinear, from the service's own reprojection to NAD83 /
Virginia South, US ft, the city's and the LiDAR's grid), then each 2x2 block is averaged to the 2.5-ft cells of
analyze_intensity.py's windows, on the same origin. The quarter-quads are locked by id, so no older year fills a gap.
The service answers format=bip with the pixels band-interleaved (R, G, B, NIR, one byte each), then a one-bit-per-pixel
validity mask.

Saved to data/raw/naip/<place>.npz: r, g, b, nir (uint8, row 0 at the south, as the LiDAR windows), valid, x0, y0,
cell, and the quarter-quads' names and date.

  python3 data/scripts/fetch_naip.py
"""
import json
import os
import time
import urllib.parse
import urllib.request

import numpy as np

HERE = os.path.dirname(__file__)
OUT = os.path.join(HERE, "../raw/naip")
SERVICE = "https://apps.geo.fpac.usda.gov/geo-imagery/rest/services/naip/conus_naip/ImageServer"
CORNERS = {"ghent": (12127540, 3484092), "wards-corner": (12134008, 3500219), "military-circle": (12152875, 3479179)}
WINDOW = 4000       # ft, as analyze_intensity.py
CELL = 2.5          # ft, as analyze_intensity.py
FETCH = 1.25        # ft, fetched at this and averaged 2x2
QUARTER = 2000      # ft


def get(url, params, binary=False, tries=4):
    q = url + "?" + urllib.parse.urlencode(params)
    for k in range(tries):
        try:
            with urllib.request.urlopen(q, timeout=180) as r:
                return r.read() if binary else json.load(r)
        except Exception as e:  # noqa: BLE001: retry anything the network throws, then give up loudly
            if k == tries - 1:
                raise
            print("  retry", k + 1, e, flush=True)
            time.sleep(5 * (k + 1))


def quads(x0, y0, w):
    """The newest year's quarter-quads over the window: [(id, name, date)]."""
    from pyproj import Transformer
    to_ll = Transformer.from_crs(2284, 4326, always_xy=True).transform
    a, b = to_ll(x0, y0), to_ll(x0 + w, y0 + w)
    d = get(SERVICE + "/query", {"geometry": f"{a[0]},{a[1]},{b[0]},{b[1]}", "geometryType": "esriGeometryEnvelope",
                                 "inSR": 4326, "spatialRel": "esriSpatialRelIntersects", "returnGeometry": "false",
                                 "outFields": "OBJECTID,Name,year_ts,QQDATE", "f": "json"})
    rows = [f["attributes"] for f in d["features"] if f["attributes"].get("year_ts")]
    year = max(r["year_ts"] for r in rows)
    return [(r["OBJECTID"], r["Name"], time.strftime("%Y-%m-%d", time.gmtime(r["QQDATE"] / 1000)))
            for r in rows if r["year_ts"] == year]


def export(x0, y0, w, ids):
    """One square, w ft on a side, at FETCH ft: (bands [n, n, 4] uint8 with row 0 at the north, valid [n, n])."""
    n = int(round(w / FETCH))
    raw = get(SERVICE + "/exportImage", {
        "bbox": f"{x0},{y0},{x0 + w},{y0 + w}", "bboxSR": 2284, "imageSR": 2284, "size": f"{n},{n}",
        "format": "bip", "pixelType": "U8", "bandIds": "0,1,2,3", "interpolation": "RSP_BilinearInterpolation",
        "mosaicRule": json.dumps({"mosaicMethod": "esriMosaicLockRaster", "lockRasterIds": ids}), "f": "image"},
        binary=True)
    px = n * n * 4
    if len(raw) != px + (n * n + 7) // 8:
        raise SystemExit(f"unexpected export size {len(raw)} for {n}x{n}: the service's format may have changed")
    bands = np.frombuffer(raw[:px], np.uint8).reshape(n, n, 4)
    valid = np.unpackbits(np.frombuffer(raw[px:], np.uint8))[: n * n].reshape(n, n).astype(bool)
    return bands, valid


def main():
    os.makedirs(OUT, exist_ok=True)
    for place, (cx, cy) in CORNERS.items():
        path = os.path.join(OUT, place + ".npz")
        if os.path.exists(path):
            print(place, "already fetched: delete", path, "to fetch it again")
            continue
        x0, y0 = np.floor((cx - WINDOW / 2) / CELL) * CELL, np.floor((cy - WINDOW / 2) / CELL) * CELL
        qq = quads(x0, y0, WINDOW)
        print(place, [q[1] for q in qq], flush=True)
        m = int(round(QUARTER / FETCH))
        full = np.zeros((2 * m, 2 * m, 4), np.uint8)
        ok = np.zeros((2 * m, 2 * m), bool)
        for i in range(2):          # i: south to north
            for j in range(2):      # j: west to east
                bands, valid = export(x0 + j * QUARTER, y0 + i * QUARTER, QUARTER, [q[0] for q in qq])
                rows = slice(i * m, (i + 1) * m)
                cols = slice(j * m, (j + 1) * m)
                full[rows, cols] = bands[::-1]          # row 0 at the south
                ok[rows, cols] = valid[::-1]
                print(" ", place, "quarter", i, j, "valid", round(float(valid.mean()), 4), flush=True)
        k = 2 * m // 2
        blocks = full.reshape(k, 2, k, 2, 4).astype(np.float32).mean((1, 3))
        valid = ok.reshape(k, 2, k, 2).all((1, 3))
        out = {b: np.round(blocks[..., n]).astype(np.uint8) for n, b in enumerate(("r", "g", "b", "nir"))}
        np.savez_compressed(path, **out, valid=valid, x0=x0, y0=y0, cell=CELL,
                            quads=np.array([q[1] for q in qq]), dates=np.array(sorted({q[2] for q in qq})))
        print(place, "saved", path, "dates", sorted({q[2] for q in qq}), flush=True)


if __name__ == "__main__":
    main()
