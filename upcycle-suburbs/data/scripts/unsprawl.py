"""Hampton Roads unsprawled: the same people at Barcelona's density, and what it does to the car-free test.

The transform, rule by rule (each one a choice, written down so it can be changed):

1. The same people. Everyone in the Hampton Roads frame moves, except those living on military land.
2. Barcelona's density. They are spread over 100 m squares with the same distribution of residents per lived square
   as Barcelona's frame (residential and mixed squares), so the lived ground holds Barcelona's density.
3. Only on ground that's already built on: squares that are homes, mixed or shops today. No field or forest is built
   over. Bases, yards, ports and industry keep their land, and every job stays where it is.
4. Only on ground that stays dry at high tide in 2100: mean elevation (USGS 3DEP, 1 arc-second, NAVD88) at least
   DRY_M. DRY_M is mean higher high water at Sewells Point (NOAA, 1983-2001 epoch: 0.349 m above NAVD88), carried to
   2005 at the gauge's trend (1.9 in/decade, 1927-2025: +0.063 m), plus NOAA's 2022 Intermediate-High rise at Sewells
   Point from 2005 to 2100 (1.69 m), the curve Virginia's Coastal Resilience Master Plan plans by. Storms aren't in it.
5. Densest where the region is busiest now: squares are ranked by today's residents and jobs (LODES 2024) within
   about a kilometre (a Gaussian, sigma 600 m), and the densest of Barcelona's squares go to the busiest.
6. Built ground no one lives on any more is given back: it's counted, and shown, as given back, not as anything in
   particular (farm, forest, marsh or park would be later choices).

Then the car-free test (a frequent stop and a food shop within 500 m), in steps:
  a. today's service: today's HRT stops and frequencies, and today's mapped food shops;
  b. every route frequent: every stop with a morning bus counts as frequent (today's routes and stops);
  c. shops follow people: today's food shops stay, and new ones go one at a time on the lived square that brings the
     most residents within 500 m, until there are as many as Barcelona has per resident or every lived square is
     covered (a grocer's siting, which flatters);
  d. both b and c.
Each step is run on today's map and on the unsprawled one. Five variants (the dry line on NOAA's Intermediate and High
curves, sigma 0.4 and 1.5 km, ranking by residents alone) are run too, to see how much the rules move the answer.

Writes data/output/unsprawl.json (stats) and unsprawl-hr/unsprawl.json (what the page at /upcycle-suburbs/unsprawl-hr/ draws).
The elevation tiles go in raw/twin/dem/ (USGS 3DEP 1 arc-second; n37w076, n37w077, n38w076, n38w077):
    https://prd-tnm.s3.amazonaws.com/StagedProducts/Elevation/1/TIFF/current/<tile>/USGS_1_<tile>.tif

    python3 data/scripts/unsprawl.py        # after analyze_twin.py's inputs exist (~30 s)
"""
import glob
import json
import os

import numpy as np
import pandas as pd
import rasterio
from rasterio.windows import from_bounds
from scipy.ndimage import gaussian_filter
from scipy.spatial import cKDTree

import analyze_twin as A
import twin

HERE = os.path.dirname(__file__)
OUT = os.path.join(HERE, "../output")
PAGE = os.path.join(HERE, "../../unsprawl-hr/unsprawl.json")         # served at /upcycle-suburbs/unsprawl-hr/
DRY_M = round(0.349 + 0.063 + 1.69, 2)                                 # 2.10 m NAVD88
SIGMA_KM = 0.6
CLASSES = A.CLASSES + ["given back"]
C = {k: i for i, k in enumerate(CLASSES)}


