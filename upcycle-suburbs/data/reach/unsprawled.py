"""Reach on the Unsprawled layout: the weakest-need measure (reach.py) run on Hampton Roads as it is and as Unsprawled
(scripts/unsprawl.py) would lay it out, at four floors and at ten, each with today's service and with every route
every 15 minutes.

Both layouts are measured the same way, inside Unsprawled's frame (44 by 36 km round the harbour):
  people: the model's 100 m squares (today's, or the unsprawled ones), summed into 400 m cells, each placed at its
          people's centre;
  jobs:   LODES 2024 by workplace block. Inside the frame, the model's grid, summed into 400 m cells (unsprawled: with
          the jobs on ground given back moved to the nearest square of the new city, the model's rule 7); outside it,
          by block group, as reach.py has them;
  needs:  OpenStreetMap's, as reach.py has them. On the unsprawled layout, any that stands on ground given back
          (homes, shops and offices that aren't city) moves to the nearest square of the new city, as the model moves
          its food shops and jobs. Airports, stations and parks stay where they are;
  play:   a park, or the country (open land at least half a mile across: the model's country, less the water), within
          ten minutes' walk of the 100 m square itself (618 m as the crow flies, at reach.py's walking speed and detour). Today's country is
          measured with today's built ground as the city, as the model does.

Step 1 writes the two layouts' configs (inputs are regenerated, not committed); step 2 runs reach.py on each, with
today's service and with FREQ=900; step 3 scores the four. From data/:
    python3 -I reach/unsprawled.py prep         # under a minute (the model's transform)
    python3 -I reach/reach.py output/reach_u/today.cfg.json output/reach_u/today.json 4
    FREQ=900 python3 -I reach/reach.py output/reach_u/today.cfg.json output/reach_u/today15.json 4   (and unsprawled, ten)
    python3 -I reach/unsprawled.py score        # -> ../unsprawl-hr/needs.json
"""
import csv
import gzip
import json
import os
import sys

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.normpath(os.path.join(HERE, ".."))
sys.path.insert(0, os.path.join(DATA, "scripts"))
OUT = os.path.join(DATA, "output", "reach_u")
PAGE = os.path.join(DATA, "..", "unsprawl-hr", "needs.json")
AGG = 4                                   # 100 m squares to a cell side: 400 m cells
PLAY_M = 10 * 60 * 1.34 / 1.3             # ten minutes' walk, as the crow flies (reach.py's speed and detour)
RULE = {'grocery': 20, 'pharmacy': 20, 'clinic': 45, 'library': 30, 'worship': 30, 'travel': 60}
JOBS = 25000
NAMES = {'grocery': 'groceries', 'pharmacy': 'a pharmacy', 'clinic': 'a clinic or hospital', 'library': 'a library',
         'worship': 'a congregation', 'travel': 'an airport, station or intercity bus', 'park': 'a park or the country',
         'work': '25,000 jobs within 45 minutes'}
STATES = [("today", "today", ""), ("today15", "today", "900"), ("unsprawled", "unsprawled", ""),
          ("unsprawled15", "unsprawled", "900"), ("ten", "ten", ""), ("ten15", "ten", "900"),
          ("hundred15", "unsprawled", "900")]   # aim for 100: reach/hundred.py (a network and neighbourhood places built for it)
# Five floors, a fifth of it park (unsprawl.py rules 8-10). Scored into data/output/needs_five.json, off the page for now.
FIVE = [("five", "five", ""), ("five15", "five", "900"), ("hundred15_five", "five", "900")]
PAGE_FIVE = os.path.join(DATA, "output", "needs_five.json")


def cells(f, pop, X, Y):
    """People (or jobs) on the grid, summed into AGG x AGG cells at their weighted centre: [(lat, lon, n, (i, j))]."""
    import twin
    ny, nx = pop.shape
    out = []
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


