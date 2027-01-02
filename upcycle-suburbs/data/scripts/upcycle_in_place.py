"""Upcycle in place: what the region could hold if its car-dependent subdivisions grew where they stand.

Jason, 12-16: "I wanted to run the analysis in the other direction - if a given car-dependent subdivision densified,
permitted businesses, and became walkable by plugging into a regional transit network, how does that increase the
carrying capacity of the region? How many people could live here if that was the direction of development?"

Unsprawled moves the region's people onto a small city. This runs the other way: nobody moves, and today's built
ground takes more homes. The ground is the model's 100 m squares (unsprawl.py), today's people on them, and the
rules the model already has:

  - Only ground that is built on today (squares that are homes, mixed or shops: the model's rule 3). No field, wood
    or marsh is built over, and bases, yards, ports and industry are left as they are.
  - No new homes below the 2100 line (rule 4's DRY_M). The people living there today are kept in the count.
  - No new towers: four floors over a square's whole ground (FLOORS_K, 285 people a square), which is five floors
    with a fifth of the ground park (rule 8), is the most any level asks of a square.
  - Businesses are permitted on every square, so a shop opens wherever enough people live within a 15-minute walk
    of it (density_viability.py's thresholds; pharmacies on every counter).
  - The regional network is today's bus routes, every one of them every 10 minutes (reach.py, FREQ=600), with
    their cost from their own timetable (infill_norfolk_money.py's method).

A car-dependent square is a lived square whose 15-minute walk holds fewer people than a supermarket needs. The
levels, each on dry ground only, each keeping a square's people where it already has more:

  centres:     strip malls, shopping centres and office parks (the model's "commercial" squares) at four floors.
  accessory:   the centres, and an accessory home on every house lot: a square of detached houses (HOUSES_MAX people or
               fewer) holds half as many people again, as the project's house and accessory home pair has it (538 sq ft
               on a 1,076 sq ft house: half the floor, and at 40 m2 a person, half the people).
  enough:      the centres, and the fewest people a lived square can hold so that ENOUGH of the region's residents
               have a supermarket, a pharmacy and a doctor within a 15-minute walk.
  cottages:    the centres, and cottage courts across the subdivisions: cottage_courts.py's court "with yards", 31.4
               homes an acre of lot, 1,076 sq ft a home, at 40 m2 a person, on 0.64 of a square (its blocks; the rest
               is street).
  four floors: every dry built square at four floors (the ceiling the model's own rules allow).

Jobs follow people only as far as the businesses that serve them: each added resident brings LOCAL jobs, the frame's
own count today of retail, education, health care, arts, food and lodging, and other services (LODES 2024 CNS07,
CNS15 to CNS19) per resident, placed on the squares that gained the people. Every other job stays where it is.

The test is reach.py's every-need test, door to door on foot and by bus, scored as reach/unsprawled.py scores it,
with one change: a supermarket, a pharmacy or a doctor counts as in reach of a square whose 15-minute walk holds
that kind's threshold, whether or not one stands there today (a 15-minute walk is inside the 20-minute rule).
Libraries, congregations, parks, the trip out of town and work are reach.py's own, from today's places.

From data/:
    python3 -I scripts/upcycle_in_place.py prep          # the levels, their origins and jobs, a config for each
    for k in today centres accessory enough cottages four; do
      FREQ=600 python3 -I reach/reach.py output/reach_u/inplace_$k.cfg.json output/reach_u/inplace_$k.json 4; done
    python3 -I scripts/upcycle_in_place.py score         # -> output/upcycle_in_place.json
"""
import gzip
import json
import os
import pickle
import sys

import numpy as np
import pandas as pd
from scipy.ndimage import binary_opening, distance_transform_edt
from scipy.spatial import cKDTree

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import twin                                                    # noqa: E402
import unsprawl as U                                           # noqa: E402
from unsprawl_spectra import walkshed                         # noqa: E402

