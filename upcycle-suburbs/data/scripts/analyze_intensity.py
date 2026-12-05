"""What the LiDAR's intensity can tell about surfaces: asphalt, concrete, grass, roof.

Each return carries an intensity: how strongly the surface sent the laser pulse back. Materials send it back
differently: asphalt is dark, concrete and grass are bright. This reads intensity from the 20 tiles fetch_lidar.py --keep
leaves in data/raw/lidar/laz (the three windows and HC-G2) and asks how far it separates the surfaces the city has
mapped.

The survey (USGS 3DEP, VA_HamptonRoads_B23) was flown by a RIEGL VQ-1560i (the USGS project report) on 19 February 2024
over Ghent and Wards Corner and 25 February 2024 over Military Circle (the points' GPS times): the trees bare and the
lawns in winter. Intensity here is the sensor's recorded value (0-65535), not a calibrated reflectance.

  reduce    per tile, 2.5-ft rasters: the median intensity of single returns (a pulse that met one solid surface;
            leaves mostly give several), of single ground returns, their count, and the ground's roughness (the
            spread of ground heights in the cell). Saved to data/raw/lidar/intensity/.
  lines     the calibration check: where two flight lines overlap, the same ground read by each. If the sensor's
            intensity isn't consistent between lines, surfaces can't be compared across them.
  labels    the city's layers as labels, on the same grid: curb-to-curb pavement (roads), sidewalks, driveways,
            parking lots, building footprints (roofs), water, and what's left of each parcel (yards). These are uses,
            not materials: a road is mostly asphalt, a sidewalk mostly concrete, a yard mostly grass.
  report    intensity by label and by place, and how well intensity alone sorts them.

  python3 data/scripts/analyze_intensity.py reduce
  python3 data/scripts/analyze_intensity.py lines
  python3 data/scripts/analyze_intensity.py labels
  python3 data/scripts/analyze_intensity.py report
"""
import glob
import json
import os
import sys

import laspy
import numpy as np

HERE = os.path.dirname(__file__)
RAW = os.path.join(HERE, "../raw")
LAZ = os.path.join(RAW, "lidar/laz")
OUT = os.path.join(RAW, "lidar/intensity")
CELL = 2.5          # ft
TILE = 2500         # ft


def tile_name(path):
    return os.path.basename(path).rsplit(".", 1)[0]


