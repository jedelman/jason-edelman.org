"""Fetch the USGS 3DEP LiDAR (flown February 2024) under Study 4's three corner windows, and reduce each tile to rasters.

Source: USGS 3DEP lidar point cloud, project VA_HamptonRoads_B23, work unit VA_HamptonRoads_1_B23, flown over
these windows on 19 and 25 February 2024 (the points' GPS times; the USGS project report gives the work unit's
collection as 17 January to 21 March 2024; the tiles' creation dates, June to December 2025, are processing). The
trees were bare. Its catalogue, a STAC virtual point cloud (.vpc), is on USGS's public S3 bucket (prd-tnm). The tiles (LAZ,
2,500 ft square, 10–21 million points each) are served only from rockyweb.usgs.gov, which rate-limits. So tiles are
fetched one at a time with plain requests, a cut-off download is resumed, and a 429 waits before trying again.

The tiles are in NAD83(2011) / Virginia South (US ft) with NAVD88 heights in US ft (Geoid18), the same grid as the
city's layers (NAD83 / Virginia South, US ft), to within about a metre.

Each tile is reduced to 5-ft cells in data/raw/lidar/<tile>.npz:
  ground   mean height of ground returns (class 2), NaN where a cell has none
  bldg     highest building return (class 6)
  tree     highest vegetation return (classes 3–5)
  other    highest unclassified return (class 1)
  other_n  number of unclassified returns
  high_n   number of unclassified returns 8 ft or more over the ground (a second pass, against the ground above)
  multi_n  how many of those a pulse went on past (not its last return): many under leaves, few on a bare roof
  water    count of water returns (class 9)
Then the LAZ is deleted, unless --keep. This survey classifies only ground, water and noise (checked on its first
tile): buildings and trees are both in class 1, and analyze_rooms3d.py tells them apart by the footprints.

  python3 data/scripts/fetch_lidar.py            # every tile under the three windows, nearest the corners first,
                                                 #   then the AREAS (HC-G2)
  python3 data/scripts/fetch_lidar.py --list     # the tiles, without fetching
  python3 data/scripts/fetch_lidar.py --rereduce # reduce again from the LAZ kept by --keep
"""
import json
import os
import subprocess
import sys
import time

import numpy as np

sys.path.insert(0, os.path.dirname(__file__))
from walkgraph import RAW  # noqa: E402

VPC = ("https://prd-tnm.s3.amazonaws.com/StagedProducts/Elevation/LPC/Projects/VA_HamptonRoads_B23/"
       "VA_HamptonRoads_1_B23/VA_HamptonRoads_1_B23.vpc")
LAZ = ("https://rockyweb.usgs.gov/vdelivery/Datasets/Staged/Elevation/LPC/Projects/VA_HamptonRoads_B23/"
       "VA_HamptonRoads_1_B23/LAZ/")
# Study 4's corners (analyze_spaces.corners(), found where the named streets cross) and its window half-width.
CORNERS = {"ghent": (12127540, 3484092), "wards-corner": (12134008, 3500219), "military-circle": (12152875, 3479179)}
WIN = 2000
# Other areas, as bounding boxes (x0, y0, x1, y1), fetched after the windows. HC-G2 is Ghent Streets' district (its
# outline in ghent-streets/explorer/data/ghent.json), with 300 ft around it.
AREAS = {"hc-g2": (12125601, 3479441, 12128428, 3482672),
         "poplar-hall": (12147527, 3474103, 12152872, 3479273)}  # the civic league's outline, for the front page's drawing
CELL = 5
OUT = os.path.join(RAW, "lidar")


def sh(*args):
    return subprocess.run(args, capture_output=True, text=True)


def catalogue():
    path = os.path.join(OUT, "VA_HamptonRoads_1_B23.vpc")
    if not os.path.exists(path):
        r = sh("curl", "-sS", "--fail", "-o", path, VPC)
        if r.returncode:
            raise SystemExit(f"catalogue: {r.stderr.strip()}")
    return json.load(open(path))["features"]


