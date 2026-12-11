"""Study 4 in three dimensions: the rooms, walled to their real heights from the February 2024 LiDAR.

For each of Study 4's three corner windows (4,000 ft square around Colley x 21st, Granby x Little Creek and Military
Highway x Virginia Beach Boulevard) this writes what the page's wireframe viewer needs (study-4/rooms-3d.html):

  rooms3d-<slug>.json       the footprints, each raised to its roof (LiDAR), and whether it walls a room
  rooms3d-<slug>-5ft.png    per 5-ft cell: R building height (ft), G tree canopy height (ft), B the floor's class
  rooms3d-<slug>-10ft.png   per 10-ft cell: R and G Study 4's room id (low byte, high byte), B unused

The rooms are Study 4's, unchanged (analyze_spaces.rooms: rays every degree to 300 ft at 5-ft steps from open ground
on a 10-ft grid, footprints as walls, enclosed when half the view meets a building within 100 ft, enclosed spots that
touch make a room). The LiDAR only adds height. This survey classifies only ground, water and noise, so buildings and
trees are both unclassified returns, told apart by the city's footprints. Each footprint's roof is the median, over its
5-ft cells, of the highest return in the cell, less the ground (mean ground return, gaps filled from the nearest cell):
the median, so an oak over part of a roof doesn't raise it, and cells under a crown are left out (most of their high
returns are ones a pulse went on past; a bare roof has few). A footprint entirely under a crown has no roof read; it
takes the median height of the standing buildings measured within 300 ft, flagged as estimated ("e": 1) and left out
of the height summaries. Outside footprints, a cell is a tree crown when at least 8
of its returns stand 8 ft or more over the ground (a crown fills a 5-ft cell with them; a power line or a pole crossing
it leaves a few, and a car is under 8 ft).

Floor classes (B of the 5-ft image), drawn in Study 4's order: 0 open ground, 1 water, 2 parking, 3 a room, 4 the
largest room, 5 a building.

Needs data/raw/lidar/*.npz from fetch_lidar.py. A window drawn before all its tiles are in has blank LiDAR where tiles
are missing: those footprints get no height (null) and the page says so.
"""
import json
import os
import sys

import numpy as np
from PIL import Image
from shapely.geometry import box

sys.path.insert(0, os.path.dirname(__file__))
from analyze_spaces import FAR, R, STEP, STUDY, WIN, corners, layers, raster, rooms  # noqa: E402
from walkgraph import RAW  # noqa: E402

LIDAR = os.path.join(RAW, "lidar")
OUT = os.path.join(os.path.dirname(__file__), "..", "output")
SLUG = {"Ghent": "ghent", "Wards Corner": "wards-corner", "Military Circle": "military-circle"}
MIN_BLDG_FT = 6          # a footprint whose roof stands lower than this over the ground isn't standing in February 2024


def mosaic(x0, ytop, w, h):
    """The LiDAR rasters resampled onto a north-up grid of R-ft cells whose top-left corner is (x0, ytop)."""
    xs = x0 + (np.arange(w) + 0.5) * R
    ys = ytop - (np.arange(h) + 0.5) * R
    X, Y = np.meshgrid(xs, ys)
    out = {k: np.full((h, w), np.nan, np.float32) for k in ("ground", "bldg", "tree", "other")}
    out["water"] = np.zeros((h, w), np.uint16)
    out["other_n"] = np.zeros((h, w), np.uint16)
    out["high_n"] = np.zeros((h, w), np.uint16)
    out["multi_n"] = np.zeros((h, w), np.uint16)
    covered = np.zeros((h, w), bool)
    for f in sorted(os.listdir(LIDAR)):
        if not f.endswith(".npz") or f.endswith(".part.npz"):
            continue
        z = np.load(os.path.join(LIDAR, f))
        tx0, ty0, cell = float(z["x0"]), float(z["y0"]), float(z["cell"])
        n = z["ground"].shape[0]
        ix = np.floor((X - tx0) / cell).astype(int)
        iy = np.floor((Y - ty0) / cell).astype(int)
        m = (ix >= 0) & (iy >= 0) & (ix < n - 1) & (iy < n - 1) & ~covered
        if not m.any():
            continue
        for k in out:
            out[k][m] = z[k][iy[m], ix[m]]
        covered |= m
    return out, covered