def elevation(f):
    """Mean bare-earth elevation of each 100 m square, m NAVD88 (NaN where there's no land pixel)."""
    s, w, n, e = twin.bbox(f, pad_km=0.2)
    tot = np.zeros((twin.NY, twin.NX))
    cnt = np.zeros((twin.NY, twin.NX))
    for p in sorted(glob.glob(os.path.join(A.TW, "dem", "USGS_1_*.tif"))):
        with rasterio.open(p) as r:
            b = r.bounds
            if b.right < w or b.left > e or b.top < s or b.bottom > n:
                continue
            win = from_bounds(max(w, b.left), max(s, b.bottom), min(e, b.right), min(n, b.top), r.transform)
            a = r.read(1, window=win)
            tr = r.window_transform(win)
            nod = r.nodata
        rows, cols = np.nonzero(a != nod)
        lon = tr.c + (cols + 0.5) * tr.a
        lat = tr.f + (rows + 0.5) * tr.e
        x, y = twin.to_km(f, lon, lat)
        cx, cy = twin.cell_of(x, y)
        ok = (cx >= 0) & (cx < twin.NX) & (cy >= 0) & (cy < twin.NY)
        np.add.at(tot, (cy[ok], cx[ok]), a[rows[ok], cols[ok]])
        np.add.at(cnt, (cy[ok], cx[ok]), 1)
    with np.errstate(invalid="ignore"):
        return np.where(cnt > 0, tot / cnt, np.nan)


def jobs_grid(f):
    """LODES 2024 jobs (all, by workplace block) on the grid. LODES has no uniformed military."""
    w = pd.read_csv(os.path.join(A.RAW, "lodes24", "va_wac_S000_JT00_2024.csv.gz"), dtype={"w_geocode": str},
                    usecols=["w_geocode", "C000"])
    b = pd.read_csv(os.path.join(A.RAW, "lodes_blocks.csv"), dtype={"block": str})
    d = w.merge(b, left_on="w_geocode", right_on="block")
    x, y = twin.to_km(f, d.lon.values, d.lat.values)
    cx, cy = twin.cell_of(x, y)
    ok = (cx >= 0) & (cx < twin.NX) & (cy >= 0) & (cy < twin.NY)
    J = np.zeros((twin.NY, twin.NX))
    np.add.at(J, (cy[ok], cx[ok]), d.C000.values[ok])
    return J


def load(key):
    f = twin.FRAMES[key]
    g = dict(np.load(os.path.join(A.TW, f"grid_{key}.npz")))
    X, Y = A.centres(f)
    pop, _ = A.rescale(key, g["pop"])
    P = A.osm_pois(key)
    LU = A.osm_landuse(key)
    c = A.classify(g, pop, P, LU, X, Y)
    T = json.load(open(os.path.join(A.TW, f"transit_{key}.json")))
    return f, g, X, Y, pop, P, c, T


def within(xy, pts, km=A.WALK_KM):
    if len(xy) == 0:
        return np.zeros(len(pts), bool)
    d, _ = cKDTree(xy).query(pts, distance_upper_bound=km)
    return d <= km


def place_shops(pts, w, pre_xy, n_new_max, km=A.WALK_KM):
    """Shops at pre_xy stay. New ones go one at a time on the square (of pts) that brings the most residents not yet
    within km of a shop, until n_new_max are placed or no one is left out. Returns the new shops' indices into pts."""
    tree = cKDTree(pts)
    covered = np.zeros(len(pts), bool)
    if len(pre_xy):
        d, _ = cKDTree(pre_xy).query(pts, distance_upper_bound=km)
        covered = d <= km
    nbrs = tree.query_ball_point(pts, km)
    gain = np.array([w[nb][~covered[nb]].sum() for nb in nbrs])
    new = []
    while len(new) < n_new_max:
        i = int(np.argmax(gain))
        if gain[i] <= 0:
            break
        new.append(i)
        newly = [j for j in nbrs[i] if not covered[j]]
        covered[newly] = True
        for j in set(k for q in newly for k in nbrs[q]):        # only squares near the newly covered can lose gain
            nb = nbrs[j]
            gain[j] = w[nb][~covered[nb]].sum()
    return np.array(new, int)


