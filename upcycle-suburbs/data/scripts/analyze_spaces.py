"""Study 4, part one: the connectedness of human spaces, from the city's base map (building footprints, parking lots).

Puddles or a sea. Parking lots with gaps of 10 ft or less closed (a curb or a thin island doesn't divide a lot for
someone walking across it), clipped to civic leagues of 50 acres or more. For each: the share of its ground in
parking, and the lot a parked car sits in, which is the area-weighted mean lot (a league of many small lots and one
huge one reads near the huge one, because that's where most of its cars are).

Rooms. From open ground on a 10-ft grid (not inside a footprint, not on water), a ray every degree out to 300 ft,
stopped by the first footprint it meets: an isovist (Benedikt 1979). A spot is enclosed when at least half its rays
meet a building within 100 ft. Enclosed spots that touch (8 neighbours) make a room, and a room's size is how far a
person can go while staying enclosed. Around each spot, the faces within 100 ft are counted as an effective number:
the exponential of the Shannon entropy of their angular shares (Hill's order-1 number; Jost 2006), with faces told
apart by footprint, by parcel, and by the decade the parcel's building went up (assessor's year). A room's frontage is
the number of separate parcels whose buildings face into it.

Areas: eight civic leagues, and three windows 4,000 ft square, centred on corners found by street name.

Limits: footprints carry no heights, and attached storefronts are merged into one footprint; trees, fences, walls and
parked cars aren't in the data; the layer's date is unchecked.

Reads data/raw/ (fetch_norfolk.py, fetch_street_life.py); writes data/output/norfolk_spaces.json,
data/output/norfolk_parking_leagues.csv, study-4/spaces.json and study-4/rooms-*.png.

    python3 data/scripts/analyze_spaces.py
"""
import json
import os
import time

import numpy as np
import pandas as pd
from PIL import Image, ImageDraw
from scipy import ndimage
from scipy.stats import spearmanr
from shapely import STRtree
from shapely.geometry import box, shape
from shapely.ops import transform, unary_union

from walkgraph import RAW, TO_FT

HERE = os.path.dirname(__file__)
OUT = os.path.join(HERE, "../output")
STUDY = os.path.join(HERE, "../../study-4")
ACRE = 43560
GAP = 5                       # parking: close gaps up to 2 * GAP ft
R, STEP = 5, 2                # raster cell, ft; sample every STEP cells (10 ft)
NRAY, NEAR, FAR, ENC = 360, 100, 300, 0.5
NEARS, ENCS = (75, 100, 150), (0.4, 0.5, 0.6)   # the sensitivity grid around (NEAR, ENC)
WIN = 2000                    # a corner window reaches this far each way from the corner
CHUNK = 12000
LEAGUES = ["Ghent Neighborhood League", "West Ghent", "Colonial Place and Riverview", "Downtown Norfolk Civic League",
           "Wards Corner", "Norfolk Industrial Park", "Military Circle", "Janaf"]
# Main corners, by the streets that cross there (my choice of corner for each place; the data finds the point).
CORNERS = {"Ghent": (("COLLEY",), ("21ST",)),
           "Wards Corner": (("GRANBY",), ("LITTLE CREEK",)),
           "Military Circle": (("MILITARY HIGHWAY",), ("VIRGINIA BEACH",))}
SHORT = {"Ghent Neighborhood League": "Ghent", "Colonial Place and Riverview": "Colonial Place",
         "Downtown Norfolk Civic League": "Downtown", "Norfolk Industrial Park": "Industrial Park"}


def geoms(name, keep=None):
    out = []
    for f in json.load(open(os.path.join(RAW, name + ".geojson")))["features"]:
        if f["geometry"] and (keep is None or keep(f["properties"])):
            g = transform(TO_FT, shape(f["geometry"]))
            out.append((f["properties"], g if g.is_valid else g.buffer(0)))
    return out


def corners():
    """The point where each pair of named streets crosses (the centroid, where they cross more than once)."""
    S = [(p["FULLNAME"] or "", g) for p, g in geoms("streets")]

    def road(pat):
        return unary_union([g for n, g in S if all(x in n for x in pat)])
    out = {}
    for name, (a, b) in CORNERS.items():
        c = road(a).intersection(road(b))
        if c.is_empty:
            raise SystemExit(f"no crossing found for {name}")
        out[name] = (round(c.centroid.x), round(c.centroid.y))
    return out


