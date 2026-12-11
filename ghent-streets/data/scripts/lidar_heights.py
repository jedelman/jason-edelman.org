"""Measured heights for the parcel explorer, from the USGS LiDAR flown in February 2024.

build_explorer.py gives each building an approximate height (the city's building 'Elevation' field less ~7 ft of
ground) and each tree a height drawn from its trunk diameter. This replaces both with what the LiDAR measured, in
explorer/data/ghent.json, in place:

  buildings  h = the median, over the footprint's 5-ft cells, of each cell's highest return, less the ground there.
             The median keeps a tree over a roof from raising it. Only cells wholly inside the footprint count (their
             centres inside it shrunk by half a cell), so a bay window or a shed doesn't take its neighbour's roof or
             the tree over it. Cells under a crown are left out too: most of their returns are ones the laser pulse
             went on past, which a bare roof almost never gives. A footprint needs 3 cells left to be measured; one
             with fewer (small, or under a crown) keeps its estimate. So does any footprint under 450 sq ft (the size
             build_explorer.py treats as a shed): a dense crown can stop the pulse outright, and over a shed a
             handful of cells is too few to tell. A building
             that steps (a tower over lower wings) gets the median of its roofs, as one block. A footprint whose roof measures under 6 ft (nothing
             standing on it in February 2024) keeps its estimate too, and is counted.
  trees      a sixth field, the tree's measured height in metres: the highest return within 10 ft of the trunk, in
             crown cells outside any footprint (a crown cell holds 8 or more returns standing 8 ft or more over the
             ground, so a wire or a pole beside the tree doesn't count), less the ground. Null where that's under 8 ft (a young tree, or one the
             inventory places off its crown), and the explorer then keeps the height it draws from the diameter. The explorer
             also keeps the diameter's height where the measurement is more than 1.8 times it: most likely a
             neighbour's crown over a young tree (trunks under 8 in read a median 1.5 to 1.7 times taller).
             Null too for a tree in a stack: the inventory records some trees in tight rings, 5 to 49 trees within a
             few metres of one point, which isn't where they stand. A measurement there reads whatever crown is over
             that point, so the stacked trees keep their diameter heights, and are counted.

The LiDAR is USGS 3DEP, project VA_HamptonRoads_B23, flown over Ghent on 19 February 2024 (the points' GPS times;
the tiles' creation dates, June to December 2025, are when they were processed). The trees were bare: a crown is
found from its branches, which return a pulse several times over, as leaves do. Its tiles are fetched and reduced to
5-ft rasters by upcycle-suburbs/data/scripts/fetch_lidar.py (whose AREAS include HC-G2); this reads those rasters.
The survey classifies only ground, water and noise, so roofs and trees are both "unclassified": the footprints tell
them apart. Same state plane grid as the city's layers (NAD83 / Virginia South, US ft), to within about a metre.

  python3 data/scripts/build_explorer.py    # first (fetches the city's layers)
  python3 data/scripts/lidar_heights.py     # then this
"""
import glob
import json
import os

import numpy as np
from scipy.ndimage import distance_transform_edt
from scipy.spatial import cKDTree
from shapely import contains_xy
from shapely.geometry import Polygon

HERE = os.path.dirname(__file__)
OUT = os.path.join(HERE, "../../explorer/data/ghent.json")
TILES = os.path.join(HERE, "../../../upcycle-suburbs/data/raw/lidar")
FT = 0.3048                 # as in build_explorer.py
CELL = 5                    # ft, the rasters' cell
STANDING_FT = 6
TREE_MIN_FT = 8
SHED_FT2 = 450              # build_explorer.py's shed size
TREE_REACH_FT = 10
STACK_M, STACK_N = 2.5, 5     # 5 or more trees each within 2.5 m of the next: a stack, not a planting