DATA = os.path.normpath(os.path.join(HERE, ".."))
OUT = os.path.join(DATA, "output")
RU = os.path.join(OUT, "reach_whole" if twin.WHOLE else "reach_u")
CACHE = os.path.join(DATA, "raw", "inplace", f"grid{twin.TAG}.pkl")             # data/raw/ is not committed
LEVELS_PKL = os.path.join(DATA, "raw", "inplace", f"levels{twin.TAG}.pkl")
LEVELS = ["today", "centres", "accessory", "enough", "cottages", "four"]
HOUSES_MAX = 50.0                       # people a square at most, for a square of detached houses
ACRE_M2 = 4046.86
COTTAGE = 31.4135 * 100.0 / 40.0 / ACRE_M2 * 1e4 * U.BLOCK_SHARE   # people a square: 124
ENOUGH = 0.9                            # the share of residents the "enough" level brings within a walk of all three
KINDS = {"grocery": "Supermarket", "pharmacy": "Pharmacy", "clinic": "Physician's office"}
RULE = {"grocery": 20, "pharmacy": 20, "clinic": 45, "library": 30, "worship": 30, "travel": 60}
JOBS = 25000
AGG = 4
PLAY_M = 10 * 60 * 1.34 / 1.3
LOCAL = ["CNS07", "CNS15", "CNS16", "CNS17", "CNS18", "CNS19"]
FREQ_S = 600


def grid():
    """Today's squares, cached: people, classes, elevation, jobs, each square's city."""
    if os.path.exists(CACHE):
        return pickle.load(open(CACHE, "rb"))
    f, g, X, Y, pop, P, c, T = U.load("hr")
    H = dict(f=f, g=g, X=X, Y=Y, pop=pop, c=c, elev=U.elevation(f), J=U.jobs_grid(f), pts=np.c_[X.ravel(), Y.ravel()])
    U.city_grid(H)
    G = {k: H[k] for k in ("f", "X", "Y", "pop", "c", "elev", "J", "pts", "city")}
    G["land"] = g["land"]
    if twin.WHOLE:                                                       # only the people of the places in the study
        G["pop"] = np.where(G["city"] == U.CITY_ORDER.index("Elsewhere"), 0, G["pop"])
    os.makedirs(os.path.dirname(CACHE), exist_ok=True)
    pickle.dump(G, open(CACHE, "wb"))
    return G


def thresholds():
    V = json.load(open(os.path.join(OUT, "density_viability.json")))
    t = {k["kind"]: k["threshold_walk_people"] for k in V["kinds"]}
    return {need: t[kind] for need, kind in KINDS.items()}


def masks(G):
    c, land = G["c"], G["land"] >= 0.5
    dry = np.nan_to_num(G["elev"], nan=-9) >= U.DRY_M
    res = np.isin(c, [U.C["residential"], U.C["mixed"]]) & land
    com = (c == U.C["commercial"]) & land
    if twin.WHOLE:                                                       # and only the ground of those places: no homes in the counties nobody is counted in
        here = G["city"] != U.CITY_ORDER.index("Elsewhere"); res &= here; com &= here
    return dict(dry=dry, res=res, com=com, mil=c == U.C["military"])


def shop_share(pop, T, M):
    """The share of residents off the bases whose 15-minute walk holds all three kinds' thresholds."""
    W = walkshed(pop)
    ok = np.ones(pop.shape, bool)
    for t in T.values():
        ok &= W >= t
    live = ~M["mil"]
    return float(pop[ok & live].sum() / pop[live].sum()), W


def layouts(G):
    pop, M, T = G["pop"], masks(G), thresholds()
    dry = M["dry"]
    L = {"today": pop.copy()}
    centres = pop.copy()
    m = M["com"] & dry
    centres[m] = np.maximum(pop[m], U.FLOORS_K)
    L["centres"] = centres
    acc = centres.copy()
    m = M["res"] & dry & (pop <= HOUSES_MAX)
    acc[m] = pop[m] * 1.5
    L["accessory"] = acc
    # enough: the least floor on dry lived squares that brings ENOUGH of residents within a walk of all three kinds
    lo, hi = 0.0, U.FLOORS_K
    m = M["res"] & dry
    for _ in range(30):
        mid = (lo + hi) / 2
        p = centres.copy()
        p[m] = np.maximum(pop[m], mid)
        s, _ = shop_share(p, T, M)
        lo, hi = (lo, mid) if s >= ENOUGH else (mid, hi)
    p = centres.copy()
    p[m] = np.maximum(pop[m], hi)
    L["enough"] = p
    floor_enough = hi
    cot = centres.copy()
    cot[m] = np.maximum(pop[m], COTTAGE)
    L["cottages"] = cot
    four = pop.copy()
    m = (M["res"] | M["com"]) & dry
    four[m] = np.maximum(pop[m], U.FLOORS_K)
    L["four"] = four
    return L, dict(floor_enough=floor_enough, cottage_people_a_square=COTTAGE)