def tiles(features):
    """Tiles that touch any window, ordered so each corner gets its own tile first, then the nearest others."""
    picks = {}
    for name, (x, y) in CORNERS.items():
        hit = [f for f in features
               if f["bbox"][0] < x + WIN and f["bbox"][3] > x - WIN and f["bbox"][1] < y + WIN and f["bbox"][4] > y - WIN]
        hit.sort(key=lambda f: ((f["bbox"][0] + f["bbox"][3]) / 2 - x) ** 2 + ((f["bbox"][1] + f["bbox"][4]) / 2 - y) ** 2)
        picks[name] = hit
    order, seen = [], set()
    for rank in range(max(len(v) for v in picks.values())):
        for name in CORNERS:
            if rank < len(picks[name]) and picks[name][rank]["id"] not in seen:
                seen.add(picks[name][rank]["id"])
                order.append((name, picks[name][rank]))
    for name, (x0, y0, x1, y1) in AREAS.items():
        for f in features:
            if f["bbox"][0] < x1 and f["bbox"][3] > x0 and f["bbox"][1] < y1 and f["bbox"][4] > y0 and f["id"] not in seen:
                seen.add(f["id"])
                order.append((name, f))
    return order


def complete(path):
    """A LAZ file is whole when its chunk table is there: LASzip writes the table's offset as the first 8 bytes of the
    point data, and the table sits at the end of the file."""
    import struct
    if not os.path.exists(path) or os.path.getsize(path) < 4096:
        return False
    with open(path, "rb") as f:
        head = f.read(375)
        if head[:4] != b"LASF":
            return False
        offset = struct.unpack("<I", head[96:100])[0]
        f.seek(offset)
        table = struct.unpack("<q", f.read(8))[0]
    return 0 < table and os.path.getsize(path) >= table + 8


def download(tile, dest):
    """One plain request at a time, resumed when cut off. A 429 (rockyweb's rate limit) writes nothing (--fail) and
    waits, doubling up to 15 minutes."""
    url = LAZ + tile + ".laz"
    wait = 60
    while not complete(dest):
        r = sh("curl", "-sS", "--fail", "-C", "-", "-o", dest, "-w", "%{http_code}", url)
        if complete(dest):
            return
        code = r.stdout.strip()
        if code in ("429", "503") or r.returncode == 22:
            print(f"  {tile}: {code or r.stderr.strip()}, waiting {wait} s", flush=True)
            time.sleep(wait)
            wait = min(wait * 2, 900)
        elif code == "416":                     # asked to resume past the end: start over
            os.remove(dest)
        else:
            time.sleep(10)


