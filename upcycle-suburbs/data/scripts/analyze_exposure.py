"""Study 4, part two: exposure in the winemaker's sense. A site is scored by what it's turned toward, good and bad,
the way a slope is scored by its face to the sun and its place in the fog. In a flat city the face is the front of the
house: the direction from its parcel's centre to the street it's addressed on.

Sales: single-family homes (detached and attached) whose last transfer was in 2020 or later, for $50,000 or more, with
over 400 sq ft of living area and a lot over 500 sq ft. Every fit is log price on log living area, log lot, the decade
the house was built and the year it sold, plus what's named; "within neighbourhoods" adds civic league. Intervals are
90%, from resampling civic leagues (200 draws).

  1. Distance: log(ft to water + 100) and log(ft to a fast road + 100). Water is Census area hydrography (lakes, ponds,
     rivers and bays of 2 acres or more; canals and ditches left out); a fast road is a street posted 35 mph or more,
     interstates included.
  2. Facing: whether a home fronts a fast road (is addressed on one), backs onto one or has one beside it within 200
     ft, and whether water within 400 ft is in front of it, behind it or beside it (the angle between the front and the
     way to the nearest water or fast road: within 60 degrees is in front, beyond 120 is behind).
  3. Exposure: six kinds of source, sampled as points (shores and the edges of land zoned for open space every 50 ft;
     fast roads and interstates along their centrelines every 50 ft; parking lots on a 50-ft grid inside them; shops as
     the shop jobs in each census block). For each home, a sum of what lies in front of it (the half-plane its front
     faces) and of what lies behind, each point weighted by exp(-distance / reach). The reaches were set before
     fitting (water 400 ft, open space 300, fast roads 200, interstates 500, parking 200, shops 1,000) and are checked
     at half and double. Each sum enters as a standard deviation of log(1 + sum / its median), within neighbourhoods.
     A home's exposure score is the sum of its twelve terms times their fitted weights.
  4. Out of sample: five folds, at random within neighbourhoods (league effects kept), and by whole neighbourhoods
     with no league effects, which asks whether a model fitted elsewhere carries to a place it hasn't seen.
  5. Terrain: what a home's location adds to its sale price with the house held fixed (the residual of the fit with no
     location terms), smoothed with a Gaussian of 900 ft on a 400-ft grid, and the exposure score smoothed the same way.
  6. Three corners: assessed value by distance from each corner.

Reads data/raw/ (fetch_norfolk.py, fetch_street_life.py); writes data/output/norfolk_exposure.json and
study-4/exposure.json.

    python3 data/scripts/analyze_exposure.py
"""
import base64
import itertools
import json
import os
import re
import time

import numpy as np
import pandas as pd
import shapely
from scipy import ndimage
from scipy.spatial import cKDTree
from shapely import STRtree
from shapely.geometry import shape
from shapely.ops import transform, unary_union

from analyze_spaces import ACRE, GAP, corners, geoms
from analyze_topology import FAST, speed
from walkgraph import RAW, TO_FT

HERE = os.path.dirname(__file__)
OUT = os.path.join(HERE, "../output")
STUDY = os.path.join(HERE, "../../study-4")
DRAWS, SEED, FOLDS = 200, 2026, 5
NEARF, NEARW = 200, 400
REACH = dict(water=400, park=300, fast=200, interstate=500, parking=200, shops=1000)
SPACING = 50
CELL, BW = 400, 900           # terrain grid and smoothing bandwidth, ft
SF = ["Single Family - Detached", "Single Family - Attached"]
TYPES = dict(AV="AVENUE", ST="STREET", RD="ROAD", DR="DRIVE", BLVD="BOULEVARD", CT="COURT", CIR="CIRCLE", CR="CIRCLE",
             PL="PLACE", LA="LANE", CRES="CRESCENT", TERR="TERRACE", WAY="WAY", HWY="HIGHWAY", GDNS="GARDENS",
             PKWY="PARKWAY", ARCH="ARCH", PARK="PARK", SQ="SQUARE", MEWS="MEWS", TRL="TRAIL", LOOP="LOOP", PT="POINT",
             RUN="RUN", QTR="QUARTER")