def local_jobs_a_resident(G):
    """LODES 2024, the frame's local-serving jobs (CNS07, CNS15-CNS19) over its residents off the bases."""
    f = G["f"]
    w = pd.read_csv(os.path.join(DATA, "raw", "lodes24", "va_wac_S000_JT00_2024.csv.gz"), dtype={"w_geocode": str},
                    usecols=["w_geocode", "C000"] + LOCAL)
    b = pd.read_csv(os.path.join(DATA, "raw", "lodes_blocks.csv"), dtype={"block": str})
    d = w.merge(b, left_on="w_geocode", right_on="block")
    x, y = twin.to_km(f, d.lon.values, d.lat.values)
    cx, cy = twin.cell_of(x, y)
    ok = (cx >= 0) & (cx < twin.NX) & (cy >= 0) & (cy < twin.NY)
    local = float(d[LOCAL].sum(axis=1).values[ok].sum())
    allj = float(d.C000.values[ok].sum())
    people = float(G["pop"][G["c"] != U.C["military"]].sum())
    return local / people, dict(local_jobs=round(local), all_jobs=round(allj), residents=round(people))


def cells(f, pop, X, Y):
    out = []
    ny, nx = pop.shape
    for i in range(0, ny, AGG):
        for j in range(0, nx, AGG):
            w = pop[i:i + AGG, j:j + AGG]
            n = float(w.sum())
            if n <= 0.5:
                continue
            x = float((w * X[i:i + AGG, j:j + AGG]).sum() / n)
            y = float((w * Y[i:i + AGG, j:j + AGG]).sum() / n)
            lon, lat = twin.to_lonlat(f, x, y)
            out.append((float(lat), float(lon), n, (i // AGG, j // AGG)))
    return out


def play_grid(G):
    """A park, or the country, within ten minutes' walk of each square: reach/unsprawled.py's measure, today's ground."""
    f, X, c = G["f"], G["X"], G["c"]
    cfg = json.load(open(os.path.join(RU, "today.cfg.json"))) if not twin.WHOLE else whole_cfg()
    D = json.load(open(os.path.join(DATA, cfg["dest"])))
    parks = np.array([[*twin.to_km(f, lo, la)] for p in D["park"] for la, lo in p["pts"]])
    d, _ = cKDTree(parks).query(G["pts"], distance_upper_bound=PLAY_M / 1000)
    near_park = (d <= PLAY_M / 1000).reshape(X.shape)
    built = np.isin(c, [U.C["residential"], U.C["mixed"], U.C["commercial"]]) & (G["land"] >= 0.5)
    keep = np.isin(c, [U.C["military"], U.C["industrial"]])
    wide = binary_opening((G["land"] >= 0.5) & ~keep & ~built, structure=U.disc(U.WIDE_R_CELLS))
    near_country = distance_transform_edt(~wide) * twin.CELL_KM * 1000 <= PLAY_M
    return near_park | near_country, near_park, cfg


def whole_cfg():
    """reach.py's settings for the whole region: Hampton Roads Transit's buses, Williamsburg's and Suffolk's, and the places in both boxes."""
    return dict(name="Hampton Roads, whole", fips=sorted(U.CITIES), cenpop=["raw/cenpop/CenPop2020_Mean_BG51.txt"], feeds=dict(hrt="raw/gtfs/feed", wata="raw/gtfs/wata", suffolk="raw/gtfs/suffolk"), lodes=["raw/lodes24/va_wac_S000_JT00_2024.csv.gz"],
                dest="raw/reach/dest/whole.json", dates=dict(weekday="2026-12-09", saturday="2026-12-12", sunday="2026-12-13"))


def whole_jobs(f):
    """Today's jobs, LODES 2024: each 400 m cell's inside the frame, and each block group's past it, within 45 minutes of somebody."""
    J, (X, Y) = U.jobs_grid(f), U.A.centres(f)
    b = pd.read_csv(os.path.join(DATA, "raw", "lodes_blocks.csv"), dtype={"block": str})
    w = pd.read_csv(os.path.join(DATA, "raw", "lodes24", "va_wac_S000_JT00_2024.csv.gz"), dtype={"w_geocode": str}, usecols=["w_geocode", "C000"]).merge(b, left_on="w_geocode", right_on="block")
    x, y = twin.to_km(f, w.lon.values, w.lat.values)
    far = w[((abs(x) > twin.W_KM / 2) | (abs(y) > twin.H_KM / 2)) & (np.hypot(x, y) < 90)].copy()
    far["bg"] = far.block.str[:12]
    g = far.groupby("bg").apply(lambda q: (np.average(q.lat, weights=q.C000), np.average(q.lon, weights=q.C000), q.C000.sum()))
    return [[round(la, 6), round(lo, 6), round(n)] for la, lo, n, _ in cells(f, J, X, Y)] + [[round(float(a), 6), round(float(o), 6), int(n)] for a, o, n in g]


def prep():
    os.makedirs(RU, exist_ok=True)
    G = grid()
    L, info = layouts(G)
    per, jinfo = local_jobs_a_resident(G)
    play, near_park, cfg = play_grid(G)
    f, X, Y = G["f"], G["X"], G["Y"]
    today_jobs = json.load(open(os.path.join(RU, "jobs_today.json"))) if not twin.WHOLE else whole_jobs(f)
    meta = dict(info, local_jobs_a_resident=per, lodes=jinfo, freq_s=FREQ_S, levels={})
    for key in LEVELS:
        pop = L[key]
        add = np.where(G["c"] == U.C["military"], 0, pop - G["pop"])
        orig = []
        for la, lo, p, (ci, cj) in cells(f, pop, X, Y):
            sl = (slice(ci * AGG, ci * AGG + AGG), slice(cj * AGG, cj * AGG + AGG))
            pp = pop[sl]
            orig.append(dict(id=f"{ci}_{cj}", lat=round(la, 6), lon=round(lo, 6), pop=round(p, 1),
                             play=round(float((pp * play[sl]).sum() / pp.sum()), 4),
                             park_only=round(float((pp * near_park[sl]).sum() / pp.sum()), 4)))
        jobs = list(today_jobs) + [[round(la, 6), round(lo, 6), round(n * per)]
                                   for la, lo, n, _ in cells(f, add, X, Y) if round(n * per) > 0]
        json.dump(orig, open(os.path.join(RU, f"orig_inplace_{key}.json"), "w"))
        json.dump(jobs, open(os.path.join(RU, f"jobs_inplace_{key}.json"), "w"))
        rel = lambda q: os.path.relpath(q, DATA)
        c2 = dict(cfg, name=f"Hampton Roads, upcycled in place: {key}",
                  origins=rel(os.path.join(RU, f"orig_inplace_{key}.json")), jobs=rel(os.path.join(RU, f"jobs_inplace_{key}.json")))
        json.dump(c2, open(os.path.join(RU, f"inplace_{key}.cfg.json"), "w"))
        if twin.WHOLE:
            meta["levels"][key] = dict(people=round(float(pop.sum())), added=round(float(add.sum())), jobs_added=round(float(add.sum() * per)), origins=len(orig))
            continue
        net = json.load(open(os.path.join(RU, "hundred_five.cfg.json")))["feeds"]
        json.dump(dict(c2, name=c2["name"] + ", with the Aim for 100 network", feeds=net),
                  open(os.path.join(RU, f"inplace_{key}_net.cfg.json"), "w"))
        meta["levels"][key] = dict(people=round(float(pop.sum())), added=round(float(add.sum())),
                                   jobs_added=round(float(add.sum() * per)), origins=len(orig))
    pickle.dump(L, open(LEVELS_PKL, "wb"))
    json.dump(meta, open(os.path.join(RU, "inplace_meta.json"), "w"), indent=1)
    print(json.dumps(meta, indent=1))


def bus_cost():
    """Today's routes, every one every FREQ_S seconds: timetable hours and dollars a year (infill_norfolk_money.py)."""
    import infill_norfolk_money as MN
    MN.FREQ = FREQ_S
    G = grid()
    b = MN.buses(dict(f=G["f"]), np.ones(G["pop"].shape, bool))
    return dict(today=b["a_year"]["all_of_hrt_today"], every_10=b["a_year"]["all_of_hrt_every_15_minutes"],
                timetable_hours_a_year=b["timetable_hours_a_year"])


def evaluate(G, M, T, pop, R, public, who=None):
    """reach.py's every-need test on one level, scored per 100 m square (each takes its 400 m cell's times). public:
    a park within ten minutes' walk and a library branch within 30 minutes come to wherever people live. who: count these
    people instead of everyone there, such as today's, once newcomers have moved in beside them."""
    live = ~M["mil"]
    ny, nx = pop.shape
    idx = {o["id"]: o for o in R}
    ids = np.array([[f"{i // AGG}_{j // AGG}" for j in range(nx)] for i in range(ny)])
    have = np.vectorize(lambda k: k in idx, otypes=[bool])(ids)
    W = walkshed(pop)
    w = np.where(live & have, pop if who is None else who, 0.0)
    tot = w.sum()
    tt = {k: np.vectorize(lambda q, h, k=k: idx[q][k] if h else np.nan, otypes=[float])(ids, have) for k in list(RULE) + ["j45", "play"]}
    ok = {k: tt[k] <= v for k, v in RULE.items()}
    for k in KINDS:
        ok[k] = ok[k] | (W >= T[k])
    if public:
        ok["library"] = np.ones(pop.shape, bool)
        tt["play"] = np.ones(pop.shape)
    ok["work"] = tt["j45"] >= JOBS
    play = np.nan_to_num(tt["play"])
    allok = np.ones(pop.shape, bool)
    for k in ok:
        allok &= ok[k]
    need = {k: round(float((w * v).sum() / tot), 4) for k, v in ok.items()}
    need["park"] = round(float((w * play).sum() / tot), 4)
    only = {}                                        # the weakest need: those short of exactly one
    nfail = sum((~ok[k]).astype(int) for k in ok)
    for k in ok:
        one = (~ok[k]) & (nfail == 1)
        only[k] = round(float((w * one * play).sum() / tot), 4)
    only["park"] = round(float((w * allok * (1 - play)).sum() / tot), 4)
    by_city = {}
    for q, name in enumerate(U.CITY_ORDER):
        mq = live & (G["city"] == q)
        if G["pop"][mq].sum() < 1:
            continue
        wq = np.where(mq, w, 0.0)
        by_city[name] = dict(today=round(float(G["pop"][mq].sum())), people=round(float(pop[mq].sum())),
                             every_need=round(float((wq * allok * play).sum() / wq.sum()), 4))
    return dict(every_need=round(float((w * allok * play).sum() / tot), 4), need=need,
                short_of_one=dict(sorted(only.items(), key=lambda kv: -kv[1])),
                missing_from_reach=round(float(pop[live & ~have].sum())), by_city=by_city)


def score():
    G = grid()
    L = pickle.load(open(LEVELS_PKL, "rb"))
    meta = json.load(open(os.path.join(RU, "inplace_meta.json")))
    M, T = masks(G), thresholds()
    live = ~M["mil"]
    cost = bus_cost()
    net = json.load(open(os.path.join(OUT, "network_cost.json")))["five floors, a fifth park"]["new_network"]
    cost["aim_for_100_network_added"] = net["dollars"]
    res = {}
    for key in LEVELS:
        pop = L[key]
        people = float(pop[live].sum())
        shops, W = shop_share(pop, T, M)
        car_dep = float(pop[live & (M["res"] | M["com"]) & (W < T["grocery"])].sum() / people)
        R = json.load(open(os.path.join(RU, f"inplace_{key}.json")))["bg"]
        r = dict(people_off_bases=round(people), times_today=round(people / float(G["pop"][live].sum()), 2),
                 three_shops_in_a_walk=round(shops, 4), in_a_car_dependent_square=round(car_dep, 4),
                 buses=evaluate(G, M, T, pop, R, False), buses_and_public_places=evaluate(G, M, T, pop, R, True),
                 dollars_a_resident=dict(buses=round(cost["every_10"] / people),
                                         buses_and_network=round((cost["every_10"] + net["dollars"]) / people)))
        pn = os.path.join(RU, f"inplace_{key}_net.json")
        if os.path.exists(pn):
            r["network_and_public_places"] = evaluate(G, M, T, pop, json.load(open(pn))["bg"], True)
        res[key] = r
    out = dict(rules=__doc__.split("\n\n")[1], thresholds=T, meta=meta, buses_a_year=cost, levels=res)
    json.dump(out, open(os.path.join(OUT, "upcycle_in_place.json"), "w"), indent=1)
    for k, v in res.items():
        print(k, v["people_off_bases"], v["times_today"], "shops", v["three_shops_in_a_walk"],
              "| buses", v["buses"]["every_need"], "| +public", v["buses_and_public_places"]["every_need"],
              "| +network", v.get("network_and_public_places", {}).get("every_need"), v["dollars_a_resident"])
        print("   short of one (best):", (v.get("network_and_public_places") or v["buses_and_public_places"])["short_of_one"])


if __name__ == "__main__":
    {"prep": prep, "score": score}[sys.argv[1]]()