def life(pop, X, Y, stops, freq_xy, food_xy, J=None):
    """What a resident lives with: the test, neighbours within a five-minute walk, the walk to food, jobs nearby."""
    pts = np.c_[X.ravel(), Y.ravel()]
    w = pop.ravel()
    people = w.sum()
    near = dict(frequent_stop=within(freq_xy, pts), any_stop=within(stops, pts), food_shop=within(food_xy, pts))
    near["both"] = near["frequent_stop"] & near["food_shop"]
    near["any_stop_and_food"] = near["any_stop"] & near["food_shop"]
    out = {k: round(float(w[v].sum() / people), 3) for k, v in near.items()}
    k400 = (np.add.outer(np.arange(-4, 5) ** 2, np.arange(-4, 5) ** 2) <= 16).astype(float)   # 400 m disc of squares
    from scipy.ndimage import convolve
    nb = convolve(pop, k400, mode="constant")
    out["neighbours_400m"] = round(float((pop * nb).sum() / people))
    d, _ = cKDTree(food_xy).query(pts)
    o = np.argsort(d)
    cw = np.cumsum(w[o])
    out["food_median_m"] = round(float(d[o][np.searchsorted(cw, people / 2)]) * 1000)
    if J is not None:
        r = 30                                                  # 3 km disc of squares
        yy, xx = np.mgrid[-r:r + 1, -r:r + 1]
        disc = ((xx ** 2 + yy ** 2) <= r * r).astype(float)
        from scipy.signal import fftconvolve
        j3 = fftconvolve(J, disc, mode="same")
        out["jobs_3km"] = round(float((pop * j3).sum() / people))
    return out, near


def route_km_in_reach(T, pop, km=A.WALK_KM):
    """Length of HRT's routes that runs within km of a square where people live (5+), each route counted once (its
    longer direction). What a frequent network over that ground would have to run."""
    X, Y = A.centres(twin.FRAMES["hr"])
    lived = pop >= A.LIVED
    tree = cKDTree(np.c_[X[lived], Y[lived]])
    tot = 0.0
    for r in T["routes"]:
        best = 0.0
        for line in r["lines"]:
            p = np.array(line)
            seg = np.diff(p, axis=0)
            L = np.hypot(seg[:, 0], seg[:, 1])
            mid = p[:-1] + seg / 2
            d, _ = tree.query(mid, distance_upper_bound=km)
            best = max(best, float(L[d <= km].sum()))
        tot += best
    return round(tot, 1)


def transform(H, B, dry_m=DRY_M, sigma_km=SIGMA_KM, use_jobs=True):
    """Rules 1-6 of the docstring. Returns the new population grid, the new classes and the chosen squares."""
    c, pop, g, elev, J = H["c"], H["pop"], H["g"], H["elev"], H["J"]
    lived_b = np.isin(B["c"], [C["residential"], C["mixed"]])
    vals_b = np.sort(B["pop"][lived_b])[::-1]
    stay = c == C["military"]
    movers = float(pop[~stay].sum())
    n_cells = int(round(lived_b.sum() * movers / B["pop"][lived_b].sum()))
    dens = np.quantile(vals_b, 1 - (np.arange(n_cells) + 0.5) / n_cells)    # Barcelona's curve, densest first
    dens *= movers / dens.sum()
    built = np.isin(c, [C["residential"], C["mixed"], C["commercial"]]) & (g["land"] >= 0.5)
    dry = np.nan_to_num(elev, nan=-9) >= dry_m
    eligible = built & dry
    busy = gaussian_filter(pop + (J if use_jobs else 0), sigma_km / twin.CELL_KM, mode="constant")
    order = np.argsort(np.where(eligible, busy, -1).ravel(), kind="stable")[::-1][:n_cells]
    assert eligible.ravel()[order].all(), "not enough dry built ground"
    new = np.where(stay, pop, 0.0)
    new.ravel()[order] = dens
    chosen = np.zeros(c.shape, bool)
    chosen.ravel()[order] = True
    nc = c.copy()
    nc[np.isin(c, [C["residential"], C["mixed"]]) & ~chosen] = C["given back"]
    nc[chosen] = C["residential"]
    info = dict(movers=round(movers), stayers=round(float(pop[stay].sum())), n_cells=n_cells, dens_max=float(dens[0]),
                built_km2=round(float(built.sum()) * 0.01, 1), dry_built_km2=round(float(eligible.sum()) * 0.01, 1),
                below_dry_people=round(float(pop[~dry].sum())))
    return new, nc, chosen, info