def zone_class(z):
    """1 residential (single- and multi-family, planned residential, the historic districts, which are residential
    where it matters here: Ghent's HC-G); 2 commercial (corridor, neighbourhood and regional commercial, downtown,
    planned mixed use, office); 3 everything else (industrial, institutional, open space, the rest)."""
    if z.startswith(("SF-", "MF-", "PDR", "HC-")):
        return 1
    if z.startswith(("C-", "D-", "PDMU", "PD-MU")) or z == "O":
        return 2
    return 3


def raster(items, x0, y0, w, h):
    """Burn (value, polygon) pairs into an int32 grid of R-ft cells, north up; holes are cleared."""
    img = Image.new("I", (w, h), 0)
    d = ImageDraw.Draw(img)
    for k, g in items:
        for p in getattr(g, "geoms", [g]):
            if p.geom_type != "Polygon":
                continue
            ring = [((x - x0) / R, (y0 + h * R - y) / R) for x, y in p.exterior.coords]
            if len(ring) >= 3:
                d.polygon(ring, fill=int(k))
            for hole in p.interiors:
                d.polygon([((x - x0) / R, (y0 + h * R - y) / R) for x, y in hole.coords], fill=0)
    return np.array(img)


def hill(ids):
    """Per row, exp(Shannon entropy) of the nonzero ids' shares of the row: the effective number of faces."""
    n, m = ids.shape
    rows = np.repeat(np.arange(n), m)
    v = ids.ravel()
    keep = v > 0
    rows, v = rows[keep], v[keep].astype(np.int64)
    if not len(v):
        return np.zeros(n)
    base = int(v.max()) + 1
    u, c = np.unique(rows.astype(np.int64) * base + v, return_counts=True)
    r = u // base
    tot = np.bincount(r, weights=c, minlength=n)
    p = c / tot[r]
    H = np.bincount(r, weights=-p * np.log(p), minlength=n)
    return np.where(tot > 0, np.exp(H), 0)


def distinct(ids):
    """Per row, the number of distinct nonzero ids."""
    s = np.sort(ids, 1)
    return (np.diff(s, axis=1) != 0).sum(1) + (s[:, 0] > 0)