def prep():
    import unsprawl as U
    import twin
    from scipy.ndimage import binary_opening, distance_transform_edt
    from scipy.spatial import cKDTree
    H, B = U.load_all()
    L = {key: U.transform(H, B, k=k) for key, k in (("unsprawled", U.FLOORS_K), ("ten", U.FLOORS_K10))}
    L["five"] = U.transform(H, B, park_share=U.PARK_SHARE)     # the squares people live on are the built ones
    own_park = {key: l[1] == U.C["park"] for key, l in L.items()}          # parks inside the city (five floors only)
    f, X, Y, c = H["f"], H["X"], H["Y"], H["c"]
    built_today = np.isin(c, [U.C["residential"], U.C["mixed"], U.C["commercial"]]) & (H["g"]["land"] >= 0.5)
    os.makedirs(OUT, exist_ok=True)
    norfolk = json.load(open(os.path.join(HERE, "cities", "hampton-roads.json")))
    s, w, n, e = twin.bbox(f)

    # jobs outside the frame, by block group, as reach.py has them
    bg = {}
    for r in csv.DictReader(open(os.path.join(DATA, norfolk["cenpop"][0]), encoding="utf-8-sig")):
        bg[r["STATEFP"] + r["COUNTYFP"] + r["TRACTCE"] + r["BLKGRPCE"]] = (float(r["LATITUDE"]), float(r["LONGITUDE"]))
    blocks = {}
    for r in csv.DictReader(open(os.path.join(DATA, "raw", "lodes_blocks.csv"))):
        blocks[r["block"]] = (float(r["lat"]), float(r["lon"]))
    outside = {}
    with gzip.open(os.path.join(DATA, norfolk["lodes"][0]), "rt") as fh:
        for r in csv.DictReader(fh):
            b = blocks.get(r["w_geocode"])
            if b and s <= b[0] <= n and w <= b[1] <= e:
                continue                                   # inside the frame: the grid has it
            k = r["w_geocode"][:12]
            if k in bg:
                outside[k] = outside.get(k, 0) + int(r["C000"])
    lat0, lon0 = f["lat0"], f["lon0"]
    far = [[bg[k][0], bg[k][1], v] for k, v in outside.items()
           if np.hypot((bg[k][0] - lat0) * 111.2, (bg[k][1] - lon0) * 89.0) < 60]

    # needs: move those on ground given back into the new city
    D = json.load(open(os.path.join(DATA, norfolk["dest"])))
    moved = {}
    for key, (new, nc, chosen, info, Jn) in L.items():
        city = np.flatnonzero(chosen.ravel())
        tree = cKDTree(H["pts"][city])
        moved[key] = {}
        Du = dict(D)
        for k, v in D.items():
            if k in ("bbox", "fips", "park", "travel") or not isinstance(v, list):
                continue
            out = []
            m = 0
            for p in v:
                x, y = twin.to_km(f, p["lon"], p["lat"])
                cx, cy = twin.cell_of(np.array([x]), np.array([y]))
                cx, cy = int(cx[0]), int(cy[0])
                if 0 <= cx < twin.NX and 0 <= cy < twin.NY and nc[cy, cx] in (U.C["given back"], U.C["marsh"], U.C["park"]):
                    _, i = tree.query([x, y])
                    lon, lat = twin.to_lonlat(f, *H["pts"][city[i]])
                    p = dict(p, lat=float(lat), lon=float(lon), moved=True)
                    m += 1
                out.append(p)
            Du[k] = out
            moved[key][k] = m
        json.dump(Du, open(os.path.join(OUT, f"dest_{key}.json"), "w"))

    # play: a park or the country within ten minutes' walk of each square
    parks = np.array([[*twin.to_km(f, lo, la)] for p in D["park"] for la, lo in p["pts"]]) if D["park"] else np.zeros((0, 2))
    near_park = np.zeros(X.shape, bool)
    if len(parks):
        d, _ = cKDTree(parks).query(H["pts"], distance_upper_bound=PLAY_M / 1000)
        near_park = (d <= PLAY_M / 1000).reshape(X.shape)

    meta = dict(moved=moved["unsprawled"], jobs_moved=L["unsprawled"][3]["jobs_moved"], agg_m=AGG * 100,
                play_m=round(PLAY_M), ten_moved=moved["ten"], ten_jobs_moved=L["ten"][3]["jobs_moved"],
                five_moved=moved["five"], five_jobs_moved=L["five"][3]["jobs_moved"])
    layouts = [("today", H["pop"], H["J"], built_today)] + [(key, l[0], l[4], l[2] | own_park[key]) for key, l in L.items()]
    for key, pop, J, city_mask in layouts:
        keep = np.isin(c, [U.C["military"], U.C["industrial"]])
        wide = binary_opening((H["g"]["land"] >= 0.5) & ~keep & ~city_mask, structure=U.disc(U.WIDE_R_CELLS))
        near_country = distance_transform_edt(~wide) * twin.CELL_KM * 1000 <= PLAY_M
        near_own = np.zeros(X.shape, bool)
        if key in own_park and own_park[key].any():        # the city's own parks: from a square's centre to the park's edge
            near_own = np.maximum(distance_transform_edt(~own_park[key]) * 100 - 50, 0) <= PLAY_M
        near_park_l = near_park | near_own
        play = near_park_l | near_country
        orig = []
        for la, lo, p, (ci, cj) in cells(f, pop, X, Y):
            sl = (slice(ci * AGG, ci * AGG + AGG), slice(cj * AGG, cj * AGG + AGG))
            pp = pop[sl]
            orig.append(dict(id=f"{ci}_{cj}", lat=round(la, 6), lon=round(lo, 6), pop=round(p, 1),
                             play=round(float((pp * play[sl]).sum() / pp.sum()), 4),
                             park_only=round(float((pp * near_park_l[sl]).sum() / pp.sum()), 4)))
        jobs = [[round(la, 6), round(lo, 6), round(n_)] for la, lo, n_, _ in cells(f, J, X, Y)] + far
        json.dump(orig, open(os.path.join(OUT, f"orig_{key}.json"), "w"))
        json.dump(jobs, open(os.path.join(OUT, f"jobs_{key}.json"), "w"))
        rel = lambda q: os.path.relpath(q, DATA)          # reach.py runs from data/
        cfg = dict(norfolk, name=f"Hampton Roads, {key}", origins=rel(os.path.join(OUT, f"orig_{key}.json")),
                   jobs=rel(os.path.join(OUT, f"jobs_{key}.json")),
                   dest=rel(os.path.join(OUT, f"dest_{key}.json")) if key != "today" else norfolk["dest"])
        json.dump(cfg, open(os.path.join(OUT, f"{key}.cfg.json"), "w"))
        meta[key] = dict(origins=len(orig), people=round(sum(o["pop"] for o in orig)), jobs_in_frame=round(float(J.sum())),
                         play=round(sum(o["pop"] * o["play"] for o in orig) / sum(o["pop"] for o in orig), 4))
    json.dump(meta, open(os.path.join(OUT, "meta.json"), "w"), indent=1)
    print(json.dumps(meta, indent=1))


