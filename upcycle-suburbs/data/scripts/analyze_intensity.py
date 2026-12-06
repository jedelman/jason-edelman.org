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
  naip      a second witness: NAIP's photograph of 20 June 2025 (fetch_naip.py), red and near-infrared, on the same
            grid. How well NDVI and the photo's brightness sort the city's surfaces, alone and with intensity (each
            window scored by a fit on the other two); where the laser and the photo agree on grass or not, and how often
            the city's map agrees with them there; yards by the parcel's use; and the maps. Only open ground (10 ft or
            more from any crown) is compared: under a crown, the summer photo sees leaves.

  python3 data/scripts/analyze_intensity.py reduce
  python3 data/scripts/analyze_intensity.py lines
  python3 data/scripts/analyze_intensity.py labels
  python3 data/scripts/analyze_intensity.py report
  python3 data/scripts/analyze_intensity.py naip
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
        "source": "USGS 3DEP lidar, VA_HamptonRoads_B23 (flown 19 and 25 February 2024); intensity of single returns, 2.5-ft cells",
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


# ── A second witness: NAIP's summer photograph ──
NAIP = os.path.join(RAW, "naip")
PAVED = ("road", "parking", "driveway", "sidewalk")
USE = {"Single Family - Detached": "houses", "Single Family - Attached": "houses", "Duplex": "houses", "Triplex": "houses",
       "Fourplex": "houses", "Residential": "houses", "Residential Outbuilding": "houses", "Condominium": "apartments",
       "Apartment": "apartments", "Co-op": "apartments", "Commercial": "commercial and industrial",
       "Industrial": "commercial and industrial", "Non-Taxable": "public, church and other untaxed",
       "Vacant Land": "vacant land"}
USES = ["houses", "apartments", "commercial and industrial", "public, church and other untaxed", "vacant land"]
BOTH = CLASSES[:6] + [("sensors disagree", "#d95f8e"), CLASSES[6]]   # the disagree colour passes the validator's
#   colour-vision and normal-vision checks against the other six on every pair, as they do