def reduce(tile, laz, bbox):
    import laspy
    x0, y0 = bbox[0], bbox[1]
    n = int(round((bbox[3] - bbox[0]) / CELL)) + 1
    ground_sum, ground_n = np.zeros(n * n), np.zeros(n * n)
    top = {k: np.full(n * n, -np.inf) for k in ("bldg", "tree", "other")}
    water = np.zeros(n * n)
    other_n = np.zeros(n * n)
    classes = {}
    with laspy.open(laz) as f:
        for pts in f.chunk_iterator(2_000_000):
            c = np.asarray(pts.classification)
            ix = np.clip(((np.asarray(pts.x) - x0) // CELL).astype(int), 0, n - 1)
            iy = np.clip(((np.asarray(pts.y) - y0) // CELL).astype(int), 0, n - 1)
            i = iy * n + ix
            z = np.asarray(pts.z)
            for k, v in zip(*np.unique(c, return_counts=True)):
                classes[int(k)] = classes.get(int(k), 0) + int(v)
            g = c == 2
            ground_sum += np.bincount(i[g], z[g], n * n)
            ground_n += np.bincount(i[g], minlength=n * n)
            for key, m in (("bldg", c == 6), ("tree", (c >= 3) & (c <= 5)), ("other", c == 1)):
                np.maximum.at(top[key], i[m], z[m])
            water += np.bincount(i[c == 9], minlength=n * n)
            other_n += np.bincount(i[c == 1], minlength=n * n)
    grids = {k: np.where(np.isfinite(v), v, np.nan).reshape(n, n).astype(np.float32) for k, v in top.items()}
    with np.errstate(invalid="ignore"):
        grids["ground"] = np.where(ground_n > 0, ground_sum / ground_n, np.nan).reshape(n, n).astype(np.float32)
    grids["water"] = water.reshape(n, n).astype(np.uint16)
    grids["other_n"] = other_n.reshape(n, n).astype(np.uint16)
    # Second pass: unclassified returns 8 ft or more over the cell's ground (gaps under roofs filled from the nearest
    # ground). A crown fills a cell with them; a wire or a pole crossing it leaves a few; a car is under 8 ft.
    from scipy.ndimage import distance_transform_edt
    gr = grids["ground"]
    gf = gr[tuple(distance_transform_edt(~np.isfinite(gr), return_distances=False, return_indices=True))].ravel()
    high_n, multi_n = np.zeros(n * n), np.zeros(n * n)
    with laspy.open(laz) as f:
        for pts in f.chunk_iterator(2_000_000):
            c = np.asarray(pts.classification)
            ix = np.clip(((np.asarray(pts.x) - x0) // CELL).astype(int), 0, n - 1)
            iy = np.clip(((np.asarray(pts.y) - y0) // CELL).astype(int), 0, n - 1)
            i = iy * n + ix
            m = (c == 1) & (np.asarray(pts.z) - gf[i] >= 8)
            high_n += np.bincount(i[m], minlength=n * n)
            # Of those, the ones a pulse went on past (not its last return): leaves let a pulse through, a roof
            # doesn't, so a crown over a roof shows as many of these and a bare roof as few.
            past = m & (np.asarray(pts.return_number) < np.asarray(pts.number_of_returns))
            multi_n += np.bincount(i[past], minlength=n * n)
    grids["high_n"] = high_n.reshape(n, n).astype(np.uint16)
    grids["multi_n"] = multi_n.reshape(n, n).astype(np.uint16)
    part = os.path.join(OUT, tile + ".part.npz")      # written whole, then renamed, so a cut-off run leaves no
    np.savez_compressed(part, x0=x0, y0=y0, cell=CELL,  # half-written tile behind
                        classes=json.dumps(classes), **grids)
    os.replace(part, os.path.join(OUT, tile + ".npz"))
    return classes


def main():
    os.makedirs(os.path.join(OUT, "laz"), exist_ok=True)
    order = tiles(catalogue())
    if "--list" in sys.argv:
        for name, f in order:
            print(name, f["id"], f["properties"]["pc:count"])
        return
    for k, (name, f) in enumerate(order, 1):
        tile = f["id"]
        laz = os.path.join(OUT, "laz", tile + ".laz")
        if "--rereduce" in sys.argv:
            if complete(laz):
                t = time.time()
                reduce(tile, laz, f["bbox"])
                print(f"{k}/{len(order)} {name} {tile}: reduced again in {time.time() - t:.0f} s", flush=True)
            continue
        if os.path.exists(os.path.join(OUT, tile + ".npz")):
            continue
        t = time.time()
        download(tile, laz)
        mb = os.path.getsize(laz) / 1e6
        print(f"{k}/{len(order)} {name} {tile}: {mb:.0f} MB in {time.time() - t:.0f} s", flush=True)
        classes = reduce(tile, laz, f["bbox"])
        print(f"  classes {classes}", flush=True)
        if "--keep" not in sys.argv:
            os.remove(laz)


if __name__ == "__main__":
    main()