def fails(o):
    f = [k for k, v in RULE.items() if o[k] > v]
    if o["j45"] < JOBS:
        f.append("work")
    return f


def score():
    meta = json.load(open(os.path.join(OUT, "meta.json")))
    res = {}
    for key, layout, freq in STATES + FIVE:
        if not os.path.exists(os.path.join(OUT, f"{key}.json")):
            continue
        R = json.load(open(os.path.join(OUT, f"{key}.json")))["bg"]
        tot = sum(o["pop"] for o in R)
        allp = sum(o["pop"] * o["play"] for o in R if not fails(o))
        need = {k: sum(o["pop"] for o in R if o[k] <= v) / tot for k, v in RULE.items()}
        need["work"] = sum(o["pop"] for o in R if o["j45"] >= JOBS) / tot
        need["park"] = sum(o["pop"] * o["play"] for o in R) / tot
        # the weakest need: what stops people, one need at a time
        only = {}
        for o in R:
            fl = fails(o)
            for share, fl2 in ((o["play"], fl), (1 - o["play"], fl + ["park"])):
                if len(fl2) == 1:
                    only[fl2[0]] = only.get(fl2[0], 0) + o["pop"] * share
        xs = sorted((o["j45"], o["pop"]) for o in R)
        c, med = 0, None
        for x, p in xs:
            c += p
            if c >= tot / 2:
                med = x
                break
        travel = only.get("travel", 0) / tot
        res[key] = dict(layout=layout, every15=bool(freq), people=round(tot), all=round(allp / tot, 4),
                        cats=dict(met=round(allp / tot, 4), travel=round(travel, 4),
                                  one=round(sum(v for k, v in only.items() if k != "travel") / tot, 4),
                                  more=round(1 - allp / tot - sum(only.values()) / tot, 4)),
                        all_park_only=round(sum(o["pop"] * o["park_only"] for o in R if not fails(o)) / tot, 4),
                        need={k: round(v, 4) for k, v in need.items()},
                        only={k: round(v / tot, 4) for k, v in sorted(only.items(), key=lambda kv: -kv[1])},
                        jobs45_median=med)
    five = {k for k, _, _ in FIVE}
    out = dict(rule=RULE, jobs=JOBS, names=NAMES, meta={k: v for k, v in meta.items() if not k.startswith("five")},
               states={k: v for k, v in res.items() if k not in five})
    json.dump(out, open(PAGE, "w"), indent=1)
    json.dump(dict(rule=RULE, jobs=JOBS, names=NAMES, meta={k: v for k, v in meta.items() if k.startswith("five")},
                   states={k: v for k, v in res.items() if k in five or k in ("unsprawled", "unsprawled15", "hundred15")}),
              open(PAGE_FIVE, "w"), indent=1)
    print(json.dumps({k: (v["all"], v["all_park_only"], v["jobs45_median"]) for k, v in res.items()}, indent=1))


if __name__ == "__main__":
    {"prep": prep, "score": score}[sys.argv[1]]()