def cell_medians(cell, val, ncell):
    """The median of val in each cell (NaN where empty), and the count."""
    order = np.lexsort((val, cell))
    c, v = cell[order], val[order]
    u, start, cnt = np.unique(c, return_index=True, return_counts=True)
    med = np.full(ncell, np.nan, np.float32)
    lo, hi = v[start + (cnt - 1) // 2].astype(np.float32), v[start + cnt // 2].astype(np.float32)
    med[u] = (lo + hi) / 2
    n = np.zeros(ncell, np.uint16)
    n[u] = np.minimum(cnt, 65535)
    return med, n


def reduce_tile(path):
    las = laspy.read(path)
    x, y, z = np.asarray(las.x), np.asarray(las.y), np.asarray(las.z)
    x0, y0 = float(np.floor(las.header.mins[0] / TILE) * TILE), float(np.floor(las.header.mins[1] / TILE) * TILE)
    n = int(TILE / CELL)
    ix, iy = ((x - x0) // CELL).astype(np.int64), ((y - y0) // CELL).astype(np.int64)
    ok = (ix >= 0) & (iy >= 0) & (ix < n) & (iy < n)
    cell = iy * n + ix
    inten = np.asarray(las.intensity).astype(np.int64)
    c = np.asarray(las.classification)
    single = ok & (np.asarray(las.number_of_returns) == 1) & np.isin(c, (1, 2))
    ground = single & (c == 2)
    out = {"x0": x0, "y0": y0, "cell": CELL}
    m, cnt = cell_medians(cell[single], inten[single], n * n)
    out["i1"], out["n1"] = m.reshape(n, n), cnt.reshape(n, n)
    m, cnt = cell_medians(cell[ground], inten[ground], n * n)
    out["ig"], out["ng"] = m.reshape(n, n), cnt.reshape(n, n)
    # Roughness: the spread of ground heights in the cell (ft), from its points' mean and mean square.
    g = cell[ground]
    s1 = np.bincount(g, z[ground], n * n)
    s2 = np.bincount(g, z[ground] ** 2, n * n)
    k = np.bincount(g, minlength=n * n)
    with np.errstate(invalid="ignore", divide="ignore"):
        sd = np.sqrt(np.maximum(s2 / k - (s1 / k) ** 2, 0))
    out["zsd"] = np.where(k >= 3, sd, np.nan).astype(np.float32).reshape(n, n)
    # Flight lines: each single ground return's line, for the calibration check (kept per 5-ft cell, per line).
    src = np.asarray(las.point_source_id)
    lines = {}
    c5 = (iy // 2) * (n // 2) + ix // 2
    for s in np.unique(src[ground]):
        sel = ground & (src == s)
        med, cnt = cell_medians(c5[sel], inten[sel], (n // 2) ** 2)
        lines[int(s)] = (med, cnt)
    for s, (med, cnt) in lines.items():
        out[f"line_{s}"] = med.reshape(n // 2, n // 2)
        out[f"line_{s}_n"] = cnt.reshape(n // 2, n // 2)
    sa = np.abs(np.asarray(las.scan_angle) * 0.006)
    out["scan_mean"] = (np.bincount(cell[single], sa[single], n * n) /
                        np.maximum(np.bincount(cell[single], minlength=n * n), 1)).astype(np.float32).reshape(n, n)
    return out


def reduce():
    os.makedirs(OUT, exist_ok=True)
    for path in sorted(glob.glob(os.path.join(LAZ, "*.laz"))):
        dst = os.path.join(OUT, tile_name(path) + ".npz")
        if os.path.exists(dst):
            continue
        out = reduce_tile(path)
        np.savez_compressed(dst[:-4] + ".part.npz", **out)
        os.replace(dst[:-4] + ".part.npz", dst)
        print(tile_name(path), "lines", sorted(k for k in out if k.startswith("line_") and not k.endswith("_n")),
              "single-return cells", int(np.isfinite(out["i1"]).sum()), flush=True)


def lines():
    """Overlap: in 5-ft cells read by two lines (4+ single ground returns each), how far apart do they read?"""
    rows = []
    for path in sorted(glob.glob(os.path.join(OUT, "*.npz"))):
        if path.endswith((".part.npz", ".labels.npz")):
            continue
        t = np.load(path)
        ids = sorted(int(k[5:]) for k in t.files if k.startswith("line_") and not k.endswith("_n"))
        for a in range(len(ids)):
            for b in range(a + 1, len(ids)):
                A, B = t[f"line_{ids[a]}"], t[f"line_{ids[b]}"]
                both = (t[f"line_{ids[a]}_n"] >= 4) & (t[f"line_{ids[b]}_n"] >= 4)
                if both.sum() < 200:
                    continue
                d = (A - B)[both]
                r = np.corrcoef(A[both], B[both])[0, 1]
                rows.append((os.path.basename(path)[27:-4], ids[a], ids[b], int(both.sum()),
                             float(np.median(d)), float(np.percentile(np.abs(d - np.median(d)), 50)), float(r)))
    print("tile            line  line   cells  median diff  typical spread  correlation")
    for r in rows:
        print(f"{r[0]:15s} {r[1]:4d} {r[2]:5d} {r[3]:7d} {r[4]:+11.0f} {r[5]:14.0f} {r[6]:12.2f}")
    return rows


LAYERS = [  # label, file, precedence (first wins where they overlap)
    ("water", "hydro_area"), ("roof", "buildings"), ("road", "pavement"), ("parking", "parking"),
    ("driveway", "driveways"), ("sidewalk", "sidewalk_areas")]
LABELS = [n for n, _ in LAYERS] + ["yard"]


def label_tiles():
    """Each tile's cells labelled from the city's layers: a cell takes a label when its centre is half a cell inside
    the polygon (so edge cells, which mix two surfaces, are left out). A yard cell is a parcel's cell at least one cell
    away from every other layer."""
    from pyproj import Transformer
    from scipy.ndimage import binary_dilation
    from shapely import STRtree, contains_xy
    from shapely.geometry import box, shape
    from shapely.ops import transform
    to_ft = Transformer.from_crs(4326, 2284, always_xy=True).transform
    to_ll = Transformer.from_crs(2284, 4326, always_xy=True).transform
    paths = [p for p in sorted(glob.glob(os.path.join(OUT, "*.npz"))) if not p.endswith((".part.npz", ".labels.npz"))]
    tiles = [(p, float(np.load(p)["x0"]), float(np.load(p)["y0"])) for p in paths]
    n = int(TILE / CELL)
    lo = to_ll(min(t[1] for t in tiles), min(t[2] for t in tiles))
    hi = to_ll(max(t[1] for t in tiles) + TILE, max(t[2] for t in tiles) + TILE)
    area = box(lo[0], lo[1], hi[0], hi[1])
    layers = {}
    for name, f in LAYERS + [("parcel", "parcels")]:
        geoms = []
        for feat in json.load(open(os.path.join(RAW, f + ".geojson")))["features"]:
            if not feat.get("geometry"):
                continue
            g = shape(feat["geometry"])
            if g.intersects(area):
                geoms.append(transform(to_ft, g))
        layers[name] = (geoms, STRtree(geoms))
        print(name, len(geoms), flush=True)
    for path, x0, y0 in tiles:
        cx = x0 + (np.arange(n) + 0.5) * CELL
        cy = y0 + (np.arange(n) + 0.5) * CELL
        rasters = {}
        for name in [n_ for n_, _ in LAYERS] + ["parcel"]:
            geoms, tree = layers[name]
            inner, touch = np.zeros((n, n), bool), np.zeros((n, n), bool)
            for i in tree.query(box(x0, y0, x0 + TILE, y0 + TILE)):
                g = geoms[i]
                bx0, by0, bx1, by1 = g.bounds
                c0, c1 = max(int((bx0 - x0) // CELL), 0), min(int((bx1 - x0) // CELL) + 1, n)
                r0, r1 = max(int((by0 - y0) // CELL), 0), min(int((by1 - y0) // CELL) + 1, n)
                if c0 >= c1 or r0 >= r1:
                    continue
                GX, GY = np.meshgrid(cx[c0:c1], cy[r0:r1])
                touch[r0:r1, c0:c1] |= contains_xy(g, GX, GY)
                gi = g.buffer(-CELL / 2)
                if not gi.is_empty:
                    inner[r0:r1, c0:c1] |= contains_xy(gi, GX, GY)
            rasters[name] = (inner, touch)
        lab = np.full((n, n), 255, np.uint8)
        for k, (name, _) in enumerate(LAYERS):
            inner, _t = rasters[name]
            lab[(lab == 255) & inner] = k
        other = np.zeros((n, n), bool)
        for name, _ in LAYERS:
            other |= rasters[name][1]
        yard = rasters["parcel"][0] & ~binary_dilation(other, iterations=1) & (lab == 255)
        lab[yard] = len(LAYERS)
        np.savez_compressed(path[:-4] + ".labels.npz", label=lab)
        print(os.path.basename(path)[27:-4], {LABELS[k]: int((lab == k).sum()) for k in range(len(LABELS))}, flush=True)


# ── The report and the maps ──
CORNERS = {"ghent": (12127540, 3484092), "wards-corner": (12134008, 3500219), "military-circle": (12152875, 3479179)}
WINDOW = 4000       # ft, Study 4's corner windows
CLASSES = [  # what the map calls each cell, from the LiDAR alone, and its colour. The six colours pass the dataviz
    # validator's colour-vision and normal-vision checks on every pair; asphalt and concrete are greys on purpose, so
    # the page names every class in its legend and under the pointer. Cells with no single return (water, mostly)
    # are left blank, the colour of the map's paper.
    ("asphalt", "#2b2b30"), ("concrete", "#d8d2c4"), ("grass", "#8bc34a"), ("tree crown", "#2e7d4f"),
    ("roof, darker", "#6a4fa3"), ("roof, bright", "#5fb6ee"), ("no single return", "#f7f5f0")]
STUDY = os.path.join(HERE, "../../study-4")
OUTPUT = os.path.join(HERE, "../output/norfolk_surfaces.json")


def tiles_index():
    out = {}
    for p in sorted(glob.glob(os.path.join(OUT, "*.npz"))):
        if p.endswith((".part.npz", ".labels.npz")):
            continue
        t = np.load(p)
        out[(int(round(float(t["x0"]))), int(round(float(t["y0"]))))] = p
    return out


def window(index, x0, y0, w):
    """The 2.5-ft rasters, the labels and the 5-ft rasters (doubled) over a square window, row 0 at the south."""
    n = int(w / CELL)
    keys = ("i1", "n1", "ig", "ng")
    out = {k: np.full((n, n), np.nan, np.float32) for k in keys}
    out["label"] = np.full((n, n), 255, np.uint8)
    for k in ("ground5", "top5", "high_n", "multi_n"):
        out[k] = np.full((n, n), np.nan, np.float32)
    m = int(TILE / CELL)
    for (tx, ty), path in index.items():
        if tx >= x0 + w or tx + TILE <= x0 or ty >= y0 + w or ty + TILE <= y0:
            continue
        t, lab = np.load(path), np.load(path[:-4] + ".labels.npz")["label"]
        f5 = np.load(os.path.join(RAW, "lidar", os.path.basename(path)))
        up = lambda a: np.repeat(np.repeat(a, 2, 0), 2, 1)[:m, :m]
        five = {"ground5": f5["ground"], "top5": np.fmax(f5["other"], f5["bldg"]), "high_n": f5["high_n"],
                "multi_n": f5["multi_n"]}
        c0, r0 = int((tx - x0) / CELL), int((ty - y0) / CELL)
        a0, b0 = max(c0, 0), max(r0, 0)
        a1, b1 = min(c0 + m, n), min(r0 + m, n)
        src = (slice(b0 - r0, b1 - r0), slice(a0 - c0, a1 - c0))
        for k in keys:
            out[k][b0:b1, a0:a1] = t[k][src]
        out["label"][b0:b1, a0:a1] = lab[src]
        for k, a in five.items():
            out[k][b0:b1, a0:a1] = up(a.astype(np.float32))[src]
    return out


def nanmean3(a):
    from scipy.ndimage import uniform_filter
    ok = np.isfinite(a)
    s = uniform_filter(np.where(ok, a, 0).astype(np.float64), 3, mode="nearest")
    c = uniform_filter(ok.astype(np.float64), 3, mode="nearest")
    with np.errstate(invalid="ignore", divide="ignore"):
        return np.where(c > 0.3, s / c, np.nan)


def classify(W, cut_ac, cut_cg, cut_roof):
    """Each cell's class, from the LiDAR alone. Crowns and raised surfaces from the 5-ft rasters (a crown holds 8 or
    more returns 8 ft or more up, most of them pulses that went on past; a raised surface stands 8 ft or more over the
    ground without that). Raised surfaces are roofs, split by brightness. The rest is ground, sorted by its intensity
    smoothed over 7.5 ft."""
    from scipy.ndimage import distance_transform_edt
    g = W["ground5"].copy()
    if np.isfinite(g).any():
        g = g[tuple(distance_transform_edt(~np.isfinite(g), return_distances=False, return_indices=True))]
    hn, mn = np.nan_to_num(W["high_n"]), np.nan_to_num(W["multi_n"])
    leafy = (hn > 0) & (mn >= 0.5 * hn)
    crown = (hn >= 8) & leafy
    raised = ((W["top5"] - g) >= 8) & ~leafy
    ground_i = nanmean3(np.where(W["ng"] >= 2, W["ig"], np.nan))
    ground_i = np.where(np.isfinite(ground_i), ground_i, np.where(W["n1"] >= 2, W["i1"], np.nan))
    roof_i = nanmean3(np.where(W["n1"] >= 1, W["i1"], np.nan))
    cls = np.full(g.shape, 6, np.uint8)
    cls[np.isfinite(ground_i) & (ground_i < cut_ac)] = 0
    cls[np.isfinite(ground_i) & (ground_i >= cut_ac) & (ground_i < cut_cg)] = 1
    cls[np.isfinite(ground_i) & (ground_i >= cut_cg)] = 2
    cls[crown] = 3
    cls[raised & ~crown] = 4
    cls[raised & ~crown & (roof_i >= cut_roof)] = 5
    return cls, ground_i


def auc(a, b, rng):
    """P(a random b > a random a)."""
    a = rng.choice(a, min(len(a), 100000), replace=False)
    b = rng.choice(b, min(len(b), 100000), replace=False)
    r = np.concatenate([a, b]).argsort().argsort() + 1
    return float((r[len(a):].sum() - len(b) * (len(b) + 1) / 2) / (len(a) * len(b)))


BLOCKS = {"ghent": (12125000, 3477500, 5000, 10000), "wards-corner": (12130000, 3497500, 7500, 5000),
          "military-circle": (12150000, 3475000, 5000, 7500)}   # x0, y0, width, height: each place's tiles


def streets(index):
    """Each street segment's asphalt: the median single ground return over the city's curb-to-curb pavement within
    12 ft of its centre line, where no crown stands over it. Fresh asphalt is near black and greys as it weathers, so
    this may read paving age; it also reads traffic, patching and concrete. By the city's street class."""
    from pyproj import Transformer
    from shapely import contains_xy
    from shapely.geometry import shape
    from shapely.ops import transform
    to_ft = Transformer.from_crs(4326, 2284, always_xy=True).transform
    feats = json.load(open(os.path.join(RAW, "streets.geojson")))["features"]
    out = {}
    for place, (x0, y0, w, h) in BLOCKS.items():
        side = max(w, h)
        W = window(index, x0, y0, side)
        ig = np.where(W["ng"] >= 2, W["ig"], np.nan)
        road = (W["label"] == LABELS.index("road")) & (np.nan_to_num(W["high_n"]) == 0) & np.isfinite(ig)
        segs = []
        for f in feats:
            if not f.get("geometry"):
                continue
            ln = transform(to_ft, shape(f["geometry"]))
            b = ln.bounds
            if b[0] < x0 + 20 or b[2] > x0 + w - 20 or b[1] < y0 + 20 or b[3] > y0 + h - 20 or ln.length < 250:
                continue
            c0, c1 = int((b[0] - 12 - x0) // CELL), int((b[2] + 12 - x0) // CELL) + 1
            r0, r1 = int((b[1] - 12 - y0) // CELL), int((b[3] + 12 - y0) // CELL) + 1
            GX, GY = np.meshgrid(x0 + (np.arange(c0, c1) + .5) * CELL, y0 + (np.arange(r0, r1) + .5) * CELL)
            m = contains_xy(ln.buffer(12), GX, GY) & road[r0:r1, c0:c1]
            v = ig[r0:r1, c0:c1][m]
            if len(v) < 150:
                continue
            p = f["properties"]
            segs.append({"name": (p.get("FULLNAME") or "").title(), "class": str(p.get("CLASS")), "ft": int(ln.length),
                         "i": int(np.median(v))})
        by = {}
        for sg in segs:
            by.setdefault(sg["class"], []).append(sg["i"])
        segs.sort(key=lambda sg: sg["i"])
        out[place] = {"segments": len(segs),
                      "by_class": {c: {"segments": len(v), "median": int(np.median(v)),
                                       "iqr": [int(x) for x in np.percentile(v, [25, 75])]}
                                   for c, v in sorted(by.items()) if len(v) >= 5},
                      "darkest": segs[:8], "brightest": segs[-8:][::-1]}
        print(place, out[place]["segments"], {c: v["median"] for c, v in out[place]["by_class"].items()}, flush=True)
    return out


def report():
    from PIL import Image
    rng = np.random.default_rng(0)
    index = tiles_index()
    # 1. Intensity by label, over every tile: ground labels by single ground returns (smoothed within the label over
    #    7.5 ft), roofs by single returns.
    from scipy.ndimage import uniform_filter
    by = {lab: [] for lab in LABELS}
    for (tx, ty), path in index.items():
        t, L = np.load(path), np.load(path[:-4] + ".labels.npz")["label"]
        ig = np.where(t["ng"] >= 2, t["ig"], np.nan)
        i1 = np.where(t["n1"] >= 2, t["i1"], np.nan)
        for k, lab in enumerate(LABELS):
            a = np.where(L == k, i1 if lab == "roof" else ig, np.nan)
            ok = np.isfinite(a)
            s = uniform_filter(np.where(ok, a, 0).astype(np.float64), 3)
            c = uniform_filter(ok.astype(np.float64), 3)
            with np.errstate(invalid="ignore", divide="ignore"):
                sm = np.where(c > 0.6, s / c, np.nan)
            by[lab].append(sm[(L == k) & np.isfinite(sm)])
    V = {lab: np.concatenate(v) for lab, v in by.items()}
    # Checks: does intensity drift with scan angle (it shouldn't if the vendor normalised it), and does ground under a
    # crown read darker (branches take part of the pulse)?
    ang = {lab: [] for lab in ("road", "yard")}
    crown = {(lab, c): [] for lab in ("road", "sidewalk", "yard") for c in ("open", "under a crown")}
    for (tx, ty), path in index.items():
        t, L = np.load(path), np.load(path[:-4] + ".labels.npz")["label"]
        f5 = np.load(os.path.join(RAW, "lidar", os.path.basename(path)))
        m = int(TILE / CELL)
        hn = np.repeat(np.repeat(f5["high_n"], 2, 0), 2, 1)[:m, :m]
        ig = np.where(t["ng"] >= 2, t["ig"], np.nan)
        for lab in ang:
            sel = (L == LABELS.index(lab)) & np.isfinite(ig) & (hn == 0)
            ang[lab].append(np.stack([t["scan_mean"][sel], ig[sel]], 1))
        for lab in ("road", "sidewalk", "yard"):
            for c, cm in (("open", hn == 0), ("under a crown", hn >= 8)):
                crown[(lab, c)].append(ig[(L == LABELS.index(lab)) & cm & np.isfinite(ig)])
    checks = {"scan_angle": {}, "under_crown": {}}
    for lab, v in ang.items():
        v = np.concatenate(v)
        checks["scan_angle"][lab] = [{"deg": int(b), "median": int(np.median(v[(v[:, 0] >= b) & (v[:, 0] < b + 4), 1]))}
                                     for b in range(0, 32, 4) if ((v[:, 0] >= b) & (v[:, 0] < b + 4)).sum() >= 1000]
    for (lab, c), v in crown.items():
        v = np.concatenate(v)
        checks["under_crown"].setdefault(lab, {})[c] = {"cells": int(len(v)), "p25_50_75": [int(x) for x in np.percentile(v, [25, 50, 75])]}
    stats = {lab: {"cells": int(len(v)), "p10_25_50_75_90": [int(x) for x in np.percentile(v, [10, 25, 50, 75, 90])]}
             for lab, v in V.items() if len(v)}
    pairs = [("road", "driveway"), ("road", "sidewalk"), ("parking", "yard"), ("road", "yard"), ("sidewalk", "yard"),
             ("driveway", "yard"), ("road", "parking"), ("driveway", "sidewalk")]
    aucs = {f"{a} < {b}": round(auc(V[a], V[b], rng), 3) for a, b in pairs}
    best = None
    for a1 in np.arange(42000, 47000, 100):
        for a2 in np.arange(47000, 52000, 100):
            acc = [(V["road"] < a1).mean(), ((V["sidewalk"] >= a1) & (V["sidewalk"] < a2)).mean(), (V["yard"] >= a2).mean()]
            if best is None or np.mean(acc) > best[0]:
                best = (float(np.mean(acc)), int(a1), int(a2))
    cut_ac, cut_cg, cut_roof = best[1], best[2], 52000
    sorted_as = {lab: {"asphalt": round(float((V[lab] < cut_ac).mean()), 3),
                       "concrete": round(float(((V[lab] >= cut_ac) & (V[lab] < cut_cg)).mean()), 3),
                       "grass": round(float((V[lab] >= cut_cg).mean()), 3)}
                 for lab in ("road", "parking", "driveway", "sidewalk", "yard")}
    # 2. Each window: classes from the LiDAR alone, scored against the city's layers, and the maps.
    places = {}
    for name, (cx, cy) in CORNERS.items():
        x0, y0 = cx - WINDOW / 2, cy - WINDOW / 2
        x0, y0 = np.floor(x0 / CELL) * CELL, np.floor(y0 / CELL) * CELL
        W = window(index, x0, y0, WINDOW)
        cls, gi = classify(W, cut_ac, cut_cg, cut_roof)
        L = W["label"]
        names = [c for c, _ in CLASSES]
        share = {names[k]: round(float((cls == k).mean()), 4) for k in range(len(CLASSES))}
        score = {}
        for k, lab in enumerate(LABELS):
            m = L == k
            if m.sum() < 500:
                continue
            score[lab] = {names[c]: round(float((cls[m] == c).mean()), 3) for c in range(len(CLASSES)) if (cls[m] == c).mean() >= 0.005}
        # Yards that read as asphalt, in the open: paving the city's layers don't show (or bare, dark ground)
        yard = L == LABELS.index("yard")
        open_yard = yard & (cls != 3) & (cls != 4) & (cls != 5)
        roofs = (cls == 4) | (cls == 5)
        places[name] = {
            "classes": share, "by_city_label": score,
            "yard_reading_asphalt": round(float((open_yard & (cls == 0)).sum() / max(open_yard.sum(), 1)), 3),
            "roof_bright_share": round(float((cls == 5).sum() / max(roofs.sum(), 1)), 3),
            "ground_paved_share": round(float(np.isin(cls, (0, 1)).sum() / max(np.isin(cls, (0, 1, 2)).sum(), 1)), 3),
        }
        # Maps, north up: intensity in grey (single returns, all surfaces), and the classes.
        i1 = nanmean3(np.where(W["n1"] >= 1, W["i1"], np.nan))
        g8 = np.clip((i1 - 30000) / (56000 - 30000), 0, 1)
        img = np.where(np.isfinite(g8), 30 + g8 * 225, 18).astype(np.uint8)[::-1]
        Image.fromarray(img, "L").save(os.path.join(STUDY, f"surfaces-{name}-intensity.png"), optimize=True)
        pal = np.array([[int(h[i:i + 2], 16) for i in (1, 3, 5)] for _, h in CLASSES], np.uint8)
        im = Image.fromarray(np.ascontiguousarray(cls[::-1]).astype(np.uint8), "P")   # paletted: exact colours, a third the size
        im.putpalette(pal.ravel().tolist())
        im.save(os.path.join(STUDY, f"surfaces-{name}-classes.png"), optimize=True)
        print(name, json.dumps(places[name])[:400], flush=True)
    out = {
        "source": "USGS 3DEP lidar, VA_HamptonRoads_B23 (flown June to August 2025); intensity of single returns, 2.5-ft cells",
        "labels": "City of Norfolk layers: Road (curb-to-curb pavement), Sidewalk, Driveway, Parking, Buildings, water; "
                  "yards are parcels at least a cell from every other layer. Uses, not materials.",
        "intensity_by_label": stats, "auc": aucs,
        "cuts": {"asphalt|concrete": cut_ac, "concrete|grass": cut_cg, "roof bright": cut_roof,
                 "balanced_accuracy_road_sidewalk_yard": round(best[0], 3), "sorted_as": sorted_as},
        "classes": [{"name": c, "colour": h} for c, h in CLASSES],
        "places": places,
        "checks": checks,
        "streets": streets(index),
        "lines": [{"tile": r[0], "a": r[1], "b": r[2], "cells": r[3], "median_diff": round(r[4]), "spread": round(r[5]),
                   "r": round(r[6], 2)} for r in lines()],
    }
    json.dump(out, open(OUTPUT, "w"), indent=1)
    json.dump(out, open(os.path.join(STUDY, "surfaces.json"), "w"), separators=(",", ":"))
    print("cuts", out["cuts"])
    print("auc", aucs)


if __name__ == "__main__":
    {"reduce": reduce, "lines": lines, "labels": label_tiles, "report": report}[sys.argv[1]]()