def mosaic(x0, y0, w, h):
    """The tiles' rasters on one grid: row 0 at y0 (south), column 0 at x0 (west)."""
    keys = ("ground", "other", "bldg", "high_n", "multi_n")
    out = {k: np.full((h, w), np.nan, np.float32) for k in keys}
    covered = np.zeros((h, w), bool)
    for path in sorted(glob.glob(os.path.join(TILES, "*.npz"))):
        if path.endswith(".part.npz"):
            continue
        t = np.load(path)
        n = t["ground"].shape[0]
        tx, ty = float(t["x0"]), float(t["y0"])
        if tx > x0 + w * CELL or tx + n * CELL < x0 or ty > y0 + h * CELL or ty + n * CELL < y0:
            continue
        gx = np.arange(w) * CELL + x0 + CELL / 2
        gy = np.arange(h) * CELL + y0 + CELL / 2
        ix = ((gx - tx) // CELL).astype(int)
        iy = ((gy - ty) // CELL).astype(int)
        IX, IY = np.meshgrid(ix, iy)
        m = (IX >= 0) & (IY >= 0) & (IX < n - 1) & (IY < n - 1) & ~covered
        for k in keys:
            out[k][m] = t[k][IY[m], IX[m]]
        covered |= m
    top = np.fmax(out["other"], out["bldg"])
    # A cell under a crown: most of its high returns are ones a pulse went on past (a bare roof has almost none). Its
    # highest return is the tree, not the roof, so it isn't read as roof.
    hn, mn = np.nan_to_num(out["high_n"]), np.nan_to_num(out["multi_n"])
    leafy = (hn > 0) & (mn >= 0.5 * hn)
    ground = out["ground"]
    if np.isfinite(ground).any():           # under roofs there's no ground return: take the nearest
        idx = distance_transform_edt(~np.isfinite(ground), return_distances=False, return_indices=True)
        ground = ground[tuple(idx)]
    return top, ground, covered, hn >= 8, leafy


def main():
    data = json.load(open(OUT))
    cx, cy = data["meta"]["centre_ft"]

    def ft(p):
        return cx + p[0] / FT, cy + p[1] / FT

    polys = [Polygon([ft(p) for p in b["poly"]]) for b in data["buildings"]]
    xs = [c for P in polys for c in P.bounds[0::2]] + [ft(t)[0] for t in data["trees"]]
    ys = [c for P in polys for c in P.bounds[1::2]] + [ft(t)[1] for t in data["trees"]]
    x0, y0 = min(xs) - 20, min(ys) - 20
    w, h = int((max(xs) + 20 - x0) // CELL) + 1, int((max(ys) + 20 - y0) // CELL) + 1
    top, ground, covered, crown, leafy = mosaic(x0, y0, w, h)
    GX, GY = np.meshgrid(np.arange(w) * CELL + x0 + CELL / 2, np.arange(h) * CELL + y0 + CELL / 2)
    inside_any = np.zeros((h, w), bool)

    n = dict(buildings=len(polys), measured=0, small=0, under_leaves=0, not_standing=0, no_lidar=0)
    old, new = [], []
    for b, P in zip(data["buildings"], polys):
        bx0, by0, bx1, by1 = P.bounds
        c0, c1 = max(int((bx0 - x0) // CELL), 0), min(int((bx1 - x0) // CELL) + 1, w)
        r0, r1 = max(int((by0 - y0) // CELL), 0), min(int((by1 - y0) // CELL) + 1, h)
        sub = contains_xy(P, GX[r0:r1, c0:c1], GY[r0:r1, c0:c1])
        inside_any[r0:r1, c0:c1] |= sub
        if not covered[r0:r1, c0:c1][sub].all() or not sub.any():
            n["no_lidar" if sub.any() else "small"] += 1
            continue
        if P.area < SHED_FT2:
            n["small"] += 1
            continue
        inner = P.buffer(-CELL / 2)
        whole = contains_xy(inner, GX[r0:r1, c0:c1], GY[r0:r1, c0:c1]) if not inner.is_empty else np.zeros_like(sub)
        tz = top[r0:r1, c0:c1][whole & ~leafy[r0:r1, c0:c1]]
        tz = tz[np.isfinite(tz)]
        if len(tz) < 3:
            n["under_leaves" if whole.sum() >= 3 else "small"] += 1
            continue
        roof = float(np.median(tz) - np.median(ground[r0:r1, c0:c1][sub]))
        if roof < STANDING_FT:
            n["not_standing"] += 1
            continue
        old.append(b["h"])
        b["h"] = round(roof * FT, 1)
        new.append(b["h"])
        n["measured"] += 1

    trees = dict(trees=len(data["trees"]), measured=0, stacked=0)
    pts = np.array([t[:2] for t in data["trees"]], float)
    group = list(range(len(pts)))

    def root(i):
        while group[i] != i:
            group[i] = group[group[i]]
            i = group[i]
        return i
    for a, b in cKDTree(pts).query_pairs(STACK_M):
        group[root(a)] = root(b)
    size = np.bincount([root(i) for i in range(len(pts))], minlength=len(pts))
    stacked = [size[root(i)] >= STACK_N for i in range(len(pts))]
    reach = int(TREE_REACH_FT // CELL)
    for t, st in zip(data["trees"], stacked):
        if st:
            t[5:] = [None]
            trees["stacked"] += 1
            continue
        x, y = ft(t)
        c, r = int((x - x0) // CELL), int((y - y0) // CELL)
        win = (slice(max(r - reach, 0), r + reach + 1), slice(max(c - reach, 0), c + reach + 1))
        d = np.hypot(GX[win] - x, GY[win] - y) <= TREE_REACH_FT
        ok = d & ~inside_any[win] & covered[win] & crown[win] & np.isfinite(top[win])
        z = (top[win] - ground[win])[ok]
        hm = float(z.max()) if len(z) else 0.0
        t[5:] = [round(hm * FT, 1) if hm >= TREE_MIN_FT else None]
        trees["measured"] += hm >= TREE_MIN_FT

    data["meta"]["heights"] = (
        "measured: USGS 3DEP lidar, VA_HamptonRoads_B23 (flown 19 February 2024, the trees bare). A building's height is the "
        "median of the highest return in each 5-ft cell of its footprint, less the ground; a tree's is the highest "
        "return within 10 ft of its trunk, in crown cells (8 or more returns 8 ft or more over the ground) outside the footprints. Cells under a crown are left out of a roof. Footprints too small to measure, or with nothing "
        "standing in February 2024, keep the estimate from the city's 'Elevation' field (less ~7 ft of ground); trees "
        "without a measurement, or stacked (5 or more trees the inventory places within a few metres of one point), keep "
        "the height drawn from their diameter.")
    data["meta"]["lidar"] = {"buildings": n, "trees": trees}
    json.dump(data, open(OUT, "w"), separators=(",", ":"))
    old, new = np.array(old), np.array(new)
    print("buildings", n, "trees", trees)
    if len(new):
        print(f"measured heights, m: median {np.median(new):.1f} (estimate was {np.median(old):.1f}); "
              f"median change {np.median(new - old):+.1f}, middle half {np.percentile(new - old, 25):+.1f} to "
              f"{np.percentile(new - old, 75):+.1f}")


if __name__ == "__main__":
    main()