FACING = ["fast_front", "fast_back", "fast_side", "water_front", "water_back", "water_side"]


def toward(pts, geoms_):
    """Distance from each point to the nearest geometry, and the unit vector toward it."""
    t = STRtree(geoms_)
    q, d = t.query_nearest(pts, return_distance=True, all_matches=False)
    c = shapely.get_coordinates(shapely.shortest_line(pts[q[0]], np.array(geoms_, dtype=object)[q[1]])).reshape(-1, 2, 2)
    v = c[:, 1] - c[:, 0]
    u = np.full((len(pts), 2), np.nan)
    dd = np.full(len(pts), np.nan)
    u[q[0]] = v / np.maximum(np.linalg.norm(v, axis=1, keepdims=True), 1e-9)
    dd[q[0]] = d
    return dd, u


def along(lines, step=SPACING):
    """Points every `step` ft along lines (and polygon edges), each standing for `step` ft."""
    out = []
    for g in lines:
        for ln in getattr(g, "geoms", [g]):
            if ln.length > 0:
                out.append(shapely.get_coordinates(
                    shapely.line_interpolate_point(ln, np.arange(step / 2, ln.length, step))))
    xy = np.vstack(out)
    return xy, np.full(len(xy), float(step))


def inside(polys, step=SPACING):
    """Points on a `step`-ft grid inside polygons, each standing for step^2 sq ft."""
    out = []
    for p in polys:
        x0, y0, x1, y1 = p.bounds
        gx, gy = np.meshgrid(np.arange(x0 + step / 2, x1, step), np.arange(y0 + step / 2, y1, step))
        gx, gy = gx.ravel(), gy.ravel()
        k = shapely.contains_xy(p, gx, gy)
        if not k.any():                                  # a lot smaller than the grid still counts once
            c = p.representative_point()
            out.append(np.array([[c.x, c.y]]))
            continue
        out.append(np.column_stack([gx[k], gy[k]]))
    xy = np.vstack(out)
    return xy, np.full(len(xy), float(step * step))


def exposure(hxy, front, sxy, sw, reach):
    """For each home: the reach-weighted sum of sources in front of it and of those behind it."""
    lists = cKDTree(sxy).query_ball_point(hxy, 4 * reach)
    cnt = np.fromiter((len(x) for x in lists), int, len(lists))
    hi = np.repeat(np.arange(len(hxy)), cnt)
    sj = np.fromiter(itertools.chain.from_iterable(lists), int, cnt.sum())
    v = sxy[sj] - hxy[hi]
    k = sw[sj] * np.exp(-np.hypot(v[:, 0], v[:, 1]) / reach)
    ahead = (v * front[hi]).sum(1) > 0
    return (np.bincount(hi, weights=k * ahead, minlength=len(hxy)),
            np.bincount(hi, weights=k * ~ahead, minlength=len(hxy)))


def design(df, xs, fes):
    X = [np.ones(len(df))] + [df[x].values.astype(float) for x in xs]
    for fe in fes:
        X += list(pd.get_dummies(df[fe].astype(str), drop_first=True).values.T.astype(float))
    return np.column_stack(X)


def ols(df, xs, fes, draws=DRAWS):
    """Coefficients on xs with 90% intervals from resampling civic leagues."""
    X, y = design(df, xs, fes), df.ly.values
    b = np.linalg.lstsq(X, y, rcond=None)[0][1:1 + len(xs)]
    rng = np.random.default_rng(SEED)
    g = df.league.values
    ug = np.unique(g)
    gi = {u: np.nonzero(g == u)[0] for u in ug}
    bs = []
    for _ in range(draws):
        i = np.concatenate([gi[u] for u in rng.choice(ug, len(ug))])
        bs.append(np.linalg.lstsq(X[i], y[i], rcond=None)[0][1:1 + len(xs)])
    lo, hi = np.percentile(bs, [5, 95], axis=0)
    return {x: [float(b[k]), float(lo[k]), float(hi[k])] for k, x in enumerate(xs)}


def pct(v):
    return [float(np.exp(a) - 1) for a in v]