def steps(pop, H, lived, cap):
    """The test in four steps for one population grid: today's service; every route frequent; shops following people
    (today's shops stay, new ones up to `cap` in all); both. Returns stats, near-bits and the new shops."""
    pts, any_xy, freq_xy, food_xy = H["pts"], H["any_xy"], H["freq_xy"], H["food_xy"]
    cand = np.flatnonzero(lived.ravel())
    new_i = place_shops(pts[cand], pop.ravel()[cand], food_xy, max(0, cap - len(food_xy)))
    food2 = np.r_[food_xy, pts[cand[new_i]]] if len(new_i) else food_xy
    out = {}
    out["today_service"], n1 = life(pop, H["X"], H["Y"], any_xy, freq_xy, food_xy, H["J"])
    out["every_route_frequent"], _ = life(pop, H["X"], H["Y"], any_xy, any_xy, food_xy, H["J"])
    out["shops_follow"], n3 = life(pop, H["X"], H["Y"], any_xy, freq_xy, food2, H["J"])
    out["both"], _ = life(pop, H["X"], H["Y"], any_xy, any_xy, food2, H["J"])
    out["new_food_shops"] = int(len(new_i))
    bits = (n1["frequent_stop"] * 1 + n1["any_stop"] * 2 + n1["food_shop"] * 4 + n3["food_shop"] * 8).astype(np.uint8)
    return out, bits.reshape(pop.shape), cand[new_i]


def load_all():
    f, g, X, Y, pop, P, c, T = load("hr")
    fb, gb, Xb, Yb, popb, Pb, cb, Tb = load("bcn")
    stops = pd.DataFrame(T["stops"])
    H = dict(f=f, g=g, X=X, Y=Y, pop=pop, P=P, c=c, T=T, elev=elevation(f), J=jobs_grid(f),
             pts=np.c_[X.ravel(), Y.ravel()], any_xy=stops[stops.am > 0][["x", "y"]].values,
             freq_xy=stops[stops.am >= T["frequent"]][["x", "y"]].values, food_xy=P[P.kind == "food"][["x", "y"]].values)
    B = dict(pop=popb, c=cb, P=Pb, T=Tb, X=Xb, Y=Yb)
    return H, B