def fill(a):
    """Fill NaN cells from the nearest filled cell."""
    from scipy import ndimage
    bad = np.isnan(a)
    if bad.all():
        return a
    _, (r, c) = ndimage.distance_transform_edt(bad, return_indices=True)
    return a[r, c]


EYE = 5.5               # eye height, ft
VSTEP, VRAYS = 4, 120    # the vertical summary samples open ground every VSTEP cells (20 ft), on rays every 3 degrees


def fin(v):
    """A float for the JSON, or None past the 300-ft reach (JSON has no Infinity)."""
    return float(v) if np.isfinite(v) else None


def vertical(hb, tree, cls, lab):
    """The room's third dimension, from a person's eye on open ground: how high the walls rise, how much sky is left.

    Per spot and ray (to 300 ft in 5-ft steps), the elevation angle of the highest wall top along the ray; the spot's
    wall angle is the median over its rays, and its open sky is 1 - mean(sin^2) of those angles (the sky view factor of
    a ring of walls). With trees, crowns count toward the sky but not toward the walls (you see under them). Walls of
    unknown height (255) are left out of the angles. Summaries are medians over spots in rooms, in the largest room,
    and over all open ground."""
    h, w = hb.shape
    rr, cc = np.mgrid[0:h:VSTEP, 0:w:VSTEP]
    rr, cc = rr.ravel(), cc.ravel()
    m = FAR // R                       # spots at least 300 ft inside the window, so every ray stays inside it
    keep = (cls[rr, cc] != 5) & (cls[rr, cc] != 1) & (rr >= m) & (cc >= m) & (rr < h - m) & (cc < w - m)
    rr, cc = rr[keep], cc[keep]
    steps = np.arange(1, FAR // R + 1)
    wall = np.where(hb == 255, 0, hb).astype(np.float32)
    crown = np.maximum(wall, tree.astype(np.float32))
    n = len(rr)
    ang_w = np.zeros((n, VRAYS), np.float32)
    ang_t = np.zeros((n, VRAYS), np.float32)
    first = np.full((n, VRAYS), np.inf, np.float32)
    dist = steps * R
    for j in range(VRAYS):
        t = 2 * np.pi * j / VRAYS
        r = np.rint(rr[:, None] - np.sin(t) * steps).astype(int)
        c = np.rint(cc[:, None] + np.cos(t) * steps).astype(int)
        out = (r < 0) | (c < 0) | (r >= h) | (c >= w)
        r, c = np.clip(r, 0, h - 1), np.clip(c, 0, w - 1)
        zw = np.where(out, 0, wall[r, c])
        zt = np.where(out, 0, crown[r, c])
        ang_w[:, j] = np.arctan2(np.maximum(zw - EYE, 0), dist).max(1)
        ang_t[:, j] = np.arctan2(np.maximum(zt - EYE, 0), dist).max(1)
        hit = (hb[r, c] > 0) & ~out
        k = hit.argmax(1)
        first[hit.any(1), j] = dist[k[hit.any(1)]]
    deg_w = np.degrees(np.median(ang_w, 1))
    sky_w = 1 - (np.sin(ang_w) ** 2).mean(1)
    sky_t = 1 - (np.sin(ang_t) ** 2).mean(1)
    walled = (first <= 100).mean(1)
    room = lab[rr, cc]
    big = cls[rr, cc] == 4
    groups = {"rooms": room > 0, "largest_room": big, "open_ground": np.ones(n, bool),
              "not_in_a_room": room == 0, "parking_not_in_a_room": (cls[rr, cc] == 2) & (room == 0)}
    res = {}
    for key, m in groups.items():
        if m.sum() < 20:
            continue
        res[key] = dict(spots=int(m.sum()), wall_angle_deg=float(np.median(deg_w[m])),
                        sky_open=float(np.median(sky_w[m])), sky_open_with_trees=float(np.median(sky_t[m])),
                        walled_within_100ft=float(np.median(walled[m])),
                        nearest_wall_ft=fin(np.median(np.median(first[m], 1))))
    return res


def window(name, x, y, L):
    poly = box(x - WIN, y - WIN, x + WIN, y + WIN)
    out, g = rooms(poly, L)
    c = FAR // R
    B, P, W = (g[k][c:-c, c:-c] for k in ("B", "P", "W"))
    lab10 = g["lab"]
    lab = np.kron(lab10, np.ones((STEP, STEP), int))[:g["B"].shape[0], :g["B"].shape[1]][c:-c, c:-c]
    h, w = B.shape
    # The grid's top-left corner, matching analyze_spaces.raster: rows count down from miny + H * R.
    minx, miny, maxx, maxy = poly.buffer(FAR).bounds
    H = int((maxy - miny) / R) + 1
    x0, ytop = minx + c * R, miny + H * R - c * R
    lid, covered = mosaic(x0, ytop, w, h)
    ground = fill(lid["ground"])
    top = np.fmax(lid["bldg"], lid["other"])
    # A cell under a crown: most of its high returns are ones a pulse went on past. A bare roof has few (median 0% on
    # Ghent's central tile, against 93% in crowns). Its highest return is the tree, not the roof, so it isn't read.
    leafy = lid["multi_n"].astype(np.float32) >= 0.5 * np.maximum(lid["high_n"], 1)
    top = np.where(leafy & (lid["high_n"] > 0), np.nan, top)

    # Footprints in the window, each burned with its own id.
    ids = list(L["bt"].query(poly))
    ids = [i for i in ids if L["bld"][i].intersects(poly)]
    F = raster(((k + 1, L["bld"][i]) for k, i in enumerate(ids)), x0, ytop - h * R, w, h)
    # Which footprints wall a room: a room cell within 10 ft of the footprint.
    from scipy import ndimage
    near_room = ndimage.binary_dilation(lab > 0, iterations=2) & (F > 0)
    walls_room = np.zeros(len(ids) + 1, bool)
    walls_room[np.unique(F[near_room])] = True
    walls_big = np.zeros(len(ids) + 1, bool)
    if g["big"]:
        nb = ndimage.binary_dilation(lab == g["big"], iterations=2) & (F > 0)
        walls_big[np.unique(F[nb])] = True

    # Roof per footprint: the median of the highest return in its cells, less the median ground there.
    flat = F.ravel()
    k = flat > 0
    fid, tz, gz, cov = flat[k], top.ravel()[k], ground.ravel()[k], covered.ravel()[k]
    order = np.argsort(fid, kind="stable")
    fid, tz, gz, cov = fid[order], tz[order], gz[order], cov[order]
    starts = np.searchsorted(fid, np.arange(1, len(ids) + 2))
    height = np.full(len(ids) + 1, np.nan)
    gnd = np.full(len(ids) + 1, np.nan)
    for j in range(1, len(ids) + 1):
        a, b = starts[j - 1], starts[j]
        if b <= a or cov[a:b].mean() < 0.5:
            continue
        t = tz[a:b][np.isfinite(tz[a:b])]
        gnd[j] = float(np.median(gz[a:b]))
        if len(t) >= max(2, 0.2 * (b - a)):
            height[j] = float(np.median(t)) - gnd[j]
    # A footprint whose cells are all under a crown has ground but no roof read. It takes the median height of the
    # standing buildings measured within 300 ft (houses on a street are much alike), flagged as estimated, so a ray
    # still meets it at about the right height rather than passing through it.
    est = np.zeros(len(ids) + 1, bool)
    cnt = np.bincount(F.ravel(), minlength=len(ids) + 1).astype(float)
    rows, cols = np.indices(F.shape)
    cr = np.bincount(F.ravel(), rows.ravel(), len(ids) + 1) / np.maximum(cnt, 1)
    cc = np.bincount(F.ravel(), cols.ravel(), len(ids) + 1) / np.maximum(cnt, 1)
    known = np.isfinite(height) & (height >= MIN_BLDG_FT)
    known[0] = False
    hidden = np.where(np.isfinite(gnd) & np.isnan(height))[0]
    hidden = hidden[hidden > 0]
    kj = np.where(known)[0]
    for j in hidden:
        d = np.hypot(cr[kj] - cr[j], cc[kj] - cc[j]) * R
        near = kj[d <= 300]
        if len(near):
            height[j] = float(np.median(height[near]))
            est[j] = True
    standing = np.isfinite(height) & (height >= MIN_BLDG_FT)

    # Building heights burned into the 5-ft grid (what the page's isovists hit), and the trees outside footprints.
    # 255 marks a wall of unknown height (no LiDAR under it); 0 a footprint with nothing standing on it in February 2024.
    hb = np.zeros((h, w), np.float32)
    fh = height[F[F > 0]]
    hb[F > 0] = np.where(standing[F[F > 0]], np.minimum(fh, 254), np.where(np.isnan(fh), 255, 0))
    crown = np.fmax(lid["tree"], np.where(lid["high_n"] >= 8, lid["other"], np.nan))
    tree = np.where(np.isfinite(crown), crown - ground, 0)
    tree = np.where((F == 0) & (tree >= 8), tree, 0)

    cls = np.zeros((h, w), np.uint8)
    cls[W] = 1
    cls[P] = 2
    cls[lab > 0] = 3
    if g["big"]:
        cls[lab == g["big"]] = 4
    cls[B] = 5
    img = np.dstack([np.clip(np.rint(hb), 0, 255), np.clip(np.rint(tree), 0, 255), cls]).astype(np.uint8)
    slug = SLUG[name]
    Image.fromarray(img, "RGB").save(os.path.join(STUDY, f"rooms3d-{slug}-5ft.png"), optimize=True)
    c10 = c // STEP
    L10 = lab10[c10:c10 + (h + 1) // STEP, c10:c10 + (w + 1) // STEP].astype(np.uint16)
    img10 = np.dstack([L10 & 255, L10 >> 8, np.zeros_like(L10)]).astype(np.uint8)
    Image.fromarray(img10, "RGB").save(os.path.join(STUDY, f"rooms3d-{slug}-10ft.png"), optimize=True)

    # Footprints for the wireframe: outer rings, simplified to 1.5 ft, in feet from the corner.
    blds = []
    for j, i in enumerate(ids, 1):
        g_ = L["bld"][i].intersection(poly)
        rings = []
        for p in getattr(g_, "geoms", [g_]):
            if p.geom_type != "Polygon" or p.area < 50:
                continue
            q = p.simplify(1.5)
            rings.append([v for xy in list(q.exterior.coords)[:-1] for v in (round(xy[0] - x), round(xy[1] - y))])
        if not rings:
            continue
        hgt = None if np.isnan(height[j]) else round(float(height[j]), 1)
        b_ = dict(r=rings, h=hgt, g=None if np.isnan(gnd[j]) else round(float(gnd[j]), 1),
                  room=int(walls_big[j]) * 2 or int(walls_room[j]))
        if est[j]:
            b_["e"] = 1
        blds.append(b_)
    sizes = np.bincount(lab10.ravel())[1:] * (R * STEP) ** 2 / 43560
    vert = vertical(hb, tree, cls, lab)
    hs = height[1:][standing[1:] & ~est[1:]]
    hr = height[1:][standing[1:] & walls_room[1:] & ~est[1:]]
    summary = dict(
        footprints=len(blds), measured=int((np.isfinite(height[1:]) & ~est[1:]).sum()),
        under_leaves_estimated=int(est[1:].sum()), standing=int(standing[1:].sum()),
        lidar_cover=float(covered.mean()),
        height_median_ft=float(np.median(hs)) if len(hs) else None,
        height_median_walling_rooms_ft=float(np.median(hr)) if len(hr) else None,
        ground_median_ft=float(np.nanmedian(lid["ground"])) if np.isfinite(lid["ground"]).any() else None,
        tree_cover_of_open=float(((tree > 0) & (F == 0)).sum() / max(1, (F == 0).sum())),
        largest_room_acres=float(sizes.max()) if len(sizes) else 0.0,
        vertical=vert)
    meta = dict(name=name, corner=[x, y], cell_ft=R, size=[w, h], origin=[round(x0 - x), round(ytop - y)],
                room_acres=[0.0] + [round(float(s), 3) for s in sizes], big=int(g["big"]), summary=summary,
                study4=dict(enclosed=out["enclosed"], largest_room_acres=out["largest_room_acres"]))
    json.dump(dict(meta=meta, buildings=blds), open(os.path.join(STUDY, f"rooms3d-{slug}.json"), "w"),
              separators=(",", ":"))
    return meta


def main():
    L = layers()
    res = {}
    for name, (x, y) in corners().items():
        res[name] = window(name, x, y, L)
        print(name, json.dumps(res[name]["summary"]), flush=True)
    json.dump({k: v["summary"] for k, v in res.items()}, open(os.path.join(OUT, "norfolk_rooms3d.json"), "w"),
              indent=1)


if __name__ == "__main__":
    main()