def cv(df, xs, fes, folds):
    """Out-of-sample RMSE (log points) and R^2, given a fold number per row."""
    X, y = design(df, xs, fes), df.ly.values
    pred = np.empty(len(y))
    for k in range(FOLDS):
        te = folds == k
        b = np.linalg.lstsq(X[~te], y[~te], rcond=None)[0]
        pred[te] = X[te] @ b
    sse = ((y - pred) ** 2).sum()
    return dict(rmse=float(np.sqrt(sse / len(y))), r2=float(1 - sse / ((y - y.mean()) ** 2).sum()))


def smooth(xy, val, x0, y1, nx, ny):
    """Gaussian-smoothed mean of val on the grid, with the effective count of homes under the kernel."""
    cx = ((xy[:, 0] - x0) // CELL).astype(int)
    cy = ((y1 - xy[:, 1]) // CELL).astype(int)
    ok = (cx >= 0) & (cx < nx) & (cy >= 0) & (cy < ny) & np.isfinite(val)
    s = np.zeros((ny, nx))
    c = np.zeros((ny, nx))
    np.add.at(s, (cy[ok], cx[ok]), val[ok])
    np.add.at(c, (cy[ok], cx[ok]), 1)
    sig = BW / CELL
    S, C = ndimage.gaussian_filter(s, sig, mode="constant"), ndimage.gaussian_filter(c, sig, mode="constant")
    n_eff = C * 2 * np.pi * sig ** 2                    # homes under one kernel's footprint
    return np.where(n_eff >= 8, S / np.maximum(C, 1e-12), np.nan)


def pack(grid, scale=0.01):
    """int8 in units of `scale` log points, -128 for no data, base64."""
    q = np.where(np.isfinite(grid), np.clip(np.rint(grid / scale), -127, 127), -128).astype(np.int8)
    return base64.b64encode(q.tobytes()).decode()


def path(g, x0, y1, tol):
    """SVG path data for lines or polygons, in grid units (one unit = CELL ft), y down."""
    g = g.simplify(tol)
    out = []

    def ring(cs, close):
        pts = [f"{(x - x0) / CELL:.2f} {(y1 - y) / CELL:.2f}" for x, y in cs]
        out.append("M" + "L".join(pts) + ("Z" if close else ""))
    for p in getattr(g, "geoms", [g]):
        if p.geom_type == "Polygon":
            ring(p.exterior.coords, True)
            for h in p.interiors:
                ring(h.coords, True)
        elif p.geom_type == "LineString":
            ring(p.coords, False)
    return "".join(out)


def main():
    t = time.time()
    os.makedirs(STUDY, exist_ok=True)
    # Streets, by name for the fronts, and the fast ones.
    segs, fast, fast_local, inter = {}, [], [], []
    for p, g in geoms("streets"):
        n = (p["FULLNAME"] or "").upper()
        f = (speed(p) or 0) >= FAST
        if f:
            fast.append(g)
        if p.get("CLASS") == "1":
            inter.append(g)
        elif f:
            fast_local.append(g)
        if n:
            segs.setdefault(re.sub(r"^(N|S|E|W) ", "", n), []).append((g, f))
    trees = {k: (STRtree([g for g, _ in v]), np.array([f for _, f in v])) for k, v in segs.items()}
    water = [g for p, g in geoms("hydro_area", lambda p: p["MTFCC"] != "H3020") if g.area >= 2 * ACRE]
    parks = unary_union([g for p, g in geoms("zoning", lambda p: (p["ZONE"] or "") == "OSP")])
    park_lots = unary_union([g.buffer(GAP) for _, g in geoms("parking")]).buffer(-GAP)
    shops = pd.read_csv(os.path.join(RAW, "norfolk_shop_blocks.csv"))
    print(f"streets, water ({len(water)}), open space, parking, shops loaded ({time.time() - t:.0f}s)", flush=True)

    # Homes and their sales.
    P = pd.read_csv(os.path.join(RAW, "norfolk_parcels_joined.csv"), dtype={"gpin": str})
    P = P[P.use.isin(SF) & P.x.notna()].drop_duplicates("gpin").reset_index(drop=True)
    P["league"] = P.league.fillna("none").astype(str)
    A = pd.read_csv(os.path.join(RAW, "assessments.csv"), dtype={"gpin": str},
                    usecols=["gpin", "property_street_name", "property_street_type", "transfer_date", "consideration",
                             "residential_finished_living", "land_square_footage", "improvement_year_built"])
    H = P.merge(A.drop_duplicates("gpin"), on="gpin", how="left")
    pts = shapely.points(H.x.values, H.y.values)
    hxy = np.column_stack([H.x.values, H.y.values])
    key = (H.property_street_name.fillna("").str.upper().str.strip() + " "
           + H.property_street_type.map(TYPES).fillna("")).str.strip()
    front = np.full((len(H), 2), np.nan)
    fronts_fast = np.zeros(len(H), bool)
    for k, idx in key.groupby(key).indices.items():
        if k not in trees:
            continue
        tr, fa = trees[k]
        q, d = tr.query_nearest(pts[idx], return_distance=True, all_matches=False)
        c = shapely.get_coordinates(shapely.shortest_line(
            pts[idx][q[0]], np.array(tr.geometries, dtype=object)[q[1]])).reshape(-1, 2, 2)
        v = c[:, 1] - c[:, 0]
        nv = np.linalg.norm(v, axis=1, keepdims=True)
        ok = (d < 400) & (nv[:, 0] > 1)            # the addressed street is near, and not under the centre point
        sel = idx[q[0]][ok]
        front[sel] = (v / np.maximum(nv, 1e-9))[ok]
        fronts_fast[sel] = fa[q[1]][ok]
    H["has_front"] = np.isfinite(front[:, 0])
    H["dw"], uw = toward(pts, water)
    H["da"], ua = toward(pts, fast)
    cw, ca = (front * uw).sum(1), (front * ua).sum(1)
    nf, nw = (H.da < NEARF) & H.has_front, (H.dw < NEARW) & H.has_front
    H["fast_front"] = fronts_fast & H.has_front
    H["fast_back"] = nf & ~fronts_fast & (ca < -0.5)
    H["fast_side"] = nf & ~fronts_fast & (ca >= -0.5)
    H["water_front"], H["water_back"], H["water_side"] = nw & (cw > .5), nw & (cw < -.5), nw & (np.abs(cw) <= .5)
    H["lw"], H["la"] = np.log(H.dw + 100), np.log(H.da + 100)
    print(f"homes {len(H)}, front found for {H.has_front.mean():.1%}; 'toward water' and 'away from the fast road' "
          f"differ by over 60 degrees for {((uw * -ua).sum(1) < .5).mean():.0%} ({time.time() - t:.0f}s)", flush=True)

    # Exposure, for every home with a front.
    sources = dict(water=along([unary_union(water).boundary]), park=along([parks.boundary]),
                   fast=along(fast_local), interstate=along(inter),
                   parking=inside(list(getattr(park_lots, "geoms", [park_lots]))),
                   shops=(shops[["x", "y"]].values, shops.shop.values.astype(float)))
    hf = H.has_front.values

    def exposures(mult=1.0):
        cols = {}
        for s, (sxy, sw) in sources.items():
            fr, bk = exposure(hxy[hf], front[hf], sxy, sw, REACH[s] * mult)
            for side, e in (("front", fr), ("back", bk)):
                full = np.full(len(H), np.nan)
                full[hf] = e
                m = np.median(e[e > 0]) if (e > 0).any() else 1.0
                x = np.log1p(full / m)
                cols[f"x_{s}_{side}"] = (x - np.nanmean(x)) / np.nanstd(x)
        return pd.DataFrame(cols, index=H.index)
    EX = exposures()
    ex_cols = list(EX.columns)
    H = pd.concat([H, EX], axis=1)
    print(f"exposure: {', '.join(f'{k} {len(v[0])}' for k, v in sources.items())} points ({time.time() - t:.0f}s)",
          flush=True)

    H["td"] = pd.to_datetime(H.transfer_date, errors="coerce")
    sold = ((H.td >= "2020-01-01") & (H.consideration >= 50000) & (H.residential_finished_living > 400)
            & (H.land_square_footage > 500))
    S = H[sold].copy()
    S["ly"], S["lsf"], S["llot"] = (np.log(S.consideration), np.log(S.residential_finished_living),
                                    np.log(S.land_square_footage))
    S["dec"] = (S.improvement_year_built.fillna(0) // 10).astype(int)
    S["yr"] = S.td.dt.year
    F = S[S.has_front].copy()
    base = ["lsf", "llot"]
    print(f"sales {len(S)}, with a front {len(F)} ({time.time() - t:.0f}s)", flush=True)

    # 1. Distance.
    dist = {}
    for name, df, fes in [("citywide", S, ["dec", "yr"]), ("within neighbourhoods", S, ["dec", "yr", "league"]),
                          ("where the two directions differ by over 60 degrees",
                           S[(uw[sold.values] * -ua[sold.values]).sum(1) < .5], ["dec", "yr"])]:
        r = ols(df, ["lw", "la"] + base, fes)
        dist[name] = dict(n=len(df), water=r["lw"], fast_road=r["la"])
        print(f"  distance, {name}: n={len(df)} water {r['lw'][0]:+.3f} [{r['lw'][1]:+.3f}, {r['lw'][2]:+.3f}]  "
              f"fast road {r['la'][0]:+.3f} [{r['la'][1]:+.3f}, {r['la'][2]:+.3f}]", flush=True)

    # 2. Facing.
    facing = {}
    for name, fes in (("citywide", ["dec", "yr"]), ("within neighbourhoods", ["dec", "yr", "league"])):
        r = ols(F, ["lw", "la"] + base + FACING, fes)
        facing[name] = {k: dict(homes=int(F[k].sum()), effect=pct(r[k])) for k in FACING}
    for k in FACING:
        e = facing["within neighbourhoods"][k]
        print(f"  facing {k:12s} n={e['homes']:>4} {e['effect'][0]:+.1%} [{e['effect'][1]:+.1%}, "
              f"{e['effect'][2]:+.1%}]", flush=True)

    # 3. Exposure.
    fes = ["dec", "yr", "league"]
    r = ols(F, base + ex_cols, fes)
    weights = {k[2:]: pct(r[k]) for k in ex_cols}
    beta = np.array([r[k][0] for k in ex_cols])
    H["score"] = H[ex_cols].values @ beta              # log points, against a home of average exposure
    for k in ex_cols:
        w = weights[k[2:]]
        print(f"  exposure {k[2:]:18s} {w[0]:+.1%} [{w[1]:+.1%}, {w[2]:+.1%}]", flush=True)

    # 4. Out of sample.
    rng = np.random.default_rng(SEED)
    rand = rng.permutation(len(F)) % FOLDS
    ul = np.unique(F.league)
    lfold = dict(zip(ul, rng.permutation(len(ul)) % FOLDS))
    byl = F.league.map(lfold).values
    models = {"house only": base, "+ distance": base + ["lw", "la"],
              "+ distance and facing": base + ["lw", "la"] + FACING, "+ exposure": base + ex_cols}
    oos = dict(within={k: cv(F, xs, ["dec", "yr", "league"], rand) for k, xs in models.items()},
               across={k: cv(F, xs, ["dec", "yr"], byl) for k, xs in models.items()})
    for mult in (0.5, 2.0):
        E2 = exposures(mult).loc[F.index]
        F2 = pd.concat([F.drop(columns=ex_cols), E2], axis=1)
        oos["within"][f"+ exposure, reaches x{mult:g}"] = cv(F2, base + ex_cols, ["dec", "yr", "league"], rand)
        oos["across"][f"+ exposure, reaches x{mult:g}"] = cv(F2, base + ex_cols, ["dec", "yr"], byl)
    for k in oos:
        for m, v in oos[k].items():
            print(f"  out of sample, {k:6s} {m:28s} rmse {v['rmse']:.4f}  r2 {v['r2']:.4f}", flush=True)

    # 5. Terrain.
    X = design(S, base, ["dec", "yr"])
    S["loc"] = S.ly - X @ np.linalg.lstsq(X, S.ly.values, rcond=None)[0]
    tracts = unary_union([g for _, g in geoms("census_tracts")])      # census tracts reach out over the water
    land = tracts.difference(unary_union([g for _, g in geoms("hydro_area")])).buffer(-50).buffer(50)
    land = unary_union([p for p in getattr(land, "geoms", [land]) if p.area > 20 * ACRE])
    x0, y0, x1, y1 = land.buffer(1000).bounds
    nx, ny = int((x1 - x0) // CELL) + 1, int((y1 - y0) // CELL) + 1
    value = smooth(S[["x", "y"]].values, S["loc"].values, x0, y1, nx, ny)
    hs = H[H.has_front]
    terroir = smooth(hs[["x", "y"]].values, hs.score.values, x0, y1, nx, ny)
    print(f"terrain grid {nx} x {ny}, {np.isfinite(value).sum()} cells with sales nearby ({time.time() - t:.0f}s)",
          flush=True)

    # 6. Three corners.
    J = pd.read_csv(os.path.join(RAW, "norfolk_parcels_joined.csv"))
    J = J[(J.taxable_value > 0) & (J.acres > 0) & J.x.notna()]
    J["vpa"] = J.taxable_value / J.acres
    home, shop = J.use.isin(SF), J.use.eq("Commercial")
    bands = [0, 1000, 2000, 3000, 4000, 6000, 8000]
    cn = corners()
    three = {}
    for name, (cx, cy) in cn.items():
        d = np.hypot(J.x - cx, J.y - cy)
        ds = np.hypot(S.x - cx, S.y - cy)
        rows = []
        for lo, hi in zip(bands, bands[1:]):
            m = (d >= lo) & (d < hi)
            ms = (ds >= lo) & (ds < hi)
            rows.append(dict(band=[lo, hi], homes=int((m & home).sum()),
                             home_value_per_acre=float(J.vpa[m & home].median()) if (m & home).any() else None,
                             home_value_p90=float(J.taxable_value[m & home].quantile(.9)) if (m & home).any() else None,
                             homes_600k_share=float((J.taxable_value[m & home] >= 600000).mean()) if (m & home).any() else None,
                             shops=int((m & shop).sum()),
                             shop_value_per_acre=float(J.vpa[m & shop].median()) if (m & shop).any() else None,
                             sales=int(ms.sum()), location=pct([S["loc"][ms].mean()])[0] if ms.sum() >= 20 else None))
        three[name] = dict(corner=[cx, cy], bands=rows)
        print(f"  {name}: " + "; ".join(f"{r['band'][0]}-{r['band'][1]} shops {r['shop_value_per_acre'] or 0:,.0f}/ac "
                                         f"homes {r['home_value_per_acre'] or 0:,.0f}/ac loc {r['location'] or 0:+.1%}"
                                         for r in rows), flush=True)

    method = dict(sales_since="2020-01-01", min_price=50000, draws=DRAWS, folds=FOLDS, near_fast_ft=NEARF,
                  near_water_ft=NEARW, reach_ft=REACH, spacing_ft=SPACING, cell_ft=CELL, bandwidth_ft=BW,
                  homes=int(len(H)), homes_with_front=int(H.has_front.sum()), sales=int(len(S)),
                  directions_differ_share=float(((uw * -ua).sum(1) < .5).mean()),
                  sales_with_front=int(len(F)))
    res = dict(method=method, distance=dist, facing=facing, exposure=weights,
               score_sd=float(np.nanstd(H.score)), out_of_sample=oos, corners=three)
    json.dump(res, open(os.path.join(OUT, "norfolk_exposure.json"), "w"), indent=1)
    ft = lambda x, y: [round((x - x0) / CELL, 2), round((y1 - y) / CELL, 2)]   # noqa: E731
    page = dict(res, grid=dict(nx=nx, ny=ny, cell_ft=CELL, scale=0.01, value=pack(value), terroir=pack(terroir),
                               corners={k: ft(*v) for k, v in cn.items()}),
                layers=dict(city=path(land, x0, y1, 60), fast=path(unary_union(fast).intersection(land), x0, y1, 30)))
    json.dump(page, open(os.path.join(STUDY, "exposure.json"), "w"), separators=(",", ":"))
    print(f"done in {time.time() - t:.0f}s")


if __name__ == "__main__":
    main()