def main():
    H, B = load_all()
    c, pop = H["c"], H["pop"]
    rate_b = float((B["P"].kind == "food").sum() / B["pop"].sum())
    cap_today = int(round(rate_b * pop.sum()))
    lived_today = np.isin(c, [C["residential"], C["mixed"]])
    new, nc, chosen, info = transform(H, B)
    S = dict(dry_m=DRY_M, sigma_km=SIGMA_KM, **info, food_rate_bcn_per_1000=round(rate_b * 1000, 3),
             food_shops_today=int(len(H["food_xy"])), food_shop_cap=cap_today)
    S["lived_km2_today"] = round(float(lived_today.sum()) * 0.01, 1)
    S["lived_km2_after"] = round(info["n_cells"] * 0.01, 1)
    S["share_below_dry_today"] = round(info["below_dry_people"] / float(pop.sum()), 3)
    S["residents_already_in_new_city"] = round(float(pop[chosen].sum()) / info["movers"], 3)
    S["below_dry_people_after"] = round(float(new[np.nan_to_num(H["elev"], nan=-9) < DRY_M].sum()))  # stayers on bases
    S["new_city_km2_lived_today"] = round(float((chosen & lived_today).sum()) * 0.01, 1)
    S["new_city_km2_shops_today"] = round(float((chosen & (c == C["commercial"])).sum()) * 0.01, 1)
    S["today"], bits_t, shops_t = steps(pop, H, lived_today, cap_today)
    S["unsprawled"], bits_u, shops_u = steps(new, H, chosen, cap_today)
    shops_eat = A.grid_count(H["P"], ["food", "eat", "shop"])
    food_today = A.grid_count(H["P"], ["food"])
    mixed = chosen & ((shops_eat >= 2) | (food_today >= 1))
    mixed.ravel()[shops_u] = True
    nc[mixed] = C["mixed"]
    S["given_back_km2"] = round(float((nc == C["given back"]).sum()) * 0.01, 1)
    S["classes_after"] = {k: dict(km2=round(float((nc == i).sum()) * 0.01, 1), people=round(float(new[nc == i].sum())))
                          for i, k in enumerate(CLASSES)}
    S["route_km_in_reach"] = dict(today=route_km_in_reach(H["T"], pop), unsprawled=route_km_in_reach(H["T"], new))
    S["norfolk_land_km2"] = 138.0                       # Census 2020 block groups (AREALAND), Norfolk city
    Tb = B["T"]
    sb = pd.DataFrame(Tb["stops"])
    S["barcelona"], _ = life(B["pop"], B["X"], B["Y"], sb[sb.am > 0][["x", "y"]].values,
                             sb[sb.am >= Tb["frequent"]][["x", "y"]].values,
                             B["P"][B["P"].kind == "food"][["x", "y"]].values)

    # how much the answer leans on my choices
    S["sensitivity"] = {}
    for name, kw in [("dry: Intermediate curve (1.69 m)", dict(dry_m=round(0.349 + 0.063 + 1.28, 2))),
                     ("dry: High curve (2.57 m)", dict(dry_m=round(0.349 + 0.063 + 2.16, 2))),
                     ("busiest within ~0.4 km", dict(sigma_km=0.4)), ("busiest within ~1.5 km", dict(sigma_km=1.5)),
                     ("ranked by residents only", dict(use_jobs=False))]:
        n2, _, ch2, _ = transform(H, B, **kw)
        st, _, _ = steps(n2, H, ch2, cap_today)
        S["sensitivity"][name] = {k: st[k]["both"] for k in ("today_service", "every_route_frequent", "shops_follow", "both")}
        S["sensitivity"][name]["jobs_3km"] = st["today_service"]["jobs_3km"]
        S["sensitivity"][name]["frequent_stop_today_service"] = st["today_service"]["frequent_stop"]
        print(name, S["sensitivity"][name], flush=True)

    print(json.dumps({k: v for k, v in S.items() if k != "classes_after"}, indent=1))
    os.makedirs(OUT, exist_ok=True)
    with open(os.path.join(OUT, "unsprawl.json"), "w") as fh:
        json.dump(S, fh, indent=1)
    low = (np.nan_to_num(H["elev"], nan=-9) < DRY_M) & (H["g"]["land"] >= 0.5)
    T = H["T"]
    routes = [dict(m=r["mode"], n=r["name"], am=r["am"],
                   l=[[v for p in line for v in (round(p[0], 2), round(p[1], 2))] for line in r["lines"]])
              for r in T["routes"]]
    stops = [[round(q["x"], 2), round(q["y"], 2), q["am"], "brmtf".index(q["mode"][0])] for q in T["stops"]]
    f = H["f"]
    page = dict(w_km=twin.W_KM, h_km=twin.H_KM, nx=twin.NX, ny=twin.NY, cell_km=twin.CELL_KM, classes=CLASSES,
                name=f["name"], pop_scale=4, frequent=T["frequent"], dry_m=DRY_M,
                today=dict(classes=A.pack(c, np.uint8), pop=A.pack(np.round(pop * 4).clip(0, 65535), np.uint16),
                           bits=A.pack(bits_t | (low * 16).astype(np.uint8), np.uint8)),
                after=dict(classes=A.pack(nc, np.uint8), pop=A.pack(np.round(new * 4).clip(0, 65535), np.uint16),
                           bits=A.pack(bits_u | (low * 16).astype(np.uint8), np.uint8)),
                routes=routes, stops=stops, places=A.places("hr"), stats=S)
    os.makedirs(os.path.dirname(PAGE), exist_ok=True)
    with open(PAGE, "w") as fh:
        json.dump(page, fh, separators=(",", ":"))
    print(f"page data {os.path.getsize(PAGE) / 1e3:.0f} kB")
    return dict(S=S, H=H, new=new, nc=nc, bits_t=bits_t, bits_u=bits_u)


if __name__ == "__main__":
    main()