def use_raster(x0, y0, w):
    """Each cell's parcel use, from the assessor's property use joined to the parcels by GPIN (255: none)."""
    import csv
    from pyproj import Transformer
    from shapely import contains_xy
    from shapely.geometry import box, shape
    from shapely.ops import transform
    to_ft = Transformer.from_crs(4326, 2284, always_xy=True).transform
    to_ll = Transformer.from_crs(2284, 4326, always_xy=True).transform
    use = {r["gpin"]: USE.get(r["property_use"]) for r in csv.DictReader(open(os.path.join(RAW, "assessments.csv")))}
    lo, hi = to_ll(x0, y0), to_ll(x0 + w, y0 + w)
    area = box(lo[0], lo[1], hi[0], hi[1])
    n = int(w / CELL)
    cx, cy = x0 + (np.arange(n) + .5) * CELL, y0 + (np.arange(n) + .5) * CELL
    out = np.full((n, n), 255, np.uint8)
    for f in json.load(open(os.path.join(RAW, "parcels.geojson")))["features"]:
        if not f.get("geometry"):
            continue
        u = use.get(str(f["properties"].get("GPIN")))
        g = shape(f["geometry"])
        if u is None or not g.intersects(area):
            continue
        g = transform(to_ft, g)
        b = g.bounds
        c0, c1 = max(int((b[0] - x0) // CELL), 0), min(int((b[2] - x0) // CELL) + 1, n)
        r0, r1 = max(int((b[1] - y0) // CELL), 0), min(int((b[3] - y0) // CELL) + 1, n)
        if c0 < c1 and r0 < r1:
            GX, GY = np.meshgrid(cx[c0:c1], cy[r0:r1])
            out[r0:r1, c0:c1][contains_xy(g, GX, GY)] = USES.index(u)
    return out


def logit(X, y, iters=300, lr=0.5):
    """A plain logistic regression (standardised features, gradient descent): returns a scoring function."""
    mu, sd = X.mean(0), X.std(0) + 1e-9
    Z = np.c_[(X - mu) / sd, np.ones(len(X))]
    w = np.zeros(Z.shape[1])
    for _ in range(iters):
        w -= lr * Z.T @ (1 / (1 + np.exp(-Z @ w)) - y) / len(y)
    return lambda X2: np.c_[(X2 - mu) / sd, np.ones(len(X2))] @ w


def naip():
    """The LiDAR's surfaces beside NAIP's photograph (fetch_naip.py): how well each, and both, sort the city's surfaces,
    where the two agree, and the maps. Run after report; adds "naip" to its output."""
    from PIL import Image
    from scipy.ndimage import binary_dilation
    rng = np.random.default_rng(0)
    out = json.load(open(OUTPUT))
    cut_ac, cut_cg = out["cuts"]["asphalt|concrete"], out["cuts"]["concrete|grass"]
    index = tiles_index()
    D = {}
    for name, (cx, cy) in CORNERS.items():
        x0, y0 = np.floor((cx - WINDOW / 2) / CELL) * CELL, np.floor((cy - WINDOW / 2) / CELL) * CELL
        W = window(index, x0, y0, WINDOW)
        cls, gi = classify(W, cut_ac, cut_cg, 52000)
        n = np.load(os.path.join(NAIP, name + ".npz"))
        assert float(n["x0"]) == x0 and float(n["y0"]) == y0, "NAIP window off the LiDAR's grid: fetch it again"
        D[name] = dict(W=W, cls=cls, gi=gi, lab=W["label"], naip={k: n[k].astype(np.float32) for k in ("r", "g", "b", "nir")},
                       open=~binary_dilation(np.nan_to_num(W["high_n"]) > 0, iterations=4),   # 10 ft from any crown
                       date=[str(s) for s in n["dates"]], quads=[str(s) for s in n["quads"]])
    # Registration: the shift (in cells) that best sorts sidewalks from yards by NDVI, over all three windows.
    def ndvi_of(nb, dy, dx):
        r, nir = (np.roll(np.roll(nb[k], dy, 0), dx, 1) for k in ("r", "nir"))
        return (nir - r) / np.maximum(nir + r, 1)
    best = None
    for dy in range(-3, 4):
        for dx in range(-3, 4):
            a = np.mean([auc(ndvi_of(d["naip"], dy, dx)[(d["lab"] == LABELS.index("sidewalk")) & d["open"]],
                             ndvi_of(d["naip"], dy, dx)[(d["lab"] == LABELS.index("yard")) & d["open"]], rng) for d in D.values()])
            if best is None or a > best[0]:
                best = (a, dy, dx)
    _, dy, dx = best
    for d in D.values():
        nb = {k: np.roll(np.roll(v, dy, 0), dx, 1) for k, v in d["naip"].items()}
        d["ndvi"] = nanmean3((nb["nir"] - nb["r"]) / np.maximum(nb["nir"] + nb["r"], 1))
        d["bright"] = (nb["r"] + nb["g"] + nb["b"]) / 3
        d["rgb"] = np.stack([nb["r"], nb["g"], nb["b"]], -1)
        d["ok"] = d["open"] & np.isfinite(d["gi"]) & np.isfinite(d["ndvi"])

    def cells(p, lab, key):
        d = D[p]
        return d[key][(d["lab"] == LABELS.index(lab)) & d["ok"]]
    places = list(D)
    # 1. Each pair of surfaces, sorted by intensity, NDVI, the photo's brightness, and all three (fitted on the other
    #    two windows, scored on this one).
    pairs = {}
    for a_lab, b_lab in [("road", "sidewalk"), ("sidewalk", "yard"), ("road", "yard"), ("driveway", "yard"),
                         ("parking", "yard"), ("road", "driveway")]:
        row = {}
        for test in places:
            o = {}
            for key, k2 in (("gi", "laser"), ("ndvi", "ndvi"), ("bright", "photo brightness")):
                v = auc(cells(test, a_lab, key), cells(test, b_lab, key), rng)
                o[k2] = round(max(v, 1 - v), 3)

            def xy(ps):
                Xs, ys = [], []
                for p in ps:
                    for lab, yv in ((a_lab, 0), (b_lab, 1)):
                        X = np.c_[cells(p, lab, "gi"), cells(p, lab, "ndvi"), cells(p, lab, "bright")]
                        k = rng.choice(len(X), min(len(X), 60000), replace=False)
                        Xs.append(X[k])
                        ys.append(np.full(len(k), yv))
                return np.concatenate(Xs), np.concatenate(ys)
            f = logit(*xy([p for p in places if p != test]))
            Xt, yt = xy([test])
            s = f(Xt)
            o["both"] = round(auc(s[yt == 0], s[yt == 1], rng), 3)
            row[test] = o
        pairs[f"{a_lab} | {b_lab}"] = row

    # 2. Grass or not, by each sensor on its own: the laser's cut, and an NDVI cut fitted (on the other two windows)
    #    to sort paved surfaces from yards as evenly well as possible. Where they agree, and how often the city agrees.
    def ndvi_cut(ps):
        pv = np.concatenate([cells(p, lab, "ndvi") for p in ps for lab in PAVED])
        yd = np.concatenate([cells(p, "yard", "ndvi") for p in ps])
        ts = np.arange(-0.15, 0.3, 0.005)
        return float(ts[int(np.argmax([((pv < t).mean() + (yd >= t).mean()) / 2 for t in ts]))])
    agree = {}
    for test in places:
        d, t = D[test], ndvi_cut([p for p in places if p != test])
        ground = d["ok"] & np.isin(d["lab"], [LABELS.index(lab) for lab in PAVED + ("yard",)])
        lg, ng = d["gi"] >= cut_cg, d["ndvi"] >= t
        same, dis = ground & (lg == ng), ground & (lg != ng)
        truth = d["lab"] == LABELS.index("yard")
        by = {}
        for lab in PAVED + ("yard",):
            m = ground & (d["lab"] == LABELS.index(lab))
            by[lab] = {"cells": int(m.sum()), "both grass": round(float((m & lg & ng).sum() / m.sum()), 3),
                       "both not grass": round(float((m & ~lg & ~ng).sum() / m.sum()), 3)}
        agree[test] = {"ndvi_cut": round(t, 3), "agree": round(float(same.sum() / ground.sum()), 3),
                       "city_matches_where_agree": round(float((same & (lg == truth)).sum() / same.sum()), 3),
                       "where_disagree_laser_matches": round(float((dis & (lg == truth)).sum() / dis.sum()), 3),
                       "by_city_label": by}
    # 3. Asphalt against concrete without grass near: inside parking lots (10 ft in from their edges), the cells the
    #    laser calls asphalt against those it calls concrete, by the photo's NDVI.
    from scipy.ndimage import binary_erosion
    lots = {}
    for test in places:
        d = D[test]
        inner = binary_erosion(d["lab"] == LABELS.index("parking"), iterations=4) & d["ok"]
        asph, conc = inner & (d["gi"] < cut_ac), inner & (d["gi"] >= cut_ac) & (d["gi"] < cut_cg)
        lots[test] = {"asphalt_cells": int(asph.sum()), "concrete_cells": int(conc.sum()),
                      "ndvi_median_asphalt": round(float(np.median(d["ndvi"][asph])), 3),
                      "ndvi_median_concrete": round(float(np.median(d["ndvi"][conc])), 3),
                      "auc": round(auc(d["ndvi"][asph], d["ndvi"][conc], rng), 3)}
    # 4. Yards by the parcel's use, and the roofs' brightness in the photo against the laser's split.
    yards, roofs = {}, {}
    for test in places:
        d, t = D[test], agree[test]["ndvi_cut"]
        cx, cy = CORNERS[test]
        x0, y0 = np.floor((cx - WINDOW / 2) / CELL) * CELL, np.floor((cy - WINDOW / 2) / CELL) * CELL
        u = use_raster(x0, y0, WINDOW)
        yd = d["ok"] & (d["lab"] == LABELS.index("yard"))
        lg, ng = d["gi"] >= cut_cg, d["ndvi"] >= t
        yards[test] = {use: {"cells": int((yd & (u == k)).sum()),
                             "both grass": round(float((yd & (u == k) & lg & ng).sum() / max((yd & (u == k)).sum(), 1)), 3),
                             "both not grass": round(float((yd & (u == k) & ~lg & ~ng).sum() / max((yd & (u == k)).sum(), 1)), 3)}
                       for k, use in enumerate(USES) if (yd & (u == k)).sum() >= 300}
        dark, bright = d["bright"][d["cls"] == 4], d["bright"][d["cls"] == 5]
        roofs[test] = {"auc": round(auc(dark, bright, rng), 3), "median_darker": int(np.median(dark)),
                       "median_bright": int(np.median(bright))}
    # 5. The maps: the photo (north up, on the LiDAR's grid), and the surfaces by both: the laser's classes, except
    #    open ground where the photo disagrees on grass or not. Near a crown the photo sees leaves: the laser stands.
    t_all = ndvi_cut(places)
    shares = {}
    for name, d in D.items():
        b = d["cls"].copy()
        ground = d["ok"] & (b <= 2)
        lg, ng = b == 2, d["ndvi"] >= t_all
        b[ground & (lg != ng)] = 6
        b[d["cls"] == 6] = 7
        shares[name] = {BOTH[k][0]: round(float((b == k).mean()), 4) for k in range(len(BOTH))}
        pal = np.array([[int(h[i:i + 2], 16) for i in (1, 3, 5)] for _, h in BOTH], np.uint8)
        im = Image.fromarray(np.ascontiguousarray(b[::-1]).astype(np.uint8), "P")
        im.putpalette(pal.ravel().tolist())
        im.save(os.path.join(STUDY, f"surfaces-{name}-both.png"), optimize=True)
        Image.fromarray(np.clip(d["rgb"][::-1], 0, 255).astype(np.uint8), "RGB").save(
            os.path.join(STUDY, f"surfaces-{name}-photo.jpg"), quality=80, optimize=True, progressive=True)
        print(name, shares[name], flush=True)
    dates = sorted({s for d in D.values() for s in d["date"]})
    out["naip"] = {
        "source": "USDA FPAC NAIP (conus_naip image service), Virginia 2025, quarter-quads " +
                  ", ".join(sorted({q for d in D.values() for q in d["quads"]})) + "; 30 cm, averaged to 2.5-ft cells",
        "dates": dates, "shift_cells": {"north": dy, "east": dx}, "ndvi_cut": round(t_all, 3), "pairs": pairs,
        "agree": agree, "lots": lots, "yards_by_use": yards, "roofs": roofs, "classes": [{"name": c, "colour": h} for c, h in BOTH],
        "shares": shares}
    json.dump(out, open(OUTPUT, "w"), indent=1)
    json.dump(out, open(os.path.join(STUDY, "surfaces.json"), "w"), separators=(",", ":"))
    print("shift", dy, dx, "ndvi cut", round(t_all, 3))
    for k, v in pairs.items():
        print(k, {p: (o["laser"], o["both"]) for p, o in v.items()})


if __name__ == "__main__":
    {"reduce": reduce, "lines": lines, "labels": label_tiles, "report": report, "naip": naip}[sys.argv[1]]()