def pieces(pts, flag, shape_):
    G = np.zeros(shape_, bool)
    G[pts[:, 0] // STEP, pts[:, 1] // STEP] = flag
    lab, n = ndimage.label(G, structure=np.ones((3, 3)))
    sizes = np.bincount(lab.ravel())[1:] * (R * STEP) ** 2 / ACRE
    return lab, sizes


def med(a):
    return float(np.median(a)) if len(a) else None


ANG = np.arange(NRAY) * 2 * np.pi / NRAY
STEPS = np.arange(1, FAR // R + 1)


def rooms(poly, L):
    """Every view measure for the open ground inside poly. L holds the layers and their trees."""
    minx, miny, maxx, maxy = poly.buffer(FAR).bounds
    w, h = int((maxx - minx) / R) + 1, int((maxy - miny) / R) + 1
    a = box(minx, miny, maxx, maxy)
    bi = L["bt"].query(a)
    B = raster(((k + 1, L["bld"][i]) for k, i in enumerate(bi)), minx, miny, w, h)
    Pc = raster(((i + 1, L["par"][i]) for i in L["pt"].query(a)), minx, miny, w, h)
    Wm = raster(((1, L["water"][i]) for i in L["wt"].query(a)), minx, miny, w, h) > 0
    Pk = raster(((1, L["park"][i]) for i in L["kt"].query(a)), minx, miny, w, h) > 0
    Lm = raster([(1, poly)], minx, miny, w, h) > 0
    zc = raster(((L["zones"][i][0], L["zones"][i][1]) for i in L["zt"].query(a)), minx, miny, w, h)
    _, (ir, ic) = ndimage.distance_transform_edt(zc == 0, return_indices=True)
    zc = zc[ir, ic]                       # streets aren't zoned: they take the zoning of their nearest frontage
    samp = np.zeros_like(Lm)
    samp[::STEP, ::STEP] = True
    pts = np.argwhere(samp & Lm & (B == 0) & ~Wm)
    n = len(pts)
    dec = L["dec"]
    enc = {d: np.zeros(n) for d in NEARS}
    faces = {k: np.zeros(n) for k in ("footprint", "parcel", "decade")}
    seen, view = np.zeros(n), np.zeros(n)
    pairs, base = [], len(L["par"]) + 1
    for s in range(0, n, CHUNK):
        q = pts[s:s + CHUNK]
        m = len(q)
        ar = np.arange(m)
        hb = np.zeros((m, NRAY), np.int32)
        hp = np.zeros_like(hb)
        hd = np.full((m, NRAY), FAR + R, np.int32)
        for j, t in enumerate(ANG):
            rr = np.clip(np.rint(q[:, :1] - np.sin(t) * STEPS).astype(int), 0, h - 1)
            cc = np.clip(np.rint(q[:, 1:] + np.cos(t) * STEPS).astype(int), 0, w - 1)
            ids = B[rr, cc]
            hit = ids > 0
            first = hit.argmax(1)
            ok = hit[ar, first]
            hb[ok, j] = ids[ar, first][ok]
            hp[ok, j] = Pc[rr[ar, first], cc[ar, first]][ok]
            hd[ok, j] = STEPS[first[ok]] * R
        for d in NEARS:
            enc[d][s:s + m] = (hd <= d).mean(1)
        near = hd <= NEAR
        faces["footprint"][s:s + m] = hill(np.where(near, hb, 0))
        faces["parcel"][s:s + m] = hill(np.where(near, hp, 0))
        faces["decade"][s:s + m] = hill(np.where(near & (dec[hp] > 0), dec[hp], 0))
        seen[s:s + m] = distinct(hb)
        view[s:s + m] = np.minimum(hd, FAR).mean(1)
        keep = (near & (hp > 0)).ravel()
        pairs.append(np.unique((s + np.repeat(ar, NRAY)[keep]).astype(np.int64) * base + hp.ravel()[keep]))
    gshape = ((h + STEP - 1) // STEP, (w + STEP - 1) // STEP)
    open_ac = n * (R * STEP) ** 2 / ACRE
    sens = {}
    for d in NEARS:
        for e in ENCS:
            _, sz = pieces(pts, enc[d] >= e, gshape)
            sens[f"{d}ft_{round(e * 100)}pct"] = dict(enclosed=float((enc[d] >= e).mean()),
                                                     largest_room_acres=float(sz.max()) if len(sz) else 0.0)
    E = enc[NEAR] >= ENC
    lab, sizes = pieces(pts, E, gshape)
    pl = lab[pts[:, 0] // STEP, pts[:, 1] // STEP]               # each spot's room (0 = not enclosed)
    pr = np.concatenate(pairs)
    pi, pp = pr // base, pr % base
    rl = pl[pi]
    u = np.unique(rl[rl > 0].astype(np.int64) * base + pp[rl > 0])
    frontage = np.bincount(u // base, minlength=len(sizes) + 1)  # separate parcels facing into each room
    pk = Pk[pts[:, 0], pts[:, 1]]
    dist = ndimage.distance_transform_edt(B == 0) * R
    pd_ = dist[Pk & Lm & ~Wm]
    zone = zc[pts[:, 0], pts[:, 1]]
    out = dict(
        open_acres=open_ac,
        parking_share_of_open=float(pk.mean()),
        enclosed=float(E.mean()),
        largest_room_acres=float(sizes.max()) if len(sizes) else 0.0,
        rooms_over_tenth_acre=int((sizes >= 0.1).sum()),
        room_you_stand_in_acres=med(sizes[pl[E] - 1]),              # median over enclosed spots = area-weighted
        frontage_of_room_you_stand_in=med(frontage[pl[E]]),
        frontage_of_largest_room=int(frontage[1 + sizes.argmax()]) if len(sizes) else 0,
        buildings_seen_median=med(seen),
        view_ft_median=med(view),
        faces_at_enclosed={k: med(v[E]) for k, v in faces.items()},
        parking_enclosed=float(E[pk].mean()) if pk.any() else None,
        parking_to_building_ft=dict(median=med(pd_), p90=float(np.percentile(pd_, 90)) if len(pd_) else None),
        sensitivity=sens,
        zoning={})
    for k, label in ((1, "residential"), (2, "commercial")):
        z = zone == k
        if z.sum() >= 50:
            out["zoning"][label] = dict(open_acres=z.sum() * (R * STEP) ** 2 / ACRE,
                                        parking_share_of_open=float(pk[z].mean()), enclosed=float(E[z].mean()),
                                        parcel_faces_at_enclosed=med(faces["parcel"][z & E]))
    grids = dict(B=B > 0, P=Pk, W=Wm, lab=lab, big=int(1 + sizes.argmax()) if len(sizes) else 0)
    return out, grids


# The room maps: white ground, buildings in ink, open parking in soft grey, enclosed ground in the light blue of Study
# 3's ramp and the largest room in its deep blue. Water hatched in grey.
PAL = {"light": dict(bg=(255, 255, 255), bld=(59, 64, 70), park=(213, 217, 223), water=(150, 158, 168),
                     room=(148, 185, 229), big=(39, 99, 171), mark=(217, 86, 26)),
       "dark": dict(bg=(18, 20, 23), bld=(201, 206, 214), park=(51, 56, 63), water=(110, 118, 128),
                    room=(48, 84, 138), big=(118, 170, 232), mark=(240, 122, 60))}


def draw(g, slug):
    c = FAR // R                                   # crop the 300-ft margin: the map shows the window itself
    B, P, W = (g[k][c:-c, c:-c] for k in ("B", "P", "W"))
    lab = np.kron(g["lab"], np.ones((STEP, STEP), int))[:g["B"].shape[0], :g["B"].shape[1]][c:-c, c:-c]
    for mode, pal in PAL.items():
        img = np.empty(B.shape + (3,), np.uint8)
        img[:] = pal["bg"]
        yy, xx = np.indices(B.shape)
        img[W & ((xx + yy) % 10 < 2)] = pal["water"]          # water hatched, so it can't be read as open ground
        img[P] = pal["park"]
        img[lab > 0] = pal["room"]
        img[(lab == g["big"]) & (lab > 0)] = pal["big"]
        img[B] = pal["bld"]
        im = Image.fromarray(img)
        d = ImageDraw.Draw(im)
        cx, cy = B.shape[1] / 2, B.shape[0] / 2
        d.ellipse([cx - 9, cy - 9, cx + 9, cy + 9], outline=pal["mark"], width=4)
        im.save(os.path.join(STUDY, f"rooms-{slug}-{mode}.png"), optimize=True)


def layers():
    """Footprints, parking, parcels (with each one's decade), water and zoning, each with its STRtree."""
    J = pd.read_csv(os.path.join(RAW, "norfolk_parcels_joined.csv"), usecols=["gpin", "year_built"], dtype={"gpin": str})
    yb = J.groupby("gpin").year_built.max().fillna(0)
    yb = yb[(yb >= 1700) & (yb <= 2026)]
    parcels = geoms("parcels")
    L = dict(bld=[g for _, g in geoms("buildings")], park=[g for _, g in geoms("parking")],
             par=[g for _, g in parcels], water=[g for _, g in geoms("hydro_area")],
             zones=[(zone_class(p["ZONE"] or ""), g) for p, g in geoms("zoning")])
    L["dec"] = np.array([0] + [int(yb.get(str(p["GPIN"]), 0) or 0) // 10 for p, _ in parcels])   # 0 = unknown
    for k, key in (("bt", "bld"), ("kt", "park"), ("pt", "par"), ("wt", "water")):
        L[k] = STRtree(L[key])
    L["zt"] = STRtree([g for _, g in L["zones"]])
    return L


def main():
    t = time.time()
    os.makedirs(STUDY, exist_ok=True)
    L = layers()
    leagues = {p["LEAGUE"].strip(): g for p, g in geoms("civic_leagues")}
    print(f"loaded {len(L['bld'])} footprints, {len(L['park'])} parking polygons, {len(L['par'])} parcels "
          f"({int((L['dec'] > 0).sum())} with a year) in {time.time() - t:.0f}s", flush=True)

    # Puddles or a sea.
    sea = unary_union([p.buffer(GAP) for p in L["park"]]).buffer(-GAP)
    lots = [g for g in getattr(sea, "geoms", [sea]) if g.area > 0]
    lt = STRtree(lots)
    rows = []
    for name, poly in leagues.items():
        if poly.area < 50 * ACRE:
            continue
        hit = [i for i in lt.query(poly) if lots[i].intersects(poly)]
        pa = np.array([lots[i].intersection(poly).area for i in hit])
        ba = sum(L["bld"][i].intersection(poly).area for i in L["bt"].query(poly))
        P = pa.sum()
        rows.append(dict(league=name, acres=poly.area / ACRE, parking_share=P / poly.area,
                         building_share=ba / poly.area, parking_per_building_sf=P / ba if ba else np.nan,
                         lots=int((pa > 0).sum()), parking_acres=P / ACRE,
                         lot_a_car_sits_in_acres=float((pa ** 2).sum() / P / ACRE) if P else 0.0,
                         largest_lot_acres=float(max([lots[i].area for i in hit] or [0]) / ACRE),
                         share_in_lots_over_5_acres=float(pa[pa >= 5 * ACRE].sum() / P) if P else 0.0))
    D = pd.DataFrame(rows).sort_values("parking_share", ascending=False)
    D.to_csv(os.path.join(OUT, "norfolk_parking_leagues.csv"), index=False, float_format="%.4f")
    D["band"] = pd.cut(D.parking_share, [0, .05, .10, .15, .20, .30, .60],
                       labels=["0-5%", "5-10%", "10-15%", "15-20%", "20-30%", "30-60%"])
    bands = [dict(band=str(b), leagues=int(len(g)), lot_a_car_sits_in_acres=float(g.lot_a_car_sits_in_acres.median()),
                  parking_per_building_sf=float(g.parking_per_building_sf.median()))
             for b, g in D.groupby("band", observed=True)]
    rho = spearmanr(D.parking_share, D.lot_a_car_sits_in_acres)
    print(f"parking: {len(lots)} lots; {len(D)} leagues of 50+ acres; Spearman {rho.statistic:.2f} "
          f"({time.time() - t:.0f}s)", flush=True)
    sea_out = dict(leagues=D.drop(columns="band").round(4).to_dict("records"), bands=bands,
                   spearman_share_vs_lot=float(rho.statistic), gap_closed_ft=2 * GAP)

    # Rooms.
    areas = {}
    cn = corners()
    print("corners", cn, flush=True)
    for name in LEAGUES:
        areas[name], _ = rooms(leagues[name], L)
        areas[name]["kind"] = "league"
        print(f"{name}: {json.dumps({k: v for k, v in areas[name].items() if not isinstance(v, dict)})} "
              f"({time.time() - t:.0f}s)", flush=True)
    for name, (x, y) in cn.items():
        win = box(x - WIN, y - WIN, x + WIN, y + WIN)
        out, g = rooms(win, L)
        inside = [lots[i].intersection(win).area for i in lt.query(win)]
        land = win.difference(unary_union([L["water"][i] for i in L["wt"].query(win)])).area
        P = sum(inside)
        out.update(kind="corner", corner=[x, y], land_acres=land / ACRE, parking_share=P / land,
                   lot_a_car_sits_in_acres=sum(a * a for a in inside) / P / ACRE if P else 0.0)
        areas[f"{name} corner"] = out
        draw(g, name.lower().replace(" ", "-"))
        print(f"{name} corner: {json.dumps({k: v for k, v in out.items() if not isinstance(v, dict)})} "
              f"({time.time() - t:.0f}s)", flush=True)

    method = dict(raster_ft=R, grid_ft=R * STEP, rays=NRAY, near_ft=NEAR, far_ft=FAR, enclosed_at=ENC,
                  window_ft=2 * WIN, corners={k: " x ".join(a + b) for k, (a, b) in CORNERS.items()})
    full = dict(method=method, parking=sea_out, areas=areas)
    json.dump(full, open(os.path.join(OUT, "norfolk_spaces.json"), "w"), indent=1)
    page = dict(method=method, short=SHORT,
                parking=dict(leagues=[{k: r[k] for k in ("league", "acres", "parking_share", "building_share",
                                                         "parking_per_building_sf", "lots", "parking_acres",
                                                         "lot_a_car_sits_in_acres", "largest_lot_acres")}
                                      for r in sea_out["leagues"]],
                             bands=bands, spearman_share_vs_lot=sea_out["spearman_share_vs_lot"]),
                areas={k: {kk: vv for kk, vv in v.items()} for k, v in areas.items()})
    json.dump(page, open(os.path.join(STUDY, "spaces.json"), "w"), separators=(",", ":"))
    print(f"done in {time.time() - t:.0f}s")


if __name__ == "__main__":
    main()
